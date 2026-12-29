// Terrain for the Ground View.
//
// - Lighting normals are per pixel: the rendered height field (bicubic DEM + micro-relief, with the
//   scene's vertical exaggeration) is baked into normal maps for the 24 km inner area and the 96 km
//   horizon, so slopes shade smoothly whatever the mesh density; no triangle facets.
// - Around the eye a dense patch (≈0.8 m spacing at the centre) is rebuilt as you move, so the
//   ground you stand on has real small-scale relief; the coarse meshes sink slightly under it.
// - The ~23 m satellite pixels are sampled bicubically (no blocky texels) and, close up, replaced by
//   procedural materials: grass sward, ploughed soil, forest litter, rock on steep slopes and snow,
//   coloured to match the imagery around them so the transition is invisible.
// - Receives the sun's shadow map (trees cast on grass and ground).
import * as THREE from 'three';
import { seaGlsl, seaUniforms, seaWaves } from './ocean.js';
import { airGlsl } from '../../render/atmosphere.js';
import { NOISE_GLSL, noiseTable } from '../../render/noise.js';
import { VX } from './groundData.js';
import { prewarm } from '../../render/prewarm.js';
import { shadowVertPars, shadowVert, shadowFragPars, litUniforms } from './shadowGlsl.js';

// ---------------------------------------------------------------- normal maps
/** Bakes world-space normals of g.height over ±half into an RGBA8 texture (row 0 = north). */
export function bakeNormals(g, half, n) {
  const H = new Float32Array((n + 1) * (n + 1));
  const step = (2 * half) / n;
  for (let r = 0; r <= n; r++) {
    const z = -half + r * step;
    for (let c = 0; c <= n; c++) H[r * (n + 1) + c] = g.height(-half + c * step, z);
  }
  const data = new Uint8Array(n * n * 4);
  const at = (r, c) => H[Math.min(n, Math.max(0, r)) * (n + 1) + Math.min(n, Math.max(0, c))];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    // Normal at the texel centre from the four surrounding samples (central differences).
    const h00 = at(r, c), h10 = at(r, c + 1), h01 = at(r + 1, c), h11 = at(r + 1, c + 1);
    const dx = ((h10 + h11) - (h00 + h01)) / (2 * step);
    const dz = ((h01 + h11) - (h00 + h10)) / (2 * step);
    let nx = -dx, ny = 1, nz = -dz;
    const l = Math.hypot(nx, ny, nz);
    nx /= l; ny /= l; nz /= l;
    const i = (r * n + c) * 4;
    data[i] = (nx * 0.5 + 0.5) * 255; data[i + 1] = (ny * 0.5 + 0.5) * 255; data[i + 2] = (nz * 0.5 + 0.5) * 255; data[i + 3] = 255;
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------- geometry
/** A grid of seg × seg cells as `tiles` × `tiles` pieces sharing their vertices, so that those out of view are skipped. */
function gridGeometry(pos, seg, keep, normals, tiles = 6) {
  const position = new THREE.BufferAttribute(pos, 3);
  const normal = new THREE.BufferAttribute(normals || new Float32Array(pos.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3);
  const out = [], step = Math.ceil(seg / tiles);
  for (let r = 0; r < seg; r += step) for (let c = 0; c < seg; c += step) { const t = tile(position, normal, seg, keep, r, Math.min(seg, r + step), c, Math.min(seg, c + step)); if (t) out.push(t); }
  out.dispose = () => out.forEach((g) => g.dispose());
  return out;
}
function tile(position, normal, seg, keep, r0, r1, c0, c1) {
  const n = seg + 1, pos = position.array;
  const idx = [];
  for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) {
    if (keep && !keep(r, c)) continue;
    const a = r * n + c, b = a + 1, d = a + n, e = d + 1;
    // Alternate the diagonal so long slopes do not show a directional grain.
    if ((r + c) & 1) idx.push(a, d, e, a, e, b); else idx.push(a, d, b, b, d, e);
  }
  const geo = new THREE.BufferGeometry();
  if (!idx.length) return null;
  geo.setAttribute('position', position); geo.setAttribute('normal', normal); geo.setIndex(idx);
  const b = new THREE.Box3(), v = new THREE.Vector3(); for (const i of idx) b.expandByPoint(v.fromArray(pos, i * 3));
  b.min.y -= 3; geo.boundingBox = b; geo.boundingSphere = b.getBoundingSphere(new THREE.Sphere());
  return geo;
}

/** Inner mesh: grid warped so vertices crowd the centre. */
export function innerGeometry(g, seg) {
  const half = g.hiHalf;
  const warp = (t) => Math.sign(t) * (0.3 * Math.abs(t) + 0.7 * t * t);
  const n = seg + 1;
  const pos = new Float32Array(n * n * 3);
  for (let r = 0; r < n; r++) {
    const z = warp((r / seg) * 2 - 1) * half;
    for (let c = 0; c < n; c++) {
      const x = warp((c / seg) * 2 - 1) * half;
      const i = (r * n + c) * 3;
      pos[i] = x; pos[i + 1] = g.height(x, z); pos[i + 2] = z;
    }
  }
  return gridGeometry(pos, seg, null, null, 8);
}

/** Horizon ring: coarse 96 km grid without the cells the inner mesh covers; sunk in the overlap. */
export function outerGeometry(g, seg) {
  const half = g.hoHalf, inner = g.hiHalf;
  const n = seg + 1;
  const pos = new Float32Array(n * n * 3);
  for (let r = 0; r < n; r++) {
    const z = ((r / seg) * 2 - 1) * half;
    for (let c = 0; c < n; c++) {
      const x = ((c / seg) * 2 - 1) * half;
      const i = (r * n + c) * 3;
      const inside = Math.max(Math.abs(x), Math.abs(z)) < inner;
      pos[i] = x; pos[i + 1] = g.height(x, z) - (inside ? 25 * VX : 0); pos[i + 2] = z;
    }
  }
  const cell = (2 * half) / seg;
  const keep = (r, c) => {
    const x0 = (c / seg) * 2 * half - half, z0 = (r / seg) * 2 * half - half;
    const lim = inner - 400;
    return !(x0 > -lim && x0 + cell < lim && z0 > -lim && z0 + cell < lim);
  };
  return gridGeometry(pos, seg, keep);
}

/** Dense patch around (cx, cz): warped grid, exact heights and analytic normals. */
export function nearGeometry(g, cx, cz, half, seg) {
  const warp = (t) => Math.sign(t) * (0.16 * Math.abs(t) + 0.84 * t * t);
  const n = seg + 1;
  const pos = new Float32Array(n * n * 3);
  const nrm = new Float32Array(n * n * 3);
  const e = 0.7;
  for (let r = 0; r < n; r++) {
    const z = cz + warp((r / seg) * 2 - 1) * half;
    for (let c = 0; c < n; c++) {
      const x = cx + warp((c / seg) * 2 - 1) * half;
      const i = (r * n + c) * 3;
      const h = g.height(x, z);
      pos[i] = x; pos[i + 1] = h; pos[i + 2] = z;
      const dx = (g.height(x + e, z) - g.height(x - e, z)) / (2 * e);
      const dz = (g.height(x, z + e) - g.height(x, z - e)) / (2 * e);
      const l = Math.hypot(dx, 1, dz);
      nrm[i] = -dx / l; nrm[i + 1] = 1 / l; nrm[i + 2] = -dz / l;
    }
  }
  return gridGeometry(pos, seg, null, nrm, 4);
}

// ---------------------------------------------------------------- shaders
const vert = /* glsl */ `
  uniform vec4 uNear;      // patch centre x, z, half size, sink (0 for the patch itself)
  uniform float uPatch;    // 1: the dense patch itself
  #ifdef TINT
    uniform vec3 uTintBox;  // the square of ground painted into the tint map: centre x, z, half size
  #endif
  varying vec3 vWorld;
  varying vec3 vVN;
  #include <common>
  #include <fog_pars_vertex>
  ${shadowVertPars}
  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    #ifdef TINT
      worldPosition = vec4(uTintBox.x + position.x * uTintBox.z, 0.0, uTintBox.y + position.y * uTintBox.z, 1.0);
    #else
      // Sink the coarse surface under the dense patch so the patch always wins the depth test.
      float dn = max(abs(worldPosition.x - uNear.x), abs(worldPosition.z - uNear.y));
      worldPosition.y -= uNear.w * (1.0 - smoothstep(uNear.z * 0.9, uNear.z, dn)) * (1.0 - uPatch);
      worldPosition.y -= 3.0 * (1.0 - smoothstep(-0.15, 0.35, worldPosition.y)); // the bed lies clear of the troughs of the waves
    #endif
    vWorld = worldPosition.xyz;
    vVN = normal;
    vec3 transformedNormal = (viewMatrix * vec4(normal, 0.0)).xyz;
    vec4 mvPosition = viewMatrix * worldPosition;
    #ifdef TINT
      gl_Position = vec4(position.xy, 0.0, 1.0);
    #else
      gl_Position = projectionMatrix * mvPosition;
    #endif
    ${shadowVert}
    #include <fog_vertex>
  }
`;

const lib = /* glsl */ `
  uniform sampler2D uIn;
  uniform sampler2D uOut;
  uniform sampler2D uNIn;
  uniform sampler2D uNOut;
  uniform vec2 uInTex;     // texel size of the inner image
  uniform vec2 uOutTex;
  uniform float uInHalf;
  uniform float uOutHalf;
  uniform vec3 uSun;
  uniform vec3 uSunCol;
  uniform float uSunI;
  uniform vec3 uSky;
  uniform float uTime;
  uniform float uSnow;
  uniform float uWet;
  uniform float uDry;
  uniform float uDorm;     // dormant winter grass
  uniform float uFresh;    // grass in its growing season
  uniform vec4 uNear;
  uniform float uPatch;
  uniform float uWaterQ;    // water quality 0..3 (wave octaves, depth colour, scattering)
  uniform float uWaterFx;   // water effects -1..3 (foam, glitter)
  uniform float uRefl;      // reflections -1..3 (none, sky colour, + sun, + sky along the ray)
  uniform float uShore;     // shores -1..3 (wet band and shoreline foam)
  uniform float uCrater;    // shell-hole density (Western Front 1914–18, Stalingrad), 0 = none
  uniform sampler2D uTown;  // land use inside the walls: R paved, G yards, B gardens and fields
  uniform vec4 uTownBox;    // centre x, z, half size, 1 when there is a town
  uniform float uHist;      // 1: before the modern age, today's built-up ground is shown as farmland
  uniform float uAridK;    // 0..1 how arid the land is (field colours)
  uniform float uBare;     // 0..1 desert that was never ploughed: the picture's own colour, no fields
  #ifdef TROD
  uniform sampler2D uTrodT; uniform vec4 uTrodBox; // where the armies stand: centre x, z, half size (0: none), turn
  float trodden(vec2 p) { if (uTrodBox.z <= 0.0) return 0.0; vec2 r = p - uTrodBox.xy; float c = cos(uTrodBox.w), s = sin(uTrodBox.w); vec2 q = vec2(r.x * c - r.y * s, r.x * s + r.y * c) / uTrodBox.z; return max(abs(q.x), abs(q.y)) < 1.0 ? textureLod(uTrodT, q * 0.5 + 0.5, 0.0).r : 0.0; }
  #endif
  uniform vec4 uCamp;      // a great camp's trodden ground: centre x, z, inner and outer radius (0: none)
  varying vec3 vWorld;
  varying vec3 vVN;
  #ifdef PBR
    uniform sampler2DArray tCol;
    uniform sampler2DArray tNH;
    uniform sampler2DArray tAR;
    uniform vec4 uScan[6];    // each scan's mean colour, and the metres of ground covered by one repeat of it
    uniform float uPbrRange;  // photo-scanned detail fades out by this distance
    uniform float uPom;       // parallax steps (0 = normal mapping only, 1 = offset mapping)
    uniform float uPomDepth;  // relief depth in metres
  #endif

  ${NOISE_GLSL}
  float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.1; a *= 0.5; } return s; }
  #ifdef CRATER
  // Shell-hole field in metres: overlapping bowls with thrown-up rims on a jittered 9 m grid.
  vec2 crHash(vec2 p) { return textureLod(uNz, (floor(p) + 0.5) / 256.0, 0.0).xw; }
  float craterField(vec2 p) {
    float C = 9.0;
    vec2 g = floor(p / C);
    float h = 0.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 c = g + vec2(float(i), float(j));
      vec2 r = crHash(c);
      if (r.x > uCrater) continue;
      vec2 ctr = (c + 0.15 + 0.7 * crHash(c + 17.0)) * C;
      float rad = 1.6 + 4.2 * r.y * r.y;
      float dd = length(p - ctr) / rad;
      if (dd < 1.0) h = min(h, -(1.0 - dd * dd) * rad * 0.45);
      h += 0.18 * rad * exp(-pow((dd - 1.05) / 0.25, 2.0));
    }
    return h;
  }
  #endif

  // Wind waves: one octave on Low, swell + chop + ripples on Ultra; flatter with distance.
  vec3 waterNormal(vec2 xz, float d, float amp0) {
    float amp = mix(amp0, amp0 * 0.18, smoothstep(50.0, 4000.0, d));
    vec2 p1 = xz * 0.11 + vec2(uTime * 0.21, uTime * 0.13);
    float nx = vnoise(p1) - 0.5, nz = vnoise(p1 + 31.0) - 0.5;
    if (uWaterQ >= 1.0) {
      vec2 p3 = xz * 0.019 + vec2(uTime * 0.04, 0.0);
      nx += 0.8 * (vnoise(p3) - 0.5); nz += 0.8 * (vnoise(p3 + 3.0) - 0.5);
    }
    if (uWaterQ >= 2.0) {
      vec2 p2 = xz * 0.37 - vec2(uTime * 0.33, -uTime * 0.27);
      nx += 0.5 * (vnoise(p2) - 0.5); nz += 0.5 * (vnoise(p2 + 7.0) - 0.5);
    }
    if (uWaterQ >= 3.0 && d < 400.0) {
      vec2 p4 = xz * 1.3 + vec2(uTime * 0.7, uTime * 0.45);
      float k = 1.0 - smoothstep(60.0, 400.0, d);
      nx += 0.25 * k * (vnoise(p4) - 0.5); nz += 0.25 * k * (vnoise(p4 + 11.0) - 0.5);
    }
    return normalize(vec3(nx * amp, 1.0, nz * amp));
  }
  // What the water reflects: on High and above, the sky along the reflected ray (pale at the
  // horizon, deeper towards the zenith, brighter towards the sun); below, the plain sky colour.
  vec3 skyRefl(vec3 R) {
    if (uRefl < 2.0) return uSky;
    float up = clamp(R.y, 0.0, 1.0);
    vec3 zen = uSky * vec3(0.62, 0.74, 1.0);
    vec3 c = mix(uSky * 1.04, zen, pow(up, 0.6));
    float toSun = max(dot(normalize(R), normalize(uSun)), 0.0);
    c += uSunCol * (pow(toSun, 8.0) * 0.25 + pow(toSun, 64.0) * (uRefl >= 3.0 ? 0.8 : 0.4));
    return c;
  }
  // Water lighting shared by the sea and inland water: body colour, sky (or planar) reflection,
  // sun highlight and, on Ultra, light scattered through the wave crests.
  vec3 shadeWater(vec3 base, vec3 N, vec3 V, vec3 L, float shadow, vec3 refl) {
    float fres = 0.02 + 0.98 * pow(1.0 - max(dot(V, N), 0.0), 5.0);
    vec3 body = base * (0.55 + 0.45 * max(dot(N, L), 0.0));
    if (uWaterQ >= 3.0) body += base * vec3(0.4, 0.9, 0.8) * pow(max(dot(-V, L), 0.0), 4.0) * max(N.x + N.z, 0.0) * 1.5;
    vec3 col = body;
    if (uRefl >= 0.0) col = mix(body, refl, fres * 0.85);
    if (uRefl >= 1.0) {
      vec3 H = normalize(L + V);
      float nh = max(dot(N, H), 0.0);
      col += uSunCol * (pow(nh, 420.0) * 2.2 + pow(nh, 40.0) * 0.08) * shadow;
      // Glitter: sparkling facets on the sun's path (water effects).
      if (uWaterFx >= 1.0) col += uSunCol * step(0.997, hash21(floor(vWorld.xz * 3.0) + floor(uTime * 6.0))) * pow(nh, 18.0) * 3.0 * shadow;
    }
    return col;
  }

  // Bicubic B-spline filtering from 4 bilinear taps: removes the blocky look of magnified texels.
  vec4 bicubic(sampler2D t, vec2 uv, vec2 texel) {
    vec2 res = 1.0 / texel;
    vec2 st = uv * res - 0.5;
    vec2 i = floor(st), f = fract(st);
    vec2 f2 = f * f, f3 = f2 * f;
    vec2 w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0;
    vec2 w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
    vec2 w2 = (1.0 + 3.0 * f + 3.0 * f2 - 3.0 * f3) / 6.0;
    vec2 w3 = f3 / 6.0;
    vec2 s0 = w0 + w1, s1 = w2 + w3;
    vec2 o0 = (i - 0.5 + w1 / s0) * texel, o1 = (i + 1.5 + w3 / s1) * texel;
    return mix(mix(texture2D(t, vec2(o0.x, o0.y)), texture2D(t, vec2(o1.x, o0.y)), s1.x / (s0.x + s1.x)),
               mix(texture2D(t, vec2(o0.x, o1.y)), texture2D(t, vec2(o1.x, o1.y)), s1.x / (s0.x + s1.x)), s1.y / (s0.y + s1.y));
  }

  vec3 grade(vec3 c) {
    // The cloudless mosaic is dark and slightly hazy: lift it towards what the eye sees on the ground,
    // and warm Sentinel-2's slightly cyan greens.
    c = pow(c, vec3(0.9)) * 1.3 * vec3(1.08, 1.0, 0.84);
    // Sentinel-2 true colour renders vegetation teal; pull the cyan component towards olive.
    float cy = max(0.0, min(c.g, c.b) - c.r);
    c += vec3(0.35, -0.05, -0.55) * cy;
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    return mix(vec3(l), c, 0.86);
  }
  vec2 outUv(vec2 xz) { return vec2((xz.x + uOutHalf) / (2.0 * uOutHalf), 1.0 - (xz.y + uOutHalf) / (2.0 * uOutHalf)); }
  vec2 inUv(vec2 xz) { return vec2((xz.x + uInHalf) / (2.0 * uInHalf), 1.0 - (xz.y + uInHalf) / (2.0 * uInHalf)); }
  float inK(vec2 xz) { float m = max(abs(xz.x), abs(xz.y)); return smoothstep(uInHalf, uInHalf * 0.93, m); }

  vec3 rawSat(vec2 xz) { return mix(texture2D(uOut, outUv(xz)).rgb, bicubic(uIn, inUv(xz), uInTex).rgb, inK(xz)); }
  /** The same blurred by the smaller pictures, and unsmoothed. */
  vec3 rawSatLow(vec2 xz, float bias) { return mix(texture2D(uOut, outUv(xz), bias).rgb, texture2D(uIn, inUv(xz), bias).rgb, inK(xz)); }
  vec3 rawSatAt(vec2 xz) { return mix(textureLod(uOut, outUv(xz), 0.0).rgb, textureLod(uIn, inUv(xz), 0.0).rgb, inK(xz)); }
  vec3 satColor(vec2 xz, float bias) { return grade(rawSat(xz)); }
  float gOwn = 0.0; // how far the ground's colour here is painted (fields, a camp) and not the picture's
  float gTown = 0.0; float gPave = 0.0; // share of street paving here
  #ifdef TOWN
  // Cobbled street: rounded stones, each its own shade and tilt, earth in the joints and worn patches.
  vec3 cobbles(vec2 p, out vec2 tilt) {
    vec2 q = p / 0.27, c = floor(q); float d1 = 9.0, d2 = 9.0; vec2 id = c, off = vec2(0.0);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 g = c + vec2(float(i), float(j)), o = g + 0.2 + 0.6 * vec2(hash21(g), hash21(g + 17.3)) - q;
      float dd = dot(o, o);
      if (dd < d1) { d2 = d1; d1 = dd; id = g; off = o; } else if (dd < d2) d2 = dd;
    }
    float gap = smoothstep(0.03, 0.20, sqrt(d2) - sqrt(d1)), h = hash21(id + 3.7);
    float dirt = smoothstep(0.45, 0.75, vnoise(p * 0.33) * 0.7 + vnoise(p * 1.3) * 0.3);
    tilt = -off * 0.55 * gap * (1.0 - dirt);
    vec3 stone = mix(vec3(0.21, 0.195, 0.17), vec3(0.36, 0.33, 0.28), h) * (0.88 + 0.24 * vnoise(p * 9.0));
    vec3 earth = mix(vec3(0.17, 0.135, 0.095), vec3(0.26, 0.21, 0.15), vnoise(p * 3.1));
    return mix(mix(earth * 0.75, stone, gap), earth, dirt * 0.8);
  }
  #endif
  float gFw; // metres of ground per pixel, set at the top of main()
  float fineK(float size) { return 1.0 - smoothstep(size * 0.35, size * 0.9, gFw); }
  #ifdef HIST
  // Open-field farmland: furlongs of long strips, each its own crop, with headlands and hedges between.
  // Sharp at any height: every pattern fades out before it gets smaller than a pixel.
  vec3 farmland(vec2 p, out float edge) {
    vec2 w = p + 26.0 * (vec2(vnoise(p * 0.006), vnoise(p * 0.006 + 9.0)) - 0.5);
    vec2 c = floor(w / 310.0);
    // nearest furlong of a jittered grid
    float best = 1e9, second = 1e9; vec2 id = c;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 q = c + vec2(float(i), float(j));
      vec2 s = (q + 0.15 + 0.7 * vec2(hash21(q), hash21(q + 31.7))) * 310.0;
      float dd = distance(w, s);
      if (dd < best) { second = best; best = dd; id = q; } else if (dd < second) second = dd;
    }
    // grass and tilth run into each other: no field ends in a ruled line
    w += (vec2(vnoise(p * 0.8), vnoise(p * 0.8 + 21.0)) - 0.5) * 3.4 * fineK(3.0) + (vec2(vnoise(p * 3.3), vnoise(p * 3.3 + 5.0)) - 0.5) * 1.3 * fineK(1.0);
    float a = hash21(id + 5.3) * 3.14159, ca = cos(a), sa = sin(a);
    vec2 l = vec2(ca * w.x - sa * w.y, sa * w.x + ca * w.y);
    float sw = 17.0 + 22.0 * hash21(id + 2.2);
    float strip = floor(l.x / sw), len = floor(l.y / 170.0 + hash21(vec2(strip, id.x)));
    float h = hash21(vec2(strip + id.x * 7.0, len + id.y * 13.0)), h2 = hash21(vec2(len - id.y, strip + 3.0));
    vec3 col = h < 0.24 ? vec3(0.215, 0.165, 0.105)      // ploughed
             : h < 0.50 ? vec3(0.365, 0.300, 0.165)      // stubble
             : h < 0.72 ? vec3(0.185, 0.205, 0.085)      // green corn
             : h < 0.88 ? vec3(0.150, 0.185, 0.072)      // meadow
             :            vec3(0.275, 0.235, 0.145);     // fallow
    col = mix(col, vec3(0.33, 0.265, 0.165), 0.45 * uAridK) * (0.86 + 0.28 * h2);
    float fx = abs(fract(l.x / sw) - 0.5) * sw, rows = sin(l.x * 6.2832 / 1.5) * fineK(1.5) + 0.7 * sin(l.x * 6.2832 / 5.5) * fineK(5.5);
    col *= 1.0 + 0.09 * rows * step(h, 0.72);
    float balk = smoothstep(sw * 0.5 - 0.9, sw * 0.5 - 0.3, fx) * fineK(3.0);
    col = mix(col, vec3(0.16, 0.18, 0.075), balk * 0.6);
    edge = 1.0 - smoothstep(1.5, 4.5, (second - best) * 0.5);
    float bush = smoothstep(0.35, 0.6, vnoise(p * 0.22) * 0.6 + vnoise(p * 0.6) * 0.4);
    col = mix(col, mix(vec3(0.30, 0.25, 0.165), vec3(0.075, 0.10, 0.038), bush * step(0.45, hash21(id + 8.0))), edge * 0.9);
    return col;
  }
  #endif
  // The satellite picture is of today. Inside an old town the plan's own streets, yards and gardens are
  // painted; outside it, modern roofs and roads give way to farmland, and all open land gets field detail.
  #ifdef BARE
  // Bare desert hills: broken ledges and gullies, from the shape of a crag down to its boulders.
  float crag(vec2 p) {
    float h = vnoise(p * 0.023) * 17.0 * fineK(36.0);
    h += vnoise(mat2(0.8, 0.6, -0.6, 0.8) * p * 0.071 + 4.0) * 7.0 * fineK(12.0);
    h += vnoise(mat2(0.36, 0.93, -0.93, 0.36) * p * 0.23 + 8.0) * 2.7 * fineK(3.6);
    h += vnoise(mat2(-0.5, 0.866, -0.866, -0.5) * p * 0.71 + 2.0) * 0.95 * fineK(1.2);
    return h + vnoise(p * 2.3) * 0.26 * fineK(0.4);
  }
  vec3 sandy(vec3 c, float t) { return mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))) * vec3(1.12, 1.0, 0.84), c, 0.6) * 0.9 * mix(vec3(0.86, 0.85, 0.84), vec3(1.12, 1.11, 1.08), smoothstep(0.2, 0.62, t)); }
  #endif
  /** Lays fields, camp, woods and town over the picture: c its colour here, low the region's (blurred). */
  void landCover(vec2 xz, inout vec3 c, inout vec3 low) {
    #ifdef HIST
      vec3 s = mix(texture2D(uOut, outUv(xz), 1.0).rgb, texture2D(uIn, inUv(xz), 3.2).rgb, inK(xz));
      float hi = max(s.r, max(s.g, s.b)), lo = min(s.r, min(s.g, s.b)), l = dot(s, vec3(0.3, 0.55, 0.15));
      float grey = (1.0 - smoothstep(0.2, 0.42, (hi - lo) / max(hi, 0.01))) * smoothstep(0.035, 0.075, l);
      float wat = smoothstep(0.0, 0.025, s.b - max(s.r, s.g) * 0.92) * (1.0 - smoothstep(0.05, 0.1, l));
      float wood = smoothstep(0.075, 0.035, l) * step(s.r, s.g);
      float e; vec3 f = farmland(xz, e); f = mix(vec3(dot(f, vec3(0.3333))), f, 0.85);
      float open = (1.0 - wood) * (1.0 - wat);
      // Where the picture is green (the grass is planted there too), the fields are greener.
      f = mix(f, mix(vec3(0.165, 0.185, 0.075), vec3(0.235, 0.225, 0.105), vnoise(xz * 0.05)) * (0.85 + 0.3 * vnoise(xz * 0.5)), 0.55 * smoothstep(-0.012, 0.012, s.g - s.r));
      float camp = 0.0;
      #ifdef CAMP
      { // thousands of feet and hooves: thin grass, bare earth where most have walked
        camp = 1.0 - smoothstep(uCamp.z, uCamp.w, distance(xz, uCamp.xy) + 50.0 * (vnoise(xz * 0.03) - 0.5));
        float t = vnoise(xz * 0.045) * 0.55 + vnoise(xz * 0.21) * 0.3 + vnoise(xz * 0.9) * 0.15;
        vec3 trod = mix(vec3(0.158, 0.185, 0.078), vec3(0.232, 0.19, 0.118), smoothstep(0.4, 0.62, t)) * (0.88 + 0.24 * vnoise(xz * 2.3) * fineK(0.8));
        f = mix(f, trod, camp);
      }
      #endif
      // Tiled roofs of today's suburbs count as built-up too, except in lands with red soil.
      grey = max(grey, smoothstep(1.10, 1.30, s.r / max(s.g, 0.01)) * 0.8 * (1.0 - uAridK));
      grey = max(grey, smoothstep(0.17, 0.26, l) * (1.0 - uAridK)); // bright roofs, quarries, worksites
      // Built-up now: farmland entirely. Open country: keep its colour, add the fields' pattern.
      vec3 fk = clamp(f / vec3(0.235, 0.21, 0.115), 0.6, 1.5) * 0.5 + 0.5, b1 = c * fk, b2 = low * fk, f2 = f;
      #ifdef BARE
      { // sand sheets, gravel and dry runnels in the land's own colours
        float t = vnoise(xz * 0.011) * 0.4 + vnoise(xz * 0.047 + 3.0) * 0.3 * fineK(20.0) + vnoise(xz * 0.21) * 0.2 * fineK(4.5) + vnoise(xz * 0.9) * 0.1 * fineK(1.1);
        float bareK = uBare * (1.0 - smoothstep(-0.004, 0.012, s.g - s.r)); // the green oases keep their gardens
        vec3 s1 = sandy(c, t), s2 = sandy(low, t);
        b1 = mix(b1, s1, bareK); b2 = mix(b2, s2, bareK); f = mix(f, s1, bareK * (1.0 - camp)); f2 = mix(f2, s2, bareK * (1.0 - camp)); grey *= 1.0 - bareK;
      }
      #endif
      float full = max(grey, camp * 0.92); gOwn = full * open;
      // Woods: crowns instead of a smear.
      float crown = mix(1.0, 0.62 + 0.76 * vnoise(xz * 0.16), wood * fineK(6.0) * (1.0 - wat));
      c = mix(c, mix(b1, f, full), open) * crown; low = mix(low, mix(b2, f2, full), open) * crown;
    #endif
    #ifdef TOWN
      vec2 t = (xz - uTownBox.xy) / (2.0 * uTownBox.z) + 0.5; vec2 edgeT = step(abs(t - 0.5), vec2(0.5));
      vec3 u = texture2D(uTown, t).rgb * edgeT.x * edgeT.y;
      float n = vnoise(xz * 0.35), n2 = vnoise(xz * 1.7);
      vec3 pave = mix(vec3(0.255, 0.225, 0.18), vec3(0.34, 0.305, 0.25), n) * (0.86 + 0.28 * n2 * fineK(1.5));
      vec3 yard = mix(vec3(0.225, 0.18, 0.125), vec3(0.30, 0.25, 0.175), n2) * (0.8 + 0.4 * n);
      float gh = floor(u.b * 11.0) / 11.0, rowsG = sin(dot(xz, vec2(cos(gh * 40.0), sin(gh * 40.0))) * 2.6) * fineK(2.4);
      vec3 garden = mix(mix(vec3(0.115, 0.155, 0.055), vec3(0.20, 0.215, 0.095), fract(gh * 7.3)), vec3(0.25, 0.195, 0.125), step(0.6, fract(gh * 5.1)) * 0.8) * (0.9 + 0.2 * rowsG) * (0.8 + 0.4 * n);
      float total = max(u.r + u.g + u.b, 0.001), tk = smoothstep(0.15, 0.5, total);
      gTown = (u.r + u.g) / total * tk; gPave = u.r / total * tk;
      vec3 ct = (pave * u.r + yard * u.g + garden * u.b) / total; c = mix(c, ct, tk); low = mix(low, ct, tk);
    #endif
  }
  vec3 mapNormal(vec2 xz) {
    vec2 o = (xz + uOutHalf) / (2.0 * uOutHalf), i = (xz + uInHalf) / (2.0 * uInHalf);
    return normalize(mix(texture2D(uNOut, o).xyz, texture2D(uNIn, i).xyz, inK(xz)) * 2.0 - 1.0);
  }

  #ifdef PBR
  // Two samples of one layer at different scales and rotations, mixed by a slow noise:
  // breaks up the repetition of a tiling texture.
  // Screen-space gradients of the tiling UV, taken in uniform control flow at the top of
  // main(): implicit derivatives inside the branches below are undefined and blur the scans.
  vec2 gXZx, gXZy;
  // Samples one scan at its real-world size: p is the ground position in metres.
  vec4 layerTex(sampler2DArray t, vec2 p, float layer, float m, float tile) {
    const mat2 R = mat2(0.8, -0.6, 0.6, 0.8);
    vec2 uv = p / tile, gx = gXZx / tile, gy = gXZy / tile;
    vec2 uv2 = R * uv * 0.43 + 0.37;
    vec4 a = textureGrad(t, vec3(uv, layer), gx, gy);
    if (m < 0.01) return a;
    vec4 b = textureGrad(t, vec3(uv2, layer), R * gx * 0.43, R * gy * 0.43);
    return mix(a, b, m);
  }
  /** Keeps the two heaviest layers: (weight, number). */
  void weigh(inout vec2 a, inout vec2 b, vec2 w) { if (w.x > a.x) { b = a; a = w; } else if (w.x > b.x) b = w; }
  #endif
`;

const terrainFrag = /* glsl */ `
  ${lib}
  #include <common>
  #include <fog_pars_fragment>
  ${shadowFragPars}
  #ifdef CUTS
    // The ground is dug away along moats and trenches: bands beside lines of wall (see setCuts).
    uniform vec4 uCut[CUTS];    // each stretch of a line: ax, az, bx, bz
    uniform vec4 uCutI[CUTS];   // band from, to (metres outside the line), 1 first or 2 last of its line or 3 both, unused
    uniform vec4 uCutBox;       // centre x, z and half sizes of all of them
    float dugAway(vec2 p) {
      float hit = 0.0, best = 1.0e12, sd = 0.0, open = 0.0;
      for (int i = 0; i < CUTS; i++) {
        vec4 s = uCut[i], q = uCutI[i];
        float isFirst = mod(q.z, 2.0), isLast = step(1.5, q.z);
        if (isFirst > 0.5) { best = 1.0e12; sd = 0.0; open = 0.0; }
        vec2 e = s.zw - s.xy, r = p - s.xy;
        float t = dot(r, e) / dot(e, e);
        vec2 o = r - e * clamp(t, 0.0, 1.0);
        float d = dot(o, o);
        if (d < best) { best = d; sd = r.x * e.y - r.y * e.x; open = max(isFirst * step(t, 0.0), isLast * step(1.0, t)); }
        if (isLast > 0.5) { float D = sqrt(best) * (sd < 0.0 ? -1.0 : 1.0); hit = max(hit, step(q.x, D) * step(D, q.y) * (1.0 - open)); }
      }
      return hit;
    }
  #endif
  void main() {
    vec2 xz = vWorld.xz;
    #ifdef CUTS
      if (abs(xz.x - uCutBox.x) < uCutBox.z && abs(xz.y - uCutBox.y) < uCutBox.w) { if (dugAway(xz) > 0.5) discard; }
    #endif
    #ifdef TINT
      float d = 12.0;
    #else
      float d = length(cameraPosition - vWorld);
    #endif
    float pbrRough = 0.9, pbrAO = 1.0;
    float sward = 0.0; // how much of the ground is covered by turf: the standing grass (grass.js) grows by the same measure
    float kp = 0.0;  // weight of the photo-scanned materials
    #ifdef PBR
      gXZx = dFdx(xz); gXZy = dFdy(xz);
    #endif
    gFw = max(length(dFdx(xz)), length(dFdy(xz)));
    vec3 rawC = rawSat(xz);
    vec3 satC = grade(rawC), col = satC, low = grade(rawSatLow(xz, 3.0)); // low: the regional colour, ~180 m
    landCover(xz, col, low);
    float own = gOwn;
    float paveK = smoothstep(0.35, 0.6, gPave);
    vec3 N = mapNormal(xz);
    #ifndef TINT
      // Exact normals of the dense mesh (they include the small relief the normal map is too coarse for).
      float pd = max(abs(xz.x - uNear.x), abs(xz.y - uNear.y));
      N = normalize(mix(N, normalize(vVN), uPatch * (1.0 - smoothstep(uNear.z * 0.6, uNear.z * 0.95, pd))));
    #endif
    float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
    float veg = smoothstep(-0.005, 0.03, col.g - max(col.r, col.b * 1.05));
    float satL = dot(satC, vec3(0.2126, 0.7152, 0.0722));
    float water = smoothstep(0.0, 0.025, satC.b - max(satC.r, satC.g) * 0.92) * (1.0 - smoothstep(0.07, 0.16, satL)) * smoothstep(0.75, 0.98, N.y);
    float slope = 1.0 - N.y;
    // Shore band: how much water lies around this point (a few metres out).
    float shoreW = 0.0;
    #if defined(SHORE) && !defined(TINT)
    if (d < 2500.0) {
      for (int i = 0; i < SHORE; i++) {
        float a = float(i) * 6.28318 / float(SHORE) + 0.4;
        vec3 c2 = grade(rawSatAt(xz + vec2(cos(a), sin(a)) * (4.0 + 3.0 * uShore)));
        shoreW += smoothstep(0.0, 0.025, c2.b - max(c2.r, c2.g) * 0.92) * (1.0 - smoothstep(0.07, 0.16, dot(c2, vec3(0.2126, 0.7152, 0.0722))));
      }
      shoreW /= float(SHORE);
    }
    #endif

    float trod = 0.0, rk = 0.0;
    #ifdef TROD
        trod = trodden(xz + 1.1 * (vec2(vnoise(xz * 0.9), vnoise(xz * 0.9 + 9.0)) - 0.5)); trod *= smoothstep(0.1, 0.55, trod * 0.8 + 0.5 * vnoise(xz * 0.55 + 2.0)) * (1.0 - water);
    #endif
    #ifdef BARE
    rk = uBare * smoothstep(0.018, 0.085, slope + 0.03 * (vnoise(xz * 0.02) - 0.5)) * (1.0 - water); // bare rock: every real slope of the desert
    #endif

    // ---- Close range: procedural materials coloured from the (blurred) imagery around them ----
    float near = 1.0 - smoothstep(60.0, 1500.0, d);
    if (near > 0.0) {
      float lowL = max(dot(low, vec3(0.2126, 0.7152, 0.0722)), 0.02);
      float forest = smoothstep(0.11, 0.06, lowL) * veg;
      float n1 = fbm(xz * 0.045);                 // ~22 m swathes
      float n2 = fbm(xz * 0.28 + 3.1);            // ~3.5 m clumps
      float n3 = vnoise(xz * 1.9);                // ~0.5 m tufts
      {
        // Turf wherever the picture shows any green, and on the green fields; thin and patchy, never a carpet.
        vec3 sr = pow(max(rawC, vec3(0.0)), vec3(0.4545));
        float hi = max(sr.r, max(sr.g, sr.b)), lo = min(sr.r, min(sr.g, sr.b));
        float seen = smoothstep(-0.055, 0.0, sr.g - sr.r) * (1.0 - smoothstep(0.32, 0.42, hi) * (1.0 - smoothstep(0.03, 0.08, hi - lo)));
        float sown = smoothstep(-0.045, 0.012, col.g - col.r);
        #ifdef BARE
        { // desert: tufts of dry grass here and there, turf only where the picture is truly green
          float lush = smoothstep(-0.02, 0.02, sr.g - sr.r), tuft = 0.5 * smoothstep(0.6, 0.72, n2) * smoothstep(0.42, 0.6, n1);
          seen = mix(seen, max(lush, tuft), uBare); sown *= mix(1.0, lush, uBare);
        }
        #endif
        sward = mix(max(seen * 0.9, sown), sown, own) * mix(0.35, 1.0, smoothstep(0.22, 0.46, n2 * 0.62 + n1 * 0.38));
        sward *= (1.0 - water) * (1.0 - paveK) * (1.0 - 0.7 * gTown) * (1.0 - smoothstep(0.28, 0.5, slope));
      }
      sward *= 1.0 - 0.8 * trod; veg *= 1.0 - 0.75 * trod;
      low = mix(low, lowL * mix(vec3(0.93, 1.07, 0.5), vec3(0.80, 1.12, 0.40), uFresh), sward * (0.4 + 0.3 * uFresh));
      veg = max(veg, sward * 0.9);
      // Grass sward: tussocks, darker clover patches, sun-dried tops.
      vec3 grass = mix(vec3(0.085, 0.12, 0.035), vec3(0.17, 0.2, 0.07), n2);
      grass = mix(grass, vec3(0.26, 0.24, 0.09), smoothstep(0.55, 0.8, n1) * (0.35 + 0.65 * uDry));
      grass *= (0.72 + 0.56 * n3) * (0.78 + 0.44 * smoothstep(0.25, 0.75, n1));
      // Streaks of blades, oriented by the local wind-laid direction.
      float ang = n1 * 6.0;
      vec2 sd = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * xz;
      grass *= 0.85 + 0.3 * vnoise(sd * vec2(9.0, 1.4));
      // Soil: ploughed earth with clods and furrows.
      vec3 soil = mix(vec3(0.17, 0.12, 0.08), vec3(0.3, 0.23, 0.15), n2) * (0.82 + 0.36 * n3);
      soil *= 0.88 + 0.24 * smoothstep(0.3, 0.7, sin(dot(xz, vec2(0.83, 0.56)) * 3.0 + n1 * 4.0) * 0.5 + 0.5);
      soil *= 1.0 - 0.25 * uWet;
      // Forest floor: litter and moss.
      vec3 litter = mix(vec3(0.07, 0.06, 0.035), vec3(0.14, 0.11, 0.06), n2) * (0.8 + 0.4 * n3);
      // Rock on steep ground.
      vec3 rock = vec3(0.3, 0.29, 0.27) * (0.7 + 0.5 * fbm(xz * 0.6 + vWorld.y * 0.3));
      vec3 mat = mix(soil, grass, veg);
      mat = mix(mat, litter, forest);
      mat = mix(mat, rock, smoothstep(0.32, 0.55, slope));
      // Match each material's brightness and hue to the imagery so far and near agree.
      vec3 matLow = mix(mix(vec3(0.235, 0.175, 0.115), vec3(0.118, 0.175, 0.045), veg), vec3(0.105, 0.085, 0.048), forest);
      vec3 tinted = mat * clamp(low / max(matLow, vec3(0.01)), 0.45, 2.2);
      tinted = mix(mat * (lowL / max(dot(matLow, vec3(0.2126, 0.7152, 0.0722)), 0.01)), tinted, 0.4);
      float k = near * (1.0 - water) * (1.0 - paveK);
      col = mix(col, tinted, k * 0.72);
      #ifdef PBR
      kp = (1.0 - smoothstep(uPbrRange * 0.45, uPbrRange, d)) * (1.0 - water) * (1.0 - paveK);
      if (kp > 0.0) {
        float arid = smoothstep(0.17, 0.3, lowL) * smoothstep(-0.01, 0.04, low.r - low.g) * (1.0 - veg);
        arid = max(arid, gTown * (1.0 - veg));
        float rockW = max(smoothstep(0.3, 0.52, slope), rk * 0.9);
        float rest = 1.0 - rockW;
        vec2 h1 = vec2(veg * (1.0 - forest) * rest, 0.0), h2 = vec2(-1.0, 1.0);      // grass
        weigh(h1, h2, vec2((1.0 - veg) * (1.0 - arid) * (1.0 - uWet * 0.6) * rest, 1.0)); // soil
        weigh(h1, h2, vec2(forest * rest, 2.0));                                     // forest litter
        weigh(h1, h2, vec2(rockW, 3.0));                                             // rock
        weigh(h1, h2, vec2(arid * rest, 4.0));                                       // sand / arid ground
        weigh(h1, h2, vec2((1.0 - veg * 0.6) * uWet * 0.8 * rest, 5.0));             // mud
        float w1 = h1.x, w2 = h2.x, l1 = h1.y, l2 = h2.y;
        vec4 q1 = uScan[int(l1 + 0.5)], q2 = uScan[int(l2 + 0.5)];
        vec2 pxz = xz;
        float tl1 = q1.w, tl2 = q2.w;
        float m = smoothstep(0.35, 0.65, vnoise(xz * 0.11));
        // World-aligned tangent frame: u runs east (+x), the image's up runs north (-z).
        vec3 T = normalize(vec3(1.0, 0.0, 0.0) - N * N.x);
        vec3 B = normalize(cross(T, N));
        vec3 Vw = normalize(cameraPosition - vWorld);
        #ifdef POM
        if (d < uPbrRange * 0.25) {
          vec3 Vt = vec3(dot(Vw, T), -dot(Vw, B), dot(Vw, N));
          float depthUv = uPomDepth / tl1;
          vec2 uv = pxz / tl1;
          vec2 dir = Vt.xy / max(Vt.z, 0.15) * depthUv;
          #if POM == 1
          {
            float h = layerTex(tNH, uv * tl1, l1, m, tl1).b;
            uv -= dir * (h - 0.5);
          }
          #else
          {
            // Fewer steps with distance: the relief shrinks on screen, so 20 steps are only needed close up.
            float steps = max(4.0, floor(uPom * (1.0 - smoothstep(4.0, uPbrRange * 0.25, d)) + 0.5));
            float stepH = 1.0 / steps;
            vec2 dUv = dir / steps;
            float layerH = 1.0;
            vec2 cuv = uv;
            float hh = layerTex(tNH, cuv * tl1, l1, m, tl1).b;
            for (int s = 0; s < 20; s++) {
              if (float(s) >= steps || hh >= layerH) break;
              cuv -= dUv; layerH -= stepH;
              hh = layerTex(tNH, cuv * tl1, l1, m, tl1).b;
            }
            // Refine between the last two steps.
            vec2 puv = cuv + dUv;
            float after = hh - layerH, before = layerTex(tNH, puv * tl1, l1, m, tl1).b - (layerH + stepH);
            float wgt = after / (after - before + 1e-5);
            uv = mix(cuv, puv, clamp(wgt, 0.0, 1.0));
          }
          #endif
          pxz = uv * tl1;
        }
        #endif
        vec4 c1 = layerTex(tCol, pxz, l1, m, tl1), c2 = layerTex(tCol, pxz, l2, m, tl2);
        vec4 n1 = layerTex(tNH, pxz, l1, m, tl1), n2 = layerTex(tNH, pxz, l2, m, tl2);
        vec4 a1 = layerTex(tAR, pxz, l1, m, tl1), a2 = layerTex(tAR, pxz, l2, m, tl2);
        // Height-based blend: the higher material shows through at the boundary.
        float ha = w1 + n1.b * 0.6, hb = w2 + n2.b * 0.6;
        float ma = max(ha, hb) - 0.18;
        float b1 = max(ha - ma, 0.0), b2 = max(hb - ma, 0.0);
        float t2 = b2 / max(b1 + b2, 1e-4);
        vec3 alb = mix(c1.rgb, c2.rgb, t2);
        vec3 mean = mix(q1.rgb, q2.rgb, t2);
        vec2 nxy = mix(n1.rg, n2.rg, t2) * 2.0 - 1.0;
        #ifdef BARE
        if (rk > 0.0) { float la = dot(alb, vec3(0.2126, 0.7152, 0.0722)), lm = dot(mean, vec3(0.2126, 0.7152, 0.0722)); alb = mix(alb, la * vec3(1.14, 0.99, 0.84), rk * 0.9); mean = mix(mean, lm * vec3(1.14, 0.99, 0.84), rk * 0.9); } // no moss in the desert
        { float flatK = uBare * (1.0 - 0.6 * rk) * smoothstep(12.0, 70.0, d); alb = mix(alb, mean, flatK * 0.85); nxy *= 1.0 - flatK * 0.9; } // no pattern of the sand scan far off
        #endif
        float aoP = mix(a1.r, a2.r, t2), rough = mix(a1.g, a2.g, t2);
        // Keep the regional colour of the satellite image; the scan supplies the detail.
        // Overall brightness follows the imagery (so near and far agree); hue follows it halfway,
        // so the scan keeps its own green/brown contrast.
        float lumK = clamp(lowL / max(dot(mean, vec3(0.2126, 0.7152, 0.0722)), 0.01), 0.6, 1.8 + 0.9 * uBare);
        vec3 hueK = clamp((low / max(lowL, 0.01)) / max(mean / max(dot(mean, vec3(0.2126, 0.7152, 0.0722)), 0.01), vec3(0.01)), 0.5, 1.9);
        vec3 matched = alb * lumK * mix(vec3(1.0), hueK, 0.5 + 0.42 * uBare); // one desert, near and far
        col = mix(col, matched * mix(1.0, aoP, 0.25), kp * 0.95);
        vec3 nt = vec3(nxy, sqrt(max(0.0, 1.0 - dot(nxy, nxy))));
        vec3 Np = normalize(T * nt.x - B * nt.y + N * nt.z);
        N = normalize(mix(N, Np, kp));
        pbrRough = mix(pbrRough, rough, kp);
        pbrAO = mix(1.0, mix(1.0, aoP, 0.6), kp);
        #ifdef PBR_DEBUG
          gl_FragColor = vec4(pow(alb, vec3(1.0 / 2.2)), 1.0); return;
        #endif
      }
      #endif
      #ifdef TOWN
      if (paveK > 0.0 && d < 170.0) {
        vec2 tl; vec3 cb = cobbles(xz, tl);
        float ck = paveK * (1.0 - smoothstep(60.0, 170.0, d)) * fineK(0.6);
        col = mix(col, cb, ck);
        N = normalize(N + vec3(tl.x, 0.0, tl.y) * ck);
      }
      #endif
      // Small bumps from the same noise.
      float fine = (1.0 - smoothstep(5.0, 160.0, d)) * (1.0 - kp);
      if (fine > 0.0) {
        float e = 0.25;
        float h0 = vnoise(xz * 1.9) + 0.5 * vnoise(xz * 5.3);
        float hx = vnoise((xz + vec2(e, 0.0)) * 1.9) + 0.5 * vnoise((xz + vec2(e, 0.0)) * 5.3);
        float hz = vnoise((xz + vec2(0.0, e)) * 1.9) + 0.5 * vnoise((xz + vec2(0.0, e)) * 5.3);
        N = normalize(N + vec3(h0 - hx, 0.0, h0 - hz) * 0.9 * fine * (1.0 - water));
      }
    }
    #ifdef BARE
    if (rk > 0.001) {
      float e = max(0.35, gFw * 0.8), h0 = crag(xz); vec2 cg = vec2(crag(xz + vec2(e, 0.0)) - h0, crag(xz + vec2(0.0, e)) - h0) / e;
      float cl = dot(col, vec3(0.2126, 0.7152, 0.0722)), rel = smoothstep(0.22, 0.75, vnoise(xz * 0.03 + 5.0) * 0.3 + vnoise(xz * 0.11) * 0.28 * fineK(8.0) + vnoise(xz * 0.43 + 2.0) * 0.24 * fineK(2.0) + vnoise(xz * 1.6) * 0.18 * fineK(0.6) + 0.12), ledge = vnoise(vec2(vWorld.y * 0.22 + 3.0 * vnoise(xz * 0.018), 1.7));
      vec3 stone = mix(vec3(cl) * vec3(1.16, 0.98, 0.82), col, 0.45) * (0.42 + 0.5 * rel) * mix(0.82, 1.14, ledge);
      stone = mix(stone, col * 0.92, (1.0 - smoothstep(0.35, 0.62, rel)) * 0.35 * (1.0 - smoothstep(0.08, 0.2, slope)));  // sand lying in the gullies
      col = mix(col, stone, rk); N = normalize(N + vec3(-cg.x, 0.0, -cg.y) * 0.75 * rk); pbrRough = mix(pbrRough, 0.95, rk);
    }
    #endif
    // Living turf is leaf green, where the picture from space shows it brown-olive.
    { float gl = dot(col, vec3(0.2126, 0.7152, 0.0722)), gk = max(sward, 0.7 * veg * near) * (1.0 - uDry * 0.75) * (1.0 - uDorm) * (1.0 - uBare) * (1.0 - water); col = mix(col, gl * vec3(0.74, 1.13, 0.37) * 1.12, gk * (0.4 + 0.25 * uFresh)); }
    float dormG = uDorm * smoothstep(-0.012, 0.02, col.g - max(col.r * 0.92, col.b)) * (1.0 - water);
    col = mix(col, dot(col, vec3(0.2126, 0.7152, 0.0722)) * vec3(1.32, 1.06, 0.52), dormG * 0.62);
    col = mix(col, vec3(0.8, 0.83, 0.88), uSnow * smoothstep(0.55, 0.85, N.y) * (1.0 - water));
    #ifdef CRATER
    if (d < 900.0 && water < 0.5) {
      // Churned battlefield: shell holes with mud in the bowls (standing water where it is wet).
      float fk = 1.0 - smoothstep(400.0, 900.0, d);
      float c0 = craterField(xz);
      vec2 cg = vec2(craterField(xz + vec2(0.3, 0.0)) - c0, craterField(xz + vec2(0.0, 0.3)) - c0) / 0.3;
      N = normalize(N + vec3(-cg.x, 0.0, -cg.y) * fk);
      float bowl = smoothstep(0.0, -0.6, c0);
      vec3 mud = mix(vec3(0.2, 0.16, 0.11), vec3(0.12, 0.1, 0.075), bowl) * (0.8 + 0.4 * vnoise(xz * 1.3));
      float churn = smoothstep(0.35, 0.75, vnoise(xz * 0.35 + c0)) * 0.5;
      col = mix(col, mud, fk * clamp(bowl * (0.75 + 0.25 * vnoise(xz * 2.0)) + churn * uCrater * (1.0 - uSnow * 0.7), 0.0, 1.0));
      if (uWet > 0.5 && c0 < -1.0) { col = mix(col, vec3(0.05, 0.06, 0.06), 0.8 * fk); pbrRough = mix(pbrRough, 0.08, fk); }
    }
    #endif
    #ifdef TROD
    if (trod > 0.01 && d < 700.0) { // earth beaten bare by thousands of feet: darker, with prints and scuffs
      float cl = dot(col, vec3(0.2126, 0.7152, 0.0722)); vec3 earth = cl * mix(vec3(1.32, 0.98, 0.66), vec3(1.16, 1.0, 0.8), uAridK); col = mix(col, mix(earth * 0.82, mix(col, earth, 0.25) * 0.9, max(uAridK, uBare)), trod * 0.72 * (1.0 - uSnow * 0.6)); // dry ground is only scuffed
      float pk = trod * (1.0 - smoothstep(6.0, 55.0, d)); if (pk > 0.01) { vec2 q = xz * 3.1; float h0 = vnoise(q) + 0.5 * vnoise(q * 2.3), hx = vnoise(q + vec2(0.3, 0.0)) + 0.5 * vnoise((q + vec2(0.3, 0.0)) * 2.3), hz = vnoise(q + vec2(0.0, 0.3)) + 0.5 * vnoise((q + vec2(0.0, 0.3)) * 2.3); N = normalize(N + vec3(h0 - hx, 0.0, h0 - hz) * 0.75 * pk); col *= 1.0 - 0.28 * pk * (1.0 - smoothstep(0.35, 0.75, h0)); }
    }
    #endif
    // Wet ground at the waterline: darker and glossier.
    float wetB = smoothstep(0.15, 0.7, shoreW) * (1.0 - water) * (1.0 - uSnow);
    col *= 1.0 - 0.3 * wetB;
    pbrRough = mix(pbrRough, 0.25, wetB);

    col *= 1.0 - 0.2 * uBare * (1.0 - water);
    #ifdef TINT
      gl_FragColor = vec4(sqrt(clamp(col * mix(1.0, pbrAO, 0.5), 0.0, 1.0)), sward * (1.0 - wetB) * smoothstep(0.75, 0.9, N.y)); return;
    #endif
    vec3 L = normalize(uSun);
    vec3 V = normalize(cameraPosition - vWorld);
    float shadow = getShadowMask() * towCloud(vWorld);
    float diff = max(dot(N, L), 0.0);
    // Sun normalised so flat ground keeps the imagery's brightness; sky light from above.
    vec3 sun = uSunCol * diff / max(L.y, mix(0.12, 0.4, kp)) * 0.8 * shadow;
    vec3 sky = uSky * vec3(0.9, 0.96, 1.1) * (0.3 + 0.18 * N.y) + vec3(0.03, 0.025, 0.02) * (1.0 - N.y);
    vec3 lit = col * (sun + sky * 1.55 * pbrAO);
    {
      vec3 H = normalize(L + V);
      float a = max(pbrRough * pbrRough, 0.02);
      float ndh = max(dot(N, H), 0.0);
      float dd = ndh * ndh * (a * a - 1.0) + 1.0;
      float D = a * a / (3.14159 * dd * dd);
      float F = 0.04 + 0.96 * pow(1.0 - max(dot(V, H), 0.0), 5.0);
      lit += uSunCol * D * F * 0.25 * diff * shadow * (1.0 - water);
    }
    if (water > 0.01) {
      // Rivers and lakes: small wind ripples (calmer than the sea), sky reflection.
      vec3 wn = waterNormal(xz, d, 0.12);
      lit = mix(lit, shadeWater(col * 0.8, wn, V, L, shadow, skyRefl(reflect(-V, wn)) * 0.9), water);
      // Foam line where the water meets the land (shores + water effects).
      if (uShore >= 1.0 && uWaterFx >= 0.0) {
        float edge = water * (1.0 - shoreW) * 2.0;
        float f = smoothstep(0.55, 0.8, vnoise(xz * 0.7 + vec2(uTime * 0.25, -uTime * 0.18))) * clamp(edge, 0.0, 1.0);
        lit = mix(lit, vec3(0.85) * (uSky + uSunCol * 0.5 * shadow), f * 0.6);
      }
    }
    gl_FragColor = vec4(lit, smoothstep(0.12, 0.3, slope) * (1.0 - smoothstep(0.08, 0.3, sward))); // alpha 0: turf and level earth (RenderPipeline.js, contact shade)
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

const seaVert = /* glsl */ `
  ${seaGlsl}
  uniform float uTime;
  varying vec3 vWorld; varying vec2 vBase; varying float vHigh;
  #include <common>
  #include <fog_pars_vertex>
  ${shadowVertPars}
  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0); vBase = worldPosition.xz;
    float d = length(position.xz); vec3 mv = seaMove(vBase, d, uTime); vHigh = mv.y; worldPosition.xyz += mv; vWorld = worldPosition.xyz;
    vec3 transformedNormal = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
    vec4 mvPosition = viewMatrix * worldPosition; gl_Position = projectionMatrix * mvPosition;
    ${shadowVert}
    #include <fog_vertex>
  }
