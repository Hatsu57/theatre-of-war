// CPU particle pool rendered as soft point sprites. Two pools are used by the diorama:
// one with normal blending (smoke, dust, spray, dirt) and one additive (muzzle flashes, sparks, fire).
import * as THREE from 'three';

const VERT = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute vec3 aColor;
  attribute float aSeed;
  attribute float aAge;
  uniform float uScale;
  varying float vAlpha;
  varying vec3 vColor;
  varying vec2 vRnd;
  varying float vAge;
  varying float vLod;
  void main() {
    vAge = aAge;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    // A cloud is a ball, not a card: it is tested against the scene at its near side, so the ground
    // and the men in it do not slice it along a straight line.
    vec4 nr = projectionMatrix * vec4(mv.xy, min(mv.z + aSize * 0.5, -0.02), 1.0);
    gl_Position.z = nr.z / nr.w * gl_Position.w;
    vRnd = vec2(aSeed * 6.2832, aSeed * 57.0);
    gl_PointSize = aSize * uScale / max(0.05, -mv.z);
    vLod = clamp(log2(91.0 / max(gl_PointSize, 1.0)), 0.0, 5.0);
    // A puff that would fill the whole view thins out as it comes to the eye.
    vAlpha = aAlpha * smoothstep(0.3, 1.0, -mv.z / max(aSize, 0.0001));
    if (vAlpha < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; }
    vColor = aColor;
  }
`;
const FRAG = /* glsl */ `
  varying float vAlpha;
  varying vec3 vColor;
  varying vec2 vRnd;
  varying float vAge;
  varying float vLod;
  uniform float uSoft;
  uniform float uPuff;
  uniform vec3 uLit;
  uniform sampler2D uBillow;
  /** The billows of cloud number k at p (puffSheet below); the picture holds how thick it is before age wears it away. */
  float billow(vec2 p, float k) { vec2 c = vec2(mod(k, 4.0), floor(k / 4.0)); return textureLod(uBillow, (c + clamp(p / 2.8 + 0.5, 0.01, 0.99)) / 4.0, vLod).r * 3.0 - 1.2; }
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = dot(p, p);
    if (r > 1.0) discard;
    float a = vAlpha * pow(1.0 - r, uSoft);
    float lit = 1.0;
    if (uPuff > 0.5) {
      // Smoke, with light from above: thick below a thick part is in shade.
      // As it ages it turns from one shape into another.
      vec2 m = vec2(fract(vRnd.y * 3.0) > 0.5 ? -p.x : p.x, p.y), up = vec2(0.12, -0.3);
      float k0 = mod(floor(vRnd.y), 16.0), k1 = mod(k0 + 5.0, 16.0), wear = 0.34 * vAge;
      float d = smoothstep(0.0, 1.15, mix(billow(m, k0), billow(m, k1), vAge) - wear) * (1.0 - smoothstep(0.55, 1.0, sqrt(r)));
      float u = smoothstep(0.0, 1.15, mix(billow(m + up, k0), billow(m + up, k1), vAge) - wear) * (1.0 - smoothstep(0.55, 1.0, length(p + up)));
      a = vAlpha * d;
      lit = clamp(1.06 - 0.62 * u + 0.35 * (d - u) - 0.1 * vAge - 0.14 * p.y + 0.12 * (fract(vRnd.y * 7.0) - 0.5), 0.5, 1.1);
    }
    if (a < 0.003) discard;
    // Colours here are linear light: white smoke is held back so its shading is not washed out.
    float w = uPuff * smoothstep(0.4, 0.95, dot(vColor, vec3(0.333)));
    gl_FragColor = vec4(vColor * (1.0 - 0.4 * w) * lit * uLit, a);
  }
