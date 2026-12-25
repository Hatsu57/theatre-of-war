// Stonework modeller for the landmarks: walls with real arched openings, lathed domes and columns, pitched
// roofs, spires and battlements, in metres, merged into one mesh. Every face carries texture coordinates in
// metres (u along the wall, v up it) and a surface number, which the material below turns into scanned
// masonry, brick, lead, tile, glass or gold.
import * as THREE from 'three';
import { loadPbrSet, WALL_LAYERS, THEO_LAYERS, LAYER_SIZE_M } from '../../render/pbr.js';

export const M = { stone: 0, brick: 1, banded: 2, ashlar: 3, lead: 4, tile: 5, glass: 6, gold: 7, chevron: 8, plaster: 9, mosaic: 10, plain: 11, rubble: 12, timber: 13, earth: 14 };
const TAU = Math.PI * 2;

export class Mason {
  /** detail 1: openings are cut and round things are round; 0: for far away, the same masses with painted openings. */
  constructor(detail = 1) { this.hi = detail > 0; this.p = []; this.n = []; this.u = []; this.c = []; this.m = []; this.mx = new THREE.Matrix4(); this.st = []; this.col = new THREE.Color(); this.cols = new Map(); }
  /** Runs fn with the origin moved to (x, y, z) and turned by ry. */
  at(x, y, z, ry, fn) { this.st.push(this.mx); this.mx = this.mx.clone().multiply(new THREE.Matrix4().makeRotationY(ry || 0).setPosition(x, y, z)); fn(this); this.mx = this.st.pop(); return this; }
  _col(h) { let c = this.cols.get(h); if (!c) { const k = new THREE.Color(h); this.cols.set(h, (c = [k.r, k.g, k.b])); } return c; }
  _v(x, y, z) { const e = this.mx.elements; return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; }
  /** A flat triangle (corners counter-clockwise from outside). */
  tri(a, b, c, mat, col) {
    const A = this._v(...a), B = this._v(...b), D = this._v(...c);
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = D[0] - A[0], vy = D[1] - A[1], vz = D[2] - A[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-7) return this;
    nx /= l; ny /= l; nz /= l;
    // u along the level line of the face, v up it
    let tx = nz, tz = -nx; const tl = Math.hypot(tx, tz); if (tl < 0.05) { tx = 1; tz = 0; } else { tx /= tl; tz /= tl; }
    const bx = ny * tz, by = nz * tx - nx * tz, bz = -ny * tx, k = this._col(col);
    for (const q of [A, B, D]) { this.p.push(q[0], q[1], q[2]); this.n.push(nx, ny, nz); this.u.push(q[0] * tx + q[2] * tz, q[0] * bx + q[1] * by + q[2] * bz); this.c.push(k[0], k[1], k[2]); this.m.push(mat); }
    return this;
  }
  quad(a, b, c, d, mat, col) { this.tri(a, b, c, mat, col); return this.tri(a, c, d, mat, col); }
  /** Box on its base (x, z centre), without an underside. */
  box(x, y, z, w, h, d, mat, col, top = mat, topCol = col) {
    const a = x - w / 2, b = x + w / 2, e = z - d / 2, f = z + d / 2, t = y + h;
    this.quad([a, y, f], [b, y, f], [b, t, f], [a, t, f], mat, col).quad([b, y, e], [a, y, e], [a, t, e], [b, t, e], mat, col);
    this.quad([b, y, f], [b, y, e], [b, t, e], [b, t, f], mat, col).quad([a, y, e], [a, y, f], [a, t, f], [a, t, e], mat, col);
    return this.quad([a, t, f], [b, t, f], [b, t, e], [a, t, e], top, topCol);
  }
  /** Solid between two outlines [[x, z], ...] with the same number of points; hi outline may be one point. */
  loft(lo, y0, hi, y1, mat, col, cap = true, capMat = mat, capCol = col) {
    let ar = 0; for (let i = 0; i < lo.length; i++) { const a = lo[i], b = lo[(i + 1) % lo.length]; ar += a[0] * b[1] - b[0] * a[1]; }
    if (ar > 0) { lo = [...lo].reverse(); hi = [...hi].reverse(); }
    const n = lo.length, H = (i) => hi[i % hi.length];
    for (let i = 0; i < n; i++) {
      const a = lo[i], b = lo[(i + 1) % n], c = H(i + 1), d = H(i);
      this.tri([a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y1, c[1]], mat, col); if (hi.length > 1) this.tri([a[0], y0, a[1]], [c[0], y1, c[1]], [d[0], y1, d[1]], mat, col);
    }
    if (cap && hi.length > 1) for (let i = 1; i < n - 1; i++) this.tri([H(0)[0], y1, H(0)[1]], [H(i)[0], y1, H(i)[1]], [H(i + 1)[0], y1, H(i + 1)[1]], capMat, capCol);
    return this;
  }
  /** Regular polygon outline; n = 4 gives a square with sides along the axes, r is the distance to the faces. */
  ngon(n, r, x = 0, z = 0) { const R = r / Math.cos(Math.PI / n); return Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * TAU; return [x + Math.sin(a) * R, z + Math.cos(a) * R]; }); }
  spire(n, r, x, y, z, h, mat, col) { return this.loft(this.ngon(n, r, x, z), y, [[x, z]], y + h, mat, col); }
  /** Pitched roof, ridge along z, with gable walls. */
  gable(x, y, z, w, d, h, mat, col, gMat = M.stone, gCol = '#cbbd9f', over = 0.6) {
    const a = x - w / 2, b = x + w / 2, e = z - d / 2, f = z + d / 2, k = h / (w / 2), oy = over * k;
    this.tri([a, y, f], [b, y, f], [x, y + h, f], gMat, gCol).tri([b, y, e], [a, y, e], [x, y + h, e], gMat, gCol);
    const E = e - over * 0.5, F = f + over * 0.5, u = y + h + 0.35;
    this.quad([b + over, y - oy + 0.35, F], [b + over, y - oy + 0.35, E], [x, u, E], [x, u, F], mat, col).quad([a - over, y - oy + 0.35, E], [a - over, y - oy + 0.35, F], [x, u, F], [x, u, E], mat, col);
    if (this.hi) this.box(x, u - 0.15, z, 0.5, 0.35, F - E, M.plain, '#6a5a4c');
    return this;
  }
  /** Lean-to roof from height y (at +x side) up to y + h (at x - w). side: +1 slopes down to +x. */
  lean(x, y, z, w, d, h, mat, col, side = 1) {
    const e = z - d / 2, f = z + d / 2, o = [x + (side * w) / 2, y], i = [x - (side * w) / 2, y + h];
    if (side > 0) this.quad([o[0], y, f], [o[0], y, e], [i[0], i[1], e], [i[0], i[1], f], mat, col); else this.quad([o[0], y, e], [o[0], y, f], [i[0], i[1], f], [i[0], i[1], e], mat, col);
    const s = [[o[0], y, f], [i[0], i[1], f], [i[0], y, f]], t = [[o[0], y, e], [i[0], y, e], [i[0], i[1], e]];
    const K = [[i[0], y - 0.6, f], [i[0], y - 0.6, e], [i[0], i[1], e], [i[0], i[1], f]]; if (side > 0) this.quad(K[1], K[0], K[3], K[2], M.plain, '#8d7f69'); else this.quad(...K, M.plain, '#8d7f69');
    if (side > 0) this.tri(...s, mat, col).tri(...t, mat, col); else this.tri(s[0], s[2], s[1], mat, col).tri(t[0], t[2], t[1], mat, col);
    return this;
  }
  hip(x, y, z, w, d, h, mat, col, over = 0.6) {
    const a = w / 2 + over, b = d / 2 + over, r = Math.max(0, b - a), s = Math.max(0, a - b);
    const lo = [[-a, b], [a, b], [a, -b], [-a, -b]], hi = [[-s, r], [s, r], [s, -r], [-s, -r]];
    return this.loft(lo.map(([p, q]) => [x + p, z + q]), y, hi.map(([p, q]) => [x + p, z + q]), y + h, mat, col, false);
  }
  /** Turned shape: profile [[radius, height], ...] from bottom to top, smooth round the axis. a0..a1 in turns, 0 = +z, .25 = +x. */
  lathe(prof, x, y, z, mat, col, { seg = 32, a0 = 0, a1 = 1, smooth = true } = {}) {
    seg = Math.max(5, Math.round((this.hi ? seg : seg * 0.45) * (a1 - a0))); const R = Math.max(...prof.map((q) => q[0])), k = this._col(col); let v0 = 0;
    for (let j = 0; j < prof.length - 1; j++) {
      const [r0, y0] = prof[j], [r1, y1] = prof[j + 1], len = Math.hypot(r1 - r0, y1 - y0); if (len < 1e-6) continue;
      const nr = (y1 - y0) / len, ny = (r0 - r1) / len;
      const nAt = (i) => { if (!smooth) return [nr, ny]; const q = prof[i - 1], s = prof[i], t = prof[i + 1]; let a = nr, b = ny; if (i === j && q) { const l = Math.hypot(s[0] - q[0], s[1] - q[1]) || 1, c = (s[1] - q[1]) / l, d = (q[0] - s[0]) / l; if (c * nr + d * ny > 0.75) { a += c; b += d; } } if (i === j + 1 && t) { const l = Math.hypot(t[0] - s[0], t[1] - s[1]) || 1, c = (t[1] - s[1]) / l, d = (s[0] - t[0]) / l; if (c * nr + d * ny > 0.75) { a += c; b += d; } } const l = Math.hypot(a, b) || 1; return [a / l, b / l]; };
      const n0 = nAt(j), n1 = nAt(j + 1);
      for (let i = 0; i < seg; i++) {
        const A = (a0 + ((a1 - a0) * i) / seg) * TAU, B = (a0 + ((a1 - a0) * (i + 1)) / seg) * TAU;
        const P = (r, yy, a, nn, v) => ({ q: this._v(x + Math.sin(a) * r, y + yy, z + Math.cos(a) * r), n: [Math.sin(a) * nn[0], nn[1], Math.cos(a) * nn[0]], u: [a * R, v] });
        const a = P(r0, y0, A, n0, v0), b = P(r0, y0, B, n0, v0), c = P(r1, y1, B, n1, v0 + len), d = P(r1, y1, A, n1, v0 + len), e = this.mx.elements;
        for (const q of r1 < 1e-4 ? [a, b, c] : r0 < 1e-4 ? [a, c, d] : [a, b, c, a, c, d]) { this.p.push(...q.q); this.n.push(e[0] * q.n[0] + e[8] * q.n[2], q.n[1], e[2] * q.n[0] + e[10] * q.n[2]); this.u.push(...q.u); this.c.push(k[0], k[1], k[2]); this.m.push(mat); }
      }
      v0 += len;
    }
    return this;
  }
  cyl(x, y, z, r, h, mat, col, { r2 = r, seg = 24, cap = true } = {}) { return this.lathe(cap ? [[r, 0], [r2, h], [0, h]] : [[r, 0], [r2, h]], x, y, z, mat, col, { seg }); }
  /** Dome cap of radius r and height h; part of a turn makes a half-dome. */
  dome(x, y, z, r, h, mat, col, o = {}) { const n = this.hi ? 12 : 5; return this.lathe(Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI / 2; return [i === n ? 0 : r * Math.cos(a), h * Math.sin(a)]; }), x, y, z, mat, col, { seg: 40, ...o }); }
  /**
   * Wall of length L from y0 to y1, facing +z, centred on x = 0, with rows of openings:
   * { y: sill, w, h: to the springing, arch: 0 flat | 1 round | 2 pointed, step or n, d: depth of the reveal,
   *   glass: surface behind (null: open), bars: mullions, frame: colour of a moulding }.
   */
  wall(L, y0, y1, mat, col, rows = []) {
    rows = rows.filter((r) => r && (r.n ?? Math.floor(L / r.step)) > 0).sort((a, b) => a.y - b.y);
    const rise = (r) => (r.arch === 1 ? r.w / 2 : r.arch === 2 ? r.w * 0.866 : 0), q = (x0, a, x1, b, z = 0, m = mat, c = col) => this.quad([x0, a, z], [x1, a, z], [x1, b, z], [x0, b, z], m, c);
    if (!rows.length) return q(-L / 2, y0, L / 2, y1);
    if (!this.hi) { q(-L / 2, y0, L / 2, y1); for (const r of rows) { const n = r.n ?? Math.floor(L / r.step), s = r.n ? L / n : r.step; for (let i = 0; i < n; i++) { const c = (i - (n - 1) / 2) * s; q(c - r.w / 2, r.y, c + r.w / 2, r.y + r.h + rise(r) * 0.7, 0.06, M.glass, '#1c1a18'); } } return this; }
    let lo = y0;
    rows.forEach((r, ri) => {
      const top = r.y + r.h + rise(r), nx = rows[ri + 1], hi = nx ? (top + nx.y) / 2 : y1, n = r.n ?? Math.floor(L / r.step), s = r.n ? L / n : r.step, m0 = (L - n * s) / 2, d = r.d ?? 0.6;
      if (m0 > 0.01) { q(-L / 2, lo, -L / 2 + m0, hi); q(L / 2 - m0, lo, L / 2, hi); }
      for (let i = 0; i < n; i++) {
        const a = -L / 2 + m0 + i * s, b = a + s, c = (a + b) / 2, l = c - r.w / 2, e = c + r.w / 2, sp = r.y + r.h, N = r.arch ? 8 : 1;
        // outline of the opening, from the left springing over the arch to the right
        const pts = Array.from({ length: N + 1 }, (_, k) => { const t = k / N; if (!r.arch) return [l + r.w * t, sp]; if (r.arch === 1) return [c - Math.cos(t * Math.PI) * (r.w / 2), sp + Math.sin(t * Math.PI) * (r.w / 2)]; const f = (1 - Math.abs(t * 2 - 1)) * (Math.PI / 3), dx = r.w * Math.cos(f); return [t <= 0.5 ? e - dx : l + dx, sp + r.w * Math.sin(f)]; });
        if (r.y > lo) q(a, lo, b, r.y);
        q(a, r.y, l, hi); q(e, r.y, b, hi);
        const D = [[l, r.y], ...pts, [e, r.y]];
        for (let k = 0; k < N; k++) this.quad([pts[k][0], pts[k][1], 0], [pts[k + 1][0], pts[k + 1][1], 0], [pts[k + 1][0], hi, 0], [pts[k][0], hi, 0], mat, col);
        for (let k = 0; k < D.length; k++) { const u = D[k], v = D[(k + 1) % D.length]; this.quad([u[0], u[1], 0], [u[0], u[1], -d], [v[0], v[1], -d], [v[0], v[1], 0], mat, r.frame || col); }
        const gm = r.glass === undefined ? M.glass : r.glass;
        if (gm !== null) for (let k = 0; k < D.length; k++) { const u = D[k], v = D[(k + 1) % D.length]; this.tri([c, r.y + r.h * 0.5, -d], [v[0], v[1], -d], [u[0], u[1], -d], gm, r.glassCol || '#23262a'); }
        if (r.bars) { for (let k = 1; k <= r.bars; k++) this.box(l + (r.w * k) / (r.bars + 1), r.y, -d + 0.14, 0.16, r.h + rise(r) * (r.bars === 1 ? 0.95 : 0.62), 0.24, M.ashlar, r.frame || col); if (r.arch === 2) this.box(c, sp - 0.1, -d + 0.14, r.w, 0.2, 0.2, M.ashlar, r.frame || col); }
        if (r.frame) { const f = 0.28, g = 0.14; for (let k = 0; k < D.length - 1; k++) { const u = D[k], v = D[k + 1], ox = (x, y) => [x + Math.sign(x - c) * f, y + (y > sp + 0.01 ? f : 0)], U = ox(...u), V = ox(...v); this.quad([u[0], u[1], g], [v[0], v[1], g], [V[0], V[1], g], [U[0], U[1], g], M.ashlar, r.frame); this.quad([U[0], U[1], g], [V[0], V[1], g], [V[0], V[1], 0], [U[0], U[1], 0], M.ashlar, r.frame); } }
      }
      lo = hi;
    });
    return this;
  }
  /** Four walls round a block; rows apply to the sides named in `on` (f +z, b -z, r +x, l -x). */
  hall(x, y, z, w, h, d, mat, col, rows = [], { on = 'fbrl', top = true, topMat = M.lead, topCol = '#8b9191', base = 4 } = {}) {
    const y0 = -base, R = (s) => (on.includes(s) ? rows : []);
    this.at(x, y, z + d / 2, 0, () => this.wall(w, y0, h, mat, col, R('f'))).at(x, y, z - d / 2, Math.PI, () => this.wall(w, y0, h, mat, col, R('b')));
    this.at(x + w / 2, y, z, Math.PI / 2, () => this.wall(d, y0, h, mat, col, R('r'))).at(x - w / 2, y, z, -Math.PI / 2, () => this.wall(d, y0, h, mat, col, R('l')));
    if (top) this.quad([x - w / 2, y + h, z + d / 2], [x + w / 2, y + h, z + d / 2], [x + w / 2, y + h, z - d / 2], [x - w / 2, y + h, z - d / 2], topMat, topCol);
    return this;
  }
  /** Polygonal tower or drum: n faces at distance r, each a wall with openings. from..to: which faces. */
  drum(n, r, x, y, z, h, mat, col, rows = [], { base = 0, top = true, topMat = M.lead, topCol = '#8b9191', from = 0, to = n } = {}) {
    const L = 2 * r * Math.tan(Math.PI / n);
    for (let i = from; i < to; i++) { const a = (i / n) * TAU; this.at(x + Math.sin(a) * r, y, z + Math.cos(a) * r, a, () => this.wall(L, -base, h, mat, col, rows)); }
    if (top) { const o = this.ngon(n, r, x, z); for (let i = 0; i < n; i++) { const a = o[i], b = o[(i + 1) % n]; this.tri([x, y + h, z], [a[0], y + h, a[1]], [b[0], y + h, b[1]], topMat, topCol); } }
    return this;
  }
  /** Byzantine dome: a drum of arched windows with half-columns between them, a scalloped cornice and a lead cap. */
  byzDome(x, y, z, r, { h = r * 0.75, n = 12, rise = r * 0.95, mat = M.brick, col = '#c79a7c', roof = '#8b9494', cross = true } = {}) {
    const L = 2 * r * Math.tan(Math.PI / n);
    this.drum(n, r, x, y, z, h, mat, col, [{ y: h * 0.16, w: L * 0.42, h: h * 0.42, arch: 1, n: 1, d: 0.5, frame: '#d8c4a4' }], { top: false });
    if (this.hi) for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * TAU, R = r / Math.cos(Math.PI / n); this.cyl(x + Math.sin(a) * R, y, z + Math.cos(a) * R, L * 0.11, h, M.ashlar, '#d9ccb2', { seg: 8, cap: false }); this.box(x + Math.sin(a) * R, y + h - 0.2, z + Math.cos(a) * R, L * 0.36, 0.45, L * 0.36, M.ashlar, '#d9ccb2'); }
    this.lathe([[r * 1.0, h - 0.1], [r * 1.1, h + 0.1], [r * 1.1, h + 0.4], [r * 1.0, h + 0.55]], x, y, z, M.ashlar, '#d6c6a8', { seg: 36 });
    this.dome(x, y + h + 0.45, z, r * 1.03, rise, M.lead, roof);
    if (cross) this.cross(x, y + h + 0.4 + rise, z, Math.max(1.6, r * 0.28));
    return this;
  }
  cross(x, y, z, h, col = '#d2a640') { this.cyl(x, y - 0.1, z, h * 0.1, h * 0.25, M.gold, col, { r2: h * 0.05, seg: 8 }); const t = h * 0.08; return this.box(x, y, z, t, h, t, M.gold, col).box(x, y + h * 0.6, z, h * 0.55, t, t, M.gold, col); }
  crescent(x, y, z, h, col = '#d2a640') { this.lathe([[h * 0.12, 0], [h * 0.17, h * 0.1], [h * 0.05, h * 0.25], [h * 0.1, h * 0.36], [0, h * 0.6]], x, y, z, M.gold, col, { seg: 10 }); return this; }
  column(x, y, z, r, h, col = '#ddd3bf', mat = M.plain) { this.box(x, y, z, r * 3, r * 0.8, r * 3, M.ashlar, col); this.lathe([[r * 1.25, r * 0.8], [r, r * 1.4], [r * 0.86, h - r * 2], [r * 1.35, h - r * 0.6]], x, y, z, mat, col, { seg: 12 }); return this.box(x, y + h - r * 0.6, z, r * 3, r * 0.6, r * 3, M.ashlar, col); }
  /** Merlons along the edge of a rectangle. */
  crenels(x, y, z, w, d, mat, col, { m = 1.3, gap = 1.1, h = 1.6, t = 0.7 } = {}) {
    if (!this.hi) { m = 3; gap = 2.6; }
    const run = (L, f) => { const n = Math.max(1, Math.floor((L + gap) / (m + gap))), s = L / n; for (let i = 0; i < n; i++) f(-L / 2 + (i + 0.5) * s); };
    run(w, (q) => { this.box(x + q, y, z + d / 2 - t / 2, m, h, t, mat, col); this.box(x + q, y, z - d / 2 + t / 2, m, h, t, mat, col); });
    run(d - 2 * t, (q) => { this.box(x + w / 2 - t / 2, y, z + q, t, h, m, mat, col); this.box(x - w / 2 + t / 2, y, z + q, t, h, m, mat, col); }); return this;
  }
  roundCrenels(x, y, z, r, mat, col, h = 1.6) { const n = Math.max(6, Math.round((TAU * r) / (this.hi ? 2.5 : 5))); for (let i = 0; i < n; i++) this.at(x, y, z, (i / n) * TAU, () => this.box(0, 0, r - 0.35, (TAU * r * 0.52) / n, h, 0.7, mat, col)); return this; }
  /** Corbel table: small brackets under a projecting parapet, round a rectangle. */
  corbels(x, y, z, w, d, mat, col, step = 1.5, open = false) { if (open) for (const s of [1, -1]) this.box(x + s * (w / 2 - 0.4), y, z, 2, 0.9, d + 1.2, mat, col).box(x, y, z + s * (d / 2 - 0.4), w + 1.2, 0.9, 2, mat, col); else this.box(x, y, z, w + 1.2, 0.9, d + 1.2, mat, col); if (!this.hi) return this; for (const [L, a, o] of [[w, 0, d / 2], [w, Math.PI, d / 2], [d, Math.PI / 2, w / 2], [d, -Math.PI / 2, w / 2]]) { const n = Math.floor(L / step); this.at(x, y, z, a, () => { for (let i = 0; i < n; i++) this.box((i - (n - 1) / 2) * step, -1.1, o + 0.25, 0.5, 1.1, 0.6, mat, col); }); } return this; }
  /** Gothic pinnacle. */
  pinnacle(x, y, z, w, h, col = '#b8ab94', mat = M.stone) { this.box(x, y, z, w, h * 0.45, w, mat, col); if (this.hi) for (let i = 0; i < 4; i++) this.at(x, y + h * 0.45, z, (i * Math.PI) / 2, () => this.tri([-w * 0.55, 0, w * 0.56], [w * 0.55, 0, w * 0.56], [0, w * 1.0, w * 0.5], mat, col)); this.spire(this.hi ? 8 : 4, w * 0.42, x, y + h * 0.45, z, h * 0.5, mat, col); if (this.hi) this.lathe([[0.02, 0], [w * 0.22, w * 0.2], [0.02, w * 0.4]], x, y + h * 0.92, z, mat, col, { seg: 6 }); return this; }
  /** Stepped buttress against a wall facing +x (dir 1) or -x (-1) at x. */
  buttress(x, y, z, dir, depth, w, h, mat, col) { for (const [k, a, b] of [[1, -4, h * 0.45], [0.7, h * 0.45, h * 0.78], [0.45, h * 0.78, h]]) { const d = depth * k; this.box(x + (dir * d) / 2, y + a, z, d, b - a, w, mat, col); const nx = k === 1 ? 0.7 : k === 0.7 ? 0.45 : 0, o = x + dir * depth * nx, e = x + dir * d; const Q = [[e, y + b, z + w / 2], [e, y + b, z - w / 2], [o, y + b + 1.2, z - w / 2], [o, y + b + 1.2, z + w / 2]]; if (dir > 0) this.quad(...Q, mat, col); else this.quad(Q[1], Q[0], Q[3], Q[2], mat, col); } return this; }

  /** Ruin: drops every face above the height the function gives at (x, z). */
  cut(f) { const o = { p: [], n: [], u: [], c: [], m: [] }; for (let i = 0; i < this.p.length; i += 9) { const p = this.p, x = (p[i] + p[i + 3] + p[i + 6]) / 3, y = (p[i + 1] + p[i + 4] + p[i + 7]) / 3, z = (p[i + 2] + p[i + 5] + p[i + 8]) / 3; if (y > f(x, z)) continue; const t = i / 9; for (let j = 0; j < 9; j++) { o.p.push(p[i + j]); o.n.push(this.n[i + j]); o.c.push(this.c[i + j]); } for (let j = 0; j < 6; j++) o.u.push(this.u[t * 6 + j]); for (let j = 0; j < 3; j++) o.m.push(this.m[t * 3 + j]); } return Object.assign(this, o); }

  /** Adds what another Mason has built, moved to (x, y, z). */
  merge(o, x = 0, y = 0, z = 0) { for (let i = 0; i < o.p.length; i += 3) { const v = this._v(o.p[i] + x, o.p[i + 1] + y, o.p[i + 2] + z); this.p.push(...v); } for (const q of ['n', 'u', 'c', 'm']) for (const v of o[q]) this[q].push(v); return this; }

  get triangles() { return this.p.length / 9; }
  geometry(scale = 1) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(scale === 1 ? this.p : this.p.map((v) => v * scale), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aSurf', new THREE.Float32BufferAttribute(this.m, 1)); g.computeBoundingSphere(); return g;
  }
}

