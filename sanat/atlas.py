# Bitki resimlerini tek buyuk resimde toplar: public/doku/bitki.png + bitki_n.png + bitki.json
import json, os, sys, numpy as np
from PIL import Image
K = 'sanat/cikti/'; B = json.load(open(K + 'bitki.json')); L = []
for ad, q in B.items():
    if ad in ('inek', 'koyun'): Image.open(f'{K}{ad}_0_r.png').save(f'public/doku/{ad}.png'); continue
    for i in range(q['n']):
        r = np.asarray(Image.open(f'{K}{ad}_{i}_r.png').convert('RGBA')).astype('f'); n = np.asarray(Image.open(f'{K}{ad}_{i}_n.png').convert('RGBA')).astype('f'); a = r[..., 3]; ys, xs = np.where(a > 60)
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1; pb = q['w'] / q['en']; L.append(dict(ad=ad, i=i, r=r[y0:y1, x0:x1], n=n[y0:y1, x0:x1], x=(x0 - q['w'] / 2) / pb, y=q['alt'] + (q['h'] - y1) / pb, w=(x1 - x0) / pb, h=(y1 - y0) / pb))
L.sort(key=lambda e: -e['r'].shape[0]); W = 2048; H = 2048; P = 6; x = y = P; sat = 0; A = np.zeros((H, W, 4), 'f'); N = np.full((H, W, 3), 128, 'f'); N[..., 2] = 255; out = {}
for e in L:
    h, w = e['r'].shape[:2]
    if x + w + P > W: x = P; y += sat + P; sat = 0
    assert y + h + P < H, 'atlas doldu'; A[y:y + h, x:x + w] = e['r']; N[y:y + h, x:x + w] = e['n'][..., :3]; m = e['n'][..., 3] < 8; N[y:y + h, x:x + w][m] = [128, 128, 255]
    out.setdefault(e['ad'], []).append([round(v, 5) for v in (x / W, y / H, w / W, h / H, e['x'], e['y'], e['w'], e['h'])]); x += w + P; sat = max(sat, h)
def tasir(C, a): # saydam yerlere komsu rengi yay (kenarda siyah hale olmasin)
    C = C.copy(); m = a > 40
    for _ in range(8):
        s = np.zeros_like(C); c = np.zeros(m.shape, 'f')
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)): k = np.roll(m, (dy, dx), (0, 1)); s += np.roll(C, (dy, dx), (0, 1)) * k[..., None]; c += k
        y = (~m) & (c > 0); C[y] = s[y] / c[y][:, None]; m = m | y
    return C, m
a = A[..., 3]; RGB, m = tasir(A[..., :3], a); RGB[~m] = [38, 56, 26]; N2, _ = tasir(N, a)
Image.fromarray(np.dstack([RGB, a]).clip(0, 255).astype('u1')).save('public/doku/bitki.png'); Image.fromarray(N2.clip(0, 255).astype('u1')).save('public/doku/bitki_n.png'); json.dump(out, open('src/v3/bitki.json', 'w')); print('dolu', y + sat, 'adet', len(L))
z = Image.new('RGBA', (W, y + sat + 8), (92, 104, 84, 255)); z.alpha_composite(Image.fromarray(np.dstack([RGB, a]).clip(0, 255).astype('u1')).crop((0, 0, W, y + sat + 8))); z.convert('RGB').save('sanat/cikti/_bak.png')
