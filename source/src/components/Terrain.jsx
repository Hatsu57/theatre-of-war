// Satellite terrain. The map is split into 4 x 4 chunks matching the satellite tile pyramid:
// every chunk shows the 4096-px overview (NASA Blue Marble, ~2 km/px) and, when the camera is
// close, cross-fades to its own 4096-px tile (~0.5 km/px). Relief lighting comes from a normal
// map of the 16-bit elevation model; historical borders are tinted fills from two snapshots
// cross-faded over time (lines and labels are drawn by Borders.jsx).
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { MAP_W, MAP_H } from '../utils/geo.js';
import { paintOverlay } from '../utils/mapPaint.js';
import { FillLayer } from '../utils/fillLayer.js';
import { bordersBlend, getSnapshot, settledYear, mayBuild } from '../utils/borders.js';
import { loadImageAsset } from '../utils/assets.js';
import { useStore } from '../store/useStore.js';
import { useMapData } from '../hooks/useMapData.js';
import { BATTLE_BY_ID } from '../data/battles/index.js';
import { REPLAYS } from '../data/replays.js';
import { battleLight } from './diorama/battleLight.js';

const MAP_SUN = new THREE.Vector3(-0.5, 0.68, -0.42), boardTint = new THREE.Vector4();

const inlandOf = new WeakMap();
/** A land battle with no sea on its board (lakes, ponds and rivers do not count as one). */
function inlandField(b) {
  if (!inlandOf.has(b)) {
    const f = REPLAYS[b.id]?.features || [];
    inlandOf.set(b, b.type !== 'naval' && !f.some((x) => x.type === 'land' || (x.type === 'water' && !/\blakes?\b|pond|danube/i.test(x.label || ''))));
  }
  return inlandOf.get(b);
}

const noRaycast = () => null;
const GRID = 4;

const vert = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorld;
  #include <common>
  #include <fog_pars_vertex>
  #include <logdepthbuf_pars_vertex>
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    vUv = vec2((wp.x + ${(MAP_W / 2).toFixed(6)}) / ${MAP_W.toFixed(6)}, 1.0 - (wp.z + ${(MAP_H / 2).toFixed(6)}) / ${MAP_H.toFixed(6)});
    vec4 mvPosition = viewMatrix * wp;
    gl_Position = projectionMatrix * mvPosition;
    #include <logdepthbuf_vertex>
    #include <fog_vertex>
  }
