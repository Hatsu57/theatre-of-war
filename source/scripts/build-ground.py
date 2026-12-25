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
UA = 'map-build/1.0'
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


# Desert battlefields under modern cities (Medina, Mecca, Ta'if ...): the tan street grids escape soften_towns.
# water: patches of modern reservoir to dry out, in shares of the inner picture (x, y, rx, ry).
DESERT = {'badr-624': {}, 'uhud-625': {}, 'khandaq-627': {}, 'mutah-629': {}, 'mecca-630': {}, 'hunayn-630': {},
          'taif-630': {}, 'camel-656': {'all': True, 'bare': True}, 'siffin-657': {'lake': True, 'water': [(0.62, 0.455, 0.1, 0.085)],
                         # the Euphrates where the reservoirs of Tabqa and Baath lie now: an approximate course between the stretches that survive
                         'river': [(0.395, 0.535), (0.45, 0.562), (0.52, 0.55), (0.585, 0.51), (0.635, 0.45), (0.675, 0.4), (0.715, 0.362)],
                         'riverOut': [(-0.02, 0.35), (0.05, 0.40), (0.1, 0.41), (0.16, 0.455), (0.22, 0.462), (0.28, 0.49), (0.33, 0.482), (0.385, 0.497)]}, 'nahrawan-658': {}, 'yamama-632': {}, 'walaja-633': {}, 'qadisiyyah-636': {'lake': True, 'bare': True, 'riverOut': [(0.47, -0.02), (0.5, 0.09), (0.49, 0.19), (0.53, 0.29), (0.541, 0.37), (0.547, 0.397), (0.532, 0.425), (0.512, 0.454), (0.525, 0.475), (0.539, 0.5), (0.541, 0.53), (0.557, 0.547), (0.58, 0.554), (0.593, 0.575), (0.63, 0.578), (0.69, 0.6), (0.76, 0.66), (0.85, 0.73), (0.92, 0.83), (1.02, 0.88)], 'river': [(0.665, -0.02), (0.69, 0.09), (0.63, 0.2), (0.55, 0.315), (0.6, 0.4), (0.655, 0.5), (0.665, 0.62), (0.73, 0.69), (0.82, 0.715), (0.87, 0.8), (1.02, 0.81)]}, 'bridge-634': {}, 'jalula-637': {'lake': True}, 'damascus-635': {}, 'heliopolis-640': {}, 'ajnadayn-634': {}, 'karbala-680': {'lake': True, 'water': [(0.22, 0.165, 0.09, 0.06)]}}


def fbm(shape, rng, octaves):
    out = np.zeros(shape, np.float32)
    for size, amp in octaves:
        n = max(2, int(round(shape[0] / size)))
        out += amp * cv2.resize(rng.normal(0, 1, (n, n)).astype(np.float32), (shape[1], shape[0]), interpolation=cv2.INTER_CUBIC)
    return out


