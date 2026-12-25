import * as THREE from 'three';

/**
 * The shipyard. Every hull is lofted in metres (bow +z, waterline y = 0) from its period's lines, then
 * scaled to the board. One vertex-coloured geometry per class; `aK` tells the shader what a part is:
 * 0 planking, 1 sail, 2 flag, 3 oar, 4 man, 5 turret, 6 painted steel, 7 oarsman, 8 lantern, 9 plain, 10 rope.
 * `aA` is the point a moving part turns about (thole, yard, turret ring); `aU` its surface in metres.
 */
export const K = { WOOD: 0, SAIL: 1, FLAG: 2, OAR: 3, MAN: 4, TURRET: 5, STEEL: 6, ROWER: 7, LAMP: 8, PLAIN: 9, ROPE: 10 };
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const rgb = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const C = {
  oak: rgb('#6b4a2e'), dark: rgb('#3a281a'), deck: rgb('#a58a63'), spar: rgb('#7d5a37'), tar: rgb('#1d1814'), rope: rgb('#54483a'),
  canvas: rgb('#d8ceb4'), roll: rgb('#c6baa0'), iron: rgb('#26262a'), bronze: rgb('#8a6a34'), gilt: rgb('#b98d35'), black: rgb('#0c0b0b'),
  ochre: rgb('#b98f4a'), red: rgb('#8b2a22'), white: rgb('#d9d4c6'), glass: rgb('#2a3540'), copper: rgb('#6d4a35'), lamp: rgb('#ffcf7a'),
};

class Yard {
  constructor(seed = 7) { this.p = []; this.n = []; this.c = []; this.k = []; this.a = []; this.u = []; this.i = []; this.seed = seed; }

  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }

  v(p, n, c, k, a, u) {
    this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2]);
    this.k.push(k); this.a.push(a[0], a[1], a[2]); this.u.push(u[0], u[1]);
    return this.p.length / 3 - 1;
  }

  /** A smooth surface from f(u, v) → [x, y, z]; `flip` turns its outside round. */
  surf(f, nu, nv, col, { k = K.WOOD, anchor, uv, flip = false } = {}) {
    if (this.furled && k === K.SAIL) return; // at anchor, canvas rolled on the yards
    if (this.furled && k === K.FLAG) col = this.furled;
    const base = this.p.length / 3, e = 1e-3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, P = f(u, v);
      const u0 = Math.max(0, u - e), u1 = Math.min(1, u + e), v0 = Math.max(0, v - e), v1 = Math.min(1, v + e);
      const iu = clamp(u, 0.04, 0.96), iv = clamp(v, 0.04, 0.96), a = f(u0, iv), b = f(u1, iv), c = f(iu, v0), d = f(iu, v1);
      const ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2], bx = d[0] - c[0], by = d[1] - c[1], bz = d[2] - c[2];
      let n = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
      const l = (Math.hypot(...n) || 1) * (flip ? -1 : 1);
      n = Math.abs(l) < 1e-14 ? [0, 1, 0] : [n[0] / l, n[1] / l, n[2] / l];
      this.v(P, n, typeof col === 'function' ? col(u, v) : col, k, anchor ? anchor(u, v, P) : P, uv ? uv(u, v, P) : [P[2], P[1]]);
    }
    const w = nu + 1;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * w + i, b = a + 1, c = a + w, d = c + 1;
      if (flip) this.i.push(a, c, b, b, c, d); else this.i.push(a, b, c, b, d, c);
    }
  }

  /** A box: centre, size, turned by yaw then pitch (about x). */
  box(x, y, z, w, h, d, col, { yaw = 0, pitch = 0, roll = 0, k = K.WOOD, anchor = null, taper = 1 } = {}) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')).setPosition(x, y, z), q = new THREE.Vector3();
    const F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (const n of F) {
      const t = n[1] ? [1, 0, 0] : [0, 1, 0], s = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]];
      q.set(...n).transformDirection(m); const N = [q.x, q.y, q.z], id = [];
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const X = n[0] + s[0] * a + t[0] * b, Y = n[1] + s[1] * a + t[1] * b, Z = n[2] + s[2] * a + t[2] * b, tp = Y > 0 ? taper : 1;
        q.set((X * w * tp) / 2, (Y * h) / 2, (Z * d * tp) / 2).applyMatrix4(m);
        const P = [q.x, q.y, q.z];
        id.push(this.v(P, N, col, k, anchor || P, n[1] ? [Z * d / 2 + z, X * w / 2 + x] : n[0] ? [Z * d / 2 + z, P[1]] : [X * w / 2 + x, P[1]]));
      }
      this.i.push(id[0], id[2], id[1], id[0], id[3], id[2]);
    }
  }

  /** A round spar, gun or column from a to b. */
  rod(a, b, r0, r1, col, { n = 6, k = K.WOOD, anchor = null, cap = false } = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), D = B.clone().sub(A), L = D.length() || 1; D.divideScalar(L);
    const U = new THREE.Vector3(Math.abs(D.y) > 0.9 ? 1 : 0, Math.abs(D.y) > 0.9 ? 0 : 1, 0).cross(D).normalize(), V = D.clone().cross(U);
    const base = this.p.length / 3;
    for (let e = 0; e < 2; e++) for (let i = 0; i <= n; i++) {
      const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), N = [U.x * c + V.x * s, U.y * c + V.y * s, U.z * c + V.z * s], r = e ? r1 : r0, O = e ? b : a;
      const P = [O[0] + N[0] * r, O[1] + N[1] * r, O[2] + N[2] * r];
      this.v(P, N, col, k, anchor || P, [e * L, i * 0.3]);
    }
    for (let i = 0; i < n; i++) { const q = base + i, w = q + n + 1; this.i.push(q, q + 1, w, q + 1, w + 1, w); }
    if (cap) { const m = this.v(b, [D.x, D.y, D.z], cap === true ? col : cap, k, anchor || b, [L, 0]), s = this.p.length / 3; for (let i = 0; i <= n; i++) { const q = (base + n + 1 + i) * 3; this.v([this.p[q], this.p[q + 1], this.p[q + 2]], [D.x, D.y, D.z], cap === true ? col : cap, k, anchor || b, [L, 0]); } for (let i = 0; i < n; i++) this.i.push(m, s + i, s + i + 1); }
  }

  line(a, b, r = 0.045, col = C.rope) {
    const s = this.a.length, n = 4; this.rod(a, b, r, r, col, { n: 3, k: K.ROPE });
    for (let i = 0; i < n * 2; i++) { const o = i < n ? a : b; this.a[s + i * 3] = o[0]; this.a[s + i * 3 + 1] = o[1]; this.a[s + i * 3 + 2] = o[2]; } // its own line, so the shader can keep it a hair wide
  }

  /** A man about 1.7 m tall: legs, coat, arms, head and headgear. */
  man(x, y, z, yaw, coat, { hat = C.dark, k = K.MAN, sit = false, legs = C.dark } = {}) {
    if (this.berths && !sit) { this.berths.push([x, y, z, yaw]); return; } // a real figure stands here (fieldFleet.js)
    const A = [x, y, z], s = Math.sin(yaw), c = Math.cos(yaw), at = (X, Y, Z) => [x + X * c + Z * s, y + Y, z - X * s + Z * c], o = { k, anchor: A }, sk = [0.55, 0.36, 0.25];
    const rod = (p, q, r0, r1, col, n = 5, cap = false) => this.rod(at(...p), at(...q), r0, r1, col, { ...o, n, cap }), b = sit ? 0 : 0.82, st = this.rnd() * 0.12;
    if (!sit) for (const e of [-1, 1]) rod([e * 0.13, 0, e * st], [e * 0.1, b, 0], 0.08, 0.12, legs, 4);
    rod([0, b - 0.12, 0], [0, b + 0.3, 0], 0.23, 0.18, coat, 6); rod([0, b + 0.3, 0], [0, b + 0.62, 0], 0.18, 0.25, coat, 6, true);
    for (const e of [-1, 1]) { rod([e * 0.25, b + 0.58, 0], [e * 0.31, b + 0.3, 0.08], 0.085, 0.07, coat, 4); rod([e * 0.31, b + 0.3, 0.08], [e * 0.2, b + 0.3, 0.42], 0.065, 0.05, sit ? sk : coat, 4); }
    rod([0, b + 0.6, 0], [0, b + 0.76, 0.01], 0.08, 0.125, sk, 6); rod([0, b + 0.76, 0.01], [0, b + 0.88, 0.01], 0.125, 0.12, sk, 6); rod([0, b + 0.85, 0], [0, b + 1.0, 0], 0.15, 0.06, hat, 6, true);
  }

  /** Points where a surface runs together have no direction of their own: give them that of the faces round them.
   *  (A zero normal makes an invalid pixel, which bloom would spread over the whole picture.) */
  mend() {
    const { p, n, i: I } = this, sum = new Map();
    for (let q = 0; q < n.length; q += 3) if (!(Math.hypot(n[q], n[q + 1], n[q + 2]) > 0.01)) sum.set(q / 3, [0, 0, 0]);
    if (!sum.size) return;
    for (let t = 0; t < I.length; t += 3) {
      const T = [I[t], I[t + 1], I[t + 2]]; if (!T.some((v) => sum.has(v))) continue;
      const [a, b, c] = T.map((v) => v * 3), e = [0, 1, 2].map((k) => p[b + k] - p[a + k]), f = [0, 1, 2].map((k) => p[c + k] - p[a + k]);
      const N = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      for (const v of T) { const S = sum.get(v); if (S) for (let k = 0; k < 3; k++) S[k] += N[k]; }
    }
    for (const [v, S] of sum) { const l = Math.hypot(...S), N = l > 1e-9 ? S.map((x) => x / l) : [0, 1, 0]; for (let k = 0; k < 3; k++) n[v * 3 + k] = N[k]; }
  }
  build(scale) {
    this.mend();
    const g = new THREE.BufferGeometry(), sc = (a) => { const f = new Float32Array(a); for (let i = 0; i < f.length; i++) f[i] *= scale; return f; };
    g.setAttribute('position', new THREE.BufferAttribute(sc(this.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 3));
    g.setAttribute('aA', new THREE.BufferAttribute(sc(this.a), 3));
    g.setAttribute('aU', new THREE.BufferAttribute(new Float32Array(this.u), 2));
    g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(this.k), 1));
    g.setIndex(this.i);
    return g;
  }
}

/**
 * Hull lines. o: L length on deck, B beam, D draught, F freeboard amidships, sheer(t) rise of the rail,
 * bow / stern fullness, transom (share of beam kept at the stern above water), tumble (sides leaning in),
 * rake [stern, bow] overhang. skin(t, y) → half-breadth; at(t, y) → point on the hull.
 */
function lines(o) {
  const { L, B, D, F, sheer = () => 0, bow = 0.4, bowP = 2, stern = 0.3, transom = 0.3, tumble = 0, rake = [0, 0] } = o;
  const skin = (t, y) => {
    const w = clamp(y / F, -1, 2), up = clamp((y + D * 0.4) / (D * 0.4 + F));
    let p = 1;
    if (t > 1 - bow) p = Math.pow(Math.max(0, 1 - ((t - 1 + bow) / bow) ** bowP), lerp(1.15, 0.72, up));
    if (t < stern) { const q = 1 - t / stern, tr = transom * up; p *= lerp(tr, 1, Math.sqrt(Math.max(0, 1 - q * q)) * lerp(0.9, 1, up)) ; }
    const sec = y < 0 ? Math.sqrt(Math.max(0, 1 - (y / D) ** 2 * 0.98)) : 1 - tumble * w * w;
    return (B / 2) * p * sec;
  };
  const zAt = (t, y) => { const w = clamp((y + D) / (D + F), 0, 1.6); return lerp(-L / 2 - rake[0] * (w - 1), L / 2 + rake[1] * (w - 1), t); };
  const rail = (t) => F + sheer(t);
  return { ...o, skin, zAt, rail, at: (t, y, e = 1) => [e * skin(t, y), y, zAt(t, y)], t: (z) => z / L + 0.5 };
}

