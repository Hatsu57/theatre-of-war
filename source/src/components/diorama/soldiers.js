// The replay's soldiers: period kit → procedural figure, the PBR soldier material (GPU-posed,
// per-man variation, procedural cloth/mail/metal detail) and the instanced sets with two levels of
// detail that the diorama fills every frame.
import { breathe } from '../../utils/breathe.js';
import * as THREE from 'three';
import { Builder, M, col, HEAD_C, addBody, addHead, addHorse, addSkirt, torsoLayer, torsoSkin, useMeasuredBody } from './soldierBody.js';
import { figureData, figureTextures } from './figureParts.js';
import { realBody, realHead, realHat, realArmour, realHorse } from './realFigure.js';
import { hatFor, regularHat } from './headgear.js';
import { fieldPack, frontPouches, fieldKit } from './fieldkit.js';
import { cutFor } from './uniforms.js';
import { addShield, shieldPaint, shieldUniforms, SHIELD_VERT, SHIELD_FRAG } from './shields.js';
import { haveHelms, menFor, pickMan, oldHat, kitForArm, TRIMMED } from './helmets.js';
import { addHeadgear, addWeapon, addArmour, addCrossBelts, addBandolier, addPouches, addKnapsack, addCartridgeBox, addScabbard, addWWKit, addQuiver, addSabreHip, addHorn } from './soldierGear.js';
import { outfitSpec } from './troops.js';
import { STYLE, rigVertPars } from './soldierRig.js';
import { layout, poseMan, NCOL, NROW } from './soldierSim.js';
import { measure, bind, seat } from './figureBind.js';
import { frameHeight, detail } from '../../render/gfx.js';
import { CLOTH_PARS, weaveTexture, tailorOf } from './cloth.js';
import { NOISE3_GLSL, noiseTable } from '../../render/noise.js';

export { STYLE };
const C = col;
// Rig space is in units of a man's height (crown about 1.0); the board's miniatures stand FIG_H tall.
export const FIG_SCALE = 0.03;
const seatHat = () => new THREE.Matrix4().makeTranslation(HEAD_C[0], HEAD_C[1] + (figureData() ? -0.006 : 0.009), HEAD_C[2] - 0.003)
  .multiply(new THREE.Matrix4().makeRotationX(figureData() ? -0.08 : -0.16)).multiply(new THREE.Matrix4().makeScale(...(figureData() ? [1.07, 1.05, 1.07] : [1, 1, 1]))).multiply(new THREE.Matrix4().makeTranslation(-HEAD_C[0], -HEAD_C[1], -HEAD_C[2]));
const SKIN_EU = [C('#e3bfa3'), C('#b98d6e')];
const SKIN_MED = [C('#d9ae8c'), C('#a77a58')];
const SKIN_SOUTH = [C('#cc9c78'), C('#8a5e40')];
const NORTH = { viking: 0.7, saxon: 0.6, denmark: 0.7, sweden: 0.75, finland: 0.75, britain: 0.5, germany: 0.5, prussia: 0.5, dutch: 0.55, russia: 0.5, ussr: 0.5, poland: 0.45, france: 0.35, germanic: 0.55, austria: 0.4, hungary: 0.3, usa: 0.45, italy: 0.15, spain: 0.12, rome: 0.15, byzantine: 0.12, greece: 0.1, balkan: 0.2, crusader: 0.35, arab: 0.03, persian: 0.03, ottoman: 0.06, steppe: 0.05, japan: 0 };
const SOUTH = new Set(['arab', 'persian', 'ottoman', 'steppe']);
const MED = new Set(['italy', 'spain', 'rome', 'byzantine', 'greece', 'balkan']);

// Facial hair fashions by period (shares of beards and of moustaches).
function facialHair(year, nation) {
  if (nation === 'ottoman') return [0.25, 0.65];
  if (SOUTH.has(nation)) return [0.6, 0.25];
  if (year < 300) return [0.45, 0.08];
  if (year < 1000) return [0.5, 0.2];
  if (year < 1450) return [0.35, 0.15];
  if (year < 1650) return [0.4, 0.25];
  if (year < 1790) return [0.03, 0.05];
  if (year < 1850) return [0.05, 0.2];
  if (year < 1914) return [0.2, 0.5];
  if (year < 1919) return [0.03, 0.35];
  return [0.02, 0.08];
}

const isMetal = (c) => c && Math.abs(c[0] - c[2]) < 0.12 && c[0] > 0.45;
const gray = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

/**
 * What a side's figure of a kind wears and carries. kit comes from kits.js (kitFor).
 * Returns { body, head (kit for headgear), styles: [{ style, weapon, opt }], shield, extras }.
 */
