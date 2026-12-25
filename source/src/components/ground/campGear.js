// What stands in a camp besides the tents: the cloth enclosure round a commander's quarters and its gate, horse-tail
// standards and banners, cooking fires, stores, guns in their beds and the shields before them. In metres, on the ground.
import * as THREE from 'three';
import { Geo, P } from './tents.js';

const TAU = Math.PI * 2;
/** Length L of enclosure (zokak): sewn cloth hung between posts, x along, dagged along the top. */
export function screenGeometry(level, L = 3) {
  const G = new Geo(), h = 2.75, C = [18, 6, 2][level], R = [6, 2, 1][level];
  for (const face of [1, -1]) {
    G.inside = 0; const b = G.p.length / 3;
    for (let r = 0; r <= R; r++) for (let c = 0; c <= C; c++) { const u = c / C, v = r / R, x = (u - 0.5) * L, hang = Math.sin(Math.PI * u), y = -0.3 + (h + 0.3 - 0.09 * hang) * v, z = level > 1 ? 0 : 0.05 * Math.sin(u * TAU * 1.5 + v) * (1 - v * 0.6) + 0.02 * Math.sin(u * 31), sl = level > 1 ? 0 : 0.2 * Math.cos(u * TAU * 1.5 + v) + 0.12 * Math.cos(u * 31); G.v(x, y, z, -sl * face, 0, face, x + (face > 0 ? 50.22 : 50.22), Math.max(0, y) * 0.86, P.wall, hang * v * (1 - v) * 1.6, 0, 1, null, 0.75 + 0.25 * Math.min(1, v * 4)); }
    G.quads(b, C, R, face < 0);
    if (level < 2) { const n = level ? 6 : 24, b2 = G.p.length / 3; for (let r = 0; r <= 1; r++) for (let c = 0; c <= n; c++) { const u = c / n, f = Math.abs((u * 8) % 1 - 0.5) * 2; G.v((u - 0.5) * L, h - 0.09 * Math.sin(Math.PI * u) + 0.02 - r * 0.32 * (0.6 + 0.4 * (1 - f * f)), 0.05 * face, 0, 0, face, u * L, r, P.valance, r * 0.5, 0, 1); } G.quads(b2, n, 1, face > 0); }
  }
  if (level < 2) { G.bar([-L / 2, -0.5, 0], [-L / 2, h + 0.18, 0], 0.045, P.prop, '#8c2a1e', { seg: level ? 5 : 9 }); G.turn(-L / 2, h + 0.16, 0, [[0.05, 0], [0.085, 0.07], [0.04, 0.16], [0.004, 0.28]], P.brass, '#d9a63c', level ? 5 : 9); for (const s of [1, -1]) { G.bar([-L / 2, h - 0.1, 0], [-L / 2, 0.05, s * 1.7], 0.007, P.rope, '#8a7a58', { seg: 3 }); G.bar([-L / 2, -0.2, s * 1.75], [-L / 2, 0.16, s * 1.65], 0.025, P.prop, '#5d452c', { seg: 5, cap: true }); } }
  return G.build();
}
/** Gate canopy on four posts, w wide and d deep; the way through runs along z. */
export function gateGeometry(level, w = 6, d = 4) {
  const G = new Geo(), h = 3.5, C = [18, 6, 2][level];
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) { G.bar([x, -1.2, z], [x, h, z], 0.085, P.prop, '#8c2a1e', { seg: level ? 6 : 12 }); G.turn(x, h, z, [[0.1, 0], [0.16, 0.12], [0.07, 0.28], [0.15, 0.42], [0.05, 0.6], [0.004, 0.85]], P.brass, '#d9a63c', level ? 6 : 12); if (level < 2) for (const s of [-1, 1]) { const px = x + Math.sign(x) * 1.6, pz = z + s * 0.9; G.bar([x, h - 0.1, z], [px, 0, pz], 0.009, P.rope, '#8a7a58', { seg: 3 }); G.bar([px, -0.3, pz], [px, 0.16, pz], 0.03, P.prop, '#5d452c', { seg: 5, cap: true }); } }
  for (const face of [1, -1]) { const b = G.p.length / 3, R = [10, 4, 2][level]; for (let r = 0; r <= R; r++) for (let c = 0; c <= C; c++) { const u = (c / C) * 2 - 1, v = (r / R) * 2 - 1, y = h - 0.05 + 0.75 * (1 - Math.abs(u)) - 0.16 * Math.cos(v * Math.PI / 2) * (0.4 + Math.abs(u)); G.v(u * (w / 2 + 0.25), y, v * (d / 2 + 0.25), Math.sign(u) * 0.24 * face, face, 0, v * d / 2 + 30, 3 + Math.abs(u) * w / 2, P.roof, 0.3 * Math.cos(v * 1.57), 0, 1, null, face > 0 ? 1 : 0.7); } G.quads(b, C, R, face > 0); }
  if (level < 2) for (const s of [1, -1]) for (const face of [1, -1]) { const n = level ? 10 : 36, b = G.p.length / 3; for (let r = 0; r <= 1; r++) for (let c = 0; c <= n; c++) { const u = (c / n) * 2 - 1, f = Math.abs((((c / n) * w * 2.8) % 1) - 0.5) * 2; G.v(u * (w / 2 + 0.25), h - 0.02 + 0.75 * (1 - Math.abs(u)) - r * 0.42 * (0.6 + 0.4 * (1 - f * f)), s * (d / 2 + 0.25) + face * 0.004, 0, 0, face, u * w / 2, r, P.valance, r, 0, 1); } G.quads(b, n, 1, face > 0); }
  return G.build();
}
/** Horse-tail standard (tuğ): red pole, gilt ball, plaited collar and long tails of horsehair. */
export function tugGeometry(level) {
  const G = new Geo(), H = 5.2, n = [26, 12, 5][level]; G.bar([0, -0.5, 0], [0, H, 0], 0.036, P.prop, '#7d241a', { seg: level ? 5 : 9 }); G.turn(0, H, 0, [[0.04, 0], [0.13, 0.08], [0.155, 0.18], [0.12, 0.29], [0.03, 0.36], [0.055, 0.42], [0.004, 0.62]], P.brass, '#d9a63c', level ? 6 : 14); G.turn(0, H - 0.42, 0, [[0.05, 0], [0.085, 0.05], [0.09, 0.3], [0.06, 0.42]], P.prop, '#26352f', level ? 6 : 10);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, sx = Math.sin(a), cz = Math.cos(a), len = 1.25 + 0.35 * Math.abs(Math.sin(i * 7.3)), w = level ? 0.09 : 0.05, b = G.p.length / 3, R = level ? 2 : 6; for (let r = 0; r <= R; r++) { const t = r / R, rad = 0.075 + 0.13 * Math.sin(Math.PI * Math.min(1, t * 0.72 + 0.12)) * (1 - t * 0.25), y = H - 0.38 - len * t, ww = w * (1 - t * 0.75); for (const s of [-1, 1]) G.v(sx * rad + cz * ww * s, y, cz * rad - sx * ww * s, sx, 0.1, cz, s * 0.05, t * 4, P.rope, t * 0.9, sx, cz, i % 3 ? '#241c16' : '#4a2f20', 1 - 0.3 * (i % 2)); } G.quads(b, 1, R, false); G.quads(b, 1, R, true); }
  return G.build();
}
/** Banner on a pole, flying along +x. The instance colour is its cloth. */
export function bannerGeometry(level) {
  const G = new Geo(), H = 6, C = [16, 6, 2][level]; G.bar([0, -0.5, 0], [0, H, 0], 0.032, P.prop, '#6b4a2e', { seg: level ? 5 : 8 }); G.turn(0, H, 0, [[0.035, 0], [0.09, 0.1], [0.02, 0.2], [0.05, 0.28], [0.003, 0.55]], P.brass, '#d9a63c', level ? 5 : 10);
  for (const face of [1, -1]) { const b = G.p.length / 3; for (let r = 0; r <= 4; r++) for (let c = 0; c <= C; c++) { const u = c / C, v = r / 4, e = 1.9 * (u > 0.55 ? 1 : 1), y = H - 0.15 - v * 1.35 * (1 - 0.25 * u) - 0.35 * u * u, z = 0.16 * Math.sin(u * 7 + v) * u; const cut = u > 0.7 ? (u - 0.7) * 1.2 * (1 - Math.abs(v * 2 - 1)) : 0; G.v((u - cut) * e, y, z, -Math.cos(u * 7 + v) * 0.5 * face, 0, face, u * e, 1.75 - v * 0.2, P.roof, u, 0, 1); } G.quads(b, C, 4, face < 0); }
  return G.build();
}
/** Cooking fire: ring of stones, charred logs, kettle on its tripod, a bench and stacked bowls. */
export function fireGeometry(level) {
  const G = new Geo(); if (level > 1) { G.turn(0, 0, 0, [[0.55, -0.1], [0.5, 0.12], [0, 0.1]], P.prop, '#2a231d', 6); return G.build(); }
  for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU; G.box(Math.sin(a) * 0.58, -0.06, Math.cos(a) * 0.58, 0.24, 0.2, 0.2, a, P.prop, i % 3 ? '#7d766a' : '#635c51', { bevel: 0.06 }); } G.turn(0, 0, 0, [[0.5, 0.02], [0.2, 0.07], [0, 0.08]], P.prop, '#1c1713', 12);
  for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.3; G.bar([Math.sin(a) * 0.45, 0.06, Math.cos(a) * 0.45], [-Math.sin(a) * 0.06, 0.2, -Math.cos(a) * 0.06], 0.05, P.prop, '#2b211a', { seg: 6, cap: true }); }
  for (let i = 0; i < 3; i++) { const a = i * 2.094; G.bar([Math.sin(a) * 0.95, -0.1, Math.cos(a) * 0.95], [0, 1.7, 0], 0.022, P.prop, '#5d452c', { seg: 5 }); } G.bar([0, 1.68, 0], [0, 0.86, 0], 0.006, P.prop, '#2b2826', { seg: 3 });
  G.turn(0, 0.4, 0, [[0.02, 0], [0.2, 0.03], [0.29, 0.15], [0.29, 0.34], [0.26, 0.42], [0.28, 0.44], [0.24, 0.42], [0, 0.37]], P.brass, '#8a5a35', level ? 8 : 16);
  G.bar([-0.7, 0.18, 1.5], [0.8, 0.18, 1.35], 0.16, P.prop, '#6b5035', { seg: 8, cap: true }); G.bar([1.5, 0.16, 0.5], [1.35, 0.16, -0.8], 0.14, P.prop, '#5d452c', { seg: 8, cap: true }); return G.build();
}
/** Stores: sacks, barrels, baskets and a chest. */
export function storesGeometry(level) {
  const G = new Geo(), seg = level ? 6 : 12, sack = (x, y, z, r, c) => G.turn(x, y, z, [[r * 0.7, 0], [r, r * 0.4], [r * 0.95, r * 1.1], [r * 0.4, r * 1.7], [r * 0.22, r * 1.8], [r * 0.34, r * 2.05], [0, r * 2]], P.prop, c, seg);
  for (const [x, z] of [[0, 0], [0.62, 0.1], [0.2, 0.62]]) G.turn(x, -0.02, z, [[0.24, 0], [0.31, 0.3], [0.31, 0.5], [0.24, 0.8], [0.22, 0.78], [0, 0.78]], P.prop, '#6e5031', seg);
  sack(-0.7, -0.02, 0.1, 0.3, '#a8946c'); sack(-0.62, -0.02, 0.75, 0.32, '#9c8861'); sack(-1.25, -0.02, 0.45, 0.28, '#b09c74'); sack(-0.85, 0.42, 0.42, 0.27, '#a8946c'); G.box(1.35, -0.02, 0.3, 0.9, 0.5, 0.5, 0.4, P.prop, '#5a3a22', { bevel: 0.04 }); G.turn(1.3, -0.02, 1.05, [[0.2, 0], [0.32, 0.3], [0.34, 0.36], [0.28, 0.34], [0, 0.3]], P.prop, '#9a7f4e', seg); return G.build();
}
/** Gun of the siege, muzzle towards +z. big: a great bombard, near 8 m long, bedded in baulks and earth with its stone balls. */
export function gunGeometry(level, big) {
  const G = new Geo(), seg = [28, 14, 7][level], k = big ? 1 : 0.46, tube = (prof, y, tilt, tone, part = P.brass) => { const b = G.p.length / 3; prof.forEach(([r, z], j) => { const a0 = prof[Math.max(0, j - 1)], a1 = prof[Math.min(prof.length - 1, j + 1)], dr = a1[0] - a0[0], dz = a1[1] - a0[1], l = Math.hypot(dr, dz) || 1; for (let i = 0; i <= seg; i++) { const q = (i / seg) * TAU, nx = Math.sin(q) * dz / l, ny = Math.cos(q) * dz / l; G.v(Math.sin(q) * r, y + Math.cos(q) * r + z * tilt, z, nx, ny, -dr / l, q * r, z, part, 0, 0, 0, tone, 1); } }); G.quads(b, seg, prof.length - 1, true); };
  const prof = [[0, -3.9], [0.5, -3.9], [0.52, -3.75], [0.4, -3.65], [0.4, -1.5], [0.5, -1.42], [0.55, -1.3], [0.62, -1.2], [0.62, -0.95], [0.56, -0.9]]; for (let z = -0.85; z < 3.5; z += 0.87) prof.push([0.56, z], [0.56, z + 0.68], [0.63, z + 0.72], [0.63, z + 0.84]); prof.push([0.57, 3.6], [0.7, 3.66], [0.7, 3.95], [0.38, 3.98], [0.37, 1.6], [0, 1.55]);
  tube(prof.map(([r, z]) => [r * k * 1.05, z * k]), 0.95 * k + 0.12, 0.05, big ? '#7a5c34' : '#4a4744'); const B = (x, y, z, w, h, d, c = '#5d452c') => G.box(x, y, z, w, h, d, 0, P.prop, c, { bevel: 0.03 });
  for (const s of [-1, 1]) { B(s * 0.72 * k, -0.15, 0, 0.36 * k, 0.75 * k + 0.15, 7.4 * k); if (level < 2) for (let i = 0; i < 5; i++) B(s * 1.12 * k, -0.2, (-2.8 + i * 1.4) * k, 0.24 * k, 1.05 * k, 0.24 * k, '#6b5035'); } for (let i = 0; i < 5; i++) B(0, -0.12, (-3 + i * 1.5) * k, 1.7 * k, 0.3 * k, 0.4 * k, '#4f3a25');
  if (level < 2) { for (let i = 0; i < 3; i++) B(0, i * 0.34 * k, -4.35 * k, 2.6 * k, 0.33 * k, 0.5 * k, '#6b5035'); const r = 0.36 * k, ball = (x, y, z) => { const nq = level ? 5 : 9, p = Array.from({ length: nq }, (_, i) => { const a = (i / (nq - 1)) * Math.PI; return [Math.sin(a) * r, -Math.cos(a) * r]; }); G.turn(x, y, z, p, P.prop, '#a39b8c', level ? 7 : 12); }; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) ball(2.4 * k + 0.4 + j * r * 2.05, r - 0.04, -1 * k + i * r * 2.05); for (let i = 0; i < 2; i++) ball(2.4 * k + 0.4 + r, r * 2.6, -1 * k + r + i * r * 2.05);
    for (const [x, z] of [[-2.6, -2.2], [-3.2, -1.7], [-2.7, -1.2]]) G.turn(x * Math.max(k, 0.7), -0.03, z * k, [[0.26, 0], [0.34, 0.35], [0.34, 0.5], [0.26, 0.86], [0, 0.84]], P.prop, '#6e5031', level ? 7 : 12); G.bar([-1.5 * k, 0.02, 1.4 * k], [-1.8 * k, 0.05, -2.2 * k], 0.035, P.prop, '#7a5a38', { seg: 6 }); }
  return G.build();
}
/** Heavy timber mantlet hung on a frame before a gun, its shutter raised; +z faces the enemy. */
export function mantletGeometry(level) {
  const G = new Geo(), n = level > 1 ? 1 : 9, w = 4.6; for (const s of [-1, 1]) { G.box(s * (w / 2 + 0.12), -0.6, 0, 0.26, 3.5, 0.26, 0, P.prop, '#5d452c', { bevel: 0.03 }); G.bar([s * (w / 2 + 0.12), 2.5, -0.05], [s * (w / 2 + 0.12), -0.2, -2.2], 0.09, P.prop, '#5d452c', { seg: 6 }); } G.bar([-w / 2 - 0.4, 2.85, 0], [w / 2 + 0.4, 2.85, 0], 0.11, P.prop, '#6b5035', { seg: 8, cap: true });
  for (let i = 0; i < n; i++) { const a = w / n, x = -w / 2 + (i + 0.5) * a, c = ['#6b5035', '#5d452c', '#755a3a'][i % 3], lo = Math.abs(x) < 0.75 ? 1.75 : -0.4; G.box(x, lo, 0.02, a - 0.02, 2.85 - lo, 0.1, 0, P.prop, c, { bevel: 0.02 }); } if (level < 2) for (const y of [2.0, 2.6]) G.box(0, y, 0.1, w, 0.14, 0.05, 0, P.prop, '#2f2b28', { bevel: 0.01 }); return G.build();
}
/** Siege tower on four wheels: framed in heavy timber, boarded and hung with raw hides in front, ladders inside, a bridge drawn up at the top. +z faces the wall. */
export function siegeTowerGeometry(level) {
  const G = new Geo(), W = 5.4, H = 15.5, B = (x, y, z, w, h, d, c = '#5d4c38') => G.box(x, y, z, w, h, d, 0, P.prop, c, { bevel: 0.03 }), at = (y) => (W / 2) * (1 - 0.13 * (y / H)), br = (a, b, r = 0.13, c = '#66543e') => G.bar(a, b, r, P.prop, c, { seg: level ? 4 : 7 });
  const fl = [1.5, 5, 8.5, 12, H]; for (const s of [-1, 1]) for (const t of [-1, 1]) br([s * at(0), 0.6, t * at(0)], [s * at(H), H + 1.5, t * at(H)], 0.2);
  for (const y of fl) { const a = at(y); if (level < 2) for (let i = 0; i < 7; i++) B(0, y - 0.05, -a + ((i + 0.5) * 2 * a) / 7, 2 * a, 0.08, (2 * a) / 7 - 0.03, i % 2 ? '#6d5a43' : '#5f4e3a'); else B(0, y - 0.05, 0, 2 * a, 0.1, 2 * a); for (const s of [-1, 1]) { br([s * a, y - 0.15, -a - 0.2], [s * a, y - 0.15, a + 0.2]); br([-a - 0.2, y - 0.15, s * a], [a + 0.2, y - 0.15, s * a]); } }
  for (let f = 0; f < 4; f++) { const y0 = fl[f], y1 = fl[f + 1], a = at(y0), b = at(y1); if (level < 2) { for (const s of [-1, 1]) { br([s * a, y0, -a], [s * b, y1 - 0.2, b], 0.1); br([s * a, y0, a], [s * b, y1 - 0.2, -b], 0.1); } for (const s of [-0.28, 0.28]) br([s - 0.9, y0, -a * 0.2], [s - 0.9, y1 + 0.7, -a * 0.75], 0.045); for (let i = 1; i < 11; i++) { const t = i / 11; br([-1.2, y0 + (y1 + 0.5 - y0) * t, -a * (0.2 + 0.55 * t)], [-0.6, y0 + (y1 + 0.5 - y0) * t, -a * (0.2 + 0.55 * t)], 0.03); } } }
  // boards and hides on the front and half way round the sides
  const hide = ['#6a543c', '#7a6448', '#55452f', '#84704f', '#4a3a29']; const face = (n, w0, w1, q) => { for (let r = 0; r < n; r++) for (let c = 0; c < 4; c++) { const y0 = 0.9 + ((H + 0.4 - 0.9) * r) / n, y1 = 0.9 + ((H + 0.4 - 0.9) * (r + 1)) / n + 0.25, u0 = -1 + c / 2, u1 = -1 + (c + 1) / 2, j = ((r * 7 + c * 13) % 5) * 0.03; q(y0, y1, u0, u1, 0.1 + j, hide[(r * 3 + c * 2) % 5]); } };
  face(level ? 5 : 8, 0, 0, (y0, y1, u0, u1, o, c) => { const a = at(y0), b = at(y1); G.quad([u0 * a, y0, a + o], [u1 * a, y0, a + o], [u1 * b, y1, b + o * 0.6], [u0 * b, y1, b + o * 0.6], P.prop, c); for (const s of [-1, 1]) { const A = [s * (a + o), y0, s > 0 ? a - (u0 + 1) * a * 0.62 : a - (u1 + 1) * a * 0.62], B2 = [s * (a + o), y0, s > 0 ? a - (u1 + 1) * a * 0.62 : a - (u0 + 1) * a * 0.62], k = b / a; G.quad(A, B2, [B2[0] * k, y1, B2[2] * k], [A[0] * k, y1, A[2] * k], P.prop, c); } });
  B(0, H, at(H) + 0.15, 2 * at(H), 1.3, 0.12); for (const s of [-1, 1]) B(s * at(H), H, 0, 0.12, 1.2, 2 * at(H)); G.quad([-1.5, 9.2, 3.1], [1.5, 9.2, 3.1], [1.5, 14.6, 3.75], [-1.5, 14.6, 3.75], P.prop, '#6d5a43'); for (const s of [-1.3, 1.3]) br([s, 14.5, 3.75], [s, 15.4, at(H)], 0.03, '#8a7a58');
  for (const s of [-1, 1]) for (const t of [-1, 1]) { const b0 = [s * (at(0) - 0.35), 0.62, t * 2]; G.bar([b0[0] - 0.14, 0.62, b0[2]], [b0[0] + 0.14, 0.62, b0[2]], 0.62, P.prop, '#5a4a37', { seg: level ? 8 : 18, cap: true }); G.bar([b0[0] + 0.14, 0.62, b0[2]], [b0[0] - 0.14, 0.62, b0[2]], 0.62, P.prop, '#5a4a37', { seg: level ? 8 : 18, cap: true }); } for (const t of [-2, 2]) br([-at(0), 0.62, t], [at(0), 0.62, t], 0.14); return G.build();
}
