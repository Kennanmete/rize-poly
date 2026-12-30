# Gercek olculu, ayrintili Rize sokagi parcalari (1 birim = 1 metre). blender -b --factory-startup --python sokak.py -- cikti.glb
import bpy, sys, math, random
from mathutils import Vector as V, Matrix
out=sys.argv[sys.argv.index("--")+1]; bpy.ops.wm.read_factory_settings(use_empty=True); MT={}
def mat(n):
    if n not in MT: MT[n]=bpy.data.materials.new(n)
    return MT[n]
class Model:
    def __init__(s,name,seed=1): s.name=name; s.v=[]; s.f=[]; s.r=random.Random(seed); s.M=Matrix()
    def poly(s,pts,m,c,uv=None):
        pts=[V(p) for p in pts]; c=V(c); n=(pts[1]-pts[0]).cross(pts[2]-pts[0]); mid=sum(pts,V())/len(pts)
        if n.dot(mid-c)<0: pts.reverse(); uv=uv[::-1] if uv else None
        i=len(s.v); s.v+=[s.M@p for p in pts]; s.f.append((list(range(i,i+len(pts))),m,uv))
    def box(s,x,y,z,sx,sy,sz,m,rx=0,ry=0,rz=0,top=None):  # x,y merkez; z taban
        a,b,h=sx/2,sy/2,sz/2; T=Matrix.Translation((x,y,z+h))@Matrix.Rotation(rz,4,'Z')@Matrix.Rotation(ry,4,'Y')@Matrix.Rotation(rx,4,'X'); P=[T@V((i*a,j*b,k*h)) for k in(-1,1) for i,j in((-1,-1),(1,-1),(1,1),(-1,1))]; c=T@V((0,0,0))
        for q,t in(((0,1,2,3),0),((4,5,6,7),1),((0,1,5,4),0),((1,2,6,5),0),((2,3,7,6),0),((3,0,4,7),0)): s.poly([P[i] for i in q],top if t and top else m,c)
    def cyl(s,x,y,z,r0,r1,h,n,m,cap=True):
        rg=lambda r,zz:[(x+r*math.cos(2*math.pi*i/n),y+r*math.sin(2*math.pi*i/n),zz) for i in range(n)]; lo,hi,c=rg(r0,z),rg(r1,z+h),(x,y,z+h*.5)
        if cap: s.poly(lo,m,c); s.poly(hi,m,c)
        for i in range(n): j=(i+1)%n; s.poly([lo[i],lo[j],hi[j],hi[i]],m,c)
    def rod(s,a,b,r,m): a,b=V(a),V(b); d=b-a; q=d.to_track_quat('Z','Y').to_matrix().to_4x4(); o=s.M; s.M=o@Matrix.Translation(a)@q; s.cyl(0,0,0,r,r,d.length,6,m); s.M=o
    def tilt(s,a): return (s.r.random()-.5)*a
    def roof(s,x,y,z,sx,sy,h,ridge,m='kiremit'):
        a,b,r=sx/2,sy/2,ridge/2; s.box(x,y,z,sx,sy,.1,'ahsap_dik'); s.box(x,y,z-.06,sx+.06,sy+.06,.14,'ahsap_dik'); z+=.1; c=(x,y,z-1); st=5
        def lerp(p,q,t): return V(p).lerp(V(q),t)
        A,B,C,D=(x-a,y-b,z),(x+a,y-b,z),(x+a,y+b,z),(x-a,y+b,z); P,Q=(x-r,y,z+h),(x+r,y,z+h)
        for lo,hi in(((A,B),(P,Q)),((C,D),(Q,P)),((B,C),(Q,Q)),((D,A),(P,P))):
            for i in range(st):  # basamakli kiremit siralari
                t0,t1=i/st,(i+1)/st; l=V((0,0,.05)); p0,p1=lerp(lo[0],hi[0],t0)+l,lerp(lo[1],hi[1],t0)+l; q0,q1=lerp(lo[0],hi[0],t1),lerp(lo[1],hi[1],t1); s.poly([p0,p1,q1,q0] if (q1-q0).length>.01 else [p0,p1,q0],m,c); s.poly([p0,p1,p1-l*1.2,p0-l*1.2],'ahsap_dik',c-V((0,0,3)) if isinstance(c,V) else (x,y,z+h*.4))
        for e0,e1 in((A,P),(D,P),(B,Q),(C,Q),(P,Q)): s.rod(V(e0)+V((0,0,.06)),V(e1)+V((0,0,.06)),.075,'kiremit')
        n=int(sx/.45)
        for i in range(n+1): s.box(x-a+i*sx/n,y-b+.28,z-.24,.09,.62,.1,'ahsap_dik')
        for i in range(int(sy/.45)+1): s.box(x+a-.28,y-b+i*sy/int(sy/.45),z-.24,.62,.09,.1,'ahsap_dik')
    def win(s,x,y,z,w,h,d='y-',lit=0,shut=True,box=False):  # d: y- (on), x+ , x-
        o=s.M; s.M=o@Matrix.Translation((x,y,z))@Matrix.Rotation({'y-':0,'x+':math.pi/2,'x-':-math.pi/2,'y+':math.pi}[d],4,'Z')
        a,b=w/2,h/2; f='ahsap_dik'; u=lit%4/4; yy=-.012; s.poly([(-a,yy,-b),(a,yy,-b),(a,yy,b),(-a,yy,b)],'pencere' if lit>=0 else 'cam',(0,1,0),[(u,0),(u+.25,0),(u+.25,1),(u,1)])
        for sx in(-1,1): s.box(sx*(a+.05),-.05,-b-.1,.1,.16,h+.2,f)
        s.box(0,-.05,b,w+.3,.18,.12,f); s.box(0,-.1,-b-.1,w+.36,.3,.08,f); s.box(0,-.02,-b,.05,.06,h,f); s.box(0,-.02,.12*h,w,.06,.045,f)
        if shut:
            for sx in(-1,1):
                an=s.r.choice((.12,.3,.9))*sx; sw=w*.5; s.box(sx*(a+.1+sw/2*math.cos(an)),-.1-abs(math.sin(an))*sw/2,-b,sw,.05,h,'boyali',rz=-an)
        if box:
            s.box(0,-.28,-b-.22,w+.1,.26,.2,'ahsap')
        s.M=o
    def done(s):
        me=bpy.data.meshes.new(s.name); me.from_pydata([tuple(p) for p in s.v],[],[f[0] for f in s.f]); ns=sorted({f[1] for f in s.f}); [me.materials.append(mat(n)) for n in ns]; uv=me.uv_layers.new(name="UVMap")
        for p,(_,m,u) in zip(me.polygons,s.f):
            p.material_index=ns.index(m); n=p.normal; t=V((1,0,0)) if abs(n.z)>.95 else V((0,0,1)).cross(n).normalized(); b=n.cross(t)
            for k,li in enumerate(p.loop_indices): co=me.vertices[me.loops[li].vertex_index].co; uv.data[li].uv=u[k] if u else (co.dot(t)/4+.13*(ns.index(m)),co.dot(b)/4)
        bpy.context.collection.objects.link(bpy.data.objects.new(s.name,me))
