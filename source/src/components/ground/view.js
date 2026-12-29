// What the eye can see, worked out once per frame and shared by everything in the ground view.
// Whatever lies behind the observer or outside the picture is not drawn at all, in any pass: grass, trees,
// tents, walls and men are all filled into their draw lists from here, just before each frame, so they are
// back the moment the observer turns towards them.
import * as THREE from 'three';
import { detail } from '../../render/gfx.js';

const _v = new THREE.Matrix4(), _w = new THREE.Matrix4(), _p = new THREE.Vector3(), _m = new THREE.Matrix4(), _s = new THREE.Sphere();

/** The frame's view: position, frustum, and the sun, so that things just out of the picture still throw their shadow into it. */
export class View {
  constructor() { this.f = new THREE.Frustum(); this.x = 0; this.y = 0; this.z = 0; this.sx = 0; this.sz = 0; this.shadow = 0; this.stamp = 0; this.key = new Float64Array(9); this.occ = null; }
  /** sun: unit vector towards the sun; shadow: metres round the eye in which shadows are drawn (0: none). */
  set(camera, sun, shadow) { camera.updateMatrixWorld(); return this._set(camera, sun, shadow, camera.position, camera.matrixWorld.elements, camera.matrixWorldInverse); }
  /** The same for things inside an object that is itself placed and scaled (world: its matrix); sun and shadow in its own measure. */
  setWithin(camera, world, sun, shadow) { camera.updateMatrixWorld(); _v.multiplyMatrices(camera.matrixWorldInverse, world); _w.copy(_v).invert(); return this._set(camera, sun, shadow, _p.setFromMatrixPosition(_w), _w.elements, _v); }
  _set(camera, sun, shadow, p, e, inverse) {
    const k = this.key, n = [p.x, p.y, p.z, e[8], e[9], e[10], camera.fov + camera.aspect * 1000, camera.near, shadow];
    let same = true;
    for (let i = 0; i < 9; i++) if (Math.abs(n[i] - k[i]) > (i < 3 ? 0.004 : 0.0002)) { same = false; break; }
    if (same) return false;
    for (let i = 0; i < 9; i++) k[i] = n[i];
    this.x = p.x; this.y = p.y; this.z = p.z;
    this.f.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, inverse));
    const up = Math.max(0.12, sun ? sun.y : 1);
    this.sx = sun ? -sun.x / up : 0; this.sz = sun ? -sun.z / up : 0; this.shadow = shadow;
    this.occ?.look(p.x, p.y, p.z);
    this.stamp++;
    return true;
  }
  /** Is this ball in the picture, and not behind a wall, a house or a hill (occlude.js)? */
  _clear(r) { const c = _s.center; _s.radius = r; return this.f.intersectsSphere(_s) && !this.occ?.hides(c.x, c.y, c.z, r); }
  /** Is any part of this sphere in the picture? h: height that casts a shadow (0: does not matter). */
  sees(x, y, z, r, h = 0) {
    _s.center.set(x, y, z);
    if (this._clear(r)) return true;
    if (!h || !this.shadow || Math.hypot(x - this.x, z - this.z) > this.shadow + r) return false;
    // its shadow: the same sphere slid along the ground away from the sun, in two steps
    for (const k of [0.5, 1]) { _s.center.set(x + this.sx * h * k, y - h * k * 0.5, z + this.sz * h * k); if (this._clear(r)) return true; }
    return false;
  }
  /** Marks what is hidden among the things the renderer sorts out by itself; it then leaves them out of the picture, though not out of the shadows. */
  mark(root) {
    const occ = this.occ; let n = 0;
    root.traverseVisible((o) => {
      if (!o.isMesh || !o.frustumCulled) return;
      const b = o.isInstancedMesh ? o.boundingSphere : o.geometry.boundingSphere; if (!b) return;
      _s.copy(b).applyMatrix4(o.matrixWorld); const c = _s.center; o.occluded = !!occ && occ.hides(c.x, c.y, c.z, _s.radius); if (o.occluded) n++;
    });
    this.hidden = n;
  }
}

/** Matrix of an item { p, s, r, gx, gz }: gx, gz tilt it with the ground (its uprights stay upright). */
export function itemMatrix(it, out, at) {
  const [sx, sy, sz] = it.s || [1, 1, 1], c = Math.cos(it.r || 0), s = Math.sin(it.r || 0), gx = it.gx || 0, gz = it.gz || 0;
  const ax = c * sx, az = -s * sx, cx = s * sz, cz = c * sz;
  out[at] = ax; out[at + 1] = gx * ax + gz * az; out[at + 2] = az; out[at + 3] = 0;
  out[at + 4] = 0; out[at + 5] = sy; out[at + 6] = 0; out[at + 7] = 0;
  out[at + 8] = cx; out[at + 9] = gx * cx + gz * cz; out[at + 10] = cz; out[at + 11] = 0;
  out[at + 12] = it.p[0]; out[at + 13] = it.p[1]; out[at + 14] = it.p[2]; out[at + 15] = 1;
}

