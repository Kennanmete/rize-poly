# Koyun yasayan parcalari: cami, dolmus, araba, kamyon, sandal, kafes, yunus, samandira, semsiye, cardak
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'sokak.py'),encoding='utf8').read().split('# KONAK')[0])
def kubbe(m,x,y,z,r,h,n=12,k=5,mt='kubbe'):
    for i in range(k):
        a,b=math.pi/2*i/k,math.pi/2*(i+1)/k; m.cyl(x,y,z+h*math.sin(a),r*math.cos(a),max(.01,r*math.cos(b)),h*(math.sin(b)-math.sin(a)),n,mt,False)
# Buyuk ve gorkemli Karadeniz / Osmanli Camii + avlu sadirvani
m=Model('cami',7)
# Yuksek kesme tas kaide (yamaca tam otursun) ve avlu sekisi
m.box(0,0,-2.4,7.4,7.4,3.0,'tas')
m.box(0,-4.45,-2.4,7.4,1.9,2.85,'temel')
# On giris merdivenleri
for i in range(3): m.box(0,-5.45-i*.3,.45-i*.15-.8,2.6,.34,.8+.15,'temel')
# Ana harim govdesi (iki kademeli kagir duvar + kose tas pilasterler + kornis)
m.box(0,0,.6,6.6,6.4,4.7,'duvar')
m.box(0,0,5.3,7.0,6.8,.28,'temel')
m.box(0,0,2.95,6.78,6.58,.14,'temel')
for sx in(-1,1):
    for sy in(-1,1):
        m.box(sx*3.26,sy*3.16,.6,.42,.42,4.7,'temel')
        # Kose kucuk kubbecikler + kulecikler
        m.box(sx*2.55,sy*2.45,5.55,1.15,1.15,.55,'duvar')
        kubbe(m,sx*2.55,sy*2.45,6.08,.56,.45,8,3)
        m.cyl(sx*2.55,sy*2.45,6.52,.035,.02,.28,5,'altin')
# Sekizgen/oniki gen pencereli kubbe kasnagi + buyuk merkezi kursun kubbe + alem
m.cyl(0,0,5.55,2.78,2.72,1.1,16,'duvar')
m.cyl(0,0,6.62,2.88,2.88,.14,16,'temel')
for i in range(12):
    a=2*math.pi*i/12; cx,cy=math.cos(a)*2.74,math.sin(a)*2.74
    m.box(cx,cy,5.78,.36,.12,.68,'sicak',rz=a+math.pi/2)
kubbe(m,0,0,6.74,2.85,2.45,16,6)
# Kubbe uzerinde kaburga cizgileri + altin alem (hilal kure)
m.cyl(0,0,9.16,.14,.06,.22,8,'altin')
m.cyl(0,0,9.38,.05,.03,.95,6,'altin')
m.cyl(0,0,9.65,.12,.12,.14,8,'altin')
m.cyl(0,0,10.05,.09,.09,.12,8,'altin')
# Harim pencereleri (alt kat buyuk + ust kat kucuk sicak isikli, soveli)
for x in(-1.95,-.65,.65,1.95):
    if abs(x)>1.0:
        m.box(x,-3.23,1.35,.82,.12,1.25,'cerceve'); m.box(x,-3.26,1.43,.64,.08,1.08,'sicak')
    m.box(x,-3.23,3.5,.68,.12,.98,'cerceve'); m.box(x,-3.26,3.58,.52,.08,.82,'sicak')
    m.box(x,3.23,1.35,.82,.12,1.25,'cerceve'); m.box(x,3.26,1.43,.64,.08,1.08,'sicak')
    m.box(x,3.23,3.5,.68,.12,.98,'cerceve'); m.box(x,3.26,3.58,.52,.08,.82,'sicak')
for y in(-1.95,-.65,.65,1.95):
    for sx in(-1,1):
        m.box(sx*3.33,y,1.35,.12,.82,1.25,'cerceve'); m.box(sx*3.36,y,1.43,.08,.64,1.08,'sicak')
        m.box(sx*3.33,y,3.5,.12,.68,.98,'cerceve'); m.box(sx*3.36,y,3.58,.08,.52,.82,'sicak')
