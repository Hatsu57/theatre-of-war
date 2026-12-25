// The airborne: transports come over in a V, the men jump one after another along the line of flight,
// drift down under their canopies, land where they land, and run together to their unit's place.
import * as THREE from 'three';
import { PLANES } from './craft.js';

const M = new THREE.Matrix4(), P = new THREE.Matrix4(), T = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
const LANE = [0, -0.21, 0.21], BACK = [0, -0.17, -0.17], FALL = 0.125, LEAD = 0.95; // the V; board units per second under a canopy; how far out the scene opens
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The unit is put down at (x, z), its transports coming from (fx, fz): board world units. */
export function beginDrop(u, type, x, z, fx, fz) {
  const d = Math.hypot(x - fx, z - fz) || 1, v = PLANES[type].v, men = u.figs.filter((f) => f.alive), rows = Math.ceil(men.length / 3);
  u.lift = { type, x, z, dx: (x - fx) / d, dz: (z - fz) / d, t0: null, snd: 0 }; // t0: set by the first frame
  men.forEach((f, i) => { const k = i % 3, along = (Math.floor(i / 3) - (rows - 1) / 2) * 0.062 - 0.05; f.drop = { k, t: (LEAD + along - BACK[k]) / v + Math.random() * 0.08, sway: Math.random() * 6, yaw: Math.random() * 6.28, gone: false }; f.abd = 2; f.px = x; f.pz = z; f.canopy = null; });
}

/** The transports of a unit for this frame. env: { dt, time, ground(x, z), sound } */
export function flyOver(set, u, env) {
  const L = u.lift, A = PLANES[L.type]; L.t0 ??= env.time; const s = A.v * (env.time - L.t0) - LEAD; if (s > 2.1) { u.lift = null; return; }
  const yaw = Math.atan2(L.dx, L.dz), size = smooth(-LEAD - 0.02, -LEAD + 0.1, s) * (1 - smooth(1.6, 2.1, s)); L.snd -= env.dt;
  for (let k = 0; k < 3; k++) {
    const a = s + BACK[k], x = L.x + L.dx * a - L.dz * LANE[k], z = L.z + L.dz * a + L.dx * LANE[k], y = height(L, env.ground) + Math.sin(env.time * 0.8 + k * 2) * 0.004;
    E.set(0, yaw, Math.sin(env.time * 0.6 + k) * 0.03, 'YXZ'); M.compose(V.set(x, y, z), Q.setFromEuler(E), S.setScalar(size)); set.put(L.type, M);
    for (const [p, q, r] of set.meshes[L.type].userData.props) { P.multiplyMatrices(M, T.makeTranslation(p, q, r)); set.put(`${L.type}:disc`, P); T.makeRotationZ(env.time * 31 + k + p * 50); set.put(`${L.type}:prop`, P.multiply(T)); }
    if (k === 0 && L.snd <= 0 && s < 1.3) { L.snd = 1.45; env.sound('plane', x, y, z, A.hum); }
  }
}
const height = (L, ground) => (L.y ??= ground(L.x, L.z) + PLANES[L.type].alt);

/** Where a man who jumps is now, or null once he is down. */
export function falling(set, u, f, env) {
  const D = f.drop, L = D.lift || (D.lift = u.lift), t = env.time - L.t0 - D.t, A = PLANES[L.type]; D.at ||= {};
  if (t < 0) { D.at.x = f.px; D.at.z = f.pz; D.at.y = 60; D.at.sit = true; D.at.yaw = 0; return D.at; } // still in the aircraft
  if (!D.gone) { const s = A.v * D.t - LEAD + BACK[D.k]; D.gone = true; D.x = L.x + L.dx * s - L.dz * LANE[D.k]; D.z = L.z + L.dz * s + L.dx * LANE[D.k]; D.y = height(L, env.ground) - 0.02; D.vy = 0; }
  const open = smooth(0.25, 0.85, t); D.vy = Math.max(-0.42 * (1 - open) - FALL * open, D.vy - env.dt * 0.9); D.y += D.vy * env.dt;
  const carry = A.v * 0.75 * (1 - open) + 0.012; D.x += (L.dx * carry + 0.006) * env.dt; D.z += (L.dz * carry + 0.004) * env.dt;
  const lim = env.R * 0.97; D.x = Math.max(-lim, Math.min(lim, D.x)); D.z = Math.max(-lim, Math.min(lim, D.z));
  const g = env.ground(D.x, D.z), sw = Math.sin(env.time * 1.5 + D.sway) * 0.13, sv = Math.cos(env.time * 1.2 + D.sway) * 0.09;
  if (D.y <= g) { f.drop = null; f.abd = 0; f.px = D.x; f.pz = D.z; f.canopy = { x: D.x, y: g, z: D.z, t: env.time, yaw: D.yaw }; env.sound('hit', D.x, g, D.z); return null; }
  E.set(sv, D.yaw, sw, 'YXZ'); set.put('chute', M.compose(V.set(D.x, D.y + 0.0305, D.z), Q.setFromEuler(E), S.set(0.15 + 0.85 * open, 0.5 + 0.5 * open, 0.15 + 0.85 * open)));
  D.at.x = D.x; D.at.z = D.z; D.at.y = D.y; D.at.sit = true; D.at.yaw = D.yaw; return D.at;
}

/** A canopy on the ground: it spills its air, settles beside its man and is left behind. */
export function spill(set, f, env) {
  const c = f.canopy, t = env.time - c.t; if (t > 9) { f.canopy = null; return; }
  const g = env.ground(c.x, c.z), y = Math.max(g, c.y - FALL * t), k = y > g ? 0 : smooth(0, 1.1, t - Math.max(0, (c.y - g) / FALL)), gone = 1 - smooth(7, 9, t); E.set(k * 1.15, c.yaw, 0, 'YXZ');
  set.put('chute', M.compose(V.set(c.x, y + 0.0305 * (1 - k) + 0.002, c.z), Q.setFromEuler(E), S.set(1 - 0.25 * k, 1 - 0.55 * k, (1 - 0.8 * k)).multiplyScalar(Math.max(0.001, gone))));
}
