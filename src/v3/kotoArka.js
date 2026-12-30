// Cross sections of the rear walking model. Each row describes height,
// centre, half-width, depth and a horizontal sample from koto_hi_arka.png.
export function arkaHacim(data, bones, px, py) {
  const {points, indices, skin, weights, uv} = data;
  const {head,chest,pelvis,limbs}=bones;
  const segments=20;
  function shell(rows, chain, z=0) {
    let prev;
    for (const [y,c,w,d,v,u0,u1,offset=0] of rows) {
      const start=points.length/3;
      let a=chain[0][0], b=a, f=0;
      for(const [joint,lo,hi] of chain.slice(1)){
        if(y<lo) break;
        a=b; b=joint;
        const t=Math.min(1,(y-lo)/(hi-lo));
        f=t*t*(3-2*t);
      }
      for(let j=0;j<segments;j++){
        const angle=j*Math.PI*2/segments, x=Math.sin(angle);
        points.push((c-84+w*x)*px,(483-y)*py,(z+offset+d*Math.cos(angle))*px);
        uv.push((u0+(u1-u0)*(.5+.5*x))/256,1-v/360);
        skin.push(a.userData.id,b.userData.id,0,0);
        weights.push(1-f,f,0,0);
        if(prev!==undefined){
          const k=(j+1)%segments;
          indices.push(prev+j,start+j,prev+k,prev+k,start+j,start+k);
        }
      }
      prev=start;
    }
  }
  shell([
    [5,84,0,0,12,122,126],[9,84,15,14,16,107,146],
    [16,84,24,24,23,99,155],[28,84,30,30,42,91,164],
    [46,84,31,31,64,90,164],[60,84,30,29,85,88,165],
    [73,84,24,22,101,100,153],[81,84,17,16,110,104,149],
    [96,84,15,15,118,111,142],[99,84,0,0,118,121,130]
  ],[[head],[chest,78,96]]);
  shell([
    [86,84,0,0,119,120,132],[90,84,21,18,123,109,144],
    [98,84,26,20,127,105,148],[108,84,45,24,134,97,158],
    [124,84,53,28,143,95,159],[146,84,50,31,152,99,155],
    [182,84,45,31,166,102,152],[218,84,44,30,182,103,151],
    [251,84,47,31,199,102,152],[264,84,47,30,205,102,152],
    [270,84,43,28,209,103,151],[280,84,37,21,214,104,151],
    [284,84,0,0,215,116,120]
  ],[[chest],[pelvis,190,245]]);
  for (const [i,{side,shoulder,elbow,wrist,hip,knee,ankle}] of limbs.entries()) {
    const mirror=rows=>rows.map(([y,x,w,d,v,l,r,z])=>
      [y,84+side*x,w,d,v,i?255-r:l,i?255-l:r,z]);
    shell(mirror([
      [106,43,0,0,137,98,102],[115,48,15,17,142,94,104],
      [132,54,19,20,151,90,102],[156,59,17,18,166,87,99],
      [181,62,16,17,178,86,100],[195,62,17,18,186,86,100],
      [221,62,15,16,195,87,99],[245,60,15,15,202,89,99],
      [251,60,12,12,206,88,97],[269,59,12,10,216,88,97],
      [281,58,8,7,222,91,96],[285,58,0,0,223,92,95]
    ]),[[chest],[shoulder,105,133],[elbow,161,208],[wrist,231,254]]);
    shell(mirror([
      [242,21,0,0,210,108,117],[258,22,22,22,214,102,123],
      [283,23,23,23,227,102,123],[315,26,21,22,250,103,121],
      [347,28,18,18,273,102,119],[363,29,18,19,285,102,119],
      [390,30,17,18,300,102,119],[425,31,15,15,322,102,119],
      [442,32,17,16,330,104,118],[451,33,14,14,334,104,118],
      [462,34,17,24,342,100,118,-7],[475,35,18,30,348,98,119,-12],
      [482,35,18,30,350,98,119,-12],[483,35,0,0,350,106,115,-12]
    ]),[[pelvis],[hip,248,290],[knee,320,373],[ankle,425,452]]);
  }
}