export function figureSpec(...a) {
  const spec = plainSpec(...a);
  if (haveHelms()) spec.men = menFor(spec); // who of them wears which helmet or hat, and who has armour (helmets.js)
  return spec;
}
// Peoples whose archers shot the short composite bow of horn and sinew; the west and the north shot a long stave.
const HORN = new Set(['rome', 'byzantine', 'persian', 'steppe', 'ottoman', 'azab', 'egypt', 'russia', 'hungary', 'georgia']);
const bowOf = (nation, year) => (HORN.has(nation) || (nation === 'arab' && year >= 750) ? 'hornbow' : 'bow');
function plainSpec(kit0, year, kind, nation, { horseArcher = false, field = {} } = {}) {
  if (nation === 'russia' && year >= 1700 && year < 1703) year = 1699; // (kits.js)
  if (kit0.outfit) return outfitSpec(kit0, year, kind, nation, horseArcher);
  // Full harness was for men-at-arms: from about 1420 the common foot wear a breastplate over the
  // livery coat and cloth hose, and gunners no armour at all.
  kit0 = kitForArm(kit0, nation, year, kind);
  const foot = kit0.armour === 'plate' && kind !== 'cav' && (year >= 1420 || kind === 'crew');
  const kit = foot ? { ...kit0, armour: kind === 'crew' ? null : 'breast', legs: kit0.hose || C('#5a4a40') } : kind === 'crew' && year >= 1300 && kit0.armour ? { ...kit0, armour: null } : kit0;
  const body = { coat: kit.coat, legs: kit.legs, collar: null, cuffs: null, boots: { type: 'shoe', col: C('#2a211a') } };
  const head = { ...kit, hat: hatFor(nation, year, kit, kind) };
  const extras = [];
  let shield = kit.shield || null;
  let styles = [];
  const skinLegs = kit.legs && kit.legs[0] > 0.75 && kit.legs[1] > 0.6 && kit.legs[2] > 0.5 && kit.legs[0] - kit.legs[2] > 0.15;
  const mounted = kind === 'cav';
  if (year < 1450 || (year < 1500 && nation !== 'ottoman') || (year < 1550 && ['arab', 'persian', 'steppe'].includes(nation))) {
    const roman = kit.head === 'galea';
    if (skinLegs || roman) { body.bareLegs = true; body.boots = { type: 'sandal', col: C('#5a3a22') }; }
    else body.boots = { type: 'ankle', col: C('#3a2a1c') };
    if (kit.legs === kit.armourCol || (isMetal(kit.legs) && kit.armour === 'mail')) { body.legsMat = M.mail; body.legs = kit.legs; }
    if (kit.armour === 'plate') { body.plateLimbs = kit.armourCol; body.boots = { type: 'boot', col: gray(kit.armourCol, 0.95), high: 0.12 }; }
    body.skirt = { hem: roman ? 0.47 : 0.43, col: kit.coat, mat: M.cloth };
    if (roman) body.bareArms = true;
    if (kit.surcoat) extras.push(['surcoat', kit.surcoat, kit.cross]);
    if (kind === 'arch') {
      // Archers: padded jack instead of the men-at-arms' plate, an open kettle hat, no shield.
      shield = null;
      if (!roman && (kit.armour === 'plate' || kit.armour === 'mail')) { head.armour = null; body.coat = C('#b8ab8a'); body.skirt = { hem: 0.45, col: C('#b8ab8a'), mat: M.cloth }; body.plateLimbs = null; body.legsMat = M.cloth2; body.legs = C('#5a4a3a'); body.boots = { type: 'ankle', col: C('#3a2a1c') }; }
      if (['greathelm', 'bascinet', 'sallet'].includes(kit.head)) head.head = year >= 1200 ? 'kettle' : 'nasal';
      styles = [{ style: STYLE.bow, weapon: bowOf(nation, year) }];
      extras.push(['quiver'], ['melee', 'falchion']);
    } else if (mounted) {
      styles = horseArcher ? [{ style: STYLE.sabre, weapon: bowOf(nation, year) + 'L' }] : [{ style: STYLE.lance, weapon: roman || kit.head === 'ridge' ? 'spear' : 'lance', opt: 5 }];
      if (!horseArcher) extras.push(['melee', 'sidearm']);
      if (roman) shield = { ...kit.shield, shape: 'oval' };
    } else if (roman) {
      styles = [{ style: STYLE.roman, weapon: 'pilum' }];
      extras.push(['gladiusHip']);
    } else if (!shield) {
      // The Swiss: halberdiers in the middle of the block, pikes round them.
      styles = nation === 'swiss' && year >= 1420 ? [{ style: STYLE.polearm, weapon: 'polearm', opt: 6 }, { style: STYLE.pike, weapon: 'pike', opt: 7, share: 0.6 }] : [{ style: STYLE.polearm, weapon: 'polearm' }];
      extras.push(['swordHip']);
    } else {
      styles = [{ style: STYLE.spear, weapon: 'spear' }];
      extras.push(['swordHip']);
    }
    body.waistBelt = C('#3a2a1c');
  } else if (year < 1700) {
    // on foot: breeches to the knee, stockings and shoes; high boots were for riders, and for the streltsy
    const west = !['ottoman', 'arab', 'persian', 'steppe', 'russia', 'poland', 'hungary'].includes(nation);
    body.boots = { type: (year >= 1600 && mounted) || nation === 'russia' ? 'boot' : 'ankle', col: C(nation === 'russia' ? '#7a4a26' : '#3a2a1c'), high: 0.2 };
    if (west && !mounted && year >= 1540) {
      body.breeches = { stocking: C(year < 1600 ? '#8a7f6a' : '#aaa28f'), garter: kit.belts && kit.belts[0] > 0.3 ? kit.belts : kit.coat }; body.boots = { type: 'shoe', col: C('#33261b') };
      if (kind !== 'crew') extras.push(['swordHip']); if (year < 1690) extras.push(['bandolier']);
      body.band = year >= 1600; body.cut = cutFor(nation, year, kit, kind, field);
    }
    body.skirt = { hem: nation === 'russia' && !mounted ? 0.27 : 0.5, col: kit.coat, mat: M.cloth, flare: 0.6 };
    body.collar = kit.collar || C('#e8e4da');
    body.waistBelt = C('#3a2a1c');
    shield = null;
    if (mounted) { styles = [year < 1600 ? { style: STYLE.lance, weapon: 'lance', opt: 5 } : { style: STYLE.sabre, weapon: 'broadsword' }]; if (year < 1600) extras.push(['melee', 'sidearm']); }
    else if (kind === 'arch' && year < 1500) { styles = [{ style: STYLE.bow, weapon: bowOf(nation, year) }]; extras.push(['quiver'], ['melee', 'falchion']); }
    else if (['ottoman', 'russia', 'poland', 'arab', 'persian', 'steppe'].includes(nation)) styles = [{ style: STYLE.musket, weapon: 'matchlock' }];
    else if (kind === 'arch') styles = [{ style: STYLE.musket, weapon: 'matchlock' }]; // companies of arquebusiers
    else if (nation === 'britain' && year < 1560) { styles = [{ style: STYLE.polearm, weapon: 'polearm' }]; extras.push(['swordHip']); } // billmen
    else if (year < 1500 || (nation === 'scotland' && year < 1545)) styles = [{ style: STYLE.pike, weapon: 'pike' }];
    else {
      // Pike and shot: pikemen in the centre of the block, musketeers on its wings.
      const shot = year < 1550 ? 0.17 : year < 1600 ? 0.4 : year < 1650 ? 0.6 : 0.75;
      styles = [{ style: STYLE.pike, weapon: 'pike', opt: 6, share: 1 - shot }, { style: STYLE.musket, weapon: year >= 1690 ? 'musket' : 'matchlock', opt: 7, share: shot }];
    }
  } else if (['arab', 'persian', 'steppe'].includes(nation) || (nation === 'ottoman' && year < 1828)) {
    // robes, sash and baggy trousers; the Mamluks on horseback with their sabres
    body.skirt = { hem: 0.33, col: kit.coat, mat: M.cloth }; body.sash = C('#c9b27a'); body.boots = { type: mounted ? 'boot' : 'ankle', col: C('#7a3420'), high: 0.24 }; body.robed = true;
    styles = mounted ? [{ style: STYLE.sabre, weapon: 'sabre' }] : year < 1886 ? [{ style: STYLE.musket, weapon: 'musket' }] : [{ style: STYLE.rifle, weapon: 'rifle' }]; if (!mounted) extras.push(['sabreHip']);
  } else if (year < 1914) {
    body.tails = kit.coat;
    body.cut = cutFor(nation, year, kit, kind, field);
    body.cuffs = kit.cuffs || null;
    body.collar = kit.cuffs || kit.coat;
    body.boots = { type: 'gaiter', col: C('#1f1d1b'), gaiter: year < 1790 ? C('#e5e0d2') : C('#24221f') };
    if (year >= 1850) body.boots = { type: 'ankle', col: C('#1f1d1b') };
    if (mounted) { styles = [{ style: STYLE.sabre, weapon: 'sabre' }]; body.boots = { type: 'boot', col: C('#1f1d1b'), high: 0.3 }; }
    else {
      styles = [{ style: year < 1870 ? STYLE.musket : STYLE.rifle, weapon: year < 1886 ? 'musket' : 'rifle' }];
      const cut = body.cut, belts = cut ? cut.cross : 2;
      if (kit.belts && belts) extras.push(['crossBelts', kit.belts, belts === 1]);
      if (cut?.pouches) extras.push(['pouches', cut.pouches]); else extras.push(['cartridge']);
      if (year >= 1790 && nation !== 'scotland') extras.push(['knapsack']);
      if (nation === 'scotland' && year < 1760) { styles = [{ style: STYLE.musket, weapon: 'musket', opt: 6 }, { style: STYLE.roman, weapon: 'broadsword', opt: 7, share: 0.45 }]; extras.push(['swordHip']); }
    }
  } else {
    const ww2 = year >= 1936;
    body.cut = cutFor(nation, year, kit, kind, field);
    body.collar = kit.coat;
    const booted = ['germany', 'prussia', 'saxony', 'bavaria', 'austria', 'hungary', 'ussr', 'russia', 'finland', 'poland'].includes(nation);
    body.boots = booted ? { type: 'boot', col: C('#2a2018'), high: 0.25 } : ww2 ? { type: 'gaiter', col: C('#2a2018'), gaiter: gray(kit.legs, 0.95) } : { type: 'puttee', col: C('#2a2018'), puttee: gray(kit.legs, 0.95) };
    // Greatcoats: French horizon blue in the Great War, the Soviet shinel.
    if ((nation === 'france' && !ww2) || nation === 'ussr' || nation === 'russia') body.skirt = { hem: 0.36, col: kit.coat, mat: M.cloth, flare: 1.3 };
    else body.skirt = { hem: 0.53, col: kit.coat, mat: M.cloth, flare: 0.3 };
    body.waistBelt = kit.belts || C('#3a2a1c');
    if (mounted) styles = [{ style: STYLE.sabre, weapon: 'sabre' }];
    else { styles = [{ style: STYLE.rifle, weapon: 'rifle' }]; extras.push(['ww', { pouches: kit.belts || C('#4a4030'), canister: nation === 'germany' && year >= 1916 }]); }
  }
  // Gunners leave pack, shield and firelock behind the line and carry the tools of the piece.
  if (kind === 'crew') {
    shield = null;
    for (let i = extras.length - 1; i >= 0; i--) if (['knapsack', 'cartridge', 'crossBelts', 'quiver', 'bandolier'].includes(extras[i][0])) extras.splice(i, 1);
    styles = [{ style: STYLE.pike, weapon: year < 1865 ? 'rammer' : 'shell', opt: 6 }, { style: STYLE.pike, weapon: 'handspike', opt: 7, share: 0.5 }];
  }
  // Eastern dress: long kaftans over baggy trousers.
  if (year < 1828 && ['ottoman', 'arab', 'persian', 'steppe'].includes(nation)) {
    body.wide = true;
    if (body.skirt && !body.robed && kit.armour !== 'mail') body.skirt = { ...body.skirt, hem: nation === 'ottoman' && year < 1750 ? 0.27 : 0.33 };
  }
  return { body, head, styles, shield, extras, kit, year, kind, nation, mounted };
}

