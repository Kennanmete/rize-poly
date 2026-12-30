# Gercek oranli karakterleri kare kare isler: renk + normal gecisi. blender -b --factory-startup --python karakter.py -- cikti_klasoru
import bpy, sys, math, os
from mathutils import Vector as V, Matrix
OUT=sys.argv[sys.argv.index("--")+1]; os.makedirs(OUT,exist_ok=True); W,H,PX=72,92,44
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.world=bpy.data.worlds.new("w"); S.render.engine='BLENDER_EEVEE'
S.render.resolution_x,S.render.resolution_y,S.render.resolution_percentage=W,H,100; S.render.film_transparent=True; S.render.filter_size=.01; S.eevee.taa_render_samples=1
S.view_settings.view_transform='Raw'; S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'
cd=bpy.data.cameras.new("c"); cd.type='ORTHO'; cd.ortho_scale=H/PX; cam=bpy.data.objects.new("c",cd); S.collection.objects.link(cam); P=math.radians(30); cam.location=(0,-6*math.cos(P),1.0+6*math.sin(P)); cam.rotation_euler=(math.pi/2-P,0,0); S.camera=cam
def hx(c): return [int(c[i:i+2],16)/255 for i in(0,2,4)]
M={}
def mat(key):
    if key in M: return M[key]
    cols=key.split('|'); m=bpy.data.materials.new(key); m.use_nodes=True; T=m.node_tree; T.nodes.clear(); N=T.nodes.new; L=T.links.new
    out=N('ShaderNodeOutputMaterial'); em=N('ShaderNodeEmission'); L(em.outputs[0],out.inputs[0]); geo=N('ShaderNodeNewGeometry')
    dot=N('ShaderNodeVectorMath'); dot.operation='DOT_PRODUCT'; dot.inputs[1].default_value=V((-.35,-.55,.76)).normalized(); L(geo.outputs['Normal'],dot.inputs[0])
    mr=N('ShaderNodeMapRange'); mr.inputs[1].default_value=-1; mr.inputs[2].default_value=1; mr.inputs[3].default_value=0; mr.inputs[4].default_value=3.99; L(dot.outputs['Value'],mr.inputs[0]); fl=N('ShaderNodeMath'); fl.operation='FLOOR'; L(mr.outputs[0],fl.inputs[0])
    sh=N('ShaderNodeMapRange'); sh.inputs[1].default_value=0; sh.inputs[2].default_value=3; sh.inputs[3].default_value=.42; sh.inputs[4].default_value=1.18; L(fl.outputs[0],sh.inputs[0])
    if len(cols)==1: c=N('ShaderNodeRGB'); c.outputs[0].default_value=[*hx(cols[0]),1]; co=c.outputs[0]
    else:
        sep=N('ShaderNodeSeparateXYZ'); L(geo.outputs['Position'],sep.inputs[0]); mu=N('ShaderNodeMath'); mu.operation='MULTIPLY'; mu.inputs[1].default_value=PX/2/len(cols); L(sep.outputs['Z'],mu.inputs[0]); fr=N('ShaderNodeMath'); fr.operation='FRACT'; L(mu.outputs[0],fr.inputs[0]); r=N('ShaderNodeValToRGB'); r.color_ramp.interpolation='CONSTANT'
        e=r.color_ramp.elements; e[0].color=[*hx(cols[0]),1]; e[1].position=1/len(cols); e[1].color=[*hx(cols[1]),1]
        for i in range(2,len(cols)): q=e.new(i/len(cols)); q.color=[*hx(cols[i]),1]
        L(fr.outputs[0],r.inputs[0]); co=r.outputs[0]
    mx=N('ShaderNodeVectorMath'); mx.operation='SCALE'; L(co,mx.inputs[0]); L(sh.outputs[0],mx.inputs['Scale']); L(mx.outputs[0],em.inputs[0]); M[key]=m; return m
