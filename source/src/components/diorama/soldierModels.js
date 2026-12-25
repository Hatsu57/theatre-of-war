// Detailed soldier models (generated with Higgsfield, Rodin Gen-2.5; see Sources & licence) for
// figures close to the camera. Far figures keep the light kit miniatures; each frame the nearest
// infantry of a side whose kit matches a model are drawn with the full model instead.
//
// A model is used only where it fits the period and the kit the atlas already shows:
//   legionary     Roman infantry before 260 (segmented plate armour, scutum, galea);
//   man-at-arms   European infantry 1200–1339 in mail and a heraldic surcoat (not crusader orders);
//   ww2-infantry  1939–1945 armies with round-domed helmets (US M1, Soviet SSh-40, Adrian pattern).
//     German, Finnish (Stahlhelm) and British (Brodie) soldiers keep their kit figures.
//
// The models are static meshes (no skeleton), so their limbs are posed in the vertex shader: the
// legs and arms are found from measured body landmarks and rotated about the hips, knees and
// shoulders, blending smoothly across the joints like a simple skin. That gives a walking gait,
// a fighting stance with weapon thrusts in melee, and limp limbs while the replay's physics
// topples a falling soldier.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { loadAsset, releaseAsset } from '../../utils/assets.js';

export function soldierModelFor(kit, nation, year) {
  if (nation === 'rome' && year < 260) return 'legionary';
  if (year >= 1200 && year < 1340 && kit.surcoat && kit.head === 'greathelm' && !kit.cross) return 'man-at-arms';
  if (year >= 1939 && year <= 1945 && ['m1', 'ssh40', 'adrian'].includes(kit.head)) return 'ww2-infantry';
  return null;
}

const cache = new Map();
const KIT_H = 0.042; // height of a kit miniature before the diorama scale

// Landmarks measured from each mesh, in body heights from the feet, x relative to the bounding-box
// centre: body centre line, half the distance between the legs, arm-swing scale, weapon side
// (−1 = −x hand), and style (0 = sword and shield, 1 = rifle and bayonet).
const BODY = {
  legionary: [-0.0365, 0.094, 1, -1, 0],
  'man-at-arms': [-0.0145, 0.076, 1, -1, 0],
  'ww2-infantry': [-0.031, 0.08, 0.55, -1, 1],
};

const ANIM_GLSL = /* glsl */ `
attribute vec4 aAnim;   // gait phase, walking 0..1, fighting 0..1, fallen 0..1
uniform vec4 uBody;     // centre x, leg half-spacing, arm-swing scale, weapon side
uniform float uStyle;
vec3 towRotX(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x, c * v.y - s * v.z, s * v.y + c * v.z); }
vec3 towRotZ(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c * v.x - s * v.y, s * v.x + c * v.y, v.z); }
void towLimb(inout vec3 p, inout vec3 n, vec3 piv, float ax, float az) {
  p = piv + towRotZ(towRotX(p - piv, ax), az);
  n = towRotZ(towRotX(n, ax), az);
}
vec3 towAnimate(vec3 pos, inout vec3 nrm) {
  vec3 p = pos / ${KIT_H.toFixed(4)};
  float ph = aAnim.x, walk = aAnim.y * (1.0 - aAnim.z), atk = aAnim.z, dead = aAnim.w;
  float rx = p.x - uBody.x, side = rx < 0.0 ? -1.0 : 1.0, ax = abs(rx);
  float weapon = side * uBody.w > 0.0 ? 1.0 : 0.0;
  float sw = sin(ph + (side > 0.0 ? 0.0 : 3.14159));
  // Legs: hip swing, knee bend on the back-swing; a braced stance in melee; splayed when fallen.
  float wLeg = (1.0 - smoothstep(0.36, 0.47, p.y)) * (1.0 - smoothstep(0.12, 0.15, ax));
  if (wLeg > 0.0) {
    float lx = uBody.x + side * uBody.y;
    float legA = walk * 0.42 * sw + atk * (weapon > 0.5 ? -0.2 : 0.28) + atk * 0.05 * sin(ph * 0.5);
    float knee = walk * max(0.0, -sw) * 0.75 + atk * 0.18 + dead * 0.45;
    float wKnee = wLeg * (1.0 - smoothstep(0.2, 0.28, p.y));
    towLimb(p, nrm, vec3(lx, 0.26, 0.0), knee * wKnee, 0.0);
    towLimb(p, nrm, vec3(lx, 0.47, 0.0), -legA * wLeg, side * 0.16 * dead * wLeg);
  }
  // Arms: swing against the legs; in melee the weapon arm thrusts and the shield arm guards.
  float wArm = smoothstep(0.13, 0.16, ax) * smoothstep(0.1, 0.22, p.y) * (1.0 - smoothstep(0.8, 0.86, p.y));
  if (wArm > 0.0) {
    float pulse = pow(max(0.0, sin(ph * 0.55 + side)), 2.0);
    float armA = -sw * walk * 0.34 * uBody.z + 0.035 * sin(ph * 0.15 + side) * (1.0 - walk);
    float fight = uStyle > 0.5 ? 0.55 + 0.35 * pulse : (weapon > 0.5 ? 0.45 + 0.95 * pulse : 0.45);
    armA = mix(armA, fight, atk) * (1.0 - dead) + dead * 0.35;
    towLimb(p, nrm, vec3(uBody.x + side * 0.17, 0.76, 0.0), -armA * wArm, side * 0.75 * dead * wArm);
  }
  return p * ${KIT_H.toFixed(4)};
}
`;

