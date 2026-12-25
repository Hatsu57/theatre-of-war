// Tanks of the interwar years and the Second World War that machines.js does not have, built in metres
// from each vehicle's main dimensions (hull length, width, height, running gear, turret, gun), and
// which of them fought in each battle.
import { Kit, C, mirror, oct, STEEL, TRACK, RUBBER, IRON, WOOD, GLASS, markI, markIV, t34, panzer, sherman } from './machines.js';

/**
 * Running gear on both sides. x: track centre, w: track width, wheels: [z…], r: wheel radius, drive /
 * idler: [z, y, r], ret: return rollers' z at height ry, links per track, kind: 'disc' | 'christie' | 'bogie'.
 */
function gear(k, p, { x, w, wheels, r, drive, idler, ret = [], ry = 0.8, links = 80, kind = 'disc', th = 0.05, rr = 0.09 }) {
  mirror((s) => {
    const X = s * x, y = r + th;
    k.track([drive, idler, ...wheels.map((z) => [z, y, r + 0.015]), ...ret.map((z) => [z, ry, rr])], X, w, links, th);
    wheels.forEach((z, i) => {
      const o = kind === 'overlap' ? s * (i % 2 ? 0.09 : -0.07) : 0, ww = kind === 'overlap' ? 0.2 : w * 0.72;
      k.cyl('x', r, ww, RUBBER, X + o, y, z, { seg: 22 }).cyl('x', r * (kind === 'christie' ? 0.84 : 0.74), ww + 0.03, p, X + o, y, z, { seg: 22 }).cyl('x', r * 0.26, ww + 0.1, STEEL, X + o, y, z, { seg: 10 });
      if (r > 0.33) for (let q = 0; q < 6; q++) { const a = (q / 6) * Math.PI * 2; k.cyl('x', 0.028, ww + 0.07, IRON, X + o, y + Math.cos(a) * r * 0.52, z + Math.sin(a) * r * 0.52, { seg: 6 }); }
    });
    for (const [z, yy, q] of [drive, idler]) k.cyl('x', q * 0.94, w * 0.55, p, X, yy, z, { seg: 20 }).cyl('x', q * 0.4, w * 0.75, STEEL, X, yy, z, { seg: 10 });
    for (const z of ret) k.cyl('x', rr, w * 0.6, RUBBER, X, ry, z, { seg: 12 });
    if (kind === 'bogie') for (let i = 0; i < wheels.length - 1; i += 2) k.box(w * 0.3, 0.12, wheels[i + 1] - wheels[i] + 0.1, p, X + s * w * 0.42, y + 0.06, (wheels[i] + wheels[i + 1]) / 2);
  });
  return k;
}
const hatch = (k, p, x, y, z, r = 0.26) => k.cyl('y', r, 0.05, p, x, y, z).cyl('y', r * 0.8, 0.03, STEEL, x, y + 0.03, z).box(0.12, 0.03, 0.03, IRON, x, y + 0.055, z);
const lamp = (k, p, x, y, z) => k.cyl('z', 0.09, 0.1, p, x, y, z, { seg: 12 }).cyl('z', 0.075, 0.02, GLASS, x, y, z + 0.055, { seg: 12 });
const mg = (k, x, y, z, l = 0.4) => k.cyl('z', 0.022, l, IRON, x, y, z + l / 2, { seg: 8 });
/** Tools and stowage on a track guard: shovel, jack, box, tow rope. */
const stow = (k, p, s, x, y, z) => k.box(0.05, 0.03, 0.95, WOOD, s * x, y + 0.03, z).box(0.18, 0.02, 0.24, STEEL, s * x, y + 0.03, z + 0.55).box(0.3, 0.2, 0.55, p, s * x, y + 0.11, z - 1.0);
const rect = (w, z0, z1) => [[-w, z0], [w, z0], [w, z1], [-w, z1]];
const ring = (w, a, b, n = 16) => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2, z = Math.cos(t); return [Math.sin(t) * w, z > 0 ? z * a : z * b]; });
const gun = (k, p, x, y, z, l, r, brake = 0) => { k.cyl('z', r, l, p, x, y, z + l / 2, { r2: r * 0.78 }); if (brake) k.cyl('z', r * 1.35, brake, p, x, y, z + l + brake / 2 - 0.02).cyl('z', r * 1.4, 0.05, IRON, x, y, z + l + brake * 0.35).cyl('z', r * 0.6, 0.02, IRON, x, y, z + l + brake); else k.cyl('z', r * 0.55, 0.02, IRON, x, y, z + l); return k; };
/** The crosses, stars and flashes: thin plates laid on the armour. */
const cross = (k, s, x, y, z, h, lean = 0) => { for (const [a, b, o, c] of [[h, h * 0.42, 0, '#d9d7cc'], [h * 0.42, h, 0, '#d9d7cc'], [h * 0.92, h * 0.24, 0.006, '#16171a'], [h * 0.24, h * 0.92, 0.006, '#16171a']]) k.box(0.012, a, b, C(c), s * (x + o), y, z, 0, 0, s * lean); return k; };
const flash = (k, s, x, y, z) => { for (const [d, c] of [[-0.17, '#a02a22'], [0, '#dcd9cd'], [0.17, '#a02a22']]) k.box(0.012, 0.34, 0.17, C(c), s * x, y, z + d); return k; };

