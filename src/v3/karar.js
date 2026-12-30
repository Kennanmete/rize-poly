// Karar pencereleri: bekleyen kararı gösterir, cevabı 'gonder' ile yollar (cevap beklenmez)

import {
  ORMAN_UCRET,
  SEVIYE_ADLARI,
  KIRA_CARPAN,
  KENAR_KIRA_CARPAN,
  GEZI_KIRA,
  TEKEL_CARPAN,
  OZEL_BOLGE_CARPAN,
  DEVRALMA_CARPAN,
  paraBicimle,
} from './oyunMotoru.js';

export function kararKur({ motor, ui, OY, KARELER, bina, ses, kareEkranNokta, adimYak, secimHedefAyarla = null, hudYenile, yerYaz, zarButonAyarla }) {
  const KARE_SAYISI = KARELER.length;
  const kareAd = (i) => (KARELER[i]?.ad ?? '').replace(/\s+/g, ' ').trim();

  let jeton = 0;          // kapatılan pencerenin geciken cevabı yok sayılsın
  let acik = false;
  let secimModu = null;   // { tip: 'havalimani' | 'festival', oyuncuId, sec }
  let zarGonder = null;   // Zar düğmesine basılınca yollanacak komut

  function tekelDurumu(oyuncuId, kareId) {
    const k = KARELER[kareId];
    if (!k || k.tur !== 'mulk') return { sahip: false, tamamlayacak: false };
    const grup = motor.renkGruplari.get(k.renk) || [];
    if (grup.length === 0) return { sahip: false, tamamlayacak: false };
    const sahip = grup.every((id) => {
      const m = motor.mulkGetir(id);
      return m?.sahip === oyuncuId;
    });
    const tamamlayacak = !sahip && grup.every((id) => {
      if (id === kareId) return true;
      const m = motor.mulkGetir(id);
      return m?.sahip === oyuncuId;
    });
    return { sahip, tamamlayacak };
  }

  function tahminiKira(oyuncuId, kareId, hedefSeviye) {
    const k = KARELER[kareId];
    if (!k) return 0;
    const mevcut = motor.mulkGetir(kareId);
    if ((mevcut?.kesintiTur ?? 0) > 0) return 0;
    const festCarpan = motor.festival.kare === kareId ? motor.festival.carpan : 1;
    const ozelCarpan = motor.ozelBolgeMi?.(kareId) ? OZEL_BOLGE_CARPAN : 1;
    if (k.tur === 'gezi') {
      const zatenSahip = mevcut?.sahip === oyuncuId;
      const adet = Math.min(GEZI_KIRA.length, motor.oyuncuGeziSayisi(oyuncuId) + (zatenSahip ? 0 : 1));
      return Math.round(GEZI_KIRA[Math.max(0, adet - 1)] * ozelCarpan * festCarpan);
    }
    if (k.tur === 'mulk') {
      const taban = motor.fiyat(kareId);
      const kenar = Math.min(3, Math.max(0, Math.floor(k.id / 8)));
      let kira = Math.round(taban * KIRA_CARPAN[hedefSeviye] * KENAR_KIRA_CARPAN[kenar]);
      const { sahip, tamamlayacak } = tekelDurumu(oyuncuId, kareId);
      if (sahip || tamamlayacak) kira *= TEKEL_CARPAN;
      kira *= ozelCarpan;
      kira *= festCarpan;
      return Math.round(kira);
    }
    return 0;
  }

  function binaSecenekleriHazirla(oyuncuId, kareId, secenekler = []) {
    return secenekler.map((s) => {
      const seviye = s.hedefSeviye;
      const toplamYat = motor.aralikMaliyeti(kareId, 0, seviye);
      return {
        seviye,
        ad: s.ad,
        fiyat: s.maliyet,
        kira: tahminiKira(oyuncuId, kareId, seviye),
        devral: seviye >= 4 ? 0 : Math.round(toplamYat * DEVRALMA_CARPAN),
        ikon: `/doku/bina_${seviye}.png`,
        pasif: !s.karsilanabilir,
      };
    });
  }

  // Satın alma / yükseltme kartları (mülkler ve gezi noktaları aynı 3D kart sistemini kullanır)
  function binaKarari(bekleyen, o) {
    const { oyuncuId, tip, kareId, secenekler } = bekleyen;
    const k = KARELER[kareId];
    const gezi = k.tur === 'gezi';
    const tekel = tekelDurumu(oyuncuId, kareId);
    const binaSecenek = binaSecenekleriHazirla(oyuncuId, kareId, secenekler);
    const al = tip === 'satinAl';
    const tekelVar = !gezi && (al ? tekel.tamamlayacak : tekel.sahip);

    let tekelNot = '';
    const ozelMi = motor.ozelBolgeMi?.(kareId);
    if (gezi) {
      const mevcutGezi = motor.oyuncuGeziSayisi?.(oyuncuId) ?? 0;
      tekelNot = mevcutGezi >= 3
        ? '★ 4/4 TURİZM ZAFERİ!'
        : `★ GEZİ ${mevcutGezi}/4 (4 = ZAFER)`;
    } else if (tekelVar) {
      tekelNot = al ? '★ RENK TEKELİ (×2 KİRA)' : '★ RENK TEKELİ AKTİF (×2 KİRA)';
    }
    if (ozelMi) {
      tekelNot = tekelNot ? `${tekelNot} · ★ ×2 ŞENLİK` : '★ ×2 ŞENLİK BÖLGESİ (×2 KİRA)';
    }

    return ui.binaAksiyonGoster({
      baslik: kareAd(kareId),
      altBaslik: gezi
        ? 'GEZİ NOKTASI · SAHİPSİZ'
        : al
          ? 'MÜLK · SAHİPSİZ'
          : `KENDİ MÜLKÜN · ${SEVIYE_ADLARI[motor.mulkGetir(kareId).seviye]}`,
      renk: k.renk || OY[oyuncuId].c,
      nakit: o.para,
      tekelNot,
      ekranNokta: () => kareEkranNokta?.(kareId),
      kartSecildi: () => {
        ses?.kartSec?.();
        adimYak?.(kareId, OY[oyuncuId].c);
      },
      oyuncuId,
      ode: (tutar, say, teslim) => bina.ode(kareId, tutar, ses, say, teslim),
      secenekler: binaSecenek,
      baslangicSecili: al ? 0 : binaSecenek.find((s) => !s.pasif)?.seviye ?? binaSecenek[0]?.seviye,
    });
  }

  function devralKarari({ oyuncuId, kareId, bedel, sahip, seviye }, o) {
    const sahipAd = OY[sahip]?.ad ?? '';
    const bilgiler = [
      ['Seviye', SEVIYE_ADLARI[seviye]],
      ['Devralma Bedeli', paraBicimle(bedel), 'vurgu'],
    ];
    if (tekelDurumu(oyuncuId, kareId).tamamlayacak) {
      bilgiler.push([`★ RENK TEKELİ (×${TEKEL_CARPAN} KİRA)`, 'Tamamlanıyor', 'arti']);
    }
    bilgiler.push(['Nakit', paraBicimle(o.para)]);

    return ui.aksiyonGoster({
      baslik: kareAd(kareId),
      altBaslik: `DEVRALMA · ${sahipAd}`,
      renk: KARELER[kareId].renk || OY[oyuncuId].c,
      aciklama: `${sahipAd}'in bu mülkünü devralmak ister misin?`,
      bilgiler,
      butonlar: [
        { metin: `Devral · ${paraBicimle(bedel)}`, deger: true, sinif: 'btn-ana' },
        { metin: 'Pas', deger: false, sinif: 'btn-ikincil' },
      ],
    });
  }

  function ormanKarari({ kalanTur, mazeretKart }, o) {
    const butonlar = [
      { metin: 'Aynı Çift Zar At (3-3, 5-5)', deger: 'zar', sinif: 'btn-ana' },
      { metin: `${paraBicimle(ORMAN_UCRET)} Öde`, deger: 'ode', sinif: 'btn-ikincil', pasif: o.para < ORMAN_UCRET },
    ];
    const bilgiler = [
      ['Kalan Tur', `${kalanTur}`],
      ['Çıkış Ücreti', paraBicimle(ORMAN_UCRET)],
      ['Nakit', paraBicimle(o.para)],
    ];
    if (mazeretKart > 0) {
      butonlar.push({ metin: 'Kartla Çık', deger: 'kart', sinif: 'btn-ana' });
      bilgiler.push(['Mazeret Kartı', `${mazeretKart} adet`, 'vurgu']);
    }

    return ui.aksiyonGoster({
      baslik: 'Ormanlık Alan',
      altBaslik: `${o.ad} · ${kalanTur} TUR KALDI`,
      renk: '#4f8a3a',
      aciklama: 'İki zar aynı gelirse (1-1..6-6) ücretsiz çıkıp yürürsün, ya da 100.000 ödeyerek çıkabilirsin.',
      bilgiler,
      butonlar,
    });
  }

  function borcKarari({ tutar, eksik, mulkler = [] }, o) {
    const satirlar = mulkler.map((m) => {
      const k = KARELER[m.kareId] || {};
      const mm = motor.mulkGetir(m.kareId) || { seviye: 0 };
      return {
        ...m,
        ad: kareAd(m.kareId),
        renk: k.renk || '#d19b54',
        seviyeAd: k.tur === 'gezi' ? 'Gezi' : SEVIYE_ADLARI[mm.seviye] ?? 'Arsa',
      };
    });

    return ui.borcAksiyonGoster({
      baslik: 'İflastan Kurtul',
      altBaslik: `İFLASTAN KURTUL · Eksik: ${paraBicimle(eksik)}`,
      renk: '#d8473c',
      aciklama: 'Borcunu kapatmak için mülklerini %70 değerinden satabilirsin.',
      bilgiler: [
        ['Borç Tutarı', paraBicimle(tutar)],
        ['Eksik Nakit', paraBicimle(eksik), 'eksi'],
        ['Mevcut Nakit', paraBicimle(o.para)],
      ],
      mulkler: satirlar,
    });
  }

  function takasKarari({ kendiMulkler = [], rakipMulkler = [] }, o) {
    const hazirla = (idler, sahipGoster) =>
      idler.map((kId) => {
        const k = KARELER[kId] || {};
        const m = motor.mulkGetir(kId) || { seviye: 0, sahip: null };
        return {
          kareId: kId,
          ad: kareAd(kId),
          renk: k.renk || '#d19b54',
          seviyeAd: k.tur === 'gezi' ? 'Gezi' : SEVIYE_ADLARI[m.seviye] ?? 'Arsa',
          kira: motor.kiraHesapla(kId),
          sahipAd: sahipGoster && m.sahip !== null ? OY[m.sahip]?.ad : '',
        };
      });

    return ui.takasAksiyonGoster({
      baslik: 'Mülk Takası',
      altBaslik: `${o.ad} · TAKAS`,
      renk: OY[o.id]?.c || '#d19b54',
      aciklama: 'Kendi mülklerinden biriyle bir rakip mülkünü takas etmek için her iki sütundan seçim yap.',
      kendiMulkler: hazirla(kendiMulkler, false),
      rakipMulkler: hazirla(rakipMulkler, true),
    });
  }

  function goster(bekleyen, gonder) {
    kapat();
    const no = jeton;
    const { oyuncuId, tip } = bekleyen;
    const o = motor.oyuncuGetir(oyuncuId);
    const yolla = (deger, guc) => gonder({ no: bekleyen.no, tip, deger, guc });
    const cevapla = (soz, donustur = (x) => x) => {
      acik = true;
      soz.then((secim) => {
        if (no !== jeton) return;
        acik = false;
        yolla(donustur(secim));
      });
    };

    if (tip === 'zar') {
      zarGonder = (guc) => yolla(undefined, guc);
      zarButonAyarla(true, 'Zar at');
    } else if (tip === 'orman') {
      zarButonAyarla(false, 'Ormanda');
      cevapla(ormanKarari(bekleyen, o), (x) => x || 'zar');
    } else if (tip === 'ucus') {
      zarButonAyarla(false, 'Uçuş');
      yerYaz('HAVALİMANI · Uçmak istediğin kareye tıkla');
      secimModu = { tip: 'havalimani', oyuncuId, sec: (idx) => yolla(idx) };
      ui.secimSeridiGoster('HAVALİMANI · Uçmak istediğin kareye tıkla', () => {
        if (secimModu?.tip !== 'havalimani') return;
        secimModu = null;
        // Uçuştan vazgeçildi: zar düğmesiyle (güç dahil) normal atış yapılır
        hudYenile(oyuncuId); // yalnız ekrandaki rozet kalkar, ayna değişmez
        yerYaz(`${o.ad}: ${kareAd(o.konum)}`);
        zarGonder = (guc) => yolla('zar', guc);
        zarButonAyarla(true, 'Zar at');
      });
    } else if (tip === 'festival') {
      yerYaz('Çay Festivali · Kira katlamak için kendi mülküne tıkla');
      secimModu = { tip: 'festival', oyuncuId, uygun: bekleyen.uygunMulkler, sec: (idx) => yolla(idx) };
      secimHedefAyarla?.(bekleyen.uygunMulkler, '#ffd35c');
      ui.secimSeridiGoster('ÇAY FESTİVALİ · Kira katlamak için kendi mülküne tıkla', () => {
        if (secimModu?.tip !== 'festival') return;
        secimModu = null;
        secimHedefAyarla?.(null);
        yolla(null);
      });
    } else if (tip === 'satinAl' || tip === 'yukselt') {
      cevapla(binaKarari(bekleyen, o));
    } else if (tip === 'devral') {
      cevapla(devralKarari(bekleyen, o), (x) => x === true);
    } else if (tip === 'borc') {
      zarButonAyarla(false, 'Borç Öde');
      cevapla(borcKarari(bekleyen, o), (x) => x || 'otomatik');
    } else if (tip === 'kesinti') {
      zarButonAyarla(false, 'Kesinti');
      yerYaz('⚡ Fırtına Kesintisi · 2 tur kira alamayacak rakip mülke tıkla');
      secimModu = { tip: 'kesinti', oyuncuId, uygun: bekleyen.hedefler || [], sec: (idx) => yolla(idx) };
      secimHedefAyarla?.(bekleyen.hedefler || [], '#66d9ff');
      ui.secimSeridiGoster('⚡ FIRTINA KESİNTİSİ · 2 tur kira alamayacak rakip mülke tıkla', () => {
        if (secimModu?.tip !== 'kesinti') return;
        secimModu = null;
        secimHedefAyarla?.(null);
        yolla(null);
      });
    } else if (tip === 'takas') {
      zarButonAyarla(false, 'Takas');
      cevapla(takasKarari(bekleyen, o), (x) => x || null);
    }
  }

  function kapat() {
    jeton++;
    zarGonder = null;
    if (secimModu) {
      secimModu = null;
      secimHedefAyarla?.(null);
      ui.secimSeridiKapat();
    }
    if (acik) {
      acik = false;
      ui.aksiyonKapat();
    }
  }

  function zarTikla(guc) {
    if (!zarGonder) return;
    const at = zarGonder;
    zarGonder = null;
    at(guc);
  }

  function kareSecilebilirMi(idx) {
    if (!secimModu || idx < 0 || idx >= KARE_SAYISI) return false;
    if (secimModu.tip === 'havalimani') return idx !== motor.oyuncuGetir(secimModu.oyuncuId)?.konum;
    return secimModu.uygun.includes(idx);
  }

  function kareTikla(idx) {
    if (!kareSecilebilirMi(idx)) return false;
    const { sec } = secimModu;
    secimModu = null;
    secimHedefAyarla?.(null);
    ui.secimSeridiKapat();
    sec(idx);
    return true;
  }

  return {
    goster,
    kapat,
    zarTikla,
    kareTikla,
    kareSecilebilirMi,
    get secimModu() {
      return secimModu;
    },
  };
}
