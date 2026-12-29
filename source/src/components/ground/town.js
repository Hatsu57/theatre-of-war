// Towns of the ground view: a street plan (districts, streets, blocks, plots), the land use it paints on
// the terrain, and the houses, which come from the Blender kits (scripts/blender/houses.py).
//
// Houses stand wall to wall along the streets, back to back round yards. Within `nearR` of the eye the fully
// modelled house is drawn; beyond it a light version baked from the same model, in 640 m cells.
import * as THREE from 'three';
import { loadAsset, releaseAsset, loadImageAsset } from '../../utils/assets.js';

// Footprints (metres along the street × depth) by kit; must match houses.py. use: relative frequency.
const KITS = {
  byz: [['gable2', 7, 9, 5], ['tall3', 5.6, 9.4, 5], ['hip', 10, 8.5, 3], ['shops', 12, 7.4, 2.2], ['low', 6.5, 7, 2.6], ['court', 13, 13, 1.1], ['mansion', 14, 10.5, 0.7], ['shed2', 6, 8, 4], ['church', 12, 17, 0]],
  north: [['jetty3', 6, 10.4, 5, 1250], ['jetty2', 6.6, 9.8, 5, 1100], ['narrow', 5.2, 11.4, 4, 1250], ['stone', 7, 10, 2.4, 1000], ['brick', 7, 10.5, 2.4, 1250], ['eaves', 11, 7.5, 2, 1150], ['thatch', 10, 6, 6, 0, 1400], ['thatch2', 7, 8, 6, 0, 1400], ['church', 12, 27, 0]],
  flat: [['cube2', 8, 9.4, 4], ['cube1', 7, 7.5, 4], ['cube3', 9.5, 10.4, 3], ['courtyard', 13, 12, 1.6], ['souk', 12, 7, 1.4]],
  // Seventeenth century to 1945; the last four are shelled shells (the replay board sets its own frequencies).
  urban: [['house3', 8.6, 11, 4, 0, 1945], ['house3b', 11.2, 11, 2.6], ['house2', 8.1, 9.5, 3.4], ['terrace', 6.2, 10, 1.5, 1700], ['tenement', 14.1, 12.5, 2.6, 1850], ['tenement2', 12.1, 12, 1.8, 1850], ['cottage', 11.6, 7, 0], ['cottage2', 10, 6.5, 0], ['barn', 15.6, 8.5, 0], ['izba', 8, 9, 0], ['works', 20.6, 13, 0], ['ruin3', 9.2, 10.5, 0], ['ruin5', 13.2, 12, 0], ['ruin2', 8.7, 9, 0], ['ruin1', 9.2, 7, 0]],
};
/** The house types of a kit: { name, w, d, v (index in the kit) }. */
export const kitKinds = (kit) => KITS[kit].map(([name, w, d], v) => ({ name, w, d, v }));
const CELL = 640;

const segDist = (px, pz, ax, az, bx, bz) => {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - ax - t * dx, pz - az - t * dz);
};

/**
 * Lays out a town. inside(x, z): within the walls and buildable; free(x, z): nothing else stands there;
 * density(x, z): 0..1 share of plots built up; avenues: polylines [[x, z], ...] kept open as wide streets.
 * Returns { kit, houses: [{ v, x, z, r, y }], trees: [[x, z]], mask, box }.
 */
