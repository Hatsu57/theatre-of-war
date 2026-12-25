// GLSL fragments that let a custom ShaderMaterial (lights: true) receive three.js directional shadows.
import * as THREE from 'three';

export const shadowVertPars = /* glsl */ `
  #include <shadowmap_pars_vertex>
`;
/** Needs `vec4 worldPosition` and `vec3 transformedNormal` (view space) in scope. */
export const shadowVert = /* glsl */ `
  #include <shadowmap_vertex>
`;
export const shadowFragPars = /* glsl */ `
  #include <packing>
  #include <lights_pars_begin>
  #include <shadowmap_pars_fragment>
  #include <shadowmask_pars_fragment>
`;

/** Light + fog uniforms (cloned), then `extra` by reference so textures and shared values are not copied. */
export function litUniforms(extra) {
  return Object.assign(THREE.UniformsUtils.merge([THREE.UniformsLib.lights, THREE.UniformsLib.fog]), extra);
}
