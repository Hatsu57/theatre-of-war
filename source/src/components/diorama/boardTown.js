// Towns of the replay board: villages of houses and barns along a street and a lane, cities of streets
// and blocks (the ground view's planner) filling the ground their walls enclose, and the paving, yards
// and gardens painted under them. The houses are the Blender kits (scripts/blender/houses.py) at the
// board's building scale, picked by region and century; shelled towns stand partly in ruins.
import * as THREE from 'three';
import { planTown, kitKinds, loadHouseKit } from '../ground/town.js';
import { R, bx, bz, inArea, makeHeightFn, fleetRiver, boardClimate } from './board.js';
import { wallLines, nearestOnLine, sideOf, garrisonWalls } from './siege.js';
import { planeFor } from './craft.js';

export const K = 0.0037; // board units to a metre of building, as the walls and landmarks

function seeded(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

/** Which kit a battle's towns are built from, and how much of them lies in ruins. */
export function houseStyle(battle) {
  const { year, lat, lon } = battle, id = battle.id || '';
  const ruin = /stalingrad|berlin-1945/.test(id) ? 0.75 : /verdun|somme|ypres|passchendaele/.test(id) ? 0.7 : year >= 1914 && year <= 1918 ? 0.35 : year >= 1939 ? 0.3 : 0;
  const russia = lon > 27 && lat > 46;
  if (lat < 37 || (lon > 30 && lat < 42)) return { kit: 'flat', ruin: 0, russia };
  if (year >= 1914 || (lat >= 44 && (year >= 1750 || (year >= 1600 && /vienna|prague/.test(id))))) return { kit: 'urban', ruin, russia };
  return { kit: lat < 44 ? 'byz' : 'north', ruin: 0, russia };
}

/** Relative frequency of each house type, for a city or a village. */
function uses(style, battle, city) {
  const y = battle.year, { kit, russia, ruin } = style;
  let u;
  if (kit === 'flat') u = city ? { cube1: 4, cube2: 4, cube3: 3, courtyard: 1.6, souk: 1.4 } : { cube1: 5, cube2: 3, courtyard: 1 };
  else if (kit === 'byz') u = city ? { gable2: 5, hip: 3, low: 2.6, shed2: 4, shops: 2, court: 1.1, mansion: 0.7, tall3: battle.lon > 19 ? 4 : 0 } : { gable2: 3, low: 4, shed2: 3, hip: 1 };
  else if (kit === 'north') {
    u = city ? { jetty3: y >= 1250 ? 5 : 0, jetty2: y >= 1100 ? 5 : 0, narrow: y >= 1250 ? 4 : 0, stone: y >= 1000 ? 2.4 : 0, brick: y >= 1250 ? 2.4 : 0, eaves: y >= 1150 ? 2 : 0, thatch: y < 1400 ? 5 : 0, thatch2: y < 1400 ? 5 : 0 }
      : { thatch: 4, thatch2: 3, eaves: y >= 1250 ? (y >= 1500 ? 3 : 1) : 0, jetty2: y >= 1300 ? 1.2 : 0, stone: y >= 1400 ? 0.8 : 0 };
  } else {
    u = !city ? (russia ? { izba: 7, barn: 0.6, cottage: 0.5 } : { cottage: 4, cottage2: 2.4, barn: 1.5, house2: 1.2 })
      : y < 1850 ? { house3: 4, house3b: 2.6, house2: 3.4, terrace: y >= 1700 && !russia ? 1.5 : 0, izba: russia ? 3 : 0 }
        : { tenement: 2.6, tenement2: 1.8, house3: 2.4, house3b: 2, terrace: russia ? 0.6 : 2, house2: 1.4, works: 0.25, izba: russia ? 1.6 : 0 };
    if (ruin > 0) {
      const whole = Object.values(u).reduce((a, b) => a + b, 0) * (ruin / (1 - ruin));
      const r = city ? { ruin3: 3, ruin5: y >= 1850 ? 3 : 0, ruin2: 2, ruin1: 0.6 } : { ruin1: 3, ruin2: 2 };
      const t = Object.values(r).reduce((a, b) => a + b, 0);
      for (const k of Object.keys(r)) u[k] = (r[k] / t) * whole;
    }
  }
  return u;
}

// Places that were cities, where an open battle's board marks them; the rest are villages and small towns.
const CITY = /^(leipzig|dresden|paris|berlin|moscow|warsaw|vienna|wien|prague|rome|budapest|buda|pest|kiev|kyiv|kharkov|kharkiv|rostov|smolensk|k[öo]nigsberg|hamburg|brussels|antwerp|milan|naples|turin|venice|florence|lisbon|madrid|barcelona|valencia|zaragoza|seville|c[óo]rdoba|granada|toledo|aleppo|damascus|cairo|alexandria|baghdad|jerusalem|antioch|constantinople|istanbul|edirne|adrianople|thessalonica|salonika|athens|belgrade|bucharest|sofia|riga|vilnius|vilna|leningrad|st petersburg|petrograd|amiens|reims|rouen|strasbourg|metz|cologne|aachen|nuremberg|augsburg|munich|carthage|tunis|algiers|oran|casablanca|tripoli|london|york|caen|arnhem|nijmegen)\b/i;
// Road signs, camps, beaches, hills and other places marked on the field where nobody lived.
export const NOT_TOWN = /^(to(wards?)?|from)\s|\bcamp\b|cauldron|knightsbridge|^(utah|omaha|gold|juno|sword)$|\b(cove|bay|gorge|plateau|island|airfield|dykes|pyramids)\b|^(cape|cap|tel el|ras el)\s|blackbirds|busta gallorum|ad decimum|ruins of|\sroad$/i;

// Towns drawn as a fortress symbol on a field battle's board: [name, how far they reach, walled?]
const TOWN_FORTS = [[/^berlin/i, 0.3, 0], [/^stalingrad/i, 0.22, 0], [/^caen/i, 0.17, 0], [/^kursk/i, 0.17, 0], [/^birgu/i, 0.15, 0], [/^metz/i, 0.19, 1], [/^sedan/i, 0.16, 1], [/^augsburg/i, 0.14, 1],
  [/^nicopolis/i, 0.14, 1], [/^pavia/i, 0.18, 1], [/^nördlingen/i, 0.17, 1], [/^rocroi/i, 0.13, 1], [/^vienna/i, 0.18, 1], [/^narva/i, 0.15, 1], [/^königgrätz/i, 0.15, 1]];

const plans = new WeakMap();
/** The towns of a replay: { kit, houses: [{ v, x, y, z, r }] in board units, trees: [[bx, by]], paint(g, P, size) }. */
export function townPlan(replay, battle) {
  if (plans.has(replay)) return plans.get(replay);
  const style = houseStyle(battle), heightFn = makeHeightFn(replay, battle), rnd = seeded(battle.year * 3 + 1);
  const F = replay.features, walls = wallLines(replay), siege = battle.type === 'siege';
  const wet = F.filter((f) => f.type === 'water' || f.type === 'marsh'), rivers = F.filter((f) => f.type === 'river'), roads = F.filter((f) => f.type === 'road' && !f.dashed);
  const broad = new Set(replay.units.map((u) => fleetRiver(replay, u)).filter(Boolean));
  const forts = F.filter((f) => f.type === 'fort');
  for (const f of forts) f.town = TOWN_FORTS.some((t) => t[0].test(f.label || '') && t[2]);
  const M = R / K; // metres to a board unit
  const H = (x, z) => heightFn(x / M, -z / M) / K;
  const dry = (x, y, m = 0) => Math.abs(x) < 0.965 && Math.abs(y) < 0.965 && heightFn(x, y) > 0.001 && !wet.some((w) => inArea(w, x, y))
    && !rivers.some((r) => nearestOnLine(r.points, x, y).d < (broad.has(r) ? 0.115 : 0.034 + (r.half || 0.012)) + m);
  const out = { kit: style.kit, houses: [], trees: [], cities: [], lanes: [], rings: [], built: [] };
  const KINDS = {}; for (const k of kitKinds(style.kit)) KINDS[k.v] = k;
  const put = (list, trees) => {
    for (const h of list) out.houses.push({ v: h.v, x: h.x * K, y: h.y * K, z: h.z * K, r: h.r, w: (h.k || KINDS[h.v]).w * K, d: (h.k || KINDS[h.v]).d * K });
    for (const [x, z] of trees) out.trees.push([x / M, -z / M]);
  };
  // The ground the armies stand on in every phase, and march over between them, is kept clear of houses: nobody
  // walks through a wall. Each body of men takes the width of its line; a garrison takes the lane behind its wall.
  const posts = replay.units.filter((u) => u.kind !== 'fort' && u.kind !== 'ship').flatMap((u) => [u.at, ...replay.phases.map((p) => p.move?.[u.id])]).filter(Boolean);
  const HALF = { inf: 0.09, arch: 0.086, cav: 0.08, art: 0.1, armor: 0.1, air: 0.098 }, ground = [], manned = [];
  const held = garrisonWalls(replay, replay.units.map((un) => ({ un, kind: un.kind, x: un.at[0], y: un.at[1] })));
  const symbol = (p) => forts.some((f) => f.town && Math.hypot(p[0] - f.at[0], p[1] - f.at[1]) < 0.105);
  for (const u of replay.units) {
    if (u.kind === 'fort' || u.kind === 'ship' || planeFor(u, battle)) continue;
    const r = HALF[u.kind] || 0.075, wall = held.get(u.id), man = wall && ((p) => nearestOnLine(wall, ...p).d < 0.2); let at = u.at;
    if (man?.(at)) manned.push([wall, at]); else ground.push([at, at, symbol(at) ? 0.045 : r]);
    for (const p of replay.phases) {
      const to = p.move?.[u.id]; if (!to) continue;
      if (man?.(to) && man(at)) manned.push([wall, to]); else ground.push([at, to, symbol(to) ? 0.045 : r]);
      at = to;
    }
  }
  // In a city they fight in the streets (solidGround.js keeps them out of the houses): only the middle is cleared.
  const clearOf = (x, y, m, k = 1) => !ground.some(([a, b, r]) => (Math.hypot(b[0] - x, b[1] - y) < Math.max(0.045, r * k) + m || (a !== b && nearestOnLine([a, b], x, y).d < (k < 1 ? 0.026 : r) + m))) && !manned.some(([w, p]) => Math.hypot(p[0] - x, p[1] - y) < 0.24 && nearestOnLine(w, x, y).d < 0.062 + m);
  const table = (city) => { const u = uses(style, battle, city); return kitKinds(style.kit).map((k) => ({ ...k, use: u[k.name] || 0 })); };

  // Inside a town wall: rows of houses back to back round the great church, with streets between them.
  const quarters = (f, inner) => {
    const cx = f.at[0] * M, cz = -f.at[1] * M, kinds = table(true), total = kinds.reduce((a, k) => a + k.use, 0), n = inner.length, set = [];
    const edge = (a) => { const t = ((a / (Math.PI * 2)) * n + n * 2) % n, i = Math.floor(t), p = inner[i % n], q = inner[(i + 1) % n], w = t - i; return Math.hypot(p[0] + (q[0] - p[0]) * w - f.at[0], p[1] + (q[1] - p[1]) * w - f.at[1]) * M; };
    [[0, 1], [9.5, -1], [24, 1], [33.5, -1]].forEach(([back, face]) => {
      for (let a = rnd() * 0.3, end = a + Math.PI * 2; a < end;) {
        let t = rnd() * total, k = kinds[0]; for (const q of kinds) { t -= q.use; if (t < 0) { k = q; break; } }
        const d = edge(a) - back - k.d / 2 - 0.5; if (d < 8) { a += 0.2; continue; }
        const half = (k.w / 2) / d, m = a + half, x = cx + Math.cos(m) * d, z = cz - Math.sin(m) * d, X = x / M, Y = -z / M;
        if (!set.some((h) => Math.hypot(h.x - x, h.z - z) < (Math.min(h.k.w, h.k.d) + Math.min(k.w, k.d)) * 0.5) && dry(X, Y) && clearOf(X, Y, 0.006, 0.55) && !roads.some((r) => nearestOnLine(r.points, X, Y).d * M < k.d / 2 + 1.5)) {
          const ys = [H(x - 4, z), H(x + 4, z), H(x, z - 4), H(x, z + 4)];
          set.push({ k, v: k.v, x, z, r: m + (face > 0 ? -Math.PI / 2 : Math.PI / 2), y: Math.max(Math.min(...ys), Math.max(...ys) - 2) });
        }
        a += half * 2 + (rnd() < 0.2 ? 3 / d : 0.15 / d);
      }
    });
    put(set, []);
    for (const s of [0.5, 0.97]) for (let i = 0; i < n; i++) { const p = inner[i], q = inner[(i + 1) % n], w = ([x, y]) => [f.at[0] + (x - f.at[0]) * s, f.at[1] + (y - f.at[1]) * s]; out.lanes.push([w(p), w(q)]); }
  };

  const city = (f, radius, clear) => {
    const [cx, cy] = f.at, x0 = cx * M, z0 = -cy * M, rm = radius * M;
    const sides = walls.map((w) => [w.points, sideOf(w.points, cx, cy)]);
    const inside = (x, z) => {
      const X = x / M, Y = -z / M;
      if (Math.hypot(x - x0, z - z0) > rm || !dry(X, Y)) return false;
      return sides.every(([p, sd]) => sideOf(p, X, Y) === sd && nearestOnLine(p, X, Y).d > 0.036); // open ground behind the walls
    };
    const free = (x, z) => Math.hypot(x - x0, z - z0) > clear && clearOf(x / M, -z / M, 0.004, 0.55) && !forts.some((o) => o !== f && Math.hypot(x / M - o.at[0], -z / M - o.at[1]) < 0.085);
    const plan = planTown({
      bounds: [x0 - rm, x0 + rm, z0 - rm, z0 + rm], inside, free, density: (x, z) => 0.97 - 0.45 * (Math.hypot(x - x0, z - z0) / rm) ** 2,
      avenues: roads.map((r) => r.points.map(([x, y]) => [x * M, -y * M])), kit: style.kit, year: battle.year, rand: rnd, H, cap: 1300,
      maskSize: 1024, squares: [[x0, z0, clear + 5]], from: [x0, z0], kinds: table(true),
    });
    put(plan.houses, plan.trees);
    out.cities.push({ image: plan.mask.image, box: [plan.box.x / M, -plan.box.y / M, plan.box.z / M] });
    plan.mask.dispose();
  };

  // A village: houses on both sides of its street (the road, where one passes) and along a lane across
  // it. big: a town, with streets beside the first and more lanes. A port whose mark lies in the water
  // is laid out on the nearest ground that takes it.
  const lay = (f, ox, oz, a0, big, kinds, total) => {
    const pick = () => { let r = rnd() * total; for (const k of kinds) { r -= k.use; if (r < 0) return k; } return kinds[0]; };
    const set = [], trees = [], lanes = [], c0 = Math.cos(a0), s0 = Math.sin(a0);
    const across = a0 + 1.4 + rnd() * 0.35, streets = big ? [[a0, 48, 0], [a0, 42, 31], [a0, 42, -31], [across, 46, 0], [across, 40, 36], [across, 40, -36]] : [[a0, 27 + rnd() * 9, 0], [across, 19 + rnd() * 8, 0]];
    streets.forEach(([ang, L, off], si) => {
      const ca = Math.cos(ang), sa = Math.sin(ang), qx = ox + (ang === a0 ? -s0 * off : c0 * off), qz = oz + (ang === a0 ? c0 * off : s0 * off), W = (u, v) => [qx + u * ca - v * sa, qz + u * sa + v * ca];
      for (const side of [1, -1]) {
        let u = -L + rnd() * 5;
        while (u < L) {
          const k = pick(), v = side * (3.4 + k.d / 2 + rnd() * (big ? 0.8 : 2.2)), [x, z] = W(u + k.w / 2, v), X = x / M, Y = -z / M;
          const clash = set.some((h) => Math.hypot(h.x - x, h.z - z) < (h.s === si ? (h.k.w + k.w) * 0.49 : (Math.max(h.k.w, h.k.d) + Math.max(k.w, k.d)) * 0.5));
          const onLane = lanes.some(([a, b]) => nearestOnLine([a, b], X, Y).d * M < k.d / 2 + 1.5);
          if (!clash && !onLane && clearOf(X, Y, 0.006, 0.55) && dry(X, Y, 0.01) && !roads.some((r) => nearestOnLine(r.points, X, Y).d * M < k.d / 2 + 2) && !walls.some((w) => nearestOnLine(w.points, X, Y).d < 0.045) && !forts.some((o) => o !== f && Math.hypot(X - o.at[0], Y - o.at[1]) < 0.1)) {
            const e = k.w * 0.45, ys = [H(x - e, z), H(x + e, z), H(x, z - e), H(x, z + e)];
            set.push({ k, s: si, v: k.v, x, z, r: (side > 0 ? Math.PI : 0) - ang + (rnd() - 0.5) * (big ? 0.04 : 0.14), y: Math.max(Math.min(...ys), Math.max(...ys) - 2) });
            if (rnd() < (big ? 0.2 : 0.55)) { const [tx, tz] = W(u + rnd() * k.w, v + side * (k.d / 2 + 3 + rnd() * 5)); if (dry(tx / M, -tz / M)) trees.push([tx, tz]); }
          }
          u += k.w + (big ? (rnd() < 0.3 ? 1 + rnd() * 4 : 0.1) : 1 + rnd() * 5);
        }
      }
      const ends = [W(-L - 4, 0), W(L + 4, 0)].map(([x, z]) => [x / M, -z / M]);
      lanes.push(ends);
    });
    // Lanes stop at the water's edge.
    const cut = lanes.map(([a, b]) => { const pts = Array.from({ length: 21 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / 20, a[1] + ((b[1] - a[1]) * i) / 20]).filter(([x, y]) => dry(x, y)); return pts.length > 1 ? [pts[0], pts[pts.length - 1]] : null; }).filter(Boolean);
    return { set, trees, lanes: cut };
  };
  const village = (f, big) => {
    const [cx, cy] = f.at, kinds = table(big), total = kinds.reduce((a, k) => a + k.use, 0);
    const road = roads.map((r) => nearestOnLine(r.points, cx, cy)).sort((a, b) => a.d - b.d)[0];
    const near = road && road.d < 0.05, a0 = near ? Math.atan2(-road.ty, road.tx) : rnd() * 3.14;
    const ox = (near ? road.px : cx) * M, oz = -(near ? road.py : cy) * M, enough = big ? 22 : 7;
    let best = lay(f, ox, oz, a0, big, kinds, total);
    for (let i = 0; i < 16 && best.set.length < enough; i++) {
      const a = (i / 8) * Math.PI * 2, d = i < 8 ? 15 : 28, t = lay(f, cx * M + Math.cos(a) * d, -cy * M + Math.sin(a) * d, a0, big, kinds, total);
      if (t.set.length > best.set.length + 1) best = t;
    }
    out.lanes.push(...best.lanes);
    put(best.set, best.trees);
  };

  if (battle.type !== 'naval') {
    for (const f of F.filter((t) => t.type === 'town' && !NOT_TOWN.test(t.label || ''))) {
      if (!siege || !walls.length) village(f, siege || CITY.test(f.label || ''));
      else city(f, Math.min(0.85, Math.min(...walls.map((w) => nearestOnLine(w.points, f.at[0], f.at[1]).d)) * 1.15 + 0.1), 9);
    }
    // A city drawn as a fortress symbol on an operational board (Stalingrad) gets its wrecked blocks too.
    for (const f of forts) {
      const T = TOWN_FORTS.find((t) => t[0].test(f.label || ''));
      if (!T) { if (style.ruin > 0.5 && !/^fort\b/i.test(f.label || '')) village(f, true); continue; }
      // The town wall takes the ground that the river and the armies outside leave it.
      const [cx, cy] = f.at, late = battle.year >= 1520, n = late ? 20 : 26, reach = [];
      const outside = posts.filter((p) => Math.hypot(p[0] - cx, p[1] - cy) > 0.115);
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; let d = 0.05; while (d < T[1] && dry(cx + Math.cos(a) * (d + 0.02), cy + Math.sin(a) * (d + 0.02)) && !outside.some((p) => Math.hypot(p[0] - cx - Math.cos(a) * d, p[1] - cy - Math.sin(a) * d) < 0.07)) d += 0.005; reach.push(d); }
      const even = reach.map((d, i) => Math.min(d, (reach[(i + n - 1) % n] + reach[(i + 1) % n]) / 2 + 0.012));
      const at = (d, i) => [cx + Math.cos((i / n) * Math.PI * 2) * d, cy + Math.sin((i / n) * Math.PI * 2) * d];
      if (T[2] && Math.min(...even) > 0.078) {
        const outer = even.map((d, i) => at(late ? (i % 2 ? d * 0.86 : d) : d * (0.97 + rnd() * 0.05), i)); // bastions after 1520
        out.rings.push({ type: 'wall', points: [...outer, outer[0]], at: [cx, cy], h: late ? 0.7 : 1 });
        quarters(f, even.map((d, i) => at(d * (late ? 0.86 : 0.97) - 0.022, i)));
        f.walled = true;
      } else city(f, T[1], 9);
      out.built.push([cx, cy, T[1]]);
    }
  }
  plans.set(replay, out);
  return out;
}

