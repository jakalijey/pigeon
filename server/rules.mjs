import { createHash } from 'node:crypto';

export const NAME_RE = /^[a-z0-9](?:[a-z0-9-]{0,30}[a-z0-9])?$/;
const BURN = 'NQ0700000000000000000000000000000000';   // Address.NULL, where campaigns are announced
export const RESERVED = new Set(['nim', 'nimiq', 'admin', 'support', 'help', 'official', 'team', 'wallet', 'pay', 'registry', 'root', 'system']);

export function isValidName(name) {
  return typeof name === 'string' && NAME_RE.test(name) && !name.includes('--');
}

export function priceOf(name, table) {
  const n = Math.max(1, Math.min(5, name.length));
  const row = table.find(([len]) => len === n);
  return row ? row[1] : Infinity;
}

export function parseNote(hex) {
  if (!hex) return null;
  let text;
  try { text = Buffer.from(hex, 'hex').toString('utf8'); } catch { return null; }
  const m = /^nim:([a-z0-9-]{1,32})$/.exec(text.trim());
  return m && isValidName(m[1]) ? m[1] : null;
}

const compact = (a) => String(a || '').replace(/\s/g, '').toUpperCase();

// Nimiq adresi: "NQ" + 2 denetim hanesi + Nimiq alfabesinde 32 karakter (I, O, W, Z yok) ve IBAN mod-97 denetimi.
export function isAddress(a) {
  const c = compact(a);
  if (!/^NQ[0-9]{2}[0-9A-HJ-NP-VXY]{32}$/.test(c)) return false;
  let r = 0;
  for (const ch of c.slice(4) + c.slice(0, 4)) { const v = /[0-9]/.test(ch) ? ch : String(ch.charCodeAt(0) - 55); for (const d of v) r = (r * 10 + +d) % 97; }
  return r === 1;
}

// Gift code (campaign). The registry writes the code's fingerprint on chain: "hediye:<fp>:<count>:<YYYYMMDD>" (fp = SHA-256(code)[0..16], code upper-case).
// The user sends any amount with "nim:<name>:<code>"; if the campaign is open, has slots left and the name has GIFT_MIN_LEN+ letters, it registers for free.
// The code becomes public on first use; a campaign is "first N people". Plain "nim:<name>" registrations work as before.
export const GIFT_MIN_LEN = 5;
export const giftHash = (code) => createHash('sha256').update(String(code).trim().toUpperCase()).digest('hex').slice(0, 16);
const text = (hex) => { try { return hex ? Buffer.from(hex, 'hex').toString('utf8').trim() : ''; } catch { return ''; } };

export function parseGift(hex) {
  const m = /^hediye:([0-9a-f]{16}):([1-9][0-9]{0,4}):(20[0-9]{2})([01][0-9])([0-3][0-9])$/.exec(text(hex));
  if (!m) return null;
  const until = Date.UTC(+m[3], +m[4] - 1, +m[5], 23, 59, 59, 999);
  return Number.isFinite(until) ? { hash: m[1], count: +m[2], until } : null;
}
export function parseRedeem(hex) {
  const m = /^nim:([a-z0-9-]{1,32}):([A-Za-z0-9-]{4,24})$/.exec(text(hex));
  return m && isValidName(m[1]) ? { name: m[1], code: m[2] } : null;
}

const counts = (t) => (t.state === 'included' || t.state === 'confirmed') && t.executionResult !== false;
const order = (a, b) => (a.blockHeight ?? 0) - (b.blockHeight ?? 0) || (a.transactionHash < b.transactionHash ? -1 : a.transactionHash > b.transactionHash ? 1 : 0);

