# Rize Turu — Blender 5.3 ile 3D Rize Çay Yaprağı Sprite Sheet (2x2) + FBM Kaçkar Sisi Dokusu
# Kullanım:
#   blender -b --factory-startup --python sanat/sans_sis_yaprak.py -- public/doku/cay_yaprak_sheet.png public/doku/kackar_sis.png

import bpy
import bmesh
import math
import sys
import numpy as np
from mathutils import Vector, Euler, noise

argv = sys.argv
out_yaprak = argv[argv.index("--") + 1]
out_sis = argv[argv.index("--") + 2]

# ---------- 1) Blender 5.3 ile 3D Rize Çay Yaprakları (2x2 stüdyo ızgarası) ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE"
scene.render.resolution_x = 512
scene.render.resolution_y = 512
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Punchy"
scene.view_settings.exposure = 0.25

# Yumuşak koyu dünya ortam ışığı
world = bpy.data.worlds.new("RizeStudyo")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
if bg:
    bg.inputs[0].default_value = (0.18, 0.24, 0.22, 1.0)
    bg.inputs[1].default_value = 0.85

# Üstten ortografik kamera (tam 2x2 hücre: -2..+2 X ve -2..+2 Y)
cam_data = bpy.data.cameras.new("Kam")
cam_data.type = "ORTHO"
cam_data.ortho_scale = 4.0
cam_obj = bpy.data.objects.new("Kam", cam_data)
cam_obj.location = (0.0, 0.0, 6.0)
cam_obj.rotation_euler = (0.0, 0.0, 0.0)
scene.collection.objects.link(cam_obj)
scene.camera = cam_obj

# 3 noktalı sıcak stüdyo ışığı (yaprak damarları + parlak üst yüzey + sıcak kenar ışığı)
def isik_ekle(ad, tip, konum, rot, enerji, renk, boyut=3.0):
    ld = bpy.data.lights.new(ad, type=tip)
    ld.energy = enerji
    ld.color = renk
    if tip == "AREA":
        ld.size = boyut
    lo = bpy.data.objects.new(ad, ld)
    lo.location = konum
    lo.rotation_euler = rot
    scene.collection.objects.link(lo)

isik_ekle("Ana", "AREA", (-2.2, 2.4, 4.5), (math.radians(-28), math.radians(-26), 0), 260, (1.0, 0.96, 0.86), 4.5)
isik_ekle("Dolgu", "AREA", (2.8, -1.8, 3.2), (math.radians(24), math.radians(38), 0), 95, (0.72, 0.90, 0.88), 4.0)
isik_ekle("Rim", "AREA", (0.2, -3.2, 1.8), (math.radians(62), 0, 0), 140, (1.0, 0.90, 0.68), 5.0)

