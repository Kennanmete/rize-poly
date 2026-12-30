import { masayaOde, masadaKiraOde } from './masaOdeme.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KARELER, kare, yerel, yapiNokta } from './tahtaVeri.js';
import { insaBaslat, yikimBaslat } from './insaEfekt.js';

export const SEVIYE_AD = ['Arsa', '1 Ev', '2 Ev', 'Konak', 'Otel'];

const MODEL_AD = ['tb_arsa', 'tb_ev1', 'tb_ev2', 'tb_konak', 'tb_otel'];
const MODEL_BOY = [5.35, 5.45, 5.6, 8.7, 12.75];
const TEMEL_OLCEK = 0.1;
const PI = Math.PI;

const YAPI_TURLERI = new Set(['mulk', 'gezi']);
const SERIT_GEO = new THREE.BoxGeometry(1.16, 0.026, 0.095);
const TEKEL_ALTIN = new THREE.Color('#e6b65c');
const KESINTI_RENK = new THREE.Color('#5d8fa8');

// 4 kenarda tum seviyeleri (0..4) ve 4 oyuncu rengini gosteren vitrin dagilimi
const ORNEK_DAGILIM = [
  // Kenar 0
  [1, 0, 1],   // Derepazari: Fadime, 1 Ev
  [2, 0, 2],   // Iyidere: Fadime, 2 Ev
  [3, 0, 3],   // Kalkandere: Fadime, Konak
  [6, 1, 2],   // Cayeli: Temel, 2 Ev
  [7, 1, 0],   // Pazar: Temel, Arsa
  // Kenar 1
  [9, 1, 1],   // Ardesen: Temel, 1 Ev
  [10, 1, 3],  // Hemsin: Temel, Konak
  [13, 2, 2],  // Findikli: Dursun, 2 Ev
  [15, 2, 0],  // Ikizdere: Dursun, Arsa
  // Kenar 2
  [17, 2, 1],  // Firtina: Dursun, 1 Ev
  [19, 2, 3],  // Gito: Dursun, Konak
  [22, 3, 2],  // Pokut: Idris, 2 Ev
  [23, 3, 1],  // Huser: Idris, 1 Ev
  // Kenar 3
  [26, 3, 0],  // Anzer: Idris, Arsa
  [27, 3, 3],  // Ovit: Idris, Konak
  [29, 0, 2],  // Rize Kalesi: Fadime, 2 Ev
  [31, 2, 4],  // Rize Merkez: Dursun, Otel
];

