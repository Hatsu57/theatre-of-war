/**
 * Siege scenery for the ground view, built at real scale (metres) on the real terrain:
 * the city's curtain walls with towers or bastions, the town inside them, the besiegers'
 * camp and siege lines outside, and both armies in their period kit.
 *
 * Wall traces: Constantinople follows the line of the Theodosian land walls (gate positions)
 * and the Golden Horn and Marmara shores; the other cities use a ring of the historic walled
 * area's approximate size around the old centre. Camp bearings follow the usual accounts of
 * where the besiegers lay. All of this is an illustration of the setting, not a survey.
 */
import * as THREE from 'three';
import { kitFor, nationOf } from '../diorama/kits.js';
import { buildArmy } from './army.js';
import { planTown, buildTown } from './town.js';
import { Works, offsetLine, stations } from './fortifications.js';
import { Solids, surfaceOf } from './solids.js';
import { Camp } from './camp.js';
import { bastionWorks, evened } from './fortress.js';
import { rampartMaterial } from './wallPbr.js';
import { recordedWeather, fieldOf } from '../../utils/weather.js';
import { cloister, market } from '../landmarks/cities.js';
import { hagiaSophia, stStephens, cathedral, basilica, castle, stAngelo, mosque, haram, sepulchre, russian } from '../landmarks/monuments.js';
import { clanQuarter } from '../landmarks/arabia.js';
import { damascusCathedral, holySepulchre637, templeMountRuins } from '../landmarks/lateRoman.js';
import { landmarkMaterial } from '../landmarks/mason.js';
import { placeBuilding } from '../landmarks/place.js';
import { LAND_WALL, MARMARA, HORN } from './seaWalls.js';
import { byzantineCity, ottomanSiege1453 } from './constantinople.js';
import { ottomanTroops, defenders1453 } from '../diorama/troops.js';

/** Points every few dozen metres along a closed outline, its corners eased. */
const curve = (P, n = 3) => P.flatMap((p, i) => { const q = P[(i + 1) % P.length]; return Array.from({ length: n }, (_, k) => [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]); });
const stalls = (at, b = 90) => ({ build: (k) => market(k, 6, 3), at, b, r: 22, rise: 1, plinth: false });
// What stood round the great buildings, on its known site: the old Hofburg and the Minorites' church in Vienna,
// the hospitals of the Knights, the Pillars' Khan at Acre (1784), Orléans' Châtelet at the bridge, the palace on the Cité.
const HOFBURG = { build: (k) => castle(k, { w: 54, d: 48, h: 15, towers: 'square', tr: 5, th: 22, keep: null, ranges: 12, roofs: true, col: '#cdc3ad' }), at: [16.3655, 48.2069], b: 200, r: 46 };
const MINORITES = { build: (k) => basilica(k, { L: 52, w: 14, h: 18, towers: 1, th: 38, cap: 'spire', roof: '#565c62', roofMat: 4 }), at: [16.3636, 48.2094], b: 110, r: 36 };
const KNIGHTS = { build: (k) => cloister(k, { w: 50, d: 46, h: 11, col: '#c4ab78' }), at: [28.2273, 36.4448], b: 270, r: 38 };
const BYZ = (y) => ({ centre: [28.955, 41.015], trace: [...LAND_WALL, ...MARMARA, ...HORN], land: LAND_WALL.length, theodosian: true, defender: y === 1204 ? 'B' : 'A', camp: 270,
  marks: [{ build: hagiaSophia, at: [28.9801, 41.0086], b: 123, r: 84 }] });

