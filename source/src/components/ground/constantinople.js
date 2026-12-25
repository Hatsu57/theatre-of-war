/**
 * Constantinople in the ground view: the city's great monuments, Genoese Galata across the Golden
 * Horn, the boom across the Horn's mouth, the fleets, and in 1453 the Ottoman siege camp and lines.
 *
 * Positions follow the monuments' known sites (modern coordinates) and the usual accounts of
 * the 1453 siege: the sultan's tent on the rise facing the Gate of St Romanus, the Rumelian troops
 * towards the Golden Horn, the Anatolian troops towards the Marmara, Zaganos Pasha beyond the Horn,
 * the ships hauled overland into the upper Horn on 22 April and the pontoon bridge across it.
 * Sizes are approximate and the whole is an illustration of the setting, not a survey.
 */
import { buildShip } from '../diorama/shipyard.js';
import * as THREE from 'three';
import { M } from '../landmarks/mason.js';
import { offsetLine, stations } from './fortifications.js';
import { LAND_WALL } from './seaWalls.js';
import { hippodrome, forumOval, honorColumn, hagiaEirene, holyApostles, byzChurch, basilica, pantokrator, chora, blachernae, tekfur, aqueduct, goldenGate, galataTower } from '../landmarks/monuments.js';
import { boukoleon, goldenHall, market, milion, portico, precinct, quay } from '../landmarks/cities.js';
import { placeBuilding } from '../landmarks/place.js';

const seeded = (n) => () => ((n = (n * 16807) % 2147483647) / 2147483647);
const yawAlong = (dx, dz) => Math.atan2(-dz, dx);

function pointIn(poly, x, z) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

/** A war galley or a carrack from the shipyard, moored: canvas furled, oars shipped; bow along +x. */
function shipGeometry(kind, detail = false) {
  const o = { metres: true, furled: [0.32, 0.03, 0.03], detail };
  const g = (kind === 'round' ? buildShip('carrack', { ...o, L: 27, B: 8.6 }) : buildShip('galleyMed', { ...o, L: 35, benches: 22, oars: false, crew: 0 })).geometry;
  for (const n of ['aA', 'aU', 'aK']) g.deleteAttribute(n);
  return g.rotateY(Math.PI / 2);
}

/**
 * The city: monuments inside the walls, Galata, and (by year) the chain, fleets, haul road and bridge.
 * Returns clear(x, z): true where houses should not be placed.
 */
