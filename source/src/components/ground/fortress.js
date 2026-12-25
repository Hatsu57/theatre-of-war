// Bastioned fortress (trace italienne) for sieges from the mid-16th century on, laid out with
// Vauban's "first system" construction on the outer polygon:
//   - perpendicular of 1/6 of the outer side, lines of defence from each salient through it;
//   - bastion faces 2/7 of the outer side along the lines of defence;
//   - flanks square to the curtain, ending on the opposite line of defence; curtain between them.
// Masonry scarps lean back 1 in 5 (the usual batter) under a stone cordon, with dressed blocks at the
// corners; above them an earth parapet with openings for the guns and a step for the musketeers. A ravelin
// stands in the ditch before every curtain; beyond the ditch the counterscarp, the covered way with its
// palisade, and the glacis. Everything is real scale in metres, laid in short lengths so that it follows the ground.
// The trace is the textbook one for the town's size, an illustration and not a survey of each place.
import * as THREE from 'three';
import { Mason, M } from '../landmarks/mason.js';
import { STYLE } from './fortifications.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const len = (a) => Math.hypot(a[0], a[1]);
const nrm = (a) => mul(a, 1 / (len(a) || 1));
/** Signed area (positive = counter-clockwise in x/z as seen from +y with z down the screen). */
function area(ring) {
  let s = 0;
  for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; s += a[0] * b[1] - b[0] * a[1]; }
  return s / 2;
}

/** Offsets a closed ring outwards by d (negative = inwards; a number or a per-vertex function), mitred. */
function offsetRing(ring, dist) {
  const n = ring.length, out = [];
  const sgn = area(ring) > 0 ? 1 : -1; // outward normal side for this winding
  for (let i = 0; i < n; i++) {
    const p = ring[(i + n - 1) % n], c = ring[i], q = ring[(i + 1) % n];
    const e1 = nrm(sub(c, p)), e2 = nrm(sub(q, c));
    const n1 = [e1[1] * sgn, -e1[0] * sgn], n2 = [e2[1] * sgn, -e2[0] * sgn];
    let m = nrm(add(n1, n2));
    const cos = m[0] * n1[0] + m[1] * n1[1];
    const d = typeof dist === 'function' ? dist(i) : dist;
    const k = d / Math.max(0.35, cos);
    out.push(add(c, mul(m, k)));
  }
  return out;
}

/** The lie of the land under a ring of works, evened out over a couple of bastions: { at(x, z), rough: how far the ground strays from it, m }. */
export function evened(points, H, reach = 170) {
  const g = points.map((p) => H(p[0], p[1]));
  const at = (x, z) => { let s = 0, w = 0; for (let i = 0; i < points.length; i++) { const d = (points[i][0] - x) ** 2 + (points[i][1] - z) ** 2, k = Math.exp(-d / (2 * reach * reach)) + 1e-9; s += g[i] * k; w += k; } return s / w; };
  let up = 0, down = 0; points.forEach((p, i) => { const e = g[i] - at(p[0], p[1]); up = Math.max(up, e); down = Math.max(down, -e); });
  return { at, up, rough: Math.max(up, down) };
}

/** Profile of a rampart from the crest of its wall inwards: distance, height over the wall top, and what covers the strip up to the next point. */
const PARAPET = [[0, 0, 'face'], [0, 0.95, 'turf'], [1.3, 2.05, 'turf'], [5.2, 2.25, 'revet'], [5.6, 0.78, 'worn'], [7.2, 0.72, 'worn'], [8.4, -0.1, 'path']];
const LOW = [0, 0.5, 0.58, 0.68, -0.1, -0.1, -0.1]; // the same strip where a gun fires through, its platform cut into the step
const BEHIND = [[12, -0.14, 'turf'], [26, -0.4, 'turf'], [40, null, null]]; // terreplein, and the slope down to the town
const BARE = { turf: 0, path: 0.75, worn: 1 };

