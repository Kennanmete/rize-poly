# Bitkiler: gercek dal + yaprak modelleri, oyunun kamera acisindan renk ve yuzey yonu olarak cikarilir
# blender -b --factory-startup --python sanat/bitki.py -- cikti_klasoru [isim suzgeci]
import bpy, sys, math, os, json
import numpy as np
ar = sys.argv[sys.argv.index('--') + 1:]; CIK = ar[0]; SUZ = ar[1] if len(ar) > 1 else ''
PI = math.pi; PIT = .615; SP, CP = math.sin(PIT), math.cos(PIT)
nz = lambda v: v / (np.linalg.norm(v) + 1e-9)
def hexc(h): h = h.lstrip('#'); c = np.array([int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def kar(a, b, t): return a + (b - a) * min(1, max(0, t))

class Orgu:
    def __init__(o, tohum): o.V, o.F, o.C, o.N, o.R = [], [], [], [], np.random.default_rng(tohum)
    def u(o, a, b): return o.R.uniform(a, b)
    def yon(o): return nz(o.R.normal(size=3))
    def ekle(o, P, F, C, N):
        b = len(o.V); o.V += [tuple(p) for p in P]; o.F += [tuple(i + b for i in f) for f in F]; o.C += [tuple(c) for c in C]; o.N += [tuple(n) for n in N]
    def tup(o, a, b, r0, r1, c0, c1=None, n=6):
        c1 = c0 if c1 is None else c1; a, b = np.array(a, float), np.array(b, float); z = nz(b - a); x = nz(np.cross(z, [.31, .95, .1])); y = np.cross(z, x); P, C, N = [], [], []
        for q, r, c in ((a, r0, c0), (b, r1, c1)):
            for i in range(n):
                t = i / n * 2 * PI; w = x * math.cos(t) + y * math.sin(t); P.append(q + w * r); C.append(c * (.75 + .5 * ((i * 7) % 5) / 4)); N.append(w)
        o.ekle(P, [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)], C, N)
    # tek yaprak: ortadan katli baklava; ust yuzu n yonunde
    def yap(o, p, d, n, L, w, c, kr, uc=None, kat=.25):
        d = nz(d); s = nz(np.cross(d, n)); n = np.cross(s, d); uc = c if uc is None else uc; m = p + d * L * .45
        P = [p, m + s * w + n * w * kat, p + d * L - n * L * .12, m - s * w + n * w * kat, m]; k = nz(n * .5 + kr * .8)
        o.ekle(P, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], [c * .8, c, uc, c, c * .9], [nz(k + s * .25), nz(k + s * .35), k, nz(k - s * .35), k])
    # cimen teli: kivrik serit
    def tel(o, p, d, L, w, dip, uc, egil, kr, n=4):
        d = nz(d); y = nz(np.array([d[0], d[1], 0]) + 1e-4); s = nz(np.cross([0, 0, 1], y)); P, C, N = [], [], []
        for i in range(n + 1):
            t = i / n; q = p + np.array([0, 0, 1]) * L * t * (1 - .35 * egil * t) + y * L * egil * t * t; ww = w * (1 - t) ** .7 + w * .12
            for sg in (-1, 1): P.append(q + s * ww * sg); C.append(kar(dip, uc, t ** 1.2)); N.append(nz(kr * .7 + s * sg * .5 + np.array([0, -.2, .5])))
        o.ekle(P, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)], C, N); return q
    def top(o, p, r, c, kr=None, n=6, bas=1.0, uc=None):
        P, C, N, F = [], [], [], []; m = 4
        for j in range(m + 1):
            a = j / m * PI
            for i in range(n):
                b = i / n * 2 * PI + j * .4; w = np.array([math.sin(a) * math.cos(b), math.sin(a) * math.sin(b), math.cos(a)]); P.append(p + w * r * np.array([1, 1, bas])); C.append(kar(c, c if uc is None else uc, w[2] * .5 + .5)); N.append(nz(w + (0 if kr is None else kr)))
        for j in range(m):
            for i in range(n): F.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
        o.ekle(P, F, C, N)

