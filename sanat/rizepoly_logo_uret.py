# Final Konsept 1 ("Age of Wonder" style) RIZEPOLY logo exporter
# - Pixel-exact seamless welds for R, Z, Y calligraphic flourishes and I tea sprout
# - Exports 2x supersampled transparent RGBA PNGs for 60 FPS GPU fly-through in teaser.html:
#     1) public/doku/rizepoly_logo.png        (2400x1040, transparent RGBA with baked crisp shadow + soft aura)
#     2) public/doku/rizepoly_logo_derin.png  (2400x1040, dark teal-slate depth extrusion silhouette)
#     3) public/doku/rizepoly_yakinda.png     (1200x180, matching Almendra-Bold "Y A K I N D A")
# - Also saves dark preview + zoomed R/Z/Y weld inspection sheet in artifact dir.
import math
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

FONT_DIR   = r"C:\Users\kenan\Desktop\rizepoly\rize-deneme\sanat\fonts"
PUBLIC_DIR = r"C:\Users\kenan\Desktop\rizepoly\rize-deneme\public\doku"
ART_DIR    = r"C:\Users\kenan\.gemini\antigravity\brain\be86e000-4a64-496a-9d10-ededd8b5f9e7"
F_ALMENDRA = os.path.join(FONT_DIR, "Almendra-Bold.ttf")


def cubic_bezier(p0, p1, p2, p3, steps=120):
    pts = []
    for i in range(steps + 1):
        t = i / steps
        mt = 1.0 - t
        x = mt**3*p0[0] + 3*mt**2*t*p1[0] + 3*mt*t**2*p2[0] + t**3*p3[0]
        y = mt**3*p0[1] + 3*mt**2*t*p1[1] + 3*mt*t**2*p2[1] + t**3*p3[1]
        pts.append((x, y))
    return pts


def draw_tapered_curve(draw, pts, w_start, w_mid, w_end, color, cap_start=True, cap_end=False):
    """Draws a razor-smooth calligraphic variable-width ribbon with C2 continuous thickness taper."""
    n = len(pts)
    if n < 2:
        return
    left, right = [], []
    for i, (x, y) in enumerate(pts):
        t = i / (n - 1)
        # Single continuous quadratic Bezier width curve -> zero kink or sudden bulge!
        mt = 1.0 - t
        w = mt * mt * w_start + 2.0 * mt * t * w_mid + t * t * w_end
        p_prev = pts[max(0, i - 1)]
        p_next = pts[min(n - 1, i + 1)]
        dx, dy = p_next[0] - p_prev[0], p_next[1] - p_prev[1]
        L = math.hypot(dx, dy) + 1e-6
        nx, ny = -dy / L, dx / L
        left.append((x + nx * w * 0.5, y + ny * w * 0.5))
        right.append((x - nx * w * 0.5, y - ny * w * 0.5))
    draw.polygon(left + list(reversed(right)), fill=color)
    if cap_start:
        r = w_start * 0.48
        sx, sy = pts[0]
        draw.ellipse((sx - r, sy - r, sx + r, sy + r), fill=color)
    if cap_end:
        r = w_end * 0.48
        ex, ey = pts[-1]
        draw.ellipse((ex - r, ey - r, ex + r, ey + r), fill=color)


def draw_tea_leaf(draw, cx, cy, length, width, angle_deg, color, vein_col=None, curve=0.22):
    ang = math.radians(angle_deg)
    ca, sa = math.cos(ang), math.sin(ang)

    def xf(lx, ly):
        return (cx + lx * ca - ly * sa, cy + lx * sa + ly * ca)

    steps = 48
    top_edge, bot_edge = [], []
    for i in range(steps + 1):
        u = i / steps
        arch = math.sin(u * math.pi) * length * curve
        half_w = math.sin(math.pow(u, 0.72) * math.pi) * width * 0.5 * (1.0 - 0.14 * u)
        lx = u * length
        top_edge.append(xf(lx, arch - half_w))
        bot_edge.append(xf(lx, arch + half_w))
    draw.polygon(top_edge + list(reversed(bot_edge)), fill=color)

    if vein_col is not None:
        vein_pts = [xf(u * length, math.sin(u * math.pi) * length * curve) for u in np.linspace(0.08, 0.84, 28)]
        draw_tapered_curve(draw, vein_pts, width * 0.08, width * 0.055, width * 0.012, vein_col, cap_start=False)


