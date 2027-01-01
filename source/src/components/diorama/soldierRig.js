// Skeleton, poses and the GPU skinning chunk for the replay soldiers.
//
// Every soldier (and horse) is one instanced mesh whose vertices carry the bone they belong to.
// The vertex shader poses each instance itself, from a handful of per-instance numbers written by
// the replay every frame (gait phase, speed, fighting, aiming, time since firing, falling), so all
// figures on the board walk, run, level weapons, fire, strike and fall without any CPU skinning.
// Key poses (carry, ready/aim, two strike poses and a fallen pose) are authored here with a small
// inverse-kinematics solver, so both hands meet the musket, the pike or the shield, and baked into
// a float texture the shader samples; walking, running, breathing and recoil are added on top.
//
// Units: body heights (1 = top of the head of a standing man), +y up, +z forward, the figure's
// own left is +x. Rotations are Euler angles applied as Ry · Rx · Rz.
import * as THREE from 'three';
import { POSE_DATA } from './soldierPoses.js';

// ---------- skeleton ----------
export const B = {
  pelvis: 0, chest: 1, head: 2, armL: 3, foreL: 4, armR: 5, foreR: 6, thighL: 7, shinL: 8, thighR: 9, shinR: 10, handL: 11, handR: 12,
  horse: 13, neck: 14, hhead: 15, lfU: 16, lfL: 17, rfU: 18, rfL: 19, lhU: 20, lhL: 21, rhU: 22, rhL: 23, tail: 24,
  string: 25, // bow string middle: follows the drawing hand
};
export const NB = 25;
export const PIV = [
  [0, 0.53, 0], [0, 0.62, 0], [0, 0.848, 0.004],
  [0.118, 0.818, 0], [0.13, 0.632, -0.004], [-0.118, 0.818, 0], [-0.13, 0.632, -0.004],
  [0.055, 0.53, 0], [0.058, 0.287, 0.006], [-0.055, 0.53, 0], [-0.058, 0.287, 0.006],
  [0.135, 0.472, 0], [-0.135, 0.472, 0],
  // horse (in horse space; withers ~0.93)
  [0, 0.74, -0.05], [0, 0.9, 0.42], [0, 1.3, 0.72],
  [0.1, 0.62, 0.34], [0.1, 0.33, 0.36], [-0.1, 0.62, 0.34], [-0.1, 0.33, 0.36],
  [0.1, 0.7, -0.46], [0.1, 0.37, -0.6], [-0.1, 0.7, -0.46], [-0.1, 0.37, -0.6],
  [0, 0.86, -0.66],
];
export const PAR = [-1, 0, 1, 1, 3, 1, 5, 0, 7, 0, 9, 4, 6, -1, 13, 14, 13, 16, 13, 18, 13, 20, 13, 22, 13];
// Rider placement on the saddle (added to the human pivots in the cavalry mesh).
export const RIDER_OFF = [0, 0.43, -0.03];
export const HAND_C = [0, -0.042, 0.004]; // hand centre relative to the wrist pivot (grip point)

// ---------- JS forward kinematics (mirrors the shader) ----------
const _q = new THREE.Quaternion(), _e = new THREE.Euler();
function rotM(a) { _e.set(a[0], a[1], a[2], 'YXZ'); return new THREE.Matrix4().makeRotationFromQuaternion(_q.setFromEuler(_e)); }
/** World matrices (rest space → posed space) of the human bones for a pose { ang[13], off }. */
export function fk(pose, piv = PIV) {
  const M = [];
  for (let b = 0; b < 13; b++) {
    const p = piv[b];
    const local = new THREE.Matrix4().makeTranslation(p[0], p[1], p[2]).multiply(rotM(pose.ang[b] || [0, 0, 0])).multiply(new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2]));
    if (b === 0 && pose.off) local.premultiply(new THREE.Matrix4().makeTranslation(pose.off[0], pose.off[1], pose.off[2]));
    M[b] = PAR[b] >= 0 ? M[PAR[b]].clone().multiply(local) : local;
  }
  return M;
}
const handCentre = (side) => { const w = PIV[side === 'L' ? 11 : 12]; return new THREE.Vector3(w[0] + HAND_C[0] * (side === 'L' ? 1 : -1), w[1] + HAND_C[1], w[2] + HAND_C[2]); };
export function handPos(pose, side) { return handCentre(side).applyMatrix4(fk(pose)[side === 'L' ? 11 : 12]); }
/** Hand frame axes (posed): z = weapon axis through the fist, y = back of the hand up when the arm hangs. */
function handAxes(M) { const e = M.elements; return { x: new THREE.Vector3(e[0], e[1], e[2]).normalize(), y: new THREE.Vector3(e[4], e[5], e[6]).normalize(), z: new THREE.Vector3(e[8], e[9], e[10]).normalize() }; }

// Joint limits (pitch, yaw, roll) used by the solver.
const LIM = {
  arm: [[-3.1, 0.9], [-1.2, 1.2], [-0.25, 2.6]], // roll range given for the left arm (mirrored for the right)
  fore: [[-2.5, 0], [-1.6, 1.6], [-0.2, 0.2]],
  hand: [[-3.1, 3.1], [-3.1, 3.1], [-3.1, 3.1]],
};
const clampA = (v, [lo, hi]) => Math.max(lo, Math.min(hi, v));