nm=bpy.data.materials.new("nrm"); nm.use_nodes=True; T=nm.node_tree; T.nodes.clear(); a=T.nodes.new('ShaderNodeNewGeometry'); s=T.nodes.new('ShaderNodeSeparateXYZ'); c=T.nodes.new('ShaderNodeCombineXYZ'); n1=T.nodes.new('ShaderNodeMath'); n1.operation='MULTIPLY'; n1.inputs[1].default_value=-1
v=T.nodes.new('ShaderNodeVectorMath'); v.operation='MULTIPLY_ADD'; v.inputs[1].default_value=(.5,.5,.5); v.inputs[2].default_value=(.5,.5,.5); e=T.nodes.new('ShaderNodeEmission'); o=T.nodes.new('ShaderNodeOutputMaterial'); L=T.links.new
L(a.outputs['Normal'],s.inputs[0]); L(s.outputs[0],c.inputs[0]); L(s.outputs[2],c.inputs[1]); L(s.outputs[1],n1.inputs[0]); L(n1.outputs[0],c.inputs[2]); L(c.outputs[0],v.inputs[0]); L(v.outputs[0],e.inputs[0]); L(e.outputs[0],o.inputs[0])
R=Matrix(); objs=[]
def mesh(vs,fs,m,smooth=True):
    me=bpy.data.meshes.new("m"); me.from_pydata([R@V(p) for p in vs],[],fs); me.materials.append(mat(m)); me.validate(); 
    for p in me.polygons: p.use_smooth=smooth
    ob=bpy.data.objects.new("o",me); S.collection.objects.link(ob); objs.append(ob)
def loft(rings,m,n=14):  # (merkez, eksen x, eksen y)
    vs=[];fs=[]
    for c,ax,ay in rings:
        for i in range(n): t=2*math.pi*i/n; vs.append(V(c)+V(ax)*math.cos(t)+V(ay)*math.sin(t))
    for k in range(len(rings)-1):
        for i in range(n): j=(i+1)%n; fs.append((k*n+i,k*n+j,(k+1)*n+j,(k+1)*n+i))
    fs+=[tuple(range(n))[::-1],tuple(range((len(rings)-1)*n,len(rings)*n))]; mesh(vs,fs,m)
def cap(a,b,r0,r1,m):
    a,b=V(a),V(b); d=(b-a); l=d.length or 1; d/=l; u=d.orthogonal().normalized(); w=d.cross(u); rg=[]
    for t in(-1,-.7,0): rg.append((a+d*r0*t*.9,u*r0*math.sqrt(max(.02,1-t*t)),w*r0*math.sqrt(max(.02,1-t*t))))
    for t in(0,.7,1): rg.append((b+d*r1*t*.9,u*r1*math.sqrt(max(.02,1-t*t)),w*r1*math.sqrt(max(.02,1-t*t))))
    loft(rg,m,10)
def ell(c,rx,ry,rz,m,z0=-1,z1=1):
    rg=[]
    for i in range(9): t=z0+(z1-z0)*i/8; k=math.sqrt(max(.01,1-t*t)); rg.append((V(c)+V((0,0,rz*t)),V((rx*k,0,0)),V((0,ry*k,0))))
    loft(rg,m)
def rg(x,y,z,rx,ry): return (V((x,y,z)),V((rx,0,0)),V((0,ry,0)))
def leg(side,ph,hip,amp,boot,cloth):
    a=math.sin(ph)*amp; k=max(0,math.sin(ph+1.9))*amp*1.9+.06; h=V((0,side*.09,hip)); kn=h+V((math.sin(a),0,-math.cos(a)))*.42; an=kn+V((math.sin(a-k),0,-math.cos(a-k)))*.4
    cap(h,kn,.095,.07,cloth); cap(kn,an,.072,.055,boot); f=a-k; cap(an+V((-.02,0,-.03)),an+V((.15*math.cos(f*.5),0,-.045+.1*math.sin(f*.6))),.055,.042,boot); return an
def arm(side,sh,ang,bend,cl,skin='d39a72',out=.06):
    el=sh+V((math.sin(ang)*.27,side*out,-math.cos(ang)*.27)); ha=el+V((math.sin(ang+bend)*.25,-side*out*.4,-math.cos(ang+bend)*.25)); cap(sh,el,.062,.05,cl); cap(el,ha,.052,.04,cl); ell(ha+(ha-el).normalized()*.05,.042,.036,.05,skin); return ha