export function binaSistemi({ masa, glb, M, OY }) {
  const kok = glb?.scene ?? glb ?? null;

  // Her oyuncu icin AO vertex color carpanli mat cati/bayrak malzemesi
  const catiMat = OY.map((o) => new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.04,
    color: new THREE.Color(o.c).multiplyScalar(1.18),
    emissive: new THREE.Color(o.c).multiplyScalar(0.10),
  }));

  // Ortak tas/ahsap/demir govde malzemesi (vertex color + AO)
  const detayMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.02,
    color: new THREE.Color('#ffffff').multiplyScalar(1.08),
  });

  // Sahnenin dinamik gece/gunduz sicak pencere malzemesi
  const sicakMat = M?.sicak ?? new THREE.MeshBasicMaterial({ color: '#ffd080' });

  // Secim spotu sirasinda secilemeyen evlerin opakligini dusuren yari-seffaf malzemeler
  const catiSolukMat = OY.map((o) => new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    metalness: 0.0,
    color: new THREE.Color(o.c).multiplyScalar(0.55),
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  }));
  const detaySolukMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.0,
    color: new THREE.Color('#6b747a'),
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  const sicakSolukMat = new THREE.MeshBasicMaterial({
    color: '#807050',
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  });

  // 5 seviye sablonunu bir kez bul ve onbellekle
  const sablonBul = (ad) => {
    if (!kok) return null;
    let obj = kok.getObjectByName(ad);
    if (obj) return obj;
    kok.traverse((c) => {
      if (!obj && c.name && c.name.split('.')[0] === ad) obj = c;
    });
    return obj;
  };
  const sablonlar = MODEL_AD.map(sablonBul);

  const matSec = (mat, sahip, soluk = false) => {
    const ad = (mat?.name || '').split('.')[0].replace(/^z:/, '');
    if (ad === 'cati') return soluk ? catiSolukMat[sahip] : catiMat[sahip];
    if (ad === 'sicak') return soluk ? sicakSolukMat : sicakMat;
    return soluk ? detaySolukMat : detayMat;
  };

  const durum = {};
  const gruplar = new Map();
  const seritler = new Map();
  const animler = new Map();
  const yikimlar = new Set();
  const tekelKareler = new Set();
  const kesintiKareler = new Set();
  const geciciRenk = new THREE.Color();
  let tekelZaman = 0;
  let secimHedefSet = null;
  let secimSpotZaman = 0;
  let secimSpotGuc = 0;

  function binaOpaklikUygula(id, grup) {
    const soluk = Boolean(secimHedefSet && !secimHedefSet.has(id));
    const sahip = grup.userData.sahip ?? 0;
    if (grup.userData._soluk === soluk) return;
    grup.userData._soluk = soluk;
    grup.traverse((c) => {
      if (!c.isMesh) return;
      const kaynak = c.userData._matKaynak;
      if (!kaynak) return;
      c.material = Array.isArray(kaynak)
        ? kaynak.map((ad) => matSec({ name: ad }, sahip, soluk))
        : matSec({ name: kaynak }, sahip, soluk);
      c.castShadow = !soluk && (Array.isArray(kaynak) ? !kaynak.every((a) => a === 'sicak') : kaynak !== 'sicak');
    });
    const serit = seritler.get(id);
    if (serit?.material) {
      serit.material.transparent = soluk;
      serit.material.opacity = soluk ? 0.22 : 1.0;
      serit.material.depthWrite = !soluk;
      serit.material.needsUpdate = true;
    }
  }

  function secimHedefAyarla(idler) {
    if (!idler || (Array.isArray(idler) && idler.length === 0) || (idler instanceof Set && idler.size === 0)) {
      secimHedefSet = null;
    } else {
      secimHedefSet = new Set(Array.from(idler, Number).filter(Number.isInteger));
      if (secimHedefSet.size === 0) secimHedefSet = null;
    }
    for (const [id, grup] of gruplar) binaOpaklikUygula(id, grup);
  }

  // ---------- Business Tour Tarzi 3D Ozel Bolge (x2) Bayrak & Flama Suslemesi ----------
  const ozelSusGrup = new THREE.Group();
  ozelSusGrup.name = 'ozel_bolge_susler';
  masa.add(ozelSusGrup);
  const ozelSusHarita = new Map(); // kareId -> { grup, afis, flamalar, faz }
  let ozelImza = '';
  let ozelZaman = 0;

  const direkGeo = new THREE.CylinderGeometry(0.017, 0.022, 0.96, 8);
  const direkMat = new THREE.MeshStandardMaterial({ color: '#c8a15a', roughness: 0.42, metalness: 0.48 });
  const topuzGeo = new THREE.SphereGeometry(0.036, 10, 8);
  const topuzMat = new THREE.MeshBasicMaterial({ color: '#ffe596' });
  const flamaGeo = new THREE.ConeGeometry(0.055, 0.12, 3);
  flamaGeo.rotateX(PI);
  const flamaMatlar = [
    new THREE.MeshStandardMaterial({ color: '#e65532', emissive: '#99220e', emissiveIntensity: 0.25, roughness: 0.55 }),
    new THREE.MeshStandardMaterial({ color: '#f2be3c', emissive: '#996d12', emissiveIntensity: 0.25, roughness: 0.55 }),
    new THREE.MeshStandardMaterial({ color: '#2ea376', emissive: '#0e5238', emissiveIntensity: 0.25, roughness: 0.55 }),
  ];

  function ozelAfisDoku() {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 96;
    const g = c.getContext('2d');
    if (!g) return null;
    // Sicak altin-turuncu festival bayragi (Business Tour gorselindeki turuncu/altin asili afis!)
    const grad = g.createLinearGradient(0, 0, 0, 96);
    grad.addColorStop(0, '#ffae2b');
    grad.addColorStop(0.55, '#eb741c');
    grad.addColorStop(1, '#c94c14');
    g.fillStyle = grad;
    g.beginPath();
    g.roundRect(6, 8, 244, 80, 14);
    g.fill();
    g.strokeStyle = '#fff3c4';
    g.lineWidth = 6;
    g.stroke();

    // Yanlarda minik yildiz susleri
    g.fillStyle = '#fff5cc';
    g.font = '900 32px "Segoe UI", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('★', 42, 49);
    g.fillText('★', 214, 49);

    // Ortada kocaman net x2 yazisi
    g.font = '900 56px "Segoe UI", Arial, sans-serif';
    g.lineWidth = 8;
    g.strokeStyle = '#4a1706';
    g.strokeText('×2', 128, 51);
    g.fillStyle = '#ffffff';
    g.fillText('×2', 128, 51);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  }

  const ozelAfisMat = new THREE.MeshBasicMaterial({
    map: ozelAfisDoku(),
    transparent: true,
    side: THREE.DoubleSide,
  });
  const ozelAfisGeo = new THREE.PlaneGeometry(0.84, 0.30);

  function ozelSusOlustur(kareId) {
    const k = kare(kareId);
    const p = yapiNokta(kareId);
    const grup = new THREE.Group();
    grup.name = `ozel_sus_${kareId}`;
    grup.position.set(p.x, 0.025, p.z);
    grup.rotation.y = k.r * (PI / 2);

    // Arsa kenarlarinda iki dik bayrak diregi (ev dikilse de arkasinda/ustunde super gorunur!)
    const direkX = 0.48;
    const direkZ = -0.32;
    for (const s of [-1, 1]) {
      const direk = new THREE.Mesh(direkGeo, direkMat);
      direk.position.set(s * direkX, 0.48, direkZ);
      direk.castShadow = true;
      grup.add(direk);

      const topuz = new THREE.Mesh(topuzGeo, topuzMat);
      topuz.position.set(s * direkX, 0.98, direkZ);
      grup.add(topuz);
    }

    // Iki direk arasinda asili ×2 bayram afisi (y = 0.80, hafif kavisli salinim)
    const afis = new THREE.Mesh(ozelAfisGeo, ozelAfisMat);
    afis.position.set(0, 0.80, direkZ);
    afis.renderOrder = 7;
    grup.add(afis);

    // Iki direk arasinda renkli ucgen bayrakciklar (bunting)
    const flamalar = [];
    for (let i = 0; i < 5; i++) {
      const u = (i + 0.5) / 5;
      const fx = -direkX + 0.10 + u * (direkX * 2 - 0.20);
      const sarkma = Math.sin(u * PI) * 0.07;
      const fl = new THREE.Mesh(flamaGeo, flamaMatlar[i % flamaMatlar.length]);
      fl.position.set(fx, 0.58 - sarkma, direkZ + 0.02);
      grup.add(fl);
      flamalar.push(fl);
    }

    ozelSusGrup.add(grup);
    return { grup, afis, flamalar, faz: kareId * 0.7 };
  }

  function ozelBolgeAyarla(idler = []) {
    const liste = Array.isArray(idler)
      ? idler.map(Number).filter((id) => Number.isInteger(id) && YAPI_TURLERI.has(KARELER[id]?.tur))
      : [];
    const imza = liste.slice().sort((a, b) => a - b).join(',');
    if (imza === ozelImza) return;
    ozelImza = imza;

    for (const rec of ozelSusHarita.values()) {
      rec.grup.removeFromParent();
    }
    ozelSusHarita.clear();
    for (const id of liste) {
      ozelSusHarita.set(id, ozelSusOlustur(id));
    }
  }

  function seritNormalAyarla(serit) {
    const renk = OY[serit.userData.sahip]?.c ?? '#ffffff';
    serit.material.color.set(renk);
    serit.material.emissive.set(renk);
    serit.material.emissiveIntensity = 0.22;
  }

  function seritTekelAyarla(serit, dalga) {
    const sahipRenk = OY[serit.userData.sahip]?.c ?? '#ffffff';
    const karisim = 0.55 + 0.35 * dalga;
    serit.material.color.set(sahipRenk);
    geciciRenk.set(sahipRenk).lerp(TEKEL_ALTIN, karisim);
    serit.material.emissive.copy(geciciRenk);
    serit.material.emissiveIntensity = 0.45 + 0.30 * dalga;
  }

  function seritKesintiAyarla(serit, dalga) {
    const taban = OY[serit.userData.sahip]?.c ?? '#ffffff';
    geciciRenk.set(taban).lerp(KESINTI_RENK, 0.55 + 0.35 * dalga);
    serit.material.color.copy(geciciRenk);
    serit.material.emissive.copy(KESINTI_RENK);
    serit.material.emissiveIntensity = 0.30 + 0.38 * dalga;
  }

  function seritDurumUygula(id, serit, dalga) {
    if (kesintiKareler.has(id)) {
      seritKesintiAyarla(serit, dalga);
    } else if (tekelKareler.has(id)) {
      seritTekelAyarla(serit, dalga);
    } else {
      seritNormalAyarla(serit);
    }
  }

  function seritOlustur(id, sahip) {
    const renk = OY[sahip]?.c ?? '#ffffff';
    const mat = new THREE.MeshStandardMaterial({
      color: renk,
      emissive: renk,
      emissiveIntensity: 0.22,
      roughness: 0.45,
      metalness: 0.15,
    });
    const serit = new THREE.Mesh(SERIT_GEO, mat);
    serit.name = `sahip_serit_${id}`;
    serit.userData = { kareId: id, sahip };
    const [sx, sz] = yerel(id, 0, 1.04);
    serit.position.set(sx, 0.030, sz);
    serit.rotation.y = kare(id).r * (PI / 2);
    serit.castShadow = false;
    serit.receiveShadow = true;
    const dalga = 0.5 + 0.5 * Math.sin(tekelZaman * 2.6);
    seritDurumUygula(id, serit, dalga);
    masa.add(serit);
    seritler.set(id, serit);
    return serit;
  }

  function tekelGuncelle(tekelKareSet) {
    tekelKareler.clear();
    if (tekelKareSet && typeof tekelKareSet[Symbol.iterator] === 'function') {
      for (const rawId of tekelKareSet) {
        const id = Number(rawId);
        if (Number.isInteger(id)) tekelKareler.add(id);
      }
    }
    const dalga = 0.5 + 0.5 * Math.sin(tekelZaman * 2.6);
    for (const [id, serit] of seritler) {
      seritDurumUygula(id, serit, dalga);
    }
  }

  function durumIsaretGuncelle(kesintiSet) {
    kesintiKareler.clear();
    if (kesintiSet && typeof kesintiSet[Symbol.iterator] === 'function') {
      for (const rawId of kesintiSet) {
        const id = Number(rawId);
        if (Number.isInteger(id)) kesintiKareler.add(id);
      }
    }
    const dalga = 0.5 + 0.5 * Math.sin(tekelZaman * 2.6);
    for (const [id, serit] of seritler) {
      seritDurumUygula(id, serit, dalga);
    }
  }

  // Cay Festivali (×2..×5) 3D susleme (ozel_sus.glb -> festival_sus) + fiyat bandi cerceve susu
  const festivalGrup = new THREE.Group();
  festivalGrup.name = 'cay_festivali_isaret';
  festivalGrup.visible = false;

  const festSusKok = new THREE.Group();
  festSusKok.name = 'cay_festivali_sus_kok';
  festivalGrup.add(festSusKok);

  // GLB yuklenene kadar temiz yedek halka
  const festHalkaMat = new THREE.MeshStandardMaterial({
    color: '#e6b84c',
    emissive: '#c84b31',
    emissiveIntensity: 0.45,
    roughness: 0.35,
    metalness: 0.65,
  });
  const festHalka = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.028, 10, 32),
    festHalkaMat,
  );
  festHalka.rotation.x = PI / 2;
  festHalka.position.y = 0.04;
  festSusKok.add(festHalka);

  let festModel = null;
  const festSalinanlar = [];

  new GLTFLoader().loadAsync('/models/ozel_sus.glb').then((gltf) => {
    const sahne = gltf?.scene;
    if (!sahne) return;
    let sablon = sahne.getObjectByName('festival_sus');
    if (!sablon) {
      sahne.traverse((c) => {
        if (!sablon && c.name && c.name.split('.')[0] === 'festival_sus') sablon = c;
      });
    }
    sablon = sablon || sahne;
    if (!sablon) return;

    const klon = sablon.clone(true);
    klon.position.set(0, 0, 0);
    klon.rotation.set(0, 0, 0);
    klon.visible = true;

    // Model Blender 10x birimindeyse TEMEL_OLCEK (0.1) uygula, tahta birimindeyse 1.0 koru
    const kutu = new THREE.Box3().setFromObject(klon);
    const boyut = new THREE.Vector3();
    kutu.getSize(boyut);
    if (Math.max(boyut.x, boyut.z) > 3.0) {
      klon.scale.multiplyScalar(TEMEL_OLCEK);
    }

    klon.traverse((c) => {
      c.visible = true;
      const ad = (c.name || '').toLowerCase();
      if (ad.includes('flama') || ad.includes('bayrak') || ad.includes('flag') || ad.includes('bunting')) {
        festSalinanlar.push({
          obj: c,
          bazZ: c.rotation.z,
          bazX: c.rotation.x,
          faz: festSalinanlar.length * 0.9,
        });
      }
      if (!c.isMesh) return;
      const parlayan =
        ad.includes('fener') ||
        ad.includes('ampul') ||
        ad.includes('isik') ||
        ad.includes('lantern') ||
        ad.includes('sicak');
      c.castShadow = !parlayan;
      c.receiveShadow = true;
    });

    festSusKok.remove(festHalka);
    festSusKok.add(klon);
    festModel = klon;
  }).catch(() => {});

  // Fiyat bandinin etrafini saran duz 2D festival cercevesi (ortadaki fiyat yazisi %100 acik, 3D engel yok)
  function festivalCerceveDoku() {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 384;
    c.height = 152;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.clearRect(0, 0, c.width, c.height);

    // Dis kiremit-kirmizi suslu cerceve
    ctx.strokeStyle = 'rgba(182, 54, 38, 0.92)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(10, 10, 364, 132, 16);
    ctx.stroke();

    // Ic ince sicak altin/pirinc cift cizgi
    ctx.strokeStyle = 'rgba(226, 178, 86, 0.92)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(19, 19, 346, 114, 10);
    ctx.stroke();

    // 4 kosede kucuk altin-kiremit sus noktalari (ortadaki fiyata hic dokunmaz)
    for (const [cx, cy] of [[24, 24], [360, 24], [24, 128], [360, 128]]) {
      ctx.fillStyle = '#d9a441';
      ctx.beginPath();
      ctx.arc(cx, cy, 7.5, 0, PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff2cc';
      ctx.beginPath();
      ctx.arc(cx, cy, 3.2, 0, PI * 2);
      ctx.fill();
    }

    // Ust ve alt dis kenar boyunca minik flama/isik noktalari
    for (let i = 0; i < 7; i++) {
      const px = 60 + i * 44;
      const renk = i % 2 === 0 ? '#e8b648' : '#c93828';
      for (const py of [10, 142]) {
        ctx.fillStyle = renk;
        ctx.beginPath();
        ctx.arc(px, py, 4.2, 0, PI * 2);
        ctx.fill();
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  }

  const festFiyatMat = new THREE.MeshBasicMaterial({
    map: festivalCerceveDoku(),
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const festFiyatSus = new THREE.Mesh(
    new THREE.PlaneGeometry(1.12, 0.44),
    festFiyatMat,
  );
  festFiyatSus.name = 'cay_festivali_fiyat_cerceve';
  festFiyatSus.rotation.order = 'YXZ';
  festFiyatSus.rotation.x = -PI / 2;
  festFiyatSus.castShadow = false;
  festFiyatSus.receiveShadow = false;
  festFiyatSus.renderOrder = 6;
  festFiyatSus.visible = false;

  masa.add(festFiyatSus);
  masa.add(festivalGrup);

  let festivalKare = -1;
  let festivalCarpan = 2;
  let festivalZaman = 0;
  const FEST_POP_SURE = 0.42;
  let festPopT = FEST_POP_SURE;

  function festivalAyarla(kareIdx, carpan = 2) {
    const id = Number(kareIdx);
    if (!Number.isInteger(id) || id < 0 || id >= KARELER.length || !YAPI_TURLERI.has(KARELER[id]?.tur)) {
      festivalKare = -1;
      festivalGrup.visible = false;
      festFiyatSus.visible = false;
      festPopT = FEST_POP_SURE;
      return false;
    }

    const c = Math.max(2, Math.min(5, Number(carpan) | 0 || 2));
    // P1-23: Ayni kare icin durum yenilemesinde mevcut festival animasyonunu sifirlama
    if (festivalKare === id && festivalGrup.visible) {
      festivalCarpan = c;
      return true;
    }

    festivalKare = id;
    festivalCarpan = c;

    const k = kare(id);
    const p = yapiNokta(id);
    festivalGrup.position.set(p.x, p.y, p.z);
    festivalGrup.rotation.y = k.r * (PI / 2);

    // Neseli acilis animasyonu (ev susu + duz 2D fiyat cercevesi: 0.01 -> 1.08 -> 1.0)
    festPopT = 0;
    festSusKok.scale.setScalar(0.01);
    festSusKok.rotation.set(0, 0, 0);
    festivalGrup.visible = true;

    if (k?.kose) {
      festFiyatSus.visible = false;
    } else {
      const [fx, fz] = yerel(id, 0, 0.78);
      festFiyatSus.position.set(fx, 0.034, fz);
      festFiyatSus.rotation.set(-PI / 2, k.r * (PI / 2), 0);
      festFiyatSus.scale.set(0.01, 0.01, 1);
      festFiyatSus.visible = true;
    }
    return true;
  }

  function sil(kareId) {
    const id = Number(kareId);
    if (animler.has(id)) {
      animler.get(id).bitir();
      animler.delete(id);
    }
    const eski = gruplar.get(id);
    if (eski) {
      eski.removeFromParent();
      eski.clear();
      gruplar.delete(id);
    }
    const eskiSerit = seritler.get(id);
    if (eskiSerit) {
      eskiSerit.removeFromParent();
      eskiSerit.material?.dispose?.();
      seritler.delete(id);
    }
    const vardi = Object.hasOwn(durum, id);
    delete durum[id];
    return vardi || Boolean(eski) || Boolean(eskiSerit);
  }

  function yik(kareId) {
    const id = Number(kareId);
    if (animler.has(id)) {
      animler.get(id).bitir();
      animler.delete(id);
    }
    const eskiSerit = seritler.get(id);
    if (eskiSerit) {
      eskiSerit.removeFromParent();
      eskiSerit.material?.dispose?.();
      seritler.delete(id);
    }
    const eskiDurum = durum[id];
    delete durum[id];
    const eskiGrup = gruplar.get(id);
    if (!eskiGrup) return Boolean(eskiDurum || eskiSerit);
    gruplar.delete(id);

    const lv = eskiDurum?.seviye ?? 0;
    const sahip = eskiDurum?.sahip ?? 0;
    const efekt = yikimBaslat({
      grup: eskiGrup,
      masa,
      pozisyon: eskiGrup.position,
      rotY: eskiGrup.rotation.y,
      boy: MODEL_BOY[lv] ?? 5.5,
      catiRenk: OY[sahip]?.c ?? '#d9534f',
    });
    yikimlar.add(efekt);
    return true;
  }

  function hepsiSil() {
    for (const efekt of animler.values()) efekt.bitir();
    animler.clear();
    for (const y of yikimlar) y.bitir();
    yikimlar.clear();
    for (const id of new Set([...gruplar.keys(), ...seritler.keys()])) sil(id);
    for (const id of Object.keys(durum)) delete durum[id];
    tekelKareler.clear();
    kesintiKareler.clear();
    festivalAyarla(-1);
  }

  const vurgular = new Map();
  function kiraVurgu(kareId, buyuk = false) {
    const id = Number(kareId);
    const grup = gruplar.get(id);
    if (!grup) return;
    const eski = vurgular.get(id);
    vurgular.set(id, {
      grup,
      bazY: eski ? eski.bazY : grup.position.y,
      bazOlcek: eski ? eski.bazOlcek : grup.scale.clone(),
      t: 0,
      sure: buyuk ? 0.56 : 0.44,
      guc: buyuk ? 1.0 : 0.72,
    });
  }

  let odeme = null;
  function ode(id, tutar, ses, say, teslim) {
    odeme?.cancel();
    odeme = masayaOde(masa, id, tutar, ses, say, teslim);
    return { cancel() { odeme?.cancel(); odeme = null; } };
  }

  function kiraOde(kareId, basNokta, bitNokta, tutar, ses, sayOdeyen, damgaCb, kesCb, teslim) {
    odeme?.cancel();
    odeme = masadaKiraOde(masa, kareId, basNokta, bitNokta, tutar, ses, sayOdeyen, damgaCb, kesCb, teslim);
    return { cancel() { odeme?.cancel(); odeme = null; } };
  }

  function sifirla() {
    odeme?.cancel();
    odeme = null;
    hepsiSil();
  }

  function kur(kareId, sahip, seviye, anim = false, yukselme = false) {
    const id = Number(kareId);
    const tur = KARELER[id]?.tur;
    if (!Number.isInteger(id) || !YAPI_TURLERI.has(tur)) return null;

    const s = Math.max(0, Math.min(OY.length - 1, Number(sahip) | 0));
    const maxLv = tur === 'gezi' ? 0 : 4;
    const lv = Math.max(0, Math.min(maxLv, Number(seviye) | 0));

    sil(id);

    const sablon = sablonlar[lv];
    if (!sablon) {
      console.warn(`[tahtaBina] "${MODEL_AD[lv]}" modeli tahta_bina.glb icinde bulunamadi.`);
      return null;
    }

    // Paylasilan geometrileri ve malzemeleri bozmadan nesne hiyerarsisini klonla
    const ic = sablon.clone(true);
    ic.position.set(0, 0, 0);
    ic.visible = true;
    ic.traverse((c) => {
      c.visible = true;
      if (!c.isMesh) return;
      c.userData._matKaynak = Array.isArray(c.material)
        ? c.material.map((m) => (m?.name || '').split('.')[0].replace(/^z:/, ''))
        : (c.material?.name || '').split('.')[0].replace(/^z:/, '');
      const yeniMat = Array.isArray(c.material)
        ? c.material.map((m) => matSec(m, s, false))
        : matSec(c.material, s, false);
      c.material = yeniMat;
      const sadeceSicak = Array.isArray(yeniMat)
        ? yeniMat.every((m) => m === sicakMat)
        : yeniMat === sicakMat;
      c.castShadow = !sadeceSicak;
      c.receiveShadow = true;
    });

    const grup = new THREE.Group();
    grup.add(ic);
    const bazNokta = yapiNokta(id);
    grup.position.copy(bazNokta);
    grup.rotation.y = kare(id).r * (PI / 2);
    grup.scale.setScalar(TEMEL_OLCEK);

    masa.add(grup);
    grup.name = 'bina_' + id;
    grup.userData = { kareId: id, sahip: s, seviye: lv, bazY: bazNokta.y, _soluk: false };
    gruplar.set(id, grup);
    seritOlustur(id, s);
    durum[id] = { sahip: s, seviye: lv };
    if (secimHedefSet) binaOpaklikUygula(id, grup);

    if (anim) {
      const efekt = insaBaslat({
        grup,
        pencere: sicakMat,
        masa,
        pozisyon: grup.position,
        rotY: grup.rotation.y,
        boy: MODEL_BOY[lv],
        catiRenk: OY[s].c,
        yukselme,
      });
      animler.set(id, efekt);
    }

    return durum[id];
  }

  function yukselt(kareId, aktifOyuncu = 0) {
    const id = Number(kareId);
    const tur = KARELER[id]?.tur;
    if (!Number.isInteger(id) || !YAPI_TURLERI.has(tur)) return null;

    const mevcut = durum[id];
    if (!mevcut) return kur(id, aktifOyuncu, 0, true, false);
    const maxLv = tur === 'gezi' ? 0 : 4;
    if (mevcut.seviye < maxLv) return kur(id, mevcut.sahip, mevcut.seviye + 1, true, true);
    sil(id);
    return null;
  }

  function sayim(oyuncuNo) {
    let n = 0;
    for (const d of Object.values(durum)) {
      if (d.sahip === oyuncuNo) n++;
    }
    return n;
  }

  function ornekDagit() {
    hepsiSil();
    for (const [id, sahip, seviye] of ORNEK_DAGILIM) {
      kur(id, sahip, seviye, false);
    }
  }

  function guncelle(dt) {
    const d = Math.max(0, Number.isFinite(dt) ? dt : 0);
    let aktif = false;
    if (odeme) {
      aktif = true;
      if (!odeme.guncelle(d)) odeme = null;
    }


    if (animler.size > 0) {
      aktif = true;
      for (const [id, efekt] of animler) {
        if (!efekt.guncelle(d)) {
          animler.delete(id);
        }
      }
    }

    if (yikimlar.size > 0) {
      aktif = true;
      for (const efekt of yikimlar) {
        if (!efekt.guncelle(d)) {
          yikimlar.delete(efekt);
        }
      }
    }

    if (ozelSusHarita.size > 0) {
      ozelZaman += d;
      for (const [id, rec] of ozelSusHarita) {
        const kaldir = secimHedefSet?.has(id)
          ? (0.145 + Math.sin(secimSpotZaman * 3.2 + id * 0.45) * 0.018) * secimSpotGuc
          : 0;
        rec.grup.position.y = 0.025 + kaldir;
        rec.afis.rotation.x = Math.sin(ozelZaman * 2.6 + rec.faz) * 0.08;
        rec.afis.position.y = 0.80 + Math.sin(ozelZaman * 2.2 + rec.faz) * 0.015;
        for (let i = 0; i < rec.flamalar.length; i++) {
          rec.flamalar[i].rotation.x = Math.sin(ozelZaman * 3.8 + rec.faz + i * 0.7) * 0.14;
        }
      }
    }

    // Secim spotunda secilebilir binalari kareleriyle birlikte yukari kaldir (yumusak salinimla)
    const hedefGuc = secimHedefSet ? 1 : 0;
    if (secimSpotGuc > 0.001 || hedefGuc > 0) {
      secimSpotZaman += d;
      secimSpotGuc += (hedefGuc - secimSpotGuc) * (1 - Math.exp(-d * 11.5));
      if (hedefGuc === 0 && secimSpotGuc < 0.004) secimSpotGuc = 0;

      for (const [id, grup] of gruplar) {
        if (vurgular.has(id)) continue;
        const bazY = grup.userData.bazY ?? 0.03;
        const secilebilir = Boolean(secimHedefSet?.has(id));
        const ekY = secilebilir
          ? (0.145 + Math.sin(secimSpotZaman * 3.2 + id * 0.45) * 0.018) * secimSpotGuc
          : 0;
        const hedefY = bazY + ekY;
        grup.position.y += (hedefY - grup.position.y) * Math.min(1, d * 14);
        if (secimSpotGuc === 0) grup.position.y = bazY;

        const serit = seritler.get(id);
        if (serit) {
          serit.position.y = 0.030 + (grup.position.y - bazY);
        }
      }
    }

    if (vurgular.size > 0) {
      aktif = true;
      for (const [id, v] of vurgular) {
        v.t += d;
        const p = Math.min(1, v.t / v.sure);
        const s = v.guc;
        // Squash-stretch + hafif zıplama: önce sıkışır, sonra yükselip büyür, sonra yumuşakça oturur
        let sx = 1;
        let sy = 1;
        let dy = 0;
        if (p < 0.18) {
          const u = p / 0.18;
          sx = 1 + 0.13 * s * u;
          sy = 1 - 0.14 * s * u;
        } else if (p < 0.62) {
          const u = (p - 0.18) / 0.44;
          const yay = Math.sin(u * Math.PI);
          sx = 1 + 0.13 * s * (1 - u) - 0.06 * s * yay;
          sy = 1 - 0.14 * s * (1 - u) + 0.18 * s * yay;
          dy = 0.28 * s * yay;
        } else {
          const u = (p - 0.62) / 0.38;
          const sal = Math.sin(u * Math.PI) * (1 - u);
          sx = 1 + 0.08 * s * sal;
          sy = 1 - 0.09 * s * sal;
        }
        v.grup.scale.set(v.bazOlcek.x * sx, v.bazOlcek.y * sy, v.bazOlcek.z * sx);
        v.grup.position.y = v.bazY + dy;
        if (p >= 1) {
          v.grup.scale.copy(v.bazOlcek);
          v.grup.position.y = v.bazY;
          vurgular.delete(id);
        }
      }
    }

    if (festivalGrup.visible) {
      festivalZaman += d;

      let popOlcek = 1.0;
      if (festPopT < FEST_POP_SURE) {
        // Yalnizca festival ilk acilirken golge yenilemesi tetiklenir
        aktif = true;
        festPopT = Math.min(FEST_POP_SURE, festPopT + d);
        const p = festPopT / FEST_POP_SURE;
        if (p < 0.68) {
          const u = p / 0.68;
          const e = 1 - (1 - u) * (1 - u) * (1 - u);
          popOlcek = 0.01 + 1.07 * e;
        } else {
          const u = (p - 0.68) / 0.32;
          const e = u * u * (3 - 2 * u);
          popOlcek = 1.08 - 0.08 * e;
        }
      }

      festSusKok.scale.setScalar(popOlcek);
      if (festFiyatSus.visible) {
        festFiyatSus.scale.set(popOlcek, popOlcek, 1);
        festFiyatMat.opacity = 0.86 + 0.12 * Math.sin(festivalZaman * 3.0);
      }

      if (festModel) {
        festSusKok.rotation.z = Math.sin(festivalZaman * 2.1) * 0.018;
        festSusKok.rotation.x = Math.cos(festivalZaman * 1.65) * 0.012;
        for (let i = 0; i < festSalinanlar.length; i++) {
          const s = festSalinanlar[i];
          s.obj.rotation.z = s.bazZ + Math.sin(festivalZaman * 3.1 + s.faz) * 0.065;
          s.obj.rotation.x = s.bazX + Math.cos(festivalZaman * 2.4 + s.faz) * 0.035;
        }
      } else {
        const nabiz = 1.0 + Math.sin(festivalZaman * 3.2) * 0.045;
        festHalka.scale.set(nabiz, nabiz, 1);
        festHalkaMat.emissiveIntensity = 0.35 + 0.22 * (0.5 + 0.5 * Math.sin(festivalZaman * 3.2));
      }
    }

    // P1-24: Tekel ve kesinti yalnizca emisyon rengi degistirir; golge haritasini (aktif) tetiklemez
    if (tekelKareler.size > 0 || kesintiKareler.size > 0) {
      let nabizAktif = false;
      const yeniZaman = tekelZaman + d;
      const dalga = 0.5 + 0.5 * Math.sin(yeniZaman * 2.6);
      const kesintiDalga = 0.5 + 0.5 * Math.sin(yeniZaman * 4.2);
      for (const id of kesintiKareler) {
        const serit = seritler.get(id);
        if (!serit) continue;
        nabizAktif = true;
        seritKesintiAyarla(serit, kesintiDalga);
      }
      for (const id of tekelKareler) {
        if (kesintiKareler.has(id)) continue;
        const serit = seritler.get(id);
        if (!serit) continue;
        nabizAktif = true;
        seritTekelAyarla(serit, dalga);
      }
      if (nabizAktif) {
        tekelZaman = yeniZaman;
      }
    }

    return aktif;
  }

  const al = (kareId) => durum[Number(kareId)] ?? null;

  return {
    durum,
    ode,
    kiraOde,
    kiraVurgu,
    kur,
    sil,
    yik,
    kaldir: sil,
    sifirla,
    festivalAyarla,
    ozelBolgeAyarla,
    secimHedefAyarla,
    tekelGuncelle,
    durumIsaretGuncelle,
    yukselt,
    sayim,
    ornekDagit,
    guncelle,
    al,
    hepsiSil,
  };
}