def clear_modern(img, h, km, opt):
    """Lay plain desert over streets, blocks, roads and fields on level ground; keep hills, groves and rivers."""
    n = img.shape[0]; m = km * 1000 / n
    sea = cv2.GaussianBlur((cv2.resize(h.astype(np.float32), (n, n)) < 1.5).astype(np.float32), (0, 0), 1.5) if h.min() > -100 else np.zeros((n, n), np.float32)
    H = cv2.GaussianBlur(cv2.resize(h.astype(np.float32), (n, n), interpolation=cv2.INTER_CUBIC), (0, 0), 90 / m)
    gy, gx = np.gradient(H, m)
    level = 1 - np.clip((np.hypot(gx, gy) - 0.07) / 0.09, 0, 1)
    f = img.astype(np.float32); void = cv2.dilate((cv2.medianBlur(f.max(-1), 5) < 14).astype(np.uint8), np.ones((9, 9), np.uint8)) * (cv2.resize(h.astype(np.float32), (n, n)) < 40)  # open sea without a picture
    sea = np.maximum(sea, void); f = np.where(void[..., None] > 0, np.array([32, 48, 62], np.float32), f); r, g, b = f[..., 0], f[..., 1], f[..., 2]; lum = f.mean(-1)
    green = ((g > r * 1.0) & (g > b * 1.08) & (lum < 150)).astype(np.float32)
    water = ((b > r * 0.98) & (lum < 85)).astype(np.uint8)
    water = cv2.morphologyEx(water, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)).astype(np.float32)
    for x, y, rx, ry in opt.get('water', []):
        Y, X = np.mgrid[0:n, 0:n] / n
        water *= 1 - (((X - x) / rx) ** 2 + ((Y - y) / ry) ** 2 < 1)
    # Broad sheets of water are reservoirs of the 20th century (Assad, Razzaza ...): no river here is a kilometre wide.
    d = max(3, int((1000 if km < 50 else 1500) / m) | 1); lake = cv2.morphologyEx(((lum < 110) & (np.maximum(g, b) > r * 1.05) & bool(opt.get('lake'))).astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (d, d)))
    lake = cv2.dilate(lake, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (d, d))).astype(np.float32)
    if opt.get('bare'): lake = np.maximum(lake, cv2.dilate(np.maximum(green, water).astype(np.uint8), np.ones((5, 5), np.uint8)).astype(np.float32))
    water *= 1 - lake; green = green * (1 - lake)
    for x, y, rx, ry in opt.get('water', []): green = green * (1 - (((X - x) / rx) ** 2 + ((Y - y) / ry) ** 2 < 1))
    keep = np.clip(cv2.GaussianBlur(np.maximum(cv2.morphologyEx(green, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)), cv2.dilate(water, np.ones((3, 3), np.uint8))), (0, 0), 1.0) * 1.5, 0, 1)
    # How built over: fine contrast that does not come from the relief.
    fine = lum - cv2.GaussianBlur(lum, (0, 0), 70 / m)
    busy = np.sqrt(cv2.GaussianBlur(fine * fine, (0, 0), 260 / m))
    w = np.clip((busy - 3.5) / 4.0, 0, 1) if not opt.get('all') else np.ones_like(lum)
    w = cv2.GaussianBlur(w, (0, 0), 200 / m) * level * (1 - keep)
    dry = [1 - np.clip(sum(((np.mgrid[0:n, 0:n][1] / n - x) / rx) ** 2 + ((np.mgrid[0:n, 0:n][0] / n - y) / ry) ** 2 for _ in (0,)), 0, 1) for x, y, rx, ry in opt.get('water', [])]
    # The ground's own colour: the local mean of level, dry pixels without the darkest and brightest.
    lo, hi = np.percentile(lum[level > 0.5], [12, 90]) if (level > 0.5).any() else (0, 255)
    ok = ((level > 0.3) & (sea < 0.05) & (keep < 0.1) & (lum > lo) & (lum < hi)).astype(np.float32)
    def mean(sig):
        k = cv2.GaussianBlur(ok, (0, 0), sig / m)
        return cv2.GaussianBlur(f * ok[..., None], (0, 0), sig / m), k
    a, ka = mean(500); c, kc = mean(3000)
    base = (a + c * 0.06 + cv2.GaussianBlur(f, (0, 0), 500 / m) * 2e-3) / (ka + kc * 0.06 + 2e-3)[..., None]
    rng = np.random.default_rng(7)
    curve = cv2.GaussianBlur(H, (0, 0), 400 / m) - H                                   # hollows gather paler sand, rises gravel
    white = cv2.GaussianBlur(cv2.dilate(((f.min(-1) > 150) & (lum > base.mean(-1) + 25)).astype(np.float32), np.ones((5, 5))), (0, 0), 2) # tent cities, great roofs
    tone = fbm((n, n), rng, [(1800 / m, 4.0), (600 / m, 3.0), (200 / m, 2.6), (70 / m, 2.4), (30 / m, 2.0)]) + np.clip(curve, -6, 6) * 1.1
    ground = base * (1 + tone[..., None] / 135)
    out = f * (1 - w[..., None]) + ground * w[..., None]
    for d in [*dry, cv2.GaussianBlur(lake, (0, 0), 1.5) / 2, white / 2]:
        q = np.clip(d * 3, 0, 1)[..., None] * (1 - keep)[..., None]; out = out * (1 - q) + ground * q
    # Lone roads: thin dark or pale lines on what is left of the level ground.
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)); l8 = np.clip(out.mean(-1), 0, 255).astype(np.uint8)
    line = ((cv2.morphologyEx(l8, cv2.MORPH_BLACKHAT, k) > 9) | (cv2.morphologyEx(l8, cv2.MORPH_TOPHAT, k) > 12)) & (level > 0.5) & (keep < 0.1) & (water < 0.5)
    q = np.clip(cv2.GaussianBlur(cv2.dilate(line.astype(np.float32), np.ones((3, 3))), (0, 0), 1.0), 0, 1)[..., None]
    out = out * (1 - q) + ground * q
    if opt.get('river'):
        P = np.array(opt['river'], np.float32) * n; t = np.linspace(0, len(P) - 1, 400); i = np.clip(t.astype(int), 0, len(P) - 2); u = (t - i)[:, None]
        q0, q1, q2, q3 = P[np.maximum(i - 1, 0)], P[i], P[i + 1], P[np.minimum(i + 2, len(P) - 1)]
        c = 0.5 * (2 * q1 + (q2 - q0) * u + (2 * q0 - 5 * q1 + 4 * q2 - q3) * u ** 2 + (3 * q1 - q0 - 3 * q2 + q3) * u ** 3)
        line = np.zeros((n, n), np.uint8); cv2.polylines(line, [np.round(c * 16).astype(np.int32)], False, 1, 1, cv2.LINE_8, 4)
        far = cv2.distanceTransform(1 - line, cv2.DIST_L2, 5) * m + fbm((n, n), rng, [(700 / m, 45), (250 / m, 25)])
        for wide, col in ((430, (96, 98, 62)), (205, (168, 146, 104)), (165, (38, 52, 56))):       # reeds and thickets, sandbank, water
            a = np.clip((wide - far) / max(m * 1.5, 30), 0, 1)[..., None] * (0.55 if wide == 430 else 1); out = out * (1 - a) + np.array(col, np.float32) * a
    out = out * (1 - sea[..., None]) + f * sea[..., None]
    return np.clip(out, 0, 255).astype(np.uint8), float(w.mean())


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
    if site['id'] in DESERT:
        inner8, frac = clear_modern(np.clip(inner, 0, 255).astype(np.uint8), hi, INNER_KM, DESERT[site['id']])
        # the wide picture round it: the same, and the reservoir lies in the same place at a smaller share
        k = INNER_KM / OUTER_KM; o = {**DESERT[site['id']], 'water': [(0.5 + (x - 0.5) * k, 0.5 + (y - 0.5) * k, rx * k, ry * k) for x, y, rx, ry in DESERT[site['id']].get('water', [])], 'river': DESERT[site['id']].get('riverOut')}
        outer8, _ = clear_modern(outer8, ho, OUTER_KM, o)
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
