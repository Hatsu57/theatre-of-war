// Clouds with real depth. The sunlight is followed through a layer of cloud (shape from tiling 3-D noise, light by
// Beer's law with several orders of scattering, after Schneider/Vos 2015 and Wrenninge 2013) and the result kept on a
// map of the whole sky. The map is redrawn a small piece each frame, so that the clouds grow and drift at next to no
// cost; between two maps the sky is blended, each carried along by the wind. The same clouds cast shadows on the land.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { airLight, airGlsl } from './atmosphere.js';
import { AIR, SHADE } from './air.js';

const quadVert = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
// ------------------------------------------------------------ the noise: made once on the graphics card
const VOL = 96;
const volFrag = /* glsl */ `
  precision highp float; precision highp int; varying vec2 vUv; uniform float uZ;
  uvec3 pcg(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
  vec3 h3(vec3 p, float f) { return vec3(pcg(uvec3(mod(p, f)) + uvec3(uint(f) * 7u, 3u, 11u)) >> 8u) / 16777215.0; }
  float grad(vec3 i, vec3 f, vec3 o, float per) { return dot(h3(i + o, per) * 2.0 - 1.0, f - o); }
  float perlin(vec3 p, float per) {
    p *= per; vec3 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(mix(mix(grad(i, f, vec3(0, 0, 0), per), grad(i, f, vec3(1, 0, 0), per), u.x), mix(grad(i, f, vec3(0, 1, 0), per), grad(i, f, vec3(1, 1, 0), per), u.x), u.y),
               mix(mix(grad(i, f, vec3(0, 0, 1), per), grad(i, f, vec3(1, 0, 1), per), u.x), mix(grad(i, f, vec3(0, 1, 1), per), grad(i, f, vec3(1, 1, 1), per), u.x), u.y), u.z);
  }
  float worley(vec3 p, float per) {
    p *= per; vec3 i = floor(p), f = fract(p); float m = 1.0;
    for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec3 o = vec3(float(x), float(y), float(z)), r = o + h3(i + o + per, per) - f; m = min(m, dot(r, r)); }
    return 1.0 - sqrt(m);
  }
  void main() {
    vec3 p = vec3(vUv, uZ);
    float pf = 0.5 + 0.5 * (perlin(p, 4.0) * 1.0 + perlin(p, 8.0) * 0.5 + perlin(p, 16.0) * 0.25 + perlin(p, 32.0) * 0.12) * 1.25;
    float w4 = worley(p, 4.0), w8 = worley(p, 8.0), w16 = worley(p, 16.0), w32 = worley(p, 30.0);
    float wf = w4 * 0.6 + w8 * 0.28 + w16 * 0.12;
    gl_FragColor = vec4(clamp((pf - (wf - 1.0)) / (2.0 - wf) * 1.0, 0.0, 1.0), clamp(w8 * 0.62 + w16 * 0.27 + w32 * 0.11, 0.0, 1.0), clamp(w16 * 0.65 + w32 * 0.35, 0.0, 1.0), clamp(pf, 0.0, 1.0));
  }`;
const vols = new WeakMap();
function volumeFor(gl) {
  let v = vols.get(gl); if (v) return v;
  const rt = new THREE.WebGL3DRenderTarget(VOL, VOL, VOL, { depthBuffer: false, format: THREE.RGBAFormat, type: THREE.UnsignedByteType });
  const t = rt.texture; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
  v = { rt, tex: t, z: 0, quad: new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: quadVert, fragmentShader: volFrag, uniforms: { uZ: { value: 0 } }, depthTest: false, depthWrite: false })) };
  vols.set(gl, v); return v;
}
function fillVolume(gl, v, slices) {
  const was = gl.getRenderTarget();
  for (let i = 0; i < slices && v.z < VOL; i++, v.z++) { v.quad.material.uniforms.uZ.value = (v.z + 0.5) / VOL; gl.setRenderTarget(v.rt, v.z); v.quad.render(gl); }
  gl.setRenderTarget(was); return v.z >= VOL;
}

