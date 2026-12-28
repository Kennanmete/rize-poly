# Zemin dokulari: gercek ot, yaprak, cakil ve kaya modelleri tepeden cekilir; kenarlari kusursuz tekrar eder
# blender -b --factory-startup --python sanat/zemin.py -- cikti  cim|orman|toprak|kaya
import sys, os; sys.path.insert(0, 'sanat'); AD = sys.argv[-1]; sys.argv = sys.argv[:-1] + ['zemin']
exec(open('sanat/bitki.py', encoding='utf8').read()); sys.stdout.flush()
P = {'cim': 2.4, 'orman': 2.4, 'toprak': 1.6, 'kaya': 2.4}[AD]; o = Orgu({'cim': 5, 'orman': 6, 'toprak': 7, 'kaya': 8}[AD]); G = lambda x, y, f=1: sum(math.sin(2 * PI * (a * x + b * y) / P + c) * w for a, b, c, w in ((1, 0, 1, .5), (0, 1, 2, .5), (1, 1, .5, .4), (2, -1, 3, .35), (1, 3, 4, .3), (-3, 2, 5, .25)))
def tas(o, p, r, c, bas=.6, n=8):
    V, F, C, N = [], [], [], []; x = nz(np.array([o.u(-1, 1), o.u(-1, 1), 0])); m = 5; kes = [(o.yon(), o.u(.62, .95)) for _ in range(7)]
    for j in range(m + 1):
        for i in range(n):
            a = j / m * PI; b = i / n * 2 * PI; w = np.array([math.sin(a) * math.cos(b), math.sin(a) * math.sin(b), math.cos(a)]); q = w.copy()
            for k, s in kes: t = q @ k; q = q - k * max(0, t - s)
            q = q * [1.15, .85, bas]; V.append(p + r * np.array([q[0] * x[0] - q[1] * x[1], q[0] * x[1] + q[1] * x[0], q[2]])); N.append(nz(q * [1, 1, 1 / bas ** 2])); C.append(c * (.7 + .45 * (q[2] + .5)))
    for j in range(m):
        for i in range(n): F.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
    o.ekle(V, F, C, N)
yk = np.array([0, 0, 1.])
def zem(c0, c1, eng):
    n = 60; V, C, N, F = [], [], [], []
    for j in range(n + 1):
        for i in range(n + 1): x, y = i / n * P, j / n * P; g = G(x, y); V.append((x, y, eng * g - .02)); C.append(kar(c0, c1, g * .4 + .5 + .25 * math.sin(((i * 71) % n + (j * 37) % n) * 1.7))); N.append(yk)
    for j in range(n):
        for i in range(n): a = j * (n + 1) + i; F.append((a, a + 1, a + n + 2, a + n + 1))
    o.ekle(V, F, C, N)
if AD in ('cim', 'orman'):
    cm = AD == 'cim'; zem(hexc('#16240f'), hexc('#223315'), .01); D, U, Y = hexc('#1c3014'), hexc('#7e9847' if cm else '#5f7d3a'), hexc('#a3965a')
    for i in range(15000 if cm else 5500):
        x, y = o.u(0, P), o.u(0, P); g = G(x, y); a = 1.2 * G(y, x) + o.u(-1.5, 1.5); b = o.u(.05, .1) * (1 + .2 * g); u = kar(U, Y, o.u(-.5, .45) - g * .22) * o.u(.72, 1.18); o.tel(np.array([x, y, 0]), np.array([math.cos(a), math.sin(a), 0]), b, .0062 * o.u(.8, 1.3), D * o.u(.7, 1.2), u, o.u(.7, 1.15), yk, 3)
    for i in range(700 if cm else 1500): # yonca + yer yapraklari
        x, y = o.u(0, P), o.u(0, P); 
        if cm and G(x, y) < .1 and o.u(0, 1) < .7: continue
        c = kar(hexc('#2a4a20'), hexc('#6d9042'), o.u(0, 1)); a = o.u(0, 6.28); r = o.u(.022, .036); q = np.array([x, y, o.u(.03, .06)])
        for t in range(3): d = np.array([math.cos(a + t * 2.09), math.sin(a + t * 2.09), .1]); o.yap(q, d, yk, r, r * .42, c, yk, c * 1.3)
    if not cm:
        for i in range(5200): # dokulmus yapraklar
            x, y = o.u(0, P), o.u(0, P); c = hexc(['#5e4527', '#7a5c33', '#4a3520', '#8a7040', '#5d5a2e'][i % 5]) * o.u(.6, 1.15); a = o.u(0, 6.28); r = o.u(.035, .065); o.yap(np.array([x, y, o.u(.0, .03)]), np.array([math.cos(a), math.sin(a), o.u(-.2, .3)]), nz(yk + o.yon() * .5), r, r * .3, c, yk, c * 1.2)
        for i in range(90): x, y, a, l = o.u(0, P), o.u(0, P), o.u(0, 6.28), o.u(.05, .16); o.tup([x, y, .03], [x + math.cos(a) * l, y + math.sin(a) * l, .035], .005, .003, hexc('#4d3b2a'))
