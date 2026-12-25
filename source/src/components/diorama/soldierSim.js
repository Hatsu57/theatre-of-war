// Body, weapon and cloth physics of the soldiers.
//
// Each man near enough to matter is posed here once per frame: skeleton, feet planted on the ground,
// weapon held as a rigid body that may not enter his own body, head, legs or horse (it swings about
// the grip until it is clear, and the arms follow it by inverse kinematics), hands locked to
// two-handed weapons, skirts and coat tails as hanging cloth (Verlet particles with gravity,
// inertia, wind and collisions) and, when he is killed, a ragdoll that drops his weapon and shield.
// The finished bones go to the GPU as dual quaternions in a texture, so the vertex shader only
// looks them up: far cheaper than posing the skeleton again for every vertex of every pass.
//
// Units are body heights (see soldierRig.js); the man's own frame: +y up, +z forward, +x his left.
import { TAUS, HAND_POSES, JOINTS } from './handPoses.js';
import { B, PIV, PAR, RIDER_OFF, HAND_C, STYLE, NPOSE, NSTYLE, PIKE_D, BRACE, poses } from './soldierRig.js';

export const XB = { string: 25, footL: 26, footR: 27, gearL: 28, gearR: 29, weapR: 30, weapL: 31,
  fing: 32, // fifteen finger bones of the left hand (index, middle, ring, little finger, thumb: three joints each), then of the right
  foreTL: 62, foreTR: 63, armTL: 64, armTR: 65, arrow: 66 }; // the wrist end of the forearm, and the elbow end of the upper arm: they turn about the bone
export const NBONES = 67;
export const NCOL = 12, NROW = 5;             // cloth particles round the waist × from waist to hem
export const WAIST = 0.6, CZ = 0.012;         // where skirts hang from, and the axis they hang round
const FOOT_BONES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 25, 26, 27, 28, 29, 30, 31, ...Array.from({ length: 35 }, (_, i) => 32 + i)];
const ALL_BONES = Array.from({ length: NBONES }, (_, i) => i);
/** Texture columns: two texels a bone, then the cloth particles, then hips, knees and ankles. */
export function layout(mounted) {
  const list = mounted ? ALL_BONES : FOOT_BONES;
  const col = new Int16Array(NBONES).fill(0);
  list.forEach((b, i) => { col[b] = i; });
  const cloth = list.length * 2, legs = cloth + NCOL * NROW;
  return { list, col, cloth, legs, width: legs + 6 };
}

const { sin, cos, sqrt, abs, max, min, exp, floor, PI, atan2 } = Math;
const hypot = (x, y, z = 0) => sqrt(x * x + y * y + z * z); // (Math.hypot is many times slower)
const TAU = PI * 2;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (n) => { const s = sin(n * 91.345 + 7.13) * 43758.5453; return s - floor(s); };

// ---------- key poses, flat ----------
let KP = null;
function keyPoses() {
  if (KP) return KP;
  KP = new Float32Array(NSTYLE * NPOSE * 45);
  poses().forEach((st, s) => st.forEach((p, k) => {
    const o = (s * NPOSE + k) * 45;
    for (let b = 0; b < 13; b++) KP.set(p.ang[b], o + b * 3);
    KP.set(p.off, o + 39); KP.set(p.swing, o + 42);
  }));
  return KP;
}
// Where the left hand holds a two-handed weapon, as a distance along it, in each key pose (null: not on it).
const GRIP2 = {
  [STYLE.pike]: [null, PIKE_D, PIKE_D, PIKE_D, null, PIKE_D, PIKE_D, PIKE_D], [STYLE.musket]: [null, 0.22, 0.22, 0.22, null, 0.24, 0.22, 0.22], [STYLE.rifle]: [0.3, 0.22, 0.22, 0.22, null, 0.24, 0.22, 0.22], [STYLE.polearm]: [null, 0.28, 0.22, -0.2, null, 0.28, 0.28, 0.28],
};

// ---------- small quaternion kit on flat arrays; results of rot/xf land in rx, ry, rz ----------
const Q = new Float64Array(NBONES * 4), T = new Float64Array(NBONES * 3), A = new Float64Array(26 * 3);
let rx = 0, ry = 0, rz = 0, q0 = 0, q1 = 0, q2 = 0, q3 = 1;
function rot(b, x, y, z) {
  const i = b * 4, a = Q[i], c = Q[i + 1], d = Q[i + 2], w = Q[i + 3];
  const tx = 2 * (c * z - d * y), ty = 2 * (d * x - a * z), tz = 2 * (a * y - c * x);
  rx = x + w * tx + c * tz - d * ty; ry = y + w * ty + d * tx - a * tz; rz = z + w * tz + a * ty - c * tx;
}
function rotI(b, x, y, z) {
  const i = b * 4, a = -Q[i], c = -Q[i + 1], d = -Q[i + 2], w = Q[i + 3];
  const tx = 2 * (c * z - d * y), ty = 2 * (d * x - a * z), tz = 2 * (a * y - c * x);
  rx = x + w * tx + c * tz - d * ty; ry = y + w * ty + d * tx - a * tz; rz = z + w * tz + a * ty - c * tx;
}
function xf(b, x, y, z) { rot(b, x, y, z); const i = b * 3; rx += T[i]; ry += T[i + 1]; rz += T[i + 2]; }
/** Quaternion (q0..q3) turning a onto b by the shortest way. */
function arc(ax, ay, az, bx, by, bz) {
  const la = 1 / (sqrt(ax * ax + ay * ay + az * az) || 1), lb = 1 / (sqrt(bx * bx + by * by + bz * bz) || 1);
  ax *= la; ay *= la; az *= la; bx *= lb; by *= lb; bz *= lb;
  const d = ax * bx + ay * by + az * bz;
  if (d < -0.9999) { // opposite: any perpendicular axis
    let px = -az, py = 0, pz = ax; const l = hypot(px, pz); if (l < 1e-3) { px = 1; pz = 0; } else { px /= l; pz /= l; }
    q0 = px; q1 = py; q2 = pz; q3 = 0; return;
  }
  q0 = ay * bz - az * by; q1 = az * bx - ax * bz; q2 = ax * by - ay * bx; q3 = 1 + d;
  const l = 1 / sqrt(q0 * q0 + q1 * q1 + q2 * q2 + q3 * q3); q0 *= l; q1 *= l; q2 *= l; q3 *= l;
}
/** Bone b ← (q0..q3) · bone b (rotation only). */
function preQ(b) {
  const i = b * 4, x = Q[i], y = Q[i + 1], z = Q[i + 2], w = Q[i + 3];
  Q[i] = q3 * x + q0 * w + q1 * z - q2 * y; Q[i + 1] = q3 * y - q0 * z + q1 * w + q2 * x;
  Q[i + 2] = q3 * z + q0 * y - q1 * x + q2 * w; Q[i + 3] = q3 * w - q0 * x - q1 * y - q2 * z;
}
function setQ(b, x, y, z, w) { const l = 1 / (sqrt(x * x + y * y + z * z + w * w) || 1), i = b * 4; Q[i] = x * l; Q[i + 1] = y * l; Q[i + 2] = z * l; Q[i + 3] = w * l; }
function copyBone(d, s) { for (let k = 0; k < 4; k++) Q[d * 4 + k] = Q[s * 4 + k]; for (let k = 0; k < 3; k++) T[d * 3 + k] = T[s * 3 + k]; }
/** Place bone b so that its rest point (px,py,pz) lands on (x,y,z), keeping its rotation. */
function pin(b, px, py, pz, x, y, z) { rot(b, px, py, pz); const i = b * 3; T[i] = x - rx; T[i + 1] = y - ry; T[i + 2] = z - rz; }
function slerpTo(b, x, y, z, w, k) { // nlerp of bone b's rotation towards a quaternion
  const i = b * 4, s = Q[i] * x + Q[i + 1] * y + Q[i + 2] * z + Q[i + 3] * w < 0 ? -k : k, m = 1 - k;
  setQ(b, Q[i] * m + x * s, Q[i + 1] * m + y * s, Q[i + 2] * m + z * s, Q[i + 3] * m + w * s);
}

// ---------- skeleton ----------
const W5 = new Float64Array(8);
let gripW = 0, gripD = 0, armL = 0; // left hand on the weapon: how much, and where along it
/** Fills A with the bones' angles: key poses blended by what the man is doing, gait and breath on top. */
function angles(mounted, ph, loc, mel, dead, aim0, fire, style, seed, time, tr) {
  const K = keyPoses(), row = style * NPOSE * 45;
  const reload = style === STYLE.musket ? sst(0.35, 0.7, fire) * (1 - sst(2.4, 3.0, fire)) : 0;
  const aim = aim0 * (1 - reload);
  const rate = 0.55 + 0.4 * hash(seed * 13), t0 = time * rate + seed * 7, t = t0 - floor(t0);
  let wB = sst(0, 0.25, t) * (1 - sst(0.25, 0.36, t)), wA = sst(0.25, 0.36, t) * (1 - sst(0.5, 0.75, t)), wG = 0, second = 0, stag = 0;
  if (tr.duel) { // man against man (melee.js): the blow by its own clock, the parry, the stagger
    const e = tr.sw; wB = sst(0, 0.24, e) * (1 - sst(0.27, 0.4, e)); wA = sst(0.27, 0.4, e) * (1 - sst(0.52, 0.95, e)); wG = (tr.gd || 0) * (1 - wA - wB); second = tr.sv ? 1 : 0;
    stag = sst(0, 0.07, tr.stag) * (1 - sst(0.18, 0.6, tr.stag)) * mel * (1 - dead);
  }
  const wR = 1 - wA - wB - wG;
  const live = 1 - dead, calm = 1 - mel;
  W5[0] = (1 - aim) * calm * live; W5[1] = (aim * calm + wR * mel) * live; W5[2] = second ? 0 : wA * mel * live; W5[3] = second ? 0 : wB * mel * live; W5[4] = dead; W5[5] = wG * mel * live; W5[6] = second ? wB * mel * live : 0; W5[7] = second ? wA * mel * live : 0;
  for (let i = 0; i < 39; i++) A[i] = W5[0] * K[row + i] + W5[1] * K[row + 45 + i] + W5[2] * K[row + 90 + i] + W5[3] * K[row + 135 + i] + W5[4] * K[row + 180 + i];
  if (tr.duel) for (let k = 5; k < 8; k++) if (W5[k] > 0) for (let i = 0; i < 39; i++) A[i] += W5[k] * K[row + k * 45 + i];
  const P = (i) => W5[0] * K[row + i] + W5[1] * K[row + 45 + i] + W5[2] * K[row + 90 + i] + W5[3] * K[row + 135 + i] + W5[4] * K[row + 180 + i] + W5[5] * K[row + 225 + i] + W5[6] * K[row + 270 + i] + W5[7] * K[row + 315 + i];
  const g2 = GRIP2[style];
  gripW = 0; gripD = 0;
  if (g2) for (let k = 0; k < 8; k++) if (g2[k] !== null) { gripW += W5[k]; gripD += W5[k] * g2[k]; }
  if (gripW > 1e-4) gripD /= gripW;
  const foot = mounted ? 0 : 1, l1 = clamp(loc, 0, 1), l2 = clamp(loc - 1, 0, 1), w = l1 * foot, r = l2 * foot;
  const s = sin(ph), c = cos(ph), kick = exp(-fire * 10) * (fire >= 0 ? 1 : 0), recoil = kick * aim0;
  off[0] = P(39); off[1] = P(40) + (-0.012 * w * (1 - abs(s)) - 0.025 * r) * live; off[2] = P(41) - 0.012 * kick;
  const amp = (0.42 + 0.43 * r) * w * live, kn = (0.8 + 0.9 * r) * w * live;
  A[21] -= amp * s; A[27] += amp * s;
  A[24] += kn * max(0, c) ** 1.4 + 0.08 * w * live; A[30] += kn * max(0, -c) ** 1.4 + 0.08 * w * live;
  A[1] += 0.09 * w * s * live;
  A[4] -= 0.11 * w * s * live;
  A[3] += (0.04 * w + 0.22 * r) * live * calm + 0.015 * sin(time * 1.4 + seed * 40) * live - 0.12 * recoil;
  if (mounted) A[3] += (0.07 * l2 * sin(ph + 0.9) + 0.03 * l1 * sin(ph * 2)) * live;
  // standing men shift their weight and look about
  const idle = (1 - w) * (1 - aim0) * calm * live * foot;
  A[2] += 0.022 * sin(time * 0.31 + seed * 23) * idle; A[5] -= 0.03 * sin(time * 0.31 + seed * 23) * idle;
  A[7] += 0.28 * sin(time * 0.23 + seed * 31) * (1 - w) * (1 - aim0) * calm * live; A[6] -= 0.1 * recoil;
  for (let side = 1; side >= -1; side -= 2) {
    const free = P(side > 0 ? 42 : 43) * calm * live, a = side > 0 ? 9 : 15;
    if (side > 0) armL = free;
    A[a] += side * (0.32 + 0.43 * r) * s * w * free + 0.03 * sin(time * 0.7 + seed * 9 + side) * free;
    A[a + 3] -= (0.12 + 1.03 * r) * w * free;
  }
  A[15] += 0.1 * recoil; A[36] -= 0.32 * recoil;
  if (stag > 0) { A[3] -= 0.42 * stag; A[4] += (seed - 0.5) * 0.7 * stag; A[6] -= 0.25 * stag; off[2] -= 0.05 * stag; if (!mounted) { A[21] -= 0.25 * stag; A[24] += 0.3 * stag; } }
  if (!mounted && tr.kneel) { // down on the right knee, the left foot planted before him, sitting back a little
    const k = tr.kneel * live, j = (seed - 0.5) * 0.16, L = [-1.4 + j, 0.05, 0.1, 1.42 - j, 0, 0, 0.06, -0.12, -0.1, 1.8, 0, 0];
    for (let i = 0; i < 12; i++) A[21 + i] += (L[i] - A[21 + i]) * k;
    A[3] += 0.12 * k * calm; off[2] -= 0.03 * k;
  }
  if (mounted && tr.tw) { const y = tr.tw * mel * live; A[4] += y * 0.7; A[7] += y * 0.45; }
  if (dead > 0) {
    const h1 = hash(seed * 3.1) - 0.5, h2 = hash(seed * 5.7) - 0.5;
    A[9] += dead * h1 * 1.2; A[11] += dead * h2 * 0.8; A[15] += dead * h2 * 1.6; A[17] += dead * h1 * 0.8;
    A[21] += dead * h1 * 0.8; A[27] += dead * h2 * 0.8; A[7] += dead * h1 * 1.5;
  }
  if (!mounted) return;
  for (let i = 39; i < 75; i++) A[i] = 0;
  const g = l2, wh = l1;
  A[39] = (0.06 * g * sin(ph + 0.6) + 0.01 * wh * sin(ph * 2)) * live;
  A[42] = (-0.14 * g * sin(ph + 0.3) + 0.04 * wh * sin(ph * 2 + 1) + 0.06 * (1 - wh) * sin(time * 0.4 + seed * 20)) * live + dead * 0.5;
  A[45] = 0.08 * wh * sin(ph * 2) * live + 0.05 * sin(time * 0.9 + seed * 11) * (1 - wh) * live;
  A[72] = -0.15 - 0.55 * g; A[73] = 0.25 * sin(time * 1.6 + seed * 17) * (1 - g);
  const ha = (0.32 + 0.3 * g) * wh;
  for (let leg = 0; leg < 4; leg++) {
    const lp = ph + 6.2832 * ([0.25, 0.75, 0, 0.5][leg] * (1 - g) + [0.55, 0.65, 0, 0.1][leg] * g), front = leg < 2, i = 48 + leg * 6;
    A[i] = -ha * sin(lp) * live + dead * (front ? -0.5 : 0.6);
    A[i + 3] = (front ? 1 : -1) * (0.9 + 0.7 * g) * wh * max(0, cos(lp)) ** 1.3 * live + dead * (front ? 0.2 : -0.2);
  }
  const rear = (tr.rear || 0) * live;
  if (rear > 0) { A[48] -= 0.75 * rear; A[51] += 1.5 * rear; A[54] -= 0.45 * rear; A[57] += 1.25 * rear; A[42] -= 0.22 * rear; A[45] += 0.25 * rear; A[60] += 0.4 * rear; A[66] += 0.4 * rear; }
  hoff = (0.035 * g * sin(ph + 1.2) + 0.012 * wh * abs(sin(ph * 2))) * live - dead * 0.25;
}
const off = new Float64Array(3);
let hoff = 0;

