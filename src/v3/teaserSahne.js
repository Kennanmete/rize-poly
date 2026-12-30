// RizePOLY Bağımsız Sinematik 3D Teaser Sahnesi — v1 (teaser.html)
// - Oyunun birebir gerçek Sinema (sade=1, H.gece) ışıklandırması, kontrastı ve Reflector Karadeniz denizi
// - Denizde belirgin yağmur damlası halkaları + yüzey sıçrama animasyonu
// - Yüksekten bakan 5 sinematik drone/vinç planı (dağların düz üst kenarı ASLA kadraja girmez!)
// - Sahte dönen uzay ışığı yok; sadece dunya.js'in gerçek feneri
// - Masa gökten indikten sonra Koto yumuşak iniş + kare kare gerçek oyun yürüyüşüyle (piyonKaresi) BAŞLANGIÇ'a gelir
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Sinema, NOISE, NL } from './sinema.js';
import { dunya, KIYI } from './dunya.js';
import { tahtaKur } from './tahtaCiz.js';
import { binaSistemi } from './tahtaBina.js';
import { koseKur } from './tahtaKose.js';
import { S, IC, kare, yerel, piyonNokta } from './tahtaVeri.js';
import { OY } from './kareler.js';
import { kotoIskeleti } from './kotoIskelet.js';
import { piyonGolgesi } from './piyonGolge.js';
import { piyonYonu, piyonKaresi } from './piyonYon.js';

const $ = (id) => document.getElementById(id);
const PI = Math.PI;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const R = (s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; })(31);

const kotoDoku = import.meta.glob('./koto/*.png', { eager: true, import: 'default' });

// ---------- Renderer & Oyunun Gerçek Sinema Motoru (sade=1, H.gece ile birebir!) ----------
const canvas = $('sahne');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(20, innerWidth / innerHeight, 2.0, 200);
camera.layers.enable(1);
scene.add(camera);

const film = new Sinema(renderer);
const uT = { value: 0 }, uRain = { value: 1 };
const uAmb = { value: new THREE.Color('#7fc0c4').multiplyScalar(0.55) };
const uSu = { value: new THREE.Color('#5fa3bc').multiplyScalar(0.5).lerp(uAmb.value, 0.25) };

// ---------- Oyunun Birebir H.gece Aydınlatması (main.js satır 297, 302, 312) ----------
const hemi = new THREE.HemisphereLight('#5fa3bc', '#1c2a2a', 1.9);
const ay = new THREE.DirectionalLight('#a4e4f0', 3.9);
ay.position.set(-13, 11.5, -2.2).multiplyScalar(1.6);
ay.castShadow = true;
ay.shadow.mapSize.set(1536, 1536);
Object.assign(ay.shadow.camera, { left: -14.5, right: 14.5, top: 14.5, bottom: -14.5, near: 1, far: 52 });
ay.shadow.bias = -0.0005;
ay.shadow.normalBias = 0.02;

const dolgu = new THREE.DirectionalLight('#86a6d0', 1.7);
dolgu.position.set(10, 12, 14);
scene.add(hemi, ay, ay.target, dolgu);

const L = [];
const isik = (x, y, z, c, i, d = 5, vol = 0.5) => {
  const l = new THREE.PointLight(c, i, d, 1.7);
  l.position.set(x, y, z);
  l.userData = { i, vol, k: 1 };
  scene.add(l);
  L.push(l);
  return l;
};
const hale = (x, y, z, c, i, vol = 0.5) => {
  L.push({ position: V(x, y, z), color: new THREE.Color(c), userData: { i, vol, k: 1 }, intensity: 0 });
};

// Oyunun gerçek sade=1 + H.gece Sinema ayarları (patlayan bloom yok, doğal oyun kontrastı!)
const GECE_EXP = 1.15 * 1.12;
function sinemaOyunAyarla() {
  for (const p of [film.fog, film.dof, film.fin]) p.uniforms.sade.value = 1;
  film.fog.uniforms.fogA.value.set('#16414e');
  film.fog.uniforms.fogB.value.set('#0a2129');
  film.fog.uniforms.dens.value = 0.02 * 0.55;
  film.fog.uniforms.scat.value = 0.012;
  film.fog.uniforms.deniz.value = 0.55;
  film.fog.uniforms.dis.value = 0.92;

  film.hac.uniforms.sis.value = 0.16 * 0.7;
  film.hac.uniforms.ay.value.set('#6fc4d0');
  film.hac.uniforms.amb.value.set('#0f2a33');

  film.dof.uniforms.amt.value = 0.18;

  film.fin.uniforms.exposure.value = GECE_EXP;
  film.fin.uniforms.bloom.value = 0.5 * 0.55; // 0.275 — oyunla birebir temiz parlama!
  film.fin.uniforms.sat.value = 1.05;
  film.fin.uniforms.lift.value.set(0, 0.006 * 1.6, 0.01 * 1.6);
  film.fin.uniforms.gain.value.set(1.07, 1.0, 0.92);
  film.fin.uniforms.uzk.value = 1.0;
  film.fin.uniforms.kes.value = 0.8;
}
sinemaOyunAyarla();

// ---------- Dokular & Malzemeler (main.js ile Birebir Aynı + sade=1 Ölçekleri!) ----------
const TL = new THREE.TextureLoader();
const set = (t, srgb) => {
  t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
const tex = (n, srgb = true) => set(TL.load(`/doku/${n}.png`), srgb);
const M = {};
['ahsap', 'ahsap_dik', 'boyali', 'guverte', 'tas', 'parke', 'kiremit', 'siva', 'sac', 'beton', 'ot', 'demir', 'kabuk', 'tugla', 'kilim', 'sade_cati', 'sade_duvar', 'sade_ahsap', 'sade_tas']
  .forEach((n) => {
    M[n] = new THREE.MeshStandardMaterial({ map: tex(n), normalMap: tex(n + '_n', false), roughnessMap: tex(n + '_r', false), normalScale: new THREE.Vector2(1, -1) });
  });
M.sac.metalness = 0.3;
for (const [n, k] of [['ahsap', 1.45], ['ahsap_dik', 1.5], ['tas', 1.35], ['siva', 1.25], ['boyali', 1.3], ['guverte', 1.3]]) M[n].color.setScalar(k);
M.kiremit.roughness = 1.35; M.kiremit.color.set('#ffd9c4').multiplyScalar(1.25);
const flat = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, ...o });
Object.assign(M, {
  bakir: flat('#b5622c', { metalness: 0.8, roughness: 0.28 }),
  porselen: flat('#cfc8b4', { roughness: 0.25 }),
  kirmizi: flat('#b3261e', { emissive: '#5a0c08' }),
  halat: flat('#6f5a3c'),
  cam: flat('#0b141a', { roughness: 0.08 }),
  cay: flat('#c2440f', { emissive: '#d84a0c', emissiveIntensity: 1.1, roughness: 0.08 }),
  bardakcam: flat('#dfe9e4', { transparent: true, opacity: 0.45, roughness: 0.05 }),
  altin: flat('#a8823c', { metalness: 0.7, roughness: 0.35 }),
});
// main.js sade=1 birebir ışık malzemeleri (patlama yok!)
M.pencere = new THREE.MeshBasicMaterial({ map: tex('pencere'), color: new THREE.Color().setScalar(1.7 * 0.85) });
M.pencere.map.minFilter = THREE.LinearMipmapLinearFilter;
M.ampul = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.9, 1.2).multiplyScalar(0.5) });
M.ampul2 = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.35, 0.5).multiplyScalar(0.45) });
M.fenerisik = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.8, 2.2).multiplyScalar(0.6) });
M.sicak = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.15, 0.42).multiplyScalar(1.7 * 0.62) });
for (const [n, c, m] of [['sac_mavi', '#6fb4e0', 0.25], ['sac_yesil', '#7fd098', 0.25], ['sac_pas', '#e8915a', 0.2]]) {
  M[n] = M.sac.clone(); M[n].color.set(c).multiplyScalar(1.15); M[n].metalness = m;
}
M.cati = M.sac_yesil; M.temel = M.sade_tas; M.duvar = M.sade_duvar;
M.cerceve = flat('#5a3c26', { roughness: 0.9 }); M.kapi = flat('#7a4a2a', { roughness: 0.85 }); M.cam2 = flat('#22323a', { roughness: 0.3 });
M.kir_cati = M.sade_cati.clone(); M.kir_cati.color.set('#a8584a');
for (const [n, k, c] of [['cati_koyu', 'sade_cati', '#7c4a42'], ['cati_bakir', 'sade_cati', '#b8704a'], ['cati_pas', 'sade_cati', '#8d7160'], ['duvar0', 'sade_duvar', '#fff4e0'], ['duvar1', 'sade_duvar', '#d8906c'], ['duvar2', 'sade_duvar', '#8fb4bc'], ['duvar3', 'sade_duvar', '#e2bd6e'], ['duvar4', 'sade_duvar', '#a3bd92']]) {
  M[n] = M[k].clone(); M[n].color.set(c);
}
OY.forEach((o, i) => { const m = M['cati' + i] = M.sade_cati.clone(); m.color.set(o.c).multiplyScalar(1.05); m.emissive.set(o.c).multiplyScalar(0.1); });
for (const [n, c, b] of [['detay', '#ffffff', 1], ['kiremit', '#b0604e', 0.55], ['cati', '#b0604e', 0.55], ['kir_cati', '#b0604e', 0.55], ['cati_koyu', '#87503f', 0.55], ['cati_bakir', '#bb7850', 0.55], ['duvar', '#e9dfca', 0.62], ['govde', '#e9dfca', 0.62], ['duvar0', '#ece2cd', 0.62], ['duvar1', '#cf9070', 0.62], ['duvar2', '#93b3b8', 0.62], ['duvar3', '#dcbc72', 0.62], ['duvar4', '#a6bc94', 0.62]]) {
  const m = M['z_' + n] = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
  m.color.set(c).multiplyScalar(1.12 / b);
}
Object.assign(M, {
  kubbe: flat('#6f8790', { roughness: 0.6 }), kapi2: flat('#c96a2c', { roughness: 0.7 }),
  yunus: flat('#a9bfca', { roughness: 0.3 }), tente1: flat('#b5402f', { roughness: 0.9 }),
  tente2: flat('#e0d3b4', { roughness: 0.9 }), lahana: flat('#6d9a78', { roughness: 0.9 }),
  misir: flat('#9ab04c', { roughness: 0.9 }), toprak: flat('#57402c', { roughness: 1 }),
  cicek: flat('#cf7fa8', { roughness: 0.9 }), tabela: flat('#2c6248', { roughness: 0.8 }),
  far: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.25, 0.85) }),
  stop: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 0.1, 0.06) }),
  bal: flat('#d98a14', { emissive: '#c46a08', emissiveIntensity: 0.55, roughness: 0.15 }),
  yaprak: flat('#4f8a3a'), balik: flat('#9fb4bd', { metalness: 0.4, roughness: 0.3 }), saman: flat('#b8934a', { roughness: 1 }),
});
const DUZ = new Set([M.cerceve, M.kapi, M.cam2, M.sicak, M.fenerisik, M.bal, M.yaprak, M.balik, M.saman, M.altin, M.kirmizi, M.pencere, M.ampul, M.cay, M.porselen, M.bakir]);

