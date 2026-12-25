// Period and national kits for the replay figures: what each army actually wore and carried.
// A kit is chosen from a side's belligerent names and the battle year, and baked into that side's
// own figure geometry (vertex colours), so the two armies differ in shape as well as colour:
// Roman legionaries in segmented armour with red scuta; Norman knights in mail with kite shields;
// janissaries in white börks; redcoats, Prussian blue, Austrian white; WWII field grey with the
// Stahlhelm against Soviet khaki with the SSh-40, and so on. Colours follow regulation uniforms or,
// for medieval armies, typical dress; heraldry is generic (no invented coats of arms).
import { ottomanKit, azabKit } from './troops.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const C = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const SKIN = C('#d9b394');
const STEEL = C('#8d939a');
const IRON = C('#5f6268');
const MAIL = C('#767a80');
const LEATHER = C('#6b4a2e');
const WOOD = C('#6e4e2e');
const BRASS = C('#b8953e');
const WHITE = C('#e8e4da');
const BLACK = C('#24221f');

/** Peoples who fought in robes and turbans or furs, whatever the century does in Europe. */
const EAST = new Set(['arab', 'persian', 'steppe']);

// ---------- nations ----------
const NATIONS = [
  ['ussr', /soviet|ussr|red army/],
  ['russia', /russia|muscov|novgorod|kiev|vladimir|rus\b|^estonia|^latvia/],
  ['egypt', /egypt eyalet|egyptian nationalists/],
  ['georgia', /georgia|armenian/],
  ['teutonic', /teutonic|livonian order/],
  ['swiss', /swiss|\bbern\b|fribourg/],
  ['bohemia', /bohemia|hussites|taborites/],
  ['portugal', /portug/],
  ['scotland', /scotland|scottish|^jacobites$/],
  ['nationalist', /^nationalist/],
  ['ottoman', /ottoman|turk|regency of algiers/],
  ['byzantine', /byzant|eastern roman|nicaea|trebizond|epirus/],
  ['rome', /roman empire|western roman|roman republic|rome\b|septimius severus|clodius albinus|pescennius niger|constantin(?:e|us)\b|constantius|maxentius|licinius|magnentius|domain of soissons/],
  ['arab', /caliphate|rashidun|umayyad|abbasid|fatimid|ayyubid|mamluk|emirate|almohad|almoravid|nasrid|moor|saracen|arab|tulunid|aghlabid|hamdanid|marinid|wattasid|saadi|republic of the rif|muslims of medina|quraysh|husayn|morocco/],
  ['persian', /sasanian|sassanid|persia|safavid|seljuk|sultanate of rum|khwarazm|ghaznavid|saffarid|buyid|samanid|qoyunlu|palmyr|parthia|artuqid|afsharid/],
  ['steppe', /mongol|golden horde|ilkhan|\bhuns?\b|\bavars?\b|cuman|kipchak|pecheneg|khazar|tatar|timur|^bulgars$/],
  ['germany', /nazi|third reich|wehrmacht|german empire|weimar|germany|east francia|schmalkald|landeswehr|freikorps/],
  ['prussia', /prussia|brandenburg|north german/],
  ['austria', /austria|habsburg|austro|holy roman/],
  ['britain', /brit|united kingdom|great britain|england|english|plantagenet|lancaster|york|hanover|parliamentar|^royalists$|baronial|percy|tudor/],
  ['france', /fran|french|frank|vichy|burgund|armagnac|norman|lorraine|anjou|huguenot|catholic league|royalists \(henry iv|louis the german|lothair/],
  ['spain', /spain|spanish|castil|aragon|león|leon|navarre|asturian|basque|catalan company/],
  ['sweden', /swed/],
  ['poland', /poland|polish|lithuan/],
  ['italy', /italy|italian|sardinia|piedmont|savoy|venice|venetian|genoa|milan|florence|papal|naples|sicil|lombard|redshirts/],
  ['usa', /united states|american/],
  ['hungary', /hungar|magyar/],
  ['greece', /greece|greek|hellenic|filiki/],
  ['denmark', /denmark|danish|norway|norwegian/],
  ['dutch', /dutch|netherlands|holland|united provinces|flanders/],
  ['viking', /viking|norse|danelaw|danes\b/],
  ['saxon', /saxon|anglo|wessex|mercia|northumbria|munster/],
  ['germanic', /goth|vandal|lombards|frank|al[ae]mann|burgund|gepid|heruli|suebi|sueves|rugii/],
  ['crusader', /crusad|jerusalem|templar|hospitaller|antioch|edessa|tripoli|latin empire/],
  ['balkan', /serbia|bulgar|romania|wallach|moldav|croat|bosnia|montenegr/],
  ['finland', /finland|finnish/],
  ['japan', /japan/],
];

/** What the guns, tanks and complexions of a kit's nation follow, where it has none of its own. */
const LIKE = { egypt: 'ottoman', azab: 'ottoman', georgia: 'byzantine', teutonic: 'germany', swiss: 'germany', bohemia: 'austria', portugal: 'spain', scotland: 'britain', nationalist: 'spain', saxony: 'germany', bavaria: 'germany' };
export const armsOf = (nation) => LIKE[nation] || nation;

// Contingents named in a unit's own label ("French (Bosquet)" beside the British at Inkerman). Only
// peoples, never commanders' names or places: anything in brackets is dropped first.
const PEOPLES = [
  ['britain', /\b(?:british|english)\b/], ['scotland', /\b(?:scots|scottish|highland)/], ['france', /\bfrench\b|\bfranco-/], ['prussia', /\bprussians?\b/], ['austria', /\baustrians?\b|\baustro-|landsknecht/],
  ['saxony', /\bsaxons?\b/], ['bavaria', /\bbavarians?\b/], ['germany', /\bgermans?\b/], ['dutch', /\bdutch\b/], ['denmark', /\bdan(?:es|ish)\b/], ['sweden', /\bswed/],
  ['spain', /\bspanish\b|\bcastil/], ['portugal', /\bportuguese/], ['italy', /\bitalians?\b|venetian|genoese|sardinian|\bpapal/], ['poland', /\bpolish\b|\bpoles\b|lithuan/], ['balkan', /romanian|\bserb|bulgar|wallachian/],
  ['hungary', /\bhungarian/], ['greece', /\bgreek/], ['ottoman', /\bottoman|\bturk/], ['arab', /\barab\b|saracen/], ['steppe', /\bhuns?\b|\bcuman|\btatars?\b/], ['germanic', /visigoth|ostrogoth|gepid|heruli/],
  ['russia', /\brussians?\b/], ['ussr', /\bsoviet/], ['usa', /\bamericans?\b/], ['finland', /\bfinnish/], ['persian', /\bpersian|\bseljuk/], ['crusader', /templar|hospitaller|\bcrusaders?\b/], ['teutonic', /teutonic/], ['swiss', /\bswiss\b/],
];
/** The nation a unit's own label names, if it is not its side's. */
export function contingentOf(label, own, year, type = '') {
  // the Sultan's foot who are not named as janissaries: azabs and other levies
  if (own === 'ottoman' && type === 'inf' && year >= 1330 && year < 1700 && !/janiss|kap.kulu|sultan|guard/i.test(label || '')) return 'azab';
  const s = (label || '').replace(/\([^)]*\)/g, '').toLowerCase();
  let best = null, at = Infinity;
  for (const [k, re] of PEOPLES) { const m = s.search(re); if (m >= 0 && m < at) { at = m; best = k; } }
  if (!best || best === own || armsOf(best) === own || (best === 'germany' && own === 'prussia') || (best === 'prussia' && own === 'germany') || (best === 'russia' && own === 'ussr')) return null;
  if (best === 'saxony' && year < 1000) return null;
  if (/blue division/.test(s) || (best === 'denmark' && own === 'viking')) return null; // the Spanish volunteers of 1941 wore German field grey
  if (best === 'ottoman' && year < 1290) return 'steppe';
  return best;
}

