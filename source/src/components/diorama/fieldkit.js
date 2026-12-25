// What an infantryman of 1790-1945 carried: pack with its rolled greatcoat, cartridge pouches, water bottle, bread bag.
// Every army packed its own way; the pieces of one item are kept together (tag 'set') and slid against the coat by figureBind.js.
import * as THREE from 'three';
import { B } from './soldierRig.js';
import { M, col, sweep } from './soldierBody.js';
import { soft, strap } from './soldierGear.js';

const C = col, V = (x, y, z) => new THREE.Vector3(x, y, z);
const BLACK = C('#1d1a17'), WHITE = C('#e6e1d2'), BRASS = C('#b8953e'), TIN = C('#8b8f90'), STEELGREY = C('#5d6166');
const shade = (c, k) => c.map((v) => v * k);
const west = (n) => ['britain', 'scotland'].includes(n);

/** Where a thing on the waist belt sits and which way it faces: a = angle round the waist, 0 in front, + to his left. */
function onBelt(a, y, d) {
  const A = 0.098, Bz = 0.072, s = Math.sin(a), c = Math.cos(a), r = 1 / Math.hypot(s / A, c / Bz);
  return new THREE.Matrix4().makeRotationY(Math.atan2(s / A ** 2, c / Bz ** 2)).setPosition(r * s, y, 0.004 + r * c + d * 0);
}
/** Adds pieces that belong together: each [geometry, x, y, z, colour, material]. */
function group(b, set, m, bone, tag, list) { for (const [g, x, y, z, c, mat] of list) if (g) b.add(g.translate(x, y, z).applyMatrix4(m), { bone, col: c, mat, tag: { ...tag, set } }); }
/** A pouch with its flap and stud. */
function pouch(b, id, a, y, w, h, d, c, { mat = M.leather, flap = 0.5, stud = BRASS } = {}) {
  const lo = b.lod > 0, L = [[lo ? new THREE.BoxGeometry(w, h, d) : soft(b, w, h, d, 0.0035, 1), 0, 0, d / 2, c, mat]];
  if (!lo) {
    L.push([soft(b, w + 0.0016, h * flap, d + 0.0022, 0.003, 1), 0, (h * (1 - flap)) / 2 + 0.0009, d / 2 + 0.0003, shade(c, 1.12), mat]);
    if (stud) L.push([new THREE.SphereGeometry(0.0017, 6, 4), 0, h * (0.5 - flap) + 0.0032, d + 0.0016, stud, M.brass]);
  }
  group(b, id, onBelt(a, y, d), B.pelvis, { rigid: true }, L);
}
/** Cloth rolled up and strapped: along x, pinched where the straps go round. */
function roll(b, r, len, at, c, sc, L, y, z) {
  const lo = b.lod > 0, xs = [], rs = [], h = len / 2;
  const put = (x, k) => { xs.push(V(x, 0, 0)); rs.push(r * k); };
  if (lo) { put(-h, 0.92); put(h, 0.92); } else { put(-h - 0.002, 0.55); put(-h, 0.92); for (let i = 0; i <= 14; i++) { const x = -h + (len * (i + 0.5)) / 15, n = Math.min(...at.map((q) => Math.abs(q - x))); put(x, 1.03 - 0.13 * Math.exp(-((n / 0.008) ** 2)) + 0.02 * Math.sin(i * 2.7)); } put(h, 0.92); put(h + 0.002, 0.55); }
  L.push([sweep(xs, rs, lo ? 6 : 11), 0, y, z, c, M.cloth2]);
  if (!lo) for (const x of at) L.push([sweep([V(x - 0.004, 0, 0), V(x + 0.004, 0, 0)], [r * 0.955, r * 0.955], 11), 0, y, z, sc, M.leather]);
}
/** The straps that hold the flap, with their buckles. */
function flapStraps(b, xs, y0, y1, z, c, L) { if (b.lod > 0) return; for (const x of xs) { L.push([soft(b, 0.0085, y1 - y0, 0.003, 0.0012, 1), x, (y0 + y1) / 2, z, c, M.leather]); L.push([soft(b, 0.0125, 0.0105, 0.0034, 0.0012, 1), x, y0 + 0.026, z - 0.0012, BRASS, M.brass]); } }