/** Skins a hull with bands [[from, to, colour]]; heights in metres, or shares of the sheer when s is set. */
function plank(b, h, bands, { nu = 40, k = K.WOOD, stern = true, bottom = C.dark } = {}) {
  const y = (e, t) => (e.s ? e.y + e.s * h.sheer(t) : e.y);
  const all = [[{ y: -h.D * 0.97 }, { y: 0.15 }, bottom], ...bands];
  for (const [e0, e1, col] of all) for (const s of [1, -1]) {
    b.surf((u, v) => { const t = u, Y = lerp(y(e0, t), y(e1, t), v), P = h.at(t, Y, s); return P; }, nu, e0.y < 0 ? 3 : 2, col, { k, flip: s > 0 });
  }
  if (stern) for (const [e0, e1, col] of all) b.surf((u, v) => { const Y = lerp(y(e0, 0), y(e1, 0), v), w = h.skin(0, Y); return [lerp(-w, w, u), Y, h.zAt(0, Y)]; }, 4, 1, col, { k, flip: true });
}

/** A deck from station t0 to t1 at height y(t). */
function deck(b, h, y, t0 = 0.01, t1 = 0.985, col = C.deck, k = K.WOOD) {
  b.surf((u, v) => { const t = lerp(t0, t1, v), Y = y(t), w = Math.max(0.02, h.skin(t, Y) - 0.12); return [lerp(-w, w, u), Y + 0.12 * (1 - (2 * u - 1) ** 2), h.zAt(t, Y)]; }, 4, 18, col, { k, flip: true, uv: (u, v, P) => [P[2], P[0]] });
}

/** Rail or bulwark cap along both sides. */
function cap(b, h, y, col, t0 = 0, t1 = 1, r = 0.14, n = 18) {
  for (const s of [1, -1]) for (let i = 0; i < n; i++) { const a = lerp(t0, t1, i / n), c = lerp(t0, t1, (i + 1) / n); b.rod(h.at(a, y(a), s), h.at(c, y(c), s), r, r, col, { n: 4 }); }
}

/** Shrouds from a masthead to the side, with ratlines on the bigger rigs. */
function shrouds(b, h, top, z, y, n, back = 3, rat = 0) {
  for (const s of [1, -1]) {
    const foot = [];
    for (let i = 0; i < n; i++) { const Z = z - (i / Math.max(1, n - 1)) * back, t = clamp(h.t(Z)), p = [s * (h.skin(t, y(t)) + 0.25), y(t), Z]; foot.push(p); b.line(p, top); }
    for (let r = 1; r <= rat; r++) { const q = r / (rat + 2), P = (f) => f.map((v, i) => lerp(v, top[i], q)); b.line(P(foot[0]), P(foot[n - 1]), 0.03); }
  }
}

/** A square sail on its yard, bellied forward, with its rolled head always on the yard. */
function square(b, z, y, w0, w1, h, { belly = 0.16, col = C.canvas, nu = 8, nv = 6, mast = 0.3 } = {}) {
  const zz = z + mast + 0.25;
  b.rod([-w0 / 2 - 0.8, y, zz], [0, y, zz], 0.1, 0.22, C.spar); b.rod([0, y, zz], [w0 / 2 + 0.8, y, zz], 0.22, 0.1, C.spar);
  b.rod([-w0 / 2, y + 0.16, zz + 0.1], [w0 / 2, y + 0.16, zz + 0.1], 0.2, 0.2, C.roll, { n: 5, k: K.PLAIN });
  b.surf((u, v) => { const w = lerp(w0, w1, v), a = 2 * u - 1; return [(a * w) / 2, y - v * h + 0.09 * h * v * v * (1 - a * a), zz + 0.2 + belly * h * Math.sin(Math.PI * (0.12 + 0.78 * v)) * (1 - 0.75 * a * a)]; }, nu, nv, col,
    { k: K.SAIL, flip: true, anchor: (u) => [((2 * u - 1) * w0) / 2, y, zz + 0.2], uv: (u, v) => [u * w1, v * h] });
}

/** A lateen: long sloping yard slung from the mast, with its triangular sail. */
function lateen(b, z, top, len, { col = C.canvas, stripe = null, side = 1, slope = 0.72, sail = true } = {}) {
  const c = Math.cos(slope), s = Math.sin(slope), x = side * 0.45, lo = [x, top - s * len * 0.42, z + c * len * 0.42], hi = [x, top + s * len * 0.58, z - c * len * 0.58];
  const mid = [x, top, z];
  b.rod(mid, lo, 0.2, 0.09, C.spar); b.rod(mid, hi, 0.2, 0.06, C.spar);
  b.rod([lo[0], lo[1] - 0.12, lo[2]], [hi[0], hi[1] - 0.2, hi[2]], 0.17, 0.13, C.roll, { n: 5, k: K.PLAIN });
  if (!sail) return hi;
  const clew = [x, lo[1] + 0.6, hi[2] + 0.18 * len];
  b.surf((u, v) => { const q = [lerp(lo[0], hi[0], u), lerp(lo[1], hi[1], u), lerp(lo[2], hi[2], u)], r = [clew[0], lerp(lo[1], clew[1], Math.min(1, u * 1.2)), lerp(lo[2], clew[2], u)]; const P = q.map((a, i) => lerp(a, r[i], v)); P[0] += side * len * 0.1 * Math.sin(Math.PI * clamp(v * 0.9 + 0.05)) * Math.sin(Math.PI * clamp(u * 0.92 + 0.06)); return P; }, 12, 7,
    (u) => (stripe && Math.floor(u * 11) % 2 ? stripe : col), { k: K.SAIL, anchor: (u) => [lerp(lo[0], hi[0], u), lerp(lo[1], hi[1], u), lerp(lo[2], hi[2], u)], uv: (u, v) => [u * len * 0.8, v * 12] });
  return hi;
}

/** A flag (atlas tile n) flying from p towards dir; the shader ripples it. */
function flag(b, p, w, h, n, dir = [0, -1], swallow = false) {
  if (n < 0) return;
  const l = Math.hypot(...dir), dx = dir[0] / l, dz = dir[1] / l, col = n % 4, row = Math.floor(n / 4);
  b.surf((u, v) => { const f = swallow ? 1 - 0.75 * u : 1; return [p[0] + dx * w * u, p[1] - h * (0.5 + (v - 0.5) * f) - 0.1 * w * u * u, p[2] + dz * w * u]; }, 8, 2, [1, 1, 1],
    { k: K.FLAG, anchor: (u, v, P) => [p[0], P[1], p[2]], uv: (u, v) => [(col + 0.02 + 0.96 * u) / 4, 1 - (row + 0.03 + 0.94 * v) / 2] });
}

/** Oars and their men, both sides. oar: [thole y, thole beam offset, outboard length, per side]. */
function oars(b, h, { z0, z1, n, y, x, len, rowers = true, coats, below = false }) {
  for (let i = 0; i < n; i++) {
    const z = lerp(z0, z1, n > 1 ? i / (n - 1) : 0.5);
    for (const s of [1, -1]) {
      const X = s * (typeof x === 'function' ? x(z) : x), A = [X, y, z], drop = y - 0.15, out = Math.sqrt(len * len - drop * drop), tip = [X + s * out, y - drop, z];
      if (!below) b.rod([X - s * len * 0.3, y + drop * 0.3, z], A, 0.09, 0.08, C.spar, { n: 4, k: K.OAR, anchor: A });
      b.rod(A, [lerp(X, tip[0], 0.8), lerp(y, tip[1], 0.8), z], 0.08, 0.06, C.spar, { n: 4, k: K.OAR, anchor: A });
      b.box(lerp(X, tip[0], 0.9), lerp(y, tip[1], 0.9), z, len * 0.2, 0.06, 0.34, C.deck, { roll: -s * Math.asin(drop / len), k: K.OAR, anchor: A });
      if (rowers && !below) for (let r = 0; r < rowers; r++) b.man(X - s * (len * 0.16 + r * 0.75), y - 0.75, z - 0.55, 0, coats[(i + r * 3) % coats.length], { k: K.ROWER, sit: true, hat: [0.16, 0.1, 0.07] });
    }
  }
}

const gun = (b, a, d, l, r = 0.2, col = C.iron, o = {}) => b.rod(a, [a[0] + d[0] * l, a[1] + d[1] * l, a[2] + d[2] * l], r * 1.25, r, col, { n: 7, cap: C.black, k: K.PLAIN, ...o });

/* ------------------------------------------------------------ oared ships ---- */

