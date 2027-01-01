// Helmets, mail hoods, caps and hats before 1700, and who in a body of men wore them. No army of these centuries was
// dressed alike: beside men in mail and helmet stood others in a quilted coat or their own tunic, bareheaded or in a hood.
// The shares below are a plausible reconstruction from the kinds of equipment known for each time and people, not counts
// from a source. The pieces are modelled in Blender (tools/blender/figures_helms.py, packed in data/models/helms.js).
import { M, col } from './soldierBody.js';
import { figureData } from './figureParts.js';

const C = col;
const STEEL = C('#8d939a'), IRON = C('#6a6e73'), MAIL = C('#767a80'), BRASS = C('#b8953e'), GILT = C('#b98f3a'), BLACK = C('#161412'), LINEN = C('#cfc6ae'), WHITE = C('#e2dccd'), RED = C('#8a2a20'), LEATHER = C('#5d4a34');

/** Whether the pieces have been loaded (figureParts.js, loadHelms). */
export const haveHelms = () => Boolean(figureData()?.parts.m_kettle);

// ---------- how each is put together ----------
// unit: [[piece, colour, material, more], ...]; c: the side's colours (paletteOf). dye: this man's own colour (soldiers.js, twHatDye):
// 2 felt, 3 woollen cloth, 4 the bright cloth of the landsknechts, 5 fur.
const OVER = { tag: { worn: true, over: 6, keep: true, drape: true, gap: 0.0032, lined: 'cape' } }; // the cape of a hood lies over everything else
const steel = M.steel, UNITS = {
  galea: (c) => [['m_galea', c.metal, steel], ['m_galean', c.metal, steel], ['m_galeac', c.metal, steel], ['m_galeab', BRASS, M.brass]],
  focale: (c) => [['m_focale', c.scarf, M.cloth2]],
  ridge: (c) => [['m_ridge', c.metal, steel], ['m_ridgen', c.metal, steel], ['m_ridgec', c.metal, steel], ['m_ridgeb', c.band, c.bandMat]],
  spangen: (c) => [['m_spangen', c.metal, steel], ['m_spangenb', c.band, c.bandMat], ['m_spangenc', c.metal, steel]],
  conic: (c) => [['m_nasal', c.metal, steel], ['m_nasalb', c.band, c.bandMat], ['m_nasals', c.metal, steel]],
  nosebar: (c) => [['m_nasaln', c.metal, steel]],
  nape: () => [['m_nape', MAIL, M.mail]],
  coif: () => [['m_coif', MAIL, M.mail, OVER]],
  aven: () => [['m_aven', MAIL, M.mail, OVER]],
  hood: () => [['m_hood', C('#5a4a38'), M.cloth2, { dye: 3, ...OVER }], ['m_hoodt', C('#5a4a38'), M.cloth2, { dye: 3 }]],
  arming: () => [['m_arming', LINEN, M.cloth2]],
  kettle: (c) => [['m_kettle', c.metal, steel], ['m_kettleb', c.metal, steel]],
  great: (c) => [['m_great', c.metal, steel], ['m_greatb', c.band, c.bandMat], ['m_greatd', BLACK, M.iron]],
  basc: (c) => [['m_basc', c.metal, steel], ['m_bascb', BRASS, M.brass]],
  visor: (c) => [['m_visor', c.metal, steel], ['m_visord', BLACK, M.iron]],
  sallet: (c) => [['m_sallet', c.metal, steel], ['m_salletd', BLACK, M.iron], ['m_salletb', c.metal, steel]],
  bevor: (c) => [['m_bevor', c.metal, steel]],
  morion: (c) => [['m_morion', c.metal, steel], ['m_morionc', c.metal, steel], ['m_morionb', BRASS, M.brass]],
  cabas: (c) => [['m_cabas', c.metal, steel]],
  burgo: (c) => [['m_burgo', c.metal, steel], ['m_burgob', c.metal, steel], ['m_burgoc', c.metal, steel], ['m_burgor', BRASS, M.brass]],
  pot: (c) => [['m_pot', c.metal, steel], ['m_potn', c.metal, steel], ['m_potb', c.metal, steel], ['m_potc', c.metal, steel]],
  cock: () => [['m_cock', C('#2a241e'), M.felt, { dye: 2 }]],
  slouch: () => [['m_slouch', C('#4a3c2e'), M.felt, { dye: 2 }]],
  hatband: (c) => [['m_hatband', c.ribbon, M.cloth2]],
  plume: (c) => [['m_plume', c.feather, M.felt, { tag: { plume: true } }]],
  knit: () => [['m_knit', C('#6a4032'), M.cloth2, { dye: 3 }], ['m_tuft', C('#6a4032'), M.cloth2, { dye: 3 }]],
  takke: () => [['m_takke', C('#75614a'), M.felt, { dye: 2 }]],
  barett: () => [['m_barettc', C('#2a241e'), M.felt, { dye: 2 }], ['m_barett', C('#8a2a20'), M.cloth2, { dye: 4 }]],
  ostrich: (c) => [['m_ostrich', c.feather, M.felt, { tag: { plume: true } }]],
  furroll: () => [['m_furbrim', C('#4a3626'), M.fur, { dye: 5 }]],
  furcrown: () => [['m_furcrown', C('#6a4a34'), M.cloth2, { dye: 3 }]],
  kalpak: () => [['m_kalpak', C('#3a2a1f'), M.fur, { dye: 5 }], ['m_kalpakb', C('#7a2a20'), M.cloth2, { dye: 4 }]],
  pill: (c) => [['m_pill', c.cap, M.felt, c.cap === c.plain ? { dye: 2 } : {}]],
  wound: () => [['m_pill', C('#6a5a46'), M.felt], ['m_wound', WHITE, M.cloth2]], // a felt cap with a cloth wound round it
  imama: (c) => [['sarik', c.turban, M.cloth2, { tag: { hat: true } }], ['sarikcap', c.turban, M.cloth2, { tag: { hat: true } }]], // one length of cloth wound over the head, the Arab turban
  shawl: (c) => [['m_hood', c.turban, M.cloth2, { ...OVER }], ['m_wound', c.turban, M.cloth2]], // a head cloth hanging to the shoulders, held by a second one wound round it
  turban: (c) => [['sarik', c.turban, M.cloth2, { tag: { hat: true } }], ['sarikcap', RED, M.felt, { tag: { hat: true } }]],
  turbanhelm: (c) => [['chichak', STEEL, steel, { tag: { hat: true } }], ['chichak', GILT, M.brass, { tag: { hat: true }, out: 0.0012, near: true, clip: (x, y) => y < 0.9385 || y > 0.9475 }], ['sarik', c.turban, M.cloth2, { tag: { hat: true } }], ['aventail', MAIL, M.mail, { tag: {} }]],
  collar: (c) => [['m_collar', c.collar, M.cloth2]],      // the quilted collar of the coat under the mail
  standard: () => [['m_collar', MAIL, M.mail]],           // a collar of mail, with plate
};
const SAME = { nasal: ['conic', 'nosebar'], furhat: ['furroll', 'furcrown'], wolf: ['conic', 'furroll'], open: ['basc', 'aven'], closed: ['basc', 'visor', 'aven'], helm: ['great', 'coif'], bare: [] };
/** Close up: mail clear of the chin, and a turban's cap kept inside its folds at the rim. */
const SEAT = { m_coif: { out: 0.0018 }, sarik: { ao: 0.25 }, kavuk: { ao: 0.25 }, sarikcap: { out: (y) => (y < 0.962 ? -0.0045 : 0) } };
const COVERS = ['coif', 'aven', 'hood', 'shawl', 'nape', 'turbanhelm']; // what closes round the neck
// What each hides of a beard: a = how far round from the middle of the face, h = height above the brow (body heights).
// Each gives how far inside the covered part a point lies (above 0: covered).
const oval = (top, bottom, wide) => { const mid = (top + bottom) / 2, half = (top - bottom) / 2; return (a, h) => (h > mid ? (a / wide - 1) * 0.055 : (Math.hypot(a / wide, (h - mid) / half) - 1) * half); };
const side = (a0, low = -1) => (a, h) => Math.min((a - a0) * 0.055, h - low);
const BEARD = {
  coif: oval(0.0125, -0.0695, 0.74), aven: oval(0.01, -0.069, 0.66), hood: oval(0.015, -0.079, 0.8), shawl: oval(0.015, -0.079, 0.8), nape: side(0.94), turbanhelm: side(0.9),
  galea: side(0.78, -0.07), ridge: side(0.8, -0.068), spangen: side(0.8, -0.064), burgo: side(0.62), pot: side(0.88), bevor: (a, h) => -0.028 - h, arming: side(1.0),
};