/**
 * Pose one arm so its hand centre reaches `target`, then turn the hand so its z axis lies along
 * `dir` (and its y axis towards `up`, if given). Coordinate descent: small, robust and fast enough
 * at module load (a few dozen poses).
 */
function solveArm(pose, side, target, dir, up) {
  if (!dir || !EXACT) return solveOnce(pose, side, target, dir, up);
  // the hand's turn moves the grip about the wrist: bring the wrist to where that turn wants it, and turn again
  let best = null, e0 = 1e9; const b = side === 'L' ? 11 : 12;
  const D = dir.clone().normalize(), U = up ? up.clone().addScaledVector(D, -up.dot(D)).normalize() : null;
  for (let k = 0; k < (up ? 2 : 4); k++) {
    const y = U || (k ? handAxes(fk(pose)[b]).y : V3Y.clone().addScaledVector(D, -D.y).lengthSq() > 0.05 ? V3Y.clone().addScaledVector(D, -D.y).normalize() : new THREE.Vector3(0, 0, -1)), x = y.clone().cross(D);
    WRIST = target.clone().addScaledVector(x, -HAND_C[0]).addScaledVector(y, -HAND_C[1]).addScaledVector(D, -HAND_C[2]);
    pose.err = 0; solveOnce(pose, side, target, dir, up, k > 0); const e = handPos(pose, side).distanceTo(target);
    if (e < e0) { e0 = e; best = [ARM[side], ARM[side] + 1, b].map((i) => [i, pose.ang[i].slice()]); }
    if (e < 0.002) break;
  }
  WRIST = null; for (const [i, a] of best) pose.ang[i] = a; pose.err = e0;
}
const V3Y = new THREE.Vector3(0, 1, 0), ARM = { L: 3, R: 5 };
let WRIST = null; // where the wrist itself has to be
const wristPos = (pose, side) => { const b = side === 'L' ? 11 : 12, p = PIV[b]; return new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(fk(pose)[b]); };
let EXACT = false;
function solveOnce(pose, side, target, dir, up, warm = false) {
  const s = side === 'L' ? 1 : -1;
  const ia = side === 'L' ? 3 : 5, ifo = ia + 1, ih = side === 'L' ? 11 : 12;
  const params = [[ia, 0], [ia, 1], [ia, 2], [ifo, 0], [ifo, 1]];
  const lim = (b, k) => (b === ia ? (k === 2 ? (s > 0 ? LIM.arm[2] : [-LIM.arm[2][1], -LIM.arm[2][0]]) : LIM.arm[k]) : LIM.fore[k]);
  const err = () => {
    const d = WRIST ? wristPos(pose, side).distanceTo(WRIST) : handPos(pose, side).distanceTo(target);
    const a = pose.ang[ia], f = pose.ang[ifo];
    // Prefer natural arms: elbows down and slightly out, little twist.
    return d * d + 0.0012 * (a[1] * a[1] + f[1] * f[1]) + 0.0003 * (a[2] - s * 0.15) ** 2;
  };
  const descend = () => {
    let step = 0.4;
    for (let it = 0; it < 300 && step > 1e-4; it++) {
      let improved = false;
      for (const [b, k] of params) {
        const e0 = err();
        for (const sg of [1, -1]) {
          const v0 = pose.ang[b][k];
          pose.ang[b][k] = clampA(v0 + sg * step, lim(b, k));
          if (err() < e0 - 1e-10) { improved = true; break; }
          pose.ang[b][k] = v0;
        }
      }
      if (!improved) step *= 0.5;
    }
    return err();
  };
  // Several starts (hanging, forward, raised, out to the side, drawn back); keep the best.
  const starts = [[0.02, 0, 0.1, -0.2], [-1.2, 0, 0.15, -1.0], [-2.2, 0, 0.2, -0.5], [-0.4, 0, 1.2, -1.2], [0.5, 0, 0.2, -2.0], [-0.9, 0.3, 0.3, -1.9]];
  if (EXACT) starts.push([-1.0, s * 0.9, 0.9, -1.6, s * 0.6], [-1.3, -s * 0.9, 0.9, -1.2, -s * 0.8], [-0.7, -s * 0.8, 1.3, -1.9, -s * 1.2]);
  if (warm) starts.splice(0, 99, [pose.ang[ia][0], pose.ang[ia][1], pose.ang[ia][2] * s, pose.ang[ifo][0], pose.ang[ifo][1]]);
  let best = null, be = Infinity;
  for (const st of starts) {
    pose.ang[ia] = [st[0], st[1], st[2] * s]; pose.ang[ifo] = [st[3], st[4] || 0, 0];
    const e = descend();
    if (e < be) { be = e; best = [pose.ang[ia].slice(), pose.ang[ifo].slice()]; }
  }
  pose.ang[ia] = best[0]; pose.ang[ifo] = best[1];
  if (!WRIST) pose.err = Math.max(pose.err || 0, handPos(pose, side).distanceTo(target));
  if (!dir) return;
  const D = dir.clone().normalize(), U = up ? up.clone().normalize() : null;
  const herr = () => {
    const ax = handAxes(fk(pose)[ih]);
    let e = 1 - ax.z.dot(D);
    if (U) e += 0.5 * (1 - ax.y.dot(U));
    return e;
  };
  let step = 0.5;
  for (let it = 0; it < 200 && step > 1e-4; it++) {
    let improved = false;
    for (let k = 0; k < 3; k++) {
      const e0 = herr();
      for (const sg of [1, -1]) {
        const v0 = pose.ang[ih][k];
        pose.ang[ih][k] = clampA(v0 + sg * step, LIM.hand[k]);
        if (herr() < e0 - 1e-10) { improved = true; break; }
        pose.ang[ih][k] = v0;
      }
    }
    if (!improved) step *= 0.5;
  }
  pose.derr = Math.max(pose.derr || 0, 1 - handAxes(fk(pose)[ih]).z.dot(D));
}

