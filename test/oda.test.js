import { test } from 'node:test';
import assert from 'node:assert/strict';
import { odaYoneticisi } from '../server/oda.js';
import { KARELER, OY } from '../src/v3/kareler.js';
import { oyunMotoruOlustur } from '../src/v3/oyunMotoru.js';
import { surucuOlustur } from '../src/v3/oyunSurucu.js';

function sahteSaat() {
  let simdi = 0;
  let sira = 0;
  const isler = new Map();
  return {
    setTimeout(fn, ms) { isler.set(++sira, { fn, an: simdi + ms }); return sira; },
    clearTimeout(id) { isler.delete(id); },
    Date: { now: () => simdi },
    ilerle(ms) {
      const hedef = simdi + ms;
      for (;;) {
        const [id, is] = [...isler].filter(([, i]) => i.an <= hedef).sort((a, b) => a[1].an - b[1].an || a[0] - b[0])[0] ?? [];
        if (!is) break;
        isler.delete(id);
        simdi = is.an;
        is.fn();
      }
      simdi = hedef;
    },
    get bekleyenIs() { return isler.size; },
  };
}

// Tekrarlanabilir rastgele (mulberry32)
function tohumlu(a = 1) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function ortam(rastgele = tohumlu(), ek = {}) {
  const saat = sahteSaat();
  const yonetici = odaYoneticisi({ zaman: saat, rastgele, ...ek });
  const istemci = () => {
    const c = { gelen: [], kapandi: false };
    const b = yonetici.baglan((m) => c.gelen.push(JSON.parse(JSON.stringify(m))), () => { c.kapandi = true; });
    c.yolla = (m) => b.mesaj(m);
    c.koptu = () => b.koptu();
    c.son = (t) => c.gelen.findLast((m) => m.t === t);
    c.sayi = (t) => c.gelen.filter((m) => m.t === t).length;
    return c;
  };
  return { saat, istemci, yonetici };
}

// n kişilik bekleme odası; i. kişi i. karakteri seçer
function lobi(n = 2, o = ortam()) {
  const kisiler = [o.istemci()];
  kisiler[0].yolla({ t: 'kur', ad: 'K0' });
  const { kod } = kisiler[0].son('oda');
  for (let i = 1; i < n; i++) {
    const c = o.istemci();
    c.yolla({ t: 'katil', kod, ad: `K${i}` });
    kisiler.push(c);
  }
  kisiler.forEach((c, i) => c.yolla({ t: 'karakter', id: i }));
  return { ...o, kisiler, kod };
}

function oyun(n = 2, o) {
  const l = lobi(n, o);
  l.kisiler[0].yolla({ t: 'basla' });
  return l;
}

const durum = (c) => c.son('olaylar').durum;
// Sırası gelen istemci (i. istemci i. karakter) ve diğeri
const siradaki = (l) => l.kisiler[durum(l.kisiler.find((c) => c.son('olaylar'))).bekleyen.oyuncuId];
const digeri = (l) => l.kisiler.find((c) => c !== siradaki(l));
const komutu = (c, deger = 'zar') => {
  const { no, tip } = durum(c).bekleyen;
  return { t: 'komut', komut: { no, tip, deger, guc: 0 } };
};
const onayla = (kisiler) => kisiler.forEach((c) => c.yolla({ t: 'oynatildi', no: c.son('olaylar').no }));
const hataAlir = (c, mesaj) => {
  const once = c.sayi('hata');
  c.yolla(mesaj);
  assert.equal(c.sayi('hata'), once + 1, 'hata beklenirdi');
  assert.equal(typeof c.son('hata').metin, 'string');
};

test('kur + katıl: 5 harfli kod, ikisi de listede', () => {
  const { kisiler: [a, b], kod } = lobi(2);
  assert.match(kod, /^[ABCDEFGHJKLMNPRSTUVYZ]{5}$/);
  const oa = a.son('oda');
  const ob = b.son('oda');
  assert.deepEqual(oa.oyuncular, [
    { koltuk: 0, ad: 'K0', karakter: 0, bagli: true },
    { koltuk: 1, ad: 'K1', karakter: 1, bagli: true },
  ]);
  assert.deepEqual([oa.sen, ob.sen, oa.kurucu, ob.kurucu, oa.basladi], [0, 1, 0, 0, false]);
  assert.notEqual(oa.anahtar, ob.anahtar);
  assert.ok(!JSON.stringify(oa).includes(ob.anahtar));
});

