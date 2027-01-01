// The dress of officers and of particular regiments of horse, for the soldiers' gallery (tools/blender/characters): who he is
// (data/soldiers.js) -> how he is dressed and armed. Rank was shown by what the men did not have: the sash, the gorget (the
// last piece of a knight's armour, kept as a badge), the half-pike, lace and epaulettes, a sword or pistol instead of a musket.
import * as THREE from 'three';
import { M, col, sweep, torsoSkin } from './soldierBody.js';
import { B, STYLE } from './soldierRig.js';
import { addWeapon, addScabbard, addSabreHip, handXf, soft } from './soldierGear.js';
import { figureSpec } from './soldiers.js';
import { TROOPS } from './troops.js';

const C = col, V = (x, y, z) => new THREE.Vector3(x, y, z);
const GOLD = C('#c99f45'), SILVER = C('#b9bcc0'), STEEL = C('#a3a8ae'), IRON = C('#6a6e73'), BLACK = C('#1a1817'), WHITE = C('#e6e1d3'), BROWN = C('#5b3520'), TAN = C('#8a5a30'), CRIMSON = C('#7c1626'), BUFF = C('#c2a06a'), LINEN = C('#e4dfd1'), ASH = C('#8a6a3c');
const shade = (c, k) => c.map((v) => v * k);
const FIX = { fix: true };