/** War galleys: the bireme dromon, the medieval and Renaissance galley, the galleass. */
function galley(b, o) {
  const { L, B, F, benches = 24, masts = [[0.1, 0.36]], coats, flagN, detail } = o;
  const h = lines({ L, B, D: o.D || 1.5, F, sheer: (t) => (o.sternRise || 2) * Math.max(0, 0.22 - t) ** 1.6 * 11 + (o.bowRise || 0.5) * Math.max(0, t - 0.75) ** 2 * 16, bow: o.bow || 0.42, bowP: 1.7, stern: 0.4, transom: 0.12, rake: [2.2, 2.6] });
  const r = h.rail;
  plank(b, h, [[{ y: 0.15 }, { y: F - 0.55, s: 0.75 }, o.hull || C.oak], [{ y: F - 0.55, s: 0.75 }, { y: F, s: 1 }, o.strake || C.red]], { nu: detail ? 44 : 22, bottom: C.tar });
  deck(b, h, (t) => r(t) - 0.35);
  cap(b, h, r, o.trim || C.dark, 0, 1, 0.12, detail ? 20 : 10);
  // The spur over the bow: it rode up and over an enemy's oars rather than holing the hull.
  const pb = h.at(1, r(1) - 0.3); pb[0] = 0;
  b.rod([0, pb[1], pb[2] - 1], [0, pb[1] + 0.35, pb[2] + L * 0.12], 0.34, 0.12, C.dark, { n: 6 }); b.rod([0, pb[1] + 0.33, pb[2] + L * 0.11], [0, pb[1] + 0.36, pb[2] + L * 0.13], 0.2, 0.05, C.iron, { n: 6 });
  const z0 = -L * 0.32, z1 = L * 0.3, hw = B / 2 + (o.outrig ?? 1.2);
  if (o.outrig !== 0) {
    // The outrigger frame carrying the tholes, with its bearers and the line of shields along it.
    for (const s of [1, -1]) {
      b.box(s * hw, F + 0.35, (z0 + z1) / 2, 0.24, 0.24, z1 - z0 + 2, C.spar);
      for (let i = 0; i <= 12; i++) b.box(s * (hw - 0.8), F + 0.18, lerp(z0 - 0.8, z1 + 0.8, i / 12), 1.9, 0.14, 0.16, C.dark);
      b.box(s * (hw - 0.55), F + 1.0, (z0 + z1) / 2, 0.08, 0.1, z1 - z0, C.dark);
      if (detail) for (let i = 0; i < (o.shields ? 26 : 13); i++) { const z = lerp(z0, z1, i / (o.shields ? 25 : 12)); b.rod([s * (hw - 0.55), F + 0.35, z], [s * (hw - 0.55), F + 1.02, z], 0.05, 0.05, C.dark, { n: 3 }); if (o.shields) b.box(s * (hw - 0.45), F + 0.85, z, 0.1, 0.9, 0.72, o.shields[i % o.shields.length], { k: K.PLAIN }); }
    }
  }
  // Benches and the gangway between them.
  if (detail) for (let i = 0; i < benches; i++) { const z = lerp(z0, z1, i / (benches - 1)); for (const s of [1, -1]) b.box(s * (B * 0.32 + 0.3), F + 0.05, z - 0.4, B * 0.42, 0.1, 0.3, C.spar); }
  b.box(0, F + 0.3, (z0 + z1) / 2, 1.1, 0.5, z1 - z0 + 1, C.deck);
  if (o.oars !== false) {
    oars(b, h, { z0, z1, n: detail ? benches : Math.round(benches / 2), y: F + 0.5, x: o.outrig === 0 ? (z) => h.skin(h.t(z), F) + 0.05 : hw, len: o.oar || 8, rowers: detail ? (o.rowers || 1) : 0, coats });
    if (o.lower) oars(b, h, { z0: z0 + 0.4, z1: z1 + 0.4, n: detail ? benches : Math.round(benches / 2), y: F - 0.75, x: (z) => h.skin(h.t(z), F - 0.75) + 0.02, len: (o.oar || 8) * 0.85, below: true, coats });
  }
  // Stern: the arched awning over the captain's place, its lantern, ensign and steering oars or rudder.
  const zs = -L * 0.415, ys = r(0.085), W = Math.min(B * 0.8, 4.4), len = L * 0.11;
  if (o.awning) {
    const cl = o.awning;
    b.surf((u, v) => { const a = Math.PI * u; return [Math.cos(a) * W * 0.5, ys + 0.7 + Math.sin(a) * 1.7 + v * 0.7 * (1 - v) + (1 - v) * 0.5, zs + (v - 0.5) * len]; }, 10, 8, (u, v) => (Math.floor(v * 7.99) % 2 ? cl[0] : cl[1]), { k: K.PLAIN, flip: true });
    for (let i = 0; i < 4; i++) for (const s of [1, -1]) b.rod([s * W * 0.5, ys - 0.5, zs + (i / 3 - 0.5) * len], [s * W * 0.5, ys + 1, zs + (i / 3 - 0.5) * len], 0.07, 0.07, C.gilt, { n: 4 });
    b.surf((u, v) => { const w = W * 0.52, a = (2 * u - 1) * w; return [a, ys - 0.8 + v * 2, h.zAt(0, ys) + 0.35 - 0.3 * v]; }, 4, 2, (u, v) => (v > 0.4 && v < 0.6 ? C.gilt : o.strake || C.red), { flip: true });
  }
  if (o.lantern) for (const s of o.lantern > 1 ? [-1, 0, 1] : [0]) { const z = h.zAt(0, ys) - 0.2, y = ys + 1.6; b.rod([s * 0.9, ys + 0.5, z], [s * 0.9, y, z], 0.06, 0.06, C.gilt, { n: 4 }); b.rod([s * 0.9, y, z], [s * 0.9, y + 0.9, z], 0.32, 0.42, C.lamp, { n: 6, k: K.LAMP }); b.rod([s * 0.9, y + 0.9, z], [s * 0.9, y + 1.5, z], 0.46, 0.03, C.gilt, { n: 6 }); }
  if (o.year < 1300) for (const s of [1, -1]) b.box(s * (B * 0.32), 0.8, h.zAt(0.06, 1), 0.12, 5.4, 0.7, C.spar, { pitch: 0.42 });
  else b.box(0, 0.7, h.zAt(0, 0.8) - 0.5, 0.16, 3.6, 1, C.oak, { pitch: 0.12 });
  // Bow: the fighting platform over the guns; before gunpowder a timber castle and the fire siphon.
  const zb = L * 0.365, tb = h.t(zb), wb = h.skin(tb, F) * 2 + 1.4;
  b.box(0, F + 1.75, zb, wb, 0.16, L * 0.09, C.deck);
  for (const s of [1, -1]) for (const e of [-0.5, 0, 0.5]) b.rod([s * wb * 0.42, F - 0.3, zb + e * L * 0.085], [s * wb * 0.42, F + 2.7, zb + e * L * 0.085], 0.09, 0.09, C.dark, { n: 4 });
  for (const s of [1, -1]) b.box(s * wb * 0.45, F + 2.4, zb, 0.09, 0.75, L * 0.09, o.strake || C.red);
  b.box(0, F + 2.4, zb + L * 0.045, wb * 0.9, 0.75, 0.09, o.strake || C.red);
  if (o.guns) { gun(b, [0, F + 0.55, zb - 1], [0, 0, 1], L * 0.105, 0.26, C.bronze); for (let g = 1; g <= (o.guns - 1) / 2; g++) for (const s of [1, -1]) gun(b, [s * (0.35 + g * 0.55), F + 0.5, zb], [0, 0, 1], L * 0.065, 0.17, C.bronze); }
  if (o.siphon) { b.rod([0, F + 0.7, zb - 0.5], [0, F + 1.15, zb + L * 0.1], 0.2, 0.15, C.bronze, { n: 7 }); b.rod([0, F + 1.15, zb + L * 0.1], [0, F + 1.3, zb + L * 0.112], 0.15, 0.32, C.bronze, { n: 7, cap: C.black }); }
  if (o.midCastle) { b.box(0, F + 2.2, L * 0.03, B * 0.7, 0.16, 4.4, C.deck); for (const s of [1, -1]) { b.box(s * B * 0.35, F + 2.8, L * 0.03, 0.1, 1.1, 4.4, C.oak); b.box(0, F + 2.8, L * 0.03 + s * 2.2, B * 0.7, 1.1, 0.1, C.oak); for (const e of [1, -1]) b.rod([s * B * 0.3, F - 0.3, L * 0.03 + e * 2], [s * B * 0.3, F + 2.2, L * 0.03 + e * 2], 0.12, 0.12, C.dark, { n: 4 }); } }
  // Masts, lateen yards, stays.
  masts.forEach(([mz, mh, yl = 0.72], i) => {
    const z = mz * L, H = F + mh * L; b.rod([0, F - 0.3, z], [0, H + 1.5, z + 0.4], 0.32, 0.17, C.spar, { n: 7 });
    lateen(b, z + 0.4, H, yl * L, { stripe: o.stripe, side: i % 2 ? -1 : 1 });
    shrouds(b, h, [0, H, z + 0.3], z + 1.5, (t) => r(t), detail ? 5 : 2, 4);
    if (i === 0) { b.rod([0, H - 0.6, z + 0.4], [0, H + 0.3, z + 0.4], 0.75, 0.95, C.oak, { n: 8 }); flag(b, [0, H + 3.4, z + 0.4], L * 0.16, L * 0.035, flagN, [0.25, -1], true); b.rod([0, H + 1.3, z + 0.4], [0, H + 3.6, z + 0.4], 0.08, 0.05, C.spar, { n: 4 }); }
  });
  { const z = h.zAt(0, ys) + 0.4; b.rod([W * 0.4, ys, z], [W * 0.4, ys + 5.4, z - 1.2], 0.08, 0.05, C.spar, { n: 4 }); flag(b, [W * 0.4, ys + 5.3, z - 1.2], 5.2, 3.4, flagN, [0.25, -1]); }
  // Soldiers: on the platform, the gangway and round the awning.
  const crew = detail ? o.crew || 26 : 6, sc = o.soldiers;
  for (let i = 0; i < crew; i++) { const f = i / crew, c = sc[i % sc.length], j = () => b.rnd() - 0.5; if (f < 0.35) b.man(j() * wb * 0.75, F + 1.83, zb + j() * L * 0.075, j() * 0.8, c, { hat: o.hat }); else if (f < 0.82) b.man(j() * 0.7, F + 0.55, lerp(z0, z1, (f - 0.35) / 0.47), j() * 2, c, { hat: o.hat }); else b.man((i % 2 ? 1 : -1) * W * 0.3, r(0.17) - 0.35, -L * 0.33 + j() * 2, j() * 3, c, { hat: o.hat }); }
  return h;
}

/** Slav dugout: a hollowed log with a raised plank side and paddlers. */
function dugout(b, o) {
  const h = lines({ L: 11, B: 1.5, D: 0.4, F: 0.55, sheer: (t) => 0.45 * Math.abs(2 * t - 1) ** 3, bow: 0.4, bowP: 2, stern: 0.4, transom: 0.05, rake: [0.6, 0.8] });
  plank(b, h, [[{ y: 0.15 }, { y: 0.55, s: 1 }, C.oak]], { nu: 24 });
  deck(b, h, () => 0.12, 0.05, 0.95, C.dark); cap(b, h, h.rail, C.spar, 0, 1, 0.07, 12);
  oars(b, h, { z0: -3.4, z1: 3.2, n: 6, y: 0.75, x: (z) => h.skin(h.t(z), 0.5), len: 2.1, rowers: 1, coats: o.coats });
  for (let i = 0; i < 4; i++) b.man(0, 0.15, -3 + i * 2, b.rnd() - 0.5, o.soldiers[i % o.soldiers.length], { hat: o.hat });
}

/* ---------------------------------------------------------- sailing ships ---- */

/** Decked castle fore or aft, following the hull between stations t0 and t1. */
function castle(b, h, t0, t1, y0, y1, col, { over = 0.2, rail = C.dark, windows = false, crenel = false } = {}) {
  for (const s of [1, -1]) b.surf((u, v) => { const t = lerp(t0, t1, u), Y = lerp(y0(t), y1(t), v); return [s * (h.skin(t, Math.min(Y, h.F)) + over * v), Y, h.zAt(t, Math.min(Y, h.F))]; }, 12, 2, col, { flip: s > 0 });
  for (const t of [t0, t1]) b.surf((u, v) => { const Y = lerp(y0(t), y1(t), v), w = h.skin(t, Math.min(Y, h.F)) + over * v; return [lerp(-w, w, u), Y, h.zAt(t, Math.min(Y, h.F))]; }, 4, 1, col, { flip: t === t0 });
  b.surf((u, v) => { const t = lerp(t0, t1, v), Y = y1(t) - 0.9, w = h.skin(t, h.F) + over * 0.6; return [lerp(-w, w, u), Y, h.zAt(t, h.F)]; }, 2, 6, C.deck, { flip: true, uv: (u, v, P) => [P[2], P[0]] });
  for (const s of [1, -1]) for (let i = 0; i < 8; i++) {
    const a = lerp(t0, t1, i / 8), c = lerp(t0, t1, (i + 1) / 8), P = (t, d = 0) => [s * (h.skin(t, h.F) + over), y1(t) + d, h.zAt(t, h.F)];
    b.rod(P(a), P(c), 0.13, 0.13, rail, { n: 4 });
    if (crenel && i % 2 === 0) { const p = P((a + c) / 2, 0.4); b.box(...p, 0.14, 0.8, (h.L * (c - a)) * 0.9, col); }
    if (windows) { const p = P((a + c) / 2); p[1] = lerp(y0((a + c) / 2), y1((a + c) / 2), 0.55); b.box(p[0], p[1], p[2], 0.1, 0.7, 0.8, C.glass, { k: K.PLAIN }); }
  }
}