// ---------- who wears what ----------
/** What his arm of service changes of a side's kit (kits.js). */
export function kitForArm(kit, nation, year, kind) {
  const foot = kind !== 'cav', as = (more) => ({ ...kit, ...more });
  if (nation === 'rome' && year < 260 && kind !== 'inf') return as({ armour: 'mail', armourCol: MAIL });
  if (nation === 'ottoman' && year < 1330) return as({ armour: foot ? null : 'mail', armourCol: MAIL });
  if (year < 1500 || year >= 1700) return kit;
  // the haiduks on foot had grey-blue coats and no armour; the horse wore mail, later breastplates
  if (nation === 'poland' && foot) return as(year < 1570 ? { armour: 'breast', armourCol: STEEL } : { armour: null, coat: C('#56697f'), legs: C('#56697f'), collar: RED });
  if (nation === 'hungary') return as({ armour: foot && year >= 1540 ? null : 'breast', armourCol: STEEL });
  if (nation === 'russia' && !foot) return as({ armour: 'mail', armourCol: MAIL });
  return kit;
}
// [hat, share, armoured (1) or not (0), with the pike (6) or the firearm (7)]
function foot1200(order) { return order ? [['kettle+coif', 0.35, 1], ['coif', 0.1, 1], ['helm', 0.15, 1], ['kettle+arming', 0.2, 0], ['hood', 0.2, 0]] : [['kettle+coif', 0.3, 1], ['coif', 0.15, 1], ['helm', 0.1, 1], ['kettle+arming', 0.2, 0], ['hood', 0.15, 0], ['arming', 0.1, 0]]; }
function west(n, y, k, names) {
  const horse = k === 'cav', shot = k === 'arch';
  if (/basque/.test(names)) return [['bare', 0.8, 0], ['hood', 0.2, 0]];
  if (/catalan company/.test(names)) return [['hood', 0.5, 0], ['arming', 0.2, 0], ['bare', 0.3, 0]];
  if (/urban militias/.test(names) && !horse) return shot ? [['kettle+arming', 0.5, 0], ['hood', 0.5, 0]] : [['kettle+coif', 0.5, 1], ['kettle+arming', 0.3, 0], ['hood', 0.2, 0]];
  if (/hussites|taborites/.test(names)) return y >= 1430 && !shot ? [['kettle+arming', 0.4, 1], ['kettle+arming', 0.1, 0], ['hood', 0.3, 0], ['knit', 0.2, 0]] : [['kettle+arming', 0.5, 0], ['hood', 0.3, 0], ['knit', 0.2, 0]];
  if (n === 'swiss' && !horse && y >= 1291) return y < 1420 ? [['kettle+coif', 0.3, 1], ['kettle+arming', 0.2, 0], ['hood', 0.3, 0], ['bare', 0.2, 0]] : [['sallet', 0.35, 1], ['kettle+arming', 0.15, 1], ['knit', 0.3, 0], ['bare', 0.2, 0]];
  if (y < 1000) return horse ? [['spangen', 0.7, 1], ['nasal', 0.3, 1]] : shot ? [['bare', 0.7, 0], ['knit', 0.3, 0]] : [['spangen', 0.3, 1], ['nasal', 0.2, 0], ['bare', 0.4, 0], ['knit', 0.1, 0]];
  if (y < 1100) return horse ? [['nasal+coif', 1, 1]] : shot ? [['bare', 0.6, 0], ['nasal', 0.2, 0], ['knit', 0.2, 0]] : [['nasal', 0.3, 1], ['nasal+coif', 0.15, 1], ['nasal', 0.2, 0], ['bare', 0.35, 0]];
  if (y < 1200) return horse ? [['nasal+coif', 0.9, 1], ['coif', 0.1, 1]] : shot ? [['bare', 0.4, 0], ['hood', 0.4, 0], ['nasal', 0.2, 0]] : [['nasal+coif', 0.4, 1], ['coif', 0.1, 1], ['nasal', 0.2, 0], ['arming', 0.15, 0], ['bare', 0.15, 0]];
  if (y < 1340) return horse ? [['helm', 0.8, 1], ['coif', 0.2, 1]] : shot ? [['kettle+arming', 0.4, 0], ['hood', 0.4, 0], ['arming', 0.2, 0]] : foot1200(n === 'teutonic' || n === 'crusader');
  if (y < 1420) return horse ? [['closed', 0.7, 1], ['open', 0.3, 1]] : shot ? [['kettle+arming', 0.3, 0], ['hood', 0.35, 0], ['open', 0.2, 0], ['bare', 0.15, 0]] : [['open', 0.7, 1], ['closed', 0.3, 1]];
  return horse ? [['sallet+bevor', 1, 1]] : shot ? [['sallet', 0.35, 0], ['kettle+arming', 0.15, 0], ['hood', 0.3, 0], ['knit', 0.2, 0]] : [['sallet', 0.45, 1], ['kettle+arming', 0.25, 1], ['hood', 0.15, 0], ['knit', 0.15, 0]];
}
/** 1500-1699. Pikemen in half armour and helmet, the shot in hats and caps; barettes until about 1540, the combed morion after it. */
function pikeAndShot(n, y, k) {
  const horse = k === 'cav';
  if (n === 'russia') return horse ? [['conic+nape', 0.5, 1], ['furhat', 0.5, 0]] : [['furhat', 1, 0]];
  if (n === 'poland') return horse ? (y < 1570 ? [['conic+nape', 0.4, 1], ['kalpak', 0.6, 1]] : [['pot', 0.75, 1], ['kalpak', 0.25, 1]]) : y < 1570 ? [['sallet', 0.35, 1], ['pill', 0.4, 0], ['knit', 0.25, 0]] : [['pill', 0.75, 0], ['kalpak', 0.25, 0]];
  if (n === 'hungary') return horse ? (y < 1540 ? [['sallet+bevor', 0.4, 1], ['burgo', 0.2, 1], ['kalpak', 0.4, 0]] : [['pot', 0.5, 1], ['kalpak', 0.5, 0]]) : y < 1540 ? [['sallet', 0.35, 1], ['barett', 0.15, 0], ['pill', 0.5, 0]] : [['pill', 0.6, 0], ['kalpak', 0.4, 0]];
  if (y < 1540) {
    if (horse) return y < 1530 ? [['sallet+bevor', 1, 1]] : [['burgo', 1, 1]];
    if (n === 'britain') return [['sallet', 0.5, 1], ['knit', 0.3, 0], ['barett', 0.2, 0]];
    if (n === 'scotland') return [['sallet', 0.5, 1], ['knit', 0.5, 0]];
    if (n === 'crusader') return [['sallet', 1, 1]];
    return [['sallet', 0.3, 1, 6], ['barett', 0.15, 1, 6], ['barett+ostrich', 0.15, 1, 6], ['barett', 0.25, 0, 6], ['barett+ostrich', 0.15, 0, 6], ['barett', 0.6, 0, 7], ['barett+ostrich', 0.4, 0, 7]];
  }
  if (y < 1600) {
    if (horse) return [['burgo', 1, 1]];
    if (n === 'crusader') return [['morion', 0.6, 1], ['burgo', 0.4, 1]];
    if (n === 'britain' && y < 1560) return [['morion', 0.3, 1], ['sallet', 0.2, 1], ['knit', 0.5, 0]];
    return [['morion', 0.45, 1, 6], ['burgo', 0.3, 1, 6], ['cabas', 0.25, 1, 6], ['morion', 0.5, 0, 7], ['slouch+hatband', 0.3, 0, 7], ['knit', 0.2, 0, 7]];
  }
  const hats = [['slouch+hatband', 0.38, 0, 7], ['slouch+hatband+plume', 0.12, 0, 7], ['cock+hatband', 0.25, 0, 7], ['cock+hatband+plume', 0.1, 0, 7], ['knit', 0.15, 0, 7]];
  if (y < 1650) return horse ? (y < 1620 ? [['burgo', 0.7, 1], ['pot', 0.3, 1]] : [['pot', 0.55, 1], ['cock+hatband', 0.25, 1], ['cock+hatband+plume', 0.2, 1]]) : [['cabas', 0.75, 1, 6], ['morion', 0.25, 1, 6], ...hats];
  if (horse) return y < 1690 ? [['pot', 0.4, 1], ['cock+hatband', 0.35, 0], ['cock+hatband+plume', 0.25, 0]] : [['cock+hatband', 0.7, 0], ['cock+hatband+plume', 0.3, 0]];
  const late = (on) => [['cock+hatband', 0.45, 0, on], ['cock+hatband+plume', 0.1, 0, on], ['slouch+hatband', 0.45, 0, on]];
  return [...(y < 1670 ? [['cabas', 0.6, 1, 6], ['slouch+hatband', 0.4, 0, 6]] : late(6)), ...late(7)];
}
function rows(n, y, k, names) {
  const horse = k === 'cav', shot = k === 'arch';
  if (n === 'rome') {
    if (y < 260) return shot ? [['conic', 0.7, 1], ['galea', 0.3, 1]] : [['galea+focale', 1, 1]];
    if (y < 290) return shot ? [['conic', 0.5, 0], ['pill', 0.5, 0]] : horse ? [['galea', 1, 1]] : [['galea+focale', 0.7, 1], ['galea', 0.3, 0]];
    return shot ? [['pill', 0.5, 0], ['ridge', 0.2, 0], ['bare', 0.3, 0]] : horse ? [['ridge', 1, 1]] : [['ridge', 0.6, 1], ['ridge', 0.25, 0], ['pill', 0.15, 0]];
  }
  if (n === 'byzantine' || n === 'georgia') {
    if (y < 900) return horse ? [['spangen+nape', 1, 1]] : shot ? [['pill', 0.4, 0], ['spangen', 0.25, 0], ['bare', 0.35, 0]] : [['spangen', 0.35, 1], ['ridge', 0.15, 1], ['pill', 0.3, 0], ['bare', 0.2, 0]];
    if (y < 1200) return horse ? [['spangen+nape', 1, 1]] : shot ? [['wound', 0.7, 0], ['bare', 0.3, 0]] : [['spangen+nape', 0.35, 1], ['spangen', 0.15, 0], ['wound', 0.5, 0]];
    if (y < 1350) return horse ? [['conic+nape', 0.6, 1], ['kettle+coif', 0.4, 1]] : shot ? [['pill', 0.4, 0], ['hood', 0.3, 0], ['bare', 0.3, 0]] : [['kettle+coif', 0.3, 1], ['conic+nape', 0.15, 1], ['hood', 0.3, 0], ['pill', 0.25, 0]];
    return horse ? [['conic+nape', 0.5, 1], ['kettle+coif', 0.5, 1]] : shot ? [['kettle+arming', 0.3, 0], ['hood', 0.35, 0], ['pill', 0.35, 0]] : [['kettle+coif', 0.35, 1], ['kettle+arming', 0.2, 0], ['hood', 0.2, 0], ['pill', 0.25, 0]];
  }
  if (n === 'ottoman') return y >= 1330 ? null : horse ? [['turbanhelm', 0.35, 1], ['takke', 0.35, 0], ['turban', 0.3, 0]] : [['takke', 0.5, 0], ['turban', 0.5, 0]];
  if (n === 'persian' && y < 651) return horse ? [['spangen+nape', 1, 1]] : shot ? [['takke', 0.8, 0], ['spangen', 0.2, 0]] : [['spangen', 0.3, 1], ['takke', 0.7, 0]];
  if (n === 'arab' || n === 'persian') {
    const cap = n === 'persian' ? [['takke', 0.3, 0], ['turban', 0.4, 0]] : [['turban', 0.7, 0]];
    if (y < 632) return [['turban', 0.7, 0], ['bare', 0.3, 0]];
    return y >= 1500 || shot ? cap : horse ? [['turbanhelm', 0.75, 1], ['turban', 0.25, 0]] : [['turbanhelm', 0.32, 1], ...cap];
  }
  if (n === 'steppe' || (n === 'hungary' && y < 1000)) return shot || y >= 1500 ? [['furhat', 1, 0]] : [['wolf', horse ? 0.45 : 0.35, 1], ['furhat', horse ? 0.55 : 0.65, 0]];
  if (y >= 1500) return pikeAndShot(n, y, k);
  if (['viking', 'saxon', 'germanic', 'denmark'].includes(n) && y < 1100) {
    if (/munster/.test(names)) return [['bare', 0.85, 0], ['knit', 0.15, 0]];
    if (y < 800) return horse ? [['spangen', 0.6, 1], ['bare', 0.4, 0]] : shot ? [['bare', 0.8, 0], ['knit', 0.2, 0]] : [['spangen', 0.25, 1], ['bare', 0.6, 0], ['knit', 0.15, 0]];
    return horse ? [['nasal', 0.8, 1], ['bare', 0.2, 0]] : shot ? [['bare', 0.6, 0], ['knit', 0.2, 0], ['nasal', 0.2, 0]] : y < 1040 ? [['nasal', 0.35, 1], ['nasal', 0.2, 0], ['bare', 0.35, 0], ['knit', 0.1, 0]] : [['nasal', 0.2, 1], ['nasal+coif', 0.15, 1], ['nasal', 0.2, 0], ['bare', 0.35, 0], ['knit', 0.1, 0]];
  }
  if (n === 'russia') return horse ? [['conic+nape', 0.85, 1], ['furhat', 0.15, 0]] : shot ? [['furhat', 0.7, 0], ['conic', 0.3, 0]] : [['conic+nape', 0.4, 1], ['furhat', 0.6, 0]];
  return west(n, y, k, names);
}

