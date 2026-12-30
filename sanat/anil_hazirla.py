# Anıl Abi Asset Pipeline:
# - src/v3/anil/piyon.png         (168x486 RGBA, aligned to Koto's exact bone coordinates!)
# - src/v3/anil/portre.png        (308x308 RGBA, circular gold frame, zero magenta fringe)
# - src/v3/anil/poz_klavye_1.png  (264x486 RGBA, A4Tech clerk keyboard frame 1, color-matched to piyon.png)
# - src/v3/anil/poz_klavye_2.png  (264x486 RGBA, A4Tech clerk keyboard frame 2, color-matched to piyon.png)
# - src/v3/anil/yuz.png           (high-res RGBA head cutout + prints exact eye coordinates for blink shader!)
import os
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

BRAIN = r"C:\Users\kenan\.gemini\antigravity\brain\be86e000-4a64-496a-9d10-ededd8b5f9e7"
KOTO_REF = r"C:\Users\kenan\Desktop\rizepoly\rize-deneme\src\v3\koto\piyon.png"
OUT = r"C:\Users\kenan\Desktop\rizepoly\rize-deneme\src\v3\anil"

SRC_PIYON  = os.path.join(BRAIN, "anil_piyon_ham_v2_1798579507016.jpg")
SRC_SHEET  = os.path.join(BRAIN, "anil_klavye_sheet_1798579535145.jpg")
SRC_PORTRE = os.path.join(BRAIN, "anil_portre_ham_1798579467495.jpg")
SRC_YUZ    = os.path.join(BRAIN, "anil_yuz_ham_1798579657498.jpg")

OUT_W, OUT_H = 296, 486
OX = (OUT_W - 168) // 2  # 64 -> leaves generous room on right so full A4Tech keyboard never clips!


def key_magenta(im, keep_small_props=False):
    arr = np.asarray(im.convert("RGB"), dtype=np.float32)
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    magenta = (r > 130) & (b > 130) & (g < 125) & ((r - g) > 52) & ((b - g) > 52)
    pink_fringe = ((r + b) * 0.5 - g > 44) & (r > 105) & (b > 100)
    fg = ~(magenta | pink_fringe)

    # Keep only main connected body (+ optional close small pieces)
    lbl, n = ndimage.label(fg)
    if n > 1:
        sizes = ndimage.sum(fg, lbl, range(1, n + 1))
        main_id = int(np.argmax(sizes)) + 1
        keep = (lbl == main_id)
        if keep_small_props:
            for cid, sz in enumerate(sizes, 1):
                if cid != main_id and sz >= 20:
                    ys, _ = np.where(lbl == cid)
                    if ys.mean() < arr.shape[0] * 0.70:
                        keep |= (lbl == cid)
        fg = keep

    # Despill subtle magenta fringe on outermost 2px rim
    out_rgb = arr.copy()
    eroded = ndimage.binary_erosion(fg, iterations=2)
    edge = fg & (~eroded)
    pink_edge = edge & (((r + b) * 0.5 - g) > 20)
    out_rgb[pink_edge, 0] = np.minimum(out_rgb[pink_edge, 0], out_rgb[pink_edge, 1] + 16)
    out_rgb[pink_edge, 2] = np.minimum(out_rgb[pink_edge, 2], out_rgb[pink_edge, 1] + 14)

    rgba = Image.fromarray(
        np.dstack([np.clip(out_rgb, 0, 255).astype(np.uint8), (fg.astype(np.uint8) * 255)]),
        "RGBA",
    )
    return rgba, fg


def build_piyon():
    koto_im = Image.open(KOTO_REF).convert("RGBA")
    ka = np.asarray(koto_im)[..., 3] > 80
    kys = np.where(ka.any(axis=1))[0]
    k_top, k_bot = int(kys[0]), int(kys[-1])
    k_h = k_bot - k_top + 1
    k_leg_xs = np.where(ka[300:470].any(axis=0))[0]
    k_leg_cx = 0.5 * (k_leg_xs[0] + k_leg_xs[-1])

    rgba, fg = key_magenta(Image.open(SRC_PIYON))
    ys, xs = np.where(fg)
    y0, y1, x0, x1 = int(ys.min()), int(ys.max()), int(xs.min()), int(xs.max())
    cropped = rgba.crop((x0, y0, x1 + 1, y1 + 1))

    # Scale to match Koto's exact vertical height (and ensure width fits cleanly in 168px!)
    scale_h = k_h / cropped.height
    scale_w = 164 / cropped.width
    scale = min(scale_h, scale_w)
    nw = max(1, int(round(cropped.width * scale)))
    nh = max(1, int(round(cropped.height * scale)))
    scaled = cropped.resize((nw, nh), Image.NEAREST)

    sa = np.asarray(scaled)[..., 3] > 80
    sys_ = np.where(sa.any(axis=1))[0]
    s_top, s_bot = int(sys_[0]), int(sys_[-1])
    s_leg_xs = np.where(sa[s_top + int(0.62 * (s_bot - s_top)):s_top + int(0.96 * (s_bot - s_top))].any(axis=0))[0]
    s_leg_cx = 0.5 * (s_leg_xs[0] + s_leg_xs[-1])

    dx = int(round(k_leg_cx - s_leg_cx))
    dy = int(round(k_bot - s_bot))

    canvas = Image.new("RGBA", (168, 486), (0, 0, 0, 0))
    canvas.alpha_composite(scaled, (dx, dy))
    out_path = os.path.join(OUT, "piyon.png")
    canvas.save(out_path)
    print(f"PIYON_OK={out_path} scaled=({nw}x{nh}) dx={dx} dy={dy}")
    return canvas


