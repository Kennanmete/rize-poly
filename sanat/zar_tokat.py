# Rize Turu zar tokat eli heykelcigi (REPLACED / arcade voksel-mimari tarz):
#   - zar_el: Bilesenleri: koyu yagmur-arduvaz manset + eskitilmis pirinc halka +
#             sicak fildisi eldiven bilek/avuc + 4 hafif acik parmak + yukari bakan basparmak.
#
# Eksen ve Pivot (Blender Z-up -> glTF Y-up):
#   - Pivot (0, 0, 0): Manset taban merkezi (zarin yanindan cikis noktasi)
#   - Blender +X -> glTF +X : Parmak uclari yonunde (+0.00 .. +0.58m)
#   - Blender +Z -> glTF +Y : Basparmak yukari yonunde (-0.15 .. +0.25m)
#   - Blender +Y -> glTF -Z : Acik avuc ici (tokat vurma yuzeyi)
#   - Blender -Y -> glTF +Z : Eldiven sirti (3 dikis kaburgasi + eklem cikintilari)
#
# Kullanim:
#   blender --background --python sanat/zar_tokat.py
# Cikti:
#   public/models/zar_tokat.glb

import bpy
import sys
import os
import math
import numpy as np
from mathutils import Vector as V, Matrix, Euler


def get_output_path():
    if '--' in sys.argv:
        idx = sys.argv.index('--')
        if idx + 1 < len(sys.argv):
            return os.path.abspath(sys.argv[idx + 1])
    base = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    return os.path.join(base, 'public', 'models', 'zar_tokat.glb')


OUT_PATH = get_output_path()
bpy.ops.wm.read_factory_settings(use_empty=True)


def hex_to_linear(hex_str):
    """Convert sRGB hex color (e.g. '#f2e6cf') to linear RGB float64 array for Blender FLOAT_COLOR."""
    h = hex_str.lstrip('#')
    srgb = np.array([int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)], dtype=np.float64)
    return np.where(srgb <= 0.04045, srgb / 12.92, ((srgb + 0.055) / 1.055) ** 2.4)


# REPLACED / Rize paleti (linear RGB)
IVORY_BASE = hex_to_linear('#f2e6cf')      # Ana eldiven fildisi
IVORY_WRIST = hex_to_linear('#f0e4cc')     # Bilek fildisi
IVORY_HI = hex_to_linear('#faf2e3')        # Parmak uclari / ust pah vurgusu
IVORY_SHADE = hex_to_linear('#e3d3b6')     # Avuc yastigi / dikis kaburgasi tonu
SLATE_DARK = hex_to_linear('#223036')      # Koyu yagmur-arduvaz manset
SLATE_LIGHT = hex_to_linear('#2c3d45')     # Manset pah vurgusu
BRASS_BASE = hex_to_linear('#cfa058')      # Eskitilmis pirinc halka
BRASS_HI = hex_to_linear('#dfb570')        # Pirinc pah parlakligi


