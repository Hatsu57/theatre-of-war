// Camp tents, modelled in metres as real ones were pitched: a cloth wall sewn from loom-width strips and laced to
// poles, a roof of tapering panels over one or two centre poles, a scalloped valance over the join, guy ropes to
// pegs, and a doorway with its two flaps tied back. The cloth has an outer face and a lining, so nothing shows
// through it; inside are the ground cloth or carpets, bedding, chests and a lamp. solids.js keeps the observer out
// of the cloth and lets him in by the door.
import * as THREE from 'three';

export const P = { wall: 0, roof: 1, valance: 2, rope: 3, prop: 4, rug: 5, brass: 6, earth: 7 };
const TAU = Math.PI * 2;

/**
 * The kinds of tent. R radius, L half the distance between its two poles (0: one pole), wall and apex heights,
 * dw half the door's width, dh its height, awn: how far an awning reaches out over the door.
 */
export const TENTS = {
  bell: { R: 2.75, L: 0, wall: 1.86, apex: 3.75, dw: 0.62, dh: 1.76, awn: 0, ropes: 12, props: 'soldiers' },
  oval: { R: 2.6, L: 1.5, wall: 1.9, apex: 3.9, dw: 0.62, dh: 1.78, awn: 0, ropes: 14, props: 'soldiers' },
  pavilion: { R: 4.6, L: 0, wall: 2.25, apex: 6.1, dw: 0.85, dh: 2.05, awn: 2.5, ropes: 16, props: 'officer' },
  great: { R: 6.2, L: 3.2, wall: 2.7, apex: 8.2, dw: 1.15, dh: 2.35, awn: 3.6, ropes: 22, props: 'lord' },
  otag: { R: 8.4, L: 6.5, wall: 3.3, apex: 11, dw: 1.7, dh: 2.75, awn: 5.2, ropes: 30, props: 'sultan' },
};

export class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.a = []; this.d = []; this.t = []; this.i = []; this.inside = 0; this.st = [new THREE.Matrix4()]; this._c = new THREE.Color(); }
  /** Vertex: position, normal, uv in metres, part, freedom to move, outward direction, tone. ao 0..1 */
  v(x, y, z, nx, ny, nz, u, w, part, flex = 0, dx = 0, dz = 0, tone = null, ao = 1) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, w); this.a.push(part, flex, this.inside, ao); this.d.push(dx, dz);
    if (tone) { this._c.set(tone); this.t.push(this._c.r, this._c.g, this._c.b); } else this.t.push(1, 1, 1);
    return this.p.length / 3 - 1;
  }
  quads(b, cols, rows, flip = false) { for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const a = b + r * (cols + 1) + c, d = a + cols + 1; if (flip) this.i.push(a, d, a + 1, a + 1, d, d + 1); else this.i.push(a, a + 1, d, a + 1, d + 1, d); } }
  tri(a, b, c, part, tone, ao = 1) { const u = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), w = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), n = u.cross(w).normalize(); const i = [a, b, c].map((q) => this.v(...q, n.x, n.y, n.z, q[0] + q[2], q[1], part, 0, 0, 0, tone, ao)); this.i.push(...i); }
  quad(a, b, c, d, part, tone, ao) { this.tri(a, b, c, part, tone, ao); this.tri(a, c, d, part, tone, ao); }
  /** Round bar from a to b. */
  bar(a, b, r, part, tone, { seg = 6, r2 = r, cap = false, flex = null, div = 1, sag = 0, dir = [0, 0], ao = 1 } = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), D = B.clone().sub(A), len = D.length(); D.normalize();
    const s = Math.abs(D.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), X = s.cross(D).normalize(), Y = D.clone().cross(X), b0 = this.p.length / 3;
    for (let k = 0; k <= div; k++) {
      const t = k / div, c = A.clone().lerp(B, t), rr = r + (r2 - r) * t; c.y -= sag * Math.sin(Math.PI * t);
      for (let i = 0; i <= seg; i++) { const q = (i / seg) * TAU, n = X.clone().multiplyScalar(Math.cos(q)).addScaledVector(Y, Math.sin(q)); this.v(c.x + n.x * rr, c.y + n.y * rr, c.z + n.z * rr, n.x, n.y, n.z, (i / seg) * TAU * r, t * len, part, flex ? flex(t) : 0, dir[0], dir[1], tone, ao); }
    }
    this.quads(b0, seg, div);
    if (cap) { const e = [B, ...Array.from({ length: seg }, (_, i) => { const q = (i / seg) * TAU; return B.clone().addScaledVector(X, Math.cos(q) * r2).addScaledVector(Y, Math.sin(q) * r2); })]; for (let i = 0; i < seg; i++) this.tri(e[0].toArray(), e[1 + i].toArray(), e[1 + ((i + 1) % seg)].toArray(), part, tone, ao); }
  }
  /** Box with softened top edges, on its base, turned by yaw. */
  box(x, y, z, w, h, d, yaw, part, tone, { bevel = 0.03, ao = 1, top = tone } = {}) {
    const c = Math.cos(yaw), s = Math.sin(yaw), q = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c], a = w / 2, b = d / 2, e = Math.min(bevel, h * 0.45, a * 0.4, b * 0.4), H = h - e;
    const lo = [[-a, b], [a, b], [a, -b], [-a, -b]], hi = lo.map(([i, j]) => [i - Math.sign(i) * e, j - Math.sign(j) * e]);
    for (let i = 0; i < 4; i++) { const m = lo[i], n = lo[(i + 1) % 4], u = hi[i], v = hi[(i + 1) % 4]; this.quad(q(m[0], 0, m[1]), q(n[0], 0, n[1]), q(n[0], H, n[1]), q(m[0], H, m[1]), part, tone, ao * 0.85); this.quad(q(m[0], H, m[1]), q(n[0], H, n[1]), q(v[0], h, v[1]), q(u[0], h, u[1]), part, top, ao); }
    this.quad(...hi.map(([i, j]) => q(i, h, j)), part, top, ao);
  }
  /** Turned shape on an upright axis: profile [[r, y], ...]. */
  turn(x, y, z, prof, part, tone, seg = 10, ao = 1) {
    const b0 = this.p.length / 3; let len = 0;
    prof.forEach(([r, h], j) => { const q = prof[Math.max(0, j - 1)], w = prof[Math.min(prof.length - 1, j + 1)], dr = w[0] - q[0], dh = w[1] - q[1], l = Math.hypot(dr, dh) || 1; if (j) len += Math.hypot(r - prof[j - 1][0], h - prof[j - 1][1]);
      for (let i = 0; i <= seg; i++) { const a = (i / seg) * TAU, sx = Math.sin(a), cz = Math.cos(a); this.v(x + sx * r, y + h, z + cz * r, (sx * dh) / l, -dr / l, (cz * dh) / l, a * 0.1, len, part, 0, 0, 0, tone, ao); } });
    this.quads(b0, seg, prof.length - 1);
  }
  build() {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('uv', f(this.u, 2)); g.setAttribute('aA', f(this.a, 4)); g.setAttribute('aDir', f(this.d, 2)); g.setAttribute('aTone', f(this.t, 3)); g.setIndex(this.i);
    g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}