/** Panzer II: 4.81 m long, 2.22 m wide, 1.99 m high, five wheels on leaf springs, 2 cm gun left of centre. */
function pz2(p) {
  const k = gear(new Kit(p), p, { x: 0.94, w: 0.3, wheels: [-1.5, -0.8, -0.1, 0.6, 1.3], r: 0.275, drive: [2.0, 0.66, 0.29], idler: [-2.05, 0.55, 0.27], ret: [-1.3, -0.4, 0.5, 1.3], ry: 0.86, links: 84 });
  k.side([[2.25, 0.55], [2.3, 0.75], [1.72, 1.02], [-2.1, 1.02], [-2.35, 0.8], [-2.2, 0.42], [1.8, 0.36]], 1.5, p); mirror((s) => { k.box(0.38, 0.03, 4.5, p, s * 0.95, 0.96, 0); stow(k, p, s, 0.96, 0.96, -0.7); cross(k, s, 1.0, 1.18, 0.3, 0.26); });
  k.loft(rect(0.98, 1.15, -1.35), 0.98, rect(0.92, 1.02, -1.3), 1.36, p).side([[-1.3, 1.0], [-1.3, 1.3], [-2.2, 1.12], [-2.3, 0.9]], 1.5, p).box(0.5, 0.12, 0.05, IRON, -0.35, 1.24, 1.1).box(0.24, 0.1, 0.05, IRON, 0.4, 1.24, 1.1);
  k.loft(oct(0.82, 0.8, -0.75, 0.6), 1.36, oct(0.66, 0.62, -0.62, 0.6), 1.76, p, 0.08, 0.05).cyl('y', 0.28, 0.2, p, 0.08, 1.84, -0.2).cyl('y', 0.24, 0.04, STEEL, 0.08, 1.95, -0.2).box(0.74, 0.3, 0.2, p, 0.06, 1.56, 0.78);
  gun(k, p, -0.12, 1.57, 0.85, 1.05, 0.03); mg(k, 0.32, 1.57, 0.85, 0.35); lamp(k, p, 0.72, 1.06, 1.75); return lamp(k, p, -0.72, 1.06, 1.75).cyl('x', 0.1, 0.9, IRON, 0, 0.95, -2.42, { seg: 12 });
}
/** Panzer 38(t), Czech-built: 4.61 m long, 2.14 m wide, 2.25 m high, four big wheels, riveted plates, 3.7 cm gun. */
function pz38(p) {
  const k = gear(new Kit(p), p, { x: 0.92, w: 0.29, wheels: [-1.35, -0.45, 0.45, 1.35], r: 0.385, drive: [2.0, 0.7, 0.29], idler: [-2.0, 0.62, 0.26], ret: [0.4, 1.1], ry: 0.93, links: 88 });
  k.side([[2.2, 0.55], [2.22, 0.95], [1.4, 1.06], [-2.0, 1.06], [-2.2, 0.6], [1.9, 0.4]], 1.5, p); mirror((s) => { k.box(0.36, 0.03, 4.3, p, s * 0.92, 1.03, -0.05); stow(k, p, s, 0.94, 1.03, -0.7); cross(k, s, 0.9, 1.28, 0.1, 0.26); });
  k.box(1.76, 0.46, 2.1, p, 0, 1.28, 0.1).side([[-0.9, 1.05], [-0.95, 1.42], [-2.0, 1.25], [-2.1, 1.0]], 1.45, p).box(0.4, 0.14, 0.05, IRON, 0.42, 1.36, 1.17).cyl('z', 0.13, 0.1, p, -0.4, 1.3, 1.18); mg(k, -0.4, 1.3, 1.2);
  for (let i = 0; i < 9; i++) for (const y of [1.12, 1.46]) k.cyl('z', 0.016, 0.02, STEEL, -0.8 + i * 0.2, y, 1.16, { seg: 5 });
  k.loft(ring(0.72, 0.74, 0.8), 1.5, ring(0.66, 0.66, 0.74), 1.95, p, 0, 0.1).cyl('y', 0.27, 0.28, p, -0.28, 2.06, -0.1).cyl('y', 0.24, 0.03, STEEL, -0.28, 2.21, -0.1).box(0.8, 0.34, 0.14, p, 0, 1.74, 0.82); gun(k, p, 0.02, 1.75, 0.85, 1.5, 0.042); mg(k, -0.32, 1.75, 0.85, 0.35); return lamp(k, p, 0.7, 1.12, 1.9);
}
/** Panther: hull 6.87 m, 3.27 m wide, 2.99 m high, overlapping wheels, well-sloped plates, long 7.5 cm gun. */
function panther(p) {
  const k = gear(new Kit(p), p, { x: 1.31, w: 0.62, wheels: [-2.35, -1.8, -1.25, -0.7, -0.15, 0.4, 0.95, 1.5], r: 0.41, drive: [2.62, 0.86, 0.35], idler: [-2.95, 0.72, 0.3], links: 86, kind: 'overlap', th: 0.06 });
  k.side([[3.15, 0.95], [2.55, 0.5], [-2.75, 0.5], [-3.3, 1.1], [2.95, 1.1]], 1.95, p).side([[3.42, 1.0], [1.85, 1.87], [-3.05, 1.87], [-3.4, 1.1], [-3.1, 1.02]], 1.92, p);
  k.loft([[-1.63, 3.0], [1.63, 3.0], [1.63, -3.3], [-1.63, -3.3]], 1.12, [[-1.16, 1.86], [1.16, 1.86], [1.16, -3.02], [-1.16, -3.02]], 1.87, p);
  mirror((s) => { k.box(0.03, 0.42, 5.2, p, s * 1.65, 0.98, -0.2).box(0.66, 0.03, 0.55, p, s * 1.31, 1.16, 3.1, 0.18); for (const z of [-1.95, -1.3]) k.box(0.9, 0.02, 0.45, IRON, 0, 1.885, z); cross(k, s, 1.42, 1.5, -1.5, 0.3, 0.56); k.cyl('y', 0.09, 0.95, IRON, s * 0.28, 1.5, -3.42, { seg: 12 }).box(0.42, 0.5, 0.36, p, s * 0.95, 1.45, -3.42).cyl('z', 0.03, 2.6, STEEL, s * 1.45, 1.42, 0.4, { seg: 6 }); hatch(k, p, s * 0.55, 1.88, 1.35, 0.24); });
  k.cyl('z', 0.14, 0.2, p, 0.6, 1.5, 2.42, { pitch: -0.2 }); mg(k, 0.6, 1.52, 2.45); lamp(k, p, -0.95, 1.65, 2.5);
  k.loft([[-0.78, 1.3], [0.78, 1.3], [1.12, 0.1], [0.98, -1.2], [-0.98, -1.2], [-1.12, 0.1]], 1.87, [[-0.56, 1.2], [0.56, 1.2], [0.8, 0.05], [0.7, -1.02], [-0.7, -1.02], [-0.8, 0.05]], 2.62, p, 0, 0.15).cyl('x', 0.33, 1.5, p, 0, 2.23, 1.42, { seg: 24 }).cyl('y', 0.36, 0.28, p, -0.32, 2.74, -0.4).cyl('y', 0.29, 0.04, STEEL, -0.32, 2.9, -0.4);
  mirror((s) => cross(k, s, 1.0, 2.25, -0.3, 0.26, 0.42)); return gun(k.cyl('z', 0.13, 0.4, p, 0, 2.25, 1.85), p, 0, 2.25, 1.7, 3.55, 0.075, 0.34);
}
/** Tiger I: hull 6.32 m, 3.56 m wide, 3.0 m high, overlapping wheels, upright plates, 8.8 cm gun. */
function tiger(p) {
  const k = gear(new Kit(p), p, { x: 1.4, w: 0.68, wheels: [-2.05, -1.53, -1.01, -0.49, 0.03, 0.55, 1.07, 1.59], r: 0.39, drive: [2.55, 0.78, 0.38], idler: [-2.68, 0.66, 0.31], links: 82, kind: 'overlap', th: 0.06 });
  k.side([[2.95, 0.72], [2.98, 1.02], [2.2, 1.2], [-2.95, 1.2], [-2.75, 0.5], [2.45, 0.5]], 1.95, p).box(3.1, 0.62, 4.9, p, 0, 1.45, -0.42).side([[2.05, 1.12], [2.1, 1.74], [-2.8, 1.74], [-2.95, 1.12]], 3.05, p);
  mirror((s) => { k.box(0.72, 0.03, 0.7, p, s * 1.42, 1.18, 2.55, 0.22).box(0.03, 0.2, 4.6, p, s * 1.73, 1.1, -0.35); cross(k, s, 1.54, 1.45, -0.1, 0.36); k.cyl('y', 0.12, 0.75, IRON, s * 0.45, 1.5, -3.02, { seg: 14 }).box(0.5, 0.55, 0.3, p, s * 1.1, 1.45, -3.0).cyl('z', 0.03, 3.4, STEEL, s * 1.35, 1.78, 0.1, { seg: 6 }); hatch(k, p, s * 0.95, 1.75, 1.55, 0.25); });
  k.box(0.6, 0.18, 0.06, p, -0.7, 1.5, 2.14).box(0.4, 0.05, 0.03, IRON, -0.7, 1.5, 2.18).cyl('z', 0.15, 0.12, p, 0.75, 1.48, 2.14); mg(k, 0.75, 1.48, 2.18); lamp(k, p, 0, 1.82, 1.95);
  k.loft([[-0.85, 0.95], [0.85, 0.95], [1.02, 0.3], [0.98, -0.5], [0.6, -1.05], [-0.6, -1.05], [-0.98, -0.5], [-1.02, 0.3]], 1.75, [[-0.85, 0.92], [0.85, 0.92], [1.0, 0.3], [0.96, -0.5], [0.58, -1.02], [-0.58, -1.02], [-0.96, -0.5], [-1.0, 0.3]], 2.55, p, 0, 0.1).box(1.9, 0.68, 0.24, p, 0, 2.15, 1.14).box(1.3, 0.42, 0.45, p, 0, 2.15, -1.25).cyl('y', 0.38, 0.3, p, -0.42, 2.68, -0.3).cyl('y', 0.3, 0.04, STEEL, -0.42, 2.85, -0.3); hatch(k, p, 0.45, 2.56, 0.1);
  for (let i = 0; i < 3; i++) mirror((s) => k.box(0.05, 0.26, 0.3, TRACK, s * 1.05, 2.15, -0.25 + i * 0.33)); return gun(k.cyl('z', 0.16, 0.5, p, 0, 2.17, 1.45), p, 0, 2.17, 1.5, 3.75, 0.095, 0.42);
}
/** FCM 36, French infantry tank: 4.46 m long, 2.14 m wide, 2.20 m high, welded sloping plates, short 37 mm gun. */
function fcm36(p) {
  const k = gear(new Kit(p), p, { x: 0.88, w: 0.33, wheels: [-1.45, -1.05, -0.65, -0.25, 0.15, 0.55, 0.95, 1.35], r: 0.17, drive: [-1.95, 0.55, 0.3], idler: [1.95, 0.6, 0.27], ret: [-1.0, 0, 1.0], ry: 0.88, links: 100 });
  k.side([[2.1, 0.62], [2.1, 0.9], [1.0, 1.48], [-0.9, 1.45], [-2.1, 1.1], [-2.2, 0.6], [1.8, 0.4]], 1.35, p).loft(rect(1.02, 1.55, -1.7), 0.95, rect(0.72, 1.0, -1.0), 1.46, p); mirror((s) => k.loft([[s * 1.07, 1.75], [s * 1.02, 1.75], [s * 1.02, -1.75], [s * 1.07, -1.75]], 0.5, [[s * 1.07, 1.45], [s * 0.98, 1.45], [s * 0.98, -1.55], [s * 1.07, -1.55]], 0.95, p));
  k.box(0.5, 0.3, 0.12, p, 0, 1.36, 1.15, -0.5).box(0.3, 0.04, 0.03, IRON, 0, 1.42, 1.23); k.loft(oct(0.62, 0.66, -0.72, 0.5), 1.46, oct(0.36, 0.34, -0.42, 0.5), 2.08, p, 0, 0.05).loft(oct(0.24, 0.2, -0.24, 0.5), 2.08, oct(0.18, 0.14, -0.18, 0.5), 2.24, p, 0, 0);
  mirror((s) => k.cyl('x', 0.14, 0.01, C('#a8322c'), s * 0.56, 1.72, -0.15).cyl('x', 0.095, 0.02, C('#dcd9cd'), s * 0.56, 1.72, -0.15).cyl('x', 0.05, 0.03, C('#2f4c86'), s * 0.56, 1.72, -0.15)); k.box(0.42, 0.26, 0.2, p, 0, 1.72, 0.58); return mg(gun(k, p, -0.06, 1.72, 0.65, 0.62, 0.045), 0.14, 1.72, 0.65, 0.3);
}
/** British cruisers on Christie running gear. a13: Cruiser Mk IV, 6.02 m, four wheels; else the Crusader, 5.97 m, five. */
function cruiser(p, a13) {
  const W = a13 ? [-1.75, -0.6, 0.5, 1.6] : [-1.95, -1.1, -0.2, 0.7, 1.65], r = 0.4, k = gear(new Kit(p), p, { x: 1.1, w: 0.28, wheels: W, r, drive: [-2.6, 0.66, 0.3], idler: [2.45, 0.68, 0.27], links: 104, kind: 'christie' }), t = a13 ? 1.42 : 1.32;
  k.side([[2.95, 0.72], [2.55, 0.98], [1.5, 1.05], [1.4, t], [-1.0, t], [-2.75, 1.2], [-2.95, 0.85], [-2.5, 0.42], [2.3, 0.4]], 1.8, p); mirror((s) => { k.box(0.42, 0.03, 5.7, p, s * 1.12, 1.03, -0.05).box(0.42, 0.03, 0.45, p, s * 1.12, 0.96, 2.95, 0.35); stow(k, p, s, 1.14, 1.03, -0.5); if (!a13) k.box(0.02, 0.24, 5.2, p, s * 1.32, 0.94, -0.1); k.cyl('z', 0.09, 0.8, IRON, s * 0.7, 1.3, -2.4, { seg: 10 }); });
  k.box(0.7, 0.32, 0.5, p, a13 ? 0 : 0.35, t - 0.02, 1.35).box(0.4, 0.05, 0.03, IRON, a13 ? 0 : 0.35, t + 0.04, 1.61); if (!a13) { k.cyl('y', 0.34, 0.34, p, -0.5, 1.28, 1.45); mg(k, -0.5, 1.33, 1.78, 0.3); } lamp(k, p, -0.8, 1.1, 2.3); lamp(k, p, 0.8, 1.1, 2.3);
  // Turret: hexagonal and undercut, plates leaning out and then in.
  const lo = [[-0.55, 0.95], [0.55, 0.95], [0.72, 0.1], [0.5, -0.85], [-0.5, -0.85], [-0.72, 0.1]], mid = [[-0.7, 1.05], [0.7, 1.05], [1.05, 0.05], [0.72, -1.2], [-0.72, -1.2], [-1.05, 0.05]], hi = [[-0.5, 0.8], [0.5, 0.8], [0.72, 0], [0.5, -0.92], [-0.5, -0.92], [-0.72, 0]];
  k.loft(lo, t, mid, t + 0.36, p, 0, 0.1).loft(mid, t + 0.36, hi, t + 0.8, p, 0, 0.1).box(0.62, 0.42, 0.22, p, 0, t + 0.38, 1.12); hatch(k, p, -0.1, t + 0.81, -0.25, 0.32); if (!a13) mirror((s) => flash(k, s, 0.99, t + 0.37, -0.06)); return mg(gun(k, p, 0, t + 0.38, 1.2, a13 ? 1.55 : 1.85, 0.045), 0.2, t + 0.38, 1.2, 0.3);
}
/** Vickers Light Tank Mk VIB: 3.96 m long, 2.08 m wide, 2.26 m high, two bogies a side, two machine-guns. */
function light6(p) {
  const k = gear(new Kit(p), p, { x: 0.86, w: 0.24, wheels: [-1.15, -0.5, 0.3, 0.95], r: 0.29, drive: [1.6, 0.68, 0.25], idler: [-1.55, 0.5, 0.24], ret: [0.2], ry: 0.92, links: 92, kind: 'bogie' });
  k.side([[1.85, 0.6], [1.75, 0.85], [0.95, 1.05], [0.7, 1.45], [-0.9, 1.45], [-1.85, 1.1], [-1.9, 0.55], [1.5, 0.4]], 1.42, p); mirror((s) => k.box(0.32, 0.03, 3.6, p, s * 0.87, 0.98, 0).box(0.26, 0.24, 0.9, p, s * 0.86, 1.12, -0.7)); k.box(0.42, 0.3, 0.4, p, -0.3, 1.2, 0.95).box(0.26, 0.04, 0.03, IRON, -0.3, 1.26, 1.16);
  k.loft(oct(0.62, 0.62, -0.75, 0.55), 1.45, oct(0.5, 0.5, -0.62, 0.55), 1.92, p, 0.1, -0.1).cyl('y', 0.25, 0.26, p, 0.25, 2.04, -0.35).cyl('y', 0.22, 0.03, STEEL, 0.25, 2.18, -0.35).box(0.42, 0.26, 0.16, p, 0.1, 1.7, 0.52); return lamp(mg(mg(k, 0.0, 1.71, 0.55, 0.65), 0.2, 1.71, 0.55, 0.4), p, 0.6, 1.0, 1.65);
}
/** M3 Grant: 5.64 m long, 2.72 m wide, about 3 m high; 75 mm gun in the right side of the hull, 37 mm turret on top. */
function grant(p) {
  const k = gear(new Kit(p), p, { x: 1.09, w: 0.41, wheels: [-1.65, -1.2, -0.25, 0.2, 1.15, 1.6], r: 0.255, drive: [2.4, 0.78, 0.3], idler: [-2.4, 0.58, 0.27], ret: [-1.4, 0, 1.4], ry: 0.95, links: 79, kind: 'bogie' });
  k.box(1.7, 0.6, 4.8, p, 0, 0.8, 0).side([[2.55, 0.95], [2.5, 1.12], [1.55, 1.28], [1.2, 1.95], [-1.1, 1.95], [-2.6, 1.6], [-2.75, 1.05]], 2.55, p).cyl('x', 0.36, 1.7, p, 0, 0.88, 2.28);
  k.cyl('y', 0.5, 0.95, p, -0.82, 1.5, 1.28, { seg: 22 }).box(0.55, 0.42, 0.3, p, -0.82, 1.5, 1.72); gun(k, p, -0.82, 1.5, 1.8, 1.55, 0.07); mirror((s) => { flash(k, s, 1.3, 1.5, -0.9); lamp(k, p, s * 1.0, 1.22, 2.35); k.box(0.45, 0.2, 0.7, p, s * 0.8, 1.86, -1.75); });
  for (let i = 0; i < 12; i++) mirror((s) => k.cyl('x', 0.018, 0.02, STEEL, s * 1.29, 1.86, -1.0 + i * 0.18, { seg: 5 }));
  k.loft(ring(0.78, 0.8, 0.95), 1.95, ring(0.68, 0.66, 0.86), 2.52, p, 0.28, -0.2).cyl('y', 0.32, 0.3, p, 0.45, 2.62, -0.5).cyl('y', 0.27, 0.04, STEEL, 0.45, 2.79, -0.5).box(0.5, 0.34, 0.2, p, 0.28, 2.24, 0.55); return mg(gun(k, p, 0.28, 2.25, 0.6, 1.35, 0.04), 0.48, 2.25, 0.6, 0.3);
}
/** Fiat-Ansaldo M13/40: 4.92 m long, 2.28 m wide, 2.37 m high, small paired wheels, riveted, 47 mm gun. */
function m13(p) {
  const k = gear(new Kit(p), p, { x: 0.96, w: 0.27, wheels: [-1.7, -1.3, -0.75, -0.35, 0.35, 0.75, 1.3, 1.7], r: 0.19, drive: [2.1, 0.68, 0.3], idler: [-2.12, 0.58, 0.28], ret: [-1.0, 0, 1.0], ry: 0.87, links: 88, kind: 'bogie' });
  k.side([[2.35, 0.55], [2.38, 0.85], [1.6, 1.06], [-2.1, 1.06], [-2.35, 0.8], [-2.1, 0.42], [2.0, 0.4]], 1.55, p).side([[1.25, 1.0], [1.12, 1.62], [-0.85, 1.62], [-2.15, 1.38], [-2.3, 1.0]], 1.78, p); mirror((s) => { k.box(0.36, 0.03, 4.6, p, s * 0.96, 1.02, 0).cyl('z', 0.08, 0.9, IRON, s * 0.98, 1.2, -1.6, { seg: 10 }); lamp(k, p, s * 0.75, 1.15, 1.75); for (let i = 0; i < 8; i++) k.cyl('x', 0.018, 0.02, STEEL, s * 0.9, 1.52, -0.75 + i * 0.23, { seg: 5 }); });
  k.cyl('z', 0.2, 0.14, p, 0.4, 1.34, 1.24); mg(k, 0.33, 1.34, 1.28); mg(k, 0.46, 1.34, 1.28); k.box(0.42, 0.14, 0.05, IRON, -0.4, 1.4, 1.22);
  k.loft([[-0.5, 0.72], [0.5, 0.72], [0.74, 0], [0.55, -0.78], [-0.55, -0.78], [-0.74, 0]], 1.62, [[-0.42, 0.6], [0.42, 0.6], [0.62, 0], [0.46, -0.66], [-0.46, -0.66], [-0.62, 0]], 2.16, p, 0, 0.12).box(0.56, 0.36, 0.2, p, 0, 1.9, 0.82); hatch(k, p, 0.05, 2.17, -0.1, 0.3); return mg(gun(k, p, 0, 1.9, 0.88, 1.25, 0.045), 0.2, 1.9, 0.88, 0.3);
}
/** CV.35 (L3) tankette: 3.17 m long, 1.40 m wide, 1.30 m high, twin 8 mm machine-guns, no turret. */
function l3(p) {
  const k = gear(new Kit(p), p, { x: 0.58, w: 0.2, wheels: [-0.95, -0.65, -0.35, -0.05, 0.25, 0.55], r: 0.13, drive: [1.35, 0.5, 0.22], idler: [-1.3, 0.38, 0.19], links: 84, kind: 'bogie', th: 0.04 });
  k.side([[1.45, 0.35], [1.42, 0.55], [0.85, 0.72], [-1.45, 0.72], [-1.55, 0.35]], 0.92, p).side([[0.72, 0.66], [0.55, 1.2], [-0.55, 1.22], [-0.75, 0.9], [-1.4, 0.8], [-1.45, 0.66]], 1.18, p); mirror((s) => k.box(0.24, 0.02, 2.7, p, s * 0.59, 0.68, 0).cyl('z', 0.06, 0.7, IRON, s * 0.5, 0.8, -1.0, { seg: 8 }).box(0.34, 0.03, 0.42, p, s * 0.28, 1.23, -0.1));
  k.box(0.42, 0.26, 0.14, p, 0.28, 0.98, 0.68).box(0.3, 0.05, 0.05, IRON, -0.28, 1.04, 0.62); return lamp(mg(mg(k, 0.22, 0.98, 0.72, 0.5), 0.34, 0.98, 0.72, 0.5), p, -0.42, 0.78, 1.0);
}
/** T-26 (1933): 4.62 m long, 2.44 m wide, 2.24 m high, eight small wheels, round turret with a 45 mm gun. */
function t26(p) {
  const k = gear(new Kit(p), p, { x: 1.05, w: 0.27, wheels: [-1.55, -1.15, -0.7, -0.3, 0.3, 0.7, 1.15, 1.55], r: 0.15, drive: [2.0, 0.6, 0.28], idler: [-2.02, 0.5, 0.26], ret: [-1.2, -0.4, 0.4, 1.2], ry: 0.86, links: 104, kind: 'bogie' });
  k.side([[2.2, 0.5], [2.15, 0.82], [1.35, 0.98], [1.1, 1.38], [-0.7, 1.38], [-0.8, 1.2], [-2.05, 1.12], [-2.25, 0.55]], 1.5, p).box(1.95, 0.42, 1.5, p, 0, 1.18, 0.1); mirror((s) => { k.box(0.38, 0.03, 4.2, p, s * 1.05, 0.97, 0); stow(k, p, s, 1.06, 0.97, -0.5); }); k.box(0.5, 0.34, 0.06, p, 0.35, 1.2, 1.24, -0.5).box(0.26, 0.04, 0.03, IRON, 0.35, 1.26, 1.28).cyl('x', 0.1, 0.8, IRON, 0, 1.2, -2.1, { seg: 12 });
  k.cyl('y', 0.68, 0.58, p, 0.2, 1.67, 0.1, { seg: 26 }).box(0.9, 0.46, 0.5, p, 0.2, 1.72, -0.68).cyl('y', 0.64, 0.04, p, 0.2, 1.97, 0.1, { seg: 26 }).box(0.64, 0.34, 0.2, p, 0.2, 1.7, 0.76); mirror((s) => k.box(0.42, 0.04, 0.5, p, 0.2 + s * 0.26, 2.0, 0.0)); return mg(gun(k, p, 0.2, 1.72, 0.8, 1.5, 0.045), 0.38, 1.72, 0.8, 0.3);
}
/** IS-2: hull 6.77 m, 3.09 m wide, 2.73 m high, six small wheels, rounded turret with a 122 mm gun. */
function is2(p) {
  const k = gear(new Kit(p), p, { x: 1.22, w: 0.6, wheels: [-2.2, -1.4, -0.6, 0.2, 1.0, 1.75], r: 0.27, drive: [-2.95, 0.72, 0.33], idler: [2.65, 0.74, 0.29], ret: [-1.6, 0, 1.5], ry: 0.98, links: 86, th: 0.06, rr: 0.14 });
  k.side([[3.2, 0.85], [3.05, 1.15], [2.25, 1.28], [1.55, 1.62], [-2.55, 1.62], [-3.3, 1.2], [-3.1, 0.6], [2.7, 0.5]], 1.75, p).loft(rect(1.5, 1.7, -2.9), 1.08, rect(1.1, 1.35, -2.4), 1.62, p); mirror((s) => { k.box(0.64, 0.03, 6.0, p, s * 1.24, 1.07, -0.1).box(0.6, 0.03, 0.5, p, s * 1.24, 0.98, 3.1, 0.35).cyl('z', 0.19, 1.0, p, s * 1.28, 1.3, -1.9, { seg: 14 }).cyl('z', 0.19, 0.9, p, s * 1.28, 1.3, -0.7, { seg: 14 }).cyl('z', 0.02, 1.0, STEEL, s * 1.05, 2.1, -0.4, { seg: 6 }); });
  k.box(0.4, 0.08, 0.05, IRON, 0, 1.46, 1.94, -0.45); k.loft(ring(1.05, 1.15, 1.4), 1.62, ring(1.0, 1.0, 1.4), 2.0, p, 0, 0.35).loft(ring(1.0, 1.0, 1.4), 2.0, ring(0.66, 0.6, 1.05), 2.42, p, 0, 0.35).cyl('y', 0.33, 0.28, p, -0.42, 2.52, -0.15).cyl('y', 0.28, 0.04, STEEL, -0.42, 2.68, -0.15).box(0.95, 0.55, 0.5, p, 0.05, 2.0, 1.45); return gun(k.cyl('z', 0.15, 0.6, p, 0.05, 2.02, 1.9), p, 0.05, 2.02, 2.0, 3.9, 0.095, 0.5);
}

