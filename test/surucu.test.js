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

// Kare etkisini sınamayan testler: sahipsiz mülk sorusu pas geçilir
function atGec(s, deger, ek) {
  const r = oyna(s, deger, ek);
  if (s.bekleyen?.tip === 'satinAl') r.olaylar.push(...oyna(s, null).olaylar);
  return r;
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
  const r = atGec(s, undefined, { guc: 0.5 });
  assert.equal(r.tamam, true);
  assert.deepEqual(r.olaylar, [
    { tip: 'zar', oyuncuId: 0, d1: 1, d2: 2, cift: false, guc: 0.5, ormanModu: false },
    { tip: 'yuru', oyuncuId: 0, nereden: 0, adim: 3 },
    { tip: 'tur', oyuncuId: 1 },
  ]);
  assert.equal(s.motor.oyuncular[0].konum, 3);
  assert.equal(s.bekleyen.oyuncuId, 1);
  assert.equal(s.bekleyen.no, 3);
});

test('güç 0..1 aralığına çekilir', () => {
  const s = kur(zarlar([1, 2], [1, 2], [1, 2]));
  assert.equal(atGec(s, undefined, { guc: 7 }).olaylar[0].guc, 1);
  assert.equal(atGec(s, undefined, { guc: -1 }).olaylar[0].guc, 0);
  assert.equal(atGec(s, undefined, { guc: 'x' }).olaylar[0].guc, 0);
});

test('çift atan tekrar oynar', () => {
  const s = kur(zarlar([2, 2]));
  atGec(s);
  assert.equal(s.bekleyen.oyuncuId, 0);
  assert.equal(s.bekleyen.tip, 'zar');
  assert.equal(s.bekleyen.no, 3);
});

test('üçüncü çift ormana gönderir', () => {
  const s = kur(zarlar([1, 1], [2, 2], [3, 3]));
  atGec(s); atGec(s);
  const r = atGec(s);
  assert.deepEqual(tipler(r.olaylar), ['zar', 'orman', 'tur']);
  assert.deepEqual(r.olaylar[1], { tip: 'orman', oyuncuId: 0, sebep: 'cift' });
  assert.equal(s.motor.oyuncular[0].konum, 8);
  assert.equal(s.motor.oyuncular[0].ormanTur, 3);
  assert.equal(s.bekleyen.oyuncuId, 1);
});

test('çift sayacı sıra geçince sıfırlanır', () => {
  const s = kur(zarlar([1, 1], [2, 2], [1, 2], [1, 2], [1, 1]));
  atGec(s); atGec(s); atGec(s); atGec(s);
  assert.equal(bul(atGec(s).olaylar, 'orman').length, 0);
});

test('başlangıçtan geçmek 200, üstüne inmek 300', () => {
  const gec = kur(zarlar([1, 3]));
  gec.motor.oyuncular[0].konum = 30;
  const r = atGec(gec);
  assert.deepEqual(tipler(r.olaylar), ['zar', 'yuru', 'para', 'tur']);
  assert.deepEqual(r.olaylar[2], { tip: 'para', oyuncuId: 0, tutar: 200, sebep: 'gecis' });
  assert.equal(gec.motor.oyuncular[0].para, 1700);

  const in_ = kur(zarlar([1, 3]));
  in_.motor.oyuncular[0].konum = 28;
  assert.deepEqual(bul(atGec(in_).olaylar, 'para'), [{ tip: 'para', oyuncuId: 0, tutar: 300, sebep: 'inis' }]);
  assert.equal(in_.motor.oyuncular[0].para, 1800);
});

test('ormandaki oyuncuya orman kararı sorulur', () => {
  const s = ormanda(zarlar([1, 2]), (o) => { o.mazeretKart = 1; });
  atGec(s);
  assert.deepEqual(s.bekleyen, { no: 3, oyuncuId: 1, tip: 'orman', kalanTur: 3, mazeretKart: 1 });
});