/** Earth: world-space triangles with flat normals and how bare they are trodden. */
class Earth {
  constructor() { this.p = []; this.n = []; this.b = []; }
  get size() { return this.p.length; }
  quad(a, b, c, d, bare, up = [0, 1, 0]) { this.tri(a, b, c, bare, up); this.tri(a, c, d, bare, up); }
  tri(a, b, c, bare, up = [0, 1, 0]) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n); if (l < 1e-6) return;
    const f = n[0] * up[0] + n[1] * up[1] + n[2] * up[2] < 0 ? -1 : 1; n = n.map((q) => (q / l) * f);
    for (const q of f > 0 ? [a, b, c] : [a, c, b]) { this.p.push(...q); this.n.push(...n); this.b.push(bare); }
  }
  geometry() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aBare', new THREE.Float32BufferAttribute(this.b, 1)); g.computeBoundingSphere(); return g;
  }
}
/** A mason's face turned to look along n. */
function facing(k, a, b, c, d, n, mat, col) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
  const s = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
  return s >= 0 ? k.quad(a, b, c, d, mat, col) : k.quad(d, c, b, a, mat, col);
}
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const at3 = (p, y) => [p[0], y, p[1]];

/**
 * One closed line of rampart on `ring`. top(x, z): height of the wall top; o.open(i): edge without a parapet (a gorge),
 * o.guns(i): openings for guns on edge i, o.quoin(i): dressed corner at i, o.part(i): which [Mason, Earth] edge i goes to.
 */
