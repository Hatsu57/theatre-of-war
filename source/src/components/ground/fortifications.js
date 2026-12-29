// Town walls in the ground view, modelled piece by piece in metres and set along their line: lengths of curtain
// with plinth, cornice, wall-walk, coped battlements and loopholes; towers with their chambers, windows and
// terraces; gates one can walk through; stairs up to the walk. Constantinople's land front has its whole depth:
// the great inner wall with its 15 to 20 m towers, the terrace, the outer wall with its arched chambers and lesser
// towers, the outer terrace, and the moat between masonry banks behind a crenellated breastwork.
// Measures follow the usual descriptions (inner wall 12 m high and about 5 m thick, outer wall 8.5 m and 2 m, moat
// about 20 m wide); the exact place of each tower and stair is an illustration, not a survey.
import * as THREE from 'three';
import { Mason, M } from '../landmarks/mason.js';
import { ViewSet } from './view.js';

const TAU = Math.PI * 2;
function rng(seed) { let s = (seed * 9301 + 49297) >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Mason with worn edges. level 0: close to, 1: middle distance, 2: far. */
class Fort extends Mason {
  constructor(level, seed = 1) { super(level === 0 ? 1 : 0); this.lv = level; this.r = rng(seed); }
  /** A dressed block with worn, slightly uneven arrises. */
  block(x, y, z, w, h, d, mat, col, b = 0.04, j = 0.012, top = mat, topCol = col) {
    if (this.lv) return this.box(x, y, z, w, h, d, mat, col, top, topCol);
    const q = () => (this.r() - 0.5) * 2 * j, a = w / 2, e = d / 2, c = Math.min(b, a * 0.4, e * 0.4), ring = (i, y0) => [[-a + i + c, e - i], [a - i - c, e - i], [a - i, e - i - c], [a - i, -e + i + c], [a - i - c, -e + i], [-a + i + c, -e + i], [-a + i, -e + i + c], [-a + i, e - i - c]].map(([p, r]) => [x + p + q(), z + r + q()]);
    const lo = ring(0), hi = lo.map(([p, r]) => [p + q() * 0.5, r + q() * 0.5]), tp = hi.map(([p, r]) => [x + (p - x) * (1 - c / a), z + (r - z) * (1 - c / e)]);
    return this.loft(lo, y, hi, y + h - c, mat, col, false).loft(hi, y + h - c, tp, y + h, top, topCol);
  }
  /** Box with its underside, for whatever overhangs. */
  slab(x, y, z, w, h, d, mat, col, top, tc) { const a = w / 2, e = d / 2; if (this.lv < 2) this.quad([x - a, y, z - e], [x + a, y, z - e], [x + a, y, z + e], [x - a, y, z + e], mat, col); return this.box(x, y, z, w, h, d, mat, col, top, tc); }
  /** Coping with a pitched back, ridge along x. */
  coping(x, y, z, w, d, h, rise, mat, col) {
    const a = w / 2, e = d / 2, j = this.lv ? 0 : (this.r() - 0.5) * 0.02; this.slab(x, y, z, w, h, d, mat, col);
    const A = [x - a, y + h, z + e], B = [x + a, y + h, z + e], C = [x + a, y + h, z - e], D = [x - a, y + h, z - e], R0 = [x - a * 0.86, y + h + rise + j, z], R1 = [x + a * 0.86, y + h + rise - j, z];
    return this.quad(A, B, R1, R0, mat, col).quad(C, D, R0, R1, mat, col).tri(B, C, R1, mat, col).tri(D, A, R0, mat, col);
  }
  /** One merlon standing at the outer edge, with its cap and, on some, a loophole. */
  merlon(x, y, z, w, h, d, S, slit = false) {
    this.block(x, y, z, w, h, d, S.wall, S.tone, 0.05, 0.018);
    if (this.lv < 2) this.coping(x, y + h, z, w + 0.14, d + 0.16, 0.1, 0.2, M.ashlar, S.ash); else return this;
    if (slit) for (const s of [1, -1]) this.at(x, y, z + s * (d / 2 + 0.012), s > 0 ? 0 : Math.PI, () => this.quad([-0.06, h * 0.12, 0], [0.06, h * 0.12, 0], [0.06, h * 0.72, 0], [-0.06, h * 0.72, 0], M.plain, '#17130f'));
    return this;
  }
  /** Parapet and battlements along x from -L/2 to L/2 at height y, outer face at z; n merlons. */
  battlement(L, y, z, n, S, { sill = 0.85, up = 1.15, t = 0.6, first = 0 } = {}) {
    const p = L / n, w = p * 0.56, zc = z - t / 2;
    this.quad([-L / 2, y, z], [L / 2, y, z], [L / 2, y + sill, z], [-L / 2, y + sill, z], S.wall, S.tone).quad([L / 2, y, z - t], [-L / 2, y, z - t], [-L / 2, y + sill, z - t], [L / 2, y + sill, z - t], S.wall, S.tone);
    if (this.lv < 2) this.slab(0, y + sill - 0.02, zc, L, 0.12, t + 0.12, M.ashlar, S.ash); else this.quad([-L / 2, y + sill, z], [L / 2, y + sill, z], [L / 2, y + sill, z - t], [-L / 2, y + sill, z - t], M.ashlar, S.ash);
    for (let i = 0; i < n; i++) { const h = up * (this.lv ? 1 : 0.94 + 0.1 * this.r()); this.merlon(-L / 2 + (i + 0.5) * p, y + sill + (this.lv < 2 ? 0.1 : 0), zc, w, h, t, S, (i + first) % 2 === 1); }
    return this;
  }
  /** Moulded course projecting from a face at z. */
  course(L, y, z, h, out, col, x = 0) { if (this.lv > 1) return this; this.slab(x, y, z + out / 2 - 0.1, L, h, out + 0.2, M.ashlar, col); return this; }
  /** Curved or uneven skin: f(i, j) → [x, y, z], i along 0..nu, j 0..nv, smooth normals. uv(p) in metres. */
  skin(nu, nv, f, mat, col, flip = false) {
    const P = [], e = this.mx.elements; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i, j));
    const at = (i, j) => P[Math.max(0, Math.min(nv, j)) * (nu + 1) + Math.max(0, Math.min(nu, i))], k = this._col(col), N = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = at(i - 1, j), b = at(i + 1, j), c = at(i, j - 1), d = at(i, j + 1), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map((q) => (flip ? -q : q) / l); N.push(n); }
    const put = (i, j) => { const o = j * (nu + 1) + i, p = P[o], n = N[o], w = this._v(...p); this.p.push(...w); this.n.push(e[0] * n[0] + e[8] * n[2], n[1], e[2] * n[0] + e[10] * n[2]); this.u.push(p[0], p[2] - p[1]); this.c.push(...k); this.m.push(mat); };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) for (const [a, b] of flip ? [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]] : [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) put(i + a, j + b);
    return this;
  }
}

/** Masonry of a place. banded: Constantinople's courses of stone and brick. */
export const STYLE = {
  theo: { wall: M.banded, tone: '#a99b89', ash: '#b9b2a4', brick: '#b08f7c', pave: '#a39b8c' },
  galata: { wall: M.banded, tone: '#b0a592', ash: '#b9b2a4', brick: '#b08f7c', pave: '#a39b8c' },
  stone: { wall: M.stone, tone: '#b8ae9c', ash: '#bfb6a4', brick: '#a5735a', pave: '#a39b8c' },
  south: { wall: M.stone, tone: '#cfbb92', ash: '#d6c6a0', brick: '#b08a62', pave: '#bba981' },
  mud: { wall: M.plaster, tone: '#b8996f', ash: '#a98c64', brick: '#a98c64', pave: '#b39870' },
  works: { wall: M.brick, tone: '#a3816f', ash: '#c2bbac', brick: '#a3816f', pave: '#a39b8c' }, // weathered brick of the bastions, dressed stone at the corners
  brick: { wall: M.brick, tone: '#a8715a', ash: '#b9b2a4', brick: '#a5735a', pave: '#a39b8c' },
};
const DARK = '#15110d';

