import '@fontsource/jersey-10/400.css';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { buildMaterials, tileTexture, cornerTexture, neonTexture, characterSheet, canvasTex, rng } from './textures.js';
import { Post } from './post.js';

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(); scene.fog = new THREE.FogExp2(0, .02);
const camera = new THREE.PerspectiveCamera(30, 1, .5, 220);
camera.layers.enable(1); const post = new Post(renderer); const M = buildMaterials(); const R = rng(42);
const uTime = { value: 0 }, uFog = { value: scene.background }, uDens = { value: .02 }, uRain = { value: 1 };
const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);} float fbm(vec2 p){return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15;}`;

// ---------- Isiklar ----------
const hemi = new THREE.HemisphereLight(0xffffff, 0x223322, 1); scene.add(hemi);
const key = new THREE.DirectionalLight(0xffffff, 1); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 80 }); key.shadow.bias = -.0006; key.shadow.normalBias = .03; scene.add(key, key.target); key.target.position.set(-5, 0, -5);
const points = []; const addPoint = (x, y, z, c, i, d = 8) => { const l = new THREE.PointLight(c, i, d, 1.8); l.position.set(x, y, z); l.userData.base = i; scene.add(l); points.push(l); return l; };

// ---------- Tahta ----------
const YERLER = [['Anzer', 'Bal yaylası', '#7b4fa3'], ['Pokut', 'Bulutların üstü', '#7b4fa3'], ['Ayder', 'Yayla ve kaplıca', '#7b4fa3'], ['Hemşin', 'Tulum sesi', '#2f8f5b'], ['Çamlıhemşin', 'Fırtına Vadisi', '#2f8f5b'], ['Zil Kale', 'Vadinin bekçisi', '#c98a2b'], ['Fındıklı', 'Sahil ilçesi', '#2c7fb0'], ['Ardeşen', 'Sahil ilçesi', '#2c7fb0'],
  ['Başlangıç', 'Çay demlendi, buyur', null],
  ['Pazar', 'Kız Kalesi', '#c23f35'], ['Çayeli', 'Kuru fasulye molası', '#c23f35'], ['Güneysu', 'Çay yamaçları', '#c23f35'], ['İkizdere', 'Vadi yolu', '#d8743a'], ['Kalkandere', 'Dere boyu', '#d8743a'], ['İyidere', 'Sahil ilçesi', '#3aa39a'], ['Derepazarı', 'Sahil ilçesi', '#3aa39a'], ['Rize Merkez', 'Kale manzarası', '#3aa39a']];
const path = YERLER.map((_, i) => i < 8 ? new THREE.Vector3(.72, 0, -(2.5 + 2 * (7 - i))) : i === 8 ? new THREE.Vector3(.5, 0, .5) : new THREE.Vector3(-(2.5 + 2 * (i - 9)), 0, .72));
const board = new THREE.Group(); scene.add(board);
const ground = new THREE.Mesh(new THREE.BoxGeometry(80, 1.4, 80), M.rock); ground.position.set(1.62 - 40, -.76, 1.62 - 40); ground.receiveShadow = true;
{ const uv = ground.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 80, uv.getY(i) * (i >= 8 && i < 16 ? 80 : 1.4)); } scene.add(ground);
YERLER.forEach(([, , c], i) => {
  const corner = i === 8; const top = new THREE.MeshStandardMaterial({ map: corner ? cornerTexture() : tileTexture(c), roughness: .38 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(corner ? 3 : 1.96, .12, 3), [M.wood_dark, M.wood_dark, top, M.wood_dark, M.wood_dark, M.wood_dark]);
  m.position.set(i < 8 ? 0 : corner ? 0 : path[i].x, -.06, i < 8 ? path[i].z : 0); if (i < 8) m.rotation.y = Math.PI / 2; m.receiveShadow = true; board.add(m);
});

// ---------- Arazi: teras teras cay ----------
const nz = (x, z) => Math.sin(x * .31 + 1.3) * Math.cos(z * .27) + .5 * Math.sin(x * .73 + z * .51);
const rawH = (x, z) => { const d = Math.min(-x, -z) - 1.5; return d < 6 ? 0 : Math.max(0, 7.2 * (1 - Math.exp(-(d - 6) * .1)) + nz(x, z) * Math.min(1, (d - 6) * .2) * .95); };
const STEP = .62; const height = (x, z) => { const r = rawH(x, z) / STEP, f = Math.floor(r), k = r - f; return (f + THREE.MathUtils.smoothstep(k, .72, 1)) * STEP; };
{
  const N = 170, L = 58, g = new THREE.PlaneGeometry(L, L, N, N); g.rotateX(-Math.PI / 2); g.translate(-L / 2 - 1.5, 0, -L / 2 - 1.5);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
  const f = g.toNonIndexed(); f.computeVertexNormals(); const n = f.attributes.normal, q = f.attributes.position, col = new Float32Array(q.count * 3), c = new THREE.Color(), uv = f.attributes.uv;
  for (let i = 0; i < q.count; i++) { const flat = n.getY(i) > .86; c.set(flat ? (q.getY(i) < .05 ? '#55763f' : '#4c8f42') : '#7a5a3c'); c.multiplyScalar(.85 + .3 * Math.abs(Math.sin(q.getX(i) * 3.1 + q.getZ(i) * 2.3))); c.toArray(col, i * 3); uv.setXY(i, q.getX(i), q.getZ(i)); }
  f.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const tex = canvasTex(32, 32, g => { const r = rng(8); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const v = 170 + r() * 85 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 1, 1); } }, true);
  const m = new THREE.Mesh(f, new THREE.MeshStandardMaterial({ vertexColors: true, map: tex, roughness: .85 })); m.receiveShadow = m.castShadow = true; scene.add(m);
  const spots = []; for (let x = -3; x > -46; x -= .42) for (let z = -3; z > -46; z -= .42) { const px = x + (R() - .5) * .1, pz = z + (R() - .5) * .1, r = rawH(px, pz) / STEP, k = r - Math.floor(r); if (r > .3 && k > .1 && k < .66 && nz(px * .5, pz * .5) > -.75) spots.push([px, height(px, pz), pz]); }
  const bush = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.29, 0), new THREE.MeshStandardMaterial({ map: tex, roughness: .55 }), spots.length); const o = new THREE.Object3D();
  spots.forEach(([x, y, z], i) => { o.position.set(x, y + .1, z); const s = .85 + R() * .35; o.scale.set(s, s * .8, s); o.rotation.y = R() * 6; o.updateMatrix(); bush.setMatrixAt(i, o.matrix); bush.setColorAt(i, c.setHSL(.27 + R() * .06, .58, .34 + R() * .2)); });
  bush.receiveShadow = true; bush.layers.set(1); scene.add(bush);
}
// ---------- Uzak daglar ve gok ----------
const diag = new THREE.Vector3(-1, 0, -1).normalize(); const layers = [];
const sky = new THREE.Mesh(new THREE.PlaneGeometry(400, 150), new THREE.ShaderMaterial({ depthWrite: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, moon: { value: new THREE.Color() }, uTime },
  vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec2 v; uniform vec3 a,b,moon; uniform float uTime; ${NOISE} void main(){ vec2 p=(v-.5)*vec2(400.,150.); vec3 c=mix(a,b,smoothstep(-14.,14.,p.y)); float d=length(p-vec2(30.,-3.2)); float cl=fbm(p*vec2(.03,.09)+vec2(uTime*.01,0.)); c+=moon*(smoothstep(3.4,3.15,d)*(1.-smoothstep(.45,.75,cl)*.8)+exp(-d*.12)*.22); c=mix(c,a*1.35,smoothstep(.45,.8,cl)*.6); gl_FragColor=vec4(c,1.);} ` }));
