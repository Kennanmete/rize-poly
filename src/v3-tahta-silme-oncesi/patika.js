// Yerleşim tamamlandıktan sonra kıyıdan içeri doğru bir kez maliyet haritası çıkar.
// Varış noktası her zaman yol veya daha önce bağlanmış bir yolun parçasıdır.
export function koyYollari({evler, engeller, yuk, dere, kp, cay, ciz}) {
  const W=351, H=276, N=W*H, adim=.1;
  const id=(s,d)=>Math.round(s*10+175)+W*Math.round(d*10+95);
  const yer=i=>[(i%W-175)*adim, (Math.floor(i/W)-95)*adim];
  const engel=new Uint8Array(N), kot=new Float32Array(N), tarla=new Uint8Array(N);
  const mesafe=new Int32Array(N).fill(1e9), sonraki=new Int32Array(N).fill(-1);
  const kuyruk=[], ag=new Set();
  function ekle(i,k,hedef) {
    mesafe[i]=k; sonraki[i]=hedef;
    (kuyruk[k]??=[]).push(i);
  }
  for (const [tip,s,d,r] of engeller) {
    if (['hayvan','bosluk','lamba'].includes(tip)) continue;
    const cap=r*(tip==='fabrika'?.7:.8)+.045;
    for(let x=s-cap;x<=s+cap+.05;x+=adim) for(let y=d-cap;y<=d+cap+.05;y+=adim) {
      const i=id(x,y), [a,b]=yer(i);
      if(Math.hypot(a-s,b-d)<cap) engel[i]=1;
    }
  }
  for(let i=0;i<N;i++){
    const [s,d]=yer(i);
    if(engel[i] || d<kp(s,.79)[1] || dere(s,d)<.39 || i%W===0 || i%W===W-1) {
      engel[i]=1; continue;
    }
    kot[i]=yuk(s,d);
    tarla[i]=cay(s,d)?1:0;
    if(d<=kp(s,.93)[1]) ekle(i,0,-1);
  }
  const yon=[1,-1,W,-W,W+1,W-1,1-W,-W-1];
  for(let k=0;k<kuyruk.length;k++){
    if(!kuyruk[k]) continue;
    for(const i of kuyruk[k]){
      if(k!==mesafe[i]) continue;
      for(const fark of yon){
        const j=i+fark;
        if(j<0 || j>=N || engel[j] || mesafe[j]<=k+9) continue;
        const capraz=Math.abs(fark)!==1 && Math.abs(fark)!==W;
        if(capraz && (engel[i+Math.sign(fark)*W] || engel[j-Math.sign(fark)*W])) continue;
        const uzun=capraz?14:10, egim=Math.abs(kot[i]-kot[j])*100/uzun;
        if(egim>.78) continue;
        const bedel=k+uzun+Math.round(egim*egim*90)+tarla[j]*12+(sonraki[i]>=0&&i-sonraki[i]!==fark?3:0);
        if(bedel<mesafe[j]) ekle(j,bedel,i);
      }
    }
  }
  const rapor={adet:evler.length,bagli:0,eksik:[]};
  // Yerel kapı merkezleri (cephe boyunca, cepheden dışarı), Blender ölçüleri.
  const giris={kev1:[-1.25,2.4],kev2:[.9,2.68],kev3:[1.35,2.38],
    kev4:[0,3.73],dukkan:[1.35,2.15],ahir:[0,1.7],konak:[-1.2,2.85]};
  for(const [s,d,r,tip,aci=Math.PI/4,k=1] of evler){
    const a=aci-Math.PI/4;
    const [yan,ileri]=giris[tip]??[0,.67*r/k];
    const kapi=[s+k*(Math.sin(a)*ileri+Math.cos(a)*yan),
                d+k*(Math.sin(a)*yan-Math.cos(a)*ileri)];
    let en=Infinity, bas=-1;
    for(let i=0;i<32;i++){
      const t=a+i*Math.PI/16;
      for(let u=r*.76;u<=r+.34;u+=.05){
        const j=id(s+Math.sin(t)*u,d-Math.cos(t)*u);
        if(mesafe[j]>=1e9) continue;
        const [x,y]=yer(j);
        const puan=mesafe[j]+Math.hypot(x-kapi[0],y-kapi[1])*380+115*(1-Math.cos(t-a));
        if(puan<en){ en=puan; bas=j; }
        break;
      }
    }
    if(bas<0){rapor.eksik.push([tip,s,d]);continue;}
    const yol=[kapi], yeni=[];
    for(let i=bas;i>=0;i=sonraki[i]){
      yol.push(yer(i));
      if(ag.has(i)) break;
      // Bir hücre farkla paralel inen ikinci bir merdiven açma.
      // Önceki patikaya yalnızca açık ve geçilebilir bir kenardan bağlan.
      let ortak=-1;
      for(const fark of yon){
        const j=i+fark;
        if(!ag.has(j)||mesafe[j]>mesafe[i]+10) continue;
        const capraz=Math.abs(fark)!==1 && Math.abs(fark)!==W;
        if(capraz && (engel[i+Math.sign(fark)*W] || engel[j-Math.sign(fark)*W])) continue;
        if(Math.abs(kot[i]-kot[j])>(capraz?.078:.055)) continue;
        if(ortak<0 || mesafe[j]<mesafe[ortak]) ortak=j;
      }
      yeni.push(i);
      if(ortak>=0){yol.push(yer(ortak));break;}
    }
    for(const i of yeni) ag.add(i);
    ciz(yol, yeni.length<yol.length-1);
    rapor.bagli++;
  }
  return rapor;
}
