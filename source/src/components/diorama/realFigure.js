// Dresses the Blender-made body (figureParts.js) from an army's period kit: which garment, leg-wear,
// boots and armour each man wears. Same inputs as the procedural figures in soldierBody.js.
import * as THREE from 'three';
import { M, col, sweep, torsoLayer, torsoSkin, HEAD_C } from './soldierBody.js';
import { B } from './soldierRig.js';
import { figureData, riding, tuckedIn } from './figureParts.js';
import { uniformBody, haveUniforms } from './uniforms.js';
import { ARMOURED, UNARMOURED, TRIMMED, beardsOf, haveHelms } from './helmets.js';
import { ankle, shoes, shoeOf } from './shoes.js';

const WHITE3 = [1, 1, 1];
const LEGS = { legs: true }, WIDE = { legs: true, wide: true };
const FOOT = { foot: true };
const BASE = { base: true };                 // the garment everything else is worn over (figureBind.js)
const tuck = (x, y, z, arm) => arm <= 0.5 && y < 0.588; // what a skirt covers is not drawn
const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

/** The surcoat of the armoured men, if they have one. */
const surcoatOf = (spec, opt) => (opt === UNARMOURED || (spec.men && !spec.men.armoured) ? null : spec.extras.find((e) => e[0] === 'surcoat'));
/** The sets of clothes a figure holds: [armour, option]. Where only some of the men are armoured (helmets.js) there are two. */
const setsOf = (spec) => (spec.men?.mixed ? [[null, UNARMOURED], [spec.head.armour, ARMOURED]] : [[spec.men && !spec.men.armoured ? null : spec.head.armour, 0]]);

/** Leg windings: Anglo-Saxons, Vikings and Normans, as on the Bayeux Tapestry (figures_shoes.py, winding). */
const windings = (spec) => spec.year < 1100 && haveHelms() && !spec.body.wide && !spec.body.robed && (spec.nation === 'viking' || spec.nation === 'saxon' || spec.nation === 'denmark' || (spec.year >= 750 && (spec.nation === 'france' || spec.nation === 'britain' || spec.nation === 'germany')));

