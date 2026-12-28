# Piksel dokular: her malzeme icin renk + kabartma (normal) + parlaklik (roughness). 36 piksel = 1 metre
import numpy as np, sys, os
from PIL import Image
OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True); N=144
B=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16-.47
def dith(h,w): return np.tile(B,(h//4+1,w//4+1))[:h,:w]
def hexs(s): return np.array([[int(c[i:i+2],16) for i in(0,2,4)] for c in s.split()],float)
def ramp(v,cols,d=.55):
    c=hexs(cols); x=np.clip(v,0,1)*(len(c)-1)+dith(*v.shape)*d; return c[np.clip(np.rint(x),0,len(c)-1).astype(int)]
def noise(h,w,cy,cx,seed):
    r=np.random.default_rng(seed); g=r.random((cy,cx)); y=np.arange(h)*cy/h; x=np.arange(w)*cx/w
    yi=y.astype(int); xi=x.astype(int); fy=(y-yi)[:,None]; fx=(x-xi)[None]; fy=fy*fy*(3-2*fy); fx=fx*fx*(3-2*fx)
    a=g[yi%cy][:,xi%cx]; b=g[yi%cy][:,(xi+1)%cx]; c=g[(yi+1)%cy][:,xi%cx]; d=g[(yi+1)%cy][:,(xi+1)%cx]
    return (a*(1-fx)+b*fx)*(1-fy)+(c*(1-fx)+d*fx)*fy
def fbm(h,w,c,seed,o=4): return sum(noise(h,w,max(1,c*2**i),max(1,c*2**i),seed+i)*.5**i for i in range(o))/sum(.5**i for i in range(o))
def worley(h,w,cy,cx,seed,jit=.8):
    r=np.random.default_rng(seed); Y,X=np.mgrid[0:h,0:w]; Y=Y*cy/h; X=X*cx/w; py=r.random((cy,cx))*jit+(1-jit)/2; px=r.random((cy,cx))*jit+(1-jit)/2; val=r.random((cy,cx))
    F1=np.full((h,w),9.);F2=F1.copy();ID=np.zeros((h,w)); Yi=Y.astype(int);Xi=X.astype(int)
    for dy in range(-2,3):
        for dx in range(-2,3):
            cyi,cxi=(Yi+dy)%cy,(Xi+dx)%cx; d=np.hypot(Yi+dy+py[cyi,cxi]-Y,Xi+dx+px[cyi,cxi]-X)
            n=d<F1; F2=np.where(n,F1,np.minimum(F2,d)); ID=np.where(n,val[cyi,cxi],ID); F1=np.where(n,d,F1)
    return F1,F2-F1,ID
def normal(H,k):
    dx=(np.roll(H,-1,1)-np.roll(H,1,1))*k; dy=(np.roll(H,-1,0)-np.roll(H,1,0))*k
    n=np.dstack([-dx,dy,np.ones_like(H)]); n/=np.linalg.norm(n,axis=2,keepdims=True); return np.round((n*.5+.5)*24)/24*255
def save(name,col,H,rough,k=2.2):
    Image.fromarray(np.clip(col,0,255).astype('uint8')).save(f'{OUT}/{name}.png')
    Image.fromarray(np.clip(normal(H,k),0,255).astype('uint8')).save(f'{OUT}/{name}_n.png')
    g=np.clip(np.round(rough*12)/12*255,0,255).astype('uint8'); Image.fromarray(np.dstack([g*0+255,g,g*0])).save(f'{OUT}/{name}_r.png')

G=hexs('0b1613 12241b 1b3724 2a4f2d 41703a 6a9748 a3c464')
def kart(name,w,h,fn):
    im=np.zeros((h,w,4)); fn(im); Image.fromarray(np.clip(im,0,255).astype('uint8'),'RGBA').save(f'{OUT}/{name}.png')
def cali(im):
    h,w,_=im.shape; r=np.random.default_rng(2)
    for y in range(h):
        for x in range(w):
            d=np.hypot((x-w/2+.5)/(w/2),(y-h*.6)/(h*.6))+r.random()*.22
            if d<1: im[y,x]=[*G[int(np.clip((1-y/h)*5+r.random()*2-.6,0,6))],255]
def ladin(im):
    h,w,_=im.shape; r=np.random.default_rng(8)
    for y in range(h): im[y,w//2]=[28,22,22,255]
    y=1
    while y<h-5:
        L=(y/h)**.85*w*.47+1.3
        for s in(-1,1):
            ll=L*(.75+.3*r.random())
            for i in range(int(ll)+1):
                for j in range(2+int(r.random()*2)):
                    yy=int(y+i*.4+j); xx=int(w/2+s*i)
                    if 0<=yy<h and 0<=xx<w: im[yy,xx]=[*G[int(np.clip(4-j*1.4+r.random()*1.2-(1-i/ll)*1.2,0,5))],255]
        y+=3
kart('cali_k',20,15,cali); kart('ladin_k',34,76,ladin)

def yaprakli(im):  # kestane/kizilagac: yuvarlak kumeler
    h,w,_=im.shape; r=np.random.default_rng(5)
    for y in range(int(h*.6),h): im[y,w//2-1:w//2+2]=[[44,32,28,255],[62,46,36,255],[30,22,22,255]]
    for cx,cy,q in((.5,.3,.3),(.28,.42,.24),(.72,.42,.25),(.42,.52,.25),(.62,.55,.22),(.5,.16,.17)):
        for y in range(h):
            for x in range(w):
                dx,dy=(x/w-cx)/q,(y/h-cy)*h/w/q; d=np.hypot(dx,dy)+r.random()*.16
                if d<1: im[y,x]=[*G[int(np.clip(3.6-dy*2.1-dx*.7+r.random()*1.5-.8,1,6))],255]
def ortanca(im):
    h,w,_=im.shape; r=np.random.default_rng(6); cali(im); C=hexs('5a4a9a 7f74c8 a9a4ea d9d4ff'); D=hexs('8a3a6a c0578f e88ab6 ffc9dd')
    for k in range(9):
        cx,cy=r.integers(3,w-3),r.integers(3,h-5); P=C if k%2 else D
        for y in range(-2,3):
            for x in range(-2,3):
                if x*x+y*y<6 and 0<=cy+y<h and 0<=cx+x<w: im[cy+y,cx+x]=[*P[int(np.clip(2-y*.8-x*.3+r.random()*.8-.4,0,3))],255]
def cimen(im):
    h,w,_=im.shape; r=np.random.default_rng(9)
    for k in range(15):
        x=r.random()*w*.7+w*.15; l=r.integers(4,h); s=(x-w/2)/w*.9
        for i in range(l):
            xx=int(x+s*i*.8); 
            if 0<=xx<w: im[h-1-i,xx]=[*G[int(np.clip(1+i/l*4.5,0,6))],255]
def ciz(rows,pal): 
    def f(im):
        for y,l in enumerate(rows):
            for x,c in enumerate(l):
                if c in pal: im[y,x]=[*hexs(pal[c])[0],255]
    return f
KO=['....wwwwwww.....','..wwWWWWWWWww...','.wWWWWWWWWWWwkk.','.wWWWWWWWWWWkkkk','.wwWWWWWWWWwkkek','.swWWWWWWWwwkkk.','.sswwwwwwwwss...','..ssssssssss....','...k.k...k.k....','...k.k...k.k....','...k.k...k.k....']
kart('koyun_k',16,11,ciz(KO,{'w':'b9ac93','W':'e9dfc6','s':'7d7264','k':'2a2226','e':'d8d0c0'}))
IN=['.....................o.o..','.....................ooo..','...bbbbwwwwbbbbbwwbb.obbo.','..bbbbbbwwbbbbbbbwbbbbbbb.','.bbbbbbbbwwbbbbbwwbbbbebb.','.b.bbbbbwwwwbbbwwwbbbbbbp.','.b.bbbbwwwwwwbbwwbbb..bpp.','.b.ddbwwwwwwdbbbbbdd......','.b.ddddwwwwdddddddd.......','...dd.dpp.....dd.dd.......','...dd.d.......dd.dd.......','...dd.d.......dd.dd.......','...ww.w.......ww.ww.......']
kart('inek_k',26,13,ciz(IN,{'b':'8a4a2c','w':'e6d8bc','d':'5c2e20','o':'d8c8a0','e':'140c10','p':'c98a78'}))
M1=['w.........w','ww.......ww','.www...www.','..WWwwwWW..','....WWW....','.....y.....']; M2=['...........','....www....','..wwWWWww..','.wwW.y.Www.','ww.......ww','w.........w']
kart('marti_k',22,6,lambda im:(ciz([a+b for a,b in zip(M1,M2)],{'w':'cfd6d6','W':'f4f4ec','y':'e0a040'})(im)))
kart('agac_k',46,58,yaprakli); kart('ortanca_k',22,16,ortanca); kart('cimen_k',16,11,cimen)
