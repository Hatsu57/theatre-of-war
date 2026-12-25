// Grass for the Ground View: real geometric blades, instanced in clumps.
//
// Placement is anchored to the world, not to the camera: the ground is divided into 4 m cells and
// each cell's clumps come from a seeded generator, so the same blades are always in the same place
// and nothing pops as you walk. Density falls off with distance (the first n clumps of each cell are
// drawn) and far clumps get wider blades so the field stays filled without sub-pixel shimmer.
// Blades bend in a gusting wind, are lit with wrap and back-light translucency, receive tree shadows,
// and sink into the ground at the edge of the radius.
// Every blade grows out of the colour of the ground it stands on (terrain.js, groundTint), and only
// where that ground carries turf. No blade is drawn narrower than a pixel: a blade thinner than that
// is drawn one pixel wide and as much paler towards the ground as it would have covered less of it,
// so a meadow far off is a soft sward and not a sprinkling of dark dots, at any picture size.
import * as THREE from 'three';
import { frameHeight } from '../../render/gfx.js';
import { shadowVertPars, shadowVert, shadowFragPars, litUniforms } from './shadowGlsl.js';

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
}

/**
 * One clump: `blades` curved, tapered, twisting blades with `segs` segments, plus `stems` flowering
 * stems with a seed head (meadow grasses in summer). uv.y = height fraction; aPart: 0 blade,
 * 1 stem, 2 seed head. `wMul` widens the blades for the distant, sparser levels of detail.
 */