`;
const seaFrag = /* glsl */ `
  ${lib}
  ${seaGlsl}
  ${airGlsl}
  uniform sampler2D uCloudA; uniform float uHas; uniform float uGlint; uniform sampler2D uFoam; uniform vec4 uFoamBox;
  varying vec2 vBase; varying float vHigh;
  #include <common>
  #include <fog_pars_fragment>
  ${shadowFragPars}
  /** The sky in a wave: every facet too small to draw turns the picture a little, so the clouds are mirrored without an edge. */
  vec3 skyIn(vec3 r, float rough) {
    vec3 c = skyAir(r, uSun); float q = 1.0 - pow(asin(clamp(r.y, 0.0, 1.0)) / 1.5707963, 0.75); vec2 at = normalize(r.xz + 1e-6) * min(q, 0.97);
    vec4 m = vec4(0.0);
    for (int i = 0; i < 9; i++) { float an = float(i) * 2.39996, rr = sqrt((float(i) + 0.3) / 9.0) * rough; m += textureLod(uCloudA, 0.5 + 0.5 * (at + vec2(cos(an), sin(an)) * rr), 0.0); }
    m = mix(vec4(0.0, 0.0, 0.0, 1.0), m / 9.0, uHas); return c * m.a + m.rgb;
  }
  void main() {
    vec2 xz = vWorld.xz;
    vec3 sc = satColor(xz, 0.0);
    // Only where the imagery shows water: polders and depressions below sea level stay dry land.
    if (sc.r > sc.b * 0.95) discard;
    float d = length(cameraPosition - vWorld);
    vec4 w = seaNormal(vBase, d, uTime);
    // the short waves and cat's-paws that no mesh can carry: four octaves drifting with the wind, each until it is finer than a pixel
    vec2 rg = vec2(0.0); float ra = 0.052, rf = 1.15, px = d * 0.0016; vec2 rd = normalize(uWv[4].xy);
    for (int i = 0; i < 4; i++) {
      vec2 q = mat2(0.8, 0.6, -0.6, 0.8) * vBase * rf * vec2(1.0, 1.35) - rd * uTime * (0.55 + 0.5 * float(i)) + float(i) * 13.7; float e = 0.35, h = vnoise(q), k = 1.0 - smoothstep(0.25, 0.9, px * rf * 2.0);
      rg += vec2(vnoise(q + vec2(e, 0.0)) - h, vnoise(q + vec2(0.0, e)) - h) / e * ra * k * 2.4; rf *= 2.15; ra *= 0.86;
    }
    float paw = 0.45 + 0.9 * smoothstep(0.3, 0.7, vnoise(vBase * 0.021 + uTime * 0.02));
    vec3 N = normalize(w.xyz + vec3(-rg.x, 0.0, -rg.y) * paw);
    vec3 L = normalize(uSun), V = normalize(cameraPosition - vWorld);
    float nv0 = dot(N, V), nv = 0.5 * (nv0 + sqrt(nv0 * nv0 + 0.028)); N = normalize(N + V * (nv - nv0)); // the back of a wave is not seen: eased, so that no edge shows
    float far = smoothstep(40.0, 900.0, d), sun = getShadowMask() * towCloud(vWorld);
    float sg = mix(0.1, 0.24, sqrt(far)), F = 0.02 + 0.98 * pow(1.0 - clamp(nv, 0.0, 1.0), 5.0 * exp(-2.69 * sg)) / (1.0 + 22.7 * pow(sg, 1.5)); // rough water mirrors less at a glance than a flat pane (Bruneton's mean Fresnel)
    vec3 R = reflect(-V, N); R.y = abs(R.y) + 0.05 + 0.16 * far; // far water shows the faces of its waves, and they mirror the sky well above the horizon
    R = normalize(R);
    vec3 day = uSky * 0.75 + uSunCol * 0.75 * max(L.y, 0.12) * sun;
    vec3 deep = mix(vec3(0.010, 0.036, 0.047), sc * 0.55, 0.45) * day * 1.25;
    // light that comes through the crests
    deep += vec3(0.02, 0.085, 0.075) * uSunCol * sun * (0.25 * max(vHigh, 0.0) + 0.9 * pow(max(dot(V, -normalize(L * vec3(1.0, 0.2, 1.0) + N * 0.4)), 0.0), 3.0) * max(vHigh + 0.35, 0.0));
    vec3 col = mix(deep, skyIn(R, 0.13 + 0.12 * far), F);
    vec3 H = normalize(L + V); float a = mix(0.05, 0.2, sqrt(far)) + 0.02, nh = max(dot(N, H), 0.0), q = nh * nh * (a * a - 1.0) + 1.0, D = a * a / (3.14159 * q * q);
    col += uGlint * uSunCol * min(D * (0.02 + 0.98 * pow(1.0 - max(dot(V, H), 0.0), 5.0)) * 0.55, 14.0) * max(dot(N, L), 0.0) * sun;
    // foam: on breaking crests, along the hulls and in the wakes
    float n = vnoise(vBase * 1.7 + uTime * 0.25) * 0.55 + vnoise(vBase * 4.3 - uTime * 0.4) * 0.45, crest = smoothstep(0.36, 0.62, w.w) * smoothstep(0.5, 0.74, n) * (1.0 - smoothstep(250.0, 900.0, d));
    vec2 fb = (vBase - uFoamBox.xy) / max(uFoamBox.z, 1.0); float ship = max(abs(fb.x), abs(fb.y)) < 1.0 ? textureLod(uFoam, fb * 0.5 + 0.5, 0.0).r * uFoamBox.w : 0.0;
    float f = clamp(crest * 0.8 + ship * smoothstep(0.62 - ship * 0.5, 0.95 - ship * 0.35, n + ship * 0.25), 0.0, 1.0);
    col = mix(col, vec3(0.82, 0.86, 0.88) * day * 1.15, f * 0.85);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

export function texture(img, aniso) {
  const t = new THREE.Texture(img);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.needsUpdate = true;
  return t;
}

/** How open the water is round the field: 0 in a strait or harbour, 1 out at sea. */
function openSea(g) { let n = 0, wet = 0; for (const r of [400, 1500, 3500, 6000]) for (let a = 0; a < 16; a++, n++) if (g.elevation(Math.cos(a * 0.393) * Math.min(r, g.hoHalf * 0.9), Math.sin(a * 0.393) * Math.min(r, g.hoHalf * 0.9)) < 0.5) wet++; return THREE.MathUtils.smoothstep(wet / n, 0.45, 0.92); }

/** Shared uniforms + the three terrain materials (coarse, near patch, sea). */
export function terrainMaterials({ g, tIn, tOut, nIn, nOut, atmo, time, nearHalf }) {
  const u = {
    uIn: { value: tIn }, uOut: { value: tOut }, uNIn: { value: nIn }, uNOut: { value: nOut },
    uInTex: { value: new THREE.Vector2(1 / g.inner.width, 1 / g.inner.height) },
    uOutTex: { value: new THREE.Vector2(1 / g.outer.width, 1 / g.outer.height) },
    uInHalf: { value: g.hiHalf }, uOutHalf: { value: g.hoHalf },
    uSun: { value: atmo.sun.clone() }, uSunCol: { value: new THREE.Color(atmo.sunColor).multiplyScalar(atmo.sunIntensity / 2.3) },
    uSunI: { value: atmo.sunIntensity }, uSky: { value: new THREE.Color(atmo.haze) },
    uNz: { value: noiseTable() },
    uTime: time, uSnow: { value: atmo.snow }, uWet: { value: atmo.wet }, uDry: { value: atmo.dry }, uDorm: { value: atmo.dormant || 0 }, uFresh: { value: atmo.fresh || 0 },
    uNear: { value: new THREE.Vector4(0, 0, nearHalf, 0) },
    uWaterQ: { value: 2 }, uWaterFx: { value: 2 }, uRefl: { value: 2 }, uShore: { value: 2 }, uCrater: { value: atmo.crater || 0 },
    uCut: { value: [new THREE.Vector4()] }, uCutI: { value: [new THREE.Vector4()] }, uCutBox: { value: new THREE.Vector4() },
    uTrodT: { value: null }, uTrodBox: { value: new THREE.Vector4() }, uTown: { value: null }, uTownBox: { value: new THREE.Vector4(0, 0, 1, 0) }, uHist: { value: atmo.modern ? 0 : 1 }, uAridK: { value: Math.max(atmo.dry || 0, atmo.bare || 0) }, uBare: { value: atmo.bare || 0 }, uCamp: { value: new THREE.Vector4(0, 0, 0, 0) },
    tCol: { value: null }, tNH: { value: null }, tAR: { value: null },
    uScan: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0.1, 0.1, 0.1, 2.5)) }, uPbrRange: { value: 1e-3 }, uPom: { value: 0 }, uPomDepth: { value: 0.05 },
  };
  // The dense patch and the rest of the ground are drawn by one and the same shader (uPatch tells them apart), and
  // only with the parts that this battlefield needs (see features): it is by far the largest one to build.
  const make = (patch) => new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: terrainFrag, uniforms: litUniforms({ ...u, uPatch: { value: patch } }), defines: { PBR: '' }, lights: true, fog: true,
  });
  const coarse = make(0), near = make(1);
  const waves = seaWaves(atmo.wind ?? 0.3, 0.6 + (atmo.month || 6) * 0.9, openSea(g)), sky = atmo.sky.mat.uniforms, blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true;
  g.sea = { waves, foam: { value: blank }, box: { value: new THREE.Vector4(0, 0, 1, 0) } };
  const sea = new THREE.ShaderMaterial({ vertexShader: seaVert, fragmentShader: seaFrag, uniforms: litUniforms({ ...u, ...seaUniforms(waves), uAir: sky.uAir, uCloudA: sky.uA, uHas: sky.uHas, uGlint: { value: atmo.overcast ? 0.03 : 1 }, // no sun glitter under a closed sky
    uFoam: g.sea.foam, uFoamBox: g.sea.box }), lights: true, fog: true });
  return { coarse, near, sea, u };
}

