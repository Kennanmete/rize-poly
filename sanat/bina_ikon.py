# Rize Turu tahta mulk binalari icin seffaf arka planli izometrik UI ikonlari (256x256 PNG)
# Kullanim: blender --background --python sanat/bina_ikon.py

import bpy
import os
import math
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_DIR = os.path.dirname(SCRIPT_DIR)
GLB_PATH = os.path.join(PROJECT_DIR, 'public', 'models', 'tahta_bina.glb')
OUT_DIR = os.path.join(PROJECT_DIR, 'public', 'doku')

TARGETS = [
    ('tb_arsa', 'bina_0.png'),
    ('tb_ev1', 'bina_1.png'),
    ('tb_ev2', 'bina_2.png'),
    ('tb_konak', 'bina_3.png'),
    ('tb_otel', 'bina_4.png'),
]


def hex_to_linear_rgba(hex_str):
    h = hex_str.lstrip('#')
    rgb = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
    return (lin[0], lin[1], lin[2], 1.0)


def setup_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    S = bpy.context.scene

    # Cycles + GPU (OPTIX)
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
    S.cycles.use_denoising = True
    if device_used.startswith('GPU'):
        try:
            S.cycles.denoiser = 'OPTIX'
        except Exception:
            pass
    S.cycles.max_bounces = 6
    S.cycles.diffuse_bounces = 3
    S.cycles.glossy_bounces = 3
    S.cycles.transparent_max_bounces = 4

    # Resolution & transparent PNG output
    S.render.resolution_x = 256
    S.render.resolution_y = 256
    S.render.resolution_percentage = 100
    S.render.film_transparent = True
    S.render.image_settings.file_format = 'PNG'
    S.render.image_settings.color_mode = 'RGBA'
    S.render.image_settings.color_depth = '8'
    S.render.image_settings.compression = 15

    # Color management (crisp studio look)
    try:
        S.view_settings.view_transform = 'AgX'
        S.view_settings.look = 'AgX - Medium High Contrast'
    except Exception:
        S.view_settings.view_transform = 'Standard'
    S.view_settings.exposure = 0.15

    # Soft studio sky ambient world (invisible due to film_transparent)
    world = bpy.data.worlds.new('IconWorld')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    if bg is not None:
        bg.inputs['Color'].default_value = (0.76, 0.84, 0.94, 1.0)
        bg.inputs['Strength'].default_value = 0.42
    S.world = world

    print(f'[SETUP] engine=CYCLES device={device_used} samples={S.cycles.samples} res=256x256 transparent=True')
    return S


def add_sun(name, direction_from, color, energy, angle_deg):
    light_data = bpy.data.lights.new(name=name, type='SUN')
    light_data.color = color
    light_data.energy = energy
    light_data.angle = math.radians(angle_deg)
    light_obj = bpy.data.objects.new(name=name, object_data=light_data)
    bpy.context.collection.objects.link(light_obj)
    # Point sun along -direction_from
    vec = (-Vector(direction_from)).normalized()
    light_obj.rotation_euler = vec.to_track_quat('-Z', 'Y').to_euler()
    return light_obj


def setup_lights():
    # 3-point studio lighting for miniature collectibles
    # Warm key from front-left-above
    add_sun('KeyLight', direction_from=(-0.25, -1.15, 1.25), color=(1.0, 0.93, 0.82), energy=3.5, angle_deg=16.0)
    # Cool sky fill from right-front
    add_sun('FillLight', direction_from=(1.35, -0.35, 0.75), color=(0.72, 0.86, 1.0), energy=1.15, angle_deg=42.0)
    # Subtle warm rim from back-left-above
    add_sun('RimLight', direction_from=(-0.95, 1.15, 0.85), color=(1.0, 0.96, 0.88), energy=1.35, angle_deg=22.0)


def setup_camera(scene):
    cam_data = bpy.data.cameras.new('IsoCam')
    cam_data.type = 'ORTHO'
    cam_data.clip_start = 0.1
    cam_data.clip_end = 250.0
    cam_obj = bpy.data.objects.new('IsoCam', cam_data)
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj
    return cam_obj


def find_color_attr_name(objs):
    for obj in objs:
        if obj.type == 'MESH' and obj.data and len(obj.data.color_attributes) > 0:
            # Prefer COLOR_0 or Color or Col if present
            names = [ca.name for ca in obj.data.color_attributes]
            for pref in ('COLOR_0', 'Color', 'Col'):
                if pref in names:
                    return pref
            return names[0]
    return 'COLOR_0'