/** Where the off hand grips a two-handed weapon held in the right hand: `d` along the weapon axis. */
function gripOnWeapon(pose, d, lateral = 0) {
  const M = fk(pose)[12];
  const ax = handAxes(M);
  return handPos(pose, 'R').add(ax.z.multiplyScalar(d)).add(ax.x.multiplyScalar(lateral));
}

// ---------- weapon styles and key poses ----------
export const STYLE = { spear: 0, roman: 1, pike: 2, musket: 3, rifle: 4, bow: 5, polearm: 6, lance: 7, sabre: 8 };
export const NSTYLE = 9;
export const BRACE = 0.088; // from a strung bow's grip back to its string
export const PIKE_D = 0.42; // how far ahead of the right hand the left holds a levelled pike
export const NPOSE = 8; // carry, ready, strikeA, its wind-up, dead, guard, second wind-up, second strike
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function blank() { return { ang: Array.from({ length: 13 }, () => [0, 0, 0]), off: [0, 0, 0], swing: [1, 1] }; }
function hangArms(p) {
  p.ang[3] = [0.02, 0, 0.1]; p.ang[4] = [-0.18, 0, 0]; p.ang[5] = [0.02, 0, -0.1]; p.ang[6] = [-0.18, 0, 0];
  p.ang[11] = [0, 0.15, 0]; p.ang[12] = [0, -0.15, 0];
}
function legs(p, l, r, drop = 0) {
  // l/r: [thigh pitch, shin bend, thigh roll]
  p.ang[7] = [l[0], 0, l[2] || 0.03]; p.ang[8] = [l[1], 0, 0];
  p.ang[9] = [r[0], 0, r[2] || -0.03]; p.ang[10] = [r[1], 0, 0];
  p.off = [0, -drop, 0];
}
function mounted(p) {
  p.ang[7] = [-1.38, -0.12, 0.42]; p.ang[8] = [1.45, 0, -0.1];
  p.ang[9] = [-1.38, 0.12, -0.42]; p.ang[10] = [1.45, 0, 0.1];
  p.off = [0, 0, 0];
}
function deadPose(p, mountedRider) {
  p.ang[0] = [0, 0, 0]; p.ang[1] = [-0.15, 0.2, 0.1]; p.ang[2] = [-0.3, 0.5, 0.25];
  p.ang[3] = [-0.6, 0.2, 1.3]; p.ang[4] = [-0.5, 0, 0]; p.ang[5] = [-2.4, -0.2, -0.5]; p.ang[6] = [-0.3, 0, 0];
  p.ang[11] = [0.4, 0, 0]; p.ang[12] = [-0.3, 0, 0];
  if (mountedRider) mounted(p);
  else { p.ang[7] = [-0.25, 0, 0.12]; p.ang[8] = [0.55, 0, 0]; p.ang[9] = [0.12, 0, -0.18]; p.ang[10] = [0.15, 0, 0]; }
  p.swing = [0, 0];
}

