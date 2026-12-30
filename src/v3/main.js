import { piyonYonu } from './piyonYon.js';
import { piyonGolgesi } from './piyonGolge.js';
import { kotoIskeleti } from './kotoIskelet.js';
import { teaserBaslat } from './teaser.js';
import '@fontsource/jersey-10/400.css';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Sinema, NOISE, NL } from './sinema.js';
import { dunya, renkle, KIYI } from './dunya.js';
import { T, D, S, C, IC, KARELER, kare, yerel, piyonNokta, yapiNokta } from './tahtaVeri.js';
import { OY } from './kareler.js';
import { tahtaKur } from './tahtaCiz.js';
import { binaSistemi, SEVIYE_AD } from './tahtaBina.js';
import { koseKur } from './tahtaKose.js';
import { zarSistemi } from './zarEfekt.js';
import { zarTabloSistemi } from './zarTablo.js';
import { oyunAkisiKur } from './oyunAkisi.js';
import { uzakBaglanti } from './baglanti.js';
import { lobiGoster } from './lobi.js';
import { devPanelKur } from './devPanel.js';
import { paraBicimle } from './oyunMotoru.js';
import { karakterMalzemeYukselt, kameraOdakSistemi } from './karakterIsik.js';
import { sesSistemi } from './sesEfekt.js';
import { havaiFisekKur } from './havaiFisek.js';
import { ozelEfektKur } from './ozelEfekt.js';
import { sansKartResimleriOnYukle } from './sansKartSanat.js';

const $ = i => document.getElementById(i), R = (s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; })(31), PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' }); renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(16, 1, 5, 200), film = new Sinema(renderer), uT = { value: 0 }, uRain = { value: 1 }, uAmb = { value: new THREE.Color() }, uSu = { value: new THREE.Color() }; camera.layers.enable(1);

// ---------- Havada ve hafif onde oyun masasi ----------
const MASA_POS = V(.72, 1.28, .72);
const masa = new THREE.Group(); masa.position.copy(MASA_POS); scene.add(masa);
let kareMat = [], secimVurgu = () => {}, varisYak = () => {}, adimYak = () => {}, varisGuncelle = () => {}, varisKapat = () => {}, bina = null, kose = null, akis = null;

const hdDoku = import.meta.glob('./{koto,anil,jokman}/*.png', { eager: true, import: 'default' });
const kotoDoku = hdDoku;
const HD_AYAR = {
  koto: {
    poseCanvasW: 264,
    neckRows: [[79, 64, 100, 64, 83], [86, 56, 108, 56, 86], [91, 50, 113, 50, 91]],
    faceCfg: {
      w: 1221, h: 1288, fw: 51.0, fhScale: 1.20, xOff: 0.4, yOff: 26.8, zOff: 7.4,
      dxL: 340, dxR: 815, eyeRx: 145,
      topY: 635, botY: 678, skinOff: 14,
      hairEndY: 360, browY: 582, browRy: 44,
      mouthX: 580, mouthY: 978, mouthRx: 195,
      jawStart: 1260, jawEnd: 1120,
      pixelW: 52.0,
      color: 0xdec4a6,
    },
  },
  anil: {
    poseCanvasW: 296,
    timeOffset: 3.1,
    neckRows: [[81, 63, 102, 63, 83], [86, 57, 108, 57, 86], [92, 48, 115, 48, 92]],
    faceCfg: {
      w: 611, h: 875, fw: 51.0, fhScale: 1.0, xOff: -0.6, yOff: 30.8, zOff: 6.4,
      dxL: 184, dxR: 424, eyeRx: 68,
      topY: 416, botY: 454, skinOff: 10,
      hairEndY: 190, browY: 378, browRy: 30,
      mouthX: 302, mouthY: 682, mouthRx: 106,
      jawStart: 855, jawEnd: 745,
      pixelW: 52.0,
      color: 0xdec4a6,
    },
  },
  jokman: {
    unifiedHd: true,
    idleAction: 'konus',
    poseCanvasW: 296,
    timeOffset: 6.2,
    unifiedFace: {
      dxL: 73.5, dxR: 93.5, eyeRx: 6.2,
      topY: 44.5, botY: 48.0, skinOff: 1.8,
      mouthX: 83.2, mouthY: 67.2, mouthRx: 7.4,
    },
  },
};
const hdVar = (s) => !!hdDoku[`./${s}/piyon.png`] && !!hdDoku[`./${s}/portre.png`];
OY.forEach((o, i) => {
  const p = $('p' + i); p.style.setProperty('--c', o.c);
  p.innerHTML = `<i></i><div><b>${o.ad}</b><span><u></u>2M<em>0 mülk</em></span></div>`;
  const im = p.firstChild;
  if (hdVar(o.s)) {
    im.style.background = `center / contain no-repeat url("${hdDoku[`./${o.s}/portre.png`]}")`;
    im.style.imageRendering = 'auto';
    im.style.borderColor = 'transparent';
  } else if (o.portre) {
    im.style.backgroundImage = `url(${o.portre})`;
    im.style.backgroundSize = 'cover';
    im.style.backgroundPosition = 'center 22%';
    im.style.imageRendering = 'auto';
  } else {
    const f = () => { const w = im.clientWidth / 34; im.style.backgroundImage = `url(/karakter/${o.s}_dur.png)`; im.style.backgroundSize = `${432 * w}px ${92 * w}px`; im.style.backgroundPosition = `${-(o.s === 'teyze' ? 22 : 19) * w}px ${-15 * w}px`; };
    f(); new ResizeObserver(f).observe(im);
  }
});

// ---------- Doku ve malzeme ----------
const TL = new THREE.TextureLoader(), set = (t, srgb) => { t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }, tex = (n, srgb = true) => set(TL.load(`/doku/${n}.png`), srgb);
const M = {}; ['ahsap', 'ahsap_dik', 'boyali', 'guverte', 'tas', 'parke', 'kiremit', 'siva', 'sac', 'beton', 'ot', 'demir', 'kabuk', 'tugla', 'kilim', 'sade_cati', 'sade_duvar', 'sade_ahsap', 'sade_tas'].forEach(n => M[n] = new THREE.MeshStandardMaterial({ map: tex(n), normalMap: tex(n + '_n', false), roughnessMap: tex(n + '_r', false), normalScale: new THREE.Vector2(1, -1) })); M.sac.metalness = .3; for (const [n, k] of [['ahsap', 1.45], ['ahsap_dik', 1.5], ['tas', 1.35], ['siva', 1.25], ['boyali', 1.3], ['guverte', 1.3]]) M[n].color.setScalar(k); M.kiremit.roughness = 1.35; M.kiremit.color.set('#ffd9c4').multiplyScalar(1.25);
const flat = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: .5, ...o }); Object.assign(M, { bakir: flat('#b5622c', { metalness: .8, roughness: .28 }), porselen: flat('#cfc8b4', { roughness: .25 }), kirmizi: flat('#b3261e', { emissive: '#5a0c08' }), halat: flat('#6f5a3c'), cam: flat('#0b141a', { roughness: .08 }), cay: flat('#c2440f', { emissive: '#d84a0c', emissiveIntensity: 1.1, roughness: .08 }), bardakcam: flat('#dfe9e4', { transparent: true, opacity: .45, roughness: .05 }), altin: flat('#a8823c', { metalness: .7, roughness: .35 }) });
M.pencere = new THREE.MeshBasicMaterial({ map: tex('pencere') }); M.pencere.map.minFilter = THREE.LinearMipmapLinearFilter; M.ampul = new THREE.MeshBasicMaterial(); M.fenerisik = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.8, 2.2) }); for (const [n, c, m] of [['sac_mavi', '#6fb4e0', .25], ['sac_yesil', '#7fd098', .25], ['sac_pas', '#e8915a', .2]]) { M[n] = M.sac.clone(); M[n].color.set(c).multiplyScalar(1.15); M[n].metalness = m; } M.cati = M.sac_yesil; M.temel = M.sade_tas; M.duvar = M.sade_duvar; M.cerceve = flat('#5a3c26', { roughness: .9 }); M.kapi = flat('#7a4a2a', { roughness: .85 }); M.cam2 = flat('#22323a', { roughness: .3 }); M.sicak = new THREE.MeshBasicMaterial(); M.kir_cati = M.sade_cati.clone(); M.kir_cati.color.set('#a8584a'); for (const [n, k, c] of [['cati_koyu', 'sade_cati', '#7c4a42'], ['cati_bakir', 'sade_cati', '#b8704a'], ['cati_pas', 'sade_cati', '#8d7160'], ['duvar0', 'sade_duvar', '#fff4e0'], ['duvar1', 'sade_duvar', '#d8906c'], ['duvar2', 'sade_duvar', '#8fb4bc'], ['duvar3', 'sade_duvar', '#e2bd6e'], ['duvar4', 'sade_duvar', '#a3bd92']]) { M[n] = M[k].clone(); M[n].color.set(c); } OY.forEach((o, i) => { const m = M['cati' + i] = M.sade_cati.clone(); m.color.set(o.c).multiplyScalar(1.05); m.emissive.set(o.c).multiplyScalar(.1); }); M.ampul2 = new THREE.MeshBasicMaterial(); for (const [n, c, b] of [['detay', '#ffffff', 1], ['kiremit', '#b0604e', .55], ['cati', '#b0604e', .55], ['kir_cati', '#b0604e', .55], ['cati_koyu', '#87503f', .55], ['cati_bakir', '#bb7850', .55], ['duvar', '#e9dfca', .62], ['govde', '#e9dfca', .62], ['duvar0', '#ece2cd', .62], ['duvar1', '#cf9070', .62], ['duvar2', '#93b3b8', .62], ['duvar3', '#dcbc72', .62], ['duvar4', '#a6bc94', .62]]) { const m = M['z_' + n] = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82 }); m.color.set(c).multiplyScalar(1.12 / b); } Object.assign(M, { kubbe: flat('#6f8790', { roughness: .6 }), kapi2: flat('#c96a2c', { roughness: .7 }), yunus: flat('#a9bfca', { roughness: .3 }), tente1: flat('#b5402f', { roughness: .9 }), tente2: flat('#e0d3b4', { roughness: .9 }), lahana: flat('#6d9a78', { roughness: .9 }), misir: flat('#9ab04c', { roughness: .9 }), toprak: flat('#57402c', { roughness: 1 }), cicek: flat('#cf7fa8', { roughness: .9 }), tabela: flat('#2c6248', { roughness: .8 }), far: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.25, .85) }), stop: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, .1, .06) }), bal: flat('#d98a14', { emissive: '#c46a08', emissiveIntensity: .55, roughness: .15 }), yaprak: flat('#4f8a3a'), balik: flat('#9fb4bd', { metalness: .4, roughness: .3 }), saman: flat('#b8934a', { roughness: 1 }) }); const DUZ = new Set([M.cerceve, M.kapi, M.cam2, M.sicak, M.fenerisik, M.bal, M.yaprak, M.balik, M.saman, M.altin, M.kirmizi, M.pencere, M.ampul, M.cay, M.porselen, M.bakir]);

