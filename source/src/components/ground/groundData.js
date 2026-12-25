// Ground View data: loads a battle's packed local landscape (scripts/build-ground.py) and exposes a
// height function in metres. World frame: x = metres east of the recorded battle location, z = metres
// south (three.js "north" is −z), y = metres above sea level × VX.
import { medievalShore, lostInlet, ZWIN } from './seaWalls.js';
import { loadAsset, releaseAsset } from '../../utils/assets.js';

/** Vertical exaggeration of the ground scene. Gentle, so low ridges such as Mont-Saint-Jean read. */
export const VX = 1.5;

async function gunzipB64(b64) {
  const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const stream = new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'));
  const buf = await new Response(stream).arrayBuffer();
  return new Int16Array(buf);
}

async function image(url) {
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  await img.decode();
  return img;
}

// ---- Deterministic value noise (shared by geometry, camera and scatter, so all agree) ----
function hash2(ix, iz) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}
/** Sub-DEM micro-relief in metres (decorative: the elevation model resolves ~94 m). */
export function microRelief(x, z) {
  return (vnoise(x / 170, z / 170) - 0.5) * 3.2 + (vnoise(x / 41 + 17.3, z / 41 - 9.1) - 0.5) * 1.1 + (vnoise(x / 11 - 3.7, z / 11 + 5.2) - 0.5) * 0.25;
}

function catmull(p0, p1, p2, p3, t) {
  return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
}

/** Bicubic sampler over an n × n grid spanning ±half metres (row 0 = north). */
function sampler(grid, n, half) {
  const at = (r, c) => grid[Math.min(n - 1, Math.max(0, r)) * n + Math.min(n - 1, Math.max(0, c))];
  return (x, z) => {
    const fc = ((x + half) / (2 * half)) * (n - 1);
    const fr = ((z + half) / (2 * half)) * (n - 1);
    const c = Math.floor(fc), r = Math.floor(fr);
    const tx = fc - c, tz = fr - r;
    const row = (rr) => catmull(at(rr, c - 1), at(rr, c), at(rr, c + 1), at(rr, c + 2), tx);
    return catmull(row(r - 1), row(r), row(r + 1), row(r + 2), tz);
  };
}

/**
 * Takes single false points out of an elevation grid (needles and pits left by the survey), leaving real hills and
 * islands: a point goes only if it stands far off the ring of points two steps away while its neighbours do not rise with it.
 */
export function despike(G, n, tol, islet, share) {
  const ring = new Array(16), hit = new Uint8Array(n * n);
  for (let pass = 0; pass < 4; pass++) {
    const S = G.slice(); let k = 0;
    for (let r = 2; r < n - 2; r++) for (let c = 2; c < n - 2; c++) {
      const o = r * n + c, v = S[o], by = hit[o], t = by ? tol * 0.4 : tol;
      if (Math.abs(v * 4 - S[o - 2] - S[o + 2] - S[o - 2 * n] - S[o + 2 * n]) < t * 2) continue;
      let q = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (Math.abs(i) === 2 || Math.abs(j) === 2) ring[q++] = S[o + j * n + i];
      ring.sort((a, b) => a - b);
      const med = (ring[7] + ring[8]) / 2, d = Math.abs(v - med);
      if (d < t + (by ? 1.5 : 3) * (ring[13] - ring[2]) || (!by && med < 3 && v > med && d < islet)) continue;
      if (!by && [-1, 1, -n, n, -n - 1, -n + 1, n - 1, n + 1].map((i) => Math.abs(S[o + i] - med)).sort((a, b) => a - b)[5] > d * share) continue;
      G[o] = Math.round(med); k++;
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) hit[o + j * n + i] = 1;
    }
    if (!k) break;
  }
  return hit;
}

