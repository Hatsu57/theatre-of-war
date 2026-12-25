// Aircraft, a tethered balloon and landing boats for the replay boards, built in metres from each
// type's main dimensions (span, length, chord, engines), then scaled to the board.
//   Ju 87 B: span 13.8 m, length 11.0 m · He 111: 22.6 / 16.4 · B-17: 31.6 / 22.6 · P-47 D: 12.4 / 11.0
//   I-16: 9.0 / 6.1 · Bristol F.2B: 12.0 / 7.9 · L'Entreprenant (1794): a sphere of about 9.8 m
//   C-47: 29.0 / 19.4 · Ju 52: 29.3 / 18.9
//   LCVP: 11.0 × 3.3 m · ship's cutter: 9.7 × 2.6 m
// Axes: +z forward, +y up. y = 0 is the centre line of an aircraft and the waterline of a boat.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const C = (h) => new THREE.Color(h);
const mirror = (f) => { f(1); f(-1); };
const lerp = (a, b, t) => a + (b - a) * t;
const GLASS = C('#33444d'), RUBBER = C('#201f1d'), STEEL = C('#565a5c'), DARK = C('#26282a'), WOOD = C('#7a5a38'), WHITE = C('#d9d8d0'), BLACK = C('#17181a');

/** Collects parts; a colour is one colour or a function of each face's place and slope. */
class Craft {
  constructor() { this.parts = []; }
  add(geo, col, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0 } = {}) {
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const g = geo.index ? geo.toNonIndexed() : geo; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'))); g.translate(x, y, z);
    const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i += 3) {
      const mid = (a) => [0, 1, 2].map((k) => (a.array[i * 3 + k] + a.array[i * 3 + 3 + k] + a.array[i * 3 + 6 + k]) / 3), q = typeof col === 'function' ? col(mid(p), mid(n)) : col;
      for (let k = 0; k < 3; k++) c.set([q.r, q.g, q.b], (i + k) * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); this.parts.push(g); return this;
  }
  box(w, h, d, col, x, y, z, rx = 0, ry = 0, rz = 0) { return this.add(new THREE.BoxGeometry(w, h, d), col, { x, y, z, rx, ry, rz }); }
  /** A rod between two points. */
  rod(a, b, r, col, seg = 6) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); return this.add(g, col, { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2, z: (A.z + B.z) / 2 });
  }
  /** A body from its cross-sections [z, y, half width, half height], nose first. e < 1 squares the section. */
  body(rings, col, { x = 0, seg = 18, e = 1 } = {}) {
    const P = [], I = [], n = rings.length, sq = (v) => Math.sign(v) * Math.abs(v) ** e;
    for (const [z, y, w, h] of rings) for (let j = 0; j < seg; j++) { const a = (j / seg) * Math.PI * 2; P.push(x + sq(Math.sin(a)) * w, y + sq(Math.cos(a)) * h, z); }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + ((j + 1) % seg), c = a + seg, d = b + seg; I.push(a, d, b, a, c, d); }
    for (const [i, s] of [[0, 1], [n - 1, -1]]) { const [z, y] = rings[i], c = P.length / 3; P.push(x, y, z); for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + ((j + 1) % seg); if (s > 0) I.push(c, a, b); else I.push(c, b, a); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return this.add(g, col);
  }
  /** A wing or tail surface through stations [span, height, leading edge z, chord, thickness]; up: a fin. */
  wing(st, col, { s = 1, up = false, cells = 0.7, x = 0 } = {}) {
    const U = [0, 0.03, 0.1, 0.25, 0.45, 0.7, 1], th = (u) => 1.4845 * Math.sqrt(u) - 0.63 * u - 1.758 * u * u + 1.4215 * u ** 3 - 0.5075 * u ** 4, P = [], I = [], S = [];
    for (let i = 0; i < st.length - 1; i++) { const n = Math.max(1, Math.round(Math.abs(st[i + 1][0] - st[i][0]) / cells)); for (let k = 0; k < n; k++) S.push(st[i].map((v, q) => lerp(v, st[i + 1][q], k / n))); } S.push(st[st.length - 1]);
    const m = U.length * 2 - 1;
    for (const [a, y, z, c, t] of S) for (let j = 0; j < m; j++) { const top = j < U.length, u = top ? U[U.length - 1 - j] : U[j - U.length + 1], h = th(u) * t * c * (top ? 1.15 : -0.7); if (up) P.push(x + h * 0.9, a, z - u * c); else P.push(s * a + x, y + h, z - u * c); }
    const flip = up ? true : s < 0, tri = (a, b, c) => (flip ? I.push(a, c, b) : I.push(a, b, c));
    for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + 1, c = a + m, d = c + 1; tri(a, b, d); tri(a, d, c); }
    const e = (S.length - 1) * m; for (let j = 1; j < m - 2; j++) tri(e, e + j, e + j + 1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return this.add(g, col);
  }
  /** National markings, thin plates lying on a wing (rz: its slope) or, with side, on a fuselage flank. */
  disc(r, col, x, y, z, { side = 0, rz = 0, under = false } = {}) { const g = new THREE.CircleGeometry(r, 28); if (side) g.rotateY((side * Math.PI) / 2); else g.rotateX(under ? Math.PI / 2 : -Math.PI / 2); return this.add(g, col, { x, y, z, rz }); }
  star(r, col, x, y, z, { side = 0, rz = 0 } = {}) {
    const s = new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, q = i % 2 ? r * 0.382 : r; return new THREE.Vector2(Math.cos(a) * q, Math.sin(a) * q); })), g = new THREE.ShapeGeometry(s);
    if (side) g.rotateY((side * Math.PI) / 2); else g.rotateX(-Math.PI / 2); return this.add(g, col, { x, y, z, rz });
  }
  cross(h, x, y, z, { side = 0, rz = 0, turn = 0 } = {}) {
    const t = 0.012; for (const [a, b, o, c] of [[h, h * 0.36, 0, WHITE], [h * 0.36, h, 0, WHITE], [h * 0.94, h * 0.22, t, BLACK], [h * 0.22, h * 0.94, t, BLACK]]) if (side) this.box(t, a, b, c, x + side * o, y, z, turn); else this.box(a, t, b, c, x, y + o, z, 0, turn, rz); return this;
  }
  done(scale) { const g = mergeGeometries(this.parts); g.scale(scale, scale, scale); g.computeBoundingSphere(); this.parts.forEach((p) => p.dispose()); return g; }
}

