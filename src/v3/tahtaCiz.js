import * as THREE from 'three';
import { T, D, S, C, IC, KARELER, kare } from './tahtaVeri.js';

const PI = Math.PI;
const FONT = '"Segoe UI", "Montserrat", "Trebuchet MS", Arial, sans-serif';

// ---------- Yardimci renk, metin ve doku fonksiyonlari ----------

function hexRgb(hex) {
  const n = parseInt((hex || '#667780').replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgba(hex, a) {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

function mixHex(hex, target, t) {
  const [r1, g1, b1] = hexRgb(hex);
  const [r2, g2, b2] = hexRgb(target);
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);
  return `rgb(${r},${g},${b})`;
}

function trUpper(str) {
  return String(str || '').trim().toLocaleUpperCase('tr-TR');
}

function formatPrice(fiyat) {
  if (typeof fiyat === 'number') return fiyat > 0 ? (fiyat >= 1000 ? `${+(fiyat / 1000).toFixed(2)}M` : `${fiyat}K`) : '';
  return trUpper(fiyat);
}

function defaultArsa(veri) {
  if (veri.arsa) return veri.arsa;
  if (veri.tur === 'gezi') return '#395a73';
  if (veri.tur === 'sans') return '#453e59';
  if (veri.tur === 'vergi') return '#3f494f';
  return veri.renk ? mixHex(veri.renk, '#2b3336', 0.45) : '#4b5a5c';
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function makeTex(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 16;
  return tex;
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function drawSubtleGrain(ctx, x0, y0, w, h, seed, step = 6, lightA = 0.022, darkA = 0.028) {
  let s = (seed * 2654435761 + 1013904223) >>> 0;
  for (let y = y0; y < y0 + h; y += step) {
    for (let x = x0; x < x0 + w; x += step) {
      s = (Math.imul(s ^ (s >>> 13), 1274126177) + 1442695041) >>> 0;
      const v = (s >>> 24) & 255;
      if (v > 210) {
        ctx.fillStyle = `rgba(242,238,224,${lightA})`;
        ctx.fillRect(x, y, step, step);
      } else if (v < 45) {
        ctx.fillStyle = `rgba(8,14,16,${darkA})`;
        ctx.fillRect(x, y, step, step);
      }
    }
  }
}

function splitSideName(upperName) {
  const words = upperName.split(/\s+/).filter(Boolean);
  if (words.length === 2) return words;
  if (words.length >= 3) {
    const mid = Math.ceil(words.length / 2);
    return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
  }
  return [upperName];
}

function fitFontSize(ctx, lines, maxW, maxSize, minSize, weight = 800) {
  let size = maxSize;
  while (size > minSize) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    if (lines.every(line => ctx.measureText(line).width <= maxW)) break;
    size -= 2;
  }
  return size;
}

function drawCenteredText(ctx, lines, cx, cy, size, weight, color, lineGap = size * 1.06) {
  ctx.save();
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  const totalH = (lines.length - 1) * lineGap;
  const startY = cy - totalH / 2 + size * 0.04;
  lines.forEach((line, idx) => ctx.fillText(line, cx, startY + idx * lineGap));
  ctx.restore();
}

function buildSoftEmissiveCanvas(srcCanvas) {
  const [ec, eg] = makeCanvas(srcCanvas.width, srcCanvas.height);
  eg.fillStyle = '#000000';
  eg.fillRect(0, 0, ec.width, ec.height);
  eg.globalAlpha = 0.92;
  eg.drawImage(srcCanvas, 0, 0);
  // Sicak mat parca tonu (gece modunda parlama/neon olmadan yumusak okunurluk)
  eg.globalCompositeOperation = 'multiply';
  eg.globalAlpha = 1;
  eg.fillStyle = '#f2e6cf';
  eg.fillRect(0, 0, ec.width, ec.height);
  eg.globalCompositeOperation = 'source-over';
  return ec;
}

// ---------- Yan Kare Arsa Ikonlari (Flat 2D, Sakin Mat, Uzaktan Net) ----------

function drawFortuneWheel(ctx, cx, cy, radius) {
  const segColors = [
    '#c2614f', '#cea049', '#5a9464', '#4a8ca3',
    '#846ba6', '#cb8146', '#679976', '#567ca3',
  ];
  const n = segColors.length;
  const step = (PI * 2) / n;

  ctx.save();
  ctx.translate(cx, cy);

  // Alt yumusak golge diski
  ctx.fillStyle = 'rgba(10, 14, 20, 0.30)';
  ctx.beginPath();
  ctx.arc(0, 10, radius + 12, 0, PI * 2);
  ctx.fill();

  // 8 dilimli sakin mat cark
  for (let i = 0; i < n; i++) {
    const a0 = -PI / 2 + i * step - step / 2;
    const a1 = a0 + step;
    ctx.fillStyle = segColors[i];
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius - 10, a0, a1);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#1b2328';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a0) * (radius - 10), Math.sin(a0) * (radius - 10));
    ctx.stroke();
  }

  // Dis mat fildisi halka + cark civileri
  ctx.strokeStyle = '#dbd3bf';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(0, 0, radius - 4, 0, PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#1a2227';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, radius + 5, 0, PI * 2);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, radius - 13, 0, PI * 2);
  ctx.stroke();

  for (let i = 0; i < n; i++) {
    const a = -PI / 2 + i * step;
    const px = Math.cos(a) * (radius - 4);
    const py = Math.sin(a) * (radius - 4);
    ctx.fillStyle = '#252f36';
    ctx.beginPath();
    ctx.arc(px, py, 5.5, 0, PI * 2);
    ctx.fill();
  }

  // Merkez gobek + soru isareti
  ctx.fillStyle = '#e4ddcc';
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1a2227';
  ctx.lineWidth = 6;
  ctx.stroke();

  drawCenteredText(ctx, ['?'], 0, 2, 72, 900, '#182126');

  // Ust ibre ucgeni
  ctx.fillStyle = '#c85443';
  ctx.strokeStyle = '#1a2227';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -radius + 26);
  ctx.lineTo(-22, -radius - 18);
  ctx.lineTo(22, -radius - 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawTaxReceipt(ctx, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);

  // Sakin yuvarlak rozet altligi
  ctx.fillStyle = 'rgba(14, 20, 24, 0.28)';
  ctx.beginPath();
  ctx.arc(0, 8, 166, 0, PI * 2);
  ctx.fill();

  ctx.fillStyle = '#2e383e';
  ctx.beginPath();
  ctx.arc(0, 0, 162, 0, PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220, 214, 198, 0.26)';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Tirtikli makbuz kagidi
  const rw = 176, rh = 216;
  const left = -rw / 2, top = -rh / 2;
  ctx.fillStyle = '#e0d8c5';
  ctx.strokeStyle = '#182126';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(left + 12, top);
  ctx.lineTo(left + rw - 12, top);
  ctx.quadraticCurveTo(left + rw, top, left + rw, top + 12);
  ctx.lineTo(left + rw, top + rh - 16);
  const teeth = 6;
  const tw = rw / teeth;
  for (let i = teeth - 1; i >= 0; i--) {
    ctx.lineTo(left + i * tw + tw * 0.5, top + rh);
    ctx.lineTo(left + i * tw, top + rh - 16);
  }
  ctx.lineTo(left, top + 12);
  ctx.quadraticCurveTo(left, top, left + 12, top);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Makbuz ust seridi
  ctx.fillStyle = '#5a6a73';
  ctx.fillRect(left + 18, top + 22, rw - 36, 24);

  // Vektor '%' vergi simgesi (sol orta)
  ctx.strokeStyle = '#1c272e';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-48, 22);
  ctx.lineTo(-4, -34);
  ctx.stroke();
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(-44, -22, 13, 0, PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-8, 12, 13, 0, PI * 2);
  ctx.stroke();

  // Sagda temiz hesap satirlari
  ctx.fillStyle = '#6c777c';
  ctx.fillRect(14, -30, 54, 11);
  ctx.fillRect(14, -8, 46, 11);
  ctx.fillRect(14, 14, 54, 11);

  // Alt ayirici cizgi + mat kirmizi vergi muhru
  ctx.fillStyle = '#9e9786';
  ctx.fillRect(left + 20, 44, rw - 40, 5);
  ctx.fillStyle = '#5c676e';
  ctx.fillRect(left + 22, 62, 62, 14);

  ctx.save();
  ctx.translate(46, 62);
  ctx.fillStyle = '#b54c42';
  ctx.beginPath();
  ctx.arc(0, 0, 32, 0, PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1a2227';
  ctx.lineWidth = 4.5;
  ctx.stroke();
  ctx.strokeStyle = '#e4ddcc';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, 21, 0, PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#e4ddcc';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawGeziEmblem(ctx, ikon, cx, cy) {
  const r = 162;
  ctx.save();
  ctx.translate(cx, cy);

  // Alt yumusak golge
  ctx.fillStyle = 'rgba(10, 16, 20, 0.30)';
  ctx.beginPath();
  ctx.arc(0, 10, r + 10, 0, PI * 2);
  ctx.fill();

  // Yuvarlak rozet icini kirp
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r - 6, 0, PI * 2);
  ctx.clip();

  if (ikon === 'liman') {
    // Karadeniz gece-mavi gokyuzu + katmanli dalgalar
    ctx.fillStyle = '#27485c';
    ctx.fillRect(-r, -r, r * 2, r * 2);

    ctx.fillStyle = '#386e8a';
    ctx.beginPath();
    ctx.moveTo(-r, 42);
    ctx.quadraticCurveTo(-80, 22, 0, 42);
    ctx.quadraticCurveTo(80, 62, r, 42);
    ctx.lineTo(r, r);
    ctx.lineTo(-r, r);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#4e89a6';
    ctx.beginPath();
    ctx.moveTo(-r, 82);
    ctx.quadraticCurveTo(-70, 64, 0, 82);
    ctx.quadraticCurveTo(70, 100, r, 82);
    ctx.lineTo(r, r);
    ctx.lineTo(-r, r);
    ctx.closePath();
    ctx.fill();

    // Kalin, net flat capa silueti
    ctx.strokeStyle = '#e4ddcc';
    ctx.fillStyle = '#e4ddcc';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.arc(0, -82, 22, 0, PI * 2);
    ctx.lineWidth = 13;
    ctx.stroke();

    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(0, -58);
    ctx.lineTo(0, 76);
    ctx.moveTo(-48, -32);
    ctx.lineTo(48, -32);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 16, 74, 0.18 * PI, 0.82 * PI);
    ctx.stroke();

    // Capa uclari
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * 66, 54);
      ctx.lineTo(dir * 92, 42);
      ctx.lineTo(dir * 72, 78);
      ctx.closePath();
      ctx.fill();
    }
  } else if (ikon === 'kale') {
    // Zil Kale: sakin aksam mavisi + yesil kayalik + tas kule
    ctx.fillStyle = '#294354';
    ctx.fillRect(-r, -r, r * 2, r * 2);

    // Kayalik yesil tepe
    ctx.fillStyle = '#365c41';
    ctx.beginPath();
    ctx.moveTo(-r, 128);
    ctx.quadraticCurveTo(-50, 42, 0, 56);
    ctx.quadraticCurveTo(55, 68, r, 112);
    ctx.lineTo(r, r);
    ctx.lineTo(-r, r);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#294732';
    ctx.beginPath();
    ctx.moveTo(-r, 148);
    ctx.quadraticCurveTo(0, 82, r, 138);
    ctx.lineTo(r, r);
    ctx.lineTo(-r, r);
    ctx.closePath();
    ctx.fill();

    // Tas burc govdesi + mazgallar
    ctx.fillStyle = '#ded7c4';
    ctx.strokeStyle = '#1a2328';
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-76, 86);
    ctx.lineTo(-64, -76);
    ctx.lineTo(-36, -76);
    ctx.lineTo(-36, -50);
    ctx.lineTo(-14, -50);
    ctx.lineTo(-14, -84);
    ctx.lineTo(14, -84);
    ctx.lineTo(14, -50);
    ctx.lineTo(36, -50);
    ctx.lineTo(36, -76);
    ctx.lineTo(64, -76);
    ctx.lineTo(76, 86);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sag yan hafif golge derinligi
    ctx.fillStyle = 'rgba(28, 38, 44, 0.16)';
    ctx.beginPath();
    ctx.moveTo(14, -84);
    ctx.lineTo(14, -50);
    ctx.lineTo(36, -50);
    ctx.lineTo(36, -76);
    ctx.lineTo(64, -76);
    ctx.lineTo(76, 86);
    ctx.lineTo(14, 86);
    ctx.closePath();
    ctx.fill();

    // Kemerli kale kapisi + gozetleme mazgali
    ctx.fillStyle = '#22313a';
    ctx.beginPath();
    ctx.moveTo(-24, 86);
    ctx.lineTo(-24, 34);
    ctx.arc(0, 34, 24, PI, 0);
    ctx.lineTo(24, 86);
    ctx.closePath();
    ctx.fill();

    ctx.fillRect(-9, -28, 18, 28);
  } else if (ikon === 'selale') {
    // Palovit Selalesi: bazalt kayaliklar + dusen su seritleri + sis halkasi
    ctx.fillStyle = '#254352';
    ctx.fillRect(-r, -r, r * 2, r * 2);

    // Sol ve sag bazalt kayaliklar
    ctx.fillStyle = '#364a52';
    ctx.beginPath();
    ctx.moveTo(-r, -96);
    ctx.lineTo(-42, -96);
    ctx.lineTo(-56, 86);
    ctx.lineTo(-r, 86);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#2b3d45';
    ctx.beginPath();
    ctx.moveTo(46, -80);
    ctx.lineTo(r, -80);
    ctx.lineTo(r, 86);
    ctx.lineTo(58, 86);
    ctx.closePath();
    ctx.fill();

    // Kayalik ustunde iki sade cam silueti
    ctx.fillStyle = '#487852';
    for (const [tx, ty, th] of [[-96, -94, 58], [94, -78, 54]]) {
      ctx.beginPath();
      ctx.moveTo(tx, ty - th);
      ctx.lineTo(tx - 24, ty);
      ctx.lineTo(tx + 24, ty);
      ctx.closePath();
      ctx.fill();
    }

    // Alt gol + sis halkalari
    ctx.fillStyle = '#3a6f85';
    ctx.fillRect(-r, 72, r * 2, r);

    // Selale su sutunlari
    ctx.fillStyle = '#c8dde3';
    roundRectPath(ctx, -46, -98, 92, 184, 14);
    ctx.fill();

    ctx.fillStyle = '#e3eef0';
    roundRectPath(ctx, -32, -98, 22, 178, 8);
    ctx.fill();
    roundRectPath(ctx, 8, -98, 20, 178, 8);
    ctx.fill();

    // Sis bulutlari ve dalga halkalari
    ctx.fillStyle = '#dce8eb';
    for (const [mx, my, mr] of [[-42, 82, 26], [0, 88, 32], [44, 82, 24]]) {
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(227, 238, 240, 0.55)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(0, 114, 96, 18, 0, 0, PI * 2);
    ctx.stroke();
  } else {
    // Ayder Yaylasi: Kackar cift zirve + kar + yesil yayla cayiri + bulut
    ctx.fillStyle = '#2d5268';
    ctx.fillRect(-r, -r, r * 2, r * 2);

    // Sakin yayla bulutu
    ctx.fillStyle = 'rgba(226, 232, 226, 0.72)';
    ctx.beginPath();
    ctx.arc(54, -84, 22, 0, PI * 2);
    ctx.arc(78, -80, 18, 0, PI * 2);
    ctx.arc(32, -78, 16, 0, PI * 2);
    ctx.fill();

    // Arka sag zirve
    ctx.fillStyle = '#476675';
    ctx.beginPath();
    ctx.moveTo(-24, 92);
    ctx.lineTo(54, -46);
    ctx.lineTo(146, 92);
    ctx.closePath();
    ctx.fill();

    // Arka kar sapkasi
    ctx.fillStyle = '#d4d0c2';
    ctx.beginPath();
    ctx.moveTo(54, -46);
    ctx.lineTo(28, 0);
    ctx.lineTo(48, -10);
    ctx.lineTo(64, 4);
    ctx.lineTo(84, -2);
    ctx.closePath();
    ctx.fill();

    // On ana Kackar zirvesi
    ctx.fillStyle = '#385463';
    ctx.beginPath();
    ctx.moveTo(-148, 96);
    ctx.lineTo(-34, -86);
    ctx.lineTo(74, 96);
    ctx.closePath();
    ctx.fill();

    // Ana kar sapkasi
    ctx.fillStyle = '#e5dfd0';
    ctx.beginPath();
    ctx.moveTo(-34, -86);
    ctx.lineTo(-68, -28);
    ctx.lineTo(-42, -40);
    ctx.lineTo(-22, -20);
    ctx.lineTo(2, -32);
    ctx.closePath();
    ctx.fill();

    // On yesil yayla cayirlari
    ctx.fillStyle = '#4f8554';
    ctx.beginPath();
    ctx.moveTo(-r, 76);
    ctx.quadraticCurveTo(-50, 44, 24, 78);
    ctx.quadraticCurveTo(96, 108, r, 72);
    ctx.lineTo(r, r);
    ctx.lineTo(-r, r);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#3b6b43';
    ctx.beginPath();
    ctx.moveTo(-r, 112);
    ctx.quadraticCurveTo(0, 76, r, 108);
    ctx.lineTo(r, r);
    ctx.lineTo(-r, r);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();

  // Mat fildisi rozet cercevesi + koyu dis cizgi
  ctx.strokeStyle = '#dad3c0';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(0, 0, r - 2, 0, PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#182126';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, r + 4, 0, PI * 2);
  ctx.stroke();

  ctx.restore();
}

// ---------- 28 Yan Kare (640 x 1080 — 3 Bolgeli Business Tour Mimarisi) ----------

function drawSideTile(g, veri, idx) {
  const W = 640, H = 1080;
  const PAD = 10;
  const IW = W - PAD * 2;
  const RIBBON_Y = 532;
  const RIBBON_H = 30;
  const NAME_Y = 566;
  const PRICE_Y = 820;

  // Dis kart cercevesi
  g.fillStyle = '#182024';
  g.fillRect(0, 0, W, H);

  // ===== BOLGE 1: UST 0%..52% (3B YAPI ARSASI / PLOT ALANI) =====
  const arsa = defaultArsa(veri);
  const plotGrad = g.createLinearGradient(0, PAD, 0, RIBBON_Y);
  plotGrad.addColorStop(0, mixHex(arsa, '#0e1518', 0.16));
  plotGrad.addColorStop(0.55, arsa);
  plotGrad.addColorStop(1, mixHex(arsa, '#e8e2cf', 0.08));
  g.fillStyle = plotGrad;
  g.fillRect(PAD, PAD, IW, RIBBON_Y - PAD);
  drawSubtleGrain(g, PAD, PAD, IW, RIBBON_Y - PAD, idx + 37, 6, 0.02, 0.026);

  // Ic gomulu yapi arsasi pedi (gelecek 3B ev/otel/simge yerlesim alani)
  const px = 44, py = 44, pw = W - 88, ph = RIBBON_Y - 76;
  g.save();
  roundRectPath(g, px, py, pw, ph, 22);
  g.fillStyle = 'rgba(12, 18, 21, 0.15)';
  g.fill();

  if (veri.tur === 'mulk') {
    // Mimarisi net kesikli yapi pedi cercevesi + 4 kose yerlesim isareti
    g.strokeStyle = 'rgba(14, 22, 26, 0.40)';
    g.lineWidth = 6;
    g.setLineDash([28, 16]);
    g.stroke();
    g.setLineDash([]);

    // 4 kose L-dirsek isaretleri
    const len = 36, ins = 18;
    g.strokeStyle = 'rgba(235, 228, 210, 0.24)';
    g.lineWidth = 6;
    g.lineCap = 'round';
    const corners = [
      [px + ins, py + ins, 1, 1],
      [px + pw - ins, py + ins, -1, 1],
      [px + ins, py + ph - ins, 1, -1],
      [px + pw - ins, py + ph - ins, -1, -1],
    ];
    for (const [cx, cy, dx, dy] of corners) {
      g.beginPath();
      g.moveTo(cx + dx * len, cy);
      g.lineTo(cx, cy);
      g.lineTo(cx, cy + dy * len);
      g.stroke();
    }

    // Merkezde cok hafif 3B bina temel nisan noktasi
    const midX = W / 2;
    const midY = py + ph / 2 + 6;
    g.strokeStyle = 'rgba(235, 228, 210, 0.14)';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(midX - 24, midY);
    g.lineTo(midX + 24, midY);
    g.moveTo(midX, midY - 24);
    g.lineTo(midX, midY + 24);
    g.stroke();
  } else {
    g.strokeStyle = 'rgba(14, 22, 26, 0.28)';
    g.lineWidth = 5;
    g.stroke();
  }
  g.restore();

  // Gezi, Sans ve Vergi kareleri icin temiz 2B orta amblem
  const iconCx = W / 2;
  const iconCy = py + ph / 2;
  if (veri.tur === 'sans') {
    drawFortuneWheel(g, iconCx, iconCy + 4, 164);
  } else if (veri.tur === 'vergi') {
    drawTaxReceipt(g, iconCx, iconCy + 2);
  } else if (veri.tur === 'gezi') {
    drawGeziEmblem(g, veri.ikon, iconCx, iconCy + 2);
  }

  // Renk grubu ayirici serit (y = 532..562, 30px solid mat renk)
  const ribbonColor = veri.renk || '#6a7c85';
  g.fillStyle = ribbonColor;
  g.fillRect(PAD, RIBBON_Y, IW, RIBBON_H);
  g.fillStyle = 'rgba(255, 252, 240, 0.18)';
  g.fillRect(PAD, RIBBON_Y, IW, 4);
  g.fillStyle = '#182024';
  g.fillRect(PAD, RIBBON_Y + RIBBON_H, IW, 4);

  // ===== BOLGE 2: ORTA 52%..76% (YER ADI KARTI — SICAK MAT PARSOMEN) =====
  g.fillStyle = '#d7d0be';
  g.fillRect(PAD, NAME_Y, IW, PRICE_Y - NAME_Y);

  // Ustte cok hafif derinlik golgesi + altta tas-gri ayirici cizgi
  g.fillStyle = 'rgba(20, 28, 32, 0.08)';
  g.fillRect(PAD, NAME_Y, IW, 8);
  g.fillStyle = '#9c9480';
  g.fillRect(PAD, PRICE_Y - 5, IW, 5);

  const upperName = trUpper(veri.ad);
  const nameLines = splitSideName(upperName);
  const maxTextW = Math.round(W * 0.86); // 550px
  const nameMaxSize = nameLines.length > 1 ? 96 : 108;
  const nameSize = fitFontSize(g, nameLines, maxTextW, nameMaxSize, 52, 800);
  const nameCy = NAME_Y + (PRICE_Y - 5 - NAME_Y) / 2;
  drawCenteredText(g, nameLines, W / 2, nameCy, nameSize, 800, '#141c20', Math.round(nameSize * 1.06));

  // ===== BOLGE 3: ALT 76%..100% (SAHIPSIZDE TEMIZ / SAHIPLIDE CANLI KIRA) =====
  drawSideBottomBand(g, veri, null);
}
function formatRent(tutar) {
  const n = Math.round(Number(tutar) || 0);
  if (n <= 0) return '0';
  if (n >= 1000) {
    const m = n / 1000;
    return `${Number.isInteger(m) ? m : +m.toFixed(2)}M`;
  }
  return `${n}K`;
}

function drawSideBottomBand(g, veri, durum = null) {
  const W = 640, H = 1080, PAD = 10;
  const IW = W - PAD * 2;
  const PRICE_Y = 820;
  const botH = H - PAD - PRICE_Y;
  const priceCy = PRICE_Y + botH / 2;
  const maxTextW = Math.round(W * 0.86);
  const ribbonColor = veri.renk || '#6a7c85';

  if (veri.tur === 'sans') {
    const sansGrad = g.createLinearGradient(0, PRICE_Y, 0, H - PAD);
    sansGrad.addColorStop(0, '#cfc7dc');
    sansGrad.addColorStop(1, '#bfb4cf');
    g.fillStyle = sansGrad;
    g.fillRect(PAD, PRICE_Y, IW, botH);

    g.fillStyle = rgba(ribbonColor, 0.55);
    g.fillRect(PAD, PRICE_Y, IW, 5);

    const sSize = fitFontSize(g, ['ŞANS KARTI'], maxTextW, 86, 52, 900);
    drawCenteredText(g, ['ŞANS KARTI'], W / 2, priceCy, sSize, 900, '#1c1829');
    return;
  }

  if (veri.tur === 'vergi') {
    const priceGrad = g.createLinearGradient(0, PRICE_Y, 0, H - PAD);
    priceGrad.addColorStop(0, '#e4ddcc');
    priceGrad.addColorStop(0.85, '#e2dac8');
    priceGrad.addColorStop(1, '#d5ccb8');
    g.fillStyle = priceGrad;
    g.fillRect(PAD, PRICE_Y, IW, botH);

    const priceText = formatPrice(veri.fiyat);
    if (priceText) {
      const pSize = fitFontSize(g, [priceText], maxTextW, 114, 64, 900);
      drawCenteredText(g, [priceText], W / 2, priceCy, pSize, 900, '#1a2429');
    }
    return;
  }

  const sahipli = Boolean(durum?.sahipli);
  const ozelBolge = Boolean(durum?.ozelBolge);
  const festCarpan = Number(durum?.festivalCarpan) > 1 ? Number(durum.festivalCarpan) : 1;
  const kesinti = Boolean(durum?.kesinti);
  const sahipRenk = durum?.sahipRenk || ribbonColor;
  const toplamCarpan = (ozelBolge ? 2 : 1) * festCarpan;

  if (!sahipli) {
    // Business Tour stili: Sahipsiz karede alt serit tamamen temiz kalir (x2 suslemesi yerde 3D bayrak/flama!)
    const cleanGrad = g.createLinearGradient(0, PRICE_Y, 0, H - PAD);
    cleanGrad.addColorStop(0, '#e0d9c7');
    cleanGrad.addColorStop(1, '#d2cab6');
    g.fillStyle = cleanGrad;
    g.fillRect(PAD, PRICE_Y, IW, botH);
    return;
  }

  // Sahipli kare: sahibinin rengiyle vurgulu alt serit + CANLI GUNCEL KIRA!
  const festivalVar = festCarpan > 1;
  const ozelVar = ozelBolge && !festivalVar;
  const grad = g.createLinearGradient(0, PRICE_Y, 0, H - PAD);
  if (kesinti) {
    grad.addColorStop(0, '#3a4a54');
    grad.addColorStop(1, '#26323a');
  } else if (festivalVar) {
    // Cay Festivali: yuksek kontrastli koyu bordo-kirmizi + altin cerceve (x2 / x4 aninda belli olur!)
    grad.addColorStop(0, '#8b1e16');
    grad.addColorStop(0.55, '#69120e');
    grad.addColorStop(1, '#470a08');
  } else if (ozelVar) {
    // Ozel x2 Senlik Bolgesi (sahipli): yuksek kontrastli koyu zumrut + altin vurgu
    grad.addColorStop(0, '#165a44');
    grad.addColorStop(0.55, '#0f3f30');
    grad.addColorStop(1, '#092a20');
  } else {
    grad.addColorStop(0, mixHex(sahipRenk, '#f2ecdc', 0.72));
    grad.addColorStop(1, mixHex(sahipRenk, '#dfd5be', 0.62));
  }
  g.fillStyle = grad;
  g.fillRect(PAD, PRICE_Y, IW, botH);

  // Ustte sahip rengi seridi (festival/ozel bolgede altin cizgili)
  g.fillStyle = kesinti ? '#5d8fa8' : (toplamCarpan > 1 ? '#f0c451' : sahipRenk);
  g.fillRect(PAD, PRICE_Y, IW, toplamCarpan > 1 ? 14 : 16);
  if (toplamCarpan > 1 && !kesinti) {
    // Ic altin cerceve ile ekstra kontrast
    g.strokeStyle = 'rgba(255, 222, 128, 0.85)';
    g.lineWidth = 7;
    g.strokeRect(PAD + 7, PRICE_Y + 7, IW - 14, botH - 14);
  } else {
    g.fillStyle = 'rgba(18, 24, 28, 0.25)';
    g.fillRect(PAD, PRICE_Y + 16, IW, 4);
  }

  if (kesinti) {
    drawCenteredText(g, ['⚡ KESİNTİ'], W / 2, priceCy + 8, 76, 900, '#d5ecfa');
    return;
  }

  const kiraMetin = formatRent(durum.kira);
  if (toplamCarpan > 1) {
    // Ustte parlak altin carpan etiketi, altta cok net yuksek kontrastli beyaz-altin kira!
    const rozetMetin = festivalVar
      ? `★ ×${toplamCarpan} FESTİVAL`
      : '★ ×2 ŞENLİK';
    drawCenteredText(g, [rozetMetin], W / 2, PRICE_Y + 58, 44, 900, '#ffe182');
    const pSize = fitFontSize(g, [kiraMetin], maxTextW - 24, 124, 68, 900);
    g.save();
    g.font = `900 ${pSize}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 10;
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(15, 6, 4, 0.85)';
    g.strokeText(kiraMetin, W / 2, PRICE_Y + 160);
    g.fillStyle = '#fff9e6';
    g.fillText(kiraMetin, W / 2, PRICE_Y + 160);
    g.restore();
  } else {
    const pSize = fitFontSize(g, [kiraMetin], maxTextW, 124, 68, 900);
    drawCenteredText(g, [kiraMetin], W / 2, priceCy + 8, pSize, 900, '#141c20');
  }
}

// ---------- 4 Kose Karesi (1024 x 1024, -PI/4 Oyuncuya Tam Yatay) ----------

function drawCornerTile(g, veri, idx) {
  const W = 1024, H = 1024;
  const PAD = 12;

  const palettes = {
    0: { c0: '#2d4b52', c1: '#192d33', accent: veri.renk || '#d48244' }, // Baslangic
    8: { c0: '#26452b', c1: '#182e1d', accent: veri.renk || '#498c46' }, // Ormanlik Alan
    16: { c0: '#3a3530', c1: '#24211e', accent: veri.renk || '#c45643' }, // Cay Festivali
    24: { c0: '#2a353d', c1: '#1c242b', accent: veri.renk || '#4e8bb5' }, // Havalimani
  };
  const pal = palettes[idx] || palettes[0];

  // Dis kart cercevesi
  g.fillStyle = '#182024';
  g.fillRect(0, 0, W, H);

  g.save();
  g.beginPath();
  g.rect(PAD, PAD, W - PAD * 2, H - PAD * 2);
  g.clip();

  // Sakin mat radyal zemin + ince doku
  const bg = g.createRadialGradient(W / 2, H / 2, 48, W / 2, H / 2, 700);
  bg.addColorStop(0, pal.c0);
  bg.addColorStop(1, pal.c1);
  g.fillStyle = bg;
  g.fillRect(PAD, PAD, W - PAD * 2, H - PAD * 2);
  drawSubtleGrain(g, PAD, PAD, W - PAD * 2, H - PAD * 2, idx + 71, 8, 0.018, 0.025);

  // Ince ic mimari cerceve
  g.strokeStyle = 'rgba(226, 218, 198, 0.12)';
  g.lineWidth = 4;
  g.strokeRect(28, 28, W - 56, H - 56);

  // Koseler 8, 16, 24 tam kare 3B yapilar + ust baslik ile doluyor; zemin temiz kalir
  if (idx !== 0) {
    g.restore();
    return;
  }

  // Kose 0 (BASLANGIC) icerigini kameraya tam yatay (-45 deg) ciz
  g.save();
  g.translate(W / 2, H / 2);
  g.rotate(-PI / 4);

  // ===== KOSE 0: BASLANGIC (Cay bardagi zemin isareti + yon oku) =====
  g.fillStyle = 'rgba(12, 22, 26, 0.22)';
  g.beginPath();
  g.arc(0, -118, 222, 0, PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(224, 216, 196, 0.22)';
  g.lineWidth = 6;
  g.setLineDash([24, 16]);
  g.stroke();
  g.setLineDash([]);

  // Ince belli cay bardagi zemin amblemi
  g.save();
  g.translate(0, -122);
  // Cay dolumu
  g.fillStyle = '#c46c36';
  g.beginPath();
  g.moveTo(-40, -24);
  g.bezierCurveTo(-30, 6, -58, 42, -44, 78);
  g.lineTo(44, 78);
  g.bezierCurveTo(58, 42, 30, 6, 40, -24);
  g.closePath();
  g.fill();

  // Bardak dis cizgisi
  g.strokeStyle = '#e4ddcc';
  g.lineWidth = 10;
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(-56, -74);
  g.lineTo(56, -74);
  g.bezierCurveTo(46, -24, 28, 0, 44, 38);
  g.bezierCurveTo(58, 66, 52, 82, 40, 86);
  g.lineTo(-40, 86);
  g.bezierCurveTo(-52, 82, -58, 66, -44, 38);
  g.bezierCurveTo(-28, 0, -46, -24, -56, -74);
  g.closePath();
  g.stroke();

  // Cay tabagi
  g.lineWidth = 9;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-88, 102);
  g.quadraticCurveTo(0, 120, 88, 102);
  g.stroke();

  // Buhar cizgileri
  g.strokeStyle = 'rgba(228, 221, 204, 0.62)';
  g.lineWidth = 7;
  for (const sx of [-20, 18]) {
    g.beginPath();
    g.moveTo(sx, -96);
    g.quadraticCurveTo(sx - 14, -122, sx + 8, -142);
    g.stroke();
  }
  g.restore();

  // Oyun akisi yon oku (1. kareye - sol-yukari -X yonune bakar)
  g.save();
  g.translate(-268, -22);
  g.rotate(-3 * PI / 4);
  g.fillStyle = pal.accent;
  g.strokeStyle = '#182126';
  g.lineWidth = 6;
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(56, 0);
  g.lineTo(2, -40);
  g.lineTo(2, -16);
  g.lineTo(-54, -16);
  g.lineTo(-54, 16);
  g.lineTo(2, 16);
  g.lineTo(2, 40);
  g.closePath();
  g.fill();
  g.stroke();
  g.restore();

  // ===== ON-ALT PARSOMEN BASLIK SERIDI (y' = +245, Sadece Baslangic Kosesi) =====
  // Ust renk vurgu seridi
  g.fillStyle = '#182024';
  g.fillRect(-620, 134, 1240, 6);
  g.fillStyle = pal.accent;
  g.fillRect(-620, 140, 1240, 22);
  g.fillStyle = '#182024';
  g.fillRect(-620, 162, 1240, 6);

  // Sicak mat parsomen seridi (y' = 168..322, merkez y' = 245)
  const banGrad = g.createLinearGradient(0, 168, 0, 322);
  banGrad.addColorStop(0, '#e0d9c8');
  banGrad.addColorStop(1, '#d3cbb7');
  g.fillStyle = banGrad;
  g.fillRect(-620, 168, 1240, 154);

  // Alt ayirici + koyu on kose ucu
  g.fillStyle = '#182024';
  g.fillRect(-620, 322, 1240, 7);
  g.fillStyle = 'rgba(10, 16, 19, 0.30)';
  g.fillRect(-620, 329, 1240, 420);
  g.fillStyle = rgba(pal.accent, 0.38);
  g.fillRect(-260, 348, 520, 6);

  // Buyuk, razor-sharp koyu murekkep kose basligi
  const title = trUpper(veri.ad);
  const titleSize = fitFontSize(g, [title], 680, 96, 58, 800);
  drawCenteredText(g, [title], 0, 245, titleSize, 800, '#141c20');

  g.restore();
  g.restore();
}

// ---------- Business Tour Ic Yol Seridi (Mat Koyu Arduvaz + Kesikli Serit) ----------

function buildInnerRoadTexture() {
  const SIZ = 1024;
  const [c, g] = makeCanvas(SIZ, SIZ);

  // Mat koyu arduvaz yol zemini
  g.fillStyle = '#2c363b';
  g.fillRect(0, 0, SIZ, SIZ);
  drawSubtleGrain(g, 0, 0, SIZ, SIZ, 909, 6, 0.016, 0.022);

  // Dis bordur (karelerin ic kenarina bitisik)
  g.strokeStyle = '#1a2125';
  g.lineWidth = 6;
  g.strokeRect(3, 3, SIZ - 6, SIZ - 6);

  g.strokeStyle = '#475359';
  g.lineWidth = 2;
  g.strokeRect(7, 7, SIZ - 14, SIZ - 14);

  // Yol genisligi orani: 0.39 / (2 * IC)
  const roadPx = Math.round((0.39 / (2 * IC)) * SIZ);
  const laneInset = Math.round(roadPx * 0.5);

  // Yol ortasi kesikli serit cizgisi
  g.save();
  roundRectPath(g, laneInset, laneInset, SIZ - laneInset * 2, SIZ - laneInset * 2, 14);
  g.strokeStyle = '#6e7878';
  g.lineWidth = 3.4;
  g.setLineDash([18, 16]);
  g.stroke();
  g.setLineDash([]);
  g.restore();

  // Ic kaldirim cizgisi (kece siniri)
  g.strokeStyle = '#1b2327';
  g.lineWidth = 5;
  g.strokeRect(roadPx - 3, roadPx - 3, SIZ - (roadPx - 3) * 2, SIZ - (roadPx - 3) * 2);

  return makeTex(c);
}

// ---------- Orta Cay Yesili Kece Dokusu ----------

function buildCenterFelt() {
  const SIZ = 1024;
  const [c, g] = makeCanvas(SIZ, SIZ);
  const ton = g.createRadialGradient(512, 512, 40, 512, 512, 690);
  ton.addColorStop(0, '#315448');
  ton.addColorStop(1, '#172f2b');
  g.fillStyle = ton;
  g.fillRect(0, 0, SIZ, SIZ);

  // Ince dokuma kece dokusu
  for (let y = 0; y < SIZ; y += 4) {
    for (let x = 0; x < SIZ; x += 4) {
      g.fillStyle = Math.sin(x * 113 + y * 71 + x * y) > 0 ? '#d1e2ba07' : '#0016110b';
      g.fillRect(x, y, 4, 4);
    }
  }

  // Ince cift pirinc cerceve
  g.strokeStyle = '#bcaa7066';
  g.lineWidth = 4;
  g.strokeRect(24, 24, SIZ - 48, SIZ - 48);
  g.strokeStyle = '#bcaa7034';
  g.lineWidth = 2.5;
  g.strokeRect(38, 38, SIZ - 76, SIZ - 76);

  // 4 kosede uc yaprakli cay filizi filigrani
  g.save();
  g.translate(512, 512);
  for (let i = 0; i < 4; i++) {
    g.rotate(PI / 2);
    g.save();
    g.translate(392, 392);
    g.rotate(-PI / 4);
    for (const a of [-0.92, 0, 0.92]) {
      g.save();
      g.rotate(a);
      g.fillStyle = '#9eaf7759';
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(-26, -24, 0, -64);
      g.quadraticCurveTo(24, -32, 0, 0);
      g.fill();
      g.restore();
    }
    g.restore();
  }
  g.restore();

  return makeTex(c);
}

// ---------- Secim Vurgusu Cercevesi ----------

function buildRingGeometry(w, h, bw, inset = 0.016) {
  const ow = w / 2 - inset;
  const oh = h / 2 - inset;
  const iw = Math.max(0.02, ow - bw);
  const ih = Math.max(0.02, oh - bw);

  const shape = new THREE.Shape();
  shape.moveTo(-ow, -oh);
  shape.lineTo(ow, -oh);
  shape.lineTo(ow, oh);
  shape.lineTo(-ow, oh);
  shape.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-iw, -ih);
  hole.lineTo(-iw, ih);
  hole.lineTo(iw, ih);
  hole.lineTo(iw, -ih);
  hole.closePath();
  shape.holes.push(hole);

  return { geom: new THREE.ShapeGeometry(shape), iw, ih };
}

function buildHighlightFrame(w, h, rimMat, washMat) {
  const group = new THREE.Group();
  const { geom, iw, ih } = buildRingGeometry(w, h, 0.068, 0.016);

  const rim = new THREE.Mesh(geom, rimMat);
  rim.rotation.x = -PI / 2;
  rim.position.y = 0.036;
  rim.receiveShadow = false;

  const wash = new THREE.Mesh(new THREE.PlaneGeometry(iw * 2, ih * 2), washMat);
  wash.rotation.x = -PI / 2;
  wash.position.y = 0.033;
  wash.receiveShadow = false;

  group.add(rim, wash);
  return group;
}

// ---------- Ana Kurulum Fonksiyonu ----------

export function tahtaKur({ masa, M, plane, ekle }) {
  const W = 2 * S;

  // 1. Ince yuzen koyu ceviz tabla govdesi + egimli alt pah + mat pirinc dis cerceve
  const cevizMat = new THREE.MeshStandardMaterial({ color: '#231a14', roughness: 0.88, metalness: 0.02 });
  const altPahMat = new THREE.MeshStandardMaterial({ color: '#15100d', roughness: 0.92, metalness: 0.02 });
  const pirincMat = new THREE.MeshStandardMaterial({ color: '#947a4c', roughness: 0.58, metalness: 0.38 });

  ekle(new THREE.BoxGeometry(W + 0.34, 0.24, W + 0.34), cevizMat, 0, -0.11, 0, { c: true, grup: masa });
  ekle(new THREE.BoxGeometry(W + 0.14, 0.08, W + 0.14), altPahMat, 0, -0.25, 0, { c: true, grup: masa });

  const disRay = W / 2 + 0.145;
  for (const s of [-1, 1]) {
    ekle(new THREE.BoxGeometry(W + 0.34, 0.03, 0.05), pirincMat, 0, 0.025, s * disRay, { grup: masa });
    ekle(new THREE.BoxGeometry(0.05, 0.03, W + 0.34), pirincMat, s * disRay, 0.025, 0, { grup: masa });
  }

  // Karelerin ic sinirinda ince mat pirinc cizgi (kareler ile ic yol arasi)
  const yolDisRay = IC - 0.01;
  for (const s of [-1, 1]) {
    ekle(new THREE.BoxGeometry(2 * IC + 0.02, 0.018, 0.032), pirincMat, 0, 0.023, s * yolDisRay, { grup: masa });
    ekle(new THREE.BoxGeometry(0.032, 0.018, 2 * IC + 0.02), pirincMat, s * yolDisRay, 0.023, 0, { grup: masa });
  }

  // Yan kareler arasi ince mat pirinc ayiricilar (tek InstancedMesh)
  const bolmeler = [];
  const gorulen = new Set();
  for (let i = 0; i < KARELER.length; i++) {
    const k = kare(i);
    if (k.kose) continue;
    for (const dir of [-1, 1]) {
      const lx = dir * (T / 2);
      const x = k.r ? k.x : k.x + lx;
      const z = k.r ? k.z - lx : k.z;
      const key = `${Math.round(x * 100)},${Math.round(z * 100)}`;
      if (gorulen.has(key)) continue;
      gorulen.add(key);
      bolmeler.push([x, z, k.r]);
    }
  }
  const bolmeMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.022, 0.014, D - 0.01), pirincMat, bolmeler.length);
  const dummy = new THREE.Object3D();
  bolmeler.forEach(([x, z, r], idx) => {
    dummy.position.set(x, 0.024, z);
    dummy.rotation.set(0, r * (PI / 2), 0);
    dummy.updateMatrix();
    bolmeMesh.setMatrixAt(idx, dummy.matrix);
  });
  bolmeMesh.receiveShadow = true;
  masa.add(bolmeMesh);

  // 2. Business Tour ic yol halkasi (mat koyu arduvaz + kesikli serit) + orta cay yesili kece
  const yolW = 2 * IC;
  const yolTex = buildInnerRoadTexture();
  ekle(
    new THREE.PlaneGeometry(yolW, yolW),
    new THREE.MeshStandardMaterial({ map: yolTex, roughness: 0.96, metalness: 0.0 }),
    0, 0.018, 0,
    { rx: -PI / 2, grup: masa }
  );

  const keceW = 2 * IC - 0.78;
  const keceTex = buildCenterFelt();
  ekle(
    new THREE.PlaneGeometry(keceW, keceW),
    new THREE.MeshStandardMaterial({ map: keceTex, roughness: 0.96, metalness: 0.0 }),
    0, 0.021, 0,
    { rx: -PI / 2, grup: masa }
  );

  // Ic kece sinirinda zarif mat pirinc cerceve (yol ile orta alan arasi)
  const keceRay = keceW / 2 + 0.016;
  for (const s of [-1, 1]) {
    ekle(new THREE.BoxGeometry(keceW + 0.064, 0.02, 0.036), pirincMat, 0, 0.022, s * keceRay, { grup: masa });
    ekle(new THREE.BoxGeometry(0.036, 0.02, keceW + 0.064), pirincMat, s * keceRay, 0.022, 0, { grup: masa });
  }

  // Orta cift pirinc zar halkasi
  const zarHalkaMat = new THREE.MeshStandardMaterial({ color: '#94794a', roughness: 0.72, metalness: 0.3 });
  for (const r of [1.78, 1.86]) {
    ekle(new THREE.RingGeometry(r, r + 0.023, 80), zarHalkaMat, 0, 0.026, 0, { rx: -PI / 2, grup: masa });
  }

  // 3. 32 adet yuksek cozunurluklu, goz yormayan mat Business Tour tarzi kare
  const kareMat = [];
  const kareMesh = [];
  const kareKanvas = new Map();

  KARELER.forEach((veri, i) => {
    const k = kare(i);
    const cw = k.kose ? 1024 : 640;
    const ch = k.kose ? 1024 : 1080;
    const [c, g] = makeCanvas(cw, ch);

    if (k.kose) drawCornerTile(g, veri, i);
    else drawSideTile(g, veri, i);

    const isFull3DCorner = k.kose && (i === 8 || i === 16 || i === 24);
    let ec;
    if (isFull3DCorner) {
      const [darkC, darkG] = makeCanvas(16, 16);
      darkG.fillStyle = '#000000';
      darkG.fillRect(0, 0, 16, 16);
      ec = darkC;
    } else {
      ec = buildSoftEmissiveCanvas(c);
    }
    const map = makeTex(c);
    const emissiveMap = makeTex(ec);

    if (!k.kose && (veri.tur === 'mulk' || veri.tur === 'gezi')) {
      kareKanvas.set(i, { c, g, ec, eg: ec.getContext('2d'), map, emissiveMap, veri, sonImza: '' });
    }

    const mat = new THREE.MeshStandardMaterial({
      map,
      emissiveMap,
      emissive: '#ffffff',
      emissiveIntensity: 0.2,
      roughness: 0.96,
      metalness: 0.0,
      color: '#ffffff',
    });
    kareMat.push(mat);

    const mesh = ekle(
      new THREE.PlaneGeometry(k.kose ? D : T, D),
      mat,
      k.x, 0.022, k.z,
      { rx: -PI / 2, ry: k.r * (PI / 2), grup: masa }
    );
    kareMesh.push(mesh);
  });

  // Sahiplik, kira, ozel bolge (x2) ve cay festivali (x2..x5) degistiginde sadece alt seridi aninda yeniler
  const kareEtiketGuncelle = (kareId, durum) => {
    const rec = kareKanvas.get(Number(kareId));
    if (!rec) return false;
    const imza = `${durum?.sahipli ? 1 : 0}|${durum?.kira ?? 0}|${durum?.sahipRenk ?? ''}|${durum?.ozelBolge ? 1 : 0}|${durum?.festivalCarpan ?? 1}|${durum?.kesinti ? 1 : 0}`;
    if (imza === rec.sonImza) return false;
    rec.sonImza = imza;

    drawSideBottomBand(rec.g, rec.veri, durum);

    // Sadece alt seridi emissive kanvasa yansit (0.2ms, cok hizli!)
    const y0 = 818, h = rec.c.height - y0;
    const eg = rec.eg;
    eg.save();
    eg.fillStyle = '#000000';
    eg.fillRect(0, y0, rec.ec.width, h);
    eg.globalAlpha = 0.92;
    eg.drawImage(rec.c, 0, y0, rec.c.width, h, 0, y0, rec.ec.width, h);
    eg.globalCompositeOperation = 'multiply';
    eg.globalAlpha = 1;
    eg.fillStyle = '#f2e6cf';
    eg.fillRect(0, y0, rec.ec.width, h);
    eg.restore();

    rec.map.needsUpdate = true;
    rec.emissiveMap.needsUpdate = true;
    return true;
  };

  // 4. Fare uzerine gelince / secimde ince mat-altin vurgu cercevesi
  const vurguRimMat = new THREE.MeshStandardMaterial({
    color: '#e6c478',
    emissive: '#d6ae54',
    emissiveIntensity: 0.45,
    roughness: 0.55,
    metalness: 0.2,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const vurguWashMat = new THREE.MeshBasicMaterial({
    color: '#f2da9b',
    transparent: true,
    opacity: 0.09,
    depthWrite: false,
  });

  const vurgu = new THREE.Group();
  const koseCerceve = buildHighlightFrame(D, D, vurguRimMat, vurguWashMat);
  const yanCerceve = buildHighlightFrame(T, D, vurguRimMat, vurguWashMat);
  vurgu.add(koseCerceve, yanCerceve);
  vurgu.visible = false;
  masa.add(vurgu);

  // 4b. Business Tour Tarzi Secim Spotu (Festival / Elektrik Kesintisi: secilebilir kareler yukari kalkar + parlar, digerleri kararir!)
  let secimHedefSet = null;
  let secimSpotZaman = 0;
  let secimSpotGuc = 0; // 0..1 yumusak gecis
  const spotNormalRenk = new THREE.Color('#ffffff');
  const spotSonukRenk = new THREE.Color('#343c42');
  const spotParlakRenk = new THREE.Color('#fff9ea');
  const spotCerceveGrup = new THREE.Group();
  spotCerceveGrup.visible = false;
  masa.add(spotCerceveGrup);
  const spotRimMat = new THREE.MeshBasicMaterial({
    color: '#ffd45c',
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const spotWashMat = new THREE.MeshBasicMaterial({
    color: '#ffd45c',
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const spotCerceveler = new Map();

  function spotCerceveYenile(hedefSet, renk) {
    spotCerceveGrup.clear();
    spotCerceveler.clear();
    if (!hedefSet || hedefSet.size === 0) {
      spotCerceveGrup.visible = false;
      return;
    }
    spotRimMat.color.set(renk || '#ffd45c');
    spotWashMat.color.set(renk || '#ffd45c');
    for (const id of hedefSet) {
      const k = kare(id);
      if (!k) continue;
      const g = new THREE.Group();
      const w = k.kose ? D : T;
      g.add(
        makeRingMesh(w, D, 0.068, 0.015, spotRimMat, 0.014),
        makeWashMesh(w, D, 0.072, spotWashMat, 0.010)
      );
      g.position.set(k.x, 0.022, k.z);
      g.rotation.y = k.r * (PI / 2);
      spotCerceveGrup.add(g);
      spotCerceveler.set(id, g);
    }
    spotCerceveGrup.visible = true;
  }

  const secimHedefAyarla = (idler, renk = '#ffd45c') => {
    if (!idler || (Array.isArray(idler) && idler.length === 0) || (idler instanceof Set && idler.size === 0)) {
      secimHedefSet = null;
      spotCerceveYenile(null);
      return;
    }
    secimHedefSet = new Set(Array.from(idler, Number).filter((n) => Number.isInteger(n) && n >= 0 && n < KARELER.length));
    if (secimHedefSet.size === 0) {
      secimHedefSet = null;
      spotCerceveYenile(null);
      return;
    }
    spotCerceveYenile(secimHedefSet, renk);
  };

  const secimVurgu = (i) => {
    if (typeof i !== 'number' || i < 0 || i >= KARELER.length) {
      vurgu.visible = false;
      return;
    }
    const k = kare(i);
    vurgu.visible = true;
    const kaldir = secimHedefSet?.has(i) ? (kareMesh[i]?.position.y ?? 0.022) - 0.022 : 0;
    vurgu.position.set(k.x, kaldir, k.z);
    vurgu.rotation.y = k.r * (PI / 2);
    koseCerceve.visible = !!k.kose;
    yanCerceve.visible = !k.kose;
  };

  // 5. Kareye varis ve adim parilti animasyon sistemi
  const goldTint = new THREE.Color('#ffe394');
  const warmWhite = new THREE.Color('#fff4d0');

  const safeColor = (renk, fallback = '#ffd26a') => {
    try {
      return new THREE.Color(renk || fallback);
    } catch {
      return new THREE.Color(fallback);
    }
  };

  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

  // 5a. Varis (hedef kare) katmanlari: nefes alan cerceve + sok dalgasi + ic yikama + 8 kose piksel kivilcimi
  const varisGrup = new THREE.Group();
  varisGrup.visible = false;
  masa.add(varisGrup);

  const varisRimMat = new THREE.MeshBasicMaterial({
    color: '#ffe394',
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const varisHaloMat = new THREE.MeshBasicMaterial({
    color: '#ffd26a',
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const varisWashMat = new THREE.MeshBasicMaterial({
    color: '#ffe394',
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sokMat = new THREE.MeshBasicMaterial({
    color: '#fff4d0',
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const makeRingMesh = (w, h, bw, inset, mat, y = 0) => {
    const { geom } = buildRingGeometry(w, h, bw, inset);
    const mesh = new THREE.Mesh(geom, mat);
    mesh.rotation.x = -PI / 2;
    mesh.position.y = y;
    mesh.renderOrder = 4;
    return mesh;
  };

  const makeWashMesh = (w, h, inset, mat, y = -0.002) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w - inset * 2, h - inset * 2), mat);
    mesh.rotation.x = -PI / 2;
    mesh.position.y = y;
    mesh.renderOrder = 3;
    return mesh;
  };

  // Nefes alan cerceve + yumusak ic yikama grubu
  const varisFrameGrup = new THREE.Group();
  const varisKoseFrame = new THREE.Group();
  varisKoseFrame.add(
    makeRingMesh(D, D, 0.088, 0.012, varisRimMat, 0),
    makeRingMesh(D, D, 0.14, -0.022, varisHaloMat, -0.001),
    makeWashMesh(D, D, 0.09, varisWashMat, -0.002)
  );
  const varisYanFrame = new THREE.Group();
  varisYanFrame.add(
    makeRingMesh(T, D, 0.088, 0.012, varisRimMat, 0),
    makeRingMesh(T, D, 0.14, -0.022, varisHaloMat, -0.001),
    makeWashMesh(T, D, 0.09, varisWashMat, -0.002)
  );
  varisFrameGrup.add(varisKoseFrame, varisYanFrame);
  varisGrup.add(varisFrameGrup);

  // Genisleyen sok dalgasi halkasi
  const sokGrup = new THREE.Group();
  const sokKose = makeRingMesh(D, D, 0.056, 0.01, sokMat, 0.002);
  const sokYan = makeRingMesh(T, D, 0.056, 0.01, sokMat, 0.002);
  sokGrup.add(sokKose, sokYan);
  sokGrup.visible = false;
  varisGrup.add(sokGrup);

  // 8 adet minik kose piksel kivilcimi (4 kose x 2)
  const sparkGeom = new THREE.BoxGeometry(0.04, 0.04, 0.04);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: '#fff4d0',
    transparent: true,
    opacity: 1,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparkGrup = new THREE.Group();
  sparkGrup.visible = false;
  varisGrup.add(sparkGrup);

  const sparkDefs = [
    { cx: -1, cz: -1, ox: -0.08, oz: -0.08, h: 0.44, drift: 0.18, delay: 0.0, spin: 5.2 },
    { cx: -1, cz: -1, ox: 0.08, oz: -0.02, h: 0.30, drift: 0.12, delay: 0.05, spin: -4.6 },
    { cx: 1, cz: -1, ox: 0.08, oz: -0.08, h: 0.46, drift: 0.18, delay: 0.02, spin: 4.8 },
    { cx: 1, cz: -1, ox: -0.02, oz: 0.08, h: 0.32, drift: 0.13, delay: 0.06, spin: -5.4 },
    { cx: 1, cz: 1, ox: 0.08, oz: 0.08, h: 0.42, drift: 0.17, delay: 0.01, spin: 5.0 },
    { cx: 1, cz: 1, ox: -0.08, oz: 0.02, h: 0.28, drift: 0.12, delay: 0.07, spin: -4.2 },
    { cx: -1, cz: 1, ox: -0.08, oz: 0.08, h: 0.45, drift: 0.18, delay: 0.03, spin: 4.5 },
    { cx: -1, cz: 1, ox: 0.02, oz: -0.08, h: 0.31, drift: 0.13, delay: 0.05, spin: -5.1 },
  ];
  const sparks = sparkDefs.map((def) => {
    const mesh = new THREE.Mesh(sparkGeom, sparkMat);
    mesh.renderOrder = 5;
    sparkGrup.add(mesh);
    return { mesh, def, bx: 0, bz: 0 };
  });

  // 5b. Zarif kuyruklu adim izi havuzu (piyon gectikce arkadaki 2-3 kare ipeksi sekilde soner)
  const ADIM_SURE = 0.78;
  const adimHavuz = Array.from({ length: 6 }, () => {
    const grup = new THREE.Group();
    grup.visible = false;
    masa.add(grup);
    const rimMat = new THREE.MeshBasicMaterial({
      color: '#ffe099',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const washMat = new THREE.MeshBasicMaterial({
      color: '#ffe099',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const kose = new THREE.Group();
    kose.add(
      makeRingMesh(D, D, 0.054, 0.012, rimMat, 0),
      makeWashMesh(D, D, 0.06, washMat, -0.001)
    );
    const yan = new THREE.Group();
    yan.add(
      makeRingMesh(T, D, 0.054, 0.012, rimMat, 0),
      makeWashMesh(T, D, 0.06, washMat, -0.001)
    );
    grup.add(kose, yan);
    return { grup, kose, yan, rimMat, washMat, aktif: false, t: 0 };
  });
  let adimImlec = 0;

  let varisAktif = false;
  let varisT = 0;

  const varisKapat = () => {
    varisAktif = false;
    varisT = 0;
    varisGrup.visible = false;
    sokGrup.visible = false;
    sparkGrup.visible = false;
  };

  const varisYak = (kareId, renk = '#ffd26a') => {
    if (typeof kareId !== 'number' || kareId < 0 || kareId >= KARELER.length) {
      varisKapat();
      return;
    }
    const k = kare(kareId);
    const isCorner = !!k.kose;

    const baseCol = safeColor(renk, '#ffd26a');
    varisRimMat.color.copy(baseCol).lerp(goldTint, 0.42);
    varisHaloMat.color.copy(baseCol).lerp(goldTint, 0.55);
    varisWashMat.color.copy(baseCol).lerp(goldTint, 0.50);
    sokMat.color.copy(baseCol).lerp(warmWhite, 0.58);
    sparkMat.color.copy(baseCol).lerp(warmWhite, 0.52);

    varisGrup.position.set(k.x, 0.036, k.z);
    varisGrup.rotation.y = k.r * (PI / 2);
    varisGrup.visible = true;

    varisKoseFrame.visible = isCorner;
    varisYanFrame.visible = !isCorner;
    varisFrameGrup.scale.set(1.18, 1, 1.18);
    varisRimMat.opacity = 0.96;
    varisHaloMat.opacity = 0.34;
    varisWashMat.opacity = 0.16;

    sokKose.visible = isCorner;
    sokYan.visible = !isCorner;
    sokGrup.scale.set(1, 1, 1);
    sokMat.opacity = 0.92;
    sokGrup.visible = true;

    const hx = (isCorner ? D : T) / 2 - 0.07;
    const hz = D / 2 - 0.07;
    sparks.forEach((sp) => {
      sp.bx = sp.def.cx * hx;
      sp.bz = sp.def.cz * hz;
      sp.mesh.position.set(sp.bx, 0.02, sp.bz);
      sp.mesh.scale.setScalar(1);
      sp.mesh.rotation.set(0, 0, 0);
      sp.mesh.visible = true;
    });
    sparkMat.opacity = 1;
    sparkGrup.visible = true;

    varisAktif = true;
    varisT = 0;
  };

  const adimYak = (kareId, renk = '#ffe099') => {
    if (typeof kareId !== 'number' || kareId < 0 || kareId >= KARELER.length) return;
    const k = kare(kareId);
    const isCorner = !!k.kose;
    const slot = adimHavuz[adimImlec++ % adimHavuz.length];

    const stepCol = safeColor(renk, '#ffe099').lerp(goldTint, 0.45);
    slot.rimMat.color.copy(stepCol);
    slot.washMat.color.copy(stepCol);
    slot.rimMat.opacity = 0;
    slot.washMat.opacity = 0;

    slot.grup.position.set(k.x, 0.034, k.z);
    slot.grup.rotation.y = k.r * (PI / 2);
    slot.grup.scale.set(0.99, 1, 0.99);
    slot.kose.visible = isCorner;
    slot.yan.visible = !isCorner;
    slot.grup.visible = true;

    slot.aktif = true;
    slot.t = 0;
  };

  const varisGuncelle = (dt) => {
    const step = Math.min(Math.max(dt || 0, 0), 0.1);

    if (varisAktif) {
      varisT += step;

      // 1. Nefes alan cerceve + ic yikama (0..0.22s pop-in, sonra surekli nefes)
      if (varisT < 0.22) {
        const p = easeOutCubic(varisT / 0.22);
        const sc = 1.18 - 0.18 * p;
        varisFrameGrup.scale.set(sc, 1, sc);
        varisRimMat.opacity = 0.78 + 0.22 * p;
        varisHaloMat.opacity = 0.20 + 0.16 * p;
        varisWashMat.opacity = 0.10 + 0.08 * p;
      } else {
        const bt = varisT - 0.22;
        const pulse = 0.5 + 0.5 * Math.sin(bt * 4.2);
        const sc = 1.0 + 0.016 * Math.sin(bt * 4.2);
        varisFrameGrup.scale.set(sc, 1, sc);
        varisRimMat.opacity = 0.72 + 0.26 * pulse;
        varisHaloMat.opacity = 0.18 + 0.18 * pulse;
        varisWashMat.opacity = 0.12 + 0.07 * pulse;
      }

      // 2. Genisleyen sok dalgasi (0..0.65s)
      if (varisT < 0.65) {
        const p = varisT / 0.65;
        const ep = easeOutCubic(p);
        const sc = 1.0 + 0.38 * ep;
        sokGrup.scale.set(sc, 1, sc);
        sokMat.opacity = 0.92 * Math.pow(1 - p, 1.55);
        sokGrup.visible = true;
      } else if (sokGrup.visible) {
        sokGrup.visible = false;
      }

      // 3. 8 kose piksel kivilcimi (0..0.55s)
      if (varisT < 0.55) {
        const p = varisT / 0.55;
        sparkMat.opacity = Math.max(0, 1 - Math.pow(p, 1.4));
        sparks.forEach((sp) => {
          const lt = (varisT - sp.def.delay) / (0.55 - sp.def.delay);
          if (lt <= 0) {
            sp.mesh.visible = false;
            return;
          }
          sp.mesh.visible = true;
          const lp = Math.min(lt, 1);
          const ep = easeOutCubic(lp);
          const arcY = 0.02 + Math.sin(lp * PI) * sp.def.h;
          sp.mesh.position.set(
            sp.bx + (sp.def.cx * sp.def.drift + sp.def.ox) * ep,
            arcY,
            sp.bz + (sp.def.cz * sp.def.drift + sp.def.oz) * ep
          );
          const s = Math.max(0.01, (1 - lp * 0.65) * (0.85 + 0.35 * Math.sin(lp * PI)));
          sp.mesh.scale.setScalar(s);
          sp.mesh.rotation.set(lp * sp.def.spin, lp * sp.def.spin * 1.2, 0);
        });
        sparkGrup.visible = true;
      } else if (sparkGrup.visible) {
        sparkGrup.visible = false;
      }
    }

    for (let i = 0; i < adimHavuz.length; i++) {
      const slot = adimHavuz[i];
      if (!slot.aktif) continue;
      slot.t += step;
      if (slot.t < ADIM_SURE) {
        const p = slot.t / ADIM_SURE;
        // Ilk %14 yumusak parlama (fade-in), kalan %86 ipeksi kuyruk sonmesi
        const giris = p < 0.14 ? easeOutCubic(p / 0.14) : 1;
        const cikis = p < 0.14 ? 1 : Math.pow(1 - (p - 0.14) / 0.86, 1.85);
        const a = giris * cikis;
        const sc = 0.99 + 0.025 * easeOutCubic(p);
        slot.grup.scale.set(sc, 1, sc);
        slot.rimMat.opacity = 0.50 * a;
        slot.washMat.opacity = 0.13 * a;
      } else {
        slot.aktif = false;
        slot.grup.visible = false;
      }
    }

    // Secim spotu yumusak gecisi: secilebilir kareler yukari kalkip parlar, digerleri kararir
    const hedefGuc = secimHedefSet ? 1 : 0;
    if (secimSpotGuc > 0.001 || hedefGuc > 0) {
      secimSpotZaman += step;
      const gecisHiz = 1 - Math.exp(-step * 11.5);
      secimSpotGuc += (hedefGuc - secimSpotGuc) * gecisHiz;
      if (hedefGuc === 0 && secimSpotGuc < 0.004) secimSpotGuc = 0;

      const nabiz = 0.5 + 0.5 * Math.sin(secimSpotZaman * 4.2);
      spotRimMat.opacity = (0.68 + 0.30 * nabiz) * secimSpotGuc;
      spotWashMat.opacity = (0.12 + 0.12 * nabiz) * secimSpotGuc;

      for (let i = 0; i < kareMesh.length; i++) {
        const mesh = kareMesh[i];
        const mat = kareMat[i];
        const secilebilir = Boolean(secimHedefSet?.has(i));
        const hedefY = secilebilir
          ? 0.022 + (0.145 + Math.sin(secimSpotZaman * 3.2 + i * 0.45) * 0.018) * secimSpotGuc
          : 0.022;
        mesh.position.y += (hedefY - mesh.position.y) * Math.min(1, step * 14);
        if (secimSpotGuc === 0) mesh.position.y = 0.022;

        if (secimSpotGuc === 0) {
          mat.color.copy(spotNormalRenk);
          mat.emissiveIntensity = 0.2;
        } else if (secilebilir) {
          mat.color.copy(spotNormalRenk).lerp(spotParlakRenk, secimSpotGuc);
          mat.emissiveIntensity = 0.2 + (0.24 + 0.10 * nabiz) * secimSpotGuc;
          const cer = spotCerceveler.get(i);
          if (cer) cer.position.y = mesh.position.y;
        } else {
          mat.color.copy(spotNormalRenk).lerp(spotSonukRenk, secimSpotGuc);
          mat.emissiveIntensity = 0.2 * (1 - 0.9 * secimSpotGuc);
        }
      }
    }
  };

  return { kareMat, secimVurgu, secimHedefAyarla, varisYak, adimYak, varisGuncelle, varisKapat, kareEtiketGuncelle };
}
