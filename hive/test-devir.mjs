// A name changes hands: what the old owner signed or linked ends at once; an uploaded site and its data stay with the name only
// when it was on sale together with its site, otherwise they are archived where the new owner cannot reach them.
// Self-contained: starts a small stand-in registry and its own Hive on a throwaway data folder. Run: node test-devir.mjs
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { demoCuzdan } from './kimlik.mjs';

const RP = 5391, HP = 5397, B = `http://127.0.0.1:${HP}`, J = (r) => r.json();
let gecti = 0, kaldi = 0;
const ok = (ad, kosul, ek = '') => { kosul ? gecti++ : kaldi++; console.log((kosul ? 'GEÇTİ ' : 'KALDI ') + ad + (ek ? '  ' + ek : '')); };
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

const eski = demoCuzdan(), yeni = demoCuzdan();
const kayit = (name, i) => ({ name, address: eski.adres, height: 1, time: Date.now() - 9e8, gift: false, index: i, subs: [] });
let isimler = [kayit('dukkan', 1), kayit('tezgah', 2), kayit('sabit', 3)];
const defter = createServer((q, s) => {
  s.writeHead(200, { 'content-type': 'application/json' });
  s.end(JSON.stringify(q.url === '/api/names' ? isimler : q.url === '/api/registry' ? { open: true, registry: 'NQ38 H97B FAXR KR9J M2ES UPT0 LDA4 RLUE 0YNK', saleDays: 30 } : {}));
}).listen(RP, '127.0.0.1');

const veri = mkdtempSync(join(tmpdir(), 'hive-devir-'));
const hive = spawn(process.execPath, ['server.mjs'], { cwd: dirname(fileURLToPath(import.meta.url)), stdio: 'ignore',
  env: { ...process.env, PORT: String(HP), DATA_DIR: veri, PIGEON_API: `http://127.0.0.1:${RP}`, DEFTER_MS: '300', CANLI: '' } });
const bitir = (kod) => { hive.kill(); defter.close(); try { rmSync(veri, { recursive: true, force: true }); } catch {} process.exit(kod); };
for (let i = 0; i < 60; i++) { if (await fetch(B + '/api/hive').then((r) => r.ok).catch(() => false)) break; await bekle(250); if (i === 59) { console.log('KALDI Hive açılmadı'); bitir(1); } }

const istek = (yol, { yontem = 'GET', govde, sahip } = {}) => fetch(B + yol, { method: yontem, body: govde === undefined ? undefined : JSON.stringify(govde), headers: { 'content-type': 'application/json', ...(sahip ? { 'x-hive-oturum': sahip } : {}) } });
async function gir(n, cuzdan) { const { mesaj } = await fetch(B + '/api/giris/' + n).then(J); return istek('/api/giris', { yontem: 'POST', govde: { mesaj, ...cuzdan.imzala(mesaj) } }).then(J); }
async function ayarYaz(n, cuzdan, ayar) { const simdi = await fetch(B + '/api/ayar/' + n).then(J), surum = (simdi.surum || 0) + 1; return istek('/api/ayar/' + n, { yontem: 'PUT', govde: { surum, ayar, ...cuzdan.imzala(`Hive ayarı: ${n}.nim #${surum}\n` + JSON.stringify(ayar)) } }); }
const petek = async (n) => (await fetch(B + '/api/hive?ornek=0').then(J)).petekler.find((p) => p.isim === n);

// the old owner fills three cells: an uploaded site, signed settings, a document, a stored value
const ot = {};
for (const n of ['dukkan', 'tezgah', 'sabit']) {
  ot[n] = (await gir(n, eski)).anahtar;
  await istek('/api/site/' + n, { yontem: 'POST', govde: { baslik: n }, sahip: ot[n] });
  mkdirSync(join(veri, 'siteler', n), { recursive: true }); writeFileSync(join(veri, 'siteler', n, 'index.html'), '<h1>' + n + '</h1>');
  await istek(`/api/db/${n}/urunler/u1`, { yontem: 'PUT', govde: { ad: 'cay' }, sahip: ot[n] });
  await fetch(`${B}/api/depo/${n}/k`, { method: 'PUT', body: '1', headers: { 'x-hive-oturum': ot[n] } });
}
ok('eski sahip üç peteğe girdi', !!ot.dukkan && !!ot.tezgah && !!ot.sabit);
ok('ayar: dükkân sitesiyle satılık', (await ayarYaz('dukkan', eski, { tanitim: 'dükkân', 'satis.site': true, 'satis.fiyat': 500, 'satis.yazi': 'hazır dükkân' })).ok);
ok('ayar: tezgâh sade', (await ayarYaz('tezgah', eski, { tanitim: 'tezgâh' })).ok);
ok('ayar: sabit sade', (await ayarYaz('sabit', eski, { tanitim: 'sabit' })).ok);

