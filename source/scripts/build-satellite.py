#!/usr/bin/env python3
"""Builds the satellite colour layer from NASA Blue Marble Next Generation (June 2004, true
colour, 15 arc-seconds ~ 500 m; public domain, NASA Earth Observatory / Reto Stöckli).

Steps: crop tiles B1 + C1 to the map region, paint out modern reservoirs (Natural Earth
"Reservoir" polygons, nearly all filled after 1945) by inpainting from the surrounding land,
reproject to the app's Lambert azimuthal equal-area grid, and cut a two-level pyramid:
  sat-0.jpg        4096 x 2870, the whole map
  sat-2-<r>-<c>.jpg 4 x 4 tiles of 4096 x 2870 (16384 x 11480 in all, ~0.5 km per pixel)
Output: .cache/sat/
"""
import json, math, os
import numpy as np
from PIL import Image, ImageDraw
import cv2

Image.MAX_IMAGE_PIXELS = None
ORIGIN_LON, ORIGIN_LAT = 19.0, 46.0
R = 180 / math.pi
BOUNDS = dict(minX=-37.959105784353206, maxX=37.959105784353206, minY=-24.941960324428845, maxY=28.253557744271493)
MAP_W = BOUNDS['maxX'] - BOUNDS['minX']
MAP_H = BOUNDS['maxY'] - BOUNDS['minY']
FULL_W = 16384
FULL_H = round(FULL_W * MAP_H / MAP_W)
PPD = 240  # Blue Marble pixels per degree
LAT1, LAT0 = 77.0, 10.0  # crop window north and south
# Two overlapping source windows (OpenCV remap is limited to 32767 px per side).
WINDOWS = [(-60.0, 22.0), (14.0, 98.0)]
SPLIT_LON = 18.0
# Reservoirs filled after 1945 (Natural Earth names). Dam-regulated natural lakes are kept.
POST_1945 = {'Lake Nasser', 'Kakhovka Reservoir', 'Kremenchuk Reservoir', 'Kiev Reservoir', 'Rybinsk Reservoir',
  'Samara Reservoir', 'Volgograd Reservoir', 'Saratov Reservoir', 'Tsimlyansk Reservoir', 'Cheboksary Reservoir',
  'Nizhnekamsk Reservoir', 'Votkinsk Reservoir', 'Kama Reservoir', 'Gorky Reservoir', 'Kostroma Reservoir',
  'Mingevir Reservoir', 'Ataturk Barajt', 'Keban Baraji', 'Buhayrat al-Assad', 'Buhayrat ath Tharthar', 'Saksak Dagi',
  'Kauno marios', 'Khashm el Girba Dam', 'Embalse de Entrepeas', 'Embalse de Buendía', 'Embalse de García de Sola',
  'Embalse de Orellana', 'Embalse de Cala', 'Novosibirsk Reservoir', 'Shardara Bgeni', 'Toktogul Suu Saktagychy',
  'Obanbori Qayroqum', 'Tarbela Dam', 'Kapchagay Reservoir', None}
OUT = '.cache/sat'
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


TILES = {'B1': -90, 'C1': 0, 'D1': 90}


def load_window(lon0, lon1):
    top = int((90 - LAT1) * PPD)
    bot = int((90 - LAT0) * PPD)
    parts = []
    for name, tl in TILES.items():
        a, b = max(lon0, tl), min(lon1, tl + 90)
        if a >= b:
            continue
        im = Image.open(f'.cache/bmng/world.200406.{name}.jpg')
        parts.append(np.asarray(im.crop((int((a - tl) * PPD), top, int((b - tl) * PPD), bot))))
    return np.ascontiguousarray(np.concatenate(parts, axis=1))


def paint_out_reservoirs(img, lon0):
    gj = json.load(open('.cache/ne_10m_lakes.geojson'))
    n = 0
    for f in gj['features']:
        p = f.get('properties') or {}
        if p.get('featurecla') != 'Reservoir' or p.get('name') not in POST_1945:
            continue
        g = f['geometry']
        polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
        for poly in polys:
            outer = np.asarray(poly[0])
            px = (outer[:, 0] - lon0) * PPD
            py = (LAT1 - outer[:, 1]) * PPD
            x0, x1 = int(max(0, px.min() - 40)), int(min(img.shape[1], px.max() + 40))
            y0, y1 = int(max(0, py.min() - 40)), int(min(img.shape[0], py.max() + 40))
            if x1 - x0 < 3 or y1 - y0 < 3:
                continue
            m = Image.new('L', (x1 - x0, y1 - y0), 0)
            d = ImageDraw.Draw(m)
            for ri, ring in enumerate(poly):
                r = np.asarray(ring)
                pts = list(zip(((r[:, 0] - lon0) * PPD - x0).tolist(), ((LAT1 - r[:, 1]) * PPD - y0).tolist()))
                if len(pts) >= 3:
                    d.polygon(pts, fill=255 if ri == 0 else 0)
            mask = cv2.dilate(np.asarray(m), np.ones((9, 9), np.uint8))
            if mask.max() == 0:
                continue
            patch = np.ascontiguousarray(img[y0:y1, x0:x1])
            img[y0:y1, x0:x1] = cv2.inpaint(patch, mask, 12, cv2.INPAINT_TELEA)
            n += 1
    return n


