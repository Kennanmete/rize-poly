// Tek ekran bağlantısı (sürücü tarayıcıda çalışır) ve oda bağlantısı (sürücü sunucuda çalışır);
// ikisinde de ekran komut gönderir, olay listesi alır

import { oyunMotoruOlustur } from './oyunMotoru.js';
import { surucuOlustur } from './oyunSurucu.js';

export function yerelBaglanti({ KARELER, OY, katilanlar = [0, 1, 2, 3] }) {
  const motor = oyunMotoruOlustur({ OY, KARELER });
  const surucu = surucuOlustur({ motor });
  let dinleyici = null;
  const ilet = (olaylar) => dinleyici?.({ olaylar, durum: surucu.durum() });

  return {
    motor,   // sürücünün asıl motoru (deneme için: __d.akis.baglanti.motor)
    surucu,
    benimMi: () => true,
    yerelKoltuk: () => 0, // tek ekranda kira sesi Fadime'ye göre
    dinle(cb) { dinleyici = cb; },
    basla() { ilet(surucu.basla({ katilanlar, ilk: katilanlar[0] })); },
    // Olaysız ileti: ekran güncel durumu animasyonsuz çizer
    yenile() { ilet([]); },
    gonder(komut) {
      // Tek ekranda komutu hep karar sırası gelen oyuncu verir
      const sonuc = surucu.komut(surucu.bekleyen?.oyuncuId, komut);
      if (sonuc.tamam) ilet(sonuc.olaylar);
      return sonuc;
    },
  };
}

// Koltuk bilgisi: sessionStorage sekmeye özeldir, yenileyince kendiliğinden kullanılır.
// localStorage (oda koduna göre) kendiliğinden kullanılmaz: yalnız "Yerine dön" düğmesi içindir,
// yoksa ikinci bir sekme koltuğu kazara kapar.
const SEKME = 'rize-oda';                  // { kod, anahtar }
const NOT = 'rize-oda-not';                // yenilemeden sonra giriş ekranında yazılacak not
const kalici = (kod) => `rize-oda:${kod}`; // anahtar
const ARALIKLAR = [1000, 2000, 4000, 8000, 10000];

// Depo erişimi hata verebilir (site verisi engelli, kota dolu): o zaman değer bellekte tutulur.
// 'sessionStorage' adına erişmek bile fırlatabildiği için hepsi try içinde.
function depoKur(ad) {
  const bellek = new Map(); // yalnız depoya yazılamayan ya da silinemeyen anahtarlar
  return {
    al(k) {
      if (bellek.has(k)) return bellek.get(k);
      try { return globalThis[ad].getItem(k); } catch { return null; }
    },
    yaz(k, v) {
      try {
        globalThis[ad].setItem(k, v);
        bellek.delete(k);
      } catch { bellek.set(k, v); }
    },
    sil(k) {
      try {
        globalThis[ad].removeItem(k);
        bellek.delete(k);
      } catch { bellek.set(k, null); }
    },
  };
}
const sekmeDepo = depoKur('sessionStorage');
const kaliciDepo = depoKur('localStorage');

// Sekmeye kayıtlı koltuk; kayıt bozuksa yok sayılır
function sekmeKaydi() {
  try {
    const k = JSON.parse(sekmeDepo.al(SEKME));
    return typeof k?.kod === 'string' && typeof k.anahtar === 'string' ? k : null;
  } catch { return null; }
}