`;

const frag = /* glsl */ `
  uniform sampler2D uSat0;
  uniform sampler2D uSatHi;
  uniform sampler2D uNormal;
  uniform sampler2D uAux;
  uniform sampler2D uOverlay;
  uniform sampler2D uFacGA;   // territory fills, whole map (snapshot A / B)
  uniform sampler2D uFacGB;
  uniform sampler2D uFacWA;   // territory fills, sharp window around the view
  uniform sampler2D uFacWB;
  uniform vec4 uFacWin;       // window: minX, maxZ, 1/size, 1/size (world units)
  uniform float uFacTaps;     // 8 on desktop, 4 on phones
  uniform vec4 uHiRect;     // u0, v0, 1/du, 1/dv of this chunk's tile in map UV
  uniform float uHiMix;
  uniform float uFacMix;
  uniform float uFacOpacity;
  uniform float uFacStrength; // fill strength: full from afar, lighter close in so the land shows
  uniform float uOverlayOpacity;
  uniform float uTime;
  uniform float uDetail;
  uniform vec3 uSun;
  uniform vec3 uSunColor;
  uniform vec3 uSkyColor;
  uniform vec4 uHole;       // x, z, radius, feather: cut-out under the close-up ground patch
  uniform float uAtlas;     // 1 = dark atlas style (zoomed out), 0 = satellite imagery (close up)
  uniform vec3 uLandA;      // atlas land, dark and light
  uniform vec3 uLandB;
  uniform vec3 uSeaA;       // atlas sea, deep and near the shore
  uniform vec3 uSeaB;
  uniform vec3 uGold;
  uniform float uInland; // round the board of an inland battle the map's near seas are drawn as country
  uniform float uSnow;   // the same snow on the land around a winter battle
  uniform vec4 uBoard;   // while a replay board is open: tint of the land around it, and how far its greens are muted
  uniform vec3 uCoastLine;
  uniform vec3 uRiverA;
  varying vec2 vUv;
  varying vec3 vWorld;
  #include <common>
  #include <fog_pars_fragment>
  #include <logdepthbuf_pars_fragment>

  float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1, 0)), u.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.07 + 13.7; a *= 0.5; } return s; }
  vec3 sat(vec3 c, float k) { float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); return mix(vec3(l), c, k); }
  // Territory colour: one fetch while no cross-fade is running (uFacMix is uniform, so the branch is free).
  // Explicit gradients, as the lookups sit inside a per-pixel branch (land only).
  vec2 gDx, gDy;
  vec4 facAt(vec2 uv, bool useWin) {
    if (useWin) {
      vec4 a = texture2D(uFacWA, uv);
      return uFacMix < 0.001 ? a : mix(a, texture2D(uFacWB, uv), uFacMix);
    }
    vec4 a = textureGrad(uFacGA, uv, gDx, gDy);
    return uFacMix < 0.001 ? a : mix(a, textureGrad(uFacGB, uv, gDx, gDy), uFacMix);
  }

  void main() {
    #include <logdepthbuf_fragment>
    if (uHole.z > 0.0) {
      float dh = length(vWorld.xz - uHole.xy);
      if (dh < uHole.z - uHole.w) discard;
    } else if (uHole.z < 0.0) { // a replay board: no peak may stand up through it
      vec2 bh = abs(vWorld.xz - uHole.xy);
      if (max(bh.x, bh.y) < -uHole.z && vWorld.y > uHole.w) discard;
    }
    vec2 uv = vUv;
    vec4 aux = texture2D(uAux, uv);
    float landMask = smoothstep(0.25, 0.75, aux.r);
    float depth = aux.g;  // sqrt-scaled, 0 = shore, 1 = 6000 m

    // ---- Albedo: satellite overview, cross-faded to the chunk's detailed tile ----
    vec3 col = texture2D(uSat0, uv).rgb;
    if (uHiMix > 0.001) {
      vec2 tuv = (uv - uHiRect.xy) * uHiRect.zw;
      col = mix(col, texture2D(uSatHi, tuv).rgb, uHiMix);
    }
    // Grade the 2004 mosaic: lift shadows a touch, gentle contrast, keep greens natural.
    col = pow(col, vec3(0.86)) * 1.12;
    col = sat(col, 1.04);

    // ---- Relief normal (exaggerated ×14) plus micro-relief when close ----
    vec3 n = texture2D(uNormal, uv).xyz * 2.0 - 1.0;
    n = normalize(vec3(n.x, max(n.y, 0.05), n.z));
    float camDist = length(cameraPosition - vWorld);
    float near = clamp(1.0 - camDist / 6.0, 0.0, 1.0) * uDetail;
    if (near > 0.0) {
      vec2 wp = vWorld.xz;
      float e = 0.004;
      float d0 = fbm(wp * 260.0), dx = fbm((wp + vec2(e, 0.0)) * 260.0), dz = fbm((wp + vec2(0.0, e)) * 260.0);
      n = normalize(n + vec3(-(dx - d0), 0.0, -(dz - d0)) * 0.9 * near * landMask);
      // Fine albedo variation so close-ups are not a smear of one pixel colour.
      float g = fbm(wp * 900.0);
      col *= mix(1.0, 0.86 + 0.28 * g, near * landMask);
    }

    // ---- Water: satellite colour, depth tint, sun glint and moving wavelets ----
    vec2 wv = vWorld.xz * 22.0;
    float w1 = vnoise(wv + vec2(uTime * 0.22, uTime * 0.16)), w2 = vnoise(wv * 1.9 - vec2(uTime * 0.18, -uTime * 0.25));
    float waveAmp = 0.22 * clamp(1.0 - camDist / 25.0, 0.15, 1.0);
    vec3 wn = normalize(vec3((w1 - 0.5) * waveAmp, 1.0, (w2 - 0.5) * waveAmp));
    if (uInland > 0.001) {
      // Country of the battle's own neighbourhood, taken from the satellite picture around the field.
      vec2 cuv = vec2((uHole.x + ${(MAP_W / 2).toFixed(6)}) / ${MAP_W.toFixed(6)}, 1.0 - (uHole.y + ${(MAP_H / 2).toFixed(6)}) / ${MAP_H.toFixed(6)});
      vec2 luv = cuv + (uv - cuv) * 0.12;
      float there = smoothstep(0.25, 0.75, textureLod(uAux, luv, 0.0).r);
      vec3 land = mix(textureLod(uSat0, cuv, 3.0).rgb, textureLod(uSat0, luv, 1.0).rgb, there);
      land = sat(pow(land, vec3(0.86)) * 1.12, 1.04) * (0.82 + 0.36 * fbm(vWorld.xz * 26.0));
      float k = uInland * (1.0 - landMask);
      col = mix(col, land, k); n = normalize(mix(n, vec3(0.0, 1.0, 0.0), k)); landMask += k;
    }
    vec3 waterCol = mix(col, col * vec3(0.75, 0.85, 1.0), smoothstep(0.1, 0.7, depth));
    vec3 N = mix(wn, n, landMask);
    vec3 albedo = mix(waterCol, col, landMask);

    // ---- Historical territories: GPU-rendered fills with a constant-width rim at every edge ----
    vec2 guv = vec2((vWorld.x + ${(MAP_W / 2).toFixed(6)}) / ${MAP_W.toFixed(6)}, (${(MAP_H / 2).toFixed(6)} - vWorld.z) / ${MAP_H.toFixed(6)});
    vec2 wuv = vec2((vWorld.x - uFacWin.x) * uFacWin.z, (uFacWin.y - vWorld.z) * uFacWin.w);
    vec2 wedge = min(wuv, 1.0 - wuv);
    float inWin = smoothstep(0.0, 0.04, min(wedge.x, wedge.y));
    vec4 facC = vec4(0.0);
    float rim = 0.0;
    // Derivatives outside any branch (they are undefined in non-uniform control flow).
    vec2 gpx = fwidth(guv), wpx = fwidth(wuv);
    gDx = dFdx(guv); gDy = dFdy(guv);
    if (uFacOpacity > 0.001 && landMask > 0.01) {
      bool useWin = inWin > 0.5;
      vec2 uv0 = useWin ? wuv : guv;
      vec2 px = useWin ? wpx : gpx;
      facC = facAt(uv0, useWin);
      float d1 = 0.0, d2 = 0.0;
      for (int k = 0; k < 8; k++) {
        if (float(k) >= uFacTaps) break;
        float ang = float(k) * (6.2831853 / uFacTaps);
        vec2 dir = vec2(cos(ang), sin(ang));
        vec4 t1 = facAt(uv0 + dir * px * 2.0, useWin);
        vec4 t2 = facAt(uv0 + dir * px * 5.0, useWin);
        d1 = max(d1, length(t1.rgb - facC.rgb) + abs(t1.a - facC.a));
        d2 = max(d2, length(t2.rgb - facC.rgb) + abs(t2.a - facC.a));
      }
      // Between distinct realms the rim is full; between members of one realm (shades of one
      // colour, e.g. the duchies of the Empire) it is faint, so the thin member border carries it.
      rim = max(smoothstep(0.08, 0.38, d1), 0.55 * smoothstep(0.08, 0.38, d2)) * step(0.01, facC.a);
    }
    float lum = dot(albedo, vec3(0.2126, 0.7152, 0.0722));
    vec3 tint = facC.rgb * (0.38 + 1.05 * lum);
    vec3 rimCol = facC.rgb * 0.62;
    float fillA = facC.a * uFacStrength;
    albedo = mix(albedo, tint, fillA * uFacOpacity * landMask);
    albedo = mix(albedo, rimCol, rim * 0.85 * uFacOpacity * landMask);

    // ---- Dark atlas style: navy land, near-black sea, gold coast glow, jewel-tone territories ----
    if (uAtlas > 0.001) {
      float sl = dot(col, vec3(0.2126, 0.7152, 0.0722));
      vec3 aLand = mix(uLandA, uLandB, smoothstep(0.02, 0.55, sl));
      vec3 aSea = mix(uSeaB, uSeaA, smoothstep(0.0, 0.45, depth));
      float glow = (1.0 - smoothstep(0.0, 0.14, depth)) * (1.0 - landMask);
      aSea += uGold * glow * glow * 0.07;
      vec3 aAlb = mix(aSea, aLand, landMask);
      // Atlas inks: the realm colours a little muted and pulled towards the navy ground, so the
      // map reads as one printed sheet rather than a patchwork of neon; rims carry the contrast.
      vec3 fc = sat(pow(max(facC.rgb, vec3(0.0)), vec3(2.2)), 0.68);
      aAlb = mix(aAlb, mix(aLand, fc, 0.5), facC.a * uFacOpacity * landMask);
      aAlb = mix(aAlb, fc * 1.25 + uGold * 0.03, rim * 0.55 * uFacOpacity * landMask);
      float coast = 1.0 - abs(landMask * 2.0 - 1.0);
      aAlb = mix(aAlb, uCoastLine, coast * 0.7);
      albedo = mix(albedo, aAlb, uAtlas);
    }

    // ---- Lighting: hillshade normalised so flat ground keeps the satellite's own brightness ----
    vec3 L = normalize(uSun);
    float diff = max(dot(N, L), 0.0);
    float shade = clamp(0.38 + 0.62 * diff / max(L.y, 0.05), 0.22, 1.45);
    float hemi = 0.5 + 0.5 * N.y;
    vec3 lit = albedo * mix(vec3(1.0), uSunColor, 0.25) * shade * (0.92 + 0.08 * hemi);
    vec3 V = normalize(cameraPosition - vWorld);
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), 220.0) * 0.9 * (1.0 - landMask) * (1.0 - uAtlas);
    float fres = pow(1.0 - max(dot(V, N), 0.0), 5.0) * (1.0 - landMask) * 0.25;
    lit += uSunColor * spec + uSkyColor * fres * 0.4;

    // ---- Rivers (Natural Earth), drawn softly over the imagery ----
    vec4 ov = texture2D(uOverlay, uv);
    lit = mix(lit, mix(ov.rgb, uRiverA, uAtlas), ov.a * uOverlayOpacity);
    // The map fades into the sea colour at its outer edge, so there is never a hard cut-off.
    float edge = min(${(MAP_W / 2).toFixed(4)} - abs(vWorld.x), ${(MAP_H / 2).toFixed(4)} - abs(vWorld.z));
    lit = mix(uSeaA * 0.8, lit, smoothstep(0.0, 2.2, edge));

    if (uSnow > 0.001) {
      float bare = smoothstep(0.72, 0.5, n.y); // rock shows where it is steep
      lit = mix(lit, vec3(0.74, 0.79, 0.86) * shade * 0.8, uSnow * landMask * (0.9 - 0.55 * bare));
    }
    lit = mix(lit, mix(dot(lit, vec3(0.2126, 0.7152, 0.0722)) * vec3(1.1, 1.0, 0.72), lit, 0.5), uBoard.w * smoothstep(-0.02, 0.02, lit.g - lit.b)) * uBoard.rgb;
    gl_FragColor = vec4(lit, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

function imageTexture(img, { srgb = true, mips = true, aniso = 8 } = {}) {
  const t = new THREE.Texture(img);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = aniso;
  t.generateMipmaps = mips;
  t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.needsUpdate = true;
  return t;
}
function canvasTexture(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/**
 * Chunk geometry sampled from the elevation grid (bilinear between cell centres), with a skirt
 * hanging below its rim so neighbouring chunks drawn at different levels of detail never show a
 * crack between them. Only positions: the shader takes texture coordinates from the world position
 * and the relief normal from the normal map.
 */
const SKIRT = 0.12;
function chunkGeometry(dem, r, c, seg) {
  const w0 = -MAP_W / 2 + (c / GRID) * MAP_W, z0 = -MAP_H / 2 + (r / GRID) * MAP_H;
  const cw = MAP_W / GRID, ch = MAP_H / GRID;
  const segX = seg, segZ = Math.max(2, Math.round(seg * (ch / cw)));
  const nx = segX + 1, nz = segZ + 1;
  const rim = 2 * (segX + segZ);
  const pos = new Float32Array((nx * nz + rim) * 3);
  const H = dem.heights, W = dem.w, HH = dem.h;
  const height = (x, z) => {
    let fx = ((x + MAP_W / 2) / MAP_W) * W - 0.5, fy = ((z + MAP_H / 2) / MAP_H) * HH - 0.5;
    fx = Math.min(Math.max(fx, 0), W - 1.001); fy = Math.min(Math.max(fy, 0), HH - 1.001);
    const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0, i = y0 * W + x0;
    return (H[i] * (1 - tx) + H[i + 1] * tx) * (1 - ty) + (H[i + W] * (1 - tx) + H[i + W + 1] * tx) * ty;
  };
  for (let j = 0; j < nz; j++) {
    const z = z0 + (j / segZ) * ch;
    for (let i = 0; i < nx; i++) {
      const x = w0 + (i / segX) * cw, k = (j * nx + i) * 3;
      pos[k] = x; pos[k + 1] = height(x, z); pos[k + 2] = z;
    }
  }
  const idx = [];
  for (let j = 0; j < segZ; j++) for (let i = 0; i < segX; i++) {
    const a = j * nx + i, b = a + 1, d = a + nx, e = d + 1;
    idx.push(a, d, b, b, d, e);
  }
  // Skirt: walk the rim (top edge, right, bottom, left) and drop a copy of each vertex.
  const ring = [];
  for (let i = 0; i < segX; i++) ring.push(i);
  for (let j = 0; j < segZ; j++) ring.push(j * nx + segX);
  for (let i = segX; i > 0; i--) ring.push(segZ * nx + i);
  for (let j = segZ; j > 0; j--) ring.push(j * nx);
  const base = nx * nz;
  ring.forEach((v, n) => {
    const k = (base + n) * 3;
    pos[k] = pos[v * 3]; pos[k + 1] = pos[v * 3 + 1] - SKIRT; pos[k + 2] = pos[v * 3 + 2];
  });
  for (let n = 0; n < rim; n++) {
    const a = ring[n], b = ring[(n + 1) % rim], a2 = base + n, b2 = base + ((n + 1) % rim);
    idx.push(a, b, a2, b, b2, a2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

// Levels of detail per chunk (segments along a chunk's width). Each divides the next, so a chunk's
// rim vertices line up with its neighbour's; skirts hide the rest. A chunk takes the coarsest level
// whose grid cells stay under LOD_PX screen pixels: the relief shading comes from the normal map, so
// geometry only has to carry silhouettes and parallax, and sub-pixel triangles (which made the GPU
// shade every pixel several times over) are gone.
const LODS_DESKTOP = [64, 192, 384];
const LODS_PHONE = [32, 96, 192];
const LOD_PX = 9;
const LOD_PX_PHONE = 14;

/** Terrain mesh built from the real elevation model, textured with satellite imagery. */
export default function Terrain() {
  const isMobile = useStore((s) => s.isMobile);
  const setTerrainReady = useStore((s) => s.setTerrainReady);
  const data = useMapData();
  const gl = useThree((s) => s.gl);
  const sat0 = useRef(null);
  // Sharp imagery at glancing angles: as much anisotropic filtering as the GPU offers (phones 4x).
  const aniso = Math.min(isMobile ? 4 : 16, gl.capabilities.getMaxAnisotropy());

  const built = useMemo(() => {
    if (!data) return null;
    const { dem } = data;
    const lods = isMobile ? LODS_PHONE : LODS_DESKTOP;
    const chunks = [];
    for (let r = 0; r < GRID; r++) for (let c = 0; c < GRID; c++) {
      const geos = lods.map(() => null);
      geos[0] = chunkGeometry(dem, r, c, lods[0]);
      chunks.push({ r, c, name: `sat-2-${r}-${c}`, geos, level: 0, geometry: geos[0], mesh: null, tex: null, loading: false, mix: 0, want: false });
    }
    const normalTex = imageTexture(data.normals, { srgb: false, aniso });
    const auxTex = imageTexture(data.aux, { srgb: false, mips: true, aniso });
    const ow = isMobile ? 2048 : 4096;
    const overlay = canvasTexture(paintOverlay(data, ow, Math.round(ow * (MAP_H / MAP_W))));
    overlay.anisotropy = aniso;
    const fills = new FillLayer({ globalSize: isMobile ? 2048 : 4096, windowSize: 2048 });
    const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    blank.needsUpdate = true;
    const shared = {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uSat0: { value: blank },
      uNormal: { value: normalTex },
      uAux: { value: auxTex },
      uOverlay: { value: overlay },
      uFacGA: { value: fills.global[0].texture },
      uFacGB: { value: fills.global[1].texture },
      uFacWA: { value: fills.window[0].texture },
      uFacWB: { value: fills.window[1].texture },
      uFacWin: { value: new THREE.Vector4(0, 0, 1, 1) },
      uFacTaps: { value: isMobile ? 4 : 8 },
      uFacMix: { value: 0 },
      uFacOpacity: { value: 0 },
      uFacStrength: { value: 0.62 },
      uOverlayOpacity: { value: 0.55 },
      uTime: { value: 0 },
      uDetail: { value: isMobile ? 0.6 : 1 },
      uSun: { value: MAP_SUN.clone() },
      uSunColor: { value: new THREE.Color('#fff4e0') },
      uSkyColor: { value: new THREE.Color('#a9bedc') },
      uHole: { value: new THREE.Vector4(0, 0, 0, 0.05) },
      uAtlas: { value: 1 },
      uBoard: { value: new THREE.Vector4(1, 1, 1, 0) },
      uSnow: { value: 0 },
      uInland: { value: 0 },
      uLandA: { value: new THREE.Color('#0d1729') },
      uLandB: { value: new THREE.Color('#1c2a45') },
      uSeaA: { value: new THREE.Color('#03060d') },
      uSeaB: { value: new THREE.Color('#0a1628') },
      uGold: { value: new THREE.Color('#e3b45c') },
      uCoastLine: { value: new THREE.Color('#4a5d80') },
      uRiverA: { value: new THREE.Color('#2a4a7a') },
    };
    for (const ch of chunks) {
      const u0 = ch.c / GRID, v0 = 1 - (ch.r + 1) / GRID;
      ch.material = new THREE.ShaderMaterial({
        vertexShader: vert,
        fragmentShader: frag,
        fog: true,
        uniforms: { ...shared, uSatHi: { value: blank }, uHiMix: { value: 0 }, uHiRect: { value: new THREE.Vector4(u0, v0, GRID, GRID) } },
      });
    }
    terrainShared.current = shared;
    return { chunks, shared, normalTex, auxTex, overlay, fills, blank, lods, dem };
  }, [data, isMobile]); // eslint-disable-line react-hooks/exhaustive-deps

  // Overview satellite image first; the terrain counts as ready once it is on screen.
  useEffect(() => {
    if (!built) return undefined;
    let alive = true;
    loadImageAsset('sat-0').then((img) => {
      if (!alive) return;
      const t = imageTexture(img, { aniso });
      sat0.current = t;
      built.shared.uSat0.value = t;
      requestAnimationFrame(() => setTerrainReady(true));
    }).catch((e) => useStore.getState().setDataError(String(e.message || e)));
    return () => {
      alive = false;
      built.chunks.forEach((ch) => { ch.geos.forEach((g) => g?.dispose()); ch.material.dispose(); ch.tex?.dispose(); });
      built.normalTex.dispose(); built.auxTex.dispose(); built.overlay.dispose(); built.blank.dispose();
      built.fills.dispose();
      sat0.current?.dispose();
    };
  }, [built, setTerrainReady]); // eslint-disable-line react-hooks/exhaustive-deps

  const painted = useRef([null, null]);
  const opacity = useRef(0);
  const lodClock = useRef(0);
  const tmpBox = useMemo(() => new THREE.Box3(), []);
  const tmpDir = useMemo(() => new THREE.Vector3(), []);
  useFrame((state, dt) => {
    if (!built || !data) return;
    const st = useStore.getState();
    const sh = built.shared;

    // ---- Around a replay board the land takes the battle's own light ----
    const bb = st.viewMode === 'replay' && st.replay ? BATTLE_BY_ID[st.replay.battleId] : null, bl = bb && battleLight(bb), bk = 1 - Math.exp(-dt * 4);
    sh.uSun.value.lerp(bl ? bl.dir : MAP_SUN, bk);
    sh.uInland.value += ((bb && inlandField(bb) ? 1 : 0) - sh.uInland.value) * bk;
    sh.uSnow.value += ((bl?.snowy ? 1 : 0) - sh.uSnow.value) * bk;
    sh.uBoard.value.lerp(bl ? boardTint.set(bl.land.r, bl.land.g, bl.land.b, 1) : boardTint.set(1, 1, 1, 0), bk);

    // ---- Border fills (GPU layers) ----
    const { a, b, t } = bordersBlend(settledYear(st.year, st.playing), st.playing ? st.speed : 0);
    const need = [a, b];
    const F = built.fills;
    if (F.years[0] === need[1] && F.years[1] === need[0] && need[0] !== need[1]) F.swap();
    const snaps = need.map((y) => (y == null ? null : getSnapshot(y)));
    for (let slot = 0; slot < 2; slot++) {
      if (snaps[slot] && F.years[slot] !== snaps[slot].year && mayBuild(state.clock.elapsedTime)) F.setSnapshot(state.gl, slot, snaps[slot]);
    }
    painted.current = [...F.years];
    if (painted.current[0] != null) {
      // Window centred where the camera looks (ray through the screen centre onto the ground).
      const cam = state.camera;
      cam.getWorldDirection(tmpDir);
      const tHit = tmpDir.y < -0.02 ? -cam.position.y / tmpDir.y : 30;
      const cx = cam.position.x + tmpDir.x * tHit, cz = cam.position.z + tmpDir.z * tHit;
      const dist = Math.hypot(cam.position.x - cx, cam.position.y, cam.position.z - cz);
      F.updateWindow(state.gl, [snaps[0] || null, snaps[1] || null].map((sn, i) => (sn && F.years[i] === sn.year ? sn : null)), cx, cz, Math.min(60, dist * 2.4));
      sh.uFacWin.value.set(F.rect.x, F.rect.y, 1 / F.rect.z, 1 / F.rect.w);
      sh.uFacGA.value = F.global[0].texture; sh.uFacGB.value = F.global[1].texture;
      sh.uFacWA.value = F.window[0].texture; sh.uFacWB.value = F.window[1].texture;
    }
    const dim = st.selectedId ? 0.8 : 1;
    const target = st.showFactions && st.viewMode === 'map' && painted.current[0] != null ? 1.0 * dim : 0;
    opacity.current += (target - opacity.current) * Math.min(1, dt * 4);
    sh.uFacMix.value = painted.current[1] === b && b != null ? t : 0;
    sh.uFacOpacity.value = opacity.current;
    sh.uFacStrength.value = THREE.MathUtils.lerp(0.36, 0.62, THREE.MathUtils.smoothstep(state.camera.position.y, 0.8, 5));
    sh.uTime.value = state.clock.elapsedTime;
    // Atlas style when zoomed out, satellite imagery as you come close (or always, if chosen).
    {
      const h = state.camera.position.y;
      const goal = st.mapStyle === 'satellite' || st.viewMode !== 'map' ? 0 : THREE.MathUtils.smoothstep(h, 2.2, 7.5);
      sh.uAtlas.value += (goal - sh.uAtlas.value) * Math.min(1, dt * 5);
    }
    // Rivers are painted at 1 km/px: softer close in, where they would read as blurred bands.
    sh.uOverlayOpacity.value = (st.viewMode === 'map' ? 0.5 : 0.25) * THREE.MathUtils.lerp(0.45, 1, THREE.MathUtils.smoothstep(state.camera.position.y, 1, 4));

    // ---- Satellite level of detail ----
    lodClock.current += dt;
    const cam = state.camera.position;
    const maxHi = isMobile ? 2 : 6;
    if (lodClock.current > 0.25) {
      lodClock.current = 0;
      const ranked = built.chunks.map((ch) => {
        tmpBox.copy(ch.geos[0].boundingBox);
        return { ch, d: tmpBox.distanceToPoint(cam) };
      }).sort((p, q) => p.d - q.d);
      ranked.forEach(({ ch, d }, i) => { ch.want = i < maxHi && d < (isMobile ? 4.5 : 9); });
      // Load at most one tile at a time, nearest first.
      if (!built.chunks.some((ch) => ch.loading)) {
        const next = ranked.find(({ ch }) => ch.want && !ch.tex);
        if (next) {
          const ch = next.ch;
          ch.loading = true;
          loadImageAsset(ch.name).then((img) => {
            ch.tex = imageTexture(img, { aniso });
            ch.material.uniforms.uSatHi.value = ch.tex;
          }).catch((e) => console.warn('[satellite]', e)).finally(() => { ch.loading = false; });
        }
      }
    }
    // ---- Geometry level of detail (screen-space cell size; at most one new level built per frame) ----
    {
      const cam3 = state.camera;
      const pxPerUnitK = state.size.height / (2 * Math.tan(THREE.MathUtils.degToRad(cam3.fov / 2)));
      const cw = MAP_W / GRID;
      let builtOne = false;
      for (const ch of built.chunks) {
        const d = Math.max(0.05, ch.geos[0].boundingBox.distanceToPoint(cam3.position));
        const pxPerUnit = pxPerUnitK / d;
        let want = built.lods.length - 1;
        const lim = isMobile ? LOD_PX_PHONE : LOD_PX;
        for (let l = 0; l < built.lods.length; l++) if ((cw / built.lods[l]) * pxPerUnit <= lim) { want = l; break; }
        // Hysteresis: only step down a level once it is clearly enough.
        if (want < ch.level && (cw / built.lods[ch.level - 1]) * pxPerUnit > lim * 0.8) want = ch.level;
        if (!ch.geos[want] && !builtOne) { ch.geos[want] = chunkGeometry(built.dem, ch.r, ch.c, built.lods[want]); builtOne = true; }
        let use = want;
        while (!ch.geos[use]) use -= 1;
        if (use !== ch.level && ch.mesh) { ch.level = use; ch.mesh.geometry = ch.geos[use]; }
        // Levels far from what is needed are freed again (the coarsest always stays).
        for (let l = 1; l < ch.geos.length; l++) if (ch.geos[l] && l > want + 1) { ch.geos[l].dispose(); ch.geos[l] = null; }
      }
    }

    for (const ch of built.chunks) {
      const goal = ch.want && ch.tex ? 1 : 0;
      ch.mix += (goal - ch.mix) * Math.min(1, dt * 3);
      if (goal === 0 && ch.mix < 0.01 && ch.tex) {
        // Free GPU memory for tiles that have been far away for a while.
        ch.idle = (ch.idle || 0) + dt;
        if (ch.idle > 8) { ch.tex.dispose(); ch.tex = null; ch.material.uniforms.uSatHi.value = built.blank; ch.idle = 0; }
      } else ch.idle = 0;
      ch.material.uniforms.uHiMix.value = ch.mix;
    }
  });

  if (!built) return null;
  return (
    <group>
      {built.chunks.map((ch) => (
        <mesh key={ch.name} ref={(m) => { ch.mesh = m; if (m) m.geometry = ch.geos[ch.level] || ch.geos[0]; }} geometry={ch.geos[0]} material={ch.material} name="terrain" raycast={noRaycast} />
      ))}
    </group>
  );
}

/** Uniforms shared by every terrain chunk (sun, hole, time …), for other components. */
export const terrainShared = { current: null };
/** Cuts a hole in the map terrain under the close-up ground patch (radius 0 removes it). */
export function setTerrainHole(x, z, r) {
  terrainShared.current?.uHole.value.set(x, z, r, 0.04);
}
/** Trims the map's terrain above height y inside a replay board's square (half 0: no longer). */
export function setTerrainBoard(x, z, half, y) {
  const h = terrainShared.current?.uHole.value;
  if (h && (half > 0 || h.z < 0)) h.set(x, z, -half, y);
}