def teyze(ph,walk,br):
    amp=.42*walk; bob=abs(math.cos(ph))*.025*walk+br*.006; hip=.86+bob
    for sd,p in((1,ph),(-1,ph+math.pi)): leg(sd,p,hip,amp,'1b1a20','15141b')
    sw=math.sin(ph)*.05*walk; st=abs(math.sin(ph))*.1*walk
    loft([rg(sw*.4,0,.3+bob,.2+st,.2),rg(0,0,.55+bob,.19+st*.6,.19),rg(-.01,0,.8+bob,.17,.18),rg(-.01,0,1.0+bob,.13,.15)],'232c4c')
    loft([rg(.055+sw*.3,0,.4+bob,.16+st*.8,.165),rg(.05,0,.66+bob,.155+st*.4,.165),rg(.035,0,.98+bob,.115,.14)],'9b2c26|17131a|c9b48a|9b2c26')
    x=.045; loft([rg(0,0,.96+bob,.135,.16),rg(x*.4,0,1.12+bob,.14,.17),rg(x,0,1.3+bob,.13,.185),rg(x*1.2,0,1.42+bob,.075,.1)],'5e1f2b')
    for sd in(1,-1): arm(sd,V((x,sd*.18,1.35+bob)),(-math.sin(ph)*sd*.5*walk)+(.18 if walk else .06),.55 if walk else .4,'6c2430')
    h=V((x*2.1,0,1.555+bob)); ell(h+V((.035,0,-.01)),.082,.075,.105,'d39a72'); ell(h+V((.118,0,-.018)),.02,.018,.025,'bd8059')
    for sd in(1,-1): ell(h+V((.106,sd*.032,.012)),.012,.012,.012,'1a1014')
    K='b8322a|e2d4b0|1a1418'; ell(h+V((-.022,0,.022)),.112,.108,.125,K); loft([rg(h.x-.05,0,h.z-.2,.15,.165),rg(h.x-.045,0,h.z-.1,.115,.12),rg(h.x-.03,0,h.z,.1,.1)],K); cap(h+V((.05,0,-.14)),h+V((.075,0,-.26)),.05,.02,K)
    b=V((-.27,0,.93+bob)); loft([rg(b.x+.03,0,b.z,.1,.12),rg(b.x,0,b.z+.22,.15,.17),rg(b.x-.03,0,b.z+.46,.2,.225)],'8a5f30|5d3b1c|a87a40')
    for i in range(16): t=i*2.4; r=.15*math.sqrt(i/16); ell((b.x-.03+math.cos(t)*r,math.sin(t)*r*1.1,b.z+.5+.06*(1-i/16)),.06,.06,.05,('3f7c37','5d9f45','2f5f30')[i%3])
    for sd in(1,-1): cap((-.1,sd*.12,1.38+bob),(x+.11,sd*.1,1.3+bob),.018,.018,'3a2414')
def balikci(ph,walk,br):
    bob=br*.006+abs(math.cos(ph))*.02*walk
    for sd in(1,-1): leg(sd,(ph+(0 if sd>0 else math.pi)) if walk else .6*sd,.88+bob*walk,.4 if walk else .07,'1c2320','20302c')
    C='c98f1c'; loft([rg(0,0,.45,.21,.23),rg(0,0,.8+bob,.185,.21),rg(0,0,1.1+bob,.175,.205),rg(.01,0,1.38+bob,.15,.215),rg(.015,0,1.49+bob,.075,.09)],C); loft([rg(.02,0,.95+bob,.19,.215),rg(.02,0,1.0+bob,.19,.215)],'4a3010')
    arm(1,V((.01,.2,1.42+bob)),.05,.25,'b07c18'); ha=arm(-1,V((.01,-.2,1.42+bob)),.45,.7,'d79c24')
    cap(ha,ha+V((.02,0,-.1)),.01,.01,'20242a'); ell(ha+V((.02,0,-.2)),.05,.05,.075,'ffd884'); ell(ha+V((.02,0,-.12)),.055,.055,.02,'20242a'); ell(ha+V((.02,0,-.285)),.055,.055,.02,'20242a')
    h=V((.03,0,1.62+bob)); ell(h,.092,.085,.115,'c98e68'); ell(h+V((.035,0,-.065)),.082,.08,.085,'b9b4a8'); ell(h+V((.095,0,0)),.024,.02,.028,'b5775a')
    for sd in(1,-1): ell(h+V((.086,sd*.033,.03)),.012,.012,.012,'1a1014')
    loft([rg(h.x-.03,0,h.z+.045,.18,.165),rg(h.x-.02,0,h.z+.07,.115,.11),rg(h.x-.02,0,h.z+.14,.1,.095),rg(h.x-.02,0,h.z+.19,.05,.05)],'dba32a')
