// Trees for the Ground View and the replay board: real tree models with bark and leaves, chosen per
// region (species.js: EZ-Tree oak, beech, ash, birch, poplar, pine, spruce, stone pine, cypress,
// olive and scrub, and a built date palm).
//
// Foliage normals are bent outwards from the crown centre (the standard canopy trick) so a crown
// shades as a soft volume rather than as hundreds of flat cards. Trees sway in layered wind whose
// strength follows the recorded weather.
//
// Far trees are drawn as impostors: each species is rendered once into an atlas from four view
// elevations (level, 25°, 50° and 80° from above) and shown on quads that face the eye, using the
// two baked views nearest the actual angle, so a tree seen from a hill or from the replay's raised
// camera looks like the same tree. 3D trees and impostors cross-fade with a screen-door dither.
import * as THREE from 'three';
import { growSpecies } from './species.js';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

// ---------------------------------------------------------------- materials
// Wind in three layers, as in real trees:
//   1. trunk: the whole tree bends downwind, quadratically with height, driven by gusts that travel
//      across the landscape (so neighbouring trees move one after another, not in unison);
//   2. branches: limbs sway on their own phase, more the farther they reach from the trunk;
//   3. leaves: every leaf card flutters fast about its stem (foliage only; the card's outer edge moves).
// Wind blows from the west-south-west; the strength is in tree-height units, scaled by uWind
// (recorded wind 0..1). WS converts scene units to metres for the gust pattern (board: ~300).
const swayChunk = (strength, foliage, ws, fade3d) => `#include <begin_vertex>
  #ifdef USE_INSTANCING
    vec3 ip0 = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
  #else
    vec3 ip0 = vec3(0.0);
  #endif
  vec3 ip = ip0 * ${ws};
  vec2 wdir = normalize(vec2(0.86, 0.5));
  float wk = ${strength} * (0.45 + uWind * 1.1);
  // Gust front travelling downwind (~6 m/s), with slow and fast components.
  float along = dot(ip.xz, wdir);
  float gust = 0.55 + 0.3 * sin(along * 0.045 - uTime * 0.55) + 0.15 * sin(along * 0.11 + ip.z * 0.03 - uTime * 1.7);
  gust = max(gust, 0.15);
  float hgt = max(transformed.y - 0.12, 0.0);
  // 1. trunk bend: steady lean plus a slow oscillation at the tree's natural frequency
  float tf = 0.9 + fract(sin(dot(ip.xz, vec2(12.9898, 78.233))) * 43758.5) * 0.5;
  float bend = (0.55 * gust + 0.45 * gust * sin(uTime * tf + along * 0.02)) * wk * hgt * hgt;
  transformed.xz += wdir * bend;
  transformed.y -= bend * bend * 0.6; // arc, not shear
  // 2. branch sway: larger far from the trunk axis, own phase per branch position
  float reach = length(transformed.xz);
  float bph = uTime * (2.1 + tf) + transformed.y * 7.0 + atan(transformed.z, transformed.x) * 3.0 + along * 0.05;
  vec2 side = vec2(-wdir.y, wdir.x);
  float bs = wk * 0.55 * gust * reach * (0.6 + hgt);
  transformed.xz += (wdir * sin(bph) * 0.6 + side * sin(bph * 1.37 + 1.1) * 0.4) * bs;
  transformed.y += sin(bph * 0.9 + 0.7) * bs * 0.5;
  ${foliage ? `
  // 3. leaf flutter: fast, per card (hashed on the card's own position), outer edge of the card only
  float lh = fract(sin(dot(floor(position.xyz * 37.0), vec3(12.9898, 78.233, 37.719))) * 43758.5);
  float edge = uv.y;
  float fl = sin(uTime * (9.0 + lh * 7.0) + lh * 40.0) * (0.5 + 0.5 * gust);
  transformed += vec3(side.x, 0.6, side.y) * fl * edge * 0.012 * (0.4 + gust) * (0.5 + uWind);` : ''}
  vec3 ipW = (modelMatrix * vec4(ip0, 1.0)).xyz;
  vFadeD = ${fade3d ? 'length(ipW - cameraPosition)' : 'length(ipW.xz - cameraPosition.xz)'};`;

