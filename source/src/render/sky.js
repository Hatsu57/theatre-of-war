// Image-based lighting from a real sky capture: Poly Haven "Kloofendal 48d Partly Cloudy (Pure Sky)"
// by Greg Zaal and Jarod Guest, CC0, 1K Radiance HDR. Loaded from the data/pbr/sky_hdri.js wrapper so
// it works from file://, then prefiltered (PMREM) for the standard materials' diffuse and specular.
import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { loadAsset, releaseAsset } from '../utils/assets.js';

const cache = new WeakMap();

export function loadSkyEnvironment(gl) {
  if (cache.has(gl)) return cache.get(gl);
  const p = (async () => {
    const url = await loadAsset('pbr/sky_hdri');
    const b64 = url.slice(url.indexOf(',') + 1);
    const bin = atob(b64);
    const buf = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    releaseAsset('pbr/sky_hdri');
    const loader = new RGBELoader().setDataType(THREE.HalfFloatType);
    const data = loader.parse(buf.buffer);
    const tex = new THREE.DataTexture(data.data, data.width, data.height, THREE.RGBAFormat, data.type);
    tex.colorSpace = THREE.LinearSRGBColorSpace;
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.flipY = true;
    tex.needsUpdate = true;
    const pm = new THREE.PMREMGenerator(gl);
    const rt = pm.fromEquirectangular(tex);
    pm.dispose();
    tex.dispose();
    return rt.texture;
  })();
  p.catch(() => cache.delete(gl));
  cache.set(gl, p);
  return p;
}

// ---------------------------------------------------------------- sky dome
// A procedural sky drawn behind everything (at the far plane): horizon-to-zenith gradient, sun
// glow and drifting self-shadowed cloud, with colours and cloud cover from the recorded weather
// (clear, overcast, rain, fog, dust, snow). Used behind the replay board so a low camera sees sky
// over the horizon rather than empty space.
const skyVert = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize((modelMatrix * vec4(position, 1.0)).xyz - cameraPosition);
    vec4 p = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
    gl_Position = p.xyww;
  }`;
const skyFrag = /* glsl */ `
  uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uHorizon; uniform vec3 uZenith;
  uniform float uCover; uniform float uTime; uniform float uDay;
  varying vec3 vDir;
  float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y); }
  float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.02 + 11.3; a *= 0.5; } return s; }
  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    vec3 sky = mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.55));
    float cs = max(dot(d, normalize(uSun)), 0.0);
    sky += uSunCol * (pow(cs, 600.0) * 0.6 + pow(cs, 24.0) * 0.18 + pow(cs, 4.0) * 0.06) * (1.0 - 0.6 * uCover);
    if (h > 0.0) {
      vec2 uv = d.xz / (h + 0.06) * 0.9 + vec2(uTime * 0.004, uTime * 0.0015);
      float n = fbm(uv * 1.3);
      float cov = mix(0.58, 0.36, uCover);
      float cl = smoothstep(cov, cov + 0.22, n) * smoothstep(0.0, 0.12, h);
      float n2 = fbm(uv * 1.3 + normalize(uSun.xz + 1e-4) * 0.08);
      float lit = 0.8 + 0.35 * pow(cs, 3.0) - 0.35 * smoothstep(cov, cov + 0.4, n2);
      sky = mix(sky, mix(vec3(0.96, 0.96, 0.98), vec3(0.62, 0.65, 0.7), uCover) * lit * uDay, cl * 0.92);
    }
    sky = mix(sky, uHorizon, smoothstep(0.06, -0.02, h));
    gl_FragColor = vec4(sky, 1.0);
    #include <colorspace_fragment>
  }`;

/** Sky colours for a recorded weather (utils/weather.js recordedWeather). */
export function skyFor(w) {
  return {
    horizon: w.fog ? '#c8ccd0' : w.dust ? '#cdbb9c' : w.overcast ? '#aab2ba' : w.snow ? '#d2dbe4' : '#bccbdc',
    zenith: w.fog ? '#9ea6ae' : w.overcast ? '#7d8894' : w.dust ? '#8f9cab' : '#3d6db3',
    cover: w.fog ? 0.9 : w.rain ? 0.85 : w.overcast ? 0.7 : 0.15,
    sunColor: w.overcast || w.fog ? '#d9dde2' : '#fff1dc',
  };
}

/** Sky dome mesh (radius in scene units). Keep it centred on the camera; time is a shared { value }. */
export function createSkyDome({ weather, light = null, sun = new THREE.Vector3(-0.45, 0.6, -0.35), time = { value: 0 }, radius = 50 }) {
  const c = skyFor(weather);
  if (light) { c.horizon = light.horizon; c.sunColor = `#${light.sun.getHexString()}`; }
  if (light?.night) { c.zenith = '#050914'; c.cover = 0.05; }
  const mat = new THREE.ShaderMaterial({
    vertexShader: skyVert, fragmentShader: skyFrag, side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uSun: { value: sun.clone().normalize() }, uSunCol: { value: new THREE.Color(c.sunColor) },
      uHorizon: { value: new THREE.Color(c.horizon) }, uZenith: { value: new THREE.Color(c.zenith) },
      uCover: { value: c.cover }, uDay: { value: light?.night ? 0.12 : 1 }, uTime: time,
    },
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 24), mat);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  mesh.raycast = () => null;
  return mesh;
}
