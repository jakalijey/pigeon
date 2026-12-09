// Hive page: data (live registry), panel, sign-in, publishing. Drawing lives in motor.js (PixiJS).
import { kovanMotoru, R0, GECE } from '/motor.js';
import qrcode from '/qrcode.js';
const $ = (id) => document.getElementById(id);

// ---- environment: same origin locally; live, the page runs inside a heylogram.com code-site frame and the API is on api.heylogram.com/hive
const YEREL = ['127.0.0.1', 'localhost'].includes(location.hostname);
const API = YEREL ? '' : 'https://api.heylogram.com/hive';
const CERCEVE = window.parent !== window;

// ---- language: Nimiq Pay's language (via the bridge) or the browser language; English by default
// language: the one picked by hand (remembered), else Nimiq Pay's or the browser's
const dilSecimi = (() => { try { const s = localStorage.getItem('hive-dil'); return s === 'tr' || s === 'en' ? s : null; } catch { return null; } })();
let dil = dilSecimi || ((navigator.language || 'en').toLowerCase().startsWith('tr') ? 'tr' : 'en');
const L = (tr, en) => (dil === 'tr' ? tr : en);
function sabitMetinler() {
  document.documentElement.lang = dil;
  for (const el of document.querySelectorAll('[data-tr]')) el.textContent = L(el.dataset.tr, el.dataset.en);
  $('ara').placeholder = L('Bir isim ara: garura, mert…', 'Find a name: garura, mert…');
  $('araBul').textContent = L('Bul', 'Find');
  const d = $('dilDug'); if (d) { d.textContent = dil === 'tr' ? 'EN' : 'TR'; d.setAttribute('aria-label', L('Dili İngilizce yap', 'Switch to Turkish')); }
}
function dilDegistir() {
  dil = dil === 'tr' ? 'en' : 'tr'; try { localStorage.setItem('hive-dil', dil); } catch {}
  sabitMetinler(); if (odaAcik) odaCiz(false); else yukle().catch(() => {});
}

// ---- wallet: Nimiq Pay directly (window.nimiq) or, inside a code-site frame, the parent page bridge ('hl-nimiq')
const kopru = (() => {
  let seq = 0, bulundu = null; const bekleyen = new Map();
  addEventListener('message', (e) => {
    const v = e.data; if (e.source !== window.parent || v?.tur !== 'hl-nimiq' || v.islem !== 'sonuc') return;
    const w = bekleyen.get(v.id); if (!w) return; bekleyen.delete(v.id);
    v.ok ? w.ok(v.sonuc) : w.no(new Error(v.hata?.mesaj || 'cüzdan'));
  });
  const cagir = (yontem, args) => new Promise((ok, no) => { const id = ++seq; bekleyen.set(id, { ok, no }); setTimeout(() => { if (bekleyen.delete(id)) no(new Error('zaman aşımı')); }, 180000); window.parent.postMessage({ tur: 'hl-nimiq', islem: 'cagir', id, yontem, args }, '*'); });
  const saglayici = { listAccounts: () => cagir('listAccounts', []), sign: (m) => cagir('sign', [m]),
    sendBasicTransactionWithData: (tx) => cagir('sendBasicTransactionWithData', [tx]) };   // for tips (allowed in the frame allow-list)
  return (sure) => (bulundu ||= new Promise((coz) => {
    const sor = () => window.parent.postMessage({ tur: 'hl-nimiq', islem: 'sor' }, '*');
    const on = (e) => { const v = e.data; if (e.source !== window.parent || v?.tur !== 'hl-nimiq' || v.islem !== 'durum') return;
      removeEventListener('message', on); clearInterval(tekrar); clearTimeout(dur); if (v.dil && !dilSecimi) { dil = String(v.dil).startsWith('tr') ? 'tr' : 'en'; sabitMetinler(); } coz(v.var ? saglayici : null); };
    addEventListener('message', on); const tekrar = setInterval(sor, 500); const dur = setTimeout(() => { removeEventListener('message', on); clearInterval(tekrar); bulundu = null; coz(null); }, sure); sor();
  }));
})();
async function cuzdan(sure = 2500) {
  if (CERCEVE) return kopru(Math.max(sure, 8000));
  const son = Date.now() + sure; while (!window.nimiq && Date.now() < son) await new Promise((ok) => setTimeout(ok, 60));
  if (window.nimiqPay?.language && !dilSecimi) { dil = String(window.nimiqPay.language).startsWith('tr') ? 'tr' : 'en'; sabitMetinler(); }
  return window.nimiq || null;
}

// ---- identicon (Nimiq's own hexagon icon)
let I; const idSvg = new Map(), resimler = new Map();
async function identicon(adres) {
  if (idSvg.has(adres)) return; idSvg.set(adres, '');
  I ||= import('/identicons.js').then((m) => m.default);
  const svg = await (await I).svg(adres); idSvg.set(adres, svg);
  await new Promise((ok) => { const img = new Image(); img.onload = () => { resimler.set(adres, img); ok(); }; img.onerror = ok; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
  motor.resimGuncelle(resimler);
}

// ---- layout: lower registration order sits closer to the branch, the hive grows downwards
const dunya = (q, r) => [R0 * Math.sqrt(3) * (q + r / 2), R0 * 1.5 * r];
const ADAY = (() => { const out = []; for (let r = -2; r < 60; r++) for (let q = -60; q < 60; q++) { const [x, y] = dunya(q, r); if (Math.abs(x) < R0 * 60) out.push({ x, y }); } return out; })();
function kovanYer(n) {
  const alan = n * R0 * R0 * 2.6, b = Math.sqrt(alan / (Math.PI * 0.82)), a = b * 0.82, cy = b * 0.92;
  return ADAY.map((c) => ({ ...c, d: Math.hypot(c.x / a, (c.y - cy) / b) + (c.y < 0 ? 1 : 0) })).sort((u, v) => u.d - v.d).slice(0, n)
    .sort((u, v) => u.y - v.y || Math.abs(u.x) - Math.abs(v.x) || u.x - v.x).map((c) => [c.x, c.y]);
}

let petekler = [], hucre = [], secili = null, ornekli = true, canli = false;
const motor = await kovanMotoru($('sahne'), { onTik: (h) => (h ? sec(h) : kapat()) });

async function yukle() {
  const j = await fetch(API + '/api/hive?ornek=' + (ornekli ? 1 : 0) + '&deneme=' + (new URLSearchParams(location.search).get('deneme') || 0)).then((r) => r.json());
  canli = !!j.canli; $('ornekKutu').style.display = canli ? 'none' : '';
  petekler = j.petekler; defterAdres = j.defterAdres || null;
  globalThis.HIVE_SATIS_YAZI = (fiyat) => `${L('SATILIK', 'FOR SALE')}  ${sayiYaz(fiyat / 1e5)} NIM`;
  const n = petekler.length, yer = kovanYer(n), sonra = kovanYer(n + Math.max(8, Math.ceil(n * 0.5)));
  const eski = new Map(hucre.map((h) => [h.p.isim, h]));
  hucre = petekler.map((p, i) => { const e = eski.get(p.isim) || {}; e.p = p; [e.x, e.y] = yer[i]; return e; });
  const dolu = new Set(yer.map(([x, y]) => Math.round(x) + ',' + Math.round(y)));
  motor.veri(hucre, sonra.filter(([x, y]) => !dolu.has(Math.round(x) + ',' + Math.round(y))), resimler);
  for (const p of petekler) identicon(p.adres);
  $('sIsim').textContent = canli ? j.gercek : j.gercek + (ornekli ? ' + ' + (petekler.length - j.gercek) : '');
  $('sDolu').textContent = petekler.filter((p) => p.site).length;
  $('sAri').textContent = petekler.reduce((t, p) => t + (p.kullanici || 0), 0);
  satSuzCiz();
  if (!yukle.ilk) { yukle.ilk = true; motor.sigdir(true, false); }
  if (secili) { const h = hucre.find((x) => x.p.isim === secili.p.isim); if (h) secili = h; }   // not redrawn while the room is open, so the form is not wiped
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const kb = (b) => b < 1024 ? b + ' B' : (b / 1024).toFixed(1) + ' KB';
function sec(h) { if (!odaAcik) { duvarCiz(); odaAc(h); } }
function kapat() { if (odaAcik) odaKapat(); }
addEventListener('keydown', (e) => {
  if (onayPencere) { if (e.key === 'Escape') onayKapat(false); return; }   // a question is open: only Esc (no) here
  if (ariCam && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); const y = e.key === 'ArrowRight' ? 1 : -1; return ariSayfaYaz(ariCam.sayfa + y, y); }   // ← → turn the bee pages
  if (e.key !== 'Escape') return; if (ariCam) return ariCamKapat(); kapat();   // Esc closes the bee window first, then the room
});
let bt; function bildir(s) { const b = $('bildiri'); b.textContent = s; b.classList.add('gor'); clearTimeout(bt); bt = setTimeout(() => b.classList.remove('gor'), 3000); }

// ---- session: if browser storage is off (sandboxed frame) it is kept in page memory
const BELLEK = new Map();
let temaDonus = null;   // place before the day/night switch: cell, tab, visitor view, scroll (the session is carried too)
try { if (window.name.startsWith('hive-geri:')) { temaDonus = JSON.parse(window.name.slice(10)); window.name = ''; if (temaDonus?.ot?.[1]) BELLEK.set(temaDonus.ot[0], temaDonus.ot[1]); } } catch { temaDonus = null; }
const OT = (n) => { try { return localStorage.getItem('hive-oturum-' + n) || BELLEK.get(n) || ''; } catch { return BELLEK.get(n) || ''; } };
const otYaz = (n, a) => { a ? BELLEK.set(n, a) : BELLEK.delete(n); try { a ? localStorage.setItem('hive-oturum-' + n, a) : localStorage.removeItem('hive-oturum-' + n); } catch {} };
let secilenZip = null, zipYukleniyor = false;   // the chosen .zip must not be lost on tab change/redraw
const boyutYaz = (b) => b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
const api = (yol, ayar = {}) => fetch(API + yol, { ...ayar, headers: { ...(ayar.ham ? {} : { 'content-type': 'application/json' }), 'x-hive-oturum': OT(secili?.p.isim), ...(ayar.headers || {}) } });

async function imzala(mesaj, ornek) {
  const c = await cuzdan();
  if (c?.sign) { const r = await c.sign(mesaj); if (r?.error) throw new Error(r.error.message || L('imza reddedildi', 'signature declined')); return r; }
  if (ornek && !canli) return fetch(API + '/api/demo-imza', { method: 'POST', body: JSON.stringify({ mesaj }) }).then((x) => x.json());
  throw new Error(L('Cüzdan yok: bu sayfayı Nimiq Pay içinde aç', 'No wallet: open this page in Nimiq Pay'));
}
async function girisYap(p, dugme) {
  const eski = dugme?.innerHTML;
  if (dugme) { if (dugme.classList.contains('ariyor')) return; dugme.classList.add('ariyor'); dugme.innerHTML = `<span class="halka"></span><span>${L('Cüzdan aranıyor…', 'Looking for a wallet…')}</span>`; }
  const geriAl = () => { if (dugme?.isConnected) { dugme.classList.remove('ariyor'); dugme.innerHTML = eski; } };
  try {
    const ornekGiris = p.ornek && !canli;
    if (!ornekGiris && !(await cuzdan(2500).catch(() => null))) { geriAl(); return cuzdanYok(); }   // no silent waiting: two doors open
    const { mesaj } = await fetch(API + '/api/giris/' + p.isim).then((x) => x.json());
    const s = await imzala(mesaj, p.ornek);
    const r = await fetch(API + '/api/giris', { method: 'POST', body: JSON.stringify({ mesaj, ...s }) }).then((x) => x.json());
    if (!r.anahtar) { bildir(r.hata === 'sahip_degil' ? L('Bu cüzdan ' + p.isim + '.nim sahibi değil', 'This wallet does not own ' + p.isim + '.nim') : L('Giriş olmadı: ', 'Sign-in failed: ') + r.hata); return; }
    otYaz(p.isim, r.anahtar); bildir(L('Hoş geldin, ', 'Welcome, ') + p.isim + '.nim'); ziyaretciGozu = false; odaSekme = 'genel'; odaCiz(false);
  } catch (e) { bildir(e.message); } finally { geriAl(); }
}

// ---- ROOM ("Hive Door" design): when a cell is picked the camera dives in, the hexagon opens and becomes a room.
// Outer face (visitor): big name + the cards the owner picked; the first card is a large stage on the right. Till, settings, data are NOT shown to visitors
// (the till only if the owner put it in "vitrin.kartlar"). Inner face (owner): the hive frames on the left are tabs (bottom bar on phones).
// The shop-window settings are in signed settings: vitrin.kartlar (order of "site,ari,kasa" = display order), vitrin.vurgu, tanitim.
// bee = lasting user (signed in / name owner; never disappears) + today's visitor (faded)
const ariSayi = (p) => (p.kullanici || 0) + (p.ziyaret?.bugun || 0);
let odaAcik = false, odaArilar = [], odaRaf = 0, odaSekme = 'genel', ziyaretciGozu = false, odaDurum = null, gozOnizleme = null;   // gozOnizleme: the unsaved choice in the Look tab
const hexClip = (cx, cy, rr) => 'polygon(' + [0, 1, 2, 3, 4, 5].map((i) => { const a = Math.PI / 3 * i - Math.PI / 2; return `${(cx + rr * Math.cos(a)).toFixed(1)}px ${(cy + rr * Math.sin(a)).toFixed(1)}px`; }).join(',') + ')';
const eio = (v) => (v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2), cikis = (v) => 1 - Math.pow(1 - v, 3);
function duvarCiz() {   // the room wall: repeating honeycomb pattern (covers the page however long it is)
  $('odaDuvar').innerHTML = '<defs><pattern id="pk" width="79.7" height="138" patternUnits="userSpaceOnUse"><path d="M39.8 0 79.7 23v46L39.8 92 0 69V23z M39.8 92v46" fill="none" stroke="rgba(160,100,30,.18)" stroke-width="2"/></pattern></defs><rect width="100%" height="100%" fill="url(#pk)"/>';
}
const ARI_SVG = `<svg class="g" viewBox="0 0 28 20"><ellipse cx="10" cy="5" rx="7" ry="4" fill="rgba(255,255,255,.88)" stroke="rgba(70,55,40,.45)" stroke-width=".6" transform="rotate(-25 10 5)"/><ellipse cx="17" cy="5" rx="6" ry="3.5" fill="rgba(255,255,255,.85)" stroke="rgba(70,55,40,.45)" stroke-width=".6" transform="rotate(25 17 5)"/>
  <ellipse cx="14" cy="12" rx="10" ry="6" fill="#F4AE3F" stroke="#2B1608" stroke-width="1"/><rect x="9" y="6.5" width="3" height="11" fill="#2B1608"/><rect x="15" y="6.5" width="2.6" height="11" fill="#2B1608"/><circle cx="24.5" cy="11" r="3.2" fill="#2B1608"/></svg>`;
const jar = (oran) => `<svg class="kavanoz" viewBox="0 0 96 118"><defs><clipPath id="jc"><path d="M14 30 Q12 24 18 22 H78 Q84 24 82 30 V104 Q82 114 70 114 H26 Q14 114 14 104Z"/></clipPath>
  <linearGradient id="jb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE7A8"/><stop offset=".4" stop-color="#F2A83A"/><stop offset="1" stop-color="#C2410C"/></linearGradient></defs>
  <rect x="22" y="6" width="52" height="16" rx="5" fill="#B45309"/><rect x="22" y="6" width="52" height="5" rx="2.5" fill="#D97706"/>
  <g clip-path="url(#jc)"><rect id="balY" x="0" y="114" width="96" height="120" fill="url(#jb)"/><path id="balUst" d="M0 114 q24 -6 48 0 t48 0 v8 h-96z" fill="#FFE7A8" opacity=".7"/></g>
  <path d="M14 30 Q12 24 18 22 H78 Q84 24 82 30 V104 Q82 114 70 114 H26 Q14 114 14 104Z" fill="rgba(255,255,255,.05)" stroke="rgba(255,255,255,.9)" stroke-width="3"/><path d="M24 34 V98" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".55"/></svg>`;
const TUR = () => ({ sayi: L('sayı', 'number'), yazi: L('yazı', 'text'), ac: L('açık/kapalı', 'on/off') });
const turBul = (v) => (typeof v === 'boolean' ? 'ac' : typeof v === 'number' ? 'sayi' : 'yazi');

const VURGU = { amber: ['#D97706', '#B45309'], teal: ['#0D9488', '#0F766E'], green: ['#16A34A', '#15803D'], violet: ['#7C3AED', '#6D28D9'] };
const KART_TUM = ['site', 'urun', 'ari', 'kasa'];
const KART_ADI = () => ({ site: L('Site', 'Site'), urun: L('Ürünler', 'Products'), ari: L('Arılar', 'Bees'), kasa: L('Kasa', 'Vault') });
function vitrinOku(ayar, p) {   // shop window from signed settings; without settings: site (if any) + bees, till off
  const a = ayar?.ayar || {}, ham = a['vitrin.kartlar'];
  let kartlar = typeof ham === 'string' ? (ham === 'yok' ? [] : ham.split(',').map((x) => x.trim()).filter((x, i, d) => KART_TUM.includes(x) && d.indexOf(x) === i)) : ['site', 'ari'];
  if (!p.site) kartlar = kartlar.filter((k) => k !== 'site');
  return { kartlar, vurgu: VURGU[a['vitrin.vurgu']] ? a['vitrin.vurgu'] : 'amber', tanitim: typeof a.tanitim === 'string' ? a.tanitim.slice(0, 160) : '',
    ad: typeof a['profil.ad'] === 'string' ? a['profil.ad'].trim().slice(0, 40) : '', menu: a['vitrin.urunler'] === 'menu', kapak: a['vitrin.kapak'] === 'gorsel' ? 'gorsel' : 'canli',
    isimler: a['vitrin.arilar'] !== 'gizli' };   // the owner may keep the bee names off this page; the counts always show
}
// the "N bees" hexagon opens / closes the names list; closed at first (a long list crowds a phone screen)
// up to ten names open right under it; more than ten open in a glass window, ten per page (a cell may have hundreds of thousands)
const ARI_SAYFA = 10;
const ariDugmeNit = (p, acik) => p.kullanici > ARI_SAYFA ? 'aria-haspopup="dialog"' : `aria-controls="ariL" aria-expanded="${acik}"`;
const ariAltigen = (p, isimler, etiket, acik = false) => isimler && p.kullanici > 0
  ? `<div class="ari-ac" role="button" tabindex="0" ${ariDugmeNit(p, acik)}><b>${sayiYaz(p.kullanici)}</b><small>${etiket}</small></div>`
  : `<div><b>${sayiYaz(p.kullanici || 0)}</b><small>${etiket}</small></div>`;
// shop-window image: its address if uploaded (with version, so the cache refreshes), else null
const gorsel = (p, ad) => { const g = (odaDurum?.medya || []).find((x) => x.ad === ad); return g ? `${API}/m/${p.isim}/${ad}?v=${g.zaman}` : null; };

const sayiYaz = (n) => Number(n || 0).toLocaleString(dil === 'tr' ? 'tr-TR' : 'en-US', { maximumFractionDigits: 2 });
const gunOnce = (t) => { if (!t) return ''; const g = Math.floor((Date.now() - t) / 864e5); return g <= 0 ? L('bugün', 'today') : g === 1 ? L('dün', 'yesterday') : L(g + ' gün önce', g + ' days ago'); };
const petekLink = (isim) => 'https://hive.heylogram.com/#n=' + isim;
const siteAdres = (u) => { try { return new URL(u, (API || location.origin) + '/').href; } catch { return u || ''; } };   // sample sites come with relative addresses
const siteGoster = (u) => siteAdres(u).replace(/^https?:\/\//, '').replace(/\/$/, '');
// Same rule as the server's disAdresGuvenli (without the DNS step): https, port 443, a real domain, not localhost / .local / an IP address
const herkeseAcikHttps = (url) => { let u; try { u = new URL(url); } catch { return false; } const h = u.hostname.toLowerCase();
  return u.protocol === 'https:' && (!u.port || u.port === '443') && /\.[a-z]{2,}$/.test(h) && !/^(localhost|.*\.localhost|.*\.local|.*\.internal)$/.test(h); };
const IK = {
  sat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M20.2 13.2l-7 7a2 2 0 0 1-2.8 0L3.5 13V4h9l7.7 7.4a1.3 1.3 0 0 1 0 1.8z"/><circle cx="8" cy="8.5" r="1.4"/></svg>',
  geri: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M10 3 5 8l5 5"/></svg>',
  anahtar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8" cy="12" r="4"/><path d="M12 12h9M18 12v3M21 12v2"/></svg>',
  genel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2 21 7v10l-9 5-9-5V7z"/></svg>',
  goz: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  qr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/></svg>',
  kasa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 4h10M6 7h12v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/><path d="M6 13h12"/></svg>',
  site: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18"/></svg>',
  ayar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>',
  db: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/></svg>',
  ari: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="14" rx="7" ry="5"/><path d="M10 9.5v9M14 9.5v9M8 8C5 4 3 6 5 9M16 8c3-4 5-2 3 1"/></svg>',
  telefon: '<svg viewBox="0 0 64 64" fill="none"><rect x="18" y="6" width="28" height="52" rx="7" fill="#fff" stroke="#3A2412" stroke-width="3"/><path d="M28 50h8" stroke="#3A2412" stroke-width="3" stroke-linecap="round"/><path d="M32 18 40 23v10l-8 5-8-5V23z" fill="#D97706"/></svg>',
  eklenti: '<svg viewBox="0 0 64 64" fill="none"><rect x="6" y="12" width="52" height="38" rx="6" fill="#fff" stroke="#3A2412" stroke-width="3"/><path d="M6 21h52" stroke="#3A2412" stroke-width="3"/><path d="M40 30h8v6a3 3 0 1 1 0 6v6h-8a3 3 0 1 0-6 0h-6v-8a3 3 0 1 1 0-6v-4z" fill="#0D9488"/></svg>',
};
const temaSimge = () => (window.HIVE_TEMA?.gece
  ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.2" fill="#F59E0B" stroke="#D97706"/><path d="M12 2v2.4M12 19.6V22M2 12h2.4M19.6 12H22M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M4.9 19.1l1.7-1.7M17.4 6.6l1.7-1.7" stroke="#D97706"/></svg>'
  : '<svg viewBox="0 0 24 24"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a7 7 0 1 0 10.5 10.5z" fill="#FCD34D" stroke="#F59E0B" stroke-width="1.6" stroke-linejoin="round"/></svg>');

async function odaCiz(yeni) {
  const h = secili, p = h.p, sahipMi = !!OT(p.isim) || (YEREL && new URLSearchParams(location.search).get('onizle') === 'sahip');
  const ayar = await fetch(API + '/api/ayar/' + p.isim).then((r) => r.json()).catch(() => ({}));
  const v = vitrinOku(ayar, p), sahip = sahipMi && !ziyaretciGozu;
  if (ziyaretciGozu && gozOnizleme) { Object.assign(v, { kartlar: gozOnizleme.kartlar.filter((k) => k !== 'site' || p.site), vurgu: gozOnizleme.vurgu, tanitim: gozOnizleme.tanitim, kapak: gozOnizleme.kapak || v.kapak, isimler: gozOnizleme.isimler ?? v.isimler }); }
  const [medya, urunler] = await Promise.all([
    fetch(API + '/api/medya/' + p.isim).then((r) => r.json()).then((j) => j.gorseller || []).catch(() => []),
    fetch(API + '/api/urunler/' + p.isim).then((r) => r.json()).then((j) => j.urunler || []).catch(() => [])]);
  if (!urunler.length) v.kartlar = v.kartlar.filter((k) => k !== 'urun');
  // if the till is closed to visitors the balance is never asked for
  const bakiye = p.ornek || !(sahip || v.kartlar.includes('kasa')) ? null
    : await fetch('https://api.heylogram.com/pigeon/api/balance/' + encodeURIComponent(p.adres)).then((r) => r.json()).then((j) => j.value / 1e5).catch(() => null);
  if (secili !== h || !odaAcik) return;
  odaDurum = { h, p, ayar, bakiye, v, sahip, sahipMi, yeni, medya, urunler };
  const oda = $('oda'); oda.classList.toggle('sahip', sahip);
  oda.style.setProperty('--vurgu', VURGU[v.vurgu][0]); oda.style.setProperty('--vurgu-yazi', VURGU[v.vurgu][1]);
  cancelAnimationFrame(odaRaf); $('odaUcus').innerHTML = ''; odaArilar = [];
  $('odaIc').innerHTML = sahip ? icYuz(odaDurum) : disYuz(odaDurum);
  $('odaIc').scrollTop = 0;
  // on phones tabs are a sideways scrolling strip at the top: keep the selected tab visible after a redraw
  const secSekme = $('odaIc').querySelector('.a-raf .a-cita.sec'), raf = secSekme?.parentElement;
  if (raf && raf.scrollWidth > raf.clientWidth) raf.scrollLeft = secSekme.offsetLeft - (raf.clientWidth - secSekme.offsetWidth) / 2;
  $('odaIc').querySelectorAll('[data-is]').forEach((b) => (b.onclick = (e) => { e.preventDefault(); islem(b.dataset.is, b); }));
  if ($('zip')) {
    const adYaz = () => { const f = secilenZip?.isim === p.isim ? secilenZip.dosya : null; $('zipAd').textContent = f ? f.name + ' · ' + boyutYaz(f.size) : L('Seçilmedi (.zip)', 'None chosen (.zip)'); };
    const sec = (f) => { if (!f) return; if (!/\.zip$/i.test(f.name)) return bildir(L('Yalnız .zip dosyası', 'Only a .zip file')); secilenZip = { isim: p.isim, dosya: f }; adYaz(); };
    $('zip').onchange = () => sec($('zip').files?.[0]);
    const kutu = $('zip').closest('label');
    kutu.addEventListener('dragover', (e) => { e.preventDefault(); kutu.classList.add('ustunde'); });
    kutu.addEventListener('dragleave', () => kutu.classList.remove('ustunde'));
    kutu.addEventListener('drop', (e) => { e.preventDefault(); kutu.classList.remove('ustunde'); sec(e.dataTransfer?.files?.[0]); });
    adYaz();
  }
  $('odaIc').querySelectorAll('.site-k [data-yol]').forEach((b) => (b.onclick = () => { const k = b.closest('.site-k'); k.dataset.secim = b.dataset.yol; k.querySelectorAll('[data-yol]').forEach((x) => x.classList.toggle('sec', x === b)); }));
  if ($('kv')) { const kvEl = $('kv');
    const satirEkle = (k, val, t) => { const d = document.createElement('div'); d.className = 'kvS'; d.dataset.k = k; d.dataset.t = t;
      d.innerHTML = `<span class="hucre kod">${esc(k)}</span>${t === 'ac' ? `<span class="anahtar${val ? '' : ' kapali'}" role="switch" tabindex="0"></span>` : `<input class="hucre" value="${esc(String(val))}" />`}<span class="tur">${TUR()[t]}</span><span class="sil">×</span>`;
      d.querySelector('.sil').onclick = () => d.remove(); const an = d.querySelector('.anahtar'); if (an) an.onclick = () => an.classList.toggle('kapali');
      kvEl.appendChild(d); $('kvBos')?.remove(); };
    for (const [k, val] of Object.entries(ayar.ayar || {})) if (!gorunumAnahtari(k)) satirEkle(k, val, turBul(val));   // the Look tab's keys are managed there
    odaCiz.satirEkle = satirEkle; }
  if ($('konsol')) { konsol.k = null; konsol.b = null; konsolCiz(); }
  if ($('gd')) gorunumBagla(odaDurum);
  if ($('bahsisNim')) {   // the tip amount: the send button shows it, the quick pick that matches lights up, the field grows with the number
    const i = $('bahsisNim'), yaz = () => { const v = bahsisTutar(i.value); $('bahsisYazi').textContent = v ? sayiYaz(v) + ' NIM' : '–';
      i.style.width = Math.max(2, i.value.length + 0.6) + 'ch'; $('odaIc').querySelectorAll('.bt-hizli button').forEach((b) => b.classList.toggle('sec', Number(b.dataset.nim) === v)); };
    i.oninput = yaz; i.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); islem('bahsisGonder', i); } }; yaz();
  }
  if ($('ariL')) { if (!$('ariL').hidden) arilariYaz(p.isim); const dug = $('odaIc').querySelector('.ari-ac'); if (dug) ariAcBagla(dug, p); }
  if ($('aHafta')) haftaDoldur(p);
  if ($('alanListe')) alanlariYaz(p);
  if ($('odemeK')) odemeBagla(p);
  if ($('siparisListe')) siparisleriYaz(p);
  // content arrives in order
  [...$('odaIc').querySelectorAll('.a-gel')].forEach((c, i) => { c.style.animationDelay = (80 + i * 70) + 'ms'; });
  kasaDoldur(odaDurum);
  if (!sahip) arilarUcur(p, yeni);
}