function animate(material, body, depth = false) {
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uBody = { value: new THREE.Vector4(body[0], body[1], body[2], body[3]) };
    sh.uniforms.uStyle = { value: body[4] };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + ANIM_GLSL);
    if (depth) {
      sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 towN = vec3(0.0, 1.0, 0.0);\nvec3 transformed = towAnimate(position, towN);');
    } else {
      sh.vertexShader = sh.vertexShader
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(normal);\nvec3 towPos = towAnimate(position, objectNormal);')
        .replace('#include <begin_vertex>', 'vec3 transformed = towPos;');
    }
  };
  material.customProgramCacheKey = () => 'tow-soldier-' + body.join(',') + (depth ? '-d' : '');
}

function decode(dataUrl) {
  const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  const bin = atob(b64), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

/** { geometry, material } scaled to a kit miniature: feet at y = 0, facing +z. */
export function loadSoldierModel(key, hd = false) {
  const file = `models/${key}${hd ? '-hd' : ''}`;
  if (cache.has(file)) return cache.get(file);
  const p = loadAsset(file).catch((e) => { if (hd) return loadAsset(`models/${key}`); throw e; }).then((url) => new Promise((resolve, reject) => {
    new GLTFLoader().parse(decode(url), '', (gltf) => {
      releaseAsset(file);
      let mesh = null;
      gltf.scene.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
      if (!mesh) { reject(new Error(`no mesh in ${key}`)); return; }
      mesh.updateWorldMatrix(true, false);
      const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
      geometry.computeBoundingBox();
      const bb = geometry.boundingBox, h = bb.max.y - bb.min.y;
      const k = KIT_H / h;
      geometry.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2).scale(k, k, k);
      const material = mesh.material;
      // The replay boards are lit mostly by sky light: full metal reads almost black there.
      material.metalness = Math.min(material.metalness, 0.55);
      material.envMapIntensity = 1.3;
      const body = BODY[key] || BODY.legionary;
      animate(material, body);
      const depthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      animate(depthMaterial, body, true);
      resolve({ geometry, material, depthMaterial });
    }, reject);
  }));
  p.catch(() => cache.delete(file));
  cache.set(file, p);
  return p;
}

const tmp = new THREE.Matrix4();
const camLocal = new THREE.Vector3();
const zero = new THREE.Matrix4().makeScale(0, 0, 0);

/**
 * Near-camera detail for one instanced kit mesh. Each update picks up to `cap` living figures
 * within `range` of the camera, draws them with the full model and hides their miniature.
 */
export class NearDetail {
  constructor(model, cap = 90) {
    this.cap = cap;
    // Each detail mesh has its own copy of the geometry for its per-figure animation state.
    const geometry = model.geometry.clone();
    this.anim = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    this.anim.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aAnim', this.anim);
    this.mesh = new THREE.InstancedMesh(geometry, model.material, cap);
    if (model.depthMaterial) this.mesh.customDepthMaterial = model.depthMaterial;
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.raycast = () => {};
    this.pick = [];
  }

  update(kitMesh, camera, range) {
    const a = kitMesh.instanceMatrix.array, n = kitMesh.count;
    // The replay writes each figure's gait, fighting and falling state here (see Forces).
    if (!kitMesh.userData.anim) kitMesh.userData.anim = new Float32Array(kitMesh.instanceMatrix.count * 4);
    const st = kitMesh.userData.anim, an = this.anim.array;
    // Camera in the board's own space (the diorama root is scaled and placed on the globe).
    kitMesh.updateWorldMatrix(true, false);
    kitMesh.worldToLocal(camLocal.copy(camera.position));
    const cx = camLocal.x, cy = camLocal.y, cz = camLocal.z, r2 = range * range;
    const pick = this.pick; pick.length = 0;
    for (let i = 0; i < n; i++) {
      const o = i * 16;
      const sx = a[o] * a[o] + a[o + 1] * a[o + 1] + a[o + 2] * a[o + 2];
      if (sx < 1e-8) continue; // hidden (dead and sunk, or not shown)
      const dx = a[o + 12] - cx, dy = a[o + 13] - cy, dz = a[o + 14] - cz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < r2) pick.push(d2, i);
    }
    let m = pick.length / 2;
    if (m > this.cap) {
      const idx = Array.from({ length: m }, (_, j) => j).sort((p, q) => pick[p * 2] - pick[q * 2]).slice(0, this.cap);
      const keep = idx.map((j) => pick[j * 2 + 1]);
      pick.length = 0; for (const i of keep) pick.push(0, i);
      m = this.cap;
    }
    for (let j = 0; j < m; j++) {
      const i = pick[j * 2 + 1];
      tmp.fromArray(a, i * 16);
      this.mesh.setMatrixAt(j, tmp);
      an[j * 4] = st[i * 4]; an[j * 4 + 1] = st[i * 4 + 1]; an[j * 4 + 2] = st[i * 4 + 2]; an[j * 4 + 3] = st[i * 4 + 3];
      kitMesh.setMatrixAt(i, zero);
    }
    this.mesh.count = m;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.anim.needsUpdate = true;
  }

  dispose() { this.mesh.geometry.dispose(); this.mesh.dispose(); }
}
