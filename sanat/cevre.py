# Cevre: ayrintili Karadeniz evleri ve kirsal esya (1 birim = 1 metre, on yuz = -y). blender -b --factory-startup --python cevre.py -- cikti.glb
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'sokak.py'),encoding='utf8').read().split('# KONAK')[0])
T=Matrix.Translation; RZ=lambda a: Matrix.Rotation(a,4,'Z')
def cati(m,x,y,z,sx,sy,h,ridge,mt='kiremit',st=6,sac=.3):
    """kirma cati: kalin basamakli kiremit siralari, mahya, alin tahtasi"""
    a,b,r=sx/2,sy/2,ridge/2; m.box(x,y,z-.14,sx-.1,sy-.1,.16,'cerceve'); A,B,C,D=[V((x+i*a,y+j*b,z)) for i,j in((-1,-1),(1,-1),(1,1),(-1,1))]; P,Q=V((x-r,y,z+h)),V((x+r,y,z+h)); c=V((x,y,z-2)); l=V((0,0,.13))
    for lo,hi in(((A,B),(P,Q)),((B,C),(Q,Q)),((C,D),(Q,P)),((D,A),(P,P))):
        for i in range(st):
            t0,t1=i/st,(i+1)/st; p0,p1=lo[0].lerp(hi[0],t0)+l,lo[1].lerp(hi[1],t0)+l; q0,q1=lo[0].lerp(hi[0],t1)+l*.35,lo[1].lerp(hi[1],t1)+l*.35
            m.poly([p0,p1,q1,q0] if (q1-q0).length>.02 else [p0,p1,q0],mt,c); m.poly([p0,p1,p1-l*1.1,p0-l*1.1],'cerceve',(x,y,p0.z))
    for e,f in((A,P),(D,P),(B,Q),(C,Q)): m.rod(e+l,f+l,.1,mt)
    if ridge>.05: m.rod(P+l,Q+l,.13,mt)
def besik(m,x,y,z,sx,sy,h,mt='kiremit',st=5):
    """besik cati, mahya x boyunca"""
    a,b=sx/2,sy/2; l=V((0,0,.12)); c=V((x,y,z-2))
    for g in(-1,1):
        for i in range(st):
            t0,t1=i/st,(i+1)/st; p=lambda s,t,k:V((x+s*a,y+g*b*(1-t),z+h*t))+l*k
            m.poly([p(-1,t0,1),p(1,t0,1),p(1,t1,.35),p(-1,t1,.35)],mt,c); m.poly([p(-1,t0,1),p(1,t0,1),p(1,t0,-.2),p(-1,t0,-.2)],'cerceve',(x,y,z+h*t0))
        for s in(-1,1): m.rod((x+s*a,y+g*b,z+.02),(x+s*a,y,z+h+.02),.1,'cerceve')
    m.rod((x-a,y,z+h+.1),(x+a,y,z+h+.1),.13,mt)
def ucgen(m,x,y,z,sy,h,mt):  # besik catinin alin duvari
    for g in(-1,1): m.poly([(x+g*y,-sy/2,z),(x+g*y,sy/2,z),(x+g*y,0,z+h)],mt,(x,0,z))
def yuz(m,w,d,yer,f):  # govdenin bir yuzunde calis: f(m) yerel x boyunca, disari = -y
    o=m.M; ry,off={'on':(0,d/2),'sag':(math.pi/2,w/2),'sol':(-math.pi/2,w/2),'arka':(math.pi,d/2)}[yer]; m.M=o@RZ(ry)@T((0,-off,0)); f(m); m.M=o
def dolma(m,w,z0,z1,nx,nz,bos=()):
    """goz dolma duvar: ahsap izgara arasinda tas dolgu"""
    cw,ch=w/nx,(z1-z0)/nz
    for i in range(nx+1): m.box(-w/2+i*cw,-.04,z0,.17,.14,z1-z0,'cerceve')
    for j in range(nz+1): m.box(0,-.04,z0+j*ch-.07,w+.1,.14,.14,'cerceve')
    for i in range(nx):
        for j in range(nz):
            if (i,j) not in bos: m.box(-w/2+(i+.5)*cw,-.01,z0+j*ch+.05,cw-.2,.06,ch-.1,'temel')
