# Tum 7 Koto animasyonunu (kasima, tesbih, cay, telefon, gozluk, sevinme, eyvah) + on_gozluk.png
# %100 birebir piyon.png tabanina (ayni gomlek, tisort, pantolon, ayakkabi, sifir renk farki) birlestirir!
import os
import numpy as np
from PIL import Image
from scipy import ndimage

BRAIN = r"C:\Users\kenan\.gemini\antigravity\brain\be86e000-4a64-496a-9d10-ededd8b5f9e7"
REF = r"C:\Users\kenan\Desktop\rizepoly\rize-deneme\src\v3\koto\piyon.png"
OUT = r"C:\Users\kenan\Desktop\rizepoly\rize-deneme\src\v3\koto"

OUT_W, OUT_H = 264, 486
OX = (OUT_W - 168) // 2  # 48 -> piyon.png x=0..168, tuvalde x=48..216

JOBS = [
    ("tesbih",  os.path.join(BRAIN, "piyon_tesbih_sheet_1798566032324.jpg"),        "tesbih"),
    ("telefon", os.path.join(BRAIN, "piyon_phone_spritesheet_v2_1798565976010.jpg"),"telefon"),
]


def extract_aligned_pose(half_im, ref_im):
    arr = np.asarray(half_im.convert("RGB"), dtype=np.float32)
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]

    magenta = (r > 135) & (b > 135) & (g < 120) & ((r - g) > 55) & ((b - g) > 55)
    pink_fringe = ((r + b) * 0.5 - g > 48) & (r > 110) & (b > 105)
    fg = ~(magenta | pink_fringe)

    # Ana karakter + cay buhari gibi cok yakin parcalari koru (cok kucuk gurultuyu at)
    lbl, n = ndimage.label(fg)
    if n > 1:
        sizes = ndimage.sum(fg, lbl, range(1, n + 1))
        main_id = int(np.argmax(sizes)) + 1
        keep = (lbl == main_id)
        # Cay buhari / ufak aksesuar parcalari (> 12px ve ust govde yakininda)
        for cid, sz in enumerate(sizes, 1):
            if cid != main_id and sz >= 12:
                ys, xs = np.where(lbl == cid)
                if ys.mean() < arr.shape[0] * 0.65:
                    keep |= (lbl == cid)
        fg = keep

    out_rgb = arr.copy()
    eroded = ndimage.binary_erosion(fg, iterations=2)
    edge = fg & (~eroded)
    pink_edge = edge & (((r + b) * 0.5 - g) > 22)
    out_rgb[pink_edge, 0] = np.minimum(out_rgb[pink_edge, 0], out_rgb[pink_edge, 1] + 18)
    out_rgb[pink_edge, 2] = np.minimum(out_rgb[pink_edge, 2], out_rgb[pink_edge, 1] + 12)

    rgba = Image.fromarray(np.dstack([np.clip(out_rgb, 0, 255).astype(np.uint8), fg.astype(np.uint8) * 255]), "RGBA")

    # piyon.png ayak & bacak eksenine piksel piksel hizala
    ref_a = np.asarray(ref_im.convert("RGBA"))[..., 3] > 80
    ref_ys = np.where(ref_a.any(axis=1))[0]
    ref_top, ref_bot = int(ref_ys[0]), int(ref_ys[-1])
    ref_h = ref_bot - ref_top + 1
    ref_leg_xs = np.where(ref_a[300:470].any(axis=0))[0]
    ref_leg_cx = 0.5 * (ref_leg_xs[0] + ref_leg_xs[-1])

    fg_ys = np.where(fg.any(axis=1))[0]
    fg_top, fg_bot = int(fg_ys[0]), int(fg_ys[-1])
    scale = ref_h / (fg_bot - fg_top + 1)

    scaled = rgba.resize((max(1, int(round(rgba.width * scale))), max(1, int(round(rgba.height * scale)))), Image.NEAREST)
    sa = np.asarray(scaled)[..., 3] > 80
    sys = np.where(sa.any(axis=1))[0]
    s_top, s_bot = int(sys[0]), int(sys[-1])
    s_leg_xs = np.where(sa[s_top + int(0.62 * (s_bot - s_top)):s_top + int(0.96 * (s_bot - s_top))].any(axis=0))[0]
    s_leg_cx = 0.5 * (s_leg_xs[0] + s_leg_xs[-1])

    target_cx = OX + ref_leg_cx
    dx = int(round(target_cx - s_leg_cx))
    dy = int(round(ref_bot - s_bot))

    aligned = Image.new("RGBA", (OUT_W, OUT_H), (0, 0, 0, 0))
    aligned.alpha_composite(scaled, (dx, dy))
    return aligned