export function nationOf(names) {
  // The side's leading belligerent (listed first) sets the kit: Wellington's army is British even
  // though the Prussians fought on the same side.
  for (const n of names || []) {
    const s = n.toLowerCase();
    let best = null, at = Infinity;
    for (const [k, re] of NATIONS) { const m = s.search(re); if (m >= 0 && m < at) { at = m; best = k; } }
    if (best) return best;
  }
  return 'generic';
}

// ---------- kits ----------
/**
 * kit: { coat, legs, head, headCol, armour, armourCol, surcoat, shield, belts, plume, cuffs }
 * head: galea | spangen | nasal | greathelm | bascinet | sallet | turbanhelm | turban | bork | furhat |
 *       morion | brimhat | tricorne | bicorne | shako | kepi | pickel | stahl16 | stahl35 | brodie | adrian |
 *       ssh40 | m1 | kabalak | cap | kalpak | bearskin | hood
 * armour: segmentata | mail | lamellar | plate | breast | null
 * shield: { shape: scutum | oval | round | kite | heater | targe, col, rim }
 */
/** twin: both sides are of one nation (a civil war, or English against English), so side B needs colours of its own. */
export function kitFor(nation, year, sideIdx, names = '', twin = false, field = {}) {
  const k = sideKit(nation, year, sideIdx, names, twin, field);
  return k.outfit || k.names ? k : { ...k, names }; // (names: which militia, whose hats)
}
function sideKit(nation, year, sideIdx, names, twin, field) {
  const alt = sideIdx === 1 && (twin || nation === 'generic'); // only for generic fallbacks and civil wars
  const y = year;
  if (nation === 'azab') return azabKit();
  if (nation === 'ottoman' && y >= 1330 && y < 1827) return ottomanKit(y);
  // --- 1700–1945: the regular armies (their cut: uniforms.js) ---
  if (nation === 'russia' && y >= 1700 && y < 1703) return kitFor(nation, 1699, sideIdx, names, twin); // Peter's new regiments still in caftans
  if (y >= 1700) return (y >= 1914 ? fieldKit : lineKit)(nation, y, alt, field, names);
  // --- 1500–1699: pike and shot; Ottoman armies from 1450 (before 1500 the late medieval kits apply) ---
  if ((y >= 1500 && !(y < 1550 && EAST.has(nation))) || (y >= 1450 && nation === 'ottoman')) {
    // The combed morion came in about 1540; before it, sallets, and the broad hats of the landsknechts.
    const helm = y < 1540 ? 'sallet' : 'morion';
    switch (nation) {
      case 'arab': case 'persian': return { coat: C(nation === 'arab' ? '#d8cfb4' : '#a3322a'), legs: C('#e8e4da'), head: 'turban', headCol: WHITE, belts: LEATHER };
      case 'steppe': return { coat: C('#8a5a2a'), legs: C('#4a3a2a'), head: 'furhat', headCol: C('#5a3e2a'), belts: LEATHER };
      // The Order's war dress: a red surcoat with the white cross.
      case 'crusader': return { coat: C('#9c2a22'), legs: C('#4a4038'), head: helm, headCol: STEEL, armour: 'breast', armourCol: STEEL, surcoat: C('#9c2a22'), cross: WHITE };
      case 'swiss': return { coat: C('#b3322a'), legs: C('#d8d2c2'), head: helm, headCol: STEEL, armour: 'breast', armourCol: IRON };
      case 'scotland': return { coat: C('#5a5a4a'), legs: C('#4a4038'), head: helm, headCol: STEEL, armour: 'breast', armourCol: IRON };
      case 'saxony': return { coat: C('#6a5a3a'), legs: C('#4a4038'), head: 'brimhat', headCol: BLACK, armour: y < 1650 ? 'breast' : null, armourCol: IRON };
      case 'bavaria': return { coat: C('#4f7fb5'), legs: C('#4a4038'), head: 'brimhat', headCol: BLACK };
      case 'ottoman': return { coat: C('#a3322a'), legs: C('#2c4a7a'), head: 'bork', headCol: WHITE, belts: LEATHER };
      case 'poland': return { coat: C('#7a1f2a'), legs: C('#d9b44a'), head: 'kalpak', headCol: C('#3a2a1f'), armour: y >= 1570 ? 'breast' : 'mail', armourCol: STEEL };
      case 'russia': return { coat: C('#a3322a'), legs: C('#4a3a2a'), head: 'furhat', headCol: C('#5a3e2a'), belts: LEATHER };
      case 'sweden': return { coat: C('#29497f'), legs: C('#4a4a4a'), cuffs: y >= 1685 ? C('#c9a544') : null, head: y >= 1600 ? 'brimhat' : 'morion', headCol: y >= 1600 ? BLACK : STEEL, armour: 'breast', armourCol: IRON };
      case 'spain': return { coat: C('#8c3b2a'), legs: C('#5a4632'), head: 'morion', headCol: STEEL, armour: 'breast', armourCol: STEEL, belts: C('#b3241f') };
      case 'britain': return { cuffs: y >= 1670 ? C('#1f3a6b') : null, coat: C(y >= 1645 && !alt ? '#b3241f' : alt ? '#c9c2ae' : '#7a5a3a'), legs: C('#5a4a3a'), head: y >= 1640 ? 'brimhat' : helm, headCol: y >= 1640 ? BLACK : STEEL, armour: y < 1660 ? 'breast' : null, armourCol: IRON };
      case 'france': return { cuffs: y >= 1670 ? C('#2b3f6e') : null, coat: C(y >= 1660 ? '#d8d2c2' : '#3a4a7a'), legs: C('#5a4a3a'), head: y >= 1600 ? 'brimhat' : 'morion', headCol: y >= 1600 ? BLACK : STEEL, armour: y < 1640 ? 'breast' : null, armourCol: IRON };
      case 'austria': case 'germany': case 'prussia': return { cuffs: y >= 1670 ? C(nation === 'prussia' ? '#8f2a22' : '#2f4a78') : null, coat: C(nation === 'prussia' && y >= 1670 ? '#33507c' : y >= 1680 ? '#c4c0b4' : /schmalkald/.test(names) ? '#39465a' : '#6a5a3a'), legs: C('#4a4038'), head: y >= 1610 || y < 1540 ? 'brimhat' : 'morion', headCol: y >= 1610 ? BLACK : STEEL, armour: y < 1650 ? 'breast' : null, armourCol: IRON };
      case 'italy': return { coat: C('#7a2a2a'), legs: C('#3a3a4a'), head: 'morion', headCol: STEEL, armour: 'breast', armourCol: STEEL };
      case 'hungary': return { coat: C('#2c4a7a'), legs: C('#a3322a'), head: 'kalpak', headCol: C('#3a2a1f'), armour: 'mail', armourCol: MAIL };
      case 'dutch': return { coat: C('#a8682a'), legs: C('#4a4038'), head: 'morion', headCol: STEEL, armour: 'breast', armourCol: IRON };
      default: return { coat: alt ? C('#3a4a7a') : C('#8c3b2a'), legs: C('#4a4038'), head: 'morion', headCol: STEEL, armour: 'breast', armourCol: IRON };
    }
  }
  // --- 100–1449: ancient and medieval ---
  const mailed = y >= 900;
  const red = alt ? C('#2c4a7a') : C('#a3322a');
  switch (nation) {
    case 'rome':
      return y < 260
        ? { coat: C('#a3322a'), legs: SKIN, head: 'galea', headCol: BRASS, armour: 'segmentata', armourCol: STEEL, shield: { shape: 'scutum', col: red, rim: BRASS }, plume: null }
        : { coat: C('#d8d2c2'), legs: C('#5a4632'), head: 'ridge', headCol: STEEL, armour: 'mail', armourCol: MAIL, shield: { shape: 'oval', col: red, rim: WHITE } };
    case 'georgia': case 'byzantine':
      // Late Byzantine infantry: open kettle hats, mail, triangular shields after the western fashion.
      if (y >= 1350) return { coat: C('#8c3b2a'), legs: C('#5a4632'), head: 'kettle', headCol: STEEL, armour: 'mail', armourCol: MAIL, shield: { shape: 'heater', col: C('#9c2f28'), rim: C('#d9b44a') } };
      return { coat: C('#a3322a'), legs: C('#5a4632'), head: 'spangen', headCol: STEEL, armour: y >= 900 ? 'lamellar' : 'mail', armourCol: y >= 900 ? STEEL : MAIL, shield: { shape: y >= 1000 ? 'kite' : 'round', col: C('#a3322a'), rim: C('#d9b44a') } };
    case 'arab':
      if (y < 632) return { coat: C(alt ? '#a08a5e' : '#e0d8c4'), legs: C('#d8cfb4'), head: 'turban', headCol: C(alt ? '#cdbf9c' : '#ece8de'), belts: LEATHER, armour: null, shield: { shape: 'round', col: C(alt ? '#5a3a24' : '#7a5a38'), rim: LEATHER } }; // few on either side at Badr had mail
      // Umayyad white, Abbasid black (the dynastic colours), Fatimid white; later Mamluk yellow.
      return { coat: C(/abbasid/.test(names) || (alt && y >= 1250) ? '#24221f' : y >= 1250 ? '#c9a24a' : alt && !/umayyad/.test(names) ? '#a08a5e' : '#e8e4da'), legs: C('#e8e4da'), head: 'turbanhelm', headCol: WHITE, armour: 'mail', armourCol: MAIL, shield: { shape: 'round', col: C('#6b4a2e'), rim: BRASS } };
    case 'persian': return { coat: C('#2c6a5a'), legs: C('#e8e4da'), head: y < 651 ? 'spangen' : 'turbanhelm', headCol: STEEL, armour: 'lamellar', armourCol: STEEL, shield: { shape: 'round', col: C('#2c6a5a'), rim: BRASS } };
    case 'steppe': return { coat: C('#8a5a2a'), legs: C('#4a3a2a'), head: 'furhat', headCol: C('#5a3e2a'), armour: 'lamellar', armourCol: C('#5a4632'), shield: { shape: 'targe', col: C('#6b4a2e'), rim: LEATHER } };
    case 'ottoman': return { coat: C('#a3322a'), legs: C('#2c4a7a'), head: 'bork', headCol: WHITE, belts: LEATHER };
    case 'viking': case 'saxon': case 'germanic': case 'denmark':
      if (/munster/.test(names)) return { coat: C('#b9984f'), legs: C('#6b5a44'), head: null, armour: null, belts: LEATHER, shield: { shape: 'round', col: C('#5a6a3a'), rim: LEATHER } }; // the Irish at Clontarf: linen tunics, no armour
      return { coat: C(nation === 'saxon' ? '#4a5a3a' : '#7a5a3a'), legs: C('#4a4038'), head: y >= 800 ? 'nasal' : 'spangen', headCol: IRON, armour: 'mail', armourCol: MAIL, shield: { shape: 'round', col: C({ viking: '#9a2f27', saxon: '#c9a24a', germanic: '#3f6a5a', denmark: '#2c4a7a' }[nation]), rim: LEATHER } };
    case 'russia': return { coat: C('#a3322a'), legs: C('#4a3a2a'), head: 'spangen', headCol: STEEL, armour: mailed ? 'lamellar' : 'mail', armourCol: STEEL, shield: { shape: 'kite', col: C('#a3322a'), rim: STEEL } };
    case 'hungary': return y < 1000 ? { coat: C('#8a5a2a'), legs: C('#4a3a2a'), head: 'furhat', headCol: C('#5a3e2a'), armour: 'lamellar', armourCol: C('#5a4632'), shield: { shape: 'targe', col: C('#6b4a2e'), rim: LEATHER } }
      : y >= 1340 ? { coat: C('#a3322a'), legs: STEEL, head: y >= 1420 ? 'sallet' : 'bascinet', headCol: STEEL, armour: 'plate', armourCol: STEEL, surcoat: y < 1420 ? C('#a3322a') : null, shield: { shape: 'heater', col: C('#a3322a'), rim: WHITE } }
      : { coat: C('#a3322a'), legs: C('#4a4038'), head: 'nasal', headCol: STEEL, armour: 'mail', armourCol: MAIL, shield: { shape: 'heater', col: C('#a3322a'), rim: STEEL } };
    // Swiss foot of the Burgundian Wars: red and white, half armour, halberds and pikes.
    case 'swiss':
      if (y >= 1420) return { coat: C('#a3322a'), legs: STEEL, hose: C('#d8d2c2'), head: 'sallet', headCol: STEEL, armour: 'plate', armourCol: STEEL, shield: null };
      if (y >= 1291) return { coat: C('#a3322a'), legs: C('#cfc6ae'), head: 'kettle', headCol: STEEL, armour: 'mail', armourCol: MAIL, shield: null };
    // eslint-disable-next-line no-fallthrough
    case 'none': return kitFor('generic', year, sideIdx, names, twin);
    // The Teutonic Order at Grunwald: white over plate, the black cross.
    case 'teutonic': return { coat: WHITE, legs: y >= 1340 ? STEEL : MAIL, head: y >= 1340 ? 'bascinet' : 'greathelm', headCol: STEEL, armour: y >= 1340 ? 'plate' : 'mail', armourCol: y >= 1340 ? STEEL : MAIL, surcoat: WHITE, cross: BLACK, shield: { shape: 'heater', col: WHITE, rim: BLACK, cross: BLACK } };
    case 'crusader': return y >= 1340 ? { coat: C('#9c2a22'), legs: STEEL, head: y >= 1420 ? 'sallet' : 'bascinet', headCol: STEEL, armour: 'plate', armourCol: STEEL, surcoat: C('#9c2a22'), cross: WHITE, shield: { shape: 'heater', col: C('#9c2a22'), rim: WHITE, cross: WHITE } } : { coat: WHITE, legs: MAIL, head: y >= 1190 ? 'greathelm' : 'nasal', headCol: STEEL, armour: 'mail', armourCol: MAIL, surcoat: WHITE, cross: C('#b3241f'), shield: { shape: y >= 1200 ? 'heater' : 'kite', col: WHITE, rim: STEEL, cross: C('#b3241f') } };
    default: {
      // Those who were no knights: the light-armed Basques, the Catalan almogavars, town militias of Flanders, the Hussites from their wagons.
      if (/basque/.test(names)) return { coat: C('#6b5038'), legs: C('#4a4038'), head: null, armour: null, belts: LEATHER, shield: { shape: 'round', col: C('#6b4a2e'), rim: LEATHER } };
      if (/catalan company/.test(names)) return { coat: C('#6a4a30'), legs: C('#7a6248'), head: 'hood', headCol: C('#4f3a28'), armour: null, belts: LEATHER, shield: { shape: 'targe', col: C('#5a3e28'), rim: LEATHER } };
      if (/urban militias/.test(names)) return { coat: C('#b9ab88'), legs: C('#5a4a3a'), head: 'kettle', headCol: STEEL, armour: 'mail', armourCol: MAIL, shield: null };
      if (/hussites|taborites/.test(names)) return { coat: C('#8a7650'), legs: C('#4a4038'), head: 'kettle', headCol: IRON, armour: y >= 1430 ? 'mail' : null, armourCol: MAIL, belts: LEATHER, shield: null };
      // Western European feudal armies: mail and kite shields (c. 1000–1200); great helms, surcoats and
      // heater shields (c. 1200–1340); bascinets and plate (c. 1340–1450).
      const colByNation = { france: '#24356e', britain: '#a3322a', spain: '#c9a24a', austria: '#d9b44a', germany: '#d9b44a', prussia: '#d9b44a', italy: '#2c6a5a', poland: '#a3322a', sweden: '#29497f', balkan: '#7a1f2a', greece: '#24356e', dutch: '#a8682a', swiss: '#b3322a', bohemia: '#a83a32', portugal: '#e0dccf', scotland: '#3d5f8a', bavaria: '#4f7fb5', saxony: '#c9a24a' };
      const heraldic = C(twin && alt ? '#2c4a7a' : colByNation[nation] || (alt ? '#24356e' : '#a3322a'));
      if (y < 1000) return { coat: C('#7a5a3a'), legs: C('#4a4038'), head: 'spangen', headCol: IRON, armour: 'mail', armourCol: MAIL, shield: { shape: 'round', col: heraldic, rim: LEATHER } };
      if (y < 1200) return { coat: C('#7a5a3a'), legs: MAIL, head: 'nasal', headCol: STEEL, armour: 'mail', armourCol: MAIL, shield: { shape: 'kite', col: heraldic, rim: STEEL } };
      if (y < 1340) return { coat: heraldic, legs: MAIL, head: 'greathelm', headCol: STEEL, armour: 'mail', armourCol: MAIL, surcoat: heraldic, shield: { shape: 'heater', col: heraldic, rim: STEEL } };
      return { coat: heraldic, legs: STEEL, head: y >= 1420 ? 'sallet' : 'bascinet', headCol: STEEL, armour: 'plate', armourCol: STEEL, surcoat: y < 1420 ? heraldic : null, shield: y < 1400 ? { shape: 'heater', col: heraldic, rim: STEEL } : null };
    }
  }
}

