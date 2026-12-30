// Gerçek zamanlı Three.js 3D yırtılabilir kira makbuzu + 3D ahşap damga motoru
import * as THREE from 'three';
import { paraBicimle } from './oyunMotoru.js';

const PI = Math.PI;
const DOKU_W = 1024;
const DOKU_H = 1152;
const MASA_HEDEF = new THREE.Vector3(0.72, 1.43, 0.72);
const DAMGA_X = 0.42;
const DAMGA_Y = 0.05;
const DAMGA_ACI = -13 * PI / 180;
const BUKUM_R = 1.15;
const MAX_BUKUM_ACI = 0.76; // ~43 derece: gercek kagit gibi bukulur, salyangoz gibi icine dolanmaz

// Zar sayaci (zarTablo.js) tarzinda alttan yukariya piksel-blok olusum + canli kagit shaderi
const FIS_VS = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  void main() {
    vUv = uv;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FIS_FS = /* glsl */ `
  uniform sampler2D tMap;
  uniform float uOlus;
  uniform float uCozul;
  uniform float uAlpha;
  uniform float uTime;
  uniform vec3 uAccent;
  varying vec2 vUv;
  varying vec3 vNormalView;

  float hash(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  void main() {
    vec2 cell = floor(vUv * vec2(24.0, 28.0));
    float jit = hash(cell) * 0.22;

    // Alttan yukariya piksel-blok olusum maskesi (zarTablo tarzi)
    float mIn = smoothstep(vUv.y + jit - 0.14, vUv.y + jit + 0.04, uOlus * 1.28);

    // Yirtildiktan sonra hizli piksel-blok cozulme maskesi
    float mOut = 1.0 - smoothstep(
      (1.0 - vUv.y) * 0.45 + jit * 2.0 - 0.12,
      (1.0 - vUv.y) * 0.45 + jit * 2.0 + 0.08,
      uCozul * 1.35
    );

    float mask = mIn * mOut;
    if (mask * uAlpha < 0.004) discard;

    // Olusan ve cozulen sinirda sicak altin-pirinc piksel kivilcimi
    float sparkIn = mIn * (1.0 - mIn) * 4.0 * step(0.002, uOlus) * (1.0 - smoothstep(0.92, 1.0, uOlus));
    float sparkOut = mOut * (1.0 - mOut) * 4.0 * step(0.002, uCozul);
    float spark = clamp(sparkIn + sparkOut, 0.0, 1.0);

    vec4 tex = texture2D(tMap, vUv);
    // Kagit 3D bukuldugunde dogal isik/golge derinligi (soluklasmadan canli!)
    float bukumIsik = 0.78 + 0.22 * abs(vNormalView.z);
    vec3 sparkCol = mix(uAccent, vec3(0.96, 0.90, 0.76), 0.45);
    vec3 col = tex.rgb * bukumIsik + sparkCol * spark * 1.25;
    float alpha = clamp(tex.a * mask + spark * 0.75, 0.0, 1.0) * uAlpha;

    gl_FragColor = vec4(col, alpha);
  }
`;

const easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

const easeInOutQuad = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInCubic = (t) => t * t * t;

function ilkMeshBul(nesne) {
  if (!nesne) return null;
  if (nesne.isMesh) return nesne;
  let bulunan = null;
  nesne.traverse((c) => {
    if (!bulunan && c.isMesh) bulunan = c;
  });
  return bulunan;
}

function geometriHazirla(mesh) {
  const geo = mesh.geometry.clone();
  mesh.updateWorldMatrix(true, false);
  // Yerel donusumu geometriye gom ki kocan ve govde ayni koordinat uzayini paylassin
  const m = mesh.matrixWorld;
  const esitlik = new THREE.Matrix4().identity();
  if (!m.equals(esitlik)) {
    geo.applyMatrix4(m);
  }
  geo.computeBoundingBox();
  return geo;
}

function ortalamaV(geo) {
  const uv = geo.attributes.uv;
  if (!uv || uv.count === 0) return 0.5;
  let toplam = 0;
  for (let i = 0; i < uv.count; i++) toplam += uv.getY(i);
  return toplam / uv.count;
}

function tabanKagitOlustur() {
  const c = document.createElement('canvas');
  c.width = DOKU_W;
  c.height = DOKU_H;
  const g = c.getContext('2d');

  // Sicak eskitilmis Rize tahsilat makbuzu zemini
  const grad = g.createLinearGradient(0, 0, DOKU_W, DOKU_H);
  grad.addColorStop(0, '#f8eed4');
  grad.addColorStop(0.5, '#f5e8c7');
  grad.addColorStop(1, '#ecd9ad');
  g.fillStyle = grad;
  g.fillRect(0, 0, DOKU_W, DOKU_H);

  // Ince kagit dokusu (deterministik)
  let s = 5353;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 6500; i++) {
    const x = rnd() * DOKU_W;
    const y = rnd() * DOKU_H;
    const koyu = rnd() > 0.45;
    g.fillStyle = koyu ? 'rgba(112, 82, 44, 0.045)' : 'rgba(255, 252, 240, 0.08)';
    g.fillRect(x, y, 2 + rnd() * 3, 2 + rnd() * 2);
  }

  // Yatay ince defter cizgileri
  g.strokeStyle = 'rgba(138, 104, 62, 0.09)';
  g.lineWidth = 1.5;
  for (let y = 72; y < DOKU_H - 40; y += 44) {
    g.beginPath();
    g.moveTo(28, y);
    g.lineTo(DOKU_W - 28, y);
    g.stroke();
  }

  // Solda cift kirmizi defter kenar cizgisi
  g.strokeStyle = 'rgba(166, 52, 36, 0.42)';
  g.lineWidth = 3.5;
  g.beginPath();
  g.moveTo(74, 24);
  g.lineTo(74, DOKU_H - 24);
  g.stroke();
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(85, 24);
  g.lineTo(85, DOKU_H - 24);
  g.stroke();

  // Sicak sepya kose vinyeti
  const vig = g.createRadialGradient(
    DOKU_W * 0.5, DOKU_H * 0.48, DOKU_W * 0.28,
    DOKU_W * 0.5, DOKU_H * 0.5, DOKU_W * 0.82
  );
  vig.addColorStop(0, 'rgba(120, 82, 38, 0)');
  vig.addColorStop(0.75, 'rgba(120, 82, 38, 0.06)');
  vig.addColorStop(1, 'rgba(94, 60, 26, 0.24)');
  g.fillStyle = vig;
  g.fillRect(0, 0, DOKU_W, DOKU_H);

  // Ince ic cerceve
  g.strokeStyle = 'rgba(128, 92, 48, 0.28)';
  g.lineWidth = 3;
  g.strokeRect(24, 24, DOKU_W - 48, DOKU_H - 48);

  return c;
}

