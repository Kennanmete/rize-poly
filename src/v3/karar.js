// Karar pencereleri: bekleyen kararı gösterir, cevabı 'gonder' ile yollar (cevap beklenmez)

import {
  ORMAN_UCRET,
  SEVIYE_ADLARI,
  KIRA_CARPAN,
  GEZI_KIRA,
  TEKEL_CARPAN,
  DEVRALMA_CARPAN,
  paraBicimle,
} from './oyunMotoru.js';

export function kararKur({ motor, ui, OY, KARELER, bina, ses, kareEkranNokta, adimYak, hudYenile, yerYaz, zarButonAyarla }) {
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
    const sahip = grup.every((id) => motor.mulkGetir(id)?.sahip === oyuncuId);
    const tamamlayacak = !sahip && grup.every((id) => id === kareId || motor.mulkGetir(id)?.sahip === oyuncuId);
    return { sahip, tamamlayacak };
  }

  function tahminiKira(oyuncuId, kareId, hedefSeviye) {
    const k = KARELER[kareId];
    if (!k) return 0;
    const festCarpan = motor.festival.kare === kareId ? motor.festival.carpan : 1;
    if (k.tur === 'gezi') {
      const adet = Math.min(GEZI_KIRA.length, motor.oyuncuGeziSayisi(oyuncuId) + 1);
      return Math.round(GEZI_KIRA[adet - 1] * festCarpan);
    }
    if (k.tur === 'mulk') {
      const taban = motor.fiyat(kareId);
      let kira = taban * KIRA_CARPAN[hedefSeviye];
      const { sahip, tamamlayacak } = tekelDurumu(oyuncuId, kareId);
      if (sahip || tamamlayacak) kira *= TEKEL_CARPAN;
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

  // Satın alma / yükseltme kartları
  function binaKarari(bekleyen, o) {
    const { oyuncuId, tip, kareId, secenekler } = bekleyen;
    const k = KARELER[kareId];
    const tekel = tekelDurumu(oyuncuId, kareId);

    if (tip === 'satinAl' && k.tur !== 'mulk') {
      const butonlar = secenekler.map((s) => ({
        metin: `${s.ad} · ${paraBicimle(s.maliyet)} (Kira ${tahminiKira(oyuncuId, kareId, s.hedefSeviye)})`,
        deger: s.hedefSeviye,
        sinif: s.hedefSeviye === 0 ? 'btn-ana' : 'btn-ikincil',
        pasif: !s.karsilanabilir,
      }));
      butonlar.push({ metin: 'Pas', deger: null, sinif: 'btn-ikincil' });

      return ui.aksiyonGoster({
        baslik: kareAd(kareId),
        altBaslik: 'GEZİ NOKTASI · SAHİPSİZ',
        renk: k.renk || OY[oyuncuId].c,
        aciklama: 'Gezi noktalarını toplayarak kirayı katla; 4 geziyle Turizm Kralı ol!',
        bilgiler: [
          ['Taban Fiyat', paraBicimle(motor.fiyat(kareId))],
          ['Nakit', paraBicimle(o.para), 'vurgu'],
        ],
        butonlar,
      });
    }

    const binaSecenek = binaSecenekleriHazirla(oyuncuId, kareId, secenekler);
    const al = tip === 'satinAl';
    const tekelVar = al ? tekel.tamamlayacak : tekel.sahip;
    return ui.binaAksiyonGoster({
      baslik: kareAd(kareId),
      altBaslik: al ? 'MÜLK · SAHİPSİZ' : `KENDİ MÜLKÜN · ${SEVIYE_ADLARI[motor.mulkGetir(kareId).seviye]}`,
      renk: k.renk || OY[oyuncuId].c,
      nakit: o.para,
      tekelNot: tekelVar ? (al ? '★ RENK TEKELİ (×1.5 KİRA)' : '★ RENK TEKELİ AKTİF (×1.5 KİRA)') : '',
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
      bilgiler.push(['★ RENK TEKELİ (×1.5 KİRA)', 'Tamamlanıyor', 'arti']);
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
      { metin: 'Çift Zar Dene', deger: 'zar', sinif: 'btn-ana' },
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
      aciklama: 'Çift zar atarak, 100 BİN ödeyerek veya Mazeret Kartı kullanarak çıkabilirsin.',
      bilgiler,
      butonlar,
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
      ui.secimSeridiGoster('ÇAY FESTİVALİ · Kira katlamak için kendi mülküne tıkla', () => {
        if (secimModu?.tip !== 'festival') return;
        secimModu = null;
        yolla(null);
      });
    } else if (tip === 'satinAl' || tip === 'yukselt') {
      cevapla(binaKarari(bekleyen, o));
    } else if (tip === 'devral') {
      cevapla(devralKarari(bekleyen, o), (x) => x === true);
    }
  }

  function kapat() {
    jeton++;
    zarGonder = null;
    if (secimModu) {
      secimModu = null;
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