// ---------- OYUNUN BİREBİR DENİZİ (main.js satır 78-83, uS=1.0) + BELİRGİN YAĞMUR DAMLASI HALKALARI! ----------
const RVS = 'uniform mat4 textureMatrix; varying vec4 q; varying vec3 w; void main(){ q=textureMatrix*vec4(position,1.); vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }';
const deniz = new Reflector(new THREE.PlaneGeometry(130, 130), {
  textureWidth: 640, textureHeight: 360, clipBias: 0.001, multisample: 0,
  shader: {
    name: 'ayna',
    uniforms: {
      color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
      uTime: { value: 0 }, uRain: { value: 1 }, uS: { value: 1 },
      uFog: { value: new THREE.Color('#16414e') }, uAy: { value: new THREE.Color('#4fa9b5') }, tN: { value: null },
    },
    vertexShader: RVS,
    fragmentShader: `uniform sampler2D tDiffuse,tN; uniform float uTime,uRain,uS; uniform vec3 uFog,uAy; varying vec4 q; varying vec3 w; ${NOISE}
      // Minik, ince, gerçekçi yağmur damlası halkaları (büyük daire yok, oyunun sakin denizine uyumlu!)
      float damlaHalka(vec2 p, float spd){
        vec2 i=floor(p), f=fract(p)-.5;
        float ph=uTime*spd+h21(i)*13.7;
        float cyc=floor(ph);
        float t=fract(ph);
        float aktif=step(.68,h21(i+cyc*17.31));
        vec2 o=(vec2(h21(i+cyc*3.7+3.),h21(i+cyc*5.3+9.))-.5)*.46;
        float r=length(f-o);
        float halka=smoothstep(.030,0.,abs(r-t*.30))*(1.-t)*(1.-t);
        float vurus=smoothstep(.045,0.,r)*(1.-smoothstep(0.,.14,t))*.85;
        return aktif*(halka*.95+vurus);
      }
      vec3 S(vec2 o){ return min(texture2D(tDiffuse,q.xy/q.w+o).rgb,vec3(1.6)); }
      ${KIYI}
      // Pürüzsüz, çizgi çizgi olmayan doğal Karadeniz dalgası (masa inerken açık körfezde sıfır yatay tarama bandı!)
      float dal(vec2 p,float t){ return fbm(p*vec2(.52,.92)+vec2(t,-t*.8))*.60+vn(p*vec2(1.4,2.4)+vec2(-t*1.2,t))*.28+vn(p*vec2(2.8,4.4)+vec2(t*1.7,t*1.2))*.12; }
      void main(){
        vec2 p=mix(w.xz, floor(w.xz*30.)/30., 0.18); float t=uTime*mix(.3,.17,uS);
        vec2 e=vec2(p.x-p.y,p.x+p.y)*.7071;
        float a=dal(e,t),ax=dal(e+vec2(.12,0.),t)-a,ay=dal(e+vec2(0.,.12),t)-a;
        vec2 of=vec2(ax*.08,(a-.5)*.028+ay*.13);
        vec3 c=(S(of)+S(of+vec2(0.,.007))+S(of+vec2(0.,.014)))/3.;
        float k=-kiyi(w.xz);
        float sig=exp(-max(k,0.)*.55);
        vec3 o=mix(uFog*.05,uAy*vec3(.10,.20,.19),sig*.75)*mix(.55+a*.85,.8+a*.36,uS)+c*(.72+a*.32)*mix(1.,.8,uS);
        float gl=smoothstep(.022,.065,-ay+ax*.45)*smoothstep(.45,.66,a);
        float yol=exp(-pow((e.x+5.5)*.16,2.))*.85+.14;
        o+=uAy*gl*yol*mix(.65,.11,uS);
        float cr=smoothstep(.71,.78,a); o+=uAy*cr*mix(.18,.04,uS);
        // Minik, zarif yağmur damlası halkaları (w.xz * 3.2 & 4.6 -> gerçek ince damla boyutu!)
        float suMaske=smoothstep(.06,.34,k);
        float r1=damlaHalka(w.xz*3.2, 1.32);
        float r2=damlaHalka(w.xz*4.6+vec2(13.7,8.4), 1.62);
        o+=(r1*.85+r2*.65)*suMaske*uRain*(uAy*.34+c*.34+vec3(.05,.11,.13));
        float kp=vn(p*1.5+t*2.)*.24+.1*sin(uTime*1.1+vn(p*.7)*6.);
        float f2=(step(k,.1+kp)*step(.28,vn(p*5.+t*2.6))+step(abs(k-.62-.2*sin(uTime*.7+vn(p*.4)*5.)),.05)*step(.5,vn(p*3.+t))*.6);
        o+=uAy*(f2*.4)*mix(1.,.45,uS);
        gl_FragColor=vec4(o,1.);
      }`,
  },
});
deniz.rotation.x = -PI / 2;
deniz.position.y = -1.08;
deniz.material.uniforms.tN.value = M.parke.normalMap;
scene.add(deniz);
// Perde ve havadaki masa asla deniz yansımasına girmesin (Horon adası ve masa inişinde sıfır beyaz leke / çizgi bug'ı!)
let perdeGrupRef = null;
let masaRef = null;
let offlineRenderModu = false;
{
  const origBeforeRender = deniz.onBeforeRender;
  let yansimaSayac = 0;
  deniz.onBeforeRender = function (...args) {
    if ((++yansimaSayac & 1) === 0 && !durduruldu && !offlineRenderModu) return;
    const prevPerde = perdeGrupRef ? perdeGrupRef.visible : false;
    const prevMasa = masaRef ? masaRef.visible : false;
    const masaHavada = masaRef && masaRef.visible && masaRef.position.y > 1.55;
    if (perdeGrupRef) perdeGrupRef.visible = false;
    if (masaHavada) masaRef.visible = false;
    origBeforeRender.apply(this, args);
    if (perdeGrupRef) perdeGrupRef.visible = prevPerde;
    if (masaHavada) masaRef.visible = prevMasa;
  };
}

let kayitBoyut = null; // null = canlı ekran, { w, h, ad, bps } = 1080p / 4K kayıt modu
let kayitCanvas = null, kayitCtx = null;

function boyutAyarla() {
  if (kayitBoyut) {
    const { w, h } = kayitBoyut;
    film.cik = 1;
    // 4K'da iç sahne 2160p native (veya GPU rahatlığı için tam 1.0 native!)
    film.scale = 1;
    renderer.setSize(w, h, false);
    film.size(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    deniz.getRenderTarget().setSize(Math.min(1280, (w / 3) | 0), Math.min(720, (h / 3) | 0));
    return;
  }
  const w = innerWidth, h = innerHeight;
  if (!w || !h) return;
  film.cik = Math.min(Math.max(1, devicePixelRatio), 1080 / h);
  film.scale = Math.min(film.cik, 960 / h);
  renderer.setSize(Math.round(w * film.cik), Math.round(h * film.cik), false);
  film.size(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  deniz.getRenderTarget().setSize(Math.max(240, film.ow / 3 | 0), Math.max(135, film.oh / 3 | 0));
}
addEventListener('resize', boyutAyarla);
boyutAyarla();

// ---------- Yardımcılar ----------
const kova = new Map();
let hedef = kova;
const koy = (g, m, mx4, uv = 1) => {
  if (!hedef.has(m)) hedef.set(m, []);
  const q = g.clone();
  for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k) && !(k === 'color' && m.vertexColors)) q.deleteAttribute(k);
  if (uv !== 1 && !DUZ.has(m)) {
    const u = q.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * uv, u.getY(i) * uv);
  }
  hedef.get(m).push(q.applyMatrix4(mx4));
};
const mx = (x, y, z, ry = 0, k = 1, rx = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')), V(k, k, k));
const kutu = (x, y, z, a, b, c, m, ry = 0) => {
  const g = new THREE.BoxGeometry(a, b, c), u = g.attributes.uv, n = g.attributes.normal, p = g.attributes.position;
  for (let i = 0; i < u.count; i++) {
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
    u.setXY(i, (nx > 0.5 ? p.getZ(i) : p.getX(i)) / 3, -(ny > 0.5 ? -p.getZ(i) : p.getY(i)) / 3);
  }
  koy(g, m, mx(x, y, z, ry));
};
const ekle = (g, m, x, y, z, o = {}) => {
  const e = new THREE.Mesh(g, m);
  e.position.set(x, y, z);
  e.rotation.set(o.rx || 0, o.ry || 0, 0, 'YXZ');
  e.castShadow = !!o.c;
  e.receiveShadow = o.r !== false;
  if (o.l) e.layers.set(1);
  (o.grup || scene).add(e);
  return e;
};
const plane = (w, h, su, sv) => {
  const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv;
  for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * su, (1 - u.getY(i)) * sv);
  return g;
};
const buhar = (x, y, z, w, h, col, k, sp = 0.5) => {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uT, c: { value: new THREE.Color(col) }, k: { value: k }, s: { value: V(w, h, sp) } },
      vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 v; uniform float uT,k; uniform vec3 c,s; ${NOISE} void main(){ vec2 p=floor(v*s.xy*40.)/(s.xy*40.); p.x+=p.y*p.y*.22-.04; float wd=.08+p.y*.3; float n=fbm(vec2(p.x*5.,p.y*4.-uT*s.z)); float a=smoothstep(wd,0.,abs(p.x-.5)+(n-.5)*.35*(.25+p.y))*smoothstep(1.,.25,p.y)*smoothstep(0.,.05,p.y); gl_FragColor=vec4(c*a*k*(.4+n),1.); }`,
    }),
  );
  m.position.set(x, y + h / 2, z); m.rotation.y = PI / 4; m.renderOrder = 5; scene.add(m);
  return m;
};

// ---------- Doğal Yağmur Çizgileri (Oyunla Birebir sade=1 Yoğunluğu, Yüzeyde Perspektifli Halkalar!) ----------
{
  const n = 520, rp = new Float32Array(n * 6), re = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const a = R() * 34 - 17, b = R() * 10, c = R() * 34 - 17;
    rp.set([a, b, c, a, b, c], i * 6);
    re.set([0, 1], i * 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  g.setAttribute('e', new THREE.BufferAttribute(re, 1));
  const y = new THREE.LineSegments(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT, uRain, uAmb },
    vertexShader: 'attribute float e; uniform float uT; varying float a; void main(){ vec3 p=position; p.y=mod(p.y-uT*(9.5+fract(p.x*7.7)*3.8),10.)-1.08; p.y+=e*.44; p.x+=e*.05; a=e; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }',
    fragmentShader: 'uniform vec3 uAmb; uniform float uRain; varying float a; void main(){ gl_FragColor=vec4(uAmb*(.08+a*.38)*uRain,1.); }',
  }));
  y.frustumCulled = false; y.layers.set(1); y.renderOrder = 6;
  scene.add(y);
}

// ---------- Gökyüzünden İnecek RizePOLY Oyun Masası + Gerçekçi Çok Katmanlı İniş Efekti ----------
const MASA_HEDEF = V(0.72, 1.28, 0.72);
const KOTO_ON_DUNYA = piyonNokta(0, 0, 0, 1).clone().add(MASA_HEDEF); // (6.57, 1.308, 6.57) — sıfır kamera atlaması için tam dünya koordinatı!
const masa = new THREE.Group();
masa.position.set(MASA_HEDEF.x, 11.5, MASA_HEDEF.z);
masa.visible = false;
scene.add(masa);
masaRef = masa;

// Oyunla birebir masa üstü sıcak ışığı (main.js satır 86: i=9, d=6.5, vol=0 — masa inince yumuşak açılır!)
const masaSpot = isik(MASA_HEDEF.x, MASA_HEDEF.y + 2.6, MASA_HEDEF.z, '#ffd2a0', 0, 6.5, 0);

// 1) Masa formuna birebir oturan kare basınç & türbülans şok dalgası (ucuz düz daire yerine gerçekçi hava/sis dalgası!)
const sokGeo = new THREE.PlaneGeometry(24, 24);
sokGeo.rotateX(-PI / 2);
const sokU = { uP: { value: 0 }, uOp: { value: 0 }, uT };
const sokMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: sokU,
  vertexShader: 'varying vec2 v; void main(){ v=(uv-.5)*24.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec2 v; uniform float uP,uOp,uT; ${NOISE}
    void main(){
      if(uOp<.002) discard;
      // Yuvarlatılmış kare SDF (tahtanın 4 kenarından dışa doğru basınç dalgası!)
      vec2 q=abs(v)-vec2(5.85);
      float sd=length(max(q,0.))+min(max(q.x,q.y),0.)-.35;
      float n=fbm(v*.55+vec2(uT*.6,-uT*.4));
      float front=uP*6.2;
      float dalga=smoothstep(.85,0.,abs(sd-front+(n-.5)*1.05))*(1.-uP*.55);
      float icSis=smoothstep(front+.6,front-2.8,sd)*smoothstep(-1.4,.2,sd)*(.45+.75*n)*(1.-uP);
      float a=(dalga*.72+icSis*.58)*uOp;
      vec3 col=mix(vec3(.42,.74,.84), vec3(.95,.84,.62), dalga*.42);
      gl_FragColor=vec4(col*a, a);
    }`,
});
const sokHalka = new THREE.Mesh(sokGeo, sokMat);
sokHalka.position.set(MASA_HEDEF.x, MASA_HEDEF.y - 0.06, MASA_HEDEF.z);
sokHalka.renderOrder = 7;
scene.add(sokHalka);

// 2) Karadeniz yüzeyinde (y = -1.03) masanın hava basıncıyla yayılan deniz dalgası halkası
const suSokGeo = new THREE.PlaneGeometry(26, 26);
suSokGeo.rotateX(-PI / 2);
const suSokMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: sokU,
  vertexShader: 'varying vec2 v; void main(){ v=(uv-.5)*26.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec2 v; uniform float uP,uOp,uT; ${NOISE}
    void main(){
      if(uOp<.002) discard;
      vec2 q=abs(v)-vec2(6.0);
      float sd=length(max(q,0.))+min(max(q.x,q.y),0.)-.5;
      float n=vn(v*.9+uT*1.2);
      float r1=smoothstep(.55,0.,abs(sd-uP*7.2+(n-.5)*.6));
      float r2=smoothstep(.45,0.,abs(sd-max(0.,uP-.16)*6.4+(n-.5)*.5))*.55;
      float a=(r1+r2)*uOp*(1.-uP*.4)*.55;
      gl_FragColor=vec4(vec3(.55,.88,.94)*a, a);
    }`,
});
const suSokHalka = new THREE.Mesh(suSokGeo, suSokMat);
suSokHalka.position.set(MASA_HEDEF.x, -1.03, MASA_HEDEF.z);
suSokHalka.renderOrder = 6;
scene.add(suSokHalka);

// 3) Masanın 4 kenarından savrulup yükselen 28 adet hacimli sis/toz bulutu (billboard fbm bulutları!)
const sisBulutGrup = new THREE.Group();
sisBulutGrup.position.set(MASA_HEDEF.x, MASA_HEDEF.y - 0.12, MASA_HEDEF.z);
sisBulutGrup.visible = false;
scene.add(sisBulutGrup);

const bulutMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { uOp: { value: 0 }, uT },
  vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec2 v; uniform float uOp,uT; ${NOISE}
    void main(){
      vec2 q=(v-.5)*2.;
      float r=length(q);
      float n=fbm(v*3.4+vec2(uT*.35,-uT*.2));
      float m=smoothstep(1.,.12,r+(n-.5)*.58)*(.55+.65*n);
      float a=m*uOp;
      if(a<.005) discard;
      vec3 col=mix(vec3(.36,.58,.66), vec3(.84,.88,.86), n*.65);
      gl_FragColor=vec4(col, a*.46);
    }`,
});
const bulutGeo = new THREE.PlaneGeometry(2.6, 1.9);
const sisBulutlar = [];
for (let i = 0; i < 28; i++) {
  const kenar = i % 4;
  const f = ((Math.floor(i / 4) + 0.5) / 7) * 2 - 1;
  const K = 6.35;
  const bx = kenar === 0 ? f * K : kenar === 1 ? K : kenar === 2 ? -f * K : -K;
  const bz = kenar === 0 ? K : kenar === 1 ? -f * K : kenar === 2 ? -K : f * K;
  const dir = V(bx, 0, bz).normalize();
  const mesh = new THREE.Mesh(bulutGeo, bulutMat);
  mesh.position.set(bx, 0, bz);
  mesh.rotation.y = PI / 4;
  mesh.renderOrder = 8;
  sisBulutGrup.add(mesh);
  sisBulutlar.push({
    mesh, bx, bz, dx: dir.x, dz: dir.z,
    hiz: 2.4 + R() * 2.1,
    yuk: 0.75 + R() * 0.95,
    olcek: 0.78 + R() * 0.65,
  });
}

