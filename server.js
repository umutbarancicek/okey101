// 101 Okey sunucusu: sayfayı verir, masaları ve süreleri yönetir.
import http from 'node:http';
import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { randomBytes, randomInt } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import * as O from './oyun.js';
import { cezaDegeri } from './public/kurallar.js';

const KOK = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const HIZ = Number(process.env.OKEY_HIZ) || 1;              // testler için hızlandırma
const KAYIT = process.env.OKEY_KAYIT || path.join(KOK, 'veri', 'masalar.json');
const KOPUK = 15000 / HIZ, ARA = 45000 / HIZ, BASLA = 3000 / HIZ, EK = 30000, OMUR = 6 * 3600e3, AZAMI_MASA = 500;

// ---------- Sayfa dosyaları ----------
const DOSYA = {
  '/index.html': 'text/html', '/stil.css': 'text/css', '/istemci.js': 'text/javascript',
  '/kurallar.js': 'text/javascript', '/simge.svg': 'image/svg+xml', '/ortam.mp3': 'audio/mpeg',
  '/sahte-okey.png': 'image/png',
};
const sunucu = http.createServer(async (req, res) => {
  const yol = req.url.split('?')[0];
  if (yol === '/saglik') return res.end('tamam');
  const ad = yol === '/' || /^\/m\/[A-Za-z0-9]{5}$/.test(yol) ? '/index.html' : yol;
  if (req.method !== 'GET' || !DOSYA[ad]) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('Sayfa bulunamadı'); }
  try {
    const b = await readFile(path.join(KOK, 'public', ad));
    const sesMi = ad.endsWith('.mp3'), kalici = sesMi || ad.endsWith('.png');
    const hdr = {
      'content-type': DOSYA[ad] + (kalici ? '' : '; charset=utf-8'),
      'cache-control': kalici ? 'public, max-age=86400' : 'no-cache',
      'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
      'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; connect-src 'self' ws: wss:; frame-ancestors 'none'",
    };
    if (sesMi) {
      hdr['accept-ranges'] = 'bytes';
      const rg = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
      if (rg) {
        const s = rg[1] ? Number(rg[1]) : 0, e = rg[2] ? Math.min(Number(rg[2]), b.length - 1) : b.length - 1;
        if (s > e || s >= b.length) { res.writeHead(416, { 'content-range': `bytes */${b.length}` }); return res.end(); }
        res.writeHead(206, { ...hdr, 'content-range': `bytes ${s}-${e}/${b.length}`, 'content-length': e - s + 1 });
        return res.end(b.subarray(s, e + 1));
      }
      hdr['content-length'] = b.length;
    }
    res.writeHead(200, hdr);
    res.end(b);
  } catch { res.writeHead(500); res.end(); }
});

// ---------- Masalar ----------
const masalar = new Map();
const BOT_AD = ['Nermin', 'Rıfat', 'Şükran', 'Cemal'];
const HARF = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const kisi = (ad, bot = false) => ({ ad, bot, anahtar: bot ? null : randomBytes(16).toString('hex'), uzakta: false, kacirdi: 0, koptu: 0, sustur: 0, mesajlar: [] });
const soketler = new Map();                                    // masa kodu -> [Set x4]
const bagli = (m, s) => (soketler.get(m.kod)?.[s].size || 0) > 0;
const insanVar = m => m.koltuk.some((k, s) => k && !k.bot && bagli(m, s));
const botGibi = (m, s) => { const k = m.koltuk[s]; return k.bot || k.uzakta || (!bagli(m, s) && Date.now() - k.koptu >= KOPUK); };

function masaKur(ayar) {
  let kod;
  do kod = Array.from({ length: 5 }, () => HARF[randomInt(HARF.length)]).join(''); while (masalar.has(kod));
  const m = { kod, ayar: O.ayarTemizle(ayar), koltuk: [null, null, null, null], sahip: 0, oyun: null, basliyor: false, sohbet: [], hazir: [false, false, false, false], bitis: 0, tur: '', son: Date.now() };
  masalar.set(kod, m);
  soketler.set(kod, [new Set(), new Set(), new Set(), new Set()]);
  return m;
}
const evre = m => m.oyun ? (m.oyun.bitti ? 'son' : m.oyun.sonuc ? 'ara' : 'oyun') : m.basliyor ? 'basliyor' : 'lobi';

