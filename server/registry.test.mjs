// The registry reads purchases from the sellers' own wallets: a stand-in chain, no network. Run: node registry.test.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRegistry } from './registry.mjs';
import { depositOf, HOLD_MS } from './rules.mjs';

const REG = 'NQ38 H97B FAXR KR9J M2ES UPT0 LDA4 RLUE 0YNK';
const S = 'NQ89 0SP0 5SR6 6YTB L76X RYYU L2CC FV2V M9R3', B = 'NQ39 79PC JM4L N7JR PF8M EASA 7N0T BDFG AL76', C = 'NQ44 XGY3 JVJT U1X2 XHBS 6852 GMFG TB1M K6X5';
const PRICES = [[1, 100000e5], [2, 1000e5], [3, 500e5], [4, 200e5], [5, 50e5]];
const compact = (a) => String(a || '').replace(/\s/g, '').toUpperCase();
const hex = (s) => Buffer.from(s, 'utf8').toString('hex');
let seq = 0;
const tx = (o) => ({ transactionHash: 'h' + String(++seq).padStart(4, '0'), state: 'confirmed', executionResult: true, senderType: 'basic', recipientType: 'basic', value: 1, ...o, data: { raw: hex(o.note) } });
const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log('ok', name); };

// a chain that serves what the test puts in, by address, and hands live transactions to whoever listens to that address
function fakeChain() {
  const all = [], listeners = [], reads = [];
  return {
    all, reads,
    history: async (address, since = 0) => { reads.push([compact(address), since]); return all.filter((x) => (compact(x.recipient) === compact(address) || compact(x.sender) === compact(address)) && (x.blockHeight ?? 0) >= since); },
    listen: async (addresses, fn) => { listeners.push([addresses.map(compact), fn]); },
    push(x) { all.push(x); for (const [as, fn] of listeners) if (as.includes(compact(x.recipient)) || as.includes(compact(x.sender))) fn(x); },
    creatorOf: async () => null, vaultOwnerOf: async () => null,
  };
}
const dir = mkdtempSync(join(tmpdir(), 'pigeon-reg-'));
const open = (chain, file = 'c' + (++seq) + '.json') => createRegistry({ chain, registry: REG, prices: PRICES, cacheFile: join(dir, file), log: () => {} });
const now = Date.now(), PRICE = 500e5, DEP = depositOf(PRICE);
const past = (chain) => {
  chain.all.push(tx({ note: 'nim:kahve', sender: S, recipient: REG, value: 50e5, blockHeight: 100, timestamp: now - 9e7 }));
  chain.all.push(tx({ note: 'sat:kahve:500', sender: S, recipient: REG, blockHeight: 200, timestamp: now - 10 * 60e3 }));
};

