// Procedural soldier and horse meshes for the replay: anatomically proportioned bodies (about
// 7½ heads tall), modelled faces (brow, eye sockets, nose, cheekbones, lips, chin, ears, eyes),
// hair, beards and moustaches, clothing cut per period (tunics, coats with skirts or tails,
// trousers, breeches, gaiters, puttees, boots) and armour (mail, lamellar, segmented plate,
// cuirasses, full plate). Every vertex is bound to the skeleton in soldierRig.js, so the GPU can
// pose it. Two levels of detail: LOD 0 for figures near the camera, LOD 1 for the crowd.
import { FOLD } from './cloth.js';
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { B, PIV, HAND_C } from './soldierRig.js';
import { figureData, partGeometry, refineJoints } from './figureParts.js';

// ---------- material ids (read by the soldier shader) ----------
export const M = { cloth: 0, skin: 1, steel: 2, mail: 3, leather: 4, wood: 5, hair: 6, eye: 7, coat: 8, cloth2: 9, iron: 10, felt: 11, mane: 12, brass: 13, face: 14, hide: 15, lamellar: 16, segment: 17, brig: 18, silk: 19, legs: 20, tartan: 21, shield: 22, fur: 23 };

export const col = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

// ---------- builder ----------
function indexed(g) {
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  if (!g.index) g = mergeVertices(g, 1e-6);
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}

/**
 * Collects parts. Each part: geometry (rest space unless `xf` maps it there), colour, material,
 * option group, and skinning: a bone, or a function (pos) → [boneA, boneB, weightB].
 */
export class Builder {
  constructor(lod = 0) { this.partLod = lod; this.lod = Math.min(lod, 2); this.parts = []; this.tag = null; /* userData for parts added from now on (see figureBind.js) */ }
  add(geo, { bone = 0, skin = null, col: c = [1, 1, 1], mat = M.cloth, opt = 0, xf = null, colFn = null, tag = null } = {}) {
    let g = indexed(geo.clone());
    if (xf) g.applyMatrix4(xf);
    const n = g.attributes.position.count, pos = g.attributes.position;
    const cA = new Float32Array(n * 3), sA = new Float32Array(n * 3), mA = new Float32Array(n * 2), tA = new Float32Array(n * 3);
    const v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(pos, i);
      const cc = colFn ? colFn(v, c) : c;
      cA[i * 3] = cc[0]; cA[i * 3 + 1] = cc[1]; cA[i * 3 + 2] = cc[2];
      const s = skin ? skin(v) : [bone, bone, 0];
      sA[i * 3] = s[0]; sA[i * 3 + 1] = s[1]; sA[i * 3 + 2] = s[2];
      mA[i * 2] = mat; mA[i * 2 + 1] = opt; tA[i * 3 + 2] = 1;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cA, 3));
    g.setAttribute('aSkin', new THREE.BufferAttribute(sA, 3));
    g.setAttribute('aMO', new THREE.BufferAttribute(mA, 2));
    g.setAttribute('aTex', new THREE.BufferAttribute(tA, 3));
    g.userData = { ...this.tag, ...tag, opt };
    this.parts.push(g);
    return this;
  }
  /** Add a Blender-made part (figureParts.js). */
  part(name, o = {}) { const g = partGeometry(name, this.partLod, o); if (g && g.index.count) { if (!this.partLod) refineJoints(g); g.userData = { ...this.tag, ...o.tag, opt: o.opt || 0, fold: FOLD[name] || 0 }; this.parts.push(g); } return this; }
  build() {
    const g = mergeGeometries(this.parts, false);
    this.parts.forEach((p) => p.dispose());
    g.computeBoundingSphere();
    return g;
  }
}

// ---------- shape helpers ----------
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Loft of elliptical rings stacked along y: rings = [[y, rx, rz, cz, cx?], ...] (bottom to top).
 * theta0/theta1 limit the sweep (radians, 0 = +z front, increasing towards +x).
 */