function gorunum(m, s) {
  const g = m.oyun, e = evre(m);
  const v = {
    t: 'durum', kod: m.kod, ayar: m.ayar, evre: e, ben: s, sahip: m.sahip,
    koltuk: m.koltuk.map((k, i) => k && { ad: k.ad, bot: k.bot, bagli: k.bot || bagli(m, i), oto: !!g && !k.bot && botGibi(m, i) }),
    hazir: m.hazir, kalan: m.bitis ? Math.max(0, m.bitis - Date.now()) : null,
  };
  if (g) {
    const son = !!g.sonuc;
    v.oyun = {
      elNo: g.elNo, dagitan: g.dagitan, okey: g.okey, gosterge: g.gosterge, gostergeCift: g.gostergeCiftId != null && g.eller[s].includes(g.gostergeCiftId) ? g.gostergeCiftId : null, deste: g.deste.length, el: g.eller[s],
      adet: g.eller.map(x => x.length), atik: g.atik.map(a => a.slice(-1)), atikAdet: g.atik.map(a => a.length),
      perler: g.perler, acti: g.acti, acislar: g.acislar, faul: g.faul, sira: g.sira, asama: g.asama,
      yandan: g.sira === s ? g.yandan : null, yanYok: g.yanYok, hamle: g.hamle, cekilen: g.sira === s ? g.cekilen : null, baraj: O.baraj(g, s),
      olay: g.olay.slice(-12), tablo: g.tablo, toplam: O.toplamlar(g),
      sonuc: son ? { ...g.sonuc, eller: g.eller, kalan: g.eller.map(x => x.reduce((a, i) => a + cezaDegeri(i, g.okey), 0)) } : null,
    };
  }
  return v;
}
const yolla = (ws, o) => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); };
function yayinla(m) {
  m.son = Date.now();
  soketler.get(m.kod).forEach((set, s) => { if (set.size && m.koltuk[s]) { const v = gorunum(m, s); for (const w of set) yolla(w, v); } });
  kaydet();
}
const herkese = (m, o) => soketler.get(m.kod).forEach(set => { for (const w of set) yolla(w, o); });

// ---------- Süre ve bilgisayar oyuncular ----------
const saat = new Map();
function planla(m) {
  clearTimeout(saat.get(m.kod)); saat.delete(m.kod);
  const g = m.oyun, e = evre(m);
  if ((!g && e !== 'basliyor') || e === 'son' || !insanVar(m)) { m.bitis = 0; m.tur = ''; return; }   // masada kimse yoksa oyun bekler
  const kur = (ms, f) => saat.set(m.kod, setTimeout(() => {
    try { f(); } catch (h) { console.error('masa', m.kod, h); if (g && !g.sonuc) try { O.sureDoldu(g, g.sira); } catch (h2) { console.error(h2); } }
    planla(m); yayinla(m);
  }, Math.max(0, ms)));
  if (e === 'basliyor') {
    if (m.tur !== 'basliyor') { m.tur = 'basliyor'; m.bitis = Date.now() + BASLA; }
    return kur(m.bitis - Date.now(), () => { m.basliyor = false; m.oyun = O.yeniOyun(m.ayar); m.tur = ''; });
  }
  if (e === 'ara') {
    const tur = 'ara' + g.elNo + g.olayNo;
    if (m.tur !== tur) { m.tur = tur; m.bitis = Date.now() + (g.sonuc.iptal ? 5000 / HIZ : ARA); m.hazir = m.koltuk.map(k => k.bot); }
    const hepsi = m.hazir.every((h, s) => h || botGibi(m, s));
    return kur(hepsi && !g.sonuc.iptal ? 300 : m.bitis - Date.now(), () => { O.sonrakiEl(g); });
  }
  const s = g.sira, tur = `${g.elNo}:${s}:${g.atik.reduce((a, x) => a + x.length, 0)}:${m.koltuk[s].uzakta}`;
  if (botGibi(m, s)) { m.bitis = 0; m.tur = tur; return kur((g.asama === 'cek' ? 900 : 700) / HIZ + randomInt(Math.ceil(600 / HIZ)), () => O.botHamle(g, s)); }
  if (m.tur !== tur || (!m.bitis && m.ayar.sure)) { m.tur = tur; m.bitis = m.ayar.sure ? Date.now() + m.ayar.sure * 1000 / HIZ : 0; }
  const kopukBitis = bagli(m, s) ? Infinity : m.koltuk[s].koptu + KOPUK;
  const son = Math.min(m.bitis || Infinity, kopukBitis);
  if (son === Infinity) return;
  kur(son - Date.now(), () => {
    if (botGibi(m, s) || !m.bitis || Date.now() < m.bitis - 50) return;        // kopan oyuncuyu bilgisayar devralır
    O.sureDoldu(g, s);
    if (++m.koltuk[s].kacirdi >= 2) m.koltuk[s].uzakta = true;
  });
}

