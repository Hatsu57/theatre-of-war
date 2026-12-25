// Photo-scanned aerial detail for the replay board (Poly Haven aerial scans, CC0).
// The painted board keeps its colours (they encode the replay's terrain features); each pixel
// picks the scan that matches its colour (grass, bare ground, mud, sand, rock) and borrows its
// brightness variation and surface normals, at the scan's real-world size.
import * as THREE from 'three';

const PARS = /* glsl */ `
  uniform sampler2DArray tACol;
  uniform sampler2DArray tANH;
  uniform vec3 uAMean[5];
  uniform float uATile[5];  // board units covered by one repeat of each scan
  uniform float uAOn;
  uniform float uCrater;   // shell-hole density (Western Front, Stalingrad)
  uniform float uDune;     // wind-rippled sand (desert)
  uniform float uWetG;     // recorded rain / mud: darker, glossier ground, water in hollows
  uniform float uSnowG;
  varying vec3 vBW;
  varying float vBY;       // height on the board, before it is set in the world
  vec2 cHash2(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
  // Crater field: bowls with raised rims, from a jittered grid (board units). Returns height.
  float craterH(vec2 p) {
    float C = 0.032;
    vec2 g = floor(p / C);
    float h = 0.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 c = g + vec2(float(i), float(j));
      vec2 r = cHash2(c);
      // Shelling falls in patches, not an even carpet: a low-frequency mask thins whole areas out.
      vec2 cw = c * C;
      float pmask = 0.5 + 0.25 * sin(cw.x * 19.0 + sin(cw.y * 13.0) * 2.3) + 0.25 * sin(cw.y * 23.0 + sin(cw.x * 11.0) * 1.7);
      if (r.x > uCrater * smoothstep(0.3, 0.8, pmask) * 1.5) continue;
      vec2 ctr = (c + 0.2 + 0.6 * cHash2(c + 17.0)) * C;
      float rad = C * (0.12 + 0.5 * r.y * r.y);
      float d = length(p - ctr) / rad;
      if (d < 1.0) h = min(h, -(1.0 - d * d) * rad);
      h += 0.35 * rad * exp(-pow((d - 1.05) / 0.22, 2.0));
    }
    return h;
  }
  vec4 aTex(sampler2DArray t, vec2 uv, float l, float m) {
    vec2 uv2 = mat2(0.8, -0.6, 0.6, 0.8) * uv * 0.37 + 0.21;
    return mix(texture(t, vec3(uv, l)), texture(t, vec3(uv2, l)), m);
  }
  float veg_or_one(vec3 c) { return smoothstep(-0.01, 0.04, c.g - max(c.r, c.b)); }
  float aHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float aNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(aHash(i), aHash(i + vec2(1, 0)), f.x), mix(aHash(i + vec2(0, 1)), aHash(i + vec2(1, 1)), f.x), f.y);
  }
`;