/** The straps a pack hangs from: over the shoulder and back under the arm. */
function shoulderStraps(b, c, w = 0.0068, brace = false) {
  const n = b.lod > 0 ? 3 : 6;
  if (brace) { for (const s of [1, -1]) strap(b, Array.from({ length: n + 1 }, (_, i) => V(s * 0.055, 0.83 - 0.22 * (i / n), 0.06)), w, c, { o: [s * 0.054, 0.72, 0], u: [0, 0, 1], v: [-s * 0.07, 1, 0], low: -0.108 }, 4.5); return; } // down to the waist belt, before and behind
  for (const s of [1, -1]) strap(b, Array.from({ length: n + 1 }, (_, i) => V(s * (0.062 + 0.03 * (i / n)), 0.83 - 0.12 * (i / n), 0.06)), w, c, { o: [s * 0.0665, 0.8, 0], u: [0, 0, 1], v: [-s * 0.3, 1, 0] }, 4.5);
}

// ---------- 1790-1913 ----------
const PACKS = (n, y) => {
  const late = y >= 1860;
  if (west(n)) return { c: BLACK, m: M.leather, roll: C('#7b7970'), s: WHITE, tin: BLACK };
  switch (n) {
    case 'france': case 'italy': case 'spain': case 'netherlands': return { c: C('#54402e'), m: M.felt, roll: C(late ? '#4b5a78' : '#a3967b'), s: late ? BLACK : WHITE, tin: late ? TIN : null };
    case 'prussia': case 'saxony': case 'bavaria': case 'germany': return { c: C('#5c4735'), m: M.felt, roll: C('#76746c'), s: late ? BLACK : WHITE, tin: late ? TIN : null };
    case 'austria': case 'hungary': return { c: C('#64523d'), m: M.felt, roll: C('#aaa391'), s: late ? BLACK : WHITE, tin: late ? TIN : null };
    case 'russia': case 'ussr': return { c: BLACK, m: M.leather, roll: C('#857e6e'), s: late ? BLACK : WHITE, tin: y < 1880 ? TIN : null };
    case 'poland': return { c: C('#5c4735'), m: M.felt, roll: C('#a3967b'), s: WHITE, tin: null };
    default: return { c: C('#6a4a2e'), m: M.leather, roll: C('#8a7f66'), s: BLACK, tin: null };
  }
};
export function fieldPack(b, spec) {
  const p = PACKS(spec.nation, spec.year), w = 0.188, h = 0.158, d = 0.056, L = [], xs = [-0.062, 0, 0.062], id = b.lod === 0;
  L.push([soft(b, w, h, d, 0.008), 0, 0, -d / 2, p.c, p.m]);
  if (b.lod < 2) L.push([soft(b, w + 0.005, h * 0.74, d * 0.55, 0.007), 0, h * 0.13 + 0.003, -d * 0.725 - 0.003, shade(p.c, 1.14), p.m]);
  flapStraps(b, xs, -0.066, 0.076, -d - 0.0045, p.s, L);
  roll(b, 0.0255, w + 0.012, xs, p.roll, p.s, L, h / 2 + 0.0225, -d / 2 - 0.006);
  if (p.tin && id) { L.push([soft(b, 0.052, 0.036, 0.024, 0.008), 0, 0.012, -d - 0.016, p.tin, p.tin === TIN ? M.steel : M.leather]); if (p.tin === TIN) L.push([soft(b, 0.0545, 0.0045, 0.0262, 0.001, 1), 0, 0.017, -d - 0.016, shade(TIN, 0.75), M.steel]); }
  group(b, 'pack', new THREE.Matrix4().setPosition(0, 0.742, -0.062), B.chest, { rigid: true }, L);
  if (b.lod < 2) shoulderStraps(b, p.s);
}
/** Cartridge pouches worn in front on the waist belt (from the 1840s), and the bread bag at the hip. */
export function frontPouches(b, spec, c) {
  for (const s of [1, -1]) pouch(b, `p${s}`, s * 0.72, 0.594, 0.05, 0.037, 0.021, c);
  if (b.lod === 0 && spec.year >= 1850) { breadBag(b, 1, west(spec.nation) ? C('#cfc7b0') : C('#c2b79a')); bottle(b, -1, C('#5a4634')); }
}