// ---------- what he wears over the coat ----------
/** How far the clothed chest stands out at a height and a distance from the middle. */
const chestOf = (b) => { const base = b.parts.filter((g) => g.userData.base || g.userData.keep); return (y, x, r = 0.012) => { let z = -1; for (const g of base) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - y) < r && Math.abs(p.getX(i) - x) < r * 0.8) z = Math.max(z, p.getZ(i)); } return z < 0 ? 0.07 : z; }; };
/** A band from one shoulder to the other hip (side 1: from the left shoulder, -1: from the right, where the sword hangs). */
const band = (c, half, { side = -1, mat = M.silk, th = 0.003, over = 4, gap = 0.0016, edge = null } = {}) => (b) => {
  const one = (k, h, g, m) => { const P = Array.from({ length: 9 }, (_, i) => V(side * (0.05 - i * 0.012), 0.82 - i * 0.03, 0.09)); b.add(sweep(P, P.map(() => h), 4, { flat: 0.3 }), { skin: torsoSkin, col: k, mat: m, tag: { over, strap: true, gap: 0.001, half: h * 0.3, loop: { half: h, th, gap: g, n: 84, o: [-side * 0.025, 0.72, 0], u: [0, 0, 1], v: [side * 0.16, 0.26, 0] } } }); };
  if (edge) one(edge, half, gap, M.brass); one(c, edge ? half * 0.78 : half, gap + (edge ? 0.0008 : 0), mat);
};
/** The silk sash wound round the waist, knotted at the left hip. */
const sash = (c, { fringe = c, mat = M.silk, flecks = null, side = 1, tails = true } = {}) => (b) => {
  b.part('sash', { tag: { over: 4, wrap: true }, out: 0.0015, clip: (x, y) => y < 0.588 || y > 0.628, col: c, mat, colFn: (x, y, z, k) => (flecks && Math.floor((y - 0.588) * 130) % 3 === 1 ? flecks : shade(k, 0.9 + 0.1 * Math.sin(y * 420 + Math.sin(Math.atan2(x, z) * 2) * 2))) });
  if (tails) tassels(b, c, fringe, mat, side);
};
function tassels(b, c, fringe, mat, side = 1) {
  const tag = { gear: side > 0 ? 'L' : 'R' }, put = (g, k, m) => b.add(g, { bone: B.pelvis, col: k, mat: m, tag });
  put(new THREE.SphereGeometry(1, 12, 9).scale(0.011, 0.015, 0.015).translate(side * 0.099, 0.603, 0.050), c, mat);
  for (const [dz, l] of [[0.010, 0.125], [-0.008, 0.150]]) {
    const P = [0, 0.25, 0.5, 0.78, 1].map((t) => V(side * (0.103 + 0.012 * Math.sin(t * 2.4)), 0.598 - t * l, 0.050 + dz + 0.006 * Math.sin(t * 5 + dz * 90)));
    put(sweep(P, [0.006, 0.0095, 0.0115, 0.0125, 0.0115], 7, { flat: 0.32 }), c, mat); const e = P[4];
    put(new THREE.SphereGeometry(1, 9, 7).scale(0.0062, 0.0075, 0.0105).translate(e.x, e.y, e.z), fringe, M.cloth2);
    for (let i = 0; i < 9; i++) { const q = (i - 4) * 0.0024; put(new THREE.CylinderGeometry(0.0012, 0.0016, 0.032, 4).translate(e.x + (i % 2) * 0.002 - 0.001, e.y - 0.018, e.z + q * 1.1), fringe, M.cloth2); }
  }
}
/** The gorget: a small crescent of gilt or silver at the throat. */
const gorget = (c = GOLD, lift = 0) => (b) => {
  // beaten metal keeps its own smooth curve, whatever folds the coat makes beneath: a level bow fitted over the chest
  const q = chestOf(b), at = []; for (const y of [0.79, 0.805, 0.82]) for (const x of [-0.034, -0.02, 0, 0.02, 0.034]) at.push([x, y, q(y, x, 0.014)]);
  const mean = (k, w) => { const l = at.filter(w); return l.reduce((s, p) => s + p[k], 0) / l.length; }, mid = mean(2, (p) => p[0] === 0), side = mean(2, (p) => Math.abs(p[0]) > 0.03), B2 = Math.min(0, (side - mid) / 0.034 ** 2), Cy = Math.max(-0.9, Math.min(0, (mean(2, (p) => p[1] === 0.82) - mean(2, (p) => p[1] === 0.79)) / 0.03));
  let top = 0; for (const [x, y, z] of at) top = Math.max(top, z - (mid + B2 * x * x + Cy * (y - 0.805))); const f = (y, x) => mid + B2 * x * x + Cy * (y - 0.805) + top * 0.8 + lift;
  const P = [], I = [], n = 24, m = 5; for (let i = 0; i <= n; i++) { const t = (i / n) * 2 - 1, a = t * 1.42, w = 0.0155 * (1 - 0.82 * t * t); for (let j = 0; j <= m; j++) { const k = j / m - 0.5, r = 0.037 + k * w * 2, x = Math.sin(a) * r, y = 0.826 - Math.cos(a) * r; P.push(x, y, f(Math.min(y, 0.83), x) + 0.0045 + 0.0022 * (1 - 4 * k * k)); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j; I.push(a, a + m + 1, a + 1, a + 1, a + m + 1, a + m + 2); }
  for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); if (g.attributes.normal.getZ(n * 3) < 0) { for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]]; g.setIndex(I); g.computeVertexNormals(); }
  b.add(g, { skin: torsoSkin, col: c, mat: M.brass }); b.add(new THREE.SphereGeometry(0.0062, 12, 8).scale(1, 1, 0.4).translate(0, 0.789, f(0.789, 0) + 0.0068), { skin: torsoSkin, col: c === GOLD ? SILVER : GOLD, mat: M.brass });
};
/** Epaulettes: a stiff strap of lace with a crescent at its end, and its fringe over the point of the shoulder. */
const epaulettes = (c = GOLD, { fringe = true, sides = [1, -1], mat = M.brass, wide = 1, up = 0 } = {}) => (b) => {
  const s0 = b.parts.length; b.part('straps', { tag: { base: true, sewn: true }, col: c, mat, out: 0.0012 }); const g = b.parts[s0]; if (!g) return; const p = g.attributes.position;
  for (const s of sides) {
    let x = 0; for (let i = 0; i < p.count; i++) x = Math.max(x, p.getX(i) * s); let y = -1, z = 0, n = 0; for (let i = 0; i < p.count; i++) if (p.getX(i) * s > x - 0.01) { y = Math.max(y, p.getY(i)); z += p.getZ(i); n++; } z /= n;
    const O = V(s * (x - 0.002 + up * 0.5), y + 0.0035 + up, z), tilt = -s * 0.5, T = new THREE.Matrix4().makeRotationZ(tilt).setPosition(O), put = (q, k = c, m = mat) => b.add(q.applyMatrix4(T), { bone: B.chest, col: k, mat: m });
    put(new THREE.SphereGeometry(1, 20, 10).scale(0.0235 * wide, 0.0045, 0.0285 * wide));
    put(new THREE.TorusGeometry(0.0245 * wide, 0.0036, 7, 26, Math.PI * 1.25).rotateX(Math.PI / 2).rotateY(s > 0 ? Math.PI * 0.625 : -Math.PI * 0.375).scale(0.98, 1, 1.15));
    if (fringe) for (let r = 0; r < 2; r++) for (let i = 0; i < 26; i++) { const a = ((i + r * 0.5) / 25 - 0.5) * 2.9, R = 0.0262 - r * 0.0035, q = new THREE.CylinderGeometry(0.0018, 0.0021, 0.030, 5).translate(0, -0.0155, 0); q.applyMatrix4(new THREE.Matrix4().makeRotationZ(-tilt * 0.75)); q.translate(s * Math.cos(a) * R * wide, 0, Math.sin(a) * R * 1.16 * wide); put(q); }
  }
};
/** Shoulder boards: the lace of rank on the stiff strap. */
const boards = (c, stripe = null, mat = M.cloth2) => (b) => { b.part('straps', { tag: { base: true, sewn: true }, col: c, mat, out: 0.0014, colFn: stripe ? (x, y, z, k) => (Math.abs(z - 0.0045) < 0.0024 ? stripe : k) : null }); };
/** Gloves, drawn over the hands. */
const gloves = (c, cuff = 0.49) => (b) => { b.part('hands', { col: c, mat: M.leather, out: 0.0022, clip: (x, y) => y > cuff }); };
/** The belt with a strap over the right shoulder (Sam Browne), and the pistol in its holster. */
const browne = (c = BROWN, { holster = true, cross = true } = {}) => (b) => {
  if (cross) band(c, 0.0068, { mat: M.leather, th: 0.0026, over: 5, gap: 0.0042 })(b);
  if (holster) { const put = (g, k = c, m = M.leather) => b.add(g, { bone: B.pelvis, col: k, mat: m, tag: { gear: 'R' } }); put(sweep([V(-0.109, 0.600, 0.02), V(-0.113, 0.572, 0.016), V(-0.116, 0.535, 0.008), V(-0.118, 0.500, 0.002)], [0.019, 0.0195, 0.0150, 0.0105], 12, { flat: 0.5 })); put(new THREE.SphereGeometry(1, 14, 9).scale(0.011, 0.014, 0.022).translate(-0.111, 0.594, 0.02), shade(c, 1.1)); put(new THREE.SphereGeometry(0.0036, 8, 6).translate(-0.1215, 0.579, 0.02), GOLD, M.brass); }
};
/** The shirt, and the tie, in the opening of the collar. */
const shirt = (c, tie) => (b) => {
  // a smooth slope from the closed front up to the throat, whatever the collar's folds do beside it
  const f = chestOf(b), y0 = 0.806, y1 = 0.846, z0 = f(y0, 0, 0.008), z1 = f(y1, 0, 0.008), at = (y) => z0 + (z1 - z0) * (y - y0) / (y1 - y0);
  const strip = (k, w0, w1, a, e, up) => { const n = 8, m = 6, P = [], I = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const y = a + (e - a) * i / n, w = w0 + (w1 - w0) * i / n, x = (j / m - 0.5) * 2 * w; P.push(x, y, at(y) + up * (1 - 0.6 * (x / w) ** 2) - 0.007 * Math.max(0, 1 - i / 3)); } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const p = i * (m + 1) + j; I.push(p, p + 1, p + m + 1, p + 1, p + m + 2, p + m + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); b.add(g, { skin: torsoSkin, col: k, mat: M.cloth2, tag: FIX }); };
  strip(c, 0.005, 0.015, 0.818, y1, 0.0008); strip(tie, 0.0062, 0.0046, 0.808, 0.834, 0.0052); b.add(new THREE.SphereGeometry(1, 16, 12).scale(0.0074, 0.0066, 0.0048).translate(0, 0.837, at(0.837) + 0.0048), { skin: torsoSkin, col: shade(tie, 0.95), mat: M.cloth2, tag: FIX });
};
const FALL = [0.803, 1.8];
/** Field glasses hanging on the chest from a strap round the neck. */
const glasses = (c = BLACK, [dive, steep] = [0.829, 2.4]) => (b) => { // (where the strap goes in under the collar)
  const f = chestOf(b), y = 0.712, z = f(y, 0) + 0.015, put = (g, k, m) => b.add(g, { skin: torsoSkin, col: k, mat: m });
  for (const s of [1, -1]) { put(new THREE.CylinderGeometry(0.0115, 0.0135, 0.034, 16).translate(s * 0.0165, y - 0.018, z), c, M.leather); put(new THREE.CylinderGeometry(0.0072, 0.0095, 0.026, 14).translate(s * 0.0165, y + 0.012, z), c, M.leather); for (const [q, r] of [[y - 0.035, 0.0142], [y + 0.025, 0.0084]]) put(new THREE.CylinderGeometry(r, r, 0.0036, 16).translate(s * 0.0165, q, z), IRON, M.iron); }
  put(new THREE.CylinderGeometry(0.0034, 0.0034, 0.046, 8).translate(0, y - 0.006, z), IRON, M.iron); put(new THREE.BoxGeometry(0.022, 0.005, 0.005).translate(0, y + 0.006, z), IRON, M.iron);
  for (const s of [1, -1]) { const P = Array.from({ length: 9 }, (_, i) => { const t = i / 8, x = s * (0.022 + 0.014 * t), q = y + 0.008 + t * 0.130; return V(x, q, f(Math.min(q, 0.82), x) + 0.0056 - Math.max(0, q - dive) * steep); /* (up under the collar) */ }); put(sweep(P, P.map(() => 0.0031), 5, { flat: 0.4 }), BROWN, M.leather); }
};
/** Orders and medals on the left breast. */
const medals = (list) => (b) => { const f = chestOf(b); list.forEach(([ribbon, metal], i) => { const x = 0.036 + i * 0.0165, y = 0.752, z = f(y, x) + 0.0016; b.add(new THREE.BoxGeometry(0.0125, 0.016, 0.0016).translate(x, y, z), { skin: torsoSkin, col: ribbon, mat: M.cloth2, tag: FIX }); b.add(new THREE.CylinderGeometry(0.0068, 0.0068, 0.0018, 14).rotateX(Math.PI / 2).translate(x, y - 0.0155, z + 0.0005), { skin: torsoSkin, col: metal, mat: M.brass, tag: FIX }); }); };
const hipSword = (c = BLACK, hilt = null, len = 0.34) => (b) => addScabbard(b, 1, c, len, hilt);
const hipSabre = (empty = true) => (b) => addSabreHip(b, empty);