function bone(b, ox, oy, oz) {
  const i = b * 3, X = A[i] / 2, Y = A[i + 1] / 2, Z = A[i + 2] / 2, p = PIV[b], par = PAR[b];
  const s1 = sin(X), c1 = cos(X), s2 = sin(Y), c2 = cos(Y), s3 = sin(Z), c3 = cos(Z);
  const x = s1 * c2 * c3 + c1 * s2 * s3, y = c1 * s2 * c3 - s1 * c2 * s3, z = c1 * c2 * s3 - s1 * s2 * c3, w = c1 * c2 * c3 + s1 * s2 * s3;
  const j = b * 4;
  let wx = p[0] + ox, wy = p[1] + oy, wz = p[2] + oz;
  if (par >= 0 || (b === 0 && riding)) {
    const pr = b === 0 ? B.horse : par, k = pr * 4, a = Q[k], c = Q[k + 1], d = Q[k + 2], e = Q[k + 3];
    Q[j] = e * x + a * w + c * z - d * y; Q[j + 1] = e * y - a * z + c * w + d * x; Q[j + 2] = e * z + a * y - c * x + d * w; Q[j + 3] = e * w - a * x - c * y - d * z;
    xf(pr, wx, wy, wz); wx = rx; wy = ry; wz = rz;
  } else { Q[j] = x; Q[j + 1] = y; Q[j + 2] = z; Q[j + 3] = w; }
  pin(b, p[0], p[1], p[2], wx, wy, wz);
}
let riding = false;
function skeleton(mounted) {
  riding = mounted;
  if (mounted) { for (let b = 13; b < 25; b++) bone(b, 0, b === 13 ? hoff : 0, 0); bone(0, off[0] + RIDER_OFF[0], off[1] + RIDER_OFF[1], off[2] + RIDER_OFF[2]); } else bone(0, off[0], off[1], off[2]);
  for (let b = 1; b < 13; b++) bone(b, 0, 0, 0);
  copyBone(XB.gearL, 0); copyBone(XB.gearR, 0);
}

/**
 * Two-bone reach: turns upper bone u and lower bone l so the lower bone's rest point (ex,ey,ez)
 * meets the target, bending in the plane the limb is already bent in.
 */
let POLE = null; // which way the joint should point, when not simply where it points now
function reach(u, l, ex, ey, ez, tx, ty, tz) {
  const pu = PIV[u], pl = PIV[l];
  xf(u, pu[0], pu[1], pu[2]); const sx = rx, sy = ry, sz = rz;
  xf(l, pl[0], pl[1], pl[2]); const e0x = rx - sx, e0y = ry - sy, e0z = rz - sz;
  xf(l, ex, ey, ez); const w0x = rx - sx - e0x, w0y = ry - sy - e0y, w0z = rz - sz - e0z;
  const L1 = hypot(e0x, e0y, e0z), L2 = hypot(w0x, w0y, w0z);
  let dx = tx - sx, dy = ty - sy, dz = tz - sz, D = hypot(dx, dy, dz) || 1e-6;
  dx /= D; dy /= D; dz /= D; D = clamp(D, abs(L1 - L2) + 0.02, L1 + L2 - 5e-4);
  const a = (L1 * L1 - L2 * L2 + D * D) / (2 * D), h = sqrt(max(0, L1 * L1 - a * a));
  const bx = POLE ? POLE[0] : e0x, by = POLE ? POLE[1] : e0y, bz = POLE ? POLE[2] : e0z, k = bx * dx + by * dy + bz * dz;
  let px = bx - dx * k, py = by - dy * k, pz = bz - dz * k, pl2 = hypot(px, py, pz);
  if (pl2 < 1e-4) { px = -dx * dy; py = 1 - dy * dy; pz = -dz * dy; px = -px; py = -py; pz = -pz; pl2 = hypot(px, py, pz) || 1; }
  px /= pl2; py /= pl2; pz /= pl2;
  const gx = dx * a + px * h, gy = dy * a + py * h, gz = dz * a + pz * h;
  arc(e0x, e0y, e0z, gx, gy, gz);
  preQ(u); preQ(l);
  // the lower bone turned with the upper; now aim it
  const cx = q1 * w0z - q2 * w0y, cy = q2 * w0x - q0 * w0z, cz = q0 * w0y - q1 * w0x;
  const vx = w0x + 2 * (q3 * cx + q1 * cz - q2 * cy), vy = w0y + 2 * (q3 * cy + q2 * cx - q0 * cz), vz = w0z + 2 * (q3 * cz + q0 * cy - q1 * cx);
  arc(vx, vy, vz, dx * D - gx, dy * D - gy, dz * D - gz);
  preQ(l);
  pin(u, pu[0], pu[1], pu[2], sx, sy, sz);
  pin(l, pl[0], pl[1], pl[2], sx + gx, sy + gy, sz + gz);
}
/** Swings the elbow round the shoulder–hand line by angle a. */
function swivel(u, l, h, a) {
  const pu = PIV[u], ph = PIV[h];
  xf(u, pu[0], pu[1], pu[2]); const sx = rx, sy = ry, sz = rz;
  xf(l, ph[0], ph[1], ph[2]); let x = rx - sx, y = ry - sy, z = rz - sz; const L = hypot(x, y, z) || 1, s = sin(a / 2) / L;
  q0 = x * s; q1 = y * s; q2 = z * s; q3 = cos(a / 2); preQ(u); preQ(l);
  pin(u, pu[0], pu[1], pu[2], sx, sy, sz);
  xf(u, PIV[l][0], PIV[l][1], PIV[l][2]); pin(l, PIV[l][0], PIV[l][1], PIV[l][2], rx, ry, rz);
}

// ---------- colliders ----------
/**
 * A figure's collision shapes, measured from its own meshes by figureBind.js:
 *   torso, head: { y0, y1, ny, na, r } radius round the body's axis by height and direction;
 *   cones: [[bone, ax,ay,az, bx,by,bz, ra, rb], ...] thighs, shins, arms, and the horse's barrel, neck and head;
 *   wpR, wpL: [{ opt, pts: [x,y,z,...] }] points over the weapon and shield; gear: points of what hangs at the belt.
 */
let RIG = null;
const CN = new Float64Array(20 * 8); // posed cones: a(3) b(3) ra rb
let nCone = 0;
let steps = 14; // tries at clearing a weapon: fewer for men far off
function poseCones() {
  const L = RIG.cones; nCone = L.length;
  for (let i = 0; i < nCone; i++) { const c = L[i], o = i * 8; xf(c[0], c[1], c[2], c[3]); CN[o] = rx; CN[o + 1] = ry; CN[o + 2] = rz; xf(c[0], c[4], c[5], c[6]); CN[o + 3] = rx; CN[o + 4] = ry; CN[o + 5] = rz; CN[o + 6] = c[7]; CN[o + 7] = c[8];
    if (i < 4 && RIG.full) { // a leg that swings out of the stance the skirt was cut round lifts it with its whole girth
      const dx = c[4] - c[1], dy = c[5] - c[2], dz = c[6] - c[3]; rot(0, dx, dy, dz); const k = 1 - (rx * (CN[o + 3] - CN[o]) + ry * (CN[o + 4] - CN[o + 1]) + rz * (CN[o + 5] - CN[o + 2])) / (dx * dx + dy * dy + dz * dz), w = clamp(k / 0.055, 0, 1), f = RIG.full[i];
      CN[o + 6] += (f[0] - c[7]) * w; CN[o + 7] += (f[1] - c[8]) * w;
    }
    // a box round each, to dismiss most points at a glance
    const R = max(c[7], c[8]) + 0.031, q = i * 6; for (let k = 0; k < 3; k++) { CB[q + k] = min(CN[o + k], CN[o + 3 + k]) - R; CB[q + 3 + k] = max(CN[o + k], CN[o + 3 + k]) + R; } }
  ball(0, 1, RIG.chest); ball(1, 0, RIG.belly); ball(2, 2, RIG.head);
}
const CB = new Float64Array(20 * 6), BALL = new Float64Array(12);
function ball(i, b, m) { const h = (m.y1 - m.y0) / 2; xf(b, 0, m.y0 + h, CZ); BALL[i * 4] = rx; BALL[i * 4 + 1] = ry; BALL[i * 4 + 2] = rz; BALL[i * 4 + 3] = (sqrt(h * h + m.max * m.max) + 0.03) ** 2; }
let hd = 0, hx = 0, hy = 0, hz = 0; // deepest contact: depth and the way out
function hitCone(i, x, y, z, r) {
  const q = i * 6; if (y < CB[q + 1] || y > CB[q + 4] || x < CB[q] || x > CB[q + 3] || z < CB[q + 2] || z > CB[q + 5]) return;
  const o = i * 8, ax = CN[o], ay = CN[o + 1], az = CN[o + 2], ux = CN[o + 3] - ax, uy = CN[o + 4] - ay, uz = CN[o + 5] - az;
  const t = clamp(((x - ax) * ux + (y - ay) * uy + (z - az) * uz) / (ux * ux + uy * uy + uz * uz + 1e-9), 0, 1);
  const dx = x - ax - ux * t, dy = y - ay - uy * t, dz = z - az - uz * t, R = CN[o + 6] + (CN[o + 7] - CN[o + 6]) * t + r, d2 = dx * dx + dy * dy + dz * dz;
  if (d2 >= R * R) return;
  const d = sqrt(d2) || 1e-6, dep = R - d;
  if (dep > hd) { hd = dep; hx = dx / d; hy = dy / d; hz = dz / d; }
}
export function polar(m, x, y, z) {
  let a = atan2(x, z - CZ) / TAU; if (a < 0) a += 1;
  const fa = a * m.na, fy = clamp((y - m.y0) / (m.y1 - m.y0), 0, 1) * (m.ny - 1), i = min(m.ny - 2, floor(fy)), j = floor(fa) % m.na, k = (j + 1) % m.na, u = fa - floor(fa), v = fy - i;
  const r = m.r, p = i * m.na, q = p + m.na;
  return (r[p + j] * (1 - u) + r[p + k] * u) * (1 - v) + (r[q + j] * (1 - u) + r[q + k] * u) * v;
}
function hitPolar(b, m, x, y, z, r) {
  const k0 = b === 1 ? 0 : b === 0 ? 4 : 8, sx = x - BALL[k0], sy = y - BALL[k0 + 1], sz = z - BALL[k0 + 2];
  if (sx * sx + sy * sy + sz * sz > BALL[k0 + 3]) return;
  rotI(b, x - T[b * 3], y - T[b * 3 + 1], z - T[b * 3 + 2]);
  const lx = rx, ly = ry, lz = rz;
  if (ly < m.y0 || ly > m.y1 + r) return;
  const dz = lz - CZ, d2 = lx * lx + dz * dz, far = m.max + r;
  if (d2 >= far * far) return;
  const d = sqrt(d2), dep = polar(m, lx, ly, lz) + r - d;
  if (dep <= 0) return;
  const top = m.y1 + r - ly;
  if (m.cap && top < dep) { if (top > hd) { rot(b, 0, 1, 0); hd = top; hx = rx; hy = ry; hz = rz; } return; }
  if (dep > hd) { const k = 1 / (d || 1e-6); rot(b, lx * k, 0, dz * k); hd = dep; hx = rx; hy = ry; hz = rz; }
}
const CLEAR = 0.005;
let skipToo = -9; // the other arm, when both hands are on the weapon
/** Deepest contact of a point with the man (and horse). skipArm: the arm that holds the thing. */
function hit(x, y, z, r, skipArm) {
  hd = 0;
  hitPolar(1, RIG.chest, x, y, z, r); hitPolar(0, RIG.belly, x, y, z, r); hitPolar(2, RIG.head, x, y, z, r);
  for (let i = 0; i < nCone; i++) if (i !== skipArm && i !== skipArm + 2 && i !== skipToo && i !== skipToo + 2) hitCone(i, x, y, z, r);
  if (!riding && -y + r * 0.5 > hd) { hd = -y + r * 0.5; hx = 0; hy = 1; hz = 0; }
  return hd;
}