// ------------------------------------------------------------ the cloud layer
const layer = /* glsl */ `
  precision highp float; precision highp sampler3D;
  uniform sampler3D uVol; uniform vec3 uSun; uniform vec3 uOff; // metres the wind has carried the clouds; z: how far they have grown
  uniform vec4 uLay;   // foot, thickness, cover 0..1, 0 heaped .. 1 a closed sheet
  uniform float uSeed; uniform float uThick;
  const float RE = 6360e3;
  float remap(float x, float a, float b) { return clamp((x - a) / (b - a), 0.0, 1.0); }
  /** Cloud at a place: q east/height/south in metres; how much of it is there per metre. */
  float cloudAt(vec3 q, float hgt, bool fine) {
    vec2 g = q.xz + uOff.xy;
    float w = textureLod(uVol, vec3(g / 26000.0 + uSeed, 0.31), 0.0).a * 0.55 + textureLod(uVol, vec3(g / 9300.0 + uSeed * 1.7, 0.77), 0.0).a * 0.45;
    float want = clamp(uLay.z + (w - 0.5) * mix(1.9, 0.7, uLay.w), 0.0, 1.0);
    if (want < 0.03) return 0.0;
    float top = mix(0.25 + 0.75 * want, 1.0, uLay.w);
    float shape = smoothstep(0.0, mix(0.09, 0.22, uLay.w), hgt) * (1.0 - smoothstep(top * mix(0.3, 0.6, uLay.w), top, hgt));
    float b = textureLod(uVol, vec3(g.x, q.y * 1.15 + uOff.z, g.y) / mix(3900.0, 6200.0, uLay.w) + uSeed, 0.0).r;
    float d = remap(b * shape, 1.0 - want * mix(0.72, 0.86, uLay.w) , 1.0);
    if (d <= 0.0) return 0.0;
    if (fine) {
      vec4 e = textureLod(uVol, vec3(g.x, q.y - uOff.z * 1.7, g.y) / 1130.0, 0.0), e2 = textureLod(uVol, vec3(g.x + 91.0, q.y, g.y) / 310.0, 0.0);
      float n = e.g * 0.62 + e2.g * 0.38; n = mix(1.0 - n, n, clamp(hgt * 5.0, 0.0, 1.0));
      d = remap(d, n * mix(0.42, 0.25, uLay.w) * (1.0 - d * 0.6), 1.0);
    }
    return d * mix(0.55, 1.0, hgt) * uThick;
  }`;
