# Rize Turu tahta kose simgeleri: kose_orman, kose_festival, kose_havalimani
# Olcek: 10 Blender birimi = 1 tahta birimi (oyunda scale = 0.115), -Y = on, Z = 0 zemin
# Sinirlar: X in [-7.4, +7.4], Y in [-4.8, +7.2], Z >= 0
# Kullanim: blender -b --factory-startup --python sanat/tahta_kose.py -- public/models/tahta_kose.glb

import bpy
import bmesh
import sys
import os
import math
import numpy as np
from mathutils import Vector as V, Matrix, noise


def get_output_path():
    if '--' in sys.argv:
        idx = sys.argv.index('--')
        if idx + 1 < len(sys.argv):
            return os.path.abspath(sys.argv[idx + 1])
    base = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    return os.path.join(base, 'public', 'models', 'tahta_kose.glb')


OUT_PATH = get_output_path()
bpy.ops.wm.read_factory_settings(use_empty=True)

RNG = np.random.default_rng(5309)


def u(a, b):
    return float(RNG.uniform(a, b))


def lin(hex_str):
    c = np.array([int(hex_str[i:i + 2], 16) / 255.0 for i in (1, 3, 5)], dtype=np.float64)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def vary(col, amt=0.07):
    f = u(1.0 - amt, 1.0 + amt)
    warm = u(-amt * 0.35, amt * 0.35)
    return np.clip(col * np.array([f + warm, f, f - warm]), 0.0, 1.0)


def pick(pal, amt=0.07):
    c = pal[int(RNG.integers(0, len(pal)))]
    return vary(c, amt)


def g3(p):
    return (math.sin(p[0] * 1.4 + p[2] * 1.1) * 0.5 +
            math.sin(p[1] * 1.7 - p[2] * 1.3 + 1.0) * 0.3 +
            math.sin(p[0] * 3.1 + p[1] * 2.7 + p[2] * 2.1) * 0.2)


# Rich Karadeniz palette (matched to sanat/zengin.py, sRGB -> linear)
PAL = {
    'stone': [lin(c) for c in ('#8b867a', '#7a766d', '#9a9384', '#6c6a64', '#8f8570')],
    'stone_warm': [lin(c) for c in ('#999183', '#8b8375', '#a69e8e', '#7e786c')],
    'wood': [lin(c) for c in ('#8b6544', '#9a7450', '#7a5638', '#a5825e', '#84786a')],
    'wood_dark': [lin(c) for c in ('#543927', '#473020', '#63442e', '#3e291b')],
    'shingle': [lin(c) for c in ('#5c3e2b', '#4d3322', '#6b4933', '#543c2c', '#735039')],
    'terracotta': [lin(c) for c in ('#b54938', '#a33e2f', '#c45741', '#94372a', '#bd5c3e')],
    'leaf': [lin(c) for c in ('#3b7a32', '#4c8f3c', '#61a647', '#2f6629')],
    'flower': [lin(c) for c in ('#c45e8a', '#d67aa2', '#e0a03a', '#c9433a')],
}

COL = {
    'white': np.array([1.0, 1.0, 1.0], dtype=np.float64),
    'moss_dark': lin('#2c4926'),
    'moss_mid': lin('#3b6030'),
    'moss_bright': lin('#4f7835'),
    'forest_soil': lin('#57402c'),
    'ash': lin('#282524'),
    'iron': lin('#2e3135'),
    'iron_mid': lin('#44494f'),
    'trunk': lin('#4a3220'),
    'mortar': lin('#3f3c36'),
    'wood_seam': lin('#2e1f14'),
    # Festival
    'plaza_dark': lin('#6e6a61'),
    'plaza_mid': lin('#8c867a'),
    'plaza_light': lin('#a49e90'),
    'timber_dark': lin('#452f1f'),
    'timber_mid': lin('#6d4b32'),
    'flag_red': lin('#c93d32'),
    'flag_gold': lin('#e2b13a'),
    'flag_green': lin('#448a42'),
    'flag_cream': lin('#eae0c8'),
    'awning_red': lin('#b5382c'),
    'awning_cream': lin('#e5d8bc'),
    'burlap': lin('#b39562'),
    'saucer': lin('#ded5c2'),
    'copper': lin('#c47c3e'),
    'copper_dark': lin('#824e24'),
    'gold': lin('#d9a83e'),
    'water': lin('#3b6c7a'),
    # Havalimani
    'seawall': lin('#6b6962'),
    'apron': lin('#42474d'),
    'apron_dark': lin('#34383d'),
    'apron_curb': lin('#8e8b82'),
    'line_yellow': lin('#dfb844'),
    'line_white': lin('#e2e0d8'),
    'tower_plinth': lin('#8a857b'),
    'tower_rib': lin('#3a332e'),
    'tower_bronze': lin('#7a593c'),
    'atc_glass': lin('#1f323d'),
    'tower_cap': lin('#e4e1d9'),
    'radar_metal': lin('#cfd4d8'),
    'beacon_red': lin('#db352c'),
    'term_wood': lin('#8f6541'),
    'term_roof': lin('#444a50'),
    'term_roof_rib': lin('#5a6269'),
    'term_frame': lin('#2f3439'),
    'jetbridge': lin('#c4c7ca'),
    'tea_leaf_1': lin('#3f8536'),
    'tea_leaf_2': lin('#58a344'),
    'tea_leaf_vein': lin('#78bd58'),
    'plane_body': lin('#e8e5dc'),
    'plane_wing': lin('#cfd3d7'),
    'plane_engine': lin('#4a525a'),
    'plane_cockpit': lin('#1b2933'),
    'plane_tail': lin('#c9362e'),
    'tire': lin('#222428'),
}

MOSS_COL = lin('#4b6629')


def weather(pt, col, nz=0.0, moss_amt=0.45):
    z = pt[2]
    damp = 1.0 - 0.25 * (max(0.0, 1.0 - z / 1.05) ** 1.5) * moss_amt
    m = max(0.0, min(1.0, (g3(pt) - 0.22) * 1.4 + 0.45 * max(0.0, 1.0 - z / 0.75))) * moss_amt
    m *= (0.70 if nz > 0.25 else 0.35)
    m = min(0.65, m)
    return np.clip(col * damp * (1.0 - m) + MOSS_COL * m, 0.0, 1.0)