def kemence(ph,walk,br):
    bob=abs(math.sin(ph))*.012; 
    for sd in(1,-1): leg(sd,(ph+(0 if sd>0 else math.pi)) if walk else .5*sd,.88+bob,.4 if walk else .06,'241a16','16171d')
    loft([rg(0,0,.86+bob,.14,.17),rg(0,0,1.05+bob,.135,.165),rg(.01,0,1.32+bob,.14,.2),rg(.01,0,1.46+bob,.075,.1)],'1c1e27'); loft([rg(.055,0,1.05+bob,.09,.07),rg(.06,0,1.3+bob,.095,.08),rg(.03,0,1.46+bob,.06,.06)],'c8c0ab'); loft([rg(.005,0,.95+bob,.15,.18),rg(.005,0,1.05+bob,.148,.176)],'8f2a26|5d1a1c')
    bw=math.sin(ph)*.13; hl=V((.26,.1,1.36+bob)); hr=V((.27,-.12+bw,1.12+bob))
    for sd,ha in((1,hl),(-1,hr)): sh=V((.01,sd*.19,1.4+bob)); el=(sh+ha)/2+V((-.06,sd*.1,-.1)); cap(sh,el,.06,.05,'c8c0ab'); cap(el,ha,.05,.038,'c8c0ab'); ell(ha,.042,.04,.045,'c98e68')
    k=V((.24,.06,1.0+bob)); loft([rg(k.x,k.y,k.z,.03,.05),rg(k.x,k.y,k.z+.2,.032,.055),rg(k.x,k.y,k.z+.34,.022,.035),rg(k.x,k.y,k.z+.52,.018,.025)],'8a4420'); cap(hr,hr+V((.02,.42,.02)),.009,.009,'e4d2a6')
    h=V((.05,0,1.6+bob)); ell(h,.088,.082,.115,'c98e68'); ell(h+V((.075,0,-.045)),.03,.045,.016,'1a1414'); ell(h+V((.09,0,.0)),.022,.018,.026,'b5775a')
    for sd in(1,-1): ell(h+V((.082,sd*.032,.028)),.012,.012,.01,'1a1014')
    ell(h+V((-.015,0,.065)),.108,.102,.075,'14151b'); cap(h+V((-.08,.06,.03)),h+V((-.13,.1,-.17)),.035,.015,'14151b')
def coban(ph,walk,br):
    bob=br*.006+abs(math.cos(ph))*.02*walk
    for sd in(1,-1): leg(sd,(ph+(0 if sd>0 else math.pi)) if walk else .6*sd,.88+bob*walk,.38 if walk else .06,'2a2018','2b3a2c')
    C='a59a80'; sw=math.sin(ph)*.03*walk
    loft([rg(sw,0,.34+bob,.27,.3),rg(0,0,.7+bob,.23,.27),rg(0,0,1.1+bob,.19,.25),rg(.0,0,1.36+bob,.165,.27),rg(.01,0,1.47+bob,.08,.1)],C); loft([rg(.03+sw,0,.36+bob,.265,.1),rg(.03,0,1.3+bob,.165,.07)],'6e2f28|8b8068|33503a')
    loft([rg(sw,0,.38+bob,.285,.312),rg(sw,0,.43+bob,.28,.308)],'33503a'); ha=V((.27,-.24,1.02+bob)); cap((.05,-.22,1.3+bob),ha,.07,.05,'8f8570'); ell(ha,.045,.042,.05,'c98e68'); st=math.sin(ph)*.12*walk; cap((.34+st,-.27,.03),(.24,-.25,1.62+bob),.018,.016,'6b4526'); cap((.24,-.25,1.62+bob),(.13,-.25,1.68+bob),.018,.016,'6b4526')
    h=V((.04,0,1.6+bob)); ell(h,.088,.082,.112,'c98e68'); ell(h+V((.09,0,-.0)),.022,.018,.026,'b5775a'); ell(h+V((.05,0,-.07)),.06,.066,.05,'3a2a1e')
    for sd in(1,-1): ell(h+V((.082,sd*.032,.026)),.012,.012,.01,'1a1014')
    loft([rg(h.x-.015,0,h.z+.03,.108,.102),rg(h.x-.015,0,h.z+.1,.1,.095),rg(h.x-.015,0,h.z+.16,.075,.07)],'4d6b43|33503a')
