// Occlusion culling: what stands wholly behind a wall, a house or a hill is not drawn.
//
// Such things are solid from the ground up, so all that matters is how high they reach in each direction. Round the
// eye the horizon is kept in half-degree sectors, and in each sector at some forty distances: the steepest line of
// sight that is stopped by something solid nearer than that. A thing is hidden if, over the whole width of the
// sectors it lies in, its top is below that line. This is worked out on the processor in a fraction of a millisecond,
// so it is right in the very frame in which the observer moves or turns, and costs weak graphics chips nothing.
// Everything is rounded towards 'can be seen': the horizon still holds after a step of STEP metres.
const NA = 720, NR = 40, R0 = 3, R1 = 6000, STEP = 0.5, RISE = 0.25, TAU = Math.PI * 2, LOG = (NR - 1) / Math.log(R1 / R0);
const ringOver = (d) => (d <= R0 ? 0 : Math.ceil(Math.log(d / R0) * LOG)); // first distance not nearer than d
const ringUnder = (d) => (d < R0 ? -1 : Math.min(NR - 1, Math.floor(Math.log(d / R0) * LOG + 1e-6))); // last one not farther
const RING = Float64Array.from({ length: NR }, (_, i) => R0 * Math.exp(i / LOG)), GRID = 128, NONE = -1e9;
const COS = Float64Array.from({ length: NA }, (_, i) => Math.cos(((i + 0.5) / NA) * TAU)), SIN = Float64Array.from({ length: NA }, (_, i) => Math.sin(((i + 0.5) / NA) * TAU));