// ---------- what he holds ----------
const held = (b, side = 'R') => { const o = { bone: side === 'L' ? B.handL : B.handR, xf: handXf(side), tag: { held: side } }; return (g, c, mat) => b.add(g, { ...o, col: c, mat }); };
const rod = (z0, z1, r, n = 10, r1 = r) => new THREE.CylinderGeometry(r1, r, z1 - z0, n).rotateX(Math.PI / 2).translate(0, 0, (z0 + z1) / 2);
/** A blade with a ridge along its middle. w: its width; curve: how far the point leads back. */
function steel(len, w, { curve = 0, th = 0.0032, z0 = 0.045 } = {}) {
  const n = 16, P = [], I = []; for (let i = 0; i <= n; i++) { const t = i / n, h = (w / 2) * (1 - 0.35 * t) * (t > 0.86 ? Math.sqrt(Math.max(0, (1 - t) / 0.14)) : 1) + 0.0002, y = curve * t * t, k = th * (1 - 0.45 * t) * (t > 0.96 ? 0.3 : 1); P.push(0, y - h, z0 + t * len, k / 2, y, z0 + t * len, 0, y + h, z0 + t * len, -k / 2, y, z0 + t * len); }
  for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const a = i * 4 + j, c = i * 4 + ((j + 1) % 4); I.push(a, c, a + 4, c, c + 4, a + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const q = g.toNonIndexed(); q.computeVertexNormals(); return q;
}
/** small: gilt small-sword; rapier; cup; sabre with a bow guard; pallasch: the heavy horse's straight sword; gladius is in soldierGear. */
const sword = (kind, metal = GOLD) => (b) => {
  const add = held(b), grip = (c) => { add(rod(-0.046, 0.036, 0.0075, 10, 0.0068), c, M.leather); for (let i = 0; i < 9; i++) add(new THREE.TorusGeometry(0.0078, 0.0007, 4, 12).translate(0, 0, -0.04 + i * 0.009), metal, M.brass); add(new THREE.SphereGeometry(0.0115, 14, 10).scale(1, 1, 1.15).translate(0, 0, -0.056), metal, M.brass); };
  const bow = (r = 0.027) => add(new THREE.TorusGeometry(0.047, 0.0029, 7, 22, Math.PI).scale(r / 0.047, 1, 1).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).rotateX(0).applyMatrix4(new THREE.Matrix4().makeBasis(V(1, 0, 0), V(0, 1, 0), V(0, 0, 1))).translate(0, 0, -0.006), metal, M.brass);
  const guard = () => { const P = Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI; return V(0, -0.033 * Math.sin(a), 0.040 - 0.094 * (i / 12)); }); add(sweep(P, P.map(() => 0.0031), 8), metal, M.brass); };
  void bow;
  if (kind === 'small') { add(steel(0.46, 0.0135, { th: 0.005 }), STEEL, M.steel); grip(SILVER); guard(); for (const s of [1, -1]) add(new THREE.SphereGeometry(1, 16, 9).scale(0.017, 0.022, 0.0026).translate(0, s * 0.013, 0.041), metal, M.brass); add(rod(0, 0.05, 0.0028, 7).rotateX(Math.PI / 2).translate(0, 0.0, 0.036), metal, M.brass); }
  if (kind === 'rapier') { add(steel(0.60, 0.018, { th: 0.0045 }), STEEL, M.steel); grip(BLACK); guard(); add(rod(-0.065, 0.065, 0.0036, 8).rotateX(Math.PI / 2).translate(0, 0, 0.040), metal, M.brass); for (const [r, z] of [[0.030, 0.050], [0.024, 0.064]]) add(new THREE.TorusGeometry(r, 0.0026, 7, 26).translate(0, 0, z), metal, M.brass); add(new THREE.SphereGeometry(0.029, 20, 9, 0, 7, 0, 1.15).rotateX(-Math.PI / 2).scale(1, 1, 0.62).translate(0, 0, 0.060 - 0.018), metal, M.brass); }
  if (kind === 'sabre') { add(steel(0.48, 0.0235, { curve: 0.055 }), STEEL, M.steel); grip(BLACK); guard(); add(rod(-0.032, 0.032, 0.0042, 8).rotateX(Math.PI / 2).translate(0, 0, 0.040), metal, M.brass); }
  if (kind === 'pallasch') { add(steel(0.54, 0.027, {}), STEEL, M.steel); grip(BLACK); guard(); for (const x of [0.013, -0.013]) { const P = Array.from({ length: 11 }, (_, i) => V(x * Math.sin((i / 10) * Math.PI) * 1.5, -0.030 * Math.sin((i / 10) * Math.PI), 0.040 - 0.090 * (i / 10))); add(sweep(P, P.map(() => 0.0026), 7), metal, M.brass); } add(new THREE.CylinderGeometry(0.030, 0.030, 0.0042, 22).rotateX(Math.PI / 2).scale(0.72, 1.15, 1).translate(0, -0.003, 0.041), metal, M.brass); }
};
/** Half-pike, partisan: the officer's pole arm, 2.1 to 2.4 m long. */
const halfPike = (kind) => (b) => {
  const add = held(b); add(rod(-0.56, 0.60, 0.0085, 12), C(kind === 'partisan' ? '#5a3a22' : '#6b4a2a'), M.wood); add(rod(-0.60, -0.54, 0.0040, 8, 0.0092), IRON, M.steel);
  const s = new THREE.Shape(), L = kind === 'partisan' ? 0.20 : 0.135, w = kind === 'partisan' ? 0.021 : 0.0165; s.moveTo(-0.004, 0); if (kind === 'partisan') { s.lineTo(-0.012, 0.010); s.quadraticCurveTo(-0.040, 0.016, -0.043, 0.050); s.quadraticCurveTo(-0.030, 0.030, -w, 0.046); } else s.quadraticCurveTo(-w * 1.7, L * 0.28, -w * 0.8, L * 0.55); s.lineTo(0, L); if (kind === 'partisan') { s.lineTo(w, 0.046); s.quadraticCurveTo(0.030, 0.030, 0.043, 0.050); s.quadraticCurveTo(0.040, 0.016, 0.012, 0.010); } else { s.lineTo(w * 0.8, L * 0.55); s.quadraticCurveTo(w * 1.7, L * 0.28, 0.004, 0); } s.lineTo(0.004, 0);
  add(new THREE.ExtrudeGeometry(s, { depth: 0.0018, bevelEnabled: true, bevelThickness: 0.0016, bevelSize: 0.0016, bevelSegments: 2, curveSegments: 10 }).translate(0, 0, -0.0009).rotateX(Math.PI / 2).translate(0, 0, 0.655), STEEL, M.steel);
  add(rod(0.585, 0.655, 0.0105, 12, 0.0062), STEEL, M.steel); if (kind !== 'partisan') add(rod(-0.032, 0.032, 0.0036, 8).rotateY(Math.PI / 2).translate(0, 0, 0.645), STEEL, M.steel);
  else for (let i = 0; i < 34; i++) { const a = (i / 34) * 6.283, l = 0.045 + 0.012 * Math.sin(i * 7); add(new THREE.CylinderGeometry(0.0017, 0.0026, l, 4).rotateX(Math.PI / 2).translate(Math.cos(a) * 0.0125, Math.sin(a) * 0.0125, 0.585 - l / 2), i % 3 ? C('#8a2a20') : GOLD, M.cloth2); }
};
/** Pistols. The hand closes round the grip (along z); the barrel points away from the forearm (-y). */
const pistol = (kind) => (b) => {
  const add = held(b), blue = C('#3b3e43'), wood = C('#5a3520'), bar = (y0, y1, r, z, n = 12) => new THREE.CylinderGeometry(r, r, y1 - y0, n).translate(0, -(y0 + y1) / 2, z), box = (x, y, z, cy, cz, k = 0.0015) => soft(b, x, y, z, k).translate(0, -cy, cz);
  if (kind === 'revolver') { // Webley: round barrel with a rib, fluted cylinder, bird's-head grip
    add(sweep([V(0, 0.016, -0.046), V(0, 0.008, -0.022), V(0, 0.002, 0.004), V(0, -0.006, 0.026)], [0.0145, 0.0115, 0.0105, 0.0125], 12, { flat: 0.62 }), wood, M.wood); add(box(0.0125, 0.052, 0.026, 0.030, 0.036), blue, M.steel); add(bar(0.010, 0.034, 0.0135, 0.040, 18), blue, M.steel); add(bar(0.036, 0.116, 0.0058, 0.046), blue, M.steel); add(box(0.0042, 0.08, 0.006, 0.076, 0.0525, 0.001), blue, M.steel); add(box(0.003, 0.006, 0.006, 0.112, 0.058, 0.001), blue, M.steel); add(new THREE.TorusGeometry(0.0105, 0.0016, 6, 16).rotateY(Math.PI / 2).translate(0, -0.022, 0.014), blue, M.steel); add(box(0.005, 0.008, 0.012, -0.002, 0.054), blue, M.steel); add(new THREE.TorusGeometry(0.0048, 0.0011, 5, 12).translate(0, 0.016, -0.060), IRON, M.steel);
  } else if (kind === 'luger') { add(box(0.0135, 0.026, 0.066, -0.002, -0.014, 0.004).applyMatrix4(new THREE.Matrix4().makeRotationX(-0.38)), C('#4a2c1a'), M.wood); add(box(0.0125, 0.074, 0.018, 0.022, 0.034), blue, M.steel); add(bar(0.055, 0.118, 0.0052, 0.040), blue, M.steel); add(box(0.003, 0.005, 0.007, 0.114, 0.047, 0.001), blue, M.steel); add(new THREE.CylinderGeometry(0.0068, 0.0068, 0.018, 14).rotateZ(Math.PI / 2).translate(0, 0.006, 0.040), blue, M.steel); add(new THREE.TorusGeometry(0.0105, 0.0015, 6, 16).rotateY(Math.PI / 2).translate(0, -0.027, 0.015), blue, M.steel);
  } else { // self-loading pistols with a slide: Tokarev, Colt
    const colt = kind === 'colt'; add(box(0.0145, 0.029, 0.066, 0.001, -0.014, 0.004).applyMatrix4(new THREE.Matrix4().makeRotationX(-0.16)), colt ? C('#5a3a24') : C('#2a211d'), colt ? M.wood : M.leather); add(box(0.0142, 0.108, 0.018, 0.038, 0.042, 0.003), blue, M.steel); add(box(0.0135, 0.070, 0.011, 0.030, 0.029, 0.002), shade(blue, 1.15), M.steel); add(bar(0.088, 0.096, 0.0052, 0.042), blue, M.steel); add(box(0.003, 0.005, 0.004, 0.085, 0.053, 0.001), blue, M.steel); add(new THREE.TorusGeometry(0.0108, 0.0015, 6, 16).rotateY(Math.PI / 2).translate(0, -0.026, 0.014), blue, M.steel); add(box(0.0035, 0.008, 0.010, -0.018, 0.046, 0.001), blue, M.steel);
  }
};
/** The centurion's vine stick. */
const vine = (b) => { const add = held(b), P = Array.from({ length: 12 }, (_, i) => V(0.004 * Math.sin(i * 2.1), 0.0045 * Math.cos(i * 1.7), -0.10 + i * 0.05)); add(sweep(P, P.map((_, i) => 0.0082 + 0.0016 * Math.sin(i * 2.7)), 9), C('#6b4a2c'), M.wood); add(new THREE.SphereGeometry(0.0118, 12, 9).translate(P[11].x, P[11].y, 0.452), C('#6b4a2c'), M.wood); };
/** Lances of the horse: how far below and above the hand, and the flag near the point. */
const lance = (lo, hi, pennon = null, { c = ASH, r = 0.0095, long = 0.20, deep = 0.085, stripes = null } = {}) => (b) => {
  const add = held(b); add(rod(lo, hi, r, 12, r * 0.72), c, M.wood); if (stripes) for (let i = 0; i < 9; i++) add(rod(0.12 + i * 0.1, 0.17 + i * 0.1, r * 1.06, 12, r * 1.03), stripes, M.wood);
  add(rod(hi - 0.01, hi + 0.035, r * 0.95, 10, 0.0055), STEEL, M.steel); const s = new THREE.Shape(); s.moveTo(-0.003, 0); s.quadraticCurveTo(-0.0125, 0.03, 0, 0.10); s.quadraticCurveTo(0.0125, 0.03, 0.003, 0); add(new THREE.ExtrudeGeometry(s, { depth: 0.002, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 2 }).rotateX(Math.PI / 2).translate(0, 0, hi + 0.03), STEEL, M.steel);
  add(rod(lo - 0.03, lo, 0.004, 8, r), IRON, M.steel); if (!pennon) return; const n = 26, m = 10, P = [], I = [], K = []; // a swallow-tailed flag, two colours, stirred by the wind
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const t = i / n, v = j / m, cut = t > 0.62 ? (t - 0.62) / 0.38 : 0, w = v < 0.5 ? 0.5 - (0.5 - v) * 1 - 0 : v, q = cut ? (v < 0.5 ? v * (1 - cut * 0.5) : 1 - (1 - v) * (1 - cut * 0.5)) : w; P.push(r + 0.001 + t * long * 0.97, 0.016 * Math.sin(t * 7.5 + v * 1.3) * t + 0.006 * Math.sin(t * 15), hi - 0.02 - q * deep - t * t * long * 0.30); K.push(v); }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j; if (j === m / 2 - 1 && i > n * 0.66) { I.push(a, a + m + 1, a + 1); I.push(a + 1, a + m + 1, a + m + 2); } else I.push(a, a + m + 1, a + 1, a + 1, a + m + 1, a + m + 2); }
  for (const half of [0, 1]) { const J = I.filter((_, i) => { const tri = i - (i % 3), mean = (K[I[tri]] + K[I[tri + 1]] + K[I[tri + 2]]) / 3; return (mean > 0.5 ? 1 : 0) === half; }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(J); g.computeVertexNormals(); add(g, pennon[half], M.cloth2); }
};
/** The wings of the Polish hussars: a wooden batten on the back, arched over the head, set with eagle and other feathers. */
const wings = (b) => {
  for (const s of [1, -1]) {
    const at = (t) => V(s * (0.046 + 0.050 * t + 0.012 * Math.sin(t * 3)), 0.60 + 0.60 * Math.sin(t * 1.35) / Math.sin(1.35), -0.112 - 0.075 * Math.sin(t * 2.5) + 0.135 * t * t * t), P = Array.from({ length: 22 }, (_, i) => at(i / 21)), put = (g, c, m) => b.add(g, { bone: B.chest, col: c, mat: m });
    put(sweep(P, P.map(() => 0.0068), 9, { flat: 0.7 }), C('#7a2a20'), M.leather); for (let i = 1; i < 21; i += 2) put(new THREE.TorusGeometry(0.0074, 0.0011, 5, 12).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), P[i + 1].clone().sub(P[i - 1]).normalize())).translate(...P[i].toArray()), GOLD, M.brass);
    for (let i = 0; i < 40; i++) {
      const t = 0.14 + 0.86 * (i / 39), o = at(t), T = at(Math.min(1, t + 0.02)).sub(at(t - 0.02)).normalize(), back = V(s * 0.16, 0, -1); back.addScaledVector(T, -back.dot(T)).normalize(); const d = back.clone().multiplyScalar(0.86).addScaledVector(T, 0.50).normalize(), nrm = T.clone().cross(back).normalize(), side = nrm.clone().cross(d).normalize(), L = (0.105 + 0.030 * Math.sin(t * 2.6)) * (0.93 + 0.14 * Math.abs(Math.sin(i * 5.3))), w = 0.0155, n = 9, Q = [], I = [], off = ((i % 2) * 2 - 1) * 0.0016;
      for (let k = 0; k <= n; k++) { const u = k / n, h = w * (u < 0.12 ? 0.25 + u * 5 : u > 0.72 ? Math.sqrt(Math.max(0, 1 - ((u - 0.72) / 0.28) ** 2)) : 1) * 0.5 + 0.0003, c = o.clone().addScaledVector(d, 0.004 + u * L).addScaledVector(nrm, off + 0.014 * u * u * s); for (const e of [-1, 0, 1]) { const q = c.clone().addScaledVector(side, e * h * (e < 0 ? 0.7 : 1.3)).addScaledVector(nrm, e ? -0.0022 : 0); Q.push(q.x, q.y, q.z); } }
      for (let k = 0; k < n; k++) for (let e = 0; e < 2; e++) { const a = k * 3 + e; I.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); g.setIndex(I); g.computeVertexNormals(); const grey = [0.80, 0.62, 0.74][i % 3]; b.add(g, { bone: B.chest, mat: M.felt, colFn: (v) => { const u = V(v.x, v.y, v.z).sub(o).dot(d) / L; const k = u > 0.74 ? 0.16 : grey * (0.86 + 0.14 * Math.sin(u * 60)); return [k, k * 0.96, k * 0.88]; } });
      put(sweep([o, o.clone().addScaledVector(d, L * 0.5).addScaledVector(nrm, off + 0.0035 * s), o.clone().addScaledVector(d, L * 0.93).addScaledVector(nrm, off + 0.012 * s)], [0.0013, 0.0009, 0.0004], 5), C('#d8cdb0'), M.felt);
    }
  }
};
/** The transverse crest of a centurion: stiff horsehair, from ear to ear. */
const transverse = (c) => (b) => {
  const tag = { worn: true }, n = 200; for (let r = 0; r < 6; r++) for (let i = 0; i < n; i++) { const a = ((i + r * 0.17) / (n - 1) - 0.5) * 2.75, z = 0.018 + (r - 2.5) * 0.0040, R = 0.076, L = 0.052 + 0.003 * Math.sin(i * 3.3 + r), g = new THREE.CylinderGeometry(0.0005, 0.0010, L, 3).translate(0, R + L / 2, 0).rotateX((r - 2.5) * 0.035 + 0.05 * Math.sin(i * 1.9 + r)).rotateZ(-a + 0.02 * Math.sin(i * 5.1 + r * 2)).translate(0, 0.958, z); b.add(g, { bone: B.head, col: shade(c, 0.8 + 0.3 * Math.abs(Math.sin(i * 2.7 + r * 1.3))), mat: M.felt, tag }); }
  b.add(new THREE.TorusGeometry(0.0765, 0.0058, 8, 44, 2.85).rotateZ(Math.PI / 2 - 2.85 / 2).scale(1, 1, 2.1).translate(0, 0.958, 0.018), { bone: B.head, col: GOLD, mat: M.brass, tag });
};
/** Discs of silver for valour on a harness of straps. */
const phalerae = (b) => {
  const f = chestOf(b); for (const s of [1, -1]) band(BROWN, 0.0062, { side: s, mat: M.leather })(b);
  for (const [x, y, r] of [[0, 0.735, 0.0165], [0.037, 0.775, 0.0140], [-0.037, 0.775, 0.0140], [0.037, 0.695, 0.0140], [-0.037, 0.695, 0.0140]]) { const z = f(y, x) + 0.0085; b.add(new THREE.LatheGeometry([[0, 0.0062], [0.35 * r, 0.0056], [0.45 * r, 0.0028], [0.8 * r, 0.0030], [0.88 * r, 0.0046], [r, 0.0030], [r, 0]].map(([p, q]) => new THREE.Vector2(p, q)), 26).rotateX(Math.PI / 2).rotateY(x * 7).translate(x, y, z), { skin: torsoSkin, col: y === 0.735 ? GOLD : SILVER, mat: M.brass }); }
};
const greaves = (c) => (b) => { b.part('m_platelegs', { col: c, mat: M.steel, clip: (x, y) => y > 0.262 || y < 0.055 }); };
/** Two stripes of lace down the front of the jacket. */
const frontLace = (c) => (b) => { const f = chestOf(b); for (const s of [1, -1]) { const n = 22, P = [], I = []; for (let i = 0; i <= n; i++) { const y = 0.612 + 0.215 * i / n; for (const x of [s * 0.0022, s * 0.0068, s * 0.0114]) P.push(x, y, f(y, x, 0.008) + 0.0020); } for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j; I.push(...(s > 0 ? [a, a + 1, a + 3, a + 1, a + 4, a + 3] : [a, a + 3, a + 1, a + 1, a + 3, a + 4])); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); b.add(g, { skin: torsoSkin, col: c, mat: M.cloth2, tag: FIX }); } };
/** Brass rivets round the edge of the cuirassier's breastplate, and his scaled shoulder straps. */
const rivets = (b) => { const f = chestOf(b); for (const s of [1, -1]) for (let i = 0; i < 12; i++) { const t = i / 11, x = s * (0.030 + 0.052 * Math.sin(t * 2.2)), y = 0.815 - t * 0.20; b.add(new THREE.SphereGeometry(0.0030, 9, 6).translate(x, y, f(y, x) + 0.0030), { skin: torsoSkin, col: GOLD, mat: M.brass }); } for (const s of [1, -1]) for (let i = 0; i < 7; i++) { const x = s * 0.050, y = 0.825 - i * 0.0078, z = f(y, x) + 0.0062; b.add(new THREE.SphereGeometry(1, 12, 7).scale(0.0098, 0.0060, 0.0030).translate(x, y, z), { skin: torsoSkin, col: GOLD, mat: M.brass }); } };

