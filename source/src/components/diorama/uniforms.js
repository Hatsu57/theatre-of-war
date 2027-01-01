// The dress of the regular armies, 1700-1945: how each coat was cut, by nation and year, and how it is put
// together from the garments modelled in Blender (tools/blender/figures_wear.py, figures_uniform.py; packed
// in data/models/uniforms.js). The colours are in kits.js.
//   from 1670       the first coats of the regular regiments: to the knee, buttoned all the way, wide cuffs, a neckcloth
//   to about 1790   long coat, its corners hooked back over the lining; long waistcoat; breeches; gaiters over the knee
//   to 1842-1855    coatee, cut square at the waist in front, tails behind; from about 1815 trousers over the shoe
//   to 1914         the tunic, with a skirt all round (Prussia 1842, Austria 1849, Britain and Russia 1855); the French
//                   fought in their greatcoat with its front corners buttoned back
//   to 1945         field tunic with turned-down collar and pockets; puttees, web gaiters or marching boots
import * as THREE from 'three';
import { M, col, sweep, torsoSkin } from './soldierBody.js';
import { figureData, partGeometry, riding } from './figureParts.js';
import { ankle, shoes, shoeOf } from './shoes.js';

const C = col;
const BLACK = C('#1d1b1a'), WHITE = C('#e4dfd1'), LINEN = C('#cfc7b0'), BRASS = C('#c9a24a'), PEWTER = C('#a9aaa6'), HORN = C('#4a3c2c');
const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const lerpTab = (T, y) => { for (let i = 1; i < T.length; i++) if (y <= T[i][0]) { const k = Math.max(0, (y - T[i - 1][0]) / (T[i][0] - T[i - 1][0])); return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * k; } return T[T.length - 1][1]; };

/** Until when each nation wore the coatee; after it the tunic. */
const TUNIC = { prussia: 1842, germany: 1842, saxony: 1849, bavaria: 1848, austria: 1849, italy: 1843, france: 1845, britain: 1855, russia: 1855, denmark: 1848, sweden: 1845, spain: 1855, egypt: 1700, ottoman: 1828, greece: 1851, balkan: 1850, usa: 1851 };
/** Nations of the east who had no European line dress until their reforms. */
const ROBED = (nation, year) => ['arab', 'persian', 'steppe'].includes(nation) || (nation === 'ottoman' && year < 1828);

/** The soldier's greatcoat, worn over everything in the snow. */
const GREATCOAT = { russia: C('#8a7c62'), france: C('#8b8375'), prussia: C('#3b3d42'), germany: C('#3b3d42'), austria: C('#8a9096'), britain: C('#777a7a'), ottoman: C('#6f5f4a'), italy: C('#7b8794'), balkan: C('#6f5f4a'), greece: C('#4a5468') };

/**
 * The cut of a uniform, or null where men wore something else. winter: snow on the ground that day; hot: the desert theatres.
 */