def koto(ph,walk,br):
    bob=br*.007+abs(math.cos(ph))*.022*walk
    # Siyah rahat pantolon + koyu sneaker (beyaz taban vurgulu)
    for sd in(1,-1): leg(sd,(ph+(0 if sd>0 else math.pi)) if walk else .32*sd,.88+bob*walk,.38 if walk else .05,'24262e','181a20')
    # Ic beyaz tisort govdesi (on ortada net gorunur)
    loft([rg(.025,0,.86+bob,.135,.16),rg(.03,0,1.10+bob,.14,.17),rg(.03,0,1.34+bob,.135,.19),rg(.025,0,1.47+bob,.075,.09)],'e6e8e2')
    # Haki-zeytin fitilli oversize gomlek (on acik, iki yan kanat + sirt + yaka)
    G='566048|4b543e'
    loft([rg(-.03,0,.76+bob,.155,.195),rg(-.03,0,1.06+bob,.155,.205),rg(-.02,0,1.34+bob,.15,.225),rg(-.01,0,1.46+bob,.09,.125)],G)
    for sd in(1,-1):
        loft([rg(.035,sd*.135,.74+bob,.10,.078),rg(.04,sd*.14,1.06+bob,.095,.082),rg(.03,sd*.135,1.34+bob,.095,.085)],G)
    # Sol goguste imza gomlek cebi
    ell(V((.105,-.11,1.22+bob)),.028,.048,.055,'464f3a')
    # Oversize haki kollar (dururken rahat yanlarda, yururken dogal salinim)
    for sd in(1,-1):
        ang=(-math.sin(ph)*sd*.45*walk)+(.08 if not walk else 0)
        bend=.26 if walk else .18
        arm(sd,V((0,sd*.21,1.38+bob)),ang,bend,'525b44','d29b7a',.075)
    # Kafa + cene hatti kirli sakal + yana taranmis gür koyu sac + kare aviator gunes gozlugu
    h=V((.035,0,1.61+bob))
    ell(h,.094,.088,.116,'d29b7a')
    # Cene/yanak sakal hatti
    ell(h+V((.028,0,-.062)),.086,.084,.068,'2a221d')
    # Burun
    ell(h+V((.095,0,-.006)),.022,.018,.026,'be8665')
    # Kare koyu gunes gozlugu (sol + sag cam + ince pirinc kopru)
    for sd in(1,-1):
        ell(h+V((.088,sd*.036,.024)),.016,.032,.024,'12161c')
    cap(h+V((.095,-.03,.032)),h+V((.095,.03,.032)),.008,.008,'8c7244')
    # Gur yana yatirilmis koyu sac (ust hacimli, yanlar kisa)
    ell(h+V((-.018,0,.058)),.106,.098,.076,'1c1714')
    ell(h+V((.022,.018,.092)),.082,.082,.048,'241e1a')
JOBS=[(f'{n}_{y}',fn,k,w,rot) for n,fn in(('teyze',teyze),('balikci',balikci),('kemence',kemence),('coban',coban),('koto',koto)) for y,k,w,rot in(('on',10,1,-45),('arka',10,1,45),('dur',6,0,-45))]
cnt=0
SEC=sys.argv[-1].split(',')
for name,fn,n,walk,rot in [j for j in JOBS if j[0].split('_')[0] in SEC]:
    for f in range(n):
        for o in objs: d=o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(d)
        objs.clear(); R=Matrix.Rotation(math.radians(rot),4,'Z'); p=2*math.pi*f/n
        fn(p if (walk or fn is kemence) else 0,walk,math.sin(p))
        for tag,ov in(('c',None),('n',nm)): S.view_layers[0].material_override=ov; S.render.filepath=f'{OUT}/{name}_{tag}_{f:02d}.png'; bpy.ops.render.render(write_still=True); cnt+=1
print('KARE',cnt)