export async function loadGround(id) {
  const name = `ground-${id}`;
  const raw = await loadAsset(name);
  const [inner, outer, hi, ho] = await Promise.all([image(raw.inner), image(raw.outer), gunzipB64(raw.hi), gunzipB64(raw.ho)]);
  const meta = raw.meta;
  releaseAsset(name);
  const hiHalf = meta.inner * 500, hoHalf = meta.outer * 500;
  despike(hi, meta.hiN, 25, 40, 0.35); despike(ho, meta.hoN, 60, 150, 0.12);
  const sIn = sampler(hi, meta.hiN, hiHalf);
  const sOut = sampler(ho, meta.hoN, hoHalf);
  const edge = hiHalf * 0.9;

  /** Terrain elevation in metres (unexaggerated). Inner grid, eased into the outer one at its rim. */
  let elevation = (x, z) => {
    const m = Math.max(Math.abs(x), Math.abs(z));
    if (m >= hiHalf) return sOut(x, z);
    const e = sIn(x, z);
    if (m <= edge) return e;
    const t = (m - edge) / (hiHalf - edge);
    const k = t * t * (3 - 2 * t);
    return e + (sOut(x, z) - e) * k;
  };
  const byz = /^constantinople/.test(id);
  const toXZ = ([lon, lat]) => [(lon - meta.lon) * 111320 * Math.cos((meta.lat * Math.PI) / 180), (meta.lat - lat) * 110574];
  if (byz) elevation = medievalShore(elevation, toXZ);
  if (id === 'sluys-1340') elevation = lostInlet(elevation, toXZ, ZWIN);
  /** Rendered surface height (world y) including micro-relief on land. */
  const height = (x, z) => {
    const e = elevation(x, z);
    if (e <= 0.5) return Math.max(e, -40) * VX;
    const m = Math.max(Math.abs(x), Math.abs(z));
    const k = m < edge ? 1 : Math.max(0, 1 - (m - edge) / (hiHalf - edge));
    const shore = Math.min(1, (e - 0.5) / 4);
    return (e + microRelief(x, z) * k * shore) * VX;
  };

  // Pixel access to the inner image, used to put woods and grass where the imagery shows them.
  const cv = document.createElement('canvas');
  cv.width = inner.width; cv.height = inner.height;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(inner, 0, 0);
  // The Golden Horn's bridges and piers are of the 20th and 21st centuries (the first bridge was built in 1836):
  // painted over with the water beside them.
  if (/^constantinople/.test(id)) {
    const at = ([lon, lat]) => [((lon - meta.lon) * 111320 * Math.cos((meta.lat * Math.PI) / 180) + hiHalf) / (2 * hiHalf) * cv.width, ((meta.lat - lat) * 110574 + hiHalf) / (2 * hiHalf) * cv.width];
    ctx.strokeStyle = 'rgb(24,43,58)'; ctx.lineCap = 'round'; ctx.lineWidth = 95 / ((2 * hiHalf) / cv.width);
    for (const [a, b] of [[[28.96314,41.02332],[28.96703,41.02493]],[[28.96555,41.02147],[28.96783,41.02378]],[[28.97225,41.01872],[28.97412,41.02131]],[[28.9679,41.01966],[28.97124,41.01897]]]) { ctx.beginPath(); ctx.moveTo(...at(a)); ctx.lineTo(...at(b)); ctx.stroke(); }
  }
  // The fill outside Constantinople's sea walls, and the fields that were the Zwin, back to water.
  const lost = byz ? [[28.920, 41.0445], [28.998, 40.986]] : id === 'sluys-1340' ? [[3.29, 51.42], [3.43, 51.305]] : null;
  if (lost) {
    const U = (2 * hiHalf) / cv.width, [[ax, ay], [ex, ey]] = lost.map((q, i) => toXZ(q).map((v) => Math.max(0, Math.min(cv.width, Math[i ? 'ceil' : 'floor']((v + hiHalf) / U))))), im = ctx.getImageData(ax, ay, ex - ax, ey - ay), D = im.data;
    for (let r = 0; r < im.height; r++) for (let c = 0; c < im.width; c++) if (elevation.seaward((ax + c + 0.5) * U - hiHalf, (ay + r + 0.5) * U - hiHalf) > 9) { const i = (r * im.width + c) * 4; D[i] = 24; D[i + 1] = 43; D[i + 2] = 58; }
    ctx.putImageData(im, ax, ay);
  }
  const px = ctx.getImageData(0, 0, cv.width, cv.height).data;
  const W = cv.width;
  const colorAt = (x, z) => {
    const c = Math.min(W - 1, Math.max(0, Math.floor(((x + hiHalf) / (2 * hiHalf)) * W)));
    const r = Math.min(W - 1, Math.max(0, Math.floor(((z + hiHalf) / (2 * hiHalf)) * W)));
    const i = (r * W + c) * 4;
    return [px[i], px[i + 1], px[i + 2]];
  };

  return { meta, inner: cv, outer, hiHalf, hoHalf, elevation, height, colorAt, pixelSize: (2 * hiHalf) / W };
}
