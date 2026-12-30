import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KARELER, OY } from '../src/v3/kareler.js';
import {
  oyunMotoruOlustur,
  BASLANGIC_PARA,
  GECIS_ODULU,
  BASLANGIC_INIS_ODULU,
  TEKEL_CARPAN,
  DEVRALMA_CARPAN,
  SATIS_ORANI,
  IPOTEK_ORANI,
  IPOTEK_ACMA_ORANI,
  MAX_TUR,
  SANS_KARTLARI,
} from '../src/v3/oyunMotoru.js';

const yeniMotor = (ek = {}) => oyunMotoruOlustur({ OY, KARELER, ...ek });

test('herkes katılır, kimse bot değildir', () => {
  const m = yeniMotor();
  assert.equal(m.aktifOyuncu, 0);
  assert.deepEqual(m.oyuncular.map(o => [o.id, o.bot, o.iflas, !!o.yok]), [0, 1, 2, 3].map(id => [id, false, false, false]));
});

test('katılmayanlar oyunda sayılmaz', () => {
  const m = yeniMotor(); m.sifirla({ katilanlar: [1, 3], ilk: 3 });
  assert.equal(m.aktifOyuncu, 3);
  assert.equal(m.oyuncular[0].yok, true);
  assert.equal(m.oyuncular[0].iflas, true);
  assert.equal(m.oyuncular[0].para, 0);
  assert.equal(m.kazananKontrol(), null);
  assert.equal(m.siradakiOyuncu(), 1);
});

test('ilk verilmezse ilk katılan başlar', () => {
  const m = yeniMotor(); m.sifirla({ katilanlar: [2, 3] });
  assert.equal(m.aktifOyuncu, 2);
});

test('durum başka motora aynen geçer', () => {
  const a = yeniMotor(); a.satinAl(0, 1, 2);
  const b = yeniMotor(); b.durumYukle(a.durumAl());
  assert.deepEqual(b.durumAl(), a.durumAl());
  assert.equal(b.kiraHesapla(1), a.kiraHesapla(1));
});

test('alınan ve yüklenen durum kopyadır', () => {
  const a = yeniMotor();
  const durum = a.durumAl();
  durum.oyuncular[0].para = 1;
  assert.equal(a.oyuncular[0].para, BASLANGIC_PARA);
  const b = yeniMotor(); b.durumYukle(durum); b.oyuncular[0].para = 2;
  assert.equal(durum.oyuncular[0].para, 1);
});

test('zar verilen rastgelelikten gelir', () => {
  assert.deepEqual(yeniMotor({ rastgele: () => 0 }).zarAt(), { d1: 1, d2: 1, toplam: 2, cift: true });
});

test('şans destesi verilen rastgelelikle karılır', () => {
  let cagri = 0;
  const m = yeniMotor({ rastgele: () => { cagri++; return 0; } });
  assert.equal(cagri, SANS_KARTLARI.length - 1);
  cagri = 0; m.sifirla();
  assert.equal(cagri, SANS_KARTLARI.length - 1);
  assert.equal(m.sansCek(0).id, yeniMotor({ rastgele: () => 0 }).sansCek(0).id);
});

test('ekonomi sabitleri ve festival tavanı 5x', () => {
  assert.equal(BASLANGIC_PARA, 2000);
  assert.equal(GECIS_ODULU, 300);
  assert.equal(BASLANGIC_INIS_ODULU, 400);
  assert.equal(TEKEL_CARPAN, 2.0);
  assert.equal(DEVRALMA_CARPAN, 2.0);
  assert.equal(SATIS_ORANI, 0.70);
  assert.equal(IPOTEK_ORANI, 0.50);
  assert.equal(IPOTEK_ACMA_ORANI, 0.55);
  assert.equal(MAX_TUR, 25);

  const baslangicKart = SANS_KARTLARI.find(k => k.id === 'baslangica_don');
  assert.ok(baslangicKart.metin.includes('400K'));

  const m = yeniMotor();
  m.satinAl(0, 1, 0);
  assert.equal(m.festivalKur(1, 0).carpan, 2);
  assert.equal(m.festivalKur(1, 0).carpan, 3);
  assert.equal(m.festivalKur(1, 0).carpan, 4);
  assert.equal(m.festivalKur(1, 0).carpan, 5);
  assert.equal(m.festivalKur(1, 0).carpan, 5);
});