/** A length of curtain, x along, +z outward, origin on its centre line at ground level. */
function curtain(k, S, { L, H, T, n = 3, arches = false }, seed = 0) {
  const z = T / 2, base = 5.5, hi = k.lv === 0;
  if (k.lv < 2) { k.at(0, 0, z + 0.14, 0, () => k.wall(L, -base, 0.75, M.ashlar, S.ash)); k.quad([-L / 2, 0.75, z + 0.14], [L / 2, 0.75, z + 0.14], [L / 2, 0.92, z], [-L / 2, 0.92, z], M.ashlar, S.ash); }
  const hole = (y, m, o = {}) => ({ y, w: 0.15, h: 0.17, n: m, arch: 0, d: 0.3, glass: M.plain, glassCol: DARK, ...o });
  k.at(0, 0, z, 0, () => k.wall(L, k.lv < 2 ? 0.9 : -base, H, S.wall, S.tone, !hi ? [] : arches ? [{ y: 2.0, w: 0.16, h: 1.0, n: 1, arch: 0, d: 0.7, glass: M.plain, glassCol: DARK, frame: S.ash }, hole(5.6, 3)] : [hole(3.4 + (seed % 3) * 0.3, 3), hole(7.5 + (seed % 2) * 0.4, 2)]));
  k.course(L, H - 0.12, z, 0.24, 0.2, S.ash);
  k.battlement(L, H, z, n, S, { first: seed, sill: 0.85, up: 1.15, t: T > 3 ? 0.65 : 0.5 });
  // the walk, a low kerb behind it, and the inner face
  k.quad([-L / 2, H, z], [L / 2, H, z], [L / 2, H, -z], [-L / 2, H, -z], M.ashlar, S.pave);
  if (hi && T > 3) for (let i = 0; i < 4; i++) k.block(-L / 2 + (i + 0.5) * (L / 4), H - 0.05, -z + 0.2, L / 4 - 0.02, 0.36 + 0.1 * k.r(), 0.4, M.ashlar, S.ash, 0.05, 0.02);
  k.at(0, 0, -z, Math.PI, () => k.wall(L, -base, H, S.wall, S.tone, arches ? [{ y: 0.05, w: Math.min(4.6, L * 0.64), h: 2.7, n: 1, arch: 1, d: 1.05, glass: S.wall, glassCol: '#6d6458', frame: S.brick }] : hi ? [hole(4.4, 2), hole(8.3, 3)] : []));
  k.course(L, H - 0.22, -z - 0.0, 0.2, 0, S.ash);
  if (k.lv < 2) { // the rubble core between the two faces: no daylight through the joints
    const a = L / 2 + 0.12, f = z - 0.76, b = Math.min(f - 0.02, -z + (arches ? 1.1 : 0.36));
    k.quad([-a, -base, f], [a, -base, f], [a, H - 0.03, f], [-a, H - 0.03, f], S.wall, '#6d6458').quad([a, -base, b], [-a, -base, b], [-a, H - 0.03, b], [a, H - 0.03, b], S.wall, '#6d6458');
  }
}

/** Courses and battlements round a square tower top. */
function towerTop(k, S, w, d, zc, h) {
  if (k.lv < 2) { k.slab(0, h - 0.55, zc, w + 0.36, 0.22, d + 0.36, M.ashlar, S.ash); k.slab(0, h - 0.33, zc, w + 0.62, 0.33, d + 0.62, M.ashlar, S.ash); }
  k.quad([-w / 2, h, zc + d / 2], [w / 2, h, zc + d / 2], [w / 2, h, zc - d / 2], [-w / 2, h, zc - d / 2], M.ashlar, S.pave);
  const nx = Math.max(2, Math.round(w / 2.35)), nz = Math.max(2, Math.round(d / 2.35)), o = { sill: 0.8, up: 1.15, t: 0.6 };
  for (const [a, L, n] of [[0, w, nx], [Math.PI, w, nx], [Math.PI / 2, d, nz], [-Math.PI / 2, d, nz]]) k.at(0, 0, zc, a, () => k.battlement(L + 0.3, h, (a === 0 || a === Math.PI ? d : w) / 2 + 0.15, n, S, o));
}

/** Square tower. Its back stands clear of the inner edge of the wall-walk, so the walk passes behind it. */
function squareTower(k, S, { w, d, H, T, h, win = 3, side = 2, roof = null }) {
  const z1 = T / 2 + d, z0 = T > 3 ? -0.55 : -T / 2 - 0.02, D = z1 - z0, zc = (z0 + z1) / 2, up = H + 0.9, b = 6;
  const W = (n) => [{ y: up, w: 1.0, h: 1.55, n, arch: 1, d: 0.95, glass: M.plain, glassCol: DARK, frame: S.brick }, ...(k.lv ? [] : [{ y: H * 0.5, w: 0.2, h: 1.1, n: Math.max(1, n - 1), arch: 0, d: 0.7, glass: M.plain, glassCol: DARK, frame: S.ash }])];
  if (k.lv < 2) k.loft([[-w / 2 - 0.3, z1 + 0.3], [w / 2 + 0.3, z1 + 0.3], [w / 2 + 0.3, z0], [-w / 2 - 0.3, z0]], -b, [[-w / 2 - 0.3, z1 + 0.3], [w / 2 + 0.3, z1 + 0.3], [w / 2 + 0.3, z0], [-w / 2 - 0.3, z0]], 1.1, M.ashlar, S.ash, false).loft([[-w / 2 - 0.3, z1 + 0.3], [w / 2 + 0.3, z1 + 0.3], [w / 2 + 0.3, z0], [-w / 2 - 0.3, z0]], 1.1, [[-w / 2, z1], [w / 2, z1], [w / 2, z0], [-w / 2, z0]], 1.35, M.ashlar, S.ash, false);
  const y0 = k.lv < 2 ? 1.3 : -b;
  k.at(0, 0, z1, 0, () => k.wall(w, y0, h, S.wall, S.tone, W(win))).at(w / 2, 0, zc, Math.PI / 2, () => k.wall(D, y0, h, S.wall, S.tone, W(side))).at(-w / 2, 0, zc, -Math.PI / 2, () => k.wall(D, y0, h, S.wall, S.tone, W(side)));
  k.at(0, 0, z0, Math.PI, () => k.wall(w, -b, h, S.wall, S.tone, [{ y: H, w: 1.15, h: 1.75, n: 1, arch: 1, d: 0.9, glass: M.timber, glassCol: '#5b4028', frame: S.brick }]));
  if (k.lv < 2) { k.course(w + 0.04, H + 0.25, z1, 0.2, 0.14, S.ash); for (const s of [-1, 1]) k.at(s * w / 2, 0, zc, (s * Math.PI) / 2, () => k.course(D, H + 0.25, 0, 0.2, 0.14, S.ash)); }
  if (k.lv < 2) k.box(0, -b, zc, w - 2.1, h + b - 0.04, D - 2.1, S.wall, '#6d6458'); // solid within, behind the chambers
  towerTop(k, S, w, D, zc, h); if (roof) k.hip(0, h + 1.5, zc, w - 0.4, D - 0.4, w * 0.75, M.tile, roof, 0.9);
}

/** Tower standing free at the end of a line of wall or where two lines meet, alike on all four sides. */
function cornerTower(k, S, { w, h, H }) {
  const W = [{ y: H + 0.9, w: 1.0, h: 1.55, n: 2, arch: 1, d: 0.95, glass: M.plain, glassCol: DARK, frame: S.brick }];
  if (k.lv < 2) { k.box(0, -6, 0, w - 2.1, h + 5.96, w - 2.1, S.wall, '#6d6458'); k.box(0, -6, 0, w + 0.6, 7, w + 0.6, M.ashlar, S.ash); }
  for (let i = 0; i < 4; i++) k.at(0, 0, 0, (i * Math.PI) / 2, () => k.at(0, 0, w / 2, 0, () => { k.wall(w, k.lv < 2 ? 0.9 : -6, h, S.wall, S.tone, W); k.course(w + 0.04, H + 0.25, 0, 0.2, 0.14, S.ash); }));
  towerTop(k, S, w, w, 0, h);
}