/** From when a people rode with stirrups: brought by the Avars in the sixth century, taken up from east to west; rounded. */
const STIRRUPS = { steppe: 560, hungary: 560, byzantine: 590, persian: 9999, arab: 690, rome: 9999 };
const rigs = new WeakMap();
/** The figure's physics (collision shapes, cloth, gear), measured once from its most detailed mesh. */
export function figureRig(spec) {
  let r = rigs.get(spec);
  if (!r) { const b = dress(spec, 0); seat(b.parts); rigs.set(spec, (r = measure(b.parts, spec.mounted))); b.parts.forEach((p) => p.dispose()); }
  return r;
}
/** Build the mesh for a figure spec at a level of detail, bound to its physics. */
export function buildFigure(spec, lod) {
  const rig = figureRig(spec), b = dress(spec, lod);
  seat(b.parts);
  bind(b.parts, rig, layout(spec.mounted));
  return b.build();
}
/** The figure at several levels of detail, one at a time, so that the page stays alive in between; null if no longer wanted. */
export async function figureLevels(spec, lods, wanted = () => true) {
  const out = [];
  for (const l of lods) { await breathe(); if (!wanted()) { out.forEach((g) => g.dispose()); return null; } out.push(buildFigure(spec, l)); }
  return out;
}
/** The unmerged parts, bound (for tests). */
export function figureParts(spec, lod) { const b = dress(spec, lod); seat(b.parts); bind(b.parts, figureRig(spec), layout(spec.mounted)); return b.parts; }
function dress(spec, lod) {
  const b = new Builder(lod);
  const real = Boolean(figureData());
  if (real) useMeasuredBody();
  const seg = [18, 11, 5, 4][lod];
  b.tag = { horse: true };
  if (spec.mounted) (real ? realHorse : addHorse)(b, { cloth: spec.kit.surcoat || spec.kit.cuffs || C('#7a1f2a'), caparison: spec.year >= 1150 && spec.year < 1450 && spec.kit.surcoat ? spec.kit.surcoat : null, stirrups: spec.year >= (STIRRUPS[spec.nation] ?? 700), year: spec.year, ...spec.tack });
  b.tag = null;
  const body = { ...spec.body };
  if (spec.mounted) { body.skirt = body.skirt ? { ...body.skirt, hem: Math.max(body.skirt.hem, 0.47) } : null; body.tails = null; }
  if (real) { realBody(b, body, spec); realHead(b, spec, Boolean(body.plateLimbs) || ['mail', 'plate'].includes(spec.head?.armour)); realArmour(b, spec); }
  else { addBody(b, body); addHead(b, {}); addArmour(b, spec.head, seg); }
  b.vamplate = spec.year >= 1350 && spec.year < 1650 && !['ottoman', 'arab', 'steppe', 'egypt'].includes(spec.nation); // the steel cone that guards the hand on a knight's lance
  for (const [k, a, c2] of spec.extras) {
    if (typeof k === 'function') { k(b, spec); continue; } // (officers.js)
    if (lod > 1 && !['surcoat', 'crossBelts', 'knapsack', 'melee', 'bandolier'].includes(k)) continue;
    if (k === 'surcoat' && real) continue;
    if (k === 'surcoat') {
      b.add(torsoLayer(0.57, 0.83, 0.02, seg), { skin: torsoSkin, col: a, mat: M.cloth, colFn: c2 ? (v, c) => ((Math.abs(v.x) < 0.012 && v.z > 0 && v.y > 0.6) || (Math.abs(v.y - 0.75) < 0.012 && v.z > 0 && Math.abs(v.x) < 0.06) ? c2 : c) : null });
      addSkirt(b, { hem: spec.mounted ? 0.48 : 0.38, col: a, mat: M.cloth, top: 0.6, out: 0.024, flare: 0.9 }, seg);
    }
    if (k === 'crossBelts') addCrossBelts(b, a, c2);
    if (k === 'bandolier') addBandolier(b, spec.kind === 'arch' ? 0 : 7);
    if (k === 'pouches') real ? frontPouches(b, spec, a) : addPouches(b, a);
    if (k === 'knapsack') real ? fieldPack(b, spec) : addKnapsack(b);
    if (k === 'cartridge') addCartridgeBox(b);
    if (k === 'ww') real ? fieldKit(b, spec, a.pouches, { mask: a.canister }) : addWWKit(b, a);
    if (k === 'quiver') addQuiver(b, a);
    if (k === 'sabreHip') addSabreHip(b, a === 'empty');
    if (k === 'horn') addHorn(b);
    if (k === 'melee') addWeapon(b, a, { year: spec.year, opt: a === 'kilij' ? 4 : 0 });
    if (k === 'swordHip') addScabbard(b, 1, C('#3a2a1c'), 0.34, C('#5d6066'));
    if (k === 'gladiusHip') addScabbard(b, -1, C('#6b4a2e'), 0.22, C('#d8c8a8'), 5);
  }
  // Headgear is modelled level about the head centre; worn, it sits above the brow in front and
  // lower over the nape, so tip it back and lift it a little.
  let h0real = 0; const h0 = b.parts.length, seat = seatHat();
  if (!(real && (regularHat(b, spec) || oldHat(b, spec) || realHat(b, spec)))) addHeadgear(b, spec.head);
  else h0real = b.parts.length;
  for (let i = h0real || h0; i < b.parts.length; i++) b.parts[i].applyMatrix4(seat);
  for (const st of spec.styles) {
    if (typeof st.weapon === 'function') st.weapon(b, spec);
    else if (st.weapon === 'bowL' || st.weapon === 'hornbowL') addWeapon(b, st.weapon.slice(0, -1), { year: spec.year, opt: st.opt || 0, side: 'L', noDraw: true });
    else addWeapon(b, st.weapon, { year: spec.year, opt: st.opt || 0, side: st.weapon === 'bow' || st.weapon === 'hornbow' ? 'L' : 'R' });
  }
  addShield(b, spec.shield);
  return b;
}

