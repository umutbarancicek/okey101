import test from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../public/kurallar.js';
import * as O from '../oyun.js';

const okey = { n: 5, c: 0 };                       // kırmızı 5
const T = (c, n, k = 0) => c * 26 + k * 13 + n - 1; // renk, sayı, kopya
const J = T(0, 5), J2 = T(0, 5, 1), SAHTE = 104;

test('perler', () => {
  assert.equal(K.perMi([T(1, 1), T(1, 2), T(1, 3)], okey).deger, 6);
  assert.equal(K.perMi([T(1, 12), T(1, 13), T(1, 1)], okey), null, '12-13-1 olmaz');
  assert.equal(K.perMi([T(0, 7), T(1, 7), T(2, 7), T(3, 7)], okey).deger, 28);
  assert.equal(K.perMi([T(1, 7), T(1, 7, 1), T(2, 7)], okey), null, 'aynı renk iki kez olmaz');
  assert.equal(K.perMi([T(1, 7), J, T(1, 9)], okey).deger, 24);
  assert.equal(K.perMi([T(1, 12), T(1, 13), J], okey).deger, 36, 'okey başa kayar');
  assert.equal(K.perMi([J, T(1, 7), T(1, 8)], okey).taslar[0].n, 6);
  assert.equal(K.perMi([T(1, 7), T(1, 8), J], okey).taslar[2].n, 9);
  assert.equal(K.perMi([T(0, 4), SAHTE, T(0, 6)], okey).deger, 15, 'sahte okey = kırmızı 5');
  assert.equal(K.perMi([T(1, 4), SAHTE, T(1, 6)], okey), null, 'sahte okey joker değil');
  assert.equal(K.perMi([T(1, 4), T(1, 5)], okey), null);
  assert.equal(K.perMi([T(1, 4), J, J2, T(1, 8)], okey), null);
});

test('çiftler', () => {
  assert.ok(K.ciftMi([T(1, 4), T(1, 4, 1)], okey));
  assert.ok(K.ciftMi([T(1, 4), J], okey));
  assert.ok(K.ciftMi([104, 105], okey));
  assert.equal(K.ciftMi([T(1, 4), T(2, 4)], okey), null);
});

test('işleme ve okey alma', () => {
  const p = { tip: 'seri', ...K.perMi([T(1, 7), J, T(1, 9)], okey) };
  assert.equal(K.islenir(T(1, 6), p, okey), 'bas');
  assert.equal(K.islenir(T(1, 10), p, okey), 'son');
  assert.equal(K.islenir(T(2, 10), p, okey), null);
  assert.equal(K.okeyAlinir(T(1, 8), p, okey), 1);
  const g = K.perMi([T(1, 9), T(2, 9), J], okey);
  assert.equal(K.okeyAlinir(T(0, 9), g, okey), -1, 'üçlü grupta renk belli değil');
  assert.equal(K.islenir(T(0, 9), g, okey), 'son');
  K.isle(T(0, 9), g, okey, 'son');
  assert.equal(g.taslar.find(t => t.joker).c, 3);
  assert.equal(K.okeyAlinir(T(3, 9), g, okey), 2);
  assert.equal(K.islenir(T(3, 9), g, okey), null, 'dörtlü grup dolu');
  // Çifte okey ile açıldıysa eş taşla yerdeki okey alınabilir
  const cf = { no: 9, s: 1, ...K.ciftMi([T(2, 13), J], okey) };
  const cfCopy = (s = 1) => ({ ...cf, s, taslar: cf.taslar.map(x => ({ ...x })) });
  assert.equal(K.okeyAlinir(T(2, 13, 1), cf, okey), 1);
  assert.equal(K.okeyAlinir(T(0, 13), cf, okey), -1);
  assert.equal(K.okeyAlinir(J2, cf, okey), -1);
  assert.equal(K.islekMi(T(2, 13, 1), [cf], okey, true), true);
  assert.equal(K.islekMi(T(2, 13, 1), [cf], okey, false), false);
  const g2 = kur({ okeyAlma: true, cezali: true }, [[T(2, 13, 1), T(0, 1)], [T(0, 2)], [T(0, 3)], [T(0, 4)]]);
  g2.acti = ['seri', 'cift', null, null]; g2.perler = [cfCopy(1)];
  g2.kayit = JSON.stringify({ eller: g2.eller, perler: g2.perler, perNo: 9, acti: g2.acti, acislar: g2.acislar, yandan: null, faul: g2.faul });
  O.tasIsle(g2, 0, T(2, 13, 1), 9);
  assert.ok(g2.eller[0].includes(J), 'okey ele geçmeli');
  assert.equal(g2.perler[0].taslar.every(t => !t.joker), true, 'çiftte okey kalmamalı');
  assert.equal(g2.faul[1], 101, 'yerden okeyi alınan kişiye +101 ceza yazılmalı');
  O.geriAl(g2, 0);
  assert.equal(g2.faul[1], 0, 'geri alınca okey alınma cezası da kalkmalı');
  // Cezasız masada okey alınma cezası yazmaz
  const g3 = kur({ okeyAlma: true, cezali: false }, [[T(2, 13, 1), T(0, 1)], [T(0, 2)], [T(0, 3)], [T(0, 4)]]);
  g3.acti = ['seri', 'cift', null, null]; g3.perler = [cfCopy(1)];
  O.tasIsle(g3, 0, T(2, 13, 1), 9);
  assert.equal(g3.faul[1], 0);
  // Kendi okeyini geri alırken ceza yazmaz
  const g4 = kur({ okeyAlma: true, cezali: true }, [[T(2, 13, 1), T(0, 1)], [T(0, 2)], [T(0, 3)], [T(0, 4)]]);
  g4.acti = ['cift', null, null, null]; g4.perler = [cfCopy(0)];
  O.tasIsle(g4, 0, T(2, 13, 1), 9);
  assert.equal(g4.faul[0], 0);
});

