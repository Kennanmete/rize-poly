# blender -b --factory-startup --python sanat/cay_doku.py -- public/doku
import sys, os, math
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import bitki as b

o = b.Orgu(5347)
up = np.array([0., 0., 1.])
size = .38
base = b.hexc('#284916')
o.ekle([(x,y,-.04) for x,y in [(-1,-1),(1,-1),(1,1),(-1,1)]],
       [(0,1,2,3)], [base]*4, [up]*4)
# Sınırdaki dalları öteki kenara da taşı.
for i in range(470):
    x, y = o.R.uniform(-size/2, size/2, 2)
    z = o.u(-.014,.008)
    a = o.u(0, math.tau)
    green = b.kar(b.hexc('#3d7420'), b.hexc('#91bb38'), o.u(.12,.92))
    start = len(o.V)
    face = len(o.F)
    for j in range(5):
        a += 2.4
        direction = b.nz(np.array([math.cos(a), math.sin(a), o.u(.15,.85)]))
        c = green * (.7 + .12*j)
        o.yap(np.array([x,y,z+.003*j]), direction, up, o.u(.018,.033),
              o.u(.005,.009), c, up, c*1.35)
    points = np.array(o.V[start:])
    faces = np.array(o.F[face:])-start
    colors, normals = o.C[start:], o.N[start:]
    for dx in (-size,0,size):
        for dy in (-size,0,size):
            if (dx or dy) and max(abs(x+dx),abs(y+dy)) < size/2+.075:
                o.ekle(points+[dx,dy,0], faces.tolist(), colors, normals)

b.YON = np.eye(3)
b.MR, b.MN = b.malz('renk'), b.malz('yuz')
b.cam.location = (0,0,2)
b.cam.rotation_euler = (0,0,0)
b.cd.ortho_scale = size
b.cek(b.orgula(o), 'cay_yaprak', 256, 256, 64)