// ---- the jar fills, the balance counts up; when the Nimiq Pay vault (HTLC) arrives from Pigeon the total fills to it (the vault scan can take a while)
let kavanozNo = 0;
function kasaDoldur({ h, p, bakiye }) {
  if (!$('bak')) return;
  const kavanoz = (eski, yeni, gecikme) => { const bas = performance.now() + gecikme, no = ++kavanozNo;
    const f = (z) => { if (no !== kavanozNo) return; const j = eio(Math.max(0, Math.min(1, (z - bas) / 1100))), deger = eski + (yeni - eski) * j, y0 = 114 - 84 * Math.min(0.92, Math.log10(1 + Math.max(0, deger)) / Math.log10(501));   // log scale: 2 NIM already shows honey, full at 500 const by = $('balY'); if (!by) return;
      by.setAttribute('y', y0.toFixed(1)); $('balUst').setAttribute('d', `M0 ${y0.toFixed(1)} q24 -6 48 0 t48 0 v8 h-96z`); $('bak').innerHTML = `${sayiYaz(deger)} <span>NIM</span>`; if (j < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f); };
  if (bakiye == null) { $('bak').innerHTML = '– <span>NIM</span>'; return; }
  kavanoz(0, bakiye, 500);
  const kasaSor = (deneme) => fetch('https://api.heylogram.com/pigeon/api/vaults/' + encodeURIComponent(p.adres)).then((r) => r.json()).then((x) => {
    if (secili !== h || !odaAcik || !$('bak')) return;
    if (x.pending && deneme < 6) { setTimeout(() => kasaSor(deneme + 1), 15000); return; }
    const toplam = x.total / 1e5; if (!(toplam > bakiye)) return;
    kavanoz(bakiye, toplam, 0);
    const pay = $('bakPay'); if (pay) pay.textContent = sayiYaz(toplam - bakiye);
    const ana = $('bakCuz'); if (ana) ana.textContent = sayiYaz(bakiye);
    // a Nimiq Pay owner: the name's address is Pay's top-up address; Pay pays from the vault and moves top-up money there at its threshold
    const cn = $('bakCuzNot'), pn = $('bakPayNot');
    if (cn) cn.textContent = L('ismine gelen; Pay eşiğe (varsayılan 5 NIM) ulaşınca kasaya aktarır', 'arrived to your name; Pay moves it to the vault at its threshold (5 NIM by default)');
    if (pn) pn.textContent = L("Pay'de harcanabilir", 'spendable in Pay');
  }).catch(() => {});
  kasaSor(0);
}

// ---- bees fly in the room: users solid, today's visitors faded; on touch they dart off and bounce off the walls
function arilarUcur(p, yeni) {
  const kutu = $('odaUcus'), az = matchMedia('(prefers-reduced-motion: reduce)').matches, n = yeni ? 1 : Math.min(40, ariSayi(p));
  odaArilar = Array.from({ length: n }, (_, i) => {
    const d = document.createElement('div'), ziy = !yeni && i >= (p.kullanici || 0);
    d.className = 'ari' + (ziy ? ' ziyaretci' : ''); d.innerHTML = ARI_SVG + `<span class="et">${yeni ? L('sen', 'you') : ziy ? L('bugünkü ziyaretçi', 'visitor today') : L('kullanıcı', 'user')}</span>`;
    kutu.appendChild(d);
    const b = { d, x: Math.random() < 0.5 ? -0.05 : 1.05, y: 0.2 + Math.random() * 0.7, vx: (Math.random() - 0.5) * 0.004, vy: (Math.random() - 0.5) * 0.003, f: Math.random() * 6, bas: performance.now() + 300 + i * 50, gir: 0.08 + 0.84 * Math.random() };
    d.onpointerdown = (e) => { e.preventDefault(); d.classList.add('acik'); setTimeout(() => d.classList.remove('acik'), 1600); b.vx = (Math.random() - 0.5) * 0.03; b.vy = -0.02 - Math.random() * 0.01; };
    return b;
  });
  let son = performance.now();
  const adim = (z) => {
    const dt = Math.min(40, z - son) / 16; son = z; const W = kutu.clientWidth, H = kutu.clientHeight;
    for (const b of odaArilar) {
      if (z < b.bas) { b.d.style.opacity = 0; continue; }
      const giris = Math.min(1, (z - b.bas) / 1100); b.d.style.opacity = giris;
      if (giris < 1) b.x += (b.gir - b.x) * 0.06 * dt;
      else if (!az) {
        b.vx += Math.cos(z / 900 + b.f) * 0.00006 * dt; b.vy += Math.sin(z / 700 + b.f) * 0.00006 * dt;
        b.vx *= 0.985; b.vy *= 0.985; b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x < 0.03 || b.x > 0.97) { b.vx = -b.vx * 0.8; b.x = Math.max(0.03, Math.min(0.97, b.x)); }
        if (b.y < 0.1 || b.y > 0.94) { b.vy = -b.vy * 0.8; b.y = Math.max(0.1, Math.min(0.94, b.y)); }
      }
      b.d.style.transform = `translate(${(b.x * W).toFixed(1)}px, ${(b.y * H + Math.sin(z / 500 + b.f) * 3).toFixed(1)}px) scaleX(${b.vx < 0 ? -1 : 1})`;
    }
    if (odaAcik && !document.hidden) odaRaf = requestAnimationFrame(adim);
  };
  cancelAnimationFrame(odaRaf); odaRaf = requestAnimationFrame(adim);
}

const ustSerit = (sahip) => `<div class="a-ust"><button class="a-geri" data-is="odaKapat">${IK.geri}${ziyaretciGozu ? L('Panele dön', 'Back to panel') : L('Kovana dön', 'Back to hive')}</button><span class="a-bosluk"></span>
  ${sahip || ziyaretciGozu ? '' : `<button class="a-gir" data-is="giris">${IK.anahtar}<span><span class="uzun">${L('Bu petek ', 'Is this cell ')}</span>${L('senin mi? Gir', 'yours? Sign in')}</span></button>`}
  ${ziyaretciGozu ? `<button class="a-gir" data-is="sahipGozu">${IK.goz}<span>${gozOnizleme ? L('Önizleme (kaydedilmedi) · panele dön', 'Preview (not saved) · back to panel') : L('Ziyaretçi gözü · panele dön', 'Visitor view · back to panel')}</span></button>` : ''}
  <button class="a-tema a-dil" data-is="dil" aria-label="${L('Dil', 'Language')}">${dil === 'tr' ? 'EN' : 'TR'}</button><button class="a-tema" data-is="tema" aria-label="${L('Gece / gündüz', 'Night / day')}">${temaSimge()}</button></div>`;

// ---- OUTER FACE: the shop window a visitor sees
// menu style (cafes, stalls): name and price on one line, like a board on the wall
function menuSatirlari(enCok) {
  return `<div class="a-menu">${(odaDurum?.urunler || []).slice(0, enCok).map((u) => `<div class="a-menu-s${u.kalan === 0 ? ' bitti' : ''}"><b>${esc(u.ad)}</b><i></i><span>${sayiYaz(u.fiyat)} NIM</span></div>`).join('')}</div>`;
}
function urunKartlari(p, enCok) {
  return (odaDurum?.urunler || []).slice(0, enCok).map((u) => { const g = gorsel(p, 'urun-' + u.id);
    return `<div class="a-urun">${g ? `<img src="${esc(g)}" alt="" loading="lazy" />` : `<i class="a-urun-bos">${esc(String(u.ad || '?').slice(0, 1).toUpperCase())}</i>`}<b>${esc(u.ad)}</b><span>${sayiYaz(u.fiyat)} NIM${u.kalan != null ? ` · ${u.kalan === 0 ? L('tükendi', 'sold out') : u.kalan + L(' kaldı', ' left')}` : ''}</span></div>`; }).join('');
}
function disYuz({ p, v, yeni }) {
  const ks = v.kartlar, site = ks.includes('site') ? p.site : null, gun = p.zaman ? Math.max(1, Math.ceil((Date.now() - p.zaman) / 864e5)) : null;
  const BUYUK = {
    site: () => !site ? '' : `<div class="a-cerceve"><div class="a-cam"><div class="a-bar"><i></i><i></i><i></i><span>${esc(siteGoster(site.adres))}</span></div>
      ${v.kapak === 'gorsel' && gorsel(p, 'kapak') ? `<img class="a-kapak" src="${esc(gorsel(p, 'kapak'))}" alt="" />` : /^https:\/\//.test(siteAdres(site.adres)) ? `<img class="a-onizle" src="https://api.heylogram.com/hive/api/onizle/${encodeURIComponent(p.isim)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()" />` : ''}<div class="a-onsite ${v.kapak === 'gorsel' && gorsel(p, 'kapak') ? 'kapakli' : /^https:\/\//.test(siteAdres(site.adres)) ? 'kapakli canli' : ''}"><b>${esc(site.baslik || p.isim + '.nim')}</b><span>${esc(siteGoster(site.adres))}</span><a class="a-btn ana" href="${esc(siteAdres(site.adres))}" target="_blank" rel="noopener" data-hl-misafir="1">${L('Siteyi aç', 'Open site')}</a></div></div>
      ${site.yayin ? `<span class="a-etiket">${L('Güncellendi: ', 'Updated: ')}${gunOnce(site.yayin)}</span>` : ''}</div>`,
    // the same three hexagons as everywhere (the old strip of small cells looked like another counter)
    ari: () => `<div class="a-sahne-ari">${KUCUK.ari()}</div>`,
    urun: () => `<div class="a-sahne-urun">${v.menu ? menuSatirlari(99) : `<div class="a-urunler">${urunKartlari(p, 99)}</div>`}${site?.adres ? `<a class="a-btn ana" href="${esc(siteAdres(site.adres))}" target="_blank" rel="noopener" data-hl-misafir="1">${L('Satın almak için siteye git', 'Go to the site to buy')}</a>` : ''}</div>`,
    kasa: () => `<div class="a-sahne-kasa">${jar(0)}<div><b id="bak">– <span>NIM</span></b><small>${L('Sahibi kasasını herkese açtı. Para Hive\'da durmaz; kavanoz sahibinin kendi cüzdanı.', 'The owner made the vault public. Hive never holds money; the jar is the owner\'s own wallet.')}</small></div></div>`,
  };
  const KUCUK = {
    site: () => '',
    ari: () => `<div class="a-muhur">${ariAltigen(p, v.isimler, L('arı', 'bees'))}<div><b>${p.ziyaret?.bugun || 0}</b><small>${L('bugün', 'today')}</small></div><div><b>${sayiYaz(p.ziyaret?.toplam || 0)}</b><small>${L('ziyaret', 'visits')}</small></div></div>${v.isimler ? '<div class="ariL" id="ariL" hidden></div>' : ''}`,
    urun: () => v.menu ? menuSatirlari(6) : `<div class="a-urunler kucuk">${urunKartlari(p, 3)}</div>`,
    kasa: () => `<div class="a-kasa-kucuk">${jar(0)}<div><b id="bak">– <span>NIM</span></b><small>${L('Sahibi kasasını herkese açtı', 'The owner made the vault public')}</small></div></div>`,
  };
  return ustSerit(false) + `<section class="a-vitrin ${ks.length ? '' : 'tek'}">
    <div class="a-kim a-gel">
      <div class="a-hex"><i class="idn">${idSvg.get(p.adres) || ''}</i>${p.sira ? `<span class="a-sira">№${p.sira}</span>` : ''}${p.satis ? `<span class="a-satrozet">${L('SATILIK', 'FOR SALE')}</span>` : ''}</div>
      ${v.ad ? `<div class="a-profil">${esc(v.ad)}</div>` : ''}<h1 class="a-ad">${esc(p.isim)}<em>.nim</em></h1>
      <div class="a-alt">${site ? `<span><i></i>${L('Site yayında', 'Site is live')}</span>` : ''}${gun ? `<span>${L('Kovanda ', 'In the hive for ')}${gun}${L(' gündür', gun === 1 ? ' day' : ' days')}</span>` : ''}</div>
      ${yeni ? `<p class="a-tanitim">${L('Petek balmumundan yeni doğdu. İlk arı sensin. Peteğine girmek için cüzdanınla imza at.', 'Your cell was just born from wax. You are its first bee. Sign with your wallet to step inside.')}</p>` : v.tanitim ? `<p class="a-tanitim">${esc(v.tanitim)}</p>` : ''}
      <div class="a-eylem">${site?.adres ? `<a class="a-btn ana" href="${esc(siteAdres(site.adres))}" target="_blank" rel="noopener" data-hl-misafir="1">${L('Siteyi aç', 'Open site')}</a>` : ''}${yeni ? `<button class="a-btn ana" data-is="giris">${L('Cüzdanla gir', 'Sign in with wallet')}</button>` : ''}<button class="a-btn ikinci" data-is="paylas">${L('Paylaş', 'Share')}</button>${p.ornek ? '' : `<button class="a-btn ikinci" data-is="bahsis">${L('Bahşiş', 'Tip')}</button>`}</div>
      <div class="a-bahsis" id="bahsisKutu" hidden>
        <div class="bt-sat"><button type="button" class="bt-yuvar" data-is="bahsisAyar" data-y="-1" aria-label="${L('Azalt', 'Less')}">−</button><label class="bt-alan"><input id="bahsisNim" inputmode="decimal" autocomplete="off" value="1" aria-label="${L('Bahşiş tutarı (NIM)', 'Tip amount (NIM)')}" /><span>NIM</span></label><button type="button" class="bt-yuvar" data-is="bahsisAyar" data-y="1" aria-label="${L('Artır', 'More')}">+</button></div>
        <div class="bt-hizli">${[1, 5, 10, 25].map((v) => `<button type="button" data-is="bahsisAyar" data-nim="${v}">${v}</button>`).join('')}</div>
        <button type="button" class="a-btn ana bt-gonder" data-is="bahsisGonder">${L('Gönder', 'Send')} · <b id="bahsisYazi">1 NIM</b></button>
        <small>${L('Para doğrudan bu ismin sahibine gider; Hive aracı değildir.', 'The money goes straight to this name\'s owner; Hive is not in between.')}</small></div>
      ${ks.slice(1).map((k) => KUCUK[k]()).join('')}
      ${satisKart(p)}
    </div>
    ${ks.length ? `<div class="a-sahne a-gel">${BUYUK[ks[0]]()}</div>` : ''}
  </section>`;
}