/** Khaki, field grey and horizon blue. field: { hot: a desert theatre, winter: snow on the ground }. */
function fieldKit(nation, y, alt, { hot = false } = {}, names = '') {
  const ww2 = y >= 1936, kit = (coat, legs, head, headCol, belts = LEATHER, more = {}) => ({ coat: C(coat), legs: C(legs), head, headCol: C(headCol), belts, ...more });
  switch (nation) {
    case 'germany': case 'prussia':
      if (ww2) return hot ? kit('#8d8460', '#857b58', 'stahl35', '#8f855f', C('#8a7f5e')) : kit(y >= 1943 ? '#5f6455' : '#646b5d', y >= 1943 ? '#5f6455' : '#5c6066', 'stahl35', '#4f554a', BLACK, { collar: y < 1941 ? C('#3b463c') : null });
      return kit('#6e7263', y >= 1915 ? '#5d6165' : '#6a6e60', y >= 1916 ? 'stahl16' : 'pickel', y >= 1916 ? '#58604e' : '#7d7a63', y >= 1916 ? BLACK : C('#4a3020'), { covered: true }); // the Pickelhaube went into the field under a cloth cover
    case 'austria': case 'hungary': return ww2 ? kit('#5d6352', '#5a5d50', 'stahl35', '#50564a', BLACK) : kit(y >= 1916 ? '#6f7468' : '#7b8287', y >= 1916 ? '#686d61' : '#737a7f', y >= 1917 ? 'stahl16' : 'cap', y >= 1917 ? '#5c6153' : '#7b8287', C('#5a4028'));
    case 'ussr': case 'russia':
      if (/estonia/.test(names)) return kit('#8a7f52', '#6f6a4a', 'cap', '#7a7450', LEATHER); // the young republics, still in the old army's khaki
      return ww2 ? kit('#7f7750', '#5f5c44', y < 1941 ? 'budenovka' : 'ssh40', y < 1941 ? '#757058' : '#4c5a3a', LEATHER) : kit(y >= 1919 ? '#7d7455' : '#8a7f52', '#6f6a4a', y >= 1919 ? 'budenovka' : 'cap', y >= 1919 ? '#6d6950' : '#7a7450', LEATHER);
    case 'britain':
      if (hot) return ww2 ? kit('#a2936a', '#a2936a', 'brodie', '#a0936c', C('#8f8a6a')) : kit('#93845b', '#8b7d56', 'sunhelm', '#a3946b', C('#8f8a6a'));
      return ww2 ? kit('#6e6040', '#6e6040', 'brodie', '#55573e', C('#8f8a6a')) : kit('#776a45', '#6f6342', y >= 1916 ? 'brodie' : 'cap', y >= 1916 ? '#5c5a40' : '#776a45', C('#8f8a6a'));
    case 'scotland': return fieldKit('britain', y, alt, { hot });
    case 'france':
      if (ww2) return y >= 1942 ? kit('#6e6040', '#6e6040', 'adrian', '#55573e', C('#8f8a6a')) : kit('#776b4c', '#6d6244', 'adrian', '#585a43');
      return y >= 1915 ? kit('#7d8fa3', '#7788a0', 'adrian', '#6f8096') : kit('#4b5a78', '#a32c28', 'kepi', '#4f5f7e', BLACK);
    case 'usa': return ww2 ? kit('#7d7656', '#5f5a3e', 'm1', '#4f5236', C('#8a8460')) : kit('#6e6845', '#676140', 'brodie', '#565439', C('#8a8460'));
    case 'italy': return hot && ww2 ? kit('#9c8d66', '#94855f', 'm1', '#7f7a5a') : kit('#71766a', '#686d62', ww2 ? 'm1' : 'adrian', '#5c614f');
    case 'ottoman': return kit('#857654', '#7a6d4e', 'kabalak', '#8a7c5a');
    case 'arab': return kit('#cfc4a6', '#e8e4da', 'turban', '#ece8de');
    // Serbian grey-olive with the soft sajkaca, Bulgarian and Romanian field dress; Romania's Dutch-pattern helmets of 1939 are the nearest here to the Adrian.
    case 'balkan': return kit(ww2 ? '#7a7050' : '#77725a', ww2 ? '#6c6347' : '#6d6950', ww2 ? 'adrian' : 'cap', ww2 ? '#5d5c44' : '#77725a');
    case 'spain': return kit('#7d7350', '#6e6547', 'adrian', '#5d5c44');
    case 'nationalist': return kit('#7a6e55', '#6b614b', 'stahl35', '#5c5a48');
    case 'poland': return kit('#6b6848', '#625f44', ww2 ? 'ssh40' : 'adrian', '#55573f'); // the wz. 31 was a plain round helmet
    case 'finland': return kit('#6c6e66', '#5f625a', 'stahl35', '#5a5e55');
    case 'greece': return kit('#7a7050', '#6c6347', ww2 ? 'm1' : 'cap', ww2 ? '#5d5c44' : '#7a7050');
    default: return alt ? kit('#6c6e5a', '#5f6150', 'stahl35', '#55594a') : kit('#7b6f48', '#6f6342', 'brodie', '#5c5a40');
  }
}