// the registry shows dukkan for sale at the same price the owner signed
isimler[0].sale = { price: 500e5, until: Date.now() + 9e8 };
await bekle(1200);
const once = await petek('dukkan');
ok('satılık petek: fiyat, sitesiyle, yazı', once?.satis?.fiyat === 500e5 && once.satis.site === true && once.satis.yazi === 'hazır dükkân', JSON.stringify(once?.satis));
ok('fiyat imzalı ayardan farklıysa yalnız isim sayılır', await (async () => { isimler[0].sale.price = 400e5; await bekle(900); const p = await petek('dukkan'); isimler[0].sale.price = 500e5; await bekle(900); return p.satis.fiyat === 400e5 && p.satis.site === false && p.satis.yazi === ''; })());
ok('satılık olmayan petekte satış yok', (await petek('tezgah')).satis === null);

// both names move to the new owner (the registry marks them "moved"); "sabit" only shows another address, without the mark
const an = Date.now();
isimler[0] = { ...isimler[0], address: yeni.adres, moved: an }; delete isimler[0].sale;
isimler[1] = { ...isimler[1], address: yeni.adres, moved: an };
isimler[2] = { ...isimler[2], address: yeni.adres };
await bekle(1500);

ok('eski sahibin oturumu artık açmaz (sitesiyle giden)', (await istek('/api/site/dukkan', { yontem: 'POST', govde: { baslik: 'x' }, sahip: ot.dukkan })).status === 401);
ok('eski sahibin oturumu artık açmaz (yalnız isim)', (await fetch(`${B}/api/depo/tezgah/k`, { method: 'PUT', body: '2', headers: { 'x-hive-oturum': ot.tezgah } })).status === 401);
ok('eski sahip yeniden giremez', !(await gir('dukkan', eski)).anahtar);
const yo = { dukkan: (await gir('dukkan', yeni)).anahtar, tezgah: (await gir('tezgah', yeni)).anahtar };
ok('yeni sahip girer', !!yo.dukkan && !!yo.tezgah);
ok('imzalı ayarlar sıfırlandı', (await fetch(B + '/api/ayar/dukkan').then(J)).surum === 0 && (await fetch(B + '/api/ayar/tezgah').then(J)).surum === 0);
ok('eski sahibin imzalı ayarı artık geçmez', (await ayarYaz('dukkan', eski, { tanitim: 'geri' })).status === 403);
ok('yeni sahibin imzalı ayarı geçer', (await ayarYaz('dukkan', yeni, { tanitim: 'yeni' })).ok);

const d = await petek('dukkan'), tz = await petek('tezgah');
ok('sitesiyle satılan: site yerinde', d.site?.adres === '/s/dukkan/' && existsSync(join(veri, 'siteler', 'dukkan', 'index.html')), JSON.stringify(d.site));
ok('sitesiyle satılan: veri yerinde', (await istek('/api/db/dukkan/urunler/u1').then(J)).veri?.ad === 'cay');
ok('sitesiyle satılan: depo yerinde', (await fetch(B + '/api/depo/dukkan', { headers: { 'x-hive-oturum': yo.dukkan } }).then(J)).k == 1);
ok('satış etiketi düştü', d.satis === null);
ok('yalnız isim: site petekten kalktı', tz.site === null && !existsSync(join(veri, 'siteler', 'tezgah')));
ok('yalnız isim: veri boş', (await istek('/api/db/tezgah/urunler/u1')).status === 404 || (await istek('/api/db/tezgah/urunler/u1').then(J)).veri == null);
ok('yalnız isim: depo boş', Object.keys(await fetch(B + '/api/depo/tezgah', { headers: { 'x-hive-oturum': yo.tezgah } }).then(J)).length === 0);
const arsivler = existsSync(join(veri, 'eski')) ? readdirSync(join(veri, 'eski')) : [];
const ta = arsivler.find((x) => x.startsWith('tezgah-')), da = arsivler.find((x) => x.startsWith('dukkan-'));
ok('yalnız isim: site ve kayıt arşivde', !!ta && existsSync(join(veri, 'eski', ta, 'site', 'index.html')) && JSON.parse(readFileSync(join(veri, 'eski', ta, 'kayit.json'), 'utf8')).db?.k?.urunler?.u1?.ad === 'cay');
ok('sitesiyle giden: yalnız eski ayar arşivde', !!da && !existsSync(join(veri, 'eski', da, 'site')) && JSON.parse(readFileSync(join(veri, 'eski', da, 'kayit.json'), 'utf8')).sitesiyle === true);

// an address that changes WITHOUT the registry's "moved" mark archives nothing (only a real transfer does)
ok('işaretsiz adres değişimi hiçbir şeyi taşımaz', !arsivler.some((x) => x.startsWith('sabit-')) && (await fetch(B + '/api/ayar/sabit').then(J)).surum === 1 && existsSync(join(veri, 'siteler', 'sabit', 'index.html')));
ok('ama eski oturum yine açmaz', (await istek('/api/site/sabit', { yontem: 'POST', govde: { baslik: 'x' }, sahip: ot.sabit })).status === 401);

// nothing happens twice
await bekle(1200);
ok('ikinci turda yeni arşiv yok', readdirSync(join(veri, 'eski')).length === arsivler.length && (await fetch(B + '/api/ayar/dukkan').then(J)).surum === 1);

console.log(`${gecti} geçti, ${kaldi} kaldı`);
bitir(kaldi ? 1 : 0);