def build_portre():
    im = Image.open(SRC_PORTRE).convert("RGB")
    rgba, fg = key_magenta(im)
    ys, xs = np.where(fg)
    y0, y1, x0, x1 = int(ys.min()), int(ys.max()), int(xs.min()), int(xs.max())
    sq = rgba.crop((x0, y0, x1 + 1, y1 + 1)).resize((308, 308), Image.LANCZOS)

    # Clean circular alpha rim to remove any residual JPEG edge fuzz outside the gold ring
    arr = np.asarray(sq).copy()
    yy, xx = np.mgrid[0:308, 0:308]
    dist = np.hypot(xx - 153.5, yy - 153.5)
    arr[dist > 153.5, 3] = 0
    # Slight magenta despill on outer 3px of ring
    r, g, b = arr[..., 0].astype(np.float32), arr[..., 1].astype(np.float32), arr[..., 2].astype(np.float32)
    rim = (dist > 147.0) & (arr[..., 3] > 0) & (((r + b) * 0.5 - g) > 22)
    arr[rim, 3] = 0

    out_path = os.path.join(OUT, "portre.png")
    Image.fromarray(arr, "RGBA").save(out_path)
    print(f"PORTRE_OK={out_path}")


def align_pose_to_piyon(half_im, piyon_im):
    rgba, fg = key_magenta(half_im, keep_small_props=True)
    ref_a = np.asarray(piyon_im)[..., 3] > 80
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
    sys_ = np.where(sa.any(axis=1))[0]
    s_top, s_bot = int(sys_[0]), int(sys_[-1])
    s_leg_xs = np.where(sa[s_top + int(0.62 * (s_bot - s_top)):s_top + int(0.96 * (s_bot - s_top))].any(axis=0))[0]
    s_leg_cx = 0.5 * (s_leg_xs[0] + s_leg_xs[-1])

    dx = int(round(OX + ref_leg_cx - s_leg_cx))
    dy = int(round(ref_bot - s_bot))

    aligned = Image.new("RGBA", (OUT_W, OUT_H), (0, 0, 0, 0))
    aligned.alpha_composite(scaled, (dx, dy))
    return aligned


def calibrate_suit_color(pose_arr, base_arr):
    """Calibrates navy suit pixels of keyboard pose to match piyon.png seamlessly while preserving skin/keyboard/white shirt."""
    # Sample dark navy suit pixels from chest/legs
    def navy_mask(a):
        r, g, b = a[..., 0].astype(np.float32), a[..., 1].astype(np.float32), a[..., 2].astype(np.float32)
        return (a[..., 3] > 200) & (b >= r - 6) & (r < 95) & (g < 105) & (b < 130)

    rm = navy_mask(base_arr[120:430, OX:OX + 168])
    pm = navy_mask(pose_arr[120:430, OX:OX + 168])
    out = pose_arr.astype(np.float32).copy()
    if rm.sum() > 80 and pm.sum() > 80:
        r, g, b = out[..., 0], out[..., 1], out[..., 2]
        # Only calibrate navy suit jacket/trouser pixels; preserve skin hands, white shirt, and dark grey A4Tech keyboard!
        suit_px = (out[..., 3] > 200) & (b >= r - 5) & (b > r + 4) & (r < 92) & (g < 105) & (b < 135)
        for c in range(3):
            r_mean, r_std = base_arr[120:430, OX:OX + 168, c][rm].mean(), base_arr[120:430, OX:OX + 168, c][rm].std() + 1e-4
            p_mean, p_std = pose_arr[120:430, OX:OX + 168, c][pm].mean(), pose_arr[120:430, OX:OX + 168, c][pm].std() + 1e-4
            cal = (out[..., c] - p_mean) * (r_std / p_std) + r_mean
            out[..., c] = np.where(suit_px, np.clip(cal, 0, 255), out[..., c])
    return np.clip(out, 0, 255).astype(np.uint8)


