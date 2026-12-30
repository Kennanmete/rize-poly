// Business Tour Akışı + Kabartmalı Altın & Hologram Rize Şans Kartı Destesi
// 5 kapalı kabartmalı kart yelpaze gibi açılıp hızlıca seçilir (~0.76s) ->
// Kazanan kart desteden öne fırlayıp 3D takla atarak kabartmalı altın/hologram kart olarak açılır ->
// Canlı 3D eğim & hologram ışık yansıması + 5 saniyelik otomatik kabul.

import { kabartmaKartOlustur } from './sansKartSanat.js';

const PI = Math.PI;
const TAU = PI * 2;

// Blender 5.3 ile üretilen 3D Rize çay yaprağı (2x2) ve FBM Kaçkar sisi (2x2) dokularını önbellekle
let yaprakImg = null;
let sisImg = null;
function dokuYukle(yol, ata) {
  if (typeof Image === 'undefined') return;
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => ata(img);
  img.src = yol;
}
dokuYukle('/doku/cay_yaprak_sheet.png', (i) => { yaprakImg = i; });
dokuYukle('/doku/kackar_sis.png', (i) => { sisImg = i; });

// Ghost of Tsushima / Hades tarzı hafif 2D Curl Noise (sapmasız, organik girdaplı rüzgâr alanı)
function curlRuzgar(x, y, t) {
  const s = 0.0042;
  const px = x * s + t * 0.45;
  const py = y * s - t * 0.28;
  const n = (a, b) =>
    Math.sin(a * 1.3 + Math.cos(b * 1.7 + t * 0.6)) * 0.55 +
    Math.cos(b * 2.1 - Math.sin(a * 1.9 - t * 0.5)) * 0.45;
  const eps = 0.08;
  const dndy = (n(px, py + eps) - n(px, py - eps)) / (2 * eps);
  const dndx = (n(px + eps, py) - n(px - eps, py)) / (2 * eps);
  return { x: dndy, y: -dndx };
}

const KART_META = {
  // ★ Yaygın (~%60)
  caykur_prim:      { ikonTur: 'yaprak',   folyo: 'altin',   yildiz: '★' },
  anzer_bali:       { ikonTur: 'para',     folyo: 'altin',   yildiz: '★' },
  hamsi_stand:      { ikonTur: 'para',     folyo: 'holo',    yildiz: '★' },
  ovit_sis:         { ikonTur: 'cam',      folyo: 'kiremit', yildiz: '★' },
  rize_bezi:        { ikonTur: 'belge',    folyo: 'kiremit', yildiz: '★' },
  dolmus_ileri:     { ikonTur: 'pusula',   folyo: 'holo',    yildiz: '★' },
  mihlama_mola:     { ikonTur: 'yaprak',   folyo: 'kiremit', yildiz: '★' },
  // ★★ Nadir (~%27)
  horon_bahsis:     { ikonTur: 'yildiz',   folyo: 'holo',    yildiz: '★★' },
  firtina_kesinti:  { ikonTur: 'yildirim', folyo: 'holo',    yildiz: '★★' },
  havalimani_davet: { ikonTur: 'ucak',     folyo: 'holo',    yildiz: '★★' },
  festival_davet:   { ikonTur: 'yildiz',   folyo: 'altin',   yildiz: '★★' },
  baslangica_don:   { ikonTur: 'pusula',   folyo: 'altin',   yildiz: '★★' },
  muhtar_izni:      { ikonTur: 'belge',    folyo: 'altin',   yildiz: '★★' },
  ormana_git:       { ikonTur: 'cam',      folyo: 'kiremit', yildiz: '★★' },
  yagmur_bakim:     { ikonTur: 'yildirim', folyo: 'kiremit', yildiz: '★★' },
  // ★★★ Efsane / Gamechanger (~%10)
  mulk_takas:       { ikonTur: 'takas',    folyo: 'holo',    yildiz: '★★★' },
  kira_kalkani:     { ikonTur: 'kalkan',   folyo: 'altin',   yildiz: '★★★' },
  insaat_hibesi:    { ikonTur: 'yildiz',   folyo: 'altin',   yildiz: '★★★' },
  // 💀 / 👑 Ultra Nadir (%1.5 + %1.5 — Kader Değiştiren!)
  buyuk_heyelan:    { ikonTur: 'yildirim', folyo: 'kiremit', yildiz: '💀 ★★★' },
  altin_piyango:    { ikonTur: 'para',     folyo: 'altin',   yildiz: '👑 ★★★' },
};

function kartMetaAl(kart) {
  if (!kart) {
    return { ikonTur: 'yildiz', folyo: 'altin', yildiz: '★★★', turEtiket: 'ŞANS KARTI', rozet: '', pozitif: true };
  }
  const ozel = KART_META[kart.id] || {};
  const pozitif =
    kart.tur !== 'orman' &&
    kart.tur !== 'bakim' &&
    kart.tur !== 'kesinti' &&
    kart.tur !== 'heyelan' &&
    !(kart.tur === 'para' && kart.tutar < 0) &&
    !(kart.tur === 'adim' && kart.adim < 0);

  let ikonTur = ozel.ikonTur;
  if (!ikonTur) {
    switch (kart.tur) {
      case 'para':
      case 'herkesten_al': ikonTur = 'para'; break;
      case 'git':
      case 'adim':         ikonTur = 'pusula'; break;
      case 'orman':        ikonTur = 'cam'; break;
      case 'kesinti':
      case 'bakim':        ikonTur = 'yildirim'; break;
      case 'kalkan':       ikonTur = 'kalkan'; break;
      case 'takas':        ikonTur = 'takas'; break;
      case 'mazeret_kart': ikonTur = 'belge'; break;
      default:             ikonTur = 'yildiz';
    }
  }

  const folyo = ozel.folyo || (pozitif ? 'holo' : 'kiremit');
  const yildiz = ozel.yildiz || (folyo === 'altin' ? '★★★' : folyo === 'holo' ? '★★' : '★');

  let turEtiket = 'ŞANS KARTI';
  let rozet = '';
  switch (kart.tur) {
    case 'para':
      turEtiket = kart.tutar >= 0 ? 'KAZANÇ' : 'MASRAF';
      rozet = `${kart.tutar > 0 ? '+' : ''}${kart.tutar}K`;
      break;
    case 'herkesten_al':
      turEtiket = 'TOPLU KAZANÇ';
      rozet = `+${kart.tutar}K / KİŞİ`;
      break;
    case 'bakim':
      turEtiket = 'BAKIM MASRAFI';
      rozet = `-${kart.evBasi ?? 35}K EV · -${kart.otelBasi ?? 90}K OTEL`;
      break;
    case 'git':
      turEtiket = 'YOLCULUK';
      rozet = kart.hedefKare === 0 ? '+400K DESTEK' : 'DOĞRUDAN GİT';
      break;
    case 'orman':
      turEtiket = 'ORMANLIK ALAN';
      rozet = '3 TUR BEKLEME';
      break;
    case 'mazeret_kart':
      turEtiket = 'ÖZEL BELGE';
      rozet = 'ÜCRETSİZ ÇIKIŞ';
      break;
    case 'adim':
      turEtiket = kart.adim >= 0 ? 'HIZLI İLERLE' : 'GERİ ADIM';
      rozet = `${kart.adim > 0 ? '+' : ''}${kart.adim} KARE`;
      break;
    case 'kesinti':
      turEtiket = 'FIRTINA';
      rozet = `${kart.sure ?? 2} TUR KESİNTİ`;
      break;
    case 'takas':
      turEtiket = 'TAPU TAKASI';
      rozet = 'MÜLK DEĞİŞİMİ';
      break;
    case 'kalkan':
      turEtiket = 'KORUMA';
      rozet = '%50 KİRA İNDİRİMİ';
      break;
    case 'hibe':
      turEtiket = 'EFSANE HİBE';
      rozet = 'ÜCRETSİZ +1 SEVİYE';
      break;
    case 'heyelan':
      turEtiket = 'FELAKET (%1.5)';
      rozet = '-1 SEVİYE · -%15 HASAR';
      break;
  }

  return { ikonTur, folyo, yildiz, turEtiket, rozet, pozitif };
}

