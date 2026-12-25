"""Replace the Caspian Sea's patchy bathymetry (missing source tiles left square blocks) in aux.png
with a smooth depth from distance to shore, scaled by basin: the northern Caspian is very shallow
(mostly under 10 m), the middle basin reaches about 790 m and the southern about 1,000 m."""
import numpy as np
from PIL import Image
im = np.asarray(Image.open('.cache/relief/aux.orig.png').convert('RGB')).copy()
H, W, _ = im.shape
x0, x1, y0, y1 = int(W * 0.72), int(W * 0.94), int(H * 0.25), int(H * 0.75)
sub = im[y0:y1, x0:x1]
water = sub[..., 0] < 128
# Caspian = the largest connected water body in the window (flood fill from its deepest-looking point).
lab = np.zeros(water.shape, np.int32)
from collections import deque
best, bid, cur = 0, 0, 0
for sy, sx in zip(*np.nonzero(water[::8, ::8])):
    sy *= 8; sx *= 8
    if lab[sy, sx]: continue
    cur += 1; q = deque([(sy, sx)]); lab[sy, sx] = cur; n = 0
    while q:
        y, x = q.popleft(); n += 1
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            yy, xx = y + dy, x + dx
            if 0 <= yy < lab.shape[0] and 0 <= xx < lab.shape[1] and water[yy, xx] and not lab[yy, xx]:
                lab[yy, xx] = cur; q.append((yy, xx))
    if n > best: best, bid = n, cur
casp = lab == bid
# Distance to shore by repeated 3x3 erosion.
dist = np.zeros(casp.shape, np.float32); m = casp.copy(); k = 0
while m.any() and k < 200:
    k += 1; dist[m] = k
    e = m.copy()
    e[1:] &= m[:-1]; e[:-1] &= m[1:]; e[:, 1:] &= m[:, :-1]; e[:, :-1] &= m[:, 1:]
    m = e
rows = np.nonzero(casp.any(1))[0]; top, bot = rows.min(), rows.max()
t = (np.arange(casp.shape[0]) - top) / max(1, bot - top)       # 0 north … 1 south
cap = np.interp(t, [0, 0.33, 0.42, 0.6, 0.72, 1], [8, 15, 400, 790, 600, 1000])[:, None]
depth_m = cap * (1 - np.exp(-dist / 18.0))
g = np.sqrt(np.clip(depth_m, 3, 6000) / 6000) * 255
sub[..., 1] = np.where(casp, g, sub[..., 1]).astype(np.uint8)
im[y0:y1, x0:x1] = sub
Image.fromarray(im, 'RGB').save('.cache/relief/aux.png', optimize=True)
print('caspian px', casp.sum(), 'max dist', k)
