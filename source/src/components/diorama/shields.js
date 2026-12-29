// Shields: a board of planks with an edge of leather or metal and an iron boss, painted in the shader (material 22) after the
// pictures and finds of their time, chipped and scratched. Where men brought their own shields each has his own colours: the
// painted boards of the Viking age, the twisted crosses of the Bayeux Tapestry, plain heraldic fields of the 13th century. The
// designs are made up in those manners, not copied from any one shield; no design is claimed for a particular unit or person.
import * as THREE from 'three';
import { M, col } from './soldierBody.js';
import { handXf } from './soldierGear.js';
import { B } from './soldierRig.js';

const HELD_L = { held: 'L' }, HAFT = { held: 'L', boss: true };
const IRON = col('#7b7f84'), BRASS = col('#b8953e'), LEATHER = col('#5e3f26'), LINING = col('#5b3524'); // the leather or cloth inside a small shield
const TH = 0.016; // thickness of the board
const isBrass = (c) => c && c[0] > 0.3 && c[0] > c[2] * 2.2;

/** Outline, bend across and dish of each shape, in the hand's plane: x across, y up. */
function form(name) {
  const s = new THREE.Shape(), f = { shape: s, curve: 0, dish: 0, cy: 0, hw: 0.17, hh: 0.3, mid: 0, boss: false, round: false };
  const disc = (rx, ry, dish) => { s.absellipse(0, 0, rx, ry, 0, Math.PI * 2); Object.assign(f, { dish, hw: rx, hh: ry, boss: true, round: true }); };
  switch (name) {
    case 'scutum': { const w = 0.19, h = 0.31, r = 0.02; s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h); Object.assign(f, { curve: 2.6, hw: w, hh: h, boss: true }); break; }
    case 'oval': disc(0.21, 0.29, 0.4); break;
    case 'round': disc(0.26, 0.26, 0.35); break;
    case 'targe': disc(0.18, 0.18, 0.3); break;
    case 'kite': s.moveTo(0, -0.42); s.quadraticCurveTo(0.17, -0.05, 0.17, 0.12); s.quadraticCurveTo(0.17, 0.22, 0, 0.24); s.quadraticCurveTo(-0.17, 0.22, -0.17, 0.12); s.quadraticCurveTo(-0.17, -0.05, 0, -0.42); Object.assign(f, { curve: 3.2, hh: 0.33, mid: 0.07 }); break;
    case 'heater': s.moveTo(0, -0.26); s.quadraticCurveTo(0.16, -0.1, 0.16, 0.16); s.lineTo(-0.16, 0.16); s.quadraticCurveTo(-0.16, -0.1, 0, -0.26); Object.assign(f, { curve: 2.2, cy: 0.04, hw: 0.16, hh: 0.21, mid: 0.03 }); break;
    default: disc(0.22, 0.22, 0.3);
  }
  f.bow = (x, y) => -f.curve * x * x * 0.5 - f.dish * (x * x + y * y) * 0.5;
  return f;
}
/** The outline as points in even steps, anticlockwise. */
function outline(f, lod) {
  let P = f.shape.getPoints(f.round ? [30, 11, 5][lod] : [12, 6, 3][lod]); if (P[0].distanceTo(P[P.length - 1]) < 1e-4) P = P.slice(0, -1);
  const step = [0.045, 0.09, 0.2][lod], out = [];
  P.forEach((a, i) => { const b = P[(i + 1) % P.length], n = Math.max(1, Math.ceil(a.distanceTo(b) / step - 0.2)); for (let k = 0; k < n; k++) out.push(a.clone().lerp(b, k / n)); });
  if (THREE.ShapeUtils.isClockWise(out)) out.reverse();
  return out;
}
/** Board from rings between the middle and the rim, so that it curves smoothly. aTex: x, y (+10 on the inner side), share of the way to the edge. */
function board(f, out, lod, fine) {
  const c = new THREE.Vector2(); new THREE.Box2().setFromPoints(out).getCenter(c);
  const n = out.length, pos = [], tex = [], idx = [], put = (x, y, z, r, back) => { pos.push(x, y, z + f.bow(x, y)); tex.push(x, y + (back ? 10 : 0), r); };
  const sheet = (rings, zOf, back) => {
    const o = pos.length / 3; put(c.x, c.y, zOf(0), 0, back);
    for (const r of rings) for (const q of out) put(c.x + (q.x - c.x) * r, c.y + (q.y - c.y) * r, zOf(r), r, back);
    for (let k = 0; k < n; k++) { const m = (k + 1) % n; idx.push(o, ...(back ? [o + 1 + m, o + 1 + k] : [o + 1 + k, o + 1 + m])); for (let r = 0; r < rings.length - 1; r++) { const a = o + 1 + r * n + k, b = o + 1 + r * n + m, d = a + n, e = b + n; idx.push(...(back ? [a, b, d, b, e, d] : [a, d, b, b, d, e])); } }
    return o + 1 + (rings.length - 1) * n;
  };
  const F = sheet(fine && lod < 2 ? [0.25, 0.29, 0.38, 0.42, 0.51, 0.55, 0.64, 0.68, 0.77, 0.81, 0.92, 0.985, 1] : [[0.2, 0.4, 0.6, 0.8, 0.93, 0.985, 1], [0.35, 0.7, 1], [0.6, 1]][lod], (r) => TH - (r > 0.95 ? (r - 0.95) * 0.1 : 0), false), K = sheet([[0.4, 0.75, 1], [0.7, 1], [1]][lod], () => 0, true);
  const e = pos.length / 3; for (const s of [F, K]) for (let k = 0; k < n; k++) { const i = (s + k) * 3; pos.push(pos[i], pos[i + 1], pos[i + 2]); tex.push(tex[i], out[k].y, 1); } // the edge has its own corners
  for (let k = 0; k < n; k++) { const m = (k + 1) % n; idx.push(e + k, e + n + k, e + m, e + m, e + n + k, e + n + m); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.setIndex(idx); return { g, tex };
}
/** The edging: a rod wrapped round the edge of the board, following its bend. */
function rim(f, out, m, w = 0.0046, d = 0.0032) {
  const n = out.length, pos = [], idx = [];
  for (let i = 0; i < n; i++) {
    const a = out[(i + n - 1) % n], q = out[i], b = out[(i + 1) % n], l = Math.hypot(b.x - a.x, b.y - a.y), nx = (b.y - a.y) / l, ny = -(b.x - a.x) / l;
    for (let k = 0; k < m; k++) { const t = (k / m) * Math.PI * 2, u = Math.cos(t) * w + 0.0006; pos.push(q.x + nx * u, q.y + ny * u, TH / 2 + f.bow(q.x, q.y) + Math.sin(t) * (TH / 2 + d)); }
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = i * m + k, b = i * m + ((k + 1) % m), c = ((i + 1) % n) * m + k, e = ((i + 1) % n) * m + ((k + 1) % m); idx.push(a, c, b, b, c, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * m * 2), 2)); g.setIndex(idx); return g;
}
/** The boss over the hand, with its flange and rivets. */
function boss(lod, size = 1) {
  const seg = [18, 8][lod], P = lod ? [[0.056, 0], [0.043, 0.004], [0.034, 0.022], [0, 0.032]] : [[0.0585, -0.001], [0.0585, 0.0016], [0.0455, 0.0026], [0.0435, 0.0075], [0.040, 0.0155], [0.032, 0.0245], [0.019, 0.0305], [0.007, 0.0325], [0, 0.0328]];
  return new THREE.LatheGeometry(P.map(([r, h]) => new THREE.Vector2(Math.max(r, 1e-4) * size, h * size)), seg).rotateX(Math.PI / 2);
}

