// Fits a figure to its physics (soldierSim.js): measures the collision shapes from the figure's own
// meshes, hangs skirts and coat tails on the cloth particles, gives feet, belt gear, weapons and
// shields bones of their own, and seats straps, packs and armour on the surface of the coat so that
// no layer cuts into the one beneath it.
import * as THREE from 'three';
import { B, PIV } from './soldierRig.js';
import { M } from './soldierBody.js';
import { strapLoop } from './straps.js';
import { edgeOwners } from './figureParts.js';
import { XB, NCOL, NROW, WAIST, CZ, GRIP_R, polar, layout, GRIP_L } from './soldierSim.js';

const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** Radius round the body axis by height and direction: the outermost surface of the given parts. */
export function radiusMap(parts, y0, y1, ny, na, keep = null) {
  const r = new Float32Array(ny * na);
  const put = (x, y, z) => {
    const fy = ((y - y0) / (y1 - y0)) * (ny - 1); if (fy < -0.5 || fy > ny - 0.5) return;
    let a = Math.atan2(x, z - CZ) / TAU; if (a < 0) a += 1;
    const i = clamp(Math.round(fy), 0, ny - 1) * na + (Math.round(a * na) % na), d = Math.hypot(x, z - CZ);
    if (d > r[i]) r[i] = d;
  };
  for (const g of parts) {
    const p = g.attributes.position.array, sk = g.attributes.aSkin, ix = g.index.array;
    for (let t = 0; t < ix.length; t += 3) {
      const [a, b, c] = [ix[t] * 3, ix[t + 1] * 3, ix[t + 2] * 3];
      if (keep && !(keep(sk, ix[t]) && keep(sk, ix[t + 1]) && keep(sk, ix[t + 2]))) continue;
      const L = Math.max(Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]), Math.hypot(p[a] - p[c], p[a + 1] - p[c + 1], p[a + 2] - p[c + 2]), Math.hypot(p[c] - p[b], p[c + 1] - p[b + 1], p[c + 2] - p[b + 2]));
      const n = clamp(Math.ceil(L / 0.007), 1, 24);
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, w = 1 - u - v; put(p[a] * w + p[b] * u + p[c] * v, p[a + 1] * w + p[b + 1] * u + p[c + 1] * v, p[a + 2] * w + p[b + 2] * u + p[c + 2] * v); }
    }
  }
  // holes: from the neighbours round, then from above or below
  for (let pass = 0; pass < na; pass++) { let gap = false; const q = r.slice(); for (let i = 0; i < ny; i++) for (let j = 0; j < na; j++) if (!r[i * na + j]) { const l = r[i * na + (j + na - 1) % na], k = r[i * na + (j + 1) % na]; if (l || k) q[i * na + j] = l && k ? (l + k) / 2 : l || k; else gap = true; } r.set(q); if (!gap) break; }
  for (let pass = 0; pass < ny; pass++) for (let i = 0; i < ny; i++) if (!r[i * na]) { const s = i > 0 && r[(i - 1) * na] ? i - 1 : i < ny - 1 && r[(i + 1) * na] ? i + 1 : -1; if (s >= 0) for (let j = 0; j < na; j++) r[i * na + j] = r[s * na + j]; }
  return { y0, y1, ny, na, r, max: r.reduce((a, x) => Math.max(a, x), 0) };
}

/** Farthest-point sample of a surface: n points that cover it. */
function cover(parts, n) {
  const P = [];
  for (const g of parts) {
    const p = g.attributes.position.array, ix = g.index.array;
    for (let t = 0; t < ix.length; t += 3) for (let e = 0; e < 3; e++) {
      const a = ix[t + e] * 3, b = ix[t + ((e + 1) % 3)] * 3, k = Math.max(1, Math.ceil(Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]) / 0.03));
      for (let i = 0; i < k; i++) { const u = i / k; P.push(p[a] + (p[b] - p[a]) * u, p[a + 1] + (p[b + 1] - p[a + 1]) * u, p[a + 2] + (p[b + 2] - p[a + 2]) * u); }
    }
  }
  const m = P.length / 3; if (!m) return { pts: [], r: 0 };
  const d = new Float64Array(m).fill(1e9), out = []; let at = 0, far = 0;
  for (let i = 1; i < m; i++) if (P[i * 3 + 2] > P[at * 3 + 2]) at = i;
  for (let k = 0; k < Math.min(n, m); k++) {
    out.push(P[at * 3], P[at * 3 + 1], P[at * 3 + 2]); let b = 0; far = 0;
    for (let i = 0; i < m; i++) { const e = (P[i * 3] - P[at * 3]) ** 2 + (P[i * 3 + 1] - P[at * 3 + 1]) ** 2 + (P[i * 3 + 2] - P[at * 3 + 2]) ** 2; if (e < d[i]) d[i] = e; if (d[i] > far) { far = d[i]; b = i; } }
    if (far < 1e-6) break; at = b;
  }
  return { pts: out, r: Math.min(0.012, Math.sqrt(far) * 0.25) };
}

/** Round cone along a bone that holds every vertex given: end radii from its two halves. */
function coneFit(parts, bones, a, b, pct = 0.97) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L2 = u[0] ** 2 + u[1] ** 2 + u[2] ** 2, lo = [], hi = [];
  for (const g of parts) {
    const p = g.attributes.position.array, s = g.attributes.aSkin;
    for (let i = 0; i < s.count; i++) {
      if (!bones.includes(s.getZ(i) > 0.5 ? s.getY(i) : s.getX(i))) continue;
      const x = p[i * 3] - a[0], y = p[i * 3 + 1] - a[1], z = p[i * 3 + 2] - a[2], t = (x * u[0] + y * u[1] + z * u[2]) / L2;
      if (t < 0.02 || t > 0.98) continue;
      (t < 0.5 ? lo : hi).push([t, Math.hypot(x - u[0] * t, y - u[1] * t, z - u[2] * t)]);
    }
  }
  const q = (l) => { if (!l.length) return 0; const s = l.map((v) => v[1]).sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * pct))]; };
  const A = q(lo.filter((v) => v[0] < 0.35)) || q(lo), Z = q(hi.filter((v) => v[0] > 0.65)) || q(hi); let ra = A || Z, rb = Z || A;
  // widen until the middle is held too
  const all = [...lo, ...hi].map(([t, r]) => r - (ra + (rb - ra) * t)).sort((x, y) => x - y), over = all.length ? Math.max(0, all[Math.min(all.length - 1, Math.floor(all.length * pct))]) : 0;
  return [ra + over, rb + over];
}

/**
 * A standing man does not lift his own skirts: they were cut round these very legs. The cones round thighs and shins (which hold
 * every fold of the trousers, and so are widest where the seat is) are slimmed until the skirt hangs free of them at rest.
 */
