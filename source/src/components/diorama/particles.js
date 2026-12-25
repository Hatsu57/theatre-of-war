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
    vAlpha = aAlpha;
    vColor = aColor;
  }
`;
const FRAG = /* glsl */ `
  varying float vAlpha;
  varying vec3 vColor;
  varying vec2 vRnd;
  varying float vAge;
  uniform float uSoft;
  uniform float uPuff;
  uniform vec3 uLit;
  float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
  // How thick the cloud is at p: a leaning oval whose edge is pushed in and out by its own billows,
  // and which wears away into wisps as it ages.
  float cloud(vec2 p, float c, float s, float fine) {
    vec2 t = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
    vec2 q = t * vec2(1.5, 2.1) + vRnd.y;
    q += (vec2(vn(q * 1.3 + 11.0), vn(q * 1.3 + 23.0)) - 0.5) * 0.75 + vAge * 0.6;
    float n = vn(q) * 0.56 + vn(q * 2.17 + 7.1) * 0.3 + (fine > 0.5 ? vn(q * 4.6 + 3.7) * 0.14 : 0.07), e = length(t * vec2(1.0, 1.35 + 0.35 * fract(vRnd.y)));
    return smoothstep(0.0, 1.15, (n - 0.3 - 0.2 * vAge) * 1.7 + 0.62 - e * 0.85) * (1.0 - smoothstep(0.55, 1.0, length(p)));
  }
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = dot(p, p);
    if (r > 1.0) discard;
    float a = vAlpha * pow(1.0 - r, uSoft);
    float lit = 1.0;
    if (uPuff > 0.5) {
      // Smoke, with light from above: thick below a thick part is in shade.
      float c = cos(vRnd.x), s = sin(vRnd.x), d = cloud(p, c, s, 1.0), u = cloud(p + vec2(0.12, -0.3), c, s, 0.0);
      a = vAlpha * d;
      lit = clamp(1.06 - 0.62 * u + 0.35 * (d - u) - 0.1 * vAge - 0.14 * p.y + 0.12 * (fract(vRnd.y * 7.0) - 0.5), 0.5, 1.1);
    }
    // Colours here are linear light: white smoke is held back so its shading is not washed out.
    float w = uPuff * smoothstep(0.4, 0.95, dot(vColor, vec3(0.333)));
    gl_FragColor = vec4(vColor * (1.0 - 0.4 * w) * lit * uLit, a);
  }
`;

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
      uniforms: { uScale: { value: 400 }, uSoft: { value: additive ? 2.0 : 1.4 }, uPuff: { value: additive ? 0 : 1 }, uLit: { value: new THREE.Color(1, 1, 1) } },
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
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
