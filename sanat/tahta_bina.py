# Rize Turu tahta mulk binalari (Seviye 0..4): tb_arsa, tb_ev1, tb_ev2, tb_konak, tb_otel
# Olcek: 10 Blender birimi = 1 tahta birimi (oyunda scale = 0.1), -Y = on, Z = 0 zemin
# Kullanim: blender -b --factory-startup --python sanat/tahta_bina.py -- public/models/tahta_bina.glb

import bpy
import sys
import os
import math
import numpy as np
from mathutils import Vector as V, Matrix


def get_output_path():
    if '--' in sys.argv:
        idx = sys.argv.index('--')
        if idx + 1 < len(sys.argv):
            return os.path.abspath(sys.argv[idx + 1])
    base = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    return os.path.join(base, 'public', 'models', 'tahta_bina.glb')


OUT_PATH = get_output_path()
bpy.ops.wm.read_factory_settings(use_empty=True)

RNG = np.random.default_rng(53)


def lin(hex_str):
    c = np.array([int(hex_str[i:i + 2], 16) / 255.0 for i in (1, 3, 5)], dtype=np.float64)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def vary(col, amt=0.055):
    f = float(RNG.uniform(1.0 - amt, 1.0 + amt))
    warm = float(RNG.uniform(-amt * 0.35, amt * 0.35))
    return np.clip(col * np.array([f + warm, f, f - warm]), 0.0, 1.0)


# Renk paleti (sRGB -> lineer)
COL = {
    'white': np.array([1.0, 1.0, 1.0], dtype=np.float64),
    'pedestal_dark': lin('#7d786d'),
    'pedestal': lin('#8f8a7e'),
    'pedestal_top': lin('#9d988b'),
    'iron': lin('#383e42'),
    'iron_hi': lin('#485056'),
    'brass': lin('#c99c3c'),
    'brass_hi': lin('#dab050'),
    'stone_plinth': lin('#6e6a61'),
    'stone': lin('#817d72'),
    'stone_konak': lin('#7b776e'),
    'stone_quoin': lin('#908b80'),
    'stone_step': lin('#928d82'),
    'chimney': lin('#7c776e'),
    'chimney_cap': lin('#938e83'),
    'flue': lin('#2c2a27'),
    'plaster': lin('#dfd3bc'),
    'plaster_warm': lin('#cbb897'),
    'plaster_konak': lin('#e3d7c0'),
    'timber': lin('#4d3624'),
    'timber_dark': lin('#463020'),
    'timber_mid': lin('#5e422c'),
    'door': lin('#7e4e2c'),
    'door_dark': lin('#633b20'),
    'balcony_deck': lin('#5c412b'),
}


class MeshBuilder:
    def __init__(self, name):
        self.name = name
        self.verts = []
        self.faces = []
        self.colors = []   # per face: list of RGB arrays, one per corner
        self.mats = []     # per face: material name
        self.smooth = []   # per face: bool
        self.xf = Matrix.Identity(4)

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
        """Subdivided planar quad for crisp Cycles vertex-color AO falloff."""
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
        """Axis-aligned box centered at (cx, cy), resting at z0..z0+sz."""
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

    def beam(self, a, b, w, h, col, mat='detay'):
        """Oriented rectangular beam from point a to point b (cross-section w x h)."""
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
        self.poly(c0[::-1], col, mat, outward=mid)
        self.poly(c1, col, mat, outward=mid)

    def prism(self, cx, cy, z0, r0, r1, h, n, col, mat='detay',
              angle_offset=0.0, cap_top=True, cap_bot=True, smooth_side=False, top_col=None, nz=1):
        """Regular n-gon frustum/cylinder resting at z0..z0+h."""
        rings = []
        for k in range(nz + 1):
            t = k / nz
            r = r0 + (r1 - r0) * t
            z = z0 + h * t
            ring = []
            for i in range(n):
                ang = angle_offset + 2.0 * math.pi * i / n
                ring.append(self._xform((cx + r * math.cos(ang), cy + r * math.sin(ang), z)))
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
                        (cx + ra * math.cos(ang0), cy + ra * math.sin(ang0), za),
                        (cx + ra * math.cos(ang1), cy + ra * math.sin(ang1), za),
                        (cx + rb * math.cos(ang1), cy + rb * math.sin(ang1), zb),
                        (cx + rb * math.cos(ang0), cy + rb * math.sin(ang0), zb),
                    ]
                    self.poly(pts, vary(col, 0.03) if mat == 'detay' else col, mat, outward=mid)

        if cap_top and r1 > 1e-4:
            tc = top_col if top_col is not None else col
            top_pts = [
                (cx + r1 * math.cos(angle_offset + 2.0 * math.pi * i / n),
                 cy + r1 * math.sin(angle_offset + 2.0 * math.pi * i / n),
                 z0 + h)
                for i in range(n)
            ]
            self.poly(top_pts, tc, mat, normal=(0, 0, 1))
        if cap_bot and r0 > 1e-4:
            bot_pts = [
                (cx + r0 * math.cos(angle_offset + 2.0 * math.pi * i / n),
                 cy + r0 * math.sin(angle_offset + 2.0 * math.pi * i / n),
                 z0)
                for i in range(n - 1, -1, -1)
            ]
            self.poly(bot_pts, col, mat, normal=(0, 0, -1))

    def sphere(self, cx, cy, cz, r, nu, nv, col, mat='detay'):
        """Smooth UV sphere centered at (cx, cy, cz)."""
        c = np.asarray(col, dtype=np.float64)
        top_i = len(self.verts)
        self.verts.append(tuple(self._xform((cx, cy, cz + r))))
        bot_i = len(self.verts)
        self.verts.append(tuple(self._xform((cx, cy, cz - r))))

        rings = []
        for j in range(1, nv):
            phi = math.pi * j / nv
            z = cz + r * math.cos(phi)
            rr = r * math.sin(phi)
            b = len(self.verts)
            for i in range(nu):
                th = 2.0 * math.pi * i / nu
                self.verts.append(tuple(self._xform((cx + rr * math.cos(th), cy + rr * math.sin(th), z))))
            rings.append(list(range(b, b + nu)))

        for i in range(nu):
            j = (i + 1) % nu
            self.faces.append((top_i, rings[0][i], rings[0][j]))
            self.colors.append([c, c, c])
            self.mats.append(mat)
            self.smooth.append(True)
            self.faces.append((bot_i, rings[-1][j], rings[-1][i]))
            self.colors.append([c, c, c])
            self.mats.append(mat)
            self.smooth.append(True)

        for k in range(len(rings) - 1):
            for i in range(nu):
                j = (i + 1) % nu
                self.faces.append((rings[k][i], rings[k + 1][i], rings[k + 1][j], rings[k][j]))
                self.colors.append([c, c, c, c])
                self.mats.append(mat)
                self.smooth.append(True)

    def ridge_roll(self, a, b, r, col, mat='cati'):
        """5-sided arched ridge/hip cap tile roll along segment a..b."""
        a, b = V(a), V(b)
        d = b - a
        if d.length < 1e-4:
            return
        z_ax = d.normalized()
        up_ref = V((0, 0, 1))
        x_ax = up_ref.cross(z_ax)
        if x_ax.length < 1e-4:
            x_ax = V((1, 0, 0))
        x_ax.normalize()
        y_ax = z_ax.cross(x_ax).normalized()
        if y_ax.z < 0:
            y_ax = -y_ax
            x_ax = -x_ax

        prof = [
            (-r * 1.05, -r * 0.25),
            (-r * 0.72, r * 0.62),
            (0.0, r * 0.95),
            (r * 0.72, r * 0.62),
            (r * 1.05, -r * 0.25),
        ]
        pa = [a + x_ax * px + y_ax * py for px, py in prof]
        pb = [b + x_ax * px + y_ax * py for px, py in prof]
        mid = (a + b) * 0.5 - y_ax * (r * 0.6)
        for i in range(len(prof) - 1):
            self.poly([pa[i], pa[i + 1], pb[i + 1], pb[i]], col, mat, outward=mid)
        self.poly(pa, col, mat, outward=mid)
        self.poly(pb[::-1], col, mat, outward=mid)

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
# Mimari yardimci parcalar (sifir gomulu kose -> tertemiz Cycles AO)
# ---------------------------------------------------------------------------

def add_stone_base(mb, cx, cy, z0, sx, sy, h, stone_col, courses=2, quoins=True):
    """Dressed Karadeniz stone foundation with plinth, masonry courses, and exterior corner quoins."""
    plinth_h = min(0.26, h * 0.28)
    mb.box(cx, cy, z0, sx + 0.16, sy + 0.16, plinth_h, COL['stone_plinth'],
           nx=max(2, round(sx / 1.5)), ny=max(2, round(sy / 1.5)), nz=1,
           top_col=COL['stone_quoin'], col_vary=0.04)

    body_h = h - plinth_h
    nx = max(3, round(sx / 1.25))
    ny = max(3, round(sy / 1.25))
    mb.box(cx, cy, z0 + plinth_h, sx, sy, body_h, stone_col,
           nx=nx, ny=ny, nz=courses, top=False, bot=False, col_vary=0.06)

    if quoins:
        # Proud exterior L-wrapped quoin blocks sitting strictly OUTSIDE stone wall corners (no buried verts!)
        qh = body_h / max(2, courses)
        hx, hy = sx * 0.5, sy * 0.5
        t = 0.055
        for c_i in range(max(2, courses)):
            qz = z0 + plinth_h + c_i * qh + 0.015
            bh = qh - 0.03
            long_x = (c_i % 2 == 0)
            lx = 0.44 if long_x else 0.28
            ly = 0.28 if long_x else 0.44
            for sx_s in (-1, 1):
                for sy_s in (-1, 1):
                    qc = vary(COL['stone_quoin'], 0.04)
                    # X-facing & Y-facing flush exterior stone corner straps
                    mb.box(cx + sx_s * (hx + t * 0.5 - lx * 0.5),
                           cy + sy_s * (hy + t * 0.5),
                           qz, lx + t, t, bh, qc, bot=False)
                    mb.box(cx + sx_s * (hx + t * 0.5),
                           cy + sy_s * (hy - ly * 0.5),
                           qz, t, ly, bh, qc, bot=False)