def pen(m,x,z,w=.85,h=1.05,lit=0,kp=True,c='porselen',k='kapi'):
    """pencere: sove, denizlik, kayit, iki kanat"""
    u=lit%4/4; m.poly([(x-w/2,-.07,z),(x+w/2,-.07,z),(x+w/2,-.07,z+h),(x-w/2,-.07,z+h)],'pencere' if lit>=0 else 'cam2',(x,1,z),[(u,0),(u+.25,0),(u+.25,1),(u,1)])
    for g in(-1,1):
        m.box(x+g*(w/2+.05),-.09,z-.05,.13,.14,h+.1,c)
        if kp: m.box(x+g*(w/2+.32),-.1,z,.36,.07,h,k)
    m.box(x,-.09,z+h,w+.25,.16,.13,c); m.box(x,-.13,z-.14,w+.35,.26,.12,c); m.box(x,-.09,z,.08,.06,h,c)
def kapi(m,x,z,w=.95,h=1.85,k='kapi'):
    m.box(x,-.06,z,w+.24,.14,h+.12,'cerceve'); m.box(x,-.12,z,w,.08,h,k); m.box(x,-.17,z+h*.55,w*.6,.03,h*.3,'sicak'); m.box(x,-.35,z-.16,w+.5,.6,.16,'temel')
def korkuluk(m,x0,y0,x1,y1,z,h=.8,mt='cerceve',ar=.42):
    a,b=V((x0,y0,0)),V((x1,y1,0)); n=max(1,round((b-a).length/ar))
    for i in range(n+1): p=a.lerp(b,i/n); m.box(p.x,p.y,z,.09,.09,h,mt)
    for zz in(z+h-.05,z+h*.45): m.rod((x0,y0,zz),(x1,y1,zz),.055,mt)
def baca(m,x,y,z,h=1.3,mt='temel'): m.box(x,y,z,.55,.55,h,mt); m.box(x,y,z+h,.75,.75,.12,mt); [m.box(x+i*.2,y+j*.2,z+h+.1,.12,.12,.22,mt) for i in(-1,1) for j in(-1,1)]; m.box(x,y,z+h+.3,.7,.7,.09,mt)
def merdiven(m,x,y,z,n,w,yon,mt='temel'):  # yon: x yonunde inis
    for i in range(n): m.box(x+yon*i*.32,y,z-(i+1)*.24-1.0,.34,w,1.24,mt)
def odun(m,x,y,z,w=1.6,h=.9):
    r=m.r
    for j in range(int(h/.24)):
        for i in range(int(w/.26)-(j%2)):
            px=x-w/2+.13+i*.26+(j%2)*.13; o=m.M; m.M=o@T((px,y,z+.12+j*.23))@Matrix.Rotation(math.pi/2,4,'X'); m.cyl(0,0,-.35,.125,.125,.7,6,'ahsap' if r.random()>.35 else 'kapi'); m.M=o
def temel(m,w,d,z=0,mt='tas'): m.box(0,0,-2.4,w,d,2.4+z,mt)
def saksi(m,x,y,z,r=None): m.box(x,y,z,.6,.24,.2,'kapi'); [m.box(x+i*.2,y,z+.18,.17,.2,.18+.05*(i%2),q) for i,q in((-1,'tente1'),(0,'yaprak'),(1,'cicek'))]

