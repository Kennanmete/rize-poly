import * as THREE from 'three';

const PI = Math.PI;
const TAU = PI * 2;

// Zamanlama sabitleri (saniye) — orijinal yumusak piksel-blok gelis/cozulme suresi
const OLUS_SURE = 0.58;
const COZUL_SURE = 0.48;
const PARCA_SAYI = 40;

// 3D tablet boyutlari ve dinamik doku cozunurlugu
const TABLO_W = 2.35;
const TABLO_H = 1.62;
const CANVAS_W = 512;
const CANVAS_H = 352;
const BASE_RX = -0.20;
const BASE_RY = PI / 4;

// Rize paleti (sifir neon cyan — yagmur arduvazi, eskitilmis pirinc, sicak fildisi)
const RENK_PIRINC = new THREE.Color('#c99b52');
const RENK_PIRINC_PARCA = new THREE.Color('#cfa258');
const RENK_FILDISI = new THREE.Color('#efe4cc');
const RENK_ARDUVAZ = new THREE.Color('#486870');
const RENK_CIFT_ALTIN = new THREE.Color('#e0b14e');
const RENK_ISIK_NORMAL = new THREE.Color('#dfc086');
const RENK_ISIK_CIFT = new THREE.Color('#e6bc62');

// Paylasilan geometriler
const TABLO_GEO = new THREE.PlaneGeometry(TABLO_W, TABLO_H);
const ISIK_GEO = new THREE.PlaneGeometry(1.1, 1.85);
ISIK_GEO.translate(0, 1.85 * 0.5, 0);
const PARCA_GEO = new THREE.BoxGeometry(1, 1, 1);

// Sifir GC icin modul duzeyi gecici nesneler
const _mat4 = new THREE.Matrix4();
const _sifirMat = new THREE.Matrix4().makeScale(0, 0, 0);
const _pos = new THREE.Vector3();
const _scl = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _renk = new THREE.Color();
const _oyuncuRenk = new THREE.Color();
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _yerel = new THREE.Vector3();

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t) {
  const k = 1 - clamp01(t);
  return 1 - k * k * k;
}

function easeInOutQuad(t) {
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) * 0.5;
}