/** Paints streets, yards and gardens under the towns. P: board → pixels. */
export function paintTowns(g, P, size, replay, battle) {
  const plan = townPlan(replay, battle), { arid, winter } = boardClimate(battle);
  const street = winter ? [168, 166, 162] : arid > 0.5 ? [176, 154, 116] : [128, 116, 96], yard = winter ? [196, 198, 200] : arid > 0.5 ? [162, 138, 98] : [104, 92, 66], garden = winter ? [205, 209, 212] : arid > 0.5 ? [132, 124, 72] : [82, 92, 46];
  for (const { image, box } of plan.cities) {
    const S = Math.min(512, image.width), c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(image, 0, 0, S, S);
    const d = x.getImageData(0, 0, S, S), p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      const r = p[i] / 255, gr = p[i + 1] / 255, b = p[i + 2] / 255, t = r + gr + b, n = 0.88 + ((i * 7919) % 97) / 400;
      if (t < 0.05) { p[i + 3] = 0; continue; }
      for (let k = 0; k < 3; k++) p[i + k] = ((street[k] * r + yard[k] * gr + garden[k] * b) / t) * n;
      p[i + 3] = 225 * Math.min(1, t * 1.4);
    }
    x.putImageData(d, 0, 0);
    const [px, py] = P(box[0] - box[2], box[1] + box[2]), w = box[2] * size;
    g.drawImage(c, px, py, w, w);
  }
  g.save(); g.lineCap = 'round';
  for (const [col, w] of [[yard, 13], [street, 5]]) for (const [a, b] of plan.lanes) {
    g.strokeStyle = `rgba(${col.join(',')},${w > 9 ? 0.5 : 0.95})`; g.lineWidth = (w * size) / 1024; if (w > 9) g.filter = `blur(${size / 400}px)`; else g.filter = 'none';
    g.beginPath(); g.moveTo(...P(...a)); g.lineTo(...P(...b)); g.stroke();
  }
  g.restore();
}

