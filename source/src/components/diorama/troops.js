// The troops of the Ottoman army (from the first janissaries to 1826) and of Constantinople in 1453, each
// with its own dress and arms. No description of the clothes worn on the day of the siege survives: the
// cut of the coats and the folded felt cap follow Gentile Bellini's drawing of a janissary (1479-81), the
// turban helmets and mail those kept in museums (late 15th century), the dyes the broadcloth and local
// wool of the time. Cloth was issued to the janissaries but not in one uniform colour.
// outfit.wear: the garment (figures_wear.py); skirt: its skirts; styles: how he is armed.
import { col } from './soldierBody.js';
import { STYLE } from './soldierRig.js';

const C = col, WHITE = C('#ece6d6'), STEEL = C('#8d9196'), MAIL = C('#6d7177'), GOLD = C('#b98f3a'), LEATHER = C('#4a3424');
const DYES = { // madder, indigo, weld, walnut, over-dyed greens, undyed wool
  issue: ['#8a2a20', '#2b4468', '#7c2f22', '#35533c', '#8f6a2c', '#5d2430'],
  common: ['#6e5a3c', '#7d3a28', '#4a5a4c', '#8a7a58', '#3f4d62', '#5a4030'],
  silk: ['#7e1f2a', '#23456a', '#2f5a44', '#8a6424', '#55264a', '#93402a'],
  city: ['#6b5a40', '#4d5a66', '#7a3b2c', '#8c8062', '#3d4a3a', '#54382c'],
};
const HOSE = { blue: ['#34506f', '#2c4462', '#7a2f22', '#b9ad92'], pale: ['#d8d0ba', '#cfc4a6', '#7a2a20', '#34506f'], red: ['#7a2a20', '#34506f', '#b9ad92', '#5d2430'], plain: ['#b9ad92', '#a89a78', '#6a5a40', '#54483a'], city: ['#4a4034', '#5d2a26', '#3f4d62', '#6a5a40'] };
const KALKAN = { shape: 'targe', col: C('#9c7a48'), rim: GOLD, rings: [C('#8a2a20'), C('#c9a860'), C('#2f5a44')] };
const BOW = { style: STYLE.bow, weapon: 'hornbow' }, GUN = { style: STYLE.musket, weapon: 'handgun' }, SABRE = { style: STYLE.roman, weapon: 'kilij' }, POLE = { style: STYLE.polearm, weapon: 'polearm' }, SPEAR = { style: STYLE.spear, weapon: 'spear' }, XBOW = { style: STYLE.musket, weapon: 'crossbow' };

const ARMS = {
  bow: { styles: [BOW], extras: [['quiver', 'flat'], ['melee', 'kilij'], ['sabreHip']] },
  gun: { styles: [GUN], extras: [['sabreHip'], ['horn']] },
  sabre: { styles: [SABRE], extras: [['sabreHip', 'empty']], shield: KALKAN },
  pole: { styles: [POLE], extras: [['sabreHip']] },
  spear: { styles: [SPEAR], extras: [['sabreHip']], shield: KALKAN },
};
const eastern = (o) => ({ wide: true, boots: { type: 'ankle', col: C('#7a3420') }, ...o });