// Gravür / Ahşap-Baskı (Woodcut) Kabartmalı İllüstrasyon Canvas'ı
// Güneş ışınları + Kaçkar dağları/Rize köyü silueti + kalın siyah gravür ana simge
function gravurSanatCanvasOlustur(ikonTur, folyo) {
  const W = 264;
  const H = 166;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const c = document.createElement('canvas');
  c.className = 'sc-gravur-canvas';
  c.width = Math.round(W * dpr);
  c.height = Math.round(H * dpr);
  c.style.width = '100%';
  c.style.height = '100%';
  c.setAttribute('aria-hidden', 'true');

  const g = c.getContext('2d');
  g.scale(dpr, dpr);

  // 1. Gökyüzü + Güneş Işınları (Sunburst kabartma deseni)
  const bg = g.createLinearGradient(0, 0, 0, H);
  if (folyo === 'altin') {
    bg.addColorStop(0, '#f7df91');
    bg.addColorStop(0.55, '#e2b857');
    bg.addColorStop(1, '#c48f32');
  } else if (folyo === 'holo') {
    bg.addColorStop(0, '#e8f4f8');
    bg.addColorStop(0.52, '#f5ecd4');
    bg.addColorStop(1, '#d8d2be');
  } else {
    bg.addColorStop(0, '#e4b79c');
    bg.addColorStop(0.55, '#c47b5c');
    bg.addColorStop(1, '#8c4430');
  }
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  // Radyal gravür güneş ışınları (referans görsellerdeki gibi)
  const sx = W / 2;
  const sy = H * 0.44;
  g.save();
  g.translate(sx, sy);
  const isinSayi = 22;
  for (let i = 0; i < isinSayi; i++) {
    const a0 = (i / isinSayi) * TAU;
    const a1 = a0 + (TAU / isinSayi) * 0.46;
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, W * 0.85, a0, a1);
    g.closePath();
    g.fillStyle = folyo === 'altin'
      ? 'rgba(255, 248, 210, 0.34)'
      : folyo === 'holo'
        ? 'rgba(255, 255, 255, 0.42)'
        : 'rgba(255, 224, 198, 0.24)';
    g.fill();
  }
  // İnce gravür tarama çizgileri
  g.strokeStyle = folyo === 'altin' ? 'rgba(92, 54, 12, 0.22)' : 'rgba(24, 38, 40, 0.16)';
  g.lineWidth = 1;
  for (let i = 0; i < isinSayi; i++) {
    const a = (i / isinSayi) * TAU;
    g.beginPath();
    g.moveTo(Math.cos(a) * 32, Math.sin(a) * 32);
    g.lineTo(Math.cos(a) * W * 0.72, Math.sin(a) * W * 0.72);
    g.stroke();
  }
  g.restore();

  // 2. Arka plan Kaçkar dağları + Rize çam silueti (gravür koyu mürekkep)
  const murekkep = folyo === 'altin' ? '#321e0a' : '#182426';
  const dolguDag = folyo === 'altin' ? '#b07b28' : folyo === 'holo' ? '#4a6b6e' : '#63291d';

  g.beginPath();
  g.moveTo(0, H);
  g.lineTo(0, H * 0.76);
  g.lineTo(W * 0.18, H * 0.56);
  g.lineTo(W * 0.34, H * 0.70);
  g.lineTo(W * 0.50, H * 0.50);
  g.lineTo(W * 0.68, H * 0.69);
  g.lineTo(W * 0.84, H * 0.54);
  g.lineTo(W, H * 0.74);
  g.lineTo(W, H);
  g.closePath();
  g.fillStyle = dolguDag;
  g.fill();
  g.strokeStyle = murekkep;
  g.lineWidth = 2.2;
  g.stroke();

  // Ön tepe çizgisi + küçük Rize çam ağaçları (sol & sağ kenar)
  g.beginPath();
  g.moveTo(0, H);
  g.quadraticCurveTo(W * 0.25, H * 0.76, W * 0.5, H * 0.84);
  g.quadraticCurveTo(W * 0.75, H * 0.76, W, H * 0.86);
  g.lineTo(W, H);
  g.closePath();
  g.fillStyle = murekkep;
  g.fill();

  const camCiz = (tx, ty, boy) => {
    g.fillStyle = murekkep;
    g.beginPath();
    g.moveTo(tx, ty - boy);
    g.lineTo(tx + boy * 0.38, ty - boy * 0.25);
    g.lineTo(tx + boy * 0.18, ty - boy * 0.25);
    g.lineTo(tx + boy * 0.48, ty + boy * 0.22);
    g.lineTo(tx - boy * 0.48, ty + boy * 0.22);
    g.lineTo(tx - boy * 0.18, ty - boy * 0.25);
    g.lineTo(tx - boy * 0.38, ty - boy * 0.25);
    g.closePath();
    g.fill();
  };
  camCiz(24, H * 0.76, 30);
  camCiz(44, H * 0.82, 22);
  camCiz(W - 24, H * 0.76, 30);
  camCiz(W - 46, H * 0.82, 22);

  // 3. Merkez kabartmalı gravür madalyon + ana simge
  const mx = W / 2;
  const my = H * 0.46;
  const mr = 38;

  // Kabartma gölgesi
  g.beginPath();
  g.arc(mx, my + 2.5, mr + 3, 0, TAU);
  g.fillStyle = 'rgba(20, 12, 4, 0.38)';
  g.fill();

  // Madalyon gövdesi
  const mGrad = g.createRadialGradient(mx - 10, my - 10, 4, mx, my, mr);
  if (folyo === 'altin') {
    mGrad.addColorStop(0, '#fff4cc');
    mGrad.addColorStop(0.55, '#ecc366');
    mGrad.addColorStop(1, '#a87420');
  } else if (folyo === 'holo') {
    mGrad.addColorStop(0, '#ffffff');
    mGrad.addColorStop(0.6, '#f4ebd4');
    mGrad.addColorStop(1, '#c8c0a8');
  } else {
    mGrad.addColorStop(0, '#f7d8c4');
    mGrad.addColorStop(0.6, '#d4886a');
    mGrad.addColorStop(1, '#8c3a28');
  }
  g.beginPath();
  g.arc(mx, my, mr, 0, TAU);
  g.fillStyle = mGrad;
  g.fill();
  g.strokeStyle = murekkep;
  g.lineWidth = 2.8;
  g.stroke();

  g.beginPath();
  g.arc(mx, my, mr - 5, 0, TAU);
  g.strokeStyle = murekkep;
  g.lineWidth = 1.1;
  g.setLineDash([3, 3]);
  g.stroke();
  g.setLineDash([]);

  // Ana gravür simgesi
  gravurIkonCiz(g, ikonTur, mx, my, 21, murekkep);

  // İç gravür çerçeve çizgisi
  g.strokeStyle = murekkep;
  g.lineWidth = 2.4;
  g.strokeRect(2, 2, W - 4, H - 4);

  return c;
}