export function addShield(b, sh) {
  if (!sh) return;
  const lod = b.lod, xf = handXf('L'), f = form(sh.shape), off = 0.056, out = outline(f, lod), { g, tex } = board(f, out, lod, sh.rings);
  // from the shape's plane (x across, y up, depth z) to the hand's frame: face towards +x, across = z
  const place = (q) => { const p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, off - 0.004 + p.getZ(i), p.getY(i) - f.cy, -p.getX(i)); q.computeVertexNormals(); return q; };
  place(g);
  let i = 0; // (the builder asks for the colours point by point, in order)
  b.add(g, { bone: B.handL, xf, tag: HELD_L, col: sh.col, mat: M.shield, colFn: (v, c) => {
    const k = i++ * 3; if (!sh.rings) return c;
    const r = Math.hypot(tex[k], tex[k + 1] > 5 ? tex[k + 1] - 10 : tex[k + 1]) / 0.18; if (tex[k + 1] > 5) return LINING;
    return r > 0.86 ? sh.rings[1] : lod > 1 ? sh.rings[r > 0.5 ? 0 : 1] : sh.rings[[0, 1, 2, 1, 0, 1][Math.min(5, Math.floor((r + 0.02) / 0.13))] ?? 0];
  } });
  b.parts[b.parts.length - 1].attributes.aTex.array.set(tex);
  const put = (q, c, m) => b.add(q, { bone: B.handL, xf, tag: HAFT, col: c, mat: m }), metal = (c) => (isBrass(c) ? [BRASS, M.brass] : [IRON, M.steel]);
  if (lod === 0 && (f.round || sh.shape === 'scutum')) put(place(rim(f, out, 6)), ...(isBrass(sh.rim) || sh.shape === 'scutum' ? [BRASS, M.brass] : [LEATHER, M.leather]));
  if (f.boss && lod < 2) {
    const [c, m] = metal(sh.shape === 'scutum' || sh.rings || sh.boss === 'brass' ? BRASS : null), size = sh.shape === 'targe' ? 0.72 : 1;
    put(place(boss(lod, size).translate(0, 0, TH)), c, m);
    if (!lod) for (let k = 0; k < 6; k++) { const t = (k / 6) * Math.PI * 2 + 0.3, x = Math.cos(t) * 0.0515 * size, y = Math.sin(t) * 0.0515 * size; put(place(new THREE.SphereGeometry(0.0034, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(x, y, TH + 0.0018)), c, m); }
  }
}

