// Board terrain for the tactical diorama: a height function and a painted ground texture,
// both derived from the replay's feature list (normalised board coordinates, x east, y north).
import { recordedWeather, dormancy } from '../../utils/weather.js';
import * as THREE from 'three';
import { battleClimate, bareLand } from '../../utils/battleClimate.js';
import { paintTowns } from './boardTown.js';
import { fieldWork } from './siege.js';
import { isBridge } from '../../data/rivers.js';

export const R = 1.1; // half-size of the board in world units
export const BOARD_M = R / 0.0037; // metres of building to one board unit
export const bx = (x) => x * R;
export const bz = (y) => -y * R;

function centroid(poly) {
  let x = 0, y = 0;
  for (const p of poly) { x += p[0]; y += p[1]; }
  return [x / poly.length, y / poly.length];
}

export function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function distToPolyline(x, y, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx2, by] = pts[i + 1];
    const dx = bx2 - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    const px = ax + t * dx - x, py = ay + t * dy - y;
    best = Math.min(best, Math.hypot(px, py));
  }
  return best;
}

const landW = new WeakMap();
/**
 * Constantinople's land walls on a board, or null. Metres before the inner wall: the outer wall, the moat (its near edge,
 * width and depth); in 1453 the breach before which the guns stood, half-widths along the line. along(x, y): metres
 * along the line from the breach; out(x, y): metres before the inner wall there. Drawn closer together than they were.
 */
export function landWorks(replay, battle) {
  if (landW.has(replay)) return landW.get(replay);
  const f = replay.features.find((q) => q.type === 'wall' && /theodosian/i.test(q.label || '')); let w = null;
  if (f) {
    const at = [-0.206, 0.04], P = f.points; let k = 0, bd = 9; for (let i = 0; i < P.length - 1; i++) { const d = distToPolyline(at[0], at[1], [P[i], P[i + 1]]); if (d < bd) { bd = d; k = i; } }
    const a = P[k], b = P[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], o = 28 / BOARD_M;
    const n = P.slice(1).map((q, i) => { const p = P[i], m = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[1] - p[1]) / m, -(q[0] - p[0]) / m]; });
    w = { f, outer: 15, moat: { off: 22, W: 12, depth: 2.4 }, breach: battle.year === 1453 ? { inner: 30, outer: 46, fill: 56 } : null,
      along: (x, y) => Math.abs((x - at[0]) * t[0] + (y - at[1]) * t[1]) * BOARD_M, out: (x, y) => ((x - a[0]) * t[1] - (y - a[1]) * t[0]) * BOARD_M,
      line: P.map((p, i) => { const u = n[Math.max(0, i - 1)], v = n[Math.min(n.length - 1, i)], mx = u[0] + v[0], my = u[1] + v[1], m = Math.hypot(mx, my); return [p[0] + (mx / m) * o, p[1] + (my / m) * o]; }) };
  }
  landW.set(replay, w); return w;
}

/** Smooth value noise in [-1, 1], deterministic. */
function hash(i, j) {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x, y) {
  const i = Math.floor(x), j = Math.floor(y);
  const fx = x - i, fy = y - j;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
  return (a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy) * 2 - 1;
}
export function fbm(x, y) {
  return vnoise(x, y) * 0.55 + vnoise(x * 2.1, y * 2.1) * 0.28 + vnoise(x * 4.3, y * 4.3) * 0.17;
}

/** Inside test for an area feature (circle or polygon). */
export function inArea(f, x, y) {
  if (f.poly) return pointInPoly(x, y, f.poly);
  const r = f.r || 0.15;
  return (x - f.at[0]) ** 2 + (y - f.at[1]) ** 2 < r * r;
}

/** Season and climate for the board's look. */
export function boardClimate(battle) {
  const { arid } = battleClimate(battle);
  // Snow on the board only where the record has it for the day (frozen ground, snow, frost).
  const { snow: winter, month } = recordedWeather(battle);
  const dormant = winter || arid > 0.25 ? 0 : dormancy(battle, month);
  return { arid, winter, dormant, steppe: arid > 0.5 && bareLand(battle) < 0.65 };
}

