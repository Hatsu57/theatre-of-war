// Town and city walls of the replay board, laid from the ground view's own pieces (fortifications.js) at the
// board's building scale: curtains with walks, battlements and towers; before Constantinople the double line with
// its moat and, in 1453, the breach and the stockade in it; from the 16th century low, thick curtains with angular
// bastions. Also says where a man of the garrison stands: on the walk, on a tower's terrace or behind the stockade.
import * as THREE from 'three';
import { R, WATER, BOARD_M, landWorks } from './board.js';
import { wallLines, nearestOnLine, sideOf } from './siege.js';
import { Works, stations, offsetLine } from '../ground/fortifications.js';
import { View } from '../ground/view.js';
import { M } from '../landmarks/mason.js';

const K = R / BOARD_M, NOTHING = { block() {}, sheet() {}, post() {}, gap() {} };
export const BASTIONED = 1520; // from here on the board's town walls are low and thick
const EARTH = '#6b6242', TURF = '#5f6a3a';

/** Low curtain of the age of guns: battered face, cordon, thick parapet with embrasures, rampart of earth behind. */
function lowCurtain(k, { L, H, T, tone }) {
  const z = T / 2, b = 1.3, S = tone, a = L / 2, q = 2.3;
  k.quad([-a, -5, z + b * 1.6], [a, -5, z + b * 1.6], [a, H, z], [-a, H, z], M.stone, S); k.course(L, H - 0.35, z, 0.34, 0.24, '#b3a78f');
  for (const s of k.lv < 2 ? [-1, 1] : [0]) { const w = s ? a - 0.55 : L, x = s * (a / 2 + 0.27); k.box(x, H, z - q / 2, w, 1.45, q, M.stone, S, M.earth, TURF); }
  if (k.lv < 2) k.box(0, H, z - q / 2, 1.2, 0.5, q, M.stone, S, M.earth, EARTH);
  k.quad([-a, H, z - q], [a, H, z - q], [a, H, -z], [-a, H, -z], M.earth, EARTH).quad([-a, H, -z], [a, H, -z], [a, -1, -z - (H + 1) * 1.1], [-a, -1, -z - (H + 1) * 1.1], M.earth, TURF);
}
/** Angular bastion: two faces meeting in a point, two flanks, parapet all round, open towards the town. s: size. */
function bastion(k, { H, T, tone, s = 1 }) {
  const g = 10.5 * s, f = 15.5 * s, zf = T / 2 + 9 * s, zs = T / 2 + 25 * s, zb = -T / 2, S = tone, q = 2.3;
  const ring = (o) => [[-f - o, zf], [0, zs + o * 1.5], [f + o, zf], [g + o, zb], [-g - o, zb]];
  k.loft(ring(2), -5, ring(0), H, M.stone, S, true, M.earth, EARTH); if (k.lv < 2) k.loft(ring(0.24), H - 0.35, ring(0.24), H - 0.02, M.ashlar, '#b3a78f', false);
  const P = ring(0), E = [[P[4], P[0]], [P[0], P[1]], [P[1], P[2]], [P[2], P[3]]];
  for (const [a, b] of E) { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), n = k.lv < 2 ? Math.max(1, Math.round(l / 7)) : 1; k.at((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, Math.atan2(-dz, dx), () => { for (let i = 0; i < n; i++) { const w = l / n; k.box(-l / 2 + (i + 0.5) * w, H, -q / 2, n > 1 ? w - 1.1 : w, 1.45, q, M.stone, S, M.earth, TURF); } if (n > 1) k.box(0, H, -q / 2, l, 0.5, q, M.stone, S, M.earth, EARTH); }); }
}

