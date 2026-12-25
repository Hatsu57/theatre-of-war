#!/usr/bin/env python3
"""Historical borders, rebuilt for close viewing.

Source: Cliopatria (Seshat Global History Databank; Bennett et al. 2025, Scientific Data), CC BY 4.0.
About 1,600 polities with year ranges; only POLITY rows are used (composite groupings in
parentheses and alliance RELATION rows are skipped, but MemberOf is kept to colour dependencies).
Changes made for this atlas (as the licence asks us to indicate):

 1. Snapshots: one every 25 years before 800, then 15, 10, 5, and yearly from 1912, taken at
    years where Cliopatria records a change (see snapshot_years()).
 2. Overlaps between polities are resolved in favour of the smaller (more specific) polity.
 3. Topology: mapshaper converts each snapshot to TopoJSON, so a border shared by two polities
    is one arc and both sides always move together (no gaps, no overlaps).
 4. Natural features: interior border arcs that run alongside a major river for at least ~25 km
    are snapped onto the river; in mountains, vertices move to the crest line found in the
    elevation model within +-12 km. Moves are tapered at the ends, junctions never move.
 5. Smoothing: Chaikin corner cutting removes the ruler-straight look; before 1815 a gentle
    meander of about +-1 km (well inside the source's uncertainty) is added to long straight runs.
 6. Polities are not clipped to the coast here: the app masks fills with the real land mask, and
    border lines are clipped to land, so coastlines are always the Natural Earth ones.

Output: public/data/borders-<year>.js (gzip+base64 JSON registered as window.__TWA[...]) and
public/data/borders-index.js. Coordinates are app world units (x east, z south), x1e3, delta-coded.
"""
import json, math, os, subprocess, sys, gzip, base64
import numpy as np
import shapely
import shapely.affinity
import shapely.prepared
from shapely.geometry import LineString, Polygon, MultiPolygon, shape, mapping, Point
from shapely.ops import unary_union, nearest_points
from shapely.strtree import STRtree

ORIGIN_LON, ORIGIN_LAT = 19.0, 46.0
R = 180 / math.pi
BOUNDS = dict(minX=-37.959105784353206, maxX=37.959105784353206, minY=-24.941960324428845, maxY=28.253557744271493)
MAP_W = BOUNDS['maxX'] - BOUNDS['minX']
MAP_H = BOUNDS['maxY'] - BOUNDS['minY']
CX = (BOUNDS['minX'] + BOUNDS['maxX']) / 2
CY = (BOUNDS['minY'] + BOUNDS['maxY']) / 2
s0, c0 = math.sin(math.radians(ORIGIN_LAT)), math.cos(math.radians(ORIGIN_LAT))
KM = 1 / 111.195  # world units per km
OUT = 'public/data'
TMP = '.cache/clio-tmp'
os.makedirs(OUT, exist_ok=True)
os.makedirs(TMP, exist_ok=True)


def laea(lon, lat):
    lon = np.asarray(lon, np.float64); lat = np.clip(np.asarray(lat, np.float64), -89.9, 89.9)
    phi = np.radians(lat)
    dl = np.radians(lon - ORIGIN_LON)
    cp, sp, cdl = np.cos(phi), np.sin(phi), np.cos(dl)
    k = np.sqrt(2 / (1 + s0 * sp + c0 * cp * cdl))
    return R * k * cp * np.sin(dl), R * k * (c0 * sp - s0 * cp * cdl)


def to_world(coords):
    a = np.asarray(coords, np.float64)
    x, y = laea(a[:, 0], a[:, 1])
    return np.stack([x - CX, -(y - CY)], -1)  # world x, world z


# ------------------------------------------------------------------ elevation for crest snapping
meta = json.load(open('.cache/relief/meta.json'))
HW, HH = meta['W'], meta['H']
HEIGHTS = np.fromfile('.cache/relief/heights.i16', '<i2').reshape(HH, HW).astype(np.float32)


def elev_at(pts):
    """Bilinear elevation (m) at world points (N,2)."""
    u = (pts[:, 0] + MAP_W / 2) / MAP_W * HW - 0.5
    v = (pts[:, 1] + MAP_H / 2) / MAP_H * HH - 0.5
    u = np.clip(u, 0, HW - 1.001); v = np.clip(v, 0, HH - 1.001)
    x0 = u.astype(int); y0 = v.astype(int); tx = u - x0; ty = v - y0
    h = HEIGHTS
    a = h[y0, x0] * (1 - tx) + h[y0, x0 + 1] * tx
    b = h[y0 + 1, x0] * (1 - tx) + h[y0 + 1, x0 + 1] * tx
    return a * (1 - ty) + b * ty