/** Colours of a side's helmets and trimmings. */
function paletteOf({ nation: n, year: y, kit }) {
  const gilt = n === 'russia' || n === 'byzantine' || n === 'georgia' || n === 'persian' || (n === 'rome' && y >= 290), dark = ['viking', 'saxon', 'germanic', 'denmark', 'steppe'].includes(n) || y >= 1600, plain = C('#6e5c48');
  return {
    metal: dark ? IRON : STEEL, band: gilt ? GILT : dark ? C('#5a5e63') : C('#7d8289'), bandMat: gilt ? M.brass : steel, scarf: C('#9a3a2c'), turban: kit.head === 'turban' && kit.headCol ? kit.headCol : WHITE,
    ribbon: kit.cuffs || kit.belts && kit.belts[0] > 0.3 ? kit.cuffs || kit.belts : C('#8a6a3a'), feather: n === 'sweden' ? C('#d8c24a') : WHITE, plain, cap: n === 'poland' ? C('#7a2a24') : plain, collar: LEATHER,
  };
}

const BITS = [8, 9, 10, 11, 12, 13, 16, 17, 18, 19, 20, 21];
export const ARMOURED = 14, UNARMOURED = 15, TRIMMED = 3;
/**
 * The men of a figure: { men: [{ units, w, a, on, mask, cover }], opt: { unit: option bit }, mixed, armoured }, or null where all
 * are dressed alike by other means (the janissaries). cover: 1 a beard is partly hidden, 2 the whole face.
 */