/** Per-battle setting. r: walled radius (m); camp: compass bearing of the besiegers' camp; defender: belligerent side holding the walls. */
const SITES = {
  'constantinople-626': BYZ(626), 'constantinople-674': BYZ(674), 'constantinople-717': BYZ(717), 'constantinople-1204': BYZ(1204), 'constantinople-1453': BYZ(1453),
  'vienna-1529': { centre: [16.3725, 48.2085], r: 720, camp: 150, defender: 'A', marks: [{ build: stStephens, at: [16.3731, 48.2084], b: 123, r: 68 }, HOFBURG, MINORITES, stalls([16.3702, 48.2096])] },
  'vienna-1683': { centre: [16.3725, 48.2085], r: 820, bastions: 12, camp: 250, defender: 'A', marks: [{ build: stStephens, at: [16.3731, 48.2084], b: 123, r: 68 }, HOFBURG, MINORITES, stalls([16.3702, 48.2096])] },
  'rhodes-1480': { centre: [28.2255, 36.4445], r: 470, camp: 200, defender: 'A', marks: [{ build: (k) => castle(k, { w: 80, d: 75, h: 17, towers: 'square', tr: 6, th: 23, keep: null, ranges: 11, col: '#c4ab78', chapel: true }), at: [28.2241, 36.4457], b: 10, r: 62 }, KNIGHTS, stalls([28.2262, 36.4432])] },
  'rhodes-1522': { centre: [28.2255, 36.4445], r: 470, camp: 200, defender: 'B', marks: [{ build: (k) => castle(k, { w: 80, d: 75, h: 17, towers: 'square', tr: 6, th: 23, keep: null, ranges: 11, col: '#c4ab78', chapel: true }), at: [28.2241, 36.4457], b: 10, r: 62 }, KNIGHTS, stalls([28.2262, 36.4432])] },
  'malta-1565': { centre: [14.5205, 35.8893], r: 300, camp: 200, defender: 'A', marks: [{ build: stAngelo, plinth: false, at: [14.5185, 35.8918], b: 200, r: 62 }, { build: (k) => cloister(k, { w: 42, d: 38, h: 9, col: '#d3bd8d' }), at: [14.5222, 35.8878], b: 90, r: 30 }, stalls([14.5205, 35.8890])] },
  'orleans-1429': { centre: [1.9080, 47.9015], r: 430, camp: 270, defender: 'A', marks: [{ build: (k) => cathedral(k, { L: 104, w: 13, h: 29, towers: 40, fleche: 0 }), at: [1.9101, 47.9018], b: 95, r: 64 }, { build: (k) => castle(k, { w: 40, d: 34, h: 12, tr: 4.5, th: 19, keep: null, ranges: 8, roofs: true, col: '#c6bba2' }), at: [1.9045, 47.8995], b: 180, r: 34 }, stalls([1.9060, 47.9022])] },
  'paris-885': { centre: [2.3476, 48.8547], r: 260, camp: 0, defender: 'A', marks: [{ build: (k) => basilica(k, { L: 68, w: 13, h: 17, towers: 0, porch: true }), at: [2.3486, 48.8531], b: 100, r: 46 }, { build: (k) => castle(k, { w: 56, d: 48, h: 10, towers: 'square', tr: 5, th: 16, keep: null, ranges: 9, col: '#bfb196' }), at: [2.3458, 48.8556], b: 300, r: 42 }] },
  'belgrade-1456': { centre: [20.4505, 44.8230], r: 400, camp: 150, defender: 'A', marks: [{ build: (k) => castle(k, { w: 74, d: 66, h: 14, towers: 'square', tr: 5.5, th: 22, keep: [15, 32, 12, 8], ranges: 10, roofs: true, mid: true }), at: [20.4500, 44.8235], b: 150, r: 60 }] },
  'belgrade-1717': { centre: [20.4505, 44.8230], r: 420, camp: 140, defender: 'B', marks: [{ build: (k) => castle(k, { w: 74, d: 66, h: 14, towers: 'square', tr: 5.5, th: 22, keep: [15, 32, 12, 8], ranges: 10, roofs: true, mid: true }), at: [20.4500, 44.8235], b: 150, r: 60 }] },
  'candia-1669': { centre: [25.1350, 35.3390], r: 720, camp: 180, defender: 'B', marks: [{ build: (k) => basilica(k, { L: 48, w: 12, h: 14, towers: 1, th: 30, porch: true, col: '#cdb98f' }), at: [25.1340, 35.3393], b: 95, r: 36 }, { build: (k) => basilica(k, { L: 40, w: 10, h: 13, towers: 1, th: 26, col: '#cdb98f' }), at: [25.1347, 35.3403], b: 90, r: 30 }, stalls([25.1332, 35.3388])] },
  'szigetvar-1566': { centre: [17.8030, 46.0480], r: 260, camp: 300, defender: 'B', marks: [{ build: (k) => castle(k, { w: 90, d: 64, h: 9, tr: 9, th: 12, keep: [11, 26, -20, 6], ranges: 10, brick: true, col: '#b98f7c', roofs: false }), at: [17.8030, 46.0480], b: 180, r: 66 }] },
  'acre-1191': { centre: [35.0690, 32.9230], r: 380, camp: 70, defender: 'B', marks: [{ build: (k) => castle(k, { w: 72, d: 62, h: 16, towers: 'square', tr: 7, th: 25, keep: null, ranges: 12, gate: 'square', col: '#cbb68c' }), at: [35.0700, 32.9245], b: 0, r: 58 }, { build: (k) => cloister(k, { w: 46, d: 40, h: 11, col: '#cbb68c' }), at: [35.0692, 32.9215], b: 200, r: 34 }, stalls([35.0695, 32.9230])] },
  'acre-1291': { centre: [35.0700, 32.9235], r: 420, camp: 60, defender: 'B', marks: [{ build: (k) => castle(k, { w: 72, d: 62, h: 16, towers: 'square', tr: 7, th: 25, keep: null, ranges: 12, gate: 'square', col: '#cbb68c' }), at: [35.0700, 32.9245], b: 0, r: 58 }, { build: (k) => cloister(k, { w: 46, d: 40, h: 11, col: '#cbb68c' }), at: [35.0692, 32.9215], b: 200, r: 34 }, stalls([35.0695, 32.9230])] },
  'acre-1799': { centre: [35.0690, 32.9230], r: 380, curtain: 10.5, camp: 80, defender: 'A', marks: [{ build: (k) => mosque(k, { r: 9, minarets: 1, mh: 42 }), at: [35.0705, 32.9235], b: 180, r: 42 }, { build: (k) => cloister(k, { w: 56, d: 44, h: 11, col: '#cbb68c' }), at: [35.0697, 32.9205], b: 200, r: 38 }, stalls([35.0690, 32.9226])] },
  'jerusalem-1099': { centre: [35.2330, 31.7780], r: 480, camp: 330, defender: 'B', marks: [{ build: haram, floors: [[-154, 130, -255, 215, -3], [-65, 65, -77.5, 77.5, 0]], rise: 25, plinth: false, at: [35.2354, 31.7780], b: 0, r: 175, rect: [165, 250] }, { build: sepulchre, at: [35.2296, 31.7785], b: 90, r: 52 }, { build: (k) => castle(k, { w: 74, d: 40, h: 12, towers: 'square', tr: 7, th: 20, keep: null, gate: 'square', ranges: 0, col: '#cbb68c' }), at: [35.2280, 31.7761], b: 90, r: 50 }, stalls([35.2318, 31.7768], 10)] },
  'antioch-1098': { centre: [36.1650, 36.2050], r: 1200, camp: 300, defender: 'B', marks: [{ build: (k) => castle(k, { w: 70, d: 44, h: 11, tr: 5, th: 17, keep: [12, 20, 10, 4], ranges: 0 }), at: [36.1750, 36.1985], crest: 420, rise: 14, b: 300, r: 54 }] },
  // Damascus: the Roman wall with its seven gates, 1,500 by 800 metres. No engine is recorded, nor at Jerusalem.
  'damascus-635': { centre: [36.3095, 33.5108], r: 620, trace: curve([[36.3017, 33.5082], [36.3036, 33.5071], [36.3062, 33.5058], [36.3098, 33.5056], [36.3135, 33.5061], [36.3164, 33.5072], [36.3179, 33.5095], [36.3176, 33.5118], [36.3154, 33.5137], [36.3125, 33.5143], [36.3090, 33.5147], [36.3055, 33.5146], [36.3022, 33.5139], [36.3008, 33.5112]]),
    gates: [[36.3179, 33.5095], [36.3154, 33.5137], [36.3112, 33.5145], [36.3045, 33.5145], [36.3026, 33.5077], [36.3062, 33.5058], [36.3164, 33.5072]], camp: 100, defender: 'B', engines: 0, marks: [{ build: damascusCathedral, at: [36.3065, 33.5117], b: 90, r: 94, plinth: false }, stalls([36.3100, 33.5092])] },
  'jerusalem-637': { centre: [35.2330, 31.7780], r: 480, camp: 330, defender: 'B', engines: 0, marks: [{ build: templeMountRuins, floors: [[-154, 130, -255, 215, -3]], rise: 25, plinth: false, at: [35.2354, 31.7780], b: 0, r: 175, rect: [165, 250] }, { build: holySepulchre637, at: [35.2292, 31.7785], b: 270, r: 78 }, stalls([35.2318, 31.7768], 10)] },
  // Ta'if: a small walled town of tower houses in its gardens. One stone-thrower is recorded, and a siege of two to four weeks.
  'taif-630': { centre: [40.4125, 21.2705], r: 230, curtain: 7, camp: 200, defender: 'B', engines: 1, tents: 380, marks: [{ build: clanQuarter, plinth: false, at: [40.4125, 21.2705], b: 20, r: 40 }] },
  'smolensk-1812': { centre: [32.0505, 54.7828], r: 900, curtain: 13, brick: true, camp: 220, defender: 'B', marks: [{ build: (k) => russian(k, { w: 40, d: 52, h: 37, r: 5.4, col: '#9db3a0', gold: true }), at: [32.0560, 54.7884], b: 90, r: 48 }, stalls([32.0525, 54.7850])] },
};

export function siegeFor(battle) {
  const s = SITES[battle?.id];
  return s || null;
}

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function inside(poly, x, z) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}
function segDist(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - a[0] - t * dx, pz - a[1] - t * dz);
}

const unitBox = () => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);

/**
 * Instanced meshes from a list of { p:[x,y,z], s:[sx,sy,sz], r:yaw, c:color }, split into square cells
 * of CELL metres with real bounding spheres. The renderer then skips every cell outside the view in
 * each pass (the frame, the shadow map, the ambient-occlusion normals), and `update()` below hides
 * cells by distance. kind: 'static' (buildings, walls, tents), 'detail' (small parts: merlons,
 * screens), 'troops'. lod: { geo, dist } swaps in a lighter geometry for cells farther than dist.
 */
