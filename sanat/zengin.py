# Butun cevre yapilarini gercek ayrintiyla yeniden orer: kiremit kiremit cati, tas tas duvar, tahta tahta kaplama, pas, yosun, sarmasik + pisirilmis kose golgesi
# blender -b --factory-startup --python sanat/zengin.py -- public/models/zengin.glb [parca/adet]
import bpy, bmesh, sys, math, numpy as np
from mathutils import Vector as V, geometry, noise
out = sys.argv[sys.argv.index('--') + 1]; bpy.ops.wm.read_factory_settings(use_empty=True); R = np.random.default_rng(11); u = lambda a, b: R.uniform(a, b)
AD = 'cami cardak cit degirmen fabrika fici kayalik kev1 kev2 kev3 kev4 konak kopru kovan saman sandik semsiye serender tezgah yayla fener iskele kafes tasduvar tdirek dukkan ahir alimyeri cesme tarla odunluk kumes camasir citir yol_lamba bank firin sepet'.split(); K = {}
for f in ('cevre', 'koy', 'sade', 'tahta2', 'tahta', 'sokak'):
    once = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'public/models/{f}.glb')
    for o in set(bpy.data.objects) - once:
        n = o.name.split('.')[0]
        if n in AD and n not in K: K[n] = o
print('YOK', [n for n in AD if n not in K])
def lin(h): c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
P = {k: [lin(c) if isinstance(c, str) else c for c in v] for k, v in {'ahsap': ['#8b6544', '#9a7450', '#7a5638', '#a5825e', '#84786a'], 'ahsap_dik': ['#7f5b3d', '#916a48', '#6e4d33', '#8a7d6d'], 'guverte': ['#8c7a64', '#9b8b74', '#7b6a55', '#a59a86'], 'boyali': ['#5f8f86', '#6b9c92', '#557f78'], 'cerceve': ['#6a4b34', '#76553b', '#5d412d'], 'kapi': ['#8a5530', '#97633a', '#7b4a2a'],
  'tas': ['#8b867a', '#7a766d', '#9a9384', '#6c6a64', '#8f8570'], 'temel': ['#918c80', '#7f7b72', '#a19a8a', '#74716a'], 'tugla': ['#96503a', '#a65f45', '#824431', '#8d5a48'], 'parke': ['#7d7a72', '#8b877c', '#6d6b65'], 'kabuk': ['#5b4a3a', '#6a5643'], 'sac': ['#6f7678', '#7c8385', '#636a6d'], 'sac_mavi': ['#5a86a0', '#6792ab', '#4f7890'], 'sac_yesil': ['#5a8a6c', '#67977a', '#4f7b60'], 'sac_pas': ['#946247', '#a37053', '#81553e'], 'demir': ['#4d5154', '#575c5f'], 'beton': ['#a29d90', '#aea99b'],
  'porselen': ['#ded8c8', '#d3ccba'], 'kubbe': ['#6f8790', '#7c949c'], 'kapi2': ['#b9652f', '#a85826'], 'tente1': ['#a83e30', '#b54b3b'], 'tente2': ['#d9ccae', '#cdbf9f'], 'lahana': ['#5f8f62', '#7ba873', '#4f7d55'], 'misir': ['#7f9640', '#98ac4e', '#6d8237'], 'toprak': ['#57402c', '#654b34'], 'cicek': ['#c0739a', '#d08bb0', '#b45f88'], 'tabela': ['#2c6248', '#347054'], 'yaprak': ['#41702f', '#558a3a', '#6a9c44'], 'saman': ['#b8934a', '#c9a55a', '#a37f3c'], 'altin': ['#c99a3a', '#d8ac4c'], 'kirmizi': ['#a8382c', '#b54536'], 'bakir': ['#a8643e', '#b5724a'], 'halat': ['#a3906c'], 'cati': [np.array([.6] * 3)], 'duvar': [np.array([.62] * 3)]}.items()}
