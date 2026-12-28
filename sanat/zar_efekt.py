# Rize Turu zar & tahta VFX heykelcikleri (REPLACED piksel-mimari voksel tarzi):
#   1. ef_piksel_halka   (Z=0 zemin, R ~0.55m, H ~0.18m) - 3D basamakli voksel sok krateri
#   2. ef_kristal_patlama (orijin merkezli, R ~0.42m)     - 3D asimetrik voksel patlama yildizi
#   3. ef_pirinc_muhur   (Z=0 zemin, R ~1.82m, H ~0.14m) - mimari piksel-pusula muhru
#   4. ef_kanat_iz       (orijin merkezli, Y ~0.32m, X ~0.07m) - basamakli piksel ruzgar izi
#
# Kullanim:
#   blender --background --python sanat/zar_efekt.py
# Cikti:
#   public/models/zar_efekt.glb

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
    return os.path.join(base, 'public', 'models', 'zar_efekt.glb')


OUT_PATH = get_output_path()
bpy.ops.wm.read_factory_settings(use_empty=True)

RNG = np.random.default_rng(2026)

# Temiz notr acik fildisi / soguk beyaz temel albedo (SARI YOK!)
# Three.js material.color ile canli ve temiz renklendirme icin optimize edilmistir.
BASE_COL = np.array([0.95, 0.95, 0.96], dtype=np.float64)
HI_COL = np.array([0.985, 0.985, 0.995], dtype=np.float64)
MID_COL = np.array([0.925, 0.930, 0.945], dtype=np.float64)


def neutral_vary(col, amt=0.025):
    """Subtle cool-neutral luminance micro-variation (strictly zero yellow shift)."""
    f = float(RNG.uniform(1.0 - amt, 1.0 + amt))
    return np.clip(col * f, 0.0, 1.0)


class VoxelBuilder:
    def __init__(self, name):
        self.name = name
        self.verts = []
        self.faces = []
        self.colors = []   # per face: list of RGB arrays, one per corner
        self.mats = []
        self.smooth = []
        self.xf = Matrix.Identity(4)

    def _xform(self, p):
        return self.xf @ V(p)

    def _norm_xform(self, n):
        return (self.xf.to_3x3() @ V(n)).normalized()

    def poly(self, pts, col, mat='efekt', outward=None, normal=None, smooth=False):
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
                      bot_bevel=False, cap_bot=True, mat='efekt'):
        """Crisp architectural voxel block with 45-deg chamfered top (and optional bottom) rim.
        Resting on z0..z0+sz in local space."""
        if col is None:
            col = BASE_COL
        if top_col is None:
            top_col = HI_COL

        b = min(bevel, sx * 0.30, sy * 0.30, sz * (0.30 if bot_bevel else 0.42))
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

    def tapered_voxel_segment(self, p0, p1, w0, w1, h0=None, h1=None, col=None, top_col=None,
                              cap_start=True, cap_end=True, mat='efekt'):
        """Oriented rectangular tapered voxel prism from p0 to p1."""
        if col is None:
            col = BASE_COL
        if top_col is None:
            top_col = HI_COL
        if h0 is None:
            h0 = w0
        if h1 is None:
            h1 = w1

        a, b = V(p0), V(p1)
        d = b - a
        length = d.length
        if length < 1e-5:
            return
        z_ax = d / length
        up_ref = V((0.0, 0.0, 1.0)) if abs(z_ax.z) < 0.90 else V((1.0, 0.0, 0.0))
        x_ax = up_ref.cross(z_ax).normalized()
        y_ax = z_ax.cross(x_ax).normalized()

        hw0, hh0 = w0 * 0.5, h0 * 0.5
        hw1, hh1 = w1 * 0.5, h1 * 0.5
        r0 = [
            a - x_ax * hw0 - y_ax * hh0,
            a + x_ax * hw0 - y_ax * hh0,
            a + x_ax * hw0 + y_ax * hh0,
            a - x_ax * hw0 + y_ax * hh0,
        ]
        r1 = [
            b - x_ax * hw1 - y_ax * hh1,
            b + x_ax * hw1 - y_ax * hh1,
            b + x_ax * hw1 + y_ax * hh1,
            b - x_ax * hw1 + y_ax * hh1,
        ]
        mid = (a + b) * 0.5
        for i in range(4):
            j = (i + 1) % 4
            c_side = top_col if i in (1, 2) else col
            self.poly([r0[i], r0[j], r1[j], r1[i]], c_side, mat, outward=mid)
        if cap_start:
            self.poly(r0[::-1], col, mat, outward=mid)
        if cap_end and (w1 > 1e-4 or h1 > 1e-4):
            self.poly(r1, top_col, mat, outward=mid)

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
# 1) ef_piksel_halka (R ~0.55m, H ~0.18m, Z = 0)
#    3D stepped voxel/pixel-mosaic shock crater
# ---------------------------------------------------------------------------

