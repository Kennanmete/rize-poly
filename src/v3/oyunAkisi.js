// Rize Turu — Oyun Akışı Orkestratörü (İnsan + Bot Tur Döngüsü, Uçuş, Festival, Şans, Ekonomi)

import {
  oyunMotoruOlustur,
  BASLANGIC_KARE,
  ORMAN_KARE,
  GECIS_ODULU,
  BASLANGIC_INIS_ODULU,
  ORMAN_UCRET,
  SEVIYE_ADLARI,
  KIRA_CARPAN,
  GEZI_KIRA,
  TEKEL_CARPAN,
  DEVRALMA_CARPAN,
  paraBicimle,
} from './oyunMotoru.js';
import { oyunUiKur } from './oyunUi.js';

const PI = Math.PI;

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
  const KARE_SAYISI = KARELER.length;
  const motor = oyunMotoruOlustur({ OY, KARELER });
  const ui = oyunUiKur({ OY });

  let oturumNo = 0;
  let oyunBitti = false;
  let kilitli = false;
  let hizCarpan = 1;

  // Aktif animasyon durumları
  let at = null;      // { n: [d1, d2], toplam, cift, ormanModu, oyuncuId }
  let yur = null;     // adım adım piyon yürüyüşü
  let ucus = null;    // parabolik uçuş / ışınlanma

  // Tahta üzerinden kare seçme modu (Havalimanı uçuşu veya Çay Festivali)
  let secimModu = null; // { tip: 'havalimani' | 'festival', oyuncuId, coz }

  // Temizlenebilir zamanlayıcılar
  const zamanlayicilar = new Set();

  const kareAd = (i) => (KARELER[i]?.ad ?? '').replace(/\s+/g, ' ').trim();
  const yerEl = () => document.getElementById('yer');
  const zarEl = () => document.getElementById('zar');

  function yerYaz(metin) {
    const el = yerEl();
    if (el) el.textContent = metin;
  }

  function zarButonAyarla(acik, metin = 'Zar at') {
    const btn = zarEl();
    if (!btn) return;
    btn.disabled = !acik;
    btn.textContent = metin;
  }

  function zamanlayiciTemizle() {
    for (const id of zamanlayicilar) clearTimeout(id);
    zamanlayicilar.clear();
  }

  function bekle(ms) {
    const no = oturumNo;
    const sure = Math.max(40, Math.round(ms / hizCarpan));
    return new Promise((resolve) => {
      const id = setTimeout(() => {
        zamanlayicilar.delete(id);
        resolve(no === oturumNo);
      }, sure);
      zamanlayicilar.add(id);
    });
  }

  function hizDegistir() {
    hizCarpan = hizCarpan === 1 ? 2 : 1;
    return hizCarpan;
  }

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

  function pufOynat(pos, boyut = 1.45) {
    if (!pos) return;
    zarFx?.pikselFx?.oyna?.('puf', {
      x: pos.x,
      y: (pos.y ?? 0) + 0.35,
      z: pos.z,
      boyut,
      hiz: 1.0,
    });
  }

  function hudYenile() {
    const gorunum = motor.oyuncular.map((o) => ({
      ...o,
      ucusHazir: o.ucakHazir,
      mulkSayisi: motor.oyuncuMulkleri(o.id).length,
    }));
    const mulkSayilari = gorunum.map((o) => o.mulkSayisi);
    ui.hudGuncelle(gorunum, mulkSayilari, motor.aktifOyuncu);
  }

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
      bot: o.bot,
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

  function binaSenkronize() {
    if (!bina) return;

    // Motor durumuna göre silinen veya sahibi değişen binaları eşitle
    for (const idStr of Object.keys(bina.durum)) {
      const id = Number(idStr);
      const m = motor.mulkGetir(id);
      if (!m || m.sahip === null) {
        bina.kaldir(id);
      } else if (bina.durum[id].sahip !== m.sahip || bina.durum[id].seviye !== m.seviye) {
        bina.kur(id, m.sahip, m.seviye, false, false);
      }
    }

    // Tamamlanan renk tekellerini 3D tahtaya bildir
    const tekelSet = new Set();
    for (const [idStr, m] of Object.entries(motor.mulkler)) {
      const kId = Number(idStr);
      if (m && m.sahip !== null && motor.renkTekeliMi(m.sahip, kId)) {
        tekelSet.add(kId);
      }
    }
    bina.tekelGuncelle?.(tekelSet);

    // Festival işaretçisi
    if (motor.festival.kare !== null && motor.festival.kare !== undefined) {
      bina.festivalAyarla(motor.festival.kare, motor.festival.carpan);
    } else {
      bina.festivalAyarla(-1);
    }

    // İflas eden oyuncuların piyonlarını gizle
    motor.oyuncular.forEach((o, i) => {
      const p = P[i];
      if (!p) return;
      p.e.visible = !o.iflas;
      p.gs.visible = !o.iflas;
    });

    kirTetikle?.(4);
  }

  function hedefNoktaBul(oyuncuId, kareId) {
    const p = P[oyuncuId];
    const digerleri = P.filter(
      (o) => o !== p && o.at === kareId && !motor.oyuncuGetir(o.no)?.iflas
    );
    return piyonNokta(kareId, oyuncuId, digerleri.length, digerleri.length + 1);
  }

  function yonGuncelle(p, dx, dz) {
    if (Math.abs(dx - dz) > 0.01) {
      p.dir = dx - dz > 0 ? 1 : -1;
    }
  }

  // ---------- Adım Adım Yürüyüş Animasyonu ----------

  function adimHazirla(y) {
    const p = P[y.oyuncuId];
    const eskiAt = p.at;
    y.a = p.pos.clone();
    p.at = ((p.at + y.yon) % KARE_SAYISI + KARE_SAYISI) % KARE_SAYISI;
    kareHizala(eskiAt, p);

    const hedef = y.kalan > 1
      ? piyonNokta(p.at, y.oyuncuId, 0, 1)
      : hedefNoktaBul(y.oyuncuId, p.at);

    y.b = hedef.clone();
    p.baseY = y.b.y;
    y.t = 0;

    const dx = y.b.x - y.a.x;
    const dz = y.b.z - y.a.z;
    yonGuncelle(p, dx, dz);
    const mesafe = Math.hypot(dx, y.b.y - y.a.y, dz);
    y.s = 3.8 / Math.max(0.65, mesafe);
  }

  function adimYurut(oyuncuId, adimSayisi, { baslangicBekle = 0, geriSay = false } = {}) {
    const no = oturumNo;
    return new Promise((resolve) => {
      const toplam = Math.abs(Math.round(adimSayisi));
      if (toplam <= 0) {
        resolve(false);
        return;
      }
      const yon = adimSayisi >= 0 ? 1 : -1;
      yur = {
        oyuncuId,
        yon,
        kalan: toplam,
        toplam,
        bek: baslangicBekle,
        geriSay,
        gecisEfekt: false,
        a: null,
        b: null,
        t: 0,
        s: 4,
        onBitti: () => resolve(no === oturumNo),
      };
      if (baslangicBekle <= 0) {
        if (geriSay) zarTablo?.geriSay?.(yur.kalan);
        adimHazirla(yur);
      }
    });
  }

  // ---------- Parabolik Uçuş / Işınlanma Animasyonu ----------

  function ucusYurut(oyuncuId, hedefKare) {
    const no = oturumNo;
    return new Promise((resolve) => {
      const p = P[oyuncuId];
      if (!p) {
        resolve(false);
        return;
      }
      const eskiAt = p.at;
      const basla = p.pos.clone();
      pufOynat(basla, 1.35);

      p.at = ((hedefKare % KARE_SAYISI) + KARE_SAYISI) % KARE_SAYISI;
      kareHizala(eskiAt, p);

      const bitis = hedefNoktaBul(oyuncuId, p.at).clone();
      p.baseY = bitis.y;
      yonGuncelle(p, bitis.x - basla.x, bitis.z - basla.z);

      ucus = {
        oyuncuId,
        a: basla,
        b: bitis,
        t: 0,
        sure: 0.85,
        zirve: 2.15,
        onBitti: () => {
          pufOynat(p.pos, 1.55);
          kareHizala(p.at);
          varisYak?.(p.at, OY[oyuncuId].c);
          kirTetikle?.(4);
          resolve(no === oturumNo);
        },
      };
    });
  }

  // ---------- Zafer Kontrolü & Ekranı ----------

  function zaferKontrolEt() {
    const kaz = motor.kazananKontrol();
    if (!kaz) return false;

    oyunBitti = true;
    kilitli = false;
    secimModu = null;
    ui.secimSeridiKapat();
    ui.aksiyonKapat();
    zarButonAyarla(false, 'Oyun Bitti');

    const kazanan = motor.oyuncuGetir(kaz.id);
    const oyuncular = motor.oyuncular.map((o) => ({
      ...o,
      mulkSayisi: motor.oyuncuMulkleri(o.id).length,
    }));

    yerYaz(`🏆 ${kazanan?.ad ?? 'Kazanan'} kazandı! (${kaz.sebep})`);
    ses?.zafer?.();
    ui.zaferGoster({
      kazanan,
      sebep: kaz.sebep,
      oyuncular,
      tekrarCb: yeniOyun,
    });
    return true;
  }

  // ---------- Tur Sonu ----------

  async function turuBitir(oyuncuId, ciftGeldi) {
    const no = oturumNo;
    binaSenkronize();
    hudYenile();

    if (zaferKontrolEt()) return;

    const o = motor.oyuncuGetir(oyuncuId);
    const ekstraTur = Boolean(ciftGeldi && o && !o.iflas && o.ormanTur === 0 && !o.ucakHazir);

    if (ekstraTur) {
      yerYaz(`${o.ad} çift attı! Ekstra tur!`);
      if (!(await bekle(650))) return;
      if (no !== oturumNo) return;
      kilitli = false;
      turBaslat();
      return;
    }

    if (!(await bekle(650))) return;
    if (no !== oturumNo) return;
    motor.siradakiOyuncu();
    kilitli = false;
    turBaslat();
  }

  // ---------- Havalimanı Uçuşu ----------

  async function havalimaniUcusYap(oyuncuId, hedefKare) {
    const no = oturumNo;
    const o = motor.oyuncuGetir(oyuncuId);
    if (!o || o.iflas) return;

    kilitli = true;
    secimModu = null;
    ui.secimSeridiKapat();
    varisKapat?.();
    tumu?.();

    const sonuc = motor.ucaklaUc(oyuncuId, hedefKare);
    hudYenile();
    ses?.ucus?.();
    yerYaz(`${o.ad} uçuyor → ${kareAd(sonuc.yeniKonum)}`);
    ui.gunlukEkle(`${o.ad} · Uçuş → ${kareAd(sonuc.yeniKonum)}`, OY[oyuncuId].c);

    if (!(await ucusYurut(oyuncuId, sonuc.yeniKonum))) return;
    if (no !== oturumNo) return;

    if (sonuc.baslangicOdulu > 0) {
      ui.paraUcur(oyuncuId, sonuc.baslangicOdulu);
      ses?.para?.(true);
      hudYenile();
    }

    await kareInisCoz(oyuncuId, sonuc.yeniKonum, { ciftGeldi: false, zincirDerinlik: 0 });
  }

  // ---------- Kare İniş Çözümleme ----------

  async function kareInisCoz(oyuncuId, kareId, { ciftGeldi = false, zincirDerinlik = 0 } = {}) {
    const kartSecildi = () => {
      ses?.kartSec?.();
      adimYak?.(kareId, OY[oyuncuId].c);
    };
    const no = oturumNo;
    const o = motor.oyuncuGetir(oyuncuId);
    if (!o || o.iflas) {
      await turuBitir(oyuncuId, false);
      return;
    }

    const analiz = motor.kareInisAnaliz(oyuncuId, kareId);
    let ekstraHak = ciftGeldi;

    hudYenile();

    if (analiz.aksiyon === 'baslangic') {
      yerYaz(`${o.ad} Başlangıç'a indi! +${paraBicimle(BASLANGIC_INIS_ODULU)}`);
      if (!(await bekle(650))) return;
    }

    else if (analiz.aksiyon === 'orman') {
      motor.ormanaGonder(oyuncuId);
      ekstraHak = false;
      ses?.orman?.();
      hudYenile();
      yerYaz(`${o.ad} Ormanlık Alan'a düştü! (3 tur)`);
      ui.gunlukEkle(`${o.ad} · Ormanlık Alan'a düştü`, '#5b9454');
      if (!(await bekle(750))) return;
    }

    else if (analiz.aksiyon === 'vergi') {
      const v = motor.vergiOde(oyuncuId);
      ui.paraUcur(oyuncuId, -v.tutar);
      ses?.para?.(false);
      binaSenkronize();
      hudYenile();
      yerYaz(`${o.ad} ${paraBicimle(v.tutar)} vergi ödedi.`);
      if (!(await bekle(750))) return;
    }

    else if (analiz.aksiyon === 'havalimani') {
      motor.ucakHazirla(oyuncuId);
      hudYenile();
      yerYaz(`${o.ad} Havalimanı'nda! Gelecek tur istediğin yere uçabilirsin!`);
      if (!(await bekle(750))) return;
    }

    else if (analiz.aksiyon === 'festival') {
      if (analiz.uygunMulkler.length === 0) {
        yerYaz(`${o.ad} Çay Festivali'nde (henüz mülkü yok).`);
        if (!(await bekle(650))) return;
      } else if (!o.bot) {
        yerYaz('Çay Festivali · Kira katlamak için kendi mülküne tıkla');
        const secilenKare = await new Promise((resolve) => {
          secimModu = { tip: 'festival', oyuncuId, coz: resolve };
          ui.secimSeridiGoster('ÇAY FESTİVALİ · Kira katlamak için kendi mülküne tıkla', () => {
            if (secimModu?.tip === 'festival') {
              const coz = secimModu.coz;
              secimModu = null;
              coz(null);
            }
          });
        });
        if (no !== oturumNo) return;
        ui.secimSeridiKapat();

        if (secilenKare !== null && secilenKare !== undefined) {
          const f = motor.festivalKur(secilenKare, oyuncuId);
          if (f.basarili) {
            bina.festivalAyarla(f.kare, f.carpan);
            kirTetikle?.(4);
            yerYaz(`Çay Festivali: ${kareAd(f.kare)} ×${f.carpan} kira!`);
            ui.gunlukEkle(`${o.ad} · Çay Festivali: ${kareAd(f.kare)} ×${f.carpan}`, '#d19b54');
            if (!(await bekle(650))) return;
          }
        }
      } else {
        if (!(await bekle(550))) return;
        const karar = motor.botKararVer({ tip: 'festival', oyuncuId });
        if (karar.kareId !== null && karar.kareId !== undefined) {
          const f = motor.festivalKur(karar.kareId, oyuncuId);
          if (f.basarili) {
            bina.festivalAyarla(f.kare, f.carpan);
            kirTetikle?.(4);
            yerYaz(`${o.ad} festivali ${kareAd(f.kare)} karesine kurdu (×${f.carpan})!`);
            ui.gunlukEkle(`${o.ad} · Çay Festivali: ${kareAd(f.kare)} ×${f.carpan}`, '#d19b54');
            if (!(await bekle(650))) return;
          }
        }
      }
    }

    else if (analiz.aksiyon === 'sans') {
      const kart = motor.sansCek(oyuncuId);
      const pozitif =
        kart.tur !== 'orman' &&
        kart.tur !== 'bakim' &&
        !(kart.tur === 'para' && kart.tutar < 0) &&
        !(kart.tur === 'adim' && kart.adim < 0);

      yerYaz(`${o.ad} Şans kartı çekti: ${kart.baslik}`);
      ses?.sans?.();
      await ui.sansKartiGoster({
        baslik: kart.baslik,
        metin: kart.metin,
        renk: OY[oyuncuId].c,
        pozitif,
      });
      if (no !== oturumNo) return;

      const sonuc = motor.sansUygula(oyuncuId, kart);

      if (kart.tur === 'para' && kart.tutar) {
        ui.paraUcur(oyuncuId, kart.tutar);
        ses?.para?.(kart.tutar > 0);
        ui.gunlukEkle(
          `${o.ad} · Şans: ${kart.baslik} (${kart.tutar > 0 ? '+' : ''}${paraBicimle(kart.tutar)})`,
          kart.tutar > 0 ? OY[oyuncuId].c : '#e8604b'
        );
      } else if (kart.tur === 'herkesten_al') {
        sonuc.odemeler?.forEach((od) => {
          if (od.tutar > 0) ui.paraUcur(od.oyuncuId, -od.tutar);
        });
        if (sonuc.toplamAlinan > 0) {
          ui.paraUcur(oyuncuId, sonuc.toplamAlinan);
          ses?.para?.(true);
        }
        ui.gunlukEkle(`${o.ad} · Şans: ${kart.baslik} (+${paraBicimle(sonuc.toplamAlinan || 0)})`, OY[oyuncuId].c);
      } else if (kart.tur === 'bakim' && sonuc.toplamBorc > 0) {
        ui.paraUcur(oyuncuId, -sonuc.toplamBorc);
        ses?.para?.(false);
        ui.gunlukEkle(`${o.ad} · Şans: ${kart.baslik} (-${paraBicimle(sonuc.toplamBorc)})`, '#e8604b');
      } else {
        ui.gunlukEkle(`${o.ad} · Şans: ${kart.baslik}`, pozitif ? OY[oyuncuId].c : '#e8604b');
      }

      binaSenkronize();
      hudYenile();
      if (zaferKontrolEt()) return;

      if (kart.tur === 'orman') {
        ekstraHak = false;
        ses?.orman?.();
        if (!(await ucusYurut(oyuncuId, ORMAN_KARE))) return;
        if (no !== oturumNo) return;
      } else if (kart.tur === 'git' && sonuc.hareketSonuc) {
        const hedef = sonuc.hareketSonuc.yeniKonum;
        ses?.ucus?.();
        if (!(await ucusYurut(oyuncuId, hedef))) return;
        if (no !== oturumNo) return;
        if (sonuc.hareketSonuc.baslangicOdulu > 0) {
          ui.paraUcur(oyuncuId, sonuc.hareketSonuc.baslangicOdulu);
          ses?.para?.(true);
          hudYenile();
        }
        if (zincirDerinlik < 2 && hedef !== kareId) {
          await kareInisCoz(oyuncuId, hedef, {
            ciftGeldi: ekstraHak,
            zincirDerinlik: zincirDerinlik + 1,
          });
          return;
        }
      } else if (kart.tur === 'adim' && sonuc.hareketSonuc) {
        if (!(await adimYurut(oyuncuId, kart.adim, { baslangicBekle: 0, geriSay: false }))) return;
        if (no !== oturumNo) return;
        if (sonuc.hareketSonuc.baslangicIndi && sonuc.hareketSonuc.baslangicOdulu > 0) {
          ui.paraUcur(oyuncuId, sonuc.hareketSonuc.baslangicOdulu);
          ses?.para?.(true);
          pufOynat(P[oyuncuId]?.pos, 1.5);
          hudYenile();
        }
        if (zincirDerinlik < 2) {
          await kareInisCoz(oyuncuId, sonuc.hareketSonuc.yeniKonum, {
            ciftGeldi: ekstraHak,
            zincirDerinlik: zincirDerinlik + 1,
          });
          return;
        }
      } else {
        if (!(await bekle(550))) return;
      }
    }

    else if (analiz.aksiyon === 'satin_al') {
      const k = analiz.kare;
      const secenekler = analiz.secenekler;

      if (!o.bot) {
        const tekel = tekelDurumu(oyuncuId, kareId);
        let secim = null;
        if (k.tur === 'mulk') {
          const binaSecenek = binaSecenekleriHazirla(oyuncuId, kareId, secenekler);
          secim = await ui.binaAksiyonGoster({
            baslik: kareAd(kareId),
            altBaslik: 'MÜLK · SAHİPSİZ',
            renk: k.renk || OY[oyuncuId].c,
            nakit: o.para,
            tekelNot: tekel.tamamlayacak ? '★ RENK TEKELİ (×1.5 KİRA)' : '',
            ekranNokta: () => kareEkranNokta?.(kareId),
            kartSecildi,
            oyuncuId,
            ode: (tutar, say, teslim) => bina.ode(kareId, tutar, ses, say, teslim),
            secenekler: binaSecenek,
            baslangicSecili: 0,
          });
        } else {
          const butonlar = secenekler.map((s) => {
            const kira = tahminiKira(oyuncuId, kareId, s.hedefSeviye);
            return {
              metin: `${s.ad} · ${paraBicimle(s.maliyet)} (Kira ${kira})`,
              deger: s.hedefSeviye,
              sinif: s.hedefSeviye === 0 ? 'btn-ana' : 'btn-ikincil',
              pasif: !s.karsilanabilir,
            };
          });
          butonlar.push({ metin: 'Pas', deger: null, sinif: 'btn-ikincil' });

          const bilgiler = [
            ['Taban Fiyat', paraBicimle(analiz.fiyat)],
            ['Nakit', paraBicimle(o.para), 'vurgu'],
          ];

          secim = await ui.aksiyonGoster({
            baslik: kareAd(kareId),
            altBaslik: 'GEZİ NOKTASI · SAHİPSİZ',
            renk: k.renk || OY[oyuncuId].c,
            aciklama: 'Gezi noktalarını toplayarak kirayı katla; 4 geziyle Turizm Kralı ol!',
            bilgiler,
            butonlar,
          });
        }
        if (no !== oturumNo) return;

        if (secim !== null && secim !== undefined) {
          const res = motor.satinAl(oyuncuId, kareId, secim);
          if (res.basarili) {
            bina.kur(kareId, oyuncuId, res.seviye, true, false);
            ui.paraUcur(oyuncuId, -res.maliyet);
            ses?.insaat?.(res.seviye);
            binaSenkronize();
            hudYenile();
            const etiket = k.tur === 'gezi' ? 'Gezi' : SEVIYE_ADLARI[res.seviye];
            yerYaz(`${o.ad} ${kareAd(kareId)} aldı (${etiket})!`);
            ui.gunlukEkle(`${o.ad} · ${kareAd(kareId)} aldı (${etiket})`, OY[oyuncuId].c);
          }
        }
      } else {
        if (!(await bekle(500))) return;
        const karar = motor.botKararVer({ tip: 'satin_al', oyuncuId, kareId });
        if (karar.al) {
          const res = motor.satinAl(oyuncuId, kareId, karar.hedefSeviye ?? 0);
          if (res.basarili) {
            bina.kur(kareId, oyuncuId, res.seviye, true, false);
            ui.paraUcur(oyuncuId, -res.maliyet);
            ses?.insaat?.(res.seviye);
            binaSenkronize();
            hudYenile();
            const etiket = k.tur === 'gezi' ? 'Gezi' : SEVIYE_ADLARI[res.seviye];
            yerYaz(`${o.ad} ${kareAd(kareId)} aldı (${etiket})!`);
            ui.gunlukEkle(`${o.ad} · ${kareAd(kareId)} aldı (${etiket})`, OY[oyuncuId].c);
            if (!(await bekle(550))) return;
          }
        }
      }
    }

    else if (analiz.aksiyon === 'yukselt') {
      const k = analiz.kare;
      const secenekler = analiz.secenekler;

      if (secenekler.length > 0) {
        if (!o.bot) {
          const tekel = tekelDurumu(oyuncuId, kareId);
          const binaSecenek = binaSecenekleriHazirla(oyuncuId, kareId, secenekler);
          const ilkUygun = binaSecenek.find((s) => !s.pasif)?.seviye ?? binaSecenek[0]?.seviye;
          const secim = await ui.binaAksiyonGoster({
            baslik: kareAd(kareId),
            altBaslik: `KENDİ MÜLKÜN · ${SEVIYE_ADLARI[analiz.mevcutSeviye]}`,
            renk: k.renk || OY[oyuncuId].c,
            nakit: o.para,
            tekelNot: tekel.sahip ? '★ RENK TEKELİ AKTİF (×1.5 KİRA)' : '',
            ekranNokta: () => kareEkranNokta?.(kareId),
            kartSecildi,
            oyuncuId,
            ode: (tutar, say, teslim) => bina.ode(kareId, tutar, ses, say, teslim),
            secenekler: binaSecenek,
            baslangicSecili: ilkUygun,
          });
          if (no !== oturumNo) return;

          if (secim !== null && secim !== undefined) {
            const res = motor.yukselt(oyuncuId, kareId, secim);
            if (res.basarili) {
              bina.kur(kareId, oyuncuId, res.yeniSeviye, true, true);
              ui.paraUcur(oyuncuId, -res.maliyet);
              ses?.insaat?.(res.yeniSeviye);
              kirTetikle?.(4);
              hudYenile();
              yerYaz(`${o.ad} ${kareAd(kareId)} → ${SEVIYE_ADLARI[res.yeniSeviye]} yükseltti!`);
              ui.gunlukEkle(`${o.ad} · ${kareAd(kareId)} → ${SEVIYE_ADLARI[res.yeniSeviye]}!`, OY[oyuncuId].c);
            }
          }
        } else {
          if (!(await bekle(500))) return;
          const karar = motor.botKararVer({ tip: 'yukselt', oyuncuId, kareId });
          if (karar.yukselt) {
            const res = motor.yukselt(oyuncuId, kareId, karar.hedefSeviye);
            if (res.basarili) {
              bina.kur(kareId, oyuncuId, res.yeniSeviye, true, true);
              ui.paraUcur(oyuncuId, -res.maliyet);
              ses?.insaat?.(res.yeniSeviye);
              kirTetikle?.(4);
              hudYenile();
              yerYaz(`${o.ad} ${kareAd(kareId)} → ${SEVIYE_ADLARI[res.yeniSeviye]} yükseltti!`);
              ui.gunlukEkle(`${o.ad} · ${kareAd(kareId)} → ${SEVIYE_ADLARI[res.yeniSeviye]}!`, OY[oyuncuId].c);
              if (!(await bekle(550))) return;
            }
          }
        }
      }
    }

    else if (analiz.aksiyon === 'kira') {
      const kiraSonuc = motor.kiraOde(oyuncuId, kareId);
      const sahipAd = OY[kiraSonuc.sahip]?.ad ?? '';

      if (kiraSonuc.gercekOdenen > 0) {
        ui.paraUcur(oyuncuId, -kiraSonuc.gercekOdenen);
        ui.paraUcur(kiraSonuc.sahip, kiraSonuc.gercekOdenen);
        ses?.para?.(kiraSonuc.sahip === 0);
      }

      binaSenkronize();
      hudYenile();
      yerYaz(
        o.iflas
          ? `${o.ad} kirayı ödeyemeyip iflas etti!`
          : `${o.ad}, ${sahipAd}'e ${paraBicimle(kiraSonuc.gercekOdenen)} kira ödedi!`
      );
      ui.gunlukEkle(
        o.iflas
          ? `${o.ad} iflas etti! (${sahipAd})`
          : `${o.ad} → ${sahipAd} ${paraBicimle(kiraSonuc.gercekOdenen)} kira`,
        o.iflas ? '#e8604b' : (OY[kiraSonuc.sahip]?.c ?? OY[oyuncuId].c)
      );

      if (!(await bekle(650))) return;

      // İflas etmediyse ve devralma hakkı varsa (Otel hariç mulk)
      if (!o.iflas && !motor.kazananKontrol() && motor.satinAlinabilirMi(oyuncuId, kareId)) {
        const bedel = motor.satinAlmaBedeli(kareId);
        const k = analiz.kare;

        if (!o.bot) {
          const tekel = tekelDurumu(oyuncuId, kareId);
          const bilgiler = [
            ['Seviye', SEVIYE_ADLARI[analiz.seviye]],
            ['Devralma Bedeli', paraBicimle(bedel), 'vurgu'],
          ];
          if (tekel.tamamlayacak) {
            bilgiler.push(['★ RENK TEKELİ (×1.5 KİRA)', 'Tamamlanıyor', 'arti']);
          }
          bilgiler.push(['Nakit', paraBicimle(o.para)]);

          const secim = await ui.aksiyonGoster({
            baslik: kareAd(kareId),
            altBaslik: `DEVRALMA · ${sahipAd}`,
            renk: k.renk || OY[oyuncuId].c,
            aciklama: `${sahipAd}'in bu mülkünü devralmak ister misin?`,
            bilgiler,
            butonlar: [
              { metin: `Devral · ${paraBicimle(bedel)}`, deger: true, sinif: 'btn-ana' },
              { metin: 'Pas', deger: false, sinif: 'btn-ikincil' },
            ],
          });
          if (no !== oturumNo) return;

          if (secim === true) {
            const dRes = motor.devral(oyuncuId, kareId);
            if (dRes.basarili) {
              bina.kur(kareId, oyuncuId, dRes.seviye, true, true);
              ui.paraUcur(oyuncuId, -dRes.bedel);
              ui.paraUcur(dRes.eskiSahip, dRes.bedel);
              ses?.insaat?.(dRes.seviye);
              binaSenkronize();
              hudYenile();
              yerYaz(`${o.ad}, ${kareAd(kareId)} mülkünü devraldı!`);
              ui.gunlukEkle(`${o.ad} · ${kareAd(kareId)} devraldı!`, OY[oyuncuId].c);
            }
          }
        } else {
          if (!(await bekle(500))) return;
          const karar = motor.botKararVer({ tip: 'devral', oyuncuId, kareId });
          if (karar.devral) {
            const dRes = motor.devral(oyuncuId, kareId);
            if (dRes.basarili) {
              bina.kur(kareId, oyuncuId, dRes.seviye, true, true);
              ui.paraUcur(oyuncuId, -dRes.bedel);
              ui.paraUcur(dRes.eskiSahip, dRes.bedel);
              ses?.insaat?.(dRes.seviye);
              binaSenkronize();
              hudYenile();
              yerYaz(`${o.ad}, ${kareAd(kareId)} mülkünü devraldı!`);
              ui.gunlukEkle(`${o.ad} · ${kareAd(kareId)} devraldı!`, OY[oyuncuId].c);
              if (!(await bekle(550))) return;
            }
          }
        }
      }
    }

    await turuBitir(oyuncuId, ekstraHak);
  }

  // ---------- Zar Atışı & Sonucu ----------

  function zarAtBaslat(ormanModu = false, guc = 0) {
    if (oyunBitti || at || yur || ucus) return;
    const oyuncuId = motor.aktifOyuncu;
    const o = motor.oyuncuGetir(oyuncuId);
    if (!o || o.iflas) return;

    kilitli = true;
    varisKapat?.();
    tumu?.();
    zarButonAyarla(false, 'Atılıyor...');

    const { d1, d2, toplam, cift } = motor.zarAt();
    at = { n: [d1, d2], toplam, cift, ormanModu, oyuncuId };
    zarFx.baslat(at.n, OY[oyuncuId].c, null, guc);
    zarTablo.kapat();
  }

  async function zarSonucunuIsle(aktifAt) {
    const no = oturumNo;
    const { n: [d1, d2], toplam, cift, ormanModu, oyuncuId } = aktifAt;
    const o = motor.oyuncuGetir(oyuncuId);

    zarTablo.goster(d1, d2, OY[oyuncuId].c);

    // 1) Ormanlık Alan çıkış zarı
    if (ormanModu) {
      const res = motor.ormanZarDene(oyuncuId, { d1, d2 });
      binaSenkronize();
      hudYenile();

      if (!res.cikti) {
        yerYaz(`${o.ad} çift atamadı (${d1}+${d2}) · ${res.kalanTur} tur kaldı`);
        if (!(await bekle(1050))) return;
        zarTablo.kapat();
        await turuBitir(oyuncuId, false);
        return;
      }

      if (res.sebep === 'zorunlu_odeme') {
        ui.paraUcur(oyuncuId, -res.odeme);
        ses?.para?.(false);
        hudYenile();
        if (o.iflas) {
          yerYaz(`${o.ad} çıkış ücretini ödeyemeyip iflas etti!`);
          if (!(await bekle(900))) return;
          zarTablo.kapat();
          await turuBitir(oyuncuId, false);
          return;
        }
        yerYaz(`${o.ad} son turda ${paraBicimle(res.odeme)} ödeyip çıktı!`);
        ui.gunlukEkle(`${o.ad} · Ormandan çıktı (${paraBicimle(res.odeme)})`, '#5b9454');
      } else {
        yerYaz(`${o.ad} çift zar (${d1}+${d2}) ile ormandan çıktı!`);
        ui.gunlukEkle(`${o.ad} · Çift zarla ormandan çıktı!`, '#5b9454');
      }

      if (!(await adimYurut(oyuncuId, toplam, { baslangicBekle: 1.05, geriSay: true }))) return;
      if (no !== oturumNo) return;

      const hareket = motor.hareketEt(oyuncuId, toplam);
      if (hareket.baslangicIndi) {
        ui.paraUcur(oyuncuId, BASLANGIC_INIS_ODULU);
        ses?.para?.(true);
        pufOynat(P[oyuncuId]?.pos, 1.5);
      }
      hudYenile();
      await kareInisCoz(oyuncuId, hareket.yeniKonum, { ciftGeldi: false, zincirDerinlik: 0 });
      return;
    }

    // 2) Normal tur zarı: 3 kez üst üste çift kontrolü
    if (cift) {
      o.ciftSayac = (o.ciftSayac || 0) + 1;
    } else {
      o.ciftSayac = 0;
    }

    if (o.ciftSayac >= 3) {
      motor.ormanaGonder(oyuncuId);
      ses?.orman?.();
      hudYenile();
      yerYaz(`${o.ad} 3 kez çift attı! Ormanlık Alan'a gönderildi!`);
      ui.gunlukEkle(`${o.ad} · 3× çift → Ormanlık Alan`, '#5b9454');
      if (!(await bekle(950))) return;
      zarTablo.kapat();
      if (!(await ucusYurut(oyuncuId, ORMAN_KARE))) return;
      if (no !== oturumNo) return;
      await turuBitir(oyuncuId, false);
      return;
    }

    // 3) Normal adım adım yürüyüş
    if (!(await adimYurut(oyuncuId, toplam, { baslangicBekle: 1.15, geriSay: true }))) return;
    if (no !== oturumNo) return;

    const hareket = motor.hareketEt(oyuncuId, toplam);
    if (hareket.baslangicIndi) {
      ui.paraUcur(oyuncuId, BASLANGIC_INIS_ODULU);
      ses?.para?.(true);
      pufOynat(P[oyuncuId]?.pos, 1.5);
    }
    hudYenile();
    await kareInisCoz(oyuncuId, hareket.yeniKonum, { ciftGeldi: cift, zincirDerinlik: 0 });
  }

  // ---------- Tur Başlangıcı (Pre-Roll Kontrolü) ----------

  async function turBaslat() {
    const no = oturumNo;
    if (oyunBitti) return;
    if (zaferKontrolEt()) return;

    const sira = motor.aktifOyuncu;
    const o = motor.oyuncuGetir(sira);
    if (!o || o.iflas) {
      motor.siradakiOyuncu();
      turBaslat();
      return;
    }

    kilitli = false;
    hudYenile();
    yerYaz(`${o.ad}: ${kareAd(o.konum)}`);
    odakla?.(o.konum);

    // A) Havalimanı uçuşu hazır!
    if (o.ucakHazir) {
      zarButonAyarla(false, 'Uçuş');
      if (!o.bot) {
        yerYaz('HAVALİMANI · Uçmak istediğin kareye tıkla');
        secimModu = { tip: 'havalimani', oyuncuId: sira, coz: null };
        ui.secimSeridiGoster('HAVALİMANI · Uçmak istediğin kareye tıkla', () => {
          if (secimModu?.tip !== 'havalimani') return;
          secimModu = null;
          o.ucakHazir = false;
          hudYenile();
          yerYaz(`${o.ad}: ${kareAd(o.konum)}`);
          zarButonAyarla(true, 'Zar at');
        });
      } else {
        kilitli = true;
        if (!(await bekle(600))) return;
        if (no !== oturumNo) return;
        const karar = motor.botKararVer({ tip: 'havalimani', oyuncuId: sira });
        const hedef = karar.hedefKare ?? BASLANGIC_KARE;
        await havalimaniUcusYap(sira, hedef);
      }
      return;
    }

    // B) Ormanlık Alan'da mahsur!
    if (o.ormanTur > 0) {
      kilitli = true;
      zarButonAyarla(false, 'Ormanda');

      let secim = 'zar';
      if (!o.bot) {
        const butonlar = [
          { metin: 'Çift Zar Dene', deger: 'zar', sinif: 'btn-ana' },
          {
            metin: `${paraBicimle(ORMAN_UCRET)} Öde`,
            deger: 'ode',
            sinif: 'btn-ikincil',
            pasif: o.para < ORMAN_UCRET,
          },
        ];
        if (o.mazeretKart > 0) {
          butonlar.push({ metin: 'Kartla Çık', deger: 'kart', sinif: 'btn-ana' });
        }

        const bilgiler = [
          ['Kalan Tur', `${o.ormanTur}`],
          ['Çıkış Ücreti', paraBicimle(ORMAN_UCRET)],
          ['Nakit', paraBicimle(o.para)],
        ];
        if (o.mazeretKart > 0) {
          bilgiler.push(['Mazeret Kartı', `${o.mazeretKart} adet`, 'vurgu']);
        }

        secim = (await ui.aksiyonGoster({
          baslik: 'Ormanlık Alan',
          altBaslik: `${o.ad} · ${o.ormanTur} TUR KALDI`,
          renk: '#4f8a3a',
          aciklama: 'Çift zar atarak, 100 BİN ödeyerek veya Mazeret Kartı kullanarak çıkabilirsin.',
          bilgiler,
          butonlar,
        })) || 'zar';
        if (no !== oturumNo) return;
      } else {
        if (!(await bekle(550))) return;
        if (no !== oturumNo) return;
        secim = motor.botKararVer({ tip: 'orman', oyuncuId: sira }).aksiyon || 'zar';
      }

      if (secim === 'kart') {
        const res = motor.ormandanKartlaCik(sira);
        if (res.basarili) {
          hudYenile();
          yerYaz(`${o.ad} Mazeret Kartı ile ormandan çıktı!`);
          ui.gunlukEkle(`${o.ad} · Mazeret Kartı ile ormandan çıktı`, '#5b9454');
          if (!o.bot) {
            kilitli = false;
            zarButonAyarla(true, 'Zar at');
          } else {
            if (!(await bekle(550))) return;
            zarAtBaslat(false);
          }
          return;
        }
      }

      if (secim === 'ode') {
        const res = motor.ormandanCikOde(sira);
        if (res.basarili) {
          ui.paraUcur(sira, -res.odeme);
          ses?.para?.(false);
          hudYenile();
          yerYaz(`${o.ad} ${paraBicimle(res.odeme)} ödeyerek ormandan çıktı!`);
          ui.gunlukEkle(`${o.ad} · Ormandan çıktı (${paraBicimle(res.odeme)})`, '#5b9454');
          if (!o.bot) {
            kilitli = false;
            zarButonAyarla(true, 'Zar at');
          } else {
            if (!(await bekle(550))) return;
            zarAtBaslat(false);
          }
          return;
        }
      }

      // Çift zar denemesi
      zarAtBaslat(true);
      return;
    }

    // C) Normal tur
    if (!o.bot) {
      zarButonAyarla(true, 'Zar at');
    } else {
      zarButonAyarla(false, `${o.ad}...`);
      kilitli = true;
      if (!(await bekle(650))) return;
      if (no !== oturumNo) return;
      zarAtBaslat(false);
    }
  }

  // ---------- Yeni Oyun ----------

  function yeniOyun() {
    oturumNo++;
    zamanlayiciTemizle();

    oyunBitti = false;
    kilitli = false;
    at = null;
    yur = null;
    ucus = null;
    secimModu = null;

    ui.aksiyonKapat();
    ui.secimSeridiKapat();
    ui.portfoyKapat();
    ui.zaferKapat();
    zarTablo?.kapat?.();
    varisKapat?.();

    motor.sifirla();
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

    hudYenile();
    kirTetikle?.(4);
    turBaslat();
  }

  // ---------- Kullanıcı Etkileşimleri ----------

  function zarTikla(guc = 0) {
    if (oyunBitti || kilitli || at || yur || ucus || secimModu) return;
    const o = motor.oyuncuGetir(motor.aktifOyuncu);
    if (!o || o.bot || o.iflas) return;
    const btn = zarEl();
    if (btn && btn.disabled) return;
    zarAtBaslat(false, guc);
  }

  function kareSecilebilirMi(idx) {
    if (!secimModu || idx < 0 || idx >= KARE_SAYISI) return false;
    if (secimModu.tip === 'havalimani') {
      const o = motor.oyuncuGetir(secimModu.oyuncuId);
      return Boolean(o && idx !== o.konum);
    }
    if (secimModu.tip === 'festival') {
      return motor.mulkGetir(idx)?.sahip === secimModu.oyuncuId;
    }
    return false;
  }

  function kareTikla(idx) {
    if (!secimModu || idx < 0 || idx >= KARE_SAYISI) return false;

    if (secimModu.tip === 'havalimani') {
      const { oyuncuId } = secimModu;
      const o = motor.oyuncuGetir(oyuncuId);
      if (!o || idx === o.konum) return false;
      havalimaniUcusYap(oyuncuId, idx);
      return true;
    }

    if (secimModu.tip === 'festival') {
      const { oyuncuId, coz } = secimModu;
      if (motor.mulkGetir(idx)?.sahip !== oyuncuId) return false;
      secimModu = null;
      coz?.(idx);
      return true;
    }

    return false;
  }

  // ---------- Kare Döngüsü Güncelleme ----------

  function guncelle(dt, zf) {
    // 1) Zar atışı bitti mi?
    if (at && zf?.bitti) {
      const aktifAt = at;
      at = null;
      zarSonucunuIsle(aktifAt);
      return true;
    }

    // 2) Adım adım yürüyüş
    if (yur) {
      const p = P[yur.oyuncuId];
      const dtHiz = dt * hizCarpan;
      if (yur.bek > 0) {
        yur.bek -= dtHiz;
        if (yur.bek <= 0) {
          if (yur.geriSay) zarTablo?.geriSay?.(yur.kalan);
          adimHazirla(yur);
        }
      } else {
        yur.t += dtHiz * yur.s;
        const u = Math.min(1, yur.t);
        const e = u * u * (3 - 2 * u);
        p.pos.lerpVectors(yur.a, yur.b, e);
        p.pos.y = yur.a.y + (yur.b.y - yur.a.y) * e + Math.sin(u * PI) * 0.12;

        if (yur.t >= 1) {
          p.pos.copy(yur.b);
          ses?.adim?.();
          yerYaz(`${OY[yur.oyuncuId].ad}: ${kareAd(p.at)}`);

          // İleri yürürken Başlangıç karesinden geçiş (üzerinde durmadan geçiyorsa)
          if (yur.yon > 0 && p.at === BASLANGIC_KARE && yur.kalan > 1 && !yur.gecisEfekt) {
            yur.gecisEfekt = true;
            ui.paraUcur(yur.oyuncuId, GECIS_ODULU);
            ses?.para?.(true);
            pufOynat(p.pos, 1.5);
          }

          yur.kalan -= 1;
          if (yur.kalan > 0) {
            if (yur.geriSay) zarTablo?.geriSay?.(yur.kalan);
            adimYak?.(p.at, OY[yur.oyuncuId].c);
            adimHazirla(yur);
          } else {
            if (yur.geriSay) zarTablo?.kapat?.();
            kareHizala(p.at);
            varisYak?.(p.at, OY[yur.oyuncuId].c);
            const cb = yur.onBitti;
            yur = null;
            cb?.();
          }
        }
      }
      kirTetikle?.(2);
      return true;
    }

    // 3) Parabolik uçuş / ışınlanma
    if (ucus) {
      const p = P[ucus.oyuncuId];
      ucus.t += (dt * hizCarpan) / ucus.sure;
      const u = Math.min(1, ucus.t);
      const e = u * u * (3 - 2 * u);
      p.pos.lerpVectors(ucus.a, ucus.b, e);
      p.pos.y = ucus.a.y + (ucus.b.y - ucus.a.y) * e + Math.sin(u * PI) * ucus.zirve;

      if (u >= 1) {
        p.pos.copy(ucus.b);
        const cb = ucus.onBitti;
        ucus = null;
        cb?.();
      }
      kirTetikle?.(2);
      return true;
    }

    return false;
  }

  return {
    motor,
    ui,
    uiModuAyarla: ui.uiModuAyarla,
    yeniOyun,
    hizDegistir,
    zarTikla,
    kareTikla,
    kareSecilebilirMi,
    guncelle,
    get hizCarpan() {
      return hizCarpan;
    },
    get mesgul() {
      return Boolean(at || yur || ucus || kilitli);
    },
    get secimModu() {
      return secimModu;
    },
  };
}
