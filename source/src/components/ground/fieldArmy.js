// The armies of an open field in the ground view, at life size (the plan is made in fieldPlan.js): men hand to hand
// in the middle, lines firing by ranks, archers, squadrons riding, guns with their crews, tanks, standards, smoke.
// The men are the same as in the battle replays. Only what the eye can see is posed or drawn.
import { breathe } from '../../utils/breathe.js';
import * as THREE from 'three';
import { SoldierSet, figureLevels, figureSpec, figureTraits, skinFor, northFor, motleyFor, FIG_SCALE, STYLE } from '../diorama/soldiers.js';
import { kitFor, nationOf, contingentOf, armsOf } from '../diorama/kits.js';
import { batteryOf, gunModel, detachment, GUN_S } from '../diorama/guns.js';
import { tanksOf, tankModel } from '../diorama/tanks.js';
import { machineMaterialParams } from '../diorama/machines.js';
import { fieldOf } from '../../utils/weather.js';
import { planField, along } from './fieldPlan.js';
import { FieldSmoke, Arrows, Standards } from './fieldFx.js';
import { Solids } from './solids.js';

const SCALE = 1.75 / FIG_SCALE, RANGES = [9, 38, 120], NEAR2 = RANGES[1] ** 2, TANK_S = 0.0116;
const REACH = { [STYLE.spear]: 1.25, [STYLE.roman]: 0.82, [STYLE.pike]: 2.0, [STYLE.musket]: 1.2, [STYLE.rifle]: 1.1, [STYLE.bow]: 0.85, [STYLE.polearm]: 1.2, [STYLE.lance]: 0.95, [STYLE.sabre]: 0.95 };
const fract = (x) => x - Math.floor(x), hash = (x) => fract(Math.sin(x * 127.1 + 11.7) * 43758.5453), sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const _near = [], _o = {}, _q = {};

/** Heights read once and kept: squares of 32 m at one metre. */
function heightCache(H) {
  const cells = new Map(), N = 33;
  const cell = (a, b) => { const k = a * 65536 + b; let c = cells.get(k); if (!c) { c = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) c[j * N + i] = H(a * 32 + i, b * 32 + j); cells.set(k, c); } return c; };
  return (x, z) => { const a = Math.floor(x / 32), b = Math.floor(z / 32), c = cell(a, b), fx = x - a * 32, fz = z - b * 32, i = Math.min(31, Math.floor(fx)), j = Math.min(31, Math.floor(fz)), u = fx - i, v = fz - j, q = j * N + i; return (c[q] * (1 - u) + c[q + 1] * u) * (1 - v) + (c[q + N] * (1 - u) + c[q + N + 1] * u) * v; };
}

/** Finds level, dry, open ground for the field as near as may be to where the battle is recorded. */
function findGround(g, want, yaw, width, depth, classify) {
  const c = Math.cos(yaw), s = Math.sin(yaw); let best = null;
  const score = (x, z) => {
    let lo = 1e9, hi = -1e9, bad = 0, n = 0, rough = 0; const at = [];
    for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) {
      const u = (i / 3) * width * 0.6, v = (j / 2) * depth, X = x + u * c + v * s, Z = z - u * s + v * c, e = g.elevation(X, Z); n++;
      if (e < 1) bad += 3; const k = classify(g.colorAt(X, Z)); if (k === 'water') bad += 1.5; else if (k === 'forest') bad += 0.35; else if (k === 'built') bad += 0.12;
      lo = Math.min(lo, e); hi = Math.max(hi, e); at.push(e); if (j > -2) rough += Math.abs(e - at[at.length - 2]);
    }
    return (hi - lo) * 0.05 + (rough / n) * 0.35 + (bad / n) * 9 + Math.hypot(x - want[0], z - want[1]) / 420;
  };
  for (let r = 0; r <= 1500; r += r < 300 ? 60 : 150) { const n = r ? Math.min(16, Math.ceil((r * 6.28) / 150)) : 1; for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + r, x = want[0] + Math.cos(a) * r, z = want[1] + Math.sin(a) * r, q = score(x, z); if (!best || q < best[2]) best = [x, z, q]; } if (best && best[2] < r / 420) break; }
  return best;
}

/**
 * The field of a battle: synchronous part, the ground it stands on. Returns null where no field is shown (at sea).
 * { group, start, exclude(x, z), addArmy(), update(view, range, time, dt), dispose() }
 */
