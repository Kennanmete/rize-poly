// Olay oynatıcı: sürücüden gelen olayları animasyon, ses ve yazıyla ekrana döker.
// 'motor' yalnız aynadır: oynatırken olaylara göre yamalanır, sonunda durumYukle ile eşitlenir.

import { BASLANGIC_KARE, BASLANGIC_INIS_ODULU, ORMAN_KARE, FESTIVAL_KARE, HAVALIMANI_KARE, SEVIYE_ADLARI, paraBicimle } from './oyunMotoru.js';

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
  kareHizala,
  piyonNokta,
  tumu,
  odakla,
  kirTetikle,
  ses,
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

    // İflas eden (ve oyunda olmayan) oyuncuların piyonlarını gizle
    motor.oyuncular.forEach((o, i) => {
      const p = P[i];
      if (!p) return;
      p.e.visible = !o.iflas;
      p.gs.visible = !o.iflas;
    });

    kirTetikle?.(4);
  }

  function tazele() {
    binaSenkronize();
    hudYenile();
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

  // ---------- Parabolik Uçuş / Işınlanma Animasyonu ----------

  function ucusYurut(oyuncuId, hedefKare) {
    return new Promise((resolve) => {
      const p = P[oyuncuId];
      if (!p) {
        resolve();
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
      await bekle(650);
    } else if (o.konum === HAVALIMANI_KARE && durum.oyuncular[oyuncuId].ucakHazir) {
      o.ucakHazir = true;
      hudYenile();
      yerYaz(`${o.ad} Havalimanı'nda! Gelecek tur istediğin yere uçabilirsin!`);
      await bekle(750);
    } else if (o.konum === FESTIVAL_KARE && motor.oyuncuMulkleri(oyuncuId).length === 0) {
      yerYaz(`${o.ad} Çay Festivali'nde (henüz mülkü yok).`);
      await bekle(650);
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

          // Ormandan çıkamadı
          if (e.ormanModu && !olaylar.some((x) => (x.tip === 'cikis' || x.tip === 'iflas') && x.oyuncuId === e.oyuncuId)) {
            o.ormanTur = durum.oyuncular[e.oyuncuId].ormanTur;
            tazele();
            yerYaz(`${o.ad} çift atamadı (${e.d1}+${e.d2}) · ${o.ormanTur} tur kaldı`);
            await bekle(1050);
            zarTablo.kapat();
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
            baslangicBekle: zar ? (zar.ormanModu ? 1.05 : 1.15) : 0,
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
          await ucusYurut(e.oyuncuId, e.hedef);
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
          o.para += e.tutar;
          ui.paraUcur(e.oyuncuId, e.tutar);

          if (e.sebep === 'vergi') {
            ses?.para?.(false);
            while (olaylar[i + 1]?.tip === 'satis' || olaylar[i + 1]?.tip === 'iflas') satisUygula(olaylar[++i]);
            tazele();
            yerYaz(`${o.ad} ${paraBicimle(-e.tutar)} vergi ödedi.`);
            await bekle(750);
          } else if (e.sebep === 'orman') {
            ses?.para?.(false);
            hudYenile();
          } else if (e.sebep === 'sans') {
            if (e.oyuncuId === sans?.oyuncuId) ses?.para?.(e.tutar > 0);
          } else if (e.sebep === 'kira') {
            if (e.tutar < 0) {
              kiraOdeyen = e.oyuncuId;
            } else {
              const odeyen = motor.oyuncuGetir(kiraOdeyen);
              const iflas = olaylar.some((x) => x.tip === 'iflas' && x.oyuncuId === kiraOdeyen);
              // Kirayı bu ekranın koltuğu alıyorsa kazanç sesi
              ses?.para?.(e.oyuncuId === yerelKoltuk());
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
              // Satış/iflas olayları ardından gelebilir; hepsi işlendikten sonra beklenir
              while (olaylar[i + 1]?.tip === 'satis' || olaylar[i + 1]?.tip === 'iflas') satisUygula(olaylar[++i]);
              tazele();
              await bekle(650);
            }
          }
          break;
        }

        case 'satis':
          satisUygula(e);
          tazele();
          break;

        case 'iflas': {
          satisUygula(e);
          tazele();
          // Hiç kira ödeyemeden iflas: para olayı gelmez, sahibi inilen kareden okunur
          const sahip = inen === e.oyuncuId && kiraOdeyen === null ? motor.mulkGetir(o.konum)?.sahip : null;
          if (sahip !== null && sahip !== undefined && sahip !== e.oyuncuId) {
            const sahipAd = OY[sahip].ad;
            yerYaz(`${o.ad} kirayı ödeyemeyip iflas etti!`);
            ui.gunlukEkle(`${o.ad} iflas etti! (${sahipAd})`, '#e8604b');
            await bekle(650);
          } else if (zar?.ormanModu) {
            yerYaz(`${o.ad} çıkış ücretini ödeyemeyip iflas etti!`);
            await bekle(900);
            zarTablo.kapat();
          }
          break;
        }

        case 'yapi': {
          const { kareId, seviye, islem, bedel, eskiSahip } = e;
          // Kendi alımında para animasyonu karar kartında oynadı
          if (!benimMi(e.oyuncuId) && bina?.ode) {
            await new Promise((teslim) => bina.ode(kareId, bedel, ses, () => {}, teslim));
            if (no !== oturumNo) return;
          }
          motor.mulkler[kareId] = { sahip: e.oyuncuId, seviye };
          o.para -= bedel;
          bina.kur(kareId, e.oyuncuId, seviye, true, islem !== 'al');
          ui.paraUcur(e.oyuncuId, -bedel);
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
          kirTetikle?.(4);
          yerYaz(`Çay Festivali: ${kareAd(e.kare)} ×${e.carpan} kira!`);
          ui.gunlukEkle(`${o.ad} · Çay Festivali: ${kareAd(e.kare)} ×${e.carpan}`, '#d19b54');
          await bekle(650);
          break;

        case 'sans': {
          sans = e;
          const { kart } = e;
          const pozitif =
            kart.tur !== 'orman' &&
            kart.tur !== 'bakim' &&
            !(kart.tur === 'para' && kart.tutar < 0) &&
            !(kart.tur === 'adim' && kart.adim < 0);

          yerYaz(`${o.ad} Şans kartı çekti: ${kart.baslik}`);
          ses?.sans?.();
          await ui.sansKartiGoster({ baslik: kart.baslik, metin: kart.metin, renk, pozitif });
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
            yerYaz(`${o.ad} çift zar (${zar.d1}+${zar.d2}) ile ormandan çıktı!`);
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
            if (kartBekle) await bekle(550);
            if (sonCift && e.oyuncuId === sonTur) yerYaz(`${o.ad} çift attı! Ekstra tur!`);
            await bekle(650);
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

  // Otomatik satış ve iflasın aynadaki karşılığı
  function satisUygula(e) {
    const o = motor.oyuncuGetir(e.oyuncuId);
    const bosalt = (id) => {
      motor.mulkler[id] = { sahip: null, seviye: 0 };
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
    at = null;
    yur = null;
    ucus = null;
    sonCift = false;
    sonTur = null;
    ui.aksiyonKapat();
    ui.secimSeridiKapat();
    ui.portfoyKapat();
    ui.zaferKapat();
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
        const u = Math.min(1, yur.t);
        const e = u * u * (3 - 2 * u);
        p.pos.lerpVectors(yur.a, yur.b, e);
        p.pos.y = yur.a.y + (yur.b.y - yur.a.y) * e + Math.sin(u * PI) * 0.12;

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
    oynat,
    atla,
    iptal,
    guncelle,
    hudYenile,
    hizDegistir,
    get hizCarpan() {
      return hizCarpan;
    },
    get animasyon() {
      return Boolean(at || yur || ucus);
    },
  };
}
