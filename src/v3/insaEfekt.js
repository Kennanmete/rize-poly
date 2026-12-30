import * as THREE from 'three';

const TEMEL_OLCEK = 0.1;
const PI = Math.PI;
const ALTIN_ACI = 2.399963229728653;

// Paylasilan geometriler ve malzemeler (bitir() icinde dispose edilmez)
const BLOK_GEO = new THREE.BoxGeometry(1, 1, 1);
const BLOK_MAT = new THREE.MeshStandardMaterial({
  roughness: 0.42,
  metalness: 0.08,
  emissive: new THREE.Color('#3a2a14'),
  emissiveIntensity: 0.55,
});

const HALKA_GEO = new THREE.RingGeometry(0.36, 0.42, 4);
HALKA_GEO.rotateX(-PI / 2);
HALKA_GEO.rotateY(PI / 4);

const RENK_TAS = new THREE.Color('#9c9689');
const RENK_KREM = new THREE.Color('#efe4cc');
const RENK_ALTIN = new THREE.Color('#ffd86b');
const RENK_BEYAZ = new THREE.Color('#fff5d6');

// Sifir GC icin paylasilan gecici nesneler
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scl = new THREE.Vector3();
const _euler = new THREE.Euler();
const _renk = new THREE.Color();
const _sifirMat = new THREE.Matrix4().makeScale(0, 0, 0);

// Yumusak, elastik Townscaper-tarzi katmanli insa shader'i:
// Kesik discard yerine her yukseklik katmani (temel -> duvar -> cati)
// sira ile yaylanarak (squash & stretch + overshoot) asagidan yukariya yukselir!
function insaShaderEkle(mat, uniforms, catiMi) {
  const klon = mat.clone();
  klon.customProgramCacheKey = () => (catiMi ? 'insa_elastik_cati_v2' : 'insa_elastik_v2');
  klon.onBeforeCompile = (shader) => {
    shader.uniforms.uInsa = uniforms.uInsa;
    shader.uniforms.uBoy = uniforms.uBoy;
    shader.uniforms.uCati = { value: catiMi ? 1.0 : 0.0 };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uInsa;
uniform float uBoy;
uniform float uCati;
varying float vInsaParla;
varying float vInsaGor;

float _easeOutBack(float t) {
  float x = clamp(t, 0.0, 1.0) - 1.0;
  return 1.0 + 2.7 * x * x * x + 1.7 * x * x;
}`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
float _h = clamp(position.y / max(uBoy, 0.01), 0.0, 1.0);
// Piksel sutununa cok hafif organik faz farki (sert kopma olmadan tatli dalga)
vec2 _hucre = floor(position.xz * 0.75);
float _faz = fract(sin(dot(_hucre, vec2(127.1, 311.7))) * 43758.5453) * 0.065;

// Asagidan yukariya akici dalga: once temel, sonra duvar, en son cati!
float _bas = _h * 0.44 + uCati * 0.14 + _faz;
float _lok = clamp((uInsa * 1.18 - _bas) / 0.42, 0.0, 1.0);
vInsaGor = smoothstep(0.0, 0.08, _lok);

// Yayli overshoot + pofuduk squash & stretch
float _yay = _easeOutBack(_lok);
float _esne = sin(_lok * 3.14159265) * (1.0 - _lok);
float _yatay = mix(0.18, 1.0, clamp(_yay, 0.0, 1.12)) + _esne * 0.14;
float _dikey = clamp(_yay, 0.0, 1.16);

// Cati en son hafifce yukaridan suzulup tatli bir "tok" ile oturur; govde alttan yukselir
float _catiInis = uCati * (1.0 - _yay) * 1.35 * step(0.01, _lok);
transformed.xz *= _yatay;
transformed.y = transformed.y * _dikey + _catiInis;

// Yeni yerlesen katmanda sicak altin parilti dalgasi
vInsaParla = sin(_lok * 3.14159265) * (1.0 - smoothstep(0.86, 1.0, uInsa));`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying float vInsaParla;
varying float vInsaGor;`
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
if (vInsaGor < 0.04) discard;`
      )
      .replace(
        '#include <opaque_fragment>',
        `outgoingLight += vec3(0.95, 0.72, 0.30) * vInsaParla * 0.48;
#include <opaque_fragment>`
      );
  };
  klon.needsUpdate = true;
  return klon;
}