export function cutFor(nation, year, kit, kind, { winter = false, hot = false } = {}) {
  if (year < 1670 || ROBED(nation, year) || (nation === 'russia' && year < 1703)) return null;
  if (year < 1700) return ['poland', 'hungary'].includes(nation) || kind === 'cav' ? null : { skirt: 'greatcoat', cuff: 'boot', cuffCol: kit.cuffs || shade(kit.coat, 0.94), collar: 'stock', collarCol: LINEN, rows: 1, n: 10, metal: PEWTER,
    cravat: LINEN, legs: 'breeches', feet: 'stockings', feetCol: kit.cuffs && year >= 1685 ? kit.cuffs : C('#a79f8c'), waist: C('#b39a68'), cross: 0 };
  if (kit.highland && kind !== 'cav' && year < 1914) return { ...cutFor('britain', year, { ...kit, highland: false }, kind, { winter, hot }), legs: 'kilt', kilt: C('#22372f'), feet: 'stockings', feetCol: C('#96473d'), hem: 0.445 };
  const y = year, horse = kind === 'cav', face = kit.cuffs || null, coat = kit.coat, legs = kit.legs;
  if (y >= 1914) return modern(nation, y, kit, kind, winter, hot);
  if (nation === 'scotland' && y < 1760) return { skirt: 'short', cuff: 'round', cuffCol: coat, collar: 'stock', collarCol: LINEN, rows: 1, n: 7, metal: PEWTER, legs: 'kilt', kilt: C('#5a2a20'), feet: 'stockings', feetCol: C('#8a4a3a'), waist: C('#4a3424') };
  if (nation === 'greece' && y < 1833) return /filiki/.test(kit.names || '') // the Sacred Band's black felt tunic; the pleated white fustanella
    ? { skirt: 'tunic', cuff: 'round', cuffCol: coat, collar: 'stand', collarCol: coat, rows: 1, n: 9, metal: PEWTER, legs: 'slacks', feet: 'gaiterhalf', feetCol: BLACK, waist: BLACK, cross: 1 }
    : { skirt: 'short', cuff: null, collar: 'stock', collarCol: LINEN, rows: 1, n: 9, metal: BRASS, legs: 'kilt', kilt: WHITE, plain: true, feet: 'stockings', feetCol: WHITE, waist: C('#8f2a22'), cross: 1 };
  if (nation === 'italy' && y === 1860 && /redshirt/.test(kit.names || '') && !horse) return { skirt: 'tunic', drop: 0.515, cuff: null, collar: 'fall', collarCol: coat, rows: 1, n: 4, metal: HORN, legs: 'slacks', feet: 'shoe', feetCol: LINEN, waist: BLACK, pouches: BLACK, cross: 0 };
  const gc = winter && !horse && y >= 1800 && y < 1914 ? GREATCOAT[nation] || C('#6e6c64') : null, tunicFrom = TUNIC[nation] ?? 1850, base = { metal: ['britain', 'spain', 'austria'].includes(nation) && y < 1830 ? PEWTER : BRASS };
  // ---- the long coat ----
  if (y < 1790) {
    const lapels = { britain: 1727, prussia: 1718, austria: 1748, russia: 1756, france: 1763, dutch: 1750, saxony: 1735, bavaria: 1753, spain: 1768, denmark: 1750 }[nation] ?? 1760; // before it the coat had none
    const L = y >= lapels, gaiters = nation !== 'sweden' && !(nation === 'russia' && y < 1720);
    return { ...base, skirt: horse ? 'tunic' : 'long', turn: kit.lining || face || WHITE, cuff: y < 1768 ? 'boot' : 'round', cuffCol: face || coat, collar: 'stock', collarCol: y < 1740 ? WHITE : C(nation === 'prussia' || nation === 'austria' ? '#4a1f1c' : '#1d1b1a'),
      lapel: L ? 'long' : null, lapelCol: face, vest: kit.vest || legs, rows: 1, n: 11, lace: nation === 'britain' && y >= 1730 ? WHITE : null,
      legs: 'breeches', feet: horse ? 'riding' : gaiters ? 'gaiterlong' : 'stockings', feetCol: gaiters ? (kit.gaiters || (y >= 1756 && nation !== 'france' ? BLACK : WHITE)) : legs, waist: horse ? C('#c9b48a') : C('#b89a64'), cross: horse ? 0 : y < 1775 ? 1 : 2 };
  }
  // ---- the coatee ----
  if (y < tunicFrom && !(nation === 'russia' && y >= 1844)) { // (the Russians fought in the Crimea in their greatcoats)
    const open = (nation === 'france' && y < 1812) || (nation === 'prussia' && y < 1808) || (nation === 'saxony' && y < 1810) || (nation === 'britain' && y < 1797) || (nation === 'spain' && y < 1811) || (nation === 'dutch' && y < 1806) || (nation === 'bavaria' && y < 1799);
    const closed = (nation === 'france' && y >= 1812 && y < 1829) || (nation === 'dutch' && y >= 1806 && y < 1815) || nation === 'poland';
    const two = ['prussia', 'germany', 'russia', 'saxony', 'denmark'].includes(nation) && !open;
    const long = open && nation !== 'prussia';
    const trousers = y >= (nation === 'austria' ? 1836 : nation === 'britain' ? 1809 : nation === 'france' ? 1813 : nation === 'russia' ? 1802 : 1808);
    if (gc) return { ...base, skirt: nation === 'france' ? 'capote' : 'greatcoat', coat: gc, cuff: 'round', cuffCol: shade(gc, 0.97), collar: 'stand', collarCol: gc, rows: nation === 'france' ? 2 : 1, n: 7, straps: gc,
      legs: trousers ? 'slacks' : 'breeches', feet: trousers ? 'shoe' : 'gaiterlong', feetCol: BLACK, waist: null, cross: 2 };
    return { ...base, skirt: horse ? 'short' : 'tails', hem: long ? 0.355 : 0.415, turn: nation === 'britain' ? WHITE : nation === 'austria' && !face ? coat : (kit.lining || (nation === 'france' && y < 1812 ? WHITE : face) || WHITE), cuff: 'round', cuffCol: face || coat, collar: 'stand', collarCol: face || coat,
      lapel: open ? 'away' : closed ? 'plastron' : null, lapelCol: nation === 'france' ? WHITE : face || coat, vest: open ? WHITE : null, rows: two ? 2 : 1, n: two ? 8 : 9, lace: nation === 'britain' && y >= 1797 && y < 1836 ? WHITE : null, straps: face && nation !== 'austria' ? (nation === 'france' ? coat : nation === 'britain' ? face : face) : null,
      legs: trousers || horse ? (horse ? 'breeches' : 'slacks') : 'breeches', feet: horse ? 'riding' : trousers ? 'shoe' : 'gaiterlong', feetCol: BLACK, waist: null, cross: horse ? 1 : 2 };
  }
  // ---- the tunic; the French greatcoat; the Russian one ----
  const boots = ['prussia', 'germany', 'saxony', 'russia'].includes(nation), dark = ['france', 'prussia', 'germany', 'saxony', 'usa', 'ottoman'].includes(nation) && y >= 1845;
  const coatWorn = !horse && ((nation === 'france') || (nation === 'italy' && y >= 1855));
  const late = nation === 'russia' && y < 1857 && !horse;
  const belt = dark ? BLACK : ['russia', 'greece', 'balkan'].includes(nation) ? C('#2a211a') : WHITE;
  const over = gc && !coatWorn && !late ? { coat: gc, cuffCol: shade(gc, 0.97), collarCol: gc, straps: gc } : null;
  return { ...base, skirt: coatWorn ? 'capote' : late || (winter && !horse) ? 'greatcoat' : nation === 'egypt' || (nation === 'ottoman' && y < 1870) ? 'short' : 'tunic', cuff: 'round', cuffCol: coatWorn || late || y >= 1902 ? shade(coat, 0.97) : face || coat, collar: y >= 1902 ? 'fall' : 'stand', collarCol: coatWorn || late || y >= 1902 ? coat : face || coat,
    rows: (nation === 'austria' && y < 1861) || coatWorn || (nation === 'italy') ? 2 : 1, n: 8, straps: y >= 1902 || !face || nation === 'italy' ? coat : coatWorn ? coat : face, pockets: y >= 1902,
    legs: horse ? 'breeches' : boots || y >= 1902 || (nation === 'france' && y >= 1859) ? 'tucked' : 'slacks', feet: horse ? 'riding' : boots ? 'jackboot' : y >= 1902 ? 'puttee' : nation === 'france' && y >= 1859 ? 'gaiterhalf' : 'shoe', feetCol: boots ? BLACK : y >= 1902 ? legs : LINEN, waist: belt, pouches: belt, cross: ['britain', 'austria', 'egypt'].includes(nation) ? 1 : 0, ...over };
}