function author(style) {
  const rider = style === STYLE.lance || style === STYLE.sabre;
  const base = () => { const p = blank(); hangArms(p); if (rider) mounted(p); return p; };
  const carry = base(), ready = base(), sa = base(), sb = base(), dead = base();
  deadPose(dead, rider);
  EXACT = style !== STYLE.spear && style !== STYLE.roman && style !== STYLE.lance;
  const shieldL = (p, at, up = V(0, 1, 0)) => solveArm(p, 'L', at, V(-1, 0, 0.25), up);
  switch (style) {
    case STYLE.spear: {
      solveArm(carry, 'R', V(-0.16, 0.6, 0.13), V(0, 1, 0.06)); shieldL(carry, V(0.07, 0.62, 0.17)); carry.swing = [0, 0];
      ready.ang[1] = [0.05, -0.22, 0]; legs(ready, [-0.32, 0.3], [0.22, 0.25], 0.025);
      solveArm(ready, 'R', V(-0.2, 0.98, -0.02), V(0, -0.12, 1), V(0, 0, -1)); shieldL(ready, V(0.07, 0.72, 0.26)); ready.swing = [0, 0];
      sa.ang[1] = [0.16, 0.2, 0]; legs(sa, [-0.45, 0.42], [0.3, 0.2], 0.035);
      solveArm(sa, 'R', V(-0.1, 0.9, 0.36), V(0, -0.15, 1), V(0, 0, -1)); shieldL(sa, V(0.08, 0.7, 0.24));
      sb.ang[1] = [0.02, -0.35, 0]; legs(sb, [-0.35, 0.32], [0.24, 0.24], 0.03);
      solveArm(sb, 'R', V(-0.22, 1.0, -0.08), V(0, -0.1, 1), V(0, 0, -1)); shieldL(sb, V(0.07, 0.72, 0.27));
      break;
    }
    case STYLE.roman: {
      solveArm(carry, 'R', V(-0.16, 0.6, 0.13), V(0, 1, 0.06)); shieldL(carry, V(0.08, 0.6, 0.16)); carry.swing = [0, 0];
      ready.ang[1] = [0.02, -0.25, 0]; legs(ready, [-0.3, 0.28], [0.22, 0.22], 0.025);
      solveArm(ready, 'R', V(-0.22, 1.0, -0.1), V(0, 0.32, 1)); shieldL(ready, V(0.08, 0.62, 0.24)); ready.swing = [0, 0];
      // Gladius: short thrust from behind the scutum, and drawn back.
      sa.ang[1] = [0.18, 0.2, 0]; legs(sa, [-0.48, 0.45], [0.3, 0.22], 0.045);
      solveArm(sa, 'R', V(-0.17, 0.68, 0.32), V(0.02, 0.2, 1), V(0, 1, 0)); shieldL(sa, V(0.1, 0.62, 0.23));
      sb.ang[1] = [0.1, -0.25, 0]; legs(sb, [-0.4, 0.38], [0.26, 0.24], 0.04);
      solveArm(sb, 'R', V(-0.2, 0.72, 0.02), V(0, 0.3, 1), V(0, 1, 0)); shieldL(sb, V(0.08, 0.63, 0.26));
      break;
    }
    case STYLE.pike: {
      solveArm(carry, 'R', V(-0.16, 0.62, 0.11), V(0, 1, 0.04)); carry.swing = [1, 0];
      // charged at the shoulder: side on, the right arm stretched back along the shaft, the left bent under it
      const charge = (p, x, y, z, turn, l, r, d) => { p.ang[0] = [0, turn * 0.4, 0]; p.ang[1] = [0.1, turn * 0.6, 0]; p.ang[2] = [0, -turn * 0.8, 0]; legs(p, l, r, 0.035); solveArm(p, 'R', V(x, y, z), V(0.04, -0.03, 1), V(0, 1, 0)); solveArm(p, 'L', gripOnWeapon(p, d), null); p.swing = [0, 0]; };
      charge(ready, -0.12, 0.84, -0.27, -1.1, [-0.42, 0.36], [0.27, 0.24], PIKE_D);
      charge(sa, -0.12, 0.84, -0.12, -0.75, [-0.55, 0.5], [0.36, 0.18], PIKE_D);
      charge(sb, -0.12, 0.84, -0.31, -1.2, [-0.36, 0.34], [0.26, 0.27], PIKE_D);
      break;
    }
    case STYLE.musket: case STYLE.rifle: {
      const modern = style === STYLE.rifle;
      if (modern) { // port arms: across the chest
        carry.ang[1] = [0.06, 0, 0];
        solveArm(carry, 'R', V(-0.12, 0.6, 0.15), V(0.55, 0.78, 0.12), V(0, 0, 1)); solveArm(carry, 'L', gripOnWeapon(carry, 0.3), null); carry.swing = [0, 0];
      } else { // shouldered, upright at the right side
        solveArm(carry, 'R', V(-0.17, 0.6, 0.05), V(0, 1, -0.04), V(1, 0, 0)); carry.swing = [1, 0];
      }
      // levelled: side on, the butt in the hollow of the right shoulder, the cheek laid on the stock
      ready.ang[0] = [0, -0.42, 0]; ready.ang[1] = [0.07, -0.58, 0.08]; ready.ang[2] = [0.08, 0.88, 0.14]; legs(ready, [-0.28, 0.2], [0.16, 0.12], 0.012);
      solveArm(ready, 'R', V(-0.092, 0.855, 0.168), V(0.05, 0, 1), V(0, 1, 0)); solveArm(ready, 'L', gripOnWeapon(ready, 0.22), null); ready.swing = [0, 0];
      sa.ang[1] = [0.16, -0.38, 0]; sa.ang[2] = [0, 0.3, 0]; legs(sa, [-0.55, 0.5], [0.34, 0.22], 0.05);
      solveArm(sa, 'R', V(-0.15, 0.64, 0.1), V(0.2, 0.2, 1), V(0, 1, 0)); solveArm(sa, 'L', gripOnWeapon(sa, 0.22), null);
      sb.ang[1] = [0.06, -0.4, 0]; legs(sb, [-0.4, 0.38], [0.26, 0.24], 0.035);
      solveArm(sb, 'R', V(-0.17, 0.62, 0.0), V(0.1, 0.32, 1), V(0, 1, 0)); solveArm(sb, 'L', gripOnWeapon(sb, 0.22), null);
      break;
    }
    case STYLE.bow: {
      solveArm(carry, 'L', V(0.16, 0.52, 0.06), V(0, 1, 0.05), V(0, 0, 1)); carry.swing = [0, 1];
      ready.ang[0] = [0, -0.5, 0]; ready.ang[1] = [-0.03, -0.75, 0]; ready.ang[2] = [0, 1.15, 0]; legs(ready, [-0.2, 0.12], [0.12, 0.1], 0.01);
      solveArm(ready, 'L', V(0.0, 0.9, 0.44), V(0, 1, -0.06), V(0, 0.05, 1)); solveArm(ready, 'R', V(-0.066, 0.862, 0.07), null); ready.swing = [0, 0];
      // In hand-to-hand fighting archers hack with a short blade, the bow held low.
      solveArm(sa, 'L', V(0.17, 0.56, 0.1), V(0, 1, 0.1), V(0, 0, 1)); sa.ang[1] = [0.18, 0.15, 0]; legs(sa, [-0.4, 0.4], [0.28, 0.2], 0.03);
      solveArm(sa, 'R', V(-0.15, 0.74, 0.28), V(0.1, 0.35, 1), V(0, 1, 0));
      solveArm(sb, 'L', V(0.17, 0.56, 0.08), V(0, 1, 0.1), V(0, 0, 1)); sb.ang[1] = [-0.05, -0.25, 0]; legs(sb, [-0.3, 0.3], [0.22, 0.2], 0.02);
      solveArm(sb, 'R', V(-0.2, 1.06, -0.04), V(0, 1, 0.35), V(0, 0, -1));
      break;
    }
    case STYLE.polearm: {
      solveArm(carry, 'R', V(-0.16, 0.6, 0.12), V(0, 1, 0.05)); carry.swing = [1, 0];
      ready.ang[1] = [0.06, -0.25, 0]; legs(ready, [-0.34, 0.3], [0.22, 0.24], 0.03);
      solveArm(ready, 'R', V(-0.16, 0.6, 0.03), V(0.2, 0.42, 1), V(0, 1, 0)); solveArm(ready, 'L', gripOnWeapon(ready, 0.28), null); ready.swing = [0, 0];
      sa.ang[1] = [0.28, -0.05, 0]; legs(sa, [-0.5, 0.45], [0.3, 0.22], 0.045);
      solveArm(sa, 'R', V(-0.13, 0.7, 0.16), V(0.16, -0.3, 1), V(0, 1, 0)); solveArm(sa, 'L', gripOnWeapon(sa, 0.22), null);
      sb.ang[1] = [-0.12, -0.2, 0]; legs(sb, [-0.3, 0.28], [0.2, 0.2], 0.02);
      solveArm(sb, 'R', V(-0.13, 0.96, 0.08), V(0.15, 1, 0.45), V(0, 0, -1)); solveArm(sb, 'L', gripOnWeapon(sb, -0.2), null);
      break;
    }
    case STYLE.lance: {
      const reins = (p) => solveArm(p, 'L', V(0.05, 0.64, 0.24), V(-1, 0, 0.3), V(0, 1, 0));
      solveArm(carry, 'R', V(-0.17, 0.62, 0.1), V(0, 1, 0.14)); reins(carry);
      ready.ang[1] = [0.16, 0, 0];
      solveArm(ready, 'R', V(-0.13, 0.66, 0.05), V(0.1, -0.05, 1), V(0, 1, 0)); reins(ready);
      sa.ang[1] = [0.26, 0, 0]; solveArm(sa, 'R', V(-0.12, 0.66, 0.16), V(0.1, -0.08, 1), V(0, 1, 0)); reins(sa);
      sb.ang[1] = [0.1, 0, 0]; solveArm(sb, 'R', V(-0.14, 0.67, 0.0), V(0.1, -0.03, 1), V(0, 1, 0)); reins(sb);
      carry.swing = ready.swing = sa.swing = sb.swing = [0, 0];
      break;
    }
    case STYLE.sabre: {
      const reins = (p) => solveArm(p, 'L', V(0.05, 0.64, 0.24), V(-1, 0, 0.3), V(0, 1, 0));
      solveArm(carry, 'R', V(-0.2, 0.62, 0.13), V(-0.08, 1, -0.1), V(0, 0, 1)); reins(carry);
      ready.ang[1] = [0.18, 0, 0]; solveArm(ready, 'R', V(-0.22, 0.84, 0.27), V(-0.06, 0.3, 1), V(0, 1, 0)); reins(ready);
      sa.ang[1] = [0.28, 0.15, 0]; solveArm(sa, 'R', V(-0.27, 0.7, 0.24), V(-0.35, -0.1, 1), V(0, 1, 0)); reins(sa);
      sb.ang[1] = [0.05, -0.2, 0]; solveArm(sb, 'R', V(-0.21, 1.08, 0.05), V(0.12, 1, -0.2), V(0, 0, 1)); reins(sb);
      carry.swing = ready.swing = sa.swing = sb.swing = [0, 0];
      break;
    }
    default: break;
  }
  return [carry, ready, sa, sb, dead, ...second(style, base, ready, sa, sb)];
}
/** The parry, and a second blow of another kind (low thrust, overhand stab, cut from the other side). */
function second(style, base, ready, sa, sb) {
  const g = base(), w = base(), k = base(), Y = V(0, 1, 0), shieldL = (p, at) => solveArm(p, 'L', at, V(-1, 0, 0.25), Y);
  const two = (p, d) => solveArm(p, 'L', gripOnWeapon(p, d), null), foot = (p, d) => legs(p, [-0.28 - d, 0.28 + d], [0.2 + d * 0.6, 0.24], 0.025 + d * 0.1);
  for (const p of [g, w, k]) p.swing = [0, 0];
  if (style !== STYLE.lance && style !== STYLE.sabre) { foot(g, 0.1); foot(w, 0.04); foot(k, 0.2); g.ang[1] = [-0.06, 0.15, 0]; w.ang[1] = [0.03, -0.32, 0]; k.ang[1] = [0.2, 0.15, 0]; }
  switch (style) {
    case STYLE.spear:
      solveArm(g, 'R', V(-0.2, 0.74, -0.02), V(0, 0.45, 1), Y); shieldL(g, V(0.05, 0.8, 0.26));
      solveArm(w, 'R', V(-0.2, 0.62, -0.06), V(0, 0.2, 1), Y); shieldL(w, V(0.07, 0.72, 0.26));
      solveArm(k, 'R', V(-0.12, 0.68, 0.32), V(0, 0.18, 1), Y); shieldL(k, V(0.09, 0.7, 0.23)); break;
    case STYLE.roman:
      solveArm(g, 'R', V(-0.2, 0.68, 0.0), V(0, 0.25, 1), Y); shieldL(g, V(0.05, 0.74, 0.27));
      solveArm(w, 'R', V(-0.21, 1.04, 0.0), V(0, 0.2, 1), Y); shieldL(w, V(0.08, 0.66, 0.26));
      solveArm(k, 'R', V(-0.17, 0.9, 0.3), V(0.04, 0.05, 1), Y); shieldL(k, V(0.1, 0.62, 0.23)); break;
    case STYLE.pike:
      for (const p of [g, w, k]) { p.ang[0] = [0, -0.3, 0]; p.ang[1][1] = -0.45; p.ang[2] = [0, 0.6, 0]; } // at the hip
      solveArm(g, 'R', V(-0.18, 0.6, -0.1), V(0.1, 0.32, 1), Y); two(g, PIKE_D);
      solveArm(w, 'R', V(-0.18, 0.58, -0.2), V(0.1, 0.12, 1), Y); two(w, PIKE_D);
      solveArm(k, 'R', V(-0.18, 0.62, 0.0), V(0.1, 0.06, 1), Y); two(k, PIKE_D); break;
    case STYLE.musket: case STYLE.rifle:
      solveArm(g, 'R', V(-0.12, 0.68, 0.17), V(0.7, 0.66, 0.35), V(0, 0, 1)); two(g, 0.24);
      w.ang[1][1] = -0.6; w.ang[2] = [0.05, 0.5, 0];
      solveArm(w, 'R', V(-0.16, 0.76, 0.1), V(0.06, 0.02, 1), Y); two(w, 0.22);
      solveArm(k, 'R', V(-0.14, 0.8, 0.19), V(0.12, -0.08, 1), Y); two(k, 0.22); break;
    case STYLE.bow:
      for (const p of [g, w, k]) solveArm(p, 'L', V(0.17, 0.56, 0.08), V(0, 1, 0.1), V(0, 0, 1));
      solveArm(g, 'R', V(-0.1, 0.94, 0.26), V(0.7, 0.6, 0.3), V(0, 0, 1));
      solveArm(w, 'R', V(-0.32, 0.86, 0.04), V(-0.7, 0.5, -0.1), Y);
      solveArm(k, 'R', V(-0.07, 0.78, 0.31), V(0.6, 0.35, 0.8), Y); break;
    case STYLE.polearm:
      solveArm(g, 'R', V(-0.1, 0.72, 0.18), V(0.55, 0.8, 0.2), V(0, 0, 1)); two(g, 0.28);
      solveArm(w, 'R', V(-0.17, 0.64, -0.05), V(0.14, 0.06, 1), Y); two(w, 0.28);
      solveArm(k, 'R', V(-0.15, 0.68, 0.14), V(0.16, 0.05, 1), Y); two(k, 0.28); break;
    case STYLE.sabre: {
      for (const p of [g, w, k]) solveArm(p, 'L', V(0.05, 0.64, 0.24), V(-1, 0, 0.3), Y);
      g.ang[1] = [0.05, 0.05, 0]; solveArm(g, 'R', V(-0.12, 0.98, 0.27), V(0.65, 0.6, 0.2), V(0, 0, 1));
      w.ang[1] = [0.05, 0.25, 0]; solveArm(w, 'R', V(-0.02, 1.0, 0.24), V(0.4, 0.85, -0.2), V(0, 0, 1));
      k.ang[1] = [0.25, -0.2, 0]; solveArm(k, 'R', V(-0.29, 0.74, 0.21), V(-0.6, 0.05, 0.8), Y); break;
    }
    default: return [ready, sb, sa];
  }
  return [g, w, k];
}