const vis = (opt, mask, mel) => (opt < 0.5 ? true : opt === 4 ? mel > 0.5 : opt === 5 ? mel <= 0.5 : (mask >> opt) & 1);
const HR = [-PIV[11][0] - HAND_C[0], PIV[11][1] + HAND_C[1], PIV[11][2] + HAND_C[2]], HL = [-HR[0], HR[1], HR[2]];
export const GRIP_R = HR, GRIP_L = HL;
let gx = 0, gy = 0, gz = 0; // the grip being solved
/** Which side of the shield his right hand is on. */
function shieldSide() { xf(12, HR[0], HR[1], HR[2]); const x = rx, y = ry, z = rz; rotI(11, x - T[33], y - T[34], z - T[35]); return rz - HL[2] < 0 ? -1 : 1; }
/** Clears whatever hand h holds: swings it about the grip, or carries the hand away when the contact is at the grip. */
function clearHeld(h, lists, mask, mel, slide) {
  const R = h === 12 ? HR : HL, arm = h === 12 ? RIG.armR : RIG.armL;

  xf(h, R[0], R[1], R[2]); gx = rx; gy = ry; gz = rz; skipToo = !slide && gripW > 0.4 ? RIG.armL : -9;
  let moved = false;
  for (let it = 0; it < steps; it++) {
    let bd = 1e-4, bx = 0, by = 0, bz = 0, nx = 0, ny = 0, nz = 0;
    for (const L of lists) if (vis(L.opt, mask, mel)) for (let i = 0; i < L.pts.length; i += 3) {
      xf(h, L.pts[i], L.pts[i + 1], L.pts[i + 2]); const x = rx, y = ry, z = rz;
      if (hit(x, y, z, L.r + CLEAR, arm) > bd) { bd = hd; bx = x; by = y; bz = z; nx = hx; ny = hy; nz = hz; }
    }
    if (slide) for (const L of lists) if (L.plate && vis(L.opt, mask, mel)) for (let i = 0; i < 4; i++) for (let q = i & 1 ? 0.25 : 0.45; q < 1.01; q += 0.25) {
      // the flat of the shield against thighs, knees and shins
      const o = i * 8, x = CN[o] + (CN[o + 3] - CN[o]) * q, y = CN[o + 1] + (CN[o + 4] - CN[o + 1]) * q, z = CN[o + 2] + (CN[o + 5] - CN[o + 2]) * q, r = CN[o + 6] + (CN[o + 7] - CN[o + 6]) * q + 0.016;
      rotI(h, x - T[h * 3], y - T[h * 3 + 1], z - T[h * 3 + 2]); const lx = rx, lz = abs(rz - HL[2]), P = L.plate, f = (ry - P.y0) / (P.y1 - P.y0);
      if (f < -0.04 || f > 1.04) continue;
      const e = min(P.n - 1, max(0, floor(f * P.n))), w = P.w[e]; if (lz > w + r * 0.6) continue;
      const face = P.mid - P.bend * min(lz, w) * min(lz, w), dep = lx + r - face;
      if (dep > bd && lx < face + 0.22) { bd = min(dep, 0.08); bx = x; by = y; bz = z; rot(h, 1, 0, 0); nx = rx; ny = ry; nz = rz; }
    }
    if (!slide && !RIG.mounted && RIG.wpL.length) for (const S of RIG.wpL) if (S.plate && vis(S.opt, mask, mel)) for (const L of lists) if (vis(L.opt, mask, mel) && L.pts.length > 5) {
      // a shaft or blade passes beside his own shield, never through the board
      const P = S.plate, n = L.pts.length; let px = 0, py = 0, pz = 0, pd = 0, has = false;
      for (let i = 0; i < n; i += 3) {
        xf(12, L.pts[i], L.pts[i + 1], L.pts[i + 2]); const wx = rx, wy = ry, wz = rz; rotI(11, wx - T[33], wy - T[34], wz - T[35]); const lz = rz - HL[2], d = rx - (P.mid - P.bend * min(lz * lz, 0.05)) - 0.008;
        if (has && ((d > 0) !== (pd > 0) || abs(d) < L.r + 0.006)) {
          const k = (d > 0) !== (pd > 0) ? pd / (pd - d) : 1, y = py + (ry - py) * k, z = pz + (lz - pz) * k, f = (y - P.y0) / (P.y1 - P.y0);
          if (f > 0 && f < 1 && hypot(rx - px, ry - py, lz - pz) < 0.4) { const w = P.w[min(P.n - 1, floor(f * P.n))] + L.r + 0.008 - abs(z), sg = shieldSide(); const need = z * sg > 0 ? w : w + 2 * abs(z); if (abs(z) < P.w[min(P.n - 1, floor(f * P.n))] + L.r && need > bd) { bd = min(need, 0.12); bx = wx; by = wy; bz = wz; rot(11, 0, 0, sg); nx = rx; ny = ry; nz = rz; rotI(11, wx - T[33], wy - T[34], wz - T[35]); } }
        }
        px = rx; py = ry; pz = lz; pd = d; has = true;
      }
    }
    hit(gx, gy, gz, 0.03, arm);
    if (hd > bd) { bd = hd; bx = gx; by = gy; bz = gz; nx = hx; ny = hy; nz = hz; }
    if (bd <= 1.01e-4) break;
    moved = true; bd *= 1.08;
    const lx = bx - gx, ly = by - gy, lz = bz - gz, l2 = lx * lx + ly * ly + lz * lz;
    let ax = ly * nz - lz * ny, ay = lz * nx - lx * nz, az = lx * ny - ly * nx; const al = hypot(ax, ay, az), l = sqrt(l2);
    if (l > 0.07 && al > l * 0.35) {
      const turn = slide ? 0.45 : 0.85, ang = min(0.35, (bd * turn) / al), s = sin(ang / 2) / al;
      q0 = ax * s; q1 = ay * s; q2 = az * s; q3 = cos(ang / 2); preQ(h);
      const m = bd * (1 - turn); gx += nx * m; gy += ny * m; gz += nz * m;
    } else { gx += nx * bd; gy += ny * bd; gz += nz * bd; }
    pin(h, R[0], R[1], R[2], gx, gy, gz);
  }
  skipToo = -9; return moved;
}
/** Arm after hand: reach the hand's place, then keep the elbow and forearm out of the body. */
function follow(u, l, h) {
  const p = PIV[h], s = h === 11 ? 1 : -1;
  xf(h, p[0], p[1], p[2]); reach(u, l, p[0], p[1], p[2], rx, ry, rz);
  clearElbow(u, l, h, s);
  xf(l, p[0], p[1], p[2]); pin(h, p[0], p[1], p[2], rx, ry, rz);
}
const HELD = new Float64Array(7); // the part of the weapon behind the fist: two ends and thickness
/** How deep the arm is in the body, the belt gear or the weapon it holds. */
function elbowDepth(u, l, h, stick) {
  const e = PIV[l], w = PIV[h], a = PIV[u], R = RIG.rFore; let d = 0;
  for (let k = 0; k < 5; k++) {
    if (k < 3) { const t = k * 0.33; xf(l, e[0] + (w[0] - e[0]) * t, e[1] + (w[1] - e[1]) * t, e[2] + (w[2] - e[2]) * t); }
    else { const t = k === 3 ? 0.67 : 0.4; xf(u, a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t, a[2] + (e[2] - a[2]) * t); }
    const x = rx, y = ry, z = rz; hd = 0;
    if (k < 4) { hitPolar(1, RIG.chest, x, y, z, R * 0.8); if (k < 3) hitPolar(0, RIG.belly, x, y, z, R * 0.8); }
    for (let i = RIG.gear0; i < RIG.gear1; i++) hitCone(i, x, y, z, R);
    d += hd;
    if (stick) {
      const ux = HELD[3] - HELD[0], uy = HELD[4] - HELD[1], uz = HELD[5] - HELD[2], t = clamp(((x - HELD[0]) * ux + (y - HELD[1]) * uy + (z - HELD[2]) * uz) / (ux * ux + uy * uy + uz * uz), 0, 1);
      d += max(0, HELD[6] + (k > 2 ? R * 1.15 : R) - hypot(x - HELD[0] - ux * t, y - HELD[1] - uy * t, z - HELD[2] - uz * t));
    }
  }
  return d;
}
function clearElbow(u, l, h, s) {
  // what sticks out behind the fist (a butt, the end of a shaft) and would lie in the forearm
  let stick = false;
  if (s < 0 && RIG.back) {
    const b = tailOf(); if (b < -0.09) { stick = true; xf(12, HR[0], HR[1], HR[2] - 0.075); HELD[0] = rx; HELD[1] = ry; HELD[2] = rz; xf(12, HR[0], HR[1], HR[2] + max(b, -0.45)); HELD[3] = rx; HELD[4] = ry; HELD[5] = rz; HELD[6] = 0.022; }
  }
  let d = elbowDepth(u, l, h, stick);
  if (d < 1e-3) return;
  // swing the elbow both ways round, keep the best place
  let turned = 0, best = d, at = 0;
  for (const dir of [1, -1]) {
    swivel(u, l, h, -turned); turned = 0; let worse = 0;
    for (let k = 0; k < 9 && worse < 4; k++) { swivel(u, l, h, dir * 0.17); turned += dir * 0.17; const e = elbowDepth(u, l, h, stick); if (e < best - 1e-5) { best = e; at = turned; worse = 0; } else worse++; if (e < 1e-3) break; }
    if (best < 1e-3) break;
  }
  if (at !== turned) swivel(u, l, h, at - turned);
}
/** A short hilt passes beside the wrist, not into it: the wrist cannot fold the weapon back along the arm. */
let nowMask = 0, nowMel = 0;
function tailOf() { let b = 0; for (const L of RIG.wpR) if (L.back < b && vis(L.opt, nowMask, nowMel)) b = L.back; return b; }

// ---------- feet ----------
export const STIRRUP = [0.232, 0.585, 0.03];
/** The rider's legs: feet in the stirrups, knees round the outside of the horse's barrel. */
function ride() {
  const barrel = RIG.barrel;
  for (const [u, l, s] of [[7, 8, 1], [9, 10, -1]]) {
    xf(13, s * STIRRUP[0], STIRRUP[1] + 0.045, STIRRUP[2] - 0.03); const tx = rx, ty = ry, tz = rz;
    for (let k = 0; k < 7; k++) {
      rot(13, s * (0.35 + k * 0.3), 0.1, 0.9); POLE = [rx, ry, rz];
      reach(u, l, s * ANK[0], ANK[1], ANK[2], tx, ty, tz); POLE = null;
      const c = RIG.cones[barrel]; xf(13, c[1], c[2], c[3]); const ay = ry, ax = rx; xf(l, s * PIV[8][0], PIV[8][1], PIV[8][2]);
      if (hypot(rx - ax, ry - ay) > c[7] + 0.058) break;
    }
  }
}
const ANK = [0.06, 0.055, -0.004];
function plant(mounted, loc, dead, gsx, gsz, kneel = 0) {
  const legs = [[7, 8, XB.footL, 1], [9, 10, XB.footR, -1]];
  const y = [0, 0];
  if (mounted) ride();
  if (!mounted && dead < 0.5) {
    for (let i = 0; i < 2; i++) { xf(legs[i][1], legs[i][3] * ANK[0], ANK[1], ANK[2]); y[i] = ry - ANK[1] - rx * gsx - rz * gsz; }
    const low = kneel > 0.5 ? y[0] : min(y[0], y[1]);
    for (let b = 0; b < 13; b++) T[b * 3 + 1] -= low;
    T[XB.gearL * 3 + 1] -= low; T[XB.gearR * 3 + 1] -= low;
    y[0] -= low; y[1] -= low;
    const k = 1 - sst(0.1, 0.4, loc);
    // standing or fighting: both feet on the ground
    if (k > 0) for (let i = 0; i < (kneel > 0.5 ? 1 : 2); i++) if (y[i] > 0.002) {
      const [u, l, , s] = legs[i]; xf(l, s * ANK[0], ANK[1], ANK[2]);
      reach(u, l, s * ANK[0], ANK[1], ANK[2], rx, ry - y[i] * k, rz); y[i] *= 1 - k;
    }
  }
  for (let i = 0; i < 2; i++) {
    const [, l, f, s] = legs[i];
    copyBone(f, l);
    if (dead < 0.5 && !(kneel > 0.5 && i)) { // (kneeling, the hinder foot stands on its toes)
      rot(l, 0, 0, 1);
      const a = atan2(rx, rz) / 2, n = 1 / sqrt(1 + gsx * gsx + gsz * gsz), k = mounted ? 0.9 : 1 - 0.75 * sst(0.015, 0.11, y[i]);
      // level with the ground, heading the way the shin faces
      arc(0, 1, 0, -gsx * n, n, -gsz * n);
      const cy = cos(a), sy = sin(a), hx2 = q0 * cy - q2 * sy, hy2 = q3 * sy + q1 * cy, hz2 = q2 * cy + q0 * sy, hw2 = q3 * cy - q1 * sy;
      slerpTo(f, hx2, hy2, hz2, hw2, k);
    }
    xf(l, s * ANK[0], ANK[1], ANK[2]); pin(f, s * ANK[0], ANK[1], ANK[2], rx, ry, rz);
  }
}