test('kenar tekeli anında zafer verir ve ipotekli mülk sayılmaz', () => {
  const m = yeniMotor();
  assert.deepEqual(m.kenarGruplari[3], [25, 26, 27, 29, 31]);

  // 3. kenardaki tüm mülkleri ver (sonuncusu hariç)
  for (const id of [25, 26, 27, 29]) {
    m.mulkler[id] = { sahip: 0, seviye: 0, ipotekli: false, kesintiTur: 0 };
  }
  assert.deepEqual(m.oyuncuKenarTekelleri(0), []);
  assert.equal(m.kazananKontrol(), null);

  // Son kareyi ipotekli olarak verirsek sayılmaz
  m.mulkler[31] = { sahip: 0, seviye: 0, ipotekli: true, kesintiTur: 0 };
  assert.deepEqual(m.oyuncuKenarTekelleri(0), []);
  assert.equal(m.kazananKontrol(), null);

  // İpoteği kaldırınca Kenar Tekeli zaferi tetiklenir
  const res = m.ipotekKaldir(0, 31);
  assert.equal(res.basarili, true);
  assert.deepEqual(m.oyuncuKenarTekelleri(0), [3]);
  assert.deepEqual(res.kazanan, { id: 0, sebep: 'Kenar Tekeli!' });
});

test('tur limiti aşılınca en yüksek varlıklı oyuncu Sermaye Zaferi kazanır', () => {
  const m = yeniMotor();
  m.sifirla({ katilanlar: [0, 1], ilk: 0 });
  m.oyuncular[1].para = 2500;
  const d = m.durumAl();
  d.turSayisi = MAX_TUR + 1;
  m.durumYukle(d);
  assert.deepEqual(m.kazananKontrol(), { id: 1, sebep: 'Sermaye Zaferi!' });
});

test('ipotek, ipotek kaldırma ve mülk satışı kuralları', () => {
  const m = yeniMotor();
  m.satinAl(0, 1, 0); // 60 BİN
  m.satinAl(0, 2, 0); // 60 BİN
  m.satinAl(0, 3, 0); // 80 BİN -> renk tekeli!
  assert.equal(m.renkTekeliMi(0, 1), true);
  assert.equal(m.ipotekDegeri(1), 30);
  assert.equal(m.ipotekAcmaBedeli(1), 33);

  const oncePara = m.oyuncular[0].para;
  const ip = m.ipotekEt(0, 1);
  assert.equal(ip.basarili, true);
  assert.equal(ip.tutar, 30);
  assert.equal(m.oyuncular[0].para, oncePara + 30);
  assert.equal(m.kiraHesapla(1), 0);
  assert.equal(m.renkTekeliMi(0, 2), false); // ipotekli parça tekeli bozar
  assert.deepEqual(m.yukseltmeSecenekleri(0, 1), []); // ipotekli yükseltilemez

  // İpotekli mülk satışı %25 değer verir
  const sat = m.mulkSat(0, 1);
  assert.equal(sat.basarili, true);
  assert.equal(sat.deger, 15);
  assert.equal(m.mulkler[1].sahip, null);
  assert.equal(m.mulkler[1].ipotekli, false);
});

test('elektrik kesintisi, tapu takası ve kira kalkanı motor kuralları', () => {
  const m = yeniMotor();
  m.sifirla({ katilanlar: [0, 1], ilk: 0 });
  m.satinAl(0, 1, 0); // 60
  m.satinAl(1, 31, 0); // 400

  // Kesinti: kira 0 olur ve sahibinin her tur başında 1 azalır
  const k = m.kesintiUygula(31, 2);
  assert.equal(k.basarili, true);
  assert.equal(m.kiraHesapla(31), 0);
  m.siradakiOyuncu(); // aktif: 1 -> kesintiTur 2 -> 1
  assert.equal(m.mulkler[31].kesintiTur, 1);
  assert.equal(m.kiraHesapla(31), 0);
  m.siradakiOyuncu(); // aktif: 0
  m.siradakiOyuncu(); // aktif: 1 -> kesintiTur 1 -> 0
  assert.equal(m.mulkler[31].kesintiTur, 0);
  assert.ok(m.kiraHesapla(31) > 0);

  // Kira kalkanı: bir sonraki rakip kirasında %50 indirim, sonra sıfırlanır
  const normalKira = m.kiraHesapla(31);
  m.sansUygula(0, { tur: 'kalkan' });
  assert.equal(m.oyuncular[0].kiraKalkan, true);
  const odeme = m.kiraOde(0, 31);
  assert.equal(odeme.kalkanKullanildi, true);
  assert.equal(odeme.kira, Math.round(normalKira * 0.5));
  assert.equal(m.oyuncular[0].kiraKalkan, false);

  // Takas: Otel olmayan mülkler takas edilir, Otel reddedilir
  const takas = m.takasUygula(0, 1, 31);
  assert.equal(takas.basarili, true);
  assert.equal(m.mulkler[1].sahip, 1);
  assert.equal(m.mulkler[31].sahip, 0);

  m.mulkler[31].seviye = 4;
  assert.equal(m.takasUygula(1, 1, 31).basarili, false);
});