elif AD == 'toprak':
    zem(hexc('#54412b'), hexc('#6f5839'), .012)
    for i in range(2600): x, y = o.u(0, P), o.u(0, P); r = o.u(.006, .02) * (1.6 if o.u(0, 1) < .06 else 1); tas(o, np.array([x, y, -.012]), r, kar(hexc('#5f4a31'), hexc('#8f8168'), o.u(0, 1)) * o.u(.75, 1.15), .6, 6)
    for i in range(500):
        x, y = o.u(0, P), o.u(0, P)
        if G(x, y) > .2: a = o.u(0, 6.28); o.tel(np.array([x, y, -.01]), np.array([math.cos(a), math.sin(a), 0]), o.u(.03, .06), .005, hexc('#24371a'), hexc('#7f8f47') * o.u(.7, 1.1), 1., yk, 3)
else:
    zem(hexc('#23221e'), hexc('#2c2b26'), .0); KR = ['#6f6c62', '#5f5e58', '#7d776a', '#55564f', '#696355']
    for i in range(520): x, y = o.u(0, P), o.u(0, P); r = .05 + .13 * o.R.random() ** 2.2; tas(o, np.array([x, y, -.03 + o.u(0, .05)]), r, hexc(KR[i % 5]) * o.u(.7, 1.12), .75, 9)
    for i in range(6500):
        x, y = o.u(0, P), o.u(0, P)
        if G(x, y) > .25: a = o.u(0, 6.28); c = kar(hexc('#2b3d1a'), hexc('#6e7f3a'), o.u(0, 1)); o.yap(np.array([x, y, o.u(.07, .13)]), np.array([math.cos(a), math.sin(a), .4]), yk, .022, .008, c, yk, c * 1.25)
# kenar tekrarı: tum orgu 9 kopya, disarida kalan atilir
V = np.array(o.V); F = o.F; C = np.array(o.C); N = np.array(o.N); FF = {}; 
for f in F: FF.setdefault(len(f), []).append(f)
YON = [(1, 0, 0), (0, 1, 0), (0, 0, 1)]; MR, MN = malz('renk'), malz('yuz')
for dx in (-P, 0, P):
    for dy in (-P, 0, P):
        W2 = V + [dx, dy, 0]; ic = ((W2[:, 0] > -.2) & (W2[:, 0] < P + .2) & (W2[:, 1] > -.2) & (W2[:, 1] < P + .2)); q = Orgu(0); yeni = np.cumsum(ic) - 1; q.V = W2[ic]; q.C = C[ic]; q.N = N[ic]
        for k, fs in FF.items(): fs = np.array(fs); s = ic[fs].all(1); q.F += [tuple(t) for t in yeni[fs[s]].tolist()]
        if len(q.F): b = orgula(q)
A = bpy.data.objects.new('hep', b.data); obs = [x for x in S.collection.objects if x.name.startswith('b')]
cam.location = (P / 2, P / 2, 10); cam.rotation_euler = (0, 0, 0); cd.ortho_scale = P; S.render.film_transparent = False; S.render.resolution_x = S.render.resolution_y = 1024
for m, ek, vt, n in ((MR, '_r', 'Standard', 64), (MN, '_n', 'Raw', 16)):
    for x in obs: x.data.materials[0] = m
    S.view_settings.view_transform = vt; S.cycles.samples = n; S.render.filepath = os.path.join(CIK, 'z_' + AD + ek + '.png'); bpy.ops.render.render(write_still=True)
print('ZEMIN', AD, len(F))