// ---------- who is dressed how ----------
const ON = STYLE.polearm, held1 = (weapon, style = ON) => [{ style, weapon }];
/** The regulars, from 1700: the men's uniform of the time, changed where the officer's differed. */
function regular({ kit, year, nation }, { k = {}, cut = {}, hat = null, arms, extras = [], kind = 'inf', armour = null, body = {} }) {
  const s = figureSpec({ ...kit, ...k }, year, kind, nation, {}); s.body = { ...s.body, ...body }; s.body.cut = { ...s.body.cut, cross: 0, pouches: null, ...cut };
  s.extras = extras; s.styles = arms; s.head = { ...s.head, armour: armour ? 'breast' : null, armourCol: armour || undefined, hat: hat ? { ...s.head.hat, nation, year, ...hat } : s.head.hat }; return s;
}
/** The time of buff coat, breastplate and plumed hat. */
function gentleman({ kit, year, nation }, { coat, legs, armour = null, hat = 'cock+hatband+plume', plume = WHITE, ribbon = BLACK, arms, extras, boots = TAN, face = [0, 1], collar = LINEN, kind = 'inf', k = {} }) {
  const s = figureSpec({ ...kit, coat, legs, armour: armour ? 'breast' : null, armourCol: armour || undefined, ...k, outfit: undefined }, year, kind, nation, {});
  const made = figureSpec({ ...kit, coat, legs, armour: armour ? 'breast' : null, armourCol: armour || undefined, outfit: { wear: null, skirt: 'plain', hem: 0.44, belt: BROWN, men: [[hat, 1, armour ? 1 : 0]], styles: arms, extras: [], face } }, year, kind, nation, {});
  s.men = made.men; s.men.colours = { ...s.men.colours, feather: plume, ribbon }; s.body.collar = collar; s.body.band = year >= 1600; s.body.boots = { type: 'boot', col: boots, high: 0.24 }; s.body.breeches = null; s.body.skirt = { ...s.body.skirt, hem: 0.47, col: coat }; s.styles = arms; s.extras = extras; s.face = face; s.shield = null; return s;
}
const fromOutfit = (kit, { year, nation }, kind, change = (s) => s) => change(figureSpec(kit, year, kind, nation, {}));