/** Outline of the tent: distance u along it from the middle of the door (towards +x) → point, outward normal. r: radius there. */
function outline(T) {
  const { R, L } = T, arc = Math.PI * R, per = 2 * arc + 4 * L;
  const at = (u, r = R) => {
    u = ((u % per) + per) % per;
    if (u < L) return [u, r, 0, 1];
    u -= L; if (u < arc) { const a = u / R; return [L + Math.sin(a) * r, Math.cos(a) * r, Math.sin(a), Math.cos(a)]; }
    u -= arc; if (u < 2 * L) return [L - u, -r, 0, -1];
    u -= 2 * L; if (u < arc) { const a = Math.PI + u / R; return [-L + Math.sin(a) * r, Math.cos(a) * r, Math.sin(a), Math.cos(a)]; }
    u -= arc; return [-L + u, r, 0, 1];
  };
  return { per, at };
}
const hash = (n) => { const s = Math.sin(n * 91.7) * 43758.5; return s - Math.floor(s); };

/** level 0: cloth inside and out, furnished; 1: cloth, ropes and flaps; 2: the shape alone with its dark doorway. */
export function tentGeometry(kind = 'bell', level = 0) {
  const T = TENTS[kind], { R, L, wall, apex, dw, dh } = T, G = new Geo(), { per, at } = outline(T), rich = T.props !== 'soldiers';
  const N = [Math.max(36, Math.round(per / 0.32)), Math.max(16, Math.round(per / 0.9)), 10][level], over = rich ? 0.16 : 0.1;
  const rise = apex - wall, topR = 0.07, prof = (t) => (1 - t) - 0.075 * Math.sin(Math.PI * Math.pow(t, 0.8)); // canvas hangs a little hollow
  const ropeGap = per / T.ropes, sagU = (u) => { const f = (((u / ropeGap) % 1) + 1) % 1; return Math.sin(Math.PI * f); };
  const fold = (u, y) => (level ? 0 : 0.012 * Math.sin(u * 9.1 + Math.sin(u * 2.3) * 2) * Math.sin(Math.PI * Math.min(1, y / wall)) + 0.008 * Math.sin(u * 23 + y * 2));
  // ---- wall: open from door post to door post, closed again above the door ----
  const wallStrip = (u0, u1, y0, y1, cols, rows, off, inner) => {
    const b = G.p.length / 3; G.inside = inner ? 1 : 0;
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
      const u = u0 + ((u1 - u0) * c) / cols, y = y0 + ((y1 - y0) * r) / rows, s = sagU(u) * Math.sin(Math.PI * (y / wall)), [x, z, nx, nz] = at(u), d = off + fold(u, y) - 0.03 * s, sg = inner ? -1 : 1;
      const sl = level ? 0 : 0.11 * Math.cos(u * 9.1 + Math.sin(u * 2.3) * 2) * Math.sin(Math.PI * Math.min(1, y / wall)), tx = nz, tz = -nx;
      let mx = nx - tx * sl, mz = nz - tz * sl; const l = Math.hypot(mx, mz); mx /= l; mz /= l;
      G.v(x + nx * d, y, z + nz * d, mx * sg, 0.02, mz * sg, u, y, P.wall, s * 0.7, nx, nz, null, (inner ? 0.75 : 1) * (0.72 + 0.28 * Math.min(1, y / 0.5)) * (inner ? 1 : 1 - 0.25 * Math.max(0, 1 - (wall - y) / 0.3)));
    }
    G.quads(b, cols, rows, inner); G.inside = 0;
  };
  const rows = [4, 2, 1][level], foot = -0.45; // the hem is dug in and earth heaped on it
  if (level < 2) {
    for (const [off, inner] of [[0, false], [-0.03, true]]) {
      wallStrip(dw, per - dw, foot, wall, N, rows + 1, off, inner);
      wallStrip(-dw, dw, dh, wall, 3, 1, off, inner);
      if (T.L === undefined) return null;
    }
    // edges of the opening
    const edge = (u, y0, y1, s) => { const [x, z, nx, nz] = at(u), a = [x, y0, z], b = [x - nx * 0.03, y0, z - nz * 0.03]; if (s > 0) G.quad(b, a, [a[0], y1, a[2]], [b[0], y1, b[2]], P.wall, null, 0.8); else G.quad(a, b, [b[0], y1, b[2]], [a[0], y1, a[2]], P.wall, null, 0.8); };
    edge(dw, foot, dh, -1); edge(-dw, foot, dh, 1);
    G.quad([-dw, dh, R - 0.03], [dw, dh, R - 0.03], [dw, dh, R], [-dw, dh, R], P.wall, null, 0.6);
  } else {
    wallStrip(0, per, foot, wall, N, 1, 0, false);
    G.quad([-dw, 0, R + 0.02], [dw, 0, R + 0.02], [dw, dh, R + 0.02], [-dw, dh, R + 0.02], P.prop, '#17130f');
  }
  // ---- roof ----
  const RR = [9, 5, 2][level];
  for (const inner of level < 2 ? [false, true] : [false]) {
    const b = G.p.length / 3; G.inside = inner ? 1 : 0; const slope = Math.hypot(R, rise);
    for (let r = 0; r <= RR; r++) for (let c = 0; c <= N; c++) {
      const u = (per * c) / N, t = r / RR, s = sagU(u) * (1 - t), k = prof(t), rad = Math.max(topR, (R + over) * k + topR * t) - (inner ? 0.03 : 0), [x, z, nx, nz] = at(u, rad), y = wall + 0.02 + rise * t - (inner ? 0.035 : 0) - 0.05 * s * (1 - t) - (r === 0 ? over * 0.35 : 0);
      const e = 0.02, dr = (prof(Math.min(1, t + e)) - prof(Math.max(0, t - e))) / (Math.min(1, t + e) - Math.max(0, t - e)) * R, l = Math.hypot(rise, dr), sg = inner ? -1 : 1;
      G.v(x, y, z, (nx * rise / l) * sg, (-dr / l) * sg, (nz * rise / l) * sg, u, wall + t * slope, P.roof, sagU(u) * Math.sin(Math.PI * t) * (1 - t * 0.5), nx, nz, null, inner ? 0.62 + 0.2 * (1 - t) : 1 - 0.12 * t);
    }
    G.quads(b, N, RR, inner); G.inside = 0;
  }
  // the ridge between two poles
  // ---- valance: a scalloped band over the join of roof and wall ----
  {
    const b = G.p.length / 3, h = rich ? 0.34 : 0.2, sc = rich ? 0.36 : 0.3, n = level === 0 ? Math.round(per / 0.09) : level === 1 ? N * 2 : N;
    for (let r = 0; r <= 1; r++) for (let c = 0; c <= n; c++) { const u = (per * c) / n, [x, z, nx, nz] = at(u, R + over + 0.012 + r * 0.02), f = Math.abs((((u / sc) % 1) + 1) % 1 - 0.5) * 2, dq = Math.abs(((u + per / 2) % per) - per / 2) < dw + 0.12 ? 0.45 : 1, y = wall - over * 0.33 - 0.05 * sagU(u) - r * h * dq * (level < 2 ? 0.62 + 0.38 * (1 - f * f) : 0.85); G.v(x, y, z, nx, 0, nz, u, r, P.valance, r, nx, nz); }
    G.quads(b, n, 1, true);
    if (level === 0) { const b2 = G.p.length / 3; for (let r = 0; r <= 1; r++) for (let c = 0; c <= n; c++) { const o = (b + r * (n + 1) + c); G.v(G.p[o * 3], G.p[o * 3 + 1], G.p[o * 3 + 2], -G.n[o * 3], 0, -G.n[o * 3 + 2], G.u[o * 2], G.u[o * 2 + 1], P.valance, G.a[o * 4 + 1], G.d[o * 2], G.d[o * 2 + 1], null, 0.6); } G.quads(b2, n, 1, false); }
  }
  const poleTone = rich ? '#8c2a1e' : '#6d5236', pr = rich ? 0.075 + R * 0.006 : 0.05;
  if (level < 2) {
    // ---- ropes and pegs ----
    for (let k = 0; k < T.ropes; k++) {
      const u = (k + (rich ? 0.5 : 0.5)) * ropeGap, [x, z, nx, nz] = at(u, R + over); if (Math.abs(((u + per / 2) % per) - per / 2) < dw + (T.awn ? 0.8 : 0.15)) continue;
      const run = wall * 1.05 + 0.5, [px, pz] = [x + nx * run, z + nz * run];
      G.bar([x, wall - 0.03, z], [px, 0.1, pz], 0.0085, P.rope, '#8a7a58', { seg: level ? 3 : 5, div: level ? 1 : 3, sag: 0.05, flex: (t) => Math.sin(Math.PI * t), dir: [nx, nz] });
      G.bar([px + nx * 0.05, -0.2, pz + nz * 0.05], [px - nx * 0.05, 0.2, pz - nz * 0.05], 0.03, P.prop, '#5d452c', { seg: level ? 4 : 6, r2: 0.022, cap: true });
    }
    // ---- poles ----
    for (const s of L ? [-1, 1] : [0]) {
      G.inside = 1; G.bar([s * L, -0.3, 0], [s * L, apex - 0.02, 0], pr, P.prop, poleTone, { seg: level ? 6 : 12, ao: 0.8 }); G.inside = 0;
      if (rich) { G.turn(s * L, apex - 0.05, 0, [[pr * 1.9, 0], [pr * 0.9, 0.12], [pr * 0.7, 0.3], [pr * 1.8, 0.45], [pr * 2.1, 0.6], [pr * 1.3, 0.76], [pr * 0.5, 0.86], [pr * 1.0, 0.95], [0.004, 1.25]], P.brass, '#d9a63c', level ? 6 : 14); } else G.bar([s * L, apex - 0.02, 0], [s * L, apex + 0.22, 0], pr, P.prop, poleTone, { seg: 6, r2: pr * 0.4, cap: true });
    }
    for (const s of [-1, 1]) G.bar([s * (dw + 0.02), -0.2, R + 0.02], [s * (dw + 0.02), wall, R + 0.02], rich ? 0.045 : 0.03, P.prop, poleTone, { seg: level ? 5 : 8 });
    // ---- the flaps, tied back to the door posts ----
    for (const s of [-1, 1]) for (const face of level ? [1] : [1, -1]) {
      const b = G.p.length / 3, C = level ? 5 : 14, Rr = level ? 4 : 10, tie = dh * 0.52;
      for (let r = 0; r <= Rr; r++) for (let c = 0; c <= C; c++) {
        const y = 0.04 + (dh + 0.06 - 0.04) * (r / Rr), q = c / C, k = y > tie ? Math.pow((y - tie) / (dh - tie), 1.4) : 0.35 * Math.pow((tie - y) / tie, 0.7), w = dw * (0.16 + 0.74 * k), out = 0.05 + 0.03 * k, pl = Math.sin(q * Math.PI * 7) * (0.05 - 0.028 * k), dp = Math.cos(q * Math.PI * 7);
        const x = s * (dw + 0.06 - q * w), z = R + 0.03 + out + pl, l = Math.hypot(1, dp * 0.9);
        G.v(x, y, z, (s * dp * 0.9 / l) * face, 0, face / l, q * dw * 1.3 + (s > 0 ? 0 : 5), y, P.wall, q * 0.35 * (y > tie ? 0.3 : 1), 0, 1, null, 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(q * Math.PI * 7)));
      }
      G.quads(b, C, Rr, (s > 0) === (face > 0));
      if (face > 0) G.bar([s * (dw + 0.07), tie, R + 0.0], [s * (dw - dw * 0.2), tie - 0.02, R + 0.15], 0.018, P.rope, '#7d2a20', { seg: 5 });
    }
    // ---- awning over the door on two poles ----
    if (T.awn) {
      const w = dw + 1.0, z0 = R + over * 0.5, z1 = R + T.awn, y0 = wall + 0.18, y1 = Math.max(2.25, wall - 0.1), C = level ? 6 : 16, Rr = level ? 3 : 8;
      for (const face of [1, -1]) { const b = G.p.length / 3; for (let r = 0; r <= Rr; r++) for (let c = 0; c <= C; c++) { const t = r / Rr, q = (c / C) * 2 - 1, x = q * w * (0.86 + 0.14 * t), z = z0 + (z1 - z0) * t, y = y0 + (y1 - y0) * t - 0.16 * Math.sin(Math.PI * t) - 0.1 * (1 - q * q) * t ; G.v(x, y, z, 0, face, 0.12 * face, x + 40, wall + t * T.awn, P.roof, Math.sin(Math.PI * t) * 0.5, 0, 1, null, face > 0 ? 1 : 0.7); } G.quads(b, C, Rr, face > 0); }
      const b = G.p.length / 3, n = level ? 10 : 40; // hanging border
      for (let r = 0; r <= 1; r++) for (let c = 0; c <= n; c++) { const q = (c / n) * 2 - 1, f = Math.abs((((q * w) / 0.36) % 1 + 1) % 1 - 0.5) * 2; G.v(q * w, y1 - 0.1 * (1 - q * q) - r * 0.3 * (0.62 + 0.38 * (1 - f * f)), z1 + 0.01, 0, 0, 1, q * w + 20, r, P.valance, r, 0, 1); } G.quads(b, n, 1, true);
      for (const s of [-1, 1]) { G.bar([s * w, -0.25, z1], [s * w, y1 + 0.02, z1], 0.05, P.prop, poleTone, { seg: level ? 5 : 8 }); G.turn(s * w, y1, z1, [[0.05, 0], [0.09, 0.1], [0.07, 0.2], [0.004, 0.36]], P.brass, '#d9a63c', level ? 5 : 8);
        G.bar([s * w, y1, z1], [s * (w + 1.2), 0.08, z1 + 1.9], 0.0085, P.rope, '#8a7a58', { seg: 3, sag: 0.04, flex: (t) => Math.sin(Math.PI * t), dir: [0, 1] }); G.bar([s * (w + 1.2), -0.2, z1 + 1.95], [s * (w + 1.2), 0.2, z1 + 1.85], 0.03, P.prop, '#5d452c', { seg: 5, cap: true }); }
    }
    // earth heaped on the hem
    const b = G.p.length / 3, n = level ? 18 : 48; for (let r = 0; r <= 2; r++) for (let c = 0; c <= n; c++) { const u = dw + 0.12 + ((per - 2 * dw - 0.24) * c) / n, e = 0.3 + 0.12 * hash(c + 3), rr = R + [0.0, e * 0.42, e][r], [x, z, nx, nz] = at(u, rr); G.v(x, [0.1 + 0.05 * hash(c), 0.07 + 0.03 * hash(c + 9), -0.12][r], z, nx * 0.4, 0.9, nz * 0.4, x, z, P.earth, 0, 0, 0, null, 0.85); } G.quads(b, n, 2, true);
  }
  if (level === 0) furnish(G, T, at, per); else if (level === 1) { G.inside = 1; const n = 14; for (let c = 0; c < n; c++) { const a = at(((c + 0) / n) * per, R * 0.97), d = at(((c + 1) / n) * per, R * 0.97); G.i.push(G.v(0, 0.03, 0, 0, 1, 0, 0, 0, P.rug), G.v(a[0], 0.03, a[1], 0, 1, 0, a[0], a[1], P.rug, 0, 0, 0, null, 0.5), G.v(d[0], 0.03, d[1], 0, 1, 0, d[0], d[1], P.rug, 0, 0, 0, null, 0.5)); } G.inside = 0; }
  return G.build();
}