const fadeFrag = `
  float ditherHash(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }`;

/** Smaller mip levels average leaf edges below the alpha cut, so far crowns would go bare: keep their cover. */
const COVER = `
  {
    vec2 lt = vMapUv * vec2(textureSize(map, 0));
    vec2 lx = dFdx(lt), ly = dFdy(lt);
    float lod = max(0.0, 0.5 * log2(max(max(dot(lx, lx), dot(ly, ly)), 1e-6)));
    diffuseColor.a *= 1.0 + min(lod, 6.0) * 0.22;
  }`;
/** Adds the cover correction to a leaf material that has a map. */
function keepCover(m) {
  m.onBeforeCompile = (s) => {
    if (m.map) s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', `${COVER}\n#include <alphatest_fragment>`);
    // Lit like the 3D tree: crown normals not flipped on the back of a card, a little light through the leaves.
    if (m.isMeshStandardMaterial) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(vNormal);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * 0.06;');
  };
  m.customProgramCacheKey = () => (m.map ? 'leaf-cover' : 'leaf-plain');
  return m;
}

/** Patches a standard material: wind sway, distance fade to the impostors, optional un-flipped back faces. */
function patch(mat, u, { strength, foliage, ws, fade3d, snow }) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = u.time;
    s.uniforms.uFade = u.fade;
    s.uniforms.uWind = u.wind;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uWind;\nvarying float vFadeD;\nvarying float vUpN;')
      .replace('#include <begin_vertex>', swayChunk(strength.toFixed(3), foliage, ws.toFixed(2), fade3d))
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvUpN = objectNormal.y;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec2 uFade;\nvarying float vFadeD;\nvarying float vUpN;${fadeFrag}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float fadeK = smoothstep(uFade.x, uFade.y, vFadeD);
        if (ditherHash(gl_FragCoord.xy) < fadeK) discard;`);
    if (snow) {
      // Recorded snow: lying on the upper faces of limbs and crowns.
      s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.88, 0.92), smoothstep(0.15, 0.6, vUpN) * ${foliage ? '0.55' : '0.8'});`);
    }
    if (foliage) {
      // Keep the outward crown normals on both faces of a card (DoubleSide would flip them),
      // and let some light through the leaves.
      s.fragmentShader = s.fragmentShader
        .replace('#include <alphatest_fragment>', `${mat.map ? COVER : ''}\n#include <alphatest_fragment>`)
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(vNormal);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * 0.06;');
    }
  };
  mat.customProgramCacheKey = () => `tree-${foliage ? (mat.map ? 'fm' : 'f') : 'b'}-${strength}-${ws}-${fade3d ? 3 : 2}-${snow ? 's' : ''}`;
  return mat;
}

/** Waits for textures whose images load asynchronously (EZ-Tree ships them as data URIs). */
function whenLoaded(texs) {
  return new Promise((res) => {
    const ok = () => texs.every((x) => !x || (x.image && (x.image.complete === undefined || x.image.complete) && (x.image.width || x.image.naturalWidth)));
    const tick = (n) => (ok() || n > 400 ? res() : setTimeout(() => tick(n + 1), 25));
    tick(0);
  });
}