export const TROOPS = {
  // White felt cap folded down the back, gilt band and spoon-holder; coat closed with loops, its front corners tucked up.
  janissary: (arms = 'bow') => ({ coat: C('#8a2a20'), legs: C('#34506f'), head: 'bork', headCol: WHITE, outfit: eastern({ wear: 'dolama', skirt: 'coattuck', sash: C('#c9b27a'), closure: C('#c7a552'), dyes: DYES.issue, hose: HOSE.blue, face: [0, 0.95], dagger: true, ...ARMS[arms] }) }),
  // The Sultan's bodyguard of archers: taller gilt band and a crest of plumes, silk coat.
  solak: () => ({ coat: C('#7e1f2a'), legs: C('#e2dcc8'), head: 'uskuf', headCol: WHITE, outfit: eastern({ wear: 'dolama', skirt: 'coattuck', silk: true, sash: C('#d9c89a'), closure: GOLD, dyes: DYES.silk, hose: HOSE.pale, face: [0, 0.95], dagger: true, boots: { type: 'ankle', col: C('#a8761f') }, ...ARMS.bow }) }),
  // Levied foot in what they owned: shirt or short coat, small turban or felt cap.
  azab: (arms = 'spear') => ({ coat: C('#7d3a28'), legs: C('#b9ad92'), head: arms === 'bow' ? 'takke' : 'sarik', headCol: arms === 'bow' ? C('#75614a') : WHITE, outfit: eastern({ wear: arms === 'spear' ? 'jack' : 'tunic', skirt: 'plain', hem: 0.36, sash: C('#7a3b2a'), dyes: DYES.common, hose: HOSE.plain, face: [0.45, 0.45], men: arms === 'bow' ? [['takke', 1, 0]] : null, boots: { type: 'ankle', col: C('#4a3022') }, ...ARMS[arms], extras: arms === 'bow' ? [['quiver', 'flat'], ['melee', 'kilij']] : [] }) }),
  // Raiders and volunteers from the Balkans and Anatolia.
  irregular: () => ({ coat: C('#6e5a3c'), legs: C('#5a4a34'), head: 'kalpak', headCol: C('#3a2a1f'), outfit: eastern({ wear: 'tunic', skirt: 'plain', hem: 0.4, sash: C('#54382c'), dyes: DYES.common, hose: HOSE.plain, face: [0.45, 0.45], men: [['kalpak', 0.5, 0], ['furhat', 0.3, 0], ['takke', 0.2, 0]], boots: { type: 'ankle', col: C('#3a281c') }, ...ARMS.sabre }) }),
  // Horsemen, of the household or holding land for their service: turban helmet with mail curtain, mail over a long coat.
  sipahi: (mounted = true) => ({ coat: C('#23456a'), legs: C('#7a2a20'), head: 'migfer', headCol: STEEL, armour: 'mail', armourCol: MAIL, outfit: eastern({ skirt: 'coatskirt', silk: true, sash: C('#b89a5a'), dyes: DYES.silk, hose: HOSE.red, face: [0.5, 0.45], boots: { type: 'boot', col: C('#8a5a1f'), high: 0.24 }, shield: KALKAN, styles: [mounted ? { style: STYLE.lance, weapon: 'lance', opt: 5 } : SABRE], extras: mounted ? [['melee', 'kilij'], ['sabreHip', 'empty']] : [['sabreHip', 'empty']] }) }),
  // Officers and off-duty horsemen about the camp: large turban, long coat hanging to the shin.
  aga: () => ({ coat: C('#2f5a44'), legs: C('#7a2a20'), head: 'kavuk', headCol: WHITE, outfit: eastern({ wear: 'dolama', skirt: 'coatskirt', silk: true, sash: C('#d9c89a'), closure: GOLD, dyes: DYES.silk, hose: HOSE.red, face: [0.85, 0.1], dagger: true, boots: { type: 'boot', col: C('#a8761f'), high: 0.22 }, styles: [SABRE], extras: [['sabreHip', 'empty']] }) }),
  topcu: (tools) => ({ coat: C('#7c2f22'), legs: C('#34506f'), head: 'takke', headCol: C('#8a2a20'), outfit: eastern({ wear: 'dolama', skirt: 'coattuck', sash: C('#c9b27a'), dyes: DYES.issue, hose: HOSE.blue, face: [0.2, 0.75], men: [['takke', 1, 0]], styles: tools, extras: [] }) }),
  // The defenders. Late Byzantine foot: quilted coat or mail, kettle hat, western shield; archers and crossbowmen.
  stratiotes: (arms = 'spear') => ({ coat: C('#7a3b2c'), legs: C('#54483a'), head: 'kettle', headCol: STEEL, armour: arms === 'spear' ? 'mail' : null, armourCol: MAIL, outfit: { wear: 'jack', skirt: 'plain', hem: 0.40, belt: LEATHER, dyes: DYES.city, hose: HOSE.city, face: [0.5, 0.2], men: arms === 'spear' ? [['kettle+coif', 0.5, 1], ['kettle+arming', 0.3, 0], ['pill', 0.2, 0]] : [['kettle+arming', 0.55, 0], ['hood', 0.25, 0], ['pill', 0.2, 0]], boots: { type: 'boot', col: C('#3a281c'), high: 0.2 }, shield: arms === 'spear' ? { shape: 'heater', col: C('#8a2a24'), rim: GOLD, cross: GOLD } : null, styles: [arms === 'spear' ? SPEAR : arms === 'bow' ? { style: STYLE.bow, weapon: 'bow' } : XBOW], extras: arms === 'bow' ? [['quiver'], ['melee', 'falchion']] : [['swordHip']] } }),
  // Giustiniani's Genoese and the Venetians: Italian harness for the men-at-arms, brigandine for the crossbowmen.
  manAtArms: () => ({ coat: C('#4d4a48'), legs: STEEL, head: 'sallet', headCol: STEEL, armour: 'plate', armourCol: STEEL, outfit: { plate: true, men: [['sallet+bevor', 0.6, 1], ['sallet+standard', 0.4, 1]], belt: LEATHER, boots: { type: 'boot', col: STEEL, high: 0.12 }, styles: [POLE], extras: [['swordHip']] } }),
  crossbowman: () => ({ coat: C('#54483a'), legs: C('#5d2a26'), head: 'kettle', headCol: STEEL, armour: 'brig', armourCol: C('#5a1f28'), outfit: { wear: 'coat', skirt: 'short', hem: 0.47, belt: LEATHER, dyes: DYES.city, hose: HOSE.city, face: [0.5, 0.2], men: [['kettle+arming', 0.4, 1], ['sallet', 0.3, 1], ['knit', 0.3, 1]], boots: { type: 'ankle', col: C('#3a281c') }, styles: [XBOW], extras: [['swordHip'], ['quiver']] } }),
  // Citizens and monks under arms.
  citizen: () => ({ coat: C('#6b5a40'), legs: C('#4a4034'), head: 'hood', headCol: C('#5a4a38'), outfit: { wear: 'tunic', skirt: 'plain', hem: 0.36, belt: LEATHER, dyes: DYES.city, hose: HOSE.city, face: [0.5, 0.2], men: [['hood', 0.5, 0], ['pill', 0.3, 0], ['bare', 0.2, 0]], boots: { type: 'ankle', col: C('#3a281c') }, styles: [SPEAR], extras: [], shield: { shape: 'round', col: C('#7a5a34'), rim: LEATHER } } }),
};

