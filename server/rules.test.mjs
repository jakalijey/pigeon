import assert from 'node:assert/strict';
import { buildTable, parseNote, priceOf, isValidName, paymentsFor, parseGift, parseRedeem, giftHash, giftStatus, giftOpen, GIFT_MIN_LEN, parseSub, isValidFullName, parseSubToggle, subsOpen, analyze, parsePrices, parseSale, parseUnsale, salesFrom, SALE_MS, parseReserve, parsePayment, depositOf, HOLD_MS, parseTransfer, parseTransferCancel, parseAccept, transfersFrom, recipientCode, addressFromBytes, bytesFromAddress, XFER_WAIT_MS, XFER_OPEN_MS, weeklyUsage, weekStart } from './rules.mjs';

const REG = 'NQ31 7GP4 BBVA MCYB D6DG JU0N E1YH RFQ2 G5DB';
const PRICES = [[1, 100000e5], [2, 1000e5], [3, 500e5], [4, 200e5], [5, 50e5]];
const compact = (a) => String(a || '').replace(/\s/g, '').toUpperCase();
const hex = (s) => Buffer.from(s, 'utf8').toString('hex');
const tx = (o) => ({ recipient: REG, state: 'confirmed', executionResult: true, value: 200e5, blockHeight: 100, transactionHash: 'aa', sender: 'NQ00 AAAA', ...o, data: { raw: hex(o.note ?? 'nim:mert') } });
const opts = { registry: REG, prices: PRICES };
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };

t('note parsing', () => {
  assert.equal(parseNote(hex('nim:mert')), 'mert');
  assert.equal(parseNote(hex('nim:Mert')), null);
  assert.equal(parseNote(hex('nim:me rt')), null);
  assert.equal(parseNote(hex('hello')), null);
  assert.equal(parseNote(hex('nim:-mert')), null);
});
t('valid names', () => { assert.ok(isValidName('a1-b')); assert.ok(!isValidName('a--b')); assert.ok(!isValidName('x'.repeat(33))); });
t('price by length', () => { assert.equal(priceOf('ab', PRICES), 1000e5); assert.equal(priceOf('abcd', PRICES), 200e5); assert.equal(priceOf('abcdefgh', PRICES), 50e5); assert.equal(priceOf('a', PRICES), 100000e5); });
t('first registration wins', () => {
  const { names } = buildTable([tx({ sender: 'NQ02 BBBB', blockHeight: 120, transactionHash: 'b1' }), tx({ sender: 'NQ01 AAAA', blockHeight: 110, transactionHash: 'a1' })], opts);
  assert.equal(names.get('mert').owner, 'NQ01AAAA');
});
t('same block: lower hash wins', () => {
  const { names } = buildTable([tx({ sender: 'NQ02 BBBB', transactionHash: 'ff' }), tx({ sender: 'NQ01 AAAA', transactionHash: '0f' })], opts);
  assert.equal(names.get('mert').owner, 'NQ01AAAA');
});
t('underpaid is ignored', () => { const { names } = buildTable([tx({ note: 'nim:abc', value: 499e5 })], opts); assert.equal(names.size, 0); });
t('pending or failed is ignored', () => {
  assert.equal(buildTable([tx({ state: 'pending' })], opts).names.size, 0);
  assert.equal(buildTable([tx({ executionResult: false })], opts).names.size, 0);
});
t('other recipient is ignored', () => { assert.equal(buildTable([tx({ recipient: 'NQ99 ZZZZ' })], opts).names.size, 0); });
t('reserved names cannot be taken', () => { assert.equal(buildTable([tx({ note: 'nim:nimiq', value: 1e12 })], opts).names.size, 0); });
t('primary name is the earliest', () => {
  const { primary } = buildTable([tx({ note: 'nim:second', blockHeight: 200, transactionHash: 'c' }), tx({ note: 'nim:first', blockHeight: 150, transactionHash: 'd' })], opts);
  assert.equal(primary.get('NQ00AAAA'), 'first');
});
t('request payments match the ode note', () => {
  const r = { id: 'ab12cd34', to: 'NQ55 TTTT', payments: [{ hash: 'old' }] };
  const p = (o) => tx({ recipient: 'NQ55 TTTT', ...o });
  const found = paymentsFor(r, [
    p({ note: 'ode:ab12cd34', transactionHash: 'h1', value: 5e5 }),
    p({ note: 'ode:ab12cd34 coffee', transactionHash: 'h2', value: 3e5 }),
    p({ note: 'ode:ab12cd345', transactionHash: 'h3' }),
    p({ note: 'ode:ab12cd34', transactionHash: 'old' }),
    p({ note: 'ode:ab12cd34', transactionHash: 'h4', state: 'pending' }),
    p({ note: 'ode:ab12cd34', transactionHash: 'h5', executionResult: false }),
    tx({ note: 'ode:ab12cd34', transactionHash: 'h6' }),
    p({ note: 'ode:ab12cd34', transactionHash: 'h1' }),
  ]);
  assert.deepEqual(found.map((f) => f.hash), ['h1', 'h2']);
  assert.equal(found.reduce((a, f) => a + f.value, 0), 8e5);
});
t('exact price is enough', () => { assert.equal(buildTable([tx({ note: 'nim:abcd', value: 200e5 })], opts).names.size, 1); });
t('included state counts', () => { assert.equal(buildTable([tx({ state: 'included' })], opts).names.size, 1); });
t('invalidated and expired are ignored', () => {
  assert.equal(buildTable([tx({ state: 'invalidated' })], opts).names.size, 0);
  assert.equal(buildTable([tx({ state: 'expired' })], opts).names.size, 0);
});
t('32 letters ok, 33 not', () => { assert.ok(isValidName('a'.repeat(32))); assert.ok(!isValidName('a'.repeat(33))); assert.equal(parseNote(hex('nim:' + 'a'.repeat(33))), null); });
t('note with spaces around is trimmed', () => { assert.equal(parseNote(hex('  nim:mert ')), 'mert'); });
t('registry address with or without spaces', () => {
  assert.equal(buildTable([tx({ recipient: REG.replace(/\s/g, '') })], opts).names.size, 1);
  assert.equal(buildTable([tx({})], { ...opts, registry: REG.replace(/\s/g, '').toLowerCase() }).names.size, 1);
});
t('second name does not change primary', () => {
  const { names, primary } = buildTable([tx({ note: 'nim:first', blockHeight: 100, transactionHash: 'a' }), tx({ note: 'nim:second', blockHeight: 101, transactionHash: 'b' })], opts);
  assert.equal(names.size, 2); assert.equal(primary.get('NQ00AAAA'), 'first');
});
t('late payment for taken name keeps first owner', () => {
  const { names } = buildTable([tx({ sender: 'NQ01 AAAA', blockHeight: 100 }), tx({ sender: 'NQ02 BBBB', blockHeight: 300, value: 1e12, transactionHash: 'zz' })], opts);
  assert.equal(names.get('mert').owner, 'NQ01AAAA');
});
t('short names cost more', () => { assert.ok(priceOf('ab', PRICES) > priceOf('abc', PRICES)); assert.ok(priceOf('abc', PRICES) > priceOf('abcd', PRICES)); assert.ok(priceOf('abcd', PRICES) > priceOf('abcde', PRICES)); });
t('uppercase or bad notes never register', () => {
  for (const n of ['NIM:mert', 'nim: mert', 'nim:mert!', 'nim:', 'nimmert', 'nim:a--b']) assert.equal(buildTable([tx({ note: n, value: 1e12 })], opts).names.size, 0, n);
});
t('request payment ignores other address and wrong state', () => {
  const r = { id: '0000aaaa', to: 'NQ55 TTTT', payments: [] };
  assert.equal(paymentsFor(r, [tx({ recipient: 'NQ55 TTTT', note: 'ode:0000aaaa', state: 'invalidated' })]).length, 0);
  assert.equal(paymentsFor(r, [tx({ recipient: 'NQ55 TTTX', note: 'ode:0000aaaa' })]).length, 0);
  assert.equal(paymentsFor(r, [tx({ recipient: 'NQ55TTTT', note: 'ode:0000aaaa' })]).length, 1);
});
// --- hediye kodu (kampanya)
const DAY = Date.UTC(2026, 10, 15, 12);                       // 15 Nov 2026, noon
const camp = (o) => ({ sender: REG, recipient: 'NQ07 0000 0000 0000 0000 0000 0000 0000 0000', value: 1, blockHeight: 100, transactionHash: 'g0', state: 'confirmed', executionResult: true, timestamp: DAY - 86400000, ...o, data: { raw: hex(o.note) } });
const red = (o) => tx({ value: 1, timestamp: DAY, blockHeight: 200, ...o });
const CODE = 'HIVE100', H = giftHash(CODE);
const C = (count = 2, until = '20261130', extra = {}) => camp({ note: `hediye:${H}:${count}:${until}`, ...extra });