def draw_starburst(draw, cx, cy, r_up, r_down, r_side, r_diag, color):
    w_v = max(5, r_side * 0.068)
    draw.polygon([(cx, cy - r_up), (cx + w_v, cy), (cx, cy + r_down), (cx - w_v, cy)], fill=color)
    w_h = max(4.2, r_side * 0.058)
    draw.polygon([(cx - r_side, cy), (cx, cy - w_h), (cx + r_side, cy), (cx, cy + w_h)], fill=color)
    for a in (45, 135, 225, 315):
        rad = math.radians(a)
        tx, ty = cx + math.cos(rad) * r_diag, cy + math.sin(rad) * r_diag
        nx, ny = -math.sin(rad) * (w_h * 0.7), math.cos(rad) * (w_h * 0.7)
        draw.polygon([(tx, ty), (cx + nx, cy + ny), (cx - nx, cy - ny)], fill=color)


def measure_letters(font, text, spacing=0):
    dummy = Image.new("L", (10, 10))
    d = ImageDraw.Draw(dummy)
    boxes = []
    cur_x = 0.0
    for ch in text:
        bb = d.textbbox((0, 0), ch, font=font)
        adv = d.textlength(ch, font=font)
        boxes.append((ch, cur_x, bb, adv))
        cur_x += adv + spacing
    total_w = cur_x - spacing
    return boxes, total_w


def find_ink_anchor(alpha_arr, x0, y0, x1, y1, mode):
    """Finds exact ink pixel anchor inside a letter's bounding box for zero-gap flourish welding."""
    x0, y0, x1, y1 = int(x0), int(y0), int(x1), int(y1)
    sub = alpha_arr[y0:y1, x0:x1] > 140
    ys, xs = np.nonzero(sub)
    if len(xs) == 0:
        return (x0 + x1) * 0.5, (y0 + y1) * 0.5
    xs = xs + x0
    ys = ys + y0
    if mode == "top_left_serif":
        # Topmost 18% band, leftmost ink pixels (upper-left serif tip of R)
        y_lim = y0 + (y1 - y0) * 0.16
        m = ys <= y_lim
        if np.any(m):
            tx, ty = xs[m], ys[m]
            x_min = np.min(tx)
            near = tx <= x_min + (x1 - x0) * 0.08
            return float(np.mean(tx[near])), float(np.mean(ty[near]))
    elif mode == "bottom_left_corner":
        # Bottommost 12% band, leftmost ink cluster (lower-left corner of Z)
        y_lim = y1 - (y1 - y0) * 0.12
        m = ys >= y_lim
        if np.any(m):
            tx, ty = xs[m], ys[m]
            x_min = np.min(tx)
            near = tx <= x_min + (x1 - x0) * 0.12
            return float(np.mean(tx[near])), float(np.mean(ty[near]))
    elif mode == "top_right_serif":
        # Topmost 16% band, rightmost ink cluster (upper-right serif tip of Y)
        y_lim = y0 + (y1 - y0) * 0.16
        m = ys <= y_lim
        if np.any(m):
            tx, ty = xs[m], ys[m]
            x_max = np.max(tx)
            near = tx >= x_max - (x1 - x0) * 0.08
            return float(np.mean(tx[near])), float(np.mean(ty[near]))
    elif mode == "top_center":
        y_lim = y0 + (y1 - y0) * 0.10
        m = ys <= y_lim
        if np.any(m):
            return float(np.mean(xs[m])), float(np.min(ys[m]))
    return (x0 + x1) * 0.5, (y0 + y1) * 0.5


def measure_serif_edge(alpha_arr, x0, y0, x1, y1, side):
    """Measures the exact topmost pixel (y_top) and outermost x_tip of the upper serif on R or Y."""
    x0, y0, x1, y1 = int(x0), int(y0), int(x1), int(y1)
    yh = int(y0 + (y1 - y0) * 0.14)
    sub = alpha_arr[y0:yh, x0:x1] > 140
    ys, xs = np.nonzero(sub)
    if len(xs) == 0:
        return (x0 + x1) * 0.5, float(y0)
    if side == "top_left":
        x_tip = int(np.min(xs))
        # Topmost ink y right at the tip..tip+24px -> gives the EXACT upper contour line!
        near = (xs >= x_tip) & (xs <= x_tip + 36)
        y_top = float(y0 + np.min(ys[near])) if np.any(near) else float(y0 + np.min(ys))
        return float(x0 + x_tip), y_top
    else:  # top_right
        x_tip = int(np.max(xs))
        near = (xs <= x_tip) & (xs >= x_tip - 36)
        y_top = float(y0 + np.min(ys[near])) if np.any(near) else float(y0 + np.min(ys))
        return float(x0 + x_tip), y_top


