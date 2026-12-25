// The sea: a dozen wind waves of real length and speed (deep water: speed grows with length), each a trochoid with sharp
// crests. The mesh is dense at the eye and coarse far off; the same waves lift the ships (seaAt).
import * as THREE from 'three';

const N = 12, LEN = [71, 53, 37, 29, 21, 15.7, 11.3, 7.9, 5.3, 3.7, 2.5, 1.7];
/** Waves for a wind (0..1) from a heading: [{ dx, dz, k, a, w, p }]. */
export function seaWaves(wind = 0.3, heading = 0.7, open = 1) {
  const state = (0.2 + 0.9 * Math.min(1.2, wind)) * (0.16 + 0.84 * open); // open: 0 in a harbour .. 1 far from land
  return LEN.map((L, i) => { const s = Math.sin(i * 12.9898 + 4.1) * 43758.5453, r = s - Math.floor(s), a = heading + (r - 0.5) * (1.1 + i * 0.09), k = (2 * Math.PI) / L, steep = (i < 4 ? 0.055 * state : i < 8 ? 0.07 * Math.min(1, state * 1.3) : 0.075) * (i < 4 ? open : 0.35 + 0.65 * open); return { dx: Math.cos(a), dz: Math.sin(a), k, a: steep / k, w: Math.sqrt(9.81 * k), p: r * 40 + i }; });
}
/** Height of the sea and its slope at a place and time (the long waves only: a ship rides over the rest). */
export function seaAt(waves, x, z, t, out, from = 0, to = 7) {
  let h = 0, sx = 0, sz = 0;
  for (let i = from; i < to; i++) { const q = waves[i], f = (x * q.dx + z * q.dz) * q.k - t * q.w + q.p, c = Math.cos(f) * q.a * q.k; h += Math.sin(f) * q.a; sx += c * q.dx; sz += c * q.dz; }
  out.h = h; out.sx = sx; out.sz = sz; return out;
}
export const seaUniforms = (waves) => ({ uWv: { value: waves.map((q) => new THREE.Vector4(q.dx, q.dz, q.k, q.a)) }, uWp: { value: waves.map((q) => new THREE.Vector2(q.w, q.p)) } });

export const seaGlsl = /* glsl */ `
  uniform vec4 uWv[${N}]; uniform vec2 uWp[${N}];
  /** How much of a wave of number k is still seen from d metres away. */
  float seaKeep(float k, float d) { return 1.0 - smoothstep(60.0, 190.0, d * k * 0.16); }
  /** Real crests are short: a wind wave bends, breaks off and comes in groups (x: shift of phase, y: strength). */
  vec2 seaGroup(vec2 p, vec4 q, float i, float t) {
    float c = dot(p, vec2(-q.y, q.x)) * q.z, a = dot(p, q.xy) * q.z;
    return vec2(1.7 * sin(c * 0.21 + i * 2.1) + 1.2 * sin(c * 0.083 - a * 0.061 + i * 4.3), 0.72 + 0.62 * sin(c * 0.127 + a * 0.071 + i * 3.3 - t * 0.21) * sin(c * 0.049 - a * 0.093 + i * 5.9 + t * 0.13));
  }
  vec3 seaMove(vec2 p, float d, float t) {
    vec3 o = vec3(0.0);
    for (int i = 0; i < 9; i++) { vec4 q = uWv[i]; float f = dot(p, q.xy) * q.z - t * uWp[i].x + uWp[i].y, a = q.w * seaKeep(q.z, d); if (i > 4) { vec2 g = seaGroup(p, q, float(i), t); f += g.x; a *= g.y; } o += vec3(q.xy * (cos(f) * a * 0.8), sin(f) * a).xzy; }
    return o;
  }
  /** xyz: normal, w: how far the crests are pressed together (foam). */
  vec4 seaNormal(vec2 p, float d, float t) {
    vec3 n = vec3(0.0, 1.0, 0.0); float j = 0.0;
    for (int i = 0; i < ${N}; i++) { vec4 q = uWv[i]; float f = dot(p, q.xy) * q.z - t * uWp[i].x + uWp[i].y, s = q.w * q.z * seaKeep(q.z, d); if (i > 4) { vec2 g = seaGroup(p, q, float(i), t); f += g.x; s *= g.y; } n.xz -= q.xy * (cos(f) * s); n.y -= 0.8 * s * sin(f); j += s * sin(f); }
    return vec4(normalize(n), j);
  }`;

/** Rings round the eye: half a metre apart at the feet, kilometres at the edge. */
export function seaGeometry(half, fine = true) {
  const S = fine ? 192 : 96, radii = [0]; let r = fine ? 0.6 : 1.2, st = r; while (r < half * 1.45) { radii.push(r); st = Math.max(st, r * (fine ? 0.034 : 0.068)); r += st; } radii.push(half * 1.45);
  const R = radii.length, pos = new Float32Array(R * S * 3), idx = [];
  for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const a = ((j + (i % 2) * 0.5) / S) * Math.PI * 2; pos[(i * S + j) * 3] = Math.cos(a) * radii[i]; pos[(i * S + j) * 3 + 2] = Math.sin(a) * radii[i]; }
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < S; j++) { const a = i * S + j, b = i * S + ((j + 1) % S), c = a + S, d = b + S; if (i % 2) idx.push(a, b, c, b, d, c); else idx.push(a, d, c, a, b, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), half * 2); return g;
}
