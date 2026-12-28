import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KARELER, OY } from '../src/v3/kareler.js';
import { oyunMotoruOlustur } from '../src/v3/oyunMotoru.js';
import { surucuOlustur } from '../src/v3/oyunSurucu.js';

// Zarlar basla'dan sonra devreye girer: basla desteyi karmak için de rastgele tüketir
function zarlar(...atislar) {
  let dizi = null;
  return {
    rastgele: () => {
      if (!dizi) return 0;
      assert.ok(dizi.length, 'zar dizisi bitti');
      return (dizi.shift() - 0.5) / 6;
    },
    baslat: () => { dizi = atislar.flat(); },
  };
}

function kur(z = zarlar(), { katilanlar = [0, 1], ilk = 0 } = {}) {
  const motor = oyunMotoruOlustur({ OY, KARELER, rastgele: z.rastgele });
  const s = surucuOlustur({ motor });
  const acilis = s.basla({ katilanlar, ilk });
  z.baslat();
  return Object.assign(s, { motor, acilis });
}

const komutu = (s, deger, ek = {}) => ({ no: s.bekleyen.no, tip: s.bekleyen.tip, deger, ...ek });
const oyna = (s, deger, ek) => s.komut(s.bekleyen.oyuncuId, komutu(s, deger, ek));
const tipler = (olaylar) => olaylar.map((o) => o.tip);
const bul = (olaylar, tip) => olaylar.filter((o) => o.tip === tip);

// Reddedilen komut ne durumu ne bekleyen kararı değiştirir
function reddedilir(s, oyuncuId, komut) {
  const once = JSON.stringify(s.durum());
  const r = s.komut(oyuncuId, komut);
  assert.equal(r.tamam, false);
  assert.deepEqual(r.olaylar, []);
  assert.equal(typeof r.hata, 'string');
  assert.equal(JSON.stringify(s.durum()), once);
}

// Sıradaki oyuncu 1 ormandayken karar ona gelir
function ormanda(z, hazirla = () => {}) {
  const s = kur(z);
  s.motor.ormanaGonder(1);
  hazirla(s.motor.oyuncular[1]);
  return s;
}

test('basla ilk oyuncuya zar kararı açar', () => {
  const s = kur(zarlar(), { katilanlar: [1, 3], ilk: 3 });
  assert.deepEqual(s.acilis, [{ tip: 'tur', oyuncuId: 3 }]);
  assert.deepEqual(s.bekleyen, { no: 1, oyuncuId: 3, tip: 'zar' });
  assert.deepEqual(s.durum(), { ...s.motor.durumAl(), bekleyen: s.bekleyen });
});

test('katılanlar arasında olmayan ilk yerine birinci katılan başlar', () => {
  assert.equal(kur(zarlar(), { katilanlar: [2, 3], ilk: 0 }).bekleyen.oyuncuId, 2);
});

test('ikiden az katılanla oyun başlamaz', () => {
  const s = surucuOlustur({ motor: oyunMotoruOlustur({ OY, KARELER }) });
  for (const katilanlar of [undefined, [], [1], [1, 1], [1, 9]]) {
    assert.throws(() => s.basla({ katilanlar }));
  }
  assert.equal(s.bekleyen, null);
});

test('yeni oyunda karar numarası artmaya devam eder', () => {
  const s = surucuOlustur({ motor: oyunMotoruOlustur({ OY, KARELER }) });
  s.basla({ katilanlar: [0, 1] });
  s.basla({ katilanlar: [0, 1] });
  assert.equal(s.bekleyen.no, 2);
});

test('normal zar yürütür ve sırayı geçirir', () => {
  const s = kur(zarlar([1, 2]));
  const r = oyna(s, undefined, { guc: 0.5 });
  assert.equal(r.tamam, true);
  assert.deepEqual(r.olaylar, [
    { tip: 'zar', oyuncuId: 0, d1: 1, d2: 2, cift: false, guc: 0.5, ormanModu: false },
    { tip: 'yuru', oyuncuId: 0, nereden: 0, adim: 3 },
    { tip: 'tur', oyuncuId: 1 },
  ]);
  assert.equal(s.motor.oyuncular[0].konum, 3);
  assert.equal(s.bekleyen.oyuncuId, 1);
  assert.equal(s.bekleyen.no, 2);
});

