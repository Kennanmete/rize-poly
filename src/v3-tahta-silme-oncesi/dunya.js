// Tahtanin dunyasi: karsi kiyi ve koyler, dere, selale, kopru, hayvanlar, teleferik, martilar...
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NOISE, ADA } from './sinema.js';
import { bitkiler, zemin, maske } from './doga.js';
import { caylik, yamaç } from './caylik.js';
import { koyYollari } from './patika.js';
import { sahilSeridi, patikaEkseni } from './yuzey.js';
const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), ss = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, SQ = Math.SQRT1_2;
export { KIYI } from './sinema.js';
const KY = s => 10.9 - .07 * s * s + Math.sin(s * .55) * .7 + Math.sin(s * 1.37 + 1) * .35, adaK = (s, d) => Math.max(...ADA.map(([a, b, q]) => q - Math.hypot(s - a, d - b) + .16 * Math.sin(s * 2.3 + d * 1.9))), kiyi = (s, d) => Math.max(d - KY(s), adaK(s, d));
// duzlukler: [saga, uzaga, yaricap, yukseklik] -> degirmen yaylasi, cay fabrikasi
const KL = s => Math.hypot(1, -.14 * s + .385 * Math.cos(s * .55) + .4795 * Math.cos(s * 1.37 + 1)), qk = (s, d) => Math.max((d - KY(s)) / KL(s), adaK(s, d)), kp = (s, q) => [s, KY(s) + q * KL(s)];
const DUZLUK = [[-10.2, 7.7, 2.1, -.6], [9.9, 7.2, 2.0, -.6]];
// bitkisiz duzlukler: cami avlusu, cay bahcesi
const CB = kp(6.75, 1.95), CM = kp(-4.9, 2.08), DUZ2 = [[...CM, 1.45, -.62], [...CB, .85, -.62]], DUZ = [...DUZLUK, ...DUZ2];
// ---------- Dere (saga, uzaga) ----------
// su yuzeyi yukseklikleriyle: UST tepeden selaleye, DP selale havuzundan denize
const egri = (L, n) => new THREE.CatmullRomCurve3(L.map(([s, d, y]) => V(s, y, d)), false, 'centripetal').getSpacedPoints(n);
const DP = egri([[-11.05, 9.66, -.7], [-11.1, 9.1, -.7], [-11.15, 8.3, -.71], [-11.05, 7.5, -.72], [-11.2, 6.95, -.73], [-11.2, 6.5, -.76], [-10.98, 6.05, -.86], [-10.6, 5.75, -.98], [-10.2, 5.48, -1.03], [-9.7, 5.2, -1.04], [-9.2, 4.95, -1.045], [-8.85, 4.8, -1.05]], 96), UST = egri([[-12.3, 14.2, 1.25], [-11.7, 12.8, .85], [-11.2, 11.4, .58], [-11.05, 9.7, .5]], 60);
const dereB = (s, d) => { if (s < -13.4 || s > -8.2 || d < 4 || d > 15) return [9, 0]; let m = 81, y = 0; for (const p of d > 9.72 ? UST : DP) { const u = (p.x - s) ** 2 + (p.z - d) ** 2; if (u < m) { m = u; y = p.y; } } return [Math.sqrt(m), y]; }, dere = (s, d) => dereB(s, d)[0];
const dolu = (s, d) => DUZ.some(([a, b, q]) => Math.hypot(s - a, d - b) < q - .05) || dere(s, d) < .6;
export const SU = `${NOISE} vec3 su(vec2 m,float hiz,vec3 c){ vec2 p=floor(m*44.)/44.; float n=vn(vec2(p.x*11.,p.y*3.4-hiz))*.65+vn(vec2(p.x*23.+4.,p.y*7.-hiz*1.7))*.35; return c*(.12+.3*n)*vec3(.75,1.,1.08)+c*smoothstep(.56,.66,n)*.75; }`;
export function renkle(g, f) { const p = g.attributes.position, c = new Float32Array(p.count * 3), k = new THREE.Color(); for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3; f(k, x, y, z); for (let j = 0; j < 3; j++) k.toArray(c, (i + j) * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
export function dunya(X) {
  const { scene, M, R, uT, uRain, uAmb, uSu, kur, kr, kutu, ekle, plane, isik, hale, buhar, tex, set, yerel, kare, fx, hedefle, IC, S } = X, an = []; const N2 = (x, y) => Math.sin(x * 1.7 + y * .6) * .5 + Math.sin(y * 2.3 - x * .8 + 2) * .3 + Math.sin(x * 4.1 + y * 3.7) * .2;
  // ---- kart yardimcisi: kameraya bakan piksel bitkiler ----
  const ruzgar = q => { q.uniforms.uT = uT; q.vertexShader = 'uniform float uT;\n' + q.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
    vec2 ip=instanceMatrix[3].xz; transformed.x+=(sin(uT*.85+ip.x*.8+ip.y*.6)*.034+sin(uT*1.9+ip.x*2.7)*.01)*position.y;
    #endif`); };
  const mk = {}, kart = (n, w, h, L, o = {}) => { mk[n] ??= new THREE.MeshStandardMaterial({ map: tex(n), alphaTest: .5, side: THREE.DoubleSide, roughness: .75, color: o.renk || '#e4efd0' }); mk[n].alphaToCoverage = true; mk[n].onBeforeCompile = ruzgar; const g = plane(w, h, 1, 1); g.translate(0, h / 2, 0); const m = new THREE.InstancedMesh(g, mk[n], L.length), Q = new THREE.Object3D(), k = new THREE.Color(); Q.rotation.y = PI / 4; L.forEach(([x, y, z, s = 1], i) => { Q.position.set(x, y - .02, z); const f = R() > .5 ? 1 : -1; Q.scale.set(s * f, s, s); Q.updateMatrix(); m.setMatrixAt(i, Q.matrix); const v = .72 + R() * .5; m.setColorAt(i, k.setRGB(v * (.9 + R() * .25), v, v * (.85 + R() * .2))); }); m.castShadow = o.c !== false; m.receiveShadow = true; m.frustumCulled = false; if (o.y) m.layers.set(1); if (o.az) { m.layers.set(1); (fx.az ??= []).push(m); } (o.grup || scene).add(m); return m; };
  // ---------- Karsi kiyi: Karadeniz daglari ----------
  const uzak = new THREE.Group(); scene.add(uzak); fx.uzak = uzak; const kova2 = new Map();
  const yuk = (s, d) => { const q = qk(s, d); if (q < -.5) return -1.7; let h = -1.45 + ss(q, -.34, .05) * .72; const ak = adaK(s, d), L = KL(s), t = Math.max(0, d - KY(s) - 1.75 * L); if (ak > (d - KY(s)) / L) {
      h += ss(ak, .3, .65) * .3;
      if (s < 0) return h;
      const basamak = (ss(ak,.8,1) + ss(ak,1.25,1.45))*.3;
      // Kulübe ve kovanın altı düz kalır, denize bakan bahçe kesintisiz eğim alır.
      const yamac = ss(ak,.55,1.54)*.6;
      return h + basamak + (yamac-basamak)*ss(d,-5.7,-6.14);
    }
    const dag = t * .3 * (.72 + .3 * Math.sin(s * .33 + 2) + .22 * Math.sin(s * .71 + .5)) + ss(t, .3, 3) * (.35 * Math.sin(s * 1.3 + d) + .3 * Math.cos(d * 1.1 - s * .6)); // Köyün arkasında keskin tümsekler yerine iki yumuşak sırt.
    const pay = ss(s,-8.8,-7.3)*ss(s,-1,-2.8)*ss(q,1.6,2.85)*ss(d,17.5,15.5);
    const bahce = .27*(d-10.65)+.76*yamaç(s,d);
    h += Math.min(4.2, Math.max(0, dag+(bahce-dag)*pay)); for (const [a, b, r, y] of DUZ) { const w = ss(Math.hypot(s - a, d - b), r + (a === CM[0] ? 1.48 : .7), r); h += (y - h) * w * ss(q, 1.0, 1.35); }
    if (s < -8 && d > 9) { const u = ss(Math.abs(s + 11.05), 1.7, 1.0) * ss(d, 9.7, 9.86); h += (Math.max(.66, h) - h) * u; } const [dm, dy] = dereB(s, d); if (dm < .6) h += (Math.min(h, dy - .13) - h) * ss(dm, .52, .24); return h; }, dun = (s, d) => [(s - d) * SQ, (-s - d) * SQ];
  // yer tutma: hicbir sey baska bir seyin ustune konmasin
  const ENG = fx.eng = [], tut = (ad, s, d, r) => { ENG.push([ad, s, d, r]); }, bos = (s, d, r) => ENG.every(([, a, b, e]) => Math.hypot(s - a, d - b) > e + r) && dere(s, d) > r + .3, capi = (n, k) => (n==='kev3' ? 5.07 : n==='kev2' ? 5.747982 : X.olcu(n)) * k * .5; fx.den = { qk, yuk, KY, KL, dere, kp };
  const koyCayi = (s,d) => s > -8.1 && s < -2.35 && d < 13.85+.43*Math.cos(s*2) && qk(s,d)>1.88;
  const MK = maske(), wS = s => .26 * Math.sin(s * .62) + .045 * Math.sin(s * 1.38), nB = (s, d) => N2(s * .5, d * .5), egim = (s, d) => { const h = yuk(s, d); return [(yuk(s + .06, d) - h) / .06, (yuk(s, d + .06) - h) / .06]; };
  // arazi boyasi: cay siralari, sahil yolu, patikalar (hepsi piksel izgarasinda, dusuk karsitlikla)
  const yf = kp(9.5, .85), ym = kp(-4.9, .85), yg = kp(6.75, .85);
  const YOLLAR = [[...kp(-9.6, .85), -10.0, 6.75], [-10.0, 6.75, -10.55, 6.62], [-10.0, 6.75, -10.2, 7.25], [-10.0, 6.75, -9.6, 8.2], [-11.85, 6.6, -12.4, 6.75], [...yf, 9.6, 6.5], [9.6, 6.5, 8.75, 7.3], [9.6, 6.5, 9.9, 6.8], [...ym, CM[0], CM[1] - .4], [...yg, CB[0], CB[1]]], arazi = q => { q.uniforms.uMk = { value: MK.t }; for (const n of ['cim', 'orman', 'toprak', 'kaya']) { const [a, b] = zemin(n); q.uniforms['z_' + n] = { value: a }; q.uniforms['n_' + n] = { value: b }; } const f = x => x.toFixed(2); q.vertexShader = 'attribute vec2 yol; varying vec2 vYol; varying vec3 vW; varying float vNy;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(position,1.)).xyz; vNy=normal.y; vYol=yol;'); q.fragmentShader = `varying vec2 vYol; varying vec3 vW; varying float vNy; uniform sampler2D uMk,z_cim,z_orman,z_toprak,z_kaya,n_cim,n_orman,n_toprak,n_kaya; vec3 zN; float zK; ${NOISE} float seg(vec2 p,vec2 a,vec2 b){ vec2 u=p-a,v=b-a; return length(u-v*clamp(dot(u,v)/dot(v,v),0.,1.)); }\n` + q.fragmentShader.replace('#include <map_fragment>', '').replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(normalize(inverseTransformDirection(normal,viewMatrix)+zN*zK),0.)).xyz);').replace('#include <color_fragment>', `
    { vec2 P=vW.xz; float s=(P.x-P.y)*.7071,d=-(P.x+P.y)*.7071, k=d-(10.9-.07*s*s+sin(s*.55)*.7+sin(s*1.37+1.)*.35), kl=length(vec2(1.,-.14*s+.385*cos(s*.55)+.4795*cos(s*1.37+1.))), q=k/kl, g=vn(P*34.), dz=0.; ${DUZ.map(([a, b, r]) => `dz=max(dz,1.-smoothstep(${f(r - .1)},${f(r + .35)},length(vec2(s-(${f(a)}),d-(${f(b)})))));`).join(' ')}
      vec4 mk=texture2D(uMk,(vec2(s,d)+vec2(18.,10.))/vec2(36.,32.)); if(abs(s)>17.95||d>21.8||d<-9.8) mk=vec4(0.);
      vec2 m=vec2(s,d)*.5; float n=sin(m.x*1.7+m.y*.6)*.5+sin(m.y*2.3-m.x*.8+2.)*.3+sin(m.x*4.1+m.y*3.7)*.2, bg=vn(P*.55+3.)*.6+vn(P*1.9+11.)*.4, ince=vn(P*6.);
      vec2 u1=P/1.55, u2=mat2(.8,.6,-.6,.8)*P/2.1, uk=vec2(s,-vW.y*1.15)/1.15;
      vec3 face=normalize(cross(dFdx(vW),dFdy(vW)));
      float side=smoothstep(.28,.75,abs(dot(face.xz,vec2(.7071,-.7071))));
      vec2 rockSide=vec2(d,-vW.y*1.15)/1.15;
      vec3 stone=mix(texture2D(z_kaya,uk).rgb,texture2D(z_kaya,rockSide).rgb,side);
      vec3 c1=mix(texture2D(z_cim,u1).rgb,texture2D(z_cim,u2).rgb,smoothstep(.35,.65,bg)), c2=texture2D(z_orman,u1).rgb, ck=mix(stone,texture2D(z_kaya,P/1.7).rgb,smoothstep(.5,.72,vNy)), ct=texture2D(z_toprak,P/1.6).rgb;
      float or=smoothstep(.02,.3,n+(ince-.5)*.35)*step(.9,q); vec3 cy=mix(c1*mix(vec3(.78,.9,.72),vec3(1.28,1.12,.8),smoothstep(.3,.7,bg)),c2*(.72+.5*bg),or); zN=vec3(texture2D(n_cim,u1).xy*2.-1.,0.).xzy*vec3(1.,1.,-1.); zN=mix(zN,vec3(texture2D(n_orman,u1).xy*2.-1.,0.).xzy*vec3(1.,1.,-1.),or);
      float cay=(1.-smoothstep(.0,.14,n+(ince-.5)*.1))*smoothstep(1.95,2.15,q)*(1.-dz)*smoothstep(.55,.72,vNy)*(1.-smoothstep(.2,.5,mk.r)); cy=mix(cy,mix(ct*.42,c2*.55,smoothstep(.3,.6,ince)),cay*.8);
      float us=smoothstep(-.8,-.7,vW.y+(ince-.5)*.05), dk=1.-smoothstep(.56,.7,vNy+(dot(ck,vec3(.33))-.16)*.5+(ince-.5)*.12); dk=max(dk,1.-us); vec2 nk=mix(texture2D(n_kaya,uk).xy,texture2D(n_kaya,rockSide).xy,side)*2.-1.; ck*=.62+.4*bg; ck=mix(ck,ck*vec3(.8,1.05,.6),smoothstep(.5,.7,bg)*.7); cy*=mix(1.,.72+.28*smoothstep(-.7,-.45,vW.y),step(d,3.)); diffuseColor.rgb=mix(cy*.86,ck,dk); zN=mix(zN,vec3(nk.x*.7071*(1.-2.*side),nk.y,-nk.x*.7071),dk); zK=mix(.55,1.1,dk);
      float y=9.; ${YOLLAR.map(q => `y=min(y,seg(vec2(s,d),vec2(${f(q[0])},${f(q[1])}),vec2(${f(q[2])},${f(q[3])})));`).join(' ')} float tl=dot(ct,vec3(.33)); vec2 nt=texture2D(n_toprak,P/1.6).xy*2.-1.; float ta=1.-smoothstep(.08,.17,y+(ince-.5)*.08-(tl-.14)*.2); ta=max(ta,smoothstep(.3,.55,mk.r+(ince-.5)*.3+(tl-.14)*.6)*max(step(.9,q),step(d,-3.))); diffuseColor.rgb=mix(diffuseColor.rgb,ct*.9,ta*.95); zN=mix(zN,vec3(nt.x,0.,-nt.y),ta); diffuseColor.rgb*=1.-.55*mk.g*step(.9,max(q,step(d,2.)));
      if(vYol.y>0.){
        float metre=vYol.x, en=vYol.y, a=abs(en-.62);
        vec2 kt=vec2(metre*9.,en*15.);
        kt.x+=floor(kt.y)*.5;
        vec2 kenar=abs(fract(kt)-.5);
        float derz=smoothstep(.405,.49,max(kenar.x,kenar.y));
        vec3 tas=vec3(.196,.19,.17)*(.9+.2*h21(floor(kt)))*(.99-.22*derz);
        zN=vec3(0.); zK=0.;
        float iz=smoothstep(.02,.05,abs(abs(a-.126)-.066));
        vec3 asfalt=vec3(.052,.054,.058)*(.86+.28*g)*(.92+.16*ince)*(.94+.06*iz);
        float serit=1.-smoothstep(.008,.014,a);
        serit*=1.-smoothstep(.225,.26,abs(fract(metre*2.8)-.5));
        asfalt=mix(asfalt,vec3(.32,.3,.22)*(.8+.3*g),serit);
        vec3 bordur=vec3(.235,.23,.21)*(.83+.17*smoothstep(.0,.05,fract(metre*4.)));
        diffuseColor.rgb=en<.335?tas:(en<.365||en>.872?bordur:asfalt);
      } }`); };
  // ag kiyi cizgisini izler (falezlerde zikzak olmasin); adalar kendi sik aginda
  { const nS = 280, ps = [], ns = [], E = [-.6]; while (E.at(-1) < 43) { const e = E.at(-1); E.push(e + (e < .3 ? .09 : e < 1.8 ? .15 : .276)); } const ag = (n, m, sd, tur) => { const P = (i, j) => { const [s, d] = sd(i, j), [x, z] = dun(s, d); const h = yuk(s, d), hs = (yuk(s + .05, d) - h) / .05, hd = (yuk(s, d + .05) - h) / .05, n = V(-(hs - hd) * SQ, 1, (hs + hd) * SQ).normalize(); return [x, h + (tur === 2 ? .006 : 0), z, d, s, n.x, n.y, n.z]; }; let on = null; for (let i = 0; i <= n; i++) { const q = []; for (let j = 0; j <= m; j++) q.push(P(i, j)); if (on) for (let j = 0; j < m; j++) { const a = on[j], b = q[j], c = q[j + 1], e = on[j + 1]; if (Math.max(a[1], b[1], c[1], e[1]) < -1.6 || a[3] > 35.5 || e[3] < -12.5) continue; if (tur === 1 && [a, b, c, e].every(v => v[4] > -13 && v[4] < -8.2 && v[3] > 4 && v[3] < 14.6)) continue; const yon = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0; for (const v of yon ? [a, b, c, a, c, e] : [a, c, b, a, e, c]) { ps.push(v[0], v[1], v[2]); ns.push(v[5], v[6], v[7]); } } on = q; } };
    ag(nS, E.length - 1, (i, j) => { const s = -31 + 62 * i / nS; return [s, KY(s) + Math.min(E[j], 1.8) * KL(s) + Math.max(0, E[j] - 1.8)]; }, 1); ag(76, 164, (i, j) => [-13.1 + i * .066, 3.9 + j * .066], 2); for (const [a, b, r] of ADA) ag(48, 48, (i, j) => [a + (i / 24 - 1) * (r + .85), b + (j / 24 - 1) * (r + .85)]);
    const yol = sahilSeridi(ps,ns,kp,dun);
    const g = new THREE.BufferGeometry(); g.setAttribute('yol',new THREE.BufferAttribute(yol,2)); g.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(ns, 3)); const uv = []; for (let i = 0; i < ps.length; i += 3) uv.push(ps[i] / 3, (ps[i + 2] + ps[i + 1]) / 3); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    let ix = 0; const nr = g.attributes.normal, kb = new THREE.Color('#6d5a40').multiplyScalar(.85); renkle(g, (k, x, y, z) => { const ny = (nr.getY(ix * 3) + nr.getY(ix * 3 + 1) + nr.getY(ix * 3 + 2)) / 3; ix++; const n = N2(x, z); if (y < -.62) k.set(ny > .8 ? '#8d8a7c' : '#5f5d58'); else k.set('#8fb878').lerp(new THREE.Color('#c8e29a'), ss(n, -.1, .3)).multiplyScalar(.9 + n * .2).lerp(kb, ss(ny, .72, .5) * .8); });
    const m = M.ot.clone(); m.vertexColors = true; m.color.set('#ffffff'); m.normalScale.multiplyScalar(.28); m.onBeforeCompile = arazi; const e = new THREE.Mesh(g, m); e.receiveShadow = true; uzak.add(e); }
  // arabalar
  // yol boyunca esit hizla giden arabalar: egri uzunluk tablosu
  { const Q = [], N = (a, q) => kp(a, q); let u = 0; for (let i = 0; i <= 340; i++) { const a = -17 + i * .1; if (i) { const p = N(a, .62), o = N(a - .1, .62); u += Math.hypot(p[0] - o[0], p[1] - o[1]); } Q.push(u); } const yolda = (l, q) => { l = THREE.MathUtils.euclideanModulo(l, u); let a = 1, b = 340; while (a < b) { const m = a + b >> 1; Q[m] < l ? a = m + 1 : b = m; } return N(-17 + (a - 1 + (l - Q[a - 1]) / (Q[a] - Q[a - 1])) * .1, q); };
    const AR = fx.araba = [], F = [[1, [['dolmus', '#d9d4c4'], ['kamyon', '#4d7f93'], ['araba', '#d6b24a'], ['araba', '#7d8a86']]], [-1, [['araba', '#a83a30'], ['dolmus', '#5f97b5'], ['kamyon', '#b0653a']]]]; for (const [y, L] of F) L.forEach(([n, c], i) => { const m = X.tek(n, .19, { govde: c }); uzak.add(m); AR.push(m); const o = (i + (y < 0 ? .37 : 0)) * u / L.length, q = .62 - y * .125; an.push(t => { const l = o + t * .5 * y, [s, d] = yolda(l, q), [s2, d2] = yolda(l + y * .12, q), [x, z] = dun(s, d), [x2, z2] = dun(s2, d2); m.position.set(x, -.721, z); if (Math.abs(s2 - s) < 1) m.rotation.y = Math.atan2(z - z2, x2 - x); }); }); }
  // ---------- Dere + selale + kopru + degirmen ----------
  const suM = (govde, u = {}) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uT, c: uSu, ...u }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 v; uniform float uT; uniform vec3 c; ${SU} ${govde}` });
  const dus = (x,y,z,w,h,ry) => {
    const g=new THREE.PlaneGeometry(w,h,16,20), p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const u=g.attributes.uv.getX(i), t=1-g.attributes.uv.getY(i);
      const yay=.126*Math.sqrt(t)-.022;
      const dalga=.014*Math.sin(u*19+t*4)+.008*Math.cos(u*31-t*3);
      p.setXYZ(i,w*(u-.5)*(1+.14*t),h*(.5-t),h*(yay+dalga));
    }
    const m=suM(`void main(){
      float t=1.-v.y;
      float girinti=vn(vec2(v.x*18.,t*3.-uT*2.));
      float kenar=abs(v.x-.5);
      if(kenar>.425+.075*girinti) discard;
      vec3 k=su(vec2(v.x*.46,t*.76),uT*3.4,c);
      float iz=vn(vec2(floor(v.x*32.)*.37,t*2.-uT*2.));
      float kopuk=.36*smoothstep(.67,.99,t)+.13*(1.-smoothstep(.0,.09,t));
      k=k*(.83+.57*iz)+c*(kopuk+.28*smoothstep(.52,.86,iz)+.14*smoothstep(.36,.48,kenar));
      gl_FragColor=vec4(k,1.);
    }`);
    return ekle(g,m,x,y+h/2,z,{ry,r:false});
  };
  const yon = s => { const t = (KY(s + .02) - KY(s - .02)) / .04; return Math.atan2((t + 1) * SQ, (-t + 1) * SQ); };
  const yer = (s, d) => { const [x, z] = dun(s, d); return [x, yuk(s, d), z]; }, koyD = (n, s, d, k, ry = PI / 4, ov) => { const [x, y, z] = yer(s, d); tut(n, s, d, capi(n, k)); kur(n, x, y - .02, z, ry, k, ov); return [x, y, z]; }, KIR = { cati: 'kir_cati', kiremit: 'kir_cati', sac_pas: 'cati_pas' };
  kr(18, 'kayalik', 0, -.6, .115); { const [x, z] = yerel(18, 0, -.5); dus(x, .02, z, .21, .57, 0); buhar(x, 0, z + .1, .6, .5, '#a9d6d6', .3, .5); }
  // ---------- Sol yayla: selale, dere, tas kopru, degirmen, serender, inekler ----------
  hedefle(kova2);
  const serit = (P, w0, son) => { const ps = [], uv = [], id = [], N = P.length - 1; let l = 0; P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(N, i + 1)], t = V(b.x - a.x, 0, b.z - a.z).normalize(), w = w0 + .03 * Math.sin(i * .5) + (son ? .1 * ss(i, N - 14, N) : 0); if (i) l += p.distanceTo(P[i - 1]); for (const g of [-1, 1]) { const [x, z] = dun(p.x - t.z * w * g, p.z + t.x * w * g); ps.push(x, p.y, z); uv.push(g * .5 + .5, l); } if (i) { const q = i * 2; id.push(q - 2, q - 1, q, q - 1, q + 1, q); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); uzak.add(new THREE.Mesh(g, suM(`void main(){ vec3 k=su(vec2(v.x*.42,v.y),uT*1.2,c); k+=c*step(.42+.05*sin(v.y*21.+uT*3.),abs(v.x-.5))*.4; ${son ? `if(vn(floor(v*vec2(12.,26.)))<smoothstep(${(l - .75).toFixed(2)},${l.toFixed(2)},v.y)*1.1) discard;` : ''} gl_FragColor=vec4(k,1.); }`))); }; serit(DP, .23, 1); serit(UST, .21);
  // kiyi taslari: yolun ve koprulerin altina girmeden
  for (const P of [DP, UST]) P.forEach((p, i) => { if (i % 2 === 0 || i < 2) return; const o = P[i - 1], t = V(p.x - o.x, 0, p.z - o.z).normalize(); for (const g of [-1, 1]) { const w = .33 + R() * .07, s = p.x - t.z * w * g, d = p.z + t.x * w * g, q = qk(s, d); if ((q > -.02 && q < 1.0) || q < -.3 || Math.abs(d - 6.6) < .28) continue; const [x, y, z] = yer(s, d); X.tas(x, Math.max(y, p.y - .06) + .03, z, .06 + R() * .07); } });
  // selale: ustteki dere yayla falezinden havuza duser
  { const [x, z] = dun(-11.05, 9.69); uzak.add(dus(x, -.72, z, .455, 1.22, PI / 4), buhar(x + .14, -.75, z + .14, 1.0, .7, '#a9d6d6', .3, .5)); for (let i = 0; i < 26; i++) { const g = i % 2 ? 1 : -1, s = -11.05 + g * (.36 + R() * .85), u = R(), [a, b] = dun(s, 9.62 + R() * .16); X.tas(a, -.62 + u * 1.2, b, .13 + R() * .13); } tut('selale', -11.05, 9.7, .5); }
  koyD('kopru', -11.2, 6.6, .135);
  // Su düşüşünün dibinde keskin düz kenarı kıran köpük.
  { const [x,z]=dun(-11.05,9.55);
    const kopuk = suM(`void main(){
      vec2 p=v-.5; float r=length(p);
      float w=vn(floor(p*27.)*.34+vec2(uT*.48,uT*.68));
      if(r>.27+w*.24)discard;
      gl_FragColor=vec4(c*vec3(1.45,1.65,1.7)*(.65+w),.82*(1.-smoothstep(.18,.48,r)));
    }`);
    kopuk.transparent=true; kopuk.depthWrite=false;
    ekle(new THREE.PlaneGeometry(.69,.5),kopuk,x,-.687,z,{rx:-PI/2,ry:PI/4,r:false});
    const [sx,sz]=dun(-11.05,9.715);
    const dudak=suM(`void main(){
      float n=vn(vec2(floor(v.x*22.)*.83,v.y*2.+uT*2.7));
      float a=length((v-.5)*vec2(1.,.84));
      if(a>.3+n*.23) discard;
      gl_FragColor=vec4(c*vec3(1.1,1.33,1.45)*(.79+.42*n),.85*(1.-smoothstep(.19,.48,a)));
    }`);
    dudak.transparent=true; dudak.depthWrite=false;
    ekle(new THREE.PlaneGeometry(.5,.18),dudak,sx,.516,sz,{rx:-PI/2,ry:PI/4,r:false});
  }
  // yol koprusu: kemerli tas kopru, yol ve kaldirim ustunden, dere altindan gecer
  { let s0 = -10, e = 9; for (const p of DP) { const u = Math.abs(qk(p.x, p.z) - .5); if (p.z < 5.9 && u < e) { e = u; s0 = p.x; } } const c = kp(s0, .5), a = kp(s0 - .15, .5), b = kp(s0 + .15, .5), [x, z] = dun(...c), [xa, za] = dun(...a), [xb, zb] = dun(...b), ry = Math.atan2(za - zb, xb - xa), W = 1.5, H = .4, D = .96; const sh = new THREE.Shape([[-W / 2, -H], [-.36, -H], ...[...Array(9)].map((_, i) => [-Math.cos(i * PI / 8) * .36, -H + .02 + Math.sin(i * PI / 8) * .27]), [.36, -H], [W / 2, -H], [W / 2, 0], [-W / 2, 0]].map(([u, v]) => new THREE.Vector2(u, v))), g = new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false }); g.translate(0, 0, -D / 2); ekle(g, M.sade_tas, x, -.733, z, { ry }); const sag = V(Math.cos(ry), 0, -Math.sin(ry)), on = V(Math.sin(ry), 0, Math.cos(ry)); const kat = (q0, q1, y, h, m, w = W) => { const o = (q0 + q1) / 2 - .5; kutu(x - on.x * o, y, z - on.z * o, w, h, q1 - q0, m, ry); }; 
    // Parapetlerin kapak taşları ve ayakları
    for (const q of [.035,.945]) {
      kat(q-.03,q+.03,-.678,.126,M.sade_tas);
      for(let i=-4;i<=4;i++){
        const u=i*W/9, v=.5-q;
        const px=x+on.x*v+sag.x*u, pz=z+on.z*v+sag.z*u;
        kutu(px,-.605,pz,W/9-.003,.023,.083,M.sade_tas,ry);
        if(i%4===0){
          kutu(px,-.665,pz,.074,.176,.092,M.sade_tas,ry);
          kutu(px,-.571,pz,.088,.018,.105,M.sade_tas,ry);
        }
      }
    }
    fx.den.kopru=[s0,W];
  }
  { const k = .15, [x, y, z] = koyD('degirmen', -10.38, 7.6, k, PI / 4, KIR), p = X.parca('carksu', k), o = V(-2.62 * k, 1.5 * k, 0).applyAxisAngle(V(0, 1, 0), PI / 4); p.position.set(x + o.x, y + o.y, z + o.z); p.rotation.set(0, PI / 4, 0, 'YXZ'); uzak.add(p); an.push(t => p.rotation.x = t * .8); isik(x + .7, y + .6, z + .7, '#ff9d4a', 5, 4, .22); }
  // Şelale yamacından değirmenin ahşap oluğuna gelen su.
  {
    const s=-10.77, bas=8.18, son=9.77, taban=yuk(-10.38,7.6)+.43;
    const [x,z]=dun(s,(bas+son)/2);
    kutu(x,taban-.012,z,.157,.028,son-bas,M.ahsap_dik,PI/4);
    for(const yan of [-.073,.073]){
      const [a,b]=dun(s+yan,(bas+son)/2);
      kutu(a,taban+.021,b,.015,.06,son-bas,M.ahsap,PI/4);
      for(const d of [8.65,9.23,9.54]){
        const [p,q]=dun(s+yan,d), y=yuk(s+yan,d)-.08;
        if(y<taban) kutu(p,(y+taban)/2,q,.026,taban-y,.026,M.ahsap_dik,PI/4);
      }
    }
    serit([V(s,taban+.019,son),V(s,taban+.018,bas),V(s,taban+.017,7.54)],.039);
    const [a,b]=dun(s,7.54);
    uzak.add(dus(a,taban-.22,b,.106,.24,PI/4));
  }
  // ---------- Koy: cami, cay bahcesi, mendirek, balik ciftligi ----------
  { const [cx, cy, cz] = koyD('cami', ...CM, .165, yon(CM[0])); isik(cx + .6, cy + 1.3, cz + .6, '#ffaa55', 5.5, 5.5, .25); } koyD('cardak', CB[0] + .35, CB[1] + .3, .15, yon(CB[0]), KIR); for (const [a, b] of [[-.42, .38], [-.42, -.22], [.32, -.36]]) koyD('semsiye', CB[0] + a, CB[1] + b, .15); koyD('sepet', CB[0] - .55, CB[1] - .42, .16);
  for (let i = 0; i < 15; i++) { const u = i / 14, [x, z] = dun(-7.95 + 1.3 * u + (R() - .5) * .16, 6.85 - .65 * u + (R() - .5) * .16); X.tas(x, -1.02, z, .17 + R() * .13); } for (let i = 0; i < 12; i++) { const u = i * PI / 6, [x, z] = dun(-6.6 + Math.cos(u) * .46, 6.3 + Math.sin(u) * .46); X.tas(x, -1.04, z, .17 + R() * .1); }
  for (const [a, b] of [[-5.15, -7.05], [-4.25, -7.95], [-3.35, -8.85]]) { const [x, z] = dun(a, b); kur('kafes', x, -1.08, z, 0, .135); }
  koyD('serender', -8.45, 8.95, .185, yon(-8.45)); koyD('kev1', -12.6, 7.0, .125, yon(-12.6), KIR); koyD('saman', -9.35, 9.0, .18); koyD('saman', -9.75, 9.3, .14); for (const [a, b] of [[-8.35, 7.25], [-7.98, 7.3], [-9.75, 5.95]]) if (qk(a, b) > 1.05) koyD('cit', a, b, .165, yon(a));
  // ---------- Sag yaka: cay fabrikasi, konak, teleferik ----------
  { const [x, y, z] = koyD('fabrika', 10.2, 7.35, .135, PI / 2); fx.duman = buhar(x - 1.2 * .135, y + 17 * .135, z - 5.6 * .135, 2.2, 2.8, '#8aa4a8', .3, .3); uzak.add(fx.duman); isik(x + .8, y + .6, z + .8, '#ff9a48', 5, 4, .22); }
  koyD('konak', 8.45, 8.05, .135, yon(8.45), KIR); koyD('tezgah', ...kp(8.65, 1.52), .16, yon(8.65), { porselen: 'sade_duvar' }); koyD('sepet', ...kp(8.2, 1.5), .16); koyD('sandik', 9.35, 6.95, .22, .3); koyD('sandik', 9.28, 6.68, .18, .8); koyD('fici', 9.12, 6.86, .17);
  { const A = [10.9, 5.1], O = [11.75, 7.3], B = [12.8, 9.7], yo = (p, h) => { const [x, y, z] = yer(...p); return V(x, y + h, z); }, k = .19, a = yo(A, .72), o = yo(O, 7.3 * k), b = yo(B, .72), ry = Math.atan2(a.z - b.z, b.x - a.x), n = V(Math.sin(ry), 0, Math.cos(ry)).multiplyScalar(.23); kur('tdirek', o.x, o.y - 7.3 * k - .02, o.z, ry, k); tut('direk', ...O, .2);
    for (const [p, c] of [[A, a], [B, b]]) { const y = c.y - .72; kutu(c.x, y - .06, c.z, .8, .36, .8, M.sade_tas, ry); kur('cardak', c.x, y + .1, c.z, ry, .92 / X.olcu('cardak'), KIR); tut('istasyon', ...p, .46); }
    const sark = (p, q, d) => new THREE.QuadraticBezierCurve3(p, p.clone().add(q).multiplyScalar(.5).add(V(0, -d, 0)), q), hat = g => { const [p, q, r] = [a, o, b].map(v => v.clone().addScaledVector(n, g)), c = new THREE.CurvePath(); c.add(sark(p, q, .16)); c.add(sark(q, r, .16)); return c; }; fx.kabin = []; [hat(-1), hat(1)].forEach((c, i) => { c.curves.forEach(e => X.koyTup(e, .009)); const m = X.parca('kabin', .16); uzak.add(m); fx.kabin.push(m); an.push(t => { const u = (Math.sin(t * .11 + i * PI) * .5 + .5) * .94 + .03; m.position.copy(c.getPointAt(u)); m.rotation.z = Math.sin(t * 1.1 + i) * .04 * Math.min(1, u * 8, (1 - u) * 8); m.rotation.y = ry; }); }); }
  // ---------- Adalar: solda ciftlik, sagda cay adasi ----------
  { const [x, y, z] = koyD('yayla', -9.3, -4.35, .15, PI / 4, KIR); isik(x + .6, y + .5, z + .6, '#ff9d4a', 4, 3.5, .2); koyD('kev2', -8.1, -4.7, .13, .5, { ...KIR, duvar: 'duvar0' }); koyD('saman', -10.1, -5.1, .16);  }
  { const [x, y, z] = koyD('kev4', 6.65, -5.4, .13, .5, KIR); isik(x + .6, y + .5, z + .6, '#ff9d4a', 4, 3.5, .2); koyD('kovan', 7.85, -5.3, .1); koyD('kayalik', 7.4, -4.65, .13); koyD('sepet', 6.38, -5.78, .15); }
  // kiyi koyu: evler yola bakar; yamac evleri egime tas temelle oturur
  const EV = []; for (const [s, d] of [[-10.2, -5.7], [-7.9, -6.35], [-9.75, 7.8], [-9.3, 8.3], [-12.0, 7.85], [-12.15, 8.6], [-9.95, 8.55]]) tut('hayvan', s, d, .28); tut('bosluk', -10.45, 6.35, .95); tut('bosluk', -10.35, 5.35, .75); tut('bosluk', -11.3, 5.9, .5); tut('bosluk', 9.75, 5.9, .8); tut('bosluk', CM[0], CM[1], 1.32); { const taban = (s, d, r) => { const h = [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r * .7, r * .7], [-r * .7, r * .7], [r * .7, -r * .7], [-r * .7, -r * .7]].map(([a, b]) => yuk(s + a, d + b)); return [Math.max(...h), Math.min(...h)]; };
    const TIP = ['kev2', 'kev1', 'kev3', 'kev2', 'dukkan', 'kev1', 'kev4', 'kev3', 'kev1', 'kev2', 'kev4'], K = { kev1: .125, kev2: .15, kev3: .122, kev4: .125, dukkan: .135, ahir: .13 }, CAT = ['kir_cati', 'cati_koyu', 'kir_cati', 'cati_bakir'], DUV = ['duvar0', 'duvar1', 'duvar0', 'duvar2', 'duvar3', 'duvar0', 'duvar4']; let n = 0;
    const dik = (t, s, d, k, ry, fark = .3, on = 1.12) => { const r = capi(t, k); if (!bos(s, d, r * 1.04 + .04) || (on && qk(s, d) - r * .98 < on)) return 0; const [h, l] = taban(s, d, r * .68); if (h - l > fark) return 0; const [x, z] = dun(s, d); kur(t, x, h - .02, z, ry, k, { sac_pas: 'cati_pas', kiremit: CAT[n % 4], duvar: DUV[n % 7], govde: DUV[(n + 1) % 7] }); tut(t, s, d, r); n++; return r; };
    const sec = (s, d, i) => { for (let j = 0; j < 11; j++) { const t = TIP[(i + j) % 11]; if (EV.every(e => e[3] !== t || Math.hypot(e[0] - s, e[1] - d) > 2.1)) return t; } return TIP[i % 11]; }; EV.push([-12.6, 7.0, .45, 'kev1', yon(-12.6), .125], [8.45, 8.05, .5, 'konak', yon(8.45), .135]); const dene = (t, L, k) => { for (const [s, d] of L) { const ry = yon(s); if (dik(t, s, d, k, ry, .26)) return EV.push([s, d, capi(t, k), t, ry, k]); } }; dene('alimyeri', [kp(12.6, 1.72), kp(4.4, 1.72), kp(3.6, 1.72)], .15); dene('ahir', [[-8.9, 10.0], [-9.3, 10.2], [-12.6, 8.9], [-13.0, 8.4]], .125); dene('cesme', [kp(-7.4, 1.3), kp(-6.9, 1.3), kp(-6.4, 1.3)], .17); dene('ahir', [[8.2, 9.9], [8.9, 9.6], [7.6, 9.9]], .12);
    for (let s = -16.5; s <= 16.5; s += .12) { if (Math.abs(s) < 1.0) continue; const t = sec(s, kp(s, 1.5)[1], n), k = K[t] * (.94 + R() * .1), r = capi(t, k), [a, d] = kp(s, 1.16 + r * 1.02 + R() * .05); if (d < -9) continue; const ry = yon(a) + (R() - .5) * .08; if (dik(t, a, d, k, ry)) { EV.push([a, d, r, t, ry,k]); s += r * (1.1 + R() * 1.3); } }
    const n0 = n; for (let i = 0; i < 5000 && n < n0 + 32; i++) { const yakin = i % 3, s = R() * (yakin ? 27 : 31) - (yakin ? 13.5 : 15.5), d = yakin ? 6 + R() * 9 : 8 + R() * 8.5, q = qk(s, d); if (koyCayi(s,d) || q < 2.5 || q > 9 || dolu(s, d)) continue; const t0 = sec(s, d, n), t = t0 === 'dukkan' ? 'ahir' : t0 === 'kev3' ? (n % 2 ? 'kev2' : 'kev1') : t0, k = K[t] * .92, r = capi(t, k); const ry = yon(s) + (R() - .5) * .14; if (dik(t, s, d, k, ry, .34)) EV.push([s, d, r, t, ry,k]); }
    // evin cevresi: bahce, odunluk, kumes, camasir, cit
    const ES = [['tarla', .15], ['odunluk', .14], ['camasir', .15], ['kumes', .15], ['firin', .145], ['sepet', .16], ['citir', .15], ['saman', .13], ['fici', .15]]; let e = 0; for (const [s, d, r] of [...EV]) { if (Math.abs(s) > 15) continue; for (let i = 0, k = 0; i < 26 && k < 2; i++) { const [t, q] = ES[e % ES.length], er = capi(t, q), a = R() * 6.28, u = r + er + .05 + R() * .12, S2 = s + Math.cos(a) * u, D2 = d + Math.sin(a) * u; if (dik(t, S2, D2, q, yon(S2) + (R() - .5) * .22, .13, 1.16)) { k++; e++; } else if (i % 6 === 5) e++; } }
    // duzluklerin arka kenarinda kuru tas duvar, onde cit
    for (const [a, b, q] of DUZLUK) for (let i = 0; i < 15; i++) { const o = .1 + i * .213, s = a + Math.cos(o) * (q + .2), d = b + Math.sin(o) * (q + .2); if (!bos(s, d, .17) || qk(s, d) < 1.2) continue; const ds = -Math.sin(o), dd = Math.cos(o), [x, z] = dun(s, d), [h, l] = taban(s, d, .16); if (h - l > .3) continue; kur('tasduvar', x, l + .03, z, Math.atan2(ds + dd, ds - dd), .15); tut('duvar', s, d, .17); }
    // Eğimli noktalarda taş basamak, düzde toprak patika.
    let basamak = 0;
    function patikaCiz(P, en=.128, madde=M.sade_tas, birlesim=false) {
      P=patikaEkseni(P);
      MK.yol(P,en);
      const kot=P.map(([s,d])=>yuk(s,d));
      const eg=new Uint8Array(P.length);
      for(let i=1;i<P.length;i++){
        const [s,d]=P[i-1], [a,b]=P[i], boy=Math.hypot(s-a,d-b);
        if (boy<.001) continue;
        const j=Math.max(0,i-2), k=Math.min(P.length-1,i+1);
        if(birlesim && i>P.length-4 && Math.abs(kot[i]-kot[i-1])<.036) continue;
        const fark=Math.abs(kot[i]-kot[i-1]);
        if (fark>=.32*boy || Math.abs(kot[k]-kot[j])>=.34*boy*(k-j)) eg[i]=1;
      }
      // Kopuk 1-2 basamaklik parcalari atla, sadece gercek yokuşlara taş basamak koy.
      for(let i=1;i<P.length;){
        if(!eg[i]){ i++; continue; }
        let son=i; while(son<P.length && eg[son]) son++;
        if(son-i<3){ for(let t=i;t<son;t++) eg[t]=0; }
        i=son;
      }
      for(let i=1;i<P.length;i++){
        if(!eg[i]) continue;
        const [s,d]=P[i-1], [a,b]=P[i], boy=Math.hypot(s-a,d-b);
        const j=Math.max(0,i-2), k=Math.min(P.length-1,i+1);
        const fark=Math.abs(kot[i]-kot[i-1]);
        const [x,z]=dun((s+a)/2,(d+b)/2);
        const [x0,z0]=dun(...P[j]), [x1,z1]=dun(...P[k]);
        const aci=Math.atan2(z0-z1,x1-x0), kal=fark+.049;
        const h=Math.max(kot[i],kot[i-1])+.012;
        kutu(x,h-kal/2,z,boy+.005,kal,en+.009,madde,aci);
        basamak++;
      }
    }
    for (const [s,d,r] of EV) MK.leke(s,d,r*1.2,.75,'r');
    fx.yolRapor = koyYollari({evler:[...EV,[10.9,5.1,.46,'istasyon'],[12.8,9.7,.46,'istasyon']], engeller:ENG, yuk, dere, kp, cay:koyCayi, ciz:(p,ortak)=>patikaCiz(p,.128,M.sade_tas,ortak)});
    // Köprü, değirmen, teleferik, ana meydan ve çay bahçesi
    for(const [a,b,c,d] of YOLLAR) patikaCiz([[a,b],[c,d]],.16);
    patikaCiz([[-10.2,7.25],[-10.245,7.32]]);
    patikaCiz([[8.75,7.3],[8.46,7.6],[8.45,7.94]]);
    
    
    // İki adanın patikaları, arılığa ve horon meydanına ulaşım.
    patikaCiz([[-9.3,-4.58],[-9.18,-4.92],[-8.71,-5.03],[-8.04,-5.02],[-8.1,-4.7]]);
    patikaCiz([[-8.71,-5.03],[-8.66,-5.43],[-8.75,-5.85]]);
    // İskeleden kıyı yamacına çıkan ahşap sahanlık ve iki taraflı korkuluk.
    function adaIskelesi(s,d,yon,bas,son) {
      const [x,z]=dun(s,d);
      kur('iskele',x,-1.06,z,yon>0?-PI/4:3*PI/4,.17);
      const n=19, adim=(son-bas)/n, aci=PI/4;
      const h0=-1.06+1.18*.17;
      const h1=yuk(son,d)+.03;
      const konum=(i,ofset)=> {
        const u=i/n, [a,b]=dun(bas+adim*i,d+ofset);
        return V(a,h0+(h1-h0)*u,b);
      };
      for(let i=0;i<n;i++) {
        const p=konum(i+.5,0);
        kutu(p.x,p.y,p.z,Math.abs(adim)+.002,.034,.23,M.guverte,aci);
      }
      for(const yan of [-.116,.116]){
        const ara=[];
        for(const i of [0,5,10,15,n]){
          const p=konum(i,yan);
          kutu(p.x,p.y-.085,p.z,.023,.47,.023,M.ahsap_dik,aci);
          ara.push(p.add(V(0,.148,0)));
        }
        X.koyTup(new THREE.LineCurve3(ara[0],ara.at(-1)),.011);
      }
      MK.yol([[bas,d],[son,d]],.26);
    }
    adaIskelesi(-6.23,-5.45,-1,-6.57,-7.62);
    adaIskelesi(4.48,-6,1,4.82,5.82);
    patikaCiz([[-8.04,-5.02],[-7.78,-5.36],[-7.62,-5.45]]);
    patikaCiz([[5.79,-6],[6.05,-5.88],[6.44,-5.85],[6.72,-5.82],[7.07,-5.83],[7.52,-5.64],[7.85,-5.49]]);
    patikaCiz([[7.07,-5.83],[7.14,-6.1],[7.25,-6.8]],.103,M.ahsap_dik);
    const cayYolu=[];
    for(let d=11.95;d<14.9;d+=.055) cayYolu.push([-4.78+.38*Math.sin((d-11.65)*1.8)+.16*(d-12),d]);
    patikaCiz(cayYolu,.094,M.ahsap_dik);
    fx.yolRapor.basamak=basamak;
    MK.oku();

    // kiyi dolgusu: denize inen kayalar, kaldirim babalari, banklar
    const yasak = (s, d, r) => dere(s, d) < r || [-3.4, 8.8].some(a => { const [p, q] = kp(a, 0); return Math.hypot(p - s, q - d) < .42; }) || (s < -9.2 && s > -11 && d < 5.6 && d > 4); for (let s = -15; s < 15;) { const [a, d] = kp(s, -.2 + R() * .2), [x, z] = dun(a, d); if (!yasak(a, d, .75)) X.tas(x, yuk(a, d) + .01, z, .075 + R() * .085); s += .085 / KL(s) * (1 + R() * .5); }
    for (let s = -15; s < 15; s += .34 / KL(s)) { const [a, d] = kp(s, .045), [x, z] = dun(a, d); if (!yasak(a, d, .8)) kutu(x, -.68, z, .035, .11, .035, M.porselen, yon(a)); } for (const s of [-7.2, -5.2, -1.9, 3.6, 5.5, 10.6]) { const [a, d] = kp(s, .12), [x, z] = dun(a, d), o = yon(a); if (yasak(a, d, .8)) continue; kur('bank', x, -.722, z, o, .145); }
    for (let s = -20; s <= 20; s += 1.7) { const [a, d] = kp(s, .95), [x, z] = dun(a, d), y = yuk(a, d); if (d < -9 || dere(a, d) < .75 || !bos(a, d, .03) || MK.toprak(a,d)>70) continue; const o = yon(a); kur('yol_lamba', x, y - .01, z, o, .165); hale(x + Math.sin(o) * .13, y + .6, z + Math.cos(o) * .13, '#ffa04e', 2.35, .52); tut('lamba', a, d, .03); }
    for (const s of [-3.4, 8.8]) { const e = kp(s, .02), L = KL(s), n = [(KY(s - .01) - KY(s + .01)) / .02 / L, 1 / L], boy = .14, o = 4.42*boy, [x, z] = dun(e[0] - n[0] * o, e[1] - n[1] * o), [x2, z2] = dun(e[0], e[1]); kur('iskele', x, -.74-1.18*boy, z, Math.atan2(x - x2, z - z2), boy); fx.isk = [...(fx.isk ?? []), [e[0] - n[0] * o, e[1] - n[1] * o]]; }
  }
  // Kırık kaya katmanları yamaca gömülür. Aynı kayalıkta yükseklik ve
  // genişliği ayrı değiştir, patika ve yapılar için ayrılan alanı koru.
  {
    let seed=78613;
    const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const kaya=M.z_detay.clone();
    kaya.color.multiplyScalar(.9);
    for(const [a,b,r] of [[-10.2,7.7,2.46],[9.9,7.2,2.36]]) {
      for(let i=0;i<90;i++){
        const o=rnd()*PI, t=r+(rnd()-.5)*.42;
        const s=a+Math.cos(o)*t, d=b+Math.sin(o)*t;
        if(Math.hypot(...egim(s,d))<1.1||!bos(s,d,.1)||MK.toprak(s,d)>48||qk(s,d)<1.1) continue;
        const [x,y,z]=yer(s,d);
        X.tas(x,y-.045,z,.09+rnd()*.14,kaya,rnd);
      }
    }
    // Şelalenin dar iki yanında yüksekliği örneklemek yerine kaya katlarını
    // alt ve üst kot arasında dağıt. Böylece dik duvarda boşluk kalmaz.
    for(const yan of [-1,1]) {
      for(let i=0;i<7;i++){
        const s=-11.05+yan*(.48+i*.222);
        const alt=yuk(s,9.63), ust=yuk(s,9.9);
        if(ust-alt<.22) continue;
        for(let h=alt+.04;h<ust+.04;h+=.193+rnd()*.065){
          const [x,z]=dun(s+rnd()*.074,9.69+rnd()*.07);
          X.tas(x,h,z,.138+rnd()*.069,kaya,rnd);
        }
      }
    }
  }
  for (const [m, g] of kova2) { const e = new THREE.Mesh(mergeGeometries(g), m); e.castShadow = m !== M.ampul; e.receiveShadow = true; uzak.add(e); } hedefle(null);
  tut('bahce', CB[0], CB[1] - .3, 1.0); tut('avlu', CM[0], CM[1] - .45, .9);
  // ---------- Bitki ortusu: orman, cay ocaklari, cayir ----------
  { const hat = (s, d) => { const u = Math.max(0, Math.min(1, ((s - 10.9) * 1.9 + (d - 5.1) * 4.6) / 24.8)); return Math.hypot(s - 10.9 - 1.9 * u, d - 5.1 - 4.6 * u) < .8; };  const temiz = (s, d) => MK.toprak(s, d) < 70, BB = [], OT = [], yerd = [], ay = scene.children.find(e => e.isDirectionalLight && e.castShadow), uAy = { value: V(0, 1, 0) }; an.push(() => uAy.value.copy(ay.position).sub(ay.target.position).normalize());
    const ekleA = (tur, i, s, d, k) => { const [x, z] = dun(s, d); BB.push([(tur ? 'agac' : 'ladin') + i, x, yuk(s, d), z, k]); yerd.push([s, d]); if (d < 16) MK.leke(s, d, tur ? .42 * k : .34 * k, .75, 'g'); }, ayri = (s, d, r) => yerd.every(([a, b]) => Math.abs(a - s) > r || Math.hypot(a - s, b - d) > r);
    // tek agaclar: degirmen, konak ve ada cevresi
    for (const [s, d, k, t] of [[-9.0, 9.3, .8, 0], [-11.9, 7.6, .8, 1], [-10.3, -6.1, .62, 0], [-7.35, -5.3, .62, 1], [7.9, 9.3, .8, 0], [11.3, 8.9, .8, 1], [8.2, -6.2, .55, 0]]) if (bos(s, d, .34) && temiz(s,d) && MK.toprak(s,d-.16)<70 && MK.toprak(s,d+.16)<70) ekleA(1, t, s, d, k); for (const [s, d, k] of [[-10.1, 9.5, .85], [-11.8, 8.7, .95], [-8.6, 9.2, .8], [-8.4, -3.85, .75], [-10.3, -4.3, .8], [-10.55, -4.8, .6], [11.0, 9.3, .9], [10.4, 9.5, .75], [9.0, 9.0, .85], [6.1, -4.7, .7], [6.8, -4.4, .8], [8.3, -5.1, .65]]) if (bos(s, d, .28) && temiz(s,d) && MK.toprak(s,d-.12)<70) ekleA(0, 0, s, d, k);
    let n = 0; for (let i = 0; i < 20000 && n < 430; i++) { const s = R() * 37 - 18.5, d = R() * 25 - 6, b = nB(s, d); if (koyCayi(s,d) || qk(s, d) < 2.0 || dolu(s, d) || hat(s, d) || !temiz(s, d) || (b < .12 && Math.hypot(...egim(s, d)) < .85) || (b < .3 && b >= .12 && R() > .1)) continue; const lad = R() > (b > .55 ? .15 : .42), k = .62 + R() * .62; if (!bos(s, d, (lad ? .36 : .44) * Math.max(.85, k)) || !ayri(s, d, .34 + R() * .16)) continue; ekleA(lad ? 0 : 1, lad ? i % 3 : (R() > .93 ? 3 : i % 3), s, d, lad ? k : k * .95); n++; }
    // orman eteginde calilar, orman gulleri, egrelti
    let cn = 0; for (let i = 0; i < 12000 && cn < 620; i++) { const s = R() * 34 - 17, d = R() * 21 - 5, b = nB(s, d); if (koyCayi(s,d) || qk(s, d) < 1.25 || (b < .1 && Math.hypot(...egim(s, d)) < .8 && adaK(s, d) < 0 && !DUZLUK.some(([p, q, r]) => Math.hypot(p - s, q - d) < r)) || !temiz(s, d) || !bos(s, d, .13) || Math.hypot(s + 8.75, d + 5.85) < 1.05) continue; if (adaK(s, d) > 0 && (adaK(s, d) < .5 || s > 0)) continue; const [x, z] = dun(s, d), t = R(); BB.push([t > .93 ? 'ogul' : t > .5 ? 'cali0' : 'cali1', x, yuk(s, d), z, .5 + R() * .55]); if (d < 16) MK.leke(s, d, .2, .5, 'g'); cn++; }
    // cay ocaklari: es yukselti boyunca siralar, aralarinda toplayici yolu
    let nc = 0; const cay = caylik(dun,yuk);
    // Sıralar yamaçla birlikte döner. Bir sonraki sırada kıvrım yavaşça değişir.
    const sirada = (s, u, ada) => ada
      ? u + .24*(s-7.2)**2 + .056*Math.sin(2*s+u)
      : u - wS(s) + .22*Math.sin(1.42*s+.49*u) + .09*Math.cos(2.1*s-.53*u)
        - .98*yamaç(s,u)*ss(s,-9,-7.5)*ss(s,-1,-2.6);
    const yolPayi = (s,d) => s + .21*d + .19*Math.sin(d*1.46+s*.45);
    const siraEk = (r, bas, son, ada) => {
      const bant = [];
      const bitir = () => {
        if (bant.length >= (ada ? 6 : 7)) {
          cay.sira(bant);
          nc += bant.length;
          for (const [s,d] of bant) MK.leke(s,d,.145,.43,'g');
          for (let i = r & 1; i < bant.length; i += 2) {
            const [s0, d0] = bant[i];
            const sj = s0 + (R() - .5) * .055, dj = d0 + (R() - .5) * .045;
            const [x, z] = dun(sj, dj);
            const uc = (i === 0 || i >= bant.length - 2) ? .84 : 1;
            const olcek = (.68 + R() * .24) * uc;
            const ton = .92 + R() * .22;
            BB.push(['cay' + Math.floor(R() * 4), x, yuk(sj, dj) + .018 + (R() - .5) * .014, z, olcek, ton]);
          }
        }
        bant.length = 0;
      };
      const u = ada ? -7.88 + r*.222 : (r+.5)*.222;
      for (let s=bas+.065*(r%2); s<son; s+=.088) {
        // Sıranın eksenini yavaşça kaydır. Komşu sıralar aynı yerde
        // sıkışmasın diye iki ayrı dalgayı farklı aralıklarla ilerlet.
        const kayma = .029*Math.sin(1.48*r + 1.24*s + .6*Math.sin(.73*s))
                    + .016*Math.sin(2.36*r - 2.07*s);
        const d = sirada(s,u+kayma,ada), patika = yolPayi(s,d);
        // Avludan çıkan dar toplayıcı patikası iki parseli ayırır.
        const iz = s + 4.78 - .38*Math.sin((d-11.65)*1.8) - .16*(d-12);
        const gecit = d>11.36 && d<15 && Math.abs(iz)<.165+.024*Math.sin(d*7);
        const yol = ada ? Math.abs(s-7.13+.15*(d+6)) < .16 : gecit || Math.abs(patika-4.7*Math.round(patika/4.7)) < .153;
        const tarla = ada ? adaK(s,d) > .61 && MK.toprak(s,d-.07)<70 && MK.toprak(s,d+.07)<70 && Math.abs(egim(s,d)[0]) < 1.55 :
          d>=3 && d<=16.5 && (koyCayi(s,d) || nB(s,d)<.085) && qk(s,d)>2.08 &&
          !DUZ.some(([p,q,u])=>Math.hypot(s-p,d-q)<u+(p===CM[0] ? .14 : .32)) && temiz(s,d) && Math.hypot(...egim(s,d))<1.1;
        if (tarla && !yol && bos(s,d,.1) && ayri(s,d,.24)) bant.push([s,d]);
        else bitir();
      }
      bitir();
    };
    for (let r=8; r<76; r++) siraEk(r,-15.8,15.8,false);
    for (let r=0; r<20; r++) siraEk(r,5.4,8.9,true);



    uzak.add(cay.mesh());
    // cayir: sik ot, baskali yabani ot, kume kume cicek; orman altinda egrelti ve genis yaprak
    const CIC = ['papatya', 'sari', 'gelincik', 'mor']; let no = 0; for (let i = 0; i < 60000 && no < 9000; i++) { const s = R() * 32.5 - 16.25, d = R() * 24 - 8, a = adaK(s, d), b = nB(s, d); if (a > 0 ? a < .4 : qk(s, d) < 1.02) continue; const cy = a <= 0 && (koyCayi(s,d) || b < .08) && qk(s, d) > 2.1 && !dolu(s, d); if (a > .45 && s > 5.4 || cy && (R() > .035 || koyCayi(s,d))) continue; if (MK.toprak(s, d) > 100 || !bos(s, d, .05) || (s < 0 && Math.hypot(s + 8.75, d + 5.85) < .9)) continue; const [gs, gd] = egim(s, d); if (Math.hypot(gs, gd) > 1.9) continue; const [x, z] = dun(s, d), y = yuk(s, d), c = Math.sin(s * 2.1 + 1) * Math.sin(d * 2.4) + Math.sin(s * .9 - d * 1.3) * .5, u = R(); if (y < -.7) continue;
      OT.push([b > .2 && a <= 0 && u < .4 ? (u < .24 ? 'egrelti' : 'yaprak') : c > .5 && u > .45 ? CIC[Math.floor(Math.abs(Math.sin(Math.round(s * .8) * 7.3 + Math.round(d * .8) * 3.1)) * 3.99)] : c < -.55 && u > .5 ? 'cim1' : u > .35 ? 'cim2' : 'cim0', x, y, z, .62 + R() * .5]); no++; }
    // Nemli kaya aralıkları, ahır kenarı ve değirmen avlusu.
    for(const [s,d,h,k] of [
      [-9.51,9.59,-.36,.64],[-9.66,9.57,-.21,.52],[-9.88,9.55,.16,.43],
      [-10.24,9.49,-.33,.46],[-10.54,9.49,.23,.35],[-12.27,9.55,.09,.46],
      [-11.92,9.48,-.13,.4],[-11.59,9.51,.38,.36],[-12.43,9.55,-.29,.59],
      [-9.3,9.78,null,.49],[-10.56,7.1,null,.36],[-10.45,6.85,null,.34]
    ]){
      const [x,z]=dun(s,d);
      if(h===null && !temiz(s,d)) continue;
      BB.push(['cali1',x,h??yuk(s,d),z,k]);
    }
    scene.add(bitkiler(fx.tAgac ?? [], { uT, uAy, R, golge: 1 })); uzak.add(bitkiler(BB, { uT, uAy, R, golge: 1 }), bitkiler(OT, { uT, uAy, R })); fx.bitki = { agac: n, cali: cn, cay: nc, ot: no };
    for (const [ad, s, d, r] of ENG) if (!['hayvan', 'lamba', 'bahce', 'avlu', 'bosluk', 'selale', 'kopru'].includes(ad)) MK.leke(s, d, r * 1.3, .8, 'g'); MK.bitir(); }
  const hay = (n, w, h, L, renk) => { const g = plane(w, h, 1, 1); g.translate(0, h / 2, 0); for (let i = 0; i < g.attributes.normal.count; i++) g.attributes.normal.setXYZ(i, 0, .85, .53); const mp = tex(n); mp.minFilter = THREE.LinearMipmapLinearFilter; const m = new THREE.MeshStandardMaterial({ map: mp, alphaTest: .4, alphaToCoverage: true, side: THREE.DoubleSide, roughness: .9, color: renk }); m.color.multiplyScalar(1.25); L.forEach(([s, d], i) => { const e = new THREE.Mesh(g, m), [x, y, z] = yer(s, d); e.rotation.y = PI / 4; e.castShadow = true; uzak.add(e); an.push(t => { const a = Math.sin(t * .22 + i * 2.1), b = Math.cos(t * .22 + i * 2.1); const [px,py,pz] = yer(s+a*.18,d); e.position.set(px, py - (n === 'inek' ? .075 : .045) + (Math.abs(b) > .35 ? Math.abs(Math.sin(t * 5 + i)) * .012 : 0), pz); const o = n === 'inek' ? 1.1 : 1.15; e.scale.set(b > 0 ? o : -o, o, 1); }); }); };
  hay('koyun', .26, .22 / .8166, [[-10.2, -5.7], [-7.9, -6.35], [-9.75, 7.8], [-9.3, 8.3]], '#fff'); hay('inek', .4, .32 / .8166, [[-12.0, 7.85], [-12.15, 8.6], [-9.95, 8.55]], '#fff');
  // ---------- Kiyi: iskele, fener, bagli tekneler ----------


  const fp = V(-9.12, -1.05, .21); kur('fener', fp.x, fp.y, fp.z, PI / 4, .24); hale(fp.x, fp.y + 2.08, fp.z, '#ffd9a0', 5, 1);
  { const g = new THREE.ConeGeometry(.8, 7.5, 20, 1, true); g.translate(0, -3.75, 0); g.rotateZ(PI / 2); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: fx.fenerK = { value: 1 } }, vertexShader: 'varying float a; varying vec3 n,e; void main(){ a=abs(position.x)/7.5; vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; e=p.xyz; gl_Position=projectionMatrix*p; }', fragmentShader: 'varying float a; varying vec3 n,e; uniform float k; void main(){ float f=abs(dot(normalize(n),normalize(e))); gl_FragColor=vec4(vec3(1.,.82,.52)*pow(max(0.,1.-a),1.7)*pow(f,2.2)*.42*k,1.); }' })); m.position.set(fp.x, fp.y + 2.08, fp.z); m.renderOrder = 7; scene.add(m); an.push(t => m.rotation.y = -t * .5); }
  // ---------- Minik insanlar ----------
  const insan = (n, N, w, h, adet, fps) => { const mp = tex(n), g = plane(w, h, 1, 1); g.translate(0, h / 2, 0); mp.repeat.x = 1 / N; mp.generateMipmaps = false; mp.minFilter = THREE.LinearFilter; const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ map: mp, alphaTest: .45, alphaToCoverage: true, side: THREE.DoubleSide, roughness: .9, emissive: '#fff', emissiveMap: mp, emissiveIntensity: .12 }), adet), Q = new THREE.Object3D(); Q.rotation.y = PI / 4; m.frustumCulled = false; m.layers.set(1); uzak.add(m); an.push(t => mp.offset.x = Math.floor(t * fps) % N / N); const f = (i, x, y, z, yon = 1) => { Q.position.set(x, y, z); Q.scale.set(yon, 1, 1); Q.updateMatrix(); m.setMatrixAt(i, Q.matrix); m.instanceMatrix.needsUpdate = true; }; f.m = m; return f; };
  // horon: ates basinda el ele, agir agir donen halka
  { const [a, b] = [-8.75, -5.85], [x0, y0, z0] = yer(a, b), hk = insan('horon_kadin', 4, .27, .38, 4, 4), he = insan('horon_erkek', 4, .27, .38, 4, 4); an.push(t => { for (let i = 0; i < 8; i++) { const o = -.35 + i * (PI + .7) / 7 + Math.sin(t * .3) * .22, r = .64 + Math.sin(t * .6) * .03, [x, z] = dun(a + Math.cos(o) * r, b + Math.sin(o) * r * .95); (i % 2 ? he : hk)(i >> 1, x, y0 + .02 + Math.abs(Math.sin(t * PI * 2)) * .016, z); } });
    const al = tex('alev_k'); al.repeat.x = .25; al.generateMipmaps = false; al.minFilter = THREE.LinearFilter; const g = plane(.17, .22, 1, 1); g.translate(0, .11, 0); const f = new THREE.Mesh(g, fx.alev = new THREE.MeshBasicMaterial({ map: al, alphaTest: .5, color: new THREE.Color(1.5, 1.3, 1.1) })); f.position.set(x0, y0 + .02, z0); f.rotation.y = PI / 4; uzak.add(f); an.push(t => al.offset.x = Math.floor(t * 6) % 4 / 4); an.push(() => f.visible = uRain.value < .05); { const [p, q] = [-1, 1].map(g => { const [x, y, z] = yer(a + g * 1.02, b + .25); kutu(x, y + .42, z, .03, .84, .03, M.cerceve); return V(x, y + .82, z); }), c = new THREE.QuadraticBezierCurve3(p, p.clone().add(q).multiplyScalar(.5).add(V(0, -.3, 0)), q); X.koyTup(c, .005); for (let i = 1; i < 9; i++) { const e = c.getPoint(i / 9); kutu(e.x, e.y - .03, e.z, .035, .045, .035, M.ampul); } } const l = isik(x0 + .1, y0 + .5, z0 + .1, '#ff9a4c', 4.5, 3, .22); an.push(t => l.userData.k = .94 + Math.sin(t * 2.3) * .04 + Math.sin(t * 3.7) * .02); }
  // cay toplayanlar
  { const T = [[12.2, 5.4], [12.95, 5.5], [12.6, 6.5], [-12.2, 5.3], [-12.5, 4.7], [7.16, -6.42], [7.12, -5.82]], c = insan('cayci_k', 2, .26, .275, T.length, 1.1); fx.cayci = T; an.push(() => c.m.visible = uRain.value < .6); T.forEach(([s, d], i) => an.push(t => { const a = s + Math.sin(t * .07 + i * 2) * (i===5?.03:i===6?.04:.22), y = Math.cos(t * .07 + i * 2) > 0 ? 1 : -1, p = yer(a, d); c(i, p[0], p[1] + .02, p[2], y); })); }
  // sahilde gezenler
  { const G = [[-6.2, 1.2], [-3.0, 1.5], [2.9, 1.3], [6.2, 1.1], [9.2, 1.0], [-8.9, 1.0]], w = [insan('gezen1_k', 4, .15, .25, 3, 5), insan('gezen2_k', 4, .15, .25, 3, 5)], y = [insan('gezen1_s', 4, .205, .33, 3, 5), insan('gezen2_s', 4, .205, .33, 3, 5)]; fx.gezen = []; an.push(() => { const g = uRain.value > .5; w.forEach(f => f.m.visible = !g); y.forEach(f => f.m.visible = g); }); G.forEach(([s, r], i) => an.push(t => { const L = KL(s), u = (t * .12 / L / r + i * 1.7) % 4, b = u < 2 ? 1 : -1, a = s + r * (u < 2 ? u - 1 : 3 - u), p = kp(a, b > 0 ? .185 : .277), [x, z] = dun(...p); fx.gezen[i] = p; for (const f of [w, y]) f[i % 2](i >> 1, x, -.722, z, b); })); }
  // sandaldaki balikcilar
  { const S2 = fx.sandal = [[4.9, -8.6, .9], [8.7, -2.6, 2.2]], b = insan('balikci_k', 2, .34, .28, 2, .7); S2.forEach(([s, d, r], i) => { const m = X.tek('sandal', .2, { govde: ['#3f7f8c', '#b0533a'][i] }), [x, z] = dun(s, d); m.rotation.y = r; uzak.add(m); an.push(t => { const y = -1.0 + Math.sin(t * .8 + i * 3) * .02; m.position.set(x, y, z); m.rotation.z = Math.sin(t * .65 + i) * .04; b(i, x, y + .05, z, i ? -1 : 1); }); }); }
  for (const [i, [s, d]] of fx.sam = [[-8.4, 5.2], [12.0, 1.0 - 1.9], [-12.0, -2.6]].entries()) { const m = X.tek('samandira', .16), [x, z] = dun(s, d); uzak.add(m); an.push(t => { m.position.set(x, -1.05 + Math.sin(t * .9 + i * 2) * .025, z); m.rotation.z = Math.sin(t * .75 + i) * .09; }); }
  // koyu dolasan taka + ardindaki iz
  { const C = new THREE.CatmullRomCurve3([[14.5, -7], [12.2, -3.4], [10.94, -.4], [9.12, 1.95], [7.46, 3.54], [5.4, 6.04], [2.9, 8.2], [1.2, 9.75], [0, 10.22], [-1.0, 9.38], [-2.0, 8.5], [-2.9, 7.76], [-4.7, 6.16], [-6.5, 4.4], [-8.5, 2.2], [-10.58, .1], [-12.26, -2.2], [-14.5, -6.5]].map(([s, d]) => { const [x, z] = dun(s, d); return V(x, 0, z); }), false, 'centripetal'); C.arcLengthDivisions = 400; fx.rota = C; const g = new THREE.PlaneGeometry(1, 2.6); g.rotateX(-PI / 2); g.translate(0, 0, 1.3); g.rotateY(-PI / 2); const iz = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT, c: uAmb }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 v; uniform float uT; uniform vec3 c; ${NOISE} void main(){ float u=1.-v.y; vec2 p=floor(vec2(v.x*34.,u*88.)); float x=abs((p.x+.5)/34.-.5), w=.05+u*.38; float a=smoothstep(.055,.0,abs(x-w))*.8+smoothstep(.12,.0,x)*.4*(1.-u); a*=smoothstep(1.,.15,u)*(.55+.45*vn(p*.35+vec2(0.,-uT*2.))); gl_FragColor=vec4(c*a*.55,1.); }` })); uzak.add(iz); const p = V(0, 0, 0), q = V(0, 0, 0); an.push(t => { const o = fx.tak?.[1]; if (!o) return; const u = (t / 125 + .3) % 1; C.getPointAt(u, p); C.getTangentAt(u, q); o.position.x = p.x; o.position.z = p.z; o.rotation.y = Math.atan2(-q.z, q.x); iz.position.set(p.x - q.x * .5, -1.055, p.z - q.z * .5); iz.rotation.y = o.rotation.y; }); }
  // yunuslar: arada bir uclu suru, uzun araliklarla
  { const Y = [[[-9.3, 2.3], [-12.5, -1.6]], [[9.9, 2.3], [11.3, -1.2]], [[-12.3, -1.2], [-9.3, 2.3]]].map(l => l.map(([s, d]) => { const [x, z] = dun(s, d); return V(x, 0, z); })), B = [0, 1, 2].map(() => { const m = X.tek('yunus', .23); m.rotation.order = 'YXZ'; m.visible = false; uzak.add(m); const h = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 20), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); h.rotation.x = -PI / 2; h.visible = false; uzak.add(h); return { m, h }; }); an.push(t => { const n = Math.floor(t / 19), [a, b] = Y[n % 3], yon = Math.atan2(a.z - b.z, b.x - a.x); B.forEach(({ m, h }, i) => { const u = ((t % 19) - 3 - i * .55) / 8, f = u * 4; const tk = fx.tak?.[1]?.position; if (u <= 0) m.userData.y = tk && Math.min(tk.distanceTo(V(a.x, tk.y, a.z)), tk.distanceTo(V(b.x, tk.y, b.z))) < 6; m.visible = h.visible = u > 0 && u < 1 && !m.userData.y; if (!m.visible) return; const e = f % 1, y = Math.sin(e * PI * 2), yan = (i - 1) * .32; m.position.set(a.x + (b.x - a.x) * u + Math.sin(yon) * yan, -1.2 + y * .58, a.z + (b.z - a.z) * u + Math.cos(yon) * yan); m.rotation.set(0, yon, Math.cos(e * PI * 2) * .75); const g = e < .5 ? e * 2 : e * 2 - 1, r = Math.floor(f * 2) / 2 / 4 + (e < .5 ? .012 : 0); h.position.set(a.x + (b.x - a.x) * r + Math.sin(yon) * yan, -1.05, a.z + (b.z - a.z) * r + Math.cos(yon) * yan); h.scale.setScalar(.06 + g * .3); h.material.color.copy(uAmb.value).multiplyScalar(.7 * (1 - g)); }); }); }
  // atmacalar: yamaclarin ustunde suzulur
  { const t0 = tex('atmaca_k'); [[10.6, 6.2, 1.7, 2.6], [-9.7, 7.6, 1.5, 2.9]].forEach(([s, d, r, y], i) => { const mp = t0.clone(); mp.repeat.x = .5; const e = new THREE.Mesh(plane(.36, .15, 1, 1), new THREE.MeshStandardMaterial({ map: mp, alphaTest: .5, side: THREE.DoubleSide, emissive: '#fff', emissiveMap: mp, emissiveIntensity: .15 })); e.rotation.order = 'YXZ'; e.layers.set(1); scene.add(e); const [x, z] = dun(s, d); an.push(t => { const a = t * .24 * (i ? -1 : 1) + i * 2; e.position.set(x + Math.cos(a) * r, y + Math.sin(t * .31 + i) * .2, z + Math.sin(a) * r); e.visible = uRain.value < .6; e.rotation.set(0, PI / 4, Math.sin(a + 1) * .25); mp.offset.x = Math.sin(t * .5 + i * 2) > .82 ? (Math.floor(t * 5) % 2) * .5 : 0; }); }); }
  // bacalar
  // Çatı ortasından değil, her modelin kendi baca ağzından çıkan duman.
  for (const [s,d,aci,k,dx,dz,h] of [
    [-12.6,7,yon(-12.6),.125,1.3,-.9,6.99], [8.45,8.05,yon(8.45),.135,1.5,-.9,7.82],
    [-9.3,-4.35,PI/4,.15,1.3,-.6,5.2], [6.65,-5.4,.5,.13,1.5,-.8,5.29]
  ]) {
    const [x,y,z]=yer(s,d), p=V(dx*k,h*k,dz*k).applyAxisAngle(V(0,1,0),aci);
    uzak.add(buhar(x+p.x,y+p.y-.023,z+p.z,.43,.77,'#9fb0b0',.14,.22));
  }
  // ---------- Martilar ----------
  { const t0 = tex('marti_k'); const L = [...Array(8)].map((_, i) => { const mp = t0.clone(); mp.repeat.x = .5; const e = new THREE.Mesh(plane(.24, .13, 1, 1), new THREE.MeshBasicMaterial({ map: mp, alphaTest: .5, side: THREE.DoubleSide, color: '#aebfc2' })); e.layers.set(1); e.rotation.y = PI / 4; scene.add(e); const c = i < 5 ? [-7.5, 5.5] : [8.5, -3]; return { e, mp, c, r: 1.2 + R() * 2.4, h: .28 + R() * .2, o: R() * 7, y: 1.6 + R() * 1.4 }; }); fx.marti = L; an.push(t => L.forEach(({ e, mp, c, r, h, o, y }, i) => { const a = t * h + o; e.position.set(c[0] + Math.cos(a) * r, y + Math.sin(t * .7 + o) * .25, c[1] + Math.sin(a) * r); mp.offset.x = Math.sin(t * .6 + o) > .3 ? 0 : (Math.floor(t * 6 + i) % 2) * .5; })); }
  // ---------- Atesbocekleri + yagmur siciramalari ----------
  { const n = 70, p = new Float32Array(n * 3), q = new Float32Array(n); for (let i = 0; i < n; i++) { const [a, b, w] = [...DUZLUK, ...ADA][i % 4], [x, y, z] = yer(a + (R() - .5) * 2.4 * w / 2, b + (R() - .5) * 2.4 * w / 2); p.set([x, y + .15 + R() * .5, z], i * 3); q[i] = R() * 20; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('q', new THREE.BufferAttribute(q, 1)); fx.ates = { value: 1 }; const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT, k: fx.ates }, vertexShader: 'attribute float q; uniform float uT; varying float a; void main(){ vec3 p=position; p+=vec3(sin(uT*.5+q),sin(uT*.8+q*2.)*.4,cos(uT*.43+q*1.3))*.22; a=pow(max(0.,sin(uT*1.3+q*3.)),3.); gl_PointSize=3.; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }', fragmentShader: 'varying float a; uniform float k; void main(){ gl_FragColor=vec4(vec3(1.5,1.9,.5)*a*k*2.2,1.); }' })); m.frustumCulled = false; scene.add(m); }
  { const n = 420, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const o = R() > .35, a = (R() - .5) * 2 * S, b = o ? (R() > .5 ? 1 : -1) * (IC + R() * 2.1) : (R() - .5) * 2 * S, w = R() > .5; p.set([w ? a : b, .05, w ? b : a], i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT, uRain, uAmb }, vertexShader: `${NOISE} uniform float uT; varying float a; void main(){ float q=h21(position.xz)*9., f=uT*2.4+q; vec3 p=position; float c=floor(f); p.x+=(h21(vec2(c,q))-.5)*.5; p.z+=(h21(vec2(q,c))-.5)*.5; a=fract(f); gl_PointSize=2.+a*7.; p.y+=a*.03; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`, fragmentShader: 'varying float a; uniform vec3 uAmb; uniform float uRain; void main(){ vec2 q=(gl_PointCoord-.5)*2.; q.y*=1.7; float r=length(q); float f=step(.55,r)*step(r,1.)*(1.-a); gl_FragColor=vec4(uAmb*f*uRain*.75,1.); }' })); m.frustumCulled = false; scene.add(m); fx.sicra = m; }
  return t => an.forEach(f => f(t));
}