def add_timber_story(mb, cx, cy, z0, sx, sy, h, plaster_col, timber_col,
                     post=0.22, rail_h=0.14, mid_rail_z=None, front_mid_rail=True,
                     extra_front_x=(), extra_back_x=(), extra_side_y=(), braces=True):
    """Karadeniz timber-framed story where plaster panels sit strictly BETWEEN corner posts & plates
    so ZERO wall vertices are ever buried inside wood trim (crisp bright cream walls + natural AO!)."""
    hx, hy = sx * 0.5, sy * 0.5
    p_in = post * 0.55       # how far corner post reaches inward from (hx, hy)
    p_out = post * 0.45      # how far corner post protrudes outward beyond plaster plane
    z_in0 = z0 + rail_h
    z_in1 = z0 + h - rail_h
    h_in = z_in1 - z_in0

    def cvar(i, j, a, b):
        return vary(plaster_col, 0.024)

    # 4 plaster wall facades spanning strictly between inner post edges and bottom/top timber rails
    x_span = sx - 2.0 * p_in
    y_span = sy - 2.0 * p_in
    nx = max(3, round(x_span / 1.35))
    ny = max(2, round(y_span / 1.35))
    nz = max(2, round(h_in / 0.85))
    x0, x1 = cx - hx + p_in, cx + hx - p_in
    y0, y1 = cy - hy + p_in, cy + hy - p_in

    mb.quad_grid((x0, cy - hy, z_in0), (x1, cy - hy, z_in0), (x1, cy - hy, z_in1), (x0, cy - hy, z_in1),
                 nx, nz, cvar, 'detay', (0, -1, 0))
    mb.quad_grid((x1, cy + hy, z_in0), (x0, cy + hy, z_in0), (x0, cy + hy, z_in1), (x1, cy + hy, z_in1),
                 nx, nz, cvar, 'detay', (0, 1, 0))
    mb.quad_grid((cx + hx, y0, z_in0), (cx + hx, y1, z_in0), (cx + hx, y1, z_in1), (cx + hx, y0, z_in1),
                 ny, nz, cvar, 'detay', (1, 0, 0))
    mb.quad_grid((cx - hx, y1, z_in0), (cx - hx, y0, z_in0), (cx - hx, y0, z_in1), (cx - hx, y1, z_in1),
                 ny, nz, cvar, 'detay', (-1, 0, 0))

    # 4 sturdy corner posts
    for sx_s in (-1, 1):
        for sy_s in (-1, 1):
            mb.box(cx + sx_s * (hx - p_in + post * 0.5),
                   cy + sy_s * (hy - p_in + post * 0.5),
                   z0, post, post, h, vary(timber_col, 0.04), top=False, bot=False)

    # Continuous bottom plate & top wall plate spanning strictly between corner posts (no buried verts!)
    beam_d = p_out + 0.06
    for bz in (z0, z_in1):
        mb.box(cx, cy - hy - beam_d * 0.5 + 0.04, bz, x_span, beam_d, rail_h, timber_col, bot=False)
        mb.box(cx, cy + hy + beam_d * 0.5 - 0.04, bz, x_span, beam_d, rail_h, timber_col, bot=False)
        mb.box(cx - hx - beam_d * 0.5 + 0.04, cy, bz, beam_d, y_span, rail_h, timber_col, bot=False)
        mb.box(cx + hx + beam_d * 0.5 - 0.04, cy, bz, beam_d, y_span, rail_h, timber_col, bot=False)

    # Optional horizontal mid-rail (strictly outside plaster face so it casts crisp shadow without burying verts)
    if mid_rail_z is not None:
        mt = 0.075
        if front_mid_rail:
            mb.box(cx, cy - hy - mt * 0.5, mid_rail_z, x_span, mt, 0.11, timber_col, bot=False)
        mb.box(cx, cy + hy + mt * 0.5, mid_rail_z, x_span, mt, 0.11, timber_col, bot=False)
        mb.box(cx - hx - mt * 0.5, cy, mid_rail_z, mt, y_span, 0.11, timber_col, bot=False)
        mb.box(cx + hx + mt * 0.5, cy, mid_rail_z, mt, y_span, 0.11, timber_col, bot=False)

    # Intermediate vertical timber studs (proud of plaster face)
    st = 0.07
    for px in extra_front_x:
        mb.box(cx + px, cy - hy - st * 0.5, z_in0, 0.13, st, h_in, timber_col, top=False, bot=False)
    for px in extra_back_x:
        mb.box(cx + px, cy + hy + st * 0.5, z_in0, 0.13, st, h_in, timber_col, top=False, bot=False)
    for py in extra_side_y:
        mb.box(cx - hx - st * 0.5, cy + py, z_in0, st, 0.13, h_in, timber_col, top=False, bot=False)
        mb.box(cx + hx + st * 0.5, cy + py, z_in0, st, 0.13, h_in, timber_col, top=False, bot=False)

    if braces:
        bh = min(0.72, h_in * 0.42)
        for sx_s in (-1, 1):
            wx = cx + sx_s * (hx + 0.045)
            mb.beam((wx, y0 + 0.02, z_in1 - bh), (wx, y0 + bh * 0.78, z_in1 - 0.02), 0.09, 0.08, timber_col)
            mb.beam((wx, y1 - 0.02, z_in1 - bh), (wx, y1 - bh * 0.78, z_in1 - 0.02), 0.09, 0.08, timber_col)


def add_split_sill_ledge(mb, cx, cy, z0, sx, sy, h, col, door_x=0.0, door_gap=1.20):
    """Timber sill ledge between stone base and plaster wall, cleanly interrupted at front doorway."""
    hx, hy = sx * 0.5, sy * 0.5
    # Solid interior cap over stone base + perimeter overhang strips
    mb.box(cx, cy, z0, sx - 0.24, sy - 0.24, h, col, top=False, bot=False)
    mb.box(cx, cy + hy - 0.14, z0, sx, 0.28, h, col, nx=2, top_col=COL['timber_mid'])
    mb.box(cx - hx + 0.14, cy, z0, 0.28, sy - 0.28, h, col, ny=2, top_col=COL['timber_mid'])
    mb.box(cx + hx - 0.14, cy, z0, 0.28, sy - 0.28, h, col, ny=2, top_col=COL['timber_mid'])

    x_left_end = door_x - door_gap * 0.5
    x_right_start = door_x + door_gap * 0.5
    lw = x_left_end - (cx - hx)
    rw = (cx + hx) - x_right_start
    if lw > 0.10:
        mb.box((cx - hx + x_left_end) * 0.5, cy - hy + 0.14, z0, lw, 0.28, h, col, top_col=COL['timber_mid'])
    if rw > 0.10:
        mb.box((x_right_start + cx + hx) * 0.5, cy - hy + 0.14, z0, rw, 0.28, h, col, top_col=COL['timber_mid'])


def add_window(mb, wx, wy, z_mid, w, h, facing='-y', frame_col=None, sill_col=None, muntins=True):
    """Recessed warm glowing window (sicak glass + detay frame, sill, lintel & cross muntins)."""
    if frame_col is None:
        frame_col = COL['timber_dark']
    if sill_col is None:
        sill_col = COL['timber_mid']

    rot = {'-y': 0.0, '+x': math.pi * 0.5, '+y': math.pi, '-x': -math.pi * 0.5}[facing]
    old_xf = mb.xf
    mb.xf = old_xf @ Matrix.Translation((wx, wy, z_mid)) @ Matrix.Rotation(rot, 4, 'Z')

    hw, hh = w * 0.5, h * 0.5
    # Glowing warm glass pane cleanly proud of wall (zero z-fighting)
    mb.poly([(-hw, -0.025, -hh), (hw, -0.025, -hh), (hw, -0.025, hh), (-hw, -0.025, hh)],
            COL['white'], mat='sicak', normal=(0, -1, 0))

    # Recessed outer frame jambs, lintel & projecting sill (sitting cleanly on wall exterior)
    fw = 0.095
    fd = 0.12
    mb.box(-hw - fw * 0.48, -fd * 0.5, -hh - 0.03, fw, fd, h + 0.06, frame_col, top=False, bot=False)
    mb.box(hw + fw * 0.48, -fd * 0.5, -hh - 0.03, fw, fd, h + 0.06, frame_col, top=False, bot=False)
    mb.box(0.0, -fd * 0.58, hh + 0.02, w + fw * 2.4, fd + 0.04, 0.10, frame_col, bot=False)
    mb.box(0.0, -fd * 0.72, -hh - 0.12, w + fw * 2.7, fd + 0.10, 0.10, sill_col)

    if muntins:
        mb.box(0.0, -0.055, -hh, 0.056, 0.055, h, frame_col, top=False, bot=False)
        mb.box(0.0, -0.055, hh * 0.15, w, 0.055, 0.055, frame_col, bot=False)

    mb.xf = old_xf


