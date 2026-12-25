// Siege scenery for the replay diorama: earthworks, stakes and wagon lines from a replay's 'wall' lines (town
// walls are in boardWalls.js), which units hold which wall, and the photographed masonry of forts and bridges.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { R, bx, bz, pointInPoly } from './board.js';
import { isBridge } from '../../data/rivers.js';
import { loadPbrSet, WALL_LAYERS, LAYER_SIZE_M } from '../../render/pbr.js';

const STONE_D = [0.62, 0.58, 0.52];

export function part(geo, pos, yaw, color, scale) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (g.attributes.uv) g.deleteAttribute('uv');
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(...(scale || [1, 1, 1])));
  g.applyMatrix4(m);
  g.computeVertexNormals();
  const n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set(color, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** Works that were never masonry curtain walls: earth banks, palisades and stakes, wagon lines, low field walls. */
export function fieldWork(f) {
  const t = (f.label || '').toLowerCase();
  return /entrench|earthwork|circumvallation|redoubt/.test(t) ? 'earth' : /palisade|stakes/.test(t) ? 'stakes' : /carts|wagon/.test(t) ? 'carts' : /minefield|guns|\bdike\b/.test(t) ? 'none' : /park wall|enclosure|mirabello/.test(t) ? 'field' : null;
}
const EARTH = [0.15, 0.115, 0.066], TURF = [0.085, 0.1, 0.035], LOG = [0.13, 0.082, 0.045], DRY = [0.42, 0.4, 0.36], PALE = [0.3, 0.21, 0.12];

/** The field works of a replay, following the ground. */
function fieldWorks(replay, heightFn, unitBox) {
  const parts = []; let seed = 5; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const f of replay.features) {
    const kind = f.type === 'wall' && !f.dashed && !isBridge(f) && f.points?.length >= 2 ? fieldWork(f) : null;
    if (!kind || kind === 'none') continue;
    const step = kind === 'stakes' ? 0.0055 : kind === 'carts' ? 0.036 : 0.02;
    for (let i = 0; i < f.points.length - 1; i++) {
      const [x0, y0] = f.points[i], [x1, y1] = f.points[i + 1], L = Math.hypot(x1 - x0, y1 - y0) || 1, n = Math.max(1, Math.round(L / step)), yaw = Math.atan2(-(bz(y1) - bz(y0)), bx(x1) - bx(x0)), seg = (L / n) * R;
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, X = bx(x), Z = bz(y), g = heightFn(x, y);
        if (g < -0.004) continue; // not through a river
        if (kind === 'earth') { // a bank thrown up from its ditch, turf on the back slope
          const b = new THREE.BufferGeometry(), w = 0.021, h = 0.0165, s = seg * 0.53;
          const q = [[-s, -0.004, -w], [s, -0.004, -w], [s, h, -0.006], [-s, h, -0.006], [-s, h, 0.006], [s, h, 0.006], [s, -0.004, w], [-s, -0.004, w]], F = [[0, 3, 2], [0, 2, 1], [3, 4, 5], [3, 5, 2], [4, 7, 6], [4, 6, 5], [0, 7, 4], [0, 4, 3], [1, 2, 5], [1, 5, 6]];
          b.setAttribute('position', new THREE.Float32BufferAttribute(F.flat().flatMap((j) => q[j]), 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(F.length * 9), 3));
          parts.push(part(b, [X, g, Z], yaw, EARTH.map((c, j) => c * 0.55 + TURF[j] * 0.45)));
        } else if (kind === 'stakes') {
          const h = 0.026 + rnd() * 0.007; parts.push(part(new THREE.CylinderGeometry(0.0021, 0.0025, h, 6), [X, g + h / 2 - 0.002, Z], rnd() * 3, LOG)); parts.push(part(new THREE.ConeGeometry(0.0021, 0.0055, 6), [X, g + h + 0.0007, Z], 0, PALE)); if (k % 2) parts.push(part(unitBox, [X, g + 0.016, Z], yaw, LOG, [seg * 2.05, 0.0016, 0.0056]));
        } else if (kind === 'carts') {
          parts.push(part(unitBox, [X, g + 0.014, Z], yaw, LOG, [0.029, 0.0075, 0.013])); parts.push(part(unitBox, [X, g + 0.0105, Z], yaw, EARTH, [0.036, 0.0015, 0.0025]));
          for (const e of [-1, 1]) for (const o of [-0.009, 0.009]) { const c = Math.cos(yaw), s = Math.sin(yaw), lz = e * 0.008; parts.push(part(new THREE.CylinderGeometry(0.0075, 0.0075, 0.0014, 14).rotateX(Math.PI / 2), [X + o * c + lz * s, g + 0.0075, Z - o * s + lz * c], yaw, LOG)); }
        } else parts.push(part(unitBox, [X, g + 0.0085, Z], yaw, DRY, [seg * 1.03, 0.025, 0.0062]), part(unitBox, [X, g + 0.0215, Z], yaw, STONE_D, [seg * 1.03, 0.0018, 0.0082]));
      }
    }
  }
  return parts;
}
/** The solid walls of a replay (dashed lines such as boom chains are left as painted lines; bridges are built in bridges.js). */
export function wallLines(replay) {
  return replay.features.filter((f) => f.type === 'wall' && !f.dashed && !isBridge(f) && !fieldWork(f) && f.points?.length >= 2);
}