function slim(cones, rest) {
  const S = []; for (let v = 0; v <= 16; v++) for (let u = 0; u < 48; u++) { const p = clothPoint(rest, u / 48, v / 16).p; S.push([p.x, p.y, p.z]); }
  for (let i = 0; i < 4; i++) {
    const c = cones[i], [, ax, ay, az, bx, by, bz] = c, ux = bx - ax, uy = by - ay, uz = bz - az, L2 = ux * ux + uy * uy + uz * uz, least = [c[7] * 0.6, c[8] * 0.75];
    for (let n = 0; n < 8; n++) for (const [x, y, z] of S) {
      const t = clamp(((x - ax) * ux + (y - ay) * uy + (z - az) * uz) / L2, 0, 1), e = c[7] * (1 - t) + c[8] * t + 0.0065 - Math.hypot(x - ax - ux * t, y - ay - uy * t, z - az - uz * t);
      if (e > 0) { const q = (1 - t) ** 2 + t * t; c[7] = Math.max(least[0], c[7] - (e * (1 - t)) / q); c[8] = Math.max(least[1], c[8] - (e * t) / q); }
    }
  }
}
const has = (g, k) => g.userData[k];
/**
 * Measures the figure (its most detailed parts) and returns what soldierSim.js needs.
 */
export function measure(parts, mounted) {
  const man = parts.filter((g) => !g.userData.horse && !g.userData.held && !g.userData.gear && !g.userData.reins);
  const cloth = man.filter((g) => has(g, 'cloth')), solid = man.filter((g) => !has(g, 'cloth'));
  const dom = (s, i) => (s.getZ(i) > 0.5 ? s.getY(i) : s.getX(i));
  const chest = radiusMap(solid, 0.6, 0.85, 14, 24, (s, i) => dom(s, i) === 1);
  chest.cap = true;
  const belly = radiusMap(solid, 0.49, 0.62, 6, 24, (s, i) => dom(s, i) === 0 || dom(s, i) === 1);
  const heads = solid.filter((g) => !g.userData.plume);
  let top = 1.0; for (const g of heads) { const p = g.attributes.position, s = g.attributes.aSkin; for (let i = 0; i < p.count; i++) if (dom(s, i) === 2) top = Math.max(top, p.getY(i)); }
  const head = radiusMap(heads, 0.86, Math.min(1.16, top), 12, 24, (s, i) => dom(s, i) === 2);
  head.cap = true;
  const wide = cloth.some((g) => !g.userData.tails) ? 1 : 0.97; // under a skirt every fold of the trousers counts
  const puff = wide === 1 && man.some((g) => g.userData.wide) ? 0.011 : 0; // baggy trousers billow at the bent knee
  const ank = [0.06, 0.05, 0], cones = [], leg = solid.filter((g) => !g.userData.foot);
  for (const s of [1, -1]) {
    const h = PIV[7], k = PIV[8], T0 = [s * h[0], h[1] - 0.045, h[2]], K = [s * k[0], k[1], k[2]], Z = [s * ank[0], ank[1], ank[2]];
    cones.push([s > 0 ? 7 : 9, ...T0, ...K, ...coneFit(leg.filter((g) => !g.userData.belt), [s > 0 ? 7 : 9], T0, K, wide).map((r) => r + puff)]);
    cones.push([s > 0 ? 8 : 10, ...K, ...Z, ...coneFit(solid, [s > 0 ? 8 : 10], K, Z, wide).map((r) => r + puff)]);
  }
  const fore = [];
  for (const s of [1, -1]) { const a = PIV[3], e = PIV[4], A0 = [s * a[0], a[1] - 0.01, a[2]], E0 = [s * e[0], e[1], e[2]]; const c = coneFit(solid, [s > 0 ? 3 : 5], A0, E0, 0.9); cones.push([s > 0 ? 3 : 5, ...A0, ...E0, ...c]); }
  for (const s of [1, -1]) { const e = PIV[4], w = PIV[11], E0 = [s * e[0], e[1], e[2]], W0 = [s * w[0], w[1] - 0.04, w[2]]; const c = coneFit(solid, [s > 0 ? 4 : 6], E0, [s * w[0], w[1], w[2]], 0.9); fore.push(c[0]); cones.push([s > 0 ? 4 : 6, ...E0, ...W0, c[0], Math.max(0.03, c[1])]); }
  // what hangs at the belt, as rods
  const gear0 = cones.length;
  for (const side of ['L', 'R']) { const gs = parts.filter((g) => g.userData.gear === side); if (!gs.length) continue; const P = cover(gs, 40).pts; let hi = 0, lo = 0; for (let i = 0; i < P.length; i += 3) { if (P[i + 1] > P[hi + 1]) hi = i; if (P[i + 1] < P[lo + 1]) lo = i; } const a = [P[hi], P[hi + 1], P[hi + 2]], b = [P[lo], P[lo + 1], P[lo + 2]]; const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L2 = u[0] ** 2 + u[1] ** 2 + u[2] ** 2; let r = 0; for (let i = 0; i < P.length; i += 3) { const x = P[i] - a[0], y = P[i + 1] - a[1], z = P[i + 2] - a[2], t = clamp((x * u[0] + y * u[1] + z * u[2]) / L2, 0, 1); r = Math.max(r, Math.hypot(x - u[0] * t, y - u[1] * t, z - u[2] * t)); } cones.push([side === 'L' ? XB.gearL : XB.gearR, ...a, ...b, r, r]); }
  const gear1 = cones.length;
  // shoulders: part of the trunk for whatever the arm holds
  for (const s of [1, -1]) cones.push([1, s * 0.095, 0.812, 0, s * 0.112, 0.806, 0, 0.046, 0.046]);
  let barrel = -1;
  if (mounted) {
    const hs = parts.filter((g) => g.userData.horse), N = PIV[14], H = PIV[15];
    // the barrel: as wide as the horse is at the saddle, hung from the line of its back
    let wide2 = 0, top = 0; for (const g of hs) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (Math.abs(p.getZ(i) + 0.05) < 0.15) { const y = p.getY(i); if (y > 0.66 && y < 0.8 && Math.abs(p.getX(i)) < 0.215) wide2 = Math.max(wide2, Math.abs(p.getX(i))); if (Math.abs(p.getX(i)) < 0.02 && y < 0.96) top = Math.max(top, y); } }
    barrel = cones.length; cones.push([13, 0, top - wide2, -0.42, 0, top - wide2, 0.2, wide2, wide2]);
    const n0 = [0, N[1], N[2]], n1 = [0, H[1], H[2]]; cones.push([14, ...n0, ...n1, ...coneFit(hs, [14], n0, n1, 0.93)]);
    const h1 = [0, 0.94, 0.8]; cones.push([15, ...n1, ...h1, ...coneFit(hs, [15], n1, h1, 0.95)]);
  }
  // held things, by option group
  const held = (side) => { const by = new Map(); for (const g of parts) if (g.userData.held === side && !g.userData.arrow && !g.userData.string) { const o = g.attributes.aMO.getY(0); (by.get(o) || by.set(o, []).get(o)).push(g); } return [...by].map(([opt, gs]) => ({ opt, ...cover(gs, side === 'R' ? 26 : 22) })).map((l) => { let back = 0; for (let i = 2; i < l.pts.length; i += 3) back = Math.min(back, l.pts[i] - GRIP_R[2]); if (side === 'R') { const q = []; for (let i = 0; i < l.pts.length; i += 3) q.push([l.pts[i], l.pts[i + 1], l.pts[i + 2]]); q.sort((a, b) => a[2] - b[2]); l.pts = Float64Array.from(q.flat()); } return { ...l, back }; }); };
  const wpR = held('R'), wpL = held('L');
  let reachR = 0; for (const l of wpR) for (let i = 2; i < l.pts.length; i += 3) reachR = Math.max(reachR, l.pts[i] - GRIP_R[2]);
  const gear = (side) => { const gs = parts.filter((g) => g.userData.gear === side); return gs.length ? cover(gs, 10).pts : []; };
  // where belt gear hangs from, and which way is out
  const seatOf = (side) => { const P = gear(side); if (!P.length) return [0, 0, 1, 0]; let x = 0, z = 0; for (let i = 0; i < P.length; i += 3) { x += P[i]; z += P[i + 2]; } x /= P.length / 3; z = z / (P.length / 3) - CZ; const l = Math.hypot(x, z) || 1; return [x, z + CZ, x / l, z / l]; };
  for (const l of wpL) if (l.pts.length > 30) { // a shield is a plate: its outline by height, and its curve
    const gs = parts.filter((g) => g.userData.held === 'L' && !g.userData.boss && g.attributes.aMO.getY(0) === l.opt), n = 9; let y0 = 9, y1 = -9, x0 = 9, zc = GRIP_R[2], P = []; for (const g of gs.slice(0, 1)) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { P.push([p.getX(i), p.getY(i), Math.abs(p.getZ(i) - zc)]); y0 = Math.min(y0, p.getY(i)); y1 = Math.max(y1, p.getY(i)); } }
    if (y1 - y0 < 0.2) continue; const w = new Array(n).fill(0); for (const q of P) { const e = clamp(Math.floor(((q[1] - y0) / (y1 - y0)) * n), 0, n - 1); w[e] = Math.max(w[e], q[2]); } for (let i = 1; i < n - 1; i++) if (!w[i]) w[i] = Math.max(w[i - 1], w[i + 1]);
    const W = Math.max(...w), edge = Math.min(...P.filter((q) => q[2] > W * 0.92).map((q) => q[0])); const inner = GRIP_L[0] + 0.052; void x0;
    l.plate = { y0, y1, n, w, mid: inner, bend: Math.max(0, (inner - edge) / (W * W)) };
  }
  const rig = { barrel, seatL: seatOf('L'), seatR: seatOf('R'), mounted, chest, belly, head, cones, armL: 4, armR: 5, gear0, gear1, back: wpR.some((l) => l.back < -0.09), rFore: Math.max(...fore, 0.02), wpR, wpL, reachR, gearL: gear('L'), gearR: gear('R'), string: parts.some((g) => g.userData.string), cloth: null };
  if (cloth.length) {
    let hem = 1; for (const g of cloth) { g.computeBoundingBox(); hem = Math.min(hem, g.boundingBox.min.y); }
    hem += 0.004;
    const full = cloth.filter((g) => !g.userData.tails), inner = [...(full.length ? full : cloth)].sort((a, b) => a.userData.cloth - b.userData.cloth);
    // the particles sit on the innermost skirt; where it stops short, on the next
    const maps = [...inner, ...cloth.filter((g) => g.userData.tails)].map((g) => ({ lo: g.boundingBox.min.y, m: radiusMap([g], g.boundingBox.min.y, 0.605, 14, 24) }));
    const rest = new Float32Array(NCOL * NROW * 3), len = new Float32Array(NCOL * NROW), hor = new Float32Array(NCOL * NROW);
    for (let r = 0; r < NROW; r++) for (let j = 0; j < NCOL; j++) {
      const y = WAIST + (hem - WAIST) * (r / (NROW - 1)), a = (j / NCOL) * TAU, m = maps.find((k) => k.lo <= y + 0.012) || maps[maps.length - 1];
      let R = 0; for (const d of [-0.4, 0, 0.4]) R += polar(m.m, Math.sin(a + d * TAU / NCOL), Math.max(y, m.lo), Math.cos(a + d * TAU / NCOL) + CZ) / 3;
      rest.set([Math.sin(a) * R, y, CZ + Math.cos(a) * R], (r * NCOL + j) * 3);
    }
    const D = (i, k) => Math.hypot(rest[i * 3] - rest[k * 3], rest[i * 3 + 1] - rest[k * 3 + 1], rest[i * 3 + 2] - rest[k * 3 + 2]);
    for (let i = 0; i < NCOL * NROW; i++) { if (i >= NCOL) len[i] = D(i, i - NCOL); hor[i] = D(i, i - (i % NCOL) + ((i + 1) % NCOL)) * 1.03; }
    const layers = Math.max(...cloth.map((g) => g.userData.cloth));
    rig.cloth = { hem, rest, len, hor, th: 0.007, thick: 0.004 + layers * 0.006, stiff: cloth.some((g) => g.attributes.aMO.getX(0) !== M.cloth && g.attributes.aMO.getX(0) !== M.mail) ? 0.2 : 0.035 };
    if (!mounted) { rig.full = cones.slice(0, 4).map((c) => [c[7], c[8]]); slim(cones, rest); }
  }
  return rig;
}

