// What flies and drifts over a field in the ground view: powder smoke, dust, muzzle flashes, shell bursts,
// arrows and the standards of the two armies. All sizes in metres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ParticlePool } from '../diorama/particles.js';

const _v4 = new THREE.Vector4();

/** Smoke and fire. light: { sun: 0..1 brightness, color } of the day. */
export class FieldSmoke {
  constructor({ level = 2, isMobile = false, wind = [0.8, 0.3], tint = [1, 1, 1] }) {
    const k = [0.3, 0.6, 1, 1.4][Math.max(0, Math.min(3, level))] * (isMobile ? 0.4 : 1);
    this.smoke = new ParticlePool(Math.round(1500 * k), false); this.glow = new ParticlePool(Math.round(260 * k) + 20, true);
    this.smoke.density = this.glow.density = Math.min(1, 0.35 + k * 0.65); this.smoke.wind = wind;
    this.smoke.material.uniforms.uLit.value.setRGB(...tint);
    this.group = new THREE.Group(); this.group.name = 'field-smoke';
    for (const p of [this.smoke, this.glow]) {
      p.points.raycast = () => {};
      p.points.onBeforeRender = (r, s, cam) => { const t = r.getRenderTarget(), h = t ? t.height : r.getCurrentViewport(_v4).w; p.material.uniforms.uScale.value = h * 0.5 * cam.projectionMatrix.elements[5]; };
      this.group.add(p.points);
    }
  }
  /** A musket's or rifle's shot at p towards the unit vector (dx, dz). white: black powder. */
  shot(x, y, z, dx, dz, white, big = 1) {
    this.glow.spawn(x, y, z, { vx: dx * 3, vz: dz * 3, color: [1, 0.62, 0.22], size: 0.55 * big, grow: 2.5, life: 0.09, alpha: 1, drag: 0 });
    if (white) for (let k = 0; k < 2; k++) this.smoke.spawn(x + dx * 0.4 * k, y, z + dz * 0.4 * k, { vx: dx * (3.4 - k * 1.6) + (Math.random() - 0.5) * 0.6, vy: 0.25 + Math.random() * 0.25, vz: dz * (3.4 - k * 1.6) + (Math.random() - 0.5) * 0.6, color: [0.93, 0.93, 0.92], size: 0.45 * big, grow: 0.62 + Math.random() * 0.3, life: 6 + Math.random() * 6, alpha: 0.42, drag: 1.7 });
    else this.smoke.spawn(x, y, z, { vx: dx * 2, vy: 0.3, vz: dz * 2, color: [0.75, 0.75, 0.74], size: 0.25, grow: 0.5, life: 1.2, alpha: 0.22, drag: 1.8 });
  }
  gun(x, y, z, dx, dz, white, big = 1) {
    this.glow.spawn(x, y, z, { vx: dx * 8, vz: dz * 8, color: [1, 0.55, 0.18], size: 1.9 * big, grow: 9, life: 0.12, alpha: 1, drag: 0 });
    for (let k = 0; k < (white ? 11 : 5); k++) { const s = Math.random(); this.smoke.spawn(x + dx * k * 0.35, y, z + dz * k * 0.35, { vx: dx * (13 - k) * (0.5 + s * 0.6) + (Math.random() - 0.5) * 2.2, vy: 0.5 + Math.random(), vz: dz * (13 - k) * (0.5 + s * 0.6) + (Math.random() - 0.5) * 2.2, color: white ? [0.94, 0.94, 0.93] : [0.7, 0.69, 0.66], size: 1.1 * big, grow: 1.1 + s * 0.6, life: (white ? 11 : 4) + s * 7, alpha: white ? 0.55 : 0.35, drag: 1.5 }); }
  }
  dust(x, y, z, col, k = 1) { this.smoke.spawn(x, y + 0.15, z, { vx: (Math.random() - 0.5) * 0.8, vy: 0.35 + Math.random() * 0.4, vz: (Math.random() - 0.5) * 0.8, color: col, size: 0.7 * k, grow: 0.55 * k, life: 3 + Math.random() * 3.5, alpha: 0.2, drag: 1.1 }); }
  /** A shell bursting on the ground: flash, thrown earth, brown smoke. */
  burst(x, y, z, earth) {
    this.glow.spawn(x, y + 0.6, z, { color: [1, 0.6, 0.25], size: 3.2, grow: 16, life: 0.16, alpha: 1 });
    for (let k = 0; k < 16; k++) { const a = Math.random() * 6.28, r = Math.random() * 4.5; this.smoke.spawn(x, y + 0.2, z, { vx: Math.cos(a) * r, vy: 7 + Math.random() * 9, vz: Math.sin(a) * r, color: earth.map((c) => c * 0.55), size: 0.5 + Math.random() * 0.7, grow: 0.5, life: 1.5 + Math.random(), alpha: 0.9, gravity: 9.8, drag: 0.25 }); }
    for (let k = 0; k < 9; k++) { const a = Math.random() * 6.28; this.smoke.spawn(x + Math.cos(a), y + 0.7 + k * 0.35, z + Math.sin(a), { vx: Math.cos(a) * 1.4, vy: 1.6 + Math.random() * 1.6, vz: Math.sin(a) * 1.4, color: earth.map((c) => c * 0.5 + 0.17), size: 1.8, grow: 1.5, life: 6 + Math.random() * 6, alpha: 0.5, drag: 1.2 }); }
  }
  update(dt, H) { this.smoke.update(dt, H); this.glow.update(dt, H); }
  dispose() { this.smoke.dispose(); this.glow.dispose(); }
}