function modern(nation, y, kit, kind, winter, hot) {
  const ww2 = y >= 1936, horse = kind === 'cav', coat = kit.coat, legs = kit.legs;
  const b = { skirt: 'tunic', cuff: 'round', cuffCol: shade(coat, 0.97), collar: 'fall', collarCol: kit.collar || coat, rows: 1, n: 6, metal: ww2 ? shade(coat, 0.7) : C('#8a7a4a'), straps: coat, pockets: true, legs: 'tucked', feet: 'puttee', feetCol: shade(legs, 1.02), waist: kit.belts || C('#3a2a1c'), dull: true };
  const web = C('#8f8a6a');
  switch (nation) {
    case 'germany': case 'prussia': case 'nationalist': case 'finland':
      Object.assign(b, ww2 && y >= 1943 && nation === 'germany' ? { legs: 'bloused', feet: 'anklet', feetCol: C('#6b6650') } : { feet: 'jackboot', feetCol: C(ww2 ? '#1f1a17' : '#33251a') });
      if (!ww2) Object.assign(b, { metal: C('#8b8b86'), pockets: 'hip' });
      break;
    case 'austria': case 'hungary': Object.assign(b, { metal: C('#6b6d6c') }); break;
    case 'france': // the greatcoat, its corners buttoned back; from 1942 British and American dress
      if (!ww2 || y < 1942) Object.assign(b, { skirt: horse ? 'tunic' : 'capote', rows: y >= 1915 ? 2 : 1, n: 6, pockets: false, feet: y < 1915 ? 'gaiterhalf' : 'puttee', feetCol: y < 1915 ? BLACK : legs, metal: y < 1915 ? BRASS : C('#7d8894') });
      break;
    case 'ussr': case 'russia': // a shirt of cotton or cloth in the summer, the greatcoat when it is cold
      Object.assign(b, { skirt: (winter || y === 1920 || y === 1939) && !horse ? 'greatcoat' : 'tunic', collar: y >= 1943 || y < 1919 ? 'stand' : 'fall', placket: true, n: 4, pockets: ww2 ? 'chest' : false, feet: 'jackboot', feetCol: C('#241c17') });
      if (b.skirt === 'greatcoat') Object.assign(b, { collar: 'fall', placket: false, n: 0, pockets: false, coat: C('#8a8069'), cuffCol: C('#857b64'), collarCol: C('#857b64'), straps: y >= 1943 || y < 1918 ? C('#8a8069') : null });
      break;
    case 'britain':
      if (ww2) Object.assign(b, { skirt: 'short', pockets: 'chest', n: 5, metal: shade(coat, 0.6), ...(hot && !winter && y > 1940 ? { legs: 'shorts', feet: 'anklet', socks: C('#8a7d58'), feetCol: web, collar: 'fall' } : { legs: 'bloused', feet: 'anklet', feetCol: web }) });
      break;
    case 'usa': Object.assign(b, ww2 ? { skirt: 'short', drop: 0.53, pockets: false, n: 6, straps: coat, feet: 'gaiterhalf', feetCol: C('#8a8460'), metal: shade(coat, 0.6) } : { collar: 'stand' }); break;
    default: break;
  }
  if (winter && !horse && !['france', 'ussr', 'russia'].includes(nation) && ww2 && nation !== 'usa') Object.assign(b, { skirt: 'greatcoat', pockets: false, straps: b.straps, n: 6, rows: 2 });
  if (horse) Object.assign(b, { legs: 'breeches', feet: 'riding', feetCol: C('#2a1d14') });
  return b;
}