export function menFor(spec) {
  const { nation, year, kind, kit, head } = spec;
  if (year >= 1700) return null;
  const own = kit.outfit ? kit.outfit.men : null; if (kit.outfit && !own) return null;
  let list = own || rows(nation, year, kind === 'crew' ? 'inf' : kind, kit.names || '');
  if (!list) return null;
  const armour = head.armour || null;
  if (kind === 'crew') { list = list.filter((r) => !r[2]); if (!list.length) list = year < 1500 ? [['arming', 0.4, 0], ['hood', 0.6, 0]] : [['knit', 1, 0]]; }
  else if (!armour && list.some((r) => !r[2])) list = list.filter((r) => !r[2]);
  const neck = (u, a) => !a || armour === 'segmentata' || armour === 'plate' || u.some((k) => COVERS.includes(k) || k === 'bevor' || k === 'focale') ? [] : armour === 'breast' ? (year < 1540 ? ['standard'] : []) : ['collar'];
  const men = list.map(([hat, w, a, on = 0]) => { const u = hat.split('+').flatMap((k) => SAME[k] || [k]), arm = a && armour ? 1 : 0; return { units: [...u, ...neck(u, arm)], w, a: arm, on }; });
  const all = [...new Set(men.flatMap((m) => m.units))], opt = {};
  let bit = 0; for (const k of all) opt[k] = men.every((m) => m.units.includes(k)) ? 0 : BITS[bit++];
  if (bit > BITS.length) throw new Error(`too many kinds of headgear: ${nation} ${year} ${kind}`);
  const some = men.some((m) => m.a), mixed = some && men.some((m) => !m.a);
  for (const m of men) {
    m.mask = m.units.reduce((s, k) => (opt[k] ? s | (1 << opt[k]) : s), m.a ? 1 << ARMOURED : 1 << UNARMOURED);
    m.cover = m.units.includes('great') || m.units.includes('visor') ? 2 : m.units.some((k) => BEARD[k]) ? 1 : 0;
  }
  return { men, opt, mixed, armoured: some, colours: paletteOf(spec) };
}
/** This man's things: which of the men he is, given a random number and his weapon set. */
export function pickMan(men, r, on = 0) {
  let can = men.men.filter((m) => !m.on || !on || m.on === on); if (!can.length) can = men.men;
  let q = r * can.reduce((s, m) => s + m.w, 0); for (const m of can) { q -= m.w; if (q <= 0) return m; }
  return can[can.length - 1];
}
/** Whether a beard shows as it is on some of the men, and (clip) what is left of it under mail and cheek plates. */
export function beardsOf(men) {
  const hid = [...new Set(men.men.filter((m) => m.cover === 1).flatMap((m) => m.units))].map((k) => BEARD[k]).filter(Boolean);
  const deep = (x, y, z) => { const a = Math.abs(Math.atan2(x, z - 0.027)), h = y - 0.95; return Math.max(...hid.map((f) => f(a, h))); };
  // towards the edge it is pressed flat, and under it there is none
  const flat = (p) => { const d = deep(...p), t = Math.max(0, Math.min(1, (d + 0.011) / 0.013)), k = t * t * (3 - 2 * t) * 0.013, r = Math.hypot(p[0], p[2] - 0.012) || 1; return k ? [p[0] - (p[0] / r) * k, p[1], p[2] - ((p[2] - 0.012) / r) * k] : p; };
  return { full: men.men.some((m) => m.cover === 0), face: men.men.some((m) => m.cover < 2), clip: hid.length ? (x, y, z) => deep(x, y, z) > 0.005 : null, flat };
}
/** Puts on whatever the men of this figure wear on their heads; false if that is not for this file. */
export function oldHat(b, spec) {
  if (!spec.men) return false;
  const low = spec.year >= 1655 ? ([x, y, z]) => [x, y > 0.966 ? 0.966 + (y - 0.966) * 0.7 : y, z] : null; // crowns came down after the middle of the century
  for (const [k, opt] of Object.entries(spec.men.opt)) for (const [name, c, mat, { near = false, ...o } = {}] of UNITS[k](spec.men.colours)) if (!near || b.lod < 2) b.part(name, { tag: { worn: true }, col: c, mat, opt, move: name === 'm_cock' ? low : null, ...(b.lod === 0 ? SEAT[name] : null), ...o });
  return true;
}