export function planTown({ bounds, inside, free, density, avenues = [], kit, year, rand, H, cap, maskSize, squares = [], outlines = [], from, kinds: given }) {
  const [x0, x1, z0, z1] = bounds;
  const kinds = given || KITS[kit].map(([name, w, d, use, from = 0, to = 9999], v) => ({ name, w, d, v, use: year >= from && year < to ? use : 0 }));
  const total = kinds.reduce((a, k) => a + k.use, 0);
  const pick = () => { let r = rand() * total; for (const k of kinds) { r -= k.use; if (r < 0) return k; } return kinds[0]; };
  const churchKind = kinds.find((k) => k.name === 'church');
  const segs = avenues.flatMap((a) => a.slice(1).map((p, i) => [a[i][0], a[i][1], p[0], p[1]]));
  const onAvenue = (x, z, r) => segs.some((s) => segDist(x, z, ...s) < r);
  // The land-use mask, painted as the plan is laid out: R paved, G yards and lanes, B gardens and fields.
  const half = Math.max(x1 - x0, z1 - z0) / 2 + 20, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const S = Math.min(maskSize, 2 ** Math.ceil(Math.log2((half * 2) / 1.1)));
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const c2 = cv.getContext('2d', { willReadFrequently: true });
  const k = S / (2 * half), X = (x) => (x - cx + half) * k, Z = (z) => (z - cz + half) * k;
  const quad = (pts, col) => { c2.fillStyle = col; c2.beginPath(); pts.forEach(([x, z], i) => (i ? c2.lineTo(X(x), Z(z)) : c2.moveTo(X(x), Z(z)))); c2.closePath(); c2.fill(); };
  for (const o of outlines) quad(o, '#005096'); // open ground within the walls
  // Paved squares round the great buildings: [x, z, radius].
  c2.fillStyle = '#ff0000';
  for (const [x, z, r] of squares) { c2.beginPath(); c2.arc(X(x), Z(z), r * k, 0, 7); c2.fill(); }
  // Districts: each its own street direction, meeting along wider crooked streets.
  const D = Math.min(430, Math.max(170, half * 0.42)), seeds = [];
  for (let gz = z0 - D; gz < z1 + D; gz += D) for (let gx = x0 - D; gx < x1 + D; gx += D) {
    const sx = gx + (0.2 + rand() * 0.6) * D, sz = gz + (0.2 + rand() * 0.6) * D;
    // Streets follow and cross the slope of the ground.
    const e = 60, dx = H(sx + e, sz) - H(sx - e, sz), dz = H(sx, sz + e) - H(sx, sz - e);
    seeds.push([sx, sz, Math.hypot(dx, dz) > 3 ? Math.atan2(dz, dx) + (rand() - 0.5) * 0.25 : rand() * 1.57]);
  }
  const owner = (x, z) => {
    let a = -1, da = Infinity, db = Infinity;
    for (let i = 0; i < seeds.length; i++) { const d = (x - seeds[i][0]) ** 2 + (z - seeds[i][1]) ** 2; if (d < da) { db = da; da = d; a = i; } else if (d < db) db = d; }
    return [a, (Math.sqrt(db) - Math.sqrt(da)) / 2];
  };
  const houses = [], trees = [];
  const ok = (x, z) => inside(x, z) && free(x, z);
  const [fx, fz] = from || [cx, cz], R = D * 0.95, order = seeds.map((_, i) => i).sort((a, b) => Math.hypot(seeds[a][0] - fx, seeds[a][1] - fz) - Math.hypot(seeds[b][0] - fx, seeds[b][1] - fz)); // from the old centre outwards
  let blocks = 0;
  for (const si of order) {
    const [sx, sz, ang] = seeds[si], ca = Math.cos(ang), sa = Math.sin(ang);
    const W = (u, v) => [sx + u * ca - v * sa, sz + u * sa + v * ca];
    let v = -R;
    while (v < R) {
      const bd = 20 + rand() * 7; let u = -R + rand() * 20;
      while (u < R) {
        const bw = 36 + rand() * 30, [mx, mz] = W(u + bw / 2, v + bd / 2);
        const [o, edge] = owner(mx, mz);
        if (o === si && edge > 1 && ok(mx, mz)) {
          blocks++;
          const q = [W(u, v), W(u + bw, v), W(u + bw, v + bd), W(u, v + bd)];
          const dn = density(mx, mz), whole = q.every(([x, z]) => ok(x, z) && owner(x, z)[0] === si);
          if (rand() < dn) {
            quad([W(u - 2.6, v - 2.6), W(u + bw + 2.6, v - 2.6), W(u + bw + 2.6, v + bd + 2.6), W(u - 2.6, v + bd + 2.6)], '#ff0000');
            quad(q, '#00ff00');
            if (churchKind && whole && rand() < 0.045) {
              // A parish church in its own small square, its apse to the east.
              const y = Math.min(H(mx, mz), ...q.map(([x, z]) => H(x, z)));
              houses.push({ v: churchKind.v, x: mx, z: mz, r: -Math.PI / 2 + (rand() - 0.5) * 0.3, y: Math.max(y, H(mx, mz) - 1.2) });
              for (let t = 0; t < 4; t++) { const [tx, tz] = W(u + (t % 2 ? 4 : bw - 4), v + (t > 1 ? 4 : bd - 4)); trees.push([tx, tz]); }
            } else {
              for (const side of [1, -1]) {
                let a = u + rand() * 0.8;
                while (a < u + bw - 4.8) {
                  let kd = pick();
                  if (a + kd.w > u + bw + 0.6) kd = kinds.filter((x) => x.use && a + x.w <= u + bw + 0.6).sort(() => rand() - 0.5)[0];
                  if (!kd) break;
                  const depth = Math.min(kd.d, bd / 2 + 1.5), set = rand() * 0.5, vv = side > 0 ? v + bd - depth / 2 - set : v + depth / 2 + set;
                  const [hx, hz] = W(a + kd.w / 2, vv);
                  const [ho, he] = owner(hx, hz);
                  if (ho === si && he > kd.w * 0.5 && ok(hx, hz) && ok(...W(a, vv)) && ok(...W(a + kd.w, vv)) && !onAvenue(hx, hz, 5 + kd.d / 2) && rand() < 0.965) {
                    const ys = [H(...W(a, vv - depth / 2)), H(...W(a + kd.w, vv - depth / 2)), H(...W(a, vv + depth / 2)), H(...W(a + kd.w, vv + depth / 2))];
                    // Set by the street side, dug a little into a slope.
                    houses.push({ v: kd.v, x: hx, z: hz, r: side > 0 ? -ang : -ang + Math.PI, y: Math.max(Math.min(...ys), Math.max(...ys) - 2.4) });
                  } else if (rand() < 0.4) trees.push([hx, hz]);
                  a += kd.w + (rand() < 0.12 ? 1.5 + rand() * 2 : 0.05);
                }
              }
              if (rand() < 0.4) trees.push(W(u + rand() * bw, v + bd / 2 + (rand() - 0.5) * 3));
            }
          } else {
            // Gardens, vineyards, orchards and ruins' ground inside the walls.
            quad(q, `rgb(0,0,${150 + Math.floor(rand() * 105)})`);
            if (rand() < 0.35) for (let t = 0; t < 7; t++) trees.push(W(u + rand() * bw, v + rand() * bd));
          }
        }
        u += bw + 3.4 + (rand() < 0.15 ? 2.5 : 0);
      }
      v += bd + 3.8 + (rand() < 0.2 ? 3 : 0);
    }
    if (houses.length >= cap) break;
  }
  const open = trees.filter(([x, z]) => !onAvenue(x, z, 8.5));
  // The great avenues over the lanes.
  c2.strokeStyle = '#ff0000'; c2.lineJoin = c2.lineCap = 'round'; c2.lineWidth = Math.max(2, 9 * k);
  for (const a of avenues) { c2.beginPath(); a.forEach(([x, z], i) => (i ? c2.lineTo(X(x), Z(z)) : c2.moveTo(X(x), Z(z)))); c2.stroke(); }
  // A small copy for the page's own questions (does grass grow here?): 1 paved or built, 2 garden, 0 outside.
  const LS = Math.min(S, 2048), lc = document.createElement('canvas'); lc.width = lc.height = LS;
  const l2 = lc.getContext('2d', { willReadFrequently: true }); l2.drawImage(cv, 0, 0, LS, LS);
  const px = l2.getImageData(0, 0, LS, LS).data, use = new Uint8Array(LS * LS);
  for (let i = 0; i < use.length; i++) use[i] = px[i * 4] > 90 || px[i * 4 + 1] > 90 ? 1 : px[i * 4 + 2] > 60 ? 2 : 0;
  const landUse = (x, z) => { const a = Math.floor(((x - cx + half) / (2 * half)) * LS), b = Math.floor(((z - cz + half) / (2 * half)) * LS); return a >= 0 && b >= 0 && a < LS && b < LS ? use[b * LS + a] : 0; };
  const mask = new THREE.CanvasTexture(cv);
  mask.flipY = false; mask.generateMipmaps = true; mask.minFilter = THREE.LinearMipmapLinearFilter; mask.anisotropy = 8;
  return { kit, houses, trees: open, mask, box: new THREE.Vector4(cx, cz, half, 1), blocks, landUse };
}