/** Tower of n faces (eight, six, or twelve for round ones). */
function facedTower(k, S, { n, r, H, T, h, win = 1, roof = null }) {
  const zc = T / 2 + r * 0.62, up = H + 0.9, L = 2 * r * Math.tan(Math.PI / n);
  const rows = [{ y: up, w: Math.min(0.95, L * 0.4), h: 1.5, n: win, arch: 1, d: 0.8, glass: M.plain, glassCol: DARK, frame: S.brick }, ...(k.lv ? [] : [{ y: H * 0.45, w: 0.18, h: 1.0, n: 1, arch: 0, d: 0.6, glass: M.plain, glassCol: DARK, frame: S.ash }])];
  const m = k.lv > 1 && n > 8 ? 8 : n;
  k.drum(m, r, 0, 0, zc, h, S.wall, S.tone, rows, { base: k.lv < 2 ? -1.2 : 6, topMat: M.ashlar, topCol: S.pave });
  if (k.lv < 2) k.drum(m, r - 0.95, 0, 0, zc, h - 0.04, S.wall, '#6d6458', [], { base: 6, topMat: M.ashlar, topCol: S.pave });
  if (k.lv < 2) { k.drum(m, r + 0.28, 0, 0, zc, 1.0, M.ashlar, S.ash, [], { base: 6, topMat: M.ashlar, topCol: S.ash }); k.at(0, H + 0.2, zc, 0, () => k.loft(k.ngon(m, r), -0.1, k.ngon(m, r + 0.14), 0.0, M.ashlar, S.ash, false).loft(k.ngon(m, r + 0.14), 0, k.ngon(m, r + 0.14), 0.22, M.ashlar, S.ash)); k.loft(k.ngon(m, r, 0, zc), h - 0.62, k.ngon(m, r + 0.3, 0, zc), h - 0.36, M.ashlar, S.ash, false).loft(k.ngon(m, r + 0.3, 0, zc), h - 0.36, k.ngon(m, r + 0.3, 0, zc), h, M.ashlar, S.ash); }
  if (roof) { k.spire(k.lv ? 8 : 16, r + 0.75, 0, h + 1.6, zc, r * 1.7, M.tile, roof); }
  for (let i = 0; i < m; i++) { const a = (i / m) * TAU, l = 2 * (r + 0.12) * Math.tan(Math.PI / m); k.at(Math.sin(a) * (r + 0.12), 0, zc + Math.cos(a) * (r + 0.12), a, () => k.battlement(l, h, 0, Math.max(1, Math.round(l / 2.3)), S, { sill: 0.8, up: 1.1, t: 0.55, first: i })); }
}

/** A gate through the curtain: arch, passage and two leaves of iron-bound oak. shut: the leaves are barred. */
function gateBay(k, S, { L, H, T, w = 3.6, h = 3.3, shut = false }) {
  const z = T / 2, base = 5.5, row = (o) => [{ y: 0, w, h, n: 1, arch: 1, d: T / 2 + 0.01, glass: null, frame: S.ash, ...o }];
  for (const s of [1, -1]) k.at(0, 0, s * z, s > 0 ? 0 : Math.PI, () => { k.wall(L, 0, H, S.wall, S.tone, row()); k.wall(L, -base, 0, M.ashlar, S.ash); if (k.lv > 0) k.quad([-w / 2, 0, 0.05], [w / 2, 0, 0.05], [w / 2, h + w * 0.42, 0.05], [-w / 2, h + w * 0.42, 0.05], M.plain, DARK); });
  k.quad([-w / 2, 0.03, z + 0.4], [w / 2, 0.03, z + 0.4], [w / 2, 0.03, -z - 0.4], [-w / 2, 0.03, -z - 0.4], M.ashlar, S.pave);
  k.course(L, H - 0.12, z, 0.24, 0.2, S.ash).battlement(L, H, z, 3, S);
  k.quad([-L / 2, H, z], [L / 2, H, z], [L / 2, H, -z], [-L / 2, H, -z], M.ashlar, S.pave);
  if (k.lv < 2) { // a tablet over the arch, and the doors
    k.box(0, h + w / 2 + 0.7, z + 0.02, w * 0.9, 0.9, 0.14, M.ashlar, '#d2ccc0');
    for (const s of [-1, 1]) k.at(s * w / 2, 0, z - 0.55, shut ? 0 : s * 1.35, () => { const m = -s * w / 4, hh = h + w * 0.3; for (let i = 0; i < 5; i++) k.box(m + (i - 2) * (w / 10), 0.05, 0, w / 10 - 0.015, hh, 0.14, M.timber, ['#5b4028', '#52391f', '#644830'][i % 3]); for (const y of [0.6, 1.7, 2.8]) k.box(m, y, 0.09, w / 2 - 0.04, 0.12, 0.05, M.plain, '#2b2826'); });
  }
}

/** Stairs up the inner face, rising along +x from the ground to the walk; origin at the foot, on the wall's inner face (z = 0). */
function stair(k, S, { H, run, w = 1.9 }) {
  const n = k.lv === 0 ? Math.round(H / 0.3) : k.lv === 1 ? 16 : 5;
  for (let i = 0; i < n; i++) { const x0 = (i / n) * run, y = ((i + 1) / n) * H; k.box(x0 + run / n / 2, -4, -w / 2, run / n, y + 4, w, M.ashlar, S.ash, M.ashlar, S.pave); }
  if (k.lv < 2) k.box(run + 0.9, -4, -w / 2, 1.8, H + 4, w, M.ashlar, S.ash, M.ashlar, S.pave);
}

/** Outer edge of the moat's scarp: the crenellated breastwork and the masonry bank below it. z = 0 is the edge, +z over the moat. */
function scarp(k, S, { L, depth }) {
  const t = 0.8, h = 1.05; k.at(0, 0, 0, 0, () => k.wall(L, -depth - 1.5, h, S.wall, S.tone, k.lv ? [] : [{ y: -depth * 0.6, w: 0.14, h: 0.14, n: 2, d: 0.25, arch: 0, glass: M.plain, glassCol: DARK }]));
  k.at(0, 0, -t, Math.PI, () => k.wall(L, -1.5, h, S.wall, S.tone)); k.battlement(L, h, 0, 4, S, { sill: 0.08, up: 0.72, t });
}
function counterscarp(k, S, { L, depth }) { k.at(0, 0, 0, Math.PI, () => k.wall(L, -depth - 1.5, 0.1, S.wall, S.tone)); for (let i = 0, n = k.lv ? 1 : 5; i < n; i++) k.block(-L / 2 + (i + 0.5) * (L / n), -0.25, 0.42, L / n - 0.02, 0.42, 1.0, M.ashlar, S.ash, 0.06, 0.03); }
/** Wall across the moat, thinned to an edge at the top so that nobody could cross on it. Along z from 0 to W. */
function crosswall(k, S, { W, depth }) { const a = 1.1, y = -0.5; k.loft([[-a, 0], [a, 0], [a, W], [-a, W]], -depth - 1.2, [[-a, 0], [a, 0], [a, W], [-a, W]], y - 1.2, S.wall, S.tone, false).loft([[-a, 0], [a, 0], [a, W], [-a, W]], y - 1.2, [[-0.08, 0], [0.08, 0], [0.08, W], [-0.08, W]], y, S.wall, S.tone); }
/** Stone causeway over the moat before a gate, on arches. */
function bridge(k, S, { W, depth, w = 6.2 }) { const L = W + 1.6; for (const s of [1, -1]) k.at(s * w / 2, 0, W / 2, (s * Math.PI) / 2, () => { k.wall(L, -depth - 1, 0.95, S.wall, S.tone, [{ y: -depth - 0.8, w: 4.4, h: depth - 3.4, n: 3, arch: 1, d: k.lv ? 0.5 : w / 2, glass: k.lv ? M.plain : null, glassCol: DARK, frame: S.brick }]); k.at(0, 0, -0.5, Math.PI, () => k.wall(L, 0, 0.95, S.wall, S.tone)); k.box(0, 0.93, -0.25, L, 0.12, 0.62, M.ashlar, S.ash); }); k.quad([-w / 2, 0.02, L - 0.8], [w / 2, 0.02, L - 0.8], [w / 2, 0.02, -0.8], [-w / 2, 0.02, -0.8], M.ashlar, S.pave); }