class VoxelBuilder:
    def __init__(self, name):
        self.name = name
        self.verts = []
        self.faces = []
        self.colors = []
        self.mats = []
        self.smooth = []
        self.xf = Matrix.Identity(4)

    def _xform(self, p):
        return self.xf @ V(p)

    def _norm_xform(self, n):
        return (self.xf.to_3x3() @ V(n)).normalized()

    def poly(self, pts, col, mat='el_eldiven', outward=None, normal=None, smooth=False):
        pts_w = [self._xform(p) for p in pts]
        if len(pts_w) < 3:
            return
        n = (pts_w[1] - pts_w[0]).cross(pts_w[2] - pts_w[0])
        if n.length < 1e-9:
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

    def beveled_block(self, cx, cy, z0, sx, sy, sz, bevel=0.008, col=None, top_col=None,
                      bot_bevel=True, cap_bot=True, mat='el_eldiven'):
        """Crisp architectural voxel block with 45-deg chamfered top & bottom rims."""
        if col is None:
            col = IVORY_BASE
        if top_col is None:
            top_col = IVORY_HI

        b = min(bevel, sx * 0.28, sy * 0.28, sz * (0.28 if bot_bevel else 0.40))
        hx, hy = sx * 0.5, sy * 0.5
        ix, iy = hx - b, hy - b
        z1 = z0 + sz
        mid = (cx, cy, z0 + sz * 0.5)

        def ring(rx, ry, z):
            return [
                (cx - rx, cy - ry, z),
                (cx + rx, cy - ry, z),
                (cx + rx, cy + ry, z),
                (cx - rx, cy + ry, z),
            ]

        if bot_bevel and b > 1e-5:
            r0 = ring(ix, iy, z0)
            r1 = ring(hx, hy, z0 + b)
            r2 = ring(hx, hy, z1 - b)
            r3 = ring(ix, iy, z1)
            for i in range(4):
                j = (i + 1) % 4
                self.poly([r0[i], r0[j], r1[j], r1[i]], col, mat, outward=mid)
                self.poly([r1[i], r1[j], r2[j], r2[i]], col, mat, outward=mid)
                self.poly([r2[i], r2[j], r3[j], r3[i]], top_col, mat, outward=mid)
            self.poly(r3, top_col, mat, normal=(0, 0, 1))
            if cap_bot:
                self.poly(r0[::-1], col, mat, normal=(0, 0, -1))
        elif b > 1e-5:
            r0 = ring(hx, hy, z0)
            r1 = ring(hx, hy, z1 - b)
            r2 = ring(ix, iy, z1)
            for i in range(4):
                j = (i + 1) % 4
                self.poly([r0[i], r0[j], r1[j], r1[i]], col, mat, outward=mid)
                self.poly([r1[i], r1[j], r2[j], r2[i]], top_col, mat, outward=mid)
            self.poly(r2, top_col, mat, normal=(0, 0, 1))
            if cap_bot:
                self.poly(r0[::-1], col, mat, normal=(0, 0, -1))
        else:
            r0 = ring(hx, hy, z0)
            r1 = ring(hx, hy, z1)
            for i in range(4):
                j = (i + 1) % 4
                self.poly([r0[i], r0[j], r1[j], r1[i]], col, mat, outward=mid)
            self.poly(r1, top_col, mat, normal=(0, 0, 1))
            if cap_bot:
                self.poly(r0[::-1], col, mat, normal=(0, 0, -1))

    def chamfered_loft_x(self, sections, col=None, hi_col=None, mat='el_eldiven',
                         cap_start=True, cap_end=True):
        """Loft an 8-sided chamfered rectangular cross-section along X.
        sections: list of (x, cy, cz, sy, sz, chamfer) tuples.
        Produces crisp beveled low-poly/voxel facets with watertight end caps."""
        if col is None:
            col = IVORY_BASE
        if hi_col is None:
            hi_col = col

        rings = []
        centers = []
        for (x, cy, cz, sy, sz, ch) in sections:
            hy, hz = sy * 0.5, sz * 0.5
            c = min(ch, hy * 0.45, hz * 0.45)
            # 8 points CCW in YZ plane (viewed from +X)
            ring = [
                (x, cy - hy + c, cz - hz),
                (x, cy + hy - c, cz - hz),
                (x, cy + hy,     cz - hz + c),
                (x, cy + hy,     cz + hz - c),
                (x, cy + hy - c, cz + hz),
                (x, cy - hy + c, cz + hz),
                (x, cy - hy,     cz + hz - c),
                (x, cy - hy,     cz - hz + c),
            ]
            rings.append(ring)
            centers.append(V((x, cy, cz)))

        for s in range(len(rings) - 1):
            r0, r1 = rings[s], rings[s + 1]
            mid = (centers[s] + centers[s + 1]) * 0.5
            for i in range(8):
                j = (i + 1) % 8
                # Highlight top & palm chamfer facets slightly
                c_face = hi_col if i in (2, 3, 4, 5) else col
                self.poly([r0[i], r0[j], r1[j], r1[i]], c_face, mat, outward=mid)

        if cap_start:
            self.poly(rings[0][::-1], col, mat, normal=(-1, 0, 0))
        if cap_end:
            self.poly(rings[-1], hi_col, mat, normal=(1, 0, 0))

    def oriented_finger_segment(self, p0, p1, thick0, thick1, width0, width1,
                                chamfer=0.008, tip_bevel=0.0, col=None, hi_col=None,
                                mat='el_eldiven', cap_start=True, cap_end=True):
        """Build an oriented 8-sided chamfered finger/thumb phalanx from p0 to p1.
        thick = Y-like (palm-to-back thickness), width = Z-like (finger breadth)."""
        if col is None:
            col = IVORY_BASE
        if hi_col is None:
            hi_col = IVORY_HI

        a, b = V(p0), V(p1)
        d = b - a
        length = d.length
        if length < 1e-5:
            return
        x_ax = d / length
        # Keep palm-normal axis close to +Y
        y_ref = V((0.0, 1.0, 0.0))
        z_ax = x_ax.cross(y_ref)
        if z_ax.length < 1e-5:
            z_ax = V((0.0, 0.0, 1.0))
        else:
            z_ax.normalize()
        y_ax = z_ax.cross(x_ax).normalized()

        # Build local frame matrix where local +X is along the finger
        rot = Matrix((
            (x_ax.x, y_ax.x, z_ax.x, a.x),
            (x_ax.y, y_ax.y, z_ax.y, a.y),
            (x_ax.z, y_ax.z, z_ax.z, a.z),
            (0.0,    0.0,    0.0,    1.0),
        ))
        old_xf = self.xf
        self.xf = old_xf @ rot

        if tip_bevel > 1e-4 and length > tip_bevel * 1.5:
            l_mid = length - tip_bevel
            t_frac = l_mid / length
            tm = thick0 + (thick1 - thick0) * t_frac
            wm = width0 + (width1 - width0) * t_frac
            sections = [
                (0.0,    0.0, 0.0, thick0, width0, chamfer),
                (l_mid,  0.0, 0.0, tm,     wm,     chamfer * 0.9),
                (length, 0.0, 0.0, thick1 * 0.56, width1 * 0.56, chamfer * 0.5),
            ]
        else:
            sections = [
                (0.0,    0.0, 0.0, thick0, width0, chamfer),
                (length, 0.0, 0.0, thick1, width1, chamfer * 0.9),
            ]

        self.chamfered_loft_x(sections, col=col, hi_col=hi_col, mat=mat,
                              cap_start=cap_start, cap_end=cap_end)
        self.xf = old_xf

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
                uv_arr[li * 2] = co.dot(t) * 1.5
                uv_arr[li * 2 + 1] = co.dot(b) * 1.5
        uvl.data.foreach_set('uv', uv_arr)

        assert len(me.polygons) == len(self.faces), f'{self.name}: face count mismatch'
        flat_cols = np.array([c for fc in self.colors for c in fc], dtype=np.float32)
        assert len(me.loops) == len(flat_cols), f'{self.name}: loop/color mismatch'

        obj = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(obj)
        return obj, flat_cols


