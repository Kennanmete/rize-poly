# Tahtanin ikinci tur parcalari: kopru, selale, degirmen, fener, yayla evi, otel, kovan, apartman, tezgah, teleferik
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'sokak.py'),encoding='utf8').read().split('# KONAK')[0])
cs,sn,PI=math.cos,math.sin,math.pi
# --- KEMER KOPRU (x boyunca) ---
m=Model('kopru',2); top=lambda x:3.5-.115*x*x; bot=lambda x:math.sqrt(max(0,2.55**2-x*x)) if abs(x)<2.55 else -.6
xs=sorted(set([-5.2+i*.52 for i in range(21)]+[-2.55,2.55]))
for a,b in zip(xs,xs[1:]):
    for g in(-1,1): m.poly([(a,g*.95,bot(a+1e-4)),(b,g*.95,bot(b-1e-4)),(b,g*.95,top(b)),(a,g*.95,top(a))],'tas',((a+b)/2,0,1)); 
    m.poly([(a,-.95,top(a)),(b,-.95,top(b)),(b,.95,top(b)),(a,.95,top(a))],'parke',((a+b)/2,0,-9))
    if abs(a+b)/2<2.55: m.poly([(a,-.95,bot(a+1e-4)),(b,-.95,bot(b-1e-4)),(b,.95,bot(b-1e-4)),(a,.95,bot(a+1e-4))],'tas',((a+b)/2,0,99))
    an=math.atan2(top(b)-top(a),b-a)
    for g in(-1,1): m.box((a+b)/2,g*.98,(top(a)+top(b))/2-.03,(b-a)*1.06,.24,.42,'tas',ry=-an)
for i in range(15):
    t=PI*(i+.5)/15; r=2.74
    for g in(-1,1): m.box(r*cs(t),g*.96,r*sn(t)-.2,.4,.2,.46,'beton',ry=-(t-PI/2)+m.tilt(.06))
m.done()
# --- SELALE KAYALIGI ---
m=Model('kayalik',11)
for x,y,r,h in((-2.2,.6,1.5,5.6),(2.1,.8,1.6,6.2),(0,1.9,1.9,5.2),(-3.4,-.4,1.2,3.4),(3.5,-.2,1.25,3.9),(-1.9,-1.1,.95,2.3),(2.2,-1.0,1.0,2.7),(-.9,1.2,1.1,4.6),(1.0,1.3,1.1,4.7),(-2.9,-1.7,.7,1.1),(3.2,-1.6,.75,1.3)):
    z=0
    for k in range(3):
        hh=h*(.42,.34,.24)[k]; q=r*(1-.16*k); m.M=Matrix.Translation((x+m.tilt(.3),y+m.tilt(.3),0))@Matrix.Rotation(m.r.random()*6,4,'Z'); m.cyl(0,0,z,q,q*.86,hh,6,'tas'); z+=hh; m.M=Matrix()
    m.M=Matrix.Translation((x,y,z-.05)); m.cyl(0,0,0,r*.66,r*.5,.18,7,'ot'); m.M=Matrix()
m.done()
# --- SU DEGIRMENI ---
m=Model('degirmen',5); m.box(0,0,0,4,3.6,1.9,'tas'); m.box(0,0,1.9,4.2,3.8,.16,'ahsap_dik'); m.box(0,0,2.06,4,3.6,1.7,'ahsap'); m.M=Matrix(); beams(m,4,3.6,2.06,1.7); m.win(-.9,-1.82,2.95,.8,.9,lit=0); m.box(.9,-1.84,.1,1,.12,1.7,'boyali'); m.win(2.02,.1,2.95,.8,.9,'x+',lit=2); m.roof(0,0,3.76,5.4,5.0,1.7,1.8); m.rod((-2,0,1.5),(-3.1,0,1.5),.12,'ahsap_dik'); m.box(-2.6,1.9,2.9,1.1,4.6,.12,'guverte'); m.box(-3.1,1.9,3.0,.1,4.6,.3,'ahsap_dik'); m.box(-2.1,1.9,3.0,.1,4.6,.3,'ahsap_dik'); [m.rod((-2.6,y,0),(-2.6,y,2.9),.09,'ahsap_dik') for y in(1.4,3.6)]; m.done()
m=Model('carksu'); R0=1.65
for g in(-.32,.32):
    for i in range(14):
        a,b=2*PI*i/14,2*PI*(i+1)/14; m.rod((g,R0*cs(a),R0*sn(a)),(g,R0*cs(b),R0*sn(b)),.075,'ahsap_dik')
    for i in range(7): a=2*PI*i/7; m.rod((g,0,0),(g,R0*cs(a),R0*sn(a)),.05,'ahsap_dik')