// ---------- painting ----------
const PLAIN = 0, LEGION = 1, RINGS = 2, NORTH = 3, TWISTED = 4, ARMS = 5, HIDE = 6, CROSS = 7;
/** What a troop's shields look like: { family, half width, half height, height of the middle, second colour, radius of the boss }. */
export function shieldPaint({ shield: sh, nation: n, year: y }) {
  if (!sh) return null;
  const f = form(sh.shape), gold = col('#c49a3a'), pale = col('#d8cfb8');
  let k = PLAIN, second = sh.rim || pale;
  if (sh.rings) k = PLAIN;
  else if (sh.cross) { k = CROSS; second = sh.cross; }
  else if (sh.shape === 'scutum') { k = LEGION; second = gold; }
  else if (n === 'rome' || ((n === 'byzantine' || n === 'georgia') && f.round)) { k = RINGS; second = n === 'rome' ? pale : gold; }
  else if (['arab', 'persian', 'steppe'].includes(n) || (n === 'hungary' && y < 1000)) k = HIDE;
  else if (sh.shape === 'kite') k = TWISTED;
  else if (sh.shape === 'heater') k = ARMS;
  else if (f.round && y < 1200) k = NORTH;
  return { form: new THREE.Vector4(k, f.hw, f.hh, f.mid), second: new THREE.Vector3(...second), rim: new THREE.Vector4(...(isBrass(sh.rim) ? BRASS : LEATHER), f.boss ? 0.05 * (sh.shape === 'targe' ? 0.72 : 1) : 0) };
}
let paint = null;
/** The designs, each in a field 2.2 x 4 half widths large: how much of a point is in the second colour. */
function paintTexture() {
  if (paint) return paint;
  const W = 144, H = 256, D = new Uint8Array(W * 10 * H * 2), E = 1.5 / 64, abs = Math.abs, hyp = Math.hypot, ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const on = (d) => ss(-E, E, d), xor = (a, b) => a + b - 2 * a * b, fr = (x) => x - Math.floor(x);
  const legion = (x, y) => { // the thunderbolt and wings of the legions
    const u = abs(x), v = abs(y); let s = on(0.045 - u) * on(v - 0.24) * on(0.80 - v); s = Math.max(s, on((0.94 - v) * 0.75 - u) * on(v - 0.78));
    const dx = u * 0.62 + v * 0.785, dy = u * 0.785 - v * 0.62, z = abs(fr(dx * 3.2 + 0.1) - 0.5) * 0.16 - 0.04; s = Math.max(s, on(0.035 - abs(dy - z)) * on(dx - 0.30) * on(0.92 - dx), on((1.05 - dx) * 0.55 - abs(dy)) * on(dx - 0.90));
    const w1 = 1 - hyp((u - 0.02) / 0.84, (v - 1.02) / 0.50), w2 = hyp(u / 0.74, (v - 1.16) / 0.46) - 1, fe = abs(fr(Math.atan2(u, 1.25 - v) * 6.5) - 0.5);
    return Math.max(s, on(Math.min(w1, w2)) * on(fe - 0.07) * on(u - 0.07));
  };
  const halves = (x) => on(x), quarters = (x, y) => xor(on(x), on(y));
  const F = { 1: legion, 2: (x, y, r, a) => Math.max(on(0.34 - r), on(r - 0.60) * on(0.68 - r), on(r - 0.88) + on(r - 0.40) * on(0.56 - r) * on(Math.cos(a * 8) - 0.35)), 4: quarters, 5: (x, y, r, a) => on(Math.sin(a * 3 + r * 3.4) * r), 6: halves,
    7: (x, y) => on(0.16 - Math.min(abs(x), abs(y))), 18: (x, y) => on(0.125 - Math.min(abs(x), abs(y))),
    8: (x, y, r, a) => Math.max(on(0.085 - abs(Math.sin(a * 2 + 1.1 * Math.sin(r * 3.2) + 0.785)) * r * 0.5) * on(0.92 - r), on(0.17 - r)), // arms that twist like those of the Tapestry
    9: (x, y, r, a) => { const n = Math.floor(a / 1.0472 + 0.5) * 1.0472; return Math.max(on(0.13 - hyp(x - 0.6 * Math.cos(n), y - 0.6 * Math.sin(n))), on(0.05 - abs(r - 0.88))); },
    10: halves, 11: (x, y) => on(0.27 - abs(y)), 12: (x, y) => on(0.17 - abs(y + abs(x) * 0.8 - 0.28)), 13: (x, y) => on(0.20 - abs(x * 0.707 + y * 0.707)), 14: quarters, 15: (x) => on(0.27 - abs(x)), 16: (x, y) => on(Math.sin(y * 7 + 0.4)), 17: (x, y) => on(y - 0.42),
    19: (x, y, r) => on(0.045 - abs(r - 0.70)) + on(0.03 - abs(r - 0.92)) }; // rings tooled into the hide
  for (const [k, f] of Object.entries(F)) { const ox = (k % 10) * W, oy = Math.floor(k / 10) * H; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = ((i + 0.5) / W * 2 - 1) * 1.1, y = ((j + 0.5) / H * 2 - 1) * 2; D[(oy + j) * W * 10 + ox + i] = Math.max(0, Math.min(1, f(x, y, hyp(x, y), Math.atan2(y, x)))) * 255; } }
  paint = new THREE.DataTexture(D, W * 10, H * 2, THREE.RedFormat); paint.magFilter = THREE.LinearFilter; paint.minFilter = THREE.LinearMipmapLinearFilter; paint.generateMipmaps = true; paint.unpackAlignment = 1; paint.needsUpdate = true;
  return paint;
}
export const shieldUniforms = (p) => ({ uShPaint: { value: p ? paintTexture() : null }, uShield: { value: p ? p.form : new THREE.Vector4() }, uShB: { value: p ? p.second : new THREE.Vector3() }, uShRim: { value: p ? p.rim : new THREE.Vector4() } });