test('güç 0..1 aralığına çekilir', () => {
  const s = kur(zarlar([1, 2], [1, 2], [1, 2]));
  assert.equal(oyna(s, undefined, { guc: 7 }).olaylar[0].guc, 1);
  assert.equal(oyna(s, undefined, { guc: -1 }).olaylar[0].guc, 0);
  assert.equal(oyna(s, undefined, { guc: 'x' }).olaylar[0].guc, 0);
});

test('çift atan tekrar oynar', () => {
  const s = kur(zarlar([2, 2]));
  oyna(s);
  assert.equal(s.bekleyen.oyuncuId, 0);
  assert.equal(s.bekleyen.tip, 'zar');
  assert.equal(s.bekleyen.no, 2);
});

test('üçüncü çift ormana gönderir', () => {
  const s = kur(zarlar([1, 1], [2, 2], [3, 3]));
  oyna(s); oyna(s);
  const r = oyna(s);
  assert.deepEqual(tipler(r.olaylar), ['zar', 'orman', 'tur']);
  assert.deepEqual(r.olaylar[1], { tip: 'orman', oyuncuId: 0, sebep: 'cift' });
  assert.equal(s.motor.oyuncular[0].konum, 8);
  assert.equal(s.motor.oyuncular[0].ormanTur, 3);
  assert.equal(s.bekleyen.oyuncuId, 1);
});

test('çift sayacı sıra geçince sıfırlanır', () => {
  const s = kur(zarlar([1, 1], [2, 2], [1, 2], [1, 2], [1, 1]));
  oyna(s); oyna(s); oyna(s); oyna(s);
  assert.equal(bul(oyna(s).olaylar, 'orman').length, 0);
});

test('başlangıçtan geçmek 200, üstüne inmek 300', () => {
  const gec = kur(zarlar([1, 3]));
  gec.motor.oyuncular[0].konum = 30;
  const r = oyna(gec);
  assert.deepEqual(tipler(r.olaylar), ['zar', 'yuru', 'para', 'tur']);
  assert.deepEqual(r.olaylar[2], { tip: 'para', oyuncuId: 0, tutar: 200, sebep: 'gecis' });
  assert.equal(gec.motor.oyuncular[0].para, 1700);

  const in_ = kur(zarlar([1, 3]));
  in_.motor.oyuncular[0].konum = 28;
  assert.deepEqual(bul(oyna(in_).olaylar, 'para'), [{ tip: 'para', oyuncuId: 0, tutar: 300, sebep: 'inis' }]);
  assert.equal(in_.motor.oyuncular[0].para, 1800);
});

test('ormandaki oyuncuya orman kararı sorulur', () => {
  const s = ormanda(zarlar([1, 2]), (o) => { o.mazeretKart = 1; });
  oyna(s);
  assert.deepEqual(s.bekleyen, { no: 2, oyuncuId: 1, tip: 'orman', kalanTur: 3, mazeretKart: 1 });
});

test('ormanda üç başarısız denemede 100 ödenip yürünür', () => {
  const s = ormanda(zarlar([1, 2], [1, 2], [1, 2], [1, 2], [1, 2], [2, 3]));
  oyna(s);
  const ilk = oyna(s, 'zar', { guc: 0.3 });
  assert.deepEqual(ilk.olaylar, [
    { tip: 'zar', oyuncuId: 1, d1: 1, d2: 2, cift: false, guc: 0.3, ormanModu: true },
    { tip: 'tur', oyuncuId: 0 },
  ]);
  oyna(s); oyna(s, 'zar'); oyna(s);
  assert.equal(s.bekleyen.kalanTur, 1);
  const r = oyna(s, 'zar');
  assert.deepEqual(tipler(r.olaylar), ['zar', 'para', 'cikis', 'yuru', 'tur']);
  assert.deepEqual(r.olaylar[1], { tip: 'para', oyuncuId: 1, tutar: -100, sebep: 'orman' });
  assert.deepEqual(r.olaylar[2], { tip: 'cikis', oyuncuId: 1, yol: 'zorunlu' });
  assert.deepEqual(r.olaylar[3], { tip: 'yuru', oyuncuId: 1, nereden: 8, adim: 5 });
  assert.equal(s.motor.oyuncular[1].para, 1400);
  assert.equal(s.motor.oyuncular[1].konum, 13);
});

