// Bir masadaki oyunun tamamı. Durum düz JSON'dur; ağ ve zamanlama server.js'tedir.
import { randomInt } from 'node:crypto';
import { tas, tasAdi, cezaDegeri, perMi, ciftMi, islenir, isle, islekMi, okeyAlinir, gostergeEsiMi, enIyiPerler, enIyiCiftler } from './public/kurallar.js';

export class Hata extends Error {}
const olmaz = m => { throw new Hata(m); };
const ort = s => (s + 2) % 4;

export const VARSAYILAN = { esli: true, katlamali: false, zorKatlama: true, yardimli: true, cezali: true, okeyAlma: true, el: 5, sure: 60 };

export function ayarTemizle(a = {}) {
  const sec = (v, l, d) => l.includes(v) ? v : d, b = (v, d) => typeof v === 'boolean' ? v : d;
  return {
    esli: b(a.esli, VARSAYILAN.esli), katlamali: b(a.katlamali, VARSAYILAN.katlamali),
    zorKatlama: b(a.zorKatlama, VARSAYILAN.zorKatlama), yardimli: b(a.yardimli, VARSAYILAN.yardimli),
    cezali: b(a.cezali, VARSAYILAN.cezali), okeyAlma: b(a.okeyAlma, VARSAYILAN.okeyAlma),
    el: sec(a.el, [1, 3, 5, 7, 9, 11], VARSAYILAN.el), sure: sec(a.sure, [0, 30, 45, 60, 90], VARSAYILAN.sure),
  };
}