// ---------- cloth ----------
const X = new Float64Array(NCOL * NROW * 3), Y = new Float64Array(NCOL * NROW * 3);
const N = NCOL * NROW;
let grav = [0, -1, 0];
/** Pushes a cloth particle out of the legs, forearms, horse and weapon; ox,oz: outward at rest. */
function clothHit(o, ox, oy, oz, th, gsx, gsz) {
  for (let pass = 0; pass < 2; pass++) {
    let any = false;
    for (let i = 0; i < nCone; i++) {
      if (i === RIG.armL || i === RIG.armR || (i >= RIG.gear0 && i < RIG.gear1)) continue;
      hd = 0; hitCone(i, Y[o], Y[o + 1], Y[o + 2], th);
      if (hd <= 0) continue;
      any = true;
      // legs push the cloth outwards, never through to the inside; what is outside the cloth presses it in
      if (i < 4) { let nx = hx + ox * 0.7, ny = hy + oy * 0.7, nz = hz + oz * 0.7; const l = hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; const d = hd / max(0.35, nx * hx + ny * hy + nz * hz); Y[o] += nx * d; Y[o + 1] += ny * d; Y[o + 2] += nz * d; }
      else { Y[o] += hx * hd; Y[o + 1] += hy * hd; Y[o + 2] += hz * hd; }
    }
    if (!any) break;
  }
  const g = Y[o] * gsx + Y[o + 2] * gsz + 0.008; if (Y[o + 1] < g) Y[o + 1] = g;
}
const OUT = new Float64Array(NCOL * 3);
function clothFrame() {
  for (let j = 0; j < NCOL; j++) { const a = (j / NCOL) * TAU; rot(0, sin(a), 0, cos(a)); OUT[j * 3] = rx; OUT[j * 3 + 1] = ry; OUT[j * 3 + 2] = rz; }
  const R = RIG.cloth.rest;
  for (let i = 0; i < N; i++) { xf(0, R[i * 3], R[i * 3 + 1], R[i * 3 + 2]); X[i * 3] = rx; X[i * 3 + 1] = ry; X[i * 3 + 2] = rz; }
}
/** Cloth at rest over the current pose: hung from the waist, draped over the legs (all but the nearest men). */
function drape(seed, time, gsx, gsz) {
  const len = RIG.cloth.len;
  for (let j = 0; j < NCOL; j++) {
    const oj = j * 3, w = 0.05 * sin(time * 1.3 + seed * 50 + j * 0.9);
    Y[oj] = X[oj]; Y[oj + 1] = X[oj + 1]; Y[oj + 2] = X[oj + 2];
    for (let r = 1; r < NROW; r++) {
      const i = r * NCOL + j, o = i * 3, p = o - NCOL * 3, L = len[i];
      let dx = (X[o] - X[p]) + (grav[0] * 0.25 + OUT[oj] * w) * L, dy = X[o + 1] - X[p + 1] + grav[1] * 0.25 * L, dz = (X[o + 2] - X[p + 2]) + (grav[2] * 0.25 + OUT[oj + 2] * w) * L;
      let l = L / (hypot(dx, dy, dz) || 1);
      Y[o] = Y[p] + dx * l; Y[o + 1] = Y[p + 1] + dy * l; Y[o + 2] = Y[p + 2] + dz * l;
      for (let k = 0; k < 2; k++) {
        clothHit(o, OUT[oj], OUT[oj + 1], OUT[oj + 2], RIG.cloth.th, gsx, gsz);
        if (k) break;
        dx = Y[o] - Y[p]; dy = Y[o + 1] - Y[p + 1]; dz = Y[o + 2] - Y[p + 2]; l = L / (hypot(dx, dy, dz) || 1);
        Y[o] = Y[p] + dx * l; Y[o + 1] = Y[p + 1] + dy * l; Y[o + 2] = Y[p + 2] + dz * l;
      }
    }
  }
}
const GRAV = 7.5;
/** Simulated cloth for the nearest men: st.x, st.p hold this man's particles between frames. */
function simulate(st, dt, seed, time, gsx, gsz) {
  const c = RIG.cloth, x = st.x, p = st.p, len = c.len, hor = c.hor;
  if (!st.cloth) { drape(seed, time, gsx, gsz); x.set(Y); p.set(Y); st.cloth = true; return; }
  // the ground moved under him: carry the old positions into his present frame, so the cloth trails
  if (st.shift) { const m = st.shift; for (let i = 0; i < N * 3; i += 3) for (const v of [x, p]) { const a = v[i], b = v[i + 1], d = v[i + 2]; v[i] = m[0] * a + m[4] * b + m[8] * d + m[12]; v[i + 1] = m[1] * a + m[5] * b + m[9] * d + m[13]; v[i + 2] = m[2] * a + m[6] * b + m[10] * d + m[14]; } }
  const n = dt > 0.02 ? 2 : 1, h = min(0.033, dt) / n, damp = 0.975 ** (h * 120), g = GRAV * h * h;
  const gust = 0.35 + 0.65 * sin(time * 0.7 + seed * 4) ** 2;
  for (let s = 0; s < n; s++) {
    for (let j = 0; j < NCOL * 3; j++) Y[j] = X[j];
    for (let i = NCOL; i < N; i++) {
      const o = i * 3, r = floor(i / NCOL) / (NROW - 1), oj = (i % NCOL) * 3, w = 1.1 * gust * r * sin(time * 2.7 + seed * 40 + (i % NCOL) * 0.8 + r * 2) * h * h;
      for (let k = 0; k < 3; k++) { let v = (x[o + k] - p[o + k]) * damp; v = clamp(v, -0.05, 0.05); Y[o + k] = x[o + k] + v + grav[k] * g + OUT[oj + k] * w; }
    }
    for (let it = 0; it < 4; it++) {
      for (let i = NCOL; i < N; i++) {
        const o = i * 3, q = o - NCOL * 3, w = i < NCOL * 2 ? 1 : 0.5;
        // the cut of the garment: heavy cloth keeps some of its own shape
        for (let k = 0; k < 3; k++) Y[o + k] += (X[o + k] - Y[o + k]) * c.stiff;
        const dx = Y[o] - Y[q], dy = Y[o + 1] - Y[q + 1], dz = Y[o + 2] - Y[q + 2], l = hypot(dx, dy, dz) || 1e-6, e = (l - len[i]) / l;
        Y[o] -= dx * e * w; Y[o + 1] -= dy * e * w; Y[o + 2] -= dz * e * w;
        if (w < 1) { Y[q] += dx * e * 0.5; Y[q + 1] += dy * e * 0.5; Y[q + 2] += dz * e * 0.5; }
      }
      for (let i = NCOL; i < N; i++) {
        const j = i % NCOL, o = i * 3, q = (i - j + ((j + 1) % NCOL)) * 3, dx = Y[q] - Y[o], dy = Y[q + 1] - Y[o + 1], dz = Y[q + 2] - Y[o + 2], l = hypot(dx, dy, dz) || 1e-6, L = hor[i];
        const e = l > L ? (l - L) / l : l < L * 0.65 ? (l - L * 0.65) / l : 0; if (!e) continue;
        Y[o] += dx * e * 0.5; Y[o + 1] += dy * e * 0.5; Y[o + 2] += dz * e * 0.5; Y[q] -= dx * e * 0.5; Y[q + 1] -= dy * e * 0.5; Y[q + 2] -= dz * e * 0.5;
      }
      if (it & 1) for (let i = NCOL; i < N; i++) { const oj = (i % NCOL) * 3; clothHit(i * 3, OUT[oj], OUT[oj + 1], OUT[oj + 2], c.th, gsx, gsz); }
    }
    p.set(x); x.set(Y);
  }
}
/** What hangs at the belt lies on the outside of the skirts and thigh. */
function hang(b, pts) {
  copyBone(b, 0);
  if (!pts.length) return;
  const c = RIG.cloth;
  let top = 0, low = 0, yt = -1, yl = 9;
  const need = (i) => {
    const px = pts[i], py = pts[i + 1], pz = pts[i + 2];
    let a = atan2(px, pz - CZ) / TAU; if (a < 0) a += 1;
    const fa = a * NCOL, j = floor(fa) % NCOL, k = (j + 1) % NCOL, u = fa - floor(fa);
    const ox = OUT[j * 3] * (1 - u) + OUT[k * 3] * u, oy = OUT[j * 3 + 1] * (1 - u) + OUT[k * 3 + 1] * u, oz = OUT[j * 3 + 2] * (1 - u) + OUT[k * 3 + 2] * u;
    xf(b, px, py, pz); const x = rx, y = ry, z = rz; let d = 0;
    if (c) {
      const v = clamp((WAIST - py) / (WAIST - c.hem), 0, 1) * (NROW - 1), r = min(NROW - 2, floor(v)), f = v - r;
      let gxx = 0, gyy = 0, gzz = 0;
      for (let q = 0; q < 2; q++) for (let s = 0; s < 2; s++) { const w = (q ? f : 1 - f) * (s ? u : 1 - u), o = ((r + q) * NCOL + (s ? k : j)) * 3; gxx += Y[o] * w; gyy += Y[o + 1] * w; gzz += Y[o + 2] * w; }
      if ((WAIST - py) < (WAIST - c.hem) * 1.15) d = (gxx - x) * ox + (gyy - y) * oy + (gzz - z) * oz + c.thick + 0.004;
    }
    for (let i2 = 0; i2 < 4; i2++) { hd = 0; hitCone(i2, x, y, z, 0.004); if (hd > 0) d = max(d, hd / max(0.35, hx * ox + hy * oy + hz * oz)); }
    return d;
  };
  for (let i = 0; i < pts.length; i += 3) { const d = need(i); if (pts[i + 1] > yt) yt = pts[i + 1]; if (pts[i + 1] < yl) yl = pts[i + 1]; const m = pts[i + 1] > 0.55; if (m) top = max(top, d); else low = max(low, d); }
  const at = b === XB.gearL ? RIG.seatL : RIG.seatR, ax = at[0], az = at[1];
  rot(0, at[2], 0, at[3]); const ox = rx, oy = ry, oz = rz;
  xf(0, ax, 0.6, az); const x = rx + ox * top, y = ry + oy * top, z = rz + oz * top;
  if (low > top) { rot(0, -at[3], 0, at[2]); const s = sin(min(0.5, (low - top) / 0.13) / 2); q0 = rx * s; q1 = ry * s; q2 = rz * s; q3 = sqrt(1 - s * s); preQ(b); }
  pin(b, ax, 0.6, az, x, y, z);
  let left = 0; for (let i = 0; i < pts.length; i += 3) left = max(left, need(i));
  if (left > 0) pin(b, ax, 0.6, az, x + ox * left, y + oy * left, z + oz * left);
}