/**
 * The ground's own colour round the observer, painted from above by the same shader that draws the ground
 * (rgb: square root of the colour without light, a: how thick the turf is). The grass takes its colour from it.
 */
export function groundTint(mats, half, size = 512) {
  const box = { value: new THREE.Vector3(0, 0, half) }, map = { value: null }, on = { value: 0 };
  const mat = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: terrainFrag, uniforms: litUniforms({ ...mats.u, uTintBox: box, uPatch: { value: 0 } }), defines: { TINT: '' }, lights: true, fog: true, depthTest: false, depthWrite: false });
  mat.uniforms.uNear = { value: new THREE.Vector4() };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false;
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); scene.add(quad);
  const mk = () => new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
  let rt = null, ready = false, busy = false, dead = false, at = -1e9, key = '', n = 0;
  const clear = new THREE.Color();
  return {
    box, map, on,
    update(gl, x, z, t) {
      const D = mats.near.defines, k = JSON.stringify(D);
      if (k !== key && !busy) { // the ground's shader has changed: compile ours in the background first
        key = k; ready = false; busy = true;
        mat.defines = { ...D, TINT: '' }; delete mat.defines.POM; delete mat.defines.SHORE;
        mat.needsUpdate = true;
        const done = () => { busy = false; ready = true; at = -1e9; n = 0; };
        prewarm(gl, scene, cam).then(done, () => { busy = false; });
      }
      const step = (2 * half) / size * 16, cx = Math.round(x / step) * step, cz = Math.round(z / step) * step;
      if (dead || !ready || (on.value && Math.hypot(cx - box.value.x, cz - box.value.y) < step * 0.9 && t - at < (n < 10 ? 1.5 : 1e9))) return;
      at = t; n++; rt ||= mk(); box.value.set(cx, cz, half);
      const was = gl.getRenderTarget(), auto = gl.autoClear, a = gl.getClearAlpha(); gl.getClearColor(clear);
      gl.setRenderTarget(rt); gl.setClearColor(0x000000, 0); gl.autoClear = true; gl.render(scene, cam);
      gl.setRenderTarget(was); gl.setClearColor(clear, a); gl.autoClear = auto;
      map.value = rt.texture; on.value = 1;
    },
    dispose() { dead = true; rt?.dispose(); mat.dispose(); quad.geometry.dispose(); },
  };
}