/** A length of wall beaten down by the guns: ragged top, the rubble core showing, and its stones in front. seed picks the shape. */
function brokenBay(k, S, { L, H, T, low = 1.6, high = 5.5 }, seed = 1) {
  const r = rng(seed * 77 + 5), n = [22, 10, 4][k.lv], ph = r() * 9, top = (x) => { const u = x / L + 0.5, m = low + (high - low) * Math.pow(Math.abs(u * 2 - 1), 1.4), w = Math.sin(x * 1.9 + ph) * 0.45 + Math.sin(x * 4.7 + ph * 2) * 0.28 + Math.sin(x * 9.3 + ph) * 0.16; return Math.min(H, m + w * (k.lv > 1 ? 0.5 : 1)); };
  for (let i = 0; i < n; i++) { const a = -L / 2 + (L * i) / n, b = a + L / n, ya = top(a), yb = top(b); k.quad([a, -5, T / 2], [b, -5, T / 2], [b, yb, T / 2], [a, ya, T / 2], S.wall, S.tone).quad([b, -5, -T / 2], [a, -5, -T / 2], [a, ya + 0.35, -T / 2], [b, yb + 0.35, -T / 2], S.wall, S.tone); }
  k.skin(n, 3, (i, j) => { const x = -L / 2 + (L * i) / n, z = T / 2 - (T * j) / 3; return [x, top(x) + (j === 3 ? 0.35 : j ? 0.22 * Math.sin(x * 6.1 + j * 2.2) + 0.1 : 0), z]; }, M.rubble, '#9a8b76');
  // the fallen stones, heaped outward
  const nu = [16, 8, 3][k.lv], nv = [9, 5, 2][k.lv], D = 6.5, hh = 2.1 + r(); k.skin(nu, nv, (i, j) => { const x = -L / 2 - 0.6 + ((L + 1.2) * i) / nu, v = j / nv, e = Math.sin(Math.PI * Math.min(1, Math.max(0, i / nu))) ** 0.4; return [x, (hh * Math.pow(1 - v, 1.5) * (0.75 + 0.25 * Math.sin(x * 1.3 + ph)) + (k.lv ? 0 : 0.16 * Math.sin(x * 5.3 + v * 17) * Math.sin(v * 11 + x * 2))) * e - 0.5 * v, T / 2 - 0.1 + D * v]; }, M.rubble, '#9a8b76', true);
  if (k.lv < 2) for (let i = 0, m = k.lv ? 14 : 78; i < m; i++) { const v = Math.pow(r(), 0.8), x = (r() - 0.5) * L, s = 0.1 + r() * (r() < 0.1 ? 0.5 : 0.24); k.at(x, hh * Math.pow(1 - v, 1.5) * 0.85 - 0.5 * v - 0.08, T / 2 + D * v * 1.1, r() * 6, () => k.block(0, 0, 0, s * 1.5, s, s * 1.1, r() < 0.25 ? M.brick : M.ashlar, r() < 0.25 ? S.brick : S.ash, s * 0.2, s * 0.08)); }
}
/** The stockade the defenders raised in the breach: posts, hurdles, earth, and barrels filled with earth for battlements. */
function stockade(k, { L }) {
  const r = k.r, n = [16, 8, 3][k.lv]; k.skin(n, [5, 3, 2][k.lv], (i, j) => { const v = j / [5, 3, 2][k.lv], x = -L / 2 + (L * i) / n; return [x, -0.4 + 2.5 * Math.sin(Math.PI * Math.min(1, v * 0.94 + 0.03)) ** 0.7 + (k.lv ? 0 : 0.1 * Math.sin(x * 3 + v * 8)), 1.9 - 3.6 * v]; }, M.earth, '#6d5a42');
  for (let i = 0, m = k.lv > 1 ? 4 : 13; i < m; i++) { const x = -L / 2 + ((i + 0.5) * L) / m, h = 2.5 + r() * 0.7; k.cyl(x, -0.6, 1.25 + r() * 0.1, 0.085, h + 0.6, M.timber, '#574a3a', { r2: 0.07, seg: k.lv ? 6 : 8 }); }
  if (k.lv < 2) for (let j = 0; j < 6; j++) k.at(0, 0.25 + j * 0.36, 1.36, 0, () => k.box((r() - 0.5) * 0.3, 0, (j % 2) * 0.12 - 0.06, L, 0.14, 0.09, M.timber, j % 2 ? '#4c3f30' : '#625442'));
  for (let i = 0, m = Math.round(L / 1.25); i < m; i++) if (k.lv < 2 || i % 2) k.lathe([[0.32, 0], [0.4, 0.25], [0.42, 0.5], [0.4, 0.78], [0.32, 1.02], [0.3, 0.96], [0, 0.99]], -L / 2 + (i + 0.5) * 1.25 + (r() - 0.5) * 0.2, 1.98, 0.55 + (r() - 0.5) * 0.15, M.timber, '#5e4f3c', { seg: 12 });
}

/** A length of palisade: split trunks set close, sharpened, with a rail behind. +z faces the enemy. */
function palisade(k, L) {
  const r = k.r, n = [26, 13, 1][k.lv]; if (k.lv > 1) { k.quad([-L / 2, -1, 0.08], [L / 2, -1, 0.08], [L / 2, 2.0, 0.08], [-L / 2, 2.0, 0.08], M.timber, '#4d4335').quad([L / 2, -1, -0.08], [-L / 2, -1, -0.08], [-L / 2, 2.0, -0.08], [L / 2, 2.0, -0.08], M.timber, '#4d4335'); return; }
  for (let i = 0; i < n; i++) { const w = L / n, x = -L / 2 + (i + 0.5) * w, h = 2.0 + (r() - 0.5) * 0.34, z = (r() - 0.5) * 0.09, R = w * (0.46 + 0.06 * r()), c = ['#5f5342', '#52483a', '#6a5e4c', '#5b5245'][Math.floor(r() * 4)]; k.lathe([[R * 1.05, 0], [R, h + 0.6], [0.012, h + 1.0]], x, -1, z, M.timber, c, { seg: k.lv ? 5 : 7 }); }
  for (const y of [0.35, 1.35]) k.box(0, y, -0.2, L, 0.12, 0.1, M.timber, '#4d4335');
}

/**
 * Points along a line of wall for everything built at a distance from it: at(o) is o metres outside the line. Round the
 * outside of a bend they fan out, so the distance to the wall stays true; in an inner bend they stand on the bisector.
 */