const kova = new Map(); let hedef = kova; const koy = (g, m, mx, uv = 1) => { if (!hedef.has(m)) hedef.set(m, []); const q = g.clone(); for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k) && !(k === 'color' && m.vertexColors)) q.deleteAttribute(k); if (uv !== 1 && !DUZ.has(m)) { const u = q.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * uv, u.getY(i) * uv); } hedef.get(m).push(q.applyMatrix4(mx)); };
const mx = (x, y, z, ry = 0, k = 1, rx = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')), V(k, k, k));
const kutu = (x, y, z, a, b, c, m, ry = 0) => { const g = new THREE.BoxGeometry(a, b, c), u = g.attributes.uv, n = g.attributes.normal, p = g.attributes.position; for (let i = 0; i < u.count; i++) { const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)); u.setXY(i, (nx > .5 ? p.getZ(i) : p.getX(i)) / 3, -(ny > .5 ? -p.getZ(i) : p.getY(i)) / 3); } koy(g, m, mx(x, y, z, ry)); };
const ekle = (g, m, x, y, z, o = {}) => { const e = new THREE.Mesh(g, m); e.position.set(x, y, z); e.rotation.set(o.rx || 0, o.ry || 0, 0, 'YXZ'); e.castShadow = !!o.c; e.receiveShadow = o.r !== false; if (o.l) e.layers.set(1); (o.grup || scene).add(e); return e; };
const plane = (w, h, su, sv) => { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * su, (1 - u.getY(i)) * sv); return g; };

// ---------- Isik ----------
const hemi = new THREE.HemisphereLight(0, 0, 1), ay = new THREE.DirectionalLight(0xffffff, 1), dolgu = new THREE.DirectionalLight(0xffffff, 0); ay.castShadow = true; ay.shadow.mapSize.set(1536, 1536); Object.assign(ay.shadow.camera, { left: -14.5, right: 14.5, top: 14.5, bottom: -14.5, near: 1, far: 52 }); ay.shadow.bias = -.0005; ay.shadow.normalBias = .02; dolgu.position.set(10, 12, 14); scene.add(hemi, ay, ay.target, dolgu);
const L = [], isik = (x, y, z, c, i, d = 5, vol = .5) => { const l = new THREE.PointLight(c, i, d, 1.7); l.position.set(x, y, z); l.userData = { i, vol, k: 1 }; scene.add(l); L.push(l); return l; }, hale = (x, y, z, c, i, vol) => L.push({ position: V(x, y, z), color: new THREE.Color(c), userData: { i, vol, k: 1 }, intensity: 0 });

// ---------- Deniz (tahta havada oldugu icin denizde kare kopuk izi yok) ----------
const RVS = 'uniform mat4 textureMatrix; varying vec4 q; varying vec3 w; void main(){ q=textureMatrix*vec4(position,1.); vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }';
const ayna = (geo, body) => new Reflector(geo, { textureWidth: 640, textureHeight: 360, clipBias: .001, multisample: 0, shader: { name: 'ayna', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uTime: { value: 0 }, uRain: { value: 1 }, uS: { value: 0 }, uFog: { value: new THREE.Color() }, uAy: { value: new THREE.Color() }, tN: { value: null } }, vertexShader: RVS, fragmentShader: `uniform sampler2D tDiffuse,tN; uniform float uTime,uRain,uS; uniform vec3 uFog,uAy; varying vec4 q; varying vec3 w; ${NOISE} float ring(vec2 p){ vec2 i=floor(p),f=fract(p)-.5; float t=fract(uTime*1.25+h21(i)*7.); vec2 o=(vec2(h21(i+3.),h21(i+9.))-.5)*.5; return smoothstep(.07,0.,abs(length(f-o)-t*.42))*(1.-t); } vec3 S(vec2 o){ return min(texture2D(tDiffuse,q.xy/q.w+o).rgb,vec3(1.6)); } ${body}` } });
const deniz = ayna(new THREE.PlaneGeometry(130, 130), `${KIYI} float dal(vec2 p,float t){ return fbm(p*vec2(.55,1.35)+vec2(t,-t*.8))*.6+vn(p*vec2(1.7,4.1)+vec2(-t*1.3,t))*.28+vn(p*vec2(4.5,9.)+vec2(t*2.,t*1.4))*.12; }
void main(){ float pk=mix(26.,17.,uS); vec2 p=floor(w.xz*pk)/pk; float t=uTime*mix(.3,.17,uS); vec2 e=vec2(p.x-p.y,p.x+p.y)*.7071; float a=dal(e,t),ax=dal(e+vec2(.08,0.),t)-a,ay=dal(e+vec2(0.,.08),t)-a; vec2 of=vec2(ax*.09,(a-.5)*.03+ay*.16); vec3 c=(S(of)+S(of+vec2(0.,.007))+S(of+vec2(0.,.014)))/3.; float k=-kiyi(w.xz); float sig=exp(-max(k,0.)*.55); vec3 o=mix(uFog*.05,uAy*vec3(.10,.20,.19),sig*.75)*mix(.55+a*.9,.8+a*.4,uS)+c*(.72+a*.35)*mix(1.,.8,uS);
float gl=smoothstep(.028,.05,-ay+ax*.4)*smoothstep(.42,.62,a); float yol=exp(-pow((e.x+5.5)*.16,2.))*.9+.16; o+=uAy*gl*yol*mix(.95,.16,uS); float cr=smoothstep(.69,.73,a); o+=uAy*cr*mix(.22,.05,uS); o+=ring(p*2.2)*uRain*mix(1.,.3,uS)*(uAy*.12+c*.3);
float kp=vn(p*1.5+t*2.)*.24+.1*sin(uTime*1.1+vn(p*.7)*6.); float f2=(step(k,.1+kp)*step(.28,vn(p*5.+t*2.6))+step(abs(k-.62-.2*sin(uTime*.7+vn(p*.4)*5.)),.05)*step(.5,vn(p*3.+t))*.6); o+=uAy*(f2*.4)*mix(1.,.45,uS); gl_FragColor=vec4(o,1.); }`);
deniz.rotation.x = -PI / 2; deniz.position.y = -1.08; scene.add(deniz); deniz.material.uniforms.tN.value = M.parke.normalMap;

const fx = { dipTas: [], tAgac: [] };
isik(MASA_POS.x, MASA_POS.y + 2.6, MASA_POS.z, '#ffd2a0', 9, 6.5, 0);