// ---------- material ----------
const FRAG_PARS = /* glsl */ `
uniform sampler2D uSkinMap;
uniform sampler2D uHideMap;
varying vec3 vTex;
varying vec4 vMot;
varying vec3 vRest;
varying float vMat;
varying vec4 vInst;
varying vec3 vSkinC;
varying vec3 vHairC;
varying vec3 vCoatC;
varying vec3 vTintC;
${NOISE3_GLSL}vec3 twPerturb(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection) {
  vec3 vSigmaX = normalize(dFdx(surf_pos.xyz));
  vec3 vSigmaY = normalize(dFdy(surf_pos.xyz));
  vec3 vN = surf_norm;
  vec3 R1 = cross(vSigmaY, vN);
  vec3 R2 = cross(vN, vSigmaX);
  float fDet = dot(vSigmaX, R1) * faceDirection;
  vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
  return normalize(abs(fDet) * surf_norm - vGrad);
}
/** Rows of laced scales (lamellar, 16) or overlapping hoops (segmented plate, 17): 0 in the gaps, 1 on the plates. */
float twPlates(int m, vec3 p) {
  float a = atan(p.x, p.z) * (m == 16 ? 9.0 : 0.0);
  float r = p.y * (m == 16 ? 46.0 : 30.0);
  float row = floor(r), fy = fract(r);
  float fx = m == 16 ? abs(fract(a * 1.6 + mod(row, 2.0) * 0.5) - 0.5) * 2.0 : 0.0;
  return smoothstep(0.0, 0.16, fy) * (1.0 - smoothstep(0.8, 0.98, fx));
}
/** Rows of rivet heads holding the plates inside a brigandine: 1 on a rivet. */
float twRivets(vec3 p) {
  float a = atan(p.x, p.z - 0.01) * 10.5;
  vec2 q = vec2(a, p.y * 44.0);
  q.x += mod(floor(q.y), 2.0) * 0.5;
  vec2 f = vec2(fract(q.x) - 0.5, (fract(q.y) - 0.5) * 0.9);
  return 1.0 - smoothstep(0.09, 0.16, length(f));
}
vec3 twGx, twGy; float twPat = 0.0; // how the rest position changes from pixel to pixel; the mail's rings or the hair's strands here
/** Rows of riveted rings: 0 in the gaps, 1 on the wire. */
float twRings(vec3 p) {
  // laid out along the surface: across it in the nearest of eight directions, and down it, straight or on a slope (instep, shoulder)
  vec3 n = normalize(cross(twGx, twGy) + vec3(0.0, 0.0, 1e-12));
  float a = floor(atan(n.x, n.z) / 0.7854 + 0.5) * 0.7854, sl = abs(n.y), ca = cos(a), sa = sin(a);
  vec2 q = (sl > 0.92 ? p.xz : vec2(p.x * ca - p.z * sa, sl < 0.4 ? p.y : 0.7071 * (p.y - sign(n.y) * (p.x * sa + p.z * ca)))) * vec2(205.0, 265.0);
  float h = 0.0, r0 = floor(q.y);
  for (int j = -1; j <= 1; j++) { // each ring hangs through those of the rows above and below; the rows lean by turns left and right
    float r = r0 + float(j), odd = mod(r, 2.0), x = q.x + odd * 0.5; vec2 d = vec2(fract(x) - 0.5, (q.y - r - 0.5) * 0.78);
    for (int i = -1; i <= 1; i++) { vec2 e = d - vec2(float(i), 0.0); h = max(h, (1.0 - smoothstep(0.02, 0.17, abs(length(e) - 0.50))) * (0.62 + 0.76 * e.x * (odd * 2.0 - 1.0))); }
  }
  return h;
}
/** Hair combed from the crown downwards: strands and locks, 0 between them, 1 on top. */
float twStrands(vec3 p, float fw) {
  float a = atan(p.x, p.z - 0.012) * 0.062, y = p.y + 0.35 * p.z;
  float lip = step(0.045, p.z) * step(0.8988 - 0.155 * abs(p.x), p.y) * step(p.y, 0.9080) * step(abs(p.x), 0.0250); // (the moustache: combed outwards from the middle)
  a = mix(a, p.y + 0.30 * abs(p.x) + 14.0 * p.x * p.x, lip); y = mix(y, abs(p.x), lip);
  float lock = twN3(vec3(a * 420.0 + 2.2 * twN3(vec3(a * 120.0, y * 46.0, 1.0)), y * 26.0, 4.0)), hair = twN3(vec3(a * 1500.0 + 3.0 * lock, y * 60.0, 9.0));
  return mix(lock, 0.45 * lock + 0.55 * hair, clamp(1.0 - fw * 420.0, 0.0, 1.0));
}
// fur: locks that fall outwards and down, each of many fine hairs; far off only its colour is left
float twFur(vec3 p, float fw) {
  vec3 q = p - vec3(0.0, 0.955, 0.027); float a = atan(q.x, q.z) * 0.07, y = q.y - 0.8 * length(q.xz), wob = twN3(vec3(a * 150.0, y * 70.0, 2.0));
  float lock = twN3(vec3(a * 300.0 + 2.6 * wob, y * 90.0 + 1.5 * wob, 4.0)), hair = twN3(vec3(a * 1700.0 + 5.0 * lock, y * 130.0, 9.0));
  return mix(mix(lock, 0.5 * lock + 0.5 * hair, clamp(1.0 - fw * 420.0, 0.0, 1.0)), 0.5, smoothstep(0.0016, 0.0056, fw));
}
float twLined = 0.0, twWet = 0.0, twGrime = 0.0; // lines of an older face; where skin shines; dirt on iron and leather
/** What a life outdoors does to skin: blood near the surface, sun, a day's beard, lines, and the dirt of the march. */
void twFlesh(inout vec3 c, vec3 p, float seed, float wear, float fw) {
  float s1 = fract(sin(seed * 517.3) * 4375.85), s2 = fract(sin(seed * 911.7) * 2917.13), s3 = fract(sin(seed * 353.9) * 7919.77);
  vec3 blood = vec3(1.07, 0.84, 0.78); float n = twN3(p * 46.0 + seed * 31.0), lum = dot(c, vec3(0.35, 0.5, 0.15));
  if (p.y > 0.84) {
    float front = smoothstep(0.0, 0.05, p.z), x = abs(p.x);
    float red = exp(-dot(vec2(x - 0.026, p.y - 0.909), vec2(x - 0.026, p.y - 0.909)) * 6200.0) * 0.8 + exp(-dot(vec2(x, p.y - 0.908), vec2(x, p.y - 0.908)) * 15000.0) + 0.7 * smoothstep(0.038, 0.046, x) * smoothstep(0.90, 0.925, p.y);
    c *= mix(vec3(1.0), blood, clamp(red * front + 0.25 * n, 0.0, 1.0) * (0.45 + 0.5 * s2));
    c *= 1.0 - 0.16 * front * exp(-dot(vec2((x - 0.0170) * 0.8, p.y - 0.9230), vec2((x - 0.0170) * 0.8, p.y - 0.9230)) * 26000.0) * (0.5 + s1); // tired eyes
    // a day's or a week's beard: round the mouth, over the jaw and down the throat
    float lips = 1.0 - smoothstep(0.7, 1.15, length(vec2(x / 0.0155, (p.y - 0.8885) / 0.0062))), up = 0.9035 + 0.35 * max(0.0, x - 0.022);
    float jaw = (1.0 - smoothstep(up - 0.008, up + 0.003, p.y)) * smoothstep(0.842, 0.862, p.y) * smoothstep(-0.006, 0.022, p.z) * (1.0 - lips), gone = s3 * s3;
    float grain = mix(0.5, twN3(vec3(p.x * 2600.0, p.y * 1500.0, p.z * 2600.0)), clamp(1.0 - fw * 420.0, 0.0, 1.0));
    c = mix(c, c * 0.42 + vHairC * 0.30, clamp(jaw * (0.10 + 0.62 * gone) * (0.35 + 1.3 * grain), 0.0, 0.8));
    c = mix(c, c * vec3(1.02, 0.72, 0.68), lips * 0.35);
    twWet = front * (1.0 - jaw) * (exp(-x * x * 900.0) * 0.6 + 0.4 * n);
    #ifndef TW_LITE
    float old = smoothstep(0.35, 0.95, s1) * clamp(1.0 - fw * 300.0, 0.0, 1.0) * front;
    float brow = smoothstep(0.944, 0.949, p.y) * (1.0 - smoothstep(0.960, 0.966, p.y)) * (1.0 - smoothstep(0.018, 0.034, x));
    twLined = old * (brow * (0.5 + 0.5 * sin((p.y + 0.0016 * sin(p.x * 130.0 + seed * 9.0)) * 1250.0)) + smoothstep(0.028, 0.033, x) * (1.0 - smoothstep(0.038, 0.044, x)) * exp(-pow((p.y - 0.931) * 130.0, 2.0)) * (0.5 + 0.5 * sin((p.y - 0.931) * 1900.0 / (1.0 + (x - 0.028) * 60.0))));
    c *= 1.0 - 0.10 * twLined;
    #endif
  } else c *= mix(vec3(1.0), blood, 0.25 + 0.25 * n); // hands, arms and legs
  float dirt = smoothstep(0.50, 0.80, twN3(p * 27.0 + seed * 71.0) * 0.65 + twN3(p * 95.0 + seed * 13.0) * 0.35);
  c = mix(c, vec3(0.115, 0.085, 0.058) + 0.25 * c, dirt * (0.18 + 0.62 * wear) * (p.y > 0.84 ? 0.62 : 0.85));
}
/** Iron, mail, brass and leather as they look in the field: smeared, scratched, with rust where the damp stays. */
void twWorn(inout vec3 c, int m, vec3 p, float seed, float wear, float fw) {
  float a = twN3(p * 24.0 + seed * 41.0), b = twN3(p * 88.0 + seed * 23.0); twGrime = a * 0.6 + b * 0.4;
  if (m == 4) { c *= 1.0 - (0.16 + 0.62 * wear) * smoothstep(0.30, 0.72, twGrime); return; }
  float rust = smoothstep(0.60, 0.82, twGrime) * wear * (m == 13 ? 0.35 : 0.75);
  c *= 0.82 + 0.30 * a; c = mix(c, m == 13 ? vec3(0.13, 0.11, 0.06) : vec3(0.19, 0.095, 0.045), rust);
  #ifndef TW_LITE
  if (m != 3) { float q = twN3(vec3(p.x * 900.0 + p.y * 520.0, p.y * 40.0 - p.x * 70.0, p.z * 120.0 + seed * 9.0)); c *= 1.0 + 0.35 * smoothstep(0.74, 0.84, q) * clamp(1.0 - fw * 420.0, 0.0, 1.0); }
  #endif
}
${SHIELD_FRAG}
float twHeight(int m, vec3 p, float fw) {
  float h = 0.0;
  if (m == 16 || m == 17) return twPlates(m, p) * 1.2 * clamp(1.0 - fw * 90.0, 0.0, 1.0) + 0.3 * twN3(p * 150.0);
  if (m == 14 || m == 15) return twN3(p * 700.0) * 0.12 * clamp(1.0 - fw * 700.0, 0.0, 1.0) + 0.10 * twLined;
  if (m == 0 || m == 9 || m == 18 || m == 20 || m == 21) {
    // cloth: small creases plus a fine weave where the pixels allow it (the folds are modelled)
    h = 0.22 * twN3(p * vec3(60.0, 30.0, 60.0)) + 0.12 * twN3(p * 150.0);
    h += 0.3 * sin(p.y * 900.0) * sin(p.x * 900.0 + p.z * 900.0) * clamp(1.0 - fw * 500.0, 0.0, 1.0);
  } else if (m == 3) {
    // riveted mail: rows of rings
    h = twPat * (1.0 - smoothstep(0.0012, 0.0036, fw));
    h += 0.5 * twN3(p * 60.0);
  } else if (m == 2 || m == 13 || m == 10) {
    h = 0.5 * twN3(p * 120.0) + 0.2 * twN3(p * 420.0) + 1.5 * twN3(p * 34.0); // (beaten by hand, and dented since)
  } else if (m == 4) {
    h = twN3(p * 260.0) * 0.6;
  } else if (m == 5) {
    h = 0.6 * sin(p.z * 30.0 + twN3(p * 80.0) * 6.0) + 0.3 * twN3(p * vec3(400.0, 400.0, 40.0));
  } else if (m == 6 || m == 23) {
    h = 1.5 * twPat * clamp(1.0 - fw * 160.0, 0.0, 1.0);
  } else if (m == 22) {
    return twShieldHeight(fw);
  } else if (m == 12) {
    h = sin((p.x + p.z) * 900.0 + twN3(p * 150.0) * 8.0) * clamp(1.0 - fw * 600.0, 0.0, 1.0);
  } else if (m == 11) {
    h = twN3(p * 500.0) * clamp(1.0 - fw * 400.0, 0.0, 1.0);
  } else if (m == 19) {
    h = 0.16 * twN3(p * vec3(60.0, 26.0, 60.0));
  } else if (m == 1) {
    h = twN3(p * 700.0) * 0.25 * clamp(1.0 - fw * 700.0, 0.0, 1.0);
  }
  return h;
}
`;