def beams(m,w,d,z,h,k=.14):
    for x in(-w/2,w/2):
        for y in(-d/2,d/2): m.box(x,y,z,k,k,h,'ahsap_dik')
    for zz in(z,z+h-k): m.box(0,-d/2-.02,zz,w+.1,k,k,'ahsap_dik'); m.box(w/2+.02,0,zz,k,d+.1,k,'ahsap_dik'); m.box(-w/2-.02,0,zz,k,d+.1,k,'ahsap_dik')
# KONAK
m=Model('konak',3); m.box(0,0,0,5.2,4.4,2.7,'tas'); m.box(0,-.25,2.7,6,5.1,.18,'ahsap_dik'); m.box(0,-.25,2.88,5.8,4.9,2.6,'ahsap'); m.M=Matrix.Translation((0,-.25,0)); beams(m,5.8,4.9,2.88,2.6); m.M=Matrix()
for i in range(9): m.box(-2.7+i*.675,-2.5,2.42,.14,.75,.16,'ahsap_dik',rx=0); 
for i in(-2.4,0,2.4): m.rod((i,-2.2,1.7),(i,-2.68,2.6),.07,'ahsap_dik')
for i,x in enumerate((-1.95,-.65,.65,1.95)): m.win(x,-2.72,4.25,.78,1.25,lit=(0,1,-1,2)[i],shut=i!=2,box=i in(0,3))
for y in(-1.4,.6): m.win(2.92,y,4.25,.78,1.25,'x+',lit=0); m.win(-2.92,y,4.25,.78,1.25,'x-',lit=2)
m.box(-1.2,-2.24,0,1.25,.16,2.15,'ahsap_dik'); m.box(-1.2,-2.32,0,1.0,.08,2.0,'boyali'); m.box(-.85,-2.38,.95,.06,.06,.14,'demir'); m.box(-1.2,-2.55,0,1.5,.6,.16,'tas'); m.win(1.15,-2.22,1.5,1.0,.95,lit=3,shut=False)
m.roof(0,-.25,5.5,7.3,6.4,1.75,2.4); m.box(1.5,.9,6.1,.7,.7,1.6,'tas'); m.box(1.5,.9,7.7,.9,.9,.12,'tas'); m.rod((2.75,-2.62,.1),(2.75,-2.72,5.4),.05,'sac'); m.done()
# CAY EVI
m=Model('cayevi',5); m.box(0,0,0,6.4,4.4,.5,'tas'); m.box(0,0,.5,6.2,4.2,2.6,'boyali'); beams(m,6.2,4.2,.5,2.6)
for i,x in enumerate((-2.2,-.75)): m.win(x,-2.14,1.95,1.2,1.5,lit=(3,1)[i],shut=False)
m.win(2.3,-2.14,1.95,1.2,1.5,lit=2,shut=False); m.box(.85,-2.12,.3,1.15,.14,2.4,'ahsap_dik'); m.win(.85,-2.2,1.75,.72,1.5,lit=0,shut=False); m.box(.85,-2.19,.42,.95,.06,.5,'ahsap'); m.box(.85,-2.45,0,1.6,.8,.3,'tas')
for x in(-3.1,-1.05,1.05,3.1): m.rod((x,-3.7,0),(x,-3.7,2.75),.055,'ahsap_dik')
m.box(0,-2.95,2.95,6.7,1.95,.05,'sac',rx=.17); m.box(0,-3.7,2.68,6.5,.09,.12,'ahsap_dik')
m.box(0,.1,3.1,6.2,4.0,2.2,'ahsap'); m.M=Matrix.Translation((0,.1,0)); beams(m,6.2,4.0,3.1,2.2); m.M=Matrix()
for i,x in enumerate((-2.2,2.2)): m.win(x,-1.92,4.3,.8,1.15,lit=(1,-1)[i])
m.box(0,-2.05,3.75,2.9,.12,1.25,'demir'); 
for x in(-1.3,1.3): m.rod((x,-1.95,5.0),(x,-2.1,3.7),.04,'demir')
m.roof(0,.1,5.35,7.3,5.4,1.4,3.6); m.cyl(-2.3,.6,6.1,.13,.13,1.3,8,'demir'); m.cyl(-2.3,.6,7.4,.22,.08,.18,8,'demir'); m.done()
# DAR EV (sivali)
m=Model('darev',8); m.box(0,0,0,3.9,4,.7,'tas'); m.box(0,0,.7,3.8,3.9,5.6,'siva'); m.box(0,-1.98,3.35,3.95,.1,.14,'ahsap_dik')
for i,(x,z) in enumerate(((-.95,4.75),(.95,4.75),(.95,2.0))): m.win(x,-1.97,z,.8,1.3,lit=(-1,0,3)[i],box=i==1)
for z in(2.0,4.75): m.win(1.93,-.2,z,.8,1.2,'x+',lit=1); m.win(-1.93,-.2,z,.8,1.2,'x-',lit=-1)
m.box(-.9,-1.98,.3,1.05,.12,2.15,'ahsap_dik'); m.box(-.9,-2.05,.3,.85,.06,2.0,'ahsap'); m.box(-.9,-2.3,0,1.3,.7,.3,'tas'); m.box(0,0,6.3,4.6,4.8,.12,'ahsap_dik'); m.box(0,-1.18,6.75,4.7,2.75,.06,'sac',rx=.42); m.box(0,1.18,6.75,4.7,2.75,.06,'sac',rx=-.42); m.box(1.1,1,6.6,.55,.55,1.6,'tas'); m.rod((-1.8,-2.02,.2),(-1.8,-2.02,6.3),.05,'sac'); m.rod((-.4,-2.0,3.1),(-.4,-2.0,5.9),.025,'demir'); m.done()
# SERENDER
m=Model('serender',4)
for x in(-1.35,1.35):
    for y in(-1.15,1.15): m.box(x,y,0,.26,.26,2.5,'ahsap_dik'); m.box(x,y,0,.5,.5,.25,'tas'); m.cyl(x,y,2.4,.5,.5,.1,14,'ahsap')