function gravurIkonCiz(ctx, tur, x, y, r, renk) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = renk;
  ctx.fillStyle = renk;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2.4;

  switch (tur) {
    case 'yaprak':
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.96);
      ctx.bezierCurveTo(r * 0.8, -r * 0.42, r * 0.74, r * 0.46, 0, r * 0.82);
      ctx.bezierCurveTo(-r * 0.74, r * 0.46, -r * 0.8, -r * 0.42, 0, -r * 0.96);
      ctx.closePath();
      ctx.globalAlpha = 0.2; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.65); ctx.lineTo(0, r * 1.0);
      ctx.moveTo(0, -r * 0.1); ctx.lineTo(r * 0.36, -r * 0.36);
      ctx.moveTo(0, r * 0.24); ctx.lineTo(-r * 0.36, 0);
      ctx.stroke();
      break;
    case 'para':
      ctx.beginPath(); ctx.arc(0, 0, r * 0.88, 0, TAU);
      ctx.globalAlpha = 0.16; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, TAU);
      ctx.lineWidth = 1.6; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.38); ctx.lineTo(r * 0.32, 0); ctx.lineTo(0, r * 0.38); ctx.lineTo(-r * 0.32, 0);
      ctx.closePath(); ctx.fill();
      break;
    case 'ucak':
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.94);
      ctx.lineTo(r * 0.18, -r * 0.3); ctx.lineTo(r * 0.92, r * 0.08); ctx.lineTo(r * 0.92, r * 0.28);
      ctx.lineTo(r * 0.18, r * 0.1); ctx.lineTo(r * 0.14, r * 0.62); ctx.lineTo(r * 0.44, r * 0.8);
      ctx.lineTo(r * 0.44, r * 0.94); ctx.lineTo(0, r * 0.8); ctx.lineTo(-r * 0.44, r * 0.94);
      ctx.lineTo(-r * 0.44, r * 0.8); ctx.lineTo(-r * 0.14, r * 0.62); ctx.lineTo(-r * 0.18, r * 0.1);
      ctx.lineTo(-r * 0.92, r * 0.28); ctx.lineTo(-r * 0.92, r * 0.08); ctx.lineTo(-r * 0.18, -r * 0.3);
      ctx.closePath(); ctx.fill();
      break;
    case 'cam':
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.96);
      ctx.lineTo(r * 0.46, -r * 0.28); ctx.lineTo(r * 0.22, -r * 0.28);
      ctx.lineTo(r * 0.68, r * 0.18);  ctx.lineTo(r * 0.34, r * 0.18);
      ctx.lineTo(r * 0.82, r * 0.64);  ctx.lineTo(-r * 0.82, r * 0.64);
      ctx.lineTo(-r * 0.34, r * 0.18); ctx.lineTo(-r * 0.68, r * 0.18);
      ctx.lineTo(-r * 0.22, -r * 0.28); ctx.lineTo(-r * 0.46, -r * 0.28);
      ctx.closePath();
      ctx.globalAlpha = 0.26; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, r * 0.64); ctx.lineTo(0, r * 0.98);
      ctx.lineWidth = 3.2; ctx.stroke();
      break;
    case 'yildirim':
      ctx.beginPath();
      ctx.moveTo(r * 0.18, -r * 0.94); ctx.lineTo(-r * 0.54, r * 0.06); ctx.lineTo(-r * 0.04, r * 0.06);
      ctx.lineTo(-r * 0.22, r * 0.94); ctx.lineTo(r * 0.56, -r * 0.1); ctx.lineTo(r * 0.06, -r * 0.1);
      ctx.closePath(); ctx.fill();
      break;
    case 'kalkan':
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.92); ctx.lineTo(r * 0.78, -r * 0.6); ctx.lineTo(r * 0.72, r * 0.06);
      ctx.quadraticCurveTo(r * 0.64, r * 0.66, 0, r * 0.94);
      ctx.quadraticCurveTo(-r * 0.64, r * 0.66, -r * 0.72, r * 0.06);
      ctx.lineTo(-r * 0.78, -r * 0.6); ctx.closePath();
      ctx.globalAlpha = 0.2; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.54); ctx.lineTo(0, r * 0.54);
      ctx.moveTo(-r * 0.4, -r * 0.08); ctx.lineTo(r * 0.4, -r * 0.08);
      ctx.stroke();
      break;
    case 'takas':
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, -r * 0.34); ctx.lineTo(r * 0.68, -r * 0.34);
      ctx.moveTo(r * 0.3, -r * 0.66); ctx.lineTo(r * 0.72, -r * 0.34); ctx.lineTo(r * 0.3, -r * 0.02);
      ctx.moveTo(r * 0.72, r * 0.34); ctx.lineTo(-r * 0.68, r * 0.34);
      ctx.moveTo(-r * 0.3, r * 0.02); ctx.lineTo(-r * 0.72, r * 0.34); ctx.lineTo(-r * 0.3, r * 0.66);
      ctx.stroke();
      break;
    case 'belge':
      ctx.beginPath(); ctx.rect(-r * 0.54, -r * 0.76, r * 1.08, r * 1.52);
      ctx.globalAlpha = 0.16; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, -r * 0.76); ctx.lineTo(r * 0.72, -r * 0.76);
      ctx.moveTo(-r * 0.72, r * 0.76); ctx.lineTo(r * 0.72, r * 0.76);
      ctx.moveTo(-r * 0.3, -r * 0.3); ctx.lineTo(r * 0.3, -r * 0.3);
      ctx.moveTo(-r * 0.3, 0); ctx.lineTo(r * 0.22, 0);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(r * 0.18, r * 0.38, r * 0.2, 0, TAU); ctx.fill();
      break;
    case 'pusula':
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const rad = i % 2 === 0 ? r * 0.94 : r * 0.3;
        const a = (i * PI) / 4 - PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.globalAlpha = 0.22; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.18, 0, TAU); ctx.fill();
      break;
    case 'yildiz':
    default:
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r * 0.94 : r * 0.44;
        const a = (i * PI) / 5 - PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.globalAlpha = 0.26; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      break;
  }
  ctx.restore();
}

