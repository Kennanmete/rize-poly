// RizePOLY Sinematik Teaser Modu (?teaser=1 veya F2 -> Teaser)
// 1) Kirmizi kadife perde + spot isigi + Koto ("merhabalar ohohohohoo" sesine canli ritimli tepki)
// 2) Perde iki yana acilir
// 3) Terk edilmis, piyonsuz, yagmurlu gece RizePOLY masasi uzerinde sinematik kamera turu
// 4) Final: "RizePOLY - yakında"

const STIL_ID = 'rizepoly-teaser-stil';

function stilEkle() {
  if (document.getElementById(STIL_ID)) return;
  const s = document.createElement('style');
  s.id = STIL_ID;
  s.textContent = `
    body.teaser-aktif #p0, body.teaser-aktif #p1, body.teaser-aktif #p2, body.teaser-aktif #p3,
    body.teaser-aktif #zar, body.teaser-aktif #ust, body.teaser-aktif #dev-btn,
    body.teaser-aktif #dev-panel, body.teaser-aktif .oyun-alt, body.teaser-aktif #lobi,
    body.teaser-aktif #yer, body.teaser-aktif #gunluk, body.teaser-aktif #h {
      display: none !important;
    }

    #teaser-kok {
      position: fixed; inset: 0; z-index: 9500;
      pointer-events: none; overflow: hidden;
      font-family: Georgia, "Times New Roman", serif;
    }

    /* Kirmizi kadife tiyatro perdesi */
    .tz-perde {
      position: absolute; top: 0; bottom: 0; width: 52%;
      background:
        repeating-linear-gradient(90deg,
          rgba(0,0,0,0.42) 0px,
          rgba(160,18,28,0.18) 26px,
          rgba(220,38,48,0.22) 52px,
          rgba(70,6,12,0.48) 78px,
          rgba(0,0,0,0.42) 104px),
        linear-gradient(180deg, #4b060d 0%, #8e0f1c 38%, #6d0a14 78%, #2e0308 100%);
      box-shadow: inset 0 0 80px rgba(0,0,0,0.75);
      transition: transform 2.5s cubic-bezier(0.22, 0.85, 0.32, 1), filter 2.5s ease;
      will-change: transform;
    }
    .tz-perde.sol { left: 0; transform-origin: left center; border-right: 4px solid #c9963b; }
    .tz-perde.sag { right: 0; transform-origin: right center; border-left: 4px solid #c9963b; }
    .tz-perde.acik.sol { transform: translateX(-96%) scaleX(0.55); filter: brightness(0.8); }
    .tz-perde.acik.sag { transform: translateX(96%) scaleX(0.55); filter: brightness(0.8); }

    /* Ust altin sacakli valans */
    .tz-valans {
      position: absolute; top: 0; left: 0; right: 0; height: 54px; z-index: 4;
      background: linear-gradient(180deg, #3c040a 0%, #7d0c18 68%, #52070f 100%);
      border-bottom: 5px solid #d4a448;
      box-shadow: 0 12px 32px rgba(0,0,0,0.65);
      transition: transform 2.2s cubic-bezier(0.22, 0.85, 0.32, 1);
    }
    .tz-valans.gizli { transform: translateY(-110%); }

    /* Sahne spot isigi */
    .tz-spot {
      position: absolute; inset: 0; z-index: 2;
      background: radial-gradient(ellipse 34% 62% at 50% 54%,
        rgba(255, 224, 155, 0.28) 0%,
        rgba(255, 196, 110, 0.10) 42%,
        rgba(0, 0, 0, 0.58) 84%,
        rgba(0, 0, 0, 0.82) 100%);
      transition: opacity 1.8s ease;
    }
    .tz-spot.gizli { opacity: 0; }

    /* Koto sahne karakteri */
    .tz-koto-sar {
      position: absolute; left: 50%; bottom: 6vh; z-index: 3;
      width: 240px; height: 520px;
      transform: translateX(-50%) translateY(42px) scale(0.92);
      opacity: 0;
      transition: transform 0.85s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.65s ease;
      filter: drop-shadow(0 28px 30px rgba(0,0,0,0.78));
    }
    .tz-koto-sar.sahne { opacity: 1; transform: translateX(-50%) translateY(0) scale(1); }
    .tz-koto-sar.cikis {
      opacity: 0;
      transform: translateX(-50%) translateY(34px) scale(0.9);
      transition: transform 0.9s ease-in, opacity 0.75s ease-in;
    }
    .tz-koto-govde {
      position: absolute; left: 50%; bottom: 0;
      height: 460px; transform: translateX(-50%);
      image-rendering: pixelated;
    }
    .tz-koto-kafa {
      position: absolute; left: 50%; bottom: 374px;
      width: 112px; height: 118px;
      transform: translateX(-50%);
      transform-origin: 50% 88%;
      filter: drop-shadow(0 4px 6px rgba(0,0,0,0.45));
    }

    /* Sinematik vinyet + letterbox barlar */
    .tz-bar {
      position: absolute; left: 0; right: 0; height: 7vh; z-index: 5;
      background: #05070a;
      transform: scaleY(0);
      transition: transform 1.2s ease;
    }
    .tz-bar.ust { top: 0; transform-origin: top; }
    .tz-bar.alt { bottom: 0; transform-origin: bottom; }
    .tz-bar.acik { transform: scaleY(1); }

    /* Final logosu: RizePOLY - yakinda */
    .tz-final {
      position: absolute; inset: 0; z-index: 6;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      background: radial-gradient(circle at 50% 50%, rgba(7,12,18,0.45) 0%, rgba(4,7,11,0.86) 100%);
      opacity: 0; transition: opacity 2.0s ease;
    }
    .tz-final.acik { opacity: 1; }
    .tz-logo {
      font-size: clamp(54px, 8.5vw, 118px);
      font-weight: 800;
      letter-spacing: 0.14em;
      color: #f6e0a3;
      text-shadow:
        0 4px 0 #5b3a12,
        0 10px 36px rgba(236, 185, 86, 0.45),
        0 0 60px rgba(0, 0, 0, 0.9);
      transform: translateY(18px) scale(0.96);
      transition: transform 2.2s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .tz-final.acik .tz-logo { transform: translateY(0) scale(1); }
    .tz-alt {
      margin-top: 14px;
      font-size: clamp(18px, 2.4vw, 30px);
      letter-spacing: 0.42em;
      text-transform: uppercase;
      color: #d9c59b;
      opacity: 0;
      transform: translateY(10px);
      transition: opacity 1.8s ease 0.7s, transform 1.8s ease 0.7s;
    }
    .tz-final.acik .tz-alt { opacity: 0.92; transform: translateY(0); }

    /* Kayit oncesi hazirlik karti */
    .tz-panel {
      position: absolute; left: 50%; top: 50%; z-index: 10;
      transform: translate(-50%, -50%);
      pointer-events: auto;
      background: rgba(12, 16, 22, 0.92);
      border: 1px solid rgba(216, 174, 92, 0.5);
      border-radius: 14px;
      padding: 24px 28px;
      min-width: 320px;
      color: #f3e6c8;
      text-align: center;
      box-shadow: 0 24px 60px rgba(0,0,0,0.75);
      font-family: system-ui, -apple-system, sans-serif;
    }
    .tz-panel h2 { margin: 0 0 8px; font-size: 20px; color: #f4d284; letter-spacing: 0.04em; }
    .tz-panel p { margin: 0 0 16px; font-size: 13px; color: #c4baa2; line-height: 1.45; }
    .tz-ses-durum { font-size: 12px; color: #8fd19e; margin-bottom: 14px; min-height: 16px; }
    .tz-btn-satir { display: flex; flex-direction: column; gap: 10px; }
    .tz-btn {
      cursor: pointer; border: 1px solid rgba(216, 174, 92, 0.55);
      background: rgba(255,255,255,0.06); color: #f6e7c4;
      padding: 10px 16px; border-radius: 9px; font-size: 14px; font-weight: 600;
      transition: background 0.15s, transform 0.1s;
    }
    .tz-btn:hover { background: rgba(216, 174, 92, 0.18); }
    .tz-btn.ana {
      background: linear-gradient(180deg, #d7a348, #9e6c22);
      color: #160e04; border-color: #f4d284; font-size: 15px;
    }
    .tz-btn.ana:hover { filter: brightness(1.08); }

    /* Final sonrasinda sadece fare hareket edince gorunen mini kontroller */
    .tz-son-kontrol {
      position: absolute; right: 18px; bottom: 18px; z-index: 12;
      display: flex; gap: 8px; pointer-events: auto;
      opacity: 0; transition: opacity 0.4s ease;
    }
    .tz-son-kontrol.gorunur { opacity: 0.85; }
    .tz-son-kontrol:hover { opacity: 1; }
  `;
  document.head.append(s);
}