/** The field works of a replay as one mesh, following the board relief; the walls of towns are in boardWalls.js. */
export function fieldWorkGeometry(replay, heightFn) {
  const parts = fieldWorks(replay, heightFn, new THREE.BoxGeometry(1, 1, 1));
  return parts.length ? mergeGeometries(parts) : null;
}

/** Distance from (x, y) to a polyline, with the nearest point and the line's direction there. */
export function nearestOnLine(pts, x, y) {
  let best = { d: Infinity, px: 0, py: 0, tx: 1, ty: 0 };
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1e-9;
    const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / L2));
    const px = x0 + dx * t, py = y0 + dy * t, d = Math.hypot(x - px, y - py);
    if (d < best.d) { const L = Math.sqrt(L2); best = { d, px, py, tx: dx / L, ty: dy / L }; }
  }
  return best;
}

/** The posts of n men round a town wall: [x, y, facing outwards], from the place `from` (0–1) of its length on. */
export function ringPosts(ring, n, from = 0) {
  const P = ring.points, len = P.slice(1).map((p, i) => Math.hypot(p[0] - P[i][0], p[1] - P[i][1])), all = len.reduce((a, b) => a + b, 0);
  return Array.from({ length: n }, (_, i) => {
    let s = (((i + 0.5) / n + from) % 1) * all, k = 0; while (k < len.length - 1 && s > len[k]) s -= len[k++];
    const w = s / len[k], x = P[k][0] + (P[k + 1][0] - P[k][0]) * w, y = P[k][1] + (P[k + 1][1] - P[k][1]) * w, ox = (P[k + 1][1] - P[k][1]) / len[k], oy = -(P[k + 1][0] - P[k][0]) / len[k];
    return [x - ox * 0.004, y - oy * 0.004, Math.atan2(ox, oy)];
  });
}

/** Which side of the wall a point lies on (sign of the cross product at the nearest segment). */
export function sideOf(pts, x, y) {
  const n = nearestOnLine(pts, x, y);
  return Math.sign(n.tx * (y - n.py) - n.ty * (x - n.px)) || 1;
}

/**
 * For a siege, the defenders standing at a wall man it: returns, per unit id, the wall line they hold
 * (or nothing). A unit holds a wall while it stays within 0.2 board units of it.
 */
export function garrisonWalls(replay, units) {
  const walls = wallLines(replay);
  const map = new Map();
  if (!walls.length) return map;
  const town = replay.features.find((f) => f.type === 'town' && !/^to\s/i.test(f.label || ''));
  for (const u of units) {
    if (!['inf', 'arch'].includes(u.kind)) continue;
    const near = walls.map((w) => ({ w, n: nearestOnLine(w.points, u.x, u.y) })).sort((a, b) => a.n.d - b.n.d)[0];
    if (near.n.d > 0.2) continue;
    // Defenders: on the same side of the wall as the town (or, with no town, the side nearer the board centre's far half).
    const P = near.w.points, e = P[P.length - 1], inTown = P.length > 4 && Math.hypot(P[0][0] - e[0], P[0][1] - e[1]) < 0.01 ? pointInPoly(u.x, u.y, P) : town ? sideOf(near.w.points, u.x, u.y) === sideOf(near.w.points, town.at[0], town.at[1]) : true;
    if (inTown) map.set(u.un.id, near.w.points);
  }
  return map;
}

// ---------------------------------------------------------------- masonry
/**
 * Photo-scanned masonry for the board's walls, towers, forts and landmarks (the Poly Haven wall
 * scans of the Ground View, CC0), projected triplanar in board space at miniature scale (one
 * metre ≈ 0.0037 board units, as the walls' height). Vertex colour picks and tints the scan: brick
 * red takes the brick scan (Byzantine bands, Vienna's bastions), stone the site's stone; sloped
 * and domed roofs keep their colour with a fine course pattern.
 */
