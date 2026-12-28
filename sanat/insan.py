# Minik insanlar ve kuslar (piksel kart): horoncu, cay toplayan, balikci, gezen, atmaca, alev
import numpy as np, sys
from PIL import Image
O=sys.argv[1]
def rgb(c): return [int(c[i:i+2],16) for i in(0,2,4)]+[255]
class T:
    def __init__(s,w,h,n): s.w,s.h,s.im=w,h,np.zeros((h,w*n,4),'uint8'); s.k=0
    def p(s,x,y,c):
        if 0<=x<s.w and 0<=y<s.h: s.im[int(y),int(x)+s.k*s.w]=rgb(c)
    def r(s,x,y,w,h,c): [s.p(x+i,y+j,c) for i in range(w) for j in range(h)]
    def cizgi(s,a,b,c):
        n=max(abs(b[0]-a[0]),abs(b[1]-a[1]),1); [s.p(round(a[0]+(b[0]-a[0])*i/n),round(a[1]+(b[1]-a[1])*i/n),c) for i in range(n+1)]
    def yaz(s,n): Image.fromarray(s.im).save(f'{O}/{n}.png')
TEN,TEN2='d9a273','a8714c'
def horon(ad,kadin):
    t=T(15,21,4)
    for k in range(4):
        t.k=k; dy=k%2; b=3+dy; ust,golge=('a8322c','6f1d22') if kadin else ('2c2f3a','191b24')
        for g in(-1,1): t.cizgi((7+g*2,b+6),(7+g*5,b+4),ust); t.cizgi((7+g*5,b+4),(7+g*7,b),ust); t.p(7+g*7,b-1,TEN)
        t.r(5,b,5,5,TEN); t.r(5,b,5,2,'e8c04a' if kadin else '1c1d26'); t.r(5,b+2,1,2,'e8c04a' if kadin else TEN2); t.r(9,b+2,1,3,TEN2)
        t.r(5,b+5,5,5,ust); t.r(8,b+5,2,5,golge); t.p(7,b+6,'e6d6a8'); t.p(6,b+7,'c9a24a')
        if kadin:
            for y in range(6): t.r(4-(y>2),b+9+y,7+2*(y>2),1,('c23a30','e2cfa0','7a1f26')[y%3])
            t.r(5,b+15-dy,2,2+0,'2a1c1a'); t.r(8,b+15-dy,2,2,'2a1c1a')
        else:
            t.r(4,b+10,7,3,ust); t.r(5,b+10,5,1,'b8322a')
            l,r=(0,-2) if k==1 else ((-2,0) if k==3 else (0,0))
            t.r(5,b+13,2,5-dy+l,golge); t.r(8,b+13,2,5-dy+r,golge); t.r(4,b+17-dy+l,3,1,'0e0e12'); t.r(8,b+17-dy+r,3,1,'0e0e12')
    t.yaz(ad)
horon('horon_kadin',True); horon('horon_erkek',False)
t=T(16,17,2)  # cay toplayan: egik govde, sirtta sepet
for k in range(2):
    t.k=k; t.r(9,6+k,4,4,TEN); t.r(9,5+k,5,2,'e2b23c'); t.r(8,6+k,2,4,'e2b23c'); t.r(4,8,6,5,'8f2c33'); t.r(4,11,6,2,'6a1f28'); t.r(1,4,6,7,'9a7440'); t.r(1,6,6,1,'6f5230'); t.r(1,9,6,1,'6f5230'); t.r(1,3,6,2,'5f9a3c'); t.p(2,2,'7fb850'); t.p(5,2,'7fb850'); t.cizgi((9,10),(13,12+k),'8f2c33'); t.p(14,12+k,TEN); t.r(4,13,5,3,'2f3a55'); t.r(4,16,2,1,'1a1a20'); t.r(7,16,2,1,'1a1a20')
t.yaz('cayci_k')
t=T(24,20,2)  # oturan balikci + olta
for k in range(2):
    t.k=k; t.r(4,6,4,4,TEN); t.r(3,5,6,2,'e0b030'); t.r(4,4,4,1,'e0b030'); t.r(3,10,6,5,'d8a52c'); t.r(7,10,2,5,'a87a1c'); t.r(4,15,7,2,'3a4a5a'); t.r(9,17,2,3,'22282e'); t.cizgi((8,11),(11,11),'d8a52c'); t.p(12,11,TEN); t.cizgi((12,11),(21,3+k),'8a6a40'); t.cizgi((21,3+k),(22,19),'b8c4c8')
