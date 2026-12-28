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
Y,X=np.mgrid[0:N,0:N]
def moss(col,mask,cols='16241c 22382a 35523a 4d6e45'):
    m=ramp(fbm(N,N,9,77),cols); return np.where(mask[...,None],m,col)
def planks(name,cols,ph,seed,vert=False,rough=.62,wear=.25):
    r=np.random.default_rng(seed); row=Y//ph; n=N//ph; tone=r.random(n)[row]; off=(r.random(n)*N).astype(int)[row]
    xx=(X+off)%N; seam=(xx%(N//2)==0); g=np.zeros((N,N)); base=noise(N*1,N,N//2,5,seed+2)
    for i in range(n): g[i*ph:(i+1)*ph]=np.roll(base,int(r.random()*N),1)[i*ph:(i+1)*ph]
    e=Y%ph; gap=(e==ph-1)|seam; hi=e==0
    v=.16+tone*.3+g*.36+(fbm(N,N,3,seed+5)-.5)*wear*2+hi*.16; v[gap]=0
    H=np.where(gap,0,.75+g*.22-(e==ph-2)*.2); nail=((xx%(N//2)==3)|(xx%(N//2)==N//2-4))&((e==2)|(e==ph-4)); v[nail]=.05; H[nail]=1.2
    R=np.clip(rough+(.5-g)*.35+gap*.2,.2,1)
    if vert: v,H,R=v.T,H.T,R.T
    save(name,ramp(v,cols),H,R)
planks('ahsap','120e12 231a1a 38281f 513826 6d4b2e 8d663c b08a57',9,3)
planks('ahsap_dik','0f0f14 1c1a1f 2d2726 43372e 5c4a39 7a6348',12,9,True,.6)
planks('boyali','0d1517 14262a 1d3b3f 2a5553 41736a 6c9a86 8fb39a',9,21,False,.5,.5)
planks('guverte','0e0c10 1c1719 2f2622 48392d 66523e 8a7356',12,33,False,.42)
# moloz tas duvar
F,E,I=worley(N,N,11,8,5,.75); g=fbm(N,N,8,40); edge=np.clip(E/.22,0,1); v=(.18+I*.42+g*.34)*edge; save('tas',moss(ramp(v,'0a0d12 171c24 272f39 3a444d 535e63 727c7a 959c92'),(fbm(N,N,4,60)>.6)&(edge<.9)),np.sqrt(edge)*.9+g*.3,.92-edge*.42-I*.12,2.6)
# parke tas: sokak
F,E,I=worley(N,N,12,12,8,.42); g=fbm(N,N,10,15); edge=np.clip(E/.26,0,1); v=(.14+I*.34+g*.3)*edge; save('parke',ramp(v,'07090e 10151d 1b232d 2a343f 3d4852 58626a'),np.sqrt(edge)+g*.18,np.clip(.62-edge*.3-I*.16+(g-.5)*.4,.12,.9),2.4)
# kiremit
rw,rh=8,9; row=Y//rh; xx=(X+(row%2)*4)%N; ex=xx%rw; ey=Y%rh; I=np.random.default_rng(4).random((N//rh+1,N//rw))[row,(xx//rw)%(N//rw)]; curve=1-((ex-3.5)/4)**2; v=.12+I*.34+curve*.26+(1-ey/rh)*.12; v[(ey==rh-1)|(ex==7)]=0; save('kiremit',moss(ramp(v,'10090c 24110f 421c16 63291c 853c25 a65a36 c08150'),(fbm(N,N,5,90)>.62)),curve*.8+(ey/rh)*.8*(ey<rh-1),.55-I*.2+(ey==rh-1)*.3,1.8)
# siva: lekeli, dokulen yerinden tugla
g=fbm(N,N,3,51,5); st=noise(N,N,3,40,52); br=fbm(N,N,3,57)>.63; bx=(X+((Y//6)%2)*6)%12; mort=(Y%6==5)|(bx==11); I=np.random.default_rng(6).random((24,13))[(Y//6)%24,((X+((Y//6)%2)*6)//12)%12]; pl=ramp(.3+g*.55-np.clip(st-.55,0,1)*.9,'1c2324 30393a 4a5450 6b7267 8d8f7c aeab90 c9c4a5'); bk=ramp((.25+I*.5)*(~mort),'0f0b0d 2a1614 4a241c 6e3626 8f5236'); eb=br&~np.roll(br,1,0); c=np.where(br[...,None],bk,pl); c[eb]=[16,16,18]; save('siva',c,np.where(br,.2+.4*(~mort),1.2+g*.3),np.where(br,.8,.66-g*.15),1.8)
I2=np.random.default_rng(16).random((24,13))[(Y//6)%24,((X+((Y//6)%2)*6)//12)%12]; save('tugla',ramp((.18+I2*.45+fbm(N,N,5,58)*.35)*(~mort),'0c0a0d 25130f 47211a 6b3324 8a4c34 a56a4a'),(~mort)*1.,.8-I2*.2,1.8)
# oluklu sac, pasli
cx=(X%8)/8; s=np.sin(cx*2*np.pi)*.5+.5; g=fbm(N,N,4,70,5); rust=np.clip((g-.48)*5,0,1); jo=(Y%72)<2; m1=ramp(.12+s*.5+g*.2,'0b1115 16232a 243a40 385256 57736f 82988c'); m2=ramp(.1+s*.45+g*.3,'120a0a 2b1510 4b2415 73391b 9b5a2a'); c=np.where((rust>.5+dith(N,N)*.6)[...,None],m2,m1); c[jo]*=.45; save('sac',c,s*1.4+jo*.4,np.where(rust>.5,.72,.34),1.6)
# beton rihtim
g=fbm(N,N,4,80,5); st=noise(N,N,2,48,81); jo=(X%72==0)|(Y%48==0); v=.25+g*.5-np.clip(st-.5,0,1)*.6*(Y/N); v[jo]=0; cr=np.abs(fbm(N,N,5,83)-.5)<.012; v[cr]*=.4; save('beton',moss(ramp(v,'0a0e12 151b20 232b30 363f42 4e5755 6c736c 8a8d80'),(Y%72>60)&(fbm(N,N,8,84)>.5)),g*.5+.5-(jo|cr)*.7,.7-g*.25,2.2)
# toprak/ot zemin
g=fbm(N,N,6,95,5); r=np.random.default_rng(1).random((N,N)); save('ot',ramp(g*.7+r*.3,'0a100e 121d17 1d2e20 2b4429 415d33 5c7a3f'),g+r*.4,.75-g*.2,1.6)
save('demir',ramp(fbm(N,N,8,101)*.8,'07090d 10141a 1b2129 2a313a 414a52'),fbm(N,N,20,102),.42+fbm(N,N,6,103)*.2,.7)
save('kabuk',ramp(noise(N,N,8,48,111)*.6+fbm(N,N,8,112)*.4,'0a090c 171316 28201f 3d312b 57473a'),noise(N,N,8,48,111)*1.6,.8+0*g,2)
# kilim seridi (36 x 144)
K=np.zeros((36,144,3)); pal=hexs('14090d 6e1a1f a32a26 d9c39a 1d3a4d c07a2b'); yy,xk=np.mgrid[0:36,0:144]
K[:]=pal[1]; K[(yy<4)|(yy>31)]=pal[4]; K[((yy==4)|(yy==31))]=pal[3]; t=xk%24; d=np.abs(t-12)+np.abs(yy-17.5); 
for lim,ci in((12,0),(10.5,2),(7.5,3),(5.5,4),(3,5)): K[(np.floor(d)<=lim)&(yy>5)&(yy<30)]=pal[ci]
K[((yy<4)|(yy>31))&(((xk+yy)%6)<2)]=pal[3]; K*=(.62+.38*np.random.default_rng(3).random((36,144)))[...,None]; H=((xk+yy)%2)*.5+.5
save('kilim',K,H,np.full((36,144),.8),.8)
# --- saydam bitki kartlari
def card(name,w,h,fn):
    im=np.zeros((h,w,4)); fn(im); Image.fromarray(np.clip(im,0,255).astype('uint8'),'RGBA').save(f'{OUT}/{name}.png')
def put(im,x,y,c):
    x,y=int(x),int(y)
    if 0<=y<im.shape[0] and 0<=x<im.shape[1]: im[y,x]=[*c,255]
G=hexs('0b1613 12241b 1b3724 2a4f2d 41703a 6a9748 a3c464')
def bush(im):
    h,w,_=im.shape; r=np.random.default_rng(2)
    for k in range(520):
        t=k/520; a=r.random()*np.pi; rad=(1-t*.45)*(.75+.25*r.random()); cx=w/2+np.cos(a)*w*.47*rad; cy=h-1-np.sin(a)*h*.9*rad*r.random()**.35; lv=np.clip((1-cy/h)*4.2+r.random()*2-.4,0,6)
        c=G[int(lv)]; c2=G[max(0,int(lv)-1)]; s=1 if r.random()>.5 else -1
        for i in range(4): put(im,cx+i*s,cy-(i>1),c); put(im,cx+i*s,cy+1-(i>1),c2)
def grass(im):
    h,w,_=im.shape; r=np.random.default_rng(6)
    for k in range(70):
        x=r.random()*w; H=h*(.35+.62*r.random()); l=(r.random()-.5)*.5
        for i in range(int(H)): put(im,(x+l*i*i/H)%w,h-1-i,G[min(6,int(i/H*4.5+r.random()*1.3))])
def spruce(im):
    h,w,_=im.shape; r=np.random.default_rng(8)
    for y in range(3,h): put(im,w//2,y,(30,24,24)); put(im,w//2+1,y,(18,15,18))
    y=2
    while y<h-6:
        L=(y/h)**.85*w*.48+1.5
        for s in(-1,1):
            ll=L*(.7+.4*r.random())
            for i in range(int(ll)):
                yy_=y+i*.42-((i/ll)**2)*3; n=2+int(r.random()*3)
                for j in range(n): put(im,w/2+s*i,yy_+j,G[int(np.clip(3.6-j*1.2+r.random()*1.2-(1-i/ll)*1.4,0,5))])
        y+=3+int(r.random()*2)
card('cali',56,40,bush); card('otlar',72,30,grass); card('ladin',72,150,spruce)
# --- isikli pencereler: 4 farkli ic mekan (4 x 32x40)
def windows():
    w,h=32,40; A=np.zeros((h,w*4,3)); r=np.random.default_rng(12); yy,xx=np.mgrid[0:h,0:w]
    for i in range(4):
        g=1-np.hypot((xx-w*(.35+.1*i))/w,(yy-10)/h)*1.15; P=ramp(np.clip(g,0,1),'2a0f0a 5c2411 9a4a18 d98a2e ffc65a ffe9a6',.7)
        if i in(0,2):
            for s in(0,1):
                f=np.abs(xx-(0 if s==0 else w-1)); m=f<(7+3*np.sin(yy/9)); P[m]=P[m]*np.where((f[m]%3)==0,.45,.72)[:,None]*[1,.75,.7]
        if i==1: m=((np.hypot(xx-16,yy-19)<5)|((np.abs(xx-16)<9-(np.maximum(0,28-yy))*.5)&(yy>23))); P[m]=[34,14,14]
        if i==2: m=(yy>30)&(np.abs(xx-20)<4); P[m]=[60,22,14]; m=(yy>20)&(yy<=30)&(((xx*3+yy*5)%7)<3)&(np.abs(xx-20)<7); P[m]=[40,48,20]
        if i==3: m=(yy%13==12)|((yy%13>6)&((xx*7+yy//13*5)%9<5)); P[m]=P[m]*.32
        P[(yy>h-3)]*=.4; A[:,i*w:(i+1)*w]=P
    Image.fromarray(np.clip(A,0,255).astype('uint8')).save(f'{OUT}/pencere.png')
windows()
# kontrol levhasi
names=['ahsap','ahsap_dik','boyali','guverte','tas','parke','kiremit','siva','sac','beton','ot','kabuk']; S=Image.new('RGB',(144*6,144*2+170),(70,90,110))
for i,n in enumerate(names): S.paste(Image.open(f'{OUT}/{n}.png'),((i%6)*144,(i//6)*144))
x=0
for n in('cali','otlar','ladin'): im=Image.open(f'{OUT}/{n}.png'); S.paste(im,(x+4,292),im); x+=im.width+8
S.paste(Image.open(f'{OUT}/pencere.png'),(x+10,300)); S.paste(Image.open(f'{OUT}/kilim.png'),(x+150,300)); S.paste(Image.open(f'{OUT}/parke_n.png'),(x+310,292)); S.resize((S.width*2,S.height*2),0).save(sys.argv[2])