`;

let sheet = null;
/** Sixteen clouds, drawn once: a leaning oval each, whose edge is pushed in and out by its own billows. */
function puffSheet() {
  if (sheet) return sheet;
  const N = 128, W = N * 4, D = new Uint8Array(W * W), fr = (v) => v - Math.floor(v);
  const G = new Float32Array(256 * 256).map((_, i) => fr(Math.sin(i * 12.9898 + 78.233) * 43758.5453));
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const a = i & 255, b = (i + 1) & 255, c = (j & 255) << 8, d = ((j + 1) & 255) << 8; return (G[a + c] * (1 - f) + G[b + c] * f) * (1 - g) + (G[a + d] * (1 - f) + G[b + d] * f) * g; };
  for (let k = 0; k < 16; k++) {
    const an = k * 2.39996, c = Math.cos(an), s = Math.sin(an), o = 17.3 * k + 3, w = 1.35 + 0.35 * fr(k * 0.618);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const px = ((x + 0.5) / N - 0.5) * 2.8, py = ((y + 0.5) / N - 0.5) * 2.8, tx = c * px - s * py, ty = s * px + c * py; let qx = tx * 1.5 + o, qy = ty * 2.1 + o;
      const ax = vn(qx * 1.3 + 11, qy * 1.3 + 11), ay = vn(qx * 1.3 + 23, qy * 1.3 + 23); qx += (ax - 0.5) * 0.75; qy += (ay - 0.5) * 0.75;
      const n = vn(qx, qy) * 0.56 + vn(qx * 2.17 + 7.1, qy * 2.17 + 7.1) * 0.3 + vn(qx * 4.6 + 3.7, qy * 4.6 + 3.7) * 0.14, h = (n - 0.3) * 1.7 + 0.62 - Math.hypot(tx, ty * w) * 0.85;
      D[((k >> 2) * N + y) * W + (k & 3) * N + x] = Math.max(0, Math.min(255, ((h + 1.2) / 3) * 255));
    }
  }
  sheet = new THREE.DataTexture(D, W, W, THREE.RedFormat, THREE.UnsignedByteType); sheet.unpackAlignment = 1; sheet.minFilter = THREE.LinearMipmapLinearFilter; sheet.magFilter = THREE.LinearFilter; sheet.generateMipmaps = true; sheet.needsUpdate = true;
  return sheet;
}

export class ParticlePool {
  constructor(capacity, additive = false) {
    this.cap = capacity;
    this.n = 0;
    this.density = 1;
    this.pos = new Float32Array(capacity * 3);
    this.vel = new Float32Array(capacity * 3);
    this.col = new Float32Array(capacity * 3);
    this.size = new Float32Array(capacity);
    this.alpha = new Float32Array(capacity);
    this.seed = new Float32Array(capacity).map(() => Math.random());
    this.life = new Float32Array(capacity);
    this.age = new Float32Array(capacity);
    this.wind = [0, 0];
    this.max = new Float32Array(capacity);
    this.grow = new Float32Array(capacity);
    this.a0 = new Float32Array(capacity);
    this.grav = new Float32Array(capacity);
    this.drag = new Float32Array(capacity);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSeed', new THREE.BufferAttribute(this.seed, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAge', new THREE.BufferAttribute(this.age, 1).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, 0);
    this.geometry = g;
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uScale: { value: 400 }, uSoft: { value: additive ? 2.0 : 1.4 }, uPuff: { value: additive ? 0 : 1 }, uBillow: { value: puffSheet() }, uLit: { value: new THREE.Color(1, 1, 1) } },
      transparent: true,
      depthWrite: false,
      // Alpha in the picture says how much contact shade a thing takes (RenderPipeline.js): what is seen through smoke takes less.
      blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: additive ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: additive ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
    });
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 6 : 5;
  }

  /** Add one particle. size and grow are in world units (diameter, per second). */
  spawn(x, y, z, { vx = 0, vy = 0, vz = 0, color = [1, 1, 1], size = 0.02, grow = 0, life = 1, alpha = 0.8, gravity = 0, drag = 0.5 }) {
    // Effects quality: below 1, a share of the spawns is skipped.
    if (this.density < 1 && Math.random() > this.density) return;
    let i = this.n;
    if (i >= this.cap) {
      // Replace the oldest-looking particle (largest life fraction).
      let best = 0, bi = 0;
      for (let k = 0; k < this.cap; k += 7) { const f = this.life[k] / this.max[k]; if (f > best) { best = f; bi = k; } }
      i = bi;
    } else this.n++;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.col[i * 3] = color[0]; this.col[i * 3 + 1] = color[1]; this.col[i * 3 + 2] = color[2];
    this.seed[i] = Math.random(); this.size[i] = size; this.grow[i] = grow; this.life[i] = 0; this.age[i] = 0; this.max[i] = life;
    this.a0[i] = alpha; this.alpha[i] = alpha; this.grav[i] = gravity; this.drag[i] = drag;
  }

  /** Integrate; groundFn(x, z) gives the surface height so falling debris lands. */
  update(dt, groundFn) {
    let i = 0;
    while (i < this.n) {
      this.life[i] += dt;
      const t = this.life[i] / this.max[i];
      if (t >= 1) {
        const last = this.n - 1;
        if (i !== last) this.copy(last, i);
        this.n--;
        continue;
      }
      const k = i * 3;
      const d = Math.max(0, 1 - this.drag[i] * dt);
      // Smoke comes to rest in the moving air, not on the spot; debris only slows.
      const wx = this.grav[i] > 0 ? 0 : this.wind[0], wz = this.grav[i] > 0 ? 0 : this.wind[1];
      this.vel[k] = wx + (this.vel[k] - wx) * d; this.vel[k + 2] = wz + (this.vel[k + 2] - wz) * d;
      this.age[i] = t;
      this.vel[k + 1] = this.vel[k + 1] * d - this.grav[i] * dt;
      this.pos[k] += this.vel[k] * dt;
      this.pos[k + 1] += this.vel[k + 1] * dt;
      this.pos[k + 2] += this.vel[k + 2] * dt;
      if (this.grav[i] > 0 && groundFn) {
        const gy = groundFn(this.pos[k], this.pos[k + 2]);
        if (this.pos[k + 1] < gy) { this.pos[k + 1] = gy; this.vel[k + 1] *= -0.25; this.vel[k] *= 0.5; this.vel[k + 2] *= 0.5; }
      }
      this.size[i] += this.grow[i] * dt * (this.grow[i] > 0 ? 1.7 * (1 - t) : 1); // swells fast, then hangs
      // Fade in quickly, fade out over the last 60% of life.
      this.alpha[i] = this.a0[i] * Math.min(1, t * 10) * (t < 0.4 ? 1 : 1 - (t - 0.4) / 0.6);
      i++;
    }
    const g = this.geometry;
    g.setDrawRange(0, this.n);
    for (const name of ['position', 'aColor', 'aSize', 'aAlpha', 'aSeed', 'aAge']) g.attributes[name].needsUpdate = true;
  }

  copy(from, to) {
    for (const arr of [this.pos, this.vel, this.col]) { arr[to * 3] = arr[from * 3]; arr[to * 3 + 1] = arr[from * 3 + 1]; arr[to * 3 + 2] = arr[from * 3 + 2]; }
    for (const arr of [this.size, this.alpha, this.seed, this.life, this.age, this.max, this.grow, this.a0, this.grav, this.drag]) arr[to] = arr[from];
  }

  clear() { this.n = 0; this.geometry.setDrawRange(0, 0); }

  dispose() { this.geometry.dispose(); this.material.dispose(); }
}