t('gift: note parsing', () => {
  assert.deepEqual(parseGift(hex(`hediye:${H}:100:20261130`)), { hash: H, count: 100, until: Date.UTC(2026, 10, 30, 23, 59, 59, 999) });
  assert.equal(parseGift(hex(`hediye:${H}:0:20261130`)), null);
  assert.equal(parseGift(hex(`hediye:XYZ:5:20261130`)), null);
  assert.deepEqual(parseRedeem(hex('nim:lavanta:HIVE100')), { name: 'lavanta', code: 'HIVE100' });
  assert.equal(parseRedeem(hex('nim:lavanta')), null);
  assert.equal(parseNote(hex('nim:lavanta:HIVE100')), null);   // the plain rule does not treat the gift note as a registration
  assert.equal(giftHash('hive100'), giftHash(' HIVE100 '));     // case and spaces do not matter
});
t('gift: valid code registers a 5+ name for free', () => {
  const { names } = buildTable([C(), red({ note: 'nim:lavanta:HIVE100', transactionHash: 'r1' })], opts);
  assert.equal(names.get('lavanta')?.owner, 'NQ00AAAA'); assert.equal(names.get('lavanta')?.gift, true);
});
t('gift: short names are not gifted', () => {
  const { names } = buildTable([C(), red({ note: 'nim:abcd:HIVE100', transactionHash: 'r1' })], opts);
  assert.equal(names.size, 0); assert.equal(GIFT_MIN_LEN, 5);
});
t('gift: quota runs out', () => {
  const { names } = buildTable([C(2), red({ note: 'nim:birinci:HIVE100', transactionHash: 'r1', sender: 'NQ01 BIR' }), red({ note: 'nim:ikinci:HIVE100', transactionHash: 'r2', blockHeight: 201, sender: 'NQ02 IKI' }), red({ note: 'nim:ucuncu:HIVE100', transactionHash: 'r3', blockHeight: 202, sender: 'NQ03 UC' })], opts);
  assert.ok(names.has('birinci') && names.has('ikinci')); assert.ok(!names.has('ucuncu'));
});
t('gift: one address gets at most one gift per campaign', () => {
  const { names } = buildTable([C(5), red({ note: 'nim:birinci:HIVE100', transactionHash: 'r1' }), red({ note: 'nim:ikinci:HIVE100', transactionHash: 'r2', blockHeight: 201 })], opts);
  assert.ok(names.has('birinci')); assert.ok(!names.has('ikinci'));
});
t('gift: expired campaign does not work', () => {
  const { names } = buildTable([C(5, '20261114'), red({ note: 'nim:lavanta:HIVE100', transactionHash: 'r1' })], opts);
  assert.equal(names.size, 0);
});
t('gift: only the registry can open a campaign', () => {
  const { names } = buildTable([C(5, '20261130', { sender: 'NQ66 KOTU' }), red({ note: 'nim:lavanta:HIVE100', transactionHash: 'r1' })], opts);
  assert.equal(names.size, 0);
});
t('gift: redemption before the campaign does not count', () => {
  const { names } = buildTable([C(5, '20261130', { blockHeight: 300 }), red({ note: 'nim:lavanta:HIVE100', transactionHash: 'r1', blockHeight: 200 })], opts);
  assert.equal(names.size, 0);
});
t('gift: wrong code falls back to the normal price', () => {
  assert.equal(buildTable([C(), red({ note: 'nim:lavanta:YANLIS1' })], opts).names.size, 0);
  assert.equal(buildTable([C(), red({ note: 'nim:lavanta:YANLIS1', value: 50e5 })], opts).names.size, 1);
});
t('gift: a taken name does not use the quota', () => {
  const { names } = buildTable([C(1), tx({ note: 'nim:lavanta', value: 50e5, blockHeight: 150, transactionHash: 'p1', sender: 'NQ09 ILK' }), red({ note: 'nim:lavanta:HIVE100', transactionHash: 'r1' }), red({ note: 'nim:baskasi:HIVE100', transactionHash: 'r2', blockHeight: 201 })], opts);
  assert.equal(names.get('lavanta').owner, 'NQ09ILK'); assert.equal(names.get('baskasi')?.gift, true);
});
t('gift: failed or pending campaign tx is ignored', () => {
  assert.equal(buildTable([C(5, '20261130', { state: 'pending' }), red({ note: 'nim:lavanta:HIVE100' })], opts).names.size, 0);
});
t('gift: other registry payouts (with other notes) change nothing', () => {
  const before = buildTable([tx({ note: 'nim:mert' })], opts);
  const after = buildTable([tx({ note: 'nim:mert' }), camp({ note: 'Garura Hive odul', transactionHash: 'o1' })], opts);
  assert.deepEqual([...after.names.keys()], [...before.names.keys()]);
});
t('gift: status shows the remaining quota', () => {
  const s = giftStatus([C(3), red({ note: 'nim:lavanta:HIVE100', transactionHash: 'r1' })], opts, 'hive100');
  assert.equal(s.left, 2); assert.equal(giftStatus([C(3)], opts, 'BASKA'), null);
});

t('gift: box is shown only while a campaign is open', () => {
  assert.equal(giftOpen([tx({ note: 'nim:mert' })], opts, DAY), false);
  assert.equal(giftOpen([C(1)], opts, DAY), true);
  assert.equal(giftOpen([C(1), red({ note: 'nim:lavanta:HIVE100', transactionHash: 'r1' })], opts, DAY), false);   // hak bitti
  assert.equal(giftOpen([C(5, '20261114')], opts, DAY), false);                                                      // expired
});

// --- personal gift from the registry
const GIVE = (o) => ({ sender: REG, recipient: 'NQ44 XGY3 JVJT U1X2 XHBS 6852 GMFG TB1M K6X5', value: 1, blockHeight: 100, transactionHash: 'k1', state: 'confirmed', executionResult: true, ...o, data: { raw: hex(o.note) } });
t('personal gift: registry gives a name to an address', () => {
  const { names } = buildTable([GIVE({ note: 'nim:sunset' })], opts);
  assert.equal(names.get('sunset')?.owner, 'NQ44XGY3JVJTU1X2XHBS6852GMFGTB1MK6X5'); assert.equal(names.get('sunset')?.personal, true);
});
t('personal gift: only the registry can give, reserved still blocked, first wins', () => {
  assert.equal(buildTable([GIVE({ note: 'nim:sunset', sender: 'NQ66 KOTU' })], opts).names.size, 0);
  assert.equal(buildTable([GIVE({ note: 'nim:nimiq' })], opts).names.size, 0);
  const { names } = buildTable([tx({ note: 'nim:sunset', value: 50e5, blockHeight: 90, transactionHash: 'p0', sender: 'NQ09 ILK' }), GIVE({ note: 'nim:sunset' })], opts);
  assert.equal(names.get('sunset').owner, 'NQ09ILK');
});
t('registry names itself through the burn address', () => {
  const own = GIVE({ recipient: 'NQ07 0000 0000 0000 0000 0000 0000 0000 0000', transactionHash: 'k9', note: 'nim:heylogram' });
  const { names } = buildTable([own], opts);
  assert.equal(names.get('heylogram')?.owner, REG.replace(/\s/g, ''));
  assert.equal(buildTable([{ ...own, sender: 'NQ00 AAAA' }], opts).names.has('heylogram'), false);   // only the registry
  assert.equal(buildTable([{ ...own, note: undefined, data: { raw: Buffer.from('nim:admin').toString('hex') } }], opts).names.has('admin'), false);   // reserved still blocked
});
t('personal gift: payouts without notes change nothing', () => {
  assert.equal(buildTable([GIVE({ note: '' })], opts).names.size, 0);
});
t('personal gift does not use campaign quota', () => {
  const s = giftStatus([C(3), GIVE({ note: 'nim:sunset', blockHeight: 150, transactionHash: 'k2' })], opts, 'HIVE100');
  assert.equal(s.left, 3);
});

// --- alt isim
const OWN = 'NQ01 AAAA';
const parentReg = tx({ note: 'nim:sunset', value: 50e5, blockHeight: 100, transactionHash: 'p1', sender: OWN });
const sub = (note, o = {}) => tx({ note, value: 1, blockHeight: 200, transactionHash: 's' + note.length, sender: OWN, ...o });
const PLAYER = 'NQ39 79PC JM4L N7JR PF8M EASA 7N0T BDFG AL76';
t('sub-name: parsing', () => {
  assert.deepEqual(parseSub(hex('alt:mert.sunset')), { sub: 'mert', parent: 'sunset', name: 'mert.sunset', to: null });
  assert.equal(parseSub(hex(`alt:mert.sunset:${PLAYER.replace(/ /g, '')}`)).to, PLAYER.replace(/ /g, ''));
  assert.equal(parseSub(hex('alt:Mert.sunset')), null);
  assert.equal(parseSub(hex('alt:a.b.c')), null);
  assert.equal(parseSub(hex('alt:mert.sunset:bozuk')), null);
  assert.ok(isValidFullName('mert.sunset') && isValidFullName('sunset') && !isValidFullName('a.b.c') && !isValidFullName('.sunset'));
});
t('sub-name: parent owner gives a sub-name to a player', () => {
  const { names } = buildTable([parentReg, sub(`alt:mert.sunset:${PLAYER.replace(/ /g, '')}`)], opts);
  assert.equal(names.get('mert.sunset')?.owner, PLAYER.replace(/ /g, '')); assert.equal(names.get('mert.sunset')?.parent, 'sunset');
});
t('sub-name: without an address it goes to the parent owner', () => {
  assert.equal(buildTable([parentReg, sub('alt:mert.sunset')], opts).names.get('mert.sunset')?.owner, 'NQ01AAAA');
});
t('sub-name: only the parent owner can give', () => {
  assert.equal(buildTable([parentReg, sub('alt:mert.sunset', { sender: 'NQ66 KOTU' })], opts).names.has('mert.sunset'), false);
});
t('sub-name: parent must exist before', () => {
  assert.equal(buildTable([sub('alt:mert.sunset', { blockHeight: 50 }), { ...parentReg }], opts).names.has('mert.sunset'), false);
  assert.equal(buildTable([sub('alt:mert.yok')], opts).names.size, 0);
});
t('sub-name: first one wins, same name under two parents is fine', () => {
  const other = tx({ note: 'nim:hive1', value: 50e5, blockHeight: 101, transactionHash: 'p2', sender: OWN });
  const { names } = buildTable([parentReg, other, sub('alt:mert.sunset', { transactionHash: 'a1' }), sub(`alt:mert.sunset:${PLAYER.replace(/ /g, '')}`, { transactionHash: 'a2', blockHeight: 201 }), sub('alt:mert.hive1', { transactionHash: 'a3' })], opts);
  assert.equal(names.get('mert.sunset').owner, 'NQ01AAAA'); assert.ok(names.has('mert.hive1'));
});
t('sub-name: top-level names are unaffected', () => {
  const { names } = buildTable([parentReg, sub('alt:mert.sunset'), tx({ note: 'nim:mert', value: 200e5, blockHeight: 300, transactionHash: 'm1', sender: 'NQ77 BASKA' })], opts);
  assert.equal(names.get('mert').owner, 'NQ77BASKA'); assert.equal(names.get('mert.sunset').owner, 'NQ01AAAA');
});