const BUILD = {
  mark1: (p) => markI(p), mark4: (p) => markIV(p), pz2, pz38, pz3: (p, y) => panzer(p, y, 3), pz4: (p, y) => panzer(p, y, 4), panther, tiger, fcm36, a13: (p) => cruiser(p, true), crusader: (p) => cruiser(p, false), light6, grant, sherman, m13, l3, t26, t34: (p) => t34(p, false), t3485: (p) => t34(p, true), is2,
};

/**
 * Who had what. battle id → side → unit id ('*' for the rest) → the six machines that stand for it.
 * Mixes are typical of the formation's equipment at the date, not a count.
 */
const mix = (...a) => a;
const OB = {
  'somme-1916': { A: { '*': mix('mark1') } },
  'amiens-1918': { A: { '*': mix('mark4') } },
  'guadalajara-1937': { B: { '*': mix('l3') } },
  'bzura-1939': { B: { '*': mix('pz2', 'pz2', 'pz3', 'pz2', 'pz2', 'pz4') } },
  'suomussalmi-1939': { B: { '*': mix('t26') } },
  'sedan-1940': { A: { '*': mix('pz3', 'pz2', 'pz4', 'pz2', 'pz3', 'pz2') }, B: { '*': mix('fcm36') } },
  'dunkirk-1940': { B: { '*': mix('pz38', 'pz2', 'pz3', 'pz38', 'pz4', 'pz2') } },
  'compass-1940': { A: { '*': mix('a13', 'light6', 'a13', 'light6', 'a13', 'light6') } },
  'tobruk-1941': { B: { '*': mix('pz3', 'pz2', 'pz3', 'pz4', 'pz3', 'pz2') } },
  'moscow-1941': { B: { '*': mix('pz3', 'pz4', 'pz3', 'pz2', 'pz3', 'pz3') } },
  'gazala-1942': { A: { '*': mix('pz3', 'pz3', 'pz4', 'pz3', 'pz3', 'pz2'), ari: mix('m13') }, B: { '*': mix('grant', 'crusader', 'grant', 'crusader', 'grant', 'crusader') } },
  'el-alamein-1942': { A: { '*': mix('sherman', 'crusader', 'grant', 'sherman', 'crusader', 'grant') }, B: { '*': mix('pz3', 'pz4', 'pz3', 'pz3', 'pz4', 'm13') } },
  'stalingrad-1942': { B: { '*': mix('pz3', 'pz4', 'pz3', 'pz3', 'pz4', 'pz3') } },
  'tunis-1943': { A: { '*': mix('sherman', 'sherman', 'crusader', 'sherman', 'sherman', 'crusader') }, B: { '*': mix('pz4', 'pz3', 'tiger', 'pz4', 'pz3', 'pz4') } },
  'kursk-1943': { B: { '*': mix('pz4', 'pz3', 'pz4', 'tiger', 'pz4', 'pz3'), hoth: mix('panther', 'pz4', 'panther', 'pz4', 'pz3', 'pz4') } },
  'sicily-1943': { B: { hg: mix('pz4', 'pz3', 'tiger', 'pz4', 'pz3', 'pz4'), '*': mix('pz4', 'pz3', 'pz4') } },
  'anzio-1944': { B: { '*': mix('pz4', 'panther', 'tiger', 'pz4', 'panther', 'pz4') } },
  'normandy-1944': { B: { pz21: mix('pz4'), '*': mix('panther', 'pz4', 'panther', 'pz4', 'pz4', 'panther') } },
  'bagration-1944': { A: { '*': mix('t3485', 't34', 't3485', 't34', 't3485', 't34') } },
  'berlin-1945': { A: { '*': mix('t3485', 't3485', 'is2', 't3485', 't3485', 'is2') } },
};
/** The tanks of a unit, in the order its machines stand. */
export function tanksOf(battle, side, unitId, nation) {
  const t = OB[battle.id]?.[side], y = battle.year;
  if (t) return t[unitId] || t['*'];
  if (y < 1920) return ['mark4'];
  if (nation === 'germany') return y >= 1944 ? ['panther', 'pz4', 'pz4', 'panther', 'pz4', 'pz4'] : y >= 1942 ? ['pz4', 'pz3'] : ['pz3', 'pz2'];
  if (nation === 'italy') return ['m13'];
  if (nation === 'ussr' || nation === 'russia' || nation === 'soviet') return y < 1941 ? ['t26'] : y >= 1944 ? ['t3485'] : ['t34'];
  return y >= 1942 ? ['sherman'] : ['a13'];
}

/** Paint of the army, theatre and year. */
function paint(model, year, nation, sand) {
  if (/^mark/.test(model)) return '#6a5f3f';
  if (/^(pz|panther|tiger)/.test(model)) return sand && year < 1943 ? '#a68f60' : year >= 1943 ? '#9a8653' : '#474c50';
  if (model === 'm13') return '#a3905f'; if (model === 'l3') return '#5a5b3c'; if (model === 'fcm36') return '#6d6a42';
  if (/^(t|is)/.test(model) && model !== 'tiger') return '#434f2e';
  return sand ? '#ab9568' : model === 'sherman' ? '#4b4c30' : '#5b6144';
}
export function tankModel(model, year, nation, sand) {
  const camo = (year >= 1943 && /^(pz|panther|tiger)/.test(model)) ? 1 : model === 'fcm36' ? 2 : 0;
  return BUILD[model](C(paint(model, year, nation, sand)), year).done(0.0116, { mud: year < 1920 ? 0.75 : sand ? 0.3 : 0.5, dust: sand, camo });
}
