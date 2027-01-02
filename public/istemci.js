import { tas, tasAdi, perMi, ciftMi, islenir, okeyAlinir, islekMi, gostergeEsiMi, enIyiPerler, enIyiCiftler } from '/kurallar.js';

const $ = (q, k = document) => k.querySelector(q), $$ = (q, k = document) => [...k.querySelectorAll(q)];
const kok = $('#kok'), pencere = $('#pencere');
const kac = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const depo = {
  al(k, d = null) { try { const v = localStorage.getItem('o101:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  koy(k, v) { try { localStorage.setItem('o101:' + k, JSON.stringify(v)); } catch { /* gizli sekme */ } },
  sil(k) { try { localStorage.removeItem('o101:' + k); } catch { /* gizli sekme */ } },
};
const HAZIR = ['Hadi be!', 'Eline sağlık', 'Çaylar benden', 'Yok artık', 'Taş gelmiyor', 'Az kaldı'];
const katlamaMetin = a => !a.katlamali ? 'katlamasız' : a.esli ? (a.zorKatlama !== false ? 'zor katlamalı' : 'katlamalı (eşte 101)') : 'katlamalı';
const AYAR_METIN = a => [a.esli ? 'Eşli' : 'Tekli', katlamaMetin(a), a.yardimli !== false ? 'yardımlı' : 'yardımsız', `${a.el} el`, a.sure ? `${a.sure} sn` : 'süresiz', a.cezali ? 'cezalı' : 'cezasız'].join(', ');

let D = null, sohbetler = [], sohbetAcik = false, okunmadi = 0, balon = {}, ses = depo.al('ses', true), ortam = false, ortamSes = null;
let masaKod = /^\/m\/([A-Za-z0-9]{5})$/.exec(location.pathname)?.[1].toUpperCase() || null;
let raf = [], rafKey = '', secili = null, sonOlay = 0, bitis = 0, suruk = null, bekleyen = false, sonucGoster = '', eskiMasa = new Set(), uyarildi = -1;
let tersOkey = new Set(), cevrilenId = null, sonBaslaSn = -1;

// ---------- Bağlantı ----------
let ws, deneme = 0;
function baglan() {
  ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
  ws.onopen = () => {
    deneme = 0; $('#kopuk').hidden = true;
    if (masaKod) gonder('bak', { kod: masaKod, anahtar: depo.al('masa:' + masaKod) }); else if (!D && !$('#kur')) girisCiz();
  };
  ws.onmessage = e => { const d = JSON.parse(e.data); (GELEN[d.t] || (() => {}))(d); };
  ws.onclose = () => { $('#kopuk').hidden = false; setTimeout(baglan, Math.min(5000, 400 * 2 ** deneme++)); };
}
function gonder(t, d = {}) { if (ws?.readyState === 1) ws.send(JSON.stringify({ t, ...d })); else bildir('Bağlantı yok, birazdan tekrar dene.'); }
setInterval(() => { if (ws?.readyState === 1) ws.send('{"t":"nabiz"}'); }, 25000);

const GELEN = {
  oturdu(d) {
    masaKod = d.kod; depo.koy('masa:' + d.kod, d.anahtar); sohbetler = d.sohbet; okunmadi = 0;
    if (location.pathname !== '/m/' + d.kod) history.replaceState(null, '', '/m/' + d.kod);
  },
  masa(d) { D = null; davetCiz(d); },
  durum(d) {
    const once = D; D = d; bitis = d.kalan ? performance.now() + d.kalan : 0;
    olaylar(once);
    if (suruk) { bekleyen = true; return; }
    ciz();
  },
  sohbet(d) {
    sohbetler.push(d); if (sohbetler.length > 60) sohbetler.shift();
    if (d.s != null) {
      balon[d.s] = { metin: d.metin, son: performance.now() + 5000 }; setTimeout(balonCiz, 5100); balonCiz();
      if (!sohbetAcik && d.s !== D?.ben) { okunmadi++; tin(660, .05); }
    }
    sohbetCiz();
  },
  bilgi(d) { bildir(d.metin); },
  ayrildi(d) { ortam = false; ortamSes?.pause(); depo.sil('masa:' + masaKod); D = null; masaKod = null; history.replaceState(null, '', '/'); if (pencere.open) pencere.close(); girisCiz(); if (d.neden) bildir(d.neden); },
  hata(d) {
    bildir(d.metin, 'hata');
    if (d.kod === 'yok') { depo.sil('masa:' + masaKod); masaKod = null; D = null; history.replaceState(null, '', '/'); girisCiz(); }
  },
};

// ---------- Ses ve bildirim ----------
let ac;
function tin(f, sure = .08, tur = 'sine', g = .12) {
  if (!ses) return;
  try {
    ac ||= new AudioContext(); if (ac.state === 'suspended') ac.resume();
    const o = ac.createOscillator(), k = ac.createGain(), t = ac.currentTime;
    o.type = tur; o.frequency.setValueAtTime(f, t); k.gain.setValueAtTime(g, t); k.gain.exponentialRampToValueAtTime(.0001, t + sure);
    o.connect(k).connect(ac.destination); o.start(t); o.stop(t + sure);
  } catch { /* ses yoksa sessiz */ }
}
const tak = () => { tin(1500, .03, 'triangle', .2); tin(320, .05, 'square', .05); };
function bildir(metin, tur = '') {
  const e = document.createElement('div'); e.className = 'bil ' + tur; e.textContent = metin;
  const k = $('#bildirim'); k.append(e); while (k.children.length > 2) k.firstChild.remove();
  setTimeout(() => e.remove(), tur === 'hata' ? 4500 : 3200);
}
function olaylar(once) {
  const g = D.oyun; if (!g) { sonOlay = 0; return; }
  if (!once?.oyun) { sonOlay = g.olay.at(-1)?.no || 0; }
  for (const o of g.olay) {
    if (o.no <= sonOlay) continue; sonOlay = o.no;
    const kim = o.s == null ? '' : o.s === D.ben ? 'Sen' : D.koltuk[o.s].ad;
    if (['at', 'cek', 'yandan', 'isle', 'indir'].includes(o.tur)) tak();
    if (o.tur === 'ac') { tak(); setTimeout(tak, 90); setTimeout(tak, 170); }
    if (['ac', 'ceza', 'okeyal', 'sure', 'yandan'].includes(o.tur)) bildir(kim ? `${kim}: ${o.metin}` : o.metin, o.tur === 'ceza' ? 'ceza' : '');
  }
  if (once?.evre === 'basliyor' && D.evre === 'oyun') { tak(); setTimeout(tak, 90); setTimeout(tak, 170); }
  const benim = g.sira === D.ben && !g.sonuc && g.asama === 'cek', onceBenim = once?.oyun && once.oyun.sira === D.ben && !once.oyun.sonuc && once.oyun.elNo === g.elNo;
  if (benim && !onceBenim) { tin(784, .12); setTimeout(() => tin(1047, .18), 110); navigator.vibrate?.(60); }
  document.title = g.sira === D.ben && !g.sonuc ? 'Sıra sende | 101 Okey' : '101 Okey';
}

// ---------- Taş çizimi ----------
const SEKIL = ['<circle cx="6" cy="6" r="4"/>', '<path d="M6 1.4 10.6 6 6 10.6 1.4 6z"/>', '<path d="M6 1.6 10.8 10H1.2z"/>', '<rect x="2" y="2" width="8" height="8"/>'];
const YILDIZ = '<svg class="yildiz" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 1.8 3.1 6.6 7.1 1-5.2 5 1.3 7.2L12 18.1l-6.3 3.5L7 14.4l-5.2-5 7.1-1z"/></svg>';
const SAHTE_IMG = '<img class="sahte-img" src="/sahte-okey.png" alt="" draggable="false">';
const TERS_DESEN = '<svg class="ters-desen" viewBox="0 0 44 60" aria-hidden="true"><rect x="4" y="4" width="36" height="52" rx="4" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".42"/><rect x="7" y="7" width="30" height="46" rx="2.5" fill="none" stroke="currentColor" stroke-width=".9" stroke-dasharray="2.6 2.2" opacity=".32"/><circle cx="22" cy="30" r="10.5" fill="none" stroke="currentColor" stroke-width="1.4" opacity=".3"/><path d="m22 22 2.2 4.8 5.2.7-3.8 3.6.9 5.2L22 33.8l-4.5 2.5.9-5.2-3.8-3.6 5.2-.7z" fill="currentColor" opacity=".34"/></svg>';
function tasHtml(id, okey, { sinif = '', yerine = null, attr = '', ters = false, gosterge = null, ipucuMetin = null } = {}) {
  const t = okey ? tas(id, okey) : tas(id, { n: 0, c: 0 });
  const n = yerine ? yerine.n : t.n, c = yerine ? yerine.c : t.c, joker = okey && t.joker;
  const gost = okey && gosterge != null && gostergeEsiMi(id, gosterge, okey);
  const yerineAd = yerine && joker ? tasAdi((yerine.c * 26) + yerine.n - 1, { n: 0, c: 9 }) : '';
  if (joker && ters) {
    const adT = yerineAd ? `Okey (${yerineAd} yerine)` : 'Okey (ters dönük)';
    const ip = ipucuMetin ?? (yerineAd ? `Okey (${yerineAd} yerine)` : attr ? 'Çift tıkla veya sağ tıkla: düz çevir' : 'Okey');
    return `<span class="tas joker ters ${sinif}" ${attr} title="${ip}" role="img" aria-label="${adT}">${TERS_DESEN}</span>`;
  }
  const ad = okey ? tasAdi(id, okey) + (yerineAd ? `, ${yerineAd} yerine` : '') + (gost ? ', gösterge' : '') : '';
  const sahteYerine = t.sahte && okey ? tasAdi(id101(c, n), { n: 0, c: 9 }) : '';
  const ipucu = ipucuMetin ?? (t.sahte ? `Sahte okey${sahteYerine ? ` (${sahteYerine})` : ''}` : gost ? 'Gösterge (yanına 1 taş koyarak çift açabilirsin)' : joker && attr ? 'Çift tıkla veya sağ tıkla: ters çevir' : '');
  const rozet = gost ? '<i class="g-rozet" aria-hidden="true">G</i>' : '';
  const ic = t.sahte ? SAHTE_IMG : `${rozet}<b>${n}</b>${joker ? YILDIZ : `<svg class="sekil" viewBox="0 0 12 12" aria-hidden="true">${SEKIL[c]}</svg>`}`;
  return `<span class="tas r${c} ${joker ? 'joker' : ''} ${t.sahte ? 'sahte' : ''} ${gost ? 'gosterge-tas' : ''} ${sinif}" ${attr} ${ipucu ? `title="${ipucu}"` : ''} role="img" aria-label="${ad}">${ic}</span>`;
}
const id101 = (c, n) => c * 26 + n - 1;

// ---------- Giriş ekranları ----------
const secenek = (ad, etiket, liste, deger, sinif = '', gizli = false) => `<fieldset class="${sinif}" ${gizli ? 'hidden' : ''}><legend>${etiket}</legend><div class="sec">${liste.map(([v, m]) => `<label><input type="radio" name="${ad}" value="${v}" ${v === deger ? 'checked' : ''}><span>${m}</span></label>`).join('')}</div></fieldset>`;
const ayarForm = a => secenek('esli', 'Oyun', [[true, 'Eşli (2’ye 2)'], [false, 'Tekli']], a.esli)
  + secenek('el', 'El sayısı', [[1, '1'], [3, '3'], [5, '5'], [7, '7'], [11, '11']], a.el)
  + secenek('sure', 'Hamle süresi', [[30, '30 sn'], [45, '45 sn'], [60, '60 sn'], [90, '90 sn'], [0, 'Süresiz']], a.sure)
  + secenek('katlamali', 'El açma barajı', [[false, 'Hep 101'], [true, 'Katlamalı']], a.katlamali)
  + secenek('zorKatlama', 'Katlama kuralı (eşli)', [[true, 'Zor katlamalı (eş dahil)'], [false, 'Eş açınca 101 yeter']], a.zorKatlama !== false, 'katlama-ek', !(a.katlamali && a.esli))
  + secenek('yardimli', 'Oyun yardımı', [[true, 'Yardımlı'], [false, 'Yardımsız']], a.yardimli !== false)
  + secenek('cezali', 'Okey ve işlek taş atana', [[true, '101 ceza'], [false, 'Ceza yok']], a.cezali)
  + secenek('okeyAlma', 'Yerdeki okeyi alma', [[true, 'Var'], [false, 'Yok']], a.okeyAlma);
const ayarOku = f => Object.fromEntries([...new FormData(f)].filter(([k]) => k !== 'ad').map(([k, v]) => [k, v === 'true' ? true : v === 'false' ? false : +v]));
const ayarGizle = f => { const a = ayarOku(f), ek = $('.katlama-ek', f); if (ek) ek.hidden = !(a.katlamali && a.esli); };
const VARS = { esli: true, katlamali: false, zorKatlama: true, yardimli: true, cezali: true, okeyAlma: true, el: 5, sure: 60 };

const baslik = `<div class="vitrin" aria-hidden="true"><div class="istaka">${[[0, 1, 0], [1, 0, 0], [0, 1, 0], [], [2, 7, 0], [2, 8, 0], [2, 9, 0], [], [0, 12, 0], [1, 12, 0], [3, 12, 0]].map((x, i) => !x.length ? '<i></i>' : i === 1 ? '<span class="tas r1"><b>0</b><svg class="sekil" viewBox="0 0 12 12"><path d="M6 1.4 10.6 6 6 10.6 1.4 6z"/></svg></span>' : tasHtml(id101(x[0], x[1]))).join('')}</div></div>`;
function girisCiz() {
  document.body.className = 'giris'; document.title = '101 Okey';
  kok.innerHTML = `${baslik}<div class="on"><h1>101 Okey</h1><p class="alt">Masayı kur, linki arkadaşlarına yolla. Üye olmak yok, eksik kişinin yerine bilgisayar oturur.</p>
  <form id="kur"><label class="alan">Adın<input name="ad" id="ad" maxlength="14" autocomplete="nickname" required value="${kac(depo.al('ad', ''))}"></label>
  <details><summary>Masa ayarları <span id="ozet">${AYAR_METIN(depo.al('ayar', VARS))}</span></summary>${ayarForm({ ...VARS, ...depo.al('ayar', {}) })}</details>
  <button class="ana">Masa kur</button></form>
  <form id="kodla" class="satir"><label class="alan">Masa kodun varsa<input name="kod" id="kod" maxlength="5" autocapitalize="characters" autocomplete="off" placeholder="K7RMP"></label><button>Masaya git</button></form>
  <button class="link" data-is="kurallar">Kuralları oku</button></div>`;
  $('#kur').oninput = () => { ayarGizle($('#kur')); $('#ozet').textContent = AYAR_METIN(ayarOku($('#kur'))); };
  $('#kur').onsubmit = e => { e.preventDefault(); const ad = $('#ad').value.trim(), ayar = ayarOku(e.target); if (!ad) return; depo.koy('ad', ad); depo.koy('ayar', ayar); gonder('kur', { ad, ayar }); };
  $('#kodla').onsubmit = e => { e.preventDefault(); const k = $('#kod').value.trim().toUpperCase(); if (k.length !== 5) return bildir('Masa kodu beş karakter.', 'hata'); masaKod = k; history.replaceState(null, '', '/m/' + k); gonder('bak', { kod: k, anahtar: depo.al('masa:' + k) }); };
}
function davetCiz(d) {
  document.body.className = 'giris';
  const var_ = d.koltuk.filter(k => k && !k.bot).map(k => k.ad);
  kok.innerHTML = `${baslik}<div class="on"><h1>${kac(var_[0] || 'Bir arkadaşın')} seni masaya çağırıyor</h1>
  <p class="alt">${AYAR_METIN(d.ayar)}.${var_.length > 1 ? ` Masadakiler: ${kac(var_.join(', '))}.` : ''}${d.evre !== 'lobi' && d.yer ? ' Oyun başlamış, bir bilgisayarın yerine geçersin.' : ''}</p>
  ${d.yer ? `<form id="gir"><label class="alan">Adın<input name="ad" id="ad" maxlength="14" autocomplete="nickname" required value="${kac(depo.al('ad', ''))}"></label><button class="ana">Masaya otur</button></form>` : '<p><strong>Masa dolu.</strong> Biri kalkarsa sayfayı yenileyip oturabilirsin.</p>'}
  <button class="link" data-is="kurallar">Kuralları oku</button><button class="link" data-is="anasayfa">Kendi masanı kur</button></div>`;
  if (d.yer) $('#gir').onsubmit = e => { e.preventDefault(); const ad = $('#ad').value.trim(); if (!ad) return; depo.koy('ad', ad); gonder('gir', { kod: d.kod, ad }); };
}
function lobiCiz() {
  document.body.className = 'lobi';
  const sahibim = D.sahip === D.ben, link = `${location.origin}/m/${D.kod}`, a = D.ayar;
  const kol = s => {
    const k = D.koltuk[s];
    return `<div class="koltuk k${s} ${a.esli ? 't' + s % 2 : ''} ${s === D.ben ? 'ben' : ''}"><strong>${k ? kac(k.ad) : 'Boş'}</strong><span>${k ? (s === D.sahip ? 'Masa sahibi' : s === D.ben ? 'Sen' : k.bagli ? 'Hazır' : 'Bağlantısı koptu') : 'Bilgisayar oturur'}</span>
    ${s !== D.ben && (!k || sahibim) ? `<button data-is="yer" data-s="${s}">${k ? 'Yer değiştir' : 'Buraya geç'}</button>` : ''}${k && sahibim && s !== D.ben ? `<button class="sade" data-is="cikar" data-s="${s}">Çıkar</button>` : ''}</div>`;
  };
  const acik = $('#ayarlar')?.open, yazi = $('#mesaj')?.value || '', odak = document.activeElement?.id === 'mesaj';
  const basliyor = D.evre === 'basliyor', kalanSn = basliyor && bitis ? Math.max(1, Math.min(3, Math.ceil((bitis - performance.now()) / 1000))) : 3;
  kok.innerHTML = `<div class="lobi-ic"><section class="masa-plan"><div class="ortu"><b>${kac(D.kod)}</b><span>masa kodu</span></div>${[0, 1, 2, 3].map(kol).join('')}</section>
  <section class="lobi-yan"><h1>Arkadaşlarını çağır</h1><p>Linke tıklayan adını yazıp oturur.${a.esli ? ' Eşli oyunda karşılıklı oturanlar ortaktır.' : ''}</p>
  <div class="paylas"><input id="link" readonly value="${kac(link)}" aria-label="Masa linki"><button data-is="kopyala">Kopyala</button></div>
  <a class="dugme" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('101 masası hazır, gel: ' + link)}">WhatsApp’tan gönder</a>
  ${sahibim ? `<details id="ayarlar" ${acik ? 'open' : ''}><summary>Masa ayarları <span>${AYAR_METIN(a)}</span></summary><form id="af">${ayarForm(a)}</form></details><button class="ana" data-is="basla" ${basliyor ? 'disabled' : ''}>${D.koltuk.every(Boolean) ? 'Oyunu başlat' : 'Bilgisayarlarla tamamla ve başlat'}</button>` : `<p class="ozet">${AYAR_METIN(a)}</p><p>Masa sahibi başlatınca taşlar dağıtılır.</p>`}
  <div class="satir"><button class="link" data-is="kurallar">Kurallar</button><button class="link" data-is="sohbet">Sohbet</button><button class="link" data-is="kalk">Masadan kalk</button></div></section></div>
  ${basliyor ? `<div class="basliyor-ortu" role="status" aria-live="assertive"><div class="basliyor-kart"><span class="basliyor-ust">Oyun başlıyor</span><b id="baslasn" class="basla-sayi">${kalanSn}</b><p>${AYAR_METIN(a)}</p><small>Taşlar dağıtılıyor…</small></div></div>` : ''}
  <aside id="sohbet" ${sohbetAcik ? '' : 'hidden'}></aside>`;
  if (sahibim) $('#af').onchange = e => { ayarGizle(e.currentTarget); gonder('ayar', { ayar: ayarOku(e.currentTarget) }); };
  sohbetCiz(true, yazi, odak);
  if (basliyor) sayac(); else sonBaslaSn = -1;
}

// ---------- Istaka ----------
const HUCRE = 36;
const sutun = () => matchMedia('(orientation:portrait) and (max-width:760px)').matches ? 12 : 18;
let sut = sutun();
/** Grupları, satır sonunda bölünmeyecek ve aralarında boşluk kalacak biçimde yerleştirir. */
function yerlestir(gruplar, tekler) {
  const r = Array(HUCRE).fill(null); let p = 0, sig = true;
  for (const g of gruplar) {
    if (p % sut + g.length > sut) p += sut - p % sut;
    if (p + g.length > HUCRE) { sig = false; break; }
    g.forEach(id => { r[p++] = id; }); if (p % sut) p++;
  }
  const bos = sig ? HUCRE - p : 0;
  if (!sig || bos < tekler.length) {                 // sıkışınca aradaki boşlukları da kullan
    if (!sig) { r.fill(null); p = 0; gruplar.flat().forEach(id => { r[p++] = id; }); }
    if (HUCRE - p < tekler.length) { const h = [...r.filter(x => x != null), ...tekler]; return [...h, ...Array(HUCRE - h.length).fill(null)]; }
  }
  tekler.forEach((id, i) => { r[HUCRE - tekler.length + i] = id; });
  return r;
}
function seriDiz() {
  const ok = D.oyun.okey, el = D.oyun.el, r = enIyiPerler(el, ok, { sart: D.oyun.yandan });
  const k = new Set(r.perler.flat());
  const t = el.filter(i => !k.has(i)).sort((a, b) => { const x = tas(a, ok), y = tas(b, ok); return x.joker - y.joker || x.c - y.c || x.n - y.n; });
  raf = yerlestir(r.perler.sort((a, b) => b.length - a.length), t);
}
const aktifGost = () => D?.oyun?.gostergeCift != null ? D.oyun.gosterge : null;
function ciftDiz() {
  const ok = D.oyun.okey, el = D.oyun.el, r = enIyiCiftler(el, ok, { sart: D.oyun.yandan, gosterge: aktifGost() }), k = new Set(r.ciftler.flat());
  const t = el.filter(i => !k.has(i)).sort((a, b) => { const x = tas(a, ok), y = tas(b, ok); return x.n - y.n || x.c - y.c; });
  raf = yerlestir(r.ciftler, t);
}
function rafUyarla() {
  const g = D.oyun, key = `${D.kod}:${g.elNo}:${g.gosterge}`, yardim = D.ayar.yardimli !== false;
  if (rafKey !== key) {
    rafKey = key; secili = null; eskiMasa = new Set(); cevrilenId = null;
    const k = depo.al('raf');
    if (k?.key === key) { raf = k.raf; tersOkey = new Set(Array.isArray(k.ters) ? k.ters : []); }
    else {
      raf = []; tersOkey = new Set();
      if (yardim) seriDiz();
      else raf = Array.from({ length: HUCRE }, (_, i) => g.el[i] ?? null);
      if (yardim && g.gostergeCift != null && g.el.includes(g.gostergeCift)) bildir('İlk elde gösterge var! Yanına herhangi 1 taş koyarak çift açabilirsin.');
    }
  }
  raf = Array.from({ length: HUCRE }, (_, i) => raf[i] ?? null).map(i => g.el.includes(i) ? i : null);
  for (const id of [...tersOkey]) if (!g.el.includes(id) || !tas(id, g.okey).joker) tersOkey.delete(id);
  const eksik = g.el.filter(i => !raf.includes(i));
  for (const id of eksik) {
    let y = hedefHucre != null && raf[hedefHucre] == null ? hedefHucre : -1; hedefHucre = null;
    if (y < 0) for (let i = HUCRE - 1; i >= 0; i--) if (raf[i] == null && (i % sut === 0 || raf[i - 1] == null) && (i % sut === sut - 1 || raf[i + 1] == null)) { y = i; break; }
    if (y < 0) y = raf.lastIndexOf(null);
    raf[y] = id;
  }
  if (secili != null && !g.el.includes(secili)) secili = null;
  depo.koy('raf', { key, raf, ters: [...tersOkey] });
}
let hedefHucre = null;
/** Istakada yan yana duran taş grupları. */
function gruplar() {
  const out = []; let g = [];
  for (let i = 0; i <= HUCRE; i++) {
    if (i % sut === 0 || raf[i] == null) { if (g.length) out.push(g); g = []; }
    if (i < HUCRE && raf[i] != null) g.push(raf[i]);
  }
  return out;
}
function grupBaslangiclari() {
  const map = new Map();
  let start = -1, ids = [];
  for (let i = 0; i <= HUCRE; i++) {
    if (i % sut === 0 || raf[i] == null) {
      if (ids.length >= 2) map.set(start, ids);
      ids = []; start = -1;
    }
    if (i < HUCRE && raf[i] != null) { if (start < 0) start = i; ids.push(raf[i]); }
  }
  return map;
}
function hesap() {
  const ok = D.oyun.okey, gost = aktifGost(), gs = gruplar();
  const per = gs.map(x => [x, perMi(x, ok)]).filter(x => x[1]), cift = gs.map(x => [x, ciftMi(x, ok, gost)]).filter(x => x[1]);
  // Bitişik dizilmiş çiftleri de say: 4 taşlık grup iki çift olabilir
  for (const x of gs) if (x.length > 2 && x.length % 2 === 0 && !perMi(x, ok)) {
    const c = []; for (let i = 0; i < x.length; i += 2) c.push(x.slice(i, i + 2));
    if (c.every(y => ciftMi(y, ok, gost))) c.forEach(y => cift.push([y, 1]));
  }
  return { per: per.map(x => x[0]), toplam: per.reduce((a, x) => a + x[1].deger, 0), cift: cift.map(x => x[0]) };
}

// ---------- Masa ----------
const puanS = s => D.oyun.toplam[s] + (D.oyun.sonuc ? 0 : D.oyun.faul[s]);
const sirali = a => [...a].sort((x, y) => { const p = tas(x, D.oyun.okey), q = tas(y, D.oyun.okey); return p.joker - q.joker || p.c - q.c || p.n - q.n; });
const ISIM = s => s === D.ben ? 'Sen' : D.koltuk[s].ad;
function oyuncuHtml(s, yer) {
  const g = D.oyun, k = D.koltuk[s], sira = g.sira === s && !g.sonuc;
  const acis = g.acislar.find(a => a.s === s);
  const durum = acis ? (acis.tur === 'cift' ? `${acis.deger} çift` : `Açtı (${acis.deger})`) : g.acti[s] === 'cift' ? 'Çift açtı' : g.acti[s] ? 'Açtı' : 'Açmadı';
  return `<div class="oyuncu ${yer} ${sira ? 'sirada' : ''} ${D.ayar.esli ? 't' + s % 2 : ''}" data-s="${s}"><div class="kim"><strong>${kac(k.ad)}</strong>
  <span>${k.bot ? 'Bilgisayar' : !k.bagli ? 'Koptu' : k.oto ? 'Dalgın' : D.ayar.esli && s === (D.ben + 2) % 4 ? 'Eşin' : ''}</span></div>
  <div class="bilgi"><span class="${g.acti[s] ? 'acik' : ''}">${durum}</span><span>${g.adet[s]} taş</span><span>${puanS(s)} p</span></div>
  ${sira ? '<i class="sayac"></i>' : ''}<div class="balon" hidden></div></div>`;
}
const yardimVar = () => D?.ayar?.yardimli !== false;
function koseAtikHtml(s, sinif, etiket, { is = '', canli = false } = {}) {
  const g = D.oyun, ok = g.okey, son = g.atik[s][0], adet = g.atikAdet[s], takim = D.ayar.esli ? 't' + s % 2 : '';
  const ic = `<span>${etiket}</span>${son != null ? tasHtml(son, ok, { sinif: 'atik-tas', gosterge: null }) : '<i class="yok"></i>'}${adet > 1 ? `<em class="atik-say">${adet}</em>` : ''}`;
  if (is) return `<button class="kutu kose ${sinif} ${takim} ${canli ? 'canli' : ''}" data-is="${is}" ${canli ? '' : 'disabled'}>${ic}</button>`;
  return `<div class="kutu kose ${sinif} ${takim}" aria-label="${etiket}">${ic}</div>`;
}
const uyar = (id, p) => islenir(id, p, D.oyun.okey) || (D.ayar.okeyAlma && okeyAlinir(id, p, D.oyun.okey) >= 0);
function perHtml(p) {
  const g = D.oyun, y = yardimVar(), t = y && secili != null && g.sira === D.ben && g.acti[D.ben] && g.asama === 'oyna' && uyar(secili, p);
  const belirsizGrup = p.tip === 'grup' && p.taslar.length < 4;
  return `<div class="per ${p.tip} ${t ? 'uygun' : ''}" data-per="${p.no}">${p.taslar.map(x => tasHtml(x.id, g.okey, {
    sinif: 'kucuk ' + (eskiMasa.has(x.id) ? '' : 'yeni'),
    yerine: !y || (x.joker && belirsizGrup) ? null : x,
    ters: !!x.joker,
    gosterge: y && x.gosterge ? g.gosterge : null,
  })).join('')}</div>`;
}
function ciz() {
  if (!D) return;
  if (D.evre === 'lobi' || D.evre === 'basliyor') { rafKey = ''; if (pencere.open && sonucGoster) pencere.close(); sonucGoster = ''; return lobiCiz(); }
  const g = D.oyun, b = D.ben, ok = g.okey;
  document.body.className = 'oyunda';
  rafUyarla();
  const h = hesap(), benim = g.sira === b && !g.sonuc, oyna = benim && g.asama === 'oyna', cekme = benim && g.asama === 'cek';
  const sol = g.atik[(b + 3) % 4][0], solAlinir = cekme && sol != null && !g.yanYok && !tas(sol, ok).joker;
  const seriyle = g.acti[b] !== 'cift', ciftle = !g.acti[b] || g.acti.includes('cift');
  const perler = g.perler.filter(p => p.tip !== 'cift'), ciftler = g.perler.filter(p => p.tip === 'cift');
  const kay = $('.yer')?.scrollTop || 0, yazi = $('#mesaj')?.value || '', odak = document.activeElement?.id === 'mesaj';
  const yardim = yardimVar();
  const inGrup = new Map();
  if (yardim) { h.per.forEach(x => x.forEach(i => inGrup.set(i, 'p'))); h.cift.forEach(x => x.forEach(i => inGrup.set(i, 'c'))); }
  let ipucu = g.sonuc ? '' : !benim ? `Sıra: ${kac(D.koltuk[g.sira].ad)}` : cekme ? (solAlinir ? 'Desteden çek ya da soldaki taşı al' : 'Desteden taş çek') : g.yandan != null ? (g.acti[b] ? 'Yandan aldığın taşı kullan ya da geri bırak' : 'Yandan aldığın taşla aç ya da geri bırak') : secili != null ? 'Atmak için “Seçileni at” alanına dokun' : 'Bir taş seç ve at';
  const bilgi = !yardim ? '' : g.acti[b] ? `<span>İnecek per <b>${seriyle ? h.per.length : '–'}</b></span>${ciftle ? `<span>Çift <b>${h.cift.length}</b></span>` : ''}` : `<span class="${h.toplam >= g.baraj.seri ? 'tamam' : ''}">Per <b>${h.toplam}</b>/${g.baraj.seri}</span><span class="${h.cift.length >= g.baraj.cift ? 'tamam' : ''}">Çift <b>${h.cift.length}</b>/${g.baraj.cift}</span>`;
  const enCok = Math.max(0, g.el.length - 1);
  const perOlur = yardim ? (oyna && seriyle && h.per.length && h.per.flat().length <= enCok && (g.acti[b] || h.toplam >= g.baraj.seri || h.per.flat().length === enCok)) : (oyna && seriyle);
  const ciftOlur = yardim ? (oyna && ciftle && h.cift.length && h.cift.flat().length <= enCok && (g.acti[b] || h.cift.length >= g.baraj.cift)) : (oyna && ciftle);
  const okeyIds = g.el.filter(id => tas(id, ok).joker), hepsiTers = okeyIds.length > 0 && okeyIds.every(id => tersOkey.has(id));
  const acisOzet = g.acislar.length ? `<div class="acis-ozet">${g.acislar.map(a => `<span class="acis-rozet ${D.ayar.esli ? 't' + a.s % 2 : ''}"><b>${kac(ISIM(a.s))}</b> ${a.tur === 'cift' ? `${a.deger} çift` : a.deger}</span>`).join('')}${!g.acti[b] ? `<span class="baraj-rozet">Baraj: <b>${g.baraj.seri}</b> / <b>${g.baraj.cift}</b> çift</span>` : ''}</div>` : '';
  const ustS = (b + 2) % 4, solS = (b + 3) % 4, sagS = (b + 1) % 4;
  kok.innerHTML = `<div class="oyun">
  <header><b>${g.elNo}. el<small>/${D.ayar.el}</small></b><span class="ozet">${AYAR_METIN(D.ayar)}</span><nav><button data-is="puan">Puan</button><button data-is="kurallar">Kurallar</button><button data-is="ortam" aria-pressed="${ortam}">${ortam ? 'Ortam açık' : 'Ortam sesi'}</button><button data-is="ses" aria-pressed="${ses}">${ses ? 'Ses açık' : 'Ses kapalı'}</button><button data-is="sohbet">Sohbet${okunmadi ? ` <i class="rozet">${okunmadi}</i>` : ''}</button><button data-is="kalkSor">Kalk</button></nav></header>
  <div class="masa">
    ${koseAtikHtml(ustS, 'au', `${kac(D.koltuk[ustS].ad)} attı`)}
    ${oyuncuHtml(ustS, 'ust')}
    ${koseAtikHtml(sagS, 'as', `${kac(D.koltuk[sagS].ad)} attı`)}
    ${oyuncuHtml(solS, 'sol')}
    <div class="yer" tabindex="0" aria-label="Masadaki perler">${g.perler.length ? `${acisOzet}<div class="perler">${perler.map(perHtml).join('')}</div>${ciftler.length ? `<div class="perler ciftler">${ciftler.map(perHtml).join('')}</div>` : ''}` : `<p class="bosyer">${g.acti[b] ? '' : `Açmak için ${g.baraj.seri} ya da ${g.baraj.cift} çift`}</p>`}</div>
    ${oyuncuHtml(sagS, 'sag')}
    ${koseAtikHtml(solS, 'al yan', `${kac(D.koltuk[solS].ad)} attı`, { is: 'yandan', canli: solAlinir })}
    <div class="tepsi">
      <button class="kutu deste ${cekme ? 'canli' : ''}" data-is="cek" ${cekme ? '' : 'disabled'}><span>Deste</span><em class="tas arka"><b>${g.deste}</b></em></button>
      <div class="kutu gost"><span>Gösterge</span>${tasHtml(g.gosterge)}</div>
    </div>
    ${koseAtikHtml(b, 'ab at', secili != null && oyna ? 'Seçileni at' : 'At', { is: 'at', canli: oyna && g.yandan == null })}
  </div>
  <div class="ben ${benim ? 'sirada' : ''} ${D.ayar.esli ? 't' + b % 2 : ''}" data-s="${b}"><div class="durum"><strong>${kac(D.koltuk[b].ad)}</strong><span>${puanS(b)} p</span>${bilgi}<span class="ipucu" role="status">${ipucu}</span>${benim ? '<i class="sayac"></i><output class="sn"></output>' : ''}</div><div class="balon" hidden></div>
    <div class="istaka" style="--sut:${sut}">${(() => {
      const gb = grupBaslangiclari();
      return raf.map((id, i) => {
        if (id == null) return `<div class="hucre" data-h="${i}"></div>`;
        const isTers = tersOkey.has(id), cevirCls = cevrilenId === id || cevrilenId === 'hepsi' && tas(id, ok).joker ? 'cevir-anim' : '';
        const gIds = gb.get(i), gCls = gIds && yardim ? (inGrup.get(id) === 'p' ? 'p' : inGrup.get(id) === 'c' ? 'c' : '') : '';
        const tut = gIds ? `<span class="grup-tut ${gCls}" data-grup="${gIds.join(',')}" style="width:calc(${gIds.length} * 100% - 4px)" title="Sürükleyerek grubu toplu taşı" aria-label="Grubu toplu taşı"></span>` : '';
        return `<div class="hucre" data-h="${i}">${tasHtml(id, ok, { ters: isTers, gosterge: yardim ? aktifGost() : null, sinif: `el ${inGrup.get(id) || ''} ${id === secili ? 'secili' : ''} ${id === g.cekilen && oyna ? 'cekilen' : ''} ${yardim && !g.sonuc && !isTers && islekMi(id, g.perler, ok, D.ayar.okeyAlma) ? 'islek' : ''} ${cevirCls}`, attr: `data-id="${id}" tabindex="0"` })}${tut}</div>`;
      }).join('');
    })()}</div>
    <div class="dugmeler">${yardim ? '<button data-is="seriDiz">Seri diz</button><button data-is="ciftDiz">Çift diz</button>' : ''}
    ${okeyIds.length ? `<button data-is="okeyCevir" title="Okey taşına çift tıklayarak veya sağ tıklayarak da çevirebilirsin">${hepsiTers ? 'Okeyi düz çevir' : 'Okeyi ters çevir'}</button>` : ''}
    ${oyna && g.hamle ? '<button data-is="geriAl">Geri al</button>' : ''}${oyna && g.yandan != null && !g.hamle ? '<button data-is="geriBirak">Taşı geri bırak</button>' : ''}
    ${ciftle && (ciftOlur || !g.acti[b]) ? `<button class="${ciftOlur ? 'ana' : ''}" data-is="indirCift" ${ciftOlur ? '' : 'disabled'}>${g.acti[b] ? 'Çift indir' : 'Çift aç'}</button>` : ''}
    ${seriyle ? `<button class="${perOlur ? 'ana' : ''}" data-is="indirSeri" ${perOlur ? '' : 'disabled'}>${g.acti[b] ? 'Per indir' : 'Elini aç'}</button>` : ''}</div></div>
  ${D.koltuk[b].oto ? '<div class="dalgin"><p>Süren iki kez doldu, yerine bilgisayar oynuyor.</p><button class="ana" data-is="dondum">Oyuna dön</button></div>' : ''}
  </div><aside id="sohbet" ${sohbetAcik ? '' : 'hidden'}></aside>`;
  eskiMasa = new Set(g.perler.flatMap(p => p.taslar.map(t => t.id)));
  cevrilenId = null;
  if ($('.yer')) $('.yer').scrollTop = kay;
  sohbetCiz(true, yazi, odak); balonCiz(); sayac(); sonucCiz();
}
function sayac() {
  const kalan = bitis ? Math.max(0, bitis - performance.now()) : 0, tum = (D?.ayar?.sure || 1) * 1000;
  $$('.sayac').forEach(e => { e.style.transform = `scaleX(${bitis ? Math.min(1, kalan / tum) : 0})`; e.classList.toggle('az', kalan < 10000); });
  const sn = Math.ceil(kalan / 1000); $$('.sn').forEach(e => { e.textContent = bitis ? sn + ' sn' : ''; });
  const as = $('#arasn'); if (as) as.textContent = bitis ? sn : '';
  const bs = $('#baslasn');
  if (bs && D?.evre === 'basliyor') {
    const bsn = bitis ? Math.max(1, Math.min(3, Math.ceil(kalan / 1000))) : 0;
    if (bsn && bsn !== sonBaslaSn) {
      sonBaslaSn = bsn;
      bs.textContent = bsn;
      bs.classList.remove('zip'); void bs.offsetWidth; bs.classList.add('zip');
      tin(bsn === 1 ? 784 : 523, .1);
    }
  }
  if (D?.evre === 'oyun' && D.oyun.sira === D.ben && bitis && sn <= 10 && sn > 0 && sn !== uyarildi) { uyarildi = sn; if (sn <= 5 || sn === 10) tin(880, .05); }
}
setInterval(sayac, 250);
function balonCiz() {
  const n = performance.now();
  $$('.oyunda .balon').forEach(e => { const b = balon[+e.parentElement.dataset.s]; e.hidden = !b || b.son < n; if (!e.hidden) e.textContent = b.metin; });
}

// ---------- Sohbet ----------
function sohbetCiz(kurulum = false, yazi = '', odak = false) {
  const e = $('#sohbet'); if (!e) return;
  if (sohbetAcik) okunmadi = 0;
  const r = $('.rozet'), d = $('[data-is=sohbet]');
  if (!kurulum && d && document.body.className === 'oyunda') { r?.remove(); if (okunmadi) d.insertAdjacentHTML('beforeend', ` <i class="rozet">${okunmadi}</i>`); }
  if (!sohbetAcik) return;
  if (kurulum || !$('.akis', e)) {
    e.innerHTML = `<div class="ust"><b>Sohbet</b><button data-is="sohbet">Kapat</button></div><div class="akis"></div><div class="hazir">${HAZIR.map(x => `<button data-is="hazirMesaj">${x}</button>`).join('')}</div><form id="mf"><input id="mesaj" maxlength="200" autocomplete="off" placeholder="Mesaj yaz" aria-label="Mesaj"><button class="ana">Gönder</button></form>`;
    $('#mf').onsubmit = ev => { ev.preventDefault(); const m = $('#mesaj'); if (m.value.trim()) gonder('sohbet', { metin: m.value }); m.value = ''; };
    $('#mesaj').value = yazi; if (odak) $('#mesaj').focus();
  }
  $('.akis', e).innerHTML = sohbetler.map(x => x.s == null ? `<p class="sis">${kac(x.metin)}</p>` : `<p class="${x.s === D?.ben ? 'benim' : ''}"><b>${kac(x.ad)}</b> ${kac(x.metin)}</p>`).join('') || '<p class="sis">Henüz mesaj yok.</p>';
  $('.akis', e).scrollTop = 1e6;
}

// ---------- Pencereler ----------
function pencereAc(html, sinif = '') { pencere.className = sinif; pencere.innerHTML = html; if (!pencere.open) pencere.showModal(); }
pencere.addEventListener('close', () => { sonucGoster = ''; });
const takimlar = () => D.ayar.esli ? [[0, 2], [1, 3]] : [[0], [1], [2], [3]];
function puanTablo() {
  const g = D.oyun, tk = takimlar(), isim = t => t.map(s => kac(ISIM(s))).join(' ve ');
  const top = t => t.reduce((a, s) => a + g.toplam[s], 0), en = Math.min(...tk.map(top));
  return `<div class="kay"><table><thead><tr><th>El</th>${tk.map(t => `<th>${isim(t)}</th>`).join('')}</tr></thead><tbody>${g.tablo.map(r => `<tr><td>${r.el}</td>${tk.map(t => `<td>${t.map(s => r.satir[s].puan).join(' / ')}</td>`).join('')}</tr>`).join('')}</tbody>
  <tfoot><tr><th>Toplam</th>${tk.map(t => `<td class="${top(t) === en ? 'onde' : ''}">${top(t)}</td>`).join('')}</tr></tfoot></table></div>`;
}
function sonucCiz() {
  const g = D.oyun, key = g.sonuc ? `${g.elNo}:${g.olayNo ?? g.olay.at(-1)?.no}` : '';
  if (!key) { if (sonucGoster) { sonucGoster = ''; pencere.close(); } return; }
  const son = D.evre === 'son', w = g.sonuc.bitiren, tk = takimlar(), top = t => t.reduce((a, s) => a + g.toplam[s], 0);
  let bas = g.sonuc.iptal ? 'El iptal' : w == null ? 'Deste bitti' : w === D.ben ? 'Eli sen bitirdin' : `${kac(D.koltuk[w].ad)} eli bitirdi`, alt = '';
  if (son) {
    const en = Math.min(...tk.map(top)), kz = tk.filter(t => top(t) === en), biz = kz.some(t => t.includes(D.ben));
    bas = kz.length > 1 ? 'Oyun berabere bitti' : biz ? (D.ayar.esli ? 'Oyunu siz kazandınız' : 'Oyunu kazandın') : `${kz[0].map(s => kac(D.koltuk[s].ad)).join(' ve ')} kazandı`;
    alt = `Son el: ${w == null ? '' : kac(ISIM(w)) + ' '}`;
  }
  const el = g.sonuc.satir ? [0, 1, 2, 3].map(i => (D.ben + i) % 4).map(s => `<li class="${s === w ? 'bitiren' : ''}"><div><strong>${kac(ISIM(s))}</strong><span>${g.sonuc.satir[s].neden}</span></div><b>${g.sonuc.satir[s].puan > 0 ? '+' : ''}${g.sonuc.satir[s].puan}</b><p>${sirali(g.sonuc.eller[s]).map(i => tasHtml(i, g.okey, { sinif: 'mini' })).join('')}</p></li>`).join('') : '';
  const bekler = D.hazir.map((h, s) => !h && !D.koltuk[s].bot && s !== D.ben ? D.koltuk[s].ad : null).filter(Boolean);
  const html = `<h2>${bas}</h2><p>${alt}${kac(g.sonuc.metin)}</p>${el ? `<ul class="satirlar">${el}</ul>${puanTablo()}` : ''}
  <div class="satir">${son ? (D.sahip === D.ben ? '<button class="ana" data-is="yeniden">Yeni oyun</button>' : '<p>Yeni oyunu masa sahibi açar.</p>') + '<button data-is="kalk">Masadan kalk</button>' : g.sonuc.iptal ? '' : D.hazir[D.ben] ? `<p>${bekler.length ? kac(bekler.join(', ')) + ' bekleniyor' : 'Dağıtılıyor'} <span id="arasn"></span></p>` : '<button class="ana" data-is="hazir">Sonraki el</button><p><span id="arasn"></span> sn içinde kendiliğinden başlar</p>'}</div>`;
  if (sonucGoster !== key) { sonucGoster = key; if (w === D.ben || (son && bas.includes('kazandı'))) [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tin(f, .2), i * 120)); }
  const y = pencere.scrollTop; pencereAc(html, 'sonuc'); pencere.scrollTop = y; sayac();
}
function kurallarAc() {
  const a = D?.ayar;
  pencereAc(`<h2>101 kuralları</h2>${a ? `<p><b>Bu masa:</b> ${AYAR_METIN(a)}, yerdeki okeyi alma ${a.okeyAlma ? 'var' : 'yok'}.</p>` : ''}
  <h3>Dağıtım ve okey</h3><p>106 taş var. Herkese 21, başlayana 22 taş gelir. Göstergenin aynı renkte bir büyüğü okeydir; gösterge 13 ise okey o rengin 1’idir. Okey her taşın yerine geçer. Sahte okey (soytarı simgeli, sayısız taş) joker değildir, yalnızca okey olan taşın sayısını ve rengini alır.</p>
  <h3>Sıra</h3><p>Desteden ya da solundakinin attığından bir taş alırsın, sonra bir taş atarsın. Başlayan taş çekmeden atar. Yandan aldığın taşı aynı tur kullanmak zorundasın; olmazsa cezasız geri bırakır, desteden çekersin.</p>
  <h3>Perler</h3><ul><li><b>Seri:</b> aynı renkten sıralı en az üç taş. 12-13-1 olmaz.</li><li><b>Grup:</b> aynı sayıdan farklı renkte üç ya da dört taş.</li><li><b>Çift:</b> birbirinin aynısı iki taş. İlk elde dağıtılan gösterge eşi (<b>G</b> işaretli) yanına herhangi 1 taş konarak 1 çift sayılır; sonradan çekilen veya yerden alınan gösterge bu özelliği kaybeder.</li></ul>
  <h3>El açma</h3><p>Perlerin toplamı en az 101 olmalı ya da en az 5 çiftin bulunmalı. Okey, yerine geçtiği taşın sayısı kadar sayılır ve masada kapalı (ters) durur. <b>Katlamalı</b> masada her açış masadaki önceki en yüksek açışı geçmelidir (120 ile açıldıysa 121, 5 çift açıldıysa 6). Eşli masada iki seçenek vardır: <b>Zor katlamalı</b>da eşin açmış olsa bile onun elini dahil geçmen gerekir; <b>Eş açınca 101 yeter</b>de eşin henüz açmadıysa rakibin açışını geçersin, eşin açtıysa 101 ya da 5 çift yeter. Tek taş hariç bütün elini bir kerede indirebiliyorsan baraja bakılmaz.</p>
  <h3>Açtıktan sonra</h3><p>Yeni per indirebilir, masadaki bütün serilere ve gruplara taş işleyebilirsin. Çift açan yeni per indiremez; taş işler ve çift indirir. Masada çift açan biri varsa seri açanlar da çift indirebilir.</p>
  <p><b>Yerdeki okey:</b> Okeyin yerine geçtiği taş sendeyse değiştirip okeyi alırsın. Grupta bunun için dört taşın da yerde olması gerekir. Çiftte okeyin yanındaki taşın eşi sendeyse de okeyi alabilirsin. Cezalı masada başka oyuncunun yerdeki okeyi alınırsa o oyuncuya +101 ceza yazılır.</p>
  <h3>Bitiş ve puan</h3><p>Son taşını atan bitirir. En az puanı olan kazanır.</p>
  <div class="kay"><table><tbody><tr><td>Bitiren</td><td>−101</td></tr><tr><td>Açıp bitiremeyen</td><td>Elindeki taşların toplamı</td></tr><tr><td>Çift açıp bitiremeyen</td><td>Toplamın 2 katı</td></tr><tr><td>Hiç açamayan</td><td>202</td></tr><tr><td>Açanın elinde kalan okey</td><td>101 sayılır</td></tr></tbody></table></div>
  <p>Okey atarak bitmek, çiftle bitmek ve elden bitmek (kimse açmamışken tek turda) herkesin puanını ikişer kat artırır. İkisi birlikteyse 4 kat olur.</p>
  <p><b>Eşli:</b> Karşılıklı oturanlar ortaktır, puanları toplanır. Biri bitirirse eşi o el hiçbir şey yazmaz.</p>
  <p><b>Deste biterse:</b> Açan elindekini, açamayan 202 yazar. Kimse açmadıysa puan yazılmaz. Dördü de çift açarsa el iptal olur, yeniden dağıtılır.</p>
  <h3>Ceza</h3><p>Cezalı masada okey atmak, masadaki bir pere işlenebilecek ya da yerdeki okeyin yerine geçebilecek taşı atmak +101 yazar. Ayrıca yandan aldığın taşla elini açarsan o taşı atan oyuncu, yerdeki okeyin alınırsa o okeyi masaya koyan oyuncu +101 ceza yer. Eli bitiren son taşta ceza olmaz. Eksik perle açmaya oyun izin vermez, bu yüzden yanlış açma cezası yoktur.</p>
  <h3>Sohbet</h3><p>Sohbette art arda mesaj atan veya aynı mesajı spamlayan oyuncu 1 dakika susturulur.</p>
  <h3>Nasıl oynanır</h3><p>Taşları sürükle ya da dokunup seç, sonra gideceği yere dokun. Bir per veya grubu toplu taşımak için altındaki çizgiden sürükle (bilgisayarda <b>Shift + sürükle</b> de çalışır). <b>Yardımlı</b> masada geçerli perlerin altı çizilir, toplam hesaplanır, noktalı işlek taşlar (her zaman görünür) ve <b>G</b> gösterge işareti gösterilir, uygun perler parlar, seri/çift dizme düğmeleri açılır ve işlek/okey atmadan önce uyarı çıkar. <b>Yardımsız</b> masada bu yardımlar kapalıdır; her şey klasik okey gibi sana bırakılır. Elindeki okeyi “Okeyi ters çevir” düğmesiyle, taşa çift tıklayarak ya da sağ tıklayarak ters döndürebilirsin. İndirdiklerini, taş atana kadar geri alabilirsin.</p>
  <div class="satir"><button class="ana" data-is="kapat">Tamam</button></div>`, 'kural');
}
function sor(metin, evet, is) {
  pencereAc(`<h2>${metin}</h2><div class="satir"><button class="ana" data-is="evet">${evet}</button><button data-is="kapat">Vazgeç</button></div>`, 'sor');
  $('[data-is=evet]', pencere).onclick = e => { e.stopPropagation(); pencere.close(); is(); };
}

// ---------- Hamleler ----------
function atma(id) {
  const g = D.oyun;
  if (g.sira !== D.ben || g.sonuc) return bildir('Sıra sende değil.');
  if (g.asama === 'cek') return bildir('Önce taş çek.');
  if (id == null) return bildir('Önce ıstakandan bir taş seç.');
  const son = g.el.length === 1, j = tas(id, g.okey).joker, i = islekMi(id, g.perler, g.okey, D.ayar.okeyAlma);
  if (yardimVar()) {
    if (!son && j) return sor(`Okeyi atıyorsun${D.ayar.cezali ? ' (+101 ceza)' : ''}. Emin misin?`, 'Okeyi at', () => gonder('at', { id }));
    if (!son && i && D.ayar.cezali) return sor('Bu taş işlek, atarsan +101 ceza yersin.', 'Yine de at', () => gonder('at', { id }));
  }
  secili = null; gonder('at', { id });
}
function isleme(id, no, yer) {
  const g = D.oyun, p = g.perler.find(x => x.no === no);
  if (!p) return;
  if (g.sira !== D.ben || g.asama !== 'oyna') return bildir(g.sira === D.ben ? 'Önce taş çek.' : 'Sıra sende değil.');
  if (!g.acti[D.ben]) return bildir('Elini açmadan taş işleyemezsin.');
  if (!uyar(id, p)) return bildir('Bu taş o pere işlenmez.');
  gonder('isle', { id, per: no, yer });
}
function tasi(id, h) {
  const a = raf.indexOf(id); if (a < 0 || a === h) return;
  if (raf[h] == null) { raf[a] = null; raf[h] = id; }
  else {
    // Dolu hücreye bırakınca en yakın boşluğa doğru kaydır
    raf[a] = null; const s = Math.floor(h / sut) * sut, e = s + sut; let r = h, l = h;
    while (r < e && raf[r] != null) r++; while (l >= s && raf[l] != null) l--;
    if (r < e && (l < s || r - h <= h - l)) { for (let i = r; i > h; i--) raf[i] = raf[i - 1]; raf[h] = id; }
    else if (l >= s) { for (let i = l; i < h; i++) raf[i] = raf[i + 1]; raf[h] = id; }
    else { raf[a] = raf[h]; raf[h] = id; }
  }
  tak();
}
function grupTasi(ids, h) {
  const L = ids.length;
  const rowStart = Math.floor(h / sut) * sut, rowEnd = rowStart + sut;
  const start = Math.min(Math.max(h, rowStart), rowEnd - L);
  const a0 = raf.indexOf(ids[0]);
  if (a0 === start && ids.every((id, k) => raf[start + k] === id)) return;
  const y = raf.map(x => ids.includes(x) ? null : x);
  const cakis = [];
  for (let i = start; i < start + L; i++) {
    if (y[i] != null) cakis.push({ id: y[i], orig: i });
    y[i] = ids[i - start];
  }
  for (const { id, orig } of cakis) {
    let hedef = -1;
    // Önce aynı satırdaki en yakın boş hücreye yerleştir
    let bestD = Infinity;
    for (let i = rowStart; i < rowEnd; i++) if (y[i] == null && Math.abs(i - orig) < bestD) { bestD = Math.abs(i - orig); hedef = i; }
    // Satır doluysa diğer satırdaki ilk boş hücreye taşı
    if (hedef < 0) hedef = y.indexOf(null);
    if (hedef >= 0) y[hedef] = id;
  }
  raf = y;
  tak();
}
function grupBul(id) {
  for (const ids of grupBaslangiclari().values()) if (ids.includes(id)) return ids;
  return null;
}
function okeyCevir(id = null) {
  const g = D?.oyun; if (!g) return;
  if (id != null) {
    if (!tas(id, g.okey).joker) return;
    if (tersOkey.has(id)) tersOkey.delete(id); else tersOkey.add(id);
    cevrilenId = id;
  } else {
    const okeyIds = g.el.filter(i => tas(i, g.okey).joker);
    if (!okeyIds.length) return;
    const hepsiTers = okeyIds.every(i => tersOkey.has(i));
    for (const i of okeyIds) { if (hepsiTers) tersOkey.delete(i); else tersOkey.add(i); }
    cevrilenId = 'hepsi';
  }
  tak(); ciz();
}
const IS = {
  kurallar: kurallarAc, kapat: () => pencere.close(), anasayfa: () => { masaKod = null; history.replaceState(null, '', '/'); girisCiz(); },
  yer: e => gonder('yerDegis', { s: +e.dataset.s }), cikar: e => gonder('cikar', { s: +e.dataset.s }), basla: () => gonder('basla'),
  kopyala: async () => { const l = $('#link'); try { await navigator.clipboard.writeText(l.value); bildir('Link kopyalandı.'); } catch { l.select(); document.execCommand('copy'); bildir('Link seçildi, kopyalayabilirsin.'); } },
  sohbet: () => { sohbetAcik = !sohbetAcik; okunmadi = 0; const e = $('#sohbet'); e.hidden = !sohbetAcik; sohbetCiz(true); $('.rozet')?.remove(); if (sohbetAcik && matchMedia('(hover:hover)').matches) $('#mesaj').focus(); },
  hazirMesaj: e => gonder('sohbet', { metin: e.textContent }),
  ses: () => { ses = !ses; depo.koy('ses', ses); ciz(); tak(); },
  ortam: () => {
    ortam = !ortam;
    if (ortam) {
      if (!ortamSes) { ortamSes = new Audio('/ortam.mp3'); ortamSes.loop = true; ortamSes.volume = 0.35; }
      ortamSes.play().catch(() => { ortam = false; bildir('Ortam sesi açılamadı.', 'hata'); ciz(); });
    } else {
      ortamSes?.pause();
    }
    ciz();
  },
  puan: () => pencereAc(`<h2>Puan tablosu</h2>${D.oyun.tablo.length ? puanTablo() : '<p>Henüz biten el yok.</p>'}<div class="satir"><button class="ana" data-is="kapat">Tamam</button></div>`),
  kalk: () => gonder('kalk'), kalkSor: () => sor('Kalkarsan yerine bilgisayar geçer.', 'Masadan kalk', () => gonder('kalk')),
  cek: () => gonder('cek'), yandan: () => gonder('yandanAl'), geriAl: () => gonder('geriAl'), geriBirak: () => gonder('geriBirak'),
  at: () => atma(secili), hazir: () => gonder('hazir'), yeniden: () => gonder('yeniden'), dondum: () => gonder('dondum'),
  seriDiz: () => { seriDiz(); tak(); ciz(); }, ciftDiz: () => { ciftDiz(); tak(); ciz(); },
  okeyCevir: () => okeyCevir(null),
  indirSeri: () => gonder('indir', { tur: 'seri', gruplar: hesap().per }),
  indirCift: () => gonder('indir', { tur: 'cift', gruplar: hesap().cift }),
};
document.addEventListener('click', e => { const b = e.target.closest('[data-is]'); if (b && !b.disabled && IS[b.dataset.is]) IS[b.dataset.is](b); });

function dokun(el) {
  const t = el.closest('.tas.el'), h = el.closest('.hucre'), p = el.closest('.per');
  if (t) { const id = +t.dataset.id; if (secili != null && secili !== id) { secili = id; } else secili = secili === id ? null : id; return ciz(); }
  if (secili == null) return;
  if (h) { tasi(secili, +h.dataset.h); secili = null; return ciz(); }
  if (p) return isleme(secili, +p.dataset.per);
}

// ---------- Sürükleme ----------
let yut = false;                                     // sürüklemenin ardından gelen tıklamayı yok say
document.addEventListener('click', e => { if (yut) { e.stopPropagation(); e.preventDefault(); } }, true);
document.addEventListener('pointerdown', e => {
  if (D?.evre !== 'oyun' && D?.evre !== 'ara') return; if (e.button || suruk) return;
  const tut = e.target.closest('.grup-tut');
  if (tut) {
    const ids = tut.dataset.grup.split(',').map(Number);
    const ilkEl = $(`.tas.el[data-id="${ids[0]}"]`), r = ilkEl.getBoundingClientRect();
    const els = ids.map(id => $(`.tas.el[data-id="${id}"]`)).filter(Boolean);
    suruk = { grup: ids, els, kaynak: tut, x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width, h: r.height, p: e.pointerId, oynadi: false };
    e.preventDefault();
    return;
  }
  const t = e.target.closest('.tas.el'), yan = e.target.closest('.yan.canli,.deste.canli');
  if (!t && !yan) return;
  const kaynak = t || $('.tas', yan), r = kaynak.getBoundingClientRect();
  const grup = t && e.shiftKey ? grupBul(+t.dataset.id) : null;
  if (grup) {
    const ilkEl = $(`.tas.el[data-id="${grup[0]}"]`), r0 = ilkEl.getBoundingClientRect();
    const els = grup.map(id => $(`.tas.el[data-id="${id}"]`)).filter(Boolean);
    suruk = { grup, els, kaynak: ilkEl, x: e.clientX, y: e.clientY, dx: e.clientX - r0.left, dy: e.clientY - r0.top, w: r0.width, h: r0.height, p: e.pointerId, oynadi: false };
    e.preventDefault();
    return;
  }
  suruk = { id: t ? +t.dataset.id : null, is: yan ? yan.dataset.is : null, kaynak, x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width, h: r.height, p: e.pointerId, oynadi: false };
  if (t) e.preventDefault();
});
document.addEventListener('pointermove', e => {
  if (!suruk || e.pointerId !== suruk.p) return;
  if (!suruk.oynadi) {
    if (Math.hypot(e.clientX - suruk.x, e.clientY - suruk.y) < 7) return;
    suruk.oynadi = true;
    if (suruk.grup) {
      secili = null;
      const box = document.createElement('div'); box.className = 'ucan-grup';
      for (const el of suruk.els) {
        const c = el.cloneNode(true); c.classList.remove('secili', 'cekilen');
        c.style.width = suruk.w + 'px'; c.style.height = suruk.h + 'px'; box.append(c);
        el.classList.add('gitti');
      }
      suruk.kopya = box; document.body.append(box);
    } else {
      const k = suruk.kopya = suruk.kaynak.cloneNode(true); k.classList.add('ucan'); k.style.width = suruk.w + 'px'; k.style.height = suruk.h + 'px'; document.body.append(k);
      suruk.kaynak.classList.add('gitti');
      if (suruk.id != null) { secili = null; $$('.per').forEach(p => p.classList.toggle('uygun', !!(yardimVar() && D.oyun.sira === D.ben && D.oyun.asama === 'oyna' && D.oyun.acti[D.ben] && uyar(suruk.id, D.oyun.perler.find(x => x.no === +p.dataset.per))))); }
    }
  }
  suruk.kopya.style.transform = `translate(${e.clientX - suruk.dx}px,${e.clientY - suruk.dy}px)`;
  if (suruk.grup) {
    $$('.hucre.ustunde').forEach(x => x.classList.remove('ustunde'));
    const a = document.elementFromPoint(e.clientX, e.clientY)?.closest('.hucre');
    if (a?.dataset.h) {
      const h = +a.dataset.h, L = suruk.grup.length, rs = Math.floor(h / sut) * sut, re = rs + sut;
      const st = Math.min(Math.max(h, rs), re - L);
      for (let i = st; i < st + L; i++) $(`.hucre[data-h="${i}"]`)?.classList.add('ustunde');
      suruk.hedef = st;
    } else suruk.hedef = null;
  } else {
    const a = altta(e); if (a !== suruk.alt) { suruk.alt?.classList.remove('ustunde'); a?.classList.add('ustunde'); suruk.alt = a; }
  }
}, { passive: true });
const altta = e => document.elementFromPoint(e.clientX, e.clientY)?.closest('.hucre,.per,.kutu.at');
function birakSuruk(e, iptal) {
  if (!suruk || e.pointerId !== suruk.p) return;
  const s = suruk; suruk = null; s.kopya?.remove();
  if (s.grup) {
    $$('.hucre.ustunde').forEach(x => x.classList.remove('ustunde'));
    const b = bekleyen; bekleyen = false;
    if (!s.oynadi) { if (b) setTimeout(ciz, 0); return; }
    yut = true; setTimeout(() => { yut = false; }, 0);
    if (!iptal && s.hedef != null) grupTasi(s.grup, s.hedef);
    return ciz();
  }
  if (!s.oynadi) { const b = bekleyen; bekleyen = false; if (!iptal && s.id != null) dokun(s.kaynak); else if (b) setTimeout(ciz, 0); return; }
  const a = iptal ? null : altta(e); bekleyen = false;
  yut = true; setTimeout(() => { yut = false; }, 0);
  if (s.is) { if (a?.dataset.h) { hedefHucre = +a.dataset.h; IS[s.is](); } return ciz(); }
  if (a?.dataset.h) tasi(s.id, +a.dataset.h);
  else if (a?.dataset.per) { const r = a.getBoundingClientRect(); isleme(s.id, +a.dataset.per, e.clientX < r.left + r.width / 2 ? 'bas' : 'son'); }
  else if (a?.classList.contains('at')) atma(s.id);
  ciz();
}
document.addEventListener('pointerup', e => birakSuruk(e, false));
document.addEventListener('pointercancel', e => birakSuruk(e, true));
document.addEventListener('click', e => { if (D?.oyun && !e.target.closest('.tas.el')) dokun(e.target); });
document.addEventListener('dblclick', e => {
  const t = e.target.closest?.('.tas.el.joker'); if (!t || !D?.oyun) return;
  e.preventDefault(); secili = null; okeyCevir(+t.dataset.id);
});
document.addEventListener('contextmenu', e => {
  const t = e.target.closest?.('.tas.el.joker'); if (!t || !D?.oyun) return;
  e.preventDefault(); okeyCevir(+t.dataset.id);
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') return; const t = e.target.closest?.('.tas.el'); if (!t) return;
  e.preventDefault(); const id = t.dataset.id; dokun(t); $(`.tas.el[data-id="${id}"]`)?.focus();
});
addEventListener('resize', () => { const y = sutun(); if (y !== sut) { sut = y; if (D?.oyun) { seriDiz(); ciz(); } } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && ws?.readyState === 3) baglan(); });
baglan();