const LEGS = { legs: true }, FOOT = { foot: true }, ON = { base: true, sewn: true };
const SPLIT = 0.594; // where a skirt leaves the body of the coat
// the front edges of the lapels, and their outer ones (figures_pack.py)
const INNER = { long: [[0.6, 0.0165], [0.8, 0.0045]], away: [[0.61, 0.056], [0.66, 0.040], [0.72, 0.019], [0.77, 0.007], [0.80, 0.0045]] };
const OUTER = { long: [[0.6, 0.044], [0.7, 0.050], [0.8, 0.055], [0.84, 0.050]], away: [[0.61, 0.062], [0.7, 0.058], [0.8, 0.056], [0.84, 0.050]], plastron: [[0.6, 0.036], [0.7, 0.044], [0.8, 0.052], [0.84, 0.049]] };

/** Whether the parts have been loaded (figureParts.js, loadUniforms). */
export const haveUniforms = () => Boolean(figureData()?.parts.uniform);
const haveCravat = () => Boolean(figureData()?.parts.m_cravat), haveStock = () => Boolean(figureData()?.parts.m_stock);

/** Far off, a coat of few triangles does not quite close down the front: a strip of the same cloth lies behind the buttons. */
function backing(b, name, c) {
  if (b.partLod < 2) return; const g = partGeometry(name, 1, {}); if (!g) return; const p = g.attributes.position, Y = [0.848, 0.832, 0.80, 0.75, 0.69, 0.63, 0.597], X = [-0.034, 0, 0.034], P = [], I = [];
  for (const y of Y) for (const x of X) { let z = -1; for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - y) < 0.014 && Math.abs(p.getX(i) - x) < 0.012) z = Math.max(z, p.getZ(i)); P.push(x, y, Math.max(z, 0.03) - 0.005); }
  for (let j = 0; j < Y.length - 1; j++) for (let i = 0; i < 2; i++) { const a = j * 3 + i; I.push(a, a + 3, a + 4, a, a + 4, a + 1); }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setIndex(I); q.computeVertexNormals(); b.add(q, { skin: torsoSkin, col: c, mat: M.cloth, tag: { base: true } });
}