export function loftY(rings, seg, { cap0 = false, cap1 = false, theta0 = 0, theta1 = Math.PI * 2, shape = null } = {}) {
  const full = theta1 - theta0 >= Math.PI * 2 - 1e-6;
  const cols = full ? seg : seg + 1;
  const pos = [], idx = [];
  for (const r of rings) {
    for (let j = 0; j < cols; j++) {
      const th = theta0 + (theta1 - theta0) * (j / seg);
      let k = 1;
      if (shape) k = shape(th, r[0]);
      pos.push((r[4] || 0) + Math.sin(th) * r[1] * k, r[0], r[3] + Math.cos(th) * r[2] * k);
    }
  }
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < seg; j++) {
    const a = i * cols + j, b = i * cols + ((j + 1) % cols), c = (i + 1) * cols + j, d = (i + 1) * cols + ((j + 1) % cols);
    idx.push(a, c, b, b, c, d);
  }
  const addCap = (ri, up) => {
    const r = rings[ri], ci = pos.length / 3;
    pos.push(r[4] || 0, r[0], r[3]);
    for (let j = 0; j < seg; j++) {
      const a = ri * cols + j, b = ri * cols + ((j + 1) % cols);
      if (up) idx.push(ci, a, b); else idx.push(ci, b, a);
    }
  };
  if (cap0) addCap(0, false);
  if (cap1) addCap(rings.length - 1, true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Tube along a path of points with per-point radius (rx, rz scale optional), parallel-transported frames. */
export function sweep(points, radii, seg, { cap0 = true, cap1 = true, flat = 1 } = {}) {
  const pos = [], idx = [];
  const n = points.length;
  let normal = null;
  const T = [], N = [], Bn = [];
  for (let i = 0; i < n; i++) {
    const t = (i < n - 1 ? points[i + 1].clone().sub(points[i]) : points[i].clone().sub(points[i - 1])).normalize();
    if (i > 0 && i < n - 1) t.add(points[i].clone().sub(points[i - 1]).normalize()).normalize();
    if (!normal) { normal = Math.abs(t.y) < 0.9 ? V3(0, 1, 0).cross(t).normalize() : V3(1, 0, 0).cross(t).normalize(); }
    else { const b = normal.clone().cross(t); normal = t.clone().cross(b).normalize(); }
    T.push(t); N.push(normal.clone()); Bn.push(t.clone().cross(normal).normalize());
  }
  for (let i = 0; i < n; i++) {
    const r = radii[i];
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * Math.PI * 2;
      const p = points[i].clone().addScaledVector(N[i], Math.cos(a) * r).addScaledVector(Bn[i], Math.sin(a) * r * flat);
      pos.push(p.x, p.y, p.z);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) {
    const a = i * seg + j, b = i * seg + ((j + 1) % seg), c = (i + 1) * seg + j, d = (i + 1) * seg + ((j + 1) % seg);
    idx.push(a, b, c, b, d, c);
  }
  const cap = (i, end) => {
    const ci = pos.length / 3; const p = points[i];
    pos.push(p.x, p.y, p.z);
    for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + ((j + 1) % seg); if (end) idx.push(ci, a, b); else idx.push(ci, b, a); }
  };
  if (cap0) cap(0, false);
  if (cap1) cap(n - 1, true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function ellipsoid(rx, ry, rz, ws = 10, hs = 8) { return new THREE.SphereGeometry(1, ws, hs).scale(rx, ry, rz); }
export const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
export const TR = (x, y, z, rx = 0, ry = 0, rz = 0, s = [1, 1, 1]) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V3(...s));

// ---------- torso surface (shared by clothing, armour and straps) ----------
export let TORSO = [
  // y, half width, half depth, z centre
  [0.495, 0.086, 0.064, -0.006], [0.53, 0.09, 0.068, -0.008], [0.565, 0.088, 0.064, -0.004], [0.6, 0.079, 0.058, 0.0],
  [0.645, 0.081, 0.058, 0.004], [0.695, 0.091, 0.062, 0.008], [0.745, 0.101, 0.066, 0.011], [0.785, 0.108, 0.063, 0.007],
  [0.815, 0.1, 0.054, 0.0], [0.835, 0.07, 0.044, 0.0], [0.85, 0.036, 0.034, 0.004],
];
/** Belts, straps and packs follow the measured outline of the real clothing. */
export function useMeasuredBody() {
  if (figureData()?.torso?.length > 6) TORSO = figureData().torso;
  HEAD_C[2] = 0.026; HEAD_C[1] = 0.94;
}
export function torsoRing(y) {
  for (let i = 0; i < TORSO.length - 1; i++) {
    const a = TORSO[i], b = TORSO[i + 1];
    if (y <= b[0] || i === TORSO.length - 2) { const t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0]))); return [y, lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)]; }
  }
  return TORSO[0];
}
/** A point on the torso surface at height y and angle th (0 = front, +x = left), pushed out by `out`. */
export function torsoPt(y, th, out = 0) {
  const r = torsoRing(y);
  return V3(Math.sin(th) * (r[1] + out), y, r[3] + Math.cos(th) * (r[2] + out));
}

// Skin weights for torso-hugging parts: pelvis below the waist, chest above, blended across it.
export const torsoSkin = (v) => {
  if (v.y > 0.842) return [B.chest, B.head, sstep(0.842, 0.9, v.y) * 0.85];
  const w = sstep(0.585, 0.665, v.y);
  return [B.pelvis, B.chest, w];
};
// Skirts and coat tails: hips at the top, following each thigh towards the hem.
export const skirtSkin = (top) => (v) => {
  if (v.y >= top - 0.005) return torsoSkin(v);
  const side = v.x >= 0 ? B.thighL : B.thighR;
  const w = sstep(top, top - 0.2, v.y) * 0.62 * sstep(0.0, 0.05, Math.abs(v.x) + 0.02);
  return [B.pelvis, side, w];
};

/** Elliptic loft hugging the torso between y0 and y1, inflated by `out` (clothes, armour layers). */
export function torsoLayer(y0, y1, out, seg, opts = {}) {
  const rings = [];
  const n = Math.max(2, Math.round((y1 - y0) / 0.03) + 1);
  for (let i = 0; i < n; i++) {
    const y = lerp(y0, y1, i / (n - 1));
    const r = torsoRing(y);
    rings.push([y, r[1] + out, r[2] + out, r[3]]);
  }
  return loftY(rings, seg, opts);
}

// ---------- body ----------
/**
 * spec: {
 *   coat, coatMat, sleeve (colour), sleeveMat, legs, legsMat, bareLegs, boots: { type, col },
 *   skirt: { hem, col, mat, flare, back } (tunic / hauberk skirt / coat skirts),
 *   tails: col (coat tails), collar, cuffs, lapels, waistBelt, plateLimbs, bareArms
 * }
 */
