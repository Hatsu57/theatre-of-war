import * as THREE from 'three';
import { buildShip } from './shipyard.js';
import { flagAtlas } from './fleets.js';

/* What moves on a ship: sails fill or gather to their yard, flags ripple, oars and rowers pull together,
   turrets train, men shift their weight. iA = (phase, oars 0..1, sail set 0..1, turret angle). */
const MOVE_HEAD = /* glsl */`
attribute vec3 aA; attribute vec2 aU; attribute float aK; attribute vec4 iA;
uniform float uT; uniform float uM; uniform float uPx;
varying vec3 vShip; varying vec2 vSU; varying float vSail;
`;
const MOVE = /* glsl */`
{
  vec3 d = transformed - aA; float ph = iA.x;
  if (aK > 0.5 && aK < 1.5) {
    float w = length(d) / uM;
    transformed = aA + d * iA.z;
    transformed.z += sin(w * 0.55 - uT * 2.6 + ph) * 0.09 * uM * min(w * 0.2, 1.0) * iA.z;
  } else if (aK > 1.5 && aK < 2.5) {
    float w = length(d.xz) / uM; vec2 dir = d.xz / max(length(d.xz), 1e-6);
    float r = sin(w * 1.35 - uT * 5.2 + ph * 3.0) * 0.32 + sin(w * 0.6 - uT * 3.1 + ph) * 0.3;
    transformed.x += -dir.y * r * uM * min(w * 0.35, 1.0); transformed.z += dir.x * r * uM * min(w * 0.35, 1.0);
  } else if (aK > 2.5 && aK < 3.5) {
    float t = uT * 2.4 + ph, s = sign(aA.x), a = sin(t) * 0.42 * iA.y, l = mix(0.1, 0.05 + 0.1 * cos(t), iA.y) * s;
    d = vec3(d.x * cos(l) - d.y * sin(l), d.x * sin(l) + d.y * cos(l), d.z);
    d = vec3(d.x * cos(a) + d.z * sin(a) * s, d.y, -d.x * sin(a) * s + d.z * cos(a));
    transformed = aA + d;
  } else if (aK > 3.5 && aK < 4.5) {
    float t = uT * 1.3 + ph + aA.x * 900.0 + aA.z * 700.0, q = sin(t) * 0.06;
    d = vec3(d.x * cos(q) + d.z * sin(q), d.y, -d.x * sin(q) + d.z * cos(q)); transformed = aA + d;
  } else if (aK > 4.5 && aK < 5.5) {
    float w = clamp(iA.w, -2.4, 2.4), m = abs(w); if (aK > 5.1) w = -sign(w) * mix(m, 3.14159 - m, smoothstep(0.0, 0.6, m));
    float c = cos(w), s = sin(w);
    transformed = aA + vec3(d.x * c + d.z * s, d.y, -d.x * s + d.z * c);
  } else if (aK > 9.5) {
#ifdef SHIP_VIEW
    // Rigging never thinner than half a pixel: no crawling dots at a distance.
    vec4 mv = modelViewMatrix * instanceMatrix * vec4(aA, 1.0);
    float px = length(d) * length(instanceMatrix[0].xyz) * uPx / max(0.01, -mv.z);
    transformed = aA + d * max(1.0, 0.6 / max(px, 1e-5));
#endif
  } else if (aK > 6.5 && aK < 7.5) {
    float q = (-0.1 - sin(uT * 2.4 + ph) * 0.38) * iA.y;
    d = vec3(d.x, d.y * cos(q) - d.z * sin(q), d.y * sin(q) + d.z * cos(q)); transformed = aA + d;
  }
}
`;
const FRAG_HEAD = /* glsl */`
uniform sampler2D uFlags;
varying vec3 vShip; varying vec2 vSU; varying float vSail;
float shipHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float shipNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(shipHash(i), shipHash(i + vec2(1.0, 0.0)), f.x), mix(shipHash(i + vec2(0.0, 1.0)), shipHash(i + vec2(1.0, 1.0)), f.x), f.y); }
float seam(float x, float w, float f) { float d = 0.5 - abs(fract(x) - 0.5); return (1.0 - smoothstep(w, w + f, d)) * clamp(1.3 - f * 2.2, 0.0, 1.0); }
`;
// Seams, weathering and sailcloth. All derivatives are taken before any branch.
const FRAG = /* glsl */`
float shipRough = 0.8;
{
  float k = vSail; vec2 q = vSU; vec2 fw = fwidth(q) + vec2(1e-5);
  vec3 flagC = texture2D(uFlags, vSU).rgb;
  float n1 = shipNoise(q * vec2(0.35, 1.4)), n2 = shipNoise(q * vec2(2.1, 5.0) + 7.0);
  if (k < 0.5) {
    float row = q.y / 0.34, id = floor(row), butt = q.x / 7.0 + shipHash(vec2(id, 3.0));
    float s = max(seam(row, 0.05, fw.y / 0.34), seam(butt, 0.006, fw.x / 7.0) * clamp(1.4 - fw.y / 0.34, 0.0, 1.0));
    float tint = shipHash(vec2(id, floor(butt))) - 0.5;
    diffuseColor.rgb *= (1.0 + tint * 0.18 * clamp(1.6 - fw.y * 4.0, 0.0, 1.0)) * (0.8 + 0.4 * n1) * (0.92 + 0.16 * n2) * (1.0 - 0.38 * s);
    float wet = 1.0 - smoothstep(0.3, 1.5, vShip.y + (n1 - 0.5) * 0.9);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.42, 0.47, 0.4), wet * 0.8); shipRough = mix(0.78, 0.36, wet);
  } else if (k < 1.5) {
    float s = max(seam(q.x / 0.95, 0.03, fw.x / 0.95), 0.8 * seam(q.y / 3.1, 0.012, fw.y / 3.1));
    diffuseColor.rgb *= (0.84 + 0.26 * n1) * (0.95 + 0.1 * n2) * (1.0 - 0.17 * s); shipRough = 0.95;
  } else if (k > 1.5 && k < 2.5) { diffuseColor.rgb = flagC * (0.9 + 0.15 * n1); shipRough = 0.9;
  } else if (k > 5.5 && k < 6.5 || k > 4.5 && k < 5.5) {
    float s = max(seam(q.y / 2.3, 0.008, fw.y / 2.3), 0.6 * seam(q.x / 9.0 + 0.37 * floor(q.y / 2.3), 0.003, fw.x / 9.0));
    float streak = smoothstep(0.62, 0.9, shipNoise(vec2(q.x * 1.6, q.y * 0.12))) * (1.0 - smoothstep(1.0, 7.5, vShip.y));
    float plate = shipHash(vec2(floor(q.y / 2.3), floor(q.x / 9.0 + 0.37 * floor(q.y / 2.3)))) - 0.5, salt = smoothstep(0.45, 0.8, shipNoise(vec2(q.x * 0.55, q.y * 0.3) + 11.0)) * (1.0 - smoothstep(0.8, 5.0, vShip.y)), wash = smoothstep(0.5, 0.85, shipNoise(vec2(q.x * 0.9 + 3.0, q.y * 0.07)));
    diffuseColor.rgb *= (0.86 + 0.24 * n1) * (0.96 + 0.08 * n2) * (1.0 + 0.09 * plate) * (1.0 - 0.2 * s) * (1.0 - 0.14 * wash); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.1, 0.055), streak * 0.45); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.46, 0.48, 0.47), salt * 0.3);
    float wetS = 1.0 - smoothstep(0.6, 2.2, vShip.y + (n1 - 0.5) * 1.4); diffuseColor.rgb *= 1.0 - 0.35 * wetS; shipRough = mix(0.55, 0.25, wetS);
  }
}
`;
const inject = (sh, u, view = false) => {
  Object.assign(sh.uniforms, u);
  sh.vertexShader = (view ? '#define SHIP_VIEW\n' : '') + MOVE_HEAD + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvShip = position / uM; vSU = aU; vSail = aK;\n${MOVE}`);
};

/* Foam: along the waterline, thrown up by the stem, and the wake spreading astern. iW = (speed, sunk, L, B). */
const WAKE_V = /* glsl */`attribute vec4 iW; varying vec2 vW; varying vec4 vI;\n`;
const WAKE_F = /* glsl */`
{
  vec2 p = vec2(vW.x * vI.w * 3.2, (vW.y - 0.27) * vI.z * 2.6); // board units, ship-centred, bow +y
  float hl = vI.z * 0.5, z = p.y / hl, w = vI.w * 0.5 * sqrt(max(0.0, 1.0 - pow(abs(z), 2.6)));
  float s = 1.0 / vI.w, dHull = (abs(p.x) - w) * s, sp = vI.x;
  vec2 q = p * s * 2.6; float n = wNoise(q * vec2(2.3, 1.1) + vec2(0.0, uT * (0.5 + sp * 2.4))) * 0.6 + wNoise(q * vec2(5.1, 2.7) + vec2(3.0, uT * (0.8 + sp * 3.1))) * 0.4;
  float along = 1.0 - smoothstep(0.84, 1.02, abs(z));
  float edge = along * exp(-max(dHull, 0.0) * (7.0 - 3.0 * sp)) * (0.3 + 0.75 * sp);
  float aft = clamp(-z - 0.9, 0.0, 6.0), spread = 0.34 + aft * 0.2;
  float trail = (1.0 - smoothstep(-1.05, -0.8, z)) * exp(-aft * 1.05) * (1.0 - smoothstep(spread * 0.5, spread, abs(p.x) * s)) * sp;
  float bowD = clamp(1.03 - z, 0.0, 9.0), arm = abs(abs(p.x) * s - (0.06 + bowD * 0.42));
  float bow = step(z, 1.05) * exp(-arm * (8.0 - min(bowD, 2.0) * 2.0)) * exp(-bowD * 1.1) * sp * 1.25;
  float a = max(edge, max(trail, bow)); a = clamp(a * (0.25 + 0.75 * smoothstep(0.2, 0.85, n + a * 0.25)), 0.0, 0.72) * (1.0 - vI.y);
  vec2 rim = 1.0 - smoothstep(vec2(0.42), vec2(0.5), abs(vW)); diffuseColor = vec4(vec3(0.86, 0.9, 0.9), a * rim.x * rim.y);
}
`;

/** All ships of a battle: one instanced mesh per class, livery and flag, plus the foam. */
export class ShipSet {
  /** ships: [{ cls, flag, paint, siphon, f }]; f gets { ship } (its measures) and its slot. */
  constructor(ships, { detail = true, berths = false } = {}) {
    this.objects = []; this.t = { value: 0 }; this.px = { value: 1000 };
    const atlas = flagAtlas(ships.map((s) => s.flag)), tex = new THREE.CanvasTexture(atlas.canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; this.tex = tex;
    const by = new Map();
    for (const s of ships) { const key = [s.cls, s.flag, s.paint, s.siphon].join('|'); (by.get(key) || by.set(key, []).get(key)).push(s); }
    this.models = [...by.values()].map((list) => {
      const s = list[0], opt = { flagN: atlas.index[s.flag] ?? -1, detail, berths };
      if (s.paint) opt.paint = s.paint.map((h) => new THREE.Color(h).toArray());
      if (s.siphon) opt.siphon = true;
      const m = buildShip(s.cls, opt), n = list.length, iA = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
      m.geometry.setAttribute('iA', iA);
      const u = { uT: this.t, uPx: this.px, uM: { value: m.k }, uFlags: { value: tex } };
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8, metalness: 0 });
      mat.onBeforeCompile = (sh) => {
        inject(sh, u, true);
        sh.fragmentShader = FRAG_HEAD + sh.fragmentShader
          .replace('#include <color_fragment>', `#include <color_fragment>\n${FRAG}`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = shipRough;')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (vSail > 0.5 && vSail < 2.5) totalEmissiveRadiance += diffuseColor.rgb * vec3(0.2, 0.18, 0.14); else if (vSail > 7.5 && vSail < 8.5) totalEmissiveRadiance += diffuseColor.rgb * 0.7;');
      };
      mat.customProgramCacheKey = () => 'ship';
      const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
      depth.onBeforeCompile = (sh) => inject(sh, u); depth.customProgramCacheKey = () => 'shipDepth';
      const mesh = new THREE.InstancedMesh(m.geometry, mat, n); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.customDepthMaterial = depth;
      mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.raycast = () => {};
      list.forEach((x, i) => { x.f.ship = m; x.f.slot = i; x.f.model = mesh; x.f.iA = iA; });
      this.objects.push(mesh);
      return { mesh, m, iA, mat, depth };
    });
    this.tris = ships.reduce((n, s) => n + s.f.ship.tris, 0);
    ships.forEach((s, i) => { s.f.wake = i; });
    const pg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.iW = new THREE.InstancedBufferAttribute(new Float32Array(ships.length * 4), 4).setUsage(THREE.DynamicDrawUsage); pg.setAttribute('iW', this.iW);
    const wm = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 0.9, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    wm.onBeforeCompile = (sh) => {
      sh.uniforms.uT = this.t;
      sh.vertexShader = WAKE_V + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position.xz; vI = iW;');
      sh.fragmentShader = `uniform float uT; varying vec2 vW; varying vec4 vI;
float wHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float wNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wHash(i), wHash(i + vec2(1.0, 0.0)), f.x), mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), f.x), f.y); }
` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${WAKE_F}`);
    };
    wm.customProgramCacheKey = () => 'shipWake';
    this.wake = new THREE.InstancedMesh(pg, wm, ships.length); this.wake.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.wake.frustumCulled = false; this.wake.raycast = () => {}; this.wake.receiveShadow = true; this.wake.renderOrder = 2;
    this.objects.push(this.wake);
    this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.P = new THREE.Vector3(); this.Z = new THREE.Vector3(); this.Y = new THREE.Vector3(0, 1, 0);
  }

  /** m: the ship's matrix; scale its size; st: { oar, sail, aim, speed, sunk, yaw, x, z, waterY }. */
  place(f, m, scale, st) {
    f.model.setMatrixAt(f.slot, m);
    f.iA.setXYZW(f.slot, f.ph, st.oar, st.sail, st.aim);
    const L = f.ship.len * scale, B = f.ship.beam * scale, on = scale > 1e-4 ? 1 : 0;
    // The foam plane: 3.2 beams wide, 2.6 lengths long, its middle 0.27 of that astern.
    this.Q.setFromAxisAngle(this.Y, st.yaw); this.Z.set(0, 0, -0.27 * 2.6 * L).applyQuaternion(this.Q);
    this.M.compose(this.P.set(st.x + this.Z.x, st.waterY + 0.0006, st.z + this.Z.z), this.Q, this.Z.set(B * 3.2 * on + 1e-6, 1, L * 2.6 * on + 1e-6));
    this.wake.setMatrixAt(f.wake, this.M); this.iW.setXYZW(f.wake, st.speed, st.sunk, L || 1, B || 1);
  }

  /** viewH: the picture's height in pixels times the camera's focal scale. */
  end(time, viewH) { if (viewH) this.px.value = viewH; this.t.value = time; for (const o of this.models) { o.mesh.instanceMatrix.needsUpdate = true; o.iA.needsUpdate = true; } this.wake.instanceMatrix.needsUpdate = true; this.iW.needsUpdate = true; }

  dispose() { for (const o of this.models) { o.m.geometry.dispose(); o.mat.dispose(); o.depth.dispose(); o.mesh.dispose(); } this.wake.geometry.dispose(); this.wake.material.dispose(); this.wake.dispose(); this.tex.dispose(); }
}
