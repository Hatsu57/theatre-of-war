// Rivers, lakes and seas of the land boards: silty shallows over the visible bed, darker deep water,
// ripples carried along by the current, the sky mirrored at low angles, foam where it meets the bank.
import * as THREE from 'three';
import { battleLight } from './battleLight.js';
import { battleClimate } from '../../utils/battleClimate.js';
import { R } from './board.js';
import { recordedWeather } from '../../utils/weather.js';
import { seaGlsl, seaUniforms, seaWaves } from '../ground/ocean.js';

/** m: a MeshStandardMaterial on the flat water sheet; map: waterMap(); ripples: a tiling normal map. */
export function boardWaterMaterial(battle, map, ripples, { frozen = false } = {}) {
  const L = battleLight(battle), { arid } = battleClimate(battle), C = (h) => new THREE.Color(h);
  const u = {
    tWM: { value: map }, tWN: { value: ripples }, uWT: { value: 0 }, uWAmp: { value: 0.45 }, uWGloss: { value: 1 }, uWIce: { value: frozen ? 1 : 0 },
    uShal: { value: C(arid > 0.4 ? '#8b8258' : '#6f7048') }, uDeep: { value: C(arid > 0.4 ? '#3f5f57' : '#2c3d33') },
    uSShal: { value: C(arid > 0.3 ? '#3f7f80' : '#4a6b68') }, uSDeep: { value: C(arid > 0.3 ? '#0f3148' : '#15303f') },
    uSkyH: { value: C(L.horizon) }, uSkyZ: { value: L.sky.clone().lerp(C('#4f79ad'), (1 - L.dull) * 0.45).multiplyScalar(L.night ? 0.12 : 0.8 * L.level) },
  };
  if (L.night) u.uSkyH.value.multiplyScalar(0.8);
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.2, metalness: 0, transparent: true, envMapIntensity: 0.35 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWW; varying vec2 vWB;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWW = (modelMatrix * vec4(transformed, 1.0)).xyz; vWB = vec2(position.x, -position.y);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
      uniform sampler2D tWM; uniform sampler2D tWN; uniform float uWT; uniform float uWAmp; uniform float uWGloss; uniform float uWIce;
      uniform vec3 uShal; uniform vec3 uDeep; uniform vec3 uSShal; uniform vec3 uSDeep; uniform vec3 uSkyH; uniform vec3 uSkyZ;
      varying vec3 vWW; varying vec2 vWB;
      vec3 wN(vec2 p, vec2 f, float k) { // ripples drifting with the current: two copies half a cycle apart, so neither stretches
        float a = fract(uWT * 0.22), b = fract(uWT * 0.22 + 0.5);
        vec2 d = f * 0.16;
        vec3 n1 = texture2D(tWN, (p - d * a) * k).xyz * 2.0 - 1.0, n2 = texture2D(tWN, (p - d * b) * k + vec2(0.37, 0.61)).xyz * 2.0 - 1.0;
        return mix(n1, n2, abs(a * 2.0 - 1.0));
      }
      float iH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float iN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(iH(i), iH(i + vec2(1.0, 0.0)), f.x), mix(iH(i + vec2(0.0, 1.0)), iH(i + vec2(1.0, 1.0)), f.x), f.y); }
      float iF(vec2 p) { return iN(p) * 0.5 + iN(p * 2.1 + vec2(3.7, 1.9)) * 0.27 + iN(p * 4.3 + vec2(8.1, 5.3)) * 0.15 + iN(p * 8.9 + vec2(1.3, 9.7)) * 0.08; }
      float iCrack(vec2 p, float w) { // the lines between floes: the difference of the two nearest cell centres
        p += (vec2(iN(p * 2.3), iN(p * 2.3 + vec2(7.7, 2.1))) - 0.5) * 0.7;
        vec2 g = floor(p); float a = 9.0, b = 9.0;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 c = g + vec2(float(i), float(j)); float d = length(c + vec2(iH(c), iH(c + vec2(17.0, 31.0))) - p); if (d < a) { b = a; a = d; } else if (d < b) { b = d; } }
        return 1.0 - smoothstep(0.0, w, b - a);
      }`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        vec4 wm = texture2D(tWM, vWB / ${(2 * R).toFixed(3)} + vec2(0.5));
        float wD = wm.r * 0.01 - 0.002;
        vec2 wF = (wm.gb * 2.0 - 1.0) * (1.0 - wm.a) + vec2(0.35, 0.2) * wm.a * 0.4;
        vec3 wn = wN(vWB, wF, 9.0) * 0.6 + wN(vWB.yx * vec2(1.0, -1.0) + vec2(0.13, 0.0), vec2(wF.y, -wF.x), 23.0) * 0.4;
        float wIn = smoothstep(0.0, 0.0011, wD);
        float wDeep = smoothstep(0.0006, 0.0052, wD + wn.x * 0.0004);
        vec3 wCol = mix(mix(uShal, uDeep, wDeep), mix(uSShal, uSDeep, wDeep), wm.a);
        float wBreak = 0.5 + 0.5 * sin(wD * 5200.0 - uWT * 1.1 * wm.a + wn.y * 7.0);
        float wFoam = smoothstep(0.0013, 0.0003, wD) * (0.25 + 0.75 * wBreak) * mix(0.16, 0.6, wm.a) * (1.0 - uWIce);
        float wSnow = 0.0;
        if (uWIce > 0.5) { // clear ice, dark over the depths, cracked, frosted at the edge, snow blown over it in drifts
          float cloud = iF(vWB * 9.0), crack = max(iCrack(vWB * 5.5, 0.05), iCrack(vWB * 15.0 + vec2(4.1, 2.3), 0.07) * 0.45);
          wSnow = clamp(smoothstep(0.5, 0.66, iF(vWB * vec2(4.2, 6.4) + vec2(11.0, 5.0))) + smoothstep(0.0026, 0.0004, wD) * 0.8, 0.0, 1.0);
          wCol = mix(vec3(0.085, 0.115, 0.125), vec3(0.24, 0.3, 0.32), cloud * cloud * 1.6) + crack * vec3(0.26, 0.3, 0.32);
          wCol = mix(wCol, vec3(0.62, 0.66, 0.7) * (0.86 + 0.2 * iN(vWB * 90.0)), wSnow * 0.9);
        }
        diffuseColor.rgb = mix(wCol, vec3(0.8, 0.82, 0.8), wFoam);
        diffuseColor.a = wIn * mix(mix(0.5, 0.96, wDeep), 0.97, uWIce);
        if (wIn < 0.004) discard;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, mix(0.22, 0.85, max(wSnow, wFoam)), max(uWIce, wFoam));')
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        vec3 wNW = normalize(vec3(wn.x * uWAmp, 1.0, wn.y * uWAmp) * vec3(1.0 - uWIce * 0.85, 1.0, 1.0 - uWIce * 0.85));
        normal = normalize((viewMatrix * vec4(wNW, 0.0)).xyz);`)
      .replace('#include <opaque_fragment>', /* glsl */ `
        vec3 wV = normalize(cameraPosition - vWW), wR = reflect(-wV, wNW);
        float wFr = 0.02 + 0.98 * pow(1.0 - clamp(dot(wV, wNW), 0.0, 1.0), 5.0);
        wFr *= mix(1.0, 0.7 * (1.0 - wSnow), uWIce) * uWGloss * mix(1.0, 0.5, wm.a);
        outgoingLight = mix(outgoingLight, mix(uSkyH, uSkyZ, smoothstep(0.02, 0.6, wR.y)), wFr);
        diffuseColor.a = max(diffuseColor.a, wFr * wIn);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'board-water';
  m.userData.u = u;
  return m;
}

/** The open sea under a naval battle: the wind waves of the ground view (ocean.js) at the ships' scale, the sky mirrored, whitecaps. */
export function navalSeaMaterial(battle) {
  const L = battleLight(battle), C = (h) => new THREE.Color(h), M = 0.0024; // board units to a metre of ship
  const u = { ...seaUniforms(seaWaves(Math.min(0.55, recordedWeather(battle).wind ?? 0.3), 0.8)), uWT: { value: 0 }, uWQ: { value: 2 }, uSkyH: { value: C(L.horizon) }, uSkyZ: { value: L.sky.clone().lerp(C('#4f79ad'), (1 - L.dull) * 0.55).multiplyScalar(L.night ? 0.12 : 0.62 * L.level) } };
  if (L.night) u.uSkyH.value.multiplyScalar(0.8);
  const m = new THREE.MeshStandardMaterial({ color: L.night ? '#0a1a28' : '#0e2f3a', roughness: 0.25, metalness: 0, transparent: true, opacity: 0.93, envMapIntensity: 0.4 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWW;').replace('#include <project_vertex>', '#include <project_vertex>\nvWW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
      ${seaGlsl}
      uniform float uWT; uniform float uWQ; uniform vec3 uSkyH; uniform vec3 uSkyZ; varying vec3 vWW;
      float sH(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float sN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(sH(i), sH(i + vec2(1.0, 0.0)), f.x), mix(sH(i + vec2(0.0, 1.0)), sH(i + vec2(1.0, 1.0)), f.x), f.y); }`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        vec2 wp = vWW.xz / ${M.toFixed(5)}; float wd = distance(cameraPosition, vWW) / ${M.toFixed(5)};
        // the wave trains bend and come in groups, so that no eye finds the pattern again
        vec2 wq = wp + (vec2(sN(wp * 0.011), sN(wp * 0.011 + 37.0)) - 0.5) * 26.0 + (vec2(sN(wp * 0.043 + 5.0), sN(wp * 0.043 + 71.0)) - 0.5) * 5.0;
        float group = 0.3 + 0.8 * smoothstep(0.2, 0.8, sN(wp * 0.02 + vec2(uWT * 0.03, 9.0))), wfar = smoothstep(90.0, 650.0, wd);
        vec4 sw = seaNormal(wq, wd * 1.3, uWT);
        // a second, crossing sea of another length, stronger in other places
        vec4 s2 = seaNormal(mat2(0.829, 0.559, -0.559, 0.829) * wq * 0.63 + 211.0, wd * 0.9, uWT * 0.8 + 40.0); s2.xz = vec2(0.829 * s2.x + 0.559 * s2.z, -0.559 * s2.x + 0.829 * s2.z);
        float cross2 = smoothstep(0.25, 0.75, sN(wp * 0.017 + 53.0)); sw = mix(sw, s2, 0.2 + 0.6 * cross2); sw.xyz = normalize(mix(vec3(0.0, 1.0, 0.0), sw.xyz, group * (1.0 - 0.82 * wfar))); sw.w *= group * (1.0 - wfar);
        vec2 rq = wq * 0.9 + uWT * 0.7, rb = wp * 0.21 - uWT * 0.12; float rk = (1.0 - smoothstep(250.0, 900.0, wd)) * step(0.5, uWQ), r0 = sN(rq), b0 = sN(rb);
        vec3 wNW = normalize(sw.xyz + vec3(r0 - sN(rq + vec2(0.4, 0.0)), 0.0, r0 - sN(rq + vec2(0.0, 0.4))) * 0.35 * rk + vec3(b0 - sN(rb + vec2(0.35, 0.0)), 0.0, b0 - sN(rb + vec2(0.0, 0.35))) * 0.22 * (1.0 - 0.6 * wfar));
        float gust = sN(wp * 0.006 + uWT * 0.01) * 0.6 + sN(wp * 0.017) * 0.4; diffuseColor.rgb *= 0.78 + 0.5 * gust;
        diffuseColor.rgb += vec3(0.0, 0.035, 0.032) * smoothstep(0.05, 0.4, sw.w);
        float cap = smoothstep(0.3, 0.5, sw.w) * smoothstep(0.5, 0.75, sN(wp * 0.4 + uWT * 0.2)) * step(0.5, uWQ); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8), cap * 0.75);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor, 0.42, smoothstep(200.0, 1200.0, wd)), 0.9, cap);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(wNW, 0.0)).xyz);')
      .replace('#include <opaque_fragment>', /* glsl */ `
        vec3 wV = normalize(cameraPosition - vWW), wR = reflect(-wV, wNW); float wFr = (0.02 + 0.98 * pow(1.0 - clamp(dot(wV, wNW), 0.0, 1.0), 5.0)) * 0.8 * (1.0 - cap);
        outgoingLight = mix(outgoingLight, mix(uSkyH, uSkyZ, smoothstep(0.02, 0.55, abs(wR.y))), wFr); diffuseColor.a = max(diffuseColor.a, wFr);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'naval-sea'; m.userData.u = u; return m;
}