// ---------------------------------------------------------------- arrows
const FLY = 13; // seconds an arrow stays where it fell
/** Volleys of arrows, flown by the graphics card. shots: [{ from: [x,y,z], to: [x,y,z], t0, period, high }] */
export class Arrows {
  constructor(shots, time) {
    const col = (g, c) => { const n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => c[i % 3]), 3)); g.deleteAttribute('uv'); return g; };
    const g0 = mergeGeometries([col(new THREE.CylinderGeometry(0.006, 0.006, 0.78, 5).rotateX(Math.PI / 2), [0.33, 0.24, 0.13]), col(new THREE.ConeGeometry(0.013, 0.05, 4).rotateX(Math.PI / 2).translate(0, 0, 0.41), [0.2, 0.2, 0.21]), col(new THREE.BoxGeometry(0.05, 0.003, 0.15).translate(0, 0, -0.3), [0.42, 0.38, 0.32]), col(new THREE.BoxGeometry(0.003, 0.05, 0.15).translate(0, 0, -0.3), [0.42, 0.38, 0.32])]);
    const g = new THREE.InstancedBufferGeometry(); g.index = g0.index; for (const k of ['position', 'normal', 'color']) g.setAttribute(k, g0.attributes[k]);
    const n = shots.length, A = new Float32Array(n * 3), B = new Float32Array(n * 3), T = new Float32Array(n * 4);
    shots.forEach((s, i) => { A.set(s.from, i * 3); B.set(s.to, i * 3); const d = Math.hypot(s.to[0] - s.from[0], s.to[2] - s.from[2]); T.set([s.t0, s.period, Math.sqrt((2 * d * Math.tan(s.high)) / 9.81), d * Math.tan(s.high) * 0.25], i * 4); });
    g.setAttribute('aFrom', new THREE.InstancedBufferAttribute(A, 3)); g.setAttribute('aTo', new THREE.InstancedBufferAttribute(B, 3)); g.setAttribute('aT', new THREE.InstancedBufferAttribute(T, 4)); g.instanceCount = n;
    const m = this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = time;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        attribute vec3 aFrom; attribute vec3 aTo; attribute vec4 aT; uniform float uTime;
        vec3 arrowAt; mat3 arrowTurn; float arrowOn;
        void arrow() {
          // two arrows' worth of time: the one in the air and the one that lies where it fell
          float t = mod(uTime - aT.x, aT.y * 2.0), k = clamp(t / aT.z, 0.0, 1.0);
          arrowOn = uTime < aT.x ? 0.0 : t < aT.z + ${FLY.toFixed(1)} ? 1.0 : 0.0;
          arrowAt = mix(aFrom, aTo, k); arrowAt.y += 4.0 * aT.w * k * (1.0 - k);
          vec3 d = aTo - aFrom; d.y += 4.0 * aT.w * (1.0 - 2.0 * k); d = normalize(d);
          vec3 r = normalize(vec3(d.z, 0.0, -d.x)); arrowTurn = mat3(r, cross(d, r), d);
          if (k >= 1.0) arrowAt -= d * 0.24;
        }`)
        .replace('#include <beginnormal_vertex>', 'arrow(); vec3 objectNormal = arrowTurn * normal;')
        .replace('#include <begin_vertex>', 'float arrowFat = clamp(distance(arrowAt, cameraPosition) / (length(position.xy) < 0.014 ? 11.0 : 40.0), 1.0, 9.0); vec3 transformed = arrowAt + arrowTurn * (position * vec3(arrowFat, arrowFat, 1.0)) * arrowOn; // never thinner than the eye can follow');
    };
    m.customProgramCacheKey = () => 'field-arrows';
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.raycast = () => {}; this.geo = g; g0.dispose();
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); }
}

// ---------------------------------------------------------------- standards
const LILY = (c, x, y, s) => { c.beginPath(); c.ellipse(x, y - s * 0.2, s * 0.22, s * 0.62, 0, 0, 7); c.fill(); for (const e of [-1, 1]) { c.beginPath(); c.ellipse(x + e * s * 0.42, y - s * 0.05, s * 0.17, s * 0.5, e * 0.6, 0, 7); c.fill(); } c.fillRect(x - s * 0.5, y + s * 0.16, s, s * 0.12); };
const CROSS = (c, w, t) => { c.fillRect(w / 2 - t / 2, 0, t, 160); c.fillRect(0, 80 - t / 2, w, t); };
const SALT = (c, w, t) => { c.lineWidth = t; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 160); c.moveTo(w, 0); c.lineTo(0, 160); c.stroke(); };
/** Colours carried in the field, where they are well known; otherwise a plain cloth in the troops' own colour. */
function cloth(c, W, nation, year, coat) {
  const f = (h) => { c.fillStyle = h; }, all = (h) => { f(h); c.fillRect(0, 0, W, 160); };
  if (nation === 'france' && year >= 1794 && !(year >= 1815.6 && year < 1830)) { all('#e6e2d6'); f('#23407f'); c.fillRect(0, 0, W / 3, 160); f('#ad2a2e'); c.fillRect((W * 2) / 3, 0, W / 3, 160); return 1; }
  if (nation === 'france' && year >= 1250 && year < 1600) { all('#2a4486'); f('#d6b04a'); for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) LILY(c, 30 + i * 52, 34 + j * 48, 26); return 1; }
  if (nation === 'france' && year >= 1600 && year < 1794) { all('#2f4f8f'); f('#e8e4d8'); CROSS(c, W, 46); return 1; } // the white cross of the royal infantry's colours
  if (nation === 'britain' && year >= 1707) { all('#24366f'); c.strokeStyle = '#e6e2d6'; SALT(c, W, 30); if (year >= 1801) { c.strokeStyle = '#ab2a30'; SALT(c, W, 11); } f('#e6e2d6'); CROSS(c, W, 48); f('#ab2a30'); CROSS(c, W, 29); return 1; }
  if (nation === 'britain' && year >= 1300) { all('#e6e2d6'); f('#ab2a30'); CROSS(c, W, 30); return 1; }
  if (nation === 'scotland' && year >= 1300) { all('#2c4f8e'); c.strokeStyle = '#e6e2d6'; SALT(c, W, 26); return 1; }
  if (nation === 'spain' && year >= 1506 && year < 1890) { all('#e6e2d6'); c.strokeStyle = '#a62a2e'; SALT(c, W, 18); return 1; }
  if (nation === 'denmark' && year >= 1300) { all('#a92a30'); f('#e6e2d6'); c.fillRect(80, 0, 26, 160); c.fillRect(0, 67, W, 26); return 1; }
  if (nation === 'sweden' && year >= 1560) { all('#2d5c94'); f('#d9b43c'); c.fillRect(80, 0, 28, 160); c.fillRect(0, 66, W, 28); return 1; }
  if (nation === 'usa') { for (let i = 0; i < 13; i++) { f(i % 2 ? '#e6e2d6' : '#a62a2e'); c.fillRect(0, (i * 160) / 13, W, 13); } f('#25346b'); c.fillRect(0, 0, 110, 86); f('#e6e2d6'); for (let j = 0; j < 6; j++) for (let i = 0; i < 8; i++) c.fillRect(9 + i * 12.5, 9 + j * 13, 4, 4); return 1; }
  if (nation === 'swiss' && year >= 1339) { all('#a92a2c'); f('#e6e2d6'); c.fillRect(W / 2 - 12, 30, 24, 100); c.fillRect(W / 2 - 50, 68, 100, 24); return 1; }
  if ((nation === 'crusader' || nation === 'teutonic') && year < 1530) { all('#e6e2d6'); f(nation === 'teutonic' ? '#24221f' : '#a62a2e'); CROSS(c, W, 26); return 1; }
  if (nation === 'arab' && year < 700) { all('#ddd6c4'); return 1; } // plain linen, without device
  if (nation === 'ussr') { all('#a3262b'); return 1; }
  const k = new THREE.Color().fromArray(coat || [0.4, 0.1, 0.1]), h = k.getHSL({}), base = `#${k.setHSL(h.h, Math.min(0.62, h.s), Math.max(0.26, Math.min(0.62, h.l))).getHexString()}`; all(base);
  c.strokeStyle = h.l > 0.45 ? '#6b2a28' : '#d3bd84'; c.lineWidth = 14; c.strokeRect(12, 12, W - 24, 136); return 1; // an edge of braid, no device
}
/** Standards of the two armies: poles planted in the ranks, cloths blown by the wind. items: [{ side, p: [x,y,z], s }] */
export class Standards {
  constructor(items, { A, B, year, time, wind = 0.3 }) {
    this.group = new THREE.Group(); this.group.name = 'standards'; this.parts = [];
    const pole = new THREE.CylinderGeometry(0.019, 0.024, 3.5, 8).translate(0, 1.75, 0), tip = new THREE.ConeGeometry(0.035, 0.2, 8).translate(0, 3.6, 0), P = mergeGeometries([pole, tip]); pole.dispose(); tip.dispose();
    const wood = new THREE.MeshStandardMaterial({ color: '#5b432a', roughness: 0.7 }); this.parts.push(P, wood);
    const poles = new THREE.InstancedMesh(P, wood, Math.max(1, items.length)), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
    items.forEach((it, i) => { E.set((Math.random() - 0.5) * 0.12, Math.random() * 6, (Math.random() - 0.5) * 0.12); poles.setMatrixAt(i, M.compose(new THREE.Vector3(...it.p), Q.setFromEuler(E), new THREE.Vector3(1, 1, 1))); });
    poles.castShadow = true; poles.raycast = () => {}; poles.frustumCulled = false; this.group.add(poles);
    const long = year < 1500; // pennon-like in the Middle Ages, squarer colours later
    for (const s of ['A', 'B']) {
      const l = items.filter((i) => i.side === s); if (!l.length) continue; const nat = s === 'A' ? A : B;
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 160; const c = cv.getContext('2d'); cloth(c, 256, nat.nation, year, nat.kit.coat);
      for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(60,48,34,${Math.random() * 0.06})`; c.beginPath(); c.ellipse(Math.random() * 256, Math.random() * 160, 4 + Math.random() * 26, 3 + Math.random() * 14, Math.random() * 3, 0, 7); c.fill(); }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const g = new THREE.PlaneGeometry(1, 1, 18, 8).translate(0.5, -0.5, 0), m = new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.88 });
      const inj = (sh) => { sh.uniforms.uTime = time; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `
        float fs = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.4, fu = position.x, ft = uTime * ${(3.2 + wind * 5).toFixed(2)};
        vec3 transformed = position;
        transformed.z = (sin(fu * 6.5 - ft + fs) * 0.11 + sin(fu * 13.0 - ft * 1.7 + fs + position.y * 3.0) * 0.035) * fu;
        transformed.y -= fu * fu * ${(0.42 - wind * 0.3).toFixed(2)} + 0.02 * sin(fu * 9.0 - ft) * fu; transformed.x = fu * ${(0.86 + wind * 0.1).toFixed(2)};`)
        .replace('#include <beginnormal_vertex>', 'float fq = position.x * 6.5 - uTime * ' + (3.2 + wind * 5).toFixed(2) + ' + instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.4; vec3 objectNormal = normalize(vec3(-cos(fq) * 0.7 * position.x, 0.0, 1.0));'); };
      m.onBeforeCompile = inj; m.customProgramCacheKey = () => 'field-flag';
      const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); dm.onBeforeCompile = (sh) => { inj(sh); }; dm.customProgramCacheKey = () => 'field-flag-depth';
      const im = new THREE.InstancedMesh(g, m, l.length), w = long ? 1.7 : 1.55, h = long ? 0.95 : 1.15; im.customDepthMaterial = dm;
      l.forEach((it, i) => { E.set(0, -0.53 + (Math.random() - 0.5) * 0.3, 0); im.setMatrixAt(i, M.compose(new THREE.Vector3(it.p[0], it.p[1] + 3.42, it.p[2]), Q.setFromEuler(E), new THREE.Vector3(w, h, w))); });
      im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.raycast = () => {}; this.group.add(im); this.parts.push(t, g, m, dm);
    }
  }
  dispose() { for (const p of this.parts) p.dispose(); this.group.children.forEach((c) => c.dispose?.()); }
}
