# Rize Turu - Ozel Alan Suslemeleri 3D Model Ureticisi
#   1. festival_sus     : Sehir Festivali karo suslemesi (4 kose diregi, flamalar, fenerler)
#   2. rize_ucak        : Stilize Rize-Artvin yolcu ucagi
#   3. sans_cark_teker  : 3D donen Rize Sans Carki diski (8 dilim, 16 pirinc pim)
#   4. sans_cark_ibresi : Cark ust pirinc & kirmizi emaye ibre (Z ekseninde tıkırdar)
#
# Kullanim:
#   "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --python sanat/ozel_alan_sus.py
# Cikti:
#   public/models/ozel_sus.glb

import bpy
import bmesh
import math
import os
import json
import struct
from mathutils import Vector, Matrix

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_DIR = os.path.dirname(SCRIPT_DIR)
OUT_PATH = os.path.join(PROJECT_DIR, 'public', 'models', 'ozel_sus.glb')


# ---------------------------------------------------------------------------
# Coordinate & Color Helpers
# ---------------------------------------------------------------------------
def gltf_to_blender(gx: float, gy: float, gz: float) -> Vector:
    """Convert glTF Y-up coordinates (gx, gy, gz) to Blender Z-up (bx, by, bz).
    With export_yup=True: bx = gx, by = -gz, bz = gy.
    """
    return Vector((gx, -gz, gy))


def blender_to_gltf(v: Vector) -> Vector:
    """Inverse of gltf_to_blender for verification."""
    return Vector((v.x, v.z, -v.y))


def hex_to_linear_rgba(hex_str: str):
    h = hex_str.lstrip('#')
    rgb = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
    return (lin[0], lin[1], lin[2], 1.0)