/** Patches a MeshStandardMaterial. Returns the uniforms object (fill in with applyBoardDetail). */
export function boardDetailMaterial(mat) {
  const u = {
    tACol: { value: null }, tANH: { value: null },
    uAMean: { value: Array.from({ length: 5 }, () => new THREE.Vector3(0.2, 0.2, 0.2)) },
    uATile: { value: [0.01, 0.01, 0.01, 0.01, 0.01] }, uAOn: { value: 0 },
    uCrater: { value: 0 }, uDune: { value: 0 }, uWetG: { value: 0 }, uSnowG: { value: 0 },
  };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBW;\nvarying float vBY;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvBW = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvBY = transformed.y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${PARS}`)
      .replace('#include <map_fragment>', /* glsl */ `
        #include <map_fragment>
        vec3 aNW = vec3(0.0, 1.0, 0.0);
        float aK = 0.0;
        if (uAOn > 0.5) {
          vec3 bc = diffuseColor.rgb;
          float bl = dot(bc, vec3(0.2126, 0.7152, 0.0722));
          float veg = smoothstep(-0.01, 0.04, bc.g - max(bc.r, bc.b));
          float sandy = smoothstep(0.18, 0.32, bl) * smoothstep(0.0, 0.05, bc.r - bc.g) * (1.0 - veg);
          float grey = 1.0 - smoothstep(0.02, 0.07, abs(bc.r - bc.b) + abs(bc.g - bc.b));
          float water = smoothstep(0.02, 0.08, bc.b - max(bc.r, bc.g));
          float w[5];
          w[0] = veg;                               // aerial_grass_rock
          w[1] = (1.0 - veg) * (1.0 - sandy) * 0.6; // aerial_ground_rock
          w[2] = (1.0 - veg) * (1.0 - sandy) * smoothstep(0.16, 0.08, bl); // aerial_mud_1 (dark ground)
          w[3] = sandy;                             // aerial_sand
          w[4] = grey * (1.0 - veg) * 0.9;          // aerial_rocks_04
          int i1 = 0, i2 = 1;
          if (w[1] > w[0]) { i1 = 1; i2 = 0; }
          for (int i = 2; i < 5; i++) { if (w[i] > w[i1]) { i2 = i1; i1 = i; } else if (w[i] > w[i2]) { i2 = i; } }
          vec2 u1 = vBW.xz / uATile[i1], u2 = vBW.xz / uATile[i2];
          float m = smoothstep(0.3, 0.7, aNoise(vBW.xz / uATile[0] * 0.21));
          vec4 c1 = aTex(tACol, u1, float(i1), m), c2 = aTex(tACol, u2, float(i2), m);
          vec4 n1 = aTex(tANH, u1, float(i1), m), n2 = aTex(tANH, u2, float(i2), m);
          float ha = w[i1] + n1.b * 0.5, hb = w[i2] + n2.b * 0.5;
          float mx = max(ha, hb) - 0.15;
          float b1 = max(ha - mx, 0.0), b2 = max(hb - mx, 0.0);
          float t2 = b2 / max(b1 + b2, 1e-4);
          vec3 sc = mix(c1.rgb, c2.rgb, t2);
          vec3 mean = mix(uAMean[i1], uAMean[i2], t2);
          // Brightness variation of the scan, and half of its local hue shift, on the painted colour.
          float sl = dot(sc, vec3(0.2126, 0.7152, 0.0722)), ml = max(dot(mean, vec3(0.2126, 0.7152, 0.0722)), 0.01);
          vec3 hue = clamp((sc / max(sl, 0.005)) / (mean / ml), 0.6, 1.6);
          // Only show the scan when one repeat covers enough pixels to read as detail; smaller
          // than that it would only add a repeating grid.
          float fp = length(fwidth(u1));            // repeats per pixel
          float fineK = 1.0 - smoothstep(1.0 / 160.0, 1.0 / 40.0, fp);
          sl = mix(ml, sl, fineK); hue = mix(vec3(1.0), hue, fineK);
          aK = 1.0 - water;
          // Large-scale variation from the same scan at ~5x size, rotated: hides the repeat.
          // Field-scale variation (the scan stretched to ~0.4 of the board): soil and sward differences.
          vec2 um = mat2(0.6, 0.8, -0.8, 0.6) * vBW.xz / 0.9 + 0.5;
          float macro = dot(texture(tACol, vec3(um, float(i1))).rgb, vec3(0.2126, 0.7152, 0.0722)) / max(dot(uAMean[i1], vec3(0.2126, 0.7152, 0.0722)), 0.01);
          diffuseColor.rgb = mix(bc, bc * clamp(sl / ml, 0.35, 2.2) * mix(vec3(1.0), hue, 0.5) * mix(1.0, clamp(macro, 0.6, 1.5), 0.6), aK);
          vec2 nxy = mix(n1.rg, n2.rg, t2) * 2.0 - 1.0;
          nxy *= fineK;
          aNW = normalize(vec3(nxy.x, sqrt(max(0.0, 1.0 - dot(nxy, nxy))), -nxy.y));
        }
        {
          // Sward, not paint: living grass is a muted, slightly yellow green in sunlight.
          float gv = smoothstep(0.0, 0.08, diffuseColor.g - max(diffuseColor.r, diffuseColor.b)), gl = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(gl * vec3(1.12, 1.0, 0.62), diffuseColor.rgb, 0.5), max(gv, 0.35));
        }
        float dryK = smoothstep(-0.0048, -0.001, vBY); // no shell holes under water
        if (aK > 0.0 && uCrater > 0.0 && dryK > 0.0) {
          // Shell holes: churned earth on the rims, dark wet mud (or standing water) in the bowls.
          vec2 cp = vBW.xz; float e = 0.0015;
          float h0 = craterH(cp);
          vec2 gr = vec2(craterH(cp + vec2(e, 0.0)) - h0, craterH(cp + vec2(0.0, e)) - h0) / e;
          h0 *= dryK; gr *= dryK;
          aNW = normalize(aNW + vec3(-gr.x, 0.0, -gr.y) * 1.6);
          float bowl = smoothstep(0.0, -0.004, h0);
          vec3 mud = mix(vec3(0.24, 0.2, 0.15), vec3(0.17, 0.14, 0.11), bowl);
          diffuseColor.rgb = mix(diffuseColor.rgb, mud * (0.8 + 0.4 * aNoise(cp * 300.0)), clamp(bowl * 0.85 + smoothstep(0.0, 0.002, h0) * 0.4, 0.0, 1.0) * (1.0 - uSnowG * 0.6));
          if (uWetG > 0.5 && h0 < -0.006) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.08, 0.09, 0.08), 0.85);
        }
        if (aK > 0.0 && uDune > 0.0) {
          // Wind ripples and low dunes on sand.
          vec2 dp = vBW.xz;
          float dn = aNoise(dp * 9.0);
          float ph = dot(dp, vec2(0.8, 0.6)) * 520.0 + dn * 18.0;
          float rip = sin(ph) * smoothstep(0.2, 0.7, aNoise(dp * 40.0)) * 0.25;
          float dune = cos(dot(dp, vec2(0.6, -0.8)) * 26.0 + dn * 5.0) * 0.5;
          aNW = normalize(aNW + vec3(0.8, 0.0, 0.6) * rip * uDune + vec3(0.6, 0.0, -0.8) * dune * 0.25 * uDune);
          diffuseColor.rgb *= 1.0 + 0.06 * dune * uDune;
        }
        if (aK > 0.0 && uWetG > 0.0) {
          // Rain-soaked ground: darker earth, puddles in ruts and hollows.
          float pud = smoothstep(0.7, 0.86, aNoise(vBW.xz * 48.0) * 0.62 + aNoise(vBW.xz * 131.0) * 0.26 + aNoise(vBW.xz * 340.0) * 0.12) * (1.0 - veg_or_one(diffuseColor.rgb));
          diffuseColor.rgb *= 1.0 - 0.18 * uWetG;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.11, 0.11), pud * 0.7 * uWetG);
        }
      `)
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        #include <normal_fragment_maps>
        if (aK > 0.0) {
          // Perturb the view-space normal by the scan's world-aligned normal (board ground is near flat).
          vec3 nW = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
          vec3 T = normalize(vec3(1.0, 0.0, 0.0) - nW * nW.x);
          vec3 B = normalize(cross(nW, T));
          vec3 pW = normalize(T * aNW.x + nW * aNW.y + B * aNW.z);
          normal = normalize(mix(normal, (viewMatrix * vec4(pW, 0.0)).xyz, aK * 0.85));
        }
      `);
  };
  mat.customProgramCacheKey = () => 'boardDetail';
  return u;
}

