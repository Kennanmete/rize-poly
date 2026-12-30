// Geliştirici / Animasyon Test Paneli (F2 veya Ayarlar > Geliştirici paneli)

import { SANS_KARTLARI, SEVIYE_ADLARI } from './oyunMotoru.js';
import { yapiNokta } from './tahtaVeri.js';
import { sansCarkGoster } from './sansCarkUi.js';

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

export function devPanelKur({
  bina,
  zarFx,
  zarTablo,
  akis,
  P,
  OY,
  KARELER,
  piyonNokta,
  ses,
  havaiFisek = null,
  ozelEfekt = null,
  kiraZemin = null,
  kareEkranNokta = null,
  varisYak,
  adimYak,
  secimHedefAyarla = null,
  kotoStilAyarla,
  teaserAc,
  kirTetikle,
  butonId = 'dev-btn',
}) {
  let panel = null;
  let hedefKare = 3; // Varsayılan: Güneysu (mülk karesi)
  let zarTimer = null;

  const ui = () => akis?.ui;

  const zarTest = (stil, cift = false) => {
    if (!zarFx) return;
    if (zarTimer) { clearTimeout(zarTimer); zarTimer = null; }
    const d1 = cift ? 6 : 1 + Math.floor(Math.random() * 6);
    const d2 = cift ? 6 : 1 + Math.floor(Math.random() * 6);
    const renk = OY?.[0]?.c || '#d96b43';
    ses?.zarAt?.();
    zarFx.baslat([d1, d2], renk, stil, 0.75);
    kirTetikle?.(8);
    zarTimer = setTimeout(() => {
      if (d1 === d2) ses?.ciftZar?.();
      zarTablo?.ac?.(d1 + d2, renk, { cift: d1 === d2, d1, d2 });
      zarTimer = setTimeout(() => zarTablo?.kapat?.(), 1700);
    }, 1050);
  };

  const kiraTest = (tutar) => {
    const u = ui();
    if (!bina?.kiraOde || !u) return;
    const adaylar = [1, 2, 3];
    const odeyenId = adaylar[Math.floor(Math.random() * adaylar.length)];
    const alanId = 0;
    const buyuk = tutar >= 300;
    const karePos = piyonNokta?.(hedefKare, odeyenId, 0, 1);
    if (karePos && P?.[odeyenId]?.pos) {
      P[odeyenId].pos.copy(karePos);
      P[odeyenId].at = hedefKare;
      P[odeyenId].dir = hedefKare < 8 || hedefKare >= 24 ? -1 : 1;
    }
    const basPos = P?.[odeyenId]?.pos ?? karePos;
    const bitPos = P?.[alanId]?.pos ?? piyonNokta?.(0, alanId, 0, 1);
    const o1 = akis?.motor?.oyuncuGetir?.(odeyenId);
    const basPara = o1?.para ?? 2000;

    if (!bina.al?.(hedefKare)) bina.kur(hedefKare, alanId, buyuk ? 3 : 1, false, false);

    bina.kiraVurgu?.(hedefKare, buyuk);
    adimYak?.(hedefKare, OY?.[alanId]?.c || '#c9423a');
    if (kareEkranNokta) {
      u.kareParaUcur?.(kareEkranNokta(hedefKare), tutar, { buyuk });
    }
    kirTetikle?.(12);
    bina.kiraOde(
      hedefKare,
      basPos,
      bitPos,
      tutar,
      ses,
      (sayilan) => {
        u.paraAnlikYaz?.(odeyenId, Math.max(0, basPara - sayilan));
      },
      null,
      null,
      () => {
        u.paraAnlikYaz?.(odeyenId, basPara);
        u.paraUcur?.(odeyenId, -tutar);
        u.paraUcur?.(alanId, tutar);
        ses?.para?.(true);
        if (bitPos) {
          zarFx?.pikselFx?.oyna?.('puf', {
            x: bitPos.x,
            y: (bitPos.y ?? 0) + 0.35,
            z: bitPos.z,
            boyut: 1.4,
            hiz: 1,
          });
        }
      }
    );
  };

  const binaKurTest = (seviye) => {
    if (!bina) return;
    const yukselme = seviye > 0 && Boolean(bina.al?.(hedefKare));
    bina.kur(hedefKare, 0, seviye, true, yukselme);
    ses?.insaat?.(seviye);
    adimYak?.(hedefKare, OY?.[0]?.c || '#c9423a');
    kirTetikle?.(10);
  };

  const evKartTest = (gezi = false) => {
    const u = ui();
    if (!u?.binaAksiyonGoster) return;
    const kareId = gezi ? 2 : hedefKare;
    const k = KARELER?.[kareId] || { ad: 'GÜNEYSU', renk: '#4f8f5b', fiyat: 100 };
    const fiyat = typeof k.fiyat === 'number' ? k.fiyat : 100;
    const secenekler = gezi
      ? [{ seviye: 0, ad: 'Satın Al', fiyat, kira: 45, ikon: '/doku/bina_0.png', pasif: false }]
      : [
          { seviye: 0, ad: 'Arsa', fiyat, kira: Math.round(fiyat * 0.18), ikon: '/doku/bina_0.png', pasif: false },
          { seviye: 1, ad: '1 Ev', fiyat: Math.round(fiyat * 1.5), kira: Math.round(fiyat * 0.5), ikon: '/doku/bina_1.png', pasif: false },
          { seviye: 2, ad: '2 Ev', fiyat: Math.round(fiyat * 2.15), kira: Math.round(fiyat * 1.05), ikon: '/doku/bina_2.png', pasif: false },
          { seviye: 3, ad: 'Konak', fiyat: Math.round(fiyat * 3.0), kira: Math.round(fiyat * 1.8), ikon: '/doku/bina_3.png', pasif: false },
          { seviye: 4, ad: 'Otel', fiyat: Math.round(fiyat * 4.25), kira: Math.round(fiyat * 3.0), ikon: '/doku/bina_4.png', pasif: false },
        ];
    u.binaAksiyonGoster({
      baslik: (k.ad || 'GÜNEYSU').replace(/\s+/g, ' ').trim(),
      altBaslik: gezi ? 'GEZİ NOKTASI · TEST' : 'MÜLK · TEST',
      renk: k.renk || '#d19b54',
      nakit: akis?.motor?.oyuncuGetir?.(0)?.para ?? 2000,
      tekelNot: gezi ? '★ GEZİ 2/4 (4 = ZAFER)' : '★ RENK TEKELİ (×2 KİRA)',
      oyuncuId: 0,
      kartSecildi: () => {
        ses?.kartSec?.();
        adimYak?.(kareId, OY?.[0]?.c || '#c9423a');
      },
      ode: (tutar, say, teslim) => bina.ode(kareId, tutar, ses, say, teslim),
      secenekler,
    }).then((sev) => {
      if (sev != null) binaKurTest(sev);
    });
  };

  const bolumEkle = (govde, baslik, dugmeler) => {
    const b = el('div', 'dev-bolum');
    b.append(el('div', 'dev-baslik', baslik));
    const grid = el('div', 'dev-grid');
    for (const [etiket, fn, sinif = ''] of dugmeler) {
      const btn = el('button', `dev-btn${sinif ? ' ' + sinif : ''}`, etiket);
      btn.type = 'button';
      btn.addEventListener('click', fn);
      grid.append(btn);
    }
    b.append(grid);
    govde.append(b);
  };

  const panelOlustur = () => {
    const p = el('aside');
    p.id = 'dev-panel';
    p.setAttribute('aria-label', 'Geliştirici animasyon paneli');

    const ust = el('div', 'dev-ust');
    ust.append(el('span', 'dev-unvan', 'GELİŞTİRİCİ · F2'));
    const kapat = el('button', 'dev-kapat', '×');
    kapat.type = 'button';
    kapat.title = 'Kapat (F2)';
    kapat.addEventListener('click', () => gizle());
    ust.append(kapat);
    p.append(ust);

    const govde = el('div', 'dev-govde');

    // 1. Zar animasyonları
    bolumEkle(govde, 'Zar Animasyonları', [
      ['Kavga', () => zarTest('kavga')],
      ['Horon', () => zarTest('horon')],
      ['Uçuş', () => zarTest('ucus')],
      ['Yıldırım', () => zarTest('yildirim')],
      ['Pinball', () => zarTest('pinball')],
      ['Tokat 🖐️', () => zarTest('tokat'), 'vurgu'],
      ['Çift 6+6', () => zarTest('kavga', true)],
    ]);

    // 2. Para & Kira animasyonları
    bolumEkle(govde, 'Para & Kira Şovu', [
      ['Kira 180K', () => kiraTest(180), 'vurgu'],
      ['Büyük Kira 650K', () => kiraTest(650), 'vurgu'],
      ['Bina Öde 350K', () => {
        kirTetikle?.(10);
        bina?.ode?.(hedefKare, 350, ses, () => {}, () => {});
      }],
      ['Bakiye +400K', () => { ui()?.paraUcur?.(0, 400); ses?.para?.(true); }],
      ['Bakiye -350K', () => { ui()?.paraUcur?.(0, -350); ses?.para?.(false); }],
    ]);

    // 3. Bina inşaat & durumlar
    const binaSec = el('div', 'dev-bolum');
    const secBas = el('div', 'dev-baslik-satir');
    const kareEtiket = el('span', 'dev-baslik', `Bina · Kare ${hedefKare}`);
    const kareDeg = (d) => {
      const mulkKareler = (KARELER || []).map((k, i) => (k.tur === 'mulk' ? i : -1)).filter((i) => i >= 0);
      const idx = Math.max(0, mulkKareler.indexOf(hedefKare));
      hedefKare = mulkKareler[(idx + d + mulkKareler.length) % mulkKareler.length] ?? 3;
      const ad = (KARELER?.[hedefKare]?.ad || '').replace(/\s+/g, ' ').trim();
      kareEtiket.textContent = `Bina · ${ad}`;
      adimYak?.(hedefKare, '#ecc786');
    };
    const okSol = el('button', 'dev-mini', '◀');
    const okSag = el('button', 'dev-mini', '▶');
    okSol.type = okSag.type = 'button';
    okSol.addEventListener('click', () => kareDeg(-1));
    okSag.addEventListener('click', () => kareDeg(1));
    kareEtiket.textContent = `Bina · ${(KARELER?.[hedefKare]?.ad || 'GÜNEYSU').replace(/\s+/g, ' ').trim()}`;
    secBas.append(kareEtiket, el('span', 'dev-oklar'));
    secBas.lastChild.append(okSol, okSag);
    binaSec.append(secBas);

    const binaGrid = el('div', 'dev-grid');
    for (let lv = 0; lv <= 4; lv++) {
      const btn = el('button', `dev-btn${lv === 4 ? ' vurgu' : ''}`, SEVIYE_ADLARI[lv] || `Lv ${lv}`);
      btn.type = 'button';
      btn.addEventListener('click', () => binaKurTest(lv));
      binaGrid.append(btn);
    }
    const ekstraBina = [
      ['Yık', () => { bina?.sil?.(hedefKare); kirTetikle?.(4); }],
      ['⚡ Kesinti', () => {
        bina?.durumIsaretGuncelle?.(new Set(), new Set([hedefKare]));
        const pos = piyonNokta?.(hedefKare, 0, 0, 1);
        if (pos) zarFx?.pikselFx?.oyna?.('kivilcim', { x: pos.x, y: 0.7, z: pos.z, boyut: 1.9, hiz: 1.1 });
        ses?.para?.(false);
        kirTetikle?.(6);
      }],
      ['🎉 Festival', () => {
        bina?.festivalAyarla?.(hedefKare, 2);
        ses?.sans?.(true);
        kirTetikle?.(6);
      }],
      ['💥 Bina Yık', () => {
        if (!bina?.al?.(hedefKare)) bina?.kur?.(hedefKare, 0, 2, false, false);
        bina?.yik?.(hedefKare);
        ses?.zarCarp?.(0.95);
        kirTetikle?.(10);
      }],
      ['🔦 Seçim Spotu', () => {
        if (devPanelKur._spotAcik) {
          devPanelKur._spotAcik = false;
          secimHedefAyarla?.(null);
        } else {
          if (Object.keys(bina?.durum || {}).length < 3) bina?.ornekDagit?.();
          devPanelKur._spotAcik = true;
          secimHedefAyarla?.([1, 2, 3], '#ffd35c');
        }
        kirTetikle?.(10);
      }],
    ];
    for (const [etiket, fn] of ekstraBina) {
      const btn = el('button', 'dev-btn', etiket);
      btn.type = 'button';
      btn.addEventListener('click', fn);
      binaGrid.append(btn);
    }
    binaSec.append(binaGrid);
    govde.append(binaSec);

    // 4. Kartlar & Ekranlar
    bolumEkle(govde, 'Kartlar & Ekranlar', [
      ['Ev Kartları', () => evKartTest(false), 'vurgu'],
      ['Gezi Kartı', () => evKartTest(true)],
      ['Şans Kartı', () => {
        const k = SANS_KARTLARI[Math.floor(Math.random() * SANS_KARTLARI.length)];
        ses?.sans?.(true);
        ui()?.aksiyonGoster?.({
          baslik: k.baslik,
          altBaslik: 'RİZE ŞANS KARTI · TEST',
          renk: '#d19b54',
          aciklama: k.metin,
          butonlar: [{ metin: 'Tamam', deger: 'ok', sinif: 'btn-ana' }],
        });
      }],
      ['Borç Modalı', () => {
        ui()?.borcAksiyonGoster?.({
          baslik: 'İflastan Kurtul',
          altBaslik: 'TEST · Eksik: 240.000',
          aciklama: 'Mülklerini %70 değerinden satabilirsin.',
          bilgiler: [
            ['Borç Tutarı', '450.000'],
            ['Eksik Nakit', '240.000', 'eksi'],
          ],
          mulkler: [
            { kareId: 3, ad: 'Güneysu', renk: '#4f8f5b', satDeger: 210 },
            { kareId: 5, ad: 'Çayeli', renk: '#c9883a', satDeger: 252 },
          ],
        });
      }],
      ['Takas Modalı', () => {
        ui()?.takasAksiyonGoster?.({
          kendiMulkler: [
            { id: 3, ad: 'Güneysu', renk: '#4f8f5b', seviyeAd: '1 Ev' },
            { id: 5, ad: 'Çayeli', renk: '#c9883a', seviyeAd: 'Arsa' },
          ],
          rakipMulkler: [
            { id: 13, ad: 'Fındıklı', renk: '#2f827c', sahipAd: 'Temel', seviyeAd: '2 Ev' },
            { id: 19, ad: 'Gito', renk: '#6d58a8', sahipAd: 'Dursun', seviyeAd: 'Konak' },
          ],
        });
      }],
      ['Kare Yak', () => {
        varisYak?.(hedefKare, OY?.[0]?.c || '#ecc786');
        kirTetikle?.(4);
      }],
    ]);

    // 5. Özel Alan Şovları
    bolumEkle(govde, 'Özel Alan Şovları', [
      ['🎉 Festival + Havai Fişek', () => {
        if (bina && !bina.al?.(hedefKare)) {
          bina.kur(hedefKare, 0, 2, false, false);
        }
        bina?.festivalAyarla?.(hedefKare, 2);
        havaiFisek?.at?.(yapiNokta(hedefKare), ses);
        kirTetikle?.(12);
      }, 'vurgu'],
      ['✈️ Havalimanı Uçuşu', () => {
        const basPos = piyonNokta?.(24, 0, 0, 1);
        const hedefPos = piyonNokta?.(hedefKare, 0, 0, 1);
        ses?.ucus?.();
        ozelEfekt?.ucakUcur?.(basPos, hedefPos, ses);
        kirTetikle?.(12);
      }, 'vurgu'],
      ['🎡 Şans Çarkı', async () => {
        const k = SANS_KARTLARI[Math.floor(Math.random() * SANS_KARTLARI.length)];
        await sansCarkGoster({
          kart: k,
          kartlar: SANS_KARTLARI,
          oyuncuAd: OY?.[0]?.ad || 'Oyuncu',
          oyuncuRenk: OY?.[0]?.c || '#d19b54',
          ses,
          otoSure: 6,
        });
      }, 'vurgu'],
    ]);

    // 5b. 17 Şans Kartı Tek Tek İnceleme (◀ / ▶ sadece seçer, buton açar)
    let kartIdx = 0;
    const kartBolum = el('div', 'dev-bolum');
    const kartBaslikSatir = el('div', 'dev-baslik-satir');
    const kartEtiket = el('div', 'dev-baslik', '');
    const kartOklar = el('div', 'dev-oklar');
    const kartSec = (idx) => {
      kartIdx = (idx + SANS_KARTLARI.length) % SANS_KARTLARI.length;
      const k = SANS_KARTLARI[kartIdx];
      kartEtiket.textContent = `${kartIdx + 1}/${SANS_KARTLARI.length} · ${k.baslik}`;
    };
    const kartAc = async () => {
      const k = SANS_KARTLARI[kartIdx];
      await sansCarkGoster({
        kart: k,
        kartlar: SANS_KARTLARI,
        oyuncuAd: OY?.[0]?.ad || 'Oyuncu',
        oyuncuRenk: OY?.[0]?.c || '#d19b54',
        ses,
        otoSure: 8,
      });
    };
    kartSec(0);
    const kOnceki = el('button', 'dev-mini', '◀');
    kOnceki.type = 'button';
    kOnceki.title = 'Önceki şans kartını seç';
    kOnceki.addEventListener('click', () => kartSec(kartIdx - 1));
    const kSonraki = el('button', 'dev-mini', '▶');
    kSonraki.type = 'button';
    kSonraki.title = 'Sonraki şans kartını seç';
    kSonraki.addEventListener('click', () => kartSec(kartIdx + 1));
    kartOklar.append(kOnceki, kSonraki);
    kartBaslikSatir.append(kartEtiket, kartOklar);
    const kartAcBtn = el('button', 'dev-btn vurgu', '🃏 Seçili Kartı Aç');
    kartAcBtn.type = 'button';
    kartAcBtn.addEventListener('click', kartAc);
    kartBolum.append(kartBaslikSatir, kartAcBtn);
    govde.append(kartBolum);

    // 5c. Karakter Animasyon Testi & Kafa Stili Kıyaslama (F2'den anında değiştir!)
    const rigBul = (id) => P?.find((x) => x.kimlik === id)?.rig;
    const kafaModu = (mod) => {
      for (const p of P || []) {
        p.rig?.mesh?.getObjectByName?.('KotoFace')?.userData?.setFaceMode?.(mod);
      }
      kirTetikle?.(4);
    };
    bolumEkle(govde, 'Karakter & Kafa Stili', [
      ['🎨 Çizim Kafa (1)', () => kafaModu('cizim'), 'vurgu'],
      ['✨ Foto+Shader (2)', () => kafaModu('shader'), 'vurgu'],
      ['📷 Orijinal Foto', () => kafaModu('foto')],
      ['📿 Koto Tesbih', () => { rigBul('koto')?.tepkiVer?.('tesbih', 4.0); kirTetikle?.(4); }, 'vurgu'],
      ['📱 Koto Telefon', () => { rigBul('koto')?.tepkiVer?.('telefon', 5.0); kirTetikle?.(4); }, 'vurgu'],
      ['⌨️ Anıl Klavye', () => { rigBul('anil')?.tepkiVer?.('klavye', 5.5); kirTetikle?.(4); }, 'vurgu'],
      ['🗣️ Jokman Konuş', () => { rigBul('jokman')?.tepkiVer?.('konus', 5.5); kirTetikle?.(4); }, 'vurgu'],
      ['🎬 3D Teaser Sahnesi', () => { window.open('/teaser.html', '_blank'); }, 'vurgu'],
    ]);

    // 6. Piksel FX
    bolumEkle(govde, 'Piksel FX', [
      ['Puf FX', () => {
        const pos = piyonNokta?.(hedefKare, 0, 0, 1) || { x: 0, y: 0.4, z: 0 };
        zarFx?.pikselFx?.oyna?.('puf', { x: pos.x, y: 0.5, z: pos.z, boyut: 1.6, hiz: 1 });
        kirTetikle?.(6);
      }],
      ['Kıvılcım FX', () => {
        const pos = piyonNokta?.(hedefKare, 0, 0, 1) || { x: 0, y: 0.4, z: 0 };
        zarFx?.pikselFx?.oyna?.('kivilcim', { x: pos.x, y: 0.6, z: pos.z, boyut: 1.8, hiz: 1 });
        kirTetikle?.(6);
      }],
    ]);

    p.append(govde);
    document.body.append(p);
    return p;
  };

  const durumYaz = () => {
    const btn = document.getElementById(butonId);
    if (btn) btn.setAttribute('aria-pressed', String(Boolean(panel)));
  };

  const goster = () => {
    if (!panel) panel = panelOlustur();
    durumYaz();
  };

  const gizle = () => {
    if (panel) {
      panel.remove();
      panel = null;
    }
    durumYaz();
  };

  const degistir = () => (panel ? gizle() : goster());

  const btn = document.getElementById(butonId);
  if (btn) btn.addEventListener('click', degistir);

  window.addEventListener('keydown', (e) => {
    if (e.key === 'F2') {
      e.preventDefault();
      degistir();
    }
  });

  return { goster, gizle, degistir };
}
