// The headgear of the regular armies, 1700-1945: which hat each nation wore in a given year, and how it is put
// together from the pieces modelled in Blender (tools/blender/figures_headgear.py, packed in data/models/uniforms.js).
// Everything older is in realFigure.js (turbans and Ottoman caps) and soldierGear.js.
import * as THREE from 'three';
import { B } from './soldierRig.js';
import { M, col, sweep } from './soldierBody.js';
import { figureData } from './figureParts.js';

const C = col;
const JET = C('#171513'), PEAK = C('#161311'), BRASS = C('#c9a24a'), WHITE = C('#e4dfd1'), CREAM = C('#d9cfb2'), RED = C('#a8261f'), YELLOW = C('#c9a544'), BLUE = C('#2b3f6e'), ORANGE = C('#c2622a'), HAIR = C('#14110f');
const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
/** Cockades, from the rim inwards. */
const COCKADE = { britain: [JET], scotland: [JET], france: (y) => (y >= 1789 && y < 1815) || y >= 1830 ? [RED, WHITE, BLUE] : [WHITE], prussia: [JET, WHITE, JET], germany: [JET, WHITE, JET], austria: [YELLOW, JET], russia: (y) => (y >= 1814 ? [WHITE, ORANGE, JET] : [JET, ORANGE]), spain: [RED], dutch: (y) => (y >= 1814 ? [ORANGE] : [JET]), saxony: [WHITE], bavaria: [WHITE, BLUE, WHITE], sweden: [YELLOW, BLUE], italy: (y) => (y >= 1848 ? [RED, WHITE, C('#3a6a3a')] : [BLUE]), denmark: (y) => (y >= 1842 ? [RED, WHITE, RED] : [JET]), poland: [WHITE] };
const LACE = { france: WHITE, britain: WHITE, sweden: WHITE, prussia: WHITE, austria: CREAM, russia: CREAM, spain: CREAM, saxony: WHITE, bavaria: WHITE, denmark: WHITE };

/**
 * The hat of a nation's soldiers, or null where they wore something this file does not know.
 * kit: from kits.js (its head and headCol are the fallback when the models are missing); names: the side's names, for the armies of the Balkans.
 */
export function hatFor(nation, year, kit, kind) {
  if (year < 1700 || (nation === 'russia' && year < 1703)) return null;
  const y = year, horse = kind === 'cav', names = kit.names || '', c = kit.headCol || JET, k = (type, o = {}) => ({ type, col: c, nation, year, ...o });
  if (nation === 'scotland') return y < 1760 ? k('bonnet', { col: C('#26365a'), cockade: [WHITE] }) : horse ? k('bearskin') : y < 1914 ? k('feather') : k(kit.head === 'cap' ? 'bonnet' : kit.head);
  if (horse && y >= 1804 && y < 1915 && nation === 'france') return k('casque', { covered: y >= 1914 });
  if (horse && nation === 'austria' && y >= 1798 && y < 1850) return k('raupe');
  if (nation === 'poland' && y >= 1776 && y < 1832) return k('czapka', { col: BLUE });
  switch (kit.head) {
    case 'tricorne': return k('tricorne', { lace: kit.lace || LACE[nation] || null });
    case 'bicorne': return k('bicorne', { pompon: { france: RED, prussia: WHITE, russia: WHITE, britain: y < 1800 ? null : WHITE }[nation] || null });
    case 'kaskett': return nation === 'russia' ? k('potemkin') : k('kaskett');
    case 'raupe': return k('raupe');
    case 'shako':
      if (kit.skull) return k('stovepipe', { noplate: true, skull: true });
      if (nation === 'britain') return y < 1812 ? k('stovepipe', { plume: [WHITE, RED] }) : y < 1816 ? k('belgic', { plume: [WHITE, RED] }) : y < 1844 ? k('kiver', { plate: 'albertp', pompon: WHITE }) : k('albert', { ball: [WHITE, RED] });
      if (nation === 'france' || nation === 'saxony' || nation === 'italy') return k('shakofr', { plate: y >= 1812 ? 'shakofre' : 'shakofrp', pompon: nation === 'france' ? kit.plume || RED : WHITE });
      if (nation === 'prussia' || nation === 'germany') return k('kiver', { waxed: true });
      if (nation === 'russia') return y < 1812 ? k('stovepipe', { pompon: RED, noplate: true }) : k('kiver', { plate: 'kiverp', pompon: RED });
      if (nation === 'spain') return k('stovepipe', { noplate: true, pompon: RED });
      if (nation === 'dutch') return k('shakoat', { plate: 'albertp', ball: [ORANGE, ORANGE] });
      return k('shakoat', { ball: nation === 'austria' ? [JET, YELLOW] : [WHITE, WHITE] });
    case 'pickel': return k('pick', { covered: kit.covered });
    case 'kepi':
      if (nation === 'austria') return k('feldkappe');
      if (nation === 'balkan' && /bulgar/.test(names)) return k('furazhka', { col: C('#24382a'), band: RED });
      return k('kepi', { band: kit.hatBand || (nation === 'france' && y < 1914 ? C('#1f2a45') : c), pipe: y >= 1914 ? c : nation === 'france' ? C('#1f2a45') : RED });
    case 'cap':
      if (nation === 'russia') return y >= 1862 && y < 1881 ? k('kepi', { band: RED, pipe: RED }) : k('furazhka', { band: kit.band, peaked: y >= 1907 });
      if (nation === 'austria' || nation === 'hungary') return k('feldkappe');
      if (nation === 'balkan') return /bulgar/.test(names) ? k('furazhka', { peaked: true, band: y < 1914 ? RED : null }) : k('sajkaca');
      if (nation === 'greece') return k('kepi', { band: c, pipe: c });
      return k('sdcap');
    case 'fez': case 'sunhelm': case 'kabalak': case 'adrian': case 'brodie': case 'stahl16': case 'stahl35': case 'm1': case 'ssh40': case 'budenovka': return k(kit.head);
    default: return null;
  }
}