# ---------------------------------------------------------------------------
# zar_el: Expressive open slapping hand (REPLACED / arcade voxel-faceted style)
# ---------------------------------------------------------------------------

def build_zar_el():
    mb = VoxelBuilder('zar_el')

    # 1) WRIST CUFF (X = 0.00 .. 0.095) — Dark rain-slate (#223036)
    # Pivot sits cleanly at (0, 0, 0) at the wrist base.
    mb.chamfered_loft_x([
        (0.000, 0.0, 0.0, 0.104, 0.128, 0.018),
        (0.010, 0.0, 0.0, 0.114, 0.140, 0.020),
        (0.084, 0.0, 0.0, 0.132, 0.162, 0.022),
        (0.094, 0.0, 0.0, 0.122, 0.150, 0.020),
    ], col=SLATE_DARK, hi_col=SLATE_LIGHT, mat='el_manset', cap_start=True, cap_end=True)

    # 2) AGED-BRASS CUFF RIM BAND (X = 0.082 .. 0.104) — (#cfa058)
    mb.chamfered_loft_x([
        (0.082, 0.0, 0.0, 0.138, 0.168, 0.022),
        (0.086, 0.0, 0.0, 0.146, 0.176, 0.022),
        (0.100, 0.0, 0.0, 0.146, 0.176, 0.022),
        (0.104, 0.0, 0.0, 0.136, 0.166, 0.020),
    ], col=BRASS_BASE, hi_col=BRASS_HI, mat='el_pirinc', cap_start=True, cap_end=True)

    # Tiny brass cuff button studs on palm & back-of-wrist sides for REPLACED silhouette charm
    for sy_sign in (-1.0, 1.0):
        mb.beveled_block(0.050, sy_sign * 0.064, -0.014, 0.024, 0.014, 0.028,
                         bevel=0.004, col=BRASS_BASE, top_col=BRASS_HI, mat='el_pirinc')

    # 3) CHUNKY CARTOON WRIST / FOREARM CONNECTOR (X = 0.090 .. 0.225) — Warm ivory (#f0e4cc)
    mb.chamfered_loft_x([
        (0.090, 0.0, 0.0,   0.088, 0.114, 0.018),
        (0.155, 0.0, 0.0,   0.090, 0.128, 0.018),
        (0.205, 0.0, 0.002, 0.096, 0.166, 0.020),
        (0.228, 0.0, 0.004, 0.100, 0.204, 0.020),
    ], col=IVORY_WRIST, hi_col=IVORY_BASE, mat='el_eldiven', cap_start=True, cap_end=True)

    # 4) EXPRESSIVE OPEN SLAPPING PALM (X = 0.220 .. 0.404, Z = -0.14 .. +0.14, Y = -0.05 .. +0.05)
    mb.chamfered_loft_x([
        (0.220, 0.0,    0.004, 0.096, 0.204, 0.020),
        (0.270, 0.0,    0.006, 0.102, 0.264, 0.020),
        (0.355, 0.0,    0.002, 0.098, 0.278, 0.018),
        (0.392, 0.0,   -0.002, 0.090, 0.274, 0.016),
        (0.404, 0.0,   -0.002, 0.072, 0.256, 0.014),
    ], col=IVORY_BASE, hi_col=IVORY_HI, mat='el_eldiven', cap_start=True, cap_end=True)

    # 4a) PALM-SIDE (+Y in Blender -> -Z in glTF) SCULPTED SLAP PADS
    # Thenar (thumb-base) cushion pad
    mb.beveled_block(0.285, 0.046, 0.022, 0.102, 0.026, 0.096,
                     bevel=0.009, col=IVORY_SHADE, top_col=IVORY_BASE, mat='el_eldiven')
    # Hypothenar (outer heel) cushion pad
    mb.beveled_block(0.298, 0.044, -0.122, 0.118, 0.022, 0.078,
                     bevel=0.008, col=IVORY_SHADE, top_col=IVORY_BASE, mat='el_eldiven')
    # Upper knuckle-line palm cushion bar (leaves crisp central palm hollow for AO!)
    mb.beveled_block(0.368, 0.044, -0.122, 0.048, 0.020, 0.244,
                     bevel=0.007, col=IVORY_BASE, top_col=IVORY_HI, mat='el_eldiven')

    # 4b) BACK-OF-HAND (-Y in Blender -> +Z in glTF) GLOVE STITCHING RIBS & KNUCKLES
    for z_rib, x_len in ((-0.056, 0.115), (0.000, 0.125), (0.056, 0.115)):
        mb.beveled_block(0.302, -0.050, z_rib - 0.009, x_len, 0.014, 0.018,
                         bevel=0.004, col=IVORY_SHADE, top_col=IVORY_BASE, mat='el_eldiven')

    # 5) 4 DISTINCT SLIGHTLY SPLAYED FINGERS (X = 0.385 .. 0.580)
    # Each finger has: back knuckle bump + proximal phalanx + subtle knuckle collar + distal tip
    # Format: (name, base_x, base_z, splay_deg, total_len, width_base, thick_base)
    finger_specs = [
        ('index',  0.394,  0.104,  11.0, 0.176, 0.049, 0.052),
        ('middle', 0.400,  0.035,   2.5, 0.182, 0.051, 0.054),
        ('ring',   0.394, -0.034,  -5.5, 0.168, 0.049, 0.052),
        ('pinky',  0.380, -0.100, -15.0, 0.136, 0.045, 0.048),
    ]

    for fname, bx, bz, splay_deg, total_len, w0, t0 in finger_specs:
        ang = math.radians(splay_deg)
        dir_xz = V((math.cos(ang), 0.0, math.sin(ang)))
        # Subtle playful open-slap hyperextension (-Y slight lean at fingertips)
        dir_prox = (dir_xz + V((0.0, -0.03, 0.0))).normalized()
        dir_dist = (dir_xz + V((0.0, -0.09, 0.0))).normalized()

        len1 = total_len * 0.54
        len2 = total_len * 0.48  # tiny overlap at knuckle joint

        p0 = V((bx, 0.0, bz))
        p1 = p0 + dir_prox * len1
        p2 = p1 - dir_prox * 0.008 + dir_dist * len2

        # Knuckle bump on back of hand (-Y)
        mb.beveled_block(bx - 0.006, -0.047, bz - w0 * 0.42, 0.032, 0.016, w0 * 0.84,
                         bevel=0.005, col=IVORY_BASE, top_col=IVORY_HI, mat='el_eldiven')

        # Proximal phalanx
        mb.oriented_finger_segment(
            p0 - dir_prox * 0.010, p1,
            thick0=t0, thick1=t0 * 0.88,
            width0=w0, width1=w0 * 0.88,
            chamfer=0.009, tip_bevel=0.0,
            col=IVORY_BASE, hi_col=IVORY_HI, mat='el_eldiven'
        )

        # Crisp stepped knuckle collar
        mb.oriented_finger_segment(
            p1 - dir_prox * 0.010, p1 + dir_prox * 0.012,
            thick0=t0 * 0.94, thick1=t0 * 0.94,
            width0=w0 * 0.94, width1=w0 * 0.94,
            chamfer=0.008, tip_bevel=0.0,
            col=IVORY_SHADE, hi_col=IVORY_BASE, mat='el_eldiven'
        )

        # Distal phalanx + faceted rounded fingertip
        mb.oriented_finger_segment(
            p1 - dir_prox * 0.006, p2,
            thick0=t0 * 0.86, thick1=t0 * 0.72,
            width0=w0 * 0.86, width1=w0 * 0.74,
            chamfer=0.008, tip_bevel=0.016,
            col=IVORY_BASE, hi_col=IVORY_HI, mat='el_eldiven'
        )

    # 6) DISTINCT CHUNKY THUMB STICKING UPWARD (+Z) AT X = 0.26..0.40, Z = +0.12..+0.24
    # Thumb base saddle wedge bridging upper palm edge to thumb
    t_p0 = V((0.268, 0.008, 0.106))
    t_p1 = V((0.334, 0.018, 0.184))
    t_p2 = V((0.394, 0.012, 0.238))

    # Proximal thumb phalanx
    mb.oriented_finger_segment(
        t_p0, t_p1,
        thick0=0.062, thick1=0.054,
        width0=0.066, width1=0.056,
        chamfer=0.011, tip_bevel=0.0,
        col=IVORY_BASE, hi_col=IVORY_HI, mat='el_eldiven'
    )

    # Thumb knuckle collar
    t_dir = (t_p1 - t_p0).normalized()
    mb.oriented_finger_segment(
        t_p1 - t_dir * 0.010, t_p1 + t_dir * 0.012,
        thick0=0.058, thick1=0.058,
        width0=0.060, width1=0.060,
        chamfer=0.009, tip_bevel=0.0,
        col=IVORY_SHADE, hi_col=IVORY_BASE, mat='el_eldiven'
    )

    # Distal thumb tip (angled upward & forward for bold open-hand silhouette)
    mb.oriented_finger_segment(
        t_p1 - t_dir * 0.006, t_p2,
        thick0=0.052, thick1=0.044,
        width0=0.054, width1=0.046,
        chamfer=0.009, tip_bevel=0.018,
        col=IVORY_BASE, hi_col=IVORY_HI, mat='el_eldiven'
    )

    return mb