/** The line infantry's colours and hats, 1700–1913. cuffs: the facing colour; vest, lining, gaiters where they differ from the rule. */
function lineKit(nation, y, alt, { hot = false } = {}, names = '') {
  const RED = C('#a8261f'), BUFF = C('#e0d6bd'), white = C('#e2dccd'), hat = (shako, before = 1790) => (y >= shako ? 'shako' : y >= before ? 'bicorne' : 'tricorne');
  const kit = (coat, legs, head, more = {}) => ({ coat: typeof coat === 'string' ? C(coat) : coat, legs: typeof legs === 'string' ? C(legs) : legs, head, headCol: BLACK, belts: WHITE, cuffs: RED, ...more });
  switch (nation) {
    case 'britain':
      if (y >= 1900 || (hot && y >= 1885)) return kit('#8a7b52', '#82744e', hot ? 'sunhelm' : 'cap', { headCol: hot ? C('#b7a87f') : C('#776a45'), belts: C('#8f8a6a'), cuffs: null });
      return kit('#a5231d', y < 1768 ? '#9b2a22' : y < 1809 ? white : y < 1830 ? '#74767a' : '#262a35', hot && y >= 1870 ? 'sunhelm' : y >= 1878 ? 'pickel' : hat(1800), { headCol: hot && y >= 1870 ? C('#d8cfb4') : BLACK, cuffs: C('#1f3a6b'), vest: y < 1768 ? C('#a5231d') : white, lining: y < 1768 ? C('#1f3a6b') : white, plume: y >= 1800 && y < 1829 ? C('#d8d2c6') : null });
    // The Highland regiments in the British line: red coat, kilt and feathered bonnet; the Scots Greys their bearskins. In 1746 the clans.
    case 'scotland': return y >= 1760 ? { ...lineKit('britain', y, alt), head: 'bearskin', highland: true } : { coat: C('#4c4a2e'), legs: C('#6b4a3a'), head: 'cap', headCol: C('#2a3a5e'), belts: LEATHER };
    case 'france': {
      if (y >= 1840) return kit(y >= 1857 ? '#4b5a78' : '#5f6d84', '#9f2b27', 'kepi', { headCol: C('#9f2b27'), belts: BLACK, cuffs: y >= 1857 ? RED : null });
      if (y >= 1792) return kit('#22335f', y >= 1830 ? '#9f2b27' : white, y >= 1830 ? 'kepi' : hat(1807), { headCol: y >= 1830 ? C('#9f2b27') : BLACK, vest: white, lining: y >= 1812 ? RED : white, plume: y >= 1807 && y < 1830 ? RED : null });
      return kit('#d9d4c6', white, 'tricorne', { cuffs: y < 1750 ? C('#2b3f6e') : RED, vest: white, lining: white });
    }
    case 'prussia': case 'germany':
      return kit(y >= 1908 ? '#6e7263' : '#1c2947', y >= 1908 ? '#6a6e60' : y >= 1842 ? '#34373f' : y >= 1808 ? '#6b6d73' : BUFF, y >= 1842 ? 'pickel' : hat(1808, 1787), { belts: y >= 1860 ? BLACK : WHITE, vest: BUFF });
    case 'austria':
      if (y >= 1868) return kit('#263350', '#6d7f9c', 'kepi', { headCol: C('#263350') });
      return kit('#e2ddd0', y >= 1836 ? '#7a90b0' : white, y >= 1806 ? 'shako' : y >= 1798 ? 'raupe' : y >= 1770 ? 'kaskett' : 'tricorne', { vest: white, lining: RED });
    case 'russia':
      if (y >= 1844 && y < 1857) return kit('#857966', '#4a4d42', 'cap', { headCol: C('#24382a'), band: RED, cuffs: null }); // the campaign dress of the Crimea: greatcoat and forage cap
      return kit(y >= 1907 ? '#8a7f52' : '#1f3a26', y >= 1907 ? '#6f6a4a' : y >= 1857 ? '#2b382c' : y >= 1802 ? white : '#8f2a22', y >= 1857 ? 'cap' : y >= 1786 && y < 1797 ? 'kaskett' : hat(1803, 1797), { headCol: y >= 1907 ? C('#7a7450') : y >= 1857 ? C('#24382a') : BLACK, band: y >= 1857 && y < 1907 ? RED : null, cuffs: y >= 1907 ? null : RED, vest: C('#8f2a22') });
    case 'sweden': return kit('#29497f', '#c9a544', hat(1807), { cuffs: C('#c9a544') });
    case 'spain': return y >= 1811 ? kit('#26324d', '#74767a', 'shako') : kit('#e2ddd0', white, hat(1809, 1793), { cuffs: C(y >= 1800 ? '#7a1f2a' : '#a8261f'), vest: white });
    // Mamluk horsemen and Arab levies: robes and turbans, no European line dress.
    case 'arab': return { coat: C(/morocco/.test(names) ? '#cfc4a8' : '#7a2a2a'), legs: C('#e8e4da'), head: 'turban', headCol: WHITE, belts: LEATHER };
    case 'persian': return { coat: C('#35557a'), legs: C('#d8cfb4'), head: 'turban', headCol: WHITE, belts: LEATHER };
    // Muhammad Ali's regulars: white summer dress and the red tarbush.
    case 'egypt': return kit(white, white, 'fez', { headCol: C('#a82a28'), cuffs: null });
    case 'saxony': return y >= 1862 ? kit('#5f7fa8', '#5f7fa8', y >= 1867 ? 'pickel' : 'kepi', { belts: BLACK }) : kit('#e2ddd0', y >= 1815 ? '#6b6d73' : white, hat(1810), { vest: white });
    case 'bavaria': return kit('#4f7fb5', y >= 1826 ? '#4f7fb5' : white, y >= 1800 ? 'raupe' : 'tricorne', { vest: white });
    case 'ottoman': return y >= 1909 ? kit('#857654', '#7a6d4e', 'kabalak', { headCol: C('#8a7c5a'), belts: LEATHER, cuffs: null }) : y >= 1828 ? kit('#26324d', y >= 1870 ? '#26324d' : white, 'fez', { headCol: C('#a82a28'), belts: y >= 1870 ? BLACK : WHITE, cuffs: y >= 1870 ? RED : null })
      : { coat: C('#a3322a'), legs: C('#2c4a7a'), head: 'bork', headCol: WHITE, belts: LEATHER };
    // Sardinia's dark blue tunic, from the 1850s the grey-blue greatcoat with the kepi.
    case 'italy':
      if (/redshirt/.test(names)) return kit('#a3241c', '#666b73', 'kepi', { headCol: C('#a3241c'), belts: BLACK, cuffs: null }); // Garibaldi's volunteers
      if (/two sicilies/.test(names) && y >= 1855) return kit('#85888b', '#5b7396', 'kepi', { headCol: C('#26324d'), cuffs: null }); // the Bourbon light infantry in grey greatcoats
      return y >= 1855 ? kit('#7b8794', '#6d7f9c', 'kepi', { headCol: C('#26324d'), cuffs: null }) : kit('#26324d', y < 1815 ? white : '#6d7f9c', hat(1814));
    case 'usa': return kit('#24356e', '#7d8fa3', 'kepi', { headCol: C('#24356e'), belts: BLACK, cuffs: null });
    case 'poland': return kit('#24356e', white, hat(1776, 1776), { cuffs: C(y < 1807 ? '#a8261f' : '#c9b04a') });
    case 'dutch': return kit('#24356e', y >= 1815 ? '#74767a' : white, hat(1806), { cuffs: C(y >= 1800 ? '#d8d2c2' : '#a8261f'), vest: white });
    case 'denmark': return kit('#a5231d', y >= 1815 ? '#6d7f9c' : white, hat(1808), { cuffs: C('#2c4a7a'), vest: white });
    case 'greece':
      if (/filiki/.test(names)) return kit('#1d1c1e', '#1d1c1e', 'shako', { belts: BLACK, cuffs: null, skull: true }); // the Sacred Band: black felt, the death's head on a tall cap
      if (y < 1833) return kit('#6a2322', '#e4dfd1', 'fez', { headCol: C('#8f2420'), belts: LEATHER, cuffs: null }); // the armatoles and klephts of the rising, in the fustanella
    // eslint-disable-next-line no-fallthrough
    case 'balkan': return y >= 1908 ? kit('#74694c', '#675d45', 'cap', { headCol: C('#74694c'), belts: LEATHER, cuffs: null }) : kit('#2a3550', white, 'kepi', { headCol: C('#2a3550') });
    default: return alt ? kit('#2a3550', white, hat(1806)) : kit('#e2ddd0', white, hat(1806));
  }
}

