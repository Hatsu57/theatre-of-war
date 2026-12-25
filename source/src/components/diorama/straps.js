// Belts, cross belts and braces as taut loops: the surface under a strap is sliced along the strap's
// plane and the strap laid round the outside of that slice (its convex hull), the way leather under
// tension lies. So it touches shoulder, chest and hip and never sinks into the cloth or armour.
import * as THREE from 'three';

const V = THREE.Vector3;
/** Points where the parts cross the plane through o with normal n; keep(geometry, i) chooses vertices. */
function slice(parts, o, n, keep, out, u, v) {
  const d = n.dot(o);
  for (const g of parts) {
    const p = g.attributes.position.array, ix = g.index.array, h = new Float32Array(p.length / 3), ok = new Uint8Array(p.length / 3);
    for (let i = 0; i < h.length; i++) { h[i] = p[i * 3] * n.x + p[i * 3 + 1] * n.y + p[i * 3 + 2] * n.z - d; ok[i] = keep(g, i) ? 1 : 0; }
    for (let t = 0; t < ix.length; t += 3) for (let e = 0; e < 3; e++) {
      const a = ix[t + e], b = ix[t + ((e + 1) % 3)];
      if (!ok[a] || !ok[b] || (h[a] > 0) === (h[b] > 0)) continue;
      const k = h[a] / (h[a] - h[b]), q = [0, 1, 2].map((c) => p[a * 3 + c] + (p[b * 3 + c] - p[a * 3 + c]) * k - [o.x, o.y, o.z][c]);
      out.push([q[0] * u.x + q[1] * u.y + q[2] * u.z, q[0] * v.x + q[1] * v.y + q[2] * v.z]);
    }
  }
}
function hull(P) {
  P.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const x = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = (L) => { const h = []; for (const p of L) { while (h.length > 1 && x(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  return [...half(P), ...half([...P].reverse())];
}
/**
 * spec: { o, u, v: a point and the two directions of the plane; half: half width; th: thickness;
 * n: pieces; at: where slices are taken, across the strap (for a belt -1 is its upper edge); low: the loop is left open where its v (or u, lowU) coordinate is below this }.
 * Returns { P, N, I } or null when there is nothing under the strap.
 */
export function strapLoop(parts, spec, keep) {
  const u = new V(...spec.u).normalize(), v = new V(...spec.v).normalize(), w = new V().crossVectors(u, v), pts = [], o = new V(...spec.o);
  for (const k of spec.at || [-1, -0.5, 0, 0.5, 1]) slice(parts, o.clone().addScaledVector(w, k * spec.half), w, keep, pts, u, v);
  let q = pts; if (spec.low !== undefined) q = pts.filter((p) => p[1] > spec.low);
  if (q.length < 8) return null;
  const H = hull(q); if (H.length < 3) return null;
  // even steps along the hull, corners rounded by averaging
  const L = [0]; for (let i = 0; i < H.length; i++) { const a = H[i], b = H[(i + 1) % H.length]; L.push(L[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const n = spec.n, S = []; for (let k = 0, i = 0; k < n; k++) { const s = (k / n) * L[H.length]; while (L[i + 1] < s) i++; const a = H[i], b = H[(i + 1) % H.length], t = (s - L[i]) / (L[i + 1] - L[i] || 1); S.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  const c = S.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]);
  const nor = S.map((_, k) => { const a = S[(k + n - 1) % n], b = S[(k + 1) % n]; let x = b[1] - a[1], y = a[0] - b[0]; const l = Math.hypot(x, y) || 1; x /= l; y /= l; return x * (S[k][0] - c[0]) + y * (S[k][1] - c[1]) < 0 ? [-x, -y] : [x, y]; });
  const P = [], N = [], I = [], sect = [[-1, 0], [-1, 1], [1, 1], [1, 0]]; // outer face and the two edges, each with its own vertices
  const at = (k, [a, b]) => { const r = b * spec.th + spec.gap; return o.clone().addScaledVector(u, S[k][0] + nor[k][0] * r).addScaledVector(v, S[k][1] + nor[k][1] * r).addScaledVector(w, a * spec.half); };
  for (let e = 0; e < 3; e++) for (let k = 0; k < n; k++) for (const s of [sect[e], sect[e + 1]]) {
    P.push(...at(k, s).toArray());
    const m = e === 1 ? new V().addScaledVector(u, nor[k][0]).addScaledVector(v, nor[k][1]).addScaledVector(w, s[0] * 0.25).normalize() : new V().addScaledVector(u, nor[k][0] * 0.8).addScaledVector(v, nor[k][1] * 0.8).addScaledVector(w, e ? 1 : -1).normalize(); N.push(...m.toArray()); // (rounded edges: a flat one glints like a mirror from the side)
  }
  for (let e = 0; e < 3; e++) for (let k = 0; k < n; k++) {
    const k2 = (k + 1) % n; if (spec.low !== undefined && S[k][1] < spec.low + 0.004 && S[k2][1] < spec.low + 0.004) continue;
    const b = e * n * 2, a0 = b + k * 2, a1 = a0 + 1, c0 = b + k2 * 2, c1 = c0 + 1;
    // facing outwards
    const A = new V(...P.slice(a0 * 3, a0 * 3 + 3)), B1 = new V(...P.slice(a1 * 3, a1 * 3 + 3)).sub(A), C1 = new V(...P.slice(c0 * 3, c0 * 3 + 3)).sub(A), m = new V(...N.slice(a0 * 3, a0 * 3 + 3));
    if (B1.cross(C1).dot(m) > 0) I.push(a0, a1, c0, a1, c1, c0); else I.push(a0, c0, a1, a1, c0, c1);
  }
  return { P, N, I, S, c };
}