// --- open sub-names (the player claims one)
const ACK = (open, o = {}) => tx({ note: (open ? 'altac:' : 'altkapa:') + 'sunset', value: 1, blockHeight: 150, transactionHash: 'ac' + (open ? 1 : 0), sender: OWN, ...o });
const P2 = 'NQ88 OYUN CUOY UNCU OYUN CUOY UNCU OYUN CUOY';
t('open subs: toggle parsing', () => {
  assert.deepEqual(parseSubToggle(hex('altac:sunset')), { parent: 'sunset', open: true });
  assert.deepEqual(parseSubToggle(hex('altkapa:sunset')), { parent: 'sunset', open: false });
  assert.equal(parseSubToggle(hex('altac:Sunset')), null);
});
t('open subs: closed by default, a player cannot take one', () => {
  assert.equal(buildTable([parentReg, sub('alt:mert.sunset', { sender: P2 })], opts).names.has('mert.sunset'), false);
});
t('open subs: when the owner opens, a player takes one for himself', () => {
  const { names } = buildTable([parentReg, ACK(true), sub('alt:mert.sunset', { sender: P2 })], opts);
  assert.equal(names.get('mert.sunset')?.owner, compact(P2)); assert.equal(names.get('mert.sunset')?.claimed, true);
});
t('open subs: a player cannot give to someone else', () => {
  assert.equal(buildTable([parentReg, ACK(true), sub(`alt:mert.sunset:${PLAYER.replace(/ /g, '')}`, { sender: P2 })], opts).names.has('mert.sunset'), false);
});
t('open subs: only the owner can open, closing stops new claims', () => {
  assert.equal(buildTable([parentReg, ACK(true, { sender: 'NQ66 KOTU' }), sub('alt:mert.sunset', { sender: P2 })], opts).names.has('mert.sunset'), false);
  const { names } = buildTable([parentReg, ACK(true), sub('alt:ilk.sunset', { sender: P2, transactionHash: 'c1', blockHeight: 160 }), ACK(false, { blockHeight: 170 }), sub('alt:ikinci.sunset', { sender: P2, transactionHash: 'c2', blockHeight: 180 })], opts);
  assert.ok(names.has('ilk.sunset')); assert.ok(!names.has('ikinci.sunset'));
});
t('open subs: status', () => {
  assert.equal(subsOpen([parentReg, ACK(true)], opts, 'sunset'), true);
  assert.equal(subsOpen([parentReg, ACK(true), ACK(false, { blockHeight: 170 })], opts, 'sunset'), false);
  assert.equal(subsOpen([parentReg], opts, 'sunset'), false);
});

t('address checksum: a mistyped address gets nothing', () => {
  assert.equal(buildTable([GIVE({ note: 'nim:sunset', recipient: 'NQ44 XGY3 JVJT U1X2 XHBS 6852 GMFG TB1M K6X6' })], opts).names.size, 0);
  assert.equal(buildTable([parentReg, sub('alt:mert.sunset:NQ3979PCJM4LN7JRPF8MEASA7N0TBDFGAL77')], opts).names.has('mert.sunset'), false);
});
t('reverse name: a sub-name given by someone else does not become your name', () => {
  const { primary } = buildTable([parentReg, sub(`alt:dolandirici.sunset:${PLAYER.replace(/ /g, '')}`)], opts);
  assert.equal(primary.get(PLAYER.replace(/ /g, '')), undefined);
  const own = buildTable([parentReg, ACK(true), sub('alt:mert.sunset', { sender: PLAYER })], opts);
  assert.equal(own.primary.get(PLAYER.replace(/ /g, '')), 'mert.sunset');
});
t('reserved words cannot be sub-names', () => {
  assert.equal(buildTable([parentReg, sub('alt:admin.sunset')], opts).names.has('admin.sunset'), false);
});
t('registry branch: an HTLC sender cannot act as the registry', () => {
  assert.equal(buildTable([GIVE({ note: 'nim:sunset', senderType: 'htlc' })], opts).names.size, 0);
  assert.equal(buildTable([GIVE({ note: 'nim:sunset', payer: 'NQ99 BASKA' })], opts).names.size, 0);
});
t('pending creator: a tx whose sender is not resolved yet is skipped', () => {
  assert.equal(buildTable([tx({ note: 'nim:mert', sender: null })], opts).names.size, 0);
});

t('display name: the owner chooses, latest choice wins', () => {
  const A = compact('NQ00 AAAA'), r0 = tx({ note: 'nim:first', blockHeight: 100, transactionHash: 'a' }), r1 = tx({ note: 'nim:second', blockHeight: 101, transactionHash: 'b' });
  assert.equal(buildTable([r0, r1], opts).primary.get(A), 'first');
  const pick = (name, h, o = {}) => tx({ note: 'ana:' + name, value: 1, blockHeight: h, transactionHash: 'p' + h, ...o });
  assert.equal(buildTable([r0, r1, pick('second', 102)], opts).primary.get(A), 'second');
  assert.equal(buildTable([r0, r1, pick('second', 102), pick('first', 103)], opts).primary.get(A), 'first');
});
t('display name: a name of someone else, an unregistered name or a too-early choice do nothing', () => {
  const A = compact('NQ00 AAAA'), B = compact('NQ02 BBBB');
  const r0 = tx({ note: 'nim:first', blockHeight: 100, transactionHash: 'a' }), rb = tx({ note: 'nim:other', sender: 'NQ02 BBBB', blockHeight: 100, transactionHash: 'b' });
  const pick = (name, h, o = {}) => tx({ note: 'ana:' + name, value: 1, blockHeight: h, transactionHash: 'p' + h, ...o });
  const t1 = buildTable([r0, rb, pick('other', 102), pick('nobody', 103)], opts);
  assert.equal(t1.primary.get(A), 'first'); assert.equal(t1.primary.get(B), 'other');
  assert.equal(buildTable([pick('first', 99), r0], opts).primary.get(A), 'first');
  const r2 = tx({ note: 'nim:second', blockHeight: 101, transactionHash: 'c' });
  assert.equal(buildTable([r0, pick('second', 100.5), r2], opts).primary.get(A), 'first', 'the name must exist before the choice');
});
t('display name: a sub-name can be chosen, also one given by someone else, but only by its owner', () => {
  const P = compact('NQ00 AAAA'), G = PLAYER, G2 = compact(G);
  const top = tx({ note: 'nim:sunset', blockHeight: 100, transactionHash: 'a' }), give = tx({ note: 'alt:lale.sunset:' + G2, value: 1, blockHeight: 101, transactionHash: 'b' });
  const pick = (o) => tx({ note: 'ana:lale.sunset', value: 1, blockHeight: 102, transactionHash: 'c', ...o });
  assert.equal(buildTable([top, give], opts).primary.get(G2), undefined);
  assert.equal(buildTable([top, give, pick({ sender: G })], opts).primary.get(G2), 'lale.sunset');
  assert.equal(buildTable([top, give, pick({})], opts).primary.get(P), 'sunset', 'the parent owner cannot choose a name that belongs to another');
  assert.equal(buildTable([top, give, pick({})], opts).names.size, 2);
});

// --- fiyat duyurusu (price table on chain)
const NEW = 'fiyat:39400,31500,19700,11800,3940';
const ann = (o) => camp({ note: NEW, ...o });

t('prices: note parsing', () => {
  assert.deepEqual(parsePrices(hex(NEW)), [[1, 39400e5], [2, 31500e5], [3, 19700e5], [4, 11800e5], [5, 3940e5]]);
  assert.equal(parsePrices(hex('fiyat:1,2,3,4')), null);
  assert.equal(parsePrices(hex('fiyat:0,2,3,4,5')), null);
  assert.equal(parsePrices(hex('fiyat:1,2,3,4,5,6')), null);
  assert.equal(parsePrices(hex('fiyat:1.5,2,3,4,5')), null);
});

t('prices: names registered before the announcement stay, later ones pay the new price', () => {
  const txs = [
    tx({ note: 'nim:kiraz', value: 50e5, blockHeight: 90, transactionHash: 'a1' }),
    ann({ blockHeight: 100, transactionHash: 'g1' }),
    tx({ note: 'nim:kahve', value: 50e5, blockHeight: 101, transactionHash: 'a2' }),
    tx({ note: 'nim:deniz', value: 3940e5, blockHeight: 102, transactionHash: 'a3' }),
  ];
  const { names } = buildTable(txs, opts);
  assert.ok(names.has('kiraz')); assert.ok(!names.has('kahve')); assert.ok(names.has('deniz'));
  assert.deepEqual(analyze(txs, opts).prices, parsePrices(hex(NEW)));
});

t('prices: a registration in the same block as the announcement pays the old price', () => {
  const txs = [ann({ blockHeight: 100, transactionHash: '00' }), tx({ note: 'nim:kiraz', value: 50e5, blockHeight: 100, transactionHash: 'ff' })];
  assert.ok(buildTable(txs, opts).names.has('kiraz'));
});

t("prices: only the registry's own plain account can announce", () => {
  const tries = [
    { ...ann({ blockHeight: 100 }), sender: 'NQ00 CCCC' },
    { ...ann({ blockHeight: 100 }), senderType: 'htlc' },
    { ...ann({ blockHeight: 100 }), payer: 'NQ00 VAULT' },
    tx({ note: NEW, value: 1, blockHeight: 100, transactionHash: 'x1' }),
  ];
  for (const a of tries) {
    const txs = [a, tx({ note: 'nim:kahve', value: 50e5, blockHeight: 101, transactionHash: 'a2' })];
    assert.ok(buildTable(txs, opts).names.has('kahve'));
    assert.deepEqual(analyze(txs, opts).prices, PRICES);
  }
});

t('prices: the configured table holds until the first announcement', () => {
  assert.deepEqual(analyze([tx({ note: 'nim:kiraz', value: 50e5 })], opts).prices, PRICES);
});

t('prices: a later announcement replaces an earlier one; a wrong gift code pays the price in force', () => {
  const txs = [ann({ blockHeight: 100, transactionHash: 'g1' }), camp({ note: 'fiyat:100000,1000,500,200,60', blockHeight: 110, transactionHash: 'g2' }),
    tx({ note: 'nim:kahve:WRONG1', value: 60e5, blockHeight: 120, transactionHash: 'a5' })];
  assert.ok(buildTable(txs, opts).names.has('kahve'));
  assert.equal(priceOf('kahve', analyze(txs, opts).prices), 60e5);
});