export function addBody(b, spec) {
  const lo = b.lod > 0, lo2 = b.lod > 1;
  const segT = [18, 8, 5][b.lod], segL = [10, 5, 3][b.lod];
  const pick = (arr, idx) => (lo2 ? idx.map((i) => arr[i]) : arr);
  // Torso (shirt/coat/tunic); the shoulders are covered by the sleeves' deltoid caps.
  const torsoRings = TORSO.map((r) => [r[0], r[1], r[2], r[3]]);
  b.add(loftY(torsoRings, segT, { cap0: true }), { skin: torsoSkin, col: spec.coat, mat: spec.coatMat ?? M.cloth, colFn: spec.coatFn });
  // Neck
  const neck = sweep([V3(0, 0.83, 0.002), V3(0, 0.87, 0.006), V3(0, 0.895, 0.008)], [0.031, 0.029, 0.027], segL, { cap0: false, cap1: false });
  b.add(neck, { skin: (v) => [B.chest, B.head, sstep(0.84, 0.89, v.y)], col: [1, 1, 1], mat: M.skin });
  if (spec.collar && !lo2) b.add(sweep([V3(0, 0.825, 0.0), V3(0, 0.86, 0.006)], [0.042, 0.036], segL, { cap0: false, cap1: false }), { skin: (v) => [B.chest, B.head, sstep(0.84, 0.9, v.y) * 0.5], col: spec.collar, mat: M.cloth2 });

  // Arms: shoulder cap, upper arm, elbow, forearm; sleeve colour to the cuff, then the hand.
  for (const s of [1, -1]) {
    const ua = s > 0 ? B.armL : B.armR, fa = s > 0 ? B.foreL : B.foreR, hb = s > 0 ? B.handL : B.handR;
    const sh = PIV[ua], el = PIV[fa], wr = PIV[hb];
    const pts0 = [V3(sh[0] * 0.86, sh[1] + 0.012, sh[2]), V3(sh[0], sh[1] - 0.02, sh[2]), V3(lerp(sh[0], el[0], 0.5), lerp(sh[1], el[1], 0.5), -0.002), V3(el[0], el[1] + 0.02, el[2]), V3(el[0], el[1], el[2]), V3(el[0], el[1] - 0.02, el[2]), V3(lerp(el[0], wr[0], 0.55), lerp(el[1], wr[1], 0.55), -0.002), V3(wr[0], wr[1] + 0.008, wr[2])];
    const rad0 = [0.034, 0.041, 0.036, 0.031, 0.03, 0.03, 0.029, 0.023];
    const ai = [0, 1, 4, 6, 7];
    const pts = pick(pts0, ai), rad = pick(rad0, ai);
    const armSkin = (v) => {
      if (v.y > sh[1] - 0.025) return [ua, B.chest, sstep(sh[1] - 0.025, sh[1] + 0.02, v.y) * 0.45];
      const w = sstep(el[1] + 0.025, el[1] - 0.025, v.y);
      return [ua, fa, w];
    };
    const sleeveCol = spec.sleeve || spec.coat;
    const sleeveMat = spec.sleeveMat ?? spec.coatMat ?? M.cloth;
    if (spec.bareArms) {
      // Short sleeve to above the elbow, bare forearm.
      const k = lo2 ? 3 : 4, k2 = lo2 ? 2 : 2;
      b.add(sweep(pts.slice(0, k), rad.slice(0, k).map((r) => r + 0.004), segL, { cap1: false }), { skin: armSkin, col: sleeveCol, mat: sleeveMat });
      b.add(sweep(pts.slice(k2), rad.slice(k2), segL, { cap0: false }), { skin: armSkin, col: [1, 1, 1], mat: M.skin });
    } else {
      b.add(sweep(pts, rad, segL), { skin: armSkin, col: sleeveCol, mat: sleeveMat });
      if (spec.cuffs && !lo2) b.add(sweep([V3(lerp(el[0], wr[0], 0.6), lerp(el[1], wr[1], 0.6), -0.002), V3(wr[0], wr[1] + 0.006, wr[2])], [0.031, 0.027], segL), { bone: fa, col: spec.cuffs, mat: M.cloth2 });
    }
    if (spec.plateLimbs && !lo2) {
      // Rerebrace, couter and vambrace over the sleeve.
      b.add(sweep(pts.slice(1, 4), [0.045, 0.04, 0.035], segL), { skin: armSkin, col: spec.plateLimbs, mat: M.steel });
      b.add(ellipsoid(0.034, 0.03, 0.036, segL, 6), { bone: fa, xf: T(el[0], el[1], el[2] - 0.004), col: spec.plateLimbs, mat: M.steel });
      b.add(sweep(pts.slice(5), [0.034, 0.033, 0.027], segL), { bone: fa, col: spec.plateLimbs, mat: M.steel });
      b.add(ellipsoid(0.058, 0.04, 0.056, segL, 6), { skin: armSkin, xf: T(sh[0] * 1.05, sh[1] + 0.005, 0), col: spec.plateLimbs, mat: M.steel });
    }
    // Hand: a closed fist with the thumb over the fingers.
    const hc = V3(wr[0] + HAND_C[0] * s, wr[1] + HAND_C[1], wr[2] + HAND_C[2]);
    const handCol = spec.gloves || [1, 1, 1], handMat = spec.gloves ? (spec.glovesMat ?? M.leather) : M.skin;
    b.add(ellipsoid(0.019, 0.034, 0.027, [10, 6, 4][b.lod], [8, 4, 3][b.lod]), { bone: hb, xf: T(hc.x, hc.y + 0.006, hc.z), col: handCol, mat: handMat });
    if (!lo) {
      b.add(ellipsoid(0.021, 0.016, 0.03, 8, 6), { bone: hb, xf: T(hc.x - s * 0.002, hc.y - 0.018, hc.z + 0.002), col: handCol, mat: handMat });
      b.add(ellipsoid(0.008, 0.016, 0.009, 6, 5), { bone: hb, xf: TR(hc.x + s * 0.012, hc.y - 0.006, hc.z + 0.02, 0.5, 0, -s * 0.4), col: handCol, mat: handMat });
    }
  }

  // Legs: hip, thigh, knee, calf, ankle.
  for (const s of [1, -1]) {
    const th = s > 0 ? B.thighL : B.thighR, sh = s > 0 ? B.shinL : B.shinR;
    const hp = PIV[th], kn = PIV[sh];
    const pts0 = [V3(hp[0] * 0.8, 0.565, -0.004), V3(hp[0], 0.52, -0.002), V3(hp[0] * 1.04, 0.42, 0.004), V3(kn[0], 0.32, kn[2]), V3(kn[0], kn[1], kn[2]), V3(kn[0], 0.25, kn[2] - 0.004), V3(kn[0] * 1.02, 0.19, kn[2] - 0.01), V3(kn[0] * 1.02, 0.11, -0.002), V3(kn[0] * 1.03, 0.065, 0)];
    const rad0 = [0.07, 0.07, 0.058, 0.046, 0.044, 0.044, 0.046, 0.034, 0.029];
    const li = [0, 2, 4, 6, 8];
    const pts = pick(pts0, li), rad = pick(rad0, li);
    const legSkin = (v) => {
      if (v.y > 0.49) return [th, B.pelvis, sstep(0.49, 0.57, v.y) * 0.6];
      return [th, sh, sstep(kn[1] + 0.03, kn[1] - 0.03, v.y)];
    };
    const legCol = spec.bareLegs ? [1, 1, 1] : spec.legs;
    const legMat = spec.bareLegs ? M.skin : spec.legsMat ?? M.cloth2;
    b.add(sweep(pts, rad, segL, { cap0: false }), { skin: legSkin, col: legCol, mat: legMat });
    if (spec.plateLimbs && !lo2) {
      b.add(sweep(pts.slice(1, 4), [0.074, 0.064, 0.05], segL), { skin: legSkin, col: spec.plateLimbs, mat: M.steel });
      b.add(ellipsoid(0.046, 0.04, 0.05, segL, 6), { bone: sh, xf: T(kn[0], kn[1], kn[2] + 0.01), col: spec.plateLimbs, mat: M.steel });
      b.add(sweep(pts.slice(5, 9), [0.05, 0.051, 0.04, 0.034], segL), { bone: sh, col: spec.plateLimbs, mat: M.steel });
    }
    addFoot(b, s, sh, kn, spec.boots || { type: 'shoe', col: col('#2a211a') }, spec);
  }

  // Skirts: tunic hem, hauberk skirt, coat skirts, surcoat.
  if (spec.skirt) addSkirt(b, spec.skirt, segT);
  if (spec.tails) {
    // Coat tails at the back (18th–19th c.), turned back to show the lining.
    b.add(loftY([[0.43, 0.075, 0.07, -0.016], [0.5, 0.088, 0.072, -0.012], [0.6, 0.084, 0.064, -0.002]], lo ? 6 : 12, { theta0: Math.PI * 0.62, theta1: Math.PI * 1.38 }), { skin: skirtSkin(0.6), col: spec.tails, mat: M.cloth });
  }
  if (spec.waistBelt) b.add(torsoLayer(0.585, 0.615, 0.007, segT), { skin: torsoSkin, col: spec.waistBelt, mat: M.leather });
}