test('olmayan kod, dolu oda, başlamış oda: hata', () => {
  const l = lobi(4);
  const yeni = l.istemci();
  hataAlir(yeni, { t: 'katil', kod: 'AAAAA', ad: 'X' });
  hataAlir(yeni, { t: 'katil', kod: l.kod, ad: 'X' });
  const m = oyun(2);
  hataAlir(m.istemci(), { t: 'katil', kod: m.kod, ad: 'X' });
});

test('ad 1-16 karakter olmalı', () => {
  const c = ortam().istemci();
  for (const ad of ['', '   ', 'x'.repeat(17), 5]) hataAlir(c, { t: 'kur', ad });
  c.yolla({ t: 'kur', ad: ' ' + 'ç'.repeat(16) + ' ' });
  assert.equal(c.son('oda').oyuncular[0].ad, 'ç'.repeat(16));
});

test('seçilmiş karakter ikinci kişiye verilmez', () => {
  const { kisiler: [a, b] } = lobi(2);
  hataAlir(b, { t: 'karakter', id: 0 });
  for (const id of [-1, 4, 1.5, '2', null]) hataAlir(b, { t: 'karakter', id });
  assert.equal(a.son('oda').oyuncular[1].karakter, 1);
  b.yolla({ t: 'karakter', id: 3 });
  assert.equal(a.son('oda').oyuncular[1].karakter, 3);
});

test('kurucu olmayan ya da tek kişi başlatamaz', () => {
  hataAlir(lobi(1).kisiler[0], { t: 'basla' });
  const { kisiler: [a, b] } = lobi(2);
  hataAlir(b, { t: 'basla' });
  b.koptu();
  hataAlir(a, { t: 'basla' });
  assert.equal(a.sayi('olaylar'), 0);
});

test('başlayınca herkese oda ve olaylar gider; başlayan rastgele', () => {
  const l = oyun(3);
  for (const c of l.kisiler) {
    assert.equal(c.son('oda').basladi, true);
    assert.equal(c.son('olaylar').no, 1);
    assert.equal(c.son('olaylar').kalanMs, 30000);
    assert.equal(c.son('olaylar').olaylar[0].tip, 'tur');
  }
  hataAlir(l.kisiler[1], { t: 'karakter', id: 3 });
  hataAlir(l.kisiler[0], { t: 'basla' });
  const ilk = (r) => durum(oyun(2, ortam(r)).kisiler[0]).bekleyen.oyuncuId;
  assert.equal(ilk(() => 0), 0);
  assert.equal(ilk(() => 0.99), 1);
});

test('komut yalnız o koltuğun karakteri için geçer', () => {
  const l = oyun(2);
  const sira = siradaki(l);
  const once = JSON.stringify(durum(sira));
  // gelen komutta oyuncu kimliği yok, sunucu atar: uydurma kimlik işe yaramaz
  const sahte = komutu(sira);
  sahte.komut.oyuncuId = durum(sira).bekleyen.oyuncuId;
  hataAlir(digeri(l), sahte);
  assert.equal(JSON.stringify(durum(sira)), once);
  assert.equal(sira.sayi('olaylar'), 1);
  const komut = komutu(sira);
  sira.yolla(komut);
  assert.equal(sira.son('olaylar').no, 2);
  assert.ok(sira.son('olaylar').olaylar.some((o) => o.tip === 'zar'));
  hataAlir(sira, komut); // çift tıklama
});

test('karar süresi herkes oynatildi dedikten sonra başlar', () => {
  const l = oyun(2);
  l.saat.ilerle(5000);
  onayla(l.kisiler);
  l.saat.ilerle(29999);
  assert.equal(l.kisiler[0].sayi('olaylar'), 1);
  l.saat.ilerle(1);
  assert.equal(l.kisiler[0].sayi('olaylar'), 2);
});