def add_door(mb, wx, wy, z0, w, h, facing='-y', double=False, arched=False, steps=2):
    """Framed wooden Rize door with optional stone arch portal and front steps resting at z = 0."""
    rot = {'-y': 0.0, '+x': math.pi * 0.5, '+y': math.pi, '-x': -math.pi * 0.5}[facing]
    old_xf = mb.xf
    mb.xf = old_xf @ Matrix.Translation((wx, wy, z0)) @ Matrix.Rotation(rot, 4, 'Z')

    hw = w * 0.5
    frame_col = COL['stone_step'] if arched else COL['timber_dark']
    fw = 0.16 if arched else 0.11
    fd = 0.17 if arched else 0.13

    # Recessed wooden door slab (extends +0.09 back to bridge stone base & upper plaster cleanly)
    mb.box(0.0, 0.01, 0.0, w, 0.16, h, COL['door'], nx=2 if double else 1, nz=2, top=False, bot=False)

    if double:
        mb.box(0.0, -0.085, 0.02, 0.05, 0.035, h - 0.04, COL['door_dark'], top=False, bot=False)
        for sx_s in (-1, 1):
            px = sx_s * w * 0.25
            mb.box(px, -0.082, h * 0.52, w * 0.34, 0.028, h * 0.36, COL['door_dark'], bot=False)
            mb.box(px, -0.082, h * 0.10, w * 0.34, 0.028, h * 0.32, COL['door_dark'], bot=False)
            mb.box(sx_s * 0.09, -0.112, h * 0.46, 0.05, 0.05, 0.11, COL['brass'], bot=False)
    else:
        mb.box(0.0, -0.082, h * 0.52, w * 0.68, 0.028, h * 0.34, COL['door_dark'], bot=False)
        mb.box(0.0, -0.082, h * 0.10, w * 0.68, 0.028, h * 0.32, COL['door_dark'], bot=False)
        mb.box(hw * 0.58, -0.108, h * 0.46, 0.055, 0.055, 0.11, COL['brass'], bot=False)

    # Frame jambs & lintel
    fd_tot = fd + 0.09
    fy_mid = (0.09 - fd) * 0.5
    mb.box(-hw - fw * 0.5, fy_mid, 0.0, fw, fd_tot, h, frame_col, top=False, bot=False)
    mb.box(hw + fw * 0.5, fy_mid, 0.0, fw, fd_tot, h, frame_col, top=False, bot=False)

    if arched:
        mb.box(0.0, fy_mid - 0.02, h, w + fw * 2.2, fd_tot + 0.04, 0.19, COL['stone_quoin'], nx=5)
        mb.box(0.0, fy_mid - 0.04, h - 0.03, 0.34, fd_tot + 0.08, 0.26, COL['stone_step'])
        mb.box(0.0, fy_mid - 0.03, h + 0.19, w + fw * 2.5, fd_tot + 0.06, 0.09, COL['stone_step'])
    else:
        mb.box(0.0, fy_mid - 0.04, h, w + fw * 2.8, fd_tot + 0.08, 0.13, COL['timber'])

    # Front stone steps down to z = 0 (local ground is at z = -z0)
    if steps > 0 and z0 > 0.02:
        step_d = 0.26
        for s_i in range(steps):
            frac = (steps - s_i) / steps
            sh = z0 * frac
            sw = w + 0.38 + s_i * 0.24
            y_near = -s_i * step_d + 0.01
            y_far = -(s_i + 1) * step_d - 0.04
            mb.box(0.0, (y_near + y_far) * 0.5, -z0, sw, y_near - y_far, sh,
                   vary(COL['stone_step'], 0.03), nx=2, top_col=COL['stone_step'])

    mb.xf = old_xf


def add_hipped_roof(mb, cx, cy, z_eave, sx, sy, h, ridge_len,
                    steps=4, fascia_col=None, ridge_r=0.105, rafters=True):
    """Crisp stepped Karadeniz hipped roof (cati) resting cleanly ON z_eave + timber fascia (detay)."""
    if fascia_col is None:
        fascia_col = COL['timber_dark']
    hx, hy = sx * 0.5, sy * 0.5
    hr = min(ridge_len * 0.5, hx - 0.15)
    fascia_h = 0.14

    # Timber fascia & soffit box sitting cleanly from z_eave .. z_eave + fascia_h (never buries wall top!)
    mb.box(cx, cy, z_eave, sx - 0.16, sy - 0.16, fascia_h, fascia_col,
           nx=2, ny=2, top=False)

    # Exposed timber rafter tails sitting cleanly beneath the outer roof overhang
    if rafters:
        n_fx = max(4, round(sx / 0.90))
        for i in range(n_fx + 1):
            rx = cx - (hx - 0.36) + (sx - 0.72) * (i / n_fx)
            mb.box(rx, cy - hy + 0.32, z_eave - 0.08, 0.10, 0.42, 0.08, fascia_col, top=False)
            mb.box(rx, cy + hy - 0.32, z_eave - 0.08, 0.10, 0.42, 0.08, fascia_col, top=False)
        n_sy = max(3, round(sy / 0.95))
        for i in range(1, n_sy):
            ry = cy - (hy - 0.36) + (sy - 0.72) * (i / n_sy)
            mb.box(cx - hx + 0.32, ry, z_eave - 0.08, 0.42, 0.10, 0.08, fascia_col, top=False)
            mb.box(cx + hx - 0.32, ry, z_eave - 0.08, 0.42, 0.10, 0.08, fascia_col, top=False)

    # Roof slopes start cleanly at top of fascia
    z0 = z_eave + fascia_h
    A = V((cx - hx, cy - hy, z0))
    B = V((cx + hx, cy - hy, z0))
    C = V((cx + hx, cy + hy, z0))
    D = V((cx - hx, cy + hy, z0))
    P = V((cx - hr, cy, z0 + h))
    Q = V((cx + hr, cy, z0 + h))
    center_low = V((cx, cy, z0 - 2.0))

    lip = V((0.0, 0.0, 0.055))
    slopes = [
        ((A, B), (P, Q)),   # Front (-Y)
        ((C, D), (Q, P)),   # Back (+Y)
        ((B, C), (Q, Q)),   # Right (+X)
        ((D, A), (P, P)),   # Left (-X)
    ]
    for (lo0, lo1), (hi0, hi1) in slopes:
        for s_i in range(steps):
            t0 = s_i / steps
            t1 = (s_i + 1) / steps
            p0 = lo0.lerp(hi0, t0) + lip
            p1 = lo1.lerp(hi1, t0) + lip
            q0 = lo0.lerp(hi0, t1)
            q1 = lo1.lerp(hi1, t1)
            n_sub = max(1, round((p1 - p0).length / 2.2))
            for k in range(n_sub):
                u0, u1 = k / n_sub, (k + 1) / n_sub
                sp0 = p0.lerp(p1, u0)
                sp1 = p0.lerp(p1, u1)
                sq0 = q0.lerp(q1, u0)
                sq1 = q0.lerp(q1, u1)
                if (sq1 - sq0).length > 0.02:
                    mb.poly([sp0, sp1, sq1, sq0], COL['white'], mat='cati', outward=center_low)
                else:
                    mb.poly([sp0, sp1, sq0], COL['white'], mat='cati', outward=center_low)
                mb.poly([sp0, sp1, sp1 - lip, sp0 - lip], COL['white'], mat='cati', outward=center_low)

    off = V((0.0, 0.0, 0.045))
    for e0, e1 in ((A, P), (D, P), (B, Q), (C, Q)):
        mb.ridge_roll(e0 + off, e1 + off, ridge_r * 0.90, COL['white'], mat='cati')
    if (Q - P).length > 0.05:
        mb.ridge_roll(P + off + V((0, 0, 0.02)), Q + off + V((0, 0, 0.02)), ridge_r * 1.08, COL['white'], mat='cati')


def add_chimney(mb, cx, cy, z0, z_top, w=0.76):
    """Dressed stone Rize chimney with collar molding, beveled cap slab, and dark flue."""
    h = z_top - z0
    shaft_h = h - 0.16
    mb.box(cx, cy, z0, w, w, shaft_h, COL['chimney'],
           nx=1, ny=1, nz=max(2, round(shaft_h / 0.65)), top=False, bot=False, col_vary=0.05)
    mb.box(cx, cy, z0 + shaft_h - 0.13, w + 0.11, w + 0.11, 0.10, COL['stone_quoin'])
    mb.box(cx, cy, z0 + shaft_h, w + 0.22, w + 0.22, 0.13, COL['chimney_cap'], top_col=COL['chimney_cap'])
    mb.box(cx, cy, z0 + shaft_h + 0.13, w * 0.60, w * 0.60, 0.055, COL['flue'], bot=False)


# ---------------------------------------------------------------------------
# 1) tb_arsa (Seviye 0 — Arsa / Sahip Bayragi)
# ---------------------------------------------------------------------------

