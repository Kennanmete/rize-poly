// Tek ekran bağlantısı: sürücü tarayıcıda çalışır; ekran komut gönderir, olay listesi alır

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