GEC = {'pencere', 'ampul', 'ampul2', 'sicak', 'fenerisik', 'cam2', 'bal', 'cam', 'far', 'stop', 'cay'}; CAT = {'kiremit', 'cati', 'sade_cati'}; DUV = {'duvar', 'siva', 'govde', 'sade_duvar'}; TAH = {'ahsap', 'ahsap_dik', 'guverte', 'boyali', 'cerceve', 'kapi', 'sade_ahsap'}; TAS = {'tas', 'temel', 'sade_tas', 'parke'}; SAC = {'sac', 'sac_mavi', 'sac_yesil', 'sac_pas'}
YOS = lin('#5c7034'); g3 = lambda p: math.sin(p[0] * 1.9 + p[2] * 1.3) * .5 + math.sin(p[1] * 2.3 - p[2] * 1.7 + 1) * .3 + math.sin(p[0] * 4.7 + p[1] * 3.9 + p[2] * 3.1) * .2
class M:
    def __init__(s): s.v, s.f, s.c, s.uv, s.m, s.ad = [], [], [], [], [], []
    def yuz(s, P, c, m='detay', n=None, uv=None):
        P = [V(p) for p in P]
        if n is not None and len(P) > 2 and (P[1] - P[0]).cross(P[2] - P[0]).dot(n) < 0: P.reverse(); c = c[::-1] if isinstance(c, list) else c; uv = uv[::-1] if uv else uv
        b = len(s.v); s.v += [tuple(p) for p in P]; s.f.append(tuple(range(b, b + len(P)))); s.c.append(c if isinstance(c, list) else [c] * len(P)); s.uv.append(uv or [(0, 0)] * len(P)); m in s.ad or s.ad.append(m); s.m.append(s.ad.index(m))
def rnk(p, i=None): return p[int(u(0, len(p))) if i is None else i % len(p)] * u(.8, 1.16)
def aralik(Q, v): # cokgenin v yuksekligindeki dolu araliklari
    X = []
    for i in range(len(Q)):
        (a, b), (c, d) = Q[i], Q[(i + 1) % len(Q)]
        if (b <= v) != (d <= v): X.append(a + (c - a) * (v - b) / (d - b))
    X.sort(); return [(X[i], X[i + 1]) for i in range(0, len(X) - 1, 2)]
def cikar(A, D, v0, v1): # acikliklari (pencere, kapi) araliktan dus
    for a, b, c, d in D:
        if d <= v0 + .02 or c >= v1 - .02: continue
        A = [t for x, y in A for t in ((x, min(y, a)), (max(x, b), y)) if t[1] - t[0] > .05]
    return A
def kaya(b, puruz, tohum, yosun=1., tut=0):
    m = M(); s = V((tohum * 7.3, tohum * 3.1, 0)); b.normal_update(); zt = [v.co.z for v in b.verts]; z0, z1 = min(zt), max(zt); Y = {v: v.normal * puruz * (noise.fractal(v.co * 1.1 / puruz * .22 + s, .8, 2.1, 4) * .9 + abs(noise.noise(v.co * .7 / puruz * .22 + s)) * 1.2 - .3) for v in b.verts}
    for v, d in Y.items(): v.co += d
    b.normal_update()
    for f in b.faces:
        N = f.normal; o = f.calc_center_median(); t = noise.noise(o * .5 / puruz * .2 + s); c = P['tas'][int((t * .5 + .5) * 4.9) % 5] * (.62 + .3 * u(0, 1)) * (1 + .22 * math.sin(o.z / puruz * 1.1 + t * 4)); h = (o.z - z0) / (z1 - z0); ys = max(0, min(1, (N.z - .35) * 2.2 + t * 1.2)) * yosun; YS = lin('#4a6328') * u(.6, 1.35); c = c * (1 - ys) + YS * ys; m.yuz([v.co for v in f.verts], [c * u(.92, 1.08) for _ in f.verts], 'detay', N)
        if ys > .6 and tut:
            for i in range(int(tut * f.calc_area()) + 1): q = o + V((u(-1, 1), u(-1, 1), 0)) * math.sqrt(f.calc_area()) * .5; d = V((u(-1, 1), u(-1, 1), u(.6, 1.6))).normalized(); k = d.cross(N).normalized(); l = u(.12, .26); g = lin(['#36551f', '#4d7429', '#6f9340'][int(u(0, 3))]); m.yuz([q, q + d * l * .5 + k * l * .2, q + d * l, q + d * l * .5 - k * l * .2], [g * .6, g, g * 1.3, g], 'detay', d + N)
    return m
