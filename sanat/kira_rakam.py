# Rize Turu - Sculpted Cast-Brass & Ivory-Enamel 3D Typography Digits
# (r_0..r_9, r_nokta)
# Kullanim:
#   "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --python sanat/kira_rakam.py
# Cikti:
#   public/models/kira_rakam.glb

import bpy
import bmesh
import math
import os
import json
import struct
from mathutils import Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_DIR = os.path.dirname(SCRIPT_DIR)
OUT_PATH = os.path.join(PROJECT_DIR, 'public', 'models', 'kira_rakam.glb')

FONT_CANDIDATES = [
    'georgiab.ttf',
    'constanb.ttf',
    'timesbd.ttf',
    'seguibl.ttf',
    'arialbd.ttf',
]

GLYPHS = [
    ('r_0', '0'),
    ('r_1', '1'),
    ('r_2', '2'),
    ('r_3', '3'),
    ('r_4', '4'),
    ('r_5', '5'),
    ('r_6', '6'),
    ('r_7', '7'),
    ('r_8', '8'),
    ('r_9', '9'),
    ('r_nokta', '.'),
]

# Font extrusion & bevel parameters
FONT_SIZE = 1.0
FONT_EXTRUDE = 0.11
FONT_BEVEL_DEPTH = 0.020
FONT_BEVEL_RES = 2
FONT_RES_U = 6

# Dual-material normal threshold & sharp edge angle
FACE_NORMAL_Z_THRESHOLD = 0.88
SHARP_ANGLE_RAD = math.radians(38.0)


def hex_to_linear_rgba(hex_str: str):
    h = hex_str.lstrip('#')
    rgb = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
    return (lin[0], lin[1], lin[2], 1.0)


def make_material(name: str, hex_color: str, metallic: float, roughness: float, specular: float = 0.5):
    mat = bpy.data.materials.new(name=name)
    if mat.node_tree is None:
        mat.use_nodes = True
    mat.use_backface_culling = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    if bsdf is not None:
        bsdf.inputs['Base Color'].default_value = hex_to_linear_rgba(hex_color)
        bsdf.inputs['Metallic'].default_value = metallic
        bsdf.inputs['Roughness'].default_value = roughness
        if 'Specular IOR Level' in bsdf.inputs:
            bsdf.inputs['Specular IOR Level'].default_value = specular
    return mat


def find_font_path() -> str:
    fonts_dir = r'C:\Windows\Fonts'
    for fname in FONT_CANDIDATES:
        candidate = os.path.join(fonts_dir, fname)
        if os.path.isfile(candidate):
            return candidate
    raise FileNotFoundError(
        f'None of the candidate fonts {FONT_CANDIDATES} were found in {fonts_dir}'
    )


def create_raw_glyph_mesh(name: str, char: str, vfont):
    """Create a FONT curve object for `char` and convert it to a raw MESH in Blender XY plane."""
    font_curve = bpy.data.curves.new(name=f'{name}_curve', type='FONT')
    font_curve.body = char
    font_curve.font = vfont
    font_curve.size = FONT_SIZE
    font_curve.extrude = FONT_EXTRUDE
    font_curve.bevel_depth = FONT_BEVEL_DEPTH
    font_curve.bevel_resolution = FONT_BEVEL_RES
    font_curve.resolution_u = FONT_RES_U
    font_curve.align_x = 'CENTER'
    font_curve.align_y = 'BOTTOM'

    obj = bpy.data.objects.new(name=name, object_data=font_curve)
    bpy.context.collection.objects.link(obj)

    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target='MESH')

    obj.data.name = name
    return obj


def measure_xy_bounds(obj):
    """Return (min_x, max_x, min_y, max_y, min_z, max_z) in local mesh coordinates."""
    verts = obj.data.vertices
    if not verts:
        raise ValueError(f'Mesh {obj.name} has 0 vertices!')
    xs = [v.co.x for v in verts]
    ys = [v.co.y for v in verts]
    zs = [v.co.z for v in verts]
    return min(xs), max(xs), min(ys), max(ys), min(zs), max(zs)