let aktifOturum = null;

export function sansCarkKapat() {
  if (!aktifOturum) return;
  const o = aktifOturum;
  aktifOturum = null;
  o.temizle(true);
}

export function sansCarkGoster({
  kart,
  oyuncuAd = '',
  oyuncuRenk = '#c89446',
  ses = null,
  otoSure = 6,
} = {}) {
  sansCarkKapat();

  return new Promise((resolve) => {
    const meta = kartMetaAl(kart);
    const toplamOtoMs = Math.max(1200, Math.round((Number(otoSure) || 5) * 1000));
    const ilkSaniye = Math.ceil(toplamOtoMs / 1000);
    const azaltilmis = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

    let kapandi = false;
    let kabulEdilebilir = false;
    let rafId = null;
    let tiltRafId = null;
    let timerlar = [];

    const zamanla = (fn, ms) => {
      const id = setTimeout(() => {
        timerlar = timerlar.filter((x) => x !== id);
        if (!kapandi) fn();
      }, ms);
      timerlar.push(id);
      return id;
    };

    // DOM iskeleti
    const kap = document.createElement('div');
    kap.id = 'sans-cark-kap';
    kap.setAttribute('role', 'dialog');
    kap.setAttribute('aria-modal', 'true');
    kap.setAttribute('aria-label', 'Rize Şans Kartı');
    kap.style.setProperty('--oyuncu-renk', oyuncuRenk || '#c89446');

    const sahne = document.createElement('div');
    sahne.className = 'sc-sahne';

    // ── Kabartmalı Altın / Hologram 3D Şans Kartı (Doğrudan, Sakin ve Ağırbaşlı Açılış) ──
    const kartSahne = document.createElement('div');
    kartSahne.className = 'sc-kart-sahne';

    const kartTilt = document.createElement('div');
    kartTilt.className = 'sc-kart-tilt';

    const kartGovde = document.createElement('div');
    kartGovde.className = `sc-kart-govde folyo-${meta.folyo}${meta.pozitif ? '' : ' olumsuz'}`;

    // Ön yüz: TAM BOY 3D Normal-Map Kabartmalı Metal Kart + Alt İç Koyu Mine Kuyumcu Kakması!
    const kartOn = document.createElement('div');
    kartOn.className = 'sc-kart-yuz sc-kart-on sc-tam-boy';

    const kabartma = kabartmaKartOlustur(kart?.id, meta.folyo);

    // Koyu mine kakma üzerinde jilet gibi net vektör başlık + büyük etki değeri + minimal açıklama
    const mineKakma = document.createElement('div');
    mineKakma.className = `sc-mine-kakma folyo-${meta.folyo}${meta.pozitif ? '' : ' olumsuz'}`;

    const mineUst = document.createElement('div');
    mineUst.className = 'sc-mine-ust';

    const baslikEl = document.createElement('h3');
    baslikEl.className = 'sc-mine-baslik';
    baslikEl.textContent = kart?.baslik || 'Rize Şans Kartı';
    mineUst.append(baslikEl);

    if (meta.rozet) {
      const etkiEl = document.createElement('span');
      etkiEl.className = `sc-mine-etki${meta.pozitif ? ' olumlu' : ' olumsuz'}`;
      etkiEl.textContent = meta.rozet;
      mineUst.append(etkiEl);
    }

    const metinEl = document.createElement('p');
    metinEl.className = 'sc-mine-metin';
    metinEl.textContent = kart?.metin || '';

    mineKakma.append(mineUst, metinEl);

    const koseYildiz = document.createElement('span');
    koseYildiz.className = 'sc-kose-yildiz';
    koseYildiz.textContent = meta.yildiz;

    kartOn.append(kabartma.canvas, mineKakma, koseYildiz);
    kartGovde.append(kartOn);
    kartTilt.append(kartGovde);
    kartSahne.append(kartTilt);

    // Kartın altında sadece zarif, kutusuz ve canlı "TAMAM" düğmesi (SPACE kutusu yok!)
    const kabulBtn = document.createElement('button');
    kabulBtn.type = 'button';
    kabulBtn.className = 'sc-kabul-btn sc-zar-tarz';

    const kabulYazi = document.createElement('span');
    kabulYazi.className = 'sc-kabul-yazi';
    kabulYazi.textContent = 'TAMAM';

    const cubukKap = document.createElement('span');
    cubukKap.className = 'sc-sure-cubuk';
    const cubukDolgu = document.createElement('span');
    cubukDolgu.className = 'sc-sure-dolgu';
    cubukKap.append(cubukDolgu);

    kabulBtn.append(kabulYazi, cubukKap);

    // Tam ekran atmosfer kanvası (yapraklar ve sis kart sınırında kesilmeden tüm ekrana savrulur!)
    const ruzgarCanvas = document.createElement('canvas');
    ruzgarCanvas.className = 'sc-ruzgar-canvas';
    ruzgarCanvas.setAttribute('aria-hidden', 'true');

    sahne.append(kartSahne);
    kap.append(sahne, kabulBtn, ruzgarCanvas);
    document.body.append(kap);

    // Canlı 3D eğim & hologram ışık takibi (fare hareketi + yumuşak canlı nefes salınımı)
    let fareUstunde = false;
    let hedefRx = 0;
    let hedefRy = 0;
    let guncelRx = 0;
    let guncelRy = 0;
    let hedefMx = 50;
    let hedefMy = 50;
    let guncelMx = 50;
    let guncelMy = 50;
    let tiltBasMs = -1;

    const fareHareket = (ev) => {
      if (kapandi || azaltilmis || !kap.classList.contains('kart-acik')) return;
      const rect = kartTilt.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = Math.max(-1, Math.min(1, ((ev.clientX - rect.left) / rect.width) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, ((ev.clientY - rect.top) / rect.height) * 2 - 1));
      fareUstunde = true;
      hedefRy = nx * 13;
      hedefRx = -ny * 10;
      hedefMx = 50 + nx * 42;
      hedefMy = 50 + ny * 42;
    };

    const fareCik = () => {
      fareUstunde = false;
    };

    kartTilt.addEventListener('pointermove', fareHareket);
    kartTilt.addEventListener('pointerleave', fareCik);

    const tiltDongusu = (simdi) => {
      if (kapandi) return;
      if (!fareUstunde && !azaltilmis) {
        const t = simdi * 0.0014;
        hedefRy = Math.sin(t) * 6.5;
        hedefRx = Math.cos(t * 0.78) * 3.8;
        hedefMx = 50 + Math.sin(t) * 32;
        hedefMy = 50 + Math.cos(t * 0.78) * 24;
      }
      guncelRx += (hedefRx - guncelRx) * 0.12;
      guncelRy += (hedefRy - guncelRy) * 0.12;
      guncelMx += (hedefMx - guncelMx) * 0.14;
      guncelMy += (hedefMy - guncelMy) * 0.14;

      kartTilt.style.transform = `rotateX(${guncelRx.toFixed(2)}deg) rotateY(${guncelRy.toFixed(2)}deg)`;
      const sweepSn = tiltBasMs > 0 ? (simdi - tiltBasMs) * 0.001 : 10;
      const sweepVal = sweepSn >= 0 && sweepSn < 1.1 ? sweepSn / 1.1 : 0;
      kabartma.guncelle(guncelRy / 13, guncelRx / 10, sweepVal);

      tiltRafId = requestAnimationFrame(tiltDongusu);
    };

    // ── AAA Kart Materyalizasyonu: Sis & Işık Birikimi -> Parlayan Altın Cephe -> Zarif Yaprak & Kıvılcım ──
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const VW = Math.max(360, window.innerWidth || 1280);
    const VH = Math.max(360, window.innerHeight || 720);
    ruzgarCanvas.width = Math.round(VW * dpr);
    ruzgarCanvas.height = Math.round(VH * dpr);
    const rctx = ruzgarCanvas.getContext('2d');
    rctx.scale(dpr, dpr);

    const kartRect = () => {
      const r = kartOn.getBoundingClientRect();
      if (r.width > 40 && r.height > 40) return r;
      return { left: (VW - 316) / 2, top: (VH - 434) / 2, width: 316, height: 434 };
    };

    const yapraklar = [];
    const tozlar = [];
    const sisBulutlari = [];
    const ruzgarSeritleri = [];
    let sisRafId = null;

    // Kart nadirliğine göre parlayan materyalizasyon ışığı tonu
    const isikTon = meta.folyo === 'holo'
      ? { ana: [155, 232, 255], ikincil: [255, 195, 245] }
      : meta.folyo === 'kiremit'
        ? { ana: [255, 152, 108], ikincil: [232, 186, 128] }
        : { ana: [255, 224, 134], ikincil: [248, 242, 206] };

    const temizle = (aninda = false) => {
      if (kapandi) return;
      kapandi = true;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (tiltRafId !== null) {
        cancelAnimationFrame(tiltRafId);
        tiltRafId = null;
      }
      if (sisRafId !== null) {
        cancelAnimationFrame(sisRafId);
        sisRafId = null;
      }
      for (const id of timerlar) clearTimeout(id);
      timerlar = [];
      window.removeEventListener('keydown', tusDinle, true);
      kartTilt.removeEventListener('pointermove', fareHareket);
      kartTilt.removeEventListener('pointerleave', fareCik);
      kabartma.yokEt();

      if (aninda) {
        kap.remove();
        resolve();
        return;
      }

      kap.classList.add('kapaniyor');
      setTimeout(() => {
        kap.remove();
        if (aktifOturum?.kap === kap) aktifOturum = null;
        resolve();
      }, 300);
    };

    const kabulEt = () => {
      if (kapandi || !kabulEdilebilir) return;
      ses?.kartSec?.();
      temizle(false);
    };

    const tusDinle = (ev) => {
      if (kapandi || !kabulEdilebilir) return;
      if (ev.code === 'Space' || ev.code === 'Enter') {
        ev.preventDefault();
        ev.stopPropagation();
        kabulEt();
      }
    };

    kabulBtn.addEventListener('click', kabulEt);
    window.addEventListener('keydown', tusDinle, true);
    aktifOturum = { kap, temizle };

    const geriSayimiBaslat = () => {
      if (kapandi) return;
      kabulEdilebilir = true;
      kabulBtn.focus?.({ preventScroll: true });
      const geriBas = performance.now();
      let sonGosterilen = ilkSaniye;

      const geriSay = (tSimdi) => {
        if (kapandi) return;
        const gecen = tSimdi - geriBas;
        const kalan = Math.max(0, toplamOtoMs - gecen);
        const oran = kalan / toplamOtoMs;
        cubukDolgu.style.transform = `scaleX(${oran.toFixed(4)})`;

        const sn = Math.ceil(kalan / 1000);
        if (sn !== sonGosterilen) {
          sonGosterilen = sn;
        }

        if (kalan <= 0) {
          rafId = null;
          temizle(false);
        } else {
          rafId = requestAnimationFrame(geriSay);
        }
      };
      rafId = requestAnimationFrame(geriSay);
    };

    const yaprakCiz = (ctx2, y, alfa) => {
      const egimY = Math.max(0.44, Math.abs(Math.cos(y.rotX)));
      ctx2.save();
      ctx2.globalAlpha = alfa;
      ctx2.translate(y.x, y.y);
      ctx2.rotate(y.rotZ);
      ctx2.scale(1, egimY);
      if (y.onPlan) {
        ctx2.shadowColor = 'rgba(8, 16, 12, 0.45)';
        ctx2.shadowBlur = 14;
        ctx2.shadowOffsetY = 8;
      }
      if (yaprakImg) {
        const sx = (y.slot % 2) * 256;
        const sy = Math.floor(y.slot / 2) * 256;
        const b = y.boy;
        ctx2.drawImage(yaprakImg, sx, sy, 256, 256, -b / 2, -b / 2, b, b);
      } else {
        ctx2.fillStyle = '#3a7a44';
        ctx2.beginPath();
        ctx2.ellipse(0, 0, y.boy * 0.38, y.boy * 0.18, 0, 0, TAU);
        ctx2.fill();
      }
      ctx2.restore();
    };

    const materyalizasyonBaslat = () => {
      if (kapandi) return;
      const basMs = performance.now();
      let oncekiMs = basMs;

      // Faz 1 (0..0.55s): Kaçkar sisi ve rüzgâr merkezde toplanır, altın ışık çekirdeği uyanır
      // Faz 2 (0.55..1.85s): Sis ortadan kenarlara doğru yarılır, kart 3D süzülerek doğar, büyük 3D çay yaprakları sahneyi yalar
      // Faz 3 (1.85s+): Altın kenar darbesi (rim pulse) + okunaklı temiz kart + kenarlarda sakin kıvılcımlar
      const TOPLAN_SURE = 550;
      const ACIL_SURE = 1300;
      let ortaYaprakSayac = 0;
      let onPlanYaprakSayac = 0;
      let kartTamamlandi = false;
      let darbeBasMs = -1;

      const easeOutQuint = (t) => 1 - Math.pow(1 - t, 5);
      const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

      // Başlangıçta kart tamamen maskeli & hafif geride
      kartOn.style.setProperty('--rev-rx', '0%');
      kartOn.style.setProperty('--rev-ry', '0%');
      kartOn.style.setProperty('--rev-ox', '36%');
      kartOn.style.setProperty('--rev-oy', '64%');
      kartOn.classList.add('maskeli');
      kartSahne.style.opacity = '0';
      kartSahne.style.transform = 'translateY(34px) rotateX(18deg) rotateY(-12deg) scale(0.84)';

      // Faz 1 başlangıç sis dalgasını hemen tohumla (ilk karede bile dolgun atmosfer)
      const ilkR = kartRect();
      const ilkCx = ilkR.left + ilkR.width * 0.5;
      const ilkCy = ilkR.top + ilkR.height * 0.5;
      for (let i = 0; i < 9; i++) {
        const aci = (i / 9) * TAU + Math.random() * 0.4;
        const mes = 40 + Math.random() * 140;
        sisBulutlari.push({
          x: ilkCx - 120 + Math.cos(aci) * mes,
          y: ilkCy + 70 + Math.sin(aci) * mes * 0.85,
          vx: 145 + Math.random() * 115,
          vy: -80 - Math.random() * 70,
          boy: 250 + Math.random() * 170,
          aci: Math.random() * TAU,
          dAci: (Math.random() - 0.5) * 0.55,
          hucre: i % 4,
          parlak: i % 3 === 0,
          maxAlfa: i % 3 === 0 ? 0.36 : 0.56,
          yas: Math.random() * 0.14,
          omur: 1.05 + Math.random() * 0.45,
        });
      }

      const dongu = (simdi) => {
        if (kapandi) return;
        const dt = Math.max(0.004, Math.min(0.05, (simdi - oncekiMs) / 1000));
        oncekiMs = simdi;
        const gecen = simdi - basMs;
        const tSn = gecen * 0.001;

        const tToplan = Math.min(1, gecen / TOPLAN_SURE);
        const tAcil = Math.max(0, Math.min(1, (gecen - TOPLAN_SURE) / ACIL_SURE));
        const eAcil = easeInOutCubic(tAcil);
        const eHareket = easeOutQuint(tAcil);

        // Kartın 3D sahneye süzülüşü + organik merkez-dışa açılış maskesi
        if (tAcil > 0 && tAcil < 1) {
          const op = Math.min(1, tAcil * 2.4);
          const ty = 34 * (1 - eHareket);
          const rx = 18 * (1 - eHareket);
          const ry = -12 * (1 - eHareket);
          const sc = 0.84 + 0.16 * eHareket;
          kartSahne.style.opacity = op.toFixed(3);
          kartSahne.style.transform = `translateY(${ty.toFixed(1)}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(${sc.toFixed(4)})`;

          const rxPct = eAcil * 175;
          const ryPct = eAcil * 165;
          const oxPct = 36 + eAcil * 14;
          const oyPct = 64 - eAcil * 14;
          kartOn.style.setProperty('--rev-rx', `${rxPct.toFixed(1)}%`);
          kartOn.style.setProperty('--rev-ry', `${ryPct.toFixed(1)}%`);
          kartOn.style.setProperty('--rev-ox', `${oxPct.toFixed(1)}%`);
          kartOn.style.setProperty('--rev-oy', `${oyPct.toFixed(1)}%`);
          kabartma.guncelle(-0.55 * (1 - eHareket), 0.35 * (1 - eHareket), eAcil * 0.65);
        } else if (tAcil >= 1 && !kartTamamlandi) {
          kartTamamlandi = true;
          darbeBasMs = simdi;
          kartSahne.style.opacity = '1';
          kartSahne.style.transform = 'translateY(0) rotateX(0deg) rotateY(0deg) scale(1)';
          kartOn.classList.remove('maskeli');
          kap.classList.add('kart-acik');
          tiltBasMs = simdi;
          tiltRafId = requestAnimationFrame(tiltDongusu);
        } else if (kartTamamlandi && darbeBasMs > 0) {
          const dSn = (simdi - darbeBasMs) * 0.001;
          if (dSn < 0.36) {
            const p = dSn / 0.36;
            const pulse = 1 + Math.sin(p * PI) * 0.022;
            kartSahne.style.transform = `scale(${pulse.toFixed(4)})`;
          } else {
            kartSahne.style.transform = 'scale(1)';
            darbeBasMs = -1;
          }
        }

        const r = kartRect();
        const cx = r.left + r.width * 0.5;
        const cy = r.top + r.height * 0.5;

        // 1) Faz 1: Yoğun ama yumuşak Kaçkar sis dalgası & ipeksi rüzgâr akımı
        if (tToplan < 1) {
          if (Math.random() < 0.65) {
            sisBulutlari.push({
              x: cx - 180 + Math.random() * 190,
              y: cy + 120 - Math.random() * 180,
              vx: 165 + Math.random() * 130,
              vy: -95 - Math.random() * 75,
              boy: 230 + Math.random() * 180,
              aci: Math.random() * TAU,
              dAci: (Math.random() - 0.5) * 0.65,
              hucre: Math.floor(Math.random() * 4),
              parlak: Math.random() < 0.4,
              maxAlfa: 0.48,
              yas: 0,
              omur: 0.95 + Math.random() * 0.4,
            });
          }
          if (Math.random() < 0.42) {
            ruzgarSeritleri.push({
              x: cx - 260 + Math.random() * 120,
              y: cy + 150 - Math.random() * 190,
              vx: 520 + Math.random() * 240,
              vy: -245 - Math.random() * 110,
              uzunluk: 150 + Math.random() * 140,
              egri: (Math.random() - 0.5) * 48,
              kalinlik: 2.2 + Math.random() * 2.2,
              yas: 0,
              omur: 0.52 + Math.random() * 0.18,
            });
          }
        }

        // 2) Faz 2: Sis kartın ortasından KENARLARA doğru yarılır, büyük 3D yapraklar sahneyi yalar!
        if (tAcil > 0.02 && tAcil < 0.95) {
          // Kenarlara doğru itilen yarılma sisi
          if (Math.random() < 0.58) {
            const taraf = Math.random() < 0.5 ? -1 : 1;
            const aci = (Math.random() - 0.5) * PI + (taraf > 0 ? 0 : PI);
            const rxKenar = r.width * (0.28 + eAcil * 0.42);
            const ryKenar = r.height * (0.28 + eAcil * 0.42);
            sisBulutlari.push({
              x: cx + Math.cos(aci) * rxKenar,
              y: cy + Math.sin(aci) * ryKenar,
              vx: Math.cos(aci) * (150 + Math.random() * 140) + 75,
              vy: Math.sin(aci) * (120 + Math.random() * 110) - 55,
              boy: 190 + Math.random() * 165,
              aci: Math.random() * TAU,
              dAci: (Math.random() - 0.5) * 0.85,
              hucre: Math.floor(Math.random() * 4),
              parlak: Math.random() < 0.42,
              maxAlfa: 0.44 * (1 - eAcil * 0.35),
              yas: 0,
              omur: 0.82 + Math.random() * 0.38,
            });
          }

          // Kartın sol/sağ/üst kenarlarından süzülen altın/hologram kıvılcımlar (ortadaki metni kapatmaz!)
          for (let k = 0; k < 2; k++) {
            const kenarAci = Math.random() * TAU;
            const ex = cx + Math.cos(kenarAci) * (r.width * 0.48 + Math.random() * 28);
            const ey = cy + Math.sin(kenarAci) * (r.height * 0.48 + Math.random() * 28);
            tozlar.push({
              x: ex,
              y: ey,
              vx: Math.cos(kenarAci) * 55 + 45 + Math.random() * 60,
              vy: Math.sin(kenarAci) * 45 - 65 - Math.random() * 75,
              r: 1.4 + Math.random() * 2.4,
              faz: Math.random() * TAU,
              yas: 0,
              omur: 0.85 + Math.random() * 0.65,
              ikincil: Math.random() < 0.38,
            });
          }

          // ORTA PLAN BÜYÜK 3D BLENDER ÇAY YAPRAKLARI (48–74px — kartın kenarlarından sıyrılıp sağ-üste süzülür)
          if (ortaYaprakSayac < 10 && Math.random() < 0.22) {
            ortaYaprakSayac++;
            const sag = ortaYaprakSayac % 2 === 0;
            const lx = sag
              ? r.right - 22 + Math.random() * 42
              : r.left - 34 + Math.random() * 44;
            const ly = r.top + r.height * (0.12 + Math.random() * 0.78);
            yapraklar.push({
              x: lx,
              y: ly,
              vx: (sag ? 175 : 225) + Math.random() * 145,
              vy: -95 - Math.random() * 105,
              slot: ortaYaprakSayac % 4,
              boy: 48 + Math.random() * 26,
              rotZ: Math.random() * TAU,
              rotX: Math.random() * PI,
              dRotZ: (Math.random() - 0.5) * 3.2,
              dRotX: 1.8 + Math.random() * 2.6,
              yas: 0,
              omur: 1.25 + Math.random() * 0.55,
              maxAlfa: 0.94,
              onPlan: false,
            });
          }

          // ÖN PLAN KAHRAMAN (HERO) 3D ÇAY YAPRAKLARI (86–116px — Ghost of Tsushima tarzı sinematik derinlik!)
          if (onPlanYaprakSayac < 4 && tAcil > 0.14 && tAcil < 0.76 && Math.random() < 0.14) {
            onPlanYaprakSayac++;
            const altKose = onPlanYaprakSayac % 2 === 1;
            yapraklar.push({
              x: altKose ? cx - 320 - Math.random() * 80 : cx - 220 + Math.random() * 120,
              y: altKose ? cy + 210 + Math.random() * 70 : cy + 270 + Math.random() * 50,
              vx: 460 + Math.random() * 180,
              vy: -260 - Math.random() * 120,
              slot: (onPlanYaprakSayac + 1) % 4,
              boy: 86 + Math.random() * 30,
              rotZ: -0.5 + Math.random() * 1.1,
              rotX: Math.random() * PI,
              dRotZ: (Math.random() - 0.5) * 2.8,
              dRotX: 2.2 + Math.random() * 2.4,
              yas: 0,
              omur: 1.05 + Math.random() * 0.35,
              maxAlfa: 0.96,
              onPlan: true,
            });
          }

          // İpeksi kavisli rüzgâr şeritleri
          if (Math.random() < 0.28) {
            ruzgarSeritleri.push({
              x: r.left - 80 + Math.random() * 120,
              y: r.bottom - Math.random() * r.height * 0.85,
              vx: 480 + Math.random() * 220,
              vy: -215 - Math.random() * 95,
              uzunluk: 135 + Math.random() * 135,
              egri: (Math.random() - 0.5) * 44,
              kalinlik: 1.8 + Math.random() * 1.8,
              yas: 0,
              omur: 0.46 + Math.random() * 0.16,
            });
          }
        }

        // 3) Faz 3: Kart yerleştikten sonra dış çerçevede çok sakin canlı toz zerreleri (2.2s boyunca)
        if (kartTamamlandi && gecen < 4200 && Math.random() < 0.18) {
          const kenarAci = Math.random() * TAU;
          tozlar.push({
            x: cx + Math.cos(kenarAci) * (r.width * 0.54 + Math.random() * 22),
            y: cy + Math.sin(kenarAci) * (r.height * 0.52 + Math.random() * 22),
            vx: (Math.random() - 0.5) * 24,
            vy: -22 - Math.random() * 28,
            r: 1.2 + Math.random() * 1.8,
            faz: Math.random() * TAU,
            yas: 0,
            omur: 1.1 + Math.random() * 0.6,
            ikincil: Math.random() < 0.4,
          });
        }

        // ── TAM EKRAN ÇİZİM ──
        rctx.clearRect(0, 0, VW, VH);

        const [ar, ag, ab] = isikTon.ana;
        const [ir, ig, ib] = isikTon.ikincil;

        // A) Faz 1 & 2: Kartın arkasından/çekirdeğinden yükselen sıcak altın/hologram ışık çekirdeği
        if (tAcil < 0.98) {
          const guc = tToplan < 1
            ? tToplan * 0.62
            : Math.sin(tAcil * PI) * 0.85;
          rctx.save();
          rctx.globalCompositeOperation = 'lighter';
          const cekirdekR = 160 + eAcil * 170;
          const grad = rctx.createRadialGradient(cx, cy, 12, cx, cy, cekirdekR);
          grad.addColorStop(0, `rgba(${ir},${ig},${ib},${(0.46 * guc).toFixed(3)})`);
          grad.addColorStop(0.42, `rgba(${ar},${ag},${ab},${(0.24 * guc).toFixed(3)})`);
          grad.addColorStop(1, `rgba(${ar},${ag},${ab},0)`);
          rctx.fillStyle = grad;
          rctx.beginPath();
          rctx.arc(cx, cy, cekirdekR, 0, TAU);
          rctx.fill();
          rctx.restore();
        }

        // B) Faz 3: Yerleşme anında dışa genişleyen zarif altın/hologram ışık halkası
        if (kartTamamlandi) {
          const dGecen = (gecen - (TOPLAN_SURE + ACIL_SURE)) * 0.001;
          if (dGecen >= 0 && dGecen < 0.68) {
            const p = dGecen / 0.68;
            const ep = easeOutQuint(p);
            const hAlfa = (1 - p) * 0.52;
            const hw = r.width * (0.52 + ep * 0.34);
            const hh = r.height * (0.52 + ep * 0.28);
            rctx.save();
            rctx.globalCompositeOperation = 'lighter';
            rctx.strokeStyle = `rgba(${ar},${ag},${ab},${hAlfa.toFixed(3)})`;
            rctx.lineWidth = Math.max(1, (1 - p) * 5.5);
            rctx.beginPath();
            rctx.roundRect(cx - hw, cy - hh, hw * 2, hh * 2, 16 + ep * 14);
            rctx.stroke();
            rctx.restore();
          }
        }

        // C) Hacimli FBM Kaçkar sis bulutları
        for (let i = sisBulutlari.length - 1; i >= 0; i--) {
          const b = sisBulutlari[i];
          b.yas += dt;
          if (b.yas >= b.omur) {
            sisBulutlari.splice(i, 1);
            continue;
          }
          const curl = curlRuzgar(b.x, b.y, tSn);
          b.vx += curl.x * 115 * dt;
          b.vy += curl.y * 95 * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.boy += 95 * dt;
          b.aci += b.dAci * dt;

          const p = b.yas / b.omur;
          const temelAlfa = b.parlak ? Math.min(0.24, (b.maxAlfa || 0.45) * 0.55) : (b.maxAlfa || 0.45);
          const alfa = Math.sin(p * PI) * temelAlfa;
          rctx.save();
          if (b.parlak) rctx.globalCompositeOperation = 'lighter';
          rctx.globalAlpha = alfa;
          rctx.translate(b.x, b.y);
          rctx.rotate(b.aci);
          if (sisImg) {
            const sx = (b.hucre % 2) * 256;
            const sy = Math.floor(b.hucre / 2) * 256;
            rctx.drawImage(sisImg, sx, sy, 256, 256, -b.boy / 2, -b.boy / 2, b.boy, b.boy);
          }
          rctx.restore();
        }

        // D) İpeksi kıvrımlı rüzgâr şeritleri
        rctx.save();
        rctx.globalCompositeOperation = 'lighter';
        rctx.lineCap = 'round';
        for (let i = ruzgarSeritleri.length - 1; i >= 0; i--) {
          const s = ruzgarSeritleri[i];
          s.yas += dt;
          if (s.yas >= s.omur) {
            ruzgarSeritleri.splice(i, 1);
            continue;
          }
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          const oran = Math.sin((s.yas / s.omur) * PI);
          const x2 = s.x - s.uzunluk * 0.88;
          const y2 = s.y + s.uzunluk * 0.44;
          const lg = rctx.createLinearGradient(s.x, s.y, x2, y2);
          lg.addColorStop(0, `rgba(${ir},${ig},${ib},0)`);
          lg.addColorStop(0.5, `rgba(${ir},${ig},${ib},${(0.42 * oran).toFixed(3)})`);
          lg.addColorStop(1, `rgba(${ar},${ag},${ab},0)`);
          rctx.strokeStyle = lg;
          rctx.lineWidth = s.kalinlik || 2.2;
          rctx.beginPath();
          rctx.moveTo(s.x, s.y);
          rctx.quadraticCurveTo((s.x + x2) * 0.5, (s.y + y2) * 0.5 + s.egri, x2, y2);
          rctx.stroke();
        }
        rctx.restore();

        // E) Parlayan kıvılcım ve toz zerreleri (additive glow)
        rctx.save();
        rctx.globalCompositeOperation = 'lighter';
        for (let i = tozlar.length - 1; i >= 0; i--) {
          const z = tozlar[i];
          z.yas += dt;
          if (z.yas >= z.omur) {
            tozlar.splice(i, 1);
            continue;
          }
          const curl = curlRuzgar(z.x, z.y, tSn * 1.2);
          z.vx += (28 + curl.x * 130) * dt;
          z.vy += (-18 + curl.y * 115) * dt;
          z.x += z.vx * dt;
          z.y += z.vy * dt;
          const p = z.yas / z.omur;
          const alfa = Math.sin(p * PI) * (0.68 + 0.32 * Math.sin(z.faz + tSn * 12));
          const [tr, tg, tb] = z.ikincil ? isikTon.ikincil : isikTon.ana;
          rctx.fillStyle = `rgba(${tr},${tg},${tb},${alfa.toFixed(3)})`;
          rctx.beginPath();
          rctx.arc(z.x, z.y, z.r, 0, TAU);
          rctx.fill();
        }
        rctx.restore();

        // F) 3D Blender Çay Yaprakları (önce orta plan, sonra büyük ön plan kahraman yapraklar!)
        for (let katman = 0; katman < 2; katman++) {
          const onPlanKatman = katman === 1;
          for (let i = yapraklar.length - 1; i >= 0; i--) {
            const y = yapraklar[i];
            if (y.onPlan !== onPlanKatman) continue;
            if (katman === 0 || onPlanKatman) {
              y.yas += dt;
              if (y.yas >= y.omur) {
                yapraklar.splice(i, 1);
                continue;
              }
              const curl = curlRuzgar(y.x, y.y, tSn);
              const ruzgarCarpan = y.onPlan ? 0.55 : 1.0;
              y.vx += (55 + curl.x * 195) * ruzgarCarpan * dt;
              y.vy += (-18 + curl.y * 165) * ruzgarCarpan * dt;
              y.x += y.vx * dt;
              y.y += y.vy * dt;
              y.rotZ += y.dRotZ * dt;
              y.rotX += y.dRotX * dt;
            }
            const p = y.yas / y.omur;
            const gir = Math.min(1, p / 0.16);
            const cik = p > 0.68 ? Math.max(0, 1 - (p - 0.68) / 0.32) : 1;
            yaprakCiz(rctx, y, gir * cik * y.maxAlfa);
          }
        }

        if (gecen < 4400 || sisBulutlari.length > 0 || yapraklar.length > 0 || tozlar.length > 0 || ruzgarSeritleri.length > 0) {
          sisRafId = requestAnimationFrame(dongu);
        } else {
          sisRafId = null;
          ruzgarCanvas.remove();
        }
      };

      sisRafId = requestAnimationFrame(dongu);
    };

    const kartiAc = () => {
      kap.classList.add('asama-kart');
      if (azaltilmis) {
        ruzgarCanvas.remove();
        kartSahne.style.opacity = '1';
        kartSahne.style.transform = 'none';
        kap.classList.add('kart-acik');
        ses?.sans?.(meta.pozitif);
        zamanla(geriSayimiBaslat, 250);
        return;
      }
      ses?.kartSec?.();
      materyalizasyonBaslat();
      zamanla(() => ses?.sans?.(meta.pozitif), 720);
      zamanla(geriSayimiBaslat, 1950);
    };

    zamanla(kartiAc, 60);
  });
}