def match_jacket_color(pose_arr, ref_canvas):
    """Yeni pozun zeytin gomlek piksellerini piyon.png'nin gomlek rengine birebir kalibre eder."""
    ref_patch = ref_canvas[135:235, OX + 100:OX + 135]
    pos_patch = pose_arr[135:235, OX + 100:OX + 135]
    rm = ref_patch[..., 3] > 200
    pm = pos_patch[..., 3] > 200
    out = pose_arr.astype(np.float32).copy()
    if rm.sum() > 40 and pm.sum() > 40:
        r, g, b = out[..., 0], out[..., 1], out[..., 2]
        # Ten rengi, kirmizi cay, turuncu tesbih, beyaz buhar, mavi telefon ekrani gibi aksesuarlara dokunma!
        keep_raw = (
            ((r > 140) & ((r - b) > 32) & (g > 70) & (g < 190))  # ten + turuncu tesbih
            | ((r > 110) & (r > g + 35) & (r > b + 35))          # kirmizi cay
            | ((r > 185) & (g > 185) & (b > 175))                # beyaz bardak/buhar
            | ((b > r + 15) & (b > 75))                          # mavi telefon ekrani
        )
        for c in range(3):
            r_mean, r_std = ref_patch[..., c][rm].mean(), ref_patch[..., c][rm].std() + 1e-4
            p_mean, p_std = pos_patch[..., c][pm].mean(), pos_patch[..., c][pm].std() + 1e-4
            cal = (out[..., c] - p_mean) * (r_std / p_std) + r_mean
            out[..., c] = np.where(keep_raw, out[..., c], np.clip(cal, 0, 255))
    return np.clip(out, 0, 255).astype(np.uint8)


