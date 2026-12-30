import * as THREE from 'three';

const PI = Math.PI;
const TAU = PI * 2;
const ALTIN_ACI = 2.399963229728653;

// Staggered launch delays (0ms, 240ms, 520ms, 820ms)
const ROKET_GECIKME = [0.0, 0.24, 0.52, 0.82];
const ROKET_OFSET = [
  [-0.22, -0.18],
  [0.24, -0.14],
  [-0.16, 0.23],
  [0.21, 0.20],
];

const PATLAMA_PARCACIK = 42;
const MAX_ROKET = 16;
const MAX_PARCACIK = 640;
const MAX_PARLAMA = 16;

// Grounded warm Rize festival palette
const RENK_ALTIN = new THREE.Color('#ffcf5c');
const RENK_KIRMIZI = new THREE.Color('#ff6448');
const RENK_ZUMRUT = new THREE.Color('#5ee09a');
const RENK_FILDISI = new THREE.Color('#fff1cc');
const RENK_TURKUAZ = new THREE.Color('#68d4e8');

// Distinct color combinations for each of the 4 rockets
const PALET_KOMBO = [
  [RENK_ALTIN, RENK_FILDISI, RENK_KIRMIZI],
  [RENK_KIRMIZI, RENK_ALTIN, RENK_FILDISI],
  [RENK_ZUMRUT, RENK_ALTIN, RENK_FILDISI],
  [RENK_TURKUAZ, RENK_FILDISI, RENK_ALTIN],
];

// Shared geometries (never disposed per-firework)
const PARCACIK_GEO = new THREE.OctahedronGeometry(0.058, 1);
const PARLAMA_GEO = new THREE.SphereGeometry(0.28, 10, 8);

// Zero-GC scratch objects
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scl = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _renk = new THREE.Color();
const _sifirMat = new THREE.Matrix4().makeScale(0, 0, 0);