def build_tb_arsa():
    mb = MeshBuilder('tb_arsa')

    # Clean octagonal dressed stone pedestal (r = 1.60 -> 1.24, h = 0.74)
    ang8 = math.pi / 8.0
    mb.prism(0.0, 0.0, 0.0, 1.62, 1.54, 0.24, 8, COL['pedestal_dark'],
             angle_offset=ang8, top_col=COL['pedestal'])
    mb.prism(0.0, 0.0, 0.24, 1.48, 1.26, 0.42, 8, COL['pedestal'],
             angle_offset=ang8, cap_bot=False, top_col=COL['pedestal_top'])
    mb.prism(0.0, 0.0, 0.66, 1.26, 1.14, 0.08, 8, COL['pedestal_top'],
             angle_offset=ang8, cap_bot=False, top_col=COL['pedestal_top'])

    # Dark iron base socket collar + brass ring
    mb.prism(0.0, 0.0, 0.74, 0.42, 0.25, 0.22, 12, COL['iron'],
             cap_bot=False, smooth_side=True, top_col=COL['iron_hi'])
    mb.prism(0.0, 0.0, 0.96, 0.22, 0.22, 0.09, 12, COL['brass'],
             cap_bot=False, smooth_side=True, top_col=COL['brass_hi'])

    # Sturdy dark iron flagpole (h ~ 4.6 total, r = 0.165 -> 0.14)
    pole_z0, pole_z1 = 1.05, 4.74
    mb.prism(0.0, 0.0, pole_z0, 0.168, 0.142, pole_z1 - pole_z0, 14, COL['iron'],
             cap_bot=False, smooth_side=True, nz=6, top_col=COL['iron_hi'])

    # Flag attachment rings on pole
    for rz in (2.82, 4.34):
        mb.prism(0.0, 0.0, rz - 0.05, 0.20, 0.20, 0.10, 12, COL['iron_hi'],
                 smooth_side=True, top_col=COL['iron_hi'])

    # Brass finial collar & sphere
    mb.prism(0.0, 0.0, pole_z1, 0.18, 0.12, 0.13, 12, COL['brass'],
             cap_bot=False, smooth_side=True, top_col=COL['brass_hi'])
    mb.sphere(0.0, 0.0, pole_z1 + 0.30, 0.24, 14, 10, COL['brass_hi'])

    # Crisp waving solid pennant/flag (cati material!) x = 0.14 -> 2.82, z = 2.74 -> 4.44
    nx, nz = 12, 4
    x_start, x_end = 0.14, 2.82
    z_bot_0, z_top_0 = 2.74, 4.44

    def flag_center(u, v):
        x = x_start + (x_end - x_start) * u
        wave_y = 0.24 * math.sin(u * 2.5 * math.pi) * (u ** 0.72)
        taper = 0.14 * (u ** 1.1)
        droop = -0.10 * (u ** 1.35) + 0.035 * math.cos(u * 2.5 * math.pi) * u
        zb = z_bot_0 + taper + droop
        zt = z_top_0 - taper * 0.65 + droop
        notch = 0.24 * (u ** 5.0) * (1.0 - abs(v - 0.5) * 2.0)
        z = zb + (zt - zb) * v
        return V((x - notch, wave_y, z))

    front_grid, back_grid = [], []
    for j in range(nz + 1):
        v = j / nz
        f_row, b_row = [], []
        for i in range(nx + 1):
            u = i / nx
            p = flag_center(u, v)
            p2 = flag_center(min(1.0, u + 0.01), v)
            p1 = flag_center(max(0.0, u - 0.01), v)
            tang = (p2 - p1).normalized()
            nrm = tang.cross(V((0.0, 0.0, 1.0))).normalized()
            half_t = 0.055 * (1.0 - 0.35 * u)
            f_row.append(p + nrm * half_t)
            b_row.append(p - nrm * half_t)
        front_grid.append(f_row)
        back_grid.append(b_row)

    c_w = COL['white']
    f_idx, b_idx = [], []
    for row in front_grid:
        r = []
        for p in row:
            r.append(len(mb.verts))
            mb.verts.append(tuple(mb._xform(p)))
        f_idx.append(r)
    for row in back_grid:
        r = []
        for p in row:
            r.append(len(mb.verts))
            mb.verts.append(tuple(mb._xform(p)))
        b_idx.append(r)

    for j in range(nz):
        for i in range(nx):
            mb.faces.append((f_idx[j][i], f_idx[j][i + 1], f_idx[j + 1][i + 1], f_idx[j + 1][i]))
            mb.colors.append([c_w, c_w, c_w, c_w])
            mb.mats.append('cati')
            mb.smooth.append(True)
            mb.faces.append((b_idx[j][i + 1], b_idx[j][i], b_idx[j + 1][i], b_idx[j + 1][i + 1]))
            mb.colors.append([c_w, c_w, c_w, c_w])
            mb.mats.append('cati')
            mb.smooth.append(True)

    for i in range(nx):
        mb.poly([front_grid[nz][i], front_grid[nz][i + 1], back_grid[nz][i + 1], back_grid[nz][i]],
                c_w, mat='cati', normal=(0, 0, 1))
        mb.poly([back_grid[0][i], back_grid[0][i + 1], front_grid[0][i + 1], front_grid[0][i]],
                c_w, mat='cati', normal=(0, 0, -1))
    for j in range(nz):
        mb.poly([front_grid[j][nx], back_grid[j][nx], back_grid[j + 1][nx], front_grid[j + 1][nx]],
                c_w, mat='cati', normal=(1, 0, 0))
        mb.poly([back_grid[j][0], front_grid[j][0], front_grid[j + 1][0], back_grid[j + 1][0]],
                c_w, mat='cati', normal=(-1, 0, 0))

    return mb


# ---------------------------------------------------------------------------
# 2) tb_ev1 (Seviye 1 — 1 Kucuk Rize Evi)
# ---------------------------------------------------------------------------

def build_tb_ev1():
    mb = MeshBuilder('tb_ev1')

    # Dressed stone base (z = 0.0 .. 0.98)
    add_stone_base(mb, 0.0, 0.0, 0.0, 5.36, 4.36, 0.98, COL['stone'], courses=2, quoins=True)

    # Timber sill ledge (z = 0.98 .. 1.12), cleanly interrupted at front doorway
    add_split_sill_ledge(mb, 0.0, 0.0, 0.98, 5.50, 4.50, 0.14, COL['timber'], door_x=0.0, door_gap=1.18)

    # Warm cream-plaster + dark timber-framed body (z = 1.12 .. 3.08, zero buried vertices!)
    bw, bd, bh = 5.24, 4.24, 1.96
    add_timber_story(mb, 0.0, 0.0, 1.12, bw, bd, bh, COL['plaster'], COL['timber'],
                     post=0.24, rail_h=0.14, mid_rail_z=1.78, front_mid_rail=False,
                     extra_front_x=(-0.72, 0.72),
                     extra_back_x=(0.0,),
                     extra_side_y=(-0.82, 0.82),
                     braces=True)

    # Front facade (-Y): centered wooden door + 2 warm glowing windows
    add_door(mb, 0.0, -2.19, 0.32, 0.92, 1.92, facing='-y', double=False, arched=False, steps=2)
    add_window(mb, -1.62, -bd * 0.5, 2.08, 0.92, 0.96, facing='-y')
    add_window(mb, 1.62, -bd * 0.5, 2.08, 0.92, 0.96, facing='-y')

    # Side facades (-X, +X): 1 warm glowing window each
    add_window(mb, -bw * 0.5, -0.05, 2.08, 0.96, 0.96, facing='-x')
    add_window(mb, bw * 0.5, -0.05, 2.08, 0.96, 0.96, facing='+x')

    # Back facade (+Y): 2 smaller warm windows
    add_window(mb, -1.32, bd * 0.5, 2.10, 0.78, 0.86, facing='+y')
    add_window(mb, 1.32, bd * 0.5, 2.10, 0.78, 0.86, facing='+y')

    # Crisp hipped Karadeniz roof resting cleanly ON z = 3.08 (peaks ~ 5.14)
    add_hipped_roof(mb, 0.0, 0.0, 3.08, 6.32, 5.32, 1.88, ridge_len=2.10,
                    steps=4, fascia_col=COL['timber_dark'], ridge_r=0.105, rafters=True)

    # Cute stone chimney on rear-right slope
    add_chimney(mb, 1.32, 0.72, 3.90, 5.38, w=0.76)

    return mb


# ---------------------------------------------------------------------------
# 3) tb_ev2 (Seviye 2 — 2 Kucuk Rize Evi Yan Yana)
# ---------------------------------------------------------------------------

def _add_mini_house(mb, cx, cy, rz_deg, sx, sy, base_h, wall_h, roof_h,
                    plaster_col, door_side=-1, chimney_side=1):
    old_xf = mb.xf
    mb.xf = old_xf @ Matrix.Translation((cx, cy, 0.0)) @ Matrix.Rotation(math.radians(rz_deg), 4, 'Z')

    stone_sx, stone_sy = sx + 0.12, sy + 0.12
    dx = door_side * sx * 0.22
    wx = -door_side * sx * 0.23
    sill_h = 0.12

    add_stone_base(mb, 0.0, 0.0, 0.0, stone_sx, stone_sy, base_h, COL['stone'], courses=2, quoins=True)
    add_split_sill_ledge(mb, 0.0, 0.0, base_h, sx + 0.22, sy + 0.22, sill_h,
                         COL['timber'], door_x=dx, door_gap=1.02)

    z_wall = base_h + sill_h
    add_timber_story(mb, 0.0, 0.0, z_wall, sx, sy, wall_h, plaster_col, COL['timber'],
                     post=0.20, rail_h=0.13, mid_rail_z=z_wall + wall_h * 0.36, front_mid_rail=False,
                     extra_front_x=(0.0,),
                     extra_back_x=(0.0,),
                     extra_side_y=(0.0,),
                     braces=True)

    win_z = z_wall + wall_h * 0.49
    add_door(mb, dx, -stone_sy * 0.5 - 0.01, 0.28, 0.78, min(1.74, z_wall + wall_h - 0.54),
             facing='-y', double=False, arched=False, steps=2)
    add_window(mb, wx, -sy * 0.5, win_z, 0.88, 0.90, facing='-y')

    add_window(mb, -sx * 0.5, -0.05, win_z, 0.84, 0.86, facing='-x')
    add_window(mb, sx * 0.5, -0.05, win_z, 0.84, 0.86, facing='+x')
    add_window(mb, 0.0, sy * 0.5, win_z, 0.88, 0.84, facing='+y')

    z_roof = z_wall + wall_h
    add_hipped_roof(mb, 0.0, 0.0, z_roof, sx + 0.72, sy + 0.68, roof_h,
                    ridge_len=max(1.15, sx * 0.34),
                    steps=4, fascia_col=COL['timber_dark'], ridge_r=0.095, rafters=True)

    add_chimney(mb, chimney_side * sx * 0.24, sy * 0.16, z_roof + 0.60, z_roof + roof_h + 0.36, w=0.66)

    mb.xf = old_xf