/** Leaf photo → neutral grey with the same detail and alpha; the instance colour supplies the hue. */
function neutralLeaf(tex) {
  const img = tex.image;
  const [c, x] = canvas(img.width || img.naturalWidth, img.height || img.naturalHeight);
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height);
  let sum = 0, cnt = 0;
  for (let i = 0; i < d.data.length; i += 4) if (d.data[i + 3] > 128) { sum += 0.3 * d.data[i] + 0.59 * d.data[i + 1] + 0.11 * d.data[i + 2]; cnt++; }
  const mean = sum / Math.max(1, cnt);
  for (let i = 0; i < d.data.length; i += 4) {
    const l = 0.3 * d.data[i] + 0.59 * d.data[i + 1] + 0.11 * d.data[i + 2];
    const v = Math.min(255, (l / mean) * 178);
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
  }
  // The clear parts take the mean tone too (a canvas would turn them black and darken the leaf edges); rows bottom up.
  const w4 = c.width * 4, px = new Uint8Array(d.data.length);
  for (let y = 0; y < c.height; y++) px.set(d.data.subarray(y * w4, (y + 1) * w4), (c.height - 1 - y) * w4);
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] < 8) px[i] = px[i + 1] = px[i + 2] = 165;
  const t = new THREE.DataTexture(px, c.width, c.height);
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// ---------------------------------------------------------------- public: kit
export const DEFAULT_SPECIES = ['oak', 'ash', 'pine', 'spruce'];

/**
 * Builds the species kit: per-species geometries and materials and the impostor atlas.
 * opts: { time, fade ({ value: Vector2 }), light: { sky, sun }, species (keys), wind ({ value }),
 * worldScale (metres per scene unit, for the gust pattern), fade3d (fade by 3D distance), snow }.
 * Variant i of the kit is species[i].
 */
export function buildTreeKit(gl, { time, fade, light, species = DEFAULT_SPECIES, wind = { value: 0.3 }, worldScale = 1, fade3d = false, snow = false, bare = false }) {
  const grown = species.map(growSpecies);
  // Winter: broadleaves of the north stand without leaves.
  if (bare) grown.forEach((g) => { if (g.deciduous) g.leaves.setDrawRange(0, 0); });
  const variants = grown.map((g) => ({ bark: g.bark, leaves: g.leaves, key: g.key, leaf: g.leaf, size: g.size, conifer: g.conifer, deciduous: g.deciduous }));
  const u = { time, fade, wind };
  const barkMats = grown.map((g) => {
    const m = g.src.barkMat;
    return patch(new THREE.MeshStandardMaterial({ map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, aoMap: m.aoMap, color: m.color, roughness: 1 }), u, { strength: 0.05, foliage: false, ws: worldScale, fade3d, snow });
  });
  const leafMats = grown.map((g) => patch(new THREE.MeshStandardMaterial({ vertexColors: true, alphaTest: g.src.alphaTest, side: THREE.DoubleSide, roughness: 0.8, metalness: 0, transparent: false }), u, { strength: g.key === 'palm' ? 0.08 : 0.05, foliage: true, ws: worldScale, fade3d, snow: snow && g.conifer }));
  const depthMats = grown.map((g) => keepCover(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaTest: g.src.alphaTest, side: THREE.DoubleSide })));
  const leafTex = [];
  const atlas = bakeImpostors(gl, variants, barkMats, leafMats, light);
  let live = true;
  // Leaf textures arrive asynchronously: convert them, then bake the impostors again with leaves.
  whenLoaded([...grown.map((g) => g.src.leafMap), ...grown.map((g) => g.src.barkMat.map)]).then(() => {
    if (!live) return;
    grown.forEach((g, i) => {
      if (!g.src.leafMap?.image) return;
      const t = neutralLeaf(g.src.leafMap);
      leafTex.push(t);
      leafMats[i].map = t; leafMats[i].needsUpdate = true;
      depthMats[i].map = t; depthMats[i].needsUpdate = true;
      if (barkMats[i].map !== g.src.barkMat.map) { barkMats[i].map = g.src.barkMat.map; barkMats[i].needsUpdate = true; }
    });
    bakeImpostors(gl, variants, barkMats, leafMats, light, atlas);
  });
  return {
    variants, barkMats, leafMats, depthMats, atlas, species,
    barkMat: barkMats[0],
    barkMatFor: (v) => barkMats[v],
    leafMatFor: (v) => leafMats[v],
    depthMatFor: (v) => depthMats[v],
    dispose() {
      live = false;
      variants.forEach((v) => { v.bark.dispose(); v.leaves.dispose(); });
      grown.forEach((g) => { g.ez?.traverse?.((o) => { o.geometry?.dispose(); }); if (!g.ez) { g.src.barkMat.map?.dispose(); g.src.barkMat.dispose(); g.src.leafMap?.dispose(); } });
      leafTex.forEach((t) => t.dispose());
      barkMats.forEach((m) => m.dispose()); leafMats.forEach((m) => m.dispose()); depthMats.forEach((m) => m.dispose());
      atlas.dispose();
    },
  };
}