/** Loads the kit and instances the houses: the fully modelled house near the eye, the light one beyond. near: { r, cap }. */
export async function buildBoardTown(plan, houses, { near, aniso = 8 }) {
  const { parts, maps } = await loadHouseKit(plan.kit, { aniso, near: near.cap > 0 });
  const farMat = new THREE.MeshStandardMaterial({ map: maps.far, normalMap: maps.farN, roughness: 0.92, side: THREE.DoubleSide });
  const nearMat = near.cap > 0 ? new THREE.MeshStandardMaterial({ map: maps.near, normalMap: maps.nearN, roughness: 0.92, side: plan.kit === 'urban' ? THREE.DoubleSide : THREE.FrontSide }) : null;
  const rnd = seeded(911), group = new THREE.Group(), o = new THREE.Object3D(), col = new THREE.Color(), by = parts.map(() => 0);
  const list = houses.map((h) => {
    o.position.set(h.x, h.y, h.z); o.rotation.set(0, h.r, 0); o.scale.set(K, K * (0.94 + rnd() * 0.12), K); o.updateMatrix(); by[h.v]++;
    const l = 0.86 + rnd() * 0.3, w = (rnd() - 0.5) * 0.18;
    return { ...h, m: o.matrix.clone(), c: [l * (1 + w), l, l * (1 - w * 1.2)] };
  });
  const inst = (geo, mat, n) => {
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, n));
    m.setColorAt(0, col.setRGB(1, 1, 1)); m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.raycast = () => {};
    group.add(m); return m;
  };
  const farM = parts.map((p, v) => inst(p.far, farMat, by[v])), nearM = nearMat ? parts.map((p, v) => inst(p.near, nearMat, Math.min(by[v], near.cap))) : [];
  const last = new THREE.Vector3(1e9, 0, 0);
  return {
    group, count: list.length,
    /** eye: camera in board space. */
    update(eye) {
      if (last.distanceTo(eye) < 0.03) return;
      last.copy(eye);
      const d2 = (h) => (h.x - eye.x) ** 2 + (h.y - eye.y) ** 2 + (h.z - eye.z) ** 2;
      const close = new Set(nearMat ? list.map((h) => [d2(h), h]).filter((a) => a[0] < near.r * near.r).sort((a, b) => a[0] - b[0]).slice(0, near.cap).map((a) => a[1]) : []);
      const nf = farM.map(() => 0), nn = nearM.map(() => 0);
      for (const h of list) {
        const isNear = close.has(h), m = isNear ? nearM[h.v] : farM[h.v], n = isNear ? nn : nf;
        m.setMatrixAt(n[h.v], h.m); m.setColorAt(n[h.v]++, col.setRGB(...h.c));
      }
      const set = (ms, n) => ms.forEach((m, v) => { m.count = n[v]; m.visible = n[v] > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; });
      set(farM, nf); set(nearM, nn);
    },
    dispose() {
      group.children.forEach((m) => m.dispose()); parts.forEach((p) => { p.near.dispose(); p.far.dispose(); });
      Object.values(maps).forEach((t) => t?.dispose()); farMat.dispose(); nearMat?.dispose();
    },
  };
}