// ---- INNER FACE: the owner's hive frames
const SEKMELER = () => [['genel', IK.genel, L('Genel', 'Overview')], ['gorunum', IK.goz, L('Görünüm', 'My page')], ['kasa', IK.kasa, L('Kasa', 'Vault')], ['odeme', IK.qr, L('Ödeme al', 'Get paid')], ['site', IK.site, L('Site', 'Site')], ['ayar', IK.ayar, L('Ayarlar', 'Settings')], ['db', IK.db, L('Veri', 'Data')], ['ari', IK.ari, L('Arılar', 'Bees')], ['sat', IK.sat, L('Sat', 'Sell')]];
function icYuz(d) {
  const { p, v, yeni } = d;
  if (!SEKMELER().some(([k]) => k === odaSekme)) odaSekme = 'genel';
  const kasaGorunur = v.kartlar.includes('kasa');
  const kSiparis = (s) => `<div class="a-kart ${s} a-gel"><h3>${L('Siparişler ve makbuzlar', 'Orders and receipts')}<span class="sag">${L('zincirden', 'from the chain')}</span></h3><div id="siparisListe"><div class="not">…</div></div></div>`;
  const kKasa = (s) => `<div class="a-kart ${s} a-gel"><h3>${L('Kasa · senin cüzdanın', 'Vault · your wallet')}<span class="sag">${L('para bizde durmaz', 'we never hold money')}</span></h3>
    <div class="a-kasa-ic">${jar(0)}<div><div class="a-bak" id="bak">– <span>NIM</span></div><div class="a-dok"><span>${L('Cüzdan', 'Wallet')} <b id="bakCuz">${d.bakiye == null ? '–' : sayiYaz(d.bakiye)}</b> <small id="bakCuzNot">${L('gönderilebilir', 'spendable')}</small></span><span>${L('Nimiq Pay kasası', 'Nimiq Pay vault')} <b id="bakPay">0</b> <small id="bakPayNot"></small></span><span class="a-kav">${L('Kavanoz 500 NIM\'de dolar', 'The jar is full at 500 NIM')}</span></div></div></div>
    <div class="a-gorunur"><div><b>${L('Ziyaretçiler kasamı görsün', 'Visitors can see my vault')}: ${kasaGorunur ? L('açık', 'on') : L('kapalı', 'off')}</b><small>${kasaGorunur ? L('Vitrinde kavanoz ve bakiye görünüyor.', 'The jar and balance show on your page.') : L('Kasan yalnız sana görünür.', 'Only you can see your vault.')}</small></div><button class="a-btn ikinci" data-is="sekme" data-sekme="gorunum">${L('Görünüm’de değiştir', 'Change in My page')}</button></div>
</div>`;
  const site = p.site;
  const kSite = (s) => `<div class="a-kart ${s} site-k a-gel" data-secim="${site?.dis ? 'sunucu' : 'yukle'}"><h3>${L('Site', 'Site')}</h3>
    ${site ? `<div class="a-site-durum"><i></i><span>${esc(siteGoster(site.adres))}</span><small>${L('yayında', 'live')}${site.yayin ? ' · ' + gunOnce(site.yayin) : ''}</small><a href="${esc(siteAdres(site.adres))}" target="_blank" rel="noopener" data-hl-misafir="1">${L('Aç', 'Open')}</a></div>
      <button type="button" class="a-site-kaldir" data-is="siteKaldir">${L('Siteyi kaldır', 'Remove site')}</button>` : `<div class="a-site-durum bos"><i></i><span>${L('Henüz site yok', 'No site yet')}</span><small>${L('yayınlayınca petek bal ile dolar', 'publish and the cell fills with honey')}</small></div>
      ${p.kullanici || p.ziyaret?.toplam ? `<div class="a-kalan"><span>${p.ziyaret?.toplam ? L('Arın çalışıyor ama siten bağlı değil', 'Your bee counter works but your site is not linked') : L('Kalan sayaçlar', 'Counters left')}: ${sayiYaz(p.kullanici || 0)} ${L('arı', 'bees')} · ${sayiYaz(p.ziyaret?.toplam || 0)} ${L('ziyaret', 'visits')}${p.ziyaret?.toplam ? L('. Siteni herkese açık bir https adrese koy, aşağıda "Kendi sunucum" ile bağla.', '. Put your site on a public https address and link it below with "My own server".') : ''}</span><button type="button" class="a-site-kaldir" data-is="sayacSifirla">${L('Sayaçları sıfırla', 'Reset the counters')}</button></div>` : ''}`}
    <div class="a-yol"><div class="secenek ${site?.dis ? '' : 'sec'}" data-yol="yukle"><b>${L('Dosya yükle', 'Upload files')}</b><small>${L('Derlenmiş siteni .zip olarak bırak; birkaç saniyede yayında.', 'Drop your built site as a .zip; live in seconds.')}</small></div>
      <div class="secenek ${site?.dis ? 'sec' : ''}" data-yol="sunucu"><b>${L('Kendi sunucum', 'My own server')}</b><small>${L('Tek satırı sayfana yapıştır, bağla. Ziyaretçilerin bugünkü arı olur.', 'Paste one line into your page and link it. Your visitors show as today\'s bees.')}</small></div></div>
    <div class="yol-yukle">${canli ? `<label class="giris-kutu dosyaSec a-birak"><input id="zip" type="file" accept=".zip,application/zip" hidden /><b>${L('Dosya seç', 'Choose file')}</b><span id="zipAd">${L('Seçilmedi (.zip)', 'None chosen (.zip)')}</span></label>
      <div class="dug" data-is="zip">${L('Derlenmiş siteyi yükle (.zip)', 'Upload built site (.zip)')}</div><div class="zipIlerleme" id="zipIlerleme" hidden><i></i><span></span></div>` : `<input id="repo" placeholder="https://github.com/user/repo" value="${esc(site?.repo || '')}" class="giris-kutu" />
      <input id="api" placeholder="${L('dış API (isteğe bağlı)', 'external API (optional)')}" class="giris-kutu" /><div class="dug" data-is="deploy">${L('GitHub\'dan yayınla', 'Publish from GitHub')}</div><div class="depo" id="dgun"></div>`}
      <div class="a-masaustu"><b>${L('Zip yüklemek telefonda zor', 'Uploading a zip is hard on a phone')}</b>${L('Bilgisayarda hive.heylogram.com\'u aç, peteğine gir; kaldığın yerden devam et.', 'Open hive.heylogram.com on a computer, sign in to your cell and carry on.')}${navigator.share   // the phone's share menu (send it to yourself) exists only in some browsers; Nimiq Pay has none, there one "Copy" is enough
        ? `<div class="iki"><button data-is="linkGonder">${L('Bağlantıyı bana gönder', 'Send me the link')}</button><button data-is="linkKopya">${L('Kopyala', 'Copy')}</button></div>`
        : `<div class="iki tek"><button data-is="linkKopya">${L('Bağlantıyı kopyala', 'Copy the link')}</button></div>`}</div></div>
    <div class="yol-sunucu"><input id="disUrl" placeholder="https://my-site.com" value="${esc(site?.dis || sonKanit[p.isim] || '')}" class="giris-kutu" />
      <div class="iki"><div class="dug ikinci" data-is="kanit">${L('1 · İmzala, satırı al', '1 · Sign, get the line')}</div><div class="dug" data-is="bagla">${L('2 · Siteyi bağla', '2 · Link the site')}</div></div><div id="kanit"></div>
      <div class="not">${L('Satırı sitenin index.html dosyasında &lt;/body&gt; satırının hemen üstüne koy, siteyi yayınla, ilk ziyarette petek kendiliğinden bağlanır (beklemek istemezsen 2 · Siteyi bağla). Satırdaki imza sitenin senin olduğunu gösterir ve ziyaretçileri sayar; cüzdanla giriş yapanlar kalıcı arı olur. Adres herkese açık https olmalı, kendi bilgisayarındaki adres (localhost) bağlanmaz.', 'Put the line right above &lt;/body&gt; in your site\'s index.html and publish: the cell links itself at the first visit (or press 2 · Link). The signature in the line proves the site is yours and counts your visitors; people who sign in with a wallet become permanent bees. The address must be public https; an address on your own computer (localhost) can\'t be linked.')}</div></div>
</div>`;
  const kAlan = (s) => `<div class="a-kart ${s} a-gel alanKart"><h3>${L('Kendi alan adın', 'Your own domain')}<span class="sag">${L('siteni senin adresinde aç', 'your site on your address')}</span></h3>

      <div class="not">${L('Satın aldığın alan adını (Porkbun, Hostinger…) bu peteğin sitesine bağla. Vercel gibi: DNS kayıtlarını gir, gerisini Hive yapar, sertifika kendiliğinden gelir.', 'Point a domain you bought (Porkbun, Hostinger…) at this cell\'s site. Like Vercel: add the DNS records, Hive does the rest and the certificate comes on its own.')}</div>
      <div class="iki"><input id="alanGir" placeholder="ornek.com" class="giris-kutu" autocomplete="off" spellcheck="false" /><div class="dug" data-is="alanEkle">${L('Alan adını ekle', 'Add domain')}</div></div>
      <div id="alanListe"></div></div>`;
  const kOdeme = (s) => `<div class="a-kart ${s} a-gel odemeK" id="odemeK"><h3>${L('Ödeme al · dükkân kasası', 'Get paid · shop till')}<span class="sag">${L('para doğrudan sana', 'straight to you')}</span></h3>
    ${p.ornek ? `<div class="not">${L('Örnek isimde ödeme alınamaz.', 'Sample names cannot take payments.')}</div>` : `<div id="odemeGir">
      <label class="odemeEt">${L('Tutar (NIM)', 'Amount (NIM)')}</label>
      <div class="iki"><input id="odemeTutar" class="giris-kutu odemeTutar" inputmode="decimal" autocomplete="off" placeholder="0" /><div class="dug" data-is="odemeOlustur">${L('QR oluştur', 'Make QR')}</div></div>
      <input id="odemeNot" class="giris-kutu" maxlength="40" autocomplete="off" placeholder="${L('Not (isteğe bağlı): ekmek', 'Note (optional): bread')}" />
      <small class="not">${L('Müşteri QR\'ı Nimiq Pay ile okutur, onaylar. Ödeme zincirde görülünce ekran yeşile döner. Tutarın sonundaki küçük haneler bu satışı tanımak içindir.', 'The customer scans the QR with Nimiq Pay and approves. When the payment shows on chain, the screen turns green. The tiny digits at the end of the amount identify this sale.')}</small></div>
    <div id="odemeAktif" hidden></div>`}
    <h4 class="odemeBas">${L('Son satışlar', 'Recent sales')}</h4><div id="odemeListe"></div>
    ${p.ornek ? '' : `<h4 class="odemeBas">${L('Tezgâh kartı', 'Counter card')}</h4>
    <small class="not">${L('İsmin, resmin ve adresinin QR\'ı tek kâğıtta. Tezgâha koy; müşteri tutarı kendisi yazar.', 'Your name, your picture and a QR of your address on one sheet. Put it on the counter; the customer types the amount.')}</small>
    <div class="iki"><button class="a-btn ikinci" data-is="kartYazdir">${L('Kartı yazdır', 'Print the card')}</button></div>`}
  </div>`;
  const kAyar = (s) => `<div class="a-kart ${s} a-gel"><h3>${L('Ayarlar · imzalı', 'Settings · signed')}<span class="sag">#${d.ayar.surum || 0}</span></h3>
    <div class="kv" id="kv"><div class="kvB"><span>${L('Anahtar', 'Key')}</span><span>${L('Değer', 'Value')}</span><span>${L('Tür', 'Type')}</span><span></span></div>
    ${Object.keys(d.ayar.ayar || {}).length ? '' : `<div class="not" id="kvBos">${L('Henüz ayar yok.', 'No settings yet.')}</div>`}</div>
    <div class="kvS yeniS"><input class="hucre kod" id="yAn" placeholder="${L('yeni_anahtar', 'new_key')}" /><input class="hucre" id="yDe" placeholder="${L('değer', 'value')}" /><select class="tur" id="yTu"><option value="yazi">${TUR().yazi}</option><option value="sayi">${TUR().sayi}</option><option value="ac">${TUR().ac}</option></select><span class="ekle" data-is="ekle">+</span></div>
    <div class="dug" data-is="ayar">${L('İmzala ve kaydet', 'Sign and save')}</div>
    <div class="not">${L('Uygulaman bu anahtarları okur. Kaydı yalnız sen imzalarsın; imzasız değişiklik geçmez. "tanitim" vitrindeki kısa yazıdır. İmza para göndermez.', 'Your app reads these keys. Only you sign a save; unsigned changes are refused. "tanitim" is the short text on your page. Signing sends no money.')}</div></div>`;
  const kGorunum = (s) => `<div class="a-kart ${s} a-gel">${gorunumHtml(v, d)}</div>`;
  const kAri = (s) => `<div class="a-kart ${s} a-gel"><h3>${L('Arılar', 'Bees')}<span class="sag">${p.kullanici || 0} · ${p.ziyaret?.bugun || 0} ${L('bugün', 'today')}</span></h3>
    <div class="a-muhur">${ariAltigen(p, true, L('kalıcı arı', 'bees'), true)}<div><b>${p.ziyaret?.bugun || 0}</b><small>${L('bugün', 'today')}</small></div><div><b>${sayiYaz(p.ziyaret?.toplam || 0)}</b><small>${L('toplam ziyaret', 'total visits')}</small></div></div>
    <div class="ariL" id="ariL"></div>
    ${v.isimler ? '' : `<div class="not">${L('Arı isimleri ziyaretçilere kapalı; Görünüm\'den açabilirsin. Sayılar yine görünür.', 'Bee names are hidden from visitors; turn them on in My page. The counts still show.')}</div>`}
    ${p.kullanici || p.ziyaret?.toplam ? `<button type="button" class="a-site-kaldir" data-is="sayacSifirla">${L('Sayaçları sıfırla', 'Reset the counters')}</button>` : ''}
    <div class="not">${L('Arı = imzayla giren kullanıcı ya da alt isim sahibi; kaybolmaz. Soluk arı = bugün uğrayan ziyaretçi. Kendi sitende tek satır varsa her ziyaretçi sayılır (aynı kişi günde bir kez).', 'Bee = a user who signed in or owns a sub-name; never disappears. Faint bee = a visitor today. With the one line on your own site every visitor counts (once a day per person).')}</div>
    <div class="a-hafta" id="aHafta" hidden></div></div>`;
  const pano = {
    genel: (yeni ? `<div class="a-kart s12 a-gel"><h3>${L('İlk adımlar', 'First steps')}</h3><div class="ilk"><div class="tamam"><i>1</i>${L('İsim senin: ', 'The name is yours: ')}${esc(p.isim)}.nim</div><div><i>2</i>${L('Siteni yayınla: peteğe bal dolsun', 'Publish your site: fill the cell with honey')}</div><div><i>3</i>${L('Alt isim aç: arılar gelsin', 'Open sub-names: let the bees come')}</div></div></div>` : '')
      + kKasa('s5') + kGorunum('s7') + kSite('s12') + (site?.dis ? '' : kAlan('s12')),
    gorunum: kGorunum('s12'), kasa: kKasa('s12') + kSiparis('s12'), site: kSite('s12') + (site?.dis ? '' : kAlan('s12')), ayar: kAyar('s12'),
    db: `<div class="a-kart s12 konsolK a-gel" id="konsol"></div>`, ari: kAri('s12'), odeme: kOdeme('s12'),
    sat: p.ornek && canli ? '' : `<div class="a-kart s12 a-gel satK${p.satis ? ' satilik' : ''}">${satHtml(d)}</div>`,
  }[odaSekme];
  return ustSerit(true) + `<section class="a-ic">
    <nav class="a-raf"><div class="a-ben"><i class="idn">${idSvg.get(p.adres) || ''}</i><div><b>${esc(p.isim)}<em>.nim</em></b><small>${L('Senin peteğin', 'Your cell')}${p.satis ? ` · <span class="a-satyazi">${L('satılıkta', 'for sale')}</span>` : ''}</small></div></div>
      ${SEKMELER().map(([k, ik, ad]) => `<button class="a-cita ${k === odaSekme ? 'sec' : ''}${k === 'sat' ? ' sat' : ''}${k === 'sat' && p.satis ? ' satilik' : ''}" data-is="sekme" data-sekme="${k}">${ik}<span>${ad}</span>${k === 'ari' && p.ziyaret?.bugun ? `<span class="rozet">${p.ziyaret.bugun}</span>` : ''}</button>`).join('')}
      <button class="a-cikis" data-is="cikis">${L('Çıkış', 'Sign out')}</button></nav>
    <div class="a-pano">${pano}</div></section>`;
}