/** Digs the ground away along lines: cuts = [{ seg: [ax, az, bx, bz], lo, hi, first, last }], see Works.dug. */
export function setCuts(mats, cuts) {
  const { u } = mats, n = cuts?.length || 0;
  if (n) {
    u.uCut.value = cuts.map((c) => new THREE.Vector4(...c.seg)); u.uCutI.value = cuts.map((c) => new THREE.Vector4(c.lo, c.hi, (c.first ? 1 : 0) + (c.last ? 2 : 0), 0));
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const { seg: [a, b, c, d], hi } of cuts) { x0 = Math.min(x0, a - hi, c - hi); x1 = Math.max(x1, a + hi, c + hi); z0 = Math.min(z0, b - hi, d - hi); z1 = Math.max(z1, b + hi, d + hi); }
    u.uCutBox.value.set((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2);
  }
  define(mats, { CUTS: n || null });
}

/** Sets or takes out (null) parts of the ground's shader. */
function define(mats, d) {
  for (const m of [mats.coarse, mats.near]) {
    let changed = false;
    for (const [k, v] of Object.entries(d)) { if ((m.defines[k] ?? null) === v) continue; if (v === null) delete m.defines[k]; else m.defines[k] = v; changed = true; }
    if (changed) m.needsUpdate = true;
  }
}
/** Which parts the ground of this battlefield is made of: called once the scene knows its town, camp and armies. */
export function features(mats) {
  const { u } = mats, on = (x) => (x ? '' : null);
  define(mats, { HIST: on(u.uHist.value > 0.5), BARE: on(u.uBare.value > 0), CRATER: on(u.uCrater.value > 0), TOWN: on(u.uTownBox.value.w > 0.5), CAMP: on(u.uCamp.value.w > 0), TROD: on(u.uTrodT.value && u.uTrodBox.value.z > 0) });
}