# Buyuk ahsap tac kapi (on cephe ortasi)
m.box(0,-3.28,.6,1.72,.28,2.55,'temel')
m.box(0,-3.36,.6,1.18,.14,2.1,'kapi')
m.box(0,-3.42,1.5,.72,.05,.68,'sicak')
# Son cemaat yeri (on revak: 5 tas sutun, kemer sacagi, 4 kucuk kubbe)
m.box(0,-4.25,3.25,6.5,2.0,.2,'temel')
for sx in(-2.85,-1.42,0,1.42,2.85):
    m.box(sx,-5.05,.45,.32,.32,.35,'temel')
    m.cyl(sx,-5.05,.8,.13,.11,2.25,8,'porselen')
    m.box(sx,-5.05,3.05,.28,.28,.22,'temel')
for cx in(-2.13,-.71,.71,2.13):
    kubbe(m,cx,-4.25,3.44,.68,.55,10,4)
    m.cyl(cx,-4.25,3.98,.03,.02,.25,5,'altin')
# Gorkemli yuksek minare (sol on kose): kesme tas kaide, pabuc, govde, serefe + isik, petek, kulah, alem
mx0,my0=-3.85,-2.35
m.box(mx0,my0,-2.4,1.55,1.55,5.5,'tas')
m.box(mx0,my0,3.1,1.68,1.68,.2,'temel')
m.cyl(mx0,my0,3.3,.82,.56,.95,8,'temel')
m.cyl(mx0,my0,4.25,.54,.44,5.6,12,'duvar')
# Serefe alt kademeleri + korkuluk + serefe isiklari
m.cyl(mx0,my0,9.55,.46,.76,.4,12,'temel')
m.cyl(mx0,my0,9.95,.76,.76,.35,12,'porselen')
for i in range(6):
    a=2*math.pi*i/6; m.box(mx0+math.cos(a)*.74,my0+math.sin(a)*.74,10.22,.1,.1,.1,'ampul2')
# Petek + uzun kursun kulah + altin alem
m.cyl(mx0,my0,10.3,.38,.34,1.55,12,'duvar')
m.cyl(mx0,my0,11.85,.44,.025,2.65,12,'kubbe')
m.cyl(mx0,my0,14.45,.04,.025,.75,6,'altin')
m.cyl(mx0,my0,14.85,.085,.085,.1,8,'altin')
# Avlu kosesinde kucuk sekizgen sadirvan (sag on avlu)
sx0,sy0=4.55,-3.65
m.cyl(sx0,sy0,-1.8,1.25,1.25,2.2,8,'tas')
m.cyl(sx0,sy0,.4,.95,.95,.65,8,'porselen')
m.cyl(sx0,sy0,.98,.82,.82,.08,8,'cam2')
for i in range(8):
    a=2*math.pi*i/8; m.rod((sx0+math.cos(a)*.92,sy0+math.sin(a)*.92,.4),(sx0+math.cos(a)*.92,sy0+math.sin(a)*.92,2.15),.055,'cerceve')
m.cyl(sx0,sy0,2.15,1.35,.15,.85,8,'kubbe')
m.cyl(sx0,sy0,2.98,.035,.02,.32,5,'altin')
m.done()
def teker(m,xs,y,r=.17):
    for x in xs:
        for g in(-1,1):
            o=m.M; m.M=o@Matrix.Translation((x,g*y,r))@Matrix.Rotation(math.pi/2,4,'X')
            m.cyl(0,0,-.08,r,r,.16,10,'cam2')
            m.cyl(0,0,-.088,r*.56,r*.56,.176,8,'porselen')
            m.M=o
def isikl(m,x0,x1,y,z):
    for g in(-1,1): m.box(x1,g*y,z,.06,.18,.12,'far'); m.box(x0,g*y,z,.06,.15,.12,'stop')