def yaprak_malzeme(ad, ana_renk, uc_renk, puruz=0.32, parlak=0.45):
    mat = bpy.data.materials.new(ad)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = puruz
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = parlak
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.28
        bsdf.inputs["Coat Roughness"].default_value = 0.22

    # UV boyunca sap -> yaprak ucu renk geçişi + ince damar kabartması
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.08
    ramp.color_ramp.elements[0].color = (*ana_renk, 1.0)
    ramp.color_ramp.elements[1].position = 0.88
    ramp.color_ramp.elements[1].color = (*uc_renk, 1.0)

    # İnce organik doku bump
    noi = nt.nodes.new("ShaderNodeTexNoise")
    noi.inputs["Scale"].default_value = 18.0
    noi.inputs["Detail"].default_value = 6.0
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.14
    bump.inputs["Distance"].default_value = 0.02

    nt.links.new(tc.outputs["UV"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Y"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tc.outputs["Object"], noi.inputs["Vector"])
    nt.links.new(noi.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat

def cay_yapragi_mesh(ad, boy=1.35, en=0.52, kavis=0.14, burgu=0.18, dis_say=14, mat=None):
    """Gerçek Camellia sinensis (Rize çayı) biçimli: tırtıklı kenarlı, orta damarlı, hafif kıvrık yaprak."""
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    dilim = 26
    satirlar = []
    for i in range(dilim + 1):
        t = i / dilim  # 0: sap dibi, 1: sivri uç
        # Eliptik-mızraksı yaprak profili
        gen = math.sin(t * math.pi) ** 0.78
        if t < 0.14:
            gen *= (t / 0.14) ** 0.65
        # Rize çay yaprağının ince testere dişli (serrated) kenarı (ortadan uca)
        if 0.18 < t < 0.94:
            dis = 0.055 * (0.5 + 0.5 * math.sin(t * dis_say * math.pi * 2.0))
        else:
            dis = 0.0
        w = en * (gen + dis * gen)

        y = (t - 0.5) * boy
        # Doğal uzunlamasına kavis + hafif burgu
        z_kavis = -kavis * ((t - 0.45) ** 2) * 2.2
        burgu_aci = burgu * (t - 0.5)

        # 5 enine nokta: sol kenar, sol orta, orta damar (V çukuru), sağ orta, sağ kenar
        en_oranlar = (-1.0, -0.48, 0.0, 0.48, 1.0)
        z_ofset = (0.045, 0.022, -0.024, 0.022, 0.045)
        satir = []
        for u_idx, (eo, zo) in enumerate(zip(en_oranlar, z_ofset)):
            x0 = eo * w
            z0 = z_kavis + zo * (0.35 + 0.65 * gen)
            # Yan damar dalgası
            if abs(eo) > 0.1 and 0.12 < t < 0.92:
                z0 += 0.008 * math.sin((t * 14.0 - abs(eo) * 2.2) * math.pi)
            # Burgu uygula
            cb, sb = math.cos(burgu_aci), math.sin(burgu_aci)
            xr = x0 * cb - z0 * sb
            zr = x0 * sb + z0 * cb
            v = bm.verts.new((xr, y, zr))
            satir.append((v, (eo + 1.0) * 0.5, t))
        satirlar.append(satir)

    for i in range(dilim):
        for j in range(4):
            v0, u0, t0 = satirlar[i][j]
            v1, u1, t1 = satirlar[i][j + 1]
            v2, u2, t2 = satirlar[i + 1][j + 1]
            v3, u3, t3 = satirlar[i + 1][j]
            try:
                f = bm.faces.new((v0, v1, v2, v3))
                f.smooth = True
                for loop, (uu, tt) in zip(f.loops, ((u0, t0), (u1, t1), (u2, t2), (u3, t3))):
                    loop[uv_layer].uv = (uu, tt)
            except ValueError:
                pass

    # Kısa sap (petiole)
    sap_ust = satirlar[0][2][0].co
    for k in range(4):
        z0 = sap_ust.z - 0.015
        y0 = sap_ust.y - k * 0.055
        y1 = y0 - 0.055
        v0 = bm.verts.new((-0.024, y0, z0))
        v1 = bm.verts.new((0.024, y0, z0))
        v2 = bm.verts.new((0.020, y1, z0 - 0.01))
        v3 = bm.verts.new((-0.020, y1, z0 - 0.01))
        try:
            f = bm.faces.new((v0, v1, v2, v3))
            f.smooth = True
            for loop in f.loops:
                loop[uv_layer].uv = (0.5, 0.02)
        except ValueError:
            pass

    me = bpy.data.meshes.new(ad)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(ad, me)
    if mat:
        obj.data.materials.append(mat)
    scene.collection.objects.link(obj)
    return obj

mat_olgun = yaprak_malzeme("CayOlgun", (0.045, 0.16, 0.065), (0.11, 0.30, 0.10), puruz=0.26, parlak=0.58)
mat_filiz = yaprak_malzeme("CayFiliz", (0.11, 0.28, 0.08), (0.28, 0.52, 0.14), puruz=0.30, parlak=0.52)
mat_tomur = yaprak_malzeme("CayTomurcuk", (0.22, 0.42, 0.14), (0.52, 0.68, 0.36), puruz=0.38, parlak=0.40)
mat_altin = yaprak_malzeme("CayAltin", (0.16, 0.22, 0.06), (0.55, 0.38, 0.10), puruz=0.34, parlak=0.48)

# Hücre (0,0) Sol-Üst: Olgun parlak koyu Rize çay yaprağı
y1 = cay_yapragi_mesh("Yaprak1", boy=1.42, en=0.50, kavis=0.14, burgu=0.22, mat=mat_olgun)
y1.location = (-1.0, 1.0, 0.0)
y1.rotation_euler = Euler((math.radians(10), math.radians(-12), math.radians(-24)), "XYZ")

# Hücre (1,0) Sağ-Üst: Taze bahar filizi yaprağı
y2 = cay_yapragi_mesh("Yaprak2", boy=1.32, en=0.44, kavis=0.18, burgu=-0.28, mat=mat_filiz)
y2.location = (1.0, 1.0, 0.0)
y2.rotation_euler = Euler((math.radians(-8), math.radians(14), math.radians(28)), "XYZ")

# Hücre (0,1) Sol-Alt: İkonik Rize "2 yaprak + 1 tomurcuk" filizi!
y3a = cay_yapragi_mesh("FilizSol", boy=0.95, en=0.34, kavis=0.12, burgu=0.16, mat=mat_filiz)
y3a.location = (-1.24, -0.96, 0.02)
y3a.rotation_euler = Euler((math.radians(8), math.radians(-8), math.radians(38)), "XYZ")

y3b = cay_yapragi_mesh("FilizSag", boy=0.92, en=0.33, kavis=0.12, burgu=-0.16, mat=mat_olgun)
y3b.location = (-0.76, -0.98, 0.0)
y3b.rotation_euler = Euler((math.radians(6), math.radians(10), math.radians(-42)), "XYZ")

y3c = cay_yapragi_mesh("Tomurcuk", boy=0.82, en=0.17, kavis=0.06, burgu=0.05, dis_say=8, mat=mat_tomur)
y3c.location = (-1.0, -0.82, 0.06)
y3c.rotation_euler = Euler((math.radians(4), 0.0, math.radians(-4)), "XYZ")

# Hücre (1,1) Sağ-Alt: Sıcak altın-amber uçlu çay yaprağı
y4 = cay_yapragi_mesh("Yaprak4", boy=1.38, en=0.48, kavis=0.16, burgu=0.25, mat=mat_altin)
y4.location = (1.0, -1.0, 0.0)
y4.rotation_euler = Euler((math.radians(12), math.radians(10), math.radians(-18)), "XYZ")

scene.render.filepath = out_yaprak
bpy.ops.render.render(write_still=True)
print("YAPRAK_RENDER_OK:", out_yaprak)

# ---------- 2) Organik FBM Kaçkar Sisi Bulut Sprite Sheet (512x512, 2x2) ----------
S = 512
H = S // 2
img_arr = np.zeros((S, S, 4), dtype=np.float32)

seeds = [(1.3, 4.7), (9.2, 2.1), (5.8, 11.4), (14.6, 8.3)]
for idx, (ox, oy) in enumerate(seeds):
    gx = (idx % 2) * H
    gy = (idx // 2) * H
    for py in range(H):
        ny = (py / (H - 1)) * 2.0 - 1.0
        for px in range(H):
            nx = (px / (H - 1)) * 2.0 - 1.0
            dist = math.hypot(nx, ny)
            if dist >= 1.0:
                continue
            # Yumuşak radyal maske
            rad = (1.0 - dist * dist) ** 1.65
            # Çok katmanlı FBM gürültüsü + hafif kıvrımlı domain warping
            p = Vector((nx * 2.1 + ox, ny * 2.1 + oy, idx * 1.7))
            wx = noise.noise(p + Vector((3.1, 1.4, 0.0))) * 0.55
            wy = noise.noise(p + Vector((1.7, 5.2, 0.0))) * 0.55
            q = Vector((p.x + wx, p.y + wy, p.z))
            f = (
                0.54 * (noise.noise(q) * 0.5 + 0.5)
                + 0.28 * (noise.noise(q * 2.15) * 0.5 + 0.5)
                + 0.13 * (noise.noise(q * 4.35) * 0.5 + 0.5)
                + 0.05 * (noise.noise(q * 8.6) * 0.5 + 0.5)
            )
            alfa = max(0.0, min(1.0, rad * (0.28 + 1.05 * f)))
            # Sıcak-serin Kaçkar sis tonlaması (üstte hafif aydınlık, altta yumuşak gölge)
            isik = 0.86 + 0.14 * max(0.0, min(1.0, (0.6 - ny * 0.5) * f * 1.4))
            img_arr[gy + py, gx + px, 0] = 0.88 * isik
            img_arr[gy + py, gx + px, 1] = 0.93 * isik
            img_arr[gy + py, gx + px, 2] = 0.92 * isik
            img_arr[gy + py, gx + px, 3] = alfa

bl_img = bpy.data.images.new("KackarSis", width=S, height=S, alpha=True)
bl_img.pixels.foreach_set(img_arr.ravel())
bl_img.filepath_raw = out_sis
bl_img.file_format = "PNG"
bl_img.save()
print("SIS_RENDER_OK:", out_sis)