# ------------------------------------------------------------------ land and rivers (world units)
def load_polys(fname, keep=lambda p: True):
    gj = json.load(open(f'.cache/{fname}.geojson'))
    out = []
    for f in gj['features']:
        if not keep(f.get('properties') or {}) or not f['geometry']:
            continue
        g = f['geometry']
        polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
        for poly in polys:
            outer = np.asarray(poly[0])
            if outer[:, 0].max() < -65 or outer[:, 0].min() > 100 or outer[:, 1].max() < 5 or outer[:, 1].min() > 82:
                continue
            rings = [to_world(r) for r in poly if len(r) >= 4]
            if rings:
                p = Polygon(rings[0], rings[1:])
                if not p.is_valid:
                    p = shapely.make_valid(p)
                out.append(p)
    return out


print('land…', flush=True)
frame = Polygon([(-MAP_W / 2 - 1, -MAP_H / 2 - 1), (MAP_W / 2 + 1, -MAP_H / 2 - 1), (MAP_W / 2 + 1, MAP_H / 2 + 1), (-MAP_W / 2 - 1, MAP_H / 2 + 1)])
land = unary_union([p.intersection(frame) for p in load_polys('ne_10m_land') + load_polys('ne_10m_minor_islands')])
lakes = unary_union(load_polys('ne_10m_lakes', lambda p: p.get('featurecla') != 'Reservoir') + load_polys('ne_10m_lakes_europe', lambda p: p.get('featurecla') != 'Reservoir') + load_polys('ne_10m_lakes_historic', lambda p: p.get('name') == 'Aral Sea'))
land = land.difference(lakes).simplify(0.4 * KM, preserve_topology=True)
land_inner = land.buffer(-12 * KM)  # edges against unclaimed land stop well short of the coast (source polygons are coarser than the coastline)
land_prep = shapely.prepared.prep(land)
land_coarse = land.simplify(2 * KM, preserve_topology=True)
print('land ready', flush=True)

rivers = []
for fname in ('ne_10m_rivers_lake_centerlines', 'ne_10m_rivers_europe'):
    gj = json.load(open(f'.cache/{fname}.geojson'))
    for f in gj['features']:
        p = f['properties'] or {}
        if (p.get('scalerank') or 10) > 8 or not f['geometry']:
            continue
        g = f['geometry']
        lines = g['coordinates'] if g['type'] == 'MultiLineString' else [g['coordinates']]
        for ln in lines:
            a = np.asarray(ln)
            if len(a) < 2 or a[:, 0].max() < -65 or a[:, 0].min() > 100 or a[:, 1].max() < 5 or a[:, 1].min() > 82:
                continue
            rivers.append(LineString(to_world(a)))
river_tree = STRtree(rivers)
print(f'rivers {len(rivers)}', flush=True)


# ------------------------------------------------------------------ arc processing
def densify(a, step):
    out = [a[0]]
    for p, q in zip(a[:-1], a[1:]):
        d = np.hypot(*(q - p))
        n = max(1, int(math.ceil(d / step)))
        for k in range(1, n + 1):
            out.append(p + (q - p) * (k / n))
    return np.asarray(out)


def tangents(a):
    t = np.zeros_like(a)
    t[1:-1] = a[2:] - a[:-2]
    t[0] = a[1] - a[0]
    t[-1] = a[-1] - a[-2]
    n = np.linalg.norm(t, axis=1, keepdims=True)
    return t / np.maximum(n, 1e-12)


def runs(mask, min_len):
    out, i, n = [], 0, len(mask)
    while i < n:
        if mask[i]:
            j = i
            while j < n and mask[j]:
                j += 1
            if j - i >= min_len:
                out.append((i, j))
            i = j
        else:
            i += 1
    return out