// Küçük ellerde kaba kuvvetle karşılaştır
function kaba(ids) {
  if (ids.length < 3) return 0;
  const [a, ...r] = ids; let best = kaba(r);
  for (let m = 0; m < 1 << r.length; m++) {
    const s = [a], k = []; r.forEach((x, i) => (m >> i & 1 ? s : k).push(x));
    if (s.length < 3 || s.length > 5) continue;
    // sıraya bağlı okey yerleşimi için en iyi dizilim
    const js = s.filter(x => K.tas(x, okey).joker), n = s.filter(x => !js.includes(x)).sort((x, y) => K.tas(x, okey).n - K.tas(y, okey).n);
    const p = K.perMi([...n, ...js], okey);
    if (p) best = Math.max(best, p.deger + kaba(k));
  }
  return best;
}
test('çözücü kaba kuvvetle aynı sonucu verir', () => {
  let s = 7; const rnd = n => (s = (s * 1103515245 + 12345) % 2147483648) % n;
  for (let i = 0; i < 400; i++) {
    const el = new Set(i % 2 ? [J] : i % 3 ? [J, J2] : []);
    while (el.size < 10) { const n = 1 + rnd(13), c = rnd(i % 4 ? 2 : 4); el.add(T(c, i % 5 ? 6 + n % 8 : n, rnd(2))); }
    const a = [...el];
    assert.equal(K.enIyiPerler(a, okey).deger, kaba(a), a.map(x => K.tasAdi(x, okey)).join(', '));
  }
});

function kur(ayar, eller) {
  const g = O.yeniOyun({ esli: false, ...ayar });
  g.okey = okey; g.eller = eller.map(x => [...x]); g.sira = 0; g.asama = 'oyna'; g.deste = [T(3, 1), T(3, 2)]; g.kayit = JSON.stringify({ eller: g.eller, perler: [], perNo: 0, acti: g.acti, acislar: [], yandan: null });
  return g;
}
const AC = [[T(1, 11), T(1, 12), T(1, 13)], [T(2, 11), T(2, 12), T(2, 13)], [T(3, 9), T(3, 10), T(3, 11)]]; // 102
const D = () => [[], [T(0, 1), T(0, 2)], [T(0, 3)], [T(0, 4)]];