def process_glyph_mesh(obj, scale_factor: float, mat_on, mat_yan):
    """
    1. Merge tiny duplicate seam vertices so bevel normals flow cleanly.
    2. Split materials in XY plane (front/back |nz| > 0.88 -> slot 0, side/bevel -> slot 1).
    3. Apply uniform scale_factor, position so min_y=0, center_x=0, center_z=0 (in glTF Y-up).
    4. Rotate +90 deg around X so Blender Z-up exports to glTF Y-up upright in XY facing +Z.
    5. Apply smooth shading with sharp edges where dihedral angle > 38 deg.
    """
    mesh = obj.data
    mesh.materials.clear()
    mesh.materials.append(mat_on)   # Slot 0: rakam_on
    mesh.materials.append(mat_yan)  # Slot 1: rakam_yan

    bm = bmesh.new()
    bm.from_mesh(mesh)

    # Clean up duplicate vertices at curve-to-mesh bevel seams without collapsing bevel geometry
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()

    # Assign dual materials while glyph is still flat in Blender XY plane (front/back normal = ±Z)
    face_on_count = 0
    face_yan_count = 0
    for f in bm.faces:
        f.smooth = True
        if abs(f.normal.z) > FACE_NORMAL_Z_THRESHOLD:
            f.material_index = 0
            face_on_count += 1
        else:
            f.material_index = 1
            face_yan_count += 1

    # Uniform scale in XY-plane space
    for v in bm.verts:
        v.co *= scale_factor

    # Compute scaled bounds in XY-plane space (X=width, Y=height, Z=depth)
    xs = [v.co.x for v in bm.verts]
    ys = [v.co.y for v in bm.verts]
    zs = [v.co.z for v in bm.verts]
    cx = 0.5 * (min(xs) + max(xs))
    min_y = min(ys)
    cz = 0.5 * (min(zs) + max(zs))

    # Shift so center_x = 0, min_y = 0, center_z = 0 (these become glTF X, Y, Z)
    offset = Vector((-cx, -min_y, -cz))
    # Rotate +90 deg around X: (gx, gy, gz) -> Blender (gx, -gz, gy)
    # With glTF export_yup=True: Blender (bx, by, bz) -> glTF (bx, bz, -by) = (gx, gy, gz)
    rot_x = Matrix.Rotation(math.pi * 0.5, 4, 'X')
    for v in bm.verts:
        v.co = rot_x @ (v.co + offset)

    bm.normal_update()

    # Smooth shading on bevels, crisp sharp edges where face angle > 38 deg
    for e in bm.edges:
        if len(e.link_faces) == 2:
            angle = e.calc_face_angle(0.0)
            e.smooth = angle <= SHARP_ANGLE_RAD
        else:
            e.smooth = False

    bm.to_mesh(mesh)
    bm.free()

    # Ensure identity object transform (all transforms baked cleanly into mesh)
    obj.location = (0.0, 0.0, 0.0)
    obj.rotation_euler = (0.0, 0.0, 0.0)
    obj.scale = (1.0, 1.0, 1.0)
    mesh.update()

    return face_on_count, face_yan_count


