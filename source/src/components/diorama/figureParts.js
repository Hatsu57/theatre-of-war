// Blender-made figure parts: a real human body (MakeHuman, CC0) with jointed hands, garments draped by
// cloth simulation, boots, plate, and an anatomical horse (CC0, OpenGameArt "Realtime ranchers").
// Built by scripts/blender/*.py; each part comes in four levels of detail, bound to the skeleton in
// soldierRig.js. Until they have loaded (or if they cannot), the older procedural figures are used.
import * as THREE from 'three';
import { loadAsset, releaseAsset, loadImageAsset } from '../../utils/assets.js';
import { PIV } from './soldierRig.js';

let DATA = null, promise = null; const files = {};
export const figureTextures = { skin: null, horse: null, folds: null };
export const figureData = () => DATA;

function bytes(b64) {
  const bin = atob(b64), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}
function texture(img, aniso) {
  const t = new THREE.Texture(img);
  t.colorSpace = THREE.SRGBColorSpace; t.flipY = true; t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}

const listeners = new Set();
/** Loads the parts once. Resolves true when the realistic figures can be used. */
/** How twelve faces differ from the modelled one (tools/blender/figures_faces.py): angle round the head across, height up, one face above the other. */
function faceMap({ w, h, n, a, y0, y1, s, bin }) {
  const q = new Int8Array(bytes(bin)), d = new Uint16Array(w * h * n * 4), half = THREE.DataUtils.toHalfFloat;
  for (let i = 0; i < w * h * n; i++) for (let k = 0; k < 3; k++) d[i * 4 + k] = half((q[i * 3 + k] / 127) * s * 100); // (hundredths: half floats are finest near one)
  const t = new THREE.DataTexture(d, w, h * n, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  t.userData = { box: new THREE.Vector4(a, y0, y1, n), h }; return t;
}
export function loadFigures({ aniso = 8 } = {}) {
  if (!promise) {
    promise = Promise.all([loadAsset('models/figures'), loadImageAsset('models/figure-skin'), loadImageAsset('models/figure-horse'), loadImageAsset('models/cloth-folds').catch(() => null), loadAsset('models/faces').catch(() => null)]).then(([meta, skin, horse, folds, faces]) => {
      const buf = bytes(meta.bin);
      releaseAsset('models/figures');
      const { piv } = meta;
      PIV[13] = piv.horse; PIV[14] = piv.neck; PIV[15] = piv.hhead; PIV[24] = piv.tail;
      const m = (v) => [-v[0], v[1], v[2]];
      PIV[16] = piv.lfU; PIV[17] = piv.lfL; PIV[18] = m(piv.lfU); PIV[19] = m(piv.lfL);
      PIV[20] = piv.lhU; PIV[21] = piv.lhL; PIV[22] = m(piv.lhU); PIV[23] = m(piv.lhL);
      figureTextures.skin = texture(skin, aniso); figureTextures.horse = texture(horse, aniso);
      if (folds) { const t = figureTextures.folds = texture(folds, Math.min(aniso, 4)); t.colorSpace = THREE.NoColorSpace; t.flipY = false; }
      if (faces) { figureTextures.faces = faceMap(faces); releaseAsset('models/faces'); }
      DATA = { buf, parts: meta.parts, eyes: meta.eyes, torso: meta.torso, back: meta.back, bit: meta.bit };
      listeners.forEach((f) => f());
      return true;
    }).catch((e) => { console.warn('figures', e.message); promise = null; return false; });
  }
  return promise;
}
/** More parts, in a file of their own that only some battles need. Resolves false if it cannot be had (the men then wear simpler things). */
function loadMore(file) {
  files[file] ||= Promise.all([loadFigures(), loadAsset('models/' + file)]).then(([ok, meta]) => {
    releaseAsset('models/' + file);
    if (!ok) { files[file] = null; return false; }
    const buf = bytes(meta.bin);
    for (const [name, levels] of Object.entries(meta.parts)) { levels.buf = buf; DATA.parts[name] = levels; }
    return true;
  }).catch((e) => { console.warn(file, e.message); files[file] = null; return false; });
  return files[file];
}
/** The uniforms of 1700-1945. */
export const loadUniforms = () => loadMore('uniforms');
/** The helmets, hoods and hats before 1700. */
export const loadHelms = () => loadMore('helms');
/** Everything the men of a year need. */
// (from 1670 to 1699 both: the long coat of the regular regiments is among the uniforms, the hats are not)
export const loadFiguresFor = (year) => Promise.all([year >= 1670 ? loadUniforms() : true, year < 1700 ? loadHelms() : true]).then((ok) => ok.every(Boolean) || loadFigures());
export const figuresReady = (year) => Boolean(DATA && (year < 1670 || DATA.parts.uniform) && (year >= 1700 || DATA.parts.m_kettle));
export function onFigures(f) { listeners.add(f); return () => listeners.delete(f); }

/**
 * Which cloth point every point of a turned edge belongs to (its own number for all others). The edge's outer line lies
 * on the cloth's own last points, its inner line is joined to that: whatever moves the cloth has to move all three alike,
 * or the lining comes away as a loose ring.
 */
export function edgeOwners(P, I) {
  const n = P.length / 3, own = new Int32Array(n), seen = new Map(), dup = new Uint8Array(n), near = new Float64Array(n).fill(Infinity), by = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++) { const key = `${P[i * 3]},${P[i * 3 + 1]},${P[i * 3 + 2]}`, f = seen.get(key); if (f === undefined) { seen.set(key, i); own[i] = i; } else { own[i] = f; dup[i] = 1; } }
  for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) {
    let a = I[t + e], b = I[t + ((e + 1) % 3)]; if (dup[a] === dup[b]) continue; if (dup[b]) [a, b] = [b, a];
    const d = (P[a * 3] - P[b * 3]) ** 2 + (P[a * 3 + 1] - P[b * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[b * 3 + 2]) ** 2; if (d < near[b]) { near[b] = d; by[b] = own[a]; }
  }
  for (let i = 0; i < n; i++) if (by[i] >= 0) own[i] = by[i];
  return own;
}