def build_tb_ev2():
    mb = MeshBuilder('tb_ev2')

    # House A (left, slightly larger & taller, cream plaster)
    _add_mini_house(mb, cx=-2.52, cy=0.34, rz_deg=0.0,
                    sx=3.95, sy=3.64, base_h=0.98, wall_h=2.06, roof_h=1.98,
                    plaster_col=COL['plaster'], door_side=1, chimney_side=-1)

    # House B (right, slightly smaller & angled +5.5 deg, warm beige plaster; clear roof gap!)
    _add_mini_house(mb, cx=2.60, cy=-0.38, rz_deg=5.5,
                    sx=3.48, sy=3.18, base_h=0.84, wall_h=1.80, roof_h=1.72,
                    plaster_col=COL['plaster_warm'], door_side=-1, chimney_side=1)

    # Low dressed stone yard wall linking rear courtyard between the 2 houses
    mb.box(0.15, 0.92, 0.0, 1.54, 0.34, 0.60, COL['stone'], nx=3, nz=2,
           top=False, col_vary=0.055)
    mb.box(0.15, 0.92, 0.60, 1.62, 0.42, 0.09, COL['stone_step'], nx=3, top_col=COL['stone_step'])

    # Charming stone stepping stones across the tiny front courtyard between doors
    for sx_p, sy_p, sw, sd, ang in (
        (-0.52, -2.02, 0.62, 0.44, 0.16),
        (0.24, -2.26, 0.66, 0.46, -0.06),
        (0.98, -2.42, 0.60, 0.44, 0.12),
    ):
        old_xf = mb.xf
        mb.xf = old_xf @ Matrix.Translation((sx_p, sy_p, 0.0)) @ Matrix.Rotation(ang, 4, 'Z')
        mb.box(0.0, 0.0, 0.0, sw, sd, 0.10, vary(COL['stone_step'], 0.04), top_col=COL['stone_step'])
        mb.xf = old_xf

    return mb


# ---------------------------------------------------------------------------
# 4) tb_konak (Seviye 3 — Buyuk Rize Konagi)
# ---------------------------------------------------------------------------

def build_tb_konak():
    mb = MeshBuilder('tb_konak')

    # --- 1. Tall dressed stone ground floor (z = 0.0 .. 2.30) ---
    gw, gd, gh = 7.76, 5.46, 2.30
    gy = 0.24
    add_stone_base(mb, 0.0, gy, 0.0, gw, gd, gh, COL['stone_konak'], courses=4, quoins=True)

    # Front stone portal with wooden double door & broad 3-tier stone steps
    front_gy = gy - gd * 0.5   # -2.49
    add_door(mb, 0.0, front_gy, 0.36, 1.56, 1.66, facing='-y', double=True, arched=True, steps=3)

    # Ground-floor warm glowing windows flanking portal + sides
    add_window(mb, -2.45, front_gy, 1.38, 1.06, 0.96, facing='-y',
               frame_col=COL['stone_quoin'], sill_col=COL['stone_step'])
    add_window(mb, 2.45, front_gy, 1.38, 1.06, 0.96, facing='-y',
               frame_col=COL['stone_quoin'], sill_col=COL['stone_step'])
    add_window(mb, -gw * 0.5, gy, 1.38, 1.02, 0.92, facing='-x',
               frame_col=COL['stone_quoin'], sill_col=COL['stone_step'])
    add_window(mb, gw * 0.5, gy, 1.38, 1.02, 0.92, facing='+x',
               frame_col=COL['stone_quoin'], sill_col=COL['stone_step'])

    # --- 2. Cantilevered upper floor deck (z = 2.30 .. 2.52) & corbel brackets ("payanda") ---
    uw, ud, uh = 8.36, 6.24, 2.90
    uy = 0.0                   # overhangs forward from -2.49 to -3.12 (0.63 cantilever!)
    z_deck = 2.30
    deck_h = 0.22

    mb.box(0.0, uy, z_deck, uw + 0.18, ud + 0.18, deck_h, COL['timber_dark'],
           nx=4, ny=3, top_col=COL['timber_mid'])

    # Protruding floor joist ends along front overhang
    for jx in (-3.6, -2.7, -1.8, -0.9, 0.0, 0.9, 1.8, 2.7, 3.6):
        mb.box(jx, -ud * 0.5 + 0.26, z_deck - 0.12, 0.13, 0.66, 0.12, COL['timber_dark'], top=False)

    # Diagonal Karadeniz timber corbel brackets supporting cantilevered front & side overhangs
    for cx_b in (-3.45, -2.05, -1.15, 1.15, 2.05, 3.45):
        mb.beam((cx_b, front_gy - 0.02, 1.56), (cx_b, -ud * 0.5 + 0.08, z_deck + 0.02),
                0.15, 0.14, COL['timber_dark'])
    for sy_b in (-1.55, 0.24, 1.95):
        mb.beam((-gw * 0.5 - 0.02, sy_b, 1.82), (-uw * 0.5 + 0.06, sy_b, z_deck + 0.02),
                0.14, 0.13, COL['timber_dark'])
        mb.beam((gw * 0.5 + 0.02, sy_b, 1.82), (uw * 0.5 - 0.06, sy_b, z_deck + 0.02),
                0.14, 0.13, COL['timber_dark'])

    # --- 3. Cantilevered Upper Karadeniz Timber Story (z = 2.52 .. 5.42, ZERO buried verts!) ---
    z_up = z_deck + deck_h     # 2.52
    add_timber_story(mb, 0.0, uy, z_up, uw, ud, uh, COL['plaster_konak'], COL['timber_dark'],
                     post=0.25, rail_h=0.15, mid_rail_z=z_up + 0.86, front_mid_rail=True,
                     extra_front_x=(-1.42, 1.42),
                     extra_back_x=(-1.42, 1.42),
                     extra_side_y=(0.0,),
                     braces=True)

    # Upper horizontal header rail tying all 3 bays cleanly (strictly outside plaster face)
    mb.box(0.0, -ud * 0.5 - 0.04, z_up + uh - 0.56, uw - 0.30, 0.08, 0.10, COL['timber_dark'], bot=False)
    mb.box(0.0, ud * 0.5 + 0.04, z_up + uh - 0.56, uw - 0.30, 0.08, 0.10, COL['timber_dark'], bot=False)

    # Front wooden balcony ("hayat") projecting neatly from y = -3.12 to -3.78
    bal_w = 3.24
    bal_d = 0.66
    bal_y0 = -ud * 0.5         # -3.12
    bal_y1 = bal_y0 - bal_d    # -3.78 (safely inside -4.0!)
    mb.box(0.0, (bal_y0 + bal_y1) * 0.5, z_up - 0.06, bal_w, bal_d, 0.15,
           COL['balcony_deck'], nx=3, top_col=COL['timber_mid'])
    for bx in (-1.38, -0.48, 0.48, 1.38):
        mb.beam((bx, bal_y0 + 0.02, z_up - 0.52), (bx, bal_y1 + 0.08, z_up - 0.04),
                0.11, 0.11, COL['timber_dark'])

    rail_h = 0.90
    rail_z0 = z_up + 0.09
    for bx in (-bal_w * 0.5 + 0.08, bal_w * 0.5 - 0.08):
        mb.box(bx, bal_y1 + 0.08, rail_z0, 0.13, 0.13, rail_h + 0.06, COL['timber_dark'], bot=False)
        mb.box(bx, bal_y0 - 0.06, rail_z0, 0.12, 0.12, rail_h + 0.04, COL['timber_dark'], bot=False)
        mb.box(bx, (bal_y0 + bal_y1) * 0.5, rail_z0 + rail_h - 0.06, 0.10, bal_d - 0.12, 0.09, COL['timber'], bot=False)
        mb.box(bx, (bal_y0 + bal_y1) * 0.5, rail_z0 + rail_h * 0.45, 0.07, bal_d - 0.16, 0.07, COL['timber'], bot=False)
    mb.box(0.0, bal_y1 + 0.08, rail_z0 + rail_h - 0.06, bal_w + 0.06, 0.12, 0.10, COL['timber'], bot=False)
    mb.box(0.0, bal_y1 + 0.08, rail_z0 + rail_h * 0.45, bal_w - 0.24, 0.07, 0.07, COL['timber'], bot=False)
    for i in range(1, 10):
        bx = -bal_w * 0.5 + 0.12 + (bal_w - 0.24) * (i / 10.0)
        mb.box(bx, bal_y1 + 0.08, rail_z0, 0.06, 0.06, rail_h - 0.06, COL['timber_mid'], top=False, bot=False)
    for sx_s in (-1, 1):
        mb.box(sx_s * (bal_w * 0.5 - 0.08), (bal_y0 + bal_y1) * 0.5, rail_z0,
               0.06, 0.06, rail_h - 0.06, COL['timber_mid'], top=False, bot=False)

    # 3 bright warm glowing windows across the front (-Y)
    add_window(mb, -2.74, -ud * 0.5, 4.10, 1.18, 1.30, facing='-y')
    add_window(mb, 0.0, -ud * 0.5, 3.96, 1.34, 1.58, facing='-y')
    add_window(mb, 2.74, -ud * 0.5, 4.10, 1.18, 1.30, facing='-y')

    # 2 warm windows per side (-X, +X) & 2 on back (+Y)
    for sy_w in (-1.45, 1.45):
        add_window(mb, -uw * 0.5, sy_w, 4.10, 1.12, 1.24, facing='-x')
        add_window(mb, uw * 0.5, sy_w, 4.10, 1.12, 1.24, facing='+x')
    for sx_w in (-2.25, 2.25):
        add_window(mb, sx_w, ud * 0.5, 4.10, 1.12, 1.22, facing='+y')

    # --- 4. Grand Hipped Karadeniz Roof resting cleanly ON z = 5.42 (peaks ~ 8.28) ---
    z_roof = z_up + uh         # 5.42
    add_hipped_roof(mb, 0.0, uy, z_roof, 9.76, 7.76, 2.66, ridge_len=2.84,
                    steps=5, fascia_col=COL['timber_dark'], ridge_r=0.125, rafters=True)

    # --- 5. Neat Central Front Dormer / Ridge Accent (cati roof + detay walls + sicak window) ---
    # Main slope z(y) = 5.56 + 2.66 * (3.88 + y) / 3.88; at y = -2.85 -> z = 6.26
    dw, dd = 2.08, 1.72
    dy_front = -2.85
    dz0 = 6.18
    dh_wall = 1.10
    dh_gable = 0.64

    mb.box(0.0, dy_front + dd * 0.5, dz0, dw, dd, dh_wall, COL['plaster_konak'],
           nx=2, ny=2, nz=2, top=False, bot=False, col_vary=0.02)
    for sx_s in (-1, 1):
        mb.box(sx_s * (dw * 0.5 + 0.04), dy_front - 0.02, dz0, 0.10, 0.10, dh_wall, COL['timber_dark'], top=False, bot=False)
    mb.poly([(-dw * 0.5, dy_front, dz0 + dh_wall),
             (dw * 0.5, dy_front, dz0 + dh_wall),
             (0.0, dy_front, dz0 + dh_wall + dh_gable)],
            COL['plaster_konak'], mat='detay', normal=(0, -1, 0))
    add_window(mb, 0.0, dy_front, dz0 + 0.62, 0.86, 0.76, facing='-y')

    dr_hw = dw * 0.5 + 0.34
    dr_y0 = dy_front - 0.28
    dr_y1 = -0.35
    dr_ze = dz0 + dh_wall - 0.02
    dr_zp = dz0 + dh_wall + dh_gable + 0.08
    mb.beam((-dr_hw + 0.04, dr_y0 + 0.06, dr_ze - 0.05), (0.0, dr_y0 + 0.06, dr_zp - 0.05),
            0.10, 0.11, COL['timber_dark'])
    mb.beam((dr_hw - 0.04, dr_y0 + 0.06, dr_ze - 0.05), (0.0, dr_y0 + 0.06, dr_zp - 0.05),
            0.10, 0.11, COL['timber_dark'])

    thk = V((0.0, 0.0, 0.10))
    L0 = V((-dr_hw, dr_y0, dr_ze))
    L1 = V((-dr_hw, dr_y1, dr_ze))
    R0 = V((dr_hw, dr_y0, dr_ze))
    R1 = V((dr_hw, dr_y1, dr_ze))
    T0 = V((0.0, dr_y0, dr_zp))
    T1 = V((0.0, dr_y1, dr_zp))
    dc = V((0.0, (dr_y0 + dr_y1) * 0.5, dr_ze - 1.0))

    for e0, e1, t0, t1 in ((L0, L1, T0, T1), (R1, R0, T1, T0)):
        mb.poly([e0 + thk, e1 + thk, t1 + thk, t0 + thk], COL['white'], mat='cati', outward=dc)
        mb.poly([e0, e1, e1 + thk, e0 + thk], COL['white'], mat='cati', outward=dc)
    mb.poly([L0, T0, T0 + thk, L0 + thk], COL['white'], mat='cati', normal=(0, -1, 0))
    mb.poly([T0, R0, R0 + thk, T0 + thk], COL['white'], mat='cati', normal=(0, -1, 0))
    mb.poly([L0, L1, T1, T0], COL['timber_dark'], mat='detay', normal=(-0.5, 0, -0.8))
    mb.poly([R1, R0, T0, T1], COL['timber_dark'], mat='detay', normal=(0.5, 0, -0.8))
    mb.ridge_roll(T0 + thk, T1 + thk, 0.095, COL['white'], mat='cati')

    # --- 6. Two tall dressed stone chimneys (peak ~ 8.62) ---
    add_chimney(mb, -2.18, 1.08, 6.30, 8.62, w=0.84)
    add_chimney(mb, 2.18, 1.08, 6.30, 8.62, w=0.84)

    return mb