// Davet linkindeki oda kodu (#oda=KOD)
export const linktekiKod = () => /^#oda=([a-z]{5})$/i.exec(location.hash)?.[1].toUpperCase() ?? '';
const linkeYaz = (kod) => history.replaceState(null, '', `${location.pathname}${location.search}${kod ? `#oda=${kod}` : ''}`);

export function uzakBaglanti({ url }) {
  const odaDinleyiciler = [];
  const sureDinleyiciler = [];
  const hataDinleyiciler = [];
  const kopmaDinleyiciler = [];
  const baglandiDinleyiciler = [];
  let soket = null;
  let sirada = [];            // ilk bağlantı açılmadan gönderilenler
  let ilk = true;             // soket henüz hiç açılmadı ya da kapanmadı
  let dinleyici = null;
  let bekleyenOlaylar = [];   // 3D sahne yuklenirken erken gelen oyun olaylari (sifir kayip!)
  let oda = null;             // sunucudan gelen son 'oda' mesajı
  let komutBekliyor = false;  // yollanan komutun cevabı henüz gelmedi
  let geriKod = null;         // cevabı beklenen 'geri' isteğinin oda kodu
  let kopma = null;           // bağlantı yokken [neden, kalıcı mı]
  let bitti = false;          // bir daha bağlanılmaz
  let deneme = 0;
  let zamanlayici = null;
  let not = sekmeDepo.al(NOT) ?? '';
  sekmeDepo.sil(NOT);

  // Kendiliğinden dönülecek koltuk; başka bir odanın linki açıldıysa dönülmez
  let kimlik = sekmeKaydi();
  if (kimlik && linktekiKod() && linktekiKod() !== kimlik.kod) kimlik = null;

  // Gönderilemeyen mesaj için false döner
  function yolla(mesaj) {
    if (soket.readyState === WebSocket.OPEN) soket.send(JSON.stringify(mesaj));
    else if (ilk && !bitti) sirada.push(mesaj);
    else return false;
    return true;
  }

  function geri(istek) {
    geriKod = istek.kod;
    return yolla({ t: 'geri', ...istek });
  }

  function kopmaBildir(neden, kesin) {
    kopma = [neden, kesin];
    for (const cb of kopmaDinleyiciler) cb(neden, kesin);
  }

  function baglandi() {
    deneme = 0;
    if (!kopma) return;
    kopma = null;
    for (const cb of baglandiDinleyiciler) cb();
  }

  function unut(kod) {
    kaliciDepo.sil(kalici(kod));
    if (sekmeKaydi()?.kod === kod) sekmeDepo.sil(SEKME);
    if (kimlik?.kod === kod) kimlik = null;
  }

  function mesajGeldi(mesaj) {
    if (mesaj.t === 'oda') {
      oda = mesaj;
      // localStorage yalnız koltuğa otururken yazılır: aynı tarayıcıdaki diğer
      // oyuncunun sekmesi her oda güncellemesinde kaydın üstüne yazmasın
      if (geriKod || kimlik?.anahtar !== mesaj.anahtar) kaliciDepo.yaz(kalici(mesaj.kod), mesaj.anahtar);
      geriKod = null;
      kimlik = { kod: mesaj.kod, anahtar: mesaj.anahtar };
      sekmeDepo.yaz(SEKME, JSON.stringify(kimlik));
      linkeYaz(mesaj.kod);
      baglandi();
      for (const cb of odaDinleyiciler) cb(mesaj);
    } else if (mesaj.t === 'olaylar') {
      komutBekliyor = false;
      if (dinleyici) dinleyici(mesaj);
      else bekleyenOlaylar.push(mesaj);
    } else if (mesaj.t === 'sure') {
      for (const cb of sureDinleyiciler) cb(mesaj);
    } else if (mesaj.t === 'hata') {
      if (geriKod) {
        // Oda silinmiş: oda ekranı açıksa sayfa baştan kurulup giriş ekranına dönülür
        unut(geriKod);
        geriKod = null;
        if (oda) {
          bitti = true;
          sekmeDepo.yaz(NOT, mesaj.metin);
          linkeYaz('');
          location.reload();
          return;
        }
        baglandi();
      }
      const komutReddi = komutBekliyor;
      komutBekliyor = false;
      for (const cb of hataDinleyiciler) cb(mesaj.metin, komutReddi);
    } else if (mesaj.t === 'devralindi') {
      // Koltuğu yeni sekme aldı: geri bağlanılmaz, yenileyince de kendiliğinden geri alınmaz
      bitti = true;
      kimlik = null;
      sekmeDepo.sil(SEKME);
      kopmaBildir('Bu koltuk başka bir sekmede açıldı.', true);
    }
  }

  function ac() {
    const s = new WebSocket(url);
    soket = s;
    s.addEventListener('open', () => {
      ilk = false;
      const bekleyenler = sirada.splice(0);
      if (kimlik) geri(kimlik); // koltuğa dönülürken eski istekler yollanmaz
      else {
        baglandi();
        bekleyenler.forEach(yolla);
      }
    });
    s.addEventListener('close', () => {
      if (bitti) return;
      ilk = false;
      sirada = [];
      komutBekliyor = false;
      geriKod = null;
      // Artan aralıklarla yeniden dene
      zamanlayici = setTimeout(ac, ARALIKLAR[Math.min(deneme++, ARALIKLAR.length - 1)]);
      kopmaBildir('Bağlantı koptu. Yeniden bağlanılıyor...', false);
    });
    s.addEventListener('message', (e) => { if (!bitti) mesajGeldi(JSON.parse(e.data)); });
  }

  ac();

  const benimKarakter = () => oda?.oyuncular[oda.sen]?.karakter ?? null;

  return {
    get oda() { return oda; },
    // Sayfa açıldı, koltuğa kendiliğinden dönülüyor
    get donuluyor() { return Boolean(kimlik) && !oda; },
    get not() { return not; },
    benimMi: (id) => id === benimKarakter(),
    yerelKoltuk: benimKarakter,
    kayitliAnahtar: (kod) => kaliciDepo.al(kalici(kod)),
    yerineDon(kod) {
      const anahtar = kaliciDepo.al(kalici(kod));
      return Boolean(anahtar) && geri({ kod, anahtar });
    },
    dinle(cb) {
      dinleyici = cb;
      if (cb && bekleyenOlaylar.length) {
        const kuyruk = bekleyenOlaylar.splice(0);
        for (const m of kuyruk) cb(m);
      }
    },
    odaDinle(cb) {
      odaDinleyiciler.push(cb);
      if (oda) cb(oda);
    },
    sureDinle(cb) { sureDinleyiciler.push(cb); },
    hataDinle(cb) { hataDinleyiciler.push(cb); },
    kopmaDinle(cb) {
      kopmaDinleyiciler.push(cb);
      if (kopma) cb(...kopma);
    },
    baglandiDinle(cb) { baglandiDinleyiciler.push(cb); },
    lobi: yolla,
    // Cevap 'olaylar' ya da 'hata' olarak sonradan gelir: bir şey döndürülmez
    gonder(komut) {
      komutBekliyor = true;
      yolla({ t: 'komut', komut });
    },
    oynatildi(no) { yolla({ t: 'oynatildi', no }); },
    ayril() {
      const kod = oda?.kod ?? kimlik?.kod;
      bitti = true;
      clearTimeout(zamanlayici);
      if (kod) unut(kod);
      else {
        kimlik = null;
        sekmeDepo.sil(SEKME);
      }
      linkeYaz('');
      try { soket?.close(); } catch { /* zaten kapalı */ }
      location.reload();
    },
    // Yalnız testler için
    kapat() {
      bitti = true;
      clearTimeout(zamanlayici);
      soket.close();
    },
  };
}