def ladin(o, h=1.75, g=.5, sik=30, koyu='#16301d', acik='#4f7a42', uc='#86a04f', dus=.34):
    K, A, U = hexc(koyu), hexc(acik), hexc(uc); T = hexc('#4b382a'); o.tup([0, 0, -.03], [0, 0, h * .55], .042, .022, T * .8, T); o.tup([0, 0, h * .55], [0, 0, h], .022, .003, T, T)
    for i in range(sik):
        t = i / (sik - 1); y = .17 + (h - .2) * t ** .93; n = 8 if t < .75 else 5; of = o.u(0, 6.28); boy = (g * (1 - t) ** .82 + .035)
        for j in range(n):
            a = of + j / n * 2 * PI + o.u(-.25, .25); L = boy * o.u(.68, 1.12); d = np.array([math.cos(a), math.sin(a), 0]); yn = np.array([-d[1], d[0], 0]); dr = dus * o.u(.75, 1.25) * (1 - t * .8)
            if o.u(0, 1) < .06: continue
            nok = lambda u: np.array([0, 0, y]) + d * L * u + np.array([0, 0, 1]) * L * (.12 * u - dr * 1.9 * u * u + dr * 1.15 * u ** 4 + t * .55 * u)
            for s in range(4): o.tup(nok(s / 4), nok((s + 1) / 4), .009 * (1 - s / 5), .009 * (1 - (s + 1) / 5), T * .6, n=4)
            m = max(3, int(L / .02)); tn = o.u(.8, 1.18)
            for s in range(m):
                u = (s + .6) / m; p = nok(u); ile = nz(nok(min(1, u + .05)) - nok(u - .05)); kr = nz(d * .8 + np.array([0, 0, .75])); w = (.115 * (1 - u) ** .6 + .035) * (.55 + boy * 1.1)
                for sg in (-1, 1):
                    r = nz(ile * o.u(.6, 1.1) + yn * sg * o.u(.7, 1.1) + np.array([0, 0, o.u(-.5, .05)])); c = kar(K, A, u * .75 + o.u(-.2, .3)) * tn
                    o.yap(p, r, np.array([0, 0, 1.]) + d * .3, w * o.u(.8, 1.2), .0125, c, kr, kar(c, U, .25 + u * .6 * o.u(.3, 1)))
                if s % 2 == 0: o.yap(p, nz(np.array([0, 0, -1.]) + ile * .5 + o.yon() * .3), d, .05 * o.u(.7, 1.3), .011, K * o.u(.7, 1.1), nz(d + np.array([0, 0, -.2])))
            p = nok(1.); o.yap(p - ile * .02, ile, np.array([0, 0, 1.]), .06, .013, A * tn, kr, U)
    o.yap(np.array([0, 0, h - .05]), np.array([0, 0, 1.]), np.array([0, -1., 0]), .1, .012, A, np.array([0, -.5, .6]), U)