/**
 * One part as a geometry carrying the builder's attributes. out: push along the normals (a number or a function of height), or with
 * swell straight away from the middle of the trunk, which leaves the edges of a skirt as they are; hem: [top,
 * modelled hem, wanted hem] stretches a skirt; move([x, y, z]) → where the point goes; clip(x, y, z) drops triangles; colFn(x, y, z) → colour; dye: a cap in the
 * man's own colour (soldiers.js, twHatDye); lip: the thickness of the edges that clip leaves.
 */
export function partGeometry(name, lod, { col = [1, 1, 1], mat = 0, opt = 0, out = 0, swell = false, hem = null, clip = null, colFn = null, ao = 1, dye = 0, move = null, lip = 0 } = {}) {
  const levels = DATA.parts[name];
  const e = levels && levels[Math.min(lod, 3)];
  if (!e) return null;
  const buf = levels.buf || DATA.buf, n = e.n;
  const P = new Uint16Array(buf, e.p, n * 3), Q = new Int8Array(buf, e.q, n * 4), W = new Uint8Array(buf, e.w, n * 3), I = new Uint16Array(buf, e.i, e.t);
  const U = e.u !== undefined ? new Uint16Array(buf, e.u, n * 2) : null;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), cA = new Float32Array(n * 3), sA = new Float32Array(n * 3), mA = new Float32Array(n * 2), tA = new Float32Array(n * 3);
  const k = e.s / 65535, own = out && !swell ? edgeOwners(P, I) : null;
  for (let i = 0; i < n; i++) {
    const a = i * 3, nx = Q[i * 4] / 127, ny = Q[i * 4 + 1] / 127, nz = Q[i * 4 + 2] / 127;
    const o = own ? own[i] : i, y0 = e.o[1] + P[a + 1] * k, d = !out ? 0 : (typeof out === 'function' ? out(e.o[1] + P[o * 3 + 1] * k) : out) / 127;
    let x = e.o[0] + P[a] * k, z = e.o[2] + P[a + 2] * k, y = y0;
    if (swell) { const r = d * 127 / Math.max(Math.hypot(x, z), 0.02); x += x * r; z += z * r; } else { x += Q[o * 4] * d; y += Q[o * 4 + 1] * d; z += Q[o * 4 + 2] * d; }
    if (hem && y < hem[0]) y = hem[0] + (y - hem[0]) * (hem[0] - hem[2]) / (hem[0] - hem[1]);
    if (move) [x, y, z] = move([x, y, z]);
    pos[a] = x; pos[a + 1] = y; pos[a + 2] = z; nor[a] = nx; nor[a + 1] = ny; nor[a + 2] = nz;
    const c = colFn ? colFn(x, y, z, col) : col;
    cA[a] = c[0]; cA[a + 1] = c[1]; cA[a + 2] = c[2];
    sA[a] = W[a]; sA[a + 1] = W[a + 1]; sA[a + 2] = W[a + 2] / 255;
    mA[i * 2] = mat; mA[i * 2 + 1] = opt;
    tA[a] = U ? U[i * 2] / 65535 : dye; tA[a + 1] = U ? U[i * 2 + 1] / 65535 : 0; tA[a + 2] = 1 - (1 - Q[i * 4 + 3] / 127) * ao;
  }
  let idx = I;
  if (clip) return cutGeometry(pos, nor, cA, sA, mA, tA, I, clip, lip);
  const g = new THREE.BufferGeometry();
  const set = (nm, a, s) => g.setAttribute(nm, new THREE.BufferAttribute(a, s));
  set('position', pos, 3); set('normal', nor, 3); set('color', cA, 3); set('aSkin', sA, 3); set('aMO', mA, 2); set('aTex', tA, 3);
  g.setIndex(Array.from(idx));
  return g;
}