// Koto yere yumuşak indiğinde çıkan yumuşak radyal sis/puf halkası (sert beyaz daire değil!)
const kotoInisGeo = new THREE.PlaneGeometry(1.15, 1.15);
kotoInisGeo.rotateX(-PI / 2);
const kotoInisU = { uOp: { value: 0 }, uProg: { value: 0 } };
const kotoInisMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: kotoInisU,
  vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'varying vec2 v; uniform float uOp,uProg; void main(){ float r=length(v-.5)*2.; float ring=smoothstep(.24,0.,abs(r-(.22+uProg*.58)))*smoothstep(1.,.65,r); float core=smoothstep(.45,0.,r)*(1.-uProg)*.35; gl_FragColor=vec4(vec3(.72,.92,.96), (ring+core)*uOp); }',
});
const kotoInisHalka = new THREE.Mesh(kotoInisGeo, kotoInisMat);
masa.add(kotoInisHalka);

// ---------- 3D Dalgalanan Kırmızı Kadife Tiyatro Perdesi ----------
const perdeGrup = new THREE.Group();
perdeGrup.position.set(0, 0, -2.8);
camera.add(perdeGrup);
perdeGrupRef = perdeGrup;

const perdeMat = new THREE.MeshStandardMaterial({ color: '#8f0d1b', emissive: '#350409', emissiveIntensity: 0.72, roughness: 0.86, metalness: 0.04, side: THREE.DoubleSide });
const altinMat = new THREE.MeshStandardMaterial({ color: '#b5842a', emissive: '#47300a', emissiveIntensity: 0.55, roughness: 0.48, metalness: 0.55 });

function perdeKanatOlustur(yon) {
  const g = new THREE.PlaneGeometry(1.65, 1.80, 36, 18);
  const mesh = new THREE.Mesh(g, perdeMat);
  mesh.userData.basePos = new Float32Array(g.attributes.position.array);
  mesh.userData.yon = yon;
  const serit = new THREE.Mesh(new THREE.BoxGeometry(0.026, 1.80, 0.026), altinMat);
  serit.position.x = yon < 0 ? 0.81 : -0.81;
  mesh.add(serit);
  mesh.userData.serit = serit;
  return mesh;
}
const solKanat = perdeKanatOlustur(-1);
const sagKanat = perdeKanatOlustur(1);
solKanat.position.set(-0.80, 0, 0);
sagKanat.position.set(0.80, 0, 0);

const valansMesh = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.16, 0.06), perdeMat);
valansMesh.position.set(0, 0.54, 0.06);
const valansSerit = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.022, 0.07), altinMat);
valansSerit.position.set(0, 0.46, 0.065);
perdeGrup.add(solKanat, sagKanat, valansMesh, valansSerit);

const perdeSpot = new THREE.PointLight('#ffcf84', 4.8, 3.6, 1.8);
perdeSpot.position.set(0, 0.15, 1.25);
perdeGrup.add(perdeSpot);

function perdeGuncelle(aciklik, t) {
  const e = aciklik * aciklik * (3 - 2 * aciklik);
  for (const kanat of [solKanat, sagKanat]) {
    const yon = kanat.userData.yon;
    const base = kanat.userData.basePos;
    const pos = kanat.geometry.attributes.position;
    const daralma = 1 - 0.52 * e;
    for (let i = 0; i < pos.count; i++) {
      const bx = base[i * 3], by = base[i * 3 + 1];
      const u = (bx + 0.825) / 1.65;
      const pileFrek = 14 + 10 * e;
      const zPile = Math.sin(u * pileFrek * PI + yon * 0.6) * (0.045 + 0.035 * e);
      const ruzgar = Math.sin(t * 2.0 + by * 2.4 + u * 5.0) * 0.012 * (1 - 0.4 * e);
      const altGecikme = (0.85 - by) * 0.14 * Math.sin(e * PI);
      pos.setXYZ(i, bx * daralma + yon * altGecikme, by, zPile + ruzgar);
    }
    pos.needsUpdate = true;
    kanat.geometry.computeVertexNormals();
    // Altın şerit perdenin daralan ve eğilen iç kenarına baştan sona 100% yapışık kalır!
    if (kanat.userData.serit) {
      const egim = 0.14 * Math.sin(e * PI);
      const ortaGecikme = 0.85 * egim;
      kanat.userData.serit.position.x = -yon * (0.825 * daralma - 0.012) + yon * ortaGecikme;
      kanat.userData.serit.position.z = 0.032;
      kanat.userData.serit.rotation.z = yon * Math.atan(egim);
    }
    kanat.position.x = yon * (0.80 + 1.15 * e);
  }
  valansMesh.position.y = 0.54 + 0.36 * e;
  valansSerit.position.y = 0.46 + 0.36 * e;
  perdeSpot.intensity = 4.8 * (1 - e);
  perdeGrup.visible = e < 0.995;
}

// ---------- Web Audio: Fırtına + Su Altı Tulum Fonu (Masa İnince Bıçak Gibi Kesilir!) + Gök Gürültüsü + Koto ----------
const TULUM_SES_URL = '/ses/tulum.mp3';
let audioCtx = null, audioDest = null, firtinaGain = null, kotoBuf = null;
let tulumBuf = null, tulumSrc = null, tulumGain = null;

function sesSistemiKur() {
  if (audioCtx) return;
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  audioDest = audioCtx.createMediaStreamDestination();
  const master = audioCtx.createGain();
  master.gain.value = 0.88;
  master.connect(audioCtx.destination);
  master.connect(audioDest);

  firtinaGain = audioCtx.createGain();
  firtinaGain.gain.value = 0.08;
  firtinaGain.connect(master);

  const bufLen = audioCtx.sampleRate * 4;
  const buf = audioCtx.createBuffer(1, bufLen, audioCtx.sampleRate);
  const d = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < bufLen; i++) {
    const w = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + w * 0.029;
    b1 = 0.985 * b1 + w * 0.032;
    b2 = 0.950 * b2 + w * 0.048;
    d[i] = (b0 + b1 + b2 + w * 0.09) * 0.8;
  }

  const rainSrc = audioCtx.createBufferSource();
  rainSrc.buffer = buf; rainSrc.loop = true;
  const rainFlt = audioCtx.createBiquadFilter();
  rainFlt.type = 'bandpass'; rainFlt.frequency.value = 1800; rainFlt.Q.value = 0.65;
  const rainG = audioCtx.createGain(); rainG.gain.value = 0.45;
  rainSrc.connect(rainFlt).connect(rainG).connect(firtinaGain);
  rainSrc.start();

  const windSrc = audioCtx.createBufferSource();
  windSrc.buffer = buf; windSrc.loop = true;
  const windFlt = audioCtx.createBiquadFilter();
  windFlt.type = 'lowpass'; windFlt.frequency.value = 280; windFlt.Q.value = 3.2;
  const lfo = audioCtx.createOscillator();
  lfo.frequency.value = 0.2;
  const lfoG = audioCtx.createGain(); lfoG.gain.value = 125;
  lfo.connect(lfoG).connect(windFlt.frequency);
  lfo.start();
  const windG = audioCtx.createGain(); windG.gain.value = 0.65;
  windSrc.connect(windFlt).connect(windG).connect(firtinaGain);
  windSrc.start();

  sesSistemiKur.master = master;
  sesSistemiKur.buf = buf;

  (async () => {
    try {
      const r = await fetch('/ses/koto_merhaba_studyo.mp3');
      if (r.ok) kotoBuf = await audioCtx.decodeAudioData(await r.arrayBuffer());
    } catch {}
    if (TULUM_SES_URL) {
      try {
        const tr = await fetch(TULUM_SES_URL);
        if (tr.ok) {
          tulumBuf = await audioCtx.decodeAudioData(await tr.arrayBuffer());
          if (oynuyor && sure < MASA_INIS_BIT && !tulumSrc) tulumBaslat();
        }
      } catch {}
    }
  })();
}

// Su altı boğuk (24dB/oct çift low-pass + sıcak alt gövde + akıntı LFO + derin yankı) tulum fon müziği
function tulumBaslat() {
  tulumKes(true);
  if (!audioCtx || !sesSistemiKur.master || !tulumBuf) return;
  const now = audioCtx.currentTime;
  const src = audioCtx.createBufferSource();
  src.buffer = tulumBuf;
  src.loop = true;

  // Çift kademeli su altı boğuklaştırma filtresi (tulumun keskin tizlerini suyun altına gömer ama melodi net duyulur!)
  const lp1 = audioCtx.createBiquadFilter();
  lp1.type = 'lowpass'; lp1.frequency.value = 540; lp1.Q.value = 2.0;
  const lp2 = audioCtx.createBiquadFilter();
  lp2.type = 'lowpass'; lp2.frequency.value = 680; lp2.Q.value = 0.85;
  const lowWarm = audioCtx.createBiquadFilter();
  lowWarm.type = 'lowshelf'; lowWarm.frequency.value = 240; lowWarm.gain.value = 5.0;

  // Su altı derinlik dalgalanması (yavaş nefes alan kesim frekansı)
  const suLfo = audioCtx.createOscillator();
  suLfo.frequency.value = 0.18;
  const suLfoG = audioCtx.createGain(); suLfoG.gain.value = 90;
  suLfo.connect(suLfoG).connect(lp1.frequency);
  suLfo.start(now);

  // Su altı derin yankı (cavern/submerged tail)
  const delay = audioCtx.createDelay(0.45);
  delay.delayTime.value = 0.21;
  const fb = audioCtx.createGain(); fb.gain.value = 0.36;
  const wet = audioCtx.createGain(); wet.gain.value = 0.42;
  delay.connect(fb).connect(delay);

  const g = audioCtx.createGain();
  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(1.18, now + 2.0);

  src.connect(lp1).connect(lp2).connect(lowWarm);
  lowWarm.connect(g);
  lowWarm.connect(delay).connect(wet).connect(g);
  g.connect(sesSistemiKur.master);
  src.start(now);

  tulumSrc = src;
  tulumGain = g;
}

// Masa gökten yere vurduğunda tulum sesini bıçak gibi (0.08 sn) keser!
function tulumKes(hemen = false) {
  if (!tulumSrc) return;
  const src = tulumSrc;
  const g = tulumGain;
  tulumSrc = null;
  tulumGain = null;
  try {
    if (audioCtx && g) {
      const now = audioCtx.currentTime;
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + (hemen ? 0.02 : 0.08));
      src.stop(now + (hemen ? 0.03 : 0.10));
    } else {
      src.stop();
    }
  } catch {}
}

function gokGurultusuCal(siddet = 1.0) {
  if (!audioCtx || !sesSistemiKur.master) return;
  const now = audioCtx.currentTime;
  const src = audioCtx.createBufferSource();
  src.buffer = sesSistemiKur.buf;
  const flt = audioCtx.createBiquadFilter();
  flt.type = 'lowpass';
  flt.frequency.setValueAtTime(240 * siddet, now);
  flt.frequency.exponentialRampToValueAtTime(38, now + 2.7);
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(0.95 * siddet, now + 0.08);
  g.gain.exponentialRampToValueAtTime(0.001, now + 2.8);
  src.connect(flt).connect(g).connect(sesSistemiKur.master);
  src.start(now);
  src.stop(now + 2.9);
}

function masaInisDarbesiCal() {
  if (!audioCtx || !sesSistemiKur.master) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(125, now);
  osc.frequency.exponentialRampToValueAtTime(28, now + 0.9);
  g.gain.setValueAtTime(0.95, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
  osc.connect(g).connect(sesSistemiKur.master);
  osc.start(now);
  osc.stop(now + 1.25);
  gokGurultusuCal(1.1);
}

function kotoMerhabaCal() {
  if (!audioCtx || !sesSistemiKur.master || !kotoBuf) return;
  const now = audioCtx.currentTime;
  // Başlangıçtaki sessiz boşluğu otomatik atla -> "Merhabalar" tam zamanında girer!
  const ch = kotoBuf.getChannelData(0);
  let basSec = 0;
  for (let i = 0; i < ch.length; i++) {
    if (Math.abs(ch[i]) > 0.015) { basSec = Math.max(0, i / kotoBuf.sampleRate - 0.04); break; }
  }
  const kalan = Math.max(0.5, kotoBuf.duration - basSec);
  if (firtinaGain) {
    firtinaGain.gain.setTargetAtTime(0.08, now, 0.18);
    firtinaGain.gain.setTargetAtTime(0.18, now + kalan + 0.35, 0.45);
  }
  const src = audioCtx.createBufferSource();
  src.buffer = kotoBuf;
  const g = audioCtx.createGain();
  g.gain.value = 1.25;
  src.connect(g).connect(sesSistemiKur.master);
  src.start(now, basSec);
}

// Kamera "O" harfinin içinden geriye uçarken derin sinematik hava geçişi (Harry Potter logo whoosh!)
function logoUcusSesiCal() {
  if (!audioCtx || !sesSistemiKur.master || !sesSistemiKur.buf) return;
  const now = audioCtx.currentTime;
  const src = audioCtx.createBufferSource();
  src.buffer = sesSistemiKur.buf;
  const flt = audioCtx.createBiquadFilter();
  flt.type = 'bandpass';
  flt.Q.value = 1.8;
  flt.frequency.setValueAtTime(160, now);
  flt.frequency.exponentialRampToValueAtTime(760, now + 0.9);
  flt.frequency.exponentialRampToValueAtTime(140, now + 2.6);
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(0.52, now + 0.65);
  g.gain.exponentialRampToValueAtTime(0.001, now + 2.8);
  src.connect(flt).connect(g).connect(sesSistemiKur.master);
  src.start(now);
  src.stop(now + 2.9);

  // Sıcak sinematik final akor nefesi (D2 + A2 + A3)
  for (const freq of [73.42, 110.0, 220.0]) {
    const osc = audioCtx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const og = audioCtx.createGain();
    og.gain.setValueAtTime(0.0001, now + 0.3);
    og.gain.linearRampToValueAtTime(freq < 120 ? 0.14 : 0.045, now + 1.8);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 5.2);
    osc.connect(og).connect(sesSistemiKur.master);
    osc.start(now + 0.25);
    osc.stop(now + 5.3);
  }
}