test('onay gelmese de 15 sn sonra karar süresi başlar', () => {
  const l = oyun(2);
  onayla([l.kisiler[0]]);
  l.saat.ilerle(15000 + 29999);
  assert.equal(l.kisiler[0].sayi('olaylar'), 1);
  l.saat.ilerle(1);
  assert.equal(l.kisiler[0].sayi('olaylar'), 2);
});

test('eski paketin onayı sayılmaz', () => {
  const l = oyun(2);
  siradaki(l).yolla(komutu(siradaki(l)));
  l.kisiler.forEach((c) => c.yolla({ t: 'oynatildi', no: 1 }));
  l.saat.ilerle(30000);
  assert.equal(l.kisiler[0].sayi('olaylar'), 2);
});

test('30 sn dolunca sureDoldu uygulanır, herkese olaylar gider', () => {
  const l = oyun(2);
  onayla(l.kisiler);
  l.saat.ilerle(30000);
  for (const c of l.kisiler) {
    assert.equal(c.son('olaylar').no, 2);
    assert.ok(c.son('olaylar').olaylar.some((o) => o.tip === 'zar'));
  }
});

test('karar sırasında kopanın yerine 1,5 sn sonra oynanır', () => {
  const l = oyun(2);
  onayla(l.kisiler);
  const kalan = digeri(l);
  siradaki(l).koptu();
  assert.equal(kalan.son('oda').oyuncular.filter((o) => !o.bagli).length, 1);
  l.saat.ilerle(1499);
  assert.equal(kalan.sayi('olaylar'), 1);
  l.saat.ilerle(1);
  assert.equal(kalan.sayi('olaylar'), 2);
});

test('sırası kopuk oyuncuya gelince de oyun beklemez', () => {
  const l = oyun(2);
  const kalan = digeri(l);
  siradaki(l).koptu();
  onayla([kalan]);
  l.saat.ilerle(1500);
  assert.equal(kalan.sayi('olaylar'), 2);
});

test('onayı beklenen kopunca kalanların onayı yeter', () => {
  const l = oyun(2);
  assert.equal(l.kisiler[0].son('olaylar').bekliyor, true);
  onayla([siradaki(l)]);
  const kalan = siradaki(l);
  digeri(l).koptu();
  assert.deepEqual(kalan.son('sure'), { t: 'sure', no: 1, bekliyor: false, kalanMs: 30000 });
  l.saat.ilerle(30000);
  assert.equal(kalan.sayi('olaylar'), 2);
});

test('anahtarla dönen aynı koltuğu ve güncel durumu alır; eski bağlantı kapatılır', () => {
  const l = oyun(2);
  onayla(l.kisiler);
  const [a, b] = l.kisiler;
  const { anahtar } = b.son('oda');
  l.saat.ilerle(10000);
  const b2 = l.istemci();
  b2.yolla({ t: 'geri', kod: l.kod, anahtar });
  assert.equal(b.kapandi, true);
  assert.equal(b2.son('oda').sen, 1);
  assert.equal(b2.son('oda').oyuncular.length, 2);
  assert.deepEqual(b2.son('olaylar'), { t: 'olaylar', no: 1, olaylar: [], durum: durum(a), bekliyor: false, kalanMs: 20000 });
  // eski bağlantının geç gelen mesajı ve kapanışı yeni koltuğu etkilemez
  b.yolla({ t: 'basla' });
  b.koptu();
  assert.equal(a.son('oda').oyuncular[1].bagli, true);
  l.saat.ilerle(20000);
  assert.equal(b2.son('olaylar').no, 2);
});

test('karar sırasında kopup dönen kalan süresini alır', () => {
  const l = oyun(2);
  onayla(l.kisiler);
  const sira = siradaki(l);
  const { anahtar } = sira.son('oda');
  l.saat.ilerle(5000);
  sira.koptu();
  l.saat.ilerle(1000);
  const donen = l.istemci();
  donen.yolla({ t: 'geri', kod: l.kod, anahtar });
  assert.equal(donen.son('olaylar').kalanMs, 24000);
  l.saat.ilerle(23999);
  assert.equal(donen.sayi('olaylar'), 1);
  l.saat.ilerle(1);
  assert.equal(donen.sayi('olaylar'), 2);
});