for i in range(14):
    a=2*PI*i/14; c,s_=cs(a),sn(a); m.poly([(-.36,1.35*c,1.35*s_),(.36,1.35*c,1.35*s_),(.36,1.85*c,1.85*s_),(-.36,1.85*c,1.85*s_)],'guverte',(0,1.6*c-s_,1.6*s_+c)); m.poly([(-.36,1.35*c,1.35*s_),(.36,1.35*c,1.35*s_),(.36,1.85*c,1.85*s_),(-.36,1.85*c,1.85*s_)],'guverte',(0,1.6*c+s_,1.6*s_-c))
m.cyl(0,0,-.16,.16,.16,.32,8,'demir'); m.done()
# --- DENIZ FENERI ---
m=Model('fener',3)
for x,y,r,h in((0,0,2.6,1.0),(1.8,.8,1.3,.7),(-1.7,-.9,1.2,.6),(.6,-2.0,1.0,.5)): m.cyl(x,y,-.4,r,r*.82,h+.4,8,'tas')
r=1.25; z=1.0
for i in range(5): m.cyl(0,0,z,r,r-.12,1.35,14,'siva' if i%2==0 else 'kirmizi'); r-=.12; z+=1.35
m.cyl(0,0,z,1.15,1.2,.2,14,'demir'); [m.rod((1.1*cs(a*PI/6),1.1*sn(a*PI/6),z+.2),(1.1*cs(a*PI/6),1.1*sn(a*PI/6),z+.75),.035,'demir') for a in range(12)]; [m.rod((1.1*cs(a*PI/6),1.1*sn(a*PI/6),z+.75),(1.1*cs((a+1)*PI/6),1.1*sn((a+1)*PI/6),z+.75),.035,'demir') for a in range(12)]
m.cyl(0,0,z+.2,.55,.55,.95,8,'fenerisik'); m.cyl(0,0,z+1.15,.85,.12,.7,10,'kirmizi'); m.rod((0,0,z+1.8),(0,0,z+2.5),.03,'demir'); m.box(0,-1.22,1.0,.7,.2,1.35,'ahsap_dik'); m.win(0,-1.02,3.6,.4,.7,lit=0,shut=False); m.done()
# --- YAYLA EVI ---
m=Model('yayla',6); m.box(0,0,0,5,4,1.2,'tas'); m.box(0,0,1.2,5.1,4.1,.14,'ahsap_dik'); m.box(0,0,1.34,4.9,3.9,1.7,'ahsap'); beams(m,4.9,3.9,1.34,1.7); m.win(-1.5,-1.97,2.25,.85,.85,lit=0); m.win(1.6,-1.97,2.25,.85,.85,lit=1); m.box(0,-2.0,.5,1.05,.14,2.0,'boyali'); m.box(0,-2.5,0,1.5,1,.25,'tas'); m.box(0,-2.3,.25,1.3,.6,.25,'tas'); m.win(2.47,0,2.25,.85,.85,'x+',lit=2); m.roof(0,0,3.04,6.4,5.6,1.6,2.6,'cati'); m.box(1.3,.6,3.7,.6,.6,1.5,'tas')
for i in range(14): m.rod((2.75,-1.6+(i%5)*.24,.12+(i//5)*.22),(3.45,-1.6+(i%5)*.24,.12+(i//5)*.22),.1,'kabuk')
m.done()
# --- AYDER OTELI ---
m=Model('otel',8); m.box(0,0,0,6,4.6,2.2,'tas'); 
for f in(0,1): 
    z=2.2+f*2.4; m.box(0,0,z,6.0-f*.2,4.6-f*.2,2.4,'ahsap'); beams(m,6.0-f*.2,4.6-f*.2,z,2.4); m.box(0,-2.75,z,6.6,1.1,.14,'guverte'); m.box(3.3,0,z,.9,5.6,.14,'guverte')
    for i in range(12): m.box(-3.2+i*.585,-3.22,z+.14,.07,.07,.8,'ahsap_dik')
    m.box(0,-3.22,z+.94,6.6,.1,.1,'ahsap_dik'); m.box(3.7,0,z+.94,.1,5.6,.1,'ahsap_dik'); [m.box(3.7,-2.6+i*.58,z+.14,.07,.07,.8,'ahsap_dik') for i in range(10)]
    for i,x in enumerate((-2,-.65,.7,2.05)): m.win(x,-2.32+f*.1,z+1.3,.8,1.3,lit=(0,2,1,0)[(i+f)%4],shut=False)
    for y in(-1.1,.9): m.win(3.02-f*.1,y,z+1.3,.8,1.3,'x+',lit=0,shut=False)
m.box(0,-2.34,0,1.4,.14,1.9,'boyali'); m.win(-1.9,-2.32,1.25,1.0,1.0,lit=3,shut=False); m.win(1.9,-2.32,1.25,1.0,1.0,lit=0,shut=False); m.roof(0,-.2,7.0,8.4,7.2,2.6,2.6,'cati'); m.box(-1.6,.8,7.8,.8,.8,2.2,'tas'); m.done()
# --- KOVANLAR (Anzer) ---
m=Model('kovan',4)
for j in range(2):
    for i in range(4):
        x=-2.3+i*1.45; y=-.9+j*1.7; c=('boyali','altin','kirmizi','porselen')[(i+j)%4]; m.box(x,y,0,.9,.8,.25,'ahsap_dik'); m.box(x,y,.25,.82,.74,.7,c); m.box(x,y,.95,.8,.72,.5,c if (i+j)%3 else 'ahsap'); m.box(x,y,1.45,1.0,.92,.12,'sac'); m.box(x,y-.4,.32,.5,.06,.08,'demir')
for x in(-1.9,1.9): m.rod((x,2.3,0),(x,2.3,3.0),.1,'ahsap_dik')
m.box(0,2.3,3.0,5,1.5,.14,'guverte'); [m.rod((-1.8+i*1.2,1.6,3.5),(-1.8+i*1.2,3.0,3.5),.34,'kabuk') for i in range(4)]
m.cyl(3.6,-1.2,0,.62,.62,1.3,12,'bal'); m.cyl(3.6,-1.2,1.3,.5,.5,.12,12,'bal'); m.cyl(3.6,-1.2,1.42,.62,.62,.28,12,'altin'); m.done()
# --- APARTMAN (Rize Merkez) ---
m=Model('apartman',9); m.box(0,0,0,6,5,3,'beton'); m.box(0,-2.6,2.7,6.2,1.0,.16,'kirmizi',rx=.25); m.box(3.05,0,2.7,.9,5.0,.14,'sac_mavi',ry=.2)
m.box(-1.5,-2.52,.4,2.2,.1,2.0,'pencere'); m.win(-1.5,-2.52,1.4,2.3,1.9,lit=0,shut=False); m.win(1.5,-2.52,1.4,2.3,1.9,lit=3,shut=False); m.win(3.02,-.6,1.4,2.3,1.9,'x+',lit=1,shut=False)
for f in range(4):
    z=3+f*2.7; m.box(0,0,z,5.8,4.8,2.7,'siva'); m.box(0,0,z,6.0,5.0,.2,'beton')
    for i,x in enumerate((-1.9,0,1.9)):
        m.win(x,-2.42,z+1.5,.95,1.25,lit=(0,-1,2,1,0,3,-1)[(i*2+f*3)%7],shut=False)
        if (i+f)%2==0: m.box(x,-2.85,z+.35,1.6,.9,.14,'beton'); m.box(x,-3.27,z+.49,1.6,.06,.6,'demir'); m.box(x-.78,-2.85,z+.49,.06,.9,.6,'demir'); m.box(x+.78,-2.85,z+.49,.06,.9,.6,'demir')
    for i,y in enumerate((-1.3,1.2)):
        m.win(2.92,y,z+1.5,.95,1.25,'x+',lit=(2,0,-1,0,1)[(i+f*2)%5],shut=False)
        if (i+f)%2: m.box(3.12,y,z+.6,.4,.7,.5,'sac')
z=13.8; m.box(0,0,z,6.2,5.2,.2,'beton'); [m.box(x,y,z+.2,sx,sy,.55,'siva') for x,y,sx,sy in((0,-2.5,6.2,.2),(3,0,.2,5.2),(-3,0,.2,5.2),(0,2.5,6.2,.2))]; m.cyl(-1.4,.7,z+.7,.75,.75,1.3,10,'sac'); [m.rod((-1.4+a,.7+b,z),(-1.4+a,.7+b,z+.8),.05,'demir') for a in(-.5,.5) for b in(-.5,.5)]; m.box(1.5,1,z+.2,1.7,1.6,1.7,'siva'); m.rod((2.3,-1.4,z),(2.3,-1.4,z+3.6),.045,'demir'); [m.rod((1.7,-1.4,z+2.2+i*.5),(2.9,-1.4,z+2.2+i*.5),.03,'demir') for i in range(3)]; m.cyl(2.3,-1.4,z+3.6,.13,.13,.24,6,'kirmizi'); m.done()
# --- PAZAR TEZGAHI ---
m=Model('tezgah',3); [m.rod((x,y,0),(x,y,2.5+(.5 if y>0 else 0)),.06,'ahsap_dik') for x in(-2,2) for y in(-1.2,1.0)]
for i in range(8):
    a=-2.2+i*.55; b=a+.55; c='kirmizi' if i%2==0 else 'porselen'; m.poly([(a,-1.7,2.3),(b,-1.7,2.3),(b,1.2,3.05),(a,1.2,3.05)],c,(0,0,-9)); m.poly([(a,-1.7,2.3),(b,-1.7,2.3),(b,-1.72,1.98),(a,-1.72,1.98)],c,(0,9,2))
m.box(0,-.6,0,4,1.3,1.0,'ahsap')
for i,c in enumerate(('altin','bal','yaprak','balik','kirmizi','yaprak')):
    x=-1.65+i*.66; m.box(x,-.7,1.0,.6,.9,.14,'ahsap_dik',rx=.2); [m.box(x-.17+(k%3)*.17,-.95+(k//3)*.26,1.16+(k//3)*.05,.15,.2,.13,c,rz=m.tilt(1)) for k in range(9)]
m.box(2.7,-.4,0,.8,.7,.6,'ahsap'); m.box(2.7,-.4,.6,.7,.6,.45,'ahsap'); m.done()
# --- TELEFERIK ---
m=Model('tdirek'); P=[(-.7,-.7),(.7,-.7),(.7,.7),(-.7,.7)]
for i,(x,y) in enumerate(P):
    m.rod((x,y,0),(x*.35,y*.35,7),.09,'demir'); u,v=P[(i+1)%4]
    for k in range(5): a,b=k/5,(k+1)/5; s0,s1=1-.65*a,1-.65*b; m.rod((x*s0,y*s0,7*a),(u*s1,v*s1,7*b),.045,'demir')
m.box(0,0,7,.6,2.6,.25,'demir'); [m.cyl(0,y,7.25,.3,.3,.1,8,'kirmizi') for y in(-1.1,1.1)]; m.box(0,0,-.1,2,2,.35,'beton'); m.done()
m=Model('kabin'); m.box(0,0,-2.6,1.9,1.3,.55,'kirmizi'); m.box(0,0,-2.05,1.8,1.2,.75,'pencere'); m.box(0,0,-1.3,1.95,1.35,.14,'porselen'); [m.box(x,y,-2.05,.1,.1,.75,'kirmizi') for x in(-.88,0,.88) for y in(-.58,.58)]; m.rod((0,0,-1.2),(0,0,0),.05,'demir'); m.box(0,0,-.08,.7,.12,.16,'demir'); m.done()
# --- KUCUKLER ---
m=Model('cit'); [m.rod((x,0,0),(x,0,1.0),.07,'ahsap_dik') for x in(-1,0,1)]; [m.box(0,-.05,z,2.2,.06,.13,'ahsap',ry=.02) for z in(.35,.7)]; m.done()
m=Model('saman'); m.cyl(0,0,0,.95,1.05,.7,10,'saman'); m.cyl(0,0,.7,1.05,.12,1.5,10,'saman'); m.rod((0,0,2),(0,0,2.7),.05,'ahsap_dik'); m.done()
m=Model('iskele'); m.box(0,0,1.0,2.4,9,.18,'guverte'); [m.rod((x,-4.2+i*2.1,-1.2),(x,-4.2+i*2.1,1.7),.13,'kabuk') for i in range(5) for x in(-1.25,1.25)]; m.box(.6,-3,1.18,.9,.7,.6,'ahsap'); m.cyl(-.6,-1.4,1.18,.35,.35,.8,9,'kabuk'); m.done()
m=Model('levhasat'); m.rod((0,0,0),(0,0,1.7),.07,'ahsap_dik'); m.box(0,-.06,1.0,2.1,.1,.95,'ahsap'); m.done()
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_yup=True,export_apply=True); print('OK',[(o.name,len(o.data.polygons)) for o in bpy.data.objects])