m.box(0,0,2.5,3.9,3.5,.2,'ahsap_dik'); m.box(0,.2,2.7,2.9,2.4,1.9,'ahsap'); m.M=Matrix.Translation((0,.2,0)); beams(m,2.9,2.4,2.7,1.9,.12); m.M=Matrix(); m.win(-.6,-1.02,3.75,.55,.7,lit=2,shut=False); m.box(.6,-1.03,2.72,.8,.08,1.6,'ahsap_dik')
for i in range(12): m.box(-1.85+i*.336,-1.65,2.7,.05,.05,.85,'ahsap_dik')
m.box(0,-1.65,3.5,3.9,.09,.08,'ahsap_dik'); 
for x in(-1.85,1.85): m.box(x,-1.65,2.7,.12,.12,1.9,'ahsap_dik')
m.roof(0,0,4.6,4.8,4.4,1.3,1.4); 
for sx in(-.28,.28): m.rod((1.0+sx,-2.9,0),(1.0+sx,-1.75,2.6),.045,'ahsap')
for i in range(8): t=(i+.5)/8; m.box(1.0,-2.9+1.15*t,2.6*t,.6,.12,.05,'ahsap')
m.done()
# FABRIKA + baca
m=Model('fabrika',6); m.box(0,0,0,16,6,1.2,'tas'); m.box(0,0,1.2,15.8,5.8,5.2,'sac')
for i in range(4):
    x=-5.9+i*3.95; a=1.97; c=(x,0,6.7); A,B,C,D=(x-a,-2.95,6.4),(x+a,-2.95,6.4),(x+a,2.95,6.4),(x-a,2.95,6.4); P,Q=(x-a,-2.95,8.3),(x-a,2.95,8.3); m.poly([A,B,P],'sac',c); m.poly([D,C,Q],'sac',c); m.poly([B,C,Q,P],'sac',c); m.poly([A,D,Q,P],'pencere',c,[(.26,0),(.49,0),(.49,1),(.26,1)])