/** The Ottoman army as a whole, by arm: what a replay's units wear. */
export function ottomanKit(year) {
  const jan = TROOPS.janissary('bow'), guns = year >= 1500;
  const late = { ...ARMS.gun, styles: [{ style: STYLE.musket, weapon: 'matchlock' }] };
  jan.outfit = { ...jan.outfit, ...(guns ? late : { styles: [{ ...BOW, opt: 6 }, { ...POLE, opt: 7, share: 0.4 }], extras: ARMS.bow.extras }) };
  return { ...jan, by: { inf: jan, arch: guns ? jan : TROOPS.azab('bow'), cav: TROOPS.sipahi(), crew: TROOPS.topcu(TOOLS) } };
}
/**
 * Arab tribesmen of the 7th century: a long shirt of undyed or home-dyed wool or cotton, girded for walking,
 * a cloth wound round the head, sandals. Shields of hide, spears, straight swords carried on a baldric, plain
 * bows. Mail and helmets were costly and passed on or lent: few men had them (the sources count 700 coats
 * of mail among 3,000 Meccans at Uhud), more after the conquests. alt: the other side of a civil war.
 */
export function arabKit(year, alt = false) {
  const late = year >= 640, dyes = alt ? ['#5b4632', '#39465a', '#7d5a30', '#6e3626', '#38332c', '#8a7048'] : ['#ddd3bc', '#cbbd99', '#b9a67c', '#e3dbc8', '#9c8a66', '#c2ad86'];
  const cloth = alt ? C('#4a4338') : C('#e4dccb'), hide = C(alt ? '#5a3a24' : '#80603c'), sandal = { type: 'ankle', col: C('#6b4a30') };
  const base = (o, mail) => ({ coat: C(alt ? '#5b4632' : '#d6cbb0'), legs: C('#cdbf9f'), head: 'turban', headCol: cloth, armour: mail ? 'mail' : null, armourCol: MAIL,
    outfit: { wear: 'tunic', skirt: 'plain', hem: 0.24, wide: true, belt: LEATHER, dyes, hose: ['#cdbf9f', '#b9a67c', '#8c7a5a', '#d9d0ba'], face: [0.72, 0.16], boots: sandal, ...o } });
  const shield = { shape: 'targe', col: hide, rim: LEATHER }, sword = { style: STYLE.roman, weapon: 'sword' };
  const inf = base({ men: [['imama', late ? 0.36 : 0.42, 0], ['shawl', 0.26, 0], ['bare', 0.12, 0], ['conic+nape', late ? 0.26 : 0.18, 1]], shield, styles: [{ ...SPEAR, opt: 6 }, { ...sword, opt: 7, share: 0.38 }], extras: [['swordHip']] }, true);
  const arch = base({ men: [['imama', 0.4, 0], ['shawl', 0.35, 0], ['bare', 0.25, 0]], styles: [{ style: STYLE.bow, weapon: 'bow' }], extras: [['quiver'], ['melee', 'sidearm']] }, false);
  const cav = base({ men: [['imama', late ? 0.25 : 0.35, 0], ['shawl', late ? 0.15 : 0.2, 0], ['conic+nape', late ? 0.6 : 0.45, 1]], shield, styles: [{ style: STYLE.lance, weapon: 'lance', opt: 5 }], extras: [['melee', 'sidearm'], ['swordHip']] }, true);
  return { ...inf, by: { inf, arch, cav, crew: { ...arch, outfit: { ...arch.outfit, styles: TOOLS, extras: [] } } } };
}
export const azabKit = () => { const a = TROOPS.azab('spear'); return { ...a, by: { inf: a, arch: TROOPS.azab('bow'), cav: TROOPS.sipahi(), crew: a } }; };

