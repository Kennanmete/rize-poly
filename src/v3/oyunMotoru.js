// Rize Turu (Business Tour) — Oyun Kuralları, Ekonomi ve Bot Karar Motoru

export const BASLANGIC_PARA = 1500;
export const GECIS_ODULU = 200;
export const BASLANGIC_INIS_ODULU = 300;
export const ORMAN_UCRET = 100;

export const BASLANGIC_KARE = 0;
export const ORMAN_KARE = 8;
export const FESTIVAL_KARE = 16;
export const HAVALIMANI_KARE = 24;
export const VERGI_KARE = 30;

export const SEVIYE_ADLARI = ['Arsa', '1 Ev', '2 Ev', 'Konak', 'Otel'];
export const YAPI_CARPAN = [1.0, 0.50, 0.65, 0.85, 1.25];
export const KIRA_CARPAN = [0.18, 0.50, 1.05, 1.80, 3.00];
export const GEZI_KIRA = [45, 110, 230, 460];
export const TEKEL_CARPAN = 1.5;
export const DEVRALMA_CARPAN = 1.85;
export const SATIS_ORANI = 0.65;
export const BOT_REZERV = 180;

export function paraBicimle(tutar) {
  const n = Math.round(Number(tutar) || 0);
  const isaret = n < 0 ? '-' : '';
  const abs = Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${isaret}${abs} BİN`;
}

// 14 adet Rize temalı Şans kartı
export const SANS_KARTLARI = [
  {
    id: 'caykur_prim',
    baslik: 'Çaykur Prim Ödemesi',
    metin: 'Birinci sürgün çay rekor kırdı! Çaykur’dan 180 BİN prim aldın.',
    tur: 'para',
    tutar: 180,
  },
  {
    id: 'anzer_bali',
    baslik: 'Anzer Balı İhracatı',
    metin: 'Hakiki Anzer balı dünyaya açıldı. Kasana 140 BİN girdi.',
    tur: 'para',
    tutar: 140,
  },
  {
    id: 'horon_bahsis',
    baslik: 'Kemençe & Horon Bahşişi',
    metin: 'Meydanda horon coştu! Diğer her oyuncudan 50 BİN topladın.',
    tur: 'herkesten_al',
    tutar: 50,
  },
  {
    id: 'hamsi_stand',
    baslik: 'Hamsi Tava Standı',
    metin: 'Sahilde açtığın hamsi tava standı yok sattı. 110 BİN kazandın.',
    tur: 'para',
    tutar: 110,
  },
  {
    id: 'ovit_sis',
    baslik: 'Ovit Geçidinde Sis',
    metin: 'Yoğun siste çekici çağırdın. 90 BİN yol masrafı ödedin.',
    tur: 'para',
    tutar: -90,
  },
  {
    id: 'rize_bezi',
    baslik: 'Rize Bezi İkramı',
    metin: 'Tüm mahalleye Rize bezi ısmarladın. 75 BİN harcadın.',
    tur: 'para',
    tutar: -75,
  },
  {
    id: 'yagmur_bakim',
    baslik: 'Çatı & Dere Bakımı',
    metin: 'Karadeniz yağmuru bastırdı! Her ev/konak seviyesi için 35 BİN, her otel için 90 BİN bakım öde.',
    tur: 'bakim',
    evBasi: 35,
    otelBasi: 90,
  },
  {
    id: 'baslangica_don',
    baslik: 'Rize Merkez’e Dönüş',
    metin: 'Başlangıç karesine git ve 300 BİN destek ödülü al!',
    tur: 'git',
    hedefKare: BASLANGIC_KARE,
    baslangicOdulu: true,
  },
  {
    id: 'havalimani_davet',
    baslik: 'Rize-Artvin Havalimanı',
    metin: 'Deniz üstündeki piste davetlisin! Havalimanı’na git.',
    tur: 'git',
    hedefKare: HAVALIMANI_KARE,
    baslangicOdulu: true,
  },
  {
    id: 'ormana_git',
    baslik: 'Kaçkar Sisinde Kayboldun',
    metin: 'Patikayı şaşırdın! Doğru Ormanlık Alan’a gönderiliyorsun.',
    tur: 'orman',
    hedefKare: ORMAN_KARE,
  },
  {
    id: 'festival_davet',
    baslik: 'Çay Festivali Davetiyesi',
    metin: 'Taze demlenmiş çay seni bekliyor! Çay Festivali’ne git.',
    tur: 'git',
    hedefKare: FESTIVAL_KARE,
    baslangicOdulu: true,
  },
  {
    id: 'muhtar_izni',
    baslik: 'Muhtarın Mazeret Kartı',
    metin: 'Köy muhtarından geçiş belgesi! Ormanlık Alan’dan ücretsiz çıkış kartı kazandın.',
    tur: 'mazeret_kart',
    kart: 1,
  },
  {
    id: 'dolmus_ileri',
    baslik: 'Rize Dolmuşu',
    metin: 'Hızlı dolmuşa atladın! 3 kare ileri git.',
    tur: 'adim',
    adim: 3,
  },
  {
    id: 'mihlama_mola',
    baslik: 'Yaylada Mıhlama Molası',
    metin: 'Tereyağlı mıhlama kokusuna dayanamadın! 2 kare geri dön.',
    tur: 'adim',
    adim: -2,
  },
];

function karistir(dizi, rastgele) {
  const kopya = [...dizi];
  for (let i = kopya.length - 1; i > 0; i--) {
    const j = Math.floor(rastgele() * (i + 1));
    [kopya[i], kopya[j]] = [kopya[j], kopya[i]];
  }
  return kopya;
}

export function oyunMotoruOlustur({ OY, KARELER, rastgele = Math.random }) {
  const KARE_SAYISI = KARELER.length;

  // Renk grupları (yalnızca 'mulk' kareleri) ve 'gezi' kareleri indeksi
  const renkGruplari = new Map();
  const geziKareleri = [];
  const fiyatTablosu = new Array(KARE_SAYISI).fill(0);

  for (const k of KARELER) {
    const eslesme = String(k.fiyat || '').match(/\d+/);
    fiyatTablosu[k.id] = eslesme ? parseInt(eslesme[0], 10) : 0;

    if (k.tur === 'mulk') {
      if (!renkGruplari.has(k.renk)) renkGruplari.set(k.renk, []);
      renkGruplari.get(k.renk).push(k.id);
    } else if (k.tur === 'gezi') {
      geziKareleri.push(k.id);
    }
  }

  // Oyun durumu
  let oyuncular = [];
  let mulkler = {};
  let festival = { kare: null, carpan: 1 };
  let aktifOyuncu = 0;
  let turSayisi = 1;
  let sansDestesi = [];
  let kazanan = null;

  // Oyuncu id = karakter numarası; katılmayan koltuk 'yok' ve iflas sayılır
  function sifirla({ katilanlar = [0, 1, 2, 3], ilk = katilanlar[0] } = {}) {
    oyuncular = OY.map((o, id) => ({
      id,
      ad: o.ad,
      renk: o.c ?? o.renk ?? '#ffffff',
      para: BASLANGIC_PARA,
      konum: BASLANGIC_KARE,
      ormanTur: 0,
      ucakHazir: false,
      iflas: false,
      bot: false,
      ciftSayac: 0,
      mazeretKart: 0,
      ...(katilanlar.includes(id) ? null : { yok: true, iflas: true, para: 0 }),
    }));

    mulkler = {};
    for (const k of KARELER) {
      if (k.tur === 'mulk' || k.tur === 'gezi') {
        mulkler[k.id] = { sahip: null, seviye: 0 };
      }
    }

    festival = { kare: null, carpan: 1 };
    aktifOyuncu = ilk;
    turSayisi = 1;
    sansDestesi = karistir(SANS_KARTLARI, rastgele);
    kazanan = null;
  }

  sifirla();

  // ---------- Ekonomi & Hesaplama Yardımcıları ----------

  function kareGetir(kareId) {
    const idx = ((kareId % KARE_SAYISI) + KARE_SAYISI) % KARE_SAYISI;
    return KARELER[idx];
  }

  function fiyat(kareId) {
    const idx = ((kareId % KARE_SAYISI) + KARE_SAYISI) % KARE_SAYISI;
    return fiyatTablosu[idx] || 0;
  }

  function seviyeMaliyeti(kareId, hedefSeviye) {
    const k = kareGetir(kareId);
    const taban = fiyat(kareId);
    if (!taban) return 0;
    if (k.tur === 'gezi') return hedefSeviye === 0 ? taban : 0;
    if (k.tur !== 'mulk') return 0;
    if (hedefSeviye < 0 || hedefSeviye >= YAPI_CARPAN.length) return 0;
    return Math.round(taban * YAPI_CARPAN[hedefSeviye]);
  }

  function aralikMaliyeti(kareId, basSeviye, bitisSeviye) {
    let toplam = 0;
    for (let s = basSeviye; s <= bitisSeviye; s++) {
      toplam += seviyeMaliyeti(kareId, s);
    }
    return toplam;
  }

  function toplamYatirim(kareId) {
    const m = mulkler[kareId];
    if (!m || m.sahip === null) return 0;
    const k = kareGetir(kareId);
    if (k.tur === 'gezi') return fiyat(kareId);
    return aralikMaliyeti(kareId, 0, m.seviye);
  }

  function satisDegeri(kareId) {
    return Math.round(toplamYatirim(kareId) * SATIS_ORANI);
  }

  function oyuncuMulkleri(oyuncuId) {
    const liste = [];
    for (const [idStr, m] of Object.entries(mulkler)) {
      if (m.sahip === oyuncuId) liste.push(Number(idStr));
    }
    return liste;
  }

  function oyuncuGeziSayisi(oyuncuId) {
    let adet = 0;
    for (const id of geziKareleri) {
      if (mulkler[id]?.sahip === oyuncuId) adet++;
    }
    return adet;
  }

  function renkTekeliMi(sahip, kareId) {
    if (sahip === null || sahip === undefined) return false;
    const k = kareGetir(kareId);
    if (!k || k.tur !== 'mulk') return false;
    const grup = renkGruplari.get(k.renk);
    if (!grup || grup.length === 0) return false;
    return grup.every(id => mulkler[id]?.sahip === sahip);
  }

  function oyuncuRenkTekelleri(oyuncuId) {
    const tekeller = [];
    for (const [renk, grup] of renkGruplari.entries()) {
      if (grup.every(id => mulkler[id]?.sahip === oyuncuId)) {
        tekeller.push(renk);
      }
    }
    return tekeller;
  }

  function kiraHesapla(kareId) {
    const m = mulkler[kareId];
    if (!m || m.sahip === null) return 0;
    const k = kareGetir(kareId);
    const festCarpan = festival.kare === kareId ? festival.carpan : 1;

    if (k.tur === 'gezi') {
      const adet = oyuncuGeziSayisi(m.sahip);
      if (adet <= 0) return 0;
      const tabanKira = GEZI_KIRA[Math.min(adet, GEZI_KIRA.length) - 1];
      return Math.round(tabanKira * festCarpan);
    }

    if (k.tur === 'mulk') {
      const taban = fiyat(kareId);
      let kira = taban * KIRA_CARPAN[m.seviye];
      if (renkTekeliMi(m.sahip, kareId)) kira *= TEKEL_CARPAN;
      kira *= festCarpan;
      return Math.round(kira);
    }

    return 0;
  }

  function satinAlmaBedeli(kareId) {
    const m = mulkler[kareId];
    const k = kareGetir(kareId);
    if (!m || m.sahip === null || k.tur !== 'mulk') return null;
    if (m.seviye >= 4) return null; // Otel devralınamaz!
    return Math.round(toplamYatirim(kareId) * DEVRALMA_CARPAN);
  }

  function satinAlinabilirMi(oyuncuId, kareId) {
    const o = oyuncular[oyuncuId];
    const m = mulkler[kareId];
    if (!o || o.iflas || !m || m.sahip === null || m.sahip === oyuncuId) return false;
    const bedel = satinAlmaBedeli(kareId);
    return bedel !== null && o.para >= bedel;
  }

  function oyuncuVarlik(oyuncuId) {
    const o = oyuncular[oyuncuId];
    if (!o || o.iflas) return 0;
    let varlik = o.para;
    for (const id of oyuncuMulkleri(oyuncuId)) {
      varlik += toplamYatirim(id);
    }
    return varlik;
  }

  function vergiHesapla(oyuncuId) {
    return Math.min(220, Math.max(100, Math.round(oyuncuVarlik(oyuncuId) * 0.08)));
  }

  // ---------- Para, Otomatik Satış, İflas & Zafer ----------

  function paraDegistir(id, delta) {
    const o = oyuncular[id];
    if (!o) return { yeniPara: 0, delta: 0, satilanlar: [], iflas: true };

    const degisim = Math.round(delta);
    o.para += degisim;
    const satilanlar = [];

    // Bakiye negatifse en ucuz mülklerden başlayarak %65 değerle otomatik sat
    while (o.para < 0) {
      const sahipOlunan = oyuncuMulkleri(id);
      if (sahipOlunan.length === 0) break;

      sahipOlunan.sort((a, b) => satisDegeri(a) - satisDegeri(b));
      const enUcuzId = sahipOlunan[0];
      const deger = satisDegeri(enUcuzId);

      o.para += deger;
      mulkler[enUcuzId] = { sahip: null, seviye: 0 };
      if (festival.kare === enUcuzId) {
        festival = { kare: null, carpan: 1 };
      }

      satilanlar.push({
        kareId: enUcuzId,
        ad: kareGetir(enUcuzId).ad,
        deger,
      });
    }

    if (o.para < 0) {
      o.iflas = true;
      o.para = 0;
      o.ormanTur = 0;
      o.ucakHazir = false;
      o.ciftSayac = 0;
      for (const mId of oyuncuMulkleri(id)) {
        mulkler[mId] = { sahip: null, seviye: 0 };
        if (festival.kare === mId) festival = { kare: null, carpan: 1 };
      }
    }

    return {
      yeniPara: o.para,
      delta: degisim,
      satilanlar,
      iflas: o.iflas,
    };
  }

  function kazananKontrol() {
    if (kazanan) return kazanan;

    const ayakta = oyuncular.filter(o => !o.iflas);
    if (ayakta.length === 1) {
      kazanan = { id: ayakta[0].id, sebep: 'Son Ayakta Kalan!' };
      return kazanan;
    }

    for (const o of ayakta) {
      if (oyuncuRenkTekelleri(o.id).length >= 3) {
        kazanan = { id: o.id, sebep: '3 Renk Tekeli!' };
        return kazanan;
      }
      if (oyuncuGeziSayisi(o.id) >= geziKareleri.length) {
        kazanan = { id: o.id, sebep: 'Turizm Kralı!' };
        return kazanan;
      }
    }

    return null;
  }

  // ---------- Hareket, Zar & Özel Köşeler ----------

  function zarAt() {
    const d1 = 1 + Math.floor(rastgele() * 6);
    const d2 = 1 + Math.floor(rastgele() * 6);
    return { d1, d2, toplam: d1 + d2, cift: d1 === d2 };
  }

  function hareketEt(oyuncuId, adim) {
    const o = oyuncular[oyuncuId];
    const eskiKonum = o.konum;
    const ham = eskiKonum + adim;
    const yeniKonum = ((ham % KARE_SAYISI) + KARE_SAYISI) % KARE_SAYISI;
    o.konum = yeniKonum;

    let baslangicGecti = false;
    let baslangicIndi = false;
    let baslangicOdulu = 0;

    if (adim > 0 && ham >= KARE_SAYISI) {
      if (yeniKonum === BASLANGIC_KARE) {
        baslangicIndi = true;
        baslangicOdulu = BASLANGIC_INIS_ODULU;
      } else {
        baslangicGecti = true;
        baslangicOdulu = GECIS_ODULU;
      }
      paraDegistir(oyuncuId, baslangicOdulu);
    }

    return { eskiKonum, yeniKonum, baslangicGecti, baslangicIndi, baslangicOdulu };
  }

  function kareyeIsinla(oyuncuId, hedefKare, { baslangicOduluVer = true } = {}) {
    const o = oyuncular[oyuncuId];
    const eskiKonum = o.konum;
    const yeniKonum = ((hedefKare % KARE_SAYISI) + KARE_SAYISI) % KARE_SAYISI;
    o.konum = yeniKonum;
    o.ucakHazir = false;

    let baslangicGecti = false;
    let baslangicIndi = false;
    let baslangicOdulu = 0;

    if (baslangicOduluVer && yeniKonum !== eskiKonum) {
      if (yeniKonum === BASLANGIC_KARE) {
        baslangicIndi = true;
        baslangicOdulu = BASLANGIC_INIS_ODULU;
      } else if (yeniKonum < eskiKonum) {
        baslangicGecti = true;
        baslangicOdulu = GECIS_ODULU;
      }
      if (baslangicOdulu > 0) paraDegistir(oyuncuId, baslangicOdulu);
    }

    return { eskiKonum, yeniKonum, baslangicGecti, baslangicIndi, baslangicOdulu };
  }

  function ormanaGonder(oyuncuId) {
    const o = oyuncular[oyuncuId];
    o.konum = ORMAN_KARE;
    o.ormanTur = 3;
    o.ciftSayac = 0;
    o.ucakHazir = false;
    return { konum: ORMAN_KARE, ormanTur: o.ormanTur };
  }

  function ormanZarDene(oyuncuId, { d1, d2 }) {
    const o = oyuncular[oyuncuId];
    if (o.ormanTur <= 0) {
      return { cikti: true, sebep: 'serbest', odeme: 0, paraSonuc: null };
    }

    if (d1 === d2) {
      o.ormanTur = 0;
      return { cikti: true, sebep: 'cift', odeme: 0, paraSonuc: null };
    }

    o.ormanTur -= 1;
    if (o.ormanTur <= 0) {
      const paraSonuc = paraDegistir(oyuncuId, -ORMAN_UCRET);
      kazananKontrol();
      return { cikti: true, sebep: 'zorunlu_odeme', odeme: ORMAN_UCRET, paraSonuc, kazanan };
    }

    return { cikti: false, kalanTur: o.ormanTur, odeme: 0, paraSonuc: null };
  }

  function ormandanCikOde(oyuncuId) {
    const o = oyuncular[oyuncuId];
    if (!o || o.iflas || o.ormanTur <= 0 || o.para < ORMAN_UCRET) {
      return { basarili: false, odeme: 0, paraSonuc: null };
    }
    o.ormanTur = 0;
    const paraSonuc = paraDegistir(oyuncuId, -ORMAN_UCRET);
    return { basarili: true, odeme: ORMAN_UCRET, paraSonuc };
  }

  function ormandanKartlaCik(oyuncuId) {
    const o = oyuncular[oyuncuId];
    if (!o || o.iflas || o.ormanTur <= 0 || o.mazeretKart <= 0) {
      return { basarili: false };
    }
    o.mazeretKart -= 1;
    o.ormanTur = 0;
    return { basarili: true, kalanKart: o.mazeretKart };
  }

  function festivalKur(kareId, oyuncuId = null) {
    const m = mulkler[kareId];
    if (!m || m.sahip === null) return { basarili: false };
    if (oyuncuId !== null && m.sahip !== oyuncuId) return { basarili: false };

    if (festival.kare === kareId) {
      festival.carpan = Math.min(4, festival.carpan + 1);
    } else {
      festival = { kare: kareId, carpan: 2 };
    }

    return {
      basarili: true,
      kare: festival.kare,
      carpan: festival.carpan,
      yeniKira: kiraHesapla(kareId),
    };
  }

  function ucakHazirla(oyuncuId) {
    const o = oyuncular[oyuncuId];
    if (!o || o.iflas) return false;
    o.ucakHazir = true;
    return true;
  }

  function ucaklaUc(oyuncuId, hedefKare) {
    return kareyeIsinla(oyuncuId, hedefKare, { baslangicOduluVer: true });
  }

  // ---------- Mülk Satın Alma, Yükseltme, Kira & Devralma ----------

  function yukseltmeSecenekleri(oyuncuId, kareId) {
    const o = oyuncular[oyuncuId];
    const k = kareGetir(kareId);
    const m = mulkler[kareId];
    if (!o || o.iflas || !m) return [];

    if (k.tur === 'gezi') {
      if (m.sahip !== null) return [];
      const maliyet = fiyat(kareId);
      return [{
        hedefSeviye: 0,
        ad: 'Satın Al',
        maliyet,
        karsilanabilir: o.para >= maliyet,
      }];
    }

    if (k.tur !== 'mulk') return [];

    // Sahipsiz mülk: Arsa (0) .. Konak (3) arası alınabilir (Otel için önce Konak gerekir)
    if (m.sahip === null) {
      const secenekler = [];
      for (let s = 0; s <= 3; s++) {
        const maliyet = aralikMaliyeti(kareId, 0, s);
        secenekler.push({
          hedefSeviye: s,
          ad: SEVIYE_ADLARI[s],
          maliyet,
          karsilanabilir: o.para >= maliyet,
        });
      }
      return secenekler;
    }

    // Kendi mülkü: Konak altıysa Konak'a kadar, Konak ise Otel (4) yapılabilir
    if (m.sahip === oyuncuId) {
      if (m.seviye >= 4) return [];
      const secenekler = [];
      if (m.seviye === 3) {
        const maliyet = seviyeMaliyeti(kareId, 4);
        secenekler.push({
          hedefSeviye: 4,
          ad: SEVIYE_ADLARI[4],
          maliyet,
          karsilanabilir: o.para >= maliyet,
        });
      } else {
        for (let s = m.seviye + 1; s <= 3; s++) {
          const maliyet = aralikMaliyeti(kareId, m.seviye + 1, s);
          secenekler.push({
            hedefSeviye: s,
            ad: SEVIYE_ADLARI[s],
            maliyet,
            karsilanabilir: o.para >= maliyet,
          });
        }
      }
      return secenekler;
    }

    return [];
  }

  function satinAl(oyuncuId, kareId, hedefSeviye = 0) {
    const o = oyuncular[oyuncuId];
    const k = kareGetir(kareId);
    const m = mulkler[kareId];
    if (!o || o.iflas || !m || m.sahip !== null) return { basarili: false };

    const seviye = k.tur === 'gezi' ? 0 : Math.max(0, Math.min(3, hedefSeviye));
    const maliyet = k.tur === 'gezi' ? fiyat(kareId) : aralikMaliyeti(kareId, 0, seviye);
    if (o.para < maliyet) return { basarili: false, maliyet };

    const paraSonuc = paraDegistir(oyuncuId, -maliyet);
    m.sahip = oyuncuId;
    m.seviye = seviye;
    kazananKontrol();

    return { basarili: true, maliyet, seviye, paraSonuc, kazanan };
  }

  function yukselt(oyuncuId, kareId, hedefSeviye) {
    const o = oyuncular[oyuncuId];
    const k = kareGetir(kareId);
    const m = mulkler[kareId];
    if (!o || o.iflas || !m || k.tur !== 'mulk' || m.sahip !== oyuncuId) {
      return { basarili: false };
    }

    const izinli = yukseltmeSecenekleri(oyuncuId, kareId).find(s => s.hedefSeviye === hedefSeviye);
    if (!izinli || !izinli.karsilanabilir) return { basarili: false };

    const eskiSeviye = m.seviye;
    const paraSonuc = paraDegistir(oyuncuId, -izinli.maliyet);
    m.seviye = hedefSeviye;

    return {
      basarili: true,
      maliyet: izinli.maliyet,
      eskiSeviye,
      yeniSeviye: hedefSeviye,
      paraSonuc,
    };
  }

  function kiraOde(odeyenId, kareId) {
    const m = mulkler[kareId];
    if (!m || m.sahip === null || m.sahip === odeyenId) {
      return { kira: 0, gercekOdenen: 0, sahip: m?.sahip ?? null, odeyenSonuc: null, sahipSonuc: null, kazanan };
    }

    const sahip = m.sahip;
    const kira = kiraHesapla(kareId);
    const odeyenOncekiVarlik = Math.max(0, oyuncular[odeyenId].para + oyuncuMulkleri(odeyenId).reduce((t, id) => t + satisDegeri(id), 0));
    const gercekOdenen = Math.min(kira, odeyenOncekiVarlik);

    const odeyenSonuc = paraDegistir(odeyenId, -kira);
    const sahipSonuc = gercekOdenen > 0 ? paraDegistir(sahip, gercekOdenen) : null;
    kazananKontrol();

    return { kira, gercekOdenen, sahip, odeyenSonuc, sahipSonuc, kazanan };
  }

  function devral(oyuncuId, kareId) {
    if (!satinAlinabilirMi(oyuncuId, kareId)) return { basarili: false };
    const m = mulkler[kareId];
    const eskiSahip = m.sahip;
    const bedel = satinAlmaBedeli(kareId);

    const alanSonuc = paraDegistir(oyuncuId, -bedel);
    const satanSonuc = paraDegistir(eskiSahip, bedel);
    m.sahip = oyuncuId;
    kazananKontrol();

    return {
      basarili: true,
      bedel,
      eskiSahip,
      seviye: m.seviye,
      alanSonuc,
      satanSonuc,
      kazanan,
    };
  }

  function vergiOde(oyuncuId) {
    const tutar = vergiHesapla(oyuncuId);
    const paraSonuc = paraDegistir(oyuncuId, -tutar);
    kazananKontrol();
    return { tutar, paraSonuc, kazanan };
  }

  // ---------- Şans Kartları ----------

  function sansCek(oyuncuId) {
    if (sansDestesi.length === 0) {
      sansDestesi = karistir(SANS_KARTLARI, rastgele);
    }
    const kart = { ...sansDestesi.pop(), cekenId: oyuncuId };
    return kart;
  }

  function sansUygula(oyuncuId, kart) {
    const o = oyuncular[oyuncuId];
    if (!o || o.iflas || !kart) return { kart, kazanan };

    if (kart.tur === 'para') {
      const paraSonuc = paraDegistir(oyuncuId, kart.tutar);
      kazananKontrol();
      return { kart, paraSonuc, kazanan };
    }

    if (kart.tur === 'herkesten_al') {
      const odemeler = [];
      let toplamAlinan = 0;
      for (const diger of oyuncular) {
        if (diger.id === oyuncuId || diger.iflas) continue;
        const maxVerebilir = Math.max(0, diger.para + oyuncuMulkleri(diger.id).reduce((t, id) => t + satisDegeri(id), 0));
        const verilen = Math.min(kart.tutar, maxVerebilir);
        const sonuc = paraDegistir(diger.id, -kart.tutar);
        toplamAlinan += verilen;
        odemeler.push({ oyuncuId: diger.id, tutar: verilen, sonuc });
      }
      const paraSonuc = toplamAlinan > 0 ? paraDegistir(oyuncuId, toplamAlinan) : null;
      kazananKontrol();
      return { kart, toplamAlinan, odemeler, paraSonuc, kazanan };
    }

    if (kart.tur === 'bakim') {
      let toplamBorc = 0;
      for (const id of oyuncuMulkleri(oyuncuId)) {
        const k = kareGetir(id);
        if (k.tur !== 'mulk') continue;
        const s = mulkler[id].seviye;
        if (s === 4) toplamBorc += kart.otelBasi;
        else if (s > 0) toplamBorc += s * kart.evBasi;
      }
      const paraSonuc = toplamBorc > 0 ? paraDegistir(oyuncuId, -toplamBorc) : null;
      kazananKontrol();
      return { kart, toplamBorc, paraSonuc, kazanan };
    }

    if (kart.tur === 'git') {
      const hareketSonuc = kareyeIsinla(oyuncuId, kart.hedefKare, {
        baslangicOduluVer: kart.baslangicOdulu !== false,
      });
      return { kart, hareketSonuc, kazanan };
    }

    if (kart.tur === 'orman') {
      const ormanSonuc = ormanaGonder(oyuncuId);
      return { kart, ormanSonuc, kazanan };
    }

    if (kart.tur === 'mazeret_kart') {
      o.mazeretKart += kart.kart || 1;
      return { kart, yeniKartSayisi: o.mazeretKart, kazanan };
    }

    if (kart.tur === 'adim') {
      const hareketSonuc = hareketEt(oyuncuId, kart.adim);
      return { kart, hareketSonuc, kazanan };
    }

    return { kart, kazanan };
  }

  // ---------- Kare İniş Analizi & Tur Yönetimi ----------

  function kareInisAnaliz(oyuncuId, kareId = oyuncular[oyuncuId]?.konum ?? 0) {
    const k = kareGetir(kareId);
    if (k.tur === 'kose') {
      if (k.id === BASLANGIC_KARE) return { tur: 'kose', aksiyon: 'baslangic', kare: k };
      if (k.id === ORMAN_KARE) return { tur: 'kose', aksiyon: 'orman', kare: k };
      if (k.id === FESTIVAL_KARE) {
        return {
          tur: 'kose',
          aksiyon: 'festival',
          kare: k,
          uygunMulkler: oyuncuMulkleri(oyuncuId),
        };
      }
      if (k.id === HAVALIMANI_KARE) return { tur: 'kose', aksiyon: 'havalimani', kare: k };
    }

    if (k.tur === 'sans') return { tur: 'sans', aksiyon: 'sans', kare: k };
    if (k.tur === 'vergi') return { tur: 'vergi', aksiyon: 'vergi', kare: k, tutar: vergiHesapla(oyuncuId) };

    const m = mulkler[k.id];
    if (m.sahip === null) {
      return {
        tur: k.tur,
        aksiyon: 'satin_al',
        kare: k,
        fiyat: fiyat(k.id),
        secenekler: yukseltmeSecenekleri(oyuncuId, k.id),
      };
    }

    if (m.sahip === oyuncuId) {
      return {
        tur: k.tur,
        aksiyon: 'yukselt',
        kare: k,
        mevcutSeviye: m.seviye,
        secenekler: yukseltmeSecenekleri(oyuncuId, k.id),
      };
    }

    return {
      tur: k.tur,
      aksiyon: 'kira',
      kare: k,
      sahip: m.sahip,
      seviye: m.seviye,
      kira: kiraHesapla(k.id),
      satinAlabilir: satinAlinabilirMi(oyuncuId, k.id),
      satinAlmaBedeli: satinAlmaBedeli(k.id),
    };
  }

  function siradakiOyuncu() {
    if (oyuncular[aktifOyuncu]) oyuncular[aktifOyuncu].ciftSayac = 0;

    for (let i = 1; i <= oyuncular.length; i++) {
      const aday = (aktifOyuncu + i) % oyuncular.length;
      if (aday <= aktifOyuncu) turSayisi++;
      if (!oyuncular[aday].iflas) {
        aktifOyuncu = aday;
        return aktifOyuncu;
      }
    }
    return aktifOyuncu;
  }

  // ---------- Akıllı Bot Karar Motoru ----------

  function tekelTamamlarMi(oyuncuId, kareId) {
    const k = kareGetir(kareId);
    if (!k || k.tur !== 'mulk') return false;
    const grup = renkGruplari.get(k.renk) || [];
    return grup.every(id => id === kareId || mulkler[id]?.sahip === oyuncuId);
  }

  function rakipTekeliEngellerMi(oyuncuId, kareId) {
    const k = kareGetir(kareId);
    if (!k || k.tur !== 'mulk') return false;
    const grup = renkGruplari.get(k.renk) || [];
    const digerSahipler = grup.filter(id => id !== kareId).map(id => mulkler[id]?.sahip);
    if (digerSahipler.length === 0 || digerSahipler[0] === null || digerSahipler[0] === oyuncuId) return false;
    return digerSahipler.every(s => s === digerSahipler[0]);
  }

  function botKararVer({ tip, oyuncuId, kareId = null }) {
    const o = oyuncular[oyuncuId];
    if (!o || o.iflas) return { aksiyon: 'pas' };

    // 1) Ormanlık Alan çıkışı
    if (tip === 'orman') {
      if (o.mazeretKart > 0) return { aksiyon: 'kart' };
      const bosKareVar = Object.values(mulkler).some(m => m.sahip === null);
      if (o.para >= ORMAN_UCRET + 260 && (bosKareVar || oyuncuMulkleri(oyuncuId).length >= 2)) {
        return { aksiyon: 'ode' };
      }
      return { aksiyon: 'zar' };
    }

    // 2) Sahipsiz mülk / gezi satın alma
    if (tip === 'satin_al' && kareId !== null) {
      const k = kareGetir(kareId);
      const secenekler = yukseltmeSecenekleri(oyuncuId, kareId).filter(s => s.karsilanabilir);
      if (secenekler.length === 0) return { al: false };

      const yuksekDeger = fiyat(kareId) >= 240
        || tekelTamamlarMi(oyuncuId, kareId)
        || rakipTekeliEngellerMi(oyuncuId, kareId)
        || (k.tur === 'gezi' && oyuncuGeziSayisi(oyuncuId) >= 1);

      const rezerv = yuksekDeger ? 60 : BOT_REZERV;

      if (k.tur === 'gezi') {
        const tek = secenekler[0];
        return o.para - tek.maliyet >= rezerv
          ? { al: true, hedefSeviye: 0 }
          : { al: false };
      }

      // Rezervi koruyarak çıkabileceği en iyi seviye (Konak / 2 Ev / 1 Ev / Arsa)
      const uygunlar = secenekler.filter(s => o.para - s.maliyet >= rezerv);
      if (uygunlar.length > 0) {
        return { al: true, hedefSeviye: uygunlar[uygunlar.length - 1].hedefSeviye };
      }
      if (yuksekDeger && o.para - secenekler[0].maliyet >= 40) {
        return { al: true, hedefSeviye: 0 };
      }
      return { al: false };
    }

    // 3) Kendi mülkünü yükseltme
    if (tip === 'yukselt' && kareId !== null) {
      const secenekler = yukseltmeSecenekleri(oyuncuId, kareId).filter(s => s.karsilanabilir);
      if (secenekler.length === 0) return { yukselt: false };

      const tekel = renkTekeliMi(oyuncuId, kareId);
      const otelSecenegi = secenekler.find(s => s.hedefSeviye === 4);
      if (otelSecenegi && o.para - otelSecenegi.maliyet >= (tekel ? 60 : 120)) {
        return { yukselt: true, hedefSeviye: 4 };
      }

      const rezerv = tekel ? 100 : BOT_REZERV;
      const uygunlar = secenekler.filter(s => o.para - s.maliyet >= rezerv);
      if (uygunlar.length > 0) {
        return { yukselt: true, hedefSeviye: uygunlar[uygunlar.length - 1].hedefSeviye };
      }
      return { yukselt: false };
    }

    // 4) Rakip mülkünü devralma (buyout)
    if (tip === 'devral' && kareId !== null) {
      if (!satinAlinabilirMi(oyuncuId, kareId)) return { devral: false };
      const bedel = satinAlmaBedeli(kareId);
      const kritik = tekelTamamlarMi(oyuncuId, kareId) || rakipTekeliEngellerMi(oyuncuId, kareId);
      const rezerv = kritik ? 80 : BOT_REZERV + 60;
      if (o.para - bedel >= rezerv) {
        return { devral: true, bedel };
      }
      return { devral: false };
    }

    // 5) Çay Festivali mülk seçimi (en yüksek kiralı mülk)
    if (tip === 'festival') {
      const liste = oyuncuMulkleri(oyuncuId);
      if (liste.length === 0) return { kareId: null };
      liste.sort((a, b) => {
        const kiraFark = kiraHesapla(b) - kiraHesapla(a);
        return kiraFark !== 0 ? kiraFark : fiyat(b) - fiyat(a);
      });
      return { kareId: liste[0] };
    }

    // 6) Havalimanı uçuş hedefi seçimi
    if (tip === 'havalimani') {
      // a) 4. gezi karesiyle anında Turizm Kralı zaferi!
      if (oyuncuGeziSayisi(oyuncuId) === geziKareleri.length - 1) {
        const sonGezi = geziKareleri.find(id => mulkler[id]?.sahip === null && o.para >= fiyat(id));
        if (sonGezi !== undefined) return { hedefKare: sonGezi };
      }

      // b) Renk tekelini tamamlayacak sahipsiz mülk
      for (const [, grup] of renkGruplari.entries()) {
        const boslar = grup.filter(id => mulkler[id]?.sahip === null);
        if (boslar.length === 1 && tekelTamamlarMi(oyuncuId, boslar[0]) && o.para >= fiyat(boslar[0]) + 40) {
          return { hedefKare: boslar[0] };
        }
      }

      // c) Renk tekelini tamamlayacak devralınabilir rakip mülkü
      for (const [, grup] of renkGruplari.entries()) {
        for (const id of grup) {
          if (mulkler[id]?.sahip !== null && mulkler[id]?.sahip !== oyuncuId && tekelTamamlarMi(oyuncuId, id)) {
            const bedel = satinAlmaBedeli(id);
            const kira = kiraHesapla(id);
            if (bedel !== null && o.para >= kira + bedel + 80) {
              return { hedefKare: id };
            }
          }
        }
      }

      // d) En yüksek değerli alınabilir sahipsiz mülk/gezi
      const sahipsizler = Object.entries(mulkler)
        .filter(([, m]) => m.sahip === null)
        .map(([idStr]) => Number(idStr))
        .filter(id => o.para >= fiyat(id) + BOT_REZERV)
        .sort((a, b) => fiyat(b) - fiyat(a));
      if (sahipsizler.length > 0) return { hedefKare: sahipsizler[0] };

      // e) Kendi yüksek kiralı mülkü varsa Çay Festivali'ne uç
      const kendiMulkleri = oyuncuMulkleri(oyuncuId);
      if (kendiMulkleri.some(id => kiraHesapla(id) >= 180)) {
        return { hedefKare: FESTIVAL_KARE };
      }

      // f) Otel yapabileceği Konak varsa oraya uç
      const otelAdayi = kendiMulkleri.find(
        id => kareGetir(id).tur === 'mulk'
          && mulkler[id].seviye === 3
          && o.para >= seviyeMaliyeti(id, 4) + 100
      );
      if (otelAdayi !== undefined) return { hedefKare: otelAdayi };

      // g) Güvenli nakit desteği: Başlangıç (+300 BİN)
      return { hedefKare: BASLANGIC_KARE };
    }

    return { aksiyon: 'pas' };
  }

  // ---------- Durum Alışverişi (sunucu <-> ekran) ----------

  function durumAl() {
    return structuredClone({ oyuncular, mulkler, festival, aktifOyuncu, turSayisi, kazanan });
  }

  function durumYukle(durum) {
    ({ oyuncular, mulkler, festival, aktifOyuncu, turSayisi, kazanan } = structuredClone(durum));
  }

  // ---------- Dışa Aktarılan API ----------

  return {
    // Durum okuyucular (getters)
    get oyuncular() { return oyuncular; },
    get mulkler() { return mulkler; },
    get festival() { return festival; },
    get aktifOyuncu() { return aktifOyuncu; },
    get turSayisi() { return turSayisi; },
    get kazanan() { return kazanan; },
    get renkGruplari() { return renkGruplari; },
    get geziKareleri() { return geziKareleri; },

    oyuncuGetir: id => oyuncular[id] ?? null,
    mulkGetir: kareId => mulkler[kareId] ?? null,
    kareGetir,
    sifirla,
    durumAl,
    durumYukle,

    // Ekonomi & Hesaplamalar
    fiyat,
    seviyeMaliyeti,
    aralikMaliyeti,
    toplamYatirim,
    satisDegeri,
    oyuncuMulkleri,
    oyuncuGeziSayisi,
    renkTekeliMi,
    oyuncuRenkTekelleri,
    kiraHesapla,
    satinAlmaBedeli,
    satinAlinabilirMi,
    oyuncuVarlik,
    vergiHesapla,
    yukseltmeSecenekleri,

    // Para & Zafer
    paraDegistir,
    kazananKontrol,

    // Tur, Zar & Hareket
    zarAt,
    hareketEt,
    kareyeIsinla,
    kareInisAnaliz,
    siradakiOyuncu,

    // Özel Köşeler & Şans
    ormanaGonder,
    ormanZarDene,
    ormandanCikOde,
    ormandanKartlaCik,
    festivalKur,
    ucakHazirla,
    ucaklaUc,
    sansCek,
    sansUygula,

    // Mülk İşlemleri & Vergi
    satinAl,
    yukselt,
    kiraOde,
    devral,
    vergiOde,

    // Bot AI
    botKararVer,
  };
}