function addFoot(b, s, sh, kn, boots, spec) {
  const lo = b.lod > 0;
  const x = kn[0] * 1.03;
  const dark = boots.col || col('#2a211a');
  if (b.lod > 1) {
    b.add(new THREE.BoxGeometry(0.05, 0.05, 0.14), { bone: sh, xf: T(x, 0.025, 0.035), col: dark, mat: M.leather });
    if (boots.type === 'boot' || boots.type === 'gaiter' || boots.type === 'puttee') b.add(new THREE.CylinderGeometry(0.048, 0.036, (boots.high || 0.2) - 0.04, 4), { bone: sh, xf: T(x, ((boots.high || 0.2) + 0.04) / 2, -0.004), col: boots.type === 'boot' ? dark : boots.gaiter || boots.puttee || spec.legs, mat: M.cloth2 });
    return;
  }
  const footRings = [];
  const n = lo ? 3 : 6;
  for (let i = 0; i <= n; i++) {
    const t = i / n, z = lerp(-0.038, 0.115, t);
    const h = lerp(0.062, 0.022, sstep(0.2, 1, t)), w = lerp(0.024, 0.027, Math.sin(t * Math.PI)) * (t > 0.85 ? 0.8 : 1);
    footRings.push([z, w, h]);
  }
  // Foot as a loft along z (rotate the y-loft): build rings of (x half-width, height) then map.
  const rings = footRings.map(([z, w, h]) => [z, w, h / 2, h / 2]);
  const g = loftY(rings, lo ? 6 : 10, { cap0: true, cap1: true });
  // loftY stacks along y with ellipse in x/z; turn it so the stack runs along +z and the sole is flat.
  g.applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI / 2));
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const yy = p.getY(i); p.setY(i, Math.max(0, -yy)); }
  g.computeVertexNormals();
  const footMat = boots.type === 'sandal' ? M.leather : M.leather;
  b.add(g, { bone: sh, xf: T(x, 0, 0), col: dark, mat: footMat });
  // Shafts and wrappings
  const shaft = (y0, y1, r0, r1, c, mat) => b.add(sweep([V3(x, y0, 0), V3(x, (y0 + y1) / 2, -0.004), V3(x, y1, -0.006)], [r0, (r0 + r1) / 2 + 0.002, r1], lo ? 5 : 10), { bone: sh, col: c, mat });
  if (boots.type === 'boot') shaft(0.04, boots.high || 0.27, 0.034, 0.05, dark, M.leather);
  else if (boots.type === 'gaiter') shaft(0.03, 0.2, 0.034, 0.05, boots.gaiter || col('#e5e0d2'), M.cloth2);
  else if (boots.type === 'puttee') shaft(0.05, 0.22, 0.033, 0.049, boots.puttee || spec.legs, M.cloth2);
  else if (boots.type === 'sandal' && !lo) shaft(0.04, 0.12, 0.031, 0.036, dark, M.leather);
  else if (boots.type === 'ankle') shaft(0.04, 0.1, 0.032, 0.036, dark, M.leather);
}

