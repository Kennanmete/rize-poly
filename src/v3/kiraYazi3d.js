// Tahtaya 3D olarak düşen Blender heykel tipografili ağır kira tutarı yazısı
import * as THREE from 'three';
import { paraBicimle } from './oyunMotoru.js';

const PI = Math.PI;
const GLB_YOL = '/models/kira_rakam.glb';
const KARAKTER_AD = {
  '0': 'r_0',
  '1': 'r_1',
  '2': 'r_2',
  '3': 'r_3',
  '4': 'r_4',
  '5': 'r_5',
  '6': 'r_6',
  '7': 'r_7',
  '8': 'r_8',
  '9': 'r_9',
  '.': 'r_nokta',
};

function slotBelirle(mat) {
  if (Array.isArray(mat)) {
    return mat.map((m) => (m?.name === 'rakam_yan' ? 'yan' : 'on'));
  }
  return mat?.name === 'rakam_yan' ? 'yan' : 'on';
}

function glipfleriCikar(sahne) {
  const glipfler = new Map();
  sahne.updateMatrixWorld(true);

  const kutu = new THREE.Box3();
  const parcaKutu = new THREE.Box3();
  const invKok = new THREE.Matrix4();
  const yerelMat = new THREE.Matrix4();

  for (const [ch, ad] of Object.entries(KARAKTER_AD)) {
    const obj = sahne.getObjectByName(ad);
    if (!obj) continue;

    kutu.makeEmpty();
    invKok.copy(obj.matrixWorld).invert();
    const parcalar = [];

    obj.traverse((c) => {
      if (!c.isMesh || !c.geometry) return;
      c.geometry.computeBoundingBox();
      yerelMat.multiplyMatrices(invKok, c.matrixWorld);
      if (c.geometry.boundingBox) {
        parcaKutu.copy(c.geometry.boundingBox).applyMatrix4(yerelMat);
        kutu.union(parcaKutu);
      }
      const pos = new THREE.Vector3();
      const quat = new THREE.Quaternion();
      const scale = new THREE.Vector3();
      yerelMat.decompose(pos, quat, scale);
      parcalar.push({
        geo: c.geometry,
        slots: slotBelirle(c.material),
        pos,
        quat,
        scale,
      });
    });

    if (!parcalar.length) continue;
    const w = kutu.isEmpty() ? (ch === '.' ? 0.24 : 0.62) : Math.max(0.12, kutu.max.x - kutu.min.x);
    glipfler.set(ch, { parcalar, w });
  }

  return glipfler;
}