function rampart(ring, H, top, S, o) {
  const n = ring.length, sg = area(ring) > 0 ? 1 : -1, lean = (p) => (top(...p) - H(...p) + 3) * 0.2, crest = offsetRing(ring, (i) => -lean(ring[i]));
  const prof = o.behind ? [...PARAPET, ...BEHIND] : PARAPET, rings = prof.map(([d]) => (d ? offsetRing(crest, -d) : crest)), cord = offsetRing(crest, 0.3), guns = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, [K, E] = o.part(i), e = nrm(sub(ring[j], ring[i])), L = len(sub(ring[j], ring[i])), nx = e[1] * sg, nz = -e[0] * sg, N = [nx, 0.2, nz], open = o.open?.(i);
    const m = Math.max(1, Math.ceil(L / 9)), cut = Array.from({ length: m + 1 }, (_, q) => q / m), g = open ? 0 : o.guns?.(i) || 0, slots = [];
    for (let q = 0; q < g; q++) { const t = (q + 0.5) / g, w = 0.95 / L; slots.push([t - w, t + w]); }
    const ts = [...cut.filter((t) => !slots.some(([a, b]) => t > a - 1e-3 && t < b + 1e-3)), ...slots.flat()].sort((a, b) => a - b);
    const P = (r, t) => mix(rings[r][i], rings[r][j], t), Y = (r, t, low) => { const p = P(r, t), y = prof[r][1]; return at3(p, y === null ? H(...p) + 0.15 : top(...p) + (r > 6 ? y : open ? (r ? -0.1 : 0) : low ? LOW[r] : y)); };
    for (let q = 0; q < ts.length - 1; q++) {
      const t0 = ts[q], t1 = ts[q + 1], low = slots.some(([a]) => Math.abs(a - t0) < 1e-6);
      const b0 = mix(ring[i], ring[j], t0), b1 = mix(ring[i], ring[j], t1), c0 = P(0, t0), c1 = P(0, t1), h0 = H(...b0), h1 = H(...b1), y0 = top(...c0), y1 = top(...c1);
      // the scarp: a footing of dressed stone, then brick or stone up to the cordon
      const F = (b, c, h, y, s) => at3(mix(b, c, s), h - 3 + (y - h + 3) * s), f0 = Math.min(0.5, 4 / (y0 - h0 + 3)), f1 = Math.min(0.5, 4 / (y1 - h1 + 3)), out = (p, k) => [p[0] + nx * k, p[1], p[2] + nz * k];
      facing(K, out(F(b0, c0, h0, y0, 0), 0.12), out(F(b1, c1, h1, y1, 0), 0.12), out(F(b1, c1, h1, y1, f1), 0.12), out(F(b0, c0, h0, y0, f0), 0.12), N, M.ashlar, S.ash);
      facing(K, out(F(b0, c0, h0, y0, f0), 0.12), out(F(b1, c1, h1, y1, f1), 0.12), F(b1, c1, h1, y1, f1), F(b0, c0, h0, y0, f0), [0, 1, 0], M.ashlar, S.ash);
      facing(K, F(b0, c0, h0, y0, f0), F(b1, c1, h1, y1, f1), at3(c1, y1), at3(c0, y0), N, S.wall, S.tone);
      { // cordon
        const k0 = mix(cord[i], cord[j], t0), k1 = mix(cord[i], cord[j], t1), a = [c0, k0, k0, c0], b = [c1, k1, k1, c1], dy = [-0.42, -0.3, -0.04, 0.1], nn = [[nx, -1, nz], [nx, 0, nz], [nx, 2, nz]];
        for (let r = 0; r < 3; r++) facing(K, at3(a[r], y0 + dy[r]), at3(b[r], y1 + dy[r]), at3(b[r + 1], y1 + dy[r + 1]), at3(a[r + 1], y0 + dy[r + 1]), nn[r], M.ashlar, S.ash);
      }
      for (let r = 0; r < prof.length - 1; r++) {
        const kind = prof[r][2], A = Y(r, t0, low), B = Y(r, t1, low), C = Y(r + 1, t1, low), D = Y(r + 1, t0, low);
        if (kind === 'face') { if (!open) facing(K, A, B, C, D, [nx, 0, nz], S.wall, S.tone); } else if (kind === 'revet') { if (!open) facing(K, A, B, C, D, [-nx, 0, -nz], S.wall, S.tone); else E.quad(A, B, C, D, 1); } else if (low && r < 3) facing(K, A, B, C, D, [0, 1, 0], M.ashlar, S.pave); else E.quad(A, B, C, D, open && r < 6 ? 0.2 : BARE[kind]);
      }
      if (low) { // cheeks of the opening, and the gun's place behind it
        for (const [t, s] of [[t0, 1], [t1, -1]]) for (let r = 0; r < 6; r++) facing(K, Y(r, t, true), Y(r + 1, t, true), Y(r + 1, t, false), Y(r, t, false), [e[0] * s, 0, e[1] * s], S.wall, S.tone);
        const t = (t0 + t1) / 2, p = mix(mix(rings[6][i], rings[6][j], t), mix(rings[4][i], rings[4][j], t), 0.3); guns.push({ x: p[0], z: p[1], nx, nz, y: top(...p) - 0.1, edge: i });
      }
    }
    // Where a parapet stops at a gorge its end is walled.
    for (const [t, s, k] of [[0, -1, (i + n - 1) % n], [1, 1, j]]) if (!open && o.open?.(k)) for (let r = 0; r < 6; r++) { const a = Y(r, t), b = Y(r + 1, t), lo = (p) => [p[0], top(p[0], p[2]) - 0.1, p[2]]; facing(K, lo(a), lo(b), b, a, [e[0] * s, 0, e[1] * s], S.wall, S.tone); }
    // Dressed blocks up both sides of a salient corner, long and short by turns.
    for (const [c, dir, far] of [[i, 1, j], [j, -1, i]]) if (o.quoin(c)) {
      const b = ring[c], cr = crest[c], h = H(...b), y = top(...cr), rows = Math.max(4, Math.round((y - h + 1) / 0.52)), D = nrm(sub(ring[far], b));
      for (let r = 0; r < rows; r++) {
        const w = (r + (dir > 0 ? 0 : 1)) % 2 ? 1.35 : 0.8, ya = h - 1 + ((y - h + 1) * r) / rows, yb = h - 1 + ((y - h + 1) * (r + 1)) / rows - 0.02, G = (yy, d) => { const p = mix(b, cr, (yy - h + 3) / (y - h + 3)); return [p[0] + D[0] * d + nx * 0.07, yy, p[1] + D[1] * d + nz * 0.07]; };
        facing(K, G(ya, -0.05), G(ya, w), G(yb, w), G(yb, -0.05), N, M.ashlar, S.ash);
      }
    }
  }
  return { crest, guns, floor: offsetRing(crest, -8.4), lean };
}