test('ormanda üç başarısız denemede 100 ödenip yürünür', () => {
  const s = ormanda(zarlar([1, 2], [1, 2], [1, 2], [1, 2], [1, 2], [2, 3]));
  atGec(s);
  const ilk = atGec(s, 'zar', { guc: 0.3 });
  assert.deepEqual(ilk.olaylar, [
    { tip: 'zar', oyuncuId: 1, d1: 1, d2: 2, cift: false, guc: 0.3, ormanModu: true },
    { tip: 'tur', oyuncuId: 0 },
  ]);
  atGec(s); atGec(s, 'zar'); atGec(s);
  assert.equal(s.bekleyen.kalanTur, 1);
  const r = atGec(s, 'zar');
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
  atGec(s);
  const r = atGec(s, 'zar');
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
  atGec(s);
  const r = atGec(s, 'zar');
  assert.deepEqual(tipler(r.olaylar), ['zar', 'cikis', 'yuru', 'tur']);
  assert.deepEqual(r.olaylar[1], { tip: 'cikis', oyuncuId: 1, yol: 'cift' });
  assert.equal(s.motor.oyuncular[1].konum, 14);
  assert.equal(s.bekleyen.oyuncuId, 0);
});

for (const [deger, tutar] of [['ode', -100], ['kart', 0]]) {
  test(`ormandan '${deger}' ile çıkan aynı turda normal zar atar`, () => {
    const s = ormanda(zarlar([1, 2], [2, 2]), (o) => { o.mazeretKart = 1; });
    atGec(s);
    const r = atGec(s, deger);
    assert.deepEqual(r.olaylar, [
      ...(tutar ? [{ tip: 'para', oyuncuId: 1, tutar, sebep: 'orman' }] : []),
      { tip: 'cikis', oyuncuId: 1, yol: deger },
    ]);
    assert.deepEqual(s.bekleyen, { no: 4, oyuncuId: 1, tip: 'zar' });
    assert.equal(s.motor.oyuncular[1].para, 1500 + tutar);
    assert.equal(s.motor.oyuncular[1].mazeretKart, deger === 'kart' ? 0 : 1);
    assert.equal(atGec(s).olaylar[0].ormanModu, false);
    assert.equal(s.bekleyen.oyuncuId, 1); // normal zarda çift ekstra tur verir
  });
}

test('parasız ödeme, kartsız kart ve uydurma değer reddedilir', () => {
  const s = ormanda(zarlar([1, 2]), (o) => { o.para = 99; });
  atGec(s);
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
  s.sureDoldu(); // satın alma pas
  assert.equal(olaylar[0].tip, 'zar');
  assert.equal(olaylar[0].guc, 0);
  assert.equal(s.bekleyen.oyuncuId, 1);
});

test('sureDoldu orman kararında çift zar dener', () => {
  const s = ormanda(zarlar([1, 2], [1, 2]));
  atGec(s);
  assert.equal(s.sureDoldu()[0].ormanModu, true);
  assert.equal(s.motor.oyuncular[1].ormanTur, 2);
});

test('bekleyen ve durum kopyadır', () => {
  const s = kur();
  s.bekleyen.oyuncuId = 1;
  s.durum().bekleyen.no = 99;
  assert.deepEqual(s.bekleyen, { no: 1, oyuncuId: 0, tip: 'zar' });
});

// ---------- Kare etkileri ve kazanma ----------

function durumKur(s, degistir) {
  const d = s.motor.durumAl();
  degistir(d);
  s.motor.durumYukle(d);
}

// Oyuncu 0 'konum'dan [1,2] atar (3 kare)
function inis(konum, degistir = () => {}, z = zarlar([1, 2])) {
  const s = kur(z);
  durumKur(s, (d) => { d.oyuncular[0].konum = konum; degistir(d); });
  return s;
}

const sahiplik = (d, sahip, kareler, seviye = 0) => {
  for (const id of kareler) d.mulkler[id] = { sahip, seviye };
};

// Şans destesi yerine sırayla verilen kartlar çekilir
function kartlar(s, ...liste) {
  s.motor.sansCek = () => ({ ...liste.shift() });
  return s;
}