// ---------- paint ----------
const face = (top, under) => (p, n) => (n[1] < -0.3 ? under : typeof top === 'function' ? top(p) : top);
/** Straight-edged fields of two greens, the Luftwaffe's splinter pattern. */
const splinter = (a, b, k = 1) => (p) => ((Math.floor((p[0] * 0.8 + p[2] * 0.62) / (2.1 * k)) + Math.floor((p[0] * -0.42 + p[2] * 0.95) / (2.9 * k))) & 1 ? a : b);
const LW = face(splinter(C('#3d4a3a'), C('#55614a')), C('#8ba3b0')), LW2 = face(splinter(C('#3d4a3a'), C('#55614a'), 1.6), C('#8ba3b0'));
const OD = face(C('#54543c'), C('#83888a'));

// ---------- aircraft ----------
function ju87() {
  const k = new Craft();
  k.body([[5.0, -0.1, 0.18, 0.2], [4.75, -0.12, 0.42, 0.5], [4.2, -0.18, 0.5, 0.68], [3.0, -0.12, 0.54, 0.72], [1.6, 0, 0.58, 0.78], [0, 0.05, 0.58, 0.8], [-2, 0.12, 0.46, 0.66], [-4, 0.22, 0.26, 0.42], [-5.4, 0.3, 0.1, 0.2]], LW, { e: 0.86 });
  k.body([[1.5, 0.6, 0.3, 0.12], [1.0, 0.78, 0.36, 0.36], [0, 0.84, 0.38, 0.42], [-1.4, 0.8, 0.35, 0.38], [-2.3, 0.66, 0.22, 0.16]], GLASS, { seg: 12 }); for (const z of [0.95, 0.35, -0.3, -0.95, -1.6]) k.box(0.74, 0.05, 0.06, C('#4a5444'), 0, 1.2 - Math.abs(z + 0.2) * 0.09, z);
  mirror((s) => {
    k.wing([[0.4, -0.55, 1.9, 3.35, 0.17], [2.15, -1.08, 1.8, 3.1, 0.16], [6.2, -0.3, 1.2, 1.8, 0.12], [6.9, -0.18, 0.9, 1.0, 0.09]], LW, { s, cells: 0.45 });
    k.wing([[0.1, 0.42, -4.1, 1.5, 0.1], [2.3, 0.42, -4.25, 1.15, 0.08], [2.5, 0.42, -4.4, 0.8, 0.07]], LW, { s }).rod([s * 0.2, -0.05, -4.7], [s * 1.25, 0.4, -4.7], 0.04, STEEL);
    k.body([[2.0, -1.75, 0.1, 0.55], [1.7, -1.8, 0.21, 0.8], [1.0, -1.7, 0.22, 0.75], [0.2, -1.45, 0.08, 0.4]], LW, { x: s * 2.1, seg: 12 }).body([[2.35, -2.5, 0.05, 0.2], [1.95, -2.5, 0.2, 0.42], [1.2, -2.5, 0.2, 0.4], [0.3, -2.4, 0.04, 0.12]], LW, { x: s * 2.1, seg: 12 }).add(new THREE.CylinderGeometry(0.34, 0.34, 0.2, 16).rotateZ(Math.PI / 2), RUBBER, { x: s * 2.1, y: -2.68, z: 1.6 });
    k.cross(1.0, s * 4.9, -0.29, 0.45, { rz: s * 0.19 }).cross(0.8, s * 0.5, 0.1, -2.6, { side: s });
  });
  k.wing([[0.2, 0, -4.0, 1.75, 0.1], [1.75, 0, -4.35, 1.25, 0.08], [1.95, 0, -4.5, 0.95, 0.06]], LW, { up: true });
  k.body([[1.9, -1.3, 0.03, 0.03], [1.5, -1.3, 0.2, 0.2], [0.6, -1.3, 0.22, 0.22], [-0.5, -1.3, 0.05, 0.05]], C('#6f7466'), { seg: 10 }).box(0.42, 0.42, 0.03, C('#6f7466'), 0, -1.3, -0.4, 0, 0, 0.78);
  return { k, props: [[0, -0.1, 5.05, 1.65]], spin: C('#3d4a3a') };
}
const oval = (span, root, z, y0, dih, thick, n = 7) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1), c = root * Math.sqrt(Math.max(0.035, 1 - (t * 0.985) ** 2.3)); return [0.5 + (span - 0.5) * t, y0 + dih * t, z - (root - c) * 0.4, c, lerp(thick, 0.08, t)]; });
function he111() {
  const k = new Craft();
  k.body([[7.4, -0.05, 0.15, 0.15], [7.1, 0, 0.5, 0.5], [6.4, 0.02, 0.74, 0.78], [5.4, 0.03, 0.84, 0.92]], GLASS).body([[5.4, 0.03, 0.85, 0.93], [3, 0.03, 0.9, 1.02], [0, 0, 0.9, 1.02], [-3, 0.1, 0.72, 0.82], [-6, 0.3, 0.42, 0.5], [-8.6, 0.48, 0.12, 0.18]], LW2);
  k.body([[1.2, 1.0, 0.3, 0.1], [0.4, 1.12, 0.4, 0.3], [-0.7, 1.05, 0.34, 0.25], [-1.5, 0.92, 0.2, 0.08]], GLASS, { seg: 10 }).body([[1.0, -1.05, 0.3, 0.1], [0, -1.2, 0.42, 0.36], [-2.0, -1.15, 0.36, 0.32], [-2.8, -0.9, 0.2, 0.1]], LW2, { seg: 10 });
  mirror((s) => {
    k.wing(oval(11.3, 4.7, 2.9, -0.4, 1.3, 0.16, 8), LW2, { s, cells: 0.6 }).wing(oval(4.0, 2.5, -5.4, 0.55, 0, 0.1, 5), LW2, { s });
    k.body([[4.5, -0.35, 0.3, 0.35], [4.1, -0.4, 0.55, 0.62], [2.6, -0.45, 0.58, 0.75], [0, -0.45, 0.5, 0.6], [-1.8, -0.35, 0.12, 0.2]], LW2, { x: s * 2.75, seg: 14 });
    k.cross(1.5, s * 7.2, 0.88, 0.75, { rz: s * 0.115 }).cross(1.1, s * 0.77, 0.1, -3.2, { side: s });
  });
  k.wing([[0.4, 0, -5.7, 2.6, 0.1], [1.6, 0, -6.1, 2.2, 0.09], [2.5, 0, -6.7, 1.3, 0.07], [2.75, 0, -7.1, 0.6, 0.05]], LW2, { up: true });
  return { k, props: [[2.75, -0.35, 4.6, 1.75], [-2.75, -0.35, 4.6, 1.75]] };
}
const usStar = (k, r, x, y, z, o = {}) => { const d = 0.02; const p = (v, i) => (o.side ? [x + o.side * d * i, y, z] : [x, y + d * i, z]); k.disc(r, C('#24304a'), ...p(0, 0), o).star(r * 0.96, WHITE, ...p(0, 1), o); if (o.side) mirror((s) => k.box(0.015, r * 0.5, r, WHITE, x + o.side * d, y, z + s * r * 1.45)); else mirror((s) => k.box(r, 0.015, r * 0.5, WHITE, x + s * r * 1.45, y + d + s * r * 1.45 * Math.tan(o.rz || 0), z, 0, 0, o.rz || 0)); return k; };
function b17() {
  const k = new Craft();
  k.body([[10.4, -0.25, 0.3, 0.35], [10.1, -0.2, 0.75, 0.8]], GLASS).body([[10.1, -0.2, 0.76, 0.82], [8.6, -0.05, 1.05, 1.2], [6, 0, 1.15, 1.32], [2, 0, 1.15, 1.3], [-2, 0, 1.12, 1.2], [-6, 0.25, 0.78, 0.9], [-9.6, 0.6, 0.35, 0.45], [-11.4, 0.7, 0.3, 0.3]], OD, { seg: 20 });
  k.body([[7.4, 1.1, 0.5, 0.15], [6.7, 1.35, 0.72, 0.5], [5.6, 1.35, 0.62, 0.42], [4.8, 1.2, 0.4, 0.2]], GLASS, { seg: 12 }).body([[4.7, 1.3, 0.35, 0.25], [4.2, 1.45, 0.45, 0.45], [3.6, 1.35, 0.35, 0.3]], GLASS, { seg: 12 }).add(new THREE.SphereGeometry(0.58, 14, 10), C('#4b4d44'), { y: -1.35, z: -2.6 }).body([[9.5, -1.0, 0.3, 0.1], [9.1, -1.15, 0.42, 0.34], [8.4, -1.1, 0.3, 0.2]], OD, { seg: 10 });
  mirror((s) => {
    k.wing([[0.9, -0.75, 4.6, 5.8, 0.17], [8, -0.15, 3.3, 4.2, 0.14], [14.4, 0.4, 2.1, 2.9, 0.11], [15.5, 0.5, 1.5, 1.7, 0.08], [15.85, 0.53, 1.0, 0.8, 0.06]], OD, { s, cells: 0.9 }).wing([[0.3, 0.65, -7.4, 3.3, 0.1], [5.4, 0.65, -8.1, 2.0, 0.08], [6.5, 0.65, -8.7, 0.9, 0.06]], OD, { s });
    for (const [x, y, z] of [[4.15, -0.55, 6.1], [8.75, -0.15, 5.0]]) k.body([[z, y, 0.62, 0.62], [z - 0.12, y, 0.7, 0.7], [z - 1.2, y, 0.72, 0.72], [z - 3.2, y - 0.05, 0.5, 0.55], [z - 5, y, 0.1, 0.2]], OD, { x: s * x, seg: 16 }).add(new THREE.CircleGeometry(0.56, 18), DARK, { x: s * x, y, z: z + 0.01 });
    k.rod([s * 1.1, 0.1, -3.4], [s * 1.9, 0.05, -2.9], 0.05, DARK); usStar(k, 0.8, s * 0.9, 0.2, -5.0, { side: s });
  });
  usStar(k, 1.0, -11.2, 0.56, 1.35, { rz: -0.087 });
  k.wing([[0.6, 0, -4.4, 6.2, 0.05], [1.3, 0, -6.6, 4.3, 0.08], [3.4, 0, -8.0, 2.6, 0.08], [4.4, 0, -8.7, 1.5, 0.06], [4.65, 0, -9.2, 0.7, 0.05]], OD, { up: true }); mirror((s) => k.box(0.05, 0.05, 1.1, DARK, s * 0.12, 0.72, -11.8));
  return { k, props: [4.15, -4.15].map((x) => [x, -0.55, 6.25, 1.75]).concat([8.75, -8.75].map((x) => [x, -0.15, 5.15, 1.75])) };
}
function p47() {
  const k = new Craft();
  k.body([[4.5, -0.05, 0.6, 0.72], [4.35, -0.07, 0.72, 0.88], [3.2, -0.1, 0.74, 0.95], [1, -0.08, 0.66, 0.98], [-1.5, 0, 0.55, 0.82], [-4, 0.22, 0.27, 0.42], [-5.9, 0.35, 0.06, 0.14]], OD).add(new THREE.CircleGeometry(0.6, 20), DARK, { y: -0.05, z: 4.51 });
  k.body([[4.55, -0.07, 0.73, 0.89], [4.1, -0.08, 0.75, 0.92]], C('#d6d5cc')).body([[1.5, 0.8, 0.28, 0.1], [0.9, 0.98, 0.36, 0.38], [0, 0.98, 0.34, 0.4], [-1.1, 0.8, 0.14, 0.12]], GLASS, { seg: 12 });
  mirror((s) => {
    k.wing([[0.5, -0.5, 2.3, 3.0, 0.14], [3.4, -0.2, 2.05, 2.5, 0.12], [5.5, 0, 1.6, 1.7, 0.1], [6.2, 0.07, 1.0, 0.7, 0.08]], OD, { s, cells: 0.6 }).wing([[0.1, 0.4, -4.2, 1.6, 0.09], [2.0, 0.4, -4.5, 1.1, 0.08], [2.45, 0.4, -4.9, 0.4, 0.06]], OD, { s });
    for (let i = 0; i < 4; i++) k.rod([s * (2.7 + i * 0.22), -0.24, 1.9], [s * (2.7 + i * 0.22), -0.24, 2.7 - i * 0.12], 0.035, DARK); usStar(k, 0.55, s * 0.5, 0.05, -2.4, { side: s });
    k.body([[1.7, -0.75, 0.03, 0.03], [1.3, -0.75, 0.19, 0.19], [0.4, -0.75, 0.2, 0.2], [-0.5, -0.75, 0.05, 0.05]], C('#4a4d38'), { x: s * 2.2, seg: 10 });
  }); usStar(k, 0.6, -4.4, 0.05, 1.05, { rz: -0.1 });
  k.wing([[0.4, 0, -3.9, 2.0, 0.08], [1.7, 0, -4.6, 1.5, 0.08], [2.15, 0, -5.1, 0.6, 0.06]], OD, { up: true });
  return { k, props: [[0, -0.05, 4.7, 1.95]] };
}
function i16() {
  const G = face(C('#4c5a3c'), C('#8fa6b3')), k = new Craft(), RED = C('#9c2a22');
  k.body([[2.45, 0, 0.62, 0.62], [2.3, 0, 0.72, 0.72], [1.3, 0, 0.76, 0.78], [0, 0.02, 0.68, 0.74], [-1.5, 0.1, 0.42, 0.5], [-3.2, 0.22, 0.08, 0.14]], G).add(new THREE.CircleGeometry(0.6, 20), DARK, { z: 2.46 }).body([[0.5, 0.72, 0.22, 0.1], [0.2, 0.85, 0.24, 0.22], [-0.05, 0.8, 0.2, 0.15]], GLASS, { seg: 10 }).body([[-0.2, 0.75, 0.2, 0.2], [-0.8, 0.72, 0.18, 0.2], [-1.9, 0.45, 0.06, 0.1]], G, { seg: 10 });
  const band = (p, n) => (Math.abs(Math.abs(p[0]) - 3.5) < 0.42 ? RED : G(p, n));
  mirror((s) => { k.wing([[0.5, -0.32, 1.45, 2.1, 0.15], [3.6, -0.08, 1.2, 1.55, 0.12], [4.5, 0, 0.8, 0.7, 0.08]], band, { s, cells: 0.4 }).wing([[0.1, 0.25, -2.0, 1.1, 0.09], [1.45, 0.25, -2.2, 0.8, 0.08], [1.7, 0.25, -2.45, 0.3, 0.06]], G, { s }); k.box(0.02, 0.62, 0.42, RED, s * 0.5, 0.08, -0.95); });
  const tri = (p, n) => (p[2] < -2.75 ? (p[1] > 1.05 ? RED : p[1] > 0.72 ? C('#d2a63a') : C('#5a3a6a')) : G(p, n)); // the Republic's red, yellow and purple on the rudder
  k.wing([[0.2, 0, -1.9, 1.4, 0.09], [1.1, 0, -2.15, 1.15, 0.08], [1.45, 0, -2.5, 0.6, 0.06]], tri, { up: true, cells: 0.25 });
  return { k, props: [[0, 0, 2.62, 1.35]] };
}
function bristol() {
  const P = face(C('#53502f'), C('#c2b489')), k = new Craft(), R = (x, y, z, o = {}) => { const d = 0.02 * (o.under ? -1 : 1), q = (i) => (o.side ? [x + o.side * 0.02 * i, y, z] : [x, y + d * i, z]); k.disc(0.62, C('#26345a'), ...q(1), o).disc(0.41, WHITE, ...q(2), o).disc(0.2, C('#a03026'), ...q(3), o); };
  k.body([[3.0, 0, 0.36, 0.42], [2.7, 0, 0.45, 0.52], [1.2, 0.02, 0.48, 0.56], [-0.8, 0.05, 0.44, 0.52], [-2.6, 0.12, 0.26, 0.34], [-4.7, 0.2, 0.05, 0.16]], P, { e: 0.6 }).add(new THREE.CircleGeometry(0.34, 18), C('#6a6c66'), { z: 3.01 });
  for (const z of [0.1, -0.95]) k.add(new THREE.CylinderGeometry(0.33, 0.33, 0.12, 14), DARK, { y: 0.58, z }).add(new THREE.SphereGeometry(0.15, 8, 6), C('#4a3423'), { y: 0.78, z }).box(0.34, 0.2, 0.2, C('#4a3423'), 0, 0.6, z); k.rod([0, 0.8, -1.3], [0, 1.0, -2.0], 0.03, DARK);
  mirror((s) => {
    k.wing([[0, 1.28, 1.7, 1.68, 0.06], [5.4, 1.5, 1.7, 1.68, 0.06], [6.0, 1.52, 1.45, 1.1, 0.05]], P, { s }).wing([[0, -0.72, 1.15, 1.68, 0.06], [5.4, -0.5, 1.15, 1.68, 0.06], [6.0, -0.48, 0.9, 1.1, 0.05]], P, { s });
    for (const x of [0.5, 2.7, 4.8]) for (const z of [1.35, 0.35]) k.rod([s * x, 1.3 + x * 0.04, z], [s * x, -0.7 + x * 0.04, z - 0.55], 0.045, WOOD);
    for (const [a, b] of [[0.5, 2.7], [2.7, 4.8]]) k.rod([s * a, 1.3, 1.3], [s * b, -0.6, 0.8], 0.012, STEEL, 4).rod([s * b, 1.4, 1.3], [s * a, -0.7, 0.8], 0.012, STEEL, 4);
    k.wing([[0, 0.3, -3.7, 1.3, 0.05], [1.7, 0.3, -3.95, 0.95, 0.05], [2.0, 0.3, -4.2, 0.5, 0.04]], P, { s }).rod([s * 0.4, -0.5, 1.6], [s * 0.85, -1.55, 1.75], 0.04, WOOD).rod([s * 0.4, -0.5, 0.6], [s * 0.85, -1.55, 1.7], 0.04, WOOD).add(new THREE.CylinderGeometry(0.38, 0.38, 0.12, 18).rotateZ(Math.PI / 2), RUBBER, { x: s * 0.95, y: -1.55, z: 1.72 });
    R(s * 4.7, 1.6, 0.9, { rz: s * 0.04 }); R(s * 0.36, 0.1, -1.95, { side: s });
  });
  k.rod([-0.95, -1.55, 1.72], [0.95, -1.55, 1.72], 0.035, STEEL).wing([[0.25, 0, -3.9, 1.3, 0.05], [1.0, 0, -4.2, 1.1, 0.05], [1.3, 0, -4.5, 0.6, 0.04]], (p, n) => (p[2] < -4.95 ? C('#a03026') : p[2] < -4.72 ? WHITE : p[2] < -4.5 ? C('#26345a') : P(p, n)), { up: true, cells: 0.3 });
  return { k, props: [[0, 0, 3.15, 1.45]] };
}
function c47(year) {
  const top = C('#54543c'), low = C('#83888a'), inv = year >= 1944, stripe = (v) => (Math.floor(v / 0.62) & 1 ? BLACK : WHITE); // black and white bands from D-Day on
  const P = (p, n) => (inv && Math.abs(p[2] + 4.4) < 1.55 ? stripe(p[2] + 10) : n[1] < -0.3 ? low : top), W = (p, n) => (inv && Math.abs(Math.abs(p[0]) - 6.6) < 1.55 ? stripe(Math.abs(p[0])) : n[1] < -0.3 ? low : top), k = new Craft();
  k.body([[8.0, -0.25, 0.2, 0.2], [7.6, -0.2, 0.62, 0.7], [6.6, 0, 1.05, 1.1], [5, 0.1, 1.24, 1.28], [0, 0.1, 1.26, 1.28], [-2.85, 0.15, 1.16, 1.18], [-3.47, 0.18, 1.1, 1.12], [-4.09, 0.2, 1.02, 1.06], [-4.71, 0.24, 0.94, 0.98], [-5.33, 0.28, 0.84, 0.9], [-5.95, 0.33, 0.74, 0.8], [-8.6, 0.55, 0.32, 0.42], [-10.6, 0.68, 0.06, 0.14]], P, { seg: 20 });
  k.body([[6.75, 0.72, 0.5, 0.1], [6.2, 0.95, 0.8, 0.3], [5.5, 1.05, 0.78, 0.34], [5.0, 1.12, 0.6, 0.24]], GLASS, { seg: 12 }); for (let i = 0; i < 7; i++) mirror((s) => k.box(0.03, 0.34, 0.4, GLASS, s * 1.26, 0.42, 3.6 - i * 1.02)); k.box(0.04, 1.35, 1.7, DARK, 1.08, -0.05, -3.0); // the jump door, off its hinges
  mirror((s) => {
    k.wing([[0.9, -0.85, 3.4, 4.3, 0.16], [4.6, -0.8, 3.3, 4.2, 0.15], [13.2, 0.35, 0.9, 1.9, 0.11], [14.2, 0.48, 0.3, 1.1, 0.08], [14.5, 0.52, -0.1, 0.5, 0.06]], W, { s, cells: inv ? 0.31 : 0.9 }).wing([[0.2, 0.75, -7.3, 2.6, 0.1], [3.4, 0.75, -7.9, 1.6, 0.08], [4.05, 0.75, -8.4, 0.7, 0.06]], P, { s });
    k.body([[4.9, -0.7, 0.62, 0.62], [4.75, -0.7, 0.72, 0.72], [3.7, -0.7, 0.72, 0.74], [1.8, -0.8, 0.5, 0.62], [-0.8, -0.85, 0.1, 0.2]], face(top, low), { x: s * 2.85, seg: 16 }).add(new THREE.CircleGeometry(0.58, 18), DARK, { x: s * 2.85, y: -0.7, z: 4.91 }); usStar(k, 0.62, s * 1.12, 0.35, -1.9, { side: s });
  }); usStar(k, 0.95, -10.6, 0.3, 0.55, { rz: -0.13 });
  k.wing([[0.5, 0, -6.2, 3.6, 0.07], [2.6, 0, -7.7, 2.4, 0.08], [3.6, 0, -8.5, 1.3, 0.06], [3.8, 0, -8.9, 0.6, 0.05]], P, { up: true });
  return { k, props: [[2.85, -0.7, 5.1, 1.75], [-2.85, -0.7, 5.1, 1.75]] };
}
function ju52() {
  const P = face(splinter(C('#48533f'), C('#5a6550'), 1.6), C('#93a6b0')), k = new Craft();
  k.body([[7.9, -0.1, 0.62, 0.62], [7.7, -0.1, 0.7, 0.7], [6.8, -0.05, 0.78, 0.85], [5.6, 0.05, 0.84, 1.05], [0, 0.05, 0.86, 1.1], [-4, 0.2, 0.66, 0.85], [-7.6, 0.45, 0.3, 0.45], [-9.4, 0.55, 0.05, 0.2]], P, { e: 0.55 }).add(new THREE.CircleGeometry(0.58, 18), DARK, { y: -0.1, z: 7.92 }).body([[5.9, 0.95, 0.55, 0.12], [5.3, 1.2, 0.66, 0.36], [4.5, 1.15, 0.6, 0.3]], GLASS, { seg: 12 });
  for (let i = 0; i < 6; i++) mirror((s) => k.box(0.03, 0.4, 0.5, GLASS, s * 0.88, 0.42, 3.4 - i * 1.05)); k.box(0.04, 1.4, 1.0, DARK, 0.84, -0.1, -2.8);
  mirror((s) => {
    k.wing([[0.6, -0.75, 2.7, 4.2, 0.17], [4.5, -0.4, 2.0, 3.6, 0.15], [14.0, 0.75, 0.2, 1.7, 0.1], [14.65, 0.82, -0.2, 0.9, 0.07]], P, { s, cells: 0.8 }).wing([[0.2, 0.7, -6.6, 2.0, 0.1], [4.0, 0.7, -7.0, 1.5, 0.08], [4.9, 0.7, -7.3, 0.9, 0.06]], P, { s });
    for (const x of [6, 8.3, 10.6, 12.8]) k.box(2.0, 0.07, 0.5, P, s * x, -0.32 + (x - 4.5) * 0.12, -1.75 + (x - 6) * 0.2, 0, s * -0.09, s * 0.12); // the double wing's flaps
    k.body([[4.0, -0.45, 0.6, 0.6], [3.85, -0.45, 0.7, 0.7], [2.8, -0.45, 0.68, 0.7], [1.0, -0.5, 0.3, 0.4]], P, { x: s * 4.2, seg: 16 }).add(new THREE.CircleGeometry(0.56, 18), DARK, { x: s * 4.2, y: -0.45, z: 4.02 });
    k.rod([s * 0.7, -0.8, 2.6], [s * 1.95, -2.4, 2.5], 0.1, STEEL).rod([s * 1.95, -0.7, 2.6], [s * 1.95, -2.3, 2.5], 0.1, STEEL).add(new THREE.CylinderGeometry(0.55, 0.55, 0.34, 18).rotateZ(Math.PI / 2), RUBBER, { x: s * 1.95, y: -2.45, z: 2.5 });
    k.cross(1.3, s * 9.6, 0.46, -0.2, { rz: s * 0.121 }).cross(1.0, s * 0.8, 0.15, -3.9, { side: s });
  });
  k.wing([[0.4, 0, -6.2, 3.0, 0.08], [2.2, 0, -7.0, 2.3, 0.08], [2.8, 0, -7.6, 1.3, 0.06]], P, { up: true });
  return { k, props: [[0, -0.1, 8.1, 1.45], [4.2, -0.45, 4.2, 1.45], [-4.2, -0.45, 4.2, 1.45]] };
}
/** A parachute over the point where it is hooked to the man's harness: a gored canopy, lines and risers. Metres, a little small. */
function chute(german) {
  const k = new Craft(), n = 24, a = german ? C('#e3e0d3') : C('#7d8461'), b = german ? C('#d2cfc2') : C('#6a7152'), R0 = 2.25, H0 = 4.5, line = C('#d8d4c4');
  const prof = [[0.12, 1.34], [0.7, 1.3], [1.3, 1.12], [1.8, 0.8], [2.12, 0.38], [R0, 0], [R0 - 0.05, 0.02], [2.05, 0.36], [1.73, 0.76], [1.24, 1.07], [0.66, 1.24], [0.12, 1.28]];
  k.add(new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), n * 2).scale(1, 1, 1), (p) => (Math.floor(((Math.atan2(p[0], p[2]) / Math.PI + 1) / 2) * n) & 1 ? a : b), { y: H0 });
  for (let i = 0; i < 12; i++) { const t = ((i + 0.5) / 12) * Math.PI * 2, s = i < 6 ? 0.18 : -0.18; k.rod([Math.sin(t) * R0 * 0.985, H0 + 0.02, Math.cos(t) * R0 * 0.985], [s, 0.35, 0], 0.014, line, 3); } mirror((s) => k.rod([s * 0.18, 0.37, 0], [s * 0.17, -0.15, 0], 0.03, C('#8a8468'), 4));
  return k;
}
/** The Entreprenant at Fleurus: a varnished silk sphere under its net, two men in the basket, held by ropes. */
function balloon(drop) {
  const k = new Craft(), silk = C('#b89a5e'), silk2 = C('#a98a50'), r = 4.9, cy = 8.6, rope = C('#6b5a3c');
  k.add(new THREE.SphereGeometry(r, 36, 24), (p) => (Math.floor(((Math.atan2(p[0], p[2]) / Math.PI + 1) / 2) * 18) & 1 ? silk : silk2), { y: cy }).add(new THREE.CylinderGeometry(0.75, 0.42, 1.2, 16, 1, true), silk2, { y: cy - r - 0.35 });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), q = (t) => [s * Math.cos(t) * r * 1.008, cy + Math.sin(t) * r * 1.008, c * Math.cos(t) * r * 1.008]; for (let j = 0; j < 7; j++) k.rod(q(1.5 - j * 0.26), q(1.5 - (j + 1) * 0.26), 0.022, rope, 4); k.rod(q(-0.32), [s * 0.55, 1.15, c * 0.55], 0.02, rope, 4); }
  for (let j = 0; j < 5; j++) k.add(new THREE.TorusGeometry(Math.cos(1.1 - j * 0.32) * r * 1.008, 0.022, 4, 40).rotateX(Math.PI / 2), rope, { y: cy + Math.sin(1.1 - j * 0.32) * r * 1.008 });
  k.box(1.35, 1.0, 0.95, C('#7d5f38'), 0, 0.6, 0).box(1.45, 0.1, 1.05, C('#54616f'), 0, 1.1, 0); for (const x of [-0.32, 0.32]) k.box(0.4, 0.55, 0.26, C('#25345a'), x, 1.35, 0).add(new THREE.SphereGeometry(0.14, 10, 8), C('#c79a7a'), { x, y: 1.78 }).add(new THREE.ConeGeometry(0.24, 0.16, 3), BLACK, { x, y: 1.94 });
  for (const a of [0.5, 2.6, 4.7]) k.rod([Math.sin(a) * 0.6, 0.7, Math.cos(a) * 0.45], [Math.sin(a) * drop * 0.28, -drop, Math.cos(a) * drop * 0.28], 0.05, rope, 5);
  return { k, props: [] };
}
export const PLANES = { // k: board units per metre; v: speed; alt: height; dive: share of the height given up over the target; n: aircraft shown
  ju87: { make: ju87, hum: 1, k: 0.0088, v: 0.3, alt: 0.44, dive: 0.72, n: 5, bombs: 1 }, he111: { make: he111, hum: 0.86, bank: 0.5, k: 0.0078, v: 0.24, alt: 0.5, dive: 0, n: 5, bombs: 5 },
  b17: { make: b17, hum: 0.76, bank: 0.38, k: 0.0072, v: 0.24, alt: 0.6, dive: 0, n: 6, bombs: 6 }, p47: { make: p47, hum: 1.16, k: 0.0092, v: 0.36, alt: 0.4, dive: 0.66, n: 4, bombs: 1 },
  i16: { make: i16, hum: 1.22, k: 0.0108, v: 0.3, alt: 0.36, dive: 0.62, n: 5, bombs: 1 }, bristol: { make: bristol, hum: 0.7, k: 0.0098, v: 0.2, alt: 0.36, dive: 0.5, n: 4, bombs: 1 },
  c47: { make: c47, hum: 0.84, k: 0.0076, v: 0.3, alt: 0.44, n: 3 }, ju52: { make: ju52, hum: 0.78, k: 0.0076, v: 0.27, alt: 0.42, n: 3 }, // transports, for the airborne
  balloon: { make: () => balloon(26), k: 0.0118, v: 0, alt: 0.3, dive: 0, n: 1, bombs: 0, tied: true },
};
/** Troops who come down by parachute, and the phase in which they do. */
export const dropPhase = (unit, battle) => (unit.kind === 'air' && battle.year >= 1940 && !planeFor(unit, battle) ? unit.from ?? 0 : -1);
export const transportFor = (unit, battle) => (/^(german|axis)/i.test(unit.label) || /student|fallschirm/i.test(unit.label) ? 'ju52' : 'c47');
/** The aircraft of an 'air' unit, or null for airborne troops, who fight on foot. */
export function planeFor(unit, battle) {
  const t = unit.label || ''; if (unit.kind !== 'air') return null;
  if (/balloon/i.test(t)) return 'balloon';
  if (!/luftwaffe|aircraft|air force|bombers|flying corps|\braf\b|stuka/i.test(t)) return null;
  if (battle.year < 1930) return 'bristol';
  if (/republican/i.test(t)) return 'i16'; if (/condor|italian/i.test(t)) return 'he111'; if (/luftwaffe|stuka/i.test(t)) return 'ju87';
  return /bombers/i.test(t) ? 'b17' : 'p47';
}