# dallanan agac: iskelet once, yapraklar uc dallarda kume kume
def agac(o, govde=.42, kol=4, dal=(.34, .24, .16), aci=(.62, .75, .8), yay=1.0, dik=.35, r0=.05, yb=.05, yn=15, dag=.085, koyu='#1d3a1a', acik='#5f8a35', uc='#a3b552', kabuk='#5b4a3a', bosluk=.1, cicek=None, cy=.0, eg=.08):
    K, A, U, T = hexc(koyu), hexc(acik), hexc(uc), hexc(kabuk); UC = []; e = np.array([o.u(-eg, eg), o.u(-eg, eg), govde]); a = np.zeros(3) - [0, 0, .03]
    m = e * .5 + [o.u(-.02, .02), o.u(-.02, .02), 0]; o.tup(a, m, r0 * 1.25, r0 * .95, T * .75, T); o.tup(m, e, r0 * .95, r0 * .8, T, T)
    for i in range(5): t = i / 5 * 6.28 + 1; o.tup([math.cos(t) * r0 * 2, math.sin(t) * r0 * 2, -.03], a + [0, 0, .1], r0 * .3, r0 * .5, T * .7, n=4)
    def dallan(p, d, lv, r):
        L = dal[lv] * o.u(.75, 1.2); q = p; dd = d
        for s in range(3): dd = nz(dd + o.yon() * .16 + np.array([0, 0, dik * .16])); q2 = q + dd * L / 3; o.tup(q, q2, r * (1 - s * .13), r * (1 - (s + 1) * .13), T * (.8 + .1 * s), n=5); q = q2; (UC.append((q, dd, lv)) if lv == len(dal) - 1 or (lv == len(dal) - 2 and s == 2) else 0)
        if lv + 1 < len(dal):
            n = 3 if lv else 4; of = o.u(0, 6.28); x = nz(np.cross(dd, [.3, .2, .9])); y = np.cross(dd, x)
            for i in range(n): t = of + i / n * 2 * PI + o.u(-.4, .4); an = aci[lv + 1] * o.u(.75, 1.25); dallan(q - dd * L * o.u(0, .35), nz(dd * math.cos(an) + (x * math.cos(t) + y * math.sin(t)) * math.sin(an)), lv + 1, r * .62)
    of = o.u(0, 6.28)
    for i in range(kol): t = of + i / kol * 2 * PI + o.u(-.3, .3); an = aci[0] * o.u(.7, 1.3) * yay; dallan(e - [0, 0, o.u(0, govde * .3)], np.array([math.cos(t) * math.sin(an), math.sin(t) * math.sin(an), math.cos(an)]), 0, r0 * .6)
    dallan(e, nz(np.array([o.u(-.15, .15), o.u(-.15, .15), 1])), 0, r0 * .62)
    P = np.array([u[0] for u in UC]); mr = P.mean(0) - [0, 0, .08]; lo, hi = P[:, 2].min(), P[:, 2].max(); yr = np.abs(P - mr).max()
    for p, d, lv in UC:
        if o.u(0, 1) < bosluk: continue
        kr0 = nz((p - mr) / yr + np.array([0, 0, .35])); ton = o.u(.78, 1.2); h = (p[2] - lo) / (hi - lo + 1e-6); dis = np.linalg.norm(p - mr) / yr; ck = cicek and o.u(0, 1) < cy
        for i in range(yn):
            f = o.yon() * o.R.random() ** .45 * dag * np.array([1, 1, .72]); q = p + f; dy = nz(f / dag + d * .5 + np.array([0, 0, -.25]) + o.yon() * .4); c = kar(K, A, .25 + .35 * h + .3 * dis + o.u(-.3, .3)) * ton
            o.yap(q, dy, nz(np.array([0, 0, 1.]) + f / dag * .8 + o.yon() * .3), yb * o.u(.75, 1.25), yb * .31, c, nz(kr0 + f / dag * .6), kar(c, U, .15 + .6 * h * o.R.random()))
        if ck:
            q = p + kr0 * dag * .75
            for i in range(16): f = nz(o.yon() + kr0 * .6); c = hexc(cicek[int(o.u(0, len(cicek)))]) * o.u(.8, 1.15); o.yap(q + f * .022, f, nz(f + o.yon()), .03, .0125, c, nz(kr0 + f), c * 1.25)