/** Body, head, arms and gear from an outfit: what figureSpec() returns for the troops above. */
export function outfitSpec(kit0, year, kind, nation, horseArcher) {
  const kit = kit0.by ? kit0.by[kind] || kit0.by.inf : kit0, o = kit.outfit, mounted = kind === 'cav', mail = kit.armour === 'mail';
  const part = { coattuck: ['coattuck', 0.26], coatskirt: ['coatskirt', 0.24], plain: ['skirt', 0.33], short: ['skirtshort', 0.46] }[o.skirt];
  const hem = o.hem || (part ? part[1] : 0);
  const body = {
    coat: kit.coat, legs: kit.legs, collar: null, cuffs: null, boots: o.boots, wide: Boolean(o.wide), wear: o.wear, coatMat: o.silk ? 19 : 0, closure: o.closure || null, sash: o.sash || null, waistBelt: o.belt || null, dagger: Boolean(o.dagger),
    skirt: part ? { part: part[0], own: part[1], hem, col: kit.coat, mat: o.silk ? 19 : 0 } : null, plateLimbs: o.plate ? kit.armourCol : null,
  };
  if (mail) body.skirt.mat = body.coatMat = o.silk ? 19 : 0;
  const styles = horseArcher && mounted ? [{ style: STYLE.sabre, weapon: 'hornbowL' }] : o.styles;
  return { body, head: { ...kit }, styles, shield: kind === 'crew' ? null : o.shield || null, extras: horseArcher && mounted ? [['quiver', 'flat']] : o.extras || [], kit, year, kind, nation, mounted, dyes: o.dyes || null, hose: o.hose, face: o.face };
}

const TOOLS = [{ style: STYLE.pike, weapon: 'rammer', opt: 6 }, { style: STYLE.pike, weapon: 'handspike', opt: 7, share: 0.5 }];
/**
 * A siege's armies by troop, for the ground view: which troops there are, and who stands where.
 * pick(place, r): place = 'main' (before the Sultan's own front), 'wing', 'camp', 'guard', 'crew', 'horse',
 * r: a number 0..1 that is the same for a whole unit.
 */
export function ottomanTroops(year) {
  const early = year < 1500, gun = TROOPS.janissary('gun'); if (!early) gun.outfit = { ...gun.outfit, styles: [{ style: STYLE.musket, weapon: 'matchlock' }] };
  const kits = {
    janBow: TROOPS.janissary('bow'), janGun: gun, janPole: TROOPS.janissary('pole'), solak: TROOPS.solak(), aga: TROOPS.aga(), azab: TROOPS.azab('spear'), azabBow: TROOPS.azab('bow'),
    irregular: TROOPS.irregular(), sipahi: TROOPS.sipahi(false), rider: TROOPS.sipahi(true), topcu: TROOPS.topcu(TOOLS),
  };
  const of = (t, r) => { let s = 0; for (const [k, w] of t) { s += w; if (r < s) return k; } return t[0][0]; };
  const TAB = {
    main: early ? [['janBow', 0.36], ['janPole', 0.26], ['janGun', 0.18], ['sipahi', 0.2]] : [['janGun', 0.6], ['janPole', 0.2], ['sipahi', 0.2]],
    wing: [['azab', 0.36], ['irregular', 0.3], ['azabBow', 0.18], ['sipahi', 0.16]], shot: [['azabBow', 0.7], ['janBow', early ? 0.3 : 0], ['janGun', 1]],
    camp: [['azab', 0.22], ['irregular', 0.22], ['janPole', 0.14], ['janBow', 0.1], ['azabBow', 0.12], ['topcu', 0.06], ['sipahi', 0.08], ['aga', 0.06]],
  };
  return { kits, pick: (place, r) => (place === 'guard' ? (r < 0.72 ? 'solak' : 'janPole') : place === 'crew' ? 'topcu' : place === 'horse' ? 'rider' : of(TAB[place], r)) };
}
/** The defenders of Constantinople in 1453: Giustiniani's men at the stockade, few regulars, citizens along the walls. */
export function defenders1453() {
  const kits = { spear: TROOPS.stratiotes('spear'), bow: TROOPS.stratiotes('bow'), xbow: TROOPS.stratiotes('xbow'), genoese: TROOPS.manAtArms(), genoeseXbow: TROOPS.crossbowman(), citizen: TROOPS.citizen() };
  return { kits, pick: (place, r) => (place === 'breach' ? (r < 0.6 ? 'genoese' : r < 0.8 ? 'genoeseXbow' : 'spear') : place === 'shot' ? (r < 0.4 ? 'bow' : r < 0.75 ? 'xbow' : 'genoeseXbow') : r < 0.42 ? 'spear' : r < 0.88 ? 'citizen' : 'genoese') };
}