test('açma barajı, tek taş kuralı ve geri alma', () => {
  const e = D(); e[0] = [...AC.flat(), T(0, 9), T(0, 10)];
  const g = kur({}, e);
  assert.throws(() => O.indir(g, 0, 'seri', AC.slice(0, 2)), /101 gerekiyor/);
  assert.throws(() => O.tasIsle(g, 0, T(0, 9), 1), /açmadan/);
  O.indir(g, 0, 'seri', AC);
  assert.equal(g.acti[0], 'seri');
  O.geriAl(g, 0);
  assert.equal(g.acti[0], null); assert.equal(g.eller[0].length, 11); assert.equal(g.perler.length, 0);
});

test('puanlar: elden, okeyle, çiftle, açmış ve açmamış', () => {
  let e = D(); e[0] = [...AC.flat(), T(0, 9)];
  let g = kur({}, e); O.indir(g, 0, 'seri', AC); O.at(g, 0, T(0, 9));
  assert.deepEqual(g.sonuc.satir.map(x => x.puan), [-202, 404, 404, 404]);
  e = D(); e[0] = [...AC.flat(), J];
  g = kur({}, e); O.indir(g, 0, 'seri', AC); O.at(g, 0, J);
  assert.deepEqual(g.sonuc.satir.map(x => x.puan), [-404, 808, 808, 808]);
  e = D(); e[0] = [T(0, 9)]; e[3] = [J, T(0, 3)];
  g = kur({}, e); g.acti = ['seri', 'seri', 'cift', 'seri']; g.oncekiAcis = true; g.faul[1] = 101; O.at(g, 0, T(0, 9));
  assert.deepEqual(g.sonuc.satir.map(x => x.puan), [-101, 3 + 101, 6, 104]);
  e = D(); e[0] = [J];
  g = kur({}, e); g.acti = ['cift', 'seri', 'cift', null]; g.oncekiAcis = true; O.at(g, 0, J);
  assert.deepEqual(g.sonuc.satir.map(x => x.puan), [-404, 12, 24, 808]);
  e = D(); e[0] = [T(0, 9)];
  g = kur({ esli: true }, e); g.acti = ['seri', 'seri', null, null]; g.oncekiAcis = true; g.faul[2] = 101; O.at(g, 0, T(0, 9));
  assert.deepEqual(g.sonuc.satir.map(x => x.puan), [-101, 3, 0, 202], 'eşi bitiren yazmaz');
});

test('yerde okey yerine konan taş da işlek sayılır ve +101 ceza yer', () => {
  const sari10 = T(3, 10);
  const g = kur({ cezali: true, okeyAlma: true }, [[sari10, T(0, 1)], [T(0, 2)], [T(0, 3)], [T(0, 4)]]);
  g.acti = ['seri', 'seri', null, null];
  g.perler = [{ no: 1, s: 1, ...K.perMi([T(3, 9), J, T(3, 11), T(3, 12)], okey) }];
  assert.equal(K.islekMi(sari10, g.perler, okey, true), true);
  assert.equal(K.islekMi(sari10, g.perler, okey, false), false);
  O.at(g, 0, sari10);
  assert.equal(g.faul[0], 101);
});

test('yandan taş alıp açarsa atan kişi +101 ceza yer; geri alınca ceza kalkar', () => {
  const e = D(); e[0] = [T(3, 9), T(0, 8)];
  e[1] = [T(1, 11), T(1, 12), T(1, 13), T(2, 11), T(2, 12), T(2, 13), T(3, 10), T(3, 11), T(0, 2)];
  const g = kur({ cezali: true }, e);
  O.at(g, 0, T(3, 9));
  O.yandanAl(g, 1);
  O.indir(g, 1, 'seri', [[T(1, 11), T(1, 12), T(1, 13)], [T(2, 11), T(2, 12), T(2, 13)], [T(3, 9), T(3, 10), T(3, 11)]]);
  assert.equal(g.faul[0], 101);
  O.geriAl(g, 1);
  assert.equal(g.faul[0], 0);
  // Cezasız masada ceza yazmaz
  const g2 = kur({ cezali: false }, e);
  O.at(g2, 0, T(3, 9));
  O.yandanAl(g2, 1);
  O.indir(g2, 1, 'seri', [[T(1, 11), T(1, 12), T(1, 13)], [T(2, 11), T(2, 12), T(2, 13)], [T(3, 9), T(3, 10), T(3, 11)]]);
  assert.equal(g2.faul[0], 0);
});

