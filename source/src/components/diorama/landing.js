// Troops at sea: they lie off the coast in boats, run in when their unit goes ashore, jump out over
// the bow once she grounds, and wade up the beach to their ranks; when they are taken off again the
// boats come in for them. Positions are the board's world units.
import * as THREE from 'three';
import { BOATS, boatFor } from './craft.js';

const M = new THREE.Matrix4(), O = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
const wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
const SPEED = 0.21, OUT = 0.24; // boat's speed; seconds between the rows as they jump out

export function boatsFor(u, year) {
  const type = boatFor(year), B = BOATS[type], n = Math.ceil(u.figs.length / B.cap);
  return { type, B, list: Array.from({ length: n }, (_, i) => ({ off: (i - (n - 1) / 2) * B.gap, back: (i % 2) * -0.05, mode: null, x: 0, z: 0, yaw: 0, sp: 0, t: 0, ph: i * 1.7 })) };
}
const seat = (B, b, i, o) => { const c = (i % B.cols) - (B.cols - 1) / 2, r = Math.floor(i / B.cols), x = c * B.dx, z = B.z0 - r * B.dz, s = Math.sin(b.yaw), k = Math.cos(b.yaw); o.x = b.x + x * k + z * s; o.z = b.z - x * s + z * k; o.row = r; return o; };
const st = {}, bowP = {};
const EDGE = 0.965; // boats keep this far inside the board, as they are long
/** Boats give way to each other and to ships: pushed out of an oval round the other's hull. */
function giveWay(b, B, others, dt) {
  const s = Math.sin(b.yaw), k = Math.cos(b.yaw), len = 0.2, wid = B.gap * 0.98; let px = 0, pz = 0;
  for (const o of others) {
    if (o === b || (o.mode === null && !o.ship)) continue;
    const dx = b.x - o.x, dz = b.z - o.z, a = (dx * s + dz * k) / (o.ship ? len + 0.02 : len), c = (dx * k - dz * s) / (o.ship ? wid + 0.03 : wid), q = Math.hypot(a, c);
    if (q < 1) { const w = (1 - q) / (Math.hypot(dx, dz) || 1e-3), side = Math.abs(dx) + Math.abs(dz) < 1e-3 ? 1 : 0; px += (dx + side * k * 0.01) * w; pz += (dz - side * s * 0.01) * w; }
  }
  return [px * 0.42 * dt, pz * 0.42 * dt];
}

