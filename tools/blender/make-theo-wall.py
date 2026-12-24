#!/usr/bin/env python3
"""Generates the masonry of Constantinople's land walls as tiling materials (no downloads, no licence attached).

theo_masonry  courses of small squared limestone blocks, levelled every 1.4 m by a band of five courses of thin
              brick in thick mortar, as on the walls of Theodosius II (bands about 0.4 m high). 5.6 m tile.
theo_ashlar   larger dressed blocks: plinths, cornices, copings and the paving of the wall-walk. 4.2 m tile.
theo_rubble   the mortared rubble of the wall's core, seen where the facing has fallen. 3 m tile.

Each is modelled as a height field block by block (sizes, set-back, tilt, chipped edges, pitting), from which the
normals and the occlusion follow; colour, stains and lichen are laid over it. Packed like fetch-pbr.py's scans.
Usage: python3 tools/blender/make-theo-wall.py
"""
import base64, io, json, os, sys
import numpy as np
from scipy import ndimage as nd
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
DATA = os.path.join(ROOT, 'data', 'pbr')
N = 2048


def noise(n, beta, seed, lo=1, hi=None, ax=1.0, ay=1.0):
    """Periodic noise with a power-law spectrum between lo and hi cycles a tile, mean 0, deviation 1."""
    r = np.random.default_rng(seed)
    fx = np.fft.fftfreq(n)[None, :] * n * ax
    fy = np.fft.fftfreq(n)[:, None] * n * ay
    f = np.hypot(fx, fy); f[0, 0] = 1
    a = f ** (-beta / 2.0)
    a[f < lo] = 0
    if hi: a *= np.exp(-(f / hi) ** 2)
    a[0, 0] = 0
    s = np.fft.ifft2(np.fft.fft2(r.standard_normal((n, n))) * a).real
    return (s / (s.std() + 1e-9)).astype(np.float32)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def courses(rows, tile, seed, jx, jy, edge):
    """rows: [(y0, y1, minw, maxw, kind)] in metres. Returns per pixel: inside distance (m), block id, kind, local x, y (-1..1)."""
    r = np.random.default_rng(seed); px = tile / N
    yy, xx = np.meshgrid((np.arange(N) + .5) * px, (np.arange(N) + .5) * px, indexing='ij')
    X = xx + jx; Y = (yy + jy) % tile
    dist = np.full((N, N), -1.0, np.float32); ident = np.zeros((N, N), np.int32); kind = np.zeros((N, N), np.int8)
    lx = np.zeros((N, N), np.float32); ly = np.zeros((N, N), np.float32); nid = 1
    for y0, y1, w0, w1, k in rows:
        m = (Y >= y0) & (Y < y1)
        ws = []
        while sum(ws) < tile: ws.append(r.uniform(w0, w1) if r.random() > .12 else r.uniform(w0, w1) * 1.35)
        ws = np.array(ws) * tile / sum(ws); e = np.concatenate([[0], np.cumsum(ws)]); off = r.uniform(0, tile)
        q = (X[m] + off) % tile; i = np.clip(np.searchsorted(e, q, side='right') - 1, 0, len(ws) - 1)
        c = (e[i] + e[i + 1]) / 2; hw = ws[i] / 2; hh = (y1 - y0) / 2; cy = (y0 + y1) / 2
        g = edge[k]; dx = hw - g - np.abs(q - c); dy = hh - g - np.abs(Y[m] - cy); rad = 0.35 * min(hh, .05)
        ax = np.maximum(rad - dx, 0); ay = np.maximum(rad - dy, 0)
        dist[m] = np.where((dx < rad) & (dy < rad), rad - np.hypot(ax, ay), np.minimum(dx, dy))
        ident[m] = nid + i; kind[m] = k; lx[m] = (q - c) / hw; ly[m] = (Y[m] - cy) / hh; nid += len(ws)
    return dist, ident, kind, lx, ly, nid