/**
 * More points where elbows and knees fold: a sleeve bent sharply keeps a round outline instead of a zigzag. Edges along which
 * the lower limb's share changes quickly are halved (twice at most), the new points set on the curve their normals describe.
 */
export function refineJoints(g) {
  for (let pass = 0; pass < 2; pass++) {
    const nm = ['position', 'normal', 'color', 'aSkin', 'aMO', 'aTex'], A = nm.map((q) => g.attributes[q]), [P, N, , S] = A.map((q) => q.array), n = A[0].count, I = g.index.array, share = new Float32Array(n).fill(-1);
    for (let i = 0; i < n; i++) { const a = S[i * 3], b = S[i * 3 + 1], w = S[i * 3 + 2]; for (const u of [3, 5, 7, 9]) { const U = (a === u ? 1 - w : 0) + (b === u ? w : 0), F = (a === u + 1 ? 1 - w : 0) + (b === u + 1 ? w : 0); if (U + F > 0.7) share[i] = F / (U + F); } }
    const add = nm.map(() => []), made = new Map(), out = []; let m = n;
    const mid = (a, b) => {
      if (share[a] < 0 || share[b] < 0 || Math.abs(share[a] - share[b]) < 0.13) return -1;
      const key = Math.min(a, b) * 65536 + Math.max(a, b); let k = made.get(key); if (k !== undefined) return k;
      k = m++; made.set(key, k);
      const p = [0, 1, 2].map((c) => (P[a * 3 + c] + P[b * 3 + c]) / 2), q = [0, 1, 2].map((c) => N[a * 3 + c] + N[b * 3 + c]), l = Math.hypot(...q) || 1, on = (i) => { let d = 0; for (let c = 0; c < 3; c++) d += (p[c] - P[i * 3 + c]) * N[i * 3 + c]; return d; }, da = on(a), db = on(b), f = l > 1.6 ? 0.375 : 0;
      for (let c = 0; c < 3; c++) p[c] -= f * (da * N[a * 3 + c] + db * N[b * 3 + c]);
      add[0].push(...p); add[1].push(...q.map((v) => v / l));
      const W = new Map(); for (const i of [a, b]) for (const [bone, w] of [[S[i * 3], 1 - S[i * 3 + 2]], [S[i * 3 + 1], S[i * 3 + 2]]]) W.set(bone, (W.get(bone) || 0) + w / 2);
      const o = [...W].sort((x, y) => y[1] - x[1]), w2 = o[1] ? o[1][1] / (o[0][1] + o[1][1]) : 0; add[3].push(o[0][0], o[1] ? o[1][0] : o[0][0], w2);
      for (const j of [2, 4, 5]) { const s = A[j].itemSize, v = A[j].array; for (let c = 0; c < s; c++) add[j].push((v[a * s + c] + v[b * s + c]) / 2); }
      return k;
    };
    for (let t = 0; t < I.length; t += 3) {
      const v = [I[t], I[t + 1], I[t + 2]], e = [mid(v[0], v[1]), mid(v[1], v[2]), mid(v[2], v[0])], c = e.filter((q) => q >= 0).length;
      if (!c) out.push(...v);
      else if (c === 3) out.push(v[0], e[0], e[2], e[0], v[1], e[1], e[2], e[1], v[2], e[0], e[1], e[2]);
      else if (c === 1) { const k = e.findIndex((q) => q >= 0), a = v[k], b = v[(k + 1) % 3], d = v[(k + 2) % 3]; out.push(a, e[k], d, e[k], b, d); }
      else { const k = e.findIndex((q) => q < 0), a = v[k], b = v[(k + 1) % 3], d = v[(k + 2) % 3], x = e[(k + 1) % 3], y = e[(k + 2) % 3]; out.push(d, y, x, a, b, x, a, x, y); }
    }
    if (m === n) return g;
    nm.forEach((q, j) => { const s = A[j].itemSize, a = new Float32Array(m * s); a.set(A[j].array); a.set(add[j], n * s); g.setAttribute(q, new THREE.BufferAttribute(a, s)); });
    g.setIndex(out);
  }
  return g;
}