/** One mast with its square yards: heights are shares of H; sails [w0, w1, top, drop]. */
function mast(b, h, z, foot, H, { sails = [], r = 0.4, tops = [], lat = 0, col = C.canvas, stay = null, n = 5, rat = 5, rake = 0, gaff = 0 } = {}) {
  const top = [0, H, z - rake]; b.rod([0, foot, z], [0, lerp(foot, H, 0.5), z - rake * 0.5], r, r * 0.8, C.spar, { n: 8 }); b.rod([0, lerp(foot, H, 0.48), z - rake * 0.5 + r], [0, H, z - rake + r * 0.5], r * 0.62, r * 0.2, C.spar, { n: 6 });
  for (const t of tops) { const y = lerp(foot, H, t); b.box(0, y, z - rake * t - r * 0.9, r * 6, 0.22, r * 4, C.dark, { taper: 1.12 }); }
  for (const [w0, w1, y, d] of sails) square(b, z - rake * ((y - foot) / (H - foot)), y, w0, w1, d, { col, mast: r });
  if (lat) lateen(b, z, lerp(foot, H, 0.62), lat, { col, side: 1, slope: 0.8 });
  if (gaff) { const y = lerp(foot, H, 0.42); b.rod([0, y - 1, z - 0.4], [0, y + 3, z - gaff], 0.16, 0.08, C.spar, { n: 5 }); b.rod([0, foot + 1.6, z - 0.4], [0, foot + 2, z - gaff * 1.25], 0.18, 0.1, C.spar, { n: 5 }); b.surf((u, v) => { const a = lerp(0.6, lerp(gaff * 1.2, gaff, v), u); return [0.09 * gaff * Math.sin(Math.PI * u) * Math.sin(Math.PI * (0.15 + v * 0.7)), lerp(foot + 1.9, lerp(y - 1, y + 2.8, u), v), z - a]; }, 6, 6, col, { k: K.SAIL, anchor: (u) => [0, lerp(y - 1, y + 2.8, u), z - lerp(0.6, gaff, u)], uv: (u, v) => [u * gaff, v * 9] }); }
  const y1 = (t) => h.rail(t) - 0.2, mid = tops.length ? lerp(foot, H, tops[0]) : H * 0.8;
  shrouds(b, h, [0, mid, z - rake * 0.5], z + 0.6, y1, n, 3.6, rat);
  if (tops.length > 1) { const a = lerp(foot, H, tops[1]); for (const s of [1, -1]) for (const e of [0, 1]) b.line([s * r * 3.4, mid, z - e * 1.4], [0, a, z - rake * 0.8]); }
  if (stay) { b.line([0, mid, z], stay); b.line([0, lerp(mid, H, 0.7), z - rake], [stay[0], stay[1] + 2, stay[2] + 4]); }
  b.line(top, [h.B * 0.4, h.rail(0.1), z - (H - foot) * 0.32]); b.line(top, [-h.B * 0.4, h.rail(0.1), z - (H - foot) * 0.32]);
}

/** A jib or staysail between two points on a stay and its sheet. */
function jib(b, a, c, s, col = C.canvas) {
  b.surf((u, v) => { const p = a.map((x, i) => lerp(x, c[i], u)), q = a.map((x, i) => lerp(x, s[i], u)), P = p.map((x, i) => lerp(x, q[i], v)); P[0] += 1.3 * Math.sin(Math.PI * v) * Math.sin(Math.PI * clamp(u * 0.9 + 0.05)); return P; }, 6, 4, col, { k: K.SAIL, anchor: (u) => a.map((x, i) => lerp(x, c[i], u)), uv: (u, v) => [v * 9, u * 14] });
  b.line(a, c);
}

function hands(b, h, y, n, coats, hat, z0, z1) { for (let i = 0; i < n; i++) { const z = lerp(z0, z1, b.rnd()), t = h.t(z), w = h.skin(t, h.F) - 0.7, s = i % 2 ? 1 : -1; b.man(s * w * (0.45 + 0.5 * b.rnd()), y(t), z, s * Math.PI / 2 + b.rnd() - 0.5, coats[i % coats.length], { hat }); } }

/** Cog: high clinker sides, straight raked posts, fighting castles, one great square sail. */
function cog(b, o) {
  const L = o.L || 24, B = o.B || 7.4, F = 2.9, h = lines({ L, B, D: 2, F, sheer: (t) => 1.5 * Math.abs(2 * t - 1) ** 2.2, bow: 0.46, bowP: 2.3, stern: 0.44, transom: 0.03, rake: [2.6, 4.2] });
  plank(b, h, [[{ y: 0.15 }, { y: F, s: 1 }, o.hull || C.oak]], { nu: 34, bottom: C.tar }); cap(b, h, h.rail, C.dark, 0, 1, 0.16);
  // Overlapping clinker strakes and the through-beam heads.
  for (let i = 1; i < 6; i++) { const f = i / 6; cap(b, h, (t) => lerp(0.15, h.rail(t), f), C.dark, 0.02, 0.98, 0.06, 14); }
  for (const t of [0.3, 0.45, 0.62, 0.76]) for (const s of [1, -1]) { const p = h.at(t, F * 0.72, s); b.box(p[0] + s * 0.2, p[1], p[2], 0.7, 0.4, 0.4, C.dark); }
  deck(b, h, (t) => h.rail(t) - 1.1);
  const up = (d) => () => h.rail(0.05) + d;
  castle(b, h, 0.02, 0.3, (t) => h.rail(t) - 0.1, up(2.6), C.oak, { over: 0.7, crenel: true });
  castle(b, h, 0.8, 0.98, (t) => h.rail(t) - 0.1, () => h.rail(0.95) + 2.2, C.oak, { over: 0.9, crenel: true });
  b.box(0, 1, h.zAt(0, 1) - 0.5, 0.2, 4.4, 1.2, C.oak, { pitch: 0.28 });
  const z = 0.4, H = 24; b.rod([0, 1, z], [0, H, z], 0.45, 0.26, C.spar, { n: 8 });
  b.rod([0, H - 1.6, z], [0, H - 0.2, z], 0.8, 1.15, C.oak, { n: 9 });
  square(b, z, H - 3, 15, 15.6, 13, { belly: 0.2, nu: 12, nv: 9, mast: 0.45, col: o.canvas || C.canvas }); shrouds(b, h, [0, H - 2, z], z - 0.5, h.rail, 4, 4, 0);
  b.line([0, H - 2, z], [0, h.rail(1), L / 2 + 1]); b.line([0, H - 2, z], [0, h.rail(0) + 2.6, -L / 2]);
  b.rod([0, H, z], [0, H + 3, z], 0.1, 0.05, C.spar, { n: 4 }); flag(b, [0, H + 3, z], 6, 2.6, o.flagN, [0.45, 1]);
  { const Y = h.rail(0.05) + 2.6; b.rod([0, Y - 1, -L * 0.45], [0, Y + 3.4, -L * 0.45], 0.08, 0.05, C.spar, { n: 4 }); flag(b, [0, Y + 3.4, -L * 0.45], 3.6, 2.4, o.flagN, [0.45, 1]); }
  hands(b, h, (t) => h.rail(t) - 1, o.detail ? 14 : 4, o.soldiers, o.hat, -L * 0.18, L * 0.26);
  hands(b, h, () => h.rail(0.05) + 1.7, o.detail ? 10 : 3, o.soldiers, o.hat, -L * 0.44, -L * 0.24); hands(b, h, () => h.rail(0.95) + 1.3, o.detail ? 7 : 2, o.soldiers, o.hat, L * 0.33, L * 0.42);
}

/** Roman merchantman: rounded hull, swan's-neck stern, mainsail and the small raked artemon. */
function corbita(b, o) {
  const L = 27, B = 8, F = 2.6, h = lines({ L, B, D: 2.2, F, sheer: (t) => 2.4 * Math.max(0, 0.32 - t) ** 1.5 * 6 + 1.2 * Math.max(0, t - 0.7) ** 2 * 9, bow: 0.42, bowP: 2.2, stern: 0.42, transom: 0.05, rake: [3, 3] });
  plank(b, h, [[{ y: 0.15 }, { y: F - 0.7, s: 0.8 }, C.oak], [{ y: F - 0.7, s: 0.8 }, { y: F - 0.35, s: 0.9 }, C.dark], [{ y: F - 0.35, s: 0.9 }, { y: F, s: 1 }, C.oak]], { nu: 34, bottom: C.tar });
  deck(b, h, (t) => h.rail(t) - 0.8); cap(b, h, h.rail, C.dark, 0, 1, 0.15);
  castle(b, h, 0.1, 0.27, (t) => h.rail(t) - 0.6, () => h.rail(0.12) + 1.4, C.deck, { over: 0.25 });
  let p = [0, h.rail(0), h.zAt(0, h.rail(0))]; for (let i = 0; i < 6; i++) { const a = -0.5 + i * 0.52, q = [0, p[1] + Math.cos(a) * 0.8, p[2] - Math.sin(a + 0.9) * 0.55 * (i < 3 ? 1 : -1)]; b.rod(p, q, 0.3 - i * 0.03, 0.27 - i * 0.03, C.gilt, { n: 6 }); p = q; }
  for (const s of [1, -1]) b.box(s * B * 0.36, 0.9, -L * 0.42, 0.14, 5.4, 0.9, C.spar, { pitch: 0.4 });
  b.rod([0, 1, 0.5], [0, 20, 0.5], 0.4, 0.24, C.spar, { n: 8 }); square(b, 0.5, 18.6, 16, 16.5, 11.5, { belly: 0.18, nu: 12, nv: 8, mast: 0.4 });
  b.surf((u, v) => [lerp(-7.6, 7.6, u) * (1 - v), 18.9 + v * 3, 1.1], 6, 3, C.canvas, { k: K.SAIL, anchor: (u) => [lerp(-7.6, 7.6, u), 18.7, 1.1], uv: (u, v) => [u * 15, v * 3] });
  shrouds(b, h, [0, 18.4, 0.5], 1, h.rail, 4, 4); b.line([0, 18.6, 0.5], [0, h.rail(1), L / 2 + 1]);
  b.rod([0, 2.6, L * 0.38], [0, 9.6, L * 0.6], 0.24, 0.13, C.spar, { n: 6 }); square(b, L * 0.56, 8.6, 6, 6, 4.2, { mast: 0.2 });
  flag(b, [0, 23, 0.5], 4.5, 1.6, o.flagN, [0.4, 1], true); hands(b, h, (t) => h.rail(t) - 0.75, o.detail ? 14 : 4, o.soldiers, o.hat, -L * 0.2, L * 0.3);
}

/**
 * Three-masted ships from the carrack to the last sailing three-decker. style: 'carrack' (1450–1540),
 * 'galleon' (to about 1660), 'line' (1690–1830). decks = gun decks; paint = [side, gun band, port].
 */