// how each kind sits: the height of its front edge and how far it leans back (as in figures_headgear.py)
const SIT = { tricorne: [0.949, 0.04], bicorne: [0.951, 0.03], shako: [0.95, 0.03], helmet: [0.95, 0.05], pick: [0.95, 0.06], cap: [0.957, 0.07], bear: [0.95, 0.03] };
const HA = 0.0515, HB = 0.0655, HZ = 0.027;
/** A point on a hat: direction a (0: front, a quarter turn: his left), d beyond the head, h above the front edge. */
function spot([front, lean], a, d, h) {
  const x = Math.sin(a) * (HA + d), z = Math.cos(a) * (HB + d), c = Math.cos(lean), s = Math.sin(lean);
  return new THREE.Vector3(x, front - HB * s + h * c + z * s, HZ + z * c - h * s);
}

/** Whether the modelled hats have been loaded (figureParts.js, loadUniforms). */
const have = () => Boolean(figureData()?.parts.h_tricorne);

/** A skull over two crossed bones in white metal. */
function deathsHead(p, solid) {
  const W = C('#d5d6d2'), put = (g, x, y, rz = 0) => { g.rotateZ(rz); g.scale(1, 1, 0.42); g.translate(p.x + x, p.y + y, p.z); solid(g, W, M.brass); };
  put(new THREE.SphereGeometry(0.0074, 12, 9), 0, 0.006); put(new THREE.BoxGeometry(0.0072, 0.0052, 0.0074), 0, -0.0008);
  for (const s of [1, -1]) {
    put(new THREE.CylinderGeometry(0.0013, 0.0013, 0.026, 6), 0, -0.0085, s * 1.05);
    for (const e of [1, -1]) put(new THREE.SphereGeometry(0.0022, 7, 5), -Math.sin(s * 1.05) * 0.013 * e, -0.0085 + Math.cos(1.05) * 0.013 * e);
    const g = new THREE.SphereGeometry(0.0021, 8, 6); g.scale(1, 1.1, 0.5); g.translate(p.x + s * 0.0028, p.y + 0.0056, p.z + 0.0026); solid(g, JET, M.cloth2);
  }
}
/** Puts the hat on; false if there is none or its models are missing. */
export function regularHat(b, spec) {
  const o = spec.head.hat; if (!o || !have()) return false;
  const { type, year } = o, c = o.col, lo = b.lod > 0, tag = { worn: true };
  const put = (n, cl, mat, m = {}) => b.part('h_' + n, { tag, col: cl, mat, ...m });
  const solid = (g, cl, mat) => b.add(g, { bone: B.head, col: cl, mat, tag });
  /** An ornament modelled upright at the origin, set down at p. */
  const stand = (n, p, cl, { s = 1, rx = 0, rz = 0, colFn = null } = {}) => { const at = b.parts.length; put(n, cl, M.felt, { colFn }); if (b.parts.length > at) b.parts[at].applyMatrix4(new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), new THREE.Vector3(s, s, s))); };
  const cockade = (p, dir, r = 0.0095, rings = null) => {
    const q = rings || COCKADE[o.nation], K = o.cockade || (typeof q === 'function' ? q(year) : q); if (!K || b.lod > 1) return;
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    K.forEach((cl, i) => { const g = new THREE.CylinderGeometry(r * (1 - i / K.length), r * (1 - i / K.length) * 1.06, 0.0016 + i * 0.0009, lo ? 7 : 14); g.applyQuaternion(turn); g.translate(p.x, p.y, p.z); solid(g, cl, M.cloth2); });
  };
  const two = ([top, base], cut) => (x, y) => (y > cut ? top : base), F = new THREE.Vector3(0, 0.05, 1);
  const badge = (n, cl = BRASS, m = M.brass) => { if (b.lod < 2) put(n, cl, m); };
  switch (type) {
    case 'tricorne': {
      put('tricorne', c, M.felt); if (o.lace) put('tricornelace', o.lace, M.cloth2);
      const s = Math.sin(Math.PI / 3), k = Math.cos(Math.PI / 3), p = new THREE.Vector3(s * 0.0795, 0.949 + 0.031, HZ + k * 0.0795); cockade(p, new THREE.Vector3(s, -0.1, k), 0.0098);
      break;
    }
    case 'bicorne': {
      put('bicornecrown', c, M.felt); put('bicorne', c, M.felt);
      const f = (x, h) => new THREE.Vector3(x, 0.949 + h, HZ + 0.0065 + 0.0625 * Math.exp(-((Math.abs(x) / 0.063) ** 3)) + 0.005 + 0.16 * h - 0.9 * h * h);
      if (!lo) { const P = [0.004, 0.018, 0.032, 0.044].map((h) => f(0.028 - (h - 0.044) * 0.12, h).add(new THREE.Vector3(0, 0, 0.0012))); solid(sweep(P, P.map(() => 0.0024), 5, { flat: 0.4 }), YELLOW, M.cloth2); } // the loop holding it
      cockade(f(0.028, 0.044).add(new THREE.Vector3(0, 0, 0.0014)), new THREE.Vector3(0.25, 0, 1), 0.0105);
      if (o.pompon) stand('pompon', f(0.026, 0.056).add(new THREE.Vector3(0, 0, -0.003)), o.pompon, { s: 0.8 });
      break;
    }
    case 'kaskett': put('kaskett', c, M.felt); put('kaskettf', c, M.felt); badge('kaskettp'); break;
    case 'raupe': put('raupe', c, M.leather); put('raupel', PEAK, M.leather); put('raupec', o.crest || HAIR, M.mane); badge('raupep'); if (o.nation === 'bavaria') cockade(spot(SIT.helmet, 1.35, 0.006, 0.03), new THREE.Vector3(1, 0, 0.2), 0.008); break;
    case 'potemkin': put('raupe', c, M.felt); put('raupel', PEAK, M.leather); put('potemkin', C('#c9a03a'), M.felt); badge('raupep'); break;
    case 'shakofr': case 'stovepipe': case 'shakoat': case 'kiver': case 'albert': {
      const S = SIT.shako, [H, d, dc] = { shakofr: [0.105, 0.0125, 0.0092], stovepipe: [0.101, 0.0048, 0.0046], shakoat: [0.099, 0.01, 0.0082], kiver: [0.088, 0.0195, 0.0125], albert: [0.083, -0.003, -0.002] }[type];
      put(type, c, o.waxed ? M.leather : M.felt); put(type + 'l', PEAK, M.leather);
      if (o.skull && b.lod < 2) deathsHead(spot(S, 0, d * 0.5 + 0.0012, H * 0.52), solid);
      if (!o.noplate) badge(o.plate || { stovepipe: 'stovepipep', albert: 'albertp' }[type] || 'none');
      const edge = spot(S, 0, d - 0.001, H - 0.006), under = spot(S, 0, dc + 0.0018, H - 0.021);
      if (type !== 'albert' && type !== 'kiver') cockade(under, F, 0.0095); else if (o.waxed) cockade(spot(S, 0, 0.0085, H - 0.03), F, 0.0085);
      if (o.plume) stand('plume', spot(S, 0, d + 0.004, H - 0.02), o.plume[0], { rx: 0.05, colFn: two(o.plume, 0.024) });
      if (o.pompon) stand('pompon', edge.clone().add(new THREE.Vector3(0, -0.002, -0.004)), o.pompon);
      if (o.ball) stand('pompon', edge.clone().add(new THREE.Vector3(0, -0.002, -0.004)), o.ball[0], { colFn: two(o.ball, 0.011) });
      break;
    }
    case 'belgic': {
      put('belgic', c, M.felt); put('belgicf', c, M.felt); put('belgicl', PEAK, M.leather); badge('belgicp'); badge('belgicc', CREAM, M.cloth2);
      const p = spot(SIT.shako, Math.PI / 2, 0.0065, 0.058); cockade(p, new THREE.Vector3(1, 0, 0), 0.0085); stand('plume', p.clone().add(new THREE.Vector3(0.004, 0, 0)), o.plume[0], { rz: -0.05, colFn: two(o.plume, 0.024) });
      break;
    }
    case 'czapka': put('czapka', JET, M.leather); put('czapkat', c, M.cloth2); put('czapkal', PEAK, M.leather); cockade(spot(SIT.shako, 0.5, 0.013, 0.094), new THREE.Vector3(0.5, 0, 1), 0.009); stand('plume', spot(SIT.shako, 0.55, 0.014, 0.09), WHITE, { rx: 0.05 }); break;
    case 'pick':
      if (o.covered) put('pickc', c, M.cloth2);
      else { put('pick', C('#1a1513'), M.leather); put('pickl', PEAK, M.leather); put('picks', BRASS, M.brass); badge('pickp'); cockade(spot(SIT.pick, 1.42, 0.0052, 0.009), new THREE.Vector3(1, 0, 0.15), 0.0072); }
      break;
    case 'casque': {
      const cl = o.covered ? C('#7d7458') : BRASS, m = o.covered ? M.cloth2 : M.brass, bowl = o.bowl || cl;
      put('casque', bowl, o.bowl ? M.steel : m); if (o.plume) stand('plume', spot(SIT.helmet, 1.45, 0.008, 0.03), o.plume, { rz: -0.06 }); put('casqueb', o.covered ? cl : C('#3a2718'), o.covered ? M.cloth2 : M.mane); put('casquec', cl, m); put('casquem', HAIR, M.mane); break;
    }
    case 'bearskin': put('bearskin', HAIR, M.mane); stand('plume', spot(SIT.bear, 1.45, 0.017, 0.05), WHITE, { rz: -0.06 }); break;
    case 'feather': { // ostrich feathers over a knitted band diced in red, white and green
      const dice = (x, y, z) => { const a = Math.round((Math.atan2(x, z - HZ) / (2 * Math.PI)) * 44), r = y > 0.948 + 0.0125 + (z - HZ) * 0.03 ? 1 : 0; return (((a >> 1) + r) & 1) === 0 ? RED : (a >> 2) & 1 ? WHITE : C('#24402f'); };
      put('featherb', RED, M.cloth2, { colFn: lo ? null : dice }); put('feather', HAIR, M.mane); put('featherl', HAIR, M.mane); stand('hackle', spot(SIT.bear, 1.35, 0.02, 0.02), RED, { rz: -0.1, s: 1.25 }); cockade(spot(SIT.bear, 1.35, 0.0065, 0.012), new THREE.Vector3(1, 0, 0.2), 0.0085); break;
    }
    case 'kepi': put('kepi', c, M.cloth2); put('kepib', o.band || c, M.cloth2); if (b.lod < 2) put('kepip', o.pipe || c, M.cloth2); put('kepil', PEAK, M.leather); break;
    case 'sdcap': put('sdcap', c, M.cloth2); put('sdcapb', shade(c, 0.94), M.cloth2); put('capl', shade(c, 0.86), M.cloth2); badge('capp'); break;
    case 'furazhka': put('furazhka', c, M.cloth2, o.wide ? { move: ([x, y, z]) => { const t = Math.max(0, Math.min(1, (y - 0.982) / 0.034)), k = 1 + 0.21 * Math.min(1, t * 1.25) - (t > 0.9 ? 0.03 : 0); return [x * k, t ? 0.982 + t * (0.021 + 0.10 * (z - 0.02)) : y, 0.025 + (z - 0.025) * k]; } } : {}); put('furazhkab', o.band || shade(c, 0.94), M.cloth2); if (o.peaked) { put('capl', shade(c, 0.6), M.leather); badge('capp', C('#a8762f'), M.cloth2); } break;
    case 'feldkappe':
      put('feldkappe', c, M.cloth2); put('feldkappef', shade(c, 0.96), M.cloth2); put('feldkappel', PEAK, M.leather);
      if (!lo) { for (const h of [0.012, 0.022]) solid(new THREE.SphereGeometry(0.0026, 7, 5).scale(1, 1, 0.6).translate(...spot(SIT.cap, 0, 0.0064, h).toArray()), C('#8f8a6a'), M.brass); cockade(spot(SIT.cap, 0, 0.0036, 0.046), F, 0.0062, [BRASS]); }
      break;
    case 'sajkaca': put('sajkaca', c, M.cloth2); if (!lo) cockade(spot(SIT.cap, 0, 0.0052, 0.03), F, 0.0062, [C('#8f8a6a')]); break;
    case 'bonnet': put('bonnet', c, M.cloth2); if (o.cockade) cockade(spot(SIT.cap, 1.1, 0.0175, 0.034).add(new THREE.Vector3(0, 0.008, 0)), new THREE.Vector3(1, 0.5, 0.5), 0.012); else stand('pompon', new THREE.Vector3(-0.01, 1.004, HZ), RED, { s: 0.55 }); break;
    case 'fez': put('fez', shade(c, 0.86), M.felt); put('fezt', C('#161a2c'), M.felt); break;
    case 'sunhelm': put('sunhelm', c, M.cloth2); put('sunhelmb', shade(c, 0.86), M.cloth2); break;
    case 'kabalak': put('kabalak', c, M.cloth2); break;
    case 'adrian': for (const n of ['adrian', 'adrianr', 'adrianc', 'adrianp']) put(n, c, M.iron); strap(b, 0.0024); break;
    case 'stahl16': put('stahl16', c, M.iron); put('stahl16l', c, M.iron); strap(b, 0.0028); break;
    case 'brodie': case 'stahl35': case 'm1': case 'ssh40': put(type, c, M.iron); strap(b, type === 'brodie' || type === 'm1' ? 0.0034 : 0.0028, type === 'brodie' || type === 'm1' ? C('#7d7656') : undefined); break;
    case 'budenovka': put('buden', c, M.cloth2); put('budenf', shade(c, 0.93), M.cloth2); put('budenl', c, M.cloth2); if (b.lod < 2) put('budens', C('#8f2320'), M.cloth2); break;
    default: return false;
  }
  return true;
}

/** The chin strap of a steel helmet, laid along the jaw and under the chin. */
function strap(b, w, c = C('#3a281a')) {
  if (b.lod > 0) return;
  const face = b.parts.find((g) => g.userData.face); if (!face) return;
  const p = face.attributes.position, O = new THREE.Vector3(0, 0.905, 0.034), P = [], v = new THREE.Vector3(), n = 13;
  for (let i = 0; i <= n; i++) { // seen from inside the head: a slanting ring from one temple under the jaw to the other
    const t = -1 + (2 * i) / n, a = t * 1.72, d = new THREE.Vector3(Math.sin(a) * 0.94, -Math.cos(a) * 0.9 - 0.02, Math.cos(a) * 0.42 + 0.02).normalize(); let r = 0;
    for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k).sub(O); const l = v.length(); if (l < 0.02) continue; if (v.dot(d) > l * 0.972) r = Math.max(r, l * (v.dot(d) / l)); }
    if (r) P.push(d.multiplyScalar(r + 0.0009).add(O));
  }
  if (P.length > 6) b.add(sweep(P, P.map(() => w), 5, { flat: 0.24 }), { bone: B.head, col: c, mat: M.leather, tag: { worn: true } });
}