class MeshBuilder:
    def __init__(self, name):
        self.name = name
        self.verts = []
        self.faces = []
        self.colors = []
        self.mats = []
        self.smooth = []
        self.xf = Matrix.Identity(4)

    def push_xf(self, mat4):
        old = self.xf.copy()
        self.xf = self.xf @ mat4
        return old

    def pop_xf(self, old):
        self.xf = old

    def _xform(self, p):
        return self.xf @ V(p)

    def _norm_xform(self, n):
        return (self.xf.to_3x3() @ V(n)).normalized()

    def poly(self, pts, col, mat='detay', outward=None, normal=None, smooth=False):
        pts_w = [self._xform(p) for p in pts]
        if len(pts_w) < 3:
            return
        n = (pts_w[1] - pts_w[0]).cross(pts_w[2] - pts_w[0])
        if n.length < 1e-8:
            return
        if normal is not None:
            ref = self._norm_xform(normal)
            if n.dot(ref) < 0:
                pts_w.reverse()
                if isinstance(col, list):
                    col = col[::-1]
        elif outward is not None:
            mid = sum(pts_w, V((0.0, 0.0, 0.0))) / len(pts_w)
            ref = mid - self._xform(outward)
            if n.dot(ref) < 0:
                pts_w.reverse()
                if isinstance(col, list):
                    col = col[::-1]

        base = len(self.verts)
        self.verts.extend(tuple(p) for p in pts_w)
        self.faces.append(tuple(range(base, base + len(pts_w))))
        if isinstance(col, list):
            self.colors.append([np.asarray(c, dtype=np.float64) for c in col])
        else:
            c = np.asarray(col, dtype=np.float64)
            self.colors.append([c] * len(pts_w))
        self.mats.append(mat)
        self.smooth.append(smooth)

    def quad_grid(self, p00, p10, p11, p01, nx, ny, col_fn, mat='detay', normal=None):
        p00, p10, p11, p01 = V(p00), V(p10), V(p11), V(p01)
        for j in range(ny):
            v0, v1 = j / ny, (j + 1) / ny
            a0 = p00.lerp(p01, v0)
            b0 = p10.lerp(p11, v0)
            a1 = p00.lerp(p01, v1)
            b1 = p10.lerp(p11, v1)
            for i in range(nx):
                u0, u1 = i / nx, (i + 1) / nx
                q = [a0.lerp(b0, u0), a0.lerp(b0, u1), a1.lerp(b1, u1), a1.lerp(b1, u0)]
                c = col_fn(i, j, nx, ny) if callable(col_fn) else col_fn
                self.poly(q, c, mat=mat, normal=normal)

    def box(self, cx, cy, z0, sx, sy, sz, col, mat='detay',
            nx=1, ny=1, nz=1, top_col=None, top=True, bot=True, col_vary=0.0):
        hx, hy = sx * 0.5, sy * 0.5
        x0, x1 = cx - hx, cx + hx
        y0, y1 = cy - hy, cy + hy
        z1 = z0 + sz

        def cf(base_c):
            if col_vary <= 0:
                return base_c
            return lambda i, j, a, b: vary(base_c, col_vary)

        c_side = cf(col)
        c_top = cf(top_col if top_col is not None else col)

        self.quad_grid((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1), nx, nz, c_side, mat, (0, -1, 0))
        self.quad_grid((x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1), nx, nz, c_side, mat, (0, 1, 0))
        self.quad_grid((x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1), ny, nz, c_side, mat, (1, 0, 0))
        self.quad_grid((x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1), ny, nz, c_side, mat, (-1, 0, 0))
        if top:
            self.quad_grid((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1), nx, ny, c_top, mat, (0, 0, 1))
        if bot:
            self.quad_grid((x0, y1, z0), (x1, y1, z0), (x1, y0, z0), (x0, y0, z0), 1, 1, col, mat, (0, 0, -1))

    def beam(self, a, b, w, h, col, mat='detay', caps=True):
        a, b = V(a), V(b)
        d = b - a
        length = d.length
        if length < 1e-5:
            return
        z_ax = d / length
        up_ref = V((0, 0, 1)) if abs(z_ax.z) < 0.92 else V((1, 0, 0))
        x_ax = up_ref.cross(z_ax).normalized()
        y_ax = z_ax.cross(x_ax).normalized()
        hw, hh = w * 0.5, h * 0.5
        c0 = [a - x_ax * hw - y_ax * hh, a + x_ax * hw - y_ax * hh,
              a + x_ax * hw + y_ax * hh, a - x_ax * hw + y_ax * hh]
        c1 = [p + d for p in c0]
        mid = (a + b) * 0.5
        for i in range(4):
            j = (i + 1) % 4
            self.poly([c0[i], c0[j], c1[j], c1[i]], col, mat, outward=mid)
        if caps:
            self.poly(c0[::-1], col, mat, outward=mid)
            self.poly(c1, col, mat, outward=mid)

    def prism(self, cx, cy, z0, r0, r1, h, n, col, mat='detay',
              angle_offset=0.0, cap_top=True, cap_bot=True, smooth_side=False,
              top_col=None, nz=1, scale_x=1.0, scale_y=1.0, col_vary=0.03):
        rings = []
        for k in range(nz + 1):
            t = k / nz
            r = r0 + (r1 - r0) * t
            z = z0 + h * t
            ring = []
            for i in range(n):
                ang = angle_offset + 2.0 * math.pi * i / n
                ring.append(self._xform((cx + r * scale_x * math.cos(ang),
                                         cy + r * scale_y * math.sin(ang), z)))
            rings.append(ring)

        if smooth_side:
            idx_rings = []
            for ring in rings:
                b = len(self.verts)
                self.verts.extend(tuple(p) for p in ring)
                idx_rings.append(list(range(b, b + n)))
            c = np.asarray(col, dtype=np.float64)
            for k in range(nz):
                for i in range(n):
                    j = (i + 1) % n
                    self.faces.append((idx_rings[k][i], idx_rings[k][j], idx_rings[k + 1][j], idx_rings[k + 1][i]))
                    self.colors.append([c, c, c, c])
                    self.mats.append(mat)
                    self.smooth.append(True)
        else:
            mid = (cx, cy, z0 + h * 0.5)
            for k in range(nz):
                for i in range(n):
                    j = (i + 1) % n
                    ang0 = angle_offset + 2.0 * math.pi * i / n
                    ang1 = angle_offset + 2.0 * math.pi * j / n
                    t0, t1 = k / nz, (k + 1) / nz
                    ra = r0 + (r1 - r0) * t0
                    rb = r0 + (r1 - r0) * t1
                    za, zb = z0 + h * t0, z0 + h * t1
                    pts = [
                        (cx + ra * scale_x * math.cos(ang0), cy + ra * scale_y * math.sin(ang0), za),
                        (cx + ra * scale_x * math.cos(ang1), cy + ra * scale_y * math.sin(ang1), za),
                        (cx + rb * scale_x * math.cos(ang1), cy + rb * scale_y * math.sin(ang1), zb),
                        (cx + rb * scale_x * math.cos(ang0), cy + rb * scale_y * math.sin(ang0), zb),
                    ]
                    c_use = vary(col, col_vary) if (mat == 'detay' and col_vary > 0) else col
                    self.poly(pts, c_use, mat, outward=mid)

        if cap_top and r1 > 1e-4:
            tc = top_col if top_col is not None else col
            top_pts = [
                (cx + r1 * scale_x * math.cos(angle_offset + 2.0 * math.pi * i / n),
                 cy + r1 * scale_y * math.sin(angle_offset + 2.0 * math.pi * i / n),
                 z0 + h)
                for i in range(n)
            ]
            if r1 > 1.8:
                center = (cx, cy, z0 + h)
                for i in range(n):
                    j = (i + 1) % n
                    c_f = vary(tc, col_vary * 0.6) if (mat == 'detay' and col_vary > 0) else tc
                    self.poly([center, top_pts[i], top_pts[j]], c_f, mat, normal=(0, 0, 1))
            else:
                self.poly(top_pts, tc, mat, normal=(0, 0, 1))
        if cap_bot and r0 > 1e-4:
            bot_pts = [
                (cx + r0 * scale_x * math.cos(angle_offset + 2.0 * math.pi * i / n),
                 cy + r0 * scale_y * math.sin(angle_offset + 2.0 * math.pi * i / n),
                 z0)
                for i in range(n - 1, -1, -1)
            ]
            self.poly(bot_pts, col, mat, normal=(0, 0, -1))

    def lathe(self, cx, cy, profile_rz, n, col, mat='detay',
              smooth_side=True, cap_top=True, cap_bot=True, angle_offset=0.0, top_col=None):
        if smooth_side:
            idx_rings = []
            for r, z in profile_rz:
                b = len(self.verts)
                for i in range(n):
                    ang = angle_offset + 2.0 * math.pi * i / n
                    self.verts.append(tuple(self._xform((cx + r * math.cos(ang), cy + r * math.sin(ang), z))))
                idx_rings.append(list(range(b, b + n)))
            c = np.asarray(col, dtype=np.float64)
            for k in range(len(profile_rz) - 1):
                for i in range(n):
                    j = (i + 1) % n
                    self.faces.append((idx_rings[k][i], idx_rings[k][j], idx_rings[k + 1][j], idx_rings[k + 1][i]))
                    self.colors.append([c, c, c, c])
                    self.mats.append(mat)
                    self.smooth.append(True)
        else:
            for k in range(len(profile_rz) - 1):
                ra, za = profile_rz[k]
                rb, zb = profile_rz[k + 1]
                mid = (cx, cy, 0.5 * (za + zb))
                for i in range(n):
                    j = (i + 1) % n
                    ang0 = angle_offset + 2.0 * math.pi * i / n
                    ang1 = angle_offset + 2.0 * math.pi * j / n
                    pts = [
                        (cx + ra * math.cos(ang0), cy + ra * math.sin(ang0), za),
                        (cx + ra * math.cos(ang1), cy + ra * math.sin(ang1), za),
                        (cx + rb * math.cos(ang1), cy + rb * math.sin(ang1), zb),
                        (cx + rb * math.cos(ang0), cy + rb * math.sin(ang0), zb),
                    ]
                    self.poly(pts, col, mat, outward=mid)

        r_top, z_top = profile_rz[-1]
        r_bot, z_bot = profile_rz[0]
        if cap_top and r_top > 1e-4:
            tc = top_col if top_col is not None else col
            top_pts = [
                (cx + r_top * math.cos(angle_offset + 2.0 * math.pi * i / n),
                 cy + r_top * math.sin(angle_offset + 2.0 * math.pi * i / n), z_top)
                for i in range(n)
            ]
            self.poly(top_pts, tc, mat, normal=(0, 0, 1))
        if cap_bot and r_bot > 1e-4:
            bot_pts = [
                (cx + r_bot * math.cos(angle_offset + 2.0 * math.pi * i / n),
                 cy + r_bot * math.sin(angle_offset + 2.0 * math.pi * i / n), z_bot)
                for i in range(n - 1, -1, -1)
            ]
            self.poly(bot_pts, col, mat, normal=(0, 0, -1))

    def sphere(self, cx, cy, cz, rx, ry, rz, nu, nv, col, mat='detay', smooth=True):
        c = np.asarray(col, dtype=np.float64)
        top_i = len(self.verts)
        self.verts.append(tuple(self._xform((cx, cy, cz + rz))))
        bot_i = len(self.verts)
        self.verts.append(tuple(self._xform((cx, cy, cz - rz))))
        rings = []
        for j in range(1, nv):
            phi = math.pi * j / nv
            z = cz + rz * math.cos(phi)
            sr = math.sin(phi)
            b = len(self.verts)
            for i in range(nu):
                th = 2.0 * math.pi * i / nu
                self.verts.append(tuple(self._xform((cx + rx * sr * math.cos(th),
                                                     cy + ry * sr * math.sin(th), z))))
            rings.append(list(range(b, b + nu)))
        for i in range(nu):
            j = (i + 1) % nu
            self.faces.append((top_i, rings[0][i], rings[0][j]))
            self.colors.append([c, c, c])
            self.mats.append(mat)
            self.smooth.append(smooth)
            self.faces.append((bot_i, rings[-1][j], rings[-1][i]))
            self.colors.append([c, c, c])
            self.mats.append(mat)
            self.smooth.append(smooth)
        for k in range(len(rings) - 1):
            for i in range(nu):
                j = (i + 1) % nu
                self.faces.append((rings[k][i], rings[k + 1][i], rings[k + 1][j], rings[k][j]))
                self.colors.append([c, c, c, c])
                self.mats.append(mat)
                self.smooth.append(smooth)

    # -----------------------------------------------------------------------
    # Zengin-style high-craftsmanship architectural builders
    # -----------------------------------------------------------------------

    def bevel_block(self, origin, u_ax, v_ax, n_ax, w, h, depth, bev, col, moss=0.45):
        """Protruding beveled stone/plank block (5 quads = 5 polys)."""
        if w < 0.04 or h < 0.04:
            return
        bv = min(bev, w * 0.25, h * 0.25)
        o = V(origin)
        u_v, v_v, n_v = V(u_ax), V(v_ax), V(n_ax)
        A = [o, o + u_v * w, o + u_v * w + v_v * h, o + v_v * h]
        B = [
            o + u_v * bv + v_v * bv + n_v * depth,
            o + u_v * (w - bv) + v_v * bv + n_v * depth,
            o + u_v * (w - bv) + v_v * (h - bv) + n_v * depth,
            o + u_v * bv + v_v * (h - bv) + n_v * depth,
        ]
        nw = self._norm_xform(n_v)
        c_front = [weather(self._xform(q), col * k, nw.z, moss) for q, k in zip(B, (0.93, 0.96, 1.06, 1.02))]
        self.poly(B, c_front, normal=n_v)
        mid_in = sum(B, V((0, 0, 0))) * 0.25 - n_v * 0.3
        for i in range(4):
            j = (i + 1) % 4
            self.poly([A[i], A[j], B[j], B[i]], [col * 0.52, col * 0.52, col * 0.85, col * 0.85], outward=mid_in)

    def stone_wall(self, p0, u_ax, v_ax, n_ax, width, height, rows,
                   pal=None, openings=None, depth=0.095, moss=0.55):
        """Stone-by-stone masonry wall with mortar backing and staggered beveled blocks."""
        pal = pal or PAL['stone']
        o, u_v, v_v, n_v = V(p0), V(u_ax).normalized(), V(v_ax).normalized(), V(n_ax).normalized()
        # Dark mortar backing quad
        self.poly([o, o + u_v * width, o + u_v * width + v_v * height, o + v_v * height],
                  COL['mortar'], normal=n_v)
        dh = height / rows
        gap = 0.022
        for r in range(rows):
            y0 = r * dh
            y1 = (r + 1) * dh
            # Determine valid x intervals after subtracting openings (x0, x1, y0, y1)
            intervals = [(0.0, width)]
            if openings:
                for ox0, ox1, oy0, oy1 in openings:
                    if oy1 <= y0 + 0.03 or oy0 >= y1 - 0.03:
                        continue
                    nxt = []
                    for a, b in intervals:
                        if a < ox0:
                            nxt.append((a, min(b, ox0)))
                        if b > ox1:
                            nxt.append((max(a, ox1), b))
                    intervals = [(a, b) for a, b in nxt if b - a > 0.14]
            for xa, xb in intervals:
                x = xa
                stagger = (r % 2) * 0.22
                first = True
                while x < xb - 0.05:
                    bw = u(0.36, 0.72) if not first else u(0.24, 0.56) + stagger * 0.3
                    first = False
                    if xb - (x + bw) < 0.18:
                        bw = xb - x
                    dy = u(-0.015, 0.015)
                    dd = depth * u(0.72, 1.25)
                    self.bevel_block(
                        o + u_v * (x + gap) + v_v * (y0 + gap + dy),
                        u_v, v_v, n_v,
                        bw - gap * 2, dh - gap * 2,
                        dd, 0.042, pick(pal, 0.10), moss=moss
                    )
                    x += bw

    def plank_wall(self, p0, u_ax, v_ax, n_ax, width, height, rows,
                   pal=None, openings=None, depth=0.052, vertical=False, moss=0.30):
        """Plank-by-plank timber cladding with staggered joints."""
        pal = pal or PAL['wood']
        o, u_v, v_v, n_v = V(p0), V(u_ax).normalized(), V(v_ax).normalized(), V(n_ax).normalized()
        self.poly([o, o + u_v * width, o + u_v * width + v_v * height, o + v_v * height],
                  COL['wood_seam'], normal=n_v)
        if vertical:
            # Swap axes for vertical planks
            u_v, v_v = v_v, u_v
            width, height = height, width
            if openings:
                openings = [(oy0, oy1, ox0, ox1) for ox0, ox1, oy0, oy1 in openings]
        dh = height / rows
        gap = 0.014
        for r in range(rows):
            y0 = r * dh
            y1 = (r + 1) * dh
            intervals = [(0.0, width)]
            if openings:
                for ox0, ox1, oy0, oy1 in openings:
                    if oy1 <= y0 + 0.02 or oy0 >= y1 - 0.02:
                        continue
                    nxt = []
                    for a, b in intervals:
                        if a < ox0:
                            nxt.append((a, min(b, ox0)))
                        if b > ox1:
                            nxt.append((max(a, ox1), b))
                    intervals = [(a, b) for a, b in nxt if b - a > 0.12]
            for xa, xb in intervals:
                x = xa
                while x < xb - 0.04:
                    bw = u(1.35, 2.75)
                    if xb - (x + bw) < 0.45:
                        bw = xb - x
                    dd = depth * u(0.85, 1.18)
                    self.bevel_block(
                        o + u_v * (x + gap) + v_v * (y0 + gap),
                        u_v, v_v, n_v,
                        bw - gap * 2, dh - gap * 2,
                        dd, 0.018, pick(pal, 0.09), moss=moss
                    )
                    x += bw

    def tile_roof_quad(self, p_bl, p_br, p_tr, p_tl, rows, cols, pal,
                       barrel=True, moss=0.35, backing_col=None):
        """Tile-by-tile sculpted roof slope (trapezoid or rectangle)."""
        p_bl, p_br, p_tr, p_tl = V(p_bl), V(p_br), V(p_tr), V(p_tl)
        n_v = (p_br - p_bl).cross(p_tl - p_bl).normalized()
        # Dark backing underlayment
        bcol = backing_col if backing_col is not None else pal[0] * 0.32
        self.poly([p_bl, p_br, p_tr, p_tl], bcol, normal=n_v)
        nw = self._norm_xform(n_v)

        for j in range(rows):
            v0 = j / rows
            v1 = (j + 1) / rows
            # Slight overlap downwards
            v0_ext = max(-0.04, v0 - 0.03)
            a0 = p_bl.lerp(p_tl, v0_ext)
            b0 = p_br.lerp(p_tr, v0_ext)
            a1 = p_bl.lerp(p_tl, v1)
            b1 = p_br.lerp(p_tr, v1)
            row_len = (b0 - a0).length
            # Scale column count proportionally for trapezoids!
            base_len = (p_br - p_bl).length
            n_col = max(1, round(cols * (row_len / max(base_len, 0.1))))
            for i in range(n_col):
                u0 = i / n_col
                u1 = (i + 1) / n_col
                um = 0.5 * (u0 + u1)
                c = pick(pal, 0.13)
                if u(0, 1) < 0.06:
                    c = c * 0.68  # weathered dark tile accent
                h_lip = u(0.075, 0.105) if barrel else u(0.055, 0.078)
                h_top = 0.015
                q_bl = a0.lerp(b0, u0)
                q_br = a0.lerp(b0, u1)
                q_bm = a0.lerp(b0, um)
                q_tl = a1.lerp(b1, u0)
                q_tr = a1.lerp(b1, u1)
                q_tm = a1.lerp(b1, um)
                if barrel:
                    # 2 angled curved-ridge faces + 1 front lip triangle = 3 polys/tile
                    bl_o = q_bl + n_v * 0.02
                    br_o = q_br + n_v * 0.02
                    bm_o = q_bm + n_v * h_lip
                    tl_o = q_tl + n_v * 0.01
                    tr_o = q_tr + n_v * 0.01
                    tm_o = q_tm + n_v * (h_lip * 0.45)
                    c1 = weather(self._xform(bm_o), c * 1.06, nw.z, moss)
                    c2 = weather(self._xform(br_o), c * 0.84, nw.z, moss)
                    self.poly([bl_o, bm_o, tm_o, tl_o], [c1, c1 * 1.04, c1 * 0.78, c1 * 0.74], normal=n_v)
                    self.poly([bm_o, br_o, tr_o, tm_o], [c2 * 1.05, c2, c2 * 0.74, c2 * 0.78], normal=n_v)
                    self.poly([bl_o, br_o, bm_o], c * 0.45, normal=-(a1 - a0))
                else:
                    # Overlapping wooden shingle (1 sloped top + 1 front thick lip = 2 polys/shingle)
                    gap = 0.04
                    sl = a0.lerp(b0, u0 + gap / n_col) + n_v * h_lip
                    sr = a0.lerp(b0, u1 - gap / n_col) + n_v * h_lip
                    tl_o = a1.lerp(b1, u0 + gap / n_col) + n_v * h_top
                    tr_o = a1.lerp(b1, u1 - gap / n_col) + n_v * h_top
                    bl_base = a0.lerp(b0, u0 + gap / n_col) + n_v * 0.01
                    br_base = a0.lerp(b0, u1 - gap / n_col) + n_v * 0.01
                    cw = weather(self._xform(sl), c, nw.z, moss)
                    self.poly([sl, sr, tr_o, tl_o], [cw * 1.04, cw, cw * 0.76, cw * 0.78], normal=n_v)
                    self.poly([bl_base, br_base, sr, sl], c * 0.48, normal=-(a1 - a0))

    def mossy_boulder(self, cx, cy, z0, rx, ry, rz, seed=1, moss=0.80):
        """Sculpted faceted mossy river boulder using bmesh icosphere + fractal noise (80 tris)."""
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
        s_vec = V((seed * 7.31, seed * 3.17, seed * 1.93))
        for v in bm.verts:
            co = v.co.copy()
            n_val = (noise.fractal(co * 1.25 + s_vec, 0.8, 2.0, 3) * 0.24 +
                     abs(noise.noise(co * 0.85 + s_vec)) * 0.18 - 0.06)
            co = co * (1.0 + n_val)
            co.x *= rx
            co.y *= ry
            co.z *= rz
            if co.z < -rz * 0.35:
                co.z = -rz * 0.35 + (co.z + rz * 0.35) * 0.3
            v.co = V((cx + co.x, cy + co.y, z0 + rz * 0.45 + co.z))
        bm.normal_update()
        for f in bm.faces:
            N = f.normal
            o = f.calc_center_median()
            t = noise.noise(o * 0.55 + s_vec)
            base_c = PAL['stone'][int((t * 0.5 + 0.5) * 4.9) % len(PAL['stone'])] * u(0.76, 1.08)
            ys = max(0.0, min(1.0, (N.z - 0.30) * 2.1 + t * 0.8)) * moss
            c = base_c * (1.0 - ys) + MOSS_COL * u(0.75, 1.22) * ys
            pts = [v.co.copy() for v in f.verts]
            self.poly(pts, [c * u(0.93, 1.07) for _ in pts], normal=N)
        bm.free()

    def build(self, mat_pool):
        me = bpy.data.meshes.new(self.name)
        me.from_pydata(self.verts, [], self.faces)

        used_mats = []
        mat_idx_map = {}
        poly_mats = []
        for mname in self.mats:
            if mname not in mat_idx_map:
                mat_idx_map[mname] = len(used_mats)
                used_mats.append(mname)
                me.materials.append(mat_pool[mname])
            poly_mats.append(mat_idx_map[mname])

        me.polygons.foreach_set('material_index', poly_mats)
        me.polygons.foreach_set('use_smooth', self.smooth)

        uvl = me.uv_layers.new(name='UVMap')
        uv_arr = np.zeros(len(me.loops) * 2, dtype=np.float32)
        me.update()
        for poly in me.polygons:
            n = poly.normal
            t = V((1, 0, 0)) if abs(n.z) > 0.92 else V((0, 0, 1)).cross(n).normalized()
            b = n.cross(t)
            for li in poly.loop_indices:
                co = me.vertices[me.loops[li].vertex_index].co
                uv_arr[li * 2] = co.dot(t) * 0.25
                uv_arr[li * 2 + 1] = co.dot(b) * 0.25
        uvl.data.foreach_set('uv', uv_arr)

        assert len(me.polygons) == len(self.faces), f'{self.name}: face count mismatch'
        flat_cols = np.array([c for fc in self.colors for c in fc], dtype=np.float32)
        assert len(me.loops) == len(flat_cols), f'{self.name}: loop/color mismatch'

        obj = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(obj)
        return obj, flat_cols