# Detayli Karadeniz Dolmusu (tavan bagaji, cam direkleri, tampon, aynalar, tabela)
m=Model('dolmus',2)
m.box(0,0,.18,2.35,1.02,.52,'govde')
m.box(1.18,0,.15,.12,1.04,.14,'demir'); m.box(-1.18,0,.15,.12,1.04,.14,'demir')
m.box(1.17,0,.38,.06,.56,.22,'demir')
m.box(-.08,0,.7,2.06,.96,.44,'cam2')
m.box(1.01,0,.7,.18,.94,.44,'cam2',ry=-.26)
m.box(-.1,0,1.14,2.08,.98,.11,'govde')
[m.box(x,0,.7,.075,1.0,.45,'govde') for x in(-1.1,-.56,-.02,.5,.95)]
# Tavan bagaji + icinde bavul ve cuval
for x in(-.88,.55): m.box(x,0,1.25,.05,.78,.12,'demir')
for g in(-1,1): m.box(-.16,g*.38,1.33,1.46,.04,.04,'demir')
m.box(-.42,.12,1.27,.46,.32,.22,'kapi'); m.box(.12,-.1,1.27,.4,.36,.18,'tente2')
# On tabela + yan aynalar
m.box(.96,0,1.16,.08,.48,.13,'sicak')
for g in(-1,1): m.box(.82,g*.57,.72,.08,.1,.16,'demir')
teker(m,(-.68,.72),.46,.19); isikl(m,-1.2,1.2,.34,.42); m.done()
# Detayli Retro Karadeniz Arabasi (kaput, bagaj, tampon, izgara, aynalar)
m=Model('araba',3)
m.box(0,0,.16,1.92,.88,.34,'govde')
m.box(.97,0,.14,.1,.9,.12,'demir'); m.box(-.97,0,.14,.1,.9,.12,'demir')
m.box(.96,0,.3,.05,.46,.15,'demir')
m.box(-.14,0,.5,.98,.78,.3,'cam2',top='govde')
m.box(.38,0,.5,.16,.76,.3,'cam2',ry=-.34)
m.box(-.64,0,.5,.14,.76,.3,'cam2',ry=.32)
[m.box(x,0,.5,.065,.81,.31,'govde') for x in(-.56,-.08,.34)]
m.box(-.14,0,.8,.94,.76,.06,'govde')
for g in(-1,1): m.box(.32,g*.48,.52,.07,.09,.1,'demir')
teker(m,(-.58,.58),.4,.16); isikl(m,-.98,.98,.29,.33); m.done()
# Detayli Cay Kamyoneti (kabin, tampon, ahsap kafesli kasa, cay cuvallari)
m=Model('kamyon',4)
m.box(1.02,0,.22,.92,1.06,.98,'govde')
m.box(1.5,0,.18,.12,1.08,.15,'demir'); m.box(1.48,0,.44,.06,.62,.24,'demir')
m.box(1.26,0,.76,.4,.98,.38,'cam2'); m.box(1.02,0,1.2,.92,1.04,.07,'govde')
for g in(-1,1): m.box(1.28,g*.58,.82,.08,.1,.18,'demir')
m.box(-.52,0,.24,2.1,1.1,.16,'ahsap_dik')
for g in(-1,1):
    m.box(-.52,g*.52,.4,2.1,.06,.48,'ahsap')
    for x in(-1.45,-.85,-.25,.38): m.box(x,g*.53,.4,.07,.08,.62,'cerceve')
m.box(-1.54,0,.4,.06,1.1,.48,'ahsap')
# Kasada tepeleme yesil cay cuvallari + bez cuval
for x,y,h,mt in((-1.15,.12,.78,'yaprak'),(-.55,-.14,.92,'yaprak'),(.06,.14,.84,'yaprak'),(-.82,-.16,.66,'lahana'),(-.22,.1,.72,'tente2')):
    m.cyl(x,y,.42,.38,.16,h,8,mt)