// ---------- geometry ----------
function part(geo, { pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], col = WHITE } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (g.attributes.uv) g.deleteAttribute('uv');
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale)));
  g.computeVertexNormals();
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set(col, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, s = 7) => new THREE.CylinderGeometry(rt, rb, h, s);
const sph = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
const halfSph = (r) => new THREE.SphereGeometry(r, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2);

/** Headgear, centred on a head at (0, hy, hz). */
function headgear(kit, hy, hz = 0) {
  const p = [];
  const hc = kit.headCol || IRON;
  const at = (y, z = 0) => [0, hy + y, hz + z];
  switch (kit.head) {
    case 'galea': p.push(part(halfSph(0.0037), { pos: at(0.0004), col: hc }), part(box(0.0075, 0.0008, 0.0035), { pos: at(-0.0004, -0.002), col: hc }), part(box(0.001, 0.0035, 0.0032), { pos: at(-0.0018, 0), col: hc })); break;
    case 'ridge': case 'spangen': p.push(part(halfSph(0.0036), { pos: at(0.0004), scale: [1, 1.25, 1], col: hc })); break;
    case 'nasal': p.push(part(new THREE.ConeGeometry(0.0036, 0.0055, 8), { pos: at(0.0025), col: hc }), part(box(0.0008, 0.0035, 0.0008), { pos: at(-0.0008, 0.0034), col: hc })); break;
    case 'greathelm': p.push(part(cyl(0.0036, 0.0036, 0.0062, 8), { pos: at(0.0004), col: hc }), part(box(0.0055, 0.0006, 0.0006), { pos: at(0.0008, 0.0036), col: BLACK })); break;
    case 'bascinet': p.push(part(new THREE.ConeGeometry(0.0038, 0.0068, 8), { pos: at(0.0022), col: hc }), part(new THREE.ConeGeometry(0.0022, 0.004, 6), { pos: at(-0.0004, 0.0035), rot: [Math.PI / 2, 0, 0], col: hc })); break;
    case 'sallet': p.push(part(halfSph(0.0039), { pos: at(0.0002), scale: [1, 1, 1.35], col: hc }), part(box(0.0072, 0.0006, 0.002), { pos: at(-0.0012, 0.0028), col: hc })); break;
    case 'turbanhelm': p.push(part(new THREE.TorusGeometry(0.0032, 0.0014, 5, 10), { pos: at(0.0008), rot: [Math.PI / 2, 0, 0], col: WHITE }), part(new THREE.ConeGeometry(0.003, 0.005, 8), { pos: at(0.0035), col: kit.headCol || STEEL })); break;
    case 'turban': p.push(part(sph(0.0042), { pos: at(0.0014), scale: [1, 0.75, 1], col: hc })); break;
    case 'bork': p.push(part(cyl(0.0034, 0.0036, 0.004, 8), { pos: at(0.0015), col: hc }), part(box(0.0055, 0.011, 0.0012), { pos: at(0.004, -0.0035), rot: [-0.35, 0, 0], col: hc }), part(cyl(0.0007, 0.0007, 0.004, 4), { pos: at(0.0035, 0.0028), col: BRASS })); break;
    case 'furhat': case 'kalpak': p.push(part(cyl(0.0034, 0.0039, 0.0045, 8), { pos: at(0.0018), col: hc }), part(cyl(0.0041, 0.0041, 0.0016, 8), { pos: at(0.0002), col: C('#3a2a1f') })); break;
    case 'morion': p.push(part(halfSph(0.0036), { pos: at(0.0006), scale: [1, 1.2, 1.15], col: hc }), part(new THREE.TorusGeometry(0.0044, 0.0007, 3, 12), { pos: at(0.0004), rot: [Math.PI / 2, 0, 0], scale: [1, 1.35, 1], col: hc }), part(box(0.0006, 0.0018, 0.0072), { pos: at(0.0042), col: hc })); break;
    case 'brimhat': p.push(part(cyl(0.0058, 0.0058, 0.0006, 12), { pos: at(0.0012), col: hc }), part(cyl(0.0028, 0.0034, 0.0042, 8), { pos: at(0.0034), col: hc })); break;
    case 'tricorne': for (let k = 0; k < 3; k++) p.push(part(box(0.0072, 0.0026, 0.0012), { pos: [Math.sin(k * 2.09) * 0.0028, hy + 0.0022, hz + Math.cos(k * 2.09) * 0.0028], rot: [0, k * 2.09, 0], col: hc })); p.push(part(cyl(0.003, 0.0034, 0.002, 8), { pos: at(0.0022), col: hc })); break;
    case 'bicorne': p.push(part(box(0.0088, 0.0045, 0.0018), { pos: at(0.0034), col: hc }), part(box(0.0012, 0.0012, 0.0004), { pos: at(0.0042, 0.001), col: C('#b3241f') })); break;
    case 'shako': p.push(part(cyl(0.0034, 0.0031, 0.0062, 8), { pos: at(0.0038), col: hc }), part(box(0.006, 0.0006, 0.0024), { pos: at(0.0006, 0.0024), col: BLACK }), part(box(0.0016, 0.0016, 0.0004), { pos: at(0.0046, 0.0033), col: BRASS })); break;
    case 'kaskett': p.push(part(cyl(0.0034, 0.0034, 0.0055, 8), { pos: at(0.003), col: hc }), part(box(0.0055, 0.004, 0.0006), { pos: at(0.004, 0.0034), col: BRASS })); break;
    case 'kepi': p.push(part(cyl(0.0029, 0.0034, 0.0042, 8), { pos: at(0.0028), rot: [-0.15, 0, 0], col: hc }), part(box(0.0056, 0.0005, 0.0024), { pos: at(0.0007, 0.0026), col: BLACK })); break;
    case 'pickel': p.push(part(halfSph(0.0037), { pos: at(0.0004), scale: [1, 1.15, 1.1], col: hc }), part(new THREE.ConeGeometry(0.0007, 0.0035, 6), { pos: at(0.0058), col: BRASS }), part(box(0.002, 0.0018, 0.0004), { pos: at(0.0018, 0.0036), col: BRASS })); break;
    case 'stahl16': case 'stahl35': p.push(part(halfSph(0.0041), { pos: at(0.0003), scale: [1, 1.05, 1.1], col: hc }), part(cyl(0.0045, 0.0045, 0.0024, 10), { pos: at(-0.0008, -0.0004), col: hc })); break;
    case 'brodie': p.push(part(halfSph(0.0032), { pos: at(0.0008), scale: [1, 0.8, 1], col: hc }), part(cyl(0.0058, 0.0058, 0.0005, 12), { pos: at(0.0009), col: hc })); break;
    case 'adrian': p.push(part(halfSph(0.0036), { pos: at(0.0006), col: hc }), part(cyl(0.0048, 0.0048, 0.0005, 12), { pos: at(0.0004), scale: [1, 1, 1.15], col: hc }), part(box(0.0008, 0.0018, 0.006), { pos: at(0.0038), col: hc })); break;
    case 'ssh40': p.push(part(halfSph(0.0041), { pos: at(0.0003), scale: [1, 1.08, 1.05], col: hc }), part(cyl(0.0043, 0.0043, 0.0012, 10), { pos: at(-0.0002), col: hc })); break;
    case 'm1': p.push(part(halfSph(0.0041), { pos: at(0.0003), scale: [1, 1, 1.08], col: hc }), part(cyl(0.0046, 0.0046, 0.0006, 12), { pos: at(-0.0002), col: hc })); break;
    case 'kabalak': p.push(part(sph(0.0039), { pos: at(0.0012), scale: [1, 0.8, 1], col: hc })); break;
    case 'fez': p.push(part(cyl(0.0026, 0.0031, 0.004, 8), { pos: at(0.0028), col: hc }), part(cyl(0.0003, 0.0003, 0.003, 3), { pos: at(0.004, -0.002), rot: [0.8, 0, 0], col: BLACK })); break;
    case 'cap': p.push(part(cyl(0.0034, 0.0035, 0.0022, 8), { pos: at(0.0022), col: hc }), part(box(0.0054, 0.0005, 0.0022), { pos: at(0.0012, 0.0026), col: BLACK })); break;
    default: break;
  }
  if (kit.plume) p.push(part(cyl(0.0008, 0.0006, 0.0045, 5), { pos: at(0.0085), col: kit.plume }));
  return p;
}