# ---------------------------------------------------------------------------
# Shared decorative helpers
# ---------------------------------------------------------------------------

def tea_glass_radius(t, r_bot, r_waist, r_rim):
    """Smooth slender-waisted Turkish tea glass ('ince belli') radius curve for t in [0, 1]."""
    if t <= 0.14:
        u_t = t / 0.14
        return r_bot * (0.93 + 0.07 * math.sin(u_t * math.pi * 0.5))
    elif t <= 0.56:
        u_t = (t - 0.14) / (0.56 - 0.14)
        s = 0.5 - 0.5 * math.cos(u_t * math.pi)
        return r_bot + (r_waist - r_bot) * s
    else:
        u_t = (t - 0.56) / (1.0 - 0.56)
        s = 0.5 - 0.5 * math.cos(u_t * math.pi)
        return r_waist + (r_rim - r_waist) * s


def add_lantern(mb, x, y, z_top, scale=1.0, hanging=True):
    """Hanging or post-mounted Karadeniz lantern with bright 'ampul' bulb."""
    s = scale
    if hanging:
        mb.beam((x, y, z_top), (x, y, z_top - 0.26 * s), 0.05 * s, 0.05 * s, COL['iron'])
        zc = z_top - 0.52 * s
    else:
        zc = z_top + 0.26 * s
    # Bottom base & top cap
    mb.prism(x, y, zc - 0.24 * s, 0.16 * s, 0.20 * s, 0.07 * s, 6, COL['iron'])
    mb.prism(x, y, zc + 0.18 * s, 0.28 * s, 0.05 * s, 0.16 * s, 6, COL['iron'])
    # Glowing ampul core
    mb.prism(x, y, zc - 0.17 * s, 0.16 * s, 0.18 * s, 0.35 * s, 6, COL['white'], mat='ampul', col_vary=0.0)
    # 3 thin corner cage bars
    for i in range(3):
        ang = 2.0 * math.pi * i / 3.0
        r = 0.20 * s
        mb.beam((x + r * math.cos(ang), y + r * math.sin(ang), zc - 0.19 * s),
                (x + r * math.cos(ang), y + r * math.sin(ang), zc + 0.19 * s),
                0.03 * s, 0.03 * s, COL['iron'], caps=False)


def add_sculpted_leaf(mb, base_pt, length, width, arch_z, yaw, pitch, col_main, col_vein=None):
    """Gracefully curved, ribbed 3D leaf blade with central vein."""
    old = mb.push_xf(
        Matrix.Translation(base_pt) @
        Matrix.Rotation(yaw, 4, 'Z') @
        Matrix.Rotation(pitch, 4, 'Y')
    )
    segs = 6
    # Local +X = along leaf length, +Y = width, +Z = curve height
    spine = []
    left_e = []
    right_e = []
    for k in range(segs + 1):
        t = k / segs
        x = t * length
        # Graceful upward-then-outward arch
        z = arch_z * math.sin(t * math.pi * 0.82)
        w = width * math.sin(t * math.pi) ** 0.78
        spine.append(V((x, 0.0, z)))
        left_e.append(V((x, -w * 0.5, z - 0.08 * w)))
        right_e.append(V((x, w * 0.5, z - 0.08 * w)))
    thick = V((0.0, 0.0, -0.055 * width))
    for k in range(segs):
        c1 = vary(col_main, 0.06)
        c2 = vary(col_main * 0.88, 0.05)
        if k == 0:
            mb.poly([spine[0], spine[1], left_e[1]], c1, normal=(0, -0.3, 1))
            mb.poly([spine[0], right_e[1], spine[1]], c2, normal=(0, 0.3, 1))
            mb.poly([spine[0] + thick, left_e[1] + thick, spine[1] + thick], c2 * 0.7, normal=(0, 0, -1))
            mb.poly([spine[0] + thick, spine[1] + thick, right_e[1] + thick], c2 * 0.7, normal=(0, 0, -1))
        elif k == segs - 1:
            mb.poly([spine[k], spine[k + 1], left_e[k]], c1 * 1.08, normal=(0, -0.3, 1))
            mb.poly([spine[k], right_e[k], spine[k + 1]], c2 * 1.08, normal=(0, 0.3, 1))
            mb.poly([spine[k] + thick, left_e[k] + thick, spine[k + 1] + thick], c2 * 0.7, normal=(0, 0, -1))
            mb.poly([spine[k] + thick, spine[k + 1] + thick, right_e[k] + thick], c2 * 0.7, normal=(0, 0, -1))
        else:
            mb.poly([spine[k], spine[k + 1], left_e[k + 1], left_e[k]], c1, normal=(0, -0.3, 1))
            mb.poly([spine[k], right_e[k], right_e[k + 1], spine[k + 1]], c2, normal=(0, 0.3, 1))
            mb.poly([spine[k] + thick, left_e[k] + thick, left_e[k + 1] + thick, spine[k + 1] + thick], c2 * 0.7, normal=(0, 0, -1))
            mb.poly([spine[k] + thick, spine[k + 1] + thick, right_e[k + 1] + thick, right_e[k] + thick], c2 * 0.7, normal=(0, 0, -1))
        if col_vein is not None and k < segs - 1:
            mb.beam(spine[k] + V((0, 0, 0.02)), spine[k + 1] + V((0, 0, 0.02)), 0.055, 0.05, col_vein, caps=False)
    mb.pop_xf(old)


def add_framed_window(mb, cx, cy, z0, w, h, normal_dir, shutters=True, flowerbox=True):
    """Recessed warm glowing window (sicak) with dark timber frame, muntins, shutters & flowerbox."""
    # normal_dir: (nx, ny) unit vector pointing outward from wall
    nx, ny = normal_dir
    yaw = math.atan2(ny, nx) + math.pi * 0.5  # local -Y faces outward!
    old = mb.push_xf(Matrix.Translation((cx, cy, z0)) @ Matrix.Rotation(yaw, 4, 'Z'))
    # Outer frame surround
    fw = 0.09
    mb.box(0.0, -0.05, 0.0, w + fw * 2, 0.14, fw, COL['timber_dark'])
    mb.box(0.0, -0.05, h - fw, w + fw * 2, 0.14, fw, COL['timber_dark'])
    mb.box(-w * 0.5 - fw * 0.5, -0.05, fw, fw, 0.14, h - fw * 2, COL['timber_dark'])
    mb.box(w * 0.5 + fw * 0.5, -0.05, fw, fw, 0.14, h - fw * 2, COL['timber_dark'])
    # Glowing window glass (sicak)
    mb.box(0.0, -0.02, fw * 0.8, w, 0.06, h - fw * 1.6, COL['white'], mat='sicak')
    # Cross muntins
    mb.box(0.0, -0.06, fw * 0.8, 0.05, 0.06, h - fw * 1.6, COL['timber_dark'])
    mb.box(0.0, -0.06, h * 0.52, w, 0.06, 0.05, COL['timber_dark'])
    # Wooden shutters angled slightly open
    if shutters:
        sh_w = w * 0.46
        for side in (-1, 1):
            old_s = mb.push_xf(
                Matrix.Translation((side * (w * 0.5 + fw), -0.08, fw * 0.5)) @
                Matrix.Rotation(side * math.radians(-28), 4, 'Z')
            )
            mb.box(side * sh_w * 0.5, 0.0, 0.0, sh_w, 0.06, h - fw, pick(PAL['wood_dark'], 0.06))
            mb.pop_xf(old_s)
    # Flowerbox with colorful blooms
    if flowerbox:
        mb.box(0.0, -0.16, -0.22, w + 0.16, 0.24, 0.22, pick(PAL['wood'], 0.06))
        mb.box(0.0, -0.16, -0.02, w + 0.04, 0.16, 0.08, COL['moss_mid'])
        for fx in np.linspace(-w * 0.36, w * 0.36, 4):
            mb.sphere(float(fx), -0.16 + u(-0.04, 0.04), 0.09, 0.09, 0.09, 0.09, 5, 4, pick(PAL['flower'], 0.08), smooth=False)
    mb.pop_xf(old)


# ---------------------------------------------------------------------------
# 1. kose_orman (Corner 8 - ORMANLIK ALAN)
#    Hyper-detailed Karadeniz Forest Ranger Lodge & Woodland Camp (NO cone trees!)
# ---------------------------------------------------------------------------