// ---------- Yagmur, buhar ----------
{ const n = 1300, rp = new Float32Array(n * 6), re = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const a = R() * 30 - 15, b = R() * 9, c = R() * 30 - 15; rp.set([a, b, c, a, b, c], i * 6); re.set([0, 1], i * 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(rp, 3)); g.setAttribute('e', new THREE.BufferAttribute(re, 1)); const y = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT, uRain, uAmb }, vertexShader: 'attribute float e; uniform float uT; varying float a; void main(){ vec3 p=position; p.y=mod(p.y-uT*(9.+fract(p.x*7.7)*4.),9.)-1.; p.y+=e*.42; p.x+=e*.05; a=e; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }', fragmentShader: 'uniform vec3 uAmb; uniform float uRain; varying float a; void main(){ gl_FragColor=vec4(uAmb*(.08+a*.42)*uRain,1.); }' })); y.frustumCulled = false; y.layers.set(1); y.renderOrder = 6; scene.add(y); scene.userData.y = y; }
const buhar = (x, y, z, w, h, col, k, sp = .5) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT, c: { value: new THREE.Color(col) }, k: { value: k }, s: { value: V(w, h, sp) } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 v; uniform float uT,k; uniform vec3 c,s; ${NOISE} void main(){ vec2 p=floor(v*s.xy*40.)/(s.xy*40.); p.x+=p.y*p.y*.22-.04; float wd=.08+p.y*.3; float n=fbm(vec2(p.x*5.,p.y*4.-uT*s.z)); float a=smoothstep(wd,0.,abs(p.x-.5)+(n-.5)*.35*(.25+p.y))*smoothstep(1.,.25,p.y)*smoothstep(0.,.05,p.y); gl_FragColor=vec4(c*a*k*(.4+n),1.); }` })); m.position.set(x, y + h / 2, z); m.rotation.y = PI / 4; m.renderOrder = 5; scene.add(m); return m; };

// ---------- Karakterler: canlı nefes, zıplama squash-stretch ve Koto High-Res 2.5D Piksel Piyon ----------
const sheet = (n, s) => { const t = TL.load(`/karakter/${n}.png`); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; if (s) t.colorSpace = THREE.SRGBColorSpace; return t; };
const sabitCizim = (n, count=6) => { const map = sheet(n, true), nm = sheet(n + '_n', false); map.repeat.x = nm.repeat.x = 1 / count; map.offset.x = nm.offset.x = 0; return { map, nm }; };
const AZ = matchMedia('(prefers-reduced-motion: reduce)').matches;
const BASLA = [0, 6, 14, 29];
const P = OY.map((o, i) => {
  const hd = hdVar(o.s);
  const kotoMu = o.s === 'koto' && !hd;
  const cizim = hd ? null : sabitCizim(kotoMu ? 'koto_bp_dur' : o.s + '_dur');
  // Match the concept proportions after the board camera tilt.
  const bw = hd ? 2.04 * 168 / 486 : kotoMu ? 144 / 72 : 72 / 44;
  const bh = hd ? 2.04 / Math.cos(.615) : kotoMu ? 184 / 72 * 1.12 : 92 / 44 * 1.2;
  const g = hd ? null : new THREE.PlaneGeometry(bw, bh);
  g?.translate(0, bh / 2 - .2, 0);
  const rim = { value: V(0, 0, 0) }, yan = { value: 0 }, tx = { value: kotoMu ? 1 / (144 * 6) : 1 / 432 };
  const basDoku = cizim;
  const unifiedHd = !!HD_AYAR[o.s]?.unifiedHd;
  // Keep the baked light and original palette on the rigged character.
  const m = hd ? new THREE.MeshBasicMaterial({
    map: TL.load(hdDoku[`./${o.s}/piyon.png`], tex => {
      tex.colorSpace = THREE.SRGBColorSpace;
      if (unifiedHd) {
        tex.magFilter = THREE.LinearFilter;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.anisotropy = 4;
      } else {
        tex.magFilter = THREE.NearestFilter;
      }
      tex.needsUpdate = true;
    }),
    side: THREE.DoubleSide, alphaTest: unifiedHd ? .35 : .45, toneMapped: false,
  }) : new THREE.MeshStandardMaterial({
    map: basDoku.map,
    normalMap: basDoku.nm,
    alphaTest: .5,
    roughness: .84,
    side: THREE.DoubleSide,
    normalScale: new THREE.Vector2(1.3, 1.3),
    emissive: '#ffffff',
    emissiveMap: basDoku.map,
    emissiveIntensity: kotoMu ? .14 : .1,
  });
  const { uAktif } = hd ? { uAktif: { value: 0 } } : karakterMalzemeYukselt(m, { rim, yan, tx, uRain });
  const face = !unifiedHd && hd && hdDoku[`./${o.s}/yuz.png`] ? TL.load(hdDoku[`./${o.s}/yuz.png`]) : null;
  const drawnFace = !unifiedHd && hd && hdDoku[`./${o.s}/yuz_cizim.png`] ? TL.load(hdDoku[`./${o.s}/yuz_cizim.png`]) : null;
  for (const ft of [face, drawnFace]) {
    if (!ft) continue;
    ft.colorSpace = THREE.SRGBColorSpace;
    ft.magFilter = THREE.LinearFilter;
    ft.minFilter = THREE.LinearMipmapLinearFilter;
    ft.anisotropy = 4;
  }
  const poseGroups = {};
  const overlayTextures = {};
  if (hd && !unifiedHd) {
    const pozRe = new RegExp(`^\\.\\/${o.s}\\/poz_([a-z]+)_\\d+\\.png$`);
    const ovRe = new RegExp(`^\\.\\/${o.s}\\/on_([a-z]+)\\.png$`);
    for (const k of Object.keys(hdDoku).sort()) {
      const mPoz = k.match(pozRe);
      if (mPoz) {
        const t = TL.load(hdDoku[k]);
        t.colorSpace = THREE.SRGBColorSpace;
        t.magFilter = THREE.NearestFilter;
        (poseGroups[mPoz[1]] ??= []).push(t);
      }
      const mOv = k.match(ovRe);
      if (mOv) {
        const t = TL.load(hdDoku[k]);
        t.colorSpace = THREE.SRGBColorSpace;
        t.magFilter = THREE.NearestFilter;
        overlayTextures[mOv[1]] = t;
      }
    }
  }
  const hdOpt = HD_AYAR[o.s] ? { ...HD_AYAR[o.s], drawnFace } : (drawnFace ? { drawnFace } : null);
  const rig = hd ? kotoIskeleti(m, bw, bh, face, poseGroups, overlayTextures, hdOpt) : null;
  const e = rig?.mesh ?? new THREE.Mesh(g, m);
  e.castShadow = true; e.rotation.y = PI / 4;
  const gs = piyonGolgesi();
  const boy = hd ? .75 : .91;
  const yuz = rig?.mesh.getObjectByName('KotoFace')?.material;
  const yuzRenk = yuz?.color.clone();
  masa.add(e, gs);
  const at = BASLA[i], pos = piyonNokta(at, i, 0, 1).clone(), baseY = pos.y, dir = piyonYonu(at).dir;
  e.position.copy(pos); e.scale.set(dir*boy, boy, boy); yan.value = -.35 * dir;
  gs.position.set(pos.x, baseY + .008, pos.z);
  return { e, m, gs, boy, yuz, yuzRenk, rig, kimlik: o.id, poz:null, azHareket:AZ,
    rim, yan, uAktif, dir, at, pos, baseY, no:i, cizim };
});
const kareHizala = (kareId, haric = null) => {
  const list = P.filter(p => p.at === kareId && p !== haric);
  list.forEach((p, idx) => {
    const hedefPos = piyonNokta(kareId, p.no, idx, list.length);
    p.pos.copy(hedefPos);
    p.baseY = hedefPos.y;
    p.e.position.copy(p.pos);
    p.gs.position.set(p.pos.x, p.baseY + .008, p.pos.z);
  });
};
new Set(BASLA).forEach(k => kareHizala(k));

// ---------- Zar ----------
const zarM = [1, 6, 2, 5, 3, 4].map(n => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), k = (x, y, w, h, r) => { g.fillStyle = r; g.fillRect(x, y, w, h); }; k(0, 0, 32, 32, '#7d1512'); k(2, 2, 28, 28, '#b3241c'); k(3, 3, 26, 26, '#c62d22'); k(3, 3, 26, 1, '#ea6a4a'); k(3, 3, 1, 26, '#ea6a4a'); k(3, 28, 26, 1, '#8f1a16'); const p = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] }[n]; p.forEach(([x, y]) => { const a = 6 + x * 8, b = 6 + y * 8; k(a, b - 1, 5, 7, '#5c0f0d'); k(a - 1, b, 7, 5, '#5c0f0d'); k(a, b, 5, 5, '#ffe9b8'); k(a, b + 4, 5, 1, '#d8a850'); }); const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: t, roughness: .16, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .26 }); });
const YUZ = { 1: V(1, 0, 0), 6: V(-1, 0, 0), 2: V(0, 1, 0), 5: V(0, -1, 0), 3: V(0, 0, 1), 4: V(0, 0, -1) }, zar = [0, 1].map(i => { const m = new THREE.Mesh(new RoundedBoxGeometry(.7, .7, .7, 3, .1), zarM); m.castShadow = true; masa.add(m); return { m, son: V(-.48 + i * .96, .4, .48 - i * .96), q: new THREE.Quaternion(), eks: V(1, .4, .7).normalize() }; });
const yuzle = (z, n, y) => z.q.setFromAxisAngle(V(0, 1, 0), y).multiply(new THREE.Quaternion().setFromUnitVectors(YUZ[n], V(0, 1, 0))); zar.forEach((z, i) => { yuzle(z, [5, 3][i], .3 + i * .5); z.m.position.copy(z.son); z.m.quaternion.copy(z.q); });
const ses = sesSistemi();
const zarFx = zarSistemi({ masa, zar, yuzle, camera, ses });
const havaiFisek = havaiFisekKur({ masa });
const ozelEfekt = ozelEfektKur({ masa, scene, camera, zarFx });
const zarDugme = $('zar'), zarKose = V(0,0,0);
const TEK_EKRAN = new URLSearchParams(location.search).get('tek') === '1';
if (!TEK_EKRAN) zarDugme.disabled = true;
// 3D sahne hazir olana kadar siyah ekranda bos "ZAR AT" dugmesi gorunmesin!
zarDugme.style.visibility = 'hidden';

// Canli yukleme cubugu (lobi modunda altta ince zarif serit, tek ekranda ortada kart)
const yukleEl = document.createElement('div');
yukleEl.id = 'rize-yukle';
yukleEl.style.cssText = TEK_EKRAN
  ? 'position:fixed;inset:0;z-index:45;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:radial-gradient(ellipse at center,#0d252e 0%,#050c10 100%);color:#f3e5c2;font:600 15px/1.4 system-ui,sans-serif;transition:opacity .35s ease;'
  : 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:95;display:flex;align-items:center;gap:10px;padding:8px 16px;border-radius:999px;background:rgba(7,16,22,.9);border:1px solid rgba(216,174,92,.45);color:#e9dfc8;font:600 12px/1 system-ui,sans-serif;box-shadow:0 10px 28px rgba(0,0,0,.6);transition:opacity .35s ease;pointer-events:none;';
yukleEl.innerHTML = TEK_EKRAN
  ? '<div style="font:700 22px Georgia,serif;letter-spacing:.12em;color:#f6df9e">RİZEPOLY</div><div id="ry-txt">3D Rize dünyası yükleniyor... %0</div><div style="width:240px;height:6px;border-radius:99px;background:rgba(255,255,255,.12);overflow:hidden"><div id="ry-bar" style="width:4%;height:100%;background:linear-gradient(90deg,#4eb884,#e4be6c);transition:width .15s"></div></div>'
  : '<span id="ry-txt">3D Rize hazırlanıyor... %0</span><span style="display:inline-block;width:96px;height:5px;border-radius:99px;background:rgba(255,255,255,.14);overflow:hidden"><span id="ry-bar" style="display:block;width:4%;height:100%;background:linear-gradient(90deg,#4eb884,#e4be6c);transition:width .15s"></span></span>';
document.body.append(yukleEl);

// Bina kart ikonlari ve tum sans karti illüstrasyonlarini baslangicta on-yukle (0ms aninda acilis!)
for (let i = 0; i <= 4; i++) {
  const im = new Image();
  im.decoding = 'async';
  im.src = `/doku/bina_${i}.png`;
}
sansKartResimleriOnYukle();

// Cok oyunculu lobi 0.1 saniyede ANINDA acilsin — 3D modeller arka planda inerken arkadaslar odaya girebilsin!
const uzak = TEK_EKRAN ? null : uzakBaglanti({ url: `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws` });
if (uzak) lobiGoster({ baglanti: uzak, OY });
function zarDugmeKonumla() {
  if (zarDugme.disabled || basilan !== null) return;
  let sol = Infinity, sag = -Infinity, alt = -Infinity;
  for (const {m} of zar) {
    for (let i = 0; i < 8; i++) {
      zarKose.set(i & 1 ? .35 : -.35, i & 2 ? .35 : -.35, i & 4 ? .35 : -.35)
        .applyMatrix4(m.matrixWorld).project(camera);
      sol = Math.min(sol, zarKose.x);
      sag = Math.max(sag, zarKose.x);
      alt = Math.max(alt, (1 - zarKose.y) * innerHeight / 2);
    }
  }
  const x = Math.round(THREE.MathUtils.clamp((2 + sol + sag) * innerWidth / 4, 100, innerWidth - 100));
  const y = Math.round(THREE.MathUtils.clamp(alt + 18, 12, innerHeight - 76));
  if (zarDugme.style.left !== x + 'px') zarDugme.style.left = x + 'px';
  if (zarDugme.style.top !== y + 'px') zarDugme.style.top = y + 'px';
}
const zarTablo = zarTabloSistemi({ masa, zar });

// ---------- Modeller, 32 karelik tahta ve arka plan dunyasi (canli yuzdeli yukleme!) ----------
const MODEL_YOLLARI = [
  '/models/sokak.glb', '/models/tahta.glb', '/models/tahta2.glb', '/models/sade.glb',
  '/models/koy.glb', '/models/cevre.glb', '/models/zengin.glb', '/models/tahta_bina.glb', '/models/tahta_kose.glb',
];
const modelYuk = new Array(MODEL_YOLLARI.length).fill(0);
const modelTop = [645e3, 240e3, 1004e3, 56e3, 549e3, 927e3, 29084e3, 1324e3, 2743e3];
const yukleGuncelle = () => {
  const inen = modelYuk.reduce((a, b) => a + b, 0);
  const top = modelTop.reduce((a, b) => a + b, 0);
  const yuzde = Math.min(99, Math.round((inen / Math.max(1, top)) * 100));
  const txt = document.getElementById('ry-txt');
  const bar = document.getElementById('ry-bar');
  if (txt) txt.textContent = TEK_EKRAN ? `3D Rize dünyası yükleniyor... %${yuzde}` : `3D Rize hazırlanıyor... %${yuzde}`;
  if (bar) bar.style.width = `${Math.max(4, yuzde)}%`;
};
const glbYukle = (yol, idx) => new GLTFLoader().loadAsync(yol, (ev) => {
  if (ev.total > 0) modelTop[idx] = Math.max(ev.total, ev.loaded);
  else if (ev.loaded > modelTop[idx]) modelTop[idx] = ev.loaded;
  modelYuk[idx] = ev.loaded;
  yukleGuncelle();
}).then((g) => { modelYuk[idx] = modelTop[idx]; yukleGuncelle(); return g; });

const hazir = Promise.all([
  ...MODEL_YOLLARI.map((yol, i) => glbYukle(yol, i)),
  document.fonts.load('24px "Jersey 10"', 'ÇğışÖÜİçğıöü').catch(() => {}),
]).then(async ([a, b, c2, c3, c4, c5, zg, tb, tk]) => {
  const tahta = await tahtaKur({ masa, M, plane, ekle });
  kareMat = tahta?.kareMat ?? [];
  secimVurgu = tahta?.secimVurgu ?? (() => {});
  varisYak = tahta?.varisYak ?? (() => {});
  adimYak = tahta?.adimYak ?? (() => {});
  varisGuncelle = tahta?.varisGuncelle ?? (() => {});
  varisKapat = tahta?.varisKapat ?? (() => {});
  secili = -1;
  bina = binaSistemi({ masa, glb: tb, M, OY });
  kose = koseKur({ masa, glb: tk, M, isik, buhar, MASA_POS, uT, ay, R, tex });
  const kareEkranNokta = (kareId) => {
    const k = kare(kareId);
    if (!k) return { x: innerWidth / 2, y: innerHeight / 2 };
    const v = new THREE.Vector3(k.x + MASA_POS.x, MASA_POS.y + 0.35, k.z + MASA_POS.z).project(camera);
    const sx = (v.x * 0.5 + 0.5) * innerWidth;
    const sy = (-v.y * 0.5 + 0.5) * innerHeight;
    return {
      x: THREE.MathUtils.clamp(sx, 200, Math.max(200, innerWidth - 200)),
      y: THREE.MathUtils.clamp(sy, 230, Math.max(230, innerHeight - 80)),
    };
  };
  const kareFiyatEkranNokta = (kareId) => {
    const k = kare(kareId);
    if (!k) return { x: innerWidth / 2, y: innerHeight / 2 };
    const [fx, fz] = k.kose ? [k.x, k.z] : yerel(kareId, 0, 0.78);
    const v = new THREE.Vector3(fx + MASA_POS.x, MASA_POS.y + 0.05, fz + MASA_POS.z).project(camera);
    return {
      x: (v.x * 0.5 + 0.5) * innerWidth,
      y: (-v.y * 0.5 + 0.5) * innerHeight,
    };
  };
  const secimHedefAyarla = (idler, renk = '#ffd35c') => {
    tahta?.secimHedefAyarla?.(idler, renk);
    bina?.secimHedefAyarla?.(idler);
    kir = Math.max(kir, 8);
  };
  akis = oyunAkisiKur({
    uzak,
    OY,
    KARELER,
    P,
    bina,
    zarFx,
    zarTablo,
    varisYak,
    varisKapat,
    adimYak,
    kareEtiketGuncelle: tahta?.kareEtiketGuncelle ?? null,
    secimHedefAyarla,
    kareHizala,
    piyonNokta,
    kareEkranNokta,
    kareFiyatEkranNokta,
    tumu,
    odakla: (kareId) => { const k = kare(kareId); kamOdak.odakla(k.x, k.z); },
    kirTetikle: (n = 4) => { kir = Math.max(kir, n); },
    ses,
    havaiFisek,
    ozelEfekt,
  });
  if (!uzak) akis.yeniOyun();
  const teaserAc = () => teaserBaslat({
    P,
    bina,
    hava,
    kam,
    kotoPiyonUrl: kotoDoku['./koto/piyon.png'],
    kotoYuzUrl: kotoDoku['./koto/yuz.png'],
    kirTetikle: (n = 4) => { kir = Math.max(kir, n); },
  });
  if (window.__d) { window.__d.bina = bina; window.__d.kose = kose; window.__d.akis = akis; window.__d.motor = akis.motor; window.__d.teaserAc = teaserAc; }
  devPanelKur({ bina, zarFx, zarTablo, kareEkranNokta: kareFiyatEkranNokta, akis, P, OY, KARELER, piyonNokta, ses, havaiFisek, ozelEfekt, varisYak, adimYak, secimHedefAyarla, kirTetikle: (n = 4) => { kir = Math.max(kir, n); }, teaserAc });
  if (new URLSearchParams(location.search).get('teaser') === '1') {
    setTimeout(teaserAc, 400);
  }
  const bul = n => c5.scene.getObjectByName(n) ?? c4.scene.getObjectByName(n) ?? c3.scene.getObjectByName(n) ?? c2.scene.getObjectByName(n) ?? b.scene.getObjectByName(n) ?? a.scene.getObjectByName(n), parca = (n, k, ov) => { const o = new THREE.Group(); bul(n).traverse(c => { if (c.isMesh) { const m = M[ov?.[c.material.name] ?? c.material.name] ?? M.demir, g = c.geometry.clone(); if (!DUZ.has(m)) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * k * 4 / 3, u.getY(i) * k * 4 / 3); } const e = new THREE.Mesh(g, m); e.castShadow = true; o.add(e); } }); o.scale.setScalar(k); return o; }, kur = (n, x, y, z, ry = 0, k = 1, ov) => { const m = mx(x, y, z, ry, k), zo = hedef !== kova || n === 'iskele' || n === 'fener' ? zg.scene.getObjectByName('Z_' + n) : null; if (zo) return void zo.traverse(c => { if (!c.isMesh) return; const a = c.material.name.slice(2), w = ov?.[a] ?? a; koy(c.geometry, M['z_' + w] ?? M[w] ?? M.z_detay, m); }); bul(n).traverse(c => { if (c.isMesh) koy(c.geometry, M[ov?.[c.material.name] ?? c.material.name] ?? M.demir, m, k * 4 / 3); }); }, kr = (i, n, lx, lz, k, dr = 0, ov) => { const [x, z] = yerel(i, lx, lz); kur(n, x, .02, z, kare(i).r * PI / 2 + dr, k, ov); };
  const tekM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 }), RENK = { ahsap: '#7a5232', ahsap_dik: '#5c3d27', temel: '#8b8980', duvar: '#d8c9a6' }; tekM.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=vColor.rgb*step(1.01,max(vColor.r,max(vColor.g,vColor.b)));'); };
  const tek = (n, k, ov = {}) => { const L = []; bul(n).traverse(c => { if (!c.isMesh) return; const g = c.geometry.clone(), a = c.material.name, r = ov[a] ?? RENK[a], q = r ? new THREE.Color(r) : M[a].color, N = g.attributes.position.count, f = new Float32Array(N * 3); for (const i of Object.keys(g.attributes)) if (i !== 'position' && i !== 'normal') g.deleteAttribute(i); for (let i = 0; i < N; i++) q.toArray(f, i * 3); g.setAttribute('color', new THREE.BufferAttribute(f, 3)); L.push(g); }); const m = new THREE.Mesh(mergeGeometries(L), tekM); m.scale.setScalar(k); m.layers.set(1); m.receiveShadow = true; return m; };
  // deniz: takalar, kaziklar
  fx.tak = [[.08, 8.65, PI / 4], [40, 0, 0], [9.9, 5.4, -.7], [-9.55, -1.63, 1.2]].map(([x, z, r], i) => { const o = new THREE.Group(); a.scene.getObjectByName('taka').traverse(c => { if (c.isMesh) { const g = c.geometry.clone(), u = g.attributes.uv; if (c.material.name !== 'pencere') for (let j = 0; j < u.count; j++) u.setXY(j, u.getX(j) * .36, u.getY(j) * .36); const e = new THREE.Mesh(g, M[c.material.name] ?? M.demir); e.castShadow = true; o.add(e); } }); o.scale.setScalar(.27); o.position.set(x, -1.0, z); o.rotation.y = r; scene.add(o); if (i === 0 || i === 3) isik(x, .3, z, '#ffb060', 3, 4, .8); return o; });
  for (const [x, z] of [[7.49, 1.34], [7.8, 1.04], [-.58, 8.19]]) kur('kazik', x, -.95, z, 0, .42);
  const tas = (x, y, z, k, mt = M.z_detay, rng = R) => { const zt = zg.scene.getObjectByName('Z_tas' + Math.floor(rng() * 4)); if (zt) { let g; zt.traverse(c => { if (c.isMesh) g = c.geometry; }); return koy(g, mt, new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((rng() - .5) * .7, rng() * 6.28, (rng() - .5) * .7)), V(k * (1 + rng() * .3), k * (.75 + rng() * .35), k * (.85 + rng() * .3)))); } const g = new THREE.DodecahedronGeometry(k, 0); g.setIndex([...Array(g.attributes.position.count).keys()]); koy(g, M.tas, new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rng() * 3, rng() * 3, 0)), V(1, .7, 1))); };
  fx.canli = dunya({ scene, M, R, uT, uRain, uAmb, uSu, olcu: n => { const b = new THREE.Box3(); bul(n).traverse(c => { if (c.isMesh) { c.geometry.computeBoundingBox(); b.union(c.geometry.boundingBox); } }); const v = b.getSize(V(0, 0, 0)); return (v.x + v.z) / 2; }, kur, kr, parca, tek, kutu, ekle, plane, isik, hale, buhar, tex, set, yerel, kare, fx, tas, IC, S, hedefle: m => hedef = m ?? kova, koyTup: (c, r) => koy(new THREE.TubeGeometry(c, 30, r, 4), M.demir, new THREE.Matrix4()) });
  { const f = deniz.onBeforeRender; deniz.onBeforeRender = (...q) => { if (document.getElementById('lobi') || (ciz.no & 3) !== 1) return; f.apply(deniz, q); }; }
  for (const [m, g] of kova) { const e = new THREE.Mesh(mergeGeometries(g), m); e.castShadow = m !== M.ampul && m !== M.bardakcam; e.receiveShadow = true; scene.add(e); }
  dokuYumusat(); hava('gece');
  zarDugme.style.visibility = '';
  yukleEl.style.opacity = '0';
  setTimeout(() => yukleEl.remove(), 380);
});

// ---------- Hava ----------
const H = { gece: { hemi: ['#5fa3bc', '#1c2a2a', 1.9], ay: ['#a4e4f0', 3.9, [-13, 11.5, -2.2]], dol: ['#86a6d0', 1.7], fA: '#16414e', fB: '#0a2129', dens: .02, deniz: .55, scat: .012, lamp: 1, win: 1.7, rain: 1, exp: 1.15, bloom: .5, lift: [0, .006, .01], gain: [1.07, 1, .92], sat: 1.05, rim: [.6, 1.25, 1.25], amb: '#7fc0c4', ayc: '#4fa9b5', em: .6, sis: .16, mAy: '#6fc4d0', mAm: '#0f2a33', simsek: 1, dis: .92, exS: 1.12 },
  aksam: { hemi: ['#8ea2d2', '#2a2a38', 2.75], ay: ['#ffb070', 5.4, [-13, 7.5, -1.5]], dol: ['#a08cb4', 1.6], fA: '#5e5c80', fB: '#2b3452', dens: .018, deniz: .5, scat: .009, lamp: .6, win: 1.4, rain: 0, exp: 1.0, bloom: .45, lift: [.01, .003, .006], gain: [1.04, 1, .98], sat: 1.0, rim: [2.2, 1.05, .4], amb: '#ff9a50', ayc: '#b98a94', em: .42, sis: .13, mAy: '#f0a070', mAm: '#2c2c48', simsek: 0, dis: .92, exS: 1.02 },
  sabah: { hemi: ['#b4d0ca', '#2f3d33', 2.0], ay: ['#fff0cc', 3.6, [-11, 13, -1.5]], dol: ['#b8ccc8', 1.2], fA: '#83a099', fB: '#5f7f7e', dens: .024, deniz: .72, scat: .007, lamp: .4, win: 1.2, rain: .3, exp: .98, bloom: .35, lift: [.004, .009, .008], gain: [1.05, 1.02, .93], sat: .95, rim: [1.0, 1.05, .85], amb: '#c4d8d2', ayc: '#b9d4cc', em: .3, sis: .27, mAy: '#dfe6d2', mAm: '#5d7672', simsek: 0, dis: .92, exS: .97 } }; let cur;

let sade = 1; const uB = { value: 0 }, dokuYumusat = () => { const g = new Set(), atla = new Set(kareMat); scene.traverse(o => { for (const m of [o.material].flat()) if (m?.isMeshStandardMaterial && m.normalMap && !atla.has(m) && !Object.hasOwn(m, 'onBeforeCompile') && !g.has(m)) { g.add(m); m.userData.ns = m.normalScale.clone(); m.onBeforeCompile = s => { s.uniforms.uB = uB; s.fragmentShader = 'uniform float uB;\n' + s.fragmentShader.replace('#include <map_fragment>', '#ifdef USE_MAP\n diffuseColor*=texture2D(map,vMapUv,uB);\n#endif'); }; } }); fx.dokular = [...g]; };
const sadelik = () => { const k = sade, h = cur; for (const p of [film.fog, film.dof, film.fin]) p.uniforms.sade.value = k; deniz.material.uniforms.uS.value = k; film.fog.uniforms.dis.value = h.dis; uB.value = k * 1.1; fx.dokular?.forEach(m => m.normalScale.copy(m.userData.ns).multiplyScalar(1 - .5 * k)); fx.marti?.forEach((m, i) => m.e.visible = !k || i % 3 === 0); fx.az?.forEach(m => { m.userData.n ??= m.count; m.count = k ? m.userData.n * .55 | 0 : m.userData.n; }); if (!k) return; scene.userData.y.geometry.setDrawRange(0, 2 * 420); const f = film.fin.uniforms; f.bloom.value = h.bloom * .55; f.exposure.value = h.exp * h.exS; f.lift.value.multiplyScalar(1.6); M.ampul.color.multiplyScalar(.5); M.ampul2.color.multiplyScalar(.45); M.pencere.color.multiplyScalar(.85); M.fenerisik.color.multiplyScalar(.6); if (fx.fenerK) { fx.fenerK.value *= .35; fx.ates.value *= .3; } P.forEach(p => p.rim.value.multiplyScalar(.7)); };
const kar = (a, b, k) => Array.isArray(b) ? b.map((v, i) => kar(a[i], v, k)) : typeof b === 'number' ? a + (b - a) * k : new THREE.Color(a).lerp(new THREE.Color(b), k); let gec = null;
function hava(n) { hava.n = n; document.querySelectorAll('[data-h]').forEach(b => b.setAttribute('aria-pressed', b.dataset.h === n)); if (!cur) return uygula(H[n]); gec = { a: cur, n, t: 0 }; }
const gecis = dt => { gec.t += dt / 2.2; const x = Math.min(1, gec.t), k = x * x * (3 - 2 * x), a = gec.a, b = H[gec.n]; uygula(x >= 1 ? b : Object.fromEntries(Object.keys(b).map(i => [i, kar(a[i], b[i], k)]))); if (x >= 1) gec = null; };
function uygula(h) { cur = h; const u = film.fog.uniforms, f = film.fin.uniforms; hemi.color.set(h.hemi[0]); hemi.groundColor.set(h.hemi[1]); hemi.intensity = h.hemi[2]; ay.color.set(h.ay[0]); ay.intensity = h.ay[1]; ay.position.set(...h.ay[2]).multiplyScalar(1.6);
  // Tint the painted layers together, preserving the baked facial shading.
  for (const p of P) if (p.rig) {
    p.m.color.setScalar(1).lerp(hemi.color,.23).lerp(ay.color,.14);
    p.yuz?.color.copy(p.yuzRenk).multiply(p.m.color);
  }
   dolgu.color.set(h.dol[0]); dolgu.intensity = h.dol[1]; u.fogA.value.set(h.fA); u.fogB.value.set(h.fB); u.dens.value = h.dens; u.scat.value = h.scat; u.deniz.value = h.deniz; uRain.value = h.rain; scene.userData.y.visible = h.rain > 0; uAmb.value.set(h.amb).multiplyScalar(.55); uSu.value.set(h.hemi[0]).multiplyScalar(.5).lerp(uAmb.value, .25); M.pencere.color.setScalar(h.win); M.sicak.color.setRGB(1.9, 1.15, .42).multiplyScalar(h.win * .62); M.ampul2.color.setRGB(2.4, 1.35, .5).multiplyScalar(.3 + .7 * h.lamp); M.ampul.color.setRGB(5, 2.9, 1.2).multiplyScalar(.3 + .7 * h.lamp); f.exposure.value = h.exp; f.bloom.value = h.bloom; f.sat.value = h.sat; f.lift.value.set(...h.lift); f.gain.value.set(...h.gain); { const v = film.hac.uniforms; v.sis.value = h.sis; v.ay.value.set(h.mAy); v.amb.value.set(h.mAm); } M.fenerisik.color.setRGB(5, 3.8, 2.2).multiplyScalar(.35 + .65 * h.lamp); if (fx.fenerK) { fx.fenerK.value = h.lamp ** 1.5; fx.ates.value = h.rain < .05 ? 1 : 0; } { const q = deniz.material.uniforms; q.uRain.value = h.rain; q.uFog.value.set(h.fA); q.uAy.value.set(h.ayc); } P.forEach(p => p.rim.value.set(...h.rim)); kareMat.forEach(m => m.emissiveIntensity = h.em * .24); scene.userData.y.geometry.setDrawRange(0, Infinity); sadelik(); kir = 4; }
$('sade').onclick = () => { sade = 1 - sade; $('sade').setAttribute('aria-pressed', !!sade); $('sade').textContent = sade ? 'Sade görünüm: açık' : 'Sade görünüm: kapalı'; if (cur) uygula(cur); };
if ($('ses-btn')) {
  const sesGuncelle = () => { $('ses-btn').setAttribute('aria-pressed', String(ses.acik)); $('ses-btn').textContent = ses.acik ? 'Ses: açık' : 'Ses: kapalı'; };
  sesGuncelle();
  $('ses-btn').onclick = () => { ses.degistir(); sesGuncelle(); };
}
if ($('hiz-btn')) {
  $('hiz-btn').onclick = () => {
    if (!akis) return;
    const h = akis.hizDegistir();
    $('hiz-btn').setAttribute('aria-pressed', String(h > 1));
    $('hiz-btn').textContent = `Hız: ${h}×`;
  };
}
if ($('yeni-btn')) {
  $('yeni-btn').onclick = () => { gizle(true); akis?.yeniOyun(); };
}
document.querySelectorAll('[data-h]').forEach(b => b.onclick = () => hava(b.dataset.h));
const zarStil = $('zar-stil');
function zarStilSec() {
  document.body.dataset.zar = zarStil.value;
  zarDugme.title = zarStil.selectedOptions[0].text + ' · Değiştir (Z) · Güç için basılı tut, bırakınca at';
}
zarStil.addEventListener('change', zarStilSec);
zarStilSec();

// ---------- Sira, zar ve oyun akisi ----------
let kir = 4;
const kareAd = i => (KARELER[i]?.ad ?? '').replace(/\s+/g, ' ').trim();
// Hem boşluk hem fare tek bir basışa sahip olabilir.
let basilan = null, baslangic = 0;
const zarBaski = new THREE.Matrix4();
const ilkParlaklik = zarM.map(m => m.emissiveIntensity);
const atisGucu = () => THREE.MathUtils.clamp((performance.now()-baslangic-100)/1200,0,1);
function gucIptal() {
  if (basilan === null) return;
  basilan = null;
  zarDugme.classList.remove('kuruluyor','dolu');
  zarDugme.style.removeProperty('--baski');
  for (const {m} of zar) {
    m.matrixAutoUpdate = true;
    m.updateMatrix();
  }
  zarM.forEach((mat,i) => { mat.emissiveIntensity = ilkParlaklik[i]; });
  kir = 2;
}

function gucGoster() {
  if (basilan === null) return;
  if (zarDugme.disabled || $('h').matches(':popover-open')) return gucIptal();
  const guc = atisGucu();
  zarDugme.style.setProperty('--baski', guc.toFixed(3));
  zarDugme.classList.toggle('dolu', guc === 1);
  const t = (performance.now()-baslangic)*.001;
  const faz = 17*t + 12*Math.min(t,1.3)**2 + 31*Math.max(0,t-1.3);
  const gerilim = AZ ? 0 : guc*guc;
  zarM.forEach((mat,i) => {
    mat.emissiveIntensity = ilkParlaklik[i] + guc*.34 + gerilim*.07*Math.sin(t*9);
  });
  if (AZ) return;
  // Sıkıştırmayı dünya ekseninde uygula. Zarların üst yüzü ve tabanı değişmez.
  zar.forEach(({m},i) => {
    const dalga = Math.sin(faz+i*2.6)*gerilim;
    const sy = 1 - .19*guc + .018*dalga;
    const sx = 1/Math.sqrt(sy);
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    zarBaski.makeScale(sx,sy,sx);
    zarBaski.elements[4] = dalga*.05;
    zarBaski.setPosition(m.position.x*(1-sx) + .016*dalga - m.position.y*dalga*.05,
      (m.position.y-.35)*(1-sy), m.position.z*(1-sx)-.012*dalga);
    m.matrix.premultiply(zarBaski);
  });
  kir = 2;
}
function gucBasla(kaynak) {
  if (basilan !== null || zarDugme.disabled || !akis) return;
  gizle(true);
  basilan = kaynak;
  baslangic = performance.now();
  zarDugme.classList.add('kuruluyor');
  gucGoster();
}
function gucBirak(kaynak) {
  if (basilan !== kaynak) return;
  const guc = atisGucu();
  gucIptal();
  akis?.zarTikla(guc);
}
zarDugme.addEventListener('pointerdown', e => {
  if (e.button !== 0 || !e.isPrimary) return;
  gucBasla(e.pointerId);
  if (basilan === e.pointerId) zarDugme.setPointerCapture(e.pointerId);
});
zarDugme.addEventListener('pointerup', e => gucBirak(e.pointerId));
zarDugme.addEventListener('lostpointercapture', e => { if (basilan === e.pointerId) gucIptal(); });
zarDugme.onclick = e => { if (e.detail === 0 && basilan === null) akis?.zarTikla(); };
addEventListener('keyup', e => { if (e.code === 'Space') gucBirak('Space'); });
addEventListener('blur',gucIptal);
$('h').addEventListener('beforetoggle',gucIptal);
$('yeni-btn').addEventListener('click',gucIptal);

// ---------- Kare hover vurgusu ve ipucu ----------
const ray = new THREE.Raycaster(), duz = new THREE.Plane(V(0, 1, 0), -(MASA_POS.y + .02)), hit = V(0, 0, 0);
const kareBul = e => {
  ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera);
  if (!ray.ray.intersectPlane(duz, hit)) return -1;
  const lx = hit.x - MASA_POS.x, lz = hit.z - MASA_POS.z;
  return KARELER.findIndex((_, i) => {
    const k = kare(i), dik = (k.r & 1) === 1;
    const hw = (k.kose || dik ? D : T) / 2, hd = (k.kose || !dik ? D : T) / 2;
    return Math.abs(lx - k.x) <= hw && Math.abs(lz - k.z) <= hd;
  });
};
const ipucu = $('ipucu') ?? (() => { const el = document.createElement('div'); el.id = 'ipucu'; el.hidden = true; document.body.append(el); return el; })();
let secili = -1, bekle = 0;
function vurgu(i) { if (i === secili) return; secili = i; secimVurgu(i); }
function gizle(temizle = false) { clearTimeout(bekle); ipucu.hidden = true; if (temizle) { vurgu(-1); if (!surdu) $('c').style.cursor = ''; } }
for (const olay of ['pointerleave', 'pointerdown', 'wheel']) $('c').addEventListener(olay, () => gizle(true));
addEventListener('keydown', () => gizle(true));
$('c').addEventListener('pointermove', e => {
  const engelli = akis ? (akis.mesgul && !akis.secimModu) : false;
  if (e.buttons || sur || engelli) { gizle(true); return; }
  const i = kareBul(e);
  $('c').style.cursor = i >= 0 && akis?.kareSecilebilirMi(i) ? 'pointer' : '';
  vurgu(i);
  clearTimeout(bekle);
  ipucu.hidden = true;
  if (i < 0) return;
  const cx = e.clientX, cy = e.clientY;
  bekle = setTimeout(() => {
    const eng = akis ? (akis.mesgul && !akis.secimModu) : false;
    if (eng || sur || secili !== i) return;
    const k = KARELER[i]; if (!k) return;
    const f = typeof k.fiyat === 'number' ? (k.fiyat > 0 ? paraBicimle(k.fiyat) : '') : String(k.fiyat || '').replace(/\s+/g, ' ').trim();
    const motor = akis?.motor;
    const m = motor?.mulkGetir(i);
    const parcalar = [kareAd(i)];
    let cerceveRenk = k.renk || '#c4a66a';
    if (m && m.sahip !== null) {
      cerceveRenk = OY[m.sahip]?.c || cerceveRenk;
      parcalar.push(OY[m.sahip]?.ad);
      if (k.tur === 'mulk') parcalar.push(SEVIYE_AD[m.seviye]);
      else if (k.tur === 'gezi') parcalar.push('Gezi');
      if ((m.kesintiTur ?? 0) > 0) parcalar.push(`⚡ KESİNTİ (${m.kesintiTur} tur)`);
      else parcalar.push(`Kira: ${paraBicimle(motor.kiraHesapla(i))}`);
      if (motor.ozelBolgeMi?.(i)) parcalar.push('★ ×2 ŞENLİK');
      if (motor.festival.kare === i) parcalar.push(`×${motor.festival.carpan} FESTİVAL`);
    } else if (k.tur === 'vergi') {
      const vergiTutar = motor?.vergiHesapla?.(motor.aktifOyuncu);
      parcalar.push('Varlığın %8’i (100K–220K)');
      if (Number.isFinite(vergiTutar)) {
        const aktifAd = OY[motor.aktifOyuncu]?.ad;
        parcalar.push(`${aktifAd ? `${aktifAd}: ` : ''}${paraBicimle(vergiTutar)}`);
      }
    } else if (f) {
      parcalar.push(f);
      if (motor?.ozelBolgeMi?.(i)) parcalar.push('★ ×2 ŞENLİK');
    }
    ipucu.textContent = parcalar.filter(Boolean).join(' · ');
    ipucu.style.borderColor = cerceveRenk;
    ipucu.hidden = false;
    ipucu.style.left = Math.max(6, Math.min(innerWidth - ipucu.offsetWidth - 6, cx - ipucu.offsetWidth / 2)) + 'px';
    ipucu.style.top = (cy < 70 ? cy + 25 : cy - ipucu.offsetHeight - 14) + 'px';
  }, 180);
});
$('c').addEventListener('click', e => {
  if (surdu) { surdu = false; return; }
  const idx = kareBul(e);
  if (idx >= 0) akis?.kareTikla(idx);
});

// ---------- Kamera ve gezinme ----------
const kam = { x: 0, z: 0, k: 1, g: 1, cx: .5, cy: .5, gx: .5, gy: .5, mx: 0, my: 0, ox: 0, oy: 0, d: 50 };
const kamOdak = kameraOdakSistemi(kam);
const EN_YAKIN = .19, sinirla = () => { const m = Math.min(1, kam.g) / 2; kam.gx = kam.g >= 1 ? .5 : THREE.MathUtils.clamp(kam.gx, m, 1 - m); kam.gy = kam.g >= 1 ? .5 : THREE.MathUtils.clamp(kam.gy, m, 1 - m); };
const tumu = () => { kam.g = 1; sinirla(); }; let sur = null, surdu = false;
addEventListener('pointermove', e => { kam.mx = e.clientX / innerWidth - .5; kam.my = e.clientY / innerHeight - .5; });
$('c').addEventListener('wheel', e => { e.preventDefault(); const dy = THREE.MathUtils.clamp(e.deltaY * (e.deltaMode ? 33 : e.ctrlKey ? 6 : 1), -160, 160), k = THREE.MathUtils.clamp(kam.g * Math.exp(dy * .0016), EN_YAKIN, 1.12), mx = e.clientX / innerWidth - .5, my = e.clientY / innerHeight - .5; kam.gx += mx * (kam.g - k); kam.gy += my * (kam.g - k); kam.g = k; sinirla(); }, { passive: false });
$('c').addEventListener('pointerdown', e => { surdu = false; if (e.button === 0 && kam.g < 1) sur = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
addEventListener('pointermove', e => { if (!sur || e.pointerId !== sur.id) return; const x = e.clientX - sur.x, y = e.clientY - sur.y; if (!surdu) { if (Math.hypot(x, y) < 5) return; surdu = true; $('c').setPointerCapture(sur.id); } $('c').style.cursor = 'grabbing'; kam.gx -= x / innerWidth * kam.g; kam.gy -= y / innerHeight * kam.g; sur.x = e.clientX; sur.y = e.clientY; sinirla(); });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { sur = null; $('c').style.cursor = ''; });
addEventListener('keydown', e => {
  const inputta = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
  if ($('h').matches(':popover-open')) return;
  if (e.key === 'Escape') { gucIptal(); tumu(); }
  else if (e.code === 'KeyZ' && !inputta && !e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey) {
    const n = zarStil.options.length;
    zarStil.selectedIndex = (zarStil.selectedIndex + (e.shiftKey ? -1 : 1) + n) % n;
    zarStilSec();
  }
  else if (e.code === 'Space' && !inputta && (document.activeElement?.tagName !== 'BUTTON' || document.activeElement === zarDugme || document.activeElement === $('ayar-ac'))) {
    e.preventDefault();
    if (!e.repeat) gucBasla('Space');
  }
});

const hiz = { o: 12, n: -300, k: 1 };
const BUYUK = 1.0; film.dof.uniforms.amt.value = .24;
function boyut() { const w = innerWidth, h = innerHeight; if (!w || !h) return; film.cik = Math.min(Math.max(1, devicePixelRatio), 1080 / h); film.scale = Math.min(film.cik * BUYUK, 960 / h) * hiz.k; renderer.setSize(Math.round(w * film.cik), Math.round(h * film.cik), false); film.size(w, h); camera.aspect = w / h; const t = Math.tan(8 * PI / 180); kam.d = Math.max(14.0 / 2 / t, 20.6 / 2 / t / camera.aspect); camera.far = kam.d + 90; camera.updateProjectionMatrix(); deniz.getRenderTarget().setSize(Math.max(160, film.ow / 3 | 0), Math.max(90, film.oh / 3 | 0)); kir = 4; } addEventListener('resize', boyut); boyut();

const saat = new THREE.Timer(), hed = V(0, 0, 0), sm = { b: 6, t: 9 };
function ciz(now) {
  ciz.no = (ciz.no | 0) + 1; { const n = performance.now(), f = n - (ciz.son ?? n); ciz.son = n; if (f > 3 && f < 120) { if (hiz.n >= 0) hiz.o += (f - hiz.o) * .02; if (++hiz.n > 160 && !hiz.dur) { if (hiz.eski && hiz.o > hiz.eski * .93) { hiz.k = hiz.ek; hiz.dur = 1; boyut(); } else if (hiz.o > 21 && hiz.k > .6) { hiz.eski = hiz.o; hiz.ek = hiz.k; hiz.k *= .86; hiz.n = 0; boyut(); } else hiz.eski = 0; } } }
  saat.update(now); const dt = Math.max(0, Math.min(saat.getDelta(), .05)), t = uT.value += dt; if (gec) gecis(dt); deniz.material.uniforms.uTime.value = t;
  const zf = zarFx.guncelle(dt);
  gucGoster();
  zarTablo.guncelle(dt);
  if (zf.aktif) kir = 2;
  akis?.guncelle(dt, zf);
  if (bina?.guncelle(dt)) kir = 2;
  havaiFisek.guncelle(dt);
  if (ozelEfekt.guncelle(dt)) kir = 2;
  kose?.guncelle(dt);
  varisGuncelle?.(dt);
  const aktifId = akis?.motor?.aktifOyuncu ?? 0;
  P.forEach(p => {
    const aktifMi = p.no === aktifId;
    p.uAktif.value += ((aktifMi ? 1 : 0) - p.uAktif.value) * Math.min(1, dt * 8);

    // Only character posing is sampled on held frames. The camera and FX run normally.
    const frame = p.poz;
    const stance = piyonYonu(frame?.at ?? p.at);
    const {dir,yaw,upper} = stance;
    const tick = Math.floor(t*24);
    p.dir = dir;
    if (p.cizim) {
      const idx = AZ ? 0 : Math.floor((tick+p.no*7)/(aktifMi?4:6))%6;
      p.cizim.map.offset.x = p.cizim.nm.offset.x = idx/6;
    }
    const height = Math.max(0,p.pos.y-p.baseY);
    const squash = AZ ? 1 : (frame?.scale ?? 1);
    const lean = AZ || !frame ? 0 : -frame.sign*frame.lean;
    if (p.rig) {
      p.idleTime = frame || height>.01 ? 0 : (p.idleTime ?? 0)+dt;
      p.rig.pose(t, stance, aktifMi, AZ, p.idleTime);
    }
    p.e.rotation.y = PI/4 + dir*(p.rig ? yaw : upper ? .14 : .035);
    p.e.rotation.z = lean;
    p.e.position.copy(p.pos);
    p.e.scale.set(dir/Math.sqrt(squash),squash,1).multiplyScalar(p.boy);
    p.yan.value = -.35*dir;
    p.gs.userData.updateShadow(ay.position,height);
    p.gs.position.set(p.pos.x, p.baseY + .008, p.pos.z);
  });
  kamOdak.guncelle(dt);
  if (fx.tak) fx.tak.forEach((o, i) => { o.position.y = -1.02 + Math.sin(t * .9 + i * 2) * .025; o.rotation.z = Math.sin(t * .7 + i) * .03; });
  kam.k += (kam.g - kam.k) * (1 - Math.exp(-dt * 9)); { const h = 1 - Math.exp(-dt * (sur && surdu ? 22 : 9)); kam.cx += (kam.gx - kam.cx) * h; kam.cy += (kam.gy - kam.cy) * h; }
  kam.ox += (kam.mx * (1 - sade) - kam.ox) * dt * 2; kam.oy += (kam.my * (1 - sade) - kam.oy) * dt * 2;
  const yaw = PI / 4 + kam.ox * .05 + Math.sin(t * .2) * .004 * (1 - sade), pit = .615 + kam.oy * .04, d = kam.d;
  const sr = !AZ && zf.sarsinti > 0 ? zf.sarsinti * .085 : 0;
  hed.set(MASA_POS.x + kam.x + (sr ? Math.sin(t * 53) * sr : 0), MASA_POS.y + .15 + (sr ? Math.cos(t * 67) * sr * .7 : 0), MASA_POS.z + kam.z + (sr ? Math.sin(t * 47 + 1.3) * sr : 0));
  camera.position.set(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)).multiplyScalar(d).add(hed);
  camera.lookAt(hed); camera.updateMatrixWorld();
  if (Math.abs(kam.k - 1) < .0005) { if (camera.view?.enabled) camera.clearViewOffset(); } else { const w = innerWidth, h = innerHeight; camera.setViewOffset(w, h, w * (kam.cx - kam.k / 2), h * (kam.cy - kam.k / 2), w * kam.k, h * kam.k); }
  ay.shadow.autoUpdate = false; ay.shadow.needsUpdate = kir > 0 || Math.floor(t * 2) !== ciz.g; ciz.g = Math.floor(t * 2); if (kir > 0) kir--;
  const u = film.fog.uniforms; u.bas.value = d + 7; { const y = THREE.MathUtils.smoothstep(1 - kam.k, .15, .6); const f = film.fin.uniforms; f.uzk.value = 1 - y; f.kes.value = 1 - .35 * y; film.dof.uniforms.amt.value = .24 * THREE.MathUtils.smoothstep(kam.k, .72, .96); if (cur) { u.dens.value = cur.dens * .55; film.hac.uniforms.sis.value = cur.sis * .7; } }
  L.forEach((l, i) => { l.intensity = l.userData.i * l.userData.k * (cur?.lamp ?? 1) * .42; if (i < NL) { u.L.value[i].set(l.position.x, l.position.y, l.position.z, l.userData.vol); u.LC.value[i].copy(l.color).multiplyScalar(l.intensity * 2.4); } });
  fx.canli?.(t);
  if (cur?.simsek && !AZ && !sade) { sm.b -= dt; if (sm.b < 0) { sm.b = 9 + Math.random() * 11; sm.t = 0; } sm.t += dt; const f = sm.t < .5 ? Math.max(0, Math.sin(sm.t * 26)) * Math.exp(-sm.t * 7) : 0; dolgu.intensity = cur.dol[1] + f * 5; film.fin.uniforms.exposure.value = cur.exp * (1 + f * .35); }
  film.render(scene, camera, t, d, ay);
  zarDugmeKonumla();
}
hazir.then(() => renderer.setAnimationLoop(ciz)); window.__d = { hiz, hava, film, fx, renderer, scene, camera, kam, ciz, H, P, L, masa, KARELER, yapiNokta, bina: null, kose: null, akis: null, motor: null, zarFx, pikselFx: zarFx.pikselFx, zarTablo, ses, havaiFisek, ozelEfekt };
if (new URLSearchParams(location.search).has('olcum')) {
  const bilgi = document.createElement('output');
  bilgi.style.cssText = 'position:fixed;bottom:6px;left:45%;background:#111;color:white;padding:4px;pointer-events:none';
  document.body.append(bilgi);
  setInterval(() => { bilgi.textContent = hiz.n < 0 ? 'Ölçülüyor' : hiz.o.toFixed(1) + ' ms × ' + hiz.k.toFixed(2); }, 500);
}