def snap_arc(a):
    """Snap an interior border arc to rivers and mountain crests. a: (N,2) world coords."""
    STEP = 3 * KM
    a = densify(a, STEP)
    n = len(a)
    if n < 8:
        return a
    t = tangents(a)
    nrm = np.stack([-t[:, 1], t[:, 0]], -1)
    target = a.copy()
    moved = np.zeros(n, bool)
    # Rivers: nearest river point, close and parallel, for a sustained run on the same river.
    rid = np.full(n, -1)
    q = np.zeros_like(a)
    pts = shapely.points(a)
    idx, dist = river_tree.query_nearest(pts, return_distance=True, all_matches=False)
    near_geom = np.full(n, -1)
    near_geom[idx[0]] = idx[1]
    dd = np.full(n, 1e9)
    dd[idx[0]] = dist
    for i in range(n):
        g = near_geom[i]
        if g < 0 or dd[i] > 14 * KM:
            continue
        rv = rivers[g]
        s = rv.project(pts[i])
        p1 = np.asarray(rv.interpolate(s).coords[0])
        p2 = np.asarray(rv.interpolate(min(rv.length, s + STEP)).coords[0])
        p0 = np.asarray(rv.interpolate(max(0, s - STEP)).coords[0])
        rt = p2 - p0
        L = np.hypot(*rt)
        if L < 1e-9:
            continue
        cosang = abs(np.dot(rt / L, t[i]))
        if cosang > math.cos(math.radians(32)):
            rid[i] = g
            q[i] = p1
    for (i0, i1) in runs(rid >= 0, 9):
        # Split the run where the river changes.
        k = i0
        while k < i1:
            j = k
            while j < i1 and rid[j] == rid[k]:
                j += 1
            if j - k >= 9:
                target[k:j] = q[k:j]
                moved[k:j] = True
            k = j
    # Crests: in rugged ground, move to the highest point of the cross-profile.
    offs = np.linspace(-12 * KM, 12 * KM, 25)
    prof_pts = a[:, None, :] + nrm[:, None, :] * offs[None, :, None]
    prof = elev_at(prof_pts.reshape(-1, 2)).reshape(n, len(offs))
    relief = prof.max(1) - prof.min(1)
    k = np.argmax(prof, axis=1)
    crest_ok = (relief > 600) & (k > 1) & (k < len(offs) - 2) & ~moved & (prof.max(1) > 400)
    off = np.where(crest_ok, offs[k], 0.0)
    # Smooth offsets along the arc so the line does not zigzag between peaks.
    if crest_ok.any():
        ker = np.exp(-0.5 * (np.arange(-9, 10) / 3.5) ** 2); ker /= ker.sum()
        w = np.convolve(crest_ok.astype(float), ker, 'same')
        o = np.convolve(off, ker, 'same') / np.maximum(w, 1e-6)
        for (i0, i1) in runs(crest_ok, 7):
            target[i0:i1] = a[i0:i1] + nrm[i0:i1] * o[i0:i1, None]
            moved[i0:i1] = True
    # Taper: blend over 4 vertices at each moved run's edges; never move arc ends.
    wgt = moved.astype(float)
    ker = np.ones(7) / 7
    wgt = np.minimum(wgt, np.convolve(wgt, ker, 'same'))
    ramp = np.minimum(1, np.minimum(np.arange(n), np.arange(n)[::-1]) / 5)
    wgt *= ramp
    return a + (target - a) * wgt[:, None]


def wobble(a, seed, amp=1.1 * KM):
    """Cosmetic hand-drawn character for long straight stretches of approximate borders: a smooth
    deterministic meander of about ±1 km (well inside the source's uncertainty), tapered at the ends."""
    if len(a) < 6:
        return a
    seg = np.hypot(*np.diff(a, axis=0).T)
    sl = np.concatenate([[0], np.cumsum(seg)])
    rng = np.random.default_rng(seed)
    ph = rng.uniform(0, 2 * np.pi, 3)
    off = (0.6 * np.sin(2 * np.pi * sl / (23 * KM) + ph[0]) + 0.3 * np.sin(2 * np.pi * sl / (9 * KM) + ph[1]) + 0.1 * np.sin(2 * np.pi * sl / (4 * KM) + ph[2])) * amp
    taper = np.minimum(1, np.minimum(sl, sl[-1] - sl) / (8 * KM))
    t = tangents(a)
    nrm = np.stack([-t[:, 1], t[:, 0]], -1)
    return a + nrm * (off * taper)[:, None]