/** Dresses the body of a man in uniform. body.cut: from cutFor(). */
export function uniformBody(b, body, spec) {
  const u = body.cut, lo = b.lod > 0, mounted = spec.mounted, coat = u.coat || body.coat, cloth = M.cloth;
  let skirt = u.skirt; if (mounted && skirt !== 'short') skirt = 'tunic';
  const great = skirt === 'greatcoat', body0 = great ? 'greatcoat' : 'uniform', open = u.lapel === 'away' || u.lapel === 'long';
  // ---- the body of the coat with its sleeves ----
  b.part(body0, { tag: { base: true }, col: coat, mat: cloth, clip: (x, y, z, arm) => arm <= 0.5 && y < SPLIT });
  if (!open) backing(b, body0, coat);
  if (u.vest && open) { const T = INNER[u.lapel], k = u.lapel === 'long' ? 0.012 : 0.004; b.part('vest', { tag: ON, col: u.vest, mat: M.cloth2, clip: (x, y) => Math.abs(x) > lerpTab(T, y) + k || (u.lapel === 'long' && y < SPLIT) }); }
  if (u.lapel) b.part({ long: 'lapellong', away: 'lapelaway', plastron: 'plastron' }[u.lapel], { tag: ON, col: u.lapelCol || coat, mat: M.cloth2 });
  if (u.cuff) b.part(u.cuff === 'boot' ? 'cuffboot' : 'cuffround', { col: u.cuffCol, mat: M.cloth2 });
  if (u.straps && b.lod < 2) b.part('straps', { tag: ON, col: u.straps, mat: M.cloth2 });
  if (u.collar === 'fall') { b.part('fallcollar', { col: u.collarCol, mat: M.cloth2 }); if (b.lod < 2) b.part('collar', { col: u.shirt || shade(u.collarCol, 0.72), mat: M.cloth2, out: -0.0022, clip: (x, y, z) => y > 0.8715 - 0.38 * z || y < 0.848 - 0.42 * z }); } // (its hooked stand, seen between the points)
  else if (u.cravat && haveCravat()) b.part('m_cravat', { tag: { fix: true }, col: u.cravat, mat: M.cloth2 }); // (the neckcloth with its hanging ends)
  else if (u.collar === 'stock' && haveStock()) b.part('m_stock', { tag: { fix: true }, col: u.collarCol, mat: M.cloth2, out: b.lod ? 0 : 0.0016 }); // (the pleated stock, its lower edge inside the coat)
  else b.part('collar', { col: u.collarCol, mat: M.cloth2, out: !b.lod ? 0.0013 : u.collar === 'stock' ? -0.0015 : 0 });
  // ---- its skirts ----
  let covered = 0.55; const thick = skirt === 'tunic' ? 0.016 : 0.012; // leg-wear above this height lies under a skirt and is drawn close to the leg
  const CL = { cloth: 1 }, TAIL = { cloth: 2, tails: true }, TURN = { cloth: 2.6, tails: true }; // (each layer stops a little farther off the leg)
  const low = (name, c, hem, t = CL, out = 0) => b.part(name, { tag: t, col: c, mat: cloth, clip: (x, y, z, arm) => arm > 0.5 || y > SPLIT, hem, out, swell: true });
  const hem = mounted ? 0.485 : u.drop || 0.455;
  if (skirt === 'tunic') { low('uniform', coat, hem !== 0.455 ? [0.594, 0.455, hem] : null); covered = hem + 0.010; } // (the trousers draw in from just below the hem, or the thigh would push through it)
  else if (great) { low('greatcoat', coat, null); covered = 0.33; }
  else if (skirt === 'capote') {
    low('uniform', coat, [0.594, 0.455, 0.50]); // its breadth in front behind the opening
    b.part('capote', { tag: TAIL, col: coat, mat: cloth }); b.part('capoteturn', { tag: TURN, col: shade(coat, 0.93), mat: cloth }); covered = 0.50;
  } else if (skirt === 'long') {
    low('uniform', u.vest || coat, [0.594, 0.455, 0.505], CL, (y) => 0.0055 * Math.min(1, Math.max(0, (0.590 - y) / 0.05))); // the skirts of the waistcoat, over the breeches
    b.part('longskirt', { tag: TAIL, col: coat, mat: cloth }); b.part('longskirtturn', { tag: TURN, col: u.turn, mat: M.cloth2 }); covered = 0.522;
  } else {
    // cut off at the waist: a finished edge all round, open in front where the coat is worn open
    b.part('waisthem', { col: coat, mat: cloth, clip: u.lapel === 'away' ? (x, y, z) => z > 0 && Math.abs(x) < 0.0585 : null });
    if (u.drop && !mounted) { low('uniform', coat, [0.594, 0.455, u.drop], CL, (y) => 0.0065 * Math.min(1, Math.max(0, (0.592 - y) / 0.06))); covered = u.drop + 0.011; }
    if (skirt === 'tails') { const h = [0.6, 0.405, u.hem || 0.405]; b.part('tails', { tag: TAIL, col: coat, mat: cloth, hem: h }); b.part('tailsturn', { tag: TURN, col: u.turn, mat: M.cloth2, hem: h }); }
    covered = Math.min(covered, u.drop ? 9 : 0.572);
  }
  // ---- pockets, buttons, lace ----
  if (u.pockets && b.lod < 2) for (const [n, up] of [['pockets', 1.4], ['flaps', 1.8]]) {
    if (u.pockets !== 'hip') b.part(n, { tag: ON, col: coat, mat: cloth, clip: (x, y) => y < 0.65 });
    if (u.pockets !== 'chest' && skirt === 'tunic') b.part(n, { tag: { cloth: up }, col: coat, mat: cloth, clip: (x, y) => y > 0.6, hem: hem !== 0.455 ? [0.594, 0.455, hem] : null });
  }
  if (b.lod < 2) trimmings(b, u, spec);
  // ---- legs ----
  // (each kind is cut to what it goes into: drawn in to the leg at the edge of a boot or gaiter, ending cleanly inside)
  const legs = body.legs, deep = (d) => (y) => (y > covered - 0.03 ? -d * Math.min(1, (y - covered + 0.03) / 0.03) : 0);
  const under = covered < 0.4 ? 0.43 : 9, ao = covered > 0.5 ? 0.45 : 1, leg = (n, d = thick, o = {}) => b.part(n, { tag: LEGS, ao, col: legs, mat: M.legs, clip: (x, y) => y > under, out: deep(d), move: mounted ? riding : null, ...o });
  if (u.legs === 'breeches') {
    leg(u.feet === 'riding' ? 'breechesb' : 'breeches', great ? 0.014 : 0.005);
    if (u.feet === 'stockings' || u.feet === 'shoe') { b.part('hose', { tag: LEGS, col: u.feetCol, mat: M.legs, clip: (x, y) => y > 0.338 || y < 0.3 }); b.part('stocking', { tag: LEGS, col: u.feetCol, mat: M.legs, clip: (x, y) => y > 0.302 }); } // stockings, rolled over the knee
  } else if (u.legs === 'slacks') leg('slacks');
  else if (u.legs === 'bloused') leg('bloused');
  else if (u.legs === 'tucked') leg('tucked');
  else if (u.legs === 'shorts') {
    b.part('slacks', { tag: LEGS, ao, col: legs, mat: M.legs, clip: (x, y) => y < 0.335 || y > under, out: deep(thick) });
    b.part('legs', { tag: LEGS, col: [1, 1, 1], mat: M.face, clip: (x, y) => y > 0.4 || y < 0.2 });
    b.part('hose', { tag: LEGS, col: u.socks, mat: M.legs, clip: (x, y) => y > 0.243 }); b.part('hose', { tag: LEGS, col: shade(u.socks, 0.92), mat: M.legs, out: 0.0022, clip: (x, y) => y > 0.245 || y < 0.214 });
  } else if (u.legs === 'kilt') {
    b.part('skirt', { tag: { cloth: 1 }, col: u.kilt, mat: u.plain ? M.cloth : M.tartan, hem: [0.6, 0.33, 0.305] });
    b.part('legs', { tag: LEGS, col: [1, 1, 1], mat: M.face, clip: (x, y) => y > 0.43 || y < 0.2 });
    b.part('stocking', { tag: LEGS, col: u.feetCol, mat: M.legs, clip: (x, y) => y > 0.238 }); b.part('garter', { tag: LEGS, col: shade(u.feetCol, 0.6), mat: M.cloth2 });
  }
  // ---- feet ----
  const shoe = u.shoe || body.boots?.col || C('#2a211a');
  if (u.feet === 'jackboot') shoes(b, 'jackboot', { c: u.feetCol });
  else if (u.feet === 'riding') shoes(b, 'highboot', { c: u.feetCol?.[0] < 0.1 ? u.feetCol : BLACK });
  else {
    const over = u.feet.startsWith('gaiter') ? 'gaiter' : u.feet === 'anklet' ? 'anklet' : u.feet === 'puttee' ? 'wrap' : u.legs === 'slacks' ? 'slacks' : null;
    shoes(b, u.legs === 'kilt' ? 'shoe' : shoeOf(spec.year), { c: shoe, year: spec.year, inside: over });
    if (over && over !== 'slacks') b.part(u.feet, { tag: { ...FOOT, gaiter: true }, col: u.feetCol, mat: u.feetCol === BLACK && spec.year >= 1900 ? M.leather : M.cloth2 });
    if (over === 'wrap') ankle(b, shade(u.feetCol, 0.7), M.cloth2);
    if (!lo && u.feet === 'gaiterlong') b.part('gaiterlong', { tag: FOOT, col: C('#231a14'), mat: M.leather, out: 0.0013, clip: (x, y) => y < 0.2555 || y > 0.2675 }); // the garter strap below the knee
    if (!lo && u.feet.startsWith('gaiter')) gaiterButtons(b, u);
  }
  b.part('hands', { col: [1, 1, 1], mat: M.face });
}

