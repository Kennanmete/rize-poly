import * as THREE from 'three';

// Business Tour 32-kare (4 kose + kenar basina 7 kare) tahta olculeri
export const T = 1.32, D = 2.22, S = (7 * T + 2 * D) / 2, C = S - D / 2, IC = S - D;

// 32 karelik Rize Turu duzeni (kisa, net isimler + arka 3B yapi arsasi renkleri)
export const KARELER = [
  { id: 0, ad: 'BAŞLANGIÇ', fiyat: '', renk: '#d48244', arsa: '#283d36', tur: 'kose', ikon: 'baslangic' },
  { id: 1, ad: 'DEREPAZARI', fiyat: '60 BİN', renk: '#2f968e', arsa: '#3d706c', tur: 'mulk', ikon: '' },
  { id: 2, ad: 'İYİDERE', fiyat: '60 BİN', renk: '#2f968e', arsa: '#3d706c', tur: 'mulk', ikon: '' },
  { id: 3, ad: 'KALKANDERE', fiyat: '80 BİN', renk: '#2f968e', arsa: '#3d706c', tur: 'mulk', ikon: '' },
  { id: 4, ad: 'RİZE LİMANI', fiyat: '100 BİN', renk: '#3d80b8', arsa: '#395a73', tur: 'gezi', ikon: 'liman' },
  { id: 5, ad: 'GÜNEYSU', fiyat: '100 BİN', renk: '#c98e30', arsa: '#7c653b', tur: 'mulk', ikon: '' },
  { id: 6, ad: 'ÇAYELİ', fiyat: '120 BİN', renk: '#c98e30', arsa: '#7c653b', tur: 'mulk', ikon: '' },
  { id: 7, ad: 'PAZAR', fiyat: '120 BİN', renk: '#c98e30', arsa: '#7c653b', tur: 'mulk', ikon: '' },

  { id: 8, ad: 'ORMANLIK ALAN', fiyat: '', renk: '#498c46', arsa: '#25452b', tur: 'kose', ikon: 'orman' },
  { id: 9, ad: 'ARDEŞEN', fiyat: '140 BİN', renk: '#b84c42', arsa: '#784440', tur: 'mulk', ikon: '' },
  { id: 10, ad: 'HEMŞİN', fiyat: '140 BİN', renk: '#b84c42', arsa: '#784440', tur: 'mulk', ikon: '' },
  { id: 11, ad: 'ÇAMLIHEMŞİN', fiyat: '160 BİN', renk: '#b84c42', arsa: '#784440', tur: 'mulk', ikon: '' },
  { id: 12, ad: 'ŞANS', fiyat: '', renk: '#886bb5', arsa: '#453e59', tur: 'sans', ikon: 'sans' },
  { id: 13, ad: 'FINDIKLI', fiyat: '180 BİN', renk: '#4e994a', arsa: '#426b40', tur: 'mulk', ikon: '' },
  { id: 14, ad: 'ZİL KALE', fiyat: '200 BİN', renk: '#3d80b8', arsa: '#395a73', tur: 'gezi', ikon: 'kale' },
  { id: 15, ad: 'İKİZDERE', fiyat: '200 BİN', renk: '#4e994a', arsa: '#426b40', tur: 'mulk', ikon: '' },

  { id: 16, ad: 'ÇAY FESTİVALİ', fiyat: '', renk: '#c45643', arsa: '#4a302d', tur: 'kose', ikon: 'festival' },
  { id: 17, ad: 'FIRTINA', fiyat: '220 BİN', renk: '#b05689', arsa: '#6e455d', tur: 'mulk', ikon: '' },
  { id: 18, ad: 'PALOVİT', fiyat: '240 BİN', renk: '#3d80b8', arsa: '#395a73', tur: 'gezi', ikon: 'selale' },
  { id: 19, ad: 'GİTO', fiyat: '240 BİN', renk: '#b05689', arsa: '#6e455d', tur: 'mulk', ikon: '' },
  { id: 20, ad: 'ŞANS', fiyat: '', renk: '#886bb5', arsa: '#453e59', tur: 'sans', ikon: 'sans' },
  { id: 21, ad: 'ELEVİT', fiyat: '260 BİN', renk: '#cc6d35', arsa: '#7c5136', tur: 'mulk', ikon: '' },
  { id: 22, ad: 'POKUT', fiyat: '280 BİN', renk: '#cc6d35', arsa: '#7c5136', tur: 'mulk', ikon: '' },
  { id: 23, ad: 'HUSER', fiyat: '280 BİN', renk: '#cc6d35', arsa: '#7c5136', tur: 'mulk', ikon: '' },

  { id: 24, ad: 'HAVALİMANI', fiyat: '', renk: '#4e8bb5', arsa: '#2c4659', tur: 'kose', ikon: 'havalimani' },
  { id: 25, ad: 'AYDER', fiyat: '300 BİN', renk: '#3d80b8', arsa: '#395a73', tur: 'gezi', ikon: 'yayla' },
  { id: 26, ad: 'ANZER', fiyat: '320 BİN', renk: '#c7a438', arsa: '#786939', tur: 'mulk', ikon: '' },
  { id: 27, ad: 'OVİT', fiyat: '320 BİN', renk: '#c7a438', arsa: '#786939', tur: 'mulk', ikon: '' },
  { id: 28, ad: 'ŞANS', fiyat: '', renk: '#886bb5', arsa: '#453e59', tur: 'sans', ikon: 'sans' },
  { id: 29, ad: 'RİZE KALESİ', fiyat: '350 BİN', renk: '#c9bd9b', arsa: '#6e695a', tur: 'mulk', ikon: '' },
  { id: 30, ad: 'VERGİ', fiyat: '150 BİN', renk: '#74848f', arsa: '#3f494f', tur: 'vergi', ikon: 'vergi' },
  { id: 31, ad: 'RİZE MERKEZ', fiyat: '400 BİN', renk: '#c9bd9b', arsa: '#6e695a', tur: 'mulk', ikon: '' },
];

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
    const [x, z] = yerel(i, 0, 0.06);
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