// Sub-name: the parent owner sends "alt:<sub>.<parent>[:<address>]" → <sub>.<parent> goes to that address (or to the owner if none).
// One level only; the parent must be registered BEFORE the sub-name and the sender must be its owner at that time. The registry can also
// gift a name to an address by sending "nim:<name>" to it (an outgoing transaction with a note; game payouts carry no note).
export const SUB_RE = /^alt:([a-z0-9-]{1,32})\.([a-z0-9-]{1,32})(?::(NQ[0-9]{2}[0-9A-Z]{32}))?$/;
export function parseSub(hex) {
  const m = SUB_RE.exec(text(hex));
  return m && isValidName(m[1]) && isValidName(m[2]) ? { sub: m[1], parent: m[2], name: m[1] + '.' + m[2], to: m[3] || null } : null;
}
// Open sub-names: after the parent owner sends "altac:<parent>", anyone can claim "alt:<sub>.<parent>" for themselves (no address, from their own wallet);
// "altkapa:<parent>" closes it. A game lets players take their username this way. Giving a sub-name to someone else stays the owner's job.
export function parseSubToggle(hex) {
  const m = /^alt(ac|kapa):([a-z0-9-]{1,32})$/.exec(text(hex));
  return m && isValidName(m[2]) ? { parent: m[2], open: m[1] === 'ac' } : null;
}
// Display name: an owner sends "ana:<name>" to choose which of their own names shows for their address. The latest valid choice wins.
export function parsePrimary(hex) {
  const m = /^ana:([a-z0-9-]{1,32}(?:\.[a-z0-9-]{1,32})?)$/.exec(text(hex));
  return m && isValidFullName(m[1]) ? m[1] : null;
}
export const isValidFullName = (n) => { const p = String(n).split('.'); return (p.length === 1 || p.length === 2) && p.every(isValidName); };

// For sale: an owner sends "sat:<name>:<price>" (whole NIM) to put their own name up for sale, "satma:<name>" to take it down. The latest one wins.
// A listing is a public price tag and nothing more: it moves no name and no money. It ends by itself SALE_DAYS after it was sent.
// Only a transaction that carries the OWNER'S OWN SIGNATURE counts. From a plain wallet that is every transaction. From a vault (HTLC, what Nimiq Pay
// pays from) it is one the vault's sender signed: "early-resolve" (both parties sign) or "timeout-resolve" (the sender signs). A "regular-transfer" is
// signed by the vault's RECIPIENT alone (a swap partner redeeming with the secret), so it never speaks for the owner here.
export const SALE_DAYS = 30;
export const SALE_MS = SALE_DAYS * 864e5;
export const SALE_MAX_NIM = 999999999;
export function parseSale(hex) {
  const m = /^sat:([a-z0-9-]{1,32}(?:\.[a-z0-9-]{1,32})?):([1-9][0-9]{0,8})$/.exec(text(hex));
  return m && isValidFullName(m[1]) ? { name: m[1], price: Number(m[2]) * 1e5 } : null;
}
export function parseUnsale(hex) {
  const m = /^satma:([a-z0-9-]{1,32}(?:\.[a-z0-9-]{1,32})?)$/.exec(text(hex));
  return m && isValidFullName(m[1]) ? m[1] : null;
}
const ownerSigned = (t) => t.senderType === 'htlc' || (t.payer && compact(t.payer) !== compact(t.sender))
  ? t.senderType === 'htlc' && (t.proofType === 'early-resolve' || t.proofType === 'timeout-resolve')
  : true;

