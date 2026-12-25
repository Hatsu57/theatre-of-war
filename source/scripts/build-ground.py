#!/usr/bin/env python3
"""Ground View scenes: a real-scale local landscape for every dossier battle.

For each battle site this builds, in a local east/north frame centred on the battlefield:
  * inner: 24 km x 24 km Sentinel-2 cloudless 2016 imagery (EOX, CC BY 4.0), 1024 px (~23 m/px),
           with a 257 x 257 elevation grid (~94 m) from Terrain Tiles (Mapzen/AWS Open Data, zoom 11);
  * outer: 96 km x 96 km context ring for the horizon, 512 px imagery (zoom 9) and 129 x 129 heights.
Modern towns and roads are visible at this resolution. A conservative pass softens grey built-up
patches below 900 m (inpainting from the surrounding fields); it is cosmetic and documented as such.

Output: public/data/ground-<id>.js, each registering
  {meta:{lon,lat,inner,outer,hmin,hmax}, inner:'data:image/jpeg…', outer:'data:…', hi:b64(gzip int16), ho:b64}
Usage: python3 scripts/build-ground.py [id …]
"""
import base64, gzip, io, json, math, os, sys, threading, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
import cv2

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, '.cache', 'ground')
OUT = os.path.join(ROOT, 'public', 'data')
UA = 'TheatreOfWarAtlas/1.0 (offline educational map build)'
S2 = 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg'
DEM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'

INNER_KM, INNER_PX, INNER_H = 24.0, 1024, 257
OUTER_KM, OUTER_PX, OUTER_H = 96.0, 512, 129
Z_S2_IN, Z_S2_OUT, Z_DEM_IN, Z_DEM_OUT = 12, 9, 11, 8

_lock = threading.Lock()
_mem = {}


def fetch(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return path
    os.makedirs(os.path.dirname(path), exist_ok=True)
    for attempt in range(5):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=40) as r:
                data = r.read()
            with open(path + '.part', 'wb') as f:
                f.write(data)
            os.replace(path + '.part', path)
            return path
        except Exception as e:  # noqa: BLE001
            if getattr(e, 'code', None) == 404:
                return None
            time.sleep(1.5 * (attempt + 1))
    raise RuntimeError('failed ' + url)


def tile(kind, z, x, y):
    key = (kind, z, x, y)
    with _lock:
        if key in _mem:
            return _mem[key]
    n = 2 ** z
    x %= n
    if kind == 's2':
        p = fetch(S2.format(z=z, x=x, y=y), os.path.join(CACHE, 's2', str(z), str(x), f'{y}.jpg'))
        arr = np.asarray(Image.open(p).convert('RGB'), dtype=np.float32) if p else np.zeros((256, 256, 3), np.float32)
    else:
        p = fetch(DEM.format(z=z, x=x, y=y), os.path.join(CACHE, 'dem', str(z), str(x), f'{y}.png'))
        if p:
            a = np.asarray(Image.open(p).convert('RGB'), dtype=np.float32)
            arr = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
        else:
            arr = np.zeros((256, 256), np.float32)
    with _lock:
        if len(_mem) > 6000:
            _mem.clear()
        _mem[key] = arr
    return arr


def merc(lon, lat, z):
    n = 256 * 2 ** z
    x = (lon + 180) / 360 * n
    s = np.clip(np.sin(np.radians(lat)), -0.9999, 0.9999)
    y = (0.5 - np.log((1 + s) / (1 - s)) / (4 * np.pi)) * n
    return x, y


def local_grid(lon0, lat0, km, n, centres):
    """lon/lat of an n x n grid spanning km x km (row 0 = north). centres: pixel centres vs. corners."""
    half = km * 500.0
    if centres:
        t = (np.arange(n) + 0.5) / n
    else:
        t = np.arange(n) / (n - 1)
    e = -half + t * 2 * half
    nn = half - t * 2 * half
    E, N = np.meshgrid(e, nn)
    lat = lat0 + N / 110574.0
    lon = lon0 + E / (111320.0 * np.cos(np.radians(lat0)))
    return lon, lat


def mosaic(kind, z, lon, lat, prefetch):
    x, y = merc(lon, lat, z)
    x0, x1 = int(np.floor(x.min())) // 256, int(np.floor(x.max())) // 256
    y0, y1 = int(np.floor(y.min())) // 256, int(np.floor(y.max())) // 256
    x0 -= 1; y0 -= 1; x1 += 1; y1 += 1
    keys = [(tx, ty) for ty in range(y0, y1 + 1) for tx in range(x0, x1 + 1)]
    list(prefetch.map(lambda k: tile(kind, z, k[0], k[1]), keys))
    ch = 3 if kind == 's2' else 1
    big = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256, ch), np.float32)
    for tx, ty in keys:
        t = tile(kind, z, tx, ty)
        big[(ty - y0) * 256:(ty - y0 + 1) * 256, (tx - x0) * 256:(tx - x0 + 1) * 256] = t.reshape(256, 256, ch)
    mx = (x - x0 * 256 - 0.5).astype(np.float32)
    my = (y - y0 * 256 - 0.5).astype(np.float32)
    interp = cv2.INTER_CUBIC if kind == 's2' else cv2.INTER_LINEAR
    out = cv2.remap(big, mx, my, interp, borderMode=cv2.BORDER_REFLECT)
    if kind != 's2' and out.ndim == 3:
        out = out[..., 0]
    return out


