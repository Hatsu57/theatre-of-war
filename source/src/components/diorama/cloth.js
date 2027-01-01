// The soldiers' clothes seen close to: folds and seams from a map (tools/blender/folds_map.py), woven yarn,
// bound and stitched edges, the opening at the neck or down the front, patches, and the wear of a campaign.
// All of it is worked out on the garment as it hangs at rest (vRest: heights of a man, soles 0, belt 0.60,
// neck 0.86), so it lies still on the cloth however the man moves.
import * as THREE from 'three';

/** How strongly the folds show on each garment (0: none; the parts of figures.js by name). */
export const FOLD = { tunic: 1, tunicA: 1, tunicB: 1, coat: 0.62, dolama: 0.72, jack: 0.28, surcoat: 0.9, hose: 0.5, trousers: 1, salvar: 0.95, skirt: 0.8, skirtlong: 0.8, skirtshort: 0.7, coatskirt: 0.7, coattuck: 0.6, cuffs: 0.3, collar: 0.04, fullbreech: 1, bandcollar: 0.05,
  uniform: 0.5, greatcoat: 0.62, waisthem: 0.2, cuffround: 0.1, cuffboot: 0.12, lapellong: 0.08, lapelaway: 0.08, plastron: 0.08, vest: 0.25, tucked: 1, bloused: 1, breeches: 0.45, breechesb: 0.45, longskirt: 0.5, longskirtturn: 0.1, tails: 0.35, tailsturn: 0.08, capote: 0.6, capoteturn: 0.3, fallcollar: 0.04, straps: 0.05, pockets: 0.08, flaps: 0.05, gaiterlong: 0.3, gaiterhalf: 0.25, anklet: 0.06, puttee: 0.06 };

let weave = null;
/** A tile of twilled wool, 16 threads each way. r, g: slope; b: height; a: how light this bit of yarn is. */
export function weaveTexture() {
  if (weave) return weave;
  const N = 128, T = 16, H = new Float32Array(N * N), D = new Uint8Array(N * N * 4);
  let s = 77; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const warp = Array.from({ length: T }, () => [rnd(), rnd()]), weft = Array.from({ length: T }, () => [rnd(), rnd()]);
  const tone = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x + 0.5) / N * T, v = (y + 0.5) / N * T, i = Math.floor(u), j = Math.floor(v), over = (i + j * 1) % 4 < 2; // a twill: the diagonal of most woollen cloth
    const a = over ? u - i : v - j, [k, m] = over ? warp[i] : weft[j], along = over ? v : u;
    const round = Math.sqrt(Math.max(0, 1 - (2 * a - 1) ** 2)), ply = 0.12 * Math.sin((a * 1.2 + along * 1.6) * 6.283);
    H[y * N + x] = round * (0.8 + 0.4 * k) + ply * round + 0.08 * rnd();
    tone[y * N + x] = 0.5 + 0.34 * (m - 0.5) * 2 * 0.8 + 0.22 * (rnd() - 0.5);
  }
  const at = (x, y) => H[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = (y * N + x) * 4, b = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
    D[o] = b(0.5 + (at(x + 1, y) - at(x - 1, y)) * 0.42); D[o + 1] = b(0.5 + (at(x, y + 1) - at(x, y - 1)) * 0.42); D[o + 2] = b(at(x, y) * 0.75); D[o + 3] = b(tone[y * N + x]);
  }
  weave = new THREE.DataTexture(D, N, N, THREE.RGBAFormat);
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping; weave.magFilter = THREE.LinearFilter; weave.minFilter = THREE.LinearMipmapLinearFilter; weave.generateMipmaps = true; weave.anisotropy = 4; weave.needsUpdate = true;
  return weave;
}

/** How a figure's clothes are cut: { open: 0 none, 1 slit at the neck, 2 down the front; trim, patch: share of the men }. */
export function tailorOf(spec) {
  const { year, nation, body } = spec, o = spec.kit?.outfit, own = o && o.dyes && !o.silk;
  if (body.cut) return new THREE.Vector4(0, 0, year < 1914 ? 0.03 : 0.02, 0.5); // (a tailored coat: its front is a real edge)
  const open = body.wear === 'dolama' ? 0 : body.wear === 'jack' || year >= 1420 ? 2 : 1;
  // tablet-woven bands at neck, cuff and hem on the better tunics of the early Middle Ages
  const trim = o || year < 300 ? 0 : year < 1100 ? (['viking', 'saxon', 'byzantine', 'denmark', 'germanic', 'france'].includes(nation) ? 0.4 : 0.22) : year < 1250 ? 0.15 : 0;
  const patch = own && body.wear !== 'dolama' ? 0.4 : year < 1700 ? 0.16 : year < 1914 ? 0.05 : 0.03;
  return new THREE.Vector4(o && body.wear === 'tunic' ? 1 : open, trim, patch, year < 1700 ? 1 : 0.55);
}

