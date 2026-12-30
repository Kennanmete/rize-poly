import * as THREE from 'three';
import { kare, yapiNokta } from './tahtaVeri.js';
import { bitkiler } from './doga.js';

const PI = Math.PI;
const KOSE_OLCEK = 0.145;
const OLCEK_ORAN = KOSE_OLCEK / 0.115;
const Y_EKSEN = new THREE.Vector3(0, 1, 0);

const KOSE_AYAR = [
  {
    id: 8,
    ad: 'kose_orman',
    baslik: {
      satirlar: [
        { metin: 'ORMANLIK', boyut: 62, y: 62 },
        { metin: 'ALAN', boyut: 68, y: 128 },
      ],
      dx: 0.32,
      y: 0.38,
      dz: 0.32,
      genislik: 1.72,
    },
  },
  {
    id: 16,
    ad: 'kose_festival',
    baslik: {
      satirlar: [
        { metin: 'ÇAY', boyut: 64, y: 62 },
        { metin: 'FESTİVALİ', boyut: 64, y: 128 },
      ],
      dx: 0.26,
      y: 0.52,
      dz: 0.26,
      genislik: 1.78,
    },
  },
  {
    id: 24,
    ad: 'kose_havalimani',
    rotY: 0,
    baslik: {
      satirlar: [
        { metin: 'RİZE-ARTVİN', boyut: 44, y: 62 },
        { metin: 'HAVALİMANI', boyut: 64, y: 124 },
      ],
      dx: 0.34,
      y: 0.36,
      dz: 0.34,
      genislik: 1.82,
    },
  },
];

// Corner 8 (Ormanlik Alan) icin kose-yerel (PI/4 donmus) 10 adet gercek Karadeniz bitkisi:
// [tur, lx, lz, olcek] — +lx ekran sagi, +lz kameraya donuk on taraf; arka yay ve yanlari cerceveler.
const ORMAN_BITKI_DUZEN = [
  ['ladin0', -0.58 * OLCEK_ORAN, -0.34 * OLCEK_ORAN, 0.64 * OLCEK_ORAN],
  ['ladin2', -0.22 * OLCEK_ORAN, -0.58 * OLCEK_ORAN, 0.78 * OLCEK_ORAN],
  ['ladin1', 0.26 * OLCEK_ORAN, -0.56 * OLCEK_ORAN, 0.72 * OLCEK_ORAN],
  ['ladin0', 0.66 * OLCEK_ORAN, -0.28 * OLCEK_ORAN, 0.60 * OLCEK_ORAN],
  ['ladin2', -0.76 * OLCEK_ORAN, 0.06 * OLCEK_ORAN, 0.50 * OLCEK_ORAN],
  ['cali0', -0.54 * OLCEK_ORAN, 0.26 * OLCEK_ORAN, 0.48 * OLCEK_ORAN],
  ['cali1', 0.68 * OLCEK_ORAN, 0.08 * OLCEK_ORAN, 0.44 * OLCEK_ORAN],
  ['cali0', 0.02 * OLCEK_ORAN, -0.66 * OLCEK_ORAN, 0.40 * OLCEK_ORAN],
  ['ogul', 0.52 * OLCEK_ORAN, 0.28 * OLCEK_ORAN, 0.45 * OLCEK_ORAN],
  ['egrelti', -0.36 * OLCEK_ORAN, 0.34 * OLCEK_ORAN, 0.38 * OLCEK_ORAN],
];

const FLAMA_RENK = ['#d9382c', '#f0b83a', '#f6ecd4', '#3f9a54'];

function sablonBul(kok, ad) {
  if (!kok) return null;
  let obj = kok.getObjectByName(ad);
  if (obj) return obj;
  kok.traverse((c) => {
    if (!obj && c.name && c.name.split('.')[0] === ad) obj = c;
  });
  return obj;
}

function tepeNoktasiBul(grup, yedek) {
  grup.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  let maxY = -Infinity;

  grup.traverse((c) => {
    if (!c.isMesh) return;
    const p = c.geometry?.attributes?.position;
    if (!p) return;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(c.matrixWorld);
      if (v.y > maxY) maxY = v.y;
    }
  });

  if (!Number.isFinite(maxY)) return yedek.clone();

  let sx = 0;
  let sz = 0;
  let n = 0;
  const esik = maxY - 0.025;

  grup.traverse((c) => {
    if (!c.isMesh) return;
    const p = c.geometry?.attributes?.position;
    if (!p) return;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(c.matrixWorld);
      if (v.y >= esik) {
        sx += v.x;
        sz += v.z;
        n++;
      }
    }
  });

  return n > 0 ? new THREE.Vector3(sx / n, maxY, sz / n) : yedek.clone();
}