// ---------- İstekler ----------
const temizAd = a => String(a ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 14);
const lobide = m => { const e = evre(m); if (e !== 'lobi') throw new O.Hata(e === 'basliyor' ? 'Oyun başlıyor.' : 'Oyun başladı.'); };

function otur(ws, m, s, yeni) {
  birak(ws);
  ws.m = m; ws.s = s;
  soketler.get(m.kod)[s].add(ws);
  const k = m.koltuk[s]; k.uzakta = false; k.kacirdi = 0;
  yolla(ws, { t: 'oturdu', kod: m.kod, anahtar: k.anahtar, sohbet: m.sohbet });
  if (yeni) sohbet(m, null, `${k.ad} masaya oturdu`);
  planla(m); yayinla(m);
}
function birak(ws) {
  const m = ws.m; if (!m) return;
  const set = soketler.get(m.kod)?.[ws.s]; ws.m = null;
  if (!set) return;
  set.delete(ws);
  if (!set.size && m.koltuk[ws.s]) { m.koltuk[ws.s].koptu = Date.now(); planla(m); yayinla(m); }
}
function sohbet(m, s, metin) {
  const x = { s, ad: s == null ? null : m.koltuk[s].ad, metin, z: Date.now() };
  m.sohbet.push(x); if (m.sohbet.length > 60) m.sohbet.shift();
  herkese(m, { t: 'sohbet', ...x });
}
function sahipDevret(m) {
  if (m.koltuk[m.sahip] && !m.koltuk[m.sahip].bot) return;
  const i = m.koltuk.findIndex((k, s) => k && !k.bot && bagli(m, s)), j = m.koltuk.findIndex(k => k && !k.bot);
  if (i >= 0 || j >= 0) m.sahip = i >= 0 ? i : j;
}
function kaldir(m, s, neden) {
  const ad = m.koltuk[s].ad, set = soketler.get(m.kod)[s];
  for (const w of [...set]) { w.m = null; yolla(w, { t: 'ayrildi', neden }); }
  set.clear();
  if (evre(m) === 'lobi') m.koltuk[s] = null;
  else m.koltuk[s] = kisi(BOT_AD[s], true);                   // oyun sürüyorsa yerine bilgisayar geçer
  if (m.oyun?.sonuc) m.hazir[s] = true;
  sohbet(m, null, `${ad} masadan kalktı`);
  if (!m.koltuk.some(k => k && !k.bot)) return masaSil(m.kod);
  sahipDevret(m); planla(m); yayinla(m);
}
function masaSil(kod) { clearTimeout(saat.get(kod)); saat.delete(kod); masalar.delete(kod); soketler.delete(kod); kaydet(); }

const masaBul = kod => masalar.get(String(kod ?? '').toUpperCase()) || (() => { throw Object.assign(new O.Hata('Bu masa artık yok. Yeni bir masa kurabilirsin.'), { kod: 'yok' }); })();