test('zorunlu çıkış ücretini ödeyemeyen iflas eder, kalan kazanır', () => {
  const s = ormanda(zarlar([1, 2], [1, 2]), (o) => { o.ormanTur = 1; o.para = 50; });
  s.motor.mulkler[1] = { sahip: 1, seviye: 0 };
  oyna(s);
  const r = oyna(s, 'zar');
  assert.deepEqual(tipler(r.olaylar), ['zar', 'para', 'satis', 'iflas', 'bitti']);
  assert.deepEqual(r.olaylar[2], { tip: 'satis', oyuncuId: 1, kareId: 1, ad: 'DEREPAZARI', deger: 39 });
  assert.deepEqual(r.olaylar[3], { tip: 'iflas', oyuncuId: 1 });
  assert.equal(r.olaylar[4].kazanan.id, 0);
  assert.equal(s.bekleyen, null);
  assert.deepEqual(s.sureDoldu(), []);
  reddedilir(s, 0, { no: 2, tip: 'zar' });
});

test('ormandan zarla çıkan ekstra tur almaz', () => {
  const s = ormanda(zarlar([1, 2], [3, 3]));
  oyna(s);
  const r = oyna(s, 'zar');
  assert.deepEqual(tipler(r.olaylar), ['zar', 'cikis', 'yuru', 'tur']);
  assert.deepEqual(r.olaylar[1], { tip: 'cikis', oyuncuId: 1, yol: 'cift' });
  assert.equal(s.motor.oyuncular[1].konum, 14);
  assert.equal(s.bekleyen.oyuncuId, 0);
});

for (const [deger, tutar] of [['ode', -100], ['kart', 0]]) {
  test(`ormandan '${deger}' ile çıkan aynı turda normal zar atar`, () => {
    const s = ormanda(zarlar([1, 2], [2, 2]), (o) => { o.mazeretKart = 1; });
    oyna(s);
    const r = oyna(s, deger);
    assert.deepEqual(r.olaylar, [
      ...(tutar ? [{ tip: 'para', oyuncuId: 1, tutar, sebep: 'orman' }] : []),
      { tip: 'cikis', oyuncuId: 1, yol: deger },
    ]);
    assert.deepEqual(s.bekleyen, { no: 3, oyuncuId: 1, tip: 'zar' });
    assert.equal(s.motor.oyuncular[1].para, 1500 + tutar);
    assert.equal(s.motor.oyuncular[1].mazeretKart, deger === 'kart' ? 0 : 1);
    assert.equal(oyna(s).olaylar[0].ormanModu, false);
    assert.equal(s.bekleyen.oyuncuId, 1); // normal zarda çift ekstra tur verir
  });
}

test('parasız ödeme, kartsız kart ve uydurma değer reddedilir', () => {
  const s = ormanda(zarlar([1, 2]), (o) => { o.para = 99; });
  oyna(s);
  for (const deger of ['ode', 'kart', 'uc', undefined, null]) reddedilir(s, 1, komutu(s, deger));
});

test('eski no ile gelen komut reddedilir', () => {
  const s = kur(zarlar([2, 2]));
  const k = komutu(s);
  s.komut(0, k);
  reddedilir(s, 0, k);
});

test('sırası olmayanın, yanlış tipli ve bozuk komut reddedilir', () => {
  const s = kur();
  reddedilir(s, 1, komutu(s));
  reddedilir(s, 0, { ...komutu(s), tip: 'satinAl' });
  reddedilir(s, 0, null);
  reddedilir(s, 0, undefined);
});

test('sureDoldu zar kararında zarı atar', () => {
  const s = kur(zarlar([1, 2]));
  const olaylar = s.sureDoldu();
  assert.equal(olaylar[0].tip, 'zar');
  assert.equal(olaylar[0].guc, 0);
  assert.equal(s.bekleyen.oyuncuId, 1);
});

test('sureDoldu orman kararında çift zar dener', () => {
  const s = ormanda(zarlar([1, 2], [1, 2]));
  oyna(s);
  assert.equal(s.sureDoldu()[0].ormanModu, true);
  assert.equal(s.motor.oyuncular[1].ormanTur, 2);
});

test('bekleyen ve durum kopyadır', () => {
  const s = kur();
  s.bekleyen.oyuncuId = 1;
  s.durum().bekleyen.no = 99;
  assert.deepEqual(s.bekleyen, { no: 1, oyuncuId: 0, tip: 'zar' });
});