export function teaserBaslat({ P, bina, hava, kam, kotoPiyonUrl, kotoYuzUrl, kirTetikle }) {
  stilEkle();
  document.getElementById('teaser-kok')?.remove();
  document.body.classList.add('teaser-aktif');

  // Tum piyonlari gizle ("henuz kimse gelmemis, terk edilmis masa")
  const eskiPiyonlar = P.map((p) => ({ e: p.e.visible, gs: p.gs.visible }));
  P.forEach((p) => { p.e.visible = false; p.gs.visible = false; });

  // Gece yagmurlu atmosfer + oylesine dikilmis terk edilmis evler!
  hava?.('gece');
  if (bina) {
    bina.sifirla?.();
    const terkEdilmis = [
      [1, 1, 1], [3, 0, 2], [5, 2, 3], [6, 3, 1],
      [9, 0, 4], [11, 1, 2], [13, 2, 1], [15, 3, 3],
      [18, 1, 2], [19, 0, 4], [21, 2, 2], [23, 3, 1],
      [26, 0, 3], [27, 1, 2], [29, 2, 4], [31, 3, 1],
    ];
    for (const [kareId, sahip, seviye] of terkEdilmis) {
      bina.kur?.(kareId, sahip, seviye, false, false);
    }
    bina.durumIsaretGuncelle?.(new Set(), new Set());
  }
  kirTetikle?.(12);

  // DOM katmanlari
  const kok = document.createElement('div');
  kok.id = 'teaser-kok';

  const solPerde = document.createElement('div'); solPerde.className = 'tz-perde sol';
  const sagPerde = document.createElement('div'); sagPerde.className = 'tz-perde sag';
  const valans = document.createElement('div'); valans.className = 'tz-valans';
  const spot = document.createElement('div'); spot.className = 'tz-spot';
  const barUst = document.createElement('div'); barUst.className = 'tz-bar ust';
  const barAlt = document.createElement('div'); barAlt.className = 'tz-bar alt';

  const kotoSar = document.createElement('div'); kotoSar.className = 'tz-koto-sar';
  const kotoGovde = document.createElement('img'); kotoGovde.className = 'tz-koto-govde'; kotoGovde.src = kotoPiyonUrl;
  const kotoKafa = document.createElement('img'); kotoKafa.className = 'tz-koto-kafa'; kotoKafa.src = kotoYuzUrl;
  kotoSar.append(kotoGovde, kotoKafa);

  const finalKat = document.createElement('div'); finalKat.className = 'tz-final';
  finalKat.innerHTML = `<div class="tz-logo">RizePOLY</div><div class="tz-alt">— yakında —</div>`;

  // Hazirlik paneli (ses sec + baslat)
  let sesUrl = null;
  let sesAd = '';
  const panel = document.createElement('div'); panel.className = 'tz-panel';
  panel.innerHTML = `
    <h2>🎬 RizePOLY Teaser</h2>
    <p>Koto'nun <b>"merhabalar ohohohohoo"</b> sesini seçip başlat.<br>Tam ekran için önce <b>F11</b>'e basabilirsin.</p>
    <div class="tz-ses-durum" id="tz-ses-durum">Varsayılan ses aranıyor...</div>
    <div class="tz-btn-satir">
      <button type="button" class="tz-btn" id="tz-ses-sec">🎤 Koto Sesi Seç (.mp3 / .wav / .ogg)</button>
      <button type="button" class="tz-btn ana" id="tz-baslat">▶ TEASER'I BAŞLAT</button>
      <button type="button" class="tz-btn" id="tz-cikis">✕ Oyuna Dön</button>
    </div>
    <input type="file" id="tz-dosya" accept="audio/*" hidden />
  `;

  const sonKontrol = document.createElement('div'); sonKontrol.className = 'tz-son-kontrol';
  sonKontrol.innerHTML = `
    <button type="button" class="tz-btn" id="tz-tekrar">↻ Tekrar</button>
    <button type="button" class="tz-btn" id="tz-kapat">✕ Çık</button>
  `;

  kok.append(solPerde, sagPerde, spot, kotoSar, valans, barUst, barAlt, finalKat, panel, sonKontrol);
  document.body.append(kok);

  const durumEl = panel.querySelector('#tz-ses-durum');
  const dosyaInput = panel.querySelector('#tz-dosya');

  // public/ses/koto_merhaba.wav (studyo master) varsa otomatik yukle
  fetch('/ses/koto_merhaba.wav', { method: 'HEAD' }).then((r) => {
    if (r.ok && !sesUrl) {
      sesUrl = '/ses/koto_merhaba.wav';
      sesAd = 'koto_merhaba.wav (stüdyo master hazır!)';
      durumEl.textContent = `✓ Hazır: ${sesAd}`;
    } else if (!sesUrl) {
      durumEl.textContent = 'Ses seçilmedi (istersen ses seç, istersen sessiz önizle)';
      durumEl.style.color = '#d8b978';
    }
  }).catch(() => {
    if (!sesUrl) durumEl.textContent = 'Ses dosyası seçebilirsin (.mp3 / .wav / .ogg)';
  });

  panel.querySelector('#tz-ses-sec').onclick = () => dosyaInput.click();
  dosyaInput.onchange = () => {
    const f = dosyaInput.files?.[0];
    if (!f) return;
    if (sesUrl?.startsWith('blob:')) URL.revokeObjectURL(sesUrl);
    sesUrl = URL.createObjectURL(f);
    sesAd = f.name;
    durumEl.style.color = '#8fd19e';
    durumEl.textContent = `✓ Yüklendi: ${sesAd}`;
  };

  let rafId = 0;
  let iptal = false;
  let aktifAudio = null;
  let audioCtx = null;

  const temizle = () => {
    iptal = true;
    cancelAnimationFrame(rafId);
    if (aktifAudio) { try { aktifAudio.pause(); } catch {} aktifAudio = null; }
    if (audioCtx) { try { audioCtx.close(); } catch {} audioCtx = null; }
    window.removeEventListener('keydown', tusDinle);
    kok.remove();
    document.body.classList.remove('teaser-aktif');
    P.forEach((p, i) => { p.e.visible = eskiPiyonlar[i].e; p.gs.visible = eskiPiyonlar[i].gs; });
    if (kam) { kam.g = 1; kam.gx = 0.5; kam.gy = 0.5; kam.mx = 0; kam.my = 0; }
  };

  const tusDinle = (e) => {
    if (e.key === 'Escape') temizle();
  };
  window.addEventListener('keydown', tusDinle);

  panel.querySelector('#tz-cikis').onclick = temizle;
  sonKontrol.querySelector('#tz-kapat').onclick = temizle;

  const bekle = (ms) => new Promise((res) => setTimeout(res, ms));

  async function oynat() {
    panel.style.display = 'none';
    sonKontrol.classList.remove('gorunur');
    solPerde.classList.remove('acik');
    sagPerde.classList.remove('acik');
    valans.classList.remove('gizli');
    spot.classList.remove('gizli');
    barUst.classList.remove('acik');
    barAlt.classList.remove('acik');
    finalKat.classList.remove('acik');
    kotoSar.classList.remove('sahne', 'cikis');

    // Kamera baslangic acisi (genis, hafif sol ustten terk edilmis masaya bakiyor)
    if (kam) { kam.g = 0.92; kam.gx = 0.5; kam.gy = 0.52; kam.mx = -0.35; kam.my = -0.1; }

    await bekle(350);
    if (iptal) return;

    // 1) Koto kirmizi perdenin onune cikar
    kotoSar.classList.add('sahne');
    await bekle(550);
    if (iptal) return;

    // 2) Koto'nun "merhabalar ohohohohoo" sesini cal + sese gore canli kafa/govde ritmi
    let sesBitti = false;
    let analyser = null;
    let freqData = null;

    if (sesUrl) {
      aktifAudio = new Audio(sesUrl);
      aktifAudio.crossOrigin = 'anonymous';
      try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const src = audioCtx.createMediaElementSource(aktifAudio);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        freqData = new Uint8Array(analyser.frequencyBinCount);
        src.connect(analyser);
        analyser.connect(audioCtx.destination);
      } catch {}
      await new Promise((resolve) => {
        aktifAudio.onended = () => { sesBitti = true; resolve(); };
        aktifAudio.onerror = () => { sesBitti = true; resolve(); };
        aktifAudio.play().catch(() => { sesBitti = true; resolve(); });
        const animBas = performance.now();
        const kafaDongu = (now) => {
          if (iptal || sesBitti) {
            kotoKafa.style.transform = 'translateX(-50%)';
            return;
          }
          let guc = 0;
          if (analyser && freqData) {
            analyser.getByteFrequencyData(freqData);
            let top = 0;
            for (let i = 2; i < 36; i++) top += freqData[i];
            guc = Math.min(1, top / (34 * 140));
          } else {
            guc = 0.4 + 0.4 * Math.abs(Math.sin((now - animBas) * 0.012));
          }
          const t = (now - animBas) * 0.001;
          const egim = Math.sin(t * 9.5) * (2.5 + guc * 9.5);
          const sekme = guc * 9;
          const olcek = 1 + guc * 0.055;
          kotoKafa.style.transform = `translateX(-50%) translateY(${-sekme.toFixed(1)}px) rotate(${egim.toFixed(1)}deg) scale(${olcek.toFixed(3)})`;
          rafId = requestAnimationFrame(kafaDongu);
        };
        rafId = requestAnimationFrame(kafaDongu);
      });
    } else {
      // Ses secilmediyse 2.6sn ritmik selamlama
      const animBas = performance.now();
      await new Promise((resolve) => {
        const kafaDongu = (now) => {
          const dt = (now - animBas) * 0.001;
          if (iptal || dt >= 2.6) {
            kotoKafa.style.transform = 'translateX(-50%)';
            return resolve();
          }
          const guc = Math.max(0, Math.sin(dt * 8.5));
          kotoKafa.style.transform = `translateX(-50%) translateY(${(-guc * 7).toFixed(1)}px) rotate(${(Math.sin(dt * 6) * 6).toFixed(1)}deg)`;
          rafId = requestAnimationFrame(kafaDongu);
        };
        rafId = requestAnimationFrame(kafaDongu);
      });
    }
    if (iptal) return;

    await bekle(280);
    if (iptal) return;

    // 3) Koto cekilir, sinematik barlar gelir ve KIRMIZI PERDE IKI YANA ACILIR!
    kotoSar.classList.add('cikis');
    spot.classList.add('gizli');
    barUst.classList.add('acik');
    barAlt.classList.add('acik');
    await bekle(320);
    if (iptal) return;

    solPerde.classList.add('acik');
    sagPerde.classList.add('acik');
    valans.classList.add('gizli');

    // 4) Terk edilmis RizePOLY masasi uzerinde 10.5 saniyelik agir sinematik kamera gezintisi!
    const turBas = performance.now();
    const turSure = 10.5;
    await new Promise((resolve) => {
      const tur = (now) => {
        if (iptal) return resolve();
        const s = (now - turBas) * 0.001;
        const p = Math.min(1, s / turSure);
        // Yumusak S-egrisi kamera hareketi:
        // 0..0.35: terk edilmis evlere agir yakinlasma
        // 0.35..0.75: masanin ustunde suzulerek gezinti
        // 0.75..1.0: epik genis aciya cikis
        if (kam) {
          if (p < 0.35) {
            const u = p / 0.35;
            const e = u * u * (3 - 2 * u);
            kam.g = 0.92 - 0.34 * e;
            kam.gx = 0.50 - 0.14 * e;
            kam.gy = 0.52 + 0.08 * e;
            kam.mx = -0.35 + 0.55 * e;
            kam.my = -0.10 + 0.20 * e;
          } else if (p < 0.78) {
            const u = (p - 0.35) / 0.43;
            const e = u * u * (3 - 2 * u);
            kam.g = 0.58 + 0.06 * Math.sin(u * Math.PI);
            kam.gx = 0.36 + 0.28 * e;
            kam.gy = 0.60 - 0.18 * e;
            kam.mx = 0.20 + 0.35 * Math.sin(u * Math.PI);
            kam.my = 0.10 - 0.25 * e;
          } else {
            const u = (p - 0.78) / 0.22;
            const e = u * u * (3 - 2 * u);
            kam.g = 0.58 + 0.42 * e;
            kam.gx = 0.64 - 0.14 * e;
            kam.gy = 0.42 + 0.08 * e;
            kam.mx = 0.20 * (1 - e);
            kam.my = -0.15 * (1 - e);
          }
        }
        if (p < 1) rafId = requestAnimationFrame(tur);
        else resolve();
      };
      rafId = requestAnimationFrame(tur);
    });
    if (iptal) return;

    // 5) Final: "RizePOLY — yakında —"
    finalKat.classList.add('acik');
    await bekle(3200);
    if (iptal) return;
    sonKontrol.classList.add('gorunur');
  }

  panel.querySelector('#tz-baslat').onclick = () => oynat();
  sonKontrol.querySelector('#tz-tekrar').onclick = () => oynat();

  return { kapat: temizle };
}