/** Caps, hoods and hats in the colours men had them made in: felt, woollen cloth, the bright cloth of the landsknechts, fur. */
const HAT_DYES = [['#231e1a', '#3b2d21', '#5a4936', '#76644d', '#2f2c2a', '#4a3a2c'], ['#5a4a38', '#3f4d5e', '#7a3f2c', '#4a5440', '#8a7b5e', '#43352a'], ['#8a2a20', '#26221f', '#a88434', '#3a5540', '#2f4a6a', '#6e2a44'], ['#3a2a1f', '#5a4634', '#2a2420', '#63533f', '#5e4330', '#45352a']];
function vertexSkinColours() {
  return /* glsl */ `
const vec3 TW_HATS[24] = vec3[24](${HAT_DYES.flat().map((h) => `vec3(${C(h).map((v) => v.toFixed(4)).join(', ')})`).join(', ')});
uniform vec3 uSkinA;
uniform vec3 uSkinB;
uniform float uNorth;
uniform float uMotley;
uniform float uDyed;
uniform vec3 uDyes[6];
uniform vec3 uHose[4];
varying vec4 vMot;
varying vec3 vSkinC;
varying vec3 vHairC;
varying vec3 vCoatC;
varying vec3 vTintC;
${SHIELD_VERT}void twColours() {
  float s = aMisc.y;
  float h1 = twHash(s * 17.0), h2 = twHash(s * 29.0), h3 = twHash(s * 41.0), h4 = twHash(s * 53.0);
  vSkinC = mix(uSkinA, uSkinB, pow(h1, 1.3)) * (0.96 + 0.08 * h2);
  // hair: black, dark brown, brown, light brown, fair, red; grey for some older men
  vec3 hc = h2 < 0.35 - uNorth * 0.3 ? vec3(0.035, 0.03, 0.028)
          : h2 < 0.75 - uNorth * 0.3 ? vec3(0.09, 0.06, 0.04)
          : uNorth < 0.1 ? vec3(0.095, 0.060, 0.038)
          : h2 < 0.92 - uNorth * 0.15 ? vec3(0.17, 0.11, 0.06)
          : h2 < 0.975 ? vec3(0.34, 0.25, 0.14)
          : vec3(0.32, 0.12, 0.05);
  if (h3 > 0.93) hc = vec3(0.20, 0.195, 0.19);
  vHairC = hc;
  // horse coats: bay, dark bay, chestnut, black, grey
  vCoatC = h4 < 0.35 ? vec3(0.3, 0.15, 0.07) : h4 < 0.58 ? vec3(0.16, 0.09, 0.05) : h4 < 0.78 ? vec3(0.42, 0.2, 0.08) : h4 < 0.9 ? vec3(0.05, 0.045, 0.04) : vec3(0.55, 0.54, 0.52);
  // cloth: each man's dye lot and fading
  float t = aVar.z;
  // Before uniforms (and in most armies until the 18th century) men wore what they owned: the army's
  // colour leads, with undyed wool, russet, woad blue, green and ochre among it.
  vMot = vec4(0.0); // (for the legs: the colour of the trousers)
  bool twLeg = abs(aMO.x - 20.0) < 0.5;
  if (abs(aMO.x - 9.0) < 0.5 || abs(aMO.x - 11.0) < 0.5 || abs(aMO.x - 23.0) < 0.5) { // caps and hoods (aTex.x: which dyes, helmets.js)
    if (aTex.x > 1.5) vMot = vec4(TW_HATS[int(aTex.x - 1.5) * 6 + int(floor(twHash(s * 113.0 + aTex.x) * 5.999))], 1.0);
  } else if (uMotley > 0.0 && twHash(s * 67.0) < uMotley) {
    float q = twHash(s * 79.0);
    vMot = vec4(q < 0.30 ? vec3(0.42, 0.36, 0.26) : q < 0.48 ? vec3(0.24, 0.15, 0.09) : q < 0.63 ? vec3(0.10, 0.15, 0.24) : q < 0.78 ? vec3(0.15, 0.20, 0.10) : q < 0.9 ? vec3(0.42, 0.29, 0.10) : vec3(0.30, 0.08, 0.06), 1.0);
    if (twLeg) vMot = vec4(vec3(0.30, 0.25, 0.18) * (0.5 + vMot.g * 3.0), 0.9);
  }
  if (uDyed > 0.5 && !(abs(aMO.x - 9.0) < 0.5 || abs(aMO.x - 11.0) < 0.5 || abs(aMO.x - 23.0) < 0.5)) { // a troop with dyes of its own
    vMot = vec4(twLeg ? uHose[int(floor(twHash(s * 97.0) * 3.999))] : uDyes[int(floor(twHash(s * 79.0) * 5.999))], 1.0);
  }
  vTintC = vec3(0.86 + 0.22 * t) * vec3(1.0 + 0.05 * (h3 - 0.5), 1.0, 1.0 - 0.05 * (h3 - 0.5));
  if (abs(aMO.x - 22.0) < 0.5) twBlazon(s, color);
  if (abs(aMO.x - 7.0) < 0.5) { // his eyes: brown in the south, blue, grey and green more often further north
    float e = twHash(s * 131.0), k = 0.03 + 0.8 * uNorth, q = e < k ? e / k : (e - k) / (1.0 - k);
    vMot = vec4(e < k ? (q < 0.45 ? vec3(0.105, 0.140, 0.170) : q < 0.72 ? vec3(0.150, 0.165, 0.170) : vec3(0.120, 0.118, 0.070)) : (q < 0.45 ? vec3(0.055, 0.030, 0.016) : q < 0.85 ? vec3(0.125, 0.070, 0.034) : vec3(0.17, 0.11, 0.045)), 1.0);
  }
}
`;
}

const GRAZED = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\tfloat twNl = dot( nonPerturbedNormal, directLight.direction );\n\t\tdirectLight.color *= smoothstep( 0.0, 0.26, twNl );\n\t\tif ( twM == 14 ) directLight.color *= mix( vec3( 1.35, 0.92, 0.80 ), vec3( 1.0 ), smoothstep( 0.05, 0.55, twNl ) );');

/** An sRGB colour as the vertex colours hold it. */
const hexCol = (h) => C(h);
/**
 * The soldier material. opts: { mounted, skin: [light, dark], north }.
 * Returns { material, depth } (depth = shadow material with the same skinning).
 */