def composite_pose(half_im, ref_im, mode):
    ref_rgba = ref_im.convert("RGBA")
    base = Image.new("RGBA", (OUT_W, OUT_H), (0, 0, 0, 0))
    base.alpha_composite(ref_rgba, (OX, 0))
    base_arr = np.asarray(base).copy()

    pose_aligned = extract_aligned_pose(half_im, ref_im)
    pose_arr = match_jacket_color(np.asarray(pose_aligned), base_arr)

    yy, xx = np.mgrid[0:OUT_H, 0:OUT_W]
    result = base_arr.copy()

    # Gercek KotoFace kafa kemiginde takili -> cizgi-film kafasini temizle (boyun kalsin)
    old_head = (yy < 84) & (xx >= OX + 40) & (xx <= OX + 128)
    result[old_head] = [0, 0, 0, 0]

    # Sol kolu temizle (tum modlarda sol kol hareket ediyor!)
    old_left_arm = (
        ((xx < OX + 48) & (yy >= 104) & (yy < 268))
        | ((xx < OX + 53) & (yy >= 242) & (yy < 292))
    )
    result[old_left_arm] = [0, 0, 0, 0]

    # Cift kollu modlarda (sevinme, eyvah) sag kolu da temizle!
    if mode in ("both_arms", "eyvah"):
        old_right_arm = (
            ((xx >= OX + 122) & (yy >= 104) & (yy < 268))
            | ((xx >= OX + 118) & (yy >= 242) & (yy < 292))
        )
        result[old_right_arm] = [0, 0, 0, 0]

    # Kafa alanina tasmasin (gercek KotoFace'in altinda cizgi-film kafasi kalmasin)
    cx = OX + 84.0
    if mode == "eyvah":
        # Iki el yanak/sakak yaninda -> sadece ic yuz (OX+66..OX+102) temizlenir, eller %100 korunur!
        head_excl = (xx > OX + 66) & (xx < OX + 102) & (yy < 83)
    elif mode == "cay":
        # Cay bardagi agiz hizasinda (y >= 54) -> y < 54'teki tum cizgi-film yuzunu ve sag yuzu temizle!
        head_excl = (
            ((np.hypot((xx - (cx + 2.0)) / 34.0, (yy - 36.0) / 42.0) < 1.0) & (yy < 83) & (xx > OX + 60))
            | ((yy < 54) & (xx > OX + 50) & (xx < OX + 125))
        )
    else:
        head_excl = (
            ((np.hypot((xx - (cx + 2.0)) / 34.0, (yy - 40.0) / 44.0) < 1.0) & (yy < 83) & (xx > OX + 52))
            | ((yy < 28) & (xx > OX + 44) & (xx < OX + 124))
        )

    pa = pose_arr[..., 3] > 80
    r, g, b = pose_arr[..., 0].astype(int), pose_arr[..., 1].astype(int), pose_arr[..., 2].astype(int)

    if mode in ("left_arm", "gozluk"):
        region = pa & (
            ((xx < OX + 54) & (yy >= 16) & (yy < 192))
            | ((xx < OX + 50) & (yy >= 192) & (yy < 268))
        )
        overwrite = region & (~head_excl) & ((result[..., 3] < 80) | (xx < OX + 48))
        result[overwrite] = pose_arr[overwrite]

    elif mode == "tesbih":
        # Kalkan sol kol + temiz gomlek kenari (eski dikey siyah kol golgesi cizgisini de kapatir!)
        arm_zone = pa & (xx < OX + 52) & (yy >= 100) & (yy < 268)
        # El + kehribar tesbih boncuklari + puskul (sadece ten/turuncu/altin, beyaz tisorte siyah leke tasirmadan!)
        amber_or_hand = pa & (xx < OX + 122) & (yy >= 182) & (yy < 325) & (
            ((r > 130) & (r - b > 34))
            | ((xx < OX + 70) & (yy >= 190) & (yy < 248) & (r > 80) & (g > 60))
        )
        # Sadece boncuk disi 1px ince kahverengi/turuncu kenar (pantolon siyahi tisorte tasmasin!)
        amber_edge = ndimage.binary_dilation(amber_or_hand, iterations=1) & pa & (xx < OX + 122) & (yy >= 182) & (yy < 326) & (r > 45)
        overwrite = (arm_zone | amber_or_hand | amber_edge) & (~head_excl)
        result[overwrite] = pose_arr[overwrite]

    elif mode == "cay":
        # Sol kol + ince belli kirmizi cay bardagi + beyaz buhar
        arm_zone = pa & (xx < OX + 54) & (yy >= 55) & (yy < 268)
        # Bardak + el + buhar (x < OX + 94, y = 40..240)
        cup_and_hand = pa & (xx < OX + 92) & (yy >= 40) & (yy < 245) & (
            ((r > 125) & (r - b > 30))              # el + kirmizi cay
            | ((r > 165) & (g > 165) & (b > 160))   # bardak cami + beyaz buhar
            | ((xx < OX + 64) & (yy >= 60) & (yy < 225))
        )
        cup_dil = ndimage.binary_dilation(cup_and_hand, iterations=1) & pa & (xx < OX + 94) & (yy >= 38) & (yy < 246)
        overwrite = (arm_zone | cup_dil) & (~head_excl)
        result[overwrite] = pose_arr[overwrite]

    elif mode == "telefon":
        # Sol kol + el + koyu mavi/parlak telefon
        arm_zone = pa & (xx < OX + 54) & (yy >= 100) & (yy < 268)
        phone_hand = pa & (xx < OX + 88) & (yy >= 120) & (yy < 225) & (
            ((r > 135) & (r - b > 32))              # el
            | ((b > r + 8) & (b > 55))              # telefon govde + mavi parilti
            | ((r < 55) & (g < 65) & (b > 40) & (xx > OX + 42) & (xx < OX + 82) & (yy < 190))
        )
        ph_dil = ndimage.binary_dilation(phone_hand, iterations=1) & pa & (xx < OX + 90) & (yy >= 118) & (yy < 228)
        overwrite = (arm_zone | ph_dil) & (~head_excl)
        result[overwrite] = pose_arr[overwrite]

    elif mode in ("both_arms", "eyvah"):
        # Her iki kalkan kol + eller (eyvah'ta eller yanaga kadar uzanir: OX+68 ve OX+100!)
        lim_l = OX + 68 if mode == "eyvah" else OX + 58
        lim_r = OX + 100 if mode == "eyvah" else OX + 112
        both = pa & (
            ((xx < lim_l) & (yy >= 12) & (yy < 268))
            | ((xx >= lim_r) & (yy >= 12) & (yy < 268))
        )
        overwrite = both & (~head_excl) & ((result[..., 3] < 80) | (xx < lim_l - 4) | (xx >= lim_r + 4))
        result[overwrite] = pose_arr[overwrite]

    # Eski elin silindigi yerde (y=242..292) bosluk kaldiysa pozdaki temiz pantolon/ceket kenarini doldur
    under_l = (yy >= 242) & (yy < 292) & (xx >= OX + 35) & (xx < OX + 53) & (result[..., 3] < 80) & pa
    result[under_l] = pose_arr[under_l]
    if mode in ("both_arms", "eyvah"):
        under_r = (yy >= 242) & (yy < 292) & (xx >= OX + 118) & (xx < OX + 135) & (result[..., 3] < 80) & pa
        result[under_r] = pose_arr[under_r]

    return Image.fromarray(result, "RGBA"), pose_arr