function clumpGeometry(blades, segs, seed, { stems = 0, wMul = 1, spread = 0.34, low = 0 } = {}) {
  const r = rng(seed);
  const pos = [], uv = [], nrm = [], idx = [], bl = [], part = [], half = []; // half: signed half width
  const ribbon = (bx, bz, yaw, h, w, bend, twist, droop, kind, pt, n, taper) => {
    const fx = Math.cos(yaw), fz = Math.sin(yaw);
    const base = pos.length / 3;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const width = taper(t, w);
      // Arc: the blade leans out and (for droopers) bends over near the tip.
      const off = bend * t * t + droop * Math.pow(t, 3);
      const cx = bx + fx * off, cz = bz + fz * off;
      const cy = h * t * (1 - 0.18 * t * bend) - droop * 0.55 * Math.pow(t, 4);
      const ang = yaw + twist * t; // blades twist slightly along their length
      const sx = -Math.sin(ang), sz = Math.cos(ang);
      if (i === n && taper === tipTaper) {
        pos.push(cx, cy, cz);
        uv.push(0.5, t); bl.push(kind); part.push(pt); half.push(0);
        nrm.push(Math.cos(ang) * 0.6, 0.8, Math.sin(ang) * 0.6);
      } else {
        pos.push(cx - sx * width, cy, cz - sz * width, cx + sx * width, cy, cz + sz * width);
        uv.push(0, t, 1, t); bl.push(kind, kind); part.push(pt, pt); half.push(-width, width);
        const nx = Math.cos(ang) * 0.6, nz = Math.sin(ang) * 0.6;
        nrm.push(nx, 0.8, nz, nx, 0.8, nz);
      }
    }
    for (let i = 0; i < n; i++) {
      const p = base + i * 2;
      if (i === n - 1 && taper === tipTaper) idx.push(p, p + 1, p + 2);
      else idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2);
    }
  };
  const tipTaper = (t, w) => w * (1 - Math.pow(t, 1.4)) + 0.0008;
  const stemTaper = (t, w) => w;
  for (let b = 0; b < blades; b++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * spread;
    // Two storeys, as in any pasture: a dense undergrowth of short leaves and the taller blades above it.
    const under = b < blades * low;
    const h = under ? 0.16 + r() * 0.26 : 0.4 + r() * 0.62;
    const w = (0.0032 + r() * 0.0038) * wMul * (under ? 1.25 : 1);
    const kind = r();
    const drooper = r() < 0.3;
    const out = r() * Math.PI * 2, yaw = r() < 0.55 ? a + (out - Math.PI) * 0.35 : out; // most lean away from the middle of the tuft
    ribbon(Math.cos(a) * d, Math.sin(a) * d, yaw, h, w, (under ? 0.12 : 0.06) + r() * 0.24, (r() - 0.5) * 1.2,
      drooper ? 0.12 + r() * 0.22 : 0, kind, 0, under ? Math.max(1, segs - 2) : segs, tipTaper);
  }
  for (let k = 0; k < stems; k++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * spread * 0.6;
    const bx = Math.cos(a) * d, bz = Math.sin(a) * d, yaw = r() * Math.PI * 2;
    const h = 0.95 + r() * 0.5, kind = r(), lean = 0.04 + r() * 0.1;
    ribbon(bx, bz, yaw, h, 0.0019, lean, 0, 0, kind, 1, 4, stemTaper);
    // Seed head: a slim spike of crossed ribbons at the top of the stem.
    const fx = Math.cos(yaw), fz = Math.sin(yaw);
    const tx = bx + fx * lean * 0.82, tz = bz + fz * lean * 0.82, ty = h * (1 - 0.18 * lean) - 0.002;
    const sh = 0.07 + r() * 0.07;
    for (let c = 0; c < 2; c++) {
      const y2 = yaw + c * Math.PI / 2;
      const b0 = pos.length / 3;
      const sx = -Math.sin(y2), sz = Math.cos(y2);
      for (let i = 0; i <= 2; i++) {
        const t = i / 2, wd = 0.0032 * Math.sin(Math.PI * (0.15 + 0.7 * t)) + 0.0012;
        const cx = tx + fx * lean * 0.25 * t, cz = tz + fz * lean * 0.25 * t, cy = ty + sh * t;
        pos.push(cx - sx * wd, cy, cz - sz * wd, cx + sx * wd, cy, cz + sz * wd);
        uv.push(0, 0.92 + 0.08 * t, 1, 0.92 + 0.08 * t); bl.push(kind, kind); part.push(2, 2); half.push(-wd, wd);
        nrm.push(Math.cos(y2) * 0.6, 0.8, Math.sin(y2) * 0.6, Math.cos(y2) * 0.6, 0.8, Math.sin(y2) * 0.6);
      }
      for (let i = 0; i < 2; i++) { const p = b0 + i * 2; idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); }
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('aBlade', new THREE.Float32BufferAttribute(bl, 1));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  g.setAttribute('aHalf', new THREE.Float32BufferAttribute(half, 1));
  g.setIndex(idx);
  g.userData.tris = idx.length / 3;
  return g;
}