export function soldierMaterial({ faces = null, mounted = false, skin = SKIN_EU, north = 0.4, motley = 0, dyes = null, hose = ['#5a4a34'], tailor = null, shield = null } = {}) {
  const lay = layout(mounted), pars = rigVertPars({ ...lay, ncol: NCOL, nrow: NROW });
  const uniforms = {
    uNz: { value: noiseTable() },
    uBones: { value: null },
    uPix: frameHeight,
    uSkinA: { value: new THREE.Vector3(...skin[0]) },
    uSkinB: { value: new THREE.Vector3(...skin[1]) },
    uNorth: { value: north },
    uMotley: { value: motley },
    uDyed: { value: 0 },
    uDyes: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) },
    uHose: { value: Array.from({ length: 4 }, () => new THREE.Vector3()) },
    uSkinMap: { value: figureTextures.skin },
    uHideMap: { value: figureTextures.horse },
    uFolds: { value: figureTextures.folds }, uWeave: { value: weaveTexture() }, uFoldOn: { value: figureTextures.folds ? 1 : 0 }, uTailor: { value: tailor || new THREE.Vector4(0, 0, 0, 1) },
    ...shieldUniforms(shield),
  }, fm = figureTextures.faces;
  if (fm) Object.assign(uniforms, { uFaces: { value: fm }, uFaceBox: { value: fm.userData.box }, uFaceH: { value: fm.userData.h }, uFaceSet: { value: faces || [0, 1, 2, 3, 4, 11] } });
  if (dyes) { uniforms.uDyed.value = 1; uniforms.uDyes.value = Array.from({ length: 6 }, (_, i) => new THREE.Vector3(...hexCol(dyes[i % dyes.length]))); uniforms.uHose.value = Array.from({ length: 4 }, (_, i) => new THREE.Vector3(...hexCol(hose[i % hose.length]))); }
  // On Low the yarn, stitches, patches and scratches are left out: they show only from a step or two away.
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 }), lite = detail.lite;
  if (lite) material.defines.TW_LITE = '';
  if (fm) material.defines.TW_FACES = '';
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aTex;\nvarying vec3 vTex;\nvarying float vLayer;\nuniform float uPix;\n' + pars + vertexSkinColours())
      .replace('#include <beginnormal_vertex>', 'vTex = aTex; vLayer = floor(aMisc.y * 997.0) * 2.0 + (aSkin.w > 0.5 ? 1.5 : 0.5);\nvec3 objectNormal = vec3(normal);\nvec3 twPos = twSkin(position, objectNormal);\ntwColours();')
      .replace('#include <begin_vertex>', /* glsl */ `vec3 transformed = twPos * ${FIG_SCALE.toFixed(6)};
      #ifdef USE_INSTANCING
      if (aMO.x > 4.5 && aMO.x < 5.5) {
        // spear and pike shafts never draw thinner than about a pixel, or a far one breaks up into floating bits
        mat4 twMV = modelViewMatrix * instanceMatrix;
        float half1 = -(twMV * vec4(transformed, 1.0)).z / (projectionMatrix[1][1] * uPix * length(twMV[1].xyz) * ${FIG_SCALE.toFixed(6)});
        transformed += normalize(objectNormal) * clamp(half1 * 0.95 - 0.008, 0.0, 0.035) * ${FIG_SCALE.toFixed(6)};
      }
      #endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_PARS + CLOTH_PARS)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
      int twM = int(vMat + 0.5);
      float twWear = vInst.y, twMetal = 0.0, twAo = int(vMat + 0.5) == 22 ? 1.0 : vTex.z;
      vec3 twDx = dFdx(vRest), twDy = dFdy(vRest), twSw = fwidth(vTex);
      twGx = twDx; twGy = twDy;
      if (twM == 14) {
        // photographed skin, toned to this man's complexion
        vec3 st = texture2D(uSkinMap, vTex.xy).rgb;
        diffuseColor.rgb = st / vec3(0.68, 0.42, 0.28) * vSkinC * 0.95 * vColor;
        twFlesh(diffuseColor.rgb, vRest, vInst.x, twWear, length(twDx) + length(twDy));
      }
      else if (twM == 15) {
        // photographed hide, recoloured to this horse's coat; the bay-chestnut original shows for chestnuts
        vec3 ht = texture2D(uHideMap, vTex.xy).rgb;
        float hl = dot(ht, vec3(0.4, 0.4, 0.2));
        // (the photographed horse had a pale croup and dark feet; here the body is one colour, a blaze may run down the face,
        //  and white socks, on some legs of some horses, reach down to the hoof)
        float marked = step(0.5, fract(vInst.x * 7.0)), low = 1.0 - smoothstep(0.30, 0.42, vRest.y), leg = fract(vInst.x * 31.0 + step(0.0, vRest.x) * 0.37 + step(0.0, vRest.z) * 0.61);
        float sock = marked * step(0.3, leg) * (1.0 - smoothstep(0.0, 0.010, vRest.y - 0.118 - 0.035 * leg - 0.016 * (twN3(vRest * 70.0) - 0.5) - 0.010 * (twN3(vRest * vec3(260.0, 30.0, 260.0)) - 0.5)));
        float white = max(sock, smoothstep(0.32, 0.6, ht.b) * marked * smoothstep(0.50, 0.60, vRest.z) * smoothstep(0.72, 0.80, vRest.y));
        float tone = hl / 0.16; tone = mix(tone < 1.0 ? tone : 1.0 + 0.42 * (1.0 - exp(-(tone - 1.0) * 1.1)), 1.0, 0.35 * low);
        diffuseColor.rgb = mix(vCoatC * clamp(tone, 0.25, 1.5), mix(ht, vec3(0.56, 0.51, 0.45) * (0.82 + 0.28 * twN3(vRest * vec3(190.0, 26.0, 190.0))), sock), white * 0.9) * vColor;
        // black points: lower legs and muzzle of the bays
        float pts = smoothstep(0.42, 0.24, vRest.y) * step(vCoatC.r, 0.35) * (1.0 - white);
        diffuseColor.rgb *= 1.0 - 0.88 * pts;
        // horn of the hooves, and the bare dark skin of the muzzle
        float horn = 1.0 - smoothstep(0.046, 0.054, vRest.y + 0.006 * sin(vRest.x * 90.0)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055, 0.045, 0.036) * (0.8 + 0.5 * twN3(vRest * vec3(160.0, 12.0, 160.0))), horn);
        diffuseColor.rgb *= 1.0 - 0.45 * smoothstep(0.775, 0.84, vRest.z + 0.25 * (0.95 - vRest.y));
      }
      else if (twM == 1) diffuseColor.rgb = vSkinC * vColor;
      else if (twM == 7 && vColor.b < 0.002) diffuseColor.rgb = (vec3(0.008) + vColor.r * vec3(0.60, 0.55, 0.50) + vColor.g * vMot.rgb) * (1.0 - 0.5 * smoothstep(-0.0005, 0.0050, vRest.y - 0.9321)); // (the upper lid's shadow)
      else if (twM == 6) { twPat = twStrands(vRest, length(twDx) + length(twDy)); float hl = clamp(dot(vHairC, vec3(0.8)), 0.0, 1.0); diffuseColor.rgb = vHairC * vColor * mix(mix(0.45, 0.70, hl), mix(1.5, 1.18, hl), twPat * twPat * (3.0 - 2.0 * twPat)); } // (dark hair has the stronger lights in it)
      else if (twM == 23) { twPat = twFur(vRest, length(twDx) + length(twDy)); diffuseColor.rgb = mix(diffuseColor.rgb, vMot.rgb, vMot.a) * mix(vec3(0.36, 0.35, 0.34), vec3(1.50, 1.45, 1.36), twPat * twPat * (3.0 - 2.0 * twPat)); }
      else if (twM == 22) diffuseColor.rgb = twShield(vColor, twWear, floor(vInst.x * 997.0 + 0.5) * 0.37, twSw, twMetal);
      else if (twM == 8) diffuseColor.rgb = vCoatC * vColor;
      else if (twM == 12) diffuseColor.rgb = (vCoatC.r > 0.4 && abs(vRest.z) > 0.2 ? vCoatC * (vCoatC.b > 0.4 ? 0.85 : 0.5) : vec3(0.04, 0.035, 0.03)) * vColor;
      else if (twM == 0 || twM == 19) diffuseColor.rgb = mix(diffuseColor.rgb, vMot.rgb, vMot.a) * vTintC;
      else if (twM == 20) diffuseColor.rgb = mix(diffuseColor.rgb, vMot.rgb, vMot.a) * mix(vec3(1.0), vTintC, 0.5);
      else if (twM == 9 || twM == 11) diffuseColor.rgb = mix(diffuseColor.rgb, vMot.rgb, vMot.a) * mix(vec3(1.0), vTintC, 0.5);
      else if (twM == 18) diffuseColor.rgb *= mix(vec3(1.0), vTintC, 0.5);
      bool twCloth = twM == 0 || twM == 9 || twM == 18 || twM == 19 || twM == 20 || twM == 21;
      if (twCloth) twTailor(twM, vRest, twDx, twDy);
      float twRiv = twM == 18 ? twRivets(vRest) : 0.0;
      // mud and dust: splashed up the legs, worse for the worn
      if (twM != 7 && twM != 8 && twM != 12 && twM != 14 && twM != 15) {
        float mud = smoothstep(0.32, 0.02, vRest.y) * twWear * (0.6 + 0.4 * twN3(vRest * 90.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.16, 0.11), clamp(mud, 0.0, 0.85));
      }
      if (twM == 2 || twM == 3 || twM == 4 || twM == 10 || twM == 13 || twM == 16 || twM == 17) twWorn(diffuseColor.rgb, twM, vRest, vInst.x, twWear, length(twDx) + length(twDy));
      if (twM == 16 || twM == 17) diffuseColor.rgb *= mix(0.42, 1.0, twPlates(twM, vRest)) * (1.0 - 0.25 * twWear * twN3(vRest * 160.0));
      // natural dyes: never as pure as paint
      if (twCloth) diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15))), diffuseColor.rgb, 0.8) * 0.8;
      if (twCloth) diffuseColor.rgb = twClothColour(diffuseColor.rgb, twM, vRest);
      diffuseColor.rgb *= mix(twCloth ? 0.8 : 0.66, 1.0, twAo);
      if (twM == 18) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.34, 0.2), twRiv);
      if (twM == 3) {
        // the wire shines, the gaps between the rings are dark; far off the two average out
        float rf = 1.0 - smoothstep(0.0012, 0.0036, length(abs(twDx) + abs(twDy)));
        twPat = twRings(vRest);
        diffuseColor.rgb *= mix(0.62, 0.22 + 0.86 * twPat, rf) * (0.84 + 0.3 * twN3(vRest * 70.0));
      }`)
      .replace('#include <roughnessmap_fragment>', /* glsl */ `float roughnessFactor = roughness;
      if (twM == 14) roughnessFactor = 0.62 - 0.20 * twWet;
      else if (twM == 15) roughnessFactor = 0.52;
      else if (twM == 16 || twM == 17) roughnessFactor = 0.36 + 0.25 * twWear;
      else if (twM == 2) roughnessFactor = 0.3 + 0.3 * twWear;
      else if (twM == 13) roughnessFactor = 0.35;
      else if (twM == 3) roughnessFactor = 0.62;
      else if (twM == 19) roughnessFactor = 0.5;
      else if (twM == 18) roughnessFactor = mix(0.8, 0.4, twRiv);
      else if (twM == 10) roughnessFactor = 0.55;
      else if (twM == 4) roughnessFactor = 0.55;
      else if (twM == 5) roughnessFactor = 0.62;
      else if (twM == 1) roughnessFactor = 0.55;
      else if (twM == 7) roughnessFactor = 0.12;
      else if (twM == 6 || twM == 12) roughnessFactor = 0.6;
      else if (twM == 8) roughnessFactor = 0.5;
      else if (twM == 11 || twM == 23) roughnessFactor = 0.95;
      else if (twM == 22) roughnessFactor = twMetal > 0.0 ? 0.42 : 0.74;
      else roughnessFactor = 0.88;
      if (twM == 2 || twM == 13 || twM == 16 || twM == 17) roughnessFactor = clamp(roughnessFactor + 0.55 * (twGrime - 0.45), 0.16, 0.9);`)
      .replace('#include <metalnessmap_fragment>', /* glsl */ `float metalnessFactor = metalness;
      if (twM == 2 || twM == 16 || twM == 17) metalnessFactor = 0.6;
      else if (twM == 13) metalnessFactor = 0.65;
      else if (twM == 3) metalnessFactor = 0.45;
      else if (twM == 18) metalnessFactor = 0.6 * twRiv;
      else if (twM == 10) metalnessFactor = 0.2;
      else if (twM == 22) metalnessFactor = twMetal;`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
      {
        float fw = length(fwidth(vRest));
        float h = twHeight(twM, vRest, fw);
        float k = (twM == 3) ? 0.004 : twCloth ? 0.0025 : (twM == 5) ? 0.0015 : (twM == 16 || twM == 17) ? 0.004 : twM == 22 ? 0.0016 : twM == 6 || twM == 23 ? 0.0016 : 0.001;
        vec2 dh = vec2(dFdx(h), dFdy(h));
        vec3 drape = twDrape(-vViewPosition, normal, twDx, twDy, faceDirection);
        normal = twCloth && twM != 18 ? drape : twPerturb(-vViewPosition, normal, dh * k * 60.0, faceDirection);
      }`)
      // where the sun only grazes the body, folds would be lit and shaded from one dot to the next: it fades out there
      .replace('#include <lights_fragment_begin>', GRAZED)
      .replace('#include <aomap_fragment>', /* glsl */ `reflectedLight.indirectDiffuse *= twAo;
      // without a picture of the sky to mirror (the Low setting), metal mirrors a bright horizon between sky and ground instead
      #if !defined(USE_ENVMAP) && NUM_HEMI_LIGHTS > 0
      if (metalnessFactor > 0.3) { float h = dot(reflect(-normalize(vViewPosition), normal), hemisphereLights[0].direction), r = 0.12 + roughnessFactor;
        reflectedLight.indirectSpecular += material.specularColor * 0.62 * mix(hemisphereLights[0].groundColor * 0.8, hemisphereLights[0].skyColor, smoothstep(-r, r, h)) * (0.75 + 1.1 * exp(-h * h * 7.0)); }
      #endif
      reflectedLight.indirectSpecular *= mix(0.3, 1.0, twAo);
      reflectedLight.directDiffuse *= mix(0.55, 1.0, twAo);
      // wool and linen scatter light: against the sun their folds must not glint like a polished ledge
      float twShine = twM == 19 ? 0.55 : twM == 18 ? mix(0.18, 1.0, twRiv) : twCloth ? 0.18 : twM == 3 ? 0.6 : twM == 6 ? 0.45 : twM == 23 ? 0.2 : twM == 22 ? 0.5 : 1.0;
      if (twM == 23) { float rim = 1.0 - abs(dot(normalize(vViewPosition), nonPerturbedNormal)); rim *= rim * rim; reflectedLight.directDiffuse *= 1.0 + 0.8 * rim; reflectedLight.indirectDiffuse *= 1.0 + 1.3 * rim; } // the light catches in the hair tips
      reflectedLight.directSpecular *= twShine;
      reflectedLight.indirectSpecular *= twShine;
      // brushed iron and steel mirror the whole sky and the ground at once: grey, not sky blue
      if (metalnessFactor > 0.3) reflectedLight.indirectSpecular = mix(vec3(dot(reflectedLight.indirectSpecular, vec3(0.3, 0.5, 0.2))) * vec3(1.02, 1.0, 0.97), reflectedLight.indirectSpecular, 0.12) * 1.55;
      // and in the shade the ground and the men around throw warm light back: grey hair and dark iron must not turn navy
      { vec3 fill = reflectedLight.indirectDiffuse; float g = dot(fill, vec3(0.3, 0.5, 0.2)); reflectedLight.indirectDiffuse = mix(fill, max(diffuseColor.rgb, vec3(1e-4)) / max(dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2)), 1e-4) * g * vec3(1.05, 1.0, 0.93), 0.6);
        vec3 gloss = reflectedLight.indirectSpecular; if (twM == 6 || twM == 23) reflectedLight.indirectSpecular = mix(gloss, vec3(dot(gloss, vec3(0.3, 0.5, 0.2))) * vec3(1.03, 1.0, 0.95), 0.8); }`);
  };
  material.customProgramCacheKey = () => 'tow-soldier18' + (mounted ? '-m' : '') + (lite ? '-l' : '') + (fm ? '-f' : '');
  material.userData.uniforms = uniforms;
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aTex;\n' + pars)
      .replace('#include <begin_vertex>', 'vec3 twN0 = vec3(0.0, 1.0, 0.0);\nvec3 transformed = twSkin(position, twN0) * ' + FIG_SCALE.toFixed(6) + ';')
      // The figure that casts is simpler than the one it stands for and pokes out of it by a finger's breadth here and
      // there: it stands 7 cm farther from the sun, so that a man's own coat is not dotted with light and shade.
      .replace('#include <project_vertex>', /* glsl */ `#include <project_vertex>
      #ifdef USE_INSTANCING
      { mat4 twMV = modelViewMatrix * instanceMatrix; gl_Position = projectionMatrix * (mvPosition - vec4(0.0, 0.0, length(twMV[1].xyz) * ${(FIG_SCALE * 0.04).toFixed(6)}, 0.0)); }
      #endif`);
  };
  depth.customProgramCacheKey = () => 'tow-soldier9-d' + (mounted ? '-m' : '');
  return { material, depth, uniforms };
}

