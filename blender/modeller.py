# Rize yapilarini uretir ve tek GLB olarak disa aktarir.
# blender -b --factory-startup --python modeller.py -- cikti.glb
import bpy, sys, math
from mathutils import Vector as V
out = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
MATS = {}
def mat(n):
    if n not in MATS: MATS[n] = bpy.data.materials.new(n)
    return MATS[n]

class Model:
    def __init__(s, name): s.name, s.v, s.f = name, [], []
    def poly(s, pts, m, c):
        pts = [V(p) for p in pts]; c = V(c)
        n = (pts[1]-pts[0]).cross(pts[2]-pts[0])
        mid = sum(pts, V((0,0,0)))/len(pts)
        if n.dot(mid-c) < 0: pts.reverse()
        i = len(s.v); s.v += pts; s.f.append((list(range(i, i+len(pts))), m))
    def box(s, x, y, z, sx, sy, sz, m, taper=1.0):
        a, b = sx/2, sy/2
        lo = [(x-a,y-b,z),(x+a,y-b,z),(x+a,y+b,z),(x-a,y+b,z)]
        a *= taper; b *= taper
        hi = [(x-a,y-b,z+sz),(x+a,y-b,z+sz),(x+a,y+b,z+sz),(x-a,y+b,z+sz)]
        c = (x,y,z+sz/2)
        s.poly(lo,m,c); s.poly(hi,m,c)
        for i in range(4):
            j=(i+1)%4; s.poly([lo[i],lo[j],hi[j],hi[i]],m,c)
    def cyl(s, x, y, z, r0, r1, h, n, m):
        ring=lambda r,zz:[(x+r*math.cos(2*math.pi*i/n),y+r*math.sin(2*math.pi*i/n),zz) for i in range(n)]
        lo,hi,c=ring(r0,z),ring(max(r1,.001),z+h),(x,y,z+h*.4)
        s.poly(lo,m,c)
        if r1>.01: s.poly(hi,m,c)
        for i in range(n):
            j=(i+1)%n
            s.poly([lo[i],lo[j],hi[j],hi[i]] if r1>.01 else [lo[i],lo[j],(x,y,z+h)],m,c)
    def hip(s, x, y, z, sx, sy, h, ridge, m, eave="wood_dark"):
        s.box(x,y,z,sx,sy,.07,eave); z+=.07
        a,b,r=sx/2,sy/2,ridge/2
        A,B,C,D=(x-a,y-b,z),(x+a,y-b,z),(x+a,y+b,z),(x-a,y+b,z)
        P,Q=(x-r,y,z+h),(x+r,y,z+h); c=(x,y,z)
        s.poly([A,B,Q,P],m,c); s.poly([C,D,P,Q],m,c)
        s.poly([B,C,Q],m,c); s.poly([D,A,P],m,c)
        s.box(x,y,z+h-.03,ridge+.1,.09,.07,eave)
    def win(s, x, y, z, w, h, d, m):
        # d: '-y','+y','+x','-x' bakis yonu
        t=.05; sg=1 if d[0]=='+' else -1
        for (ww,hh,tt,mm) in ((w+.1,h+.1,t,"wood_dark"),(w,h,t+.03,m)):
            if d[1]=='y': s.box(x,y+sg*tt/2,z-hh/2,ww,tt,hh,mm)
            else: s.box(x+sg*tt/2,y,z-hh/2,tt,ww,hh,mm)
        if d[1]=='y':
            s.box(x,y+sg*.05,z-h/2,.03,.1,h,"wood_dark"); s.box(x,y+sg*.05,z-.015,w,.1,.03,"wood_dark")
        else:
            s.box(x+sg*.05,y,z-h/2,.1,.03,h,"wood_dark"); s.box(x+sg*.05,y,z-.015,.1,w,.03,"wood_dark")
    def done(s):
        me=bpy.data.meshes.new(s.name)
        me.from_pydata([tuple(p) for p in s.v],[],[f for f,_ in s.f])
        names=sorted({m for _,m in s.f})
        for n in names: me.materials.append(mat(n))
        uv=me.uv_layers.new(name="UVMap")
        for p,(_,m) in zip(me.polygons,s.f):
            p.material_index=names.index(m); n=p.normal
            t=V((1,0,0)) if abs(n.z)>.95 else V((0,0,1)).cross(n).normalized()
            b=n.cross(t)
            for li in p.loop_indices:
                co=me.vertices[me.loops[li].vertex_index].co
                uv.data[li].uv=(co.dot(t),co.dot(b))
        ob=bpy.data.objects.new(s.name,me); bpy.context.collection.objects.link(ob)