export function kiraFis3dKur({ scene, camera, gltfYukle }) {
  const kok = new THREE.Group();
  kok.name = 'kira_fis_3d';
  kok.visible = false;
  scene.add(kok);

  const fisGrup = new THREE.Group();
  kok.add(fisGrup);

  const damgaGrup = new THREE.Group();
  damgaGrup.visible = false;
  fisGrup.add(damgaGrup);

  // Dinamik 1024x1152 makbuz dokusu
  const hasDoc = typeof document !== 'undefined';
  const tabanCanvas = hasDoc ? tabanKagitOlustur() : null;
  const dokuCanvas = hasDoc ? document.createElement('canvas') : null;
  if (dokuCanvas) {
    dokuCanvas.width = DOKU_W;
    dokuCanvas.height = DOKU_H;
  }
  const dokuCtx = dokuCanvas?.getContext('2d') ?? null;
  const tex = dokuCanvas ? new THREE.CanvasTexture(dokuCanvas) : null;
  if (tex) {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
  }

  function fisShaderMatOlustur() {
    return new THREE.ShaderMaterial({
      uniforms: {
        tMap: { value: tex },
        uOlus: { value: 0 },
        uCozul: { value: 0 },
        uAlpha: { value: 1 },
        uTime: { value: 0 },
        uAccent: { value: new THREE.Color('#d19b54') },
      },
      vertexShader: FIS_VS,
      fragmentShader: FIS_FS,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: true,
    });
  }

  const kocanMat = fisShaderMatOlustur();
  const govdeMat = fisShaderMatOlustur();

  let hazir = false;
  let kocanMesh = null;
  let govdeMesh = null;
  let kocanBaz = null;
  let govdeBaz = null;
  let damgaMatler = [];

  let minX = -1.2;
  let maxX = 1.2;
  let minY = -1.35;
  let maxY = 1.35;
  let seamY = 0.62;

  // Animasyon ve makbuz durumu
  let durum = 'gizli'; // 'gizli' | 'giris' | 'bekle' | 'damga' | 'yirt'
  let t = 0;
  let nabiz = 0;
  let darbe = 0;
  let damgaVuruldu = false;
  let damgaSes = null;

  let veri = {
    odeyenAd: '',
    odeyenRenk: '#e8604b',
    alanAd: '',
    alanRenk: '#d19b54',
    kareAd: '',
    hedefTutar: 0,
    sayilan: 0,
    fisNo: '53-42',
    damgali: false,
  };

  // Gecici vektorler (GC yok)
  const _fwd = new THREE.Vector3();
  const _yuk = new THREE.Vector3();
  const _pos = new THREE.Vector3();

  function dokuCiz() {
    if (!dokuCtx || !tabanCanvas || !tex) return;
    const g = dokuCtx;
    g.drawImage(tabanCanvas, 0, 0);

    const seamFrac = THREE.MathUtils.clamp((maxY - seamY) / Math.max(0.01, maxY - minY), 0.16, 0.42);
    const seamPx = Math.round(seamFrac * DOKU_H);

    // --- UST KOCAN (0 .. seamPx) ---
    const kocanOrtaY = Math.round(seamPx * 0.5);
    g.fillStyle = '#3b2416';
    g.font = 'bold 42px Georgia, "Times New Roman", serif';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    const ustBaslik = veri.kareAd ? `✦ RİZE · ${veri.kareAd.toUpperCase()}` : '✦ RİZE TAHSİLAT';
    g.fillText(ustBaslik, 114, kocanOrtaY - 22, 620);

    g.fillStyle = '#8b3526';
    g.font = 'bold 34px "Courier New", monospace';
    g.textAlign = 'right';
    g.fillText(`№ ${veri.fisNo}`, DOKU_W - 56, kocanOrtaY - 22);

    g.fillStyle = 'rgba(92, 62, 34, 0.72)';
    g.font = 'bold 22px Georgia, serif';
    g.textAlign = 'left';
    g.fillText('TAHSİLAT KOÇANI · RİZE TURU', 116, kocanOrtaY + 30);

    // Yirtma kilavuzu (ince kesikli cizgi — makas yok)
    g.save();
    g.strokeStyle = 'rgba(116, 76, 40, 0.38)';
    g.lineWidth = 2.5;
    g.setLineDash([12, 10]);
    g.beginPath();
    g.moveTo(46, seamPx);
    g.lineTo(DOKU_W - 46, seamPx);
    g.stroke();
    g.restore();

    // --- ALT GOVDE (seamPx .. DOKU_H) ---
    const govdeBas = seamPx + 66;

    // "KİRA MAKBUZU" alt basligi + dekoratif cizgiler
    g.fillStyle = '#6c4928';
    g.font = 'bold 34px Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('K İ R A   M A K B U Z U', DOKU_W * 0.5 + 18, govdeBas);

    g.strokeStyle = 'rgba(145, 98, 52, 0.36)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(130, govdeBas + 36);
    g.lineTo(DOKU_W - 76, govdeBas + 36);
    g.stroke();

    // Canli sayilan buyuk kira tutari
    const tutarY = govdeBas + 158;
    const tutarMetin = paraBicimle(veri.sayilan);
    g.save();
    g.font = 'bold 124px Georgia, "Times New Roman", serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = 'rgba(92, 24, 16, 0.14)';
    g.fillText(tutarMetin, DOKU_W * 0.5 + 22, tutarY + 5, DOKU_W - 210);
    g.fillStyle = '#a03424';
    g.fillText(tutarMetin, DOKU_W * 0.5 + 18, tutarY, DOKU_W - 210);
    g.restore();

    // Odeyen -> Alan satiri (renkli noktalarla)
    const kisiY = tutarY + 132;
    g.save();
    g.fillStyle = 'rgba(116, 82, 44, 0.08)';
    g.beginPath();
    g.roundRect(126, kisiY - 40, DOKU_W - 202, 80, 14);
    g.fill();

    g.font = 'bold 40px Georgia, serif';
    g.textBaseline = 'middle';
    const odeyenAd = veri.odeyenAd || 'Ödeyen';
    const alanAd = veri.alanAd || 'Alan';
    const okMetin = '  →  ';
    const wSol = g.measureText(odeyenAd).width;
    const wOk = g.measureText(okMetin).width;
    const wSag = g.measureText(alanAd).width;
    const noktaCap = 24;
    const ara = 14;
    const toplamW = noktaCap + ara + wSol + wOk + noktaCap + ara + wSag;
    let x = DOKU_W * 0.5 + 18 - toplamW * 0.5;

    // Odeyen noktasi + adi
    g.fillStyle = veri.odeyenRenk || '#e8604b';
    g.beginPath();
    g.arc(x + noktaCap * 0.5, kisiY, noktaCap * 0.5, 0, PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(42, 24, 14, 0.35)';
    g.lineWidth = 2.5;
    g.stroke();
    x += noktaCap + ara;

    g.fillStyle = '#332014';
    g.textAlign = 'left';
    g.fillText(odeyenAd, x, kisiY);
    x += wSol;

    g.fillStyle = '#8b5e34';
    g.fillText(okMetin, x, kisiY);
    x += wOk;

    // Alan noktasi + adi
    g.fillStyle = veri.alanRenk || '#d19b54';
    g.beginPath();
    g.arc(x + noktaCap * 0.5, kisiY, noktaCap * 0.5, 0, PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(42, 24, 14, 0.35)';
    g.lineWidth = 2.5;
    g.stroke();
    x += noktaCap + ara;

    g.fillStyle = '#332014';
    g.fillText(alanAd, x, kisiY);
    g.restore();

    // Alt barkod + makbuz seri no
    const barkodY = DOKU_H - 184;
    const barkodH = 74;
    const barkodBasX = 166;
    const barkodSonX = DOKU_W - 122;
    let bx = barkodBasX;
    let bs = 5319;
    g.fillStyle = 'rgba(48, 32, 20, 0.78)';
    while (bx < barkodSonX) {
      bs = (bs * 1103515245 + 12345) & 0x7fffffff;
      const w = 3 + (bs % 9);
      const bos = 4 + ((bs >> 4) % 7);
      if (bx + w <= barkodSonX) g.fillRect(bx, barkodY, w, barkodH);
      bx += w + bos;
    }

    g.fillStyle = 'rgba(72, 48, 28, 0.68)';
    g.font = 'bold 22px "Courier New", monospace';
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.fillText(`* RIZE-${veri.fisNo}-KIRA-${String(veri.hedefTutar || 0).padStart(4, '0')} *`, DOKU_W * 0.5 + 18, barkodY + barkodH + 14);

    // Damga ("ÖDENDİ")
    if (veri.damgali) {
      const u = THREE.MathUtils.clamp((DAMGA_X - minX) / Math.max(0.01, maxX - minX), 0.15, 0.85);
      const vTop = THREE.MathUtils.clamp((maxY - DAMGA_Y) / Math.max(0.01, maxY - minY), 0.25, 0.85);
      const cx = u * DOKU_W;
      const cy = vTop * DOKU_H;

      g.save();
      g.translate(cx, cy);
      g.rotate(DAMGA_ACI);
      g.strokeStyle = 'rgba(176, 30, 22, 0.88)';
      g.fillStyle = 'rgba(176, 30, 22, 0.88)';

      const sw = 328;
      const sh = 128;
      // Dis kalin cerceve
      g.lineWidth = 9;
      g.beginPath();
      g.roundRect(-sw * 0.5, -sh * 0.5, sw, sh, 16);
      g.stroke();
      // Ic ince cerceve
      g.lineWidth = 3.5;
      g.beginPath();
      g.roundRect(-sw * 0.5 + 11, -sh * 0.5 + 11, sw - 22, sh - 22, 10);
      g.stroke();

      // Hafif murekkep lekesi dolgusu
      g.fillStyle = 'rgba(176, 30, 22, 0.08)';
      g.fillRect(-sw * 0.5 + 12, -sh * 0.5 + 12, sw - 24, sh - 24);

      g.fillStyle = 'rgba(176, 30, 22, 0.9)';
      g.font = '900 66px Georgia, "Times New Roman", serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('ÖDENDİ', 0, 4);
      g.restore();
    }

    tex.needsUpdate = true;
  }

  function vertexleriSifirla() {
    if (kocanMesh && kocanBaz) {
      const p = kocanMesh.geometry.attributes.position;
      p.array.set(kocanBaz);
      p.needsUpdate = true;
      kocanMesh.geometry.computeVertexNormals();
      kocanMesh.position.set(0, 0, 0);
      kocanMesh.rotation.set(0, 0, 0);
    }
    if (govdeMesh && govdeBaz) {
      const p = govdeMesh.geometry.attributes.position;
      p.array.set(govdeBaz);
      p.needsUpdate = true;
      govdeMesh.geometry.computeVertexNormals();
      govdeMesh.position.set(0, 0, 0);
      govdeMesh.rotation.set(0, 0, 0);
    }
  }

  function kagitDalgaUygula(mesh, baz, genlik, faz, darbeGuc = 0) {
    if (!mesh || !baz) return;
    const p = mesh.geometry.attributes.position;
    const arr = p.array;
    const n = p.count;
    for (let i = 0; i < n; i++) {
      const i3 = i * 3;
      const x = baz[i3];
      const y = baz[i3 + 1];
      const z = baz[i3 + 2];
      let dz = genlik * (Math.sin(y * 2.2 + faz) * 0.65 + Math.cos(x * 1.7 + faz * 0.7) * 0.35);
      if (darbeGuc > 0.001) {
        const dx = x - DAMGA_X;
        const dy = y - DAMGA_Y;
        const d2 = dx * dx + dy * dy;
        dz -= darbeGuc * 0.14 * Math.exp(-d2 * 2.4);
      }
      arr[i3] = x;
      arr[i3 + 1] = y;
      arr[i3 + 2] = z + dz;
    }
    p.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
  }

  function kocanBukumUygula(tearX, R, maxAci = MAX_BUKUM_ACI) {
    if (!kocanMesh || !kocanBaz) return;
    const p = kocanMesh.geometry.attributes.position;
    const arr = p.array;
    const n = p.count;
    const maxYay = R * maxAci;
    const sinM = Math.sin(maxAci);
    const cosM = Math.cos(maxAci);
    for (let i = 0; i < n; i++) {
      const i3 = i * 3;
      const x = kocanBaz[i3];
      const y = kocanBaz[i3 + 1];
      const z = kocanBaz[i3 + 2];
      if (x > tearX) {
        const d = x - tearX;
        let bx;
        let bz;
        if (d <= maxYay) {
          const theta = d / R;
          bx = tearX + R * Math.sin(theta);
          bz = R * (1 - Math.cos(theta));
        } else {
          // Bukum acisi dolduktan sonra gercek kagit gibi teget dogrultusunda duz devam eder
          const fazla = d - maxYay;
          bx = tearX + R * sinM + fazla * cosM;
          bz = R * (1 - cosM) + fazla * sinM;
        }
        // Ucgen dislerden netce yukari-one kalkis
        const kalkis = d * 0.22;
        arr[i3] = bx;
        arr[i3 + 1] = y + kalkis;
        arr[i3 + 2] = z + bz;
      } else {
        arr[i3] = x;
        arr[i3 + 1] = y;
        arr[i3 + 2] = z;
      }
    }
    p.needsUpdate = true;
    kocanMesh.geometry.computeVertexNormals();
  }

  function govdeYirtilmaUygula(tearX, gerginlik, dalgaFaz, dalgaGenlik) {
    if (!govdeMesh || !govdeBaz) return;
    const p = govdeMesh.geometry.attributes.position;
    const arr = p.array;
    const n = p.count;
    for (let i = 0; i < n; i++) {
      const i3 = i * 3;
      const x = govdeBaz[i3];
      const y = govdeBaz[i3 + 1];
      const z = govdeBaz[i3 + 2];
      const ustYakin = THREE.MathUtils.smoothstep(y, seamY - 0.55, seamY + 0.08);
      const dx = (x - tearX) / 0.36;
      const cek = gerginlik * ustYakin * Math.exp(-dx * dx);
      const dalga = dalgaGenlik * Math.sin(x * 2.1 + y * 1.8 + dalgaFaz);
      arr[i3] = x;
      arr[i3 + 1] = y + cek * 0.032;
      arr[i3 + 2] = z + cek * 0.045 + dalga;
    }
    p.needsUpdate = true;
    govdeMesh.geometry.computeVertexNormals();
  }

  function damgaOpaklik(a) {
    for (const m of damgaMatler) {
      m.opacity = a;
      m.depthWrite = a > 0.15;
    }
  }

  function konumGuncelle() {
    if (!camera) return;
    camera.getWorldDirection(_fwd);
    _yuk.set(0, 1, 0).applyQuaternion(camera.quaternion);

    const camDist = camera.position.distanceTo(MASA_HEDEF);
    // Sinema DoF odak araligi [focus - 9.5, focus + 9.2] icinde net kalsin
    const dist = Math.max(10, Math.min(camDist - 7.5, 44));
    const visH = 2 * dist * Math.tan(THREE.MathUtils.degToRad((camera.fov || 16) * 0.5));
    const fisBoy = Math.max(0.5, maxY - minY);
    const bazOlcek = (visH * 0.245) / fisBoy;

    _pos.copy(camera.position).addScaledVector(_fwd, dist).addScaledVector(_yuk, visH * 0.14);
    kok.position.copy(_pos);
    kok.quaternion.copy(camera.quaternion);
    kok.scale.setScalar(bazOlcek);
  }

  function kapat() {
    durum = 'gizli';
    t = 0;
    nabiz = 0;
    darbe = 0;
    damgaVuruldu = false;
    damgaSes = null;
    kok.visible = false;
    damgaGrup.visible = false;
    kocanMat.uniforms.uOlus.value = 0;
    kocanMat.uniforms.uCozul.value = 0;
    kocanMat.uniforms.uAlpha.value = 1;
    govdeMat.uniforms.uOlus.value = 0;
    govdeMat.uniforms.uCozul.value = 0;
    govdeMat.uniforms.uAlpha.value = 1;
    kocanMat.depthWrite = true;
    govdeMat.depthWrite = true;
    damgaOpaklik(1);
    fisGrup.position.set(0, 0, 0);
    fisGrup.rotation.set(0, 0, 0);
    fisGrup.scale.setScalar(1);
    vertexleriSifirla();
  }

  function goster({
    odeyenAd = '',
    odeyenRenk = '#e8604b',
    alanAd = '',
    alanRenk = '#d19b54',
    kareAd = '',
    tutar = 0,
  } = {}) {
    if (!hazir) return;
    kapat();
    veri = {
      odeyenAd,
      odeyenRenk,
      alanAd,
      alanRenk,
      kareAd,
      hedefTutar: tutar,
      sayilan: 0,
      fisNo: `53-${String(Math.floor(10 + Math.random() * 89))}`,
      damgali: false,
    };
    dokuCiz();
    const vurgu = new THREE.Color(alanRenk || '#d19b54');
    kocanMat.uniforms.uAccent.value.copy(vurgu);
    govdeMat.uniforms.uAccent.value.copy(vurgu);
    durum = 'giris';
    t = 0;
    kok.visible = true;
    konumGuncelle();
  }

  function tutarGuncelle(sayilan) {
    if (!hazir || durum === 'gizli') return;
    veri.sayilan = sayilan;
    nabiz = 1;
    dokuCiz();
  }

  function damgaVur(ses = null) {
    if (!hazir || durum === 'gizli') return;
    veri.sayilan = veri.hedefTutar || veri.sayilan;
    veri.damgali = true;
    darbe = 1;
    damgaVuruldu = true;
    damgaGrup.visible = false;
    ses?.deste?.();
    dokuCiz();
  }

  function yirt(ses = null) {
    if (!hazir || durum === 'gizli' || durum === 'yirt') return;
    ses?.yirtilma?.();
    if (!veri.damgali) {
      veri.sayilan = veri.hedefTutar || veri.sayilan;
      veri.damgali = true;
      dokuCiz();
    }
    durum = 'yirt';
    t = 0;
    damgaGrup.visible = false;
  }

  function guncelle(dt) {
    if (!hazir || durum === 'gizli') return false;
    const d = Math.min(Math.max(dt || 0, 0), 0.05);
    t += d;
    if (nabiz > 0) nabiz = Math.max(0, nabiz - d / 0.14);
    if (darbe > 0) darbe = Math.max(0, darbe - d / 0.22);

    konumGuncelle();
    kocanMat.uniforms.uTime.value += d;
    govdeMat.uniforms.uTime.value += d;

    const bazTiltZ = THREE.MathUtils.degToRad(-2.0);
    const nabizOlcek = 1 + 0.036 * Math.sin(nabiz * PI);

    if (durum === 'giris') {
      // Zar sayaci gibi alttan yukariya tatli piksel-blok olusum + hafif yukselis
      const sure = 0.54;
      const p = Math.min(1, t / sure);
      const e = easeOutCubic(p);
      fisGrup.scale.setScalar((0.92 + 0.08 * e) * nabizOlcek);
      fisGrup.position.set(0, (1 - e) * -0.18, 0);
      fisGrup.rotation.set(0.03, 0, bazTiltZ);

      kocanMat.uniforms.uOlus.value = p;
      govdeMat.uniforms.uOlus.value = p;
      kocanMat.uniforms.uCozul.value = 0;
      govdeMat.uniforms.uCozul.value = 0;
      kocanMat.uniforms.uAlpha.value = 1;
      govdeMat.uniforms.uAlpha.value = 1;
      kocanMat.depthWrite = p > 0.35;
      govdeMat.depthWrite = p > 0.35;

      if (p >= 1) {
        durum = 'bekle';
        t = 0;
      }
      return true;
    }

    if (durum === 'bekle') {
      const darbeGeri = darbe * 0.09;
      fisGrup.scale.setScalar(nabizOlcek * (1 - darbe * 0.03));
      fisGrup.position.set(0, Math.sin(t * 2.6) * 0.012 - darbe * 0.02, -darbeGeri);
      fisGrup.rotation.set(0.03 + darbe * 0.05, Math.sin(t * 1.9) * 0.01, bazTiltZ);
      kocanMat.uniforms.uOlus.value = 1;
      govdeMat.uniforms.uOlus.value = 1;
      kocanMat.uniforms.uCozul.value = 0;
      govdeMat.uniforms.uCozul.value = 0;
      kocanMat.uniforms.uAlpha.value = 1;
      govdeMat.uniforms.uAlpha.value = 1;
      kagitDalgaUygula(kocanMesh, kocanBaz, 0.006, t * 3.4, darbe * 0.35);
      kagitDalgaUygula(govdeMesh, govdeBaz, 0.006, t * 3.4, darbe * 0.75);
      return true;
    }

    if (durum === 'damga') {
      const vurSure = 0.16;
      const basSure = 0.28;
      const kalkSure = 0.56;

      if (t < vurSure) {
        const p = easeInCubic(t / vurSure);
        damgaGrup.position.set(
          THREE.MathUtils.lerp(DAMGA_X + 0.38, DAMGA_X, p),
          THREE.MathUtils.lerp(DAMGA_Y + 0.36, DAMGA_Y, p),
          THREE.MathUtils.lerp(1.85, 0.02, p)
        );
        damgaGrup.rotation.set(
          THREE.MathUtils.lerp(0.38, 0, p),
          THREE.MathUtils.lerp(-0.28, 0, p),
          DAMGA_ACI
        );
        damgaOpaklik(Math.min(1, (t / vurSure) * 2.4));
      } else {
        if (!damgaVuruldu) {
          damgaVuruldu = true;
          darbe = 1;
          veri.damgali = true;
          dokuCiz();
          damgaSes?.deste?.();
        }
        if (t < basSure) {
          const p = (t - vurSure) / (basSure - vurSure);
          damgaGrup.position.set(DAMGA_X, DAMGA_Y, 0.012 + Math.sin(p * PI) * 0.01);
          damgaGrup.rotation.set(0, 0, DAMGA_ACI);
          damgaOpaklik(1);
        } else {
          const p = Math.min(1, (t - basSure) / (kalkSure - basSure));
          const e = easeOutCubic(p);
          damgaGrup.position.set(
            THREE.MathUtils.lerp(DAMGA_X, DAMGA_X + 0.48, e),
            THREE.MathUtils.lerp(DAMGA_Y, DAMGA_Y + 0.52, e),
            THREE.MathUtils.lerp(0.02, 1.95, e)
          );
          damgaGrup.rotation.set(0.32 * e, -0.22 * e, DAMGA_ACI);
          damgaOpaklik(1 - THREE.MathUtils.smoothstep(p, 0.25, 1));
          if (p >= 1) {
            damgaGrup.visible = false;
            durum = 'bekle';
            t = 0;
          }
        }
      }

      const darbeGeri = darbe * 0.08;
      fisGrup.scale.setScalar(nabizOlcek * (1 - darbe * 0.025));
      fisGrup.position.set(0, -darbe * 0.03, -darbeGeri);
      fisGrup.rotation.set(0.04 + darbe * 0.06, 0, bazTiltZ);
      kagitDalgaUygula(kocanMesh, kocanBaz, 0.012, t * 4, darbe * 0.45);
      kagitDalgaUygula(govdeMesh, govdeBaz, 0.012, t * 4, darbe);
      return true;
    }

    if (durum === 'yirt') {
      const yirtSure = 0.40;
      const cikisSure = 0.34;

      fisGrup.scale.setScalar(1);
      fisGrup.position.set(0, 0, 0);
      fisGrup.rotation.set(0.03, 0, bazTiltZ);
      kocanMat.uniforms.uOlus.value = 1;
      govdeMat.uniforms.uOlus.value = 1;

      if (t < yirtSure) {
        const p = Math.min(1, t / yirtSure);
        const tearX = THREE.MathUtils.lerp(maxX, minX, easeInOutQuad(p));
        kocanBukumUygula(tearX, BUKUM_R, MAX_BUKUM_ACI);
        govdeYirtilmaUygula(tearX, Math.sin(p * PI) * 0.7, t * 8, 0.004);
        kocanMat.uniforms.uCozul.value = 0;
        govdeMat.uniforms.uCozul.value = 0;
        kocanMat.uniforms.uAlpha.value = 1;
        govdeMat.uniforms.uAlpha.value = 1;
        kocanMat.depthWrite = true;
        govdeMat.depthWrite = true;
      } else {
        const q = Math.min(1, (t - yirtSure) / cikisSure);
        const eq = easeOutCubic(q);
        const iq = easeInCubic(q);

        // 1) Ust kocan: yirtilma momentumuyla sol-yukari temizce ucup gider
        const gevsekAci = THREE.MathUtils.lerp(MAX_BUKUM_ACI, 0.14, eq);
        kocanBukumUygula(minX - 0.02, BUKUM_R, gevsekAci);
        if (kocanMesh) {
          kocanMesh.position.set(-1.45 * eq, 1.15 * eq, 0.42 * eq);
          kocanMesh.rotation.set(-0.14 * eq, -0.1 * eq, 0.24 * eq);
        }
        kocanMat.uniforms.uCozul.value = 0;
        kocanMat.uniforms.uAlpha.value = 1 - THREE.MathUtils.smoothstep(q, 0.28, 0.92);
        kocanMat.depthWrite = false;

        // 2) Alt makbuz: piksel cozulme YOK — gercek kagit gibi ruzgarla hafifce bukulu asagi-saga suzulup kaybolur
        kagitDalgaUygula(govdeMesh, govdeBaz, 0.055 * eq, t * 11, 0);
        if (govdeMesh) {
          govdeMesh.position.set(0.55 * iq, -1.25 * iq, -0.45 * eq);
          govdeMesh.rotation.set(0.52 * eq, 0.24 * eq, -0.16 * eq);
        }
        govdeMat.uniforms.uCozul.value = 0;
        govdeMat.uniforms.uAlpha.value = 1 - THREE.MathUtils.smoothstep(q, 0.32, 1);
        govdeMat.depthWrite = false;

        if (q >= 1) {
          kapat();
          return false;
        }
      }
      return true;
    }

    return false;
  }

  // GLB asenkron yukleme (hazir olana kadar guvenli no-op)
  if (typeof gltfYukle === 'function') {
    Promise.resolve()
      .then(() => gltfYukle('/models/kira_fis.glb'))
      .then((gltf) => {
        const sahne = gltf?.scene;
        if (!sahne) return;

        const hamKocan = ilkMeshBul(sahne.getObjectByName('fis_kocan'));
        const hamGovde = ilkMeshBul(sahne.getObjectByName('fis_govde'));
        const hamDamga = sahne.getObjectByName('fis_damga');
        if (!hamKocan || !hamGovde) return;

        const kocanGeo = geometriHazirla(hamKocan);
        const govdeGeo = geometriHazirla(hamGovde);

        // UV yonu otomatik tespiti: kocan (ust) v degeri govdeden kucukse flipY=false
        if (tex) {
          const kocanV = ortalamaV(kocanGeo);
          const govdeV = ortalamaV(govdeGeo);
          tex.flipY = kocanV > govdeV;
          tex.needsUpdate = true;
        }

        const kb = kocanGeo.boundingBox;
        const gb = govdeGeo.boundingBox;
        minX = Math.min(kb.min.x, gb.min.x);
        maxX = Math.max(kb.max.x, gb.max.x);
        minY = Math.min(kb.min.y, gb.min.y);
        maxY = Math.max(kb.max.y, gb.max.y);
        seamY = (kb.min.y + gb.max.y) * 0.5;

        kocanBaz = new Float32Array(kocanGeo.attributes.position.array);
        govdeBaz = new Float32Array(govdeGeo.attributes.position.array);

        kocanMesh = new THREE.Mesh(kocanGeo, kocanMat);
        kocanMesh.name = 'fis_kocan';
        kocanMesh.frustumCulled = false;

        govdeMesh = new THREE.Mesh(govdeGeo, govdeMat);
        govdeMesh.name = 'fis_govde';
        govdeMesh.frustumCulled = false;

        fisGrup.add(kocanMesh, govdeMesh);

        if (hamDamga) {
          const damgaKlon = hamDamga.clone(true);
          damgaKlon.position.set(0, 0, 0);
          damgaMatler = [];
          damgaKlon.traverse((c) => {
            if (!c.isMesh) return;
            c.frustumCulled = false;
            const klonMat = (m) => {
              const nm = m.clone();
              nm.transparent = true;
              nm.opacity = 1;
              if (nm.isMeshStandardMaterial) {
                nm.emissive = nm.emissive?.clone?.() ?? new THREE.Color('#3a2414');
                if (nm.emissive.r === 0 && nm.emissive.g === 0 && nm.emissive.b === 0) {
                  nm.emissive.copy(nm.color || new THREE.Color('#6b4226')).multiplyScalar(0.35);
                }
                nm.emissiveIntensity = Math.max(nm.emissiveIntensity || 0, 0.38);
              }
              damgaMatler.push(nm);
              return nm;
            };
            c.material = Array.isArray(c.material) ? c.material.map(klonMat) : klonMat(c.material);
          });
          damgaGrup.add(damgaKlon);
        }

        hazir = true;
      })
      .catch(() => {
        // Model henuz yoksa sessizce 2D yedek kullanilir
      });
  }

  return {
    kok,
    goster,
    tutarGuncelle,
    damgaVur,
    yirt,
    kapat,
    guncelle,
    get hazir() {
      return hazir;
    },
    get aktif() {
      return durum !== 'gizli';
    },
  };
}