function shieldPart(sh, pos, rot = [0, 0, 0]) {
  if (!sh) return [];
  const p = [];
  let g;
  switch (sh.shape) {
    case 'scutum': g = box(0.0085, 0.013, 0.0012); break;
    case 'oval': g = cyl(0.0058, 0.0058, 0.0012, 12); break;
    case 'round': g = cyl(0.0058, 0.0058, 0.0012, 12); break;
    case 'targe': g = cyl(0.0042, 0.0042, 0.0012, 10); break;
    case 'heater': g = new THREE.CylinderGeometry(0.005, 0.0001, 0.011, 3); break;
    case 'kite': g = new THREE.CylinderGeometry(0.0055, 0.0001, 0.016, 3); break;
    default: g = cyl(0.005, 0.005, 0.0012, 10);
  }
  const flat = ['oval', 'round', 'targe'].includes(sh.shape);
  const scl = sh.shape === 'oval' ? [1, 1, 1.35] : sh.shape === 'heater' || sh.shape === 'kite' ? [1, 1, 0.22] : [1, 1, 1];
  const r = flat ? [Math.PI / 2 + rot[0], rot[1], rot[2]] : rot;
  p.push(part(g, { pos, rot: r, scale: flat ? [scl[0], scl[1], scl[2]] : scl, col: sh.col }));
  if (flat) p.push(part(sph(0.0013), { pos: [pos[0], pos[1], pos[2] + 0.0008], col: sh.rim || IRON })); // boss
  if (sh.cross) {
    p.push(part(box(0.0012, 0.008, 0.0004), { pos: [pos[0], pos[1] + 0.001, pos[2] + 0.0009], col: sh.cross }));
    p.push(part(box(0.0055, 0.0012, 0.0004), { pos: [pos[0], pos[1] + 0.0025, pos[2] + 0.0009], col: sh.cross }));
  }
  return p;
}