export function boardMasonryMaterial({ stone = 'castle_wall_varriation', textureSize = 1024 } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  const blank = new THREE.DataArrayTexture(new Uint8Array([128, 128, 255, 255]), 1, 1, 1);
  blank.needsUpdate = true;
  const u = {
    tMCol: { value: blank }, tMNH: { value: blank }, uMOn: { value: 0 },
    uMStone: { value: Math.max(0, WALL_LAYERS.indexOf(stone)) }, uMBrick: { value: WALL_LAYERS.indexOf('castle_brick_02_red') },
    uMTile: { value: (LAYER_SIZE_M[stone] || 2) * 0.0037 }, uMBTile: { value: LAYER_SIZE_M.castle_brick_02_red * 0.0037 },
  };
  // The block scan of the Theodosian Walls is reddish; their limestone is pale grey-buff.
  const pale = stone === 'medieval_blocks_02'; u.uMSat = { value: pale ? 0.12 : 1 }; u.uMGain = { value: pale ? 0.72 : 1 };
  loadPbrSet('wall', textureSize).then((set) => { u.tMCol.value = set.col; u.tMNH.value = set.nh; u.uMOn.value = 1; }).catch(() => {});
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMP; varying vec3 vMN;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvMP = position; vMN = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        precision highp sampler2DArray;
        uniform sampler2DArray tMCol; uniform sampler2DArray tMNH; uniform float uMOn; uniform float uMSat; uniform float uMGain;
        uniform float uMStone; uniform float uMBrick; uniform float uMTile; uniform float uMBTile;
        varying vec3 vMP; varying vec3 vMN;
        vec4 triM(sampler2DArray t, vec3 p, vec3 w, float l, float tile) {
          return texture(t, vec3(p.zy / tile, l)) * w.x + texture(t, vec3(p.xy / tile, l)) * w.z + texture(t, vec3(p.xz / tile, l)) * w.y;
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float mK = 0.0; vec3 mW = vec3(0.0); float mL = uMStone; float mT = uMTile;
        {
          vec3 c = diffuseColor.rgb;
          vec3 an = abs(normalize(vMN));
          float sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
          bool brick = c.r > c.g * 1.6 && c.r > 0.45;
          bool stoneC = sat < 0.2 && c.r > 0.35;
          float roofish = smoothstep(0.35, 0.6, an.y) * step(an.y, 0.985);
          mK = uMOn * (brick || stoneC ? 1.0 : 0.0) * (1.0 - roofish);
          if (brick) { mL = uMBrick; mT = uMBTile; }
          mW = pow(an, vec3(4.0)); mW /= dot(mW, vec3(1.0));
          if (mK > 0.0) {
            vec3 sc = triM(tMCol, vMP, mW, mL, mT).rgb;
            if (!brick) sc = mix(vec3(dot(sc, vec3(0.333))), sc, uMSat) * uMGain;
            float l = dot(c, vec3(0.333));
            diffuseColor.rgb = mix(c, sc * mix(vec3(1.0), c / max(l, 0.01), 0.35) * (l / 0.62) * 1.25, mK);
          } else if (roofish > 0.5) {
            float row = fract(vMP.y / 0.0016);
            diffuseColor.rgb *= 0.85 + 0.15 * smoothstep(0.0, 0.3, row);
          }
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (mK > 0.0) {
          vec2 tn = (triM(tMNH, vMP, mW, mL, mT).xy * 2.0 - 1.0) * 0.9;
          vec3 nW = normalize(vMN);
          vec3 T = normalize(abs(nW.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : cross(vec3(0.0, 1.0, 0.0), nW));
          vec3 B = cross(nW, T);
          vec3 pn = normalize(nW + T * tn.x + B * tn.y);
          normal = normalize(mix(normal, normalize((viewMatrix * vec4(pn, 0.0)).xyz), mK));
        }`);
  };
  m.customProgramCacheKey = () => 'board-masonry';
  return m;
}

/** The stone scan that suits a board's site. */
export function boardStoneFor(replay, battle) {
  if (replay.features.some((f) => f.type === 'wall' && /theodosian/i.test(f.label || ''))) return 'medieval_blocks_02';
  if (battle.lat < 40) return 'large_sandstone_blocks';
  return 'castle_wall_varriation';
}