// ---- "Your look": the owner builds their own outer face; changes show in a small live preview, saving writes signed settings
const ACIKLAMA = () => ({ urun: L('Ürünlerin, fotoğrafı ve fiyatıyla', 'Your products, with photo and price'), site: L('Site önizlemesi ve "Siteyi aç"', 'Site preview and "Open site"'), ari: L('Kullanıcıların, bugünkü arılar', "Your users, today's bees"), kasa: L('NIM bakiyen. Kapalıyken hiç görünmez.', 'Your NIM balance. Hidden entirely when off.') });
function gorunumHtml(v, d) {
  const tum = [...v.kartlar, ...KART_TUM.filter((k) => !v.kartlar.includes(k))];
  return `<div class="gd" id="gd"><div class="gd-bas"><b>${L('Görünümün', 'Your page')}</b><small>${L('Ziyaretçi ne görsün, hangi sırayla, sen seç.', 'Choose what visitors see, and in what order.')}</small></div>
    <div class="gd-govde"><div class="gd-sol">
      <div class="gd-liste">${tum.map((k) => `<div class="gd-sat" data-k="${k}"><span class="gd-ok"><button data-y="-1" aria-label="${L('yukarı', 'up')}">&#9650;</button><button data-y="1" aria-label="${L('aşağı', 'down')}">&#9660;</button></span><div><b>${KART_ADI()[k]}</b><small>${ACIKLAMA()[k]}${k === 'site' && !secili?.p.site ? ' · ' + L('henüz site yok', 'no site yet') : ''}${k === 'urun' && !d.urunler?.length ? ' · ' + L('Ayarlar\'da "urunler" ekleyince görünür', 'shows once you add "urunler" in Settings') : ''}</small></div><button class="gd-sw ${v.kartlar.includes(k) ? 'acik' : ''}" aria-label="${KART_ADI()[k]}"></button></div>`).join('')}</div>
      <div class="gd-sat gd-isim"><div><b>${L('Arı isimleri', 'Bee names')}</b><small>${L('Ziyaretçi arı sayısına dokununca kullanıcılarının isimleri açılsın. Kapalıyken yalnız sayılar görünür.', 'Visitors tap the bee count to see your users\' names. When off, only the counts show.')}</small></div><button class="gd-sw ${v.isimler ? 'acik' : ''}" data-isimler aria-label="${L('Arı isimleri', 'Bee names')}"></button></div>
      <label class="gd-et">${L('Görünen ad', 'Display name')} <small>${L('isteğe bağlı', 'optional')}</small></label><input class="gd-ad giris-kutu" maxlength="40" autocomplete="off" placeholder="${L('Örnek: Mahalle Kahvecisi', 'For example: Corner Café')}" value="${esc(v.ad)}" />
      <label class="gd-et">${L('Kısa tanıtım', 'Short intro')} <small class="gd-say"></small></label><textarea class="gd-yazi" maxlength="160" rows="2" placeholder="${L('Peteğini bir cümleyle anlat', 'Describe your cell in one sentence')}">${esc(v.tanitim)}</textarea>
      <div class="gd-et">${L('Vurgu rengi', 'Accent colour')}</div><div class="gd-renk">${Object.entries(VURGU).map(([k, [c]]) => `<button data-v="${k}" style="--c:${c}" class="${k === v.vurgu ? 'sec' : ''}" aria-label="${k}"></button>`).join('')}</div>
      <div class="gd-et">${L('Site önizlemesi', 'Site preview')}</div>
      <div class="gd-kapak"><div class="gd-secim"><button data-kapak="canli" class="${v.kapak === 'canli' ? 'sec' : ''}">${L('Sitenin kendisi', 'The site itself')}</button><button data-kapak="gorsel" class="${v.kapak === 'gorsel' ? 'sec' : ''}">${L('Kendi görselim', 'My own picture')}</button></div>
        <label class="gd-yukle">${gorsel(d.p, 'kapak') ? `<img src="${esc(gorsel(d.p, 'kapak'))}" alt="" /><button class="gd-sil" data-sil-gorsel="kapak" aria-label="${L('Kapağı sil', 'Delete cover')}">×</button>` : `<i></i>`}<span>${L('Kapak görseli seç', 'Choose cover picture')}</span><input type="file" accept="image/png,image/jpeg,image/webp" data-gorsel="kapak" hidden /></label></div>
      ${d.urunler?.length ? `<div class="gd-et">${L('Ürün fotoğrafları', 'Product photos')}</div><div class="gd-urunler">${d.urunler.map((u) => `<label class="gd-yukle kucuk">${gorsel(d.p, 'urun-' + u.id) ? `<img src="${esc(gorsel(d.p, 'urun-' + u.id))}" alt="" /><button class="gd-sil" data-sil-gorsel="urun-${esc(u.id)}" aria-label="${L('Fotoğrafı sil', 'Delete photo')}">×</button>` : `<i></i>`}<span>${esc(u.ad)}</span><input type="file" accept="image/png,image/jpeg,image/webp" data-gorsel="urun-${esc(u.id)}" hidden /></label>`).join('')}</div>` : ''}
      ${menuHtml(d)}
      <small class="gd-not">${L('Görseller hemen yüklenir; kapak seçimi "İmzala ve kaydet" ile kaydolur. PNG, JPG ya da WEBP.', 'Pictures upload right away; the cover choice is saved with "Sign and save". PNG, JPG or WEBP.')}</small></div>
    <div class="gd-sag"><div class="gd-et">${L('Ziyaretçi böyle görür', 'Visitors see this')}</div><div class="gd-onizle"></div>
      <div class="gd-dug"><button class="gd-bak" data-is="ziyaretciGozu">${L('Ziyaretçi gözüyle bak', 'View as visitor')}</button><button class="gd-kaydet" data-is="vitrinKaydet">${L('İmzala ve kaydet', 'Sign and save')}</button></div></div></div></div>`;
}
// The cell's bees with names: their own .nim name or this cell's sub-name (the player's choice). Sub-names do not become cells
// on the hive map; they appear only here. Display rule: the person's own name large, the parent name small (mert · lale.garura.nim).
// The names under the hexagon: the first page only (ten); if there are more, "See all" opens the glass window.
const ariAdYaz = (g) => { const m = String(g).match(/^([^.]+)(\..+)$/); return m ? `<b>${esc(m[1])}</b><small>${esc(m[2])}</small>` : `<b>${esc(g)}</b>`; };
const ariCipYaz = (liste) => liste.map((a) => `<span class="ariAd" title="${esc(a.adres)}">${ariAdYaz(a.gorunen)}</span>`).join('');
async function arilariYaz(isim) {
  const el = $('ariL'); if (!el) return;
  el.dataset.yuklendi = '1';
  const j = await fetch(`${API}/api/arilar/${isim}?adet=${ARI_SAYFA}&sayfa=1`).then((r) => r.json()).catch(() => null);
  if (!el.isConnected) return;
  if (!j?.arilar) { delete el.dataset.yuklendi; return; }
  if (!j.arilar.length) { el.innerHTML = `<div class="not">${L('Henüz adı görünen arı yok.', 'No named bees yet.')}</div>`; return; }
  el.innerHTML = ariCipYaz(j.arilar.slice(0, ARI_SAYFA))
    + (j.toplam > ARI_SAYFA ? `<button type="button" class="ariAd devam">${L('Tümünü gör', 'See all')} · ${sayiYaz(j.toplam)}</button>` : '');
  const d = el.querySelector('.devam'); if (d) d.onclick = () => { if (secili?.p.isim === isim) ariCamAc(secili.p); };
}
function ariAcBagla(dug, p) {
  const degis = () => {
    if ((p.kullanici || 0) > ARI_SAYFA) return ariCamAc(p);   // many bees: the glass window, ten per page
    const l = $('ariL'); if (!l) return; const ac = l.hidden;
    l.hidden = !ac; dug.setAttribute('aria-expanded', String(ac));
    if (ac && !l.dataset.yuklendi) arilariYaz(p.isim);
  };
  dug.onclick = (e) => { e.preventDefault(); degis(); };
  dug.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); degis(); } };
}
// The glass window: the frame of the site preview, ten names a page; only the shown page is asked from the server.
// The phone's back button closes it first (it has its own history step), then the room.
let ariCam = null, ariGeriYut = false;
function ariCamAc(p) {
  ariCamKapat(true);
  const toplam = p.kullanici || 0, perde = document.createElement('div');
  perde.className = 'ari-perde'; perde.setAttribute('role', 'dialog'); perde.setAttribute('aria-modal', 'true'); perde.setAttribute('aria-labelledby', 'ariCamBas');
  perde.innerHTML = `<div class="a-cerceve ari-cerceve"><div class="a-cam ari-cam"><div class="a-bar"><i></i><i></i><i></i><span id="ariCamBas">${esc(p.isim)}.nim · ${sayiYaz(toplam)} ${L('arı', 'bees')}</span><button type="button" class="ari-kapat" aria-label="${L('Kapat', 'Close')}">×</button></div>
    <div class="ari-cam-govde"><div class="ariL ari-sayfa"></div><div class="ari-gez"><button type="button" data-y="-1" aria-label="${L('Önceki sayfa', 'Previous page')}">‹</button><span class="ari-no"></span><button type="button" data-y="1" aria-label="${L('Sonraki sayfa', 'Next page')}">›</button></div></div></div></div>`;
  $('oda').appendChild(perde);
  ariCam = { p, sayfa: 1, sayfaSayisi: Math.max(1, Math.ceil(toplam / ARI_SAYFA)), perde, onbellek: new Map() };
  history.pushState?.({ ...(history.state || {}), ariCam: 1 }, '');
  perde.onclick = (e) => { if (e.target === perde) ariCamKapat(); };
  perde.querySelector('.ari-kapat').onclick = () => ariCamKapat();
  perde.querySelectorAll('.ari-gez button').forEach((b) => (b.onclick = () => ariSayfaYaz(ariCam.sayfa + Number(b.dataset.y), Number(b.dataset.y))));
  ariKaydirBagla(perde);
  perde.querySelector('.ari-kapat').focus({ preventScroll: true });
  ariSayfaYaz(1);
}
// one page from the server; the next page is fetched ahead, so turning feels instant (a failed fetch is tried again next time)
const ariSayfaGetir = (d, n) => {
  if (n < 1 || n > d.sayfaSayisi) return null;
  if (!d.onbellek.has(n)) d.onbellek.set(n, fetch(`${API}/api/arilar/${d.p.isim}?adet=${ARI_SAYFA}&sayfa=${n}`).then((r) => r.json()).catch(() => { d.onbellek.delete(n); return null; }));
  return d.onbellek.get(n);
};
const azHareket = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// a typed tip amount: "1,5" or "1.5"; at most 5 decimals (luna), between 0.00001 and 1,000,000 NIM; otherwise null
const bahsisTutar = (s) => { const n = Number(String(s ?? '').trim().replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) && n >= 1e-5 && n <= 1e6 ? Math.round(n * 1e5) / 1e5 : null; };
// Turning a page (swipe with a finger on phones, click / arrow keys on the web, keep it elegant):
// the old page turns away the way it was pushed, the new one comes in from the other side.
async function ariSayfaYaz(sayfa, yon = 0) {
  const d = ariCam; if (!d) return;
  const hedef = Math.min(d.sayfaSayisi, Math.max(1, sayfa));
  const el = d.perde.querySelector('.ari-sayfa');
  if (yon && hedef === d.sayfa) { el.style.transition = ''; el.style.transform = ''; el.style.opacity = ''; return; }   // already the first / last page
  d.sayfa = hedef;
  const istek = d.sayfa, no = d.perde.querySelector('.ari-no'), [geri, ileri] = d.perde.querySelectorAll('.ari-gez button');
  const durum = () => { no.textContent = `${sayiYaz(d.sayfa)} / ${sayiYaz(d.sayfaSayisi)}`; geri.disabled = d.sayfa <= 1; ileri.disabled = d.sayfa >= d.sayfaSayisi; };
  durum();
  const oyna = !!yon && !azHareket(), gelen = ariSayfaGetir(d, istek);
  if (oyna) { el.style.transition = 'transform .17s ease-in, opacity .17s ease-in'; el.style.transform = `translateX(${-yon * 30}%) rotateY(${yon * 16}deg)`; el.style.opacity = '0'; }
  else el.classList.add('yukleniyor');
  const [j] = await Promise.all([gelen, oyna ? new Promise((r) => setTimeout(r, 170)) : null]);
  if (ariCam !== d || d.sayfa !== istek) return;   // closed, or another page was asked meanwhile
  el.classList.remove('yukleniyor');
  if (!j?.arilar) el.innerHTML = `<div class="not">${L('Liste alınamadı, tekrar dene.', 'Could not load the list, try again.')}</div>`;
  else {
    if (j.toplam > 0) { d.sayfaSayisi = Math.max(1, Math.ceil(j.toplam / ARI_SAYFA)); durum(); }
    el.innerHTML = ariCipYaz(j.arilar.slice(0, ARI_SAYFA)) || `<div class="not">${L('Bu sayfada arı yok.', 'No bees on this page.')}</div>`;
  }
  if (oyna) {
    el.style.transition = 'none'; el.style.transform = `translateX(${yon * 30}%) rotateY(${-yon * 16}deg)`; el.style.opacity = '0';
    void el.offsetWidth;   // start from the other side
    el.style.transition = 'transform .28s cubic-bezier(.2,.9,.3,1.08), opacity .22s ease-out'; el.style.transform = ''; el.style.opacity = '';
  }
  ariSayfaGetir(d, istek + 1); if (yon < 0) ariSayfaGetir(d, istek - 1);
}
// A finger swipe turns the page: the names follow the finger; past 56 px (or a quick flick) the next / previous page comes.
// A mouse does not drag (on the web: the arrows and the ← → keys). Up-down stays a normal scroll.
function ariKaydirBagla(perde) {
  const govde = perde.querySelector('.ari-cam-govde'), liste = perde.querySelector('.ari-sayfa');
  let bas = null;
  const yerine = () => { liste.style.transition = ''; liste.style.transform = ''; liste.style.opacity = ''; };
  govde.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' || !ariCam || e.target.closest('button')) return; bas = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, yatay: null }; });
  govde.addEventListener('pointermove', (e) => {
    if (!bas || e.pointerId !== bas.id || !ariCam) return;
    const dx = e.clientX - bas.x, dy = e.clientY - bas.y;
    if (bas.yatay === null && Math.hypot(dx, dy) > 8) bas.yatay = Math.abs(dx) > Math.abs(dy) * 1.2;
    if (!bas.yatay) return;
    const ucta = (dx > 0 && ariCam.sayfa <= 1) || (dx < 0 && ariCam.sayfa >= ariCam.sayfaSayisi), x = ucta ? dx * 0.25 : dx;   // a rubber band at the first / last page
    liste.style.transition = 'none'; liste.style.transform = `translateX(${x}px) rotateY(${x / 40}deg)`; liste.style.opacity = String(1 - Math.min(0.45, Math.abs(x) / 500));
  });
  const birak = (e) => {
    if (!bas || e.pointerId !== bas.id) return;
    const dx = e.clientX - bas.x, hiz = Math.abs(dx) / Math.max(1, performance.now() - bas.t), yatay = bas.yatay; bas = null;
    if (!yatay || !ariCam) return yerine();
    const yon = Math.abs(dx) > 56 || hiz > 0.45 ? (dx < 0 ? 1 : -1) : 0, hedef = ariCam.sayfa + yon;
    if (yon && hedef >= 1 && hedef <= ariCam.sayfaSayisi) return ariSayfaYaz(hedef, yon);
    liste.style.transition = 'transform .25s cubic-bezier(.2,.9,.3,1.2), opacity .2s'; liste.style.transform = ''; liste.style.opacity = '';   // not far enough: back into place
  };
  govde.addEventListener('pointerup', birak); govde.addEventListener('pointercancel', birak);
}
function ariCamKapat(sessiz) {
  const d = ariCam; if (!d) return; ariCam = null; d.perde.remove();
  if (!sessiz && history.state?.ariCam) { ariGeriYut = true; try { history.back(); } catch { ariGeriYut = false; } }
}
// A question in our own design (the browser's own confirm box does not fit): the same wooden frame and glass.
// Resolves true / false; the back button, Esc and a tap outside answer "no".
let onayPencere = null, onayGeriYut = false;
function onayIste(baslik, aciklama, evet) {
  onayKapat(false, true);
  return new Promise((coz) => {
    const perde = document.createElement('div');
    perde.className = 'ari-perde'; perde.setAttribute('role', 'alertdialog'); perde.setAttribute('aria-modal', 'true'); perde.setAttribute('aria-labelledby', 'onayBas');
    perde.innerHTML = `<div class="a-cerceve ari-cerceve onay-cerceve"><div class="a-cam ari-cam"><div class="a-bar"><i></i><i></i><i></i><span>${esc(secili?.p.isim || 'hive')}.nim</span></div>
      <div class="onay-govde"><b id="onayBas">${esc(baslik)}</b><p>${esc(aciklama)}</p><div class="onay-dug"><button type="button" class="a-btn ikinci" data-c="0">${L('Vazgeç', 'Cancel')}</button><button type="button" class="a-btn ana" data-c="1">${esc(evet)}</button></div></div></div></div>`;
    $('oda').appendChild(perde);
    onayPencere = { perde, coz };
    history.pushState?.({ ...(history.state || {}), onay: 1 }, '');
    perde.onclick = (e) => { if (e.target === perde) onayKapat(false); };
    perde.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => onayKapat(b.dataset.c === '1')));
    perde.querySelector('[data-c="0"]').focus({ preventScroll: true });
  });
}
function onayKapat(sonuc, sessiz) {
  const o = onayPencere; if (!o) return; onayPencere = null; o.perde.remove(); o.coz(!!sonuc);
  if (!sessiz && history.state?.onay) { onayGeriYut = true; try { history.back(); } catch { onayGeriYut = false; } }
}

// Own domain: state + DNS instructions (A, and TXT for ownership). The worker updates the states every minute.
const ALAN_DURUM_YAZI = () => ({ sirada: L('sırada', 'queued'), bekliyor: L('DNS bekleniyor', 'waiting for DNS'), hazir: L('yayında', 'live'), hata: L('olmadı', 'failed'), kaldiriliyor: L('kaldırılıyor', 'removing') });
// ---- TAKE PAYMENT: one-time QR; the state comes from Hive (from the chain); the screen never decides "paid" on its own
let odemeAktif = null, odemeZaman = null;
const ODEME_DURUM = () => ({ bekliyor: L('bekliyor', 'waiting'), odendi: L('ödendi', 'paid'), suresi_doldu: L('süresi doldu', 'expired'), iptal: L('iptal', 'cancelled') });
const nimYaz = (x) => Number(x).toFixed(5).replace(/\.?0+$/, '');
// receipt link: the payment's transaction on the nimiq.watch block explorer
const islemLink = (h) => /^[0-9a-f]{64}$/i.test(String(h || '')) ? `<a class="islemL" href="https://nimiq.watch/#${String(h).toLowerCase()}" target="_blank" rel="noopener" data-hl-misafir="1" title="${L('Zincirde gör', 'See it on chain')}">${String(h).slice(0, 4)} ${String(h).slice(4, 8)} … ${String(h).slice(-4)} ↗</a>` : '';
function odemeBip() { try { const a = new (window.AudioContext || window.webkitAudioContext)(); [0, 0.14].forEach((g, i) => { const o = a.createOscillator(), v = a.createGain(); o.frequency.value = i ? 1320 : 880; v.gain.setValueAtTime(0.2, a.currentTime + g); v.gain.exponentialRampToValueAtTime(0.001, a.currentTime + g + 0.25); o.connect(v).connect(a.destination); o.start(a.currentTime + g); o.stop(a.currentTime + g + 0.3); }); } catch {} navigator.vibrate?.([80, 60, 80]); }
function odemeBagla(p) {
  const tutar = $('odemeTutar'); if (tutar) tutar.onkeydown = (e) => { if (e.key === 'Enter') islem('odemeOlustur'); };
  if (odemeAktif?.isim === p.isim) odemeCiz(p, odemeAktif.s); else odemeAktif = null;
  odemeListeYaz(p);
}
async function odemeListeYaz(p) {
  const el = $('odemeListe'); if (!el) return;
  const r = await api('/api/kasa/' + p.isim).catch(() => null); if (!r?.ok || !el.isConnected) return;
  const { satislar } = await r.json(), D = ODEME_DURUM();
  el.innerHTML = satislar.length ? satislar.map((s) => `<div class="odemeS ${esc(s.durum)}"><b>${nimYaz(s.istenen)} NIM</b><span>${esc(s.not || '')}</span><small>${new Date(s.zaman).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small><span class="rozet">${esc(D[s.durum] || s.durum)}</span>${s.odeme?.hash ? `<span class="odemeMakbuz">${islemLink(s.odeme.hash)}</span>` : ''}</div>`).join('')
    : `<div class="not">${L('Henüz satış yok.', 'No sales yet.')}</div>`;
}
function odemeCiz(p, s) {
  const el = $('odemeAktif'); if (!el) return;
  $('odemeGir').hidden = true; el.hidden = false;
  if (s.durum === 'odendi') {
    el.innerHTML = `<div class="odemeTamam"><div class="tik">&#10003;</div><b>${L('ÖDENDİ', 'PAID')}</b><span>${nimYaz(s.odeme?.tutar ?? s.tutar)} NIM${s.not ? ' · ' + esc(s.not) : ''}</span>
      <small>${s.odeme?.fromName ? esc(s.odeme.fromName) + '.nim' : esc(String(s.odeme?.from || '').slice(0, 9) + '…')}</small>${islemLink(s.odeme?.hash)}<button class="a-btn ana" data-is="odemeYeni">${L('Yeni satış', 'New sale')}</button></div>`;
  } else if (s.durum !== 'bekliyor') {
    el.innerHTML = `<div class="odemeBitti"><b>${esc(ODEME_DURUM()[s.durum] || s.durum)}</b><button class="a-btn ana" data-is="odemeYeni">${L('Yeni satış', 'New sale')}</button></div>`;
  } else {
    const q = qrcode(0, 'M'); q.addData(s.qr); q.make();
    el.innerHTML = `<div class="odemeQr">${q.createSvgTag({ cellSize: 6, margin: 3, scalable: true })}</div>
      <div class="odemeTutarB">${nimYaz(s.tutar)} <span>NIM</span></div>${s.not ? `<div class="odemeNotB">${esc(s.not)}</div>` : ''}
      <div class="odemeBek"><i></i>${L('Ödeme bekleniyor', 'Waiting for payment')} · <span id="odemeSayac"></span></div>
      <small class="not">${L('Müşteri tutarı değiştirmesin; tam bu tutar gelince tanınır.', 'The customer must not change the amount; this exact amount is how the sale is recognised.')}</small>
      <div class="iki"><button class="a-btn ikinci" data-is="odemeIptal">${L('İptal', 'Cancel')}</button></div>`;
  }
  el.querySelectorAll('[data-is]').forEach((b) => (b.onclick = (e) => { e.preventDefault(); islem(b.dataset.is, b); }));
  clearInterval(odemeZaman);
  if (s.durum !== 'bekliyor') return;
  const sayac = () => { const k = Math.max(0, s.bitis - Date.now()), e = $('odemeSayac'); if (e) e.textContent = Math.floor(k / 60000) + ':' + String(Math.floor(k / 1000) % 60).padStart(2, '0'); };
  sayac();
  let tur = 0;
  odemeZaman = setInterval(async () => {
    if (!$('odemeAktif')?.isConnected) { clearInterval(odemeZaman); return; }   // tab changed: the state is still on the server, it continues on return
    sayac(); if (++tur % 3) return;
    const r = await api(`/api/kasa/${p.isim}/${s.id}`).catch(() => null); if (!r?.ok) return;
    const n = await r.json();
    if (n.durum !== s.durum) { odemeAktif = { isim: p.isim, s: n }; if (n.durum === 'odendi') odemeBip(); odemeCiz(p, n); odemeListeYaz(p); }
  }, 1000);
}

const SIPARIS_DURUM = () => ({ bekliyor: L('bekliyor', 'waiting'), odendi: L('ödendi', 'paid'), odendi_stok_yok: L('ödendi, stok bitti', 'paid, out of stock'), kismi_odendi: L('kısmen ödendi', 'part paid'), suresi_doldu: L('süresi doldu', 'expired') });
async function siparisleriYaz(p) {
  const el = $('siparisListe'); if (!el) return;
  const r = await api('/api/siparis/' + p.isim).catch(() => null);
  if (!el.isConnected) return;
  if (!r?.ok) { el.innerHTML = `<div class="not">${L('Siparişler okunamadı.', 'Could not read the orders.')}</div>`; return; }
  const { siparisler = [] } = await r.json().catch(() => ({})), D = SIPARIS_DURUM();
  const odenen = siparisler.filter((s) => s.durum !== 'suresi_doldu' || s.odeme);
  el.innerHTML = odenen.length ? odenen.slice(0, 50).map((s) => { const linkler = (s.odeme?.odemeler || []).map((x) => islemLink(x.hash)).join('');
    return `<div class="odemeS ${s.durum.startsWith('odendi') ? 'odendi' : esc(s.durum)}"><b>${nimYaz(s.fiyat)} NIM</b><span>${esc(s.ad || s.urun)}${s.alici ? ' · ' + esc(String(s.alici).slice(0, 4) + ' … ' + String(s.alici).slice(-4)) : ''}</span><small>${new Date(s.zaman).toLocaleDateString(dil === 'tr' ? 'tr-TR' : 'en-US', { day: 'numeric', month: 'short' })}</small><span class="rozet">${esc(D[s.durum] || s.durum)}</span>${linkler ? `<span class="odemeMakbuz">${linkler}</span>` : ''}</div>`; }).join('')
    : `<div class="not">${L('Henüz sipariş yok. Ürünlerini Görünüm sekmesinde yazarsın; oyuncu ya da müşteri sitende "satın al" deyince burada görünür.', 'No orders yet. Write your products in My page; when a player or customer buys on your site, it shows here.')}</div>`;
}

async function alanlariYaz(p) {
  const el = $('alanListe'); if (!el) return;
  const r = await api('/api/alan/' + p.isim).catch(() => null); if (!r || !r.ok || !el.isConnected) return;
  const j = await r.json();
  if (!j.alanlar.length) { el.innerHTML = ''; return; }
  const D = ALAN_DURUM_YAZI();
  el.innerHTML = j.alanlar.map((a) => `<div class="alanS ${esc(a.durum)}"><div class="alanUst"><b>${esc(a.alan)}</b><span class="rozet">${esc(D[a.durum] || a.durum)}</span>`
    + `${a.durum === 'hazir' ? `<a href="https://${esc(a.alan)}" target="_blank" rel="noopener">${L('Aç', 'Open')}</a>` : ''}<button data-is="alanSil" data-alan="${esc(a.alan)}">${L('Kaldır', 'Remove')}</button></div>`
    + (a.durum === 'hazir' || a.durum === 'kaldiriliyor' ? '' : `<div class="dns"><div>${L('Alan adı sağlayıcında şu iki kaydı ekle:', 'Add these two records at your domain provider:')}</div>`
      + `<code>A &nbsp; @ &nbsp; ${esc(a.kayit.A)}</code><code>TXT &nbsp; ${esc(a.kayit.TXT.ad.replace('.' + a.alan, ''))} &nbsp; ${esc(a.kayit.TXT.deger)}</code>`
      + `<small>${L('www için de A kaydı eklersen o da bağlanır. Başka yere bakan AAAA kaydı varsa sil.', 'Add an A record for www too and it gets connected. Delete any AAAA record pointing elsewhere.')}</small></div>`)
    + (a.not ? `<small class="alanNot">${esc(a.not)}</small>` : '') + `</div>`).join('');
  el.querySelectorAll('[data-is]').forEach((b) => (b.onclick = (e) => { e.preventDefault(); islem(b.dataset.is, b); }));
}

// shrinks the image in the browser (longest edge limit) and turns it into WEBP; a file that cannot be decoded goes as is (the server checks the type)
async function gorselKucult(f, enCok) {
  try {
    const b = await createImageBitmap(f), o = Math.min(1, enCok / Math.max(b.width, b.height));
    const c = document.createElement('canvas'); c.width = Math.round(b.width * o); c.height = Math.round(b.height * o);
    c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
    const s = await new Promise((ok) => c.toBlob(ok, 'image/webp', 0.86)); return s && s.size ? s : f;
  } catch { return f; }
}
function gorunumBagla(d) {
  const el = $('gd'); let vrg = d.v.vurgu, kapak = d.v.kapak;
  const oku = () => [...el.querySelectorAll('.gd-liste .gd-sat')].filter((r) => r.querySelector('.gd-sw').classList.contains('acik')).map((r) => r.dataset.k);
  const ciz = () => {
    const ks = oku(), yazi = el.querySelector('.gd-yazi').value, ad = el.querySelector('.gd-ad').value.trim().slice(0, 40);
    el.querySelector('.gd-say').textContent = yazi.length + '/160';
    const on = el.querySelector('.gd-onizle'); on.style.setProperty('--c', VURGU[vrg][0]);
    on.innerHTML = `${ad ? `<i class="o-profil">${esc(ad)}</i>` : ''}<i class="o-kim"><i></i><b>${esc(d.p.isim)}<em>.nim</em></b></i>${yazi ? `<i class="o-yazi">${esc(yazi)}</i>` : ''}${ks.map((k, j) => `<i class="o-${k} ${j === 0 ? 'ilk' : ''}">${KART_ADI()[k]}</i>`).join('')}`;
    if (kapak === 'gorsel' && gorsel(d.p, 'kapak')) { const s = on.querySelector('.o-site'); if (s) { s.style.backgroundImage = `url("${gorsel(d.p, 'kapak')}")`; s.classList.add('gorselli'); } }
    gorunumBagla.secim = { kartlar: ks, vurgu: vrg, tanitim: yazi.trim().slice(0, 160), ad, kapak, isimler: el.querySelector('[data-isimler]').classList.contains('acik') };
  };
  el.querySelectorAll('.gd-sw').forEach((b) => (b.onclick = () => { b.classList.toggle('acik'); ciz(); }));
  el.querySelectorAll('[data-kapak]').forEach((b) => (b.onclick = () => { if (b.dataset.kapak === 'gorsel' && !gorsel(d.p, 'kapak')) return el.querySelector('[data-gorsel="kapak"]').click(); kapak = b.dataset.kapak; el.querySelectorAll('[data-kapak]').forEach((x) => x.classList.toggle('sec', x === b)); ciz(); }));
  const silBagla = () => el.querySelectorAll('[data-sil-gorsel]').forEach((b) => (b.onclick = async (e) => {
    e.preventDefault(); e.stopPropagation();   // inside the label: do not open the file picker
    const ad = b.dataset.silGorsel; if (!(await onayIste(ad === 'kapak' ? L('Kapak görseli silinsin mi?', 'Delete the cover picture?') : L('Fotoğraf silinsin mi?', 'Delete this photo?'), L('Silinen görsel geri gelmez; istersen yenisini yüklersin.', 'A deleted picture does not come back; you can upload a new one.'), L('Sil', 'Delete')))) return;
    const r = await api(`/api/medya/${d.p.isim}/${ad}`, { method: 'DELETE' });
    if (!r.ok) return bildir(r.status === 401 ? L('Oturum bitti, yeniden gir', 'Session ended, sign in again') : 'HTTP ' + r.status);
    d.medya = (d.medya || []).filter((x) => x.ad !== ad);
    const kutu = b.closest('.gd-yukle'); kutu.querySelector('img')?.replaceWith(Object.assign(document.createElement('i'))); b.remove();
    if (ad === 'kapak' && kapak === 'gorsel') { kapak = 'canli'; el.querySelectorAll('[data-kapak]').forEach((x) => x.classList.toggle('sec', x.dataset.kapak === 'canli')); }
    ciz(); bildir(ad === 'kapak' ? L('Kapak silindi; vitrin sitenin kendisini gösterecek (İmzala ve kaydet)', 'Cover deleted; your page will show the site itself (Sign and save)') : L('Fotoğraf silindi', 'Photo deleted'));
  }));
  silBagla();
  el.querySelectorAll('[data-gorsel]').forEach((inp) => (inp.onchange = async () => {
    const f = inp.files?.[0]; if (!f) return;
    const ad = inp.dataset.gorsel, kutu = inp.closest('.gd-yukle'); kutu.classList.add('yukleniyor');
    try {
      const veri = await gorselKucult(f, ad === 'kapak' ? 1600 : 800);
      const r = await api(`/api/medya/${d.p.isim}/${ad}`, { method: 'PUT', body: veri, ham: true, headers: { 'content-type': veri.type || 'application/octet-stream' } });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error({ en_cok_1_5mb: L('Görsel çok büyük (en çok 1,5 MB)', 'Picture too large (max 1.5 MB)'), yalniz_png_jpg_webp: L('Yalnız PNG, JPG, WEBP', 'Only PNG, JPG, WEBP'), giris_gerekli: L('Oturum bitti, yeniden gir', 'Session ended, sign in again') }[j.hata] || j.hata || 'HTTP ' + r.status);
      d.medya = (d.medya || []).filter((x) => x.ad !== ad).concat({ ad, zaman: Date.now() });
      kutu.querySelector('.gd-sil')?.remove();
      kutu.querySelector('img, i').outerHTML = `<img src="${esc(gorsel(d.p, ad))}" alt="" /><button class="gd-sil" data-sil-gorsel="${esc(ad)}" aria-label="${L('Sil', 'Delete')}">×</button>`; silBagla();
      if (ad === 'kapak' && kapak !== 'gorsel') { kapak = 'gorsel'; el.querySelectorAll('[data-kapak]').forEach((x) => x.classList.toggle('sec', x.dataset.kapak === 'gorsel')); }
      ciz(); bildir(ad === 'kapak' ? L('Kapak yüklendi; göstermek için İmzala ve kaydet', 'Cover uploaded; Sign and save to show it') : L('Ürün fotoğrafı yüklendi', 'Product photo uploaded'));
    } catch (e) { bildir(e.message); } finally { kutu.classList.remove('yukleniyor'); inp.value = ''; }
  }));
  el.querySelectorAll('.gd-ok button').forEach((b) => (b.onclick = () => {
    const r = b.closest('.gd-sat'), y = +b.dataset.y, k = y < 0 ? r.previousElementSibling : r.nextElementSibling; if (!k) return;
    const a1 = r.getBoundingClientRect().top, a2 = k.getBoundingClientRect().top; y < 0 ? k.before(r) : k.after(r);
    for (const [e, eski] of [[r, a1], [k, a2]]) { const dy = eski - e.getBoundingClientRect().top; e.animate?.([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.3,1.4,.5,1)' }); }
    ciz();
  }));
  el.querySelectorAll('.gd-renk button').forEach((b) => (b.onclick = () => { vrg = b.dataset.v; el.querySelectorAll('.gd-renk button').forEach((x) => x.classList.toggle('sec', x === b)); ciz(); }));
  el.querySelector('.gd-yazi').oninput = ciz; el.querySelector('.gd-ad').oninput = ciz;
  ciz();
  menuBagla(d);
}

// ---- MENU / PRODUCTS: the owner lists what they sell (name, price in NIM, stock). Saved as the signed setting "urunler",
// which Hive's sales and the SDK already read. The template fills only names: the owner writes the prices.
const MENU_SABLON = () => [L('Çay', 'Tea'), L('Türk kahvesi', 'Turkish coffee'), L('Filtre kahve', 'Filter coffee'), L('Su', 'Water'), L('Simit', 'Bagel'), L('Tost', 'Toasted sandwich'), L('Kurabiye', 'Cookie')];
const urunKimlik = (ad, kullanilan) => {
  const kok = String(ad).toLocaleLowerCase('tr').replace(/[çğıöşü]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' }[c])).normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28) || 'urun';
  let id = kok, n = 2; while (kullanilan.has(id)) id = kok + '-' + n++; kullanilan.add(id); return id;
};
const menuSatir = (u = {}) => `<div class="mn-s" data-id="${esc(u.id || '')}"><input class="mn-ad giris-kutu" maxlength="60" placeholder="${L('Ürün adı', 'Item name')}" value="${esc(u.ad || '')}" /><input class="mn-fiyat giris-kutu" inputmode="decimal" placeholder="NIM" value="${u.fiyat ? esc(String(u.fiyat)) : ''}" /><input class="mn-stok giris-kutu" inputmode="numeric" placeholder="${L('stok', 'stock')}" value="${u.stok != null ? esc(String(u.stok)) : ''}" /><button type="button" class="mn-sil" aria-label="${L('Satırı sil', 'Remove row')}">×</button></div>`;
// the editor reads the signed setting itself (not the sales list), so a failed fetch can never save an empty menu over a real one
function menuUrunleri(d) {
  let l = d.ayar?.ayar?.urunler; try { if (typeof l === 'string') l = JSON.parse(l); } catch { l = []; }
  return (Array.isArray(l) ? l : []).filter((u) => u && typeof u === 'object').map((u) => ({ id: String(u.id || ''), ad: String(u.ad || u.id || ''), fiyat: Number(u.fiyat) || '', stok: u.stok == null || u.stok === '' ? null : u.stok }));
}
function menuHtml(d) {
  return `<div class="gd-et">${L('Ürünler ve menü', 'Products and menu')} <small>${L('fiyat NIM, stok boş = sınırsız', 'price in NIM, empty stock = no limit')}</small></div>
    <div class="mn" id="mn"><div class="mn-liste">${menuUrunleri(d).map(menuSatir).join('')}</div>
      <div class="mn-dug"><button type="button" class="gd-bak" data-mn="ekle">+ ${L('Ürün ekle', 'Add item')}</button><button type="button" class="gd-bak" data-mn="sablon">${L('Kafe / büfe şablonu', 'Café / stall template')}</button></div>
      <div class="gd-sat gd-isim"><div><b>${L('Menü gibi göster', 'Show as a menu')}</b><small>${L('Ziyaretçi ürünleri kart yerine tek satırlık liste olarak görür: ad ve fiyat.', 'Visitors see a one-line list instead of cards: name and price.')}</small></div><button type="button" class="gd-sw mn-gorunum ${d.v.menu ? 'acik' : ''}" aria-label="${L('Menü gibi göster', 'Show as a menu')}"><i></i></button></div>
      <button type="button" class="gd-kaydet" data-mn="kaydet">${L('Menüyü imzala ve kaydet', 'Sign and save the menu')}</button>
      <small class="gd-not">${L('Ödeme doğrudan senin cüzdanına gelir; Hive yalnız siparişi zincirde görüp "ödendi" yazar.', 'Payments go straight to your wallet; Hive only sees the order on chain and marks it paid.')}</small></div>`;
}
function menuBagla(d) {
  const el = $('mn'); if (!el) return;
  const liste = el.querySelector('.mn-liste');
  const silBagla = () => liste.querySelectorAll('.mn-sil').forEach((b) => (b.onclick = () => b.closest('.mn-s').remove()));
  const ekle = (u) => { liste.insertAdjacentHTML('beforeend', menuSatir(u)); silBagla(); };
  silBagla();
  el.querySelector('.mn-gorunum').onclick = (e) => e.currentTarget.classList.toggle('acik');
  el.querySelectorAll('[data-mn]').forEach((b) => (b.onclick = async () => {
    const ne = b.dataset.mn;
    if (ne === 'ekle') { ekle(); liste.lastElementChild.querySelector('.mn-ad').focus(); return; }
    if (ne === 'sablon') {
      const var_ = new Set([...liste.querySelectorAll('.mn-ad')].map((i) => i.value.trim().toLocaleLowerCase('tr')));
      MENU_SABLON().filter((ad) => !var_.has(ad.toLocaleLowerCase('tr'))).forEach((ad) => ekle({ ad }));
      return bildir(L('Şablon eklendi. Fiyatları sen yaz, istemediğin satırı sil.', 'Template added. Write your prices and remove what you do not sell.'));
    }
    // save: every row needs a name and a price above 0; ids stay the same for items that already exist (open orders keep them)
    const kullanilan = new Set(), urunler = [];
    for (const r of liste.querySelectorAll('.mn-s')) {
      const ad = r.querySelector('.mn-ad').value.trim(), fs = r.querySelector('.mn-fiyat').value.trim(), ss = r.querySelector('.mn-stok').value.trim();
      if (!ad && !fs) continue;
      const fiyat = Number(fs.replace(/\s/g, '').replace(',', '.'));
      if (!ad || !(fiyat > 0) || fiyat > 1e6) { r.querySelector(ad ? '.mn-fiyat' : '.mn-ad').focus(); return bildir(ad ? L(ad + ': fiyatı yaz (NIM)', ad + ': write the price (NIM)') : L('Satırın adı yok', 'A row has no name')); }
      const stok = ss === '' ? null : Math.max(0, Math.floor(Number(ss)));
      if (ss !== '' && !Number.isFinite(stok)) { r.querySelector('.mn-stok').focus(); return bildir(L('Stok bir sayı olmalı', 'Stock must be a number')); }
      let id = r.dataset.id; if (id && !kullanilan.has(id)) kullanilan.add(id); else id = '';
      urunler.push({ id, ad: ad.slice(0, 60), fiyat, ...(stok == null ? {} : { stok }) });
    }
    urunler.forEach((u) => { if (!u.id) u.id = urunKimlik(u.ad, kullanilan); });
    if (urunler.length > 60) return bildir(L('En çok 60 ürün', 'At most 60 items'));
    b.disabled = true;
    try {
      const menu = el.querySelector('.mn-gorunum').classList.contains('acik');
      const kartlar = d.v.kartlar.includes('urun') || !urunler.length ? null : ['urun', ...d.v.kartlar].join(',');
      const sec = gorunumBagla.secim || {};   // the name and intro typed in the same tab are saved too, not lost
      const j = await ayarBirlestir(d.p, { urunler: JSON.stringify(urunler), 'vitrin.urunler': menu ? 'menu' : 'kart', ...(kartlar ? { 'vitrin.kartlar': kartlar } : {}), 'profil.ad': sec.ad ?? d.v.ad ?? '', tanitim: sec.tanitim ?? d.v.tanitim ?? '' });
      bildir(L('Menü kaydedildi, sürüm #', 'Menu saved, version #') + j.surum);
      return odaCiz(false);
    } catch (e) { bildir(e.message); } finally { b.disabled = false; }
  }));
}

// writes by merging into signed settings (existing keys are kept)
async function ayarBirlestir(p, degisiklik) {
  const simdi = await fetch(API + '/api/ayar/' + p.isim).then((x) => x.json()), surum = (simdi.surum || 0) + 1, ayar = { ...(simdi.ayar || {}), ...degisiklik };
  const mesaj = `Hive ayarı: ${p.isim}.nim #${surum}\n` + JSON.stringify(ayar), s = await imzala(mesaj, p.ornek);
  const r = await fetch(API + '/api/ayar/' + p.isim, { method: 'PUT', body: JSON.stringify({ surum, ayar, ...s }) }); const j = await r.json();
  if (!r.ok) throw new Error(L('Reddedildi: ', 'Refused: ') + j.hata);
  return j;
}

// ---- wallet not found: two doors (Nimiq Pay on phones, Heylogram Wallet on computers). No silent waiting.
function cuzdanYok() {
  document.querySelector('.a-perde')?.remove();
  const tel = matchMedia('(max-width: 900px)').matches, p = document.createElement('div'); p.className = 'a-perde';
  p.innerHTML = `<div class="a-kapilar"><div class="a-kbas"><div><h2>${L('Bu tarayıcıda cüzdan bulamadık', 'No wallet found in this browser')}</h2><p>${L('Peteğine girmek için iki yol var. İkisinde de imza para göndermez.', 'Two ways into your cell. Neither one sends money.')}</p></div><button class="x" aria-label="${L('kapat', 'close')}">&times;</button></div>
    <div class="a-kapi"><div class="ikon">${IK.telefon}</div><div><h3>${tel ? L("Nimiq Pay'de aç", 'Open in Nimiq Pay') : L('Telefonla: Nimiq Pay', 'With your phone: Nimiq Pay')}</h3><p>${L("Nimiq Pay'in içinden hive.heylogram.com'u aç; cüzdan orada hazır, peteğine girersin.", 'Open hive.heylogram.com inside Nimiq Pay; the wallet is ready there and you are in.')}</p><div class="link">hive.heylogram.com/#n=${esc(secili?.p.isim || '')}</div><button class="a-btn ikinci" data-k="kopya">${L('Bağlantıyı kopyala', 'Copy link')}</button></div></div>
    <div class="a-kapi"><div class="ikon">${IK.eklenti}</div><div><h3>${tel ? L('Bilgisayardan girmek için: Heylogram Wallet', 'From a computer: Heylogram Wallet') : L('Bu bilgisayarda: Heylogram Wallet', 'On this computer: Heylogram Wallet')}</h3><p>${L('Chrome eklentisini kur ya da Webboos tarayıcısını kullan (cüzdan içinde hazır); sayfayı yenile, yeniden "Gir"e bas.', 'Install the Chrome extension or use the Webboos browser (wallet built in); refresh and press "Sign in" again.')}</p><a class="a-btn ikinci" href="https://chromewebstore.google.com/detail/khfghhlakeijakdnjkdicmfplhmgoedj" target="_blank" rel="noopener">${L('Eklentiyi kur', 'Install extension')}</a></div></div>
    <div class="a-knot">${L('Cüzdan birkaç saniyede cevap vermezse bu ekran açılır.', 'This screen opens when no wallet answers within a few seconds.')}</div></div>`;
  $('oda').appendChild(p);
  p.querySelector('.x').onclick = () => p.remove();
  p.onclick = (e) => { if (e.target === p) p.remove(); };
  p.querySelector('[data-k="kopya"]').onclick = async () => { const l = petekLink(secili?.p.isim || ''); bildir(await panoyaYaz(l) ? L('Bağlantı kopyalandı', 'Link copied') : l); };
}


// ---- DATABASE CONSOLE (in the room, like the Firestore console): collections | documents | field tree
// The signed external site address: written back into the box for "2 · Link" (so a reload does not lose it)
const sonKanit = new Proxy({}, { get: (o, k) => { try { return o[k] ?? localStorage.getItem('hive-kanit-' + String(k)); } catch { return o[k]; } }, set: (o, k, v) => { o[k] = v; try { localStorage.setItem('hive-kanit-' + String(k), v); } catch {} return true; } });
const konsol = { k: null, b: null };
function agac(v, ad = null, d = 0) {   // draws nested fields as a tree
  const tur = Array.isArray(v) ? 'liste' : v === null ? 'boş' : typeof v === 'object' ? 'nesne' : typeof v === 'number' ? 'sayı' : typeof v === 'boolean' ? 'açık/kapalı' : 'yazı';
  const etiket = ad == null ? '' : `<span class="aA">${esc(ad)}</span>`;
  if (v && typeof v === 'object') {
    const ic = Object.entries(v).map(([k, x]) => agac(x, Array.isArray(v) ? k : k, d + 1)).join('');
    return `<details class="aD" ${d < 2 ? 'open' : ''}><summary>${etiket}<span class="aT">${tur} · ${Object.keys(v).length}</span></summary><div class="aI">${ic}</div></details>`;
  }
  const deger = typeof v === 'string' ? `"${esc(v.length > 140 ? v.slice(0, 140) + '…' : v)}"` : esc(String(v));
  return `<div class="aS">${etiket}<span class="aV ${typeof v}">${deger}</span></div>`;
}
async function konsolCiz() {
  const el = $('konsol'); if (!el || !secili) return;
  const p = secili.p, sahip = !!OT(p.isim) || (YEREL && new URLSearchParams(location.search).get('onizle') === 'sahip');
  const oz = await fetch(API + '/api/db/' + p.isim).then((r) => r.json()).catch(() => ({ koleksiyonlar: [] }));
  if (!konsol.k && oz.koleksiyonlar[0]) konsol.k = oz.koleksiyonlar[0].ad;
  const belgeler = konsol.k ? await fetch(API + `/api/db/${p.isim}/${konsol.k}?limit=100`, { headers: { 'x-hive-oturum': OT(p.isim) } }).then((r) => (r.ok ? r.json() : [])).catch(() => []) : [];
  if (konsol.b && !belgeler.find((x) => x.id === konsol.b)) konsol.b = null;
  if (!konsol.b && belgeler[0]) konsol.b = belgeler[0].id;
  const sec = belgeler.find((x) => x.id === konsol.b);
  const kural = oz.koleksiyonlar.find((x) => x.ad === konsol.k)?.kural || { okuma: 'herkes', yazma: 'sahip' };
  el.innerHTML = `
    <div class="kBas"><span>${L('Veritabanı', 'Database')}</span><small>${oz.koleksiyonlar.length} ${L('koleksiyon', 'collections')} · ${((oz.bayt || 0) / 1024).toFixed(1)} KB / ${(oz.sinir?.bayt || 0) / 1048576} MB · ${L('bugün', 'today')} ${oz.sayac?.okuma || 0} ${L('okuma', 'reads')}, ${oz.sayac?.yazma || 0} ${L('yazma', 'writes')}</small></div>
    <div class="kUc">
      <div class="kSut"><div class="kSB">${L('Koleksiyonlar', 'Collections')}</div>
        ${oz.koleksiyonlar.map((c) => `<div class="kOg ${c.ad === konsol.k ? 'sec' : ''}" data-k="${esc(c.ad)}">${esc(c.ad)}<small>${c.belge}</small></div>`).join('') || `<div class="kBos">${L('Henüz koleksiyon yok', 'No collections yet')}</div>`}
        ${sahip ? `<div class="kYeni"><input id="kYeniAd" placeholder="${L('yeni_koleksiyon', 'new_collection')}" /></div>` : ''}</div>
      <div class="kSut"><div class="kSB">${esc(konsol.k || '–')}${konsol.k && sahip ? `<span class="kKural">${L('okuma', 'read')} <select id="kOku"><option value="herkes">${L('herkes', 'everyone')}</option><option value="sahip">${L('sahip', 'owner')}</option></select> ${L('yazma', 'write')} <select id="kYaz"><option value="sahip">${L('sahip', 'owner')}</option><option value="oyuncu">${L('oyuncu kendi belgesi', 'player\'s own doc')}</option></select></span>` : ''}</div>
        ${belgeler.map((b) => `<div class="kOg ${b.id === konsol.b ? 'sec' : ''}" data-b="${esc(b.id)}">${esc(b.id)}</div>`).join('') || `<div class="kBos">${konsol.k ? L('Belge yok', 'No documents') : ''}</div>`}</div>
      <div class="kSut genis"><div class="kSB">${esc(konsol.b || '–')}${sec && sahip ? `<span class="kSil" data-sil="${esc(sec.id)}">${L('belgeyi sil', 'delete doc')}</span>` : ''}</div>
        <div class="kAgac">${sec ? agac(sec.veri) : ''}</div>
        ${sahip && konsol.k ? `<div class="kEkle"><div class="kSB">${L('Belge ekle / güncelle', 'Add / update document')}</div>
          <input id="kBelgeId" placeholder="${L('belge kimliği (boşsa otomatik)', 'document id (auto if empty)')}" value="${esc(konsol.b || '')}" />
          <div id="kAlanlar"></div>
          <div class="kvS yeniS"><input class="hucre kod" id="kAlanAd" placeholder="${L('alan', 'field')}" /><input class="hucre" id="kAlanDeger" placeholder="${L('değer', 'value')}" /><select class="tur" id="kAlanTur"><option value="yazi">${L('yazı', 'text')}</option><option value="sayi">${L('sayı', 'number')}</option><option value="ac">${L('açık/kapalı', 'on/off')}</option><option value="liste">${L('liste (virgülle)', 'list (commas)')}</option></select><span class="ekle" id="kAlanEkle">+</span></div>
          <div class="dug" id="kKaydet">${L('Kaydet (birleştir)', 'Save (merge)')}</div></div>` : ''}
      </div>
    </div>
    ${sahip && konsol.k ? `<div class="kKurallar"><div class="kSB">${L('Alan kuralları', 'Field rules')} <small>${L('sunucuda denetlenir; tarayıcı atlatamaz', 'checked on the server; a browser cannot skip them')}</small></div>
      <div id="kkListe"></div>
      <div class="kkEk"><input id="kkAd" class="hucre kod" placeholder="${L('alan (ör. skor)', 'field (e.g. score)')}" />
        <select id="kkTur" class="tur"><option value="">${L('her tür', 'any type')}</option><option value="sayi">${L('sayı', 'number')}</option><option value="yazi">${L('yazı', 'text')}</option><option value="dogru">${L('açık/kapalı', 'on/off')}</option><option value="liste">${L('liste', 'list')}</option><option value="nesne">${L('nesne', 'object')}</option></select>
        <input id="kkMin" class="hucre" inputmode="decimal" placeholder="${L('en az', 'min')}" /><input id="kkMax" class="hucre" inputmode="decimal" placeholder="${L('en çok', 'max')}" /><input id="kkUzun" class="hucre" inputmode="numeric" placeholder="${L('en uzun', 'max length')}" />
        <label><input type="checkbox" id="kkGerekli" />${L('zorunlu', 'required')}</label><label><input type="checkbox" id="kkTamsayi" />${L('tam sayı', 'whole number')}</label><label><input type="checkbox" id="kkArtan" />${L('yalnız artar', 'only goes up')}</label><label><input type="checkbox" id="kkSabit" />${L('değişmez', 'locked')}</label>
        <div class="dug" id="kkEkle">${L('Ekle', 'Add')}</div></div>
      <div class="kkSec"><label><input type="checkbox" id="kkSadece" ${kural.sadeceTanimli ? 'checked' : ''} />${L('Yalnız bu alanlar yazılabilir', 'Only these fields can be written')}</label>
        <label>${L('Aynı belgeye en sık', 'Same document at most once every')} <input id="kkAralik" class="hucre" inputmode="numeric" value="${kural.aralik || ''}" placeholder="0" /> ${L('saniyede bir', 'seconds')}</label></div>
      <div class="dug" id="kkKaydet">${L('Kuralları kaydet', 'Save rules')}</div>
      <small class="kkNot">${L('Sahip (sen) "yalnız artar", "değişmez" ve sıklıktan muafsın; tür ve sınırlar herkese uygulanır.', 'You (the owner) are exempt from "only goes up", "locked" and the time limit; types and limits apply to everyone.')}</small></div>` : ''}`;
  el.querySelectorAll('[data-k]').forEach((x) => (x.onclick = () => { konsol.k = x.dataset.k; konsol.b = null; konsolCiz(); }));
  el.querySelectorAll('[data-b]').forEach((x) => (x.onclick = () => { konsol.b = x.dataset.b; konsolCiz(); }));
  if (!sahip) return;
  const ot = OT(p.isim), h = { 'content-type': 'application/json', 'x-hive-oturum': ot };
  const kAd = $('kYeniAd'); if (kAd) kAd.onkeydown = (e) => { if (e.key === 'Enter' && /^[a-zA-Z0-9_-]{1,64}$/.test(kAd.value.trim())) { konsol.k = kAd.value.trim(); konsol.b = null; konsolCiz(); } };
  if ($('kOku')) { $('kOku').value = kural.okuma; $('kYaz').value = kural.yazma;
    const kuralKaydet = async () => { const r = await fetch(API + `/api/db/${p.isim}/${konsol.k}/kural`, { method: 'PUT', headers: h, body: JSON.stringify({ okuma: $('kOku').value, yazma: $('kYaz').value }) }); bildir(r.ok ? L('Kural kaydedildi', 'Rule saved') : L('Kural kaydedilmedi', 'Rule not saved')); };
    $('kOku').onchange = kuralKaydet; $('kYaz').onchange = kuralKaydet; }
  // field rules: edited in the list, sent at once with "Save rules"
  if ($('kkListe')) {
    const kk = JSON.parse(JSON.stringify(kural.alanlar || {}));
    const TUR_AD = { sayi: L('sayı', 'number'), yazi: L('yazı', 'text'), dogru: L('açık/kapalı', 'on/off'), liste: L('liste', 'list'), nesne: L('nesne', 'object') };
    const ozet = (a) => [a.tur ? TUR_AD[a.tur] : L('her tür', 'any type'), a.min != null ? '≥ ' + a.min : '', a.max != null ? '≤ ' + a.max : '', a.enCok != null ? L('en uzun ', 'max length ') + a.enCok : '',
      a.gerekli ? L('zorunlu', 'required') : '', a.tamsayi ? L('tam sayı', 'whole') : '', a.artan ? L('yalnız artar', 'only up') : '', a.sabit ? L('değişmez', 'locked') : ''].filter(Boolean).join(' · ');
    const kkCiz = () => { $('kkListe').innerHTML = Object.keys(kk).length ? Object.entries(kk).map(([ad, a]) => `<div class="kAlan"><span class="hucre kod">${esc(ad)}</span><span class="hucre">${esc(ozet(a))}</span><span class="sil" data-kk="${esc(ad)}">×</span></div>`).join('') : `<div class="kBos">${L('Kural yok: her alan serbest.', 'No rules: every field is free.')}</div>`;
      $('kkListe').querySelectorAll('[data-kk]').forEach((x) => (x.onclick = () => { delete kk[x.dataset.kk]; kkCiz(); })); };
    kkCiz();
    const sayi = (id) => { const v = $(id).value.trim().replace(',', '.'); return v === '' ? undefined : Number(v); };
    $('kkEkle').onclick = () => {
      const ad = $('kkAd').value.trim(); if (!/^[a-zA-Z0-9_]{1,40}$/.test(ad)) return bildir(L('Alan adı: harf, rakam, _', 'Field name: letters, digits, _'));
      const a = { tur: $('kkTur').value || undefined, min: sayi('kkMin'), max: sayi('kkMax'), enCok: sayi('kkUzun'), gerekli: $('kkGerekli').checked || undefined, tamsayi: $('kkTamsayi').checked || undefined, artan: $('kkArtan').checked || undefined, sabit: $('kkSabit').checked || undefined };
      if ([a.min, a.max, a.enCok].some((x) => x !== undefined && !Number.isFinite(x))) return bildir(L('Sınırlar sayı olmalı', 'Limits must be numbers'));
      kk[ad] = Object.fromEntries(Object.entries(a).filter(([, v]) => v !== undefined));
      for (const id of ['kkAd', 'kkMin', 'kkMax', 'kkUzun']) $(id).value = ''; for (const id of ['kkGerekli', 'kkTamsayi', 'kkArtan', 'kkSabit']) $(id).checked = false;
      kkCiz();
    };
    $('kkKaydet').onclick = async () => {
      const r = await fetch(API + `/api/db/${p.isim}/${konsol.k}/kural`, { method: 'PUT', headers: h, body: JSON.stringify({ alanlar: kk, sadeceTanimli: $('kkSadece').checked, aralik: Number($('kkAralik').value) || 0 }) });
      bildir(r.ok ? L('Kurallar kaydedildi', 'Rules saved') : L('Kurallar kaydedilmedi', 'Rules not saved')); if (r.ok) konsolCiz();
    };
  }
  el.querySelectorAll('[data-sil]').forEach((x) => (x.onclick = async () => { const r = await fetch(API + `/api/db/${p.isim}/${konsol.k}/${x.dataset.sil}`, { method: 'DELETE', headers: h }); bildir(r.ok ? L('Belge silindi', 'Document deleted') : 'HTTP ' + r.status); konsol.b = null; konsolCiz(); }));
  const alanlar = {};
  const alanCiz = () => { $('kAlanlar').innerHTML = Object.entries(alanlar).map(([k, v]) => `<div class="kAlan"><span class="hucre kod">${esc(k)}</span><span class="hucre">${esc(JSON.stringify(v))}</span><span class="sil" data-a="${esc(k)}">×</span></div>`).join('');
    $('kAlanlar').querySelectorAll('[data-a]').forEach((x) => (x.onclick = () => { delete alanlar[x.dataset.a]; alanCiz(); })); };
  if ($('kAlanEkle')) $('kAlanEkle').onclick = () => {
    const ad = $('kAlanAd').value.trim(), t = $('kAlanTur').value, d = $('kAlanDeger').value; if (!ad) return;
    if (t === 'sayi' && !Number.isFinite(Number(d))) return bildir(L('Değer sayı olmalı', 'Value must be a number'));
    alanlar[ad] = t === 'sayi' ? Number(d) : t === 'ac' ? /^(1|true|açık|acik|on|evet|yes)$/i.test(d) || d === '' : t === 'liste' ? d.split(',').map((x) => x.trim()).filter(Boolean) : d;
    $('kAlanAd').value = ''; $('kAlanDeger').value = ''; alanCiz(); };
  if ($('kKaydet')) $('kKaydet').onclick = async () => {
    if (!Object.keys(alanlar).length) return bildir(L('Önce alan ekle', 'Add a field first'));
    const id = $('kBelgeId').value.trim();
    const r = id ? await fetch(API + `/api/db/${p.isim}/${konsol.k}/${encodeURIComponent(id)}`, { method: 'PATCH', headers: h, body: JSON.stringify(alanlar) })
                 : await fetch(API + `/api/db/${p.isim}/${konsol.k}`, { method: 'POST', headers: h, body: JSON.stringify(alanlar) });
    const j = await r.json().catch(() => ({})); bildir(r.ok ? L('Kaydedildi', 'Saved') : L('Olmadı: ', 'Failed: ') + j.hata);
    if (r.ok) { konsol.b = j.id || id; konsolCiz(); } };
}

async function odaAc(h, yeni = false) {
  if (odaAcik) return; odaAcik = true; secili = h; odaSekme = 'genel'; ziyaretciGozu = false; const oda = $('oda');
  const donus = temaDonus?.isim === h.p.isim ? temaDonus : null; temaDonus = null;
  if (donus) { odaSekme = donus.sekme || 'genel'; ziyaretciGozu = !!donus.gozu; }
  oda.classList.add('hazir'); history.pushState?.({ oda: h.p.isim }, '');
  await motor.dal(h, 1100, (e) => {   // the hexagon starts to open in the last third of the dive
    const k = motor.konum(h), ac = Math.max(0, (e - 0.62) / 0.38), tam = Math.hypot(innerWidth, innerHeight);
    oda.style.visibility = ac > 0 ? 'visible' : 'hidden'; oda.style.clipPath = hexClip(k.x, k.y, k.r * 0.82 + (tam - k.r * 0.82) * cikis(ac)); oda.style.opacity = Math.min(1, ac * 3);
  });
  oda.style.visibility = 'visible'; oda.style.clipPath = 'none'; oda.style.opacity = 1;
  if (odaAcik && secili === h) motor.uyut?.(true);   // the room covers the hive: the map stops drawing until the room closes
  await odaCiz(yeni);
  if (donus?.kaydir) for (const ms of [0, 400, 1200]) setTimeout(() => { const o = $('odaIc'); if (o && o.scrollTop < donus.kaydir) o.scrollTop = donus.kaydir; }, ms);   // content may load late
}
async function odaKapat(geriTusu) {
  if (!odaAcik) return; const h = secili, oda = $('oda'); cancelAnimationFrame(odaRaf); motor.uyut?.(false); ariCamKapat(true); onayKapat(false, true);
  const bas = performance.now(), tam = Math.hypot(innerWidth, innerHeight);
  await new Promise((ok) => { const f = (z) => { const v = Math.min(1, (z - bas) / 450), k = motor.konum(h); oda.style.clipPath = hexClip(k.x, k.y, k.r * 0.82 + (tam - k.r * 0.82) * (1 - eio(v))); if (v < 1) requestAnimationFrame(f); else ok(); }; requestAnimationFrame(f); });
  oda.style.visibility = 'hidden'; $('odaIc').innerHTML = ''; $('odaUcus').innerHTML = ''; document.querySelector('.a-perde')?.remove(); odaArilar = []; odaAcik = false; secili = null;
  await motor.cik(1000);
  if (!geriTusu) try { history.back(); } catch {}
}
addEventListener('popstate', () => {
  if (onayGeriYut) { onayGeriYut = false; return; }   // our own step back after a question was answered
  if (onayPencere) return onayKapat(false, true);     // the back button answers a question with "no"
  if (ariGeriYut) { ariGeriYut = false; return; }   // our own step back after the glass window was closed with ×
  if (ariCam) return ariCamKapat(true);              // the phone's back button closes the bee window first
  if (odaAcik && ziyaretciGozu) { ziyaretciGozu = false; gozOnizleme = null; return odaCiz(false); }   // the back button returns from the visitor view to the panel
  if (odaAcik) odaKapat(true);
});   // the phone's back button closes the room first
try { if (!window.HIVE_TEMA?.secim) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => location.reload()); } catch {}   // with no choice the device theme is followed