// ---------- 1914-1945 ----------
function breadBag(b, s, c) {
  const a = s * 1.95, m = onBelt(a, 0.553, 0); if (b.lod > 1) return;
  group(b, null, m, B.pelvis, { gear: s > 0 ? 'L' : 'R' }, b.lod ? [[new THREE.BoxGeometry(0.058, 0.055, 0.016), 0, 0, 0.012, c, M.cloth2]]
    : [[soft(b, 0.058, 0.055, 0.017, 0.007), 0, 0, 0.012, c, M.cloth2], [soft(b, 0.0605, 0.036, 0.0195, 0.006), 0, 0.0105, 0.0123, shade(c, 1.08), M.cloth2], [soft(b, 0.0065, 0.026, 0.0025, 0.001, 1), -0.016, 0.0, 0.0232, shade(c, 0.7), M.leather], [soft(b, 0.0065, 0.026, 0.0025, 0.001, 1), 0.016, 0.0, 0.0232, shade(c, 0.7), M.leather]]);
}
function bottle(b, s, c, w = 0.024) {
  const a = s * 2.12, m = onBelt(a, 0.55, 0); if (b.lod > 1) return;
  const e = new THREE.SphereGeometry(1, b.lod ? 6 : 12, b.lod ? 4 : 9).scale(w, 0.033, 0.0135), L = [[e, 0, 0, 0.02, c, M.cloth2]];
  if (!b.lod) L.push([new THREE.CylinderGeometry(0.0062, 0.0068, 0.012, 8), 0, 0.036, 0.02, STEELGREY, M.steel], [sweep(Array.from({ length: 17 }, (_, i) => V(0, 0.0345 * Math.cos((i / 8) * Math.PI), 0.0148 * Math.sin((i / 8) * Math.PI))), Array(17).fill(0.0026), 4), 0, 0, 0.02, C('#4a3626'), M.leather]);
  group(b, null, m, B.pelvis, { gear: s > 0 ? 'L' : 'R' }, L);
}
const WEB = (n, y) => {
  const ww2 = y >= 1936, field = C('#6f7264');
  switch (n) {
    case 'germany': case 'prussia': case 'bavaria': case 'saxony': return { p: 'three', brace: true, pack: ww2 && y >= 1942 ? 'light' : 'hide', c: C('#5f4a36'), roll: ww2 ? C('#5f6350') : C('#77786c'), bag: [-1, C('#74745f')], bot: [-1, C('#5b4633')], tin: true, mask: y >= 1916 };
    case 'austria': case 'hungary': return { p: 'double', pack: 'hide', c: C('#64523d'), roll: C('#7d8387'), bag: [1, C('#8c8468')], bot: [-1, STEELGREY], tin: true };
    case 'ottoman': return { p: 'three', pack: 'hide', c: C('#7a6546'), roll: C('#8a7c5a'), bag: [-1, C('#8a7c5a')], bot: [-1, C('#6b5a40')] };
    case 'britain': case 'scotland': return ww2 ? { p: 'p37', brace: true, pack: 'small', c: C('#8f8a66'), roll: C('#5d5a40'), bot: [-1, C('#6d6748')] } : { p: 'p08', brace: true, pack: 'large', c: C('#8c855c'), bag: [1, C('#8c855c')], bot: [-1, C('#6d6748')] };
    case 'usa': return { p: 'ten', brace: true, pack: 'long', c: C('#8d8660'), roll: C('#7c7654'), bot: [-1, C('#8a835c')] };
    case 'france': return { p: 'pair3', brace: true, pack: 'square', c: C(ww2 ? '#6d6348' : '#2a2a2c'), roll: C(ww2 ? '#857a58' : '#8a8a80'), bag: [1, C('#a2977a')], bot: [-1, C(ww2 ? '#7a7050' : '#5e6d84')], tin: true };
    case 'russia': return { p: 'pair', pack: 'sack', c: C('#8a7f5c'), bag: [1, C('#8a7f5c')], bot: [-1, C('#6a5c42')] };
    case 'ussr': return { p: ww2 ? 'double' : 'pair', pack: 'sack', c: C('#77704e'), bag: [1, C('#77704e')], bot: [-1, C('#6a6446')] };
    case 'italy': return { p: 'double', pack: 'square', c: C('#737a68'), roll: C('#7a8070'), bag: [1, C('#7f8468')], bot: [-1, C('#777a66')], tin: true };
    case 'poland': return { p: 'three', pack: 'hide', c: C('#5c4735'), roll: C('#74694a'), bag: [-1, C('#7a7150')], bot: [-1, STEELGREY] };
    case 'finland': return { p: 'pair', pack: 'sack', c: C('#6c6a54'), bag: [1, field], bot: [-1, STEELGREY] };
    default: return { p: 'pair', pack: 'square', c: C('#7a6e50'), roll: C('#7d7356'), bag: [1, C('#857a58')], bot: [-1, C('#6a5c42')] };
  }
};
export function fieldKit(b, spec, leather, { mask = false } = {}) {
  const k = WEB(spec.nation, spec.year), web = { mat: M.cloth2, stud: C('#8a7a4a') }, lo = b.lod > 0, dark = shade(leather, 0.92);
  // ---- cartridge pouches ----
  for (const s of [1, -1]) {
    const P = (i, a, ...r) => pouch(b, `p${s}${i}`, s * a, ...r);
    if (k.p === 'three') { if (lo) P(0, 0.86, 0.594, 0.092, 0.041, 0.017, dark); else [0.44, 0.86, 1.23].forEach((a, i) => P(i, a, 0.593, 0.0295, 0.0425, 0.0185, dark, { flap: 0.62 })); }
    else if (k.p === 'double') { if (lo) P(0, 0.72, 0.594, 0.056, 0.038, 0.018, dark); else [0.55, 0.94].forEach((a, i) => P(i, a, 0.594, 0.0265, 0.0385, 0.019, dark, { flap: 0.6 })); }
    else if (k.p === 'p08') { if (lo) P(0, 0.8, 0.602, 0.075, 0.05, 0.013, leather, web); else { [0.44, 0.76, 1.08].forEach((a, i) => P(i, a, 0.588, 0.0225, 0.027, 0.0135, leather, { ...web, flap: 0.55 })); [0.6, 0.93].forEach((a, i) => P(i + 3, a, 0.6165, 0.0225, 0.027, 0.0135, leather, { ...web, flap: 0.55 })); } }
    else if (k.p === 'p37') P(0, 0.72, 0.602, 0.04, 0.053, 0.022, leather, { ...web, flap: 0.45 });
    else if (k.p === 'ten') { if (lo) P(0, 0.85, 0.597, 0.1, 0.032, 0.01, leather, web); else [0.36, 0.67, 0.98, 1.27, 1.55].forEach((a, i) => P(i, a, 0.597, 0.0205, 0.0325, 0.0095, leather, { ...web, flap: 0.42 })); }
    else P(0, 0.74, 0.594, 0.046, 0.0365, 0.0215, dark, { flap: 0.6 });
  }
  if (k.p === 'pair3') pouch(b, 'p0', Math.PI, 0.592, 0.046, 0.036, 0.02, dark, { flap: 0.6 });
  // ---- at the hips ----
  if (k.bag) breadBag(b, ...k.bag);
  if (k.bot) bottle(b, ...k.bot);
  if (mask || k.mask) group(b, 'mask', new THREE.Matrix4().makeRotationZ(0.22).setPosition(0.02, 0.63, -0.075), B.pelvis, { rigid: true }, [[new THREE.CylinderGeometry(0.0205, 0.0205, 0.088, lo ? 7 : 14).rotateZ(Math.PI / 2), 0, 0, -0.02, C('#5b6150'), M.iron], ...(lo ? [] : [-0.018, 0.004, 0.026].map((x) => [new THREE.CylinderGeometry(0.0214, 0.0214, 0.003, 14).rotateZ(Math.PI / 2), x, 0, -0.02, C('#565c4b'), M.iron]))]);
  // ---- on the back ----
  const L = [], y = mask || k.mask ? 0.752 : 0.742, m = new THREE.Matrix4().setPosition(0, y, -0.062), cl = M.cloth2;
  const flap = (w, h, d, c, mat, f = 0.55) => { L.push([soft(b, w, h, d, 0.009), 0, 0, -d / 2, c, mat]); if (b.lod < 2) L.push([soft(b, w + 0.004, h * f, d * 0.6, 0.008), 0, (h * (1 - f)) / 2 + 0.0025, -d * 0.7 - 0.0025, shade(c, 1.09), mat]); };
  if (k.pack === 'hide') { flap(0.176, 0.15, 0.05, k.c, M.felt, 0.86); flapStraps(b, [-0.052, 0.052], -0.06, 0.07, -0.0545, shade(leather, 0.8), L); // with the greatcoat round its upper edge
    roll(b, 0.0215, 0.19, [-0.052, 0.052], k.roll, shade(leather, 0.8), L, 0.092, -0.03); if (k.tin && !lo) L.push([soft(b, 0.046, 0.054, 0.024, 0.009), 0, 0.004, -0.066, C('#54584a'), M.iron]); }
  else if (k.pack === 'square') { flap(0.17, 0.138, 0.052, k.c, cl, 0.6); flapStraps(b, [-0.045, 0.045], -0.05, 0.064, -0.0565, shade(leather, 0.85), L); roll(b, 0.022, 0.19, [-0.045, 0.045], k.roll, shade(leather, 0.85), L, 0.087, -0.03); if (k.tin && !lo) L.push([soft(b, 0.05, 0.026, 0.036, 0.009), 0, 0.12, -0.031, C('#55584f'), M.iron], [soft(b, 0.007, 0.03, 0.0385, 0.002, 1), 0, 0.12, -0.031, shade(leather, 0.8), M.leather]); }
  else if (k.pack === 'large') { flap(0.16, 0.145, 0.05, k.c, cl, 0.5); flapStraps(b, [-0.036, 0.036], -0.055, 0.05, -0.0545, shade(k.c, 0.86), L); }
  else if (k.pack === 'small') { flap(0.135, 0.115, 0.044, k.c, cl, 0.5); flapStraps(b, [-0.032, 0.032], -0.045, 0.04, -0.0485, shade(k.c, 0.86), L); roll(b, 0.0175, 0.12, [-0.032, 0.032], k.roll, shade(k.c, 0.86), L, -0.077, -0.022); }
  else if (k.pack === 'long') { flap(0.118, 0.19, 0.042, k.c, cl, 0.4); flapStraps(b, [-0.03, 0.03], -0.06, 0.05, -0.0465, shade(k.c, 0.86), L); if (!lo) L.push([soft(b, 0.038, 0.05, 0.008, 0.003), 0, -0.01, -0.052, C('#5a5a40'), M.iron]); }
  else if (k.pack === 'light') { roll(b, 0.024, 0.13, [-0.036, 0.036], k.roll, shade(leather, 0.8), L, -0.03, -0.024); if (!lo) L.push([soft(b, 0.046, 0.054, 0.026, 0.009), 0, 0.028, -0.014, C('#54584a'), M.iron]); }
  else if (k.pack === 'sack') { // a plain canvas bag, its neck tied with the shoulder strap
    if (lo) L.push([soft(b, 0.13, 0.14, 0.05), 0, 0, -0.025, k.c, cl]);
    else { const g = new THREE.SphereGeometry(1, 18, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), q = p.getY(i), z = p.getZ(i); const t = q > 0 ? 1 - 0.42 * q ** 3 : 1 + 0.05 * -q, f = 1 + 0.035 * Math.sin(Math.atan2(x, z) * 9 + q * 3) * (0.3 + Math.max(0, q)); p.setXYZ(i, Math.sign(x) * Math.abs(x) ** 0.8 * 0.071 * t * f, (q > 0.93 ? 1.1 : 1) * Math.sign(q) * Math.abs(q) ** 0.85 * 0.079, Math.sign(z) * Math.abs(z) ** 0.8 * 0.031 * t * f); }
      g.computeVertexNormals(); L.push([g, 0, 0, -0.03, k.c, cl], [sweep([V(0, 0.066, 0), V(0, 0.074, 0)], [0.036, 0.034], 10, { flat: 0.5 }), 0, 0, -0.03, shade(k.c, 0.7), M.leather]); }
  }
  group(b, 'pack', m, B.chest, { rigid: true }, L);
  if (b.lod < 2) shoulderStraps(b, web && (k.p === 'p08' || k.p === 'p37' || k.p === 'ten') ? leather : k.pack === 'sack' ? shade(k.c, 0.92) : dark, 0.0074, k.brace);
}