/** What stands inside, clear of the door and the way to the middle. */
function furnish(G, T, at, per) {
  const { R, L, wall, dw } = T; G.inside = 1;
  const n = 40, rings = 4, b = G.p.length / 3;
  for (let r = 0; r <= rings; r++) for (let c = 0; c <= n; c++) { const t = r / rings, u = (c / n) * per, [x, z] = at(u, Math.max(0.001, R * 0.985 * t)); G.v(x, 0.03, z, 0, 1, 0, x, z, P.rug, 0, 0, 0, null, 1 - 0.5 * t * t); }
  G.quads(b, n, rings, true);
  const chest = (x, z, yaw, w = 0.85, tone = '#5a3a22') => { G.box(x, 0.03, z, w, 0.42, 0.42, yaw, P.prop, tone, { bevel: 0.05, ao: 0.8, top: '#6b4629' }); const c = Math.cos(yaw), s = Math.sin(yaw); for (const k of [-0.32, 0, 0.32]) G.box(x + k * w * c, 0.028, z - k * w * s, 0.045, 0.432, 0.432, yaw, P.brass, '#4a4038', { bevel: 0.05, ao: 0.8 }); };
  const bed = (x, z, yaw, tone, tone2) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), q = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    G.box(x, 0.03, z, 0.68, 0.11, 1.8, yaw, P.prop, '#b9a883', { bevel: 0.05, ao: 0.8 });
    const [bx, bz] = q(0, -0.18); G.box(bx, 0.06, bz, 0.74, 0.115, 1.3, yaw, P.prop, tone, { bevel: 0.05, ao: 0.85, top: tone }); const [sx, sz] = q(0, 0.42); G.box(sx, 0.07, sz, 0.745, 0.115, 0.16, yaw, P.prop, tone2, { bevel: 0.04, ao: 0.9 });
    const [px, pz] = q(0, 0.72), a = q(-0.26, 0.72), d = q(0.26, 0.72); G.bar([a[0], 0.2, a[1]], [d[0], 0.2, d[1]], 0.085, P.prop, '#d8cdb4', { seg: 9, cap: true, ao: 0.9 }); G.bar([px, 0.2, pz], [a[0], 0.2, a[1]], 0.085, P.prop, '#d8cdb4', { seg: 9, cap: true, ao: 0.9 });
  };
  const jar = (x, z, k = 1, tone = '#9a5a38') => G.turn(x, 0.03, z, [[0.07 * k, 0], [0.15 * k, 0.12 * k], [0.17 * k, 0.26 * k], [0.1 * k, 0.4 * k], [0.055 * k, 0.45 * k], [0.075 * k, 0.5 * k], [0.05 * k, 0.5 * k]], P.prop, tone, 12, 0.85);
  const lamp = (x, y, z) => { G.bar([x, y + 0.5, z], [x, y + 0.16, z], 0.004, P.prop, '#3a3028', { seg: 3 }); G.turn(x, y, z, [[0.01, -0.03], [0.05, 0], [0.07, 0.05], [0.045, 0.1], [0.05, 0.16], [0.01, 0.2]], P.brass, '#c99a3e', 10); };
  const blankets = [['#7c2b22', '#c7a65a'], ['#3d4a58', '#c9bfa6'], ['#59593c', '#b98c4a'], ['#6b4a2e', '#d2c4a0'], ['#8a4a26', '#33425a'], ['#5a2b3a', '#c7b07a']];
  if (T.props === 'soldiers') {
    // Bedrolls with their heads to the wall all round, the men's chest and jar, arms leaned on a rack round the pole.
    const k = L ? 7 : 6; for (let i = 0; i < k; i++) { const u = per * ((i + 1) / (k + 1)) , [, , nx, nz] = at(u), [x, z] = at(u, R - 1.06); bed(x, z, Math.atan2(nx, nz), ...blankets[(i * 5 + 1) % 6]); }
    chest(-(dw + 0.62), R - 0.95 - (L ? 0 : 0.12), 0.35, 0.7); jar(dw + 0.55, R - 0.85); jar(dw + 0.85, R - 1.1, 0.7, '#7d6a4e'); lamp(0.16, wall - 0.1, 0.05);
    for (let i = 0; i < 4; i++) { const a = 2.4 + i * 0.5; G.bar([Math.sin(a) * 0.36, 0.03, Math.cos(a) * 0.36], [Math.sin(a) * 0.07, 2.25 + i * 0.07, Math.cos(a) * 0.07], 0.014, P.prop, '#7a5a38', { seg: 5 }); G.bar([Math.sin(a) * 0.07, 2.25 + i * 0.07, Math.cos(a) * 0.07], [Math.sin(a) * 0.04, 2.5 + i * 0.07, Math.cos(a) * 0.04], 0.022, P.brass, '#8b9094', { seg: 4, r2: 0.002 }); }
  } else {
    // A low divan along the back with its cushions, carpets, a tray table with ewer and cups, chests, lamps on stands.
    const S = T.props === 'sultan', back = -(R - (S ? 1.9 : 1.0)), dl = S ? 5.4 : L ? 4.4 : 3.0;
    if (S) { G.box(0, 0.0, back, dl + 2.6, 0.24, 2.9, 0, P.rug, '#ffffff', { bevel: 0.03 }); }
    const y0 = S ? 0.24 : 0.03;
    G.box(0, y0, back, dl, 0.34, 0.95, 0, P.prop, S ? '#7d1c1c' : '#7c2b22', { bevel: 0.06, top: S ? '#8f2020' : '#8a3127' });
    for (let i = 0; i < Math.round(dl / 0.72); i++) { const x = (i - (Math.round(dl / 0.72) - 1) / 2) * 0.72; G.box(x, y0 + 0.33, back - 0.3, 0.6, 0.4, 0.2, 0, P.prop, ['#c69a3c', '#2e5140', '#8f2020', '#33456b'][i % 4], { bevel: 0.08, ao: 0.9 }); }
    if (S) { // the throne: a low golden seat under its own canopy posts
      G.box(0, y0, back + 0.25, 1.5, 0.5, 1.15, 0, P.brass, '#c9973a', { bevel: 0.05 }); G.box(0, y0 + 0.5, back + 0.28, 1.3, 0.14, 0.95, 0, P.prop, '#7a1522', { bevel: 0.06 }); G.box(0, y0 + 0.5, back - 0.26, 1.5, 0.75, 0.1, 0, P.brass, '#c9973a', { bevel: 0.05 });
      for (const s of [-1, 1]) { G.bar([s * 0.8, y0, back + 0.8], [s * 0.8, y0 + 2.3, back + 0.8], 0.035, P.brass, '#c9973a', { seg: 8 }); G.bar([s * 0.8, y0, back - 0.35], [s * 0.8, y0 + 2.3, back - 0.35], 0.035, P.brass, '#c9973a', { seg: 8 }); } G.box(0, y0 + 2.3, back + 0.22, 1.9, 0.12, 1.5, 0, P.prop, '#7a1522', { bevel: 0.05 });
    }
    const tx = R * 0.3, tz = -R * 0.18; G.turn(tx, 0.03, tz, [[0.3, 0], [0.28, 0.28], [0.46, 0.33], [0.47, 0.37], [0, 0.355]], P.brass, '#b98a3a', 18); G.turn(tx - 0.1, 0.38, tz, [[0.05, 0], [0.09, 0.08], [0.03, 0.2], [0.05, 0.26]], P.brass, '#cfa24a', 10); for (const [a, c] of [[0.18, 0.1], [0.05, 0.25], [0.2, -0.12]]) G.turn(tx + a, 0.38, tz + c, [[0.02, 0], [0.04, 0.06], [0.035, 0.06]], P.brass, '#cfa24a', 7);
    chest(-R * 0.72, -R * 0.12, 1.35, 1.1); chest(-R * 0.66, R * 0.25, 1.85, 0.95, '#4b2f1c'); chest(R * 0.72, -R * 0.1, 1.75, 1.1, '#4b2f1c'); jar(R * 0.62, R * 0.42, 1.3); jar(R * 0.5, R * 0.55, 0.9, '#8a4a30');
    for (const s of [-1, 1]) { const x = s * (dl / 2 + 0.55), z = back + 0.35; G.turn(x, 0.03, z, [[0.17, 0], [0.05, 0.08], [0.028, 0.2], [0.028, 1.2], [0.12, 1.28], [0.13, 1.33], [0.02, 1.32]], P.brass, '#c2903a', 10); G.bar([x, 1.34, z], [x, 1.58, z], 0.03, P.prop, '#efe6cf', { seg: 7, cap: true }); }
    // the arms of the house: spears, a shield and a bow case on a stand
    for (let i = 0; i < 5; i++) G.bar([-R * 0.45 - i * 0.12, 0.03, back * 0.72], [-R * 0.45 - i * 0.12, 2.3, back * 0.72 - 0.22], 0.015, P.prop, '#6b4a2e', { seg: 5 });
    lamp(L ? L + 0.3 : 0.3, wall - 0.05, 0.1); if (L) lamp(-L - 0.3, wall - 0.05, 0.1);
  }
  G.inside = 0;
}

