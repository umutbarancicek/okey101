import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';

const KOK = path.join(import.meta.dirname, '..'), PORT = 3199, KAYIT = path.join(mkdtempSync(path.join(tmpdir(), 'okey-')), 'm.json');
const bekle = ms => new Promise(r => setTimeout(r, ms));
async function ac() {
  const p = spawn(process.execPath, ['server.js'], { cwd: KOK, env: { ...process.env, PORT, OKEY_HIZ: 20, OKEY_KAYIT: KAYIT } });
  await new Promise(r => p.stdout.once('data', r)); return p;
}
const kapat = p => new Promise(r => { p.once('exit', r); p.kill('SIGTERM'); });
async function biri() {
  const ws = new WebSocket(`ws://localhost:${PORT}/ws`), o = { ws, d: null, hatalar: [], sohbet: [], anahtar: null };
  ws.on('message', x => { const m = JSON.parse(x); if (m.t === 'durum') o.d = m; if (m.t === 'hata') o.hatalar.push(m.metin); if (m.t === 'oturdu') { o.anahtar = m.anahtar; o.kod = m.kod; } if (m.t === 'sohbet') o.sohbet.push(m.metin); if (m.t === 'masa') o.masa = m; });
  await new Promise(r => ws.once('open', r));
  o.yolla = (t, d = {}) => ws.send(JSON.stringify({ t, ...d }));
  o.olana = async (f, ms = 8000) => { const t = Date.now(); while (!f(o)) { if (Date.now() - t > ms) throw new Error('zaman aşımı ' + f); await bekle(15); } };
  return o;
}

test('masa, gizlilik, kopma, süre, yeniden başlatma', { timeout: 90000 }, async () => {
  let p = await ac();
  try {
    const a = await biri(); a.yolla('kur', { ad: 'Emre', ayar: { el: 3, sure: 30, sahte: 'x' } }); await a.olana(o => o.d);
    const b = await biri(); b.yolla('bak', { kod: a.kod.toLowerCase() }); await b.olana(o => o.masa); assert.equal(b.masa.koltuk[0].ad, 'Emre');
    b.yolla('gir', { kod: a.kod, ad: 'EMRE' }); await b.olana(o => o.hatalar.length); assert.match(b.hatalar[0], /bu isimde/);
    b.yolla('gir', { kod: a.kod, ad: '<b>Ayşe</b>' }); await b.olana(o => o.d);
    b.yolla('basla'); await b.olana(o => o.hatalar.length > 1); assert.match(b.hatalar[1], /masa sahibi/);
    b.yolla('yerDegis', { s: 2 }); await b.olana(o => o.d.ben === 2);
    b.yolla('sohbet', { metin: 'selam' }); await a.olana(o => o.sohbet.includes('selam'));
    // Spam: aynı mesajı 3 kez art arda atan 1 dk susturulur (OKEY_HIZ=20 => 3 sn)
    b.yolla('sohbet', { metin: 'spam' });
    b.yolla('sohbet', { metin: 'spam' });
    b.yolla('sohbet', { metin: 'spam' });
    await b.olana(o => o.hatalar.some(h => /susturuldu/.test(h)));
    await a.olana(o => o.sohbet.some(m => /1 dk susturuldu/.test(m)));
    a.yolla('basla');
    await b.olana(o => o.d.evre === 'basliyor');
    assert.ok(b.d.kalan > 0 && !b.d.oyun);
    a.yolla('basla'); await a.olana(o => o.hatalar.length); assert.match(a.hatalar[0], /başlıyor/);
    await b.olana(o => o.d.evre === 'oyun');
    assert.equal(a.d.koltuk.filter(k => k.bot).length, 2);
    // Başkasının taşı ve anahtarı asla gönderilmez
    const metin = JSON.stringify(a.d); assert.ok(!metin.includes(b.anahtar) && !metin.includes(a.anahtar));
    assert.ok(!('eller' in a.d.oyun)); assert.equal(typeof a.d.oyun.deste, 'number'); assert.equal(a.d.oyun.sonuc, null);
    const kesisen = a.d.oyun.el.filter(i => b.d.oyun.el.includes(i)); assert.equal(kesisen.length, 0);
    // Sıra dışı ve bozuk hamleler reddedilir, sunucu ayakta kalır
    for (const x of ['{', '[]', 'null', '{"t":"__proto__"}', '{"t":"indir","gruplar":[[null]],"tur":"seri"}', '{"t":"isle","id":{},"per":-1}', '{"t":"at","id":"5"}', '{"t":"constructor"}']) a.ws.send(x);
    // Kimse oynamazsa süre dolar, iki kez olunca bilgisayar devralır
    await a.olana(o => o.d.koltuk[0].oto && o.d.koltuk[2].oto, 30000);
    a.yolla('dondum'); await a.olana(o => !o.d.koltuk[0].oto);
    // Kopan geri gelince aynı koltuğa oturur
    b.ws.close(); await a.olana(o => !o.d.koltuk[2].bagli);
    const b2 = await biri(); b2.yolla('bak', { kod: a.kod, anahtar: b.anahtar }); await b2.olana(o => o.d); assert.equal(b2.d.ben, 2);
    // Sunucu yeniden başlasa da oyun kalır
    const el = b2.d.oyun.elNo; await kapat(p); p = await ac();
    const a2 = await biri(); a2.yolla('bak', { kod: a.kod, anahtar: a.anahtar }); await a2.olana(o => o.d); assert.ok(a2.d.oyun.elNo >= el);
    // Süre dolarak, eller arası bekleyerek oyun sonuna kadar gider
    await a2.olana(o => o.d.evre === 'son', 60000); assert.equal(a2.d.oyun.tablo.length, 3);
    a2.yolla('yeniden'); await a2.olana(o => o.d.evre === 'lobi');
    a2.yolla('kalk'); await bekle(100);
    const c = await biri(); c.yolla('bak', { kod: 'ZZZZZ' }); await c.olana(o => o.hatalar.length); assert.match(c.hatalar[0], /artık yok/);
    const s = await fetch(`http://localhost:${PORT}/../server.js`); assert.equal(s.status, 404);
    for (const x of [a, a2, b2, c]) x.ws.close();
  } finally { await kapat(p); }
});