// The leg itself, height by height: [y, its middle and half width across, its middle and half depth].
const LEG = [[0.10, 0.065, 0.019, -0.009, 0.0235], [0.20, 0.064, 0.0332, -0.0124, 0.0333], [0.24, 0.0643, 0.0316, -0.0102, 0.0349], [0.28, 0.0587, 0.0294, -0.0013, 0.0345], [0.32, 0.0532, 0.033, 0.0094, 0.0356], [0.36, 0.0518, 0.038, 0.0135, 0.0411], [0.40, 0.0497, 0.0445, 0.0167, 0.0472], [0.60, 0.0505, 0.0446, 0.0166, 0.0494]];
/** In the saddle the bent knee draws wide trousers tight in front, and the inner side lies smooth against the horse; what is too wide hangs behind the knee and under the thigh. */
export const riding = ([x, y, z]) => drawnIn(x, y, z, smooth(0.09, 0.15, y) * (1 - smooth(0.47, 0.56, y)), 0);
/** Wide trousers go into a high boot: what is too much for it is drawn in to the leg from a hand above its edge. */
export const tuckedIn = ([x, y, z]) => drawnIn(x, y, z, 1 - smooth(0.258, 0.325, y), 1);
function drawnIn(x, y, z, w, all) {
  if (w <= 0) return [x, y, z];
  let i = 0; while (i < LEG.length - 2 && y > LEG[i + 1][0]) i++;
  const t = Math.min(1, Math.max(0, (y - LEG[i][0]) / (LEG[i + 1][0] - LEG[i][0]))), at = (c) => LEG[i][c] + (LEG[i + 1][c] - LEG[i][c]) * t, side = x < 0 ? -1 : 1;
  const u = (Math.abs(x) - at(1)) / at(2), v = (z - at(3)) / at(4), r = Math.hypot(u, v), snug = all ? 1.04 : 1.17, inner = all ? 0 : smooth(0.05, 0.6, -u / r); if (r <= snug && !inner) return [x, y, z];
  const loose = all ? 0 : r > snug ? (0.12 + 0.2 * (1 - v / r)) * (1 - inner) : 1 - inner, n = (snug + (r - snug) * (1 - w * (1 - loose))) / r;
  return [side * (at(1) + u * n * at(2)), y, at(3) + v * n * at(4)];
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Same clean cut for any geometry with positions and an index; normals are rebuilt by the caller. */
export function cutMesh(g, clip) {
  const p = g.attributes.position.array, n = p.length / 3, z = (k) => new Float32Array(n * k);
  const c = cutGeometry(p, g.attributes.normal ? g.attributes.normal.array : z(3), z(3), z(3), z(2), z(3), g.index.array, clip);
  for (const nm of ['color', 'aSkin', 'aMO', 'aTex']) c.deleteAttribute(nm);
  return c;
}
/** The two bones, and their shares, of a point between two others. */
function shareOf(S, a, b, t) {
  const W = new Map(); for (const [i, f] of [[a, 1 - t], [b, t]]) for (const [bone, w] of [[S[i * 3], 1 - S[i * 3 + 2]], [S[i * 3 + 1], S[i * 3 + 2]]]) W.set(bone, (W.get(bone) || 0) + w * f);
  const o = [...W].sort((x, y) => y[1] - x[1]); return [o[0][0], o[1] ? o[1][0] : o[0][0], o[1] ? o[1][1] / (o[0][1] + o[1][1]) : 0];
}
/** Gives the edges that a cut has left (pairs of points in the order of their triangles) the thickness of the cloth. A: [array, size] of position, normal, … */
function thicken(A, S, out, edge, lip) {
  const P = A[0][0], N = A[1][0], O = new Map();
  for (let e = 0; e < edge.length; e += 2) {
    const [u, v] = [edge[e] * 3, edge[e + 1] * 3], dx = P[v] - P[u], dy = P[v + 1] - P[u + 1], dz = P[v + 2] - P[u + 2];
    for (const i of [edge[e], edge[e + 1]]) { const n = i * 3, o = O.get(i) || O.set(i, [0, 0, 0]).get(i); o[0] += dy * N[n + 2] - dz * N[n + 1]; o[1] += dz * N[n] - dx * N[n + 2]; o[2] += dx * N[n + 1] - dy * N[n]; }
  }
  const top = new Map();
  for (const [i, o] of O) {
    const l = Math.hypot(...o) || 1, k = P.length / 3, n = [0, 1, 2].map((c) => N[i * 3 + c]), m = o.map((x, c) => x / l + n[c] * 0.7), q = Math.hypot(...m) || 1; top.set(i, k);
    for (const deep of [0, 1]) { A.forEach(([a, s], j) => { for (let c = 0; c < s; c++) a.push(j === 0 ? a[i * s + c] - (deep ? n[c] * lip : 0) : j === 1 ? (deep ? o[c] / l : m[c] / q) : a[i * s + c]); }); S.push(S[i * 3], S[i * 3 + 1], S[i * 3 + 2]); }
  }
  for (let e = 0; e < edge.length; e += 2) { const u = top.get(edge[e]), v = top.get(edge[e + 1]); out.push(v, u, u + 1, v, u + 1, v + 1); }
}
/** Cuts the mesh cleanly along the edge of the clipped region (clip(x, y, z, arm) true: removed; arm: how far the point belongs to a sleeve). */
function cutGeometry(pos, nor, cA, sA, mA, tA, I, clip, lip = 0) {
  const n0 = pos.length / 3, drop = new Uint8Array(n0), A = [[pos, 3], [nor, 3], [cA, 3], [mA, 2], [tA, 3]].map(([a, s]) => [Array.from(a), s]), S = Array.from(sA), made = new Map(), out = [], edge = [];
  const arm = (i) => { const w = sA[i * 3 + 2], a = (b) => ((b > 2 && b < 7) || b === 11 || b === 12 || b > 31 ? 1 : 0); return a(sA[i * 3]) * (1 - w) + a(sA[i * 3 + 1]) * w; };
  for (let i = 0; i < n0; i++) drop[i] = clip(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], arm(i)) ? 1 : 0;
  const mid = (a, b) => { // a kept, b dropped: the last kept point between them
    const key = a * 65536 + b; let k = made.get(key); if (k !== undefined) return k;
    let lo = 0, hi = 1; const at = (t, c) => pos[a * 3 + c] + (pos[b * 3 + c] - pos[a * 3 + c]) * t;
    const wa = arm(a), wb = arm(b);
    for (let q = 0; q < 9; q++) { const t = (lo + hi) / 2; if (clip(at(t, 0), at(t, 1), at(t, 2), wa + (wb - wa) * t)) hi = t; else lo = t; }
    k = A[0][0].length / 3; made.set(key, k);
    for (const [arr, s] of A) for (let c = 0; c < s; c++) arr.push(arr[a * s + c] + (arr[b * s + c] - arr[a * s + c]) * lo);
    S.push(...shareOf(sA, a, b, lo));
    return k;
  };
  for (let t = 0; t < I.length; t += 3) {
    const v = [I[t], I[t + 1], I[t + 2]], d = drop[v[0]] + drop[v[1]] + drop[v[2]];
    if (d === 0) out.push(...v);
    else if (d === 1) { const k = v.findIndex((q) => drop[q]), x = v[k], a = v[(k + 1) % 3], b = v[(k + 2) % 3], p = mid(a, x), q = mid(b, x); out.push(p, a, b, p, b, q); edge.push(q, p); }
    else if (d === 2) { const k = v.findIndex((q) => !drop[q]), a = v[k], p = mid(a, v[(k + 1) % 3]), q = mid(a, v[(k + 2) % 3]); out.push(a, p, q); edge.push(p, q); }
  }
  if (lip && edge.length) thicken(A, S, out, edge, lip);
  // only the vertices still in use
  const map = new Map(); for (const i of out) if (!map.has(i)) map.set(i, map.size);
  const g = new THREE.BufferGeometry(), put = (nm, arr, s) => { const a = new Float32Array(map.size * s); for (const [o, k] of map) for (let c = 0; c < s; c++) a[k * s + c] = arr[o * s + c]; g.setAttribute(nm, new THREE.BufferAttribute(a, s)); };
  put('position', A[0][0], 3); put('normal', A[1][0], 3); put('color', A[2][0], 3); put('aSkin', S, 3); put('aMO', A[3][0], 2); put('aTex', A[4][0], 3);
  g.setIndex(out.map((i) => map.get(i)));
  return g;
}