const vert = /* glsl */ `
  attribute vec4 aOffset;   // xyz position, w rotation
  attribute vec3 aScale;    // width, height, how thick the turf is here
  attribute vec3 aColor;    // the living blade
  attribute vec3 aGround;   // the ground under it, where there is no map of it
  attribute float aBlade;
  attribute float aPart;
  attribute float aHalf;
  uniform float uTime;
  uniform vec2 uRadius;     // fade start, end
  uniform vec2 uWind;
  uniform vec3 uCamLocal;   // eye in the grass's own frame (metres)
  uniform float uPix;       // height of the picture in pixels
  uniform sampler2D uTint;  // the ground from above (terrain.js, groundTint)
  uniform vec3 uTintBox;
  uniform float uTintOn;
  varying float vPart;
  varying vec3 vColor;
  varying vec3 vGround;
  varying float vT;
  varying float vU;
  varying float vBlade;
  varying float vCover;     // share of its pixel the blade really covers
  varying float vNear;      // 1 close by, 0 where the tufts run together
  varying float vOwn;       // how much of its own colour it keeps: none at the edge of the meadow
  varying vec3 vNormalW;
  varying vec3 vSideW;
  varying vec3 vWorld;
  #include <common>
  #include <fog_pars_vertex>
  ${shadowVertPars}
  void main() {
    float c = cos(aOffset.w), s = sin(aOffset.w);
    mat2 turn = mat2(c, -s, s, c);
    float dCam = length(aOffset.xz - uCamLocal.xz);
    float rise = 1.0 - smoothstep(36.0, 58.0, uCamLocal.y - aOffset.y); // seen from high above it lies down into the field
    float edge = (1.0 - smoothstep(uRadius.x, uRadius.y, dCam)) * rise;
    vOwn = (1.0 - smoothstep(uRadius.x * mix(0.3, 0.8, uTintOn), uRadius.y * 0.96, dCam)) * rise;
    // The ground here: its colour, and how much turf it carries.
    vec3 ground = aGround;
    float turf = aScale.z;
    if (uTintOn > 0.5) {
      vec4 g = texture2D(uTint, (aOffset.xz - uTintBox.xy) / (2.0 * uTintBox.z) + 0.5);
      ground = g.rgb * g.rgb; turf = g.a;
    }
    float pick = fract(aOffset.w * 7.77 + aOffset.x * 0.61);
    turf = smoothstep(0.03, 0.62, turf);
    float grow = smoothstep(pick * 0.6, pick * 0.6 + 0.3, turf) * (0.5 + 0.5 * turf);
    // The leaf without its width: that is set afterwards, on the picture.
    vec3 n = normal; n.xz = turn * n.xz;
    vec2 across = normalize(vec2(-n.z, n.x) + 1e-5);
    vec3 p = position;
    p.xz = turn * p.xz - across * aHalf;
    p.xz *= aScale.x * (0.6 + 0.4 * grow);
    // (far off the tufts are only the nap of the field: lower, so that none stands out against the next field)
    p.y *= aScale.y * edge * grow * (1.0 - 0.55 * smoothstep(18.0, 55.0, dCam));
    float t = uv.y;
    // Wind: a slow gust field travelling across the meadow plus per-blade flutter.
    float gust = sin(dot(aOffset.xz, uWind) * 0.09 - uTime * 1.6) * 0.5 + 0.5;
    gust = 0.35 + 0.65 * gust * gust;
    float flutter = sin(uTime * 4.1 + aOffset.x * 3.7 + aOffset.z * 2.3 + position.x * 20.0) * 0.08;
    vec2 wdir = normalize(uWind);
    float bendAmt = (gust * 0.36 * length(uWind) + flutter) * t * t * aScale.y * grow;
    p.xz += wdir * bendAmt;
    p.y -= bendAmt * bendAmt * 0.6;
    // Width: never less than a pixel. Far blades also turn their flat side to the eye, as a tuft of many leaves does.
    vec3 toEye = uCamLocal - (aOffset.xyz + p);
    float dEye = length(toEye), pixel = dEye / (projectionMatrix[1][1] * uPix); // half a pixel, in metres
    vec2 face = normalize(vec2(-toEye.z, toEye.x) + 1e-5);
    face *= dot(face, across) < 0.0 ? -1.0 : 1.0;
    across = normalize(mix(across, face, 0.35 + 0.45 * smoothstep(8.0, 26.0, dCam)));
    float wide = abs(aHalf) * aScale.x, drawn = aHalf == 0.0 ? 0.0 : max(wide, pixel * 1.1);
    p.xz += across * sign(aHalf) * drawn * step(0.001, grow * edge);
    float px = (aHalf == 0.0 ? wide + 0.0011 : wide) / pixel; // its width in pixels
    vCover = min(1.0, 1.12 * px / (px + 0.9)); // (one a pixel wide falls across two of them, and half fills each)
    vNear = 1.0 - smoothstep(5.0, 30.0, dCam);
    vec4 worldPosition = modelMatrix * vec4(aOffset.xyz + p, 1.0);
    vNormalW = normalize(n);
    vSideW = normalize(vec3(-n.z, 0.0, n.x));
    vU = uv.x;
    // Each blade gets its own shade from its id and the clump's position.
    vBlade = fract(aBlade * 7.13 + aOffset.x * 0.37 + aOffset.z * 0.53);
    vec3 transformedNormal = (viewMatrix * vec4(vNormalW, 0.0)).xyz;
    // The living colour, brought to the brightness of the ground it stands on: a pasture is one surface.
    const vec3 LUM = vec3(0.2126, 0.7152, 0.0722);
    float lg = max(dot(ground, LUM), 0.012);
    vColor = aColor * mix(1.0, lg / max(dot(aColor, LUM), 0.01), 0.72);
    vGround = ground;
    vPart = aPart;
    vT = t;
    vWorld = worldPosition.xyz;
    vec4 mvPosition = viewMatrix * worldPosition;
    gl_Position = projectionMatrix * mvPosition;
    ${shadowVert}
    #include <fog_vertex>
  }
`;

