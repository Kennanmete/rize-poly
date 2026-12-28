import * as THREE from 'three';

// Avlunun iki yanındaki sırtlar, aralarında sığ bir vadi.
export function yamaç(s, d) {
  const sol = Math.exp(-(((s+7.1+.15*(d-11))/1.45)**2));
  const sag = Math.exp(-(((s+3.05-.24*(d-12))/1.25)**2));
  return .58*sol + .48*sag + .09*Math.sin(s*1.6+d*.74);
}

export function caylik(dun, yuk) {
  const pos = [], uv = [], rgb = [], index = [];
  const sin = Math.sin, cos = Math.cos;
  // Komşu kesitler aynı büyüme desenini paylaşır. Kamera hareketinde değişmez.
  const deger = n => {
    const v = sin(n*127.1+311.7)*43758.5453;
    return 2*(v-Math.floor(v))-1;
  };
  function dalga(x) {
    const i = Math.floor(x), t = x-i;
    return THREE.MathUtils.lerp(deger(i),deger(i+1),t*t*(3-2*t));
  }
  const profil = [[-.72,-.46],[-.98,.34],[-.9,.64],[-.63,.87],[-.32,.965],
    [0,1],[.32,.965],[.63,.87],[.9,.64],[.98,.34],[.72,-.46]];
  const N = profil.length;
  let seed = 5381;
  const rnd = () => ((seed = Math.imul(1664525,seed)+1013904223 >>> 0) / 4294967296);
  function sira(merkez) {
    // Sıra uçlarını kısa kesitlerle yuvarlat.
    const ara = (a,b,k) => [a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k];
    const bant = [merkez[0],ara(merkez[0],merkez[1],.24),ara(merkez[0],merkez[1],.58),
      ...merkez.slice(1,-1),ara(merkez.at(-1),merkez.at(-2),.58),
      ara(merkez.at(-1),merkez.at(-2),.24),merkez.at(-1)];
    const uzun = bant.length-1;
    if (uzun < 3) return;
    let mesafe = rnd(), ilk = pos.length/3;
    const ton = .91 + rnd()*.15;
    const tohum = Math.round(merkez[0][0]*100)*137 + Math.round(merkez[0][1]*100);
    const ortBoy = .132*(1+.14*deger(tohum));
    const ortEn = .113*(1+.115*deger(tohum+31));
    for (let i=0; i<=uzun; i++) {
      const [s,d] = bant[i], [a,b] = bant[Math.max(0,i-1)], [c,e] = bant[Math.min(uzun,i+1)];
      const ds = (e-b)/(c-a);
      const kenar = Math.min(i,uzun-i);
      const kapak = [.02,.62,.89][kenar] ?? 1;
      if (i) mesafe += Math.hypot(s-a,d-b);
      const gelisim = dalga(tohum+mesafe*1.7);
      const boy = ortBoy*(1+.13*gelisim+.065*dalga(tohum+51+mesafe*4.4))*(.4+.6*kapak);
      const en = ortEn*(1+.07*gelisim+.105*dalga(tohum+87+mesafe*2.3))*kapak;
      const yan = .12*dalga(tohum+112+mesafe*1.85);
      const taban = yuk(s,d);
      for (let j=0; j<N; j++) {
        const [k,h] = profil[j], v = k*en*(1+k*yan)*(.95+.10*rnd());
        // Kesiti sıra doğrultusuna dik tut. Dik yamaçta kökleri toprağa göm.
        const kay = ds/(1+ds*ds)*v, p = s-kay, q = d+v-kay*ds;
        const [x,z] = dun(p,q), yer = yuk(p,q);
        const y = h<0 ? yer-.058 : taban+(yer-taban)*(1-.72*h)+boy*h*(1-k*yan)+(rnd()-.5)*.015;
        pos.push(x,y,z);
        uv.push(mesafe/.38,j*.123);
        const f = (.23 + Math.max(0,h)**1.6*.88)*ton*(.94+.09*sin(s*3+d*2)+rnd()*.1);
        rgb.push(f*.83,f,f*.91);
        const m = ilk+i*N+j;
        if (i && j) index.push(m-N-1,m-1,m,m-N-1,m,m-N);
      }
    }
    // Köy bahçesinde taç hizasını aşan genç yaprak çiftleri.
    for(let i=0;i<uzun;i++) {
      const [s,d] = bant[i];
      if(s < -8.4 || s > -2 || d < 9 || d > 14.5) continue;
      for(let t=0;t<12;t++) {
        const j = 2+Math.floor(rnd()*6), m = ilk+i*N+j;
        const u = rnd(), v = rnd();
        const nokta = k => {
          const a = 3*m+k, b = a+3*N;
          return (pos[a]*(1-v)+pos[a+3]*v)*(1-u)+(pos[b]*(1-v)+pos[b+3]*v)*u;
        };
        const x = nokta(0), y = nokta(1)-.004, z = nokta(2);
        const a = rnd()*Math.PI, r = .013+rnd()*.014;
        for (const yon of [-1,1]) {
          const dx = cos(a)*r*yon, dz = sin(a)*r*yon, h = .012+rnd()*.013;
          const n = pos.length/3;
          pos.push(x,y,z, x+dx*.48-dz*.32,y+h*.65,z+dz*.48+dx*.32,
            x+dx,y+h,z+dz, x+dx*.48+dz*.32,y+h*.65,z+dz*.48-dx*.32);
          uv.push(u,v,u+.021,v+.03,u,v+.062,u-.021,v+.03);
          rgb.push(.5,.68,.4, 1.24,1.34,.92, 1.55,1.6,1, 1.12,1.27,.76);
          index.push(n,n+1,n+2,n,n+2,n+3);
        }
      }
    }
  }
  function mesh() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(index);
    g.computeVertexNormals();
    const doku = ad => {
      const t = new THREE.TextureLoader().load('/doku/cay_yaprak_'+ad+'.png');
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 4;
      if (ad==='r') t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    const m = new THREE.MeshStandardMaterial({map:doku('r'), normalMap:doku('n'),
      normalScale:new THREE.Vector2(.65,.65), vertexColors:true, roughness:.9});
    const o = new THREE.Mesh(g,m);
    o.castShadow = o.receiveShadow = true;
    o.layers.set(1);
    return o;
  }
  return {sira,mesh};
}
