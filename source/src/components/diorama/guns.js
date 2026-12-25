// The artillery of the replays, from rope-pulled stone-throwers to the howitzers of 1945: built in
// metres from the real pieces' main dimensions, and which of them stood in each battle.
//
// Every model comes in two parts. `base` stands still (carriage of a gun with a recoiling barrel, frame
// of a trebuchet, earthworks and ammunition by the piece) and `move` is what a shot sets in motion:
//   slide  the barrel runs back in its cradle and returns (from 1897)
//   roll   the whole gun leaps back and is pushed up again by its crew
//   swing  the beam of a trebuchet turns about its axle
import * as THREE from 'three';
import { Kit, C, mirror, STEEL, RUBBER, IRON, WOOD } from './machines.js';

export const GUN_S = 0.0162; // metres to board units (times the figures' own scale)
const BRONZE = C('#77603a'), WICKER = C('#6a5535'), EARTH = C('#6b5637'), STONE = C('#8f8a7c'), ROPE = C('#a08a5c'), BAG = C('#8d8058'), BRASS = C('#a98a45'), GUNMETAL = C('#3c4043');
const m4 = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
/** A barrel turned on the lathe: [radius, z] from breech to muzzle and back down the bore. */
const tube = (k, pts, col, m, seg = 22) => k.add(new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(Math.max(r, 0.001), z)), seg).rotateX(Math.PI / 2), col, m);
/** A beam from a to b. */
function beam(k, a, b, r, col, seg = 8, r2 = r) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r2, r, d.length(), seg);
  return k.add(g, col, new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)));
}
/** A spoked wheel with felloes, iron tyre, nave and dished spokes. */
function wheel(k, r, x, n, col, { tyre = IRON, w = 0.075, z = 0, plates = false } = {}) {
  const s = Math.sign(x);
  k.add(new THREE.TorusGeometry(r - 0.05, 0.045, 8, 36).rotateY(Math.PI / 2).scale(w / 0.075, 1, 1), col, m4(x, r, z)).add(new THREE.CylinderGeometry(r, r, w * 1.08, 36, 1, true).rotateZ(Math.PI / 2), tyre, m4(x, r, z));
  k.cyl('x', r * 0.13, 0.3, col, x, r, z, { seg: 14 }).cyl('x', r * 0.15, 0.04, tyre, x + s * 0.1, r, z, { seg: 14 }).cyl('x', 0.035, 0.42, IRON, x + s * 0.02, r, z, { seg: 8 });
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; beam(k, [x + s * 0.05, r + Math.cos(a) * r * 0.1, z + Math.sin(a) * r * 0.1], [x, r + Math.cos(a) * (r - 0.07), z + Math.sin(a) * (r - 0.07)], 0.032, col, 6, 0.024); }
  if (plates) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; k.box(0.34, 0.05, r * 0.46, IRON, x, r + Math.cos(a) * (r + 0.035), z + Math.sin(a) * (r + 0.035), a); } // Bonagente's wheel girdle
}
const disc = (k, r, x, p, w = 0.2, z = 0) => { k.cyl('x', r, w, RUBBER, x, r, z, { seg: 26 }).cyl('x', r * 0.66, w + 0.02, p, x, r, z, { seg: 22 }).cyl('x', r * 0.2, w + 0.08, STEEL, x, r, z, { seg: 10 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; k.cyl('x', 0.035, w + 0.035, IRON, x, r + Math.cos(a) * r * 0.44, z + Math.sin(a) * r * 0.44, { seg: 6 }); } };
/** Roundshot stacked beside the piece. */
function pile(k, x, z, r, col, n = 3) { for (let l = 0; l < n; l++) for (let i = 0; i < n - l; i++) for (let j = 0; j < n - l; j++) k.add(new THREE.IcosahedronGeometry(r, 1), col, m4(x + (i - (n - l - 1) / 2) * r * 2, r + l * r * 1.42, z + (j - (n - l - 1) / 2) * r * 2)); }
const bucket = (k, x, z) => k.cyl('y', 0.15, 0.3, WOOD, x, 0.15, z, { r2: 0.17, seg: 12 }).cyl('y', 0.176, 0.03, IRON, x, 0.24, z, { seg: 12 });
/** Fixed rounds or shells standing in rows, and a crate. */
function shells(k, x, z, r, l, n = 6, brass = true) { for (let i = 0; i < n; i++) { const X = x + (i % 3) * r * 2.5, Z = z + Math.floor(i / 3) * r * 2.6; if (brass) k.cyl('y', r, l * 0.62, BRASS, X, l * 0.31, Z, { seg: 10 }); else k.cyl('y', r, l * 0.62, GUNMETAL, X, l * 0.31, Z, { seg: 10 }); k.cyl('y', r * 0.95, l * 0.38, GUNMETAL, X, l * 0.81, Z, { r2: r * 0.15, seg: 10 }); } k.box(0.9, 0.34, 0.42, WOOD, x + r * 2.5, 0.17, z - 0.6).box(0.92, 0.03, 0.06, IRON, x + r * 2.5, 0.2, z - 0.38); }
/** Gabions: baskets of earth either side of the embrasure, fascines on top. */
function gabions(k, z, gap = 0.85, half = 2.35, h = 1.05) {
  mirror((s) => { for (let x = gap + 0.38; x <= half + 0.01; x += 0.76) {
    k.cyl('y', 0.35, h, WICKER, s * x, h / 2, z, { r2: 0.38, seg: 14 }).cyl('y', 0.33, 0.04, EARTH, s * x, h + 0.01, z, { seg: 12 });
    for (let i = 0; i < 6; i++) k.add(new THREE.TorusGeometry(0.37 + (i / 6) * 0.025, 0.022, 4, 16).rotateX(Math.PI / 2), i % 2 ? WICKER : WOOD, m4(s * x, 0.1 + i * h * 0.17, z));
  }
  const w = half - gap; k.side([[-1.2, 0], [-0.3, h * 0.95], [0.3, h * 0.8], [1.5, 0]].map(([a, b]) => [z + 0.62 + a * 0.75, b * 0.86]), w + 0.1, EARTH, s * (gap + w / 2)); for (const dz of [-0.13, 0.12]) k.cyl('x', 0.13, w, WICKER, s * (gap + w / 2), h + 0.13, z + dz, { seg: 8 }); });
}
/** Sandbags of the two World Wars round the front of the pit. */
function sandbags(k, z, gap = 1.25, half = 2.4, rows = 3) {
  mirror((s) => { for (let r = 0; r < rows; r++) for (let x = gap + (r % 2) * 0.22; x < half; x += 0.46) k.add(new THREE.IcosahedronGeometry(0.25, 1).scale(1, 0.46, 0.62), BAG, m4(s * (x + 0.23), 0.1 + r * 0.19, z - r * 0.03, 0, ((x * 7 + r) % 1) * 0.3 - 0.15)); });
}
const out = (k, o = {}) => k.done(GUN_S * (o.k || 1), { mud: o.mud ?? 0.3, dust: o.dust, camo: o.camo || 0 });

// ---------------------------------------------------------------- stone-throwers
/** A trebuchet on two braced trestles. pull: worked by men on ropes (China, the steppe); else by a counterweight. */
function trebuchet(pull) {
  const b = new Kit(), a = new Kit(), H = pull ? 3.1 : 5.2, W = pull ? 0.8 : 1.25, L = pull ? 4.1 : 7.4, sh = pull ? 1.5 : 1.9, r = pull ? 0.075 : 0.15;
  mirror((s) => {
    const foot = pull ? 1.25 : 2.7; beam(b, [s * W * 1.25, 0.05, foot], [s * W, H + 0.12, 0], r, WOOD); beam(b, [s * W * 1.25, 0.05, -foot], [s * W, H + 0.12, 0], r, WOOD);
    beam(b, [s * W * 1.25, 0.14, -foot - 0.4], [s * W * 1.25, 0.14, foot + 0.4], r * 1.2, WOOD); beam(b, [s * W * 1.13, H * 0.45, -foot * 0.56], [s * W * 1.13, H * 0.45, foot * 0.56], r * 0.8, WOOD);
    if (!pull) { beam(b, [s * W * 1.25, 0.1, 0], [s * W, H, 0], r, WOOD); beam(b, [s * (W + 1.5), 0.08, 0], [s * W * 1.02, H * 0.7, 0], r * 0.8, WOOD); for (const z of [-0.7, 0.7]) beam(b, [s * W * 1.18, 0.2, z * 3], [s * W * 1.08, H * 0.62, z * 0.4], r * 0.6, WOOD); }
    b.cyl('x', r * 1.9, 0.1, IRON, s * W * 1.06, H, 0, { seg: 12 });
  });
  for (const z of pull ? [-1.25, 1.25] : [-2.7, -1.2, 1.4, 2.7]) beam(b, [-W * 1.5, 0.16, z], [W * 1.5, 0.16, z], r, WOOD);
  if (!pull) { b.box(0.5, 0.05, 6.4, WOOD, 0, 0.3, -2.6); b.cyl('x', 0.16, W * 2.3, WOOD, 0, 0.75, -2.9, { seg: 12 }); mirror((s) => { for (let i = 0; i < 4; i++) { const t = (i / 4) * Math.PI; beam(b, [s * W * 1.05, 0.75 - Math.cos(t) * 0.7, -2.9 - Math.sin(t) * 0.7], [s * W * 1.05, 0.75 + Math.cos(t) * 0.7, -2.9 + Math.sin(t) * 0.7], 0.035, WOOD, 6); } }); }
  pile(b, W * 1.9 + 0.5, -2.2, pull ? 0.14 : 0.26, STONE, pull ? 3 : 2);
  // The beam, about its axle: +z the short arm, −z the long one with the sling.
  a.cyl('x', r * 1.1, W * 2.2, WOOD, 0, 0, 0, { seg: 12 }); beam(a, [0, 0, sh], [0, 0, -L], r * 1.5, WOOD, 8, r * 0.7); for (let i = 0; i < 9; i++) a.cyl('z', r * 1.6 - i * r * 0.07, 0.09, ROPE, 0, 0, sh * 0.8 - i * (L / 9), { seg: 8 });
  const h = new Kit(), rest = -Math.asin((H - 0.55) / L), lie = (y, z) => [H + y * Math.cos(rest) - z * Math.sin(rest), y * Math.sin(rest) + z * Math.cos(rest)];
  if (pull) { a.cyl('x', 0.06, 1.7, WOOD, 0, 0, sh, { seg: 8 }); for (let i = 0; i < 6; i++) h.cyl('y', 0.026, 1, ROPE, -0.8 + i * 0.32, 0.5, 0, { seg: 5 }); } // hauling ropes, one metre long and stretched to the men's hands
  else { a.box(1.7, 1.5, 1.5, WOOD, 0, -0.25, sh + 0.2).box(1.6, 0.05, 1.4, EARTH, 0, 0.52, sh + 0.2); for (const y of [-0.8, -0.2, 0.35]) a.box(1.76, 0.09, 1.56, IRON, 0, y, sh + 0.2); } // box of earth and stones
  mirror((s) => beam(a, [s * 0.03, 0, -L], [s * 0.1, pull ? -0.1 : -0.3, -L + (pull ? 1.3 : 2.6)], 0.014, ROPE, 4)); { const [y, z] = lie(pull ? -0.1 : -0.3, -L + (pull ? 1.4 : 2.7)); b.add(new THREE.IcosahedronGeometry(pull ? 0.13 : 0.25, 1), STONE, m4(0, Math.max(y, pull ? 0.2 : 0.55), z)); } // the next stone, in its trough
  const k = pull ? 0.9 : 0.62;
  return { base: out(b, { k }), move: out(a, { k, mud: 0 }), kind: 'swing', pivot: [0, H * k, 0], rest, end: 1.72, tip: L * k, short: sh * k, hands: [1.25, 2.45], ...(pull ? { rope: out(h, { k: 1, mud: 0 }) } : {}), crew: pull ? 'haul' : 'treb', n: pull ? 4 : 2, dx: pull ? 0.074 : 0.125, l: 3, w: 1.6 };
}

// ---------------------------------------------------------------- black powder
/** The hooped iron bombard on its timber bed (Mons Meg, the great guns of 1453 were cast but of this build and larger). */
function bombard({ bronze = false, k = 1, gab = true } = {}) {
  const b = new Kit(), g = new Kit(), col = bronze ? BRONZE : IRON, at = m4(0, 0.7, 0, -0.08);
  tube(g, [[0, -1.9], [0.24, -1.9], [0.27, -1.84], [0.24, -1.75], [0.24, -0.62], [0.29, -0.56], [0.44, -0.5], [0.43, 1.35], [0.48, 1.42], [0.48, 1.55], [0.33, 1.55], [0.32, 0.4], [0, 0.4]], col, at, 28);
  for (let i = 0; i < (bronze ? 5 : 12); i++) g.add(new THREE.TorusGeometry(0.435, 0.03, 6, 26), col, m4(0, 0.7, 0, -0.08).multiply(m4(0, 0, -0.4 + i * (bronze ? 0.42 : 0.155)))); for (let i = 0; i < 4; i++) g.add(new THREE.TorusGeometry(0.245, 0.024, 6, 20), col, m4(0, 0.7, 0, -0.08).multiply(m4(0, 0, -1.6 + i * 0.3)));
  mirror((s) => { b.box(0.3, 0.5, 4.0, WOOD, s * 0.44, 0.3, -0.2).box(0.1, 0.1, 4.1, IRON, s * 0.6, 0.45, -0.2); for (const z of [-2.0, -1.0, 0.2, 1.3]) beam(b, [s * 0.7, 0, z], [s * 0.58, 1.0, z], 0.075, WOOD); });
  for (const z of [-1.9, -0.9, 0.1, 1.1]) b.box(1.7, 0.18, 0.3, WOOD, 0, 0.1, z); b.box(1.2, 0.75, 0.32, WOOD, 0, 0.55, -2.15); mirror((s) => beam(b, [s * 0.4, 0.05, -3.2], [s * 0.4, 0.75, -2.3], 0.09, WOOD));
  pile(b, 1.55, -1.3, 0.3, STONE, 2); if (gab) gabions(b, 1.75, 0.75, 2.1, 1.1);
  return { base: out(b, { k }), move: out(g, { k, mud: 0.1 }), kind: 'roll', run: 0.22, muzzle: [0, 0.83 * k, 1.6 * k], crew: 'load', n: 3, dx: 0.0825, l: 2.4 * k, w: 1.3 * k };
}
/** Burgundian and other field guns of the 1470s: hooped iron barrel in a trough, raised between two pierced arcs. */
function serpentine() {
  const g = new Kit(), b = new Kit(), e = -0.09, at = m4(0, 0.86, 0.15, e);
  tube(g, [[0, -0.95], [0.11, -0.95], [0.12, -0.3], [0.1, 1.45], [0.13, 1.5], [0.13, 1.58], [0.06, 1.58], [0.055, 0.8], [0, 0.8]], IRON, at); for (let i = 0; i < 11; i++) g.add(new THREE.TorusGeometry(0.115 - i * 0.0012, 0.018, 5, 18), IRON, m4(0, 0.86, 0.15, e).multiply(m4(0, 0, -0.8 + i * 0.21)));
  g.box(0.3, 0.17, 2.2, WOOD, 0, 0.72, -0.1, e); mirror((s) => { wheel(g, 0.62, s * 0.68, 10, WOOD); g.box(0.09, 0.16, 2.1, WOOD, s * 0.24, 0.42, -1.05, -0.2); const P = []; for (let i = 0; i <= 6; i++) { const t = i / 6; P.push([-1.05 - t * 0.12, 0.45 + t * 0.85]); } g.side([...P, ...P.map(([z, y]) => [z - 0.13, y]).reverse()], 0.06, WOOD, s * 0.24); for (let i = 1; i < 6; i++) g.cyl('x', 0.025, 0.07, IRON, s * 0.25, 0.45 + i * 0.14, -1.16 - i * 0.02, { seg: 6 }); });
  g.cyl('x', 0.055, 1.3, WOOD, 0, 0.62, 0, { seg: 10 }).cyl('x', 0.03, 0.66, IRON, 0, 0.72, -1.14, { seg: 6 }); pile(b, 1.35, -1.2, 0.075, STONE); bucket(b, -1.2, 0.5);
  return { base: out(b), move: out(g), kind: 'roll', run: 0.7, muzzle: [0, 1.0, 1.7], crew: 'load', n: 4, dx: 0.066, l: 2.1, w: 1.0 };
}
/**
 * Muzzle-loading cannon on a two-wheeled carriage, 1490s to 1870. L: barrel length, cal: bore radius,
 * r: wheel, wood: carriage paint, met: barrel; heavy: thick cheeks with iron straps; works: 'gabions';
 * chain: guns linked wheel to wheel (Chaldiran, Mohács).
 */
function cannon({ L = 2.1, cal = 0.06, r = 0.72, wood = WOOD, met = BRONZE, heavy = false, works = null, chain = false, e = 0.06, spokes = 12, dx = 0.0682, n = 4, block = false }) {
  const g = new Kit(), b = new Kit(), y = r * 1.42, w = cal * 2.35, X = r + 0.05, z0 = 0.18, at = m4(0, y, z0, -e), q = L / 2.1;
  tube(g, [[0, -0.98 * q], [cal * 0.7, -0.97 * q], [cal, -0.92 * q], [cal * 0.55, -0.85 * q], [w * 1.04, -0.8 * q], [w * 1.12, -0.74 * q], [w, -0.68 * q], [w * 0.95, -0.2 * q], [w * 1.03, -0.17 * q], [w * 0.97, -0.13 * q], [w * 0.9, 0.05 * q], [w * 0.93, 0.08 * q], [w * 0.68, 0.98 * q], [w * 0.8, 1.03 * q], [w * 0.92, 1.09 * q], [w * 0.8, 1.12 * q], [cal, 1.12 * q], [cal * 0.95, 0.6 * q], [0, 0.6 * q]], met, at, 26);
  g.cyl('x', w * 0.42, w * 3.6, met, 0, y, z0, { seg: 14 }); if (met === BRONZE) mirror((s) => g.add(new THREE.TorusGeometry(0.055, 0.014, 6, 14).rotateY(Math.PI / 2), met, m4(s * w * 0.4, y, z0, -e).multiply(m4(0, w * 0.98, -0.05)))); // dolphins
  const t = heavy ? 0.13 : 0.085, tl = heavy ? -2.55 : -2.15, cx = w * 1.28 + t / 2;
  if (block) { mirror((s) => g.side([[0.5, y - 0.2], [0.42, y + 0.05], [-0.1, y + 0.03], [-0.75, y - 0.3], [-0.6, y - 0.5]], t, wood, s * cx)); g.box(0.24, 0.26, 2.1, wood, 0, 0.46, -1.25, -0.3); }
  else mirror((s) => { g.side([[0.55, y - 0.26], [0.48, y + 0.04], [-0.12, y + 0.03], [-0.75, y - 0.28], [tl + 0.05, 0.2], [tl, 0.02], [tl + 0.4, 0.05], [-0.45, y - 0.52]], t, wood, s * cx); if (heavy) for (const [z, yy, h] of [[0.3, y - 0.1, 0.36], [-0.4, y - 0.28, 0.42], [-1.2, y - 0.62, 0.4], [-1.95, 0.24, 0.34]]) g.box(t + 0.03, h, 0.06, IRON, s * cx, yy, z, 0.35); });
  for (const [z, yy] of [[-0.55, y - 0.36], [-1.35, y * 0.42], [tl + 0.22, 0.13]]) g.box(cx * 2, 0.11, 0.16, wood, 0, yy, z); g.cyl('y', 0.028, 0.42, IRON, 0, y - 0.32, z0 - 0.78 * q, { seg: 8 }); // elevating screw or quoin
  g.box(cx * 2, 0.15, 0.17, wood, 0, r, 0).cyl('x', 0.05, X * 2, IRON, 0, r, 0, { seg: 10 }); mirror((s) => { wheel(g, r, s * X, spokes, wood, { w: heavy ? 0.1 : 0.075 }); beam(g, [s * cx * 1.25, y - 0.38, -0.3], [s * cx * 1.25, 0.34, -1.75], 0.022, WOOD, 6); g.cyl('x', 0.055, 0.05, IRON, s * (cx + t / 2), y, z0, { seg: 10 }); });
  g.add(new THREE.TorusGeometry(0.07, 0.018, 6, 14), IRON, m4(0, 0.12, tl - 0.05));
  if (heavy) { pile(b, X + 0.75, -1.5, cal * 0.95, IRON, 3); bucket(b, -X - 0.5, 0.65); } else { b.box(0.85, 0.38, 0.42, wood, X + 0.62, 0.22, -2.3).box(0.87, 0.05, 0.44, IRON, X + 0.62, 0.43, -2.3); bucket(b, -X - 0.4, 0.5); pile(b, X + 0.55, -1.65, cal * 0.95, IRON, 3); }
  if (works) gabions(b, L * 0.55, 0.72, dx / GUN_S / 2 + 0.05, y * 0.92);
  if (chain) for (const s of [-1, 1]) { const D = dx / GUN_S / 2 - X; for (let i = 0; i < 9; i++) { const t2 = i / 9, yy = r - 0.42 * (1 - (1 - t2) ** 2); b.add(new THREE.TorusGeometry(0.06, 0.017, 5, 10), IRON, m4(s * (X + 0.1 + D * t2), yy, 0, i % 2 ? Math.PI / 2 : 0, 0, s * 0.35 * (1 - t2))); } }
  return { base: out(b), move: out(g), kind: 'roll', run: works || chain ? 0.55 : heavy ? 0.9 : 1.25, muzzle: [0, y + Math.sin(e) * 1.12 * q, z0 + 1.12 * q], crew: 'load', n, dx, l: -tl, w: X };
}
/** Naval guns landed for a siege, on four-trucked garrison carriages behind gabions (Sevastopol). */
function truckGun() {
  const g = new Kit(), b = new Kit(), y = 0.86, at = m4(0, y, 0.1, -0.05);
  tube(g, [[0, -1.5], [0.06, -1.48], [0.09, -1.42], [0.05, -1.36], [0.27, -1.3], [0.29, -1.2], [0.27, -0.5], [0.24, 0], [0.17, 1.35], [0.22, 1.46], [0.19, 1.52], [0.085, 1.52], [0.08, 0.8], [0, 0.8]], IRON, at, 26); g.cyl('x', 0.09, 0.95, IRON, 0, y, 0.1, { seg: 14 });
  mirror((s) => { g.side([[0.62, 0.28], [0.6, 0.86], [0.05, 0.86], [-0.2, 0.7], [-0.45, 0.7], [-0.7, 0.52], [-1.0, 0.52], [-1.25, 0.28]], 0.15, WOOD, s * 0.4); for (const z of [0.4, -0.95]) g.cyl('x', 0.22, 0.14, WOOD, s * 0.62, 0.22, z, { seg: 20 }).cyl('x', 0.05, 0.2, IRON, s * 0.64, 0.22, z, { seg: 8 }); }); for (const z of [0.4, -0.95]) g.box(1.3, 0.16, 0.18, WOOD, 0, 0.24, z); g.box(0.3, 0.14, 0.6, WOOD, 0, 0.5, -1.05);
  for (let i = 0; i < 9; i++) b.box(2.1, 0.07, 0.36, WOOD, 0, 0.0, 0.9 - i * 0.38); pile(b, 1.45, -1.3, 0.083, IRON, 4); bucket(b, -1.3, 0.5); gabions(b, 1.55, 0.55, 2.35, 1.15);
  return { base: out(b), move: out(g), kind: 'roll', run: 1.0, muzzle: [0, 0.94, 1.66], crew: 'load', n: 4, dx: 0.0748, l: 1.6, w: 0.9 };
}
/** A squat bronze or iron mortar on its bed. */
function mortar(met = BRONZE, works = true) {
  const g = new Kit(), b = new Kit(), at = m4(0, 0.6, 0.0, -0.78);
  tube(g, [[0, -0.42], [0.2, -0.42], [0.22, -0.05], [0.33, 0.02], [0.32, 0.62], [0.36, 0.68], [0.35, 0.78], [0.19, 0.78], [0.18, 0.2], [0, 0.1]], met, at, 26); g.cyl('x', 0.12, 1.05, met, 0, 0.48, -0.1, { seg: 14 });
  mirror((s) => g.side([[0.85, 0.05], [0.75, 0.42], [0.25, 0.68], [-0.45, 0.68], [-0.95, 0.4], [-1.0, 0.05]], 0.18, WOOD, s * 0.45)); g.box(0.74, 0.3, 1.6, WOOD, 0, 0.2, -0.05); for (let i = 0; i < 6; i++) b.box(1.9, 0.06, 0.36, WOOD, 0, 0, 1 - i * 0.4);
  pile(b, 1.4, -0.9, 0.17, IRON, 2); if (works) gabions(b, 1.6, 0.0, 2.35, 0.95);
  return { base: out(b), move: out(g), kind: 'roll', run: 0.12, muzzle: [0, 1.15, 0.6], high: true, crew: 'load', n: 4, dx: 0.0748, l: 1.1, w: 0.8 };
}
/** Breech-loaders on rigid carriages, 1860s to the 1880s types still in siege parks in 1916. */
function breech({ L = 2.0, cal = 0.045, r = 0.76, wood, siege = false, e = 0.1, met = GUNMETAL }) {
  const g = new Kit(wood), b = new Kit(), y = siege ? 1.72 : r * 1.4, X = siege ? 0.85 : 0.78, w = cal * 2.1, at = m4(0, y, 0.1, -e), R = L * 0.38, F = L * 0.62;
  tube(g, [[0, -R], [w * 1.05, -R], [w * 1.12, -R * 0.96], [w * 1.12, -R * 0.25], [w * 0.98, -R * 0.2], [w * 0.95, F * 0.2], [w * 0.8, F * 0.24], [w * 0.62, F * 0.97], [w * 0.7, F], [cal, F], [cal * 0.9, F * 0.6], [0, F * 0.6]], met, at, 24); g.box(w * 2.3, w * 2.3, w * 1.9, met, 0, y + Math.sin(-e) * R * 0.8, 0.1 - R * 0.8, -e).box(w * 3.6, w * 0.8, w * 0.8, STEEL, w * 0.6, y - Math.sin(e) * R * 0.8, 0.1 - R * 0.8, -e); g.cyl('x', w * 0.45, 0.6, met, 0, y, 0.1, { seg: 12 });
  if (siege) mirror((s) => { g.side([[0.55, 0.75], [0.35, y - 0.05], [0.2, y + 0.1], [-0.05, y + 0.08], [-0.3, y - 0.35], [-3.0, 0.3], [-3.15, 0.02], [-2.6, 0.02], [-0.5, 0.85]], 0.06, wood, s * 0.3); wheel(g, r, s * X, 12, wood, { w: 0.13, plates: true }); });
  else mirror((s) => { g.side([[0.45, y - 0.22], [0.38, y + 0.03], [-0.1, y + 0.02], [-0.7, y - 0.3], [-2.1, 0.18], [-2.12, 0.02], [-1.75, 0.04], [-0.45, y - 0.5]], 0.07, wood, s * 0.2); wheel(g, r, s * X, 12, wood); g.box(0.26, 0.24, 0.4, wood, s * 0.5, r + 0.16, 0.02); }); // axle seats
  g.cyl('x', 0.055, X * 2, IRON, 0, r, 0, { seg: 10 }).box(0.5, 0.12, 0.25, wood, 0, siege ? 0.3 : 0.18, siege ? -2.8 : -1.9).cyl('y', 0.035, 0.6, IRON, 0, y - 0.35, -0.5, { seg: 8 }); shells(b, X + 0.5, -1.7, siege ? 0.08 : 0.045, siege ? 0.5 : 0.24, 6, false); bucket(b, -X - 0.45, -0.3);
  if (siege) { for (let i = 0; i < 9; i++) b.box(2.4, 0.07, 0.4, WOOD, 0, 0, 0.8 - i * 0.44); sandbags(b, 1.5, 0.7, 2.6, 4); }
  return { base: out(b), move: out(g, { mud: 0.35 }), kind: 'roll', run: siege ? 0.8 : 1.1, muzzle: [0, y + Math.sin(e) * F, 0.1 + F], crew: 'breech', n: siege ? 3 : 4, dx: siege ? 0.082 : 0.062, l: siege ? 3.2 : 2.2, w: X };
}

// ---------------------------------------------------------------- recoiling barrels
/**
 * Guns and howitzers from the French 75 on. L barrel from breech to muzzle, cal bore radius, y trunnion
 * height, r wheel, tyres 'wood' | 'rubber', trail 'box' | 'pole' | 'split', tl its length, shield width
 * (0: none), recup 'under' | 'over' | 'both', brake: muzzle brake, plates: girdle on the wheels.
 */
function quick({ L, cal, y = 1.0, r = 0.66, X = 0.76, tyres = 'wood', trail = 'box', tl = 2.4, shield = 1.45, sh = 1.55, recup = 'under', brake = 0, e = 0.16, p, k = 1, camo = 0, dust = false, plates = false, horns = false, platform = 0, pit = true, n = 4, dx = 0.0704, brass = true, seg = 24 }) {
  const paint = C(p), b = new Kit(paint), g = new Kit(paint), at = m4(0, y, 0.05, -e), w = cal * 1.75, R = Math.min(L * 0.3, 1.15), F = L - R, on = (z, h = 0) => [y + Math.sin(e) * z + Math.cos(e) * h, 0.05 + Math.cos(e) * z - Math.sin(e) * h];
  tube(g, [[0, -R], [w, -R], [w, -R * 0.1], [w * 0.92, 0], [w * 0.88, F * 0.35], [w * 0.74, F * 0.38], [w * 0.62, F * 0.95], [w * 0.7, F * 0.965], [w * 0.7, F], [cal, F], [cal * 0.9, F * 0.7], [0, F * 0.7]], paint, at, seg);
  { const [by, bz] = on(-R - 0.02); g.box(w * 2.5, w * 2.5, w * 2.2, STEEL, 0, by, bz, -e).box(w * 0.5, w * 1.1, 0.05, IRON, w * 1.5, by, bz, -e); } // breech ring and block
  if (brake) { const [a, z] = on(F + brake / 2 - 0.02); g.cyl('z', w * 1.02, brake, paint, 0, a, z, { pitch: -e }).cyl('z', w * 1.06, brake * 0.18, IRON, 0, a, z, { pitch: -e }); }
  const cl = Math.min(F * 0.62, 2.6), tubes = recup === 'both' ? [-1, 1] : recup === 'over' ? [1] : [-1];
  for (const s of tubes) { const [a, z] = on(cl / 2 - 0.35, s * (w * 1.05 + 0.075)); b.cyl('z', 0.075 + cal * 0.25, cl + 0.5, paint, 0, a, z, { pitch: -e }).cyl('z', 0.05, cl + 0.6, STEEL, 0, a, z, { pitch: -e }); }
  { const [a, z] = on(0.1, -w * 0.5); b.box(w * 2.7, w * 1.5, Math.min(cl, 1.1), paint, 0, a, z, -e); } mirror((s) => { b.side([[0.3, y - 0.5], [0.22, y + 0.06], [-0.18, y + 0.06], [-0.4, y - 0.5]], 0.05, paint, s * (w * 1.35 + 0.05)); b.cyl('x', 0.06, 0.1, STEEL, s * (w * 1.35 + 0.1), y, 0.05, { seg: 12 }); });
  b.cyl('x', 0.055, X * 2, paint, 0, r, 0, { seg: 10 }).box(0.62, 0.2, 0.55, paint, 0, Math.min(r + 0.06, y - 0.42), -0.05);
  mirror((s) => {
    if (tyres === 'wood') wheel(b, r, s * X, 12, paint, { w: 0.075 + cal * 0.4, plates }); else { disc(b, r, s * X, paint, tyres === 'twin' ? 0.42 : 0.2); }
    if (trail === 'split') { beam(b, [s * 0.3, r, -0.2], [s * (0.55 + tl * 0.24), 0.16, -tl], 0.1, paint, 8, 0.075); b.box(0.34, 0.42, 0.07, STEEL, s * (0.57 + tl * 0.24), 0.13, -tl - 0.04, 0.35); }
    if (trail === 'box') b.side([[-0.1, r + 0.1], [-0.15, r - 0.18], [-tl + 0.1, 0.08], [-tl, 0.3]], 0.05, paint, s * 0.21);
    if (horns) beam(b, [s * 0.33, y - 0.35, 0.3], [s * 0.36, y + 1.25, 0.62], 0.085, paint); // the 5.5-inch gun's balancing springs
    b.cyl('x', 0.13, 0.025, STEEL, s * (w * 1.35 + 0.16), y - 0.22, -0.32, { seg: 16 });
  });
  if (trail === 'box') { b.box(0.44, 0.04, tl - 0.4, paint, 0, r * 0.72 + 0.02, -tl / 2 - 0.05, -Math.atan2(r - 0.26, tl - 0.2)).box(0.5, 0.34, 0.08, STEEL, 0, 0.1, -tl - 0.04, 0.3); }
  if (trail === 'pole') { beam(b, [0, r, -0.1], [0, 0.18, -tl], 0.095, paint, 12); b.box(0.42, 0.36, 0.07, STEEL, 0, 0.12, -tl - 0.04, 0.3); }
  if (shield) { // two leaves with a slot for the barrel, the top edge folded back, rivets
    const h = sh - 0.42, hw = (shield - w * 3) / 2; mirror((s) => { const x = s * (w * 1.5 + hw / 2); b.box(hw, h, 0.02, paint, x, 0.42 + h / 2, 0.42, -0.1).box(hw * 0.98, 0.2, 0.02, paint, x, sh + 0.06, 0.31, -0.75).box(hw * 0.9, 0.3, 0.02, paint, x, 0.27, 0.46, 0.18); beam(b, [s * (w * 1.5 + hw * 0.7), sh * 0.85, 0.36], [s * 0.3, r + 0.1, -0.12], 0.018, STEEL, 5); for (let i = 0; i < 5; i++) b.cyl('z', 0.018, 0.03, STEEL, x + (i / 4 - 0.5) * hw * 0.85, sh - 0.06, 0.38, { seg: 5 }); }); b.box(w * 3.02, Math.max(0.05, sh - y - w * 2.4), 0.02, paint, 0, sh - Math.max(0.05, sh - y - w * 2.4) / 2, 0.37, -0.1);
  }
  if (platform) { b.cyl('y', platform, 0.05, paint, 0, 0.03, -0.25, { seg: 28 }).cyl('y', platform * 0.86, 0.06, IRON, 0, 0.03, -0.25, { seg: 28 }); }
  shells(b, X + 0.45, -tl * 0.62, cal * 1.05, cal * 9.5, 6, brass); if (pit) sandbags(b, 1.15 + (plates ? 0.5 : 0), X + 0.35, dx / GUN_S / 2 / k, 3);
  return { base: out(b, { k, camo, dust, mud: 0.4 }), move: out(g, { k, camo, dust, mud: 0.1 }), kind: 'slide', run: Math.min(1.1, 0.35 + L * 0.2) * k, e, muzzle: [0, (y + Math.sin(e) * (F + brake)) * k, (0.05 + Math.cos(e) * (F + brake)) * k], crew: 'breech', n, dx, l: tl * k, w: X * k };
}
/** Skoda 30.5 cm M.11: a stub barrel in a deep cradle on a flat bed plate, fired steeply. */
function skoda() {
  const paint = C('#5f6650'), b = new Kit(paint), g = new Kit(paint), y = 1.75, e = 0.95, at = m4(0, y, -0.1, -e);
  tube(g, [[0, -0.95], [0.36, -0.95], [0.38, -0.2], [0.33, 0.3], [0.29, 1.85], [0.31, 1.95], [0.153, 1.95], [0.15, 0.8], [0, 0.8]], paint, at, 30); g.box(0.86, 0.8, 0.5, STEEL, 0, y - Math.sin(e) * 0.95, -0.1 - Math.cos(e) * 0.95, -e);
  mirror((s) => { b.side([[1.5, 0.3], [1.1, 0.9], [0.35, 1.95], [-0.5, 1.95], [-1.35, 0.95], [-1.9, 0.3]], 0.1, paint, s * 0.62); b.cyl('x', 0.17, 0.2, STEEL, s * 0.72, y, -0.1, { seg: 16 }).cyl('x', 0.26, 0.04, STEEL, s * 0.86, 1.1, -0.7, { seg: 18 }); for (const h of [0.4]) { const a = at.clone().multiply(m4(s * 0.24, h, 0.35)); b.add(new THREE.CylinderGeometry(0.09, 0.09, 1.9, 14).rotateX(Math.PI / 2), paint, a); } });
  b.box(2.5, 0.3, 4.2, paint, 0, 0.15, -0.2).box(1.25, 0.25, 2.6, STEEL, 0, 0.38, -0.2); for (let i = 0; i < 5; i++) b.box(3.0, 0.1, 0.24, WOOD, 0, 0.03, 1.8 - i * 0.95); shells(b, 1.75, -1.4, 0.152, 1.1, 3, false);
  return { base: out(b, { k: 0.95, mud: 0.4 }), move: out(g, { k: 0.95, mud: 0 }), kind: 'slide', run: 0.45, e, muzzle: [0, 3.1, 1.0], crew: 'breech', n: 2, dx: 0.099, l: 2.2, w: 1.5 };
}
/** 8.8 cm Flak 18 of the Condor Legion: cruciform mount, long barrel on a pedestal. */
function flak88(p, camo, dust) {
  const paint = C(p), b = new Kit(paint), g = new Kit(paint), y = 1.6, e = 0.1, at = m4(0, y, -0.2, -e), k = 0.92;
  tube(g, [[0, -0.9], [0.13, -0.9], [0.13, 0.3], [0.1, 0.36], [0.095, 1.9], [0.075, 1.95], [0.06, 3.95], [0.072, 3.97], [0.072, 4.03], [0.044, 4.03], [0.04, 3], [0, 3]], paint, at); g.box(0.36, 0.38, 0.42, STEEL, 0, y - 0.1, -1.15, -e);
  for (const h of [0.2, -0.19]) { const a = at.clone().multiply(m4(0, h, 0.55)); b.add(new THREE.CylinderGeometry(0.075, 0.075, 2.1, 14).rotateX(Math.PI / 2), paint, a); } mirror((s) => { b.side([[0.35, 0.9], [0.25, y + 0.1], [-0.6, y + 0.1], [-0.75, 0.9]], 0.06, paint, s * 0.27); beam(b, [s * 0.36, 0.75, 0.35], [s * 0.36, y - 0.02, 0.95], 0.07, paint); beam(b, [s * 0.2, 0.3, 0], [s * 2.0, 0.24, 0], 0.1, paint); b.cyl('y', 0.17, 0.08, STEEL, s * 1.95, 0.05, 0).cyl('x', 0.16, 0.03, STEEL, s * 0.46, 1.2, -0.5, { seg: 16 }); });
  b.cyl('y', 0.42, 0.62, paint, 0, 0.6, -0.1, { r2: 0.3, seg: 20 }).box(0.3, 0.26, 4.6, paint, 0, 0.27, 0).box(0.8, 0.08, 0.9, paint, 0, 0.95, -0.2); for (const z of [-2.25, 2.25]) b.cyl('y', 0.2, 0.08, STEEL, 0, 0.05, z); shells(b, 1.3, -1.6, 0.05, 0.93, 6);
  return { base: out(b, { k, camo, dust, mud: 0.3 }), move: out(g, { k, camo, dust, mud: 0 }), kind: 'slide', run: 0.95, e, muzzle: [0, (y + 0.4) * k, 3.8 * k], crew: 'breech', n: 3, dx: 0.0902, l: 2.2, w: 1.3 };
}

// ---------------------------------------------------------------- who had what
const FG = '#5b6154', FR = '#6f7f86', KH = '#5b5c3d', RU = '#4c5a36', IT = '#66705a', AH = '#5f6650', DESERT = '#a8946a', DY = '#9a8653', GREY = '#4a4f51';
const blue = C('#48637c'), olive = C('#5c6340'), ochre = C('#a58a4a'), green = C('#56683f'), grey = C('#6d7274'), oak = C('#6b5236'), red = C('#7a4632');
const MODELS = {
  traction: () => trebuchet(true), counterweight: () => trebuchet(false),
  great: () => bombard({ bronze: true, k: 1.3 }), bombard: () => bombard(), serpentine,
  culverin: () => cannon({ L: 2.9, cal: 0.058, r: 0.72, heavy: true, wood: oak, spokes: 10, dx: 0.0726 }),
  falcon: () => cannon({ L: 2.2, cal: 0.042, r: 0.62, wood: oak, spokes: 10 }),
  chained: () => cannon({ L: 1.9, cal: 0.045, r: 0.6, wood: red, spokes: 10, chain: true, dx: 0.066 }),
  siege16: () => cannon({ L: 3.0, cal: 0.085, r: 0.74, heavy: true, wood: oak, spokes: 10, works: true, dx: 0.077 }),
  mortar: () => mortar(BRONZE), mortarIron: () => mortar(IRON),
  gun18: () => cannon({ L: 2.2, cal: 0.055, r: 0.68, wood: oak }), french18: () => cannon({ L: 2.4, cal: 0.06, r: 0.72, wood: red, works: true, dx: 0.077 }), british18: () => cannon({ L: 1.6, cal: 0.04, r: 0.68, wood: grey }), prussian18: () => cannon({ L: 2.0, cal: 0.055, r: 0.68, wood: blue }),
  austrian: () => cannon({ L: 1.75, cal: 0.05, r: 0.66, wood: ochre }), austrianW: () => cannon({ L: 1.75, cal: 0.05, r: 0.66, wood: ochre, works: true, dx: 0.077 }),
  gribeauval: () => cannon({ L: 2.25, cal: 0.06, r: 0.75, wood: olive }), frHow: () => cannon({ L: 1.15, cal: 0.082, r: 0.72, wood: olive, e: 0.14 }),
  russian12: () => cannon({ L: 2.0, cal: 0.06, r: 0.72, wood: green }), russianW: () => cannon({ L: 2.6, cal: 0.075, r: 0.76, heavy: true, wood: green, works: true, dx: 0.077 }),
  ottoman19: () => cannon({ L: 1.9, cal: 0.055, r: 0.72, wood: olive }), truck: truckGun,
  austrian66: () => cannon({ L: 1.7, cal: 0.042, r: 0.68, wood: ochre }), lahitte: () => cannon({ L: 1.65, cal: 0.044, r: 0.7, wood: olive }),
  krupp: () => breech({ L: 1.95, cal: 0.046, wood: blue }), krupp4: () => breech({ L: 1.85, cal: 0.04, wood: blue }),
  siege80: (o) => breech({ L: 3.4, cal: 0.075, r: 0.8, wood: C(o.p), siege: true, e: 0.3 }),
  m1897: (o) => quick({ L: 2.72, cal: 0.0375, y: 0.98, tl: 2.35, p: o.p }), fk96: (o) => quick({ L: 2.08, cal: 0.0385, y: 1.0, r: 0.68, tl: 2.4, p: o.p }), m02: (o) => quick({ L: 2.28, cal: 0.038, y: 1.0, r: 0.66, tl: 2.3, p: o.p }),
  lfh: (o) => quick({ L: 1.62, cal: 0.0525, y: 1.0, r: 0.62, tl: 2.3, e: 0.4, p: o.p }), sfh: (o) => quick({ L: 1.8, cal: 0.075, y: 1.1, r: 0.62, X: 0.8, tl: 2.7, e: 0.5, shield: 1.4, p: o.p, dx: 0.077, n: 3, brass: false }),
  morser21: (o) => quick({ L: 2.55, cal: 0.105, y: 1.45, r: 0.78, X: 0.95, tl: 3.4, e: 0.75, shield: 0, recup: 'over', plates: true, p: o.p, n: 2, dx: 0.1078, brass: false }),
  pdr18: (o) => quick({ L: 2.46, cal: 0.042, y: 1.02, r: 0.7, tl: 2.6, trail: 'pole', recup: 'over', p: o.p }), how6: (o) => quick({ L: 2.2, cal: 0.076, y: 1.2, r: 0.72, X: 0.85, tl: 3.0, e: 0.6, shield: 0, recup: 'both', p: o.p, n: 3, dx: 0.0836, brass: false }),
  skoda, it105: (o) => quick({ L: 2.97, cal: 0.0525, y: 1.1, r: 0.66, trail: 'split', tl: 2.9, p: o.p, dx: 0.0836, n: 3 }), flak88: (o) => flak88(o.p, o.camo, o.dust),
  lefh18: (o) => quick({ ...o, L: 2.94, cal: 0.0525, y: 1.1, r: 0.49, X: 0.85, tyres: 'rubber', trail: 'split', tl: 3.0, recup: 'both', shield: 1.55, sh: 1.5, e: 0.4, dx: 0.0858, n: 3 }),
  sfh18: (o) => quick({ ...o, L: 4.44, cal: 0.075, y: 1.35, r: 0.6, X: 0.95, tyres: 'twin', trail: 'split', tl: 4.0, recup: 'both', shield: 0, e: 0.42, dx: 0.1078, n: 3, brass: false }),
  k18: (o) => quick({ ...o, L: 8.5, cal: 0.0865, y: 1.75, r: 0.62, X: 1.05, tyres: 'twin', trail: 'box', tl: 4.6, recup: 'both', shield: 0, e: 0.32, k: 0.82, dx: 0.121, n: 2, brass: false }), m18: (o) => quick({ ...o, L: 6.5, cal: 0.1055, y: 1.75, r: 0.62, X: 1.05, tyres: 'twin', trail: 'box', tl: 4.6, recup: 'both', shield: 0, e: 0.6, k: 0.82, dx: 0.121, n: 2, brass: false }),
  pdr25: (o) => quick({ ...o, L: 2.47, cal: 0.044, y: 1.13, r: 0.6, X: 0.8, tyres: 'rubber', tl: 2.6, shield: 1.6, sh: 1.5, e: 0.32, platform: 1.15 }), gun55: (o) => quick({ ...o, L: 4.36, cal: 0.07, y: 1.3, r: 0.62, X: 0.95, tyres: 'rubber', trail: 'split', tl: 3.6, shield: 0, horns: true, recup: 'both', e: 0.45, dx: 0.1078, n: 3, brass: false }),
};
/** battle → unit → [model, how many…]; mixed batteries list one model per piece. Typical of the army and date, not a count. */
const OB = {
  'mohi-1241': { cat: ['traction'] }, 'baghdad-1258': { cat: ['traction'] }, 'acre-1291': { eng: ['counterweight'] },
  'constantinople-1453': { bomb: ['great'] }, 'belgrade-1456': { guns: ['bombard'] }, 'otlukbeli-1473': { ogun: ['serpentine'] }, 'grandson-1476': { bart: ['serpentine'] }, 'morat-1476': { bart: ['serpentine'] }, 'nancy-1477': { bart: ['serpentine'] }, 'rhodes-1480': { ogun: ['bombard'] },
  'flodden-1513': { sgun: ['culverin'] }, 'chaldiran-1514': { guns: ['chained'] }, 'marignano-1515': { fgun: ['culverin', 'falcon', 'falcon', 'culverin'] }, 'marj-dabiq-1516': { guns: ['chained'] }, 'ridaniya-1517': { mgun: ['culverin'] }, 'rhodes-1522': { guns: ['siege16', 'siege16', 'mortar', 'siege16'] }, 'pavia-1525': { fart: ['culverin', 'falcon', 'falcon', 'culverin'] }, 'mohacs-1526': { sul: ['chained'] }, 'malta-1565': { ogun: ['siege16'] },
  'la-rochelle-1628': { dike: ['siege16'] }, 'breitenfeld-1631': { iart: ['culverin'] }, 'candia-1669': { ogun: ['siege16', 'mortar', 'siege16', 'mortar'] },
  'fontenoy-1745': { fart: ['french18'] }, 'culloden-1746': { gart: ['british18'] }, 'rossbach-1757': { part: ['prussian18'] }, 'jemappes-1792': { aart: ['austrianW'] },
  'friedland-1807': { sen: ['gribeauval'] }, 'wagram-1809': { battery: ['gribeauval', 'gribeauval', 'frHow', 'gribeauval'] }, 'borodino-1812': { art: ['gribeauval', 'gribeauval', 'frHow', 'gribeauval'] }, 'waterloo-1815': { fart: ['gribeauval', 'gribeauval', 'frHow', 'gribeauval'] },
  'nezib-1839': { oart: ['ottoman19'], eart: ['ottoman19'] }, 'alma-1854': { redoubt: ['russianW'] }, 'sevastopol-1854': { aart: ['truck', 'mortarIron', 'truck', 'mortarIron'] }, 'inkerman-1854': { rart: ['russian12'] }, 'koniggratz-1866': { aC: ['austrian66'] },
  'mars-la-tour-1870': { part: ['krupp', 'krupp4', 'krupp', 'krupp4'], fart: ['lahitte'] }, 'gravelotte-1870': { art: ['krupp', 'krupp4', 'krupp', 'krupp4'] }, 'sedan-1870': { gart: ['krupp', 'krupp4', 'krupp', 'krupp4'] },
  'kumanovo-1912': { sart: ['m1897', KH] }, 'adrianople-1913': { bart: ['siege80', FG] }, 'ardennes-1914': { gart: [['fk96', 'fk96', 'lfh', 'fk96'], FG] }, 'gorlice-tarnow-1915': { gart: [['sfh', 'morser21', 'sfh'], FG] },
  'isonzo-1915': { iart: [['m02', 'siege80', 'm02'], IT], aart: [['skoda', 'lfh', 'lfh'], AH] }, 'erzurum-1916': { rart: [['siege80', 'm02', 'siege80'], RU] }, 'verdun-1916': { gart: [['morser21', 'sfh', 'sfh'], FG], fart: [['m1897', 'm1897', 'siege80'], FR] }, 'somme-1916': { bart: [['pdr18', 'how6', 'pdr18'], KH] },
  'ebro-1938': { nart: [['it105', 'flak88', 'it105'], GREY] }, 'leningrad-1941': { gart: [['sfh18', 'm18', 'sfh18'], GREY] }, 'el-alamein-1942': { guns: [['pdr25', 'gun55', 'pdr25'], DESERT] }, 'anzio-1944': { gart: [['sfh18', 'k18', 'sfh18'], DY] },
};
function byYear(y, nation) {
  if (y < 1320) return ['counterweight']; if (y < 1465) return ['bombard']; if (y < 1495) return ['serpentine']; if (y < 1700) return ['culverin'];
  if (y < 1860) return [nation === 'france' ? 'gribeauval' : nation === 'prussia' ? 'prussian18' : nation === 'austria' ? 'austrian' : nation === 'russia' ? 'russian12' : nation === 'britain' ? 'british18' : 'gun18'];
  if (y < 1898) return [nation === 'france' ? 'lahitte' : 'krupp'];
  const p = nation === 'germany' ? (y >= 1943 ? DY : y >= 1936 ? GREY : FG) : nation === 'france' ? FR : nation === 'russia' || nation === 'ussr' ? RU : KH;
  return [y >= 1936 ? (nation === 'germany' ? 'lefh18' : nation === 'britain' ? 'pdr25' : 'm02') : nation === 'germany' ? 'fk96' : nation === 'britain' ? 'pdr18' : nation === 'france' ? 'm1897' : 'm02', p];
}
/** A unit's battery: the models in the order they stand, and their paint. */
export function batteryOf(battle, unit, nation) {
  const o = OB[battle.id]?.[unit] || byYear(battle.year, nation), last = o[o.length - 1], p = typeof last === 'string' && last[0] === '#' ? last : null;
  return { models: (Array.isArray(o[0]) ? o[0] : p ? o.slice(0, -1) : o), p };
}
const made = new Map();
export function gunModel(model, p, year, sand) {
  const key = `${model}|${p}|${year >= 1943}|${sand}`;
  if (!made.has(key)) made.set(key, { ...MODELS[model]({ p, camo: year >= 1943 && p === DY ? 1 : 0, dust: sand }), model });
  const m = made.get(key); return { ...m, base: m.base.clone(), move: m.move.clone(), ...(m.rope ? { rope: m.rope.clone() } : {}) };
}
/** Stations of the gun's detachment in metres from the piece: [x, z, turn, role]. */
export function detachment(g) {
  const w = g.w + 0.55, l = g.l, f = g.muzzle ? g.muzzle[2] : 0;
  if (g.crew === 'haul') return [[-0.95, 2.3, Math.PI, 'haul'], [-0.3, 2.5, Math.PI, 'haul'], [0.35, 2.4, Math.PI, 'haul'], [1.0, 2.3, Math.PI, 'haul'], [-0.6, 3.2, Math.PI, 'haul'], [0.55, 3.3, Math.PI, 'haul'], [0.7, -2.9, 0, 'aid']];
  if (g.crew === 'treb') return [[-2.6, -2.2, 1.1, 'aid'], [2.7, -2.7, -1.2, 'aid'], [-1.6, -4.2, 0.3, 'aid'], [1.5, -4.6, -0.2, 'aid'], [-2.7, 0.8, 0.9, 'aid'], [3.1, 0.4, -0.9, 'aid']];
  if (g.crew === 'load') return [[-w, Math.min(f, 1.0) * 0.8, 0.5, 'ram'], [w, 0.4, -0.6, 'aid'], [-w, -1.0, 0.5, 'aid'], [w * 0.9, -l - 0.1, -0.3, 'aid'], [-0.45, -l - 0.75, 0, 'aid']];
  return [[-w, -0.6, 0.7, 'aid'], [w * 0.85, -0.9, -0.7, 'shell'], [-w - 0.1, -1.8, 0.5, 'shell'], [w + 0.15, -l * 0.55 - 0.4, -0.5, 'shell'], [-0.75, -l - 0.7, 0, 'aid']];
}