test('yanlış anahtar ya da kod: hata', () => {
  const l = oyun(2);
  hataAlir(l.istemci(), { t: 'geri', kod: l.kod, anahtar: 'uydurma' });
  hataAlir(l.istemci(), { t: 'geri', kod: 'AAAAA', anahtar: l.kisiler[0].son('oda').anahtar });
});

test('kurucu çıkınca yetki sıradakine geçer', () => {
  const { kisiler: [a, b, c] } = lobi(3);
  a.koptu();
  assert.equal(b.son('oda').kurucu, 1);
  hataAlir(c, { t: 'basla' });
  b.yolla({ t: 'basla' });
  assert.equal(c.son('oda').basladi, true);
});

test('herkes kopunca oyun durur, dönünce sürer', () => {
  const l = oyun(2);
  const [a, b] = l.kisiler;
  const { anahtar } = a.son('oda');
  a.koptu();
  b.koptu();
  assert.equal(l.saat.bekleyenIs, 1); // yalnız silme sayacı
  l.saat.ilerle(599999);
  const a2 = l.istemci();
  a2.yolla({ t: 'geri', kod: l.kod, anahtar });
  assert.equal(a2.son('oda').kurucu, 0);
  assert.equal(a2.son('olaylar').no, 1);
  l.saat.ilerle(30000);
  assert.ok(a2.son('olaylar').no >= 2);
});

test('boş oda 10 dk sonra silinir', () => {
  const l = lobi(2);
  const { anahtar } = l.kisiler[0].son('oda');
  l.kisiler.forEach((c) => c.koptu());
  l.saat.ilerle(600000);
  assert.equal(l.saat.bekleyenIs, 0);
  hataAlir(l.istemci(), { t: 'geri', kod: l.kod, anahtar });
  hataAlir(l.istemci(), { t: 'katil', kod: l.kod, ad: 'X' });
});

test("oyun bitince 'yeniden' yalnız kurucudan kabul edilir, aynı odada yeni oyun başlar", () => {
  let motor;
  const surucuKur = (rastgele) => surucuOlustur({ motor: (motor = oyunMotoruOlustur({ OY, KARELER, rastgele })) });
  const l = oyun(2, ortam(tohumlu(), { surucuKur }));
  const [a, b] = l.kisiler;
  hataAlir(a, { t: 'yeniden' }); // oyun sürerken
  // Sırada olmayan iflas ederse sıradaki hamleyle oyun biter
  motor.oyuncuGetir(1 - durum(a).bekleyen.oyuncuId).iflas = true;
  for (let i = 0; i < 20 && !durum(a).kazanan; i++) l.saat.ilerle(40000);
  assert.ok(durum(a).kazanan, 'oyun bitmedi');
  assert.equal(a.son('olaylar').kalanMs, 0);
  assert.equal(l.saat.bekleyenIs, 0);
  const { no } = a.son('olaylar');
  hataAlir(b, { t: 'yeniden' });
  a.yolla({ t: 'yeniden' });
  for (const c of l.kisiler) {
    assert.equal(c.son('olaylar').no, no + 1);
    assert.equal(durum(c).kazanan, null);
    assert.ok(durum(c).bekleyen);
  }
});

test('bozuk mesaj (null, bilinmeyen t, eksik alan) hata döndürür, fırlatmaz', () => {
  const bozuk = [null, undefined, 5, 'x', [], {}, { t: 'yok' }, { t: '__proto__' }, { t: 'kur' }, { t: 'katil' },
    { t: 'katil', kod: 5, ad: 'a' }, { t: 'geri' }, { t: 'karakter' }, { t: 'basla' }, { t: 'komut' },
    { t: 'oynatildi' }, { t: 'yeniden' }];
  const disarida = ortam().istemci();
  for (const m of bozuk) hataAlir(disarida, m);

  const l = oyun(2);
  const c = siradaki(l);
  const { no, tip } = durum(c).bekleyen;
  const icerde = [null, {}, { t: 'yok' }, { t: 'kur', ad: 'a' }, { t: 'katil', kod: l.kod, ad: 'a' }, { t: 'komut' },
    { t: 'komut', komut: null }, { t: 'komut', komut: 'zar' }, { t: 'komut', komut: { no: no + 1, tip } },
    { t: 'komut', komut: { no, tip: 'yok' } }, { t: 'oynatildi' }, { t: 'oynatildi', no: 'x' }];
  for (const m of icerde) hataAlir(c, m);
  assert.equal(c.sayi('olaylar'), 1);
});