def build_kose_orman():
    mb = MeshBuilder('kose_orman')

    # --- A) Multi-level rugged mossy stone & earth terrace base (Z = 0..0.92) ---
    # Lower mossy forest clearing mound (X in [-6.8, +6.8], Y in [-4.5, +6.6])
    mb.prism(0.0, 0.95, 0.0, 6.75, 6.30, 0.36, 16, COL['moss_dark'],
             angle_offset=0.14, top_col=COL['moss_mid'], scale_x=1.04, scale_y=0.84, col_vary=0.06)
    # Warm compacted earth clearing around campfire pit (front-right)
    mb.prism(2.55, -1.60, 0.34, 2.35, 2.22, 0.06, 12, COL['forest_soil'],
             top_col=COL['forest_soil'], col_vary=0.05)

    # Upper cabin stone terrace (back-left, X = -1.2, Y = +2.3, Z = 0.34..0.92)
    tx, ty = -1.15, 2.25
    tw, td = 7.4, 5.8
    z_terr = 0.92
    mb.box(tx, ty, 0.34, tw, td, z_terr - 0.34, COL['mortar'], top_col=COL['moss_mid'], nx=4, ny=3, col_vary=0.05)
    # Stone-by-stone retaining walls on front (-Y), right (+X), and left (-X) edges of upper terrace
    mb.stone_wall((tx - tw * 0.5, ty - td * 0.5 - 0.02, 0.34), (1, 0, 0), (0, 0, 1), (0, -1, 0),
                  tw, z_terr - 0.34, 2, depth=0.12, moss=0.75)
    mb.stone_wall((tx + tw * 0.5 + 0.02, ty - td * 0.5, 0.34), (0, 1, 0), (0, 0, 1), (1, 0, 0),
                  td, z_terr - 0.34, 2, depth=0.12, moss=0.75)
    mb.stone_wall((tx - tw * 0.5 - 0.02, ty + td * 0.5, 0.34), (0, -1, 0), (0, 0, 1), (-1, 0, 0),
                  td, z_terr - 0.34, 2, depth=0.12, moss=0.75)

    # 12 sculpted mossy river boulders (kaya-style) around terrace & perimeter
    boulders = [
        (-5.7, 4.6, 0.15, 0.95, 0.78, 0.68, 1),
        (-6.0, 1.4, 0.12, 0.85, 0.72, 0.56, 2),
        (-5.5, -1.6, 0.08, 0.75, 0.62, 0.48, 3),
        (-3.6, -3.5, 0.06, 0.68, 0.52, 0.40, 4),
        (5.6, 4.2, 0.12, 0.92, 0.80, 0.66, 5),
        (6.0, 1.2, 0.10, 0.82, 0.68, 0.54, 6),
        (5.4, -2.0, 0.08, 0.74, 0.58, 0.45, 7),
        (3.8, 5.4, 0.14, 0.98, 0.76, 0.64, 8),
        (-1.8, 5.9, 0.16, 0.90, 0.72, 0.60, 9),
        (0.8, 5.8, 0.15, 0.84, 0.68, 0.55, 10),
        (-0.5, -3.7, 0.06, 0.60, 0.48, 0.34, 11),
        (4.2, -3.4, 0.06, 0.62, 0.50, 0.36, 12),
    ]
    for bx, by, bz, rx, ry, rz, sd in boulders:
        mb.mossy_boulder(bx, by, bz, rx, ry, rz, seed=sd, moss=0.82)

    # --- B) Curved Wooden Footbridge & Stepping-Stone Trail (front-left to cabin) ---
    # Small mossy brook depression under bridge
    mb.prism(-2.2, -2.5, 0.33, 1.35, 1.20, 0.04, 10, COL['water'], scale_x=1.45, scale_y=0.55)
    old_br = mb.push_xf(Matrix.Translation((-2.15, -2.45, 0.36)) @ Matrix.Rotation(math.radians(-16), 4, 'Z'))
    n_planks = 9
    br_len = 2.6
    br_w = 1.32
    # Curved arched wooden deck planks
    for i in range(n_planks):
        t = (i + 0.5) / n_planks
        y_p = -br_len * 0.5 + t * br_len
        arch = 0.24 * math.sin(t * math.pi)
        mb.box(0.0, y_p, arch, br_w, 0.24, 0.09, pick(PAL['wood'], 0.08))
    # Two curved side stringers + rustic handrail posts & rails
    for side in (-1, 1):
        xs = side * (br_w * 0.5 - 0.05)
        for i in range(4):
            t0, t1 = i / 4.0, (i + 1) / 4.0
            y0, y1 = -br_len * 0.5 + t0 * br_len, -br_len * 0.5 + t1 * br_len
            z0_a, z1_a = 0.24 * math.sin(t0 * math.pi), 0.24 * math.sin(t1 * math.pi)
            mb.beam((xs, y0, z0_a - 0.02), (xs, y1, z1_a - 0.02), 0.10, 0.14, COL['timber_dark'], caps=False)
            mb.beam((xs, y0, z0_a + 0.62), (xs, y1, z1_a + 0.62), 0.08, 0.08, COL['timber_dark'], caps=False)
        for yp, tp in ((-br_len * 0.45, 0.05), (0.0, 0.5), (br_len * 0.45, 0.95)):
            za = 0.24 * math.sin(tp * math.pi)
            mb.box(xs, yp, za - 0.05, 0.11, 0.11, 0.74, COL['timber_dark'])
    mb.pop_xf(old_br)

    # Stepping stones connecting bridge to campfire clearing
    for stx, sty, stz in ((-0.4, -2.7, 0.36), (0.35, -2.5, 0.36), (1.05, -2.25, 0.36), (-2.6, -4.15, 0.32)):
        mb.prism(stx, sty, stz, 0.34, 0.30, 0.07, 7, pick(PAL['stone'], 0.08), scale_x=1.2, scale_y=0.85)

    # --- C) Hyper-Detailed Karadeniz Timber Forest Ranger Lodge (X=-1.2, Y=+2.2) ---
    old_c = mb.push_xf(Matrix.Translation((-1.25, 2.25, z_terr)) @ Matrix.Rotation(math.radians(-10), 4, 'Z'))
    cw, cd = 5.4, 4.4  # main cabin body
    z_fnd = 1.05       # stone foundation height
    z_wall = 3.25      # main timber wall top
    z_peak = 5.65      # roof ridge peak

    # 1. Stone-by-stone masonry foundation (Z = 0..1.05)
    mb.box(0.0, 0.35, 0.0, cw, cd, z_fnd, COL['mortar'], top_col=COL['timber_mid'])
    mb.stone_wall((-cw * 0.5, 0.35 - cd * 0.5 - 0.01, 0.0), (1, 0, 0), (0, 0, 1), (0, -1, 0), cw, z_fnd, 3, depth=0.10, moss=0.65)
    mb.stone_wall((cw * 0.5, 0.35 + cd * 0.5 + 0.01, 0.0), (-1, 0, 0), (0, 0, 1), (0, 1, 0), cw, z_fnd, 3, depth=0.10, moss=0.65)
    mb.stone_wall((cw * 0.5 + 0.01, 0.35 - cd * 0.5, 0.0), (0, 1, 0), (0, 0, 1), (1, 0, 0), cd, z_fnd, 3, depth=0.10, moss=0.65)
    mb.stone_wall((-cw * 0.5 - 0.01, 0.35 + cd * 0.5, 0.0), (0, -1, 0), (0, 0, 1), (-1, 0, 0), cd, z_fnd, 3, depth=0.10, moss=0.65)
    # Cellar timber door on front foundation
    mb.box(-1.35, 0.35 - cd * 0.5 - 0.08, 0.04, 0.85, 0.12, 0.82, COL['timber_dark'])

    # 2. Plank-by-plank timber cabin walls (Z = 1.05..3.25)
    wall_h = z_wall - z_fnd
    y_fr = 0.35 - cd * 0.5
    y_bk = 0.35 + cd * 0.5
    mb.box(0.0, 0.35, z_fnd, cw - 0.04, cd - 0.04, wall_h, COL['wood_seam'])
    # Front wall with door + window openings
    mb.plank_wall((-cw * 0.5, y_fr - 0.01, z_fnd), (1, 0, 0), (0, 0, 1), (0, -1, 0),
                  cw, wall_h, 7, openings=[(1.95, 3.25, 0.0, 1.80), (0.45, 1.55, 0.55, 1.65), (3.80, 4.90, 0.55, 1.65)], moss=0.25)
    # Back wall
    mb.plank_wall((cw * 0.5, y_bk + 0.01, z_fnd), (-1, 0, 0), (0, 0, 1), (0, 1, 0), cw, wall_h, 7, moss=0.35)
    # Right wall with window opening
    mb.plank_wall((cw * 0.5 + 0.01, y_fr, z_fnd), (0, 1, 0), (0, 0, 1), (1, 0, 0),
                  cd, wall_h, 7, openings=[(1.5, 2.7, 0.55, 1.65)], moss=0.30)
    # Left wall (chimney sits here)
    mb.plank_wall((-cw * 0.5 - 0.01, y_bk, z_fnd), (0, -1, 0), (0, 0, 1), (-1, 0, 0), cd, wall_h, 7, moss=0.35)

    # Heavy dark-timber corner posts & projecting notched log ends
    for sx in (-1, 1):
        for sy in (-1, 1):
            px_c = sx * (cw * 0.5 + 0.04)
            py_c = 0.35 + sy * (cd * 0.5 + 0.04)
            mb.box(px_c, py_c, z_fnd, 0.24, 0.24, wall_h + 0.10, COL['timber_dark'])
            for k in range(5):
                zk = z_fnd + 0.25 + k * 0.42
                mb.box(px_c + sx * 0.14, py_c, zk, 0.26, 0.16, 0.16, pick(PAL['wood_dark'], 0.06))
                mb.box(px_c, py_c + sy * 0.14, zk + 0.20, 0.16, 0.26, 0.16, pick(PAL['wood_dark'], 0.06))

    # Front cabin door (wooden frame + glowing top pane)
    mb.box(-0.10, y_fr - 0.06, z_fnd, 1.15, 0.14, 1.82, COL['timber_dark'])
    mb.box(-0.10, y_fr - 0.04, z_fnd + 0.04, 0.94, 0.10, 1.68, pick(PAL['wood'], 0.05))
    mb.box(-0.10, y_fr - 0.08, z_fnd + 1.02, 0.56, 0.06, 0.54, COL['white'], mat='sicak')
    # Framed glowing windows with shutters & flower boxes
    add_framed_window(mb, -1.70, y_fr - 0.04, z_fnd + 0.62, 0.95, 0.98, (0, -1), shutters=True, flowerbox=True)
    add_framed_window(mb, 1.65, y_fr - 0.04, z_fnd + 0.62, 0.95, 0.98, (0, -1), shutters=True, flowerbox=True)
    add_framed_window(mb, cw * 0.5 + 0.04, 0.25, z_fnd + 0.62, 1.05, 0.98, (1, 0), shutters=True, flowerbox=True)

    # 3. Front Covered Porch ("Hayat") with carved posts, railing & wooden stairs
    porch_d = 1.55
    y_p0 = y_fr - porch_d
    # Porch timber deck & support piers
    mb.box(0.0, y_fr - porch_d * 0.5, z_fnd - 0.16, cw + 0.18, porch_d + 0.10, 0.20, COL['timber_mid'], nx=4, ny=2, col_vary=0.05)
    for sx in (-2.45, -0.85, 0.85, 2.45):
        mb.box(sx, y_p0 + 0.16, 0.0, 0.28, 0.28, z_fnd - 0.14, pick(PAL['stone'], 0.07))
    # 4 porch columns + diagonal Karadeniz knee braces
    for sx in (-2.45, -0.88, 0.88, 2.45):
        mb.box(sx, y_p0 + 0.14, z_fnd, 0.20, 0.20, wall_h, COL['timber_dark'])
        mb.box(sx, y_p0 + 0.14, z_fnd, 0.30, 0.30, 0.16, COL['timber_mid'])
    for sx in (-2.45, 2.45):
        sg = -1 if sx > 0 else 1
        mb.beam((sx, y_p0 + 0.14, z_wall - 0.72), (sx + sg * 0.55, y_p0 + 0.14, z_wall - 0.14), 0.11, 0.11, COL['timber_dark'])
    # Porch eaves beam
    mb.box(0.0, y_p0 + 0.14, z_wall - 0.18, cw + 0.24, 0.22, 0.22, COL['timber_dark'])
    # Porch wooden railings (left & right of central stair opening)
    for rx0, rx1 in ((-2.45, -0.88), (0.88, 2.45)):
        rm = 0.5 * (rx0 + rx1)
        rl = rx1 - rx0
        mb.box(rm, y_p0 + 0.14, z_fnd + 0.78, rl, 0.12, 0.10, COL['timber_dark'])
        mb.box(rm, y_p0 + 0.14, z_fnd + 0.16, rl, 0.09, 0.08, COL['timber_dark'])
        for bx_r in np.linspace(rx0 + 0.22, rx1 - 0.22, 5):
            mb.box(float(bx_r), y_p0 + 0.14, z_fnd + 0.18, 0.07, 0.07, 0.60, pick(PAL['wood'], 0.06))
    # Side porch railings
    for sx in (-2.45, 2.45):
        mb.box(sx, y_fr - porch_d * 0.5, z_fnd + 0.78, 0.12, porch_d, 0.10, COL['timber_dark'])
        for by_r in np.linspace(y_p0 + 0.34, y_fr - 0.20, 4):
            mb.box(sx, float(by_r), z_fnd + 0.16, 0.07, 0.07, 0.62, pick(PAL['wood'], 0.06))
    # Wide wooden front porch stairs (5 steps descending to z = 0)
    for k in range(5):
        st_z = z_fnd * (4 - k) / 5.0
        st_y = y_p0 - 0.14 - k * 0.26
        mb.box(0.0, st_y, st_z - 0.12, 1.72, 0.28, 0.16, pick(PAL['wood'], 0.06))
    for side in (-1, 1):
        mb.beam((side * 0.88, y_p0 + 0.12, z_fnd + 0.78), (side * 0.88, y_p0 - 1.32, 0.58), 0.09, 0.09, COL['timber_dark'])
        mb.box(side * 0.88, y_p0 - 1.32, 0.0, 0.12, 0.12, 0.62, COL['timber_dark'])
    # Hanging porch lantern (ampul!)
    add_lantern(mb, 0.0, y_p0 + 0.18, z_wall - 0.16, scale=0.88, hanging=True)

    # 4. Cantilevered Loft Gable & Shingle-by-Shingle Pitched Karadeniz Roof (Z = 3.25..5.65)
    # Front & back triangular gables with vertical timber siding
    for gy, gny in ((y_fr - 0.22, -1), (y_bk + 0.12, 1)):
        p_l = (-cw * 0.52, gy, z_wall)
        p_r = (cw * 0.52, gy, z_wall)
        p_t = (0.0, gy, z_peak)
        mb.poly([p_l, p_r, p_t], pick(PAL['wood'], 0.05), normal=(0, gny, 0))
        # Vertical decorative timber battens on gable
        for bx_g in (-1.9, -1.2, -0.5, 0.5, 1.2, 1.9):
            gh_b = (z_peak - z_wall) * max(0.0, 1.0 - abs(bx_g) / (cw * 0.52))
            if gh_b > 0.25:
                mb.box(bx_g, gy + gny * 0.04, z_wall, 0.08, 0.06, gh_b - 0.08, COL['timber_dark'])
    # Glowing triangular/arched loft attic window on front gable (sicak)
    add_framed_window(mb, 0.0, y_fr - 0.26, z_wall + 0.42, 0.92, 0.96, (0, -1), shutters=False, flowerbox=False)

    # Overhanging shingle-by-shingle pitched roof covering main cabin + front porch!
    rx_roof = cw * 0.5 + 0.78
    y_rf0 = y_p0 - 0.48
    y_rf1 = y_bk + 0.62
    z_eave = z_wall - 0.22
    # Exposed dark timber rafters under front & back eaves
    for side in (-1, 1):
        for ry_r in np.linspace(y_rf0 + 0.25, y_rf1 - 0.25, 7):
            mb.beam((0.0, float(ry_r), z_peak - 0.12), (side * rx_roof, float(ry_r), z_eave - 0.06),
                    0.11, 0.14, COL['timber_dark'], caps=False)
    # Left & right roof slopes (tile-by-tile wooden shingles!)
    mb.tile_roof_quad((-rx_roof, y_rf0, z_eave), (-rx_roof, y_rf1, z_eave),
                      (0.0, y_rf1, z_peak), (0.0, y_rf0, z_peak),
                      rows=8, cols=13, pal=PAL['shingle'], barrel=False, moss=0.45)
    mb.tile_roof_quad((rx_roof, y_rf1, z_eave), (rx_roof, y_rf0, z_eave),
                      (0.0, y_rf0, z_peak), (0.0, y_rf1, z_peak),
                      rows=8, cols=13, pal=PAL['shingle'], barrel=False, moss=0.45)
    # Carved fascia bargeboards & heavy ridge beam with finial
    for yf in (y_rf0, y_rf1):
        mb.beam((-rx_roof, yf, z_eave + 0.04), (0.0, yf, z_peak + 0.08), 0.14, 0.20, COL['timber_dark'])
        mb.beam((rx_roof, yf, z_eave + 0.04), (0.0, yf, z_peak + 0.08), 0.14, 0.20, COL['timber_dark'])
    mb.beam((0.0, y_rf0 - 0.12, z_peak + 0.10), (0.0, y_rf1 + 0.12, z_peak + 0.10), 0.24, 0.24, COL['timber_dark'])
    mb.prism(0.0, y_rf0 - 0.06, z_peak + 0.16, 0.10, 0.03, 0.62, 6, COL['timber_dark'])

    # 5. Tall Stone-by-Stone Chimney on left cabin side (Z = 0..6.35)
    ch_x, ch_y = -cw * 0.5 - 0.36, 0.85
    ch_w, ch_d = 0.96, 1.12
    ch_h = 6.15
    mb.box(ch_x, ch_y, 0.0, ch_w, ch_d, ch_h, COL['mortar'])
    mb.stone_wall((ch_x - ch_w * 0.5 - 0.01, ch_y + ch_d * 0.5, 0.0), (0, -1, 0), (0, 0, 1), (-1, 0, 0), ch_d, ch_h, 11, depth=0.07, moss=0.55)
    mb.stone_wall((ch_x - ch_w * 0.5, ch_y - ch_d * 0.5 - 0.01, 0.0), (1, 0, 0), (0, 0, 1), (0, -1, 0), ch_w, ch_h, 11, depth=0.07, moss=0.55)
    mb.stone_wall((ch_x + ch_w * 0.5, ch_y + ch_d * 0.5 + 0.01, 0.0), (-1, 0, 0), (0, 0, 1), (0, 1, 0), ch_w, ch_h, 11, depth=0.07, moss=0.55)
    # Chimney cap & terracotta flue pot
    mb.box(ch_x, ch_y, ch_h, ch_w + 0.24, ch_d + 0.24, 0.16, COL['plaza_dark'])
    mb.prism(ch_x, ch_y, ch_h + 0.16, 0.22, 0.18, 0.38, 8, PAL['terracotta'][0])

    # 6. Side Firewood Lean-To on right cabin wall + stacked firewood pile
    lx0 = cw * 0.5 + 0.04
    lx1 = cw * 0.5 + 1.25
    mb.box(lx1 - 0.08, 1.35, 0.0, 0.14, 0.14, 1.85, COL['timber_dark'])
    mb.box(lx1 - 0.08, -0.45, 0.0, 0.14, 0.14, 1.85, COL['timber_dark'])
    mb.tile_roof_quad((lx1 + 0.18, -0.62, 1.78), (lx1 + 0.18, 1.52, 1.78),
                      (lx0, 1.52, 2.38), (lx0, -0.62, 2.38),
                      rows=3, cols=5, pal=PAL['shingle'], barrel=False, moss=0.40)
    # Stacked split firewood logs under lean-to
    for row in range(4):
        for col_i in range(5):
            ly = -0.22 + col_i * 0.34 + (row % 2) * 0.08
            lz = 0.14 + row * 0.24
            mb.beam((lx0 + 0.12, ly, lz), (lx1 - 0.12, ly, lz), 0.22, 0.20, pick(PAL['wood'], 0.10))

    mb.pop_xf(old_c)

    # --- D) Cozy Woodland Campfire Pit in front-right (X = +2.55, Y = -1.60) ---
    fx, fy, fz = 2.55, -1.60, 0.40
    mb.prism(fx, fy, fz, 0.84, 0.78, 0.06, 12, COL['ash'], top_col=COL['ash'])
    # Ring of 12 sculpted stones
    for i in range(12):
        ang = 2.0 * math.pi * i / 12.0 + 0.1
        mb.mossy_boulder(fx + 0.96 * math.cos(ang), fy + 0.96 * math.sin(ang), fz - 0.04,
                         0.26, 0.22, 0.22, seed=20 + i, moss=0.35)
    # Crossed campfire logs
    for ang in (0.15, 0.95, 1.75, 2.55):
        dx, dy = 0.72 * math.cos(ang), 0.72 * math.sin(ang)
        mb.beam((fx - dx, fy - dy, fz + 0.08), (fx + dx * 0.70, fy + dy * 0.70, fz + 0.38),
                0.15, 0.15, COL['trunk'])
    # Iron cooking tripod + hanging cast-iron kettle (Agent 2 adds animated flame!)
    apex = (fx, fy, fz + 2.15)
    for i in range(3):
        ang = 2.0 * math.pi * i / 3.0 + 0.45
        foot = (fx + 1.18 * math.cos(ang), fy + 1.18 * math.sin(ang), fz - 0.02)
        mb.beam(foot, apex, 0.075, 0.075, COL['iron'])
    mb.beam(apex, (fx, fy, fz + 1.28), 0.04, 0.04, COL['iron'])
    mb.sphere(fx, fy, fz + 1.05, 0.32, 0.32, 0.26, 10, 6, COL['iron'], smooth=True)
    mb.prism(fx, fy, fz + 1.24, 0.22, 0.24, 0.08, 10, COL['iron_mid'])

    # 2 Carved log benches facing the campfire
    for bx_b, by_b, byaw in ((4.05, -2.75, math.radians(46)), (1.15, -3.25, math.radians(-32))):
        old_b = mb.push_xf(Matrix.Translation((bx_b, by_b, 0.36)) @ Matrix.Rotation(byaw, 4, 'Z'))
        mb.prism(-0.68, 0.0, 0.0, 0.17, 0.15, 0.40, 7, COL['trunk'])
        mb.prism(0.68, 0.0, 0.0, 0.17, 0.15, 0.40, 7, COL['trunk'])
        mb.box(0.0, 0.0, 0.38, 1.92, 0.48, 0.24, pick(PAL['wood'], 0.06), nx=3, col_vary=0.05)
        mb.pop_xf(old_b)

    # Rustic wooden trail signpost (X = +4.65, Y = -2.25)
    spx, spy = 4.65, -2.25
    mb.prism(spx, spy, 0.34, 0.11, 0.09, 2.35, 7, COL['timber_dark'])
    for sz_s, syaw in ((2.12, math.radians(-22)), (1.72, math.radians(28))):
        old_s = mb.push_xf(Matrix.Translation((spx, spy, sz_s)) @ Matrix.Rotation(syaw, 4, 'Z'))
        mb.box(0.38, 0.0, 0.0, 1.05, 0.10, 0.28, pick(PAL['wood'], 0.07))
        mb.poly([(0.90, -0.05, 0.0), (1.18, 0.0, 0.14), (0.90, -0.05, 0.28)], pick(PAL['wood'], 0.06), normal=(0, -1, 0))
        mb.poly([(0.90, 0.05, 0.28), (1.18, 0.0, 0.14), (0.90, 0.05, 0.0)], pick(PAL['wood'], 0.06), normal=(0, 1, 0))
        mb.pop_xf(old_s)

    return mb