# --- Konak: tas zemin, tasan ahsap ust kat, genis sacak
m=Model("konak")
m.box(0,0,0,1.4,1.2,.62,"stone"); m.box(0,0,.62,1.62,1.4,.08,"wood_dark"); m.box(0,0,.7,1.56,1.34,.86,"wood")
for x in (-.78,.78):
    for y in (-.67,.67): m.box(x,y,.7,.09,.09,.86,"wood_dark")
for i,x in enumerate((-.5,0,.5)):
    m.win(x,-.67,1.17,.26,.42,'-y',"win_on" if i!=1 else "win_off"); m.win(x,.67,1.17,.26,.42,'+y',"win_off")
for i,y in enumerate((-.32,.32)):
    m.win(.78,y,1.17,.26,.42,'+x',"win_on" if i==0 else "win_off"); m.win(-.78,y,1.17,.26,.42,'-x',"win_on")
m.box(-.3,-.62,0,.32,.08,.5,"door"); m.win(.35,-.6,.36,.22,.2,'-y',"win_on")
m.hip(0,0,1.56,2.15,1.92,.62,.75,"roof"); m.box(.42,.25,1.75,.2,.2,.62,"stone"); m.box(.42,.25,2.37,.27,.27,.05,"wood_dark")
m.done()
# --- Ahsap ev: tek kat, balkonlu
m=Model("ahsap_ev")
m.box(0,0,0,1.25,1.05,.28,"stone"); m.box(0,.08,.28,1.2,.86,.75,"wood")
m.box(0,-.48,.28,1.25,.3,.05,"wood_dark")
for x in (-.58,-.2,.2,.58): m.box(x,-.6,.28,.05,.05,.75,"wood_dark")
m.box(0,-.6,.52,1.2,.04,.05,"wood_dark")
m.box(-.3,-.36,.33,.26,.05,.52,"door"); m.win(.25,-.35,.68,.32,.3,'-y',"win_on"); m.win(.6,.1,.68,.3,.3,'+x',"win_on"); m.win(-.6,.1,.68,.3,.3,'-x',"win_off")
m.hip(0,-.04,1.03,1.7,1.5,.46,.6,"roof2"); m.done()
# --- Serender: direkler ustunde ambar
m=Model("serender")
for x in (-.42,.42):
    for y in (-.36,.36):
        m.box(x,y,0,.1,.1,.85,"wood_dark"); m.cyl(x,y,.8,.17,.17,.05,8,"wood")
m.box(0,0,.88,1.2,1.05,.07,"wood_dark"); m.box(0,0,.95,.92,.78,.62,"wood"); m.win(0,-.39,1.28,.2,.22,'-y',"win_on")
for x in (-.56,0,.56): m.box(x,-.49,.95,.04,.04,.6,"wood_dark")
m.box(0,-.49,1.17,1.14,.03,.04,"wood_dark"); m.hip(0,0,1.57,1.5,1.32,.45,.45,"roof2")
for i in range(6): m.box(.25,-.62-.05*(5-i),.12+.14*i,.3,.05,.04,"wood")
m.done()
# --- Cay fabrikasi
m=Model("fabrika")
m.box(0,0,0,4.2,2.0,.3,"stone"); m.box(0,0,.3,4.1,1.9,1.35,"plaster")
for i in range(3):
    x=-1.37+i*1.37; a=.685; c=(x,0,1.8)
    A,B=(x-a,-.98,1.65),(x+a,-.98,1.65); C,D=(x+a,.98,1.65),(x-a,.98,1.65); P,Q=(x-a,-.98,2.3),(x-a,.98,2.3)
    m.poly([A,B,P],"plaster",c); m.poly([C,D,Q],"plaster",c); m.poly([B,C,Q,P],"metal",c); m.poly([A,D,Q,P],"win_on",c)