test('sahipsiz mülk: karar, ödeme, yapi olayı', () => {
  const s = inis(0);
  const r = oyna(s);
  assert.deepEqual(tipler(r.olaylar), ['zar', 'yuru']);
  assert.equal(s.bekleyen.tip, 'satinAl');
  assert.equal(s.bekleyen.kareId, 3);
  assert.deepEqual(s.bekleyen.secenekler, s.motor.yukseltmeSecenekleri(0, 3));
  const { maliyet } = s.bekleyen.secenekler[1];
  const al = oyna(s, 1);
  assert.deepEqual(al.olaylar, [
    { tip: 'yapi', oyuncuId: 0, kareId: 3, seviye: 1, islem: 'al', bedel: maliyet, eskiSahip: null },
    { tip: 'tur', oyuncuId: 1 },
  ]);
  assert.equal(s.motor.oyuncular[0].para, 1500 - maliyet);
  assert.deepEqual(s.motor.mulkler[3], { sahip: 0, seviye: 1 });
});

test('parası yetmeyen ve uydurma seviye reddedilir, durum aynı kalır', () => {
  const s = inis(0, (d) => { d.oyuncular[0].para = 90; });
  oyna(s);
  for (const deger of [1, 3, 4, -1, 0.5, '0', true, undefined, {}]) reddedilir(s, 0, komutu(s, deger));
  s.bekleyen.secenekler[3].karsilanabilir = true; // kopya değişse de sürücü etkilenmez
  reddedilir(s, 0, komutu(s, 3));
  assert.equal(oyna(s, 0).tamam, true);
});

test('pas geçince mülk sahipsiz kalır', () => {
  const s = inis(0);
  oyna(s);
  assert.deepEqual(oyna(s, null).olaylar, [{ tip: 'tur', oyuncuId: 1 }]);
  assert.equal(s.motor.mulkler[3].sahip, null);
  assert.equal(s.motor.oyuncular[0].para, 1500);
});

test('karar sonrası çift ekstra tur verir', () => {
  const s = inis(1, undefined, zarlar([1, 1]));
  oyna(s);
  oyna(s, null);
  assert.equal(s.bekleyen.tip, 'zar');
  assert.equal(s.bekleyen.oyuncuId, 0);
});

test('kendi mülkünde yükseltme sorulur', () => {
  const s = inis(0, (d) => sahiplik(d, 0, [3]));
  oyna(s);
  assert.equal(s.bekleyen.tip, 'yukselt');
  assert.equal(s.bekleyen.kareId, 3);
  reddedilir(s, 0, komutu(s, 0));
  reddedilir(s, 0, komutu(s, 4));
  const { maliyet } = s.bekleyen.secenekler.find((x) => x.hedefSeviye === 2);
  assert.deepEqual(oyna(s, 2).olaylar[0],
    { tip: 'yapi', oyuncuId: 0, kareId: 3, seviye: 2, islem: 'yukselt', bedel: maliyet, eskiSahip: null });
  assert.equal(s.motor.oyuncular[0].para, 1500 - maliyet);
});

test('oteli olan kendi mülkünde karar yok', () => {
  const s = inis(0, (d) => sahiplik(d, 0, [3], 4));
  oyna(s);
  assert.equal(s.bekleyen.oyuncuId, 1);
});

test('kira ödenir, ardından devralma sorulur', () => {
  const s = inis(0, (d) => sahiplik(d, 1, [3]));
  const r = oyna(s);
  assert.deepEqual(bul(r.olaylar, 'para'), [
    { tip: 'para', oyuncuId: 0, tutar: -14, sebep: 'kira' },
    { tip: 'para', oyuncuId: 1, tutar: 14, sebep: 'kira' },
  ]);
  assert.deepEqual(s.bekleyen, { no: 2, oyuncuId: 0, tip: 'devral', kareId: 3, bedel: 148, sahip: 1, seviye: 0 });
  for (const deger of [null, 1, 'true', undefined]) reddedilir(s, 0, komutu(s, deger));
  const k = komutu(s, true);
  assert.deepEqual(s.komut(0, k).olaylar, [
    { tip: 'yapi', oyuncuId: 0, kareId: 3, seviye: 0, islem: 'devral', bedel: 148, eskiSahip: 1 },
    { tip: 'tur', oyuncuId: 1 },
  ]);
  assert.equal(s.motor.mulkler[3].sahip, 0);
  assert.equal(s.motor.oyuncular[0].para, 1500 - 14 - 148);
  assert.equal(s.motor.oyuncular[1].para, 1500 + 14 + 148);
  reddedilir(s, 0, k); // çift tıklama
});