/** Move the boats of a unit for this frame. env: { dt, time, waterY, wet(x, z), size, foam(x, y, z), sound(kind, x, y, z) } */
export function sailBoats(set, u, ux, uz, env) {
  const L = u.boats, { B, type } = L, { dt, time, wet } = env, fx = Math.sin(u.facing), fz = -Math.cos(u.facing), sea = wet(ux, uz) && wet(ux + fx * 0.05, uz + fz * 0.05);
  if (!sea) { L.hx = ux; L.hz = uz; } L.sea = sea; // the last dry place the unit held
  const rx = Math.cos(u.facing), rz = Math.sin(u.facing), afloat = (x, z, yaw) => wet(x, z) && wet(x + Math.sin(yaw) * B.bow * 0.8, z + Math.cos(yaw) * B.bow * 0.8);
  L.list.forEach((b, i) => {
    const men = u.figs.filter((f, q) => Math.floor(q / B.cap) === i), X = Math.max(-EDGE, Math.min(EDGE, ux + rx * b.off + fx * b.back)), Z = Math.max(-EDGE, Math.min(EDGE, uz + rz * b.off + fz * b.back)); b.t += dt;
    if (!b.mode) {
      if (!sea || !(u.toSea || u.landing)) return; // only for men who are to embark
      const fresh = men.every((f) => f.px == null); // the scene opens with them already at sea
      if (fresh) { b.mode = 'sail'; b.x = X; b.z = Z; b.yaw = Math.PI - u.facing; for (const f of men) f.abd = 2; } else { b.mode = 'come'; b.t = 0; b.yaw = Math.atan2(-fx, -fz); b.x = X + fx * 0.32; b.z = Z + fz * 0.32; if (!wet(b.x, b.z)) { b.x = X; b.z = Z; } }
    }
    if (sea && b.mode === 'beach') { b.mode = 'load'; b.t = 0; }
    if (!sea && (b.mode === 'load' || b.mode === 'come')) { b.mode = 'beach'; b.t = 0; }
    let gx = b.x, gz = b.z;
    if (b.mode === 'sail') { gx = X; gz = Z; } else if (b.mode === 'come') { gx = (L.hx ?? X) + rx * b.off; gz = (L.hz ?? Z) + rz * b.off; }
    const dx = gx - b.x, dz = gz - b.z, d = Math.hypot(dx, dz), want = b.mode === 'sail' || b.mode === 'come' ? Math.min(SPEED * (type === 'cutter' ? 0.9 : 1.1), d * 2.2) : 0;
    b.sp += (want - b.sp) * Math.min(1, dt * 2.5);
    if (d > 0.012 && want) b.yaw += wrap(Math.atan2(dx, dz) - b.yaw) * Math.min(1, dt * (d > 0.05 ? 3.2 : 0.8)); else if (b.mode === 'sail' && sea) b.yaw += wrap(Math.PI - u.facing - b.yaw) * Math.min(1, dt * 0.5);
    if (b.sp > 1e-4 && d > 1e-5) {
      const s = Math.min(d, b.sp * dt), nx = b.x + (dx / d) * s, nz = b.z + (dz / d) * s;
      if (afloat(nx, nz, b.yaw)) { b.x = nx; b.z = nz; } else if (b.mode === 'come') { b.mode = 'load'; b.t = 0; b.sp = 0; } else if (!sea || !wet(nx, nz)) { b.sp = 0; if (!sea) { b.mode = 'beach'; b.t = 0; } } else { b.x = nx; b.z = nz; }
    } else if (b.mode === 'come' && d < 0.02) { b.mode = 'load'; b.t = 0; }
    if (b.mode === 'sail' || b.mode === 'come') { const [ax, az] = giveWay(b, B, env.others, dt), nx = Math.max(-EDGE, Math.min(EDGE, b.x + ax)), nz = Math.max(-EDGE, Math.min(EDGE, b.z + az)); if (wet(nx, nz)) { b.x = nx; b.z = nz; } }
    if (b.mode === 'load' && ((b.t > 0.4 && men.every((f) => !f.alive || f.abd === 2)) || b.t > 5)) { for (const f of men) if (f.alive) f.abd = 2; b.mode = 'sail'; b.t = 0; }
    if (b.mode === 'beach' && !sea) men.forEach((f, q) => { if (f.abd === 2 && b.t > 0.35 + Math.floor(q / B.cols) * OUT) { f.abd = 1; f.abT = time; } });
    // on the swell: a little heave, pitch and roll, less when she is aground
    const k = b.mode === 'beach' ? 0.25 : 1, y = env.waterY + Math.sin(time * 1.5 + b.ph) * 0.0011 * k; b.y = y;
    E.set(Math.sin(time * 1.2 + b.ph) * 0.022 * k - b.sp * 0.12, b.yaw, Math.sin(time * 0.95 + b.ph * 2) * 0.03 * k, 'YXZ'); M.compose(V.set(b.x, y, b.z), Q.setFromEuler(E), S.setScalar(env.size));
    if (type === 'lcvp' && b.sp > 0.02) { b.hum = (b.hum || 0) - dt; if (b.hum <= 0) { b.hum = 1.5; env.sound('launch', b.x, y, b.z); } }
    if (env.size > 0.01) {
      set.put(type === 'lcvp' && b.mode === 'beach' && b.t > 0.15 ? 'lcvp:open' : type, M);
      if (B.oars) { const r0 = b.row || 0; b.row = r0 + dt * (0.6 + b.sp * 22); if (b.sp > 0.02 && Math.floor(b.row / 6.283) !== Math.floor(r0 / 6.283)) env.sound('oar', b.x, y, b.z); const w = b.sp > 0.01 ? 1 : 0.12; for (const [n, s] of [['L', 1], ['R', -1]]) set.put(`cutter:${n}`, O.multiplyMatrices(M, P.makeRotationFromEuler(E.set(0, s * Math.sin(b.row) * 0.2 * w, s * Math.cos(b.row) * 0.09 * w)).setPosition(0, Math.cos(b.row) * 0.002 * w, Math.sin(b.row) * 0.004 * w))); }
      if (b.sp > 0.05 && Math.random() < dt * 26) for (const s of [-1, 1]) env.foam(b.x + Math.sin(b.yaw) * B.bow * 0.75 + Math.cos(b.yaw) * s * 0.02, env.waterY + 0.002, b.z + Math.cos(b.yaw) * B.bow * 0.75 - Math.sin(b.yaw) * s * 0.02, Math.cos(b.yaw) * s * 0.03, -Math.sin(b.yaw) * s * 0.03);
    }
  });
}
const P = new THREE.Matrix4();

/** Where a man of such a unit is to be: aboard, jumping out, going to his boat, or (null) in the ranks. */
export function aboard(u, i, f, time) {
  const L = u.boats, B = L.B, b = L.list[Math.floor(i / B.cap)]; if (!b?.mode) return null;
  const q = i % B.cap;
  if (f.abd === 2) { seat(B, b, q, st); return { x: st.x, z: st.z, y: b.y - B.drop + 0.002, yaw: Math.PI - b.yaw, sit: true }; }
  if (f.abd === 1) { // over the bow, then to his place in the line
    const s = Math.sin(b.yaw), k = Math.cos(b.yaw), sx = ((q % B.cols) - (B.cols - 1) / 2) * B.dx * 1.4; bowP.x = b.x + s * (B.bow + 0.03) + k * sx; bowP.z = b.z + k * (B.bow + 0.03) - s * sx;
    if (Math.hypot(f.px - bowP.x, f.pz - bowP.z) < 0.016 || time - f.abT > 1.5) f.abd = 0; else return { x: bowP.x, z: bowP.z };
  }
  if (b.mode === 'load') { seat(B, b, q, st); if (Math.hypot(f.px - st.x, f.pz - st.z) < 0.014) f.abd = 2; return { x: st.x, z: st.z }; }
  return L.sea && L.hx != null ? { hold: true } : null;
}