# ---------------------------------------------------------------------------
# 2. kose_festival (Corner 16 - CAY FESTIVALI)
#    Grand 2-Story Rize Tea Festival Pavilion, Amphitheater Plaza & Semaver
# ---------------------------------------------------------------------------

def build_kose_festival():
    mb = MeshBuilder('kose_festival')

    # --- A) Tiered Octagonal Stone-by-Stone Plaza & Grand Front Staircase (Z = 0..0.96) ---
    px, py = 0.0, 1.05
    z_p1 = 0.44
    z_p2 = 0.92
    # Lower octagonal terrace (r = 6.7 -> X in [-6.7, +6.7], Y in [-4.5, +6.8])
    mb.prism(px, py, 0.0, 6.65, 6.55, z_p1, 8, COL['plaza_dark'],
             angle_offset=math.pi / 8.0, top_col=COL['plaza_mid'], scale_x=1.04, scale_y=0.86, col_vary=0.04)
    # Upper octagonal plaza (r = 5.95)
    mb.prism(px, py, z_p1, 5.95, 5.88, z_p2 - z_p1, 8, COL['plaza_mid'],
             angle_offset=math.pi / 8.0, top_col=COL['plaza_light'], scale_x=1.04, scale_y=0.86, col_vary=0.04)
    # Decorative radial stone trim ring
    mb.prism(px, py, z_p2 - 0.04, 5.92, 5.92, 0.08, 8, COL['timber_dark'],
             angle_offset=math.pi / 8.0, cap_top=False, cap_bot=False, scale_x=1.04, scale_y=0.86)

    # Grand front staircase (Y = -4.65..-3.55, width = 4.2) with carved stone balustrades
    for k in range(5):
        sz_st = z_p2 * (5 - k) / 5.0
        sy_st = -3.72 - k * 0.22
        mb.box(0.0, sy_st, 0.0, 4.10 + k * 0.14, 0.26, sz_st, pick(PAL['stone_warm'], 0.05), nx=4)
    # Carved stone staircase cheek walls + 4 warm stone pedestal lanterns (ampul!)
    for side in (-1, 1):
        mb.box(side * 2.28, -4.12, 0.0, 0.46, 1.25, z_p2 + 0.22, COL['plaza_mid'])
        mb.box(side * 2.28, -4.52, 0.0, 0.56, 0.56, z_p2 + 0.52, COL['plaza_light'])
        add_lantern(mb, side * 2.28, -4.52, z_p2 + 0.52, scale=0.85, hanging=False)
        # Rear-flank plaza stone lantern pillars
        mb.box(side * 5.65, 1.25, z_p2, 0.50, 0.50, 0.72, COL['plaza_mid'])
        add_lantern(mb, side * 5.65, 1.25, z_p2 + 0.72, scale=0.85, hanging=False)

    # 4 Stone planter boxes filled with lush tea leaves flanking the plaza
    for sx, sy, yaw in ((-3.85, -3.55, 0.35), (3.85, -3.55, -0.35), (-5.55, -0.45, 1.2), (5.55, -0.45, -1.2)):
        old_pl = mb.push_xf(Matrix.Translation((sx, sy, z_p2)) @ Matrix.Rotation(yaw, 4, 'Z'))
        mb.box(0.0, 0.0, 0.0, 1.55, 0.68, 0.44, COL['plaza_mid'], nx=2)
        mb.box(0.0, 0.0, 0.38, 1.38, 0.52, 0.10, COL['forest_soil'])
        for lx in (-0.42, 0.0, 0.42):
            add_sculpted_leaf(mb, (lx, 0.0, 0.46), 0.65, 0.30, 0.28, u(-0.6, 0.6), -0.55, pick(PAL['leaf'], 0.08))
            add_sculpted_leaf(mb, (lx, 0.0, 0.46), 0.62, 0.28, 0.26, math.pi + u(-0.6, 0.6), -0.55, pick(PAL['leaf'], 0.08))
        mb.pop_xf(old_pl)

    # --- B) Grand 2-Story Karadeniz Tea Pavilion / Stage (Y = +2.3, w = 9.4, d = 5.0, Z = 0.92..9.35) ---
    sx, sy = 0.0, 2.35
    sw, sd = 9.2, 4.8
    z_st = z_p2 + 0.58   # stage deck = 1.50
    z_g2 = 4.35          # 2nd floor gallery deck
    z_e2 = 6.55          # upper roof eave
    z_top = 8.95         # upper roof ridge

    # Stone-by-stone stage plinth
    mb.box(sx, sy, z_p2, sw, sd, z_st - z_p2, COL['mortar'], top_col=COL['timber_mid'])
    mb.stone_wall((-sw * 0.5, sy - sd * 0.5 - 0.01, z_p2), (1, 0, 0), (0, 0, 1), (0, -1, 0), sw, z_st - z_p2, 2, depth=0.09, moss=0.35)
    # Front stage steps
    mb.box(sx, sy - sd * 0.5 - 0.26, z_p2, 3.4, 0.52, 0.32, COL['timber_dark'])
    mb.box(sx, sy - sd * 0.5 - 0.48, z_p2, 3.6, 0.24, 0.16, COL['timber_mid'])

    # Ground floor stone-by-stone side piers + arched timber colonnade (6 front columns)
    y_sf = sy - sd * 0.5 + 0.28
    y_sb = sy + sd * 0.5 - 0.28
    for side in (-1, 1):
        # Side stone-and-timber end walls
        wx = side * (sw * 0.5 - 0.16)
        mb.box(wx, sy + 0.25, z_st, 0.34, sd - 0.70, z_g2 - z_st, COL['mortar'])
        mb.stone_wall((wx + side * 0.18, sy - sd * 0.5 + 0.60 if side > 0 else sy + sd * 0.5 - 0.10, z_st),
                      (0, side, 0), (0, 0, 1), (side, 0, 0), sd - 0.70, z_g2 - z_st, 6, depth=0.08, moss=0.30)
    # 6 Front carved timber columns + arched knee braces
    col_xs = [-4.25, -2.55, -0.85, 0.85, 2.55, 4.25]
    for cx_c in col_xs:
        mb.box(cx_c, y_sf, z_st, 0.30, 0.30, z_g2 - z_st, COL['timber_dark'])
        mb.box(cx_c, y_sf, z_st, 0.44, 0.44, 0.24, COL['plaza_light'])
        mb.box(cx_c, y_sf, z_g2 - 0.34, 0.42, 0.42, 0.22, COL['timber_mid'])
    # Arched diagonal knee braces between columns
    for i in range(len(col_xs) - 1):
        xa, xb = col_xs[i], col_xs[i + 1]
        mb.beam((xa + 0.10, y_sf, z_g2 - 0.88), (xa + 0.58, y_sf, z_g2 - 0.22), 0.13, 0.13, COL['timber_dark'])
        mb.beam((xb - 0.10, y_sf, z_g2 - 0.88), (xb - 0.58, y_sf, z_g2 - 0.22), 0.13, 0.13, COL['timber_dark'])
    # Warm glowing stage interior backdrop (sicak!) framed in ornate wooden lattice
    mb.box(sx, y_sb + 0.10, z_st, sw - 0.60, 0.20, z_g2 - z_st, COL['timber_mid'])
    mb.box(sx, y_sb - 0.02, z_st + 0.22, sw - 1.35, 0.08, z_g2 - z_st - 0.56, COL['white'], mat='sicak')
    for mx in (-2.6, -1.3, 0.0, 1.3, 2.6):
        mb.box(mx, y_sb - 0.06, z_st + 0.18, 0.14, 0.10, z_g2 - z_st - 0.48, COL['timber_dark'])
    mb.box(sx, y_sb - 0.06, z_st + 1.55, sw - 1.25, 0.10, 0.14, COL['timber_dark'])

    # Lower sweeping tile-by-tile eave skirt (front & sides, Z = 4.10..4.75)
    mb.box(sx, sy, z_g2 - 0.18, sw + 0.55, sd + 0.55, 0.22, COL['timber_dark'])
    mb.tile_roof_quad((-sw * 0.5 - 0.65, sy - sd * 0.5 - 0.72, z_g2 - 0.34),
                      (sw * 0.5 + 0.65, sy - sd * 0.5 - 0.72, z_g2 - 0.34),
                      (sw * 0.5 + 0.15, sy - sd * 0.5 + 0.15, z_g2 + 0.14),
                      (-sw * 0.5 - 0.15, sy - sd * 0.5 + 0.15, z_g2 + 0.14),
                      rows=3, cols=20, pal=PAL['terracotta'], barrel=True, moss=0.22)

    # Projecting 2nd-Story Wooden Gallery & Göz-Dolma Upper Pavilion (Z = 4.35..6.55)
    uw, ud = 8.4, 4.2
    y_uf = sy - ud * 0.5
    y_ub = sy + ud * 0.5
    # Upper gallery core & warm glowing arched windows (sicak!)
    mb.box(sx, sy + 0.25, z_g2, uw - 0.8, ud - 0.6, z_e2 - z_g2, COL['timber_mid'])
    # Glowing upper gallery windows across front
    for wx_u in (-2.55, -0.85, 0.85, 2.55):
        add_framed_window(mb, wx_u, y_uf + 0.30, z_g2 + 0.52, 1.15, 1.32, (0, -1), shutters=False, flowerbox=False)
    # Göz-dolma (stone-and-timber grid) on upper side walls
    for side in (-1, 1):
        wx_s = side * (uw * 0.5 - 0.38)
        mb.stone_wall((wx_s + side * 0.02, sy - ud * 0.5 + 0.30 if side > 0 else sy + ud * 0.5 - 0.30, z_g2),
                      (0, side, 0), (0, 0, 1), (side, 0, 0), ud - 0.60, z_e2 - z_g2, 4, pal=PAL['stone_warm'], depth=0.06, moss=0.20)
        # Timber grid overlay
        for gz in (z_g2 + 0.72, z_g2 + 1.44):
            mb.box(wx_s + side * 0.06, sy + 0.15, gz, 0.08, ud - 0.50, 0.10, COL['timber_dark'])
    # Upper gallery balcony railings (intricate dark-timber lattice!)
    y_bal = y_uf - 0.32
    mb.box(sx, y_bal, z_g2 + 0.88, uw + 0.20, 0.12, 0.10, COL['timber_dark'])
    mb.box(sx, y_bal, z_g2 + 0.16, uw + 0.20, 0.10, 0.09, COL['timber_dark'])
    for bx_u in np.linspace(-uw * 0.5, uw * 0.5, 15):
        mb.box(float(bx_u), y_bal, z_g2 + 0.16, 0.08, 0.08, 0.74, COL['timber_dark'])
    # 6 Upper balcony columns supporting main roof
    for cx_u in (-4.10, -2.45, -0.82, 0.82, 2.45, 4.10):
        mb.box(cx_u, y_bal, z_g2, 0.22, 0.22, z_e2 - z_g2, COL['timber_dark'])
    mb.box(sx, y_bal, z_e2 - 0.20, uw + 0.40, 0.22, 0.22, COL['timber_dark'])

    # Grand Upper Tile-by-Tile Hipped Karadeniz Roof (Z = 6.45..8.95)
    rx_m = uw * 0.5 + 0.92
    ry_m = ud * 0.5 + 0.88
    ridge_x = 2.45
    z_rb = z_e2 - 0.08
    mb.box(sx, sy, z_rb - 0.16, rx_m * 2.0, ry_m * 2.0, 0.18, COL['timber_dark'])
    fl = (-rx_m, sy - ry_m, z_rb)
    fr = (rx_m, sy - ry_m, z_rb)
    br = (rx_m, sy + ry_m, z_rb)
    bl = (-rx_m, sy + ry_m, z_rb)
    rl = (-ridge_x, sy, z_top)
    rr = (ridge_x, sy, z_top)
    # 4 tile-by-tile hipped slopes!
    mb.tile_roof_quad(fl, fr, rr, rl, rows=6, cols=20, pal=PAL['terracotta'], barrel=True, moss=0.22)
    mb.tile_roof_quad(br, bl, rl, rr, rows=6, cols=20, pal=PAL['terracotta'], barrel=True, moss=0.26)
    mb.tile_roof_quad(bl, fl, rl, rl, rows=5, cols=10, pal=PAL['terracotta'], barrel=True, moss=0.24)
    mb.tile_roof_quad(fr, br, rr, rr, rows=5, cols=10, pal=PAL['terracotta'], barrel=True, moss=0.24)
    # Ridge & 4 hip cap beams
    mb.beam(rl, rr, 0.26, 0.24, PAL['terracotta'][3])
    for corner, rpt in ((fl, rl), (bl, rl), (fr, rr), (br, rr)):
        mb.beam(corner, rpt, 0.18, 0.16, PAL['terracotta'][3])
    # Ornate copper & gold roof spire finial at center of ridge (Z = 8.95..9.65)
    mb.prism(0.0, sy, z_top + 0.05, 0.24, 0.14, 0.28, 8, COL['copper'])
    mb.sphere(0.0, sy, z_top + 0.42, 0.18, 0.18, 0.18, 10, 6, COL['gold'], smooth=True)
    mb.prism(0.0, sy, z_top + 0.56, 0.06, 0.01, 0.42, 6, COL['gold'])

    # Colorful festival pennants draped across upper & lower front eaves
    flag_cols = [COL['flag_red'], COL['flag_gold'], COL['flag_green'], COL['flag_cream']]
    for y_fl, z_fl, x_sp, nf in ((sy - ry_m + 0.14, z_rb - 0.16, rx_m * 1.85, 13),
                                 (sy - sd * 0.5 - 0.58, z_g2 - 0.36, sw * 0.96, 11)):
        for i in range(nf):
            u0, u1 = i / nf, (i + 1) / nf
            um = 0.5 * (u0 + u1)
            x0, x1, xm = -x_sp * 0.5 + u0 * x_sp, -x_sp * 0.5 + u1 * x_sp, -x_sp * 0.5 + um * x_sp
            s0 = 0.26 * (1.0 - (2 * u0 - 1) ** 2)
            s1 = 0.26 * (1.0 - (2 * u1 - 1) ** 2)
            sm = 0.26 * (1.0 - (2 * um - 1) ** 2)
            pa, pb = (x0 + 0.03, y_fl, z_fl - s0), (x1 - 0.03, y_fl, z_fl - s1)
            pt = (xm, y_fl - 0.05, z_fl - sm - 0.50)
            cf = flag_cols[i % len(flag_cols)]
            mb.poly([pa, pb, pt], cf, normal=(0, -1, 0))
            mb.poly([pb, pa, pt], cf, normal=(0, 1, 0))

    # --- C) Two Side Festival Tea Stalls (X = ±4.75, Y = -1.35) ---
    for side in (-1, 1):
        old_st = mb.push_xf(Matrix.Translation((side * 4.75, -1.35, z_p2)) @ Matrix.Rotation(side * math.radians(-24), 4, 'Z'))
        # Plank wooden counter
        mb.box(0.0, 0.0, 0.0, 2.25, 1.25, 0.96, COL['timber_mid'], nx=3, ny=2, col_vary=0.06)
        mb.box(0.0, 0.0, 0.94, 2.42, 1.40, 0.10, COL['timber_dark'])
        # 4 corner booth posts
        for px_s in (-1.04, 1.04):
            for py_s in (-0.54, 0.54):
                mb.box(px_s, py_s, 0.96, 0.13, 0.13, 1.65, COL['timber_dark'])
        # Red-and-cream striped pitched awning!
        n_str = 8
        aw_w = 2.60
        for i in range(n_str):
            ax0 = -aw_w * 0.5 + i * (aw_w / n_str)
            ax1 = -aw_w * 0.5 + (i + 1) * (aw_w / n_str)
            ac = COL['awning_red'] if (i % 2 == 0) else COL['awning_cream']
            # Front sloped awning strip + hanging scalloped valance
            mb.poly([(ax0, -0.82, 2.42), (ax1, -0.82, 2.42), (ax1, 0.72, 2.78), (ax0, 0.72, 2.78)], ac, normal=(0, -0.25, 1))
            mb.poly([(ax0, -0.82, 2.42), (ax1, -0.82, 2.42), (ax1, -0.82, 2.16), (ax0, -0.82, 2.16)], ac, normal=(0, -1, 0))
            mb.poly([(ax1, -0.82, 2.42), (ax0, -0.82, 2.42), (ax0, -0.82, 2.16), (ax1, -0.82, 2.16)], ac, normal=(0, 1, 0))
        # Stacked burlap tea sacks beside stall & copper tray on counter
        for skx, sky, skz in ((-0.65, -0.78, 0.0), (-0.25, -0.80, 0.0), (-0.45, -0.78, 0.34)):
            mb.sphere(skx, sky, skz + 0.22, 0.26, 0.22, 0.24, 7, 5, vary(COL['burlap'], 0.07), smooth=False)
        mb.prism(0.35, -0.15, 1.04, 0.34, 0.36, 0.05, 10, COL['copper'])
        mb.prism(0.35, -0.15, 1.09, 0.16, 0.12, 0.36, 10, COL['copper_dark'])
        # Hanging lantern (ampul!)
        add_lantern(mb, 0.0, -0.62, 2.45, scale=0.72, hanging=True)
        mb.pop_xf(old_st)

    # --- D) Grand Ornate Copper Semaver & Glowing Tea Glass Monument (X = 0, Y = -2.05) ---
    gx, gy = 0.0, -2.05
    # Sculpted octagonal stone fountain pedestal (Z = 0.92..1.86)
    mb.prism(gx, gy, z_p2, 1.65, 1.56, 0.34, 8, COL['plaza_dark'], top_col=COL['plaza_mid'])
    mb.prism(gx, gy, z_p2 + 0.34, 1.25, 1.18, 0.52, 8, COL['plaza_mid'], top_col=COL['plaza_light'])
    mb.prism(gx, gy, z_p2 + 0.86, 1.32, 1.32, 0.10, 16, COL['copper_dark'], top_col=COL['copper'])

    # Porcelain saucer (Z = 1.88..2.18)
    z_sc = z_p2 + 0.96
    mb.lathe(gx, gy, [(0.74, z_sc), (1.28, z_sc + 0.18), (1.36, z_sc + 0.28), (1.22, z_sc + 0.30), (0.76, z_sc + 0.15)],
             20, COL['saucer'], smooth_side=True)

    # Grand Glowing Slender-Waisted Tea Glass (h = 3.15, Z = 2.10..5.25)
    z_gb = z_sc + 0.22
    gh = 3.15
    tea_prof = [(tea_glass_radius(k / 14.0 * 0.84, 0.78, 0.48, 0.82), z_gb + (k / 14.0 * 0.84) * gh) for k in range(15)]
    mb.lathe(gx, gy, tea_prof, 20, COL['white'], mat='sicak', smooth_side=True)
    rim_prof = [(tea_glass_radius(0.82 + k / 4.0 * 0.18, 0.78, 0.48, 0.82) + 0.025, z_gb + (0.82 + k / 4.0 * 0.18) * gh) for k in range(5)]
    mb.lathe(gx, gy, rim_prof, 20, COL['saucer'], smooth_side=True, cap_top=False, cap_bot=False)
    # Ornate copper & gold filigree rings and 10 vertical ribs
    for t_r, r_o, h_r, c_r in ((0.03, 0.05, 0.13, COL['copper']), (0.56, 0.06, 0.11, COL['gold']), (0.98, 0.05, 0.10, COL['gold'])):
        rr = tea_glass_radius(t_r, 0.78, 0.48, 0.82) + r_o
        mb.prism(gx, gy, z_gb + t_r * gh - h_r * 0.5, rr, rr, h_r, 20, c_r, smooth_side=True, cap_top=False, cap_bot=False)
    for i in range(10):
        ang = 2.0 * math.pi * i / 10.0
        ca, sa = math.cos(ang), math.sin(ang)
        for k in range(8):
            t0, t1 = k / 8.0, (k + 1) / 8.0
            r0 = tea_glass_radius(t0, 0.78, 0.48, 0.82) + 0.035
            r1 = tea_glass_radius(t1, 0.78, 0.48, 0.82) + 0.035
            mb.beam((gx + r0 * ca, gy + r0 * sa, z_gb + t0 * gh),
                    (gx + r1 * ca, gy + r1 * sa, z_gb + t1 * gh), 0.055, 0.055, COL['copper_dark'], caps=False)

    # Ornate Copper Semaver (Samovar) beside the tea glass on a side plinth (X = +1.75, Y = -2.15)
    smx, smy, smz = 1.75, -2.15, z_p2
    mb.prism(smx, smy, smz, 0.62, 0.58, 0.46, 10, COL['plaza_mid'], top_col=COL['plaza_light'])
    sem_prof = [
        (0.42, smz + 0.46), (0.34, smz + 0.66), (0.50, smz + 1.05),
        (0.54, smz + 1.48), (0.38, smz + 1.82), (0.44, smz + 1.94),
        (0.28, smz + 2.02), (0.34, smz + 2.28), (0.14, smz + 2.48),
    ]
    mb.lathe(smx, smy, sem_prof, 14, COL['copper'], smooth_side=True)
    # Semaver spout & twin handles + golden crown teapot finial
    mb.beam((smx - 0.50, smy, smz + 1.15), (smx - 0.78, smy, smz + 1.05), 0.07, 0.07, COL['gold'])
    mb.sphere(smx, smy, smz + 2.58, 0.14, 0.14, 0.12, 8, 6, COL['gold'], smooth=True)

    # Lush sculpted ring of green tea leaves surrounding the central pedestal base
    for i in range(8):
        ang = 2.0 * math.pi * i / 8.0 + 0.2
        add_sculpted_leaf(mb, (gx + 1.42 * math.cos(ang), gy + 1.42 * math.sin(ang), z_p2 + 0.12),
                          0.88, 0.36, 0.34, ang, -0.42, pick(PAL['leaf'], 0.08), COL['tea_leaf_vein'])

    return mb


