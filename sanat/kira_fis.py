# Rize Turu - Kira Fisi (fis_kocan, fis_govde) ve Ahsap Damga (fis_damga) 3D Model Ureticisi
# Kullanim:
#   "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --python sanat/kira_fis.py
# Cikti:
#   public/models/kira_fis.glb

import bpy
import bmesh
import math
import os
import json
import struct
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_DIR = os.path.dirname(SCRIPT_DIR)
OUT_PATH = os.path.join(PROJECT_DIR, 'public', 'models', 'kira_fis.glb')

# ---------------------------------------------------------------------------
# Receipt Geometry Constants (in final glTF Y-up space)
# ---------------------------------------------------------------------------
RECEIPT_W = 2.40          # x in [-1.20, +1.20]
RECEIPT_H = 2.70          # y in [-1.35, +1.35]
HALF_W = RECEIPT_W * 0.5  # 1.20
HALF_H = RECEIPT_H * 0.5  # 1.35

Y_TEAR_BASE = 0.62        # Center Y of interlocking sawtooth tear seam
TEAR_TEETH = 16           # 16 crisp triangular teeth across width
TEAR_AMP = 0.0375         # ±0.0375m => total tooth height 0.075m

EDGE_TEETH = 32           # 32 subtle receipt zig-zag teeth along top/bottom
EDGE_AMP = 0.045          # 0.045m zig-zag depth (kept within [-1.35, +1.35])

NX = 64                   # 64 columns (>= 48, 4 cols per tear tooth => exact alignment)
NY_KOCAN = 10             # 10 rows for upper stub
NY_GOVDE = 18             # 18 rows for lower body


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


def make_material(name: str, hex_color: str, roughness: float, metallic: float = 0.0,
                  double_sided: bool = False, specular: float = 0.5):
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
    return mat


# ---------------------------------------------------------------------------
# Receipt Edge / Seam Profile Functions (exact column alignment)
# ---------------------------------------------------------------------------
def y_tear_col(col: int) -> float:
    """16 crisp interlocking triangular sawtooth teeth across NX=64 columns.
    Period = 4 columns:
      col % 4 == 0 -> valley (-TEAR_AMP)
      col % 4 == 1 -> mid (0.0)
      col % 4 == 2 -> peak (+TEAR_AMP)
      col % 4 == 3 -> mid (0.0)
    """
    m = col % 4
    if m == 0:
        offset = -TEAR_AMP
    elif m == 2:
        offset = +TEAR_AMP
    else:
        offset = 0.0
    return Y_TEAR_BASE + offset


def y_top_col(col: int) -> float:
    """Top receipt zig-zag edge (amplitude 0.045m, tips at +1.35)."""
    return HALF_H if (col % 2 == 0) else (HALF_H - EDGE_AMP)


def y_bot_col(col: int) -> float:
    """Bottom receipt zig-zag edge (amplitude 0.045m, tips at -1.35)."""
    return -HALF_H if (col % 2 == 0) else (-HALF_H + EDGE_AMP)


def build_receipt_piece(name: str, ny: int, y_low_fn, y_high_fn, mat):
    """Build a clean high-density quad grid in the glTF XY plane (Z=0, facing +Z)."""
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new('UVMap')

    grid = []
    for r in range(ny + 1):
        t = r / float(ny)
        row_verts = []
        for c in range(NX + 1):
            gx = -HALF_W + (c / float(NX)) * RECEIPT_W
            y0 = y_low_fn(c)
            y1 = y_high_fn(c)
            gy = y0 + t * (y1 - y0)
            v = bm.verts.new(gltf_to_blender(gx, gy, 0.0))
            row_verts.append((v, gx, gy))
        grid.append(row_verts)

    bm.verts.ensure_lookup_table()

    for r in range(ny):
        for c in range(NX):
            v00, x00, y00 = grid[r][c]
            v10, x10, y10 = grid[r][c + 1]
            v11, x11, y11 = grid[r + 1][c + 1]
            v01, x01, y01 = grid[r + 1][c]
            # Winding: v00 -> v10 -> v11 -> v01 gives glTF normal (0, 0, +1)
            face = bm.faces.new((v00, v10, v11, v01))
            face.smooth = True
            face.material_index = 0
            coords = [(x00, y00), (x10, y10), (x11, y11), (x01, y01)]
            for loop, (gx, gy) in zip(face.loops, coords):
                u = (gx + HALF_W) / RECEIPT_W
                v_uv = (gy + HALF_H) / RECEIPT_H
                loop[uv_layer].uv = (u, v_uv)

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    mesh.update()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