export function realBody(b, body, spec) {
  const { year } = spec;
  if (body.cut && haveUniforms()) { uniformBody(b, body, spec); if (body.cut.waist) belt(b, body.cut.waist, 0.008, body.cut.buckle || (year < 1914 ? null : col('#8a8a80'))); return; }
  const plate = Boolean(body.plateLimbs), sets = setsOf(spec), loose = year < 1700;
  for (const [armour, opt] of sets) garments(b, body, spec, armour, opt);
  if (body.bareArms && !plate) b.part('arms', { col: WHITE3, mat: M.face, clip: (x, y) => y > 0.698 }); // (from inside the short sleeve)
  // ---- legs ----
  let wrapped = false; // (the legs are wound in bands of wool)
  const move = spec.mounted ? riding : null;
  let covered = 9; // leg-wear above this height lies under a skirt and is drawn close to the leg
  const skirt = body.skirt;
  if (skirt && !plate) covered = skirt.part === 'coattuck' ? 0.55 : skirt.hem + 0.03; // (the front stands open)
  if (body.tails || (!loose && !skirt)) covered = 0.55;
  if (!plate) {
    // the top of the thigh is never seen under a skirt: left out, it can neither show through nor cost anything
    const under = covered < 0.3 ? covered + 0.1 : covered < 0.45 ? 0.46 : 9;
    if (body.breeches && haveHelms()) {
      // full breeches gathered below the knee, stockings, and the garters that hold them up
      const { stocking, garter } = body.breeches;
      b.part('fullbreech', { tag: WIDE, move, ao: 0.6, col: body.legs, mat: M.legs, clip: (x, y) => y > under, out: (y) => (y > covered - 0.03 ? -0.02 * Math.min(1, (y - covered + 0.03) / 0.03) : 0) });
      b.part('stocking', { tag: LEGS, col: stocking, mat: M.cloth2, clip: (x, y) => y > 0.268 });
      b.part('garter', { tag: LEGS, col: garter, mat: M.cloth2 });
    } else if (body.bareLegs) b.part('legs', { tag: LEGS, col: WHITE3, mat: M.face, clip: (x, y) => y > under });
    else for (const [armour, opt] of body.legsMat === M.mail && sets.length > 1 ? sets : [[true, 0]]) { // (mail on the legs, or cloth hose beside it)
      const mat = armour ? body.legsMat ?? M.legs : M.legs, c = armour ? body.legs : body.hose || col('#5a4a40');
      const name = mat === M.mail ? 'hose' : body.wide ? 'salvar' : (year < 1540 && spec.nation !== 'viking' && spec.nation !== 'steppe') || (year >= 1700 && year < 1807) ? 'hose' : 'trousers';
      const deep = name === 'salvar' ? 0.03 : name === 'trousers' ? 0.022 : 0.02, low = name === 'salvar' && covered < 0.5 ? 0.055 : 0.03; // (wide trousers are gathered in from below the hem of the skirt)
      // breeches and trousers go inside high boots, gaiters and puttees
      const bt = body.boots || {}, high = ['gaiter', 'puttee'].includes(bt.type) || (bt.type === 'boot' && (bt.high || 0.27) > 0.16);
      if (mat !== M.mail && windings(spec)) { // trousers to below the knee, and the leg wound in a band of wool from there to the ankle
        b.part('trouserhigh', { tag: LEGS, opt, move, ao: covered > 0.5 ? 0.45 : 1, col: c, mat, clip: (x, y) => y > under, out: (y) => (y > covered - 0.03 ? -0.012 * Math.min(1, (y - covered + 0.03) / 0.03) : 0) });
        b.part('winding', { tag: LEGS, opt, col: col(spec.nation === 'viking' ? '#7d7768' : '#93825f'), mat: M.cloth2 }); ankle(b, col('#5a5040'), M.cloth2, opt); wrapped = true; continue;
      }
      if (name === 'salvar' && !high) ankle(b, c, mat, opt);
      b.part(name, { tag: name === 'salvar' ? WIDE : LEGS, opt, move: name === 'hose' ? null : name === 'salvar' && high ? (move ? (p) => tuckedIn(riding(p)) : tuckedIn) : move, ao: covered > 0.5 ? 0.45 : 1, col: c, mat, clip: high ? (x, y) => y < 0.2 || y > under : (x, y) => y > under, out: (y) => (y > covered - low ? -deep * Math.min(1, (y - covered + low) / 0.03) : high && y < 0.33 && name !== 'salvar' ? -(name === 'hose' ? 0.004 : 0.024) * Math.min(1, (0.33 - y) / 0.075) : 0) });
    }
  }
  // ---- footwear ----
  const boots = body.boots || { type: 'shoe' };
  const dark = boots.col || col('#2a211a');
  const east = body.wide || body.robed, kind = east ? 'turnshoe' : shoeOf(year, boots.type, spec.nation !== 'arab');
  if (plate) shoes(b, 'sabaton', { c: body.plateLimbs, mat: M.steel, inside: 'greave' });
  else if (boots.type === 'gaiter' || boots.type === 'puttee') {
    const c2 = boots.gaiter || boots.puttee || body.legs;
    b.part('highboot', { tag: FOOT, col: c2, mat: M.cloth2, out: 0.004, clip: (x, y) => y < 0.045 });
    shoes(b, kind, { c: dark, year, inside: 'wrap' });
  } else if (boots.type === 'boot' && (boots.high || 0.27) > 0.16) shoes(b, 'highboot', { c: dark, year });
  else if (body.legsMat === M.mail && year < 1400) for (const [armour, opt] of sets) shoes(b, kind, armour ? { c: body.legs, mat: M.mail, opt } : { c: dark, year, opt }); // (mail to the toes)
  else shoes(b, kind, { c: dark, year, inside: wrapped ? 'wrap' : null, plain: Boolean(east) || year >= 1500 && kind === 'turnshoe', tie: kind === 'shoe' ? body.breeches?.garter : null });
  // ---- hands ----
  b.part('hands', !plate ? { col: WHITE3, mat: M.face } : b.partLod < 2 ? { col: col('#3c2c21'), mat: M.leather, out: 0.0022, clip: (x, y) => y > 0.49 } : { col: body.plateLimbs, mat: M.steel, out: 0.0035 }); // (the gauntlet's plates are sewn to a leather glove)
}
// The falling band of about 1600-1669: how far down from the foot of the neck a point of the shoulders lies, and how wide the collar is there.
const NECK = [[0, 0.034, 0.828], [30, 0.036, 0.832], [60, 0.04, 0.838], [90, 0.05, 0.847], [120, 0.05, 0.85], [150, 0.044, 0.846], [180, 0.041, 0.842]];
const round = (x, z) => (Math.atan2(Math.abs(x), z - 0.014) * 180) / Math.PI;
function fallen(x, y, z) {
  const a = round(x, z), i = Math.min(5, Math.floor(a / 30)), t = a / 30 - i, r = Math.hypot(x, z - 0.014) - (NECK[i][1] * (1 - t) + NECK[i + 1][1] * t), d = NECK[i][2] * (1 - t) + NECK[i + 1][2] * t - y;
  return y < 0.70 ? 9 : r < -0.002 ? -1 : Math.hypot(Math.max(0, r), Math.max(0, d));
}
const bandWidth = (x, z) => { const a = round(x, z); return 0.056 + 0.012 * Math.exp(-(((a - 90) / 26) ** 2)) + 0.022 * Math.exp(-(((a - 14) / 15) ** 2)) - 0.004 * Math.max(0, (a - 120) / 60); };
/** Coat or tunic, sleeves, skirts and belt under one kind of armour (or none). */
function garments(b, body, spec, armour, opt) {
  const { year } = spec, lo = b.lod > 0, lo2 = b.lod > 1;
  const plate = Boolean(body.plateLimbs), mail = armour === 'mail', loose = year < 1700;
  const coat = body.coat, cloth = body.coatMat ?? M.cloth, wear = opt === ARMOURED && !mail ? null : body.wear;
  const part = (name, o) => b.part(name, { ...o, opt }); let upper = null; // (what is worn on the trunk, and how far it stands off)
  // ---- upper body ----
  if (plate) {
    // mail showing between the plates
    part('coat', { tag: BASE, col: shade(coat, 0), mat: M.mail, out: (y) => -0.005 * Math.min(1, Math.max(0, (0.85 - y) / 0.03)), colFn: () => col('#6d7177') }); // (full round the foot of the neck)
    part('m_platearms', { col: body.plateLimbs, mat: M.steel });
    if (!lo2) part('m_platestrap', { col: col('#4a301d'), mat: M.leather });
    part('hose', { tag: LEGS, col: col('#6d7177'), mat: M.mail, out: -0.003, clip: (x, y) => y < 0.06 || y > 0.52 });
    const low = (surcoatOf(spec, opt) ? (spec.mounted ? 0.46 : 0.36) : 0.475) + 0.02; // (what the skirt covers lies close to the leg)
    part('m_platelegs', { col: body.plateLimbs, mat: M.steel, out: (y) => -0.006 * Math.min(1, Math.max(0, (y - low) / 0.03)) });
  } else if (wear && wear !== 'tunic' && !mail) {
    part(wear, { tag: BASE, clip: tuck, col: coat, mat: cloth, out: armour ? -0.003 : 0 }); if (!armour) upper = [wear, 0];
    if (body.closure && !lo2) fastenings(b, body.closure);
  } else if (loose) {
    const shell = armour && !mail; // a cuirass goes over a close-fitting coat
    if (shell) part(body.bareArms ? 'tunicA' : 'coat', { tag: BASE, clip: tuck, col: coat, mat: cloth, out: -0.003 });
    else {
      const whole = !mail && !body.bareArms; // one garment; its two halves are for sleeves under mail and for bare arms
      if (!mail) { part(whole ? 'tunic' : 'tunicA', { tag: BASE, col: coat, mat: cloth, clip: tuck }); upper = [whole ? 'tunic' : 'tunicA', 0]; }
      if (mail && !body.bareArms) part('tunicB', { col: coat, mat: cloth, clip: mail ? (x, y) => y > 0.65 : null, out: mail ? (y) => -0.007 * Math.min(1, Math.max(0, (y - 0.565) / 0.05)) : 0 });
    }
  } else {
    part('coat', { tag: BASE, clip: tuck, col: coat, mat: cloth, out: year >= 1914 ? 0.002 : 0 });
    if (body.cuffs) part('cuffs', { col: body.cuffs, mat: M.cloth2, out: 0.003 });
    if (!lo) {
      // buttons down the closed front
      const f = figureFront();
      for (let i = 0; i < 7; i++) { const y = 0.63 + i * 0.03; b.add(new THREE.SphereGeometry(0.0046, 6, 5).translate(0, y, f(y) + 0.001), { skin: torsoSkin, col: year >= 1914 ? shade(coat, 0.5) : col('#c9a24a'), mat: year >= 1914 ? M.leather : M.brass }); }
    }
  }
  if (body.collar && !mail && !plate) {
    const band = body.band && !armour && haveHelms(); // the linen band turned down over the doublet
    part('collar', { col: body.collar, mat: M.cloth2, ...(band ? { out: -0.0022, clip: (x, y, z) => y > 0.8715 - 0.38 * z || y < 0.848 - 0.42 * z } : {}) });
    if (band) { // its roll round the neck, and what lies on the shoulders: cut out of the very cloth it lies on, so that it moves with it
      part('bandcollar', { col: body.collar, mat: M.cloth2, clip: (x, y, z) => fallen(x, y, z) > 0.02 });
      if (upper) part(upper[0], { tag: BASE, col: body.collar, mat: M.cloth2, out: upper[1] + 0.0024, lip: 0.0024, clip: (x, y, z, arm) => fallen(x, y, z, arm) > bandWidth(x, z) || fallen(x, y, z) < 0.001 || (z > 0 && Math.abs(x) < 0.0035 + 0.16 * Math.max(0, 0.828 - y)) });
    }
  }
  // ---- skirts ----
  const skirt = body.skirt;
  if (skirt && !(plate && armour === 'plate')) {
    const hem = skirt.hem;
    const [name, own] = skirt.part ? [skirt.part, skirt.own] : hem >= 0.44 ? ['skirtshort', 0.46] : hem >= 0.24 ? ['skirt', 0.33] : ['skirtlong', 0.135];
    // under a mail or scale skirt only the hem of the tunic shows; the rest is left out
    const over = surcoatOf(spec, opt) ? (spec.mounted ? 0.49 : 0.39) : mail ? 0.412 : armour === 'lamellar' ? 0.452 : 9;
    part(name, { tag: { cloth: 1 }, col: skirt.col, mat: skirt.mat ?? M.cloth, hem: [0.6, own, hem], out: mail || armour === 'lamellar' ? -0.006 : body.sash ? 0 : armour && loose ? (y) => 0.003 - 0.012 * Math.min(1, Math.max(0, (y - 0.555) / 0.03)) : 0.003, clip: over < 9 ? (x, y) => y > over : null });
  }
  if (body.tails) part('skirtshort', { tag: { cloth: 2, tails: true }, col: body.tails, mat: M.cloth, hem: [0.6, 0.46, 0.40], out: 0.004, clip: (x, y, z) => Math.atan2(Math.abs(x), z - 0.012) < 1.45 });
  // the coat's own hem closes over the waistband
  if (!loose && !skirt) part('skirtshort', { tag: { cloth: 1 }, col: coat, mat: cloth, hem: [0.6, 0.46, 0.49], clip: (x, y) => y < 0.528, out: 0.001 });
  // ---- belt, sash ----
  if ((body.waistBelt && armour !== 'plate') || surcoatOf(spec, opt)) belt(b, body.waistBelt || col('#3a2618'), mail || armour === 'lamellar' || armour === 'segmentata' ? 0.02 : 0.008, null, opt);
  if (body.sash) {
    part('sash', { tag: { over: 4, wrap: true }, out: mail ? 0.0075 : 0.001, clip: (x, y) => y < 0.59, col: body.sash, mat: M.cloth2, colFn: (x, y, z, c) => shade(c, 0.86 + 0.14 * Math.sin(y * 210 + Math.sin(Math.atan2(x, z) * 2) * 2)) });
    if (body.dagger && b.lod < 2) { // a knife thrust through the sash
      const at = new THREE.Matrix4().makeRotationZ(0.5).setPosition(-0.034, 0.648, figureTorsoFront(0.645) + 0.013);
      b.add(new THREE.CylinderGeometry(0.0042, 0.0048, 0.044, lo ? 5 : 8).applyMatrix4(at), { bone: B.pelvis, col: col('#b8a67e'), mat: M.wood, tag: { rigid: true } });
      if (!lo) b.add(new THREE.SphereGeometry(0.0056, 8, 6).scale(1.15, 1, 0.8).translate(0, 0.024, 0).applyMatrix4(at), { bone: B.pelvis, col: col('#b8a67e'), mat: M.wood, tag: { rigid: true } });
    }
  }
}
/** A leather belt round the waist, with its buckle. */
function belt(b, c, o = 0.008, buckle = null, opt = 0) {
  b.add(torsoLayer(0.586, 0.612, o, [26, 12, 6, 5][b.lod]), { skin: torsoSkin, col: c, mat: M.leather, opt, tag: { over: 5, gap: 0.003, belt: true, loop: { o: [0, 0.599, 0], u: [1, 0, 0], v: [0, 0, 1], half: 0.013, th: 0.0035, gap: 0.0008, n: [64, 24, 10, 8][b.lod] } } });
  if (!b.lod) b.add(new THREE.BoxGeometry(0.026, 0.03, 0.006).translate(0, 0.599, figureTorsoFront(0.6) + o + 0.003), { bone: B.pelvis, col: buckle || col('#b8953e'), mat: M.brass, opt, tag: { rigid: true } });
}
/** Loops and buttons down the closed front of an Ottoman coat (its edge runs just left of the middle: figures_wear.py). */
function fastenings(b, c) {
  const n = b.lod ? 6 : 9, coat = b.parts.find((g) => g.userData.base).attributes.position, FIX = { fix: true };
  const f = (y, x = -0.012) => { let z = -1; for (let i = 0; i < coat.count; i++) { const dy = Math.abs(coat.getY(i) - y), dx = Math.abs(coat.getX(i) - x); if (dy < 0.012 && dx < 0.012) z = Math.max(z, coat.getZ(i)); } return z < 0 ? 0.08 : z; };
  for (let i = 0; i < n; i++) {
    const y = 0.665 + (i * 0.165) / (n - 1), w = 0.017 + 0.006 * (i / n);
    b.add(sweep([-1, -0.5, 0, 0.5, 1].map((k) => new THREE.Vector3(-0.012 + k * w, y, f(y, -0.012 + k * w) + 0.0004)), [0.0015, 0.0018, 0.002, 0.0018, 0.0015], b.lod ? 3 : 5), { skin: torsoSkin, col: c, mat: M.cloth2, tag: FIX });
    if (!b.lod) b.add(new THREE.SphereGeometry(0.0036, 7, 5).translate(-0.012, y, f(y) + 0.003), { skin: torsoSkin, col: c, mat: M.brass, tag: FIX });
  }
}