export function skinFor(nation) { return SOUTH.has(nation) ? SKIN_SOUTH : MED.has(nation) ? SKIN_MED : SKIN_EU; }
/** Which of the faces of figures_faces.py his people have: six of them. */
export function facesFor(nation) { return nation === 'steppe' ? [9, 9, 10, 10, 4, 6] : SOUTH.has(nation) ? [5, 6, 7, 8, 7, 11] : MED.has(nation) ? [5, 6, 8, 1, 2, 3] : [0, 1, 2, 3, 4, 11]; }
export function northFor(nation) { return NORTH[nation] ?? 0.4; }

/** Per-man traits, fixed for the battle: seed, height, build, dye lot, wear, option bits, weapon style. */
export function figureTraits(rnd, spec, slot) {
  const [pb, pm] = spec.face || facialHair(spec.year, spec.nation);
  let mask = 0, cover = 0;
  const hb = rnd(), hm = rnd();
  // weapon set within a mixed block: shot on the wings, pikes in the centre
  let style = spec.styles[0];
  if (spec.styles.length > 1 && slot) {
    const shot = spec.styles[1];
    const wing = Math.abs(slot.col - (slot.cols - 1) / 2) / ((slot.cols - 1) / 2 || 1);
    style = wing > 1 - shot.share * 1.15 ? shot : spec.styles[0];
  }
  if (style.opt) mask |= 1 << style.opt;
  if (spec.men) { const m = pickMan(spec.men, rnd(), style.opt); mask |= m.mask; cover = m.cover; }
  if (hb < pb && cover < 2) mask |= 1 << (cover ? TRIMMED : 1);
  if (hm < pm && cover < 2) mask |= 1 << 2;
  const modern = spec.year >= 1914;
  const wear = modern ? 0.45 + rnd() * 0.5 : 0.1 + rnd() * 0.45;
  return {
    seed: rnd(), height: 0.94 + rnd() * 0.12, build: 0.95 + rnd() * 0.1, tint: rnd(), wear, mask, style: style.style,
    ranged: style.style === STYLE.musket || style.style === STYLE.rifle || style.style === STYLE.bow,
  };
}

// ---------- instanced sets ----------
const zeroM = new THREE.Matrix4().makeScale(0, 0, 0);
function instAttr(mesh, name, size, n) {
  const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size);
  a.setUsage(THREE.DynamicDrawUsage);
  mesh.geometry.setAttribute(name, a);
  return a;
}

/** Share of men in their own clothes rather than the army's colour: most before issued coats (from the 1640s). */
export const motleyFor = (year) => (year < 1500 ? 0.55 : year < 1645 ? 0.5 : year < 1700 ? 0.15 : 0);

let RENDERER = null;
/**
 * One side's figures of one kind: a mesh for each level of detail, refilled every frame, and the
 * texture with the men's bones. Men near the camera are posed every frame with simulated cloth;
 * farther ones less often (their places on the field still move smoothly), and men too far to tell
 * apart share a pool of poses.
 */