t.yaz('balikci_k')
def gezen(ad,U,U2,A,B,etek):
    t=T(11,18,4)
    for k in range(4):
        t.k=k; b=k%2; t.r(3,1+b,4,4,TEN); t.r(3,b,4,2,B); t.r(3,1+b,1,3,B); t.r(3,5+b,5,6,U); t.r(3,5+b,1,6,U2); s=(0,1,0,-1)[k]; t.cizgi((5,6+b),(5+s*2,10+b),U2)
        if etek: t.r(2,11+b,7,4-b,A)
        q=(1,0,-1,0)[k]*(1 if not etek else .5); q=int(q*2)/2; y0=11 if not etek else 15; t.cizgi((4,y0),(4+int(q*2),16),A if not etek else '2a2024'); t.cizgi((6,y0),(6-int(q*2),16),A if not etek else '2a2024'); t.r(4+int(q*2),17,2,1,'17151a'); t.r(6-int(q*2),17,2,1,'17151a')
    t.yaz(ad)
gezen('gezen1_k','4b6f8e','365270','3a3a44','2c2320',False); gezen('gezen2_k','8a4a5e','693448','5a3348','c8b07a',True)
A=['......................','bb..................bb','.bbbb............bbbb.','..bBBBbb..bb..bbBBBb..','....bBBBbbBBbbBBBb....','.......bBBBBBBb.......','.........bWWb.........','.........bbbb.........','........bb..bb........']
B=['bb..................bb','bbb................bbb','.bBBb............bBBb.','..bBBBb...bb...bBBBb..','....bBBBbbBBbbBBBb....','......bbBBBBBBbb......','.........bWWb.........','.........bbbb.........','........b.bb.b........']
t=T(22,9,2)
for k,R in enumerate((A,B)):
    t.k=k; [t.p(x,y,{'b':'4a3426','B':'7a5638','W':'d8c49a'}[c]) for y,l in enumerate(R) for x,c in enumerate(l) if c!='.']
t.yaz('atmaca_k')
t=T(11,14,4); r=np.random.default_rng(4)
for k in range(4):
    t.k=k
    for y in range(14):
        w=(1-((y-9)/9.5)**2 if y<9 else 1-((y-9)/7)**2)*4.6
        for x in range(11):
            q=abs(x-5-np.sin(y*.7+k*1.57)*(13-y)*.11)
            if q<w: t.p(x,y,'fff0b0' if q<w*.35 and y>5 else ('ffb840' if q<w*.7 else 'e8641e'))
t.yaz('alev_k')
# yagmurda gezenler: semsiyeli
def semsiyeli(ad,U,U2,A,B,etek,S1,S2):
    t=T(15,24,4)
    for k in range(4):
        t.k=k; b=k%2; o=6
        for y,(x0,w) in enumerate(((6,3),(4,7),(2,11),(1,13))): [t.p(x,y+b,S1 if (x-1)//3%2 else S2) for x in range(x0,x0+w)]
        t.cizgi((9,4+b),(9,12+b),'2a2a30'); t.r(4,1+o+b,4,4,TEN); t.r(4,o+b,4,2,B); t.r(4,1+o+b,1,3,B); t.r(4,5+o+b,5,6,U); t.r(4,5+o+b,1,6,U2); t.cizgi((7,7+o+b),(9,6+o+b),U2); t.p(9,6+o+b,TEN)
        if etek: t.r(3,11+o+b,7,4-b,A)
        q=(2,0,-2,0)[k] if not etek else (1,0,-1,0)[k]; y0=(11 if not etek else 15)+o
        t.cizgi((5,y0),(5+q,22),A if not etek else '2a2024'); t.cizgi((7,y0),(7-q,22),A if not etek else '2a2024'); t.r(5+q,23,2,1,'17151a'); t.r(7-q,23,2,1,'17151a')
    t.yaz(ad)
semsiyeli('gezen1_s','4b6f8e','365270','3a3a44','2c2320',False,'35506a','486a88'); semsiyeli('gezen2_s','8a4a5e','693448','5a3348','c8b07a',True,'9a3a34','b8544a')
