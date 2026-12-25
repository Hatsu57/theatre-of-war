// Turf and trodden earth of the bastioned fortresses, from photo-scanned ground (Poly Haven, CC0).
import * as THREE from 'three';
import { loadPbrSet, GROUND_LAYERS, LAYER_SIZE_M } from '../../render/pbr.js';

const blank = (() => {
  const t = new THREE.DataArrayTexture(new Uint8Array([128, 128, 255, 255]), 1, 1, 1);
  t.needsUpdate = true;
  return t;
})();

/**
 * Turf and trodden earth of ramparts: two ground scans blended by wear (aBare), slope and chance, read at two
 * scales so that no tile shows, in the tones of the country round about.
 */
export function rampartMaterial({ textureSize = 2048, aniso = 8, scope = 'ground', dry = false }) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, side: THREE.DoubleSide }), at = (l) => new THREE.Vector2(Math.max(0, GROUND_LAYERS.indexOf(l)), LAYER_SIZE_M[l] || 2.5);
  const u = { tECol: { value: blank }, tENH: { value: blank }, uEOn: { value: 0 }, uETurf: { value: at('grass_ground') }, uESoil: { value: at('farm_soil') }, uEGreen: { value: new THREE.Color(dry ? '#8d8558' : '#6f7446') }, uEStraw: { value: new THREE.Color(dry ? '#a5966a' : '#8f8856') }, uEDirt: { value: new THREE.Color(dry ? '#a08a68' : '#7d6a50') } };
  loadPbrSet('ground', textureSize, aniso, scope).then((set) => { u.tECol.value = set.col; u.tENH.value = set.nh; u.uEOn.value = 1; }).catch((e) => console.warn('earth scans', e));
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aBare; varying vec3 vEp; varying float vBare; varying float vUp;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvEp = (modelMatrix * vec4(transformed, 1.0)).xyz; vBare = aBare; vUp = normal.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        precision highp sampler2DArray;
        uniform sampler2DArray tECol; uniform sampler2DArray tENH; uniform float uEOn; uniform vec2 uETurf; uniform vec2 uESoil; uniform vec3 uEGreen; uniform vec3 uEStraw; uniform vec3 uEDirt;
        varying vec3 vEp; varying float vBare; varying float vUp;
        float eHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float eNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(eHash(i), eHash(i + vec2(1.0, 0.0)), f.x), mix(eHash(i + vec2(0.0, 1.0)), eHash(i + vec2(1.0, 1.0)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 ep = vEp.xz + vEp.y * vec2(0.6, 0.35), er = mat2(0.8, 0.6, -0.6, 0.8) * ep;
        float eF = 1.0 - smoothstep(120.0, 600.0, length(vEp - cameraPosition)), n1 = eNoise(ep * 0.021), n2 = eNoise(er * 0.13), n3 = eNoise(ep * 0.71), n4 = eNoise(er * 3.1);
        vec3 pT = vec3(ep / uETurf.y, uETurf.x), pS = vec3(ep / uESoil.y, uESoil.x);
        vec3 cT = texture(tECol, pT).rgb / max(textureLod(tECol, pT, 9.0).rgb, vec3(0.03)), cS = texture(tECol, pS).rgb / max(textureLod(tECol, pS, 9.0).rgb, vec3(0.03));
        vec3 cF = texture(tECol, vec3(er / (uETurf.y * 7.3), uETurf.x)).rgb / max(textureLod(tECol, pT, 9.0).rgb, vec3(0.03));
        float eB = smoothstep(0.5, 0.72, vBare * 0.62 + (n2 * 0.45 + n3 * 0.35 + n4 * 0.2) * 0.62 + (1.0 - vUp) * 0.25);
        vec3 eG = mix(uEGreen, uEStraw, smoothstep(0.3, 0.75, n1 * 0.5 + n2 * 0.35 + n3 * 0.15)) * (0.8 + 0.4 * mix(0.5, n4, eF)) * mix(0.86, 1.12, n2);
        vec3 eD = uEDirt * (0.82 + 0.36 * n3) * mix(0.9, 1.08, n1);
        diffuseColor.rgb = mix(eG * mix(vec3(1.0), cT * mix(vec3(1.0), cF, 0.45), uEOn), eD * mix(vec3(1.0), cS, uEOn), eB);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec2 tn = mix(texture(tENH, pT).xy * 2.0 - 1.0, texture(tENH, pS).xy * 2.0 - 1.0, eB) * uEOn + (vec2(n3, n4) - 0.5) * 0.3 * eF;
          normal = normalize(normal + normalize(mat3(viewMatrix) * vec3(1.0, 0.0, 0.0)) * tn.x + normalize(mat3(viewMatrix) * vec3(0.0, 0.0, 1.0)) * tn.y);
        }`);
  };
  m.customProgramCacheKey = () => 'rampart';
  return m;
}