def meander_long(a):
    """Approximate borders in the source are often drawn as ruler-straight lines tens or hundreds of
    km long (the true line is unknown). Such runs get a smooth, deterministic meander at terrain
    scale (amplitude 2.5% of the run, at most ~9 km; wavelengths 70/28/11 km), tapered to zero at the
    run's ends so junctions never move. Purely cosmetic and inside the source's own uncertainty;
    rivers and crests found afterwards (snap_arc) take precedence."""
    if len(a) < 2:
        return a
    out = [a[0]]
    for p, q in zip(a[:-1], a[1:]):
        L = float(np.hypot(*(q - p)))
        if L < 35 * KM:
            out.append(q)
            continue
        n = int(math.ceil(L / (1.5 * KM)))
        t = np.linspace(0, 1, n + 1)[1:]
        key = tuple(sorted([(round(p[0], 3), round(p[1], 3)), (round(q[0], 3), round(q[1], 3))]))
        rng = np.random.default_rng(abs(hash(key)) % (2 ** 32))
        ph = rng.uniform(0, 2 * np.pi, 3)
        rev = key[0] != (round(p[0], 3), round(p[1], 3))
        tc = 1 - t if rev else t  # parameter along the canonical direction
        sl = tc * L
        amp = min(9 * KM, 0.025 * L)
        off = (0.6 * np.sin(2 * np.pi * sl / (70 * KM) + ph[0]) + 0.28 * np.sin(2 * np.pi * sl / (28 * KM) + ph[1]) + 0.12 * np.sin(2 * np.pi * sl / (11 * KM) + ph[2])) * amp
        off *= np.sin(np.pi * tc) ** 0.6  # taper to the run's ends
        if rev:
            off = -off  # the normal flips with the direction
        d = (q - p) / L
        nrm = np.array([-d[1], d[0]])
        pts = p[None, :] + (q - p)[None, :] * t[:, None] + nrm[None, :] * off[:, None]
        pts[-1] = q
        out.extend(pts)
    return np.asarray(out)


def chaikin(a, iters=2):
    for _ in range(iters):
        if len(a) < 3:
            return a
        p, q = a[:-1], a[1:]
        Q = 0.75 * p + 0.25 * q
        Rr = 0.25 * p + 0.75 * q
        mid = np.empty((2 * len(p), 2))
        mid[0::2] = Q
        mid[1::2] = Rr
        a = np.vstack([a[:1], mid[1:-1], a[-1:]])
    return a


def simplify(a, tol=0.3 * KM):
    if len(a) < 3:
        return a
    return np.asarray(LineString(a).simplify(tol, preserve_topology=False).coords)


# ------------------------------------------------------------------ per snapshot
def enc(a):
    q = np.round(np.asarray(a) * 1e3).astype(np.int64)
    d = np.vstack([q[:1], np.diff(q, axis=0)])
    keep = np.ones(len(d), bool)
    keep[1:] = np.any(d[1:] != 0, axis=1)
    q2 = q[keep]
    d2 = np.vstack([q2[:1], np.diff(q2, axis=0)])
    return d2.reshape(-1).tolist()


def geom_rings(g):
    out = []
    polys = [g] if isinstance(g, Polygon) else list(getattr(g, 'geoms', []))
    for p in polys:
        if not isinstance(p, Polygon) or p.is_empty or p.area < (2 * KM) ** 2:
            continue
        rings = [enc(np.asarray(p.exterior.coords))]
        rings += [enc(np.asarray(r.coords)) for r in p.interiors if Polygon(r).area > (2 * KM) ** 2]
        out.append(rings)
    return out


def line_parts(g):
    if g.is_empty:
        return []
    if isinstance(g, LineString):
        return [g]
    return [x for x in getattr(g, 'geoms', []) if isinstance(x, LineString)]


# ------------------------------------------------------------------ Cliopatria
REGION = shapely.box(-30, 15, 75, 80)
print('cliopatria…', flush=True)
CLIO = []
for f in json.load(open('.cache/clio/cliopatria.geojson'))['features']:
    p = f['properties']
    if p['Type'] != 'POLITY' or p['Name'].startswith('(') or p['ToYear'] < 100 or p['FromYear'] > 1945 or not f['geometry']:
        continue
    g = shape(f['geometry'])
    if not g.intersects(REGION):
        continue
    member = (p.get('MemberOf') or '').split(';')[0].strip().strip('()').strip()
    CLIO.append((p['Name'], p['FromYear'], p['ToYear'], member, g))