test('gösterge yanına 1 taş konarak çift sayılır ve çift açılabilir', () => {
  const gost = T(0, 4), gostEsi = T(0, 4, 1); // okey kırmızı 5, gösterge kırmızı 4
  assert.equal(K.gostergeEsiMi(gostEsi, gost, okey), true);
  assert.equal(K.gostergeEsiMi(T(1, 4), gost, okey), false);
  assert.equal(K.ciftMi([gostEsi], okey, gost), null, 'tek başına olmaz, yanına 1 taş gerekir');
  assert.ok(K.ciftMi([gostEsi, T(2, 13)], okey, gost));
  assert.equal(K.ciftMi([gostEsi, T(2, 13)], okey, null), null);
  const ciftler = [[T(1, 1), T(1, 1, 1)], [T(1, 2), T(1, 2, 1)], [T(1, 3), T(1, 3, 1)], [T(1, 6), T(1, 6, 1)], [gostEsi, T(2, 13)]];
  const e = D(); e[0] = [...ciftler.flat(), T(2, 9)];
  const g = kur({}, e); g.gosterge = gost; g.gostergeCiftId = gostEsi;
  assert.equal(K.enIyiCiftler(ciftler.flat(), okey, { gosterge: gost }).ciftler.length, 5);
  assert.equal(K.enIyiCiftler([...ciftler.flat(), J, T(2, 9)], okey, { gosterge: gost }).ciftler.length, 6);
  O.indir(g, 0, 'cift', ciftler);
  assert.equal(g.acti[0], 'cift');

  // Gösterge atılıp yerden alınırsa çift olma özelliğini kaybeder
  const gAt = kur({}, [[gostEsi, T(0, 1)], [...ciftler.slice(0, 4).flat(), T(2, 13)], [T(0, 3)], [T(0, 4)]]);
  gAt.gosterge = gost; gAt.gostergeCiftId = gostEsi;
  O.at(gAt, 0, gostEsi);
  assert.equal(gAt.gostergeCiftId, null);
  O.yandanAl(gAt, 1);
  assert.throws(() => O.indir(gAt, 1, 'cift', ciftler), /Geçersiz çift/);

  // Sonradan desteden çekilen gösterge de çift olmaz
  const gCek = kur({}, [[T(0, 1), T(0, 2)], [...ciftler.slice(0, 4).flat(), T(2, 13)], [T(0, 3)], [T(0, 4)]]);
  gCek.gosterge = gost; gCek.gostergeCiftId = null; gCek.deste = [T(3, 1), gostEsi];
  O.at(gCek, 0, T(0, 1));
  O.cek(gCek, 1);
  assert.throws(() => O.indir(gCek, 1, 'cift', ciftler), /Geçersiz çift/);
});

test('cezalar: okey ve işlek taş atmak', () => {
  let e = D(); e[0] = [...AC.flat(), T(1, 10), J, T(0, 9)];
  let g = kur({}, e); O.indir(g, 0, 'seri', AC); O.at(g, 0, T(1, 10)); assert.equal(g.faul[0], 101);
  g = kur({}, e); O.at(g, 0, J); assert.equal(g.faul[0], 101); assert.throws(() => O.yandanAl(g, 1), /okey/);
  g = kur({ cezali: false }, e); O.at(g, 0, J); assert.equal(g.faul[0], 0);
});

test('yandan alınan taş kullanılmadan atılamaz', () => {
  const e = D(); e[0] = [T(0, 9), T(0, 10)];
  const g = kur({}, e); O.at(g, 0, T(0, 9)); O.yandanAl(g, 1);
  assert.throws(() => O.at(g, 1, T(0, 1)), /geri bırak/);
  O.geriBirak(g, 1); assert.throws(() => O.yandanAl(g, 1), /Desteden/);
  O.cek(g, 1); O.at(g, 1, T(0, 1)); assert.equal(g.sira, 2);
});