// ---- day/night button: on press a sunset or sunrise curtain comes down, the page opens with the new theme, the curtain lifts
(() => {
  $('dilDug')?.addEventListener('click', dilDegistir);
  const dug = $('temaDug'), perde = $('perde'); if (!dug || !perde) return;
  const GUNES = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.2" fill="#F59E0B" stroke="#D97706"/><path d="M12 2v2.4M12 19.6V22M2 12h2.4M19.6 12H22M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M4.9 19.1l1.7-1.7M17.4 6.6l1.7-1.7" stroke="#D97706"/></svg>';
  const AY = '<svg viewBox="0 0 24 24"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a7 7 0 1 0 10.5 10.5z" fill="#FCD34D" stroke="#F59E0B" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  const gece = !!window.HIVE_TEMA?.gece;
  dug.innerHTML = gece ? GUNES : AY;                       // icon of the theme the press will switch to
  dug.title = gece ? L('Gündüze geç', 'Switch to day') : L('Geceye geç', 'Switch to night');
  const adresle = (t, gecis) => { const u = new URL(location.href); u.searchParams.set('tema', t); if (odaAcik && secili) u.hash = 'n=' + secili.p.isim; if (gecis) u.searchParams.set('gecis', '1'); else u.searchParams.delete('gecis'); return u.toString(); };
  // if opened through the switch, the curtain lifts
  if (window.HIVE_TEMA?.gecis) { perde.className = gece ? 'batim' : 'dogum'; perde.style.opacity = 1; requestAnimationFrame(() => perde.classList.add('cik')); try { history.replaceState(history.state, '', adresle(gece ? 'gece' : 'gunduz', false)); } catch {} }
  dug.onclick = () => {
    const yeni = gece ? 'gunduz' : 'gece';
    try { localStorage.setItem('hive_tema', yeni); } catch {}
    if (CERCEVE) window.parent.postMessage({ tur: 'hl-depo', islem: 'yaz', anahtar: 'tema', deger: yeni }, '*');
    if (odaAcik && secili) try { window.name = 'hive-geri:' + JSON.stringify({ isim: secili.p.isim, sekme: odaSekme, gozu: ziyaretciGozu, kaydir: $('odaIc')?.scrollTop || 0, ot: OT(secili.p.isim) ? [secili.p.isim, OT(secili.p.isim)] : null }); } catch {}
    perde.className = (yeni === 'gece' ? 'batim' : 'dogum') + ' gir';
    setTimeout(() => location.replace(adresle(yeni, true)), 760);
  };
  // inside a frame the choice is kept in the bridge: if the address does not carry it and it differs, open once with that theme
  if (CERCEVE && !new URLSearchParams(location.search).get('tema')) {
    const al = (e) => { const v = e.data; if (e.source !== window.parent || v?.tur !== 'hl-depo' || v.islem !== 'hepsi') return; removeEventListener('message', al);
      const t = v.veri?.tema; if ((t === 'gece' || t === 'gunduz') && (t === 'gece') !== gece) location.replace(adresle(t, false)); };
    addEventListener('message', al); window.parent.postMessage({ tur: 'hl-depo', islem: 'hepsi' }, '*'); setTimeout(() => removeEventListener('message', al), 4000);
  }
})();