// ---------- Gerçek Rize Dünyası + Masa + 3 İkonik Köşe + Koto Kurulumu ----------
const fx = { dipTas: [], tAgac: [] };
let kotoRig = null, kotoMesh = null, kotoGolge = null, kotoMat = null, kotoYuz = null, kotoYuzRenk = null;
let kose = null;
const koseIsiklar = [], koseBuharlar = [];
let sahneHazir = false;

async function sahneKur() {
  const loader = new GLTFLoader();
  const [a, b, c2, c3, c4, c5, zg, tb, tk] = await Promise.all([
    loader.loadAsync('/models/sokak.glb'),
    loader.loadAsync('/models/tahta.glb'),
    loader.loadAsync('/models/tahta2.glb'),
    loader.loadAsync('/models/sade.glb'),
    loader.loadAsync('/models/koy.glb'),
    loader.loadAsync('/models/cevre.glb'),
    loader.loadAsync('/models/zengin.glb'),
    loader.loadAsync('/models/tahta_bina.glb'),
    loader.loadAsync('/models/tahta_kose.glb'),
    document.fonts.load('24px "Jersey 10"', 'ÇğışÖÜİçğıöü').catch(() => {}),
  ]);

  const bul = (n) => c5.scene.getObjectByName(n) ?? c4.scene.getObjectByName(n) ?? c3.scene.getObjectByName(n) ?? c2.scene.getObjectByName(n) ?? b.scene.getObjectByName(n) ?? a.scene.getObjectByName(n);
  const parca = (n, k, ov) => {
    const o = new THREE.Group();
    bul(n).traverse((c) => {
      if (c.isMesh) {
        const m = M[ov?.[c.material.name] ?? c.material.name] ?? M.demir;
        const g = c.geometry.clone();
        if (!DUZ.has(m)) {
          const u = g.attributes.uv;
          for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * k * 4 / 3, u.getY(i) * k * 4 / 3);
        }
        const e = new THREE.Mesh(g, m); e.castShadow = true; o.add(e);
      }
    });
    o.scale.setScalar(k);
    return o;
  };
  const kur = (n, x, y, z, ry = 0, k = 1, ov) => {
    const m = mx(x, y, z, ry, k);
    const zo = hedef !== kova || n === 'iskele' || n === 'fener' ? zg.scene.getObjectByName('Z_' + n) : null;
    if (zo) return void zo.traverse((c) => { if (!c.isMesh) return; const a2 = c.material.name.slice(2), w = ov?.[a2] ?? a2; koy(c.geometry, M['z_' + w] ?? M[w] ?? M.z_detay, m); });
    bul(n).traverse((c) => { if (c.isMesh) koy(c.geometry, M[ov?.[c.material.name] ?? c.material.name] ?? M.demir, m, k * 4 / 3); });
  };
  const kr = (i, n, lx, lz, k, dr = 0, ov) => { const [x, z] = yerel(i, lx, lz); kur(n, x, 0.02, z, kare(i).r * PI / 2 + dr, k, ov); };
  const tekM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
  tekM.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=vColor.rgb*step(1.01,max(vColor.r,max(vColor.g,vColor.b)));'); };
  const RENK = { ahsap: '#7a5232', ahsap_dik: '#5c3d27', temel: '#8b8980', duvar: '#d8c9a6' };
  const tek = (n, k, ov = {}) => {
    const arr = [];
    bul(n).traverse((c) => {
      if (!c.isMesh) return;
      const g = c.geometry.clone(), a2 = c.material.name, r = ov[a2] ?? RENK[a2], q = r ? new THREE.Color(r) : M[a2].color;
      const N = g.attributes.position.count, f = new Float32Array(N * 3);
      for (const i of Object.keys(g.attributes)) if (i !== 'position' && i !== 'normal') g.deleteAttribute(i);
      for (let i = 0; i < N; i++) q.toArray(f, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(f, 3));
      arr.push(g);
    });
    const m = new THREE.Mesh(mergeGeometries(arr), tekM);
    m.scale.setScalar(k); m.layers.set(1); m.receiveShadow = true;
    return m;
  };
  // main.js satır 287 ile birebir takalar (2. taka körfezde dolaşır!)
  fx.tak = [[0.08, 8.65, PI / 4], [40, 0, 0], [9.9, 5.4, -0.7], [-9.55, -1.63, 1.2]].map(([x, z, r], i) => {
    const o = new THREE.Group();
    a.scene.getObjectByName('taka').traverse((c) => {
      if (c.isMesh) {
        const g = c.geometry.clone(), u = g.attributes.uv;
        if (c.material.name !== 'pencere') for (let j = 0; j < u.count; j++) u.setXY(j, u.getX(j) * 0.36, u.getY(j) * 0.36);
        const e = new THREE.Mesh(g, M[c.material.name] ?? M.demir); e.castShadow = true; o.add(e);
      }
    });
    o.scale.setScalar(0.27); o.position.set(x, -1.0, z); o.rotation.y = r; scene.add(o);
    if (i === 0 || i === 3) isik(x, 0.3, z, '#ffb060', 3, 4, 0.8);
    return o;
  });
  for (const [x, z] of [[7.49, 1.34], [7.8, 1.04], [-0.58, 8.19]]) kur('kazik', x, -0.95, z, 0, 0.42);
  const tas = (x, y, z, k, mt = M.z_detay, rng = R) => {
    const zt = zg.scene.getObjectByName('Z_tas' + Math.floor(rng() * 4));
    if (zt) {
      let g; zt.traverse((c) => { if (c.isMesh) g = c.geometry; });
      return koy(g, mt, new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((rng() - 0.5) * 0.7, rng() * 6.28, (rng() - 0.5) * 0.7)), V(k * (1 + rng() * 0.3), k * (0.75 + rng() * 0.35), k * (0.85 + rng() * 0.3))));
    }
  };
  fx.canli = dunya({
    scene, M, R, uT, uRain, uAmb, uSu,
    olcu: (n) => { const bx = new THREE.Box3(); bul(n).traverse((c) => { if (c.isMesh) { c.geometry.computeBoundingBox(); bx.union(c.geometry.boundingBox); } }); const v = bx.getSize(V(0, 0, 0)); return (v.x + v.z) / 2; },
    kur, kr, parca, tek, kutu, ekle, plane, isik, hale, buhar, tex, set, yerel, kare, fx, tas, IC, S,
    hedefle: (m) => { hedef = m ?? kova; },
    koyTup: (c, r) => koy(new THREE.TubeGeometry(c, 30, r, 4), M.demir, new THREE.Matrix4()),
  });
  for (const [m, g] of kova) {
    const e = new THREE.Mesh(mergeGeometries(g), m);
    e.castShadow = m !== M.ampul && m !== M.bardakcam;
    e.receiveShadow = true;
    scene.add(e);
  }
  // Oyunun gerçek sade=1 ayarları: fener hafif, yağmurda ateşböceği kapalı!
  if (fx.fenerK) fx.fenerK.value = 0.35;
  if (fx.ates) fx.ates.value = 0;

  // RizePOLY Masası + 3 İkonik Köşe (Ormanlık Alan, Çay Festivali, Rize-Artvin Havalimanı) + Terk Edilmiş Evler
  await tahtaKur({ masa, M, plane, ekle });
  const bina = binaSistemi({ masa, glb: tb, M, OY });
  for (const [kId, sahip, sev] of [[3, 0, 2], [5, 1, 3], [9, 2, 2], [13, 3, 4], [19, 0, 3], [23, 1, 2]]) {
    bina.kur(kId, sahip, sev, false, false);
  }
  const koseIsik = (x, y, z, c, i, d = 5, vol = 0.5) => {
    const l = isik(x, y, z, c, 0, d, vol);
    l.userData.hedefI = i;
    koseIsiklar.push(l);
    return l;
  };
  const koseBuhar = (x, y, z, w, h, col, k, sp = 0.5) => {
    const m = buhar(x, y, z, w, h, col, k, sp);
    m.visible = false;
    koseBuharlar.push(m);
    return m;
  };
  kose = koseKur({ masa, glb: tk, M, isik: koseIsik, buhar: koseBuhar, MASA_POS: MASA_HEDEF, uT, ay, R, tex });

  // Gerçek Rigged Koto
  if (kotoDoku['./koto/piyon.png'] && kotoDoku['./koto/yuz.png']) {
    const bw = 2.04 * 168 / 486;
    const bh = 2.04 / Math.cos(0.615);
    kotoMat = new THREE.MeshBasicMaterial({
      map: TL.load(kotoDoku['./koto/piyon.png'], (t) => { t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.needsUpdate = true; }),
      side: THREE.DoubleSide, alphaTest: 0.45, toneMapped: false,
    });
    const face = TL.load(kotoDoku['./koto/yuz.png']);
    face.colorSpace = THREE.SRGBColorSpace;
    face.magFilter = THREE.LinearFilter;
    face.minFilter = THREE.LinearMipmapLinearFilter;
    face.anisotropy = 4;

    const poseGroups = {};
    for (const k of Object.keys(kotoDoku).sort()) {
      const mPoz = k.match(/^\.\/koto\/poz_([a-z]+)_\d+\.png$/);
      if (mPoz) {
        const pt = TL.load(kotoDoku[k]);
        pt.colorSpace = THREE.SRGBColorSpace;
        pt.magFilter = THREE.NearestFilter;
        (poseGroups[mPoz[1]] ??= []).push(pt);
      }
    }
    kotoRig = kotoIskeleti(kotoMat, bw, bh, face, poseGroups);
    kotoMesh = kotoRig.mesh;
    kotoMesh.castShadow = true;
    kotoMesh.visible = false;
    kotoGolge = piyonGolgesi();
    kotoGolge.visible = false;
    kotoYuz = kotoMesh.getObjectByName('KotoFace')?.material;
    kotoYuzRenk = kotoYuz?.color.clone();
    kotoMat.color.setScalar(1).lerp(hemi.color, 0.23).lerp(ay.color, 0.14);
    kotoYuz?.color.copy(kotoYuzRenk).multiply(kotoMat.color);
    masa.add(kotoMesh, kotoGolge);
  }

  // TÜM sahne meshlerinde frustumCulled = false -> kamera açısı dönerken ada, ev veya ağaç ASLA yanıp sönüp yok olmaz!
  scene.traverse((obj) => {
    if (obj.isMesh || obj.isInstancedMesh || obj.isPoints || obj.isLineSegments) {
      obj.frustumCulled = false;
    }
  });

  // GPU ÖN-DERLEME (WARM-UP): Masa, köşeler, Koto ve iniş sis bulutlarını yükleme sırasında GPU'ya derle ->
  // Böylece masa gökten inerken ve Koto çıkarken SIFIR donma / sıfır shader takılması yaşanır!
  masa.visible = true;
  masa.position.copy(MASA_HEDEF);
  if (kotoMesh) kotoMesh.visible = true;
  if (kotoGolge) kotoGolge.visible = true;
  sisBulutGrup.visible = true;
  sokU.uOp.value = 0.01;
  bulutMat.uniforms.uOp.value = 0.01;
  perdeGrup.visible = false;
  kameraPlaniUygula(20.5, 0.1);
  ay.shadow.autoUpdate = false;
  ay.shadow.needsUpdate = true;
  renderer.compile(scene, camera);
  film.render(scene, camera, 0.1, 22, ay);
  // Başlangıç haline geri al
  masa.visible = false;
  masa.position.set(MASA_HEDEF.x, 11.5, MASA_HEDEF.z);
  if (kotoMesh) kotoMesh.visible = false;
  if (kotoGolge) kotoGolge.visible = false;
  sisBulutGrup.visible = false;
  sokU.uOp.value = 0;
  bulutMat.uniforms.uOp.value = 0;
  perdeGrup.visible = true;
  kameraPlaniUygula(0, 0);

  // Logo PNG'lerini GPU'da önceden decode et -> 33.4s uçuş başlangıcında SIFIR kare takılması!
  await Promise.all(
    ['logo-ana-img', 'logo-derin-1', 'logo-derin-2', 'logo-derin-3', 'logo-derin-4', 'yakinda-yazi']
      .map((id) => $(id)?.decode?.().catch(() => {}))
  );

  sahneHazir = true;
  $('yukleniyor').textContent = '✓ Teaser hazır (Sinematik 3D "O" uçuşu + 1080p & 4K 60 FPS kayıt)!';
  $('btn-oynat').disabled = false;
  $('btn-kaydet').disabled = false;

  // URL ?t=<saniye> önizleme modu (hızlı kare kontrolü için)
  const qT = new URLSearchParams(location.search).get('t');
  if (qT !== null && !Number.isNaN(parseFloat(qT))) {
    window.__teaserSetTime(parseFloat(qT));
  }
}

