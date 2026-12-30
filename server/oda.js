// Oda mantığı (ağsız): odalar, koltuklar, süreler. Oyuncu kimliği = karakter numarası.

import { randomUUID } from 'node:crypto';
import { KARELER, OY } from '../src/v3/kareler.js';
import { oyunMotoruOlustur } from '../src/v3/oyunMotoru.js';
import { surucuOlustur } from '../src/v3/oyunSurucu.js';

const HARFLER = 'ABCDEFGHJKLMNPRSTUVYZ';
const KARAR_MS = 30000;
const ONAY_MS = 15000;
const KOPUK_MS = 1500;
const BOS_ODA_MS = 600000;
const EN_FAZLA_KOLTUK = 4;
const EN_FAZLA_ODA = 500;

const varsayilanSurucu = (rastgele) => surucuOlustur({ motor: oyunMotoruOlustur({ OY, KARELER, rastgele }) });

// 'surucuKur' yalnız testler içindir
export function odaYoneticisi({ zaman = globalThis, rastgele = Math.random, surucuKur = varsayilanSurucu } = {}) {
  const odalar = new Map();

  // Kopmuş sokete yazmak sunucuyu düşürmesin
  function yolla(baglanti, mesaj) {
    try { baglanti.gonder(mesaj); } catch { /* kopuş ayrıca bildirilir */ }
  }
  const hata = (baglanti, metin) => yolla(baglanti, { t: 'hata', metin });
  const bagliKoltuklar = (oda) => oda.koltuklar.filter((k) => k.baglanti);

  function odaBildir(oda) {
    const oyuncular = oda.koltuklar.map((k, koltuk) => ({ koltuk, ad: k.ad, karakter: k.karakter, bagli: !!k.baglanti }));
    oda.koltuklar.forEach((k, sen) => {
      if (!k.baglanti) return;
      yolla(k.baglanti, { t: 'oda', kod: oda.kod, sen, anahtar: k.anahtar, kurucu: oda.koltuklar.indexOf(oda.kurucu), oyuncular, basladi: !!oda.surucu });
    });
  }

  // ---------- Süreler ----------

  const bekleyen = (oda) => oda.surucu?.bekleyen ?? null;
  const oyunSuruyor = (oda) => !!bekleyen(oda);
  const kararSahibiKopuk = (oda) => !oda.koltuklar.some((k) => k.baglanti && k.karakter === bekleyen(oda).oyuncuId);

  function kalanMs(oda) {
    if (!bekleyen(oda)) return 0;
    const kalan = oda.sonTarih === null ? KARAR_MS : Math.max(0, oda.sonTarih - zaman.Date.now());
    return kararSahibiKopuk(oda) ? Math.min(KOPUK_MS, kalan) : kalan;
  }

  function sayaciDurdur(oda) {
    zaman.clearTimeout(oda.sayac);
    oda.sayac = null;
  }

  // Karar süresini işletir; sahibi kopuksa kısa bekleyip onun yerine oynar
  function sayaciKur(oda) {
    sayaciDurdur(oda);
    oda.sayac = zaman.setTimeout(() => sureBitti(oda), kalanMs(oda));
  }

  function sureBildir(oda) {
    if (!oyunSuruyor(oda)) return;
    const mesaj = {
      t: 'sure',
      no: oda.no,
      bekliyor: Boolean(oda.onayBekleyen),
      kalanMs: kalanMs(oda),
    };
    for (const k of bagliKoltuklar(oda)) yolla(k.baglanti, mesaj);
  }

  function kararBaslat(oda) {
    oda.onayBekleyen = null;
    oda.sonTarih = zaman.Date.now() + KARAR_MS;
    sayaciKur(oda);
    sureBildir(oda);
  }

  function sureBitti(oda) {
    let olaylar = [];
    try { olaylar = oda.surucu.sureDoldu(); } catch (e) { console.error(e); }
    if (olaylar.length) yay(oda, olaylar);
    else kararBaslat(oda);
  }

  const paket = (oda, olaylar) => ({
    t: 'olaylar',
    no: oda.no,
    olaylar,
    durum: oda.surucu.durum(),
    bekliyor: Boolean(oda.onayBekleyen),
    kalanMs: kalanMs(oda),
  });

  // Yeni olayları herkese yollar; ekranlar oynatmayı bitirince karar süresi başlar
  function yay(oda, olaylar) {
    sayaciDurdur(oda);
    oda.no++;
    oda.sonTarih = null;
    oda.onayBekleyen = null;
    const alicilar = bagliKoltuklar(oda);
    if (oyunSuruyor(oda) && alicilar.length) {
      oda.onayBekleyen = new Set(alicilar);
      oda.sayac = zaman.setTimeout(() => kararBaslat(oda), ONAY_MS);
    }
    const mesaj = paket(oda, olaylar);
    for (const k of alicilar) yolla(k.baglanti, mesaj);
  }

  // Bağlı koltuklar ya da onay listesi değişince süreyi yeniden ayarlar
  function sureyiGuncelle(oda) {
    if (!oyunSuruyor(oda)) return;
    if (!oda.onayBekleyen) {
      sayaciKur(oda);
      sureBildir(oda);
    } else if (!oda.onayBekleyen.size) {
      kararBaslat(oda);
    }
  }

  // ---------- Koltuklar ----------

  function koltugaOtur(baglanti, oda, koltuk) {
    const bostu = !bagliKoltuklar(oda).length;
    koltuk.baglanti = baglanti;
    baglanti.oda = oda;
    baglanti.koltuk = koltuk;
    zaman.clearTimeout(oda.silme);
    if (!oda.kurucu?.baglanti) oda.kurucu = koltuk;
    oda.onayBekleyen?.delete(koltuk);
    if (bostu && oyunSuruyor(oda)) kararBaslat(oda);
    else sureyiGuncelle(oda);
    odaBildir(oda);
    if (oda.surucu) yolla(baglanti, paket(oda, []));
  }

  function koltuktanKalk({ oda, koltuk }) {
    koltuk.baglanti = null;
    oda.onayBekleyen?.delete(koltuk);
    const kalanlar = bagliKoltuklar(oda);
    if (!kalanlar.length) {
      // Kimse yokken oyun kendi kendine ilerlemez
      sayaciDurdur(oda);
      oda.onayBekleyen = null;
      oda.silme = zaman.setTimeout(() => odalar.delete(oda.kod), BOS_ODA_MS);
      return;
    }
    if (oda.kurucu === koltuk) {
      const sira = oda.koltuklar.indexOf(koltuk);
      oda.kurucu = [...oda.koltuklar.slice(sira + 1), ...oda.koltuklar.slice(0, sira)].find((k) => k.baglanti);
    }
    odaBildir(oda);
    sureyiGuncelle(oda);
  }

  function yeniKod() {
    let kod;
    do {
      kod = Array.from({ length: 5 }, () => HARFLER[Math.floor(rastgele() * HARFLER.length)]).join('');
    } while (odalar.has(kod));
    return kod;
  }

  const adTemizle = (ad) => {
    const temiz = typeof ad === 'string' ? ad.trim() : '';
    return temiz && [...temiz].length <= 16 ? temiz : null;
  };
  const odaBul = (kod) => (typeof kod === 'string' ? odalar.get(kod.trim().toUpperCase()) : undefined);
  const yeniKoltuk = (ad) => ({ ad, anahtar: randomUUID(), karakter: null, baglanti: null });

  // Karakteri olmayan bağlı koltuklara boşta olanları verir (en çok 4 koltuk, 4 karakter: hep yeter)
  function karakterDagit(koltuklar, bagli) {
    for (const k of bagli) {
      k.karakter ??= OY.findIndex((_, id) => !koltuklar.some((d) => d.karakter === id));
    }
  }

  // Oyunu bağlı ve karakter seçmiş oyuncularla başlatır
  function oyunuBaslat(oda, baglanti) {
    const katilanlar = bagliKoltuklar(oda).map((k) => k.karakter).sort();
    if (katilanlar.includes(null)) return hata(baglanti, 'Herkes karakter seçmeli.');
    if (katilanlar.length < 2) return hata(baglanti, 'Karakter seçmiş en az 2 oyuncu gerekiyor.');
    // Sürücü ancak başlama başarılı olursa odaya bağlanır
    const surucu = oda.surucu ?? surucuKur(rastgele);
    const olaylar = surucu.basla({ katilanlar, ilk: katilanlar[Math.floor(rastgele() * katilanlar.length)] });
    oda.surucu = surucu;
    odaBildir(oda);
    yay(oda, olaylar);
  }

  // ---------- Mesajlar ----------

  // Odaya girmeden gönderilebilenler
  const girisler = {
    kur(baglanti, { ad }) {
      const temiz = adTemizle(ad);
      if (!temiz) return hata(baglanti, 'Adın 1-16 karakter olmalı.');
      if (odalar.size >= EN_FAZLA_ODA) return hata(baglanti, 'Sunucu dolu, biraz sonra dene.');
      const koltuk = yeniKoltuk(temiz);
      const oda = { kod: yeniKod(), koltuklar: [koltuk], kurucu: koltuk, surucu: null, no: 0, onayBekleyen: null, sonTarih: null, sayac: null, silme: null };
      odalar.set(oda.kod, oda);
      koltugaOtur(baglanti, oda, koltuk);
    },
    katil(baglanti, { kod, ad }) {
      const oda = odaBul(kod);
      const temiz = adTemizle(ad);
      if (!oda) return hata(baglanti, 'Böyle bir oda yok.');
      if (!temiz) return hata(baglanti, 'Adın 1-16 karakter olmalı.');
      if (oda.surucu) return hata(baglanti, 'Bu odada oyun başlamış.');
      // Oda doluysa kopuk bir koltuğun yeri yeni gelene verilir
      const yer = oda.koltuklar.length < EN_FAZLA_KOLTUK ? oda.koltuklar.length : oda.koltuklar.findIndex((k) => !k.baglanti);
      if (yer < 0) return hata(baglanti, 'Oda dolu.');
      const koltuk = yeniKoltuk(temiz);
      oda.koltuklar[yer] = koltuk;
      koltugaOtur(baglanti, oda, koltuk);
    },
    geri(baglanti, { kod, anahtar }) {
      const oda = odaBul(kod);
      const koltuk = oda?.koltuklar.find((k) => k.anahtar === anahtar);
      if (!koltuk) return hata(baglanti, 'Oda ya da koltuk bulunamadı.');
      const eski = koltuk.baglanti;
      koltugaOtur(baglanti, oda, koltuk);
      if (eski) {
        eski.bitti = true;
        yolla(eski, { t: 'devralindi' }); // istemci kendiliğinden geri bağlanıp koltuğu geri almasın
        try { eski.kapat(); } catch { /* zaten kapalı */ }
      }
    },
  };

  // Odadaki oyuncunun gönderebildikleri
  const odaIci = {
    karakter(baglanti, { id }) {
      const { oda, koltuk } = baglanti;
      if (oyunSuruyor(oda)) return hata(baglanti, 'Oyun sürerken karakter değişmez.');
      if (!Number.isInteger(id) || id < 0 || id >= OY.length) return hata(baglanti, 'Böyle bir karakter yok.');
      const sahip = oda.koltuklar.find((k) => k !== koltuk && k.karakter === id);
      // Oyun başlamadan kopuk oyuncunun karakteri alınabilir
      if (sahip && (sahip.baglanti || oda.surucu)) return hata(baglanti, 'Bu karakter seçilmiş.');
      if (sahip) sahip.karakter = null;
      koltuk.karakter = id;
      odaBildir(oda);
    },
    basla(baglanti) {
      const { oda, koltuk } = baglanti;
      if (oda.kurucu !== koltuk) return hata(baglanti, 'Oyunu yalnız odayı kuran başlatır.');
      if (oda.surucu) return hata(baglanti, 'Oyun zaten başladı.');
      oyunuBaslat(oda, baglanti);
    },
    yeniden(baglanti) {
      const { oda, koltuk } = baglanti;
      if (oda.kurucu !== koltuk) return hata(baglanti, 'Yeni oyunu yalnız odayı kuran açar.');
      if (!oda.surucu || oyunSuruyor(oda)) return hata(baglanti, 'Oyun henüz bitmedi.');
      // Oyun sürerken karakter seçilemediği için seçmemiş olana burada verilir
      const bagli = bagliKoltuklar(oda);
      if (bagli.length >= 2) karakterDagit(oda.koltuklar, bagli);
      oyunuBaslat(oda, baglanti);
    },
    komut(baglanti, { komut }) {
      const { oda, koltuk } = baglanti;
      if (!oyunSuruyor(oda)) return hata(baglanti, 'Şu an beklenen bir karar yok.');
      if (!komut || typeof komut !== 'object') return hata(baglanti, 'Geçersiz komut.');
      const sonuc = oda.surucu.komut(koltuk.karakter, komut);
      if (!sonuc.tamam) return hata(baglanti, sonuc.hata);
      yay(oda, sonuc.olaylar);
    },
    oynatildi(baglanti, { no }) {
      const { oda, koltuk } = baglanti;
      if (!Number.isInteger(no)) return hata(baglanti, 'Geçersiz mesaj.');
      // Eski paketin geç gelen onayı sessizce yok sayılır
      if (no === oda.no && oda.onayBekleyen?.delete(koltuk)) sureyiGuncelle(oda);
    },
  };

  function baglan(gonder, kapat) {
    const baglanti = { gonder, kapat, oda: null, koltuk: null, bitti: false };
    return {
      mesaj(obj) {
        if (baglanti.bitti) return;
        try {
          const tur = obj?.t;
          const tablo = baglanti.oda ? odaIci : girisler;
          if (typeof tur !== 'string' || !Object.hasOwn(tablo, tur)) return hata(baglanti, 'Geçersiz istek.');
          tablo[tur](baglanti, obj);
        } catch (e) {
          console.error(e);
          hata(baglanti, 'Geçersiz istek.');
        }
      },
      koptu() {
        if (baglanti.bitti) return;
        baglanti.bitti = true;
        if (baglanti.oda) koltuktanKalk(baglanti);
      },
    };
  }

  return { baglan };
}