export function stations(P, side, step) {
  const out = [], nm = P.slice(1).map((b, i) => { const a = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [((b[1] - a[1]) / l) * side, (-(b[0] - a[0]) / l) * side]; });
  const put = (x, z, nx, nz, k = 1) => out.push({ x, z, nx, nz, at: (o) => [x + nx * o * k, z + nz * o * k] });
  for (let i = 0; i < nm.length; i++) {
    const a = P[i], b = P[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.round(len / step)), n = nm[i], w = nm[i + 1];
    const cut = i > 0 && nm[i - 1][0] * (b[0] - a[0]) + nm[i - 1][1] * (b[1] - a[1]) > 0 ? 1 : 0; // inner bend: its bisector station is already there
    for (let k = i && !cut ? 1 : i ? 1 : 0; k < m; k++) put(a[0] + ((b[0] - a[0]) * k) / m, a[1] + ((b[1] - a[1]) * k) / m, ...n);
    if (!w) { put(b[0], b[1], ...n); break; }
    const c = P[i + 2], inner = n[0] * (c[0] - b[0]) + n[1] * (c[1] - b[1]) > 0, dot = Math.min(1, n[0] * w[0] + n[1] * w[1]), th = Math.acos(dot), mx = n[0] + w[0], mz = n[1] + w[1], ml = Math.hypot(mx, mz) || 1;
    if (inner) put(b[0], b[1], mx / ml, mz / ml, 1 / Math.max(0.5, Math.cos(th / 2)));
    else { const q = Math.max(1, Math.ceil(th / 0.09)); for (let k = 0; k <= q; k++) { const t = k / q, s0 = th < 1e-3 ? 1 - t : Math.sin((1 - t) * th) / Math.sin(th), s1 = th < 1e-3 ? t : Math.sin(t * th) / Math.sin(th); put(b[0], b[1], n[0] * s0 + w[0] * s1, n[1] * s0 + w[1] * s1); } }
  }
  return out;
}

const LV = [0, 1, 2];
/** Offset of a polyline by d along its normals, mitred. side: +1 or -1 turns (dz, -dx) outward. */
export function offsetLine(P, d, side, closed = false) {
  const n = P.length, nm = []; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; nm.push([((b[1] - a[1]) / l) * side, (-(b[0] - a[0]) / l) * side]); }
  return P.map((p, i) => { const a = nm[(i - 1 + n) % n], b = nm[i], u = !closed && i === 0 ? b : !closed && i === n - 1 ? a : b, w = !closed && i === 0 ? b : !closed && i === n - 1 ? a : a, mx = u[0] + w[0], mz = u[1] + w[1], l = Math.hypot(mx, mz) || 1, c = Math.max(0.5, (mx * u[0] + mz * u[1]) / l); return [p[0] + (mx / l) * (d / c), p[1] + (mz / l) * (d / c)]; });
}

/**
 * Collects pieces along any number of lines, then builds them as sets drawn only where the eye looks.
 * ctx: { H, land, lim, solids, mat, keep, seed, far }.
 */
export class Works {
  constructor(ctx) { this.c = ctx; this.kinds = new Map(); this.walks = []; this.front = []; this.r = rng(ctx.seed || 7); this.towers = 0; this.strips = []; this.lands = []; this.cuts = []; this.tops = []; }
  /** Registers a piece made by build(k: Fort) and returns its item list. */
  kind(key, build, { d0 = 55, d1 = 260, shadow = true, max } = {}) { let q = this.kinds.get(key); if (!q) this.kinds.set(key, (q = { build, items: [], d0: d0 * (this.c.reach || 1), d1: d1 * (this.c.reach || 1), shadow, max })); return q.items; }
  /** Ground level along a wall: the terrain evened out over some 30 m, never far above the ground itself. */
  level(x, z, dx, dz) { const { H } = this.c; let s = 0; for (const e of [-16, -8, 0, 8, 16]) s += H(x + dx * e, z + dz * e); return Math.min(s / 5, H(x, z) + 1.2); }

