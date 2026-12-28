# Kucuk ve sade yapilar: ev, ev2, konak, bayrakli arsa. Cati rengi oyuncudan gelir ("cati" malzemesi)
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'sokak.py'),encoding='utf8').read().split('# KONAK')[0])
def pen(m,x,y,z,w,h,d='y-',lit=True):
    o=m.M; m.M=o@Matrix.Translation((x,y,z))@Matrix.Rotation({'y-':0,'x+':math.pi/2}[d],4,'Z'); m.box(0,-.03,-h/2-.1,w+.24,.1,h+.2,'cerceve'); m.box(0,-.07,-h/2,w,.08,h,'sicak' if lit else 'cam2'); m.M=o
def besik(m,z,sx,sy,h,ov=.35,t=.22):  # besik cati, sirt x boyunca
    a,b=sx/2+ov,sy/2+ov; dz=h*ov/(sy/2)
    for g in(-1,1): 
        P=[(-a,g*b,z-dz),(a,g*b,z-dz),(a,0,z+h),(-a,0,z+h)]; Q=[(x,y,k+t) for x,y,k in P]; c=(0,g*b/2,z+h/2-.4)
        m.poly(Q,'cati',c); m.poly([P[0],P[1],Q[1],Q[0]],'cati',(0,0,z)); 
        for i,j in((0,3),(1,2)): m.poly([P[i],P[j],Q[j],Q[i]],'cati',(0,0,z))
    for x in(-sx/2,sx/2): m.poly([(x,-sy/2,z),(x,sy/2,z),(x,0,z+h)],'duvar',(0,0,z))
    m.box(0,0,z+h+t-.1,sx+2*ov,.24,.2,'cati')
def kirma(m,z,sx,sy,h,ridge,ov=.4,t=.2):  # dort yone egimli cati
    a,b,r=sx/2+ov,sy/2+ov,ridge/2; m.box(0,0,z,2*a,2*b,t,'cati'); z+=t; A,B,C,D,P,Q=(-a,-b,z),(a,-b,z),(a,b,z),(-a,b,z),(-r,0,z+h),(r,0,z+h); c=(0,0,z)
    for q in((A,B,Q,P),(C,D,P,Q),(B,C,Q),(D,A,P)): m.poly(q,'cati',c)
m=Model('ev'); m.box(0,0,0,3.1,2.7,.45,'temel'); m.box(0,0,.45,2.9,2.5,1.55,'duvar'); besik(m,2.0,2.9,2.5,1.25); m.box(-.75,-1.27,.45,.62,.1,1.15,'kapi'); pen(m,.55,-1.25,1.3,.8,.7); pen(m,1.45,0,1.3,.8,.7,'x+'); m.box(-.8,.55,2.5,.42,.42,1.25,'temel'); m.done()
m=Model('ev2'); m.box(0,0,0,2.7,2.7,.45,'temel'); m.box(0,0,.45,2.5,2.5,2.2,'duvar'); kirma(m,2.65,2.5,2.5,1.2,.5); m.box(.5,-1.27,.45,.6,.1,1.15,'kapi'); pen(m,-.55,-1.25,1.75,.65,.8); pen(m,.5,-1.25,2.15,.55,.5,lit=False); pen(m,1.25,0,1.75,.8,.8,'x+'); m.done()
m=Model('konaks'); m.box(0,0,0,3.0,2.8,1.7,'temel'); m.box(0,-.08,1.7,3.3,3.15,.16,'cerceve'); m.box(0,-.08,1.86,3.15,3.0,3.7,'duvar'); m.box(0,-.08,3.62,3.25,3.1,.14,'cerceve'); m.M=Matrix.Translation((0,-.08,0)); kirma(m,5.56,3.15,3.0,1.35,.8,.5); m.M=Matrix()
for z in(2.75,4.6):
    for x in(-.8,.8): pen(m,x,-1.58,z,.75,.95,lit=(x+z!=5.4))
    for y in(-.75,.75): pen(m,1.575,y-.08,z,.75,.95,'x+',lit=(y>0)==(z>3))
m.box(0,-1.42,0,.85,.12,1.35,'kapi'); m.box(-.9,.6,6.2,.5,.5,1.3,'temel'); m.done()
m=Model('arsa'); m.cyl(0,0,0,.85,.75,.22,8,'temel'); m.rod((0,0,.2),(0,0,3.1),.08,'cerceve'); m.poly([(.05,-.03,3.05),(1.6,-.03,2.5),(.05,-.03,1.95)],'cati',(0,9,0)); m.poly([(.05,.03,3.05),(1.6,.03,2.5),(.05,.03,1.95)],'cati',(0,-9,0)); m.done()
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_yup=True,export_apply=True); print('OK',[(o.name,len(o.data.polygons)) for o in bpy.data.objects])