sky.position.copy(diag).multiplyScalar(125).setY(14); sky.rotation.y = Math.PI / 4; scene.add(sky);
[[58, 9.5, 1], [78, 13, 2], [100, 17, 3]].forEach(([dist, hgt, s]) => {
  const sh = new THREE.Shape(); sh.moveTo(-140, -20); for (let i = 0; i <= 140; i++) { const x = -140 + i * 2, t = x * .045 + s * 9; const r = Math.abs(Math.sin(t)) * .5 + Math.abs(Math.sin(t * 2.3 + s)) * .28 + Math.abs(Math.sin(t * 6.1)) * .1 + (i % 2) * .035; sh.lineTo(x, hgt * (.35 + r * .75)); } sh.lineTo(140, -20);
  const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ fog: false })); m.position.copy(diag).multiplyScalar(dist); m.rotation.y = Math.PI / 4; scene.add(m); layers.push(m);
});
// ---------- Sis perdeleri ----------
const mistMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime, uFog, k: { value: .6 } }, vertexShader: 'varying vec2 v; varying vec3 w; void main(){ v=uv; vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
  fragmentShader: `varying vec2 v; varying vec3 w; uniform float uTime,k; uniform vec3 uFog; ${NOISE} void main(){ float n=fbm(vec2(v.x*9.+uTime*.03+w.y*.05,v.y*2.6-uTime*.012)+w.x*.02); float a=smoothstep(.3,.75,n)*smoothstep(0.,.25,v.y)*smoothstep(1.,.45,v.y)*smoothstep(0.,.12,v.x)*smoothstep(1.,.88,v.x); gl_FragColor=vec4(uFog*1.5+.01,a*k);} ` });