const plans = new WeakMap();
/** The walls of a replay, or null: { W, theo, stand(x, z, front), over(x, z) }. rings: the walls of towns drawn as a fortress symbol. */
export function wallPlan(replay, battle, heightFn, rings = []) {
  if (plans.has(heightFn)) return plans.get(heightFn);
  const lines = [...wallLines(replay), ...rings]; if (!lines.length) { plans.set(heightFn, null); return null; }
  const F = replay.features, shut = battle.type === 'siege', theo = landWorks(replay, battle), wet = (x, z) => heightFn(x / BOARD_M, -z / BOARD_M) < (WATER + 0.004) * R;
  const ends = [], ctx = { H: (x, z) => Math.max(heightFn(x / BOARD_M, -z / BOARD_M), WATER * R) / K, land: () => true, lim: 1e6, solids: NOTHING, seed: battle.year + lines.length, reach: 2.8 }, W = new Works(ctx), slopes = [];
  const town = F.find((f) => f.type === 'town' && !/^to\s/i.test(f.label || '')), roads = F.filter((f) => f.type === 'road'), cool = battle.lat > 44;
  for (const f of lines) {
    const low = battle.year >= BASTIONED && !/medieval/i.test(f.label || ''); // Vienna in 1529 still stood behind its old walls
    let P = f.points; const e = P.length - 1, closed = P.length > 3 && Math.hypot(P[0][0] - P[e][0], P[0][1] - P[e][1]) < 0.01; if (closed) P = P.slice(0, -1);
    const line = closed ? [...P, P[0]] : P, mean = [P.reduce((s, p) => s + p[0], 0) / P.length, P.reduce((s, p) => s + p[1], 0) / P.length];
    const isTheo = theo?.f === f, c = town && nearestOnLine(line, ...town.at).d > 0.03 ? town.at : mean, area = P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
    const side = closed ? (area > 0 ? -1 : 1) : isTheo || nearestOnLine(line, ...c).d < 0.02 ? -1 : -sideOf(line, ...c), pts = P.map(([x, y]) => [x * BOARD_M, -y * BOARD_M]);
    const len = line.slice(1).map((b, i) => Math.hypot(b[0] - line[i][0], b[1] - line[i][1])), all = len.reduce((a, b) => a + b, 0);
    const at = (u) => { let s = u * all, i = 0; while (i < len.length - 1 && s > len[i]) s -= len[i++]; const w = s / len[i], a = line[i], b = line[i + 1]; return { x: (a[0] + (b[0] - a[0]) * w) * BOARD_M, z: -(a[1] + (b[1] - a[1]) * w) * BOARD_M, n: [(-(b[1] - a[1]) / len[i]) * side, (-(b[0] - a[0]) / len[i]) * side], reach: 6, shut }; };
    // Gates where the roads cross, else one in the middle.
    const gates = []; let run = 0;
    for (let i = 0; i < len.length; i++) { const a = line[i], b = line[i + 1]; for (const r of roads) for (let j = 0; j < r.points.length - 1; j++) { const p = r.points[j], q = r.points[j + 1], d = (b[0] - a[0]) * (q[1] - p[1]) - (b[1] - a[1]) * (q[0] - p[0]); if (Math.abs(d) < 1e-9) continue; const t = ((p[0] - a[0]) * (q[1] - p[1]) - (p[1] - a[1]) * (q[0] - p[0])) / d, u = ((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / d; if (t > 0 && t < 1 && u >= 0 && u <= 1) gates.push(at((run + t * len[i]) / all)); } run += len[i]; }
    if (!gates.length && !isTheo) gates.push(at(closed ? 0.12 : 0.47));
    const end = (o) => { if (!closed) for (const u of [0, 1]) ends.push({ ...at(u), o }); };
    if (isTheo) {
      end({ style: 'theo', w: 11, h: 19, H: 12.16, key: 'i' }); { const q = offsetLine(pts, theo.outer, side), n = at(0).n; for (const p of [q[0], q[q.length - 1]]) W.corner(...p, ...n, { style: 'theo', w: 6.4, h: 12.4, H: 8.2, key: 'o' }); }
      const B = theo.breach, near = (r) => (B ? (x, z) => (theo.along(x / BOARD_M, -z / BOARD_M) < r ? 1 : 0) : null), G = [0.1, 0.27, 0.45, 0.63, 0.82].map(at).filter((g) => !B || theo.along(g.x / BOARD_M, -g.z / BOARD_M) > B.outer + 8), og = G.map((g) => ({ ...g, x: g.x + g.n[0] * theo.outer, z: g.z + g.n[1] * theo.outer, shut: !!B }));
      W.wall({ pts, side, style: 'theo', key: 'i', H: 12.16, T: 5, every: 44, tower: { w: 10, d: 6.2, h: 18.6, r: 5, kinds: ['sq', 'sq', 'sq', 'oct'] }, gates: G, stairs: 2, main: true, ruin: near(B?.inner) });
      W.wall({ pts: offsetLine(pts, theo.outer, side), side, style: 'theo', key: 'o', H: 8.2, T: 2.2, every: 44, shift: 0.5, tower: { w: 5.2, d: 3.4, h: 12, r: 2.8, win: 1, side: 1, kinds: ['sq', 'round'] }, arches: true, gates: og, ruin: near(B?.outer) });
      ctx.land = (x, z) => !wet(x, z); W.moat({ st: stations(pts, side, 8), off: theo.moat.off, W: theo.moat.W, depth: theo.moat.depth, gates: og, fill: near(B?.fill) }); ctx.land = () => true;
    } else if (f.garden) W.wall({ pts, side, closed, style: 'mud', key: 'g', H: 6.4, T: 1.8, every: 0, gates: gates.slice(0, 1).map((g) => ({ ...g, w: 3, h: 3.6 })), stairs: 0, men: false }); // the mud wall round a palm garden
    else if (!low) {
      const style = theo ? 'theo' : battle.lat < 40 ? 'south' : 'stone', sea = !!theo, H = sea ? 10.5 : 12.16, main = { pts, side, closed, style, H, T: sea ? 3.6 : 4.2, every: sea ? 50 : 42, tower: { w: 8.4, d: 5.6, h: H + 5.6, r: 4.4, win: 2, side: 1, kinds: cool ? ['sq', 'round', 'round'] : ['sq', 'sq', 'round'], roof: cool ? '#7c4a38' : null }, gates, stairs: 2, main: true };
      W.wall(main); end({ style, w: 9.4, h: H + 6.4, H }); if (/double/i.test(f.label || '')) W.wall({ ...main, pts: offsetLine(pts, 14, side, closed), key: 'o', H: 7.6, T: 2.4, shift: 0.5, tower: { w: 5.4, d: 3.4, h: 11, r: 2.9, win: 1, side: 1, kinds: ['sq', 'round'] }, gates: gates.map((g) => ({ ...g, x: g.x + g.n[0] * 14, z: g.z + g.n[1] * 14 })), stairs: 0, main: false });
    } else {
      const H = 8.5, T = 9, L0 = 7.2, tone = battle.lat < 40 ? '#c9b48c' : '#b3a893', n = pts.length, segs = closed ? n : n - 1, B = [], big = Math.max(...len) * BOARD_M > 60;
      const push = (x, z, nx, nz, s) => B.push([x, z, nx, nz, s]);
      for (let i = 0; i < segs; i++) {
        const a = pts[i], b = pts[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l, nx = tz * side, nz = -tx * side, ex = nz, ez = -nx, al = ex * tx + ez * tz, yaw = Math.atan2(nx, nz), m = Math.max(1, Math.round(l / L0)), pl = l / m;
        // at a salient the two faces run on until they meet; in a re-entrant corner the ramparts overlap a little
        const corner = (p, q, w) => { if (!p || !w) return 0; const u = [q[0] - p[0], q[1] - p[1]], v = [w[0] - q[0], w[1] - q[1]], c = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v)), th = Math.acos(Math.max(-1, Math.min(1, c))), out = (u[0] * v[1] - u[1] * v[0]) * side; return out > 0 ? Math.min(14, (T / 2 + 2) * Math.tan(th / 2)) : Math.min(3, T * 0.5 * Math.tan(th / 2)); };
        const e0 = corner(closed || i ? pts[(i - 1 + n) % n] : null, a, b), e1 = corner(a, b, closed || i + 2 < n ? pts[(i + 2) % n] : null);
        for (let k = 0; k < m; k++) {
          const xa = k ? 0 : e0, xb = k === m - 1 ? e1 : 0, u = (k + 0.5) * pl + (xb - xa) / 2, x = a[0] + tx * u, z = a[1] + tz * u, y0 = W.level(x - tx * pl / 2, z - tz * pl / 2, tx, tz), y1 = W.level(x + tx * pl / 2, z + tz * pl / 2, tx, tz), sl = (y1 - y0) / pl, y = (y0 + y1) / 2;
          W.kind('low', (q) => lowCurtain(q, { L: L0, H, T, tone })).push({ p: [x, y, z], s: [(pl + xa + xb + 0.04) / L0, 1, 1], r: yaw, gx: al * sl * ex, gz: al * sl * ez });
          W.walks.push({ x, z, nx, nz, top: y + H, sl, len: pl, tx, tz, main: true, key: '', c: 0 }); slopes.push({ x, z, nx, nz, tx, tz, len: pl, top: y + H, T, H });
        }
        if (big) { const c = Math.max(0, Math.round(l / 125) - 1); for (let k = 1; k <= c; k++) push(a[0] + (tx * l * k) / (c + 1), a[1] + (tz * l * k) / (c + 1), nx, nz, 0.85); }
      }
      if (big) for (let i = closed ? 0 : 1; i < (closed ? n : n - 1); i++) { const a = pts[(i - 1 + n) % n], b = pts[i], c2 = pts[(i + 1) % n], u = [b[0] - a[0], b[1] - a[1]], v = [c2[0] - b[0], c2[1] - b[1]], lu = Math.hypot(...u), lv = Math.hypot(...v), mx = (u[1] / lu + v[1] / lv) * side, mz = -(u[0] / lu + v[0] / lv) * side, ml = Math.hypot(mx, mz) || 1; push(b[0], b[1], mx / ml, mz / ml, 1); }
      for (const [x, z, nx, nz, s] of B) { const y = W.level(x, z, -nz, nx); W.kind(`bastion${s}`, (q) => bastion(q, { H, T, tone, s })).push({ p: [x, y, z], s: [1, 1, 1], r: Math.atan2(nx, nz), gx: 0, gz: 0 }); W.tops.push({ x: x + nx * (T / 2 + 8 * s), z: z + nz * (T / 2 + 8 * s), nx, nz, w: 20 * s, d: 12 * s, top: y + H, key: '' }); }
    }
  }
  // Open lines end in a tower; one serves where two lines meet.
  const done = []; for (const e of ends) if (!done.some((q) => Math.hypot(q.x - e.x, q.z - e.z) < 16)) { done.push(e); W.corner(e.x, e.z, ...e.n, e.o); }
  const main = W.walks.filter((q) => q.key !== 'o'), tops = W.tops.filter((q) => q.key !== 'o'), B = theo?.breach;
  const plan = {
    W, theo: !!theo, group: null,
    /** Where a man of the garrison stands who should hold the wall at (x, z), board world units: writes out = { x, y, z }, y absolute; false: on the ground. */
    stand(x, z, front, out) {
      const X = x / K, Z = z / K; out.x = x; out.z = z;
      if (front) for (const t of tops) { const dx = X - t.x, dz = Z - t.z, a = dx * t.nz - dz * t.nx, b = dx * t.nx + dz * t.nz; if (Math.abs(a) < t.w / 2 + 1.2 && Math.abs(b) < t.d / 2 + 8) { const q = Math.max(0, t.w / 2 - 3), k = Math.max(-q, Math.min(q, a)), o = t.key === '' && t.d > 10 ? 1 : -0.4; out.x = (t.x + t.nz * k + t.nx * o) * K; out.z = (t.z - t.nx * k + t.nz * o) * K; out.y = t.top * K; return true; } }
      let best = null, bd = front ? 10 : 24, ba = 0; for (const w of main) { const dx = X - w.x, dz = Z - w.z, a = dx * w.tx + dz * w.tz, b = Math.abs(dx * w.nx + dz * w.nz); if (Math.abs(a) <= w.len / 2 + 0.6 && b < bd) { bd = b; best = w; ba = a; } }
      if (!best) return false;
      if (best.breach) { if (front) { out.x = x + best.nx * 11 * K; out.z = z + best.nz * 11 * K; } return false; }
      if (best.top === null) return false;
      if (front) { out.y = (best.top + (best.sl || 0) * ba) * K; return true; }
      for (const s of slopes) { const dx = X - s.x, dz = Z - s.z, d = -(dx * s.nx + dz * s.nz); if (Math.abs(dx * s.tx + dz * s.tz) <= s.len / 2 + 0.6 && d > 0 && d < s.T / 2 + s.H * 1.1) { out.y = Math.min(s.top, s.top - (d - s.T / 2) / 1.1) * K; return true; } }
      return false;
    },
    /** Height of the fallen masonry and the stockade above the ground at (x, z), board world units. */
    over: B ? (x, z) => {
      const X = x / R, Y = -z / R, a = theo.along(X, Y); if (a > B.outer) return 0; const b = theo.out(X, Y); if (b < -6 || b > theo.outer + 9) return 0;
      const heap = (d, T, h) => (d > T ? h * Math.pow(Math.max(0, 1 - (d - T) / 6.5), 1.5) : d > -T ? h : Math.max(0, h * (1 + (d + T) / 1.5))), end = Math.min(1, (B.outer - a) / 3);
      return Math.max(a < B.inner ? heap(b, 2.5, 2.7) : 0, heap(b - theo.outer, 1.1, 1.8), Math.max(0, 2.1 - Math.abs(b - theo.outer + 2.6) * 1.1)) * end * K;
    } : null,
  };
  plans.set(heightFn, plan); return plan;
}

/** Builds the walls of a plan for the board. update(camera) each frame draws only what is in view, at the detail its distance calls for. */
export function buildWalls(plan, mat, { sun, mobile = false } = {}) {
  const group = new THREE.Group(), kept = [], view = new View(); group.scale.setScalar(K); group.name = 'walls';
  plan.W.c.mat = mat; plan.W.c.keep = (o) => { kept.push(o); return o; };
  const sets = plan.W.build(group, { mobile });
  return { group, sets, update(camera) { group.updateWorldMatrix(true, false); if (view.setWithin(camera, group.matrixWorld, sun, 900)) for (const s of sets) s.update(view); }, dispose() { for (const o of kept) o.dispose?.(); } };
}