/** Body of a standing figure in a kit (torso centre ~0.015, head ~0.0255; +z forward). */
function body(kit) {
  const p = [];
  const torsoCol = kit.armour === 'plate' || kit.armour === 'breast' ? kit.coat : kit.coat;
  p.push(part(cyl(0.0042, 0.0052, 0.013, 8), { pos: [0, 0.0155, 0], col: torsoCol }));
  // Skirt / tunic hem below the belt (medieval and earlier) or coat tails (18th–19th c.)
  if (kit.armour === 'mail' || kit.armour === 'lamellar' || kit.armour === 'segmentata' || kit.surcoat) p.push(part(cyl(0.0054, 0.0062, 0.004, 8), { pos: [0, 0.0085, 0], col: kit.surcoat || kit.coat }));
  // Legs
  p.push(part(box(0.0033, 0.0092, 0.0036), { pos: [-0.0021, 0.0046, 0], col: kit.legs }));
  p.push(part(box(0.0033, 0.0092, 0.0036), { pos: [0.0021, 0.0046, 0], col: kit.legs }));
  p.push(part(box(0.0035, 0.0018, 0.0048), { pos: [-0.0021, 0.0009, 0.0005], col: BLACK }));
  p.push(part(box(0.0035, 0.0018, 0.0048), { pos: [0.0021, 0.0009, 0.0005], col: BLACK }));
  // Arms
  for (const s of [-1, 1]) p.push(part(cyl(0.0013, 0.0012, 0.01, 5), { pos: [s * 0.0052, 0.0158, 0.0006], rot: [0.15, 0, s * 0.12], col: kit.armour === 'plate' ? kit.armourCol : kit.coat }));
  // Armour over the torso
  if (kit.armour === 'segmentata') for (let k = 0; k < 4; k++) p.push(part(cyl(0.0046, 0.0049, 0.0018, 8), { pos: [0, 0.0122 + k * 0.0026, 0], col: kit.armourCol }));
  if (kit.armour === 'mail' || kit.armour === 'lamellar') p.push(part(cyl(0.0045, 0.0055, 0.0115, 8), { pos: [0, 0.0158, 0], col: kit.armourCol }));
  if (kit.armour === 'plate') p.push(part(cyl(0.0046, 0.0052, 0.012, 8), { pos: [0, 0.0158, 0], col: kit.armourCol }));
  if (kit.armour === 'breast') p.push(part(cyl(0.0045, 0.0049, 0.0075, 8), { pos: [0, 0.0172, 0.0003], col: kit.armourCol }));
  // Surcoat over mail: a tabard front and back in the heraldic colour
  if (kit.surcoat && (kit.armour === 'mail' || kit.armour === 'plate')) {
    p.push(part(box(0.0072, 0.0125, 0.001), { pos: [0, 0.0135, 0.0049], col: kit.surcoat }));
    p.push(part(box(0.0072, 0.0125, 0.001), { pos: [0, 0.0135, -0.0049], col: kit.surcoat }));
    if (kit.cross) { p.push(part(box(0.0014, 0.0075, 0.0004), { pos: [0, 0.0155, 0.0056], col: kit.cross })); p.push(part(box(0.0055, 0.0014, 0.0004), { pos: [0, 0.0172, 0.0056], col: kit.cross })); }
  }
  // Facings: cuffs and collar; cross belts
  if (kit.cuffs) p.push(part(box(0.0062, 0.0016, 0.0012), { pos: [0, 0.0214, 0.0039], col: kit.cuffs }));
  if (kit.belts) {
    p.push(part(box(0.0011, 0.0135, 0.0008), { pos: [0, 0.0158, 0.0047], rot: [0, 0, 0.55], col: kit.belts }));
    p.push(part(box(0.0011, 0.0135, 0.0008), { pos: [0, 0.0158, 0.0047], rot: [0, 0, -0.55], col: kit.belts }));
  }
  p.push(part(sph(0.0032), { pos: [0, 0.0255, 0], col: SKIN }));
  p.push(...headgear(kit, 0.0255));
  return p;
}