// ---------- boats ----------
/** A ramped landing craft: plywood sides, steel ramp, the engine cover and wheel aft. */
function lcvp(paint, open) {
  const k = new Craft(), g = C(paint), d = g.clone().multiplyScalar(0.72), N = 12, L0 = -5.4, L1 = 4.9, top = (t) => 1.2 + 0.62 * t * t, at = (t) => lerp(L0, L1, t);
  const prof = [[L0, -0.85], ...Array.from({ length: N + 1 }, (_, i) => [at(i / N), top(i / N)]), [L1 - 0.1, -0.05], [2.4, -0.85]], plate = new THREE.ExtrudeGeometry(new THREE.Shape(prof.map(([z, y]) => new THREE.Vector2(z, y))), { depth: 0.13, bevelEnabled: false }).rotateY(-Math.PI / 2);
  mirror((s) => {
    k.add(plate.clone(), g, { x: s * 1.57 + 0.065 });
    for (let i = 0; i < N; i++) { const z0 = at(i / N), z1 = at((i + 1) / N), y0 = top(i / N), y1 = top((i + 1) / N); k.box(0.27, 0.09, Math.hypot(z1 - z0, y1 - y0) * 1.02, d, s * 1.59, (y0 + y1) / 2 + 0.03, (z0 + z1) / 2, -Math.atan2(y1 - y0, z1 - z0)); if (i % 2) k.box(0.06, y0 - 0.2, 0.09, d, s * 1.48, y0 / 2 + 0.12, z0); }
    k.box(0.1, 0.12, 9.6, d, s * 1.66, 0.55, -0.4);
  }); plate.dispose(); k.box(3.1, 0.1, L1 - L0, C('#5f5644'), 0, 0.1, (L0 + L1) / 2);
  k.box(3.24, 2.0, 0.12, g, 0, 0.25, L0).box(1.7, 0.85, 1.7, g, 0, 0.55, -4.1).box(1.5, 0.06, 1.5, d, 0, 1.0, -4.1).box(0.5, 1.0, 0.4, d, 1.05, 0.7, -3.4).add(new THREE.TorusGeometry(0.24, 0.03, 6, 16), DARK, { x: 1.05, y: 1.3, z: -3.6, rx: -0.5 });
  mirror((s) => k.add(new THREE.TorusGeometry(0.5, 0.1, 6, 18), C('#3a3c38'), { x: s * 1.05, y: 1.35, z: -4.9 }).rod([s * 1.05, 1.3, -4.9], [s * 1.05, 1.62, -4.6], 0.04, DARK)); // the gunners' tubs
  const H = 2.2, a = open ? 1.45 : -0.18, y0 = open ? 0.05 : -0.2, z0 = L1 + 0.05; // the ramp, hinged at its foot
  const cy = y0 + (Math.cos(a) * H) / 2, cz = z0 + (Math.sin(open ? a : -a) * H) / 2; k.box(2.9, H, 0.1, d, 0, cy, cz, open ? a : -a); for (const u of [-0.7, -0.25, 0.2, 0.65]) k.box(2.7, 0.06, 0.16, g, 0, cy + Math.cos(a) * u, cz + Math.sin(open ? a : -a) * u, open ? a : -a);
  return k;
}
/** A ship's cutter or longboat: clinker planking, thwarts, a rudder. */
function cutter(paint, inside) {
  const k = new Craft(), out = C(paint), inn = C(inside), L = 4.85, n = 18, m = 7, B = 1.3;
  const b = (t) => B * (1 - Math.abs(t) ** (t > 0 ? 2.6 : 3.4)) ** 0.62, sheer = (t) => 0.78 + (t > 0 ? 0.42 : 0.2) * t * t, keel = (t) => -0.62 + 0.5 * Math.max(0, Math.abs(t) - 0.55) ** 1.4 * 2.2;
  const shell = (q, col, flip) => mirror((s) => {
    const P = [], I = []; for (let i = 0; i <= n; i++) { const t = (i / n) * 2 - 1, w = Math.max(0.03, b(t * 0.999)) * q, y1 = sheer(t), y0 = keel(t) + (1 - q) * 1.2; for (let j = 0; j <= m; j++) { const f = (j / m) * (Math.PI / 2), step = ((j % 2) * 0.012); P.push(s * (w * Math.cos(f) ** 0.62 + step), y1 + (y0 - y1) * Math.sin(f) ** 1.15, t * L * (1 - (1 - q) * 0.4)); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, c = a + m + 1; if ((s > 0) !== flip) I.push(a, c, a + 1, a + 1, c, c + 1); else I.push(a, a + 1, c, a + 1, c + 1, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); k.add(g, (p) => (Math.floor(p[1] * 7) & 1 ? col : col.clone().multiplyScalar(0.9)));
  });
  shell(1, out, false); shell(0.93, inn, true);
  for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n) * 2 - 1, t0 = (i / n) * 2 - 1, t1 = ((i + 1) / n) * 2 - 1; mirror((s) => { const x0 = b(t0 * 0.999), x1 = b(t1 * 0.999); k.box(0.13, 0.08, Math.hypot((t1 - t0) * L, x1 - x0) * 1.06, inn, s * b(t), sheer(t) + 0.02, t * L, 0, s * Math.atan2(x1 - x0, (t1 - t0) * L)); }); }
  for (const z of [-3.2, -1.9, -0.6, 0.7, 2.0, 3.2]) k.box(b(z / L) * 1.85, 0.06, 0.26, inn, 0, 0.42, z); k.body([[4.3, 0.21, 0.15, 0.03], [2.4, 0.21, 0.98, 0.04], [-2.6, 0.21, 1.0, 0.04], [-4.4, 0.21, 0.2, 0.03]], inn, { seg: 10 }); // bottom boards, just above the water
  k.box(0.06, 1.3, 0.5, out, 0, 0.15, -4.98).box(0.05, 0.06, 0.9, inn, 0, 1.0, -4.6);
  return k;
}
const oars = (s) => { const k = new Craft(); for (const z of [-2.5, -1.2, 0.1, 1.4, 2.6]) k.rod([s * 0.35, 0.95, z + 0.1], [s * 3.5, -0.05, z - 0.25], 0.035, WOOD).box(0.75, 0.03, 0.17, WOOD, s * 3.75, -0.12, z - 0.28, 0, 0, s * -0.3); return k; };
export const BOAT_K = 0.0186; // a little under the men's own scale, so that a boatload keeps its formation's width
export const BOATS = {
  lcvp: { L: 11, cols: 3, rows: 4, dx: 0.0155, dz: 0.0265, z0: 0.052, drop: 0.0055, cap: 10, gap: 0.098, bow: 0.12 },
  cutter: { L: 9.7, cols: 2, rows: 5, dx: 0.0185, dz: 0.0262, z0: 0.052, drop: 0.0135, cap: 10, gap: 0.128, bow: 0.105, oars: true },
};
export const boatFor = (year) => (year >= 1942 ? 'lcvp' : 'cutter');

