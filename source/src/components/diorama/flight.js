// How the aircraft of a replay fly: round a course between their own station and the enemy's, in
// formation, banking into the turns; dive bombers and fighters go down on the target, level bombers
// drop a stick in passing, and the bombs fall with the board's gravity.
import * as THREE from 'three';
import { PLANES } from './craft.js';

const M = new THREE.Matrix4(), P = new THREE.Matrix4(), T = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
const bump = (x) => (Math.abs(x) >= 1 ? 0 : (1 - x * x) ** 2);
const wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
const VIC = [[0, 0], [-1, -1], [1, -1], [-2, -2], [2, -2], [0, -2.4]]; // the leader, then echeloned back on both sides

/**
 * One frame of a unit's aircraft. env: { dt, time, ux, uz: its station (world), ground(x, z), gravity,
 * target: { x, z } or null, size: 0..1, bomb(x, y, z, vx, vy, vz), sound(kind, x, y, z, n) }
 */
export function fly(set, u, env) {
  const { dt, time, size } = env, type = u.plane, A = PLANES[type], a = (u.air ||= { cx: env.ux, cz: env.uz, dir: u.facing, len: 0.26, th: Math.PI * 1.2, load: [] });
  if (A.tied) { // a balloon rides on its ropes over the station, leaning with the wind
    a.cx += (env.ux - a.cx) * Math.min(1, dt * 1.5); a.cz += (env.uz - a.cz) * Math.min(1, dt * 1.5);
    const f = u.figs.find((q) => q.type === 'plane'), y = env.ground(a.cx, a.cz) + A.alt; E.set(Math.sin(time * 0.31) * 0.05, 0.4, 0.04 + Math.sin(time * 0.43 + 1) * 0.05); f.wx = a.cx; f.wy = y; f.wz = a.cz;
    if (size > 0.01) set.put(type, M.compose(V.set(a.cx, y, a.cz), Q.setFromEuler(E), S.setScalar(size))); return;
  }
  // The course: an ellipse round the middle of the way to the target, or a circuit over the station.
  let tx = env.ux, tz = env.uz, len = 0.26, dir = a.dir; const g = env.target;
  if (g) { const dx = g.x - env.ux, dz = g.z - env.uz, d = Math.hypot(dx, dz), k = Math.min(1, 0.95 / (d || 1)); tx = g.x - dx * k * 0.5; tz = g.z - dz * k * 0.5; len = Math.min(0.62, Math.max(0.3, d * k * 0.5 + 0.12)); if (d > 0.02) dir = Math.atan2(dx, -dz); }
  const e = Math.min(1, dt * 0.55); a.cx += (tx - a.cx) * e; a.cz += (tz - a.cz) * e; a.len += (len - a.len) * e; a.dir += wrap(dir - a.dir) * e;
  const wide = Math.max(0.2, a.len * 0.52), sn = Math.sin(a.dir), cs = -Math.cos(a.dir), at = (th, side, o) => { const L = a.len * Math.cos(th), W = (wide + side) * Math.sin(th); o.x = a.cx + sn * (L + side * Math.cos(th)) - cs * W; o.z = a.cz + cs * (L + side * Math.cos(th)) + sn * W; return o; };
  const p0 = {}, p1 = {}, p2 = {}, ring = (th) => Math.hypot(a.len * Math.sin(th), wide * Math.cos(th));
  a.th += (A.v * dt) / ring(a.th);
  const span = (type === 'b17' ? 0.25 : type === 'he111' ? 0.2 : 0.14) * 0.56, K = A.k; let i = -1; a.snd = (a.snd ?? 0) - dt;
  for (const f of u.figs) {
    if (f.type !== 'plane') continue; i++;
    const [vx, vz] = VIC[i % VIC.length], r = ring(a.th), th = a.th + (vz * span * 0.95) / r, side = vx * span, h = 0.012;
    at(th - h, side, p0); at(th, side, p1); at(th + h, side, p2);
    const hx = p2.x - p0.x, hz = p2.z - p0.z, hl = Math.hypot(hx, hz) || 1e-6, ds = hl / 2;
    // down on the target: the place on the course nearest to it, each man after the one before
    const over = g && A.dive ? Math.atan2(((g.x - a.cx) * -cs + (g.z - a.cz) * sn) / wide, ((g.x - a.cx) * sn + (g.z - a.cz) * cs) / a.len) : 0, W = 0.95, x = g && A.dive ? wrap(th - over + 0.12) / W : 9, low = A.alt * A.dive;
    const slope = (q) => bump(q * (q < 0 ? 1.45 : 0.85)), y0 = env.ground(a.cx, a.cz) * 0.4 + A.alt + Math.sin(time * 0.7 + i * 2.1) * 0.006 + (i % 3) * 0.012, dive = (f.dv = (f.dv ?? 0) + ((g && A.dive && size > 0.5 ? 1 : 0) - (f.dv ?? 0)) * Math.min(1, dt * 0.8));
    const y = y0 - low * slope(x) * dive, rise = (-low * (slope(x + h / W) - slope(x - h / W)) * dive) / (hl || 1), turnK = wrap(Math.atan2(p2.x - p1.x, p2.z - p1.z) - Math.atan2(p1.x - p0.x, p1.z - p0.z)) / ds, bank = THREE.MathUtils.clamp(turnK * A.v * A.v * -2.1, -(A.bank || 0.95), A.bank || 0.95);
    f.bank = (f.bank ?? bank) + (bank - (f.bank ?? bank)) * Math.min(1, dt * 3); f.pitch = (f.pitch ?? 0) + (Math.atan(rise) - (f.pitch ?? 0)) * Math.min(1, dt * 9);
    const yaw = Math.atan2(hx, hz); f.wx = p1.x; f.wy = y; f.wz = p1.z;
    if (a.snd <= 0 && i === 0 && size > 0.5) { a.snd = 1.45; env.sound('plane', p1.x, y, p1.z, A.hum); }
    if (type === 'ju87' && dive > 0.6 && x > -0.6 && x < 0 && (f.was ?? 9) <= -0.6) env.sound('siren', p1.x, y, p1.z, 1); f.was = x;
    if (size > 0.01) {
      E.set(-f.pitch, yaw, f.bank + Math.sin(time * 1.3 + i) * 0.02, 'YXZ'); M.compose(V.set(p1.x, y, p1.z), Q.setFromEuler(E), S.setScalar(size)); set.put(type, M);
      for (const [a1, b1, c1] of set.meshes[type].userData.props) { P.multiplyMatrices(M, T.makeTranslation(a1, b1, c1)); set.put(`${type}:disc`, P); T.makeRotationZ(time * 31 + i + a1 * 50); set.put(`${type}:prop`, P.multiply(T)); }
    }
    // Bombs away: let go so far short of the target that the fall carries them on to it.
    f.rack = f.rack ?? 0; f.gapT = (f.gapT ?? 0) - dt;
    if (g && size > 0.9) {
      const dx = g.x - p1.x, dz = g.z - p1.z, fx = hx / hl, fz = hz / hl, ahead = dx * fx + dz * fz, off = Math.abs(dx * fz - dz * fx), vy = A.v * rise, fall = (vy + Math.sqrt(vy * vy + 2 * env.gravity * Math.max(0.01, y - env.ground(g.x, g.z)))) / env.gravity, lead = A.v * fall;
      if (ahead < -0.2 || ahead > 0.6) f.rack = A.bombs;
      if (f.rack > 0 && f.gapT <= 0 && off < 0.12 && ahead > -0.05 && ahead < lead + 0.03 * (A.bombs / 2) + 0.01) { f.rack--; f.gapT = 0.11; env.bomb(p1.x, y - 1.4 * K, p1.z, A.v * fx + (Math.random() - 0.5) * 0.02, vy, A.v * fz + (Math.random() - 0.5) * 0.02); }
    }
  }
}
