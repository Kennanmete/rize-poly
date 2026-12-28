import * as THREE from 'three';
export function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function canvasTex(w, h, draw, repeat = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const shade = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); };
const S = 32; // 1 birim = 32 piksel doku
function noiseFill(g, w, h, base, amt, r) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { g.fillStyle = shade(base, 1 + (r() - .5) * amt); g.fillRect(x, y, 1, 1); } }
const planks = (base, step) => (g, w, h) => {
  const r = rng(7);
  for (let y = 0; y < h; y += step) {
    const k = .8 + r() * .4; g.fillStyle = shade(base, k); g.fillRect(0, y, w, step);
    for (let i = 0; i < 9; i++) { g.fillStyle = shade(base, k * (.75 + r() * .5)); g.fillRect(r() * w | 0, y + (r() * (step - 1) | 0), 3 + r() * 9 | 0, 1); }
    g.fillStyle = shade(base, .35); g.fillRect(0, y + step - 1, w, 1); g.fillRect(r() * w | 0, y, 1, step);
  }
};
const blocks = (base, bh, bw, mortar) => (g, w, h) => {
  const r = rng(11); g.fillStyle = shade(base, mortar); g.fillRect(0, 0, w, h);
  for (let y = 0, row = 0; y < h; y += bh, row++) for (let x = -(row % 2) * bw / 2; x < w; x += bw) {
    const k = .7 + r() * .6; g.fillStyle = shade(base, k); g.fillRect(x, y, bw - 1, bh - 1);
    g.fillStyle = shade(base, k * 1.3); g.fillRect(x, y, bw - 1, 1);
    if (r() > .6) { g.fillStyle = shade(base, k * .7); g.fillRect(x + r() * bw | 0, y + 1 + r() * (bh - 2) | 0, 2, 1); }
  }
};
const tiles = base => (g, w, h) => {
  const r = rng(3);
  for (let y = 0, row = 0; y < h; y += 4, row++) for (let x = -(row % 2) * 2; x < w; x += 4) {
    const k = .7 + r() * .55; g.fillStyle = shade(base, k); g.fillRect(x, y, 4, 4);
    g.fillStyle = shade(base, k * 1.35); g.fillRect(x, y, 3, 1); g.fillStyle = shade(base, .4); g.fillRect(x, y + 3, 4, 1); g.fillRect(x + 3, y, 1, 4);
  }
};
const noisy = (base, a) => (g, w, h) => noiseFill(g, w, h, base, a, rng(5));
export function buildMaterials() {
  const std = (draw, o = {}) => new THREE.MeshStandardMaterial({ map: canvasTex(S, S, draw, true), roughness: .75, metalness: 0, ...o });
  const flat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .6, ...o });
  return {
    wood: std(planks('#8a5a34', 4)), wood_dark: std(planks('#4a3024', 8)), stone: std(blocks('#7d828a', 6, 11, .35)),
    roof: std(tiles('#a34a32'), { roughness: .38 }), roof2: std(tiles('#5f6b78'), { roughness: .34 }),
    plaster: std((g, w, h) => { noiseFill(g, w, h, '#c9c2ae', .1, rng(2)); const r = rng(9); for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(70,80,70,.22)'; g.fillRect(r() * w | 0, r() * h | 0, 1, 6 + r() * 12); } }),
    metal: std((g, w, h) => { for (let x = 0; x < w; x++) { g.fillStyle = shade('#4f7a70', x % 4 === 0 ? .5 : x % 4 === 1 ? 1.3 : 1); g.fillRect(x, 0, 1, h); } }, { roughness: .3, metalness: .4 }),
    brick: std(blocks('#9a4b36', 4, 8, .4)), rock: std(blocks('#565b5e', 9, 14, .5)), door: std(planks('#2f5c58', 8)),
    hull: flat('#1f5f8c', { roughness: .35 }), trim: flat('#d8d2c0'), iron: flat('#22262c', { metalness: .5 }),
    spruce: std((g, w, h) => { noiseFill(g, w, h, '#24513a', .7, rng(4)); }), 
    win_on: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 1.65, .5) }), win_off: flat('#1a2733', { roughness: .15, metalness: .3 }),
    paving: std(blocks('#6a6f78', 8, 8, .5), { roughness: .4 }), 
  };
}
export function tileTexture(color, kind) {
  return canvasTex(64, 96, (g, w, h) => {
    const r = rng(color.length * 31 + parseInt(color.slice(1), 16));
    for (let y = 0; y < h; y += 8) for (let x = -(y / 8 % 2) * 6; x < w; x += 12) {
      const k = .75 + r() * .45; g.fillStyle = shade('#737984', k); g.fillRect(x, y, 12, 8);
      g.fillStyle = shade('#737984', k * 1.25); g.fillRect(x, y, 11, 1); g.fillStyle = shade('#737984', .42); g.fillRect(x, y + 7, 12, 1); g.fillRect(x + 11, y, 1, 8);
    }
    // ilce rengi: kilim motifli serit
    const b = 45; g.fillStyle = shade(color, .45); g.fillRect(0, b, w, 15); g.fillStyle = color; g.fillRect(0, b + 2, w, 11);
    for (let x = 0; x < w; x += 16) for (let i = -4; i <= 4; i++) { const s = 4 - Math.abs(i); g.fillStyle = '#efe6cf'; g.fillRect(x + 8 - s, b + 7 + i, s * 2, 1); g.fillStyle = shade(color, .4); if (s > 2) g.fillRect(x + 8 - s + 2, b + 7 + i, s * 2 - 4, 1); }
    g.fillStyle = '#23272f'; g.fillRect(0, 0, 2, h); g.fillRect(w - 2, 0, 2, h); g.fillRect(0, 0, w, 2); g.fillRect(0, h - 2, w, 2);
    g.fillStyle = '#c9a75a'; g.fillRect(2, 2, 1, h - 4); g.fillRect(w - 3, 2, 1, h - 4); g.fillRect(2, 2, w - 4, 1); g.fillRect(2, h - 3, w - 4, 1);
    if (kind === 'corner') { g.fillStyle = '#c9a75a'; for (let i = 0; i < 18; i++) g.fillRect(32 - i, 64 + i, i * 2, 1); }
  });
}
export function cornerTexture() {
  return canvasTex(96, 96, (g, w) => {
    blocks('#6d727c', 8, 12, .45)(g, w, w);
    const c = 48; for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) {
      const d = Math.hypot(x - c + .5, y - c + .5); if (d < 38 && d > 35) { g.fillStyle = '#c9a75a'; g.fillRect(x, y, 1, 1); } else if (d < 33) { const a = Math.atan2(y - c, x - c); g.fillStyle = Math.floor((a + Math.PI) / (Math.PI / 8)) % 2 ? '#a8322f' : '#7a2226'; g.fillRect(x, y, 1, 1); }
    }
    // ince belli cay bardagi
    const rows = [9, 9, 8, 7, 6, 6, 6, 7, 8, 9, 10, 10, 10, 9, 8]; rows.forEach((s, i) => { g.fillStyle = i < 3 ? '#f3ead6' : '#d9611e'; g.fillRect(c - s, 31 + i * 2, s * 2, 2); g.fillStyle = '#ffd9a0'; g.fillRect(c - s + 1, 31 + i * 2, 2, 2); });
    g.fillStyle = '#f3ead6'; g.fillRect(c - 15, 61, 30, 3); g.fillRect(c - 10, 64, 20, 2);
    g.fillStyle = '#c9a75a'; g.fillRect(0, 0, 96, 2); g.fillRect(0, 94, 96, 2); g.fillRect(0, 0, 2, 96); g.fillRect(94, 0, 2, 96);
  });
}
const GLYPH = { C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110', '00100', '01100'], A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001', '00000', '00000'], Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100', '00000', '00000'] };
export function neonTexture() {
  return canvasTex(38, 22, g => { g.clearRect(0, 0, 38, 22); g.fillStyle = '#fff'; [...'CAY'].forEach((ch, i) => GLYPH[ch].forEach((row, y) => [...row].forEach((v, x) => { if (v === '1') g.fillRect(1 + i * 12 + x * 2, 2 + y * 2, 2, 2); }))); });
}
// --- Karakterler: 4 karelik yuruyus x (on, arka)
const FW = 32, FH = 40;
export function characterSheet(type) {
  const t = canvasTex(FW * 4, FH * 2, g => {
    for (let back = 0; back < 2; back++) for (let f = 0; f < 4; f++) {
      const p = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(f * FW + x, back * FH + y, w, h); };
      const bob = f % 2, L = [0, 2, 0, -2][f];
      const skin = '#e0a87c', skinD = '#b97c56';
      if (type === 'cayci') {
        p(12 + L, 33 + 0, 4, 6 - (L > 0 ? 1 : 0), '#2a1d22'); p(17 - L, 33, 4, 6 - (L < 0 ? 1 : 0), '#1d1418');
        const y = bob;
        p(10, 21 + y, 13, 13 - y, '#2c3f73'); p(9, 27 + y, 15, 7 - y, '#24335f'); for (let i = 0; i < 5; i++) p(10 + i * 3, 29 + y, 1, 4 - y, '#46609e');
        p(11, 15 + y, 11, 9, '#8d2b35'); p(11, 15 + y, 3, 9, '#6d1f2b');
        if (!back) { p(11, 22 + y, 11, 9, '#c7402f'); for (let i = 0; i < 4; i++) p(11, 23 + y + i * 2, 11, 1, i % 2 ? '#1c1518' : '#efe2c4'); }
        p(9 - (L > 0 ? 1 : 0), 17 + y, 3, 8, '#a53440'); p(21 + (L < 0 ? 1 : 0), 17 + y, 3, 8, '#a53440'); p(21, 25 + y, 3, 2, skin); p(9, 25 + y, 3, 2, skin);
        p(11, 5 + y, 11, 10, '#e9dcc0'); p(10, 7 + y, 13, 7, '#e9dcc0'); for (let i = 0; i < 4; i++) p(10, 6 + y + i * 2, 13, 1, i % 2 ? '#1f1a1c' : '#c23a2c');
        if (!back) { p(13, 8 + y, 7, 6, skin); p(13, 13 + y, 7, 1, skinD); p(14, 10 + y, 1, 2, '#1c1214'); p(18, 10 + y, 1, 2, '#1c1214'); p(12, 14 + y, 9, 2, '#c23a2c'); }
        // sirttaki cay sepeti
        const bx = back ? 9 : 2, bw = back ? 15 : 8; p(bx, 13 + y, bw, 14, '#a9793f'); for (let i = 0; i < 7; i++) p(bx, 14 + y + i * 2, bw, 1, i % 2 ? '#7c5427' : '#c9984f');
        p(bx - 1, 10 + y, bw + 2, 4, '#4f9a45'); p(bx + 1, 8 + y, bw - 3, 3, '#78c556'); p(bx + 2, 9 + y, 2, 1, '#b3e27a');
      } else if (type === 'balikci') {
        const y = bob; p(12 + L, 31, 4, 8 - (L > 0 ? 1 : 0), '#1e3a34'); p(17 - L, 31, 4, 8 - (L < 0 ? 1 : 0), '#152a26');
        p(10, 15 + y, 13, 17, '#e2ab2c'); p(10, 15 + y, 3, 17, '#b8821d'); p(16, 16 + y, 1, 14, '#8f6416'); p(10, 30 + y, 13, 1, '#8f6416');
        p(8, 17 + y, 3, 9, '#cf9724'); p(22, 17 + y, 3, 9, '#f2c348'); p(8, 26 + y, 3, 2, skin); p(22, 26 + y, 3, 2, skin);
        p(11, 5 + y, 11, 5, '#e2ab2c'); p(8, 9 + y, 17, 2, '#c08a1f'); if (!back) { p(12, 11 + y, 9, 5, skin); p(14, 12 + y, 1, 2, '#1c1214'); p(18, 12 + y, 1, 2, '#1c1214'); p(12, 14 + y, 9, 3, '#d8d5cc'); } else p(11, 11 + y, 11, 4, '#b8821d');
        p(23, 28 + y, 3, 5, '#ffd77a');
      } else {
        const y = bob; const bow = [0, 2, 4, 2][f]; p(12, 29, 4, 10, '#15161b'); p(17, 29, 4, 10, '#0f1014'); p(11, 36, 5, 3, '#3a2a20'); p(17, 36, 5, 3, '#3a2a20');
        p(10, 16 + y, 13, 14, '#1b1d25'); p(14, 16 + y, 5, 11, '#d9d2bf'); p(10, 25 + y, 13, 2, '#9c2f2c'); p(12, 7 + y, 9, 9, skin); p(11, 4 + y, 11, 5, '#16171c'); p(21, 6 + y, 3, 6, '#16171c');
        p(14, 10 + y, 1, 2, '#1c1214'); p(18, 10 + y, 1, 2, '#1c1214'); p(14, 13 + y, 5, 1, '#40261c');
        p(6, 17 + y, 4, 12, '#a5592a'); p(7, 11 + y, 2, 7, '#6f3a1c'); p(7, 18 + y, 1, 10, '#f0dcb0'); p(3 + bow, 22 + y, 14, 1, '#ead9b0'); p(17 + bow, 21 + y, 3, 3, skin); p(20, 18 + y, 3, 5, '#1b1d25');
      }
    }
  });
  t.generateMipmaps = false; t.minFilter = THREE.NearestFilter; t.repeat.set(.25, .5); return t;
}