// ---- the cloth surface through the particles (same arithmetic as the vertex shader) ----
const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
export function clothPoint(G, u, v) {
  const fu = u * NCOL, j = Math.floor(fu), f = fu - j, fv = clamp(v, 0, 1) * (NROW - 1), i = Math.min(NROW - 2, Math.floor(fv)), t = fv - i;
  const row = [], tan = [];
  for (let k = -1; k < 3; k++) {
    const r = clamp(i + k, 0, NROW - 1) * NCOL, P = [];
    for (let q = -1; q < 3; q++) { const o = (r + ((j + q + NCOL) % NCOL)) * 3; P.push([G[o], G[o + 1], G[o + 2]]); }
    row.push([0, 1, 2].map((c) => cr(P[0][c], P[1][c], P[2][c], P[3][c], f)));
    tan.push([0, 1, 2].map((c) => (P[2][c] - P[0][c]) * (1 - f) + (P[3][c] - P[1][c]) * f));
  }
  const V = THREE.Vector3, p = new V(...[0, 1, 2].map((c) => row[1][c] * (1 - t) + row[2][c] * t));
  const T = new V(...[0, 1, 2].map((c) => tan[1][c] * (1 - t) + tan[2][c] * t));
  const D = new V(...[0, 1, 2].map((c) => (row[2][c] - row[0][c]) * (i === 0 ? 2 : 1) * (1 - t) + (row[3][c] - row[1][c]) * (i === NROW - 2 ? 2 : 1) * t)).normalize();
  const n = new V().crossVectors(D, T).normalize(); T.crossVectors(n, D);
  return { p, T, D, N: n };
}

const ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Sleeves and arms: the upper arm turns gradually with the elbow's hinge, the forearm gradually with the hand. */
function turnBones(a, b, w, y, sleeve, soft) {
  for (const [u, l, h, n] of [[3, 4, 11, 0], [5, 6, 12, 1]]) {
    const U = (a === u ? 1 - w : 0) + (b === u ? w : 0), F = (a === l ? 1 - w : 0) + (b === l ? w : 0), H = (a === h ? 1 - w : 0) + (b === h ? w : 0);
    if (U + F < 0.004 && !(sleeve && H > 0.5)) continue;
    if (sleeve && F + H > 0.004 && H > 0.004) return [XB.foreTL + n, XB.foreTL + n, 0]; // a cuff goes with the forearm: the hand bends inside it
    if (F > 0.004 && H > 0.004) return [XB.foreTL + n, h, H / (F + H)];
    if (F > 0.004 && U > 0.004) return [XB.armTL + n, l, F / (F + U)];
    // the last of a cloth sleeve bends with the wrist as the skin under it does, so that the hand always comes out of its opening
    if (soft && F > 0.996 && y < PIV[h][1] + 0.036) return [XB.foreTL + n, h, Math.min(0.8, ((PIV[h][1] + 0.036 - y) / 0.046) ** 1.6)];
    if (F > 0.996) return [l, XB.foreTL + n, ease(PIV[l][1] - 0.012, PIV[h][1] + 0.022, y)];
    if (U > 0.996) return [u, XB.armTL + n, ease(PIV[u][1] - 0.095, PIV[l][1] + 0.012, y)];
  }
  return [a, b, w];
}
/** Prepares the parts for the shader: new bones, cloth coordinates, seated layers. rig: from measure(). */
export function bind(parts, rig, lay) {
  const v = new THREE.Vector3(), n = new THREE.Vector3(), o = new THREE.Vector3();
  for (const g of parts) {
    const c = g.attributes.position.count, P = g.attributes.position, Nn = g.attributes.normal, S = g.attributes.aSkin, tex = g.attributes.aTex;
    const sk = new Float32Array(c * 4), of = new Float32Array(c * 3), u = g.userData;
    let sleeve = g.attributes.aMO.getX(0) !== M.face; for (let i = 0; i < c && sleeve; i++) if (S.getX(i) > 31 || S.getY(i) > 31) sleeve = false; // not bare skin, not a gauntlet
    const soft = sleeve && [M.cloth, M.cloth2, M.coat, M.silk, M.mail, M.tartan, M.felt].includes(g.attributes.aMO.getX(0));
    for (let i = 0; i < c; i++) {
      let a = S.getX(i), b = S.getY(i), w = S.getZ(i), f = 0;
      if (u.held === 'R') { a = b = XB.weapR; w = 0; } else if (u.held === 'L') { if (u.arrow) a = b = XB.arrow; else if (a !== XB.string) a = b = XB.weapL; w = 0; }
      else if (u.gear) { a = b = u.gear === 'L' ? XB.gearL : XB.gearR; w = 0; }
      else if (!u.horse && (a === 8 || a === 10)) {
        const y = P.getY(i);
        if (y < 0.085) { b = a === 8 ? XB.footL : XB.footR; w = clamp((0.085 - y) / 0.045, 0, 1); w = w * w * (3 - 2 * w); }
      }
      if (u.fold && !u.cloth) { const arm = (k) => ((k > 2 && k < 7) || k === 11 || k === 12 ? 1 : 0); tex.setXY(i, arm(a) * (1 - w) + arm(b) * w, u.fold); } // for the folds: is this the sleeve? (cloth.js)
      if (!u.horse && !u.held && !u.gear) [a, b, w] = turnBones(a, b, w, P.getY(i), sleeve, soft);
      if (u.cloth && rig.cloth) {
        f = u.cloth; v.fromBufferAttribute(P, i); n.fromBufferAttribute(Nn, i);
        let ang = Math.atan2(v.x, v.z - CZ) / TAU; if (ang < 0) ang += 1;
        const t = clamp((WAIST - v.y) / (WAIST - rig.cloth.hem), 0, 1), q = clothPoint(rig.cloth.rest, ang, t);
        o.copy(v).sub(q.p); of.set([o.dot(q.T), o.dot(q.D), o.dot(q.N)], i * 3);
        Nn.setXYZ(i, n.dot(q.T), n.dot(q.D), n.dot(q.N));
        tex.setXY(i, ang, t); a = b = 0; w = 0;
      }
      sk.set([lay.col[a], lay.col[b], w, f], i * 4);
    }
    g.setAttribute('aSkin', new THREE.BufferAttribute(sk, 4)); g.setAttribute('aOff', new THREE.BufferAttribute(of, 3));
  }
}