def build_logo_exports():
    # Final target size: 2400 x 1040 (rendered at 2x = 4800 x 2080 then LANCZOS downscaled)
    OUT_W, OUT_H = 2400, 1040
    S = 2
    W, H = OUT_W * S, OUT_H * S
    # Scale factor relative to 1800px preview -> 2400px (x1.28 visual size inside 2400x1040)
    K = 1.28 * S

    fg = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(fg)

    font = ImageFont.truetype(F_ALMENDRA, int(round(275 * K)))
    text = "RIZEPOLY"
    boxes, tw = measure_letters(font, text, spacing=12 * K)
    x0 = (W - tw) * 0.5
    y0 = 420 * S  # Leaves generous headroom for tall starburst & bottom sweep

    ivory = (246, 242, 232, 255)
    tea_green = (128, 224, 152, 255)
    dark_cut = (6, 12, 16, 255)

    # 1) Draw main calligraphic letters first and record exact ink boxes
    lpos = {}
    for idx, (ch, cx, bb, adv) in enumerate(boxes):
        px = x0 + cx
        d.text((px, y0), ch, font=font, fill=ivory)
        lpos[idx] = (px + bb[0], y0 + bb[1], px + bb[2], y0 + bb[3])

    alpha_letters = np.array(fg.split()[3])

    rx0, ry0, rx1, ry1 = lpos[0]
    ix0, iy0, ix1, iy1 = lpos[1]
    zx0, zy0, zx1, zy1 = lpos[2]
    px0, py0, px1, py1 = lpos[4]
    ox0, oy0, ox1, oy1 = lpos[5]
    yx0, yy0, yx1, yy1 = lpos[7]

    # Measure EXACT main top bar Y of R (away from tip) and Y (away from flag tip) -> true horizontal bar line!
    r_tip_x, r_bar_y = measure_serif_edge(alpha_letters, rx0 + 18 * K, ry0, rx1, ry1, "top_left")
    r_tip_x = rx0  # actual leftmost pixel of R
    y_tip_x, y_bar_y = measure_serif_edge(alpha_letters, yx0, yy0, yx1 - 18 * K, yy1, "top_right")
    y_tip_x = yx1  # actual rightmost pixel of Y
    z_ax, z_ay = find_ink_anchor(alpha_letters, zx0, zy0, zx1, zy1, "bottom_left_corner")
    i_cx, i_top = find_ink_anchor(alpha_letters, ix0, iy0, ix1, iy1, "top_center")

    # Cleanly trim the tiny 3px sharp upward serif spur tips at the exact weld points of R (left) & Y (right)
    # so the calligraphic flourishes flow as ONE continuous brush stroke straight out of the horizontal top bars!
    d.rectangle((int(rx0 - 4 * K), int(ry0 - 10 * K), int(rx0 + 26 * K), int(r_bar_y + 1.2 * K)), fill=(0, 0, 0, 0))
    d.rectangle((int(yx1 - 26 * K), int(yy0 - 10 * K), int(yx1 + 4 * K), int(y_bar_y + 1.2 * K)), fill=(0, 0, 0, 0))

    # ------------------------------------------------------------------
    # WELD 1: R upper-left flourish — top edge sits at EXACT r_bar_y (0.0px step!)
    # and exits strictly horizontally along R's top bar before sweeping down into a teardrop!
    # ------------------------------------------------------------------
    r_w0 = 11.8 * K
    r_cy = r_bar_y + r_w0 * 0.50
    sw_r = cubic_bezier(
        (rx0 + 44 * K, r_cy),
        (rx0 - 78 * K, r_cy),                    # STRICT horizontal C1 tangent flush with r_bar_y!
        (rx0 - 156 * K, r_cy + 102 * K),
        (rx0 - 40 * K, r_cy + 114 * K),
    )
    draw_tapered_curve(d, sw_r, r_w0, 8.2 * K, 1.8 * K, ivory, cap_start=False)
    ex, ey = sw_r[-1]
    d.ellipse((ex - 5.8 * K, ey - 5.8 * K, ex + 5.8 * K, ey + 5.8 * K), fill=ivory)

    # ------------------------------------------------------------------
    # WELD 2: Y upper-right sweeping arc — top edge sits at EXACT y_bar_y (0.0px step!)
    # and exits strictly horizontally along Y's top bar before sweeping cleanly below Y & L!
    # ------------------------------------------------------------------
    y_w0 = 11.6 * K
    y_cy = y_bar_y + y_w0 * 0.50
    sw_y = cubic_bezier(
        (yx1 - 44 * K, y_cy),
        (yx1 + 112 * K, y_cy),                   # STRICT horizontal C1 tangent flush with y_bar_y!
        (yx1 + 150 * K, yy1 + 88 * K),
        (ox1 + 16 * K, yy1 + 108 * K),
    )
    draw_tapered_curve(d, sw_y, y_w0, 8.4 * K, 1.2 * K, ivory, cap_start=False)

    # ------------------------------------------------------------------
    # WELD 3: Z bottom tail flourish — emerges directly out of Z's lower-left corner along its stroke flow,
    # slender weight (8.4*K -> 5.6*K -> 1.1*K) with zero bulge!
    # ------------------------------------------------------------------
    z_start = (z_ax + 18 * K, z_ay - 12 * K)
    sw_z = cubic_bezier(
        z_start,
        (z_ax - 12 * K, zy1 + 66 * K),
        (zx1 + 72 * K, zy1 + 84 * K),
        (zx1 + 120 * K, zy1 + 36 * K),
    )
    draw_tapered_curve(d, sw_z, 8.4 * K, 5.6 * K, 1.1 * K, ivory, cap_start=True)

    # ------------------------------------------------------------------
    # WELD 4: Seamless Rize tea sprout rising delicately out of 'I' top stem + tall celestial starburst!
    # ------------------------------------------------------------------
    stem_pts = cubic_bezier(
        (i_cx, i_top + 18 * K),
        (i_cx, i_top - 8 * K),
        (i_cx + 3 * K, i_top - 23 * K),
        (i_cx + 9 * K, i_top - 35 * K),
    )
    draw_tapered_curve(d, stem_pts, 14.5 * K, 8.8 * K, 3.4 * K, ivory, cap_start=True)
    draw_tea_leaf(d, i_cx + 2 * K, i_top - 24 * K, 90 * K, 43 * K, -34, tea_green, vein_col=dark_cut, curve=-0.20)
    draw_tea_leaf(d, i_cx - 2 * K, i_top - 24 * K, 62 * K, 29 * K, -144, ivory, vein_col=dark_cut, curve=0.18)

    # Tall needle celestial starburst crowning cleanly above the tea sprout
    star_cx, star_cy = i_cx + 6 * K, i_top - 104 * K
    draw_starburst(d, star_cx, star_cy, r_up=186 * K, r_down=44 * K, r_side=58 * K, r_diag=30 * K, color=ivory)
    star_x_pct = (star_cx / W) * 100.0
    star_y_pct = (star_cy / H) * 100.0

    # --- Compute EXACT center of the letter 'O' hole for Harry Potter fly-through! ---
    # Measure exact empty counter centroid inside 'O'
    o_sub = alpha_letters[int(oy0):int(oy1), int(ox0):int(ox1)] < 60
    oh, ow = o_sub.shape
    # Restrict to inner 50% of O bbox so we grab only the hollow counter
    inner = o_sub[int(oh * 0.25):int(oh * 0.75), int(ow * 0.25):int(ow * 0.75)]
    iys, ixs = np.nonzero(inner)
    if len(ixs) > 0:
        ocx = ox0 + ow * 0.25 + float(np.mean(ixs))
        ocy = oy0 + oh * 0.25 + float(np.mean(iys))
    else:
        ocx = (ox0 + ox1) * 0.5
        ocy = (oy0 + oy1) * 0.5

    o_dx_pct = ((ocx - W * 0.5) / W) * 100.0
    o_dy_pct = ((ocy - H * 0.5) / H) * 100.0

    # --- Save zoomed weld-inspection strip (4 crops: R, Z, Y, I) BEFORE downscale! ---
    crops = [
        ("R_WELD", (int(rx0 - 190 * K), int(ry0 - 70 * K), int(rx0 + 160 * K), int(ry0 + 210 * K))),
        ("Z_WELD", (int(zx0 - 70 * K),  int(zy1 - 110 * K), int(zx1 + 160 * K), int(zy1 + 130 * K))),
        ("Y_WELD", (int(yx1 - 160 * K), int(yy0 - 70 * K), int(yx1 + 190 * K), int(yy0 + 210 * K))),
        ("I_WELD", (int(ix0 - 100 * K), int(iy0 - 140 * K), int(ix1 + 130 * K), int(iy0 + 120 * K))),
    ]
    strip = Image.new("RGB", (480 * 4, 480), (8, 16, 20))
    for ci, (label, box) in enumerate(crops):
        bx0 = max(0, box[0]); by0 = max(0, box[1]); bx1 = min(W, box[2]); by1 = min(H, box[3])
        patch = fg.crop((bx0, by0, bx1, by1)).resize((460, 460), Image.LANCZOS)
        bg_tile = Image.new("RGBA", (460, 460), (8, 16, 20, 255))
        bg_tile = Image.alpha_composite(bg_tile, patch).convert("RGB")
        strip.paste(bg_tile, (ci * 480 + 10, 10))
    zoom_path = os.path.join(ART_DIR, "logo_konsept1_baglanti_zoom.png")
    strip.save(zoom_path)

    # --- Downscale crisp foreground to 2400x1040 ---
    fg_out = fg.resize((OUT_W, OUT_H), Image.LANCZOS)

    # Bake subtle dark drop shadow + soft mint-ivory aura right into transparent RGBA
    # -> Guarantees razor-sharp legibility over the bright glowing 3D board AND 60 FPS (zero CSS filter!)
    a_ch = fg_out.split()[3]

    shadow = Image.new("RGBA", (OUT_W, OUT_H), (2, 7, 11, 255))
    sh_alpha = a_ch.filter(ImageFilter.GaussianBlur(18)).point(lambda v: int(v * 0.88))
    shadow_shifted = Image.new("RGBA", (OUT_W, OUT_H), (0, 0, 0, 0))
    shadow.putalpha(sh_alpha)
    shadow_shifted.paste(shadow, (0, 7))

    aura = Image.new("RGBA", (OUT_W, OUT_H), (146, 232, 198, 255))
    aura.putalpha(a_ch.filter(ImageFilter.GaussianBlur(16)).point(lambda v: int(v * 0.24)))

    final_rgba = Image.alpha_composite(shadow_shifted, aura)
    final_rgba = Image.alpha_composite(final_rgba, fg_out)

    os.makedirs(PUBLIC_DIR, exist_ok=True)
    logo_path = os.path.join(PUBLIC_DIR, "rizepoly_logo.png")
    final_rgba.save(logo_path, optimize=True)

    # Depth extrusion layer (solid dark slate-teal silhouette for 3D thickness during Harry Potter O fly-through)
    derin = Image.new("RGBA", (OUT_W, OUT_H), (18, 46, 54, 255))
    derin.putalpha(a_ch)
    derin_path = os.path.join(PUBLIC_DIR, "rizepoly_logo_derin.png")
    derin.save(derin_path, optimize=True)

    # Matching "Y A K I N D A" transparent RGBA PNG in Almendra-Bold.ttf
    YW, YH = 1200, 180
    y_hi = Image.new("RGBA", (YW * 2, YH * 2), (0, 0, 0, 0))
    yd = ImageDraw.Draw(y_hi)
    fsub = ImageFont.truetype(F_ALMENDRA, int(round(56 * 2)))
    sub_txt = "Y A K I N D A"
    sb = yd.textbbox((0, 0), sub_txt, font=fsub)
    sw, sh = sb[2] - sb[0], sb[3] - sb[1]
    yd.text(((YW * 2 - sw) * 0.5 - sb[0], (YH * 2 - sh) * 0.5 - sb[1]), sub_txt, font=fsub, fill=(228, 224, 212, 245))
    y_sm = y_hi.resize((YW, YH), Image.LANCZOS)
    ya = y_sm.split()[3]
    y_sh = Image.new("RGBA", (YW, YH), (2, 6, 10, 255))
    y_sh.putalpha(ya.filter(ImageFilter.GaussianBlur(10)).point(lambda v: int(v * 0.90)))
    y_sh_s = Image.new("RGBA", (YW, YH), (0, 0, 0, 0))
    y_sh_s.paste(y_sh, (0, 4))
    y_final = Image.alpha_composite(y_sh_s, y_sm)
    yakinda_path = os.path.join(PUBLIC_DIR, "rizepoly_yakinda.png")
    y_final.save(yakinda_path, optimize=True)

    # Dark preview composite (with YAKINDA) for user visual check
    bg = Image.new("RGBA", (OUT_W, OUT_H), (4, 10, 14, 255))
    prev = Image.alpha_composite(bg, final_rgba)
    prev.alpha_composite(y_final, ((OUT_W - YW) // 2, OUT_H - 190))
    prev_path = os.path.join(ART_DIR, "logo_konsept_1_final_onizleme.png")
    prev.convert("RGB").save(prev_path)

    print(f"LOGO_PNG={logo_path}")
    print(f"DERIN_PNG={derin_path}")
    print(f"YAKINDA_PNG={yakinda_path}")
    print(f"PREVIEW={prev_path}")
    print(f"ZOOM={zoom_path}")
    print(f"O_DX_PCT={o_dx_pct:.3f}")
    print(f"O_DY_PCT={o_dy_pct:.3f}")
    print(f"STAR_X_PCT={star_x_pct:.3f}")
    print(f"STAR_Y_PCT={star_y_pct:.3f}")


if __name__ == "__main__":
    build_logo_exports()