def make_material(name: str, hex_color: str, roughness: float = 0.55,
                  metallic: float = 0.0, double_sided: bool = False,
                  specular: float = 0.5, emission_hex: str = None,
                  emission_strength: float = 0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.use_backface_culling = not double_sided
    nt = mat.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    if bsdf is not None:
        bsdf.inputs['Base Color'].default_value = hex_to_linear_rgba(hex_color)
        bsdf.inputs['Roughness'].default_value = roughness
        bsdf.inputs['Metallic'].default_value = metallic
        if 'Specular IOR Level' in bsdf.inputs:
            bsdf.inputs['Specular IOR Level'].default_value = specular
        if emission_hex is not None and emission_strength > 0.0:
            if 'Emission Color' in bsdf.inputs:
                bsdf.inputs['Emission Color'].default_value = hex_to_linear_rgba(emission_hex)
            if 'Emission Strength' in bsdf.inputs:
                bsdf.inputs['Emission Strength'].default_value = emission_strength
    return mat


# ---------------------------------------------------------------------------
# BMesh Builders (all inputs in glTF Y-up space!)
# ---------------------------------------------------------------------------
class MeshBuilder:
    """Helper to build multi-material meshes in glTF Y-up space and convert to Blender."""

    def __init__(self, name: str):
        self.name = name
        self.bm = bmesh.new()
        self.materials = []
        self._mat_index = {}

    def mat_idx(self, mat) -> int:
        if mat.name not in self._mat_index:
            self._mat_index[mat.name] = len(self.materials)
            self.materials.append(mat)
        return self._mat_index[mat.name]

    def v(self, gx: float, gy: float, gz: float):
        return self.bm.verts.new(gltf_to_blender(gx, gy, gz))

    def face(self, verts, mat_index: int = 0, smooth: bool = False):
        try:
            f = self.bm.faces.new(verts)
            f.material_index = mat_index
            f.smooth = smooth
            return f
        except ValueError:
            return None

    def add_lathe_y(self, cx: float, cz: float, profile, segs: int,
                    mat_index: int, smooth: bool = True,
                    cap_bottom: bool = True, cap_top: bool = True):
        """Revolve (y, radius) profile around vertical Y axis at (cx, cz)."""
        rings = []
        for y, r in profile:
            if r <= 1e-6:
                rings.append([self.v(cx, y, cz)])
            else:
                ring = []
                for i in range(segs):
                    a = (2.0 * math.pi * i) / segs
                    ring.append(self.v(cx + r * math.cos(a), y, cz + r * math.sin(a)))
                rings.append(ring)

        for k in range(len(rings) - 1):
            r0, r1 = rings[k], rings[k + 1]
            if len(r0) == 1 and len(r1) > 1:
                for i in range(segs):
                    self.face([r0[0], r1[i], r1[(i + 1) % segs]], mat_index, smooth)
            elif len(r0) > 1 and len(r1) == 1:
                for i in range(segs):
                    self.face([r0[i], r0[(i + 1) % segs], r1[0]], mat_index, smooth)
            elif len(r0) > 1 and len(r1) > 1:
                for i in range(segs):
                    ni = (i + 1) % segs
                    self.face([r0[i], r0[ni], r1[ni], r1[i]], mat_index, smooth)

        if cap_bottom and len(rings[0]) > 2:
            self.face(list(reversed(rings[0])), mat_index, False)
        if cap_top and len(rings[-1]) > 2:
            self.face(rings[-1], mat_index, False)

    def add_lathe_z(self, cx: float, cy: float, profile, segs: int,
                    mat_index: int, smooth: bool = True,
                    cap_start: bool = True, cap_end: bool = True):
        """Revolve (z, radius) profile around Z axis at (cx, cy)."""
        rings = []
        for z, r in profile:
            if r <= 1e-6:
                rings.append([self.v(cx, cy, z)])
            else:
                ring = []
                for i in range(segs):
                    a = (2.0 * math.pi * i) / segs
                    ring.append(self.v(cx + r * math.cos(a), cy + r * math.sin(a), z))
                rings.append(ring)

        for k in range(len(rings) - 1):
            r0, r1 = rings[k], rings[k + 1]
            if len(r0) == 1 and len(r1) > 1:
                for i in range(segs):
                    self.face([r0[0], r1[(i + 1) % segs], r1[i]], mat_index, smooth)
            elif len(r0) > 1 and len(r1) == 1:
                for i in range(segs):
                    self.face([r0[i], r0[(i + 1) % segs], r1[0]], mat_index, smooth)
            elif len(r0) > 1 and len(r1) > 1:
                for i in range(segs):
                    ni = (i + 1) % segs
                    self.face([r0[i], r0[ni], r1[ni], r1[i]], mat_index, smooth)

        if cap_start and len(rings[0]) > 2:
            self.face(list(reversed(rings[0])), mat_index, False)
        if cap_end and len(rings[-1]) > 2:
            self.face(rings[-1], mat_index, False)

    def add_tube(self, points, radius: float, segs: int, mat_index: int,
                 smooth: bool = True, cap_ends: bool = True):
        """Sweep a circular tube along a 3D polyline of (gx, gy, gz) tuples."""
        pts = [Vector(p) for p in points]
        rings = []
        for idx, p in enumerate(pts):
            if idx == 0:
                t = (pts[1] - pts[0]).normalized()
            elif idx == len(pts) - 1:
                t = (pts[-1] - pts[-2]).normalized()
            else:
                t = (pts[idx + 1] - pts[idx - 1]).normalized()
            up = Vector((0.0, 1.0, 0.0))
            if abs(t.dot(up)) > 0.95:
                up = Vector((1.0, 0.0, 0.0))
            side = t.cross(up).normalized()
            normal = side.cross(t).normalized()
            ring = []
            for s in range(segs):
                a = (2.0 * math.pi * s) / segs
                offset = side * (radius * math.cos(a)) + normal * (radius * math.sin(a))
                vp = p + offset
                ring.append(self.v(vp.x, vp.y, vp.z))
            rings.append(ring)

        for k in range(len(rings) - 1):
            r0, r1 = rings[k], rings[k + 1]
            for s in range(segs):
                ns = (s + 1) % segs
                self.face([r0[s], r0[ns], r1[ns], r1[s]], mat_index, smooth)

        if cap_ends and len(rings) >= 2:
            self.face(list(reversed(rings[0])), mat_index, False)
            self.face(rings[-1], mat_index, False)

    def add_box(self, cx: float, cy: float, cz: float, sx: float, sy: float, sz: float,
                mat_index: int):
        hx, hy, hz = sx * 0.5, sy * 0.5, sz * 0.5
        v0 = self.v(cx - hx, cy - hy, cz - hz)
        v1 = self.v(cx + hx, cy - hy, cz - hz)
        v2 = self.v(cx + hx, cy + hy, cz - hz)
        v3 = self.v(cx - hx, cy + hy, cz - hz)
        v4 = self.v(cx - hx, cy - hy, cz + hz)
        v5 = self.v(cx + hx, cy - hy, cz + hz)
        v6 = self.v(cx + hx, cy + hy, cz + hz)
        v7 = self.v(cx - hx, cy + hy, cz + hz)
        for quad in [
            (v0, v1, v2, v3),
            (v5, v4, v7, v6),
            (v4, v0, v3, v7),
            (v1, v5, v6, v2),
            (v3, v2, v6, v7),
            (v4, v5, v1, v0),
        ]:
            self.face(quad, mat_index, False)

    def add_uv_sphere(self, cx: float, cy: float, cz: float, rx: float, ry: float, rz: float,
                      u_segs: int, v_segs: int, mat_index: int, smooth: bool = True):
        rings = []
        v_bot = self.v(cx, cy - ry, cz)
        v_top = self.v(cx, cy + ry, cz)
        for j in range(1, v_segs):
            phi = -math.pi * 0.5 + (math.pi * j) / v_segs
            cp, sp = math.cos(phi), math.sin(phi)
            ring = []
            for i in range(u_segs):
                theta = (2.0 * math.pi * i) / u_segs
                ring.append(self.v(
                    cx + rx * cp * math.cos(theta),
                    cy + ry * sp,
                    cz + rz * cp * math.sin(theta),
                ))
            rings.append(ring)

        for i in range(u_segs):
            ni = (i + 1) % u_segs
            self.face([v_bot, rings[0][i], rings[0][ni]], mat_index, smooth)
        for j in range(len(rings) - 1):
            r0, r1 = rings[j], rings[j + 1]
            for i in range(u_segs):
                ni = (i + 1) % u_segs
                self.face([r0[i], r1[i], r1[ni], r0[ni]], mat_index, smooth)
        for i in range(u_segs):
            ni = (i + 1) % u_segs
            self.face([rings[-1][i], v_top, rings[-1][ni]], mat_index, smooth)

    def build_object(self, location_gltf=(0.0, 0.0, 0.0)):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        self.bm.free()
        for m in self.materials:
            mesh.materials.append(m)
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.collection.objects.link(obj)
        obj.location = gltf_to_blender(*location_gltf)
        return obj


# ---------------------------------------------------------------------------
# 1. festival_sus (City Festival Tile Decoration)
# ---------------------------------------------------------------------------
def build_festival_sus(mats):
    mb = MeshBuilder('festival_sus')
    m_wood_dark = mb.mat_idx(mats['wood_dark'])
    m_wood = mb.mat_idx(mats['wood_light'])
    m_brass = mb.mat_idx(mats['brass'])
    m_rope = mb.mat_idx(mats['rope'])
    m_glow = mb.mat_idx(mats['lantern_glow'])
    flag_mats = [
        mb.mat_idx(mats['flag_emerald']),
        mb.mat_idx(mats['flag_crimson']),
        mb.mat_idx(mats['flag_marigold']),
        mb.mat_idx(mats['flag_ivory']),
    ]
    ribbon_mats = [
        mb.mat_idx(mats['flag_crimson']),
        mb.mat_idx(mats['flag_marigold']),
    ]

    pole_coords = [
        (-0.54, -0.54),
        (+0.54, -0.54),
        (+0.54, +0.54),
        (-0.54, +0.54),
    ]

    # 4 corner turned wooden festival poles (height = 1.05m, base flush at Y = 0.0)
    for idx, (px, pz) in enumerate(pole_coords):
        # Stepped wooden base pedestal (r <= 0.04 => stays within ±0.58 and outside ±0.50)
        pedestal_profile = [
            (0.000, 0.040),
            (0.032, 0.040),
            (0.042, 0.032),
            (0.075, 0.028),
            (0.095, 0.021),
        ]
        mb.add_lathe_y(px, pz, pedestal_profile, 10, m_wood_dark, smooth=False)

        # Turned wooden post with decorative collar beads
        post_profile = [
            (0.095, 0.018),
            (0.220, 0.016),
            (0.238, 0.022),
            (0.256, 0.016),
            (0.550, 0.015),
            (0.835, 0.014),
            (0.855, 0.021),
            (0.875, 0.016),
            (0.895, 0.018),
        ]
        mb.add_lathe_y(px, pz, post_profile, 10, m_wood, smooth=True)

        # Brass rings & finial cup under lantern
        brass_collar = [
            (0.865, 0.023),
            (0.892, 0.023),
            (0.905, 0.016),
            (0.928, 0.029),
            (0.936, 0.030),
        ]
        mb.add_lathe_y(px, pz, brass_collar, 12, m_brass, smooth=True)

        # Warm glowing festival lantern bulb on top (Y = 0.936 -> 1.016)
        lantern_profile = [
            (0.936, 0.022),
            (0.952, 0.034),
            (0.976, 0.038),
            (1.000, 0.032),
            (1.016, 0.020),
        ]
        mb.add_lathe_y(px, pz, lantern_profile, 12, m_glow, smooth=True,
                       cap_bottom=False, cap_top=False)

        # Brass finial cap & spire reaching exact Y = 1.050m
        cap_profile = [
            (1.014, 0.024),
            (1.024, 0.026),
            (1.032, 0.012),
            (1.050, 0.000),
        ]
        mb.add_lathe_y(px, pz, cap_profile, 10, m_brass, smooth=True, cap_top=False)

        # 2 festive ribbon streamers hanging from each pole's upper collar (angled slightly outward/sideways)
        sx = 1.0 if px > 0 else -1.0
        sz = 1.0 if pz > 0 else -1.0
        for r_i, (dx, dz) in enumerate([(-sx * 0.028, 0.0), (0.0, -sz * 0.028)]):
            r_mat = ribbon_mats[(idx + r_i) % 2]
            top_x = px + dx * 0.7
            top_z = pz + dz * 0.7
            w = 0.011
            # Slight wavy ribbon strip from Y=0.86 down to Y=0.68
            y_levels = [0.86, 0.80, 0.74, 0.68]
            sways = [0.0, 0.010, -0.008, 0.012]
            perp_x, perp_z = (-dz / 0.028) * w, (dx / 0.028) * w
            prev_pair = None
            for yl, sw in zip(y_levels, sways):
                cx_r = top_x + dx * (0.4 + (0.86 - yl) * 1.4) + (perp_x / w) * sw * 0.4
                cz_r = top_z + dz * (0.4 + (0.86 - yl) * 1.4) + (perp_z / w) * sw * 0.4
                # Clamp to stay strictly inside [-0.575, +0.575] and outside [-0.42, +0.42]
                cx_r = max(-0.575, min(0.575, cx_r))
                cz_r = max(-0.575, min(0.575, cz_r))
                va = mb.v(cx_r - perp_x, yl, cz_r - perp_z)
                vb = mb.v(cx_r + perp_x, yl, cz_r + perp_z)
                if prev_pair is not None:
                    mb.face([prev_pair[0], prev_pair[1], vb, va], r_mat, smooth=False)
                prev_pair = (va, vb)

    # 4 sides: catenary ropes, triangular bunting flags, secondary garlands, & hanging paper lanterns
    sides = [
        (pole_coords[0], pole_coords[1], (0.0, -1.0)),  # front-back -Z edge
        (pole_coords[1], pole_coords[2], (+1.0, 0.0)),  # +X edge
        (pole_coords[2], pole_coords[3], (0.0, +1.0)),  # +Z edge
        (pole_coords[3], pole_coords[0], (-1.0, 0.0)),  # -X edge
    ]

    def catenary_y(t: float, y_end: float = 0.88, sag: float = 0.14) -> float:
        # Parabolic catenary approximation: y_end at t=0,1; y_end - sag at t=0.5
        return y_end - 4.0 * sag * t * (1.0 - t)

    flag_global_idx = 0
    for s_idx, ((x0, z0), (x1, z1), (out_x, out_z)) in enumerate(sides):
        # Main catenary rope (14 segments)
        rope_pts = []
        n_rope = 14
        for i in range(n_rope + 1):
            t = i / n_rope
            rx = x0 + (x1 - x0) * t
            rz = z0 + (z1 - z0) * t
            ry = catenary_y(t, 0.88, 0.14)
            rope_pts.append((rx, ry, rz))
        mb.add_tube(rope_pts, radius=0.0055, segs=6, mat_index=m_rope, smooth=True, cap_ends=False)

        # Secondary delicate festive garland rope slightly below on upper corners (2 swags per side)
        if s_idx in (0, 2):
            garland_pts = []
            for i in range(11):
                t = i / 10.0
                rx = x0 + (x1 - x0) * t + out_x * 0.012
                rz = z0 + (z1 - z0) * t + out_z * 0.012
                ry = catenary_y(t, 0.84, 0.08)
                garland_pts.append((rx, ry, rz))
            mb.add_tube(garland_pts, radius=0.0038, segs=5, mat_index=m_brass, smooth=True, cap_ends=False)

        # 7 colorful triangular bunting flags (flamalar) hanging from the main rope
        n_flags = 7
        span_start, span_end = 0.07, 0.93
        flag_dt = (span_end - span_start) / n_flags
        for fi in range(n_flags):
            ta = span_start + fi * flag_dt + 0.008
            tb = span_start + (fi + 1) * flag_dt - 0.008
            tm = 0.5 * (ta + tb)

            ax, az, ay = x0 + (x1 - x0) * ta, z0 + (z1 - z0) * ta, catenary_y(ta, 0.88, 0.14) - 0.004
            bx, bz, by = x0 + (x1 - x0) * tb, z0 + (z1 - z0) * tb, catenary_y(tb, 0.88, 0.14) - 0.004
            mx, mz, my = x0 + (x1 - x0) * tm, z0 + (z1 - z0) * tm, catenary_y(tm, 0.88, 0.14) - 0.004

            # Gentle flutter outward (kept strictly within ±0.575)
            flutter = (0.012 if (fi % 2 == 0) else 0.004)
            tip_y = my - 0.125
            tip_x = max(-0.575, min(0.575, mx + out_x * flutter))
            tip_z = max(-0.575, min(0.575, mz + out_z * flutter))
            mid_y = my - 0.062
            mid_x = max(-0.575, min(0.575, mx + out_x * (flutter * 0.55)))
            mid_z = max(-0.575, min(0.575, mz + out_z * (flutter * 0.55)))

            va = mb.v(ax, ay, az)
            vb = mb.v(bx, by, bz)
            vm = mb.v(mid_x, mid_y, mid_z)
            vt = mb.v(tip_x, tip_y, tip_z)
            f_mat = flag_mats[flag_global_idx % len(flag_mats)]
            # Split into 2 crisp facets for subtle caught-light fold
            mb.face([va, vb, vm], f_mat, smooth=False)
            mb.face([va, vm, vt], f_mat, smooth=False)
            mb.face([vm, vb, vt], f_mat, smooth=False)
            flag_global_idx += 1

        # 2 warm glowing hanging paper lanterns along each side (at t=0.28 and t=0.72)
        for lt in (0.28, 0.72):
            lx = max(-0.545, min(0.545, x0 + (x1 - x0) * lt + out_x * 0.006))
            lz = max(-0.545, min(0.545, z0 + (z1 - z0) * lt + out_z * 0.006))
            ly_top = catenary_y(lt, 0.88, 0.14) - 0.006
            # Small hanging cord
            mb.add_tube([(lx, ly_top, lz), (lx, ly_top - 0.028, lz)], 0.003, 5, m_rope, False, False)
            # Top brass cap
            y_cap = ly_top - 0.028
            mb.add_lathe_y(lx, lz, [(y_cap - 0.008, 0.018), (y_cap, 0.015)], 10, m_brass, True)
            # Glowing round paper lantern body
            lan_prof = [
                (y_cap - 0.068, 0.016),
                (y_cap - 0.056, 0.028),
                (y_cap - 0.038, 0.032),
                (y_cap - 0.020, 0.028),
                (y_cap - 0.008, 0.016),
            ]
            mb.add_lathe_y(lx, lz, lan_prof, 10, m_glow, True, cap_bottom=False, cap_top=False)
            # Bottom brass cap & tiny crimson tassel
            mb.add_lathe_y(lx, lz, [(y_cap - 0.074, 0.014), (y_cap - 0.068, 0.018)], 10, m_brass, True)
            mb.add_lathe_y(lx, lz, [(y_cap - 0.098, 0.007), (y_cap - 0.074, 0.003)], 6,
                           mb.mat_idx(mats['flag_crimson']), False)

    return mb.build_object()


# ---------------------------------------------------------------------------
# 2. rize_ucak (Stylized Rize-Artvin Passenger Airliner)
# ---------------------------------------------------------------------------
def build_rize_ucak(mats):
    mb = MeshBuilder('rize_ucak')
    m_ivory = mb.mat_idx(mats['ivory'])
    m_teal = mb.mat_idx(mats['rize_teal'])
    m_gold = mb.mat_idx(mats['airliner_gold'])
    m_dark = mb.mat_idx(mats['dark_metal'])
    m_brass = mb.mat_idx(mats['brass'])
    m_win = mb.mat_idx(mats['window_glow'])

    # --- A. Sleek Tapered Fuselage along Z (-0.675 to +0.675, length = 1.35m) ---
    # Each station: (z, cy, rx, ry)
    fuse_stations = [
        (-0.675, +0.052, 0.000, 0.000),  # tail tip
        (-0.630, +0.048, 0.024, 0.028),
        (-0.540, +0.036, 0.052, 0.060),
        (-0.420, +0.022, 0.082, 0.092),
        (-0.260, +0.008, 0.106, 0.116),
        (-0.080, +0.002, 0.114, 0.124),
        (+0.160, +0.002, 0.114, 0.124),
        (+0.340, +0.000, 0.108, 0.116),
        (+0.460, -0.006, 0.090, 0.094),
        (+0.560, -0.016, 0.064, 0.064),
        (+0.635, -0.025, 0.034, 0.034),
        (+0.675, -0.030, 0.000, 0.000),  # nose tip
    ]

    segs = 20
    rings = []
    for z, cy, rx, ry in fuse_stations:
        if rx <= 1e-6:
            rings.append([mb.v(0.0, cy, z)])
        else:
            ring = []
            for i in range(segs):
                # angle 0 at +X, pi/2 at +Y (top), -pi/2 at -Y (belly)
                a = (2.0 * math.pi * i) / segs
                ring.append(mb.v(rx * math.cos(a), cy + ry * math.sin(a), z))
            rings.append(ring)

    # Color bands by vertical angle (belly teal, gold cheatline, ivory top)
    for k in range(len(rings) - 1):
        r0, r1 = rings[k], rings[k + 1]
        z_mid = 0.5 * (fuse_stations[k][0] + fuse_stations[k + 1][0])
        if len(r0) == 1 and len(r1) > 1:
            for i in range(segs):
                ni = (i + 1) % segs
                mb.face([r0[0], r1[ni], r1[i]], m_teal, smooth=True)
        elif len(r0) > 1 and len(r1) == 1:
            for i in range(segs):
                ni = (i + 1) % segs
                mb.face([r0[i], r0[ni], r1[0]], m_ivory, smooth=True)
        else:
            for i in range(segs):
                ni = (i + 1) % segs
                a_mid = (2.0 * math.pi * (i + 0.5)) / segs
                sin_a = math.sin(a_mid)
                if z_mid < -0.45:
                    fmat = m_teal
                elif sin_a < -0.34:
                    fmat = m_teal
                elif sin_a < -0.14:
                    fmat = m_gold
                else:
                    fmat = m_ivory
                mb.face([r0[i], r0[ni], r1[ni], r1[i]], fmat, smooth=True)

    # --- B. Warm Glowing Cockpit Windshield (multi-pane wrap on nose) ---
    # 4 sleek windshield panes wrapping across the upper nose (Z ≈ 0.45 -> 0.55)
    ws_angles = [math.radians(a) for a in (-54, -27, 0, 27, 54)]
    for wi in range(len(ws_angles) - 1):
        a0, a1 = ws_angles[wi], ws_angles[wi + 1]
        # Back-top edge at z=0.455, front-bottom edge at z=0.545
        p_tl = (0.095 * math.sin(a0), +0.068 * math.cos(a0 * 0.7) + 0.008, 0.455 - 0.018 * abs(a0))
        p_tr = (0.095 * math.sin(a1), +0.068 * math.cos(a1 * 0.7) + 0.008, 0.455 - 0.018 * abs(a1))
        p_br = (0.072 * math.sin(a1), +0.032 * math.cos(a1 * 0.7) + 0.002, 0.545 - 0.018 * abs(a1))
        p_bl = (0.072 * math.sin(a0), +0.032 * math.cos(a0 * 0.7) + 0.002, 0.545 - 0.018 * abs(a0))
        # Slight outward bump so windshield sits cleanly above fuselage skin
        pts = []
        for px, py, pz in (p_bl, p_br, p_tr, p_tl):
            pts.append(mb.v(px * 1.03, py + 0.005, pz + 0.004))
        mb.face(pts, m_win, smooth=False)

    # --- C. Tiny Glowing Cabin Window Dots along both sides ---
    win_zs = [-0.24, -0.16, -0.08, 0.00, 0.08, 0.16, 0.24, 0.32]
    for side in (-1.0, +1.0):
        for wz in win_zs:
            # Interpolate fuselage width at wz
            rx = 0.114 if (-0.08 <= wz <= 0.16) else (0.109 if wz > 0.16 else 0.107)
            wx = side * (rx - 0.002)
            wy = 0.026
            mb.add_uv_sphere(wx, wy, wz, 0.011, 0.014, 0.016, 8, 6, m_win, smooth=True)

    # --- D. Swept Main Wings with Dihedral & Winglets (wingspan = 1.30m) ---
    def add_airfoil_wing(side: float):
        # Stations from root to tip: (x_abs, y_center, z_lead, z_trail, thickness)
        stations = [
            (0.085, -0.034, +0.165, -0.165, 0.034),
            (0.280, -0.012, +0.065, -0.195, 0.026),
            (0.500, +0.018, -0.075, -0.255, 0.018),
            (0.635, +0.038, -0.175, -0.300, 0.012),
        ]
        # 6-point airfoil loop per station
        sec_rings = []
        for x_abs, yc, zl, zt, th in stations:
            x = side * x_abs
            zm1 = zl * 0.65 + zt * 0.35
            zm2 = zl * 0.30 + zt * 0.70
            pts = [
                (x, yc, zl),
                (x, yc + th * 0.58, zm1),
                (x, yc + th * 0.34, zm2),
                (x, yc, zt),
                (x, yc - th * 0.24, zm2),
                (x, yc - th * 0.40, zm1),
            ]
            sec_rings.append([mb.v(*p) for p in pts])

        for k in range(len(sec_rings) - 1):
            r0, r1 = sec_rings[k], sec_rings[k + 1]
            for i in range(6):
                ni = (i + 1) % 6
                if side > 0:
                    mb.face([r0[i], r0[ni], r1[ni], r1[i]], m_ivory, smooth=True)
                else:
                    mb.face([r0[ni], r0[i], r1[i], r1[ni]], m_ivory, smooth=True)

        # Upturned Winglet (painted Rize emerald-teal with gold leading tip)
        wl_base = sec_rings[-1]
        wl_top_pts = [
            (side * 0.650, +0.125, -0.230),
            (side * 0.650, +0.125, -0.255),
            (side * 0.650, +0.125, -0.285),
            (side * 0.650, +0.120, -0.315),
            (side * 0.644, +0.118, -0.285),
            (side * 0.644, +0.118, -0.255),
        ]
        wl_top = [mb.v(*p) for p in wl_top_pts]
        for i in range(6):
            ni = (i + 1) % 6
            fmat = m_gold if i == 0 else m_teal
            if side > 0:
                mb.face([wl_base[i], wl_base[ni], wl_top[ni], wl_top[i]], fmat, smooth=False)
            else:
                mb.face([wl_base[ni], wl_base[i], wl_top[i], wl_top[ni]], fmat, smooth=False)
        mb.face(wl_top if side > 0 else list(reversed(wl_top)), m_teal, smooth=False)

    add_airfoil_wing(-1.0)
    add_airfoil_wing(+1.0)

    # --- E. Twin Under-Wing Jet Engines (with dark intakes & brass rings) ---
    for side in (-1.0, +1.0):
        ex = side * 0.265
        ey = -0.072
        # Pylon connecting engine to wing
        mb.add_box(ex, ey + 0.044, +0.010, 0.022, 0.048, 0.145, m_ivory)

        # Outer nacelle cowling (Z = -0.095 -> +0.145)
        nacelle_prof = [
            (-0.095, 0.026),
            (-0.065, 0.036),
            (-0.010, 0.047),
            (+0.080, 0.048),
            (+0.132, 0.043),
        ]
        mb.add_lathe_z(ex, ey, nacelle_prof, 14, m_ivory, smooth=True, cap_start=False, cap_end=False)

        # Brass front intake ring
        ring_prof = [
            (+0.130, 0.044),
            (+0.146, 0.045),
            (+0.154, 0.040),
            (+0.148, 0.033),
        ]
        mb.add_lathe_z(ex, ey, ring_prof, 14, m_brass, smooth=True, cap_start=False, cap_end=False)

        # Recessed dark intake throat & fan face
        intake_prof = [
            (+0.148, 0.033),
            (+0.115, 0.031),
            (+0.115, 0.000),
        ]
        mb.add_lathe_z(ex, ey, intake_prof, 14, m_dark, smooth=True, cap_start=False, cap_end=False)

        # Tiny brass nose cone inside intake
        mb.add_lathe_z(ex, ey, [(+0.115, 0.011), (+0.140, 0.000)], 10, m_brass, smooth=True,
                       cap_start=False, cap_end=False)

        # Rear dark exhaust nozzle
        exhaust_prof = [
            (-0.118, 0.017),
            (-0.095, 0.026),
        ]
        mb.add_lathe_z(ex, ey, exhaust_prof, 12, m_dark, smooth=True, cap_start=True, cap_end=False)

    # --- F. Vertical Tail Fin (Emerald-Teal with Burnished Gold Accent) ---
    fin_levels = [
        # (y, z_lead, z_trail, half_thick)
        (+0.075, -0.340, -0.630, 0.016),
        (+0.185, -0.450, -0.648, 0.012),
        (+0.270, -0.525, -0.660, 0.009),
        (+0.355, -0.590, -0.668, 0.006),
    ]
    fin_rings = []
    for y, zl, zt, ht in fin_levels:
        zm = zl * 0.6 + zt * 0.4
        pts = [
            (0.0, y, zl),
            (+ht, y, zm),
            (0.0, y, zt),
            (-ht, y, zm),
        ]
        fin_rings.append([mb.v(*p) for p in pts])

    for k in range(len(fin_rings) - 1):
        r0, r1 = fin_rings[k], fin_rings[k + 1]
        # Gold accent stripe on middle band (k == 1)
        fmat = m_gold if k == 1 else m_teal
        for i in range(4):
            ni = (i + 1) % 4
            mb.face([r0[i], r0[ni], r1[ni], r1[i]], fmat, smooth=False)
    mb.face(fin_rings[-1], m_teal, smooth=False)

    # --- G. Horizontal Stabilizers ---
    for side in (-1.0, +1.0):
        hstabs = [
            (0.032, +0.042, -0.465, -0.630, 0.016),
            (0.245, +0.065, -0.575, -0.660, 0.008),
        ]
        hrings = []
        for x_abs, yc, zl, zt, th in hstabs:
            x = side * x_abs
            zm = zl * 0.6 + zt * 0.4
            pts = [
                (x, yc, zl),
                (x, yc + th * 0.5, zm),
                (x, yc, zt),
                (x, yc - th * 0.5, zm),
            ]
            hrings.append([mb.v(*p) for p in pts])
        r0, r1 = hrings[0], hrings[1]
        for i in range(4):
            ni = (i + 1) % 4
            if side > 0:
                mb.face([r0[i], r0[ni], r1[ni], r1[i]], m_ivory, smooth=True)
            else:
                mb.face([r0[ni], r0[i], r1[i], r1[ni]], m_ivory, smooth=True)
        mb.face(r1 if side > 0 else list(reversed(r1)), m_teal, smooth=False)

    return mb.build_object()


# ---------------------------------------------------------------------------
# 3. sans_cark_teker (3D Spinning Rize Chance Wheel Disc)
# ---------------------------------------------------------------------------
def build_sans_cark_teker(mats):
    mb = MeshBuilder('sans_cark_teker')
    m_walnut = mb.mat_idx(mats['walnut'])
    m_brass = mb.mat_idx(mats['brass'])
    wedge_mats = [mb.mat_idx(mats[f'wedge_{i}']) for i in range(8)]

    # --- A. 8 Alternating Colored Pie Wedges (r = 0.16 -> 0.74, Z = -0.044 -> +0.036) ---
    r_in = 0.155
    r_out = 0.742
    z_back = -0.044
    z_front = +0.036
    sub_per_wedge = 6
    n_wedges = 8

    for w in range(n_wedges):
        wm = wedge_mats[w]
        a_start = (2.0 * math.pi * w) / n_wedges
        a_end = (2.0 * math.pi * (w + 1)) / n_wedges
        for s in range(sub_per_wedge):
            a0 = a_start + (a_end - a_start) * (s / sub_per_wedge)
            a1 = a_start + (a_end - a_start) * ((s + 1) / sub_per_wedge)
            c0, s0 = math.cos(a0), math.sin(a0)
            c1, s1 = math.cos(a1), math.sin(a1)

            # Front face
            vf_i0 = mb.v(r_in * c0, r_in * s0, z_front)
            vf_o0 = mb.v(r_out * c0, r_out * s0, z_front)
            vf_o1 = mb.v(r_out * c1, r_out * s1, z_front)
            vf_i1 = mb.v(r_in * c1, r_in * s1, z_front)
            mb.face([vf_i0, vf_o0, vf_o1, vf_i1], wm, smooth=False)

            # Back face (walnut wood backing)
            vb_i0 = mb.v(r_in * c0, r_in * s0, z_back)
            vb_o0 = mb.v(r_out * c0, r_out * s0, z_back)
            vb_o1 = mb.v(r_out * c1, r_out * s1, z_back)
            vb_i1 = mb.v(r_in * c1, r_in * s1, z_back)
            mb.face([vb_i0, vb_i1, vb_o1, vb_o0], m_walnut, smooth=False)

        # Raised burnished brass radial divider bar at a_start
        ca, sa = math.cos(a_start), math.sin(a_start)
        px, py = -sa * 0.008, ca * 0.008
        z_bar_b = z_front
        z_bar_t = z_front + 0.010
        v0 = mb.v(r_in * ca - px, r_in * sa - py, z_bar_b)
        v1 = mb.v(r_in * ca + px, r_in * sa + py, z_bar_b)
        v2 = mb.v(r_out * ca + px, r_out * sa + py, z_bar_b)
        v3 = mb.v(r_out * ca - px, r_out * sa - py, z_bar_b)
        v4 = mb.v(r_in * ca - px * 0.7, r_in * sa - py * 0.7, z_bar_t)
        v5 = mb.v(r_in * ca + px * 0.7, r_in * sa + py * 0.7, z_bar_t)
        v6 = mb.v(r_out * ca + px * 0.7, r_out * sa + py * 0.7, z_bar_t)
        v7 = mb.v(r_out * ca - px * 0.7, r_out * sa - py * 0.7, z_bar_t)
        mb.face([v4, v5, v6, v7], m_brass, False)
        mb.face([v0, v4, v7, v3], m_brass, False)
        mb.face([v1, v2, v6, v5], m_brass, False)

    # --- B. Outer Carved Walnut-Wood & Burnished Brass Rim (r = 0.73 -> 0.85, thickness = 0.10m) ---
    rim_segs = 48
    # Closed cross-section loop (r, z) for the outer walnut frame
    walnut_rim_loop = [
        (0.738, -0.044),
        (0.832, -0.050),
        (0.850, -0.036),
        (0.850, +0.036),
        (0.832, +0.050),
        (0.752, +0.050),
        (0.738, +0.036),
    ]
    rim_rings = []
    for i in range(rim_segs):
        a = (2.0 * math.pi * i) / rim_segs
        ca, sa = math.cos(a), math.sin(a)
        rim_rings.append([mb.v(r * ca, r * sa, z) for (r, z) in walnut_rim_loop])
    n_lp = len(walnut_rim_loop)
    for i in range(rim_segs):
        ni = (i + 1) % rim_segs
        for j in range(n_lp):
            nj = (j + 1) % n_lp
            # Outer perimeter band gets brass accent on middle outer face (j == 2)
            fmat = m_brass if j == 2 else m_walnut
            mb.face([rim_rings[i][j], rim_rings[ni][j], rim_rings[ni][nj], rim_rings[i][nj]],
                    fmat, smooth=True)

    # Inner brass bezel ring framing the pie wedges
    bezel_loop = [
        (0.728, +0.035),
        (0.754, +0.035),
        (0.752, +0.053),
        (0.732, +0.053),
    ]
    bez_rings = []
    for i in range(rim_segs):
        a = (2.0 * math.pi * i) / rim_segs
        ca, sa = math.cos(a), math.sin(a)
        bez_rings.append([mb.v(r * ca, r * sa, z) for (r, z) in bezel_loop])
    for i in range(rim_segs):
        ni = (i + 1) % rim_segs
        for j in range(4):
            nj = (j + 1) % 4
            mb.face([bez_rings[i][j], bez_rings[ni][j], bez_rings[ni][nj], bez_rings[i][nj]],
                    m_brass, smooth=True)

    # --- C. 16 Burnished Brass Peg Pins around the Perimeter (r = 0.796m) ---
    n_pegs = 16
    peg_r = 0.796
    for p in range(n_pegs):
        a = (2.0 * math.pi * p) / n_pegs
        px, py = peg_r * math.cos(a), peg_r * math.sin(a)
        peg_profile = [
            (+0.046, 0.019),
            (+0.056, 0.013),
            (+0.078, 0.013),
            (+0.085, 0.019),
            (+0.092, 0.017),
            (+0.097, 0.009),
            (+0.099, 0.000),
        ]
        mb.add_lathe_z(px, py, peg_profile, 10, m_brass, smooth=True,
                       cap_start=False, cap_end=False)

    # --- D. Center Turned Brass Hub Cap (r = 0.17m) ---
    hub_front_profile = [
        (+0.034, 0.172),
        (+0.048, 0.170),
        (+0.056, 0.156),
        (+0.060, 0.125),
        (+0.072, 0.105),
        (+0.082, 0.068),
        (+0.090, 0.032),
        (+0.094, 0.000),
    ]
    mb.add_lathe_z(0.0, 0.0, hub_front_profile, 24, m_brass, smooth=True,
                   cap_start=False, cap_end=False)

    # Back brass hub plate
    hub_back_profile = [
        (-0.056, 0.000),
        (-0.054, 0.145),
        (-0.042, 0.168),
    ]
    mb.add_lathe_z(0.0, 0.0, hub_back_profile, 20, m_brass, smooth=True,
                   cap_start=False, cap_end=False)

    return mb.build_object()


# ---------------------------------------------------------------------------
# 4. sans_cark_ibresi (Top Brass Pointer / Flapper for the Chance Wheel)
# ---------------------------------------------------------------------------
def build_sans_cark_ibresi(mats):
    """Built around local pivot (0, 0, 0), placed at world (0, +0.92, +0.06).
    Points downward (-Y) onto the top of the wheel rim so rotating around local Z
    ticks/flicks cleanly as the brass pegs pass.
    """
    mb = MeshBuilder('sans_cark_ibresi')
    m_brass = mb.mat_idx(mats['brass'])
    m_enamel = mb.mat_idx(mats['crimson_enamel'])

    # --- A. Burnished Brass Pivot Hub & Upper Mount Bracket ---
    pivot_profile = [
        (-0.030, 0.034),
        (-0.022, 0.044),
        (+0.028, 0.044),
        (+0.034, 0.036),
        (+0.036, 0.020),
        (+0.045, 0.018),
        (+0.048, 0.000),
    ]
    mb.add_lathe_z(0.0, 0.0, pivot_profile, 16, m_brass, smooth=True,
                   cap_start=True, cap_end=False)

    # Small upper decorative brass finial tab above the pivot
    mb.add_lathe_y(0.0, -0.010, [
        (+0.032, 0.024),
        (+0.048, 0.028),
        (+0.062, 0.016),
        (+0.072, 0.000),
    ], 12, m_brass, smooth=True, cap_top=False)

    # --- B. Crimson-Enamel Teardrop Pointer Arrow (pointing down along -Y) ---
    # Local Y from -0.015 down to -0.185 => world Y from +0.905 down to +0.735
    # (overlaps wheel outer rim r=0.85 and brass pegs at r=0.796)
    # Local Z centered near +0.012 => world Z ≈ +0.072 (right in the peg plane!)
    # Sculpted teardrop perimeter in XY:
    outline_2d = [
        (0.000, -0.185),   # sharp arrow tip at bottom
        (+0.026, -0.125),
        (+0.042, -0.068),
        (+0.040, -0.026),
        (+0.024, -0.005),
        (0.000, +0.005),
        (-0.024, -0.005),
        (-0.040, -0.026),
        (-0.042, -0.068),
        (-0.026, -0.125),
    ]

    z_b = -0.008
    z_f = +0.022
    z_ridge = +0.030

    # Brass outer rim casing of the teardrop
    back_ring = [mb.v(x, y, z_b) for (x, y) in outline_2d]
    front_ring = [mb.v(x, y, z_f) for (x, y) in outline_2d]
    n_out = len(outline_2d)
    for i in range(n_out):
        ni = (i + 1) % n_out
        mb.face([back_ring[i], back_ring[ni], front_ring[ni], front_ring[i]], m_brass, smooth=False)
    # Back cap (brass)
    mb.face(list(reversed(back_ring)), m_brass, smooth=False)

    # Inner raised crimson-enamel teardrop face (inset by ~22% toward center)
    cy_in = -0.068
    enamel_ring = [
        mb.v(x * 0.76, cy_in + (y - cy_in) * 0.80, z_f + 0.004)
        for (x, y) in outline_2d
    ]
    v_center_front = mb.v(0.0, -0.062, z_ridge)

    # Beveled brass border connecting front_ring to enamel_ring
    for i in range(n_out):
        ni = (i + 1) % n_out
        mb.face([front_ring[i], front_ring[ni], enamel_ring[ni], enamel_ring[i]], m_brass, smooth=False)

    # Faceted crimson-enamel dome/pyramid front
    for i in range(n_out):
        ni = (i + 1) % n_out
        mb.face([enamel_ring[i], enamel_ring[ni], v_center_front], m_enamel, smooth=False)

    return mb.build_object(location_gltf=(0.0, 0.92, 0.06))


# ---------------------------------------------------------------------------
# Inspection & Verification
# ---------------------------------------------------------------------------
def inspect_object(obj):
    mesh = obj.data
    n_verts = len(mesh.vertices)
    n_faces = len(mesh.polygons)

    # World-space bounding box in glTF Y-up coordinates
    xs, ys, zs = [], [], []
    mw = obj.matrix_world
    for v in mesh.vertices:
        gv = blender_to_gltf(mw @ v.co)
        xs.append(gv.x)
        ys.append(gv.y)
        zs.append(gv.z)

    loc_g = blender_to_gltf(obj.location)
    print(f"Object: {obj.name}")
    print(f"  Verts: {n_verts} | Faces: {n_faces} | Materials: {len(mesh.materials)}")
    print(f"  Origin (glTF Y-up): ({loc_g.x:.3f}, {loc_g.y:.3f}, {loc_g.z:.3f})")
    print(f"  BBox X: [{min(xs):.3f}, {max(xs):.3f}] (size {max(xs)-min(xs):.3f}m)")
    print(f"  BBox Y: [{min(ys):.3f}, {max(ys):.3f}] (size {max(ys)-min(ys):.3f}m)")
    print(f"  BBox Z: [{min(zs):.3f}, {max(zs):.3f}] (size {max(zs)-min(zs):.3f}m)")


def verify_glb(path: str):
    size_kb = os.path.getsize(path) / 1024.0
    with open(path, 'rb') as f:
        magic, version, length = struct.unpack('<III', f.read(12))
        chunk_len, chunk_type = struct.unpack('<II', f.read(8))
        gltf = json.loads(f.read(chunk_len).decode('utf-8'))
    node_names = [n.get('name', '') for n in gltf.get('nodes', [])]
    mesh_names = [m.get('name', '') for m in gltf.get('meshes', [])]
    print(f"\nExported GLB: {path} ({size_kb:.1f} KB)")
    print(f"  glTF v{version} | Nodes: {node_names}")
    print(f"  Meshes: {mesh_names} | Materials: {len(gltf.get('materials', []))}")


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)

    # Create warm Rize craft material palette
    mats = {
        'wood_dark': make_material('Rize_WoodDark', '#3e2618', roughness=0.68),
        'wood_light': make_material('Rize_WoodLight', '#8c5d37', roughness=0.58),
        'walnut': make_material('Rize_Walnut', '#5b3a24', roughness=0.60),
        'brass': make_material('Rize_Brass', '#c99842', roughness=0.28, metallic=0.86),
        'rope': make_material('Rize_Rope', '#b59a6e', roughness=0.85),
        'lantern_glow': make_material('Rize_LanternGlow', '#ffd580', roughness=0.35,
                                      emission_hex='#ffbe55', emission_strength=2.2),
        # Double-sided bunting flags
        'flag_emerald': make_material('Flag_Emerald', '#2e7d52', roughness=0.65, double_sided=True),
        'flag_crimson': make_material('Flag_Crimson', '#c84232', roughness=0.62, double_sided=True),
        'flag_marigold': make_material('Flag_Marigold', '#e5ab3c', roughness=0.60, double_sided=True),
        'flag_ivory': make_material('Flag_Ivory', '#f2e6c8', roughness=0.68, double_sided=True),
        # Airliner materials
        'ivory': make_material('Airliner_Ivory', '#efe8d8', roughness=0.38, metallic=0.04),
        'rize_teal': make_material('Airliner_RizeTeal', '#1f6b56', roughness=0.34, metallic=0.10),
        'airliner_gold': make_material('Airliner_Gold', '#d9a145', roughness=0.28, metallic=0.78),
        'dark_metal': make_material('Airliner_DarkMetal', '#23282c', roughness=0.38, metallic=0.65),
        'window_glow': make_material('Airliner_WindowGlow', '#ffd88a', roughness=0.18,
                                     emission_hex='#ffcc66', emission_strength=2.0),
        # Pointer enamel
        'crimson_enamel': make_material('Pointer_CrimsonEnamel', '#b83228', roughness=0.24, metallic=0.15),
    }

    # 8 Chance Wheel pie wedge colors
    wedge_colors = [
        '#2e7d52',  # 0: tea-emerald
        '#b83c2e',  # 1: crimson
        '#d99d3b',  # 2: amber-gold
        '#356b82',  # 3: slate-blue
        '#6b4578',  # 4: plum
        '#bf6836',  # 5: copper
        '#266664',  # 6: deep teal
        '#dfd0ae',  # 7: warm ivory
    ]
    for i, hx in enumerate(wedge_colors):
        mats[f'wedge_{i}'] = make_material(f'Wheel_Wedge_{i}', hx, roughness=0.45)

    # Build the 4 named top-level objects
    obj_fest = build_festival_sus(mats)
    obj_ucak = build_rize_ucak(mats)
    obj_teker = build_sans_cark_teker(mats)
    obj_ibre = build_sans_cark_ibresi(mats)

    bpy.context.view_layer.update()

    print("=== Rize Turu: ozel_sus.glb Geometry Report ===")
    for obj in (obj_fest, obj_ucak, obj_teker, obj_ibre):
        inspect_object(obj)

    # Verify festival_sus center clearance ([-0.38, +0.38] open)
    center_violations = 0
    for v in obj_fest.data.vertices:
        gv = blender_to_gltf(obj_fest.matrix_world @ v.co)
        if abs(gv.x) < 0.38 and abs(gv.z) < 0.38:
            center_violations += 1
    print(f"\nfestival_sus center [-0.38, +0.38] vertex violations: {center_violations}")

    # Export all 4 top-level objects to GLB (Y-up)
    bpy.ops.object.select_all(action='DESELECT')
    for obj in (obj_fest, obj_ucak, obj_teker, obj_ibre):
        obj.select_set(True)

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_PATH,
        export_format='GLB',
        export_yup=True,
        use_selection=True,
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',
    )

    verify_glb(OUT_PATH)


if __name__ == '__main__':
    main()