// ---------- ragdoll ----------
// Particles: hips, shoulders, head, elbows, hands, knees, ankles (left, right), then the weapon's two
// ends and three points of the shield.
const RP = [[0.055, 0.53, 0], [-0.055, 0.53, 0], [0.118, 0.818, 0], [-0.118, 0.818, 0], [0, 0.935, 0.012], PIV[4], PIV[6], PIV[11], PIV[12], PIV[8], PIV[10], ANK, [-ANK[0], ANK[1], ANK[2]]];
const RB = [0, 0, 1, 1, 2, 4, 6, 4, 6, 8, 10, 8, 10];
const RR = [0.075, 0.075, 0.055, 0.055, 0.07, 0.035, 0.035, 0.03, 0.03, 0.05, 0.05, 0.04, 0.04];
const RM = [1, 1, 1, 1, 1.2, 2, 2, 3, 3, 1.5, 1.5, 2.2, 2.2]; // inverse masses
const LINKS = [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2], [4, 2], [4, 3], [2, 5], [5, 7], [3, 6], [6, 8], [0, 9], [9, 11], [1, 10], [10, 12]].map(([a, b]) => [a, b, hypot(RP[a][0] - RP[b][0], RP[a][1] - RP[b][1], RP[a][2] - RP[b][2])]);
// least distances: how far joints fold and limbs close on the body
const APART = [[4, 0, 0.36], [4, 1, 0.36], [2, 7, 0.13], [3, 8, 0.13], [0, 11, 0.2], [1, 12, 0.2], [9, 10, 0.095], [11, 12, 0.085], [9, 12, 0.09], [10, 11, 0.09], [7, 0, 0.115], [8, 1, 0.115], [7, 1, 0.125], [8, 0, 0.125], [5, 0, 0.13], [6, 1, 0.13], [7, 4, 0.1], [8, 4, 0.1], [7, 8, 0.07], [9, 2, 0.24], [10, 3, 0.24], [7, 3, 0.1], [8, 2, 0.1]];
const NP = 18;
function startRag(tr, mask, mel) {
  const g = { x: new Float64Array(NP * 3), p: new Float64Array(NP * 3), age: 0, still: 0, rest: null, wp: null, sh: null };
  for (let i = 0; i < 13; i++) { xf(RB[i], RP[i][0], RP[i][1], RP[i][2]); g.x[i * 3] = rx; g.x[i * 3 + 1] = ry; g.x[i * 3 + 2] = rz; }
  const ext = (lists) => { let a = 0, b = 0, any = false; for (const L of lists) if (vis(L.opt, mask, mel)) { any = true; for (let i = 0; i < L.pts.length; i += 3) { a = min(a, L.pts[i + 2] - HR[2]); b = max(b, L.pts[i + 2] - HR[2]); } } return any ? [a, b] : null; };
  const w = ext(RIG.wpR);
  if (w) { g.wp = [w[0], w[1], w[1] - w[0]]; for (let k = 0; k < 2; k++) { xf(12, HR[0], HR[1], HR[2] + w[k]); g.x.set([rx, ry, rz], (13 + k) * 3); } g.wq = Float64Array.from(Q.subarray(48, 52)); }
  if (RIG.wpL.length) { g.sh = [[0, 0.16, 0], [0, -0.1, 0.13], [0, -0.1, -0.13]]; g.sh.forEach((s, k) => { xf(11, HL[0] + 0.056 + s[0], HL[1] + s[1], HL[2] + s[2]); g.x.set([rx, ry, rz], (15 + k) * 3); }); g.sq = Float64Array.from(Q.subarray(44, 48)); }
  g.p.set(g.x);
  // the blow: the whole body is thrown, the upper half more than the feet, which are on the ground
  const hit0 = tr.hit || [0, 0, 1.2], sd = tr.seed;
  for (let i = 0; i < NP; i++) {
    const y = clamp(g.x[i * 3 + 1] / 0.85, 0, 1), up = i >= 13 ? 0.5 : 0.25 + 0.95 * y;
    g.v = g.v || new Float64Array(NP * 3);
    g.v[i * 3] = hit0[0] * up + (hash(sd * 7.1) - 0.5) * 0.5 * y + g.x[i * 3 + 2] * (hash(sd * 3.3) - 0.5) * 3; g.v[i * 3 + 1] = hit0[1]; g.v[i * 3 + 2] = hit0[2] * up + (hash(sd * 9.7) - 0.5) * 0.5 * y - g.x[i * 3] * (hash(sd * 3.3) - 0.5) * 3;
    if (i === 9 || i === 10) g.v[i * 3 + 2] += 0.7 + hash(sd * 5 + i) * 0.8; // the knees give
  }
  return g;
}
const RAG_G = 12;
function stepRag(g, dt, gsx, gsz) {
  const x = g.x, p = g.p, n = 4, h = min(0.034, dt) / n;
  if (g.v) { for (let i = 0; i < NP * 3; i++) p[i] = x[i] - g.v[i] * h; g.v = null; g.h = h; }
  const kh = h / (g.h || h), m = 1 / sqrt(1 + gsx * gsx + gsz * gsz), nx = -gsx * m, ny = m, nz = -gsz * m;
  let fast = 0;
  const link = (a, b, L, lo) => {
    const i = a * 3, j = b * 3, dx = x[j] - x[i], dy = x[j + 1] - x[i + 1], dz = x[j + 2] - x[i + 2], l = hypot(dx, dy, dz) || 1e-6;
    if (lo && l >= L) return;
    const wa = a < 13 ? RM[a] : 2, wb = b < 13 ? RM[b] : 2, e = (l - L) / l / (wa + wb);
    x[i] += dx * e * wa; x[i + 1] += dy * e * wa; x[i + 2] += dz * e * wa; x[j] -= dx * e * wb; x[j + 1] -= dy * e * wb; x[j + 2] -= dz * e * wb;
  };
  for (let s = 0; s < n; s++) {
    const f = s ? 1 : kh;
    for (let i = 0; i < NP; i++) for (let k = 0; k < 3; k++) { const o = i * 3 + k, v = (x[o] - p[o]) * f * 0.996; p[o] = x[o]; x[o] += clamp(v, -0.12, 0.12) + (k === 1 ? -RAG_G * h * h : 0); }
    for (let it = 0; it < 6; it++) {
      for (const L of LINKS) link(L[0], L[1], L[2], false);
      for (const L of APART) link(L[0], L[1], L[2], true);
      // hinges: knees bend forwards, elbows backwards
      const ux = x[6] - x[9], uy = x[7] - x[10], uz = x[8] - x[11], tx = x[6] + x[9] - x[0] - x[3], ty = x[7] + x[10] - x[1] - x[4], tz = x[8] + x[11] - x[2] - x[5];
      let fx = uy * tz - uz * ty, fy = uz * tx - ux * tz, fz = ux * ty - uy * tx; const fl = 1 / (hypot(fx, fy, fz) || 1); fx *= fl; fy *= fl; fz *= fl;
      for (const [a, b, c, sg] of [[0, 9, 11, 1], [1, 10, 12, 1], [2, 5, 7, -1], [3, 6, 8, -1]]) {
        const i = a * 3, j = b * 3, k = c * 3, d = ((x[j] - (x[i] + x[k]) / 2) * fx + (x[j + 1] - (x[i + 1] + x[k + 1]) / 2) * fy + (x[j + 2] - (x[i + 2] + x[k + 2]) / 2) * fz) * sg;
        if (d < 0.004) { const e = (0.004 - d) * 0.5 * sg; x[j] += fx * e; x[j + 1] += fy * e; x[j + 2] += fz * e; x[i] -= fx * e * 0.5; x[i + 1] -= fy * e * 0.5; x[i + 2] -= fz * e * 0.5; x[k] -= fx * e * 0.5; x[k + 1] -= fy * e * 0.5; x[k + 2] -= fz * e * 0.5; }
      }
      if (g.wp) {
        link(13, 14, g.wp[2], false);
        // the fallen weapon lies on the man, not in him
        for (let i = 0; i < 13; i++) { const o = i * 3; const ax = x[39], ay = x[40], az = x[41], vx = x[42] - ax, vy = x[43] - ay, vz = x[44] - az, t = clamp(((x[o] - ax) * vx + (x[o + 1] - ay) * vy + (x[o + 2] - az) * vz) / (g.wp[2] * g.wp[2]), 0, 1), dx = ax + vx * t - x[o], dy = ay + vy * t - x[o + 1], dz = az + vz * t - x[o + 2], d = hypot(dx, dy, dz) || 1e-6, R = RR[i] + 0.012; if (d < R && g.age > 0.25) { const e = (R - d) / d / 2; for (const [q, w] of [[39, 1 - t], [42, t]]) { x[q] += dx * e * w * 1.6; x[q + 1] += dy * e * w * 1.6; x[q + 2] += dz * e * w * 1.6; p[q] += dx * e * w * 1.5; p[q + 1] += dy * e * w * 1.5; p[q + 2] += dz * e * w * 1.5; } } }
      }
      if (g.sh) {
        link(15, 16, 0.2907, false); link(15, 17, 0.2907, false); link(16, 17, 0.26, false);
        const cx = (x[45] + x[48] + x[51]) / 3, cy = (x[46] + x[49] + x[52]) / 3, cz = (x[47] + x[50] + x[53]) / 3;
        if (g.age > 0.2) for (let i = 0; i < 13; i++) { const o = i * 3, dx = cx - x[o], dy = cy - x[o + 1], dz = cz - x[o + 2], d = hypot(dx, dy, dz) || 1e-6, R = RR[i] + 0.16; if (d < R) { const e = min(0.012, (R - d) * 0.35) / d; for (const q of [45, 48, 51]) { x[q] += dx * e; x[q + 2] += dz * e; p[q] += dx * e; p[q + 2] += dz * e; } } }
      }
      for (let i = 0; i < NP; i++) {
        const o = i * 3, R = i < 13 ? RR[i] : 0.012, d = x[o] * nx + x[o + 1] * ny + x[o + 2] * nz - R;
        if (d < 0) {
          x[o] -= nx * d; x[o + 1] -= ny * d; x[o + 2] -= nz * d;
          // friction: contact kills most of the sliding
          const vx = x[o] - p[o], vz = x[o + 2] - p[o + 2]; p[o] += vx * 0.16; p[o + 2] += vz * 0.16;
          const vy = x[o + 1] - p[o + 1]; if (vy > 0) p[o + 1] += vy * 0.6;
        }
      }
    }
  }
  g.h = h; g.age += dt;
  for (let i = 0; i < NP * 3; i++) fast = max(fast, abs(x[i] - p[i]) / h);
  g.still = fast < 0.12 ? g.still + dt : 0;
}
/** Bones from the ragdoll's particles. */
function ragBones(g) {
  const x = g.x, V = (i, k) => x[i * 3 + k];
  const frame = (b, l, r, tx, ty, tz) => {
    // x axis from his right to his left, y up the trunk
    let ax = V(l, 0) - V(r, 0), ay = V(l, 1) - V(r, 1), az = V(l, 2) - V(r, 2); let n = 1 / (hypot(ax, ay, az) || 1); ax *= n; ay *= n; az *= n;
    let k = ax * tx + ay * ty + az * tz; tx -= ax * k; ty -= ay * k; tz -= az * k; n = 1 / (hypot(tx, ty, tz) || 1); tx *= n; ty *= n; tz *= n;
    const zx = ay * tz - az * ty, zy = az * tx - ax * tz, zz = ax * ty - ay * tx;
    const m = ax + ty + zz;
    if (m > 0) setQ(b, tz - zy, zx - az, ay - tx, 1 + m);
    else if (ax > ty && ax > zz) setQ(b, 1 + ax - ty - zz, tx + ay, zx + az, tz - zy);
    else if (ty > zz) setQ(b, tx + ay, 1 + ty - ax - zz, zy + tz, zx - az);
    else setQ(b, zx + az, zy + tz, 1 + zz - ax - ty, ay - tx);
  };
  const ux = V(2, 0) + V(3, 0) - V(0, 0) - V(1, 0), uy = V(2, 1) + V(3, 1) - V(0, 1) - V(1, 1), uz = V(2, 2) + V(3, 2) - V(0, 2) - V(1, 2);
  frame(0, 0, 1, ux, uy, uz); pin(0, 0, 0.53, 0, (V(0, 0) + V(1, 0)) / 2, (V(0, 1) + V(1, 1)) / 2, (V(0, 2) + V(1, 2)) / 2);
  frame(1, 2, 3, ux, uy, uz); xf(0, 0, 0.62, 0); const wx = rx, wy = ry, wz = rz; pin(1, 0, 0.62, 0, wx, wy, wz);
  const aim = (b, from, px, py, pz, ex, ey, ez, tx, ty, tz) => { // bone b hinged at rest point p, pointing its rest point e at t
    xf(from, px, py, pz); const sx = rx, sy = ry, sz = rz;
    for (let k = 0; k < 4; k++) Q[b * 4 + k] = Q[from * 4 + k];
    rot(b, ex - px, ey - py, ez - pz); arc(rx, ry, rz, tx - sx, ty - sy, tz - sz); preQ(b); pin(b, px, py, pz, sx, sy, sz);
  };
  const N2 = PIV[2]; aim(2, 1, N2[0], N2[1], N2[2], 0, 0.935, 0.012, V(4, 0), V(4, 1), V(4, 2));
  for (const [u, l, h, e, w] of [[3, 4, 11, 5, 7], [5, 6, 12, 6, 8]]) {
    aim(u, 1, ...PIV[u], ...PIV[l], V(e, 0), V(e, 1), V(e, 2)); aim(l, u, ...PIV[l], ...PIV[h], V(w, 0), V(w, 1), V(w, 2)); copyBone(h, l);
  }
  for (const [u, l, f, k, a, s] of [[7, 8, XB.footL, 9, 11, 1], [9, 10, XB.footR, 10, 12, -1]]) {
    aim(u, 0, ...PIV[u], ...PIV[l], V(k, 0), V(k, 1), V(k, 2)); aim(l, u, ...PIV[l], s * ANK[0], ANK[1], ANK[2], V(a, 0), V(a, 1), V(a, 2)); copyBone(f, l);
    // slack ankle: the toes fall away
    rot(l, 1, 0, 0); const q = sin(0.3); q0 = rx * q; q1 = ry * q; q2 = rz * q; q3 = cos(0.3); preQ(f); xf(l, s * ANK[0], ANK[1], ANK[2]); pin(f, s * ANK[0], ANK[1], ANK[2], rx, ry, rz);
  }
  copyBone(XB.weapR, 12); copyBone(XB.weapL, 11);
  if (g.wp) {
    const b = XB.weapR; setQ(b, g.wq[0], g.wq[1], g.wq[2], g.wq[3]); rot(b, 0, 0, 1); arc(rx, ry, rz, V(14, 0) - V(13, 0), V(14, 1) - V(13, 1), V(14, 2) - V(13, 2)); preQ(b); g.wq.set(Q.subarray(b * 4, b * 4 + 4));
    pin(b, HR[0], HR[1], HR[2] + g.wp[0], V(13, 0), V(13, 1), V(13, 2));
  }
  if (g.sh) {
    const b = XB.weapL, c = [0, 1, 2].map((k) => (V(15, k) + V(16, k) + V(17, k)) / 3);
    // the three points give the shield's plane; keep its painted face on the side it had
    frame2(b, g, V, c); pin(b, HL[0] + 0.056, HL[1] - 0.0133, HL[2], c[0], c[1], c[2]);
  }
}
function frame2(b, g, V, c) {
  const ux = V(15, 0) - c[0], uy = V(15, 1) - c[1], uz = V(15, 2) - c[2]; // shield's up (+y)
  const fx = V(16, 0) - V(17, 0), fy = V(16, 1) - V(17, 1), fz = V(16, 2) - V(17, 2); // its +z
  setQ(b, g.sq[0], g.sq[1], g.sq[2], g.sq[3]); rot(b, 0, 1, 0); arc(rx, ry, rz, ux, uy, uz); preQ(b);
  rot(b, 0, 0, 1); const ax = rx, ay = ry, az = rz; arc(ax, ay, az, fx, fy, fz); preQ(b); g.sq.set(Q.subarray(b * 4, b * 4 + 4));
}

// ---------- the man ----------
/**
 * Poses one man and writes his row of the bone texture.
 * out: Float32Array, at: first float of the row; st: his state between frames (or null: no history,
 * used for men who share a pose far away); level 0–1 simulates cloth and weapon sway, 2+ does not.
 */