const GENEL = {
  kur(ws, d) {
    const ad = temizAd(d.ad); if (!ad) throw new O.Hata('Önce adını yaz.');
    if (masalar.size >= AZAMI_MASA) throw new O.Hata('Sunucu dolu, biraz sonra dene.');
    const m = masaKur(d.ayar); m.koltuk[0] = kisi(ad); otur(ws, m, 0, true);
  },
  bak(ws, d) {                                                   // linke tıklayan için masa özeti
    const m = masaBul(d.kod), s = d.anahtar ? m.koltuk.findIndex(k => k && k.anahtar === d.anahtar) : -1;
    if (s >= 0) return otur(ws, m, s, false);
    yolla(ws, { t: 'masa', kod: m.kod, ayar: m.ayar, evre: evre(m), koltuk: m.koltuk.map(k => k && { ad: k.ad, bot: k.bot }), yer: m.koltuk.some(k => !k || k.bot) });
  },
  gir(ws, d) {
    const m = masaBul(d.kod), ad = temizAd(d.ad); if (!ad) throw new O.Hata('Önce adını yaz.');
    if (m.koltuk.some(k => k && !k.bot && k.ad.toLocaleLowerCase('tr') === ad.toLocaleLowerCase('tr'))) throw new O.Hata('Masada bu isimde biri var. Başka bir ad yaz.');
    let s = m.koltuk.findIndex(k => !k); if (s < 0) s = m.koltuk.findIndex(k => k.bot);
    if (s < 0) throw new O.Hata('Masa dolu.');
    m.koltuk[s] = kisi(ad); sahipDevret(m); otur(ws, m, s, true);
  },
};
const LOBI = {
  ayar(m, s, d) { lobide(m); sahibi(m, s); m.ayar = O.ayarTemizle({ ...m.ayar, ...d.ayar }); },
  yerDegis(m, s, d) {
    lobide(m); const h = d.s; if (![0, 1, 2, 3].includes(h) || h === s) return;
    if (m.koltuk[h] && !m.koltuk[h].bot && s !== m.sahip) throw new O.Hata('Dolu koltukla yalnızca masa sahibi yer değiştirebilir.');
    const sk = soketler.get(m.kod);
    [m.koltuk[s], m.koltuk[h]] = [m.koltuk[h], m.koltuk[s]]; [sk[s], sk[h]] = [sk[h], sk[s]];
    if (m.sahip === s) m.sahip = h; else if (m.sahip === h) m.sahip = s;
    for (const i of [s, h]) for (const w of sk[i]) w.s = i;
  },
  cikar(m, s, d) { lobide(m); sahibi(m, s); if ([0, 1, 2, 3].includes(d.s) && d.s !== s && m.koltuk[d.s]) { kaldir(m, d.s, 'Masa sahibi seni masadan çıkardı.'); } },
  basla(m, s) {
    lobide(m); sahibi(m, s);
    m.koltuk = m.koltuk.map((k, i) => k || kisi(BOT_AD[i], true));
    m.basliyor = true; m.tur = '';
  },
  yeniden(m, s) {
    if (evre(m) !== 'son') throw new O.Hata('Oyun bitmedi.'); sahibi(m, s);
    m.oyun = null; m.basliyor = false; m.tur = ''; m.koltuk = m.koltuk.map(k => k.bot ? null : { ...k, uzakta: false, kacirdi: 0 }); m.hazir = [false, false, false, false];
  },
  hazir(m, s) { if (evre(m) === 'ara') m.hazir[s] = true; },
  dondum() {},
};
const sahibi = (m, s) => { if (m.sahip !== s) throw new O.Hata('Bunu masa sahibi yapabilir.'); };
const OYUN = {
  cek: (g, s) => O.cek(g, s), yandanAl: (g, s) => O.yandanAl(g, s), geriBirak: (g, s) => O.geriBirak(g, s), geriAl: (g, s) => O.geriAl(g, s),
  indir: (g, s, d) => O.indir(g, s, d.tur, d.gruplar), isle: (g, s, d) => O.tasIsle(g, s, d.id, d.per, d.yer), at: (g, s, d) => O.at(g, s, d.id),
};