export function addSkirt(b, sk, segT) {
  const top = sk.top || 0.6, hem = sk.hem;
  const fl = sk.flare ?? 1;
  const rings = [];
  const n = 5;
  for (let i = 0; i <= n; i++) {
    const t = i / n, y = lerp(hem, top, t);
    const r = torsoRing(Math.max(0.495, y));
    const grow = (1 - t) * 0.03 * fl;
    rings.push([y, r[1] + (sk.out ?? 0.008) + grow, r[2] + (sk.out ?? 0.008) + grow * 0.9, r[3] - (1 - t) * 0.006]);
  }
  const opts = sk.back ? { theta0: Math.PI * 0.55, theta1: Math.PI * 1.45 } : {};
  b.add(loftY(rings, segT, opts), { skin: skirtSkin(top), col: sk.col, mat: sk.mat ?? M.cloth, opt: sk.opt || 0, tag: { cloth: 1 + Math.round((sk.out ?? 0.008) / 0.01), tails: Boolean(sk.back) } });
}

// ---------- head ----------
export const HEAD_C = [0, 0.937, 0.01]; // moved to the modelled head's centre once the real figures load
export const HEAD_R = [0.05, 0.064, 0.058];

/** Head with a modelled face. Vertex colours are skin modulators (lips, sockets); hair separate. */
export function addHead(b, spec = {}) {
  const lo = b.lod > 0, lo2 = b.lod > 1;
  const [cx, cy, cz] = HEAD_C, [rx, ry, rz] = HEAD_R;
  const g = new THREE.SphereGeometry(1, [26, 9, 6][b.lod], [20, 7, 4][b.lod]);
  const p = g.attributes.position;
  const colors = [];
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let c = [1, 1, 1];
    // jaw narrower than the cranium, chin forward, back of the skull fuller
    if (y < 0) { x *= 1 - 0.22 * Math.pow(-y, 1.4); z += 0.08 * (-y) * Math.max(0, z); }
    if (z < 0 && y > -0.2) z *= 1.07;
    if (y < -0.55) y = -0.55 - (-0.55 - y) * 0.7;
    if (!lo && z > 0.2) {
      const front = sstep(0.2, 0.75, z);
      const ax = Math.abs(x);
      let d = 0;
      // nose: ridge from the brow to the tip, nostril wings
      d += 0.27 * Math.exp(-((x / 0.11) ** 2)) * sstep(0.22, 0.05, y) * sstep(-0.32, -0.12, y) * front;
      d += 0.05 * Math.exp(-(((ax - 0.1) / 0.06) ** 2) - (((y + 0.24) / 0.06) ** 2)) * front;
      // brow ridge
      d += 0.07 * Math.exp(-(((y - 0.17) / 0.07) ** 2)) * sstep(0.62, 0.3, ax) * front;
      // eye sockets
      const es = Math.exp(-(((ax - 0.34) / 0.13) ** 2) - (((y - 0.05) / 0.09) ** 2));
      d -= 0.075 * es * front;
      // cheekbones
      d += 0.045 * Math.exp(-(((ax - 0.46) / 0.12) ** 2) - (((y + 0.08) / 0.1) ** 2)) * front;
      // lips and the groove between them, chin
      const lip = Math.exp(-((x / 0.24) ** 2)) * Math.exp(-(((y + 0.43) / 0.07) ** 2));
      d += 0.035 * lip * front;
      d -= 0.03 * Math.exp(-((x / 0.2) ** 2)) * Math.exp(-(((y + 0.43) / 0.018) ** 2)) * front;
      d += 0.05 * Math.exp(-((x / 0.22) ** 2) - (((y + 0.66) / 0.1) ** 2)) * front;
      const len = Math.hypot(x, y, z) || 1;
      x += (x / len) * d; y += (y / len) * d * 0.4; z += (z / len) * d;
      // colour: lips redder, sockets and the nostrils a shade darker, cheeks warmer
      const lipC = Math.exp(-((x / 0.2) ** 2)) * Math.exp(-(((y + 0.43) / 0.045) ** 2)) * front;
      c = [1 - 0.12 * lipC - 0.06 * es, 1 - 0.32 * lipC - 0.1 * es, 1 - 0.3 * lipC - 0.08 * es];
      const cheek = Math.exp(-(((ax - 0.42) / 0.14) ** 2) - (((y + 0.2) / 0.12) ** 2)) * front;
      c = [c[0], c[1] - 0.05 * cheek, c[2] - 0.05 * cheek];
    }
    p.setXYZ(i, cx + x * rx, cy + y * ry, cz + z * rz);
    colors.push(c);
  }
  g.computeVertexNormals();
  let ci = 0;
  b.add(g, { bone: B.head, mat: M.skin, colFn: () => colors[ci++] });
  // ears
  if (!lo2) for (const s of [1, -1]) b.add(ellipsoid(0.008, 0.02, 0.013, lo ? 5 : 8, lo ? 4 : 6), { bone: B.head, xf: TR(cx + s * rx * 0.97, cy - 0.004, cz - 0.004, 0, s * 0.25, 0), col: [0.96, 0.9, 0.88], mat: M.skin });
  if (!lo) {
    // eyes (white, iris), brows
    for (const s of [1, -1]) {
      const ex = cx + s * 0.017, ey = cy + 0.003, ez = cz + rz * 0.83;
      b.add(ellipsoid(0.0072, 0.0058, 0.006, 8, 6), { bone: B.head, xf: T(ex, ey, ez), col: [0.92, 0.9, 0.86], mat: M.eye });
      b.add(ellipsoid(0.0038, 0.0038, 0.002, 8, 6), { bone: B.head, xf: T(ex, ey, ez + 0.0052), col: spec.iris || [0.18, 0.13, 0.09], mat: M.eye });
      b.add(ellipsoid(0.011, 0.0028, 0.004, 8, 4), { bone: B.head, xf: TR(cx + s * 0.018, cy + 0.0135, cz + rz * 0.88, 0, 0, -s * 0.12), col: [0.8, 0.8, 0.8], mat: M.hair });
    }
  }
  // hair: a cap with the hairline above the forehead, longer at the back
  if (spec.hair !== false) {
    const hg = new THREE.SphereGeometry(1, [22, 9, 6][b.lod], [12, 5, 3][b.lod], 0, Math.PI * 2, 0, 1.95);
    const hp = hg.attributes.position;
    for (let i = 0; i < hp.count; i++) {
      let x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i);
      // raise the hairline at the front and temples
      if (z > 0) y = Math.max(y, -0.35 + 0.65 * sstep(0.0, 0.9, z) - 0.35 * sstep(0.5, 0.95, Math.abs(x)));
      hp.setXYZ(i, cx + x * (rx + 0.004), cy + 0.002 + y * (ry + 0.004), cz - 0.002 + z * (rz + 0.004));
    }
    hg.computeVertexNormals();
    b.add(hg, { bone: B.head, col: [1, 1, 1], mat: M.hair, opt: spec.hairOpt || 0 });
  }
  if (!lo) {
    // beard (option 1): over the jaw and chin; moustache (option 2)
    const bg = new THREE.SphereGeometry(1, 22, 12, Math.PI * 0.02, Math.PI * 0.96, 1.72, 1.1);
    const bp = bg.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      let x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i);
      // follow the jaw (narrower below, chin forward) as the head does
      x *= 1 - 0.22 * Math.pow(Math.max(0, -y), 1.4);
      z += 0.08 * Math.max(0, -y) * Math.max(0, z);
      // the beard grows below the cheekbones: high on the jaw at the sides, under the lip in front
      const ax = Math.abs(x), front = z > 0.55 ? 1 : 0;
      const top = -0.2 - 0.3 * Math.max(0, 1 - ax / 0.5) * front;
      // a clear mouth: lips and the skin just above the chin stay bare
      const mouth = front && ax < 0.26 && y > -0.56 && y < -0.33;
      const k = y > top || mouth ? 0.86 : 1; // tuck those vertices inside the head
      bp.setXYZ(i, cx + x * (rx + 0.004) * k, cy + y * (ry + 0.005) * (y > top ? 0.97 : 1), cz + z * (rz + 0.006) * k);
    }
    bg.computeVertexNormals();
    b.add(bg, { bone: B.head, col: [1, 1, 1], mat: M.hair, opt: 1 });
    b.add(ellipsoid(0.017, 0.0045, 0.006, 8, 4), { bone: B.head, xf: TR(cx, cy - 0.021, cz + rz * 0.97, 0.2, 0, 0), col: [1, 1, 1], mat: M.hair, opt: 2 });
  }
}