def laea(lon, lat):
    phi = np.radians(lat)
    dl = np.radians(lon - ORIGIN_LON)
    cp, sp, cdl = np.cos(phi), np.sin(phi), np.cos(dl)
    k = np.sqrt(2 / (1 + s0 * sp + c0 * cp * cdl))
    return R * k * cp * np.sin(dl), R * k * (c0 * sp - s0 * cp * cdl)


def restore_aral(full):
    # The Aral Sea before its desiccation (Natural Earth historic shoreline), coloured like the
    # remaining open water of the lake in the 2004 image, with a feathered shore.
    gj = json.load(open('.cache/ne_10m_lakes_historic.geojson'))
    feat = next(f for f in gj['features'] if f['properties'].get('name') == 'Aral Sea')
    g = feat['geometry']
    polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    m = Image.new('L', (FULL_W, FULL_H), 0)
    d = ImageDraw.Draw(m)
    for poly in polys:
        for ri, ring in enumerate(poly):
            r = np.asarray(ring)
            x, y = laea(r[:, 0], r[:, 1])
            pts = list(zip(((x - BOUNDS['minX']) / MAP_W * FULL_W).tolist(), ((BOUNDS['maxY'] - y) / MAP_H * FULL_H).tolist()))
            d.polygon(pts, fill=255 if ri == 0 else 0)
    mask = np.asarray(m)
    ys, xs = np.nonzero(mask)
    y0, y1, x0, x1 = ys.min() - 20, ys.max() + 20, xs.min() - 20, xs.max() + 20
    patch = full[y0:y1, x0:x1].astype(np.float32)
    mk = mask[y0:y1, x0:x1]
    # Current open water inside the old shoreline: dark, saturated pixels.
    lum = patch.mean(-1)
    water = (mk > 0) & (lum < np.percentile(lum[mk > 0], 25))
    col = np.array([18.0, 44.0, 56.0])  # dark brackish teal, as open water elsewhere in the image
    soft = cv2.GaussianBlur(mk.astype(np.float32) / 255, (0, 0), 2.5)[..., None]
    tex = (patch - patch.mean(axis=(0, 1))) * 0.08 + col  # keep a trace of texture
    full[y0:y1, x0:x1] = np.clip(patch * (1 - soft) + tex * soft, 0, 255).astype(np.uint8)
    print('Aral Sea restored to its pre-1960 shoreline; water colour', col.round(), flush=True)


def main():
    srcs = []
    for lon0, lon1 in WINDOWS:
        w = load_window(lon0, lon1)
        n = paint_out_reservoirs(w, lon0)
        print(f'window {lon0}..{lon1}: {w.shape}, reservoirs painted out: {n}', flush=True)
        srcs.append((lon0, w))
    full = np.zeros((FULL_H, FULL_W, 3), np.uint8)
    step = 1024
    for j0 in range(0, FULL_H, step):
        j1 = min(FULL_H, j0 + step)
        xs = BOUNDS['minX'] + (np.arange(FULL_W) + 0.5) / FULL_W * MAP_W
        ys = BOUNDS['maxY'] - (np.arange(j0, j1) + 0.5) / FULL_H * MAP_H
        X, Y = np.meshgrid(xs, ys)
        lon, lat = laea_inv(X, Y)
        my = ((LAT1 - lat) * PPD - 0.5).astype(np.float32)
        out = None
        for k, (lon0, src) in enumerate(srcs):
            mx = ((lon - lon0) * PPD - 0.5).astype(np.float32)
            r = cv2.remap(src, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
            out = r if out is None else np.where((lon >= SPLIT_LON)[..., None], r, out)
        full[j0:j1] = out
        print(f'  rows {j1}/{FULL_H}', flush=True)
    del srcs
    restore_aral(full)
    TW, TH = FULL_W // 4, FULL_H // 4
    for r in range(4):
        for c in range(4):
            tile = full[r * TH:(r + 1) * TH if r < 3 else FULL_H, c * TW:(c + 1) * TW]
            Image.fromarray(tile).save(f'{OUT}/sat-2-{r}-{c}.jpg', quality=86, optimize=True, progressive=True, subsampling=0)
    small = cv2.resize(full, (4096, round(4096 * FULL_H / FULL_W)), interpolation=cv2.INTER_AREA)
    Image.fromarray(small).save(f'{OUT}/sat-0.jpg', quality=88, optimize=True, progressive=True, subsampling=0)
    json.dump({'fullW': FULL_W, 'fullH': FULL_H, 'tile': [TW, TH], 'grid': 4}, open(f'{OUT}/meta.json', 'w'))
    print('done')


if __name__ == '__main__':
    main()