test('devralma pas geçilir', () => {
  const s = inis(0, (d) => sahiplik(d, 1, [3]));
  oyna(s);
  assert.deepEqual(oyna(s, false).olaylar, [{ tip: 'tur', oyuncuId: 1 }]);
  assert.equal(s.motor.mulkler[3].sahip, 1);
});

test('oteli olan kare devralmaya sorulmaz', () => {
  const s = inis(0, (d) => sahiplik(d, 1, [3], 4));
  oyna(s);
  assert.equal(s.bekleyen.tip, 'zar');
  assert.equal(s.bekleyen.oyuncuId, 1);
});

test('kiraya yetmeyen: satış, sonra iflas, kalan kazanır', () => {
  const s = inis(28, (d) => {
    sahiplik(d, 0, [1]);
    sahiplik(d, 1, [31], 4);
    d.oyuncular[0].para = 5;
  });
  const r = oyna(s);
  assert.deepEqual(tipler(r.olaylar), ['zar', 'yuru', 'para', 'satis', 'iflas', 'para', 'bitti']);
  assert.equal(r.olaylar[2].tutar, -44);
  assert.equal(r.olaylar[5].tutar, 44);
  assert.equal(r.olaylar[6].kazanan.id, 1);
  assert.equal(s.bekleyen, null);
});

test('vergi karesi vergiHesapla kadar keser', () => {
  const s = inis(27, (d) => sahiplik(d, 0, [31], 4));
  const tutar = s.motor.vergiHesapla(0);
  const r = oyna(s);
  assert.deepEqual(bul(r.olaylar, 'para'), [{ tip: 'para', oyuncuId: 0, tutar: -tutar, sebep: 'vergi' }]);
  assert.equal(s.motor.oyuncular[0].para, 1500 - tutar);
  assert.equal(s.bekleyen.oyuncuId, 1);
});

test('orman karesi ormana kapatır, çift ekstra tur vermez', () => {
  const s = inis(6, undefined, zarlar([1, 1]));
  const r = oyna(s);
  assert.deepEqual(r.olaylar.slice(2), [{ tip: 'orman', oyuncuId: 0, sebep: 'kare' }, { tip: 'tur', oyuncuId: 1 }]);
  assert.equal(s.motor.oyuncular[0].ormanTur, 3);
});

test('festivalde yalnız kendi mülkü seçilir', () => {
  const s = inis(13, (d) => { sahiplik(d, 0, [1, 5]); sahiplik(d, 1, [2]); });
  oyna(s);
  assert.deepEqual(s.bekleyen, { no: 2, oyuncuId: 0, tip: 'festival', uygunMulkler: [1, 5] });
  for (const deger of [2, 3, 16, '1', undefined, true]) reddedilir(s, 0, komutu(s, deger));
  s.bekleyen.uygunMulkler.push(2);
  reddedilir(s, 0, komutu(s, 2));
  assert.deepEqual(oyna(s, 5).olaylar, [
    { tip: 'festival', oyuncuId: 0, kare: 5, carpan: 2 },
    { tip: 'tur', oyuncuId: 1 },
  ]);
  assert.deepEqual(s.motor.durumAl().festival, { kare: 5, carpan: 2 });
});

test('mülkü olmayana festival sorulmaz; festival atlanabilir', () => {
  const bos = inis(13);
  oyna(bos);
  assert.equal(bos.bekleyen.oyuncuId, 1);

  const s = inis(13, (d) => sahiplik(d, 0, [1]));
  oyna(s);
  assert.deepEqual(oyna(s, null).olaylar, [{ tip: 'tur', oyuncuId: 1 }]);
});

// Oyuncu 0 havalimanına iner, oyuncu 1 oynar, sıra uçuşla geri gelir
function ucusta() {
  const s = inis(22, undefined, zarlar([1, 1], [1, 2], [1, 2], [1, 2]));
  oyna(s);
  assert.equal(s.bekleyen.oyuncuId, 1); // çift olsa da ekstra tur yok
  oyna(s);
  oyna(s, null);
  assert.deepEqual(s.bekleyen, { no: 4, oyuncuId: 0, tip: 'ucus' });
  return s;
}