/** Where a tent of this kind stops the observer, for solids.js. s: its scale. */
export function tentSolid(solids, kind, x, y, z, yaw, s = 1, gx = 0, gz = 0) {
  const T = TENTS[kind], c = Math.cos(yaw), q = Math.sin(yaw), W = (lx, lz) => [x + (lx * c + lz * q) * s, z + (-lx * q + lz * c) * s];
  solids.tent({ x, y, z, yaw, R: T.R * s, L: T.L * s, wall: T.wall * s, apex: T.apex * s, dw: T.dw * s, dh: T.dh * s, gx, gz });
  for (const k of T.L ? [-1, 1] : [0]) { const [px, pz] = W(k * T.L, 0); solids.post(px, pz, 0.12 * s, y, y + T.apex * s); }
  if (T.awn) for (const k of [-1, 1]) { const [px, pz] = W(k * (T.dw + 1), T.R + T.awn); solids.post(px, pz, 0.07 * s, y, y + T.wall * s); }
  const S = T.props;
  if (S !== 'soldiers') { const back = -(T.R - (S === 'sultan' ? 1.9 : 1.0)), dl = S === 'sultan' ? 5.4 : T.L ? 4.4 : 3, [bx, bz] = W(0, back); solids.block(bx, bz, yaw, (dl / 2) * s, 0.55 * s, y, y + 0.75 * s); for (const [a, b, r] of [[-0.72, -0.12, 0.5], [-0.66, 0.25, 0.45], [0.72, -0.1, 0.5]]) { const [px, pz] = W(a * T.R, b * T.R); solids.post(px, pz, r * s, y, y + 0.5); } const [tx, tz] = W(T.R * 0.3, -T.R * 0.18); solids.post(tx, tz, 0.45 * s, y, y + 0.48); }
}