test('gönderimi patlayan bağlantı odayı düşürmez', () => {
  const saat = sahteSaat();
  const yonetici = odaYoneticisi({ zaman: saat });
  const b = yonetici.baglan(() => { throw new Error('kapalı soket'); }, () => {});
  b.mesaj({ t: 'kur', ad: 'a' });
  b.mesaj(null);
  b.koptu();
});

test('500 oda varken yeni oda kurulmaz; oda silinince yeniden kurulur', () => {
  const o = ortam();
  const kuranlar = Array.from({ length: 500 }, () => {
    const c = o.istemci();
    c.yolla({ t: 'kur', ad: 'a' });
    return c;
  });
  assert.equal(kuranlar.at(-1).sayi('oda'), 1);
  const fazla = o.istemci();
  hataAlir(fazla, { t: 'kur', ad: 'b' });
  assert.equal(fazla.sayi('oda'), 0);
  kuranlar[0].koptu();
  o.saat.ilerle(600000);
  fazla.yolla({ t: 'kur', ad: 'b' });
  assert.equal(fazla.sayi('oda'), 1);
});

test('bağlı biri karakter seçmeden oyun başlamaz', () => {
  const l = lobi(2);
  const yeni = l.istemci();
  yeni.yolla({ t: 'katil', kod: l.kod, ad: 'Y' });
  hataAlir(l.kisiler[0], { t: 'basla' });
  assert.equal(l.kisiler[0].sayi('olaylar'), 0);
  yeni.koptu(); // kopuk ve seçmemiş olan engel değil
  l.kisiler[0].yolla({ t: 'basla' });
  assert.equal(l.kisiler[0].sayi('olaylar'), 1);
});

test("koltuk devralınınca eski bağlantıya kapanmadan önce 'devralindi' gider", () => {
  const o = ortam();
  const sira = [];
  const l = lobi(1, o);
  const { anahtar } = l.kisiler[0].son('oda');
  const yeni = o.istemci();
  yeni.yolla({ t: 'geri', kod: l.kod, anahtar });
  assert.equal(l.kisiler[0].gelen.at(-1).t, 'devralindi');
  assert.equal(l.kisiler[0].kapandi, true);
  assert.equal(yeni.sayi('devralindi'), 0);
  // sıra: önce mesaj, sonra kapatma
  const eski = o.yonetici.baglan((m) => sira.push(m.t), () => sira.push('kapat'));
  eski.mesaj({ t: 'geri', kod: l.kod, anahtar });
  sira.length = 0;
  o.istemci().yolla({ t: 'geri', kod: l.kod, anahtar });
  assert.deepEqual(sira, ['devralindi', 'kapat']);
});

test('beklenmeyen iç hata fırlatmaz, hata döndürür ve oda bozulmaz', (t) => {
  t.mock.method(console, 'error', () => {});
  let patla = true;
  const surucuKur = (rastgele) => {
    const s = surucuOlustur({ motor: oyunMotoruOlustur({ OY, KARELER, rastgele }) });
    const { basla } = s;
    s.basla = (a) => { if (patla) throw new Error('patladı'); return basla(a); };
    return s;
  };
  const l = lobi(2, ortam(tohumlu(), { surucuKur }));
  hataAlir(l.kisiler[0], { t: 'basla' });
  hataAlir(l.kisiler[0], { get t() { throw new Error('patladı'); } });
  patla = false;
  l.kisiler[0].yolla({ t: 'basla' });
  assert.equal(l.kisiler[1].sayi('olaylar'), 1);
});

// Sırada olmayan iflas ederse sıradaki hamleyle oyun biter
function bitenOyun(n = 2, hazirla = () => {}) {
  let motor;
  const surucuKur = (rastgele) => surucuOlustur({ motor: (motor = oyunMotoruOlustur({ OY, KARELER, rastgele })) });
  const l = lobi(n, ortam(tohumlu(), { surucuKur }));
  hazirla(l);
  l.kisiler[0].yolla({ t: 'basla' });
  const a = l.kisiler[0];
  const sira = durum(a).bekleyen.oyuncuId;
  for (const o of motor.oyuncular) if (o.id !== sira) o.iflas = true;
  for (let i = 0; i < 20 && !durum(a).kazanan; i++) l.saat.ilerle(40000);
  assert.ok(durum(a).kazanan, 'oyun bitmedi');
  return l;
}