export function poseMan(rig, lay, out, at, anim, act, tr, st, time, dt, level) {
  RIG = rig; steps = level < 2 ? 14 : 4;
  const mounted = rig.mounted, style = act[2] | 0, seed = act[3], mel = anim[2], gsx = tr.gx || 0, gsz = tr.gz || 0;
  let dead = anim[3];
  grav = st && st.g ? st.g : DOWN;
  let rag = null;
  if (!mounted && dead > 0) {
    if (tr.rag && tr.rag.rest) { out.set(tr.rag.rest, at); return; }
    if (!tr.rag) { angles(false, anim[0], anim[1], mel, 0, act[0], act[1], style, seed, time, tr); skeleton(false); plant(false, anim[1], 0, gsx, gsz); hands(style, 0, mel, tr, null, 0); tr.rag = startRag(tr, tr.mask, mel); }
    rag = tr.rag; stepRag(rag, dt, gsx, gsz); ragBones(rag); limp(); poseCones(); gripW = 0;
  } else {
    if (tr.rag) tr.rag = null;
    angles(mounted, anim[0], anim[1], mel, dead, act[0], act[1], style, seed, time, tr);
    skeleton(mounted); plant(mounted, anim[1], dead, gsx, gsz, tr.kneel || 0);
    hands(style, dead, mel, tr, level < 2 && dt > 0 && dt < 0.1 ? st : null, dt);
    if (dead > 0.5) limp(); else arms(style, act[0], level < 2 && dt > 0 && dt < 0.1 ? st : null, dt);
  }
  if (level < 2) remember(tr, dead);
  // the bow's string goes with the drawing hand
  copyBone(XB.string, XB.weapL);
  if (rig.string) {
    const d = rag ? 0 : W5[1] * clamp(act[0], 0, 1) * (act[1] >= 0 ? sst(0.5, 1.5, act[1]) : 1);
    if (d > 0) { const c = HAND_POSES[HP[1].a].c; xf(12, -c[0], c[1], c[2]); const x = rx, y = ry, z = rz; xf(XB.weapL, HL[0], HL[1] - BRACE, HL[2]); const i = XB.string * 3; T[i] += (x - rx) * d; T[i + 1] += (y - ry) * d; T[i + 2] += (z - rz) * d; }
    if (rag) copyBone(XB.string, XB.weapL);
  }
  clothFrame2(rag, st, level, dt, seed, time, gsx, gsz);
  hang(XB.gearL, rig.gearL); hang(XB.gearR, rig.gearR);
  if (rig.string) nock(!rag && W5[1] * act[0] > 0.45 && !(act[1] >= 0 && act[1] < 0.9));
  // ---- to the texture ----
  const list = lay.list;
  for (let i = 0; i < list.length; i++) {
    const b = list[i], q = b * 4, t = b * 3, o = at + i * 8, x = Q[q], y = Q[q + 1], z = Q[q + 2], w = Q[q + 3], a = T[t] / 2, c = T[t + 1] / 2, d = T[t + 2] / 2;
    out[o] = x; out[o + 1] = y; out[o + 2] = z; out[o + 3] = w;
    out[o + 4] = a * w + c * z - d * y; out[o + 5] = c * w + d * x - a * z; out[o + 6] = d * w + a * y - c * x; out[o + 7] = -(a * x + c * y + d * z);
  }
  if (rig.cloth) for (let i = 0, o = at + lay.cloth * 4; i < N; i++, o += 4) { out[o] = Y[i * 3]; out[o + 1] = Y[i * 3 + 1]; out[o + 2] = Y[i * 3 + 2]; }
  for (let i = 0, o = at + lay.legs * 4; i < 2; i++, o += 12) {
    const c = i * 2 * 8; for (let k = 0; k < 3; k++) { out[o + k] = CN[c + k]; out[o + 4 + k] = CN[c + 3 + k]; out[o + 8 + k] = CN[c + 8 + 3 + k]; }
    out[o + 3] = CN[c + 6]; out[o + 7] = CN[c + 7]; out[o + 11] = CN[c + 15];
  }
  if (rag && !rag.rest && (rag.still > 0.35 || rag.age > 5)) rag.rest = out.slice(at, at + lay.width * 4);
}
const DOWN = [0, -1, 0];
const QUIVER = [-0.075 + 0.0825, 0.56 + 0.224, -0.093 + 0.028], INTO = [-0.343, -0.932, -0.118]; // where an arrow's nock is in the quiver, and which way it points
/** The arrow: on the string and along the bow hand, or back in the quiver. */
function nock(drawn) {
  const b = XB.arrow, g = XB.gearR; let x, y, z, dx, dy, dz;
  if (drawn) { xf(XB.string, HL[0], HL[1] - BRACE, HL[2]); x = rx; y = ry; z = rz; xf(XB.weapL, HL[0] + 0.012, HL[1], HL[2] + 0.02); dx = rx - x; dy = ry - y; dz = rz - z; rot(XB.weapL, 1, 0, 0); }
  else { xf(g, QUIVER[0], QUIVER[1], QUIVER[2]); x = rx; y = ry; z = rz; rot(g, INTO[0], INTO[1], INTO[2]); dx = rx; dy = ry; dz = rz; rot(g, 1, 0, 0); }
  const l = 1 / (hypot(dx, dy, dz) || 1); dx *= l; dy *= l; dz *= l;
  const m = rx * dx + ry * dy + rz * dz; let ax = rx - dx * m, ay = ry - dy * m, az = rz - dz * m; const n = 1 / (hypot(ax, ay, az) || 1); ax *= n; ay *= n; az *= n;
  setAxes(b, ax, ay, az, dy * az - dz * ay, dz * ax - dx * az, dx * ay - dy * ax, dx, dy, dz); pin(b, HL[0], HL[1], HL[2], x, y, z);
}
function clothFrame2(rag, st, level, dt, seed, time, gsx, gsz) {
  if (!RIG.cloth) return; // (a jacket that ends at the waist)
  clothFrame();
  if (st && level < 2 && st.x) simulate(st, dt, seed, time, gsx, gsz);
  else { if (st) st.cloth = false; drape(seed, rag ? 0 : time, gsx, gsz); }
}
const KEEP = new Float64Array(7);
/** Weapon, shield and arms. */
// ---------- the men beside him ----------
// st.near: [{ m: 12 numbers taking a point from his frame to the other man's, tr: that man's traits, foe }].
// A shaft may not pass through a comrade or his shield, so it is raised or turned until it runs clear;
// a thrust that meets a foe's shield stops on it.
const TURN = [[0, 0]]; for (const a of [0.12, 0.24, 0.38, 0.55, 0.75, 1]) TURN.push([a, 0], [a * 0.7, -a * 0.7], [a * 0.7, a * 0.7], [0, -a], [0, a]); TURN.push([1.2, 0], [1.2, -0.6], [1.2, 0.6], [1.45, 0]);
const AX = new Float64Array(3); // the shaft's direction once turned
function turned(ax, ay, az, up, side) {
  const c = cos(side), s = sin(side), x = ax * c + az * s, z = -ax * s + az * c; let hx = -z, hz = x; const h = hypot(hx, 0, hz);
  if (h < 0.3) { hx = -1; hz = 0; } else { hx /= h; hz /= h; }
  // about the level line across the shaft, towards the upright
  const C = cos(up), S = sin(up), d = (hx * x + hz * z) * (1 - C);
  AX[0] = x * C - hz * ay * S + hx * d; AX[1] = ay * C + (hz * x - hx * z) * S; AX[2] = z * C + hx * ay * S + hz * d;
}
/** Where the line g + a·(b..f) goes through another man's shield (distance along it), or -9. */
function throughShield(n, gX, gY, gZ, ax, ay, az, b, f, gap) {
  const h = n.tr.hold, P = h && h.plate; if (!P) return -9;
  const m = n.m, R = h.q, at = (s) => {
    const x = gX + ax * s, y = gY + ay * s, z = gZ + az * s, px = m[0] * x + m[3] * y + m[6] * z + m[9] - R[4], py = m[1] * x + m[4] * y + m[7] * z + m[10] - R[5], pz = m[2] * x + m[5] * y + m[8] * z + m[11] - R[6];
    const qx = -R[0], qy = -R[1], qz = -R[2], qw = R[3], tx = 2 * (qy * pz - qz * py), ty = 2 * (qz * px - qx * pz), tz = 2 * (qx * py - qy * px);
    rx = px + qw * tx + qy * tz - qz * ty; ry = py + qw * ty + qz * tx - qx * tz; rz = pz + qw * tz + qx * ty - qy * tx - HL[2]; return rx - P.mid + P.bend * min(rz * rz, 0.05);
  };
  let s0 = b, d0 = at(b), s1 = f, d1 = at(f);
  if (d0 > 0 === d1 > 0) return -9;
  for (let i = 0; i < 3; i++) { const s = s0 + ((s1 - s0) * d0) / (d0 - d1), d = at(s); if (abs(d) < 0.003) { s0 = s; break; } if (d > 0 === d0 > 0) { s0 = s; d0 = d; } else { s1 = s; d1 = d; } }
  at(s0); const v = (ry - P.y0) / (P.y1 - P.y0), e = gap / (P.y1 - P.y0);
  return v > -e && v < 1 + e && abs(rz) < P.w[clamp(floor(v * P.n), 0, P.n - 1)] + gap ? s0 : -9;
}
/** Whether the line goes through another man's head, trunk or legs. */
function throughMan(n, gX, gY, gZ, ax, ay, az, b, f) {
  const m = n.m, dx = m[0] * ax + m[3] * ay + m[6] * az, dy = m[1] * ax + m[4] * ay + m[7] * az, dz = m[2] * ax + m[5] * ay + m[8] * az;
  const x = m[0] * gX + m[3] * gY + m[6] * gZ + m[9], y = m[1] * gX + m[4] * gY + m[7] * gZ + m[10], z = m[2] * gX + m[5] * gY + m[8] * gZ + m[11] - CZ, l = dx * dx + dz * dz;
  const s = l > 1e-6 ? clamp(-(x * dx + z * dz) / l, b, f) : clamp((0.5 - y) / (dy || 1), b, f), h = y + dy * s, d = hypot(x + dx * s, z + dz * s);
  return h > 0 && h < 1.02 && d < (h > 0.86 ? 0.075 : h > 0.5 ? 0.115 : 0.09);
}
/** How far along the shaft it passes nearest his own head. */
const headAt = (x, z) => { const l = AX[0] * AX[0] + AX[2] * AX[2]; return l > 1e-6 ? -(x * AX[0] + (z - CZ) * AX[2]) / l : 0; };
const SELF = { m: Float64Array.of(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0), tr: null, foe: false };
const CLOSE = []; // those of them the shaft can touch at all
function clearLine(L, x, y, z, ax, ay, az, b, f, gap) {
  for (const n of L) if ( (throughShield(n, x, y, z, ax, ay, az, b, f, gap) > -9 || throughMan(n, x, y, z, ax, ay, az, b, f))) return false;
  return true;
}
function besideMates(st, tr, dt, mel) {
  const L = st.near, f = RIG.reachR, b = min(-0.03, tailOf());
  xf(12, HR[0], HR[1], HR[2]); let x = rx, y = ry, z = rz; rot(12, 0, 0, 1); const ax = rx, ay = ry, az = rz;
  const v = st.turn || (st.turn = { i: 0, up: 0, side: 0, back: 0, wait: 0 });
  CLOSE.length = 0; SELF.tr = tr;
  for (const n of L) if (!n.foe) { const m = n.m, gx = m[0] * x + m[3] * y + m[6] * z + m[9], gz = m[2] * x + m[5] * y + m[8] * z + m[11]; if (gx * gx + gz * gz < (f + 0.3) ** 2) CLOSE.push(n); }
  const free = (i, gap) => { const c = TURN[i]; turned(ax, ay, az, c[0], c[1]); if (i && ((tr.hold && throughShield(SELF, x, y, z, AX[0], AX[1], AX[2], b, f, 0.01) > -9) || hypot(x + AX[0] * headAt(x, z), z + AX[2] * headAt(x, z) - CZ) < 0.08 && abs(y + AX[1] * headAt(x, z) - 0.93) < 0.1)) return false; return clearLine(CLOSE, x, y, z, AX[0], AX[1], AX[2], b, f, gap); };
  v.wait -= dt;
  if (v.i && free(0, 0.035)) v.i = 0;
  else if (!free(v.i, 0.012) && v.wait <= 0) { v.wait = 0.1; let i = 0; while (i < TURN.length && !free(i, 0.03)) i++; v.i = i < TURN.length ? i : TURN.length - 1; }
  if (abs(v.up) + abs(v.side) > 0.01 || v.i) turned(ax, ay, az, v.up, v.side);
  const c = TURN[v.i], k = 1 - exp(-dt * (v.i && !clearLine(CLOSE, x, y, z, AX[0], AX[1], AX[2], b, f, 0) ? 45 : 16)); v.up += (c[0] - v.up) * k; v.side += (c[1] - v.side) * k;
  if (abs(v.up) + abs(v.side) > 0.004) { turned(ax, ay, az, v.up, v.side); arc(ax, ay, az, AX[0], AX[1], AX[2]); preQ(12); }
  else { AX[0] = ax; AX[1] = ay; AX[2] = az; }
  let back = 0;
  if (mel > 0.3) for (const n of L) if (n.foe) { const s = throughShield(n, x, y, z, AX[0], AX[1], AX[2], 0.1, f, 0); if (s > -9) back = max(back, min(0.32, f - s + 0.004)); }
  v.back += (back - v.back) * (1 - exp(-dt * (back > v.back ? 40 : 10)));
  if (v.back > 0.002) { x -= AX[0] * v.back; y -= AX[1] * v.back; z -= AX[2] * v.back; }
  pin(12, HR[0], HR[1], HR[2], x, y, z);
}
/** What the men beside him need to know: where he holds his shield and his weapon. */
function remember(tr, dead) {
  const h = tr.hold || (tr.hold = { plate: null, q: new Float64Array(7), w: new Float64Array(8) }); h.plate = null;
  if (dead > 0) return;
  for (const l of RIG.wpL) if (l.plate && vis(l.opt, nowMask, nowMel)) h.plate = l.plate;
  for (let i = 0; i < 4; i++) h.q[i] = Q[XB.weapL * 4 + i]; for (let i = 0; i < 3; i++) h.q[4 + i] = T[XB.weapL * 3 + i];
  xf(XB.weapR, HR[0], HR[1], HR[2]); h.w[0] = rx; h.w[1] = ry; h.w[2] = rz; rot(XB.weapR, 0, 0, 1); h.w[3] = rx; h.w[4] = ry; h.w[5] = rz; h.w[6] = min(-0.03, tailOf()); h.w[7] = RIG.reachR;
}

