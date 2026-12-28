// Rize Turu — ekran akışı: bağlantı, olay oynatıcısı ve karar pencerelerini birbirine bağlar

import { oyunMotoruOlustur, BASLANGIC_KARE, SEVIYE_ADLARI } from './oyunMotoru.js';
import { oyunUiKur } from './oyunUi.js';
import { yerelBaglanti } from './baglanti.js';
import { oynaticiKur } from './oynatici.js';
import { kararKur } from './karar.js';

export function oyunAkisiKur({
  OY,
  KARELER,
  P,
  bina,
  zarFx,
  zarTablo,
  varisYak,
  varisKapat,
  adimYak,
  kareHizala,
  piyonNokta,
  kareEkranNokta,
  tumu,
  kirTetikle,
  odakla,
  ses,
}) {
  const motor = oyunMotoruOlustur({ OY, KARELER }); // yalnız ayna: kuralları sürücü işletir
  const ui = oyunUiKur({ OY });
  const baglanti = yerelBaglanti({ KARELER, OY, katilanlar: [0, 1, 2, 3] });

  let oturumNo = 0;
  let sirada = 0;             // oynatılmayı bekleyen ileti sayısı
  let kuyruk = Promise.resolve();
  let bekleyen = null;        // ekrandaki karar

  const kareAd = (i) => (KARELER[i]?.ad ?? '').replace(/\s+/g, ' ').trim();
  const zarEl = () => document.getElementById('zar');

  function yerYaz(metin) {
    const el = document.getElementById('yer');
    if (el) el.textContent = metin;
  }

  function zarButonAyarla(acik, metin = 'Zar at') {
    const btn = zarEl();
    if (!btn) return;
    btn.disabled = !acik;
    btn.textContent = metin;
  }

  const oynatici = oynaticiKur({
    motor, ui, OY, KARELER, P, bina, zarFx, zarTablo, varisYak, varisKapat, adimYak,
    kareHizala, piyonNokta, tumu, odakla, kirTetikle, ses, yerYaz, zarButonAyarla,
    benimMi: (id) => baglanti.benimMi(id),
    tekrar: () => yeniOyun(),
  });

  const karar = kararKur({
    motor, ui, OY, KARELER, bina, ses, kareEkranNokta, adimYak, yerYaz, zarButonAyarla,
    hudYenile: oynatici.hudYenile,
  });

  function kararGoster() {
    if (bekleyen && baglanti.benimMi(bekleyen.oyuncuId)) karar.goster(bekleyen, gonder);
    else if (bekleyen) zarButonAyarla(false, `${OY[bekleyen.oyuncuId].ad}...`);
  }

  function gonder(komut) {
    const sonuc = baglanti.gonder(komut);
    if (sonuc && !sonuc.tamam && komut.no === bekleyen?.no) {
      yerYaz(sonuc.hata);
      kararGoster();
    }
  }

  baglanti.dinle(({ olaylar, durum }) => {
    const no = oturumNo;
    sirada++;
    bekleyen = null;
    karar.kapat();
    zarButonAyarla(false, zarEl()?.textContent);
    kuyruk = kuyruk
      .then(async () => {
        if (no !== oturumNo) return;
        if (olaylar.length) await oynatici.oynat(olaylar, durum);
        else oynatici.atla(durum);
      })
      // Bir animasyon hatası oyunu kilitlemesin: güncel durum doğrudan çizilir
      .catch((hata) => {
        console.error(hata);
        if (no === oturumNo) oynatici.atla(durum);
      })
      .then(() => {
        if (no !== oturumNo || --sirada > 0) return;
        bekleyen = durum.bekleyen;
        kararGoster();
      });
  });

  // ---------- Portföy ----------

  function portfoyVerisiOlustur(oyuncuId) {
    const o = motor.oyuncuGetir(oyuncuId);
    const temel = OY[oyuncuId] || {};
    if (!o) {
      return { ad: temel.ad ?? `Oyuncu ${oyuncuId + 1}`, renk: temel.c, para: 0, varlik: 0, tekeller: [], mulkler: [] };
    }
    const mulkler = motor.oyuncuMulkleri(oyuncuId)
      .map((kId) => {
        const k = KARELER[kId] || {};
        const m = motor.mulkGetir(kId) || { seviye: 0 };
        return {
          id: kId,
          ad: kareAd(kId),
          renk: k.renk || '#d19b54',
          seviye: m.seviye,
          seviyeAd: k.tur === 'gezi' ? 'Gezi' : SEVIYE_ADLARI[m.seviye] ?? 'Arsa',
          kira: motor.kiraHesapla(kId),
          tekel: motor.renkTekeliMi(oyuncuId, kId),
          festivalCarpan: motor.festival.kare === kId ? motor.festival.carpan : 1,
        };
      })
      .sort((a, b) => b.kira - a.kira);

    return {
      ad: o.ad,
      renk: OY[oyuncuId]?.c ?? o.renk,
      para: o.para,
      iflas: o.iflas,
      varlik: motor.oyuncuVarlik(oyuncuId),
      tekeller: motor.oyuncuRenkTekelleri(oyuncuId),
      mulkler,
    };
  }

  if (typeof document !== 'undefined') {
    for (let i = 0; i < OY.length; i++) {
      const kart = document.getElementById('p' + i);
      if (!kart) continue;
      kart.addEventListener('click', (e) => {
        e.stopPropagation();
        ui.portfoyGoster(i, portfoyVerisiOlustur(i));
      });
    }
  }

  // ---------- Yeni Oyun ----------

  function yeniOyun() {
    oturumNo++;
    sirada = 0;
    kuyruk = Promise.resolve();
    bekleyen = null;

    karar.kapat();
    oynatici.iptal();
    bina?.sifirla?.();

    // Tüm piyonları Başlangıç karesine (0) diz
    P.forEach((p, i) => {
      p.at = BASLANGIC_KARE;
      p.e.visible = true;
      p.gs.visible = true;
      p.dir = -1;
      const pos = piyonNokta(BASLANGIC_KARE, i, i, P.length);
      p.pos.copy(pos);
      p.baseY = pos.y;
      p.e.position.copy(p.pos);
      p.gs.position.set(p.pos.x, p.baseY + 0.038, p.pos.z);
    });
    kareHizala(BASLANGIC_KARE);

    kirTetikle?.(4);
    baglanti.basla();
  }

  // ---------- Kullanıcı Etkileşimleri ----------

  function zarTikla(guc = 0) {
    if (zarEl()?.disabled || oynatici.animasyon) return;
    karar.zarTikla(guc);
  }

  return {
    motor,
    ui,
    baglanti,
    uiModuAyarla: ui.uiModuAyarla,
    yeniOyun,
    hizDegistir: oynatici.hizDegistir,
    zarTikla,
    kareTikla: karar.kareTikla,
    kareSecilebilirMi: karar.kareSecilebilirMi,
    guncelle: oynatici.guncelle,
    get hizCarpan() {
      return oynatici.hizCarpan;
    },
    get mesgul() {
      // Oynatma sürerken ve zar atışı dışındaki kararlarda tahta ipuçları kapalı
      return sirada > 0 || Boolean(bekleyen && baglanti.benimMi(bekleyen.oyuncuId) && bekleyen.tip !== 'zar' && bekleyen.tip !== 'ucus');
    },
    get secimModu() {
      return karar.secimModu;
    },
  };
}
