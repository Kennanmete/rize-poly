import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as bekle } from 'node:timers/promises';
import WebSocket from 'ws';
import { baslat } from '../server/sunucu.js';

// Geçici dist; yanında dışarı sızmaması gereken bir dosya
async function ortam(t, ek = {}) {
  const kok = mkdtempSync(join(tmpdir(), 'rize-sunucu-'));
  const dist = join(kok, 'dist');
  mkdirSync(join(dist, 'assets'), { recursive: true });
  writeFileSync(join(dist, 'index.html'), '<p>oyun</p>');
  writeFileSync(join(dist, 'assets', 'a.js'), 'export default 1;');
  writeFileSync(join(kok, 'package.json'), 'GIZLI');
  const sunucu = await baslat({ port: 0, dist, ...ek });
  const soketler = [];
  t.after(async () => {
    for (const s of soketler) s.terminate();
    await sunucu.kapat();
    rmSync(kok, { recursive: true, force: true });
  });
  const istemci = async (secenek) => {
    const ws = new WebSocket(`ws://127.0.0.1:${sunucu.port}/ws`, secenek);
    soketler.push(ws);
    const gelen = [];
    const bekleyenler = [];
    ws.on('message', (veri) => {
      gelen.push(JSON.parse(veri));
      for (const b of bekleyenler) b();
    });
    ws.on('error', () => {});
    await once(ws, 'open');
    return {
      ws,
      gelen,
      yolla: (m) => ws.send(JSON.stringify(m)),
      // Koşula uyan ilk mesajı bekler
      al: (kosul) => new Promise((coz) => {
        const bak = () => { const m = gelen.find(kosul); if (m) coz(m); };
        bekleyenler.push(bak);
        bak();
      }),
    };
  };
  // Yol olduğu gibi gider; fetch '..' parçalarını kendisi temizlerdi
  const getir = (yol, method = 'GET') => new Promise((coz, red) => {
    request({ host: '127.0.0.1', port: sunucu.port, path: yol, method }, (yanit) => {
      let govde = '';
      yanit.on('data', (p) => { govde += p; });
      yanit.on('end', () => coz({ kod: yanit.statusCode, tur: yanit.headers['content-type'], govde }));
    }).on('error', red).end();
  });
  return { sunucu, istemci, getir, dist };
}

const oda = (kosul = () => true) => (m) => m.t === 'oda' && kosul(m);
const kapanis = (ws) => once(ws, 'close').then(([kod]) => kod);

async function ikiKisi(istemci, secenek) {
  const a = await istemci();
  a.yolla({ t: 'kur', ad: 'Ali' });
  const { kod } = await a.al(oda());
  const b = await istemci(secenek);
  b.yolla({ t: 'katil', kod, ad: 'Veli' });
  await b.al(oda());
  return { a, b, kod };
}

test('iki gerçek bağlantı oda kurup oyunu başlatır', { timeout: 5000 }, async (t) => {
  const { istemci } = await ortam(t);
  const { a, b, kod } = await ikiKisi(istemci);
  a.yolla({ t: 'karakter', id: 0 });
  b.yolla({ t: 'karakter', id: 1 });
  await a.al(oda((m) => m.oyuncular.every((o) => o.karakter !== null) && m.oyuncular.length === 2));
  a.yolla({ t: 'basla' });
  for (const c of [a, b]) {
    const paket = await c.al((m) => m.t === 'olaylar');
    assert.ok(paket.olaylar.length);
    assert.ok((await c.al(oda((m) => m.basladi))).kod === kod);
  }
});

test('JSON olmayan mesaj sunucuyu düşürmez', { timeout: 5000 }, async (t) => {
  const { istemci } = await ortam(t);
  const a = await istemci();
  for (const veri of ['{bozuk', 'null', '7', Buffer.from([0, 255, 1])]) a.ws.send(veri);
  await a.al((m) => m.t === 'hata');
  a.yolla({ t: 'kur', ad: 'Ali' });
  assert.equal((await a.al(oda())).sen, 0);
});

test('4 KB üstü mesaj bağlantıyı kapatır', { timeout: 5000 }, async (t) => {
  const { istemci } = await ortam(t);
  const a = await istemci();
  const kapandi = kapanis(a.ws);
  a.yolla({ t: 'kur', ad: 'x'.repeat(5000) });
  assert.equal(await kapandi, 1009);
  const b = await istemci();
  b.yolla({ t: 'kur', ad: 'Ali' });
  await b.al(oda());
});

test('saniyede 50 mesaj serbest, 51. bağlantıyı kapatır', { timeout: 5000 }, async (t) => {
  const { istemci } = await ortam(t);
  const a = await istemci();
  for (let i = 0; i < 50; i++) a.yolla({ t: 'yok' });
  await a.al(() => a.gelen.length === 50);
  assert.equal(a.ws.readyState, WebSocket.OPEN);
  const kapandi = kapanis(a.ws);
  a.yolla({ t: 'yok' });
  assert.equal(await kapandi, 1008);
});

