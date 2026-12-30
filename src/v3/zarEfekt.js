import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { pikselFxSistemi, PALETLER, oyuncuPaleti } from './pikselFx.js';

const PI = Math.PI;
const TAU = PI * 2;

// Orta kece y = 0.02, zar boyutu 0.7 -> dinlenme merkezi y = 0.37
const YER_Y = 0.37;

// Konum kisitlari (pirinc halka ici, iki 0.7 zar asla ic ice gecmez)
const MAX_R = 1.25;
const MIN_MESAFE = 1.05;

// 1 hizli standart + 6 ozel arcade atis stili
const STILLER = ['normal', 'kavga', 'horon', 'ucus', 'yildirim', 'pinball', 'tokat'];
const OZEL_AGIRLIK = [
  ['kavga', 20],
  ['horon', 20],
  ['ucus', 20],
  ['yildirim', 16],
  ['pinball', 16],
  ['tokat', 8], // En nadir ve en degerli ozel animasyon!
];

function yedekKanatGeo() {
  const g = new THREE.ConeGeometry(0.028, 0.24, 4);
  g.rotateX(PI / 2);
  return g;
}

const YEDEK_KANAT_GEO = yedekKanatGeo();
const PARCACIK_GEO = new THREE.BoxGeometry(0.032, 0.032, 0.032);

// Oturakli REPLACED + Rize paleti (sari yok)
const RENK_FILDISI = new THREE.Color('#f4efe4');
const RENK_SIS = new THREE.Color('#b9d4dc');
const RENK_BUZ = new THREE.Color('#dcebef');
const RENK_KOR = new THREE.Color('#e6583b');
const RENK_TOZ = new THREE.Color('#8c9e98');

// Sifir GC icin paylasilan gecici nesneler
const _mat4 = new THREE.Matrix4();
const _sifirMat = new THREE.Matrix4().makeScale(0, 0, 0);
const _pos = new THREE.Vector3();
const _scl = new THREE.Vector3();
const _yon = new THREE.Vector3();
const _ileri = new THREE.Vector3(0, 0, 1);
const _quat = new THREE.Quaternion();
const _q1 = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _oyuncuRenk = new THREE.Color();
const _yEksen = new THREE.Vector3(0, 1, 0);
const _egimEksen = new THREE.Vector3();

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeOutCubic(t) {
  const k = 1 - clamp01(t);
  return 1 - k * k * k;
}

function easeInCubic(t) {
  const c = clamp01(t);
  return c * c * c;
}

function easeOutQuad(t) {
  const k = 1 - clamp01(t);
  return 1 - k * k;
}

function easeInQuad(t) {
  const c = clamp01(t);
  return c * c;
}