# ---------------------------------------------------------------------------
# Materials, Cycles GPU OPTIX AO baking & GLB export
# ---------------------------------------------------------------------------

def setup_materials():
    mats = {}
    specs = {
        'el_eldiven': (0.58, 0.02),   # Warm ivory satin-matte glove
        'el_manset':  (0.74, 0.05),   # Dark rain-slate cuff fabric
        'el_pirinc':  (0.32, 0.75),   # Aged-brass cuff rim band
    }
    for name, (rough, metal) in specs.items():
        mt = bpy.data.materials.new(name)
        mt.use_nodes = True
        bsdf = mt.node_tree.nodes.get('Principled BSDF')
        if bsdf is not None:
            bsdf.inputs['Base Color'].default_value = (1.0, 1.0, 1.0, 1.0)
            bsdf.inputs['Roughness'].default_value = rough
            if 'Metallic' in bsdf.inputs:
                bsdf.inputs['Metallic'].default_value = metal
        mats[name] = mt
    return mats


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

    S.cycles.samples = 32
    S.world = bpy.data.worlds.new('w')
    if hasattr(S.world, 'light_settings') and hasattr(S.world.light_settings, 'distance'):
        S.world.light_settings.distance = 0.28
    if hasattr(S.cycles, 'fast_gi_distance'):
        S.cycles.fast_gi_distance = 0.28
    print(f'[CYCLES] engine=CYCLES device={device_used} samples={S.cycles.samples}')
    return S