const PAINTS = ['#8a2a22', '#1f1c1a', '#b98f34', '#cfc6ae', '#2f5a3a', '#2c4768'], HIDES = ['#7a5a38', '#9c7a4a', '#56381f', '#bfae86', '#6e2a20', '#3b2a1e'];
const list = (name, a) => `const vec3 ${name}[6] = vec3[6](${a.map((h) => `vec3(${col(h).map((v) => v.toFixed(4)).join(', ')})`).join(', ')});\n`;
/** Vertex stage: this man's two colours (vSkinC, vHairC) and design (vCoatC.x); c: the troop's colour. */
export const SHIELD_VERT = /* glsl */ `
${list('TW_PAINT', PAINTS)}${list('TW_HIDE', HIDES)}uniform vec4 uShield;
uniform vec3 uShB;
void twBlazon(float s, vec3 c) {
  float f = uShield.x, q = twHash(s * 131.0), r = twHash(s * 149.0), t = twHash(s * 163.0), k = 0.0;
  int i = int(floor(q * 5.999)), j = i + 1 + int(floor(r * 4.999)); if (j > 5) j -= 6;
  vec3 a = c, b = uShB;
  if (f < 0.5) k = 0.0;
  else if (f < 1.5) k = 1.0;
  else if (f < 2.5) k = 2.0;
  else if (f < 3.5) { if (r > 0.45) a = TW_PAINT[i]; b = TW_PAINT[j]; k = t < 0.36 ? 3.0 : t < 0.52 ? 4.0 : t < 0.74 ? 5.0 : t < 0.87 ? 6.0 : 7.0; }
  else if (f < 4.5) { if (r > 0.5) a = TW_PAINT[i]; b = TW_PAINT[j]; k = t < 0.2 ? 3.0 : t < 0.7 ? 8.0 : t < 0.85 ? 7.0 : 9.0; }
  else if (f < 5.5) {
    // heraldic: a metal on a colour, or the other way about; half the men in the arms of their lord or town
    vec3 mt = q < 0.5 ? TW_PAINT[2] : TW_PAINT[3]; int n = int(floor(r * 3.999)); vec3 cl = n == 0 ? TW_PAINT[0] : n == 1 ? TW_PAINT[1] : n == 2 ? TW_PAINT[4] : TW_PAINT[5];
    if (t < 0.5) { a = c; b = uShB; k = 0.0; } else { a = cl; b = mt; k = 10.0 + floor(twHash(s * 173.0) * 7.999); if (twHash(s * 181.0) < 0.35) { a = mt; b = cl; } }
  }
  else if (f < 6.5) { a = r < 0.3 ? c : TW_HIDE[i]; b = TW_HIDE[j]; k = 20.0; }
  else k = 7.5;
  vSkinC = a; vHairC = b; vCoatC = vec3(k, 0.0, 0.0);
}
`;
/** Fragment stage. */
export const SHIELD_FRAG = /* glsl */ `
uniform vec4 uShield;
uniform vec4 uShRim;
float tsE = 0.01; // size of a pixel in half widths (set once: no derivatives inside the branches below)
uniform sampler2D uShPaint;
/** Share of the second colour, from the painted designs. p: from the middle of the shield, in half widths; q: in halves of its own size; k: the design. */
float tsDesign(vec2 p, vec2 q, float k) {
  if (k < 0.5 || k > 2.5 && k < 3.5) return 0.0;
  float slot = k > 19.5 ? 19.0 : k > 7.25 && k < 7.75 ? 18.0 : floor(k + 0.01);
  vec2 a = clamp((k < 2.5 ? q : p) / vec2(1.1, 2.0), -0.985, 0.985) * 0.5 + 0.5;
  float v = textureLod(uShPaint, (vec2(mod(slot, 10.0), floor(slot * 0.1 + 0.01)) + a) / vec2(10.0, 2.0), clamp(log2(tsE * 64.0), 0.0, 4.0)).r;
  return clamp((v - 0.5) * max(1.0, 0.0235 / tsE) + 0.5, 0.0, 1.0); // as sharp as the picture allows
}
/** Colour of a shield at a point; v: its paint in the vertex colours, m: metalness (out). */
vec3 twShield(vec3 v, float wear, float seed, vec3 fw, out float metal) {
  metal = 0.0; vec2 p = vTex.xy; bool back = p.y > 5.0; if (back) p.y -= 10.0;
  float grain = twN3(vec3(p.x * 170.0, p.y * 11.0, 3.0 + seed)), px = length(fw.xy); tsE = max(px / uShield.y * 0.7, 1e-4);
  vec3 wood = vec3(0.21, 0.135, 0.075) * (0.65 + 0.6 * grain);
  float plank = abs(fract(p.x / 0.047 + 0.5) - 0.5) * 0.047, gap = 1.0 - smoothstep(0.0006, 0.0014 + px, plank);
  if (back) return uShield.x < 0.5 || uShield.x > 5.5 && uShield.x < 6.5 ? mix(v, wood, 0.25) * (0.8 + 0.3 * grain) : wood * (1.0 - 0.55 * gap);
  float k = vCoatC.x, e = vTex.z; vec2 u = (p - vec2(0.0, uShield.w)) / uShield.y;
  vec3 c = k < 0.5 ? v : mix(vSkinC, vHairC, clamp(tsDesign(u, p / uShield.yz, k), 0.0, 1.0));
  bool hide = k > 19.5;
  c = mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))), c, 0.86) * 0.86; // earth pigments in oil or casein
  float n1 = twN3(vec3(p * 16.0, seed)), n2 = twN3(vec3(p * 64.0, seed + 7.0)), n3 = twN3(vec3(p * 230.0, seed + 3.0));
  c *= (0.74 + 0.34 * n1) * (0.88 + 0.2 * n3);
  if (!hide) c *= 1.0 - 0.28 * gap * (0.4 + 0.6 * n1);
  // paint knocked off, most of all along the edge and round the boss; long scratches
  float hurt = smoothstep(0.72, 1.0, e) * 0.20 + wear * 0.12, chip = smoothstep(0.0, 0.05, n2 * 0.72 + n3 * 0.28 - 0.86 + hurt);
  #ifndef TW_LITE
  for (int i = 0; i < 2; i++) { float g = i == 0 ? 0.9 : 2.3; vec2 s = vec2(p.x * cos(g) + p.y * sin(g), p.y * cos(g) - p.x * sin(g)) + seed * 0.13; vec2 cell = floor(s * vec2(7.0, 42.0)), f = fract(s * vec2(7.0, 42.0)); float on = step(0.90 - 0.08 * wear, twN3(vec3(cell * 7.31, 5.0 + float(i)))); chip = max(chip, on * (1.0 - smoothstep(0.03, 0.05 + px * 42.0, abs(f.y - 0.5 - 0.1 * (f.x - 0.5)))) * smoothstep(0.0, 0.2, f.x) * smoothstep(1.0, 0.7, f.x) * 0.8); }
  #endif
  c = mix(c, hide ? c * 1.7 + 0.02 : wood * 1.25, clamp(chip, 0.0, 1.0) * (hide ? 0.5 : 0.85));
  c = mix(c, vec3(0.13, 0.10, 0.07), 0.45 * wear * smoothstep(0.55, 1.0, e) * (0.4 + 0.6 * n1)); // hands, rain and mud darken the edge
  if (hide) { vec2 q = abs(u); float d = length(q - vec2(0.42)); if (d < 0.105) { metal = 0.6; c = vec3(0.42, 0.30, 0.12) * (0.6 + 0.5 * smoothstep(0.105, 0.02, d)); } }
  float edge = smoothstep(0.955 - fw.z, 0.955 + fw.z, e);
  c = mix(c, uShRim.rgb * (0.75 + 0.4 * n2), edge);
  if (uShRim.a > 0.0 && length(p) < uShRim.a) { metal = 0.6; c = vec3(0.19, 0.20, 0.21); }
  return c;
}
float twShieldHeight(float fw) {
  vec2 p = vTex.xy; if (p.y > 5.0) p.y -= 10.0; float g = abs(fract(p.x / 0.047 + 0.5) - 0.5) * 0.047;
  return (0.35 * twN3(vec3(p.x * 150.0, p.y * 12.0, 3.0)) + 0.5 * twN3(vec3(p * 42.0, 1.0)) + 0.5 * smoothstep(0.0, 0.0022, g)) * clamp(1.0 - fw * 160.0, 0.0, 1.0);
}
`;