print(f'cliopatria rows {len(CLIO)}', flush=True)
import re as _re
RELS = []  # (vassal, overlord, from, to, nominal)
for f in json.load(open('.cache/clio/cliopatria.geojson'))['features']:
    p = f['properties']
    if p['Type'] != 'RELATION' or p['ToYear'] < 100 or p['FromYear'] > 1945:
        continue
    m = _re.match(r'^\((.+?) (nominally subject to|subject to) (.+)\)$', p['Name'])
    if m:
        RELS.append((m.group(1), m.group(3), p['FromYear'], p['ToYear'], m.group(2).startswith('nominally')))
print(f'vassal relations {len(RELS)}', flush=True)


def overlord(name, year):
    best = None
    for v, o, a, b, nom in RELS:
        if v == name and a <= year <= b and (best is None or (best[1] and not nom)):
            best = (o, nom)
    return best


def snapshot_years():
    """Every year in which Cliopatria records a change inside the atlas region (a polity starts,
    ends or changes shape), so the map shows each recorded change in the year it happens."""
    ys = {100, 1945}
    for r in CLIO:
        for y in (r[1], r[2] + 1):
            if 100 <= y <= 1945:
                ys.add(y)
    return sorted(ys)


def world_geom(g):
    """lon/lat shapely geometry -> world-unit geometry (valid)."""
    polys = [g] if isinstance(g, Polygon) else [x for x in getattr(g, 'geoms', []) if isinstance(x, Polygon)]
    out = []
    for pg in polys:
        pg = pg.intersection(REGION)
        for q in ([pg] if isinstance(pg, Polygon) else [x for x in getattr(pg, 'geoms', []) if isinstance(x, Polygon)]):
            if q.is_empty or len(q.exterior.coords) < 4:
                continue
            ext = to_world(densify(np.asarray(q.exterior.coords), 0.25))
            holes = [to_world(densify(np.asarray(r.coords), 0.25)) for r in q.interiors if len(r.coords) >= 4]
            w = Polygon(ext, holes)
            if not w.is_valid:
                w = shapely.make_valid(w)
            out.append(w)
    return unary_union(out) if out else None


def topo_areas(tj, obj):
    arcs = tj['arcs']
    def ring(r):
        pts = []
        for ai in r:
            a = arcs[ai] if ai >= 0 else arcs[~ai][::-1]
            pts.extend(a if not pts else a[1:])
        return pts
    out = {}
    for g in obj['geometries']:
        n = ((g.get('properties') or {}).get('NAME') or '').strip()
        if g['type'] not in ('Polygon', 'MultiPolygon'):
            continue
        polys = [g['arcs']] if g['type'] == 'Polygon' else g['arcs']
        a = 0.0
        for poly in polys:
            rs = [ring(r) for r in poly]
            if len(rs[0]) < 4:
                continue
            a += abs(Polygon(rs[0]).area) - sum(abs(Polygon(h).area) for h in rs[1:] if len(h) >= 4)
        out[n] = out.get(n, 0) + a / 1e6
    return out