# cay ocagi: ustu duz kirpilmis yastik, disi koyu yaprak, tepesi taze surgun
def cay(o, r=.142, h=.135, koyu='#10260f', acik='#38621f', taze='#9fbe4a', bosluk=0):
    K, A, U = hexc(koyu), hexc(acik), hexc(taze); fa = [o.u(0, 6.28) for _ in range(3)]
    sek = lambda a: 1 + .07 * math.sin(2 * a + fa[0]) + .06 * math.sin(3 * a + fa[1]) + .04 * math.sin(5 * a + fa[2])
    def yuz(a, t): # t: 0 dip, 1 tepe orta
        k = sek(a)
        if t < .5: u = t / .5; q = r * k * (.80 + .2 * math.sin(u * PI * .6)); z = h * .86 * u; n = np.array([math.cos(a), math.sin(a), .15 + u * .35])
        else: u = (t - .5) / .5; q = r * k * math.cos(u * PI / 2) ** .8 * .98; z = h * (.86 + .14 * math.sin(u * PI / 2)); n = np.array([math.cos(a) * (1 - u), math.sin(a) * (1 - u), .5 + 1.2 * u])
        return np.array([math.cos(a) * q, math.sin(a) * q, z + .006 * math.sin(a * 4 + t * 9)]), nz(n)
    P, F, C, N = [], [], [], []
    for j in range(9):
        for i in range(16): p, n = yuz(i / 16 * 2 * PI, j / 8); P.append(p * [.88, .88, .9]); N.append(n); C.append(kar(K * .4, A * .55, j / 8))
    for j in range(8):
        for i in range(16): F.append((j * 16 + i, j * 16 + (i + 1) % 16, (j + 1) * 16 + (i + 1) % 16, (j + 1) * 16 + i))
    o.ekle(P, F, C, N); T = hexc('#4a3b2c')
    for i in range(14): a = o.u(0, 6.28); p, n = yuz(a, .22); o.tup([p[0] * .5, p[1] * .5, -.01], p * .97, .004, .003, T, n=4)
    for i in range(620):
        a = o.u(0, 6.28); t = .06 + .5 * o.R.random() ** .75; p, n = yuz(a, t); c = kar(K, A, t * 1.5 + o.u(-.25, .3)); d = nz(n * .7 + o.yon() * .6 + np.array([0, 0, .2])); o.yap(p * .97, d, nz(np.array([0, 0, 1.]) + n * .5), o.u(.028, .042), .0098, c, n, kar(c, A * 1.25, .5))
    for i in range(1050):
        a = o.u(0, 6.28); q = math.sqrt(o.R.random()); t = .5 + math.acos(min(1, q ** 1.25)) / PI; p, n = yuz(a, t); ob = .5 + .5 * math.sin(p[0] * 41 + fa[0]) * math.sin(p[1] * 37 + fa[1]); c = kar(A, U, .1 + .55 * ob + o.u(-.2, .25)); d = nz(n * .55 + o.yon() * np.array([1, 1, .3])); o.yap(p, d, nz(n + o.yon() * .3), o.u(.026, .036), .0092, c * .85, nz(n + o.yon() * .3), c * 1.1)
    for i in range(150):
        a = o.u(0, 6.28); t = .5 + math.acos(min(1, math.sqrt(o.R.random()) ** 1.25)) / PI; p, n = yuz(a, t); c = U * o.u(.9, 1.25)
        for s in (-1, 1): o.yap(p + n * .006, nz(np.array([0, 0, 1.]) + o.yon() * .55), nz(np.array([s * .8, -.4, .5])), .026, .0062, c * .85, nz(n + np.array([0, 0, .5])), c * 1.2)

def cimen(o, n=120, L=(.06, .15), yy=.115, w=.0052, dip='#1c3015', uc='#8fa548', kuru='#b9a45e', kp=.18, basak=0, cicek=None, cn=0, cr=.013, egil=(.15, .7)):
    D, U, Y = hexc(dip), hexc(uc), hexc(kuru)
    for i in range(n):
        a = o.u(0, 6.28); q = yy * math.sqrt(o.R.random()); p = np.array([math.cos(a) * q, math.sin(a) * q * .8, -.008]); d = np.array([math.cos(a), math.sin(a), 0]) + o.yon() * .8; b = o.u(*L) * (1 - .35 * q / yy); u = kar(U, Y, 1 if o.u(0, 1) < kp else o.u(-.4, .4)) * o.u(.75, 1.15)
        s = o.tel(p, d, b, w * o.u(.8, 1.3), D * o.u(.7, 1.1), u, o.u(*egil), nz(np.array([p[0] / yy, p[1] / yy - .2, .7])))
        if i < basak:
            for j in range(5): o.yap(s + np.array([0, 0, j * .008]), nz(np.array([0, 0, 1.]) + o.yon() * .7), np.array([0, -1., .2]), .017, .0045, Y * o.u(.8, 1.2), np.array([0, -.3, .8]), Y * 1.3)
    for i in range(cn):
        a = o.u(0, 6.28); q = yy * math.sqrt(o.R.random()) * .95; p = np.array([math.cos(a) * q, math.sin(a) * q * .8, 0]); s = o.tel(p, o.yon(), o.u(L[0] * .9, L[1] * 1.08), .003, D, U * .8, .18, np.array([0, -.3, .8])); c = hexc(cicek[i % len(cicek)]) * o.u(.85, 1.1); y = nz(np.array([o.u(-.4, .4), -.55, .8])); x = nz(np.cross(y, [0, 0, 1])); z = np.cross(y, x)
        for j in range(6): t = j / 6 * 6.28; f = x * math.cos(t) + z * math.sin(t); o.yap(s, nz(f + y * .25), y, cr, cr * .42, c * .85, y, c * 1.15, .1)
        o.top(s + y * .003, cr * .3, hexc('#c79a35') if max(c) > .3 else hexc('#241a18'), n=5)