test("'yeniden': karakteri olmayan bağlı oyuncu boştaki karakterle oyuna girer", () => {
  let gec;
  const l = bitenOyun(2, (l) => {
    gec = l.istemci();
    gec.yolla({ t: 'katil', kod: l.kod, ad: 'G' });
    const { anahtar } = gec.son('oda');
    gec.koptu();
    gec.anahtar = anahtar;
  });
  const donen = l.istemci();
  donen.yolla({ t: 'geri', kod: l.kod, anahtar: gec.anahtar });
  assert.equal(donen.son('oda').oyuncular[2].karakter, null);
  l.kisiler[0].yolla({ t: 'yeniden' });
  assert.equal(l.kisiler[0].sayi('hata'), 0);
  assert.equal(donen.son('oda').oyuncular[2].karakter, 2);
  assert.equal(durum(donen).kazanan, null);
  assert.ok(durum(donen).bekleyen);
});

test("'yeniden' yine en az 2 bağlı oyuncu ister", () => {
  const l = bitenOyun(2);
  l.kisiler[1].koptu();
  hataAlir(l.kisiler[0], { t: 'yeniden' });
});

test('başlamadan: oda doluyken katılan, kopuk bir koltuğun yerini alır', () => {
  const l = lobi(4);
  const [a, , c] = l.kisiler;
  const { anahtar } = c.son('oda');
  c.koptu();
  const yeni = l.istemci();
  yeni.yolla({ t: 'katil', kod: l.kod, ad: 'Y' });
  assert.equal(yeni.son('oda').sen, 2);
  assert.equal(a.son('oda').oyuncular.length, 4);
  assert.deepEqual(a.son('oda').oyuncular[2], { koltuk: 2, ad: 'Y', karakter: null, bagli: true });
  hataAlir(l.istemci(), { t: 'geri', kod: l.kod, anahtar }); // yeri verildi
  hataAlir(l.istemci(), { t: 'katil', kod: l.kod, ad: 'Z' }); // herkes bağlı: oda dolu
});

test('başlamadan: oda dolu değilken kopuk koltuk korunur, anahtarla dönen karakterini bulur', () => {
  const l = lobi(2);
  const [, b] = l.kisiler;
  const { anahtar } = b.son('oda');
  b.koptu();
  const yeni = l.istemci();
  yeni.yolla({ t: 'katil', kod: l.kod, ad: 'Y' });
  assert.equal(yeni.son('oda').oyuncular.length, 3);
  const donen = l.istemci();
  donen.yolla({ t: 'geri', kod: l.kod, anahtar });
  assert.deepEqual(donen.son('oda').oyuncular[1], { koltuk: 1, ad: 'K1', karakter: 1, bagli: true });
});

test('başlamadan: kopuk koltuğun karakteri alınabilir; dönen yeniden seçer', () => {
  const l = lobi(2);
  const [a, b] = l.kisiler;
  const { anahtar } = b.son('oda');
  b.koptu();
  const yeni = l.istemci();
  yeni.yolla({ t: 'katil', kod: l.kod, ad: 'Y' });
  yeni.yolla({ t: 'karakter', id: 1 });
  assert.equal(yeni.sayi('hata'), 0);
  assert.deepEqual(a.son('oda').oyuncular.map((o) => o.karakter), [0, null, 1]);
  const donen = l.istemci();
  donen.yolla({ t: 'geri', kod: l.kod, anahtar });
  assert.equal(donen.son('oda').oyuncular[1].karakter, null);
  hataAlir(donen, { t: 'karakter', id: 1 }); // alan artık bağlı
  donen.yolla({ t: 'karakter', id: 2 });
  assert.equal(a.son('oda').oyuncular[1].karakter, 2);
});

test('oyun başladıktan sonra kopuk oyuncunun karakteri alınmaz', () => {
  const l = bitenOyun(3);
  l.kisiler[2].koptu();
  hataAlir(l.kisiler[1], { t: 'karakter', id: 2 });
});