def extract_sunglasses_overlay(pose_arr):
    """gozluk pozunun 2. karesinden (el inikken) SADECE siyah gunes gozlugunu kesip on_gozluk.png yapar!"""
    yy, xx = np.mgrid[0:OUT_H, 0:OUT_W]
    r, g, b, a = pose_arr[..., 0].astype(int), pose_arr[..., 1].astype(int), pose_arr[..., 2].astype(int), pose_arr[..., 3]
    # Goz bolgesi: y = 39..58, x = OX+56..OX+110 (ustteki saci almaz, sadece net gunes gozlugu!)
    eye_box = (yy >= 39) & (yy <= 58) & (xx >= OX + 56) & (xx <= OX + 110) & (a > 120)
    dark_lens = eye_box & (r < 75) & (g < 75) & (b < 80)
    # Lens icindeki kucuk beyaz pariltiyi da delik kalmasin diye doldur
    glass_mask = ndimage.binary_fill_holes(ndimage.binary_closing(dark_lens, iterations=1))
    ov = np.zeros((OUT_H, OUT_W, 4), dtype=np.uint8)
    ov[glass_mask] = pose_arr[glass_mask]
    return Image.fromarray(ov, "RGBA")


def main():
    ref = Image.open(REF)
    for name, src_path, mode in JOBS:
        if not os.path.exists(src_path):
            print("SKIP (missing):", name, src_path)
            continue
        raw = Image.open(src_path)
        w, h = raw.size
        halves = [raw.crop((0, 0, w // 2, h)), raw.crop((w // 2, 0, w, h))]
        for idx, half in enumerate(halves, 1):
            out_im, pose_arr = composite_pose(half, ref, mode)
            out_path = os.path.join(OUT, f"poz_{name}_{idx}.png")
            out_im.save(out_path)
            if name == "gozluk" and idx == 2:
                ov = extract_sunglasses_overlay(pose_arr)
                ov.save(os.path.join(OUT, "on_gozluk.png"))
                print("OK overlay: on_gozluk.png")
        print(f"OK {name}: poz_{name}_1.png & poz_{name}_2.png ({OUT_W}x{OUT_H})")


if __name__ == "__main__":
    main()