def bake_ao_and_color(obj, base_cols, ao_dist=0.28):
    S = bpy.context.scene
    if hasattr(S.world, 'light_settings') and hasattr(S.world.light_settings, 'distance'):
        S.world.light_settings.distance = ao_dist
    if hasattr(S.cycles, 'fast_gi_distance'):
        S.cycles.fast_gi_distance = ao_dist

    me = obj.data
    ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
    me.color_attributes.active_color = ca
    me.color_attributes.render_color_index = 0

    obj.hide_render = False
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')

    n_loops = len(base_cols)
    ao_raw = np.empty(n_loops * 4, dtype=np.float32)
    ca.data.foreach_get('color', ao_raw)
    ao = ao_raw.reshape(-1, 4)[:, :1]

    # Crisp crevices between fingers, thumb saddle & brass cuff while keeping glove bright
    mod = np.clip(0.36 + 0.68 * ao, 0.0, 1.0)
    final_rgb = np.clip(base_cols * mod, 0.0, 1.0)
    final_rgba = np.c_[final_rgb, np.ones(n_loops, dtype=np.float32)].astype(np.float32)
    ca.data.foreach_set('color', final_rgba.ravel())

    xs = [v.co.x for v in me.vertices]
    ys = [v.co.y for v in me.vertices]
    zs = [v.co.z for v in me.vertices]
    bx, by, bz = (min(xs), max(xs)), (min(ys), max(ys)), (min(zs), max(zs))
    tri_count = sum(len(p.vertices) - 2 for p in me.polygons)
    print(f'[MODEL] {obj.name:14s} | tris={tri_count:4d} | polys={len(me.polygons):4d} | verts={len(me.vertices):4d} | '
          f'AO={float(ao.mean()):.2f} (min={float(ao.min()):.2f}, max={float(ao.max()):.2f})')
    print(f'[BBOX Blender Z-up] X=[{bx[0]:+.3f}, {bx[1]:+.3f}]  Y=[{by[0]:+.3f}, {by[1]:+.3f}]  Z=[{bz[0]:+.3f}, {bz[1]:+.3f}]')
    # glTF Y-up conversion: (x_gltf, y_gltf, z_gltf) = (x_bl, z_bl, -y_bl)
    print(f'[BBOX glTF Y-up]    X=[{bx[0]:+.3f}, {bx[1]:+.3f}]  Y=[{bz[0]:+.3f}, {bz[1]:+.3f}]  Z=[{-by[1]:+.3f}, {-by[0]:+.3f}]')
    return tri_count


def main():
    setup_cycles()
    mat_pool = setup_materials()

    mb = build_zar_el()
    obj, cols = mb.build(mat_pool)

    bake_ao_and_color(obj, cols, ao_dist=0.28)

    bpy.ops.object.select_all(action='DESELECT')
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