# ---------------------------------------------------------------------------
# 3. kose_havalimani (Corner 24 - HAVALIMANI - Rize-Artvin Havalimani!)
#    Architectural Masterpiece: 36m Tea-Glass Tower + Karadeniz Terminal + Jet
# ---------------------------------------------------------------------------

def build_kose_havalimani():
    mb = MeshBuilder('kose_havalimani')

    # --- A) Full-Tile Square Runway & Apron Deck (X in [-7.44, +7.44], Y in [-7.44, +7.44]) ---
    # Matches exact corner tile inner square (D = 2.22 @ scale 0.145 -> 15.31 outer / 14.88 inner):
    # ZERO overhang outside the corner square, ZERO empty black corners!
    z_ap = 0.34
    mb.box(0.0, 0.0, 0.0, 14.88, 14.88, 0.16, COL['seawall'], nx=5, ny=5, col_vary=0.04)
    mb.box(0.0, 0.0, 0.16, 14.64, 14.64, z_ap - 0.16, COL['apron_curb'],
           nx=5, ny=5, top_col=COL['apron'], col_vary=0.02)

    # Full-width dark asphalt runway strip flush along the front edge (Y = -6.95..-4.65)
    mb.box(0.0, -5.80, z_ap + 0.004, 14.20, 2.22, 0.015, COL['apron_dark'])
    # White runway edge stripes along top & bottom of runway
    mb.box(0.0, -6.82, z_ap + 0.011, 14.00, 0.10, 0.010, COL['line_white'])
    mb.box(0.0, -4.78, z_ap + 0.011, 14.00, 0.10, 0.010, COL['line_white'])
    # Runway threshold piano-key bars at BOTH ends (left & right) + dashed centerline
    for tx_end in (-6.25, 6.25):
        for ky in np.linspace(-6.50, -5.10, 5):
            mb.box(tx_end, float(ky), z_ap + 0.012, 1.05, 0.14, 0.012, COL['line_white'])
    for kx in (-4.0, -2.0, 0.0, 2.0, 4.0):
        mb.box(kx, -5.80, z_ap + 0.012, 1.12, 0.13, 0.012, COL['line_white'])

    # Yellow taxiway lead-in lines connecting runway to aircraft stand & helipad
    mb.box(1.90, -4.15, z_ap + 0.012, 4.60, 0.13, 0.012, COL['line_yellow'])
    mb.box(1.95, -2.95, z_ap + 0.012, 0.13, 2.50, 0.012, COL['line_yellow'])
    mb.box(-0.65, -3.55, z_ap + 0.012, 0.13, 1.40, 0.012, COL['line_yellow'])
    # Apron safety perimeter line separating terminal/tower side from active apron
    mb.box(-0.30, 0.25, z_ap + 0.011, 13.4, 0.10, 0.010, COL['line_yellow'])

    # Front-left Helipad ("H") filling the left apron quadrant cleanly (X = -4.55, Y = -2.10)
    hx, hy = -4.55, -2.10
    mb.prism(hx, hy, z_ap + 0.004, 1.82, 1.82, 0.014, 24, COL['apron_dark'])
    # Yellow outer ring (16 segments) + crisp white "H"
    for i in range(20):
        a0 = 2.0 * math.pi * i / 20.0
        a1 = 2.0 * math.pi * (i + 1) / 20.0
        mb.beam((hx + 1.56 * math.cos(a0), hy + 1.56 * math.sin(a0), z_ap + 0.022),
                (hx + 1.56 * math.cos(a1), hy + 1.56 * math.sin(a1), z_ap + 0.022), 0.12, 0.018, COL['line_yellow'], caps=False)
    mb.box(hx - 0.56, hy, z_ap + 0.014, 0.24, 1.42, 0.014, COL['line_white'])
    mb.box(hx + 0.56, hy, z_ap + 0.014, 0.24, 1.42, 0.014, COL['line_white'])
    mb.box(hx, hy, z_ap + 0.014, 1.24, 0.24, 0.014, COL['line_white'])

    # 10 Glowing runway & perimeter edge light posts (ampul!) strictly inside the square tile border
    runway_lights = [
        (-6.80, -7.08), (-4.55, -7.08), (-2.30, -7.08), (0.0, -7.08),
        (2.30, -7.08), (4.55, -7.08), (6.80, -7.08),
        (-7.08, -3.50), (-7.08, -0.60), (7.08, -3.50),
    ]
    for rlx, rly in runway_lights:
        mb.prism(rlx, rly, z_ap, 0.07, 0.05, 0.30, 6, COL['iron'])
        mb.sphere(rlx, rly, z_ap + 0.36, 0.10, 0.10, 0.11, 6, 5, COL['white'], mat='ampul', smooth=True)

    # -----------------------------------------------------------------------
    # B) THE GRAND 36m SLENDER-WAISTED TEA-GLASS CONTROL TOWER ("Ince Belli Kule")
    #    at back-left (X = -3.95, Y = +3.65), strictly inside [-7.44, +7.44]!
    # -----------------------------------------------------------------------
    tx, ty = -3.95, 3.65
    # Multi-tiered sculpted stone & concrete podium (Z = 0.34..1.48)
    mb.prism(tx, ty, z_ap, 2.68, 2.55, 0.40, 24, COL['tower_plinth'], top_col=COL['apron_curb'])
    mb.prism(tx, ty, z_ap + 0.40, 2.34, 2.28, 0.68, 24, COL['apron_curb'], top_col=COL['tower_plinth'])
    # Glowing glass podium entrance lobby (sicak!) facing apron (-Y)
    mb.box(tx, ty - 2.24, z_ap + 0.42, 1.78, 0.28, 0.64, COL['white'], mat='sicak')
    for mx_p in (-0.84, -0.28, 0.28, 0.84):
        mb.box(tx + mx_p, ty - 2.38, z_ap + 0.40, 0.08, 0.08, 0.68, COL['term_frame'])
    # Exterior podium entrance steps
    for k in range(3):
        mb.box(tx, ty - 2.50 - k * 0.19, z_ap, 2.02 + k * 0.15, 0.20, 0.40 * (3 - k) / 3.0, COL['apron_curb'])

    # High-resolution 32-segment curved Turkish tea-glass body (Z = 1.55..12.10)
    z_t0 = 1.55
    z_t1 = 12.10
    t_h = z_t1 - z_t0
    r_bot, r_waist, r_rim = 2.25, 1.18, 2.10

    # Glowing warm tea-amber segmented glass core (sicak)
    n_vseg = 16
    core_prof = [(tea_glass_radius(k / n_vseg, r_bot, r_waist, r_rim) - 0.14, z_t0 + (k / n_vseg) * t_h)
                 for k in range(n_vseg + 1)]
    mb.lathe(tx, ty, core_prof, 32, COL['white'], mat='sicak', smooth_side=True)

    # 8 subtle dark horizontal interior floor-slab bands
    for fl_i in range(1, 9):
        u_f = fl_i / 9.0
        rf = tea_glass_radius(u_f, r_bot, r_waist, r_rim) - 0.04
        mb.prism(tx, ty, z_t0 + u_f * t_h - 0.06, rf, rf, 0.12, 24, COL['tower_rib'],
                 smooth_side=False, cap_top=False, cap_bot=False)

    # INTRICATE 3D EXTERIOR DIAGRID: 12 CW + 12 CCW helical ribs (= 24 helical ribs!)
    n_hel = 12
    n_hseg = 9
    twist = math.radians(78)  # sweeping diagrid twist from base to rim
    for direction in (-1, 1):
        for i in range(n_hel):
            base_ang = 2.0 * math.pi * i / n_hel
            col_r = COL['tower_rib'] if (i % 2 == 0) else COL['tower_bronze']
            for k in range(n_hseg):
                u0, u1 = k / n_hseg, (k + 1) / n_hseg
                a0 = base_ang + direction * twist * u0
                a1 = base_ang + direction * twist * u1
                r0 = tea_glass_radius(u0, r_bot, r_waist, r_rim) + 0.05
                r1 = tea_glass_radius(u1, r_bot, r_waist, r_rim) + 0.05
                p0 = (tx + r0 * math.cos(a0), ty + r0 * math.sin(a0), z_t0 + u0 * t_h)
                p1 = (tx + r1 * math.cos(a1), ty + r1 * math.sin(a1), z_t0 + u1 * t_h)
                mb.beam(p0, p1, 0.11, 0.14, col_r, caps=False)

    # 5 heavy horizontal architectural bronze rings (base, lower, waist, upper, rim)
    for u_ring, h_ring in ((0.02, 0.22), (0.28, 0.14), (0.56, 0.18), (0.80, 0.14), (0.98, 0.24)):
        rr = tea_glass_radius(u_ring, r_bot, r_waist, r_rim) + 0.11
        mb.prism(tx, ty, z_t0 + u_ring * t_h - h_ring * 0.5, rr, rr, h_ring, 24, COL['tower_rib'],
                 smooth_side=False, cap_top=True, cap_bot=True)

    # Detailed 2-Level ATC Observation Cab (Z = 12.05..14.15)
    # Lower equipment collar + cantilevered catwalk balcony
    mb.prism(tx, ty, 12.05, 2.12, 2.38, 0.32, 24, COL['tower_cap'], top_col=COL['apron_curb'])
    # Catwalk balcony perimeter handrail posts & top rail
    r_cat = 2.34
    for i in range(16):
        a0 = 2.0 * math.pi * i / 16.0
        a1 = 2.0 * math.pi * (i + 1) / 16.0
        mb.beam((tx + r_cat * math.cos(a0), ty + r_cat * math.sin(a0), 12.37),
                (tx + r_cat * math.cos(a0), ty + r_cat * math.sin(a0), 12.82), 0.045, 0.045, COL['iron'], caps=False)
        mb.beam((tx + r_cat * math.cos(a0), ty + r_cat * math.sin(a0), 12.82),
                (tx + r_cat * math.cos(a1), ty + r_cat * math.sin(a1), 12.82), 0.045, 0.045, COL['iron'], caps=False)
    # Glowing interior ATC cab core (sicak!)
    mb.prism(tx, ty, 12.37, 1.82, 1.98, 1.38, 20, COL['white'], mat='sicak', smooth_side=True)
    # Angled panoramic tinted ATC glass panels + 20 mullions
    for i in range(20):
        a0 = 2.0 * math.pi * i / 20.0
        a1 = 2.0 * math.pi * (i + 1) / 20.0
        mb.beam((tx + 1.94 * math.cos(a0), ty + 1.94 * math.sin(a0), 12.36),
                (tx + 2.22 * math.cos(a0), ty + 2.22 * math.sin(a0), 13.78), 0.075, 0.075, COL['tower_rib'], caps=False)
        # Upper tinted glare-visor band
        p0 = (tx + 2.06 * math.cos(a0), ty + 2.06 * math.sin(a0), 13.12)
        p1 = (tx + 2.06 * math.cos(a1), ty + 2.06 * math.sin(a1), 13.12)
        p2 = (tx + 2.22 * math.cos(a1), ty + 2.22 * math.sin(a1), 13.78)
        p3 = (tx + 2.22 * math.cos(a0), ty + 2.22 * math.sin(a0), 13.78)
        mb.poly([p0, p1, p2, p3], COL['atc_glass'], outward=(tx, ty, 13.45))

    # Sculpted overhanging saucer roof (r = 2.48, Z = 13.76..14.22)
    mb.prism(tx, ty, 13.76, 2.48, 2.34, 0.26, 24, COL['tower_cap'], top_col=COL['tower_cap'])
    mb.prism(tx, ty, 14.02, 1.55, 0.95, 0.22, 20, COL['radar_metal'], top_col=COL['tower_cap'])

    # Rotating radar dish assembly + twin comm masts + glowing red/white beacon (ampul) at Z = 15.8!
    mb.prism(tx, ty, 14.24, 0.14, 0.06, 1.42, 10, COL['radar_metal'])
    mb.box(tx, ty, 14.78, 1.35, 0.14, 0.26, COL['tower_cap'])
    mb.box(tx, ty, 14.78, 1.40, 0.06, 0.10, COL['beacon_red'])
    # Twin communication masts
    for ox, oy in ((-0.75, 0.55), (0.75, 0.55)):
        mb.prism(tx + ox, ty + oy, 14.12, 0.05, 0.02, 1.15, 6, COL['radar_metal'])
    # Glowing aviation beacon tip (ampul) at Z = 15.8!
    mb.sphere(tx, ty, 15.72, 0.15, 0.15, 0.16, 10, 6, COL['white'], mat='ampul', smooth=True)

    # -----------------------------------------------------------------------
    # C) LAVISH KARADENIZ WOOD-AND-STONE TERMINAL BUILDING
    #    at back-right (X = +2.75, Y = +3.75, width = 6.80, depth = 4.30) — strictly inside square!
    # -----------------------------------------------------------------------
    bx, by = 2.75, 3.75
    bw, bd = 6.80, 4.30
    z_pl = z_ap + 0.86
    # Stone-by-stone base plinth
    mb.box(bx, by, z_ap, bw, bd, z_pl - z_ap, COL['mortar'], top_col=COL['apron_curb'])
    mb.stone_wall((bx - bw * 0.5, by - bd * 0.5 - 0.01, z_ap), (1, 0, 0), (0, 0, 1), (0, -1, 0), bw, z_pl - z_ap, 3, depth=0.08, moss=0.20)
    mb.stone_wall((bx + bw * 0.5 + 0.01, by - bd * 0.5, z_ap), (0, 1, 0), (0, 0, 1), (1, 0, 0), bd, z_pl - z_ap, 3, depth=0.08, moss=0.20)

    # Main terminal volume with plank-by-plank Karadeniz timber walls on sides/back
    term_h = 3.25
    mb.box(bx, by, z_pl, bw - 0.16, bd - 0.16, term_h, COL['term_wood'])
    mb.plank_wall((bx + bw * 0.5 - 0.07, by - bd * 0.5 + 0.10, z_pl), (0, 1, 0), (0, 0, 1), (1, 0, 0),
                  bd - 0.20, term_h, 8, openings=[(0.8, 3.6, 0.3, 2.5)], moss=0.12)
    # Floor-to-ceiling mullioned glowing glass curtain wall (sicak!) on front (-Y) & sides
    yf_t = by - bd * 0.5 + 0.02
    mb.box(bx, yf_t - 0.03, z_pl + 0.14, bw - 0.65, 0.08, term_h - 0.34, COL['white'], mat='sicak')
    mb.box(bx, yf_t - 0.07, z_pl + 0.10, bw - 0.55, 0.12, 0.10, COL['term_frame'])
    mb.box(bx, yf_t - 0.07, z_pl + term_h - 0.24, bw - 0.55, 0.12, 0.10, COL['term_frame'])
    mb.box(bx, yf_t - 0.07, z_pl + 1.65, bw - 0.55, 0.10, 0.09, COL['term_frame'])
    for mx_t in np.linspace(-3.0, 3.0, 7):
        mb.box(bx + float(mx_t), yf_t - 0.07, z_pl + 0.10, 0.12, 0.14, term_h - 0.26, COL['term_frame'])
    # Side glowing curtain windows
    for side in (-1, 1):
        mb.box(bx + side * (bw * 0.5 - 0.04), by, z_pl + 0.35, 0.08, bd - 1.50, term_h - 0.78, COL['white'], mat='sicak')

    # Soaring curved ribbed timber-and-steel roof canopy with exposed wooden rafters!
    z_rf = z_pl + term_h
    rx_t = bw * 0.5 + 0.65
    ry_t = bd * 0.5 + 0.72
    n_arc = 8
    roof_pts = []
    for k in range(n_arc + 1):
        v = k / n_arc
        yy = (by - ry_t) + v * (ry_t * 2.0)
        # Graceful soaring wave: higher at front entrance, gentle arch over center, sweeping down at back
        zz = z_rf + 0.78 * (1.0 - v) + 0.42 * math.sin(v * math.pi)
        roof_pts.append((yy, zz))
    r_th = 0.24
    for k in range(n_arc):
        y0, z0_r = roof_pts[k]
        y1, z1_r = roof_pts[k + 1]
        # Top standing-seam metal roof
        mb.quad_grid((bx - rx_t, y0, z0_r + r_th), (bx + rx_t, y0, z0_r + r_th),
                     (bx + rx_t, y1, z1_r + r_th), (bx - rx_t, y1, z1_r + r_th),
                     6, 1, lambda i, j, a, b: vary(COL['term_roof'], 0.04), normal=(0, 0, 1))
        # Warm timber soffit underside
        mb.poly([(bx - rx_t, y1, z1_r), (bx + rx_t, y1, z1_r), (bx + rx_t, y0, z0_r), (bx - rx_t, y0, z0_r)],
                COL['term_wood'], normal=(0, 0, -1))
        # Side fascia edges
        for side in (-1, 1):
            xs_r = bx + side * rx_t
            mb.poly([(xs_r, y0, z0_r), (xs_r, y1, z1_r), (xs_r, y1, z1_r + r_th), (xs_r, y0, z0_r + r_th)],
                    COL['term_roof'], normal=(side, 0, 0))
    # Exposed wooden ceiling rafters + top standing-seam steel ribs along the curved roof
    for rx_rib in np.linspace(bx - rx_t + 0.35, bx + rx_t - 0.35, 9):
        for k in range(n_arc):
            y0, z0_r = roof_pts[k]
            y1, z1_r = roof_pts[k + 1]
            mb.beam((float(rx_rib), y0, z0_r - 0.06), (float(rx_rib), y1, z1_r - 0.06), 0.10, 0.14, COL['timber_dark'], caps=False)
            mb.beam((float(rx_rib), y0, z0_r + r_th + 0.04), (float(rx_rib), y1, z1_r + r_th + 0.04), 0.08, 0.08, COL['term_roof_rib'], caps=False)

    # Articulated Glass Passenger Boarding Jetbridge extending from terminal toward parked jet!
    # Rotunda at (0.35, +1.55) -> tunnel toward aircraft at (+2.10, -2.05)
    mb.prism(0.35, 1.55, z_ap, 0.44, 0.44, 1.55, 10, COL['jetbridge'])
    mb.prism(0.35, 1.55, z_ap + 1.55, 0.56, 0.56, 0.95, 12, COL['jetbridge'])
    old_jb = mb.push_xf(Matrix.Translation((0.88, 0.25, z_ap + 1.48)) @ Matrix.Rotation(math.radians(24), 4, 'Z'))
    mb.box(0.0, 0.0, 0.0, 0.72, 2.55, 0.86, COL['jetbridge'])
    for side in (-1, 1):
        mb.box(side * 0.37, 0.0, 0.24, 0.04, 2.05, 0.38, COL['white'], mat='sicak')
    # Support bogie column & wheels
    mb.prism(0.0, -0.95, -1.48, 0.12, 0.10, 1.48, 8, COL['iron_mid'])
    mb.box(0.0, -0.95, -1.42, 0.56, 0.24, 0.18, COL['tire'])
    mb.pop_xf(old_jb)

    # FAMOUS SCULPTED 3D GREEN 2.5-LEAF TEA SPROUT ENTRANCE ARCH!
    y_ar = yf_t - 0.42
    # Two sweeping outer tea leaves arching over the entrance
    add_sculpted_leaf(mb, (bx - 2.15, y_ar, z_ap + 0.10), 4.25, 1.25, 1.05,
                      math.radians(18), math.radians(-58), COL['tea_leaf_1'], COL['tea_leaf_vein'])
    add_sculpted_leaf(mb, (bx + 2.15, y_ar, z_ap + 0.10), 4.25, 1.25, 1.05,
                      math.radians(162), math.radians(-58), COL['tea_leaf_1'], COL['tea_leaf_vein'])
    # Central rising 0.5 tea-bud sprout leaf at the apex
    add_sculpted_leaf(mb, (bx, y_ar - 0.14, z_ap + 3.20), 2.15, 0.82, 0.38,
                      math.radians(-90), math.radians(-78), COL['tea_leaf_2'], COL['tea_leaf_vein'])

    # -----------------------------------------------------------------------
    # D) HIGHLY DETAILED MINIATURE PASSENGER JET on front-right apron (X=+2.15, Y=-2.15)
    # -----------------------------------------------------------------------
    old_p = mb.push_xf(Matrix.Translation((2.15, -2.15, z_ap)) @ Matrix.Rotation(math.radians(20), 4, 'Z'))
    z_f = 0.74
    # Smooth 16-sided multi-segment tapered fuselage along +X
    old_f = mb.push_xf(Matrix.Translation((0.0, 0.0, z_f)) @ Matrix.Rotation(math.radians(90), 4, 'Y'))
    fuse_prof = [
        (0.05, -2.25), (0.24, -1.68), (0.39, -0.92),
        (0.42, 1.10), (0.36, 1.62), (0.21, 2.02), (0.04, 2.24),
    ]
    mb.lathe(0.0, 0.0, fuse_prof, 16, COL['plane_body'], smooth_side=True)
    mb.pop_xf(old_f)

    # Dark cockpit windshield panes
    mb.box(1.62, 0.0, z_f + 0.08, 0.50, 0.62, 0.18, COL['plane_cockpit'])
    # Tiny glowing passenger cabin windows (sicak!) along BOTH sides (8 per side!)
    for side in (-1, 1):
        for wx_p in np.linspace(-0.85, 1.05, 8):
            mb.box(float(wx_p), side * 0.415, z_f + 0.04, 0.13, 0.04, 0.11, COL['white'], mat='sicak')

    # Swept wings with winglets & detailed under-wing turbofan nacelles
    for side in (-1, 1):
        w_rf = (0.68, side * 0.34, z_f - 0.11)
        w_rb = (-0.32, side * 0.34, z_f - 0.11)
        w_tf = (-0.42, side * 2.15, z_f - 0.02)
        w_tb = (-0.86, side * 2.15, z_f - 0.02)
        th = 0.09
        mb.poly([w_rf, w_rb, w_tb, w_tf], COL['plane_wing'], normal=(0, 0, 1))
        mb.poly([(w_rf[0], w_rf[1], w_rf[2] - th), (w_tf[0], w_tf[1], w_tf[2] - th),
                 (w_tb[0], w_tb[1], w_tb[2] - th), (w_rb[0], w_rb[1], w_rb[2] - th)], COL['plane_wing'], normal=(0, 0, -1))
        mb.poly([w_rf, w_tf, (w_tf[0], w_tf[1], w_tf[2] - th), (w_rf[0], w_rf[1], w_rf[2] - th)],
                COL['plane_wing'], outward=(0, 0, z_f - 0.05))
        mb.poly([w_tb, w_rb, (w_rb[0], w_rb[1], w_rb[2] - th), (w_tb[0], w_tb[1], w_tb[2] - th)],
                COL['plane_wing'], outward=(0, 0, z_f - 0.05))
        # Red upturned winglet
        mb.beam((w_tb[0] + 0.16, w_tb[1], w_tb[2] - 0.02),
                (w_tb[0] + 0.02, w_tb[1] + side * 0.10, w_tb[2] + 0.34), 0.09, 0.18, COL['plane_tail'])
        # Under-wing turbofan engine nacelle + pylon + silver intake ring
        mb.box(0.24, side * 1.02, z_f - 0.24, 0.42, 0.08, 0.18, COL['plane_wing'])
        old_e = mb.push_xf(Matrix.Translation((0.24, side * 1.02, z_f - 0.34)) @ Matrix.Rotation(math.radians(90), 4, 'Y'))
        mb.prism(0.0, 0.0, -0.38, 0.16, 0.20, 0.74, 12, COL['plane_engine'], smooth_side=True, top_col=COL['plane_cockpit'])
        mb.prism(0.0, 0.0, 0.30, 0.21, 0.20, 0.09, 12, COL['radar_metal'], smooth_side=True, cap_top=False, cap_bot=False)
        mb.pop_xf(old_e)

    # Horizontal tail stabilizers
    for side in (-1, 1):
        h_rf, h_rb = (-1.56, side * 0.16, z_f + 0.08), (-2.12, side * 0.16, z_f + 0.08)
        h_tf, h_tb = (-1.92, side * 0.92, z_f + 0.12), (-2.24, side * 0.92, z_f + 0.12)
        mb.poly([h_rf, h_rb, h_tb, h_tf], COL['plane_wing'], normal=(0, 0, 1))
        mb.poly([h_rf, h_tf, h_tb, h_rb], COL['plane_wing'], normal=(0, 0, -1))

    # Tall RED vertical tail fin with crisp white/gold livery stripe
    t_pts = [(-1.42, 0.0, z_f + 0.24), (-2.16, 0.0, z_f + 0.14),
             (-2.48, 0.0, z_f + 1.24), (-2.02, 0.0, z_f + 1.24)]
    tf_w = 0.062
    mb.poly([(p[0], tf_w, p[2]) for p in t_pts], COL['plane_tail'], normal=(0, 1, 0))
    mb.poly([(p[0], -tf_w, p[2]) for p in t_pts[::-1]], COL['plane_tail'], normal=(0, -1, 0))
    for i in range(4):
        a, b = t_pts[i], t_pts[(i + 1) % 4]
        mb.poly([(a[0], -tf_w, a[2]), (b[0], -tf_w, b[2]), (b[0], tf_w, b[2]), (a[0], tf_w, a[2])],
                COL['plane_tail'], outward=(-1.9, 0.0, z_f + 0.65))
    # Gold livery accent stripe on tail fin
    mb.beam((-1.78, 0.0, z_f + 0.42), (-2.22, 0.0, z_f + 1.04), 0.15, 0.10, COL['gold'])

    # Nose & main landing gear struts + dual tires resting on apron
    for gx_l, gy_l in ((1.36, 0.0), (-0.14, 0.60), (-0.14, -0.60)):
        mb.prism(gx_l, gy_l, 0.14, 0.045, 0.045, z_f - 0.26, 6, COL['plane_engine'])
        mb.sphere(gx_l, gy_l - 0.06, 0.12, 0.12, 0.06, 0.12, 8, 5, COL['tire'], smooth=True)
        mb.sphere(gx_l, gy_l + 0.06, 0.12, 0.12, 0.06, 0.12, 8, 5, COL['tire'], smooth=True)

    mb.pop_xf(old_p)

    return mb