/**
 * The painted board's colour (0–255) as the shader above shows it on average, linear: what grows on it takes this shade.
 * (the sward's muted green, and the darker earth after rain; u: the uniforms, or null before the scans are loaded)
 */
export function groundShade(rgb, wet = 0) {
  const [r, g, b] = rgb.map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  const t = Math.min(1, Math.max(0, (g - Math.max(r, b)) / 0.08)), k = Math.max(t * t * (3 - 2 * t), 0.35) * 0.5, l = 0.2126 * r + 0.7152 * g + 0.0722 * b, d = 1 - 0.18 * wet;
  return [(r + (l * 1.12 - r) * k) * d, (g + (l - g) * k) * d, (b + (l * 0.62 - b) * k) * d];
}

/** Fills the uniforms from a loaded aerial set; `scaleKm` is the board's real width. */
export function applyBoardDetail(u, set, scaleKm, boardWidth) {
  u.tACol.value = set.col; u.tANH.value = set.nh;
  set.means.forEach((m, i) => u.uAMean.value[i].copy(m));
  // Each scan at its real-world size (Poly Haven metadata), in board units.
  u.uATile.value = set.tiles.map((m) => (m / (scaleKm * 1000)) * boardWidth);
  u.uAOn.value = 1;
}

/** A tiling normal map of wind ripples (sum of random waves), for the board's water. */
let rippleTex = null;
export function rippleNormalMap() {
  if (rippleTex) return rippleTex;
  const N = 256, h = new Float32Array(N * N);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const waves = Array.from({ length: 24 }, () => ({ kx: Math.round((rnd() - 0.5) * 24), ky: Math.round((rnd() - 0.5) * 24), a: 0.3 + rnd(), p: rnd() * 6.283 }));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0;
    for (const w of waves) v += (w.a / (1 + Math.hypot(w.kx, w.ky) * 0.15)) * Math.sin(((w.kx * x + w.ky * y) / N) * 6.283 + w.p);
    h[y * N + x] = v;
  }
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const hx = h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)];
    const hy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
    const nx = -hx * 0.6, ny = -hy * 0.6, l = Math.hypot(nx, ny, 1);
    const i = (y * N + x) * 4;
    d[i] = (nx / l * 0.5 + 0.5) * 255; d[i + 1] = (ny / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  rippleTex = new THREE.DataTexture(d, N, N);
  rippleTex.wrapS = rippleTex.wrapT = THREE.RepeatWrapping;
  rippleTex.generateMipmaps = true;
  rippleTex.minFilter = THREE.LinearMipmapLinearFilter;
  rippleTex.magFilter = THREE.LinearFilter;
  rippleTex.needsUpdate = true;
  return rippleTex;
}

/**
 * Ground effects from the record: shell-hole fields on the Western Front (dense at Verdun, the Somme
 * and Ypres) and at Stalingrad, lighter shelling in other modern battles; rippled sand in the desert;
 * wet, puddled ground where rain or mud is recorded.
 */
export function boardGroundFx(u, battle, { arid = 0, wet = false, snow = false } = {}) {
  const id = battle.id || '';
  const y = battle.year;
  const land = battle.type !== 'naval';
  u.uCrater.value = !land ? 0 : /verdun|somme|ypres|passchendaele|chemin|douaumont/.test(id) ? 0.75
    : /stalingrad/.test(id) ? 0.12 : y >= 1914 && y <= 1918 ? 0.25 : y >= 1939 ? 0.04 : 0;
  u.uDune.value = land && arid > 0.55 ? 1 : 0;
  u.uWetG.value = wet && !snow ? 1 : 0;
  u.uSnowG.value = snow ? 1 : 0;
}