function threeMaster(b, o) {
  const { style, L, B, decks, detail } = o, line = style === 'line', car = style === 'carrack';
  const dh = line ? 2.15 : 2, F = 1.35 + decks * dh, D = line ? 6 : 4;
  const h = lines({ L, B, D, F, sheer: (t) => (line ? 1.5 : 3) * Math.max(0, 0.45 - t) ** 2 * 5 + (line ? 0.6 : 1.4) * Math.max(0, t - 0.6) ** 2 * 6, bow: line ? 0.24 : 0.36, bowP: line ? 2.3 : 2.1, stern: 0.3, transom: line ? 0.72 : 0.6, tumble: line ? 0.14 : 0.22, rake: [line ? 1.6 : 3, line ? 1.4 : 4.5] });
  const [side, band, lid] = o.paint, bands = [[{ y: 0.15 }, { y: 1.2, s: 0.5 }, line ? C.black : C.tar]];
  for (let d = 0; d < decks; d++) { const y = 1.35 + d * dh; bands.push([{ y: y - 0.15, s: 0.5 + 0.15 * d }, { y: y + 1.25, s: 0.55 + 0.15 * d }, band], [{ y: y + 1.25, s: 0.55 + 0.15 * d }, { y: d === decks - 1 ? F : y + dh - 0.15, s: d === decks - 1 ? 1 : 0.65 + 0.15 * d }, side]); }
  plank(b, h, bands, { nu: detail ? 44 : 20, bottom: line && o.year > 1780 ? C.copper : C.tar });
  const r = h.rail; deck(b, h, (t) => r(t) - 1.1); cap(b, h, r, side, 0, 1, 0.16, detail ? 22 : 8);
  // Gunports: open lids, the dark opening and the run-out gun.
  const per = Math.round((L * 0.74) / (line ? 3.5 : 4.2)), step = detail ? 1 : 2;
  for (let d = 0; d < decks; d++) for (let i = 0; i < per; i += step) for (const s of [1, -1]) {
    const t = lerp(0.1, 0.86, (i + (d % 2) * 0.5) / per), y = 1.95 + d * dh + (0.55 + 0.15 * d) * h.sheer(t), p = h.at(t, y, s), q = h.at(t + 0.01, y, s);
    const tl = Math.hypot(q[0] - p[0], q[2] - p[2]), n = [(s * (q[2] - p[2])) / tl, 0, (-s * (q[0] - p[0])) / tl], yw = Math.atan2(n[0], n[2]);
    b.box(p[0], y, p[2], 0.92, 0.86, 0.08, C.black, { yaw: yw, k: K.PLAIN });
    b.box(p[0] + n[0] * 0.42, y + 0.58, p[2] + n[2] * 0.42, 0.95, 0.09, 0.85, lid, { yaw: yw, pitch: -0.25, k: K.PLAIN });
    gun(b, [p[0] - n[0] * 0.2, y - 0.1, p[2]], n, 1.5, 0.17);
  }
  // Upper works aft (quarterdeck and poop) and forward.
  const a1 = line ? 1.5 : car ? 3.4 : 2.6, wood = line ? side : o.upper || side;
  castle(b, h, 0.0, 0.42, (t) => r(t) - 0.2, (t) => r(t) + a1 * 0.75, wood, { over: -0.1, rail: line ? band : C.gilt });
  castle(b, h, 0.0, 0.2, (t) => r(t) + a1 * 0.6, (t) => r(t) + a1 * (line ? 1.75 : 2), line ? side : band, { over: -0.35, rail: C.gilt });
  castle(b, h, car ? 0.8 : 0.78, car ? 1 : 0.93, (t) => r(t) - 0.2, (t) => r(t) + (car ? 4.2 : line ? 1 : 2), wood, { over: car ? 0.8 : -0.05, rail: line ? band : C.gilt, crenel: false });
  // Stern: rows of windows, galleries, the taffrail with its lanterns; rudder below.
  const zs = h.zAt(0, F), ws = h.skin(0, F) * 2, ty = r(0) + a1 * 1.75, rows = car ? 1 : line ? Math.min(3, decks) : 2;
  b.surf((u, v) => { const y = lerp(F * 0.5, ty + 0.5, v), w = ws * lerp(1.02, 0.78, v); return [lerp(-w / 2, w / 2, u) , y, zs - 0.5 - 1.1 * v]; }, 6, 6, line ? side : band, { flip: true });
  for (let k = 0; k < rows; k++) { const y = lerp(F * 0.62, ty - 1, rows > 1 ? k / (rows - 1) : 0.5), w = ws * 0.86, z = zs - 0.75 - 1.1 * ((y - F * 0.5) / (ty + 0.5 - F * 0.5)); for (let i = 0; i < 7; i++) b.box(lerp(-w / 2, w / 2, (i + 0.5) / 7) * 0.92, y, z, w / 9, 1, 0.14, C.glass, { k: K.PLAIN }); b.box(0, y - 0.75, z - 0.25, w, 0.16, 0.8, C.gilt); b.box(0, y + 0.72, z - 0.05, w, 0.12, 0.3, C.gilt); for (const s of [1, -1]) if (!car) b.rod([s * ws * 0.5, y - 0.8, zs + 1.4], [s * ws * 0.48, y + 0.9, zs + 1.2], 0.9, 0.75, k % 2 ? side : band, { n: 8 }); }
  for (const x of line ? [-1.6, 0, 1.6] : [0]) { b.rod([x, ty + 0.4, zs - 1.8], [x, ty + 1.7, zs - 2], 0.06, 0.06, C.gilt, { n: 4 }); b.rod([x, ty + 1.7, zs - 2], [x, ty + 2.6, zs - 2], 0.3, 0.42, C.lamp, { n: 6, k: K.LAMP }); b.rod([x, ty + 2.6, zs - 2], [x, ty + 3.1, zs - 2], 0.44, 0.04, C.gilt, { n: 6 }); }
  b.box(0, F * 0.18 - 1, h.zAt(0, 0) - 0.7, 0.4, F * 0.8 + 3, 1.6, C.oak, { pitch: 0.08 });
  // Head: beak, rails and figurehead; the bowsprit over it.
  const zb = L / 2, yb = r(1), bl = car ? 0 : line ? 5.5 : 8.5, tip = [0, yb + (line ? 1.2 : 0.4), zb + bl];
  if (!car) { for (const s of [1, -1]) for (const e of [0, 1]) b.rod([s * 1.3, yb - 0.4 - e * 1.4, zb - 0.6], [s * 0.15, tip[1] - e * 0.9, tip[2] - e * 0.7], 0.17, 0.12, e ? side : C.gilt, { n: 5 }); b.box(0, yb - 1.5, zb + bl * 0.35, 0.4, 2.6, bl * 0.8, C.dark, { pitch: -0.28 }); b.rod([0, tip[1] - 1.5, tip[2] - 0.5], [0, tip[1] + 0.5, tip[2] + 0.4], 0.26, 0.34, C.gilt, { n: 7 }); }
  const bs = [0, yb + L * 0.2, zb + L * 0.33]; b.rod([0, yb - 0.6, zb - 4], bs, 0.42, 0.16, C.spar, { n: 7 });
  // Rig.
  const H = L * (line ? 0.98 : car ? 0.86 : 0.86), col = o.canvas || C.canvas, zf = L * 0.33, zm = -L * 0.02, zz = -L * 0.32, f0 = F - 1, S = (w) => w * L;
  const course = !o.fighting; // courses are clewed up for action
  const set = (s, H1) => [...(course ? [[S(0.42) * s, S(0.44) * s, H1 * 0.47, H1 * 0.27]] : [[S(0.42) * s, S(0.4) * s, H1 * 0.47, 1.4]]), [S(0.31) * s, S(0.42) * s, H1 * 0.74, H1 * 0.25], ...(line ? [[S(0.2) * s, S(0.3) * s, H1 * 0.92, H1 * 0.165]] : [])];
  const T = [0.45, 0.76];
  mast(b, h, zm, f0, H, { sails: set(1, H), r: 0.55, tops: T, col, stay: [0, yb + 1, zb - 1], n: detail ? 7 : 2, rat: detail ? 7 : 0, rake: 1 });
  mast(b, h, zf, f0, H * 0.9, { sails: set(0.88, H * 0.9), r: 0.5, tops: T, col, stay: [0, yb + L * 0.12, zb + L * 0.2], n: detail ? 6 : 2, rat: detail ? 7 : 0 });
  if (line) mast(b, h, zz, f0 + 2, H * 0.78, { sails: [[S(0.24), S(0.31), H * 0.6, H * 0.19], [S(0.15), S(0.23), H * 0.74, H * 0.13]], r: 0.36, tops: T, col, n: detail ? 4 : 2, rat: detail ? 5 : 0, rake: 1.2, gaff: L * 0.17 });
  else mast(b, h, zz, f0 + 3, H * 0.66, { r: 0.32, lat: L * 0.4, col, n: 3, rat: 0, tops: car ? [] : [0.62] });
  if (line) { const m = [0, H * 0.72, zf]; jib(b, [0, H * 0.66, zf + 1], bs, [0.4, yb + 3, zb + 1], col); jib(b, [0, H * 0.4, zf + 1], [0, yb + L * 0.11, zb + L * 0.18], [0.4, yb + 2, zb - 3], col); b.line(m, bs); }
  else { square(b, zb + L * 0.2, yb + L * 0.1, S(0.16), S(0.16), L * 0.09, { col, mast: 0.2 }); if (!car) { b.rod(bs, [0, bs[1] + L * 0.12, bs[2]], 0.14, 0.08, C.spar, { n: 5 }); } }
  // Colours: ensign at the stern, masthead pennant and flag.
  const dir = [0.55, 0.85], e = [0, ty + 0.4, zs - 1.6]; b.rod(e, [0, ty + 8, zs - 3.4], 0.12, 0.07, C.spar, { n: 4 }); flag(b, [0, ty + 7.8, zs - 3.4], L * 0.17, L * 0.105, o.flagN, [0.9, -0.2]);
  flag(b, [0, H + 1.6, zm - 1], L * 0.24, L * 0.02, o.pennant ?? o.flagN, dir, true); if (o.command) flag(b, [0, H * 0.9 + 2, zf], L * 0.09, L * 0.055, o.commandN ?? o.flagN, dir);
  hands(b, h, (t) => r(t) - 1, detail ? 26 : 5, o.crewCoats, o.hat, -L * 0.05, L * 0.28); hands(b, h, (t) => r(t) + a1 * 0.75 - 0.9, detail ? 12 : 2, o.soldiers, o.hat, -L * 0.28, -L * 0.1);
  // Boats on the booms.
  if (line) for (const s of [0.9, -0.9]) b.box(s, r(0.6) - 0.1, L * 0.12, 1.5, 0.8, 7, C.white, { taper: 1.15 });
}

/* ------------------------------------------------------------ steel ships ---- */

