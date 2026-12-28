// Yolun iki kenarı ve şeritler aynı kıyı eğrisini izler. Boyuna doku
// koordinatı virajlarda da merkez çizgisinin kat ettiği mesafedir.
export function sahilSeridi(ps, ns, kp, dun) {
  const yol = new Float32Array((ps.length / 3 + 850 * 6) * 2);
  let j = ps.length / 3 * 2, onceki, merkez, boy = 0;
  for (let i = 0; i <= 850; i++) {
    const s = -17 + i * .04;
    const p = kp(s, .62);
    if (i) boy += Math.hypot(p[0]-merkez[0], p[1]-merkez[1]);
    merkez = p;
    const kenar = [.06, .9].map(q => [...dun(...kp(s,q)), boy, q]);
    if (i) {
      for (const [x,z,l,q] of [onceki[0],kenar[0],kenar[1],onceki[0],kenar[1],onceki[1]]) {
        ps.push(x,-.723,z);
        ns.push(0,1,0);
        yol[j++] = l;
        yol[j++] = q;
      }
    }
    onceki = kenar;
  }
  return yol;
}

// Köşe kesme yalnızca iç noktalara uygulanır, iki uç kapıda ve kavşakta kalır.
export function patikaEkseni(P) {
  let hat = P;
  for (let k=0; k<2 && hat.length>2; k++) {
    const yeni = [hat[0]];
    for (let i=1; i<hat.length; i++) {
      const [x,y]=hat[i-1], [a,b]=hat[i];
      const t=Math.min(.25,.045/(Math.hypot(a-x,b-y)||1));
      yeni.push([x+(a-x)*t,y+(b-y)*t],[a+(x-a)*t,b+(y-b)*t]);
    }
    yeni.push(hat.at(-1));
    hat = yeni;
  }
  const uzunluk=[0];
  for (let i=1;i<hat.length;i++) {
    const [x,y]=hat[i-1], [a,b]=hat[i];
    uzunluk.push(uzunluk.at(-1)+Math.hypot(a-x,b-y));
  }
  const boy=uzunluk.at(-1), n=Math.max(1,Math.round(boy/.049));
  if (boy<.001) return P;
  const sonuc=[hat[0]];
  let j=1;
  for (let i=1;i<n;i++) {
    const u=boy*i/n;
    while (uzunluk[j]<u) j++;
    const t=(u-uzunluk[j-1])/(uzunluk[j]-uzunluk[j-1]);
    sonuc.push(hat[j-1].map((v,k)=>v+(hat[j][k]-v)*t));
  }
  sonuc.push(hat.at(-1));
  return sonuc;
}