await t('a purchase already on chain is read at start from the seller\'s wallet', async () => {
  const chain = fakeChain(); past(chain);
  chain.all.push(tx({ note: 'ayir:kahve:500', sender: B, recipient: S, value: DEP, blockHeight: 300, timestamp: now - 8 * 60e3 }));
  chain.all.push(tx({ note: 'bedel:kahve', sender: B, recipient: S, value: PRICE - DEP, blockHeight: 310, timestamp: now - 7 * 60e3 }));
  chain.all.push(tx({ note: 'hello', sender: C, recipient: S, value: 9e5, blockHeight: 305, timestamp: now - 7.5 * 60e3 }));
  const r = await open(chain);
  assert.equal(r.lookup('kahve').address, compact(B));
  assert.equal(r.lookup('kahve').moved.sold, PRICE);
  assert.equal(r.forSale().length, 0);
  assert.deepEqual(chain.reads.map((x) => x[0]), [compact(REG), compact(S)]);
  assert.equal(chain.reads[1][1], 199);   // from the block of the first listing on, not the seller's whole past
});
await t('a listed name shows its price, deposit and, once reserved, who holds it', async () => {
  const chain = fakeChain(); past(chain);
  const r = await open(chain);
  assert.equal(r.lookup('kahve').address, compact(S));
  assert.deepEqual({ price: r.forSale()[0].price, deposit: r.forSale()[0].deposit, reserved: r.forSale()[0].reserved }, { price: PRICE, deposit: DEP, reserved: undefined });
  chain.push(tx({ note: 'ayir:kahve:500', sender: B, recipient: S, value: DEP, blockHeight: 300, timestamp: now - 60e3 }));
  await wait();
  const s = r.lookup('kahve').sale;
  assert.equal(s.reserved.by, compact(B));
  assert.equal(s.reserved.until, now - 60e3 + HOLD_MS);
  assert.equal(r.list().find((x) => x.name === 'kahve').sale.reservedUntil, now - 60e3 + HOLD_MS);
  // a plain payment to the seller, or a note for another name, changes nothing
  chain.push(tx({ note: 'thanks', sender: C, recipient: S, value: PRICE, blockHeight: 301, timestamp: now - 50e3 }));
  chain.push(tx({ note: 'bedel:cay', sender: B, recipient: S, value: PRICE, blockHeight: 302, timestamp: now - 40e3 }));
  await wait();
  assert.equal(r.lookup('kahve').address, compact(S));
  // the rest arrives live: the name moves
  chain.push(tx({ note: 'bedel:kahve', sender: B, recipient: S, value: PRICE - DEP, blockHeight: 310, timestamp: now - 30e3 }));
  await wait();
  assert.equal(r.lookup('kahve').address, compact(B));
  assert.deepEqual(r.namesOf(B), ['kahve']);
  assert.deepEqual(r.namesOf(S), []);
});
await t('a wallet that lists later is read from then on; the buyer who lists again is read too', async () => {
  const chain = fakeChain();
  chain.all.push(tx({ note: 'nim:kahve', sender: S, recipient: REG, value: 50e5, blockHeight: 100, timestamp: now - 9e7 }));
  const r = await open(chain);
  assert.deepEqual(chain.reads.map((x) => x[0]), [compact(REG)]);
  chain.push(tx({ note: 'sat:kahve:500', sender: S, recipient: REG, blockHeight: 200, timestamp: now - 20 * 60e3 }));
  await wait();
  assert.equal(r.forSale().length, 1);
  chain.push(tx({ note: 'ayir:kahve:500', sender: B, recipient: S, value: PRICE, blockHeight: 300, timestamp: now - 19 * 60e3 }));
  await wait();
  assert.equal(r.lookup('kahve').address, compact(B));
  chain.push(tx({ note: 'sat:kahve:700', sender: B, recipient: REG, blockHeight: 400, timestamp: now - 10 * 60e3 }));
  await wait();
  chain.push(tx({ note: 'ayir:kahve:700', sender: C, recipient: B, value: 700e5, blockHeight: 500, timestamp: now - 9 * 60e3 }));
  await wait();
  assert.equal(r.lookup('kahve').address, compact(C));
  assert.equal(r.lookup('kahve').moved.from, compact(B));
});
await t('a restart reads the same result again', async () => {
  const chain = fakeChain(); past(chain);
  chain.all.push(tx({ note: 'ayir:kahve:500', sender: B, recipient: S, value: PRICE, blockHeight: 300, timestamp: now - 8 * 60e3 }));
  const a = await open(chain, 'same.json'); await wait(1700);   // the cache is written a moment later
  const b = await open(chain, 'same.json');
  assert.equal(a.lookup('kahve').address, compact(B));
  assert.equal(b.lookup('kahve').address, compact(B));
});
await t('a seller wallet that cannot be read stops the start instead of showing a half-read registry', async () => {
  const chain = fakeChain(); past(chain);
  const history = chain.history;
  chain.history = async (address, since) => { if (compact(address) === compact(S)) throw new Error('no peers'); return history(address, since); };
  await assert.rejects(open(chain), /no peers/);
});

rmSync(dir, { recursive: true, force: true });
console.log(`${n} tests passed`);
process.exit(0);
