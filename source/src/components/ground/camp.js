// A camp in the ground view: tents of every rank with their doors on the lanes, cloth enclosures, fires, stores,
// standards and engines. Each is seated on the slope it stands on, is solid to whoever walks there, and is drawn
// only where the eye looks (view.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TENTS, tentGeometry, tentMaterial, tentSolid } from './tents.js';
import * as Gear from './campGear.js';
import { ViewSet } from './view.js';
import { gunModel, detachment, GUN_S } from '../diorama/guns.js';
import { machineMaterialParams } from '../diorama/machines.js';

const GEAR = {
  fire: { geo: Gear.fireGeometry, d: [16, 70], max: 500 }, stores: { geo: Gear.storesGeometry, d: [16, 70], max: 500 }, banner: { geo: Gear.bannerGeometry, d: [30, 140], orn: true },
  tug: { geo: Gear.tugGeometry, d: [26, 110], orn: true }, screen: { geo: Gear.screenGeometry, d: [30, 140], orn: true }, gate: { geo: Gear.gateGeometry, d: [40, 160], orn: true },
  great: { geo: (l) => Gear.gunGeometry(l, true), d: [40, 160] }, gun: { geo: (l) => Gear.gunGeometry(l, false), d: [25, 110] }, mantlet: { geo: Gear.mantletGeometry, d: [40, 160] }, tower: { geo: Gear.siegeTowerGeometry, d: [60, 240] },
};
const LODS = { bell: [24, 95], oval: [24, 95], pavilion: [36, 140], great: [48, 190], otag: [70, 260] };

export class Camp {
  /** ctx: { H, lim, solids, keep, rand, ottoman, weather, time, sun, sunI, open(x, z): ground a camp may use }. */
  constructor(ctx) { this.c = ctx; this.tents = []; this.gear = new Map(); this.hearths = []; this.lanes = []; this.machines = new Map(); }