async function panoyaYaz(metin) {
  try { await navigator.clipboard.writeText(metin); return true; } catch {}
  try { const a = document.createElement('textarea'); a.value = metin; a.setAttribute('readonly', ''); a.style.cssText = 'position:fixed;top:-1000px;opacity:0'; document.body.appendChild(a); a.select(); const ok = document.execCommand('copy'); a.remove(); return ok; } catch { return false; }
}
const gorunumAnahtari = (k) => k === 'tanitim' || k.startsWith('vitrin.') || k.startsWith('satis.');
// Upload fee (on since 1 December 2026): the panel asks the server first; when the server has no fee set it never asks.
const SITE_UCRETI_ACIK = true;
// Hive's upload fee (one payment per name; linking a site on your own server stays free). true = uploading may go on.
async function siteUcretiHazir(p) {
  const d = await api('/api/site-ucreti/' + p.isim).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  if (!d.gerekli) return true;
  const fiyat = (d.usd ? d.usd + ' USD ≈ ' : '') + sayiYaz(d.tutar / 1e5) + ' NIM';
  if (!(await onayIste(L('Siteyi Hive’a yüklemek: ', 'Uploading to Hive: ') + fiyat,
    L('Bu isim için tek ödeme, bir daha ödenmez. Kendi sunucundaki siteyi bağlamak ücretsiz.', 'One payment for this name, never again. Linking a site on your own server is free.'), L('Öde', 'Pay')))) return false;
  const c = await cuzdan(); if (!c?.sendBasicTransactionWithData) { bildir(L('Cüzdan yok: Nimiq Pay ya da Heylogram Wallet ile aç', 'No wallet: open in Nimiq Pay or with Heylogram Wallet')); return false; }
  const r = await api('/api/site-ucreti/' + p.isim, { method: 'POST' }); if (await yetkiYok(r)) return false;
  const k = await r.json().catch(() => ({}));
  if (!k.gerekli) return true;
  if (!k.memo || !k.adres || !k.tutar) { bildir(L('Ödeme isteği açılamadı, biraz sonra dene', 'Could not open the payment request, try again soon')); return false; }
  try {
    const s = await c.sendBasicTransactionWithData({ recipient: k.adres, value: k.tutar, fee: 0, data: k.memo });   // the memo ties the payment to this name
    if (s?.error) throw new Error(s.error.message || 'reddedildi');
  } catch (e) {
    const m = String(e?.message || e);
    bildir(/exceeds balance|insufficient|not enough/i.test(m) ? L('Bakiyen yetmiyor; para gitmedi.', 'Your balance is not enough; no money moved.')
      : /cancel|denied|reject|reddedildi|closed/i.test(m) ? L('Vazgeçildi; para gitmedi.', 'Cancelled; no money moved.') : L('Gönderilmedi, para gitmedi.', 'Not sent, no money moved.'));
    return false;
  }
  bildir(L('Ödeme gönderildi, zincirde görülmesi bekleniyor…', 'Payment sent, waiting to see it on chain…'));
  for (let i = 0; i < 40; i++) {
    await new Promise((ok) => setTimeout(ok, 3000));
    const x = await api('/api/site-ucreti/' + p.isim).then((y) => (y.ok ? y.json() : {})).catch(() => ({}));
    if (x.gerekli === false) return true;
  }
  bildir(L('Ödeme henüz görünmedi; birkaç dakika sonra yeniden yükle, ikinci kez ödeme isteği gelmez.', 'Payment not seen yet; upload again in a few minutes, you will not be asked to pay twice.'));
  return false;
}
async function islem(ne, el) {
  const p = secili.p;
  if (ne === 'giris') return girisYap(p, el);
  if (ne === 'sekme') { satOku(); odaSekme = el.dataset.sekme; return odaCiz(false); }
  if (ne === 'satAl') return satinAl(el, p);
  if (ne.startsWith('sat') && ne !== 'sat') return satIslem(ne, el, p);
  if (ne === 'tema') return $('temaDug')?.click();
  if (ne === 'dil') return dilDegistir();
  if (ne === 'ziyaretciGozu') { gozOnizleme = $('gd') ? gorunumBagla.secim : null; ziyaretciGozu = true; history.pushState?.({ oda: p.isim, gozu: 1 }, ''); return odaCiz(false); }
  if (ne === 'sahipGozu') { if (history.state?.gozu) return history.back(); ziyaretciGozu = false; gozOnizleme = null; return odaCiz(false); }
  if (ne === 'paylas' || ne === 'linkGonder') {
    const url = petekLink(p.isim);
    try { if (navigator.share) return await navigator.share({ title: p.isim + '.nim', url }); } catch { return; }
    ne = 'linkKopya';
  }
  if (ne === 'linkKopya') { bildir(await panoyaYaz(petekLink(p.isim)) ? L('Bağlantı kopyalandı', 'Link copied') : petekLink(p.isim)); return; }
  if (ne === 'kasaGorunur' || ne === 'vitrinKaydet') {
    const v = odaDurum.v, s = ne === 'kasaGorunur'
      ? { kartlar: v.kartlar.includes('kasa') ? v.kartlar.filter((k) => k !== 'kasa') : [...v.kartlar, 'kasa'], vurgu: v.vurgu, tanitim: v.tanitim }
      : gorunumBagla.secim;
    try {
      const j = await ayarBirlestir(p, { 'vitrin.kartlar': s.kartlar.join(',') || 'yok', 'vitrin.vurgu': s.vurgu, tanitim: s.tanitim, 'profil.ad': s.ad ?? v.ad ?? '', 'vitrin.kapak': s.kapak || v.kapak || 'canli',
        'vitrin.arilar': (s.isimler ?? v.isimler) ? 'acik' : 'gizli' });
      bildir(ne === 'kasaGorunur' ? (s.kartlar.includes('kasa') ? L('Kasan artık vitrinde görünüyor', 'Your vault now shows on your page') : L('Kasan artık yalnız sana görünür', 'Your vault is now visible only to you')) : L('Görünümün kaydedildi, sürüm #', 'Your page is saved, version #') + j.surum);
    } catch (e) { bildir(e.message); }
    return odaCiz(false);
  }
  if (ne === 'odaKapat') { if (ziyaretciGozu) return islem('sahipGozu'); return odaKapat(); }
  if (ne === 'cikis') { otYaz(p.isim, ''); bildir(L('Çıkış yapıldı', 'Signed out')); return odaCiz(false); }
  if (ne === 'ekle') { const k = $('yAn').value.trim(), t = $('yTu').value, v = $('yDe').value.trim();
    if (!/^[a-zA-Z0-9_.-]{1,40}$/.test(k)) return bildir(L('Anahtar: harf, rakam, _ . -', 'Key: letters, digits, _ . -'));
    if (t === 'sayi' && !Number.isFinite(Number(v))) return bildir(L('Değer sayı olmalı', 'Value must be a number'));
    odaCiz.satirEkle(k, t === 'ac' ? /^(1|true|açık|acik|on|evet|yes)$/i.test(v) || v === '' : t === 'sayi' ? Number(v) : v, t); $('yAn').value = ''; $('yDe').value = ''; return; }
  if (ne === 'kopyala') { bildir(await panoyaYaz(p.adres) ? L('Adres kopyalandı', 'Address copied') : p.adres); return; }
  const yetkiYok = async (r) => { if (r.status === 401) { otYaz(p.isim, ''); bildir(L('Oturum bitti, yeniden gir', 'Session ended, sign in again')); odaCiz(false); return true; } return false; };
  if (ne === 'bahsis') { const k = $('bahsisKutu'); if (k) k.hidden = !k.hidden; return; }
  // the amount: − / + by one (not below 0.1), or a quick pick; typing is free (any amount, in our own design)
  if (ne === 'bahsisAyar') {
    const i = $('bahsisNim'); if (!i) return;
    const v = el?.dataset?.nim ? Number(el.dataset.nim) : Math.max(0.1, Math.round(((bahsisTutar(i.value) || 0) + Number(el?.dataset?.y || 0)) * 1e5) / 1e5);
    i.value = String(v).replace('.', dil === 'tr' ? ',' : '.'); i.dispatchEvent(new Event('input')); return;
  }
  if (ne === 'bahsisGonder') {
    // Tip: from the visitor's own wallet to the name owner's address, note "bahsis". Hive holds nothing.
    // The answer is written inside the tip box, in plain words (Pay's raw English error sat on top of Pay's own notice).
    const not = (yazi) => { const k = $('bahsisKutu'); if (!k) return bildir(yazi); let n = k.querySelector('.bahsis-not'); if (!n) { n = document.createElement('div'); n.className = 'bahsis-not'; n.setAttribute('role', 'status'); k.appendChild(n); } n.textContent = yazi; };
    const nim = bahsisTutar($('bahsisNim')?.value);
    if (!nim) return not(L('Geçerli bir tutar yaz (ör. 2 ya da 0,5).', 'Type a valid amount (e.g. 2 or 0.5).'));
    const c = await cuzdan(); if (!c?.sendBasicTransactionWithData) return bildir(L('Cüzdan yok: Nimiq Pay ya da Heylogram Wallet ile aç', 'No wallet: open in Nimiq Pay or with Heylogram Wallet'));
    // Enough NIM? Nimiq Pay keeps two accounts (read from its source, 10.11.2026): the top-up address, where money sent to a name
    // arrives, and the spending vault (an HTLC) it pays from. Top-up money moves into the vault only once it reaches the
    // "Auto-deposit threshold" (5 NIM by default). So spendable = the vault; the rest is waiting. Too little -> say it here, do not open Pay.
    let harcanir = null, bekleyen = 0;
    try {
      const h = await c.listAccounts?.(), adresler = (Array.isArray(h) ? h : []).map((x) => (typeof x === 'string' ? x : x?.address)).filter(Boolean), P = 'https://api.heylogram.com/pigeon/api/';
      const bilgi = await Promise.all(adresler.map(async (a) => {
        const [b, t] = await Promise.all([fetch(P + 'balance/' + encodeURIComponent(a)).then((r) => r.json()).catch(() => null), fetch(P + 'address/' + encodeURIComponent(a)).then((r) => r.json()).catch(() => null)]);
        return { deger: Number.isFinite(b?.value) ? b.value / 1e5 : null, kasa: t?.type === 'htlc' };
      }));
      if (bilgi.length && bilgi.every((x) => x.deger != null)) {
        const kasa = bilgi.filter((x) => x.kasa), duz = bilgi.filter((x) => !x.kasa), top = (l) => l.reduce((t, x) => t + x.deger, 0);
        if (kasa.length) { harcanir = top(kasa); bekleyen = top(duz); } else harcanir = top(duz);
      }
    } catch {}
    if (harcanir != null && harcanir < nim) return not(harcanir + bekleyen >= nim
      ? L(`Pay'de şu an harcanabilir ${sayiYaz(harcanir)} NIM. ${sayiYaz(bekleyen)} NIM yatırma adresinde bekliyor: Nimiq Pay gelen parayı "Auto-deposit threshold" tutarına (varsayılan 5 NIM) ulaşınca harcama kasasına aktarır. Hemen kullanmak için Pay → Settings → Auto-deposit threshold → 0.`,
        `Spendable in Pay right now: ${sayiYaz(harcanir)} NIM. ${sayiYaz(bekleyen)} NIM is waiting on your top-up address: Nimiq Pay moves incoming money to the spending vault once it reaches the "Auto-deposit threshold" (5 NIM by default). To use it now: Pay → Settings → Auto-deposit threshold → 0.`)
      : L(`Cüzdanında ${nim} NIM yok (toplam ${sayiYaz(harcanir + bekleyen)} NIM). Daha küçük bir tutar seç.`, `Your wallet does not have ${nim} NIM (total ${sayiYaz(harcanir + bekleyen)} NIM). Pick a smaller amount.`));
    try {
      const r = await c.sendBasicTransactionWithData({ recipient: p.adres, value: Math.round(nim * 1e5), fee: 0, data: 'Tip ' + p.isim + '.nim' });   // English note: the owner may read it anywhere
      if (r?.error) throw new Error(r.error.message || 'reddedildi');
      bildir(L('Teşekkürler! Bahşiş gönderildi: ', 'Thank you! Tip sent: ') + nim + ' NIM'); $('bahsisKutu').hidden = true;
    } catch (e) {
      const m = String(e?.message || e);
      not(/exceeds balance|insufficient|not enough/i.test(m) ? L('Bakiyen bu tutara yetmiyor; daha küçük bir tutar seç.', 'Your balance is not enough for this amount; pick a smaller one.')
        : /cancel|denied|reject|reddedildi|closed/i.test(m) ? L('Vazgeçildi; para gitmedi.', 'Cancelled; no money moved.')
        : L('Gönderilmedi, para gitmedi. Biraz sonra tekrar dene.', 'Not sent, no money moved. Try again in a moment.'));
    }
    return;
  }
  if (ne === 'odemeOlustur') {
    const tutar = Number(String($('odemeTutar')?.value || '').replace(',', '.'));
    if (!(tutar > 0)) { $('odemeTutar')?.focus(); return bildir(L('Tutar yaz', 'Enter an amount')); }
    const r = await api('/api/kasa/' + p.isim, { method: 'POST', body: JSON.stringify({ tutar, not: $('odemeNot')?.value || '' }) }); if (await yetkiYok(r)) return;
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return bildir({ tutar_gecersiz: L('Tutar geçersiz', 'Invalid amount'), cok_acik_satis: L('Çok fazla açık satış; bazılarını iptal et', 'Too many open sales; cancel some'), zincir_okunamadi: L('Zincire ulaşılamadı, tekrar dene', 'Could not reach the chain, try again') }[j.hata] || L('Olmadı: ', 'Failed: ') + (j.hata || r.status));
    odemeAktif = { isim: p.isim, s: j }; odemeCiz(p, j); return odemeListeYaz(p);
  }
  if (ne === 'odemeIptal') {
    const s = odemeAktif?.s; if (!s) return;
    await api(`/api/kasa/${p.isim}/${s.id}`, { method: 'DELETE' }).catch(() => null);
    odemeAktif = null; clearInterval(odemeZaman); return odaCiz(false);
  }
  if (ne === 'kartYazdir') {
    // printable "pay me by name" sheet: only this sheet is printed (body.yazdir in index.html)
    const p = secili.p, q = qrcode(0, 'M'); q.addData('nimiq:' + p.adres.replace(/\s/g, '')); q.make();
    const k = document.createElement('div'); k.id = 'yaziKart';
    k.innerHTML = `<div class="yk-kagit"><div class="yk-idn">${idSvg.get(p.adres) || ''}</div>
      <div class="yk-ad">${esc(p.isim)}<em>.nim</em></div><div class="yk-alt">${L('Bana isimle öde', 'Pay me by name')}</div>
      <div class="yk-qr">${q.createSvgTag({ cellSize: 6, margin: 2, scalable: true })}</div>
      <div class="yk-not">${L('Nimiq Pay ile okut, tutarı yaz, onayla.', 'Scan with Nimiq Pay, type the amount, approve.')}</div>
      <div class="yk-adres">${esc(p.adres)}</div><div class="yk-site">hive.heylogram.com</div></div>
      <div class="yk-dug"><button class="a-btn ana" id="ykYaz">${L('Yazdır', 'Print')}</button><button class="a-btn ikinci" id="ykKapa">${L('Kapat', 'Close')}</button></div>`;
    document.body.append(k); document.body.classList.add('yazdir');
    const kapa = () => { k.remove(); document.body.classList.remove('yazdir'); };
    $('ykKapa').onclick = kapa; $('ykYaz').onclick = () => { try { window.print(); } catch {} };
    return;
  }
  if (ne === 'odemeYeni') { odemeAktif = null; clearInterval(odemeZaman); await odaCiz(false); $('odemeTutar')?.focus(); return; }
  if (ne === 'alanEkle') {
    const alan = ($('alanGir')?.value || '').trim(); if (!alan) return;
    const r = await api('/api/alan/' + p.isim, { method: 'POST', body: JSON.stringify({ alan }) }); if (await yetkiYok(r)) return;
    const j = await r.json().catch(() => ({}));
    const HATA = { alan_adi_gecersiz: L('Alan adı geçersiz', 'Invalid domain'), bu_alan_adi_baglanamaz: L('Bu alan adı bağlanamaz', 'This domain cannot be connected'), baska_isme_bagli: L('Bu alan adı başka bir isme bağlı', 'This domain belongs to another name'), en_cok_3_alan_adi: L('Bir isme en çok 3 alan adı', 'At most 3 domains per name'), bir_saat_sonra_yeniden_dene: L('Bir saat sonra yeniden dene', 'Try again in an hour') };
    bildir(r.ok ? L('Eklendi. Aşağıdaki DNS kayıtlarını gir; Hive dakikada bir kontrol eder.', 'Added. Enter the DNS records below; Hive checks every minute.') : (HATA[j.hata] || L('Olmadı: ', 'Failed: ') + (j.hata || r.status)));
    if (r.ok) $('alanGir').value = '';
    return alanlariYaz(p);
  }
  if (ne === 'alanSil') {
    const alan = el?.dataset?.alan; if (!alan || !(await onayIste(alan + L(' kaldırılsın mı?', ' — remove this domain?'), L('Alan adı bu peteğin sitesini açmayı bırakır; adın kendisi sende kalır.', 'The domain stops opening this cell\'s site; the domain itself stays yours.'), L('Kaldır', 'Remove')))) return;
    const r = await api('/api/alan/' + p.isim + '/' + encodeURIComponent(alan), { method: 'DELETE' }); if (await yetkiYok(r)) return;
    bildir(L('Kaldırılıyor; bir dakika içinde biter.', 'Removing; done within a minute.')); return alanlariYaz(p);
  }
  if (ne === 'zip') {
    const f = secilenZip?.isim === p.isim ? secilenZip.dosya : null; if (!f) return bildir(L('Önce .zip dosyasını seç', 'Choose a .zip file first'));
    if (zipYukleniyor) return;
    zipYukleniyor = true;
    const hazir = SITE_UCRETI_ACIK ? await siteUcretiHazir(p).catch(() => false) : true;
    if (!hazir) { zipYukleniyor = false; return; }
    // fetch gives no upload progress; XMLHttpRequest is used to show a percentage
    const cubuk = (oran, yazi) => { const el = $('zipIlerleme'); if (!el) return; el.hidden = false; el.querySelector('i').style.width = Math.round(oran * 100) + '%'; el.querySelector('span').textContent = yazi; };
    cubuk(0, L('Yükleniyor… %0', 'Uploading… 0%'));
    const sonuc = await new Promise((ok) => {
      const x = new XMLHttpRequest();
      x.open('PUT', API + '/api/yukle/' + p.isim); x.setRequestHeader('x-hive-oturum', OT(p.isim));
      x.upload.onprogress = (e) => { if (e.lengthComputable) cubuk(e.loaded / e.total, L('Yükleniyor… %', 'Uploading… ') + Math.round(e.loaded / e.total * 100) + (dil === 'en' ? '%' : '')); };
      x.upload.onload = () => cubuk(1, L('Yüklendi, açılıyor…', 'Uploaded, unpacking…'));
      x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch {} ok({ status: x.status, ok: x.status >= 200 && x.status < 300, j }); };
      x.onerror = () => ok({ status: 0, ok: false, j: { hata: L('bağlantı koptu', 'connection lost') } });
      x.onabort = x.ontimeout = () => ok({ status: 0, ok: false, j: { hata: L('yükleme durdu', 'upload stopped') } });
      x.timeout = 10 * 60 * 1000;
      x.send(f);
    });
    zipYukleniyor = false;
    if (sonuc.status === 401) { otYaz(p.isim, ''); bildir(L('Oturum bitti, yeniden gir', 'Session ended, sign in again')); return odaCiz(false); }
    if (sonuc.ok) secilenZip = null;
    bildir(sonuc.ok ? p.isim + L('.nim yayında: petek bal ile doluyor', '.nim is live: the cell fills with honey') : L('Olmadı: ', 'Failed: ') + (sonuc.j.hata || sonuc.status));
    if (!sonuc.ok) { cubuk(0, L('Olmadı: ', 'Failed: ') + (sonuc.j.hata || sonuc.status)); return; }
    await yukle(); return odaCiz(false);
  }
  if (ne === 'deploy') {
    const r = await api('/api/deploy/' + p.isim, { method: 'POST', body: JSON.stringify({ repo: $('repo').value.trim(), api: $('api').value.trim() || undefined }) });
    if (await yetkiYok(r)) return; if (!r.ok) { bildir(L('Başlamadı: ', 'Not started: ') + ((await r.json()).hata || r.status)); return; }
    bildir(L('Derleme başladı', 'Build started')); const isim = p.isim;
    const iz = setInterval(async () => {
      const d = await fetch(API + '/api/deploy/' + isim).then((x) => x.json());
      const el = $('dgun'); if (el && secili?.p.isim === isim) { el.innerHTML = d.gunluk.slice(-14).map(esc).join('<br>'); el.scrollTop = 1e6; }
      if (d.durum === 'yayinda' || d.durum === 'hata') { clearInterval(iz); bildir(d.durum === 'yayinda' ? isim + L('.nim yayında', '.nim is live') : L('Derleme hatası', 'Build error')); await yukle(); if (odaAcik && secili?.p.isim === isim) odaCiz(false); }
    }, 1200);
    return;
  }
  if (ne === 'kanit') {
    const url = $('disUrl').value.trim().replace(/\/+$/, ''); if (!/^https?:\/\//.test(url)) return bildir(L('Önce sitenin adresini yaz', 'Enter your site address first'));
    // Only a public https address can ever be linked (server: otoBagla / bagla): say so before signing, a counter on localhost never links
    if (!herkeseAcikHttps(url)) {
      $('kanit').innerHTML = `<div class="not">${L('<b>Bu adres bağlanamaz.</b> Siten herkese açık bir https adreste olmalı (ör. https://siten.com). Kendi bilgisayarındaki adres (localhost) olmaz: önce siteni yayınla, sonra o adresi yaz.', '<b>This address can\'t be linked.</b> Your site must be on a public https address (e.g. https://yoursite.com). An address on your own computer (localhost) won\'t work: publish your site first, then enter that address.')}</div>`;
      return bildir(L('Adres herkese açık https olmalı', 'Use a public https address'));
    }
    try {
      const mesaj = `Hive sitesi: ${p.isim}.nim = ${url}`, s = await imzala(mesaj, p.ornek); sonKanit[p.isim] = url;
      // One line = bee counter + signature (same format as kanitSatiri on the server). The line goes to the clipboard; if the clipboard is blocked (frame) it stays selected in the box.
      const satir = `<script src="${API || location.origin}/ari.js" data-isim="${p.isim}" data-imza="${s.publicKey}.${s.signature}" defer></script>`;
      $('kanit').innerHTML = `<div class="not">${L('Satır kopyalandı. Sitenin sayfasında <b>&lt;/body&gt;</b> etiketinden hemen önce yapıştır, siteyi yayınla, sonra 2 · Siteyi bağla.', 'Line copied. Paste it right before <b>&lt;/body&gt;</b> in your site page, publish, then press 2 · Link.')}</div>
        <textarea class="giris-kutu kanitMetin" id="kanitMetin" readonly rows="3" spellcheck="false">${esc(satir)}</textarea>
        <div class="dug ikinci" id="kanitKopya">${L('Satırı yeniden kopyala', 'Copy the line again')}</div>`;
      const kutu = $('kanitMetin'); kutu.onclick = () => kutu.select();
      const kopyala = async () => { if (await panoyaYaz(satir)) return bildir(L('Kopyalandı', 'Copied')); kutu.focus(); kutu.select(); bildir(L('Satır seçildi: Ctrl+C ile kopyala', 'Line selected: press Ctrl+C to copy')); };
      $('kanitKopya').onclick = kopyala; kopyala();
    } catch (e) { bildir(e.message); }
    return;
  }
  if (ne === 'sayacSifirla') {   // visits and signed-in bees go to zero; sub-name holders stay (they belong to the name)
    if (!(await onayIste(L('Sayaçlar sıfırlansın mı?', 'Reset the counters?'), L('Ziyaret sayıları ve imzayla gelen arılar silinir; alt isim sahipleri arı olarak kalır. Geri alınamaz.', 'Visit counts and the bees who signed in are deleted; sub-name holders stay as bees. This cannot be undone.'), L('Sıfırla', 'Reset')))) return;
    const r = await api('/api/sayac/' + p.isim, { method: 'DELETE' }); if (await yetkiYok(r)) return; const j = await r.json().catch(() => ({}));
    bildir(r.ok ? L('Sayaçlar sıfırlandı', 'Counters reset') : L('Olmadı: ', 'Failed: ') + (j.hata || r.status));
    if (r.ok) { await yukle(); odaCiz(false); } return;
  }
  if (ne === 'siteKaldir') {   // the cell's site leaves Hive; the name stays
    if (!(await onayIste(L('Site Hive\'dan kaldırılsın mı?', 'Remove the site from Hive?'), L('İsmin sende kalır, peteğin boş görünür. Yüklenen dosyalar, ziyaret sayıları ve imzayla gelen arılar silinir; kendi sunucundaki siteye dokunulmaz.', 'The name stays yours and your cell shows empty. Uploaded files, visit counts and the bees who signed in are deleted; a site on your own server is not touched.'), L('Siteyi kaldır', 'Remove site')))) return;
    const r = await api('/api/site/' + p.isim, { method: 'DELETE' }); if (await yetkiYok(r)) return; const j = await r.json().catch(() => ({}));
    bildir(r.ok ? L('Site kaldırıldı; peteğin boş görünüyor', 'Site removed; your cell shows empty') : L('Olmadı: ', 'Failed: ') + (j.hata || r.status));
    if (r.ok) { await yukle(); odaCiz(false); } return;
  }
  if (ne === 'bagla') {
    const r = await api('/api/bagla/' + p.isim, { method: 'POST', body: JSON.stringify({ url: $('disUrl').value.trim() }) }); if (await yetkiYok(r)) return; const j = await r.json();
    bildir(r.ok ? L('Bağlandı: petek senin sitene açılıyor', 'Linked: the cell now opens your site') : j.hata === 'kanit_yok' ? L('Satır sitende bulunamadı; yayınladın mı?', 'The line was not found on your site; did you publish it?') : j.hata === 'adres_herkese_acik_https_olmali' ? L('Adres https ile başlayan, herkese açık bir site olmalı', 'Use a public https address') : j.hata === 'kanit_gecersiz' ? L('Kanıt bu ismin sahibine ait değil', 'The proof is not from this name\'s owner') : L('Olmadı: ', 'Failed: ') + j.hata);
    if (r.ok) { await yukle(); odaCiz(false); } return;
  }
  if (ne === 'ayar') {
    const ayar = {};
    for (const d of document.querySelectorAll('#kv .kvS')) { const k = d.dataset.k, t = d.dataset.t;
      if (t === 'ac') ayar[k] = !d.querySelector('.anahtar').classList.contains('kapali');
      else { const v = d.querySelector('input').value; if (t === 'sayi') { if (!Number.isFinite(Number(v))) return bildir(k + L(': sayı olmalı', ': must be a number')); ayar[k] = Number(v); } else ayar[k] = v; } }
    const simdi = await fetch(API + '/api/ayar/' + p.isim).then((x) => x.json()), surum = (simdi.surum || 0) + 1;
    for (const [k, v] of Object.entries(simdi.ayar || {})) if (gorunumAnahtari(k)) ayar[k] = v;   // Look keys not shown in the list are kept
    try {
      const mesaj = `Hive ayarı: ${p.isim}.nim #${surum}\n` + JSON.stringify(ayar), s = await imzala(mesaj, p.ornek);
      const r = await fetch(API + '/api/ayar/' + p.isim, { method: 'PUT', body: JSON.stringify({ surum, ayar, ...s }) }); const j = await r.json();
      bildir(r.ok ? L('Ayar imzalandı, sürüm #', 'Settings signed, version #') + j.surum : L('Reddedildi: ', 'Refused: ') + j.hata);
    } catch (e) { bildir(e.message); }
    return odaCiz(false);
  }
  if (ne === 'yaz') { const r = await api(`/api/depo/${p.isim}/deneme_${Date.now() % 1000}`, { method: 'PUT', body: JSON.stringify('merhaba ' + new Date().toLocaleTimeString('tr')) }); if (await yetkiYok(r)) return; bildir(r.ok ? L('Depoya yazıldı', 'Written') : L('Reddedildi: kota', 'Refused: quota')); }
  if (ne === 'sis') { const r = await api(`/api/depo/${p.isim}/buyuk`, { method: 'PUT', body: 'x'.repeat(300 * 1024) }); if (await yetkiYok(r)) return; bildir(r.status === 413 ? L('Kota korudu: 300 KB reddedildi (sınır 256 KB)', 'Quota held: 300 KB refused (limit 256 KB)') : 'HTTP ' + r.status); }
  await yukle();
}