/** A gunhouse and its barrels, trained by the shader about its ring. dir: 1 forward, -1 aft. */
function turret(b, z, y, w, l, n, dir, len, col, { x = 0, hh = 2.3, cal = 0.5, barb = 0 } = {}) {
  const A = [x, y, z], o = { k: dir > 0 ? K.TURRET : K.TURRET + 0.2, anchor: A };
  b.rod([x, y - 2.4 - barb, z], [x, y, z], w * 0.46, w * 0.46, col, { n: 14, k: K.STEEL });
// An eight-sided gunhouse: sloped face plate, sides leaning in, a flat roof with sighting hoods and a rangefinder.
  const lo = [[0.33, 0.5], [0.5, 0.2], [0.5, -0.3], [0.33, -0.58]], hi = [[0.29, 0.27, 0.86], [0.44, 0.1, 1], [0.44, -0.28, 1], [0.29, -0.52, 1]], Q = (p, s, h) => [x + s * p[0] * w, y + h * hh, z + dir * p[1] * l];
  const base = [...lo.map((p) => Q(p, 1, 0)), ...[...lo].reverse().map((p) => Q(p, -1, 0))], top = [...hi.map((p) => Q(p, 1, p[2])), ...[...hi].reverse().map((p) => Q(p, -1, p[2]))], mid = [x, y + hh * 0.4, z];
  const face = (P, tone = 1) => { const [A0, B0, C0] = P, u = B0.map((v, i) => v - A0[i]), t = C0.map((v, i) => v - A0[i]); let N = [u[1] * t[2] - u[2] * t[1], u[2] * t[0] - u[0] * t[2], u[0] * t[1] - u[1] * t[0]]; const L = Math.hypot(...N) || 1, c = [0, 1, 2].map((i) => P.reduce((q, p) => q + p[i], 0) / P.length - mid[i]), out = N[0] * c[0] + N[1] * c[1] + N[2] * c[2] > 0 ? 1 : -1; N = N.map((v) => (v / L) * out); const id = P.map((p) => b.v(p, N, col.map((v) => v * tone), o.k, A, [p[2] + p[0] * 0.5, p[1]])); for (let i = 1; i < P.length - 1; i++) b.i.push(...(out > 0 ? [id[0], id[i], id[i + 1]] : [id[0], id[i + 1], id[i]])); };
  for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; face([base[i], base[j], top[j], top[i]], 0.97); } face(top, 1.04);
  if (w > 5) { for (const s of [1, -1]) b.box(x + s * w * 0.28, y + hh * 1.08, z + dir * l * 0.02, w * 0.1, hh * 0.22, l * 0.12, col, { ...o, taper: 0.8 }); b.rod([x - w * 0.42, y + hh * 1.12, z - dir * l * 0.36], [x + w * 0.42, y + hh * 1.12, z - dir * l * 0.36], 0.32, 0.32, col, { ...o, n: 7, cap: true }); b.box(x, y + hh * 1.08, z - dir * l * 0.36, w * 0.2, hh * 0.24, 1, col, o); }
  for (let i = 0; i < n; i++) { const X = x + (i - (n - 1) / 2) * w * (n > 2 ? 0.27 : 0.34); b.rod([X, y + hh * 0.46, z + dir * l * 0.36], [X, y + hh * 0.56, z + dir * l * 0.56], cal * 1.7, cal * 1.35, col.map((v) => v * 0.8), { ...o, n: 8, cap: true }); } // canvas and collars where the barrels come out
  for (let i = 0; i < n; i++) { const X = x + (i - (n - 1) / 2) * w * (n > 2 ? 0.27 : 0.34), a = [X, y + hh * 0.5, z + dir * l * 0.5], m = [X, y + hh * 0.5 + len * 0.05, z + dir * (l * 0.5 + len * 0.45)], e = [X, y + hh * 0.5 + len * 0.1, z + dir * (l * 0.5 + len)]; b.rod(a, m, cal * 1.1, cal * 0.85, col, { ...o, n: 7 }); b.rod(m, e, cal * 0.8, cal * 0.55, col, { ...o, n: 7, cap: C.black }); }
}

/** Steel warship: hull, armoured belt line, turrets, superstructure, funnels, masts, boats. */
function steel(b, o) {
  const { L, B, F, paint, detail } = o, P = rgb(paint), Pd = P.map((v) => v * 0.72), dk = o.woodDeck === false ? P.map((v) => v * 0.62) : C.deck.map((v) => v * 0.82);
  const h = lines({ L, B, D: o.D || 8, F, sheer: (t) => (o.rise ?? 2.4) * Math.max(0, t - 0.45) ** 2 * 3.3 + (o.quarter && t < o.quarter ? -o.drop : 0), bow: 0.42, bowP: 1.75, stern: 0.3, transom: o.transom ?? 0.22, rake: o.rake || [2, o.ram ? -4 : 1.5] });
  const r = h.rail, S = { k: K.STEEL };
  plank(b, h, [[{ y: 0.15 }, { y: 0.9 }, C.black], [{ y: 0.9 }, { y: F, s: 1 }, P]], { nu: detail ? 60 : 26, k: K.STEEL, bottom: rgb('#5a1f1a') });
  deck(b, h, (t) => r(t) - 0.15, 0.005, 0.99, dk, o.woodDeck === false ? K.STEEL : K.WOOD);
  for (const s of [1, -1]) for (let i = 0; i < 40; i++) { const t = lerp(0.03, 0.97, i / 40); if (detail && i % 2 === 0) { const p = h.at(t, r(t), s); b.rod(p, [p[0], p[1] + 1.1, p[2]], 0.09, 0.09, P, { n: 3, k: K.STEEL }); } }
  for (const s of [1, -1]) for (let i = 0; i < 20; i++) { const a = lerp(0.03, 0.97, i / 20), c = lerp(0.03, 0.97, (i + 1) / 20), p = h.at(a, r(a), s), q = h.at(c, r(c), s); b.line([p[0], p[1] + 1.1, p[2]], [q[0], q[1] + 1.1, q[2]], 0.06, P); if (detail) b.line([p[0], p[1] + 0.6, p[2]], [q[0], q[1] + 0.6, q[2]], 0.045, P); }
  // Portholes and the anchor.
  if (detail) for (const s of [1, -1]) for (let i = 0; i < 26; i++) { const t = lerp(0.1, 0.92, i / 26), p = h.at(t, r(t) - 1.9, s); b.box(p[0], p[1], p[2], 0.14, 0.42, 0.42, C.black, { k: K.PLAIN }); if (L > 90 && i % 3) { const e = h.at(t, r(t) - 4.1, s); b.box(e[0], e[1], e[2], 0.14, 0.4, 0.4, C.black, { k: K.PLAIN }); } }
  for (const s of [1, -1]) { const p = h.at(0.93, r(0.93) - 2, s); b.box(p[0] + s * 0.1, p[1], p[2], 0.4, 2, 1.4, C.black, { k: K.PLAIN }); }
  const at = (z) => r(h.t(z * L)) - 0.1;
  for (const [z, lift = 0, dir = 1, x = 0] of o.turrets || []) turret(b, z * L, at(z) + 1.6 + lift, o.tw, o.tl, o.tn || 2, dir, o.gl, P, { x: x * B, barb: lift, cal: o.cal || 0.5, hh: o.th || 2.4 });
  for (const [z, x, dir = 1] of o.mounts || []) turret(b, z * L, at(z) + 1, 3, 3.6, 1, dir, 6, P, { x: x * B, cal: 0.2, hh: 1.7 });
  // Casemate guns along the side, trained outboard.
  for (const [z0, z1, n] of o.casemates || []) for (let i = 0; i < n; i++) for (const s of [1, -1]) { const t = h.t(lerp(z0, z1, n > 1 ? i / (n - 1) : 0) * L), y = r(t) - 1.6, p = h.at(t, y, s); b.rod([p[0] - s * 0.8, y - 1.1, p[2]], [p[0] - s * 0.8, y + 1.1, p[2]], 1.3, 1.3, Pd, { n: 8, ...S }); gun(b, [p[0], y, p[2]], [s * 0.86, 0, 0.5 * (t > 0.5 ? 1 : -1)], 5.4, 0.22, P); }
  for (const [z, y0, w, hh, l, x = 0] of o.house || []) { const y = at(z) + y0; b.box(x * B, y + hh / 2, z * L, w, hh, l, P, S); b.box(x * B, y + hh + 0.06, z * L, w + 0.6, 0.18, l + 0.6, Pd, S); if (detail && w > 5) { const m = Math.max(2, Math.round(w / 1.5)); for (let i = 0; i < m; i++) b.box(x * B + lerp(-w / 2, w / 2, (i + 0.5) / m), y + hh * 0.68, z * L + l / 2 + 0.03, w / m * 0.62, hh * 0.22, 0.1, C.glass, { k: K.PLAIN }); } }
  for (const [z, hh, rx, rz, rake = 0] of o.funnels || []) { const y = at(z), n = 16; b.surf((u, v) => { const a = u * Math.PI * 2, f = v > 0.93 ? 1.05 : 1; return [Math.cos(a) * rx * f, y + v * hh, z * L + Math.sin(a) * rz * f - rake * v * hh]; }, n, 8, (u, v) => (v > 0.86 ? C.black : P), S); b.surf((u, v) => { const a = u * Math.PI * 2; return [Math.cos(a) * rx * v, y + hh - 0.3, z * L + Math.sin(a) * rz * v - rake * hh]; }, n, 1, C.black, { ...S, flip: true }); b.rod([0, y, z * L + rz + 0.5], [0, y + hh * 0.97, z * L + rz + 0.5 - rake * hh], 0.2, 0.2, P, { n: 5, ...S }); }
  for (const [z, hh, kind = 'pole', rake = 0] of o.mastsS || []) {
    const y = at(z), Z = z * L, t = [0, y + hh, Z - rake * hh]; b.rod([0, y, Z], t, 0.55, 0.22, P, { n: 7, ...S });
    if (kind === 'tripod') for (const s of [1, -1]) b.rod([s * 4, y, Z - (o.legs ?? 6)], [0, y + hh * 0.68, Z - rake * hh * 0.6], 0.42, 0.34, P, { n: 6, ...S });
    if (kind !== 'thin') { b.box(0, y + hh * 0.7, Z - rake * hh * 0.7, 4.2, 2, 4, P, { ...S, taper: 1.1 }); b.box(0, y + hh * 0.7 + 1.3, Z - rake * hh * 0.7, 4.6, 0.5, 4.4, Pd, S); }
    b.rod([-7, y + hh * 0.86, Z - rake * hh * 0.86], [7, y + hh * 0.86, Z - rake * hh * 0.86], 0.14, 0.14, P, { n: 4, ...S }); for (const s of [1, -1]) b.line(t, [s * B * 0.4, at(z - 0.05), Z - 7], 0.07); b.line(t, [0, at(0.45) + 1, L * 0.44], 0.05);
  }
  for (const [z, x] of o.boats || []) for (const s of [1, -1]) b.box(s * x * B, at(z) + 2.6, z * L, 2.4, 1.5, 9.5, C.white, { ...S, taper: 1.2 });
  for (const z of o.derricks || []) { const y = at(z); b.rod([0, y, z * L], [0, y + 19, z * L], 0.45, 0.25, P, { n: 6, ...S }); for (const e of [1, -1]) for (const s of [1, -1]) b.rod([s * 1.2, y + 2, z * L + e * 1], [s * 2.6, y + 12, z * L + e * 11], 0.24, 0.14, P, { n: 5, ...S }); for (const e of [1, -1]) b.box(0, y + 0.7, z * L + e * 9, B * 0.45, 1.2, 9, Pd, S); }
  for (const [z, x] of o.tubes || []) for (const e of [-1, 0, 1]) b.rod([x * B + e * 0.75, at(z) + 1.4, z * L - 3.6], [x * B + e * 0.75, at(z) + 1.4, z * L + 3.6], 0.36, 0.36, Pd, { n: 7, ...S, cap: true });
  const y = at(-0.485); b.rod([0, y, -L * 0.488], [0, y + 8, -L * 0.5], 0.12, 0.07, P, { n: 4, ...S }); flag(b, [0, y + 7.9, -L * 0.5], Math.max(6.5, L * 0.05), Math.max(4, L * 0.03), o.flagN, [0.2, -1]);
  if (o.mastsS?.[0]) { const [z, hh, , rake = 0] = o.mastsS[0]; flag(b, [0.6, at(z) + hh * 0.98, z * L - rake * hh], Math.max(5, L * 0.036), Math.max(3, L * 0.022), o.flagN, [0.2, -1]); }
  if (detail && L > 90) {
    // The bridge: open wings to the ship's side, a chart house, the armoured conning tower before it, a signal platform.
    if (o.house?.[1]) { const [zz, y0, w, hh, l] = o.house[1], Y = at(zz) + y0 + hh; b.box(0, Y + 0.1, zz * L + l * 0.2, B * 0.74, 0.2, 3.2, Pd, S); for (const s of [1, -1]) { b.box(s * B * 0.35, Y + 0.75, zz * L + l * 0.2, 1.8, 1.2, 3, P, S); b.rod([s * B * 0.33, at(zz), zz * L + l * 0.2], [s * B * 0.33, Y, zz * L + l * 0.2], 0.16, 0.16, P, { n: 5, ...S }); } b.box(0, Y + 1.5, zz * L, w * 0.62, 2.6, l * 0.5, P, S); b.box(0, Y + 1.9, zz * L + l * 0.25 + 0.04, w * 0.56, 0.7, 0.1, C.glass, { k: K.PLAIN }); b.box(0, Y + 2.9, zz * L, w * 0.72, 0.18, l * 0.6, Pd, S);
      const [z0, , , h0, l0] = o.house[0]; b.rod([0, at(z0), z0 * L + l0 / 2 + 2.2], [0, at(z0) + h0 + 1.6, z0 * L + l0 / 2 + 2.2], 2.4, 2.2, P, { n: 12, ...S, cap: true }); }
    // Steam pipes and bands round the funnels.
    for (const [zz, hh, rx, rz, rake = 0] of o.funnels || []) { const y = at(zz); for (const s of [1, -1]) for (const e of [-0.45, 0.45]) b.rod([s * rx * 0.96, y, zz * L + e * rz], [s * rx * 0.96, y + hh * 0.98, zz * L + e * rz - rake * hh], 0.16, 0.16, Pd, { n: 5, ...S }); for (const v of [0.3, 0.62]) b.surf((u, q) => { const a = u * Math.PI * 2; return [Math.cos(a) * rx * 1.04, y + (v + q * 0.02) * hh, zz * L + Math.sin(a) * rz * 1.04 - rake * v * hh]; }, 16, 1, Pd, S); }
    // Deck fittings: ventilators, hatches, bollards, capstans, a breakwater; searchlights on their stages.
    for (let i = 0; i < 16; i++) { const zz = lerp(-0.2, 0.2, i / 15) , s = i % 2 ? 1 : -1, X = s * B * (0.3 + 0.06 * (i % 3)), Y = at(zz); b.rod([X, Y, zz * L], [X, Y + 2, zz * L], 0.34, 0.3, P, { n: 6, ...S }); b.rod([X, Y + 2, zz * L - 0.2], [X, Y + 2.3, zz * L + 0.7], 0.42, 0.6, P, { n: 6, ...S, cap: C.black }); }
    for (const zz of [0.42, 0.39, -0.4, -0.43]) { b.box(0, at(zz) + 0.2, zz * L, 2.4, 0.5, 2.2, Pd, S); for (const s of [1, -1]) b.rod([s * h.skin(h.t(zz * L), F) * 0.8, at(zz), zz * L], [s * h.skin(h.t(zz * L), F) * 0.8, at(zz) + 0.8, zz * L], 0.3, 0.36, C.iron, { n: 6, ...S, cap: true }); }
    for (const s of [1, -1]) { const w = h.skin(h.t(L * 0.395), F) * 0.86; b.box(s * w * 0.5, at(0.395) + 0.55, L * 0.395 - 1.6, w * 1.08, 1.1, 0.14, P, { ...S, yaw: s * 0.5 }); b.line([s * 0.8, at(0.42) + 0.15, L * 0.42], [s * h.skin(0.95, F) * 0.7, at(0.45) + 0.15, L * 0.452], 0.14, C.iron); }
    for (const [zz, y0, w, hh, l] of (o.house || []).slice(0, 3)) for (const s of [1, -1]) { const Y = at(zz) + y0 + hh, X = s * w * 0.46; b.rod([X, Y, zz * L - l * 0.2], [X, Y + 1.1, zz * L - l * 0.2], 0.22, 0.22, P, { n: 5, ...S }); b.rod([X, Y + 1.5, zz * L - l * 0.2 - 0.5], [X, Y + 1.5, zz * L - l * 0.2 + 0.5], 0.55, 0.62, P, { n: 9, ...S, cap: C.white }); for (let i = 0; i < 5; i++) b.rod([X, Y, zz * L + lerp(-0.45, 0.45, i / 4) * l], [X, Y + 1.05, zz * L + lerp(-0.45, 0.45, i / 4) * l], 0.06, 0.06, P, { n: 3, ...S }); b.line([X, Y + 1.05, zz * L - l * 0.45], [X, Y + 1.05, zz * L + l * 0.45], 0.05, P); b.line([-X, Y + 1.05, zz * L + s * l * 0.45], [X, Y + 1.05, zz * L + s * l * 0.45], 0.05, P); }
    for (const [zz, hh, rx, rz, rake = 0] of o.funnels || []) for (const s of [1, -1]) for (const e of [1, -1]) b.line([0, at(zz) + hh * 0.86, zz * L - rake * hh], [s * B * 0.36, at(zz), zz * L + e * 9], 0.05);
  }
  if (detail) hands(b, h, (t) => r(t) - 0.1, o.crewN || 24, o.crewCoats, o.hat, -L * 0.42, L * 0.42);
}