/** Impostor frame: square of half-size HS around the tree's centre (0, CY, 0), baked at these elevations. */
export const IMPOSTOR = { hs: 0.82, cy: 0.5, elev: [0, 0.44, 0.87, 1.4] };

/** Renders each variant from four elevations into an atlas (columns: species; rows: elevation). */
function bakeImpostors(gl, variants, barkMats, leafMats, light, existing) {
  const cell = 256, rows = IMPOSTOR.elev.length;
  const rt = existing || new THREE.WebGLRenderTarget(cell * variants.length, cell * rows, { samples: 4, depthBuffer: true });
  rt.texture.generateMipmaps = true;
  rt.texture.minFilter = THREE.LinearMipmapLinearFilter;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(light.sky, '#4a4632', 1.1));
  const sun = new THREE.DirectionalLight(light.sun, 2.1);
  sun.position.set(0.5, 1.2, 1);
  scene.add(sun);
  const { hs, cy } = IMPOSTOR;
  const cam = new THREE.OrthographicCamera(-hs, hs, hs, -hs, 0.05, 10);
  // Materials without the distance fade and wind for baking.
  const bks = barkMats.map((m) => new THREE.MeshStandardMaterial({ map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, color: m.color, roughness: 1 }));
  const lfs = leafMats.map((m) => keepCover(new THREE.MeshStandardMaterial({ vertexColors: true, map: m.map, alphaTest: m.alphaTest, side: THREE.DoubleSide, roughness: 0.82 })));
  const prev = { rt: gl.getRenderTarget(), auto: gl.autoClear, alpha: gl.getClearAlpha(), color: gl.getClearColor(new THREE.Color()), tm: gl.toneMapping };
  rt.viewport.set(0, 0, cell * variants.length, cell * rows);
  gl.setRenderTarget(rt);
  gl.setClearColor(0x6f7a5a, 0);
  gl.toneMapping = THREE.NoToneMapping;
  gl.clear(true, true, true);
  gl.autoClear = false;
  variants.forEach((v, i) => {
    const group = new THREE.Group();
    group.add(new THREE.Mesh(v.bark, bks[i]));
    group.add(new THREE.Mesh(v.leaves, lfs[i]));
    scene.add(group);
    IMPOSTOR.elev.forEach((e, r) => {
      cam.position.set(0, cy + Math.sin(e) * 4, Math.cos(e) * 4);
      cam.up.set(0, 1, 0);
      cam.lookAt(0, cy, 0);
      cam.updateMatrixWorld();
      // A render target's own viewport is used while it is bound: re-bind after changing it.
      rt.viewport.set(i * cell, r * cell, cell, cell);
      gl.setRenderTarget(rt);
      gl.render(scene, cam);
    });
    scene.remove(group);
  });
  rt.viewport.set(0, 0, cell * variants.length, cell * rows);
  gl.setRenderTarget(prev.rt);
  gl.autoClear = prev.auto;
  gl.setClearColor(prev.color, prev.alpha);
  gl.toneMapping = prev.tm;
  bks.forEach((m) => m.dispose()); lfs.forEach((m) => m.dispose());
  rt.texture.userData.count = variants.length;
  rt.texture.userData.rows = rows;
  return rt;
}

// ---------------------------------------------------------------- impostor material
/**
 * Camera-facing impostors. Instances: translation = tree base, scale (w, h, w). Attributes aVariant
 * (species column) and aTint (foliage colour). opts.fade3d: fade by 3D rather than ground distance.
 */
