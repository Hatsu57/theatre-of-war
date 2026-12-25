// Air and cloud shadow for every lit thing in the scene: three's fog and sun are extended once, here, so ground, grass,
// trees, men and buildings all fade into the same sky and pass under the same clouds. Imported before any material is made.
import * as THREE from 'three';

/** Shared values: plain objects on purpose, so that three hands every material the same ones. */
export const AIR = {
  shadeBox: { x: 0, y: 0, z: 1, w: 0 },      // centre x, z, half width (m), strength of the cloud shadow (0 = none)
  sun: { x: 0, y: 1, z: 0 },                 // towards the sun
  glow: { x: 0, y: 0, z: 0 },                // light added to the haze towards the sun
  haze: { x: 0, y: 0, z: 0, w: 0 },          // foot of the low haze (m), 1/its height, its density, 1 = on
  exposure: 1,                               // how far the eye opens in the ground view
  shafts: 0,                                 // strength of the shafts of sunlight
};
const shade = new THREE.Texture(); shade.clone = () => shade; // stands for the cloud-shadow picture drawn by sky.js
export const SHADE = shade;
const share = { towShade: { value: shade }, towShadeBox: { value: AIR.shadeBox }, towSun: { value: AIR.sun } }, haze = { towGlow: { value: AIR.glow }, towHaze: { value: AIR.haze }, towFogSun: { value: AIR.sun } };
Object.assign(THREE.UniformsLib.lights, share); Object.assign(THREE.UniformsLib.fog, haze);
for (const k of ['standard', 'physical', 'lambert', 'phong', 'toon']) { const l = THREE.ShaderLib[k]; if (l) Object.assign(l.uniforms, share); }
for (const k of ['standard', 'physical', 'lambert', 'phong', 'toon', 'basic', 'points', 'dashed', 'sprite', 'matcap']) { const l = THREE.ShaderLib[k]; if (l) Object.assign(l.uniforms, haze); }

const C = THREE.ShaderChunk;
C.lights_pars_begin = /* glsl */ `
#ifndef TOW_SHADE
#define TOW_SHADE
uniform sampler2D towShade; uniform vec4 towShadeBox; uniform vec3 towSun;
/** Share of the sun that comes through the clouds at a place. */
float towCloud(vec3 w) {
  if (towShadeBox.w <= 0.0) return 1.0;
  vec2 q = (w.xz - towShadeBox.xy) / towShadeBox.z, e = smoothstep(vec2(1.0), vec2(0.85), abs(q));
  return 1.0 - textureLod(towShade, q * 0.5 + 0.5, 0.0).r * towShadeBox.w * e.x * e.y;
}
#endif
` + C.lights_pars_begin;
C.lights_fragment_begin = C.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= towCloud(cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz);');

C.fog_pars_vertex = `#ifdef USE_FOG
	varying float vFogDepth;
	#ifdef FOG_EXP2
		varying vec3 vFogP;
	#endif
#endif`;
C.fog_vertex = `#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
	#ifdef FOG_EXP2
		vFogP = mvPosition.xyz;
	#endif
#endif`;
C.fog_pars_fragment = `#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
		uniform vec3 towGlow; uniform vec4 towHaze; uniform vec3 towFogSun;
		varying vec3 vFogP;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`;
C.fog_fragment = `#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor; vec3 fogTint = fogColor;
		if (towHaze.w > 0.5) {
			// air of even density, and a haze that lies on the ground and thins with height
			vec3 fd = (vec4(vFogP, 0.0) * viewMatrix).xyz; float fl = length(fd); fd /= max(fl, 1e-3);
			float a = max(cameraPosition.y - towHaze.x, 0.0) * towHaze.y, b = fd.y * fl * towHaze.y;
			float thick = exp(-a) * (abs(b) > 1e-3 ? (1.0 - exp(-clamp(b, -20.0, 20.0))) / b : 1.0);
			float od = fogDensity * fl + towHaze.z * fl * min(thick, 4.0);
			fogFactor = 1.0 - exp(-od);
			float s = max(dot(fd, towFogSun), 0.0);
			fogTint += towGlow * (0.75 * pow(s, 10.0) + 0.25 * s * s);
		} else fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
		gl_FragColor.rgb = mix( gl_FragColor.rgb, fogTint, fogFactor );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
		gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
	#endif
#endif`;