export const CLOTH_PARS = /* glsl */ `
uniform sampler2D uFolds;
uniform sampler2D uWeave;
uniform float uFoldOn;
uniform vec4 uTailor;     // opening, share of men with woven bands, with patches; coarseness of the cloth
varying float vLayer;     // whole numbers, so that every pixel of a man reads the same: 2 x his seed (in 997 parts), + 1 on a skirt
float tcSeed() { return floor(floor(vLayer) * 0.5) / 997.0; }
bool tcSkirt() { return mod(floor(vLayer), 2.0) > 0.5; }
vec2 tcSlope;             // change of the cloth's height across one pixel, to the right and up
float tcHollow, tcYarn, tcTone, tcEdge, tcStitch, tcBand, tcPatch, tcRub, tcPx;
vec2 tcAlong;             // on a woven band: along it (in body heights) and across it (0 at the edge of the cloth, 1 at its own)
float tcRand(float n) { return fract(sin(n * 78.233 + 3.71) * 43758.5453); }
/** A line of half width w at distance d, as soft as a pixel is wide, fading out when it is thinner than one. */
float tcLine(float d, float w, float px) { return (1.0 - smoothstep(w, w + px, abs(d))) * clamp(2.0 * w / px, 0.0, 1.0); }
/** Stitches along a seam, per apart; too fine to be told apart they run into a line. */
float tcSewn(float at, float per, float px) { return mix(0.6, step(0.38, fract(at / per)), smoothstep(2.5, 5.0, per / px)); }
void twTailor(int m, vec3 p, vec3 dx, vec3 dy) {
  tcPx = length(dx) + length(dy); tcSlope = vec2(0.0); tcHollow = 0.5; tcYarn = 0.5; tcTone = 0.5; tcEdge = tcStitch = tcBand = tcPatch = tcRub = 0.0; tcAlong = vec2(0.0);
  if (uFoldOn < 0.5 || vTex.y <= 0.0 && !tcSkirt()) return;
  bool skirt = tcSkirt(), sleeve = !skirt && vTex.x > 0.5, leg = m == 20;
  float side = p.x < 0.0 ? -1.0 : 1.0, seed = tcSeed(), px = max(length(dx), length(dy)), sew = 0.0024 * uTailor.w; // 4 mm to the stitch, 2 in a tailored uniform
  vec2 size, cell, r, rx, ry; float v, vx, vy;
  if (leg) {
    float k = (p.y - 0.287) / 0.25; vec2 c = p.y > 0.287 ? mix(vec2(0.058, 0.004), vec2(0.052, 0.0), k) : mix(vec2(0.058, 0.004), vec2(0.06, 0.0), -k);
    r = vec2(p.x * side - c.x, p.z - c.y); rx = vec2(dx.x * side, dx.z); ry = vec2(dy.x * side, dy.z);
    size = vec2(0.34, 0.50); cell = vec2(0.0, 0.5); v = (p.y - 0.066) / 0.50; vx = dx.y / 0.50; vy = dy.y / 0.50;
  } else if (sleeve) {
    float k = (p.y - 0.632) / 0.168; vec2 c = p.y > 0.632 ? mix(vec2(0.130, -0.004), vec2(0.112, 0.0), k) : mix(vec2(0.130, -0.004), vec2(0.135, 0.0), -k);
    r = vec2(c.x - p.x * side, p.z - c.y); rx = vec2(-dx.x * side, dx.z); ry = vec2(-dy.x * side, dy.z);
    size = vec2(0.25, 0.33); cell = vec2(0.5, 0.0); v = (0.80 - p.y) / 0.33; vx = -dx.y / 0.33; vy = -dy.y / 0.33;
  } else {
    r = vec2(p.x, p.z - 0.002); rx = dx.xz; ry = dy.xz;
    if (skirt) { size = vec2(0.75, 0.27); cell = vec2(0.5, 0.5); v = 1.0 - (0.60 - p.y) / 0.27; vx = dx.y / 0.27; vy = dy.y / 0.27; }
    else { size = vec2(0.66, 0.30); cell = vec2(0.0); v = (p.y - 0.56) / 0.30; vx = dx.y / 0.30; vy = dy.y / 0.30; }
  }
  float q = max(dot(r, r), 1e-5), u = atan(r.x, r.y) / 6.2831853 + 0.5;
  float ux = (r.y * rx.x - r.x * rx.y) / q / 6.2831853, uy = (r.y * ry.x - r.x * ry.y) / q / 6.2831853;
  float k = skirt ? 0.8 : vTex.y, hem = skirt ? 1.0 - vTex.y : 1.0; // hem: share of the skirt's length from its edge
  // every man's folds lie a little differently: half of them mirrored, and turned a few degrees
  float flip = tcRand(seed * 31.0) > 0.5 && !sleeve && !leg ? -1.0 : 1.0;
  float uu = (u - 0.5) * flip + 0.5 + (sleeve || leg ? 0.07 * (tcRand(seed * 13.0) - 0.5) : 0.0);
  vec2 g1 = vec2(ux * flip, vx), g2 = vec2(uy * flip, vy);
  if (v > 0.0 && v < 1.0 || skirt) {
    // (inside its square of the map, a little off the edges so that the neighbours do not bleed in)
    float vv = clamp(v, 0.012, 0.988), uf = clamp(fract(uu), 0.004, 0.996);
    float lim = 0.03, s1 = min(1.0, lim / max(length(g1), 1e-5)), s2 = min(1.0, lim / max(length(g2), 1e-5));
    vec3 f = textureGrad(uFolds, cell + 0.5 * vec2(uf, vv), 0.5 * g1 * s1, 0.5 * g2 * s2).rgb;
    float soft = clamp(0.055 / max(length(g1), length(g2)) - 0.2, 0.0, 1.0) * (skirt ? 1.0 : smoothstep(0.0, 0.05, v) * smoothstep(1.0, 0.95, v));
    vec2 h = (f.rg - 0.50196) * 2.0 * size * k * soft;
    tcSlope = vec2(dot(h, g1), dot(h, g2));
    tcHollow = mix(0.5, f.b, min(1.0, k * 1.15) * soft);
  }
  #ifndef TW_LITE
  // yarn: a good millimetre to the thread, whole numbers of tiles round the body so that it joins
  float n = floor(size.x / (0.0125 * mix(0.7, 1.0, uTailor.w)) + 0.5), nv = n * size.y / size.x;
  vec2 t1 = vec2(ux * n, vx * nv), t2 = vec2(uy * n, vy * nv);
  vec4 w = textureGrad(uWeave, vec2(u * n, v * nv), t1 * 1.5, t2 * 1.5);
  float thread = smoothstep(1.0, 3.2, 0.0625 / max(max(length(t1), length(t2)), 1e-5)); // seen only where a thread is wider than a pixel
  vec2 ws = (w.rg - 0.50196) * 2.0;
  tcSlope += vec2(dot(ws * size, vec2(ux, vx)), dot(ws * size, vec2(uy, vy))) * 0.13 * uTailor.w * thread;
  tcYarn = mix(0.5, w.b, thread);
  // slubs: homespun yarn is thick and thin by turns, which shows from further off as fine streaks both ways
  vec2 k1 = vec2(floor(n * 0.14) + 1.0, nv * 0.60), k2 = vec2(floor(n * 0.60) + 1.0, nv * 0.14);
  float slub = textureGrad(uWeave, vec2(u, v) * k1, vec2(ux, vx) * k1, vec2(uy, vy) * k1).a + textureGrad(uWeave, vec2(u, v) * k2 + 0.37, vec2(ux, vx) * k2, vec2(uy, vy) * k2).a - 1.0;
  tcTone = mix(0.5, w.a, 0.35 + 0.65 * thread) + slub * 0.55;
  #endif
  // ---- edges ----
  float edge = 1.0; // distance from the nearest bound edge
  bool chest = !skirt && !sleeve && !leg;
  if (chest && p.y > 0.8 && abs(p.x) < 0.062) edge = (0.862 - 0.42 * p.z - p.y) * 0.92;
  if (sleeve) edge = p.y - 0.484;
  if (skirt) edge = hem * 0.22;
  if (leg) edge = p.y - 0.070;
  float slit = 9.0;
  if (uTailor.x > 0.5 && p.z > 0.03 && !sleeve && !leg) {
    float low = uTailor.x > 1.5 ? -1.0 : 0.792; // to the breast, or all the way down
    float x0 = uTailor.x > 1.5 ? -0.0085 : 0.001 * sin(p.y * 90.0), d = p.x - x0;
    slit = length(vec2(d, max(low - p.y, 0.0)));
    if (uTailor.x > 1.5) { // one front laps over the other
      float lap = smoothstep(px, -px, d - 0.0008) * smoothstep(-0.005, 0.0, d);
      tcEdge = max(tcEdge, tcLine(d, 0.0009, px)); tcSlope += vec2(dx.x, dy.x) * lap * 0.30; tcStitch = max(tcStitch, tcLine(d + 0.0060, 0.0004, px) * tcSewn(p.y, sew, px) * uTailor.w);
    } else { tcEdge = max(tcEdge, tcLine(slit, 0.0013, px)); edge = min(edge, slit); }
  }
  float wide = uTailor.x > 1.5 ? 0.0065 : 0.0085;
  #ifdef TW_LITE
  if (!leg) tcEdge = max(tcEdge, tcLine(edge - wide + 0.0012, 0.0006, px) * 0.6);
  #else
  if (!leg && edge < 0.03) {
    float ed = edge - wide;
    tcStitch = max(tcStitch, tcLine(ed, 0.0004, px) * tcSewn(skirt || sleeve ? u * size.x : p.y + p.x, sew, px) * 0.8 * uTailor.w);
    tcEdge = max(tcEdge, tcLine(ed + 0.0012, 0.0006, px) * 0.45);
    if (tcRand(seed * 57.0) < uTailor.y && slit > 0.0) {
      tcBand = 1.0 - smoothstep(wide * 1.12 - px, wide * 1.12 + px, edge);
      tcAlong = vec2(sleeve || skirt ? u * floor(size.x * 118.0 + 0.5) / 118.0 : slit < 0.03 && slit <= edge + 0.0002 ? p.y : atan(p.x, p.z - 0.004) * 0.045857, clamp(edge / (wide * 1.12), 0.0, 1.0));
    }
  }
  // ---- patches: a square of other cloth sewn over a hole, at the elbow, the knee or on the skirt ----
  float pr = tcRand(seed * 91.0);
  if (pr < uTailor.z) {
    float which = tcRand(seed * 23.0); vec2 c = vec2(-9.0), hs = vec2(0.017 + 0.007 * which, 0.019);
    if (sleeve && which < 0.45 && side * (which - 0.2) > 0.0) c = vec2(0.27, 0.54);
    if (leg && which > 0.3 && which < 0.8 && side * (which - 0.55) > 0.0) c = vec2(0.5, 0.45);
    if (skirt && which > 0.6) c = vec2(0.36 + 0.3 * tcRand(seed * 5.0), 0.42);
    vec2 d = (vec2(u, v) - c) * size; float an = 0.25 * (pr / uTailor.z - 0.5); d = mat2(cos(an), -sin(an), sin(an), cos(an)) * d;
    vec2 b = abs(d) - hs; float o = max(b.x, b.y);
    tcPatch = 1.0 - smoothstep(-px, px, o);
    tcEdge = max(tcEdge, tcLine(o, 0.0007, px) * 0.8);
    tcStitch = max(tcStitch, tcLine(o + 0.0026, 0.0005, px) * tcSewn(abs(d.x) > abs(d.y) ? d.y : d.x, 0.0034, px));
  }
  #endif
  // rubbed and dusty where cloth wears: elbows, knees, cuffs and the hem
  tcRub = sleeve ? max(exp(-pow((v - 0.54) / 0.11, 2.0)) * smoothstep(0.45, 0.2, abs(fract(u + 0.25) - 0.5)), smoothstep(0.03, 0.0, edge)) : leg ? exp(-pow((v - 0.46) / 0.09, 2.0)) * smoothstep(0.3, 0.1, abs(u - 0.5)) : skirt ? smoothstep(0.35, 0.0, hem) : smoothstep(0.02, 0.0, edge) * 0.7;
}
/** The sett of a Highland plaid: broad dark stripes crossed by narrow ones. */
vec3 tcTartan(vec3 c, vec3 p) {
  vec2 q = vec2(atan(p.x, p.z - 0.002) * 4.1380286, p.y * 27.0 + 0.3), f = fract(q); float w = clamp(fwidth(p.y) * 27.0 * 1.5, 0.004, 0.5);
  vec2 dark = smoothstep(0.02, 0.02 + w, f) * (1.0 - smoothstep(0.40, 0.40 + w, f)), thin = smoothstep(0.66, 0.66 + w, f) * (1.0 - smoothstep(0.73, 0.73 + w, f)), pale = smoothstep(0.86, 0.86 + w, f) * (1.0 - smoothstep(0.885, 0.885 + w, f));
  vec3 a = mix(c, vec3(0.030, 0.050, 0.034), dark.x), b = mix(c, vec3(0.030, 0.050, 0.034), dark.y);
  a = mix(a, vec3(0.022, 0.028, 0.055), thin.x); b = mix(b, vec3(0.022, 0.028, 0.055), thin.y); a = mix(a, vec3(0.34, 0.27, 0.10), pale.x * 0.8); b = mix(b, vec3(0.34, 0.27, 0.10), pale.y * 0.8);
  return mix(a, b, 0.5);
}
/** The cloth's colour with all that on it. */
vec3 twClothColour(vec3 c, int m, vec3 p) {
  float wear = vInst.y, seed = tcSeed(), lum = dot(c, vec3(0.3, 0.55, 0.15)), big = twN3(p * 21.0 + seed * 37.0), mid = twN3(p * 64.0 + seed * 11.0);
  if (m == 21) c = tcTartan(c, p);
  // hand-dyed wool: uneven, and every yarn a little different
  c *= 0.86 + 0.26 * big;
  float yarn = (tcTone - 0.5) * (m == 19 ? 0.08 : 0.24) * mix(0.6, 1.0, uTailor.w);
  c = c * (1.0 + yarn) + vec3(1.0, 0.92, 0.78) * max(yarn, 0.0) * 0.05;
  c *= 0.90 + 0.20 * tcYarn;
  #ifndef TW_LITE
  if (tcPatch > 0.0) c = mix(c, mix(c * (0.62 + 0.3 * tcRand(seed * 71.0)), vec3(lum * 0.9 + 0.05) * vec3(1.08, 1.0, 0.82), 0.55), tcPatch);
  if (tcBand > 0.0) {
    // a tablet-woven band: small lozenges in two colours
    float h = tcRand(seed * 43.0); vec3 a = h < 0.34 ? vec3(0.27, 0.17, 0.055) : h < 0.67 ? vec3(0.20, 0.045, 0.033) : vec3(0.050, 0.075, 0.125), b = h < 0.5 ? vec3(0.24, 0.19, 0.115) : vec3(0.27, 0.17, 0.055);
    float t = abs(fract(tcAlong.x * 118.0) - 0.5) * 2.0, w = abs(tcAlong.y * 2.0 - 1.0), q = tcPx * 260.0, fine = clamp(1.25 - q, 0.0, 1.0), z = t + w * 1.3;
    float rhomb = (1.0 - smoothstep(0.86 - q, 0.86 + q, z)) * smoothstep(0.40 - q, 0.40 + q, z) + (1.0 - smoothstep(0.16 - q, 0.16 + q, z)), side = smoothstep(0.76 - q, 0.76 + q, w); // a lozenge with a kernel, between two plain edges
    c = mix(c, mix(b, a, mix(0.5, max(rhomb, side), fine)) * (0.80 + 0.35 * tcYarn), tcBand);
  }
  #endif
  // sun on the shoulders, grime at the edges, dust worked into the hem
  c = mix(c, c * 1.12 + 0.012, smoothstep(0.79, 0.85, p.y) * (0.4 + 0.6 * wear));
  float rub = clamp(tcRub * (0.35 + 0.85 * wear) * (0.55 + 0.8 * mid), 0.0, 1.0);
  c = mix(c, mix(vec3(lum), c, 0.55) * 0.82 + vec3(0.030, 0.025, 0.017), rub * 0.75);
  c *= 1.0 - 0.16 * wear * smoothstep(0.52, 0.75, big * 0.6 + mid * 0.4); // stains
  float soil = smoothstep(0.46, 0.78, twN3(p * 13.0 + seed * 53.0) * 0.6 + big * 0.4); // earth and smoke of the campaign, in broad patches
  c = mix(c, c * 0.62 + vec3(0.050, 0.040, 0.027), soil * (0.10 + 0.55 * wear));
  c *= mix(0.66, 1.11, smoothstep(0.10, 0.90, tcHollow));   // the bottom of a fold is dark, its ridge is not
  c *= 1.0 - 0.62 * tcEdge;
  #ifndef TW_LITE
  c = mix(c, c * 0.35 + vec3(0.26, 0.23, 0.17) * 0.65, tcStitch * 0.55);
  #endif
  return c;
}
/** Bends the light on the cloth by its folds: real slopes, so they look the same from any distance. */
vec3 twDrape(vec3 pos, vec3 n, vec3 dx, vec3 dy, float faceDirection) {
  vec3 sx = dFdx(pos), sy = dFdy(pos);
  float scale = (length(sx) + length(sy)) / max(length(dx) + length(dy), 1e-7);
  vec3 r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1) * faceDirection;
  vec2 h = tcSlope * scale;
  vec3 g = sign(det) * (h.x * r1 + h.y * r2);
  float l = length(g), most = abs(det) * 1.15; if (l > most) g *= most / l;
  return normalize(abs(det) * n - g);
}
`;