export function insaBaslat({
  pencere,
  grup,
  masa,
  pozisyon,
  rotY = 0,
  boy = 6.0,
  catiRenk = '#d9534f',
  yukselme = false,
}) {
  const sure = yukselme ? 0.80 : 0.68;
  const aydinlat = pencere && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const boyDeger = Number.isFinite(boy) && boy > 0 ? boy : 6.0;
  const binaBoy = boyDeger * TEMEL_OLCEK;

  const uniforms = {
    uInsa: { value: 0 },
    uBoy: { value: boyDeger },
  };

  // 1. Mevcut paylasilan malzemeleri kaydet, elastik insa shader'li klonlari tak
  const sari = new THREE.Color(0xffc65a).multiplyScalar(2.1);
  const eskiMatlar = [];
  const klonHarita = new Map();
  const catiC = _renk.set(catiRenk || '#d9534f').clone();

  const catiMiKontrol = (m) => {
    if (!m?.color) return false;
    // catiMat sahibinin rengiyle boyali ve hafif emissive icerir
    return Boolean(m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.01 && m.vertexColors);
  };

  const klonAl = (m) => {
    if (!m) return m;
    let k = klonHarita.get(m);
    if (!k) {
      k = insaShaderEkle(m, uniforms, catiMiKontrol(m));
      klonHarita.set(m, k);
    }
    return k;
  };

  if (grup) {
    grup.scale.setScalar(TEMEL_OLCEK);
    grup.traverse((c) => {
      if (!c.isMesh || !c.material) return;
      const eski = c.material;
      eskiMatlar.push({ mesh: c, mat: eski });
      c.material = Array.isArray(eski) ? eski.map(klonAl) : klonAl(eski);
    });
  }

  // 2. Yerde acilip sonen ince altin piksel insa cercevesi
  const halkaMat = new THREE.MeshBasicMaterial({
    color: RENK_ALTIN,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const halka = new THREE.Mesh(HALKA_GEO, halkaMat);
  if (pozisyon) halka.position.copy(pozisyon);
  else if (grup) halka.position.copy(grup.position);
  halka.position.y += 0.012;
  halka.rotation.y = Number.isFinite(rotY) ? rotY : (grup ? grup.rotation.y : 0);
  if (masa) masa.add(halka);

  // 3. Sarmal yukselip binaya cekilen minik akici piksel bloklar + bitis "pof" toz/parilti
  const sarmalSayi = yukselme ? 26 : 18;
  const pofSayi = yukselme ? 12 : 8;
  const toplam = sarmalSayi + pofSayi;

  const blokMesh = new THREE.InstancedMesh(BLOK_GEO, BLOK_MAT, toplam);
  blokMesh.frustumCulled = false;
  blokMesh.castShadow = false;
  blokMesh.receiveShadow = false;
  if (pozisyon) blokMesh.position.copy(pozisyon);
  else if (grup) blokMesh.position.copy(grup.position);
  blokMesh.rotation.y = Number.isFinite(rotY) ? rotY : (grup ? grup.rotation.y : 0);

  const parcaciklar = new Array(toplam);

  // Sarmal yukselerek binaya miknatis gibi cekilen minik piksel bloklar
  for (let i = 0; i < sarmalSayi; i++) {
    const oran = sarmalSayi > 1 ? i / (sarmalSayi - 1) : 0;
    const t0 = oran * 0.46;
    const dur = 0.34 + Math.random() * 0.12;
    const aci0 = i * ALTIN_ACI;
    const r0 = 0.34 + Math.random() * 0.18;
    const y0 = binaBoy + .32 + oran * .38;
    const y1 = 0.06 + oran * binaBoy * 0.92;
    const r1 = 0.05 + Math.random() * 0.10;
    const ebat = 0.044 + Math.random() * 0.022;
    const hizAci = (i % 2 === 0 ? 1 : -1) * (1.8 + Math.random() * 1.1);

    parcaciklar[i] = {
      tip: 0,
      t0, dur,
      aci0, r0, r1, y0, y1,
      ebat, hizAci,
      donHiz: (i % 2 === 0 ? 1 : -1) * (3.5 + Math.random() * 2.5),
    };

    const kura = i % 5;
    const secilen = kura === 0 ? RENK_ALTIN : (kura === 1 || (oran > 0.55 && kura === 2)) ? catiC : kura === 3 ? RENK_KREM : RENK_TAS;
    blokMesh.setColorAt(i, secilen);
    blokMesh.setMatrixAt(i, _sifirMat);
  }

  // Cati tam oturdugunda tabandan ve tepeden cikan yumusak "pof" piksel toz & altin pariltisi
  for (let k = 0; k < pofSayi; k++) {
    const idx = sarmalSayi + k;
    const tepe = k < Math.floor(pofSayi * 0.45);
    const aci = (k / pofSayi) * PI * 2 + Math.random() * 0.35;
    const r0 = tepe ? 0.06 + Math.random() * 0.12 : 0.24 + Math.random() * 0.14;
    const r1 = r0 + (tepe ? 0.14 : 0.24) + Math.random() * 0.08;
    const y0 = tepe ? binaBoy * 0.88 : 0.04;
    const y1 = tepe ? binaBoy * 1.18 + Math.random() * 0.12 : 0.14 + Math.random() * 0.08;

    parcaciklar[idx] = {
      tip: 1,
      t0: tepe ? 0.66 + Math.random() * 0.06 : 0.58 + Math.random() * 0.06,
      dur: 0.26 + Math.random() * 0.08,
      aci0: aci, r0, r1, y0, y1,
      ebat: tepe ? 0.024 + Math.random() * 0.012 : 0.032 + Math.random() * 0.016,
      hizAci: 0,
      donHiz: (k % 2 === 0 ? 1 : -1) * 3.0,
    };

    blokMesh.setColorAt(idx, tepe ? (k % 2 === 0 ? RENK_ALTIN : RENK_BEYAZ) : RENK_KREM);
    blokMesh.setMatrixAt(idx, _sifirMat);
  }

  if (blokMesh.instanceColor) blokMesh.instanceColor.needsUpdate = true;
  blokMesh.instanceMatrix.needsUpdate = true;
  if (masa) masa.add(blokMesh);

  let gecen = 0;
  let bitti = false;

  function bitir() {
    if (bitti) return;
    bitti = true;


    for (let i = 0; i < eskiMatlar.length; i++) {
      const kayit = eskiMatlar[i];
      if (kayit.mesh) kayit.mesh.material = kayit.mat;
    }
    eskiMatlar.length = 0;

    for (const klon of klonHarita.values()) {
      klon.dispose();
    }
    klonHarita.clear();

    halka.removeFromParent();
    halkaMat.dispose();

    blokMesh.removeFromParent();
    blokMesh.dispose();

    if (grup) {
      grup.scale.setScalar(TEMEL_OLCEK);
    }
  }

  function guncelle(dt) {
    if (bitti) return false;

    const d = Math.max(0, Number.isFinite(dt) ? dt : 0);
    gecen += d;
    const u = Math.min(1, gecen / sure);

    const cam = aydinlat && klonHarita.get(pencere);
    if (u >= 1 && (!cam || gecen >= sure + .62)) {
      bitir();
      return false;
    }

    if (cam) {
      const yan = THREE.MathUtils.smoothstep(gecen, sure + .055, sure + .20);
      const son = THREE.MathUtils.smoothstep(gecen, sure + .29, sure + .62);
      cam.color.setHex(0x382b20).lerp(sari, yan).lerp(pencere.color, son);
    }
    // 1. Akici easeOutCubic ilerleme (0.86'da tum katmanlar yerine oturur)
    const uInsa = Math.min(1, u / 0.86);
    uniforms.uInsa.value = 1 - Math.pow(1 - uInsa, 2.2);

    // 2. Yerdeki altin insa cercevesi (yumusak genisle + son)
    const hu = Math.min(1, u / 0.72);
    const he = 1 - Math.pow(1 - hu, 3);
    halka.scale.setScalar(0.55 + he * 0.85);
    halkaMat.opacity = Math.sin(hu * PI) * 0.65;

    // 3. Tum bina icin bitiste cok ince tatli oturma (0.72..1.0)
    if (grup) {
      if (u < 0.72) {
        grup.scale.setScalar(TEMEL_OLCEK);
      } else {
        const k = (u - 0.72) / 0.28;
        const dalga = Math.sin(k * PI) * (1 - k * 0.35);
        grup.scale.set(
          TEMEL_OLCEK * (1 + 0.04 * dalga),
          TEMEL_OLCEK * (1 - 0.05 * dalga),
          TEMEL_OLCEK * (1 + 0.04 * dalga)
        );
      }
    }

    // 4. Sarmal piksel bloklar + yumusak pof toz/parilti
    for (let i = 0; i < toplam; i++) {
      const p = parcaciklar[i];
      const lokal = (u - p.t0) / p.dur;
      if (lokal <= 0 || lokal >= 1) {
        blokMesh.setMatrixAt(i, _sifirMat);
        continue;
      }

      if (p.tip === 0) {
        // Akici sarmal cekilme (easeInOutCubic)
        const e = lokal < 0.5
          ? 4 * lokal * lokal * lokal
          : 1 - Math.pow(-2 * lokal + 2, 3) / 2;
        const r = p.r0 + (p.r1 - p.r0) * e;
        const aci = p.aci0 + p.hizAci * e;
        const yayY = Math.sin(lokal * PI) * 0.14;
        _pos.set(
          Math.cos(aci) * r,
          p.y0 + (p.y1 - p.y0) * e + yayY,
          Math.sin(aci) * r
        );
        const rot = lokal * p.donHiz;
        _euler.set(rot * 0.7, rot, rot * 0.4);
        _quat.setFromEuler(_euler);

        // Yumusak belirme -> dolgun boyut -> binaya girerken ipeksi kuculme
        const s = p.ebat * Math.sin(Math.pow(lokal, 0.75) * PI);
        _scl.setScalar(Math.max(0.001, s));
      } else {
        // Yumusak "pof" toz & altin parilti sicramasi (easeOutCubic)
        const e = 1 - Math.pow(1 - lokal, 3);
        const r = p.r0 + (p.r1 - p.r0) * e;
        _pos.set(
          Math.cos(p.aci0) * r,
          p.y0 + (p.y1 - p.y0) * e,
          Math.sin(p.aci0) * r
        );
        const rot = lokal * p.donHiz;
        _euler.set(rot, rot * 0.8, 0);
        _quat.setFromEuler(_euler);
        const s = p.ebat * Math.sin(lokal * PI);
        _scl.setScalar(Math.max(0.001, s));
      }

      _mat4.compose(_pos, _quat, _scl);
      blokMesh.setMatrixAt(i, _mat4);
    }

    blokMesh.instanceMatrix.needsUpdate = true;
    return true;
  }

  return { guncelle, bitir };
}

/**
 * 3D Bina Yıkım Animasyonu (Satış / İflas / Heyelan):
 * Bina önce sarsılır, sonra yana devrilip yere çökerken etrafa taş/ahşap/çatı molozları ve toz halkası saçar.
 */
export function yikimBaslat({
  grup,
  masa,
  pozisyon,
  rotY = 0,
  boy = 6.0,
  catiRenk = '#d9534f',
}) {
  const sure = 0.68;
  const h = Math.max(0.38, boy * TEMEL_OLCEK);
  const bazPos = pozisyon.clone();
  const bazRotY = rotY;
  const devrilYon = Math.random() > 0.5 ? 1 : -1;

  const kok = new THREE.Group();
  kok.position.copy(bazPos);
  kok.rotation.y = bazRotY;
  masa.add(kok);

  // Toz şok halkası
  const halkaMat = new THREE.MeshBasicMaterial({
    color: '#d8ccb2',
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const halka = new THREE.Mesh(HALKA_GEO, halkaMat);
  halka.position.y = 0.025;
  halka.scale.setScalar(0.35);
  kok.add(halka);

  // 18 adet yerçekimli 3D enkaz/moloz bloğu
  const adet = 18;
  const blokMesh = new THREE.InstancedMesh(BLOK_GEO, BLOK_MAT, adet);
  blokMesh.frustumCulled = false;
  blokMesh.castShadow = true;
  blokMesh.receiveShadow = false;
  kok.add(blokMesh);

  const catiCol = new THREE.Color(catiRenk || '#c85a3a');
  const ahsapCol = new THREE.Color('#7a5436');
  const tozCol = new THREE.Color('#c8bea6');
  const moloz = [];

  for (let i = 0; i < adet; i++) {
    const aci = (i / adet) * PI * 2 + (Math.random() - 0.5) * 0.45;
    const hizYatay = 0.55 + Math.random() * 1.15;
    const hizY = 1.15 + Math.random() * 1.65;
    const r0 = 0.06 + Math.random() * 0.24;
    const y0 = 0.08 + Math.random() * h * 0.78;
    moloz.push({
      x: Math.cos(aci) * r0,
      y: y0,
      z: Math.sin(aci) * r0,
      vx: Math.cos(aci) * hizYatay,
      vy: hizY,
      vz: Math.sin(aci) * hizYatay,
      rx: Math.random() * PI * 2,
      ry: Math.random() * PI * 2,
      rz: Math.random() * PI * 2,
      vrx: (Math.random() - 0.5) * 14,
      vry: (Math.random() - 0.5) * 14,
      vrz: (Math.random() - 0.5) * 14,
      ebat: 0.045 + Math.random() * 0.055,
      basla: 0.06 + Math.random() * 0.12,
    });
    const r = i % 4;
    _renk.copy(r === 0 ? catiCol : r === 1 ? RENK_TAS : r === 2 ? ahsapCol : tozCol);
    blokMesh.setColorAt(i, _renk);
    blokMesh.setMatrixAt(i, _sifirMat);
  }
  if (blokMesh.instanceColor) blokMesh.instanceColor.needsUpdate = true;
  blokMesh.instanceMatrix.needsUpdate = true;

  let gecen = 0;
  let bitti = false;

  function bitir() {
    if (bitti) return;
    bitti = true;
    if (grup) {
      grup.removeFromParent();
      grup.clear();
    }
    kok.removeFromParent();
    halkaMat.dispose();
    blokMesh.dispose();
  }

  function guncelle(dt) {
    if (bitti) return false;
    const d = Math.max(0, Math.min(dt || 0, 0.05));
    gecen += d;
    const u = Math.min(1, gecen / sure);
    if (u >= 1) {
      bitir();
      return false;
    }

    // 1. Bina sarsıntısı (0..0.18) -> yana eğilerek yere çökme (0.18..0.64)
    if (grup) {
      if (u < 0.18) {
        const k = u / 0.18;
        const tit = Math.sin(gecen * 78) * 0.048 * (1 - k * 0.25);
        grup.position.set(bazPos.x + tit, bazPos.y, bazPos.z - tit * 0.7);
        grup.rotation.set(0, bazRotY, tit * 2.2);
        grup.scale.set(TEMEL_OLCEK * (1 + k * 0.06), TEMEL_OLCEK * (1 - k * 0.08), TEMEL_OLCEK * (1 + k * 0.06));
      } else if (u < 0.64) {
        const k = (u - 0.18) / 0.46;
        const e = k * k;
        const tit = Math.sin(gecen * 55) * 0.028 * (1 - k);
        grup.position.set(bazPos.x + tit, bazPos.y - e * h * 0.45, bazPos.z + tit * 0.5);
        grup.rotation.set(e * 0.35 * devrilYon, bazRotY + e * 0.18 * devrilYon, e * 0.45 * devrilYon);
        const sx = TEMEL_OLCEK * (1 + 0.24 * Math.sin(k * PI) * (1 - e * 0.5)) * (1 - e * 0.72);
        const sy = TEMEL_OLCEK * Math.max(0.01, 1 - e * 0.98);
        grup.scale.set(Math.max(0.002, sx), Math.max(0.002, sy), Math.max(0.002, sx));
      } else {
        grup.visible = false;
      }
    }

    // 2. Genişleyen toz halkası
    const hk = Math.min(1, u / 0.62);
    const he = 1 - Math.pow(1 - hk, 2.4);
    halka.scale.setScalar(0.35 + he * 1.45);
    halkaMat.opacity = Math.max(0, 0.72 * (1 - hk) * (1 - hk));

    // 3. Yerçekimli enkaz küpleri
    for (let i = 0; i < adet; i++) {
      const m = moloz[i];
      if (gecen < m.basla) {
        blokMesh.setMatrixAt(i, _sifirMat);
        continue;
      }
      m.vy -= 6.8 * d;
      m.x += m.vx * d;
      m.y += m.vy * d;
      m.z += m.vz * d;
      if (m.y < 0.03) {
        m.y = 0.03;
        if (m.vy < 0) {
          m.vy = -m.vy * 0.32;
          m.vx *= 0.68;
          m.vz *= 0.68;
        }
      }
      m.rx += m.vrx * d;
      m.ry += m.vry * d;
      m.rz += m.vrz * d;

      const kalan = Math.max(0, 1 - Math.max(0, (u - 0.58) / 0.42));
      const sc = m.ebat * kalan;
      if (sc <= 0.002) {
        blokMesh.setMatrixAt(i, _sifirMat);
        continue;
      }
      _pos.set(m.x, m.y, m.z);
      _euler.set(m.rx, m.ry, m.rz);
      _quat.setFromEuler(_euler);
      _scl.setScalar(sc);
      _mat4.compose(_pos, _quat, _scl);
      blokMesh.setMatrixAt(i, _mat4);
    }
    blokMesh.instanceMatrix.needsUpdate = true;
    return true;
  }

  return { guncelle, bitir };
}
