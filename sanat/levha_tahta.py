import sys,glob,numpy as np
from PIL import Image
src,dst,chk=sys.argv[1:4]; prev=[]
for n in[f'{a}_{b}' for a in('teyze','balikci','kemence','coban') for b in('on','arka','dur')]:
    cs=sorted(glob.glob(f'{src}/{n}_c_*.png')); CO=[];NO=[]
    for c in cs:
        a=np.array(Image.open(c).convert('RGBA')).astype(float); b=np.array(Image.open(c.replace('_c_','_n_')).convert('RGBA')).astype(float); al=a[...,3]>127
        p=np.pad(al,1); inner=p[1:-1,:-2]&p[1:-1,2:]&p[:-2,1:-1]&p[2:,1:-1]; edge=al&~inner; rgb=a[...,:3]; rgb=np.round(rgb/14)*14; rgb[edge]*=.62
        N=b[...,:3]; N[~al]=[128,128,255]; CO.append(np.dstack([rgb,al*255])); NO.append(N)
    C=Image.fromarray(np.clip(np.concatenate(CO,1),0,255).astype('uint8'),'RGBA'); C.save(f'{dst}/{n}.png'); Image.fromarray(np.clip(np.concatenate(NO,1),0,255).astype('uint8')).save(f'{dst}/{n}_n.png'); prev.append(C); print(n,len(cs),C.size)
S=Image.new('RGB',(max(p.width for p in prev),sum(p.height for p in prev)),(96,112,128)); y=0
for p in prev: S.paste(p,(0,y),p); y+=p.height
S.resize((S.width*2,S.height*2),0).save(chk)