function yerelDon(pos, lx, ly, lz) {
  return new THREE.Vector3(lx, ly, lz).applyAxisAngle(Y_EKSEN, PI / 4).add(pos);
}

function tersVPlane(w, h) {
  const g = new THREE.PlaneGeometry(w, h);
  const u = g.attributes.uv;
  for (let i = 0; i < u.count; i++) {
    u.setY(i, 1 - u.getY(i));
  }
  g.translate(0, h / 2, 0);
  return g;
}

function cayTabelaDoku() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 56;
  const g = c.getContext('2d');

  // Koyu sicak zemin
  g.fillStyle = '#2c0f0e';
  g.fillRect(0, 0, c.width, c.height);

  // Dis kirmizi-altin cerceve
  g.fillStyle = '#d93d2b';
  g.fillRect(0, 0, c.width, 4);
  g.fillRect(0, c.height - 4, c.width, 4);
  g.fillRect(0, 0, 4, c.height);
  g.fillRect(c.width - 4, 0, 4, c.height);

  g.fillStyle = '#f5c451';
  g.fillRect(6, 6, c.width - 12, 3);
  g.fillRect(6, c.height - 9, c.width - 12, 3);
  g.fillRect(6, 6, 3, c.height - 12);
  g.fillRect(c.width - 9, 6, 3, c.height - 12);

  // Kose sus noktalari
  g.fillStyle = '#fff1c2';
  for (const [x, y] of [[10, 10], [c.width - 14, 10], [10, c.height - 14], [c.width - 14, c.height - 14]]) {
    g.fillRect(x, y, 4, 4);
  }

  // Parlak CAY yazisi
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = 'bold 38px "Jersey 10", "Segoe UI", sans-serif';
  g.fillStyle = '#c83424';
  g.fillText('ÇAY', c.width / 2 + 2, c.height / 2 + 3);
  g.fillStyle = '#fff5d8';
  g.fillText('ÇAY', c.width / 2, c.height / 2 + 1);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  return t;
}

function koseBaslikOlustur(baslik, pos, id) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const g = c.getContext('2d');

  g.clearRect(0, 0, c.width, c.height);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.miterLimit = 2;

  const maxW = c.width - 36;

  for (const { metin, boyut, y } of baslik.satirlar) {
    g.font = `900 ${boyut}px "Segoe UI", "Montserrat", "Arial Black", sans-serif`;

    // Yumusak alt golge + kalin koyu kontur
    g.save();
    g.strokeStyle = '#10181d';
    g.lineWidth = 16;
    g.shadowColor = 'rgba(8, 12, 16, 0.72)';
    g.shadowBlur = 10;
    g.shadowOffsetX = 0;
    g.shadowOffsetY = 5;
    g.strokeText(metin, c.width / 2, y, maxW);
    g.restore();

    // Net ic kontur + parlak sicak beyaz dolgu
    g.strokeStyle = '#10181d';
    g.lineWidth = 14;
    g.strokeText(metin, c.width / 2, y, maxW);

    g.fillStyle = '#fff8e8';
    g.fillText(metin, c.width / 2, y, maxW);
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;

  const genislik = baslik.genislik ?? 1.76;
  const yukseklik = genislik * (c.height / c.width);

  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(genislik, yukseklik),
    new THREE.MeshBasicMaterial({
      map: t,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    }),
  );
  mesh.name = `kose_baslik_${id}`;
  mesh.position.set(pos.x + baslik.dx, baslik.y, pos.z + baslik.dz);
  mesh.rotation.set(-0.32, PI / 4, 0, 'YXZ');
  mesh.renderOrder = 12;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