# ---------------------------------------------------------------------------
# Classic Turkish Wooden-Handled Rubber Stamp (fis_damga)
# ---------------------------------------------------------------------------
def rounded_rect_ring(hx: float, hy: float, corner_r: float, segs_per_corner: int = 4):
    """Return CCW 2D points (gx, gy) of a rounded rectangle centered at (0, 0)."""
    r = min(corner_r, hx * 0.9, hy * 0.9)
    ix = hx - r
    iy = hy - r
    corners = [
        (ix, iy, 0.0, math.pi * 0.5),
        (-ix, iy, math.pi * 0.5, math.pi),
        (-ix, -iy, math.pi, math.pi * 1.5),
        (ix, -iy, math.pi * 1.5, math.pi * 2.0),
    ]
    pts = []
    for cx, cy, a0, a1 in corners:
        for i in range(segs_per_corner + 1):
            a = a0 + (a1 - a0) * (i / float(segs_per_corner))
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def add_lofted_rounded_prism(bm, uv_layer, profiles, mat_idx: int,
                             cap_bottom: bool = True, cap_top: bool = True,
                             segs_per_corner: int = 4, uv_scale: float = 1.0):
    """Loft a sequence of (hx, hy, corner_r, gz) rounded-rect rings along glTF +Z.
    Bottom cap faces -Z; top cap faces +Z; side walls face outward.
    """
    rings = []
    ring_xy = []
    for hx, hy, cr, gz in profiles:
        pts_2d = rounded_rect_ring(hx, hy, cr, segs_per_corner)
        verts = [bm.verts.new(gltf_to_blender(px, py, gz)) for (px, py) in pts_2d]
        rings.append((verts, gz))
        ring_xy.append(pts_2d)

    n = len(rings[0][0])

    # Side quads
    for k in range(len(rings) - 1):
        v_lo, z_lo = rings[k]
        v_hi, z_hi = rings[k + 1]
        for i in range(n):
            j = (i + 1) % n
            # Outward normal for CCW ring lofted along +Z: (lo_i, lo_j, hi_j, hi_i)
            f = bm.faces.new((v_lo[i], v_lo[j], v_hi[j], v_hi[i]))
            f.smooth = False
            f.material_index = mat_idx
            u0 = i / float(n)
            u1 = (i + 1) / float(n)
            v0 = z_lo * uv_scale
            v1 = z_hi * uv_scale
            for loop, uv in zip(f.loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
                loop[uv_layer].uv = uv

    # Bottom cap (facing -Z => reverse CCW order)
    if cap_bottom:
        v_bot, _ = rings[0]
        pts_bot = ring_xy[0]
        f = bm.faces.new(list(reversed(v_bot)))
        f.smooth = False
        f.material_index = mat_idx
        for loop, (px, py) in zip(f.loops, reversed(pts_bot)):
            loop[uv_layer].uv = (0.5 + px, 0.5 + py)

    # Top cap (facing +Z => CCW order)
    if cap_top:
        v_top, _ = rings[-1]
        pts_top = ring_xy[-1]
        f = bm.faces.new(v_top)
        f.smooth = False
        f.material_index = mat_idx
        for loop, (px, py) in zip(f.loops, pts_top):
            loop[uv_layer].uv = (0.5 + px, 0.5 + py)


def add_lathe_section(bm, uv_layer, profile, mat_idx: int, radial_segs: int = 32,
                      cap_bottom: bool = False, cap_top: bool = False, smooth: bool = True):
    """Build a revolved surface around the glTF Z axis from a list of (radius, gz).
    If the last point has radius == 0, it forms a clean triangle fan cap at the apex.
    """
    has_top_pole = (profile[-1][0] <= 1e-6)
    ring_pts = profile[:-1] if has_top_pole else profile

    rings = []
    for rad, gz in ring_pts:
        verts = []
        for s in range(radial_segs):
            ang = (2.0 * math.pi * s) / radial_segs
            gx = rad * math.cos(ang)
            gy = rad * math.sin(ang)
            verts.append(bm.verts.new(gltf_to_blender(gx, gy, gz)))
        rings.append((verts, rad, gz))

    # Side quads
    for k in range(len(rings) - 1):
        v_lo, _, z_lo = rings[k]
        v_hi, _, z_hi = rings[k + 1]
        for s in range(radial_segs):
            s_next = (s + 1) % radial_segs
            f = bm.faces.new((v_lo[s], v_lo[s_next], v_hi[s_next], v_hi[s]))
            f.smooth = smooth
            f.material_index = mat_idx
            u0 = s / float(radial_segs)
            u1 = (s + 1) / float(radial_segs)
            for loop, uv in zip(f.loops, [(u0, z_lo), (u1, z_lo), (u1, z_hi), (u0, z_hi)]):
                loop[uv_layer].uv = uv

    # Bottom cap (facing -Z)
    if cap_bottom and rings:
        v_bot, rad_bot, _ = rings[0]
        f = bm.faces.new(list(reversed(v_bot)))
        f.smooth = False
        f.material_index = mat_idx
        for idx, loop in enumerate(f.loops):
            ang = (2.0 * math.pi * (radial_segs - 1 - idx)) / radial_segs
            loop[uv_layer].uv = (0.5 + rad_bot * math.cos(ang), 0.5 + rad_bot * math.sin(ang))

    # Top pole fan (facing +Z)
    if has_top_pole and rings:
        top_z = profile[-1][1]
        pole = bm.verts.new(gltf_to_blender(0.0, 0.0, top_z))
        v_last, _, z_last = rings[-1]
        for s in range(radial_segs):
            s_next = (s + 1) % radial_segs
            f = bm.faces.new((v_last[s], v_last[s_next], pole))
            f.smooth = smooth
            f.material_index = mat_idx
            u0 = s / float(radial_segs)
            u1 = (s + 1) / float(radial_segs)
            for loop, uv in zip(f.loops, [(u0, z_last), (u1, z_last), (0.5 * (u0 + u1), top_z)]):
                loop[uv_layer].uv = uv
    elif cap_top and rings:
        v_top, rad_top, _ = rings[-1]
        f = bm.faces.new(v_top)
        f.smooth = False
        f.material_index = mat_idx
        for idx, loop in enumerate(f.loops):
            ang = (2.0 * math.pi * idx) / radial_segs
            loop[uv_layer].uv = (0.5 + rad_top * math.cos(ang), 0.5 + rad_top * math.sin(ang))


def build_damga(mat_ahsap, mat_pirinc, mat_kaucuk):
    """Build detailed stylized Turkish wooden-handled rubber stamp 'fis_damga'.
    - Centered at origin in XY
    - Flat crimson rubber stamp face at glTF z = 0.0 facing -Z
    - Base block 0.85m x 0.34m
    - Burnished brass ferrule ring
    - Turned walnut hardwood handle rising along glTF +Z
    """
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new('UVMap')

    # Material indices: 0 = damga_ahsap, 1 = damga_pirinc, 2 = damga_kaucuk
    IDX_AHSAP = 0
    IDX_PIRINC = 1
    IDX_KAUCUK = 2

    # 1. Crimson rubber stamp pad (z = 0.000 to z = 0.042)
    rubber_profiles = [
        (0.398, 0.143, 0.022, 0.000),  # Flat stamping face at z = 0.0 facing -Z
        (0.402, 0.147, 0.024, 0.005),  # Crisp micro-bevel
        (0.402, 0.147, 0.024, 0.028),  # Main ink pad body
        (0.412, 0.156, 0.028, 0.032),  # Cushion flange step
        (0.412, 0.156, 0.028, 0.042),  # Meets underside of wooden block
    ]
    add_lofted_rounded_prism(bm, uv_layer, rubber_profiles, IDX_KAUCUK,
                             cap_bottom=True, cap_top=True, segs_per_corner=4)

    # 2. Beveled rectangular walnut base block (0.85m x 0.34m => half-extents 0.425 x 0.170)
    block_profiles = [
        (0.417, 0.162, 0.032, 0.042),  # Bottom chamfer
        (0.425, 0.170, 0.035, 0.052),  # Full 0.85m x 0.34m footprint
        (0.425, 0.170, 0.035, 0.106),  # Straight side wall
        (0.405, 0.152, 0.032, 0.124),  # Upper chamfer shoulder
        (0.365, 0.126, 0.028, 0.142),  # Sloped top bevel
        (0.352, 0.118, 0.026, 0.148),  # Flat top crown
    ]
    add_lofted_rounded_prism(bm, uv_layer, block_profiles, IDX_AHSAP,
                             cap_bottom=True, cap_top=True, segs_per_corner=4)

    # 3. Circular wooden plinth seat on top of base block (z = 0.146 to z = 0.162)
    plinth_profile = [
        (0.116, 0.146),
        (0.112, 0.154),
        (0.105, 0.162),
    ]
    add_lathe_section(bm, uv_layer, plinth_profile, IDX_AHSAP,
                      radial_segs=32, cap_bottom=True, cap_top=True, smooth=True)

    # 4. Burnished brass ferrule ring (z = 0.158 to z = 0.218)
    ferrule_profile = [
        (0.105, 0.158),
        (0.109, 0.165),
        (0.104, 0.174),
        (0.107, 0.184),  # Central brass bead
        (0.101, 0.194),
        (0.096, 0.206),
        (0.090, 0.216),
        (0.086, 0.218),
    ]
    add_lathe_section(bm, uv_layer, ferrule_profile, IDX_PIRINC,
                      radial_segs=32, cap_bottom=True, cap_top=True, smooth=True)

    # 5. Turned walnut hardwood handle (z = 0.214 to z = 0.780)
    handle_profile = [
        (0.085, 0.214),  # Socket inside brass ferrule
        (0.092, 0.228),  # Flared collar
        (0.086, 0.246),
        (0.075, 0.262),  # Turned decorative groove
        (0.080, 0.276),  # Decorative bead ring
        (0.068, 0.294),
        (0.060, 0.330),  # Slim ergonomic waist
        (0.058, 0.372),
        (0.063, 0.415),
        (0.078, 0.465),  # Swell toward knob
        (0.104, 0.520),
        (0.125, 0.575),
        (0.136, 0.628),  # Widest knob belly
        (0.132, 0.676),
        (0.116, 0.718),
        (0.088, 0.748),
        (0.050, 0.769),
        (0.020, 0.777),
        (0.000, 0.780),  # Rounded knob apex
    ]
    add_lathe_section(bm, uv_layer, handle_profile, IDX_AHSAP,
                      radial_segs=32, cap_bottom=True, cap_top=False, smooth=True)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new('fis_damga')
    bm.to_mesh(mesh)
    bm.free()

    mesh.materials.append(mat_ahsap)
    mesh.materials.append(mat_pirinc)
    mesh.materials.append(mat_kaucuk)
    mesh.update()

    obj = bpy.data.objects.new('fis_damga', mesh)
    bpy.context.collection.objects.link(obj)
    return obj


# ---------------------------------------------------------------------------
# Verification Helpers
# ---------------------------------------------------------------------------
def inspect_mesh_object(obj):
    mesh = obj.data
    verts = mesh.vertices
    assert len(verts) > 0, f'{obj.name} has 0 vertices!'
    assert len(mesh.polygons) > 0, f'{obj.name} has 0 polygons!'

    gmin = [float('inf')] * 3
    gmax = [float('-inf')] * 3
    for v in verts:
        gv = blender_to_gltf(v.co)
        for i in range(3):
            assert not math.isnan(gv[i]) and not math.isinf(gv[i]), f'NaN/Inf in {obj.name}'
            if gv[i] < gmin[i]:
                gmin[i] = gv[i]
            if gv[i] > gmax[i]:
                gmax[i] = gv[i]

    uv_layer = mesh.uv_layers.active
    umin, umax = float('inf'), float('-inf')
    vmin, vmax = float('inf'), float('-inf')
    if uv_layer is not None:
        for d in uv_layer.data:
            u, v = d.uv.x, d.uv.y
            assert not math.isnan(u) and not math.isnan(v), f'NaN UV in {obj.name}'
            umin = min(umin, u)
            umax = max(umax, u)
            vmin = min(vmin, v)
            vmax = max(vmax, v)

    size = [gmax[i] - gmin[i] for i in range(3)]
    print(f'[MESH] {obj.name:10s} | verts={len(verts):4d} faces={len(mesh.polygons):4d} '
          f'mats={[m.name for m in mesh.materials]}')
    print(f'       glTF BBox  | X=[{gmin[0]:+.4f}, {gmax[0]:+.4f}] ({size[0]:.4f}m) '
          f'Y=[{gmin[1]:+.4f}, {gmax[1]:+.4f}] ({size[1]:.4f}m) '
          f'Z=[{gmin[2]:+.4f}, {gmax[2]:+.4f}] ({size[2]:.4f}m)')
    print(f'       UV Range   | U=[{umin:.4f}, {umax:.4f}] V=[{vmin:.4f}, {vmax:.4f}]')
    return gmin, gmax


def verify_seam_alignment(obj_kocan, obj_govde):
    """Verify exact 1:1 vertex alignment along the tear seam between fis_kocan and fis_govde."""
    k_seam = [blender_to_gltf(obj_kocan.data.vertices[c].co) for c in range(NX + 1)]
    g_offset = NY_GOVDE * (NX + 1)
    g_seam = [blender_to_gltf(obj_govde.data.vertices[g_offset + c].co) for c in range(NX + 1)]

    max_diff = 0.0
    for c in range(NX + 1):
        diff = (k_seam[c] - g_seam[c]).length
        if diff > max_diff:
            max_diff = diff

    y_vals = [p.y for p in k_seam]
    print(f'[SEAM] cols={NX + 1} (teeth={TEAR_TEETH}) | y_tear=[{min(y_vals):.4f}, {max(y_vals):.4f}] '
          f'(center={Y_TEAR_BASE:.4f}, tooth_h={max(y_vals) - min(y_vals):.4f}m) | max_gap={max_diff:.8f}m')
    assert max_diff < 1e-6, f'Seam mismatch: {max_diff}'


def verify_exported_glb(glb_path: str):
    """Read back the GLB JSON chunk to verify exported node names and Y-up accessor bounds."""
    with open(glb_path, 'rb') as f:
        magic, version, length = struct.unpack('<4sII', f.read(12))
        assert magic == b'glTF', f'Invalid GLB magic: {magic}'
        chunk_len, chunk_type = struct.unpack('<I4s', f.read(8))
        assert chunk_type == b'JSON'
        gltf = json.loads(f.read(chunk_len).decode('utf-8'))

    nodes = gltf.get('nodes', [])
    meshes = gltf.get('meshes', [])
    accessors = gltf.get('accessors', [])
    materials = gltf.get('materials', [])

    print(f'[GLB]  file={glb_path} ({os.path.getsize(glb_path) / 1024.0:.1f} KB)')
    print(f'[GLB]  nodes={[n.get("name") for n in nodes]} | materials={[m.get("name") for m in materials]}')
    for node in nodes:
        if 'mesh' not in node:
            continue
        mesh = meshes[node['mesh']]
        pmin = [float('inf')] * 3
        pmax = [float('-inf')] * 3
        for prim in mesh.get('primitives', []):
            pos_acc = accessors[prim['attributes']['POSITION']]
            for i in range(3):
                pmin[i] = min(pmin[i], pos_acc['min'][i])
                pmax[i] = max(pmax[i], pos_acc['max'][i])
        print(f'[GLB]  {node["name"]:10s} | Y-up min=({pmin[0]:+.4f}, {pmin[1]:+.4f}, {pmin[2]:+.4f}) '
              f'max=({pmax[0]:+.4f}, {pmax[1]:+.4f}, {pmax[2]:+.4f})')


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)

    # Materials
    mat_kagit = make_material('fis_kagit', '#f5eedc', roughness=0.86, metallic=0.0,
                              double_sided=True, specular=0.22)
    mat_ahsap = make_material('damga_ahsap', '#6b3f24', roughness=0.48, metallic=0.0,
                              double_sided=False, specular=0.45)
    mat_pirinc = make_material('damga_pirinc', '#c99b49', roughness=0.32, metallic=0.85,
                               double_sided=False, specular=0.55)
    mat_kaucuk = make_material('damga_kaucuk', '#8c1d18', roughness=0.72, metallic=0.0,
                               double_sided=False, specular=0.30)

    # Build 3 named top-level mesh objects
    obj_kocan = build_receipt_piece('fis_kocan', NY_KOCAN, y_tear_col, y_top_col, mat_kagit)
    obj_govde = build_receipt_piece('fis_govde', NY_GOVDE, y_bot_col, y_tear_col, mat_kagit)
    obj_damga = build_damga(mat_ahsap, mat_pirinc, mat_kaucuk)

    # Verify geometry & seam alignment in Blender before export
    inspect_mesh_object(obj_kocan)
    inspect_mesh_object(obj_govde)
    inspect_mesh_object(obj_damga)
    verify_seam_alignment(obj_kocan, obj_govde)

    # Select only our 3 objects and export GLB (Y-up)
    bpy.ops.object.select_all(action='DESELECT')
    for o in (obj_kocan, obj_govde, obj_damga):
        o.select_set(True)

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

    verify_exported_glb(OUT_PATH)


if __name__ == '__main__':
    main()