// ---- usage per week (the chart in the hive window)
const MON = Date.UTC(2026, 10, 30);   // Monday 30 November 2026, 00:00 UTC
const ONE_DAY = 864e5;
t('weeks start on Monday 00:00 UTC', () => {
  assert.equal(weekStart(MON), MON);
  assert.equal(weekStart(MON - 1), MON - 7 * ONE_DAY);                              // Sunday 23:59:59.999 is the week before
  assert.equal(weekStart(MON + 7 * ONE_DAY - 1), MON);                              // the last millisecond of Sunday 6 December
  assert.equal(weekStart(Date.UTC(2026, 0, 1, 12)), Date.UTC(2025, 11, 29));    // across the new year
});
t('usage per week: gift names apart, payments and distinct payers', () => {
  const now = MON + 2 * ONE_DAY + 3600e3;
  const names = [{ time: MON - 14 * ONE_DAY + 5, gift: false }, { time: MON - 14 * ONE_DAY + 9, gift: true }, { time: MON + ONE_DAY, gift: false }];
  const payments = [
    { time: MON - 7 * ONE_DAY + 1, from: 'NQ11 AAAA', value: 1e5 }, { time: MON - 7 * ONE_DAY + 2, from: 'nq11aaaa', value: 50000 },   // one wallet, two payments
    { time: MON - 6 * ONE_DAY, from: 'NQ22 BBBB', value: 2e5 },
    { time: MON + 10, from: 'NQ11 AAAA', value: 1e5 },                                                                            // the same wallet again this week
  ];
  const w = weeklyUsage({ names, payments, now });
  assert.deepEqual(w.map((x) => x.start), [MON - 14 * ONE_DAY, MON - 7 * ONE_DAY, MON]);
  assert.deepEqual(w.map((x) => [x.names, x.gifts, x.payments, x.payers, x.nim]), [[2, 1, 0, 0, 0], [0, 0, 3, 2, 3.5], [1, 0, 1, 1, 1]]);
});
t('usage per week: at most max weeks, the newest kept; future and missing times are left out', () => {
  const now = MON + ONE_DAY;
  const w = weeklyUsage({ names: [{ time: MON - 30 * 7 * ONE_DAY }, { time: MON - 3 * 7 * ONE_DAY }, { time: now + ONE_DAY }, { time: 0 }, {}], now, max: 4 });
  assert.deepEqual(w.map((x) => x.start), [MON - 21 * ONE_DAY, MON - 14 * ONE_DAY, MON - 7 * ONE_DAY, MON]);
  assert.deepEqual(w.map((x) => x.names), [1, 0, 0, 0]);
});
t('usage per week: nothing yet is this week, empty', () => {
  assert.deepEqual(weeklyUsage({ now: MON + 5 }), [{ start: MON, names: 0, gifts: 0, payments: 0, payers: 0, nim: 0 }]);
});

// ---- names for sale: "sat:<name>:<price>" / "satma:<name>" ----
const T0 = Date.UTC(2026, 11, 9, 12);
const own = (o) => tx({ note: 'nim:kahve', sender: 'NQ01 AAAA', blockHeight: 100, transactionHash: 'r1', timestamp: T0 - 864e5, ...o });
const sat = (o) => tx({ note: 'sat:kahve:500', sender: 'NQ01 AAAA', value: 1, blockHeight: 200, transactionHash: 's1', timestamp: T0, ...o });
const forSale = (txs, now = T0 + 1000) => salesFrom(analyze(txs, opts), now);
t('sale: note parsing', () => {
  assert.deepEqual(parseSale(hex('sat:kahve:500')), { name: 'kahve', price: 500e5 });
  assert.deepEqual(parseSale(hex('sat:lema.lemurblocks:40')), { name: 'lema.lemurblocks', price: 40e5 });
  assert.deepEqual(parseSale(hex('sat:kahve:999999999')), { name: 'kahve', price: 999999999e5 });
  for (const bad of ['sat:kahve:0', 'sat:kahve:05', 'sat:kahve:-5', 'sat:kahve:1.5', 'sat:kahve:1e9', 'sat:kahve:1000000000', 'sat:kahve:', 'sat:kahve', 'sat:Kahve:5', 'sat:a..b:5', 'sat:a.b.c:5', 'sat:-kahve:5', 'sat:kahve:5:6', 'SAT:kahve:5', 'sat:kahve:5\nsatma:kahve'])
    assert.equal(parseSale(hex(bad)), null, bad);
  assert.equal(parseUnsale(hex('satma:kahve')), 'kahve');
  assert.equal(parseUnsale(hex('satma:lema.kahve')), 'lema.kahve');
  assert.equal(parseUnsale(hex('satma:kahve:5')), null);
  assert.equal(parseSale(hex('satma:kahve')), null);
  assert.equal(parseNote(hex('sat:kahve:500')), null);
});
t('sale: the owner lists a name; price, owner and the 30 days are kept', () => {
  const s = forSale([own(), sat()]);
  assert.equal(s.length, 1);
  assert.deepEqual({ ...s[0] }, { name: 'kahve', price: 500e5, owner: 'NQ01AAAA', height: 200, hash: 's1', since: T0, until: T0 + SALE_MS, deposit: 10e5 });
});
t('sale: a listing changes no owner and takes no name', () => {
  const a = analyze([own(), sat(), sat({ note: 'sat:bos:5', transactionHash: 's2' })], opts);
  assert.equal(a.regs.length, 1);
  assert.equal(a.regs[0].owner, 'NQ01AAAA');
  assert.equal(a.sales.size, 1);
  assert.equal(buildTable([own(), sat()], opts).names.get('kahve').owner, 'NQ01AAAA');
});
t('sale: a stranger cannot list, relist or unlist someone else\'s name', () => {
  assert.equal(forSale([own(), sat({ sender: 'NQ02 BBBB' })]).length, 0);
  const s = forSale([own(), sat(), sat({ sender: 'NQ02 BBBB', note: 'sat:kahve:1', blockHeight: 210, transactionHash: 's2' }), sat({ sender: 'NQ02 BBBB', note: 'satma:kahve', blockHeight: 220, transactionHash: 's3' })]);
  assert.equal(s.length, 1);
  assert.equal(s[0].price, 500e5);
});
t('sale: a listing sent before the name was registered does not count', () => {
  assert.equal(forSale([own({ blockHeight: 300 }), sat({ blockHeight: 200 })]).length, 0);
  assert.equal(forSale([sat()]).length, 0);
});
t('sale: from a vault (HTLC) only a spend the owner signed counts; a redeem by the recipient alone never does', () => {
  const vault = { senderType: 'htlc', payer: 'NQ77 VVVV' };
  // Nimiq Pay: both parties sign (early-resolve); after the timeout the owner signs alone
  assert.equal(forSale([own(), sat({ ...vault, proofType: 'early-resolve' })]).length, 1);
  assert.equal(forSale([own(), sat({ ...vault, proofType: 'timeout-resolve' })]).length, 1);
  // a swap partner redeeming with the secret signs alone: not the owner's word
  assert.equal(forSale([own(), sat({ ...vault, proofType: 'regular-transfer' })]).length, 0);
  // unknown or missing proof: refused
  assert.equal(forSale([own(), sat({ ...vault })]).length, 0);
  assert.equal(forSale([own(), sat({ ...vault, proofType: 'standard' })]).length, 0);
  assert.equal(forSale([own(), sat({ payer: 'NQ77 VVVV', proofType: 'early-resolve' })]).length, 0);
  // the same holds for taking a listing down
  const down = (o) => sat({ note: 'satma:kahve', ...vault, blockHeight: 210, transactionHash: 's2', ...o });
  assert.equal(forSale([own(), sat(), down({ proofType: 'regular-transfer' })]).length, 1);
  assert.equal(forSale([own(), sat(), down({})]).length, 1);
  assert.equal(forSale([own(), sat(), down({ proofType: 'early-resolve' })]).length, 0);
  // a plain wallet's own transaction (payer = sender) counts as before
  assert.equal(forSale([own(), sat({ senderType: 'basic', payer: 'NQ01 AAAA' })]).length, 1);
});
t('sale: the latest price wins; satma takes it down; listing again works', () => {
  const again = sat({ note: 'sat:kahve:750', blockHeight: 210, transactionHash: 's2', timestamp: T0 + 5000 });
  assert.equal(forSale([own(), sat(), again], T0 + 6000)[0].price, 750e5);
  assert.equal(forSale([again, sat(), own()], T0 + 6000)[0].price, 750e5);
  const down = sat({ note: 'satma:kahve', blockHeight: 220, transactionHash: 's3', timestamp: T0 + 7000 });
  assert.equal(forSale([own(), sat(), again, down], T0 + 8000).length, 0);
  const back = sat({ note: 'sat:kahve:9', blockHeight: 230, transactionHash: 's4', timestamp: T0 + 9000 });
  assert.equal(forSale([own(), sat(), again, down, back], T0 + 9500)[0].price, 9e5);
});
t('sale: same block, the higher hash is the later one', () => {
  const s = forSale([own(), sat({ transactionHash: 'ff', note: 'sat:kahve:2' }), sat({ transactionHash: '0f', note: 'sat:kahve:1' })]);
  assert.equal(s[0].price, 2e5);
});
t('sale: a listing ends by itself after 30 days; one without a time never shows', () => {
  assert.equal(forSale([own(), sat()], T0 + SALE_MS - 1).length, 1);
  assert.equal(forSale([own(), sat()], T0 + SALE_MS).length, 0);
  assert.equal(forSale([own(), sat({ timestamp: undefined })]).length, 0);
});
t('sale: pending, failed or misaddressed listings do not count', () => {
  assert.equal(forSale([own(), sat({ state: 'pending' })]).length, 0);
  assert.equal(forSale([own(), sat({ executionResult: false })]).length, 0);
  assert.equal(forSale([own(), sat({ recipient: 'NQ99 ZZZZ' })]).length, 0);
});
t('sale: a sub-name is listed by its own owner, not by the parent owner', () => {
  const BURN = 'NQ0700000000000000000000000000000000';
  const sub = tx({ note: 'alt:lema.kahve:' + BURN, sender: 'NQ01 AAAA', blockHeight: 150, transactionHash: 'a5', timestamp: T0 - 1000 });
  assert.equal(buildTable([own(), sub], opts).names.get('lema.kahve').owner, BURN);
  assert.equal(forSale([own(), sub, sat({ note: 'sat:lema.kahve:40' })]).length, 0);
  const s = forSale([own(), sub, sat({ note: 'sat:lema.kahve:40', sender: BURN })]);
  assert.equal(s.length, 1);
  assert.equal(s[0].name, 'lema.kahve');
});
t('sale: listing does not disturb registration, primary name or sub-names', () => {
  const txs = [own(), sat(), tx({ note: 'nim:ikinci', sender: 'NQ01 AAAA', blockHeight: 300, transactionHash: 'r2' }), tx({ note: 'ana:ikinci', sender: 'NQ01 AAAA', blockHeight: 310, transactionHash: 'p1' })];
  const tb = buildTable(txs, opts);
  assert.equal(tb.names.size, 2);
  assert.equal(tb.primary.get('NQ01AAAA'), 'ikinci');
  assert.equal(forSale(txs).length, 1);
});
t('sale: several names for sale come oldest first', () => {
  const txs = [own(), tx({ note: 'nim:cay', sender: 'NQ02 BBBB', blockHeight: 101, transactionHash: 'r2', value: 500e5 }),
    sat({ blockHeight: 250 }), sat({ note: 'sat:cay:7', sender: 'NQ02 BBBB', blockHeight: 240, transactionHash: 's0' })];
  assert.deepEqual(forSale(txs).map((x) => x.name), ['cay', 'kahve']);
});