/** Lifts a layer off whatever lies under it, along the under-layer's own surface (shoulders, edges, folds). */
function clearOf(g, under, gap) {
  const P = g.attributes.position, G = g.attributes.normal, cell = 0.02, grid = new Map(), key = (x, y, z) => Math.floor(x / cell) * 73856093 ^ Math.floor(y / cell) * 19349663 ^ Math.floor(z / cell) * 83492791;
  for (const b of under) { const p = b.attributes.position.array, n = b.attributes.normal.array; for (let k = 0; k < p.length; k += 3) { const h = key(p[k], p[k + 1], p[k + 2]); (grid.get(h) || grid.set(h, []).get(h)).push(p[k], p[k + 1], p[k + 2], n[k], n[k + 1], n[k + 2]); } }
  for (let i = 0; i < P.count; i++) {
    let x = P.getX(i), y = P.getY(i), z = P.getZ(i), up = 0, nx = 0, ny = 0, nz = 0; const gx = G.getX(i), gy = G.getY(i), gz = G.getZ(i);
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const L = grid.get(key(x + a * cell, y + b * cell, z + c * cell)); if (L) for (let k = 0; k < L.length; k += 6) { const dx = x - L[k], dy = y - L[k + 1], dz = z - L[k + 2]; if (dx * dx + dy * dy + dz * dz > 3.2e-4) continue; if (g.userData.keep && gx * L[k + 3] + gy * L[k + 4] + gz * L[k + 5] < 0.55) continue; /* a sleeve's side does not push the edge of the armhole about */ const d = dx * L[k + 3] + dy * L[k + 4] + dz * L[k + 5], w = gap - d; if (w > up) { up = w; nx = L[k + 3]; ny = L[k + 4]; nz = L[k + 5]; } } }
    if (up > 0) P.setXYZ(i, x + nx * up, y + ny * up, z + nz * up);
  }
}
/** Lets the cape of a hood down on what this man really wears: it was cut to go over the thickest coat. */
function settle(g, under, gap) {
  const P = g.attributes.position, G = g.attributes.normal, cell = 0.025, grid = new Map(), key = (x, y, z) => Math.floor(x / cell) * 73856093 ^ Math.floor(y / cell) * 19349663 ^ Math.floor(z / cell) * 83492791;
  for (const b of under) { const p = b.attributes.position.array, n = b.attributes.normal.array; for (let k = 0; k < p.length; k += 3) { if (p[k + 1] < 0.7 || p[k + 1] > 0.9) continue; const h = key(p[k], p[k + 1], p[k + 2]); (grid.get(h) || grid.set(h, []).get(h)).push(p[k], p[k + 1], p[k + 2], n[k], n[k + 1], n[k + 2]); } }
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), t = Math.min(clamp((Math.hypot(x, z - 0.005) - 0.05) / 0.028, 0, 1), clamp((0.868 - 0.42 * z - y) / 0.014, 0, 1)), w = t * t * (3 - 2 * t); if (!w) continue; // (not the folds round the neck)
    const gx = G.getX(i), gy = G.getY(i), gz = G.getZ(i); let bd = 0.0025, q = null, at = 0;
    for (let a = -2; a < 3; a++) for (let b = -2; b < 3; b++) for (let c = -2; c < 3; c++) { const L = grid.get(key(x + a * cell, y + b * cell, z + c * cell)); if (L) for (let k = 0; k < L.length; k += 6) { const d = (x - L[k]) ** 2 + (y - L[k + 1]) ** 2 + (z - L[k + 2]) ** 2; if (d < bd && gx * L[k + 3] + gy * L[k + 4] + gz * L[k + 5] > 0.35) { bd = d; q = L; at = k; } } }
    if (!q) continue;
    const s = (x - q[at]) * q[at + 3] + (y - q[at + 1]) * q[at + 4] + (z - q[at + 2]) * q[at + 5], d = (s - gap * 1.5) * 0.75 * w; // (a quarter of the height is left to its folds)
    if (d > 0) P.setXYZ(i, x - q[at + 3] * d, y - q[at + 4] * d, z - q[at + 5] * d);
  }
}
/** Seen from afar a cape is a few large triangles: whatever cloth under it still stands out through one of them goes back in. */
function tuck(g, under, gap, low = 0.7) {
  const p = g.attributes.position.array, I = g.index.array, T = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), v = new THREE.Vector3();
  for (let t = 0; t < I.length; t += 3) {
    a.fromArray(p, I[t] * 3); b.fromArray(p, I[t + 1] * 3); c.fromArray(p, I[t + 2] * 3); if (Math.min(a.y, b.y, c.y) > 0.87) continue;
    n.crossVectors(b.clone().sub(a), c.clone().sub(a)); const l = n.length(); if (l < 1e-9) continue; n.divideScalar(l); if (n.y * 0.7 + (n.x * a.x + n.z * (a.z - CZ)) * 8 < 0.1) continue; // (its outer side only)
    const e = [[a, b], [b, c], [c, a]].map(([q, r]) => { const s = new THREE.Vector3().crossVectors(n, r.clone().sub(q)).normalize(); return [s.x, s.y, s.z, -s.dot(q)]; }), m = a.clone().add(b).add(c).divideScalar(3);
    T.push([n.x, n.y, n.z, -n.dot(a), e, m.x, m.y, m.z, Math.max(m.distanceTo(a), m.distanceTo(b), m.distanceTo(c)) + 0.02]);
  }
  for (const u of under) {
    const P = u.attributes.position;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i); if (v.y < low || v.y > 0.87) continue; let most = 0, by = null;
      for (const q of T) { if (Math.abs(v.x - q[5]) > q[8] || Math.abs(v.y - q[6]) > q[8] || Math.abs(v.z - q[7]) > q[8]) continue; const s = v.x * q[0] + v.y * q[1] + v.z * q[2] + q[3] + gap; if (s <= most || s > 0.022) continue; if (q[4].every((k) => v.x * k[0] + v.y * k[1] + v.z * k[2] + k[3] > -0.0015)) { most = s; by = q; } }
      if (by) P.setXYZ(i, v.x - by[0] * most, v.y - by[1] * most, v.z - by[2] * most);
    }
  }
}
/** The inner side of a cape or an armhole, seen where the cloth stands off the arm: the same cloth turned round, in its own shade. */
function line(g, where, deep) {
  const I = g.index.array, n = g.attributes.position.count, N = g.attributes.normal.array, P = g.attributes.position, made = new Map(), out = Array.from(I), A = Object.entries(g.attributes), more = A.map(() => []);
  const inside = Array.from({ length: n }, (_, i) => where(P.getX(i), P.getY(i), P.getZ(i)));
  const turn = (i) => {
    if (!made.has(i)) { made.set(i, n + made.size); A.forEach(([nm, a], k) => { for (let c = 0; c < a.itemSize; c++) { const v = a.array[i * a.itemSize + c]; more[k].push(nm === 'normal' ? -v : nm === 'color' ? v * 0.42 : nm === 'position' ? v - N[i * 3 + c] * 0.0012 : v); } }); }
    return made.get(i);
  };
  for (let t = 0; t < I.length; t += 3) if (inside[I[t]] && inside[I[t + 1]] && inside[I[t + 2]]) out.push(turn(I[t]), turn(I[t + 2]), turn(I[t + 1]));
  if (deep) { // round each armhole the lining turns in as far as the sleeve, so that nobody looks along the back from one to the other
    const at = new Map(), one = Array.from({ length: n }, (_, i) => { const h = [P.getX(i), P.getY(i), P.getZ(i)].map((v) => Math.round(v * 2e4)).join(); if (!at.has(h)) at.set(h, i); return at.get(h); }), rim = new Map();
    for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const a = I[t + e], b = I[t + (e + 1) % 3], p = one[a], q = one[b], h = Math.min(p, q) + '_' + Math.max(p, q); rim.set(h, rim.has(h) ? null : [a, b]); }
    for (const s of [-1, 1]) {
      const E = [...rim.values()].filter((e) => e && e.every((i) => P.getX(i) * s > 0.055 && P.getY(i) > 0.64 && P.getY(i) < 0.86)); if (E.length < 6) continue;
      let cy = 0, cz = 0; for (const [a] of E) { cy += P.getY(a) / E.length; cz += P.getZ(a) / E.length; }
      const put = (i, d) => { const y = cy - P.getY(i), z = cz - P.getZ(i), l = Math.hypot(y, z) || 1; A.forEach(([nm, a], k) => { for (let c = 0; c < a.itemSize; c++) { const v = a.array[i * a.itemSize + c]; more[k].push(nm === 'normal' ? (c ? 0 : s) : nm === 'color' ? v * 0.3 : nm === 'position' && c ? v + ((c > 1 ? z : y) / l) * d : v); } }); return more[A.findIndex(([nm]) => nm === 'position')].length / 3 + n - 1; };
      for (const [a, b] of E) { const p = put(a, 0), q = put(b, 0), u = put(a, deep), v = put(b, deep); out.push(p, q, u, u, q, v, q, p, u, q, u, v); }
    }
  }
  A.forEach(([nm, a], k) => { const v = new Float32Array(a.array.length + more[k].length); v.set(a.array); v.set(more[k], a.array.length); g.setAttribute(nm, new THREE.BufferAttribute(v, a.itemSize)); });
  g.setIndex(out);
}
const LINED = { cape: (x, y, z) => y < 0.875 && Math.hypot(x, z - 0.005) > 0.045, armhole: (x, y) => y > 0.625 };
const SOFT = new Set([M.cloth, M.cloth2, M.coat, M.silk, M.felt, M.tartan, M.mail]);
/** A belt draws the cloth in: whatever stands farther out behind it, or just below, comes in to its inner side. */
function cinch(parts, { S, c }, L, trunk) {
  const K = 48, R = new Float32Array(K), y1 = L.o[1] + L.half, y0 = L.o[1] - L.half - 0.002, low = y0 - 0.026;
  for (let k = 0; k < K; k++) { // the loop's radius, direction by direction
    const a = (k / K) * TAU, ux = Math.cos(a), uz = Math.sin(a);
    for (let i = 0; i < S.length; i++) {
      const p = S[i], q = S[(i + 1) % S.length], px = p[0] - c[0], pz = p[1] - c[1], dx = q[0] - p[0], dz = q[1] - p[1], den = ux * dz - uz * dx; if (Math.abs(den) < 1e-9) continue;
      const t = (px * dz - pz * dx) / den, s = (px * uz - pz * ux) / den; if (t > 0 && s >= -1e-3 && s <= 1.001) R[k] = Math.max(R[k], t);
    }
  }
  const armed = (b) => (b > 2 && b < 7) || b === 11 || b === 12, sleeve = (g, i) => { const s = g.attributes.aSkin, w = s.getZ(i); return (armed(s.getX(i)) ? 1 - w : 0) + (armed(s.getY(i)) ? w : 0) > 0.3; };
  // the outermost cloth blouses a little over it, so that no gap is left between them
  const girth = (g) => { const P = g.attributes.position; let s = 0, n = 0; for (let i = 0; i < P.count; i++) if (Math.abs(P.getY(i) - y1 - 0.006) < 0.012 && trunk(g, i)) { s += Math.hypot(P.getX(i) - c[0], P.getZ(i) - c[1]); n++; } return n > 5 ? s / n : 0; };
  const outer = parts.map((g) => [girth(g), g]).sort((a, b) => b[0] - a[0])[0], over = outer && outer[0] && SOFT.has(outer[1].attributes.aMO.getX(0)) ? outer[1] : null, y2 = y1 + 0.034;
  for (const g of parts) {
    const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i); if (y < low || y > (g === over ? y2 : y1) || (y > 0.572 ? !trunk(g, i) : sleeve(g, i))) continue; // (never the sleeves that hang beside it)
      const x = P.getX(i) - c[0], z = P.getZ(i) - c[1], d = Math.hypot(x, z); if (d < 0.03) continue;
      const f = ((Math.atan2(z, x) / TAU + 1) % 1) * K, k = Math.floor(f) % K, r = R[k] + (R[(k + 1) % K] - R[k]) * (f - Math.floor(f)); if (!(r > 0)) continue;
      if (g === over && y > y0 && d < r + 0.0012 && d > r - 0.03) { const w = clamp((y2 - y) / (y2 - y1), 0, 1), n = d + (r + (y > y1 ? 0.0012 : -0.0004) - d) * w * w * (3 - 2 * w); P.setXYZ(i, c[0] + (x * n) / d, y, c[1] + (z * n) / d); continue; }
      const most = r - (g.userData.cloth ? 0.0045 : 0); if (d <= most || y > y1) continue; // (a skirt swings a little under it)
      const w = clamp((y - low) / (y0 - low), 0, 1), n = most + (d - most) * (1 - w * w * (3 - 2 * w)); P.setXYZ(i, c[0] + (x * n) / d, y, c[1] + (z * n) / d);
    }
  }
}
/** A sash wound round the waist: moved out as a whole, direction by direction, until none of its folds dips into the coat. */
function wind(g, m) {
  const P = g.attributes.position, N = g.attributes.normal, K = 32, need = new Float32Array(K);
  const at = (x, z) => { const a = Math.atan2(x, z) / TAU; return (a < 0 ? a + 1 : a) * K; };
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i) - CZ, d = Math.hypot(x, z); if (d < 1e-4 || (N.getX(i) * x + N.getZ(i) * z) / d < 0.45) continue;
    const k = Math.round(at(x, z)) % K; need[k] = Math.max(need[k], polar(m, x, P.getY(i), z + CZ) + 0.0012 - d);
  }
  let e = need.map((v, k) => Math.max(v, need[(k + 1) % K], need[(k + K - 1) % K]));
  for (let pass = 0; pass < 2; pass++) e = e.map((v, k) => (2 * v + e[(k + 1) % K] + e[(k + K - 1) % K]) / 4);
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i) - CZ, d = Math.hypot(x, z), f = at(x, z), k = Math.floor(f) % K, s = 1 + Math.min(0.02, e[k] + (e[(k + 1) % K] - e[k]) * (f - Math.floor(f))) / Math.max(d, 1e-4);
    P.setXYZ(i, x * s, P.getY(i), z * s + CZ);
  }
}
/** Cloth wholly hidden under a coat worn over it is left out: it can neither poke through nor cost anything. */
function hide(under, over) {
  const arm = (S, i) => { const w = S.getZ(i); return (S.getX(i) > 2 ? 1 - w : 0) + (S.getY(i) > 2 ? w : 0); };
  over.computeBoundingBox(); const y0 = over.boundingBox.min.y + 0.012;
  for (const g of under) {
    const P = g.attributes.position, S = g.attributes.aSkin, I = g.index.array, out = [];
    const off = (i) => { const x = Math.abs(P.getX(i)), y = P.getY(i); return y > y0 && arm(S, i) < 0.35 && (y < 0.685 || (y < 0.80 && x < 0.066)); };
    for (let t = 0; t < I.length; t += 3) if (!(off(I[t]) && off(I[t + 1]) && off(I[t + 2]))) out.push(I[t], I[t + 1], I[t + 2]);
    g.setIndex(out);
  }
}
/** Evens out how far neighbouring points were moved, so that an edge and its thickness stay together. */
function even(P, was, r = 0.0095) {
  const n = P.count, a = P.array, mv = new Float32Array(n * 3), grid = new Map(), key = (x, y, z) => Math.floor(x / r) * 73856093 ^ Math.floor(y / r) * 19349663 ^ Math.floor(z / r) * 83492791;
  for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) mv[i * 3 + c] = a[i * 3 + c] - was[i * 3 + c]; const h = key(was[i * 3], was[i * 3 + 1], was[i * 3 + 2]); (grid.get(h) || grid.set(h, []).get(h)).push(i); }
  for (let i = 0; i < n; i++) {
    const x = was[i * 3], y = was[i * 3 + 1], z = was[i * 3 + 2]; let w = 0, X = 0, Y = 0, Z = 0;
    for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) for (let s = -1; s < 2; s++) { const L = grid.get(key(x + p * r, y + q * r, z + s * r)); if (L) for (const j of L) { const d = (was[j * 3] - x) ** 2 + (was[j * 3 + 1] - y) ** 2 + (was[j * 3 + 2] - z) ** 2; if (d > r * r) continue; const len = mv[j * 3] ** 2 + mv[j * 3 + 1] ** 2 + mv[j * 3 + 2] ** 2, k = (1 - d / (r * r)) * (0.15 + Math.sqrt(len) * 200); w += k; X += mv[j * 3] * k; Y += mv[j * 3 + 1] * k; Z += mv[j * 3 + 2] * k; } }
    if (w > 0) P.setXYZ(i, x + X / w, y + Y / w, z + Z / w);
  }
}
/** Skin weights copied from the nearest point of the coat, so that armour and straps bend exactly as it does. */
function wear(g, base) {
  const P = g.attributes.position, S = g.attributes.aSkin;
  // sleeves hang close to the flanks: below the shoulder only the trunk of the coat counts
  const trunk = (b, k) => { const q = b.attributes.aSkin, w = q.getZ(k), arm = (q.getX(k) > 2 ? 1 - w : 0) + (q.getY(k) > 2 ? w : 0), y = b.attributes.position.getY(k); return arm < (y > 0.77 ? 1.01 : 0.25); };
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i); let bd = 1e9, bg = null, bi = 0;
    for (const b of base) { const p = b.attributes.position.array; for (let k = 0, m = p.length; k < m; k += 3) { const d = (p[k] - x) ** 2 + (p[k + 1] - y) ** 2 + (p[k + 2] - z) ** 2; if (d < bd && trunk(b, k / 3)) { bd = d; bg = b; bi = k / 3; } } }
    if (bg) { const s = bg.attributes.aSkin; S.setXYZ(i, s.getX(bi), s.getY(bi), s.getZ(bi)); }
  }
}
/** Plate over the chest does not follow the arm: at most this much of the shoulder's motion reaches it. */
function stiffen(g, most) {
  const P = g.attributes.position, Q = g.attributes.aSkin;
  for (let i = 0; i < P.count; i++) { const w = Q.getZ(i), a = (Q.getX(i) > 2 ? 1 - w : 0) + (Q.getY(i) > 2 ? w : 0); if (a > most) Q.setXYZ(i, 1, P.getX(i) > 0 ? 3 : 5, most); }
}
/** A taut strap moves with the trunk as one piece: hips below, chest above, and evenly with the shoulder where it crosses it. */
function steady(g, n) {
  const P = g.attributes.position, Q = g.attributes.aSkin, N = P.count, arm = new Float32Array(N);
  for (let i = 0; i < N; i++) { const w = Q.getZ(i); arm[i] = P.getY(i) > 0.76 ? Math.min(0.5, (Q.getX(i) > 2 ? 1 - w : 0) + (Q.getY(i) > 2 ? w : 0)) : 0; }
  for (let pass = 0; pass < 6; pass++) { const o = arm.slice(); for (let e = 0; e < 3; e++) for (let k = 0; k < n; k++) for (let s = 0; s < 2; s++) { const at = (q, t) => o[e * n * 2 + ((q + n) % n) * 2 + t]; arm[e * n * 2 + k * 2 + s] = (at(k - 1, s) + at(k + 1, s) + at(k, 0) + at(k, 1)) / 4; } }
  for (let i = 0; i < N; i++) { const y = P.getY(i), c = clamp((y - 0.56) / 0.12, 0, 1); if (arm[i] > 0.01 && y > 0.7) Q.setXYZ(i, 1, P.getX(i) > 0 ? 3 : 5, arm[i]); else Q.setXYZ(i, 0, 1, c * c * (3 - 2 * c)); }
}
/**
 * Seats everything worn over the coat: armour, surcoat, belts and straps go to the coat's surface
 * plus their own thickness and take its skin weights; packs, pouches and boxes slide out until they
 * touch it. Works outwards, each layer measured on what lies under it.
 */