def process_year(year):
    active = [r for r in CLIO if r[1] <= year <= r[2]]
    # One geometry per name; overlaps go to the smaller polity.
    by = {}
    for name, _, _, member, g in active:
        w = world_geom(g)
        if w is None or w.is_empty:
            continue
        if not member:
            ov = overlord(name, year)
            if ov:
                member = ov[0] + ('|nominal' if ov[1] else '')
        e = by.setdefault(name, {'member': member, 'g': []})
        e['g'].append(w)
    items = [(n, e['member'], unary_union(e['g'])) for n, e in by.items()]
    items.sort(key=lambda t: t[2].area)
    placed = None
    feats = []
    for name, member, g in items:
        if placed is not None:
            g = g.difference(placed)
        g = g.buffer(0)
        if g.is_empty or g.area < (5 * KM) ** 2:
            continue
        placed = g if placed is None else unary_union([placed, g])
        S = 1000.0  # scale up so mapshaper does not take world units for degrees
        gm = shapely.affinity.scale(g, S, S, origin=(0, 0))
        feats.append({'type': 'Feature', 'properties': {'NAME': name, 'SUBJECTO': member or name, 'BORDERPRECISION': 1 if year < 1815 else 2}, 'geometry': mapping(gm)})
    src = f'{TMP}/src_{year}.json'
    json.dump({'type': 'FeatureCollection', 'features': feats}, open(src, 'w'))
    topo = f'{TMP}/topo_{year}.json'
    want = {f['properties']['NAME']: shape(f['geometry']).area / 1e6 for f in feats}
    # Snapping closes slivers between neighbours, but a coarse interval can collapse a large
    # polygon (1942: occupied Europe lost 70% at 20 km). Verify every area; retry finer if needed.
    for snap in ('200', '60', '15', None):
        args = ['node_modules/.bin/mapshaper', src, '-clean'] + ([f'snap-interval={snap}'] if snap else []) + ['-o', topo, 'format=topojson', 'no-quantization', 'force']
        subprocess.run(args, check=True, capture_output=True)
        tj = json.load(open(topo))
        obj = next(iter(tj['objects'].values()))
        got = topo_areas(tj, obj)
        bad = [n for n, a in want.items() if a > 0.3 and got.get(n, 0) < 0.93 * a]
        if not bad:
            break
        print(f'{year}: snap {snap} lost area in {bad[:4]}', flush=True)
    arcs_raw = [np.asarray(a, np.float64) / 1000.0 for a in tj['arcs']]
    geoms = obj['geometries']
    use = [set() for _ in arcs_raw]
    props = []
    for g in geoms:
        p = g.get('properties') or {}
        name = (p.get('NAME') or '').strip()
        props.append(p)
        if not name:
            continue
        def walk(rings):
            for ring in rings:
                for ai in ring:
                    use[ai if ai >= 0 else ~ai].add(name)
        if g['type'] == 'Polygon':
            walk(g['arcs'])
        elif g['type'] == 'MultiPolygon':
            for poly in g['arcs']:
                walk(poly)
    prec_of = {}
    for p in props:
        nm = (p.get('NAME') or '').strip()
        if nm:
            prec_of[nm] = p.get('BORDERPRECISION') or 1
    arcs = []
    for i, a in enumerate(arcs_raw):
        if len(a) < 2:
            arcs.append(a)
            continue
        if len(use[i]) >= 2:
            pre = min(prec_of.get(nm, 1) for nm in use[i]) == 1
            b = snap_arc(meander_long(a) if pre else a)
            if pre:
                b = wobble(densify(b, 1.5 * KM), seed=int(abs(round(a[0][0] * 997 + a[-1][1] * 991 + a[-1][0] * 983 + a[0][1] * 977, 3) * 1000)) % (2 ** 31))
        else:
            b = densify(a, 6 * KM)
        b = chaikin(b, 3)
        arcs.append(simplify(b))

    def ring_coords(ring):
        pts = []
        for ai in ring:
            a = arcs[ai] if ai >= 0 else arcs[~ai][::-1]
            pts.extend(a if not pts else a[1:])
        return np.asarray(pts)

    sub_of = {}
    for p in props:
        nm = (p.get('NAME') or '').strip()
        if nm:
            sub_of[nm] = ((p.get('SUBJECTO') or '').split('|')[0].strip()) or nm
    used = set()
    polities = []
    for g, p in zip(geoms, props):
        name = (p.get('NAME') or '').strip()
        if not name or g['type'] not in ('Polygon', 'MultiPolygon'):
            continue
        polys = [g['arcs']] if g['type'] == 'Polygon' else g['arcs']
        shp = []
        refs = []
        for poly in polys:
            rr = [r for r in poly if len(ring_coords(r)) >= 4]
            if not rr:
                continue
            rings = [ring_coords(r) for r in rr]
            P = Polygon(rings[0], rings[1:])
            if not P.is_valid:
                P = shapely.make_valid(P)
            shp.append(P)
            refs.append(rr)
        if not shp:
            continue
        G = unary_union(shp)
        on_land = G.intersection(land_coarse)
        if on_land.is_empty or on_land.area < (6 * KM) ** 2:
            continue
        rep = on_land.representative_point()
        # Label at the centre of the largest land piece, not on a stray island.
        if hasattr(on_land, 'geoms'):
            big = max((x for x in on_land.geoms if isinstance(x, Polygon)), key=lambda x: x.area, default=None)
            if big is not None:
                rep = big.representative_point()
        raw = (p.get('SUBJECTO') or '').strip() or name
        sub = raw.split('|')[0].strip() or name
        for rr in refs:
            for r in rr:
                for ai in r:
                    used.add(ai if ai >= 0 else ~ai)
        e = {'n': name, 's': sub, 'b': prec_of.get(name, 1), 'area': round(on_land.area, 4), 'lp': [round(rep.x, 3), round(rep.y, 3)], 'r': refs}
        if raw.endswith('|nominal'):
            e['nom'] = 1
        polities.append(e)
    lines = []
    for i, a in enumerate(arcs):
        if not use[i] or len(a) < 2:
            continue
        names = sorted(use[i])
        if len(names) >= 2:
            # Borders between members of one realm (e.g. duchies of the Holy Roman Empire) are kind 3.
            kind = 3 if len({sub_of.get(nm, nm) for nm in names}) == 1 else 1
        else:
            kind = 2
        clip = land_inner if kind == 2 else land
        for part in line_parts(LineString(a).intersection(clip)):
            if part.length < (15 if kind == 2 else 3) * KM:
                continue
            lines.append({'k': kind, 'b': min(prec_of.get(nm, 1) for nm in names), 'c': enc(np.asarray(part.coords))})
    return {'year': year, 'arcs': {i: enc(arcs[i]) for i in used}, 'polities': polities, 'lines': lines}


