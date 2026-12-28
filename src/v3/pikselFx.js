import * as THREE from 'three';
import { createFrame, clearFrame, createFx, composite } from 'pixelfx';
import * as darbeFx from 'pixelfx/fx/impacts/ground-slam';
import * as inisFx from 'pixelfx/fx/impacts/heavy-landing';
import * as carpismaFx from 'pixelfx/fx/impacts/parry';
import * as kritikFx from 'pixelfx/fx/impacts/crit-hit';
import * as sekmeFx from 'pixelfx/fx/impacts/ricochet';
import * as yildirimFx from 'pixelfx/fx/lightning/thunderclap';
import * as pufFx from 'pixelfx/fx/spawn/poof';
import * as ciftFx from 'pixelfx/fx/explosions/implosion';

/**
 * Kurasyonlu Rize / Karadeniz 5 durakli piksel efekt paletleri (ucuz sari yok).
 */
export const PALETLER = Object.freeze({
  fildisi: Object.freeze(['#1f2c32', '#526870', '#9ab4bc', '#dce6e9', '#f7f3ea']),
  kor: Object.freeze(['#2b1214', '#7a2621', '#c74632', '#e8704a', '#f7ebe2']),
  sis: Object.freeze(['#18262e', '#3a5968', '#7ba4b5', '#bfd9e2', '#eef6f8']),
  bakir: Object.freeze(['#241612', '#6b3b28', '#b0643e', '#d99566', '#f5e8d8']),
});

const _cKoyu = new THREE.Color('#141c20');
const _cFildisi = new THREE.Color('#f7f3ea');
const _cBaz = new THREE.Color();
const _cTmp = new THREE.Color();
const _qInv = new THREE.Quaternion();

/**
 * Herhangi bir oyuncu #hex renginden sicak fildisine (#f7f3ea) uzanan
 * 5 durakli (koyudan aciga) hex palet uretir.
 */
export function oyuncuPaleti(hexRenk) {
  if (!hexRenk) return [...PALETLER.fildisi];
  try {
    _cBaz.set(hexRenk);
  } catch {
    return [...PALETLER.fildisi];
  }
  const s0 = '#' + _cTmp.copy(_cKoyu).lerp(_cBaz, 0.28).getHexString();
  const s1 = '#' + _cTmp.copy(_cKoyu).lerp(_cBaz, 0.68).getHexString();
  const s2 = '#' + _cBaz.getHexString();
  const s3 = '#' + _cTmp.copy(_cBaz).lerp(_cFildisi, 0.52).getHexString();
  return [s0, s1, s2, s3, '#f7f3ea'];
}

const EFEKTLER = Object.freeze({
  darbe: darbeFx,
  inis: inisFx,
  carpisma: carpismaFx,
  kritik: kritikFx,
  sekme: sekmeFx,
  yildirim: yildirimFx,
  puf: pufFx,
  cift: ciftFx,
});

// meta.actor iceren efektlerin (thunderclap, heavy-landing) zarlarin ustune
// dummy karakter silueti cizmesini engellemek icin bos aktor maskesi.
const BOS_AKTOR = Object.freeze({
  x: 0,
  y: 0,
  w: 0,
  h: 0,
  mask: Object.freeze({ w: 0, h: 0, data: new Uint8Array(0) }),
});

const W = 128;
const H = 128;
const HAVUZ_BOYUTU = 8;

function efektSecenekleri(ad, palet, yassi, ters, aci) {
  const yarimW = W * 0.5;
  const yarimH = H * 0.5;
  const zeminY = Math.round(H * 0.72);
  const merkezY = yassi ? yarimH : zeminY;

  let fxX = yarimW;
  let fxY = merkezY;

  const opts = {
    x: fxX,
    y: fxY,
    palette: palet,
    dust: palet,
    smoke: palet,
    light: 0.9,
    angle: aci,
    flip: ters,
    seed: Math.floor(Math.random() * 9999),
    actor: BOS_AKTOR,
  };

  switch (ad) {
    case 'darbe':
      opts.reach = 54;
      opts.stone = palet[1];
      break;
    case 'inis':
      opts.stone = palet[1];
      break;
    case 'carpisma':
      opts.height = yassi ? 0 : 18;
      opts.y = yassi ? yarimH : Math.round(H * 0.68);
      break;
    case 'kritik':
      opts.height = yassi ? 0 : 16;
      opts.y = yassi ? yarimH : Math.round(H * 0.68);
      break;
    case 'sekme':
      opts.x = Math.round(W * (ters ? 0.66 : 0.34));
      opts.y = yassi ? yarimH : Math.round(H * 0.68);
      opts.stone = palet[1];
      break;
    case 'yildirim':
      opts.reach = 54;
      opts.sparks = [...palet].reverse();
      break;
    case 'puf':
      opts.stars = palet.slice(-3);
      break;
    case 'cift':
      opts.x = yarimW;
      opts.y = yarimH;
      break;
    default:
      break;
  }

  return opts;
}

