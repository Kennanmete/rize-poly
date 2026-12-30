import * as THREE from 'three';
import { KARELER } from './kareler.js';

// Business Tour 32-kare (4 kose + kenar basina 7 kare) tahta olculeri
export const T = 1.32, D = 2.22, S = (7 * T + 2 * D) / 2, C = S - D / 2, IC = S - D;

export { KARELER };

// 32 karelik cevre geometrisi (45 derece kamera (+1, +y, +1) ile uyumlu)
export function kare(i) {
  const idx = ((i % 32) + 32) % 32;
  const s = idx >> 3;
  const n = idx & 7;
  const a = 7 * T / 2 - T * (n - 0.5);

  if (!n) {
    return { x: [C, -C, -C, C][s], z: [C, C, -C, -C][s], r: 0, kose: true, kenar: s };
  }

  return [
    { x: a, z: C, r: 0, kose: false, kenar: 0 },
    { x: -C, z: a, r: 1, kose: false, kenar: 1 },
    { x: -a, z: -C, r: 0, kose: false, kenar: 2 },
    { x: C, z: -a, r: 1, kose: false, kenar: 3 },
  ][s];
}

// Kare icindeki yerel (lx, lz) ofsetini masa XZ koordinatina cevirir
export function yerel(i, lx, lz) {
  const k = kare(i);
  return k.r ? [k.x + lz, k.z - lx] : [k.x + lx, k.z + lz];
}

// i. karede 3B yapi (ev/otel/simge) yerlesim merkezi (masa yerel koordinatinda)
export function yapiNokta(i) {
  const k = kare(i);
  if (k.kose) {
    return new THREE.Vector3(k.x - 0.18, 0.026, k.z - 0.18);
  }
  const [x, z] = yerel(i, 0, -0.52);
  return new THREE.Vector3(x, 0.026, z);
}

const COKLU_OFSET = {
  2: [[-0.26, 0], [0.26, 0]],
  3: [[-0.28, -0.14], [0.28, -0.14], [0, 0.22]],
  4: [[-0.26, -0.18], [0.26, -0.18], [-0.26, 0.20], [0.26, 0.20]],
};

// Oyuncu o (0..3) icin i. kare uzerinde masa yerel koordinatinda durus noktasi
export function piyonNokta(i, o = 0, siraNo = 0, toplam = 1) {
  const k = kare(i);

  if (toplam <= 1) {
    if (k.kose) {
      return new THREE.Vector3(k.x + 0.12, 0.028, k.z + 0.12);
    }
    // Keep the pawn beside the facade and above the property name.
    const offset = KARELER[i]?.tur === 'mulk' ? (k.r ? .24 : -.24) : 0;
    const [x, z] = yerel(i, offset, .06);
    return new THREE.Vector3(x, 0.028, z);
  }

  const duzen = toplam === 2 ? COKLU_OFSET[2] : toplam === 3 ? COKLU_OFSET[3] : COKLU_OFSET[4];
  const idx = ((siraNo % duzen.length) + duzen.length) % duzen.length;
  const [ox, oz] = duzen[idx];

  if (k.kose) {
    return new THREE.Vector3(k.x + 0.12 + ox, 0.028, k.z + 0.12 + oz);
  }

  const [x, z] = yerel(i, ox, 0.06 + oz);
  return new THREE.Vector3(x, 0.028, z);
}