def verify_exported_glb(glb_path: str):
    """Read back GLB JSON chunk to verify exported node names, materials, and Y-up bounds."""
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

    print(f'\n[GLB] File: {glb_path} ({os.path.getsize(glb_path) / 1024.0:.1f} KB)')
    print(f'[GLB] Nodes ({len(nodes)}): {[n.get("name") for n in nodes]}')
    print(f'[GLB] Materials ({len(materials)}): {[m.get("name") for m in materials]}')

    assert len(nodes) == len(GLYPHS), f'Expected {len(GLYPHS)} nodes, got {len(nodes)}'
    for node in nodes:
        assert 'mesh' in node, f'Node {node.get("name")} missing mesh!'
        mesh = meshes[node['mesh']]
        pmin = [float('inf')] * 3
        pmax = [float('-inf')] * 3
        prim_mats = []
        for prim in mesh.get('primitives', []):
            assert 'NORMAL' in prim['attributes'], f'Node {node.get("name")} missing NORMAL!'
            pos_acc = accessors[prim['attributes']['POSITION']]
            for i in range(3):
                pmin[i] = min(pmin[i], pos_acc['min'][i])
                pmax[i] = max(pmax[i], pos_acc['max'][i])
            if 'material' in prim:
                prim_mats.append(materials[prim['material']]['name'])
        w = pmax[0] - pmin[0]
        h = pmax[1] - pmin[1]
        d = pmax[2] - pmin[2]
        cx = 0.5 * (pmin[0] + pmax[0])
        cz = 0.5 * (pmin[2] + pmax[2])
        print(
            f'[GLB] {node["name"]:8s} | W={w:.4f} H={h:.4f} D={d:.4f} | '
            f'min_y={pmin[1]:+.5f} cx={cx:+.5f} cz={cz:+.5f} | mats={prim_mats}'
        )
        assert abs(pmin[1]) < 1e-4, f'{node["name"]} min_y != 0 ({pmin[1]})'
        assert abs(cx) < 1e-4, f'{node["name"]} center_x != 0 ({cx})'
        assert abs(cz) < 1e-4, f'{node["name"]} center_z != 0 ({cz})'


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)

    font_path = find_font_path()
    print(f'[FONT] Using: {font_path}')
    vfont = bpy.data.fonts.load(font_path)

    # Create dual materials
    mat_on = make_material('rakam_on', '#f7e7c0', metallic=0.18, roughness=0.30, specular=0.55)
    mat_yan = make_material('rakam_yan', '#8c5a22', metallic=0.85, roughness=0.32, specular=0.60)

    # Step 1: Create all 11 raw meshes
    objects = []
    for name, char in GLYPHS:
        obj = create_raw_glyph_mesh(name, char, vfont)
        objects.append((name, char, obj))

    # Step 2: Compute uniform scale factor from '0' height so '0' has exact height 1.00m
    obj_0 = objects[0][2]
    _, _, min_y0, max_y0, _, _ = measure_xy_bounds(obj_0)
    h0 = max_y0 - min_y0
    scale_factor = 1.0 / h0
    print(f'[NORM] Reference "0" raw height = {h0:.5f}m -> uniform scale = {scale_factor:.6f}')

    # Step 3: Process each mesh and print stats
    print('\n[MESH SUMMARY (glTF Y-up dimensions)]')
    for name, char, obj in objects:
        face_on, face_yan = process_glyph_mesh(obj, scale_factor, mat_on, mat_yan)
        # In Blender Z-up after +90 X rot: X=width, Z=height, Y=depth
        min_x, max_x, min_y, max_y, min_z, max_z = measure_xy_bounds(obj)
        w = max_x - min_x
        h = max_z - min_z
        d = max_y - min_y
        vcount = len(obj.data.vertices)
        fcount = len(obj.data.polygons)
        slot_count = len(obj.data.materials)
        print(
            f'  {name:8s} ("{char}") | verts={vcount:5d} faces={fcount:5d} | '
            f'W={w:.4f}m H={h:.4f}m D={d:.4f}m | slots={slot_count} '
            f'(rakam_on={face_on}, rakam_yan={face_yan})'
        )
        assert vcount > 0 and fcount > 0, f'Empty mesh: {name}'
        assert face_on > 0 and face_yan > 0, f'Missing dual material faces on {name}'

    # Step 4: Select all 11 objects and export GLB
    bpy.ops.object.select_all(action='DESELECT')
    for _, _, obj in objects:
        obj.select_set(True)

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_PATH,
        export_format='GLB',
        export_yup=True,
        use_selection=True,
        export_materials='EXPORT',
        export_normals=True,
    )

    verify_exported_glb(OUT_PATH)
    print('\n[DONE] kira_rakam.glb exported and verified successfully.')


if __name__ == '__main__':
    main()