const CELL = 320;
function instanced(geo, mat, list, { shadow = true, kind = 'static', lod = null } = {}) {
  const grp = new THREE.Group();
  if (!list.length) return grp;
  const cells = new Map();
  for (const it of list) {
    const k = `${Math.floor(it.p[0] / CELL)},${Math.floor(it.p[2] / CELL)}`;
    let c = cells.get(k);
    if (!c) cells.set(k, (c = []));
    c.push(it);
  }
  const o = new THREE.Object3D();
  const col = new THREE.Color();
  const make = (g, items) => {
    const m = new THREE.InstancedMesh(g, mat, items.length);
    items.forEach((it, i) => {
      o.position.set(it.p[0], it.p[1], it.p[2]);
      o.rotation.set(0, it.r || 0, 0);
      o.scale.set(...(it.s || [1, 1, 1]));
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      if (it.c) m.setColorAt(i, col.set(it.c));
    });
    m.castShadow = shadow; m.receiveShadow = true;
    m.computeBoundingSphere();
    m.frustumCulled = true;
    m.raycast = () => {};
    return m;
  };
  for (const items of cells.values()) {
    const hi = make(geo, items);
    grp.add(hi);
    let lo = null;
    if (lod) { lo = make(lod.geo, items); lo.visible = false; grp.add(lo); }
    const bs = hi.boundingSphere;
    hi.userData.chunk = { hi, lo, x: bs.center.x, z: bs.center.z, r: bs.radius, kind, lodDist: lod ? lod.dist : Infinity };
  }
  return grp;
}

// Draw distances by kind, capped by the Object range setting: a soldier 1.2 km away is under a pixel tall.
const KIND_MAX = { static: Infinity, detail: 1800, troops: 1200 };

const yawAlong = (dx, dz) => Math.atan2(-dz, dx); // box x-axis along (dx,dz)
const yawFacing = (nx, nz) => Math.atan2(nx, nz); // figure +z toward (nx,nz)