// ---- the owner's word from a vault (HTLC): only a spend the owner signed speaks for them ----
const kasa = (proofType) => ({ senderType: 'htlc', payer: 'NQ77 VVVV', ...(proofType ? { proofType } : {}) });
t('vault: a Nimiq Pay spend (early-resolve) registers, chooses the display name and gives sub-names as before', () => {
  const txs = [
    tx({ note: 'nim:kahve', sender: 'NQ01 AAAA', blockHeight: 100, transactionHash: 'r1', ...kasa('early-resolve') }),
    tx({ note: 'nim:ikinci', sender: 'NQ01 AAAA', blockHeight: 110, transactionHash: 'r2', ...kasa('timeout-resolve') }),
    tx({ note: 'ana:ikinci', sender: 'NQ01 AAAA', blockHeight: 120, transactionHash: 'p1', value: 1, ...kasa('early-resolve') }),
    tx({ note: 'altac:kahve', sender: 'NQ01 AAAA', blockHeight: 130, transactionHash: 'o1', value: 1, ...kasa('early-resolve') }),
    tx({ note: 'alt:lema.kahve', sender: 'NQ02 BBBB', blockHeight: 140, transactionHash: 'c1', value: 1, ...kasa('early-resolve') }),
    tx({ note: 'alt:usta.kahve', sender: 'NQ01 AAAA', blockHeight: 150, transactionHash: 'g1', value: 1, ...kasa('early-resolve') }),
  ];
  const a = analyze(txs, opts), tb = buildTable(txs, opts);
  assert.deepEqual([...tb.names.keys()], ['kahve', 'ikinci', 'lema.kahve', 'usta.kahve']);
  assert.equal(tb.primary.get('NQ01AAAA'), 'ikinci');
  assert.ok(a.openSubs.has('kahve'));
  assert.equal(tb.names.get('lema.kahve').owner, 'NQ02BBBB');
});
t('vault: a redeem by the recipient alone never chooses a display name, opens or gives sub-names', () => {
  const base = [tx({ note: 'nim:kahve', sender: 'NQ01 AAAA', blockHeight: 100, transactionHash: 'r1' }), tx({ note: 'nim:ikinci', sender: 'NQ01 AAAA', blockHeight: 110, transactionHash: 'r2' })];
  for (const proof of ['regular-transfer', undefined, 'standard']) {
    const k = kasa(proof);
    const txs = [...base,
      tx({ note: 'ana:ikinci', sender: 'NQ01 AAAA', blockHeight: 120, transactionHash: 'p1', value: 1, ...k }),
      tx({ note: 'altac:kahve', sender: 'NQ01 AAAA', blockHeight: 130, transactionHash: 'o1', value: 1, ...k }),
      tx({ note: 'alt:destek.kahve:NQ0700000000000000000000000000000000', sender: 'NQ01 AAAA', blockHeight: 140, transactionHash: 'g1', value: 1, ...k }),
      tx({ note: 'alt:kendim.kahve', sender: 'NQ01 AAAA', blockHeight: 150, transactionHash: 'g2', value: 1, ...k }),
    ];
    const a = analyze(txs, opts), tb = buildTable(txs, opts);
    assert.equal(tb.primary.get('NQ01AAAA'), 'kahve', String(proof));
    assert.ok(!a.openSubs.has('kahve'), String(proof));
    assert.deepEqual([...tb.names.keys()], ['kahve', 'ikinci'], String(proof));
  }
});
t('vault: a redeem by the recipient alone cannot close open sub-names or claim one in the owner\'s name', () => {
  const txs = [
    tx({ note: 'nim:kahve', sender: 'NQ01 AAAA', blockHeight: 100, transactionHash: 'r1' }),
    tx({ note: 'altac:kahve', sender: 'NQ01 AAAA', blockHeight: 110, transactionHash: 'o1', value: 1 }),
    tx({ note: 'altkapa:kahve', sender: 'NQ01 AAAA', blockHeight: 120, transactionHash: 'o2', value: 1, ...kasa('regular-transfer') }),
    tx({ note: 'alt:sahte.kahve', sender: 'NQ02 BBBB', blockHeight: 130, transactionHash: 'c1', value: 1, ...kasa('regular-transfer') }),
  ];
  const a = analyze(txs, opts);
  assert.ok(a.openSubs.has('kahve'));
  assert.deepEqual(a.regs.map((r) => r.name), ['kahve']);
});
t('vault: a paid registration by the recipient alone still registers, but never becomes the display name unasked', () => {
  const txs = [tx({ note: 'nim:hediye', sender: 'NQ01 AAAA', blockHeight: 100, transactionHash: 'r1', ...kasa('regular-transfer') })];
  const tb = buildTable(txs, opts);
  assert.equal(tb.names.get('hediye').owner, 'NQ01AAAA');
  assert.equal(tb.names.get('hediye').given, true);
  assert.equal(tb.primary.get('NQ01AAAA'), undefined);
  // the owner may choose it later with their own signature
  const sonra = [...txs, tx({ note: 'ana:hediye', sender: 'NQ01 AAAA', blockHeight: 120, transactionHash: 'p1', value: 1 })];
  assert.equal(buildTable(sonra, opts).primary.get('NQ01AAAA'), 'hediye');
});
t('vault: a gift code is not spent by a redeem the owner did not sign', () => {
  const kod = 'KUS-2026', until = '20991231';
  const kampanya = tx({ sender: REG, recipient: 'NQ0700000000000000000000000000000000', note: `hediye:${giftHash(kod)}:1:${until}`, blockHeight: 50, transactionHash: 'k1', value: 1 });
  const sahte = tx({ note: `nim:bedava:${kod}`, sender: 'NQ01 AAAA', blockHeight: 100, transactionHash: 'x1', value: 1, ...kasa('regular-transfer') });
  const gercek = tx({ note: `nim:bedava:${kod}`, sender: 'NQ02 BBBB', blockHeight: 110, transactionHash: 'x2', value: 1, ...kasa('early-resolve') });
  const tb = buildTable([kampanya, sahte, gercek], opts);
  assert.equal(tb.names.get('bedava').owner, 'NQ02BBBB');
});