/** The river a flotilla works on: the nearest to any of its stations, unless it lies in open water. */
export function fleetRiver(replay, unit) {
  if (unit.kind !== 'ship') return null;
  const at = [unit.at, ...replay.phases.map((p) => p.move?.[unit.id]).filter(Boolean)];
  if (replay.features.some((f) => f.type === 'water' && at.some((p) => shoreDist(f, p[0], p[1]) > -0.06))) return null;
  let best = null, bd = 0.25;
  for (const f of replay.features) if (f.type === 'river') for (const p of at) { const d = distToPolyline(p[0], p[1], f.points); if (d < bd) { bd = d; best = f; } }
  return best;
}
const FLEET_RIVER = 0.085; // half-width of a river that carries warships

/** Distance in from the shore of a land area (negative at sea). Edges lying on the board's rim are no shore. */
function shoreDist(f, x, y) {
  if (!f.poly) return (f.r || 0.15) - Math.hypot(x - f.at[0], y - f.at[1]);
  let d = 9; const p = f.poly, rim = (a, b) => [0, 1].some((i) => Math.abs(a[i]) > 0.99 && a[i] === b[i]);
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; if (!rim(a, b)) d = Math.min(d, distToPolyline(x, y, [a, b])); }
  return inArea(f, x, y) ? d : -d;
}

// ---------------------------------------------------------------- rivers
export const WATER = -0.0045; // the level of rivers, lakes and seas on a land board (× R)
const FN = 512;
const fields = new WeakMap();

/**
 * Distance to the nearest river's edge over the board (positive in the water) and the way it runs,
 * on a grid: courses have a hundred points and the ground is asked for its height all the time.
 */
export function riverField(replay, naval) {
  if (fields.has(replay)) return fields.get(replay);
  const rivers = naval ? [] : replay.features.filter((f) => f.type === 'river' && !f.dry), broad = new Set(replay.units.map((u) => fleetRiver(replay, u)).filter(Boolean));
  if (!rivers.length) { fields.set(replay, null); return null; }
  const d = new Float32Array(FN * FN).fill(-1), fx = new Float32Array(FN * FN), fy = new Float32Array(FN * FN), cell = 2 / (FN - 1), reach = 0.17;
  for (const rv of rivers) {
    const half = broad.has(rv) ? FLEET_RIVER : rv.half, P = rv.points;
    for (let i = 0; i < P.length - 1; i++) {
      const [ax, ay] = P[i], [ex, ey] = P[i + 1], dx = ex - ax, dy = ey - ay, L2 = dx * dx + dy * dy || 1, L = Math.sqrt(L2), m = reach + half;
      const i0 = Math.max(0, Math.floor((Math.min(ax, ex) - m + 1) / cell)), i1 = Math.min(FN - 1, Math.ceil((Math.max(ax, ex) + m + 1) / cell)), j0 = Math.max(0, Math.floor((Math.min(ay, ey) - m + 1) / cell)), j1 = Math.min(FN - 1, Math.ceil((Math.max(ay, ey) + m + 1) / cell));
      for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) {
        const x = k * cell - 1, y = j * cell - 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)), v = half - Math.hypot(ax + t * dx - x, ay + t * dy - y), q = j * FN + k;
        if (v > d[q]) { d[q] = v; fx[q] = dx / L; fy[q] = dy / L; }
      }
    }
  }
  const pick = (a, x, y) => { // bilinear
    const u = Math.max(0, Math.min(FN - 1.001, (x + 1) / cell)), v = Math.max(0, Math.min(FN - 1.001, (y + 1) / cell)), i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, q = j * FN + i;
    return (a[q] * (1 - s) + a[q + 1] * s) * (1 - t) + (a[q + FN] * (1 - s) + a[q + FN + 1] * s) * t;
  };
  const field = { rivers, broad, edge: (x, y) => { const v = pick(d, x, y); return v < -0.12 ? v : v + fbm(x * 21, y * 21) * 0.0028; }, flow: (x, y) => [pick(fx, x, y), pick(fy, x, y)] };
  fields.set(replay, field);
  return field;
}