/** Run the IK authoring (used by the bake script; the app reads the baked table). */
export function authorPoses() { return Array.from({ length: NSTYLE }, (_, s) => author(s)); }
let POSES = null;
/** Key poses: POSES[style][pose] = { ang[13][3], off[3], swing[2] }, baked in soldierPoses.js. */
export function poses() {
  if (!POSES) POSES = POSE_DATA.map((st) => st.map(([ang, off, swing]) => ({ ang, off, swing })));
  return POSES;
}

// ---------- shader ----------
// soldierSim.js poses every man once a frame and leaves his bones in a texture, one row per man:
// two texels a bone (a dual quaternion: rotation, and rotation × half translation), then the cloth
// particles, then hips, knees and ankles with the legs' thickness. The vertex shader only blends
// two bones, or lays a cloth vertex on the surface through the particles and clears it off the legs.
//
// Per instance: aVar  = (height scale, build, cloth tint, wear)
//               aMisc = (row in the texture, seed, option bits, fighting)
// Per vertex:   aSkin = (bone, second bone, weight of the second, cloth layer or 0),
//               aMO = (material, option group), aTex = (u, v, occlusion), aOff = place off the cloth surface.
export const rigVertPars = ({ cloth, legs, ncol, nrow }) => /* glsl */ `
attribute vec4 aVar;
attribute vec4 aMisc;
attribute vec4 aSkin;
attribute vec3 aOff;
attribute vec2 aMO;
uniform highp sampler2D uBones;
varying vec3 vRest;
varying float vMat;
varying vec4 vInst;          // seed, wear, tint, melee
float twHash(float n) { return fract(sin(n * 91.345 + 7.13) * 43758.5453); }
vec4 twTexel(int col) { return texelFetch(uBones, ivec2(col, int(aMisc.x + 0.5)), 0); }
bool twVisible(float g) {
  if (g < 0.5) return true;
  if (g > 3.5 && g < 4.5) return aMisc.w > 0.5;   // drawn for hand-to-hand fighting only
  if (g > 4.5 && g < 5.5) return aMisc.w <= 0.5;  // put away for hand-to-hand fighting
  return ((int(aMisc.z + 0.5) >> int(g + 0.5)) & 1) == 1;
}
vec3 twTurn(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec3 twNode(int r, int c) { return twTexel(${cloth} + r * ${ncol} + c).xyz; }
void twClear(inout vec3 p, vec3 outw, vec3 a, vec3 b, float ra, float rb) {
  // always square to the leg, so that a hem stays level where it lies on a knee
  vec3 u = b - a; float l2 = dot(u, u), t = dot(p - a, u) / l2, s = clamp(t, 0.0, 1.0);
  vec3 d = p - a - u * t; float R = mix(ra, rb, s), l = length(d), r = sqrt(max(R * R - (t - s) * (t - s) * l2, 0.0)) - l;
  if (r > 0.0) { d /= max(l, 0.0001); vec3 n = normalize(d + (outw - u * (dot(outw, u) / l2)) * 0.7); p += n * r / max(0.35, dot(n, d)); }
}
vec3 twCloth(vec3 rest, inout vec3 nrm) {
  float fu = aTex.x * ${ncol}.0, f = fract(fu); int j = int(fu);
  float fv = aTex.y * ${nrow - 1}.0; int i = min(int(fv), ${nrow - 2}); float t = fv - float(i);
  ivec4 c = ivec4(j + ${ncol - 1}, j, j + 1, j + 2) % ${ncol};
  float f2 = f * f, f3 = f2 * f;
  vec4 w = 0.5 * vec4(2.0 * f2 - f - f3, 2.0 - 5.0 * f2 + 3.0 * f3, f + 4.0 * f2 - 3.0 * f3, f3 - f2);
  vec4 dw = vec4(f - 1.0, -f, 1.0 - f, f);
  vec3 row[4]; vec3 T = vec3(0.0);
  for (int k = 0; k < 4; k++) {
    int r = clamp(i + k - 1, 0, ${nrow - 1});
    vec3 a = twNode(r, c.x), b = twNode(r, c.y), g = twNode(r, c.z), h = twNode(r, c.w);
    row[k] = a * w.x + b * w.y + g * w.z + h * w.w;
    if (k == 1 || k == 2) T += (a * dw.x + b * dw.y + g * dw.z + h * dw.w) * (k == 1 ? 1.0 - t : t);
  }
  vec3 p = mix(row[1], row[2], t);
  vec3 D = normalize((row[2] - row[0]) * (i == 0 ? 2.0 : 1.0) * (1.0 - t) + (row[3] - row[1]) * (i == ${nrow - 2} ? 2.0 : 1.0) * t);
  vec3 N = normalize(cross(D, T)); T = cross(N, D);
  p += T * aOff.x + D * aOff.y + N * aOff.z;
  nrm = normalize(T * nrm.x + D * nrm.y + N * nrm.z);
  // no thread inside a leg: each layer stops its own thickness off the skin
  float m = 0.002 + 0.004 * aSkin.w;
  vec4 a = twTexel(${legs}), b = twTexel(${legs + 1}), g = twTexel(${legs + 2});
  twClear(p, N, a.xyz, b.xyz, a.w + m, b.w + m); twClear(p, N, b.xyz, g.xyz, b.w + m, g.w + m);
  a = twTexel(${legs + 3}); b = twTexel(${legs + 4}); g = twTexel(${legs + 5});
  twClear(p, N, a.xyz, b.xyz, a.w + m, b.w + m); twClear(p, N, b.xyz, g.xyz, b.w + m, g.w + m);
  return p;
}
#ifdef TW_FACES
uniform sampler2D uFaces; uniform vec4 uFaceBox; uniform float uFaceH, uFaceSet[6]; // half the angle it covers, lowest and highest point, how many; rows to each
float twFaceRand(float n) { return fract(sin(n * 127.1 + 1.7) * 43758.5453); }
vec3 twFaceAt(float k, vec2 q) { float v = clamp(q.y * uFaceH, 0.5, uFaceH - 0.5); return texture2D(uFaces, vec2(q.x, (k * uFaceH + v) / (uFaceBox.w * uFaceH))).xyz * 0.0135; }
/** Every man his own face: between two of the twelve, and up to a fifth beyond. */
void twFace(inout vec3 p, inout vec3 n) {
  if (p.y < uFaceBox.y || p.y > uFaceBox.z || p.z < 0.0 || !(abs(aMO.x - 14.0) < 0.5 || abs(aMO.x - 6.0) < 0.5 || abs(aMO.x - 7.0) < 0.5)) return;
  float s = aMisc.y, r = twFaceRand(s * 211.0) * 6.0, a = uFaceSet[int(r)], b = uFaceSet[int(mod(r + 1.0 + 4.999 * twFaceRand(s * 307.0), 6.0))], w = -0.1 + 0.6 * twFaceRand(s * 419.0);
  vec3 c = abs(aMO.x - 7.0) < 0.5 ? vec3(sign(p.x) * 0.01678, 0.93212, 0.0787) : p; // (an eye moves as one)
  vec2 q = vec2(atan(c.x, c.z - 0.012) / uFaceBox.x * 0.5 + 0.5, (c.y - uFaceBox.y) / (uFaceBox.z - uFaceBox.y));
  vec3 d = mix(twFaceAt(a, q), twFaceAt(b, q), w);
  if (aMO.x > 13.5 || aMO.x < 6.5) { // the normal turns with the slope of the change
    const float e = 0.0032; float l = max(length(p.xz - vec2(0.0, 0.012)), 0.02);
    vec2 qx = vec2(e / l / uFaceBox.x * 0.5, 0.0), qy = vec2(0.0, e / (uFaceBox.z - uFaceBox.y));
    vec3 dx = (mix(twFaceAt(a, q + qx), twFaceAt(b, q + qx), w) - d) / e, dy = (mix(twFaceAt(a, q + qy), twFaceAt(b, q + qy), w) - d) / e;
    vec3 tx = vec3(p.z - 0.012, 0.0, -p.x) / l; n = normalize(n - tx * dot(dx, n) - vec3(0.0, 1.0, 0.0) * dot(dy, n));
  }
  p += d;
  if (abs(aMO.x - 6.0) < 0.5 && abs(aMO.y - 2.0) < 0.5) { // the moustache: short or long, straight or drooping
    float h = twFaceRand(s * 523.0), g = twFaceRand(s * 631.0), x = abs(p.x); p.x *= 0.74 + 0.36 * h; p.y += (g - 0.62) * 16.0 * x * x; p.z -= max(0.0, h - 0.5) * 3.0 * x * x;
  }
}
#endif
vec3 twSkin(vec3 pos, inout vec3 nrm) {
  vRest = pos; vMat = aMO.x;
  vInst = vec4(aMisc.y, aVar.w, aVar.z, aMisc.w);
  if (!twVisible(aMO.y)) { nrm = vec3(0.0, 1.0, 0.0); return vec3(0.0); }
  #ifdef TW_FACES
  twFace(pos, nrm);
  #endif
  vec3 p;
  if (aSkin.w > 0.5) p = twCloth(pos, nrm);
  else {
    int a = int(aSkin.x + 0.5) * 2;
    vec4 r = twTexel(a), d = twTexel(a + 1);
    if (aSkin.z > 0.002) {
      int b = int(aSkin.y + 0.5) * 2; vec4 r2 = twTexel(b); float k = dot(r, r2) < 0.0 ? -aSkin.z : aSkin.z;
      r = r * (1.0 - aSkin.z) + r2 * k; d = d * (1.0 - aSkin.z) + twTexel(b + 1) * k;
      float l = 1.0 / length(r); r *= l; d *= l;
    }
    p = twTurn(r, pos) + 2.0 * (r.w * d.xyz - d.w * r.xyz + cross(r.xyz, d.xyz));
    nrm = twTurn(r, nrm);
  }
  // height and build of this man (feet stay on the ground)
  p.y *= aVar.x; p.xz *= aVar.y;
  return p;
}
`;
