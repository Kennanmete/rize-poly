// Olay oynatıcı: sürücüden gelen olayları animasyon, ses ve yazıyla ekrana döker.
// 'motor' yalnız aynadır: oynatırken olaylara göre yamalanır, sonunda durumYukle ile eşitlenir.

import { ADIM_SURE, piyonKaresi } from './piyonYon.js';
import { BASLANGIC_KARE, BASLANGIC_INIS_ODULU, ORMAN_KARE, FESTIVAL_KARE, HAVALIMANI_KARE, SANS_KARTLARI, SEVIYE_ADLARI, paraBicimle } from './oyunMotoru.js';
import { kare, yapiNokta } from './tahtaVeri.js';
import { sansCarkGoster, sansCarkKapat } from './sansCarkUi.js';

const PI = Math.PI;

export function oynaticiKur({
  motor,
  ui,
  OY,
  KARELER,
  P,
  bina,
  zarFx,
  zarTablo,
  varisYak,
  varisKapat,
  adimYak,
  kareEtiketGuncelle = null,
  kareHizala,
  piyonNokta,
  kareEkranNokta = null,
  tumu,
  odakla,
  kirTetikle,
  ses,
  havaiFisek = null,
  ozelEfekt = null,
  kiraZemin = null,
  benimMi,
  yerelKoltuk,
  yerYaz,
  zarButonAyarla,
  tekrar,
}) {
  const KARE_SAYISI = KARELER.length;

  let oturumNo = 0;
  let hizCarpan = 1;
  let sonCift = false; // sıradaki 'tur' aynı oyuncuya gelirse ekstra tur yazısı için
  let sonTur = null;  // null: oyunun ilk turu henüz oynatılmadı (iptal sıfırlar)

  // Aktif animasyon durumları
  let at = null;      // zar: { coz }
  let yur = null;     // adım adım piyon yürüyüşü
  let ucus = null;    // parabolik uçuş / ışınlanma
  let irkil = null;   // rakip karesine basınca piyon irkilmesi
  let aktifOdeme = null; // açık kira/satın alma banknot animasyonu iptal kolu

  function piyonIrkil(oyuncuId, buyuk = false) {
    const p = P[oyuncuId];
    if (!p?.pos) return;
    irkil = {
      p,
      bazX: p.pos.x,
      bazY: p.pos.y,
      bazZ: p.pos.z,
      t: 0,
      sure: buyuk ? 0.34 : 0.26,
      guc: buyuk ? 1.0 : 0.72,
    };
  }

  // Temizlenebilir zamanlayıcılar
  const zamanlayicilar = new Set();

  const kareAd = (i) => (KARELER[i]?.ad ?? '').replace(/\s+/g, ' ').trim();

  function zamanlayiciTemizle() {
    for (const id of zamanlayicilar) clearTimeout(id);
    zamanlayicilar.clear();
  }

  // İptal edilen oturumun sözleri hiç çözülmez: eski oynatma olduğu yerde kalır
  function bekle(ms) {
    const no = oturumNo;
    const sure = Math.max(40, Math.round(ms / hizCarpan));
    return new Promise((resolve) => {
      const id = setTimeout(() => {
        zamanlayicilar.delete(id);
        if (no === oturumNo) resolve();
      }, sure);
      zamanlayicilar.add(id);
    });
  }

  function hizDegistir() {
    hizCarpan = hizCarpan === 1 ? 2 : 1;
    return hizCarpan;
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

  // ucustanVazgecen: ekranda uçuş rozeti gizlenecek oyuncu (ayna değişmez)
  function hudYenile(ucustanVazgecen) {
    const gorunum = motor.oyuncular.map((o) => ({
      ...o,
      ucusHazir: o.ucakHazir && o.id !== ucustanVazgecen,
      mulkSayisi: motor.oyuncuMulkleri(o.id).length,
    }));
    const mulkSayilari = gorunum.map((o) => o.mulkSayisi);
    ui.hudGuncelle(gorunum, mulkSayilari, motor.aktifOyuncu);
    for (const o of gorunum) {
      const kart = document.getElementById('p' + o.id);
      if (kart) kart.style.display = o.yok ? 'none' : '';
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

    // Tamamlanan renk tekellerini, kesinti durumlarını ve kare altı canlı kira yazılarını 3D tahtaya bildir
    const tekelSet = new Set();
    const kesintiSet = new Set();
    for (const [idStr, m] of Object.entries(motor.mulkler)) {
      const kId = Number(idStr);
      const sahipli = Boolean(m && m.sahip !== null);
      if (sahipli) {
        if (motor.renkTekeliMi(m.sahip, kId)) tekelSet.add(kId);
        if ((m.kesintiTur ?? 0) > 0) kesintiSet.add(kId);
      }
      kareEtiketGuncelle?.(kId, {
        sahipli,
        kira: sahipli ? motor.kiraHesapla(kId) : 0,
        sahipRenk: sahipli ? OY[m.sahip]?.c : null,
        ozelBolge: motor.ozelBolgeMi?.(kId) ?? false,
        festivalCarpan: motor.festival.kare === kId ? motor.festival.carpan : 1,
        kesinti: sahipli && (m.kesintiTur ?? 0) > 0,
      });
    }
    bina.tekelGuncelle?.(tekelSet);
    bina.durumIsaretGuncelle?.(kesintiSet);

    // Festival işaretçisi ve maç başı 3 özel bölge (×2) 3D bayrak/flama süslemesi
    bina.ozelBolgeAyarla?.(motor.ozelBolgeler);
    if (motor.festival.kare !== null && motor.festival.kare !== undefined) {
      bina.festivalAyarla(motor.festival.kare, motor.festival.carpan);
    } else {
      bina.festivalAyarla(-1);
    }

    // İflas eden (ve oyunda olmayan) oyuncuların piyonlarını gizle
    motor.oyuncular.forEach((o, i) => {
      const p = P[i];
      if (!p) return;
      p.e.visible = !o.iflas;
      p.gs.visible = !o.iflas;
    });

    kirTetikle?.(4);
  }

  function turEtiketYenile() {
    const span = typeof document !== 'undefined' ? document.querySelector('#yer .yer-tur') : null;
    if (!span) return;
    const tur = motor.turSayisi;
    if (typeof tur === 'number' && tur > 0) {
      const maxTur = motor.maxTur ?? 25;
      const gorunen = Math.min(tur, maxTur);
      span.textContent = gorunen >= maxTur ? `Son Tur ${gorunen}/${maxTur}` : `Tur ${gorunen}/${maxTur}`;
    }
  }

  function tazele() {
    binaSenkronize();
    hudYenile();
    turEtiketYenile();
  }

  function hedefNoktaBul(oyuncuId, kareId) {
    const p = P[oyuncuId];
    const digerleri = P.filter(
      (o) => o !== p && o.at === kareId && !motor.oyuncuGetir(o.no)?.iflas
    );
    return piyonNokta(kareId, oyuncuId, digerleri.length, digerleri.length + 1);
  }

  // Move the whole pawn one tile at a time.
  function adimHazirla(y) {
    const p = P[y.oyuncuId];
    y.from = p.at;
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

    y.sign = Math.sign((y.b.x-y.a.x)-(y.b.z-y.a.z));
    // Business Tour dengeli zıplama temposu + son 3 kare gerilimli yavaşlama!
    let adimSure;
    if (y.toplam > 3) {
      if (y.kalan > 3) adimSure = 0.24;
      else if (y.kalan === 3) adimSure = 0.32;
      else if (y.kalan === 2) adimSure = 0.40;
      else adimSure = 0.48;
    } else {
      if (y.kalan === 3) adimSure = 0.28;
      else if (y.kalan === 2) adimSure = 0.36;
      else adimSure = 0.44;
    }
    y.s = 1 / adimSure;
    p.poz = { ...piyonKaresi(0), at:y.from, sign:y.sign };
  }

  // gecisOdulu: yürürken Başlangıç'tan geçince uçurulacak para (0 ise yok)
  function adimYurut(oyuncuId, adimSayisi, { baslangicBekle = 0, geriSay = false, gecisOdulu = 0 } = {}) {
    return new Promise((resolve) => {
      const toplam = Math.abs(Math.round(adimSayisi));
      if (toplam <= 0) {
        resolve();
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
        gecisOdulu,
        a: null,
        b: null,
        t: 0,
        s: 4,
        onBitti: resolve,
      };
      if (baslangicBekle <= 0) {
        if (geriSay) zarTablo?.geriSay?.(yur.kalan);
        adimHazirla(yur);
      }
    });
  }

  // Saat yönünde geçilen ara köşe karelerini bul (örn. Havalimanı 24 -> Başlangıç 0 -> Orman 8 -> Festival 16 -> Huser 23)
  function araKoseler(nereden, hedef) {
    const n = ((nereden % KARE_SAYISI) + KARE_SAYISI) % KARE_SAYISI;
    const h = ((hedef % KARE_SAYISI) + KARE_SAYISI) % KARE_SAYISI;
    const fark = (h - n + KARE_SAYISI) % KARE_SAYISI;
    if (fark <= 0) return [];
    const koseler = [];
    for (let s = 1; s < fark; s++) {
      const idx = (n + s) % KARE_SAYISI;
      if (idx === 0 || idx === 8 || idx === 16 || idx === 24) {
        const k = kare(idx);
        if (k) koseler.push({ id: idx, x: k.x, y: 0.03, z: k.z });
      }
    }
    return koseler;
  }

  // ---------- Parabolik / Köşeler Üstünden Uçuş Animasyonu ----------

  function ucusYurut(oyuncuId, hedefKare, { ucakla = false, nereden = null } = {}) {
    return new Promise((resolve) => {
      const p = P[oyuncuId];
      if (!p) {
        resolve();
        return;
      }
      const eskiAt = nereden ?? p.at;
      const basla = p.pos.clone();
      if (!ucakla) pufOynat(basla, 1.35);

      p.at = ((hedefKare % KARE_SAYISI) + KARE_SAYISI) % KARE_SAYISI;
      kareHizala(eskiAt, p);

      const bitis = hedefNoktaBul(oyuncuId, p.at).clone();
      p.baseY = bitis.y;

      const koseler = ucakla ? araKoseler(eskiAt, p.at) : [];
      const ucusSure = ucakla ? 0.88 + koseler.length * 0.28 : 0.62;

      if (ucakla) {
        ozelEfekt?.ucakUcur?.(basla, bitis, ses, { hiz: hizCarpan, araNoktalar: koseler });
      }

      // Piyon da uçakla aynı köşe rotasından süzülsün (çapraz kesip ayrılmasın!)
      const rota = [basla.clone()];
      for (const k of koseler) rota.push({ x: k.x, y: 1.55, z: k.z });
      rota.push(bitis.clone());

      ucus = {
        oyuncuId,
        a: basla,
        b: bitis,
        rota,
        t: 0,
        sure: ucusSure,
        zirve: ucakla ? 1.45 : 1.85,
        ucakla,
        onBitti: () => {
          if (!ucakla) pufOynat(p.pos, 1.4);
          kareHizala(p.at);
          varisYak?.(p.at, OY[oyuncuId].c);
          kirTetikle?.(4);
          resolve();
        },
      };
    });
  }

  // ---------- Zafer ----------

  function zaferGoster(kaz) {
    ui.secimSeridiKapat();
    ui.aksiyonKapat();
    zarButonAyarla(false, 'Oyun Bitti');

    const kazanan = motor.oyuncuGetir(kaz.id);
    const oyuncular = motor.oyuncular.filter((o) => !o.yok).map((o) => ({
      ...o,
      mulkSayisi: motor.oyuncuMulkleri(o.id).length,
    }));

    yerYaz(`🏆 ${kazanan?.ad ?? 'Kazanan'} kazandı! (${kaz.sebep})`);
    ses?.zafer?.();
    ui.zaferGoster({
      kazanan,
      sebep: kaz.sebep,
      oyuncular,
      tekrarCb: tekrar,
    });
  }

  // ---------- Olaylar ----------

  function aktifYap(oyuncuId) {
    const d = motor.durumAl();
    d.aktifOyuncu = oyuncuId;
    motor.durumYukle(d);
  }

  // Yürüyüş/uçuş bittikten sonra, inilen karenin karar ya da olay üretmeyen etkileri
  async function inis(oyuncuId, durum) {
    const o = motor.oyuncuGetir(oyuncuId);
    if (o.iflas) return;

    if (o.konum === BASLANGIC_KARE) {
      yerYaz(`${o.ad} Başlangıç'a indi! +${paraBicimle(BASLANGIC_INIS_ODULU)}`);
      await bekle(340);
    } else if (o.konum === HAVALIMANI_KARE && durum.oyuncular[oyuncuId].ucakHazir) {
      o.ucakHazir = true;
      hudYenile();
      yerYaz(`${o.ad} Havalimanı'nda! Gelecek tur istediğin yere uçabilirsin!`);
      await bekle(380);
    } else if (o.konum === FESTIVAL_KARE && motor.oyuncuMulkleri(oyuncuId).length === 0) {
      yerYaz(`${o.ad} Çay Festivali'nde (henüz mülkü yok).`);
      await bekle(340);
    }
  }

  // Başlangıç ödülü hareket olayının hemen ardından gelir; hareketle birlikte oynatılır
  const odulAl = (olaylar, i, oyuncuId) => {
    const s = olaylar[i + 1];
    return s?.tip === 'para' && s.oyuncuId === oyuncuId && (s.sebep === 'gecis' || s.sebep === 'inis') ? s : null;
  };

  function odulUygula(odul, ucur = true) {
    motor.oyuncuGetir(odul.oyuncuId).para += odul.tutar;
    if (ucur) {
      ui.paraUcur(odul.oyuncuId, odul.tutar);
      ses?.para?.(true);
    }
  }

  async function oynat(olaylar, durum) {
    const no = oturumNo;
    let zar = null;     // bu listede atılan zar
    let sans = null;    // bu listede çekilen kart
    let kiraOdeyen = null;
    let kartBekle = false; // yer değiştirmeyen şans kartından sonra kısa bekleme
    let inen = null;    // bu listede yürüyen/uçan oyuncu

    for (let i = 0; i < olaylar.length; i++) {
      if (no !== oturumNo) return;
      const e = olaylar[i];
      const o = e.oyuncuId === undefined ? null : motor.oyuncuGetir(e.oyuncuId);
      const renk = OY[e.oyuncuId]?.c;

      switch (e.tip) {
        case 'zar': {
          zar = e;
          sonCift = e.cift && !e.ormanModu;
          o.ucakHazir = false;
          varisKapat?.();
          tumu?.();
          zarButonAyarla(false, 'Atılıyor...');
          zarFx.baslat([e.d1, e.d2], renk, null, e.guc);
          zarTablo.kapat();
          await new Promise((coz) => { at = { coz }; });
          zarTablo.goster(e.d1, e.d2, renk);
          const zarToplam = e.d1 + e.d2;

          // Ormandan çıkamadı
          if (e.ormanModu && !olaylar.some((x) => (x.tip === 'cikis' || x.tip === 'iflas') && x.oyuncuId === e.oyuncuId)) {
            o.ormanTur = durum.oyuncular[e.oyuncuId].ormanTur;
            tazele();
            yerYaz(`${o.ad} aynı çift atamadı (${e.d1} + ${e.d2} = ${zarToplam}) · ${o.ormanTur} tur kaldı`);
            await bekle(1580);
            zarTablo.kapat();
          } else {
            yerYaz(`${o.ad} ${zarToplam} attı! (${e.d1} + ${e.d2}${e.cift ? ' · ÇİFT!' : ''})`);
          }
          break;
        }

        case 'yuru': {
          const p = P[e.oyuncuId];
          if (p.at !== e.nereden) {
            p.at = e.nereden;
            kareHizala(p.at);
          }
          inen = e.oyuncuId;
          const odul = odulAl(olaylar, i, e.oyuncuId);
          await adimYurut(e.oyuncuId, e.adim, {
            // Zar tablosu orijinal 0.58sn'de olusur + 1.00sn net okuma beklemesi = 1.58sn sonra yuruyus baslar
            baslangicBekle: zar ? 1.58 : 0,
            geriSay: Boolean(zar),
            gecisOdulu: odul?.sebep === 'gecis' ? odul.tutar : 0,
          });
          zar = null;
          o.konum = (e.nereden + e.adim + KARE_SAYISI) % KARE_SAYISI;
          if (odul) {
            i++;
            odulUygula(odul, odul.sebep === 'inis');
            if (odul.sebep === 'inis') pufOynat(p.pos, 1.5);
          }
          hudYenile();
          await inis(e.oyuncuId, durum);
          break;
        }

        case 'ucus': {
          inen = e.oyuncuId;
          o.ucakHazir = false;
          o.konum = e.hedef;
          if (!sans) {
            varisKapat?.();
            tumu?.();
            yerYaz(`${o.ad} uçuyor → ${kareAd(e.hedef)}`);
            ui.gunlukEkle(`${o.ad} · Uçuş → ${kareAd(e.hedef)}`, renk);
          }
          hudYenile();
          ses?.ucus?.();
          await ucusYurut(e.oyuncuId, e.hedef, { ucakla: true, nereden: e.nereden });
          const odul = odulAl(olaylar, i, e.oyuncuId);
          if (odul) {
            i++;
            odulUygula(odul);
          }
          hudYenile();
          await inis(e.oyuncuId, durum);
          break;
        }

        case 'para': {
          if (e.sebep === 'kira') {
            if (e.tutar < 0) {
              kiraOdeyen = e.oyuncuId;
              o.para += e.tutar;
              if (!bina?.kiraOde) ui.paraUcur(e.oyuncuId, e.tutar);
            } else {
              const odeyen = motor.oyuncuGetir(kiraOdeyen);
              const iflas = olaylar.some((x) => x.tip === 'iflas' && x.oyuncuId === kiraOdeyen);
              const kareIsim = kareAd(odeyen?.konum ?? 0);

              yerYaz(
                iflas
                  ? `${odeyen.ad} kirayı ödeyemeyip iflas etti!`
                  : `${odeyen.ad}, ${o.ad}'e ${paraBicimle(e.tutar)} kira ödedi!`
              );
              ui.gunlukEkle(
                iflas
                  ? `${odeyen.ad} iflas etti! (${o.ad})`
                  : `${odeyen.ad} → ${o.ad} ${paraBicimle(e.tutar)} kira`,
                iflas ? '#e8604b' : renk
              );

              if (bina?.kiraOde && e.tutar > 0) {
                const odeyenBasPara = odeyen.para + e.tutar;
                const no = oturumNo;
                const buyukKira = e.tutar >= 300;
                ui.paraAnlikYaz?.(kiraOdeyen, odeyenBasPara);

                bina.kiraVurgu?.(odeyen.konum, buyukKira);
                adimYak?.(odeyen.konum, renk);
                if (kareEkranNokta) ui.kareParaUcur?.(kareEkranNokta(odeyen.konum), e.tutar, { buyuk: buyukKira });
                const basPos = P[kiraOdeyen]?.pos ?? piyonNokta?.(odeyen.konum, kiraOdeyen, 0, 1);
                const bitPos = P[e.oyuncuId]?.pos ?? piyonNokta?.(o.konum, e.oyuncuId, 0, 1);
                await new Promise((resolve) => {
                  aktifOdeme = bina.kiraOde(
                    odeyen.konum,
                    basPos,
                    bitPos,
                    e.tutar,
                    ses,
                    (sayilan) => {
                      if (no === oturumNo) {
                        ui.paraAnlikYaz?.(kiraOdeyen, Math.max(odeyen.para, odeyenBasPara - sayilan));
                      }
                    },
                    null,
                    null,
                    () => {
                      aktifOdeme = null;
                      resolve();
                    }
                  );
                });
                if (no !== oturumNo) {
                  return;
                }
                pufOynat(bitPos, 1.3);
              }

              o.para += e.tutar;
              ses?.para?.(e.oyuncuId === yerelKoltuk());
              ui.paraUcur(kiraOdeyen, -e.tutar);
              ui.paraUcur(e.oyuncuId, e.tutar);

              // Satış/iflas olayları ardından gelebilir; hepsi işlendikten sonra beklenir
              while (olaylar[i + 1]?.tip === 'satis' || olaylar[i + 1]?.tip === 'iflas') satisUygula(olaylar[++i]);
              tazele();
              await bekle(360);
            }
            break;
          }

          o.para += e.tutar;
          ui.paraUcur(e.oyuncuId, e.tutar);

          if (e.sebep === 'vergi') {
            ses?.para?.(false);
            let vergiIflas = false;
            while (olaylar[i + 1]?.tip === 'satis' || olaylar[i + 1]?.tip === 'iflas') {
              const ev = olaylar[++i];
              if (ev.tip === 'iflas') vergiIflas = true;
              satisUygula(ev);
            }
            tazele();
            if (vergiIflas) {
              yerYaz(`${o.ad} vergiyi ödeyemeyip iflas etti!`);
              ui.gunlukEkle(`${o.ad} iflas etti! (Vergi)`, '#e8604b');
            } else {
              yerYaz(`${o.ad} ${paraBicimle(-e.tutar)} vergi ödedi.`);
            }
            await bekle(360);
          } else if (e.sebep === 'orman') {
            ses?.para?.(false);
            hudYenile();
          } else if (e.sebep === 'sans') {
            if (e.oyuncuId === sans?.oyuncuId) ses?.para?.(e.tutar > 0);
          }
          break;
        }

        case 'satis':
          satisUygula(e);
          ses?.zarCarp?.(0.85);
          tazele();
          await bekle(480);
          break;

        case 'iflas': {
          satisUygula(e);
          tazele();
          const sebep = e.sebep || (zar?.ormanModu ? 'orman' : null);
          const sahip = inen === e.oyuncuId && kiraOdeyen === null ? motor.mulkGetir(o.konum)?.sahip : null;
          if (sebep === 'vergi') {
            yerYaz(`${o.ad} vergiyi ödeyemeyip iflas etti!`);
            ui.gunlukEkle(`${o.ad} iflas etti! (Vergi)`, '#e8604b');
            await bekle(650);
          } else if (sebep === 'orman' || zar?.ormanModu) {
            yerYaz(`${o.ad} çıkış ücretini ödeyemeyip iflas etti!`);
            ui.gunlukEkle(`${o.ad} iflas etti! (Orman)`, '#e8604b');
            await bekle(900);
            zarTablo.kapat();
          } else if (sebep === 'sans') {
            yerYaz(`${o.ad} şans borcunu ödeyemeyip iflas etti!`);
            ui.gunlukEkle(`${o.ad} iflas etti! (Şans Kartı)`, '#e8604b');
            await bekle(650);
          } else if (sebep === 'kira' || (sahip !== null && sahip !== undefined && sahip !== e.oyuncuId)) {
            const sahipAd = sahip !== null && sahip !== undefined ? OY[sahip]?.ad : '';
            yerYaz(`${o.ad} kirayı ödeyemeyip iflas etti!`);
            ui.gunlukEkle(`${o.ad} iflas etti!${sahipAd ? ` (${sahipAd})` : ' (Kira)'}`, '#e8604b');
            await bekle(650);
          } else {
            yerYaz(`${o.ad} iflas etti!`);
            ui.gunlukEkle(`${o.ad} iflas etti!`, '#e8604b');
            await bekle(650);
          }
          break;
        }

        case 'yapi': {
          const { kareId, seviye, islem, bedel, eskiSahip } = e;
          const azaltilmis = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
          const basPara = o.para;
          // Banknot ödemesi ve inşaat ancak sürücü/sunucu 'yapi' onayından sonra oynar
          if (!azaltilmis && bina?.ode && bedel > 0) {
            const say = (toplam) => {
              const kalan = basPara - toplam;
              const sayac = document.querySelector('#p' + e.oyuncuId + ' .para-sayi');
              if (sayac) sayac.textContent = paraBicimle(kalan);
            };
            await new Promise((teslim) => {
              aktifOdeme = bina.ode(kareId, bedel, ses, say, () => {
                aktifOdeme = null;
                teslim();
              });
            });
            if (no !== oturumNo) return;
          }
          motor.mulkler[kareId] = { sahip: e.oyuncuId, seviye, kesintiTur: motor.mulkler[kareId]?.kesintiTur ?? 0 };
          o.para = basPara - bedel;
          bina.kur(kareId, e.oyuncuId, seviye, true, islem !== 'al');
          if (bedel > 0) ui.paraUcur(e.oyuncuId, -bedel);
          if (eskiSahip !== null) {
            motor.oyuncuGetir(eskiSahip).para += bedel;
            ui.paraUcur(eskiSahip, bedel);
          }
          ses?.insaat?.(seviye);
          tazele();
          const etiket = KARELER[kareId].tur === 'gezi' ? 'Gezi' : SEVIYE_ADLARI[seviye];
          if (islem === 'al') {
            yerYaz(`${o.ad} ${kareAd(kareId)} aldı (${etiket})!`);
            ui.gunlukEkle(`${o.ad} · ${kareAd(kareId)} aldı (${etiket})`, renk);
          } else if (islem === 'hasar') {
            yerYaz(`⚠️ Heyelan! ${o.ad}'in ${kareAd(kareId)} mülkü → ${etiket} seviyesine düştü!`);
            ui.gunlukEkle(`⚠️ Heyelan · ${kareAd(kareId)} → ${etiket}`, '#e8604b');
          } else if (islem === 'yukselt') {
            yerYaz(`${o.ad} ${kareAd(kareId)} → ${etiket} yükseltti!`);
            ui.gunlukEkle(`${o.ad} · ${kareAd(kareId)} → ${etiket}!`, renk);
          } else {
            yerYaz(`${o.ad}, ${kareAd(kareId)} mülkünü devraldı!`);
            ui.gunlukEkle(`${o.ad} · ${kareAd(kareId)} devraldı!`, renk);
          }
          break;
        }

        case 'festival':
          motor.festival.kare = e.kare;
          motor.festival.carpan = e.carpan;
          bina.festivalAyarla(e.kare, e.carpan);
          tazele();
          havaiFisek?.at?.(yapiNokta(e.kare), ses);
          kirTetikle?.(4);
          yerYaz(`Çay Festivali: ${kareAd(e.kare)} ×${e.carpan} kira!`);
          ui.gunlukEkle(`${o.ad} · Çay Festivali: ${kareAd(e.kare)} ×${e.carpan}`, '#d19b54');
          await bekle(360);
          break;

        case 'kesinti': {
          const m = motor.mulkGetir(e.kareId);
          if (m) m.kesintiTur = e.sure ?? 2;
          const pos = piyonNokta?.(e.kareId, 0, 0, 1);
          if (pos) {
            zarFx?.pikselFx?.oyna?.('yildirim', {
              x: pos.x,
              y: (pos.y ?? 0) + 0.55,
              z: pos.z,
              boyut: 1.85,
              hiz: 1.0,
            });
          }
          ses?.sans?.();
          binaSenkronize();
          yerYaz(`⚡ ${o.ad}, ${kareAd(e.kareId)} mülkünde fırtına kesintisi başlattı (${e.sure ?? 2} tur)!`);
          ui.gunlukEkle(`⚡ ${o.ad} · ${kareAd(e.kareId)} kesintide (${e.sure ?? 2} tur)`, '#5d8fa8');
          await bekle(360);
          break;
        }

        case 'takas': {
          const m1 = motor.mulkGetir(e.kendiKareId);
          const m2 = motor.mulkGetir(e.rakipKareId);
          if (m1) m1.sahip = e.eskiRakip;
          if (m2) m2.sahip = e.oyuncuId;
          ses?.sans?.();
          tazele();
          const rakipAd = OY[e.eskiRakip]?.ad ?? 'Rakip';
          yerYaz(`${o.ad} ↔ ${rakipAd}: ${kareAd(e.kendiKareId)} ⇄ ${kareAd(e.rakipKareId)}`);
          ui.gunlukEkle(`${o.ad} ↔ ${rakipAd} · ${kareAd(e.kendiKareId)} ⇄ ${kareAd(e.rakipKareId)}`, renk);
          await bekle(380);
          break;
        }

        case 'kalkanKullanildi': {
          if (o) o.kiraKalkan = false;
          const netKira = e.kira ?? 0;
          const brutKira = e.brutKira ?? (netKira * 2);
          const indirim = Math.max(0, brutKira - netKira);
          ses?.sans?.();
          hudYenile();
          yerYaz(`🛡️ ${o.ad} Kira Kalkanı kullandı (%50 indirim): ${paraBicimle(brutKira)} → ${paraBicimle(netKira)}`);
          ui.gunlukEkle(`🛡️ ${o.ad} · Kalkan -${paraBicimle(indirim)} (Net ${paraBicimle(netKira)})`, '#5ea8cc');
          await bekle(340);
          break;
        }

        case 'kalkan': {
          const aktif = e.aktif ?? durum?.oyuncular?.[e.oyuncuId]?.kiraKalkan ?? true;
          if (o) o.kiraKalkan = aktif;
          ses?.sans?.();
          hudYenile();
          if (aktif) {
            yerYaz(`🛡️ ${o.ad} Kira Kalkanı kazandı (%50 kira indirimi)!`);
            ui.gunlukEkle(`🛡️ ${o.ad} · Kira Kalkanı aktif (%50)`, '#5ea8cc');
          } else {
            yerYaz(`🛡️ ${o.ad} Kira Kalkanı ile %50 indirim kazandı!`);
            ui.gunlukEkle(`🛡️ ${o.ad} · Kira Kalkanı kullanıldı (%50)`, '#5ea8cc');
          }
          await bekle(340);
          break;
        }

        case 'sans': {
          sans = e;
          const { kart } = e;
          const pozitif =
            kart.tur !== 'orman' &&
            kart.tur !== 'bakim' &&
            kart.tur !== 'heyelan' &&
            !(kart.tur === 'para' && kart.tutar < 0) &&
            !(kart.tur === 'adim' && kart.adim < 0);

          yerYaz(`${o.ad} Şans kartı çekti: ${kart.baslik}`);
          await sansCarkGoster({
            kart,
            kartlar: SANS_KARTLARI,
            oyuncuAd: o.ad,
            oyuncuRenk: renk,
            ses,
            otoSure: benimMi(e.oyuncuId) ? 3.2 : 1.6,
          });
          if (no !== oturumNo) return;

          // Günlük satırı: tutar ardından gelen para olaylarından okunur
          const tutar = olaylar.slice(i + 1).find((x) => x.tip === 'para' && x.sebep === 'sans' && x.oyuncuId === e.oyuncuId)?.tutar ?? 0;
          if (kart.tur === 'para' && kart.tutar) {
            ui.gunlukEkle(
              `${o.ad} · Şans: ${kart.baslik} (${kart.tutar > 0 ? '+' : ''}${paraBicimle(kart.tutar)})`,
              kart.tutar > 0 ? renk : '#e8604b'
            );
          } else if (kart.tur === 'herkesten_al') {
            ui.gunlukEkle(`${o.ad} · Şans: ${kart.baslik} (+${paraBicimle(tutar)})`, renk);
          } else if (kart.tur === 'bakim' && tutar < 0) {
            ui.gunlukEkle(`${o.ad} · Şans: ${kart.baslik} (-${paraBicimle(-tutar)})`, '#e8604b');
          } else {
            ui.gunlukEkle(`${o.ad} · Şans: ${kart.baslik}`, pozitif ? renk : '#e8604b');
          }
          kartBekle = !['orman', 'git', 'adim'].includes(kart.tur);
          break;
        }

        case 'orman': {
          o.konum = ORMAN_KARE;
          o.ormanTur = 3;
          o.ucakHazir = false;
          ses?.orman?.();
          hudYenile();
          if (e.sebep === 'cift') {
            yerYaz(`${o.ad} 3 kez çift attı! Ormanlık Alan'a gönderildi!`);
            ui.gunlukEkle(`${o.ad} · 3× çift → Ormanlık Alan`, '#5b9454');
            await bekle(950);
            zarTablo.kapat();
            zar = null;
            sonCift = false;
            await ucusYurut(e.oyuncuId, ORMAN_KARE);
          } else if (e.sebep === 'kart') {
            sonCift = false;
            await ucusYurut(e.oyuncuId, ORMAN_KARE);
          } else {
            sonCift = false;
            yerYaz(`${o.ad} Ormanlık Alan'a düştü! (3 tur)`);
            ui.gunlukEkle(`${o.ad} · Ormanlık Alan'a düştü`, '#5b9454');
            await bekle(750);
          }
          break;
        }

        case 'cikis':
          o.ormanTur = 0;
          if (e.yol === 'kart') {
            o.mazeretKart -= 1;
            yerYaz(`${o.ad} Mazeret Kartı ile ormandan çıktı!`);
            ui.gunlukEkle(`${o.ad} · Mazeret Kartı ile ormandan çıktı`, '#5b9454');
          } else if (e.yol === 'cift') {
            ses?.cift?.();
            yerYaz(`🎉 ${o.ad} çift zar (${zar?.d1}-${zar?.d2}) ile ormandan çıktı!`);
            ui.gunlukEkle(`${o.ad} · Çift zarla ormandan çıktı!`, '#5b9454');
          } else {
            // 'ode' ya da son turda zorunlu ödeme: tutar az önceki para olayında
            const tutar = paraBicimle(-olaylar.slice(0, i).find((x) => x.tip === 'para' && x.sebep === 'orman').tutar);
            yerYaz(e.yol === 'ode' ? `${o.ad} ${tutar} ödeyerek ormandan çıktı!` : `${o.ad} son turda ${tutar} ödeyip çıktı!`);
            ui.gunlukEkle(`${o.ad} · Ormandan çıktı (${tutar})`, '#5b9454');
          }
          hudYenile();
          break;

        case 'tur': {
          // Oyunun ilk turunda bekleme yok; ayna önceki oyundan kalmış olabilir, önce yüklenir
          if (sonTur === null) {
            motor.durumYukle(durum);
            // Odada oynamayan karakterin piyonu karede yer tutmasın
            const yoklar = motor.oyuncular.filter((x) => x.yok);
            if (yoklar.length) {
              yoklar.forEach((x) => { P[x.id].at = -1; });
              kareHizala(BASLANGIC_KARE);
            }
          } else {
            tazele();
            if (kartBekle) await bekle(320);
            if (sonCift && e.oyuncuId === sonTur) yerYaz(`${o.ad} çift attı! Ekstra tur!`);
            await bekle(260);
            zarTablo.kapat();
          }
          sonCift = false;
          sonTur = e.oyuncuId;
          aktifYap(e.oyuncuId);
          tazele();
          const konum = motor.oyuncuGetir(e.oyuncuId).konum;
          yerYaz(`${motor.oyuncuGetir(e.oyuncuId).ad}: ${kareAd(konum)}`);
          odakla?.(konum);
          break;
        }

        case 'bitti':
          motor.durumYukle(durum);
          tazele();
          zarTablo.kapat();
          zaferGoster(e.kazanan);
          break;
      }
    }

    if (no !== oturumNo) return;
    motor.durumYukle(durum);
    tazele();
  }

  // Otomatik satış ve iflasın aynadaki karşılığı (3D bina yıkım animasyonlu!)
  function satisUygula(e) {
    const o = motor.oyuncuGetir(e.oyuncuId);
    const bosalt = (id) => {
      if (bina?.durum?.[id]) {
        bina.yik?.(id);
        pufOynat(yapiNokta(id), 1.35);
      }
      motor.mulkler[id] = { sahip: null, seviye: 0, kesintiTur: 0 };
      if (motor.festival.kare === id) {
        motor.festival.kare = null;
        motor.festival.carpan = 1;
      }
    };
    if (e.tip === 'satis') {
      o.para += e.deger;
      bosalt(e.kareId);
    } else {
      o.iflas = true;
      o.para = 0;
      o.ormanTur = 0;
      o.ucakHazir = false;
      motor.oyuncuMulkleri(e.oyuncuId).forEach(bosalt);
    }
  }

  // Süren animasyonları ve pencereleri bırakır
  function iptal() {
    oturumNo++;
    zamanlayiciTemizle();
    aktifOdeme?.cancel?.();
    aktifOdeme = null;
    at = null;
    if (yur) P[yur.oyuncuId].poz=null;
    yur = null;
    ucus = null;
    if (irkil) {
      irkil.p.pos.set(irkil.bazX, irkil.bazY, irkil.bazZ);
      irkil = null;
    }
    sonCift = false;
    sonTur = null;
    ui.aksiyonKapat();
    ui.secimSeridiKapat();
    ui.portfoyKapat();
    ui.zaferKapat();
    ui.kiraBannerKapat?.();
    sansCarkKapat();
    kiraZemin?.kapat?.();
    havaiFisek?.kapat?.();
    ozelEfekt?.kapat?.();
    zarTablo?.kapat?.();
    varisKapat?.();
  }

  // Animasyonsuz çizim: piyonlar, binalar, festival, HUD
  function atla(durum) {
    iptal();
    motor.durumYukle(durum);
    sonTur = motor.aktifOyuncu;

    P.forEach((p, i) => {
      const o = motor.oyuncuGetir(i);
      p.at = o.yok ? -1 : o.konum; // oyunda olmayan piyon karede yer tutmasın
    });
    new Set(P.map((p) => p.at).filter((k) => k >= 0)).forEach((k) => kareHizala(k));

    for (const [idStr, m] of Object.entries(motor.mulkler)) {
      if (m.sahip !== null && !bina.durum[idStr]) bina.kur(Number(idStr), m.sahip, m.seviye, false, false);
    }
    tazele();

    const o = motor.oyuncuGetir(motor.aktifOyuncu);
    yerYaz(`${o.ad}: ${kareAd(o.konum)}`);
    if (durum.kazanan) zaferGoster(durum.kazanan);
  }

  // ---------- Kare Döngüsü Güncelleme ----------

  function guncelle(dt, zf) {
    if (irkil) {
      irkil.t += dt;
      const p = Math.min(1, irkil.t / irkil.sure);
      const tit = Math.sin(p * PI * 5) * (1 - p) * 0.14 * irkil.guc;
      irkil.p.pos.set(
        irkil.bazX + tit,
        irkil.bazY + Math.sin(p * PI) * 0.24 * irkil.guc,
        irkil.bazZ - tit
      );
      if (p >= 1) {
        irkil.p.pos.set(irkil.bazX, irkil.bazY, irkil.bazZ);
        irkil = null;
      }
    }

    // 1) Zar atışı bitti mi?
    if (at && zf?.bitti) {
      const { coz } = at;
      at = null;
      coz();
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
        const frame=piyonKaresi(yur.t);
        p.poz={...frame,at:frame.distance<.5 ? yur.from : p.at,sign:yur.sign};
        p.pos.lerpVectors(yur.a,yur.b,frame.distance);
        if (!p.azHareket) p.pos.y += frame.height;

        if (yur.t >= 1) {
          p.pos.copy(yur.b);
          ses?.adim?.();
          yerYaz(`${OY[yur.oyuncuId].ad}: ${kareAd(p.at)}`);

          // İleri yürürken Başlangıç karesinden geçiş (üzerinde durmadan geçiyorsa)
          if (yur.gecisOdulu && p.at === BASLANGIC_KARE) {
            ui.paraUcur(yur.oyuncuId, yur.gecisOdulu);
            ses?.para?.(true);
            pufOynat(p.pos, 1.5);
            yur.gecisOdulu = 0;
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
            p.poz = null;
            const cb = yur.onBitti;
            yur = null;
            cb?.();
          }
        }
      }
      kirTetikle?.(2);
      return true;
    }

    // 3) Köşeler üstünden / parabolik uçuş
    if (ucus) {
      const p = P[ucus.oyuncuId];
      ucus.t += (dt * hizCarpan) / ucus.sure;
      const u = Math.min(1, ucus.t);
      const e = u * u * (3 - 2 * u);
      const rota = ucus.rota;
      if (rota && rota.length > 2) {
        const seg = e * (rota.length - 1);
        const idx = Math.min(rota.length - 2, Math.floor(seg));
        const f = seg - idx;
        const a = rota[idx];
        const b = rota[idx + 1];
        p.pos.set(
          a.x + (b.x - a.x) * f,
          a.y + (b.y - a.y) * f + Math.sin(u * PI) * 0.45,
          a.z + (b.z - a.z) * f,
        );
      } else {
        p.pos.lerpVectors(ucus.a, ucus.b, e);
        p.pos.y = ucus.a.y + (ucus.b.y - ucus.a.y) * e + Math.sin(u * PI) * ucus.zirve;
      }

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
    oynat,
    atla,
    iptal,
    guncelle,
    hudYenile,
    binaSenkronize,
    tazele,
    hizDegistir,
    get hizCarpan() {
      return hizCarpan;
    },
    get animasyon() {
      return Boolean(at || yur || ucus);
    },
  };
}