/**
 * Switches the terrain to the photo-scanned materials (or back off with set = null).
 * q: gfxNumbers (texture size, displacement level).
 */
export function applyPbr(mats, set, q) {
  const { u } = mats;
  define(mats, { POM: q.displacement < 1 ? null : q.displacement === 1 ? 1 : 2 });
  if (!set) { u.uPbrRange.value = 1e-3; return; } // the scans are not here yet (or switched off)
  u.tCol.value = set.col; u.tNH.value = set.nh; u.tAR.value = set.ar;
  set.means.forEach((m, i) => u.uScan.value[i].set(m.x, m.y, m.z, set.tiles[i]));
  u.uPbrRange.value = [180, 260, 340, 460][Math.max(0, q.textureLevel ?? 2)];
  u.uPom.value = [0, 0, 1, 10, 20][q.displacement + 1];
  u.uPomDepth.value = 0.05;
}

/** Water, reflection and shore settings (gfxNumbers levels). */
export function applyWater(mats, q) {
  const { u } = mats;
  u.uWaterQ.value = Math.max(0, q.water);
  u.uWaterFx.value = q.waterFx;
  u.uRefl.value = q.reflections;
  u.uShore.value = q.shores;
  define(mats, { SHORE: q.shores < 0 ? null : q.shores >= 2 ? 8 : 4 });
}