/** Sentry box corbelled out over a salient. */
function sentryBox(k, S, x, y, z, yaw) {
  k.at(x, y, z, yaw, () => {
    k.lathe([[0.12, -2.1], [0.5, -1.3], [1.12, -0.25], [1.2, 0.05], [1.06, 0.1]], 0, 0, 0, M.ashlar, S.ash, { seg: 14 }).lathe([[1.0, 0.1], [1.0, 2.35]], 0, 0, 0, S.wall, S.tone, { seg: 14 });
    k.lathe([[1.0, 2.3], [1.2, 2.42], [1.2, 2.55], [1.0, 2.95], [0.62, 3.45], [0.12, 3.75], [0.12, 3.9]], 0, 0, 0, M.ashlar, S.ash, { seg: 14 }).lathe([[0.02, 3.88], [0.2, 4.02], [0.2, 4.16], [0, 4.3]], 0, 0, 0, M.ashlar, S.ash, { seg: 8 });
    for (const a of [0, 0.9, -0.9]) k.at(0, 0, 0, a, () => k.box(0, 1.15, 0.97, 0.16, 0.72, 0.08, M.plain, '#15110d'));
    k.at(0, 0, 0, Math.PI, () => k.box(0, 0.1, 0.95, 0.74, 1.85, 0.1, M.plain, '#15110d'));
  });
}
/** Town gate: a dressed front standing out from the curtain, the leaves shut. */
function townGate(k, S, x, y, z, yaw, h) {
  const w = 9.6, t = h - 1.1;
  k.at(x, y, z, yaw, () => {
    k.at(0, 0, 0.45, 0, () => k.wall(w, -3, t, M.ashlar, S.ash, [{ y: 0.05, w: 3.7, h: 3.1, n: 1, arch: 1, d: 1.0, glass: M.timber, glassCol: '#4b3524', frame: S.ash }]));
    k.quad([w / 2, -3, 0.45], [w / 2, -3, -4], [w / 2, t, -4], [w / 2, t, 0.45], M.ashlar, S.ash).quad([-w / 2, -3, -4], [-w / 2, -3, 0.45], [-w / 2, t, 0.45], [-w / 2, t, -4], M.ashlar, S.ash).quad([-w / 2, t, 0.45], [w / 2, t, 0.45], [w / 2, t, -4], [-w / 2, t, -4], M.ashlar, S.pave);
    for (const s of [-1, 1]) for (const p of [2.75, 4.3]) { k.box(s * p, -1, 0.6, 0.72, 1.7, 0.4, M.ashlar, S.ash); k.box(s * p, 0.7, 0.56, 0.56, t - 2.3, 0.26, M.ashlar, S.ash); k.box(s * p, t - 1.6, 0.6, 0.76, 0.3, 0.42, M.ashlar, S.ash); }
    k.box(0, t - 1.3, 0.62, w + 0.3, 0.5, 0.5, M.ashlar, S.ash).box(0, t - 0.8, 0.78, w + 0.7, 0.32, 0.9, M.ashlar, S.ash).box(0, 5.35, 0.55, 1.5, 1.0, 0.24, M.ashlar, S.ash);
    k.gable(0, t - 0.48, -0.1, w + 0.3, 2.2, 1.9, M.tile, '#7a4a3a', M.ashlar, S.ash, 0.25);
    for (let q = -3; q <= 3; q++) k.box(q * 0.5, 0.05, -0.5, 0.09, 4.6 - Math.abs(q) * 0.22, 0.06, M.plain, '#2b2520'); // iron straps on the leaves
  });
}

/**
 * Builds the works. `vertices`: the outer polygon (bastion salients), any winding. H(x, z): ground height.
 * Returns parts: [{ masonry, earth }] by front, the scarp ring (the main line, for the men and the town's limit),
 * top(x, z), post(x, z): how far behind the scarp the men stand, outer: the foot of the glacis, sheets for solids.js, guns.
 */