function decode(raw) {
  const bin = atob(raw.bin), a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  const geo = ({ n, t, p, u, q, i }) => {
    const g = new THREE.BufferGeometry(), P = new Int16Array(a.buffer, p, n * 3), pos = new Float32Array(n * 3);
    for (let k = 0; k < pos.length; k++) pos[k] = P[k] / 100;
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(a.buffer, u, n * 2), 2, true));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(a.buffer, q, n * 4), 4, true));
    const I = new Uint32Array(a.buffer, i, t);
    g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(I) : new Uint32Array(I), 1));
    g.computeBoundingSphere();
    return g;
  };
  return raw.parts.map((e) => ({ ...e, near: geo(e.near), far: geo(e.far) }));
}

/** The solid core of each house for occlude.js: sheets along its two middles, up to the lowest point of the roof above them. */
function cores(parts, houses, occ) {
  const N = 20, plan = parts.map(({ far: g }) => {
    if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox, P = g.attributes.position, I = g.index, sx = (b.max.x - b.min.x) / N, sz = (b.max.z - b.min.z) / N, h = new Float32Array(N * N).fill(-1);
    for (let i = 0; i < I.count; i += 3) { // the roof, looked at from above
      const [a, c, d] = [I.getX(i), I.getX(i + 1), I.getX(i + 2)], x0 = P.getX(a), z0 = P.getZ(a), x1 = P.getX(c), z1 = P.getZ(c), x2 = P.getX(d), z2 = P.getZ(d), q = (x1 - x0) * (z2 - z0) - (x2 - x0) * (z1 - z0); if (Math.abs(q) < 1e-5) continue;
      for (let v = Math.max(0, Math.floor((Math.min(z0, z1, z2) - b.min.z) / sz)); v < N && b.min.z + v * sz < Math.max(z0, z1, z2); v++) for (let u = Math.max(0, Math.floor((Math.min(x0, x1, x2) - b.min.x) / sx)); u < N && b.min.x + u * sx < Math.max(x0, x1, x2); u++) {
        const x = b.min.x + (u + 0.5) * sx, z = b.min.z + (v + 0.5) * sz, s = ((x - x0) * (z2 - z0) - (x2 - x0) * (z - z0)) / q, t = ((x1 - x0) * (z - z0) - (x - x0) * (z1 - z0)) / q;
        if (s >= 0 && t >= 0 && s + t <= 1) h[v * N + u] = Math.max(h[v * N + u], P.getY(a) + (P.getY(c) - P.getY(a)) * s + (P.getY(d) - P.getY(a)) * t);
      }
    }
    const line = (f) => { let best = null; for (let w = 6; w < 14; w++) for (const e of [1, 2, 3, 4]) { let m = 1e9; for (let i = e; i < N - e; i++) m = Math.min(m, f(i, w)); if (m > 2.5 && (!best || m * (N - 2 * e) > best.v)) best = { v: m * (N - 2 * e), m, w, e }; } return best; };
    const A = line((i, w) => h[w * N + i]), B = line((i, w) => h[i * N + w]), out = [];
    if (A) out.push([b.min.x + A.e * sx, b.min.z + (A.w + 0.5) * sz, b.max.x - A.e * sx, b.min.z + (A.w + 0.5) * sz, A.m]);
    if (B) out.push([b.min.x + (B.w + 0.5) * sx, b.min.z + B.e * sz, b.min.x + (B.w + 0.5) * sx, b.max.z - B.e * sz, B.m]);
    return out;
  });
  for (const o of houses) { const c = Math.cos(o.r), s = Math.sin(o.r); for (const [x0, z0, x1, z1, y] of plan[o.v]) occ.add(o.x + x0 * c + z0 * s, o.z - x0 * s + z0 * c, o.x + x1 * c + z1 * s, o.z - x1 * s + z1 * c, o.y + y * 0.95, o.y + y * 0.95, 450); }
}

