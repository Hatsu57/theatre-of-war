// What stands in the way on the replay board: a map of the houses of the towns and the walls of the churches,
// castles and other landmarks. Men keep off it: they go round a building, never through it.
import { R, bx, bz } from './board.js';

const N = 640, CELL = (2 * R) / N, NEAR = 0.004; // how close a man's middle comes to a wall

/** plan: the towns (boardTown.js); marks: [{ f, geo }] the landmarks, turned by yaw and enlarged by scale; wet(x, z): water, where nobody is sent. */
export function solidGround(plan, marks = [], { yaw = 0, scale = 1, wet } = {}) {
  if (!plan.houses.length && !marks.length) return null;
  const hit = new Uint8Array(N * N), at = (v) => Math.floor((v + R) / CELL);
  const box = (x, z, r, w, d) => {
    const c = Math.cos(r), s = Math.sin(r), e = Math.hypot(w, d) / 2;
    for (let j = Math.max(0, at(z - e)); j <= Math.min(N - 1, at(z + e)); j++) for (let i = Math.max(0, at(x - e)); i <= Math.min(N - 1, at(x + e)); i++) {
      const dx = (i + 0.5) * CELL - R - x, dz = (j + 0.5) * CELL - R - z;
      if (Math.abs(dx * c - dz * s) < w / 2 && Math.abs(dx * s + dz * c) < d / 2) hit[j * N + i] = 1;
    }
  };
  for (const h of plan.houses) box(h.x, h.z, h.r, h.w + NEAR * 2, h.d + NEAR * 2);
  const c = Math.cos(yaw), s = Math.sin(yaw);
  for (const { f, geo } of marks) {
    const P = geo.attributes.position, I = geo.index, n = (I ? I.count : P.count) / 3, X = bx(f.at[0]), Z = bz(f.at[1]), own = new Set();
    const V = (k) => { const q = I ? I.getX(k) : k, x = P.getX(q) * scale, z = P.getZ(q) * scale; return [X + x * c + z * s, P.getY(q) * scale, Z - x * s + z * c]; };
    for (let t = 0; t < n; t++) {
      const a = V(t * 3), b = V(t * 3 + 1), d = V(t * 3 + 2);
      if (Math.min(a[1], b[1], d[1]) > 0.024 || Math.max(a[1], b[1], d[1]) < 0.004) continue; // above their heads, or underfoot
      const m = Math.min(60, Math.ceil(Math.max(Math.hypot(a[0] - b[0], a[2] - b[2], a[1] - b[1]), Math.hypot(a[0] - d[0], a[2] - d[2], a[1] - d[1]), Math.hypot(b[0] - d[0], b[2] - d[2], b[1] - d[1])) / (CELL * 0.8)) + 1);
      for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) {
        const u = i / m, v = j / m, w = 1 - u - v, y = a[1] * w + b[1] * u + d[1] * v;
        if (y < 0.004 || y > 0.024) continue;
        const p = at(a[0] * w + b[0] * u + d[0] * v), q = at(a[2] * w + b[2] * u + d[2] * v);
        for (let e = -1; e <= 1; e++) for (let g = -1; g <= 1; g++) if (p + e >= 0 && q + g >= 0 && p + e < N && q + g < N) { hit[(q + g) * N + p + e] = 1; own.add((q + g) * N + p + e); }
      }
    }
    if (f.type === 'fort' || !own.size) continue; // a castle's court is open ground; a church is solid throughout
    let i0 = N, i1 = 0, j0 = N, j1 = 0;
    for (const k of own) { const i = k % N, j = (k - i) / N; i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j); }
    i0 = Math.max(0, i0 - 1); j0 = Math.max(0, j0 - 1); i1 = Math.min(N - 1, i1 + 1); j1 = Math.min(N - 1, j1 + 1);
    const out = new Set(), todo = [j0 * N + i0];
    while (todo.length) {
      const k = todo.pop(), i = k % N, j = (k - i) / N;
      if (i < i0 || i > i1 || j < j0 || j > j1 || out.has(k) || own.has(k)) continue;
      out.add(k); if (i > 0) todo.push(k - 1); if (i < N - 1) todo.push(k + 1); if (j > 0) todo.push(k - N); if (j < N - 1) todo.push(k + N);
    }
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (!out.has(j * N + i)) hit[j * N + i] = 1;
  }
  // The nearest open ground to every place that is taken (two sweeps over the map).
  const ox = new Int16Array(N * N), oz = new Int16Array(N * N);
  for (let k = 0; k < hit.length; k++) if (hit[k]) ox[k] = oz[k] = 9999;
  if (wet) for (let j = 0; j < N; j += 4) for (let i = 0; i < N; i += 4) if (wet((i + 2) * CELL - R, (j + 2) * CELL - R)) for (let b = j; b < j + 4; b++) for (let a = i; a < i + 4; a++) ox[b * N + a] = oz[b * N + a] = 9999;
  const look = (k, i, j, a, b) => { const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= N || q >= N) return; const m = q * N + p, x = ox[m] + a, z = oz[m] + b; if (x * x + z * z < ox[k] * ox[k] + oz[k] * oz[k]) { ox[k] = x; oz[k] = z; } };
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) { const k = j * N + i; if (ox[k] || oz[k]) { look(k, i, j, -1, 0); look(k, i, j, 0, -1); look(k, i, j, -1, -1); look(k, i, j, 1, -1); } }
    for (let i = N - 1; i >= 0; i--) { const k = j * N + i; if (ox[k] || oz[k]) look(k, i, j, 1, 0); }
  }
  for (let j = N - 1; j >= 0; j--) {
    for (let i = N - 1; i >= 0; i--) { const k = j * N + i; if (ox[k] || oz[k]) { look(k, i, j, 1, 0); look(k, i, j, 0, 1); look(k, i, j, 1, 1); look(k, i, j, -1, 1); } }
    for (let i = 0; i < N; i++) { const k = j * N + i; if (ox[k] || oz[k]) look(k, i, j, -1, 0); }
  }
  const free = { x: 0, z: 0 };
  return {
    marks,
    /** Is (x, z) inside a building? If so, the nearest open ground is returned, else null. */
    out(x, z) {
      const i = at(x), j = at(z); if (i < 0 || j < 0 || i >= N || j >= N) return null;
      const k = j * N + i; if (!hit[k] || ox[k] > 9000) return null;
      free.x = (i + ox[k] + 0.5) * CELL - R; free.z = (j + oz[k] + 0.5) * CELL - R; return free;
    },
    /** Are there buildings within r of (x, z)? */
    near(x, z, r) { for (let a = 0; a < 12; a++) for (const q of [0.5, 1]) if (this.out(x + Math.cos(a * 0.5236) * r * q, z + Math.sin(a * 0.5236) * r * q)) return true; return false; },
  };
}