// ---- transfer: "ver:<name>:<to>" (owner) -> wait -> "al:<name>" (recipient) ----
{
const A = 'NQ89 0SP0 5SR6 6YTB L76X RYYU L2CC FV2V M9R3', B = 'NQ39 79PC JM4L N7JR PF8M EASA 7N0T BDFG AL76', C = 'NQ44 XGY3 JVJT U1X2 XHBS 6852 GMFG TB1M K6X5';
const cA = compact(A), cB = compact(B), cC = compact(C);
const H = 3600e3, D = 864e5;
const reg1 = (o) => tx({ note: 'nim:kahve', sender: A, blockHeight: 100, transactionHash: 'r1', timestamp: T0 - D, ...o });
const ver = (o) => tx({ note: 'ver:kahve:' + recipientCode(B), sender: A, value: 1, blockHeight: 200, transactionHash: 'v1', timestamp: T0, ...o });
const al = (o) => tx({ note: 'al:kahve', sender: B, value: 1, blockHeight: 300, transactionHash: 'w1', timestamp: T0 + XFER_WAIT_MS, ...o });
const ownerOf = (txs, name = 'kahve') => buildTable(txs, opts).names.get(name)?.owner;
t('transfer: address bytes, the recipient code and the note parse both ways', () => {
  for (const a of [A, B, C, REG, 'NQ0700000000000000000000000000000000']) {
    const code = recipientCode(a);
    assert.equal(code.length, 27);
    assert.equal(addressFromBytes(Buffer.from(code, 'base64url')), compact(a));
    assert.deepEqual([...bytesFromAddress(a)], [...Buffer.from(code, 'base64url')]);
  }
  assert.equal(recipientCode('NQ00 AAAA'), null);
  assert.equal(recipientCode(A.replace('M9R3', 'M9R4')), null);
  assert.deepEqual(parseTransfer(hex('ver:kahve:' + recipientCode(B))), { name: 'kahve', to: cB });
  assert.deepEqual(parseTransfer(hex('ver:lema.kahve:' + recipientCode(B))), { name: 'lema.kahve', to: cB });
  const longest = 'ver:' + 'a'.repeat(32) + ':' + recipientCode(B);
  assert.equal(Buffer.byteLength(longest), 64);
  assert.equal(parseTransfer(hex(longest)).name, 'a'.repeat(32));
  const code = recipientCode(B);
  for (const bad of ['ver:kahve:' + code.slice(1), 'ver:kahve:' + code + 'A', 'ver:kahve:' + code.slice(0, 26) + '!', 'ver:Kahve:' + code, 'ver:kahve', 'ver:kahve:', 'ver:kahve:' + cB, 'ver:a..b:' + code, 'VER:kahve:' + code, 'ver:kahve:' + code + ':x'])
    assert.equal(parseTransfer(hex(bad)), null, bad);
  // one spelling per address: the last character carries two unused bits that must be zero
  const last = code.at(-1), alt = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const twin = code.slice(0, 26) + alt[alt.indexOf(last) ^ 1];
  assert.equal(parseTransfer(hex('ver:kahve:' + twin)), null);
  assert.equal(parseTransferCancel(hex('vazgec:kahve')), 'kahve');
  assert.equal(parseTransferCancel(hex('vazgec:kahve:x')), null);
  assert.equal(parseAccept(hex('al:kahve')), 'kahve');
  assert.equal(parseAccept(hex('al:lema.kahve')), 'lema.kahve');
  assert.equal(parseAccept(hex('alt:lema.kahve')), null);
  assert.equal(parseAccept(hex('al:kahve:1')), null);
  assert.equal(parseSub(hex('al:kahve')), null);
  assert.equal(parseSubToggle(hex('al:kahve')), null);
});
t('transfer: the owner offers, the recipient accepts after the wait, the name moves', () => {
  const txs = [reg1(), ver(), al()];
  assert.equal(ownerOf(txs), cB);
  const r = buildTable(txs, opts).names.get('kahve');
  assert.deepEqual(r.moved, { from: cA, time: T0 + XFER_WAIT_MS, height: 300, hash: 'w1', count: 1 });
  assert.equal(r.hash, 'r1');
  assert.equal(analyze(txs, opts).offers.size, 0);
});
t('transfer: an offer alone moves nothing; it shows as open with its window', () => {
  const txs = [reg1(), ver()];
  assert.equal(ownerOf(txs), cA);
  const open = transfersFrom(analyze(txs, opts), T0 + 1000);
  assert.deepEqual(open, [{ name: 'kahve', from: cA, to: cB, since: T0, acceptFrom: T0 + XFER_WAIT_MS, until: T0 + XFER_OPEN_MS, hash: 'v1' }]);
  assert.equal(transfersFrom(analyze(txs, opts), T0 + XFER_OPEN_MS + 1).length, 0);
});
t('transfer: accepting too early or too late does nothing', () => {
  assert.equal(ownerOf([reg1(), ver(), al({ timestamp: T0 + XFER_WAIT_MS - 1 })]), cA);
  assert.equal(ownerOf([reg1(), ver(), al({ timestamp: T0 + 1000 })]), cA);
  assert.equal(ownerOf([reg1(), ver(), al({ timestamp: T0 + XFER_OPEN_MS + 1 })]), cA);
  assert.equal(ownerOf([reg1(), ver(), al({ timestamp: T0 + XFER_OPEN_MS })]), cB);
  // an early try does not spoil a later, valid one
  assert.equal(ownerOf([reg1(), ver(), al({ timestamp: T0 + H, blockHeight: 250, transactionHash: 'w0' }), al()]), cB);
  assert.equal(ownerOf([reg1(), ver(), al({ timestamp: undefined })]), cA);
});
t('transfer: only the wallet the offer names can accept', () => {
  assert.equal(ownerOf([reg1(), ver(), al({ sender: C })]), cA);
  assert.equal(ownerOf([reg1(), ver(), al({ sender: A })]), cA);
  assert.equal(ownerOf([reg1(), al()]), cA);
});
t('transfer: only the owner can offer; a stranger\'s offer or cancel does nothing', () => {
  assert.equal(ownerOf([reg1(), ver({ sender: C, note: 'ver:kahve:' + recipientCode(C) }), al({ sender: C })]), cA);
  assert.equal(ownerOf([reg1(), ver({ sender: B }), al()]), cA);
  // a stranger cannot cancel the owner's offer
  assert.equal(ownerOf([reg1(), ver(), tx({ note: 'vazgec:kahve', sender: C, blockHeight: 210, transactionHash: 'x1', timestamp: T0 + H }), al()]), cB);
  // nor replace it with one to themselves
  assert.equal(ownerOf([reg1(), ver(), ver({ sender: C, note: 'ver:kahve:' + recipientCode(C), blockHeight: 210, transactionHash: 'v2', timestamp: T0 + H }), al()]), cB);
});
t('transfer: the owner takes an offer back; a newer offer replaces the older one and restarts the wait', () => {
  const back = tx({ note: 'vazgec:kahve', sender: A, value: 1, blockHeight: 210, transactionHash: 'x1', timestamp: T0 + H });
  assert.equal(ownerOf([reg1(), ver(), back, al()]), cA);
  assert.equal(transfersFrom(analyze([reg1(), ver(), back], opts), T0 + 2 * H).length, 0);
  const toC = ver({ note: 'ver:kahve:' + recipientCode(C), blockHeight: 220, transactionHash: 'v2', timestamp: T0 + 2 * H });
  assert.equal(ownerOf([reg1(), ver(), toC, al()]), cA);                                                       // B's offer is gone
  assert.equal(ownerOf([reg1(), ver(), toC, al({ sender: C, timestamp: T0 + XFER_WAIT_MS })]), cA);            // C must wait from the NEW offer
  assert.equal(ownerOf([reg1(), ver(), toC, al({ sender: C, timestamp: T0 + 2 * H + XFER_WAIT_MS })]), cC);
  // offering the same recipient again also restarts the wait
  const again = ver({ blockHeight: 230, transactionHash: 'v3', timestamp: T0 + 6 * H });
  assert.equal(ownerOf([reg1(), ver(), again, al()]), cA);
  assert.equal(ownerOf([reg1(), ver(), again, al({ timestamp: T0 + 6 * H + XFER_WAIT_MS })]), cB);
});
t('transfer: an offer to oneself, for an unregistered name or without a time does nothing', () => {
  assert.equal(analyze([reg1(), ver({ note: 'ver:kahve:' + recipientCode(A) })], opts).offers.size, 0);
  assert.equal(analyze([ver()], opts).offers.size, 0);
  assert.equal(analyze([reg1(), ver({ timestamp: undefined })], opts).offers.size, 0);
  assert.equal(analyze([reg1({ blockHeight: 500 }), ver()], opts).offers.size, 0);
});
t('transfer: pending, failed or misaddressed notes do not count', () => {
  assert.equal(ownerOf([reg1(), ver({ state: 'pending' }), al()]), cA);
  assert.equal(ownerOf([reg1(), ver({ executionResult: false }), al()]), cA);
  assert.equal(ownerOf([reg1(), ver({ recipient: B }), al()]), cA);
  assert.equal(ownerOf([reg1(), ver(), al({ state: 'pending' })]), cA);
  assert.equal(ownerOf([reg1(), ver(), al({ executionResult: false })]), cA);
  assert.equal(ownerOf([reg1(), ver(), al({ recipient: A })]), cA);
});
t('transfer: from a vault only a spend its owner signed can offer, cancel or accept', () => {
  const kasaA = (p) => ({ senderType: 'htlc', payer: 'NQ77 VVVV', ...(p ? { proofType: p } : {}) });
  assert.equal(ownerOf([reg1(), ver(kasaA('regular-transfer')), al()]), cA);
  assert.equal(ownerOf([reg1(), ver(kasaA()), al()]), cA);
  assert.equal(ownerOf([reg1(), ver(kasaA('early-resolve')), al()]), cB);
  assert.equal(ownerOf([reg1(), ver(), al(kasaA('regular-transfer'))]), cA);
  assert.equal(ownerOf([reg1(), ver(), al(kasaA('early-resolve'))]), cB);
  assert.equal(ownerOf([reg1(), ver(), al(kasaA('timeout-resolve'))]), cB);
  const back = (p) => tx({ note: 'vazgec:kahve', sender: A, value: 1, blockHeight: 210, transactionHash: 'x1', timestamp: T0 + H, ...kasaA(p) });
  assert.equal(ownerOf([reg1(), ver(), back('regular-transfer'), al()]), cB);
  assert.equal(ownerOf([reg1(), ver(), back('early-resolve'), al()]), cA);
});
t('transfer: once the name has moved, the old owner has no say and an old offer is dead', () => {
  const moved = [reg1(), ver(), al()];
  // the old owner cannot offer, list, cancel or pick it any more
  const later = (note, o) => tx({ note, sender: A, value: 1, blockHeight: 400, transactionHash: 'z1', timestamp: T0 + 2 * D, ...o });
  assert.equal(analyze([...moved, later('ver:kahve:' + recipientCode(C))], opts).offers.size, 0);
  assert.equal(salesFrom(analyze([...moved, later('sat:kahve:5')], opts), T0 + 2 * D + 1).length, 0);
  assert.equal(buildTable([...moved, later('ana:kahve')], opts).primary.get(cA), undefined);
  assert.ok(!analyze([...moved, later('altac:kahve')], opts).openSubs.has('kahve'));
  assert.equal(buildTable([...moved, later('alt:usta.kahve')], opts).names.has('usta.kahve'), false);
  // a second accept of the same offer does nothing; the new owner can move it on
  assert.equal(ownerOf([...moved, al({ blockHeight: 310, transactionHash: 'w2', timestamp: T0 + XFER_WAIT_MS + 1 })]), cB);
  const on = [...moved, tx({ note: 'ver:kahve:' + recipientCode(C), sender: B, value: 1, blockHeight: 400, transactionHash: 'v9', timestamp: T0 + 2 * D }),
    tx({ note: 'al:kahve', sender: C, value: 1, blockHeight: 500, transactionHash: 'w9', timestamp: T0 + 2 * D + XFER_WAIT_MS })];
  assert.equal(ownerOf(on), cC);
  assert.equal(buildTable(on, opts).names.get('kahve').moved.count, 2);
});
t('transfer: nobody can register a moved name again; first registration still wins', () => {
  const again = tx({ note: 'nim:kahve', sender: C, blockHeight: 400, transactionHash: 'r9', timestamp: T0 + 2 * D });
  assert.equal(ownerOf([reg1(), ver(), al(), again]), cB);
  assert.equal(analyze([reg1(), ver(), al(), again], opts).regs.length, 1);
});
t('transfer: the price tag, open sub-names and the old owner\'s display-name choice end with the move', () => {
  const pre = [reg1(),
    tx({ note: 'nim:ikinci', sender: A, blockHeight: 110, transactionHash: 'r2', timestamp: T0 - D + 1 }),
    tx({ note: 'ana:kahve', sender: A, value: 1, blockHeight: 120, transactionHash: 'p1', timestamp: T0 - D + 2 }),
    tx({ note: 'altac:kahve', sender: A, value: 1, blockHeight: 130, transactionHash: 'o1', timestamp: T0 - D + 3 }),
    tx({ note: 'alt:lema.kahve', sender: C, value: 1, blockHeight: 140, transactionHash: 'c1', timestamp: T0 - D + 4 }),
    tx({ note: 'sat:kahve:500', sender: A, value: 1, blockHeight: 150, transactionHash: 's1', timestamp: T0 - 1000 })];
  const before = analyze(pre, opts);
  assert.equal(salesFrom(before, T0).length, 1);
  assert.ok(before.openSubs.has('kahve'));
  assert.equal(buildTable(pre, opts).primary.get(cA), 'kahve');
  const txs = [...pre, ver(), al()], a = analyze(txs, opts), tb = buildTable(txs, opts);
  assert.equal(salesFrom(a, T0 + D).length, 0);
  assert.ok(!a.openSubs.has('kahve'));
  assert.equal(tb.primary.get(cA), 'ikinci');                 // the old owner falls back to a name they still hold
  assert.equal(tb.names.get('lema.kahve').owner, cC);         // a sub-name already given stays with its owner
  // the new owner opens sub-names and gives one
  const more = [...txs, tx({ note: 'alt:usta.kahve', sender: B, value: 1, blockHeight: 400, transactionHash: 'g9', timestamp: T0 + 2 * D })];
  assert.equal(buildTable(more, opts).names.get('usta.kahve').owner, cB);
});
t('transfer: a name that arrives shows for its new owner only when they have no name of their own', () => {
  // B has no name: kahve becomes B's name
  assert.equal(buildTable([reg1(), ver(), al()], opts).primary.get(cB), 'kahve');
  // B already has a name, registered LATER than kahve: it stays B's display name
  const own = tx({ note: 'nim:benim', sender: B, blockHeight: 150, transactionHash: 'r5', timestamp: T0 - 1000 });
  const tb = buildTable([reg1(), own, ver(), al()], opts);
  assert.equal(tb.primary.get(cB), 'benim');
  assert.equal(tb.names.get('kahve').owner, cB);
  // B chooses it with their own note
  const pick = tx({ note: 'ana:kahve', sender: B, value: 1, blockHeight: 400, transactionHash: 'p9', timestamp: T0 + 2 * D });
  assert.equal(buildTable([reg1(), own, ver(), al(), pick], opts).primary.get(cB), 'kahve');
  // the old owner is left without a name
  assert.equal(tb.primary.get(cA), undefined);
});
t('transfer: a sub-name moves by its own owner\'s offer, not by the parent owner\'s', () => {
  const sub = tx({ note: 'alt:lema.kahve:' + cC, sender: A, value: 1, blockHeight: 150, transactionHash: 'a5', timestamp: T0 - 1000 });
  const byParent = [reg1(), sub, ver({ note: 'ver:lema.kahve:' + recipientCode(B) }), al({ note: 'al:lema.kahve' })];
  assert.equal(ownerOf(byParent, 'lema.kahve'), cC);
  const byOwner = [reg1(), sub, ver({ sender: C, note: 'ver:lema.kahve:' + recipientCode(B) }), al({ note: 'al:lema.kahve' })];
  assert.equal(ownerOf(byOwner, 'lema.kahve'), cB);
  assert.equal(ownerOf(byOwner, 'kahve'), cA);
  assert.equal(buildTable(byOwner, opts).primary.get(cB), 'lema.kahve');   // accepted by B, so it may show when B has no other name
});
t('transfer: the order on chain decides, not the order the transactions arrive in', () => {
  const txs = [al(), ver(), reg1()];
  assert.equal(ownerOf(txs), cB);
  // an accept in an earlier block than the offer does nothing
  assert.equal(ownerOf([reg1(), ver({ blockHeight: 300 }), al({ blockHeight: 200 })]), cA);
});
t('transfer: registration, gifts, prices and sales of other names are untouched', () => {
  const others = [tx({ note: 'nim:cay', sender: C, blockHeight: 101, transactionHash: 'r3', timestamp: T0 - D, value: 500e5 }),
    tx({ note: 'sat:cay:7', sender: C, value: 1, blockHeight: 160, transactionHash: 's3', timestamp: T0 - 500 })];
  const a = analyze([reg1(), ...others, ver(), al()], opts);
  assert.deepEqual(a.regs.map((r) => [r.name, r.owner]), [['kahve', cB], ['cay', cC]]);
  assert.deepEqual(salesFrom(a, T0 + D).map((s) => s.name), ['cay']);
});

}