/** A small motor boat or cabin cruiser of the Dunkirk "little ships". */
function littleShip(b, o) {
  const h = lines({ L: 13, B: 3.4, D: 1, F: 1.2, sheer: (t) => 0.5 * t * t, bow: 0.5, bowP: 1.8, stern: 0.2, transom: 0.8, rake: [0.2, 1.2] });
  plank(b, h, [[{ y: 0.15 }, { y: 0.35 }, C.black], [{ y: 0.35 }, { y: 1.2, s: 1 }, C.white]], { nu: 24 }); deck(b, h, (t) => h.rail(t) - 0.12); cap(b, h, h.rail, C.oak, 0, 1, 0.08, 12);
  b.box(0, 1.9, 0.4, 2.2, 1.4, 4.6, C.white, { k: K.STEEL }); b.box(0, 2.65, 0.4, 2.4, 0.12, 5, C.deck); for (const s of [1, -1]) for (let i = 0; i < 4; i++) b.box(s * 1.1, 2.05, -1.2 + i * 1.1, 0.06, 0.5, 0.7, C.glass, { k: K.PLAIN });
  b.rod([0, 2.6, 1], [0, 6, 0.7], 0.07, 0.04, C.spar, { n: 4 }); b.rod([0, 1.4, -6.2], [0, 3.6, -6.8], 0.05, 0.03, C.spar, { n: 4 }); flag(b, [0, 3.6, -6.8], 1.9, 1.15, o.flagN, [0.2, -1]);
  hands(b, h, (t) => h.rail(t) - 0.1, 9, [rgb('#5b5434')], rgb('#4a4632'), -5.5, -2.2); hands(b, h, (t) => h.rail(t), 3, [rgb('#5b5434')], rgb('#4a4632'), 3.4, 4.6);
}

/* ------------------------------------------------------------ the classes ---- */
const c = rgb, SKIN = [c('#8f6448'), c('#7d5640'), c('#a07a58'), c('#b9ab93')];
const NAVY = { crewCoats: [c('#1c2436'), c('#1c2436'), c('#d9d5cb')], hat: c('#e2ded2') };
const TAR = { crewCoats: [c('#8a8f96'), c('#2f3f5c'), c('#c9bda4'), c('#7c4a38')], hat: c('#241d18') };
const steelWW1 = (o) => ({ make: steel, k: 0.00092, D: 9, ...NAVY, tw: 8.6, tl: 11, gl: 13, cal: 0.5, ...o });