export class Occluders {
  /** height(x, z): the ground; half: how far it reaches. */
  constructor(height, half) {
    this.cells = new Map(); this.H = new Float32Array(NA * NR); this.T = new Float32Array(NA * NR); this.x = 1e9; this.y = 0; this.z = 0; this.n = 0; this.on = true; this.dirty = true;
    this.half = Math.min(half * 0.98, 3600); this.height = height; this.land = null;
  }
  /** Lowest ground in each square of 24 metres. */
  _ground() {
    const n = this.m = Math.floor((this.half * 2) / 24), h = new Float32Array((n + 1) ** 2), L = this.land = new Float32Array(n * n), a = -n * 12; this.a = a;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) h[j * (n + 1) + i] = this.height(a + i * 24, a + j * 24);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = j * (n + 1) + i; L[j * n + i] = Math.min(h[o], h[o + 1], h[o + n + 1], h[o + n + 2]); }
  }
  /** An upright solid sheet from a to b, up to the heights ya and yb: the core of a wall or a house. reach: up to what distance it counts. */
  add(ax, az, bx, bz, ya, yb, reach = 700) {
    const l = Math.hypot(bx - ax, bz - az); if (!(l > STEP * 2 + 0.5)) return;
    const k = STEP / l, dx = (bx - ax) * k, dz = (bz - az) * k, dy = (yb - ya) * k, o = [ax + dx, az + dz, bx - dx, bz - dz, ya + dy - RISE, yb - dy - RISE, reach];
    const key = `${Math.floor((ax + bx) / 2 / GRID)},${Math.floor((az + bz) / 2 / GRID)}`; let c = this.cells.get(key); if (!c) this.cells.set(key, (c = { x: (Math.floor((ax + bx) / 2 / GRID) + 0.5) * GRID, z: (Math.floor((az + bz) / 2 / GRID) + 0.5) * GRID, reach: 0, list: [] }));
    c.list.push(o); c.reach = Math.max(c.reach, reach); this.n++; this.dirty = true;
  }
  /** Works the horizon out again if the eye has moved. */
  look(x, y, z) {
    if (!this.on || (!this.dirty && Math.hypot(x - this.x, z - this.z) < STEP * 0.98 && Math.abs(y - this.y) < RISE * 0.98)) return;
    this.dirty = false; this.x = x; this.y = y; this.z = z; if (!this.land) this._ground();
    const H = this.H, T = this.T; H.fill(NONE);
    // the ground
    const { land, m, a } = this;
    for (let i = 0; i < NA; i++) for (let r = 0; r < NR; r++) {
      const d = RING[r] * 0.985; let s = NONE;
      if (d > 30) { const u = Math.floor((x + COS[i] * d - a) / 24), v = Math.floor((z + SIN[i] * d - a) / 24); if (u >= 0 && v >= 0 && u < m && v < m) { const e = land[v * m + u] - 1.2 - d * 0.004 - y; s = e / (e > 0 ? d + 17 : d - 17); } }
      T[i * NR + r] = s;
    }
    for (let i = 0; i < NA; i++) { const p = ((i + NA - 1) % NA) * NR, q = i * NR, n = ((i + 1) % NA) * NR; for (let r = 0; r < NR; r++) H[q + r] = Math.min(T[p + r], T[q + r], T[n + r]); }
    // walls and houses
    for (const c of this.cells.values()) { if (Math.hypot(c.x - x, c.z - z) > c.reach + GRID) continue; for (const o of c.list) this._sheet(o, x, y, z); }
    for (let i = 0; i < NA; i++) { let s = NONE; const q = i * NR; for (let r = 0; r < NR; r++) { if (H[q + r] > s) s = H[q + r]; else H[q + r] = s; } }
  }
  _sheet(o, x, y, z) {
    const ax = o[0] - x, az = o[1] - z, bx = o[2] - x, bz = o[3] - z, da = Math.hypot(ax, az), db = Math.hypot(bx, bz); if (Math.min(da, db) > o[6]) return;
    const ex = bx - ax, ez = bz - az, cr = ax * ez - az * ex; if (Math.abs(cr) < Math.hypot(ex, ez) * 1.5) return; // seen end on, or right at the eye
    let a = Math.atan2(az, ax), b = Math.atan2(bz, bx), w = b - a; if (w > Math.PI) w -= TAU; else if (w < -Math.PI) w += TAU; if (w < 0) a = b, w = -w; if (a < 0) a += TAU;
    const k = NA / TAU, i0 = Math.ceil(a * k), i1 = Math.floor((a + w) * k) - 1; // only sectors covered from side to side
    if (i1 < i0) return;
    const at = (i) => { const c = Math.cos(i / k), s = Math.sin(i / k), t = (ax * s - az * c) / (ez * c - ex * s); return Math.max(0, Math.min(1, t)); };
    let t = at(i0), d = Math.hypot(ax + ex * t, az + ez * t), e = o[4] + (o[5] - o[4]) * t - y, s = e / (e > 0 ? d + STEP : Math.max(0.5, d - STEP));
    for (let i = i0; i <= i1; i++) {
      const t2 = at(i + 1), d2 = Math.hypot(ax + ex * t2, az + ez * t2), e2 = o[4] + (o[5] - o[4]) * t2 - y, s2 = e2 / (e2 > 0 ? d2 + STEP : Math.max(0.5, d2 - STEP));
      const r = ringOver(Math.max(d, d2) + STEP); if (r < NR) { const q = (i % NA) * NR + r, v = Math.min(s, s2); if (v > this.H[q]) this.H[q] = v; }
      d = d2; s = s2;
    }
  }
  /** Is this whole ball behind something solid? */
  hides(x, y, z, r) {
    if (!this.on) return false;
    const dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz), R = r + STEP, ring = ringUnder(d - R); if (ring < 0 || d <= R) return false;
    const top = y + r + RISE - this.y, s = top / (top > 0 ? d - R : d + R), k = NA / TAU, a = Math.atan2(dz, dx), w = Math.asin(R / d), H = this.H;
    for (let i = Math.floor((a - w) * k), n = Math.floor((a + w) * k); i <= n; i++) if (H[((i + NA) % NA) * NR + ring] < s) return false;
    return true;
  }
}