test('havalimanında sonraki tur uçuş sorulur; bulunduğu kareye uçuş reddedilir', () => {
  const s = ucusta();
  for (const deger of [24, -1, 32, 1.5, '3', null, undefined]) reddedilir(s, 0, komutu(s, deger));
  const r = oyna(s, 3);
  assert.deepEqual(r.olaylar, [
    { tip: 'ucus', oyuncuId: 0, nereden: 24, hedef: 3 },
    { tip: 'para', oyuncuId: 0, tutar: 200, sebep: 'gecis' },
  ]);
  assert.equal(s.motor.oyuncular[0].ucakHazir, false);
  assert.equal(s.bekleyen.tip, 'satinAl');
  assert.equal(s.bekleyen.kareId, 3);
});

test("uçuşta 'zar' ve süre dolması normal zar atar", () => {
  for (const at of [(s) => oyna(s, 'zar').olaylar, (s) => s.sureDoldu()]) {
    const s = ucusta();
    const olaylar = at(s);
    assert.equal(olaylar[0].tip, 'zar');
    assert.equal(olaylar[0].ormanModu, false);
    assert.deepEqual(olaylar[1], { tip: 'yuru', oyuncuId: 0, nereden: 24, adim: 3 });
    assert.equal(s.motor.oyuncular[0].ucakHazir, false);
  }
});

test('şans geri adım kartı inilen karenin etkisini uygular', () => {
  const kart = { tur: 'adim', adim: -2 };
  const s = kartlar(inis(9), kart);
  const r = oyna(s);
  assert.deepEqual(r.olaylar.slice(2), [
    { tip: 'sans', oyuncuId: 0, kart },
    { tip: 'yuru', oyuncuId: 0, nereden: 12, adim: -2 },
  ]);
  assert.equal(s.bekleyen.tip, 'satinAl');
  assert.equal(s.bekleyen.kareId, 10);
});

test('şans zinciri iki halkada kesilir', () => {
  const ileri = { tur: 'adim', adim: 8 };
  const s = kartlar(inis(9), ileri, ileri, ileri);
  const r = oyna(s);
  assert.equal(bul(r.olaylar, 'sans').length, 3);
  assert.equal(s.motor.oyuncular[0].konum, 4);
  assert.equal(s.bekleyen.oyuncuId, 1);
});

test('git kartı hedefe uçurur; bulunulan kareyse zincir yok', () => {
  const git = { tur: 'git', hedefKare: 0 };
  const s = kartlar(inis(9), git);
  assert.deepEqual(oyna(s).olaylar.slice(3), [
    { tip: 'ucus', oyuncuId: 0, nereden: 12, hedef: 0 },
    { tip: 'para', oyuncuId: 0, tutar: 300, sebep: 'inis' },
    { tip: 'tur', oyuncuId: 1 },
  ]);

  const ayni = kartlar(inis(9), { tur: 'git', hedefKare: 12 });
  assert.equal(bul(oyna(ayni).olaylar, 'sans').length, 1);
  assert.equal(ayni.bekleyen.oyuncuId, 1);
});

test('orman kartı ekstra turu siler', () => {
  const s = kartlar(inis(10, undefined, zarlar([1, 1])), { tur: 'orman' });
  const r = oyna(s);
  assert.deepEqual(r.olaylar.slice(3), [{ tip: 'orman', oyuncuId: 0, sebep: 'kart' }, { tip: 'tur', oyuncuId: 1 }]);
});

test('şans para, herkesten alma ve bakım kartları para olayı verir', () => {
  const para = kartlar(inis(9), { tur: 'para', tutar: -90 });
  assert.deepEqual(bul(oyna(para).olaylar, 'para'), [{ tip: 'para', oyuncuId: 0, tutar: -90, sebep: 'sans' }]);

  const herkes = kartlar(inis(9), { tur: 'herkesten_al', tutar: 50 });
  assert.deepEqual(bul(oyna(herkes).olaylar, 'para'), [
    { tip: 'para', oyuncuId: 1, tutar: -50, sebep: 'sans' },
    { tip: 'para', oyuncuId: 0, tutar: 50, sebep: 'sans' },
  ]);

  const bakim = kartlar(inis(9, (d) => sahiplik(d, 0, [1], 2)), { tur: 'bakim', evBasi: 35, otelBasi: 90 });
  assert.deepEqual(bul(oyna(bakim).olaylar, 'para'), [{ tip: 'para', oyuncuId: 0, tutar: -70, sebep: 'sans' }]);
});