/**
 * Three.js 3D sahnesi icin sifir-GC, yeniden kullanilabilir pixelfx koprusu.
 */
export function pikselFxSistemi({ masa, camera }) {
  const duzlemGeo = new THREE.PlaneGeometry(1, 1);
  const havuz = [];

  for (let i = 0; i < HAVUZ_BOYUTU; i++) {
    const frame = createFrame(W, H);
    const rgba = new Uint8Array(W * H * 4);
    const tex = new THREE.DataTexture(rgba, W, H, THREE.RGBAFormat);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = true;

    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.Mesh(duzlemGeo, mat);
    mesh.renderOrder = 8;
    mesh.visible = false;
    if (masa) masa.add(mesh);

    havuz.push({
      frame,
      rgba,
      tex,
      mesh,
      fx: null,
      aktif: false,
      yassi: false,
      hiz: 1.0,
      donus: 0,
    });
  }

  let sonrakiIdx = 0;

  function slotSec() {
    for (let i = 0; i < HAVUZ_BOYUTU; i++) {
      if (!havuz[i].aktif) return havuz[i];
    }
    const slot = havuz[sonrakiIdx];
    sonrakiIdx = (sonrakiIdx + 1) % HAVUZ_BOYUTU;
    return slot;
  }

  function yonlendir(slot) {
    if (slot.yassi) {
      slot.mesh.rotation.set(-Math.PI * 0.5, 0, slot.donus);
    } else if (camera) {
      if (masa && (masa.quaternion.x || masa.quaternion.y || masa.quaternion.z)) {
        _qInv.copy(masa.quaternion).invert();
        slot.mesh.quaternion.copy(_qInv).multiply(camera.quaternion);
      } else {
        slot.mesh.quaternion.copy(camera.quaternion);
      }
    }
  }

  function cizSlot(slot) {
    clearFrame(slot.frame);
    slot.fx.draw(slot.frame);
    composite(slot.frame, slot.rgba, null, 0.95);
    slot.tex.needsUpdate = true;
  }

  function oyna(
    ad,
    {
      x = 0,
      y = 0.05,
      z = 0,
      boyut = 1.6,
      yassi = false,
      palet = PALETLER.fildisi,
      hiz = 1.0,
      donus = 0,
      aci = 0,
      ters = false,
    } = {}
  ) {
    const mod = EFEKTLER[ad];
    if (!mod) return false;

    const slot = slotSec();
    const secenek = efektSecenekleri(ad, palet, yassi, ters, aci);

    slot.fx = createFx(mod, secenek);
    slot.aktif = true;
    slot.yassi = yassi;
    slot.hiz = hiz;
    slot.donus = donus;

    slot.mesh.position.set(x, y, z);
    slot.mesh.scale.set(boyut, boyut, 1);
    yonlendir(slot);
    cizSlot(slot);
    slot.mesh.visible = true;
    return true;
  }

  function guncelle(dt) {
    const adim = Math.min(Math.max(dt || 0, 0), 0.05);
    let herhangiAktif = false;

    for (let i = 0; i < HAVUZ_BOYUTU; i++) {
      const slot = havuz[i];
      if (!slot.aktif || !slot.fx) continue;

      slot.fx.update(adim * slot.hiz);
      if (slot.fx.done()) {
        slot.aktif = false;
        slot.fx = null;
        slot.mesh.visible = false;
        continue;
      }

      cizSlot(slot);
      yonlendir(slot);
      herhangiAktif = true;
    }

    return herhangiAktif;
  }

  return {
    oyna,
    guncelle,
    efektler: Object.freeze(Object.keys(EFEKTLER)),
  };
}