# ---------------------------------------------------------------------------
# 5) tb_otel (Seviye 4 — Rize Butik Grand Otel)
# ---------------------------------------------------------------------------

def build_tb_otel():
    mb = MeshBuilder('tb_otel')

    # --- 1. Grand Dressed Stone Arcade Ground Floor (z = 0.0 .. 2.34) ---
    gw, gd, gh = 8.32, 5.56, 2.34
    gy = 0.18
    front_gy = gy - gd * 0.5   # -2.60
    add_stone_base(mb, 0.0, gy, 0.0, gw, gd, gh, COL['stone_konak'], courses=4, quoins=True)

    # Projecting stone arcade piers & entablature across the front facade
    pier_y = front_gy - 0.16
    for px in (-3.68, -1.62, 1.62, 3.68):
        mb.box(px, pier_y, 0.0, 0.50, 0.34, 0.28, COL['stone_plinth'], top_col=COL['stone_quoin'])
        mb.box(px, pier_y, 0.28, 0.38, 0.28, 1.84, COL['stone_quoin'], nz=3, top=False, bot=False, col_vary=0.04)
        mb.box(px, pier_y, 2.12, 0.48, 0.34, 0.16, COL['stone_step'])
    # Continuous stone arcade architrave & brass accent trim
    mb.box(0.0, pier_y, 2.14, 7.96, 0.30, 0.20, COL['stone_step'], nx=6)
    mb.box(0.0, pier_y - 0.15, 2.26, 7.80, 0.06, 0.06, COL['brass'])

    # Grand stone arched double hotel entrance + 3-tier steps
    add_door(mb, 0.0, front_gy, 0.38, 1.72, 1.68, facing='-y', double=True, arched=True, steps=3)

    # Brass entrance lanterns flanking the portal
    for lx in (-1.22, 1.22):
        mb.box(lx, front_gy - 0.12, 1.56, 0.12, 0.16, 0.08, COL['brass'], bot=False)
        mb.box(lx, front_gy - 0.17, 1.64, 0.16, 0.16, 0.24, COL['white'], mat='sicak')
        mb.box(lx, front_gy - 0.17, 1.88, 0.22, 0.22, 0.07, COL['brass_hi'])

    # Ground-floor lobby windows (front bays, sides, back)
    for wx in (-2.65, 2.65):
        add_window(mb, wx, front_gy, 1.36, 1.12, 1.04, facing='-y',
                   frame_col=COL['stone_quoin'], sill_col=COL['stone_step'])
        add_window(mb, wx, gy + gd * 0.5, 1.36, 1.04, 0.96, facing='+y',
                   frame_col=COL['stone_quoin'], sill_col=COL['stone_step'])
    for sy_w in (-1.05, 1.40):
        add_window(mb, -gw * 0.5, sy_w, 1.36, 1.02, 0.96, facing='-x',
                   frame_col=COL['stone_quoin'], sill_col=COL['stone_step'])
        add_window(mb, gw * 0.5, sy_w, 1.36, 1.02, 0.96, facing='+x',
                   frame_col=COL['stone_quoin'], sill_col=COL['stone_step'])

    # --- 2. Story 2: Cantilevered Timber Resort Floor (z = 2.34 .. 4.94) ---
    uw, ud = 8.76, 6.16
    uy = 0.0
    z_deck2 = 2.34
    deck2_h = 0.20
    mb.box(0.0, uy, z_deck2, uw + 0.18, ud + 0.18, deck2_h, COL['timber_dark'],
           nx=4, ny=3, top_col=COL['timber_mid'])

    # Protruding floor joist ends & diagonal Karadeniz corbel brackets
    for jx in (-3.8, -2.85, -1.9, -0.95, 0.0, 0.95, 1.9, 2.85, 3.8):
        mb.box(jx, -ud * 0.5 + 0.22, z_deck2 - 0.11, 0.13, 0.62, 0.11, COL['timber_dark'], top=False)
    for cx_b in (-3.68, -2.20, -1.20, 1.20, 2.20, 3.68):
        mb.beam((cx_b, front_gy - 0.02, 1.66), (cx_b, -ud * 0.5 + 0.08, z_deck2 + 0.02),
                0.14, 0.13, COL['timber_dark'])
    for sy_b in (-1.55, 0.18, 1.88):
        mb.beam((-gw * 0.5 - 0.02, sy_b, 1.82), (-uw * 0.5 + 0.06, sy_b, z_deck2 + 0.02),
                0.13, 0.12, COL['timber_dark'])
        mb.beam((gw * 0.5 + 0.02, sy_b, 1.82), (uw * 0.5 - 0.06, sy_b, z_deck2 + 0.02),
                0.13, 0.12, COL['timber_dark'])

    z_s2 = z_deck2 + deck2_h   # 2.54
    h_s2 = 2.40
    add_timber_story(mb, 0.0, uy, z_s2, uw, ud, h_s2, COL['plaster_konak'], COL['timber_dark'],
                     post=0.24, rail_h=0.14, mid_rail_z=z_s2 + 0.78, front_mid_rail=True,
                     extra_front_x=(-1.54, 1.54),
                     extra_back_x=(-1.54, 1.54),
                     extra_side_y=(0.0,),
                     braces=True)

    # Full-width Story 2 front hotel veranda (y = -3.08 .. -3.68)
    v_w = 7.90
    v_d = 0.60
    v_y0 = -ud * 0.5           # -3.08
    v_y1 = v_y0 - v_d          # -3.68
    mb.box(0.0, (v_y0 + v_y1) * 0.5, z_s2 - 0.05, v_w, v_d, 0.14,
           COL['balcony_deck'], nx=5, top_col=COL['timber_mid'])
    for bx in (-3.60, -2.40, -1.20, 0.0, 1.20, 2.40, 3.60):
        mb.beam((bx, v_y0 + 0.02, z_s2 - 0.46), (bx, v_y1 + 0.08, z_s2 - 0.04),
                0.10, 0.10, COL['timber_dark'])

    vr_h = 0.80
    vr_z0 = z_s2 + 0.09
    for bx in (-v_w * 0.5 + 0.08, -1.54, 1.54, v_w * 0.5 - 0.08):
        mb.box(bx, v_y1 + 0.08, vr_z0, 0.12, 0.12, vr_h + 0.06, COL['timber_dark'], bot=False)
    for sx_s in (-1, 1):
        bx = sx_s * (v_w * 0.5 - 0.08)
        mb.box(bx, (v_y0 + v_y1) * 0.5, vr_z0 + vr_h - 0.05, 0.09, v_d - 0.12, 0.08, COL['timber'], bot=False)
    mb.box(0.0, v_y1 + 0.08, vr_z0 + vr_h - 0.05, v_w + 0.06, 0.11, 0.09, COL['timber'], bot=False)
    mb.box(0.0, v_y1 + 0.08, vr_z0 + vr_h * 0.45, v_w - 0.22, 0.07, 0.07, COL['brass'], bot=False)
    for i in range(1, 20):
        bx = -v_w * 0.5 + 0.12 + (v_w - 0.24) * (i / 20.0)
        mb.box(bx, v_y1 + 0.08, vr_z0, 0.055, 0.055, vr_h - 0.05, COL['timber_mid'], top=False, bot=False)

    # Story 2 warm lit hotel windows (3 front, 2 per side, 3 back)
    for wx, ww, wh in ((-2.92, 1.18, 1.24), (0.0, 1.44, 1.46), (2.92, 1.18, 1.24)):
        add_window(mb, wx, -ud * 0.5, z_s2 + 1.28, ww, wh, facing='-y')
    for sy_w in (-1.45, 1.45):
        add_window(mb, -uw * 0.5, sy_w, z_s2 + 1.28, 1.08, 1.18, facing='-x')
        add_window(mb, uw * 0.5, sy_w, z_s2 + 1.28, 1.08, 1.18, facing='+x')
    for wx in (-2.70, 0.0, 2.70):
        add_window(mb, wx, ud * 0.5, z_s2 + 1.28, 1.06, 1.16, facing='+y')

    # --- 3. Story 3: Grand Upper Timber Floor + Central Balcony (z = 4.94 .. 7.30) ---
    z_deck3 = z_s2 + h_s2      # 4.94
    deck3_h = 0.18
    u3w, u3d = 8.94, 6.26
    mb.box(0.0, uy, z_deck3, u3w + 0.20, u3d + 0.20, deck3_h, COL['timber_dark'],
           nx=4, ny=3, top_col=COL['timber_mid'])
    mb.box(0.0, -u3d * 0.5 - 0.11, z_deck3 + 0.05, u3w + 0.10, 0.05, 0.06, COL['brass'])

    z_s3 = z_deck3 + deck3_h   # 5.12
    h_s3 = 2.18
    add_timber_story(mb, 0.0, uy, z_s3, u3w, u3d, h_s3, COL['plaster_konak'], COL['timber_dark'],
                     post=0.24, rail_h=0.14, mid_rail_z=z_s3 + 0.72, front_mid_rail=True,
                     extra_front_x=(-1.56, 1.56),
                     extra_back_x=(-1.56, 1.56),
                     extra_side_y=(0.0,),
                     braces=True)

    # Protruding Central Balcony on Story 3 (y = -3.13 .. -3.76)
    cb_w = 3.24
    cb_d = 0.63
    cb_y0 = -u3d * 0.5         # -3.13
    cb_y1 = cb_y0 - cb_d       # -3.76
    mb.box(0.0, (cb_y0 + cb_y1) * 0.5, z_s3 - 0.04, cb_w, cb_d, 0.14,
           COL['balcony_deck'], nx=3, top_col=COL['timber_mid'])
    for bx in (-1.40, -0.48, 0.48, 1.40):
        mb.beam((bx, cb_y0 + 0.02, z_s3 - 0.44), (bx, cb_y1 + 0.08, z_s3 - 0.03),
                0.10, 0.10, COL['timber_dark'])

    cbr_h = 0.80
    cbr_z0 = z_s3 + 0.10
    for bx in (-cb_w * 0.5 + 0.08, cb_w * 0.5 - 0.08):
        mb.box(bx, cb_y1 + 0.08, cbr_z0, 0.12, 0.12, cbr_h + 0.06, COL['timber_dark'], bot=False)
        mb.box(bx, (cb_y0 + cb_y1) * 0.5, cbr_z0 + cbr_h - 0.05, 0.09, cb_d - 0.12, 0.08, COL['timber'], bot=False)
    mb.box(0.0, cb_y1 + 0.08, cbr_z0 + cbr_h - 0.05, cb_w + 0.06, 0.11, 0.09, COL['brass_hi'], bot=False)
    mb.box(0.0, cb_y1 + 0.08, cbr_z0 + cbr_h * 0.46, cb_w - 0.22, 0.065, 0.065, COL['timber'], bot=False)
    for i in range(1, 10):
        bx = -cb_w * 0.5 + 0.12 + (cb_w - 0.24) * (i / 10.0)
        mb.box(bx, cb_y1 + 0.08, cbr_z0, 0.055, 0.055, cbr_h - 0.05, COL['timber_mid'], top=False, bot=False)

    # Story 3 warm lit windows (3 front, 2 per side, 3 back)
    add_window(mb, -2.98, -u3d * 0.5, z_s3 + 1.18, 1.14, 1.16, facing='-y')
    add_window(mb, 0.0, -u3d * 0.5, z_s3 + 1.16, 1.42, 1.38, facing='-y')
    add_window(mb, 2.98, -u3d * 0.5, z_s3 + 1.18, 1.14, 1.16, facing='-y')
    for sy_w in (-1.45, 1.45):
        add_window(mb, -u3w * 0.5, sy_w, z_s3 + 1.18, 1.06, 1.12, facing='-x')
        add_window(mb, u3w * 0.5, sy_w, z_s3 + 1.18, 1.06, 1.12, facing='+x')
    for wx in (-2.72, 0.0, 2.72):
        add_window(mb, wx, u3d * 0.5, z_s3 + 1.18, 1.04, 1.10, facing='+y')

    # --- 4. Twin Player-Tinted Hipped Wing Roofs + Central Pavilion Roof (z = 7.30 .. 9.64) ---
    z_roof = z_s3 + h_s3       # 7.30
    # Left & right wing hipped roofs (X spans -4.90 .. +4.90, Y spans -3.72 .. +3.72)
    add_hipped_roof(mb, -2.42, uy, z_roof, 4.96, 7.44, 2.12, ridge_len=1.36,
                    steps=5, fascia_col=COL['timber_dark'], ridge_r=0.115, rafters=True)
    add_hipped_roof(mb, 2.42, uy, z_roof, 4.96, 7.44, 2.12, ridge_len=1.36,
                    steps=5, fascia_col=COL['timber_dark'], ridge_r=0.115, rafters=True)

    # Central elevated hipped pavilion crown tying twin roofs together (peaks at z = 9.74)
    add_hipped_roof(mb, 0.0, uy, z_roof + 0.12, 3.92, 7.56, 2.26, ridge_len=1.60,
                    steps=5, fascia_col=COL['timber_dark'], ridge_r=0.12, rafters=False)

    # Protruding Central Front Gable Pediment above the Story 3 balcony (y_front = -3.56, overhang -3.84)
    gw_p, gd_p = 2.66, 2.20
    gy_f = -3.48
    gz0 = z_roof + 0.02
    gh_w = 1.08
    gh_g = 0.92
    mb.box(0.0, gy_f + gd_p * 0.5, gz0, gw_p, gd_p, gh_w, COL['plaster_konak'],
           nx=2, ny=2, nz=2, top=False, bot=False, col_vary=0.02)
    for sx_s in (-1, 1):
        mb.box(sx_s * (gw_p * 0.5 + 0.04), gy_f - 0.02, gz0, 0.12, 0.12, gh_w, COL['timber_dark'], top=False, bot=False)
    mb.poly([(-gw_p * 0.5, gy_f, gz0 + gh_w),
             (gw_p * 0.5, gy_f, gz0 + gh_w),
             (0.0, gy_f, gz0 + gh_w + gh_g)],
            COL['plaster_konak'], mat='detay', normal=(0, -1, 0))
    # Decorative timber gable cross-tie & brass hotel emblem
    mb.box(0.0, gy_f - 0.04, gz0 + gh_w - 0.04, gw_p + 0.16, 0.09, 0.10, COL['timber_dark'], bot=False)
    mb.sphere(0.0, gy_f - 0.08, gz0 + gh_w + gh_g * 0.44, 0.14, 10, 8, COL['brass_hi'])
    add_window(mb, 0.0, gy_f, gz0 + 0.54, 1.06, 0.78, facing='-y')

    # Gable roof slopes (cati)
    gr_hw = gw_p * 0.5 + 0.36
    gr_y0 = gy_f - 0.32        # -3.80 (safely inside -4.0!)
    gr_y1 = -0.20
    gr_ze = gz0 + gh_w - 0.04
    gr_zp = gz0 + gh_w + gh_g + 0.10
    mb.beam((-gr_hw + 0.04, gr_y0 + 0.06, gr_ze - 0.05), (0.0, gr_y0 + 0.06, gr_zp - 0.05),
            0.11, 0.12, COL['timber_dark'])
    mb.beam((gr_hw - 0.04, gr_y0 + 0.06, gr_ze - 0.05), (0.0, gr_y0 + 0.06, gr_zp - 0.05),
            0.11, 0.12, COL['timber_dark'])

    thk = V((0.0, 0.0, 0.11))
    L0, L1 = V((-gr_hw, gr_y0, gr_ze)), V((-gr_hw, gr_y1, gr_ze))
    R0, R1 = V((gr_hw, gr_y0, gr_ze)), V((gr_hw, gr_y1, gr_ze))
    T0, T1 = V((0.0, gr_y0, gr_zp)), V((0.0, gr_y1, gr_zp))
    gc = V((0.0, (gr_y0 + gr_y1) * 0.5, gr_ze - 1.2))
    for e0, e1, t0, t1 in ((L0, L1, T0, T1), (R1, R0, T1, T0)):
        mb.poly([e0 + thk, e1 + thk, t1 + thk, t0 + thk], COL['white'], mat='cati', outward=gc)
        mb.poly([e0, e1, e1 + thk, e0 + thk], COL['white'], mat='cati', outward=gc)
    mb.poly([L0, T0, T0 + thk, L0 + thk], COL['white'], mat='cati', normal=(0, -1, 0))
    mb.poly([T0, R0, R0 + thk, T0 + thk], COL['white'], mat='cati', normal=(0, -1, 0))
    mb.poly([L0, L1, T1, T0], COL['timber_dark'], mat='detay', normal=(-0.5, 0, -0.8))
    mb.poly([R1, R0, T0, T1], COL['timber_dark'], mat='detay', normal=(0.5, 0, -0.8))
    mb.ridge_roll(T0 + thk, T1 + thk, 0.105, COL['white'], mat='cati')

    # --- 5. Ornate Central Rooftop Cupola / Lantern Spire (z = 9.35 .. 12.28) ---
    ang8 = math.pi / 8.0
    # Octagonal cupola plinth & cornice collar
    mb.prism(0.0, uy, 9.25, 1.32, 1.24, 0.62, 8, COL['plaster_konak'],
             angle_offset=ang8, cap_bot=False, top_col=COL['timber_mid'])
    mb.prism(0.0, uy, 9.87, 1.36, 1.36, 0.14, 8, COL['timber_dark'],
             angle_offset=ang8, top_col=COL['brass'])
    mb.prism(0.0, uy, 10.01, 1.24, 1.24, 0.08, 8, COL['brass'],
             angle_offset=ang8, cap_bot=False, top_col=COL['brass_hi'])

    # Octagonal glowing lantern core + 8 corner timber/brass mullions (z = 10.09 .. 10.91)
    lan_z0, lan_h = 10.09, 0.82
    mb.prism(0.0, uy, lan_z0, 0.94, 0.94, lan_h, 8, COL['white'], mat='sicak',
             angle_offset=ang8, cap_top=False, cap_bot=False)
    for i in range(8):
        ang = ang8 + 2.0 * math.pi * i / 8.0
        mx = 1.04 * math.cos(ang)
        my = uy + 1.04 * math.sin(ang)
        mb.prism(mx, my, lan_z0, 0.10, 0.10, lan_h, 6, COL['timber_dark'],
                 cap_top=False, cap_bot=False)

    # Lantern upper cornice + stepped player-tinted octagonal cupola dome (cati)
    z_cup = lan_z0 + lan_h     # 10.91
    mb.prism(0.0, uy, z_cup, 1.24, 1.34, 0.14, 8, COL['timber_dark'],
             angle_offset=ang8, top_col=COL['brass'])
    mb.prism(0.0, uy, z_cup + 0.14, 1.44, 0.86, 0.42, 8, COL['white'], mat='cati',
             angle_offset=ang8, cap_bot=False)
    mb.prism(0.0, uy, z_cup + 0.56, 0.92, 0.16, 0.52, 8, COL['white'], mat='cati',
             angle_offset=ang8, cap_bot=False)

    # Ornate brass finial spire (z = 11.99 .. 12.68)
    z_fin = z_cup + 1.08       # 11.99
    mb.prism(0.0, uy, z_fin, 0.24, 0.14, 0.16, 12, COL['brass'],
             cap_bot=False, smooth_side=True, top_col=COL['brass_hi'])
    mb.sphere(0.0, uy, z_fin + 0.28, 0.18, 12, 10, COL['brass_hi'])
    mb.prism(0.0, uy, z_fin + 0.40, 0.09, 0.02, 0.34, 10, COL['brass_hi'],
             cap_bot=False, smooth_side=True)

    # --- 6. Twin tall dressed stone chimneys flanking the cupola (peak ~ 9.88) ---
    add_chimney(mb, -2.84, 1.06, 7.80, 9.88, w=0.80)
    add_chimney(mb, 2.84, 1.06, 7.80, 9.88, w=0.80)

    return mb