/** Distance in from the shore of a lake or sea; the shoreline wanders a little. */
const lakeEdge = (f, x, y) => seaDist(f, x, y) + fbm(x * 9 + 3, y * 9 + 5) * 0.008;
const shores = new WeakMap();
/** A water's real shores: not the board's rim, nor where it opens into the next water. */
function layShores(replay) {
  const waters = replay.features.filter((f) => f.type === 'water' && f.poly);
  for (const f of waters) {
    if (shores.has(f)) continue;
    const runs = [], p = f.poly, others = waters.filter((w) => w !== f), e = 0.012;
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      if ([0, 1].some((k) => Math.abs(a[k]) > 0.99 && a[k] === b[k])) continue;
      if (!others.length) { runs.push([a, b]); continue; }
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.02)), at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      let from = -1;
      for (let k = 0; k <= n; k++) {
        const [x, y] = at((k + 0.5) / n), open = k === n || others.some((w) => inArea(w, x, y) || inArea(w, x + e, y) || inArea(w, x - e, y) || inArea(w, x, y + e) || inArea(w, x, y - e));
        if (!open && from < 0) from = k; else if (open && from >= 0) { runs.push([at(from / n), at(k / n)]); from = -1; }
      }
    }
    shores.set(f, runs);
  }
}
function seaDist(f, x, y) {
  if (!f.poly) return shoreDist(f, x, y);
  // The rim itself belongs to the water that reaches it.
  const cx = Math.max(-0.9995, Math.min(0.9995, x)), cy = Math.max(-0.9995, Math.min(0.9995, y));
  let d = 9; for (const s of shores.get(f)) d = Math.min(d, distToPolyline(cx, cy, s));
  return inArea(f, cx, cy) ? d : -d;
}

/** A map for the water's shader: r depth, g/b the current's direction, a 1 on lakes and seas. */
export function waterMap(replay, heightFn, N = 512) {
  layShores(replay);
  const field = riverField(replay, false), lakes = replay.features.filter((f) => f.type === 'water'), px = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + 0.5) / N * 2 - 1, y = 1 - (j + 0.5) / N * 2, q = (j * N + i) * 4, e = field ? field.edge(x, y) : -1;
    let l = -1; for (const w of lakes) l = Math.max(l, lakeEdge(w, x, y));
    const [u, v] = e > -0.05 && l < 0 ? field.flow(x, y) : [0, 0], depth = Math.max(e, l) < -0.05 ? -1 : WATER - heightFn(x, y) / R;
    px[q] = Math.max(0, Math.min(1, (depth + 0.002) / 0.01)) * 255; px[q + 1] = (u * 0.5 + 0.5) * 255; px[q + 2] = (-v * 0.5 + 0.5) * 255; px[q + 3] = l > e ? 255 : 0;
  }
  const t = new THREE.DataTexture(px, N, N); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

/**
 * Height in world units at board point (x, y). Naval boards are sea except 'land' areas.
 */
/** Distance to a polyline and the side of it (positive: left of its direction). */
function sideDist(x, y, pts) {
  let best = 9, side = 1;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], dx = pts[i][0] - ax, dy = pts[i][1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    const d = Math.hypot(x - ax - t * dx, y - ay - t * dy);
    if (d < best) { best = d; side = dx * (y - ay) - dy * (x - ax) >= 0 ? 1 : -1; }
  }
  return [best, side];
}