export function byzantineCity(ctx) {
  const { g, group, keep, toXZ, H, land, lim, rand, year, instanced, box, W, solids, plaster, isMobile } = ctx;
  const vmat = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  const clearZones = []; // [x, z, radius]
  const clearLines = []; // [ax, az, bx, bz, half-width]
  const place = (geo, x, z, yaw = 0, dy = 0, shadow = true) => {
    const m = new THREE.Mesh(keep(geo), vmat);
    m.position.set(x, H(x, z) + dy, z); m.rotation.y = yaw;
    m.castShadow = shadow; m.receiveShadow = true; m.raycast = () => {};
    group.add(m);
    return m;
  };
  const inPatch = (x, z) => Math.abs(x) < lim && Math.abs(z) < lim;
  const bearing = (deg) => [Math.sin(THREE.MathUtils.degToRad(deg)), -Math.cos(THREE.MathUtils.degToRad(deg))];
  const marble = '#e2dacb', brick = '#b0705a', lead = '#8f9592', ston = '#cbbd9f';

  // The monuments (built in ../landmarks/monuments.js), each on its known site and only in the years it stood.
  // at, the compass bearing of its long axis, the building, the ground kept clear of houses (m).
  const put = (at, bearing, build, clear, o = {}) => {
    const [x, z] = toXZ(at);
    if (!inPatch(x, z)) return;
    placeBuilding({ build, x, z, bearing, H, group, keep, mat: ctx.landmark, decks: g.decks, solids, ...o });
    if (clear) clearZones.push([x, z, clear]);
  };
  // Hippodrome: curved end to the south-west; the stands in ruins after 1204.
  put([28.9753, 41.0063], 120, (k) => hippodrome(k, year, seeded(year)), 0, { near: 1100, rise: 12.5 });
  { const [x, z] = toXZ([28.9753, 41.0063]); clearLines.push([x - 105, z + 182, x + 122, z - 211, 74]); } // along its axis, bearing 30
  put([28.9713, 41.0087], 180, (k) => { forumOval(k); honorColumn(k, { h: 27, r: 1.5, spiral: false, drums: true, col: '#5f3434', top: year > 1106 ? 'cross' : 'statue' }); }, 78);
  // The Augustaion: Justinian's column with his bronze horseman (543; the statue was taken down after 1453).
  if (year >= 543) put([28.9789, 41.0078], 90, (k) => honorColumn(k, { h: 27, r: 2, spiral: false, col: '#77663f', top: 'horse' }), 28);
  put([28.9812, 41.0097], 105, hagiaEirene, 48);
  // Columns of Theodosius I and Arcadius with their spiral reliefs, and the smaller column of Marcian.
  put([28.9640, 41.0105], 90, (k) => honorColumn(k, { h: 36, r: 1.9, top: year < 740 ? 'statue' : 'none' }), 40);
  put([28.9435, 41.0080], 90, (k) => honorColumn(k, { h: 38, r: 1.9, top: year < 740 ? 'statue' : 'none' }), 34);
  put([28.9502, 41.0156], 90, (k) => honorColumn(k, { h: 10, r: 0.75, base: 3.2, spiral: false, top: 'none' }), 16);
  put([28.9497, 41.0194], 110, holyApostles, 85);
  put([28.9716, 41.0028], 105, (k) => byzChurch(k, { w: 28, d: 26, h: 13, r: 7.6, apses: 1 }), 30);          // Saints Sergius and Bacchus
  put([28.9286, 40.9962], 110, (k) => basilica(k, { L: 50, w: 13, h: 15, towers: 0, porch: true, brick: true, col: '#ccb3a1' }), 42); // St John of Stoudios
  if (year >= 930) put([28.9555, 41.0087], 100, (k) => byzChurch(k, { w: 12, d: 18, h: 11, r: 3.6 }), 22);    // Myrelaion
  if (year >= 1087) put([28.9553, 41.0212], 100, (k) => byzChurch(k, { w: 14, d: 19, h: 12, r: 3.9 }), 24);   // Christ Pantepoptes
  if (year >= 1118) put([28.9465, 41.0292], 110, (k) => byzChurch(k, { w: 17, d: 23, h: 12, r: 4.2, corners: year > 1310 ? 1 : 0 }), 28); // Pammakaristos
  if (year >= 1136) put([28.9567, 41.0199], 105, pantokrator, 46);
  if (year >= 1081) { put([28.9393, 41.0312], 110, chora, 30); put([28.9430, 41.0381], 150, blachernae, 90); }
  if (year >= 1290) {
    // Palace of the Porphyrogenitus, in the angle of the walls.
    put([28.93995, 41.03385], 124, tekfur, 35);
  }

  // ---- What stood round the monuments ----
  put([28.97815, 41.00830], 105, milion, 14);
  // The Great Palace on its terraces down to the Marmara; decayed after the Latin occupation.
  put([28.9779, 41.0041], 165, goldenHall, 56);
  put([28.9760, 41.00242], 167, (k) => boukoleon(k, year), 34, { terrace: false, dy: -1 });
  // Monasteries within their walls of cells.
  put([28.9286, 40.9962], 110, precinct(92, 108), 62, { rise: 2, plinth: false });      // St John of Stoudios
  if (year >= 1136) put([28.9567, 41.0199], 105, precinct(104, 104), 60, { rise: 2, plinth: false });
  // Markets: by the Forum of Theodosius, and the Venetian and Genoese quarters on the Horn.
  for (const [at, b] of [[[28.9652, 41.0098], 75], [[28.9703, 41.0160], 20], [[28.9500, 41.0100], 80]]) put(at, b, (k) => market(k, 7, 4), 26, { rise: 1.5, plinth: false });
  // The Mese: porticoes on both sides of the main street between the forums; by the last years many had fallen.
  {
    const line = [[28.9785, 41.0078], [28.9713, 41.0087], [28.9640, 41.0105], [28.9585, 41.0125]].map(toXZ), r = seeded(year + 11), gone = year > 1204 ? 0.5 : 0.08;
    for (let i = 0; i < line.length - 1; i++) {
      const [ax, az] = line[i], [ex, ez] = line[i + 1], dx = ex - ax, dz = ez - az, len = Math.hypot(dx, dz), n = Math.floor(len / 50), yaw = yawAlong(dx, dz);
      clearLines.push([ax, az, ex, ez, 17]);
      for (let j = 0; j < n; j++) {
        const t = (j + 0.5) / n, x = ax + dx * t, z = az + dz * t; if (!inPatch(x, z) || clearZones.some(([p, q, w]) => Math.hypot(p - x, q - z) < w + 14)) continue;
        const sides = [1, -1].filter(() => r() > gone); if (!sides.length) continue;
        const ux = dx / len, uz = dz / len, h0 = H(x, z), h = (s) => { let m = -1e9; for (const e of [-22, 0, 22]) m = Math.max(m, H(x + ux * e - uz * s * 11, z + uz * e + ux * s * 11)); return m - h0; };
        placeBuilding({ build: (k) => sides.forEach((s) => k.at(0, h(s), s * 11, s > 0 ? Math.PI : 0, () => { portico(k, 46); k.box(0, -6, -0.4, 46, 6.02, 10, M.ashlar, '#b5a88c'); })), x, z, yaw, H, group, keep, mat: ctx.landmark, terrace: false, near: 420 });
      }
    }
  }
  // Harbours: stone quays with goods and a crane, and merchantmen moored beside them.
  {
    const ship = [], round = keep(shipGeometry('round', !isMobile)), wet = (x, z) => g.elevation(x, z) < 0.3;
    for (const [at, b] of [[[28.9655, 41.0030], 175], [[28.9672, 41.0031], 175], [[28.9762, 41.0180], 25], [[28.9735, 41.0195], 25], [[28.9700, 41.0208], 25]]) {
      const [x, z] = toXZ(at), [ux, uz] = bearing(b); let s = -160; while (s < 320 && !wet(x + ux * s, z + uz * s)) s += 3; if (s >= 320 || s <= -160) continue;
      const qx = x + ux * (s - 6), qz = z + uz * (s - 6); if (!inPatch(qx, qz)) continue;
      placeBuilding({ build: (k) => quay(k, 50), x: qx, z: qz, bearing: b, H: () => 0.2, group, keep, mat: ctx.landmark, terrace: false, near: 500 });
      g.decks?.push([qx, qz, Math.cos(Math.PI - THREE.MathUtils.degToRad(b)), Math.sin(Math.PI - THREE.MathUtils.degToRad(b)), -4.5, 4.5, 0, 50, 1.6]);
      for (const e of [1, -1]) { const p = [x + ux * (s + 24) - uz * e * 11, z + uz * (s + 24) + ux * e * 11]; if (wet(...p) && wet(p[0] + ux * 15, p[1] + uz * 15) && wet(p[0] - ux * 13, p[1] - uz * 13)) ship.push({ p: [p[0], 0, p[1]], r: yawAlong(ux, uz) }); }
    }
    if (ship.length) group.add(instanced(round, vmat, ship));
  }

  // Aqueduct of Valens across the valley between the third and fourth hills: two tiers of arches
  // carrying a level channel.
  {
    const a = toXZ([28.9497, 41.0169]), b = toXZ([28.9612, 41.0149]);
    if (inPatch(...a) && inPatch(...b)) {
      const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), n = Math.round(len / 8.2), at = (s) => [a[0] + (dx * s) / len, a[1] + (dz * s) / len];
      let top = 0;
      for (let s = 0; s <= len; s += 20) top = Math.max(top, H(...at(s)));
      // In lengths of a dozen arches, so that each is drawn at its own distance and skipped out of view.
      for (let i0 = 0; i0 < n; i0 += 12) {
        const [ox, oz] = at((i0 * len) / n), oy = H(ox, oz), w = Math.min(12, n - i0);
        placeBuilding({ build: (k) => aqueduct(k, w, len / n, (i) => H(...at(((i0 + i) * len) / n)) - oy, top + 3 - oy), x: ox, z: oz, yaw: yawAlong(dx, dz), H, group, keep, mat: ctx.landmark, terrace: false, near: 700 });
      }
      clearLines.push([a[0], a[1], b[0], b[1], 16]);
    }
  }

  // Golden Gate: the triumphal gate of three arches between two marble towers, at the Marmara end
  // of the land walls.
  {
    const [x, z] = toXZ([28.92268, 40.9939]), n = toXZ([28.9211, 40.9990]);
    if (inPatch(x, z)) {
      const yaw = yawAlong(n[0] - x, n[1] - z); // its outer face (+z) looks west, away from the city
      placeBuilding({ build: goldenGate, x, z, yaw: Math.sin(yaw) < 0 ? yaw : yaw + Math.PI, H, group, keep, mat: ctx.landmark, terrace: false, solids });
    }
  }

  // ---- Galata: the walled Genoese town across the Horn with its tower (1348) ----
  const galataPoly = [[28.9688, 41.0226], [28.9741, 41.0259], [28.9793, 41.0246], [28.9786, 41.0226], [28.9742, 41.0213], [28.9700, 41.0214]].map(toXZ);
  if (year >= 1348) {
    put([28.9741, 41.0256], 0, galataTower, 0, { terrace: false });
    // Walls of Galata on the landward sides, and the sea wall along the Horn.
    const [a, b] = galataPoly, l = Math.hypot(b[0] - a[0], b[1] - a[1]), side = pointIn(galataPoly, (a[0] + b[0]) / 2 + ((b[1] - a[1]) / l) * 9, (a[1] + b[1]) / 2 - ((b[0] - a[0]) / l) * 9) ? -1 : 1;
    const gates = [1, 3, 5].map((k) => { const p = galataPoly[k], q = galataPoly[(k + 1) % 6]; return { x: (p[0] + q[0]) / 2, z: (p[1] + q[1]) / 2, shut: year === 1453 }; });
    W.wall({ pts: galataPoly, side, closed: true, style: 'galata', key: 'g', H: 9.5, T: 2.6, every: 58, tower: { w: 7.6, d: 5.4, h: 15.5, win: 2, side: 1, kinds: ['sq', 'sq', 'round'], r: 4 }, gates, men: false });
  }

  // ---- The boom across the mouth of the Horn: floats carrying the chain ----
  const water = (x, z) => g.elevation(x, z) < 0.3;
  if (year === 1453 || year === 1204) {
    const A = toXZ([28.9790, 41.0176]), Bp = toXZ([28.9762, 41.0222]);
    const dx = Bp[0] - A[0], dz = Bp[1] - A[1], len = Math.hypot(dx, dz);
    const yaw = yawAlong(dx, dz);
    const logs = [], links = [];
    for (let s = 0; s < len; s += 6.5) {
      const x = A[0] + (dx * s) / len, z = A[1] + (dz * s) / len;
      if (!water(x, z) || !inPatch(x, z)) continue;
      logs.push({ p: [x, -0.35, z], s: [5.2, 0.9, 1.3], r: yaw, c: '#4e3a28' });
      links.push({ p: [x + (dx / len) * 3.25, 0.45, z + (dz / len) * 3.25], s: [6.6, 0.18, 0.22], r: yaw, c: '#3b3a38' });
    }
    group.add(instanced(box, plaster, logs, { shadow: false }));
    group.add(instanced(box, plaster, links, { shadow: false, kind: 'detail' }));
  }

  // ---- Fleets, the overland haul and the pontoon bridge (1453) ----
  if (year === 1453) {
    const galleyG = keep(shipGeometry('galley')), roundG = keep(shipGeometry('round'));
    const fits = (x, z, yaw, L) => {
      const ux = Math.cos(yaw), uz = -Math.sin(yaw);
      return inPatch(x, z) && [-0.5, 0, 0.5].every((k) => water(x + ux * L * k, z + uz * L * k)) && water(x + uz * 8, z - ux * 8) && water(x - uz * 8, z + ux * 8);
    };
    const fleet = (area, count, roundShare, spacing, list1, list2, baseYaw) => {
      const [a, b] = [toXZ(area[0]), toXZ(area[1])];
      const placed = [];
      for (let t = 0; t < count * 60 && placed.length < count; t++) {
        const x = a[0] + rand() * (b[0] - a[0]), z = a[1] + rand() * (b[1] - a[1]);
        const yaw = baseYaw + (rand() - 0.5) * 0.5;
        const round = rand() < roundShare;
        if (!fits(x, z, yaw, round ? 28 : 36)) continue;
        if (placed.some(([px, pz]) => Math.hypot(px - x, pz - z) < spacing)) continue;
        placed.push([x, z]);
        (round ? list2 : list1).push({ p: [x, 0, z], r: yaw });
      }
    };
    const galleys = [], rounds = [];
    // The Christian fleet inside the boom, along the city's harbours on the Horn.
    fleet([[28.9760, 41.0196], [28.9690, 41.0222]], 26, 0.45, 26, galleys, rounds, 0.4);
    // The Ottoman ships brought overland into the upper Horn at the Valley of the Springs.
    fleet([[28.9600, 41.0280], [28.9700, 41.0335]], 70, 0, 18, galleys, rounds, 2.2);
    // Ottoman main fleet at its anchorage in the Bosphorus at the Double Columns.
    fleet([[28.9930, 41.0330], [29.0050, 41.0400]], 60, 0.15, 24, galleys, rounds, 0.9);
    group.add(instanced(galleyG, vmat, galleys));
    group.add(instanced(roundG, vmat, rounds));

    // The road over the hill behind Galata, laid with greased rollers.
    const road = [[28.9985, 41.0386], [28.9930, 41.0380], [28.9860, 41.0370], [28.9780, 41.0352], [28.9700, 41.0338], [28.9662, 41.0326]].map(toXZ);
    const rollers = [], hauled = [];
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, az] = road[i], [bx, bz] = road[i + 1];
      const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
      const yaw = yawAlong(-dz, dx);
      for (let s = 0; s < len; s += 5) {
        const x = ax + (dx * s) / len, z = az + (dz * s) / len;
        if (!land(x, z) || !inPatch(x, z)) continue;
        rollers.push({ p: [x, H(x, z) + 0.15, z], s: [7, 0.32, 0.32], r: yaw, c: '#6b5038' });
      }
      if (i === 2 || i === 3) {
        const x = ax + dx * 0.5, z = az + dz * 0.5;
        if (land(x, z) && inPatch(x, z)) hauled.push({ p: [x, H(x, z) + 1.2, z], r: yawAlong(dx, dz) });
      }
    }
    group.add(instanced(box, plaster, rollers, { shadow: false, kind: 'detail' }));
    group.add(instanced(galleyG, vmat, hauled));

    // The pontoon bridge across the upper Horn, from the north end of the land walls.
    const [sx, sz] = toXZ([28.9452, 41.0412]);
    const [ux, uz] = bearing(25);
    let s0 = -1, s1 = -1;
    for (let s = 0; s < 1600; s += 4) {
      const w = water(sx + ux * s, sz + uz * s);
      if (s0 < 0 && w) s0 = s;
      else if (s0 >= 0 && !w) { s1 = s; break; }
    }
    if (s0 >= 0 && s1 > s0 && s1 - s0 < 1200) {
      const yaw = yawAlong(ux, uz), casks = [], deck = [];
      for (let s = s0 - 4; s <= s1 + 4; s += 3) {
        const x = sx + ux * s, z = sz + uz * s;
        casks.push({ p: [x, -0.5, z], s: [2.2, 1.3, 7], r: yaw, c: '#5a4430' });
        deck.push({ p: [x, 0.8, z], s: [3.1, 0.3, 6], r: yaw, c: '#8a6c4a' });
      }
      group.add(instanced(box, plaster, casks, { shadow: false }));
      group.add(instanced(box, plaster, deck));
    }
  }

  return {
    galataPoly,
    squares: clearZones.filter((q) => q[2] < 120).map(([x, z, r]) => [x, z, r * 0.9]),
    clear(x, z) {
      for (const [cx, cz, r] of clearZones) if (Math.hypot(x - cx, z - cz) < r) return true;
      for (const [ax, az, bx, bz, w] of clearLines) {
        const dx = bx - ax, dz = bz - az;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
        if (Math.hypot(x - ax - dx * t, z - az - dz * t) < w) return true;
      }
      return false;
    },
  };
}

