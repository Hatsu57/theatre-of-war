// Tanks and guns of the replays, by nation and year, built in metres from the real vehicles' main
// dimensions (hull length, width, height, wheels, gun) and drawn at two thirds of the men's scale so
// that formations fit on the board. Paint, bare metal, rubber and mud are in the vertex colours.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const M4 = THREE.Matrix4, V3 = THREE.Vector3;
export const C = (h) => new THREE.Color(h);
export const STEEL = C('#5b5e60'), TRACK = C('#3a3632'), RUBBER = C('#26251f'), GLASS = C('#aeb9bf'), WOOD = C('#6e5032'), IRON = C('#33343a'), BRONZE = C('#8d6c34'), MUD = C('#6a5638');
const at = (x, y, z, rx = 0, ry = 0, rz = 0) => new M4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(1, 1, 1));

export class Kit {
  constructor(paint) { this.parts = []; this.paint = paint; }
  add(geo, col, m) {
    const g = geo.index ? geo.toNonIndexed() : geo; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (m) g.applyMatrix4(m); if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([col.r, col.g, col.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aPaint', new THREE.BufferAttribute(new Float32Array(n).fill(col === this.paint ? 1 : 0), 1)); this.parts.push(g); return this;
  }
  box(w, h, d, col, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), col, at(x, y, z, rx, ry, rz)); }
  /** Cylinder lying along x (wheels), y (hatches) or z (barrels). */
  cyl(axis, r, len, col, x, y, z, { r2 = r, seg = 18, pitch = 0 } = {}) { const g = new THREE.CylinderGeometry(r2, r, len, seg); if (axis === 'x') g.rotateZ(Math.PI / 2); if (axis === 'z') g.rotateX(Math.PI / 2); return this.add(g, col, at(x, y, z, pitch)); }
  /** Armour from its side view [z, y], w wide, edges slightly rounded. */
  side(pts, w, col, x = 0, y = 0, z = 0) { const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))), b = 0.025; const g = new THREE.ExtrudeGeometry(s, { depth: w - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1 }); g.translate(0, 0, -(w - b * 2) / 2).rotateY(-Math.PI / 2); return this.add(g, col, at(x, y, z)); }
  /** Plates between a lower and an upper outline ([x, z] each, same count): sloped hulls and turrets. */
  loft(lo, y0, hi, y1, col, x = 0, z = 0) {
    const p = [], n = lo.length, q = (a, y) => [a[0] + x, y, a[1] + z];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = q(lo[i], y0), b = q(lo[j], y0), c = q(hi[j], y1), d = q(hi[i], y1); p.push(...a, ...c, ...b, ...a, ...d, ...c); }
    for (let i = 1; i < n - 1; i++) p.push(...q(hi[0], y1), ...q(hi[i + 1], y1), ...q(hi[i], y1), ...q(lo[0], y0), ...q(lo[i], y0), ...q(lo[i + 1], y0));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals();
    // outward whichever way the outline was drawn
    let area = 0; for (let i = 0; i < n; i++) { const a = lo[i], b = lo[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
    if (area < 0) { const a = g.attributes.position.array; for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; } g.computeVertexNormals(); }
    return this.add(g, col);
  }
  /** A track of single links round wheels [z, y, r] (or corner points with r = 0). */
  track(wheels, x, w, links, th = 0.06) {
    const P = []; for (const [z, y, r] of wheels) for (let i = 0; i < (r ? 24 : 1); i++) { const a = (i / 24) * Math.PI * 2; P.push([z + Math.cos(a) * r, y + Math.sin(a) * r]); }
    P.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = (L) => { const h = []; for (const p of L) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
    const H = [...half(P), ...half([...P].reverse())], L = [0]; H.forEach((a, i) => { const b = H[(i + 1) % H.length]; L.push(L[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); });
    const T = L[H.length], pt = (s) => { s = ((s % T) + T) % T; let i = 0; while (L[i + 1] < s) i++; const a = H[i], b = H[(i + 1) % H.length], t = (s - L[i]) / (L[i + 1] - L[i] || 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
    for (let k = 0; k < links; k++) {
      const s = (k / links) * T, a = pt(s - T / links / 2), b = pt(s + T / links / 2), z = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      this.box(w, th, (T / links) * 0.96, TRACK, x, y, z, -ang); this.box(w * 0.86, th * 0.5, (T / links) * 0.22, STEEL, x, y - Math.cos(ang) * th * 0.7, z + Math.sin(ang) * th * 0.7, -ang);
    }
    return this;
  }
  done(scale, { mud = 0, ground = 0, dust = false, camo = 0 } = {}) {
    const g = mergeGeometries(this.parts), p = g.attributes.position, c = g.attributes.color, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), h = Math.sin(x * 37.1 + z * 21.7 + y * 53.3) * 43758.5; const r = h - Math.floor(h);
      // dirt climbs from the tracks; upward faces are dusty, undersides darker
      const k = mud * Math.min(1, Math.max(0, 1.15 - y) * 0.7 + 0.12) * (0.6 + 0.6 * r) + (n.getY(i) > 0.7 ? mud * 0.12 : 0), s = (0.92 + 0.12 * r) * (n.getY(i) < -0.5 ? 0.55 : 1) * (0.72 + 0.28 * Math.min(1, Math.max(0, y) / 0.7));
      c.setXYZ(i, (c.getX(i) * (1 - k) + MUD.r * k) * s, (c.getY(i) * (1 - k) + MUD.g * k) * s, (c.getZ(i) * (1 - k) + MUD.b * k) * s);
    }
    // For the paint's shader: the place on the vehicle in metres, and 1 + the camouflage scheme on painted plates.
    g.setAttribute('aM', new THREE.BufferAttribute(new Float32Array(p.array), 3)); const a = g.attributes.aPaint; for (let i = 0; i < a.count; i++) a.setX(i, a.getX(i) * (1 + camo + (dust ? 0.5 : 0)));
    g.translate(0, -ground, 0).scale(scale, scale, scale); g.computeBoundingSphere(); return g;
  }
}
export const mirror = (f) => { f(1); f(-1); };
export const oct = (w, l0, l1, k) => [[-w * k, l0], [w * k, l0], [w, l0 - (l0 - l1) * 0.28], [w, l1 + (l0 - l1) * 0.25], [w * k, l1], [-w * k, l1], [-w, l1 + (l0 - l1) * 0.25], [-w, l0 - (l0 - l1) * 0.28]];

/** Mark IV (1917): the rhomboid with tracks all round, 8.05 m long, 2.49 m high, sponsons with 6-pounders. */
export function markIV(p, beam = true) {
  const k = new Kit(p), prof = [[-2.6, 0.06], [1.6, 0.06], [3.3, 0.95], [3.85, 1.65], [3.3, 2.2], [1.2, 2.42], [-1.6, 2.36], [-3.4, 1.55], [-3.9, 0.95], [-3.5, 0.5]];
  mirror((s) => { k.side(prof.map(([z, y]) => [z * 0.985, y * 0.95 + 0.06]), 0.5, p, s * 1.03).track(prof.map(([z, y]) => [z, y, 0]), s * 1.03, 0.52, 78);
    k.loft([[s * 1.28, 1.3], [s * 1.9, 0.75], [s * 1.9, -0.6], [s * 1.28, -1.1]], 0.85, [[s * 1.28, 1.3], [s * 1.86, 0.75], [s * 1.86, -0.6], [s * 1.28, -1.1]], 1.75, p); k.cyl('z', 0.075, 1.25, STEEL, s * 1.72, 1.32, 1.45); k.cyl('y', 0.26, 0.6, p, s * 1.62, 1.32, 0.86);
    for (let i = 0; i < 9; i++) k.cyl('x', 0.025, 0.03, STEEL, s * 1.3, 2.05, -2 + i * 0.42, { seg: 6 }); });
  k.box(1.6, 1.75, 5.6, p, 0, 1.3, -0.2).box(1.35, 0.55, 1.1, p, 0, 2.38, 1.5).box(0.35, 0.14, 0.02, IRON, -0.35, 2.45, 2.06).box(0.35, 0.14, 0.02, IRON, 0.35, 2.45, 2.06).cyl('z', 0.03, 0.4, IRON, 0, 2.32, 2.2, { seg: 8 });
  k.cyl('z', 0.07, 2.2, IRON, 0.3, 2.24, -1.6); if (beam) { k.cyl('x', 0.24, 1.9, WOOD, 0, 2.62, -1.1, { seg: 12 }); mirror((s) => k.box(0.06, 0.1, 4.6, STEEL, s * 0.86, 2.52, -0.5)); } // unditching beam and its rails
  return k;
}
/** Mark I (1916): the same rhomboid with the pair of steering wheels trailing behind, and no unditching beam yet. */
export function markI(p) {
  const k = markIV(p, false); mirror((s) => k.box(0.1, 0.12, 2.1, WOOD, s * 0.42, 0.95, -4.4, 0.18).cyl('x', 0.62, 0.09, IRON, s * 0.42, 0.62, -5.3, { seg: 26 }).cyl('x', 0.5, 0.11, p, s * 0.42, 0.62, -5.3, { seg: 26 })); return k.cyl('x', 0.05, 1.1, STEEL, 0, 0.62, -5.3, { seg: 8 });
}
/** T-34: hull 6.1 m, 3.0 m wide, five big road wheels; 76 mm turret, or the larger 85 mm one from 1944. */
export function t34(p, late) {
  const k = new Kit(p), W = [-2.05, -1.12, -0.2, 0.68, 1.6];
  mirror((s) => { const x = s * 1.22; k.track([[-2.72, 0.66, 0.31], [2.55, 0.7, 0.27], ...W.map((z) => [z, 0.45, 0.42])], x, 0.5, 72);
    for (const z of W) k.cyl('x', 0.41, 0.4, RUBBER, x, 0.47, z, { seg: 22 }).cyl('x', 0.33, 0.44, p, x, 0.47, z, { seg: 22 }).cyl('x', 0.1, 0.5, STEEL, x, 0.47, z, { seg: 10 });
    k.cyl('x', 0.28, 0.4, p, x, 0.66, -2.72).cyl('x', 0.23, 0.4, p, x, 0.7, 2.55); k.box(0.52, 0.03, 5.7, p, s * 1.24, 1.0, -0.1).box(0.52, 0.03, 0.5, p, s * 1.24, 0.92, 2.95, 0.4);
    k.cyl('z', 0.17, 0.75, p, s * 1.2, 1.24, -1.6, { seg: 14 }).cyl('z', 0.17, 0.75, p, s * 1.2, 1.24, -0.7, { seg: 14 }); k.box(0.2, 0.18, 0.8, p, s * 1.28, 1.12, 0.8); });
  k.box(1.9, 0.62, 5.5, p, 0, 0.7, -0.1);
  k.loft([[-1.45, 2.95], [1.45, 2.95], [1.45, -2.9], [-1.45, -2.9]], 0.98, [[-0.95, 1.62], [0.95, 1.62], [0.95, -2.2], [-0.95, -2.2]], 1.6, p); // sloped upper hull
  k.loft([[-1.45, 2.96], [1.45, 2.96], [1.0, 2.5], [-1.0, 2.5]], 0.97, [[-1.45, 2.97], [1.45, 2.97], [1.45, 2.94], [-1.45, 2.94]], 1.0, p);
  k.box(0.56, 0.42, 0.08, p, -0.42, 1.32, 2.28, -1.05).box(0.2, 0.05, 0.05, GLASS, -0.42, 1.5, 2.2); k.cyl('z', 0.13, 0.2, p, 0.42, 1.3, 2.34).cyl('z', 0.022, 0.4, IRON, 0.42, 1.3, 2.52, { seg: 8 }).cyl('z', 0.1, 0.09, STEEL, -0.95, 1.22, 2.6, { seg: 12 });
  for (let i = 0; i < 6; i++) k.box(1.3, 0.02, 0.05, IRON, 0, 1.62, -1.35 - i * 0.12); k.cyl('z', 0.08, 0.25, IRON, -0.4, 1.28, -2.62, { seg: 10 }).cyl('z', 0.08, 0.25, IRON, 0.4, 1.28, -2.62, { seg: 10 });
  if (late) { k.loft(oct(0.98, 1.35, -1.25, 0.55), 1.62, oct(0.78, 1.0, -1.1, 0.6), 2.32, p, 0, 0.35).cyl('y', 0.34, 0.3, p, -0.36, 2.45, -0.1).cyl('y', 0.24, 0.06, p, 0.36, 2.35, 0.1).cyl('x', 0.34, 0.72, p, 0, 1.98, 1.5).cyl('z', 0.085, 3.7, p, 0, 1.98, 3.4, { r2: 0.065 }); } else { k.loft(oct(0.82, 1.15, -1.0, 0.5), 1.62, oct(0.6, 0.8, -0.85, 0.55), 2.22, p, 0, 0.45).cyl('y', 0.3, 0.05, p, -0.28, 2.25, 0.15).cyl('y', 0.3, 0.05, p, 0.28, 2.25, 0.15).box(0.5, 0.42, 0.5, p, 0, 1.94, 1.38).cyl('z', 0.075, 2.3, p, 0, 1.96, 2.7, { r2: 0.06 }); }
  mirror((s) => k.cyl('z', 0.018, 0.7, STEEL, s * (late ? 0.94 : 0.8), 2.0, 0.1, { seg: 6 })); // rails for the riders
  return k;
}
/** Panzer IV: hull 5.9 m, 2.88 m wide, eight small wheels; stub 7.5 cm gun, long from 1942. Panzer III: 5.4 m, six wheels, 3.7 or 5 cm gun. */
export function panzer(p, year, mark = 4) {
  const k = new Kit(p), four = mark === 4, long = year >= 1942, n = four ? 8 : 6, r = four ? 0.235 : 0.26;
  mirror((s) => { const x = s * 1.2, W = Array.from({ length: n }, (_, i) => -1.85 + (i * 3.75) / (n - 1)); k.track([[2.55, 0.68, 0.33], [-2.55, 0.62, 0.3], ...W.map((z) => [z, r + 0.05, r + 0.03]), [1.2, 0.95, 0.1], [-1.4, 0.95, 0.1]], x, 0.4, 84, 0.05);
    for (const z of W) k.cyl('x', r, 0.36, RUBBER, x, r + 0.06, z, { seg: 18 }).cyl('x', r * 0.72, 0.4, p, x, r + 0.06, z, { seg: 18 }).cyl('x', r * 0.25, 0.45, STEEL, x, r + 0.06, z, { seg: 8 });
    for (const z of [-1.5, -0.4, 0.6, 1.5]) k.cyl('x', 0.11, 0.34, RUBBER, x, 0.86, z, { seg: 12 }); k.cyl('x', 0.31, 0.3, p, x, 0.68, 2.55).cyl('x', 0.28, 0.3, p, x, 0.62, -2.55);
    k.box(0.5, 0.03, 5.7, p, s * 1.2, 1.05, 0).box(0.42, 0.42, 3.5, p, s * 1.13, 1.28, -0.05); k.box(0.3, 0.2, 0.7, p, s * 1.24, 1.18, -1.95); if (year >= 1943) k.box(0.03, 0.85, 4.6, p, s * 1.52, 0.98, -0.1).box(0.03, 0.62, 2.3, p, s * 1.22, 2.02, -0.15); });
  k.box(1.8, 0.75, 5.3, p, 0, 0.75, 0).side([[2.72, 0.62], [2.8, 0.85], [2.05, 1.08], [-2.7, 1.08], [-2.85, 0.75], [-2.5, 0.45], [2.4, 0.42]], 1.8, p); k.box(1.86, 0.44, 3.5, p, 0, 1.3, -0.02).side([[1.7, 1.08], [1.78, 1.52], [-1.72, 1.52], [-2.4, 1.36], [-2.6, 1.08]], 1.84, p);
  k.box(0.42, 0.16, 0.06, p, -0.6, 1.38, 1.8).box(0.26, 0.04, 0.03, IRON, -0.6, 1.36, 1.84).cyl('z', 0.13, 0.12, p, 0.6, 1.34, 1.8).cyl('z', 0.022, 0.35, IRON, 0.6, 1.34, 2, { seg: 8 });
  for (let i = 0; i < 4; i++) k.box(0.42, 0.07, 0.24, TRACK, -0.66 + i * 0.44, 0.92, 2.5, -0.35); // spare links on the bow
  k.loft([[-0.62, 1.05], [0.62, 1.05], [0.95, 0.3], [0.95, -0.75], [0.6, -1.05], [-0.6, -1.05], [-0.95, -0.75], [-0.95, 0.3]], 1.55, [[-0.5, 0.92], [0.5, 0.92], [0.76, 0.28], [0.76, -0.68], [0.5, -0.92], [-0.5, -0.92], [-0.76, -0.68], [-0.76, 0.28]], 2.13, p).box(1.25, 0.4, 0.5, p, 0, 1.86, -1.24).cyl('y', 0.32, 0.28, p, 0, 2.24, -0.62).cyl('y', 0.26, 0.04, STEEL, 0, 2.4, -0.62);
  k.box(0.95, 0.38, 0.26, p, 0, 1.84, 1.12); if (four && long) k.cyl('z', 0.07, 2.5, p, 0, 1.86, 2.45, { r2: 0.055 }).cyl('z', 0.1, 0.34, p, 0, 1.86, 3.8).cyl('z', 0.105, 0.06, IRON, 0, 1.86, 3.8); else if (four) k.cyl('z', 0.085, 0.95, p, 0, 1.86, 1.65, { r2: 0.075 }).cyl('z', 0.05, 0.02, IRON, 0, 1.86, 2.13); else k.cyl('z', 0.05, long ? 2.4 : 1.6, p, 0, 1.86, long ? 2.4 : 2.0, { r2: 0.04 });
  // Balkenkreuz on the hull side; road wheels' spare, tools and rope on the guards.
  mirror((s) => { for (const [h, d, o, c] of [[0.3, 0.12, 0, '#d9d7cc'], [0.12, 0.3, 0, '#d9d7cc'], [0.27, 0.07, 0.006, '#16171a'], [0.07, 0.27, 0.006, '#16171a']]) k.box(0.012, h, d, C(c), s * ((year >= 1943 ? 1.545 : 1.35) + o), 1.3, 0.2); k.box(0.05, 0.03, 1.1, WOOD, s * 1.3, 1.09, 2.0).cyl('z', 0.025, 1.6, STEEL, s * 1.42, 1.1, -1.7, { seg: 6 }).cyl('z', 0.09, 0.1, p, s * 0.75, 1.16, 2.35, { seg: 12 }).cyl('z', 0.075, 0.02, GLASS, s * 0.75, 1.16, 2.41, { seg: 12 }); });
  k.cyl('x', 0.13, 1.1, IRON, 0, 0.98, -2.95, { seg: 14 }); if (!four) for (const g of k.parts) g.scale(0.97, 0.97, 0.92); return k;
}
/** M4 Sherman: hull 5.84 m, 2.62 m wide, 2.74 m high, three pairs of wheels a side. */
export function sherman(p) {
  const k = new Kit(p);
  mirror((s) => { const x = s * 1.09, W = [-1.65, -1.2, -0.25, 0.2, 1.15, 1.6]; k.track([[2.45, 0.78, 0.3], [-2.45, 0.6, 0.27], ...W.map((z) => [z, 0.3, 0.27]), [0.8, 1.03, 0.05], [-1.2, 1.0, 0.05]], x, 0.42, 79, 0.055);
    for (const z of W) k.cyl('x', 0.25, 0.3, RUBBER, x, 0.32, z).cyl('x', 0.18, 0.34, p, x, 0.32, z).cyl('x', 0.06, 0.4, STEEL, x, 0.32, z, { seg: 8 }); for (const z of [-1.42, -0.02, 1.38]) k.loft([[x - 0.2, z + 0.42], [x + 0.2, z + 0.42], [x + 0.2, z - 0.42], [x - 0.2, z - 0.42]], 0.45, [[x - 0.2, z + 0.14], [x + 0.2, z + 0.14], [x + 0.2, z - 0.14], [x - 0.2, z - 0.14]], 0.88, p).cyl('x', 0.08, 0.36, RUBBER, x, 0.94, z - 0.1, { seg: 10 });
    k.cyl('x', 0.28, 0.3, p, x, 0.78, 2.45).cyl('x', 0.25, 0.3, p, x, 0.6, -2.45); });
  k.box(1.7, 0.7, 4.9, p, 0, 0.78, 0); k.side([[2.1, 0.95], [2.72, 1.12], [1.62, 1.86], [0.9, 1.94], [-1.1, 1.92], [-2.75, 1.66], [-2.8, 1.08], [-2.4, 1.05]], 2.6, p); k.cyl('x', 0.36, 1.7, p, 0, 0.88, 2.32);
  mirror((s) => k.cyl('y', 0.2, 0.12, p, s * 0.55, 1.93, 1.35).cyl('z', 0.07, 0.08, GLASS, s * 0.85, 1.38, 2.42, { seg: 10 }).box(0.5, 0.18, 0.4, p, s * 0.7, 1.9, -1.9)); k.cyl('z', 0.022, 0.35, IRON, -0.6, 1.5, 2.35, { seg: 8 });
  const ring = (w, a, b) => Array.from({ length: 16 }, (_, i) => { const t = (i / 16) * Math.PI * 2, z = Math.cos(t); return [Math.sin(t) * w, z > 0 ? z * a : z * b]; });
  k.loft(ring(0.98, 1.0, 1.05), 1.93, ring(0.92, 0.9, 1.25), 2.3, p, 0, 0.15).loft(ring(0.92, 0.9, 1.25), 2.3, ring(0.68, 0.6, 1.0), 2.6, p, 0, 0.15).cyl('y', 0.3, 0.14, p, -0.32, 2.66, -0.1).cyl('y', 0.24, 0.05, STEEL, -0.32, 2.75, -0.1).box(0.8, 0.46, 0.34, p, 0, 2.22, 1.08).cyl('z', 0.075, 2.0, p, 0, 2.22, 2.15, { r2: 0.06 });
  k.cyl('z', 0.04, 0.9, IRON, 0.1, 2.92, 0.05, { seg: 8 }).cyl('y', 0.02, 0.25, IRON, 0.1, 2.78, -0.2, { seg: 6 }); return k;
}
/** The paint's shader (tanks and guns): camouflage, chipped edges, streaks, dust on what faces up. */
export function machineMaterialParams() {
  return {
    onBeforeCompile: (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aM; attribute float aPaint; varying vec3 vMm; varying vec3 vMn; varying float vMp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMm = aM; vMn = normal; vMp = aPaint;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vMm; varying vec3 vMn; varying float vMp;
        float mH(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float mN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(mH(i), mH(i + vec3(1.0, 0.0, 0.0)), f.x), mix(mH(i + vec3(0.0, 1.0, 0.0)), mH(i + vec3(1.0, 1.0, 0.0)), f.x), f.y), mix(mix(mH(i + vec3(0.0, 0.0, 1.0)), mH(i + vec3(1.0, 0.0, 1.0)), f.x), mix(mH(i + vec3(0.0, 1.0, 1.0)), mH(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        float mWear = 0.0;
        {
          vec3 q = vMm; float grime = mN(q * 2.3) * 0.6 + mN(q * 7.0) * 0.4, up = smoothstep(0.55, 0.9, vMn.y);
          float painted = step(0.75, vMp), scheme = floor(vMp + 0.01) - 1.0, dusty = step(0.25, fract(vMp + 0.01));
          float c1 = smoothstep(0.52, 0.56, mN(q * 1.35 + 11.0)), c2 = smoothstep(0.55, 0.59, mN(q * 1.35 + 47.0));
          vec3 g = vec3(0.075, 0.095, 0.04), b = vec3(0.092, 0.052, 0.029);
          float k = painted * step(0.5, scheme);
          diffuseColor.rgb = mix(diffuseColor.rgb, g * (0.8 + 0.4 * grime), c1 * k * 0.9);
          diffuseColor.rgb = mix(diffuseColor.rgb, b * (0.8 + 0.4 * grime), c2 * k * 0.75);
          float streak = mN(vec3(q.x * 14.0, q.y * 1.2, q.z * 14.0)) * (1.0 - up);
          diffuseColor.rgb *= mix(1.0, 0.72 + 0.4 * grime + 0.14 * (streak - 0.5), painted);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.2, 0.165, 0.115), vec3(0.42, 0.34, 0.22), dusty), up * painted * (0.12 + 0.3 * smoothstep(0.4, 0.75, grime)));
          mWear = painted * smoothstep(0.76, 0.84, mN(q * 21.0)) * smoothstep(0.45, 0.7, mN(q * 3.1 + 5.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.095, 0.09), mWear * 0.6);
        }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.78, 0.42, mWear);');
    },
    customProgramCacheKey: () => 'board-machine',
  };
}