export const DRESS = {
  // ---- officers ----
  centurion: (h) => { const s = figureSpec({ ...h.kit, armour: 'mail', armourCol: C('#8b8f95'), coat: C('#8e2a20') }, h.year, 'inf', h.nation, {}); s.head = { ...s.head, armour: 'mail', armourCol: C('#8b8f95') }; s.shield = null; s.styles = held1(vine); s.extras = [[phalerae], [transverse(C('#9c2018'))], [greaves(C('#b9a06a'))], ['swordHip']]; s.face = [0, 0]; if (s.men) s.men = { ...s.men, mixed: false, armoured: true }; return s; },
  aga: (h) => fromOutfit(TROOPS.aga(), h, 'inf', (s) => ({ ...s, styles: held1('kilij') })),
  hauptmann: (h) => gentleman(h, { coat: C('#8a2a20'), legs: C('#c9a544'), armour: C('#8d939a'), hat: 'barett+ostrich', plume: WHITE, arms: held1(halfPike('partisan')), extras: [[band(C('#b02a20'), 0.021)], [hipSword(BLACK, BROWN, 0.36)]], face: [1, 0], boots: C('#3a2a1c') }),
  capitan: (h) => gentleman(h, { coat: C('#2b2624'), legs: C('#3a302b'), armour: C('#7d8389'), plume: C('#b02a20'), ribbon: C('#8a1f1c'), arms: held1(sword('rapier', IRON)), extras: [[band(C('#a3201f'), 0.025)], [hipSword(BLACK, null, 0.40)], [gloves(BUFF)]] }),
  swede: (h) => gentleman(h, { coat: BUFF, legs: C('#33445e'), plume: C('#d8c24a'), ribbon: C('#2b4a7a'), arms: held1(halfPike('partisan')), extras: [[band(C('#2b4f88'), 0.025)], [hipSword(BROWN, SILVER, 0.38)], [gloves(C('#9a7443'))]] }),
  parliament: (h) => gentleman(h, { coat: C('#bd9a62'), legs: C('#4a4238'), armour: C('#6f757b'), plume: BLACK, ribbon: C('#3a2a1c'), hat: 'cock+hatband', arms: held1(sword('rapier', IRON)), extras: [[band(C('#c0662a'), 0.024)], [hipSword(BLACK, null, 0.40)], [gloves(C('#b08a52'))]] }),
  fr1745: (h) => regular(h, { k: { lace: GOLD }, cut: { metal: GOLD, lace: GOLD }, hat: { type: 'tricorne', lace: GOLD }, arms: held1(halfPike('spontoon')), extras: [[gorget(GOLD)], [hipSword(BLACK, SILVER, 0.34)]] }),
  br1745: (h) => regular(h, { k: { lace: GOLD }, cut: { metal: GOLD, lace: GOLD }, hat: { type: 'tricorne', lace: GOLD }, arms: held1(sword('small')), extras: [[band(CRIMSON, 0.023)], [gorget(GOLD, 0.0035)], [hipSword(BLACK, null, 0.34)]] }),
  pr1757: (h) => regular(h, { k: { lace: SILVER }, cut: { metal: SILVER }, hat: { type: 'tricorne', lace: SILVER }, arms: held1(halfPike('spontoon')), extras: [[sash(SILVER, { flecks: BLACK })], [gorget(SILVER)], [hipSword(BROWN, SILVER, 0.34)]] }),
  fr1812: (h) => regular(h, { cut: { legs: 'breeches', feet: 'riding', feetCol: BLACK, straps: null, hem: 0.36 }, hat: { pompon: C('#a8261f') }, arms: held1(sword('small')), extras: [[epaulettes(GOLD)], [gorget(GOLD)], [hipSword(BLACK, null, 0.34)]] }),
  br1815: (h) => regular(h, { cut: { straps: null, lace: null, metal: GOLD }, arms: held1(sword('small')), extras: [[sash(CRIMSON)], [epaulettes(GOLD)], [gorget(GOLD, 0.0045)], [band(WHITE, 0.011, { mat: M.leather })], [hipSword(BLACK, null, 0.34)]] }),
  ru1812: (h) => regular(h, { cut: { legs: 'breeches', feet: 'riding', feetCol: BLACK, straps: null }, hat: { pompon: SILVER }, arms: held1(sword('small')), extras: [[sash(SILVER, { flecks: C('#b8662a') })], [epaulettes(GOLD)], [gorget(SILVER)], [hipSword(BLACK, null, 0.34)]] }),
  at1809: (h) => regular(h, { cut: { legs: 'breeches', feet: 'riding', feetCol: BLACK }, arms: held1(sword('small')), extras: [[sash(C('#c9a032'), { flecks: BLACK })], [hipSword(BLACK, null, 0.34)], [gloves(WHITE)]] }),
  pr1870: (h) => regular(h, { k: { covered: false }, cut: { legs: 'tucked', feet: 'jackboot' }, arms: held1(sword('sabre')), extras: [[boards(SILVER, BLACK)], [sash(SILVER, { flecks: BLACK, tails: false })], [hipSabre()], [gloves(WHITE)], [medals([[BLACK, IRON]])]] }),
  fr1870: (h) => regular(h, { k: { coat: C('#232b45') }, cut: { skirt: 'tunic', drop: 0.50, coat: C('#232b45'), cuffCol: C('#232b45'), collarCol: C('#c9a544'), straps: null, legs: 'tucked', feet: 'riding', waist: BLACK, rows: 1, n: 9 }, hat: { type: 'kepi', band: C('#1f2a45'), pipe: GOLD }, arms: held1(sword('sabre')), extras: [[epaulettes(GOLD)], [hipSabre()], [browne(BLACK, { cross: false })]] }),
  ot1877: (h) => regular(h, { cut: { legs: 'tucked', feet: 'riding', metal: GOLD, straps: null, cuffCol: C('#8f2320'), collarCol: C('#8f2320') }, arms: held1(sword('sabre')), extras: [[boards(GOLD, C('#8f2320'), M.brass)], [hipSabre()], [medals([[C('#8f2320'), SILVER], [C('#2f5a3c'), GOLD]])]] }),
  fr1914: (h) => regular(h, { k: { coat: C('#20263a') }, cut: { skirt: 'tunic', drop: 0.505, coat: C('#20263a'), cuffCol: C('#20263a'), collar: 'stand', collarCol: C('#9c2a22'), straps: null, legs: 'tucked', feet: 'riding', feetCol: BLACK, rows: 1, n: 9, metal: GOLD, pockets: false }, hat: { type: 'kepi', col: C('#a8261f'), band: C('#20263a'), pipe: GOLD }, arms: held1(sword('sabre', SILVER)), extras: [[browne(C('#2a1d14'))], [hipSabre()], [glasses()]] }),
  br1916: (h) => regular(h, { cut: { legs: 'tucked', feet: 'riding', feetCol: C('#4a2a17'), collar: 'fall', shirt: C('#a99b70'), waist: BROWN }, hat: { type: 'furazhka', col: C('#77694a'), band: C('#6d6044'), peaked: true, wide: true }, arms: held1(pistol('revolver')), extras: [[shirt(C('#a99b70'), C('#6b5c3c'))], [browne(BROWN)], [glasses(C('#4a2c1a'), FALL)]] }),
  de1916: (h) => regular(h, { cut: { collar: 'stand', legs: 'tucked', feet: 'riding', feetCol: BLACK, waist: BLACK, straps: null }, hat: { type: 'furazhka', col: C('#6f7464'), band: C('#8f2320'), peaked: true, wide: true }, arms: held1(pistol('luger')), extras: [[boards(SILVER)], [browne(BLACK, { cross: false })], [glasses()], [medals([[BLACK, IRON]])]] }),
  su1943: (h) => regular(h, { k: { legs: C('#2f3a4f') }, cut: { legs: 'tucked', feet: 'riding', feetCol: BLACK, waist: BROWN, straps: null }, hat: { type: 'furazhka', col: C('#77724e'), band: C('#8f1f2a'), peaked: true, wide: true }, arms: held1(pistol('tt')), extras: [[boards(C('#6b6a45'), C('#8f1f2a'))], [browne(BROWN)], [medals([[C('#8f2320'), GOLD], [C('#8c8c84'), SILVER]])]] }),
  us1944: (h) => regular(h, { arms: held1(pistol('colt')), cut: { waist: C('#8a8460'), shirt: C('#8d8057') }, extras: [[glasses(C('#3f4030'), FALL)], [browne(TAN, { cross: false })], [(b) => { const f = new THREE.BoxGeometry(0.007, 0.022, 0.002); b.add(f.rotateX(-0.32).translate(0, 0.995, 0.1035), { bone: B.head, col: WHITE, mat: M.iron, tag: { worn: true } }); }]] }),
  // ---- horse ----
  hussar1683: (h) => gentleman(h, { kind: 'cav', coat: C('#8f2320'), legs: C('#9a2a22'), armour: C('#a9aeb4'), hat: 'pot', arms: held1(lance(-0.50, 1.36, [WHITE, C('#a8201f')], { r: 0.0115, long: 0.42, deep: 0.10, stripes: C('#a8201f'), c: C('#d8cfb8') }), STYLE.lance), extras: [[wings], ['melee', 'sidearm'], [hipSabre(false)], [band(C('#c9a544'), 0.010, { mat: M.leather })]], boots: C('#a8761f'), face: [0, 1], collar: C('#8f2320') }),
  cuirassier1632: (h) => { const s = gentleman(h, { kind: 'cav', coat: C('#2a2624'), legs: C('#4a3a2c'), armour: C('#4d5156'), hat: 'pot', arms: held1(sword('pallasch', IRON), STYLE.sabre), extras: [[(b) => { b.part('m_platearms', { col: C('#4d5156'), mat: M.steel }); }], [band(C('#a3201f'), 0.023)], [hipSword(BLACK, null, 0.38)]], boots: C('#3a2a1c') }); return s; },
  ironside: (h) => gentleman(h, { kind: 'cav', coat: C('#bd9a62'), legs: C('#6d2a22'), armour: C('#6a7076'), hat: 'pot', arms: held1(sword('pallasch', IRON), STYLE.sabre), extras: [[band(C('#9a7443'), 0.014, { mat: M.leather })], [hipSword(BLACK, null, 0.38)], [gloves(C('#b08a52'))]], boots: C('#4a3020') }),
  dragoon1757: (h) => regular(h, { kind: 'cav', k: { coat: C('#7f9fbd'), cuffs: C('#b04a42'), lining: C('#b04a42'), legs: C('#d9cba6') }, cut: { feetCol: BLACK, waist: BUFF }, arms: held1(sword('pallasch'), STYLE.sabre), extras: [[band(WHITE, 0.013, { side: 1, mat: M.leather })], [hipSword(BROWN, null, 0.38)], [gloves(BUFF)]] }),
  cuirassier1812: (h) => regular(h, { kind: 'cav', k: { coat: C('#26335a'), cuffs: C('#a8261f'), legs: C('#dcd3ba') }, cut: { skirt: 'short', lapel: null, vest: null, straps: null, n: 0 }, armour: C('#b4b8bd'), hat: { type: 'casque', bowl: C('#b4b8bd'), plume: C('#a8261f') }, arms: held1(sword('pallasch'), STYLE.sabre), extras: [[rivets], [epaulettes(C('#a8261f'), { mat: M.cloth2, up: 0.0045 })], [hipSword(C('#9aa0a6'), null, 0.40)], [gloves(BUFF)]] }),
  grey: (h) => regular(h, { kind: 'cav', k: { coat: C('#9c2a22'), cuffs: C('#26335a'), legs: C('#85888a') }, cut: { lapel: null, vest: null, lace: null, n: 0, straps: C('#26335a'), legs: 'slacks', feet: 'shoe' }, hat: { type: 'bearskin' }, arms: held1(sword('pallasch', SILVER), STYLE.sabre), extras: [[frontLace(C('#d8b048'))], [band(WHITE, 0.0135, { side: 1, mat: M.leather })], [hipSword(C('#9aa0a6'), null, 0.40)], [gloves(WHITE)]] }),
  cossack: (h) => { const s = regular(h, { kind: 'cav', k: { coat: C('#27304a'), cuffs: C('#27304a'), legs: C('#27304a') }, cut: { lapel: null, n: 0, straps: null, collar: 'stand', collarCol: C('#a8261f'), cuffCol: C('#27304a') }, arms: held1(lance(-0.55, 1.20, null, { c: C('#a8261f') }), STYLE.lance), extras: [['melee', 'sidearm'], [sash(C('#a8261f'), { mat: M.cloth2, tails: false })], [hipSabre(false)], [(b) => { b.part('h_bearskin', { tag: { worn: true }, col: C('#1c1713'), mat: M.mane, move: ([x, y, z]) => [x, y > 0.96 ? 0.96 + (y - 0.96) * 0.62 : y, z] }); b.add(new THREE.SphereGeometry(1, 16, 10).scale(0.037, 0.030, 0.040).translate(0, 1.044, 0.020), { bone: B.head, col: C('#a8261f'), mat: M.cloth2, tag: { worn: true } }); }]] }); s.head = { ...s.head, head: 'none', hat: { type: 'none' } }; s.face = [1, 0]; return s; },
  uhlan: (h) => regular(h, { kind: 'cav', k: { coat: C('#26355c'), cuffs: C('#b03a2e'), legs: C('#4a4d52') }, cut: { lapel: 'plastron', lapelCol: C('#b03a2e'), rows: 2, straps: C('#b03a2e'), waist: WHITE }, hat: { type: 'czapka', col: BLACK, cockade: [BLACK, WHITE, BLACK] }, arms: held1(lance(-0.72, 1.04, [WHITE, BLACK], { long: 0.30, deep: 0.16 }), STYLE.lance), extras: [['melee', 'sidearm'], [band(WHITE, 0.010, { side: 1, mat: M.leather })], [hipSabre(false)]] }),
  cuirassier1914: (h) => regular(h, { kind: 'cav', k: { coat: C('#26335a'), legs: C('#a8332c') }, cut: { skirt: 'tunic', straps: null, n: 0, pockets: false, collar: 'stand', collarCol: C('#a8332c'), feetCol: BLACK, waist: null }, armour: C('#a9aeb4'), hat: { type: 'casque', covered: true }, arms: held1(sword('pallasch'), STYLE.sabre), extras: [[(b) => b.part('cuirass', { tag: { over: 1, gap: 0.006, keep: true, stiff: 0.12, lined: 'armhole' }, col: C('#7d6a4a'), mat: M.cloth2, out: 0.0045 })], [hipSword(C('#9aa0a6'), null, 0.40)], [gloves(C('#c2a06a'))]] }),
  redhorse: (h) => regular(h, { kind: 'cav', cut: { feetCol: BLACK, waist: BROWN, collar: 'fall', placket: false, n: 5 }, hat: { type: 'budenovka' }, arms: held1('kilij', STYLE.sabre), extras: [[band(BROWN, 0.0068, { side: 1, mat: M.leather })], [hipSabre()]] }),
};
/** The figure of the gallery: f from figures.json; kit from kitFor(). */
export const dressed = (f, kit) => (f.dress ? DRESS[f.dress]({ kit, year: f.year, nation: f.nation }) : figureSpec(kit, f.year, f.kind || 'inf', f.nation, { horseArcher: Boolean(f.bow) }));