test('şans kartıyla iflas oyunu bitirir', () => {
  const s = kartlar(inis(9, (d) => { d.oyuncular[1].para = 20; }), { tur: 'herkesten_al', tutar: 50 });
  const r = oyna(s);
  assert.deepEqual(tipler(r.olaylar), ['zar', 'yuru', 'sans', 'para', 'iflas', 'para', 'bitti']);
  assert.equal(s.bekleyen, null);
});

test('üçüncü renk tekeli oyunu bitirir', () => {
  const s = inis(8, (d) => sahiplik(d, 0, [1, 2, 3, 5, 6, 7, 9, 10]));
  oyna(s);
  const r = oyna(s, 0);
  assert.deepEqual(tipler(r.olaylar), ['yapi', 'bitti']);
  assert.deepEqual(r.olaylar[1].kazanan, { id: 0, sebep: '3 Renk Tekeli!' });
  assert.equal(s.bekleyen, null);
});

test("süre dolunca satinAl/yukselt pas, devral false, festival null, orman 'zar'", () => {
  const durumlar = [
    [inis(0), 'satinAl'],
    [inis(0, (d) => sahiplik(d, 0, [3])), 'yukselt'],
    [inis(0, (d) => sahiplik(d, 1, [3])), 'devral'],
    [inis(13, (d) => sahiplik(d, 0, [1])), 'festival'],
  ];
  for (const [s, tip] of durumlar) {
    oyna(s);
    assert.equal(s.bekleyen.tip, tip);
    const once = s.motor.durumAl();
    assert.deepEqual(s.sureDoldu(), [{ tip: 'tur', oyuncuId: 1 }]);
    assert.deepEqual(s.motor.durumAl(), { ...once, aktifOyuncu: 1 });
  }
});

test('tam sayı olmayan katılan kimlikleri yok sayılır', () => {
  const s = surucuOlustur({ motor: oyunMotoruOlustur({ OY, KARELER }) });
  assert.throws(() => s.basla({ katilanlar: ['0', '1'] }));
  s.basla({ katilanlar: ['2', 0, 1], ilk: '2' });
  assert.equal(s.bekleyen.oyuncuId, 0);
});

test('rastgele komutlarla 500 oyun takılmadan biter', () => {
  let tohum = 1;
  const rast = () => (tohum = (tohum * 48271) % 2147483647) / 2147483647;
  const sec = (dizi) => dizi[Math.floor(rast() * dizi.length)];
  const s = surucuOlustur({ motor: oyunMotoruOlustur({ OY, KARELER, rastgele: rast }) });
  const degerler = {
    zar: () => undefined,
    orman: () => sec(['zar', 'ode', 'kart']),
    ucus: () => sec(['zar', Math.floor(rast() * 32)]),
    festival: (b) => sec([null, ...b.uygunMulkler]),
    satinAl: (b) => sec([null, ...b.secenekler.map((x) => x.hedefSeviye)]),
    yukselt: (b) => sec([null, ...b.secenekler.map((x) => x.hedefSeviye)]),
    devral: () => sec([true, false]),
  };

  for (let oyun = 0; oyun < 500; oyun++) {
    s.basla({ katilanlar: sec([[0, 1], [0, 2, 3], [0, 1, 2, 3]]) });
    let kazandi = false;
    for (let adim = 0; !kazandi; adim++) {
      assert.ok(adim < 20000, `oyun ${oyun} bitmedi`);
      const b = s.bekleyen;
      assert.ok(b, `oyun ${oyun}: karar da kazanan da yok`);
      const r = s.komut(b.oyuncuId, { no: b.no, tip: b.tip, deger: degerler[b.tip](b) });
      const olaylar = r.tamam ? r.olaylar : s.sureDoldu();
      assert.ok(olaylar.length, `oyun ${oyun}: ${b.tip} ilerlemedi`);
      kazandi = olaylar.some((o) => o.tip === 'bitti');
    }
    assert.equal(s.bekleyen, null);
  }
});