// ---------- Konsept 1 Kaligrafi RİZEPOLY Logosu: Sinematik IMAX / Harry Potter 3D "O" Uçuşu ----------
// Python ihracatçısının 4800x2080 üzerinden piksel piksel ölçtüğü tam "O" deliği merkezi (% olarak):
const logoOlcu = { oDxPct: 12.825, oDyPct: 11.488 };

const LOGO_UCUS_BAS   = 33.4;  // Plan 5 geri çekilmesiyle tam senkron başlangıç!
const LOGO_UCUS_BIT   = 38.4;  // 5.0 sn ağırlıklı, logaritmik IMAX dolly-out süzülüşü!
const LOGO_BAS_OLCEK  = 32.0;  // Kamera gerçekten "O" deliğinin içinden çıkar!

// Ortak sinematik durum hesaplayıcı (hem canlı DOM hem 1080p/4K video kayıt canvas'ı %100 aynı matematiği kullanır!)
function logoDurumHesapla(s) {
  if (s < LOGO_UCUS_BAS) {
    return {
      aktif: false, op: 0, olcek: LOGO_BAS_OLCEK, tx: 0, ty: 0, rotX: 11, derinK: 1,
      perdeOp: 0, yakindaOp: 0, yakindaY: 14, pariltiU: -1, pariltiOp: 0, yildizOp: 0, yildizSc: 0.4,
    };
  }
  const u = THREE.MathUtils.clamp((s - LOGO_UCUS_BAS) / (LOGO_UCUS_BIT - LOGO_UCUS_BAS), 0, 1);
  // Yumuşak S-kalkış + uzun ağır sinematik fren (sıfır mekanik hızlanma, sıfır küt duruş!)
  const sCurve = u * u * (3 - 2 * u);
  const heavyOut = 1 - Math.pow(1 - u, 3.2);
  const e = sCurve * 0.36 + heavyOut * 0.64;

  // Logaritmik (üstel) 3D kamera uzaklaşma ölçeği + oturduktan sonra çok zarif canlı nefes!
  const otur = THREE.MathUtils.smoothstep(s, 37.8, 39.2);
  const nefes = otur * Math.sin((s - 37.8) * 1.9);
  const olcek = Math.pow(LOGO_BAS_OLCEK, 1 - e) * (1 + nefes * 0.0055);

  // Gerçek projektif 3D düz-çizgi yörüngesi: olcek=32'de "O" %0.00 merkezde, olcek=1'de logo %0.00 merkezde (sıfır yalpalama!)
  const k = LOGO_BAS_OLCEK / (LOGO_BAS_OLCEK - 1);
  const tx = -logoOlcu.oDxPct * (Math.pow(LOGO_BAS_OLCEK, 1 - e) - 1) * k;
  const ty = -logoOlcu.oDyPct * (Math.pow(LOGO_BAS_OLCEK, 1 - e) - 1) * k - nefes * 0.45;

  // İnce sinematik 3D eğim: kameranın yanından geçerken 11° eğimli, öne oturunca 0° dikleşir
  const rotX = (1 - e) * 11.0;

  // Yumuşak sis gibi açılış (0.0 -> 0.14)
  const op = THREE.MathUtils.smoothstep(u, 0.0, 0.14);
  const derinK = 1 - e * 0.68;
  const perdeOp = THREE.MathUtils.smoothstep(u, 0.28, 0.96);

  // Logo oturduğu anda soldan sağa (R -> Y) süzülen zarif ışık süpürmesi (37.8s -> 40.3s)
  const pU = THREE.MathUtils.clamp((s - 37.8) / 2.5, 0, 1);
  const pariltiU = pU * pU * (3 - 2 * pU);
  const pariltiOp = s >= 37.8 && s <= 40.4 ? Math.sin(pU * PI) * 0.92 : 0;

  // İ'nin tepesindeki göksel yıldızda yumuşak kıvılcım + nefes alan ışıltı (37.6s+)
  const yzIn = THREE.MathUtils.smoothstep(s, 37.5, 38.4);
  const yzPeak = Math.exp(-Math.pow((s - 38.45) / 0.55, 2));
  const yildizOp = yzIn * (0.48 + 0.52 * yzPeak + 0.18 * Math.sin(s * 4.2));
  const yildizSc = 0.65 + 0.65 * yzPeak + 0.10 * Math.sin(s * 4.2);

  const yU = THREE.MathUtils.clamp((s - 37.9) / 1.6, 0, 1);
  const yakindaOp = yU * yU * (3 - 2 * yU);
  const yakindaY = (1 - yakindaOp) * 14;

  return { aktif: true, op, olcek, tx, ty, rotX, derinK, perdeOp, yakindaOp, yakindaY, pariltiU, pariltiOp, yildizOp, yildizSc };
}

function finalLogoUcusGuncelle(s) {
  const kat = $('final-kat');
  const perde = $('final-perde');
  const ucus = $('logo-ucus');
  const yakinda = $('yakinda-yazi');
  const parilti = $('logo-parilti');
  const pariltiBant = $('logo-parilti-bant');
  const yildiz = $('logo-yildiz-isik');
  if (!kat || !ucus) return;

  const st = logoDurumHesapla(s);
  if (!st.aktif) {
    kat.style.opacity = '0';
    if (perde) perde.style.opacity = '0';
    if (parilti) parilti.style.opacity = '0';
    if (yildiz) yildiz.style.opacity = '0';
    if (yakinda) { yakinda.style.opacity = '0'; yakinda.style.transform = 'translate3d(-50%, 14px, 0)'; }
    return;
  }

  const dOp = [0.42, 0.24, 0.14, 0.07];
  // Yüksek ölçekte (>10x) sadece 1 derinlik katmanı çiz -> 32x scale'de GPU VRAM taşması ve donma SIFIR!
  const aktifDerin = st.olcek > 10 ? 1 : (st.olcek > 4 ? 2 : 4);
  for (let i = 0; i < 4; i++) {
    const el = $('logo-derin-' + (i + 1));
    if (!el) continue;
    if (i < aktifDerin) {
      el.style.display = 'block';
      el.style.opacity = (dOp[i] * st.derinK).toFixed(3);
    } else {
      el.style.display = 'none';
    }
  }

  kat.style.opacity = st.op.toFixed(3);
  ucus.style.transform = `translate3d(${st.tx.toFixed(3)}%, ${st.ty.toFixed(3)}%, 0px) rotateX(${st.rotX.toFixed(2)}deg) scale(${st.olcek.toFixed(4)})`;

  if (parilti && pariltiBant) {
    if (st.pariltiOp > 0.005) {
      parilti.style.display = 'block';
      parilti.style.opacity = st.pariltiOp.toFixed(3);
      const bx = -130 + st.pariltiU * 520;
      pariltiBant.style.transform = `translate3d(${bx.toFixed(1)}%, 0, 0)`;
    } else {
      parilti.style.display = 'none';
    }
  }
  if (yildiz) {
    if (st.yildizOp > 0.005) {
      yildiz.style.display = 'block';
      yildiz.style.opacity = st.yildizOp.toFixed(3);
      yildiz.style.transform = `translate(-50%, -50%) scale(${st.yildizSc.toFixed(3)})`;
    } else {
      yildiz.style.display = 'none';
    }
  }

  if (perde) perde.style.opacity = st.perdeOp.toFixed(3);
  if (yakinda) {
    yakinda.style.opacity = st.yakindaOp.toFixed(3);
    yakinda.style.transform = `translate3d(-50%, ${st.yakindaY.toFixed(2)}px, 0)`;
  }
}

// ---------- 1080p & 4K 60 FPS Birleşik Video Çerçeve Çizicisi (WebGL + Barlar + Vinyet + Altyazı + Konsept 1 Logo!) ----------
let sonGecisOp = 0;
let sonAltyaziMetin = '', sonAltyaziOp = 0;
let barAciklik = 0;