  /** The plane that best fits the ground within r of (x, z): { y, gx, gz, lift }. */
  seat(x, z, r) {
    const { H } = this.c, P = [[0, 0, H(x, z)]]; for (const k of [0.5, 1]) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, dx = Math.cos(a) * r * k, dz = Math.sin(a) * r * k; P.push([dx, dz, H(x + dx, z + dz)]); }
    let y = 0, a = 0, b = 0, q = 0; for (const [dx, dz, h] of P) { y += h; a += dx * h; b += dz * h; q += dx * dx; } y /= P.length; const gx = a / q, gz = b / q; let lift = 0; for (const [dx, dz, h] of P) lift = Math.max(lift, h - y - gx * dx - gz * dz); return { y, gx, gz, lift };
  }
  /** Pitches a tent, door towards yaw. Returns the item, or null where the ground is too steep, taken or out of bounds. */
  tent(kind, x, z, yaw, c, s = 1, force = false) {
    const T = TENTS[kind], R = (T.R + T.L) * s, { solids, open } = this.c;
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; if (!open(x + Math.cos(a) * (R + 1), z + Math.sin(a) * (R + 1))) return null; }
    if (!force) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; if (solids.taken(x + Math.cos(a) * (T.L * s * Math.abs(Math.cos(a + yaw)) + T.R * s + 0.7), z + Math.sin(a) * (T.L * s * Math.abs(Math.cos(a + yaw)) + T.R * s + 0.7), 0.3)) return null; }
    const g = this.seat(x, z, R); if (Math.hypot(g.gx, g.gz) > 0.32) return null;
    const y = g.y + Math.min(0.35, g.lift * 0.75), it = { kind, p: [x, y, z], s: [s, s, s], r: yaw, gx: g.gx, gz: g.gz, c, R }; this.tents.push(it); tentSolid(solids, kind, x, y, z, yaw, s, g.gx, g.gz); return it;
  }
  put(kind, x, z, yaw = 0, { c = '#ffffff', s = 1, r = 1.5, dy = 0 } = {}) { const g = this.seat(x, z, r), it = { p: [x, g.y + dy, z], s: Array.isArray(s) ? s : [s, s, s], r: yaw, gx: g.gx, gz: g.gz, c }; if (!this.gear.has(kind)) this.gear.set(kind, []); this.gear.get(kind).push(it); return it; }
  fire(x, z) { const { solids, open } = this.c; if (!open(x, z) || solids.taken(x, z, 1.4)) return false; const it = this.put('fire', x, z, this.c.rand() * 6.28), y = it.p[1]; solids.post(x, z, 0.62, y - 1, y + 1.2); this.hearths.push([x, y, z]); return true; }
  stores(x, z, yaw) { const { solids, open } = this.c; if (!open(x, z) || solids.taken(x, z, 1.5)) return false; const it = this.put('stores', x, z, yaw), y = it.p[1], c = Math.cos(yaw), q = Math.sin(yaw); for (const [a, b, r] of [[0.3, 0.2, 0.62], [-0.85, 0.4, 0.62], [1.35, 0.3, 0.5]]) solids.post(x + a * c + b * q, z - a * q + b * c, r, y - 1, y + 0.8); return true; }
  banner(x, z, c, yaw = 0) { const it = this.put('banner', x, z, yaw, { c }); this.c.solids.post(x, z, 0.05, it.p[1] - 1, it.p[1] + 6); }

  /**
   * Rows of tents on either side of lanes: rows 0 and 1 face each other over the first lane, 1 and 2 stand back to back.
   * (tx, tz): along the rows, (nx, nz): across them. The unit's officer has the pavilion at the head of the first lane.
   */
  rows(cx, cz, [tx, tz], [nx, nz], rows, cols, { kind = 'bell', hue, chief, chiefHue }) {
    const { rand } = this.c, T = TENTS[kind], w = 2 * (T.R + T.L) + 2.7, lane = 2 * T.R + 6.4, back = 2 * T.R + 2.9, at = (a, b) => [cx + tx * a + nx * b, cz + tz * a + nz * b]; let n = 0;
    const depth = (r) => Math.floor(r / 2) * (lane + back) + (r % 2) * lane - ((rows - 1) * (lane + back)) / 4;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const s = r % 2 ? -1 : 1, [x, z] = at((c - (cols - 1) / 2) * w + (rand() - 0.5) * 0.7, depth(r) + (rand() - 0.5) * 0.5); if (this.tent(kind, x, z, Math.atan2(nx * s, nz * s) + (rand() - 0.5) * 0.12, rand() < 0.86 ? hue : '#d9cfb8', 0.95 + rand() * 0.1)) n++; }
    if (!n) return 0;
    for (let r = 0; r + 1 < rows; r += 2) { const m = depth(r) + lane / 2; for (let c = 1; c < cols; c += 3) { const [x, z] = at((c - (cols - 1) / 2) * w + (rand() - 0.5) * 1.5, m); this.fire(x, z); } const e = at((cols / 2) * w + 0.4, m - 2.2); if (rand() < 0.7) this.stores(...e, rand() * 6.28); this.lanes.push([...at(-(cols / 2) * w, m), ...at((cols / 2) * w, m)]); }
    if (chief) { const C = TENTS[chief], [x, z] = at(-(cols / 2) * w - C.R - C.L - 3.6, depth(0) + (rows > 1 ? lane / 2 : 0)); if (this.tent(chief, x, z, Math.atan2(tx, tz), chiefHue)) { const [bx, bz] = at(-(cols / 2) * w - 1.6, depth(0) + (rows > 1 ? lane / 2 : 0) + C.R * 0.9); this.banner(bx, bz, chiefHue, rand() * 0.6); } }
    return n;
  }

  /** Cloth enclosure from a to b in lengths of about 3 m, each hung between two posts standing on the ground; leaves out what lies within gap of `at`. */
  screen(a, b, c, at, gap = 0) {
    const { H, solids } = this.c, len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / 3)), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, yaw = Math.atan2(-uz, ux), pl = len / n, L = this.gear.get('screen') || []; this.gear.set('screen', L);
    for (let i = 0; i < n; i++) {
      const p = [a[0] + ux * pl * i, a[1] + uz * pl * i], q = [p[0] + ux * pl, p[1] + uz * pl], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if (at && Math.hypot(m[0] - at[0], m[1] - at[1]) < gap) continue;
      const h0 = H(...p), h1 = H(...q), al = (h1 - h0) / pl, cr = (H(m[0] - uz * 1.7, m[1] + ux * 1.7) - H(m[0] + uz * 1.7, m[1] - ux * 1.7)) / 3.4;
      L.push({ p: [m[0], (h0 + h1) / 2, m[1]], s: [pl / 3, 1, 1], r: yaw, gx: al * ux - cr * uz, gz: al * uz + cr * ux, c }); solids.sheet(...p, ...q, 0.06, [h0 - 0.5, h1 - 0.5], [h0 + 2.7, h1 + 2.7]);
    }
  }

  /** A siege engine at (x, z) facing yaw. kind: great | gun | tower, or the name of a piece in ../diorama/guns.js. Returns the crew's places [x, z, turn]. */
  engine(kind, x, z, yaw, on = null) { // on: height of the platform it stands on, if not the ground
    const { solids, H } = this.c, c = Math.cos(yaw), q = Math.sin(yaw), W = (a, b) => [x + a * c + b * q, z - a * q + b * c], y = on ?? H(x, z);
    if (kind === 'great' || kind === 'gun') { const k = kind === 'great' ? 1 : 0.46; this.put(kind, x, z, yaw, { r: 3.6 * k }); solids.block(x, z, yaw, 0.95 * k, 4.4 * k, y - 1, y + 1.4 * k + 0.2); solids.post(...W(2.4 * k + 0.75, -0.5 * k), 0.75 * k + 0.2, y - 1, y + 0.9); const m = W(0, 4.4 * k + 2.2); this.put('mantlet', ...m, yaw, { r: 1.6, s: [k > 0.9 ? 1.35 : 1, k > 0.9 ? 1.12 : 1, 1] }); const f = k > 0.9 ? 3.2 : 2.4; solids.block(...m, yaw, f, 0.2, y - 1, y + 3); return kind === 'great' ? [[-1.9, 2.8, 1.2], [-2.2, -0.6, 1.4], [1.6, -3.4, -0.9], [-1.5, -5.6, 0.2], [0.8, -5.8, -0.1], [-3.3, 1.2, 1.1], [2.1, 3.4, -1.4]].map(([a, b, r]) => [...W(a, b), yaw + r]) : [[-1.25, 1.3, 1.3], [-1.35, -0.9, 1.1], [0.95, -2.5, -0.5], [-0.7, -3.2, 0.1], [1.5, 1.6, -1.2]].map(([a, b, r]) => [...W(a, b), yaw + r]); }
    if (kind === 'tower') { this.put('tower', x, z, yaw, { r: 3 }); solids.block(x, z, yaw, 3, 3, y - 1, y + 16); return [[-3.8, -1.5, 1.2], [3.8, -1, -1.2], [-1, -4.4, 0], [1.2, -4.6, 0], [0.2, -5.4, 0], [-3.9, 1.5, 1]].map(([a, b, r]) => [...W(a, b), yaw + r]); }
    if (!this.machines.has(kind)) this.machines.set(kind, []); const g = on === null ? this.seat(x, z, 2.2) : { y: on, gx: 0, gz: 0 }; this.machines.get(kind).push({ p: [x, g.y, z], r: yaw, gx: g.gx, gz: g.gz });
    const m = gunModel(kind, null, this.c.year, 0), w = m.w || 1; solids.block(...W(0, -0.4), yaw, w * 0.85, Math.max(1.3, (m.l || 1.5) * 0.9), y - 1, y + (m.kind === 'swing' ? 6 : 1.4)); return detachment(m).map(([a, b, r]) => [...W(a, b), yaw + r]);
  }

  /** Builds the sets; each is updated every frame with the view. */
  build(group, { mobile = false } = {}) {
    const { keep, time, weather, ottoman, sun, sunI } = this.c, sets = [], M = (ornate) => { const m = keep(tentMaterial({ time, weather, ottoman, ornate, sun, sunI })); m.userData.objRange = true; return m; }, plain = M(false), orn = M(true);
    const add = (name, geo, mat, items, [d0, d1], max) => { if (!items.length) return; const lods = (mobile ? [1, 2] : [0, 1, 2]).map((l) => ({ geo: keep(geo(l)), mat, dist: l === 0 ? d0 : l === 1 ? d1 : Infinity, shadow: l < 2 })), s = keep(new ViewSet(lods, items, { name, max })); sets.push(s); group.add(s.group); };
    for (const k of Object.keys(TENTS)) add(`tent-${k}`, (l) => tentGeometry(k, l), k === 'bell' || k === 'oval' ? plain : orn, this.tents.filter((t) => t.kind === k), LODS[k]);
    for (const [k, items] of this.gear) add(k, GEAR[k].geo, GEAR[k].orn ? orn : plain, items, GEAR[k].d, GEAR[k].max);
    if (this.machines.size) {
      const mp = machineMaterialParams(), mat = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 })); Object.assign(mat, mp); mat.customProgramCacheKey = () => 'camp-machine'; mat.userData.objRange = true;
      for (const [k, items] of this.machines) { const m = gunModel(k, null, this.c.year, 0), mv = m.move; for (const q of [m.base, mv]) q.scale(1 / GUN_S, 1 / GUN_S, 1 / GUN_S); if (m.kind === 'swing') mv.applyMatrix4(new THREE.Matrix4().makeRotationX(m.rest * 0.97).setPosition(0, m.pivot[1], 0)); const g = keep(mergeGeometries([m.base, mv])); g.computeBoundingSphere(); g.computeBoundingBox(); const s = keep(new ViewSet([{ geo: g, mat, dist: Infinity }], items, { name: k, max: 1500 })); sets.push(s); group.add(s.group); }
    }
    return sets;
  }
}