test('katlamalı baraj, tekli ve eşli (rahat / zor)', () => {
  // Eşli rahat: eş açınca 101 yeter, rakip geçmek zorunda
  const rahat = O.yeniOyun({ esli: true, katlamali: true, zorKatlama: false });
  rahat.acislar = [{ s: 0, tur: 'seri', deger: 120 }]; rahat.acti[0] = 'seri';
  assert.deepEqual(O.baraj(rahat, 1), { seri: 121, cift: 5 });
  assert.deepEqual(O.baraj(rahat, 2), { seri: 101, cift: 5 });

  // Eşli zor (varsayılan): eşinin elini de geçmek gerekir
  const zor = O.yeniOyun({ esli: true, katlamali: true });
  assert.equal(zor.ayar.zorKatlama, true);
  zor.acislar = [{ s: 0, tur: 'seri', deger: 120 }, { s: 1, tur: 'cift', deger: 6 }];
  zor.acti[0] = 'seri'; zor.acti[1] = 'cift';
  assert.deepEqual(O.baraj(zor, 2), { seri: 121, cift: 7 });
  assert.deepEqual(O.baraj(zor, 3), { seri: 121, cift: 7 });

  // Tekli katlamalı: herkes en yüksek açışı geçmek zorunda
  const tekli = O.yeniOyun({ esli: false, katlamali: true, zorKatlama: false });
  tekli.acislar = [{ s: 0, tur: 'seri', deger: 115 }]; tekli.acti[0] = 'seri';
  assert.deepEqual(O.baraj(tekli, 2), { seri: 116, cift: 5 });

  // Yardımlı / yardımsız ayar temizleme
  assert.equal(O.ayarTemizle({}).yardimli, true);
  assert.equal(O.ayarTemizle({ yardimli: false }).yardimli, false);
  assert.equal(O.ayarTemizle({ yardimli: 'x' }).yardimli, true);
});

test('dört çift eli iptal eder, dağıtan ve el numarası değişmez', () => {
  const e = D(); e[0] = [1, 2, 3, 6, 7].flatMap(n => [T(1, n), T(1, n, 1)]).concat(T(0, 9));
  const g = kur({}, e); g.acti = [null, 'cift', 'cift', 'cift'];
  const d = g.dagitan;
  O.indir(g, 0, 'cift', [1, 2, 3, 6, 7].map(n => [T(1, n), T(1, n, 1)]));
  assert.ok(g.sonuc.iptal); O.sonrakiEl(g);
  assert.equal(g.elNo, 1); assert.equal(g.dagitan, d); assert.equal(g.tablo.length, 0);
});

test('bilgisayarlar arası maçlar: taş kaybolmaz, takılmaz', () => {
  const ist = { el: 0, bitis: 0, deste: 0, acan: 0, iptal: 0, cift: 0, ceza: 0, okeyal: 0, enYavas: 0 };
  for (let m = 0; m < 150; m++) {
    const g = O.yeniOyun({ esli: m % 2 === 0, katlamali: m % 3 === 0, cezali: m % 5 !== 0, okeyAlma: m % 4 !== 0, el: 5 });
    let adim = 0;
    while (!g.bitti || !g.sonuc) {
      assert.ok(++adim < 5000, 'takıldı');
      if (g.sonuc) { if (g.sonuc.iptal) ist.iptal++; O.sonrakiEl(g); continue; }
      const t0 = performance.now(), no = g.olayNo;
      if (Math.random() < .03) O.sureDoldu(g, g.sira); else O.botHamle(g, g.sira);
      ist.enYavas = Math.max(ist.enYavas, performance.now() - t0);
      for (const o of g.olay) if (o.no > no) { if (o.tur === 'ceza') ist.ceza++; if (o.tur === 'okeyal') ist.okeyal++; }
      const hepsi = [g.gosterge, ...g.deste, ...g.eller.flat(), ...g.atik.flat(), ...g.perler.flatMap(p => p.taslar.map(t => t.id))];
      assert.equal(hepsi.length, 106); assert.equal(new Set(hepsi).size, 106);
      for (const p of g.perler) assert.ok((p.tip === 'cift' ? K.ciftMi : K.perMi)(p.taslar.map(t => t.id), g.okey, p.taslar.some(t => t.gosterge) ? g.gosterge : null), 'masada bozuk per');
      if (g.sonuc && !g.sonuc.iptal) { ist.el++; g.sonuc.bitiren == null ? ist.deste++ : ist.bitis++; ist.acan += g.acti.filter(Boolean).length; ist.cift += g.acti.filter(a => a === 'cift').length; }
    }
    assert.equal(g.tablo.length, 5);
  }
  console.log(ist);
});