export function bastionWorks(vertices, H, { height = 9, ditch = 34, style = 'works', gates = 3, palisade = () => true } = {}) {
  let V = vertices.slice(); const S = STYLE[style];
  if (area(V) < 0) V.reverse(); // counter-clockwise: interior on the left of each side
  const K = V.length, scarp = [], ravelins = [], part = V.map(() => [new Mason(1), new Earth()]), sheets = [], guns = [];
  for (let i = 0; i < K; i++) {
    const A = V[i], B = V[(i + 1) % K], W = len(sub(B, A)), ux = nrm(sub(B, A)), uy = [-ux[1], ux[0]]; // uy points inwards (left of A→B)
    const L = (x, y) => add(A, add(mul(ux, x), mul(uy, y))), perp = W / 6, Fa = mul(nrm([W / 2, perp]), (2 * W) / 7);
    // Flank end on the opposite line of defence (from B through the perpendicular's foot), square to the curtain.
    const Ca = [Fa[0], ((W - Fa[0]) * perp) / (W / 2)], Cb = [W - Fa[0], Ca[1]], Fb = [W - Fa[0], Fa[1]];
    scarp.push(L(0, 0), L(...Fa), L(...Ca), L(...Cb), L(...Fb));
    // Ravelin before the curtain: salient beyond the outer side, gorge on the curtain's ditch.
    const rg = Ca[1] - ditch - 4; ravelins.push([L(W / 2 + W * 0.2, rg), L(W / 2, -W * 0.15), L(W / 2 - W * 0.2, rg)]);
  }
  // The wall top follows the evened ground, so that a town on a slope is not walled to one level.
  const line = evened(scarp.flatMap((p, i) => [p, mix(p, scarp[(i + 1) % scarp.length], 0.5)]), H), rise = height + Math.min(4, line.up), top = (x, z) => line.at(x, z) + rise;
  const main = rampart(scarp, H, top, S, { behind: true, part: (i) => part[Math.floor(i / 5)], quoin: (c) => [0, 1, 4].includes(c % 5), guns: (i) => { const L = len(sub(scarp[(i + 1) % scarp.length], scarp[i])); return i % 5 === 2 ? 0 : Math.max(1, Math.floor(L / 24)); } });
  guns.push(...main.guns.map((g) => ({ ...g, front: Math.floor(g.edge / 5) })));
  const every = Math.max(1, Math.round(K / gates));
  for (let i = 0; i < K; i++) {
    const [k] = part[i], A = main.crest[i * 5], p = scarp[(i * 5 + scarp.length - 1) % scarp.length], q = scarp[i * 5 + 1], o = nrm(sub(scarp[i * 5], mix(p, q, 0.5)));
    sentryBox(k, S, A[0] + o[0] * 0.35, top(...A), A[1] + o[1] * 0.35, Math.atan2(o[0], o[1]));
    if (i % every === 0) { const a = scarp[i * 5 + 2], b = scarp[i * 5 + 3], e = nrm(sub(b, a)), m = mix(a, b, 0.5), y = H(...m); townGate(k, S, ...at3(m, y), Math.atan2(e[1], -e[0]), top(...m) - y); }
    // Ravelin: lower, open towards the town.
    let R = ravelins[i]; if (area(R) < 0) R = R.slice().reverse();
    let g = -1e9; for (const c of R) g = Math.max(g, H(...c)); const rt = g + height * 0.62, flat = () => rt, r = rampart(R, H, flat, S, { part: () => part[i], open: (e) => e === 2, quoin: () => true, guns: (e) => (e === 2 ? 0 : 2) });
    part[i][1].tri(...r.floor.map((c) => at3(c, rt - 0.1)), 0.15); guns.push(...r.guns.map((c) => ({ ...c, front: i, ravelin: true })));
    for (let e = 0; e < 3; e++) { const a = R[e], b = R[(e + 1) % 3]; sheets.push([...a, ...b, 0.5, [H(...a) - 6, H(...b) - 6], [rt - 0.6, rt - 0.6]]); }
  }
  // Counterscarp, covered way with its firing step and palisade, and the glacis round bastions and ravelins together.
  const outerLine = V.flatMap((v, i) => [v, ravelins[i][1]]), cs = offsetRing(outerLine, ditch), way = [[0, 2.4, 'path'], [2.5, 2.42, 'worn'], [6.6, 2.45, 'path'], [7.4, 2.95, 'path'], [8.8, 2.95, 'worn'], [9.3, 4.0, 'turf'], [26, 2.7, 'turf'], [62, -0.35, null]], wr = way.map(([d]) => (d ? offsetRing(cs, d) : cs));
  for (let i = 0; i < cs.length; i++) {
    const j = (i + 1) % cs.length, f = Math.floor(i / 2), [k, E] = part[f], a = cs[i], b = cs[j], e = nrm(sub(b, a)), L = len(sub(b, a)), nx = e[1], nz = -e[0], m = Math.max(1, Math.ceil(L / 9)); // the ring runs counter-clockwise: (nx, nz) points to the field
    for (let q = 0; q < m; q++) {
      const t0 = q / m, t1 = (q + 1) / m, P = (r, t) => { const p = mix(wr[r][i], wr[r][j], t); return at3(p, H(...p) + way[r][1]); }, A = P(0, t0), B = P(0, t1), dn = (p, y) => [p[0], p[1] - 2.4 + y, p[2]], inw = (p, d, y = 0) => [p[0] - nx * d, p[1] + y, p[2] - nz * d], N = [-nx, 0, -nz];
      facing(k, dn(A, -2), dn(B, -2), dn(B, 2.12), dn(A, 2.12), N, S.wall, S.tone);
      facing(k, inw(A, 0.12, -0.28), inw(B, 0.12, -0.28), inw(B, 0.12, 0.03), inw(A, 0.12, 0.03), N, M.ashlar, S.ash);
      facing(k, inw(A, 0.12, 0.03), inw(B, 0.12, 0.03), inw(B, -0.5, 0.03), inw(A, -0.5, 0.03), [0, 1, 0], M.ashlar, S.ash);
      for (let r = 0; r < way.length - 1; r++) E.quad(P(r, t0), P(r, t1), P(r + 1, t1), P(r + 1, t0), BARE[way[r][2]]);
    }
    if (palisade(f)) { // stakes along the foot of the firing step
      const at = (t) => { const p = mix(mix(wr[3][i], wr[3][j], t), mix(wr[2][i], wr[2][j], t), 0.3); return at3(p, H(...p) + 2.4); }, c = Math.max(1, Math.round(L / 0.42));
      for (let q = 0; q < c; q++) {
        const p = at((q + 0.5) / c), h = 1.95 + 0.22 * Math.abs(Math.sin(q * 12.9898 + i)), w = 0.15, y = p[1], g = (s, u, d) => [p[0] + e[0] * s + nx * d, y + u, p[2] + e[1] * s + nz * d], col = q % 3 ? '#6b5641' : '#5a4836';
        for (const d of [0.09, -0.09]) { const v = [g(-w, -0.3, d), g(w, -0.3, d), g(w, h, d), g(-w, h, d)]; facing(k, ...v, [nx * d, 0, nz * d], M.timber, col); const pt = g(0, h + 0.3, 0); if (d > 0) k.tri(v[2], v[3], pt, M.timber, col).tri(v[3], v[2], pt, M.timber, col); }
      }
    }
    // A ramp from the ditch up to the covered way, in the middle of each side: the only way out of the ditch.
    const mid = 0.5, w = 4.5 / L, r0 = mix(a, b, mid - (2.4 * w)), r1 = mix(a, b, mid), r2 = mix(a, b, mid + w), D = 3.4, off = (p, d) => [p[0] - nx * d, p[1] - nz * d], yl = (p) => H(...p) + 2.42;
    const pt = (p, d, y) => at3(off(p, d), y), g0 = H(...r0) - 0.2, y1 = yl(r1), y2 = yl(r2);
    E.quad(pt(r0, 0.13, g0), pt(r1, 0.13, y1), pt(r1, D, y1), pt(r0, D, g0), 1); E.quad(pt(r1, 0.13, y1), pt(r2, 0.13, y2), pt(r2, D, y2), pt(r1, D, y1), 1);
    facing(k, pt(r0, D, g0 - 1), pt(r1, D, H(...r1) - 1), pt(r1, D, y1), pt(r0, D, g0), [-nx, 0, -nz], S.wall, S.tone); facing(k, pt(r1, D, H(...r1) - 1), pt(r2, D, H(...r2) - 1), pt(r2, D, y2), pt(r1, D, y1), [-nx, 0, -nz], S.wall, S.tone);
    facing(k, pt(r2, D, H(...r2) - 1), pt(r2, 0, H(...r2) - 1), pt(r2, 0, y2), pt(r2, D, y2), [e[0], 0, e[1]], S.wall, S.tone);
    const wall = (p, q, d) => sheets.push([...off(p, d), ...off(q, d), 0.25, [H(...p) - 3, H(...q) - 3], [H(...p) + 2.3, H(...q) + 2.3]]);
    wall(a, r1, 0); wall(r2, b, 0); wall(r1, r2, D); { const p = off(r2, D); sheets.push([...p, ...r2, 0.25, [y2 - 4, y2 - 4], [y2 - 0.1, y2 - 0.1]]); }
  }
  return {
    parts: part.map(([k, e]) => ({ masonry: k.geometry(), earth: e.geometry() })), scarp, top, post: (x, z) => (top(x, z) - H(x, z) + 3) * 0.2 + 6.3, outer: wr[wr.length - 1], sheets, guns,
    fronts: V.map((a, i) => ({ a, b: V[(i + 1) % K], r: ravelins[i][1] })),
  };
}
