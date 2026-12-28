# cayir cicekleri ve uzun ot: python cicek.py <cikti klasoru>
import sys,numpy as np
from PIL import Image
OUT=sys.argv[1]; H=lambda c:[int(c[i:i+2],16) for i in(0,2,4)]+[255]
def yap(ad,renk,orta,tohum):
    r=np.random.default_rng(tohum); im=np.zeros((14,18,4),'uint8')
    for x in range(1,17):
        l=r.integers(3,8); [im.__setitem__((13-i,min(17,max(0,x+(i>4)*r.integers(-1,2)))),H(('24421f','35602b','4f8238','6d9f47')[min(3,i//2)])) for i in range(l)]
    for x in(3,8,13,5,11):
        y=int(r.integers(1,7)); [im.__setitem__((k,x),H('4f8238')) for k in range(y+1,13)]
        for dx,dy in((0,-1),(1,0),(-1,0),(0,1)): 
            if 0<=y+dy<14: im[y+dy,x+dx]=H(renk)
        im[y,x]=H(orta)
    Image.fromarray(im,'RGBA').save(f'{OUT}/{ad}.png')
yap('cicek1_k','f2ead6','e8b83a',1); yap('cicek2_k','e6b93c','b8741e',2); yap('cicek3_k','b48ad8','f0dcf4',3); yap('cicek4_k','d8584a','3a2028',4)