teker(m,(-1.12,-.62,1.02),.48,.21); isikl(m,-1.58,1.5,.36,.44); m.done()
# sandal: kucuk kurekli tekne
m=Model('sandal'); sec=[(-1.3,.42,.5),(-.4,.6,.42),(.6,.52,.48),(1.5,.04,.75)]
for i in range(3):
    (x0,w0,h0),(x1,w1,h1)=sec[i],sec[i+1]; c=((x0+x1)/2,0,.3)
    for g in(-1,1): m.poly([(x0,g*w0*.55,-.2),(x1,g*w1*.55,-.2),(x1,g*w1,h1),(x0,g*w0,h0)],'govde',c); m.rod((x0,g*w0,h0),(x1,g*w1,h1),.04,'ahsap_dik')
    m.poly([(x0,-w0*.7,.1),(x1,-w1*.7,.1),(x1,w1*.7,.1),(x0,w0*.7,.1)],'ahsap',(c[0],0,-2))
x,w,h=sec[0]; m.poly([(x,-w*.55,-.2),(x,w*.55,-.2),(x,w,h),(x,-w,h)],'govde',(0,0,.2)); [m.box(x,0,.28,.2,1.0,.05,'ahsap_dik') for x in(-.6,.35)]; m.rod((-.1,-.4,.45),(.5,-1.5,-.05),.03,'ahsap_dik'); m.done()
# balik kafesi
m=Model('kafes'); n=18; P=lambda r,z,i:(r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),z)
for i in range(n):
    for r,z,t,k in((3.0,.1,.3,'kapi2'),(2.35,.1,.22,'kapi2'),(2.7,1.1,.09,'porselen')): m.rod(P(r,z,i),P(r,z,i+1),t,k)
    if i%2==0: m.rod(P(2.7,.05,i),P(2.7,1.1,i),.09,'porselen')
m.done()
# yunus: +x yonune bakar
m=Model('yunus'); S=[(-1.25,.1,.05,.05),(-.8,.06,.12,.14),(-.2,.0,.24,.27),(.35,.0,.25,.26),(.8,-.02,.15,.17),(1.0,-.06,.07,.07),(1.28,-.09,.03,.03)]; n=8
R=lambda s,j:(s[0],s[2]*math.cos(2*math.pi*j/n+math.pi/8),s[1]+s[3]*math.sin(2*math.pi*j/n+math.pi/8))
for i in range(6):
    for j in range(n): m.poly([R(S[i],j),R(S[i],j+1),R(S[i+1],j+1),R(S[i+1],j)],'porselen' if j in(5,6) and 1<i<5 else 'yunus',((S[i][0]+S[i+1][0])/2,0,S[i][1]))