export function buildField(g, battle, { replay, isMobile, tier, time, classify, atmo, rand }) {
  if (battle.type === 'naval') return null;
  const level = Math.max(0, Math.min(3, tier.terrain ?? 2)), men = isMobile ? 420 : [900, 1500, 2300, 3200][level];
  const plan = planField(battle, replay, { men, rand }), cam = battle.pov?.camera, year = battle.year;
  const camAt = cam ? [(cam.lon - g.meta.lon) * 111320 * Math.cos((g.meta.lat * Math.PI) / 180), -(cam.lat - g.meta.lat) * 110574] : [0, 0];
  const head = THREE.MathUtils.degToRad(cam?.headingDeg || 0);
  const yaw = plan.axis ? Math.atan2(plan.axis[0], plan.axis[1]) : Math.atan2(Math.sin(head), -Math.cos(head));
  const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const near = Math.hypot(...camAt) < 900, want = near ? [camAt[0] + fx * 20, camAt[1] + fz * 20] : [0, 0];
  const spot = findGround(g, want, yaw, plan.width + 120, 110, classify), cx = spot[0], cz = spot[1];
  const H = heightCache((x, z) => Math.max(g.height(x, z), 0)), P = (u, v) => [cx + u * rx + v * fx, cz + u * rz + v * fz], U = (x, z) => [(x - cx) * rx + (z - cz) * rz, (x - cx) * fx + (z - cz) * fz];
  const group = new THREE.Group(); group.name = 'field';

  // ---- where the observer stands: at the end of army A's line, looking along the fight ----
  // In a battle of lines he stands in an interval of army A's front line, a few paces behind the rear rank.
  // Of the two ends he takes the one with the sun behind him: the men he sees are lit.
  const seatOf = () => {
    const m = rx * atmo.sun.x + rz * atmo.sun.z > 0 ? -1 : 1;
    if (plan.clash) { const h = plan.clash.half; return [[-m * (h + 4.2), plan.clash.line(-m * h) - 2.2], [m * h * 0.3, plan.clash.line(0) + 0.4]]; }
    for (const s of ['A', 'B']) {
      const k = s === 'A' ? 1 : -1, l = plan.blocks.filter((b) => b.side === s && !b.path && b.men.length > 5); if (!l.length) continue;
      const lead = Math.max(...l.map((b) => b.v * k)), f = l.filter((b) => b.v * k > lead - 3).sort((p, q) => p.u * k - q.u * k), b = f[Math.floor((f.length - 1) * 0.42)];
      const w = b.men.reduce((m, p) => Math.max(m, Math.abs(p.x)), 0), d = -b.men.reduce((m, p) => Math.min(m, p.z), 0), u = b.u - m * (w + 2.6), v = b.v - k * (d + 3.4);
      return [[u, v], [u + m * 34, b.v + k * 15]];
    }
    return [[-(plan.width / 2 + 7), -40], [0, 0]];
  };
  const [eye, look] = seatOf();
  const E = P(...eye), T = P(...look);
  const start = { x: E[0], z: E[1], eye: 2.35, yaw: Math.atan2(-(T[0] - E[0]), -(T[1] - E[1])), pitch: -0.035 };

  // ---- ground trodden by the armies: 0..1 on squares of two metres; the grass and the soil read it ----
  const half = Math.min(300, Math.max(plan.width / 2 + 110, plan.depth + 40)), GN = 300, step = (2 * half) / GN, trod = new Uint8Array(GN * GN);
  const press = (u, v, r, k) => { const a = Math.floor((u + half) / step), b = Math.floor((v + half) / step), n = Math.ceil(r / step); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const x = a + i, y = b + j; if (x < 0 || y < 0 || x >= GN || y >= GN) continue; const f = 1 - (Math.hypot(i, j) * step) / (r + step), q = y * GN + x; if (f > 0) trod[q] = Math.max(trod[q], Math.min(255, f * k * 255 * 1.5)); } };
  for (const b of plan.blocks) {
    if (b.path) { const C = 4 * b.path.L + 6.2832 * b.path.R; for (let s = 0; s < C; s += 2) { along(b.path, s, _o); press(_o.u, _o.v, b.kind === 'cav' ? 5 : 2.6, b.kind === 'cav' ? 0.75 : 0.5); } continue; }
    const c = Math.cos(b.turn), s = Math.sin(b.turn); for (const m of b.men) press(b.u + m.x * c + m.z * s, b.v - m.x * s + m.z * c, b.kind === 'cav' ? 2.6 : b.state === 'fight' ? 3.4 : 1.7, b.state === 'fight' ? 0.95 : 0.5);
  }
  if (plan.clash) for (let u = -plan.clash.half - 6; u < plan.clash.half + 6; u += 2) press(u, plan.clash.line(u), 7, 1);
  for (const q of plan.guns) press(q.u, q.v, 5, 0.7);
  const trodAt = (x, z) => { const [u, v] = U(x, z), a = Math.floor((u + half) / step), b = Math.floor((v + half) / step); return a < 0 || b < 0 || a >= GN || b >= GN ? 0 : trod[b * GN + a] / 255; };
  const trodTex = new THREE.DataTexture(trod, GN, GN, THREE.RedFormat, THREE.UnsignedByteType); trodTex.minFilter = trodTex.magFilter = THREE.LinearFilter; trodTex.needsUpdate = true;
  const solids = g.solids = new Solids(); g.floorAt = null; g.cuts = null; g.camp = null; g.bare = trodAt;
  g.trod = { tex: trodTex, box: new THREE.Vector4(cx, cz, half, yaw) };
  const exclude = (x, z) => { const [u, v] = U(x, z); return Math.abs(u) < plan.width / 2 + 78 && Math.abs(v) < Math.min(140, plan.depth + 14); };

  // ---- who they are ----
  const b0 = battle.belligerents || {}, names = { A: b0.sideA, B: b0.sideB }, nat = {}, field = fieldOf(battle);
  ['A', 'B'].forEach((s, i) => { const nation = nationOf(names[s]); nat[s] = { nation, i, kit: kitFor(nation, year, i, (names[s] || []).join(' ').toLowerCase(), nationOf(b0.sideA) === nationOf(b0.sideB), field) }; });
  const sets = [], machines = [], keep = []; let smoke = null, arrows = null, flags = null, gone = false, last = null, stamp = 0;
  const earth = atmo.snow ? [0.8, 0.82, 0.85] : (() => { const [r, q, b] = g.colorAt(cx, cz).map((v) => (v / 255) ** 2.2); const m = Math.max(r, q, b, 0.05); return [0.16 + (r / m) * 0.26, 0.14 + (q / m) * 0.21, 0.11 + (b / m) * 0.15]; })();
  const dusty = atmo.snow ? 0 : clamp(Math.max(atmo.dry || 0, atmo.bare || 0) * 1.3 + (atmo.wet ? -0.6 : 0.12), 0, 1), white = year < 1886;

  /** Writes a man's or horse's matrix: he stands upright, a horse leans with the slope along its back. */
  const setM = (m, x, y, z, a, horse) => {
    const c = Math.cos(a), s = Math.sin(a), e = m.elements; let q = 0; if (horse) q = clamp((H(x + s * 1.1, z + c * 1.1) - H(x - s * 1.1, z - c * 1.1)) / 2.2, -0.6, 0.6); const l = 1 / Math.sqrt(1 + q * q);
    e[0] = c; e[1] = 0; e[2] = -s; e[4] = -s * q * l; e[5] = l; e[6] = -c * q * l; e[8] = s * l; e[9] = q * l; e[10] = c * l; e[12] = x / SCALE; e[13] = y / SCALE; e[14] = z / SCALE; e[3] = e[7] = e[11] = 0; e[15] = 1;
  };
  const slopes = (tr, x, z, a) => { const e = 0.35, sx = (H(x + e, z) - H(x - e, z)) / (2 * e), sz = (H(x, z + e) - H(x, z - e)) / (2 * e), c = Math.cos(a), s = Math.sin(a); tr.gx = clamp(sx * c - sz * s, -0.8, 0.8); tr.gz = clamp(sx * s + sz * c, -0.8, 0.8); };
  const blockAt = (b) => { const [x, z] = P(b.u, b.v); return { x, z, a: yaw + b.turn }; };

  async function addArmy() {
    const roster = new Map();
    const to = (side, kind, label) => {
      const own = nat[side], guest = kind === 'crew' ? null : contingentOf(label, own.nation, year, kind), ha = kind === 'cav' && /archer/i.test(label || ''), key = [side, kind, guest, ha].join('|');
      if (!roster.has(key)) roster.set(key, { side, kind, nation: guest || own.nation, kit: guest ? kitFor(guest, year, own.i, '', false, field) : own.kit, ha, blocks: [] });
      return roster.get(key);
    };
    plan.blocks.forEach((b, i) => { const l = to(b.side, b.kind === 'arch' && year >= 1500 ? 'inf' : b.kind, b.label); l.blocks.push({ ...b, id: i }); });
    // guns and their crews
    const sand = battle.lat < 33.5 || (battle.lat < 37.3 && battle.lon < 11.5), gunSets = new Map(), gunMen = { A: [], B: [] };
    plan.guns.forEach((q, i) => {
      const own = nat[q.side], bat = batteryOf(battle, q.unit, armsOf(own.nation)), model = bat.models[q.i % bat.models.length], key = `${model}|${bat.p}`;
      if (!gunSets.has(key)) gunSets.set(key, { m: gunModel(model, bat.p, year, sand && year >= 1900), items: [] });
      const S = gunSets.get(key), [x, z] = P(q.u, q.v), a = yaw + (q.side === 'A' ? 0 : Math.PI) + (rand() - 0.5) * 0.08, y = H(x, z), c = Math.cos(a), s = Math.sin(a);
      S.items.push({ x, y, z, a, t0: rand() * 22, period: year < 1880 ? 24 + rand() * 8 : 9 + rand() * 5, shot: -99, side: q.side });
      solids.block(x - s * 0.4, z - c * 0.4, a, (S.m.w || 1) * 0.85, Math.max(1.3, (S.m.l || 1.5) * 0.9), y - 1, y + 1.4);
      for (const [dx, dz, turn, role] of detachment(S.m)) gunMen[q.side].push({ wx: x + dx * c + dz * s, wz: z - dx * s + dz * c, wa: a + turn, role, gun: S.items[S.items.length - 1] });
    });
    for (const s of ['A', 'B']) if (gunMen[s].length) to(s, 'crew', '').blocks.push({ side: s, kind: 'crew', state: 'crew', men: gunMen[s], id: 900 });
    // the fallen
    for (const s of ['A', 'B']) { const l = plan.fallen.filter((q) => q.side === s && roster.has([s, 'inf', null, false].join('|'))); if (l.length) roster.get([s, 'inf', null, false].join('|')).blocks.push({ side: s, kind: 'inf', state: 'dead', id: 901, men: l.map((q) => { const [x, z] = P(q.u, q.v); return { wx: x, wz: z, wa: q.r }; }) }); }

    const list = [...roster.values()].filter((r) => r.blocks.length), many = list.length > 6;
    for (const r of list) {
      await breathe(); if (gone) return null;
      const spec = figureSpec(r.kit, year, r.kind, r.nation, { field, horseArcher: r.ha }), n = r.blocks.reduce((q, b) => q + b.men.length, 0);
      const caps = many ? (isMobile ? [2, 12, 60] : [10, 90, 480]) : isMobile ? [3, 24, 150] : [14, 130, 820];
      const figs = await figureLevels(spec, [0, 1, 2, 3], () => !gone); if (!figs) return null;
      const set = new SoldierSet(spec, n, { figs, levels: [...caps.map((c, i) => [i, Math.min(c, n)]), [3, n]], ranges: RANGES.map((q) => q / SCALE), skin: skinFor(armsOf(r.nation)), north: northFor(armsOf(r.nation)), motley: motleyFor(year), shadowLevels: isMobile ? 0 : 3, own: Math.min(n - 1, 760), shared: 256 });
      set.nearFirst = 2; set.mat.material.userData.objRange = true; for (const o of set.objects) menGroup.add(o);
      set.blocks = [];
      for (const b of r.blocks) {
        const at = b.men[0]?.wx === undefined && !b.path ? blockAt(b) : null, box = new THREE.Box3(), out = [];
        for (const m of b.men) {
          const tr = figureTraits(rand, spec, m.cols ? { col: m.col, cols: m.cols } : null), k = { m: new THREE.Matrix4(), tr, x: 0, y: 0, z: 0, a: 0, anim: [0, 0, 0, 0], act: [0, 99, tr.style, tr.seed], row: m.row || 0, col: m.col || 0, ox: m.x, oz: m.z, b, still: true, stamp: -1 };
          tr.pool = b.state === 'volley' ? 100 + b.id * 3 + (k.row % 3) : { stand: 0, guard: 0, crew: 0, march: 1, ride: 2, shoot: 3 + (b.id % 6), fight: k.row ? 10 : 11, snipe: 12, dead: 13 }[b.state] ?? 0;
          // Under modern fire men make themselves small: most of the open order shoots and waits on one knee.
          if (plan.mode === 'modern' && b.kind === 'inf' && !b.path && b.state !== 'dead' && year >= 1899 && tr.seed * 7.3 % 1 < (b.state === 'snipe' ? 0.76 : 0.6)) { tr.kneel = 1; tr.pool += 40; }
          if (b.kind === 'crew') tr.mask = (tr.mask & ~192) | (m.role === 'ram' || (m.role === 'shell' && tr.seed < 0.6) ? 64 : m.role === 'aid' && tr.seed < 0.45 && year < 1890 ? 128 : 0);
          if (m.wx !== undefined) { k.x = m.wx; k.z = m.wz; k.a = m.wa; }
          else if (at) { const c = Math.cos(at.a), s = Math.sin(at.a); let oz = m.z; if (m.duel) { const d = m.duel; k.duel = d; (d.men ||= [])[b.side === 'A' ? 0 : 1] = k; k.still = false; } k.x = at.x + m.x * c + oz * s; k.z = at.z - m.x * s + oz * c; k.a = at.a + (m.r || 0); }
          else { k.still = false; k.path = b.path; }
          if (!k.path) {
            k.y = H(k.x, k.z); slopes(tr, k.x, k.z, k.a); setM(k.m, k.x, k.y, k.z, k.a, b.kind === 'cav'); box.expandByPoint(_v.set(k.x, k.y + 1, k.z));
            if (b.state === 'dead') { k.anim[3] = 1; settle(set, k); } else solids.post(k.x, k.z, b.kind === 'cav' ? 0.55 : 0.22, k.y - 1, k.y + 1.7);
          }
          out.push(k);
        }
        const B = { ...b, men: out };
        if (b.path) { const [x, z] = P(b.path.u, b.path.v); B.s = new THREE.Sphere(new THREE.Vector3(x, H(x, z) + 1, z), b.path.L + b.path.R + 8); B.stride = b.kind === 'cav' ? 3.5 * 1.55 : 2.33 * 0.62; B.at = rand() * 300; }
        else B.s = box.getBoundingSphere(new THREE.Sphere());
        set.blocks.push(B);
      }
      sets.push(set);
    }
    // reach decides how far two men stand from each other
    for (const s of sets) for (const b of s.blocks) if (b.state === 'fight') for (const k of b.men) if (k.duel?.men?.[0] && k.duel.men[1]) { const [p, q] = k.duel.men; k.duel.gap = clamp(Math.max(REACH[p.tr.style] ?? 1, REACH[q.tr.style] ?? 1) * 1.75 * 0.86, 1.35, 2.5); k.foe = p === k ? q : p; k.tr.duel = 1; k.tr.mates = [k.foe.tr]; k.tr.foe = k.foe.tr; }
    // machines
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }); Object.assign(mat, machineMaterialParams()); mat.customProgramCacheKey = () => 'field-machine'; mat.userData.objRange = true; keep.push(mat);
    const inst = (geo, n, s) => { geo.scale(1 / s, 1 / s, 1 / s); geo.computeBoundingSphere(); const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.raycast = () => {}; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(m); keep.push(geo, m); return m; };
    for (const { m, items } of gunSets.values()) machines.push({ gun: m, items, base: inst(m.base, items.length, GUN_S), move: inst(m.move, items.length, GUN_S) });
    const tk = new Map(); plan.tanks.forEach((q) => { const l = tanksOf(battle, q.side, q.unit, armsOf(nat[q.side].nation)), model = l[q.i % l.length], key = `${q.side}|${model}`; if (!tk.has(key)) tk.set(key, { side: q.side, model, items: [] }); tk.get(key).items.push({ ...q, s: rand() * 200, shot: rand() * 9 }); });
    for (const t of tk.values()) machines.push({ tank: true, items: t.items, base: inst(tankModel(t.model, year, armsOf(nat[t.side].nation), sand), t.items.length, TANK_S) });
    // standards
    if (plan.flags.length) { flags = new Standards(plan.flags.map((f) => { const [x, z] = P(f.u, f.v); return { side: f.side, p: [x, H(x, z) - 0.05, z] }; }), { A: nat.A, B: nat.B, year, time, wind: atmo.wind ?? 0.2 }); group.add(flags.group); }
    // arrows
    const shots = [];
    for (const s of sets) for (const b of s.blocks) if (b.state === 'shoot') for (const k of b.men) if (k.tr.ranged && shots.length < (isMobile ? 160 : 900)) for (let i = 0; i < 2; i++) {
      const d = b.side === 'A' ? 1 : -1, [u, v] = U(k.x, k.z), [tx, tz] = P(u + (rand() - 0.5) * 16, d * (b.aimAt + (rand() - 0.5) * 16)), f = [Math.sin(k.a), Math.cos(k.a)];
      shots.push({ from: [k.x + f[0] * 0.5, k.y + 1.55, k.z + f[1] * 0.5], to: [tx, H(tx, tz) + 0.02, tz], t0: shotAt(k, b) + (i - 2) * b.period, period: b.period, high: b.aimAt > 40 ? 0.5 : 0.85 });
    }
    if (shots.length) { arrows = new Arrows(shots, time); group.add(arrows.mesh); }
    const wx = 1.1 * (0.3 + (atmo.wind ?? 0.2));
    smoke = new FieldSmoke({ level: tier.effects ?? 2, isMobile, wind: [wx * 0.86, wx * 0.5], tint: atmo.night ? [0.17, 0.2, 0.29] : atmo.overcast ? [0.72, 0.74, 0.78] : [1, 0.97, 0.92] }); group.add(smoke.group);
    // the fight has been going on for a while: its smoke and dust already hang over the field
    { const V0 = { x: E[0], z: E[1] }; for (let i = 0; i < 150; i++) { const t = time.value - 15 + i * 0.1; stamp++; events(V0, t, 0.1); drive(t, 0.1); last = t; } last = null; }
    return menGroup;
  }
  const menGroup = new THREE.Group(); menGroup.name = 'field-men'; menGroup.scale.setScalar(SCALE); group.add(menGroup);
  const _v = new THREE.Vector3(), scratch = { t: 0 };
  /** Lets a fallen man come to rest before he is first seen. */
  function settle(set, k) { try { for (let i = 0; i < 120 && !k.tr.rag?.rest; i++) set.settle(k.anim, k.act, k.tr, (scratch.t += 0.05), 0.05); } catch { k.anim[3] = 1; } }

  /** When, within his body's period, a man looses or fires. */
  const shotAt = (k, b) => (b.state === 'shoot' ? (b.id * 1.7) % b.period + 2.6 + k.tr.seed * 0.7 : (b.phase + (k.row % 3) / 3 + Math.floor(k.col / 9) * 0.045) * b.period + k.tr.seed * 0.22);

  /** Where a moving or fighting man is this instant, and what he does. */
  const pose = (k, b, t) => {
    if (k.stamp === stamp) return; k.stamp = stamp;
    if (k.path) {
      const d = b.at + t * b.speed + k.oz; along(k.path, d, _o); const c = Math.cos(_o.turn), s = Math.sin(_o.turn), u = _o.u + k.ox * c, v = _o.v - k.ox * s;
      k.x = cx + u * rx + v * fx; k.z = cz + u * rz + v * fz; k.y = H(k.x, k.z); k.a = yaw + _o.turn; setM(k.m, k.x, k.y, k.z, k.a, b.kind === 'cav');
      k.anim[0] = ((d / b.stride) * 6.2832 + k.tr.seed * 6.2832) % 6.2832; k.anim[1] = b.kind === 'cav' ? 1.85 : 1;
      if (b.kind !== 'cav') { k.tr.gx = 0; k.tr.gz = clamp((H(k.x + Math.sin(k.a) * 0.35, k.z + Math.cos(k.a) * 0.35) - k.y) / 0.35, -0.8, 0.8); }
      return;
    }
    if (k.foe) {
      // man against man: one strikes, the other parries or gives ground; both men read the same clock
      const D = k.duel, T = 1.9 + D.seed * 1.3, n = (t + D.seed * 60) / T, i = Math.floor(n), e = (n - i) * T, first = D.men[0] === k, mine = hash(i * 7.3 + D.seed * 91) < 0.5 === first, hit = hash(i * 3.1 + D.seed * 53) < 0.28, tr = k.tr;
      tr.sw = mine ? e : 99; tr.sv = hash(i * 5.7 + D.seed * 17) < 0.45 ? 1 : 0; tr.gd = !mine && !hit ? sst(0.05, 0.25, e) * (1 - sst(0.7, 1.1, e)) : 0; tr.stag = !mine && hit && e > 0.4 ? e - 0.4 : 99;
      const step = mine ? 0.24 * sst(0.1, 0.4, e) * (1 - sst(0.6, 1.2, e)) : hit ? -0.3 * sst(0.42, 0.62, e) * (1 - sst(1.0, 1.7, e)) : -0.06 * sst(0.3, 0.5, e) * (1 - sst(0.7, 1.2, e));
      const sway = 0.28 * Math.sin(t * 0.33 + D.sway) + 0.12 * Math.sin(t * 0.81 + D.sway * 2), z = -D.gap / 2 + step + (first ? sway : -sway), at = b.a0 ||= blockAt(b), c = Math.cos(at.a), s = Math.sin(at.a), oz = k.oz + z;
      k.x = at.x + k.ox * c + oz * s; k.z = at.z - k.ox * s + oz * c; k.y = H(k.x, k.z); k.a = at.a + 0.1 * Math.sin(t * 0.5 + D.sway); k.anim[2] = 1; setM(k.m, k.x, k.y, k.z, k.a, false); return;
    }
    if (b.state === 'fight') { k.anim[2] = k.row === 1 ? 0.45 : 0; return; }
    if (b.state === 'shoot' || b.state === 'volley') {
      if (!k.tr.ranged) return; const T = b.period, e = ((((t - shotAt(k, b)) % T) + T) % T), before = T - e, bow = b.state === 'shoot'; // seconds since, and until, his shot
      k.act[1] = e < (bow ? 3 : 7) ? e : 99; k.act[0] = Math.max(1 - sst(bow ? 0.25 : 0.5, bow ? 0.9 : 1.1, e), 1 - sst(bow ? 1.1 : 0.7, bow ? 2.1 : 1.5, before)); return;
    }
    if (b.state === 'snipe' && k.tr.ranged) { const T = 5 + k.tr.seed * 6, e = (((t + k.tr.seed * 40) % T) + T) % T; k.act[1] = e; k.act[0] = 1; if (k.e0 !== undefined && e < k.e0 - 1) k.fire = true; k.e0 = e; }
  };

  let feed = 0;
  /** Smoke, dust and shots, whether or not the eye is on them. */
  const events = (view, t, dt) => {
    if (!smoke) return; const p0 = last ?? t;
    for (const set of sets) for (const b of set.blocks) {
      const d = Math.hypot(b.s.center.x - view.x, b.s.center.z - view.z) - b.s.radius; if (d > 320) continue;
      if (b.state === 'volley') for (const k of b.men) { if (!k.tr.ranged) continue; const o = shotAt(k, b), T = b.period; if (Math.floor((t - o) / T) !== Math.floor((p0 - o) / T) && rand() < 0.62) { const s = Math.sin(k.a), c = Math.cos(k.a); smoke.shot(k.x + s * 1.35, k.y + 1.42, k.z + c * 1.35, s, c, white); } }
      else if (b.state === 'snipe') for (const k of b.men) { if (k.fire) { k.fire = false; const s = Math.sin(k.a), c = Math.cos(k.a); smoke.shot(k.x + s * 1.2, k.y + (k.tr.kneel ? 1.0 : 1.42), k.z + c * 1.2, s, c, false, 0.6); } }
      else if (b.state === 'ride' && dusty > 0.05) { if (rand() < dt * 14 * dusty) { const k = b.men[Math.floor(rand() * b.men.length)]; pose(k, b, t); smoke.dust(k.x, k.y, k.z, earth, 1.5); } }
      else if (b.state === 'fight' && dusty > 0.05 && rand() < dt * 1.6 * dusty) { const k = b.men[Math.floor(rand() * b.men.length)]; smoke.dust(k.x, k.y, k.z, earth, 1); }
    }
    if (plan.mode === 'modern' && (feed -= dt) < 0) { feed = 1.6 + rand() * 3.4; const [x, z] = P((rand() - 0.5) * plan.width * 1.2, (rand() - 0.5) * 120); if (Math.hypot(x - view.x, z - view.z) > 18) smoke.burst(x, H(x, z), z, earth); }
    smoke.update(dt, H);
  };
  const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), QX = new THREE.Vector3(), QY = new THREE.Vector3(), QZ = new THREE.Vector3();
  const seat = (x, z, a, l, w, out) => { const s = Math.sin(a), c = Math.cos(a), y = H(x, z); QZ.set(s * 2 * l, H(x + s * l, z + c * l) - H(x - s * l, z - c * l), c * 2 * l).normalize(); QX.set(c * 2 * w, H(x + c * w, z - s * w) - H(x - c * w, z + s * w), -s * 2 * w).normalize(); QY.crossVectors(QZ, QX).normalize(); QX.crossVectors(QY, QZ); return out.makeBasis(QX, QY, QZ).setPosition(x, y, z); };
  const drive = (t, dt) => {
    for (const q of machines) {
      q.items.forEach((it, i) => {
        if (q.tank) {
          along(it.path, it.s + t * it.speed, _q); const [x, z] = P(_q.u, _q.v), a = yaw + _q.turn; q.base.setMatrixAt(i, seat(x, z, a, 2.2, 1.2, M));
          it.shot -= dt; if (smoke && it.shot < 0) { it.shot = 7 + rand() * 9; const s = Math.sin(a), c = Math.cos(a); smoke.gun(x + s * 4.4, H(x, z) + 1.9, z + c * 4.4, s, c, false, 0.8); } else if (smoke && rand() < dt * 5) smoke.dust(x - Math.sin(a) * 2.6, H(x, z), z - Math.cos(a) * 2.6, earth, 1.6);
          return;
        }
        const g0 = q.gun, e = (((t - it.t0) % it.period) + it.period) % it.period, stone = g0.kind === 'swing';
        if (!it.m) { it.m = seat(it.x, it.z, it.a, Math.max(1, (g0.l || 1.5) * 0.7), 0.8, new THREE.Matrix4()); q.base.setMatrixAt(i, it.m); }
        if (stone) { q.move.setMatrixAt(i, M.copy(it.m).multiply(M2.makeRotationX(g0.rest * 0.97).setPosition(0, g0.pivot[1], 0))); return; }
        const back = e < 0.28 ? 1 - (1 - e / 0.28) ** 3 : 1 - sst(1.3, 3.6, e); q.move.setMatrixAt(i, M.copy(it.m).multiply(M2.makeTranslation(0, 0, -back * (g0.run || 0.5))));
        if (smoke && it.e !== undefined && e < it.e - 1 && plan.mode !== 'shock') { const p = _v.set(...(g0.muzzle || [0, 1, 1.5])).applyMatrix4(it.m), s = Math.sin(it.a), c = Math.cos(it.a); smoke.gun(p.x + s * 0.2, p.y, p.z + c * 0.2, s, c, white, clamp((g0.w || 1) / 0.8, 0.8, 1.5)); }
        it.e = e;
      });
      q.base.instanceMatrix.needsUpdate = true; if (q.move) q.move.instanceMatrix.needsUpdate = true;
    }
  };

  return {
    group, start, exclude, addArmy, plan, centre: [cx, cz], yaw, trod: g.trod,
    update(view, range, t) {
      const dt = last === null ? 0 : clamp(t - last, 0, 0.1); stamp++;
      if (group.visible && sets.length) { events(view, t, dt); drive(t, dt); }
      last = t; if (!menGroup.visible) return;
      const lim = Math.min(range, isMobile ? 420 : 900), { x, y, z } = view, sh2 = view.shadow * view.shadow;
      for (const set of sets) {
        set.begin(t); const seen = []; _near.length = 0;
        for (const b of set.blocks) { const o = b.s.center; b.d = Math.hypot(o.x - x, o.y - y, o.z - z) - b.s.radius; if (b.d < lim && view.sees(o.x, o.y, o.z, b.s.radius + 1.6, b.d < view.shadow ? 2.6 : 0)) seen.push(b); }
        seen.sort((p, q) => p.d - q.d);
        for (let pass = 0; pass < 2; pass++) {
          for (const b of seen) {
            const close = b.d < RANGES[1]; if (!pass && !close) continue;
            for (const k of b.men) {
              if (!k.still) pose(k, b, t);
              const d2 = (k.x - x) ** 2 + (k.y - y) ** 2 + (k.z - z) ** 2; if (close && (d2 <= NEAR2) === !!pass) continue;
              if (!view.sees(k.x, k.y + 1.2, k.z, 2, d2 < sh2 ? 2.6 : 0)) continue;
              if (k.still) pose(k, b, t);
              if (pass) set.put(k.m, d2 / (SCALE * SCALE), k.anim, k.act, k.tr); else { k.d2 = d2; _near.push(k); }
            }
          }
          if (!pass) { _near.sort((p, q) => p.d2 - q.d2); for (const k of _near) set.put(k.m, k.d2 / (SCALE * SCALE), k.anim, k.act, k.tr); }
        }
        set.end();
      }
    },
    stats: () => sets.map((s) => s.stats()),
    dispose() { gone = true; sets.forEach((s) => s.dispose()); keep.forEach((k) => k.dispose()); smoke?.dispose(); arrows?.dispose(); flags?.dispose(); trodTex.dispose(); if (g.trod?.tex === trodTex) g.trod = null; if (g.solids === solids) { g.solids = null; g.bare = null; } },
  };
}
