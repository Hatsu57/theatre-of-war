// The colour of the sky from the sun's light scattered in the air (Rayleigh, haze and ozone), worked out once for
// a battle's sun and weather on a small table. Constants after Bruneton 2008 and Hillaire 2020.
import * as THREE from 'three';

const RG = 6360e3, RT = 6460e3, BR = [5.802e-6, 13.558e-6, 33.1e-6], BO = [0.65e-6, 1.881e-6, 0.085e-6], BMS = 3.996e-6, BME = 4.44e-6;
const W = 48, H = 64; // azimuth from the sun 0..180°, elevation
/** Elevation of a row, packed towards the horizon: -4° .. 90°. */
const rowEl = (j) => { const t = j / (H - 1), s = t * 1.08 - 0.08; return (s < 0 ? -(s * s) * 11 : s * s) * (Math.PI / 2); };

function hitTop(r, mu) { return -r * mu + Math.sqrt(Math.max(0, r * r * (mu * mu - 1) + RT * RT)); }
function depths(r, mu, n, out, haze) { // optical depth to the top of the air
  const L = hitTop(r, mu), ds = L / n; let a = 0, b = 0, c = 0;
  for (let i = 0; i < n; i++) { const s = (i + 0.5) * ds, h = Math.max(0, Math.sqrt(r * r + s * s + 2 * r * s * mu) - RG); a += Math.exp(-h / 8000) * ds; b += Math.exp(-h / 1200) * ds; c += Math.max(0, 1 - Math.abs(h - 25000) / 15000) * ds; }
  for (let k = 0; k < 3; k++) out[k] = Math.exp(-(BR[k] * a + BME * haze * b + BO[k] * c)); return out;
}

/** { tex, sun (transmitted colour, brightest channel 1), horizon, glow, zenith, at(dir) } for a sun direction. */
export function airLight(sun, { haze = 1.6, bright = 1, tint = null } = {}) {
  const px = new Float32Array(W * H * 4), se = Math.max(-0.05, Math.asin(THREE.MathUtils.clamp(sun.y, -1, 1))), T = [0, 0, 0], r0 = RG + 200;
  const cs = Math.cos(se), ss = Math.sin(se), g = 0.76, lum = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
  // sunlight at eight heights of the air for the slant of each step is close to that of the sun's height alone
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const el = Math.max(rowEl(j), 0.0015), az = (i / (W - 1)) * Math.PI, mu = Math.sin(el), nu = Math.cos(el) * cs * Math.cos(az) + mu * ss;
    const L = hitTop(r0, mu), pr = (3 / (16 * Math.PI)) * (1 + nu * nu), pm = ((3 / (8 * Math.PI)) * (1 - g * g) * (1 + nu * nu)) / ((2 + g * g) * (1 + g * g - 2 * g * nu) ** 1.5), od = [0, 0, 0], c = [0, 0, 0], N = 22; let s0 = 0;
    for (let q = 0; q < N; q++) {
      const s1 = L * ((q + 1) / N) ** 2.2, ds = s1 - s0, s = (s0 + s1) / 2; s0 = s1;
      const r = Math.sqrt(r0 * r0 + s * s + 2 * r0 * s * mu), h = r - RG, dr = Math.exp(-h / 8000), dm = Math.exp(-h / 1200) * haze, doz = Math.max(0, 1 - Math.abs(h - 25000) / 15000), mus = (r0 * ss + s * nu) / r;
      depths(r, Math.max(mus, -0.06), 7, T, haze); const lit = THREE.MathUtils.smoothstep(mus, -0.09, -0.01);
      for (let k = 0; k < 3; k++) {
        const e = (BR[k] * dr + BME * dm + BO[k] * doz) * ds, tr = Math.exp(-od[k] - e / 2); od[k] += e;
        const many = (BR[k] * dr + BMS * dm) * (0.055 + 0.05 * T[k]) * (0.35 + 0.65 * Math.min(1, ss * 2.2 + 0.25)); // light scattered more than once
        c[k] += ((BR[k] * dr * pr + BMS * dm * pm) * T[k] * lit + many) * tr * ds;
      }
    }
    const o = (j * W + i) * 4; px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = 1;
  }
  const row = (el) => { let a = 0; while (a < H - 2 && rowEl(a + 1) < el) a++; return a; }, hj = row(0.05), away = [0, 0, 0], near = [0, 0, 0], zen = [0, 0, 0];
  for (let k = 0; k < 3; k++) { let q = 0; for (let i = 12; i < W; i++) q += px[(hj * W + i) * 4 + k]; away[k] = q / (W - 12); near[k] = px[(hj * W + 1) * 4 + k]; zen[k] = px[((H - 1) * W + 24) * 4 + k]; }
  // The eye settles on the brightness of the day: a low sun gives a dimmer sky, though not as much as in truth.
  const K = (0.5 * bright) / (lum(away) ** 0.72 * 0.052 ** 0.28), tn = tint ? tint.map((v) => v) : [1, 1, 1];
  for (let q = 0; q < px.length; q += 4) for (let k = 0; k < 3; k++) px[q + k] *= K * tn[k];
  const tex = new THREE.DataTexture(px, W, H, THREE.RGBAFormat, THREE.FloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  depths(r0, Math.max(ss, 0.01), 40, T, haze); const m = Math.max(...T);
  return { tex, rowEl, sun: T.map((v) => v / m), through: lum(T), horizon: away.map((v, k) => v * K * tn[k]), glow: near.map((v, k) => Math.max(0, v - away[k]) * K * tn[k]), zenith: zen.map((v, k) => v * K * tn[k]) };
}

/** GLSL: skyAir(direction, sun) reads the table (needs uniform sampler2D uAir). */
export const airGlsl = /* glsl */ `
  uniform sampler2D uAir;
  vec3 skyAir(vec3 d, vec3 s) {
    float el = asin(clamp(d.y, -1.0, 1.0)) / 1.5707963;
    float v = ((el < 0.0 ? -sqrt(-el / 11.0) : sqrt(el)) + 0.08) / 1.08;
    vec2 a = normalize(d.xz + vec2(1e-5, 0.0)), b = normalize(s.xz + vec2(1e-5, 0.0));
    float az = acos(clamp(dot(a, b), -1.0, 1.0)) / 3.14159265;
    return textureLod(uAir, vec2((az * ${(W - 1).toFixed(1)} + 0.5) / ${W.toFixed(1)}, (clamp(v, 0.0, 1.0) * ${(H - 1).toFixed(1)} + 0.5) / ${H.toFixed(1)}), 0.0).rgb;
  }`;
