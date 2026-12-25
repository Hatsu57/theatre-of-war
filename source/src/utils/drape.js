import { project, heightAt } from './geo.js';

/** Densify a [lon, lat] polyline and drape it over the terrain as world-space points. */
export function drapeLine(points, lift = 0.03, step = 0.25) {
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [lon0, lat0] = points[i], [lon1, lat1] = points[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(lon1 - lon0, lat1 - lat0) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const lon = lon0 + (lon1 - lon0) * t, lat = lat0 + (lat1 - lat0) * t;
      const [x, z] = project(lon, lat);
      out.push([x, heightAt(lon, lat) + lift, z]);
    }
  }
  const [lon, lat] = points[points.length - 1];
  const [x, z] = project(lon, lat);
  out.push([x, heightAt(lon, lat) + lift, z]);
  return out;
}

/** Raised arc between two [lon, lat] points (for campaign routes). */
export function arcLine(a, b, segments = 32, heightScale = 0.22) {
  const [x0, z0] = project(a[0], a[1]);
  const [x1, z1] = project(b[0], b[1]);
  const y0 = heightAt(a[0], a[1]) + 0.03, y1 = heightAt(b[0], b[1]) + 0.03;
  const d = Math.hypot(x1 - x0, z1 - z0);
  const h = Math.min(2.2, 0.08 + d * heightScale);
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    pts.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(Math.PI * t) * h, z0 + (z1 - z0) * t]);
  }
  return pts;
}

/** Resample a [lon, lat] polyline to n points evenly spaced by arc length. */
export function resample(points, n = 64) {
  const seg = [];
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const l = Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]);
    seg.push(l);
    total += l;
  }
  const out = [];
  for (let k = 0; k < n; k++) {
    let target = (k / (n - 1)) * total;
    let i = 0;
    while (i < seg.length - 1 && target > seg[i]) { target -= seg[i]; i++; }
    const t = seg[i] ? Math.min(1, target / seg[i]) : 0;
    out.push([points[i][0] + (points[i + 1][0] - points[i][0]) * t, points[i][1] + (points[i + 1][1] - points[i][1]) * t]);
  }
  return out;
}

/**
 * Pulls a fat line (three's LineMaterial, also behind drei's <Line>) slightly towards the camera in
 * depth, so a line draped on the relief is never swallowed by the terrain mesh where it is drawn at
 * a coarser level of detail. A constant offset in normalised depth grows with distance in world
 * units, just like the terrain's level-of-detail error: ~0.01 units close in, everything at the
 * whole-map view. Idempotent.
 */
export function depthBiasLine(material, bias = 0.0004) {
  if (!material || material.userData.depthBias === bias) return material;
  material.userData.depthBias = bias;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('gl_Position = clip;', `gl_Position = clip; gl_Position.z -= ${bias.toFixed(6)} * gl_Position.w;`);
  };
  material.customProgramCacheKey = () => `depthBias${bias}`;
  material.needsUpdate = true;
  return material;
}