m.poly([(-.25,.0,.22),(.15,0,.24),(-.32,0,.55)],'yunus',(0,1,.3)); m.poly([(-.25,.01,.22),(.15,.01,.24),(-.32,.01,.55)],'yunus',(0,-1,.3))
for g in(-1,1): m.box(-1.36,g*.2,.08,.26,.36,.04,'yunus',rz=g*.5); m.box(.3,g*.32,-.14,.2,.34,.04,'yunus',rz=g*.5,rx=-g*.5)
m.done()
m=Model('samandira'); m.cyl(0,0,-.2,.5,.5,.4,10,'kirmizi'); m.cyl(0,0,.2,.3,.08,.9,8,'kirmizi'); m.cyl(0,0,1.1,.12,.1,.2,8,'ampul2'); m.done()
m=Model('semsiye'); m.cyl(0,0,0,.06,.05,2.0,6,'cerceve'); n=8
for i in range(n): a,b=2*math.pi*i/n,2*math.pi*(i+1)/n; m.poly([(1.15*math.cos(a),1.15*math.sin(a),1.75),(1.15*math.cos(b),1.15*math.sin(b),1.75),(0,0,2.35)],'tente1' if i%2 else 'tente2',(0,0,1.5))
m.cyl(0,0,.68,.45,.45,.06,10,'cerceve'); [m.cyl(.8*math.cos(a),.8*math.sin(a),0,.17,.17,.42,7,'cerceve') for a in(.4,2.5,4.6)]; m.done()
m=Model('cardak'); [m.box(x,y,0,.14,.14,2.0,'cerceve') for x in(-1.3,1.3) for y in(-1.0,1.0)]; m.box(0,0,0,3.0,2.4,.16,'ahsap'); a,b=1.7,1.4; z=2.0
for q in([(-a,-b,z),(a,-b,z),(.5,0,z+1),(-.5,0,z+1)],[(a,b,z),(-a,b,z),(-.5,0,z+1),(.5,0,z+1)],[(a,-b,z),(a,b,z),(.5,0,z+1)],[(-a,b,z),(-a,-b,z),(-.5,0,z+1)]): m.poly(q,'cati',(0,0,z-1))
m.box(0,0,.75,1.3,.7,.08,'cerceve'); m.box(0,0,.16,.2,.2,.6,'cerceve'); [m.box(0,g*.75,.5,1.4,.3,.07,'cerceve') for g in(-1,1)]; m.done()
# Dokme demir kivrimli sahil sokak lambasi
m=Model('yol_lamba',11)
m.cyl(0,0,-.2,.24,.18,.35,8,'demir'); m.cyl(0,0,.15,.15,.08,.45,8,'demir')
m.cyl(0,0,.6,.075,.055,3.25,8,'demir'); m.cyl(0,0,2.2,.11,.09,.12,8,'demir')
# Kivrimli kol + fener basligi
m.rod((0,0,3.82),(0,-.48,4.16),.045,'demir'); m.rod((0,-.48,4.16),(0,-.82,3.96),.04,'demir')
m.cyl(0,-.82,3.78,.28,.06,.22,6,'demir')
m.cyl(0,-.82,3.44,.16,.2,.34,6,'ampul')
m.cyl(0,-.82,3.38,.1,.14,.07,6,'demir')
m.done()
# Arkalikli ahsap & dokme demir sahil banki
m=Model('bank',12)
for sx in(-.72,.72):
    m.box(sx,-.18,-.1,.07,.08,.56,'demir'); m.box(sx,.18,-.1,.07,.08,.94,'demir')
    m.box(sx,0,.38,.07,.44,.06,'demir'); m.box(sx,0,.62,.07,.46,.05,'demir')
for sy in(-.18,-.04,.1): m.box(0,sy,.44,1.72,.11,.05,'kapi')
for sz in(.64,.8): m.box(0,.2,sz,1.72,.05,.12,'kapi',rx=-.15)
m.done()
# Geleneksel Rize tas ekmek firini (tas kaide, kubbe, baca, ahsap sundurma, odun)
m=Model('firin',13)
m.box(0,0,-1.2,2.1,2.2,2.15,'tas')
m.box(0,0,.95,2.28,2.38,.14,'temel')
kubbe(m,0,.15,1.08,1.02,.92,10,4,'duvar')
m.box(0,-.92,1.08,.76,.35,.68,'tugla'); m.box(0,-.96,1.1,.46,.14,.48,'sicak')
m.cyl(0,-.75,1.72,.16,.14,.85,8,'tugla'); m.cyl(0,-.75,2.55,.22,.22,.08,8,'temel')
for sx in(-.95,.95):
    for sy in(-1.0,1.0): m.box(sx,sy,.95,.12,.12,1.55,'cerceve')
m.box(0,0,2.52,2.6,2.7,.12,'kiremit',rx=.14)
m.box(0,-.62,.05,1.35,.55,.55,'ahsap')
m.done()
# Ici yesil cay dolu orgu sepet + cay cuvali kumesi
m=Model('sepet',14)
for x,y,r,h in((-.38,-.1,.32,.56),(.26,-.24,.28,.5),(-.05,.32,.3,.54)):
    m.cyl(x,y,-.05,r*.78,r,h,8,'ahsap')
    m.cyl(x,y,h-.08,r*.92,r*.28,.22,8,'yaprak')
m.cyl(.52,.22,-.05,.32,.18,.68,8,'tente2')
m.done()
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_yup=True,export_apply=True); print('OK',[(o.name,len(o.data.polygons)) for o in bpy.data.objects])
