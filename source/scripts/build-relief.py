#!/usr/bin/env python3
"""Builds the relief layers for the map from real elevation and bathymetry.

Source: Terrain Tiles on AWS (Mapzen terrarium encoding; SRTM, GMTED2010, ETOPO1 and others),
zoom 7 (about 1 km per pixel at 45° N). Coastlines and lakes come from Natural Earth 10m.
Modern reservoirs (Natural Earth featurecla "Reservoir") are treated as land, because almost
all of them were filled after 1945.

Outputs (in .cache/relief/, packed into the app by scripts/pack-assets.mjs):
  heights.i16   int16 metres, row-major, W x H, north row first (land >= 0, sea/lakes < 0)
  normals.png   RGB normal map of the vertically exaggerated relief (x east, y up, z south)
  aux.png       R = land mask (antialiased), G = water depth (sqrt, 0..255 = 0..6000 m), B = 0
Grid: W = 4096, H = round(W * MAP_H / MAP_W) on the app's Lambert azimuthal equal-area plane.
"""
import json, math, os, sys, io, concurrent.futures as cf, urllib.request
import numpy as np
from PIL import Image, ImageDraw
import cv2

W = 4096
ORIGIN_LON, ORIGIN_LAT = 19.0, 46.0
R = 180 / math.pi
BOUNDS = dict(minX=-37.959105784353206, maxX=37.959105784353206, minY=-24.941960324428845, maxY=28.253557744271493)
MAP_W = BOUNDS['maxX'] - BOUNDS['minX']
MAP_H = BOUNDS['maxY'] - BOUNDS['minY']
H = round(W * MAP_H / MAP_W)
EXAG = 14.0
M_TO_WORLD = EXAG / 111000.0
Z = 7
CACHE = '.cache/tiles7'
OUT = '.cache/relief'
os.makedirs(CACHE, exist_ok=True)
os.makedirs(OUT, exist_ok=True)

s0, c0 = math.sin(math.radians(ORIGIN_LAT)), math.cos(math.radians(ORIGIN_LAT))


def laea_inv(x, y):
    rho = np.hypot(x, y)
    rho = np.where(rho < 1e-9, 1e-9, rho)
    c = 2 * np.arcsin(np.minimum(1, rho / (2 * R)))
    sc, cc = np.sin(c), np.cos(c)
    lat = np.degrees(np.arcsin(cc * s0 + (y * sc * c0) / rho))
    lon = ORIGIN_LON + np.degrees(np.arctan2(x * sc, rho * c0 * cc - y * s0 * sc))
    return lon, lat


def laea(lon, lat):
    phi = np.radians(lat)
    dl = np.radians(lon - ORIGIN_LON)
    cp, sp, cdl = np.cos(phi), np.sin(phi), np.cos(dl)
    k = np.sqrt(2 / (1 + s0 * sp + c0 * cp * cdl))
    return R * k * cp * np.sin(dl), R * k * (c0 * sp - s0 * cp * cdl)


def grid_lonlat(w, h, j0=0, j1=None):
    j1 = h if j1 is None else j1
    xs = BOUNDS['minX'] + (np.arange(w) + 0.5) / w * MAP_W
    ys = BOUNDS['maxY'] - (np.arange(j0, j1) + 0.5) / h * MAP_H
    X, Y = np.meshgrid(xs, ys)
    return laea_inv(X, Y)


def merc_px(lon, lat):
    n = 2 ** Z
    x = (lon + 180) / 360 * n * 256
    s = np.sin(np.radians(np.clip(lat, -85, 85)))
    y = (0.5 - np.log((1 + s) / (1 - s)) / (4 * math.pi)) * n * 256
    return x, y


def fetch(tx, ty):
    f = f'{CACHE}/{tx}_{ty}.png'
    if not os.path.exists(f):
        url = f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{tx}/{ty}.png'
        for attempt in range(5):
            try:
                with urllib.request.urlopen(url, timeout=60) as r:
                    data = r.read()
                with open(f, 'wb') as fh:
                    fh.write(data)
                break
            except Exception as e:  # noqa: BLE001
                if attempt == 4:
                    raise
    return f