function easeInOutQuad(t) {
  const c = clamp01(t);
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

function easeInOutCubic(t) {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function geometriBul(kok, ad) {
  if (!kok) return null;
  let hedef = kok.getObjectByName(ad);
  if (!hedef) {
    kok.traverse((c) => {
      if (!hedef && c.name && c.name.split('.')[0] === ad) hedef = c;
    });
  }
  if (!hedef) return null;
  if (hedef.isMesh && hedef.geometry) return hedef.geometry;
  let geo = null;
  hedef.traverse((c) => {
    if (!geo && c.isMesh && c.geometry) geo = c.geometry;
  });
  return geo;
}

function hedefKonumSec(out0, out1) {
  for (let d = 0; d < 24; d++) {
    const aci0 = Math.random() * TAU;
    const r0 = 0.56 + Math.random() * 0.48;
    const aci1 = aci0 + PI + (Math.random() - 0.5) * 1.15;
    const r1 = 0.56 + Math.random() * 0.48;

    const x0 = Math.cos(aci0) * r0;
    const z0 = Math.sin(aci0) * r0;
    const x1 = Math.cos(aci1) * r1;
    const z1 = Math.sin(aci1) * r1;

    if (
      Math.hypot(x0, z0) <= MAX_R &&
      Math.hypot(x1, z1) <= MAX_R &&
      Math.hypot(x1 - x0, z1 - z0) >= MIN_MESAFE
    ) {
      out0.set(x0, YER_Y, z0);
      out1.set(x1, YER_Y, z1);
      return;
    }
  }
  const aci = Math.random() * TAU;
  const c = Math.cos(aci) * 0.72;
  const s = Math.sin(aci) * 0.72;
  out0.set(c, YER_Y, s);
  out1.set(-c, YER_Y, -s);
}

function aciFarki(a, b) {
  let d = (b - a) % TAU;
  if (d > PI) d -= TAU;
  if (d < -PI) d += TAU;
  return d;
}

export function zarSistemi({ masa, zar, yuzle, camera, ses }) {
  // 1. Sade ve keskin pixelfx 2D piksel art efekt koprusu (halka yok, abarti yok)
  const pfx = pikselFxSistemi({ masa, camera });
  let aktifPalet = PALETLER.fildisi;

  // 2. Minik mat kece tozu parcaciklari (sadece 28 adet, sade ve kucuk)
  const KIVILCIM_SAYI = 28;
  const kivilcimMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.65,
    metalness: 0.08,
  });
  const kivilcimMesh = new THREE.InstancedMesh(PARCACIK_GEO, kivilcimMat, KIVILCIM_SAYI);
  kivilcimMesh.frustumCulled = false;
  kivilcimMesh.castShadow = false;
  kivilcimMesh.receiveShadow = false;
  kivilcimMesh.visible = false;

  const kivilcimlar = new Array(KIVILCIM_SAYI);
  for (let i = 0; i < KIVILCIM_SAYI; i++) {
    kivilcimlar[i] = {
      aktif: false,
      t: 0,
      sure: 0.28,
      px: 0, py: 0, pz: 0,
      vx: 0, vy: 0, vz: 0,
      rx: 0, ry: 0, rz: 0,
      vrx: 0, vry: 0, vrz: 0,
      ebat: 1,
      yercekimi: 9.0,
    };
    kivilcimMesh.setMatrixAt(i, _sifirMat);
    kivilcimMesh.setColorAt(i, RENK_TOZ);
  }
  kivilcimMesh.instanceMatrix.needsUpdate = true;
  if (kivilcimMesh.instanceColor) kivilcimMesh.instanceColor.needsUpdate = true;
  masa.add(kivilcimMesh);
  let kivilcimImlec = 0;
  let kivilcimRenkKirli = false;

  // 3. Ince Blender ruzgar kiymiklari (sadece hizli ucus/dusus anlarinda zarif iz)
  const KANAT_SAYI = 24;
  const kanatMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: RENK_SIS,
    emissiveIntensity: 0.12,
    roughness: 0.48,
    metalness: 0.12,
    transparent: true,
    opacity: 0.72,
    vertexColors: false,
  });
  const kanatMesh = new THREE.InstancedMesh(YEDEK_KANAT_GEO, kanatMat, KANAT_SAYI);
  kanatMesh.frustumCulled = false;
  kanatMesh.castShadow = false;
  kanatMesh.receiveShadow = false;
  kanatMesh.visible = false;

  const kanatlar = new Array(KANAT_SAYI);
  for (let i = 0; i < KANAT_SAYI; i++) {
    kanatlar[i] = {
      aktif: false,
      t: 0,
      sure: 0.18,
      px: 0, py: 0, pz: 0,
      vx: 0, vy: 0, vz: 0,
      dx: 0, dy: 1, dz: 0,
      boy: 0.7,
      kalinlik: 0.65,
      surukleme: 4.5,
    };
    kanatMesh.setMatrixAt(i, _sifirMat);
    kanatMesh.setColorAt(i, RENK_SIS);
  }
  kanatMesh.instanceMatrix.needsUpdate = true;
  if (kanatMesh.instanceColor) kanatMesh.instanceColor.needsUpdate = true;
  masa.add(kanatMesh);
  let kanatImlec = 0;
  let kanatRenkKirli = false;

  // Blender'dan sadece zarif ef_kanat_iz ruzgar kiymigini yukle (halka/krater/kristal yok)
  new GLTFLoader().loadAsync('/models/zar_efekt.glb').then((gltf) => {
    const kanatGeo = geometriBul(gltf.scene, 'ef_kanat_iz');
    if (kanatGeo) {
      kanatMesh.geometry = kanatGeo;
      const renkVar = Boolean(kanatGeo.attributes && kanatGeo.attributes.color);
      if (kanatMat.vertexColors !== renkVar) {
        kanatMat.vertexColors = renkVar;
        kanatMat.needsUpdate = true;
      }
    }
  }).catch(() => {});

  // 4. Tokat stili icin 3D el konteyneri (GLB yuklenene kadar minik voksel eldiven yedegi)
  const elGrup = new THREE.Group();
  elGrup.visible = false;
  elGrup.scale.setScalar(0.001);

  const elYedek = new THREE.Group();
  const elYedekMat = new THREE.MeshStandardMaterial({
    color: 0xf4efe4,
    roughness: 0.45,
    metalness: 0.12,
  });
  const elMansetMat = new THREE.MeshStandardMaterial({
    color: 0xe6583b,
    roughness: 0.5,
    metalness: 0.1,
  });
  const manset = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.22, 0.13), elMansetMat);
  manset.position.set(0.055, 0, 0);
  const avuc = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.09), elYedekMat);
  avuc.position.set(0.23, 0, 0);
  const parmaklar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.07), elYedekMat);
  parmaklar.position.set(0.46, 0.01, 0);
  const basparmak = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.15, 0.075), elYedekMat);
  basparmak.position.set(0.22, 0.17, 0);
  basparmak.rotation.z = -0.22;
  elYedek.add(manset, avuc, parmaklar, basparmak);
  elGrup.add(elYedek);
  masa.add(elGrup);

  new GLTFLoader().loadAsync('/models/zar_tokat.glb').then((gltf) => {
    const kok = gltf.scene.getObjectByName('zar_el') || gltf.scene;
    if (kok) {
      kok.traverse((c) => {
        if (c.isMesh) {
          c.castShadow = true;
          c.receiveShadow = false;
        }
      });
      elGrup.remove(elYedek);
      elGrup.add(kok);
    }
  }).catch(() => {});

  // Her zarin animasyon durumu
  const durum = zar.map((z) => ({
    z,
    bas: new THREE.Vector3(),
    son: new THREE.Vector3(),
    eks1: new THREE.Vector3(1, 0.4, 0.7).normalize(),
    eks2: new THREE.Vector3(-0.3, 0.8, 0.5).normalize(),
    hizOlcek: 1,
    ezT: 1,
    ezGuc: 0,
    ezYatay: false,
    pinNokta: [
      new THREE.Vector2(),
      new THREE.Vector2(),
      new THREE.Vector2(),
      new THREE.Vector2(),
      new THREE.Vector2(),
    ],
    horonAciSon: 0,
    horonRSon: 0.7,
    ucusGecikme: 0,
    ucusYanal: 0,
    olayBayrak: 0,
    izSayac: 0,
    oncekiPos: new THREE.Vector3(),
  }));

  let sonOzelStil = '';
  let normalSeri = 0;

  function ozelStilSec() {
    const adaylar = OZEL_AGIRLIK.filter(([ad]) => ad !== sonOzelStil);
    const toplam = adaylar.reduce((s, [, w]) => s + w, 0);
    let r = Math.random() * toplam;
    let secilen = adaylar[0][0];
    for (const [ad, w] of adaylar) {
      r -= w;
      if (r <= 0) {
        secilen = ad;
        break;
      }
    }
    sonOzelStil = secilen;
    return secilen;
  }

  function stilSec(istek) {
    if (typeof istek === 'number' && istek >= 0 && istek < STILLER.length) {
      return STILLER[istek];
    }
    if (typeof istek === 'string' && STILLER.includes(istek)) {
      return istek;
    }
    // Standart hizli zar ~%80, ozel animasyonlar ~%20 (pity ile her macta en az 4-6 ozel garanti!)
    const ozelOlasilik = Math.min(0.85, 0.14 + normalSeri * 0.045);
    if (Math.random() < ozelOlasilik) {
      normalSeri = 0;
      return ozelStilSec();
    }
    normalSeri += 1;
    return 'normal';
  }

  let aktifStil = 'normal';
  let toplamSure = 1.15;
  let atisGucu = 0;
  // Temas yüksekliği ve son yüzler sabit kalır.
  const sicrama = h => h + atisGucu * Math.min(.92, Math.max(0,h)*.68);
  let ciftBas = 0.72;
  let ciftBit = 0.85;
  let hitstop = 0;

  let kavgaYonX = 1;
  let kavgaYonZ = 0;
  let horonYon = 1;
  let horonBasAci = 0;
  let ucusAci = 0;
  let tokatAci = -PI * 0.25;
  let genelBayrak = 0;

  let atisAktif = false;
  let gecen = 0;
  let ciftMi = false;
  let bittiVerildi = false;
  let sarsinti = 0;

  function kanatEkle(px, py, pz, dx, dy, dz, boy = 0.75, renk = RENK_SIS) {
    const c = kanatlar[kanatImlec];
    const idx = kanatImlec;
    kanatImlec = (kanatImlec + 1) % KANAT_SAYI;

    const len = Math.hypot(dx, dy, dz) || 1;
    c.aktif = true;
    c.t = 0;
    c.sure = 0.14 + Math.random() * 0.07;
    c.px = px + (Math.random() - 0.5) * 0.16;
    c.py = py + (Math.random() - 0.5) * 0.10;
    c.pz = pz + (Math.random() - 0.5) * 0.16;
    c.dx = dx / len;
    c.dy = dy / len;
    c.dz = dz / len;
    c.vx = -c.dx * 0.35;
    c.vy = -c.dy * 0.35;
    c.vz = -c.dz * 0.35;
    c.boy = boy * (0.75 + Math.random() * 0.35);
    c.kalinlik = 0.62;
    c.surukleme = 4.0;

    kanatMesh.setColorAt(idx, renk);
    kanatRenkKirli = true;
    kanatMesh.visible = true;
  }

  function tozPuskurt(x, y, z, adet, guc, renkler) {
    for (let k = 0; k < adet; k++) {
      const p = kivilcimlar[kivilcimImlec];
      const idx = kivilcimImlec;
      kivilcimImlec = (kivilcimImlec + 1) % KIVILCIM_SAYI;

      const aci = (k / Math.max(1, adet)) * TAU + (Math.random() - 0.5) * 0.7;
      const yatay = (0.55 + Math.random() * 0.95) * guc;

      p.aktif = true;
      p.t = 0;
      p.sure = 0.20 + Math.random() * 0.14;
      p.px = x + (Math.random() - 0.5) * 0.12;
      p.py = y + Math.random() * 0.05;
      p.pz = z + (Math.random() - 0.5) * 0.12;
      p.vx = Math.cos(aci) * yatay;
      p.vy = (0.8 + Math.random() * 1.1) * guc;
      p.vz = Math.sin(aci) * yatay;
      p.rx = Math.random() * TAU;
      p.ry = Math.random() * TAU;
      p.rz = Math.random() * TAU;
      p.vrx = (Math.random() - 0.5) * 10;
      p.vry = (Math.random() - 0.5) * 10;
      p.vrz = (Math.random() - 0.5) * 10;
      p.ebat = 0.6 + Math.random() * 0.45;
      p.yercekimi = 8.6;

      kivilcimMesh.setColorAt(idx, renkler[k % renkler.length]);
      kivilcimRenkKirli = true;
    }
    kivilcimMesh.visible = true;
  }

  // Temiz, sade zemin temasi (buyuk halka yok, sadece net pixelfx puf/darbe + minik toz)
  function darbeTetikle(d, x, z, guc, sarsintiGuc, tozAdet = 3, yatayEz = false) {
    guc = Math.min(1.2, guc * (1 + .35 * atisGucu));
    ses?.zarCarp?.(guc);
    if (d) {
      d.ezT = 0;
      d.ezGuc = guc * 0.85;
      d.ezYatay = yatayEz;
    }
    if (sarsintiGuc > 0) {
      sarsinti = Math.min(0.65, Math.max(sarsinti, sarsintiGuc * 0.65));
    }
    if (tozAdet > 0) {
      tozPuskurt(x, 0.06, z, tozAdet, Math.min(1, guc), [RENK_FILDISI, RENK_TOZ, _oyuncuRenk]);
    }
    if (guc >= 0.78) {
      pfx.oyna('darbe', { x, y: 0.38, z, boyut: 0.98, palet: aktifPalet, hiz: 1.35 });
    } else if (guc >= 0.42) {
      pfx.oyna('puf', { x, y: 0.30, z, boyut: 0.74, palet: PALETLER.fildisi, hiz: 1.4 });
    }
  }

  function oturmaKutlamasi() {
    // Halka yok! Normal oturmada zarlar temizce yerine oturur, 3D ruh tablosu cikar.
    // Sadece cift zarda ortada kisa, sik bir piksel pariltisi:
    if (ciftMi) {
      ses?.cift?.();
      sarsinti = Math.min(0.65, Math.max(sarsinti, 0.36));
      const mx = (durum[0].son.x + durum[1].son.x) * 0.5;
      const mz = (durum[0].son.z + durum[1].son.z) * 0.5;
      pfx.oyna('kritik', { x: mx, y: 0.62, z: mz, boyut: 1.25, palet: PALETLER.kor, hiz: 1.2 });
      tozPuskurt(mx, 0.14, mz, 5, 1.0, [RENK_FILDISI, RENK_KOR, _oyuncuRenk]);
    } else {
      sarsinti = Math.min(0.4, Math.max(sarsinti, 0.10));
    }
  }

  function donusUygula(d, kalanAci, ekAci2 = 0) {
    const z = d.z;
    if (kalanAci <= 0.0001 && ekAci2 <= 0.0001) {
      z.m.quaternion.copy(z.q);
      return;
    }
    _q1.setFromAxisAngle(d.eks1, kalanAci);
    _q2.setFromAxisAngle(d.eks2, ekAci2);
    z.m.quaternion.copy(_q1).multiply(_q2).multiply(z.q);
  }

  function ezilmeHesapla(d, dt, girisOlcek = 1, zorlaSy = 1, zorlaSxz = 1) {
    let sxz = girisOlcek * zorlaSxz;
    let sy = girisOlcek * zorlaSy;
    if (d.ezT < 1) {
      d.ezT = Math.min(1, d.ezT + dt / 0.16);
      const s = Math.cos(d.ezT * PI * 1.6) * Math.exp(-d.ezT * 4.2) * d.ezGuc;
      if (d.ezYatay) {
        sxz *= 1 - 0.15 * s;
        sy *= 1 + 0.13 * s;
      } else {
        sy *= 1 - 0.15 * s;
        sxz *= 1 + 0.09 * s;
      }
    }
    return { sxz, sy };
  }

  function baslat(n, renk = '#d96b43', istekStil = null, guc = 0) {
    atisGucu = clamp01(guc);
    ses?.zarAt?.();
    const n0 = Array.isArray(n) ? (n[0] || 1) : 1;
    const n1 = Array.isArray(n) ? (n[1] || 1) : 1;
    ciftMi = n0 === n1;

    _oyuncuRenk.set(renk || '#d96b43');
    aktifPalet = oyuncuPaleti(renk || '#d96b43');
    aktifStil = stilSec(istekStil);
    genelBayrak = 0;
    hitstop = 0;
    elGrup.visible = false;
    elGrup.scale.setScalar(0.001);

    hedefKonumSec(durum[0].son, durum[1].son);

    const sayilar = [n0, n1];
    for (let i = 0; i < durum.length; i++) {
      const d = durum[i];
      const z = d.z;
      z.son.copy(d.son);
      const yaw = (Math.random() - 0.5) * TAU;
      yuzle(z, sayilar[i], yaw);

      d.hizOlcek = (0.92 + Math.random() * 0.22) * (1 + atisGucu * .58);
      d.ezT = 1;
      d.ezGuc = 0;
      d.ezYatay = false;
      d.olayBayrak = 0;
      d.izSayac = 0;

      d.eks1.set(
        (Math.random() > 0.5 ? 1 : -1) * (0.55 + Math.random() * 0.65),
        (Math.random() - 0.5) * 0.55,
        (Math.random() > 0.5 ? 1 : -1) * (0.55 + Math.random() * 0.65)
      ).normalize();
      d.eks2.set(-d.eks1.z, 0.65, d.eks1.x).normalize();
      if (z.eks) z.eks.copy(d.eks1);
    }

    if (aktifStil === 'normal') {
      toplamSure = 0.78;
      ciftBas = 0.44;
      ciftBit = 0.56;
      const aci = PI * 0.72 + (Math.random() - 0.5) * 0.85;
      const dx = Math.cos(aci);
      const dz = Math.sin(aci);
      const yanX = -dz;
      const yanZ = dx;
      durum[0].bas.set(-dx * 2.5 + yanX * 0.45, YER_Y + 0.95, -dz * 2.5 + yanZ * 0.45);
      durum[1].bas.set(-dx * 2.7 - yanX * 0.45, YER_Y + 1.05, -dz * 2.7 - yanZ * 0.45);
    } else if (aktifStil === 'kavga') {
      toplamSure = 1.18;
      ciftBas = 0.70;
      ciftBit = 0.84;
      const aci = (Math.random() - 0.5) * 0.9 + PI * 0.22;
      kavgaYonX = Math.cos(aci);
      kavgaYonZ = Math.sin(aci);
      durum[0].bas.set(-kavgaYonX * 3.0, YER_Y + 1.1, -kavgaYonZ * 3.0);
      durum[1].bas.set(kavgaYonX * 3.0, YER_Y + 1.1, kavgaYonZ * 3.0);
    } else if (aktifStil === 'horon') {
      toplamSure = 1.14;
      ciftBas = 0.70;
      ciftBit = 0.83;
      horonYon = Math.random() > 0.5 ? 1 : -1;
      horonBasAci = Math.random() * TAU;
      for (let i = 0; i < 2; i++) {
        const d = durum[i];
        d.horonAciSon = Math.atan2(d.son.z, d.son.x);
        d.horonRSon = Math.hypot(d.son.x, d.son.z);
        const basAci = horonBasAci + i * PI;
        d.bas.set(Math.cos(basAci) * 2.25, YER_Y + 1.05, Math.sin(basAci) * 2.25);
      }
    } else if (aktifStil === 'ucus') {
      toplamSure = 1.12;
      ciftBas = 0.64;
      ciftBit = 0.76;
      ucusAci = PI * 0.75 + (Math.random() - 0.5) * 0.9;
      const dx = Math.cos(ucusAci);
      const dz = Math.sin(ucusAci);
      const yanX = -dz;
      const yanZ = dx;
      durum[0].ucusGecikme = 0;
      durum[1].ucusGecikme = 0.055;
      durum[0].ucusYanal = 0.48;
      durum[1].ucusYanal = -0.48;
      durum[0].bas.set(-dx * 3.9 + yanX * 0.55, YER_Y + 1.18, -dz * 3.9 + yanZ * 0.55);
      durum[1].bas.set(-dx * 4.1 - yanX * 0.55, YER_Y + 1.28, -dz * 4.1 - yanZ * 0.55);
    } else if (aktifStil === 'yildirim') {
      toplamSure = 1.20;
      ciftBas = 0.55;
      ciftBit = 0.70;
      durum[0].bas.set(durum[0].son.x + 0.28, YER_Y + 5.4, durum[0].son.z - 0.22);
      durum[1].bas.set(durum[1].son.x - 0.30, YER_Y + 5.8, durum[1].son.z + 0.24);
    } else if (aktifStil === 'tokat') {
      toplamSure = 1.46;
      ciftBas = 0.86;
      ciftBit = 1.00;
      tokatAci = -PI * 0.25;
      const tx = Math.cos(tokatAci);
      const tz = Math.sin(tokatAci);
      durum[0].bas.set(-tx * 1.15, YER_Y + 0.12, -tz * 1.15);
      durum[1].bas.set(tx * 1.15, YER_Y + 0.12, tz * 1.15);
    } else {
      toplamSure = 1.16;
      ciftBas = 0.72;
      ciftBit = 0.86;
      for (let i = 0; i < 2; i++) {
        const d = durum[i];
        let a = Math.random() * TAU + i * PI;
        const yon = i === 0 ? 1 : -1;
        for (let k = 0; k < 5; k++) {
          const r = k === 0 ? 1.65 : 1.38 - k * 0.08 + Math.random() * 0.12;
          d.pinNokta[k].set(Math.cos(a) * r, Math.sin(a) * r);
          a += yon * (2.15 + Math.random() * 0.7);
        }
        d.bas.set(d.pinNokta[0].x, YER_Y + 0.30, d.pinNokta[0].y);
      }
    }

    for (let i = 0; i < durum.length; i++) {
      const d = durum[i];
      d.z.m.position.copy(d.bas);
      d.oncekiPos.copy(d.bas);
      d.z.m.scale.setScalar(0.001);
    }

    atisAktif = true;
    gecen = 0;
    bittiVerildi = false;
    sarsinti = 0;
    return aktifStil;
  }

  // --- STIL NORMAL: BUSINESS TOUR TEMPOSUNDA AKICI STANDART ZAR (~0.78s) ---
  function guncelleNormal(t, dt) {
    const T_IN1 = 0.46;
    const T_IN2 = 0.65;
    for (let i = 0; i < 2; i++) {
      const d = durum[i];
      const z = d.z;
      let px, pz, h;
      let giris = 1;
      if (t < T_IN1) {
        const u = t / T_IN1;
        const e = easeOutQuad(u);
        px = lerp(d.bas.x, d.son.x, e);
        pz = lerp(d.bas.z, d.son.z, e);
        h = (1 - u) * 0.95 + 4 * u * (1 - u) * 0.92;
        giris = u < 0.16 ? 0.35 + 0.65 * easeOutCubic(u / 0.16) : 1;
        const rem = 1 - u;
        donusUygula(d, rem * 9.5 * d.hizOlcek, rem * 3.8);
      } else if (t < T_IN2) {
        if ((d.olayBayrak & 1) === 0) {
          d.olayBayrak |= 1;
          darbeTetikle(d, d.son.x, d.son.z, 0.68, 0.24, 3, false);
        }
        const u = (t - T_IN1) / (T_IN2 - T_IN1);
        px = d.son.x;
        pz = d.son.z;
        h = 4 * u * (1 - u) * 0.26;
        const rem = 1 - u;
        donusUygula(d, rem * rem * 1.4 * d.hizOlcek, rem * rem * 0.45);
      } else {
        if ((d.olayBayrak & 2) === 0) {
          d.olayBayrak |= 2;
          darbeTetikle(d, d.son.x, d.son.z, 0.26, 0.08, 1, false);
        }
        const u = clamp01((t - T_IN2) / Math.max(0.01, toplamSure - T_IN2));
        px = d.son.x;
        pz = d.son.z;
        h = u < 0.65 ? 4 * (u / 0.65) * (1 - u / 0.65) * 0.045 : 0;
        donusUygula(d, (1 - u) * 0.12, 0);
      }
      const ez = ezilmeHesapla(d, dt, giris);
      const taban = h < 0.03 ? -(1 - ez.sy) * 0.35 : 0;
      d.oncekiPos.copy(z.m.position);
      z.m.position.set(px, YER_Y + sicrama(h) + taban, pz);
      z.m.scale.set(ez.sxz, ez.sy, ez.sxz);
    }
  }

  // --- STIL 0: KAFA KAFAYA KAVGA ---
  function guncelleKavga(t, dt) {
    const T_CARP1 = 0.30;
    const T_CARP2 = 0.55;
    const T_IN1 = 0.84;
    const T_IN2 = 1.03;

    if ((genelBayrak & 1) === 0 && t >= T_CARP1) {
      genelBayrak |= 1;
      ses?.zarCarp?.(0.9);
      hitstop = 0.032;
      sarsinti = Math.min(0.65, Math.max(sarsinti, 0.42));
      pfx.oyna('carpisma', { x: 0, y: 1.50, z: 0, boyut: 1.12, palet: PALETLER.kor, hiz: 1.35 });
      tozPuskurt(0, 1.50, 0, 4, 1.0, [RENK_FILDISI, RENK_KOR]);
      for (let i = 0; i < 2; i++) {
        durum[i].ezT = 0;
        durum[i].ezGuc = 0.92;
        durum[i].ezYatay = true;
      }
    }

    if ((genelBayrak & 2) === 0 && t >= T_CARP2) {
      genelBayrak |= 2;
      ses?.zarCarp?.(0.6);
      hitstop = 0.020;
      sarsinti = Math.min(0.65, Math.max(sarsinti, 0.28));
      pfx.oyna('sekme', { x: 0, y: 1.26, z: 0, boyut: 0.88, palet: aktifPalet, hiz: 1.4 });
      for (let i = 0; i < 2; i++) {
        durum[i].ezT = 0;
        durum[i].ezGuc = 0.65;
        durum[i].ezYatay = true;
      }
    }

    for (let i = 0; i < 2; i++) {
      const d = durum[i];
      const z = d.z;
      const isaret = i === 0 ? -1 : 1;
      const carpX = isaret * kavgaYonX * 0.38;
      const carpZ = isaret * kavgaYonZ * 0.38;
      const geriX = isaret * kavgaYonX * 1.10;
      const geriZ = isaret * kavgaYonZ * 1.10;

      let px = 0, pz = 0, h = 0;
      let giris = 1;
      let kalanAci = 0;

      if (t < T_CARP1) {
        const u = t / T_CARP1;
        const e = easeInQuad(u);
        px = lerp(d.bas.x, carpX, e);
        pz = lerp(d.bas.z, carpZ, e);
        h = lerp(1.10, 1.12, u) + Math.sin(u * PI) * 0.44;
        giris = u < 0.22 ? 0.45 + 0.55 * easeOutCubic(u / 0.22) : 1;
        kalanAci = (toplamSure - t) * 14.0 * d.hizOlcek;
      } else if (t < T_CARP2) {
        const u = (t - T_CARP1) / (T_CARP2 - T_CARP1);
        const geriYay = Math.sin(u * PI);
        px = lerp(carpX, geriX, Math.pow(geriYay, 0.82));
        pz = lerp(carpZ, geriZ, Math.pow(geriYay, 0.82));
        h = lerp(1.12, 0.88, u) + geriYay * 0.32;
        kalanAci = (toplamSure - t) * 12.0 * d.hizOlcek;
      } else if (t < T_IN1) {
        const u = (t - T_CARP2) / (T_IN1 - T_CARP2);
        const e = easeOutQuad(u);
        px = lerp(carpX, d.son.x * 0.88, e);
        pz = lerp(carpZ, d.son.z * 0.88, e);
        h = 0.88 * (1 - u) + 4 * u * (1 - u) * 0.50;
        kalanAci = (toplamSure - t) * 8.8 * d.hizOlcek;
      } else if (t < T_IN2) {
        if ((d.olayBayrak & 1) === 0) {
          d.olayBayrak |= 1;
          darbeTetikle(d, d.son.x * 0.88, d.son.z * 0.88, 0.82, 0.45, 3, false);
        }
        const u = (t - T_IN1) / (T_IN2 - T_IN1);
        px = lerp(d.son.x * 0.88, d.son.x, easeOutQuad(u));
        pz = lerp(d.son.z * 0.88, d.son.z, easeOutQuad(u));
        h = 4 * u * (1 - u) * 0.30;
        const rem = (toplamSure - t) / (toplamSure - T_IN1);
        kalanAci = rem * rem * 2.2 * d.hizOlcek;
      } else {
        if ((d.olayBayrak & 2) === 0) {
          d.olayBayrak |= 2;
          darbeTetikle(d, d.son.x, d.son.z, 0.36, 0.16, 2, false);
        }
        const u = clamp01((t - T_IN2) / (toplamSure - T_IN2));
        px = d.son.x;
        pz = d.son.z;
        h = u < 0.65 ? 4 * (u / 0.65) * (1 - u / 0.65) * 0.05 : 0;
        const rem = 1 - u;
        kalanAci = rem * rem * 0.28 * d.hizOlcek;
      }

      const { sxz, sy } = ezilmeHesapla(d, dt, giris);
      const tabanOfset = h < 0.04 ? -(1 - sy) * 0.35 : 0;
      z.m.position.set(px, YER_Y + sicrama(h) + tabanOfset, pz);
      z.m.scale.set(sxz, sy, sxz);
      donusUygula(d, kalanAci, kalanAci * 0.22);
    }
  }

  // --- STIL 1: HORON / YORUNGE DONUSU ---
  function guncelleHoron(t, dt) {
    const T_ORBIT = 0.70;
    const T_DUS = 0.84;
    const T_SEK = 1.01;

    for (let i = 0; i < 2; i++) {
      const d = durum[i];
      const z = d.z;
      let px = 0, pz = 0, h = 0;
      let giris = 1;
      let zorlaSy = 1, zorlaSxz = 1;

      if (t < T_ORBIT) {
        const u = t / T_ORBIT;
        const r = lerp(2.25, d.horonRSon, easeInOutCubic(u));
        const hedefAci = horonBasAci + i * PI + horonYon * TAU * 2.0;
        const sonFark = aciFarki(hedefAci, d.horonAciSon);
        const aci = lerp(horonBasAci + i * PI, hedefAci + sonFark, easeInOutQuad(u));

        px = Math.cos(aci) * r;
        pz = Math.sin(aci) * r;
        h = lerp(1.12, 0.88, u) + Math.sin(t * 26 + i * PI) * 0.09 * (1 - u * 0.35);
        giris = u < 0.14 ? 0.35 + 0.65 * easeOutCubic(u / 0.14) : 1;

        d.izSayac += dt;
        if (d.izSayac >= 0.075) {
          d.izSayac = 0;
          const tx = -Math.sin(aci) * horonYon;
          const tz = Math.cos(aci) * horonYon;
          kanatEkle(px, YER_Y + h, pz, tx, 0, tz, 0.68, RENK_SIS);
        }

        const rem = 1 - u;
        _q1.setFromAxisAngle(_yEksen, horonYon * rem * 20.0);
        _q2.setFromAxisAngle(d.eks1, rem * 4.2 + 0.3);
        z.m.quaternion.copy(_q1).multiply(_q2).multiply(z.q);
      } else if (t < T_DUS) {
        const u = (t - T_ORBIT) / (T_DUS - T_ORBIT);
        px = d.son.x;
        pz = d.son.z;
        if (u < 0.28) {
          const k = u / 0.28;
          h = 0.88 + Math.sin(k * PI * 0.5) * 0.18;
        } else {
          const k = (u - 0.28) / 0.72;
          h = 1.06 * (1 - easeInCubic(k));
          zorlaSy = 1 + 0.12 * k;
          zorlaSxz = 1 - 0.07 * k;
        }
        const kalanAci = (1 - u) * 2.0 * d.hizOlcek;
        donusUygula(d, kalanAci, kalanAci * 0.18);
      } else if (t < T_SEK) {
        if ((d.olayBayrak & 1) === 0) {
          d.olayBayrak |= 1;
          darbeTetikle(d, d.son.x, d.son.z, 0.90, 0.52, 4, false);
        }
        const u = (t - T_DUS) / (T_SEK - T_DUS);
        px = d.son.x;
        pz = d.son.z;
        h = 4 * u * (1 - u) * 0.25;
        const rem = 1 - u;
        donusUygula(d, rem * rem * 0.50 * d.hizOlcek, 0);
      } else {
        if ((d.olayBayrak & 2) === 0) {
          d.olayBayrak |= 2;
          darbeTetikle(d, d.son.x, d.son.z, 0.32, 0.14, 2, false);
        }
        const u = clamp01((t - T_SEK) / (toplamSure - T_SEK));
        px = d.son.x;
        pz = d.son.z;
        h = u < 0.55 ? 4 * (u / 0.55) * (1 - u / 0.55) * 0.045 : 0;
        z.m.quaternion.copy(z.q);
      }

      const { sxz, sy } = ezilmeHesapla(d, dt, giris, zorlaSy, zorlaSxz);
      const tabanOfset = h < 0.04 ? -(1 - sy) * 0.35 : 0;
      z.m.position.set(px, YER_Y + sicrama(h) + tabanOfset, pz);
      z.m.scale.set(sxz, sy, sxz);
    }
  }

  // --- STIL 2: TABLADA ALCAK UCUS ---
  function guncelleUcus(t, dt) {
    const dx = Math.cos(ucusAci);
    const dz = Math.sin(ucusAci);
    const yanX = -dz;
    const yanZ = dx;

    for (let i = 0; i < 2; i++) {
      const d = durum[i];
      const z = d.z;
      const lt = t - d.ucusGecikme;
      const bit = toplamSure - d.ucusGecikme;
      const T_DALIS = 0.60;
      const T_IN1 = 0.76;
      const T_IN2 = 0.94;

      if (lt <= 0) {
        z.m.position.copy(d.bas);
        z.m.scale.setScalar(0.001);
        continue;
      }

      let px = 0, pz = 0, h = 0;
      let giris = 1;

      if (lt < T_DALIS) {
        const u = lt / T_DALIS;
        const e = easeInOutQuad(u);
        const sKavis = Math.sin(u * TAU * 0.85) * d.ucusYanal * (1 - u * 0.45);
        px = lerp(d.bas.x, d.son.x * 0.55 + dx * 0.50, e) + yanX * sKavis;
        pz = lerp(d.bas.z, d.son.z * 0.55 + dz * 0.50, e) + yanZ * sKavis;
        h = 0.68 + Math.sin(u * PI * 1.35) * 0.42 + u * 0.28;
        giris = u < 0.14 ? 0.4 + 0.6 * easeOutCubic(u / 0.14) : 1;

        d.izSayac += dt;
        if (d.izSayac >= 0.065) {
          d.izSayac = 0;
          const vx = px - d.oncekiPos.x;
          const vy = (YER_Y + h) - d.oncekiPos.y;
          const vz = pz - d.oncekiPos.z;
          kanatEkle(px - dx * 0.22, YER_Y + h, pz - dz * 0.22, vx || dx, vy, vz || dz, 0.82, RENK_BUZ);
        }

        const bank = Math.cos(u * TAU * 0.85) * 0.50 * (i === 0 ? 1 : -1);
        _egimEksen.set(dx, 0, dz).normalize();
        _q1.setFromAxisAngle(_egimEksen, bank);
        _q2.setFromAxisAngle(d.eks1, (bit - lt) * 10.5 * d.hizOlcek);
        z.m.quaternion.copy(_q1).multiply(_q2).multiply(z.q);
      } else if (lt < T_IN1) {
        const u = (lt - T_DALIS) / (T_IN1 - T_DALIS);
        const basX = d.son.x * 0.55 + dx * 0.50;
        const basZ = d.son.z * 0.55 + dz * 0.50;
        px = lerp(basX, d.son.x * 0.86, easeOutQuad(u));
        pz = lerp(basZ, d.son.z * 0.86, easeOutQuad(u));
        h = lerp(0.96, 0, easeInQuad(u));

        const kalanAci = (bit - lt) * 9.0 * d.hizOlcek;
        donusUygula(d, kalanAci, kalanAci * 0.25);
      } else if (lt < T_IN2) {
        if ((d.olayBayrak & 1) === 0) {
          d.olayBayrak |= 1;
          darbeTetikle(d, d.son.x * 0.86, d.son.z * 0.86, 0.86, 0.48, 3, false);
        }
        const u = (lt - T_IN1) / (T_IN2 - T_IN1);
        px = lerp(d.son.x * 0.86, d.son.x, easeOutQuad(u));
        pz = lerp(d.son.z * 0.86, d.son.z, easeOutQuad(u));
        h = 4 * u * (1 - u) * 0.38;
        const rem = (bit - lt) / (bit - T_IN1);
        donusUygula(d, rem * rem * 2.0 * d.hizOlcek, 0);
      } else {
        if ((d.olayBayrak & 2) === 0) {
          d.olayBayrak |= 2;
          darbeTetikle(d, d.son.x, d.son.z, 0.38, 0.18, 2, false);
        }
        const u = clamp01((lt - T_IN2) / Math.max(0.05, bit - T_IN2));
        px = d.son.x;
        pz = d.son.z;
        h = u < 0.7 ? 4 * (u / 0.7) * (1 - u / 0.7) * 0.08 : 0;
        const rem = 1 - u;
        donusUygula(d, rem * rem * 0.30 * d.hizOlcek, 0);
      }

      const { sxz, sy } = ezilmeHesapla(d, dt, giris);
      const tabanOfset = h < 0.04 ? -(1 - sy) * 0.35 : 0;
      d.oncekiPos.copy(z.m.position);
      z.m.position.set(px, YER_Y + sicrama(h) + tabanOfset, pz);
      z.m.scale.set(sxz, sy, sxz);
    }
  }

  // --- STIL 3: GOKTEN CAKILMA (Sade Inis + Tepkili Sicrama) ---
  function guncelleYildirim(t, dt) {
    const d0 = durum[0];
    const z0 = d0.z;
    {
      let px = d0.son.x, pz = d0.son.z, h = 0;
      let giris = 1, zorlaSy = 1, zorlaSxz = 1;

      if (t < 0.33) {
        const u = t / 0.33;
        const e = easeInCubic(u);
        px = lerp(d0.bas.x, d0.son.x, e);
        pz = lerp(d0.bas.z, d0.son.z, e);
        h = lerp(5.4, 0, e);
        giris = u < 0.18 ? 0.5 + 0.5 * (u / 0.18) : 1;
        zorlaSy = 1 + 0.20 * u;
        zorlaSxz = 1 - 0.09 * u;

        d0.izSayac += dt;
        if (d0.izSayac >= 0.07) {
          d0.izSayac = 0;
          kanatEkle(px, YER_Y + h + 0.38, pz, 0, -1, 0, 0.95, RENK_BUZ);
        }
        donusUygula(d0, (0.55 - t) * 13.0 * d0.hizOlcek, (0.55 - t) * 3.5);
      } else if (t < 0.55) {
        if ((d0.olayBayrak & 1) === 0) {
          d0.olayBayrak |= 1;
          d0.ezT = 0; d0.ezGuc = 0.95; d0.ezYatay = false;
          sarsinti = Math.min(0.65, Math.max(sarsinti, 0.52));
          tozPuskurt(d0.son.x, 0.06, d0.son.z, 4, 1.0, [RENK_FILDISI, RENK_TOZ, _oyuncuRenk]);
          pfx.oyna('inis', { x: d0.son.x, y: 0.42, z: d0.son.z, boyut: 1.12, palet: aktifPalet, hiz: 1.3 });
        }
        const u = (t - 0.33) / 0.22;
        h = 4 * u * (1 - u) * 0.32;
        const rem = 1 - u;
        donusUygula(d0, rem * rem * 1.2 * d0.hizOlcek, 0);
      } else if (t < 0.70) {
        if ((d0.olayBayrak & 2) === 0) {
          d0.olayBayrak |= 2;
          darbeTetikle(d0, d0.son.x, d0.son.z, 0.32, 0.14, 2, false);
        }
        h = 0;
        z0.m.quaternion.copy(z0.q);
      } else if (t < 0.93) {
        const u = (t - 0.70) / 0.23;
        h = 4 * u * (1 - u) * 0.30;
        const sallan = Math.sin(u * PI) * 0.22;
        _q1.setFromAxisAngle(d0.eks2, sallan);
        z0.m.quaternion.copy(_q1).multiply(z0.q);
      } else {
        if ((d0.olayBayrak & 4) === 0) {
          d0.olayBayrak |= 4;
          darbeTetikle(d0, d0.son.x, d0.son.z, 0.28, 0.12, 0, false);
        }
        const u = clamp01((t - 0.93) / 0.14);
        h = u < 1 ? 4 * u * (1 - u) * 0.035 : 0;
        z0.m.quaternion.copy(z0.q);
      }

      const { sxz, sy } = ezilmeHesapla(d0, dt, giris, zorlaSy, zorlaSxz);
      const tabanOfset = h < 0.04 ? -(1 - sy) * 0.35 : 0;
      z0.m.position.set(px, YER_Y + sicrama(h) + tabanOfset, pz);
      z0.m.scale.set(sxz, sy, sxz);
    }

    const d1 = durum[1];
    const z1 = d1.z;
    {
      if (t < 0.24) {
        z1.m.position.copy(d1.bas);
        z1.m.scale.setScalar(0.001);
      } else {
        let px = d1.son.x, pz = d1.son.z, h = 0;
        let giris = 1, zorlaSy = 1, zorlaSxz = 1;

        if (t < 0.70) {
          const u = (t - 0.24) / 0.46;
          const e = easeInCubic(u);
          px = lerp(d1.bas.x, d1.son.x, e);
          pz = lerp(d1.bas.z, d1.son.z, e);
          h = lerp(5.8, 0, e);
          giris = u < 0.16 ? 0.5 + 0.5 * (u / 0.16) : 1;
          zorlaSy = 1 + 0.22 * u;
          zorlaSxz = 1 - 0.10 * u;

          d1.izSayac += dt;
          if (d1.izSayac >= 0.07) {
            d1.izSayac = 0;
            kanatEkle(px, YER_Y + h + 0.38, pz, 0, -1, 0, 0.98, RENK_SIS);
          }
          donusUygula(d1, (0.95 - t) * 13.5 * d1.hizOlcek, (0.95 - t) * 3.8);
        } else if (t < 0.95) {
          if ((d1.olayBayrak & 1) === 0) {
            d1.olayBayrak |= 1;
            d1.ezT = 0; d1.ezGuc = 1.0; d1.ezYatay = false;
            sarsinti = Math.min(0.65, Math.max(sarsinti, 0.58));
            tozPuskurt(d1.son.x, 0.06, d1.son.z, 5, 1.05, [RENK_FILDISI, RENK_TOZ, _oyuncuRenk]);
            pfx.oyna('inis', { x: d1.son.x, y: 0.42, z: d1.son.z, boyut: 1.18, palet: aktifPalet, hiz: 1.3 });
          }
          const u = (t - 0.70) / 0.25;
          h = 4 * u * (1 - u) * 0.32;
          const rem = 1 - u;
          donusUygula(d1, rem * rem * 1.3 * d1.hizOlcek, 0);
        } else {
          if ((d1.olayBayrak & 2) === 0) {
            d1.olayBayrak |= 2;
            darbeTetikle(d1, d1.son.x, d1.son.z, 0.34, 0.16, 2, false);
          }
          const u = clamp01((t - 0.95) / (toplamSure - 0.95));
          h = u < 0.6 ? 4 * (u / 0.6) * (1 - u / 0.6) * 0.05 : 0;
          const rem = 1 - u;
          donusUygula(d1, rem * rem * 0.20 * d1.hizOlcek, 0);
        }

        const { sxz, sy } = ezilmeHesapla(d1, dt, giris, zorlaSy, zorlaSxz);
        const tabanOfset = h < 0.04 ? -(1 - sy) * 0.35 : 0;
        z1.m.position.set(px, YER_Y + sicrama(h) + tabanOfset, pz);
        z1.m.scale.set(sxz, sy, sxz);
      }
    }
  }

  // --- STIL 4: ARCADE PINBALL / ZIG-ZAG ---
  function guncellePinball(t, dt) {
    const SEG = 0.155;
    const T_FLIP_BAS = SEG * 4;
    const T_IN1 = 0.88;
    const T_IN2 = 1.04;

    for (let i = 0; i < 2; i++) {
      const d = durum[i];
      const z = d.z;
      let px = 0, pz = 0, h = 0;
      let giris = 1;

      if (t < T_FLIP_BAS) {
        const segIdx = Math.min(3, Math.floor(t / SEG));
        const u = (t - segIdx * SEG) / SEG;
        const p0 = d.pinNokta[segIdx];
        const p1 = d.pinNokta[segIdx + 1];

        const bitMask = 1 << segIdx;
        if (segIdx > 0 && (d.olayBayrak & bitMask) === 0) {
          d.olayBayrak |= bitMask;
          d.ezT = 0; d.ezGuc = 0.52; d.ezYatay = true;
          sarsinti = Math.min(0.45, Math.max(sarsinti, 0.16));
          pfx.oyna('sekme', { x: p0.x, y: 0.40, z: p0.y, boyut: 0.72, palet: aktifPalet, hiz: 1.45 });
        }

        px = lerp(p0.x, p1.x, u);
        pz = lerp(p0.y, p1.y, u);
        h = 0.10 + Math.sin(u * PI) * 0.20;
        giris = t < 0.06 ? 0.45 + 0.55 * (t / 0.06) : 1;

        const kalanAci = (toplamSure - t) * 15.0 * d.hizOlcek;
        donusUygula(d, kalanAci, kalanAci * 0.30);
      } else if (t < T_IN1) {
        if ((d.olayBayrak & 16) === 0) {
          d.olayBayrak |= 16;
          const pSon = d.pinNokta[4];
          d.ezT = 0; d.ezGuc = 0.62; d.ezYatay = true;
          sarsinti = Math.min(0.45, Math.max(sarsinti, 0.22));
          pfx.oyna('sekme', { x: pSon.x, y: 0.42, z: pSon.y, boyut: 0.78, palet: aktifPalet, hiz: 1.45 });
        }
        const u = (t - T_FLIP_BAS) / (T_IN1 - T_FLIP_BAS);
        const pSon = d.pinNokta[4];
        px = lerp(pSon.x, d.son.x, easeOutQuad(u));
        pz = lerp(pSon.y, d.son.z, easeOutQuad(u));
        h = 0.10 * (1 - u) + 4 * u * (1 - u) * 0.98;
        const kalanAci = (toplamSure - t) * 11.0 * d.hizOlcek;
        donusUygula(d, kalanAci, kalanAci * 0.20);
      } else if (t < T_IN2) {
        if ((d.olayBayrak & 32) === 0) {
          d.olayBayrak |= 32;
          darbeTetikle(d, d.son.x, d.son.z, 0.85, 0.46, 3, false);
        }
        const u = (t - T_IN1) / (T_IN2 - T_IN1);
        px = d.son.x;
        pz = d.son.z;
        h = 4 * u * (1 - u) * 0.22;
        const rem = (toplamSure - t) / (toplamSure - T_IN1);
        donusUygula(d, rem * rem * 1.0 * d.hizOlcek, 0);
      } else {
        if ((d.olayBayrak & 64) === 0) {
          d.olayBayrak |= 64;
          darbeTetikle(d, d.son.x, d.son.z, 0.30, 0.14, 0, false);
        }
        const u = clamp01((t - T_IN2) / (toplamSure - T_IN2));
        px = d.son.x;
        pz = d.son.z;
        h = u < 0.6 ? 4 * (u / 0.6) * (1 - u / 0.6) * 0.04 : 0;
        z.m.quaternion.copy(z.q);
      }

      const { sxz, sy } = ezilmeHesapla(d, dt, giris);
      const tabanOfset = h < 0.04 ? -(1 - sy) * 0.35 : 0;
      z.m.position.set(px, YER_Y + sicrama(h) + tabanOfset, pz);
      z.m.scale.set(sxz, sy, sxz);
    }
  }

  // --- STIL 5: TOKAT! (El Cikar, Gerilir, SLAK!, Firildak Dusus) ---
  function guncelleTokat(t, dt) {
    const T_SAHNE = 0.26;
    const T_GERIL = 0.56;
    const T_SLAK = 0.61;
    const T_SAVUR_BIT = 0.63;
    const T_EL_TAKIP = 0.72;
    const T_EL_CEKIL = 0.84;

    const tx = Math.cos(tokatAci);
    const tz = Math.sin(tokatAci);
    const baseYaw = -tokatAci;

    const s0x = -tx * 0.62;
    const s0z = -tz * 0.62;
    const s1x = tx * 0.62;
    const s1z = tz * 0.62;
    const durusH = 1.15;

    const carpX = s1x - tx * 0.26;
    const carpZ = s1z - tz * 0.26;

    const d0 = durum[0];
    const z0 = d0.z;
    const d1 = durum[1];
    const z1 = d1.z;

    // Tokat ani: hitstop + carpisma efekti + toz + kamera sarsintisi + yatay ezilme
    if ((genelBayrak & 1) === 0 && t >= T_SLAK) {
      genelBayrak |= 1;
      ses?.tokat?.();
      hitstop = 0.045;
      pfx.oyna('carpisma', { x: carpX, y: YER_Y + 1.18, z: carpZ, boyut: 1.15, palet: PALETLER.kor, hiz: 1.3 });
      tozPuskurt(carpX, YER_Y + 1.18, carpZ, 5, 1.1, [RENK_FILDISI, RENK_KOR]);
      sarsinti = Math.min(0.65, Math.max(sarsinti, 0.45));
      d1.ezT = 0;
      d1.ezGuc = 1.15;
      d1.ezYatay = true;
      d0.ezT = 0;
      d0.ezGuc = 0.32;
      d0.ezYatay = true;
    }

    // --- ZAR 0 (TOKAT ATAN) ---
    let d0x = s0x;
    let d0z = s0z;
    let d0h = durusH;
    let d0Giris = 1;
    let d0Egim = 0;

    if (t < T_SAHNE) {
      const u = t / T_SAHNE;
      const e = easeOutCubic(u);
      d0x = lerp(d0.bas.x, s0x, e);
      d0z = lerp(d0.bas.z, s0z, e);
      d0h = lerp(0.12, durusH, e) + Math.sin(u * PI) * 0.26;
      d0Giris = u < 0.30 ? 0.30 + 0.70 * easeOutCubic(u / 0.30) : 1;
      donusUygula(d0, (1 - u) * 5.2 * d0.hizOlcek, (1 - u) * 1.4);
    } else if (t < T_GERIL) {
      const u = (t - T_SAHNE) / (T_GERIL - T_SAHNE);
      const e = easeInOutQuad(u);
      d0x = s0x - tx * 0.08 * e;
      d0z = s0z - tz * 0.08 * e;
      d0h = durusH + Math.sin(u * PI) * 0.04;
      d0Egim = 0.22 * e;
      _egimEksen.set(-tz, 0, tx).normalize();
      _q1.setFromAxisAngle(_egimEksen, d0Egim);
      z0.m.quaternion.copy(_q1).multiply(z0.q);
    } else if (t < T_SAVUR_BIT) {
      const u = (t - T_GERIL) / (T_SAVUR_BIT - T_GERIL);
      const e = easeOutQuad(u);
      d0x = lerp(s0x - tx * 0.08, s0x + tx * 0.12, e);
      d0z = lerp(s0z - tz * 0.08, s0z + tz * 0.12, e);
      d0h = durusH;
      d0Egim = lerp(0.22, -0.18, e);
      _egimEksen.set(-tz, 0, tx).normalize();
      _q1.setFromAxisAngle(_egimEksen, d0Egim);
      z0.m.quaternion.copy(_q1).multiply(z0.q);
    } else if (t < 0.78) {
      const u = (t - T_SAVUR_BIT) / (0.78 - T_SAVUR_BIT);
      const e = easeOutQuad(u);
      d0x = lerp(s0x + tx * 0.12, s0x, e);
      d0z = lerp(s0z + tz * 0.12, s0z, e);
      d0h = durusH + Math.sin(u * PI) * 0.10;
      d0Egim = lerp(-0.18, 0.06, e) * (1 - u * 0.5);
      _egimEksen.set(-tz, 0, tx).normalize();
      _q1.setFromAxisAngle(_egimEksen, d0Egim);
      z0.m.quaternion.copy(_q1).multiply(z0.q);
    } else if (t < 1.02) {
      const u = (t - 0.78) / (1.02 - 0.78);
      d0x = lerp(s0x, d0.son.x, easeOutQuad(u));
      d0z = lerp(s0z, d0.son.z, easeOutQuad(u));
      d0h = durusH * (1 - easeInQuad(u));
      donusUygula(d0, (1 - u) * 3.6 * d0.hizOlcek, 0);
    } else if (t < 1.24) {
      if ((d0.olayBayrak & 1) === 0) {
        d0.olayBayrak |= 1;
        darbeTetikle(d0, d0.son.x, d0.son.z, 0.56, 0.22, 3, false);
      }
      const u = (t - 1.02) / (1.24 - 1.02);
      d0x = d0.son.x;
      d0z = d0.son.z;
      d0h = 4 * u * (1 - u) * 0.20;
      const rem = 1 - u;
      donusUygula(d0, rem * rem * 0.45 * d0.hizOlcek, 0);
    } else {
      if ((d0.olayBayrak & 2) === 0) {
        d0.olayBayrak |= 2;
        darbeTetikle(d0, d0.son.x, d0.son.z, 0.24, 0.08, 0, false);
      }
      const u = clamp01((t - 1.24) / (toplamSure - 1.24));
      d0x = d0.son.x;
      d0z = d0.son.z;
      d0h = u < 0.55 ? 4 * (u / 0.55) * (1 - u / 0.55) * 0.035 : 0;
      z0.m.quaternion.copy(z0.q);
    }

    const ez0 = ezilmeHesapla(d0, dt, d0Giris);
    const taban0 = d0h < 0.04 ? -(1 - ez0.sy) * 0.35 : 0;
    z0.m.position.set(d0x, YER_Y + sicrama(d0h) + taban0, d0z);
    z0.m.scale.set(ez0.sxz, ez0.sy, ez0.sxz);

    // --- 3D EL (TOKAT KOREOGRAFISI) ---
    if (t < T_SAHNE || t >= T_EL_CEKIL) {
      elGrup.visible = false;
      elGrup.scale.setScalar(0.001);
    } else {
      elGrup.visible = true;
      let salinimAci = 0;
      let elSx = 1;
      let elSy = 1;
      let elSz = 1;
      let elTiltZ = 0;
      let bilekOfset = 0.34;

      if (t < T_GERIL) {
        const u = (t - T_SAHNE) / (T_GERIL - T_SAHNE);
        const sc = u < 0.38
          ? lerp(0.01, 1.12, easeOutCubic(u / 0.38))
          : lerp(1.12, 1.0, easeInOutQuad((u - 0.38) / 0.62));
        elSx = sc;
        elSy = sc;
        elSz = sc;
        salinimAci = lerp(0, -1.35, easeInOutCubic(u));
        elTiltZ = lerp(0, 0.14, easeOutQuad(u));
      } else if (t < T_SAVUR_BIT) {
        const u = (t - T_GERIL) / (T_SAVUR_BIT - T_GERIL);
        salinimAci = lerp(-1.35, 0.85, Math.pow(u, 0.85));
        elTiltZ = lerp(0.14, -0.06, u);
        elSx = 1.14;
        elSy = 0.96;
        elSz = 1.0;

        if ((genelBayrak & 2) === 0 && u >= 0.35) {
          genelBayrak |= 2;
          kanatEkle(carpX, YER_Y + durusH + 0.04, carpZ, tx, 0, tz, 0.90, RENK_FILDISI);
        }
      } else if (t < T_EL_TAKIP) {
        const u = (t - T_SAVUR_BIT) / (T_EL_TAKIP - T_SAVUR_BIT);
        salinimAci = lerp(0.85, 1.04, easeOutQuad(u));
        elTiltZ = lerp(-0.06, -0.02, u);
        const sc = lerp(1.06, 1.0, u);
        elSx = sc;
        elSy = sc;
        elSz = sc;
      } else {
        const u = (t - T_EL_TAKIP) / (T_EL_CEKIL - T_EL_TAKIP);
        const sc = Math.max(0.001, lerp(1.0, 0.001, easeInQuad(u)));
        elSx = sc;
        elSy = sc;
        elSz = sc;
        salinimAci = lerp(1.04, 0.35, easeInOutQuad(u));
        bilekOfset = lerp(0.34, 0.08, easeInQuad(u));
      }

      elGrup.position.set(
        d0x + tx * bilekOfset,
        YER_Y + d0h + 0.02,
        d0z + tz * bilekOfset
      );
      elGrup.rotation.set(0, baseYaw + salinimAci, elTiltZ);
      elGrup.scale.set(elSx, elSy, elSz);
    }

    // --- ZAR 1 (TOKADI YIYEN!) ---
    let d1x = s1x;
    let d1z = s1z;
    let d1h = durusH;
    let d1Giris = 1;
    let d1Sy = 1;
    let d1Sxz = 1;

    if (t < T_SAHNE) {
      const u = t / T_SAHNE;
      const e = easeOutCubic(u);
      d1x = lerp(d1.bas.x, s1x, e);
      d1z = lerp(d1.bas.z, s1z, e);
      d1h = lerp(0.12, durusH, e) + Math.sin(u * PI) * 0.26;
      d1Giris = u < 0.30 ? 0.30 + 0.70 * easeOutCubic(u / 0.30) : 1;
      donusUygula(d1, (1 - u) * 5.2 * d1.hizOlcek, (1 - u) * 1.4);
    } else if (t < T_SLAK) {
      const u = clamp01((t - T_SAHNE) / (T_SLAK - T_SAHNE));
      const titreme = Math.sin(t * 62) * 0.035;
      const korku = easeOutQuad(u);
      d1x = s1x + (-tz) * titreme;
      d1z = s1z + tx * titreme;
      d1h = durusH - 0.06 * korku;
      d1Sy = 1 - 0.11 * korku;
      d1Sxz = 1 + 0.07 * korku;
      _q1.setFromAxisAngle(_yEksen, Math.sin(t * 48) * 0.09);
      z1.m.quaternion.copy(_q1).multiply(z1.q);
    } else if (t < 1.08) {
      const u = (t - T_SLAK) / (1.08 - T_SLAK);
      const savrul = Math.sin(u * PI) * 0.42;
      d1x = lerp(s1x, d1.son.x, easeOutQuad(u)) + tx * savrul;
      d1z = lerp(s1z, d1.son.z, easeOutQuad(u)) + tz * savrul;
      // h = 1.15'ten baslayip ~2.05 tepeye cikan komik firildak yayi
      d1h = durusH * (1 - u) + 4 * u * (1 - u) * 1.42;

      d1.izSayac += dt;
      if (d1.izSayac >= 0.065) {
        d1.izSayac = 0;
        const vx = d1x - d1.oncekiPos.x;
        const vy = (YER_Y + d1h) - d1.oncekiPos.y;
        const vz = d1z - d1.oncekiPos.z;
        kanatEkle(d1x, YER_Y + d1h, d1z, vx || tx, vy, vz || tz, 0.78, RENK_KOR);
      }

      const rem = 1.08 - t;
      _q1.setFromAxisAngle(_yEksen, rem * 26.0);
      _q2.setFromAxisAngle(d1.eks1, rem * 8.5 * d1.hizOlcek);
      z1.m.quaternion.copy(_q1).multiply(_q2).multiply(z1.q);
    } else if (t < 1.30) {
      if ((d1.olayBayrak & 1) === 0) {
        d1.olayBayrak |= 1;
        darbeTetikle(d1, d1.son.x, d1.son.z, 0.92, 0.52, 5, false);
        pfx.oyna('puf', { x: d1.son.x, y: 0.34, z: d1.son.z, boyut: 0.92, palet: PALETLER.fildisi, hiz: 1.35 });
      }
      const u = (t - 1.08) / (1.30 - 1.08);
      d1x = d1.son.x;
      d1z = d1.son.z;
      d1h = 4 * u * (1 - u) * 0.34;
      const rem = 1 - u;
      donusUygula(d1, rem * rem * 2.2 * d1.hizOlcek, rem * rem * 0.8);
    } else {
      if ((d1.olayBayrak & 2) === 0) {
        d1.olayBayrak |= 2;
        darbeTetikle(d1, d1.son.x, d1.son.z, 0.34, 0.14, 2, false);
      }
      const u = clamp01((t - 1.30) / (toplamSure - 1.30));
      d1x = d1.son.x;
      d1z = d1.son.z;
      d1h = u < 0.6 ? 4 * (u / 0.6) * (1 - u / 0.6) * 0.055 : 0;
      const rem = 1 - u;
      donusUygula(d1, rem * rem * 0.24 * d1.hizOlcek, 0);
    }

    const ez1 = ezilmeHesapla(d1, dt, d1Giris, d1Sy, d1Sxz);
    const taban1 = d1h < 0.04 ? -(1 - ez1.sy) * 0.35 : 0;
    d1.oncekiPos.copy(z1.m.position);
    z1.m.position.set(d1x, YER_Y + sicrama(d1h) + taban1, d1z);
    z1.m.scale.set(ez1.sxz, ez1.sy, ez1.sxz);
  }

  function guncelle(dtHam) {
    const dt = Math.max(0, Math.min(dtHam || 0, 0.05));
    let bitti = false;

    if (sarsinti > 0) {
      sarsinti *= Math.exp(-dt * 12.5);
      if (sarsinti < 0.002) sarsinti = 0;
    }

    if (atisAktif) {
      if (hitstop > 0) {
        hitstop = Math.max(0, hitstop - dt);
      } else {
        let dtAnim = dt * (1 + .18 * atisGucu) * (aktifStil === 'normal' ? 1 : 1.18);
        if (ciftMi && gecen >= ciftBas && gecen <= ciftBit) {
          const p = (gecen - ciftBas) / Math.max(0.01, ciftBit - ciftBas);
          dtAnim *= (1 - (aktifStil === 'normal' ? 0.35 : 0.55) * Math.sin(p * PI));
        }

        gecen += dtAnim;

        if (aktifStil === 'normal') {
          guncelleNormal(gecen, dtAnim);
        } else if (aktifStil === 'kavga') {
          guncelleKavga(gecen, dtAnim);
        } else if (aktifStil === 'horon') {
          guncelleHoron(gecen, dtAnim);
        } else if (aktifStil === 'ucus') {
          guncelleUcus(gecen, dtAnim);
        } else if (aktifStil === 'yildirim') {
          guncelleYildirim(gecen, dtAnim);
        } else if (aktifStil === 'tokat') {
          guncelleTokat(gecen, dtAnim);
        } else {
          guncellePinball(gecen, dtAnim);
        }

        if (aktifStil !== 'tokat' && elGrup.visible) {
          elGrup.visible = false;
        }

        if (!bittiVerildi && gecen >= toplamSure) {
          bittiVerildi = true;
          atisAktif = false;
          bitti = true;
          elGrup.visible = false;
          elGrup.scale.setScalar(0.001);

          for (let i = 0; i < durum.length; i++) {
            const d = durum[i];
            d.z.m.position.copy(d.son);
            d.z.m.quaternion.copy(d.z.q);
            d.z.m.scale.set(1, 1, 1);
            d.ezT = 1;
          }
          oturmaKutlamasi();
        }
      }
    }

    // Minik mat toz parcaciklari
    let kivilcimAktif = false;
    let matrisKirli = false;
    for (let i = 0; i < KIVILCIM_SAYI; i++) {
      const p = kivilcimlar[i];
      if (!p.aktif) continue;
      p.t += dt;
      if (p.t >= p.sure) {
        p.aktif = false;
        kivilcimMesh.setMatrixAt(i, _sifirMat);
        matrisKirli = true;
        continue;
      }

      p.vy -= p.yercekimi * dt;
      p.px += p.vx * dt;
      p.py += p.vy * dt;
      p.pz += p.vz * dt;

      if (p.py < 0.04) {
        p.py = 0.04;
        if (p.vy < 0) {
          p.vy = -p.vy * 0.25;
          p.vx *= 0.65;
          p.vz *= 0.65;
        }
      }

      p.rx += p.vrx * dt;
      p.ry += p.vry * dt;
      p.rz += p.vrz * dt;

      const u = p.t / p.sure;
      const gor = u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85;
      const sc = p.ebat * Math.max(0.001, gor * gor);

      _pos.set(p.px, p.py, p.pz);
      _euler.set(p.rx, p.ry, p.rz);
      _quat.setFromEuler(_euler);
      _scl.setScalar(sc);
      _mat4.compose(_pos, _quat, _scl);
      kivilcimMesh.setMatrixAt(i, _mat4);
      matrisKirli = true;
      kivilcimAktif = true;
    }

    if (matrisKirli) kivilcimMesh.instanceMatrix.needsUpdate = true;
    if (kivilcimRenkKirli && kivilcimMesh.instanceColor) {
      kivilcimMesh.instanceColor.needsUpdate = true;
      kivilcimRenkKirli = false;
    }
    kivilcimMesh.visible = kivilcimAktif;

    // Ince ruzgar kiymiklari
    let kanatAktif = false;
    let kanatKirli = false;
    for (let i = 0; i < KANAT_SAYI; i++) {
      const c = kanatlar[i];
      if (!c.aktif) continue;
      c.t += dt;
      if (c.t >= c.sure) {
        c.aktif = false;
        kanatMesh.setMatrixAt(i, _sifirMat);
        kanatKirli = true;
        continue;
      }

      const fren = Math.exp(-dt * c.surukleme);
      c.vx *= fren;
      c.vy *= fren;
      c.vz *= fren;
      c.px += c.vx * dt;
      c.py += c.vy * dt;
      c.pz += c.vz * dt;

      const u = c.t / c.sure;
      const gor = u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85;
      const kal = c.kalinlik * Math.max(0.001, gor);
      const uz = c.boy * (0.45 + 0.55 * (1 - u));

      _pos.set(c.px, c.py, c.pz);
      _yon.set(c.dx, c.dy, c.dz).normalize();
      _quat.setFromUnitVectors(_ileri, _yon);
      _scl.set(kal, kal, Math.max(0.01, uz));
      _mat4.compose(_pos, _quat, _scl);
      kanatMesh.setMatrixAt(i, _mat4);
      kanatKirli = true;
      kanatAktif = true;
    }

    if (kanatKirli) kanatMesh.instanceMatrix.needsUpdate = true;
    if (kanatRenkKirli && kanatMesh.instanceColor) {
      kanatMesh.instanceColor.needsUpdate = true;
      kanatRenkKirli = false;
    }
    kanatMesh.visible = kanatAktif;

    const pfxAktif = pfx.guncelle(dt);
    const aktif = atisAktif || kivilcimAktif || kanatAktif || pfxAktif || sarsinti > 0;
    return { aktif, bitti, sarsinti };
  }

  return { baslat, guncelle, stiller: STILLER, get aktifStil() { return aktifStil; }, pikselFx: pfx };
}
