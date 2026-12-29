// Value noise from a table.
//
// Every shader that draws dirt, cloth or grass asks for noise many times. Worked out with arithmetic, each call is some
// twenty instructions that the graphics driver has to unroll and optimise again and again: under Windows that made the
// two largest shaders take 10 to 20 seconds each to build on an integrated GPU, and slow to run. Here each corner of the
// noise grid is a byte in a 256 x 256 table, and one texel holds the four corners of a cell, so that a call is a single
// lookup. The blend between the corners is still worked out in full precision (a filtered lookup has only 256 steps,
// which shows in slopes).
import * as THREE from 'three';

export const NOISE_GLSL = /* glsl */ `
  uniform sampler2D uNz;
  float hash21(vec2 p) { return textureLod(uNz, (floor(p) + 0.5) / 256.0, 0.0).x; }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = p - i; vec4 h = textureLod(uNz, (i + 0.5) / 256.0, 0.0);
    f = f * f * (3.0 - 2.0 * f); h.xy = mix(h.xz, h.yw, f.x); return mix(h.x, h.y, f.y);
  }
`;
/** The same in three dimensions: layers of the table, each shifted against the next. */
export const NOISE3_GLSL = /* glsl */ `
  uniform sampler2D uNz;
  float twN3(vec3 p) {
    vec3 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); vec2 a = (i.xy + i.z * vec2(37.0, 91.0) + 0.5) / 256.0;
    vec4 h = mix(textureLod(uNz, a, 0.0), textureLod(uNz, a + vec2(37.0, 91.0) / 256.0, 0.0), f.z);
    h.xy = mix(h.xz, h.yw, f.x); return mix(h.x, h.y, f.y);
  }
`;

let tex = null;
/** The table (shared by every canvas; three uploads it to each of them). */
export function noiseTable() {
  if (tex) return tex;
  const n = 256, v = new Uint8Array(n * n), d = new Uint8Array(n * n * 4); let s = 0x9e3779b9;
  for (let i = 0; i < v.length; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; v[i] = (s >>> 11) & 255; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const x1 = (x + 1) % n, y1 = (y + 1) % n, k = (y * n + x) * 4;
    d[k] = v[y * n + x]; d[k + 1] = v[y * n + x1]; d[k + 2] = v[y1 * n + x]; d[k + 3] = v[y1 * n + x1];
  }
  tex = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  return tex;
}