test('bozuk WebSocket çerçevesi sunucuyu düşürmez', { timeout: 5000 }, async (t) => {
  const { istemci } = await ortam(t);
  const a = await istemci();
  const kapandi = kapanis(a.ws);
  a.ws._socket.write(Buffer.from([0x83, 0x80, 0, 0, 0, 0])); // ayrılmış işlem kodu
  await kapandi;
  const b = await istemci();
  b.yolla({ t: 'kur', ad: 'Ali' });
  await b.al(oda());
});

test('pong vermeyen bağlantı koparılır ve koltuk boşalır', { timeout: 5000 }, async (t) => {
  const { istemci } = await ortam(t, { pingMs: 50 });
  const { a, b } = await ikiKisi(istemci, { autoPong: false });
  await a.al(oda((m) => m.oyuncular[1]?.bagli === false));
  if (b.ws.readyState !== WebSocket.CLOSED) await once(b.ws, 'close');
  await bekle(150);
  assert.equal(a.ws.readyState, WebSocket.OPEN);
});

test('/ws dışındaki yükseltme isteği reddedilir', { timeout: 5000 }, async (t) => {
  const { sunucu } = await ortam(t);
  const ws = new WebSocket(`ws://127.0.0.1:${sunucu.port}/baska`);
  await once(ws, 'error');
});

test('dist içindeki dosyalar doğru türle sunulur', { timeout: 5000 }, async (t) => {
  const { getir } = await ortam(t);
  assert.deepEqual(await getir('/'), { kod: 200, tur: 'text/html; charset=utf-8', govde: '<p>oyun</p>' });
  const js = await getir('/assets/a.js?v=1');
  assert.equal(js.kod, 200);
  assert.equal(js.tur, 'text/javascript; charset=utf-8');
  assert.equal((await getir('/yok.png')).kod, 404);
  assert.equal((await getir('/assets')).kod, 404);
  assert.equal((await getir('/', 'POST')).kod, 405);
});

test("dist dışına çıkan yol ('/..%2f..%2fpackage.json') 404 verir", { timeout: 5000 }, async (t) => {
  const { getir } = await ortam(t);
  const yollar = [
    '/..%2f..%2fpackage.json', '/..%2fpackage.json', '/../package.json', '/%2e%2e/package.json',
    '/..%5cpackage.json', '/assets/..%2f..%2fpackage.json', '//..%2fpackage.json', '/%00', '/%zz',
    '/..%252fpackage.json', '/C:%5cWindows%5cwin.ini', '/%5c%5cyok%5cpaylasim%5ca',
  ];
  for (const yol of yollar) {
    const yanit = await getir(yol);
    assert.equal(yanit.kod, 404, yol);
    assert.ok(!yanit.govde.includes('GIZLI'), yol);
  }
  assert.equal((await getir('/')).kod, 200);
});

test("assets/ kalıcı saklanır, diğerleri her seferinde sorulur; değişmeyene 304", { timeout: 5000 }, async (t) => {
  const { sunucu } = await ortam(t);
  const al = (yol, secenek) => fetch(`http://127.0.0.1:${sunucu.port}${yol}`, secenek);
  for (const [yol, saklama] of [['/', 'no-cache'], ['/assets/a.js', 'public, max-age=31536000, immutable']]) {
    const ilk = await al(yol);
    await ilk.text();
    assert.equal(ilk.headers.get('cache-control'), saklama, yol);
    const etag = ilk.headers.get('etag');
    assert.ok(etag, yol);
    for (const method of ['GET', 'HEAD']) {
      for (const deger of [etag, `"eski", ${etag}`, etag.replace('W/', ''), '*']) {
        const yine = await al(yol, { method, headers: { 'if-none-match': deger } });
        assert.equal(yine.status, 304, `${yol} ${method} ${deger}`);
        assert.equal(yine.headers.get('etag'), etag);
        assert.equal(yine.headers.get('cache-control'), saklama);
        assert.equal(await yine.text(), '');
      }
    }
    const farkli = await al(yol, { headers: { 'if-none-match': '"eski"' } });
    assert.equal(farkli.status, 200, yol);
    assert.ok(await farkli.text());
  }
});

test('dosya değişince ETag da değişir', { timeout: 5000 }, async (t) => {
  const { sunucu, dist } = await ortam(t);
  const al = (headers) => fetch(`http://127.0.0.1:${sunucu.port}/`, { headers });
  const ilk = await al();
  await ilk.text();
  writeFileSync(join(dist, 'index.html'), '<p>yeni oyun</p>');
  const sonra = await al({ 'if-none-match': ilk.headers.get('etag') });
  assert.equal(sonra.status, 200);
  assert.equal(await sonra.text(), '<p>yeni oyun</p>');
});
