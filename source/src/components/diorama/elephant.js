// War elephants of the replay boards: an Asian bull with cloth, girths and a wooden tower, sculpted by
// scripts/blender/elephant.py. Drawn as one instanced mesh a side; legs, trunk, ears and tail are moved in the
// vertex shader from a few numbers per animal. The driver and the archers in the tower are ordinary soldiers.
import * as THREE from 'three';
import { loadAsset, releaseAsset } from '../../utils/assets.js';

export const isElephant = (un) => un.kind === 'cav' && /\belephants?\b/i.test(un.label || '');
export const ELE_S = 0.0171; // metres to board units (times the figures' own scale)
let DATA = null, promise = null;
export const elephantReady = () => !!DATA;
export function loadElephant() {
  promise ||= loadAsset('models/elephant').then((meta) => {
    const bin = atob(meta.bin), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    releaseAsset('models/elephant'); DATA = { ...meta, bin: null, buf: u8.buffer }; return true;
  }).catch((e) => { console.warn('elephant', e.message); promise = null; return false; });
  return promise;
}
/** Where his men are, in metres: feet, facing. The driver sits astride the neck, his legs behind the ears. */
export const riders = () => { const [x, z, w, l] = DATA.tower, y = DATA.floor + 0.02; return [
  { type: 'crew', role: 'driver', at: [0, DATA.neck[1] - 0.86, DATA.neck[2] - 0.12], turn: 0 },
  { type: 'arch', at: [x - w * 0.48, y, z + l * 0.42], turn: -0.2 }, { type: 'arch', at: [x + w * 0.48, y, z + l * 0.22], turn: 0.25 }, { type: 'arch', at: [x - w * 0.05, y, z - l * 0.5], turn: 0.05 }]; };

const lin = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
function geometry(level) {
  const [at, n, it, m] = DATA.levels[level], dv = new DataView(DATA.buf), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), limb = new Float32Array(n * 4), S = 16;
  for (let i = 0; i < n; i++) {
    const o = at + i * S;
    for (let k = 0; k < 3; k++) { pos[i * 3 + k] = (dv.getInt16(o + k * 2, true) / 4000) * ELE_S; nor[i * 3 + k] = dv.getInt8(o + 8 + k) / 127; col[i * 3 + k] = lin[dv.getUint8(o + 12 + k)]; }
    limb[i * 4] = dv.getUint8(o + 7); limb[i * 4 + 1] = dv.getUint8(o + 11) / 255; limb[i * 4 + 2] = dv.getUint8(o + 6); limb[i * 4 + 3] = dv.getUint8(o + 15) / 255;
  }
  const g = new THREE.BufferGeometry(), set = (k, a, s) => g.setAttribute(k, new THREE.BufferAttribute(a, s));
  set('position', pos, 3); set('normal', nor, 3); set('color', col, 3); set('aLimb', limb, 4); g.setIndex(new THREE.BufferAttribute(new Uint16Array(DATA.buf.slice(it, it + m * 2)), 1));
  return g;
}

const K = ELE_S.toFixed(6);
const VERT = /* glsl */ `
attribute vec4 aLimb; attribute vec4 aGait; attribute vec4 aMood;
varying vec4 vEle; varying vec3 vRest0;
void turnX(inout vec3 p, inout vec3 n, vec2 o, float a) { float s = sin(a), c = cos(a); p.yz -= o; p.yz = vec2(p.y * c - p.z * s, p.y * s + p.z * c) + o; n.yz = vec2(n.y * c - n.z * s, n.y * s + n.z * c); }
void turnY(inout vec3 p, inout vec3 n, vec2 o, float a) { float s = sin(a), c = cos(a); p.xz -= o; p.xz = vec2(p.x * c + p.z * s, p.z * c - p.x * s) + o; n.xz = vec2(n.x * c + n.z * s, n.z * c - n.x * s); }
// aGait: phase, pace (0 stand, 1 walk, 2 run), time, seed; aMood: trunk raised, fallen, ears spread, -
void elephant(inout vec3 p, inout vec3 n) {
  p /= ${K}; float L = floor(aLimb.x + 0.5), w = aLimb.y, ph = aGait.x, go = min(aGait.y, 1.6), t = aGait.z + aGait.w * 40.0, live = 1.0 - aMood.y;
  if (L > 0.5 && L < 4.5) {
    // he walks with one foot at a time: hind, fore of the same side, hind, fore
    float q = ph + (L < 1.5 ? 1.5708 : L < 2.5 ? 4.7124 : L < 3.5 ? 0.0 : 3.1416); bool fore = L < 2.5;
    float swing = -sin(q) * (0.30 + 0.12 * go) * min(go, 1.0), lift = max(0.0, cos(q)) * (0.55 + 0.25 * go) * min(go, 1.0);
    turnX(p, n, vec2(fore ? 0.66 : 0.60, fore ? 0.78 : -1.14), lift * (1.0 - smoothstep(0.45, 0.85, p.y)));
    turnX(p, n, vec2(1.75, fore ? 0.78 : -1.10), swing * w + aMood.y * w * (fore ? -0.35 : 0.3));
  } else if (L > 4.5 && L < 5.5) {
    float sway = sin(t * 0.9) * 0.16 + sin(t * 0.37) * 0.1 + sin(ph) * 0.10 * go;
    turnX(p, n, vec2(2.02, 2.24), -(aMood.x * 1.35 + 0.10 * sin(t * 0.61) + 0.05) * w * live);
    turnY(p, n, vec2(0.0, 2.2), sway * w * live);
    p.x += sway * w * 0.5 * live;
  } else if (L > 5.5 && L < 6.5) { p.x += sin(t * 1.7 + p.y * 2.0) * 0.12 * w * live; }
  else if (L > 6.5) { float s = L < 7.5 ? 1.0 : -1.0; turnY(p, n, vec2(0.42 * s, 1.56), -s * w * live * (0.10 + 0.16 * sin(t * 1.3 + 0.5 * s) + aMood.z * 0.75)); }
  float sink = abs(sin(ph * 2.0)) * 0.025 * min(go, 1.0); if (L < 0.5 || L > 4.5) p.y -= sink;
  p *= ${K};
}`;
const FRAG = /* glsl */ `
varying vec4 vEle; varying vec3 vRest0; uniform vec3 uCloth, uCloth2;
float eH(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float eN(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(eH(i), eH(i + vec3(1.0, 0.0, 0.0)), f.x), mix(eH(i + vec3(0.0, 1.0, 0.0)), eH(i + vec3(1.0, 1.0, 0.0)), f.x), f.y), mix(mix(eH(i + vec3(0.0, 0.0, 1.0)), eH(i + vec3(1.0, 0.0, 1.0)), f.x), mix(eH(i + vec3(0.0, 1.0, 1.0)), eH(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z); }`;