  /**
   * One line of wall. pts: [[x, z]...]; side: +1/-1 so that (dz, -dx) × side points outward; style: a key of STYLE;
   * H, T: height and thickness; every: metres between towers (0: none); tower: { w, d, h, kinds: ['sq'|'oct'|'hex'|'round'], roof };
   * gates: [{ x, z, shut, w, h }]; skip(x, z): leave out; ruin(x, z): 0..1 beaten down; arches; stairs: every n towers.
   */
  wall({ pts, side, closed = false, style = 'stone', H, T, every = 55, shift = 0, tower, gates = [], skip, ruin, arches = false, stairs = 0, men = true, main = false, key = '' }) {
    const S = STYLE[style], c = this.c, id = `${key}${style}${H}|${T}`, n = pts.length, segs = closed ? n : n - 1, L0 = 7.2, inPatch = (x, z) => Math.abs(x) < c.lim && Math.abs(z) < c.lim;
    let run = 0, next = every * (0.5 + shift) , nt = 0, seq = 0;
    for (let i = 0; i < segs; i++) {
      const a = pts[i], b = pts[(i + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 2) continue;
      const tx = (b[0] - a[0]) / len, tz = (b[1] - a[1]) / len, nx = tz * side, nz = -tx * side, m = Math.max(1, Math.round(len / L0)), pl = len / m;
      // local +x along the wall so that +z is outward: x axis = (nz, -nx)
      const ex = nz, ez = -nx, along = ex * tx + ez * tz > 0 ? 1 : -1, yaw = Math.atan2(nx, nz);
      const ends = Array.from({ length: m + 1 }, (_, k) => { const x = a[0] + tx * pl * k, z = a[1] + tz * pl * k; return this.level(x, z, tx, tz); });
      const turn = (p, q, w) => { if (!p || !q || !w) return 0; const u = [q[0] - p[0], q[1] - p[1]], v = [w[0] - q[0], w[1] - q[1]], c0 = (u[0] * v[0] + u[1] * v[1]) / ((Math.hypot(...u) * Math.hypot(...v)) || 1); return Math.min(1.2, (T / 2) * Math.tan(Math.acos(Math.max(-1, Math.min(1, c0))) / 2) + 0.04); };
      const e0 = turn(closed || i ? pts[(i - 1 + n) % n] : null, a, b), e1 = turn(a, b, closed || i + 2 < n ? pts[(i + 2) % n] : null);
      const gate = new Map(); for (const g of gates) { const t = (g.x - a[0]) * tx + (g.z - a[1]) * tz, q = Math.abs((g.x - a[0]) * nx + (g.z - a[1]) * nz); if (t > 0 && t < len && q < (g.reach || 60)) gate.set(Math.min(m - 1, Math.floor(t / pl)), g); }
      // Unbroken lengths of the wall hide what is behind them (occlude.js), in pieces of up to eight bays that lap over each other.
      let from = -1, low = 1e9; const shut = (k) => { if (from >= 0 && k > from) { const p = pl * from, q = pl * k; c.occ?.add(a[0] + tx * p, a[1] + tz * p, a[0] + tx * q, a[1] + tz * q, low, low, 1600); } from = -1; low = 1e9; };
      const whole = (k, y) => { if (from >= 0 && k - from >= 8) { const was = Math.min(ends[k - 1], ends[k]) + H; shut(k); from = k - 1; low = was; } if (from < 0) from = k; low = Math.min(low, y + H - 0.3); };
      for (let k = 0; k < m; k++) {
        const x = a[0] + tx * pl * (k + 0.5), z = a[1] + tz * pl * (k + 0.5); if (!inPatch(x, z) || !c.land(x, z) || skip?.(x, z)) { shut(k); run += pl; continue; }
        const y0 = ends[k], y1 = ends[k + 1], y = (y0 + y1) / 2, sl = (along * (y1 - y0)) / pl, xa = k ? 0 : e0, xb = k === m - 1 ? e1 : 0, sh = (xb - xa) / 2, item = { p: [x + tx * sh, y + ((y1 - y0) / pl) * sh, z + tz * sh], s: [(pl + xa + xb) / L0, 1, 1], r: yaw, gx: sl * ex, gz: sl * ez }, D = { L: L0, H, T, arches }, g = gate.get(k), hurt = ruin ? ruin(x, z) : 0; seq++; if (g || hurt > 0.5) shut(k); else whole(k, Math.min(y0, y1));
        run += pl; if (every) while (next < run - pl * 1.5) next += every;
        const slopeY = (off) => y + sl * off;
        if (g) {
          this.kind(`${id}gate${g.shut ? 1 : 0}`, (q) => gateBay(q, S, { ...D, w: g.w || 3.6, h: g.h || 3.3, shut: g.shut })).push(item); g.at = [x, y, z, nx, nz];
          const w = (g.w || 3.6) / 2, hw = (pl / 2 - w) / 2; for (const s of [-1, 1]) { const o = s * (w + hw); c.solids.block(x + ex * o, z + ez * o, yaw, hw + 0.02, T / 2, y - 6, slopeY(o) + H, true); }
          c.solids.block(x, z, yaw, pl / 2, T / 2, y + (g.h || 3.3) + w * 0.5, y + H, true); if (g.shut) c.solids.block(x + nx * (T / 2 - 0.55), z + nz * (T / 2 - 0.55), yaw, w, 0.15, y - 1, y + 6); c.solids.sheet(x - ex * pl / 2 + nx * (T / 2 - 0.3), z - ez * pl / 2 + nz * (T / 2 - 0.3), x + ex * pl / 2 + nx * (T / 2 - 0.3), z + ez * pl / 2 + nz * (T / 2 - 0.3), 0.3, [y + H - 0.3, y + H - 0.3], [y + H + 2, y + H + 2]);
          if (every && next < run + every * 0.4) next += every * 0.6; continue;
        }
        if (hurt > 0.5) {
          const v = 1 + Math.floor(this.r() * 3); this.kind(`${id}broken${v}`, (q) => brokenBay(q, S, { ...D, low: H * (0.14 + 0.05 * v), high: H * 0.33 }, v)).push(item);
          this.kind('stockade', (q) => stockade(q, { L: L0 })).push({ ...item, p: [x - nx * 2.6, slopeY(0), z - nz * 2.6] });
          c.solids.block(x, z, yaw, pl / 2 + 0.05, T / 2, y - 6, y + H * 0.42); c.solids.sheet(x - ex * pl / 2 - nx * 2, z - ez * pl / 2 - nz * 2, x + ex * pl / 2 - nx * 2, z + ez * pl / 2 - nz * 2, 0.9, [y - 2, y - 2], [y + 3, y + 3]);
          if (men) this.walks.push({ x: x - nx * 4.4, z: z - nz * 4.4, nx, nz, top: null, len: pl, tx, tz, main, key, breach: true });
          if (every && next < run + pl) next += pl * 1.5; continue;
        }
        const v = seq % 3; this.kind(`${id}bay${v}`, (q) => curtain(q, S, D, v)).push(item);
        c.solids.block(x, z, yaw, pl / 2 + 0.05, T / 2, y - 6, y + H, true);
        c.solids.sheet(x - ex * pl / 2 + nx * (T / 2 - 0.3), z - ez * pl / 2 + nz * (T / 2 - 0.3), x + ex * pl / 2 + nx * (T / 2 - 0.3), z + ez * pl / 2 + nz * (T / 2 - 0.3), 0.3, [y + H - 0.4, y + H - 0.4], [y + H + 2, y + H + 2]);
        const isT = every && run >= next && ![...gate.keys()].some((q) => Math.abs(q - k) < 2);
        if (men && !isT) this.walks.push({ x: x + nx * Math.max(-0.1, T / 2 - 1.35), z: z + nz * Math.max(-0.1, T / 2 - 1.35), nx, nz, top: y + H, sl: along * sl, len: pl, tx, tz, main, key });
        if (main) this.front.push({ x, z, nx, nz, top: y + H, tx, tz });
        if (!isT) { if (k === m - 1) shut(m); continue; } if (k === m - 1) shut(m);
        nt++; next = every * (0.5 + shift + nt) + (this.r() - 0.5) * every * 0.16; if (next < run + every * 0.5) next += every; this.towers++;
        const t = tower, list = t.kinds, kd = list[Math.floor(this.r() * list.length)], it = { p: [x, y, z], s: [1, 1, 1], r: yaw, gx: 0, gz: 0 };
        { const sq = kd === 'sq', r = t.r ?? t.w * 0.54, z0 = T > 3 ? -0.55 : -T / 2, zc = sq ? (z0 + T / 2 + t.d) / 2 : T / 2 + r * 0.62; this.tops.push({ x: x + nx * zc, z: z + nz * zc, nx, nz, w: sq ? t.w : r * 1.8, d: sq ? T / 2 + t.d - z0 : r * 1.8, top: y + t.h, key }); }
        if (kd === 'sq') { this.kind(`${id}sq${t.w}`, (q) => squareTower(q, S, { w: t.w, d: t.d, H, T, h: t.h, win: t.win ?? 3, side: t.side ?? 2, roof: t.roof }), { d0: 75, d1: 340 }).push(it); const z0 = T > 3 ? -0.55 : -T / 2, z1 = T / 2 + t.d, zc = (z0 + z1) / 2; c.solids.block(x + nx * zc, z + nz * zc, yaw, t.w / 2, (z1 - z0) / 2, y - 7, y + t.h, true); this._rail(x + nx * zc, z + nz * zc, yaw, t.w / 2, (z1 - z0) / 2, y + t.h); }
        else { const nf = kd === 'oct' ? 8 : kd === 'hex' ? 6 : 12, r = t.r ?? t.w * 0.54, zc = T / 2 + r * 0.62; this.kind(`${id}${kd}${r}`, (q) => facedTower(q, S, { n: nf, r, H, T, h: t.h, roof: t.roof }), { d0: 75, d1: 340 }).push(it); c.solids.post(x + nx * zc, z + nz * zc, r, y - 7, y + t.h); }
        if (stairs && nt % stairs === 0) {
          // the flight starts beside the tower and climbs along the inner face to the walk
          const run = H * 1.35, w = 1.9, o = t.w / 2 + 2.5, fx = x + ex * o - nx * (T / 2), fz = z + ez * o - nz * (T / 2), gy = this.level(fx + ex * run * 0.5, fz + ez * run * 0.5, tx, tz), hh = y + H - gy;
          this.kind(`${id}stair`, (q) => stair(q, S, { H, run, w })).push({ p: [fx, gy, fz], s: [1, hh / H, 1], r: yaw });
          const N = Math.round(hh / 0.4); for (let q = 0; q < N; q++) { const u = (q + 0.5) / N, cx = fx + ex * run * u - nx * w / 2, cz = fz + ez * run * u - nz * w / 2; c.solids.block(cx, cz, yaw, run / N / 2 + 0.02, w / 2, gy - 4, gy + ((q + 1) / N) * hh, true); }
          c.solids.block(fx + ex * (run + 0.9) - nx * w / 2, fz + ez * (run + 0.9) - nz * w / 2, yaw, 0.95, w / 2, gy - 4, y + H, true);
        }
      }
    }
    return this;
  }
  /** Tower at the end of a line, square to the outward direction (nx, nz). H: height of the walls that run into it. */
  corner(x, z, nx, nz, { style, w, h, H, key = '' }) {
    const S = STYLE[style], y = this.level(x, z, -nz, nx); this.kind(`${key}corner${style}${w}${h}`, (q) => cornerTower(q, S, { w, h, H }), { d0: 75, d1: 340 }).push({ p: [x, y, z], s: [1, 1, 1], r: Math.atan2(nx, nz), gx: 0, gz: 0 });
    this.tops.push({ x, z, nx, nz, w, d: w, top: y + h, key }); this.c.solids.block(x, z, Math.atan2(nx, nz), w / 2, w / 2, y - 7, y + h, true); this._rail(x, z, Math.atan2(nx, nz), w / 2, w / 2, y + h); return this;
  }
  _rail(x, z, yaw, hx, hz, y) { const c = Math.cos(yaw), s = Math.sin(yaw), q = (a, b) => [x + a * c + b * s, z - a * s + b * c], K = [q(-hx, hz), q(hx, hz), q(hx, -hz), q(-hx, -hz)]; for (let i = 0; i < 4; i++) this.c.solids.sheet(...K[i], ...K[(i + 1) % 4], 0.3, [y - 0.3, y - 0.3], [y + 2, y + 2]); }

  /**
   * The moat before a line of wall. st: stations of the line (see stations()), off: metres from the line to its inner edge,
   * W: width, depth; gates get causeways; fill(x, z) 0..1: filled up by the besiegers.
   */
  moat({ st, off, W, depth, style = 'theo', gates = [], fill }) {
    const S = STYLE[style], c = this.c, L0 = 8, { H } = c, ok = ([x, z]) => Math.abs(x) < c.lim && Math.abs(z) < c.lim && c.land(x, z); const strip = []; let last = 40;
    for (let k = 0; k < st.length - 1; k++) {
      const A = st[k], B = st[k + 1], a0 = A.at(off), a1 = B.at(off), b0 = A.at(off + W), b1 = B.at(off + W); if (![a0, a1, b0, b1].every(ok)) continue;
      const nl = Math.hypot(A.nx + B.nx, A.nz + B.nz), nx = (A.nx + B.nx) / nl, nz = (A.nz + B.nz) / nl, ex = nz, ez = -nx, yaw = Math.atan2(nx, nz);
      const am = [(a0[0] + a1[0]) / 2, (a0[1] + a1[1]) / 2], bm = [(b0[0] + b1[0]) / 2, (b0[1] + b1[1]) / 2], along = ex * (a1[0] - a0[0]) + ez * (a1[1] - a0[1]) > 0 ? 1 : -1;
      const ha = [H(...a0), H(...a1)], hb = [H(...b0), H(...b1)], pa = Math.hypot(a1[0] - a0[0], a1[1] - a0[1]), pb = Math.hypot(b1[0] - b0[0], b1[1] - b0[1]), full = fill ? fill(am[0], am[1]) : 0; last += pa;
      const put = (key, build, p, h, pl) => { const sl = (along * (h[1] - h[0])) / Math.max(1, pl); this.kind(key, build).push({ p: [p[0], (h[0] + h[1]) / 2, p[1]], s: [(pl + 0.12) / L0, 1, 1], r: yaw, gx: sl * ex, gz: sl * ez }); };
      put('scarp', (q) => scarp(q, S, { L: L0, depth }), am, ha, pa); put('counterscarp', (q) => counterscarp(q, S, { L: L0, depth }), bm, hb, pb);
      c.solids.sheet(a0[0] - nx * 0.4, a0[1] - nz * 0.4, a1[0] - nx * 0.4, a1[1] - nz * 0.4, 0.4, [ha[0] - depth, ha[1] - depth], [ha[0] + 1.7, ha[1] + 1.7]);
      const lo = (j) => Math.min(ha[j], hb[j]), dy = (j) => lo(j) - depth + full * (depth - 0.5);
      strip.push({ a0, b0, y0: dy(0), a1, b1, y1: dy(1), full });
      if (full < 0.5) c.solids.sheet(b0[0] + nx * 0.2, b0[1] + nz * 0.2, b1[0] + nx * 0.2, b1[1] + nz * 0.2, 0.2, [hb[0] - depth - 1, hb[1] - depth - 1], [hb[0] - 0.9, hb[1] - 0.9]);
      const g = gates.find((q) => q.at && Math.abs((q.at[0] - am[0]) * ex + (q.at[2] - am[1]) * ez) < pa / 2 && Math.hypot(q.at[0] - am[0], q.at[2] - am[1]) < off + 14);
      if (g && full < 0.5) {
        const o = (g.at[0] - am[0]) * ex + (g.at[2] - am[1]) * ez, y = (ha[0] + ha[1]) / 2, y2 = (hb[0] + hb[1]) / 2, N = 6; last = 0;
        this.kind('bridge', (q) => bridge(q, S, { W, depth })).push({ p: [am[0] + ex * o, y, am[1] + ez * o], s: [1, 1, 1], r: yaw, gx: ((y2 - y) / W) * nx, gz: ((y2 - y) / W) * nz });
        for (let q = -1; q <= N; q++) { const u = (q + 0.5) / N; c.solids.block(am[0] + ex * o + nx * W * u, am[1] + ez * o + nz * W * u, yaw, 3.1, W / N / 2 + 0.3, y - depth, y + (y2 - y) * u + 0.02, true); }
        for (const e of [-1, 1]) c.solids.sheet(am[0] + ex * (o + e * 2.9), am[1] + ez * (o + e * 2.9), bm[0] + ex * (o + e * 2.9), bm[1] + ez * (o + e * 2.9), 0.25, [y - 0.2, y2 - 0.2], [y + 1, y2 + 1]);
        c.solids.gap(am[0] + ex * o - nx * 0.4, am[1] + ez * o - nz * 0.4, 2.6); this.kind('bridge').gate = true;
      } else if (last > 118 && full < 0.1) {
        last = 0; const y = Math.min(ha[0], hb[0]); this.kind('crosswall', (q) => crosswall(q, S, { W, depth })).push({ p: [am[0], y, am[1]], s: [1, 1, 1], r: yaw }); c.solids.sheet(am[0], am[1], bm[0], bm[1], 0.8, [y - depth - 1, y - depth - 1], [y - 0.7, y - 0.7]);
      }
    }
    for (const [q, back] of [[st[0], 1], [st[st.length - 1], -1]]) { const a = q.at(off), b = q.at(off + W); if (!ok(a) || !ok(b)) continue; const h = Math.max(H(...a), H(...b)); this.kind('moatend', (k) => k.box(0, -depth - 2, W / 2, 1.2, depth + 2.1, W + 1, S.wall, S.tone, M.ashlar, S.ash)).push({ p: [a[0], (H(...a) + H(...b)) / 2, a[1]], s: [1, 1, 1], r: Math.atan2(q.nx, q.nz), gx: ((H(...b) - H(...a)) / W) * q.nx, gz: ((H(...b) - H(...a)) / W) * q.nz }); c.solids.sheet(...a, ...b, 0.5, [h - depth - 2, h - depth - 2], [h - 0.6, h - 0.6]); }
    // the floor: silted, grown over at its edges; where it was filled, earth, brushwood and rubble nearly to the brim
    this.strips.push(...strip.map((q) => ({ ...q, floor: true })));
    this.ground(strip, 6, (q, u, v, x, z) => q.y0 + (q.y1 - q.y0) * u + Math.pow(Math.abs(v * 2 - 1), 3) * 0.9 * (1 - q.full) + Math.sin(x * 0.9 + z * 0.4) * Math.sin(z * 0.8 - x * 0.3) * (0.12 + 0.4 * q.full), (q) => (q.full > 0.5 ? [M.rubble, '#8a775c'] : [M.earth, '#5d5138']));
    return this;
  }
  /** Earth laid in strips: each piece has corners a0, b0 (across) and a1, b1; y(piece, along, across, x, z). Cut into lengths, so only those in view are drawn. */
  ground(strip, nv, y, skin) {
    for (let from = 0; from < strip.length; from += 12) {
      const k = new Fort(0, 5);
      for (const q of strip.slice(from, from + 12)) { const { a0, b0, a1, b1 } = q, fl = (a1[1] - a0[1]) * (b0[0] - a0[0]) - (a1[0] - a0[0]) * (b0[1] - a0[1]) < 0, [m, col] = skin(q); k.skin(2, nv, (i, j) => { const u = i / 2, v = j / nv, x = (a0[0] + (a1[0] - a0[0]) * u) * (1 - v) + (b0[0] + (b1[0] - b0[0]) * u) * v, z = (a0[1] + (a1[1] - a0[1]) * u) * (1 - v) + (b0[1] + (b1[1] - b0[1]) * u) * v; return [x, y(q, u, v, x, z), z]; }, m, col, fl); }
      if (k.p.length) this.lands.push(k);
    }
  }
  /**
   * The besiegers' line: a trench, the earth from it thrown up behind as a rampart, and a palisade on its forward slope,
   * open at the guns. off: metres from the wall to the trench's middle; gun(x, z): a gun stands here.
   */
  siegeLine({ st, off, gun }) {
    const c = this.c, { H } = c, tr = [], bank = []; this.line = { off, a: off - 2.3, b: off + 2.3 };
    for (let k = 0; k < st.length - 1; k++) {
      const A = st[k], B = st[k + 1], q = (o) => ({ a: A.at(off + o), b: B.at(off + o) }), e0 = q(-2.3), e1 = q(2.3); if (![e0.a, e0.b, e1.a, e1.b].every(([x, z]) => Math.abs(x) < c.lim && Math.abs(z) < c.lim && c.land(x, z))) continue;
      tr.push({ a0: e0.a, b0: e1.a, a1: e0.b, b1: e1.b }); const m = q(7), mid = [(m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2]; if (gun(mid[0], mid[1])) continue;
      const i0 = q(2.6), i1 = q(11.5); bank.push({ a0: i0.a, b0: i1.a, a1: i0.b, b1: i1.b, k }); const p = q(4.7), nl = Math.hypot(A.nx + B.nx, A.nz + B.nz), nx = (A.nx + B.nx) / nl, nz = (A.nz + B.nz) / nl, ex = nz, ez = -nx, al = ex * (p.b[0] - p.a[0]) + ez * (p.b[1] - p.a[1]) > 0 ? 1 : -1, pl = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]), h0 = H(...p.a), h1 = H(...p.b), sl = (al * (h1 - h0)) / Math.max(1, pl);
      this.kind('palisade', (f) => palisade(f, 7.2), { d0: 40, d1: 170 }).push({ p: [(p.a[0] + p.b[0]) / 2, (h0 + h1) / 2 + 0.7, (p.a[1] + p.b[1]) / 2], s: [pl / 7.2, 1, 1], r: Math.atan2(-nx, -nz), gx: sl * ex, gz: sl * ez });
      c.solids.sheet(...p.a, ...p.b, 0.12, [h0, h1], [h0 + 2.7, h1 + 2.7]);
    }
    for (let i = 0; i < bank.length; i++) { bank[i].s0 = bank[i - 1]?.k === bank[i].k - 1 ? 1 : 0.04; bank[i].s1 = bank[i + 1]?.k === bank[i].k + 1 ? 1 : 0.04; }
    const P = (v) => { const d = (v - 0.5) * 4.6, a = Math.abs(d); return a > 1.75 ? 0.06 - (2.3 - a) / 0.55 * 0.9 : -1.75 + 0.2 * (a / 1.75) ** 4; }, K = (v) => 2.1 * Math.min(1, Math.sin(Math.PI * Math.min(1, v * 1.02)) * 1.25) ** 1.2 - 0.12;
    const rough = (x, z) => Math.sin(x * 1.3 + z * 0.7) * Math.sin(z * 1.1 - x * 0.5) * 0.1;
    this.ground(tr, 10, (q, u, v, x, z) => H(x, z) + P(v) + rough(x, z) * 0.5, () => [M.earth, '#6b563c']); this.ground(bank, 8, (q, u, v, x, z) => H(x, z) - 0.1 + (K(v) + 0.1 + rough(x, z)) * (q.s0 + (q.s1 - q.s0) * u), () => [M.earth, '#6d5d45']);
    for (const q of tr) this.strips.push({ ...q, y: (v, x, z) => H(x, z) + P(v) }); for (const q of bank) this.strips.push({ ...q, y: (v, x, z, u) => H(x, z) + K(v) * (q.s0 + (q.s1 - q.s0) * u) });
    return this;
  }
  /** The longest stretch of line P along which the ground at the offsets `off` is dry land within the patch, short of its end by `back` metres. */
  stretch(P, side, off, back = 0) {
    const c = this.c, ok = ([x, z]) => Math.abs(x) < c.lim && Math.abs(z) < c.lim && c.land(x, z), S = stations(P, side, 8), good = S.map((q) => off.every((o) => ok(q.at(o)))); let best = [0, -1], from = -1;
    for (let i = 0; i <= S.length; i++) { if (i < S.length && good[i]) { if (from < 0) from = i; } else if (from >= 0) { if (i - 1 - from > best[1] - best[0]) best = [from, i - 1]; from = -1; } }
    if (best[1] - best[0] < 4) return null; const e = Math.max(best[0] + 2, best[1] - (best[1] === S.length - 1 ? Math.ceil(back / 8) : 0)), a = S[best[0]], b = S[e], out = [[a.x, a.z]];
    // the corners of P between the two ends
    let run = 0; const at = (q) => { let r = 0, bd = 1e9, br = 0; for (let i = 0; i < P.length - 1; i++) { const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dz), t = Math.max(0, Math.min(1, ((q[0] - P[i][0]) * dx + (q[1] - P[i][1]) * dz) / (l * l))), d = Math.hypot(P[i][0] + dx * t - q[0], P[i][1] + dz * t - q[1]); if (d < bd - 1e-6) { bd = d; br = r + l * t; } r += l; } return br; };
    const s0 = at([a.x, a.z]), s1 = at([b.x, b.z]); for (let i = 0; i < P.length; i++) { if (i) run += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (run > s0 + 1 && run < s1 - 1) out.push(P[i]); }
    out.push([b.x, b.z]); return out;
  }
  /** Tells the terrain (terrain.js) not to be drawn in the band lo..hi metres outside line P (lo < 0: on both sides of it). */
  dug(P, side, lo, hi) { const L = side > 0 ? P : [...P].reverse(), n = L.length - 1; for (let i = 0; i < n; i++) this.cuts.push({ seg: [...L[i], ...L[i + 1]], lo, hi, first: i === 0, last: i === n - 1 }); }
  /** Height of the moat's floor, the trench or the rampart at (x, z), or null where the ground is as it was. */
  floorAt(x, z) {
    if (!this.strips.length) return null;
    if (!this._g) { this._g = new Map(); for (const q of this.strips) { const X = [q.a0[0], q.b0[0], q.a1[0], q.b1[0]], Z = [q.a0[1], q.b0[1], q.a1[1], q.b1[1]]; for (let i = Math.floor(Math.min(...X) / 16); i <= Math.floor(Math.max(...X) / 16); i++) for (let j = Math.floor(Math.min(...Z) / 16); j <= Math.floor(Math.max(...Z) / 16); j++) { const k = i * 65536 + j; let l = this._g.get(k); if (!l) this._g.set(k, (l = [])); l.push(q); } } }
    const L = this._g.get(Math.floor(x / 16) * 65536 + Math.floor(z / 16)); if (!L) return null;
    for (const q of L) {
      const cr = (p, r) => (r[0] - p[0]) * (z - p[1]) - (r[1] - p[1]) * (x - p[0]), s = [cr(q.a0, q.b0), cr(q.b0, q.b1), cr(q.b1, q.a1), cr(q.a1, q.a0)]; if (!(s.every((v) => v >= -1e-6) || s.every((v) => v <= 1e-6))) continue;
      if (q.floor) return Math.max(q.y0, q.y1) + 0.05;
      const w = Math.hypot(q.b0[0] - q.a0[0], q.b0[1] - q.a0[1]) || 1, l = Math.hypot(q.a1[0] - q.a0[0], q.a1[1] - q.a0[1]) || 1; return q.y(Math.min(1, Math.max(0, Math.abs(cr(q.a0, q.a1)) / l / w)), x, z, Math.min(1, Math.max(0, Math.abs(cr(q.a0, q.b0)) / w / l)));
    }
    return null;
  }
  /** Builds everything; returns the sets to update each frame. */
  build(group, { mobile = false } = {}) {
    const { keep, mat } = this.c, sets = [], geo = (b, lv) => { const k = new Fort(lv, 11); b(k); return keep(k.geometry()); };
    for (const [key, q] of this.kinds) { if (!q.items.length) continue; const lods = (mobile ? [1, 2] : LV).map((lv) => ({ geo: geo(q.build, lv), mat, dist: lv === 0 ? q.d0 : lv === 1 ? q.d1 : Infinity, shadow: q.shadow && lv < 2 })); const s = new ViewSet(lods, q.items, { name: key }); group.add(s.group); sets.push(s); keep(s); }
    for (const k of this.lands) { const m = new THREE.Mesh(keep(k.geometry()), mat); m.geometry.computeBoundingSphere(); m.receiveShadow = m.castShadow = true; m.raycast = () => {}; group.add(m); }
    return sets;
  }
}
export { Fort };