def isle(o):
    if o.name.startswith('kayalik'): b = bmesh.new(); b.from_mesh(o.data); b.transform(o.matrix_world); bmesh.ops.remove_doubles(b, verts=b.verts, dist=.01); bmesh.ops.triangulate(b, faces=b.faces); bmesh.ops.subdivide_edges(b, edges=[e for e in b.edges if e.calc_length() > .5], cuts=2, use_grid_fill=True); bmesh.ops.triangulate(b, faces=b.faces); return bitir(kaya(b, .32, 1, 1., 16), 'kayalik')
    m = M(); G = {}; me = o.data; W = o.matrix_world
    for pi, mt in enumerate(me.materials):
        b = bmesh.new(); b.from_mesh(me); b.transform(W); bmesh.ops.delete(b, geom=[f for f in b.faces if f.material_index != pi], context='FACES'); n = mt.name.split('.')[0]; uvl = b.loops.layers.uv.active; F = G.setdefault(n, [])
        if n == 'pencere': # buyuk camlar tek parca alinir, bolmeli yapilir
            q = b.copy(); bmesh.ops.remove_doubles(q, verts=q.verts, dist=.002); bmesh.ops.dissolve_limit(q, angle_limit=.02, verts=q.verts, edges=q.edges); q.normal_update()
            for f in q.faces:
                e = [x.calc_length() for x in f.edges]
                if len(f.verts) == 4 and min(e) > .85 and max(e) > 1.7:
                    F.append(([v.co.copy() for v in f.verts], f.normal.copy(), None)); c = f.calc_center_median(); bmesh.ops.delete(b, geom=[g for g in b.faces if abs(g.normal.dot(f.normal)) > .98 and (g.calc_center_median() - c).length < max(e) * .5 and abs((g.calc_center_median() - c).dot(f.normal)) < .02], context='FACES')
            q.free()
        if n in GEC: F += [([l.vert.co.copy() for l in f.loops], f.normal.copy(), [tuple(l[uvl].uv) if uvl else (0, 0) for l in f.loops]) for f in b.faces]
        else: bmesh.ops.remove_doubles(b, verts=b.verts, dist=.002); bmesh.ops.dissolve_limit(b, angle_limit=.02, verts=b.verts, edges=b.edges); b.normal_update(); F += [([v.co.copy() for v in f.verts], f.normal.copy(), None) for f in b.faces]
        b.free()
    AC = [(p, n) for t in ('pencere', 'cam2', 'sicak', 'kapi') for p, n, _ in G.get(t, []) if len(p) > 2]; zt = max((q.z for F in G.values() for p, _, _ in F for q in p), default=1)
    for n, F in G.items():
        for p, N, uv in F:
            if N.length < .5 or len(p) < 3: continue
            if n in GEC and uv is not None: m.yuz(p, np.ones(3), n, N, uv); continue
            H = V((0, 0, 1)).cross(N); 
            if H.length < .12: e = max(range(len(p)), key=lambda i: (p[(i + 1) % len(p)] - p[i]).length); H = p[(e + 1) % len(p)] - p[e]; H -= N * H.dot(N)
            H.normalize(); T = N.cross(H); O = p[0]; Q = [((q - O).dot(H), (q - O).dot(T)) for q in p]; a0, a1, b0, b1 = min(q[0] for q in Q), max(q[0] for q in Q), min(q[1] for q in Q), max(q[1] for q in Q); w, h = a1 - a0, b1 - b0; W3 = lambda x, y, z=0: O + H * x + T * y + N * z; tepe = abs(N.z) > .9; tur = n; mt = n if n in CAT | DUV else 'detay'; mt = {'sade_cati': 'cati', 'siva': 'duvar', 'sade_duvar': 'duvar'}.get(mt, mt)
            pal = P['cati'] if n in CAT else P['duvar'] if n in DUV else P.get({'sade_ahsap': 'ahsap', 'sade_tas': 'temel'}.get(n, n), P['demir'])
            def kose(q, c, eski=1.): # islak dip, yosun, akinti
                z = q.z; k = 1 - .3 * max(0, 1 - z / 1.1) ** 1.5 * eski; y = max(0, min(1, (g3(q) - .25) * 1.7 + .5 * max(0, 1 - z / .7))) * eski * (.65 if N.z > .2 else .4); return c * k * (1 - y) + YOS * float(np.mean(c) / .13 if mt != 'detay' else 1) * y * min(1, .8)
            def duz(P2, c, mat=mt): # oldugu gibi, hafif renk oynamasi
                for t in geometry.tessellate_polygon([P2]) if len(P2) > 4 else [range(len(P2))]: q = [P2[i] for i in t]; m.yuz(q, [kose(k, c, .5) for k in q], mat, N)
            def tug(x0, x1, y0, y1, d, ic, c, eg=0, es=.8): # one cikan, kenari pahli parca
                x0, x1, y0, y1 = x0 + .012, x1 - .012, y0 + .012, y1 - .012
                if x1 - x0 < .03 or y1 - y0 < .03: return
                A = [W3(x0, y0), W3(x1, y0), W3(x1, y1), W3(x0, y1)]; ii = min(ic, (x1 - x0) * .3, (y1 - y0) * .3); B = [W3(x0 + ii, y0 + ii, d + eg), W3(x1 - ii, y0 + ii, d + eg), W3(x1 - ii, y1 - ii, d), W3(x0 + ii, y1 - ii, d)]; m.yuz(B, [kose(q, c * k, es) for q, k in zip(B, (.92, .95, 1.06, 1.03))], mt, N)
                or_ = sum(B, V()) / 4 - N * .3
                for i in range(4): j = (i + 1) % 4; q = [A[i], A[j], B[j], B[i]]; nn = (sum(q, V()) / 4 - or_); m.yuz(q, [c * .5, c * .5, c * .85, c * .85], mt, nn)
            D = []
            if n not in CAT:
                for ap, an in AC:
                    if abs(an.dot(N)) > .95 and n != 'kapi':
                        e = [(q - O).dot(N) for q in ap]
                        if -.12 < min(e) and max(e) < .35: s = [((q - O).dot(H), (q - O).dot(T)) for q in ap]; D.append((min(q[0] for q in s) - .1, max(q[0] for q in s) + .1, min(q[1] for q in s) - .1, max(q[1] for q in s) + .1))
            if n == 'pencere':
                nx, ny = max(2, round(w / .62)), max(2, round(h / .55)); L4 = lambda a, b: (p[0].lerp(p[1], a)).lerp(p[3].lerp(p[2], a), b); S1 = (p[1] - p[0]).normalized(); S2 = (p[3] - p[0]).normalized()
                for i in range(nx):
                    for j in range(ny): x = .03 + .15 * ((i * 3 + j * 5) % 4) / 4; m.yuz([L4(i / nx, j / ny), L4((i + 1) / nx, j / ny), L4((i + 1) / nx, (j + 1) / ny), L4(i / nx, (j + 1) / ny)], np.ones(3), 'pencere', N, [(x, .3), (x + .05, .3), (x + .05, .75), (x, .75)])
                for i in range(nx + 1): a, b = L4(i / nx, 0) + N * .04, L4(i / nx, 1) + N * .04; m.yuz([a - S1 * .045, a + S1 * .045, b + S1 * .045, b - S1 * .045], P['demir'][0] * .6, 'detay', N)
                for j in range(ny + 1): a, b = L4(0, j / ny) + N * .045, L4(1, j / ny) + N * .045; m.yuz([a - S2 * .04, b - S2 * .04, b + S2 * .04, a + S2 * .04], P['demir'][0] * .6, 'detay', N)
                continue
            if n in CAT and min(w, h) > .3 and N.z > .15:
                duz(p, pal[0] * .3); ns = max(1, round(h / .4)); dh = h / ns
                for j in range(ns):
                    y0 = b0 + j * dh
                    for x0, x1 in aralik(Q, y0 + dh * .5):
                        nt = max(1, round((x1 - x0) / .36)); dw = (x1 - x0) / nt
                        for i in range(nt):
                            if u(0, 1) < .012: continue
                            c = pal[0] * u(.7, 1.22) * np.array([1, u(.92, 1.05), u(.88, 1.06)]) * (.55 if u(0, 1) < .05 else 1); x = x0 + i * dw; kay = u(-.02, .02); z1, z0 = .115 + u(-.012, .02), .05; S = [(0, 0), (.24, .75), (.5, 1), (.76, .75), (1, 0)]; al = [W3(x + dw * a, y0 - .05 + kay, z1 * k * .62 + .035) for a, k in S]; us = [W3(x + dw * a, y0 + dh * 1.02, z0 * k + .008) for a, k in S]
                            for q in range(4): r = [al[q], al[q + 1], us[q + 1], us[q]]; t = (.62, 1.05, .98, .55)[q]; m.yuz(r, [kose(r[0], c * t), kose(r[1], c * t * 1.05), kose(r[2], c * t * .72), kose(r[3], c * t * .66)], mt, N + H * (.5 * (q - 1.5)))
                            m.yuz([al[0], al[1], al[2], al[3], al[4]], c * .45, mt, -T)
            elif n in TAS | {'tugla'} and min(w, h) > .3 and w * h > .22 and len(p) < 9:
                duz(p, pal[0] * .32); tg = n == 'tugla'; ns = max(1, round(h / (.2 if tg else .36))); dh = h / ns
                for j in range(ns):
                    y0 = b0 + j * dh
                    for x0, x1 in cikar(aralik(Q, y0 + dh * .5), D, y0, y0 + dh):
                        x = x0
                        while x < x1 - .04:
                            b = u(.4, .46) if tg else u(.32, .78); b = x1 - x if x1 - x - b < .16 else b; dy = 0 if tg else u(-.025, .025); tug(x, x + b, y0 + dy, y0 + dh + dy, .035 if tg else u(.05, .1), .02 if tg else .05, rnk(pal)); x += b
            elif n in TAH and min(w, h) > .34 and w * h > .2 and len(p) < 9:
                duz(p, pal[0] * .3); dik = n in ('ahsap_dik', 'kapi') and not tepe
                if dik or (tepe and h > w): H, T = T, -H; Q = [(y, -x) for x, y in Q]; D = [(c, d, -b, -a) for a, b, c, d in D]; b0, b1 = min(q[1] for q in Q), max(q[1] for q in Q); h = b1 - b0
                ns = max(1, round(h / .235)); dh = h / ns
                for j in range(ns):
                    y0 = b0 + j * dh; e = u(.0, .02)
                    for x0, x1 in cikar(aralik(Q, y0 + dh * .5), D, y0, y0 + dh):
                        x = x0
                        while x < x1 - .02:
                            b = u(1.4, 3.2); b = x1 - x if x1 - x - b < .5 else b; c = rnk(pal); s = max(1, int(b / .8))
                            for i in range(s): tug(x + b * i / s - (.012 if i else 0), x + b * (i + 1) / s + (.012 if i < s - 1 else 0), y0, y0 + dh, .03 + e, .012, c * u(.93, 1.07), .012 if not dik else 0)
                            x += b
            elif n in SAC and min(w, h) > .3:
                ns = max(2, round(w / .2)); dw = w / ns; sat = max(1, round(h / 1.1)); Qs = [(y, x) for x, y in Q]
                for i in range(ns):
                    x0 = a0 + i * dw; 
                    for y0, y1 in cikar(aralik(Qs, x0 + dw / 2), [(c, d, a, b) for a, b, c, d in D], x0, x0 + dw):
                        for j in range(sat):
                            c = pal[(i // 4 + j * 2) % len(pal)] * (.95 + .1 * (((i // 4) * 7 + j * 5) % 3) / 2); ya, yb = y0 + (y1 - y0) * j / sat, y0 + (y1 - y0) * (j + 1) / sat; pas = lambda q: kose(q, c * (1 - k) + lin('#7d4a2c') * k, .4) if (k := max(0, min(.8, g3(q * 1.7) * 1.4 - .1))) else kose(q, c, .4)
                            for a, b, za, zb, t in ((x0, x0 + dw * .5, .0, .055, .8), (x0 + dw * .5, x0 + dw, .055, .0, 1.1)): q = [W3(a, ya, za + .03), W3(b, ya, zb + .03), W3(b, yb, zb + .012), W3(a, yb, za + .012)]; m.yuz(q, [pas(k) * t for k in q], 'detay', N)
            elif (n in DUV or n == 'beton') and min(w, h) > .4 and len(p) < 7:
                duz(p, pal[0]*.9); nx, ny = max(1, round(w / .3)), max(1, round(h / .3)); 
                for j in range(ny):
                    y0, y1 = b0 + h * j / ny, b0 + h * (j + 1) / ny
                    for x0, x1 in cikar(aralik(Q, (y0 + y1) / 2), D, y0, y1):
                        k = max(1, round((x1 - x0) / .3))
                        for i in range(k):
                            q = [W3(x0 + (x1 - x0) * a / k, y, .012) for a, y in ((i, y0), (i + 1, y0), (i + 1, y1), (i, y1))]; ort = sum(q, V()) / 4; boz = g3(ort * 1.35 + V((3.1, 1.7, .4)))
                            if boz > .62 and n != 'beton': # sivasi dokulmus, tugla/tas gorunur
                                for r in range(2): tug(x0 + (x1 - x0) * i / k, x0 + (x1 - x0) * (i + 1) / k, y0 + (y1 - y0) * r / 2, y0 + (y1 - y0) * (r + 1) / 2, .02, .02, np.array([.42, .27, .2]) * u(.75, 1.15))
                                continue
                            m.yuz(q, [kose(z, pal[0] * (.9 + .13 * math.sin(z.x * 3.1 + z.y * 2.3) * math.sin(z.z * 1.3 + z.x * 7) - .16 * max(0, math.sin(z.x * 9 + z.y * 11) - .55) * min(1, max(0, (z.z % 2.6) / 2.6))), .9) for z in q], mt, N)
            elif n == 'saman' and w * h > .02:
                duz(p, pal[0] * .55)
                for i in range(int(min(260, 60 * w * h + 6))):
                    q = p[0].lerp(p[1], u(0, 1)).lerp(p[-1], u(0, 1)) + N * u(.0, .05); a = -T + H * u(-.5, .5) + N * u(.0, .35); a.normalize(); s = a.cross(N).normalized() * .022; b = u(.22, .42); c = rnk(pal); m.yuz([q - s, q + s, q + s * .4 + a * b, q - s * .4 + a * b], [c * .8, c * .8, c * 1.2, c * 1.2], 'detay', N)
            else:
                c = rnk(pal); 
                if n == 'kapi' and min(w, h) < .34 or n == 'cerceve': c = c * u(.85, 1.15)
                duz(p, c)
    # sarmasik ve dipteki otlar
    if o.name.split('.')[0] in ('kev1', 'kev2', 'konak', 'degirmen', 'tasduvar', 'dukkan', 'ahir', 'fabrika', 'yayla'):
        XY = [q for t in ('duvar', 'siva', 'tas', 'temel', 'tugla', 'ahsap', 'ahsap_dik', 'sac', 'govde') for p, N, _ in G.get(t, []) if abs(N.z) < .2 for q in [(p, N)]]; XY = [(p, N) for p, N in XY if max((a - b).length for a in p for b in p) > 1.6]
        for t in range(min(3, len(XY))):
            p, N = XY[int(u(0, len(XY)))]; H = V((0, 0, 1)).cross(N).normalized(); xs = [q.dot(H) for q in p]; z0, z1 = min(q.z for q in p), max(q.z for q in p); kx = xs.index(min(xs) if u(0, 1) > .5 else max(xs)); O = p[kx]; sg = 1 if xs[kx] == min(xs) else -1; yk = min(3.2, (z1 - z0) * u(.6, 1.)); en = min(1.5, (max(xs) - min(xs)) * .45); YP = [lin(c) for c in ('#2d4f22', '#3f6a2b', '#577f35', '#739442')]
            for i in range(230):
                z = yk * R.random() ** .8; x = en * (1 - z / yk) ** .7 * R.random(); q = O + H * sg * x; q = V((q.x, q.y, z0 + z)) + N * u(.05, .13)
                if any(abs(an.dot(N)) > .95 and min(a.dot(H) for a in ap) - .08 < q.dot(H) < max(a.dot(H) for a in ap) + .08 and min(a.z for a in ap) - .05 < q.z < max(a.z for a in ap) + .05 for ap, an in AC): continue
                a = u(0, 6.28); d = (H * math.cos(a) + V((0, 0, 1)) * math.sin(a) + N * u(0, .7)).normalized(); s = d.cross(N).normalized(); b = u(.1, .19); c = rnk(YP, int(u(0, 2.2) + z / yk * 2)); m.yuz([q, q + d * b * .5 + s * b * .4 + N * .03, q + d * b, q + d * b * .5 - s * b * .4 + N * .03], [c * .7, c, c * 1.25, c], 'detay', N)
    return bitir(m, o.name.split('.')[0])
def bitir(m, ad):
    ad = 'Z_' + ad; me = bpy.data.meshes.new(ad); me.from_pydata(m.v, [], m.f); me.polygons.foreach_set('material_index', m.m)
    for a in m.ad: me.materials.append(bpy.data.materials.get('z:' + a) or bpy.data.materials.new('z:' + a))
    uvl = me.uv_layers.new(name='uv'); uvl.data.foreach_set('uv', np.array([t for q in m.uv for t in q], 'f').ravel()); cl = np.array([t for q in m.c for t in q], 'f'); b = bpy.data.objects.new(ad, me); bpy.context.scene.collection.objects.link(b); return b, cl
S = bpy.context.scene; S.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences
try: pr.compute_device_type = 'OPTIX'; pr.get_devices(); [setattr(d, 'use', d.type != 'CPU') for d in pr.devices]; S.cycles.device = 'GPU'
except Exception: pass
S.cycles.samples = 24; S.world = bpy.data.worlds.new('w'); S.world.light_settings.distance = 1.6
bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, 0)); zem = bpy.context.object; Z = []
for o in bpy.data.objects:
    if o != zem: o.hide_render = True