# 1 goz dolma Karadeniz evi: tas alt kat, cikmali ahsap ust kat, hayat balkonu
m=Model('kev1',2); temel(m,4.8,3.9,.1); m.box(0,0,0,4.7,3.8,2.1,'tas'); [m.box(x,-1.92,z,.5,.12,.34,'temel') for x,z in((-2.1,0),(-2.1,.8),(-2.1,1.5),(2.1,.4),(2.1,1.1))]
yuz(m,4.7,3.8,'on',lambda m:(kapi(m,-1.25,.05,1.1,1.6),pen(m,1.1,.75,.7,.7,2,False,'temel'))); yuz(m,4.7,3.8,'sag',lambda m:pen(m,.3,.75,.6,.65,-1,False,'temel'))
m.box(0,0,2.1,5.5,4.6,.2,'cerceve'); [m.box(-2.4+i*.8,-2.3,1.92,.16,.6,.2,'cerceve') for i in range(7)]; m.box(0,0,2.3,5.3,4.4,2.3,'ahsap')
def f(m): dolma(m,5.2,2.35,4.55,7,3,{(1,1),(3,1),(5,1),(1,2),(3,2),(5,2)}); [pen(m,x,3.15,.62,1.1,l,False) for x,l in((-1.49,0),(0,1),(1.49,2))]
yuz(m,5.3,4.4,'on',f)
def f(m): dolma(m,4.3,2.35,4.55,6,3,{(1,1),(4,1),(1,2),(4,2)}); [pen(m,x,3.15,.6,1.1,l,False) for x,l in((-1.08,3),(1.08,-1))]
yuz(m,5.3,4.4,'sag',f); yuz(m,5.3,4.4,'sol',f)
cati(m,0,0,4.75,7.0,6.1,1.9,2.2); baca(m,1.3,.9,5.3); baca(m,-1.6,.7,5.2,1.2); odun(m,3.4,-.2,0,1.5,1.1); m.box(3.4,-.2,1.25,1.9,1.1,.09,'ahsap',rx=.12); [m.box(2.75+i*.22,-2.55,4.1-.1*(i%2),.1,.1,.5,'tente1') for i in range(0,3)]; m.box(-1.25,-2.17,-.65,1.34,.55,.69,'tas')
# Yağmur sundurması, iki ahşap konsol.
m.box(-1.25,-2.26,1.99,1.72,.86,.11,'sac',rx=.21)
for x in (-1.91,-.59): m.rod((x,-1.93,1.53),(x,-2.53,1.88),.046,'ahsap')
m.done()
# 2 beyaz sivali ev: besik cati, sundurma, dis merdiven
m=Model('kev2',4); temel(m,4.0,3.5,.35); m.box(0,0,0,3.8,3.3,4.3,'duvar'); m.box(0,0,2.2,3.95,3.45,.2,'cerceve'); [m.box(i*1.92,j*1.67,.2,.2,.2,4.1,'cerceve') for i in(-1,1) for j in(-1,1)]
yuz(m,3.8,3.3,'on',lambda m:(kapi(m,.9,.35),pen(m,-.8,.95,.85,.95,1),pen(m,-.95,2.9,.75,1.0,0),pen(m,.95,2.9,.75,1.0,3),saksi(m,-.8,-.24,.62),saksi(m,.95,-.24,2.56)))
def f(m): pen(m,-.6,.95,.7,.9,-1); pen(m,.1,2.9,.75,1.0,2)
yuz(m,3.8,3.3,'sag',f); yuz(m,3.8,3.3,'sol',f); o=m.M; m.M=o@RZ(0); ucgen(m,0,1.88,4.3,3.3,1.55,'ahsap'); besik(m,0,0,4.3,4.9,4.6,1.95); baca(m,-1.0,.7,5.0,1.4)
m.box(-2.75,.2,-2.4,1.7,2.6,4.1,'ahsap'); m.box(-2.85,.2,1.85,2.1,3.0,.12,'sac_pas',ry=-.2); m.box(-2.75,-1.14,.05,.9,.08,1.4,'kapi'); m.box(.9,-2.15,2.05,1.9,1.1,.1,'sac_pas',rx=.2); [m.rod((x,-2.55,.0),(x,-2.55,2.0),.06,'cerceve') for x in(.1,1.7)]; m.box(.9,-2.02,-.65,1.37,.71,.98,'temel')
m.box(.9,-2.49,-.65,1.4,.42,.82,'tas')
m.done()
# Üç katlı apartman, balkon, yağmur oluğu ve kırma çatı
m=Model('kev3',6); temel(m,4.4,4.0,.1,'beton'); m.box(0,0,0,4.2,3.8,7.3,'govde')
for z in(2.4,4.8,7.2): m.box(0,0,z,4.4,4.0,.2,'temel')
def f(m):
    m.box(-.9,-.05,.1,1.9,.1,1.9,'cam2'); m.box(-.9,-.09,1.95,2.1,.16,.3,'tente1'); kapi(m,1.35,.1,.85,1.8,'demir')
    for z,l in((2.6,0),(5.0,2)):
        m.box(-.75,-.75,z-.12,2.4,1.4,.16,'beton'); korkuluk(m,-1.9,-1.4,.4,-1.4,z,.75,'porselen',.38); korkuluk(m,-1.9,-1.4,-1.9,-.1,z,.75,'porselen',.45); korkuluk(m,.4,-1.4,.4,-.1,z,.75,'porselen',.45); pen(m,-.75,z+.15,1.5,1.5,l,False); pen(m,1.4,z+.6,.8,1.0,l+1,False)
    [m.box(-1.7+i*.36,-1.5,5.25-(.05*(i%2)),.3,.04,.55,q) for i,q in enumerate(('tente1','porselen','sac_mavi','porselen','tente2'))]