def finish(name, H, col, rough, tile, ao_r=(.02, .08), strength=1.0):
    px = tile / N
    gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) / (2 * px) * strength; gy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) / (2 * px) * strength
    l = np.sqrt(gx * gx + gy * gy + 1); nx = -gx / l; ny = -gy / l  # v runs with the image's rows
    ao = np.ones_like(H)
    for r in ao_r:
        b = nd.gaussian_filter(H, r / px, mode='wrap'); ao *= np.clip(1 - np.maximum(b - H, 0) / (r * .62), .25, 1)
    h = (H - np.percentile(H, .5)) / (np.percentile(H, 99.5) - np.percentile(H, .5) + 1e-6)
    cav = nd.gaussian_filter(H, .035 / px, mode='wrap') - H; col = col * (1 - .42 * smooth(.002, .022, cav))[..., None] * (1 + .10 * smooth(.002, .012, -cav))[..., None]
    enc = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)
    C = Image.fromarray(enc(np.where(col <= .0031308, col * 12.92, 1.055 * np.maximum(col, 1e-6) ** (1 / 2.4) - .055)), 'RGB')
    NH = Image.fromarray(np.dstack([enc(nx * .5 + .5), enc(ny * .5 + .5), enc(h)]), 'RGB')
    AR = Image.fromarray(np.dstack([enc(ao), enc(rough), np.zeros_like(enc(ao))]), 'RGB')
    os.makedirs(DATA, exist_ok=True)
    def put(im, key, q):
        b = io.BytesIO(); im.save(b, 'JPEG', quality=q, optimize=True)
        with open(os.path.join(DATA, key + '.js'), 'w') as f: f.write('(window.__TWA=window.__TWA||{})[' + json.dumps('pbr/' + key) + ']="data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode() + '";\n')
    for n in (512, 1024, 2048):
        rs = lambda im, s: im if im.size[0] == s else im.resize((s, s), Image.LANCZOS)
        put(rs(C, n), f'{name}_col_{n}', 86); put(rs(NH, n), f'{name}_nh_{n}', 89); put(rs(AR, max(256, n // 2)), f'{name}_ar_{max(256, n // 2)}', 86)
    if len(sys.argv) > 1: C.save(os.path.join(sys.argv[1], name + '_col.png')); NH.save(os.path.join(sys.argv[1], name + '_nh.png'))
    print(name, 'mean', col.reshape(-1, 3).mean(0).round(3), flush=True)


def per(ident, n, seed, lo, hi):
    return np.random.default_rng(seed).uniform(lo, hi, n + 1).astype(np.float32)[ident]


def masonry():
    T = 5.6; px = T / N; r = np.random.default_rng(5); rows = []
    for p in range(4):
        y = p * 1.4
        for k in range(5): rows.append((y + k * .08, y + (k + 1) * .08, .27, .40, 1))
        y += .4; hs = r.uniform(.8, 1.2, 4 if p % 2 else 4); hs = hs / hs.sum() * 1.0
        for h in hs: rows.append((y, y + h, .24, .52, 0)); y += h
    wob = noise(N, 2.4, 1, 2, 40) * .006; wob2 = noise(N, 2.4, 2, 2, 40) * .006
    d, i, k, lx, ly, n = courses(rows, T, 11, wob, wob2, {0: .011, 1: .019})
    rag = noise(N, 1.8, 3, 24, 400) * .0055 + noise(N, 2.2, 4, 8, 60) * .004
    stone = k == 0
    dd = d + rag * np.where(stone, 1.0, .5)
    age = per(i, n, 21, 0, 1); lost = age > .955                       # blocks gone or eaten deep by weather
    body = smooth(0, .018, dd)
    f1 = noise(N, 1.7, 6, 20, 700); f2 = noise(N, 2.6, 7, 4, 80); f3 = noise(N, 1.4, 8, 200)
    pits = np.minimum(noise(N, 1.2, 9, 60, 500) + 1.7, 0) * .006
    set_ = per(i, n, 22, -.008, .009); tx = per(i, n, 23, -.006, .006); ty = per(i, n, 24, -.006, .006)
    erode = smooth(.55, 1.6, f2 + per(i, n, 25, -.7, .7))
    face = .034 + set_ + tx * lx + ty * ly + f1 * .0022 + f2 * .002 + pits - erode * (.012 + .006 * np.abs(f1)) - .010 * (1 - smooth(0, .05, dd))
    face = np.where(lost & stone, -.022 + f1 * .0035 + f2 * .006, face)
    bf = .022 + set_ * .8 + f1 * .0014 + pits * .6 - per(i, n, 26, 0, .02) * (per(i, n, 27, 0, 1) > .8)
    joint = .004 + f1 * .0014 + f3 * .0002 + np.minimum(f2, 0) * .004
    H = np.where(stone, joint + (face - joint) * body, np.where(k == 1, joint + .008 + (bf - joint - .008) * smooth(0, .008, dd), joint))
    # colour, linear
    base = np.array([[.50, .435, .335], [.56, .50, .40], [.44, .385, .30], [.47, .44, .385], [.53, .43, .30]], np.float32)
    pick = np.random.default_rng(31).choice(5, n + 1, p=[.34, .24, .18, .14, .10]); S = base[pick][i] * per(i, n, 32, .80, 1.12)[..., None]
    S *= (1 + .10 * f1 + .07 * f2 + .05 * f3)[..., None]
    b0 = np.array([[.36, .155, .085], [.42, .20, .11], [.30, .12, .07], [.40, .235, .15], [.24, .10, .065]], np.float32)
    B = b0[np.random.default_rng(33).choice(5, n + 1)][i] * per(i, n, 34, .8, 1.15)[..., None] * (1 + .12 * f1 + .06 * f3)[..., None]
    Mo = np.array([.33, .275, .205], np.float32) * (1 + .12 * f1 + .10 * f2 + .05 * f3)[..., None]
    Mb = np.array([.40, .30, .225], np.float32) * (1 + .09 * f1 + .06 * f3)[..., None]
    t = smooth(.0, .012, dd)[..., None]; col = np.where(stone[..., None], Mo + (S - Mo) * t, Mb + (B - Mb) * t)
    col = np.where((lost & stone)[..., None], np.array([.33, .28, .22], np.float32) * (1 + .15 * f1)[..., None], col)
    # rain streaks from the brick bands, soot-dark crust, orange and grey lichen, moss in the joints
    st = noise(N, 2.6, 41, 3, 120, ay=6.0); crust = smooth(.2, 2.4, st + .5 * f2); col *= (1 - .34 * crust)[..., None] * np.array([1, 1.0, 1.01], np.float32)
    lic = smooth(1.75, 2.1, noise(N, 1.5, 42, 10, 260) + .3 * noise(N, 2, 43, 2, 8)); col = col * (1 - .55 * lic[..., None]) + .55 * lic[..., None] * np.array([.44, .33, .13], np.float32)
    lg = smooth(1.6, 2.0, noise(N, 1.5, 44, 12, 300) + .3 * noise(N, 2, 45, 2, 8)); col = col * (1 - .5 * lg[..., None]) + .5 * lg[..., None] * np.array([.50, .50, .44], np.float32)
    mo = smooth(.8, 1.9, noise(N, 2.2, 46, 2, 30)) * (1 - t[..., 0]) ; col = col * (1 - .7 * mo[..., None]) + .7 * mo[..., None] * np.array([.12, .14, .05], np.float32)
    finish('theo_masonry', H, np.clip(col, .01, .95), np.clip(.9 - .06 * f1 * .5 + .05 * crust, .6, 1), T)


def ashlar():
    T = 4.2; r = np.random.default_rng(15); rows = []; y = 0
    hs = np.array([.52, .44, .56, .46, .50, .60, .52, .60]); hs = hs / hs.sum() * T
    for h in hs: rows.append((y, y + h, .65, 1.3, 0)); y += h
    d, i, k, lx, ly, n = courses(rows, T, 13, noise(N, 2.4, 51, 2, 30) * .005, noise(N, 2.4, 52, 2, 30) * .005, {0: .006})
    f1 = noise(N, 1.7, 56, 20, 700); f2 = noise(N, 2.6, 57, 3, 60); f3 = noise(N, .9, 58, 200)
    dd = d + noise(N, 1.8, 53, 16, 300) * .006 + np.minimum(f2 + 1.1, 0) * .02
    pits = np.minimum(noise(N, 1.2, 59, 40, 400) + 1.6, 0) * .007; j = f1 * .002
    face = .022 + per(i, n, 62, -.006, .006) + per(i, n, 63, -.005, .005) * lx + per(i, n, 64, -.005, .005) * ly + f1 * .0016 + f2 * .003 + pits - .008 * (1 - smooth(0, .05, dd))
    H = j + (face - j) * smooth(0, .02, dd)
    base = np.array([[.55, .50, .415], [.60, .565, .49], [.49, .45, .385], [.52, .455, .35]], np.float32)
    S = base[np.random.default_rng(65).choice(4, n + 1)][i] * per(i, n, 66, .84, 1.1)[..., None] * (1 + .08 * f1 + .07 * f2 + .04 * f3)[..., None]
    Mo = np.array([.36, .315, .25], np.float32) * (1 + .1 * f1)[..., None]; t = smooth(0, .012, dd)[..., None]; col = Mo + (S - Mo) * t
    st = noise(N, 2.7, 71, 2, 110, ay=5.0); cr = smooth(.1, 2.4, st + .5 * f2); col *= (1 - .34 * cr)[..., None]
    lg = smooth(1.1, 1.6, noise(N, 1.5, 72, 10, 260)); col = col * (1 - .5 * lg[..., None]) + .5 * lg[..., None] * np.array([.46, .42, .28], np.float32)
    finish('theo_ashlar', H, np.clip(col, .01, .95), np.clip(.86 - .03 * f1, .6, 1), T)


def rubble():
    T = 3.0; r = np.random.default_rng(25); px = T / N
    pts = r.uniform(0, T, (520, 2)); P = np.concatenate([pts + np.array([a, b]) * T for a in (-1, 0, 1) for b in (-1, 0, 1)]); idx = np.tile(np.arange(520), 9)
    from scipy.spatial import cKDTree
    yy, xx = np.meshgrid((np.arange(N) + .5) * px, (np.arange(N) + .5) * px, indexing='ij'); wx = noise(N, 2.2, 81, 4, 90) * .012; wy = noise(N, 2.2, 82, 4, 90) * .012
    dd, ii = cKDTree(P).query(np.dstack([xx + wx, (yy + wy) * 1.0]).reshape(-1, 2), k=2, workers=-1); dd = dd.reshape(N, N, 2).astype(np.float32); i = idx[ii.reshape(N, N, 2)[..., 0]]
    e = (dd[..., 1] - dd[..., 0]) * .5; f1 = noise(N, 1.7, 86, 20, 700); f2 = noise(N, 2.6, 87, 4, 60); f3 = noise(N, .9, 88, 200)
    size = per(i, 520, 89, .003, .013); t = smooth(0, .02, e - size + f1 * .003); up = per(i, 520, 90, .02, .075)
    H = f1 * .004 + f2 * .009 + t * (up * smooth(0, .07, e) + f1 * .002)
    base = np.array([[.47, .41, .32], [.52, .48, .40], [.38, .33, .27], [.36, .17, .10], [.44, .42, .37]], np.float32); S = base[np.random.default_rng(91).choice(5, 521, p=[.32, .22, .18, .14, .14])][i] * per(i, 520, 92, .8, 1.15)[..., None] * (1 + .11 * f1 + .05 * f3)[..., None]
    Mo = np.array([.31, .25, .185], np.float32) * (1 + .12 * f1 + .12 * f2)[..., None]; col = Mo + (S - Mo) * t[..., None]
    finish('theo_rubble', H, np.clip(col, .01, .95), np.clip(.95 - .02 * f1, .7, 1), T, ao_r=(.03, .1))


masonry(); ashlar(); rubble()
c = os.path.join(DATA, 'credits.json'); J = json.load(open(c))
for k, nm in (('theo_masonry', 'Theodosian wall masonry'), ('theo_ashlar', 'Dressed limestone'), ('theo_rubble', 'Mortared rubble core')): J[k] = {'name': nm, 'authors': ['Generated for Theatre of War (scripts/make-theo-wall.py)'], 'licence': 'CC0', 'url': '', 'group': 'theo'}
json.dump(J, open(c, 'w'), indent=1)
