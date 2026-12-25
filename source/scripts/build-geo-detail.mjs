// Packs simplified Natural Earth 10m land, lakes and rivers (prepared with mapshaper, see README)
// into src/data/generated/geo.pack.js. Coordinates are integers in hundredths of a degree.
import { readFileSync, writeFileSync } from 'node:fs';
import { packedModule, geometryRings } from './lib-raster.mjs';

const read = (f) => { const j = JSON.parse(readFileSync(`.cache/${f}.geojson`, 'utf8')); return j.features || (j.geometries || []).map((geometry) => ({ geometry, properties: {} })); };
const q = (ring) => {
  const out = [];
  let px = null, py = null;
  for (const [lon, lat] of ring) {
    const x = Math.round(lon * 100), y = Math.round(lat * 100);
    if (x === px && y === py) continue;
    // Delta-encoded after the first point (decoded in utils/geoData.js); compresses far better.
    if (px === null) out.push(x, y); else out.push(x - px, y - py);
    px = x; py = y;
  }
  return out;
};
// Polygons as [outer, ...holes] of flat int arrays.
const polys = (features) => features.flatMap((f) => {
  const g = f.geometry;
  const ps = g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : [];
  return ps.map((p) => p.map(q).filter((r) => r.length >= 6)).filter((p) => p.length);
});
const lines = (features, widthOf) => features.flatMap((f) => {
  const g = f.geometry;
  const ls = g?.type === 'LineString' ? [g.coordinates] : g?.type === 'MultiLineString' ? g.coordinates : [];
  const w = widthOf(f.properties || {});
  return ls.map((l) => [w, q(l)]).filter((l) => l[1].length >= 4);
});

const land = polys(read('land_s'));
const lakes = polys(read('lakes_s'));
const rivers = [
  ...lines(read('rivers_s'), (p) => Math.max(1, 9 - (p.scalerank ?? 8))),
  ...lines(read('riverseu_s'), (p) => Math.max(1, 8 - (p.scalerank ?? 10) / 1.5)),
];
const value = { land, lakes, rivers };
const mod = packedModule(value, 'Natural Earth 10m land, lakes and rivers (public domain), simplified.');
writeFileSync('src/data/generated/geo.pack.js', mod);
console.log(`land ${land.length} polys, lakes ${lakes.length}, rivers ${rivers.length}; module ${(mod.length / 1024).toFixed(0)} KB`);