def configure_materials(objs):
    attr_name = find_color_attr_name(objs)
    print(f'[MAT] Using vertex color attribute: {attr_name}')

    cati_tint = hex_to_linear_rgba('#c94738')
    sicak_col = hex_to_linear_rgba('#ffd478')

    seen = set()
    for obj in objs:
        if obj.type != 'MESH' or not obj.data:
            continue
        for mat in obj.data.materials:
            if mat is None or mat.name in seen:
                continue
            seen.add(mat.name)

            mat.use_nodes = True
            nt = mat.node_tree
            nt.nodes.clear()

            out = nt.nodes.new('ShaderNodeOutputMaterial')
            out.location = (420, 0)

            bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
            bsdf.location = (120, 0)
            nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])

            vcol = nt.nodes.new('ShaderNodeVertexColor')
            vcol.layer_name = attr_name
            vcol.location = (-380, 120)

            base_name = mat.name.split('.')[0].lower()

            if base_name == 'cati':
                # Multiply baked AO vertex color by rich Karadeniz terracotta-crimson #c94738
                mix = nt.nodes.new('ShaderNodeMix')
                mix.data_type = 'RGBA'
                mix.blend_type = 'MULTIPLY'
                mix.inputs['Factor'].default_value = 1.0
                mix.inputs[7].default_value = cati_tint  # B socket for RGBA
                mix.location = (-120, 120)
                nt.links.new(vcol.outputs['Color'], mix.inputs[6])  # A socket for RGBA
                nt.links.new(mix.outputs[2], bsdf.inputs['Base Color'])  # Result socket for RGBA
                bsdf.inputs['Roughness'].default_value = 0.68
                if 'Specular IOR Level' in bsdf.inputs:
                    bsdf.inputs['Specular IOR Level'].default_value = 0.42
                print(f'[MAT] Configured cati ({mat.name}) -> #c94738 * {attr_name}')

            elif base_name == 'sicak':
                # Warm amber glowing windows
                bsdf.inputs['Base Color'].default_value = sicak_col
                bsdf.inputs['Roughness'].default_value = 0.22
                if 'Emission Color' in bsdf.inputs:
                    bsdf.inputs['Emission Color'].default_value = sicak_col
                if 'Emission Strength' in bsdf.inputs:
                    bsdf.inputs['Emission Strength'].default_value = 2.5
                print(f'[MAT] Configured sicak ({mat.name}) -> #ffd478 emission=2.5')

            else:
                # detay and any other material: wire vertex color directly to Base Color
                nt.links.new(vcol.outputs['Color'], bsdf.inputs['Base Color'])
                bsdf.inputs['Roughness'].default_value = 0.78
                if 'Specular IOR Level' in bsdf.inputs:
                    bsdf.inputs['Specular IOR Level'].default_value = 0.35
                print(f'[MAT] Configured {mat.name} -> {attr_name}')


def collect_hierarchy_meshes(root_obj):
    meshes = []
    stack = [root_obj]
    while stack:
        o = stack.pop()
        if o.type == 'MESH':
            meshes.append(o)
        stack.extend(o.children)
    return meshes


def frame_camera_for_meshes(cam_obj, meshes, view_dir_tuple=(1.0, -1.0, 0.85), padding=0.14):
    view_dir = Vector(view_dir_tuple).normalized()
    rot_quat = (-view_dir).to_track_quat('-Z', 'Y')
    rot_mat = rot_quat.to_matrix()

    right = rot_mat @ Vector((1.0, 0.0, 0.0))
    up = rot_mat @ Vector((0.0, 1.0, 0.0))

    u_min = float('inf')
    u_max = float('-inf')
    v_min = float('inf')
    v_max = float('-inf')
    w_sum = 0.0
    count = 0

    for obj in meshes:
        mw = obj.matrix_world
        for vert in obj.data.vertices:
            p = mw @ vert.co
            u = p.dot(right)
            v = p.dot(up)
            w = p.dot(view_dir)
            if u < u_min:
                u_min = u
            if u > u_max:
                u_max = u
            if v < v_min:
                v_min = v
            if v > v_max:
                v_max = v
            w_sum += w
            count += 1

    u_mid = 0.5 * (u_min + u_max)
    v_mid = 0.5 * (v_min + v_max)
    w_mid = w_sum / max(count, 1)

    span = max(u_max - u_min, v_max - v_min)
    target = right * u_mid + up * v_mid + view_dir * w_mid

    cam_obj.location = target + view_dir * 60.0
    cam_obj.rotation_euler = rot_quat.to_euler()
    # ~14% total padding (span fills ~86% of frame, ~7% margin per side)
    cam_obj.data.ortho_scale = span / (1.0 - padding)


def main():
    scene = setup_scene()
    setup_lights()
    cam_obj = setup_camera(scene)

    assert os.path.exists(GLB_PATH), f'GLB not found: {GLB_PATH}'
    bpy.ops.import_scene.gltf(filepath=GLB_PATH)

    all_meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    print(f'[IMPORT] Loaded {len(all_meshes)} mesh(es): {[o.name for o in all_meshes]}')
    configure_materials(all_meshes)

    # Hide all imported meshes initially
    for o in all_meshes:
        o.hide_render = True
        o.hide_viewport = True

    os.makedirs(OUT_DIR, exist_ok=True)

    for obj_name, out_filename in TARGETS:
        root = bpy.data.objects.get(obj_name)
        assert root is not None, f'Object "{obj_name}" not found in {GLB_PATH}'
        target_meshes = collect_hierarchy_meshes(root)
        assert target_meshes, f'No meshes under "{obj_name}"'

        for o in target_meshes:
            o.hide_render = False
            o.hide_viewport = False

        bpy.context.view_layer.update()
        frame_camera_for_meshes(cam_obj, target_meshes, view_dir_tuple=(1.0, -1.0, 0.85), padding=0.14)

        out_path = os.path.join(OUT_DIR, out_filename)
        scene.render.filepath = out_path
        bpy.ops.render.render(write_still=True)

        size_bytes = os.path.getsize(out_path)
        print(f'[RENDER] {obj_name:10s} -> {out_path} ({size_bytes} bytes, ortho={cam_obj.data.ortho_scale:.2f})')

        for o in target_meshes:
            o.hide_render = True
            o.hide_viewport = True


if __name__ == '__main__':
    main()