yuz(m,4.2,3.8,'on',f)
def f(m): [pen(m,x,z,.8,1.0,l,False) for x,z,l in((-.9,3.2,1),(.9,3.2,-1),(-.9,5.6,3),(.9,5.6,0),(.9,.8,2))]
yuz(m,4.2,3.8,'sag',f); yuz(m,4.2,3.8,'sol',f)
cati(m,0,-.35,7.52,4.68,4.96,1.54,1.16,st=7)
baca(m,1.16,.7,7.92,1.38)
# Saçaktan zemine kadar inen yağmur iniş boruları.
for x in (-2.13,2.13):
    m.rod((x,-2.78,7.42),(x,-2.01,7.09),.054,'demir')
    m.rod((x,-2.01,7.09),(x,-2.01,.2),.054,'demir')
m.rod((-2.31,-2.79,7.43),(2.31,-2.79,7.43),.066,'demir')
m.box(1.35,-2.14,-.6,1.12,.51,.69,'tas')
m.done()
# 4 yayla evi: uzun, kutuk duvar, dik tahta cati, on veranda
m=Model('kev4',7); temel(m,5.6,3.4,.6); m.box(0,.1,.6,5.3,3.1,2.0,'ahsap')
for j in range(6): m.rod((-2.85,-1.5,.78+j*.34),(2.85,-1.5,.78+j*.34),.13,'ahsap'); m.rod((2.7,-1.7,.78+j*.34),(2.7,1.8,.78+j*.34),.13,'ahsap')
o=m.M; m.M=T((0,-.12,0)); yuz(m,5.3,3.0,'on',lambda m:(kapi(m,0,.62,1.0,1.7),pen(m,-1.6,1.15,.85,.9,0),pen(m,1.6,1.15,.85,.9,2))); m.M=o; yuz(m,5.75,3.1,'sag',lambda m:pen(m,-.1,1.15,.8,.9,1))
m.box(0,-2.25,.42,5.5,1.5,.18,'ahsap_dik'); [m.box(x,-2.85,-1,.18,.18,3.7,'cerceve') for x in(-2.6,-.9,.9,2.6)]; korkuluk(m,-2.6,-2.85,-.9,-2.85,.6); korkuluk(m,.9,-2.85,2.6,-2.85,.6); merdiven(m,0,-3.1,.6,1,1.5,0); m.box(0,-3.4,-1,1.5,.5,1.2,'temel')
m.M=T((0,.1,0)); ucgen(m,0,2.66,2.6,3.1,1.6,'ahsap'); m.M=T((0,-.4,0)); besik(m,0,0,2.55,6.5,5.6,2.1,'guverte',6); m.M=o; baca(m,1.5,.8,3.3,1.6); [m.box(-2.2+i*.5,-2.95,2.3,.12,.12,.45,'bal') for i in range(3)]; m.done()
# 5 bakkal: tenteli dukkan, ustunde ev
m=Model('dukkan',9); temel(m,4.6,3.8,.15); m.box(0,0,0,4.4,3.6,2.6,'duvar'); m.box(0,0,2.6,4.6,3.8,.18,'cerceve'); m.box(0,0,2.78,4.4,3.6,2.2,'ahsap')
def f(m):
    m.box(-.8,-.03,.35,2.3,.08,1.75,'sicak'); [m.box(-1.95+i*.77,-.08,.3,.1,.1,1.85,'cerceve') for i in range(4)]; m.box(-.8,-.08,1.35,2.3,.1,.08,'cerceve'); kapi(m,1.35,.15,1.0,1.9)
    [m.box(-1.95+i*.45,-.75,2.28,.45,1.5,.06,'tente1' if i%2 else 'tente2',rx=.35) for i in range(9)]; [m.box(-1.95+i*.45,-1.45,1.86,.42,.05,.2,'tente1' if i%2 else 'tente2') for i in range(9)]
    for i,q in enumerate(('kapi2','yaprak','tente1','bal')): m.box(-1.65+i*.62,-.75,0,.56,.6,.45,'kapi'); m.box(-1.65+i*.62,-.75,.42,.48,.5,.14,q)
    m.box(0,-.1,2.62,2.6,.12,.5,'tabela'); [m.box(-.9+i*.3,-.18,2.75,.16,.03,.24,'porselen') for i in range(7)]; [pen(m,x,3.55,.8,1.0,l) for x,l in((-1.3,3),(1.3,1))]