// ---- weekly bar charts (weeks start on Monday 00:00 UTC), shared by the hive window's usage card and the owner's Bees card
const haftaBasi = (ms) => { const d = new Date(ms); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); };
const HAFTA_MS = 7 * 864e5, GR_G = 300, GR_Y = 96, r1 = (v) => Math.round(v * 10) / 10;
const haftaGun = (t) => new Date(t).toLocaleDateString(dil === 'tr' ? 'tr-TR' : 'en-US', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const haftaBasligi = (h, buHafta) => (buHafta ? L('Bu hafta', 'This week') : L(`${haftaGun(h.start)} haftası`, `Week of ${haftaGun(h.start)}`));
const haftaLejant = (kalemler) => `<div class="gr-lej">${kalemler.map(([sinif, ad]) => `<span><i class="gr-k ${sinif}"></i>${ad}</span>`).join('')}</div>`;
// One chart. yigin: the stacked series, bottom first, [[field, class], ...]; nokta: [field, class] drawn as a dot on the same scale, or null; bicim formats the labels (NIM).
// Bars are rounded at the data end and square on the baseline; only the latest week and the highest one carry their total (the rest is in the readout and the table).
function haftaGrafik(hf, yigin, nokta, ad, bicim) {
  const n = hf.length, taban = GR_Y - 15, tavan = 14, gen = GR_G / n, en = Math.min(22, gen * 0.64);
  const sayi = (h, k) => Number(h[k]) || 0, toplam = (h) => yigin.reduce((t, [k]) => t + sayi(h, k), 0);
  const tepe = Math.max(1, ...hf.map((h) => Math.max(toplam(h), nokta ? sayi(h, nokta[0]) : 0))), boy = (v) => Math.max(2, (v / tepe) * (taban - tavan));
  const deger = hf.map(toplam), etiket = new Set([n - 1, deger.indexOf(Math.max(...deger))].filter((i) => deger[i] > 0));
  const yol = (x, y, w, h, sinif) => { const r = Math.min(3.5, h, w / 2); return `<path class="${sinif}" d="M${r1(x)} ${r1(y + h)}V${r1(y + r)}Q${r1(x)} ${r1(y)} ${r1(x + r)} ${r1(y)}H${r1(x + w - r)}Q${r1(x + w)} ${r1(y)} ${r1(x + w)} ${r1(y + r)}V${r1(y + h)}Z"/>`; };
  const izler = hf.map((h, i) => {
    let c = '';
    const t = deger[i], orta = i * gen + gen / 2;
    if (t > 0) {
      const x = orta - en / 2, H = boy(t), parca = yigin.map(([k, s]) => [sayi(h, k), s]).filter(([v]) => v > 0);
      const renkli = H - 2 * (parca.length - 1);   // a 2-unit gap in the card's own colour between stacked parts
      let y = taban;
      parca.forEach(([v, s], j) => {
        const ust = j === parca.length - 1, ph = ust ? Math.max(1, y - (taban - H)) : Math.max(1, (renkli * v) / t);
        c += ust ? yol(x, y - ph, en, ph, s) : `<rect class="${s}" x="${r1(x)}" y="${r1(y - ph)}" width="${r1(en)}" height="${r1(ph)}"/>`;
        y -= ph + 2;
      });
      if (etiket.has(i)) c += `<text x="${r1(orta)}" y="${r1(taban - H - (nokta ? 6 : 4))}">${bicim ? bicim(t) : t}</text>`;
    }
    if (nokta && sayi(h, nokta[0]) > 0) c += `<circle class="${nokta[1]}" cx="${r1(orta)}" cy="${r1(taban - boy(sayi(h, nokta[0])))}" r="4.5"/>`;
    return c;
  }).join('');
  return `<svg class="gr-svg" viewBox="0 0 ${GR_G} ${GR_Y}" role="img" aria-label="${ad}"><rect class="gr-vurgu" x="${r1((n - 1) * gen)}" y="0" width="${r1(gen)}" height="${taban}"/>${izler}
    <line class="gr-eksen" x1="0" x2="${GR_G}" y1="${taban + 0.5}" y2="${taban + 0.5}"/><text class="gr-alt" x="0" y="${GR_Y - 2}">${haftaGun(hf[0].start)}</text><text class="gr-alt" x="${GR_G}" y="${GR_Y - 2}" text-anchor="end">${L('bu hafta', 'this week')}</text>
    ${hf.map((h, i) => `<rect class="gr-hit" data-i="${i}" tabindex="0" x="${r1(i * gen)}" y="0" width="${r1(gen)}" height="${GR_Y}" aria-label="${haftaGun(h.start)}"/>`).join('')}</svg>`;
}
// a week is picked by tap, hover or keyboard: the readout shows it and its column lights up; this week by default
function haftaBagla(kap, hf, oku) {
  const n = hf.length, gen = GR_G / n;
  const sec = (i) => { const o = kap.querySelector('.gr-oku'); if (o) o.textContent = oku(hf[i], i === n - 1); kap.querySelectorAll('.gr-vurgu').forEach((v) => v.setAttribute('x', r1(i * gen))); };
  kap.querySelectorAll('.gr-hit').forEach((el) => { const i = Number(el.dataset.i); for (const ad of ['pointerenter', 'click', 'focus']) el.addEventListener(ad, () => sec(i)); });
  kap.querySelectorAll('.gr-svg').forEach((svg) => svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') sec(n - 1); }));
  sec(n - 1);
}
// the same weeks as a table, newest first; a week that was not counted shows "–"
const haftaTablosu = (hf, sutunlar) => `<details class="gr-tablo"><summary>${L('Tablo olarak gör', 'Show as a table')}</summary><table><thead><tr><th>${L('Hafta', 'Week')}</th>${sutunlar.map(([, ad]) => `<th>${ad}</th>`).join('')}</tr></thead><tbody>${
  hf.slice().reverse().map((h) => `<tr><td>${haftaGun(h.start)}</td>${sutunlar.map(([k, , bicim]) => `<td>${h[k] === null || h[k] === undefined ? '–' : bicim ? bicim(h[k]) : h[k]}</td>`).join('')}</tr>`).join('')}</tbody></table></details>`;

// ---- usage card of the hive window (tap the counters): new .nim names per week with gift names apart, and payments with the distinct wallets that paid.
// Pigeon's /api/stats gives both (`weeks`). Without it (an older Pigeon, no answer) the names are counted here from the hive and there is no payments chart.
async function grafikAc() {
  const k = $('grafik'); if (!k) return;
  if (!k.hidden) { k.hidden = true; return; }
  k.hidden = false;
  k.innerHTML = `<div class="gr-bas"><b>${L('Kullanım', 'Usage')}</b><button type="button" class="gr-kapat" aria-label="${L('Kapat', 'Close')}">×</button></div><div class="gr-govde"><div class="gr-not">…</div></div>`;
  k.querySelector('.gr-kapat').onclick = () => (k.hidden = true);
  const s = await fetch('https://api.heylogram.com/pigeon/api/stats', { signal: AbortSignal.timeout(8000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const govde = k.querySelector('.gr-govde'); if (!govde || k.hidden) return;
  const gercek = (petekler || []).filter((p) => !p.ornek && p.zaman);
  const odemeli = Array.isArray(s?.weeks) && s.weeks.length > 0;   // payments and gifts come only from Pigeon
  let hf = odemeli ? s.weeks.map((h) => ({ ...h })) : [];
  if (!odemeli) {
    const son = haftaBasi(Date.now()), ilk = Math.max(gercek.length ? haftaBasi(Math.min(...gercek.map((p) => p.zaman))) : son, son - 11 * HAFTA_MS);
    for (let b = ilk; b <= son; b += HAFTA_MS) hf.push({ start: b, names: 0, gifts: 0 });
    for (const p of gercek) { const i = Math.floor((p.zaman - ilk) / HAFTA_MS); if (i >= 0 && i < hf.length) hf[i].names++; }
  }
  while (hf.length < 4) hf.unshift({ start: hf[0].start - HAFTA_MS, names: 0, gifts: 0, payments: 0, payers: 0, nim: 0 });
  hf = hf.map((h) => { const hediye = Math.min(h.gifts || 0, h.names); return { ...h, alinan: h.names - hediye, hediye }; });
  govde.innerHTML = `<div class="gr-et">${L('Haftalık yeni isim', 'New names per week')}</div>
    ${odemeli ? haftaLejant([['gr-alinan', L('satın alınan', 'bought')], ['gr-hediye', L('hediye', 'gift')]]) : ''}${haftaGrafik(hf, [['alinan', 'gr-alinan'], ['hediye', 'gr-hediye']], null, L('Haftalık yeni isim', 'New names per week'))}
    ${odemeli ? `<div class="gr-et">${L('Haftalık ödeme', 'Payments per week')}</div>${hf.some((h) => h.payments > 0)
      ? haftaLejant([['gr-odeme', L('ödeme', 'payments')], ['gr-odeyen yuvarlak', L('farklı ödeyen', 'distinct payers')]]) + haftaGrafik(hf, [['payments', 'gr-odeme']], ['payers', 'gr-odeyen'], L('Haftalık ödeme', 'Payments per week'))
      : `<div class="gr-bos">${L('Bu haftalarda görülen ödeme yok.', 'No payments seen in these weeks.')}</div>`}` : ''}
    <div class="gr-oku" aria-live="polite"></div>
    <div class="gr-say">${(s ? [[gercek.length, L('isim', 'names')], [s.paidRequests || 0, L('ödenen istek', 'paid requests')], [s.payers || 0, L('farklı ödeyen', 'distinct payers')], [sayiYaz(s.paidNim || 0), 'NIM']] : [[gercek.length, L('isim', 'names')]]).map(([x, t]) => `<div><b>${x}</b><span>${t}</span></div>`).join('')}</div>
    ${haftaTablosu(hf, odemeli ? [['names', L('İsim', 'Names')], ['gifts', L('Hediye', 'Gifts')], ['payments', L('Ödeme', 'Payments')], ['payers', L('Ödeyen', 'Payers')], ['nim', 'NIM', sayiYaz]] : [['names', L('İsim', 'Names')]])}
    <small class="gr-not">${odemeli
      ? L('Haftalar pazartesi başlar (UTC). İsimler zincirdeki kayıt zamanına göre; hediye isim, hediye koduyla ya da kasadan ücretsiz alınmış isimdir. Ödemeler, Pigeon’daki ödeme isteklerine yapılmış ve görülmüş ödemelerdir.', 'Weeks start on Monday (UTC). Names by their registration time on chain; a gift name was registered free, with a gift code or from the registry. Payments are those made to Pigeon payment requests and seen so far.')
      : L('Haftalar pazartesi başlar (UTC). İsimler zincirdeki kayıt zamanına göre. Ödeme sayıları Pigeon’un herkese açık sayacından (toplam).', 'Weeks start on Monday (UTC). Names by their registration time on chain. Payment numbers come from Pigeon’s public counter (totals).')}</small>`;
  haftaBagla(govde, hf, (h, buHafta) => {
    const parca = [`${h.names} ${L('isim', h.names === 1 ? 'name' : 'names')}${odemeli && h.gifts ? ` (${h.gifts} ${L('hediye', h.gifts === 1 ? 'gift' : 'gifts')})` : ''}`];
    if (odemeli) parca.push(`${h.payments || 0} ${L('ödeme', h.payments === 1 ? 'payment' : 'payments')}`, `${h.payers || 0} ${L('farklı ödeyen', h.payers === 1 ? 'distinct payer' : 'distinct payers')}`, `${sayiYaz(h.nim || 0)} NIM`);
    return `${haftaBasligi(h, buHafta)}: ${parca.join(' · ')}`;
  });
}

// ---- the owner's own numbers per week, in the Bees card: visits, active and new bees, sales by channel, earnings, tips and the best-selling products.
// Only the owner sees them (/api/haftalik needs the owner's session).
async function haftaDoldur(p) {
  const kap = $('aHafta'); if (!kap) return;
  const d = await api('/api/haftalik/' + p.isim).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!d?.haftalar?.length || !kap.isConnected) { kap.hidden = true; return; }
  const zBas = Number(d.ziyaretBaslangic) || Date.now(), aBas = Number(d.aktifBaslangic) || Date.now(), tipOk = d.bahsisOkundu !== false, hf = d.haftalar.map((h) => ({ ...h }));
  while (hf.length < 4) {
    const b = hf[0].start - HAFTA_MS, once = (bas) => (b + HAFTA_MS <= bas ? null : 0);
    hf.unshift({ start: b, ziyaret: once(zBas), ari: 0, aktif: once(aBas), satis: 0, siparis: 0, kasa: 0, nim: 0, nimSiparis: 0, nimKasa: 0, bahsis: tipOk ? 0 : null, bahsisNim: tipOk ? 0 : null });
  }
  const tarih = (t) => new Date(t).toLocaleDateString(dil === 'tr' ? 'tr-TR' : 'en-US', { day: 'numeric', month: 'long' });
  const satisVar = hf.some((h) => h.satis > 0), tipVar = hf.some((h) => h.bahsis > 0);
  const hucre = (baslik, icerik) => `<div><div class="gr-et">${baslik}</div>${icerik}</div>`, bos = (yazi) => `<div class="gr-bos">${yazi}</div>`;
  const kanal = haftaLejant([['gr-odeme', L('sipariş', 'orders')], ['gr-ari', L('kasa', 'till')]]);
  const enIyi = d.urunler || [], tepe = Math.max(1e-9, ...enIyi.map((u) => u.nim));
  const urunListe = enIyi.length
    ? `<div class="gr-urunler">${enIyi.map((u) => `<div class="gr-urun"><span class="ad">${esc(u.ad)}</span><span class="sayi">${u.adet} ${L('adet', 'sold')} · ${sayiYaz(u.nim)} NIM</span><span class="cubuk"><i class="gr-odeme" style="width:${Math.max(4, Math.round((u.nim / tepe) * 100))}%"></i></span></div>`).join('')}</div>`
    : bos(L('Bu haftalarda ürün satılmadı. Ürünlerini Görünüm sekmesindeki listeye ekleyebilirsin.', 'No products sold in these weeks. Add your products in the My page tab.'));
  kap.hidden = false;
  kap.innerHTML = `<div class="gr-izgara">
    ${hucre(L('Haftalık ziyaret', 'Visits per week'), haftaGrafik(hf, [['ziyaret', 'gr-alinan']], null, L('Haftalık ziyaret', 'Visits per week')))}
    ${hucre(L('Haftalık arılar', 'Bees per week'), haftaLejant([['gr-hediye', L('aktif', 'active')], ['gr-odeyen yuvarlak', L('yeni', 'new')]]) + haftaGrafik(hf, [['aktif', 'gr-hediye']], ['ari', 'gr-odeyen'], L('Haftalık aktif ve yeni arı', 'Active and new bees per week')))}
    ${hucre(L('Haftalık satış', 'Sales per week'), satisVar ? kanal + haftaGrafik(hf, [['siparis', 'gr-odeme'], ['kasa', 'gr-ari']], null, L('Haftalık satış', 'Sales per week'))
      : bos(L('Bu haftalarda satış yok. Ödenen ürün siparişleri ve kasa satışları burada görünür.', 'No sales in these weeks. Paid shop orders and till sales show here.')))}
    ${hucre(L('Haftalık kazanç (NIM)', 'Earnings per week (NIM)'), satisVar ? kanal + haftaGrafik(hf, [['nimSiparis', 'gr-odeme'], ['nimKasa', 'gr-ari']], null, L('Haftalık kazanç', 'Earnings per week'), sayiYaz)
      : bos(L('Satış olunca kazancın burada görünür.', 'Your earnings show here once you sell.')))}
    ${hucre(L('Haftalık bahşiş (NIM)', 'Tips per week (NIM)'), !tipOk ? bos(L('Bahşişler şu an zincirden okunamadı; biraz sonra yeniden aç.', 'Tips could not be read from the chain right now; open again a bit later.'))
      : tipVar ? haftaGrafik(hf, [['bahsisNim', 'gr-alinan']], null, L('Haftalık bahşiş', 'Tips per week'), sayiYaz)
      : bos(L('Bu haftalarda bahşiş gelmedi. Peteğindeki bahşiş düğmesiyle gönderilenler burada görünür.', 'No tips in these weeks. Tips sent with the tip button on your cell show here.')))}
    ${hucre(L('En çok satan ürünler', 'Best-selling products'), urunListe)}
  </div>
    <div class="gr-oku" aria-live="polite"></div>
    ${haftaTablosu(hf, [['ziyaret', L('Ziyaret', 'Visits')], ['aktif', L('Aktif arı', 'Active bees')], ['ari', L('Yeni arı', 'New bees')], ['satis', L('Satış', 'Sales')], ['nim', 'NIM', sayiYaz], ['bahsisNim', L('Bahşiş', 'Tips'), sayiYaz]])}
    <small class="gr-not">${L(`Haftalar pazartesi başlar (UTC). Ziyaret ${tarih(zBas)}, aktif arı ${tarih(aBas)} tarihinden beri haftalık tutuluyor; öncesi boş. Aktif arı: o hafta cüzdanla giren ya da oturumuyla peteğini kullanan kişi, her kişi haftada bir kez sayılır. Yeni arı: o hafta ilk kez gelen (giriş, alt isim ya da uygulamanın kullanıcısı). Satış: ödenmiş ürün siparişi (sipariş) ya da QR kasa satışı (kasa). Bahşiş: peteğindeki bahşiş düğmesiyle gelen, zincirde görülen NIM. Bu sayıları yalnız sen görüyorsun.`,
      `Weeks start on Monday (UTC). Visits are kept per week since ${tarih(zBas)} and active bees since ${tarih(aBas)}; before that they are empty. Active bee: someone who signed in with a wallet or used your cell with their session that week, each person counted once a week. New bee: someone who came for the first time that week (sign-in, sub-name or your app's user). Sale: a paid shop order (orders) or a QR till sale (till). Tips: NIM sent with the tip button on your cell, seen on chain. Only you see these numbers.`)}</small>`;
  haftaBagla(kap, hf, (h, buHafta) => {
    const sayi = (v, tr, en1, en) => `${v} ${L(tr, v === 1 ? en1 : en)}`;
    const parca = [
      h.ziyaret === null ? L('ziyaret o zaman sayılmıyordu', 'visits were not counted then') : sayi(h.ziyaret, 'ziyaret', 'visit', 'visits'),
      h.aktif === null ? L('aktif arı o zaman sayılmıyordu', 'active bees were not counted then') : sayi(h.aktif, 'aktif arı', 'active bee', 'active bees'),
      sayi(h.ari, 'yeni arı', 'new bee', 'new bees'),
      sayi(h.satis, 'satış', 'sale', 'sales') + (h.satis ? ` (${sayi(h.siparis, 'sipariş', 'order', 'orders')}, ${sayi(h.kasa, 'kasa', 'till', 'till')})` : ''),
      `${sayiYaz(h.nim)} NIM`,
      h.bahsis === null ? L('bahşiş okunamadı', 'tips not read') : `${sayi(h.bahsis, 'bahşiş', 'tip', 'tips')} (${sayiYaz(h.bahsisNim)} NIM)`,
    ];
    return `${haftaBasligi(h, buHafta)}: ${parca.join(' · ')}`;
  });
}

// ---- names for sale
// The price tag is the owner's own note on chain ("sat:<name>:<price>" to the registry; Pigeon reads it, Hive shows it). The sales text and
// "sold with its site" live in the owner's signed settings (satis.*). A tag moves no name and no money; buying opens later.
function satisTur(s) { return s.site ? L('Sitenin komplesi satılık', 'The whole site is for sale') : L('Sadece isim satılık', 'Only the name is for sale'); }
function satisGun(s) { return Math.max(1, Math.ceil((Number(s.bitis) - Date.now()) / 864e5)); }
function satisKart(p) {
  const s = p.satis; if (!s) return '';
  const gecer = s.site ? [L('İsim', 'The name'), L('Site dosyaları', 'The site files'), ...(s.veri ? [L('Hive verileri', 'Its data in Hive')] : [])] : [L('İsim', 'The name')];
  const gitmez = s.site && !s.veri ? L('Site verisini dışarıda tutuyorsa o veriler geçmez; dışarıda, sahibinde kalır.', 'Data the site keeps elsewhere does not move; it stays outside, with the owner.')
    : !s.site && p.site ? L('Site satışa dahil değil.', 'The site is not part of the sale.') : '';
  const kalan = s.ayrildi > Date.now() ? Math.max(1, Math.ceil((s.ayrildi - Date.now()) / 60e3)) : 0;
  return `<div class="a-satis"><div class="st-ust"><span class="st-etiket">${L('SATILIK', 'FOR SALE')}</span><span class="st-fiyat">${sayiYaz(s.fiyat / 1e5)}<small>NIM</small></span></div>
    <b class="st-tur">${satisTur(s)}</b>
    ${s.yazi ? `<p class="st-yazi">${esc(s.yazi)}</p>` : ''}
    <div class="st-gecer"><span>${L('Alıcıya geçer', 'Goes to the buyer')}</span>${gecer.map((g) => `<i>${g}</i>`).join('')}</div>
    ${gitmez ? `<p class="st-gitmez">${gitmez}</p>` : ''}
    ${kalan ? `<button class="a-btn st-al bekle" type="button" disabled>${L(`Ayrıldı · ${kalan} dk`, `Reserved · ${kalan} min`)}</button>`
      : p.ornek ? '' : `<button class="a-btn st-al" type="button" data-is="satAl">${L('Satın al', 'Buy')} · ${sayiYaz(s.fiyat / 1e5)} NIM</button>`}
    <small>${L(`Ödeme doğrudan sahibinin cüzdanına gider; zincirde görününce isim alıcıya geçer. Para Hive'da durmaz. Fiyat zincirde, sahibinin imzasıyla yazılı; etiket ${satisGun(s)} gün sonra kendiliğinden kalkar.`, `The payment goes straight to the owner's wallet; the name moves to the buyer when the chain shows it. Hive never holds money. The price is on chain under the owner's signature; the tag comes down by itself in ${satisGun(s)} days.`)}</small></div>`;
}

var satAkis = null, defterAdres = null;   // the owner's answers on the Sell tab, kept while they move between steps
const DEFTER_SABIT = 'NQ38 H97B FAXR KR9J M2ES UPT0 LDA4 RLUE 0YNK';   // fixed: see satDefterNotu
function satAkisAl(p) { return satAkis && satAkis.isim === p.isim ? satAkis : (satAkis = { isim: p.isim, site: null, veri: null, sunucu: null, duzenle: false, yazi: '', fiyat: '' }); }
function satHtml(d) {
  const p = d.p, s = p.satis, f = satAkisAl(p);
  const zip = !!(p.site && !p.site.dis && p.site.adres), dis = !!p.site?.dis, veriVar = (p.db?.koleksiyon || 0) > 0;
  const bas = `<h3>${L('Sat', 'Sell')} · ${esc(p.isim)}.nim<span class="sag">${L('fiyatı sen koyarsın', 'you set the price')}</span></h3>`;
  const yakinda = `<div class="not st-yakinda">${L('Fiyatın zincire kendi imzanla yazılır. Alıcı fiyatı doğrudan senin cüzdanına öder; ödeme zincirde görününce isim kendiliğinden alıcıya geçer. İstediğin an fiyatı değiştirir ya da etiketi kaldırırsın.', 'Your price is written on chain under your own signature. A buyer pays the price straight to your wallet; when the chain shows the payment the name moves to the buyer by itself. Change the price or take the tag down whenever you like.')}</div>`;
  if (s && !f.duzenle) return bas + `<div class="st-durum"><span class="st-etiket">${L('SATILIKTA', 'FOR SALE')}</span><b>${sayiYaz(s.fiyat / 1e5)} NIM</b><span>${satisTur(s)} · ${L(`${satisGun(s)} gün kaldı`, `${satisGun(s)} days left`)}</span></div>
    ${s.yazi ? `<p class="st-yazi">${esc(s.yazi)}</p>` : ''}
    <div class="not">${L('Kovanda peteğin kırmızı. Petek sayfanda ve Güvercin\'deki "Satılık isimler" bölümünde görünüyor.', 'Your cell is red in the hive. It shows on your cell page and under "Names for sale" in Pigeon.')}</div>
    <div class="iki"><div class="dug ikinci" data-is="satDuzenle">${L('Fiyatı / yazıyı değiştir', 'Change price / text')}</div><div class="dug ikinci" data-is="satKaldir">${L('Satıştan kaldır', 'Take down')}</div></div>${yakinda}`;
  const cip = [`${L('İsim', 'Name')}: ${esc(p.isim)}.nim`];
  if (zip) cip.push(L('Yüklü site (.zip)', 'Uploaded site (.zip)'), veriVar ? L('Veriler Hive\'da', 'Data in Hive') : L('Hive\'da veri yok', 'No data in Hive'));
  if (dis) cip.push(L('Site kendi sunucunda: ', 'Site on your own server: ') + esc(siteGoster(p.site.dis)));
  let h = bas + `<div class="st-adim"><b>${L('Bu petekte ne var?', 'What is in this cell?')}</b><div class="st-cip">${cip.map((c) => `<span>${c}</span>`).join('')}</div>${zip || dis ? '' : `<small>${L('Sadece isim. Sorulacak soru yok: fiyatını koy, sat.', 'Only a name. Nothing to ask: set your price and sell.')}</small>`}</div>`;
  if (zip) {
    h += `<div class="st-adim ${f.site === null ? 'soru' : 'tamam'}"><b>${L('Yüklü siten var. Bununla birlikte mi satacaksın?', 'You have an uploaded site. Sell the name together with it?')}</b>
      <small>${L('Evet dersen isim sitesiyle birlikte satılır. Hayır dersen yalnız isim satılır.', 'Yes: the name is sold with its site. No: only the name is sold.')}</small>
      ${f.site === null ? `<div class="iki"><div class="dug st-kirmizi" data-is="satSite" data-v="1">${L('Evet, sitesiyle', 'Yes, with the site')}</div><div class="dug ikinci" data-is="satSite" data-v="0">${L('Hayır, sadece isim', 'No, only the name')}</div></div>`
        : `<div class="st-secim">${f.site ? L('Evet: site olarak satılacak', 'Yes: sold as a site') : L('Hayır: sadece isim satılacak', 'No: only the name is sold')}<button type="button" data-is="satSite" data-v="">${L('değiştir', 'change')}</button></div>`}</div>`;
    if (f.site && !veriVar) h += `<div class="st-adim ${f.veri ? 'tamam' : 'soru'}"><b>${L('Veriler dışarıda', 'The data is elsewhere')}</b>
      <div class="st-uyari">${L('Bu sitenin Hive\'da verisi yok. Verisini kendi kurallarınla dışarıda tutuyorsa alıcıya site dosyaları gider, veriler gitmez; dışarıda, sende kalır.', 'This site keeps no data in Hive. If it keeps its data elsewhere under your own rules, the buyer gets the site files but not that data; it stays outside, with you.')}</div>
      ${f.veri ? `<div class="st-secim">${L('Evet: bu şekilde satılığa çıkıyor', 'Yes: listed like this')}</div>` : `<small>${L('Bu şekilde satılığa çıkarıyorsun, değil mi?', 'You are listing it like this, right?')}</small><div class="iki"><div class="dug st-kirmizi" data-is="satVeri">${L('Evet, böyle sat', 'Yes, sell like this')}</div><div class="dug ikinci" data-is="satSite" data-v="0">${L('Vazgeç, sadece isim', 'No, only the name')}</div></div>`}</div>`;
  }
  if (dis) h += `<div class="st-adim ${f.sunucu ? 'tamam' : 'soru'}"><b>${L('Siten kendi sunucunda', 'Your site is on your own server')}</b>
    <div class="st-bilgi">${L('Satılan yalnız isimdir. Sunucun ve verilerin sende kalır. İsim el değiştirdiğinde bu peteğe bağladığın imzalı satır geçersiz olur; alıcı isterse kendi sitesini bağlar.', 'Only the name is sold. Your server and your data stay with you. When the name changes hands, the signed line that links your site to this cell stops counting; the buyer may link a site of their own.')}</div>
    ${f.sunucu ? `<div class="st-secim">${L('Tamam: yalnız isim satılacak', 'OK: only the name is sold')}</div>` : `<div class="iki"><div class="dug st-kirmizi" data-is="satSunucu">${L('Anladım, devam', 'Understood, go on')}</div></div>`}</div>`;
  const hazir = zip ? f.site !== null && (!f.site || veriVar || !!f.veri) : dis ? !!f.sunucu : true;
  if (hazir) {
    const sitesiyle = zip && f.site === true;
    const gider = [[L('İsim', 'Name'), true]];
    if (zip) gider.push([L('Site dosyaları', 'Site files'), sitesiyle], [L('Hive verileri', 'Data in Hive'), sitesiyle && veriVar]);
    if (dis) gider.push([L('Site (sunucu sende kalır)', 'Site (the server stays yours)'), false]);
    h += `<div class="st-adim soru"><b>${L('Fiyat ve satış yazısı', 'Price and sales text')}</b>
      <small>${L('Alıcıya geçecek olanlar:', 'What goes to the buyer:')}</small><div class="st-cip">${gider.map(([ad, var_]) => `<span class="${var_ ? 'var' : 'yok'}">${ad}</span>`).join('')}</div>
      <label class="st-et" for="satYazi">${L('Satış yazısı', 'Sales text')} <i>${sitesiyle ? '' : L('(isteğe bağlı)', '(optional)')}</i></label>
      <textarea id="satYazi" class="giris-kutu st-alan" maxlength="400" placeholder="${sitesiyle ? L('Siteni anlat: ne işe yarıyor, kaç ziyaretçisi var, neden satıyorsun…', 'Tell about your site: what it does, how many visitors, why you sell…') : L('İsim hakkında bir cümle (boş da olur)', 'A line about the name (may stay empty)')}">${esc(f.yazi || '')}</textarea>
      <label class="st-et" for="satFiyat">${L('Fiyat', 'Price')}</label>
      <div class="st-fiyatS"><input id="satFiyat" class="giris-kutu" inputmode="numeric" autocomplete="off" maxlength="9" placeholder="500" value="${esc(f.fiyat || '')}" /><b>NIM</b></div>
      <div class="iki"><div class="dug st-kirmizi st-sat" data-is="satGonder">${s ? L('Güncelle', 'Update') : L('Sat', 'Sell')}</div>${f.duzenle ? `<div class="dug ikinci" data-is="satVazgec">${L('Vazgeç', 'Cancel')}</div>` : ''}</div>
      <div class="not">${L('İki onay istenir: önce ayarı imzalarsın (para göndermez), sonra cüzdanın deftere 1 luna ile fiyat notunu yollar.', 'Two approvals: first you sign the setting (it sends no money), then your wallet sends the price note to the registry with 1 luna.')}</div></div>`;
  }
  return h + yakinda;
}
// keep what the owner typed while the steps redraw
function satOku() { if (!satAkis) return; const y = $('satYazi'), f = $('satFiyat'); if (y) satAkis.yazi = y.value; if (f) satAkis.fiyat = f.value; }
async function satDefterNotu(not) {
  const c = await cuzdan(); if (!c?.sendBasicTransactionWithData) { bildir(L('Cüzdan yok: Nimiq Pay ya da Heylogram Wallet ile aç', 'No wallet: open in Nimiq Pay or with Heylogram Wallet')); return false; }
  // the registry address is fixed in the page: a note never goes to an address that only a server answer named
  if (!defterAdres || defterAdres.replace(/\s/g, '') !== DEFTER_SABIT.replace(/\s/g, '')) { bildir(L('Defter adresi doğrulanamadı; not gönderilmedi.', 'The registry address could not be verified; nothing was sent.')); return false; }
  try {
    const r = await c.sendBasicTransactionWithData({ recipient: DEFTER_SABIT, value: 1, fee: 0, data: not });
    if (r?.error) throw new Error(r.error.message || 'reddedildi');
    return true;
  } catch (e) {
    const m = String(e?.message || e);
    bildir(/cancel|denied|reject|reddedildi|closed/i.test(m) ? L('Vazgeçildi; hiçbir şey gönderilmedi.', 'Cancelled; nothing was sent.') : L('Gönderilemedi. Biraz sonra tekrar dene.', 'Not sent. Try again in a moment.'));
    return false;
  }
}
// the chain needs a moment: wait until the registry shows (or drops) the tag, then redraw
async function satBekle(isim, oldu) {
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 4000));
    await yukle().catch(() => {});
    const h = hucre.find((x) => x.p.isim === isim);
    if (h && oldu(h.p.satis)) return true;
  }
  return false;
}
async function satIslem(ne, el, p) {
  const f = satAkisAl(p); satOku();
  if (ne === 'satSite') { f.site = el.dataset.v === '' ? null : el.dataset.v === '1'; f.veri = null; return odaCiz(false); }
  if (ne === 'satVeri') { f.veri = true; return odaCiz(false); }
  if (ne === 'satSunucu') { f.sunucu = true; return odaCiz(false); }
  if (ne === 'satVazgec') { f.duzenle = false; return odaCiz(false); }
  if (ne === 'satDuzenle') {
    const s = p.satis; Object.assign(f, { duzenle: true, site: p.site && !p.site.dis ? !!s?.site : null, veri: s?.site ? true : null, sunucu: p.site?.dis ? true : null, yazi: s?.yazi || '', fiyat: s ? String(Math.round(s.fiyat / 1e5)) : '' });
    return odaCiz(false);
  }
  if (ne === 'satKaldir') {
    if (el.classList.contains('bekle')) return; el.classList.add('bekle');
    try {
      if (p.ornek) await ayarBirlestir(p, { 'satis.acik': false });
      else if (!(await satDefterNotu('satma:' + p.isim))) return odaCiz(false);
    } catch (e) { bildir(e.message); return odaCiz(false); }
    bildir(L('Gönderildi. Zincir bekleniyor…', 'Sent. Waiting for the chain…'));
    const tamam = await satBekle(p.isim, (s) => !s);
    satAkis = null; bildir(tamam ? L(`${p.isim}.nim satıştan kalktı`, `${p.isim}.nim is no longer for sale`) : L('Zincirde henüz görünmedi. İsmin sahibi olan cüzdanla gönderdiğinden emin ol.', 'Not on chain yet. Make sure you sent it with the wallet that owns the name.'));
    return odaAcik && secili?.p.isim === p.isim ? odaCiz(false) : null;
  }
  if (ne === 'satGonder') {
    if (el.classList.contains('bekle')) return;
    const fiyat = Number(String(f.fiyat || '').replace(/[^0-9]/g, ''));
    if (!(fiyat >= 1 && fiyat <= 999999999) || String(f.fiyat).trim() !== String(fiyat)) { bildir(L('Fiyatı tam NIM olarak yaz (ör. 500).', 'Type the price in whole NIM (e.g. 500).')); $('satFiyat')?.focus(); return; }
    const sitesiyle = !!(p.site && !p.site.dis && p.site.adres && f.site === true);
    el.classList.add('bekle');
    try { await ayarBirlestir(p, { 'satis.site': sitesiyle, 'satis.yazi': String(f.yazi || '').trim().slice(0, 400), 'satis.fiyat': fiyat, ...(p.ornek ? { 'satis.acik': true } : {}) }); }
    catch (e) { bildir(/cancel|denied|reject|closed/i.test(String(e?.message)) ? L('Vazgeçildi; hiçbir şey değişmedi.', 'Cancelled; nothing changed.') : String(e?.message || e)); return odaCiz(false); }
    if (!p.ornek && !(await satDefterNotu(`sat:${p.isim}:${fiyat}`))) return odaCiz(false);
    bildir(L('Gönderildi. Zincir bekleniyor…', 'Sent. Waiting for the chain…'));
    const tamam = await satBekle(p.isim, (s) => s && s.fiyat === fiyat * 1e5);
    if (tamam) satAkis = null;
    bildir(tamam ? L(`${p.isim}.nim satılığa çıktı. Peteğin kovanda kırmızı.`, `${p.isim}.nim is for sale. Your cell is red in the hive.`) : L('Zincirde henüz görünmedi. İsmin sahibi olan cüzdanla gönderdiğinden emin ol.', 'Not on chain yet. Make sure you sent it with the wallet that owns the name.'));
    return odaAcik && secili?.p.isim === p.isim ? odaCiz(false) : null;
  }
}

// A visitor buys the name on the cell's own page: one payment of the whole price to the owner's wallet, with the note the registry reads
// ("ayir:<name>:<price>", rules.mjs). The owner's address and the price are checked against the registry itself right before the wallet opens.
async function satinAl(el, p) {
  if (el.classList.contains('bekle')) return;
  const s = p.satis; if (!s) return;
  const c = await cuzdan(); if (!c?.sendBasicTransactionWithData) return bildir(L('Cüzdan yok: Nimiq Pay ya da Heylogram Wallet ile aç', 'No wallet: open in Nimiq Pay or with Heylogram Wallet'));
  const sade = (a) => String(a || '').replace(/\s/g, '').toUpperCase();
  const benim = (await c.listAccounts().catch(() => [])).map((a) => sade(typeof a === 'string' ? a : a?.address));
  if (benim.includes(sade(p.adres))) return bildir(L('Bu isim zaten senin.', 'This name is already yours.'));
  // two taps: the second one names the amount and the seller once more
  if (el.dataset.emin !== '1') { el.dataset.emin = '1'; el.textContent = L(`Evet: ${sayiYaz(s.fiyat / 1e5)} NIM gönder`, `Yes: send ${sayiYaz(s.fiyat / 1e5)} NIM`); return; }
  el.classList.add('bekle');
  const kayit = await fetch('https://api.heylogram.com/pigeon/api/name/' + encodeURIComponent(p.isim)).then((r) => r.json()).catch(() => null);
  if (!kayit?.sale || sade(kayit.address) !== sade(p.adres) || kayit.sale.price !== s.fiyat || (kayit.sale.reserved && Date.now() < kayit.sale.reserved.until)) { bildir(L('Satış bilgisi değişmiş; sayfa yenilendi.', 'The listing changed; the page was refreshed.')); await yukle().catch(() => {}); return odaCiz(false); }
  try {
    const r = await c.sendBasicTransactionWithData({ recipient: kayit.address, value: s.fiyat, fee: 0, data: `ayir:${p.isim}:${Math.round(s.fiyat / 1e5)}` });
    if (r?.error) throw new Error(r.error.message || 'reddedildi');
  } catch (e) {
    const m = String(e?.message || e);
    bildir(/cancel|denied|reject|reddedildi|closed/i.test(m) ? L('Vazgeçildi; para gitmedi.', 'Cancelled; no money moved.') : /exceeds balance|insufficient|not enough/i.test(m) ? L('Bakiyen bu fiyata yetmiyor.', 'Your balance does not cover this price.') : L('Gönderilemedi, para gitmedi. Biraz sonra tekrar dene.', 'Not sent, no money moved. Try again in a moment.'));
    return odaCiz(false);
  }
  bildir(L('Ödeme gönderildi. Zincir bekleniyor…', 'Payment sent. Waiting for the chain…'));
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 4000));
    await yukle().catch(() => {});
    const h = hucre.find((x) => x.p.isim === p.isim);
    if (h && benim.includes(sade(h.p.adres))) { bildir(L(`${p.isim}.nim artık senin. Peteğine girmek için cüzdanınla imza at.`, `${p.isim}.nim is yours now. Sign with your wallet to step into your cell.`)); return odaAcik && secili?.p.isim === p.isim ? odaCiz(false) : null; }
  }
  bildir(L('Zincirde henüz görünmedi; biraz sonra sayfayı yenile.', 'Not on chain yet; refresh the page in a moment.'));
  return odaAcik && secili?.p.isim === p.isim ? odaCiz(false) : null;
}

