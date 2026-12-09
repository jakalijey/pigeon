import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { analyze, tableFrom, giftOpenFrom, giftStatusFrom, salesFrom, transfersFrom, SALE_DAYS, XFER_WAIT_MS, XFER_OPEN_MS, HOLD_MS, isValidName, isValidFullName, priceOf, RESERVED } from './rules.mjs';

const compact = (a) => String(a || '').replace(/\s/g, '').toUpperCase();

export async function createRegistry({ chain, registry, prices, cacheFile, log = console.log }) {
  if (!registry) return { open: false, lookup: () => null, reverse: () => null, info: () => ({ open: false }), list: () => [] };

  const txs = new Map();
  try { for (const t of JSON.parse(readFileSync(cacheFile, 'utf8'))) txs.set(t.transactionHash, t); } catch {}

  // The table is rebuilt ONCE when new transactions arrive; requests only read the prepared result (no full scan per request)
  let state = { table: { names: new Map(), primary: new Map() }, meta: { campaigns: new Map(), openSubs: new Set() }, top: [], subs: new Map() };
  const rebuild = () => {
    const meta = analyze([...txs.values()], { registry, prices });
    const table = tableFrom(meta);
    const top = [...table.names.keys()].filter((k) => !k.includes('.'));
    const subs = new Map();                   // parent name -> sub-name records
    for (const r of table.names.values()) if (r.parent) { if (!subs.has(r.parent)) subs.set(r.parent, []); subs.get(r.parent).push(r); }
    state = { table, meta, top, subs };
  };
  let saveTimer = null;
  const save = () => {
    clearTimeout(saveTimer);                  // art arda gelen olaylarda diske tek seferde yaz
    saveTimer = setTimeout(() => {
      try { writeFileSync(cacheFile + '.tmp', JSON.stringify([...txs.values()])); renameSync(cacheFile + '.tmp', cacheFile); } catch (e) { log('registry: cache not saved', e.message); }
    }, 1500);
  };

  // A payment from a Nimiq Pay vault (HTLC) belongs to the wallet that made the vault (vaults.mjs). If that cannot be resolved the transaction WAITS (sender null)
  // and is retried later; a name is never given to an HTLC address (nobody can sign for it, the name would be locked forever).
  const add = async (t) => {
    const old = txs.get(t.transactionHash);
    if (old && old.state === t.state && 'payer' in old && old.sender && (old.senderType !== 'htlc' || 'proofType' in old)) return false;
    let sender = t.sender;
    if (t.senderType === 'htlc') sender = (await chain.creatorOf(t.sender).catch(() => null)) || null;
    txs.set(t.transactionHash, { transactionHash: t.transactionHash, sender, payer: t.sender, senderType: t.senderType, recipient: t.recipient, value: t.value, data: t.data, proofType: t.proof?.type ?? null, state: t.state, executionResult: t.executionResult, blockHeight: t.blockHeight, timestamp: t.timestamp });
    return true;
  };
  const retryPending = async () => {
    let changed = false;
    for (const t of txs.values()) {
      if (t.sender || t.senderType !== 'htlc') continue;
      const c = await chain.creatorOf(t.payer).catch(() => null);
      if (c) { t.sender = c; changed = true; }
    }
    if (changed) { rebuild(); save(); }
  };

  for (const t of await chain.history(registry, 0)) await add(t);
  // stored vault payments are checked again with the current rule; an answer that is not ready keeps the stored owner,
  // except old entries that stored the HTLC address itself
  for (const t of txs.values()) {
    if (t.senderType !== 'htlc' || !t.sender) continue;
    const r = await chain.vaultOwnerOf(t.payer).catch(() => null);
    if (r) t.sender = r.owner;
    else if (compact(t.sender) === compact(t.payer)) t.sender = null;
  }
  await retryPending();
  rebuild();

  // Buying a listed name is paid to the SELLER'S wallet ("ayir:" / "bedel:", see rules.mjs), not to the registry. So the registry also reads the
  // incoming payments of every wallet that ever put a name of its own up for sale, from the block of its first listing on, and keeps listening
  // to them. A buyer who lists the name again is read too (the loop runs until no new wallet turns up).
  const pretty = (a) => compact(a).replace(/(.{4})/g, '$1 ').trim();
  const isBuyNote = (t) => { try { return /^(ayir|bedel):/.test(Buffer.from(t.data?.raw || '', 'hex').toString('utf8').trim()); } catch { return false; } };
  const watched = new Set();
  const onSellerTx = (t) => {
    if (!watched.has(compact(t.recipient)) || !isBuyNote(t)) return;
    add(t).then((changed) => { if (changed) { rebuild(); save(); watchSellers(); } });
  };
  async function readSellers() {
    for (let round = 0; round < 50; round++) {
      const need = [...(state.meta.listers || [])].filter(([a]) => !watched.has(a) && a !== compact(registry));
      if (!need.length) return;
      for (const [a, height] of need) {
        const past = await chain.history(pretty(a), Math.max(0, height - 1));
        for (const t of past) if (compact(t.recipient) === a && isBuyNote(t)) await add(t);
        watched.add(a);
        await chain.listen([pretty(a)], onSellerTx);
      }
      rebuild(); save();
    }
  }
  let reading = Promise.resolve();
  const watchSellers = () => (reading = reading.then(readSellers).catch((e) => log('registry: a seller wallet was not read, trying again later:', e.message)));
  await readSellers();   // at start a seller that cannot be read stops the start: a half-read registry could show a sold name as unsold
  save();
  log(`registry: ${state.table.names.size} names from ${txs.size} transactions, ${watched.size} seller wallets read`);
  setInterval(() => retryPending().then(watchSellers).catch(() => {}), 120000).unref?.();

  await chain.listen([registry], (t) => {
    // payments to the registry (registrations) and its own outgoing ones (gift campaigns, personal gifts)
    if (compact(t.recipient) !== compact(registry) && compact(t.sender) !== compact(registry)) return;
    add(t).then((changed) => { if (changed) { rebuild(); save(); watchSellers(); } });
  });

  // names for sale right now (the owner's price tag on chain, see rules.mjs): computed per request so a listing drops out the moment its days run out
  const sales = () => salesFrom(state.meta);
  const saleOf = (name) => { const s = sales().find((x) => x.name === name); return s ? { price: s.price, since: s.since, until: s.until, tx: s.hash, deposit: s.deposit, ...(s.reserved ? { reserved: s.reserved } : {}) } : null; };

  // open transfer offers ("ver:" on chain, see rules.mjs) and what a name's record says about its last move
  const transfers = () => transfersFrom(state.meta);
  const transferOf = (name) => { const o = transfers().find((x) => x.name === name); return o ? { to: o.to, since: o.since, acceptFrom: o.acceptFrom, until: o.until, tx: o.hash } : null; };
  const movedOf = (r) => (r.moved ? { moved: { from: r.moved.from, time: r.moved.time, tx: r.moved.hash, ...(r.moved.sold ? { sold: r.moved.sold } : {}) } } : {});
  const transfersOf = (address) => { const a = compact(address), all = transfers(); return { incoming: all.filter((o) => o.to === a), outgoing: all.filter((o) => o.from === a) }; };

  function lookup(name) {
    const { table, meta, top } = state;
    // sub-name (mert.sunset): only the parent owner gives one (or a player claims one when the owner opened them)
    if (name.includes('.')) {
      if (!isValidFullName(name)) return { name, invalid: true };
      const r = table.names.get(name), parent = name.split('.')[1], p = table.names.get(parent);
      if (r) { const sale = saleOf(name), transfer = transferOf(name); return { name, address: r.owner, since: r.time, height: r.height, tx: r.hash, parent, ...(sale ? { sale } : {}), ...(transfer ? { transfer } : {}), ...movedOf(r) }; }
      return { name, sub: true, parent, parentOwner: p ? p.owner : null, open: !!p && meta.openSubs.has(parent) };
    }
    if (!isValidName(name)) return { name, invalid: true };
    if (RESERVED.has(name)) return { name, reserved: true };
    const r = table.names.get(name);
    const sale = r ? saleOf(name) : null, transfer = r ? transferOf(name) : null;
    return r ? { name, address: r.owner, since: r.time, height: r.height, tx: r.hash, index: top.indexOf(name) + 1, subsOpen: meta.openSubs.has(name), ...(sale ? { sale } : {}), ...(transfer ? { transfer } : {}), ...movedOf(r) } : { name, free: true, price: priceOf(name, meta.prices || prices) };
  }
  const reverse = (address) => state.table.primary.get(compact(address)) || null;
  const namesOf = (address) => { const a = compact(address), out = []; for (const r of state.table.names.values()) if (r.owner === a) out.push(r.name); return out; };
  // prices: the table for a registration now (the latest one the registry announced on chain, else the configured one)
  const info = () => ({ open: true, registry, prices: state.meta.prices || prices, names: state.table.names.size, saleDays: SALE_DAYS, transferWaitHours: XFER_WAIT_MS / 3600e3, transferOpenDays: XFER_OPEN_MS / 864e5, holdMinutes: HOLD_MS / 60e3 });
  // The hive map shows parent names only, in order; sub-names are users of their parent (subs = unique sub-name owners)
  const subsOf = (parent) => (state.subs.get(parent) || []).map((r) => ({ name: r.name, address: r.owner, height: r.height, time: r.time }));
  const list = () => { const tags = new Map(sales().map((x) => [x.name, x])); return state.top.map((name, i) => { const r = state.table.names.get(name), s = tags.get(name); return { name, address: r.owner, height: r.height, time: r.time, gift: !!r.gift, index: i + 1, ...(s ? { sale: { price: s.price, until: s.until, ...(s.reserved ? { reservedUntil: s.reserved.until } : {}) } } : {}), ...(r.moved ? { moved: r.moved.time } : {}), subs: [...new Set((state.subs.get(name) || []).map((x) => x.owner))].slice(0, 10000) }; }); };
  const forSale = () => sales().map((s) => ({ name: s.name, address: s.owner, price: s.price, since: s.since, until: s.until, tx: s.hash, deposit: s.deposit, ...(s.reserved ? { reserved: s.reserved } : {}), ...(s.name.includes('.') ? { parent: s.name.split('.')[1] } : {}) }));

  const gift = (code) => giftStatusFrom(state.meta, code);
  const giftActive = () => giftOpenFrom(state.meta);

  return { open: true, lookup, reverse, namesOf, info, list, subsOf, gift, giftActive, forSale, transfersOf };
}