// ---- buying a listed name: "ayir:<name>:<price>" (deposit, to the seller) then "bedel:<name>" (the rest, to the seller) ----
{
const S = 'NQ89 0SP0 5SR6 6YTB L76X RYYU L2CC FV2V M9R3', B = 'NQ39 79PC JM4L N7JR PF8M EASA 7N0T BDFG AL76', C = 'NQ44 XGY3 JVJT U1X2 XHBS 6852 GMFG TB1M K6X5';
const cS = compact(S), cB = compact(B), cC = compact(C);
const MIN = 60e3, D = 864e5, PRICE = 500e5, DEP = depositOf(PRICE);
const reg1 = (o) => tx({ note: 'nim:kahve', sender: S, blockHeight: 100, transactionHash: 'r1', timestamp: T0 - D, ...o });
const tag = (o) => tx({ note: 'sat:kahve:500', sender: S, value: 1, blockHeight: 200, transactionHash: 's1', timestamp: T0, ...o });
const ayir = (o) => tx({ note: 'ayir:kahve:500', sender: B, recipient: S, value: DEP, blockHeight: 300, transactionHash: 'h1', timestamp: T0 + MIN, ...o });
const bedel = (o) => tx({ note: 'bedel:kahve', sender: B, recipient: S, value: PRICE - DEP, blockHeight: 310, transactionHash: 'p1', timestamp: T0 + 2 * MIN, ...o });
const ownerOf = (txs, name = 'kahve') => buildTable(txs, opts).names.get(name)?.owner;
const base = [reg1(), tag()];
t('buy: the deposit is 2% of the price, 1 NIM at least, never more than the price', () => {
  assert.equal(depositOf(500e5), 10e5);
  assert.equal(depositOf(20e5), 1e5);
  assert.equal(depositOf(1e5), 1e5);
  assert.equal(depositOf(999999999e5), Math.ceil(999999999e5 * 0.02));
  assert.deepEqual(parseReserve(hex('ayir:kahve:500')), { name: 'kahve', price: 500e5 });
  assert.deepEqual(parseReserve(hex('ayir:lema.kahve:40')), { name: 'lema.kahve', price: 40e5 });
  for (const bad of ['ayir:kahve', 'ayir:kahve:', 'ayir:kahve:0', 'ayir:kahve:1.5', 'ayir:Kahve:5', 'ayir:kahve:5:6', 'AYIR:kahve:5']) assert.equal(parseReserve(hex(bad)), null, bad);
  assert.equal(parsePayment(hex('bedel:kahve')), 'kahve');
  assert.equal(parsePayment(hex('bedel:kahve:5')), null);
  assert.equal(parsePayment(hex('ode:kahve')), null);
});
t('buy: reserve, then pay the rest to the seller: the name moves to the buyer', () => {
  const txs = [...base, ayir(), bedel()];
  assert.equal(ownerOf(txs), cB);
  const r = buildTable(txs, opts).names.get('kahve');
  assert.deepEqual(r.moved, { from: cS, time: T0 + 2 * MIN, height: 310, hash: 'p1', count: 1, sold: PRICE });
  const a = analyze(txs, opts);
  assert.equal(salesFrom(a, T0 + 3 * MIN).length, 0);
  assert.equal(a.holds.size, 0);
  assert.equal(buildTable(txs, opts).primary.get(cB), 'kahve');
});
t('buy: a reservation alone moves nothing; the listing shows who holds it and until when', () => {
  const txs = [...base, ayir()];
  assert.equal(ownerOf(txs), cS);
  const s = salesFrom(analyze(txs, opts), T0 + 2 * MIN)[0];
  assert.deepEqual(s.reserved, { by: cB, since: T0 + MIN, until: T0 + MIN + HOLD_MS, paid: DEP });
  assert.equal(s.deposit, DEP);
  assert.equal(salesFrom(analyze(txs, opts), T0 + MIN + HOLD_MS + 1)[0].reserved, undefined);
});
t('buy: paying less than the price moves nothing; the last payment that completes it does', () => {
  assert.equal(ownerOf([...base, ayir(), bedel({ value: PRICE - DEP - 1 })]), cS);
  const two = [...base, ayir(), bedel({ value: 100e5 }), bedel({ value: PRICE - DEP - 100e5, blockHeight: 320, transactionHash: 'p2', timestamp: T0 + 3 * MIN })];
  assert.equal(ownerOf(two), cB);
  assert.equal(buildTable(two, opts).names.get('kahve').moved.hash, 'p2');
  // the whole price in the reserving payment buys at once
  assert.equal(ownerOf([...base, ayir({ value: PRICE })]), cB);
});
t('buy: a deposit below the minimum, a wrong price in the note or an unlisted name reserves nothing', () => {
  assert.equal(analyze([...base, ayir({ value: DEP - 1 })], opts).holds.size, 0);
  assert.equal(analyze([...base, ayir({ note: 'ayir:kahve:499' })], opts).holds.size, 0);
  assert.equal(analyze([...base, ayir({ note: 'ayir:kahve:501', value: PRICE })], opts).holds.size, 0);
  assert.equal(analyze([reg1(), ayir({ value: PRICE })], opts).holds.size, 0);
  assert.equal(ownerOf([reg1(), ayir({ value: PRICE }), bedel()]), cS);
  // the price changed before the reservation landed: the buyer's note names the old price, so nothing is reserved
  const raised = tag({ note: 'sat:kahve:900', blockHeight: 250, transactionHash: 's2', timestamp: T0 + 30e3 });
  assert.equal(analyze([...base, raised, ayir()], opts).holds.size, 0);
});
t('buy: the payment must go to the owner; a payment to the registry or to anyone else does nothing', () => {
  assert.equal(ownerOf([...base, ayir({ recipient: REG, value: PRICE })]), cS);
  assert.equal(ownerOf([...base, ayir({ recipient: C, value: PRICE })]), cS);
  assert.equal(ownerOf([...base, ayir(), bedel({ recipient: C })]), cS);
  assert.equal(ownerOf([...base, ayir(), bedel({ recipient: REG })]), cS);
  // the owner cannot buy their own name, and a payment without a reservation is only a payment
  assert.equal(analyze([...base, ayir({ sender: S, value: PRICE })], opts).holds.size, 0);
  assert.equal(ownerOf([...base, bedel({ value: PRICE })]), cS);
});
t('buy: while a reservation runs nobody else can reserve or pay in', () => {
  const other = ayir({ sender: C, value: PRICE, blockHeight: 305, transactionHash: 'h2', timestamp: T0 + 90e3 });
  assert.equal(ownerOf([...base, ayir(), other]), cS);
  assert.equal(ownerOf([...base, ayir(), other, bedel()]), cB);
  // someone else's "bedel" never completes the holder's reservation
  assert.equal(ownerOf([...base, ayir(), bedel({ sender: C })]), cS);
  // after the window the next buyer may reserve, and then the first buyer's late payment does nothing
  const later = ayir({ sender: C, blockHeight: 400, transactionHash: 'h3', timestamp: T0 + MIN + HOLD_MS + 1 });
  assert.equal(analyze([...base, ayir(), later], opts).holds.get('kahve').buyer, cC);
  assert.equal(ownerOf([...base, ayir(), later, bedel({ blockHeight: 410, timestamp: T0 + MIN + HOLD_MS + 2 * MIN })]), cS);
  assert.equal(ownerOf([...base, ayir(), later, bedel({ sender: C, blockHeight: 410, timestamp: T0 + MIN + HOLD_MS + 2 * MIN })]), cC);
});
t('buy: the holder reserving again adds to what they paid and does not restart the clock', () => {
  const again = ayir({ blockHeight: 305, transactionHash: 'h2', timestamp: T0 + 10 * MIN });
  const a = analyze([...base, ayir(), again], opts);
  assert.equal(a.holds.get('kahve').paid, 2 * DEP);
  assert.equal(a.holds.get('kahve').time, T0 + MIN);
});
t('buy: during the reservation the seller cannot change the price, take the tag down or offer the name away', () => {
  const during = (note, o) => tx({ note, sender: S, value: 1, blockHeight: 305, transactionHash: 'x1', timestamp: T0 + 5 * MIN, ...o });
  for (const note of ['satma:kahve', 'sat:kahve:9000', 'ver:kahve:' + recipientCode(C)]) assert.equal(ownerOf([...base, ayir(), during(note), bedel({ blockHeight: 310, timestamp: T0 + 6 * MIN })]), cB, note);
  assert.equal(analyze([...base, ayir(), during('ver:kahve:' + recipientCode(C))], opts).offers.size, 0);
  assert.equal(salesFrom(analyze([...base, ayir(), during('sat:kahve:9000')], opts), T0 + 6 * MIN)[0].price, PRICE);
  // once the window is over the seller is free again
  const after = (note) => tx({ note, sender: S, value: 1, blockHeight: 400, transactionHash: 'x2', timestamp: T0 + MIN + HOLD_MS + 1 });
  assert.equal(salesFrom(analyze([...base, ayir(), after('satma:kahve')], opts), T0 + MIN + HOLD_MS + 2).length, 0);
  assert.equal(analyze([...base, ayir(), after('ver:kahve:' + recipientCode(C))], opts).offers.size, 1);
});
t('buy: a late payment counts only while nobody reserved after it and the same price still shows', () => {
  const late = (o) => bedel({ blockHeight: 500, timestamp: T0 + MIN + HOLD_MS + 5 * MIN, ...o });
  assert.equal(ownerOf([...base, ayir(), late()]), cB);
  const down = tx({ note: 'satma:kahve', sender: S, value: 1, blockHeight: 400, transactionHash: 'x2', timestamp: T0 + MIN + HOLD_MS + 1 });
  assert.equal(ownerOf([...base, ayir(), down, late()]), cS);
  const up = tx({ note: 'sat:kahve:900', sender: S, value: 1, blockHeight: 400, transactionHash: 'x3', timestamp: T0 + MIN + HOLD_MS + 1 });
  assert.equal(ownerOf([...base, ayir(), up, late()]), cS);
  // the tag itself ran out (30 days): a late payment is only a payment
  assert.equal(ownerOf([...base, ayir({ timestamp: T0 + SALE_MS - 2 * MIN }), bedel({ blockHeight: 500, timestamp: T0 + SALE_MS + HOLD_MS })]), cS);
  // inside the window the purchase completes even when the tag's 30 days end meanwhile
  assert.equal(ownerOf([...base, ayir({ timestamp: T0 + SALE_MS - 2 * MIN }), bedel({ blockHeight: 500, timestamp: T0 + SALE_MS + MIN })]), cB);
});
t('buy: a name with an open transfer offer cannot be reserved, and an offer cannot be accepted during a reservation', () => {
  const offer = tx({ note: 'ver:kahve:' + recipientCode(C), sender: S, value: 1, blockHeight: 250, transactionHash: 'v1', timestamp: T0 + 30e3 });
  assert.equal(analyze([...base, offer, ayir({ value: PRICE })], opts).holds.size, 0);
  assert.equal(ownerOf([...base, offer, ayir({ value: PRICE })]), cS);
  // an offer made long before, then taken back: the name can be reserved again
  const back = tx({ note: 'vazgec:kahve', sender: S, value: 1, blockHeight: 260, transactionHash: 'v2', timestamp: T0 + 40e3 });
  assert.equal(ownerOf([...base, offer, back, ayir({ value: PRICE })]), cB);
});
t('buy: from a vault only a spend its owner signed reserves or pays', () => {
  const kasa = (p) => ({ senderType: 'htlc', payer: 'NQ77 VVVV', ...(p ? { proofType: p } : {}) });
  assert.equal(ownerOf([...base, ayir({ value: PRICE, ...kasa('regular-transfer') })]), cS);
  assert.equal(ownerOf([...base, ayir({ value: PRICE, ...kasa() })]), cS);
  assert.equal(ownerOf([...base, ayir({ value: PRICE, ...kasa('early-resolve') })]), cB);
  assert.equal(ownerOf([...base, ayir(), bedel(kasa('regular-transfer'))]), cS);
  assert.equal(ownerOf([...base, ayir(), bedel(kasa('early-resolve'))]), cB);
});
t('buy: pending or failed payments and payments without a time do not count', () => {
  assert.equal(ownerOf([...base, ayir({ value: PRICE, state: 'pending' })]), cS);
  assert.equal(ownerOf([...base, ayir({ value: PRICE, executionResult: false })]), cS);
  assert.equal(ownerOf([...base, ayir({ value: PRICE, timestamp: undefined })]), cS);
  assert.equal(ownerOf([...base, ayir(), bedel({ state: 'pending' })]), cS);
});
t('buy: after the sale the old owner has no say, the tag is gone and the buyer can list or give the name', () => {
  const sold = [...base, ayir(), bedel()];
  const later = (note, who, o) => tx({ note, sender: who, value: 1, blockHeight: 600, transactionHash: 'z1', timestamp: T0 + D, ...o });
  assert.equal(salesFrom(analyze([...sold, later('sat:kahve:5', S)], opts), T0 + D + 1).length, 0);
  assert.equal(salesFrom(analyze([...sold, later('sat:kahve:700', B)], opts), T0 + D + 1)[0].owner, cB);
  // a second "bedel" from the buyer to the old owner is just a payment; a stranger's reservation paid to the OLD owner does nothing
  assert.equal(ownerOf([...sold, later('sat:kahve:700', B), ayir({ sender: C, note: 'ayir:kahve:700', value: 700e5, blockHeight: 700, transactionHash: 'h9', timestamp: T0 + D + MIN })]), cB);
  assert.equal(ownerOf([...sold, later('sat:kahve:700', B), ayir({ sender: C, recipient: B, note: 'ayir:kahve:700', value: 700e5, blockHeight: 700, transactionHash: 'h9', timestamp: T0 + D + MIN })]), cC);
});
t('buy: the wallets the registry must read are the ones that ever listed a name of theirs', () => {
  const a = analyze([...base, ayir(), bedel(), tx({ note: 'sat:kahve:700', sender: B, value: 1, blockHeight: 600, transactionHash: 'z1', timestamp: T0 + D }),
    tx({ note: 'sat:kahve:1', sender: C, value: 1, blockHeight: 610, transactionHash: 'z2', timestamp: T0 + D })], opts);
  assert.deepEqual([...a.listers], [[cS, 200], [cB, 600]]);
});
t('buy: a sub-name is bought from its own owner', () => {
  const sub = tx({ note: 'alt:lema.kahve:' + cC, sender: S, value: 1, blockHeight: 150, transactionHash: 'a5', timestamp: T0 - 1000 });
  const subTag = tx({ note: 'sat:lema.kahve:40', sender: C, value: 1, blockHeight: 210, transactionHash: 's5', timestamp: T0 });
  const buy = (to) => tx({ note: 'ayir:lema.kahve:40', sender: B, recipient: to, value: 40e5, blockHeight: 300, transactionHash: 'h5', timestamp: T0 + MIN });
  assert.equal(ownerOf([reg1(), sub, subTag, buy(S)], 'lema.kahve'), cC);
  assert.equal(ownerOf([reg1(), sub, subTag, buy(C)], 'lema.kahve'), cB);
  assert.equal(ownerOf([reg1(), sub, subTag, buy(C)], 'kahve'), cS);
});
t('buy: order on chain decides; registrations, transfers and other names are untouched', () => {
  assert.equal(ownerOf([bedel(), ayir(), tag(), reg1()]), cB);
  assert.equal(ownerOf([...base, ayir({ blockHeight: 320 }), bedel({ blockHeight: 310 })]), cS);
  const other = tx({ note: 'nim:cay', sender: C, blockHeight: 101, transactionHash: 'r3', timestamp: T0 - D, value: 500e5 });
  const a = analyze([...base, other, ayir(), bedel()], opts);
  assert.deepEqual(a.regs.map((r) => [r.name, r.owner]), [['kahve', cB], ['cay', cC]]);
});
}

console.log(`${n} tests passed`);