/** side cloths: the dyed ground and the pattern colour. */
const DYES = [['#a32a2c', '#e2bd66'], ['#33598f', '#e0ca96'], ['#8a3170', '#e4c274'], ['#2c7562', '#e2ca88']];
export function elephantMesh(count, { level = 0, dye = 0 } = {}) {
  const g = geometry(level), gait = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4), mood = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  gait.setUsage(THREE.DynamicDrawUsage); mood.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aGait', gait); g.setAttribute('aMood', mood);
  const uniforms = { uCloth: { value: new THREE.Color(DYES[dye][0]) }, uCloth2: { value: new THREE.Color(DYES[dye][1]) } };
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 });
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT)
      .replace('#include <beginnormal_vertex>', `vec3 objectNormal = normal; vec3 eleP = position; vRest0 = position / ${K}; vEle = vec4(floor(aLimb.z + 0.5), aLimb.w, aMood.y, aGait.w); elephant(eleP, objectNormal);`)
      .replace('#include <begin_vertex>', 'vec3 transformed = eleP;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
      float eM = vEle.x, ePix = length(fwidth(vRest0));
      if (eM < 0.5) { // hide: a net of fine cracks, stains, dried mud below
        float net = abs(eN(vRest0 * 26.0) - 0.5) + abs(eN(vRest0 * 57.0 + 7.0) - 0.5) * 0.7;
        diffuseColor.rgb *= mix(mix(0.80, 1.06, smoothstep(0.03, 0.34, net)), 0.97, smoothstep(0.02, 0.12, ePix)) * (0.98 + 0.4 * eN(vRest0 * 2.3 + vEle.w * 9.0));
      } else if (eM > 1.5 && eM < 2.5) { // woollen cloth with rows of pearl roundels, as on Sasanian silks and reliefs
        float side = abs(vRest0.x), arc = side < 0.62 ? side : 0.62 + max(0.0, 2.72 - vRest0.y); vec2 q = vec2(vRest0.z + 0.35, arc) / 0.34, id = floor(q), c = fract(q) - 0.5; float r = length(c), a = atan(c.y, c.x);
        float ring = smoothstep(0.07, 0.045, abs(r - 0.36)) * smoothstep(0.1, 0.35, abs(sin(a * 7.0))), mid = smoothstep(0.17, 0.14, abs(c.x) + abs(c.y)) * smoothstep(0.045, 0.07, abs(c.x) + abs(c.y));
        float bord = step(diffuseColor.b, 0.5); vec3 cl = mix(uCloth, uCloth2, clamp(ring + mid, 0.0, 1.0) * 0.8 * (1.0 - smoothstep(0.03, 0.12, ePix)));
        cl = mix(cl, uCloth2 * (0.75 + 0.25 * step(0.5, fract((vRest0.z + arc) * 9.0))), bord);
        diffuseColor.rgb = cl * (0.78 + 0.3 * eN(vRest0 * 7.0)) * (0.93 + 0.07 * sin(vRest0.z * 900.0) * (1.0 - smoothstep(0.001, 0.004, ePix)));
      } else if (eM > 2.5 && eM < 4.5) diffuseColor.rgb *= 0.72 + 0.5 * eN(vRest0 * vec3(40.0, 9.0, 40.0));
      diffuseColor.rgb *= mix(0.5, 1.0, vEle.y);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness; if (vEle.x > 0.5 && vEle.x < 1.5) roughnessFactor = 0.42; if (vEle.x > 5.5 && vEle.x < 6.5) roughnessFactor = 0.12;');
  };
  material.customProgramCacheKey = () => 'war-elephant';
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT).replace('#include <begin_vertex>', 'vec3 transformed = position, eleN = normal; elephant(transformed, eleN); vEle = vec4(0.0); vRest0 = vec3(0.0);'); };
  depth.customProgramCacheKey = () => 'war-elephant-depth';
  const mesh = new THREE.InstancedMesh(g, material, count); mesh.customDepthMaterial = depth; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.raycast = () => null;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.userData.gait = gait; mesh.userData.mood = mood;
  mesh.userData.dispose = () => { g.dispose(); material.dispose(); depth.dispose(); mesh.dispose(); };
  return mesh;
}