[[13, 2.6, 3, 34], [21, 5, 3.6, 50], [32, 7.4, 4.5, 75], [50, 8, 7, 120], [70, 9, 9, 170]].forEach(([d, y, h, w]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mistMat); m.position.copy(diag).multiplyScalar(d).setY(y); m.rotation.y = Math.PI / 4; m.renderOrder = 3; scene.add(m); });

// ---------- Yansimalar: islak tas ve deniz ----------
const RVS = `uniform mat4 textureMatrix; varying vec4 vR; varying vec3 vW; void main(){ vR=textureMatrix*vec4(position,1.); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const mirror = (geo, fs, extra) => new Reflector(geo, { textureWidth: 640, textureHeight: 360, clipBias: .002, multisample: 0, shader: { name: 'ayna', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, ...extra }, vertexShader: RVS, fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime,uRain,uDens; uniform vec3 uFog; varying vec4 vR; varying vec3 vW; ${NOISE}
  float ring(vec2 p){ vec2 i=floor(p); vec2 f=fract(p)-.5; float t=fract(uTime*1.3+h21(i)*7.); vec2 o=(vec2(h21(i+3.),h21(i+9.))-.5)*.5; float d=length(f-o); return smoothstep(.07,0.,abs(d-t*.42))*(1.-t); }
  ${fs}` } });
const shared = { uTime: { value: 0 }, uRain: { value: 1 }, uFog: { value: new THREE.Color() }, uDens: { value: .02 } };
const LG = new THREE.Shape([[1.5, 1.5], [1.5, -20], [-1.5, -20], [-1.5, -1.5], [-20, -1.5], [-20, 1.5]].map(([x, z]) => new THREE.Vector2(x, -z)));
const wet = mirror(new THREE.ShapeGeometry(LG), `void main(){ vec2 p=floor(vW.xz*32.)/32.; float pud=smoothstep(.42,.62,fbm(p*1.1+4.)); float r=ring(p*2.6)*uRain; vec2 j=(vec2(vn(p*5.),vn(p*5.+20.))-.5)*mix(.016,.005,pud)+r*.02; vec3 c=texture2D(tDiffuse,vR.xy/vR.w+j).rgb; vec3 V=normalize(cameraPosition-vW); float f=.1+.9*pow(1.-V.y,3.); gl_FragColor=vec4(min(c,vec3(3.))*f*mix(.22,1.3,pud)*(.35+.65*uRain)+r*.05*uFog*6.,1.); }`, shared);
wet.material.transparent = true; wet.material.blending = THREE.AdditiveBlending; wet.material.depthWrite = false; wet.rotation.x = -Math.PI / 2; wet.position.y = .012; scene.add(wet);
const sea = mirror(new THREE.PlaneGeometry(240, 240), `uniform vec3 deep; void main(){ vec2 p=floor(vW.xz*14.)/14.; float t=uTime*.5; float w1=fbm(vec2(p.x*.7+p.y*.7+t,(p.x-p.y)*.35)), w2=fbm(vec2(p.x*1.9-t,p.y*1.9+t*.7)); vec2 j=vec2((w2-.5)*.035,(w1-.5)*.12); vec3 c=min(texture2D(tDiffuse,vR.xy/vR.w+j).rgb,vec3(3.)); vec3 V=normalize(cameraPosition-vW); float f=.22+.78*pow(1.-V.y,2.5); vec3 o=mix(deep*(.55+w1*.9),c,f); o+=uFog*1.6*smoothstep(.66,.72,w1*.6+w2*.45)*.7;
  float d=max(vW.x,vW.z)-1.62; float foam=step(d,.22+.28*sin(t*1.6+vn(p*.8)*7.)*.6+vn(p*3.)*.4)*step(.33,vn(p*6.+t)); o=mix(o,uFog*3.+.05,foam*.65*step(0.,d)); o+=ring(p*1.6)*uRain*uFog*.7;
  float z=length(cameraPosition-vW); o=mix(uFog,o,exp(-z*z*uDens*uDens)); gl_FragColor=vec4(o,1.); }`, { ...shared, deep: { value: new THREE.Color('#06202b') } });