export function makeHeightFn(replay, battle) {
  const naval = battle.type === 'naval';
  const hills = replay.features.filter((f) => f.type === 'hill').map((f) => {
    if (f.poly) {
      const c = centroid(f.poly);
      const r = Math.max(...f.poly.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1]))) * 0.8;
      return { c, r };
    }
    return { c: f.at, r: f.r || 0.15 };
  });
  const ridges = replay.features.filter((f) => f.type === 'ridge');
  const waters = replay.features.filter((f) => f.type === 'water'); layShores(replay);
  const moles = naval ? [] : replay.features.filter((f) => f.type === 'wall' && /\bdike\b/i.test(f.label || '')); // a stone dike thrown across the water
  const ditches = naval ? [] : replay.features.filter((f) => f.type === 'front' && f.ditch);
  const dry = naval ? [] : replay.features.filter((f) => f.type === 'river' && f.dry), river = riverField(replay, naval);
  const lands = replay.features.filter((f) => f.type === 'land'), city = naval ? null : landWorks(replay, battle);
  const bank = (h, t) => { if (t < -0.022) return h; const k = Math.min(1, (t + 0.022) / 0.034); return Math.min(h, h + (-0.01 - h) * k * k * (3 - 2 * k)); };
  return (x, y) => {
    if (naval) {
      // Shores rise from the sea bed through a beach to low hills; the coast wanders a little.
      let t = -1;
      for (const l of lands) t = Math.max(t, shoreDist(l, x, y));
      if (t > -0.05) for (const w of waters) t = Math.min(t, -shoreDist(w, x, y)); // bays and straits cut into the coast
      t += fbm(x * 9 + 3, y * 9 + 5) * 0.022;
      if (t < 0) return Math.max(-0.006, -0.002 + t * 0.16) * R;
      const k = Math.min(1, t / 0.2);
      return (-0.002 + Math.min(0.007, t * 0.2) + (0.006 + Math.abs(fbm(x * 6, y * 6)) * 0.05 + Math.abs(fbm(x * 17, y * 17)) * 0.012) * k * k * (3 - 2 * k)) * R;
    }
    // Gentle rolling ground kept above the water plane; only mapped water and rivers dip below it.
    let h = 0.009 + fbm(x * 3.2 + 7, y * 3.2 + 3) * 0.006 + fbm(x * 11, y * 11) * 0.0015;
    for (const hl of hills) {
      const d2 = ((x - hl.c[0]) ** 2 + (y - hl.c[1]) ** 2) / (hl.r * hl.r);
      h += 0.07 * Math.exp(-d2 * 1.8);
    }
    for (const r of ridges) {
      const d = distToPolyline(x, y, r.points);
      if (!r.rock) { h += 0.045 * Math.exp(-((d / 0.11) ** 2)); continue; }
      // Bare rock: a mountain with spurs and gullies, or the low broken edge of a lava field.
      const lava = r.rock === 'lava', w = (lava ? 0.13 : 0.15) * (1 + fbm(x * 7 + 1, y * 7 + 2) * 0.7), k = Math.exp(-((d / w) ** (lava ? 6 : 2.4)));
      h += k * (lava ? 0.016 + Math.abs(fbm(x * 21, y * 21)) * 0.02 : (0.125 + fbm(x * 6 + 4, y * 6) * 0.06 - Math.abs(fbm(x * 15 + 2, y * 15 + 9)) * 0.06) * (r.high || 1));
    }
    for (const w of waters) h = bank(h, lakeEdge(w, x, y)); // a bank, not a cliff
    for (const rv of dry) { const d = distToPolyline(x, y, rv.points); if (d < 0.05) h = Math.max(Math.min(h, -0.002), h - 0.018 * (1 - d / 0.05) ** 2); }
    if (river) {
      // The bed, then a bank that steepens into a valley side where the river cuts high ground.
      const t = river.edge(x, y);
      if (t >= 0) h = Math.min(h, WATER - 0.0062 * (1 - Math.exp(-t / 0.006)));
      else if (t > -0.16) { const c = WATER - 0.38 * t + 3 * t * t, k = Math.max(0, 1 - Math.abs(h - c) / 0.006); h = Math.min(h, c) - k * k * 0.0015 * Math.min(1, -t / 0.02); }
    }
    for (const f of ditches) { // a dug trench, the earth heaped on the defenders' side
      const [d, sd] = sideDist(x, y, f.points);
      if (d < 0.05) { const k = Math.min(1, Math.max(0, (0.021 - d) / 0.011)); h = h * (1 - k) + (h - 0.021) * k; if (sd < 0) h += 0.009 * Math.exp(-(((d - 0.031) / 0.009) ** 2)); }
    }
    for (const m of moles) { const d = distToPolyline(x, y, m.points) + fbm(x * 40, y * 40) * 0.004; if (d < 0.12) h = Math.max(h, 0.0035 - 0.5 * Math.max(0, d - 0.085)); }
    if (city && !(city.breach && city.along(x, y) < city.breach.fill)) { // the moat
      const d = distToPolyline(x, y, city.line) * BOARD_M, e = city.moat.W / 2; if (d < e - 0.2) { const k = Math.min(1, (e - 0.2 - d) / 1.6); h = Math.max(h - ((city.moat.depth * 0.0037) / R) * k, Math.min(h, 0.0008)); }
    }
    return h * R;
  };
}