export function havaiFisekKur({ masa }) {
  const parcacikMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });

  const parlamaMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });

  const parcacikMesh = new THREE.InstancedMesh(PARCACIK_GEO, parcacikMat, MAX_PARCACIK);
  parcacikMesh.name = 'havai_fisek_parcacik';
  parcacikMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  parcacikMesh.frustumCulled = false;
  parcacikMesh.visible = false;

  const parlamaMesh = new THREE.InstancedMesh(PARLAMA_GEO, parlamaMat, MAX_PARLAMA);
  parlamaMesh.name = 'havai_fisek_parlama';
  parlamaMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  parlamaMesh.frustumCulled = false;
  parlamaMesh.visible = false;

  const parcaciklar = new Array(MAX_PARCACIK);
  for (let i = 0; i < MAX_PARCACIK; i++) {
    parcaciklar[i] = {
      aktif: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      yas: 0,
      omur: 1,
      boy: 1,
      surukleme: 2.3,
      yercekimi: 2.4,
      titresimFrek: 22,
      titresimFaz: 0,
      izMi: false,
      r: 1,
      g: 1,
      b: 1,
    };
    parcacikMesh.setMatrixAt(i, _sifirMat);
    parcacikMesh.setColorAt(i, RENK_ALTIN);
  }
  parcacikMesh.instanceMatrix.needsUpdate = true;
  if (parcacikMesh.instanceColor) parcacikMesh.instanceColor.needsUpdate = true;

  const parlamalar = new Array(MAX_PARLAMA);
  for (let i = 0; i < MAX_PARLAMA; i++) {
    parlamalar[i] = {
      aktif: false,
      x: 0,
      y: 0,
      z: 0,
      yas: 0,
      omur: 0.26,
      r: 1,
      g: 1,
      b: 1,
    };
    parlamaMesh.setMatrixAt(i, _sifirMat);
    parlamaMesh.setColorAt(i, RENK_FILDISI);
  }
  parlamaMesh.instanceMatrix.needsUpdate = true;
  if (parlamaMesh.instanceColor) parlamaMesh.instanceColor.needsUpdate = true;

  const roketler = new Array(MAX_ROKET);
  for (let i = 0; i < MAX_ROKET; i++) {
    roketler[i] = {
      aktif: false,
      sira: 0,
      gecikme: 0,
      firlatildi: false,
      ses: null,
      basX: 0,
      basY: 0.2,
      basZ: 0,
      hedefX: 0,
      hedefY: 4.0,
      hedefZ: 0,
      x: 0,
      y: 0.2,
      z: 0,
      yas: 0,
      sure: 0.42,
      izSayac: 0,
      paletIdx: 0,
    };
  }

  masa.add(parcacikMesh);
  masa.add(parlamaMesh);

  let parcacikImlec = 0;
  let parlamaImlec = 0;
  let roketImlec = 0;
  let aktifRoket = 0;
  let aktifParcacik = 0;
  let aktifParlama = 0;
  let temizlikGerekli = false;

  function parcacikEkle(
    x,
    y,
    z,
    vx,
    vy,
    vz,
    omur,
    boy,
    surukleme,
    yercekimi,
    renk,
    izMi,
    titresimFrek
  ) {
    let secilen = -1;
    for (let k = 0; k < MAX_PARCACIK; k++) {
      const idx = (parcacikImlec + k) % MAX_PARCACIK;
      if (!parcaciklar[idx].aktif) {
        secilen = idx;
        break;
      }
    }
    if (secilen === -1) {
      secilen = parcacikImlec;
    } else {
      aktifParcacik++;
    }
    parcacikImlec = (secilen + 1) % MAX_PARCACIK;

    const p = parcaciklar[secilen];
    p.aktif = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.yas = 0;
    p.omur = omur;
    p.boy = boy;
    p.surukleme = surukleme;
    p.yercekimi = yercekimi;
    p.titresimFrek = titresimFrek;
    p.titresimFaz = Math.random() * TAU;
    p.izMi = izMi;
    p.r = renk.r;
    p.g = renk.g;
    p.b = renk.b;
  }

  function parlamaEkle(x, y, z, renk) {
    let secilen = -1;
    for (let k = 0; k < MAX_PARLAMA; k++) {
      const idx = (parlamaImlec + k) % MAX_PARLAMA;
      if (!parlamalar[idx].aktif) {
        secilen = idx;
        break;
      }
    }
    if (secilen === -1) {
      secilen = parlamaImlec;
    } else {
      aktifParlama++;
    }
    parlamaImlec = (secilen + 1) % MAX_PARLAMA;

    const f = parlamalar[secilen];
    f.aktif = true;
    f.x = x;
    f.y = y;
    f.z = z;
    f.yas = 0;
    f.omur = 0.26;
    f.r = Math.min(1, renk.r * 0.6 + 0.45);
    f.g = Math.min(1, renk.g * 0.6 + 0.42);
    f.b = Math.min(1, renk.b * 0.6 + 0.35);
  }

  function patlat(rk) {
    const palet = PALET_KOMBO[rk.paletIdx % PALET_KOMBO.length];
    parlamaEkle(rk.hedefX, rk.hedefY, rk.hedefZ, palet[0]);

    const faz = Math.random() * TAU;
    for (let i = 0; i < PATLAMA_PARCACIK; i++) {
      // Fibonacci sphere with subtle organic jitter for lush 3D spherical shower
      const u = 1 - ((i + 0.5) / PATLAMA_PARCACIK) * 2;
      const rYatay = Math.sqrt(Math.max(0, 1 - u * u));
      const aci = i * ALTIN_ACI + faz + (Math.random() - 0.5) * 0.18;

      const dx = Math.cos(aci) * rYatay + (Math.random() - 0.5) * 0.08;
      const dy = u + (Math.random() - 0.5) * 0.08;
      const dz = Math.sin(aci) * rYatay + (Math.random() - 0.5) * 0.08;
      const inv = 1 / Math.max(0.001, Math.hypot(dx, dy, dz));

      const icKabuk = i % 4 === 0;
      const hiz = icKabuk
        ? 1.55 + Math.random() * 0.55
        : 2.35 + Math.random() * 0.85;

      const renk = icKabuk
        ? palet[1]
        : i % 3 === 0
          ? palet[2]
          : palet[0];

      parcacikEkle(
        rk.hedefX,
        rk.hedefY,
        rk.hedefZ,
        dx * inv * hiz,
        dy * inv * hiz + 0.35,
        dz * inv * hiz,
        (icKabuk ? 0.88 : 1.08) + Math.random() * 0.42,
        (icKabuk ? 0.92 : 1.18) + Math.random() * 0.35,
        2.15 + Math.random() * 0.45,
        2.35 + Math.random() * 0.35,
        renk,
        false,
        22 + Math.random() * 18
      );
    }
  }

  function at(pos, ses) {
    if (!pos) return;
    const px = Number.isFinite(pos.x) ? pos.x : 0;
    const pz = Number.isFinite(pos.z) ? pos.z : 0;
    const paletBas = Math.floor(Math.random() * PALET_KOMBO.length);

    for (let i = 0; i < 4; i++) {
      let secilen = -1;
      for (let k = 0; k < MAX_ROKET; k++) {
        const idx = (roketImlec + k) % MAX_ROKET;
        if (!roketler[idx].aktif) {
          secilen = idx;
          break;
        }
      }
      if (secilen === -1) {
        secilen = roketImlec;
      } else {
        aktifRoket++;
      }
      roketImlec = (secilen + 1) % MAX_ROKET;

      const rk = roketler[secilen];
      const [ox, oz] = ROKET_OFSET[i];
      const jx = (Math.random() - 0.5) * 0.08;
      const jz = (Math.random() - 0.5) * 0.08;
      const basX = px + Math.max(-0.25, Math.min(0.25, ox + jx));
      const basZ = pz + Math.max(-0.25, Math.min(0.25, oz + jz));

      rk.aktif = true;
      rk.sira = i;
      rk.gecikme = ROKET_GECIKME[i];
      rk.firlatildi = false;
      rk.ses = ses || null;
      rk.basX = basX;
      rk.basY = 0.2;
      rk.basZ = basZ;
      rk.hedefX = basX + (Math.random() - 0.5) * 0.48;
      rk.hedefY = 3.4 + (i % 2) * 0.45 + Math.random() * 0.75;
      rk.hedefZ = basZ + (Math.random() - 0.5) * 0.48;
      rk.x = basX;
      rk.y = 0.2;
      rk.z = basZ;
      rk.yas = 0;
      rk.sure = 0.4 + Math.random() * 0.06;
      rk.izSayac = 0;
      rk.paletIdx = (paletBas + i) % PALET_KOMBO.length;
    }

    parcacikMesh.visible = true;
    parlamaMesh.visible = true;
    temizlikGerekli = true;
  }

  function kapat() {
    for (let i = 0; i < MAX_ROKET; i++) {
      roketler[i].aktif = false;
      roketler[i].ses = null;
    }
    for (let i = 0; i < MAX_PARCACIK; i++) {
      if (parcaciklar[i].aktif) {
        parcaciklar[i].aktif = false;
        parcacikMesh.setMatrixAt(i, _sifirMat);
      }
    }
    for (let i = 0; i < MAX_PARLAMA; i++) {
      if (parlamalar[i].aktif) {
        parlamalar[i].aktif = false;
        parlamaMesh.setMatrixAt(i, _sifirMat);
      }
    }
    aktifRoket = 0;
    aktifParcacik = 0;
    aktifParlama = 0;
    parcacikMesh.instanceMatrix.needsUpdate = true;
    parlamaMesh.instanceMatrix.needsUpdate = true;
    parcacikMesh.visible = false;
    parlamaMesh.visible = false;
    temizlikGerekli = false;
  }

  function guncelle(dt) {
    if (aktifRoket === 0 && aktifParcacik === 0 && aktifParlama === 0) {
      if (temizlikGerekli) {
        parcacikMesh.visible = false;
        parlamaMesh.visible = false;
        temizlikGerekli = false;
      }
      return false;
    }

    const d = Math.min(0.05, Math.max(0, Number.isFinite(dt) ? dt : 0));
    let parcacikKirli = false;
    let parlamaKirli = false;

    // 1. Update rising rockets & spawn bright spark trails
    if (aktifRoket > 0) {
      for (let i = 0; i < MAX_ROKET; i++) {
        const rk = roketler[i];
        if (!rk.aktif) continue;

        if (rk.gecikme > 0) {
          rk.gecikme -= d;
          if (rk.gecikme > 0) continue;
        }

        if (!rk.firlatildi) {
          rk.firlatildi = true;
          rk.ses?.havaiFisek?.(rk.sira);
          // Launch spark puff
          for (let k = 0; k < 4; k++) {
            parcacikEkle(
              rk.basX,
              rk.basY,
              rk.basZ,
              (Math.random() - 0.5) * 0.55,
              0.45 + Math.random() * 0.4,
              (Math.random() - 0.5) * 0.55,
              0.22 + Math.random() * 0.1,
              0.72,
              3.2,
              1.6,
              RENK_FILDISI,
              true,
              30
            );
          }
        }

        const oncekiX = rk.x;
        const oncekiY = rk.y;
        const oncekiZ = rk.z;

        rk.yas += d;
        const u = Math.min(1, rk.yas / rk.sure);
        const eY = 1 - (1 - u) * (1 - u); // smooth upward deceleration toward apex

        rk.x = rk.basX + (rk.hedefX - rk.basX) * u;
        rk.y = rk.basY + (rk.hedefY - rk.basY) * eY;
        rk.z = rk.basZ + (rk.hedefZ - rk.basZ) * u;

        rk.izSayac += d;
        if (rk.izSayac >= 0.016) {
          rk.izSayac = 0;
          const palet = PALET_KOMBO[rk.paletIdx % PALET_KOMBO.length];
          // Bright rocket head spark
          parcacikEkle(
            rk.x,
            rk.y,
            rk.z,
            (rk.x - oncekiX) * 2.2 + (Math.random() - 0.5) * 0.24,
            -0.35 - Math.random() * 0.35,
            (rk.z - oncekiZ) * 2.2 + (Math.random() - 0.5) * 0.24,
            0.22 + Math.random() * 0.12,
            0.78 + Math.random() * 0.22,
            3.0,
            1.4,
            Math.random() < 0.65 ? RENK_FILDISI : palet[0],
            true,
            32
          );
        }

        if (u >= 1) {
          rk.aktif = false;
          rk.ses = null;
          aktifRoket = Math.max(0, aktifRoket - 1);
          patlat(rk);
        }
      }
    }

    // 2. Update burst & trail particles
    if (aktifParcacik > 0) {
      parcacikKirli = true;
      for (let i = 0; i < MAX_PARCACIK; i++) {
        const p = parcaciklar[i];
        if (!p.aktif) continue;

        p.yas += d;
        if (p.yas >= p.omur) {
          p.aktif = false;
          aktifParcacik = Math.max(0, aktifParcacik - 1);
          parcacikMesh.setMatrixAt(i, _sifirMat);
          continue;
        }

        const drag = Math.exp(-p.surukleme * d);
        p.vx *= drag;
        p.vy = p.vy * drag - p.yercekimi * d;
        p.vz *= drag;

        p.x += p.vx * d;
        p.y += p.vy * d;
        p.z += p.vz * d;

        if (p.y < 0.06) {
          p.y = 0.06;
          p.vy = Math.abs(p.vy) * 0.25;
          p.vx *= 0.6;
          p.vz *= 0.6;
        }

        const u = p.yas / p.omur;
        const solma = Math.pow(1 - u, p.izMi ? 1.45 : 1.55);
        const titresim =
          !p.izMi && u > 0.38
            ? 0.52 + 0.48 * Math.sin(p.yas * p.titresimFrek + p.titresimFaz)
            : 1.0;
        const parlaklik = solma * titresim;

        const hiz = Math.hypot(p.vx, p.vy, p.vz);
        const uzama = p.izMi
          ? 1.15 + Math.min(1.6, hiz * 0.45)
          : 1.05 + Math.min(2.2, hiz * 0.52);
        const cap = p.boy * (0.35 + 0.65 * (1 - u * 0.72));

        _pos.set(p.x, p.y, p.z);
        if (hiz > 0.05) {
          _dir.set(p.vx / hiz, p.vy / hiz, p.vz / hiz);
          _quat.setFromUnitVectors(_up, _dir);
        } else {
          _quat.identity();
        }
        _scl.set(cap, cap * uzama, cap);
        _mat4.compose(_pos, _quat, _scl);
        parcacikMesh.setMatrixAt(i, _mat4);

        // AdditiveBlending: scaling RGB by parlaklik smoothly fades to transparent
        const sicakParla = u < 0.14 && !p.izMi ? 1.35 : 1.0;
        _renk.setRGB(
          Math.min(1.4, p.r * parlaklik * sicakParla),
          Math.min(1.4, p.g * parlaklik * sicakParla),
          Math.min(1.4, p.b * parlaklik * sicakParla)
        );
        parcacikMesh.setColorAt(i, _renk);
      }
    }

    // 3. Update central burst flashes
    if (aktifParlama > 0) {
      parlamaKirli = true;
      for (let i = 0; i < MAX_PARLAMA; i++) {
        const f = parlamalar[i];
        if (!f.aktif) continue;

        f.yas += d;
        if (f.yas >= f.omur) {
          f.aktif = false;
          aktifParlama = Math.max(0, aktifParlama - 1);
          parlamaMesh.setMatrixAt(i, _sifirMat);
          continue;
        }

        const u = f.yas / f.omur;
        const cap = 0.25 + 1.35 * (1 - (1 - u) * (1 - u));
        const guc = Math.pow(1 - u, 2.2);

        _pos.set(f.x, f.y, f.z);
        _quat.identity();
        _scl.setScalar(cap);
        _mat4.compose(_pos, _quat, _scl);
        parlamaMesh.setMatrixAt(i, _mat4);

        _renk.setRGB(f.r * guc, f.g * guc, f.b * guc);
        parlamaMesh.setColorAt(i, _renk);
      }
    }

    if (parcacikKirli) {
      parcacikMesh.instanceMatrix.needsUpdate = true;
      if (parcacikMesh.instanceColor) parcacikMesh.instanceColor.needsUpdate = true;
    }
    if (parlamaKirli) {
      parlamaMesh.instanceMatrix.needsUpdate = true;
      if (parlamaMesh.instanceColor) parlamaMesh.instanceColor.needsUpdate = true;
    }

    const aktif = aktifRoket > 0 || aktifParcacik > 0 || aktifParlama > 0;
    if (!aktif) {
      parcacikMesh.visible = false;
      parlamaMesh.visible = false;
      temizlikGerekli = false;
    }
    return aktif;
  }

  return { at, kapat, guncelle };
}