function karistir(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function yeniOyun(ayar) {
  const g = { ayar: ayarTemizle(ayar), elNo: 0, dagitan: randomInt(4), tablo: [], olay: [], olayNo: 0, bitti: false };
  dagit(g);
  return g;
}

function olay(g, tur, s, metin, ek = {}) {
  g.olay.push({ no: ++g.olayNo, tur, s, metin, ...ek });
  if (g.olay.length > 30) g.olay.shift();
}

export function dagit(g, tekrar = false) {
  if (g.elNo && !tekrar) g.dagitan = (g.dagitan + 1) % 4;
  if (!tekrar) g.elNo++;
  const d = karistir(Array.from({ length: 106 }, (_, i) => i));
  const gi = d.findIndex(i => i < 104);           // sahte okey gösterge olmaz
  const gosterge = d.splice(gi, 1)[0];
  const gt = tas(gosterge, { n: 0, c: -1 });
  g.gosterge = gosterge;
  g.okey = { n: gt.n === 13 ? 1 : gt.n + 1, c: gt.c };
  g.eller = [0, 1, 2, 3].map(() => d.splice(0, 21));
  g.sira = (g.dagitan + 1) % 4;
  g.eller[g.sira].push(d.pop());
  g.gostergeCiftId = null;
  for (let i = 0; i < 4; i++) {
    const gid = g.eller[i].find(id => gostergeEsiMi(id, g.gosterge, g.okey));
    if (gid != null) { g.gostergeCiftId = gid; break; }
  }
  g.deste = d;                                     // 20 taş kalır
  g.atik = [[], [], [], []];
  g.perler = []; g.perNo = 0;
  g.acti = [null, null, null, null];
  g.acislar = [];
  g.faul = [0, 0, 0, 0];
  g.sonuc = null;
  turBasla(g, g.sira, 'oyna');
  olay(g, 'dagit', g.sira, `${g.elNo}. el dağıtıldı`);
}

function turBasla(g, s, asama) {
  g.sira = s; g.asama = asama; g.yandan = null; g.yanYok = false; g.oncekiAcis = g.acti.some(Boolean); g.hamle = 0; g.cekilen = null;
  g.kayit = asama === 'oyna' ? kayitAl(g) : null;
}

const kayitAl = g => JSON.stringify({ eller: g.eller, perler: g.perler, perNo: g.perNo, acti: g.acti, acislar: g.acislar, yandan: g.yandan, faul: g.faul });
const gostCift = g => g.gostergeCiftId != null ? g.gosterge : null;

/** Oyuncunun açmak için ulaşması gereken sayı ve çift. */
export function baraj(g, s) {
  const r = { seri: 101, cift: 5 };
  if (!g.ayar.katlamali) return r;
  const esRahat = g.ayar.esli && !g.ayar.zorKatlama;
  if (esRahat && g.acti[ort(s)]) return r;
  for (const a of g.acislar) {
    if (esRahat && a.s === ort(s)) continue;
    r[a.tur] = Math.max(r[a.tur], a.deger + 1);
  }
  return r;
}

const sirasi = (g, s, asama) => {
  if (g.sonuc || g.bitti) olmaz('El bitti.');
  if (g.sira !== s) olmaz('Sıra sende değil.');
  if (g.asama !== asama) olmaz(asama === 'cek' ? 'Zaten taş çektin.' : 'Önce taş çek.');
};
const elinde = (g, s, ids) => {
  if (!Array.isArray(ids) || new Set(ids).size !== ids.length || ids.some(i => !g.eller[s].includes(i))) olmaz('Bu taş elinde yok.');
};
const eldenCikar = (g, s, ids) => { g.eller[s] = g.eller[s].filter(i => !ids.includes(i)); if (ids.includes(g.yandan)) g.yandan = null; g.hamle++; };

export function cek(g, s) {
  sirasi(g, s, 'cek');
  const t = g.deste.pop();
  g.eller[s].push(t); g.asama = 'oyna'; g.cekilen = t; g.kayit = kayitAl(g);
  olay(g, 'cek', s, 'desteden çekti');
}

export const yandaki = (g, s) => { const a = g.atik[(s + 3) % 4]; return a.length ? a[a.length - 1] : null; };

export function yandanAl(g, s) {
  sirasi(g, s, 'cek');
  const t = yandaki(g, s);
  if (t == null) olmaz('Solunda atılmış taş yok.');
  if (g.yanYok) olmaz('Geri bıraktığın taşı bu tur tekrar alamazsın. Desteden çek.');
  if (tas(t, g.okey).joker) olmaz('Atılan okey yandan alınamaz.');
  g.atik[(s + 3) % 4].pop();
  g.eller[s].push(t); g.asama = 'oyna'; g.yandan = t; g.cekilen = t; g.kayit = kayitAl(g);
  olay(g, 'yandan', s, `yandan ${tasAdi(t, g.okey)} aldı`);
}

export function geriBirak(g, s) {
  sirasi(g, s, 'oyna');
  if (g.yandan == null) olmaz('Geri bırakacak taş yok.');
  if (g.hamle) olmaz('Önce masaya indirdiklerini geri al.');
  const t = g.yandan;
  g.eller[s] = g.eller[s].filter(i => i !== t);
  g.atik[(s + 3) % 4].push(t);
  g.asama = 'cek'; g.yandan = null; g.yanYok = true; g.kayit = null; g.cekilen = null;
  olay(g, 'geri', s, 'yandan aldığı taşı geri bıraktı');
}

export function geriAl(g, s) {
  sirasi(g, s, 'oyna');
  if (!g.hamle) olmaz('Geri alınacak hamle yok.');
  Object.assign(g, JSON.parse(g.kayit));
  g.hamle = 0;
  olay(g, 'geri', s, 'bu turki hamlelerini geri aldı');
}

/** El açma ya da açtıktan sonra yeni per/çift indirme. tur: 'seri' | 'cift' */
export function indir(g, s, tur, gruplar) {
  sirasi(g, s, 'oyna');
  if (tur !== 'seri' && tur !== 'cift') olmaz('Geçersiz hamle.');
  if (!Array.isArray(gruplar) || !gruplar.length || gruplar.length > 11 || gruplar.some(x => !Array.isArray(x))) olmaz('İndirilecek per yok.');
  const ids = gruplar.flat();
  elinde(g, s, ids);
  const pers = gruplar.map(x => tur === 'seri' ? perMi(x, g.okey) : ciftMi(x, g.okey, gostCift(g)));
  if (pers.some(p => !p)) olmaz(tur === 'seri' ? 'Geçersiz per var.' : 'Geçersiz çift var.');
  if (ids.length >= g.eller[s].length) olmaz('Atmak için elinde en az bir taş kalmalı.');
  const ilk = !g.acti[s];
  if (ilk) {
    const b = baraj(g, s), deger = tur === 'seri' ? pers.reduce((a, p) => a + p.deger, 0) : pers.length;
    // Tek taş hariç bütün eli bir kerede indiren, 101'e bakmadan bitebilir.
    const elden = ids.length === g.eller[s].length - 1;
    if (deger < b[tur] && !elden) olmaz(tur === 'seri' ? `Açmak için ${b.seri} gerekiyor, perlerin ${deger}.` : `Açmak için ${b.cift} çift gerekiyor, sende ${deger} var.`);
    if (g.yandan != null && !ids.includes(g.yandan)) olmaz('Yandan aldığın taşı açtığın perlerde kullanmalısın.');
    const yandanKullanildi = g.yandan != null;
    g.acti[s] = tur;
    g.acislar.push({ s, tur, deger });
    olay(g, 'ac', s, tur === 'seri' ? `${deger} ile açtı` : `${deger} çift açtı`);
    if (yandanKullanildi && g.ayar.cezali) {
      const atan = (s + 3) % 4;
      g.faul[atan] += 101;
      olay(g, 'ceza', atan, 'attığı taşla el açtırdı: +101 ceza');
    }
  } else {
    if (tur === 'seri' && g.acti[s] === 'cift') olmaz('Çift açan yeni per indiremez, yalnızca taş işler ve çift indirir.');
    if (tur === 'cift' && !g.acti.includes('cift')) olmaz('Masada çift açan yokken çift indiremezsin.');
    olay(g, 'indir', s, tur === 'seri' ? 'per indirdi' : 'çift indirdi');
  }
  for (const p of pers) g.perler.push({ no: ++g.perNo, s, tip: p.tip, taslar: p.taslar });
  eldenCikar(g, s, ids);
  if (g.acti.every(a => a === 'cift')) {
    g.sonuc = { iptal: true, metin: 'Dört oyuncu da çift açtı. El iptal, taşlar yeniden dağıtılıyor.', bitiren: null, satir: null, eller: g.eller };
    olay(g, 'iptal', s, 'dört çift, el iptal');
  }
}

export function tasIsle(g, s, id, perNo, tercih) {
  sirasi(g, s, 'oyna'); elinde(g, s, [id]);
  if (!g.acti[s]) olmaz('Elini açmadan taş işleyemezsin.');
  if (g.eller[s].length < 2) olmaz('Son taşını işleyemezsin, atarak bitirmelisin.');
  const p = g.perler.find(x => x.no === perNo) || olmaz('Per bulunamadı.');
  const yer = islenir(id, p, g.okey, tercih);
  if (!yer) {
    if (g.ayar.okeyAlma && okeyAlinir(id, p, g.okey) >= 0) return okeyiAl(g, s, id, perNo);
    olmaz('Bu taş o pere işlenmez.');
  }
  isle(id, p, g.okey, yer);
  eldenCikar(g, s, [id]);
  olay(g, 'isle', s, `${tasAdi(id, g.okey)} işledi`);
}

export function okeyiAl(g, s, id, perNo) {
  sirasi(g, s, 'oyna'); elinde(g, s, [id]);
  if (!g.ayar.okeyAlma) olmaz('Bu masada yerdeki okey alınmıyor.');
  if (!g.acti[s]) olmaz('Elini açmadan okeyi alamazsın.');
  const p = g.perler.find(x => x.no === perNo) || olmaz('Per bulunamadı.');
  const i = okeyAlinir(id, p, g.okey);
  if (i < 0) olmaz('Bu taşla okey alınmaz.');
  const j = p.taslar[i].id, t = tas(id, g.okey);
  p.taslar[i] = { id, n: t.n, c: t.c, joker: false };
  if (p.tip === 'grup') {
    const bos = [0, 1, 2, 3].filter(c => !p.taslar.some(x => !x.joker && x.c === c));
    p.taslar = p.taslar.map(x => x.joker ? { ...x, c: bos.shift() } : x);
  }
  eldenCikar(g, s, [id]);
  g.eller[s].push(j);
  olay(g, 'okeyal', s, 'yerdeki okeyi aldı');
  if (g.ayar.cezali && p.s !== s) {
    g.faul[p.s] += 101;
    olay(g, 'ceza', p.s, 'yerdeki okeyi alındı: +101 ceza');
  }
}

export function at(g, s, id) {
  sirasi(g, s, 'oyna'); elinde(g, s, [id]);
  if (g.yandan != null) olmaz(g.acti[s] ? 'Yandan aldığın taşı bu tur kullanmalı ya da geri bırakmalısın.' : 'Yandan aldığın taşla açmalı ya da taşı geri bırakmalısın.');
  const t = tas(id, g.okey), bitis = g.eller[s].length === 1, islek = !t.joker && islekMi(id, g.perler, g.okey, g.ayar.okeyAlma);
  if (id === g.gostergeCiftId) g.gostergeCiftId = null; // atılan/yerden alınan gösterge çift özelliğini kaybeder
  g.eller[s] = g.eller[s].filter(i => i !== id);
  g.atik[s].push(id);
  olay(g, 'at', s, `${tasAdi(id, g.okey)} attı`, { tas: id });
  if (bitis) return elBitti(g, s, t.joker);
  if (g.ayar.cezali && (t.joker || islek)) {
    g.faul[s] += 101;
    olay(g, 'ceza', s, t.joker ? 'okey attı: +101 ceza' : 'işlek taş attı: +101 ceza');
  }
  if (!g.deste.length) return elBitti(g, null, false);
  turBasla(g, (s + 1) % 4, 'cek');
}

export function elBitti(g, w, okeyle) {
  const elden = w != null && !g.oncekiAcis, cift = w != null && g.acti[w] === 'cift';
  const kat = (okeyle ? 2 : 1) * (cift ? 2 : 1) * (elden ? 2 : 1);
  const acan = g.acti.some(Boolean);
  const satir = [0, 1, 2, 3].map(s => {
    const kalan = g.eller[s].reduce((a, i) => a + cezaDegeri(i, g.okey), 0), f = g.faul[s];
    const fm = f ? ` + ${f} ceza` : '';
    if (!acan) return { puan: 0, neden: 'Kimse açmadı' };
    if (s === w) return { puan: -101 * kat + f, neden: 'Bitirdi' + fm };
    if (g.ayar.esli && w === ort(s)) return { puan: 0, neden: 'Eşi bitirdi' };
    if (!g.acti[s]) return { puan: 202 * kat + f, neden: `Açamadı: ${202 * kat}${fm}` };
    const k = kat * (g.acti[s] === 'cift' ? 2 : 1);
    return { puan: kalan * k + f, neden: `Elde ${kalan}${k > 1 ? ` × ${k}` : ''}${fm}` };
  });
  const nasil = [elden && 'elden', cift && 'çift', okeyle && 'okey atarak'].filter(Boolean).join(', ');
  g.sonuc = {
    bitiren: w, kat, satir, eller: g.eller,
    metin: w == null ? (acan ? 'Deste bitti. Herkes elindekini yazıyor.' : 'Deste bitti, kimse açmadı. Puan yazılmıyor.') : `bitirdi${nasil ? ` (${nasil}, ×${kat})` : ''}`,
  };
  g.tablo.push({ el: g.elNo, bitiren: w, satir });
  if (g.elNo >= g.ayar.el) g.bitti = true;
  olay(g, 'bitti', w, w == null ? 'Deste bitti' : 'eli bitirdi');
}

export function sonrakiEl(g) { if (g.sonuc && !g.bitti) dagit(g, !!g.sonuc.iptal); }

export const toplamlar = g => [0, 1, 2, 3].map(s => g.tablo.reduce((a, r) => a + r.satir[s].puan, 0));

// ---------- Bilgisayar oyuncu ----------

/** Hepsi pere giriyorsa atacak bir taş ayırır. */
function birTasBirak(perler, elSayisi, okey, sart) {
  perler = perler.map(p => [...p]);
  while (perler.length && perler.flat().length >= elSayisi) {
    const uzun = perler.filter(p => p.length > 3).sort((a, b) => b.length - a.length);
    let oldu = false;
    for (const p of uzun) {
      for (const id of [p[p.length - 1], p[0]]) {
        if (id === sart) continue;
        const y = p.filter(i => i !== id);
        if (perMi(y, okey)) { perler[perler.indexOf(p)] = y; oldu = true; break; }
      }
      if (oldu) break;
    }
    if (!oldu) {
      const i = perler.findIndex(p => !p.includes(sart));
      if (i < 0) return [];
      perler.splice(i, 1);
    }
  }
  return perler;
}

/** Elde çok taş değeri kalacaksa, rakip açmadıkça ve deste bitmeye yaklaşmadıkça bekler. */
function bekle(g, s, el, ids) {
  if (ids.length >= el.length - 1) return false;                  // hepsini indirebiliyorsa beklemez
  if (g.acti[(s + 1) % 4] || g.acti[(s + 3) % 4] || g.deste.length <= 8) return false;
  return el.filter(i => !ids.includes(i)).reduce((a, i) => a + cezaDegeri(i, g.okey), 0) > 40;
}

function acisBul(g, s, el, sart) {
  const b = baraj(g, s), r = enIyiPerler(el, g.okey, { sart });
  if (r.sartOldu) {
    const p = birTasBirak(r.perler, el.length, g.okey, sart), v = p.reduce((a, x) => a + perMi(x, g.okey).deger, 0);
    if (p.length && (v >= b.seri || p.flat().length === el.length - 1)) return bekle(g, s, el, p.flat()) ? null : ['seri', p];
  }
  const c = enIyiCiftler(el, g.okey, { sart, gosterge: gostCift(g) });
  // Üç rakip çift açtıysa dördüncü çift eli iptal eder; motor bunu zaten yönetir.
  if (c.sartOldu && c.ciftler.length >= b.cift && c.ciftler.flat().length < el.length) return bekle(g, s, el, c.ciftler.flat()) ? null : ['cift', c.ciftler];
  return null;
}

const islenecek = (g, id) => g.perler.find(p => islenir(id, p, g.okey));

export function atilacak(g, s) {
  const el = g.eller[s], ts = el.map(i => tas(i, g.okey));
  if (el.length === 1) return el[0];
  const cifte = g.acti[s] === 'cift' || (!g.acti[s] && enIyiCiftler(el, g.okey, { gosterge: gostCift(g) }).ciftler.length >= 4 && enIyiPerler(el, g.okey).deger < 60);
  const iyi = cifte ? new Set() : new Set(enIyiPerler(el, g.okey).perler.flat());
  let best = null, bp = Infinity;
  ts.forEach((t, i) => {
    let p = 0;
    if (t.joker) p += 1000;
    else if (g.ayar.cezali && islekMi(t.id, g.perler, g.okey, g.ayar.okeyAlma)) p += 400;
    if (iyi.has(t.id)) p += 60;
    ts.forEach((u, k) => {
      if (k === i || u.joker) return;
      if (u.n === t.n && u.c === t.c) p += cifte ? 40 : -4;
      else if (cifte) return;
      else if (u.n === t.n) p += 7;
      else if (u.c === t.c && Math.abs(u.n - t.n) === 1) p += 8;
      else if (u.c === t.c && Math.abs(u.n - t.n) === 2) p += 5;
    });
    p += g.acti[s] ? -t.n * 1.2 : t.n * 0.5;   // açtıysa büyükten kurtul, açmadıysa büyüğü tut
    if (p < bp) { bp = p; best = t.id; }
  });
  return best;
}

/** Bilgisayar için tek hamle oynar. */
export function botHamle(g, s) {
  const el = g.eller[s], acik = g.acti[s];
  if (g.asama === 'cek') {
    const y = yandaki(g, s);
    if (y != null && !g.yanYok && !tas(y, g.okey).joker) {
      const e2 = [...el, y];
      let ise = false;
      if (!acik) ise = !!acisBul(g, s, e2, y);
      else if (islenecek(g, y)) ise = true;
      else if (acik === 'seri') {
        const r = enIyiPerler(e2, g.okey, { sart: y, bitir: true });
        ise = r.sartOldu && birTasBirak(r.perler, e2.length, g.okey, y).some(p => p.includes(y));
      } else {
        const c = enIyiCiftler(e2, g.okey, { sart: y, gosterge: gostCift(g) }).ciftler.find(p => p.includes(y));
        ise = !!c && e2.length > 2;
      }
      if (ise) return yandanAl(g, s);
    }
    return cek(g, s);
  }
  if (!acik) {
    const a = acisBul(g, s, el, g.yandan);
    if (a) return indir(g, s, a[0], a[1]);
    if (g.yandan != null) return geriBirak(g, s);
    return at(g, s, atilacak(g, s));
  }
  if (g.yandan != null) {
    const p = islenecek(g, g.yandan);
    if (p) return tasIsle(g, s, g.yandan, p.no);
  }
  if (el.length > 1) {
    if (acik === 'seri') {
      const r = enIyiPerler(el, g.okey, { sart: g.yandan, bitir: true });
      const p = birTasBirak(r.perler, el.length, g.okey, g.yandan);
      if (p.length) return indir(g, s, 'seri', p);
    }
    if (g.acti.includes('cift')) {
      const c = enIyiCiftler(el, g.okey, { sart: g.yandan, gosterge: gostCift(g) }).ciftler.sort((a, b) => b.includes(g.yandan) - a.includes(g.yandan));
      while (c.flat().length >= el.length) c.pop();
      if (c.length) return indir(g, s, 'cift', c);
    }
    if (g.yandan != null) return g.hamle ? geriAl(g, s) : geriBirak(g, s);
    if (g.ayar.okeyAlma) for (const id of el) {
      const p = g.perler.find(x => okeyAlinir(id, x, g.okey) >= 0);
      if (p && !islenecek(g, id)) return okeyiAl(g, s, id, p.no);
    }
    const sirali = [...el].sort((a, b) => tas(a, g.okey).joker - tas(b, g.okey).joker || tas(b, g.okey).n - tas(a, g.okey).n);
    for (const id of sirali) { const p = islenecek(g, id); if (p) return tasIsle(g, s, id, p.no); }
  }
  at(g, s, atilacak(g, s));
}

/** Süresi dolan oyuncu: indirdikleri kalır, gerekirse çeker ve en zararsız taşı atar. */
export function sureDoldu(g, s) {
  if (g.asama === 'oyna' && g.yandan != null) { if (g.hamle) geriAl(g, s); geriBirak(g, s); }
  if (g.asama === 'cek') cek(g, s);
  olay(g, 'sure', s, 'süresi doldu');
  at(g, s, atilacak(g, s));
}