const marchFrag = /* glsl */ `
  ${layer}
  ${airGlsl}
  varying vec2 vUv;
  uniform vec3 uSunLight; uniform vec3 uTop; uniform vec3 uFoot; uniform vec3 uAirFar; uniform float uClear; uniform float uSize;
  float hg(float c, float g) { return (1.0 - g * g) / (12.566371 * pow(1.0 + g * g - 2.0 * g * c, 1.5)); }
  float shell(float el, float h) { float r = RE + 1.0, b = r * el; return -b + sqrt(max(0.0, b * b + (RE + h) * (RE + h) - r * r)); }
  void main() {
    vec2 p = vUv * 2.0 - 1.0; float r = length(p);
    if (r > 1.02) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
    float el = pow(max(1.0 - r, 0.0), 1.0 / 0.75) * 1.5707963; vec2 a = r > 1e-4 ? p / r : vec2(1.0, 0.0);
    vec3 d = vec3(a.x * cos(el), sin(el), a.y * cos(el));
    float t0 = shell(d.y, uLay.x), t1 = shell(d.y, uLay.x + uLay.y), far = 46000.0;
    if (t0 > far) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
    t1 = min(t1, t0 + 9000.0);
    float n = clamp((t1 - t0) / 60.0, 34.0, 72.0), dt = (t1 - t0) / n;
    float j = fract(52.9829189 * fract(dot(floor(vUv * uSize), vec2(0.06711056, 0.00583715))));
    float c = dot(d, uSun), T = 1.0, reach = 0.0, sum = 0.0; vec3 L = vec3(0.0);
    vec3 ph = vec3(mix(hg(c, 0.78), hg(c, -0.18), 0.34), mix(hg(c, 0.42), hg(c, -0.1), 0.4), 0.0796);
    for (int i = 0; i < 72; i++) {
      if (float(i) >= n || T < 0.012) break;
      float t = t0 + (float(i) + j) * dt; vec3 q = d * t; float alt = length(vec3(q.x, q.y + RE, q.z)) - RE, h = clamp((alt - uLay.x) / uLay.y, 0.0, 1.0);
      float s = cloudAt(vec3(q.x, alt, q.z), h, true);
      if (s <= 0.0) continue;
      float od = 0.0, l = 0.0;
      for (int k = 0; k < 6; k++) { float dl = 28.0 * pow(1.75, float(k)); vec3 w = vec3(q.x, alt, q.z) + uSun * (l + dl * 0.5); l += dl; float hh = (w.y - uLay.x) / uLay.y; if (hh > 1.0) break; od += cloudAt(w, clamp(hh, 0.0, 1.0), k < 3) * dl; }
      vec3 lit = uSunLight * (exp(-od) * ph.x + 0.5 * exp(-od * 0.42) * ph.y + 0.3 * exp(-od * 0.16) * ph.z) * 12.566371;
      vec3 amb = mix(uFoot, uTop, 0.25 + 0.75 * h) * (0.45 + 0.55 * h);
      float a1 = exp(-s * dt); vec3 S = (lit + amb) * (1.0 - a1);
      L += T * S; reach += T * (1.0 - a1) * t; sum += T * (1.0 - a1); T *= a1;
    }
    // the air between: far clouds take the sky's own colour
    float dist = reach / max(sum, 1e-4), air = 1.0 - exp(-dist * uClear);
    air = max(air, smoothstep(30000.0, 46000.0, dist)); air = max(air, 1.0 - smoothstep(0.004, 0.05, el));
    gl_FragColor = vec4(mix(L, skyAir(d, uSun) * (1.0 - T), air), T);
  }`;
const shadeFrag = /* glsl */ `
  ${layer}
  varying vec2 vUv; uniform vec4 uBox;
  void main() {
    vec2 g = uBox.xy + (vUv * 2.0 - 1.0) * uBox.z; float od = 0.0, sy = max(uSun.y, 0.12), dl = uLay.y / 14.0;
    for (int i = 0; i < 14; i++) { float h = (float(i) + 0.5) / 14.0, y = uLay.x + h * uLay.y; vec2 q = g + uSun.xz / sy * y; od += cloudAt(vec3(q.x, y, q.y), h, false) * dl / max(sy, 0.35); }
    gl_FragColor = vec4(vec3(1.0 - exp(-od * 0.5)), 1.0);
  }`;