// Transfer: a name moves to another wallet in two steps, both written to the registry.
//   1. the owner offers it:      "ver:<name>:<to>"   (<to> = the recipient's address as 27 base64url characters, see recipientCode; a newer offer replaces an older one)
//                                "vazgec:<name>"     takes the offer back
//   2. the recipient accepts it: "al:<name>"         from the wallet the offer names, at least XFER_WAIT_MS after the offer and before XFER_OPEN_MS have passed
// Why two steps: a name can never land on a mistyped or unwilling address (only the recipient's own signature moves it), and the wait gives an owner
// who was tricked into signing an offer time to take it back. Both notes need the sender's own signature (ownerSigned). When a name moves, its price tag,
// its open sub-names and the old owner's display-name choice for it end; sub-names already given stay with their owners.
export const XFER_WAIT_MS = 12 * 3600e3;
export const XFER_OPEN_MS = 7 * 864e5;
const NQ32 = '0123456789ABCDEFGHJKLMNPQRSTUVXY';
const iban97 = (str) => { let r = 0; for (const ch of str) { const v = /[0-9]/.test(ch) ? ch : String(ch.charCodeAt(0) - 55); for (const d of v) r = (r * 10 + +d) % 97; } return r; };
/** 20 address bytes -> compact Nimiq address ("NQ" + 2 check digits + 32 characters), or null. */
export function addressFromBytes(bytes) {
  if (!bytes || bytes.length !== 20) return null;
  let bits = '', body = '';
  for (const b of bytes) bits += b.toString(2).padStart(8, '0');
  for (let i = 0; i < 160; i += 5) body += NQ32[parseInt(bits.slice(i, i + 5), 2)];
  return 'NQ' + String(98 - iban97(body + 'NQ00')).padStart(2, '0') + body;
}
/** Compact or spaced Nimiq address -> its 20 bytes, or null when it is not a valid address. */
export function bytesFromAddress(address) {
  const c = compact(address);
  if (!isAddress(c)) return null;
  let bits = '';
  for (const ch of c.slice(4)) bits += NQ32.indexOf(ch).toString(2).padStart(5, '0');
  const out = Buffer.alloc(20);
  for (let i = 0; i < 20; i++) out[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
  return out;
}
/** The recipient part of a "ver:" note: the address bytes as base64url (27 characters, so a 32-letter name still fits the 64-byte note). */
export const recipientCode = (address) => { const b = bytesFromAddress(address); return b ? b.toString('base64url') : null; };
const FULL = '([a-z0-9-]{1,32}(?:\\.[a-z0-9-]{1,32})?)';
export function parseTransfer(hex) {
  const m = new RegExp('^ver:' + FULL + ':([A-Za-z0-9_-]{27})$').exec(text(hex));
  if (!m || !isValidFullName(m[1])) return null;
  const bytes = Buffer.from(m[2], 'base64url');
  if (bytes.length !== 20 || bytes.toString('base64url') !== m[2]) return null;   // one spelling per address
  return { name: m[1], to: addressFromBytes(bytes) };
}
export function parseTransferCancel(hex) {
  const m = new RegExp('^vazgec:' + FULL + '$').exec(text(hex));
  return m && isValidFullName(m[1]) ? m[1] : null;
}
export function parseAccept(hex) {
  const m = new RegExp('^al:' + FULL + '$').exec(text(hex));
  return m && isValidFullName(m[1]) ? m[1] : null;
}

// Buying a listed name: "reserve, then pay". The money goes from the buyer straight to the SELLER'S wallet; the registry only reads it.
//   1. the buyer reserves:  a payment to the name's owner with "ayir:<name>:<price>" (<price> = the tag the buyer saw, whole NIM; any other
//                           price on the tag and the note does nothing). It must carry at least the deposit (depositOf: 2% of the price,
//                           1 NIM at least). The deposit is part of the price and is not returned, so holding a name without buying is never free.
//   2. the buyer pays:      payments to the same owner with "bedel:<name>". When deposit + payments reach the price, the name moves to the buyer.
// A reservation lasts HOLD_MS. While it runs, nobody else can reserve, and the seller's price tag, take-down and transfer offer for that name wait
// (their notes for it do nothing). After it has run out, a late payment still counts as long as nobody reserved after it and the same owner still
// shows the same price; otherwise it stays a plain payment to the seller. A name with an open transfer offer cannot be reserved.
export const HOLD_MS = 30 * 60e3;
export const depositOf = (price) => Math.min(price, Math.max(1e5, Math.ceil(price * 0.02)));
export function parseReserve(hex) {
  const m = new RegExp('^ayir:' + FULL + ':([1-9][0-9]{0,8})$').exec(text(hex));
  return m && isValidFullName(m[1]) ? { name: m[1], price: Number(m[2]) * 1e5 } : null;
}
export function parsePayment(hex) {
  const m = new RegExp('^bedel:' + FULL + '$').exec(text(hex));
  return m && isValidFullName(m[1]) ? m[1] : null;
}

// Price table on chain: the registry's own plain account sends "fiyat:<1>,<2>,<3>,<4>,<5+>" (whole NIM by name length).
// It applies from the NEXT block on; a name registered before keeps the price it was registered under.
export function parsePrices(hex) {
  const m = /^fiyat:([1-9][0-9]{0,9}),([1-9][0-9]{0,9}),([1-9][0-9]{0,9}),([1-9][0-9]{0,9}),([1-9][0-9]{0,9})$/.exec(text(hex));
  return m ? m.slice(1).map((x, i) => [i + 1, Number(x) * 1e5]) : null;
}

// Single pass in block order; campaigns, price tables and personal gifts come from the registry's own (plain) outgoing transactions. The FIRST valid registration of a name wins.
// Returns { regs, campaigns (fp -> {count,left,until,height}), openSubs (Set), chosen, sales (name -> listing), offers (name -> open transfer offer), holds (name -> latest reservation), listers (wallets whose incoming payments the registry must read), prices (the table for new registrations) }. The registry computes it once per rebuild.
export function analyze(txs, { registry, prices }) {
  const reg = compact(registry);
  let fiyat = prices, bekleyen = null;       // the table in force; an announced one waits for the next block
  const campaigns = new Map();               // iz -> { count, left, until, height }
  const owners = new Map();                  // name -> owner (first registration)
  const openSubs = new Set();                // parent names with open sub-names
  const giftUsed = new Set();                // "fp|address": one gift per address per campaign
  const chosen = new Map();                  // owner -> the name they chose to show
  const sales = new Map();                   // name -> { price (luna), owner, height, hash, time }: the owner's latest price tag
  const offers = new Map();                  // name -> { from, to, time, height, hash }: the owner's open transfer offer
  const recs = new Map();                    // name -> its record in `out` (a transfer rewrites the owner there)
  const holds = new Map();                   // name -> { buyer, seller, price, time, paid, height, hash }: the latest reservation of a listed name
  const listers = new Map();                 // address -> first height at which it put one of its names up for sale (the registry reads payments to these wallets)
  const held = (name, at) => { const r = holds.get(name); return !!r && at <= r.time + HOLD_MS; };
  // the name changes hands (an accepted transfer or a completed purchase)
  const move = (name, from, to, t, extra) => {
    const rec = recs.get(name), at = t.timestamp ?? 0;
    owners.set(name, to);
    rec.owner = to; delete rec.given;
    rec.moved = { from, time: at, height: t.blockHeight ?? 0, hash: t.transactionHash, count: (rec.moved?.count || 0) + 1, ...extra };
    offers.delete(name); sales.delete(name); holds.delete(name); openSubs.delete(name);
    if (chosen.get(from) === name) chosen.delete(from);
  };
  const out = [];
  const add = (t, name, owner, extra) => {
    if (owners.has(name)) return false;
    owners.set(name, owner);
    const rec = { name, owner, height: t.blockHeight ?? 0, hash: t.transactionHash, time: t.timestamp ?? 0, paid: t.value, ...extra };
    out.push(rec); recs.set(name, rec);
    return true;
  };
  for (const t of [...txs].filter(counts).sort(order)) {
    if (bekleyen && (t.blockHeight ?? 0) > bekleyen.height) { fiyat = bekleyen.table; bekleyen = null; }
    if (!t.sender) continue;                 // Nimiq Pay vault owner not resolved yet: waiting
    // registry branch: only transactions from the registry's OWN plain account (an HTLC cannot pose as the registry)
    if (compact(t.sender) === reg && compact(t.recipient) !== reg) {
      if (t.senderType === 'htlc' || (t.payer && compact(t.payer) !== reg)) continue;
      const yeni = parsePrices(t.data?.raw);
      if (yeni) { bekleyen = { height: t.blockHeight ?? 0, table: yeni }; continue; }
      const g = parseGift(t.data?.raw);
      if (g) { campaigns.set(g.hash, { count: g.count, left: g.count, until: g.until, height: t.blockHeight ?? 0 }); continue; }
      const given = parseNote(t.data?.raw);  // personal gift from the registry: the recipient owns the name
      // to the burn address the registry names itself (it cannot pay itself); to any other address it is a gift
      if (given && !RESERVED.has(given) && compact(t.recipient) === BURN) add(t, given, reg, { gift: true, own: true });
      else if (given && !RESERVED.has(given) && isAddress(t.recipient)) add(t, given, compact(t.recipient), { gift: true, personal: true });
      continue;
    }
    if (compact(t.recipient) !== reg) {
      // a payment to a name's owner that reserves or pays for a listed name (the registry is handed these from the sellers' own histories)
      const hold = parseReserve(t.data?.raw), pay = hold ? null : parsePayment(t.data?.raw);
      if (!hold && !pay) continue;
      const name = hold ? hold.name : pay, buyer = compact(t.sender), seller = compact(t.recipient), at = t.timestamp ?? 0;
      if (!ownerSigned(t) || !(at > 0) || owners.get(name) !== seller || buyer === seller) continue;
      const tag = sales.get(name), tagLive = !!tag && tag.owner === seller && tag.time > 0 && at < tag.time + SALE_MS;
      let r = holds.get(name);
      if (hold) {
        const offer = offers.get(name), offered = !!offer && offer.from === seller && at <= offer.time + XFER_OPEN_MS;
        if (!tagLive || tag.price !== hold.price || offered) continue;
        if (r && at <= r.time + HOLD_MS) {
          if (r.buyer !== buyer || r.seller !== seller) continue;        // someone else holds it
          r.paid += t.value;                                            // the holder's second "ayir" is simply more of the price; the clock does not restart
        } else {
          if (t.value < depositOf(tag.price)) continue;
          r = { buyer, seller, price: tag.price, time: at, paid: t.value, height: t.blockHeight ?? 0, hash: t.transactionHash };
          holds.set(name, r);
        }
      } else {
        if (!r || r.buyer !== buyer || r.seller !== seller) continue;
        if (at > r.time + HOLD_MS && !(tagLive && tag.price === r.price)) continue;   // late, and the tag is gone or changed
        r.paid += t.value;
      }
      if (r.paid >= r.price) move(name, seller, buyer, t, { sold: r.price });
      continue;
    }
    const me = compact(t.sender);
    // Does this transaction carry the sender's own signature? (see ownerSigned above.) A vault's recipient redeeming alone may still PAY for a name
    // (it goes to the vault's owner, marked "given" so it never becomes their display name unasked), but it never speaks for the owner:
    // no display-name choice, no sub-name given or opened, no listing.
    const own = ownerSigned(t);
    const name = parseNote(t.data?.raw);
    if (name) {
      if (RESERVED.has(name) || t.value < priceOf(name, fiyat)) continue;
      add(t, name, me, own ? undefined : { given: true }); continue;
    }
    const toggle = parseSubToggle(t.data?.raw);
    if (toggle) {
      if (own && owners.get(toggle.parent) === me) toggle.open ? openSubs.add(toggle.parent) : openSubs.delete(toggle.parent);
      continue;
    }
    const pick = parsePrimary(t.data?.raw);
    if (pick) {
      if (own && owners.get(pick) === me) chosen.set(me, pick);
      continue;
    }
    const sale = parseSale(t.data?.raw);
    if (sale) {
      if (own && owners.get(sale.name) === me) {
        if (!listers.has(me)) listers.set(me, t.blockHeight ?? 0);
        if (!held(sale.name, t.timestamp ?? 0)) sales.set(sale.name, { price: sale.price, owner: me, height: t.blockHeight ?? 0, hash: t.transactionHash, time: t.timestamp ?? 0 });
      }
      continue;
    }
    const unsale = parseUnsale(t.data?.raw);
    if (unsale) {
      if (own && owners.get(unsale) === me && !held(unsale, t.timestamp ?? 0)) sales.delete(unsale);
      continue;
    }
    const give = parseTransfer(t.data?.raw);
    if (give) {
      if (own && owners.get(give.name) === me && give.to && give.to !== me && (t.timestamp ?? 0) > 0 && !held(give.name, t.timestamp))
        offers.set(give.name, { from: me, to: give.to, time: t.timestamp, height: t.blockHeight ?? 0, hash: t.transactionHash });
      continue;
    }
    const back = parseTransferCancel(t.data?.raw);
    if (back) {
      if (own && owners.get(back) === me) offers.delete(back);
      continue;
    }
    const take = parseAccept(t.data?.raw);
    if (take) {
      const o = offers.get(take), at = t.timestamp ?? 0;
      // only the wallet the offer names, only while the offering wallet still owns the name, only inside the window
      if (own && o && o.to === me && owners.get(take) === o.from && at >= o.time + XFER_WAIT_MS && at <= o.time + XFER_OPEN_MS && !held(take, at)) move(take, o.from, me, t);
      continue;
    }
    const sub = parseSub(t.data?.raw);
    if (sub) {
      if (RESERVED.has(sub.sub) || !own) continue;
      if (sub.to && !isAddress(sub.to)) continue;
      const owner = owners.get(sub.parent);
      // given to someone else: "given", so it never becomes the recipient's own name (they did not agree to it)
      if (owner === me) add(t, sub.name, sub.to || me, { parent: sub.parent, ...(sub.to && sub.to !== me ? { given: true } : {}) });
      else if (owner && openSubs.has(sub.parent) && (!sub.to || sub.to === me)) add(t, sub.name, me, { parent: sub.parent, claimed: true });
      continue;
    }
    const r = parseRedeem(t.data?.raw);
    if (!r || RESERVED.has(r.name)) continue;
    const h = giftHash(r.code), c = campaigns.get(h);
    const giftOk = c && c.left > 0 && (t.blockHeight ?? 0) > c.height && (t.timestamp ?? 0) <= c.until && r.name.length >= GIFT_MIN_LEN && !owners.has(r.name) && !giftUsed.has(h + '|' + me);
    if (giftOk && own) { c.left--; giftUsed.add(h + '|' + me); add(t, r.name, me, { gift: true, campaign: h }); continue; }
    // if the code fails, the normal rule applies: it still registers when the payment covers the price
    if (t.value >= priceOf(r.name, fiyat)) add(t, r.name, me, own ? undefined : { given: true });
  }
  return { regs: out, campaigns, openSubs, chosen, sales, offers, holds, listers, prices: bekleyen ? bekleyen.table : fiyat };
}
export const registrationsFrom = (txs, opts) => analyze(txs, opts).regs;

// Reverse name (an address's own name): the name its owner chose with "ana:"; otherwise the first it took itself or got as a registry gift.
// A sub-name given by someone else counts only if the owner chooses it.
export function tableFrom({ regs, chosen }) {
  const names = new Map();
  const primary = new Map();
  for (const r of regs) {
    if (names.has(r.name)) continue;
    names.set(r.name, r);
    if (!r.given && !r.moved && !primary.has(r.owner)) primary.set(r.owner, r.name);
  }
  // a name that arrived by transfer never replaces a name its new owner already shows; it shows only when they have no other (oldest arrival first)
  for (const r of [...names.values()].filter((x) => x.moved && !x.given).sort((a, b) => a.moved.height - b.moved.height || (a.moved.hash < b.moved.hash ? -1 : 1)))
    if (!primary.has(r.owner)) primary.set(r.owner, r.name);
  for (const [owner, name] of chosen || []) primary.set(owner, name);
  return { names, primary };
}
export const buildTable = (txs, opts) => tableFrom(analyze(txs, opts));

// Names for sale right now: listings whose SALE_DAYS have not run out and whose owner still holds the name. Oldest first.
export function salesFrom({ sales, regs, holds }, now = Date.now()) {
  const owner = new Map((regs || []).map((r) => [r.name, r.owner]));
  const out = [];
  for (const [name, s] of sales || []) {
    if (!(s.time > 0) || s.time + SALE_MS <= now) continue;
    if (regs && owner.get(name) !== s.owner) continue;
    const r = holds?.get(name), running = r && r.seller === s.owner && r.price === s.price && r.time + HOLD_MS >= now;
    out.push({ name, price: s.price, owner: s.owner, height: s.height, hash: s.hash, since: s.time, until: s.time + SALE_MS, deposit: depositOf(s.price),
      ...(running ? { reserved: { by: r.buyer, since: r.time, until: r.time + HOLD_MS, paid: r.paid } } : {}) });
  }
  return out.sort((a, b) => a.height - b.height || (a.hash < b.hash ? -1 : 1));
}

// Open transfer offers right now: the offering wallet still owns the name and the offer has not run out. `acceptFrom` is when the recipient may accept.
export function transfersFrom({ offers, regs }, now = Date.now()) {
  const owner = new Map((regs || []).map((r) => [r.name, r.owner]));
  const out = [];
  for (const [name, o] of offers || []) {
    if (!(o.time > 0) || o.time + XFER_OPEN_MS < now || owner.get(name) !== o.from) continue;
    out.push({ name, from: o.from, to: o.to, since: o.time, acceptFrom: o.time + XFER_WAIT_MS, until: o.time + XFER_OPEN_MS, hash: o.hash });
  }
  return out.sort((a, b) => a.since - b.since || (a.hash < b.hash ? -1 : 1));
}

// Is any campaign open (slots left, not expired)? If not, the app hides the gift box
export const giftOpenFrom = ({ campaigns }, now = Date.now()) => [...campaigns.values()].some((c) => c.until >= now && c.left > 0);
export const giftOpen = (txs, opts, now) => giftOpenFrom(analyze(txs, opts), now);
// A campaign's current state (slots left, last day), looked up by fingerprint without the code
export function giftStatusFrom({ campaigns }, code) {
  const c = campaigns.get(giftHash(code));
  return c ? { left: Math.max(0, c.left), until: c.until, minLength: GIFT_MIN_LEN } : null;
}
export const giftStatus = (txs, opts, code) => giftStatusFrom(analyze(txs, opts), code);
// Are this parent's sub-names open right now (latest altac/altkapa)
export const subsOpen = (txs, opts, parent) => analyze(txs, opts).openSubs.has(parent);

export function paymentsFor(request, txs) {
  const to = compact(request.to);
  const tag = 'ode:' + request.id;
  const known = new Set(request.payments.map((p) => p.hash));
  const out = [];
  for (const t of txs) {
    if (compact(t.recipient) !== to || known.has(t.transactionHash)) continue;
    if (t.state !== 'included' && t.state !== 'confirmed') continue;
    if (t.executionResult === false) continue;
    let text = '';
    try { text = t.data?.raw ? Buffer.from(t.data.raw, 'hex').toString('utf8').trim() : ''; } catch {}
    if (text !== tag && !text.startsWith(tag + ' ')) continue;
    known.add(t.transactionHash);
    out.push({ from: compact(t.sender), value: t.value, hash: t.transactionHash, height: t.blockHeight, time: t.timestamp });
  }
  return out;
}

// Usage per week for the public chart. Weeks start on Monday 00:00 UTC, oldest first; the last one is this week, at most `max` of them.
// names: [{ time, gift }] (parent names; gift = registered free, by a gift code or by the registry). payments: [{ time, from, value }].
// Each week: new names and how many of them were gifts, payments, the distinct wallets that paid, and the NIM paid.
export const WEEK_MS = 7 * 864e5;
export const weekStart = (ms) => { const d = new Date(ms); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); };
export function weeklyUsage({ names = [], payments = [], now = Date.now(), max = 12 } = {}) {
  const last = weekStart(now);
  const times = [...names, ...payments].map((x) => Number(x?.time) || 0).filter((t) => t > 0 && t <= now);
  const first = Math.max(times.length ? weekStart(Math.min(...times)) : last, last - (max - 1) * WEEK_MS);
  const weeks = [];
  for (let s = first; s <= last; s += WEEK_MS) weeks.push({ start: s, names: 0, gifts: 0, payments: 0, payers: new Set(), luna: 0 });
  const at = (time) => { const t = Number(time) || 0; return t >= first && t <= now ? weeks[Math.floor((t - first) / WEEK_MS)] : null; };
  for (const n of names) { const w = at(n?.time); if (w) { w.names++; if (n.gift) w.gifts++; } }
  for (const p of payments) {
    const w = at(p?.time); if (!w) continue;
    w.payments++; w.luna += Number(p.value) || 0;
    if (p.from) w.payers.add(compact(p.from));
  }
  return weeks.map((w) => ({ start: w.start, names: w.names, gifts: w.gifts, payments: w.payments, payers: w.payers.size, nim: w.luna / 1e5 }));
}