function weapon(kit, year, kind) {
  const p = [];
  if (kind === 'arch') {
    if (year < 1500) {
      const bow = new THREE.TorusGeometry(0.0095, 0.0006, 3, 12, Math.PI);
      p.push(part(bow, { pos: [0.0058, 0.019, 0.003], rot: [0, Math.PI / 2, Math.PI / 2], col: WOOD }));
      p.push(part(cyl(0.0018, 0.0016, 0.011, 6), { pos: [-0.003, 0.02, -0.0045], rot: [0.3, 0, 0], col: LEATHER }));
      return p;
    }
  }
  if (year >= 1914) {
    p.push(part(box(0.0011, 0.0011, 0.019), { pos: [0.0042, 0.0175, 0.006], rot: [0.25, 0, 0], col: WOOD }));
    p.push(part(box(0.0007, 0.0007, 0.006), { pos: [0.0042, 0.0195, 0.0145], rot: [0.25, 0, 0], col: IRON }));
    p.push(part(box(0.0072, 0.0058, 0.0032), { pos: [0, 0.017, -0.0052], col: C('#6a6046') })); // pack
    return p;
  }
  if (year >= 1600) {
    // Musket with bayonet at the shoulder; cartridge box.
    p.push(part(cyl(0.0006, 0.0007, 0.024, 5), { pos: [0.0047, 0.021, 0.002], rot: [0.12, 0, 0.18], col: WOOD }));
    p.push(part(cyl(0.0003, 0.0003, 0.007, 3), { pos: [0.0058, 0.0355, 0.0035], rot: [0.12, 0, 0.18], col: STEEL }));
    p.push(part(box(0.0042, 0.003, 0.0018), { pos: [0.002, 0.0115, -0.0048], col: BLACK }));
    return p;
  }
  if (year >= 1450) {
    // Pike (and arquebus for some ranks — the pike dominates the block's silhouette).
    p.push(part(cyl(0.0005, 0.0005, 0.072, 4), { pos: [0.004, 0.027, 0.008], rot: [0.33, 0, 0], col: WOOD }));
    p.push(part(new THREE.ConeGeometry(0.0009, 0.004, 4), { pos: [0.004, 0.061, 0.02], rot: [0.33, 0, 0], col: STEEL }));
    return p;
  }
  // Spear and shield (ancient and medieval foot); the Roman pilum is a shorter, heavier spear.
  const L = kit.head === 'galea' ? 0.03 : 0.045;
  p.push(part(cyl(0.0006, 0.0006, L, 4), { pos: [0.005, 0.012 + L / 2, 0.002], col: WOOD }));
  p.push(part(new THREE.ConeGeometry(0.0012, 0.0045, 4), { pos: [0.005, 0.012 + L + 0.002, 0.002], col: STEEL }));
  p.push(...shieldPart(kit.shield, [-0.0045, 0.0155, 0.0058]));
  return p;
}

export function kitInfantry(kit, year, kind = 'inf') {
  return mergeGeometries([...body(kit), ...weapon(kit, year, kind)]);
}

export function kitCavalry(kit, year, rnd = 0) {
  const horse = C(['#5a3a24', '#3a2a1e', '#7a5232', '#2a221c'][Math.floor(rnd * 4) % 4]);
  const knight = year >= 1150 && year < 1450 && ['greathelm', 'bascinet', 'sallet', 'nasal'].includes(kit.head);
  const p = [
    part(box(0.009, 0.0095, 0.022), { pos: [0, 0.018, 0], col: horse }),
    part(box(0.0058, 0.011, 0.0062), { pos: [0, 0.026, 0.012], rot: [-0.5, 0, 0], col: horse }),
    part(box(0.0052, 0.005, 0.0095), { pos: [0, 0.0305, 0.018], col: horse }),
    part(box(0.003, 0.006, 0.006), { pos: [0, 0.031, 0.0105], rot: [-0.5, 0, 0], col: BLACK }), // mane
    ...[[-0.003, 0.008], [0.003, 0.008], [-0.003, -0.008], [0.003, -0.008]].map(([x, z]) => part(box(0.0024, 0.014, 0.0024), { pos: [x, 0.007, z], col: horse })),
    part(box(0.003, 0.003, 0.009), { pos: [0, 0.02, -0.014], rot: [0.7, 0, 0], col: BLACK }),
    part(box(0.0115, 0.0035, 0.012), { pos: [0, 0.0228, -0.001], col: kit.surcoat || kit.cuffs || C('#7a1f2a') }), // saddle cloth
  ];
  // Caparison for medieval knights: cloth in the heraldic colour down to the hocks.
  if (knight && kit.surcoat) p.push(part(box(0.0105, 0.009, 0.024), { pos: [0, 0.0165, 0], col: kit.surcoat }));
  // Rider: torso, legs astride, head and headgear.
  p.push(part(cyl(0.0039, 0.0049, 0.012, 8), { pos: [0, 0.0295, -0.001], col: kit.armour === 'plate' ? kit.armourCol : kit.coat }));
  if (kit.armour === 'mail' || kit.armour === 'lamellar') p.push(part(cyl(0.0042, 0.005, 0.0105, 8), { pos: [0, 0.0298, -0.001], col: kit.armourCol }));
  if (kit.armour === 'breast') p.push(part(cyl(0.0042, 0.0046, 0.007, 8), { pos: [0, 0.031, -0.001], col: kit.armourCol }));
  if (kit.surcoat) p.push(part(box(0.007, 0.011, 0.001), { pos: [0, 0.028, 0.0035], col: kit.surcoat }));
  for (const s of [-1, 1]) p.push(part(box(0.0028, 0.0085, 0.0035), { pos: [s * 0.0055, 0.0225, 0.001], col: kit.legs }));
  p.push(part(sph(0.003), { pos: [0, 0.0388, -0.001], col: SKIN }));
  p.push(...headgear(kit, 0.0388, -0.001));
  // Arms: lance (medieval), sabre (later), carbine (modern)
  if (year < 1600) {
    p.push(part(cyl(0.0006, 0.0005, 0.055, 4), { pos: [0.0055, 0.034, 0.012], rot: [1.3, 0, 0], col: WOOD }));
    if (kit.shield) p.push(...shieldPart({ ...kit.shield, shape: kit.shield.shape === 'scutum' ? 'oval' : kit.shield.shape }, [-0.0055, 0.03, 0.0015], [0, -0.3, 0]));
  } else {
    p.push(part(box(0.0007, 0.015, 0.0012), { pos: [0.0058, 0.0355, 0.003], rot: [0.5, 0, 0], col: STEEL }));
  }
  return mergeGeometries(p);
}