const CELL = 96, _c = new THREE.Color();
/**
 * Many copies of one thing at several levels of detail; every frame only the copies in view are drawn, each at
 * the level its distance calls for. lods: [{ geo, mat, dist, shadow }] from near to far, dist = where the level ends.
 * items: [{ p, s, r, gx, gz, c }]. max: draw distance.
 */
export class ViewSet {
  constructor(lods, items, { max = Infinity, name = '' } = {}) {
    this.group = new THREE.Group(); this.group.name = name; this.items = items.length; this.max = max;
    const g0 = lods[0].geo; if (!g0.boundingSphere) g0.computeBoundingSphere(); if (!g0.boundingBox) g0.computeBoundingBox();
    const bs = g0.boundingSphere, bb = g0.boundingBox;
    const cells = new Map(), n = items.length;
    this.mat = new Float32Array(n * 16); this.col = new Float32Array(n * 3); this.sph = new Float32Array(n * 5);
    const order = items.map((_, i) => i);
    for (const i of order) { const it = items[i], k = `${Math.floor(it.p[0] / CELL)},${Math.floor(it.p[2] / CELL)}`; let c = cells.get(k); if (!c) cells.set(k, (c = [])); c.push(i); }
    this.cells = []; let j = 0;
    for (const list of cells.values()) {
      const from = j; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9, h = 0;
      for (const i of list) {
        const it = items[i], o = j * 16; itemMatrix(it, this.mat, o); _c.set(it.c || '#ffffff'); this.col[j * 3] = _c.r; this.col[j * 3 + 1] = _c.g; this.col[j * 3 + 2] = _c.b;
        const M = this.mat, b = bs.center, sc = it.s || [1, 1, 1], r = bs.radius * Math.max(...sc) * 1.03;
        const x = M[o] * b.x + M[o + 8] * b.z + M[o + 12], y = M[o + 1] * b.x + M[o + 5] * b.y + M[o + 9] * b.z + M[o + 13], z = M[o + 2] * b.x + M[o + 10] * b.z + M[o + 14], hh = bb.max.y * sc[1];
        this.sph.set([x, y, z, r, hh], j * 5);
        x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); z0 = Math.min(z0, z - r); z1 = Math.max(z1, z + r); h = Math.max(h, hh); j++;
      }
      this.cells.push({ from, to: j, x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2, h });
    }
    this.lods = lods.map((L) => {
      const cap = Math.min(n, L.cap || n), m = new THREE.InstancedMesh(L.geo, L.mat, Math.max(1, cap));
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, cap) * 3), 3).setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false; m.castShadow = L.shadow !== false; m.receiveShadow = true; m.count = 0; m.visible = false; m.raycast = () => {};
      this.group.add(m); return { ...L, cap, mesh: m, n: 0 };
    });
    this.last = null;
  }
  update(view, range = Infinity) {
    const lim = Math.min(range, this.max), far = Math.round(detail.far * 20) / 20, k = `${view.stamp},${lim},${far}`;
    if (k === this.last) return; this.last = k;
    const L = this.lods, S = this.sph; for (const l of L) l.n = 0;
    for (const c of this.cells) {
      const cd = Math.hypot(c.x - view.x, c.z - view.z) - c.r;
      if (cd > lim || !view.sees(c.x, c.y, c.z, c.r, cd < view.shadow ? c.h : 0)) continue;
      for (let i = c.from; i < c.to; i++) {
        const o = i * 5, x = S[o], z = S[o + 2], d = Math.hypot(x - view.x, S[o + 1] - view.y, z - view.z) - S[o + 3] * 0.7;
        if (d > lim || !view.sees(x, S[o + 1], z, S[o + 3], d < view.shadow ? S[o + 4] : 0)) continue;
        let q = 0; while (q < L.length - 1 && (d * far > L[q].dist || L[q].n >= L[q].cap)) q++;
        const l = L[q]; if (l.n >= l.cap) continue;
        l.mesh.instanceMatrix.array.set(this.mat.subarray(i * 16, i * 16 + 16), l.n * 16); l.mesh.instanceColor.array.set(this.col.subarray(i * 3, i * 3 + 3), l.n * 3); l.n++;
      }
    }
    for (const l of L) {
      const m = l.mesh; m.count = l.n; m.visible = l.n > 0; if (!l.n) continue;
      for (const [a, s] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, l.n * s); a.needsUpdate = true; }
    }
  }
  get drawn() { return this.lods.map((l) => l.n); }
  dispose() { for (const l of this.lods) l.mesh.dispose(); }
}
