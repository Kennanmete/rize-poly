# Tahtaya ozel parcalar: cay bardagi, havalimani, kale, festival, cadir
import os,sys,math
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'sokak.py'),encoding='utf8').read().split('# KONAK')[0])
def lathe(m,pr,mt,n=20):
    for (r0,z0),(r1,z1) in zip(pr,pr[1:]):
        for i in range(n):
            a,b=2*math.pi*i/n,2*math.pi*(i+1)/n; P=lambda r,z,t:(r*math.cos(t),r*math.sin(t),z); q=[P(r0,z0,a),P(r0,z0,b),P(r1,z1,b),P(r1,z1,a)]; 
            if r0<.001: q=q[1:]
            if r1<.001: q=q[:3]
            m.poly(q,mt,(0,0,(z0+z1)/2))
m=Model('bardak'); lathe(m,[(0,0),(3.1,0),(3.4,.25),(3.0,.3),(0,.32)],'porselen',28); lathe(m,[(1.3,.34),(1.62,.7),(1.7,1.5),(1.45,2.5),(1.2,3.3),(1.3,4.1),(1.62,4.9)],'cay',24); lathe(m,[(0,4.9),(1.62,4.9)],'cay',24); lathe(m,[(1.62,4.9),(1.78,5.6),(1.86,5.6),(1.72,4.9)],'bardakcam',24); m.box(2.35,.3,.34,.9,.9,.7,'porselen',rz=.5); m.box(-2.3,-.9,.34,.8,.8,.65,'porselen',rz=.2); m.rod((2.2,-1.6,.42),(-.6,-2.6,.5),.09,'bakir'); m.done()
m=Model('kule'); m.box(0,0,0,3.4,3.4,2.2,'siva'); m.box(0,0,2.2,3.7,3.7,.25,'ahsap_dik'); m.cyl(0,0,2.4,1.0,.85,5.2,10,'siva'); m.cyl(0,0,7.6,1.1,1.75,.7,10,'demir'); m.cyl(0,0,8.3,1.6,1.8,1.3,10,'pencere'); [m.rod((1.6*math.cos(a*math.pi/5),1.6*math.sin(a*math.pi/5),8.3),(1.8*math.cos(a*math.pi/5),1.8*math.sin(a*math.pi/5),9.6),.06,'demir') for a in range(10)]; m.cyl(0,0,9.6,1.95,1.7,.35,10,'sac'); m.rod((0,0,9.9),(0,0,12),.05,'demir'); m.cyl(0,0,12,.14,.14,.25,6,'kirmizi'); m.win(-.9,-1.72,1.2,.8,.9,lit=0,shut=False); m.win(.9,-1.72,1.2,.8,.9,lit=3,shut=False); m.win(1.72,0,1.2,.8,.9,'x+',lit=2,shut=False); m.done()
m=Model('ucak'); sec=[(-5.2,.12,1.7),(-4.2,.5,1.5),(-2.4,.85,1.35),(1.5,.9,1.3),(3.2,.78,1.25),(4.1,.4,1.15),(4.5,.05,1.1)]
for (x0,r0,z0),(x1,r1,z1) in zip(sec,sec[1:]):
    for i in range(12):
        a,b=math.pi*i/6,math.pi*(i+1)/6; m.poly([(x0,r0*math.cos(a),z0+r0*math.sin(a)),(x0,r0*math.cos(b),z0+r0*math.sin(b)),(x1,r1*math.cos(b),z1+r1*math.sin(b)),(x1,r1*math.cos(a),z1+r1*math.sin(a))],'porselen' if 0<=i<6 else 'boyali',((x0+x1)/2,0,(z0+z1)/2))
