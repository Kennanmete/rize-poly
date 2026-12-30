// Tahta zeminine altın ışık / projektörle yansıyan sade kira tutarı (Seçenek 3)
import * as THREE from 'three';
import { paraBicimle } from './oyunMotoru.js';

const PI = Math.PI;
const CW = 1024;
const CH = 360;

export function kiraZeminIsikKur({ masa }) {
  const hasDoc = typeof document !== 'undefined';
  const canvas = hasDoc ? document.createElement('canvas') : null;
  if (canvas) {
    canvas.width = CW;
    canvas.height = CH;
  }
  const ctx = canvas?.getContext('2d') ?? null;
  const tex = canvas ? new THREE.CanvasTexture(canvas) : null;
  if (tex) {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
  }

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const geo = new THREE.PlaneGeometry(5.6, 1.96);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'kira_zemin_isik';
  // Tahta orta-üst zeminine düz yatar, kameraya (+X,+Z) tam düz okunur
  mesh.position.set(-1.35, 0.036, -1.35);
  mesh.rotation.order = 'YXZ';
  mesh.rotation.set(-PI / 2, PI / 4, 0);
  mesh.visible = false;
  mesh.renderOrder = 3;
  masa.add(mesh);

  let durum = 'gizli'; // 'gizli' | 'ac' | 'dur' | 'kapa'
  let t = 0;

  function ciz({ tutar = 0, odeyenAd = '', alanAd = '', kareAd = '' } = {}) {
    if (!ctx || !tex) return;
    ctx.clearRect(0, 0, CW, CH);

    const buyuk = tutar >= 300;
    const metin = paraBicimle(tutar);

    // Zemin üzerine yumuşak sıcak altın projektör halesi
    const hale = ctx.createRadialGradient(CW * 0.5, CH * 0.5, 30, CW * 0.5, CH * 0.5, CW * 0.46);
    hale.addColorStop(0, buyuk ? 'rgba(255, 206, 112, 0.34)' : 'rgba(245, 218, 152, 0.24)');
    hale.addColorStop(0.55, buyuk ? 'rgba(232, 168, 72, 0.10)' : 'rgba(220, 188, 120, 0.07)');
    hale.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = hale;
    ctx.fillRect(0, 0, CW, CH);

    // Üstte ince yer adı
    if (kareAd) {
      ctx.font = '700 28px "Space Grotesk", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(246, 224, 174, 0.78)';
      ctx.fillText(kareAd.toUpperCase(), CW * 0.5, 62);
    }

    // Ortada parlak, keskin, sade altın tutar
    ctx.save();
    ctx.font = `700 ${buyuk ? 156 : 138}px "Chakra Petch", Georgia, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = buyuk ? 'rgba(255, 190, 82, 0.95)' : 'rgba(242, 214, 146, 0.85)';
    ctx.shadowBlur = 28;
    ctx.fillStyle = buyuk ? '#fff0c2' : '#f7e8c4';
    ctx.fillText(metin, CW * 0.5, CH * 0.52);
    ctx.restore();

    // Altta zarif ödeyen -> alan çizgisi
    if (odeyenAd && alanAd) {
      ctx.font = '600 30px "Space Grotesk", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(242, 224, 184, 0.72)';
      ctx.fillText(`${odeyenAd}  →  ${alanAd}`, CW * 0.5, CH - 52);
    }

    tex.needsUpdate = true;
  }

  function goster(opts = {}) {
    ciz(opts);
    durum = 'ac';
    t = 0;
    mat.opacity = 0;
    mesh.scale.setScalar(0.9);
    mesh.visible = true;
  }

  function bitir() {
    if (durum === 'gizli' || durum === 'kapa') return;
    durum = 'kapa';
    t = 0;
  }

  function kapat() {
    durum = 'gizli';
    t = 0;
    mat.opacity = 0;
    mesh.visible = false;
  }

  function guncelle(dt) {
    if (durum === 'gizli') return false;
    const d = Math.min(Math.max(dt || 0, 0), 0.05);
    t += d;

    if (durum === 'ac') {
      const p = Math.min(1, t / 0.28);
      const e = 1 - Math.pow(1 - p, 3);
      mat.opacity = 0.95 * e;
      mesh.scale.setScalar(0.92 + 0.08 * e);
      if (p >= 1) {
        durum = 'dur';
        t = 0;
      }
      return true;
    }

    if (durum === 'dur') {
      mat.opacity = 0.9 + Math.sin(t * 5) * 0.06;
      return true;
    }

    if (durum === 'kapa') {
      const p = Math.min(1, t / 0.34);
      mat.opacity = 0.92 * (1 - p);
      mesh.scale.setScalar(1 + 0.05 * p);
      if (p >= 1) {
        kapat();
        return false;
      }
      return true;
    }

    return false;
  }

  return { goster, bitir, kapat, guncelle };
}