/** Buttons, button loops, and the shoulder-strap buttons, sewn to the finished coat. */
function trimmings(b, u, spec) {
  const lo = b.lod > 0, FIX = { fix: true }, base = b.parts.filter((g) => g.userData.base);
  const front = (y, x) => { let z = -1; for (const g of base) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - y) < 0.011 && Math.abs(p.getX(i) - x) < 0.0085) z = Math.max(z, p.getZ(i)); } return z; };
  const bead = lo ? new THREE.SphereGeometry(0.0046, 5, 3) : new THREE.SphereGeometry(0.0043, 10, 6); bead.scale(1, 1, 0.55);
  const belts = spec.extras.filter((e) => e[0] === 'crossBelts').flatMap((e) => (e[2] ? [1] : [1, -1]));
  const under = (x, y) => belts.some((s) => Math.abs(x - s * (-0.025 + (0.16 / 0.26) * (y - 0.72))) < 0.0185); // (where they run: soldierGear.js, addCrossBelts)
  const put = (x, y, r = 1) => { const z = front(y, x); if (z < 0 || under(x, y)) return; b.add(bead.clone().scale(r, r, r).translate(x, y, z + 0.0006), { skin: torsoSkin, col: u.metal, mat: u.dull ? M.leather : M.brass, tag: FIX }); };
  const strip = (x0, x1, y, c) => { const n = lo ? 2 : 4, P = []; for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, z = front(y, x); if (z < 0) return; P.push(new THREE.Vector3(x, y, z + 0.0004)); } b.add(sweep(P, P.map(() => 0.0036), lo ? 3 : 4, { flat: 0.25 }), { skin: torsoSkin, col: c, mat: M.cloth2, tag: FIX }); };
  const row = (n, y0, y1) => Array.from({ length: n }, (_, i) => y0 + ((y1 - y0) * i) / Math.max(1, n - 1)), few = (n) => (lo ? Math.ceil(n * 0.6) : n);
  if (u.lapel) {
    const T = OUTER[u.lapel], O = (y) => lerpTab(T, y) - 0.0075;
    for (const y of row(few(7), u.lapel === 'away' ? 0.632 : 0.612, 0.822)) for (const s of [1, -1]) { put(s * O(y), y, 0.85); if (u.lace && !lo) strip(s * (O(y) - 0.006), s * (O(y) - 0.026), y, u.lace); }
    if (u.vest) for (const y of row(few(6), 0.602, 0.71)) put(0, y, 0.72);
  } else if (u.n) {
    const y0 = u.placket ? 0.735 : 0.622, y1 = u.cravat ? 0.768 : 0.82;
    for (const y of row(few(u.n), y0, y1)) {
      if (u.rows === 2) for (const s of [1, -1]) put(s * (0.021 + 0.075 * (y - 0.6)), y);
      else { put(-0.0015, y); if (u.lace) for (const s of [1, -1]) strip(s * 0.0065, s * (0.026 + 0.05 * (y - 0.6)), y, u.lace); }
    }
  }
  if (u.cravat && !haveCravat()) { // the neckcloth: knotted at the throat, its two ends hanging down in front
    const z = Math.max(front(0.822, 0.004), front(0.822, -0.004)) + 0.0036, T = { skin: torsoSkin, col: u.cravat, mat: M.cloth2, tag: FIX }, v = (x, y, d) => new THREE.Vector3(x, y, Math.max(front(y, x), y > 0.83 ? 0.045 : 0) + d);
    for (const [s, l] of [[1, 0.052], [-1, 0.045]]) b.add(sweep([v(s * 0.002, 0.838, 0.0062), v(s * 0.005, 0.826, 0.0068), v(s * 0.0085, 0.826 - l * 0.45, 0.0040), v(s * 0.0105, 0.826 - l * 0.8, 0.0034), v(s * 0.0110, 0.826 - l, 0.0030)], [0.0013, 0.0018, 0.0023, 0.0027, 0.0028], lo ? 4 : 8, { flat: 3.8 }), T);
    b.add(new THREE.SphereGeometry(1, lo ? 6 : 12, lo ? 4 : 8).scale(0.0098, 0.0074, 0.0072).translate(0, 0.8365, z + 0.0042), T);
  }
  if (u.pockets && !lo) for (const s of [1, -1]) if (u.pockets !== 'hip') put(s * 0.046, 0.7405, 0.8);
}
/** The row of small buttons down the outer side of a gaiter. */
function gaiterButtons(b, u) {
  const g = b.parts.find((q) => q.userData.gaiter); if (!g) return; const p = g.attributes.position, n = u.feet === 'gaiterlong' ? 13 : 8, y1 = u.feet === 'gaiterlong' ? 0.315 : 0.22;
  for (const s of [1, -1]) for (let i = 0; i < n; i++) {
    const y = 0.035 + ((y1 - 0.035) * i) / (n - 1); let x = 0, z = 0;
    for (let k = 0; k < p.count; k++) if (Math.abs(p.getY(k) - y) < 0.009 && Math.abs(p.getZ(k) + 0.006) < 0.012 && p.getX(k) * s > x) { x = p.getX(k) * s; z = p.getZ(k); }
    if (x > 0) b.add(new THREE.SphereGeometry(0.0024, 5, 4).translate(s * x, y, z), { bone: s > 0 ? 8 : 10, col: shade(u.feetCol, u.feetCol[0] > 0.4 ? 0.7 : 1.6), mat: M.leather, tag: FOOT });
  }
}
