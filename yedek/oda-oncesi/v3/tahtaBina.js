import { masayaOde } from './masaOdeme.js';
import * as THREE from 'three';
import { KARELER, kare, yerel, yapiNokta } from './tahtaVeri.js';
import { insaBaslat } from './insaEfekt.js';

export const SEVIYE_AD = ['Arsa', '1 Ev', '2 Ev', 'Konak', 'Otel'];

const MODEL_AD = ['tb_arsa', 'tb_ev1', 'tb_ev2', 'tb_konak', 'tb_otel'];
const MODEL_BOY = [5.35, 5.45, 5.6, 8.7, 12.75];
const TEMEL_OLCEK = 0.1;
const PI = Math.PI;

const YAPI_TURLERI = new Set(['mulk', 'gezi']);
const SERIT_GEO = new THREE.BoxGeometry(1.16, 0.026, 0.095);
const TEKEL_ALTIN = new THREE.Color('#e6b65c');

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

function festivalRozetDoku(carpan) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  const cx = 128;
  const cy = 128;

  // Dis yumusak sicak hale
  const halo = ctx.createRadialGradient(cx, cy, 62, cx, cy, 124);
  halo.addColorStop(0, 'rgba(244, 198, 98, 0.50)');
  halo.addColorStop(0.6, 'rgba(196, 62, 52, 0.18)');
  halo.addColorStop(1, 'rgba(196, 62, 52, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, 124, 0, PI * 2);
  ctx.fill();

  // Eskitilmis pirinc dis cerceve
  const brass = ctx.createLinearGradient(36, 36, 220, 220);
  brass.addColorStop(0, '#f4d98c');
  brass.addColorStop(0.45, '#c99838');
  brass.addColorStop(0.75, '#8f6520');
  brass.addColorStop(1, '#e6c26c');
  ctx.fillStyle = brass;
  ctx.beginPath();
  ctx.arc(cx, cy, 94, 0, PI * 2);
  ctx.fill();

  // Koyu kirmizi / bordo madalyon ici
  const crimson = ctx.createRadialGradient(cx - 18, cy - 22, 12, cx, cy, 82);
  crimson.addColorStop(0, '#cf3e38');
  crimson.addColorStop(0.65, '#8c1d1c');
  crimson.addColorStop(1, '#571012');
  ctx.fillStyle = crimson;
  ctx.beginPath();
  ctx.arc(cx, cy, 80, 0, PI * 2);
  ctx.fill();

  // Ince ic pirinc halka
  ctx.strokeStyle = 'rgba(244, 217, 140, 0.78)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 71, 0, PI * 2);
  ctx.fillStyle = 'transparent';
  ctx.stroke();

  // Carpan yazisi (×2 / ×3)
  ctx.font = '800 84px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(35, 8, 8, 0.65)';
  ctx.fillText(`×${carpan}`, cx + 3, cy + 7);
  ctx.fillStyle = '#fff2c9';
  ctx.fillText(`×${carpan}`, cx, cy + 4);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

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

  const matSec = (mat, sahip) => {
    const ad = (mat?.name || '').split('.')[0].replace(/^z:/, '');
    if (ad === 'cati') return catiMat[sahip];
    if (ad === 'sicak') return sicakMat;
    return detayMat;
  };

  const durum = {};
  const gruplar = new Map();
  const seritler = new Map();
  const animler = new Map();
  const tekelKareler = new Set();
  const geciciRenk = new THREE.Color();
  let tekelZaman = 0;

  function seritNormalAyarla(serit) {
    const renk = OY[serit.userData.sahip]?.c ?? '#ffffff';
    serit.material.color.set(renk);
    serit.material.emissive.set(renk);
    serit.material.emissiveIntensity = 0.22;
  }

  function seritTekelAyarla(serit, dalga) {
    const sahipRenk = OY[serit.userData.sahip]?.c ?? '#ffffff';
    const karisim = 0.55 + 0.35 * dalga;
    geciciRenk.set(sahipRenk).lerp(TEKEL_ALTIN, karisim);
    serit.material.emissive.copy(geciciRenk);
    serit.material.emissiveIntensity = 0.45 + 0.30 * dalga;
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
    if (tekelKareler.has(id)) {
      const dalga = 0.5 + 0.5 * Math.sin(tekelZaman * 2.6);
      seritTekelAyarla(serit, dalga);
    }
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
      if (tekelKareler.has(id)) {
        seritTekelAyarla(serit, dalga);
      } else {
        seritNormalAyarla(serit);
      }
    }
  }

  // Cay Festivali (×2 / ×3) yuzen madalyon + sicak pirinc halka isaretcisi
  const festivalGrup = new THREE.Group();
  festivalGrup.name = 'cay_festivali_isaret';
  festivalGrup.visible = false;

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
  festivalGrup.add(festHalka);

  const festRozetMat = new THREE.SpriteMaterial({
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const festRozet = new THREE.Sprite(festRozetMat);
  festRozet.scale.set(0.56, 0.56, 1);
  festivalGrup.add(festRozet);

  masa.add(festivalGrup);

  const festDokular = new Map();
  let festivalKare = -1;
  let festivalCarpan = 2;
  let festivalTabanY = 0.62;
  let festivalZaman = 0;

  function festivalYukseklikGuncelle() {
    if (festivalKare < 0) return;
    const mevcut = durum[festivalKare];
    const binaBoy = mevcut ? MODEL_BOY[mevcut.seviye] * TEMEL_OLCEK : 0.24;
    festivalTabanY = binaBoy + 0.42;
    festRozet.position.y = festivalTabanY;
  }

  function festivalAyarla(kareIdx, carpan = 2) {
    const id = Number(kareIdx);
    if (!Number.isInteger(id) || id < 0 || id >= KARELER.length || !YAPI_TURLERI.has(KARELER[id]?.tur)) {
      festivalKare = -1;
      festivalGrup.visible = false;
      return false;
    }

    const c = Math.max(2, Math.min(3, Number(carpan) | 0 || 2));
    festivalKare = id;
    festivalCarpan = c;

    if (!festDokular.has(c) && typeof document !== 'undefined') {
      festDokular.set(c, festivalRozetDoku(c));
    }
    const doku = festDokular.get(c);
    if (doku && festRozetMat.map !== doku) {
      festRozetMat.map = doku;
      festRozetMat.needsUpdate = true;
    }

    const p = yapiNokta(id);
    festivalGrup.position.set(p.x, p.y, p.z);
    festivalYukseklikGuncelle();
    festivalGrup.visible = true;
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
    if (id === festivalKare) festivalYukseklikGuncelle();
    return vardi || Boolean(eski) || Boolean(eskiSerit);
  }

  function hepsiSil() {
    for (const efekt of animler.values()) efekt.bitir();
    animler.clear();
    for (const id of new Set([...gruplar.keys(), ...seritler.keys()])) sil(id);
    for (const id of Object.keys(durum)) delete durum[id];
    tekelKareler.clear();
    festivalAyarla(-1);
  }

  let odeme = null;
  function ode(id, tutar, ses, say, teslim) {
    odeme?.cancel();
    odeme = masayaOde(masa, id, tutar, ses, say, teslim);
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
      const yeniMat = Array.isArray(c.material)
        ? c.material.map((m) => matSec(m, s))
        : matSec(c.material, s);
      c.material = yeniMat;
      const sadeceSicak = Array.isArray(yeniMat)
        ? yeniMat.every((m) => m === sicakMat)
        : yeniMat === sicakMat;
      c.castShadow = !sadeceSicak;
      c.receiveShadow = true;
    });

    const grup = new THREE.Group();
    grup.add(ic);
    grup.position.copy(yapiNokta(id));
    grup.rotation.y = kare(id).r * (PI / 2);
    grup.scale.setScalar(TEMEL_OLCEK);

    masa.add(grup);
    grup.name = 'bina_' + id;
    grup.userData = { kareId: id, sahip: s, seviye: lv };
    gruplar.set(id, grup);
    seritOlustur(id, s);
    durum[id] = { sahip: s, seviye: lv };
    if (id === festivalKare) festivalYukseklikGuncelle();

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

    if (festivalGrup.visible) {
      aktif = true;
      festivalZaman += d;
      festRozet.position.y = festivalTabanY + Math.sin(festivalZaman * 2.8) * 0.055;
      const nabiz = 1.0 + Math.sin(festivalZaman * 3.2) * 0.045;
      festHalka.scale.set(nabiz, nabiz, 1);
      festHalkaMat.emissiveIntensity = 0.35 + 0.22 * (0.5 + 0.5 * Math.sin(festivalZaman * 3.2));
    }

    if (tekelKareler.size > 0) {
      let tekelAktif = false;
      const yeniZaman = tekelZaman + d;
      const dalga = 0.5 + 0.5 * Math.sin(yeniZaman * 2.6);
      for (const id of tekelKareler) {
        const serit = seritler.get(id);
        if (!serit) continue;
        tekelAktif = true;
        seritTekelAyarla(serit, dalga);
      }
      if (tekelAktif) {
        tekelZaman = yeniZaman;
        aktif = true;
      }
    }

    return aktif;
  }

  const al = (kareId) => durum[Number(kareId)] ?? null;

  return {
    durum,
    ode,
    kur,
    sil,
    kaldir: sil,
    sifirla,
    festivalAyarla,
    tekelGuncelle,
    yukselt,
    sayim,
    ornekDagit,
    guncelle,
    al,
    hepsiSil,
  };
}