for g in(-1,1):
    c=(0,g*3,1); 
    for z in(1.0,1.16): m.poly([(1.3,g*.7,z),(-.5,g*.7,z),(-1.7,g*5.4,z+.35),(-.8,g*5.4,z+.35)],'sac',(0,g*3,1.08+.17))
    m.cyl(.6,g*2.1,.55,.34,.34,.02,10,'demir'); m.box(.4,g*2.1,.5,1.5,.6,.55,'demir'); m.poly([(-3.9,g*.3,1.75),(-4.8,g*.3,1.75),(-5.3,g*2,1.95),(-4.8,g*2,1.95)],'sac',(0,0,-5)); [m.box(-2.2+i*.75,g*.84,1.6,.34,.08,.3,'pencere') for i in range(7)]
m.poly([(-3.4,.05,2.1),(-4.9,.05,2.0),(-5.6,.05,3.9),(-4.9,.05,3.9)],'kirmizi',(0,-9,0)); m.poly([(-3.4,-.05,2.1),(-4.9,-.05,2.0),(-5.6,-.05,3.9),(-4.9,-.05,3.9)],'kirmizi',(0,9,0)); [m.rod((x,y,0),(x,y,.7),.09,'demir') for x,y in((3,0),(-.6,.8),(-.6,-.8))]; m.done()
m=Model('kale',4); m.cyl(0,0,-.5,4.6,3.7,1.5,11,'tas'); m.cyl(-.8,.6,1,1.35,1.2,5,12,'tas'); m.cyl(-.8,.6,6,1.45,1.45,.35,12,'tas')
for i in range(9): a=i*2*math.pi/9; m.box(-.8+1.25*math.cos(a),.6+1.25*math.sin(a),6.35,.42,.42,.5,'tas',rz=a)
for x,y,sx,sy,h in((1.1,-1.9,3.8,.5,2.2),(2.8,-.1,.5,3.6,2.5),(-2.4,-1.1,.5,2.0,2.0)):
    m.box(x,y,1,sx,sy,h,'tas'); n=int(max(sx,sy)/.75); [m.box(x+((i-(n-1)/2)*.75 if sx>sy else 0),y+((i-(n-1)/2)*.75 if sy>sx else 0),1+h,.4,.4,.4,'tas') for i in range(n)]
m.win(-.8,-.66,4.5,.5,.9,lit=0,shut=False); m.win(.48,.6,4.0,.5,.9,'x+',lit=0,shut=False); m.box(1.1,-2.2,1,.9,.1,1.4,'ahsap_dik'); m.done()
m=Model('cadir'); 
for g in(-1,1): m.poly([(-1.6,g*1.5,0),(1.6,g*1.5,0),(1.6,0,2.1),(-1.6,0,2.1)],'kilim',(0,0,.3))
m.poly([(-1.55,-1.45,0),(-1.55,1.45,0),(-1.55,0,2.05)],'ahsap_dik',(0,0,.5)); m.poly([(1.55,-1.45,0),(1.55,1.45,0),(1.55,0,2.05)],'pencere',(0,0,.5),[(.3,0),(.45,0),(.38,1)]); [m.rod((x,0,0),(x,0,2.4),.05,'ahsap_dik') for x in(-1.6,1.6)]; m.done()
m=Model('ev1',7); m.box(0,0,0,4.2,3.6,.6,'tas'); m.box(0,0,.6,4.0,3.4,2.3,'ahsap'); beams=[m.box(x,y,.6,.2,.2,2.3,'ahsap_dik') for x in(-2,2) for y in(-1.7,1.7)]; m.win(-1.0,-1.72,1.85,.95,1.1,lit=0); m.box(.9,-1.75,.6,1.0,.12,1.9,'boyali'); m.win(2.02,.2,1.85,.95,1.1,'x+',lit=1); m.roof(0,0,2.9,5.4,4.8,1.5,1.6); m.box(1.0,.7,3.5,.6,.6,1.3,'tas'); m.done()
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_yup=True,export_apply=True); print('OK',[(o.name,len(o.data.polygons)) for o in bpy.data.objects])