def egrelti(o, n=11, L=.2, koyu='#1f4019', acik='#6f9a3a'):
    K, A = hexc(koyu), hexc(acik)
    for i in range(n):
        a = i / n * 2 * PI + o.u(-.25, .25); d = np.array([math.cos(a), math.sin(a), 0]); yn = np.array([-d[1], d[0], 0]); b = L * o.u(.75, 1.15); eg = o.u(.75, 1.15); nok = lambda u: d * b * eg * u + np.array([0, 0, b * (1.25 * u - 1.1 * u * u)]); tn = o.u(.8, 1.2)
        for s in range(13):
            u = .1 + .9 * s / 13; p = nok(u); ile = nz(nok(u + .03) - p); w = b * .3 * math.sin(PI * min(1, u * .9 + .12)) ** .8
            for sg in (-1, 1): c = kar(K, A, .2 + u * .6 + o.u(-.15, .2)) * tn; o.yap(p, nz(yn * sg + ile * .45 + np.array([0, 0, -.15])), nz(np.array([0, 0, 1.]) + d * .3), w, .0072, c, nz(d * .6 + np.array([0, 0, .8])), c * 1.3)

def genis(o, n=30, L=.1, koyu='#1d3a18', acik='#64873a'): # yer yapragi (labada, kabalak)
    K, A = hexc(koyu), hexc(acik)
    for i in range(n):
        a = o.u(0, 6.28); d = np.array([math.cos(a), math.sin(a), 0]); b = L * o.u(.6, 1.1); p = d * o.u(.0, .05); s = p + d * b * .35 + np.array([0, 0, b * o.u(.4, .9)]); o.tup(p, s, .003, .002, K, n=4); c = kar(K, A, o.u(.1, .9)); o.yap(s - d * b * .2, nz(d + np.array([0, 0, o.u(-.35, .3)])), nz(np.array([0, 0, 1.]) + d * .4), b * .8, b * .27, c, nz(d * .4 + np.array([0, 0, 1.])), c * 1.25, .35)