const frag = /* glsl */ `
  uniform vec3 uSun;
  uniform vec3 uSunCol;
  uniform vec3 uSky;
  uniform float uSunI;
  uniform float uSnow;
  uniform float uDry;
  uniform vec2 uLit;        // sunlight and skylight on level ground, as the ground's own shader has them
  varying float vPart;
  varying vec3 vColor;
  varying vec3 vGround;
  varying float vT;
  varying float vU;
  varying float vBlade;
  varying float vCover;
  varying float vNear;
  varying float vOwn;
  varying vec3 vNormalW;
  varying vec3 vSideW;
  varying vec3 vWorld;
  #include <common>
  #include <fog_pars_fragment>
  ${shadowFragPars}
  void main() {
    vec3 L = normalize(uSun);
    vec3 V = normalize(cameraPosition - vWorld);
    vec3 N = normalize(vNormalW);
    if (!gl_FrontFacing) N.xz = -N.xz;
    // A blade is folded along its midrib: tilt the normal across the width.
    N = normalize(N + vSideW * (vU - 0.5) * 1.2);
    N = normalize(mix(vec3(0.0, 1.0, 0.0), N, 0.12 + 0.6 * vNear));
    float shadow = getShadowMask() * towCloud(vWorld);
    // Pasture is a mix of blade shades: mostly living green, some yellow-green, and dead straw
    // that becomes common in dry summers.
    vec3 c = vColor;
    float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float dead = step(1.0 - (0.10 + 0.3 * uDry), vBlade);
    float yel = smoothstep(0.45, 0.85, vBlade) * (1.0 - dead);
    c = mix(vec3(lum), c, 0.8);
    c = mix(c, c * vec3(1.28, 1.1, 0.72), yel);
    c = mix(c, vec3(1.32, 1.06, 0.56) * lum * (0.95 + 0.45 * fract(vBlade * 13.1)), dead);
    c *= 0.9 + 0.22 * fract(vBlade * 5.7);
    // Tips a little yellower, and dry at the very end.
    c *= mix(vec3(0.92, 0.95, 0.9), vec3(1.06, 1.04, 0.9), vT);
    c = mix(c, vec3(1.45, 1.2, 0.66) * lum, smoothstep(0.8, 1.0, vT) * (0.25 + 0.5 * uDry) * (1.0 - dead));
    // Flowering stems: straw-green culms and buff / purplish seed heads.
    vec3 culm = mix(vec3(1.05, 1.1, 0.5), vec3(1.4, 1.25, 0.75), uDry * 0.7 + 0.3 * vT) * lum * 1.1;
    vec3 head = mix(vec3(1.35, 1.15, 0.7), vec3(1.2, 0.95, 0.9), step(0.6, vBlade)) * lum * (0.95 + 0.4 * fract(vBlade * 5.3));
    c = mix(c, culm, step(0.5, vPart) * (1.0 - step(1.5, vPart)));
    c = mix(c, head, step(1.5, vPart));
    // Rooted in the ground's own colour; the further off, the more the tufts are simply the meadow.
    float own = mix(0.30 + 0.62 * smoothstep(0.0, 0.55, vT), 1.0, 0.0) * mix(0.42, 1.0, vNear) * vOwn;
    vec3 base = mix(vGround, c, own);
    base = mix(base, vec3(0.80, 0.83, 0.88), uSnow * smoothstep(0.4, 1.0, vT));
    // Shade among the stalks, light on the tips: close by only.
    float ao = mix(1.0, mix(0.60, 1.16, smoothstep(0.0, 0.7, vT)), 0.12 + 0.8 * vNear);
    float up = (max(L.y, 0.0) + 0.4) / 1.4;
    float lam = mix(1.0, clamp((dot(N, L) + 0.4) / 1.4, 0.0, 1.0) / up, 0.15 + 0.7 * vNear);
    float trans = pow(max(dot(-V, L), 0.0), 4.0) * vT * 0.8 * (1.0 - 0.7 * step(0.5, vPart)) * vNear;
    vec3 sun = uSunCol * uSunI * uLit.x * shadow;
    vec3 amb = uSky * vec3(0.9, 0.96, 1.1) * uLit.y;
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), 40.0) * 0.10 * vT * vNear * (1.0 - step(0.5, vPart)); // waxy sheen
    vec3 blade = base * ao * (amb * (0.85 + 0.25 * vT) + sun * (lam + trans)) + uSunCol * uSunI * spec * shadow;
    vec3 soil = vGround * (amb + sun);
    vec3 col = mix(soil, blade, vCover * (0.55 + 0.45 * vCover));
    gl_FragColor = vec4(col, 0.0); // alpha 0: grass (RenderPipeline.js, contact shade)
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

/** Satellite pixel → believable grass albedo (linear). */
function grassColor(rgb, rand, season) {
  const [r, g, b] = rgb;
  const l = (r + g + b) / 765;
  // Keep the imagery's hue but pull towards a living-grass reference so dark pixels are not black.
  const D = season.dormant || 0, ref = season.dry ? [0.27, 0.24, 0.12] : [0.105 + 0.095 * D, 0.14 + 0.025 * D, 0.05 + 0.025 * D]; // winter sward: olive and straw
  // (its hue only, at the living leaf's brightness: pale dry ground in the picture must not outweigh the leaf)
  const k = (season.like ?? 0.45) - 0.2 * (season.fresh || 0), lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const raw = [Math.pow(r / 255, 2.2) * 1.9, Math.pow(g / 255, 2.2) * 1.8, Math.pow(b / 255, 2.2) * 1.8], even = Math.pow(lum(ref) / Math.max(lum(raw), 0.01), 0.75), sat = raw.map((c) => c * even);
  const v = 0.85 + rand() * 0.35;
  const dry = rand() < (season.dry ? 0.35 : 0.08 + 0.3 * D) ? 1 : 0;
  const out = [0, 1, 2].map((i) => (ref[i] * (1 - k) + sat[i] * k) * v);
  if (dry) { out[0] *= 1.45; out[1] *= 1.12; out[2] *= 0.8; }
  if (l > 0.45) { out[0] *= 1.2; out[1] *= 1.05; }
  // Shadow in the imagery is bluish; living grass is not: keep the hue between olive and leaf green.
  out[2] = Math.min(out[2], out[1] * 0.4);
  out[0] = Math.max(out[0], out[1] * 0.66);
  return out;
}

/**
 * Builds the grass system. Returns { mesh, update(camera), dispose() }.
 * `classify(rgb)` gives 'grass' | 'forest' | 'bare' | 'built' | 'water'. tint: terrain.js groundTint, or null.
 */
export function createGrass({ g, isMobile, time, light, classify, season, range = 78, wind = 0.3, tint = null }) {
  const CELL = 4;
  const R = isMobile ? Math.min(range, 42) : range;
  const MAXK = isMobile ? 44 : tint ? 132 : 96; // clump sites per cell (4 m × 4 m)
  const flowering = !light.snow && (season.month ?? 6) >= 5 && (season.month ?? 6) <= 8;
  // Three levels of detail. Near: full tufts with twisting, drooping blades and (May to August)
  // flowering stems. Middle: fewer, wider blades. Far: a few broad single-triangle blades, which is
  // all a pixel can show at that range. This draws roughly a sixth of the triangles of one fixed
  // tuft everywhere, with more detail where you can see it.
  const N0 = isMobile ? 8 : 13, N1 = isMobile ? 22 : 36;
  const lods = [
    { geo: clumpGeometry(isMobile ? 24 : 44, isMobile ? 3 : 4, 99, { stems: flowering ? 3 : 0, low: 0.5 }), cap: isMobile ? 2500 : 8000 },
    { geo: clumpGeometry(isMobile ? 9 : 15, 3, 77, { wMul: 1.6, stems: flowering && !isMobile ? 1 : 0, low: 0.45 }), cap: isMobile ? 5000 : 20000 },
    { geo: clumpGeometry(6, 1, 55, { wMul: 2.8, spread: 0.42, low: 0.34 }), cap: isMobile ? 9000 : 70000 },
  ];
  const mat = new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: frag, side: THREE.DoubleSide, lights: true, fog: true,
    uniforms: litUniforms({
      uPix: frameHeight, uTint: tint ? tint.map : { value: null }, uTintBox: tint ? tint.box : { value: new THREE.Vector3(0, 0, 1) }, uTintOn: tint ? tint.on : { value: 0 },
      // (the board's ground is lit by the scene's lamps, the Ground View's by its own shader: terrain.js)
      uLit: { value: tint ? new THREE.Vector2((0.8 * light.sun.y) / Math.max(light.sun.y, 0.4), 0.744) : new THREE.Vector2(0.46, 0.75) },
      uTime: time, uRadius: { value: new THREE.Vector2(R * 0.72, R) }, uWind: { value: new THREE.Vector2(0.8, 0.45).multiplyScalar(0.6 + wind * 1.2) }, uCamLocal: { value: new THREE.Vector3() },
      uSun: { value: light.sun }, uSunCol: { value: new THREE.Color(light.sunColor) }, uSky: { value: new THREE.Color(light.sky) },
      uSunI: { value: light.sunI }, uSnow: { value: light.snow }, uDry: { value: season.dry ? 1 : 0.7 * (season.dormant || 0) },
    }),
  });
  const group = new THREE.Group();
  for (const L of lods) {
    const { geo, cap } = L;
    L.aOffset = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
    L.aScale = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage);
    L.aColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aOffset', L.aOffset);
    geo.setAttribute('aScale', L.aScale);
    geo.setAttribute('aColor', L.aColor);
    L.aGround = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aGround', L.aGround);
    geo.instanceCount = 0;
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.raycast = () => null;
    group.add(mesh);
  }
  // Cells around the camera, nearest first, so each level's cap trims its far edge.
  const ring = [];
  const rc = Math.ceil(R / CELL) + 1;
  for (let r = -rc; r <= rc; r++) for (let c = -rc; c <= rc; c++) ring.push([c, r, Math.hypot(c, r) * CELL]);
  ring.sort((a, b) => a[2] - b[2]);

  const cache = new Map();
  const W = 14; // numbers per site: x y z turn, width, height, blade colour, chance, ground colour, which try
  const cellData = (cx, cz, want = MAXK) => {
    const key = cx * 100003 + cz;
    let d = cache.get(key);
    if (!d) {
      const kind = classify(g.colorAt(cx * CELL + CELL / 2, cz * CELL + CELL / 2));
      const dens = Math.abs(cx * CELL) >= g.hiHalf || Math.abs(cz * CELL) >= g.hiHalf ? 0 : kind === 'grass' ? 1 : kind === 'forest' ? 0.35 : kind === 'bare' ? (tint ? 0.5 : 0.25) : 0;
      d = { kind, dens, rand: rng((cx * 73856093) ^ (cz * 19349663) ^ 0x5bd1e995), arr: null, n: 0, tried: dens > 0 ? 0 : MAXK };
      if (cache.size > 9000) cache.delete(cache.keys().next().value);
      cache.set(key, d);
    }
    if (d.tried < want) { // (a cell far off needs only its first few sites; the rest is worked out when the eye comes nearer)
      const { rand, dens, kind } = d, x0 = cx * CELL, z0 = cz * CELL;
      let n = d.n;
      const room = want > MAXK / 3 ? MAXK : Math.ceil(MAXK / 3), arr = d.arr && d.arr.length >= room * W ? d.arr : new Float32Array(room * W);
      if (d.arr && arr !== d.arr) arr.set(d.arr);
      for (let i = d.tried; i < want; i++) {
        const x = x0 + rand() * CELL, z = z0 + rand() * CELL;
        if (rand() > dens) { rand(); continue; }
        if (g.elevation(x, z) < 0.6 || g.landUse?.(x, z) === 1) continue;
        if (g.bare) { const b = g.bare(x, z); if (b > 0 && ((x * 7.31 + z * 3.77) % 1 + 1) % 1 < b) continue; }
        const rgb = g.colorAt(x, z);
        if (classify(rgb) === 'water') continue;
        const c = grassColor(rgb, rand, season);
        const short = kind === 'bare' ? (tint ? 0.8 : 0.55) : kind === 'forest' ? 0.7 : 1;
        arr.set([x, g.height(x, z) - 0.04, z, rand() * 6.283, 0.8 + rand() * 0.5, (tint ? 0.36 + rand() * 0.36 : 0.3 + rand() * 0.32) * short, c[0], c[1], c[2], rand(), 0, 0, 0, i], n * W);
        if (g.shadeAt) arr.set(g.shadeAt(rgb), n * W + 10); else for (let q = 0; q < 3; q++) arr[n * W + 10 + q] = Math.pow(rgb[q] / 255, 2.2);
        n++;
      }
      d.arr = arr; d.n = n; d.tried = want;
    }
    return d;
  };

  // Share of a cell's clump sites drawn at a distance: all of them near, thinning beyond 10 m.
  const keep = (dist) => (dist < 10 ? 1 : Math.max(0.1, Math.pow(10 / dist, 1.1))), tries = (dist) => Math.ceil(MAXK * keep(dist));
  const last = new THREE.Vector2(1e9, 1e9), dir = new THREE.Vector3(), was = new THREE.Vector3(); let warm = 0;
  /**
   * `camera`: anything with a position in the grass's own frame (the camera itself in the Ground View).
   * view (view.js): when given, only the grass in the picture is drawn, with a margin that covers a small turn.
   */
  function update(camera, view = null) {
    const cx = camera.position.x, cz = camera.position.z;
    mat.uniforms.uCamLocal.value.copy(camera.position);
    const above = camera.position.y - g.height(cx, cz);
    group.visible = above < 60;
    if (!group.visible) return;
    const ccx = Math.floor(cx / CELL), ccz = Math.floor(cz / CELL), moved = Math.hypot(cx - last.x, cz - last.y);
    if (view) camera.getWorldDirection(dir);
    if (moved < (view ? 1.2 : 2.5) && (!view || dir.dot(was) > 0.9985)) {
      // Nothing to change: use the time to prepare the grass that is out of view, so that it is there at once on turning.
      if (view && warm < ring.length) { const t0 = performance.now(); while (warm < ring.length && performance.now() - t0 < 1.2) { const q = ring[warm++]; if (q[2] < R + CELL) cellData(ccx + q[0], ccz + q[1], tries(Math.max(0, q[2] - 6))); } }
      return;
    }
    if (moved > 1.2) warm = 0;
    last.set(cx, cz); was.copy(dir);
    const cnt = [0, 0, 0];
    const put = (li, a, b, dist, widen) => {
      const L = lods[li];
      const n = cnt[li];
      if (n >= L.cap) return;
      const o = L.aOffset.array, s = L.aScale.array, col = L.aColor.array, gr = L.aGround.array;
      o[n * 4] = a[b]; o[n * 4 + 1] = a[b + 1]; o[n * 4 + 2] = a[b + 2]; o[n * 4 + 3] = a[b + 3];
      s[n * 3] = a[b + 4] * widen; s[n * 3 + 1] = a[b + 5]; s[n * 3 + 2] = 1;
      col[n * 3] = a[b + 6]; col[n * 3 + 1] = a[b + 7]; col[n * 3 + 2] = a[b + 8];
      gr[n * 3] = a[b + 10]; gr[n * 3 + 1] = a[b + 11]; gr[n * 3 + 2] = a[b + 12];
      cnt[li] = n + 1;
    };
    for (let k = 0; k < ring.length; k++) {
      const c = ccx + ring[k][0], r = ccz + ring[k][1];
      const mx = c * CELL + CELL / 2 - cx, mz = r * CELL + CELL / 2 - cz;
      const cd = Math.hypot(mx, mz);
      if (cd > R + CELL) continue;
      if (view && cd > 7 && !view.sees(cx + mx, g.height(cx + mx, cz + mz), cz + mz, 3.4 + cd * 0.075)) continue;
      const d = cellData(c, r, tries(Math.max(0, cd - 3)));
      if (!d.n) continue;
      const a = d.arr;
      if (cd > N1 + 8) {
        // Far: the first share of the sites, all at the coarsest level.
        const m = tries(cd);
        const widen = 1 + (cd - N1) / 45;
        for (let i = 0; i < d.n && a[i * W + 13] < m; i++) put(2, a, i * W, cd, widen);
        continue;
      }
      // Near and middle: per clump, with a dithered band between levels so there is no hard ring.
      for (let i = 0; i < d.n; i++) {
        const b = i * W;
        const dist = Math.hypot(a[b] - cx, a[b + 2] - cz);
        const h = a[b + 9];
        if (a[b + 13] >= tries(dist)) continue;
        const li = dist < N0 - 3 + 6 * h ? 0 : dist < N1 - 5 + 10 * h ? 1 : 2;
        put(li, a, b, dist, li === 0 ? 1 : 1 + Math.max(0, dist - 14) / 45);
      }
    }
    lods.forEach((L, i) => {
      L.geo.instanceCount = cnt[i];
      for (const at of [L.aOffset, L.aScale, L.aColor, L.aGround]) { at.clearUpdateRanges(); at.addUpdateRange(0, cnt[i] * at.itemSize); at.needsUpdate = true; }
    });
    if (import.meta.env?.DEV) window.__grass = { counts: cnt, tris: lods.map((L, i) => cnt[i] * L.geo.userData.tris) };
  }

  return {
    mesh: group, update,
    setQuality() {},
    dispose() { lods.forEach((L) => L.geo.dispose()); mat.dispose(); cache.clear(); },
  };
}

/** Colour class of a ground pixel (0–255 RGB): 'water' | 'forest' | 'built' | 'grass' | 'bare'. */
export function classifyRgb(rgb) {
  const [r, g, b] = rgb;
  const mx = Math.max(r, g, b);
  if (b > g + 4 && b > r) return 'water';
  if (mx < 64 && g >= r - 3 && g >= b - 2 && r + g + b > 30) return 'forest';
  const s = mx - Math.min(r, g, b);
  if (s < 14 && mx > 95) return 'built';
  return g >= r - 4 ? 'grass' : 'bare';
}
