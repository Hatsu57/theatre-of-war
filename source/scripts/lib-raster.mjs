// Small helpers for build scripts: polygon scanline rasterisation and packing.
import { gzipSync } from 'node:zlib';

/** Even-odd scanline fill of projected rings into a Float32 coverage grid (with ss×ss supersampling). */
export function rasterizeRings(rings, W, H, toPx, ss = 2, value = 1, target) {
  const out = target || new Float32Array(W * H);
  const SW = W * ss, SH = H * ss;
  // Edge table per supersampled row.
  const edges = [];
  for (const ring of rings) {
    const pts = ring.map(([lon, lat]) => { const [px, py] = toPx(lon, lat); return [px * ss, py * ss]; });
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if (a[1] === b[1]) continue;
      const [p, q] = a[1] < b[1] ? [a, b] : [b, a];
      edges.push([p[0], p[1], q[0], q[1]]);
    }
  }
  const buckets = new Map();
  for (const e of edges) {
    const y0 = Math.max(0, Math.ceil(e[1] - 0.5)), y1 = Math.min(SH - 1, Math.floor(e[3] - 0.5));
    for (let y = y0; y <= y1; y++) { if (!buckets.has(y)) buckets.set(y, []); buckets.get(y).push(e); }
  }
  const w = value / (ss * ss);
  for (const [y, list] of buckets) {
    const yc = y + 0.5;
    const xs = [];
    for (const e of list) xs.push(e[0] + ((yc - e[1]) / (e[3] - e[1])) * (e[2] - e[0]));
    xs.sort((a, b) => a - b);
    const row = Math.floor(y / ss);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const x0 = Math.max(0, Math.ceil(xs[k] - 0.5)), x1 = Math.min(SW - 1, Math.floor(xs[k + 1] - 0.5));
      for (let x = x0; x <= x1; x++) out[row * W + Math.floor(x / ss)] += w;
    }
  }
  return out;
}

/** Every outer ring and hole of a GeoJSON geometry, as arrays of [lon, lat]. */
export function geometryRings(g) {
  if (!g) return [];
  if (g.type === 'Polygon') return g.coordinates;
  if (g.type === 'MultiPolygon') return g.coordinates.flat();
  return [];
}

/** gzip + base64 a JSON value into an ES module exporting a string. */
export function packedModule(value, comment) {
  const gz = gzipSync(Buffer.from(JSON.stringify(value)), { level: 9 });
  return `// ${comment}\n// Generated file: gzip-compressed JSON, base64-encoded. Decoded at runtime by utils/packed.js.\nexport default '${gz.toString('base64')}';\n`;
}