function smoothstep(e0, e1, x) {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

// 3D Ruhsal Piksel-Blok Tablet shaderi
const TABLO_VS = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const TABLO_FS = /* glsl */ `
  uniform sampler2D tMap;
  uniform float uOlus;
  uniform float uCozul;
  uniform float uAlpha;
  uniform float uTime;
  uniform vec3 uAccent;
  varying vec2 vUv;

  float hash(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  void main() {
    vec2 cell = floor(vUv * vec2(26.0, 18.0));
    float jit = hash(cell) * 0.24;

    // Alttan yukariya piksel-blok olusum maskesi
    float mIn = smoothstep(vUv.y + jit - 0.14, vUv.y + jit + 0.04, uOlus * 1.28);

    // Yukaridan ve rastgele ruhsal cozulme maskesi
    float mOut = 1.0 - smoothstep(
      (1.0 - vUv.y) * 0.5 + jit * 2.2 - 0.12,
      (1.0 - vUv.y) * 0.5 + jit * 2.2 + 0.08,
      uCozul * 1.35
    );

    float mask = mIn * mOut;
    if (mask * uAlpha < 0.004) discard;

    // Olusan ve cozulen sinir boyunca sicak altin-pirinc piksel kivilcimi
    float sparkIn = mIn * (1.0 - mIn) * 4.0 * step(0.002, uOlus) * (1.0 - smoothstep(0.92, 1.0, uOlus));
    float sparkOut = mOut * (1.0 - mOut) * 4.0 * step(0.002, uCozul);
    float spark = clamp(sparkIn + sparkOut, 0.0, 1.0);

    // Tam olustuktan sonra cok zarif capraz cam pariltisi (0.08 parlaklik)
    float sweepPhase = fract(uTime * 0.23);
    float sweepPos = sweepPhase * 2.5 - 0.75;
    float diag = vUv.x * 0.72 + vUv.y * 0.28;
    float sheen = exp(-pow((diag - sweepPos) * 10.5, 2.0)) * 0.08 * smoothstep(0.80, 1.0, uOlus) * mOut;

    vec4 tex = texture2D(tMap, vUv);
    vec3 sparkCol = mix(uAccent, vec3(0.95, 0.89, 0.75), 0.42);
    vec3 col = tex.rgb + sparkCol * spark * 1.35 + vec3(0.94, 0.88, 0.74) * sheen;
    float alpha = clamp(tex.a * mask + spark * 0.82, 0.0, 1.0) * uAlpha;

    gl_FragColor = vec4(col, alpha);
  }
`;

// Zarlardan tablete yukselen yumusak ruhsal isik seridi shaderi
const ISIK_VS = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ISIK_FS = /* glsl */ `
  uniform float uTime;
  uniform float uAlpha;
  uniform vec3 uColor;
  varying vec2 vUv;

  float h11(float p) {
    return fract(sin(p * 127.1) * 43758.5453);
  }

  void main() {
    if (uAlpha < 0.004) discard;

    // Altta dar, yukarida tablete dogru hafif genisleyen yumusak isik seridi
    float width = mix(0.24, 0.46, vUv.y);
    float dx = abs(vUv.x - 0.5) / width;
    float radial = exp(-dx * dx * 2.8) * smoothstep(1.0, 0.18, dx);

    // Alt ve ust uclarda yumusak sonumlenme
    float vert = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.28, vUv.y);

    // Yukari suzulen hafif pikselimsi ruh titremesi
    float colIdx = floor(vUv.x * 16.0);
    float wisp = 0.78 + 0.22 * sin(vUv.y * 9.0 - uTime * 3.4 + h11(colIdx) * 6.283);

    float strength = radial * vert * wisp * uAlpha * 0.28;
    gl_FragColor = vec4(uColor * strength, strength);
  }
`;

export function zarTabloSistemi({ masa, zar }) {
  // ---------- 1. Dinamik 2D Canvas Doku (512 x 352) ----------
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d');

  const doku = new THREE.CanvasTexture(canvas);
  doku.colorSpace = THREE.SRGBColorSpace;
  doku.minFilter = THREE.LinearFilter;
  doku.magFilter = THREE.LinearFilter;
  doku.generateMipmaps = false;

  function cizTablo({ ustSol, ustSag, sayi, toplam, kalan, cift }) {
    const w = CANVAS_W;
    const h = CANVAS_H;
    const pad = 10;
    const ix = pad;
    const iy = pad;
    const iw = w - pad * 2;
    const ih = h - pad * 2;
    const vurgu = cift ? '#e0b14e' : '#c99b52';
    const vurguAcik = cift ? '#f0ca72' : '#dfc086';

    ctx.clearRect(0, 0, w, h);

    // Yari saydam koyu yagmur-arduvazi cam dolgu
    const grad = ctx.createLinearGradient(0, iy, 0, iy + ih);
    grad.addColorStop(0, 'rgba(14, 27, 32, 0.82)');
    grad.addColorStop(0.55, 'rgba(11, 22, 26, 0.78)');
    grad.addColorStop(1, 'rgba(8, 17, 21, 0.80)');
    ctx.fillStyle = grad;
    ctx.fillRect(ix, iy, iw, ih);

    // Ust bant ince koyu cam seridi
    ctx.fillStyle = 'rgba(5, 11, 14, 0.34)';
    ctx.fillRect(ix, iy, iw, 58);

    // Cok ince 1px yatay CRT tarama cizgileri
    ctx.fillStyle = 'rgba(232, 216, 184, 0.035)';
    for (let y = iy + 2; y < iy + ih; y += 4) {
      ctx.fillRect(ix, y, iw, 1);
    }

    // Ince ic cam cerceve cizgisi
    ctx.strokeStyle = cift ? 'rgba(224, 177, 78, 0.34)' : 'rgba(201, 155, 82, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(ix + 0.5, iy + 0.5, iw - 1, ih - 1);

    // Keskin 2px eskitilmis pirinc ust sinir
    ctx.fillStyle = vurgu;
    ctx.fillRect(ix, iy, iw, 2);

    // Ust bar alt ayirici cizgi
    ctx.fillStyle = cift ? 'rgba(224, 177, 78, 0.32)' : 'rgba(201, 155, 82, 0.24)';
    ctx.fillRect(ix + 18, iy + 58, iw - 36, 1);

    // 4 keskin kose ayraci (┌ ┐ └ ┘)
    const kl = 22;
    const kt = 3;
    ctx.fillStyle = vurguAcik;
    // Sol ust
    ctx.fillRect(ix, iy, kl, kt);
    ctx.fillRect(ix, iy, kt, kl);
    // Sag ust
    ctx.fillRect(ix + iw - kl, iy, kl, kt);
    ctx.fillRect(ix + iw - kt, iy, kt, kl);
    // Sol alt
    ctx.fillRect(ix, iy + ih - kt, kl, kt);
    ctx.fillRect(ix, iy + ih - kl, kt, kl);
    // Sag alt
    ctx.fillRect(ix + iw - kl, iy + ih - kt, kl, kt);
    ctx.fillRect(ix + iw - kt, iy + ih - kl, kt, kl);

    // Ust bar metinleri: sol etiket (ZAR / CIFT ZAR / KALAN) + sag zar cifti (4 + 5)
    ctx.save();
    ctx.font = '400 32px "Jersey 10", monospace';
    ctx.textBaseline = 'middle';

    ctx.shadowColor = 'rgba(4, 10, 13, 0.85)';
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 2;
    ctx.shadowBlur = 0;

    ctx.textAlign = 'left';
    ctx.fillStyle = ustSol === 'KALAN' ? '#9ab0b0' : vurguAcik;
    ctx.fillText(ustSol, ix + 24, iy + 31);

    ctx.textAlign = 'right';
    ctx.fillStyle = cift ? '#dfc086' : '#9ab0b0';
    ctx.fillText(ustSag, ix + iw - 24, iy + 31);
    ctx.restore();

    // Merkez: buyuk keskin "Jersey 10" sicak fildisi toplam/kalan sayisi
    ctx.save();
    ctx.font = '400 172px "Jersey 10", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const cx = w * 0.5;
    const cy = iy + 168;

    // Keskin koyu golge
    ctx.fillStyle = 'rgba(4, 10, 13, 0.88)';
    ctx.fillText(String(sayi), cx, cy + 7);

    // Cift zarda cok hafif antika altin hale
    if (cift) {
      ctx.shadowColor = 'rgba(224, 177, 78, 0.42)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
    }

    ctx.fillStyle = '#efe4cc';
    ctx.fillText(String(sayi), cx, cy);
    ctx.restore();

    // Alt: keskin piksel adim-segment cubugu
    const segSayi = Math.max(1, toplam | 0);
    const segKalan = Math.max(0, Math.min(segSayi, kalan | 0));
    const barPadX = 32;
    const barW = iw - barPadX * 2;
    const barH = 22;
    const barY = iy + ih - 44;
    const gap = segSayi > 9 ? 6 : 8;
    const segW = Math.floor((barW - gap * (segSayi - 1)) / segSayi);
    const gercekW = segW * segSayi + gap * (segSayi - 1);
    const startX = Math.floor(ix + (iw - gercekW) * 0.5);

    for (let i = 0; i < segSayi; i++) {
      const sx = startX + i * (segW + gap);
      const aktif = i < segKalan;

      if (aktif) {
        ctx.fillStyle = vurgu;
        ctx.fillRect(sx, barY, segW, barH);
        // Ince ust pirinc parilti seridi
        ctx.fillStyle = vurguAcik;
        ctx.fillRect(sx, barY, segW, 3);
        // Ince alt golge seridi
        ctx.fillStyle = 'rgba(18, 12, 5, 0.35)';
        ctx.fillRect(sx, barY + barH - 2, segW, 2);
      } else {
        ctx.fillStyle = 'rgba(120, 145, 148, 0.22)';
        ctx.fillRect(sx, barY, segW, barH);
        ctx.strokeStyle = 'rgba(154, 176, 176, 0.16)';
        ctx.lineWidth = 1;
        ctx.strokeRect(sx + 0.5, barY + 0.5, segW - 1, barH - 1);
      }
    }

    doku.needsUpdate = true;
  }

  // ---------- 2. 3D Yuzen Tablet Grubu ve Shader Malzemesi ----------
  const tabloGrup = new THREE.Group();
  tabloGrup.rotation.set(BASE_RX, BASE_RY, 0, 'YXZ');
  tabloGrup.visible = false;
  masa.add(tabloGrup);

  const tabloMat = new THREE.ShaderMaterial({
    uniforms: {
      tMap: { value: doku },
      uOlus: { value: 0 },
      uCozul: { value: 0 },
      uAlpha: { value: 0 },
      uTime: { value: 0 },
      uAccent: { value: RENK_PIRINC.clone() },
    },
    vertexShader: TABLO_VS,
    fragmentShader: TABLO_FS,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });

  const tabloMesh = new THREE.Mesh(TABLO_GEO, tabloMat);
  tabloMesh.renderOrder = 14;
  tabloMesh.frustumCulled = false;
  tabloGrup.add(tabloMesh);

  // ---------- 3. Yumusak Yukselen Ruhsal Isik Seridi ----------
  const isikMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uAlpha: { value: 0 },
      uColor: { value: RENK_ISIK_NORMAL.clone() },
    },
    vertexShader: ISIK_VS,
    fragmentShader: ISIK_FS,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const isikMesh = new THREE.Mesh(ISIK_GEO, isikMat);
  isikMesh.rotation.y = BASE_RY;
  isikMesh.renderOrder = 13;
  isikMesh.frustumCulled = false;
  isikMesh.visible = false;
  masa.add(isikMesh);

  // ---------- 4. Donerek Yukselen Ruhsal Piksel Bloklari (InstancedMesh, 40) ----------
  const parcaMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0.92,
    depthTest: false,
    depthWrite: false,
  });

  const parcaMesh = new THREE.InstancedMesh(PARCA_GEO, parcaMat, PARCA_SAYI);
  parcaMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  parcaMesh.frustumCulled = false;
  parcaMesh.renderOrder = 15;
  parcaMesh.visible = false;

  const parcalar = new Array(PARCA_SAYI);
  for (let i = 0; i < PARCA_SAYI; i++) {
    parcaMesh.setMatrixAt(i, _sifirMat);
    parcaMesh.setColorAt(i, RENK_PIRINC_PARCA);
    parcalar[i] = {
      aktif: false,
      tip: 'topla', // 'topla' | 'kor'
      t: 0,
      sure: 0.45,
      gecikme: 0,
      basX: 0,
      basY: 0,
      basZ: 0,
      hedefX: 0,
      hedefY: 0,
      swirlAci: 0,
      swirlR: 0,
      swirlHiz: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      boyut: 0.05,
      rx: 0,
      ry: 0,
      rz: 0,
      vrx: 0,
      vry: 0,
      vrz: 0,
    };
  }
  parcaMesh.instanceMatrix.needsUpdate = true;
  if (parcaMesh.instanceColor) parcaMesh.instanceColor.needsUpdate = true;
  masa.add(parcaMesh);

  // ---------- Ic durum ----------
  let durum = 'kapali'; // 'kapali' | 'olus' | 'acik' | 'cozul'
  let zaman = 0;
  let olusT = 0;
  let cozulT = 0;
  let yuruyor = false;
  let nefes = 0;

  let sonN1 = 1;
  let sonN2 = 1;
  let sonToplam = 2;
  let sonCift = false;
  let sahipRenkVar = false;

  // Konum ve olcek hedefleri
  let basX = 0, basY = 0.55, basZ = 0;
  let hedefX = 0, hedefY = 2.25, hedefZ = 0;
  let mevcutX = 0, mevcutY = 0.55, mevcutZ = 0;
  let mevcutOlcek = 0.65;
  let hedefOlcek = 1.0;
  let cozulBasY = 2.25;
  let isikAlpha = 0;
  let isikMidX = 0, isikMidZ = 0;
  let parcaAktifSayi = 0;

  function bosSlotBul() {
    for (let i = 0; i < PARCA_SAYI; i++) {
      if (!parcalar[i].aktif) return i;
    }
    // Doluysa en yasli kor parcacigini geri donustur
    let enIyi = 0;
    let enYuksek = -1;
    for (let i = 0; i < PARCA_SAYI; i++) {
      const p = parcalar[i];
      const oran = p.t / p.sure;
      if (oran > enYuksek) {
        enYuksek = oran;
        enIyi = i;
      }
    }
    return enIyi;
  }

  function parcaRenkSec(indeks, tip) {
    if (tip === 'kor_adim') {
      const r = Math.random();
      if (r < 0.65) return _renk.copy(RENK_PIRINC_PARCA);
      return _renk.copy(sonCift ? RENK_CIFT_ALTIN : RENK_FILDISI);
    }
    const r = Math.random();
    if (r < 0.42) {
      _renk.copy(sonCift ? RENK_CIFT_ALTIN : RENK_PIRINC_PARCA);
    } else if (r < 0.68) {
      _renk.copy(RENK_FILDISI);
    } else if (r < 0.84) {
      _renk.copy(RENK_ARDUVAZ);
    } else if (sahipRenkVar) {
      // Yumusak oyuncu tonu (asiri parlak olmamasi icin fildisiyle harmanlanir)
      _renk.copy(_oyuncuRenk).lerp(RENK_FILDISI, 0.38);
    } else {
      _renk.copy(RENK_PIRINC);
    }
    // Cok hafif parlaklik varyasyonu
    const ton = 0.92 + (indeks % 5) * 0.04;
    _renk.multiplyScalar(ton);
    return _renk;
  }

  function tabletNoktasiMasa(localX, localY, out) {
    _yerel.set(localX * mevcutOlcek, localY * mevcutOlcek, 0.02);
    _euler.set(tabloGrup.rotation.x, tabloGrup.rotation.y, tabloGrup.rotation.z, 'YXZ');
    _quat.setFromEuler(_euler);
    _yerel.applyQuaternion(_quat);
    out.copy(tabloGrup.position).add(_yerel);
    return out;
  }

  function zarKonumlariOku() {
    if (zar && zar[0] && zar[0].m && zar[1] && zar[1].m) {
      _v0.copy(zar[0].m.position);
      _v1.copy(zar[1].m.position);
    } else {
      _v0.set(-0.6, 0.37, 0.4);
      _v1.set(0.6, 0.37, -0.4);
    }
  }

  function korSal(adet, tip) {
    parcaMesh.visible = true;
    for (let i = 0; i < adet; i++) {
      const idx = bosSlotBul();
      const p = parcalar[idx];
      if (!p.aktif) parcaAktifSayi++;

      const lx = (Math.random() - 0.5) * TABLO_W * 0.92;
      const ly = (Math.random() - 0.5) * TABLO_H * 0.88;
      tabletNoktasiMasa(lx, ly, _pos);

      p.aktif = true;
      p.tip = 'kor';
      p.t = 0;
      p.gecikme = tip === 'kor_adim' ? i * 0.03 : Math.random() * 0.14;
      p.sure = tip === 'kor_adim' ? 0.48 + Math.random() * 0.22 : 0.38 + Math.random() * 0.24;
      p.basX = _pos.x;
      p.basY = _pos.y;
      p.basZ = _pos.z;
      p.vx = (Math.random() - 0.5) * 0.55;
      p.vy = 0.85 + Math.random() * 0.95;
      p.vz = (Math.random() - 0.5) * 0.55;
      p.swirlAci = Math.random() * TAU;
      p.swirlR = 0.08 + Math.random() * 0.16;
      p.swirlHiz = (Math.random() < 0.5 ? -1 : 1) * (2.6 + Math.random() * 2.4);
      p.boyut = tip === 'kor_adim' ? 0.044 + Math.random() * 0.018 : 0.042 + Math.random() * 0.026;
      p.rx = Math.random() * TAU;
      p.ry = Math.random() * TAU;
      p.rz = Math.random() * TAU;
      p.vrx = (Math.random() - 0.5) * 6.0;
      p.vry = (Math.random() - 0.5) * 6.0;
      p.vrz = (Math.random() - 0.5) * 5.0;

      parcaMesh.setColorAt(idx, parcaRenkSec(idx, tip));
    }
    if (parcaMesh.instanceColor) parcaMesh.instanceColor.needsUpdate = true;
  }

  // ---------- Disa acilan API ----------
  function goster(n1, n2, renk) {
    sonN1 = n1 | 0;
    sonN2 = n2 | 0;
    sonToplam = sonN1 + sonN2;
    sonCift = sonN1 === sonN2;

    if (renk) {
      _oyuncuRenk.set(renk);
      sahipRenkVar = true;
    } else {
      sahipRenkVar = false;
    }

    zarKonumlariOku();
    const midX = (_v0.x + _v1.x) * 0.5;
    const midZ = (_v0.z + _v1.z) * 0.5;

    basX = midX;
    basY = 0.55;
    basZ = midZ;
    hedefX = midX * 0.35;
    hedefY = 2.25;
    hedefZ = midZ * 0.35;
    mevcutX = basX;
    mevcutY = basY;
    mevcutZ = basZ;
    mevcutOlcek = 0.65;
    hedefOlcek = 1.0;

    isikMidX = midX;
    isikMidZ = midZ;
    isikAlpha = 0.01;

    durum = 'olus';
    olusT = 0;
    cozulT = 0;
    yuruyor = false;
    nefes = 0;

    tabloMat.uniforms.uAccent.value.copy(sonCift ? RENK_CIFT_ALTIN : RENK_PIRINC);
    tabloMat.uniforms.uOlus.value = 0;
    tabloMat.uniforms.uCozul.value = 0;
    tabloMat.uniforms.uAlpha.value = 0;

    isikMat.uniforms.uColor.value.copy(sonCift ? RENK_ISIK_CIFT : RENK_ISIK_NORMAL);
    isikMat.uniforms.uAlpha.value = 0;
    isikMesh.position.set(midX, 0.42, midZ);
    isikMesh.scale.set(1, 0.4, 1);
    isikMesh.visible = true;

    cizTablo({
      ustSol: sonCift ? 'ÇİFT ZAR' : 'ZAR',
      ustSag: `${sonN1} + ${sonN2}`,
      sayi: sonToplam,
      toplam: sonToplam,
      kalan: sonToplam,
      cift: sonCift,
    });

    tabloGrup.position.set(mevcutX, mevcutY, mevcutZ);
    tabloGrup.rotation.set(BASE_RX, BASE_RY, 0, 'YXZ');
    tabloGrup.scale.setScalar(mevcutOlcek);
    tabloGrup.visible = true;

    // Onceki parcaciklari temizle ve 2 zardan dogan 32 piksel blogu baslat
    for (let i = 0; i < PARCA_SAYI; i++) {
      parcalar[i].aktif = false;
      parcaMesh.setMatrixAt(i, _sifirMat);
    }
    parcaAktifSayi = 0;
    parcaMesh.visible = true;

    const adet = 32;
    for (let i = 0; i < adet; i++) {
      const p = parcalar[i];
      const kaynak = i % 2 === 0 ? _v0 : _v1;
      p.aktif = true;
      p.tip = 'topla';
      p.t = 0;
      p.gecikme = (i / adet) * 0.16 + Math.random() * 0.04;
      p.sure = 0.34 + Math.random() * 0.16;
      p.basX = kaynak.x + (Math.random() - 0.5) * 0.22;
      p.basY = kaynak.y + (Math.random() - 0.5) * 0.18;
      p.basZ = kaynak.z + (Math.random() - 0.5) * 0.22;
      // Tablet duzleminde dagilmis yerel hedef noktasi
      p.hedefX = (Math.random() - 0.5) * TABLO_W * 0.94;
      p.hedefY = (Math.random() - 0.5) * TABLO_H * 0.88;
      p.swirlAci = Math.random() * TAU;
      p.swirlR = 0.24 + Math.random() * 0.34;
      p.swirlHiz = (i % 2 === 0 ? 1 : -1) * (3.2 + Math.random() * 2.2);
      p.boyut = 0.042 + Math.random() * 0.026;
      p.rx = Math.random() * TAU;
      p.ry = Math.random() * TAU;
      p.rz = Math.random() * TAU;
      p.vrx = (Math.random() - 0.5) * 7.5;
      p.vry = (Math.random() - 0.5) * 7.5;
      p.vrz = (Math.random() - 0.5) * 6.0;

      parcaMesh.setColorAt(i, parcaRenkSec(i, 'topla'));
      parcaAktifSayi++;
    }
    parcaMesh.instanceMatrix.needsUpdate = true;
    if (parcaMesh.instanceColor) parcaMesh.instanceColor.needsUpdate = true;
  }

  function geriSay(kalan) {
    if (durum === 'kapali' || durum === 'cozul') return;

    const k = Math.max(0, Math.min(sonToplam, kalan | 0));
    yuruyor = true;
    hedefX = 0;
    hedefY = 2.55;
    hedefZ = 0;
    hedefOlcek = 0.78;
    nefes = 1.0;

    cizTablo({
      ustSol: 'KALAN',
      ustSag: `${sonN1} + ${sonN2}`,
      sayi: k,
      toplam: sonToplam,
      kalan: k,
      cift: sonCift,
    });

    // 3 sicak pirinc piksel blogu ruh koru gibi yukari suzulur
    korSal(3, 'kor_adim');
  }

  function kapat() {
    if (durum === 'kapali' || durum === 'cozul') return;
    durum = 'cozul';
    cozulT = 0;
    cozulBasY = mevcutY;
    nefes = 0;

    // 22 piksel blogu tablet yuzeyinden ayrilip ruh koru gibi yukari dagilir
    korSal(22, 'kor_kapat');
  }

  function guncelle(dt) {
    const d = Math.min(Math.max(dt || 0, 0), 0.05);
    zaman += d;

    if (durum === 'kapali' && parcaAktifSayi === 0) return;

    tabloMat.uniforms.uTime.value = zaman;
    isikMat.uniforms.uTime.value = zaman;

    // Yumusak nefes (geriSay elastik olcek vuruşu)
    let nefesKatki = 0;
    if (nefes > 0.001) {
      nefes = Math.max(0, nefes - d * 4.2);
      nefesKatki = Math.sin(nefes * PI) * 0.05;
    }

    // Kesintisiz ipeksi yuzme salinimi
    const salinimY = Math.sin(zaman * 2.15) * 0.05;
    const salinimRx = Math.sin(zaman * 1.45) * 0.015;
    const salinimRz = Math.cos(zaman * 1.75) * 0.015;

    if (durum === 'olus') {
      olusT += d;
      const p = clamp01(olusT / OLUS_SURE);
      const e = easeOutCubic(p);

      if (yuruyor) {
        const damp = 1 - Math.exp(-d * 5.5);
        mevcutX += (hedefX - mevcutX) * damp;
        mevcutY += (hedefY - mevcutY) * damp;
        mevcutZ += (hedefZ - mevcutZ) * damp;
        mevcutOlcek += (hedefOlcek - mevcutOlcek) * damp;
      } else {
        mevcutX = basX + (hedefX - basX) * e;
        mevcutY = basY + (hedefY - basY) * e;
        mevcutZ = basZ + (hedefZ - basZ) * e;
        mevcutOlcek = 0.65 + (1.0 - 0.65) * e;
      }

      tabloMat.uniforms.uOlus.value = p;
      tabloMat.uniforms.uCozul.value = 0;
      tabloMat.uniforms.uAlpha.value = smoothstep(0, 0.14, p);

      tabloGrup.position.set(mevcutX, mevcutY + salinimY * e, mevcutZ);
      tabloGrup.rotation.set(BASE_RX + salinimRx * e, BASE_RY, salinimRz * e, 'YXZ');
      tabloGrup.scale.setScalar(mevcutOlcek + nefesKatki);

      // Ruhsal isik seridi zarlardan tablete uzanir
      const hedefIsik = yuruyor ? 0 : smoothstep(0.0, 0.32, p);
      isikAlpha += (hedefIsik - isikAlpha) * (1 - Math.exp(-d * 8.0));

      if (p >= 1) {
        durum = 'acik';
        tabloMat.uniforms.uOlus.value = 1;
        tabloMat.uniforms.uAlpha.value = 1;
      }
    } else if (durum === 'acik') {
      const damp = 1 - Math.exp(-d * 5.5);
      mevcutX += (hedefX - mevcutX) * damp;
      mevcutY += (hedefY - mevcutY) * damp;
      mevcutZ += (hedefZ - mevcutZ) * damp;
      mevcutOlcek += (hedefOlcek - mevcutOlcek) * damp;

      tabloGrup.position.set(mevcutX, mevcutY + salinimY, mevcutZ);
      tabloGrup.rotation.set(BASE_RX + salinimRx, BASE_RY, salinimRz, 'YXZ');
      tabloGrup.scale.setScalar(mevcutOlcek + nefesKatki);

      const hedefIsik = yuruyor ? 0 : 0.72 + Math.sin(zaman * 2.6) * 0.12;
      isikAlpha += (hedefIsik - isikAlpha) * (1 - Math.exp(-d * 4.5));
    } else if (durum === 'cozul') {
      cozulT += d;
      const p = clamp01(cozulT / COZUL_SURE);
      const e = easeOutCubic(p);

      mevcutY = cozulBasY + e * 0.35;
      tabloGrup.position.set(mevcutX, mevcutY + salinimY * (1 - p), mevcutZ);
      tabloGrup.rotation.set(BASE_RX + salinimRx, BASE_RY, salinimRz, 'YXZ');
      tabloGrup.scale.setScalar(mevcutOlcek * (1 + e * 0.04));

      tabloMat.uniforms.uCozul.value = p;
      tabloMat.uniforms.uAlpha.value = 1 - smoothstep(0.62, 1.0, p);

      isikAlpha *= Math.exp(-d * 10.0);

      if (p >= 1) {
        durum = 'kapali';
        tabloGrup.visible = false;
        isikMesh.visible = false;
        isikAlpha = 0;
      }
    }

    // Isik seridini guncelle
    if (isikMesh.visible) {
      if (isikAlpha < 0.004 && (yuruyor || durum !== 'olus')) {
        isikMesh.visible = false;
        isikMat.uniforms.uAlpha.value = 0;
      } else {
        isikMat.uniforms.uAlpha.value = isikAlpha;
        const yukseklik = Math.max(0.25, (tabloGrup.position.y - 0.55) - 0.42);
        isikMesh.position.set(
          isikMidX + (mevcutX - isikMidX) * 0.25,
          0.42,
          isikMidZ + (mevcutZ - isikMidZ) * 0.25
        );
        isikMesh.scale.set(0.85 + isikAlpha * 0.2, yukseklik / 1.85, 1);
      }
    }

    // Ruhsal piksel bloklarini guncelle
    if (parcaAktifSayi > 0) {
      let kalanAktif = 0;
      for (let i = 0; i < PARCA_SAYI; i++) {
        const p = parcalar[i];
        if (!p.aktif) continue;

        p.t += d;
        const yerelT = p.t - p.gecikme;
        if (yerelT < 0) {
          parcaMesh.setMatrixAt(i, _sifirMat);
          kalanAktif++;
          continue;
        }

        const u = yerelT / p.sure;
        if (u >= 1) {
          p.aktif = false;
          parcaMesh.setMatrixAt(i, _sifirMat);
          continue;
        }

        kalanAktif++;

        if (p.tip === 'topla') {
          const e = easeInOutQuad(u);
          tabletNoktasiMasa(p.hedefX, p.hedefY, _pos);

          const yay = Math.sin(u * PI);
          const aci = p.swirlAci + u * p.swirlHiz;
          const r = p.swirlR * yay;

          const x = p.basX + (_pos.x - p.basX) * e + Math.cos(aci) * r;
          const y = p.basY + (_pos.y - p.basY) * e + yay * 0.26;
          const z = p.basZ + (_pos.z - p.basZ) * e + Math.sin(aci) * r;
          _pos.set(x, y, z);

          // Baslangicta buyur, tablete otururken yumusakca eriyip kaybolur
          const s = p.boyut * smoothstep(0.0, 0.16, u) * (1 - smoothstep(0.76, 1.0, u));
          _scl.setScalar(s);
          _euler.set(p.rx + yerelT * p.vrx, p.ry + yerelT * p.vry, p.rz + yerelT * p.vrz);
          _quat.setFromEuler(_euler);
          _mat4.compose(_pos, _quat, _scl);
          parcaMesh.setMatrixAt(i, _mat4);
        } else {
          // 'kor': tabletten ayrilip ruh koru gibi yukari suzulen piksel bloklari
          const e = easeOutCubic(u);
          const aci = p.swirlAci + yerelT * p.swirlHiz;
          const r = p.swirlR * u;
          const x = p.basX + p.vx * e * 0.55 + Math.cos(aci) * r;
          const y = p.basY + p.vy * e * 0.72 + yerelT * 0.35;
          const z = p.basZ + p.vz * e * 0.55 + Math.sin(aci) * r;
          _pos.set(x, y, z);

          const s = p.boyut * smoothstep(0.0, 0.10, u) * (1 - smoothstep(0.52, 1.0, u));
          _scl.setScalar(s);
          _euler.set(p.rx + yerelT * p.vrx, p.ry + yerelT * p.vry, p.rz + yerelT * p.vrz);
          _quat.setFromEuler(_euler);
          _mat4.compose(_pos, _quat, _scl);
          parcaMesh.setMatrixAt(i, _mat4);
        }
      }

      parcaAktifSayi = kalanAktif;
      parcaMesh.instanceMatrix.needsUpdate = true;
      if (parcaAktifSayi === 0) {
        parcaMesh.visible = false;
      }
    }
  }

  return { goster, geriSay, kapat, guncelle };
}