const blank = (() => { const t = new THREE.DataArrayTexture(new Uint8Array([128, 128, 255, 255]), 1, 1, 1); t.needsUpdate = true; return t; })();

/** One material for every landmark. layer: the wall scan that suits the site's stone. */
export function landmarkMaterial({ layer = 'castle_wall_varriation', textureSize = 1024, scope, aniso = 8, set = 'wall' } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
  // set 'theo': Constantinople's own masonry, whose scan already carries the bands of brick (uLSet 1).
  const theo = set === 'theo', LY = theo ? THEO_LAYERS : WALL_LAYERS;
  const li = theo ? 1 : Math.max(0, LY.indexOf(layer)), bi = LY.indexOf('castle_brick_02_red'), ai = theo ? 1 : LY.indexOf('large_sandstone_blocks');
  const u = { uLSet: { value: theo ? 1 : 0 }, uLWall: { value: new THREE.Vector2(0, LAYER_SIZE_M.theo_masonry) }, uLRub: { value: theo ? new THREE.Vector2(3, LAYER_SIZE_M.theo_rubble) : new THREE.Vector2(li, LAYER_SIZE_M[LY[li]]) }, tLCol: { value: blank }, tLNH: { value: blank }, tLAR: { value: blank }, uLOn: { value: 0 }, uLStone: { value: new THREE.Vector2(li, LAYER_SIZE_M[LY[li]]) }, uLBrick: { value: new THREE.Vector2(bi, LAYER_SIZE_M.castle_brick_02_red) }, uLAsh: { value: new THREE.Vector2(ai, LAYER_SIZE_M[LY[ai]] || LAYER_SIZE_M.large_sandstone_blocks) } };
  loadPbrSet(set, textureSize, aniso, scope).then((s) => { u.tLCol.value = s.col; u.tLNH.value = s.nh; u.tLAR.value = s.ar; u.uLOn.value = 1; }).catch((e) => console.warn('landmark scans', e));
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSurf; varying float vSurf; varying vec2 vLuv; varying vec3 vLT;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vSurf = aSurf; vLuv = uv;
        { vec3 lt = vec3(normal.z, 0.0, -normal.x); float ll = length(lt); lt = ll < 0.05 || aSurf > 11.5 ? vec3(1.0, 0.0, 0.0) : lt / ll; // heaped stone, timber and earth: one direction for the whole piece
        #ifdef USE_INSTANCING
          // courses run on from one length of wall to the next: u is measured along the wall in the world
          lt = mat3(instanceMatrix) * lt; vLuv.x += dot(instanceMatrix[3].xz, normalize(lt.xz)) * (aSurf > 12.5 && aSurf < 13.5 ? 0.0 : 1.0);
        #endif
        vLT = normalMatrix * lt; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        precision highp sampler2DArray;
        uniform sampler2DArray tLCol; uniform sampler2DArray tLNH; uniform sampler2DArray tLAR; uniform float uLOn; uniform vec2 uLStone; uniform vec2 uLBrick; uniform vec2 uLAsh; uniform float uLSet; uniform vec2 uLWall; uniform vec2 uLRub;
        varying float vSurf; varying vec2 vLuv; varying vec3 vLT;
        float lHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float lNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(lHash(i), lHash(i + vec2(1.0, 0.0)), f.x), mix(lHash(i + vec2(0.0, 1.0)), lHash(i + vec2(1.0, 1.0)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float lS = floor(vSurf + 0.5), lK = 0.0, lRough = 0.88, lMetal = 0.0, lAO = 1.0; vec2 lN = vec2(0.0); vec3 lTile = vec3(uLStone, 0.0);
        float lPx = max(length(dFdx(vLuv)), length(dFdy(vLuv)));      // metres a pixel covers: fine patterns fade before they shimmer
        float lW = lNoise(vLuv * 0.11) * 0.6 + lNoise(vLuv * 0.032 + 7.0) * 0.4, lG = lNoise(vLuv * vec2(1.3, 0.16) + 3.0);
        if (lS > 2.5) lTile = vec3(uLAsh, 0.0);
        else if (lS > 1.5) { if (uLSet > 0.5) lTile = vec3(uLWall, 0.0); else if (mod(floor(vLuv.y / 0.45) + 400.0, 6.0) < 1.5) lTile = vec3(uLBrick, 1.0); }
        else if (lS > 0.5) lTile = vec3(uLBrick, 1.0);
        if (lS > 11.5 && lS < 12.5) lTile = vec3(uLRub, 0.0);
        // Read outside the branches and with explicit gradients: Direct3D allows no implied ones inside them.
        vec2 lOf = vec2(0.0);
        // Each 1.4 m lift of the land walls (a brick band and the stone above it) is its own stretch of the scan, so nothing repeats.
        if (uLSet > 0.5 && lS > 1.5 && lS < 2.5) { float li = floor(vLuv.y / 1.4); lOf = vec2(lHash(vec2(li, 3.7)) * 5.6, floor(lHash(vec2(li, 9.1)) * 4.0) * 1.4); }
        vec2 lq = (vLuv + lOf) / lTile.y, lgx = dFdx(vLuv) / lTile.y, lgy = dFdy(vLuv) / lTile.y; vec3 lp = vec3(lq, lTile.x);
        vec3 sc = textureGrad(tLCol, lp, lgx, lgy).rgb; vec4 nh = textureGrad(tLNH, lp, lgx, lgy); vec4 ar = textureGrad(tLAR, lp, lgx, lgy);
        vec3 av = textureLod(tLCol, lp, 9.0).rgb; // the scan's own mean, so the vertex colour sets the tone
        if (lS < 3.5 || (lS > 11.5 && lS < 12.5)) {
          lK = uLOn;
          vec3 rel = sc / max(av, vec3(0.03));
          vec3 want = lTile.z > 0.5 && lS > 1.5 ? mix(vec3(0.33, 0.175, 0.125), diffuseColor.rgb, 0.3) : diffuseColor.rgb;
          diffuseColor.rgb = mix(diffuseColor.rgb, want * mix(vec3(1.0), rel, lS > 2.5 && uLSet < 0.5 ? 0.5 : 0.95), lK);
          lN = (nh.xy * 2.0 - 1.0) * (uLSet > 0.5 ? 1.15 : lS > 2.5 ? 0.55 : 1.1) * lK; lRough = mix(0.9, ar.g, lK); lAO = mix(1.0, ar.r, lK);
          diffuseColor.rgb *= mix(0.7, 1.12, lW) * mix(0.78, 1.04, lG); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))) * vec3(0.8, 0.78, 0.74), 0.3 * smoothstep(0.45, 0.8, lNoise(vLuv * vec2(0.55, 0.07) + 11.0)));
        } else if (lS < 4.5) { // lead sheets with standing seams
          float f = abs(fract(vLuv.x / 0.75) - 0.5) * 0.75, e = 1.0 - smoothstep(0.0, 0.5, lPx), s = (1.0 - smoothstep(0.02, 0.07, 0.375 - f)) * e, r = (1.0 - smoothstep(0.0, 0.05, abs(fract(vLuv.y / 2.4) - 0.5) * 2.4)) * e;
          diffuseColor.rgb *= mix(0.78, 1.14, lW) * mix(0.85, 1.07, lG) * (1.0 + 0.12 * s - 0.14 * r); lN.x = s * sign(fract(vLuv.x / 0.75) - 0.5) * 0.35; lRough = 0.5; lMetal = 0.25;
        } else if (lS < 5.5 || (lS > 7.5 && lS < 8.5)) { // tiles: rows of round tiles, or flat glazed tiles in a zigzag
          vec2 q = vLuv / vec2(0.24, 0.34); float row = floor(q.y), e = 1.0 - smoothstep(0.05, 0.3, lPx);
          if (lS > 6.0) {
            float zig = abs(fract(vLuv.x / 9.0) - 0.5) * 9.0, b = mod(floor((vLuv.y + zig) / 1.7) + 400.0, 4.0); q.x += mod(row, 2.0) * 0.5;
            diffuseColor.rgb = b < 0.5 ? vec3(0.4, 0.29, 0.1) : b < 1.5 ? vec3(0.075, 0.12, 0.075) : b < 2.5 ? vec3(0.4, 0.38, 0.31) : vec3(0.07, 0.055, 0.045); lRough = 0.38;
          } else { lN.x = sin(fract(q.x) * 6.2832) * 0.55 * e; diffuseColor.rgb *= 1.0 + 0.22 * e * (sin(fract(q.x) * 6.2832 + 1.57)); lRough = 0.88; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.17, 0.12), 0.3 * smoothstep(0.3, 0.95, lNoise(vLuv * 0.45) * 0.6 + lNoise(vLuv * 1.7) * 0.4)); }
          float h = lHash(vec2(floor(q.x), row)); diffuseColor.rgb *= mix(1.0, 0.75 + 0.5 * h, e * 0.8) * mix(0.82, 1.14, lW) * (1.0 - 0.4 * e * smoothstep(0.82, 1.0, fract(q.y))); lN.y = -0.25 * e;
        } else if (lS < 6.5) { // leaded glass in shadow
          float e = 1.0 - smoothstep(0.03, 0.14, lPx); vec2 q = abs(fract(vec2(vLuv.x + vLuv.y, vLuv.x - vLuv.y) / 0.4) - 0.5); diffuseColor.rgb *= 1.0 - 0.6 * e * smoothstep(0.42, 0.47, max(q.x, q.y)); lRough = 0.22;
        } else if (lS < 7.5) { lMetal = 0.85; lRough = 0.32; diffuseColor.rgb *= mix(0.85, 1.1, lW);
        } else if (lS < 9.5) { diffuseColor.rgb *= mix(0.86, 1.1, lW) * mix(0.84, 1.05, lG) * (0.96 + 0.08 * lNoise(vLuv * 5.0)); lN = vec2(lNoise(vLuv * 6.0) - 0.5, lNoise(vLuv * 6.0 + 9.0) - 0.5) * 0.25; lRough = 0.95;
        } else if (lS < 10.5) { // glass mosaic: vine scrolls on gold and green
          float e = 1.0 - smoothstep(0.1, 0.6, lPx); vec2 q = fract(vLuv / vec2(2.6, 3.2)) - 0.5; float r = length(q * vec2(1.0, 1.2)), a = atan(q.y, q.x), s = sin(r * 34.0 + a * 2.0);
          vec3 mz = mix(vec3(0.03, 0.1, 0.075), vec3(0.42, 0.3, 0.09), smoothstep(-0.3, 0.3, s)); mz = mix(mz, vec3(0.05, 0.1, 0.17), smoothstep(0.44, 0.52, r)); diffuseColor.rgb = mix(vec3(0.2, 0.18, 0.08), mz, e) * mix(0.85, 1.1, lW) * (0.8 + 0.4 * lHash(floor(vLuv * 24.0)) * (1.0 - smoothstep(0.01, 0.06, lPx)) + 0.2 * smoothstep(0.01, 0.06, lPx)); lRough = 0.4;
        } else if (lS > 12.5 && lS < 13.5) { // timber: grain along v
          float e = 1.0 - smoothstep(0.01, 0.06, lPx), gr = lNoise(vLuv * vec2(46.0, 2.2)), ck = smoothstep(0.62, 0.8, lNoise(vLuv * vec2(17.0, 0.7) + 5.0)); diffuseColor.rgb *= mix(1.0, (0.72 + 0.5 * gr) * (1.0 - 0.45 * ck), e) * mix(0.8, 1.15, lW); lN.x = (gr - 0.5) * 0.5 * e; lRough = 0.86;
        } else if (lS > 13.5) { // trodden earth, clods and thin grass
          float a = lNoise(vLuv * 1.6), b = lNoise(vLuv * 7.0), c = lNoise(vLuv * 27.0), e = 1.0 - smoothstep(0.01, 0.08, lPx); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.105, 0.13, 0.045), smoothstep(0.5, 0.8, a * 0.7 + lW * 0.45) * 0.7) * (0.72 + 0.35 * b + 0.25 * mix(0.5, c, e)); lN = (vec2(b, lNoise(vLuv * 7.0 + 40.0)) - 0.5) * 0.7 + (vec2(c, lNoise(vLuv * 27.0 + 40.0)) - 0.5) * 0.8 * e; lRough = 0.98;
        } else diffuseColor.rgb *= mix(0.88, 1.08, lW);
        if (vLuv.y < 3.0 && lS < 3.5) diffuseColor.rgb *= 1.0 - 0.15 * smoothstep(3.0, 0.0, vLuv.y);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = lRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = lMetal;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 lT = vLT - normal * dot(vLT, normal); lT = dot(lT, lT) > 1e-3 ? normalize(lT) : normalize(cross(normal, vec3(0.31, 0.9, 0.17))); vec3 lB = cross(normal, lT); normal = normalize(normal + lT * lN.x + lB * lN.y); }`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n        reflectedLight.indirectDiffuse *= lAO;');
  };
  m.customProgramCacheKey = () => 'landmark';
  return m;
}