function hands(style, dead, mel, tr, st, dt) {
  poseCones();
  const mask = tr.mask; nowMask = mask; nowMel = mel;
  if (dead > 0.5) { copyBone(XB.weapR, 12); copyBone(XB.weapL, 11); return; }
  if (st && RIG.reachR > 0.3 && !(RIG.mounted && mel > 0.5)) {
    // a long weapon has weight: its far end lags and settles
    const L = RIG.reachR; xf(12, HR[0], HR[1], HR[2]); const x = rx, y = ry, z = rz; rot(12, 0, 0, L); const tx = rx, ty = ry, tz = rz;
    const s = st.tip || (st.tip = new Float64Array([tx, ty, tz, 0, 0, 0]));
    const k = 190 / (0.6 + L), c = 1.1 * sqrt(k), h = min(dt, 0.033) / 2;
    for (let n = 0; n < 2; n++) for (let i = 0; i < 3; i++) { const e = [tx, ty, tz][i] - s[i]; s[i + 3] += (e * k - s[i + 3] * c) * h; s[i] += s[i + 3] * h; }
    let dx = s[0] - tx, dy = s[1] - ty, dz = s[2] - tz; const d = hypot(dx, dy, dz), lim = L * 0.22; if (d > lim) { dx *= lim / d; dy *= lim / d; dz *= lim / d; s[0] = tx + dx; s[1] = ty + dy; s[2] = tz + dz; }
    arc(tx, ty, tz, tx + dx, ty + dy, tz + dz); preQ(12); pin(12, HR[0], HR[1], HR[2], x, y, z);
  }
  if (st && st.near && st.near.length && RIG.reachR > 0.3 && !RIG.mounted) besideMates(st, tr, dt, mel);
  for (let round = 0; round < 2; round++) {
    const moved = clearHeld(12, RIG.wpR, mask, mel, false);
    if (moved || !round) follow(5, 6, 12);
    poseCones();
    if (!moved) break;
  }
  copyBone(XB.weapR, 12);
  xf(12, HR[0], HR[1], HR[2]); // the weapon stays in the fist even if the arm could not quite reach
  if (gripW > 0.001) {
    // the left hand on the weapon: the fist closes round it
    const hx0 = rx, hy0 = ry, hz0 = rz; rot(12, 0, 0, 1); const ax = rx, ay = ry, az = rz;
    const tx = hx0 + ax * gripD, ty = hy0 + ay * gripD, tz = hz0 + az * gripD, k = sst(0, 0.9, gripW);
    xf(11, HL[0], HL[1], HL[2]); const x = rx + (tx - rx) * k, y = ry + (ty - ry) * k, z = rz + (tz - rz) * k;
    rot(11, 0, 0, 1); const sg = rx * ax + ry * ay + rz * az < 0 ? -1 : 1, bx = rx, by = ry, bz = rz;
    arc(bx, by, bz, bx + (ax * sg - bx) * k, by + (ay * sg - by) * k, bz + (az * sg - bz) * k); preQ(11);
    pin(11, HL[0], HL[1], HL[2], x, y, z); follow(3, 4, 11); poseCones();
  } else if (RIG.mounted && dead < 0.5) {
    // the reins: his fist where they end, whatever the horse does under him
    xf(13, REIN[0], REIN[1], REIN[2]); pin(11, HL[0], HL[1], HL[2], rx, ry, rz);
    const plate = RIG.wpL.some((l) => l.plate);
    if (RIG.wpL.length && !plate) clearHeld(11, RIG.wpL, mask, mel, true);
    follow(3, 4, 11); poseCones();
    if (plate) {
      // his shield is strapped to the forearm and hangs along his left side, outside the horse's
      // shoulder, while the fist keeps the reins
      for (let i = 0; i < 4; i++) KEEP[i] = Q[44 + i]; for (let i = 0; i < 3; i++) KEEP[4 + i] = T[33 + i];
      xf(4, PIV[4][0], PIV[4][1], PIV[4][2]); const ex = rx, ey = ry, ez = rz; xf(11, HL[0], HL[1], HL[2]); const x = max(ex, rx) + 0.03, y = ey + (ry - ey) * 0.4, z = ez + (rz - ez) * 0.4;
      rot(11, 1, 0, 0); arc(rx, ry, rz, 0.97, 0, 0.24); preQ(11);
      rot(11, 0, 1, 0); arc(rx, ry, rz, 0, 0.985, -0.17); preQ(11);
      pin(11, HL[0], HL[1], HL[2], x, y, z);
      clearHeld(11, RIG.wpL, mask, mel, true); copyBone(XB.weapL, 11);
      for (let i = 0; i < 4; i++) Q[44 + i] = KEEP[i]; for (let i = 0; i < 3; i++) T[33 + i] = KEEP[4 + i];
      return;
    }
  } else {
    for (let round = 0; round < 2; round++) { const moved = clearHeld(11, RIG.wpL, mask, mel, true); follow(3, 4, 11); poseCones(); if (!moved) break; }
    // the shield now stands where it will: the weapon keeps beside it
    if (RIG.wpL.length && steps > 4 && clearHeld(12, RIG.wpR, mask, mel, false)) { follow(5, 6, 12); poseCones(); copyBone(XB.weapR, 12); }
  }
  copyBone(XB.weapL, 11);
}
// ---------- arms, wrists and fingers ----------
// The weapon has its place; now the arm that holds it, joint by joint. The elbow is a hinge, the forearm
// turns along its length (palm up, palm down), the wrist only bends, and never further than a wrist can;
// the fist lies along the forearm as well as the shaft allows, the shaft slanting across the palm, and
// the fifteen finger bones close round it.
const LEAN0 = TAUS[0], LEAN1 = TAUS[TAUS.length - 1], KIND = { fist: 0, cup: 4, trig: 8 }, REST = 12, HOOK = 13;
const LIMIT = { turn: 1.15, ulnar: 0.55, radial: 0.3, back: 0.95, fold: 0.8, inward: 1.5, outward: 0.9 }; // how far joints go with ease (radians)
const restInv = (a, b) => { // the bone's own rest frame, turned back: y from the far joint to the near one, x his left
  const y = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], l = Math.hypot(...y); for (let i = 0; i < 3; i++) y[i] /= l;
  const x = [1 - y[0] * y[0], -y[0] * y[1], -y[0] * y[2]], m = Math.hypot(...x); for (let i = 0; i < 3; i++) x[i] /= m;
  return [x, y, [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]];
};
const F0 = { 3: restInv(PIV[3], PIV[4]), 4: restInv(PIV[4], PIV[11]), 5: restInv(PIV[5], PIV[6]), 6: restInv(PIV[6], PIV[12]) };
/** Bone b gets the axes given (columns x, y, z of a rotation). */
function setAxes(b, ax, ay, az, bx, by, bz, cx, cy, cz) {
  const m = ax + by + cz;
  if (m > 0) setQ(b, bz - cy, cx - az, ay - bx, 1 + m);
  else if (ax > by && ax > cz) setQ(b, 1 + ax - by - cz, bx + ay, cx + az, bz - cy);
  else if (by > cz) setQ(b, bx + ay, 1 + by - ax - cz, cy + bz, cx - az);
  else setQ(b, cx + az, cy + bz, 1 + cz - ax - by, ay - bx);
}
/** Limb bone b (rest frame of bone r): y along (yx,yy,yz), x as near (xx,xy,xz) as can be, joint p of the rest pose at (px,py,pz). */
function setLimb(b, r, xx, xy, xz, yx, yy, yz, p, px, py, pz) {
  let k = xx * yx + xy * yy + xz * yz; xx -= yx * k; xy -= yy * k; xz -= yz * k; k = 1 / (hypot(xx, xy, xz) || 1); xx *= k; xy *= k; xz *= k;
  const zx = xy * yz - xz * yy, zy = xz * yx - xx * yz, zz = xx * yy - xy * yx, [a, c, d] = F0[r];
  // now · rest⁻¹
  setAxes(b, xx * a[0] + yx * c[0] + zx * d[0], xy * a[0] + yy * c[0] + zy * d[0], xz * a[0] + yz * c[0] + zz * d[0],
    xx * a[1] + yx * c[1] + zx * d[1], xy * a[1] + yy * c[1] + zy * d[1], xz * a[1] + yz * c[1] + zz * d[1],
    xx * a[2] + yx * c[2] + zx * d[2], xy * a[2] + yy * c[2] + zy * d[2], xz * a[2] + yz * c[2] + zz * d[2]);
  pin(b, p[0], p[1], p[2], px, py, pz);
}
const J = new Float64Array(15); // shoulder, elbow, wrist, hinge axis, forearm (wrist to elbow)
/** Reads one arm's joints; the hinge of the elbow comes from the bend itself. */
function joints(u, l, h) {
  const a = PIV[u], e = PIV[l], w = PIV[h];
  xf(u, a[0], a[1], a[2]); J[0] = rx; J[1] = ry; J[2] = rz; xf(l, e[0], e[1], e[2]); J[3] = rx; J[4] = ry; J[5] = rz; xf(l, w[0], w[1], w[2]); J[6] = rx; J[7] = ry; J[8] = rz;
  rot(l, 1, 0, 0); axes(rx * 0.012, ry * 0.012, rz * 0.012);
}
function axes(hx0, hy0, hz0) { // (a nearly straight arm keeps the hinge it had)
  const ax = J[3] - J[0], ay = J[4] - J[1], az = J[5] - J[2], bx = J[6] - J[3], by = J[7] - J[4], bz = J[8] - J[5], lb = 1 / (hypot(bx, by, bz) || 1);
  J[12] = -bx * lb; J[13] = -by * lb; J[14] = -bz * lb;
  let x = by * az - bz * ay + hx0, y = bz * ax - bx * az + hy0, z = bx * ay - by * ax + hz0; const k = x * J[12] + y * J[13] + z * J[14]; x -= k * J[12]; y -= k * J[13]; z -= k * J[14];
  const l = 1 / (hypot(x, y, z) || 1); J[9] = x * l; J[10] = y * l; J[11] = z * l;
}
const over = (v, lo, hi) => (v < lo ? lo - v : v > hi ? v - hi : 0);
const H9 = new Float64Array(9); // the hand's axes being weighed: x across the palm, y to the wrist, z to the thumb
/** How hard it is for the arm in J to end in the hand H9: turn of the forearm, bend and sideways bend of the wrist. */
function strain(s) {
  const fx = J[12], fy = J[13], fz = J[14], c = H9[3] * fx + H9[4] * fy + H9[5] * fz, sz = clamp(H9[6] * fx + H9[7] * fy + H9[8] * fz, -1, 1), sx = clamp(H9[0] * fx + H9[1] * fy + H9[2] * fz, -1, 1);
  // the hand's x once the wrist's bend is taken out (shortest turn of its y onto the forearm)
  const vx = H9[4] * fz - H9[5] * fy, vy = H9[5] * fx - H9[3] * fz, vz = H9[3] * fy - H9[4] * fx, k = 1 / (1 + max(c, -0.99)), x0 = H9[0], y0 = H9[1], z0 = H9[2], d = (vx * x0 + vy * y0 + vz * z0) * k;
  const nx = x0 * c + (vy * z0 - vz * y0) + vx * d, ny = y0 * c + (vz * x0 - vx * z0) + vy * d, nz = z0 * c + (vx * y0 - vy * x0) + vz * d;
  const turn = atan2((J[10] * nz - J[11] * ny) * fx + (J[11] * nx - J[9] * nz) * fy + (J[9] * ny - J[10] * nx) * fz, J[9] * nx + J[10] * ny + J[11] * nz);
  const side = Math.asin(sz), back = Math.asin(sx) * s, a = over(turn, -LIMIT.turn, LIMIT.turn), b = over(side, -LIMIT.ulnar, LIMIT.radial), e = over(back, -LIMIT.fold, LIMIT.back);
  return 0.08 * turn * turn + 5 * a * a + 0.3 * side * side + 8 * b * b + 0.2 * (back - 0.25) * (back - 0.25) + 6 * e * e + (c < 0 ? 4 : 0);
}
let lean = 0; // the shaft's slant in the palm
/** Lays H9 round a shaft along (ux,uy,uz), the wrist on the side the forearm comes from, rolled about the shaft by roll. */
function lie(ux, uy, uz, roll) {
  const d = clamp(J[12] * ux + J[13] * uy + J[14] * uz, -0.999, 0.999); lean = clamp(-Math.asin(d), LEAN0, LEAN1);
  let x = J[12] - ux * d, y = J[13] - uy * d, z = J[14] - uz * d; const l = 1 / (hypot(x, y, z) || 1); x *= l; y *= l; z *= l;
  if (roll) { const c = cos(roll), q = sin(roll), a = uy * z - uz * y, b = uz * x - ux * z, e = ux * y - uy * x; x = x * c + a * q; y = y * c + b * q; z = z * c + e * q; }
  slant(ux, uy, uz, x, y, z, lean);
}
function slant(ux, uy, uz, x, y, z, t) { // (x,y,z): from the shaft towards the wrist, square to the shaft
  const c = cos(t), q = sin(t);
  H9[3] = x * c - ux * q; H9[4] = y * c - uy * q; H9[5] = z * c - uz * q; H9[6] = ux * c + x * q; H9[7] = uy * c + y * q; H9[8] = uz * c + z * q;
  H9[0] = H9[4] * H9[8] - H9[5] * H9[7]; H9[1] = H9[5] * H9[6] - H9[3] * H9[8]; H9[2] = H9[3] * H9[7] - H9[4] * H9[6];
}
const HUM = new Float64Array(3); // the upper arm's own forward hinge, unturned, for the direction it points in
const N3 = { 1: arcOf(PIV[3], PIV[4], 1), [-1]: arcOf(PIV[5], PIV[6], -1) };
function arcOf(a, b, s) { const r = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...r), n = [0.5 * s, -0.62, 0.6], m = Math.hypot(...n); return { r: r.map((v) => v / l), n: n.map((v) => v / m) }; }
const mulx = (x, y, z) => { const cx = 2 * (q1 * z - q2 * y), cy = 2 * (q2 * x - q0 * z), cz = 2 * (q0 * y - q1 * x); rx = x + q3 * cx + q1 * cz - q2 * cy; ry = y + q3 * cy + q2 * cx - q0 * cz; rz = z + q3 * cz + q0 * cy - q1 * cx; };
/** The upper arm's turn about its own length, inwards positive (hand to the belly), and HUM. */
function humerus(s) {
  const N1 = N3[s], ax = J[3] - J[0], ay = J[4] - J[1], az = J[5] - J[2], l = 1 / (hypot(ax, ay, az) || 1); rotI(1, ax * l, ay * l, az * l); const dx = rx, dy = ry, dz = rz;
  arc(N1.r[0], N1.r[1], N1.r[2], N1.n[0], N1.n[1], N1.n[2]); mulx(1, 0, 0); const x = rx, y = ry, z = rz; arc(N1.n[0], N1.n[1], N1.n[2], dx, dy, dz); mulx(x, y, z); rot(1, rx, ry, rz);
  HUM[0] = rx; HUM[1] = ry; HUM[2] = rz; const hx1 = J[9], hy1 = J[10], hz1 = J[11];
  return s * atan2(((ry * hz1 - rz * hy1) * ax + (rz * hx1 - rx * hz1) * ay + (rx * hy1 - ry * hx1) * az) * l, rx * hx1 + ry * hy1 + rz * hz1);
}
const WAY = { u: [0, 0, 1], up: null, flip: false, s: 1, roll: 0, turns: 4, best: 0 };
/** The easiest way for the arm in J to take the shaft of WAY; leaves it in H9. best: 0 thumb along, 1 thumb the other way, 2 behind a gunlock. */
function choose(fine, keep) {
  const [x, y, z] = WAY.u, s = WAY.s, up = WAY.up; let e = 1e9, at = 0, ro = 0;
  const offer = (v, k, q) => { if (k !== keep) v += keep < 0 ? 0.1 : 0.7; if (v < e) { e = v; at = k; ro = q; } };
  const n = fine ? WAY.turns : 0; for (let i = -n; i <= n; i++) { const q = s * (WAY.roll + i * 0.3); lie(x, y, z, q); offer(strain(s), 0, q); if (WAY.flip) { lie(-x, -y, -z, q); offer(strain(s) + 0.1, 1, q); } }
  if (up) { lean = GUNLEAN; slant(x, y, z, up[0], up[1], up[2], lean); offer(strain(s), 2, 0); }
  if (at === 2) { lean = GUNLEAN; slant(x, y, z, up[0], up[1], up[2], lean); } else if (at) lie(-x, -y, -z, ro); else lie(x, y, z, ro);
  WAY.best = at; return e;
}
const GUNLEAN = 1.1; // behind a gun's lock the wrist of the stock runs steeply across the palm
/**
 * Swings the elbow round the line from shoulder to wrist to where shoulder, forearm and wrist are easiest, out
 * of the body and the gear. Its place is an angle from hanging down and a little out, so it moves as smoothly as the hand.
 */
function easeElbow(u, l, h, st, dt, keep) {
  const s = WAY.s, k0 = s > 0 ? 0 : 1, near = steps > 4, was = st ? st.elbow || (st.elbow = [9, 9]) : null;
  const wx = J[6] - J[0], wy = J[7] - J[1], wz = J[8] - J[2], L = hypot(wx, wy, wz) || 1, kx = wx / L, ky = wy / L, kz = wz / L; let ex = J[3] - J[0], ey = J[4] - J[1], ez = J[5] - J[2]; const dk = ex * kx + ey * ky + ez * kz;
  ex -= kx * dk; ey -= ky * dk; ez -= kz * dk; const R = hypot(ex, ey, ez);
  rot(1, s * 0.42, -0.8, -0.42); const m = rx * kx + ry * ky + rz * kz; let px = rx - kx * m, py = ry - ky * m, pz = rz - kz * m; const lp = 1 / (hypot(px, py, pz) || 1); px *= lp; py *= lp; pz *= lp;
  const vx = (ky * pz - kz * py) * s, vy = (kz * px - kx * pz) * s, vz = (kx * py - ky * px) * s; // up and outwards
  const from = R > 1e-5 ? atan2(ex * vx + ey * vy + ez * vz, ex * px + ey * py + ez * pz) : 0, held = was && was[k0] < 8 ? was[k0] : -9;
  const n = near ? 13 : 5, d = near ? 0.2 : 0.55, a0 = -0.9;
  for (let i = 0; i < n; i++) {
    const a = a0 + i * d, c = cos(a) * R, q = sin(a) * R;
    J[3] = J[0] + kx * dk + px * c + vx * q; J[4] = J[1] + ky * dk + py * c + vy * q; J[5] = J[2] + kz * dk + pz * c + vz * q; axes(0, 0, 0);
    const t = over(humerus(s), -LIMIT.outward, LIMIT.inward);
    EASE[i] = choose(false, keep) + 5 * t * t + 0.22 * a * a + (held > -8 ? 0.15 * (a - held) * (a - held) : 0) + 1.2 * max(0, J[4] - J[1] - 0.03);
  }
  // the easiest places first: the first that is clear of the body will do
  let best = 1e9, at = 0, now = from;
  for (let t = 0; t < (near ? 5 : 1); t++) {
    let i = 0; for (let k = 1; k < n; k++) if (EASE[k] < EASE[i]) i = k; if (EASE[i] >= best) break;
    const a = a0 + i * d; swivel(u, l, h, (a - now) * s); now = a;
    const e = EASE[i] + (near ? elbowDepth(u, l, h, false) * 60 : 0); EASE[i] = 1e9; if (e < best) { best = e; at = a; }
  }
  if (was) { if (held > -8) at = held + (at - held) * (1 - exp(-dt * 9)); was[k0] = at; } // the elbow swings, it does not leap
  if (at !== now) swivel(u, l, h, (at - now) * s);
  joints(u, l, h);
}
const EASE = new Float64Array(16);
const HP = [{ a: REST, b: REST, f: 0, c: REST, g: 0 }, { a: REST, b: REST, f: 0, c: REST, g: 0 }]; // each hand: poses a→b by f, then towards c by g
const CC = new Float64Array(3);
function lay2(p, kind) { let i = 0; while (i < TAUS.length - 2 && lean > TAUS[i + 1]) i++; p.a = kind + i; p.b = kind + i + 1; p.f = clamp((lean - TAUS[i]) / (TAUS[i + 1] - TAUS[i]), 0, 1); }
function middle(p, s) { const A1 = HAND_POSES[p.a].c, B1 = HAND_POSES[p.b].c, C1 = HAND_POSES[p.c].c; for (let k = 0; k < 3; k++) { const v = A1[k] + (B1[k] - A1[k]) * p.f; CC[k] = v + (C1[k] - v) * p.g; } CC[0] *= s; }
/** An empty hand: in line with the forearm, half turned, a little bent. */
function loose(h, l, pron, bend) {
  const s = h === 11 ? 1 : -1, y = -pron * s / 2, z = -bend * s / 2, a = l * 4, X1 = Q[a], Y1 = Q[a + 1], Z1 = Q[a + 2], W1 = Q[a + 3];
  // Ry · Rz
  const sy = sin(y), cy = cos(y), sz = sin(z), cz = cos(z), qx = sy * sz, qy = sy * cz, qz = cy * sz, qw = cy * cz;
  setQ(h, W1 * qx + X1 * qw + Y1 * qz - Z1 * qy, W1 * qy - X1 * qz + Y1 * qw + Z1 * qx, W1 * qz + X1 * qy - Y1 * qx + Z1 * qw, W1 * qw - X1 * qx - Y1 * qy - Z1 * qz);
}
/** The forearm and upper arm follow their joints: hinge at the elbow, and the turn spread along each. */
function finishArm(u, l, h) {
  const n = h === 11 ? 0 : 1; joints(u, l, h);
  setLimb(l, l, J[9], J[10], J[11], J[12], J[13], J[14], PIV[l], J[3], J[4], J[5]);
  const ax = J[0] - J[3], ay = J[1] - J[4], az = J[2] - J[5], la = 1 / (hypot(ax, ay, az) || 1), t = -humerus(n ? -1 : 1) * (n ? -1 : 1) * 0.35, c = cos(t), q = sin(t);
  setLimb(XB.armTL + n, u, J[9], J[10], J[11], ax * la, ay * la, az * la, PIV[u], J[0], J[1], J[2]);
  // the shoulder end turns with the elbow by a third: the rest is spread along the upper arm
  const vx = (ay * HUM[2] - az * HUM[1]) * la, vy = (az * HUM[0] - ax * HUM[2]) * la, vz = (ax * HUM[1] - ay * HUM[0]) * la;
  setLimb(u, u, HUM[0] * c + vx * q, HUM[1] * c + vy * q, HUM[2] * c + vz * q, ax * la, ay * la, az * la, PIV[u], J[0], J[1], J[2]);
  // the wrist end of the forearm turns with the hand: the hand's x once its bend is taken out
  rot(h, 0, 1, 0); arc(rx, ry, rz, J[12], J[13], J[14]); const a0 = q0, a1 = q1, a2 = q2, a3 = q3; rot(h, 1, 0, 0);
  const cx = 2 * (a1 * rz - a2 * ry), cy = 2 * (a2 * rx - a0 * rz), cz = 2 * (a0 * ry - a1 * rx);
  setLimb(XB.foreTL + n, l, rx + a3 * cx + a1 * cz - a2 * cy, ry + a3 * cy + a2 * cx - a0 * cz, rz + a3 * cz + a0 * cy - a1 * cx, J[12], J[13], J[14], PIV[h], J[6], J[7], J[8]);
}
/**
 * Hand h round a shaft through (px,py,pz), a fixed line of bone w, along WAY.u. kind: which grip; k: how far
 * the hand has come to the shaft (1: holding it). Returns how far the arm fell short.
 */
