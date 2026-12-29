// 101 Okey kuralları: sunucu ve tarayıcı aynı dosyayı kullanır.
// Taş kimliği: 0-103 sayılı taşlar (her renkten 1-13, ikişer adet), 104-105 sahte okey.

export const RENK = ['kırmızı', 'siyah', 'mavi', 'sarı'];

/** Taşın bu eldeki kimliği. Sahte okey, okey taşının sayısını ve rengini taşır. */
export function tas(id, okey) {
  if (id >= 104) return { id, n: okey.n, c: okey.c, joker: false, sahte: true };
  const c = Math.floor(id / 26), n = (id % 13) + 1;
  return { id, n, c, joker: n === okey.n && c === okey.c, sahte: false };
}

export const tasAdi = (id, okey) => {
  const t = tas(id, okey);
  return t.joker ? 'okey' : t.sahte ? 'sahte okey' : `${RENK[t.c]} ${t.n}`;
};

/** Elde kalan taşın ceza değeri. */
export const cezaDegeri = (id, okey) => { const t = tas(id, okey); return t.joker ? 101 : t.n; };

function seriDene(ts) {
  const g = ts.filter(t => !t.joker), j = ts.filter(t => t.joker);
  if (!g.length || ts.length > 13 || g.some(t => t.c !== g[0].c)) return null;
  const s = [...g].sort((a, b) => a.n - b.n);
  for (let i = 1; i < s.length; i++) if (s[i].n === s[i - 1].n) return null;
  const c = s[0].c, out = [];
  let kalan = [...j];
  for (let i = 0; i < s.length; i++) {
    if (i) for (let n = s[i - 1].n + 1; n < s[i].n; n++) {
      if (!kalan.length) return null;
      out.push({ id: kalan.shift().id, n, c, joker: true });
    }
    out.push({ id: s[i].id, n: s[i].n, c, joker: false });
  }
  // Boşluk doldurmayan okeyler: ıstakada başa konduysa başa, yoksa sona.
  while (kalan.length) {
    const t = kalan.shift(), basta = ts.indexOf(t) < ts.indexOf(g[0]) && ts.indexOf(t) < ts.indexOf(g[g.length - 1]);
    const lo = out[0].n - 1, hi = out[out.length - 1].n + 1;
    const azalan = g.length > 1 && g[0].n > g[g.length - 1].n;
    const alta = azalan ? !basta : basta;
    if ((alta && lo >= 1) || hi > 13) {
      if (lo < 1) return null;
      out.unshift({ id: t.id, n: lo, c, joker: true });
    } else out.push({ id: t.id, n: hi, c, joker: true });
  }
  return { tip: 'seri', taslar: out, deger: out.reduce((a, t) => a + t.n, 0) };
}

function grupDene(ts) {
  const g = ts.filter(t => !t.joker);
  if (!g.length || ts.length > 4 || g.some(t => t.n !== g[0].n)) return null;
  if (new Set(g.map(t => t.c)).size !== g.length) return null;
  const n = g[0].n, bos = [0, 1, 2, 3].filter(c => !g.some(t => t.c === c));
  const out = ts.map(t => t.joker ? { id: t.id, n, c: bos.shift(), joker: true } : { id: t.id, n, c: t.c, joker: false });
  return { tip: 'grup', taslar: out, deger: n * ts.length };
}

/** Üç ya da daha çok taş geçerli bir per mi? Değilse null. */
export function perMi(ids, okey) {
  if (ids.length < 3 || ids.length > 13) return null;
  const ts = ids.map(i => tas(i, okey));
  const a = seriDene(ts), b = grupDene(ts);
  if (a && b) return b.deger > a.deger ? b : a;
  return a || b;
}

/** Taş, bu eldeki göstergenin (masada açık olan taşın) eldeki eşi mi? */
export function gostergeEsiMi(id, gosterge, okey) {
  if (gosterge == null || id >= 104) return false;
  const t = tas(id, okey), g = tas(gosterge, { n: 0, c: -1 });
  return !t.joker && !t.sahte && t.n === g.n && t.c === g.c;
}