def build_ef_piksel_halka():
    mb = VoxelBuilder('ef_piksel_halka')

    # Helper to place a radially oriented, outward-tilted voxel block cleanly grounded at Z >= 0
    def place_radial_block(angle, radius, w_tan, d_rad, h, tilt_deg=0.0, yaw_deg=0.0,
                           z_base=0.0, bevel=0.007, col=BASE_COL, top_col=HI_COL, cap_bot=False):
        tilt = math.radians(tilt_deg)
        # Lift slightly when tilted outward so no bottom corner pokes below Z=0
        z_lift = max(0.0, math.sin(abs(tilt)) * (d_rad * 0.5))
        cx = radius * math.cos(angle)
        cy = radius * math.sin(angle)
        old_xf = mb.xf
        # Local +Y points radially outward (cos(angle), sin(angle)), +X is tangent
        rot_z = Matrix.Rotation(angle - math.pi * 0.5 + math.radians(yaw_deg), 4, 'Z')
        # Tilt around local +X so +Z leans outward toward +Y (negative rotation around X tilts +Z toward +Y)
        rot_tilt = Matrix.Rotation(-tilt, 4, 'X')
        mb.xf = old_xf @ Matrix.Translation((cx, cy, z_base + z_lift)) @ rot_z @ rot_tilt
        mb.beveled_block(0.0, 0.0, 0.0, w_tan, d_rad, h, bevel=bevel,
                         col=col, top_col=top_col, cap_bot=cap_bot)
        mb.xf = old_xf

    # A) 8 cardinal & intercardinal notched pixel brackets (strong architectural rhythm)
    for k in range(8):
        ang = k * (math.pi * 0.25)
        is_card = (k % 2 == 0)
        r_mid = 0.415 if is_card else 0.405
        # Wide lower stepped plinth
        place_radial_block(ang, r_mid, w_tan=0.105 if is_card else 0.088,
                           d_rad=0.088, h=0.048, tilt_deg=6.0,
                           bevel=0.008, col=MID_COL, top_col=BASE_COL)
        # Tall stepped inner-notched pixel crown tooth
        crown_h = (0.168 if is_card else 0.142) + float(RNG.uniform(-0.008, 0.008))
        place_radial_block(ang, r_mid - 0.012, w_tan=0.056 if is_card else 0.048,
                           d_rad=0.056, h=crown_h, tilt_deg=11.0 if is_card else 14.0,
                           bevel=0.008, col=neutral_vary(BASE_COL), top_col=HI_COL)

    # B) 24 staggered mid-tier raised stepped pixel teeth (between the 8 brackets)
    n_mid = 24
    for i in range(n_mid):
        if i % 3 == 0:
            # Offset slightly so it flanks the 8 cardinal brackets as a notched side step
            ang = (i / n_mid) * 2.0 * math.pi + math.radians(5.8 if (i // 3) % 2 == 0 else -5.8)
            r = 0.385 + float(RNG.uniform(-0.015, 0.020))
            h = float(RNG.uniform(0.075, 0.118))
        else:
            ang = (i / n_mid) * 2.0 * math.pi + float(RNG.uniform(-0.045, 0.045))
            r = 0.375 + float(RNG.uniform(-0.025, 0.045))
            h = float(RNG.uniform(0.058, 0.145))

        w = float(RNG.uniform(0.050, 0.082))
        d = float(RNG.uniform(0.050, 0.078))
        tilt = float(RNG.uniform(9.0, 22.0))
        yaw = float(RNG.uniform(-8.0, 8.0))
        c = neutral_vary(BASE_COL, 0.028)
        place_radial_block(ang, r, w_tan=w, d_rad=d, h=h, tilt_deg=tilt, yaw_deg=yaw,
                           bevel=0.007, col=c, top_col=HI_COL)

        # Add a crisp stepped upper pixel cap on taller teeth for multi-tier voxel look
        if i % 4 == 1:
            cap_h = float(RNG.uniform(0.032, 0.046))
            place_radial_block(ang + float(RNG.uniform(-0.02, 0.02)), r + 0.014,
                               w_tan=w * 0.62, d_rad=d * 0.60, h=h + cap_h,
                               tilt_deg=tilt + 3.0, yaw_deg=yaw,
                               bevel=0.006, col=HI_COL, top_col=HI_COL)

    # C) 20 outer broken pixel shards blasted outward to R ~0.55m
    n_out = 20
    for i in range(n_out):
        ang = (i + 0.42) / n_out * 2.0 * math.pi + float(RNG.uniform(-0.07, 0.07))
        r = float(RNG.uniform(0.455, 0.515))
        w = float(RNG.uniform(0.040, 0.072))
        d = float(RNG.uniform(0.036, 0.062))
        h = float(RNG.uniform(0.024, 0.062))
        tilt = float(RNG.uniform(12.0, 28.0))
        yaw = float(RNG.uniform(-16.0, 16.0))
        place_radial_block(ang, r, w_tan=w, d_rad=d, h=h, tilt_deg=tilt, yaw_deg=yaw,
                           bevel=0.006, col=neutral_vary(MID_COL, 0.03), top_col=BASE_COL)

    # D) 8 low inner crater rim pixel pips (depth & fractured interior edge)
    for k in range(8):
        ang = k * (math.pi * 0.25) + math.pi * 0.125 + float(RNG.uniform(-0.06, 0.06))
        r = float(RNG.uniform(0.285, 0.325))
        w = float(RNG.uniform(0.042, 0.065))
        d = float(RNG.uniform(0.035, 0.052))
        h = float(RNG.uniform(0.020, 0.042))
        place_radial_block(ang, r, w_tan=w, d_rad=d, h=h, tilt_deg=float(RNG.uniform(-8.0, 6.0)),
                           bevel=0.005, col=MID_COL, top_col=BASE_COL)

    return mb


# ---------------------------------------------------------------------------
# 2) ef_kristal_patlama (R ~0.42m, 3D spherical/starburst centered at origin)
#    Experimental 3D stepped-voxel burst sculpture for clashes & ricochets
# ---------------------------------------------------------------------------

def build_ef_kristal_patlama():
    mb = VoxelBuilder('ef_kristal_patlama')

    # A) Dense architectural 3-axis stepped voxel core at origin
    core_w = 0.078
    core_l = 0.165
    mb.beveled_block(0.0, 0.0, -core_l * 0.5, core_w, core_w, core_l,
                     bevel=0.011, col=MID_COL, top_col=BASE_COL, bot_bevel=True)
    for axis in ('X', 'Y'):
        old_xf = mb.xf
        mb.xf = old_xf @ Matrix.Rotation(math.pi * 0.5, 4, axis)
        mb.beveled_block(0.0, 0.0, -core_l * 0.5, core_w, core_w, core_l,
                         bevel=0.011, col=MID_COL, top_col=BASE_COL, bot_bevel=True)
        mb.xf = old_xf

    # B) 14 asymmetric stepped-pixel lightning spikes radiating in 3D (Fibonacci sphere + jitter)
    n_spikes = 14
    golden = math.pi * (3.0 - math.sqrt(5.0))
    spike_dirs = []
    for i in range(n_spikes):
        y = 1.0 - (i / float(n_spikes - 1)) * 2.0
        r_xy = math.sqrt(max(0.0, 1.0 - y * y))
        th = golden * i + float(RNG.uniform(-0.18, 0.18))
        d = V((math.cos(th) * r_xy, math.sin(th) * r_xy, y + float(RNG.uniform(-0.12, 0.12)))).normalized()
        spike_dirs.append(d)

        is_primary = (i % 2 == 0)
        total_len = float(RNG.uniform(0.35, 0.42) if is_primary else RNG.uniform(0.23, 0.32))

        # Local orthogonal frame for lightning-step zig offsets
        ref = V((0, 0, 1)) if abs(d.z) < 0.88 else V((1, 0, 0))
        u_ax = ref.cross(d).normalized()
        v_ax = d.cross(u_ax).normalized()

        # 3 cascading stepped voxel segments tapering to a sharp pixel blade tip
        p0 = d * 0.055
        zig1 = (u_ax * float(RNG.uniform(-0.022, 0.022)) + v_ax * float(RNG.uniform(-0.022, 0.022)))
        p1 = d * (total_len * 0.44) + zig1
        zig2 = -zig1 * 0.65 + (u_ax * float(RNG.uniform(-0.014, 0.014)))
        p2 = d * (total_len * 0.76) + zig2
        p3 = d * total_len

        w_base = 0.060 if is_primary else 0.048
        h_base = 0.042 if is_primary else 0.034

        c0 = neutral_vary(MID_COL, 0.02)
        c1 = neutral_vary(BASE_COL, 0.025)
        c2 = HI_COL

        # Segment 1 (stout root tooth)
        mb.tapered_voxel_segment(p0, p1, w_base, w_base * 0.78, h_base, h_base * 0.76,
                                 col=c0, top_col=c1, cap_start=True, cap_end=True)
        # Segment 2 (stepped-in mid lightning blade, slight step overlap for crisp crease)
        mb.tapered_voxel_segment(p1 - d * 0.012, p2, w_base * 0.64, w_base * 0.42,
                                 h_base * 0.62, h_base * 0.40,
                                 col=c1, top_col=c2, cap_start=True, cap_end=True)
        # Segment 3 (sharp stepped pixel tip)
        mb.tapered_voxel_segment(p2 - d * 0.010, p3, w_base * 0.34, 0.008,
                                 h_base * 0.32, 0.008,
                                 col=c2, top_col=c2, cap_start=True, cap_end=True)

    # C) 16 detached floating miniature voxel cubes & chips at varied radii
    n_chips = 16
    for i in range(n_chips):
        y = 1.0 - ((i + 0.5) / float(n_chips)) * 2.0
        r_xy = math.sqrt(max(0.0, 1.0 - y * y))
        th = golden * (i + 7.3) + 0.85
        d = V((math.cos(th) * r_xy, math.sin(th) * r_xy, y)).normalized()
        rad = float(RNG.uniform(0.22, 0.40))
        pos = d * rad

        kind = i % 3
        if kind == 0:
            # Miniature beveled cube
            s = float(RNG.uniform(0.028, 0.042))
            sx, sy, sz = s, s, s
        elif kind == 1:
            # Flat architectural pixel chip
            sx = float(RNG.uniform(0.036, 0.054))
            sy = float(RNG.uniform(0.024, 0.036))
            sz = float(RNG.uniform(0.016, 0.024))
        else:
            # Elongated voxel bar shard
            sx = float(RNG.uniform(0.020, 0.028))
            sy = float(RNG.uniform(0.044, 0.062))
            sz = float(RNG.uniform(0.020, 0.028))

        rot = Euler((
            float(RNG.uniform(0.0, math.tau)),
            float(RNG.uniform(0.0, math.tau)),
            float(RNG.uniform(0.0, math.tau)),
        ), 'XYZ').to_matrix().to_4x4()

        old_xf = mb.xf
        mb.xf = old_xf @ Matrix.Translation(pos) @ rot
        mb.beveled_block(0.0, 0.0, -sz * 0.5, sx, sy, sz,
                         bevel=min(sx, sy, sz) * 0.22,
                         col=neutral_vary(BASE_COL, 0.03), top_col=HI_COL,
                         bot_bevel=True, cap_bot=True)
        mb.xf = old_xf

    return mb


# ---------------------------------------------------------------------------
# 3) ef_pirinc_muhur (R ~1.82m, H ~0.14m, Z = 0)
#    Concentric architectural pixel-compass seal
# ---------------------------------------------------------------------------

def build_ef_pirinc_muhur():
    mb = VoxelBuilder('ef_pirinc_muhur')

    def place_on_ring(angle, radius, w_tan, d_rad, h, z0=0.0, bevel=0.010,
                      col=BASE_COL, top_col=HI_COL):
        cx = radius * math.cos(angle)
        cy = radius * math.sin(angle)
        old_xf = mb.xf
        rot_z = Matrix.Rotation(angle - math.pi * 0.5, 4, 'Z')
        mb.xf = old_xf @ Matrix.Translation((cx, cy, z0)) @ rot_z
        mb.beveled_block(0.0, 0.0, 0.0, w_tan, d_rad, h, bevel=bevel,
                         col=col, top_col=top_col, cap_bot=False)
        mb.xf = old_xf

    # A) 24 stepped voxel chevron teeth around outer perimeter (R = 1.70 .. 1.82m)
    n_teeth = 24
    for i in range(n_teeth):
        ang = (i / n_teeth) * 2.0 * math.pi
        # Skip exact 4 cardinal slots (i = 0, 6, 12, 18) where ornate cardinal brackets sit
        if i % 6 == 0:
            continue
        # Outer stepped chevron base
        place_on_ring(ang, 1.765, w_tan=0.145, d_rad=0.105, h=0.052,
                      bevel=0.010, col=MID_COL, top_col=BASE_COL)
        # Raised inner-stepped pixel tooth (forms a crisp 2-tier chevron)
        tooth_h = 0.092 if (i % 3 == 0) else 0.076
        place_on_ring(ang, 1.745, w_tan=0.076, d_rad=0.088, h=tooth_h,
                      bevel=0.009, col=neutral_vary(BASE_COL, 0.018), top_col=HI_COL)

    # B) 4 ornate cardinal stepped pixel corner-brackets (0, 90, 180, 270 deg)
    for k in range(4):
        ang = k * (math.pi * 0.5)
        old_xf = mb.xf
        rot_z = Matrix.Rotation(ang - math.pi * 0.5, 4, 'Z')
        mb.xf = old_xf @ rot_z

        # Broad outer architectural base pad (reaches R = 1.82m)
        mb.beveled_block(0.0, 1.725, 0.0, 0.34, 0.19, 0.054,
                         bevel=0.012, col=MID_COL, top_col=BASE_COL, cap_bot=False)
        # Tall central notched crest tower (peaks at Z = 0.14m)
        mb.beveled_block(0.0, 1.735, 0.054, 0.125, 0.125, 0.086,
                         bevel=0.012, col=BASE_COL, top_col=HI_COL, cap_bot=False)
        # Flanking twin stepped corner-bracket wings
        for sx in (-1.0, 1.0):
            mb.beveled_block(sx * 0.145, 1.715, 0.0, 0.085, 0.155, 0.092,
                             bevel=0.010, col=BASE_COL, top_col=HI_COL, cap_bot=False)
        # Inward compass pointer tooth aimed toward center
        mb.beveled_block(0.0, 1.595, 0.0, 0.095, 0.125, 0.068,
                         bevel=0.010, col=BASE_COL, top_col=HI_COL, cap_bot=False)
        mb.beveled_block(0.0, 1.505, 0.0, 0.052, 0.078, 0.044,
                         bevel=0.008, col=HI_COL, top_col=HI_COL, cap_bot=False)
        mb.xf = old_xf

    # C) 8 intermediate notched architectural pips (at 22.5 + k*45 deg)
    for k in range(8):
        ang = math.radians(22.5 + k * 45.0)
        # Lower stepped collar block
        place_on_ring(ang, 1.635, w_tan=0.115, d_rad=0.076, h=0.046,
                      bevel=0.009, col=MID_COL, top_col=BASE_COL)
        # Twin notched upper pips flanking a tiny central architectural notch
        for d_ang in (-0.018, 0.018):
            place_on_ring(ang + d_ang, 1.638, w_tan=0.038, d_rad=0.056, h=0.088,
                          bevel=0.007, col=BASE_COL, top_col=HI_COL)

    # D) Thin segmented stepped-pixel inner rail (20 precision bars around R = 1.535m)
    n_rail = 24
    for i in range(n_rail):
        ang = (i + 0.5) / n_rail * 2.0 * math.pi
        # Keep clean clearance right next to the 4 cardinal inward pointers
        deg = math.degrees(ang) % 90.0
        if deg < 6.0 or deg > 84.0:
            continue
        place_on_ring(ang, 1.540, w_tan=0.285, d_rad=0.044, h=0.036,
                      bevel=0.007, col=neutral_vary(MID_COL, 0.015), top_col=BASE_COL)

    return mb


# ---------------------------------------------------------------------------
# 4) ef_kanat_iz (Length ~0.32m along +Y in Blender, width ~0.07m, centered at origin)
#    Faceted stepped-pixel chevron / wind-shard with 3 cascading pixel tail steps
# ---------------------------------------------------------------------------

def build_ef_kanat_iz():
    mb = VoxelBuilder('ef_kanat_iz')

    # A) Leading faceted chevron spearhead (Y = +0.010 .. +0.160m, width = 0.070m)
    tip = V((0.0, 0.160, 0.0))
    l_wing = V((-0.035, 0.025, 0.0))
    r_wing = V((0.035, 0.025, 0.0))
    mid_top = V((0.0, 0.052, 0.020))
    mid_bot = V((0.0, 0.052, -0.020))
    notch_top = V((0.0, 0.010, 0.015))
    notch_bot = V((0.0, 0.010, -0.015))
    l_back = V((-0.026, 0.004, 0.0))
    r_back = V((0.026, 0.004, 0.0))

    center = V((0.0, 0.060, 0.0))
    # Upper faceted chevron faces
    mb.poly([tip, mid_top, l_wing], HI_COL, outward=center)
    mb.poly([tip, r_wing, mid_top], HI_COL, outward=center)
    mb.poly([l_wing, mid_top, notch_top, l_back], BASE_COL, outward=center)
    mb.poly([r_wing, r_back, notch_top, mid_top], BASE_COL, outward=center)
    # Lower faceted chevron faces
    mb.poly([tip, l_wing, mid_bot], BASE_COL, outward=center)
    mb.poly([tip, mid_bot, r_wing], BASE_COL, outward=center)
    mb.poly([l_wing, l_back, notch_bot, mid_bot], MID_COL, outward=center)
    mb.poly([r_wing, mid_bot, notch_bot, r_back], MID_COL, outward=center)
    # Rear chevron notch bevels
    mb.poly([l_back, notch_top, notch_bot], MID_COL, outward=center)
    mb.poly([r_back, notch_bot, notch_top], MID_COL, outward=center)

    # B) 3 cascading miniature pixel tail steps tapering toward -Y = -0.160m
    # Step 1: Primary spine pixel block + twin miniature swept side fins
    mb.beveled_block(0.0, -0.016, -0.016, 0.036, 0.058, 0.032,
                     bevel=0.006, col=BASE_COL, top_col=HI_COL, bot_bevel=True)
    for sx in (-1.0, 1.0):
        mb.beveled_block(sx * 0.024, -0.018, -0.009, 0.016, 0.040, 0.018,
                         bevel=0.004, col=MID_COL, top_col=BASE_COL, bot_bevel=True)

    # Step 2: Narrower stepped mid-tail voxel block
    mb.beveled_block(0.0, -0.082, -0.012, 0.026, 0.054, 0.024,
                     bevel=0.005, col=BASE_COL, top_col=HI_COL, bot_bevel=True)

    # Step 3: Detached miniature pixel wake shard at the trailing tip (-0.160m)
    mb.beveled_block(0.0, -0.140, -0.008, 0.016, 0.040, 0.016,
                     bevel=0.004, col=HI_COL, top_col=HI_COL, bot_bevel=True)

    return mb


# ---------------------------------------------------------------------------
# Material, Cycles GPU OPTIX AO baking & GLB export
# ---------------------------------------------------------------------------

def setup_materials():
    mt = bpy.data.materials.new('efekt')
    mt.use_nodes = True
    bsdf = mt.node_tree.nodes.get('Principled BSDF')
    if bsdf is not None:
        bsdf.inputs['Base Color'].default_value = (1.0, 1.0, 1.0, 1.0)
        bsdf.inputs['Roughness'].default_value = 0.62
        if 'Metallic' in bsdf.inputs:
            bsdf.inputs['Metallic'].default_value = 0.05
    return {'efekt': mt}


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
        S.world.light_settings.distance = 0.42
    if hasattr(S.cycles, 'fast_gi_distance'):
        S.cycles.fast_gi_distance = 0.42
    print(f'[CYCLES] engine=CYCLES device={device_used} samples={S.cycles.samples}')
    return S


def bake_ao_and_color(obj, base_cols, zem, use_ground=True, ao_dist=0.42):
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
    zem.hide_render = (not use_ground)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')

    n_loops = len(base_cols)
    ao_raw = np.empty(n_loops * 4, dtype=np.float32)
    ca.data.foreach_get('color', ao_raw)
    ao = ao_raw.reshape(-1, 4)[:, :1]

    # Rich, crisp architectural AO crevices while keeping exposed facets bright (~0.95) for tinting
    mod = np.clip(0.32 + 0.72 * ao, 0.0, 1.0)
    final_rgb = np.clip(base_cols * mod, 0.0, 1.0)
    final_rgba = np.c_[final_rgb, np.ones(n_loops, dtype=np.float32)].astype(np.float32)
    ca.data.foreach_set('color', final_rgba.ravel())

    obj.hide_render = True

    xs = [v.co.x for v in me.vertices]
    ys = [v.co.y for v in me.vertices]
    zs = [v.co.z for v in me.vertices]
    bx, by, bz = (min(xs), max(xs)), (min(ys), max(ys)), (min(zs), max(zs))
    tri_count = sum(len(p.vertices) - 2 for p in me.polygons)
    print(f'[MODEL] {obj.name:18s} | tris={tri_count:4d} | polys={len(me.polygons):4d} | verts={len(me.vertices):4d} | '
          f'AO={float(ao.mean()):.2f} (min={float(ao.min()):.2f}, max={float(ao.max()):.2f}) | '
          f'X=[{bx[0]:+.3f},{bx[1]:+.3f}] Y=[{by[0]:+.3f},{by[1]:+.3f}] Z=[{bz[0]:+.3f},{bz[1]:+.3f}]')
    return tri_count


def main():
    setup_cycles()
    mat_pool = setup_materials()

    bpy.ops.mesh.primitive_plane_add(size=20.0, location=(0.0, 0.0, -0.002))
    zem = bpy.context.object
    zem.name = '_ground_ao'
    zem.hide_render = True

    specs = [
        (build_ef_piksel_halka(), True, 0.36),
        (build_ef_kristal_patlama(), False, 0.30),
        (build_ef_pirinc_muhur(), True, 0.45),
        (build_ef_kanat_iz(), False, 0.18),
    ]

    built = []
    for mb, use_ground, ao_dist in specs:
        obj, cols = mb.build(mat_pool)
        obj.hide_render = True
        built.append((obj, cols, use_ground, ao_dist))

    total_tris = 0
    for obj, cols, use_ground, ao_dist in built:
        total_tris += bake_ao_and_color(obj, cols, zem, use_ground=use_ground, ao_dist=ao_dist)

    print(f'[TOTAL] tris={total_tris}')

    bpy.ops.object.select_all(action='DESELECT')
    zem.hide_render = True
    for obj, _, _, _ in built:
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
