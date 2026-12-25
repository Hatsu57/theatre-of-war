#!/usr/bin/env python3
"""Re-encodes the packed assets of public/data/ into compact versions for the one-file build.

The folder release keeps full quality; the single HTML file (npm run build:single) embeds these:
  * satellite overview and the 16 detail tiles as WebP (detail tiles at half resolution);
  * elevation grid at half resolution (2048 px wide), relief normals and land/depth mask as WebP;
  * ground views: inner imagery 400 px WebP (~60 m/px), horizon ring 256 px, heights 129 / 65 grids;
  * recordings as 60-second mono MP3 clips at 32 kbit/s;
  * borders unchanged (already compact vector data).
Output: .cache/single/<asset>.json, each the JSON payload the app's loader expects.
Usage: python3 scripts/build-single-assets.py
"""
import base64, gzip, io, json, os, re, subprocess, sys, tempfile
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'public', 'data')
OUT = os.path.join(ROOT, '.cache', 'single')
os.makedirs(OUT, exist_ok=True)
REG = re.compile(r'^\(window\.__TWA=window\.__TWA\|\|\{\}\)\[("[^"]+")\]=(.*);\s*$', re.S)


def read(name):
    s = open(os.path.join(SRC, name + '.js'), encoding='utf8').read()
    m = REG.match(s)
    return json.loads(m.group(2))


def write(name, payload):
    with open(os.path.join(OUT, name + '.json'), 'w', encoding='utf8') as f:
        json.dump(payload, f, separators=(',', ':'))


def img_from_dataurl(u):
    return Image.open(io.BytesIO(base64.b64decode(u.split(',', 1)[1])))


def webp(img, q, size=None, lossless=False):
    if size:
        img = img.resize(size, Image.LANCZOS)
    b = io.BytesIO()
    if img.mode not in ('RGB', 'RGBA'):
        img = img.convert('RGB')
    img.save(b, 'WEBP', quality=q, method=6, lossless=lossless)
    return 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()


def gz_b64(arr):
    return base64.b64encode(gzip.compress(arr.tobytes(), 9)).decode()


def half_grid(arr, n):
    """Resample an n x n int16 grid to (n+1)//2 (keeps corners: 257 -> 129)."""
    g = arr.reshape(n, n)[::2, ::2]
    return np.ascontiguousarray(g)


names = sorted(f[:-3] for f in os.listdir(SRC) if f.endswith('.js'))
only = set(sys.argv[1:])
total = 0
for name in names:
    if only and not any(name.startswith(o) for o in only):
        continue
    p = read(name)
    if name == 'sat-0':
        im = img_from_dataurl(p)
        out = webp(im, 80)
    elif name.startswith('sat-2-'):
        im = img_from_dataurl(p)
        out = webp(im, 74, (im.width // 2, im.height // 2))
    elif name == 'normals':
        out = webp(img_from_dataurl(p), 82)
    elif name == 'aux':
        im = img_from_dataurl(p)
        out = webp(im, 90, (im.width // 2, im.height // 2))
    elif name == 'heights':
        raw = np.frombuffer(gzip.decompress(base64.b64decode(p)), dtype='<i2')
        W = 4096
        H = raw.size // W
        g = raw.reshape(H, W).astype(np.int32)
        h2, w2 = H // 2, W // 2
        g = g[:h2 * 2, :w2 * 2].reshape(h2, 2, w2, 2)
        mean = g.mean(axis=(1, 3))
        out = gz_b64(np.round(mean).astype('<i2'))
        json.dump({'W': w2, 'H': h2}, open(os.path.join(OUT, '_heights_meta.json'), 'w'))
    elif name.startswith('ground-'):
        m = p['meta']
        hi_raw = gzip.decompress(base64.b64decode(p['hi']))
        ho_raw = gzip.decompress(base64.b64decode(p['ho']))
        hn, on = m['hiN'], m['hoN']
        dt = np.dtype('<i2')
        hi = half_grid(np.frombuffer(hi_raw, dtype=dt), hn)
        ho = half_grid(np.frombuffer(ho_raw, dtype=dt), on)
        m = dict(m, hiN=hi.shape[0], hoN=ho.shape[0])
        out = {'meta': m, 'inner': webp(img_from_dataurl(p['inner']), 60, (400, 400)),
               'outer': webp(img_from_dataurl(p['outer']), 60, (256, 256)), 'hi': gz_b64(hi), 'ho': gz_b64(ho)}
    elif name.startswith('audio-'):
        with tempfile.TemporaryDirectory() as td:
            src = os.path.join(td, 'in.mp3')
            dst = os.path.join(td, 'out.mp3')
            open(src, 'wb').write(base64.b64decode(p.split(',', 1)[1]))
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-t', '60', '-af', 'afade=t=out:st=57:d=3',
                            '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '32k', dst], check=True)
            out = 'data:audio/mpeg;base64,' + base64.b64encode(open(dst, 'rb').read()).decode()
    else:
        out = p  # borders and anything else: unchanged
    write(name, out)
    sz = os.path.getsize(os.path.join(OUT, name + '.json'))
    total += sz
# Photo-scanned PBR textures (ground, masonry): the 512 px colour/normal and 256 px roughness maps only.
# Stored as pbr~<name>.json; inline-html.mjs turns '~' back into '/'.
if not only or any(o.startswith('pbr') for o in only):
    PD = os.path.join(SRC, 'pbr')
    for f in sorted(os.listdir(PD)):
        mm = re.match(r'(.+)_(col|nh)_512\.js$|(.+)_ar_256\.js$|sky_hdri\.js$', f)
        if not mm: continue
        sm = REG.match(open(os.path.join(PD, f), encoding='utf8').read())
        open(os.path.join(OUT, 'pbr~' + f[:-3] + '.json'), 'w').write(sm.group(2))
        total += os.path.getsize(os.path.join(OUT, 'pbr~' + f[:-3] + '.json'))

print(f'{len(os.listdir(OUT))} files, {total / 1048576:.1f} MB written this run')