export class SoldierSet {
  constructor(spec, count, { capHi = 140, capMid = 600, levels = null, ranges = null, shadowLevels = 9, skin, north, motley = 0, own = 1600, physics = 3, shared = SHARED, figs = null } = {}) {
    this.spec = spec;
    const mat = soldierMaterial({ faces: facesFor(spec.nation), mounted: spec.mounted, skin, north, motley, dyes: spec.dyes, hose: spec.hose, tailor: tailorOf(spec), shield: shieldPaint(spec) });
    this.mat = mat;
    this.meshes = [];
    // Detail ranges (board units, squared), adapted each frame to the budgets.
    this.range2 = [0.32 * 0.32, 0.85 * 0.85];
    this.maxRange2 = [0.6 * 0.6, 1.4 * 1.4];
    // levels: [[detail level, most figures drawn at it], ...]; ranges: where each hands over to the next.
    const lods = levels || [[0, Math.min(capHi, count)], [1, Math.min(capMid, count)], [2, count]];
    if (ranges) { this.range2 = ranges.map((r) => r * r); this.maxRange2 = [...this.range2]; }
    const flush = (r) => { RENDERER = r; this.flush(r); };
    const geos = [];
    for (const [i, [lod, n]] of lods.entries()) {
      const geo = figs?.[i] || buildFigure(spec, lod); geos.push(geo);
      const mesh = new THREE.InstancedMesh(geo, mat.material, Math.max(1, n));
      mesh.customDepthMaterial = mat.depth;
      mesh.castShadow = true; mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      mesh.count = 0;
      mesh.onBeforeRender = flush; mesh.onBeforeShadow = flush;
      const at = { misc: instAttr(mesh, 'aMisc', 4, n), vars: instAttr(mesh, 'aVar', 4, n) };
      this.meshes.push({ mesh, at, n, lod, used: 0, tris: geo.index.count / 3 });
    }
    // A shadow is a silhouette a few texels wide: near men cast it with the next simpler figure, in the
    // same pose and place (shared buffers), so the sun's pass costs a fraction of the picture's.
    this.shades = [];
    for (let k = 0; k < this.meshes.length; k++) {
      const L = this.meshes[k]; L.mesh.castShadow = k < shadowLevels && k === this.meshes.length - 1;
      if (k >= shadowLevels || k === this.meshes.length - 1) continue;
      const g = new THREE.BufferGeometry(), src = geos[k + 1];
      for (const nm in src.attributes) if (!src.attributes[nm].isInstancedBufferAttribute) g.setAttribute(nm, src.attributes[nm]);
      g.setIndex(src.index); g.setAttribute('aMisc', L.at.misc); g.setAttribute('aVar', L.at.vars);
      const m = new THREE.InstancedMesh(g, mat.material, 1);
      m.instanceMatrix = L.mesh.instanceMatrix; m.count = 0; m.customDepthMaterial = mat.depth;
      m.castShadow = true; m.frustumCulled = false; m.raycast = () => {};
      m.onBeforeShadow = (r) => { flush(r); m.count = L.used; }; m.onAfterShadow = () => { m.count = 0; }; // drawn for the sun only
      this.shades.push(m); L.shade = src.index.count / 3;
    }
    // ---- physics ----
    this.rig = figureRig(spec); this.lay = layout(spec.mounted);
    this.shared = count > own ? shared : 0; this.pools = new Map(); // men beyond the last near level share these poses
    this.rows = Math.min(count, own) + this.shared;
    this.data = new Float32Array(this.lay.width * this.rows * 4);
    const t = new THREE.DataTexture(this.data, this.lay.width, this.rows, THREE.RGBAFormat, THREE.FloatType);
    t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
    this.tex = t; mat.uniforms.uBones.value = t;
    this.slots = Array.from({ length: this.rows }, () => ({ man: null, seen: -1, t: -9, lod: 9, cloth: false, x: null, p: null, tip: null, m: null, shift: null, g: [0, -1, 0] }));
    this.dirty = [this.rows, -1]; this.frame = 0; this.next = 0;
    this.setPhysics(physics);
    this.posed = 0;
  }
  setPhysics(level) { this.simCap = [0, 24, 70, 130][Math.max(0, Math.min(3, level))]; } // men with simulated cloth
  /** Moves a falling man on by dt without drawing him, so that he lies still when first seen. */
  settle(anim, act, tr, time, dt) { this.pad ||= new Float32Array(this.lay.width * 4); poseMan(this.rig, this.lay, this.pad, 0, anim, act, tr, null, time, dt, 2); }
  begin(time) {
    if (LOAD.time !== time) { LOAD.k = Math.min(6, Math.max(1, LOAD.k * (LOAD.ms > LOAD.budget ? 1.12 : 0.97))); LOAD.time = time; LOAD.ms = 0; }
    this.time = time; this.frame += 1; this.sims = 0; this.posed = 0;
    for (const m of this.meshes) m.used = 0;
    this.over = this.range2.map(() => false);
  }
  /** The man's own row of the bone texture; the longest unseen man's is taken when none is free. */
  slot(tr) {
    let i = tr.slot;
    if (i !== undefined && this.slots[i]?.man === tr) return i;
    const n = this.rows - this.shared;
    for (let k = 0; k < n; k++) { i = this.next; this.next = (this.next + 1) % n; const s = this.slots[i]; if (s.seen < this.frame - 1) { if (s.man) s.man.slot = undefined; s.man = tr; s.t = -9; s.cloth = false; s.tip = null; s.m = null; tr.slot = i; return i; } }
    return -1;
  }
  /** Men who do different things do not share poses: eight poses to each pool (tr.pool) and way of holding the weapon. */
  pool(tr) {
    const key = tr.pool * 16 + tr.style; let i = this.pools.get(key);
    if (i === undefined) { i = (this.pools.size * 8) % (this.shared - 7); this.pools.set(key, i); }
    return i + (Math.floor(tr.seed * 997) % 8);
  }
  /** d2: squared distance to the camera (board units). tr: his traits, one object per man. */
  put(matrix, d2, anim, act, tr) {
    d2 *= detail.far * detail.far;
    const last = this.meshes.length - 1;
    let k = 0;
    while (k < last && d2 > this.range2[k]) k++;
    while (k < last && this.meshes[k].used >= this.meshes[k].n) { this.over[k] = true; k++; }
    const L = this.meshes[k];
    if (L.used >= L.n) return;
    let row = this.shared && k === last && !(anim[3] > 0) ? -1 : this.slot(tr);
    if (row < 0) { // far away: one of the shared poses
      if (!this.shared) return;
      row = this.rows - this.shared + (tr.pool === undefined ? Math.floor(tr.seed * 997) % this.shared : this.pool(tr));
    }
    const s = this.slots[row], lod = L.lod, rest = tr.rag?.rest && anim[3] > 0;
    // how often he is posed: every frame near, every second to sixth farther off
    const every = Math.round((lod < 1 ? 1 : lod === 1 ? 1.5 : lod === 2 ? 3 : 4) * LOAD.k);
    if (s.seen === this.frame && row >= this.rows - this.shared) { /* posed already for another man */ }
    else if (s.t < 0 || (!rest && this.time !== s.t && ((this.frame + row) % every === 0 || (anim[3] > 0 && !this.spec.mounted && LOAD.k < 2))) || (rest && s.shown !== tr.rag)) {
      const clock = performance.now();
      const dt = s.t < 0 ? 0 : this.time - s.t, sim = lod < 2 && this.sims < this.simCap && dt >= 0 && dt < 0.2;
      const e = matrix.elements, sc = Math.hypot(e[0], e[1], e[2]) || 1;
      // gravity in his own frame, and how that frame moved since last time
      s.g[0] = -e[1] / sc; s.g[1] = -e[5] / sc; s.g[2] = -e[9] / sc;
      if (sim) {
        this.sims += 1;
        if (!s.x && this.rig.cloth) { s.x = new Float64Array(NCOL * NROW * 3); s.p = new Float64Array(NCOL * NROW * 3); }
        if (s.m) s.shift = relative(e, s.m, sc * FIG_SCALE, s.shift || new Float64Array(16)); else s.shift = null;
        s.m = s.m || new Float64Array(16); s.m.set(e);
      } else { s.m = null; s.shift = null; }
      s.near = sim && !this.spec.mounted && tr.mates && !(anim[3] > 0) ? beside(e, tr, s.near) : null;
      if (lod < 2) { const M = tr.mx || (tr.mx = new Float64Array(17)); M.set(e); M[16] = sc * FIG_SCALE * tr.height; }
      poseMan(this.rig, this.lay, this.data, row * this.lay.width * 4, anim, act, tr, sim ? s : lod < 3 ? { g: s.g } : null, this.time, dt, sim ? 0 : 2);
      s.t = this.time; s.shown = rest ? tr.rag : null; this.posed += 1;
      LOAD.ms += performance.now() - clock;
      if (row < this.dirty[0]) this.dirty[0] = row; if (row > this.dirty[1]) this.dirty[1] = row;
    }
    s.seen = this.frame;
    const i = L.used++;
    L.mesh.setMatrixAt(i, matrix);
    const v = L.at.vars.array, m = L.at.misc.array, o = i * 4;
    v[o] = tr.height; v[o + 1] = tr.build; v[o + 2] = tr.tint; v[o + 3] = tr.wear;
    m[o] = row; m[o + 1] = act[3]; m[o + 2] = tr.mask; m[o + 3] = anim[2];
  }
  end() {
    // men who come nearest first get the best places by themselves; otherwise the ranges move with the crowd
    for (let k = this.nearFirst || 0; k < this.range2.length; k++) {
      if (this.over[k]) this.range2[k] *= 0.88;
      else if (this.meshes[k].used < this.meshes[k].n * 0.75) this.range2[k] = Math.min(this.maxRange2[k], this.range2[k] * 1.04);
    }
    for (const m of this.meshes) {
      m.mesh.count = m.used;
      if (!m.used) continue;
      for (const a of [m.mesh.instanceMatrix, m.at.vars, m.at.misc]) {
        a.clearUpdateRanges(); a.addUpdateRange(0, m.used * a.itemSize); a.needsUpdate = true;
      }
    }
    if (this.dirty[1] >= 0 && !RENDERER) this.tex.needsUpdate = true;
  }
  /** Sends the rows posed since the last draw to the GPU (only those rows). */
  flush(r) {
    if (this.dirty[1] < 0) return;
    const [a, b] = this.dirty; this.dirty = [this.rows, -1];
    const p = r.properties.get(this.tex);
    if (!p.__webglTexture || p.__version !== this.tex.version) { this.tex.needsUpdate = true; r.initTexture(this.tex); return; }
    const gl = r.getContext(), w = this.lay.width;
    r.state.bindTexture(gl.TEXTURE_2D, p.__webglTexture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, a, w, b - a + 1, gl.RGBA, gl.FLOAT, this.data, a * w * 4);
  }
  /** Triangles drawn this frame (for the perf overlay / tests). */
  stats() { return this.meshes.map((m) => [m.used, m.used * m.tris, m.used * (m.shade || (m.mesh.castShadow ? m.tris : 0))]); }
  get objects() { return [...this.meshes.map((m) => m.mesh), ...this.shades]; }
  dispose() { for (const m of this.shades) m.geometry.dispose(); for (const m of this.meshes) { m.mesh.geometry.dispose(); m.mesh.dispose(); } this.tex.dispose(); this.mat.material.dispose(); this.mat.depth.dispose(); }
}
const SHARED = 48;
// Posing is kept inside a time budget: when a big battle asks for more, men are posed a little less
// often, the far ones first; their places on the field still move every frame.
export const LOAD = { time: -1, ms: 0, k: 1, budget: 3.5 };
/** inverse(now) · before for two placements of a man (rotation, even scale, translation), in body heights. */
function relative(now, was, unit, o) {
  const s2 = 1 / (now[0] ** 2 + now[1] ** 2 + now[2] ** 2 || 1), dx = was[12] - now[12], dy = was[13] - now[13], dz = was[14] - now[14];
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 4 + r] = (now[r * 4] * was[c * 4] + now[r * 4 + 1] * was[c * 4 + 1] + now[r * 4 + 2] * was[c * 4 + 2]) * s2;
  const k = 1 / unit, l = Math.sqrt(s2);
  let far = 0;
  for (let r = 0; r < 3; r++) { const v = (now[r * 4] * dx + now[r * 4 + 1] * dy + now[r * 4 + 2] * dz) * l * k; o[12 + r] = v; far += v * v; }
  if (far > 0.09) { const f = 0.3 / Math.sqrt(far); o[12] *= f; o[13] *= f; o[14] *= f; } // a leap across the field is not wind
  return o;
}
/** The comrades and the foe close to a man, each with the way from his frame to theirs. */
function beside(e, tr, list) {
  const o = list || []; let n = 0; const u = Math.hypot(e[0], e[1], e[2]) * FIG_SCALE * tr.height;
  for (const t of tr.mates) {
    const b = t.mx; if (!b || !t.hold) continue;
    const s = 1 / b[16], l = 1 / (Math.hypot(b[0], b[1], b[2]) * Math.hypot(e[0], e[1], e[2])), it = o[n] || (o[n] = { m: new Float64Array(12), tr: null, foe: false }), m = it.m;
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) m[c * 3 + r] = (b[r * 4] * e[c * 4] + b[r * 4 + 1] * e[c * 4 + 1] + b[r * 4 + 2] * e[c * 4 + 2]) * l * u * s;
    const dx = e[12] - b[12], dy = e[13] - b[13], dz = e[14] - b[14], q = s / Math.hypot(b[0], b[1], b[2]);
    for (let r = 0; r < 3; r++) m[9 + r] = (b[r * 4] * dx + b[r * 4 + 1] * dy + b[r * 4 + 2] * dz) * q;
    it.tr = t; it.foe = t === tr.foe; n += 1;
  }
  o.length = n;
  return o;
}
export { zeroM };