// the "For sale" filter beside the search box: the other cells fade, and a short list opens (all / with a site / name only)
var satSuz = null;
function satUyar(p) { return !!p.satis && (satSuz === 'hepsi' || (satSuz === 'site') === !!p.satis.site); }
function satSuzCiz() {
  const dug = $('satDug'), liste = $('satListe'); if (!dug || !liste) return;
  const hepsi = petekler.filter((p) => p.satis);
  $('sSat').textContent = hepsi.length; dug.classList.toggle('sec', !!satSuz); dug.setAttribute('aria-pressed', satSuz ? 'true' : 'false');
  motor.suz(satSuz ? satUyar : null);
  liste.hidden = !satSuz; if (!satSuz) return;
  const gor = hepsi.filter(satUyar);
  liste.innerHTML = `<h4>${L('Satılık petekler', 'Cells for sale')}</h4><div class="sl-cip">${[['hepsi', L('Hepsi', 'All')], ['site', L('Sitesi olan', 'With a site')], ['isim', L('Sadece isim', 'Name only')]].map(([k, ad]) => `<button type="button" data-suz="${k}" class="${satSuz === k ? 'sec' : ''}">${ad}</button>`).join('')}</div>`
    + (gor.length ? gor.map((p) => `<button type="button" class="sl-satir" data-isim="${esc(p.isim)}"><i class="idn">${idSvg.get(p.adres) || ''}</i><span><b>${esc(p.isim)}.nim</b><small>${p.satis.site ? L('sitesiyle', 'with its site') : L('sadece isim', 'name only')}</small></span><em>${sayiYaz(p.satis.fiyat / 1e5)} NIM</em></button>`).join('')
      : `<p>${L('Bu türde satılık yok.', 'Nothing of this kind is for sale.')}</p>`);
  liste.querySelectorAll('[data-suz]').forEach((b) => (b.onclick = () => { satSuz = b.dataset.suz; satSuzCiz(); }));
  liste.querySelectorAll('[data-isim]').forEach((b) => (b.onclick = () => { const h = hucre.find((x) => x.p.isim === b.dataset.isim); if (h) sec(h); }));
}
if ($('satDug')) $('satDug').onclick = () => { satSuz = satSuz ? null : 'hepsi'; satSuzCiz(); };

// ---- search
$('araForm').onsubmit = async (e) => {
  e.preventDefault(); const n = $('ara').value.trim().toLowerCase().replace(/\.nim$/, ''); if (!n) return;
  const h = hucre.find((x) => x.p.isim === n); if (h) return sec(h);
  const r = await fetch(API + '/api/isim/' + encodeURIComponent(n)).then((x) => x.json()).catch(() => null);
  if (r?.free) bildir(L(`${n}.nim boşta: ${(r.price / 1e5).toLocaleString('tr')} NIM. Pigeon'da al, kovanda petek açılsın.`, `${n}.nim is free: ${(r.price / 1e5).toLocaleString('en')} NIM. Get it in Pigeon and a cell opens in the hive.`));
  else if (r?.reserved) bildir(L(`${n}.nim ayrılmış`, `${n}.nim is reserved`)); else if (r?.invalid) bildir(L('Geçersiz isim', 'Invalid name')); else bildir(L('Bulunamadı', 'Not found'));
};
$('ornekli').onchange = (e) => { ornekli = e.target.checked; kapat(); yukle.ilk = false; yukle(); };

$('sayacDug')?.addEventListener('click', grafikAc);
// ---- which cell to open at start: #n=<name> in the link ("See in hive" from Pigeon), else the wallet's own cell
function hashIsim() { const m = location.hash.match(/^#(n|yeni)=([a-z0-9-]{1,32})$/); if (m) try { history.replaceState(null, '', location.pathname + location.search); } catch {} return m ? { isim: m[2], yeni: m[1] === 'yeni' } : null; }
async function benimPetegim() {
  const c = await cuzdan(2500).catch(() => null); if (!c?.listAccounts) return null;
  const hesap = await c.listAccounts().catch(() => []);
  const adresler = new Set((Array.isArray(hesap) ? hesap : []).map((a) => String(typeof a === 'string' ? a : a?.address || '').replace(/\s/g, '').toUpperCase()));
  return hucre.find((h) => adresler.has(h.p.adres.replace(/\s/g, '').toUpperCase())) || null;
}
addEventListener('hashchange', () => { const n = hashIsim(); const h = n && hucre.find((x) => x.p.isim === n.isim); if (h && !odaAcik) { duvarCiz(); odaAc(h, n.yeni); } });

sabitMetinler();
await yukle(); setInterval(yukle, 5000);
{
  const n = hashIsim(), h = n && hucre.find((x) => x.p.isim === n.isim);
  if (h && n.yeni) { motor.dogur(h.p.isim, 500); bildir(L('Pigeon\'dan isim aldın: ', 'You got a name on Pigeon: ') + h.p.isim + '.nim'); setTimeout(() => { duvarCiz(); odaAc(h, true); }, 1900); }
  else if (h) { duvarCiz(); odaAc(h); }
  else if (n) bildir(L(n.isim + '.nim kovanda yok', n.isim + '.nim is not in the hive'));
  else benimPetegim().then((b) => { if (b && !secili) { motor.sec(b); bildir(L('Senin peteğin: ', 'Your cell: ') + b.p.isim + L('.nim · içine girmek için dokun', '.nim · tap to go inside')); } });
}