/** Front of the clothed chest by height, interpolated. */
function figureFront() {
  const t = figureData().torso;
  return (y) => { for (let i = 1; i < t.length; i++) if (y <= t[i][0]) { const k = (y - t[i - 1][0]) / (t[i][0] - t[i - 1][0]); return (t[i - 1][3] + t[i - 1][2]) * (1 - k) + (t[i][3] + t[i][2]) * k; } return 0.07; };
}
function figureTorsoFront(y) {
  const t = figureData().torso;
  for (const r of t) if (r[0] >= y - 1e-6) return r[3] + r[2];
  return 0.08;
}

/** The front of an eyeball, with rings of points at the edges of pupil, iris and white, so that each is sharp from near and far. */
function eyeball(x, y, z, r, lod) {
  const n = lod ? 7 : 16, P = [x, y, z + r], I = [];
  (lod ? [0.2, 0.41, 0.52, 1.25] : [0.165, 0.2, 0.4, 0.455, 0.495, 0.8, 1.15, 1.5]).forEach((a, i) => {
    for (let j = 0; j < n; j++) {
      const t = (j / n) * Math.PI * 2, p = 1 + i * n + j, q = 1 + i * n + ((j + 1) % n);
      P.push(x + r * Math.sin(a) * Math.cos(t), y + r * Math.sin(a) * Math.sin(t), z + r * Math.cos(a));
      if (i) I.push(p - n, p, q, p - n, q, q - n); else I.push(0, p, q);
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  return g;
}

export function realHead(b, spec, mail) {
  // the neck goes on inside the collar, drawn in a little there so that it cannot come through the cloth
  const under = (x, y, z) => 0.849 - 0.42 * z + Math.abs(x) * 0.3 - y;
  b.part('head', { tag: { skull: true, face: true }, col: WHITE3, mat: M.face, clip: (x, y, z) => under(x, y, z) > 0.022,
    colFn: (x, y, z, c) => { const t = Math.max(0, Math.min(1, (under(x, y, z) + 0.004) / 0.013)), k = (1 - 0.8 * t * t * (3 - 2 * t)) * (spec.shut ? 0.05 : 1); return [c[0] * k, c[1] * k, c[2] * k]; }, // (in the shade of the collar; behind a closed visor it is dark)
    move: ([x, y, z]) => { const t = Math.max(0, Math.min(1, (under(x, y, z) - 0.005) / 0.012)), u = mail ? Math.max(0, Math.min(1, (under(x, y, z) - 0.012) / 0.01)) : 0, k = 1 - 0.09 * t * t * (3 - 2 * t) - 0.17 * u * u * (3 - 2 * u); return [x * k, y, 0.005 + (z - 0.005) * k]; } }); // (mail lies closer than a coat)
  if (b.lod < 2) for (const [x, y, z, r] of figureData().eyes) {
    // dark pupil and iris facing forward, white around: how much is white and how much iris (its colour is the man's own, soldiers.js)
    b.add(eyeball(x, y, z, r * 0.985, b.lod), { bone: B.head, mat: M.eye, colFn: (v) => {
      const a = Math.atan2(Math.hypot(v.x - x, v.y - y), v.z - z);
      return a < 0.185 ? [0, 0, 0] : a < 0.42 ? [0, 1, 0] : a < 0.47 ? [0, 0.5, 0] : [1, 0, 0];
    } });
  }
  const wound = ['sarik', 'kavuk', 'turban'].includes(spec.head?.head); // (cropped short under a turban)
  b.part('hair', { tag: { skull: true }, col: WHITE3, mat: M.hair, ...(wound && b.lod === 0 ? { out: (y) => (y > 0.935 ? -0.0045 : 0) } : {}) });
  const f = spec.men ? beardsOf(spec.men) : { full: true, face: true, clip: null };
  if (f.full) b.part('beard', { col: WHITE3, mat: M.hair, opt: 1 });
  if (f.clip) b.part('beard', { col: WHITE3, mat: M.hair, opt: TRIMMED, clip: f.clip, move: f.flat, out: 0.0016 }); // what mail and cheek plates leave of it
  if (f.face) b.part('moustache', { col: WHITE3, mat: M.hair, opt: 2, out: 0.0004, clip: (x) => Math.abs(x) > 0.0243 });
  void HEAD_C;
}

const HATS = new Set(['bork', 'uskuf', 'sarik', 'kavuk', 'migfer', 'turbanhelm', 'turban']);
const HZ = 0.027; // depth of the middle of the head
/** Headgear modelled in Blender (figures_hats.py). False if this one is not. */
export function realHat(b, spec) {
  const { head: kind, headCol = col('#ece6d6') } = spec.head, hat = { hat: true }, red = col('#8a2a20'), gold = col('#b98f3a');
  if (!HATS.has(kind) || !figureData().parts.bork) return false;
  if (kind === 'bork' || kind === 'uskuf') {
    const top = kind === 'bork' ? 0.963 : 0.982, band = (x, y, z) => y - (z - HZ) * 0.22 < top && Math.hypot(x, z - HZ) < 0.0695 && y > 0.88;
    b.part('bork', { tag: hat, col: headCol, mat: M.felt, clip: band });
    b.part('bork', { tag: hat, col: gold, mat: M.cloth2, clip: (x, y, z) => !band(x, y, z), out: 0.0008 });
    if (b.lod < 2) {
      // the spoon-holder: a gilt sheath standing on the band, with the spoon's handle in it
      const z = HZ + 0.0668, add = (g, c, m) => b.add(g, { bone: B.head, col: c, mat: m, tag: { hat: true } });
      add(new THREE.CylinderGeometry(0.0058, 0.0074, 0.052, b.lod ? 5 : 10).scale(1, 1, 0.55).rotateX(-0.05).translate(0, 0.985, z), gold, M.brass);
      if (kind === 'bork') add(new THREE.CylinderGeometry(0.0018, 0.0022, 0.03, 5).rotateX(-0.07).translate(0, 1.022, z - 0.001), col('#8a6238'), M.wood);
      else for (let i = 0; i < (b.lod ? 3 : 7); i++) { // heron and ostrich plumes
        const a = (i - (b.lod ? 1 : 3)) * (b.lod ? 0.4 : 0.17), P = [0, 0.25, 0.5, 0.75, 1].map((t) => new THREE.Vector3(Math.sin(a) * t * 0.085, 1.0 + t * 0.15 * Math.cos(a) - t * t * 0.03 * Math.abs(a), z - 0.004 - t * t * 0.05));
        add(sweep(P, [0.002, 0.007, 0.0105, 0.009, 0.002], b.lod ? 3 : 5, { flat: 0.25 }), i % 2 ? col('#f0ebe0') : col('#dcd5c6'), M.felt);
      }
    }
  } else if (kind === 'sarik' || kind === 'kavuk' || kind === 'turban') {
    const n = kind === 'kavuk' ? 'kavuk' : 'sarik';
    b.part(n, { tag: hat, col: headCol, mat: M.cloth2 }); b.part(n + 'cap', { tag: hat, col: red, mat: M.felt, ...(b.lod === 0 ? { out: (y) => (y < 0.962 ? -0.0042 : 0) } : {}) }); // (its rim stays inside the folds)
  } else {
    // turban helmet: gilt band under the flutes, mail curtain; the Mamluks and Persians wound a cloth round a plainer bowl
    const n = kind === 'migfer' ? 'migfer' : 'chichak', c = kind === 'migfer' ? headCol : col('#8d9196');
    b.part(n, { tag: hat, col: c, mat: M.steel });
    if (b.lod < 2) b.part(n, { tag: hat, col: gold, mat: M.brass, out: 0.0012, clip: (x, y) => y < 0.9385 || y > 0.9475 });
    if (kind === 'turbanhelm') b.part('sarik', { tag: hat, col: headCol[0] > 0.6 ? headCol : col('#ece6d6'), mat: M.cloth2 });
    b.part('aventail', { col: col('#6d7177'), mat: M.mail });
  }
  return true;
}

export function realArmour(b, spec) {
  const kit = spec.head, a = spec.men && !spec.men.armoured ? null : kit.armour, c = kit.armourCol || col('#7d8187'), opt = spec.men?.mixed ? ARMOURED : 0;
  const surcoat = surcoatOf(spec, opt), part = (name, o) => b.part(name, { ...o, opt });
  if (a === 'mail') {
    part('mail', { tag: BASE, col: c, mat: M.mail, clip: (x, y, z, arm) => arm <= 0.5 && y < 0.588 });
    if (!surcoat) part('skirt', { tag: { cloth: 2 }, col: c, mat: M.mail, hem: [0.6, 0.33, 0.4], out: 0.004 });
  } else if (a === 'lamellar') {
    part('cuirass', { tag: { over: 1, gap: 0.005, keep: true, stiff: 0.2, lined: 'armhole' }, col: c, mat: M.lamellar, out: 0.002 });
    part('skirtshort', { tag: { cloth: 2 }, col: c, mat: M.lamellar, out: 0.006, hem: [0.6, 0.46, 0.44] });
  } else if (a === 'segmentata') {
    part('cuirass', { tag: { over: 1, gap: 0.005, keep: true, stiff: 0.2, lined: 'armhole' }, col: c, mat: M.segment, out: 0.002 });
    part('m_segshoulder', { col: c, mat: M.steel });
  } else if (a === 'plate') {
    // under a surcoat only the mail at the armpit is seen; the plate itself is left out
    if (!surcoat) part('cuirass', { tag: { over: 1, gap: 0.005, keep: true, stiff: 0.12, lined: 'armhole' }, col: c, mat: M.steel, out: 0.001 });
    if (!surcoat) part('skirtshort', { tag: { cloth: 2 }, col: c, mat: M.segment, out: 0.004, hem: [0.6, 0.46, 0.475] });
  } else if (a === 'breast') part('cuirass', { tag: { over: 1, gap: 0.005, keep: true, stiff: 0.12, lined: 'armhole' }, col: c, mat: M.steel, out: 0.002 });
  else if (a === 'brig') part('brig', { tag: { over: 1, gap: 0.004, keep: true, stiff: 0.25, lined: 'armhole' }, col: c, mat: M.brig });
  if (surcoat) {
    const cross = surcoat[2];
    part('surcoat', { tag: { over: 2, gap: 0.006, keep: true, id: 'surcoat', lined: 'armhole' }, clip: (x, y) => y < 0.588, col: surcoat[1], mat: M.cloth, out: a === 'plate' ? 0.0085 : 0.001 });
    if (cross) for (const [x0, x1, y0, y1, nx, ny] of [[-0.013, 0.013, 0.615, 0.818, 2, 22], [-0.062, -0.013, 0.737, 0.763, 7, 3], [0.013, 0.062, 0.737, 0.763, 7, 3]]) b.add(new THREE.PlaneGeometry(x1 - x0, y1 - y0, b.lod ? Math.ceil(nx / 3) : nx, b.lod ? Math.ceil(ny / 3) : ny).translate((x0 + x1) / 2, (y0 + y1) / 2, 0.2), { skin: torsoSkin, col: cross, mat: M.cloth, opt, tag: { decal: 'surcoat' } });
    part('skirt', { tag: { cloth: 3 }, col: surcoat[1], mat: M.cloth, out: 0.01, hem: [0.6, 0.33, spec.mounted ? 0.46 : 0.36] });
  }
}

export function realHorse(b, tack = {}) {
  b.tag = { horse: true };
  horseParts(b, tack);
  b.tag = null;
}
function horseParts(b, tack) {
  const lo = b.lod > 0;
  b.part('horse', { col: WHITE3, mat: M.hide });
  b.part('horseeyes', { col: [0.03, 0.02, 0.015], mat: M.eye });
  b.part('mane', { col: WHITE3, mat: M.mane, move: tack.caparison ? ([x, y, z]) => [x + Math.max(-1, Math.min(1, x / 0.03)) * 0.017, y + 0.009, z] : null }); // (over the horse's cloth)
  b.part('tail', { col: WHITE3, mat: M.mane });
  const cloth = tack.cloth || col('#7a1f2a'), leather = tack.saddle || col('#4a3020');
  // tack cut from the horse's own surface, so it fits the back, girth and head
  b.part('saddlecloth', { col: cloth, mat: M.cloth, out: 0.011 });
  b.part('saddle', { col: leather, mat: M.leather, out: 0.018 });
  if (tack.caparison) b.part('caparison', { col: tack.caparison, mat: M.cloth, out: 0.013 });
  if (!tack.caparison) b.part('girth', { col: shade(leather, 0.7), mat: M.leather, out: 0.013 });
  if (!tack.caparison) b.part('breaststrap', { col: shade(leather, 0.7), mat: M.leather, out: 0.005 }); // (under the cloth)
  b.part('bridle', { col: shade(leather, 0.55), mat: M.leather, out: 0.004 });
  if (lo) return;
  const { back } = figureData(), bit = [0.050, 0.880, 0.738]; // (the corner of the mouth)
  // rolled pommel and cantle, stirrups
  for (const [z, h, y] of [[0.075, 0.05, back[2]], [-0.16, 0.07, back[0]]]) b.add(new THREE.TorusGeometry(0.075, 0.017, 6, 16, Math.PI).scale(1, (h + 0.03) / 0.075, 1).translate(0, y - 0.03, z), { bone: B.horse, col: leather, mat: M.leather });
  // reins: from the bit to the rider's left hand
  for (const s of [1, -1]) {
    const a = new THREE.Vector3(s * bit[0], bit[1], bit[2] - 0.010), c = new THREE.Vector3(0.05, 1.07, 0.2);
    const pts = Array.from({ length: 9 }, (_, i) => a.clone().lerp(c, i / 8).add(new THREE.Vector3(s * 0.05 * Math.sin((i / 8) * Math.PI), -0.05 * Math.sin((i / 8) * Math.PI), 0)));
    b.add(sweep(pts, pts.map(() => 0.0032), 4), { col: shade(leather, 0.5), mat: M.leather, skin: (v) => { const t = Math.max(0, Math.min(1, (a.z - v.z) / (a.z - c.z))); return t < 0.5 ? [B.hhead, B.horse, t] : [B.horse, B.hhead, 1 - t]; } });
  }
  for (const s of [1, -1]) { // the rings of the bit, and the strap that holds them
    b.add(new THREE.TorusGeometry(0.0115, 0.0026, 6, 16).rotateY(Math.PI / 2 - s * 0.15).translate(s * bit[0], bit[1], bit[2]), { bone: B.hhead, col: col('#8d939a'), mat: M.steel });
    b.add(sweep([new THREE.Vector3(s * bit[0], bit[1] + 0.010, bit[2] - 0.004), new THREE.Vector3(s * 0.0505, 0.908, 0.722), new THREE.Vector3(s * 0.050, 0.928, 0.706)], [0.0046, 0.0046, 0.0046], 4, { flat: 0.4 }), { bone: B.hhead, col: shade(leather, 0.55), mat: M.leather });
  }
  if (tack.year >= 1700) { b.add(new THREE.CapsuleGeometry(0.036, 0.25, 6, 14).rotateZ(Math.PI / 2).translate(0, back[0] + 0.055, -0.215), { bone: B.horse, col: tack.roll || cloth, mat: M.cloth }); for (const x of [0.07, -0.07]) b.add(new THREE.TorusGeometry(0.0372, 0.003, 5, 18).rotateY(Math.PI / 2).translate(x, back[0] + 0.055, -0.215), { bone: B.horse, col: shade(leather, 0.6), mat: M.leather }); } // the cloak rolled behind the saddle
  if (tack.stirrups !== false) for (const s of [1, -1]) {
    b.add(new THREE.BoxGeometry(0.004, 0.26, 0.018).rotateZ(s * 0.12).translate(s * 0.217, 0.735, 0.03), { bone: B.horse, col: shade(leather, 0.7), mat: M.leather });
    b.add(new THREE.TorusGeometry(0.03, 0.005, 5, 12).scale(1.15, 1, 1).translate(s * 0.232, 0.585, 0.03), { bone: B.horse, col: col('#8d939a'), mat: M.steel });
  }
}