def main():
    lon, lat = grid_lonlat(W, H)
    mx, my = merc_px(lon, lat)
    tx0, tx1 = int(mx.min() // 256) - 1, int(mx.max() // 256) + 1
    ty0, ty1 = int(my.min() // 256) - 1, int(my.max() // 256) + 1
    jobs = [(x, y) for x in range(tx0, tx1 + 1) for y in range(ty0, ty1 + 1)]
    print(f'tiles {len(jobs)} ({tx0}-{tx1}, {ty0}-{ty1})', flush=True)
    with cf.ThreadPoolExecutor(16) as ex:
        for i, _ in enumerate(ex.map(lambda t: fetch(*t), jobs)):
            if i % 200 == 0:
                print(f'  {i}/{len(jobs)}', flush=True)
    mosaic = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256), np.float32)
    for (x, y) in jobs:
        a = np.asarray(Image.open(f'{CACHE}/{x}_{y}.png').convert('RGB')).astype(np.float32)
        mosaic[(y - ty0) * 256:(y - ty0 + 1) * 256, (x - tx0) * 256:(x - tx0 + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    # Area-average to the output grid: sample a 2x2 sub-grid per cell with bilinear remap.
    acc = np.zeros((H, W), np.float32)
    for sj in (0.25, 0.75):
        for si in (0.25, 0.75):
            xs = BOUNDS['minX'] + (np.arange(W) + si) / W * MAP_W
            ys = BOUNDS['maxY'] - (np.arange(H) + sj) / H * MAP_H
            X, Y = np.meshgrid(xs, ys)
            lo, la = laea_inv(X, Y)
            px, py = merc_px(lo, la)
            acc += cv2.remap(mosaic, (px - tx0 * 256 - 0.5).astype(np.float32), (py - ty0 * 256 - 0.5).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    elev = acc / 4
    del mosaic

    # Land mask from Natural Earth (4x supersampled, antialiased).
    SS = 4
    def draw_layer(files, keep=lambda p: True):
        img = Image.new('L', (W * SS, H * SS), 0)
        d = ImageDraw.Draw(img)
        for fname in files:
            gj = json.load(open(f'.cache/{fname}.geojson'))
            for f in gj['features']:
                if not keep(f.get('properties') or {}):
                    continue
                g = f['geometry']
                if g is None:
                    continue
                polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
                for poly in polys:
                    for ri, ring in enumerate(poly):
                        a = np.asarray(ring, np.float64)
                        if a[:, 1].max() < 5 or a[:, 1].min() > 85 or a[:, 0].max() < -50 or a[:, 0].min() > 95:
                            continue
                        x, y = laea(a[:, 0], np.clip(a[:, 1], -89, 89))
                        px = (x - BOUNDS['minX']) / MAP_W * W * SS
                        py = (BOUNDS['maxY'] - y) / MAP_H * H * SS
                        pts = list(zip(px.tolist(), py.tolist()))
                        if len(pts) >= 3:
                            d.polygon(pts, fill=255 if ri == 0 else 0)
        return img
    land = draw_layer(['ne_10m_land', 'ne_10m_minor_islands'])
    # Modern reservoirs count as land; the Aral Sea takes its pre-1960 shoreline (Natural Earth historic lakes).
    lakes = draw_layer(['ne_10m_lakes', 'ne_10m_lakes_europe', 'ne_10m_lakes_historic'], keep=lambda p: p.get('featurecla') != 'Reservoir' and p.get('name') not in ('Lake Chad', 'Lake Texcoco', 'Lop Nur'))
    land = np.asarray(land.resize((W, H), Image.BOX), np.float32) / 255
    lakes = np.asarray(lakes.resize((W, H), Image.BOX), np.float32) / 255
    mask = np.clip(land - lakes, 0, 1)

    isLand = mask >= 0.5
    # Water must be below sea level and land above it (keep real depressions such as the Dead Sea).
    # Coastal land cells that picked up bathymetry from the coarser source are lifted to 1 m.
    elev = np.where(isLand, np.where(elev < -60, 1.0, elev), np.minimum(elev, -3.0))
    # Lakes: drawn as shallow water (their bed depth is not in the source).
    lakeOnly = (lakes >= 0.5) & (land >= 0.5)
    elev = np.where(lakeOnly, -20.0, elev)

    hi16 = np.clip(np.round(elev), -32000, 32000).astype('<i2')
    hi16.tofile(f'{OUT}/heights.i16')

    # Normal map of the exaggerated relief (land only, water flat).
    hw = np.where(isLand, np.maximum(elev, 0), 0) * M_TO_WORLD
    dx = MAP_W / W
    dz = MAP_H / H
    gx = (np.roll(hw, -1, 1) - np.roll(hw, 1, 1)) / (2 * dx)
    gz = (np.roll(hw, -1, 0) - np.roll(hw, 1, 0)) / (2 * dz)
    n = np.stack([-gx, np.ones_like(gx), -gz], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    nimg = np.clip((n * 0.5 + 0.5) * 255 + 0.5, 0, 255).astype(np.uint8)
    Image.fromarray(nimg, 'RGB').save(f'{OUT}/normals.png', optimize=True)

    depth = np.where(isLand, 0, np.sqrt(np.clip(-elev, 0, 6000) / 6000) * 255)
    aux = np.stack([mask * 255, depth, np.zeros_like(depth)], -1).astype(np.uint8)
    Image.fromarray(aux, 'RGB').save(f'{OUT}/aux.png', optimize=True)
    json.dump({'W': W, 'H': H}, open(f'{OUT}/meta.json', 'w'))
    print(f'relief {W}x{H}: land {isLand.mean():.3f}, max {elev.max():.0f} m, min {elev.min():.0f} m')


if __name__ == '__main__':
    main()