def cakil(i):
    b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=3, radius=1); kes = [(V(R.normal(size=3)).normalized(), u(.55, .85)) for _ in range(9)]
    for v in b.verts:
        for k, d in kes: t = v.co.dot(k); v.co -= k * max(0, t - d) * .92
        v.co.z *= .78
    return bitir(kaya(b, .085, i + 3, .3), f'tas{i}')
for n in AD + ['tas0', 'tas1', 'tas2', 'tas3']:
    if n not in K and n[:3] != 'tas': continue
    b, cl = cakil(int(n[3])) if n not in K else isle(K[n]); a = b.data.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER'); b.data.color_attributes.active_color = a; b.data.color_attributes.render_color_index = 0; bpy.ops.object.select_all(action='DESELECT'); b.select_set(True); bpy.context.view_layer.objects.active = b
    for mt in b.data.materials: mt.use_nodes = True
    zem.hide_render = n in ('tas0', 'tas1', 'tas2', 'tas3'); zem.location.z = min(0, min(v.co.z for v in b.data.vertices)) if n in ('iskele', 'kopru') else 0
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); ao = np.empty(len(cl) * 4, 'f'); a.data.foreach_get('color', ao); ao = ao.reshape(-1, 4)[:, :1]; isik = np.zeros(len(cl), bool); s = 0
    for q in b.data.polygons: isik[q.loop_start:q.loop_start + q.loop_total] = b.data.materials[q.material_index].name[2:] in GEC
    k = np.clip(.16 + .95 * ao ** 1.15, 0, 1); k[isik] = 1; a.data.foreach_set('color', np.c_[np.clip(cl * k, 0, 1), np.ones(len(cl))].astype('f').ravel()); b.hide_render = True; Z.append(b); print('ZENGIN', n, len(b.data.polygons), round(float(ao.mean()), 2))
bpy.ops.object.select_all(action='DESELECT')
for b in Z: b.hide_render = False; b.select_set(True)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, use_selection=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_normals=True); print('BITTI')