yuz(m,4.4,3.6,'on',f); yuz(m,4.4,3.6,'sag',lambda m:(pen(m,0,3.55,.8,1.0,0),pen(m,-.4,.9,.8,.9,-1,False))); yuz(m,4.4,3.6,'sol',lambda m:pen(m,0,3.55,.8,1.0,2)); cati(m,0,0,5.0,5.7,4.9,1.5,1.8); baca(m,1.1,.8,5.3,1.2); m.done()
# 6 ahir/samanlik
m=Model('ahir',3); temel(m,4.2,3.2,.9); m.box(0,0,.9,4.0,3.0,1.9,'ahsap_dik'); yuz(m,4,3,'on',lambda m:(m.box(-.6,-.05,.1,1.7,.1,2.2,'cam2'),m.box(-1.75,-.12,.1,.9,.1,2.1,'kapi'),m.box(.55,-.12,.1,.9,.1,2.1,'kapi'),[m.box(x,-.19,1.1,.9,.05,.14,'cerceve',ry=.9) for x in(-1.75,.55)],m.cyl(-.6,-.1,.1,.6,.35,.6,7,'saman'))); ucgen(m,0,1.98,2.8,3.0,1.3,'ahsap'); besik(m,0,0,2.8,4.9,4.3,1.6,'sac_pas',4); m.cyl(2.75,-.6,-1,.65,.55,1.9,9,'saman'); m.cyl(2.75,-.6,.9,.55,.05,.7,9,'saman'); m.done()
# 7 kucuk esya
m=Model('tarla',5); m.box(0,0,-1.6,4.0,3.0,1.66,'toprak')
for j in range(5):
    m.box(0,-1.15+j*.57,.04,3.7,.3,.1,'toprak')
    for i in range(8):
        if m.r.random()>.1: k=.15+m.r.random()*.07; x=-1.65+i*.47; m.cyl(x,-1.15+j*.57,.1,k*.7,k*1.35,.16,6,('lahana','lahana','yaprak','lahana','misir')[j]); m.cyl(x,-1.15+j*.57,.24,k*.9,.03,.16 if j!=4 else .6,6,('yaprak','lahana','bal','yaprak','lahana')[j] if j!=2 else 'yaprak')