/** İki taş çift mi? Okey her taşla çift olur; göstergenin eşi de yanına herhangi 1 taş konarak çift olur. */
export function ciftMi(ids, okey, gosterge = null) {
  if (ids.length !== 2) return null;
  const [a, b] = ids.map(i => tas(i, okey));
  const ag = gostergeEsiMi(ids[0], gosterge, okey), bg = gostergeEsiMi(ids[1], gosterge, okey);
  if (!(a.joker || b.joker || ag || bg || (a.n === b.n && a.c === b.c))) return null;
  if ((ag || bg) && !a.joker && !b.joker && !(a.n === b.n && a.c === b.c)) {
    return { tip: 'cift', taslar: [{ id: a.id, n: a.n, c: a.c, joker: false, gosterge: ag }, { id: b.id, n: b.n, c: b.c, joker: false, gosterge: bg }], deger: 0 };
  }
  const r = a.joker ? b : a;
  return { tip: 'cift', taslar: [a, b].map(t => ({ id: t.id, n: r.n, c: r.c, joker: t.joker })), deger: 0 };
}

/** Taş bu pere eklenebilir mi? 'bas' | 'son' | null. Okey iki uca da gidebilir, tercih belirtilebilir. */
export function islenir(id, per, okey, tercih) {
  if (per.tip === 'cift') return null;
  const t = tas(id, okey);
  if (per.tip === 'grup') {
    if (per.taslar.length >= 4) return null;
    if (t.joker) return 'son';
    return t.n === per.taslar[0].n && !per.taslar.some(x => !x.joker && x.c === t.c) ? 'son' : null;
  }
  const lo = per.taslar[0].n - 1, hi = per.taslar[per.taslar.length - 1].n + 1, c = per.taslar[0].c;
  const bas = lo >= 1 && (t.joker || (t.c === c && t.n === lo));
  const son = hi <= 13 && (t.joker || (t.c === c && t.n === hi));
  if (bas && son) return tercih === 'bas' ? 'bas' : 'son';
  return bas ? 'bas' : son ? 'son' : null;
}

export function isle(id, per, okey, yer) {
  const t = tas(id, okey);
  if (per.tip === 'grup') {
    const taslar = [...per.taslar, { id, n: per.taslar[0].n, c: t.c, joker: t.joker }];
    // Gerçek renk gelince okeyin temsil ettiği renk boş kalana kayar.
    const bos = [0, 1, 2, 3].filter(c => !taslar.some(x => !x.joker && x.c === c));
    per.taslar = taslar.map(x => x.joker ? { ...x, c: bos.shift() } : x);
  } else if (yer === 'bas') per.taslar.unshift({ id, n: per.taslar[0].n - 1, c: per.taslar[0].c, joker: t.joker });
  else per.taslar.push({ id, n: per.taslar[per.taslar.length - 1].n + 1, c: per.taslar[0].c, joker: t.joker });
}

/** Bu taşla yerdeki okey alınabilir mi? Perdeki sırayı döndürür, yoksa -1. */
export function okeyAlinir(id, per, okey) {
  const t = tas(id, okey);
  if (t.joker) return -1;
  if (per.tip === 'cift') {
    const j = per.taslar.findIndex(x => x.joker), r = per.taslar.find(x => !x.joker);
    if (j < 0 || !r || r.n !== t.n || r.c !== t.c) return -1;
    return j;
  }
  if (per.tip === 'seri') return per.taslar.findIndex(x => x.joker && x.n === t.n && x.c === t.c);
  // Grupta okeyin hangi renk olduğu ancak dört taş tamamken belli olur.
  if (per.taslar.length < 4 || per.taslar[0].n !== t.n || per.taslar.some(x => !x.joker && x.c === t.c)) return -1;
  return per.taslar.findIndex(x => x.joker);
}

export const islekMi = (id, perler, okey, okeyAlma = true) => perler.some(p => islenir(id, p, okey) || (okeyAlma && okeyAlinir(id, p, okey) >= 0));

/**
 * Eldeki taşlardan toplamı en yüksek perleri bulur.
 * sart: mutlaka kullanılması istenen taşın kimliği.  bitir: okeyleri elde bırakmamayı da ödüllendirir.
 */