def elips(o, p, s, f, kr=1., n=22, m=14, yat=0):
    V, C, N, F = [], [], [], []; c, e = math.cos(yat), math.sin(yat)
    for j in range(m + 1):
        for i in range(n): a = j / m * PI; b = i / n * 2 * PI; w = np.array([math.sin(a) * math.cos(b), math.sin(a) * math.sin(b), math.cos(a)]); q = w * s; k = nz(w / s); q = np.array([q[0] * c - q[2] * e, q[1], q[0] * e + q[2] * c]) + p; V.append(q); C.append(f(q) if callable(f) else f); N.append(np.array([k[0] * c - k[2] * e, k[1], k[0] * e + k[2] * c]))
    for j in range(m):
        for i in range(n): F.append((j * n + i, (j * n + (i + 1) % n), (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
    o.ekle(V, F, C, N)
def inek(o):
    K, B = hexc('#6b3a22'), hexc('#d8c9ab'); ben = lambda q: (K if math.sin(q[0] * 38 + 1) + math.sin(q[2] * 47 + q[0] * 21 + 2) * .9 + math.sin(q[1] * 40) * .4 > .15 else B) * o.u(.88, 1.1); A = lambda *v: np.array(v, float)
    elips(o, A(0, 0, .135), A(.112, .046, .05), ben); elips(o, A(-.075, 0, .148), A(.05, .044, .048), ben); elips(o, A(.08, 0, .145), A(.045, .046, .046), ben); elips(o, A(.125, 0, .165), A(.05, .026, .034), ben, yat=.55)
    elips(o, A(.172, -.006, .182), A(.038, .021, .023), lambda q: (B if q[0] > .185 or abs(q[1]) < .006 else K) * o.u(.9, 1.1), yat=-.55); elips(o, A(.197, -.007, .163), A(.014, .016, .013), hexc('#b98d78'))
    for g in (-1, 1): o.tup([.158, g * .014, .2], [.165, g * .036, .222], .005, .0015, hexc('#cfc3a0'), n=5); elips(o, A(.15, g * .032, .192), A(.01, .017, .008), K, n=8, m=6); elips(o, A(.182, g * .017 - .004, .188), A(.004, .004, .004), hexc('#120c08'), n=6, m=5)
    for x, y in ((-.085, -.024), (-.07, .026), (.075, -.024), (.09, .026)): c = B if y < 0 else K; o.tup([x, y, .115], [x + .004, y, .055], .016, .009, c, c * .9); o.tup([x + .004, y, .055], [x, y, .012], .009, .008, c * .9, c * .7); o.tup([x, y, .014], [x + .003, y, -.002], .01, .011, hexc('#2a211a'))
    elips(o, A(-.05, 0, .088), A(.022, .02, .016), hexc('#d3a08c')); o.tup([-.122, 0, .165], [-.137, -.004, .1], .005, .003, K); elips(o, A(-.138, -.004, .085), A(.007, .007, .018), hexc('#3a2115'), n=8, m=6); o.tup([.118, -.03, .155], [.13, -.03, .135], .012, .012, hexc('#c29a3a'))
def koyun(o):
    Y, K = hexc('#c9c0aa'), hexc('#2b2420'); A = lambda *v: np.array(v, float)
    for i in range(150): w = o.yon(); w = w * [1, 1, 1 if w[2] > 0 else .75]; elips(o, A(0, 0, .088) + w * [.064, .034, .036], A(1, 1, 1) * o.u(.012, .019), Y * o.u(.78, 1.15) * (1 + .15 * w[2]), n=8, m=6)
    elips(o, A(.08, -.003, .108), A(.026, .015, .017), K, yat=-.5); [elips(o, A(.062 + o.u(-.01, .01), o.u(-.014, .014), .124), A(1, 1, 1) * .012, Y, n=8, m=6) for _ in range(9)]
    for g in (-1, 1): elips(o, A(.068, g * .022, .114), A(.007, .013, .005), K * 1.3, n=8, m=5)
    for x, y in ((-.04, -.018), (-.03, .02), (.036, -.018), (.045, .02)): o.tup([x, y, .06], [x, y, -.002], .0075, .006, K, K * .8)
ORM = ['#a0527f', '#c078a4', '#87508f']
# isim: (kurucu, [en, alt, ust], piksel/birim, acilar)
L = {}
for i, (k, a, u, h, g, s) in enumerate([('#14291b', '#46703e', '#7d9a4c', 1.75, .47, 32), ('#182e1b', '#557a3c', '#93a552', 1.55, .52, 27), ('#12291f', '#3f6b4c', '#759a66', 1.95, .43, 36)]): L[f'ladin{i}'] = (lambda o, k=k, a=a, u=u, h=h, g=g, s=s: ladin(o, h, g, s, k, a, u), (1.28, -.36, h * CP + .1), 170, 2)
L['agac0'] = (lambda o: agac(o, .34, 5, (.3, .23, .17), (.8, .8, .8), r0=.034, yn=17, yb=.046, dag=.092, bosluk=.06), (1.8, -.4, 1.5), 170, 2)
L['agac1'] = (lambda o: agac(o, .38, 6, (.34, .25, .18), (.95, .8, .8), 1.0, .2, .042, .05, 17, .1, '#20391a', '#6d9238', '#b2bb58'), (2.0, -.45, 1.55), 170, 2)
L['agac2'] = (lambda o: agac(o, .26, 6, (.4, .24, .16), (.5, .75, .8), .9, .75, .03, .042, 17, .085, '#17351f', '#4c7f3c', '#93ae58', '#77705f'), (1.6, -.35, 1.65), 170, 2)
L['agac3'] = (lambda o: agac(o, .32, 5, (.3, .23, .17), (.8, .8, .8), 1.0, .3, .032, .046, 14, .09, '#4a3a1c', '#94783a', '#c9b066', bosluk=.12), (1.8, -.4, 1.5), 170, 2)
kc = dict(govde=.05, kol=6, dal=(.12, .09, .06), aci=(.85, .7, .8), dik=.4, r0=.012, eg=.01)
L['cali0'] = (lambda o: agac(o, **kc, yb=.04, yn=12, dag=.055, koyu='#1a351a', acik='#557f35', uc='#9bb154'), (.72, -.2, .5), 230, 2)
L['cali1'] = (lambda o: agac(o, **{**kc, 'dal': (.17, .1, .07), 'aci': (.6, .7, .8)}, yb=.055, yn=9, dag=.062, koyu='#24401c', acik='#719440', uc='#b4bc62'), (.8, -.2, .6), 230, 2)
L['ogul'] = (lambda o: agac(o, **kc, yb=.05, yn=11, dag=.056, koyu='#16301c', acik='#42683a', uc='#7c9650', cicek=ORM, cy=.42), (.76, -.2, .52), 230, 2)
for i in range(4): L[f'cay{i}'] = (lambda o, i=i: cay(o, .138 + i * .004, .13 + (i % 2) * .012, taze=['#97b04a', '#a6b656', '#8aa647', '#9dab4e'][i]), (.44, -.12, .25), 300, 2)
L['cim0'] = (lambda o: cimen(o), (.44, -.12, .2), 300, 3)
L['cim1'] = (lambda o: cimen(o, 85, (.1, .22), .095, .0046, '#22351a', '#9caa52', '#c4ad6a', .3, 24), (.48, -.1, .27), 300, 3)
L['cim2'] = (lambda o: cimen(o, 170, (.03, .085), .15, .0055, '#22391a', '#86a347', '#a89d58', .1), (.46, -.13, .14), 300, 3)
L['egrelti'] = (lambda o: egrelti(o), (.56, -.16, .28), 280, 2)
L['yaprak'] = (lambda o: genis(o), (.36, -.12, .18), 280, 2)
L['ortanca'] = (lambda o: agac(o, **{**kc, 'dal': (.09, .07, .05)}, yb=.045, yn=11, dag=.045, koyu='#1a351a', acik='#4d7a34', uc='#89a850', cicek=['#6f86b8', '#8a93c4', '#a583b4', '#7f9cc0'], cy=.5), (.7, -.2, .45), 230, 2)
L['inek'] = (inek, (.4, -.08, .24), 420, 1); L['koyun'] = (koyun, (.26, -.05, .17), 420, 1)
for ad, r, cr in [('papatya', ['#d8d3c2', '#cfcab8'], .013), ('gelincik', ['#b2402c', '#a63a2e'], .014), ('sari', ['#cfa638', '#d6b450'], .011), ('mor', ['#8468a4', '#9a7ab0', '#75609c'], .011)]: L[ad] = (lambda o, r=r, cr=cr: cimen(o, 95, (.045, .11), .125, .005, '#1f3517', '#83a047', '#a89d58', .1, 0, r, 15, cr), (.46, -.12, .2), 300, 2)

# ---------- sahne ----------
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences
try: pr.compute_device_type = 'OPTIX'; pr.get_devices(); [setattr(d, 'use', d.type != 'CPU') for d in pr.devices]; S.cycles.device = 'GPU'
except Exception: pass
S.cycles.use_denoising = False; S.cycles.max_bounces = 5; S.cycles.pixel_filter_type = 'BLACKMAN_HARRIS'; S.cycles.filter_width = 1.0; S.render.film_transparent = True; S.view_settings.view_transform = 'Standard'; S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA'
W = bpy.data.worlds.new('g'); S.world = W; W.use_nodes = True; nt = W.node_tree; bg = nt.nodes['Background']; tc = nt.nodes.new('ShaderNodeTexCoord'); sx = nt.nodes.new('ShaderNodeSeparateXYZ'); mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -.4; mr.inputs['To Min'].default_value = .12; mr.inputs['To Max'].default_value = 1.1; nt.links.new(tc.outputs['Generated'], sx.inputs[0]); nt.links.new(sx.outputs[2], mr.inputs[0]); nt.links.new(mr.outputs[0], bg.inputs['Strength']); bg.inputs[0].default_value = (1, 1, 1, 1)
gn = bpy.data.lights.new('g', 'SUN'); gn.energy = 2.0; gn.angle = .7; go = bpy.data.objects.new('g', gn); S.collection.objects.link(go); go.rotation_euler = (.55, -.45, 0)
cd = bpy.data.cameras.new('k'); cd.type = 'ORTHO'; cam = bpy.data.objects.new('k', cd); S.collection.objects.link(cam); S.camera = cam; cd.clip_end = 50
def malz(tur):
    m = bpy.data.materials.new(tur); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); out = t.nodes.new('ShaderNodeOutputMaterial'); at = t.nodes.new('ShaderNodeAttribute')
    if tur == 'renk':
        at.attribute_name = 'renk'; a = t.nodes.new('ShaderNodeBsdfDiffuse'); b = t.nodes.new('ShaderNodeBsdfTranslucent'); x = t.nodes.new('ShaderNodeMixShader'); x.inputs[0].default_value = .3
        for q in (a, b): t.links.new(at.outputs['Color'], q.inputs[0])
        t.links.new(a.outputs[0], x.inputs[1]); t.links.new(b.outputs[0], x.inputs[2]); t.links.new(x.outputs[0], out.inputs[0])
    else:
        at.attribute_name = 'yuz'; cb = t.nodes.new('ShaderNodeCombineXYZ')
        for i, v in enumerate(YON):
            d = t.nodes.new('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'; d.inputs[1].default_value = v; t.links.new(at.outputs['Vector'], d.inputs[0]); q = t.nodes.new('ShaderNodeMath'); q.operation = 'MULTIPLY_ADD'; q.inputs[1].default_value = .5; q.inputs[2].default_value = .5; t.links.new(d.outputs['Value'], q.inputs[0]); t.links.new(q.outputs[0], cb.inputs[i])
        e = t.nodes.new('ShaderNodeEmission'); t.links.new(cb.outputs[0], e.inputs[0]); t.links.new(e.outputs[0], out.inputs[0])
    return m
def orgula(o, yaw=0):
    V = np.array(o.V); c, s = math.cos(yaw), math.sin(yaw); R = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]); V = V @ R.T; N = np.array(o.N) @ R.T; me = bpy.data.meshes.new('b'); me.from_pydata(V.tolist(), [], o.F); a = me.attributes.new('renk', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[np.clip(np.array(o.C), 0, 1), np.ones(len(V))].astype('f').ravel()); a = me.attributes.new('yuz', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', N.astype('f').ravel()); me.materials.append(None); b = bpy.data.objects.new('b', me); S.collection.objects.link(b); return b
def cek(b, yol, w, h, sr=96):
    S.render.resolution_x, S.render.resolution_y = w, h; S.render.resolution_percentage = 100
    for m, ek, vt, n in ((MR, '_r', 'Standard', sr), (MN, '_n', 'Raw', 24)): b.data.materials[0] = m; S.view_settings.view_transform = vt; S.cycles.samples = n; S.render.filepath = os.path.join(CIK, yol + ek + '.png'); bpy.ops.render.render(write_still=True)
if __name__ == '__main__' and SUZ != 'zemin':
    YON = [(1, 0, 0), (0, SP, CP), (0, -CP, SP)]; MR, MN = malz('renk'), malz('yuz'); bil = {}
    for q, (ad, (f, (en, alt, ust), pb, ac)) in enumerate(L.items()):
        w, h = round(en * pb), round((ust - alt) * pb); bil[ad] = dict(en=w / pb, alt=alt, boy=h / pb, w=w, h=h, n=ac)
        if SUZ and not ad.startswith(tuple(SUZ.split(','))): continue
        for i in range(ac):
            o = Orgu(100 * q + i * 7 + 3); f(o); b = orgula(o, 0); m = (alt + ust) / 2; cam.location = np.array([0, SP * m, CP * m]) + np.array([0, -CP, SP]) * 12; cam.rotation_euler = (PI / 2 - PIT, 0, 0); cd.ortho_scale = max(en, ust - alt); cek(b, f'{ad}_{i}', w, h); print('BITKI', ad, i, len(o.F)); bpy.data.objects.remove(b)
    json.dump(bil, open(os.path.join(CIK, 'bitki.json'), 'w'))