export function kiraYazi3dKur({ masa, zarFx, gltfYukle }) {
  const kok = new THREE.Group();
  kok.name = 'kira_yazi_3d';
  kok.visible = false;
  // Tahtanın orta-üst tarafında (zarların hafif gerisinde), kameraya (+X, +Z) tam dönük
  kok.position.set(-1.15, 0.05, -1.15);
  kok.rotation.set(-0.22, PI / 4, 0, 'YXZ');
  masa.add(kok);

  const icGrup = new THREE.Group();
  kok.add(icGrup);

  const onMat = new THREE.MeshStandardMaterial({
    color: '#fff4d6',
    emissive: '#e8c47a',
    emissiveIntensity: 0.45,
    roughness: 0.28,
    metalness: 0.22,
    transparent: true,
    opacity: 1,
  });

  const yanMat = new THREE.MeshStandardMaterial({
    color: '#9c6628',
    emissive: '#382008',
    emissiveIntensity: 0.22,
    roughness: 0.34,
    metalness: 0.82,
    transparent: true,
    opacity: 1,
  });

  const buyukOnMat = new THREE.MeshStandardMaterial({
    color: '#ffdf88',
    emissive: '#e89830',
    emissiveIntensity: 0.56,
    roughness: 0.24,
    metalness: 0.38,
    transparent: true,
    opacity: 1,
  });

  const buyukYanMat = new THREE.MeshStandardMaterial({
    color: '#823118',
    emissive: '#3b1008',
    emissiveIntensity: 0.28,
    roughness: 0.32,
    metalness: 0.84,
    transparent: true,
    opacity: 1,
  });

  let glipfler = null;
  let bekleyen = null;

  let durum = 'gizli'; // 'gizli' | 'dus' | 'dur' | 'cik'
  let t = 0;
  let buyuk = false;
  let bazOlcek = 1;
  let sarsinti = 0;
  let ilkCarpti = false;
  let aktifSes = null;
  let harfler = [];

  if (typeof gltfYukle === 'function') {
    Promise.resolve(gltfYukle(GLB_YOL))
      .then((gltf) => {
        if (!gltf?.scene) return;
        glipfler = glipfleriCikar(gltf.scene);
        if (bekleyen) {
          const b = bekleyen;
          bekleyen = null;
          dusur(b);
        }
      })
      .catch((err) => {
        console.warn('[kiraYazi3d] /models/kira_rakam.glb yüklenemedi:', err);
      });
  }

  function matSec(slots, isBuyuk) {
    const onM = isBuyuk ? buyukOnMat : onMat;
    const yanM = isBuyuk ? buyukYanMat : yanMat;
    if (Array.isArray(slots)) {
      return slots.map((s) => (s === 'yan' ? yanM : onM));
    }
    return slots === 'yan' ? yanM : onM;
  }

  function metinKur(metin, isBuyuk) {
    while (icGrup.children.length) icGrup.remove(icGrup.children[0]);
    harfler = [];
    if (!glipfler || !glipfler.size) return false;

    const parcalar = [];
    let toplamW = 0;

    for (let i = 0; i < metin.length; i++) {
      const ch = metin[i];
      const veri = glipfler.get(ch);
      if (!veri) continue;
      if (parcalar.length > 0) {
        const onceki = parcalar[parcalar.length - 1].ch;
        toplamW += ch === '.' || onceki === '.' ? 0.065 : 0.095;
      }
      parcalar.push({ ch, veri, x: toplamW });
      toplamW += veri.w;
    }

    if (!parcalar.length) return false;

    const kaydirX = -toplamW * 0.5;
    const baslangicY = isBuyuk ? 7.2 : 5.5;
    const baslangicVy = isBuyuk ? -3.4 : -2.0;

    for (let i = 0; i < parcalar.length; i++) {
      const p = parcalar[i];
      const cx = kaydirX + p.x + p.veri.w * 0.5;
      const harfGrup = new THREE.Group();
      harfGrup.position.set(cx, baslangicY, 0);
      harfGrup.visible = false;

      for (const alt of p.veri.parcalar) {
        const m = new THREE.Mesh(alt.geo, matSec(alt.slots, isBuyuk));
        m.position.copy(alt.pos);
        m.quaternion.copy(alt.quat);
        m.scale.copy(alt.scale);
        m.castShadow = true;
        m.receiveShadow = false;
        harfGrup.add(m);
      }

      icGrup.add(harfGrup);
      harfler.push({
        grup: harfGrup,
        x: cx,
        delay: i * 0.028,
        y: baslangicY,
        vy: baslangicVy,
        sekme: 0,
        ezilmeT: -1,
        yerlesti: false,
      });
    }

    const hedefW = isBuyuk ? 4.9 : 3.9;
    bazOlcek = Math.min(isBuyuk ? 1.15 : 0.94, hedefW / Math.max(1.4, toplamW));
    icGrup.scale.setScalar(bazOlcek);
    return true;
  }

  function opaklikAyarla(a) {
    for (const m of [onMat, yanMat, buyukOnMat, buyukYanMat]) {
      m.opacity = a;
      m.depthWrite = a > 0.25;
    }
  }

  function kapat() {
    bekleyen = null;
    durum = 'gizli';
    t = 0;
    sarsinti = 0;
    ilkCarpti = false;
    harfler = [];
    while (icGrup.children.length) icGrup.remove(icGrup.children[0]);
    kok.visible = false;
    opaklikAyarla(1);
    icGrup.position.set(0, 0, 0);
    icGrup.scale.setScalar(1);
  }

  function dusur({ tutar = 0, ses = null } = {}) {
    const n = Math.round(Number(tutar) || 0);
    if (n <= 0) return;
    if (!glipfler) {
      bekleyen = { tutar: n, ses };
      return;
    }
    bekleyen = null;
    buyuk = n >= 300;
    aktifSes = ses;

    if (!metinKur(paraBicimle(n), buyuk)) return;

    durum = 'dus';
    t = 0;
    ilkCarpti = false;
    sarsinti = 0;
    opaklikAyarla(1);
    icGrup.position.set(0, 0, 0);
    kok.visible = true;
  }

  function bitir() {
    bekleyen = null;
    if (durum === 'gizli' || durum === 'cik') return;
    durum = 'cik';
    t = 0;
  }

  function ezilmeOlcek(u) {
    // 0.78 -> 1.04 -> 1.0
    if (u < 0.11) {
      const p = u / 0.11;
      const e = 1 - (1 - p) * (1 - p);
      return 0.78 + (1.04 - 0.78) * e;
    }
    if (u < 0.26) {
      const p = (u - 0.11) / 0.15;
      const e = p * p * (3 - 2 * p);
      return 1.04 + (1.0 - 1.04) * e;
    }
    return 1.0;
  }

  function ilkCarpmaTetikle() {
    ilkCarpti = true;
    sarsinti = buyuk ? 1.8 : 0.42;

    if (buyuk) {
      aktifSes?.deprem?.();
    } else {
      aktifSes?.deste?.();
    }

    const px = kok.position.x;
    const pz = kok.position.z;
    if (buyuk) {
      zarFx?.pikselFx?.oyna?.('puf', { x: px, y: 0.35, z: pz, boyut: 2.35, hiz: 0.9 });
      zarFx?.pikselFx?.oyna?.('puf', { x: px - 1.25, y: 0.3, z: pz + 1.25, boyut: 1.75, hiz: 1.0 });
      zarFx?.pikselFx?.oyna?.('puf', { x: px + 1.25, y: 0.3, z: pz - 1.25, boyut: 1.75, hiz: 1.0 });
    } else {
      zarFx?.pikselFx?.oyna?.('puf', { x: px, y: 0.3, z: pz, boyut: 1.45, hiz: 1.1 });
    }
  }

  function guncelle(dt) {
    if (sarsinti > 0) {
      sarsinti *= Math.exp(-dt * (buyuk ? 8.5 : 13));
      if (sarsinti < 0.002) sarsinti = 0;
    }

    if (durum === 'gizli') return { aktif: sarsinti > 0, sarsinti };

    const d = Math.min(Math.max(dt || 0, 0), 0.05);
    t += d;

    if (durum === 'dus') {
      const g = buyuk ? 48 : 38;
      let hepsiBitti = true;

      for (const h of harfler) {
        if (t < h.delay) {
          hepsiBitti = false;
          continue;
        }
        h.grup.visible = true;

        if (!h.yerlesti) {
          hepsiBitti = false;
          h.vy -= g * d;
          h.y += h.vy * d;

          if (h.y <= 0) {
            h.y = 0;
            if (h.sekme === 0) {
              h.sekme = 1;
              h.ezilmeT = 0;
              h.vy = buyuk ? 3.8 : 2.8;
              if (!ilkCarpti) ilkCarpmaTetikle();
            } else {
              h.vy = 0;
              h.sekme = 2;
              h.yerlesti = true;
            }
          }
        }

        let sy = 1;
        if (h.ezilmeT >= 0) {
          sy = ezilmeOlcek(h.ezilmeT);
          h.ezilmeT += d;
          if (h.ezilmeT >= 0.26) {
            h.ezilmeT = -1;
            sy = 1;
          } else {
            hepsiBitti = false;
          }
        }

        const sx = 1 + (1 - sy) * 0.45;
        h.grup.scale.set(sx, sy, 1);
        h.grup.position.set(h.x, h.y, 0);
      }

      if (hepsiBitti) {
        durum = 'dur';
        t = 0;
      }

      return { aktif: true, sarsinti };
    }

    if (durum === 'dur') {
      return { aktif: true, sarsinti };
    }

    if (durum === 'cik') {
      const sure = 0.26;
      const p = Math.min(1, t / sure);
      const e = p * p;
      icGrup.position.set(0, -0.52 * e, 0);
      icGrup.scale.set(bazOlcek, bazOlcek * Math.max(0.05, 1 - 0.72 * e), bazOlcek);
      opaklikAyarla(1 - p);
      if (p >= 1) {
        kapat();
        return { aktif: sarsinti > 0, sarsinti };
      }
      return { aktif: true, sarsinti };
    }

    return { aktif: sarsinti > 0, sarsinti };
  }

  return { dusur, bitir, kapat, guncelle };
}