# ---------------------------------------------------------------------------
# Cycles GPU AO baking & GLB export
# ---------------------------------------------------------------------------

def setup_materials():
    pool = {}
    for name, rough in (('detay', 0.84), ('sicak', 0.22), ('ampul', 0.15)):
        mt = bpy.data.materials.new(name)
        mt.use_nodes = True
        bsdf = mt.node_tree.nodes.get('Principled BSDF')
        if bsdf is not None:
            bsdf.inputs['Base Color'].default_value = (1.0, 1.0, 1.0, 1.0)
            bsdf.inputs['Roughness'].default_value = rough
        pool[name] = mt
    return pool


def setup_cycles():
    S = bpy.context.scene
    S.render.engine = 'CYCLES'
    pr = bpy.context.preferences.addons['cycles'].preferences
    device_used = 'CPU'
    try:
        pr.compute_device_type = 'OPTIX'
        pr.get_devices()
        gpu_found = False
        for d in pr.devices:
            d.use = (d.type != 'CPU')
            if d.use:
                gpu_found = True
        if gpu_found:
            S.cycles.device = 'GPU'
            device_used = 'GPU (OPTIX)'
        else:
            S.cycles.device = 'CPU'
    except Exception:
        S.cycles.device = 'CPU'

    S.cycles.samples = 24
    S.world = bpy.data.worlds.new('w')
    if hasattr(S.world, 'light_settings') and hasattr(S.world.light_settings, 'distance'):
        S.world.light_settings.distance = 1.8
    if hasattr(S.cycles, 'fast_gi_distance'):
        S.cycles.fast_gi_distance = 1.8
    print(f'[CYCLES] engine=CYCLES device={device_used} samples={S.cycles.samples}')
    return S