def soften_towns(img, elev):
    """Inpaint grey built-up patches (low saturation, mid brightness, lowland) from their surroundings."""
    hsv = cv2.cvtColor(img, cv2.COLOR_RGB2HSV)
    s, v = hsv[..., 1].astype(np.float32), hsv[..., 2].astype(np.float32)
    grey = (s < 38) & (v > 95) & (v < 215) & (elev < 900)
    # Built-up areas are also busy: high local variance.
    g = cv2.cvtColor(img, cv2.COLOR_RGB2GRAY).astype(np.float32)
    var = cv2.blur(g * g, (5, 5)) - cv2.blur(g, (5, 5)) ** 2
    mask = (grey & (var > 90)).astype(np.uint8)
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    mask = cv2.dilate(mask, np.ones((3, 3), np.uint8))
    frac = mask.mean()
    if frac < 0.0005:
        return img, frac
    out = cv2.inpaint(img, mask * 255, 4, cv2.INPAINT_TELEA)
    # Keep some texture so the patches read as fields, not smears.
    noise = (cv2.GaussianBlur(np.random.default_rng(1).normal(0, 7, img.shape[:2]).astype(np.float32), (0, 0), 1.2))[..., None]
    out = np.clip(out.astype(np.float32) + noise * mask[..., None], 0, 255).astype(np.uint8)
    return out, frac


def jpg_url(arr, q):
    b = io.BytesIO()
    Image.fromarray(arr).save(b, 'JPEG', quality=q, optimize=True, progressive=True)
    return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()


def i16_b64(h):
    return base64.b64encode(gzip.compress(np.round(h).astype('<i2').tobytes(), 9)).decode()


def build(site, pool):
    lon0, lat0 = site['lon'], site['lat']
    # Imagery (pixel centres) and heights (grid corners) for both rings.
    lon, lat = local_grid(lon0, lat0, INNER_KM, INNER_PX, True)
    inner = mosaic('s2', Z_S2_IN, lon, lat, pool)
    lon, lat = local_grid(lon0, lat0, OUTER_KM, OUTER_PX, True)
    outer = mosaic('s2', Z_S2_OUT, lon, lat, pool)
    lon, lat = local_grid(lon0, lat0, INNER_KM, INNER_H, False)
    hi = mosaic('dem', Z_DEM_IN, lon, lat, pool)
    lon, lat = local_grid(lon0, lat0, OUTER_KM, OUTER_H, False)
    ho = mosaic('dem', Z_DEM_OUT, lon, lat, pool)

    inner8 = np.clip(inner, 0, 255).astype(np.uint8)
    elev_px = cv2.resize(hi, (INNER_PX, INNER_PX), interpolation=cv2.INTER_LINEAR)
    inner8, frac = soften_towns(inner8, elev_px)
    outer8 = np.clip(outer, 0, 255).astype(np.uint8)
    # Sea floor is not wanted: the scene draws a water plane at 0 m.
    hi = np.maximum(hi, -40)
    ho = np.maximum(ho, -40)
    payload = {
        'meta': {'lon': lon0, 'lat': lat0, 'inner': INNER_KM, 'outer': OUTER_KM, 'hiN': INNER_H, 'hoN': OUTER_H,
                 'hmin': float(hi.min()), 'hmax': float(hi.max()), 'towns': round(float(frac), 4)},
        'inner': jpg_url(inner8, 82),
        'outer': jpg_url(outer8, 80),
        'hi': i16_b64(hi),
        'ho': i16_b64(ho),
    }
    name = f'ground-{site["id"]}'
    js = f'(window.__TWA=window.__TWA||{{}})[{json.dumps(name)}]={json.dumps(payload, separators=(",", ":"))};\n'
    with open(os.path.join(OUT, name + '.js'), 'w') as f:
        f.write(js)
    return len(js), frac, inner8


def main():
    sites = json.load(open(os.path.join(CACHE, 'sites.json')))
    want = set(sys.argv[1:])
    if want:
        sites = [s for s in sites if s['id'] in want]
    os.makedirs(OUT, exist_ok=True)
    total = 0
    t0 = time.time()
    with ThreadPoolExecutor(8) as pool:
        for i, s in enumerate(sites):
            n, frac, img = build(s, pool)
            total += n
            if want:
                Image.fromarray(img).save(os.path.join(CACHE, f'preview-{s["id"]}.jpg'), quality=85)
            print(f'[{i + 1}/{len(sites)}] {s["id"]}: {n / 1024:.0f} KB towns {frac:.3f}  ({time.time() - t0:.0f}s)', flush=True)
    print(f'ground scenes: {len(sites)}, {total / 1048576:.1f} MB')


if __name__ == '__main__':
    main()