def emit(name, value):
    gz = gzip.compress(json.dumps(value, separators=(',', ':')).encode(), 9)
    b64 = base64.b64encode(gz).decode()
    with open(f'{OUT}/{name}.js', 'w') as fh:
        fh.write(f'(window.__TWA=window.__TWA||{{}})[{json.dumps(name)}]={json.dumps(b64)};\n')
    return len(b64)


def _work(y):
    return process_year(y)


def main():
    YEARS = snapshot_years()
    years = [int(y) for y in sys.argv[1:]] or YEARS
    print(f'{len(years)} change years', flush=True)
    pieces = {}      # encoded coords (bytes) -> global id
    piece_list = []  # in order of first use
    def pid(c):
        k = np.asarray(c, np.int32).tobytes()
        g = pieces.get(k)
        if g is None:
            g = pieces[k] = len(piece_list)
            piece_list.append(c)
        return g
    snaps = []
    from multiprocessing import Pool
    with Pool(4) as pool:
        for snap in pool.imap(_work, years):
            amap = {i: pid(c) for i, c in snap['arcs'].items()}
            pol = []
            for e in snap['polities']:
                e = dict(e)
                e['r'] = [[[amap[ai] if ai >= 0 else ~amap[~ai] for ai in ring] for ring in poly] for poly in e['r']]
                pol.append(e)
            lines = [[l['k'], l['b'], pid(l['c'])] for l in snap['lines']]
            snaps.append({'y': snap['year'], 'p': pol, 'l': lines})
            print(f"{snap['year']}: {len(pol)} polities, {len(lines)} lines, {len(piece_list)} pieces so far", flush=True)
    if len(years) != len(YEARS):
        return
    for f in os.listdir(OUT):
        if f.startswith('borders-'):
            os.remove(os.path.join(OUT, f))
    total = 0
    piece_files = []
    cur, size, start = [], 0, 0
    for g, c in enumerate(piece_list):
        cur.append(c); size += len(c) * 4
        if size > 600_000 or g == len(piece_list) - 1:
            name = f'borders-p{len(piece_files)}'
            total += emit(name, cur)
            piece_files.append([start, g + 1, name])
            cur, size, start = [], 0, g + 1
    snap_files = []
    for k in range(0, len(snaps), 16):
        grp = snaps[k:k + 16]
        name = f'borders-s{len(snap_files)}'
        total += emit(name, grp)
        snap_files.append([grp[0]['y'], grp[-1]['y'], name])
    total += emit('borders-index', {'years': YEARS, 'snapFiles': snap_files, 'pieceFiles': piece_files, 'format': 2,
                                    'source': 'Cliopatria (Seshat Global History Databank), CC BY 4.0', 'scale': 1000})
    print(f'{len(piece_list)} pieces in {len(piece_files)} files, {len(snap_files)} snapshot files, total {total / 1048576:.1f} MB')


if __name__ == '__main__':
    main()