export function enIyiPerler(ids, okey, { sart = null, bitir = false } = {}) {
  const yer = Array.from({ length: 52 }, () => []), jok = [];
  for (const id of ids) {
    const t = tas(id, okey);
    if (t.joker) jok.push(id); else yer[(t.n - 1) * 4 + t.c].push(id);
  }
  let sartTip = -1;
  if (sart != null) {
    const t = tas(sart, okey);
    sartTip = (t.n - 1) * 4 + t.c;
    yer[sartTip].sort((a, b) => (b === sart) - (a === sart));
  }
  const say = yer.map(a => a.length), hafiza = new Map(), JB = bitir ? 60 : 0;
  const coz = (bas, j, f) => {
    while (bas < 52 && !say[bas]) bas++;
    if (bas >= 52) return { v: 0, m: null };
    const key = bas + '|' + say.slice(bas).join('') + j + f;
    const h = hafiza.get(key);
    if (h) return h;
    const n = (bas >> 2) + 1, c = bas & 3;
    say[bas]--;
    let best = { ...coz(bas, j, f), };
    say[bas]++;
    // per: tip numaraları, okey için -1; deger: masadaki toplam
    const dene = (per, deger) => {
      let nj = 0, f2 = f, b = 0;
      for (const p of per) if (p < 0) nj++; else { say[p]--; if (p === sartTip && !f2) { f2 = 1; b = 10000; } }
      const r = coz(bas, j - nj, f2), v = r.v + deger + b + nj * JB;
      for (const p of per) if (p >= 0) say[p]++;
      if (v > best.v) best = { v, m: { per, sonra: r.m } };
    };
    // Aynı sayı, farklı renk
    const d = [];
    for (let k = c + 1; k < 4; k++) if (say[bas - c + k]) d.push(bas - c + k);
    for (let mask = 0; mask < 1 << d.length; mask++) {
      const s = [bas, ...d.filter((_, i) => mask >> i & 1)];
      for (let nj = 0; nj <= j; nj++) {
        const L = s.length + nj;
        if (L >= 3 && L <= 4) dene([...s, ...Array(nj).fill(-1)], n * L);
      }
    }
    // Aynı renk, ardışık sayı
    const s = [bas]; let nj = 0, top = n;
    for (let k = n + 1; k <= 13 && s.length < 5; k++) {
      const p = (k - 1) * 4 + c;
      if (say[p]) s.push(p); else if (nj < j) { s.push(-1); nj++; } else break;
      top += k;
      if (s.length >= 3) dene([...s], top);
    }
    // 13'e dayanan seride artan okey başa gelir
    if (n + s.length - 1 === 13) for (let k = 1, v = top; k <= j - nj && n - k >= 1; k++) {
      v += n - k;
      if (s.length + k >= 3) dene([...Array(k).fill(-1), ...s], v);
    }
    hafiza.set(key, best);
    return best;
  };
  const r = coz(0, jok.length, 0);
  const el = yer.map(a => [...a]), jk = [...jok], perler = [];
  for (let m = r.m; m; m = m.sonra) perler.push(m.per.map(p => p < 0 ? jk.shift() : el[p].shift()));
  const deger = perler.reduce((a, p) => a + perMi(p, okey).deger, 0);
  return { perler, deger, sartOldu: sart == null || perler.some(p => p.includes(sart)) };
}

/** Eldeki en çok çift. Okeyler ve gösterge eşi en yüksek tek taşla eşlenir. */
export function enIyiCiftler(ids, okey, { sart = null, gosterge = null } = {}) {
  const m = new Map(), jok = [], gost = [], ciftler = [];
  for (const id of ids) {
    const t = tas(id, okey);
    if (t.joker) { jok.push(id); continue; }
    if (gostergeEsiMi(id, gosterge, okey)) { gost.push(id); continue; }
    const k = t.n * 4 + t.c;
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(id);
  }
  const tek = [];
  // Sahte okey dahil aynı kimlikten en fazla iki taş çift olur, artan teke düşer.
  for (const a of m.values()) { while (a.length >= 2) ciftler.push([a.shift(), a.shift()]); tek.push(...a); }
  tek.sort((a, b) => (b === sart) - (a === sart) || tas(b, okey).n - tas(a, okey).n);
  while (gost.length && tek.length) ciftler.push([gost.shift(), tek.shift()]);
  while (jok.length && tek.length) ciftler.push([tek.shift(), jok.shift()]);
  while (gost.length && jok.length) ciftler.push([gost.shift(), jok.shift()]);
  return { ciftler, sartOldu: sart == null || ciftler.some(p => p.includes(sart)) };
}