// ---------- horse ----------
const HORSE_COAT = [1, 1, 1];
/** Horse in horse space (+z forward, hooves at y = 0), bones 13–24. tack: { cloth, saddle, caparison, barding } */
export function addHorse(b, tack = {}) {
  const lo = b.lod > 0, lo2 = b.lod > 1;
  const seg = [16, 8, 6][b.lod];
  const bodySkin = () => [B.horse, B.horse, 0];
  // barrel, along z: rings [z, half width, half height, centre y]
  const R = [[-0.68, 0.06, 0.07, 0.83], [-0.64, 0.13, 0.15, 0.8], [-0.55, 0.17, 0.2, 0.77], [-0.38, 0.185, 0.21, 0.745], [-0.15, 0.19, 0.215, 0.725], [0.1, 0.185, 0.22, 0.73], [0.3, 0.165, 0.22, 0.765], [0.44, 0.13, 0.19, 0.81], [0.5, 0.09, 0.14, 0.85]];
  const body = loftY(R.map(([z, w, h, cy]) => [z, w, h, 0, 0]), seg, { cap0: true, cap1: true });
  // loftY ellipse is in x/z around a y-stack: rotate so the stack runs along z; then offset each ring's centre height
  body.applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI / 2));
  // After rotateX(π/2): (x, y, z) → (x, -z, y). Stack value (y) became z; ellipse depth became -y.
  {
    const p = body.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const zz = p.getZ(i);
      // centre height interpolated along the barrel
      let cy = R[0][3];
      for (let k = 0; k < R.length - 1; k++) if (zz >= R[k][0] && zz <= R[k + 1][0] + 1e-6) cy = lerp(R[k][3], R[k + 1][3], (zz - R[k][0]) / (R[k + 1][0] - R[k][0]));
      if (zz > R[R.length - 1][0]) cy = R[R.length - 1][3];
      // belly a touch rounder, back flatter
      let y = p.getY(i);
      if (y > 0) y *= 0.92;
      p.setY(i, cy - y);
    }
    body.computeVertexNormals();
  }
  b.add(body, { skin: bodySkin, col: HORSE_COAT, mat: M.coat });
  // neck: from the shoulders up and forward to the poll
  const neckPts = [V3(0, 0.84, 0.38), V3(0, 0.98, 0.5), V3(0, 1.12, 0.6), V3(0, 1.26, 0.69), V3(0, 1.31, 0.72)];
  const neckR = [0.15, 0.12, 0.095, 0.075, 0.065];
  const ng = sweep(neckPts, neckR, seg, { cap0: false, cap1: true, flat: 0.55 });
  b.add(ng, { skin: (v) => [B.neck, B.horse, sstep(0.95, 0.82, v.y) * 0.8], col: HORSE_COAT, mat: M.coat });
  // head: poll to muzzle
  const headPts = [V3(0, 1.33, 0.7), V3(0, 1.3, 0.78), V3(0, 1.22, 0.88), V3(0, 1.13, 0.96), V3(0, 1.09, 0.99)];
  const hg = sweep(headPts, [0.062, 0.066, 0.056, 0.048, 0.042], lo2 ? 4 : seg, { flat: 0.72 });
  b.add(hg, { bone: B.hhead, col: HORSE_COAT, mat: M.coat });
  b.add(ellipsoid(0.04, 0.035, 0.03, lo ? 6 : 10, 6), { bone: B.hhead, xf: T(0, 1.09, 0.98), col: [0.55, 0.5, 0.48], mat: M.coat });
  for (const s of [1, -1]) {
    b.add(new THREE.ConeGeometry(0.018, 0.07, 6), { bone: B.hhead, xf: TR(s * 0.03, 1.38, 0.69, -0.2, 0, -s * 0.2), col: HORSE_COAT, mat: M.coat });
    if (!lo) b.add(ellipsoid(0.012, 0.012, 0.01, 6, 5), { bone: B.hhead, xf: T(s * 0.052, 1.27, 0.8), col: [0.05, 0.04, 0.04], mat: M.eye });
  }
  // mane and forelock, tail
  const manePts = [V3(0, 0.95, 0.4), V3(0, 1.08, 0.5), V3(0, 1.2, 0.6), V3(0, 1.33, 0.68)];
  b.add(sweep(manePts.map((v) => v.clone().add(V3(0, 0.07, -0.05))), [0.02, 0.026, 0.024, 0.016], lo ? 4 : 6, { flat: 1.8 }), { skin: (v) => [B.neck, B.horse, sstep(0.98, 0.9, v.y) * 0.7], col: [1, 1, 1], mat: M.mane });
  const tailPts = [V3(0, 0.84, -0.67), V3(0, 0.76, -0.75), V3(0, 0.62, -0.79), V3(0, 0.48, -0.8), V3(0, 0.38, -0.79)];
  b.add(sweep(tailPts, [0.035, 0.04, 0.045, 0.04, 0.02], lo ? 5 : 8, { flat: 0.8 }), { bone: B.tail, col: [1, 1, 1], mat: M.mane });
  // legs
  const leg = (s, front) => {
    const u = front ? (s > 0 ? B.lfU : B.rfU) : (s > 0 ? B.lhU : B.rhU);
    const l = u + 1;
    const pu = PIV[u], pl = PIV[l];
    const x = pu[0] * 1.0;
    let pts, rad;
    if (front) {
      pts = [V3(x, 0.74, pu[2] - 0.03), V3(x, 0.6, pu[2]), V3(x, 0.45, pu[2] + 0.01), V3(x, pl[1] + 0.01, pl[2]), V3(x, pl[1] - 0.02, pl[2]), V3(x, 0.18, pl[2] - 0.005), V3(x, 0.1, pl[2] - 0.002), V3(x, 0.07, pl[2] + 0.012)];
      rad = [0.075, 0.062, 0.046, 0.038, 0.035, 0.026, 0.028, 0.03];
    } else {
      pts = [V3(x, 0.8, pu[2] + 0.04), V3(x, 0.68, pu[2] - 0.01), V3(x, 0.52, pu[2] - 0.08), V3(x, pl[1] + 0.02, pl[2]), V3(x, pl[1] - 0.02, pl[2]), V3(x, 0.2, pl[2] + 0.02), V3(x, 0.1, pl[2] + 0.04), V3(x, 0.07, pl[2] + 0.055)];
      rad = [0.11, 0.095, 0.06, 0.042, 0.038, 0.027, 0.028, 0.03];
    }
    const skin = (v) => (v.y > (front ? 0.62 : 0.68) ? [u, B.horse, sstep(front ? 0.62 : 0.68, 0.8, v.y) * 0.7] : [u, l, sstep(pl[1] + 0.03, pl[1] - 0.03, v.y)]);
    const li = [0, 2, 4, 7];
    b.add(sweep(lo2 ? li.map((i) => pts[i]) : pts, lo2 ? li.map((i) => rad[i]) : rad, [9, 5, 3][b.lod], { cap0: false }), { skin, col: HORSE_COAT, mat: M.coat });
    // hoof
    const hz = pts[pts.length - 1].z;
    b.add(new THREE.CylinderGeometry(0.03, 0.038, 0.06, lo ? 6 : 10), { bone: l, xf: T(x, 0.03, hz + 0.004), col: [0.18, 0.15, 0.13], mat: M.leather });
  };
  for (const s of [1, -1]) { leg(s, true); leg(s, false); }
  // tack: saddle cloth, saddle, girth, bridle and reins
  const cloth = tack.cloth || col('#7a1f2a');
  if (tack.caparison) {
    // Heraldic caparison to the hocks (medieval knights).
    const cap = loftY([[-0.62, 0.21, 0.23, 0], [-0.3, 0.225, 0.24, 0], [0.1, 0.22, 0.245, 0], [0.42, 0.2, 0.24, 0]].map(([z, w, h]) => [z, w, h, 0, 0]), seg, {});
    cap.applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI / 2));
    const p = cap.attributes.position;
    for (let i = 0; i < p.count; i++) { let y = p.getY(i); y = -y; p.setY(i, 0.74 + (y < 0 ? y * 0.95 - 0.12 * Math.min(1, -y / 0.24) : y * 0.92 + 0.012)); }
    cap.computeVertexNormals();
    b.add(cap, { bone: B.horse, col: tack.caparison, mat: M.cloth });
  }
  const sc = loftY([[-0.25, 0.2, 0.0, 0], [-0.05, 0.205, 0, 0], [0.18, 0.2, 0, 0]].map(([z, w]) => [z, w, w * 1.18, 0, 0]), seg, { theta0: -Math.PI * 0.5, theta1: Math.PI * 0.5 });
  sc.applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI / 2));
  {
    const p = sc.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = -p.getY(i); p.setY(i, 0.74 + Math.max(y, -0.0) * 0.93 + 0.008 - (y < 0.12 ? (0.12 - y) * 0.6 : 0)); }
    sc.computeVertexNormals();
  }
  b.add(sc, { bone: B.horse, col: cloth, mat: M.cloth });
  if (lo2) return;
  b.add(loftY([[-0.17, 0.1, 0.13, 0], [-0.05, 0.12, 0.135, 0], [0.1, 0.11, 0.13, 0]].map(([z, w, h]) => [z, w, h, 0, 0]), seg, { theta0: -Math.PI * 0.42, theta1: Math.PI * 0.42 }).applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI / 2)).applyMatrix4(T(0, 0.825, 0)), { bone: B.horse, col: tack.saddle || col('#4a3020'), mat: M.leather });
  b.add(ellipsoid(0.035, 0.05, 0.04, 8, 6), { bone: B.horse, xf: T(0, 0.98, 0.14), col: tack.saddle || col('#4a3020'), mat: M.leather });
  b.add(ellipsoid(0.05, 0.045, 0.03, 8, 6), { bone: B.horse, xf: T(0, 0.97, -0.17), col: tack.saddle || col('#4a3020'), mat: M.leather });
  if (!lo) {
    b.add(new THREE.TorusGeometry(0.19, 0.008, 4, 20), { bone: B.horse, xf: TR(0, 0.73, 0.08, 0, Math.PI / 2, 0, [1, 1.12, 1]), col: col('#3a2a1c'), mat: M.leather });
    // bridle: noseband, browband, cheek straps; reins to the rider's hands
    b.add(new THREE.TorusGeometry(0.052, 0.006, 4, 14), { bone: B.hhead, xf: TR(0, 1.13, 0.93, 0.95, 0, 0, [1, 1.25, 1]), col: col('#2a1d14'), mat: M.leather });
    b.add(new THREE.TorusGeometry(0.06, 0.006, 4, 14), { bone: B.hhead, xf: TR(0, 1.3, 0.76, 0.3, 0, 0, [1, 1.1, 1]), col: col('#2a1d14'), mat: M.leather });
    for (const s of [1, -1]) {
      b.add(sweep([V3(s * 0.045, 1.11, 0.95), V3(s * 0.08, 1.02, 0.6), V3(s * 0.06, 1.0, 0.3)], [0.005, 0.005, 0.005], 4), { skin: (v) => [B.hhead, B.neck, sstep(0.85, 0.5, v.z)], col: col('#2a1d14'), mat: M.leather });
      // stirrup leathers and irons
      b.add(sweep([V3(s * 0.17, 0.83, 0.02), V3(s * 0.19, 0.62, 0.04), V3(s * 0.19, 0.5, 0.05)], [0.006, 0.006, 0.006], 4), { bone: B.horse, col: col('#2a1d14'), mat: M.leather });
      b.add(new THREE.TorusGeometry(0.022, 0.005, 4, 10), { bone: B.horse, xf: TR(s * 0.19, 0.48, 0.05, 0, Math.PI / 2, 0), col: col('#8d939a'), mat: M.steel });
    }
  }
}