function grasp(u, l, h, w, px, py, pz, kind, k, st, dt) {
  const n = h === 11 ? 0 : 1, s = n ? -1 : 1, p = HP[n], a = h * 4, near = steps > 4; WAY.s = s;
  let g = st ? st.grip || (st.grip = [null, null]) : null; if (g) g = g[n] || (g[n] = { w: -1, way: -1, q: new Float64Array(4), lean: 0 });
  const fresh = !g || g.w !== w || !(dt > 0), keep = g && g.w === w ? g.way : -1, m = 1 - exp(-dt * 13);
  for (let pass = 0; pass < (near ? 3 : 2); pass++) {
    joints(u, l, h);
    if (!pass) easeElbow(u, l, h, st, dt, keep);
    choose(near, keep); setAxes(h, H9[0], H9[1], H9[2], H9[3], H9[4], H9[5], H9[6], H9[7], H9[8]);
    let t = lean;
    if (!fresh) { // a hand shifts its hold in a moment, not at once: its place on the weapon moves smoothly
      const b = w * 4, x = -Q[b], y = -Q[b + 1], z = -Q[b + 2], v = Q[b + 3], X1 = Q[a], Y1 = Q[a + 1], Z1 = Q[a + 2], W1 = Q[a + 3];
      let r0 = v * X1 + x * W1 + y * Z1 - z * Y1, r1 = v * Y1 - x * Z1 + y * W1 + z * X1, r2 = v * Z1 + x * Y1 - y * X1 + z * W1, r3 = v * W1 - x * X1 - y * Y1 - z * Z1; const o = g.q, sg = r0 * o[0] + r1 * o[1] + r2 * o[2] + r3 * o[3] < 0 ? -m : m;
      r0 = o[0] * (1 - m) + r0 * sg; r1 = o[1] * (1 - m) + r1 * sg; r2 = o[2] * (1 - m) + r2 * sg; r3 = o[3] * (1 - m) + r3 * sg; t = g.lean + (t - g.lean) * m;
      setQ(h, v * r0 - x * r3 - y * r2 + z * r1, v * r1 + x * r2 - y * r3 - z * r0, v * r2 - x * r1 + y * r0 - z * r3, v * r3 + x * r0 + y * r1 + z * r2);
    }
    lean = t; lay2(p, kind); p.c = REST; p.g = 1 - k; middle(p, s);
    if (k < 1) { const x = Q[a], y = Q[a + 1], z = Q[a + 2], v = Q[a + 3]; loose(h, l, 0.35, 0.1); slerpTo(h, x, y, z, v, k); }
    pin(h, CC[0], CC[1], CC[2], px, py, pz);
    const c = PIV[h]; xf(h, c[0], c[1], c[2]); reach(u, l, c[0], c[1], c[2], rx, ry, rz);
  }
  if (g) { const b = w * 4, x = -Q[b], y = -Q[b + 1], z = -Q[b + 2], v = Q[b + 3], X1 = Q[a], Y1 = Q[a + 1], Z1 = Q[a + 2], W1 = Q[a + 3], o = g.q; o[0] = v * X1 + x * W1 + y * Z1 - z * Y1; o[1] = v * Y1 - x * Z1 + y * W1 + z * X1; o[2] = v * Z1 + x * Y1 - y * X1 + z * W1; o[3] = v * W1 - x * X1 - y * Y1 - z * Z1; g.w = w; g.way = WAY.best; g.lean = lean; }
  return gapTo(l, h);
}
function gapTo(l, h) { const w = PIV[h]; xf(h, w[0], w[1], w[2]); const x = rx, y = ry, z = rz; xf(l, w[0], w[1], w[2]); GAP[0] = rx - x; GAP[1] = ry - y; GAP[2] = rz - z; return hypot(GAP[0], GAP[1], GAP[2]); }
const GAP = new Float64Array(3);
/** A hand with nothing in it, or (at a place given) on the reins or the bowstring. */
function idle(u, l, h, pose, pron, bend, at) {
  const n = h === 11 ? 0 : 1, p = HP[n], w = PIV[h]; p.a = p.b = p.c = pose; p.f = p.g = 0;
  for (let pass = at ? 0 : 1; pass < 2; pass++) {
    joints(u, l, h); setLimb(l, l, J[9], J[10], J[11], J[12], J[13], J[14], PIV[l], J[3], J[4], J[5]); loose(h, l, pron, bend);
    if (at) { middle(p, n ? -1 : 1); pin(h, CC[0], CC[1], CC[2], at[0], at[1], at[2]); xf(h, w[0], w[1], w[2]); reach(u, l, w[0], w[1], w[2], rx, ry, rz); }
  }
  xf(l, w[0], w[1], w[2]); pin(h, w[0], w[1], w[2], rx, ry, rz);
}
/** The finger bones, from the hand and its pose. */
function fingers(h) {
  const n = h === 11 ? 0 : 1, s = n ? -1 : 1, p = HP[n], A1 = HAND_POSES[p.a].b, B1 = HAND_POSES[p.b].b, C1 = HAND_POSES[p.c].b, i = h * 4, hx1 = Q[i], hy1 = Q[i + 1], hz1 = Q[i + 2], hw = Q[i + 3], f = p.f, g = p.g;
  for (let j = 0; j < 15; j++) {
    const o = j * 7, b = XB.fing + n * 15 + j, v = V7;
    const sb = A1[o] * B1[o] + A1[o + 1] * B1[o + 1] + A1[o + 2] * B1[o + 2] + A1[o + 3] * B1[o + 3] < 0 ? -1 : 1;
    for (let k = 0; k < 7; k++) v[k] = A1[o + k] * (1 - f) + B1[o + k] * f * (k < 4 ? sb : 1);
    if (g > 0) { const sc = v[0] * C1[o] + v[1] * C1[o + 1] + v[2] * C1[o + 2] + v[3] * C1[o + 3] < 0 ? -1 : 1; for (let k = 0; k < 7; k++) v[k] += (C1[o + k] * (k < 4 ? sc : 1) - v[k]) * g; }
    const x = v[0], y = v[1] * s, z = v[2] * s, w = v[3];
    setQ(b, hw * x + hx1 * w + hy1 * z - hz1 * y, hw * y - hx1 * z + hy1 * w + hz1 * x, hw * z + hx1 * y - hy1 * x + hz1 * w, hw * w - hx1 * x - hy1 * y - hz1 * z);
    const c = JOINTS[j]; xf(h, v[4] * s, v[5], v[6]); pin(b, c[0] * s, c[1], c[2], rx, ry, rz);
  }
}
const V7 = new Float64Array(7);
const holds = (L) => { for (const w of L) if (vis(w.opt, nowMask, nowMel)) return true; return false; };
const UP = [0, 1, 0];
/** Both arms of a living man, once weapon and shield have their places. */
function arms(style, act, st, dt) {
  const gun = style === STYLE.musket || style === STYLE.rifle, w = XB.weapR, tail = tailOf(), pole = !gun && tail < -0.2, slack = (n) => { if (st && st.grip && st.grip[n]) st.grip[n].w = -1; if (st && st.elbow) st.elbow[n] = 9; };
  if (holds(RIG.wpR)) {
    WAY.up = null; if (gun) { rot(w, 0, 1, 0); UP[0] = rx; UP[1] = ry; UP[2] = rz; WAY.up = UP; }
    WAY.flip = pole; WAY.roll = 0.2; rot(w, 0, 0, 1); WAY.u[0] = rx; WAY.u[1] = ry; WAY.u[2] = rz; xf(w, HR[0], HR[1], HR[2]);
    if (grasp(5, 6, 12, w, rx, ry, rz, gun ? KIND.trig : KIND.fist, 1, st, dt) > 1e-4) for (const b of [12, w]) for (let k = 0; k < 3; k++) T[b * 3 + k] += GAP[k]; // out of reach: the weapon comes to the hand
  } else {
    slack(1);
    if (RIG.string && !RIG.mounted && W5[1] * clamp(act, 0, 1) > 0.05) { xf(12, HR[0], HR[1], HR[2]); idle(5, 6, 12, HOOK, 0.2, 0, [rx, ry, rz]); } else idle(5, 6, 12, REST, 0.35, 0.12, null);
  }
  finishArm(5, 6, 12); fingers(12);
  WAY.up = null;
  if (gripW > 0.001) {
    const k = sst(0, 0.9, gripW); xf(11, HL[0], HL[1], HL[2]); const x0 = rx, y0 = ry, z0 = rz;
    WAY.flip = pole; WAY.roll = gun ? 0.7 : 0.2; rot(w, 0, 0, 1); WAY.u[0] = rx; WAY.u[1] = ry; WAY.u[2] = rz;
    // the hand slides along the shaft to where the arm can reach
    let d = gripD; xf(3, PIV[3][0], PIV[3][1], PIV[3][2]); const sx = rx, sy = ry, sz = rz;
    for (let i = 0; i < 6; i++) { xf(w, HR[0], HR[1], HR[2] + d); if (hypot(rx - sx, ry - sy, rz - sz) < 0.352 || abs(d) < 0.08) break; d *= 0.9; }
    xf(w, HR[0], HR[1], HR[2] + d);
    if (grasp(3, 4, 11, w, x0 + (rx - x0) * k, y0 + (ry - y0) * k, z0 + (rz - z0) * k, gun ? KIND.cup : KIND.fist, k, st, dt) > 1e-4) for (let q = 0; q < 3; q++) T[33 + q] += GAP[q];
  } else if (holds(RIG.wpL) && !(RIG.mounted && RIG.wpL.some((l) => l.plate))) {
    const b = XB.weapL; WAY.flip = !RIG.string; WAY.roll = 0.1; rot(b, 0, 0, 1); WAY.u[0] = rx; WAY.u[1] = ry; WAY.u[2] = rz; xf(b, HL[0], HL[1], HL[2]);
    if (grasp(3, 4, 11, b, rx, ry, rz, KIND.fist, 1, st, dt) > 1e-4) for (const c of [11, b]) for (let k = 0; k < 3; k++) T[c * 3 + k] += GAP[k];
  } else { slack(0); if (RIG.mounted) { xf(11, HL[0], HL[1], HL[2]); idle(3, 4, 11, 1, 0.15, 0.1, [rx, ry, rz]); } else idle(3, 4, 11, REST, 0.35, 0.12, null); }
  finishArm(3, 4, 11); fingers(11);
}
/** Slack arms of the fallen. */
function limp() {
  for (const [u, l, h, n] of [[3, 4, 11, 0], [5, 6, 12, 1]]) { const p = HP[n]; p.a = p.b = p.c = REST; p.f = p.g = 0; copyBone(XB.armTL + n, u); copyBone(XB.foreTL + n, l); loose(h, l, 0.3, 0.45); xf(l, PIV[h][0], PIV[h][1], PIV[h][2]); pin(h, PIV[h][0], PIV[h][1], PIV[h][2], rx, ry, rz); fingers(h); }
}
/** The joints as a doctor would read them (tests): forearm turn, wrist bend back/forward and sideways, for each arm. */
export function armReading() {
  return [[3, 4, 11, 0], [5, 6, 12, 1]].map(([u, l, h, n]) => {
    joints(u, l, h); const s = n ? -1 : 1, F = J.slice(9, 15); rot(h, 0, 1, 0); const y = [rx, ry, rz]; rotI(XB.foreTL + n, y[0], y[1], y[2]);
    const f0 = F0[l][1], q = [rx - f0[0], ry - f0[1], rz - f0[2]]; rot(XB.foreTL + n, 1, 0, 0); const c = [F[1] * rz - F[2] * ry, F[2] * rx - F[0] * rz, F[0] * ry - F[1] * rx];
    const t = atan2(c[0] * F[3] + c[1] * F[4] + c[2] * F[5], F[0] * rx + F[1] * ry + F[2] * rz);
        return { turn: t, back: -Math.asin(clamp(q[0], -1, 1)) * s, side: Math.asin(clamp(q[2], -1, 1)), upper: humerus(s), elbow: PI - Math.acos(clamp(-((J[0] - J[3]) * J[12] + (J[1] - J[4]) * J[13] + (J[2] - J[5]) * J[14]) / (hypot(J[0] - J[3], J[1] - J[4], J[2] - J[5]) || 1), -1, 1)), gap: gapTo(l, h) };
  });
}
export const REIN = [0.05, 1.07, 0.2];
/** The pose without physics, for comparison in tests. */
export function poseRaw(rig, anim, act, time) { RIG = rig; angles(rig.mounted, anim[0], anim[1], anim[2], anim[3], act[0], act[1], act[2] | 0, act[3], time); skeleton(rig.mounted); poseCones(); }
/** World places of the current man's bones, for tests: fills Q and T copies. */
export const debugBones = () => ({ Q: Float64Array.from(Q), T: Float64Array.from(T), Y: Float64Array.from(Y), CN: CN.slice(0, nCone * 8) });