def build_klavye_poses(piyon_im):
    sheet = Image.open(SRC_SHEET).convert("RGB")
    W, H = sheet.size
    halves = [sheet.crop((0, 0, W // 2, H)), sheet.crop((W // 2, 0, W, H))]

    base = Image.new("RGBA", (OUT_W, OUT_H), (0, 0, 0, 0))
    base.alpha_composite(piyon_im, (OX, 0))
    base_arr = np.asarray(base).copy()

    yy, xx = np.mgrid[0:OUT_H, 0:OUT_W]

    for idx, half in enumerate(halves, 1):
        pose_aligned = align_pose_to_piyon(half, piyon_im)
        pose_arr = calibrate_suit_color(np.asarray(pose_aligned), base_arr)

        # Seamless full-body calibrated pose (zero horizontal trouser seam!),
        # only clearing cartoon head above neck (y < 84) so real AnılFace 3D head sits cleanly!
        res = pose_arr.copy()
        res[yy < 84] = [0, 0, 0, 0]

        out_path = os.path.join(OUT, f"poz_klavye_{idx}.png")
        Image.fromarray(res, "RGBA").save(out_path)
        print(f"KLAVYE_{idx}_OK={out_path}")


def build_yuz():
    im = Image.open(SRC_YUZ).convert("RGB")
    arr = np.asarray(im, dtype=np.float32)
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]

    # Clean chroma-key for pure green (#00FF00) background with soft hair/edge despill
    green_bg = (g > 130) & ((g - r) > 48) & ((g - b) > 48)
    green_fringe = (g > 100) & ((g - np.maximum(r, b)) > 26)
    fg = ~(green_bg | green_fringe)

    # Keep main head component + fill any tiny interior holes
    lbl, n = ndimage.label(fg)
    if n > 1:
        sizes = ndimage.sum(fg, lbl, range(1, n + 1))
        fg = (lbl == (int(np.argmax(sizes)) + 1))
    fg = ndimage.binary_fill_holes(fg)

    # Aggressive despill on outer 14px rim + full image hair region so ZERO green mipmap halo ever appears!
    out_rgb = arr.copy()
    eroded = ndimage.binary_erosion(fg, iterations=14)
    rim = fg & (~eroded)
    max_rb = np.maximum(r, b)
    out_rgb[rim, 1] = np.minimum(out_rgb[rim, 1], max_rb[rim] - 2.0)
    # Also suppress any residual green tint anywhere in dark hair pixels (upper 45%)
    hh = arr.shape[0]
    hair_zone = fg & (np.arange(hh)[:, None] < hh * 0.48)
    out_rgb[hair_zone, 1] = np.minimum(out_rgb[hair_zone, 1], max_rb[hair_zone])

    # Erode 2px off outer silhouette to remove bright green JPEG bleed completely
    fg_clean = ndimage.binary_erosion(fg, iterations=2)
    alpha = fg_clean.astype(np.float32) * 255.0

    # Fill ALL transparent (alpha == 0) pixels with nearest foreground RGB (color dilation!)
    # -> Guarantees Three.js LinearMipmapLinearFilter NEVER blends with #00FF00 green background!
    _, nearest_idx = ndimage.distance_transform_edt(~fg_clean, return_indices=True)
    for c in range(3):
        out_rgb[..., c] = np.where(fg_clean, out_rgb[..., c], out_rgb[nearest_idx[0], nearest_idx[1], c])

    ys, xs = np.where(fg_clean)
    pad = 4
    y0, y1 = max(0, int(ys.min()) - pad), min(arr.shape[0], int(ys.max()) + pad + 1)
    x0, x1 = max(0, int(xs.min()) - pad), min(arr.shape[1], int(xs.max()) + pad + 1)

    rgba = Image.fromarray(
        np.dstack([np.clip(out_rgb[y0:y1, x0:x1], 0, 255).astype(np.uint8), alpha[y0:y1, x0:x1].astype(np.uint8)]),
        "RGBA",
    )
    out_path = os.path.join(OUT, "yuz.png")
    rgba.save(out_path)

    # Measure exact left & right dark iris centroids inside cropped yuz.png for blink shader!
    ca = np.asarray(rgba)
    ch, cw = ca.shape[:2]
    lum = 0.3 * ca[..., 0] + 0.59 * ca[..., 1] + 0.11 * ca[..., 2]
    # Search eye band (y: 44%..56% of head height, left x: 20%..44%, right x: 56%..80%)
    ey0, ey1 = int(ch * 0.44), int(ch * 0.55)
    lx0, lx1 = int(cw * 0.22), int(cw * 0.44)
    rx0, rx1 = int(cw * 0.56), int(cw * 0.78)
    l_patch = lum[ey0:ey1, lx0:lx1]
    r_patch = lum[ey0:ey1, rx0:rx1]
    ly, lx = np.where(l_patch < np.percentile(l_patch, 8))
    ry, rx = np.where(r_patch < np.percentile(r_patch, 8))
    lcx, lcy = lx0 + float(np.mean(lx)), ey0 + float(np.mean(ly))
    rcx, rcy = rx0 + float(np.mean(rx)), ey0 + float(np.mean(ry))
    eye_y = 0.5 * (lcy + rcy)
    print(f"YUZ_OK={out_path} size=({cw}x{ch}) leftEye=({lcx:.1f},{lcy:.1f}) rightEye=({rcx:.1f},{rcy:.1f}) eyeY={eye_y:.1f}")


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    piyon = build_piyon()
    build_portre()
    build_klavye_poses(piyon)
    build_yuz()