korkuluk(m,-2.1,-1.6,2.1,-1.6,-.1,.75,'ahsap',.6); korkuluk(m,2.1,-1.6,2.1,1.6,-.1,.75,'ahsap',.6); korkuluk(m,-2.1,-1.6,-2.1,1.6,-.1,.75,'ahsap',.6); korkuluk(m,-2.1,1.6,2.1,1.6,-.1,.75,'ahsap',.6)
m.rod((.9,.3,0),(.9,.3,1.7),.05,'cerceve'); m.rod((.35,.3,1.25),(1.45,.3,1.25),.05,'cerceve'); m.box(.9,.3,.8,.5,.2,.6,'tente1'); m.cyl(.9,.3,1.5,.16,.16,.26,7,'saman'); m.cyl(.9,.3,1.72,.34,.05,.25,7,'saman'); m.done()
m=Model('camasir',2); [m.rod((x,0,0),(x,0,1.7),.06,'cerceve') for x in(-1.6,1.6)]; m.rod((-1.6,0,1.62),(1.6,0,1.62),.03,'halat'); [m.box(-1.25+i*.5,0,1.6-h,.42,.04,h,q) for i,(h,q) in enumerate(((.8,'porselen'),(.6,'tente1'),(.85,'porselen'),(.55,'sac_mavi'),(.7,'tente2'),(.5,'bal')))]; m.done()
m=Model('odunluk',4); odun(m,0,0,0,2.2,1.2); [m.box(x,.2,0,.1,.1,1.7,'cerceve') for x in(-1.2,1.2)]; m.box(0,0,1.55,2.8,1.4,.1,'sac_pas',rx=.16); m.done()
m=Model('kumes',4); m.box(0,0,.35,1.5,1.1,.8,'ahsap'); [m.box(x,y,-.5,.1,.1,.9,'cerceve') for x in(-.65,.65) for y in(-.45,.45)]; m.box(-.3,-.56,.45,.4,.05,.5,'cam2'); besik(m,0,0,1.15,1.9,1.5,.5,'sac_pas',2); m.box(-.3,-.95,.12,.4,.9,.06,'ahsap',rx=.45); [(m.cyl(x,y,.06,.1,.14,.2,6,q),m.box(x+.12,y,.24,.1,.08,.14,q),m.box(x+.13,y,.36,.08,.04,.07,'kirmizi')) for x,y,q in((.6,-1.2,'porselen'),(1.1,-.7,'kapi2'),(-1.0,-1.0,'porselen'))]; m.done()
m=Model('cesme',4); m.box(0,0,-1,1.7,.5,2.7,'tas'); m.box(0,0,1.7,2.0,.75,.16,'temel'); m.box(0,-.28,.35,1.0,.08,1.0,'temel'); m.box(0,-.4,.95,.1,.25,.1,'altin'); m.box(0,-.65,-1,1.5,.9,1.4,'temel'); m.box(0,-.65,.36,1.2,.6,.06,'cam2'); m.done()
m=Model('tasduvar',8)
for i in range(9):
    for j in range(2+(i%3>0)): m.box(-1.6+i*.4+m.tilt(.1),m.tilt(.12),-.5+j*.38 if j else -.9,.44,.4+m.tilt(.1),.4 if j else .9,('temel','tas','temel')[m.r.randrange(3)],rz=m.tilt(.3),rx=m.tilt(.12))
m.done()
m=Model('citir',8); [m.box(-1.5+i*.6,0,-.6,.13,.13,1.4+m.tilt(.2),'ahsap',ry=m.tilt(.12)) for i in range(6)]; [m.rod((-1.6,-.08,z+m.tilt(.1)),(1.6,-.08,z+m.tilt(.1)),.06,'ahsap') for z in(.28,.62)]; m.done()
m=Model('alimyeri',3); temel(m,3.6,2.6,.15,'beton'); [m.box(x,y,.1,.14,.14,2.2,'cerceve') for x in(-1.6,1.6) for y in(-1.1,1.1)]; besik(m,0,0,2.3,4.2,3.4,.8,'sac_yesil',3); m.box(0,1.05,.15,3.2,.1,1.6,'ahsap'); [m.cyl(-1.1+i*.62,.3+m.tilt(.5),.15,.34,.26,.75,7,('tente2','yaprak','tente2','lahana')[i]) for i in range(4)]; m.box(1.0,-.7,.15,.7,.5,.9,'demir'); m.box(0,-1.62,2.25,2.0,.08,.42,'tabela'); m.done()
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_yup=True,export_apply=True); print('OK',[(o.name,len(o.data.polygons)) for o in bpy.data.objects])