sea.rotation.x = -Math.PI / 2; sea.position.y = -.72; scene.add(sea);
const mirrors = [wet, sea];

// ---------- Yagmur ----------
const rainN = 2600, rp = new Float32Array(rainN * 6), re = new Float32Array(rainN * 2); for (let i = 0; i < rainN; i++) { const x = R() * 34 - 21, y = R() * 16, z = R() * 34 - 21; rp.set([x, y, z, x, y, z], i * 6); re.set([0, 1], i * 2); }
const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('e', new THREE.BufferAttribute(re, 1));
const rain = new THREE.LineSegments(rg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime, uFog, uRain }, vertexShader: 'attribute float e; uniform float uTime; varying float a; void main(){ vec3 p=position; float s=13.+fract(p.x*7.7)*6.; p.y=mod(p.y-uTime*s,16.)-.7; p.y+=e*.55; p.x+=e*.07; a=e; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }', fragmentShader: 'uniform vec3 uFog; uniform float uRain; varying float a; void main(){ gl_FragColor=vec4((uFog*2.2+.05)*(.25+a*.5)*uRain,1.); }' }));
rain.frustumCulled = false; rain.renderOrder = 5; scene.add(rain);

// ---------- Isik huzmesi, duman ----------
const coneMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 } }, vertexShader: 'varying float y; varying vec3 n,e; void main(){ y=uv.y; vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); e=normalize(-p.xyz); gl_Position=projectionMatrix*p; }', fragmentShader: 'uniform float k; varying float y; varying vec3 n,e; void main(){ float f=pow(abs(dot(n,e)),1.6); gl_FragColor=vec4(vec3(1.,.55,.2)*f*y*y*.3*k,1.); }' });
const smokeMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime, uFog }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 v; uniform float uTime; uniform vec3 uFog; ${NOISE} void main(){ vec2 p=v; p.x+=-p.y*p.y*.35+.05; float w=.05+p.y*.24; float n=fbm(vec2(p.x*6.,p.y*5.-uTime*.55)); float a=smoothstep(w,w*.3,abs(p.x-.5)+(n-.5)*.22*(.3+p.y))*smoothstep(1.,.35,p.y)*smoothstep(0.,.04,p.y); gl_FragColor=vec4(uFog*1.9+.03,floor(a*5.+.5)/5.*.6); }` });

// ---------- Karakterler ----------
const actors = [];
function actor(type, x, z, y = 0) {
  const map = characterSheet(type); const g = new THREE.PlaneGeometry(1.36, 1.7); g.translate(0, .83, 0); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, .75, .66);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, alphaTest: .5, roughness: .8, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .16, side: THREE.DoubleSide })); m.castShadow = true; m.position.set(x, y, z); m.rotation.y = Math.PI / 4; scene.add(m);
  const a = { m, map, frame: 0, back: 0, flip: 1, type }; actors.push(a); return a;
}
const setFrame = a => { a.map.offset.set(a.frame * .25, a.back ? 0 : .5); a.m.scale.x = a.flip; };
const pawn = actor('cayci', path[8].x, path[8].z); const fisher = actor('balikci', -5.0, 3.4, -.05); const kem = actor('kemence', -1.0, 1.0);
let at = 8, dir = 1, walking = null;
const ad = document.getElementById('ad'), alt = document.getElementById('alt'), zar = document.getElementById('zar');
const label = () => { ad.textContent = YERLER[at][0]; alt.textContent = YERLER[at][1]; };
label();
zar.onclick = () => { if (walking) return; const n = 1 + Math.floor(Math.random() * 6); zar.disabled = true; zar.textContent = `Zar: ${n}`; walking = { left: n, t: 0, from: at }; stepNext(); };
function stepNext() { if (at + dir < 0 || at + dir >= path.length) dir *= -1; walking.from = at; at += dir; walking.t = 0; const d = path[at].clone().sub(path[walking.from]); pawn.back = d.x + d.z < 0 ? 1 : 0; pawn.flip = d.x - d.z < 0 ? -1 : 1; }

// ---------- Modeller ----------
const ready = new GLTFLoader().loadAsync('/models/rize.glb').then(({ scene: s }) => {
  const get = n => { const src = s.getObjectByName(n); return (x, y, z, ry = 0, k = 1) => { const o = src.clone(); o.traverse(c => { if (c.isMesh) { c.material = M[c.material.name] ?? c.material; c.castShadow = c.receiveShadow = true; } }); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(k); scene.add(o); return o; }; };
  const [konak, ev, serender, fabrika, taka, kale, ladin, lamba, iskele] = ['konak', 'ahsap_ev', 'serender', 'fabrika', 'taka', 'kale', 'ladin', 'lamba', 'iskele'].map(get);
  const H = Math.PI / 2; const onTile = (i, f, k) => i < 8 ? f(-.72, 0, path[i].z, H, k) : f(path[i].x, 0, -.72, 0, k);
  [[7, konak, .82], [6, ev, .95], [4, serender, .95], [3, konak, .82], [1, ev, .95], [9, ev, .95], [10, konak, .82], [12, serender, .95], [13, ev, .95], [15, konak, .82]].forEach(([i, f, k]) => onTile(i, f, k));
  fabrika(-5.6, 0, -5.6, Math.PI / 4, 1.05);
  const hill = (f, x, z, r, k = 1) => f(x, height(x, z) - .05, z, r, k);
  hill(konak, -9.5, -13.5, H * .7); hill(ev, -14.5, -10.5, H * .3, 1.1); hill(serender, -11.8, -9.6, H * .4); hill(ev, -11, -17.5, H * .8, 1.1); hill(konak, -19.5, -13, H * .3); hill(kale, -13.2, -22, H * .6, 1.5); hill(ev, -23, -17, H * .4, 1.1);
  for (let i = 0; i < 90; i++) { const x = -3 - R() * 36, z = -3 - R() * 36, d = Math.min(-x, -z); if (d < 7.5 ? (Math.hypot(x + 5.6, z + 5.6) < 3.4 || d < 3) : R() > .75 && d < 14) continue; hill(ladin, x, z, R() * 6, .75 + R() * .8); }
  boats.push(taka(-1.7, -.7, 5.4, .55, 1.05), taka(5.0, -.7, -6.2, .95)); iskele(-5, 0, 1.5);
  [[1.25, -1.25, Math.PI], [-7.5, 1.3, H], [-13.5, 1.3, H], [1.3, -3.5, Math.PI], [1.3, -9.5, Math.PI], [1.3, -15.5, Math.PI], [-4.4, 4.9, H]].forEach(([x, z, r], i) => {
    lamba(x, i === 6 ? -.05 : 0, z, r); const lx = x + Math.cos(r) * .27, lz = z - Math.sin(r) * .27; addPoint(lx, 1.2, lz, '#ff9a45', 7, 7.5);
    const c = new THREE.Mesh(new THREE.ConeGeometry(.85, 1.35, 14, 1, true), coneMat); c.position.set(lx, .7, lz); c.renderOrder = 4; scene.add(c);
  });
  const neon = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.5), new THREE.MeshBasicMaterial({ map: neonTexture(), transparent: true, alphaTest: .4, color: new THREE.Color(4.2, .55, .5), side: THREE.DoubleSide })); neon.position.set(-4.75, 3.15, -4.75); neon.rotation.y = Math.PI / 4; scene.add(neon); neon.userData.neon = true; glow.push(neon);
  glow.light = addPoint(-3.9, 2.9, -3.9, '#ff3a3a', 14, 10); addPoint(-3.6, .9, -3.6, '#ffab5a', 7, 7);
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(4, 7), smokeMat); const ch = new THREE.Vector3(-1.55, 4.3, -.75).multiplyScalar(1.05).applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 4).add(new THREE.Vector3(-5.6, 0, -5.6)); sm.position.copy(ch).add(new THREE.Vector3(0, 3.4, 0)); sm.rotation.y = Math.PI / 4; sm.renderOrder = 4; scene.add(sm);
  setMood('gece');
});
const boats = [], glow = [];

// ---------- Hava ----------
const MOODS = {
  gece: { fog: '#17324a', dens: .0125, a: '#2f5d7c', b: '#0a1424', moon: '#bcd8f2', hemi: ['#6b97c8', '#22342c', 1.25], key: ['#9cc4f5', 2.6, [-6, 20, 14]], lamp: 1, rain: 1, exp: 1.25, lift: [0, .012, .03], gain: [1.06, 1, .94], mist: .4, bloom: .5 },
  aksam: { fog: '#7d5568', dens: .0105, a: '#f2a05e', b: '#4a4680', moon: '#ffdf9e', hemi: ['#93a2d6', '#3d3a30', 1.5], key: ['#ffb070', 4.4, [-20, 11, 14]], lamp: .8, rain: .0, exp: 1.0, lift: [.01, .006, .03], gain: [1.04, 1, .94], mist: .3, bloom: .45 },
  sabah: { fog: '#8fa9ad', dens: .021, a: '#c3d2ce', b: '#7d9aa6', moon: '#fff1cf', hemi: ['#d3e4e6', '#53624a', 2.1], key: ['#fff0d0', 1.6, [10, 18, -8]], lamp: .35, rain: .25, exp: .86, lift: [.0, .01, .012], gain: [1.02, 1.01, .97], mist: .6, bloom: .3 }
};
function setMood(n) {
  const m = MOODS[n]; scene.background.set(m.fog); scene.fog.color.set(m.fog); scene.fog.density = m.dens; uDens.value = m.dens; uRain.value = m.rain;
  sky.material.uniforms.a.value.set(m.a); sky.material.uniforms.b.value.set(m.b); sky.material.uniforms.moon.value.set(m.moon);
  hemi.color.set(m.hemi[0]); hemi.groundColor.set(m.hemi[1]); hemi.intensity = m.hemi[2]; key.color.set(m.key[0]); key.intensity = m.key[1]; key.position.set(...m.key[2]).add(key.target.position);
  points.forEach(p => p.intensity = p.userData.base * m.lamp); coneMat.uniforms.k.value = m.lamp; M.win_on.color.setRGB(3.4, 1.65, .5).multiplyScalar(.35 + m.lamp * .65); mistMat.uniforms.k.value = m.mist;
  layers.forEach((l, i) => l.material.color.set(m.fog).multiplyScalar(.5).lerp(new THREE.Color(m.a), .12 + i * .2));
  mirrors.forEach(r => { const u = r.material.uniforms; u.uRain.value = m.rain; u.uFog.value.set(m.fog); u.uDens.value = m.dens; });
  sea.material.uniforms.deep.value.set(m.fog).multiplyScalar(.45); const f = post.fin.uniforms; f.exposure.value = m.exp; f.bloom.value = m.bloom; f.lift.value.set(...m.lift); f.gain.value.set(...m.gain); rain.visible = m.rain > 0; setMood.lamp = m.lamp;
  document.querySelectorAll('[data-hava]').forEach(b => b.setAttribute('aria-pressed', b.dataset.hava === n));
}
document.querySelectorAll('[data-hava]').forEach(b => b.onclick = () => setMood(b.dataset.hava));
const SIZES = [['ince', 2], ['orta', 3], ['iri', 4]]; let si = 1; const pk = document.getElementById('piksel');
pk.onclick = () => { si = (si + 1) % 3; pk.textContent = 'Piksel: ' + SIZES[si][0]; resize(); };

// ---------- Kamera ----------
const cam = { yaw: Math.PI / 4, pitch: .24, dist: 18, target: new THREE.Vector3(-1.6, 2.1, -1.6), goal: new THREE.Vector3(-1.6, 2.1, -1.6) }; let drag = null;
const cv = renderer.domElement; cv.onpointerdown = e => { drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); }; cv.onpointerup = cv.onpointercancel = () => drag = null;
cv.onpointermove = e => { if (!drag) return; cam.yaw = THREE.MathUtils.clamp(cam.yaw - (e.clientX - drag[0]) * .003, .15, 1.42); cam.pitch = THREE.MathUtils.clamp(cam.pitch + (e.clientY - drag[1]) * .003, .16, 1.1); drag = [e.clientX, e.clientY]; };
cv.addEventListener('wheel', e => { e.preventDefault(); cam.dist = THREE.MathUtils.clamp(cam.dist * (1 + Math.sign(e.deltaY) * .08), 9, 34); }, { passive: false });
function resize() { const w = innerWidth, h = innerHeight; if (!w || !h) return; renderer.setSize(w, h, false); post.pixel = Math.max(1, Math.round(SIZES[si][1] * h / 900 * 1.0)) || 1; post.resize(w, h); camera.aspect = w / h; camera.fov = w < h ? 50 : 34; camera.updateProjectionMatrix(); mirrors.forEach(m => m.getRenderTarget().setSize(post.W, post.H)); }
addEventListener('resize', resize); resize();

const timer = new THREE.Timer();
function frame(now) {
  timer.update(now); const dt = Math.min(timer.getDelta(), .05), t = uTime.value += dt; mirrors.forEach(m => m.material.uniforms.uTime.value = t);
  if (walking) { walking.t += dt * 1.9; const k = Math.min(1, walking.t); pawn.m.position.lerpVectors(path[walking.from], path[at], k); pawn.frame = Math.floor(t * 8) % 4; if (k >= 1) { label(); if (--walking.left > 0) stepNext(); else { walking = null; zar.disabled = false; zar.textContent = 'Zar at'; pawn.back = 0; } } } else pawn.frame = Math.floor(t * 1.6) % 2 ? 0 : 0;
  kem.frame = Math.floor(t * 7) % 4; actors.forEach(a => { a.m.rotation.y = cam.yaw; setFrame(a); });
  boats.forEach((b, i) => { b.position.y = -.68 + Math.sin(t * 1.1 + i * 2) * .05; b.rotation.z = Math.sin(t * .9 + i) * .035; });
  if (glow.light) { const f = (Math.sin(t * 31) > .93 && Math.sin(t * 2.3) > .55) ? .25 : 1; glow[0].material.color.setRGB(4.2 * f, .55 * f, .5 * f); glow.light.intensity = 14 * f * setMood.lamp; }
  cam.goal.set(-1.6, 2.1, -1.6).lerp(pawn.m.position, .72); cam.goal.y = 2.1; cam.target.lerp(cam.goal, 1 - Math.exp(-dt * 2.5));
  const sway = drag ? 0 : Math.sin(t * .22) * .02; const y = cam.yaw + sway, cp = Math.cos(cam.pitch); camera.position.set(Math.sin(y) * cp, Math.sin(cam.pitch), Math.cos(y) * cp).multiplyScalar(cam.dist).add(cam.target); camera.lookAt(cam.target);
  post.render(scene, camera, t, cam.dist);
}
ready.then(() => { renderer.setAnimationLoop(frame); document.body.dataset.hazir = '1'; });
window.__d = { cam, setMood, renderer, post, scene, camera };
