// Rize Turu — 3D Özel Alan Efektleri:
// Havalimanı 3D Yolcu Uçağı Uçuşu (rize_ucak + kule turu + kanat ucu/jet izi + GPU motion-blur + touch-and-go tirbuşon yükseliş)

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const PI = Math.PI;
const EKSEN_Z = new THREE.Vector3(0, 0, 1);
const YUKARI = new THREE.Vector3(0, 1, 0);

const IZ_ORNEK = 30;
const IZ_ADIM_SURE = 0.018;
const TIRMANIS_EGIM_RAD = (34 * PI) / 180; // Faz 2 burun yukarı (+34°) yükseliş açısı

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Dinamik 3D şerit (kanat ucu yoğunlaşma izi ve merkez jet akımı)
function izSeridiOlustur({ basGen, bitGen, ucuRenk, kuyrukRenk, tabanOpak }) {
  const pos = new Float32Array(IZ_ORNEK * 2 * 3);
  const uv = new Float32Array(IZ_ORNEK * 2 * 2);
  const idx = new Uint16Array((IZ_ORNEK - 1) * 6);

  for (let i = 0; i < IZ_ORNEK; i++) {
    const u = i / (IZ_ORNEK - 1);
    uv[i * 4] = u;
    uv[i * 4 + 1] = 0;
    uv[i * 4 + 2] = u;
    uv[i * 4 + 3] = 1;
  }

  for (let i = 0; i < IZ_ORNEK - 1; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    const off = i * 6;
    idx[off] = a;
    idx[off + 1] = b;
    idx[off + 2] = c;
    idx[off + 3] = b;
    idx[off + 4] = d;
    idx[off + 5] = c;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uUcuRenk: { value: new THREE.Color(ucuRenk) },
      uRenk: { value: new THREE.Color(kuyrukRenk) },
      uOpak: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uUcuRenk;
      uniform vec3 uRenk;
      uniform float uOpak;
      varying vec2 vUv;
      void main() {
        float vU = vUv.x;
        float vV = vUv.y;
        float enYumusak = 1.0 - abs(vV * 2.0 - 1.0);
        float alpha = smoothstep(0.0, 0.08, vU) * pow(1.0 - vU, 1.8) * enYumusak * uOpak;
        vec3 renk = mix(uUcuRenk, uRenk, smoothstep(0.0, 0.48, vU));
        gl_FragColor = vec4(renk, alpha);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 12;

  const pts = Array.from({ length: IZ_ORNEK }, () => new THREE.Vector3());
  const sides = Array.from({ length: IZ_ORNEK }, () => new THREE.Vector3(1, 0, 0));
  const scales = new Float32Array(IZ_ORNEK);

  return {
    mesh,
    geo,
    mat,
    pts,
    sides,
    scales,
    basGen,
    bitGen,
    tabanOpak,
  };
}

function izSeridiSifirla(serit, basNokta, basYan, basOlcek) {
  for (let i = 0; i < IZ_ORNEK; i++) {
    serit.pts[i].copy(basNokta);
    serit.sides[i].copy(basYan);
    serit.scales[i] = basOlcek;
  }
  izSeridiGeometriGuncelle(serit);
}

function izSeridiGeometriGuncelle(serit) {
  const posAttr = serit.geo.attributes.position;
  const arr = posAttr.array;

  for (let i = 0; i < IZ_ORNEK; i++) {
    const frac = i / (IZ_ORNEK - 1);
    const gen = (serit.basGen + (serit.bitGen - serit.basGen) * Math.pow(frac, 0.72)) * 0.5 * serit.scales[i];
    const p = serit.pts[i];
    const s = serit.sides[i];
    const off = i * 6;

    arr[off] = p.x - s.x * gen;
    arr[off + 1] = p.y - s.y * gen;
    arr[off + 2] = p.z - s.z * gen;

    arr[off + 3] = p.x + s.x * gen;
    arr[off + 4] = p.y + s.y * gen;
    arr[off + 5] = p.z + s.z * gen;
  }

  posAttr.needsUpdate = true;
}

function izSeridiIlerlet(serit, nokta, yan, olcek, kaydir) {
  if (kaydir) {
    for (let i = IZ_ORNEK - 1; i >= 1; i--) {
      serit.pts[i].copy(serit.pts[i - 1]);
      serit.sides[i].copy(serit.sides[i - 1]);
      serit.scales[i] = serit.scales[i - 1];
    }
  }
  serit.pts[0].copy(nokta);
  serit.sides[0].copy(yan);
  serit.scales[0] = olcek;
  izSeridiGeometriGuncelle(serit);
}

// Yüksek hızda gövde ve kanatları saran yumuşak aerodinamik hava akımı konileri
function havaAkimiMalzemesi(sharedUniforms, yogunluk, renkHex) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uHiz: sharedUniforms.uHiz,
      uSol: sharedUniforms.uSol,
      uZaman: sharedUniforms.uZaman,
      uYogunluk: { value: yogunluk },
      uRenk: { value: new THREE.Color(renkHex) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vViewNormal;
      void main() {
        vUv = uv;
        vViewNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uHiz;
      uniform float uSol;
      uniform float uZaman;
      uniform float uYogunluk;
      uniform vec3 uRenk;
      varying vec2 vUv;
      varying vec3 vViewNormal;
      void main() {
        float boy = smoothstep(0.0, 0.34, vUv.y) * (1.0 - smoothstep(0.56, 1.0, vUv.y));
        float cizgi = 0.64 + 0.36 * sin(vUv.x * 37.6991 + uZaman * 16.0);
        float kenar = pow(abs(vViewNormal.z), 0.72);
        float hizMask = smoothstep(0.14, 0.86, uHiz) * (1.0 - uSol);
        float alpha = boy * cizgi * kenar * hizMask * uYogunluk;
        gl_FragColor = vec4(uRenk, alpha);
      }
    `,
  });
}

// Hedef kare yüzeyinde açılan sıcak altın temas dalgası halkası
function temasHalkasiOlustur() {
  const geo = new THREE.RingGeometry(0.64, 1.0, 48);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uOpak: { value: 0 },
      uIcRenk: { value: new THREE.Color('#fff4d4') },
      uDisRenk: { value: new THREE.Color('#f4bc58') },
    },
    vertexShader: `
      varying vec2 vLok;
      void main() {
        vLok = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpak;
      uniform vec3 uIcRenk;
      uniform vec3 uDisRenk;
      varying vec2 vLok;
      void main() {
        float r = clamp((length(vLok) - 0.64) / 0.36, 0.0, 1.0);
        float profil = smoothstep(0.0, 0.55, r) * (1.0 - smoothstep(0.76, 1.0, r));
        float parlak = pow(smoothstep(0.35, 0.82, r), 2.0);
        vec3 renk = mix(uDisRenk, uIcRenk, parlak);
        gl_FragColor = vec4(renk, profil * uOpak);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -PI / 2;
  mesh.visible = false;
  mesh.renderOrder = 11;
  return mesh;
}

// Uçak malzemesine güçlü uçuş motion-blur ve pürüzsüz gökyüzü soluşu ekler
function ucakShaderliMalzeme(mat, sharedUniforms, meshToUcak, ucakToMesh, emisyon = 0.24) {
  const klon = mat.clone();
  klon.transparent = true;
  klon.depthWrite = true;

  if (klon.isMeshStandardMaterial && klon.emissive && klon.emissiveIntensity < emisyon) {
    if (klon.map && !klon.emissiveMap) {
      klon.emissiveMap = klon.map;
      klon.emissive.set('#fff3dc');
    } else if (klon.color) {
      klon.emissive.copy(klon.color);
    }
    klon.emissiveIntensity = Math.max(klon.emissiveIntensity || 0, emisyon);
  }

  klon.customProgramCacheKey = () => 'rize_ucak_fx_v2';
  klon.onBeforeCompile = (shader) => {
    shader.uniforms.uHiz = sharedUniforms.uHiz;
    shader.uniforms.uSol = sharedUniforms.uSol;
    shader.uniforms.uZMin = sharedUniforms.uZMin;
    shader.uniforms.uZMax = sharedUniforms.uZMax;
    shader.uniforms.uMeshToUcak = { value: meshToUcak };
    shader.uniforms.uUcakToMesh = { value: ucakToMesh };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uHiz;
uniform float uSol;
uniform float uZMin;
uniform float uZMax;
uniform mat4 uMeshToUcak;
uniform mat4 uUcakToMesh;
varying float vTailMask;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vec3 _lok = (uMeshToUcak * vec4(position, 1.0)).xyz;
float _zLen = max(uZMax - uZMin, 0.01);
float _normZ = ((_lok.z - uZMin) / _zLen) * 2.0 - 1.0;
float _tailMask = 1.0 - smoothstep(-0.85, 0.45, _normZ);
vTailMask = _tailMask;

if (uHiz > 0.001) {
  _lok.z -= _tailMask * uHiz * 0.34 * _zLen;
  _lok.x *= 1.0 - _tailMask * uHiz * 0.06;
}

transformed = (uUcakToMesh * vec4(_lok, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uHiz;
uniform float uSol;
varying float vTailMask;`
      )
      .replace(
        '#include <opaque_fragment>',
        `if (uHiz > 0.001) {
  outgoingLight = mix(outgoingLight, outgoingLight * 0.85 + vec3(0.24, 0.28, 0.32), vTailMask * uHiz * 0.42);
}
if (uSol > 0.001) {
  outgoingLight += vec3(0.95, 0.90, 0.80) * uSol * 0.36;
  diffuseColor.a *= (1.0 - uSol);
}
#include <opaque_fragment>`
      );
  };

  klon.needsUpdate = true;
  return klon;
}

export function ozelEfektKur({ masa, zarFx }) {
  // ---------- Havalimanı 3D Uçak Konteyneri (masa yerel uzayında) ----------
  const ucakKoku = new THREE.Group();
  ucakKoku.visible = false;
  masa.add(ucakKoku);

  // Paylaşılan GPU shader uniform'ları
  const ucakUniforms = {
    uHiz: { value: 0 },
    uSol: { value: 0 },
    uZaman: { value: 0 },
    uZMin: { value: -0.6 },
    uZMax: { value: 0.6 },
  };

  const ucakMeshleri = [];
  const ucakMalzemeleri = [];
  let ucakHazir = false;

  // Kanat ucu ve kuyruk yerel bağlantı noktaları (GLB yüklendiğinde kutudan güncellenir)
  const solKanatYerel = new THREE.Vector3(-0.46, 0.04, -0.06);
  const sagKanatYerel = new THREE.Vector3(0.46, 0.04, -0.06);
  const kuyrukYerel = new THREE.Vector3(0, 0.06, -0.52);

  // 3 sürekli 3D uçma izi şeridi: Sol kanat, Sağ kanat, Merkez jet akımı
  const solIz = izSeridiOlustur({
    basGen: 0.024,
    bitGen: 0.145,
    ucuRenk: '#fff4de',
    kuyrukRenk: '#d8eeff',
    tabanOpak: 0.84,
  });
  const sagIz = izSeridiOlustur({
    basGen: 0.024,
    bitGen: 0.145,
    ucuRenk: '#fff4de',
    kuyrukRenk: '#d8eeff',
    tabanOpak: 0.84,
  });
  const jetIz = izSeridiOlustur({
    basGen: 0.056,
    bitGen: 0.25,
    ucuRenk: '#ffefd0',
    kuyrukRenk: '#cde8ff',
    tabanOpak: 0.56,
  });
  const tumIzler = [solIz, sagIz, jetIz];
  for (let i = 0; i < tumIzler.length; i++) {
    masa.add(tumIzler[i].mesh);
  }

  // Yüksek hız aerodinamik akım kılıfları (uçak gövdesine ve kanatlarına bağlı)
  const govdeAkisGeo = new THREE.CylinderGeometry(0.14, 0.34, 1.35, 20, 1, true);
  govdeAkisGeo.rotateX(PI / 2);
  const govdeAkis = new THREE.Mesh(govdeAkisGeo, havaAkimiMalzemesi(ucakUniforms, 0.34, '#e6f4ff'));
  govdeAkis.position.set(0, 0.04, -0.26);
  govdeAkis.renderOrder = 13;
  govdeAkis.visible = false;
  ucakKoku.add(govdeAkis);

  const kanatAkisGeo = new THREE.CylinderGeometry(0.22, 0.56, 1.15, 24, 1, true);
  kanatAkisGeo.rotateX(PI / 2);
  const kanatAkis = new THREE.Mesh(kanatAkisGeo, havaAkimiMalzemesi(ucakUniforms, 0.28, '#fff2d8'));
  kanatAkis.position.set(0, 0.03, -0.32);
  kanatAkis.scale.set(1.55, 0.24, 1.0);
  kanatAkis.renderOrder = 13;
  kanatAkis.visible = false;
  ucakKoku.add(kanatAkis);

  // Hedef kare temas dalgası halkası
  const temasHalkasi = temasHalkasiOlustur();
  masa.add(temasHalkasi);

  function ucakGolgeAyarla(aktif) {
    for (let i = 0; i < ucakMeshleri.length; i++) {
      ucakMeshleri[i].castShadow = aktif;
    }
  }

  function ucakDerinlikYazmaAyarla(aktif) {
    for (let i = 0; i < ucakMalzemeleri.length; i++) {
      ucakMalzemeleri[i].depthWrite = aktif;
    }
  }

  // Asenkron GLB yüklemesi (ilk tıklamada bitmediyse await edilir)
  const yukleme = new GLTFLoader()
    .loadAsync('/models/ozel_sus.glb')
    .then((glb) => {
      const ucak = glb.scene.getObjectByName('rize_ucak');
      if (!ucak) return;

      ucakKoku.position.set(0, 0, 0);
      ucakKoku.quaternion.identity();
      ucakKoku.scale.set(1, 1, 1);
      ucakKoku.add(ucak);

      masa.updateMatrixWorld(true);
      const invKok = new THREE.Matrix4().copy(ucakKoku.matrixWorld).invert();
      const ucakBox = new THREE.Box3();
      const tmpBox = new THREE.Box3();

      ucak.traverse((c) => {
        if (!c.isMesh || !c.material) return;
        c.castShadow = true;
        c.receiveShadow = false;
        ucakMeshleri.push(c);

        const meshToUcak = new THREE.Matrix4().multiplyMatrices(invKok, c.matrixWorld);
        const ucakToMesh = meshToUcak.clone().invert();

        if (c.geometry) {
          if (!c.geometry.boundingBox) c.geometry.computeBoundingBox();
          if (c.geometry.boundingBox) {
            tmpBox.copy(c.geometry.boundingBox).applyMatrix4(meshToUcak);
            ucakBox.union(tmpBox);
          }
        }

        if (Array.isArray(c.material)) {
          c.material = c.material.map((m) => {
            const yeni = ucakShaderliMalzeme(m, ucakUniforms, meshToUcak, ucakToMesh, 0.24);
            ucakMalzemeleri.push(yeni);
            return yeni;
          });
        } else {
          const yeni = ucakShaderliMalzeme(c.material, ucakUniforms, meshToUcak, ucakToMesh, 0.24);
          ucakMalzemeleri.push(yeni);
          c.material = yeni;
        }
      });

      if (!ucakBox.isEmpty() && ucakBox.max.z > ucakBox.min.z + 1e-4) {
        ucakUniforms.uZMin.value = ucakBox.min.z;
        ucakUniforms.uZMax.value = ucakBox.max.z;

        const zLen = ucakBox.max.z - ucakBox.min.z;
        const xYarim = Math.max(0.24, (ucakBox.max.x - ucakBox.min.x) * 0.5);
        const ortaY = (ucakBox.min.y + ucakBox.max.y) * 0.48;
        const kanatZ = ucakBox.min.z + zLen * 0.36;

        solKanatYerel.set(ucakBox.min.x * 0.94, ortaY, kanatZ);
        sagKanatYerel.set(ucakBox.max.x * 0.94, ortaY, kanatZ);
        kuyrukYerel.set(0, ortaY + 0.02, ucakBox.min.z * 0.94);

        govdeAkis.position.set(0, ortaY, ucakBox.min.z + zLen * 0.26);
        govdeAkis.scale.setScalar(Math.max(0.75, zLen / 1.15));

        kanatAkis.position.set(0, ortaY, kanatZ - zLen * 0.24);
        kanatAkis.scale.set(Math.max(1.15, xYarim * 2.4), 0.24, Math.max(0.75, zLen / 1.1));
      }

      ucakHazir = true;
    })
    .catch((err) => {
      console.warn('[ozelEfekt] ozel_sus.glb yüklenemedi:', err);
    });

  // ---------- Aktif animasyon durumu ----------
  let ucakAktif = null;

  // Geçici nesneler (GC sıfır)
  const _pos = new THREE.Vector3();
  const _ileri = new THREE.Vector3();
  const _geri = new THREE.Vector3();
  const _v1 = new THREE.Vector3();
  const _v2 = new THREE.Vector3();
  const _capraz = new THREE.Vector3();
  const _yon = new THREE.Vector3();
  const _hedefYon = new THREE.Vector3();
  const _bakis = new THREE.Vector3();
  const _anaYon = new THREE.Vector3();
  const _izYan = new THREE.Vector3();
  const _solDunya = new THREE.Vector3();
  const _sagDunya = new THREE.Vector3();
  const _kuyrukDunya = new THREE.Vector3();
  const _mat = new THREE.Matrix4();
  const _qRoll = new THREE.Quaternion();

  // 0..0.42: kule etrafında yükseliş turu, 0.42..1.0: hızlanarak tahta geçişi ve hedef üstü alçak geçiş
  function egriParam(u) {
    const c = Math.max(0, Math.min(1, u));
    return 0.22 * c + 0.78 * (c * c * (3 - 2 * c));
  }

  function ucakOlcek(u) {
    if (u < 0.1) {
      const k = u / 0.1;
      return 0.36 + 0.64 * (1 - (1 - k) * (1 - k));
    }
    return 1;
  }

  function yerelNoktaMasaUzayi(yerel, cikti) {
    return cikti
      .copy(yerel)
      .multiply(ucakKoku.scale)
      .applyQuaternion(ucakKoku.quaternion)
      .add(ucakKoku.position);
  }

  function izYanHesapla(yon, cikti) {
    cikti.crossVectors(yon, YUKARI);
    if (cikti.lengthSq() < 1e-4) {
      cikti.set(1, 0, 0).applyQuaternion(ucakKoku.quaternion);
    } else {
      cikti.normalize();
    }
    return cikti;
  }

  // Uçağı eğri üzerinde konumlandır, yönlendir ve eğriliğe göre yatır (bank/roll)
  function ucakPozla(st, u, yonCikti = null) {
    const s = egriParam(u);
    const eps = 0.028;
    const sGeri = Math.max(0, s - eps);
    const sIleri = Math.min(1, s + eps);

    st.egri.getPointAt(s, _pos);
    st.egri.getPointAt(sGeri, _geri);
    st.egri.getPointAt(sIleri, _ileri);

    ucakKoku.position.copy(_pos);

    let sonRoll = 0;
    _yon.subVectors(_ileri, _geri);
    if (_yon.lengthSq() > 1e-6) {
      _yon.normalize();

      // Hedef kareye yaklaşırken (u > 0.78) alçak geçiş için burnu yumuşakça yatay hizaya topla
      if (u > 0.78) {
        const k = smoothstep(0.78, 1.0, u);
        const hLen = Math.hypot(_yon.x, _yon.z);
        if (hLen > 1e-4) {
          _hedefYon.set(_yon.x / hLen, 0.04, _yon.z / hLen).normalize();
          _yon.lerp(_hedefYon, k * 0.78).normalize();
        }
      }

      // +Z burun yönünü uçuş teğetine hizala
      _bakis.copy(_pos).add(_yon);
      _mat.lookAt(_bakis, _pos, YUKARI);
      ucakKoku.quaternion.setFromRotationMatrix(_mat);

      // Eğrilik (v × a) tabanlı doğal yatış (bank / roll)
      _v1.subVectors(_pos, _geri);
      _v2.subVectors(_ileri, _pos);
      if (_v1.lengthSq() > 1e-7 && _v2.lengthSq() > 1e-7) {
        _v1.normalize();
        _v2.normalize();
        _capraz.crossVectors(_v1, _v2);
        const hamRoll = -_capraz.y * 3.4;
        const ucZarf = Math.sin(Math.max(0, Math.min(1, u)) * PI);
        sonRoll = Math.max(-0.82, Math.min(0.82, hamRoll)) * Math.min(1, ucZarf * 2.2);
      }

      _qRoll.setFromAxisAngle(EKSEN_Z, sonRoll);
      ucakKoku.quaternion.multiply(_qRoll);
    }

    const sc = ucakOlcek(u);
    ucakKoku.scale.setScalar(sc);
    st.sonRoll = sonRoll;

    if (yonCikti) {
      yonCikti.copy(_yon);
    }
  }

  function tirmanisKonumu(st, p, cikti) {
    const ileriMes = 2.15 * (1 - Math.pow(1 - p, 1.55));
    const yanSapma = Math.sin(p * PI * 1.15) * 0.34;
    const yukseklik = 1.6 * Math.pow(p, 1.38);
    return cikti.set(
      st.faz2BasPos.x + st.faz2Yatay.x * ileriMes + st.faz2Sag.x * yanSapma,
      st.faz2BasPos.y + yukseklik,
      st.faz2BasPos.z + st.faz2Yatay.z * ileriMes + st.faz2Sag.z * yanSapma,
    );
  }

  function temasHalkasiGuncelle(faz2Gecen) {
    const halkaSure = 0.48;
    if (faz2Gecen <= 0 || faz2Gecen >= halkaSure) {
      temasHalkasi.visible = false;
      temasHalkasi.material.uniforms.uOpak.value = 0;
      return;
    }

    const k = faz2Gecen / halkaSure;
    const genis = 1 - Math.pow(1 - k, 2.35);
    const olcek = 0.12 + (0.88 - 0.12) * genis;
    const opak = Math.sin(Math.min(1, k * 4.5) * PI * 0.5) * Math.pow(1 - k, 1.55) * 0.92;

    temasHalkasi.visible = true;
    temasHalkasi.scale.setScalar(olcek);
    temasHalkasi.material.uniforms.uOpak.value = opak;
  }

  function ucakBitir() {
    if (!ucakAktif) return;
    const coz = ucakAktif.coz;
    ucakAktif = null;
    ucakKoku.visible = false;
    govdeAkis.visible = false;
    kanatAkis.visible = false;
    temasHalkasi.visible = false;
    temasHalkasi.material.uniforms.uOpak.value = 0;

    for (let i = 0; i < tumIzler.length; i++) {
      tumIzler[i].mesh.visible = false;
      tumIzler[i].mat.uniforms.uOpak.value = 0;
    }

    ucakUniforms.uHiz.value = 0;
    ucakUniforms.uSol.value = 0;
    ucakGolgeAyarla(true);
    ucakDerinlikYazmaAyarla(true);
    coz?.();
  }

  // ---------- Havalimanı 3D Uçak Uçuşu ----------
  async function ucakUcur(basPos, bitPos, ses, { hiz = 1 } = {}) {
    if (!basPos || !bitPos) return;
    if (!ucakHazir) await yukleme;
    if (!ucakHazir) return;
    ucakBitir();
    const hizCarpan = Math.max(0.5, Number(hiz) || 1);

    const basY = basPos.y ?? 0.03;
    const bitY = bitPos.y ?? 0.03;

    const p0 = new THREE.Vector3(basPos.x, basY + 0.24, basPos.z);
    // Rize-Artvin Havalimanı çay bardağı kulesinin dışından saat yönünün tersine yükseliş turu
    const p1 = new THREE.Vector3(basPos.x + 1.4, 1.4, basPos.z - 0.6);
    const p2 = new THREE.Vector3(basPos.x + 0.5, 2.5, basPos.z - 2.0);
    const p3 = new THREE.Vector3(basPos.x - 1.5, 3.1, basPos.z - 0.9);
    // Faz 1 bitişi: hedef karenin hemen üstünden (bitY + 0.22) tam hızla alçak geçiş
    const p5 = new THREE.Vector3(bitPos.x, bitY + 0.22, bitPos.z);

    // Tahta ortasından hedef kareye doğru süzülüş noktası
    const dx = p5.x - p3.x;
    const dz = p5.z - p3.z;
    const mesafe = Math.hypot(dx, dz);
    const perpX = mesafe > 0.01 ? -dz / mesafe : 0;
    const perpZ = mesafe > 0.01 ? dx / mesafe : 0;
    const yanKavis = Math.min(0.85, mesafe * 0.08);
    const p4 = new THREE.Vector3(
      p3.x + dx * 0.52 + perpX * yanKavis,
      2.35,
      p3.z + dz * 0.52 + perpZ * yanKavis,
    );

    const egri = new THREE.CatmullRomCurve3([p0, p1, p2, p3, p4, p5], false, 'centripetal', 0.5);

    return new Promise((coz) => {
      ucakAktif = {
        egri,
        t: 0,
        sureUcus: 1.22 / hizCarpan,
        sureFinal: 0.56 / hizCarpan,
        sureIzSon: 0.2 / hizCarpan,
        faz: 1,
        izSayac: 0,
        sonRoll: 0,
        bitX: bitPos.x,
        bitY,
        bitZ: bitPos.z,
        faz2BasPos: new THREE.Vector3(),
        faz2Yatay: new THREE.Vector3(0, 0, 1),
        faz2Sag: new THREE.Vector3(1, 0, 0),
        faz2BasRoll: 0,
        ses,
        coz,
      };

      ucakUniforms.uHiz.value = 0;
      ucakUniforms.uSol.value = 0;
      ucakUniforms.uZaman.value = 0;
      ucakGolgeAyarla(true);
      ucakDerinlikYazmaAyarla(true);
      ucakKoku.visible = true;
      govdeAkis.visible = true;
      kanatAkis.visible = true;
      temasHalkasi.visible = false;
      temasHalkasi.position.set(bitPos.x, bitY + 0.045, bitPos.z);

      ucakPozla(ucakAktif, 0, _anaYon);
      izYanHesapla(_anaYon, _izYan);

      yerelNoktaMasaUzayi(solKanatYerel, _solDunya);
      yerelNoktaMasaUzayi(sagKanatYerel, _sagDunya);
      yerelNoktaMasaUzayi(kuyrukYerel, _kuyrukDunya);

      const basOlcek = ucakKoku.scale.x;
      izSeridiSifirla(solIz, _solDunya, _izYan, basOlcek);
      izSeridiSifirla(sagIz, _sagDunya, _izYan, basOlcek);
      izSeridiSifirla(jetIz, _kuyrukDunya, _izYan, basOlcek);

      for (let i = 0; i < tumIzler.length; i++) {
        tumIzler[i].mesh.visible = true;
        tumIzler[i].mat.uniforms.uOpak.value = 0;
      }
    });
  }

  // Şans çarkı artık ayrı UI + Kart modülü tarafından yönetiliyor (geriye dönük no-op)
  async function sansCarkCevir() {}

  // ---------- Kare Döngüsü ----------
  function guncelle(dt) {
    if (!ucakAktif) return false;

    const st = ucakAktif;
    const adimDt = Math.min(dt, 0.1);
    st.t += adimDt;
    ucakUniforms.uZaman.value += adimDt;

    if (st.faz === 1) {
      const u = Math.min(1, st.t / st.sureUcus);
      ucakPozla(st, u, _anaYon);

      // Seyir ve alçak geçişte belirgin motion-blur ve aerodinamik hava akımı
      const hiz = smoothstep(0.05, 0.24, u) * (1 - 0.14 * smoothstep(0.88, 1.0, u));
      ucakUniforms.uHiz.value = hiz;
      ucakUniforms.uSol.value = 0;

      // Sürekli 3D kanat ucu yoğunlaşma izleri ve merkez jet akımı
      st.izSayac += adimDt;
      const kaydir = st.izSayac >= IZ_ADIM_SURE;
      if (kaydir) st.izSayac %= IZ_ADIM_SURE;

      izYanHesapla(_anaYon, _izYan);
      yerelNoktaMasaUzayi(solKanatYerel, _solDunya);
      yerelNoktaMasaUzayi(sagKanatYerel, _sagDunya);
      yerelNoktaMasaUzayi(kuyrukYerel, _kuyrukDunya);

      const olcek = ucakKoku.scale.x;
      izSeridiIlerlet(solIz, _solDunya, _izYan, olcek, kaydir);
      izSeridiIlerlet(sagIz, _sagDunya, _izYan, olcek, kaydir);
      izSeridiIlerlet(jetIz, _kuyrukDunya, _izYan, olcek, kaydir);

      const izZarf = smoothstep(0.04, 0.2, u);
      for (let i = 0; i < tumIzler.length; i++) {
        tumIzler[i].mat.uniforms.uOpak.value = tumIzler[i].tabanOpak * izZarf;
      }

      if (u >= 1) {
        // Faz 2'ye geçiş: Touch-and-Go temas halkası + tirbuşon yükseliş
        st.faz = 2;
        st.faz2BasPos.copy(ucakKoku.position);
        st.faz2BasRoll = st.sonRoll;

        const hLen = Math.hypot(_anaYon.x, _anaYon.z);
        if (hLen > 1e-4) {
          st.faz2Yatay.set(_anaYon.x / hLen, 0, _anaYon.z / hLen);
        } else {
          st.faz2Yatay.set(0, 0, 1);
        }
        st.faz2Sag.set(-st.faz2Yatay.z, 0, st.faz2Yatay.x);

        // Temas anında hedef kare etrafında yumuşak sıcak hava pufları
        for (let k = 0; k < 4; k++) {
          const aci = (k / 4) * PI * 2 + 0.4;
          const yaricap = 0.22;
          const pufVeri = {
            x: st.bitX + Math.cos(aci) * yaricap,
            y: st.bitY + 0.1,
            z: st.bitZ + Math.sin(aci) * yaricap,
            boyut: 0.42,
            hiz: 1.35,
          };
          if (typeof zarFx?.puf === 'function') {
            zarFx.puf(pufVeri);
          } else {
            zarFx?.pikselFx?.oyna?.('puf', pufVeri);
          }
        }

        ucakGolgeAyarla(false);
      }

      return true;
    }

    // ---------- Faz 2: Touch-and-Go + Tirbuşon Yükseliş ve Gökyüzünde Çözünme ----------
    const faz2Gecen = st.t - st.sureUcus;
    temasHalkasiGuncelle(faz2Gecen);

    if (faz2Gecen < st.sureFinal) {
      const p = Math.min(1, faz2Gecen / st.sureFinal);
      const pIleri = Math.min(1, p + 0.02);

      tirmanisKonumu(st, p, _pos);
      tirmanisKonumu(st, pIleri, _ileri);
      ucakKoku.position.copy(_pos);

      _yon.subVectors(_ileri, _pos);
      if (_yon.lengthSq() > 1e-6) {
        _yon.normalize();
      } else {
        _yon.copy(st.faz2Yatay);
      }

      // Burnu +34° yukarı kaldırarak gökyüzüne doğru zarif tırmanış yönü
      const hLen = Math.hypot(_yon.x, _yon.z);
      if (hLen > 1e-4) {
        const cosE = Math.cos(TIRMANIS_EGIM_RAD);
        const sinE = Math.sin(TIRMANIS_EGIM_RAD);
        _hedefYon.set((_yon.x / hLen) * cosE, sinE, (_yon.z / hLen) * cosE);
        _yon.lerp(_hedefYon, smoothstep(0.0, 0.32, p)).normalize();
      }

      _bakis.copy(_pos).add(_yon);
      _mat.lookAt(_bakis, _pos, YUKARI);
      ucakKoku.quaternion.setFromRotationMatrix(_mat);

      // Kutlama niteliğinde akıcı tirbuşon (barrel-roll) dönüşü
      const roll = st.faz2BasRoll + smoothstep(0.04, 0.94, p) * PI * 1.9;
      _qRoll.setFromAxisAngle(EKSEN_Z, roll);
      ucakKoku.quaternion.multiply(_qRoll);

      // Pürüzsüz küçülme (1.0 -> 0.08) ve şeffaf gökyüzü soluşu (uSol: 0 -> 1)
      const olcek = 1.0 - 0.92 * Math.pow(smoothstep(0.16, 1.0, p), 1.35);
      ucakKoku.scale.setScalar(olcek);

      const sol = smoothstep(0.32, 0.96, p);
      ucakUniforms.uSol.value = sol;
      ucakUniforms.uHiz.value = (0.76 - 0.45 * p) * (1 - sol);
      if (sol > 0.08) {
        ucakDerinlikYazmaAyarla(false);
      }

      // Yükseliş boyunca parlak kanat ve jet izlerini beslemeye devam et
      st.izSayac += adimDt;
      const kaydir = st.izSayac >= IZ_ADIM_SURE;
      if (kaydir) st.izSayac %= IZ_ADIM_SURE;

      izYanHesapla(_yon, _izYan);
      yerelNoktaMasaUzayi(solKanatYerel, _solDunya);
      yerelNoktaMasaUzayi(sagKanatYerel, _sagDunya);
      yerelNoktaMasaUzayi(kuyrukYerel, _kuyrukDunya);

      const izOlcek = Math.max(0.24, olcek);
      izSeridiIlerlet(solIz, _solDunya, _izYan, izOlcek, kaydir);
      izSeridiIlerlet(sagIz, _sagDunya, _izYan, izOlcek, kaydir);
      izSeridiIlerlet(jetIz, _kuyrukDunya, _izYan, izOlcek, kaydir);

      const izOpakCarpan = 1 - 0.25 * smoothstep(0.65, 1.0, p);
      for (let i = 0; i < tumIzler.length; i++) {
        tumIzler[i].mat.uniforms.uOpak.value = tumIzler[i].tabanOpak * izOpakCarpan;
      }

      return true;
    }

    // ---------- Son 0.2s: Uçak gökyüzünde kaybolduktan sonra izlerin zarifçe dağılması ----------
    ucakKoku.visible = false;
    govdeAkis.visible = false;
    kanatAkis.visible = false;
    ucakUniforms.uHiz.value = 0;
    ucakUniforms.uSol.value = 1;

    const izP = Math.min(1, (faz2Gecen - st.sureFinal) / st.sureIzSon);
    const kalan = Math.pow(1 - izP, 1.6) * 0.75;
    for (let i = 0; i < tumIzler.length; i++) {
      tumIzler[i].mat.uniforms.uOpak.value = tumIzler[i].tabanOpak * kalan;
    }

    if (izP >= 1) {
      ucakBitir();
    }

    return Boolean(ucakAktif);
  }

  function kapat() {
    ucakBitir();
  }

  return {
    ucakUcur,
    sansCarkCevir,
    kapat,
    guncelle,
  };
}
