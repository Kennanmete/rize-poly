// Rize Turu — ekran akışı: bağlantı, olay oynatıcısı ve karar pencerelerini birbirine bağlar

import { oyunMotoruOlustur, BASLANGIC_KARE, SEVIYE_ADLARI } from './oyunMotoru.js';
import { oyunUiKur } from './oyunUi.js';
import { yerelBaglanti } from './baglanti.js';
import { oynaticiKur } from './oynatici.js';
import { kararKur } from './karar.js';
import { uyariGoster, uyariKapat } from './lobi.js';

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
  kareFiyatEkranNokta = null,
  tumu,
  kirTetikle,
  odakla,
  ses,
  havaiFisek = null,
  ozelEfekt = null,
  kiraZemin = null,
  uzak = null, // oda bağlantısı; verilmezse tek ekran
}) {
  const motor = oyunMotoruOlustur({ OY, KARELER }); // yalnız ayna: kuralları sürücü işletir
  const ui = oyunUiKur({ OY });
  const baglanti = uzak ?? yerelBaglanti({ KARELER, OY, katilanlar: [0, 1, 2, 3] });

  let oturumNo = 0;
  let sirada = 0;             // oynatılmayı bekleyen ileti sayısı
  let kuyruk = Promise.resolve();
  let bekleyen = null;        // ekrandaki karar
  let sonPaket = null;
  let oyunBitmisti = true;    // odada: sıradaki bitmemiş oyun yenisidir
  let sureSayaci = null;

  const kareAd = (i) => (KARELER[i]?.ad ?? '').replace(/\s+/g, ' ').trim();
  const zarEl = () => document.getElementById('zar');

  function yerYaz(metin) {
    const el = document.getElementById('yer');
    if (!el) return;
    if (!metin) {
      el.textContent = '';
      return;
    }
    const tur = motor.turSayisi;
    if (typeof tur === 'number' && tur > 0) {
      const maxTur = motor.maxTur ?? 25;
      const gorunenTur = Math.min(tur, maxTur);
      const turSpan = document.createElement('span');
      turSpan.className = 'yer-tur';
      turSpan.textContent = `Tur ${gorunenTur}/${maxTur}`;
      el.replaceChildren(document.createTextNode(metin), turSpan);
    } else {
      el.textContent = metin;
    }
  }

  function zarButonAyarla(acik, metin = 'Zar at') {
    const btn = zarEl();
    if (!btn) return;
    btn.disabled = !acik;
    btn.textContent = metin;
  }

  const oynatici = oynaticiKur({
    motor, ui, OY, KARELER, P, bina, zarFx, zarTablo, varisYak, varisKapat, adimYak,
    kareHizala, piyonNokta, kareEkranNokta: kareFiyatEkranNokta || kareEkranNokta, tumu, odakla, kirTetikle, ses, havaiFisek, ozelEfekt, kiraZemin, yerYaz, zarButonAyarla,
    benimMi: (id) => baglanti.benimMi(id),
    yerelKoltuk: baglanti.yerelKoltuk,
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
    // Odada cevap sonra gelir: o zamana kadar zar düğmesi kapalı
    if (uzak) zarButonAyarla(false, zarEl()?.textContent);
    else if (sonuc && !sonuc.tamam && komut.no === bekleyen?.no) {
      yerYaz(sonuc.hata);
      kararGoster();
    }
  }

  // ---------- Kalan süre (yalnız odada) ----------

  let aktifPaketNo = null;
  let sonSure = null;

  function sureDurdur() {
    clearInterval(sureSayaci);
    sureSayaci = null;
    document.getElementById('sure')?.remove();
  }

  function sureElemani() {
    let el = document.getElementById('sure');
    if (!el) {
      el = document.createElement('div');
      el.id = 'sure';
      document.body.append(el);
    }
    return el;
  }

  function sureBekleGoster() {
    clearInterval(sureSayaci);
    sureSayaci = null;
    if (!bekleyen) return;
    sureElemani().textContent = 'Oyuncular bekleniyor...';
  }

  function sureBaslat(ms) {
    clearInterval(sureSayaci);
    sureSayaci = null;
    if (!bekleyen) return;
    const el = sureElemani();
    const son = Date.now() + Math.max(0, Number(ms) || 0);
    const { oyuncuId } = bekleyen;
    const yaz = () => {
      const kim = baglanti.benimMi(oyuncuId) ? 'Sıra sende' : `${OY[oyuncuId].ad} oynuyor`;
      el.textContent = `${kim} · ${Math.max(0, Math.ceil((son - Date.now()) / 1000))} sn`;
    };
    yaz();
    sureSayaci = setInterval(yaz, 250);
  }

  function sureUygula({ bekliyor, kalanMs }) {
    if (!uzak || !bekleyen) return;
    if (bekliyor) sureBekleGoster();
    else sureBaslat(kalanMs);
  }

  // ---------- Paketler ----------

  // Bekleyen animasyonları bırakır: eski kuyruk bir daha işlemez
  function kuyrukSifirla() {
    oturumNo++;
    sirada = 0;
    kuyruk = Promise.resolve();
    bekleyen = null;
    karar.kapat();
    sureDurdur();
  }

  // Odada sunucu karar süresini başlatmak için onay bekler
  const onayla = (paket) => { if (uzak) baglanti.oynatildi(paket.no); };

  function kararaGec(paket) {
    const { durum } = paket;
    aktifPaketNo = paket.no ?? null;
    bekleyen = durum.bekleyen;
    kararGoster();
    if (uzak) {
      if (sonSure && sonSure.no === aktifPaketNo) {
        sureUygula(sonSure);
      } else {
        sureUygula({ bekliyor: Boolean(paket.bekliyor), kalanMs: paket.kalanMs });
      }
    }
  }

  // Animasyonsuz: güncel durum doğrudan çizilir
  function atlaGec(paket) {
    kuyrukSifirla();
    oynatici.atla(paket.durum);
    onayla(paket);
    kararaGec(paket);
  }

  baglanti.dinle((paket) => {
    const { olaylar, durum } = paket;
    if (uzak) {
      // Yeni oyunu sunucu başlatır: ilk paketinde her ekran tahtasını sıfırlar
      if (oyunBitmisti && !durum.kazanan) tahtaSifirla();
      oyunBitmisti = Boolean(durum.kazanan);
      sonPaket = paket;
      // Arka plandaki sekme ya da biriken paket: animasyon beklenmez
      if (document.hidden || sirada > 0) return atlaGec(paket);
    }
    const no = oturumNo;
    sirada++;
    bekleyen = null;
    karar.kapat();
    sureDurdur();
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
        if (no !== oturumNo) return;
        onayla(paket);
        if (--sirada > 0) return;
        kararaGec(paket);
      });
  });

  if (uzak) {
    document.body.dataset.uzak = '1';
    zarButonAyarla(false);

    // Oynatma sürerken sekme arkaya giderse kare döngüsü durur: güncel duruma geçilir
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && sirada > 0) atlaGec(sonPaket);
    });

    uzak.odaDinle((oda) => {
      // Yeni oyun düğmeleri yalnız odayı kuranda (index.html)
      document.body.toggleAttribute('data-misafir', oda.sen !== oda.kurucu);
      ui.odaOyunculariAyarla?.(oda);
      oynatici.hudYenile?.();
    });
    if (uzak.oda) {
      ui.odaOyunculariAyarla?.(uzak.oda);
    }
    document.getElementById('ayril-btn')?.addEventListener('click', () => {
      document.getElementById('h')?.hidePopover?.();
      uzak.ayril?.();
    });

    uzak.sureDinle((mesaj) => {
      sonSure = mesaj;
      if (bekleyen && sirada === 0 && (aktifPaketNo === null || mesaj.no === aktifPaketNo)) {
        sureUygula(mesaj);
      }
    });

    uzak.hataDinle((metin, komutReddi) => {
      if (!uzak.oda?.basladi) return; // bekleme ekranı kendisi gösterir
      yerYaz(metin);
      if (komutReddi) kararGoster();
      else yeniOyunReddi(metin);
    });

    uzak.kopmaDinle((neden, kalici) => {
      kuyrukSifirla();
      oynatici.iptal();
      zarButonAyarla(false);
      uyariGoster(neden, kalici);
    });
    // Koltuğa dönülünce sunucu güncel durumu yollar, tahta ondan çizilir
    uzak.baglandiDinle(uyariKapat);
  }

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
        const ipotekli = Boolean(m.ipotekli);
        return {
          id: kId,
          ad: kareAd(kId),
          renk: k.renk || '#d19b54',
          seviye: m.seviye,
          seviyeAd: k.tur === 'gezi' ? 'Gezi' : SEVIYE_ADLARI[m.seviye] ?? 'Arsa',
          kira: motor.kiraHesapla(kId),
          tekel: motor.renkTekeliMi(oyuncuId, kId),
          festivalCarpan: motor.festival.kare === kId ? motor.festival.carpan : 1,
          ipotekli,
          kesintiTur: m.kesintiTur ?? 0,
          ipotekAcBedel: ipotekli ? (motor.ipotekAcmaBedeli?.(kId) ?? 0) : 0,
        };
      })
      .sort((a, b) => b.kira - a.kira);

    const ipotekAcabilir =
      !o.iflas &&
      sirada === 0 &&
      bekleyen !== null &&
      bekleyen.oyuncuId === oyuncuId &&
      bekleyen.tip !== 'borc' &&
      baglanti.benimMi(oyuncuId);

    const ipotekAcCb = ipotekAcabilir
      ? (kareId) => {
          ui.portfoyKapat();
          gonder({ no: bekleyen.no, tip: 'ipotekKaldir', kareId });
        }
      : null;

    return {
      ad: o.ad,
      renk: OY[oyuncuId]?.c ?? o.renk,
      para: o.para,
      iflas: o.iflas,
      varlik: motor.oyuncuVarlik(oyuncuId),
      tekeller: motor.oyuncuRenkTekelleri(oyuncuId),
      mulkler,
      ipotekAcCb,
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

  function tahtaSifirla() {
    kuyrukSifirla();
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
      p.gs.position.set(p.pos.x, p.baseY + 0.008, p.pos.z);
    });
    kareHizala(BASLANGIC_KARE);

    kirTetikle?.(4);
  }

  // Odada sunucu reddedebilir: oyun sonu penceresi açık kalır, nedeni içine yazılır
  function yeniOyunReddi(metin) {
    const govde = document.querySelector('#oyun-bitti .zafer-govde');
    if (!govde) return;
    const yazi = govde.querySelector('.lobi-hata') ?? govde.appendChild(document.createElement('div'));
    yazi.className = 'lobi-hata';
    yazi.setAttribute('role', 'alert');
    yazi.textContent = metin;
    govde.querySelector('button').disabled = false;
  }

  function yeniOyun() {
    // false: pencereyi yeni oyunun ilk paketi kapatır
    if (uzak) {
      uzak.lobi({ t: 'yeniden' });
      return false;
    }
    const oyunIlerledi = !motor.kazanan && (motor.turSayisi > 1 || Object.values(motor.mulkler).some((m) => m.sahip !== null));
    if (oyunIlerledi && typeof confirm === 'function' && !confirm('Mevcut oyunu sıfırlayıp yeni oyun başlatılsın mı?')) {
      return false;
    }
    tahtaSifirla();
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
      // Oynatma sürerken ve zar atışı/tahta seçimi dışındaki kararlarda tahta ipuçları kapalı
      return sirada > 0 || Boolean(bekleyen && baglanti.benimMi(bekleyen.oyuncuId) && !['zar', 'ucus', 'festival', 'kesinti'].includes(bekleyen.tip));
    },
    get secimModu() {
      return karar.secimModu;
    },
  };
}