function festivalSusEkle(masa, pos, M, ampulMat) {
  const sus = new THREE.Group();
  sus.name = 'festival_sus';

  const s = OLCEK_ORAN;
  const direkMat = M?.cerceve ?? new THREE.MeshStandardMaterial({ color: '#5a3c26', roughness: 0.9 });
  const ipMat = new THREE.MeshStandardMaterial({ color: '#3b2b20', roughness: 0.95 });
  const flamaMatler = FLAMA_RENK.map((renk) => new THREE.MeshStandardMaterial({
    color: renk,
    roughness: 0.72,
    metalness: 0.02,
  }));

  // Parlak CAY tabelasi (pavyon on sacaginda)
  const tabelaPos = yerelDon(pos, 0, 0.62 * s, 0.34 * s);
  const tabelaGrup = new THREE.Group();
  tabelaGrup.position.copy(tabelaPos);
  tabelaGrup.rotation.y = PI / 4;

  const arka = new THREE.Mesh(new THREE.BoxGeometry(0.42 * s, 0.19 * s, 0.022 * s), direkMat);
  arka.position.z = -0.012 * s;
  arka.castShadow = true;
  arka.receiveShadow = true;
  tabelaGrup.add(arka);

  const onYuz = new THREE.Mesh(
    new THREE.PlaneGeometry(0.39 * s, 0.17 * s),
    new THREE.MeshBasicMaterial({
      map: cayTabelaDoku(),
      color: new THREE.Color(1.22, 1.14, 1.04),
      side: THREE.DoubleSide,
    }),
  );
  onYuz.position.z = 0.002 * s;
  onYuz.castShadow = false;
  onYuz.receiveShadow = false;
  tabelaGrup.add(onYuz);
  sus.add(tabelaGrup);

  // Iki yan meydan diregi ve pavyon cati koselerinden sarkan flama + ampul hatlari
  const direkGeo = new THREE.BoxGeometry(0.034 * s, 0.56 * s, 0.034 * s);
  const flamaGeo = new THREE.BoxGeometry(0.046 * s, 0.058 * s, 0.012 * s);
  const ampulGeo = new THREE.BoxGeometry(0.022 * s, 0.026 * s, 0.022 * s);

  for (const yon of [-1, 1]) {
    const direkTaban = yerelDon(pos, yon * 0.72 * s, 0, 0.36 * s);
    const direk = new THREE.Mesh(direkGeo, direkMat);
    direk.position.set(direkTaban.x, direkTaban.y + 0.28 * s, direkTaban.z);
    direk.rotation.y = PI / 4;
    direk.castShadow = true;
    direk.receiveShadow = true;
    sus.add(direk);

    const p0 = yerelDon(pos, yon * 0.36 * s, 0.64 * s, 0.16 * s);
    const p2 = yerelDon(pos, yon * 0.72 * s, 0.54 * s, 0.36 * s);
    const p1 = p0.clone().add(p2).multiplyScalar(0.5);
    p1.y -= 0.14 * s;

    const egri = new THREE.QuadraticBezierCurve3(p0, p1, p2);
    const ip = new THREE.Mesh(new THREE.TubeGeometry(egri, 14, 0.005 * s, 4, false), ipMat);
    ip.castShadow = false;
    ip.receiveShadow = false;
    sus.add(ip);

    const teget = new THREE.Vector3();
    const adet = 7;
    for (let i = 1; i < adet; i++) {
      const u = i / adet;
      const nokta = egri.getPoint(u);
      egri.getTangent(u, teget);
      const aciY = Math.atan2(teget.x, teget.z) + PI / 2;

      const flama = new THREE.Mesh(flamaGeo, flamaMatler[(i + (yon > 0 ? 2 : 0)) % flamaMatler.length]);
      flama.position.set(nokta.x, nokta.y - 0.032 * s, nokta.z);
      flama.rotation.y = aciY;
      flama.castShadow = false;
      flama.receiveShadow = true;
      sus.add(flama);

      if (i % 2 === 1) {
        const ampul = new THREE.Mesh(ampulGeo, ampulMat);
        ampul.position.set(nokta.x, nokta.y - 0.012 * s, nokta.z);
        ampul.castShadow = false;
        ampul.receiveShadow = false;
        sus.add(ampul);
      }
    }
  }

  masa.add(sus);
  return sus;
}