const wss = new WebSocketServer({ server: sunucu, path: '/ws', maxPayload: 4096 });
wss.on('connection', ws => {
  ws.canli = true; ws.jeton = 40; ws.jz = Date.now(); ws.sz = 0;
  ws.on('pong', () => { ws.canli = true; });
  ws.on('error', () => {});
  ws.on('close', () => birak(ws));
  ws.on('message', ham => {
    const simdi = Date.now();
    ws.jeton = Math.min(40, ws.jeton + (simdi - ws.jz) / 100); ws.jz = simdi;   // saniyede en çok 10 istek
    if (ws.jeton < 1) return; ws.jeton--;
    let d; try { d = JSON.parse(ham); } catch { return; }
    if (!d || typeof d !== 'object' || typeof d.t !== 'string') return;
    if (d.t === 'nabiz') return yolla(ws, { t: 'nabiz' });
    const m = ws.m, s = ws.s;
    try {
      if (Object.hasOwn(GENEL, d.t)) return GENEL[d.t](ws, d);
      if (!m) throw new O.Hata('Önce bir masaya otur.');
      if (d.t === 'kalk') return kaldir(m, s, null);
      if (d.t === 'sohbet') {
        const x = String(d.metin ?? '').replace(/[\p{Cc}\s]+/gu, ' ').trim().slice(0, 200);
        if (!x) return;
        const k = m.koltuk[s];
        if (k.sustur > simdi) {
          const kalanSn = Math.ceil((k.sustur - simdi) / 1000);
          return yolla(ws, { t: 'hata', metin: `Spam yaptığın için sohbetten susturuldun (${kalanSn} sn kaldı).` });
        }
        k.mesajlar = (k.mesajlar || []).filter(m2 => simdi - m2.z < 15000);
        const hizli = k.mesajlar.filter(m2 => simdi - m2.z < 10000).length + 1 >= 5;
        const ayni = k.mesajlar.slice(-2).length === 2 && k.mesajlar.slice(-2).every(m2 => m2.metin === x);
        if (hizli || ayni) {
          k.sustur = simdi + 60000 / HIZ;
          k.mesajlar = [];
          sohbet(m, null, `${k.ad} spam yaptığı için 1 dk susturuldu`);
          return yolla(ws, { t: 'hata', metin: 'Art arda mesaj attığın için sohbetten 1 dk susturuldun.' });
        }
        k.mesajlar.push({ z: simdi, metin: x });
        sohbet(m, s, x);
        return;
      }
      const k = m.koltuk[s];
      if (Object.hasOwn(OYUN, d.t)) {
        const kapaliydi = m.oyun && !m.oyun.acti[s];
        if (!m.oyun) throw new O.Hata('Oyun başlamadı.');
        k.uzakta = false; k.kacirdi = 0;
        OYUN[d.t](m.oyun, s, d);
        // El açana, taş işlemesi için o tur bir kez +30 sn
        if (d.t === 'indir' && kapaliydi && m.bitis && m.ek !== m.tur) { m.ek = m.tur; m.bitis += EK / HIZ; yolla(ws, { t: 'bilgi', metin: 'Elini açtın: +30 sn' }); }
      } else if (Object.hasOwn(LOBI, d.t)) { k.uzakta = false; k.kacirdi = 0; LOBI[d.t](m, s, d); if (!masalar.has(m.kod)) return; }
      else return;
      planla(m); yayinla(m);
    } catch (h) {
      if (!(h instanceof O.Hata)) console.error(h);
      yolla(ws, { t: 'hata', metin: h instanceof O.Hata ? h.message : 'Beklenmeyen bir sorun oldu.', kod: h.kod });
      if (ws.m) yolla(ws, gorunum(ws.m, ws.s));
    }
  });
});
setInterval(() => {
  for (const w of wss.clients) { if (!w.canli) { w.terminate(); continue; } w.canli = false; w.ping(); }
}, 20000).unref();
setInterval(() => { for (const m of [...masalar.values()]) if (!insanVar(m) && Date.now() - m.son > OMUR) masaSil(m.kod); }, 600e3).unref();

// ---------- Yeniden başlatmada masalar kalsın ----------
let kz = null, yaziliyor = Promise.resolve();
function kaydet() { if (!kz) kz = setTimeout(() => { kz = null; yaziliyor = yaz(); }, 1000); }
async function yaz() {
  try {
    await mkdir(path.dirname(KAYIT), { recursive: true });
    await writeFile(KAYIT + '.tmp', JSON.stringify([...masalar.values()]), { mode: 0o600 });
    await rename(KAYIT + '.tmp', KAYIT);
  } catch (h) { console.error('Masalar kaydedilemedi:', h.message); }
}
try {
  for (const m of JSON.parse(readFileSync(KAYIT, 'utf8'))) {
    if (Date.now() - m.son > OMUR) continue;
    m.tur = ''; m.bitis = 0; m.basliyor = false; for (const k of m.koltuk) if (k && !k.bot) k.koptu = Date.now();
    masalar.set(m.kod, m); soketler.set(m.kod, [new Set(), new Set(), new Set(), new Set()]);
  }
} catch { /* ilk açılış */ }
for (const sinyal of ['SIGINT', 'SIGTERM']) process.on(sinyal, async () => { clearTimeout(kz); await yaziliyor; await yaz(); process.exit(0); });

sunucu.on('error', h => { console.error(h.code === 'EADDRINUSE' ? `${PORT} numaralı kapı dolu. Site zaten açık olabilir.` : h); process.exit(1); });
sunucu.listen(PORT, () => console.log(`\n  101 Okey hazır: http://localhost:${PORT}\n  Kapatmak için Ctrl+C\n`));