export function seat(parts) {
  const on = (g, l) => l.filter((q) => meet(q, g)); // what the same man may wear with it
  const man = parts.filter((g) => !g.userData.horse && !g.userData.held && !g.userData.gear);
  const base = man.filter((g) => g.userData.base);
  // hats and helmets go round the skull and hair, never through them
  const skull = man.filter((g) => g.userData.skull), hats = man.filter((g) => g.userData.hat);
  if (skull.length && hats.length) {
    const y0 = 0.93, m = radiusMap(skull, y0, 1.0, 14, 32);
    for (const g of hats) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i) - CZ, d = Math.hypot(x, z); if (y < y0 || y > 1.0 || d < 0.02) continue; const R = polar(m, x, y, z + CZ) + 0.0035; if (d < R) P.setXYZ(i, (x * R) / d, y, (z * R) / d + CZ); } }
  }
  if (!base.length) return;
  for (const g of man) if (g.userData.fix) wear(g, on(g, base)); // buttons and loops: already on the cloth
  // seen from afar, facings and waistcoats sewn on the coat are a few large triangles: the coat keeps clear of them
  for (const g of base) if (g.userData.sewn && g.attributes.position.count < 160) { const P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) + N.getX(i) * 0.002, P.getY(i), P.getZ(i) + N.getZ(i) * 0.002); tuck(g, on(g, base.filter((q) => !q.userData.sewn)), 0.004, 0.56); }
  const under = [...base], torso = (s, i) => { const d = s.getZ(i) > 0.5 ? s.getY(i) : s.getX(i); return d < 2; };
  const cloth = man.filter((g) => g.userData.cloth);
  const map = (l) => radiusMap(l, 0.52, 0.84, 34, 48, torso);
  const lay = (g) => { // a belt or strap: pulled tight round everything under it
    const L = g.userData.loop, trunk = (q, i) => { const s = q.attributes.aSkin, w = s.getZ(i), arm = (s.getX(i) > 2 ? 1 - w : 0) + (s.getY(i) > 2 ? w : 0); return q.userData.cloth ? q.attributes.position.getY(i) > 0.572 : // (it rests on the hip: farther down skirts and kilts stand out)
      arm < (q.attributes.position.getY(i) > 0.775 ? 0.8 : 0.3); };
    const below = on(g, [...under, ...cloth]), high = (q) => { q.computeBoundingBox(); return q.boundingBox.max.y > 0.64 && !q.userData.strap; }; // (a skirt that starts at the belt is drawn in by it, not the belt let out for the skirt)
    const all = strapLoop(below, L, trunk), own = g.userData.belt && strapLoop(below.filter(high), { ...L, at: [-1.6, -1, -0.5, 0] }, trunk), wide = (l, c) => Math.max(...l.S.map((q) => q[c])) - Math.min(...l.S.map((q) => q[c]));
    const r = own && (!all || [0, 1].every((c) => wide(own, c) > 0.8 * wide(all, c))) ? own : all; if (!r) return false; // (a coat cut off above the belt gives only scraps of a loop)
    if (g.userData.belt) cinch(below.filter((q) => !q.userData.belt), r, L, trunk);
    const n = r.P.length / 3, fill = (nm, k) => { const a = g.attributes[nm], o = new Float32Array(n * k); for (let i = 0; i < n; i++) for (let c = 0; c < k; c++) o[i * k + c] = a.array[c]; return new THREE.BufferAttribute(o, k); };
    for (const [nm, k] of [['color', 3], ['aSkin', 3], ['aMO', 2], ['aTex', 3]]) g.setAttribute(nm, fill(nm, k));
    for (let i = 0; i < n; i++) g.attributes.aTex.setXYZ(i, 0, 0, 1);
    g.setAttribute('position', new THREE.Float32BufferAttribute(r.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(r.N, 3)); g.setIndex(r.I);
    wear(g, on(g, base)); steady(g, r.P.length / 18); under.push(g); return true;
  };
  for (const g of man.filter((k) => k.userData.over).sort((a, b) => a.userData.over - b.userData.over)) {
    if (g.userData.loop && lay(g)) continue;
    if (g.userData.wrap) { wear(g, on(g, base)); wind(g, map(on(g, [...under, ...cloth.filter((q) => !q.userData.tails)]))); under.push(g); continue; }
    if (!g.userData.keep) wear(g, on(g, base));
    if (g.userData.stiff) stiffen(g, g.userData.stiff);
    const below = on(g, [...under, ...cloth]), m = map(below), P = g.attributes.position, S = g.attributes.aSkin, rough = g.userData.drape && P.count < 1200, gap = (g.userData.gap || 0.003) * (!rough ? 1 : P.count < 190 ? 3 : 1.6), was = P.array.slice(); // (seen from afar, in few large triangles, a cape needs more room)
    for (let i = 0; i < P.count && !g.userData.drape; i++) { // (a cape over the shoulders only lies on what is there)
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i) - CZ, d = Math.hypot(x, z);
      if (y > 0.83 || !torso(S, i)) continue;
      // near the arm holes the map holds sleeves as well: leave those edges as modelled
      const R = polar(m, x, y, z + CZ) + gap, k = clamp((0.135 - Math.abs(x)) / 0.02, 0, 1) * clamp((0.83 - y) / 0.02, 0, 1), e = g.userData.strap ? R + (g.userData.half || 0.003) * (d > (g.userData.mid || 0) ? 0.6 : 0.6) : R;
      const nd = g.userData.strap ? d + (e - d) * k : d < R ? d + (R - d) * k : d;
      if (d > 1e-4) P.setXYZ(i, (x * nd) / d, y, (z * nd) / d + CZ);
    }
    if (!g.userData.strap) {
      if (g.userData.drape && P.count > 190) settle(g, below, gap);
      if (rough) for (let i = 0; i < P.count; i++) { const y = P.getY(i), k = 1 + (P.count < 300 ? 0.055 : 0.02) * clamp((y - 0.945) / 0.015, 0, 1); if (y > 0.945) P.setXYZ(i, P.getX(i) * k, y + (k - 1) * 0.06, CZ + (P.getZ(i) - CZ) * k); } // (and stands off the skull a little)
      clearOf(g, below, gap); even(P, was);
      const own = edgeOwners(was, g.index.array), p = P.array; // a turned edge goes where its cloth goes
      for (let i = 0; i < P.count; i++) if (own[i] !== i) for (let c = 0; c < 3; c++) p[i * 3 + c] = was[i * 3 + c] + p[own[i] * 3 + c] - was[own[i] * 3 + c];
      if (rough) tuck(g, below, P.count < 300 ? 0.009 : 0.0055);
      if (!g.userData.drape) under.push(g); // (a cape comes last, and not every man of the figure has one)
    }
  }
  // what hangs from a strap: at its height on it, before or behind, moving with it
  for (const g of man.filter((k) => k.userData.hung)) {
    const h = g.userData.hung, s = on(g, man).find((k) => k.userData.name === h.on); if (!s) continue;
    const P = s.attributes.position, N = s.attributes.normal, S = s.attributes.aSkin, n = P.count / 6; let at = -1, bd = 9;
    for (let k = 0; k < n; k++) { const a = (n + k) * 2, d = Math.abs((P.getY(a) + P.getY(a + 1)) / 2 - h.y); if (P.getZ(a) > CZ === h.front && d < bd) { bd = d; at = a; } }
    if (at < 0) continue; const nx = N.getX(at), nz = N.getZ(at), l = Math.hypot(nx, nz) || 1, A = g.attributes.aSkin;
    g.translate((P.getX(at) + P.getX(at + 1)) / 2 + (nx / l) * 0.0075, (P.getY(at) + P.getY(at + 1)) / 2, (P.getZ(at) + P.getZ(at + 1)) / 2 + (nz / l) * 0.0075);
    for (let i = 0; i < A.count; i++) A.setXYZ(i, S.getX(at), S.getY(at), S.getZ(at));
  }
  // painted or sewn marks lie on the finished garment, triangle by triangle
  for (const g of man.filter((k) => k.userData.decal)) {
    const f = man.find((k) => k.userData.id === g.userData.decal); if (!f) continue;
    const P = g.attributes.position, N = g.attributes.normal, S = g.attributes.aSkin, Q = f.attributes.position, QN = f.attributes.normal, QS = f.attributes.aSkin, I = f.index.array;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i); let z = -1, hit = null;
      for (let t = 0; t < I.length; t += 3) {
        const a = I[t], b = I[t + 1], c = I[t + 2], ax = Q.getX(a), ay = Q.getY(a), bx = Q.getX(b), by = Q.getY(b), cx = Q.getX(c), cy = Q.getY(c), d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
        if (Math.abs(d) < 1e-12) continue;
        const u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d, v = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d; if (u < -0.02 || v < -0.02 || u + v > 1.02) continue;
        const h = u * Q.getZ(a) + v * Q.getZ(b) + (1 - u - v) * Q.getZ(c); if (h > z) { z = h; hit = u > v ? (u > 1 - u - v ? a : c) : v > 1 - u - v ? b : c; }
      }
      if (hit === null) { hit = 0; let bd = 9; for (let k = 0; k < Q.count; k++) if (Q.getZ(k) > 0.02) { const e = (Q.getX(k) - x) ** 2 + (Q.getY(k) - y) ** 2; if (e < bd) { bd = e; hit = k; } } z = Q.getZ(hit); }
      P.setXYZ(i, x + QN.getX(hit) * 0.0014, y, z + 0.0014); N.setXYZ(i, QN.getX(hit), QN.getY(hit), QN.getZ(hit)); S.setXYZ(i, QS.getX(hit), QS.getY(hit), QS.getZ(hit));
    }
  }
  for (const g of man) if (g.userData.lined && g.attributes.position.count > 420) line(g, LINED[g.userData.lined], g.userData.lined === 'armhole' ? (g.userData.id ? 0.024 : 0.014) : 0); // (not on the men far off)
  const outer = new Map(), over = (g) => { const k = g.userData.opt || 0; if (!outer.has(k)) outer.set(k, radiusMap(on(g, [...under, ...cloth]), 0.52, 0.84, 34, 48, torso)); return outer.get(k); };
  const coat = man.find((g) => g.userData.id === 'surcoat'); if (coat) { man.filter((g) => g.userData.rigid).forEach(over); hide(on(coat, man.filter((g) => g.userData.base || g.userData.inner)), coat); }
  // (what belongs together, a pack with its flap, straps and roll, slides as one: tag 'set')
  const sets = new Map(); for (const g of man) if (g.userData.rigid) { const k = g.userData.set || g; if (!sets.has(k)) sets.set(k, []); sets.get(k).push(g); }
  for (const G of sets.values()) {
    box.makeEmpty(); for (const g of G) { g.computeBoundingBox(); box.union(g.boundingBox); }
    const c = box.getCenter(v0), a = Math.atan2(c.x, c.z - CZ), sx = Math.sin(a), sz = Math.cos(a), m = over(G[0]);
    let far = -1e9; for (const g of G) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (y > 0.525 && y < 0.835) far = Math.max(far, polar(m, x, y, z) - Math.hypot(x, z - CZ)); } }
    if (far > -1) for (const g of G) g.translate(sx * (far + 0.002), 0, sz * (far + 0.002));
  }
}
const v0 = new THREE.Vector3(), box = new THREE.Box3();
const APART = { 14: 15, 15: 14, 6: 7, 7: 6 }; // armoured and unarmoured men, two sets of weapons
const meet = (a, b) => !b.userData.opt || APART[a.userData.opt] !== b.userData.opt;
export { layout };