def bake_ao_and_color(obj, base_cols, zem):
    me = obj.data
    ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
    me.color_attributes.active_color = ca
    me.color_attributes.render_color_index = 0

    obj.hide_render = False
    zem.hide_render = False
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')

    n_loops = len(base_cols)
    ao_raw = np.empty(n_loops * 4, dtype=np.float32)
    ca.data.foreach_get('color', ao_raw)
    ao = ao_raw.reshape(-1, 4)[:, :1]

    mat_names = [m.name for m in me.materials]
    is_emissive = np.zeros(n_loops, dtype=bool)
    for p in me.polygons:
        mname = mat_names[p.material_index]
        s, e = p.loop_start, p.loop_start + p.loop_total
        if mname in ('sicak', 'ampul'):
            is_emissive[s:e] = True

    mod = np.clip(0.20 + 0.88 * ao, 0.0, 1.0)
    mod[is_emissive] = 1.0

    final_rgb = np.clip(base_cols * mod, 0.0, 1.0)
    final_rgb[is_emissive] = 1.0
    final_rgba = np.c_[final_rgb, np.ones(n_loops, dtype=np.float32)].astype(np.float32)
    ca.data.foreach_set('color', final_rgba.ravel())

    obj.hide_render = True

    xs = [v.co.x for v in me.vertices]
    ys = [v.co.y for v in me.vertices]
    zs = [v.co.z for v in me.vertices]
    bx, by, bz = (min(xs), max(xs)), (min(ys), max(ys)), (min(zs), max(zs))
    det_ao = float(ao[~is_emissive].mean()) if (~is_emissive).any() else 0.0
    print(f'[MODEL] {obj.name:16s} | polys={len(me.polygons):5d} | verts={len(me.vertices):5d} | '
          f'AO(detay={det_ao:.2f}) | '
          f'X=[{bx[0]:+.2f},{bx[1]:+.2f}] Y=[{by[0]:+.2f},{by[1]:+.2f}] Z=[{bz[0]:+.2f},{bz[1]:+.2f}]')

    assert bx[0] >= -7.50 and bx[1] <= 7.50, f'{obj.name} X out of bounds: {bx}'
    y_min_lim = -7.50 if obj.name == 'kose_havalimani' else -5.05
    assert by[0] >= y_min_lim and by[1] <= 7.50, f'{obj.name} Y out of bounds: {by}'
    assert bz[0] >= -0.05, f'{obj.name} Z below ground: {bz}'


def main():
    setup_cycles()
    mat_pool = setup_materials()

    bpy.ops.mesh.primitive_plane_add(size=80.0, location=(0.0, 0.0, -0.004))
    zem = bpy.context.object
    zem.name = '_ground_ao'
    zem.hide_render = False

    builders = [
        build_kose_orman(),
        build_kose_festival(),
        build_kose_havalimani(),
    ]

    built = []
    for mb in builders:
        obj, cols = mb.build(mat_pool)
        obj.hide_render = True
        built.append((obj, cols))

    for obj, cols in built:
        bake_ao_and_color(obj, cols, zem)

    bpy.ops.object.select_all(action='DESELECT')
    zem.hide_render = True
    for obj, _ in built:
        obj.hide_render = False
        obj.select_set(True)

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_PATH,
        export_format='GLB',
        export_yup=True,
        use_selection=True,
        export_vertex_color='ACTIVE',
        export_all_vertex_colors=False,
        export_normals=True,
    )
    size_kb = os.path.getsize(OUT_PATH) / 1024.0
    print(f'[EXPORT] {OUT_PATH} ({size_kb:.1f} KB)')


if __name__ == '__main__':
    main()