export function impostorMaterial(atlas, uFade, time, uFar = { value: 1e9 }, { fade3d = false, eye = null, depth = false, bright = 1, cut = 0.45, sun = null } = {}) {
  const E = IMPOSTOR.elev;
  const EYE = eye ? 'uEye' : 'cameraPosition';
  const bare = cut < 0.3;
  return new THREE.ShaderMaterial({
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uAtlas: { value: atlas.texture }, uCount: { value: atlas.texture.userData.count }, uRows: { value: E.length },
      uSunDir: { value: sun ? sun.clone().normalize() : new THREE.Vector3(0.35, 0.75, 0.55).normalize() }, uFade, uTime: time, uFar, uEye: eye || { value: new THREE.Vector3() },
    },
    fog: !depth,
    vertexShader: /* glsl */ `
      attribute float aVariant;
      attribute vec3 aTint;
      varying vec2 vUv;
      varying float vRow0;
      varying float vRowT;
      varying vec3 vTint;
      varying float vD;
      uniform float uCount;
      uniform float uTime;
      uniform vec3 uEye; uniform vec3 uSunDir; varying vec3 vSunL; varying vec3 vCrown;
      #include <common>
      #include <fog_pars_vertex>
      #include <logdepthbuf_pars_vertex>
      void main() {
        vec3 b = (modelMatrix * vec4(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2], 1.0)).xyz;
        float sx = length(vec3(instanceMatrix[0][0], instanceMatrix[0][1], instanceMatrix[0][2])) * length(modelMatrix[0].xyz);
        float sy = length(vec3(instanceMatrix[1][0], instanceMatrix[1][1], instanceMatrix[1][2])) * length(modelMatrix[1].xyz);
        vec3 c = b + vec3(0.0, ${IMPOSTOR.cy.toFixed(3)} * sy, 0.0);
        vec3 toCam = cameraPosition - c;
        float dist = length(toCam);
        vec3 d = toCam / max(dist, 1e-5);
        // Elevation of the eye seen from the tree, mapped onto the baked rows.
        float e = asin(clamp(d.y, 0.0, 0.999));
        float f = e < ${E[1].toFixed(3)} ? e / ${E[1].toFixed(3)}
                : e < ${E[2].toFixed(3)} ? 1.0 + (e - ${E[1].toFixed(3)}) / ${(E[2] - E[1]).toFixed(3)}
                : min(3.0, 2.0 + (e - ${E[2].toFixed(3)}) / ${(E[3] - E[2]).toFixed(3)});
        vRow0 = floor(min(f, 2.999));
        vRowT = f - vRow0;
        vec3 hz = normalize(vec3(d.x, 0.0, d.z) + vec3(1e-5, 0.0, 0.0));
        vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), hz));
        vec3 up = cross(d, right);
        float sway = sin(uTime * 1.3 + c.x * 0.07 + c.z * 0.05) * 0.01 * uv.y * uv.y;
        // Drawn a little towards the eye so the quad does not cut into the slope it stands on.
        vec3 wp = c + d * min(0.35 * sy, dist * 0.3)
          + right * (position.x + sway) * ${(2 * IMPOSTOR.hs).toFixed(3)} * sx
          + up * (position.y - 0.5) * ${(2 * IMPOSTOR.hs).toFixed(3)} * sy;
        vUv = vec2((uv.x + aVariant) / uCount, uv.y);
        vTint = aTint; vSunL = vec3(dot(uSunDir, right), dot(uSunDir, up), dot(uSunDir, d)); vCrown = vec3(uv.x * 2.0 - 1.0, uv.y * 2.0 - 1.0, fract(sin(dot(b.xz, vec2(12.99, 78.23))) * 437.58));
        vD = ${fade3d ? `length(b - ${EYE})` : `length(b.xz - ${EYE}.xz)`};
        vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <logdepthbuf_vertex>
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas;
      uniform vec2 uFade;
      uniform float uFar;   // tree draw distance (graphics setting)
      uniform float uRows;
      uniform float uCount;
      varying vec2 vUv;
      varying float vRow0;
      varying float vRowT;
      varying vec3 vTint;
      varying float vD; varying vec3 vSunL; varying vec3 vCrown;
      float lh(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float ln(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(lh(i), lh(i + vec2(1.0, 0.0)), f.x), mix(lh(i + vec2(0.0, 1.0)), lh(i + vec2(1.0, 1.0)), f.x), f.y); }
      #include <common>
      #include <packing>
      #include <fog_pars_fragment>
      #include <logdepthbuf_pars_fragment>
      float ditherHash(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      void main() {
        #include <logdepthbuf_fragment>
        vec2 inCell = vec2(vUv.x, clamp(vUv.y, 0.004, 0.996));
        vec2 px = vUv * vec2(256.0 * uCount, 256.0), pdx = dFdx(px), pdy = dFdy(px);
        float vLod = max(0.0, 0.5 * log2(max(max(dot(pdx, pdx), dot(pdy, pdy)), 1e-6)));
        vec4 t0 = texture2D(uAtlas, vec2(inCell.x, (inCell.y + vRow0) / uRows));
        vec4 t1 = texture2D(uAtlas, vec2(inCell.x, (inCell.y + min(vRow0 + 1.0, uRows - 1.0)) / uRows));
        vec4 t = mix(t0, t1, smoothstep(0.0, 1.0, vRowT));
        // Shrunk to a few pixels a crown's leaves average out with the gaps between them: without this the
        // foliage of far trees falls below the cut and only the bare trunk is left standing.
        t.rgb /= max(t.a, 0.08); // the atlas is empty (black) between the leaves: take that out of the average
        float raw = t.a; t.a *= 1.0 + ${bare ? '1.6' : '0.3'} * vLod;
        // Boughs: clumps of leaf catch the light and hold shade between them, and the outline stays ragged however far off.
        vec2 bq = vCrown.xy * 5.5 + vCrown.z * 40.0; float bough = ln(bq) * 0.6 + ln(bq * 2.3 + 7.0) * 0.4, soft = smoothstep(0.6, 2.2, vLod);
        t.a += (bough - 0.55) * 0.75 * soft${bare ? ' * smoothstep(0.35, 0.7, raw)' : ''}; // (twigs without leaves have no boughs of foliage)
        if (t.a < ${cut.toFixed(2)}) discard;
        float k = smoothstep(uFade.x, uFade.y, vD) * (1.0 - smoothstep(uFar * 0.85, uFar, vD));
        if (ditherHash(gl_FragCoord.xy) > k) discard;
        ${depth ? 'gl_FragColor = packDepthToRGBA(gl_FragCoord.z);' : `vec3 crownN = vec3(vCrown.x * 1.25, vCrown.y * 1.1 - 0.1, 0.0); crownN.xy += (vec2(ln(bq + 0.35), ln(bq + vec2(3.1, 0.6))) - 0.5) * 0.9; crownN.z = sqrt(max(0.08, 1.0 - dot(crownN.xy, crownN.xy)));
        float sunK = clamp(dot(normalize(crownN), vSunL) * 0.7 + 0.35, 0.0, 1.0), shadeK = (0.62 + 0.62 * sunK) * (0.82 + 0.24 * smoothstep(-0.8, 0.5, vCrown.y)) * mix(1.0, 0.72 + 0.56 * bough, 0.3 + 0.7 * soft);
        gl_FragColor = vec4(t.rgb * vTint * mix(vec3(0.86, 0.96, 1.12), vec3(1.1, 1.02, 0.86), sunK) * shadeK * ${bright.toFixed(2)}, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
        ${bare ? '#ifdef USE_FOG\n gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * 0.72, (1.0 - smoothstep(0.08, 0.6, raw)) * 0.75 * smoothstep(0.8, 2.4, vLod));\n #endif // bare twigs far off are a thin grey veil' : ''}`}
      }`,
  });
}