test('bot yeni karar tiplerini (kesinti, takas, borc, kenar tekeli) doğru çözer', () => {
  const m = yeniMotor();
  m.sifirla({ katilanlar: [0, 1], ilk: 0 });
  m.satinAl(0, 1, 0); // ucuz
  m.satinAl(1, 2, 0); // ucuz rakip
  m.satinAl(1, 31, 2); // pahalı rakip

  // Kesinti: rakibin en yüksek kiralı mülkünü seçer (31)
  assert.deepEqual(m.botKararVer({ tip: 'kesinti', oyuncuId: 0 }), { kareId: 31 });

  // Takas: kendi en ucuzunu (1) rakibin en yüksek kiralısıyla (31) takas eder
  assert.deepEqual(m.botKararVer({ tip: 'takas', oyuncuId: 0 }), { takas: true, kendiKareId: 1, rakipKareId: 31 });

  // Borç: önce ipoteksiz en ucuz mülkü ipotek eder
  assert.deepEqual(m.botKararVer({ tip: 'borc', oyuncuId: 0 }), { islem: 'ipotek', kareId: 1 });
  m.ipotekEt(0, 1);
  assert.deepEqual(m.botKararVer({ tip: 'borc', oyuncuId: 0 }), { islem: 'sat', kareId: 1 });

  // Havalimanı: kenar tekelini tamamlayacak son kareye uçar
  for (const id of [25, 26, 27, 29]) {
    m.mulkler[id] = { sahip: 0, seviye: 0, ipotekli: false, kesintiTur: 0 };
  }
  m.mulkler[31] = { sahip: null, seviye: 0, ipotekli: false, kesintiTur: 0 };
  assert.deepEqual(m.botKararVer({ tip: 'havalimani', oyuncuId: 0 }), { hedefKare: 31 });
});

test('P0-01: tur sayacı tüm ikili kombinasyonlarda, rastgele başlayanda ve ilk oyuncu iflasında doğru artar', () => {
  const ciftler = [
    [0, 1], [0, 2], [0, 3],
    [1, 2], [1, 3], [2, 3],
  ];
  for (const katilanlar of ciftler) {
    for (const ilk of katilanlar) {
      const m = yeniMotor();
      m.sifirla({ katilanlar, ilk });
      assert.equal(m.turSayisi, 1);
      // 25 tam tur boyunca her oyuncu tam 25 kez oynar
      for (let tur = 1; tur <= 25; tur++) {
        assert.equal(m.turSayisi, tur);
        assert.equal(m.aktifOyuncu, ilk);
        m.siradakiOyuncu();
        assert.equal(m.turSayisi, tur);
        assert.notEqual(m.aktifOyuncu, ilk);
        m.siradakiOyuncu();
      }
      assert.equal(m.turSayisi, 26);
    }
  }

  // İlk oyuncu iflas edince kalan 2 oyuncu turu yine +1 artırır
  const m = yeniMotor();
  m.sifirla({ katilanlar: [0, 1, 2], ilk: 0 });
  m.oyuncular[0].iflas = true;
  m.siradakiOyuncu(); // 0 -> 1 (tur 1)
  assert.equal(m.aktifOyuncu, 1);
  assert.equal(m.turSayisi, 1);
  m.siradakiOyuncu(); // 1 -> 2 (tur 1)
  assert.equal(m.aktifOyuncu, 2);
  assert.equal(m.turSayisi, 1);
  m.siradakiOyuncu(); // 2 -> 1 (tur 2, sadece +1!)
  assert.equal(m.aktifOyuncu, 1);
  assert.equal(m.turSayisi, 2);
});

test('P0-04: borcSecenekleri satDeger alanı gerçek mulkSat gelirine eşittir', () => {
  const m = yeniMotor();
  m.sifirla({ katilanlar: [0, 1], ilk: 0 });
  m.satinAl(0, 1, 0); // Derepazarı arsa: 60 -> satış 42
  const normal = m.borcSecenekleri(0).find((x) => x.kareId === 1);
  assert.equal(normal.satDeger, 42);
  const bakiyeOnce = m.oyuncular[0].para;
  const satRes = m.mulkSat(0, 1);
  assert.equal(satRes.deger, normal.satDeger);
  assert.equal(m.oyuncular[0].para - bakiyeOnce, normal.satDeger);

  // İpotekli mülk satışı
  m.satinAl(0, 2, 0); // İyidere arsa: 60 -> ipotek +30, ipotekli satış +15
  m.ipotekEt(0, 2);
  const ipotekli = m.borcSecenekleri(0).find((x) => x.kareId === 2);
  assert.equal(ipotekli.satDeger, 15);
  const bakiyeOnce2 = m.oyuncular[0].para;
  const satRes2 = m.mulkSat(0, 2);
  assert.equal(satRes2.deger, ipotekli.satDeger);
  assert.equal(m.oyuncular[0].para - bakiyeOnce2, ipotekli.satDeger);
});