export function koseKur({ masa, glb, M, isik, buhar, MASA_POS, uT, ay, R, tex }) {
  const kok = glb?.scene ?? glb ?? null;
  const masaPos = MASA_POS ?? masa?.position ?? new THREE.Vector3();
  const timeUniform = uT ?? { value: 0 };
  const rng = typeof R === 'function' ? R : Math.random;

  const uAy = { value: new THREE.Vector3(0, 1, 0) };
  const ayGuncelle = () => {
    if (ay?.position && ay?.target?.position) {
      uAy.value.copy(ay.position).sub(ay.target.position).normalize();
    }
  };
  ayGuncelle();

  // Paylasilan vertex-color detay malzemesi, sicak pencere ve parlak ampul malzemeleri
  const detayMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
    metalness: 0.05,
    color: new THREE.Color('#ffffff').multiplyScalar(1.10),
  });
  const sicakMat = M?.sicak ?? new THREE.MeshBasicMaterial({ color: '#ffd080' });
  const ampulMat = M?.ampul ?? new THREE.MeshBasicMaterial({ color: new THREE.Color(3.5, 2.2, 0.9) });

  const matSec = (mat) => {
    const ad = (mat?.name || '').split('.')[0].replace(/^z:/, '');
    if (ad === 'sicak') return sicakMat;
    if (ad === 'ampul') return ampulMat;
    return detayMat;
  };

  const gruplar = new Map();
  let kampIsik = null;
  let alevMap = null;
  let alevMesh = null;
  let kuleFener = null;
  let kuleFenerMat = null;
  let zaman = 0;

  for (const { id, ad, baslik, rotY = PI / 4 } of KOSE_AYAR) {
    const sablon = sablonBul(kok, ad);
    if (!sablon) {
      console.warn(`[tahtaKose] "${ad}" modeli tahta_kose.glb icinde bulunamadi.`);
      continue;
    }

    const ic = sablon.clone(true);
    ic.position.set(0, 0, 0);
    ic.visible = true;
    ic.traverse((c) => {
      c.visible = true;
      if (!c.isMesh) return;
      const yeniMat = Array.isArray(c.material)
        ? c.material.map(matSec)
        : matSec(c.material);
      c.material = yeniMat;

      if (Array.isArray(yeniMat)) {
        const sadeceAmpul = yeniMat.every((m) => m === ampulMat);
        const golgeAtmaz = yeniMat.every((m) => m === sicakMat || m === ampulMat);
        c.castShadow = !golgeAtmaz;
        c.receiveShadow = !sadeceAmpul;
      } else {
        c.castShadow = yeniMat !== sicakMat && yeniMat !== ampulMat;
        c.receiveShadow = yeniMat !== ampulMat;
      }
    });

    const k = kare(id);
    const pos = k ? new THREE.Vector3(k.x, 0.026, k.z) : yapiNokta(id).clone();

    const grup = new THREE.Group();
    grup.name = ad;
    grup.userData = { kareId: id, ad };
    grup.add(ic);
    grup.position.copy(pos);
    grup.rotation.y = rotY;
    grup.scale.setScalar(KOSE_OLCEK);

    // Masa-yerel uzayda sinir ve tepe noktalarini masa.add oncesi hesapla
    grup.updateMatrixWorld(true);
    const kutu = new THREE.Box3().setFromObject(grup);
    const tepe = id === 24
      ? tepeNoktasiBul(
        grup,
        pos.clone().add(
          new THREE.Vector3(-0.28 * OLCEK_ORAN, 1.32 * OLCEK_ORAN, -0.18 * OLCEK_ORAN).applyAxisAngle(Y_EKSEN, PI / 4),
        ),
      )
      : null;

    masa.add(grup);
    gruplar.set(id, grup);

    if (baslik) {
      masa.add(koseBaslikOlustur(baslik, pos, id));
    }

    const wx = masaPos.x + pos.x;
    const wy = masaPos.y + pos.y;
    const wz = masaPos.z + pos.z;

    if (id === 8) {
      // Ormanlik Alan: 10 gercek Karadeniz agaci/calisi + canli kamp atesi + duman + titresimli isik
      const ormanBitki = ORMAN_BITKI_DUZEN.map(([tur, lx, lz, olcek]) => {
        const p = yerelDon(pos, lx, 0, lz);
        return [tur, p.x, pos.y, p.z, olcek];
      });
      const bitkiMesh = bitkiler(ormanBitki, { uT: timeUniform, uAy, R: rng, golge: 1 });
      bitkiMesh.name = 'orman_bitkileri';
      masa.add(bitkiMesh);

      const kampPos = yerelDon(pos, 0.28 * OLCEK_ORAN, 0.08 * OLCEK_ORAN, 0.18 * OLCEK_ORAN);

      if (typeof tex === 'function') {
        alevMap = tex('alev_k');
        alevMap.repeat.x = 0.25;
        alevMap.generateMipmaps = false;
        alevMap.minFilter = THREE.LinearFilter;
        alevMesh = new THREE.Mesh(
          tersVPlane(0.15 * OLCEK_ORAN, 0.20 * OLCEK_ORAN),
          new THREE.MeshBasicMaterial({
            map: alevMap,
            alphaTest: 0.5,
            side: THREE.DoubleSide,
            color: new THREE.Color(1.6, 1.3, 1.0),
          }),
        );
        alevMesh.name = 'orman_kamp_alevi';
        alevMesh.position.copy(kampPos);
        alevMesh.rotation.y = PI / 4;
        alevMesh.castShadow = false;
        alevMesh.receiveShadow = false;
        masa.add(alevMesh);
      }

      if (typeof buhar === 'function') {
        buhar(
          masaPos.x + kampPos.x,
          masaPos.y + kampPos.y + 0.10 * OLCEK_ORAN,
          masaPos.z + kampPos.z,
          0.28 * OLCEK_ORAN,
          0.56 * OLCEK_ORAN,
          '#d8d4cc',
          0.20,
          0.42,
        );
      }

      if (typeof isik === 'function') {
        kampIsik = isik(
          masaPos.x + kampPos.x,
          masaPos.y + kampPos.y + 0.24 * OLCEK_ORAN,
          masaPos.z + kampPos.z,
          '#ff983c',
          2.6,
          3.6,
          0.26,
        );
      }
    } else if (id === 16) {
      // Cay Festivali: parlak CAY tabelasi + renkli festival flamalari + sicak isik + cay buhari
      festivalSusEkle(masa, pos, M, ampulMat);

      if (typeof isik === 'function') {
        isik(wx, wy + 0.56 * OLCEK_ORAN, wz, '#ffaa50', 3.0, 4.2, 0.28);
      }
      if (typeof buhar === 'function') {
        const tepeY = Number.isFinite(kutu.max.y) ? kutu.max.y - 0.04 : pos.y + 0.72 * OLCEK_ORAN;
        buhar(
          masaPos.x + pos.x,
          masaPos.y + tepeY,
          masaPos.z + pos.z,
          0.38 * OLCEK_ORAN,
          0.68 * OLCEK_ORAN,
          '#dfe9e4',
          0.24,
          0.38,
        );
      }
    } else if (id === 24) {
      // Rize-Artvin Havalimani: cay bardagi kulesinde sicak amber isik + 1.5s nabizli kirmizi ikaz feneri
      if (typeof isik === 'function') {
        isik(
          masaPos.x + tepe.x,
          masaPos.y + Math.max(pos.y + 0.55 * OLCEK_ORAN, tepe.y - 0.18 * OLCEK_ORAN),
          masaPos.z + tepe.z,
          '#ffba62',
          3.6,
          4.8,
          0.32,
        );
      }

      kuleFenerMat = new THREE.MeshBasicMaterial({ color: '#ff3020' });
      kuleFener = new THREE.Mesh(new THREE.SphereGeometry(0.036 * OLCEK_ORAN, 12, 10), kuleFenerMat);
      kuleFener.name = 'havalimani_fener';
      kuleFener.position.set(tepe.x, tepe.y + 0.034 * OLCEK_ORAN, tepe.z);
      kuleFener.castShadow = false;
      kuleFener.receiveShadow = false;
      masa.add(kuleFener);
    }
  }

  function guncelle(dt) {
    const d = Math.max(0, Number.isFinite(dt) ? dt : 0);
    zaman += d;

    ayGuncelle();

    if (alevMap) {
      alevMap.offset.x = (Math.floor(zaman * 7) % 4) / 4;
    }
    if (alevMesh) {
      const s = 1 + 0.05 * Math.sin(zaman * 11.3);
      alevMesh.scale.set(1, s, 1);
    }

    if (kampIsik?.userData) {
      const titresim = 0.86
        + 0.11 * Math.sin(zaman * 7.3)
        + 0.06 * Math.sin(zaman * 13.7 + 1.1)
        + 0.03 * Math.cos(zaman * 21.1);
      kampIsik.userData.k = titresim;
    }

    if (kuleFener && kuleFenerMat) {
      // 1.5s periyotlu temiz havacilik ikaz feneri nabzi
      const faz = (zaman % 1.5) / 1.5;
      const nabiz = faz < 0.3 ? Math.sin((faz / 0.3) * PI) : 0;
      const parlak = 0.22 + 2.5 * nabiz * nabiz;
      kuleFenerMat.color.setRGB(parlak, parlak * 0.18, parlak * 0.12);
      kuleFener.scale.setScalar(0.85 + 0.36 * nabiz);
    }
  }

  return { guncelle, gruplar };
}