/**
 * Cloth and furniture. weather: { wind 0..1, wet } from the record; time: shared { value }; sun: direction to it.
 * ornate: the pavilions of rank, with their sewn-on arcades; the instance colour is the cloth.
 */
export function tentMaterial({ time, weather, ottoman, ornate = false, sun = new THREE.Vector3(0.5, 0.7, 0.4), sunI = 1 }) {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.93, metalness: 0 });
  const u = { uTime: time, uWind: { value: weather.wind ?? 0.12 }, uWet: { value: weather.wet ? 1 : 0 }, uOtt: { value: ottoman ? 1 : 0 }, uOrn: { value: ornate ? 1 : 0 }, uTSun: { value: new THREE.Vector4(sun.x, sun.y, sun.z, sunI) } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aA; attribute vec2 aDir; attribute vec3 aTone;
        uniform float uTime; uniform float uWind; uniform float uWet;
        varying vec4 vA; varying vec2 vTuv; varying vec3 vTone; varying vec3 vTn; varying float vSeed;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vA = aA; vTuv = uv; vTone = aTone; vTn = normal;
        vec3 ip = vec3(0.0); vec2 wdir = vec2(0.8645, 0.5026);
        #ifdef USE_INSTANCING
          ip = instanceMatrix[3].xyz; vTn = normalize(mat3(instanceMatrix) * normal);
          wdir = normalize(vec2(dot(wdir, instanceMatrix[0].xz), dot(wdir, instanceMatrix[2].xz)));
        #endif
        vSeed = fract(sin(dot(ip.xz, vec2(12.9898, 78.233))) * 43758.5453);
        // Gusts crossing the camp, and the quick flutter of each free panel.
        float along = dot(ip.xz, vec2(0.8645, 0.5026));
        float gust = 0.55 + 0.45 * sin(along * 0.05 - uTime * 0.9) * sin(along * 0.013 - uTime * 0.37 + 1.3);
        float fl = sin(uTime * (7.0 + 5.0 * uWind) + position.y * 5.0 + (position.x + position.z) * 3.0 + ip.x);
        float w = uWind * (0.35 + 0.65 * gust);
        float facing = dot(aDir, wdir);
        if (aA.x < 2.5) { transformed.xz += aDir * aA.y * (-facing * w * 0.16 + fl * w * 0.03); transformed.y -= aA.y * uWet * 0.05; }
        else if (aA.x < 3.5) transformed.xz += wdir * aA.y * w * 0.06 + vec2(-wdir.y, wdir.x) * aA.y * fl * w * 0.025;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uWet; uniform float uOtt; uniform float uOrn; uniform vec4 uTSun;
        varying vec4 vA; varying vec2 vTuv; varying vec3 vTone; varying vec3 vTn; varying float vSeed;
        float th(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float tn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(th(i), th(i + vec2(1.0, 0.0)), f.x), mix(th(i + vec2(0.0, 1.0)), th(i + vec2(1.0, 1.0)), f.x), f.y); }
        float tline(float d, float w, float px) { return 1.0 - smoothstep(w, w + px, abs(d)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float tP = floor(vA.x + 0.5), tpx = max(length(dFdx(vTuv)), length(dFdy(vTuv))) + 0.0005, tFine = 1.0 - smoothstep(0.002, 0.012, tpx), tMetal = 0.0, tRough = 0.93, tH = 0.0;
        if (tP < 2.5) {
          vec3 c = diffuseColor.rgb; float inn = vA.z;
          // loom-width strips: the seam stands up a little and is stitched
          float su = fract(vTuv.x / 0.62) - 0.5, seam = tline(abs(su) - 0.5, 0.012, tpx * 1.6);
          tH += seam * 0.6 + (tn(vTuv * vec2(3.0, 1.1)) - 0.5) * 0.9 + (tn(vTuv * vec2(11.0, 4.0)) - 0.5) * 0.35;
          float weave = 1.0 + 0.05 * tFine * sin(vTuv.x * 1500.0) * sin(vTuv.y * 1500.0);
          c *= weave * (0.93 + 0.14 * tn(vTuv * vec2(60.0, 37.0)) * tFine) * (1.0 - 0.22 * seam);
          c *= mix(0.93, 1.05, th(vec2(floor(vTuv.x / 0.62), 3.0 + vSeed * 9.0))); // each strip its own bolt of cloth
          vec3 band = vec3(0.36, 0.035, 0.03), gold = vec3(0.62, 0.42, 0.12);
          if (tP < 0.5) {
            if (uOrn > 0.5) {
              // Sewn-on arcade: a niche in each panel, a flowering medallion inside it, borders above and below.
              float pw = 1.24, x = (fract(vTuv.x / pw) - 0.5) * pw, y = vTuv.y, id = mod(floor(vTuv.x / pw), 3.0);
              float r = 0.46, sp = 1.25, d = y < sp ? abs(x) - r : length(vec2(abs(x) + 0.28, y - sp)) - (r + 0.28);
              d = max(d, 0.22 - y);
              vec3 field = id < 0.5 ? vec3(0.055, 0.12, 0.10) : id < 1.5 ? vec3(0.055, 0.075, 0.16) : vec3(0.42, 0.29, 0.10);
              if (inn < 0.5) c = mix(c, c * 0.82, step(d, 0.0)); else c = mix(c, field, step(d, 0.0) * 0.92);
              c = mix(c, gold, tline(d, 0.018, tpx)); c = mix(c, gold * 0.8, tline(d + 0.07, 0.007, tpx) * 0.8);
              vec2 q = vec2(x, y - 0.95); float a = atan(q.y, q.x), l = length(q * vec2(1.25, 0.8)), fl = l - 0.2 * (0.72 + 0.28 * cos(a * 8.0));
              c = mix(c, id > 1.5 ? band * 1.2 : gold * 0.9, 1.0 - smoothstep(0.0, tpx + 0.004, fl)); c = mix(c, vec3(0.62, 0.56, 0.44), 1.0 - smoothstep(0.0, tpx + 0.004, l - 0.06));
              c = mix(c, gold, tline(y - 0.13, 0.012, tpx) + tline(y - 0.19, 0.006, tpx));
              float top = y - 1.78; if (top > 0.0) { float z = abs(fract(vTuv.x / 0.31) - 0.5) * 0.31, m = step(top - 0.02, 0.16 - z); c = mix(c, mix(gold, vec3(0.06, 0.12, 0.10), step(0.08, z)), m * step(top, 0.2) * 0.9); }
            } else if (uOtt > 0.5) { float y = vTuv.y; c = mix(c, band, step(1.42, y) * (1.0 - step(1.56, y)) * 0.9); c = mix(c, band, tline(y - 1.38, 0.008, tpx)); }
            // splashed and trodden at the foot
            float dirt = smoothstep(0.55, 0.0, vTuv.y + (tn(vTuv * vec2(5.0, 2.0)) - 0.5) * 0.4) * 0.6; c = mix(c, c * vec3(0.55, 0.45, 0.33), dirt);
          } else if (tP < 1.5) {
            c *= mix(0.9, 1.06, tn(vTuv * vec2(1.7, 0.5) + vSeed * 40.0));
            if (uOrn > 0.5) { float t = vTuv.y; c = mix(c, gold, tline(fract(vTuv.x / 1.24) * 1.24 - 0.62, 0.02, tpx) * 0.85); vec2 q = vec2((fract(vTuv.x / 1.24 + 0.5) - 0.5) * 1.24, fract(t / 1.5) * 1.5 - 0.75); float l = length(q * vec2(1.7, 1.0)) - 0.2; c = mix(c, vec3(0.07, 0.13, 0.11), 1.0 - smoothstep(0.0, tpx + 0.004, l)); c = mix(c, gold, tline(l, 0.012, tpx)); }
          } else {
            float y = vTuv.y;
            c = uOtt > 0.5 || uOrn > 0.5 ? mix(uOrn > 0.5 ? vec3(0.055, 0.12, 0.10) : band, gold, tline(y - 0.12, 0.05, tpx * 3.0) + tline(y - 0.62, 0.03, tpx * 3.0) * step(0.5, fract(vTuv.x / 0.09))) : c * 0.74;
          }
          // rain streaks and mildew
          c *= 1.0 - 0.16 * smoothstep(0.55, 0.85, tn(vTuv * vec2(2.4, 0.35) + 5.0 + vSeed * 20.0));
          diffuseColor.rgb = c * (1.0 - uWet * 0.32); tRough = mix(0.93, 0.55, uWet);
        } else if (tP < 4.5) {
          float g = tn(vTuv * vec2(140.0, 9.0)); diffuseColor.rgb = vTone * (0.82 + 0.36 * mix(0.5, g, tFine)); tH = g * 0.4; tRough = 0.82;
        } else if (tP < 5.5) {
          // carpets: a border, and rows of medallions on a madder ground
          vec2 q = vTuv, k = vec2(1.5, 2.3), id = floor(q / k), f = (fract(q / k) - 0.5) * k; float e = min(k.x * 0.5 - abs(f.x), k.y * 0.5 - abs(f.y)), h = th(id + 3.0);
          vec3 gr = h < 0.4 ? vec3(0.20, 0.042, 0.032) : h < 0.7 ? vec3(0.062, 0.062, 0.07) : vec3(0.22, 0.13, 0.065), hi = vec3(0.36, 0.28, 0.17);
          float dm = abs(f.x) * 1.5 + abs(fract(f.y / 0.72 + 0.5) - 0.5) * 0.72 * 1.5 - 0.42; vec3 c = mix(gr, hi, tline(dm, 0.02, tpx)); c = mix(c, vec3(0.12, 0.11, 0.11), 1.0 - smoothstep(0.0, tpx + 0.004, dm + 0.16));
          c = mix(c, mix(vec3(0.09, 0.05, 0.05), hi * 0.7, step(0.5, fract((f.x + f.y) / 0.16)) * 0.6), 1.0 - smoothstep(0.13, 0.13 + tpx, e)); c = mix(c, hi, tline(e - 0.14, 0.01, tpx)); c = mix(c, vec3(0.16, 0.12, 0.08), 1.0 - smoothstep(0.02, 0.02 + tpx, e));
          if (uOrn < 0.5) c = mix(vec3(0.27, 0.215, 0.14), vec3(0.34, 0.28, 0.19), tn(q * vec2(40.0, 7.0))) * (0.85 + 0.3 * tn(q * 2.0)); // rush matting in the men's tents
          diffuseColor.rgb = c * (0.88 + 0.24 * mix(0.5, tn(q * 220.0), tFine)); tRough = 0.97;
        } else if (tP < 6.5) { diffuseColor.rgb = vTone * (0.85 + 0.3 * tn(vTuv * 30.0)); tMetal = 0.85; tRough = 0.38;
        } else { diffuseColor.rgb = mix(vec3(0.17, 0.125, 0.08), vec3(0.25, 0.195, 0.125), tn(vTuv * 7.0)) * (0.8 + 0.4 * tn(vTuv * 31.0)); tH = tn(vTuv * 14.0) * 1.2; }
        diffuseColor.rgb *= mix(1.0, vA.w, 0.6);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = tRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = tMetal;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 sx = dFdx(vViewPosition), sy = dFdy(vViewPosition); float hx = dFdx(tH) * 0.014, hy = dFdy(tH) * 0.014; vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1);
          vec3 gd = sign(dt) * (hx * r1 + hy * r2); float gl = length(gd); gd *= min(1.0, 0.55 * abs(dt) / max(gl, 1e-9)); if (abs(dt) > 1e-9) normal = normalize(abs(dt) * normal + gd); }`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= mix(vA.w, vA.w * 0.8, vA.z);
        // Sunlight glowing through the cloth into the tent.
        if (vA.z > 0.5) {
          float thru = tP < 2.5 ? max(0.0, dot(-normalize(vTn), uTSun.xyz)) * 0.75 + 0.16 : 0.13;
          reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(1.0, 0.9, 0.72) * thru * uTSun.w;
        }`);
  };
  m.customProgramCacheKey = () => 'tent-cloth-2';
  return m;
}
