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

export function uzakBaglanti({ url }) {
  const soket = new WebSocket(url);
  const sirada = [];          // soket açılmadan gönderilenler
  const odaDinleyiciler = [];
  const hataDinleyiciler = [];
  const kopmaDinleyiciler = [];
  let dinleyici = null;
  let oda = null;             // sunucudan gelen son 'oda' mesajı
  let komutBekliyor = false;  // yollanan komutun cevabı henüz gelmedi
  let kopma = null;           // bağlantı bittiyse nedeni

  const yolla = (mesaj) => {
    if (soket.readyState === WebSocket.OPEN) soket.send(JSON.stringify(mesaj));
    else if (soket.readyState === WebSocket.CONNECTING) sirada.push(mesaj);
  };

  function bitir(neden) {
    if (kopma) return;
    kopma = neden;
    for (const cb of kopmaDinleyiciler) cb(neden);
  }

  soket.addEventListener('open', () => sirada.splice(0).forEach(yolla));
  soket.addEventListener('close', () => bitir('Sunucu bağlantısı koptu.'));
  soket.addEventListener('message', (e) => {
    if (kopma) return;
    const mesaj = JSON.parse(e.data);
    if (mesaj.t === 'oda') {
      oda = mesaj;
      for (const cb of odaDinleyiciler) cb(mesaj);
    } else if (mesaj.t === 'olaylar') {
      komutBekliyor = false;
      dinleyici?.(mesaj);
    } else if (mesaj.t === 'hata') {
      const komutReddi = komutBekliyor;
      komutBekliyor = false;
      for (const cb of hataDinleyiciler) cb(mesaj.metin, komutReddi);
    } else if (mesaj.t === 'devralindi') {
      // Koltuğu yeni sekme aldı: geri bağlanılmaz
      bitir('Bu koltuk başka bir sekmede açıldı.');
    }
  });

  const benimKarakter = () => oda?.oyuncular[oda.sen]?.karakter ?? null;

  return {
    get oda() { return oda; },
    benimMi: (id) => id === benimKarakter(),
    yerelKoltuk: benimKarakter,
    dinle(cb) { dinleyici = cb; },
    odaDinle(cb) { odaDinleyiciler.push(cb); },
    hataDinle(cb) { hataDinleyiciler.push(cb); },
    kopmaDinle(cb) {
      kopmaDinleyiciler.push(cb);
      if (kopma) cb(kopma);
    },
    lobi: yolla,
    // Cevap 'olaylar' ya da 'hata' olarak sonradan gelir: bir şey döndürülmez
    gonder(komut) {
      komutBekliyor = true;
      yolla({ t: 'komut', komut });
    },
    oynatildi(no) { yolla({ t: 'oynatildi', no }); },
  };
}