for i in range(8): m.win(-6.8+i*1.95,-2.93,4.2,1.2,1.7,lit=(3,-1,3,0,-1,3,-1,1)[i],shut=False)
m.cyl(5.6,1.2,0,1.0,.62,17,14,'tugla'); [m.cyl(5.6,1.2,z,1.02-z*.0225,1.02-z*.0225,.18,14,'demir') for z in(5,9,13,16.8)]
m.cyl(-9.4,-.5,1.4,1.25,1.25,3.6,14,'sac'); m.cyl(-9.4,-.5,5,1.25,.1,.7,14,'sac'); [m.box(-9.4+a,-.5+b,0,.16,.16,1.5,'demir') for a in(-.8,.8) for b in(-.8,.8)]; m.rod((-9.4,-.5,5.6),(-9.4,-.5,7.2),.14,'sac'); m.rod((-9.4,-.5,7.2),(-6.5,-.5,7.2),.14,'sac'); m.done()
# KUCUK ESYALAR
m=Model('fici'); [m.cyl(0,0,z,a,b,.3,12,'ahsap_dik',c) for z,a,b,c in((0,.27,.33,True),(.3,.33,.33,False),(.6,.33,.27,True))]; [m.cyl(0,0,z,r,r,.05,12,'demir',False) for z,r in((.12,.315),(.42,.345),(.74,.315))]; m.done()
m=Model('sandik'); m.box(0,0,.03,.7,.55,.44,'ahsap'); [m.box(x,y,0,.07,.07,.5,'ahsap_dik') for x in(-.34,.34) for y in(-.27,.27)]; [m.box(0,-.28,z,.72,.03,.07,'ahsap_dik') for z in(.02,.42)]; m.done()
m=Model('masa'); m.cyl(0,0,.68,.42,.42,.05,14,'ahsap'); m.cyl(0,0,0,.05,.05,.68,6,'demir'); m.cyl(0,0,0,.24,.2,.04,10,'demir'); [(m.cyl(x,y,.735,.055,.055,.012,8,'porselen'),m.cyl(x,y,.745,.022,.03,.085,7,'cay')) for x,y in((-.18,-.12),(.16,-.18),(.05,.17))]; m.done()
m=Model('tabure'); m.box(0,0,.4,.36,.36,.05,'ahsap'); [m.box(x*.14,y*.14,0,.04,.04,.42,'ahsap_dik',rx=y*.1,ry=-x*.1) for x in(-1,1) for y in(-1,1)]; m.done()
m=Model('semaver'); m.cyl(0,0,0,.12,.1,.06,10,'bakir'); m.cyl(0,0,.06,.09,.17,.12,12,'bakir'); m.cyl(0,0,.18,.17,.17,.18,12,'bakir'); m.cyl(0,0,.36,.17,.1,.07,12,'bakir'); m.cyl(0,0,.43,.05,.05,.1,8,'bakir'); m.cyl(0,0,.53,.085,.095,.13,10,'porselen'); m.rod((0,-.16,.2),(0,-.26,.18),.015,'bakir'); m.done()
m=Model('direk'); m.cyl(0,0,0,.13,.09,8.2,8,'kabuk'); [m.box(0,-.04,z,w,.1,.12,'ahsap_dik') for z,w in((7.5,1.9),(6.9,1.4))]; [m.cyl(x,-.04,z,.04,.05,.13,6,'porselen') for x,z in((-.85,7.62),(-.4,7.62),(.4,7.62),(.85,7.62),(-.6,7.02),(.6,7.02))]; m.cyl(.28,0,5.6,.2,.2,.75,10,'sac'); m.done()
m=Model('lamba'); m.box(0,0,0,.34,.34,.3,'beton'); m.cyl(0,0,.3,.06,.045,3.3,8,'demir'); m.cyl(0,0,.3,.1,.07,.35,8,'demir'); m.rod((0,0,3.5),(0,-.75,3.75),.03,'demir'); m.rod((0,0,3.1),(0,-.5,3.66),.018,'demir'); m.cyl(0,-.78,3.52,.24,.08,.2,10,'demir'); m.cyl(0,-.78,3.42,.075,.09,.12,8,'ampul'); m.done()
m=Model('korkuluk'); [m.box(x,0,0,.12,.12,1.0,'demir') for x in(-1,1)]; [m.rod((-1,0,z),(1,0,z),.025,'demir') for z in(.45,.9)]; m.done()
m=Model('baba'); m.cyl(0,0,0,.19,.15,.32,10,'demir'); m.cyl(0,0,.32,.22,.22,.1,10,'demir'); m.done()
m=Model('tabela'); m.box(0,0,0,.09,.09,2.1,'ahsap_dik'); m.box(.0,-.07,1.5,1.35,.05,.42,'ahsap'); m.done()
m=Model('kazik'); m.cyl(0,0,-2,.16,.13,3.6,8,'kabuk'); m.cyl(0,0,1.1,.165,.165,.22,8,'halat'); m.done()
# TAKA (6.5 m)
m=Model('taka',9); sec=[(-3.2,.95,1.15),(-2.2,1.2,.85),(-.6,1.3,.72),(1.0,1.15,.85),(2.4,.7,1.3),(3.4,.06,1.95)]
for i in range(5):
    (x0,w0,h0),(x1,w1,h1)=sec[i],sec[i+1]; c=((x0+x1)/2,0,.6)
    for g in(-1,1):
        prev=None
        for (k0,z0),(k1,z1) in(((.35,-.5),(.72,-.1)),((.72,-.1),(.93,.45)),): m.poly([(x0,g*w0*k0,z0*1),(x1,g*w1*k0,z0+(.25 if i==4 else 0)),(x1,g*w1*k1,h1*z1 if z1>0 else z1+.2*(i==4)),(x0,g*w0*k1,h0*z1 if z1>0 else z1)],'boyali',c)
        m.poly([(x0,g*w0*.93,h0*.45),(x1,g*w1*.93,h1*.45),(x1,g*w1,h1),(x0,g*w0,h0)],'ahsap',c); m.rod((x0,g*w0,h0),(x1,g*w1,h1),.05,'ahsap_dik')
    m.poly([(x0,-w0*.93,h0*.55),(x1,-w1*.93,h1*.55),(x1,w1*.93,h1*.55),(x0,w0*.93,h0*.55)],'guverte',(c[0],0,-2))
x,w,h=sec[0]; m.poly([(x,-w*.35,-.5),(x,w*.35,-.5),(x,w,h),(x,-w,h)],'boyali',(0,0,.5)); m.box(-1.8,0,.5,1.7,1.5,1.65,'ahsap'); m.box(-1.8,0,2.15,2.1,1.85,.1,'ahsap_dik'); m.win(-1.8,-.76,1.65,.9,.5,lit=0,shut=False); m.win(-.94,0,1.65,.8,.5,'x+',lit=2,shut=False)
m.cyl(.5,0,.4,.075,.045,4.6,8,'kabuk'); m.rod((.5,0,4.7),(3.3,0,1.95),.012,'halat'); m.rod((.5,0,4.7),(-2.8,0,2.2),.012,'halat'); m.rod((.5,0,1.5),(2.2,0,2.9),.04,'kabuk'); m.cyl(.5,0,3.9,.09,.09,.2,8,'ampul')
for i in range(7): a=-1.2+i*.5; m.cyl(a if a<2 else 2,-1.28,.35,.16,.16,.12,8,'halat')
m.done()
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_yup=True,export_apply=True); print('OK',[(o.name,len(o.data.polygons)) for o in bpy.data.objects])
