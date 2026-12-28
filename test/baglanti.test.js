// Oda bağlantısı: gerçek sunucuya karşı, tarayıcı depoları taklit edilerek

import test from 'node:test';
import assert from 'node:assert/strict';
import { baslat } from '../server/sunucu.js';
import { uzakBaglanti } from '../src/v3/baglanti.js';

const depo = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};
let yenilendi = 0;
globalThis.localStorage = depo();
globalThis.sessionStorage = depo();
globalThis.location = { pathname: '/', search: '', hash: '', reload: () => yenilendi++ };
globalThis.history = { replaceState: (a, b, url) => { location.hash = url.includes('#') ? url.slice(url.indexOf('#')) : ''; } };

// Verilen dinleyiciye gelen ilk çağrı
const bekle = (b, ad) => new Promise((tamam) => {
  let bitti = false;
  b[ad]((...a) => { if (!bitti) { bitti = true; tamam(a); } });
});

test('yeni sekme boş, yenilenen sekme koltuğa döner; oda silinince sayfa yenilenir', async (t) => {
  let sunucu = await baslat({ port: 0 });
  const port = sunucu.port;
  const url = `ws://localhost:${port}/ws`;
  const acik = [];
  const bagla = () => {
    const b = uzakBaglanti({ url });
    acik.push(b);
    return b;
  };
  t.after(async () => {
    acik.forEach((b) => b.kapat());
    await sunucu.kapat();
  });

  const a = bagla();
  const girdi = bekle(a, 'odaDinle');
  a.lobi({ t: 'kur', ad: 'Ali' });
  const [oda] = await girdi;
  assert.equal(location.hash, `#oda=${oda.kod}`);
  assert.equal(a.kayitliAnahtar(oda.kod), oda.anahtar);

  // Sekme deposu boş yeni sekme: localStorage kendiliğinden kullanılmaz
  const sekme = sessionStorage;
  globalThis.sessionStorage = depo();
  assert.equal(bagla().donuluyor, false);
  globalThis.sessionStorage = sekme;

  // Yenileme: aynı sekme deposuyla kendiliğinden döner, eskisi devralındığını öğrenir
  const devir = bekle(a, 'kopmaDinle');
  const yeni = bagla();
  assert.equal(yeni.donuluyor, true);
  const [geriOda] = await bekle(yeni, 'odaDinle');
  assert.equal(geriOda.sen, 0);
  assert.deepEqual(await devir, ['Bu koltuk başka bir sekmede açıldı.', true]);

  // Sunucu kapanıp açılınca yeniden bağlanır; oda silindiği için sayfa yenilenir
  const koptu = bekle(yeni, 'kopmaDinle');
  await sunucu.kapat();
  assert.equal((await koptu)[1], false);
  sunucu = await baslat({ port });
  const sonAn = Date.now() + 10000;
  while (!yenilendi) {
    assert.ok(Date.now() < sonAn, 'sayfa 10 sn içinde yenilenmedi');
    await new Promise((r) => setTimeout(r, 50));
  }
  assert.equal(location.hash, '');
  assert.equal(yeni.kayitliAnahtar(oda.kod), null);
});

test('oda dururken kopan bağlantı aynı koltuğa döner', async (t) => {
  const sunucu = await baslat({ port: 0 });
  const Gercek = globalThis.WebSocket;
  const soketler = [];
  globalThis.WebSocket = class extends Gercek {
    constructor(url) { super(url); soketler.push(this); }
  };
  globalThis.sessionStorage = depo();
  location.hash = '';
  const b = uzakBaglanti({ url: `ws://localhost:${sunucu.port}/ws` });
  t.after(async () => {
    b.kapat();
    globalThis.WebSocket = Gercek;
    await sunucu.kapat();
  });

  const girdi = bekle(b, 'odaDinle');
  b.lobi({ t: 'kur', ad: 'Ali' });
  const [oda] = await girdi;

  const koptu = bekle(b, 'kopmaDinle');
  const dondu = bekle(b, 'baglandiDinle');
  soketler[0].close();
  assert.equal((await koptu)[1], false);
  await dondu;
  assert.equal(soketler.length, 2);
  assert.equal(b.oda.kod, oda.kod);
  assert.equal(b.oda.sen, 0);
});

// Site verisi engelliyken: depo adına erişmek de, çağrıları da fırlatır; kayıt bozuk da olabilir
test('depo hata verince de oda kurulur ve kopan bağlantı koltuğa döner', async (t) => {
  const sunucu = await baslat({ port: 0 });
  const Gercek = globalThis.WebSocket;
  const soketler = [];
  globalThis.WebSocket = class extends Gercek {
    constructor(url) { super(url); soketler.push(this); }
  };
  const asil = ['sessionStorage', 'localStorage'].map((ad) => [ad, Object.getOwnPropertyDescriptor(globalThis, ad)]);
  const engelli = () => { throw new Error('SecurityError'); };
  const acik = [];
  t.after(async () => {
    acik.forEach((b) => b.kapat());
    for (const [ad, tanim] of asil) Object.defineProperty(globalThis, ad, tanim);
    globalThis.WebSocket = Gercek;
    await sunucu.kapat();
  });
  const bagla = () => {
    const b = uzakBaglanti({ url: `ws://localhost:${sunucu.port}/ws` });
    acik.push(b);
    return b;
  };
  location.hash = '';

  // Bozuk kayıt yok sayılır
  for (const bozuk of ['{bozuk', 'null', '5', '{}']) {
    globalThis.sessionStorage = { ...depo(), getItem: () => bozuk };
    assert.equal(bagla().donuluyor, false);
  }

  for (const depoAlani of [{ get: engelli }, { value: { getItem: engelli, setItem: engelli, removeItem: engelli } }]) {
    for (const [ad] of asil) Object.defineProperty(globalThis, ad, { configurable: true, ...depoAlani });
    const b = bagla();
    const girdi = bekle(b, 'odaDinle');
    b.lobi({ t: 'kur', ad: 'Ali' });
    const [oda] = await girdi;
    assert.equal(b.kayitliAnahtar(oda.kod), oda.anahtar);

    const dondu = bekle(b, 'baglandiDinle');
    soketler.at(-1).close();
    await dondu;
    assert.equal(b.oda.kod, oda.kod);
    b.kapat();
    location.hash = '';
  }
});