function kayitKareCiz(s) {
  if (!kayitCtx || !kayitCanvas) return;
  const W = kayitCanvas.width, H = kayitCanvas.height;
  const ctx = kayitCtx;

  // 1) Native 1080p / 4K WebGL sahnesi
  ctx.globalAlpha = 1;
  ctx.drawImage(canvas, 0, 0, W, H);

  // 2) Sinematik vinyet
  const vg = ctx.createRadialGradient(W * 0.5, H * 0.5, H * 0.28, W * 0.5, H * 0.5, W * 0.62);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(2,5,9,0.72)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  // 3) Planlar arası kararma geçişi (#gecis)
  if (sonGecisOp > 0.002) {
    ctx.fillStyle = `rgba(3,7,11,${sonGecisOp.toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
  }

  // 4) Anamorfik sinema barları (üst & alt %8.5)
  if (barAciklik > 0.002) {
    const bh = H * 0.085 * barAciklik;
    ctx.fillStyle = '#030508';
    ctx.fillRect(0, 0, W, bh);
    ctx.fillRect(0, H - bh, W, bh);
  }

  // 5) Altyazılar (Georgia serif + yumuşak sinema gölgesi)
  if (sonAltyaziMetin && sonAltyaziOp > 0.01) {
    ctx.save();
    ctx.globalAlpha = sonAltyaziOp;
    const fz = Math.round(H * 0.0305);
    ctx.font = `${fz}px Georgia, "Times New Roman", serif`;
    ctx.fillStyle = 'rgba(242, 228, 194, 0.94)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
    ctx.shadowBlur = Math.round(H * 0.025);
    ctx.shadowOffsetY = Math.round(H * 0.003);
    // Letter-spacing simülasyonu
    const sp = fz * 0.24;
    const chars = [...sonAltyaziMetin];
    let totW = 0;
    const ws = chars.map((c) => { const w = ctx.measureText(c).width; totW += w; return w; });
    totW += sp * Math.max(0, chars.length - 1);
    let cx = W * 0.5 - totW * 0.5;
    const cy = H * (1 - 0.125);
    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], cx + ws[i] * 0.5, cy);
      cx += ws[i] + sp;
    }
    ctx.restore();
  }

  // 6) Final perde + Konsept 1 3D "O" Fly-Through Logosu + YAKINDA
  const st = logoDurumHesapla(s);
  if (st.perdeOp > 0.002) {
    ctx.save();
    ctx.globalAlpha = st.perdeOp;
    const pg = ctx.createRadialGradient(W * 0.5, H * 0.5, H * 0.12, W * 0.5, H * 0.5, W * 0.58);
    pg.addColorStop(0, 'rgba(5, 13, 18, 0.28)');
    pg.addColorStop(1, 'rgba(2, 6, 10, 0.78)');
    ctx.fillStyle = pg;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  if (st.aktif && st.op > 0.002) {
    const anaImg = $('logo-ana-img');
    const derImg = $('logo-derin-1');
    const yakImg = $('yakinda-yazi');
    const baseW = Math.min(W * 0.86, W * (1040 / 1280));
    const baseH = baseW * (1040 / 2400);
    const txPx = (st.tx / 100) * baseW;
    const tyPx = (st.ty / 100) * baseH;
    // Hafif 3D tilt (rotateX perspektif kısalması)
    const tiltY = Math.cos((st.rotX * PI) / 180);

    ctx.save();
    ctx.translate(W * 0.5 + txPx, H * 0.5 + tyPx);
    ctx.scale(st.olcek, st.olcek * tiltY);

    // 3D derinlik katmanları (yüksek ölçekte hafif -> 60 FPS kasma yok!)
    if (derImg && derImg.complete && derImg.naturalWidth > 0) {
      const tumKatlar = [[0.986, 0.42], [0.970, 0.26], [0.954, 0.14], [0.938, 0.07]];
      const katlar = st.olcek > 8 ? tumKatlar.slice(0, 1) : (st.olcek > 3.5 ? tumKatlar.slice(0, 2) : tumKatlar);
      for (const [kSc, kOp] of katlar) {
        ctx.save();
        ctx.globalAlpha = st.op * kOp * st.derinK;
        ctx.scale(kSc, kSc);
        ctx.drawImage(derImg, -baseW * 0.5, -baseH * 0.5, baseW, baseH);
        ctx.restore();
      }
    }

    // Ana Konsept 1 RİZEPOLY PNG
    if (anaImg && anaImg.complete && anaImg.naturalWidth > 0) {
      ctx.globalAlpha = st.op;
      ctx.drawImage(anaImg, -baseW * 0.5, -baseH * 0.5, baseW, baseH);
    }

    // Harf üstünde süzülen zarif ışık parıltısı (1080p & 4K video çıktısında da birebir görünür!)
    if (st.pariltiOp > 0.01 && anaImg && anaImg.complete && anaImg.naturalWidth > 0) {
      if (!kayitKareCiz.shC) {
        kayitKareCiz.shC = document.createElement('canvas');
        kayitKareCiz.shCtx = kayitKareCiz.shC.getContext('2d');
      }
      const sw = Math.round(baseW), sh = Math.round(baseH);
      if (kayitKareCiz.shC.width !== sw || kayitKareCiz.shC.height !== sh) {
        kayitKareCiz.shC.width = sw;
        kayitKareCiz.shC.height = sh;
      }
      const sc = kayitKareCiz.shCtx;
      sc.clearRect(0, 0, sw, sh);
      sc.globalCompositeOperation = 'source-over';
      sc.drawImage(anaImg, 0, 0, sw, sh);
      sc.globalCompositeOperation = 'source-in';
      const gx = (-0.25 + st.pariltiU * 1.50) * sw;
      const bw = sw * 0.24;
      const lg = sc.createLinearGradient(gx - bw * 0.5, 0, gx + bw * 0.5, sh * 0.32);
      lg.addColorStop(0, 'rgba(255,255,255,0)');
      lg.addColorStop(0.38, 'rgba(206,255,232,0.45)');
      lg.addColorStop(0.5, 'rgba(255,252,235,0.88)');
      lg.addColorStop(0.62, 'rgba(168,245,205,0.40)');
      lg.addColorStop(1, 'rgba(255,255,255,0)');
      sc.fillStyle = lg;
      sc.fillRect(0, 0, sw, sh);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = st.op * st.pariltiOp;
      ctx.drawImage(kayitKareCiz.shC, -baseW * 0.5, -baseH * 0.5, baseW, baseH);
      ctx.restore();
    }

    // İ üstündeki göksel yıldız kıvılcımı
    if (st.yildizOp > 0.01) {
      const sx = -baseW * 0.5 + baseW * 0.29171;
      const sy = -baseH * 0.5 + baseH * 0.37440;
      const sr = baseW * 0.058 * st.yildizSc;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = st.op * st.yildizOp;
      const yg = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr);
      yg.addColorStop(0, 'rgba(255,254,245,0.98)');
      yg.addColorStop(0.26, 'rgba(176,245,212,0.52)');
      yg.addColorStop(0.55, 'rgba(130,224,185,0.12)');
      yg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = yg;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // YAKINDA PNG
    if (yakImg && yakImg.complete && yakImg.naturalWidth > 0 && st.yakindaOp > 0.005) {
      const yw = baseW * 0.44;
      const yh = yw * (yakImg.naturalHeight / yakImg.naturalWidth);
      const yTop = -baseH * 0.5 + baseH * 0.83 + (st.yakindaY / 1080) * H;
      ctx.globalAlpha = st.op * st.yakindaOp;
      ctx.drawImage(yakImg, -yw * 0.5, yTop, yw, yh);
    }
    ctx.restore();
  }
}

// ---------- 5 BİRBİRİNDEN FARKLI, ÇEVRE ODAKLI SİNEMA PLANI (40.8 sn — Horon Adası Tam PI/4 Kilidi, Sakin Nefesli Koto!) ----------
const PLANLAR = [
  // Plan 1 (0.0 -> 4.6s): HORON ADASI — Tam PI/4 açısına kilitli pürüzsüz dolly (sprite/kıyıda sıfır bug, sıfır titreme!)
  { bas: 0.0, bit: 4.6, fov: 16,
    p0: V( 6.2,  8.2, 18.4), p1: V( 4.8,  7.4, 17.0),
    b0: V(-2.6, -0.3,  9.6), b1: V(-2.6, -0.3,  9.6) },
  // Plan 2 (4.6 -> 11.4s): FARKLI AÇI (BATI YAKA) — ŞELALE, DÖNEN DEĞİRMEN, TAŞ KÖPRÜ, CAMİ & DENİZ FENERİ!
  { bas: 4.6, bit: 11.4, fov: 16,
    p0: V(-2.5,  9.6, 11.5), p1: V( 1.2,  9.8,  8.8),
    b0: V(-12.6, -0.1,  1.6), b1: V(-10.2,  0.0, -2.6) },
  // Plan 3 (11.4 -> 18.2s): FARKLI AÇI (DOĞU YAKA) — TELEFERİK, ÇAY FABRİKASI, ÇAYLIKLAR & SAHİL YOLU!
  { bas: 11.4, bit: 18.2, fov: 16,
    p0: V(15.2, 10.8,  3.6), p1: V(16.8, 12.2,  7.4),
    b0: V( 3.4,  0.1, -10.8), b1: V(-2.2,  0.1, -6.2) },
  // Plan 4 (18.2 -> 33.2s): Masa gökten iner -> 1.8 sn nefes -> Koto iner -> kareler arası nefesli yürüyüş -> "Merhabalar!"
  { bas: 18.2, bit: 33.2, fov: 18,
    p0: V(25.5, 19.8, 25.5), p1: V(KOTO_ON_DUNYA.x + 7.25, KOTO_ON_DUNYA.y + 5.55, KOTO_ON_DUNYA.z + 7.25),
    b0: V( 0.72, 1.5, 0.72), b1: V(KOTO_ON_DUNYA.x, KOTO_ON_DUNYA.y + 0.90, KOTO_ON_DUNYA.z) },
  // Plan 5 (33.2 -> 42.6s): Plan 4 bitişiyle piksel piksel aynı başlangıçtan pürüzsüz epik pull-back ("O" içinden uçuş!)
  { bas: 33.2, bit: 42.6, fov: 18,
    p0: V(KOTO_ON_DUNYA.x + 7.25, KOTO_ON_DUNYA.y + 5.55, KOTO_ON_DUNYA.z + 7.25), p1: V(29.0, 22.8, 29.0),
    b0: V(KOTO_ON_DUNYA.x, KOTO_ON_DUNYA.y + 0.90, KOTO_ON_DUNYA.z), b1: V( 0.72, 1.2, 0.72) },
];

const MASA_INIS_BAS = 18.8;
const MASA_INIS_BIT = 20.2;
const KOTO_INIS_BAS = 22.0;   // Masa oturduktan tam 1.8 sn sinematik nefes (sis dalgası dağılır!)
const KOTO_INIS_BIT = 23.0;   // 1.0 sn yumuşak iniş
const KOTO_YURU_BAS = 23.8;   // 0.8 sn sakin toparlanma nefesi -> sonra kareler arası nefesli yürüyüş!
const KOTO_KARELER  = [28, 29, 30, 31, 0];
const ADIM_SURE_T   = 1.15;   // Her kare 1.15 sn (0.78 sn adım + 0.37 sn nefesli duruş!)
const KOTO_YURU_BIT = KOTO_YURU_BAS + (KOTO_KARELER.length - 1) * ADIM_SURE_T; // 28.40s
const KOTO_SES_AN   = 29.15;  // 0.75 sn duruş + sakin selamlama -> "Merhabalar hehehe"
const SIMSEK_ANLAR  = [6.8, 14.4, 20.2, 36.2];
const TOPLAM_SURE   = 42.6;

let oynuyor = false, durduruldu = false, sure = 0, flash = 0, darbe = 0;
let masaIndi = false, kotoKonustu = false, logoSesiCaldi = false, sokYas = -1;
let tetiklenenSimsek = new Set();
let recorder = null, kayitParcalari = [];
const tmpPos = new THREE.Vector3(), tmpBak = new THREE.Vector3();

function kameraPlaniUygula(s, t) {
  let pl = PLANLAR[PLANLAR.length - 1];
  for (const p of PLANLAR) {
    if (s >= p.bas && s < p.bit) { pl = p; break; }
  }
  const u = THREE.MathUtils.clamp((s - pl.bas) / (pl.bit - pl.bas), 0, 1);
  // Plan 5 final pull-back yumuşak S-eğrisiyle açılıp oturur
  const e = s >= 33.2 ? u * u * (3 - 2 * u) : u * 0.5 + (u * u * (3 - 2 * u)) * 0.5;
  tmpPos.lerpVectors(pl.p0, pl.p1, e);
  tmpBak.lerpVectors(pl.b0, pl.b1, e);

  // Plan 4: Masa inerken geniş açıda kal (18.2 -> 22.0s), Koto indikten sonra (22.0 -> 28.8s) Koto'ya pürüzsüz HERO ZOOM at!
  if (s >= 18.2 && s < 33.2) {
    const zU = THREE.MathUtils.clamp((s - 21.8) / 7.0, 0, 1);
    const zE = zU * zU * (3 - 2 * zU);
    tmpPos.lerpVectors(pl.p0, pl.p1, zE);
    tmpBak.lerpVectors(pl.b0, pl.b1, zE);
    if (s >= KOTO_INIS_BAS && kotoMesh && kotoMesh.visible) {
      const kw = new THREE.Vector3();
      kotoMesh.getWorldPosition(kw);
      const kMix = THREE.MathUtils.clamp((s - KOTO_INIS_BAS) / 2.6, 0, 1);
      const ke = kMix * kMix * (3 - 2 * kMix);
      tmpBak.lerp(V(kw.x, KOTO_ON_DUNYA.y + 0.90, kw.z), ke);
    }
  }

  const nefesX = Math.sin(t * 0.55) * 0.018;
  const nefesY = Math.cos(t * 0.45) * 0.014;
  const sars = flash * 0.035 + darbe * 0.16;
  camera.position.set(
    tmpPos.x + nefesX + Math.sin(t * 36) * sars,
    tmpPos.y + nefesY + Math.cos(t * 30) * sars * 0.8,
    tmpPos.z,
  );
  if (Math.abs(camera.fov - pl.fov) > 0.05) {
    camera.fov = pl.fov;
    camera.updateProjectionMatrix();
  }
  camera.lookAt(tmpBak);
  camera.updateMatrixWorld();
  return camera.position.distanceTo(tmpBak);
}

function altyaziAyarla(metin) {
  const el = $('altyazi');
  if (el.dataset.son === metin) return;
  el.dataset.son = metin;
  if (!metin) el.classList.remove('acik');
  else { el.textContent = metin; el.classList.add('acik'); }
}

function kotoGuncelle(s, t) {
  if (!kotoRig || !kotoMesh) return;
  if (s < KOTO_INIS_BAS) {
    kotoMesh.visible = false;
    kotoGolge.visible = false;
    kotoInisU.uOp.value = 0;
    return;
  }

  kotoMesh.visible = true;
  kotoGolge.visible = true;

  const pBas = piyonNokta(KOTO_KARELER[0], 0, 0, 1);
  const pSon = piyonNokta(0, 0, 0, 1);
  const boy = 0.76;

  let curX = pBas.x, curY = pBas.y, curZ = pBas.z;
  let ziplama = 0, squash = 1, lean = 0;
  let aktifKare = KOTO_KARELER[0];

  if (s < KOTO_INIS_BIT) {
    // 1) Yumuşak sahneye iniş (havadan tatlı süzülme + yumuşak squash + hafif puf)
    const u = THREE.MathUtils.clamp((s - KOTO_INIS_BAS) / (KOTO_INIS_BIT - KOTO_INIS_BAS), 0, 1);
    const fall = 1 - Math.pow(1 - u, 3);
    ziplama = (1 - fall) * 2.2;
    curY = pBas.y + ziplama;
    squash = u > 0.82 ? 1 - Math.sin(((u - 0.82) / 0.18) * PI) * 0.11 : 1 + (1 - u) * 0.06;
    kotoInisHalka.position.set(pBas.x, pBas.y + 0.015, pBas.z);
    const ringU = THREE.MathUtils.clamp((u - 0.76) / 0.24, 0, 1);
    kotoInisU.uProg.value = ringU * 0.65;
    kotoInisU.uOp.value = ringU > 0 ? (1 - ringU * 0.5) * 0.36 : 0;
  } else if (s < KOTO_YURU_BAS) {
    // 2) Kısa doğal toparlanma nefesi (0.35s)
    const u = THREE.MathUtils.clamp((s - KOTO_INIS_BIT) / (KOTO_YURU_BAS - KOTO_INIS_BIT), 0, 1);
    squash = 1 + Math.sin(u * PI) * 0.025;
    kotoInisU.uProg.value = 0.65 + u * 0.35;
    kotoInisU.uOp.value = (1 - u) * 0.18;
  } else if (s < KOTO_YURU_BIT) {
    // 3) Kare kare gerçek piyonKaresi yürüyüşü + her kare arasında nefes payı (0.78s adım + 0.37s sakin duruş)
    kotoInisU.uOp.value = 0;
    const tot = s - KOTO_YURU_BAS;
    const seg = Math.min(KOTO_KARELER.length - 2, Math.floor(tot / ADIM_SURE_T));
    const localT = tot - seg * ADIM_SURE_T;
    const u = THREE.MathUtils.clamp(localT / 0.78, 0, 1);
    const a = piyonNokta(KOTO_KARELER[seg], 0, 0, 1);
    const b = piyonNokta(KOTO_KARELER[seg + 1], 0, 0, 1);
    const step = piyonKaresi(u);
    curX = THREE.MathUtils.lerp(a.x, b.x, step.distance);
    curZ = THREE.MathUtils.lerp(a.z, b.z, step.distance);
    ziplama = step.height;
    curY = a.y + ziplama;
    squash = step.scale;
    lean = -step.lean;
    aktifKare = u < 0.65 ? KOTO_KARELER[seg] : KOTO_KARELER[seg + 1];
  } else {
    // 4) BAŞLANGIÇ karesinde yumuşak duruş + konuşma
    kotoInisU.uOp.value = 0;
    aktifKare = 0;
    curX = pSon.x; curZ = pSon.z;
    const konus = s >= KOTO_SES_AN && s < KOTO_SES_AN + 2.8;
    const ritim = konus ? Math.abs(Math.sin((s - KOTO_SES_AN) * 6.5)) * 0.032 : 0;
    curY = pSon.y + ritim;
    squash = 1 + ritim * 0.35;
  }

  // Tüm karelerde ön yüz + akıcı açı geçişi (asla ters dönmez!)
  const stance = piyonYonu(aktifKare);
  const idleS = s >= KOTO_YURU_BIT ? s - KOTO_YURU_BIT : 0;
  kotoRig.pose(t, stance, true, false, idleS);
  kotoMesh.position.set(curX, curY, curZ);
  kotoMesh.rotation.y = PI / 4 + stance.dir * stance.yaw;
  kotoMesh.rotation.z = lean;
  kotoMesh.scale.set(stance.dir / Math.sqrt(squash), squash, 1).multiplyScalar(boy);
  kotoGolge.position.set(curX, pSon.y + 0.008, curZ);
  kotoGolge.userData.updateShadow(ay.position, ziplama);
}

// ---------- Tek Kare Zamanlama Uygulayıcı (Oynatma + ?t= Önizleme İçin Ortak) ----------
function sahneAnUygula(s, t) {
  const perdeAc = THREE.MathUtils.clamp((s - 0.9) / 3.2, 0, 1);
  perdeGuncelle(perdeAc, t);

  const barU = THREE.MathUtils.clamp((s - 1.1) / 1.4, 0, 1);
  barAciklik = 1 - Math.pow(1 - barU, 3);
  if (s > 1.1) {
    $('bar-ust').classList.add('acik');
    $('bar-alt').classList.add('acik');
  } else {
    $('bar-ust').classList.remove('acik');
    $('bar-alt').classList.remove('acik');
  }

  if (s >= MASA_INIS_BAS) {
    masa.visible = true;
    const p = THREE.MathUtils.clamp((s - MASA_INIS_BAS) / (MASA_INIS_BIT - MASA_INIS_BAS), 0, 1);
    // 11.5 birimden p^2 ivmeli iniş -> tam 1.1 sn boyunca masanın gökten indiği net görülür!
    const y = THREE.MathUtils.lerp(11.5, MASA_HEDEF.y, p * p);
    const sekme = p >= 1 && s < MASA_INIS_BIT + 0.42
      ? Math.sin(((s - MASA_INIS_BIT) / 0.42) * PI) * 0.12
      : 0;
    masa.position.set(MASA_HEDEF.x, y + sekme, MASA_HEDEF.z);
    masaSpot.userData.i = 9.0 * p;
    const kAc = THREE.MathUtils.smoothstep(p, 0.72, 1.0);
    for (const l of koseIsiklar) l.userData.i = l.userData.hedefI * kAc;
    for (const m of koseBuharlar) m.visible = p >= 0.96;
  } else {
    masa.visible = false;
    masa.position.set(MASA_HEDEF.x, 11.5, MASA_HEDEF.z);
    masaSpot.userData.i = 0;
    for (const l of koseIsiklar) l.userData.i = 0;
    for (const m of koseBuharlar) m.visible = false;
  }

  // Çok katmanlı gerçekçi masa iniş darbe efekti (kare şok dalgası + deniz basınç dalgası + 28 hacimli sis bulutu)
  if (s >= MASA_INIS_BIT && s < MASA_INIS_BIT + 2.3) {
    const p = THREE.MathUtils.clamp((s - MASA_INIS_BIT) / 2.3, 0, 1);
    const eOut = 1 - Math.pow(1 - p, 2.6);
    sokU.uP.value = eOut;
    sokU.uOp.value = Math.sin(Math.min(1, p / 0.08) * (PI / 2)) * Math.pow(1 - p, 1.45);
    sisBulutGrup.visible = true;
    bulutMat.uniforms.uOp.value = Math.sin(Math.min(1, p / 0.12) * (PI / 2)) * Math.pow(1 - p, 1.6);
    for (const b of sisBulutlar) {
      const sc = b.olcek * (0.55 + eOut * 1.45);
      b.mesh.position.set(b.bx + b.dx * eOut * b.hiz, eOut * b.yuk, b.bz + b.dz * eOut * b.hiz);
      b.mesh.scale.setScalar(sc);
    }
  } else {
    sokU.uOp.value = 0;
    bulutMat.uniforms.uOp.value = 0;
    sisBulutGrup.visible = false;
  }

  kotoGuncelle(s, t);

  // Planlar arası (4.6s, 11.4s, 18.2s) yumuşak 0.38 sn sinema kararma geçişi
  let gecisOp = 0;
  for (const cut of [4.6, 11.4, 18.2]) {
    const d = Math.abs(s - cut);
    if (d < 0.38) gecisOp = Math.max(gecisOp, Math.cos((d / 0.38) * (PI / 2)) ** 2 * 0.88);
  }
  sonGecisOp = gecisOp;
  const gecEl = $('gecis');
  if (gecEl) gecEl.style.opacity = gecisOp.toFixed(3);

  if (s > 5.2 && s < 10.8) {
    altyaziAyarla('ŞELALEDEN SAHİLE, FIRTINALI GECE...');
    sonAltyaziMetin = 'ŞELALEDEN SAHİLE, FIRTINALI GECE...';
    sonAltyaziOp = Math.min(THREE.MathUtils.smoothstep(s, 5.2, 6.2), 1 - THREE.MathUtils.smoothstep(s, 9.8, 10.8));
  } else if (s > 12.2 && s < 17.6) {
    altyaziAyarla("KARADENİZ'İN KALBİ RİZE...");
    sonAltyaziMetin = "KARADENİZ'İN KALBİ RİZE...";
    sonAltyaziOp = Math.min(THREE.MathUtils.smoothstep(s, 12.2, 13.2), 1 - THREE.MathUtils.smoothstep(s, 16.6, 17.6));
  } else {
    altyaziAyarla('');
    sonAltyaziMetin = '';
    sonAltyaziOp = 0;
  }

  finalLogoUcusGuncelle(s);

  return kameraPlaniUygula(s, t);
}

// Hızlı inceleme API'si (belirli saniyeye zıpla ve dondur)
window.__teaserSetTime = (s) => {
  durduruldu = true;
  oynuyor = false;
  sure = s;
  $('kontrol').style.display = 'none';
  $('son-bar').classList.remove('acik');
  const simT = s + 1.0;
  // İlk pose() ile lastTime'ı simT'ye eşitle ki tesbih tepkisi ?t= önizlemesinde de tam görünsün!
  if (s >= KOTO_SES_AN && kotoRig) {
    kotoRig.pose(simT - 0.8, piyonYonu(0), true, false, 1.0);
    kotoRig.tepkiVer('tesbih', 3.6);
  }
  const odak = sahneAnUygula(sure, simT);
  if (sahneHazir) sahneCiz(odak, simT);
};
window.__teaserDurum = () => ({ hazir: sahneHazir, sure, oynuyor, toplamSure: TOPLAM_SURE });

// ---------- Deterministik Offline 1080p / 4K 60 FPS Render API'si (0 donma, 0 kare kaybı, FFmpeg MP4!) ----------
let offlineKotoTepkiVerildi = false;
let offlineFps = 60;

window.__renderHazirla = (w = 1920, h = 1080, fps = 60) => {
  offlineRenderModu = true;
  offlineFps = fps;
  durduruldu = true;
  oynuyor = false;
  offlineKotoTepkiVerildi = false;
  $('kontrol').style.display = 'none';
  $('son-bar').classList.remove('acik');
  $('kayit-rozet')?.classList.remove('acik');

  kayitBoyut = { w, h, ad: 'offline', etiket: 'offline', bps: 10_000_000 };
  boyutAyarla();
  kayitCanvas = document.createElement('canvas');
  kayitCanvas.width = w;
  kayitCanvas.height = h;
  kayitCtx = kayitCanvas.getContext('2d', { alpha: false });
  kayitCtx.imageSmoothingEnabled = true;
  kayitCtx.imageSmoothingQuality = 'high';
  return { w, h, toplamSure: TOPLAM_SURE, toplamKare: Math.ceil(TOPLAM_SURE * fps) };
};

window.__renderKare = (kareIdx) => {
  const dt = 1 / offlineFps;
  const s = kareIdx * dt;
  const t = s + 1.0;
  sure = s;
  uT.value = t;
  deniz.material.uniforms.uTime.value = t;

  fx.canli?.(t);
  kose?.guncelle?.(dt);
  if (fx.tak) {
    fx.tak.forEach((o, i) => {
      o.position.y = -1.02 + Math.sin(t * 0.9 + i * 2) * 0.025;
      o.rotation.z = Math.sin(t * 0.7 + i) * 0.03;
    });
  }

  // Deterministik şimşek & masa darbe hesabı (zaman çizelgesine tam kilitli!)
  flash = 0;
  for (const an of SIMSEK_ANLAR) {
    if (s >= an && s < an + 0.35) flash = Math.max(flash, 1 - (s - an) / 0.35);
  }
  darbe = s >= MASA_INIS_BIT && s < MASA_INIS_BIT + 0.40 ? 1 - (s - MASA_INIS_BIT) / 0.40 : 0;

  if (s >= KOTO_SES_AN && !offlineKotoTepkiVerildi && kotoRig) {
    offlineKotoTepkiVerildi = true;
    kotoRig.tepkiVer('tesbih', 3.6);
  }

  const odak = sahneAnUygula(s, t);
  ay.shadow.needsUpdate = true;
  sahneCiz(odak, t);
  kayitKareCiz(s);
  return kayitCanvas.toDataURL('image/jpeg', 0.95);
};

// Tüm Web Audio ses tasarımını (su altı tulum + fırtına + gök gürültüsü + masa darbesi + Koto + logo whoosh/akor)
// 48 kHz 16-bit Stereo WAV olarak OfflineAudioContext ile %100 birebir ve sıfır gecikmeli üretir!
window.__sesRenderEt = async () => {
  const sr = 48000;
  const len = Math.ceil(TOPLAM_SURE * sr);
  const ctx = new OfflineAudioContext(2, len, sr);
  const master = ctx.createGain();
  master.gain.value = 0.88;
  master.connect(ctx.destination);

  // 1) Fırtına (yağmur + rüzgar) — zaman çizelgesine tam kilitli gain otomasyonu
  const firtinaG = ctx.createGain();
  firtinaG.gain.setValueAtTime(0.08, 0);
  firtinaG.gain.setValueAtTime(0.08, 0.9);
  firtinaG.gain.linearRampToValueAtTime(0.56, 4.1);
  firtinaG.gain.setValueAtTime(0.56, MASA_INIS_BIT);
  firtinaG.gain.linearRampToValueAtTime(0.14, MASA_INIS_BIT + 0.9);
  firtinaG.gain.setValueAtTime(0.14, KOTO_SES_AN);
  firtinaG.gain.linearRampToValueAtTime(0.08, KOTO_SES_AN + 0.35);
  firtinaG.gain.setValueAtTime(0.08, KOTO_SES_AN + 3.2);
  firtinaG.gain.linearRampToValueAtTime(0.18, KOTO_SES_AN + 4.4);
  firtinaG.gain.setValueAtTime(0.18, TOPLAM_SURE - 1.5);
  firtinaG.gain.linearRampToValueAtTime(0.001, TOPLAM_SURE);
  firtinaG.connect(master);

  const nBuf = ctx.createBuffer(1, sr * 4, sr);
  const nd = nBuf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, seed = 1337;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed / 4294967296) * 2 - 1; };
  for (let i = 0; i < nd.length; i++) {
    const w = rnd();
    b0 = 0.997 * b0 + w * 0.029;
    b1 = 0.985 * b1 + w * 0.032;
    b2 = 0.950 * b2 + w * 0.048;
    nd[i] = (b0 + b1 + b2 + w * 0.09) * 0.8;
  }

  const rainSrc = ctx.createBufferSource();
  rainSrc.buffer = nBuf; rainSrc.loop = true;
  const rainFlt = ctx.createBiquadFilter();
  rainFlt.type = 'bandpass'; rainFlt.frequency.value = 1800; rainFlt.Q.value = 0.65;
  const rainG = ctx.createGain(); rainG.gain.value = 0.45;
  rainSrc.connect(rainFlt).connect(rainG).connect(firtinaG);
  rainSrc.start(0);

  const windSrc = ctx.createBufferSource();
  windSrc.buffer = nBuf; windSrc.loop = true;
  const windFlt = ctx.createBiquadFilter();
  windFlt.type = 'lowpass'; windFlt.frequency.value = 280; windFlt.Q.value = 3.2;
  const wLfo = ctx.createOscillator(); wLfo.frequency.value = 0.2;
  const wLfoG = ctx.createGain(); wLfoG.gain.value = 125;
  wLfo.connect(wLfoG).connect(windFlt.frequency);
  wLfo.start(0);
  const windG = ctx.createGain(); windG.gain.value = 0.65;
  windSrc.connect(windFlt).connect(windG).connect(firtinaG);
  windSrc.start(0);

  // 2) Su altı boğuk tulum fonu (0.0s -> 20.2s bıçak gibi kesilir!)
  try {
    const tr = await fetch(TULUM_SES_URL);
    if (tr.ok) {
      const tb = await ctx.decodeAudioData(await tr.arrayBuffer());
      const src = ctx.createBufferSource();
      src.buffer = tb; src.loop = true;
      const lp1 = ctx.createBiquadFilter(); lp1.type = 'lowpass'; lp1.frequency.value = 540; lp1.Q.value = 2.0;
      const lp2 = ctx.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 680; lp2.Q.value = 0.85;
      const lowW = ctx.createBiquadFilter(); lowW.type = 'lowshelf'; lowW.frequency.value = 240; lowW.gain.value = 5.0;
      const sLfo = ctx.createOscillator(); sLfo.frequency.value = 0.18;
      const sLfoG = ctx.createGain(); sLfoG.gain.value = 90;
      sLfo.connect(sLfoG).connect(lp1.frequency); sLfo.start(0);
      const del = ctx.createDelay(0.45); del.delayTime.value = 0.21;
      const fb = ctx.createGain(); fb.gain.value = 0.36;
      const wet = ctx.createGain(); wet.gain.value = 0.42;
      del.connect(fb).connect(del);
      const tg = ctx.createGain();
      tg.gain.setValueAtTime(0.001, 0);
      tg.gain.linearRampToValueAtTime(1.18, 2.0);
      tg.gain.setValueAtTime(1.18, MASA_INIS_BIT);
      tg.gain.exponentialRampToValueAtTime(0.0001, MASA_INIS_BIT + 0.08);
      src.connect(lp1).connect(lp2).connect(lowW);
      lowW.connect(tg);
      lowW.connect(del).connect(wet).connect(tg);
      tg.connect(master);
      src.start(0);
      src.stop(MASA_INIS_BIT + 0.12);
    }
  } catch {}

  // 3) Gök gürültüleri & Masa iniş darbesi
  const thunderAt = (when, siddet) => {
    const s2 = ctx.createBufferSource(); s2.buffer = nBuf; s2.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass';
    f.frequency.setValueAtTime(240 * siddet, when);
    f.frequency.exponentialRampToValueAtTime(38, when + 2.7);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, when);
    g.gain.linearRampToValueAtTime(0.95 * siddet, when + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, when + 2.8);
    s2.connect(f).connect(g).connect(master);
    s2.start(when); s2.stop(when + 2.9);
  };
  for (const an of SIMSEK_ANLAR) {
    if (an !== MASA_INIS_BIT) thunderAt(an, an > 32 ? 1.15 : 0.85);
  }
  {
    const when = MASA_INIS_BIT;
    const osc = ctx.createOscillator(); osc.type = 'sine';
    osc.frequency.setValueAtTime(125, when);
    osc.frequency.exponentialRampToValueAtTime(28, when + 0.9);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.95, when);
    g.gain.exponentialRampToValueAtTime(0.001, when + 1.2);
    osc.connect(g).connect(master);
    osc.start(when); osc.stop(when + 1.25);
    thunderAt(when, 1.1);
  }

  // 4) Koto "Merhabalar hehehe" stüdyo kaydı (29.15s)
  try {
    const kr = await fetch('/ses/koto_merhaba_studyo.mp3');
    if (kr.ok) {
      const kb = await ctx.decodeAudioData(await kr.arrayBuffer());
      const ch = kb.getChannelData(0);
      let basSec = 0;
      for (let i = 0; i < ch.length; i++) {
        if (Math.abs(ch[i]) > 0.015) { basSec = Math.max(0, i / kb.sampleRate - 0.04); break; }
      }
      const ks = ctx.createBufferSource(); ks.buffer = kb;
      const kg = ctx.createGain(); kg.gain.value = 1.25;
      ks.connect(kg).connect(master);
      ks.start(KOTO_SES_AN, basSec);
    }
  } catch {}

  // 5) Logo uçuş whoosh + sinematik final akoru (LOGO_UCUS_BAS = 33.4s)
  {
    const when = LOGO_UCUS_BAS;
    const ws = ctx.createBufferSource(); ws.buffer = nBuf; ws.loop = true;
    const flt = ctx.createBiquadFilter(); flt.type = 'bandpass'; flt.Q.value = 1.8;
    flt.frequency.setValueAtTime(160, when);
    flt.frequency.exponentialRampToValueAtTime(760, when + 1.1);
    flt.frequency.exponentialRampToValueAtTime(140, when + 3.2);
    const wg = ctx.createGain();
    wg.gain.setValueAtTime(0.001, when);
    wg.gain.linearRampToValueAtTime(0.52, when + 0.8);
    wg.gain.exponentialRampToValueAtTime(0.001, when + 3.4);
    ws.connect(flt).connect(wg).connect(master);
    ws.start(when); ws.stop(when + 3.5);
    for (const freq of [73.42, 110.0, 220.0]) {
      const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = freq;
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, when + 0.35);
      og.gain.linearRampToValueAtTime(freq < 120 ? 0.14 : 0.045, when + 2.2);
      og.gain.exponentialRampToValueAtTime(0.0001, when + 7.2);
      osc.connect(og).connect(master);
      osc.start(when + 0.3); osc.stop(when + 7.4);
    }
  }

  const rendered = await ctx.startRendering();
  // 16-bit PCM Stereo WAV paketle ve base64 döndür
  const nCh = 2, bps = 2, dataLen = rendered.length * nCh * bps;
  const ab = new ArrayBuffer(44 + dataLen);
  const dv = new DataView(ab);
  const wStr = (o, s2) => { for (let i = 0; i < s2.length; i++) dv.setUint8(o + i, s2.charCodeAt(i)); };
  wStr(0, 'RIFF'); dv.setUint32(4, 36 + dataLen, true); wStr(8, 'WAVE');
  wStr(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true);
  dv.setUint16(22, nCh, true); dv.setUint32(24, sr, true); dv.setUint32(28, sr * nCh * bps, true);
  dv.setUint16(32, nCh * bps, true); dv.setUint16(34, 16, true);
  wStr(36, 'data'); dv.setUint32(40, dataLen, true);
  const Lc = rendered.getChannelData(0), Rc = rendered.getChannelData(1);
  let off = 44;
  for (let i = 0; i < rendered.length; i++) {
    const l = Math.max(-1, Math.min(1, Lc[i]));
    const r = Math.max(-1, Math.min(1, Rc[i]));
    dv.setInt16(off, l < 0 ? l * 0x8000 : l * 0x7FFF, true); off += 2;
    dv.setInt16(off, r < 0 ? r * 0x8000 : r * 0x7FFF, true); off += 2;
  }
  const bytes = new Uint8Array(ab);
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(bin);
};

const KALITELER = {
  '1080p': { w: 1920, h: 1080, ad: '1080p_60fps', etiket: '1080p · 60 FPS', bps: 10_000_000 },
  '4k':    { w: 3840, h: 2160, ad: '4K_60fps',    etiket: '4K · 60 FPS',    bps: 24_000_000 },
};
let seciliKalite = '1080p';

for (const btn of document.querySelectorAll('.kalite-btn')) {
  btn.onclick = () => {
    seciliKalite = btn.dataset.kalite;
    for (const b of document.querySelectorAll('.kalite-btn')) b.classList.toggle('secili', b === btn);
    const k = KALITELER[seciliKalite];
    $('btn-kaydet').textContent = `⏺ OYNAT & VİDEO KAYDET (${k.etiket})`;
  };
}

function kayitTemizle() {
  kayitBoyut = null;
  kayitCanvas = null;
  kayitCtx = null;
  $('kayit-rozet')?.classList.remove('acik');
  boyutAyarla();
}

function teaserBaslat(kaydet = false, kaliteKey = seciliKalite) {
  durduruldu = false;
  sesSistemiKur();
  if (audioCtx.state === 'suspended') audioCtx.resume();

  $('kontrol').style.display = 'none';
  $('son-bar').classList.remove('acik');
  $('bar-ust').classList.remove('acik');
  $('bar-alt').classList.remove('acik');
  altyaziAyarla('');
  finalLogoUcusGuncelle(0);

  sure = 0; flash = 0; darbe = 0;
  masaIndi = false; kotoKonustu = false; logoSesiCaldi = false; sokYas = -1;
  tulumBaslat();
  masa.visible = false;
  masa.position.set(MASA_HEDEF.x, 11.5, MASA_HEDEF.z);
  masaSpot.userData.i = 0;
  sokU.uOp.value = 0;
  bulutMat.uniforms.uOp.value = 0;
  sisBulutGrup.visible = false;
  tetiklenenSimsek.clear();

  if (kaydet) {
    try {
      const k = KALITELER[kaliteKey] || KALITELER['1080p'];
      kayitBoyut = k;
      boyutAyarla();
      kayitCanvas = document.createElement('canvas');
      kayitCanvas.width = k.w;
      kayitCanvas.height = k.h;
      kayitCtx = kayitCanvas.getContext('2d', { alpha: false });
      kayitCtx.imageSmoothingEnabled = true;
      kayitCtx.imageSmoothingQuality = 'high';

      const videoStream = kayitCanvas.captureStream(60);
      const tracks = [...videoStream.getVideoTracks(), ...(audioDest?.stream.getAudioTracks() || [])];
      const adaylar = [
        'video/mp4;codecs=avc1.640033,mp4a.40.2',
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ];
      const mime = adaylar.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';
      const ext = mime.startsWith('video/mp4') ? 'mp4' : 'webm';
      recorder = new MediaRecorder(new MediaStream(tracks), { mimeType: mime, videoBitsPerSecond: k.bps });
      kayitParcalari = [];
      recorder.ondataavailable = (e) => { if (e.data.size) kayitParcalari.push(e.data); };
      recorder.onstop = () => {
        const blob = new Blob(kayitParcalari, { type: mime });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `RizePOLY_Teaser_${k.ad}.${ext}`;
        a.click();
        kayitTemizle();
      };
      $('kayit-durum').textContent = `KAYIT · ${k.etiket} (Logo + Ses Dahil)`;
      $('kayit-rozet')?.classList.add('acik');
      recorder.start(250);
    } catch (err) {
      console.warn('Video kaydı başlatılamadı:', err);
      kayitTemizle();
    }
  } else {
    kayitTemizle();
  }

  oynuyor = true;
}

$('btn-oynat').onclick = () => teaserBaslat(false);
$('btn-kaydet').onclick = () => teaserBaslat(true, seciliKalite);
$('btn-tekrar').onclick = () => teaserBaslat(false);
$('btn-kaydet-1080').onclick = () => teaserBaslat(true, '1080p');
$('btn-kaydet-4k').onclick = () => teaserBaslat(true, '4k');

function sahneCiz(odakMesafe, t) {
  const u = film.fog.uniforms;
  u.bas.value = odakMesafe + 7;
  L.forEach((l, i) => {
    l.intensity = l.userData.i * l.userData.k * 0.42;
    if (i < NL) {
      u.L.value[i].set(l.position.x, l.position.y, l.position.z, l.userData.vol);
      u.LC.value[i].copy(l.color).multiplyScalar(l.intensity * 2.4);
    }
  });

  if (flash > 0.001) {
    const cift = flash > 0.45 && flash < 0.62 ? 0.92 : flash;
    dolgu.intensity = 1.7 + cift * 4.2;
    film.fin.uniforms.exposure.value = GECE_EXP * (1 + cift * 0.28);
  } else {
    dolgu.intensity = 1.7;
    film.fin.uniforms.exposure.value = GECE_EXP;
  }

  // Gölge haritasını sadece gerektiğinde güncelle (FPS dostu, sıfır takılma!)
  const golgeAn = Math.floor(t * 4);
  if ((sure >= MASA_INIS_BAS && sure <= KOTO_YURU_BIT + 0.5) || golgeAn !== sahneCiz.sonG) {
    sahneCiz.sonG = golgeAn;
    ay.shadow.needsUpdate = true;
  }

  film.render(scene, camera, t, odakMesafe, ay);
}

// ---------- Ana Animasyon Döngüsü ----------
const clock = new THREE.Clock();

function dongu() {
  requestAnimationFrame(dongu);
  if (offlineRenderModu) return;
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = uT.value += dt;
  deniz.material.uniforms.uTime.value = t;

  fx.canli?.(t);
  kose?.guncelle?.(dt);
  if (fx.tak) {
    fx.tak.forEach((o, i) => {
      o.position.y = -1.02 + Math.sin(t * 0.9 + i * 2) * 0.025;
      o.rotation.z = Math.sin(t * 0.7 + i) * 0.03;
    });
  }

  if (darbe > 0.001) darbe = Math.max(0, darbe - dt * 2.6);
  if (flash > 0.001) flash = Math.max(0, flash - dt * 3.5);

  let odakMesafe = 22;
  if (oynuyor) {
    sure += dt;
    if (firtinaGain && audioCtx && !kotoKonustu) {
      if (masaIndi) {
        // Masa indikten sonra tulumla birlikte arka plan rüzgar/fırtına sesi de sakinleşir!
        firtinaGain.gain.setTargetAtTime(0.14, audioCtx.currentTime, 0.35);
      } else {
        const perdeAc = THREE.MathUtils.clamp((sure - 0.9) / 3.2, 0, 1);
        firtinaGain.gain.setTargetAtTime(0.08 + 0.48 * perdeAc, audioCtx.currentTime, 0.3);
      }
    }

    if (!masaIndi && sure >= MASA_INIS_BIT) {
      masaIndi = true;
      darbe = 1.0;
      sokYas = 0;
      tulumKes(false); // Masa yere vurduğu an su altı tulum fonu bıçak gibi kesilir!
      masaInisDarbesiCal();
    }

    if (!kotoKonustu && sure >= KOTO_SES_AN) {
      kotoKonustu = true;
      kotoMerhabaCal();
      kotoRig?.tepkiVer?.('tesbih', 3.6);
    }

    if (!logoSesiCaldi && sure >= LOGO_UCUS_BAS) {
      logoSesiCaldi = true;
      logoUcusSesiCal();
    }

    for (const an of SIMSEK_ANLAR) {
      if (sure >= an && !tetiklenenSimsek.has(an)) {
        tetiklenenSimsek.add(an);
        flash = 1.0;
        if (an !== MASA_INIS_BIT) gokGurultusuCal(an > 32 ? 1.15 : 0.85);
      }
    }

    odakMesafe = sahneAnUygula(sure, t);

    if (sure >= TOPLAM_SURE) {
      oynuyor = false;
      $('son-bar').classList.add('acik');
      if (recorder && recorder.state === 'recording') recorder.stop();
    }
  } else if (durduruldu) {
    odakMesafe = sahneAnUygula(sure, t);
  } else if (sure === 0) {
    perdeGuncelle(0, t);
    odakMesafe = kameraPlaniUygula(0, t);
  }

  sahneCiz(odakMesafe, t);
  if (oynuyor && kayitCtx) kayitKareCiz(sure);
}

sahneKur();
dongu();