/**
 * The Ottoman camp and siege lines of 1453: the sultan's quarters in their cloth enclosure on the rise facing the
 * Gate of St Romanus with the Janissaries' lines round them, the camps of Rumelia, Anatolia and of Zaganos Pasha
 * beyond the Horn, the batteries, and the ditch, bank and palisade along the front.
 * Returns { gunD, troopD, guards: [[x, z, turn]…], keep(x, z): ground the ordinary tents must leave free }.
 */
export function ottomanSiege1453({ toXZ, H, land, lim, rand, front, camp, W, solids, outsideLand, galataPoly, isMobile, nE, spots }) {
  const inPatch = (x, z) => Math.abs(x) < lim && Math.abs(z) < lim, guards = [], zones = [], RED = '#9c2b22', GREEN = '#2f5a42';
  const hues = ['#e6dfcd', '#e2d9c4', '#ded6c4'];
  // The front point opposite the Gate of St Romanus.
  const [rx, rz] = toXZ([28.9262, 41.0190]);
  let rom = 0, best = Infinity;
  front.forEach((f, i) => { const d = Math.hypot(f.x - rx, f.z - rz); if (d < best) { best = d; rom = i; } });
  const fr = front[rom], fx = -fr.nx, fz = -fr.nz, tx = fr.tx, tz = fr.tz, yaw = Math.atan2(fx, fz); // f: towards the walls

  // ---- The sultan's quarters ----
  const HW = 75, HD = 50; let o = null;
  for (const d of [1000, 940, 1060, 880, 1120, 820]) {
    // the most level ground on the rise
    let bestS = 0.2; for (const e of [0, 50, -50, 100, -100]) { const x = fr.x + fr.nx * d + tx * e, z = fr.z + fr.nz * d + tz * e; if (!outsideLand(x, z)) continue; const g = camp.seat(x, z, 80), sl = Math.hypot(g.gx, g.gz) + g.lift * 0.02; if (sl < bestS) { bestS = sl; o = [x, z]; } } if (o) break;
  }
  if (!o) o = [fr.x + fr.nx * 1000, fr.z + fr.nz * 1000];
  if (outsideLand(...o)) {
    const at = (a, b) => [o[0] + fx * a + tx * b, o[1] + fz * a + tz * b], face = (a, b) => Math.atan2(fx * a + tx * b, fz * a + tz * b), gate = at(HW, 0), cloth = '#a8322a';
    const C = [at(HW, -HD), at(HW, HD), at(-HW, HD), at(-HW, -HD)];
    camp.screen(C[0], C[1], cloth, gate, 3.2); camp.screen(C[1], C[2], cloth); camp.screen(C[2], C[3], cloth); camp.screen(C[3], C[0], cloth);
    // The gate: a canopy on four posts, with room to walk through; the horse-tail standards on either side.
    camp.put('gate', ...gate, yaw, { r: 3.2, c: cloth }); for (const a of [-2, 2]) for (const b of [-3, 3]) { const p = at(HW + a, b); solids.post(...p, 0.12, H(...p) - 1, H(...p) + 3.4); }
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const p = at(HW + 4.4, s * (4.6 + k * 1.7)); camp.put('tug', ...p, rand() * 6, { r: 0.6 }); solids.post(...p, 0.06, H(...p) - 1, H(...p) + 4); }
    // Inside: the sultan's pavilion at the head of the way in; audience, treasury, robes, pages and kitchens round it.
    for (const [a, b, k, c, fa, fb] of [[-22, 0, 'otag', RED, 1, 0], [24, -27, 'great', '#e8e0ce', 0, 1], [24, 27, 'great', GREEN, 0, -1], [-6, -34, 'pavilion', '#e8e0ce', 0, 1], [-6, 34, 'pavilion', RED, 0, -1], [-50, -24, 'pavilion', GREEN, 1, 0], [-50, 24, 'pavilion', '#e8e0ce', 1, 0], [52, -30, 'pavilion', '#c9b88e', 0, 1], [52, 30, 'pavilion', '#e8e0ce', 0, -1]]) camp.tent(k, ...at(a, b), face(fa, fb), c, 1, k === 'otag');
    camp.fire(...at(-60, 0)); camp.fire(...at(-62, -8)); camp.stores(...at(-64, 6), rand() * 6); camp.stores(...at(-63, 12), rand() * 6);
    // The guard: at the gate, along the way in, before the pavilion's door, and round the outside.
    for (const s of [-1, 1]) { guards.push([...at(HW + 2.9, s * 3.6), face(1, 0)], [...at(HW - 3.4, s * 3.4), face(0, -s)]); for (let a = HW - 9; a > 8; a -= 4.2) guards.push([...at(a, s * 4.3), face(0, -s)]); guards.push([...at(-10.5, s * 3.3), face(1, 0)]); }
    for (let k = 0; k < 22; k++) { const u = (k / 22) * 4, i = Math.floor(u), t = u - i, p = C[i], q = C[(i + 1) % 4], m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], d = Math.hypot(m[0] - o[0], m[1] - o[1]), e = [m[0] + ((m[0] - o[0]) / d) * 2.6, m[1] + ((m[1] - o[1]) / d) * 2.6]; if (Math.hypot(m[0] - gate[0], m[1] - gate[1]) > 12) guards.push([...e, Math.atan2(m[0] - o[0], m[1] - o[1])]); }
    // The Janissaries' tents in ordered lines on three sides, the way to the gate left open.
    let n = 0; const cap = isMobile ? 160 : 420;
    for (let v = 0; v < 11 && n < cap; v++) for (const u of [-1, 1, 0]) { const a = (v % 2 ? 1 : -1) * Math.ceil(v / 2) * 27, b = u * 96; if (!u && a > -HW - 16) continue; const p = at(a, b); if (!outsideLand(...p)) continue; n += camp.rows(...p, [tx, tz], [fx, fz], 2, 9, { kind: 'bell', hue: hues[0], chief: v % 3 === 0 && u ? 'pavilion' : null, chiefHue: RED }); }
    for (let k = 0; k < 4; k++) { const p = at(-HW - 34 - k * 27, 0); if (n < cap && outsideLand(...p)) n += camp.rows(...p, [tx, tz], [fx, fz], 2, 9, { kind: 'bell', hue: hues[1] }); }
    zones.push([...o, 235]); for (let a = 90; a < 560; a += 60) zones.push([...at(a, 0), 62]);
  }

  // ---- The camps of the wings: Karadja Pasha with the men of Rumelia to the north, Ishak Pasha with those of Anatolia to the south. ----
  for (const [q, c, lord] of [[0.2, GREEN, '#e8e0ce'], [0.8, '#b98f3e', RED]]) {
    const f = front[Math.floor(front.length * q)]; for (const d of [760, 700, 840, 640]) { const x = f.x + f.nx * d, z = f.z + f.nz * d; if (!outsideLand(x, z)) continue; const it = camp.tent('great', x, z, Math.atan2(-f.nx, -f.nz), c); if (!it) continue; for (const s of [-1, 1]) { camp.banner(x - f.nx * 11 + f.tx * 5 * s, z - f.nz * 11 + f.tz * 5 * s, c); camp.tent('pavilion', x + f.tx * 24 * s, z + f.tz * 24 * s, Math.atan2(-f.nx, -f.nz), lord); guards.push([x - f.nx * 10.5 + f.tx * 2.6 * s, z - f.nz * 10.5 + f.tz * 2.6 * s, Math.atan2(-f.nx, -f.nz)]); } zones.push([x, z, 48]); break; }
  }

  // ---- Zaganos Pasha's troops on the hills beyond the Horn, behind Galata ----
  {
    const a = toXZ([28.9560, 41.0300]), b = toXZ([28.9700, 41.0420]), clear = (x, z) => land(x, z) && inPatch(x, z) && !pointIn(galataPoly, x, z); let units = 0;
    for (let t = 0; t < 300 && units < (isMobile ? 6 : 17); t++) {
      const cx = a[0] + rand() * (b[0] - a[0]), cz = a[1] + rand() * (b[1] - a[1]), q = rand() * Math.PI; if (![0, 1, 2, 3, 4, 5, 6, 7].every((k) => clear(cx + Math.cos(k * 0.785) * 55, cz + Math.sin(k * 0.785) * 55))) continue;
      if (camp.rows(cx, cz, [Math.cos(q), Math.sin(q)], [-Math.sin(q), Math.cos(q)], 2, 4 + Math.floor(rand() * 5), { kind: rand() < 0.7 ? 'bell' : 'oval', hue: hues[units % 3], chief: units % 2 ? 'pavilion' : null, chiefHue: units % 4 === 1 ? GREEN : RED }) > 3) units++;
    }
  }

  // ---- The batteries and the line before them ----
  const DITCH = 118, line = LAND_WALL.map(toXZ), big = Math.max(0, Math.min(nE - 1, Math.floor((rom / front.length) * nE)));
  for (let i = 0; i < nE; i++) {
    const f = i === big ? fr : front[Math.floor(((i + 0.5) / nE) * front.length)], great = i === big, d = DITCH + (great ? 16 : 11), x = f.x + f.nx * d, z = f.z + f.nz * d;
    if (outsideLand(x, z) && !solids.taken(x, z, 6)) spots.push({ kind: great ? 'great' : i % 3 === 1 ? 'bombard' : 'gun', x, z, yaw: Math.atan2(-f.nx, -f.nz) });
  }
  const P = offsetLine(line.slice(1), DITCH, front.side), L = W.stretch(P, front.side, [-6, 0, 14], 40);
  if (L) { W.siegeLine({ st: stations(L, front.side, 7.2), off: 0, gun: (x, z) => spots.some((q) => Math.hypot(q.x - x, q.z - z) < (q.kind === 'great' ? 11 : 7.5)) }); W.dug(L, front.side, -2.2, 2.2); }

  return { gunD: DITCH + 14, troopD: DITCH + 70, rom, guards, centre: o, gate: [o[0] + fx * HW, o[1] + fz * HW], keep: (x, z) => zones.some(([a, b, q]) => Math.hypot(a - x, b - z) < q) };
}
