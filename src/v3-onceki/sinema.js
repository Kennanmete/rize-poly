// Sinema gecisi: hacimli isik + sis -> isik huzmesi -> alan derinligi -> parlama -> film renk ayari
import * as THREE from 'three';
const VS = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; const qs = new THREE.Scene(); qs.add(quad); const qc = new THREE.Camera();
const U = v => ({ value: v }), V2 = () => U(new THREE.Vector2()), C = () => U(new THREE.Color());
const mk = (fs, u, add) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, ...(add ? { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } : {}) });
export const NOISE = 'float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);} float fbm(vec2 p){return vn(p)*.5+vn(p*2.1+7.)*.27+vn(p*4.3+3.)*.15+vn(p*8.7+1.)*.08;}';
export const NL = 16;
export class Sinema {
  constructor(r) {
    this.r = r; this.scale = 1;
    this.fog = mk(`varying vec2 v; uniform sampler2D tC,tD; uniform mat4 iP,cW; uniform vec3 eye,fogA,fogB; uniform vec4 L[${NL}]; uniform vec3 LC[${NL}]; uniform float dens,time,scat,groundFog,bas,deniz; ${NOISE}
      void main(){ float d=texture2D(tD,v).x; vec4 p=iP*vec4(v*2.-1.,d*2.-1.,1.); vec3 w=(cW*vec4(p.xyz/p.w,1.)).xyz; vec3 r=w-eye; float t=length(r); r/=t; float T=min(t,170.);
        vec3 c=texture2D(tC,v).rgb;
        float n=fbm(vec2(w.x*.09+time*.05,w.y*.22-time*.02)+w.z*.05);
        float hf=exp(-max(w.y,0.)*.16)*groundFog; float past=max(0.,T-bas); float f=1.-exp(-(past*dens*(1.+hf*1.6)*(.55+n*.95))); 
        vec3 fc=mix(fogA,fogB,clamp(w.y*.035+.1,0.,1.)); c=mix(c,fc,clamp(f,0.,.985));
        float dn=fbm(w.xz*.16+vec2(time*.05,-time*.03)); float al=smoothstep(-.15,-.95,w.y)*smoothstep(.3,.72,dn+deniz*.25+smoothstep(9.,30.,length(w.xz))*.35)*deniz; c=mix(c,mix(fogA,fogB,.35)*(.55+dn*.6),clamp(al,0.,.92)); vec3 s=vec3(0.); for(int i=0;i<${NL};i++){ vec3 q=L[i].xyz-eye; float b=dot(q,r); float D=sqrt(max(dot(q,q)-b*b,.02)); float I=(atan((T-b)/D)-atan(-b/D))/D; float m=.6+.8*vn(L[i].xy+r.xy*26.+vec2(time*.12,-time*.08)); s+=LC[i]*I*m*L[i].w*exp(-D*1.15)*1.5; }
        gl_FragColor=vec4(c+s*scat,1.); }`, { tC: U(null), tD: U(null), iP: U(new THREE.Matrix4()), cW: U(new THREE.Matrix4()), eye: U(new THREE.Vector3()), fogA: C(), fogB: C(), L: U([...Array(NL)].map(() => new THREE.Vector4())), LC: U([...Array(NL)].map(() => new THREE.Color(0, 0, 0))), dens: U(.02), time: U(0), scat: U(.02), groundFog: U(1), bas: U(23), deniz: U(.6) });
    this.mask = mk('varying vec2 v; uniform sampler2D tC,tD; uniform vec2 sun; uniform float asp; void main(){ float d=texture2D(tD,v).x; vec3 c=min(texture2D(tC,v).rgb,vec3(4.)); vec2 q=(v-sun)*vec2(asp,1.); gl_FragColor=vec4(c*step(.9992,d)*smoothstep(.75,.0,length(q)),1.); }', { tC: U(null), tD: U(null), sun: V2(), asp: U(1.7) });
    this.rays = mk(`varying vec2 v; uniform sampler2D t; uniform vec2 sun; uniform float time; ${NOISE} void main(){ vec2 d=(sun-v)/56.*.92; float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); vec2 u=v+d*j; vec3 c=vec3(0.); float w=1.; for(int i=0;i<56;i++){ c+=texture2D(t,u).rgb*w; w*=.965; u+=d; } gl_FragColor=vec4(c/22.,1.); }`, { t: U(null), sun: V2(), time: U(0) });
    this.dof = mk(`varying vec2 v; uniform sampler2D tC,tD,tR; uniform vec2 px; uniform float near,far,focus,amt,ray; uniform vec3 rayC;
      float Z(vec2 u){ float d=texture2D(tD,u).x; return near*far/(far-d*(far-near)); }
      float coc(float z){ float c=z<focus?clamp((focus-z-7.4)*.16,0.,.8):clamp((z-focus-7.2)*.12,0.,.8); return c*amt; }
      void main(){ float z0=Z(v), c0=coc(z0); vec3 a=texture2D(tC,v).rgb; vec3 acc=a; float tot=1.; float rad=.6; float ang=6.283*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
        for(int i=0;i<44;i++){ if(rad>13.) break; ang+=2.39996; vec2 u=v+vec2(cos(ang),sin(ang))*px*rad; float z=Z(u); float s=coc(z)*13.; if(z>z0) s=min(s,c0*26.); float m=smoothstep(rad-.7,rad+.7,s); vec3 q=min(texture2D(tC,u).rgb,vec3(14.)); acc+=mix(acc/tot,q,m); tot+=1.; rad+=1.95/rad; }
        gl_FragColor=vec4(acc/tot+texture2D(tR,v).rgb*rayC*ray,1.); }`, { tC: U(null), tD: U(null), tR: U(null), px: V2(), near: U(.5), far: U(400), focus: U(20), amt: U(1), ray: U(1), rayC: C() });
    this.down = mk('varying vec2 v; uniform sampler2D t; uniform vec2 px; uniform float first; vec3 S(vec2 o){ vec3 c=min(texture2D(t,v+o*px).rgb,vec3(20.)); if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.55,1.9,l); } return c; } void main(){ gl_FragColor=vec4(S(vec2(0))*.25+(S(vec2(1,1))+S(vec2(-1,1))+S(vec2(1,-1))+S(vec2(-1,-1)))*.125+(S(vec2(2,0))+S(vec2(-2,0))+S(vec2(0,2))+S(vec2(0,-2)))*.0625,1.); }', { t: U(null), px: V2(), first: U(0) });
    this.up = mk('varying vec2 v; uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c=vec3(0.); for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){ float w=(x==0?2.:1.)*(y==0?2.:1.); c+=texture2D(t,v+vec2(x,y)*px*1.3).rgb*w; } gl_FragColor=vec4(c/16.*k,1.); }', { t: U(null), px: V2(), k: U(1) }, true);
    this.fin = mk(`varying vec2 v; uniform sampler2D tC,tB; uniform vec2 px; uniform float time,exposure,bloom,bar,sat; uniform vec3 lift,gain;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); } float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec2 q=v-.5; vec2 ca=q*dot(q,q)*.006; vec3 c=vec3(texture2D(tC,v+ca).r,texture2D(tC,v).g,texture2D(tC,v-ca).b); vec3 b=texture2D(tB,v).rgb; c+=b*bloom*vec3(1.08,.96,.9); c*=1.-smoothstep(.2,.95,dot(q*vec2(1.05,1.),q*vec2(1.05,1.))*1.8)*.72;
        c=aces(c*exposure); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,sat); c=c*mix(vec3(1.),gain,smoothstep(.1,.8,l))+lift*pow(1.-l,3.); c=pow(max(c,0.),vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.38);
        float g=h(floor(v/px/1.5)+floor(time*18.)*7.13)-.5; c+=g*(.05*(1.-l)+.012); float e=abs(q.y)*2.; c*=1.-smoothstep(bar-.0015,bar+.0015,e); gl_FragColor=vec4(c,1.); }`, { tC: U(null), tB: U(null), px: V2(), time: U(0), exposure: U(1), bloom: U(.5), bar: U(.8), sat: U(1), lift: U(new THREE.Vector3()), gain: U(new THREE.Vector3(1, 1, 1)) });
  }
  size(w, h) {
    this.rts?.forEach(t => t.dispose()); const W = this.W = Math.round(w * this.scale), H = this.H = Math.round(h * this.scale), o = { type: THREE.HalfFloatType, depthBuffer: false }, R = (a, b, x = o) => new THREE.WebGLRenderTarget(Math.max(2, a | 0), Math.max(2, b | 0), x);
    const dt = new THREE.DepthTexture(W, H); dt.type = THREE.UnsignedIntType; this.sceneRT = R(W, H, { type: THREE.HalfFloatType, samples: 4, depthTexture: dt }); this.a = R(W, H); this.b = R(W, H); this.m1 = R(W / 3, H / 3); this.m2 = R(W / 3, H / 3); this.mips = []; let x = W, y = H; for (let i = 0; i < 7; i++) { x /= 2; y /= 2; this.mips.push(R(x, y)); }
    this.rts = [this.sceneRT, this.a, this.b, this.m1, this.m2, ...this.mips]; const bar = 1; this.fin.uniforms.bar.value = bar >= .999 ? 2 : bar; return bar;
  }
  pass(m, t, clear = true) { quad.material = m; this.r.setRenderTarget(t); this.r.autoClear = clear; this.r.render(qs, qc); this.r.autoClear = true; }
  render(scene, cam, time, focus, sunW) {
    const r = this.r, D = this.sceneRT.depthTexture; r.setRenderTarget(this.sceneRT); r.render(scene, cam); let u = this.fog.uniforms; u.tC.value = this.sceneRT.texture; u.tD.value = D; u.iP.value.copy(cam.projectionMatrixInverse); u.cW.value.copy(cam.matrixWorld); u.eye.value.copy(cam.position); u.time.value = time; this.pass(this.fog, this.a);
    const s = sunW.clone().project(cam), sx = s.x * .5 + .5, sy = s.y * .5 + .5; u = this.mask.uniforms; u.tC.value = this.sceneRT.texture; u.tD.value = D; u.sun.value.set(sx, sy); u.asp.value = this.W / this.H; this.pass(this.mask, this.m1); u = this.rays.uniforms; u.t.value = this.m1.texture; u.sun.value.set(sx, sy); this.pass(this.rays, this.m2);
    u = this.dof.uniforms; u.tC.value = this.a.texture; u.tD.value = D; u.tR.value = this.m2.texture; u.px.value.set(1 / this.W, 1 / this.H).multiplyScalar(this.H / 900); u.near.value = cam.near; u.far.value = cam.far; u.focus.value = focus; this.pass(this.dof, this.b);
    let src = this.b; this.mips.forEach((m, i) => { u = this.down.uniforms; u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.first.value = i ? 0 : 1; this.pass(this.down, m); src = m; }); for (let i = this.mips.length - 1; i > 0; i--) { u = this.up.uniforms; const q = this.mips[i]; u.t.value = q.texture; u.px.value.set(1 / q.width, 1 / q.height); u.k.value = .82; this.pass(this.up, this.mips[i - 1], false); }
    u = this.fin.uniforms; u.tC.value = this.b.texture; u.tB.value = this.mips[0].texture; u.px.value.set(1 / this.W, 1 / this.H); u.time.value = time; this.pass(this.fin, null);
  }
}