for i in range(6): m.win(-1.7+i*.68,-.95,1.08,.42,.5,'-y',"win_on" if i in(0,1,3,4) else "win_off")
for y in(-.45,.45): m.win(2.05,y,1.08,.5,.5,'+x',"win_on")
m.box(.1,-.97,0,.8,.1,.75,"door")
m.box(-1.55,.75,0,.6,.6,.5,"stone"); m.cyl(-1.55,.75,.5,.25,.16,3.6,10,"brick"); m.cyl(-1.55,.75,4.05,.21,.21,.12,10,"wood_dark"); m.done()
# --- Taka
m=Model("taka")
sec=[(-1.5,.42,.62),(-.9,.55,.46),(0,.6,.42),(.8,.48,.52),(1.35,.22,.76),(1.65,.02,1.0)]
for i in range(len(sec)-1):
    (x0,w0,h0),(x1,w1,h1)=sec[i],sec[i+1]; c=((x0+x1)/2,0,.45)
    for sg in(-1,1):
        m.poly([(x0,sg*w0*.45,-.15),(x1,sg*w1*.45,-.1),(x1,sg*w1*.85,h1*.62),(x0,sg*w0*.85,h0*.62)],"hull",c)
        m.poly([(x0,sg*w0*.85,h0*.62),(x1,sg*w1*.85,h1*.62),(x1,sg*w1,h1),(x0,sg*w0,h0)],"trim",c)
    m.poly([(x0,-w0*.9,h0*.7),(x1,-w1*.9,h1*.7),(x1,w1*.9,h1*.7),(x0,w0*.9,h0*.7)],"wood",(c[0],0,-1))
x,w,h=sec[0]; m.poly([(x,-w*.45,-.15),(x,w*.45,-.15),(x,w,h),(x,-w,h)],"hull",(0,0,.3))
m.box(-.75,0,.32,.75,.62,.62,"plaster"); m.box(-.75,0,.94,.9,.76,.06,"trim")
m.win(-.75,-.31,.7,.4,.2,'-y',"win_on"); m.win(-.375,0,.7,.36,.2,'+x',"win_on")
m.cyl(.25,0,.3,.04,.03,1.7,6,"wood_dark"); m.box(.25,0,1.65,.05,.7,.04,"wood_dark"); m.box(.25,0,1.95,.1,.1,.12,"win_on"); m.done()
# --- Kale
m=Model("kale")
m.cyl(0,0,-.6,2.3,1.6,.9,9,"rock"); m.cyl(-.35,.2,.3,.62,.55,2.3,10,"stone"); m.cyl(-.35,.2,2.6,.66,.66,.14,10,"stone")
for i in range(8): a=i*math.pi/4; m.box(-.35+.56*math.cos(a),.2+.56*math.sin(a),2.74,.18,.18,.2,"stone")
for (x,y,sx,sy,h) in((.45,-.85,1.7,.24,1.0),(1.2,-.1,.24,1.6,1.15),(-.9,-.55,.24,.9,.95)):
    m.box(x,y,.3,sx,sy,h,"stone"); n=int(max(sx,sy)/.32)
    for i in range(n):
        o=(i-(n-1)/2)*.32; m.box(x+(o if sx>sy else 0),y+(o if sy>sx else 0),.3+h,.17,.17,.16,"stone")
m.win(-.35,-.38,1.7,.16,.32,'-y',"win_on"); m.win(.24,.2,1.9,.16,.32,'+x',"win_on"); m.box(.5,-.98,.3,.36,.06,.55,"door"); m.done()
# --- Ladin, sokak lambasi, iskele
m=Model("ladin"); m.cyl(0,0,0,.09,.07,.5,6,"wood_dark")
for z,r,h in((.35,.62,.75),(.8,.5,.7),(1.22,.37,.62),(1.6,.24,.6)): m.cyl(0,0,z,r,0,h,8,"spruce")
m.done()
m=Model("lamba"); m.box(0,0,0,.16,.16,.1,"stone"); m.cyl(0,0,.1,.035,.028,1.45,6,"iron"); m.box(.14,0,1.5,.34,.04,.04,"iron"); m.box(.27,0,1.3,.13,.13,.17,"win_on"); m.box(.27,0,1.47,.19,.19,.04,"iron"); m.done()
m=Model("iskele"); 
for i in range(14): m.box(0,-.15-.3*i,-.12,1.1,.26,.07,"wood")
for i in range(4):
    for x in(-.5,.5): m.box(x,-.3-1.15*i,-1.4,.11,.11,1.65,"wood_dark")
m.done()
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_yup=True,export_apply=True)
print("OK",[ (o.name,len(o.data.polygons)) for o in bpy.data.objects])