/** The instanced meshes of a board's aircraft and boats. */
export class CraftSet {
  constructor() {
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.08, side: THREE.FrontSide }); this.meshes = {}; this.objects = [];
    this.disc = new THREE.MeshBasicMaterial({ color: '#3a3a38', transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide });
  }
  mesh(key, geo, n, mat = this.mat) { const m = new THREE.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.frustumCulled = false; m.raycast = () => null; m.castShadow = m.receiveShadow = mat === this.mat; this.meshes[key] = m; this.objects.push(m); return m; }
  chutes(n, german) { this.mesh('chute', chute(german).done(0.0205), n); }
  plane(type, n, year) {
    const P = PLANES[type], { k, props } = P.make(year); this.mesh(type, k.done(P.k), n); if (!props.length) return;
    const b = new Craft(), r = props[0][3]; for (let i = 0; i < 3; i++) b.box(0.16, r, 0.05, DARK, Math.sin((i / 3) * 6.2832) * r * -0.5, Math.cos((i / 3) * 6.2832) * r * 0.5, 0, 0, 0, (i / 3) * 6.2832); b.body([[0.42, 0, 0.04, 0.04], [0.2, 0, 0.18, 0.18], [-0.1, 0, 0.24, 0.24]], STEEL, { seg: 12 });
    this.mesh(`${type}:prop`, b.done(P.k), n * props.length); this.mesh(`${type}:disc`, new THREE.CircleGeometry(r * P.k, 28), n * props.length, this.disc).castShadow = false; this.meshes[type].userData.props = props.map(([x, y, z]) => [x * P.k, y * P.k, z * P.k]);
  }
  boat(type, n, year) {
    if (type === 'lcvp') { this.mesh('lcvp', lcvp('#6d777a', false).done(BOAT_K), n); this.mesh('lcvp:open', lcvp('#6d777a', true).done(BOAT_K), n); return; }
    this.mesh('cutter', (year >= 1900 ? cutter('#70777b', '#8a7a5c') : cutter('#5d4329', '#7d6240')).done(BOAT_K), n); this.mesh('cutter:L', oars(1).done(BOAT_K), n); this.mesh('cutter:R', oars(-1).done(BOAT_K), n);
  }
  begin() { for (const m of this.objects) m.count = 0; }
  put(key, M) { const m = this.meshes[key]; if (m && m.count < m.instanceMatrix.count) m.setMatrixAt(m.count++, M); }
  end() { for (const m of this.objects) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; } }
  dispose() { for (const m of this.objects) { m.geometry.dispose(); m.dispose(); } this.mat.dispose(); this.disc.dispose(); }
}
