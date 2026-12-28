import * as THREE from 'three';
const VS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false;
const qs = new THREE.Scene(); qs.add(quad); const qc = new THREE.Camera();
const mat = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
const U = v => ({ value: v });
export class Post {
  constructor(renderer) {
    this.r = renderer; this.pixel = 3; this.mips = [];
    this.lens = mat(`varying vec2 vUv; uniform sampler2D tC,tD; uniform vec2 px; uniform float near,far,focus,dof;
      float L(vec2 u){ float d=texture2D(tD,u).x; return near*far/(far-d*(far-near)); }
      void main(){
        float d=L(vUv); float n=0.,mx=0.;
        for(int i=0;i<4;i++){ vec2 o=i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1); float e=L(vUv+o*px)-d; n+=clamp(-e/(d*.03),0.,1.); mx=max(mx,clamp(e/(d*.03),0.,1.)); }
        float coc=clamp((abs(d-focus)-focus*.35)/(focus*1.6),0.,1.)*dof;
        vec3 c=vec3(0.); float w=0.;
        for(int i=0;i<16;i++){ float a=float(i)*2.39996; float r=sqrt(float(i)/16.)*coc*3.2; vec2 u=vUv+vec2(cos(a),sin(a))*r*px; float dd=L(u); float k=(dd>d-1.5||coc>.3)?1.:.15; c+=min(texture2D(tC,u).rgb,vec3(6.))*k; w+=k; }
        c/=w; float s=1.-coc;
        c*=1.-.45*min(n,1.)*s; c*=1.+.35*mx*(1.-min(n,1.))*s;
        gl_FragColor=vec4(c,1.); }`, { tC: U(null), tD: U(null), px: U(new THREE.Vector2()), near: U(.5), far: U(200), focus: U(20), dof: U(1) });
    this.down = mat(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first;
      vec3 S(vec2 o){ vec3 c=texture2D(t,vUv+o*px).rgb; if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.75,1.6,l); c=min(c,vec3(8.)); } return c; }
      void main(){ gl_FragColor=vec4(S(vec2(0))*.25+(S(vec2(1,1))+S(vec2(-1,1))+S(vec2(1,-1))+S(vec2(-1,-1)))*.125+(S(vec2(2,0))+S(vec2(-2,0))+S(vec2(0,2))+S(vec2(0,-2)))*.0625,1.); }`, { t: U(null), px: U(new THREE.Vector2()), first: U(0) });
    this.up = mat(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float k;
      void main(){ vec3 c=vec3(0.); for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){ float w=(x==0?2.:1.)*(y==0?2.:1.); c+=texture2D(t,vUv+vec2(x,y)*px*1.2).rgb*w; } gl_FragColor=vec4(c/16.*k,1.); }`, { t: U(null), px: U(new THREE.Vector2()), k: U(1) });
    this.up.blending = THREE.CustomBlending; this.up.blendSrc = this.up.blendDst = THREE.OneFactor; this.up.transparent = true;
    this.fin = mat(`varying vec2 vUv; uniform sampler2D tC,tB; uniform vec2 res; uniform float time,exposure,bloom; uniform vec3 lift,gain;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      float bayer(vec2 p){ ivec2 i=ivec2(mod(p,4.)); int k=i.x+i.y*4; float m[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return m[k]/16.-.47; }
      void main(){ vec2 cell=floor(vUv*res); vec2 u=(cell+.5)/res; vec2 q=(vUv-.5);
        vec3 c=texture2D(tC,u).rgb; vec3 b=texture2D(tB,vUv).rgb; c+=b*bloom;
        c*=1.-dot(q,q)*.85; c=aces(c*exposure);
        float l=dot(c,vec3(.3,.59,.11)); c=mix(c+lift*(1.-l)*(1.-l),c*gain,smoothstep(0.,.75,l));
        c=mix(vec3(l),c,1.12); c=pow(max(c,0.),vec3(1./2.2));
        c+=(h(cell+floor(time*12.))-.5)*.022; c=floor(c*38.+.5+bayer(cell)*.6)/38.;
        gl_FragColor=vec4(c,1.); }`, { tC: U(null), tB: U(null), res: U(new THREE.Vector2()), time: U(0), exposure: U(1), bloom: U(.5), lift: U(new THREE.Vector3()), gain: U(new THREE.Vector3(1, 1, 1)) });
  }
  resize(w, h) {
    [this.scene, this.lensRT, ...this.mips].forEach(t => t?.dispose());
    const W = this.W = Math.ceil(w / this.pixel), H = this.H = Math.ceil(h / this.pixel);
    const o = { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
    this.scene = new THREE.WebGLRenderTarget(W, H, { ...o, depthTexture: new THREE.DepthTexture(W, H) });
    this.lensRT = new THREE.WebGLRenderTarget(W, H, { ...o, depthBuffer: false });
    this.mips = []; let a = W, b = H; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push(new THREE.WebGLRenderTarget(a, b, { type: THREE.HalfFloatType, depthBuffer: false })); }
  }
  pass(m, target, clear = true) { quad.material = m; this.r.setRenderTarget(target); const ac = this.r.autoClear; this.r.autoClear = clear; this.r.render(qs, qc); this.r.autoClear = ac; }
  render(scene, cam, time, focus) {
    const { W, H } = this; this.r.setRenderTarget(this.scene); this.r.render(scene, cam);
    let u = this.lens.uniforms; u.tC.value = this.scene.texture; u.tD.value = this.scene.depthTexture; u.px.value.set(1 / W, 1 / H); u.near.value = cam.near; u.far.value = cam.far; u.focus.value = focus; this.pass(this.lens, this.lensRT);
    let src = this.lensRT; this.mips.forEach((m, i) => { u = this.down.uniforms; u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.first.value = i ? 0 : 1; this.pass(this.down, m); src = m; });
    for (let i = this.mips.length - 1; i > 0; i--) { u = this.up.uniforms; const s = this.mips[i]; u.t.value = s.texture; u.px.value.set(1 / s.width, 1 / s.height); u.k.value = .85; this.pass(this.up, this.mips[i - 1], false); }
    u = this.fin.uniforms; u.tC.value = this.lensRT.texture; u.tB.value = this.mips[0].texture; u.res.value.set(W, H); u.time.value = time; this.pass(this.fin, null);
  }
}