/** Painted ground texture (1024², north at the top). */
export function paintBoard(replay, battle, size = 1024) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const P = (x, y) => [((x + 1) / 2) * size, ((1 - y) / 2) * size];
  const { arid, winter, dormant, steppe } = boardClimate(battle);
  const naval = battle.type === 'naval';
  const hexMix = (a, b, t) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')}`;
  const base = winter ? '#d6dbe0' : steppe ? '#9c8a56' : arid > 0.5 ? '#b09667' : arid > 0.25 ? '#8a8350' : hexMix('#566a33', '#625f3b', dormant);
  const field = winter ? ['#c9cfd6', '#e3e6ea'] : arid > 0.5 ? ['#a88d5c', '#bba373'] : ['#62773a', '#6f7f3c', '#7d8443', '#4d6230', '#857a45'].map((c, i) => hexMix(c, ['#6d683f', '#77693f', '#80744f', '#57603a', '#66543c'][i], dormant)); // straw, stubble, winter corn, plough
  const sea = ['#163a52', '#1f4c66'];

  const fillArea = (f, style) => {
    g.fillStyle = style;
    g.beginPath();
    if (f.poly) f.poly.forEach(([x, y], i) => { const [px, py] = P(x, y); if (i) g.lineTo(px, py); else g.moveTo(px, py); });
    else { const [px, py] = P(f.at[0], f.at[1]); g.arc(px, py, ((f.r || 0.15) / 2) * size, 0, Math.PI * 2); }
    g.closePath();
    g.fill();
  };

  // Base ground or sea.
  g.fillStyle = naval ? sea[0] : base;
  g.fillRect(0, 0, size, size);
  let seed = 1;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  if (naval) {
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = `rgba(${150 + rnd() * 60},${190 + rnd() * 40},${220},${0.03 + rnd() * 0.05})`;
      const x = rnd() * size, y = rnd() * size;
      g.fillRect(x, y, 6 + rnd() * 22, 1.5);
    }
    for (const f of replay.features.filter((f2) => f2.type === 'land')) {
      // Sand along the shore, then scrub and grass inland.
      const dry = arid > 0.4, tones = dry ? ['#93805a', '#a8946a', '#857449', '#7d7a4c'] : ['#56663a', '#67733f', '#4b5a33', '#7a7a4a', '#6a6a45'];
      g.save(); g.lineJoin = 'round'; g.strokeStyle = '#8f8262'; g.lineWidth = size * 0.034; fillArea(f, dry ? '#9c875c' : '#5e6b3a'); g.stroke(); g.restore();
      for (let i = 0; i < 9000; i++) { const x = rnd() * 2 - 1, y = rnd() * 2 - 1, s = 2 + rnd() * rnd() * 22; if (shoreDist(f, x, y) < 0.03 + s * 0.0012) continue; const [px, py] = P(x, y); g.globalAlpha = 0.1 + rnd() * 0.22; g.fillStyle = tones[Math.floor(rnd() * tones.length)]; g.beginPath(); g.ellipse(px, py, s, s * (0.35 + rnd() * 0.5), rnd() * 3, 0, 7); g.fill(); }
      g.globalAlpha = 1;
    }
    for (const f of replay.features.filter((f2) => f2.type === 'water')) { g.save(); g.lineJoin = 'round'; g.strokeStyle = '#8f8262'; g.lineWidth = size * 0.034; fillArea(f, '#8f8262'); g.stroke(); fillArea(f, sea[0]); g.restore(); } // the bed of the bays, with their beaches
    for (const f of replay.features.filter((f2) => f2.type === 'water')) fillArea(f, sea[0]);
  } else {
    // After the Roman era: open fields in furlongs, each a block of long, narrow strips at its own
    // angle (the medieval and early-modern pattern); before it, open ground with faint patches.
    const fields = battle.year > 900 && !winter;
    g.filter = 'blur(0.6px)';
    if (fields) {
      const blocks = 70;
      for (let k = 0; k < blocks; k++) {
        const cx = rnd() * size, cy = rnd() * size;
        const bw = size * (0.05 + rnd() * 0.07), bh = size * (0.04 + rnd() * 0.06);
        const strips = 4 + Math.floor(rnd() * 7);
        g.save();
        g.translate(cx, cy);
        g.rotate(rnd() * Math.PI);
        for (let s2 = 0; s2 < strips; s2++) {
          if (rnd() < 0.18) continue;
          g.globalAlpha = 0.22 + rnd() * 0.3;
          g.fillStyle = field[Math.floor(rnd() * field.length)];
          const sw = bw / strips;
          g.fillRect(-bw / 2 + s2 * sw, -bh / 2 + (rnd() - 0.5) * bh * 0.15, sw * (0.82 + rnd() * 0.16), bh * (0.85 + rnd() * 0.3));
        }
        g.restore();
      }
    } else {
      for (let k = 0; k < 160; k++) {
        g.globalAlpha = 0.08 + rnd() * 0.12;
        g.fillStyle = field[Math.floor(rnd() * field.length)];
        g.beginPath();
        g.ellipse(rnd() * size, rnd() * size, size * (0.02 + rnd() * 0.06), size * (0.015 + rnd() * 0.04), rnd() * Math.PI, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.filter = 'none';
    g.globalAlpha = 1;
    // Grain and tufts.
    for (let i = 0; i < 9000; i++) {
      const v = rnd();
      g.fillStyle = v < 0.5 ? `rgba(0,0,0,${0.03 + rnd() * 0.05})` : `rgba(255,255,230,${0.02 + rnd() * 0.04})`;
      g.fillRect(rnd() * size, rnd() * size, 1 + rnd() * 3, 1 + rnd() * 3);
    }
  }

  for (const f of replay.features) {
    if (f.type === 'marsh') {
      fillArea(f, winter ? 'rgba(170,185,190,0.85)' : arid > 0.5 ? 'rgba(190,176,148,0.9)' : 'rgba(78,92,58,0.9)');
      for (let i = 0; i < 260; i++) {
        const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * (f.r || 0.2);
        const cx = f.at ? f.at[0] + Math.cos(a) * rr : 0, cy = f.at ? f.at[1] + Math.sin(a) * rr : 0;
        if (!f.at || arid > 0.5) continue; // desert: a dry salt pan, no pools or reeds
        const [px, py] = P(cx, cy);
        g.fillStyle = rnd() < 0.5 ? 'rgba(70,110,130,0.55)' : 'rgba(120,130,70,0.6)';
        g.fillRect(px, py, 4 + rnd() * 9, 1.5);
      }
    } else if (f.type === 'water') {
      // The bed: sand and mud, dark with depth; the water itself lies over it. A soft strip of beach round it.
      const was = g.filter; g.filter = `blur(${(size * 0.008).toFixed(1)}px)`; fillArea(f, winter ? '#b9bec0' : arid > 0.4 ? '#b59e70' : '#85795a'); g.lineJoin = 'round'; g.strokeStyle = g.fillStyle; g.lineWidth = size * 0.022; if (f.poly) g.stroke(); g.filter = was;
    } else if (f.type === 'woods') {
      // The floor of the wood: leaf litter that thins out into the field, not a hard-edged disc.
      const was = g.filter; g.filter = `blur(${(size * 0.014).toFixed(1)}px)`;
      fillArea(f, winter ? '#a7afb0' : 'rgba(62,68,38,0.85)');
      g.filter = was;
    } else if (f.type === 'ridge' && f.rock && !naval) { // bare rock, thinning out into the sand
      const pts = f.points.slice(1).flatMap((b, i) => { const a = f.points[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.03); return Array.from({ length: n }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); });
      let sd = 977 + f.points.length * 31; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }; const lava = f.rock === 'lava', wasF = g.filter; g.save();
      for (const [n, w, blur, a] of [[1, 0.2, 0.02, 0.6], [5, 0.12, 0.007, 0.32], [16, 0.045, 0.002, 0.3]]) {
        g.filter = `blur(${(size * blur * 0.5).toFixed(1)}px)`;
        for (const q of pts) for (let i = 0; i < n; i++) {
          const an = rnd() * 6.283, d = Math.sqrt(rnd()) * (n > 1 ? 0.13 : 0), [px, py] = P(q[0] + Math.cos(an) * d, q[1] + Math.sin(an) * d), v = rnd();
          g.fillStyle = lava ? `rgba(${38 + v * 34 | 0},${32 + v * 27 | 0},${29 + v * 22 | 0},${a})` : `rgba(${98 + v * 58 | 0},${66 + v * 42 | 0},${46 + v * 32 | 0},${a})`;
          g.beginPath(); g.ellipse(px, py, size * w * 0.5 * (0.6 + rnd() * 0.6), size * w * 0.5 * (0.35 + rnd() * 0.4), an, 0, 6.283); g.fill();
        }
      }
      g.restore(); g.filter = wasF;
    } else if (f.type === 'hill' && !naval) {
      fillArea(f, winter ? 'rgba(255,255,255,0.15)' : 'rgba(120,96,58,0.18)');
    }
  }
  const river = riverField(replay, naval);
  if (!naval) paintTowns(g, P, size, replay, battle);
  const stroke = (pts, color, w, dash) => {
    g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round';
    g.setLineDash(dash || []);
    g.beginPath();
    pts.forEach(([x, y], i) => { const [px, py] = P(x, y); if (i) g.lineTo(px, py); else g.moveTo(px, py); });
    g.stroke();
    g.setLineDash([]);
  };
  for (const f of replay.features) {
    if (f.type === 'river' && !naval) {
      // Damp grass, then gravel and mud at the water's edge, then the bed.
      const w = (river?.broad.has(f) ? FLEET_RIVER : f.half) * size, was = g.filter;
      g.filter = `blur(${(size * 0.006).toFixed(1)}px)`;
      if (f.dry) { stroke(f.points, winter ? 'rgba(150,146,138,0.6)' : 'rgba(112,98,66,0.7)', size * 0.02); g.filter = was; continue; }
      if (!winter) stroke(f.points, arid > 0.3 ? 'rgba(74,92,42,0.6)' : 'rgba(58,74,32,0.55)', w + size * 0.045);
      g.filter = `blur(${(size * 0.0022).toFixed(1)}px)`;
      stroke(f.points, winter ? '#a9aaa6' : arid > 0.4 ? '#9c875c' : '#776b4c', w + size * 0.011);
      stroke(f.points, '#4a4433', w * 0.7);
      g.filter = was;
    }
    if (f.type === 'road') { stroke(f.points, 'rgba(70,55,35,0.6)', 9); stroke(f.points, winter ? '#b8b2a4' : '#a88f63', 5); }
    if (f.type === 'wall' && !isBridge(f) && fieldWork(f)) stroke(f.points, 'rgba(92,76,50,0.55)', 12);
    else if (f.type === 'wall' && !isBridge(f)) { stroke(f.points, '#55504a', 9); stroke(f.points, '#b9b2a4', 5); }
  }
  // A trench dug across the plain: dark cut earth in the ditch, fresh spoil thrown up behind it.
  if (!naval) for (const f of replay.features.filter((f2) => f2.type === 'front' && f2.ditch)) {
    const was = g.filter;
    g.filter = `blur(${(size * 0.004).toFixed(1)}px)`; stroke(f.points, 'rgba(132,96,58,0.55)', size * 0.042);
    g.filter = `blur(${(size * 0.0015).toFixed(1)}px)`; stroke(f.points, 'rgba(58,38,22,0.8)', size * 0.014); g.filter = was;
  }
  // Trench lines along the recorded front (Western Front, Italy, El Alamein): a fire trench for each
  // side, zig-zagged in traverses, with a spoil parapet in front.
  const trenchWar = !naval && ((battle.year >= 1914 && battle.year <= 1918) || /alamein/.test(battle.id || ''));
  if (trenchWar) {
    for (const f of replay.features.filter((f2) => f2.type === 'front')) {
      for (const side of [-1, 1]) {
        const pts = [];
        for (let i = 0; i < f.points.length - 1; i++) {
          const [x0, y0] = f.points[i], [x1, y1] = f.points[i + 1];
          const L = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / L, ny = (x1 - x0) / L;
          const n = Math.max(2, Math.round(L / 0.014));
          for (let k = 0; k < n; k++) {
            const t = k / n, zz = (k % 2 ? 1 : -1) * 0.005;
            pts.push([x0 + (x1 - x0) * t + nx * (side * 0.04 + zz), y0 + (y1 - y0) * t + ny * (side * 0.04 + zz)]);
          }
        }
        stroke(pts, winter ? 'rgba(235,238,240,0.9)' : 'rgba(150,128,96,0.85)', 6);
        stroke(pts, 'rgba(40,30,22,0.95)', 2.6);
      }
    }
  }
  // Wrecked towns (Stalingrad, Verdun's villages): rubble fields of broken brick and stone.
  if (!naval && /stalingrad|verdun/.test(battle.id || '')) {
    for (const f of replay.features.filter((f2) => f2.type === 'town' || (f2.type === 'fort' && !/^fort\b/i.test(f2.label || '')))) {
      const [cx, cy] = P(f.at[0], f.at[1]);
      const rr = size * (f.type === 'fort' ? 0.07 : 0.035);
      for (let i = 0; i < 1400; i++) {
        const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * rr;
        const v = rnd();
        g.fillStyle = v < 0.35 ? `rgba(120,70,52,${0.5 + rnd() * 0.4})` : v < 0.8 ? `rgba(${110 + rnd() * 60},${105 + rnd() * 55},${95 + rnd() * 50},0.8)` : 'rgba(30,26,22,0.8)';
        g.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1 + rnd() * 3, 1 + rnd() * 3);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Scatter points inside an area feature (deterministic). */
export function scatterIn(f, count, seed0 = 7) {
  let seed = seed0;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const out = [];
  let box;
  if (f.poly) {
    const xs = f.poly.map((p) => p[0]), ys = f.poly.map((p) => p[1]);
    box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  } else {
    const r = f.r || 0.15;
    box = [f.at[0] - r, f.at[1] - r, f.at[0] + r, f.at[1] + r];
  }
  let guard = 0;
  while (out.length < count && guard++ < count * 20) {
    const x = box[0] + rnd() * (box[2] - box[0]);
    const y = box[1] + rnd() * (box[3] - box[1]);
    if (Math.abs(x) > 0.99 || Math.abs(y) > 0.99) continue;
    if (inArea(f, x, y)) out.push([x, y, rnd()]);
  }
  return out;
}

export function areaOf(f) {
  if (!f.poly) return Math.PI * (f.r || 0.15) ** 2;
  let a = 0;
  for (let i = 0, j = f.poly.length - 1; i < f.poly.length; j = i++) a += (f.poly[j][0] + f.poly[i][0]) * (f.poly[j][1] - f.poly[i][1]);
  return Math.abs(a / 2);
}