export function buildSiege(g, battle, { isMobile, time = { value: 0 }, textureSize = 2048, aniso = 8, scope = 'ground', sun = new THREE.Vector3(0.5, 0.7, 0.4), sunI = 1 }) {
  const site = siegeFor(battle);
  if (!site) return null;
  const year = battle.year;
  const rand = rng(battle.id.length * 7919 + year);
  const cosLat = Math.cos(THREE.MathUtils.degToRad(g.meta.lat));
  const toXZ = ([lon, lat]) => [(lon - g.meta.lon) * 111320 * cosLat, -(lat - g.meta.lat) * 110574];
  const land = (x, z) => g.elevation(x, z) >= 1.2;
  const H = (x, z) => g.height(x, z);
  const lim = g.hiHalf * 0.97;
  const group = new THREE.Group();
  group.name = 'siege';
  const disposables = [];
  const keep = (...xs) => { disposables.push(...xs); return xs[0]; };
  const solids = g.solids = new Solids(); // what stops the observer
  const sets = [];                                      // what is drawn only where the eye looks (view.js)

  const [cx, cz] = toXZ(site.centre);
  // Bastioned works follow a slope but not broken ground. Towns on steep ground, and those whose
  // walls were still plain curtains with towers (Smolensk's of 1596-1602, Acre's before 1799), get a wall
  // that follows the ground.
  const ringPts = [];
  for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2, x = cx + Math.cos(a) * site.r, z = cz + Math.sin(a) * site.r; if (land(x, z)) ringPts.push([x, z]); }
  const bastion = year >= 1540 && !site.curtain && evened(ringPts, H).rough < 11;
  const theo = !!site.theodosian;
  try { if (localStorage.getItem('tow.debug')) window.__towSiege = { bastion, rough: evened(ringPts, H).rough, range: Math.max(...ringPts.map((p) => H(...p))) - Math.min(...ringPts.map((p) => H(...p))) }; } catch { /* storage blocked */ }

  // ---- Wall trace ----
  let trace;
  if (site.trace) trace = site.trace.map(toXZ);
  else {
    trace = [];
    const n = Math.max(28, Math.round(site.r / 22));
    const ph = rand() * 6.28;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = site.r * (1 + 0.1 * Math.sin(a * 3 + ph) + 0.05 * Math.sin(a * 7 + ph * 2));
      trace.push([cx + Math.cos(a) * rr, cz + Math.sin(a) * rr]);
    }
  }
  // Bastioned sites: the outer polygon of the works is a simplified version of the town's ring,
  // one corner per bastion (Vienna's ring in 1683 had about a dozen; accounts name 11 to 12), and the main line is the bastioned trace.
  let works = null;
  if (bastion && !theo) {
    const K = site.bastions || Math.max(5, Math.min(14, Math.round((2 * Math.PI * site.r) / 400)));
    const outer = [];
    for (let i = 0; i < K; i++) {
      const a = (i / K) * Math.PI * 2 + 0.2;
      const rr = site.r * 1.08 * (1 + 0.05 * Math.sin(a * 2 + 1.3));
      let px = cx + Math.cos(a) * rr, pz = cz + Math.sin(a) * rr;
      for (let k = 0; k < 24 && !land(px, pz); k++) { px += (cx - px) * 0.06; pz += (cz - pz) * 0.06; }
      outer.push([px, pz]);
    }
    const mid = outer.map((p, i) => [(p[0] + outer[(i + 1) % K][0]) / 2 - cx, (p[1] + outer[(i + 1) % K][1]) / 2 - cz]), ca = THREE.MathUtils.degToRad(site.camp);
    works = bastionWorks(outer, H, { height: 9, style: site.centre[1] > 43 ? 'works' : 'south', palisade: (i) => !isMobile && (mid[i][0] * Math.sin(ca) - mid[i][1] * Math.cos(ca)) / Math.hypot(...mid[i]) > 0.3 });
    trace = works.scarp.map(([x, z]) => [x, z]);
    { const i = mid.reduce((b, m, k) => ((q) => (q(m) > q(mid[b]) ? k : b))((v) => (v[0] * Math.sin(ca) - v[1] * Math.cos(ca)) / Math.hypot(...v)), 0); if (window.__towSiege) window.__towSiege.fort = works.fronts[i]; }
  }
  // Pull points that fall in the water back onto the shore (sea walls stand at the water's edge).
  trace = trace.map(([x, z]) => {
    let px = x, pz = z;
    for (let k = 0; k < 24 && !land(px, pz); k++) { px += (cx - px) * 0.06; pz += (cz - pz) * 0.06; }
    return [px, pz, land(px, pz)];
  });
  const poly = trace.map(([x, z]) => [x, z]);
  const closed = true;

  // Outward normal at a trace point.
  const normalAt = (x, z, dx, dz) => {
    const l = Math.hypot(dx, dz) || 1;
    let nx = dz / l, nz = -dx / l;
    if (inside(poly, x + nx * 4, z + nz * 4)) { nx = -nx; nz = -nz; }
    return [nx, nz];
  };

  const campDir = [Math.sin(THREE.MathUtils.degToRad(site.camp)), -Math.cos(THREE.MathUtils.degToRad(site.camp))];

  // ---- Walls and towers ----
  const wallH = theo ? 12 : site.curtain || (bastion ? 9 : 10.5);
  // One material and one set of wall scans per site. Bastioned works have their own (fortress.js); everything else is laid by fortifications.js.
  const landmark = keep(landmarkMaterial({ set: 'theo', textureSize, scope, aniso }));
  landmark.userData.objRange = true;
  const W = new Works({ H, land, lim, solids, occ: g.occ, mat: landmark, keep, seed: battle.id.length * 31 + year });
  let walks = [], front = [], breach = null; // where defenders stand; points on the walls facing the camp: { x, z, nx, nz, top, tx, tz }
  const n = trace.length, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  if (works) {
    for (let i = 0; i < n; i++) {
      const a = trace[i], b = trace[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz); if (len < 1 || (!a[2] && !b[2])) continue;
      const [nx, nz] = normalAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, dx, dz), steps = Math.max(1, Math.ceil(len / 7)), pl = len / steps, tx = dx / len, tz = dz / len;
      for (let k = 0; k < steps; k++) { const x = a[0] + dx * ((k + 0.5) / steps), z = a[1] + dz * ((k + 0.5) / steps); if (Math.abs(x) > lim || Math.abs(z) > lim) continue; const b0 = works.post(x, z); walks.push({ x: x - nx * b0, z: z - nz * b0, nx, nz, top: works.top(x, z) + 0.72, len: pl, tx, tz, main: true }); if (nx * campDir[0] + nz * campDir[1] > 0.35) front.push({ x, z, nx, nz, top: works.top(x, z), tx, tz }); }
    }
  } else if (theo) {
    const L = poly.slice(0, site.land), mid = [(L[5][0] + L[6][0]) / 2, (L[5][1] + L[6][1]) / 2], d = [L[6][0] - L[5][0], L[6][1] - L[5][1]], dl = Math.hypot(...d), side = inside(poly, mid[0] + (d[1] / dl) * 9, mid[1] - (d[0] / dl) * 9) ? -1 : 1;
    const war = year === 1453, gate = (at, o) => { const [x, z] = toXZ(at); return { x, z, ...o }; };
    // Kaligaria; then Charisius, St Romanus, Rhesion, Pege and Xylokerkos on the great line.
    const G = [[28.9349, 41.02875], [28.9265, 41.0193], [28.92272, 41.01316], [28.92087, 41.0061], [28.92111, 40.9988]], gold = toXZ([28.92268, 40.9939]), golden = (x, z) => Math.hypot(x - gold[0], z - gold[1]) < 38;
    // The walls of Blachernae: a single line, higher and closer set with towers, on the slope down to the Horn.
    W.wall({ pts: L.slice(0, 4), side, style: 'theo', key: 'b', H: 13.5, T: 5, every: 43, tower: { w: 11, d: 9.5, h: 20.5, kinds: ['sq', 'hex', 'sq', 'round'], r: 5.4 }, gates: [gate([28.9399, 41.0358], { shut: war })], stairs: 2, main: true });
    // Theodosius' inner wall with its great towers.
    const inner = L.slice(3), og = G.map((q) => gate(q, { shut: war }));
    W.wall({ pts: inner, side, style: 'theo', H: 12, T: 5, every: 55, tower: { w: 10.6, d: 8.6, h: 18.6, kinds: ['sq', 'sq', 'sq', 'oct'] }, gates: G.map((q) => gate(q, {})), skip: golden, stairs: 2, main: true });
    // In 1453 the guns brought the outer wall down in the Lycus valley, and the defenders raised a stockade in the gap.
    const ly = war ? toXZ([28.9286, 41.0215]) : null; breach = ly;
    const outer = offsetLine(inner, 21, side); { const a = outer[0], b = outer[1], l = dist(a, b); outer[0] = [a[0] - ((b[0] - a[0]) / l) * 26, a[1] - ((b[1] - a[1]) / l) * 26]; }
    W.wall({ pts: outer, side, style: 'theo', key: 'o', H: 8.5, T: 2.2, every: 55, shift: 0.5, tower: { w: 5.6, d: 4.4, h: 12.6, r: 3.2, win: 1, side: 1, kinds: ['sq', 'round'] }, arches: true, gates: og, ruin: ly ? (x, z) => (Math.hypot(x - ly[0], z - ly[1]) < 46 ? 1 : 0) : null });
    // The moat, from the Gate of Charisius to short of the Marmara; the besiegers filled it before the breach.
    const st = (P) => stations(P, side, 8), moat = W.stretch(inner.slice(1), side, [40, 70], 90);
    if (moat) { W.moat({ st: st(moat), off: 43, W: 20, depth: 6.5, gates: war ? [] : og, fill: ly ? (x, z) => (Math.hypot(x - ly[0], z - ly[1]) < 66 ? 1 : 0) : null }); W.dug(moat, side, 42.6, 63.15); }
    // The sea walls: one line at the water's edge.
    W.wall({ pts: [L[L.length - 1], ...poly.slice(site.land), L[0]], side, style: 'theo', key: 's', H: 10, T: 3.4, every: 62, tower: { w: 8.4, d: 6, h: 14.5, win: 2, kinds: ['sq', 'sq', 'round'], r: 4.4 }, gates: [[28.9655, 41.0031], [28.9735, 41.0195], [28.9762, 41.0180], [28.9600, 41.0262]].map((q) => gate(q, { shut: war, reach: 90 })) });
    front = W.front; walks = W.walks;
    front.side = side; front.line = L;
  } else {
    const [mx, mz] = [(trace[0][0] + trace[1][0]) / 2, (trace[0][1] + trace[1][1]) / 2], d = [trace[1][0] - trace[0][0], trace[1][1] - trace[0][1]], dl = Math.hypot(...d), side = inside(poly, mx + (d[1] / dl) * 4, mz - (d[0] / dl) * 4) ? -1 : 1, lat = site.centre[1], cool = lat > 44, roof = cool && year < 1700 ? '#7c4a38' : null;
    // Gates: one towards the camp and two or three others.
    const gates = site.gates ? site.gates.map((q) => { const [x, z] = toXZ(q); return { x, z, shut: true, w: 3.4, h: 3.8, reach: 40 }; }) : [0, 0.27, 0.52, 0.76].map((f) => { const k = Math.floor((f + 0.02) * n) % n, a = trace[k], b = trace[(k + 1) % n]; return { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, shut: true, w: 3.4, h: 3.4 }; });
    W.wall({ pts: poly, side, closed: true, style: site.brick ? 'brick' : lat < 40 ? 'south' : 'stone', H: wallH, T: site.brick ? 5.2 : 3.4, every: 50, tower: { w: 8.6, d: 6.4, h: wallH + 6.5, r: 4.6, win: 2, side: 1, kinds: cool ? ['sq', 'round', 'round'] : ['sq', 'sq', 'round'], roof }, gates, stairs: 2, main: true });
    front = W.front.filter((f) => f.nx * campDir[0] + f.nz * campDir[1] > 0.35); walks = W.walks;
  }
  g.decks = [];
  let workFloor = null;
  if (works) {
    workFloor = surfaceOf(works.parts.map((p) => p.earth));
    trace.forEach((a, i) => { const b = trace[(i + 1) % n]; if (a[2] || b[2]) solids.sheet(a[0], a[1], b[0], b[1], 0.5, [H(a[0], a[1]) - 8, H(b[0], b[1]) - 8], [works.top(a[0], a[1]) - 0.6, works.top(b[0], b[1]) - 0.6]); });
    for (const q of works.sheets) solids.sheet(...q);
    // By front, so that what is behind the observer is not drawn.
    const turf = keep(rampartMaterial({ textureSize, aniso, scope, dry: site.centre[1] < 43 }));
    for (const p of works.parts) for (const [geo, mat] of [[p.masonry, landmark], [p.earth, turf]]) { const m = new THREE.Mesh(keep(geo), mat); m.castShadow = m.receiveShadow = true; group.add(m); }
  }
  const box = keep(unitBox());

  // ---- The town ----
  const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const south = site.centre[1] < 43.5;
  const flat = site.centre[1] < 36.6 && !theo;
  const marks = (site.marks || []).map((m) => ({ ...m, xz: toXZ(m.at) }));
  // A citadel on a ridge: the mapped spot is only near the crest of this terrain, so take the crest itself.
  for (const m of marks) if (m.crest) {
    const [ox, oz] = m.xz; let best = -1e9;
    for (let dx = -m.crest; dx <= m.crest; dx += 20) for (let dz = -m.crest; dz <= m.crest; dz += 20) {
      if (dx * dx + dz * dz > m.crest * m.crest) continue;
      const x = ox + dx, z = oz + dz, y = H(x, z); let hi = -1e9, sum = 0;
      for (let i = 0; i < 8; i++) { const h = H(x + Math.cos(i * 0.785) * 60, z + Math.sin(i * 0.785) * 60); hi = Math.max(hi, h); sum += h; }
      const score = y - sum / 8 - Math.max(0, hi - y) * 0.8 + y * 0.05;
      if (score > best) { best = score; m.xz = [x, z]; }
    }
  }
  const near = (x, z, d) => poly.some((p, i) => segDist(x, z, p, poly[(i + 1) % poly.length]) < d);
  const plaster = keep(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 }));
  // Constantinople: its monuments, Galata, the boom and the fleets.
  const city = theo ? byzantineCity({ g, group, keep, toXZ, H, land, lim, rand, year, instanced, box, W, solids, plaster, isMobile, landmark }) : null;
  const galata = city && year >= 1348 ? city.galataPoly : null;
  const nearG = (x, z, d) => galata.some((p, i) => segDist(x, z, p, galata[(i + 1) % galata.length]) < d);
  const inMain = (x, z) => inside(poly, x, z) && !near(x, z, works ? 48 : 17);
  const inGal = (x, z) => galata && inside(galata, x, z) && !nearG(x, z, 9);
  let avenues, density;
  if (theo) {
    // The Mese from the Augustaion through the fora, forking at the Philadelphion for the Gate of
    // Charisius (Holy Apostles) and for the Golden Gate (Forum of the Ox, Forum of Arcadius).
    const fork = [[28.9785, 41.0078], [28.9713, 41.0087], [28.9640, 41.0105], [28.9585, 41.0125]];
    avenues = [[...fork, [28.9500, 41.0186], [28.9430, 41.0235], [28.9365, 41.0288]], [fork[3], [28.9535, 41.0095], [28.9435, 41.0080], [28.9325, 41.0020], [28.9245, 40.9955]]].map((l) => l.map(toXZ));
    const horn = HORN.map(toXZ), xE = toXZ([28.962, 41.01])[0], line = (l, x, z) => Math.min(...l.slice(1).map((q, i) => segDist(x, z, l[i], q)));
    // Built-up share: the old centre, the Golden Horn shore and the avenues solid with houses; towards the
    // land walls gardens, fields and monastery villages, more of them in the shrunken city after 1204.
    const west = year > 1204 ? 0.2 : year > 800 ? 0.22 : 0.1, band = year > 1204 ? 190 : 130;
    density = (x, z) => {
      if (inGal(x, z)) return 1;
      if (x > xE || line(horn, x, z) < 620) return 0.97;
      if (avenues.some((l) => line(l, x, z) < band)) return 0.92;
      return Math.sin(x * 0.0061 + 1.2) * Math.sin(z * 0.0057 - 0.6) > 0.32 ? 0.9 : west;
    };
  } else {
    const nA = 5, a0 = rand() * 6.28;
    avenues = Array.from({ length: nA }, (_, i) => { const p = poly[Math.floor((((a0 / 6.28) + i / nA) % 1) * poly.length)]; return [[cx, cz], [cx + (p[0] - cx) * 0.5 + (rand() - 0.5) * 40, cz + (p[1] - cz) * 0.5 + (rand() - 0.5) * 40], p]; });
    density = () => 0.95;
  }
  const bx = galata ? [...xs, ...galata.map((p) => p[0])] : xs, bz = galata ? [...zs, ...galata.map((p) => p[1])] : zs;
  const plan = planTown({
    bounds: [Math.max(-lim, Math.min(...bx)), Math.min(lim, Math.max(...bx)), Math.max(-lim, Math.min(...bz)), Math.min(lim, Math.max(...bz))],
    inside: (x, z) => Math.abs(x) < lim && Math.abs(z) < lim && g.elevation(x, z) >= 2 && (inMain(x, z) || inGal(x, z)),
    free: (x, z) => !(city && city.clear(x, z)) && !marks.some((m) => (m.rect ? Math.abs(x - m.xz[0]) < m.rect[0] && z - m.xz[1] < m.rect[1] && z - m.xz[1] > -m.rect[1] + 20 : Math.hypot(x - m.xz[0], z - m.xz[1]) < m.r)),
    density, avenues, from: theo ? toXZ([28.978, 41.009]) : undefined, kit: flat ? 'flat' : theo || south ? 'byz' : 'north', year, rand, H, cap: isMobile ? 12000 : 70000, maskSize: isMobile ? 1024 : 4096, squares: [...marks.map((m) => [...m.xz, m.r * 0.94]), ...(city?.squares || [])], outlines: galata ? [poly, galata] : [poly],
  });
  keep(plan.mask);
  g.landUse = plan.landUse;

  // ---- Landmarks ----
  for (const m of marks) if (Math.abs(m.xz[0]) < lim && Math.abs(m.xz[1]) < lim) placeBuilding({ build: (k) => m.build(k, year), x: m.xz[0], z: m.xz[1], bearing: m.b ?? 90, H, group, keep, mat: landmark, near: isMobile ? 350 : 900, rise: m.rise, plinth: m.plinth, decks: g.decks, floors: m.floors, solids });

  // ---- Besiegers' camp, lines and engines ----
  const b = battle.belligerents || {};
  const def = site.defender;
  const attNames = def === 'A' ? b.sideB : b.sideA, defNames = def === 'A' ? b.sideA : b.sideB;
  const attNation = nationOf(attNames), defNation = nationOf(defNames);
  const ottomanCamp = attNation === 'ottoman' || /ottoman|mamluk|seljuk|ayyubid|umayyad|fatimid/i.test((attNames || []).join(' '));
  const pickFront = () => front[Math.floor(rand() * front.length)];
  const outsideLand = (x, z) => Math.abs(x) < lim && Math.abs(z) < lim && land(x, z) && (works ? !inside(works.outer, x, z) : !inside(poly, x, z) && !near(x, z, 30));
  // How far the works reach out before a point of the front: the besiegers stand beyond the glacis.
  const beyond = (f) => { let d = 0; if (works) while (d < 320 && inside(works.outer, f.x + f.nx * d, f.z + f.nz * d)) d += 8; return d; };
  const weather = recordedWeather(battle), engines = [], crews = [];
  const camp = new Camp({ H, lim, solids, keep, rand, ottoman: ottomanCamp, weather, time, sun, sunI, year, open: (x, z) => Math.abs(x) < lim && Math.abs(z) < lim && land(x, z) && g.elevation(x, z) > 1.5 && !inside(poly, x, z) });
  let siege53 = null;
  if (front.length) {
    // Engines before the walls: guns from the 15th century, stone-throwers and towers before.
    const guns = year >= 1420, nE = site.engines != null ? site.engines : guns ? (year === 1453 ? 26 : 16) : year >= 1100 ? 12 : 8, spots = [];
    siege53 = theo && year === 1453 ? ottomanSiege1453({ g, toXZ, H, land, lim, rand, front, camp, W, solids, outsideLand, galataPoly: city.galataPoly, isMobile, nE, spots }) : null;
    if (!spots.length) for (let i = 0; i < nE; i++) {
      const f = front[Math.floor(((i + 0.5) / nE) * front.length)];
      const d = works ? beyond(f) + 14 + rand() * 40 : guns ? 110 + rand() * 40 : 85 + rand() * 40, x = f.x + f.nx * d, z = f.z + f.nz * d;
      if (!outsideLand(x, z) || solids.taken(x, z, 5)) continue;
      const kind = year >= 1800 ? 'gribeauval' : year >= 1700 ? 'french18' : year >= 1500 ? (i % 4 === 3 ? 'mortar' : 'siege16') : guns ? (i % 5 ? 'bombard' : 'great') : year < 1300 && i % 4 === 1 ? 'tower' : year >= 1150 ? 'counterweight' : 'traction';
      spots.push({ kind, x, z, yaw: yawFacing(-f.nx, -f.nz) });
    }
    for (const e of spots) { engines.push(e); for (const [x, z, r] of camp.engine(e.kind, e.x, e.z, e.yaw)) crews.push({ x, z, r }); }
    // The camp: units in rows of tents on either side of lanes, an officer's pavilion at the head of each.
    const nT = site.tents ? site.tents : isMobile ? 420 : year === 1453 ? 1500 : 1100, plainHue = ottomanCamp ? ['#e6dfcd', '#e2d9c4', '#ded6c4'] : ['#ddd2b8', '#d5c8a8', '#cfc3a6'], rankHue = ottomanCamp ? ['#8f2a22', '#2f5a42', '#8f2a22', '#c9b88e'] : ['#8a3329', '#b9a067', '#2f4a6b', '#cdbf9c'];
    let placed = 0, t = 0;
    while (placed < nT && t++ < 500) {
      const f = front[Math.floor(rand() * front.length)], d = 440 + rand() * 1000, ccx = f.x + f.nx * d + f.tx * (rand() - 0.5) * 160, ccz = f.z + f.nz * d + f.tz * (rand() - 0.5) * 160;
      if (!outsideLand(ccx, ccz) || (siege53 && siege53.keep(ccx, ccz))) continue;
      placed += camp.rows(ccx, ccz, [f.tx, f.tz], [f.nx, f.nz], rand() < 0.75 ? 2 : 4, 4 + Math.floor(rand() * 6), { kind: rand() < 0.7 ? 'bell' : 'oval', hue: plainHue[Math.floor(rand() * 3)], chief: 'pavilion', chiefHue: rankHue[Math.floor(rand() * 4)] });
    }
    // The commander's pavilion behind the centre of the front, inside its own cloth wall.
    const fm = front[Math.floor(front.length / 2)];
    if (!siege53) for (const d of [620, 700, 540, 800, 900]) { const px = fm.x + fm.nx * d, pz = fm.z + fm.nz * d; if (!outsideLand(px, pz)) continue; const it = camp.tent('great', px, pz, yawFacing(-fm.nx, -fm.nz), ottomanCamp ? '#8f2a22' : '#b9a067'); if (!it) continue; camp.banner(px - fm.nx * 10 + fm.tx * 4.5, pz - fm.nz * 10 + fm.tz * 4.5, ottomanCamp ? '#8f2a22' : '#b9a067'); group.userData.otag = [px, pz]; break; }
  }
  const tents = camp.tents; if (siege53) group.userData = { ...group.userData, otag: siege53.centre, gate: siege53.gate };

  // ---- Troops ----
  const field = fieldOf(battle);
  const kitA = kitFor(attNation, year, def === 'A' ? 1 : 0, (attNames || []).join(' ').toLowerCase(), attNation === defNation, field);
  const kitD = kitFor(defNation, year, def === 'A' ? 0 : 1, (defNames || []).join(' ').toLowerCase(), attNation === defNation, field);
  const att = [], attA = [], attC = [], dfn = [], dfnA = [], gunners = [], idle = [];
  const capT = isMobile ? 900 : 3200, stand = (x, z, m = 0.42) => outsideLand(x, z) && !solids.taken(x, z, m);
  // Defenders along the wall-walk, thickest on the front facing the camp; in 1453 on the outer wall and behind the stockade.
  for (const w of walks) {
    const isFront = front.length ? w.breach || (site.land ? (siege53 ? w.key : w.main) && w.nx * campDir[0] + w.nz * campDir[1] > 0.2 : (w.nx * campDir[0] + w.nz * campDir[1]) > 0.2) : true;
    const per = w.breach ? 5 : isFront ? Math.round(w.len / (siege53 ? 3 : 2.3)) : rand() < 0.15 ? 1 : 0;
    for (let k = 0; k < per && dfn.length + dfnA.length < capT * 0.6; k++) {
      const s = (k + 0.5) / per - 0.5 + (rand() - 0.5) * 0.06, x = w.x + w.tx * s * w.len - w.nx * (w.breach ? rand() * 2.4 : 0), z = w.z + w.tz * s * w.len - w.nz * (w.breach ? rand() * 2.4 : 0);
      (rand() < 0.45 ? dfnA : dfn).push({ breach: w.breach, p: [x, w.breach ? H(x, z) : w.top + (w.sl || 0) * s * w.len, z], r: yawFacing(w.nx, w.nz) + (rand() - 0.5) * 0.4, aim: isFront && rand() < 0.4 });
    }
  }
  // The fortress's own guns, thickest towards the camp, with their crews on the platforms.
  if (works) for (const q of works.guns) {
    if (!land(q.x, q.z) || Math.abs(q.x) > lim || Math.abs(q.z) > lim || rand() > (q.nx * campDir[0] + q.nz * campDir[1] > 0.1 ? 0.9 : 0.15)) continue;
    for (const [x, z, r] of camp.engine(year >= 1700 ? 'french18' : 'siege16', q.x, q.z, yawFacing(q.nx, q.nz), q.y)) dfn.push({ p: [x, workFloor(x, z) ?? q.y, z], r, aim: false });
  }
  // Attackers drawn up in blocks before the walls, and camp life behind them.
  const drawn = [];
  if (front.length) {
    const blocks = isMobile ? 10 : 26;
    for (let bI = 0; bI < blocks && att.length + attA.length < capT; bI++) {
      const f = front[Math.floor(((bI + rand() * 0.8) / blocks) * front.length)], d = siege53 ? siege53.troopD + rand() * 140 : works ? beyond(f) + 60 + rand() * 140 : 160 + rand() * 140, bx = f.x + f.nx * d, bz = f.z + f.nz * d;
      if (!outsideLand(bx, bz)) continue;
      const archers = rand() < 0.35, cols = 16 + Math.floor(rand() * 14), rows = 5 + Math.floor(rand() * 5), unit = bI; drawn.push({ x: bx, z: bz, f, w: cols * 0.65, d: rows * 1.6 });
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const ox = (c - cols / 2) * 1.3 + (rand() - 0.5) * 0.3, oz = r * 1.6 + (rand() - 0.5) * 0.3, x = bx + f.tx * ox + f.nx * oz, z = bz + f.tz * ox + f.nz * oz;
        if (stand(x, z)) (archers ? attA : att).push({ p: [x, H(x, z), z], r: yawFacing(-f.nx, -f.nz) + (rand() - 0.5) * 0.15, aim: archers && r < 2 && rand() < 0.5, unit, f });
      }
    }
    // Squadrons of horse in reserve behind the foot.
    for (let q = 0; year < 1900 && q < (isMobile ? 2 : 7); q++) {
      const f = front[Math.floor(((q + 0.3 + rand() * 0.4) / 7) * front.length)], d = (siege53 ? siege53.troopD + 190 : f && works ? beyond(f) + 230 : 330) + rand() * 90, cols = 12 + Math.floor(rand() * 8);
      for (let r = 0; f && r < 3; r++) for (let c = 0; c < cols; c++) {
        const ox = (c - cols / 2) * 2.1 + (rand() - 0.5) * 0.4, oz = r * 4.2 + (rand() - 0.5) * 0.6, x = f.x + f.nx * (d + oz) + f.tx * ox, z = f.z + f.nz * (d + oz) + f.tz * ox;
        if (stand(x, z, 1.4)) attC.push({ p: [x, H(x, z), z], r: yawFacing(-f.nx, -f.nz) + (rand() - 0.5) * 0.2, unit: q, f });
      }
    }
    // Crews at the guns and engines; men round the fires and in the lanes of the camp.
    for (const q of crews) if (land(q.x, q.z)) gunners.push({ p: [q.x, H(q.x, q.z), q.z], r: q.r });
    const loiter = (x, z, r) => { if (idle.length < (isMobile ? 150 : 900) && stand(x, z)) idle.push({ p: [x, H(x, z), z], r }); };
    for (const [x, , z] of camp.hearths) for (let k = 0, m = 1 + Math.floor(rand() * 4), a = rand() * 6.28; k < m; k++) { a += 0.9 + rand() * 0.9; const R = 1.75 + rand() * 0.6; loiter(x + Math.sin(a) * R, z + Math.cos(a) * R, a + Math.PI + (rand() - 0.5) * 0.5); }
    for (const [ax, az, bx, bz] of camp.lanes) for (let k = 0; k < 2; k++) { const t = rand(), x = ax + (bx - ax) * t + (rand() - 0.5) * 2, z = az + (bz - az) * t + (rand() - 0.5) * 2; loiter(x, z, Math.atan2(bx - ax, bz - az) + (rand() < 0.5 ? Math.PI : 0) + (rand() - 0.5) * 0.5); }
    if (siege53) for (const [x, z, r] of siege53.guards) idle.push({ p: [x, H(x, z), z], r, guard: true });
    // officers in their long coats about the Sultan's tents
    if (siege53) for (let k = 0; k < 16; k++) { const a = rand() * 6.28, R = 9 + rand() * 26, x = siege53.centre[0] + Math.sin(a) * R, z = siege53.centre[1] + Math.cos(a) * R; if (stand(x, z)) idle.push({ p: [x, H(x, z), z], r: rand() * 6.28, officer: true }); }
  }
  for (const l of [att, attA, gunners, idle]) for (const m of l) solids.post(m.p[0], m.p[2], 0.2, m.p[1], m.p[1] + 1.8);
  for (const m of attC) solids.block(m.p[0], m.p[2], m.r, 0.35, 1.15, m.p[1], m.p[1] + 1.7);
  // Where the observer stands: at the rear corner of one of the companies, looking over the men at the walls, the sun behind him if it can be.
  let seat = null, bestSeat = 1e9; const cam0 = battle.pov?.camera, want = cam0 ? toXZ([cam0.lon, cam0.lat]) : [0, 0];
  for (const b of drawn) for (const s of [-1, 1]) {
    const { nx, nz, tx, tz } = b.f, x = b.x + nx * (b.d + 3.5) + tx * s * (b.w + 2.5), z = b.z + nz * (b.d + 3.5) + tz * s * (b.w + 2.5); if (!stand(x, z, 1.2)) continue;
    const lx = b.x - nx * 60 - tx * s * 16 - x, lz = b.z - nz * 60 - tz * s * 16 - z, L = Math.hypot(lx, lz), company = drawn.reduce((q, o) => { const px = o.x - x, pz = o.z - z, d = Math.hypot(px, pz); return q + (o !== b && d < 420 && (px * lx + pz * lz) / (d * L) > 0.45 ? 1 : 0); }, 0);
    const score = ((lx * sun.x + lz * sun.z) / L) * 2.2 - Math.min(company, 5) * 0.5 + Math.hypot(x - want[0], z - want[1]) / 900;
    if (score < bestSeat) { bestSeat = score; seat = { x, z, eye: 2.4, yaw: Math.atan2(-lx, -lz), pitch: 0.01 }; }
  }
  // The turf under the besiegers near the observer, pressed and worn: 0..1 on squares of two metres (terrain.js, grass).
  let trod = null, trodAt = null;
  if (seat) {
    const GN = 300, half = 300, step = 2, cxT = seat.x - Math.sin(seat.yaw) * 120, czT = seat.z - Math.cos(seat.yaw) * 120, d = new Uint8Array(GN * GN);
    const press = (x, z, r, k) => { const a = Math.floor((x - cxT + half) / step), b = Math.floor((z - czT + half) / step), n = Math.ceil(r / step); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const p = a + i, q = b + j; if (p < 0 || q < 0 || p >= GN || q >= GN) continue; const f = 1 - (Math.hypot(i, j) * step) / (r + step); if (f > 0) d[q * GN + p] = Math.max(d[q * GN + p], Math.min(255, f * k * 382)); } };
    for (const l of [att, attA, gunners]) for (const m of l) press(m.p[0], m.p[2], 2.6, 0.62);
    for (const m of attC) press(m.p[0], m.p[2], 3.2, 0.72);
    for (const m of idle) press(m.p[0], m.p[2], 2.2, 0.5);
    trodAt = (x, z) => { const a = Math.floor((x - cxT + half) / step), b = Math.floor((z - czT + half) / step); return a < 0 || b < 0 || a >= GN || b >= GN ? 0 : d[b * GN + a] / 255; };
    const tex = new THREE.DataTexture(d, GN, GN, THREE.RedFormat, THREE.UnsignedByteType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; keep(tex);
    trod = { tex, box: new THREE.Vector4(cxT, czT, half, 0) };
  }
  // The men themselves are drawn by army.js once their models have loaded (see addArmy below).
  // Who is who: the Ottoman army by its troops (troops.js), and in 1453 the defenders by theirs.
  const own = attNation === 'ottoman' && year >= 1361 && year < 1827 ? ottomanTroops(year) : null, held = siege53 ? defenders1453() : null, sorted = new Map();
  const put = (set, key, kind, nation, m, tag = '') => { const id = `${tag}${key}`; if (!sorted.has(id)) sorted.set(id, { kit: set.kits[key], year, kind, nation, men: [] }); sorted.get(id).men.push(m); };
  if (own) {
    const mid = siege53 ? siege53.centre : front.length ? [front[front.length >> 1].x, front[front.length >> 1].z] : [0, 0], draw = new Map(), of = (k) => { if (!draw.has(k)) draw.set(k, rand()); return draw.get(k); };
    const main = (m) => Math.hypot(m.f.x - mid[0], m.f.z - mid[1]) < (siege53 ? 900 : 420);
    for (const m of att) put(own, own.pick(main(m) ? 'main' : 'wing', of(m.unit)), 'inf', attNation, m, 'a:');
    for (const m of attA) put(own, main(m) ? (year < 1500 ? 'janBow' : 'janGun') : own.pick('shot', of(m.unit)), 'inf', attNation, m, 'a:');
    for (const m of attC) put(own, 'rider', 'cav', attNation, m, 'a:');
    for (const m of gunners) put(own, 'topcu', 'crew', attNation, m, 'a:');
    for (const m of idle) put(own, m.officer ? 'aga' : own.pick(m.guard ? 'guard' : 'camp', rand()), 'inf', attNation, m, 'a:');
  }
  if (held) for (const l of [dfn, dfnA]) for (const m of l) { const k = held.pick(m.breach ? 'breach' : l === dfnA ? 'shot' : 'wall', rand()); put(held, k, 'inf', k.startsWith('genoese') ? 'italy' : defNation, m, 'd:'); }
  const roster = [...sorted.values(), ...(own ? [] : [
    { kit: kitA, year, kind: 'inf', nation: attNation, men: [...att, ...gunners, ...idle] }, { kit: kitA, year, kind: 'arch', nation: attNation, men: attA },
    { kit: kitA, year, kind: 'cav', nation: attNation, men: attC },
  ]), ...(held ? [] : [{ kit: kitD, year, kind: 'inf', nation: defNation, men: dfn }, { kit: kitD, year, kind: 'arch', nation: defNation, men: dfnA }])];

  // Smoke of the camp fires: soft columns drifting up.
  const smokeTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  keep(smokeTex);
  const smoke = [];
  for (let k = 0, F = camp.hearths, m = Math.min(F.length, isMobile ? 18 : 60); k < m; k++) {
    let [x, y, z] = F[Math.floor((k / m) * F.length)]; y += 0.6;
    for (let j = 0; j < 9; j++) { x += 1.0 + rand() * 1.5; z += (rand() - 0.5) * 1.5; y += 2.5 + rand() * 1.5; smoke.push([x, y, z]); }
  }
  const sg = keep(new THREE.BufferGeometry());
  sg.setAttribute('position', new THREE.Float32BufferAttribute(smoke.flat(), 3));
  const smat = keep(new THREE.PointsMaterial({ map: smokeTex, color: '#cdc6ba', size: 16, sizeAttenuation: true, transparent: true, depthWrite: false, opacity: 0.16, fog: true }));
  const pts = new THREE.Points(sg, smat); pts.raycast = () => {};
  group.add(pts);

  // Walls, camp and engines: sets that are filled each frame with what is in view.
  sets.push(...W.build(group, { mobile: isMobile }), ...camp.build(group, { mobile: isMobile }));
  g.cuts = W.cuts;
  // The trodden ground about the commander's tents.
  { const o = siege53 ? siege53.centre : group.userData.otag; g.camp = o ? (siege53 ? [...o, 250, 330] : [...o, 60, 130]) : null; }
  g.floorAt = (x, z) => { const h = W.floorAt(x, z); if (h !== null || !workFloor) return h; const e = workFloor(x, z); return e === null || e < H(x, z) ? null : e; };
  // Where no grass grows: moats, trenches, tents, and the trodden lanes of the camp.
  const worn = new Map(), WC = 12; for (const [ax, az, bx, bz] of camp.lanes) { const l = Math.hypot(bx - ax, bz - az), m = Math.ceil(l / 3); for (let k = 0; k <= m; k++) { const x = ax + ((bx - ax) * k) / m, z = az + ((bz - az) * k) / m, key = Math.floor(x / WC) * 65536 + Math.floor(z / WC); let q = worn.get(key); if (!q) worn.set(key, (q = [])); q.push(x, z); } }
  g.bare = (x, z) => {
    if (solids.taken(x, z, -0.05) || g.floorAt(x, z) !== null) return 1;
    let d = 1e9; const i = Math.floor(x / WC), j = Math.floor(z / WC); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { const q = worn.get(a * 65536 + b); if (q) for (let k = 0; k < q.length; k += 2) d = Math.min(d, Math.hypot(q[k] - x, q[k + 1] - z)); }
    return Math.max(d < 5.5 ? 0.93 * Math.min(1, (5.5 - d) / 2.2) : 0, trodAt ? trodAt(x, z) : 0);
  };
  group.traverse((o) => { if (o.isInstancedMesh) disposables.push({ dispose: () => o.dispose() }); });
  const chunks = [];
  group.traverse((o) => { if (o.userData.chunk) chunks.push(o.userData.chunk); });
  let army = null, town = null, gone = false;
  return {
    group,
    roster,
    town: plan,
    async addTown({ nearR, aniso: an }) {
      const t = await buildTown(plan, { rand, nearR, aniso: an, shadow: !isMobile });
      if (gone) { t.dispose(); return null; }
      town = t; group.add(t.group); t.solid(solids, g.occ);
      { const a = avenues[0]; group.userData.street = [(a[1][0] + a[2][0]) / 2, (a[1][1] + a[2][1]) / 2]; group.userData.streetDir = [a[2][0] - a[1][0], a[2][1] - a[1][1]]; }
      return t;
    },
    async addArmy() {
      army = await buildArmy(roster, { rand, isMobile, shadow: !isMobile, H, field });
      if (gone) { army.dispose(); return army; }
      group.add(army.group);
      const at = (l) => { const m = l[Math.floor(l.length / 2)]; return m ? [m.p[0], m.p[2]] : null; };
      group.userData = { ...group.userData, foot: at(att), horse: at(attC), wall: at(dfn), gun: engines[0] ? [engines[0].x, engines[0].z] : null, tent: tents[0] ? [tents[0].p[0], tents[0].p[2]] : null, breach };
      return army;
    },
    /** Per frame: shows each cell within its draw distance, the lighter version beyond its LOD distance. */
    update(view, range, t = 0) {
      army?.update(view, range, t);
      town?.update(view);
      for (const s of sets) s.update(view, range);
      const px = view.x, pz = view.z;
      for (const c of chunks) {
        const d = Math.max(0, Math.hypot(c.x - px, c.z - pz) - c.r);
        const on = d < Math.min(range, KIND_MAX[c.kind]);
        const far = d > c.lodDist && c.lo;
        c.hi.visible = on && !far;
        if (c.lo) c.lo.visible = on && Boolean(far);
      }
    },
    chunks: chunks.length, solids, sets,
    centre: [cx, cz], seat, trod,
    poly,
    dispose: () => { gone = true; army?.dispose(); town?.dispose(); disposables.forEach((d) => d?.dispose?.()); },
    stats: { walls: W.walks.length, towers: W.towers, houses: plan.houses.length, tents: tents.length, engines: engines.length, troops: att.length + attA.length + attC.length + dfn.length + dfnA.length },
  };
}