const domeVert = `varying vec3 vDir; void main() { vDir = (modelMatrix * vec4(position, 1.0)).xyz - (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; vec4 p = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`;
const domeFrag = /* glsl */ `
  precision highp float; precision highp sampler3D;
  ${airGlsl}
  varying vec3 vDir; uniform vec3 uSun; uniform vec3 uDisc; uniform sampler2D uA; uniform sampler2D uB; uniform float uMix; uniform vec4 uDrift; uniform float uHas; uniform float uFoot;
  uniform sampler3D uVol; uniform vec4 uCirrus; uniform vec3 uCirrusLit; uniform float uNight; uniform vec4 uLand; uniform float uVeil; uniform vec3 uVeilCol;
  vec2 mapAt(vec3 d) { float r = 1.0 - pow(asin(clamp(d.y, 0.0, 1.0)) / 1.5707963, 0.75); return 0.5 + 0.5 * normalize(d.xz + 1e-6) * min(r, 0.999); }
  /** The direction in which this piece of cloud stood when its map was drawn. */
  vec3 back(vec3 d, vec2 m) { return normalize(vec3(d.xz * (uFoot / max(d.y, 0.02)) + m, uFoot).xzy); }
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  void main() {
    vec3 d = normalize(vDir); float c = dot(d, uSun);
    vec3 sky = skyAir(d, uSun);
    if (uNight > 0.0 && d.y > 0.0) { vec3 q = d * 190.0, i = floor(q); float s = hash(i); if (s > 0.992) sky += vec3(0.9, 0.95, 1.1) * smoothstep(0.42, 0.05, length(fract(q) - 0.5)) * (s - 0.992) * 90.0 * smoothstep(0.02, 0.3, d.y) * uNight; }
    float ang = acos(clamp(c, -1.0, 1.0)), disc = smoothstep(0.0056, 0.0046, ang);
    vec3 sun = uDisc * (disc * (0.55 + 0.45 * sqrt(max(0.0, 1.0 - ang * ang / 3.1e-5))) * 26.0 + 0.55 * exp(-ang * 42.0) + 0.12 * exp(-ang * 9.0));
    if (d.y > 0.01 && uCirrus.w > 0.0) {
      // high ice cloud, drawn out by the wind
      vec2 g = d.xz / (d.y + 0.08) * 8.5 + uCirrus.xy; g = mat2(0.86, 0.5, -0.5, 0.86) * g;
      float w = textureLod(uVol, vec3(g / 46.0, 0.13), 0.0).a, f = textureLod(uVol, vec3(g * vec2(0.021, 0.085) + w * 0.12, 0.6), 0.0).a * 0.6 + textureLod(uVol, vec3(g * vec2(0.06, 0.31) + w * 0.3, 0.3), 0.0).a * 0.4;
      float k = smoothstep(0.46, 0.8, f) * smoothstep(0.42, 0.68, w) * uCirrus.w * smoothstep(0.02, 0.25, d.y);
      sky = mix(sky, uCirrusLit * (0.8 + 0.7 * pow(max(c, 0.0), 6.0)), k * 0.62); sun *= 1.0 - 0.5 * k;
    }
    if (uHas > 0.0 && d.y > 0.0005) {
      vec4 a = textureLod(uA, mapAt(back(d, uDrift.xy)), 0.0), b = textureLod(uB, mapAt(back(d, uDrift.zw)), 0.0), m = mix(a, b, uMix);
      m = mix(vec4(0.0, 0.0, 0.0, 1.0), m, uHas);
      sky = (sky + sun) * m.a + m.rgb;
    } else sky += sun * step(0.0, d.y);
    sky = mix(sky, uVeilCol, uVeil * (1.0 - 0.35 * clamp(d.y, 0.0, 1.0)));
    if (uLand.w > 0.0) sky = mix(sky, uLand.rgb, smoothstep(0.02, -0.06, d.y)); // for the light on things: the sunlit country below
    gl_FragColor = vec4(sky, 1.0);
    #include <colorspace_fragment>
  }`;

/** What the recorded weather means for the sky. */
function skyKind(w) {
  if (w.fog) return { cover: 0.62, sheet: 1, foot: 420, deep: 500, thick: 0.02, cirrus: 0, haze: 6, veil: 0.72 };
  if (w.rain) return { cover: 0.98, sheet: 0.85, foot: 700, deep: 1500, thick: 0.034, cirrus: 0, haze: 3.5, veil: 0.1 };
  if (w.overcast) return { cover: 0.86, sheet: 0.75, foot: 900, deep: 1000, thick: 0.026, cirrus: 0, haze: 2.6, veil: 0 };
  if (w.snow) return { cover: 0.62, sheet: 0.55, foot: 900, deep: 1000, thick: 0.03, cirrus: 0.4, haze: 1.6, veil: 0 };
  if (w.dust) return { cover: 0.18, sheet: 0, foot: 2000, deep: 1200, thick: 0.03, cirrus: 0.6, haze: 7, veil: 0.2 };
  return { cover: 0.4, sheet: 0, foot: 1300, deep: 1500, thick: 0.045, cirrus: 0.85, haze: 1.7, veil: 0 };
}

