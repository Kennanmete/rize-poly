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

# Sade yapilar icin az ayrintili, dusuk karsitlikli dokular
Y,X=np.mgrid[0:N,0:N]; L=lambda v,c: ramp(v,c,.25)
n=fbm(N,N,3,4); row=Y//6; ry=Y%6
v=.62+(n-.5)*.35-(ry==5)*.34+(ry==0)*.2-(((X+(row%2)*4)%8)==0)*.1; save('sade_cati',L(v,'8a8a8a a6a6a6 c0c0c0 d6d6d6 ececec'),1-ry/6,np.full((N,N),.8),.7)
v=.6+(fbm(N,N,4,9)-.5)*.5-(Y%12==11)*.1; save('sade_duvar',L(v,'b8a688 cdbd9e dccfb2 e8ddc4 f1e9d6'),n*.2,np.full((N,N),.9),.3)
pl=np.random.default_rng(3).random(N//6+1)[row]; v=.35+pl*.35+(noise(N,N,24,3,7)-.5)*.25-(ry==5)*.4; save('sade_ahsap',L(v,'54371f 6f4a2a 8a6038 a37646 b98c5a'),1-(ry==5)*1.,np.full((N,N),.85),.7)
F1,F2,ID=worley(N,N,12,12,6,.6); v=.35+ID*.45-(F2<.12)*.35; save('sade_tas',L(v,'4c4e4e 6a6b68 85857f 9d9b92 b4b1a5'),np.clip(F2*3,0,1),np.full((N,N),.9),.6)