/** Loads a kit: { parts: [{ near, far }], maps: { near, nearN, far, farN } }; near: also the full-size textures. */
export async function loadHouseKit(kit, { aniso = 8, near = true } = {}) {
  const N = `models/houses-${kit}`, img = (n, on = true) => (on ? loadImageAsset(n) : null);
  const [raw, c, n, fc, fn] = await Promise.all([loadAsset(`${N}.geo`), img(N, near), img(`${N}-n`, near), img(`${N}-far`), img(`${N}-far-n`)]);
  const parts = decode(raw);
  releaseAsset(`${N}.geo`);
  const tex = (im, srgb) => {
    if (!im) return null;
    const t = new THREE.Texture(im);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = aniso; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true;
    return t;
  };
  return { parts, maps: { near: tex(c, true), nearN: tex(n), far: tex(fc, true), farN: tex(fn) } };
}

/** Loads the kit and builds the instanced houses for a plan. */
export async function buildTown(plan, { rand, nearR = 170, aniso = 8, shadow = true }) {
  const kit = await loadHouseKit(plan.kit, { aniso }), { parts } = kit, maps = [kit.maps.near, kit.maps.nearN, kit.maps.far, kit.maps.farN];
  const uEye = { value: new THREE.Vector3(1e9, 0, 0) }, uNearR = { value: nearR };
  // Light houses standing where the detailed ones are drawn fold away in the vertex shader.
  const fold = (m, key) => {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uEye = uEye; sh.uniforms.uNearR = uNearR;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uEye;\nuniform float uNearR;')
        .replace('#include <project_vertex>', '#include <project_vertex>\n  if (distance(instanceMatrix[3].xz, uEye.xz) < uNearR) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);');
    };
    m.customProgramCacheKey = () => key;
    return m;
  };
  const nearMat = new THREE.MeshStandardMaterial({ map: maps[0], normalMap: maps[1], roughness: 0.92, side: THREE.FrontSide });
  // Fine grain at arm's length, where the atlas alone would look soft.
  nearMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vObj = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vObj;
      float gh(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float gn(vec3 x) {
        vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(gh(i), gh(i + vec3(1.0, 0.0, 0.0)), f.x), mix(gh(i + vec3(0.0, 1.0, 0.0)), gh(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
          mix(mix(gh(i + vec3(0.0, 0.0, 1.0)), gh(i + vec3(1.0, 0.0, 1.0)), f.x), mix(gh(i + vec3(0.0, 1.0, 1.0)), gh(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
      }`).replace('#include <map_fragment>', `#include <map_fragment>
      {
        float gd = 1.0 - smoothstep(4.0, 22.0, length(vViewPosition));
        if (gd > 0.0) {
          vec3 gp = vObj + 60.0;
          float g1 = gn(gp * 34.0) * 0.6 + gn(gp * 95.0) * 0.4;
          diffuseColor.rgb *= 1.0 + (g1 - 0.5) * 0.55 * gd;
        }
      }`);
  };
  nearMat.customProgramCacheKey = () => 'town-near';
  const farMat = fold(new THREE.MeshStandardMaterial({ map: maps[2], normalMap: maps[3], roughness: 0.92, side: THREE.DoubleSide }), 'town-far');
  const farDepth = fold(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), 'town-far-depth');
  nearMat.userData.objRange = farMat.userData.objRange = true; // towns are drawn at any distance
  const group = new THREE.Group();
  group.name = 'town';
  const o = new THREE.Object3D(), col = new THREE.Color(), cells = new Map(), byV = parts.map(() => 0);
  for (const h of plan.houses) {
    o.position.set(h.x, h.y, h.z); o.rotation.set(0, h.r, 0); const s = 0.95 + rand() * 0.1; o.scale.set(1, s, 1); o.updateMatrix();
    h.m = o.matrix.clone();
    const l = 0.72 + rand() * 0.5, w = (rand() - 0.5) * 0.26;
    h.c = [l * (1 + w), l, l * (1 - w * 1.2)];
    byV[h.v]++;
    const key = `${h.v},${Math.floor(h.x / CELL)},${Math.floor(h.z / CELL)}`;
    let a = cells.get(key); if (!a) cells.set(key, (a = [])); a.push(h);
  }
  const inst = (g, mat, count) => { const m = new THREE.InstancedMesh(g, mat, count); m.castShadow = shadow; m.receiveShadow = true; m.raycast = () => {}; return m; };
  for (const list of cells.values()) {
    const m = inst(parts[list[0].v].far, farMat, list.length);
    m.customDepthMaterial = farDepth;
    list.forEach((h, i) => { m.setMatrixAt(i, h.m); m.setColorAt(i, col.setRGB(...h.c)); });
    m.computeBoundingSphere();
    group.add(m);
  }
  const near = parts.map((p, v) => {
    const m = inst(p.near, nearMat, Math.max(1, Math.min(byV[v], 420)));
    m.setColorAt(0, col.setRGB(1, 1, 1)); m.count = 0; m.frustumCulled = false; m.visible = false;
    group.add(m);
    return m;
  });
  // Houses by 80 m square, to find the ones round the eye quickly.
  const grid = new Map(), G = 80;
  for (const h of plan.houses) { const key = `${Math.floor(h.x / G)},${Math.floor(h.z / G)}`; let a = grid.get(key); if (!a) grid.set(key, (a = [])); a.push(h); }
  const last = new THREE.Vector3(1e9, 0, 0); let round = [], stamp = -1;
  /** The houses round the eye that are drawn in detail; looked up again every few metres. */
  function refill(p, k) {
    const ground = plan.houses.length ? Math.max(0, p.y - 60) : 0; // high above, the light houses are enough
    const r = Math.max(0, nearR * k - ground);
    if (Math.hypot(p.x - last.x, p.z - last.z) < 6 && Math.abs(r - uNearR.value) < 6) return false;
    last.set(p.x, p.y, p.z); uEye.value.copy(last); uNearR.value = r; round = [];
    if (r <= 1) return true;
    const used = near.map(() => 0), found = [];
    for (let gx = Math.floor((p.x - r) / G); gx <= Math.floor((p.x + r) / G); gx++) for (let gz = Math.floor((p.z - r) / G); gz <= Math.floor((p.z + r) / G); gz++) for (const h of grid.get(`${gx},${gz}`) || []) {
      const d = Math.hypot(h.x - p.x, h.z - p.z);
      if (d < r) found.push([d, h]);
    }
    found.sort((a, b) => a[0] - b[0]);
    for (const [d, h] of found) { if (used[h.v] >= near[h.v].instanceMatrix.count) { uNearR.value = Math.min(uNearR.value, d); break; } used[h.v]++; round.push(h); }
    return true;
  }
  return {
    group, plan,
    /** Its houses stop whoever walks into them. */
    solid(solids, occ) {
      if (occ) cores(parts, plan.houses, occ);
      const bb = parts.map((p) => { p.near.computeBoundingBox(); return p.near.boundingBox; });
      for (const h of plan.houses) { const b = bb[h.v], c = Math.cos(h.r), s = Math.sin(h.r), x = (b.min.x + b.max.x) / 2, z = (b.min.z + b.max.z) / 2, e = 0.45; solids.block(h.x + x * c + z * s, h.z - x * s + z * c, h.r, (b.max.x - b.min.x) / 2 - e, (b.max.z - b.min.z) / 2 - e, h.y - 3, h.y + b.max.y); }
    },
    update(view, k = 1) {
      const p = view, moved = refill(view, k);
      if (!moved && stamp === view.stamp) return; stamp = view.stamp;
      // Of the houses round the eye, only those in the picture (or throwing a shadow into it).
      const used = near.map(() => 0);
      for (const h of round) { if (!view.sees(h.x, h.y + 5, h.z, 13, Math.hypot(h.x - p.x, h.z - p.z) < view.shadow ? 11 : 0)) continue; const m = near[h.v]; m.setMatrixAt(used[h.v], h.m); m.setColorAt(used[h.v]++, col.setRGB(...h.c)); }
      near.forEach((m, v) => { m.count = used[v]; m.visible = used[v] > 0; if (!used[v]) return; for (const [a, q] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, used[v] * q); a.needsUpdate = true; } });
    },
    dispose() {
      group.children.forEach((m) => m.dispose()); parts.forEach((p) => { p.near.dispose(); p.far.dispose(); });
      maps.forEach((t) => t.dispose()); nearMat.dispose(); farMat.dispose(); farDepth.dispose();
    },
  };
}