/**
 * The sky of a battle. weather: utils/weather.js recordedWeather(); sun: direction; q: 0 (Low) .. 3 (Ultra);
 * land: average colour of the ground (linear), which lights the clouds from below; dry: 0..1, fewer clouds.
 * .dome follows the camera; call update(gl, camera, seconds) before the frame is drawn.
 */
export class CloudSky {
  constructor({ weather, sun, q = 2, mobile = false, seed = 0, wind = 0.2, land = [0.12, 0.13, 0.07], night = false, dry = 0, radius = 1000, shade = null, warp = 1 }) {
    const k = this.kind = skyKind(weather); if (!weather.fog && !weather.rain && !weather.overcast && !weather.snow) { k.cover = weather.dust ? k.cover : THREE.MathUtils.lerp(0.47 - 0.1 * ((seed * 7.3) % 1), 0.27, dry); if (dry > 0.5) k.foot = 1900; }
    this.sunDir = sun.clone().normalize(); const air = this.air = airLight(this.sunDir, { haze: k.haze, bright: night ? 0.022 : weather.fog ? 0.9 : weather.rain ? 0.62 : weather.overcast ? 0.8 : 1, tint: night ? [0.55, 0.75, 1.25] : weather.dust ? [1.18, 1.0, 0.76] : null });
    const v3 = (a, s = 1) => new THREE.Vector3(a[0] * s, a[1] * s, a[2] * s), dim = night ? 0.03 : 1, strong = (weather.rain ? 0.5 : weather.overcast ? 0.75 : 1) * dim;
    this.warp = warp; this.seed = (seed * 0.618) % 1; this.size = mobile ? 512 : [512, 768, 1024, 1536][q]; this.tiles = mobile ? 8 : [8, 10, 12, 16][q];
    const a = 0.6 + this.seed * 5; this.wind = new THREE.Vector2(Math.cos(a), Math.sin(a)).multiplyScalar((4 + 16 * wind) * warp);
    const sunLight = v3(air.sun, 1.05 * strong), top = v3(air.zenith.map((z, i) => z * 0.75 + air.horizon[i] * 0.42)), foot = v3(air.horizon.map((h, i) => h * 0.3 + (land[i] * 1.1 + 0.02) * air.sun[i] * Math.max(0.15, this.sunDir.y) * strong));
    this.lay = new THREE.Vector4(k.foot, k.deep, k.cover, k.sheet);
    const lay = { uVol: { value: null }, uSun: { value: this.sunDir }, uOff: { value: new THREE.Vector3() }, uLay: { value: this.lay }, uSeed: { value: this.seed }, uThick: { value: k.thick } };
    const quad = (f, u) => new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: quadVert, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false }));
    this.march = quad(marchFrag, { ...lay, uAir: { value: air.tex }, uSunLight: { value: sunLight }, uTop: { value: top }, uFoot: { value: foot }, uAirFar: { value: v3(air.horizon) }, uClear: { value: 3.2e-5 * Math.sqrt(k.haze) }, uSize: { value: this.size } });
    const rt = () => new THREE.WebGLRenderTarget(this.size, this.size, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    this.maps = [rt(), rt(), rt()]; this.at = [0, 0, 0]; this.draw = 0; this.tile = 0; this.full = 0; this.t0 = null;
    if (shade) { this.box = shade; this.shadeQ = quad(shadeFrag, { ...lay, uOff: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector4(shade.x, shade.z, shade.half, 0) } }); this.shadeRT = new THREE.WebGLRenderTarget(384, 384, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); this.shadeAt = -1e9; }
    this.mat = new THREE.ShaderMaterial({
      vertexShader: domeVert, fragmentShader: domeFrag, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
      uniforms: { uAir: { value: air.tex }, uSun: { value: this.sunDir }, uDisc: { value: v3(air.sun, night ? 0.05 : strong * (0.35 + 0.65 * Math.min(1, air.through * 1.6))) }, uA: { value: null }, uB: { value: null }, uMix: { value: 0 }, uDrift: { value: new THREE.Vector4() }, uHas: { value: 0 }, uFoot: { value: k.foot + k.deep * 0.25 }, uVol: { value: null }, uCirrus: { value: new THREE.Vector4(this.seed * 40, this.seed * 90, 0, 0) }, uCirrusLit: { value: v3(air.sun.map((s, i) => (s * 0.85 + air.horizon[i] * 0.3) * strong)) }, uNight: { value: night ? 1 : 0 }, uVeil: { value: k.veil }, uVeilCol: { value: v3(air.horizon) }, uLand: { value: new THREE.Vector4() } },
    });
    this.ground = land.map((l, i) => l * (air.horizon[i] * 0.75 + air.sun[i] * Math.max(0.2, this.sunDir.y) * 1.15 * strong));
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 32), this.mat); this.dome.renderOrder = -10; this.dome.frustumCulled = false; this.dome.raycast = () => null;
    this.cirrus = k.cirrus * (0.35 + 0.65 * ((seed * 3.7) % 1)); this.ready = false; this.fade = 0; this.last = null; this.shift = new THREE.Vector2();
  }
  /** Draws the next pieces of the sky map. */
  _tiles(gl, n, t) {
    const N = this.tiles, s = this.size, was = gl.getRenderTarget(), u = this.march.material.uniforms, rt = this.maps[this.draw];
    if (this.tile === 0) { this.at[this.draw] = t; u.uOff.value.set(this.wind.x * -t + this.shift.x, this.wind.y * -t + this.shift.y, t * 1.4 * this.warp); }
    rt.scissorTest = true; const auto = gl.autoClear; gl.autoClear = false;
    for (let i = 0; i < n && this.tile < N * N; i++, this.tile++) {
      // pieces outside the round of the sky hold nothing
      const x = this.tile % N, y = Math.floor(this.tile / N), nx = Math.max(Math.abs((x + 0.5) / N - 0.5) - 0.5 / N, 0) * 2, ny = Math.max(Math.abs((y + 0.5) / N - 0.5) - 0.5 / N, 0) * 2; if (nx * nx + ny * ny > 1.04) { n++; continue; }
      const a = Math.floor((x * s) / N), b = Math.floor((y * s) / N); rt.scissor.set(a, b, Math.ceil(s / N) + 1, Math.ceil(s / N) + 1); gl.setRenderTarget(rt); this.march.render(gl);
    }
    rt.scissorTest = false; gl.autoClear = auto; gl.setRenderTarget(was);
    return this.tile >= N * N;
  }
  _shade(gl, t) {
    const u = this.shadeQ.material.uniforms, was = gl.getRenderTarget(); u.uOff.value.set(this.wind.x * -t + this.shift.x, this.wind.y * -t + this.shift.y, t * 1.4 * this.warp);
    gl.setRenderTarget(this.shadeRT); this.shadeQ.render(gl); gl.setRenderTarget(was); this.shadeAt = t;
    const p = gl.properties; p.get(SHADE).__webglTexture = p.get(this.shadeRT.texture).__webglTexture; AIR.shadeBox.z = this.box.half;
  }
  update(gl, camera, now) {
    if (camera) { this.dome.position.copy(camera.position); if (this.dome.parent) this.dome.parent.worldToLocal(this.dome.position); }
    const t = now + 400 + this.seed * 900, u = this.mat.uniforms, vol = this.vol ||= volumeFor(gl), dt = this.last === null ? 0 : Math.min(0.1, Math.max(0, now - this.last)); this.last = now;
    u.uCirrus.value.x += dt * 0.02 * this.warp;
    if (vol.z < VOL) { fillVolume(gl, vol, 12); if (vol.z < VOL) return; }
    if (!u.uVol.value) { u.uVol.value = vol.tex; this.march.material.uniforms.uVol.value = vol.tex; if (this.shadeQ) this.shadeQ.material.uniforms.uVol.value = vol.tex; }
    if (this.shadeQ && !this.set) { // the battle opens in the sun: the clouds are carried to where a wide gap lies over the field
      this.set = true; this._shade(gl, t); const n = 384, px = new Uint8Array(n * n * 4), hw = this.box.half, c = this.box.at || [0, 0]; gl.readRenderTargetPixels(this.shadeRT, 0, 0, n, n, px);
      let best = 1e9, bx = 0, bz = 0; const at = (i, j) => px[(j * n + i) * 4];
      for (let j = 40; j < n - 40; j += 6) for (let i = 40; i < n - 40; i += 6) { let q = 0; for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) q += at(i + x * 5, j + y * 5) * (Math.abs(x) + Math.abs(y) < 3 ? 6 : 1); q += Math.hypot(i - n / 2, j - n / 2) * 4; if (q < best) { best = q; bx = i; bz = j; } }
      this.shift = new THREE.Vector2(((bx / n) * 2 - 1) * hw + this.box.x - c[0], ((bz / n) * 2 - 1) * hw + this.box.z - c[1]); this.shadeAt = -1e9;
    }
    const all = this.tiles * this.tiles;
    if (this._tiles(gl, this.full ? 1 : Math.ceil(all / 14), t)) {
      this.tile = 0; this.cur = this.draw; this.full++;
      if (this.full === 1) { this.a = this.b = this.draw; this.draw = 1; this.blendT = 1; this.ready = true; }
      else { this.a = this.b; this.b = this.draw; this.blendT = 0; this.draw = [0, 1, 2].find((i) => i !== this.a && i !== this.b); this.span = Math.max(0.5, t - (this.lastFull ?? t - 2)); }
      this.lastFull = t;
    }
    if (this.shadeQ && t - this.shadeAt > 3) this._shade(gl, t);
    if (!this.ready) return;
    this.blendT = Math.min(1, this.blendT + dt / (this.span || 2)); this.fade = Math.min(1, this.fade + (this.fade === 0 ? 0.001 : dt * 1.4));
    u.uA.value = this.maps[this.a].texture; u.uB.value = this.maps[this.b].texture; u.uMix.value = this.blendT; u.uHas.value = this.fade; u.uCirrus.value.w = this.cirrus * this.fade;
    u.uDrift.value.set(-this.wind.x * (t - this.at[this.a]), -this.wind.y * (t - this.at[this.a]), -this.wind.x * (t - this.at[this.b]), -this.wind.y * (t - this.at[this.b]));
    if (this.shadeQ) { AIR.shadeBox.x = this.box.x + this.wind.x * (t - this.shadeAt); AIR.shadeBox.y = this.box.z + this.wind.y * (t - this.shadeAt); AIR.shadeBox.w = this.box.k * this.fade; }
  }
  /** Light from this sky for the materials (image-based lighting). */
  environment(gl) {
    const pm = new THREE.PMREMGenerator(gl), s = new THREE.Scene(), m = new THREE.ShaderMaterial({ vertexShader: domeVert, fragmentShader: domeFrag, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: { ...this.mat.uniforms, uDisc: { value: new THREE.Vector3() }, uHas: { value: 1 }, uLand: { value: new THREE.Vector4(...this.ground, 1) } } });
    const sky = new THREE.Mesh(this.dome.geometry, m); sky.frustumCulled = false; s.add(sky);
    const rt = pm.fromScene(s, 0.01, 0.1, 4000); pm.dispose(); m.dispose(); this.env?.dispose(); this.env = rt; return rt.texture;
  }
  dispose() {
    this.maps.forEach((m) => m.dispose()); this.march.material.dispose(); this.march.dispose(); this.shadeQ?.material.dispose(); this.shadeQ?.dispose(); this.shadeRT?.dispose(); this.air.tex.dispose(); this.env?.dispose(); this.mat.dispose(); this.dome.geometry.dispose();
    if (this.shadeQ) AIR.shadeBox.w = 0; AIR.haze.w = 0; AIR.shafts = 0;
  }
}
