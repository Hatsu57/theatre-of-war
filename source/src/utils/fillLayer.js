// Territory fills rendered on the GPU from the border snapshots' vector polygons.
// Two layers, sampled by the terrain shader:
//   * global: the whole map in one render target (rendered once per snapshot);
//   * window: a square around the point the camera looks at, re-rendered as the view moves, so
//     fills stay sharp at any zoom (a two-level clipmap). Edges and rims are found in the terrain
//     shader by comparing neighbouring texels, so their on-screen width is constant.
import * as THREE from 'three';
import { MAP_W, MAP_H } from './geo.js';
import { polityColor } from './mapPaint.js';

const meshCache = new Map(); // year -> THREE.Mesh

function fillMesh(snap) {
  if (meshCache.has(snap.year)) return meshCache.get(snap.year);
  const pos = [];
  const col = [];
  for (const p of snap.polities) {
    const [r, g, b] = polityColor(p);
    for (const poly of p.polys) {
      const rings = poly.map((ring) => {
        const pts = [];
        for (let i = 0; i < ring.length; i += 2) pts.push(new THREE.Vector2(ring[i], ring[i + 1]));
        if (pts.length > 1 && pts[0].equals(pts[pts.length - 1])) pts.pop();
        return pts;
      }).filter((r0) => r0.length >= 3);
      if (!rings.length) continue;
      const [outer, ...holes] = rings;
      let tris;
      try { tris = THREE.ShapeUtils.triangulateShape(outer, holes); } catch { continue; }
      const all = [outer, ...holes].flat();
      for (const t of tris) {
        for (const k of t) {
          const v = all[k];
          pos.push(v.x, 0, v.y);
          col.push(r / 255, g / 255, b / 255, 1);
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, depthTest: false, depthWrite: false, toneMapped: false }));
  mesh.frustumCulled = false;
  meshCache.set(snap.year, mesh);
  // Keep the cache small: snapshots far from the current year are rebuilt if needed.
  if (meshCache.size > 6) {
    const oldest = meshCache.keys().next().value;
    const m = meshCache.get(oldest);
    m.geometry.dispose(); m.material.dispose();
    meshCache.delete(oldest);
  }
  return mesh;
}

function makeRT(w, h, mips = false) {
  // Mipmaps only for the global layers (redrawn once per snapshot), so the zoomed-out map does not alias.
  const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, stencilBuffer: false, generateMipmaps: mips, minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter });
  rt.texture.colorSpace = THREE.NoColorSpace;
  return rt;
}

export class FillLayer {
  constructor({ globalSize = 4096, windowSize = 2048 } = {}) {
    const gh = Math.round(globalSize * (MAP_H / MAP_W));
    this.global = [makeRT(globalSize, gh, true), makeRT(globalSize, gh, true)];
    this.window = [makeRT(windowSize, windowSize), makeRT(windowSize, windowSize)];
    this.windowSize = windowSize;
    this.years = [null, null]; // snapshot year drawn in slot 0 / 1
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
    this.cam.up.set(0, 0, -1);
    this.cam.position.set(0, 5, 0);
    this.cam.lookAt(0, 0, 0);
    // Window rect in world units: minX, maxZ, size (square)
    this.rect = new THREE.Vector4(0, 0, 1, 1);
    this.lastRect = null;
    this.globalRect = new THREE.Vector4(-MAP_W / 2, MAP_H / 2, MAP_W, MAP_H);
  }

  dispose() {
    [...this.global, ...this.window].forEach((rt) => rt.dispose());
  }

  draw(gl, rt, snap, minX, maxZ, w, h) {
    const cam = this.cam;
    cam.left = minX; cam.right = minX + w;
    // Looking down with up = -z: screen up is world -z, so top = -maxZ … we use x/z directly.
    cam.top = -(maxZ - h); cam.bottom = -maxZ;
    cam.updateProjectionMatrix();
    this.scene.children.length = 0;
    if (snap) this.scene.add(fillMesh(snap));
    const prevRT = gl.getRenderTarget();
    const prevClear = gl.getClearColor(new THREE.Color());
    const prevAlpha = gl.getClearAlpha();
    gl.setRenderTarget(rt);
    gl.setClearColor(0x000000, 0);
    gl.clear(true, false, false);
    gl.render(this.scene, cam);
    gl.setRenderTarget(prevRT);
    gl.setClearColor(prevClear, prevAlpha);
  }

  /** Make sure slot i shows snapshot `snap` in the global layer. */
  setSnapshot(gl, i, snap) {
    if (this.years[i] === (snap ? snap.year : null)) return false;
    this.years[i] = snap ? snap.year : null;
    this.draw(gl, this.global[i], snap, -MAP_W / 2, MAP_H / 2, MAP_W, MAP_H);
    this.lastRect = null; // window must be redrawn too
    return true;
  }

  swap() {
    this.global.reverse(); this.window.reverse(); this.years.reverse();
  }

  /** Re-render the window around (cx, cz) with side `size`, if it moved enough. */
  updateWindow(gl, snaps, cx, cz, size) {
    // Quantise: size to powers of 1.25, position to 1/8 of the side, so small moves do not re-render.
    const q = Math.pow(1.25, Math.ceil(Math.log(Math.max(0.05, size)) / Math.log(1.25)));
    const step = q / 8;
    const minX = Math.floor((cx - q / 2) / step) * step;
    const maxZ = Math.ceil((cz + q / 2) / step) * step;
    const key = `${minX.toFixed(4)},${maxZ.toFixed(4)},${q.toFixed(4)},${this.years[0]},${this.years[1]}`;
    if (key === this.lastRect) return;
    this.lastRect = key;
    this.rect.set(minX, maxZ, q, q);
    for (let i = 0; i < 2; i++) this.draw(gl, this.window[i], snaps[i], minX, maxZ, q, q);
  }
}