# ---------------------------------------------------------------------------
# Malzeme olusturma, Cycles AO pisirme ve GLB disa aktarma
# ---------------------------------------------------------------------------

def setup_materials():
    pool = {}
    for name, rough in (('cati', 0.80), ('detay', 0.84), ('sicak', 0.25)):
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
    is_cati = np.zeros(n_loops, dtype=bool)
    is_sicak = np.zeros(n_loops, dtype=bool)
    for p in me.polygons:
        mname = mat_names[p.material_index]
        s, e = p.loop_start, p.loop_start + p.loop_total
        if mname == 'cati':
            is_cati[s:e] = True
        elif mname == 'sicak':
            is_sicak[s:e] = True

    # Modulate vertex colors by Cycles AO according to material role
    mod = np.clip(0.24 + 0.86 * ao, 0.0, 1.0)                    # detay
    mod[is_cati] = np.clip(0.45 + 0.62 * ao[is_cati], 0.0, 1.0)  # cati (pure white * AO)
    mod[is_sicak] = 1.0                                          # sicak (pure unshaded white)

    final_rgb = np.clip(base_cols * mod, 0.0, 1.0)
    final_rgb[is_sicak] = 1.0
    final_rgba = np.c_[final_rgb, np.ones(n_loops, dtype=np.float32)].astype(np.float32)
    ca.data.foreach_set('color', final_rgba.ravel())

    obj.hide_render = True

    xs = [v.co.x for v in me.vertices]
    ys = [v.co.y for v in me.vertices]
    zs = [v.co.z for v in me.vertices]
    bx, by, bz = (min(xs), max(xs)), (min(ys), max(ys)), (min(zs), max(zs))
    cati_ao = float(ao[is_cati].mean()) if is_cati.any() else 0.0
    det_ao = float(ao[~is_cati & ~is_sicak].mean())
    print(f'[MODEL] {obj.name:10s} | polys={len(me.polygons):4d} | verts={len(me.vertices):4d} | '
          f'AO(cati={cati_ao:.2f}, detay={det_ao:.2f}) | '
          f'X=[{bx[0]:+.2f},{bx[1]:+.2f}] Y=[{by[0]:+.2f},{by[1]:+.2f}] Z=[{bz[0]:+.2f},{bz[1]:+.2f}]')

    assert bx[0] >= -5.2 and bx[1] <= 5.2, f'{obj.name} X out of bounds: {bx}'
    assert by[0] >= -4.0 and by[1] <= 4.0, f'{obj.name} Y out of bounds: {by}'
    assert bz[0] >= -0.02, f'{obj.name} Z below ground: {bz}'


def main():
    setup_cycles()
    mat_pool = setup_materials()

    bpy.ops.mesh.primitive_plane_add(size=80.0, location=(0.0, 0.0, -0.004))
    zem = bpy.context.object
    zem.name = '_ground_ao'
    zem.hide_render = False

    builders = [
        build_tb_arsa(),
        build_tb_ev1(),
        build_tb_ev2(),
        build_tb_konak(),
        build_tb_otel(),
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
