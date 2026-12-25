#!/usr/bin/env python3
"""The Holy Roman Empire's member states and its outer border, from OpenHistoricalMap.

Source: OpenHistoricalMap contributors (openhistoricalmap.org), data released under CC0.
Every relation tagged empire=hre is used: duchies, counties, principalities, electorates,
prince-bishoprics, imperial abbeys and free cities, each with its own start and end date, plus the
dated outlines of the Empire itself (border_type=empire). Imperial circles (administrative groupings
over the states) are not drawn, but where an Empire outline is recorded only as its circles, their
union gives the outline. No outline is recorded for 1201-1512; the app then uses Cliopatria's.

Changes made for this atlas: polygons are assembled from the relations' ways, simplified to about
0.6 km, projected into the app's world units (the same Lambert azimuthal projection as the borders),
and dates are reduced to years.

Download (cached in .cache/ohm/hre_geom.json):
  relation["empire"="hre"]; out geom;   on https://overpass-api.openhistoricalmap.org

Output: public/data/hre.js (gzip+base64 JSON registered as window.__TWA["hre"]).
"""
import base64, gzip, json, math, os, re, subprocess, sys
import numpy as np
from shapely.geometry import LineString, Polygon, MultiPolygon
from shapely.ops import unary_union, polygonize, linemerge
from shapely.validation import make_valid

ORIGIN_LON, ORIGIN_LAT = 19.0, 46.0
R = 180 / math.pi
BOUNDS = dict(minX=-37.959105784353206, maxX=37.959105784353206, minY=-24.941960324428845, maxY=28.253557744271493)
CX = (BOUNDS['minX'] + BOUNDS['maxX']) / 2
CY = (BOUNDS['minY'] + BOUNDS['maxY']) / 2
s0, c0 = math.sin(math.radians(ORIGIN_LAT)), math.cos(math.radians(ORIGIN_LAT))
KM = 1 / 111.195
SRC = '.cache/ohm/hre_geom.json'
OUT = 'public/data/hre.js'


def laea(lon, lat):
    lon = np.asarray(lon, np.float64); lat = np.asarray(lat, np.float64)
    phi = np.radians(lat); dl = np.radians(lon - ORIGIN_LON)
    cp, sp, cdl = np.cos(phi), np.sin(phi), np.cos(dl)
    k = np.sqrt(2 / (1 + s0 * sp + c0 * cp * cdl))
    return R * k * cp * np.sin(dl), R * k * (c0 * sp - s0 * cp * cdl)


def to_world(pts):
    a = np.asarray(pts, np.float64)
    x, y = laea(a[:, 0], a[:, 1])
    return np.stack([x - CX, -(y - CY)], -1)


def year(s, default):
    if not s:
        return default
    m = re.search(r'-?\d{1,4}', str(s))
    return int(m.group(0)) if m else default


def assemble(rel):
    outer, inner = [], []
    for m in rel.get('members', []):
        if m.get('type') != 'way' or not m.get('geometry'):
            continue
        pts = [(g['lon'], g['lat']) for g in m['geometry'] if g]
        if len(pts) < 2:
            continue
        (inner if m.get('role') == 'inner' else outer).append(LineString(to_world(pts)))
    if not outer:
        return None
    polys = list(polygonize(unary_union(outer)))
    if not polys:
        return None
    g = unary_union(polys)
    if inner:
        holes = list(polygonize(unary_union(inner)))
        if holes:
            g = g.difference(unary_union(holes))
    g = make_valid(g).simplify(0.6 * KM, preserve_topology=True)
    g = make_valid(g)
    if isinstance(g, Polygon):
        g = MultiPolygon([g])
    elif not isinstance(g, MultiPolygon):
        parts = [p for p in getattr(g, 'geoms', []) if isinstance(p, Polygon)]
        if not parts:
            return None
        g = MultiPolygon(parts)
    return g


def enc(coords):
    a = np.round(np.asarray(coords) * 1000).astype(np.int64)
    d = np.diff(a, axis=0, prepend=[[0, 0]])
    return d.flatten().tolist()


def polys_out(g, min_area):
    out = []
    for p in sorted(g.geoms, key=lambda p: -p.area):
        if p.area < min_area and out:
            continue
        out.append([enc(p.exterior.coords)] + [enc(r.coords) for r in p.interiors if Polygon(r).area > min_area])
    return out


def main():
    if not os.path.exists(SRC):
        os.makedirs(os.path.dirname(SRC), exist_ok=True)
        q = 'data=[out:json][timeout:580][maxsize:1073741824];relation["empire"="hre"];out geom;'
        subprocess.run(['curl', '-s', '-m', '600', '-A', 'TheatreOfWar-build/1.0', 'https://overpass-api.openhistoricalmap.org/api/interpreter',
                        '--data-urlencode', q, '-o', SRC], check=True)
    rels = json.load(open(SRC))['elements']
    by_id = {r['id']: r for r in rels}
    states, empire, skipped = [], [], 0
    for rel in rels:
        t = rel.get('tags', {})
        kind = t.get('border_type', '')
        name = t.get('name:en') or t.get('name') or ''
        a, b = year(t.get('start_date'), 962), year(t.get('end_date'), 1806)
        if b < 962 or a > 1806 or kind == 'imperial_circle' or not name:
            continue
        if kind != 'empire' and (t.get('admin_level') in (None, '2', '7', '8') or re.match(r'^(Amt|Kreis|Oberamt|Landkreis)\b', name)):
            continue
        g = assemble(rel)
        if g is None and kind == 'empire':
            # Some outlines are given as sub-areas (the imperial circles): their union is the Empire.
            subs = [assemble(by_id[m['ref']]) for m in rel.get('members', []) if m.get('type') == 'relation' and m.get('role') == 'subarea' and m['ref'] in by_id]
            subs = [x for x in subs if x is not None]
            if subs:
                u = make_valid(unary_union(subs).buffer(0.3 * KM).buffer(-0.3 * KM)).simplify(0.6 * KM)
                g = MultiPolygon([u]) if isinstance(u, Polygon) else MultiPolygon([q for q in getattr(u, 'geoms', []) if isinstance(q, Polygon)])
        if g is None or g.is_empty:
            skipped += 1
            continue
        if kind == 'empire':
            empire.append({'a': max(a, 962), 'b': min(b, 1806), 'r': polys_out(g, (5 * KM) ** 2)})
            continue
        c = g.representative_point() if g.area < (8 * KM) ** 2 else max(g.geoms, key=lambda p: p.area).representative_point()
        states.append({'n': name, 'k': kind or 'territory', 'l': int(t.get('admin_level') or 4), 'a': max(a, 962), 'b': min(b, 1806),
                       'area': round(g.area / (KM * KM)), 'lp': [round(c.x, 3), round(c.y, 3)], 'r': polys_out(g, (1.5 * KM) ** 2)})
    states.sort(key=lambda s: -s['area'])
    data = {'source': 'OpenHistoricalMap contributors (CC0)', 'scale': 1000, 'states': states, 'empire': empire}
    raw = json.dumps(data, separators=(',', ':')).encode()
    b64 = base64.b64encode(gzip.compress(raw, 9)).decode()
    with open(OUT, 'w') as f:
        f.write('(window.__TWA=window.__TWA||{})["hre"]="%s";' % b64)
    print(f'states {len(states)}  empire outlines {len(empire)}  skipped {skipped}  -> {OUT} {os.path.getsize(OUT) / 1e6:.2f} MB')


if __name__ == '__main__':
    main()