/** k: board units per metre (ships are drawn at a few class scales so that each stays readable). */
export const CLASSES = {
  liburna: { make: galley, k: 0.0033, L: 27, B: 4, F: 1.35, benches: 15, oar: 5, outrig: 0, masts: [[0.06, 0.4, 0.7]], coats: SKIN, soldiers: [c('#8b2a22'), c('#b9ab93'), c('#8f8f92')], hat: c('#8f8f92'), year: 324, crew: 16, bowRise: 1.4, sternRise: 3 },
  dromon: { make: galley, k: 0.0033, L: 32, B: 4.8, F: 2.1, benches: 25, oar: 6, outrig: 0, lower: true, masts: [[0.12, 0.4, 0.7], [-0.2, 0.32, 0.55]], shields: null, midCastle: true, coats: SKIN, soldiers: [c('#7a2c2a'), c('#8f8f92'), c('#6f7a4c')], hat: c('#8f8f92'), strake: C.ochre, year: 700, sternRise: 3, bowRise: 1.2 },
  shalandi: { make: galley, k: 0.0033, L: 31, B: 4.8, F: 2, benches: 25, oar: 6, outrig: 0, lower: true, masts: [[0.12, 0.4, 0.72], [-0.2, 0.32, 0.55]], coats: SKIN, soldiers: [c('#d8d2c2'), c('#b7a888'), c('#5d6b52')], hat: c('#e6e0d0'), strake: c('#59614c'), year: 700, sternRise: 3 },
  galleyMed: { make: galley, k: 0.0029, L: 39, B: 5, F: 1.35, benches: 25, oar: 7.6, masts: [[0.12, 0.36, 0.72]], coats: SKIN, soldiers: [c('#8f8f92'), c('#a33a30'), c('#d8d2c2')], hat: c('#8f8f92'), shields: [C.red, C.white], strake: C.red, awning: [C.red, C.white], year: 1340 },
  galley: { make: galley, k: 0.0028, L: 42, B: 5.2, F: 1.3, benches: 25, oar: 9.4, rowers: 2, guns: 5, masts: [[0.1, 0.36, 0.74], [0.33, 0.24, 0.42]], coats: SKIN, soldiers: [c('#8f8f92'), c('#a8803c'), c('#8b2a22'), c('#33445c')], hat: c('#9a9a9c'), strake: C.red, awning: [C.red, C.ochre], lantern: 1, year: 1571 },
  galleyReal: { make: galley, k: 0.0025, L: 56, B: 6.2, F: 1.5, benches: 29, oar: 10.6, rowers: 3, guns: 5, crew: 40, masts: [[0.08, 0.35, 0.74], [0.32, 0.25, 0.42]], coats: SKIN, soldiers: [c('#9a9a9e'), c('#c79a3c'), c('#a3261f')], hat: c('#9a9a9c'), hull: c('#8b2a22'), strake: C.gilt, trim: C.gilt, awning: [c('#a3261f'), C.gilt], lantern: 3, stripe: c('#a5423a'), year: 1571 },
  kadirga: { make: galley, k: 0.0028, L: 42, B: 5.3, F: 1.2, benches: 25, oar: 9.4, rowers: 2, guns: 3, masts: [[0.12, 0.38, 0.78]], coats: SKIN, soldiers: [c('#3f6b4a'), c('#a33a30'), c('#c9a24a'), c('#e3ddcd')], hat: c('#eee8da'), strake: c('#3e6a4c'), awning: [c('#3e6a4c'), c('#d8cba4')], lantern: 1, year: 1571 },
  bastarda: { make: galley, k: 0.0025, L: 54, B: 6.4, F: 1.4, benches: 29, oar: 10.4, rowers: 3, guns: 5, crew: 40, masts: [[0.1, 0.37, 0.76]], coats: SKIN, soldiers: [c('#a33a30'), c('#3f6b4a'), c('#c9a24a'), c('#2f5876')], hat: c('#eee8da'), hull: c('#6a3a26'), strake: C.gilt, trim: C.gilt, awning: [c('#a3261f'), c('#d8b04a')], lantern: 3, stripe: c('#7d8f6a'), year: 1571 },
  galleass: { make: galley, k: 0.0027, L: 48, B: 8.4, F: 2.9, D: 2.8, benches: 25, oar: 11, rowers: 2, guns: 9, crew: 44, masts: [[0.02, 0.38, 0.66], [0.32, 0.32, 0.5], [-0.27, 0.28, 0.44]], coats: SKIN, soldiers: [c('#9a9a9e'), c('#8b2a22'), c('#a8803c')], hat: c('#9a9a9c'), strake: C.red, awning: [C.red, C.ochre], lantern: 1, bow: 0.34, year: 1571, round: true },
  dugout: { make: dugout, k: 0.0058, coats: [c('#b7a888'), c('#8a7a5e'), c('#8f6448')], soldiers: [c('#b7a888'), c('#7a6a50')], hat: c('#5a4630') },
  cog: { make: cog, k: 0.0035, soldiers: [c('#8f8f92'), c('#a33a30'), c('#b7a888'), c('#5d6b52')], hat: c('#8f8f92') },
  corbita: { make: corbita, k: 0.0035, soldiers: [c('#b9ab93'), c('#8b5a3a'), c('#8b2a22')], hat: c('#8f6448') },
  carrack: { make: threeMaster, k: 0.0031, style: 'carrack', L: 31, B: 10, decks: 1, paint: [C.oak, c('#7d5a37'), C.dark], soldiers: [c('#8f8f92'), c('#8b2a22'), c('#b7a888')], crewCoats: [c('#b7a888'), c('#6b5a48')], hat: c('#8f8f92'), year: 1453 },
  galleon: { make: threeMaster, k: 0.0028, style: 'galleon', L: 38, B: 11, decks: 2, paint: [C.oak, C.ochre, C.red], upper: c('#7a3226'), soldiers: [c('#8f8f92'), c('#8b2a22')], crewCoats: [c('#b7a888'), c('#6b5a48')], hat: c('#5a4630'), year: 1600 },
  ship74: { make: threeMaster, k: 0.0022, style: 'line', L: 52, B: 14.4, decks: 2, soldiers: [c('#a3261f')], ...TAR, fighting: true, year: 1800 },
  ship100: { make: threeMaster, k: 0.0022, style: 'line', L: 57, B: 15.8, decks: 3, soldiers: [c('#a3261f')], ...TAR, fighting: true, year: 1800, command: true },
  ironDuke: steelWW1({ L: 190, B: 27.4, F: 7, paint: '#7f868b', turrets: [[0.345, 0, 1], [0.272, 3, 1], [0, 0, -1], [-0.235, 3, -1], [-0.31, 0, -1]], funnels: [[0.105, 17, 2.4, 4], [0.045, 17, 2.4, 3.2]], mastsS: [[0.165, 38, 'tripod']], house: [[0.195, 0, 13, 5, 15], [0.195, 5, 9, 3.4, 9], [-0.13, 0, 12, 4, 16], [0.07, 0, 14, 3.4, 26]], casemates: [[0.05, 0.22, 6]], boats: [[0.06, 0.3], [-0.11, 0.3]] }),
  lion: steelWW1({ L: 213, B: 27, F: 7.6, paint: '#7f868b', turrets: [[0.345, 0, 1], [0.28, 3, 1], [-0.045, 0, -1], [-0.3, 0, -1]], funnels: [[0.13, 17, 2.4, 3], [0.06, 18, 2.6, 4.6], [-0.005, 18, 2.6, 4.2]], mastsS: [[0.175, 38, 'tripod']], house: [[0.2, 0, 12, 5, 14], [0.2, 5, 8, 3.2, 8], [-0.13, 0, 12, 4.4, 18], [0.07, 0, 14, 3.4, 34]], casemates: [[0.1, 0.22, 4]], boats: [[0.03, 0.3], [-0.15, 0.32]] }),
  konig: steelWW1({ L: 175, B: 29.5, F: 6.4, paint: '#9aa0a1', turrets: [[0.35, 0, 1], [0.27, 3, 1], [-0.04, 0, -1], [-0.26, 3, -1], [-0.335, 0, -1]], funnels: [[0.1, 16, 2.6, 4], [-0.1, 16, 2.6, 4]], mastsS: [[0.165, 34, 'pole'], [-0.17, 30, 'pole']], house: [[0.19, 0, 11, 5, 12], [0.19, 5, 7, 3, 7], [-0.15, 0, 11, 4, 12], [0.03, 0, 13, 3, 12]], casemates: [[-0.12, 0.2, 7]], boats: [[-0.07, 0.3]] }),
  derfflinger: steelWW1({ L: 210, B: 29, F: 6.6, paint: '#9aa0a1', turrets: [[0.33, 0, 1], [0.262, 3, 1], [-0.22, 3, -1], [-0.31, 0, -1]], funnels: [[0.11, 16, 2.6, 4.4], [-0.04, 16, 2.6, 4.4]], mastsS: [[0.165, 34, 'pole'], [-0.12, 32, 'pole']], house: [[0.19, 0, 11, 5, 13], [0.19, 5, 7, 3, 7], [-0.13, 0, 11, 4, 16], [0.03, 0, 13, 3, 22]], casemates: [[-0.1, 0.18, 7]], boats: [[0.0, 0.3]] }),
  predread: steelWW1({ k: 0.0011, L: 131, B: 23.5, F: 6.4, paint: '#82888b', ram: true, turrets: [[0.3, 0, 1], [-0.3, 0, -1]], tw: 8.4, tl: 9, gl: 9, cal: 0.45, funnels: [[0.07, 16, 2.6, 2.6], [-0.03, 16, 2.6, 2.6]], mastsS: [[0.17, 34, 'pole'], [-0.17, 32, 'pole']], house: [[0.19, 0, 11, 4.6, 9], [0.02, 0, 15, 3.4, 34], [-0.18, 0, 10, 4, 8]], casemates: [[-0.18, 0.18, 6]], boats: [[0.02, 0.36], [-0.1, 0.36]] }),
  gangut: steelWW1({ L: 184, B: 26.6, F: 6, paint: '#7c8789', turrets: [[0.33, 0, 1], [0.05, 0, -1], [-0.12, 0, -1], [-0.33, 0, -1]], tn: 3, tw: 10.5, gl: 13, funnels: [[0.15, 17, 2.6, 4.2, 0.12], [-0.03, 14, 2.6, 4]], mastsS: [[0.22, 34, 'tripod'], [-0.21, 26, 'pole']], house: [[0.235, 0, 12, 6, 13], [0.235, 6, 9, 4, 9], [-0.21, 0, 9, 5, 8]], casemates: [[-0.26, 0.26, 8]], boats: [[0.1, 0.3]], legs: 7 }),
  cruiser: { make: steel, ...NAVY, k: 0.00105, L: 170, B: 19, F: 6.4, D: 6, paint: '#7b858b', quarter: 0.34, drop: 2.2, turrets: [[0.33, 0, 1], [0.27, 2.8, 1], [-0.24, 2.8, -1], [-0.31, 0, -1]], tn: 3, tw: 7.4, tl: 7, gl: 8, cal: 0.24, th: 2, funnels: [[0.08, 14, 2, 3.4, 0.14], [-0.09, 13, 2, 3, 0.14]], mastsS: [[0.13, 28, 'tripod'], [-0.12, 25, 'tripod']], house: [[0.185, 0, 11, 7, 14], [0.185, 7, 8.4, 4, 9], [0, 0, 11, 4.6, 16], [-0.16, 0, 9, 4, 13]], mounts: [[0.03, 0.36], [0.03, -0.36], [-0.05, 0.36], [-0.05, -0.36]], boats: [[0.03, 0.22]], woodDeck: false, year: 1942 },
  destroyer: { make: steel, ...NAVY, k: 0.0014, L: 98, B: 10, F: 3.4, D: 3, rise: 2.6, paint: '#7b858b', turrets: [[0.33, 0, 1], [0.265, 2.4, 1], [-0.27, 2.4, -1], [-0.35, 0, -1]], tn: 1, tw: 3.4, tl: 3.8, gl: 5.6, cal: 0.2, th: 2.1, funnels: [[0.09, 9.5, 1.4, 2.2, 0.08], [-0.02, 9, 1.3, 1.7, 0.08]], mastsS: [[0.14, 22, 'thin', 0.05]], house: [[0.19, 0, 7, 5.6, 9], [0.19, 5.6, 5.8, 2.2, 5], [0.03, 0, 5, 2.4, 20], [-0.22, 0, 5, 2.6, 8]], tubes: [[-0.09, 0], [-0.165, 0]], boats: [[0.05, 0.34]], woodDeck: false, crewN: 18, year: 1941 },
  transport: { make: steel, ...NAVY, k: 0.0012, L: 134, B: 17.3, F: 6.6, D: 7, paint: '#6f7a80', transom: 0.3, rake: [2, 5], funnels: [[-0.03, 14, 2, 2]], mastsS: [[-0.02, 20, 'thin']], house: [[0, 0, 13, 5.4, 17], [0.01, 5.4, 11, 3, 13], [0.03, 8.4, 9, 2.8, 6], [-0.44, 0, 7, 3, 7]], derricks: [0.26, -0.24], mounts: [[0.44, 0], [-0.45, 0, -1]], boats: [[0, 0.42]], woodDeck: false, crewCoats: [c('#5b5434'), c('#4d5136')], hat: c('#4a4e34'), crewN: 60, year: 1943 },
  littleShip: { make: littleShip, k: 0.0046 },
};

/**
 * Builds one ship. Returns { geometry, len, beam, top, gunY, k } in board units.
 * detail false: a lighter model for phones and distant fleets.
 */
export function buildShip(cls, opt = {}) {
  const o = { ...CLASSES[cls], flagN: -1, detail: true, ...opt }, b = new Yard(cls.length * 977 + (opt.flagN || 0) + 11);
  b.furled = opt.furled || null; if (opt.berths) b.berths = []; o.make(b, o);
  const k = opt.metres ? 1 : o.k, g = b.build(k); g.computeBoundingBox(); g.computeBoundingSphere();
  const L = o.L || (cls === 'cog' ? 24 : cls === 'corbita' ? 27 : cls === 'dugout' ? 11 : 13), B = o.B || (cls === 'cog' ? 7.4 : cls === 'corbita' ? 8 : 2.4);
  const oared = o.make === galley || o.make === dugout;
  const stacks = o.make === steel ? (o.funnels || []).map(([z, hh, rx, rz, rake = 0]) => ({ z: z * L - rake * hh, y: (o.F || 6) + hh, r: Math.max(rx, rz) })) : []; // funnel mouths, metres
  return { geometry: g, stacks, berths: b.berths || null, k, len: L * k, beam: B * k, span: (oared ? (o.make === dugout ? 4.5 : B + 2 * (o.oar || 8) * 0.8) : B * 1.25) * k, top: g.boundingBox.max.y, gunY: (oared ? 2 : o.make === steel ? (o.F || 6) + 3 : 3.4) * k, oared, steel: o.make === steel || o.make === littleShip, tris: g.index.count / 3 };
}
