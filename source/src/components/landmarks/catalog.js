// Which building stands at a place in a given year: named monuments first, then the usual great church,
// mosque or castle of the region and century. Returns a function that builds it with a Mason, or null
// where the label names something other than a town (a camp, a beach, a road).
import { Mason, M } from './mason.js';
import * as K from './monuments.js';
import * as C from './cities.js';
import * as A from './arabia.js';
import * as LR from './lateRoman.js';

const TILED = { roof: '#7f4e3c', roofMat: M.tile };
const NOTHING = /\bcamp\b|^from\b|^to(ward|wards)?\b|dykes|^(utah|omaha|gold|juno|sword)$|\b(cove|bay|cape|cap|airfield|wells|ford|road|gorge|island|hill|bridges|horizon|quarter)\b|\bposts? of\b|cauldron|knightsbridge|blackbirds|persians|busta|aqqaqir|medauuar|milestone|ruins of|kamiesch|inkerman|embabeh/i;

/** Gothic great churches: length, vault, towers, spires. */
const cath = (o) => (k) => K.cathedral(k, o);
const crag = (o, h, r) => C.onRock((k) => K.castle(k, o), h, r);
const broken = (build, base, amp) => (k) => { build(k); k.cut((x, z) => base + amp * Math.sin(x * 0.7 + 1) * Math.cos(z * 0.31)); };
const farm = (kind) => (k) => C.farm(k, kind);
const camp = (o) => (k) => C.wagonRing(k, o);
/** Strongholds and field works that had a building of their own; other forts keep the plain earthwork. */
const FORTS = [
  [/hougoumont/, () => farm('hougoumont')], [/haye sainte/, () => farm('haye')],
  [/^verdun$/, () => (k) => K.basilica(k, { L: 90, w: 14, h: 22, towers: 2, th: 46, roof: '#565c62', roofMat: M.lead, cap: 'flat' })],
  [/^stalingrad/, () => C.stalingrad], [/^berlin/, () => C.reichstag], [/^kursk/, () => (k) => K.russian(k, { w: 22, d: 30, h: 20, r: 4.4, col: '#c9b990' })],
  [/^caen/, () => cath({ L: 110, w: 12, h: 24, towers: 50, spires: 32, fleche: 0, col: '#cdbf9f' })],
  [/^metz/, () => cath({ L: 123, w: 14.6, h: 41, towers: 58, spires: 0, fleche: 30, col: '#c9ac70' })],
  [/stirling/, () => crag({ w: 64, d: 46, h: 10, tr: 4.5, th: 16, keep: [12, 20, 10, 6], ranges: 8, chapel: true, col: '#a0968a' }, 34, 50)],
  [/^ankara/, () => crag({ w: 70, d: 46, h: 12, tr: 4.5, th: 17, towers: 'square', mid: true, keep: null, ranges: 0, gate: 'square', col: '#b3a184' }, 34, 52)],
  [/^nördlingen/, () => (k) => C.hallChurch(k, { L: 92, w: 24, h: 19, roofH: 20, tw: 13, th: 64, top: 26, cap: 'lantern' })],
  [/^königgrätz/, () => (k) => C.belfry(k, { h: 72, w: 12, cap: 'baroque', hall: null, col: '#cfc3a6' })],
  [/^vienna/, (y) => (k) => K.stStephens(k, y)], [/^rocroi/, () => (k) => K.parishChurch(k)], [/^augsburg/, () => (k) => K.basilica(k, { L: 62, w: 12, h: 15, towers: 2, th: 30 })],
  [/^narva/, () => (k) => K.castle(k, { w: 62, d: 54, h: 12, towers: 'square', tr: 5, th: 17, keep: [11, 50, -20, 16], ranges: 9, roofs: true, col: '#b9ae98' })],
  [/^belgrade/, () => (k) => K.castle(k, { w: 74, d: 66, h: 14, towers: 'square', tr: 5.5, th: 22, keep: [15, 32, 12, 8], ranges: 10, roofs: true, mid: true })],
  [/^nicopolis|navarino|castle & priory|^sedan|^pavia/, (y) => (k) => K.castle(k, { w: 66, d: 58, h: 13, tr: 5.5, th: 20, keep: y < 1450 ? [13, 28, 6, 6] : null, brick: y === 1525, col: y === 1525 ? '#b07a60' : '#bfb196' })],
  [/tower of david/, () => (k) => K.castle(k, { w: 74, d: 40, h: 12, towers: 'square', tr: 7, th: 20, keep: null, gate: 'square', ranges: 0, col: '#cbb68c' })],
  [/st nicholas/, (y) => (k) => C.seaTower(k, { wall: y > 1481 })], [/accursed|king hugh/, () => (k) => C.seaTower(k, { r: 9, h: 20, wall: false })],
  [/templar/, () => (k) => K.castle(k, { w: 66, d: 56, h: 17, towers: 'square', tr: 8, th: 28, keep: null, ranges: 11, gate: 'square', col: '#cbb68c' })],
  [/st angelo/, () => K.stAngelo],
  [/qudays/, () => (k) => A.mudFort(k)],
  [/fortress of babylon/, () => (k) => K.castle(k, { w: 110, d: 84, h: 13, towers: 'round', tr: 7, th: 16, keep: null, ranges: 0, mid: true, col: '#b9977a' })],
  [/^na’im|^al-sa’b|^al-shiqq|^al-qamus|^al-watih/, () => A.oasisFort], [/qurayza/, () => A.clanQuarter],
  [/camp of husayn/, () => camp({ n: 0, tents: 12 })],
  [/carroccio/, () => C.carroccio],
  [/wagon|laager/, (y) => camp({ tents: y < 1000 ? 10 : 14 })],
  [/\bcamp\b|danish base/, () => camp({ n: 0, tents: 26 })],
];
const NAMED = [
  // Arabia and the first garrison towns, before the great mosques
  [/^mecca/, (y) => (y < 700 ? A.kaaba : null)], [/^medina|^ta’if/, (y) => (y < 700 ? A.clanQuarter : null)], [/^basra|^kufa/, (y) => (y < 680 ? A.garrisonCourt : null)], [/khurayba|^aqraba|quss al-natif|^mu’tah|^musharif/, () => A.towerHouse],
  // Second round: towns that had been given the usual church, mosque or castle of their region.
  [/kharkov/, (y) => (y >= 1928 ? C.derzhprom : null)],
  [/^papelotte|^sokolnitz|^gheluvelt/, () => farm('farm')], [/belle alliance/, () => farm('inn')],
  [/^dunkirk/, () => (k) => C.belfry(k, { h: 58, w: 11, brick: true, col: '#b99c7c', hall: null })],
  [/^calais/, (y) => (y > 1925 ? (k) => C.belfry(k, { h: 75, w: 11, brick: true, col: '#a8644c', cap: 'baroque', hall: [66, 16, 20] }) : null)],
  [/^lille/, (y) => (y > 1931 ? (k) => C.belfry(k, { h: 104, w: 13, brick: true, col: '#a8644c', cap: 'deco', hall: [80, 20, 18] }) : null)],
  [/^mons\b/, (y) => (y > 1672 ? (k) => C.belfry(k, { h: 87, w: 11, cap: 'baroque', hall: null, col: '#a89c86' }) : null)],
  [/^saint-lô/, () => broken((k) => K.cathedral(k, { L: 78, w: 11, h: 20, towers: 34, spires: 26, fleche: 0 }), 16, 11)],
  [/^arnhem/, () => (k) => C.hallChurch(k, { L: 84, w: 26, h: 20, roofH: 18, tw: 14, th: 72, top: 21, roof: '#565c62', roofMat: M.lead })],
  [/^nijmegen/, () => broken((k) => C.hallChurch(k, { L: 78, w: 28, h: 18, roofH: 16, tw: 14, th: 60, top: 26, brick: true, col: '#ab7b62' }), 34, 6)], // tower brought down by the bombing of February 1944
  [/^leipzig/, () => (k) => C.hallChurch(k, { L: 76, w: 25, h: 18, roofH: 23, tw: 10, th: 48, top: 20, side: 1, cap: 'pear', col: '#cfc3a6' })],
  [/^jena/, () => (k) => C.hallChurch(k, { L: 62, w: 24, h: 17, roofH: 18, tw: 12, th: 52, top: 23, side: 1, cap: 'pear' })],
  [/la rochelle/, () => C.harbourTowers],
  [/^dinant/, () => C.onRock((k) => K.castle(k, { w: 76, d: 34, h: 10, tr: 4, th: 11, keep: null, ranges: 7, col: '#9d9484' }), 42, 50)],
  [/neidenburg/, () => (k) => C.orderCastle(k, { L: 56, D: 38, th: 34 })], [/allenstein/, () => (k) => C.orderCastle(k)],
  [/^łęczyca/, () => (k) => C.orderCastle(k, { L: 50, D: 52, th: 36 })],
  [/^lutsk/, () => (k) => K.castle(k, { w: 72, d: 60, h: 11, towers: 'square', tr: 6, th: 26, keep: null, ranges: 0, brick: true, col: '#b07a60', roofs: true, gate: 'square' })],
  [/^tula/, () => (k) => { K.castle(k, { w: 96, d: 72, h: 11, tr: 5, th: 15, keep: null, ranges: 0, brick: true, col: '#b07060', roofs: true, mid: true }); k.at(8, 0, 6, 0, () => K.russian(k, { w: 20, d: 26, h: 18, r: 3.6, col: '#a4604c', gold: false })); }],
  [/^lemberg/, () => (k) => C.belfry(k, { h: 65, w: 11, col: '#cfc3a6', cap: 'gothic', hall: [60, 17, 40] })],
  [/^drogheda/, () => (k) => C.laurenceGate(k)],
  [/^erzurum/, () => C.twinMinaret],
  [/^kars\b/, () => crag({ w: 74, d: 40, h: 11, tr: 4.5, th: 15, keep: null, ranges: 0, mid: true, col: '#8d8478' }, 36, 52)],
  [/^benevento/, () => (k) => C.triumphalArch(k)],
  [/^teruel/, () => C.mudejar],
  [/^palermo/, (y) => (y > 1185 ? C.palermo : null)],
  [/^messina/, (y) => (y >= 1933 ? (k) => K.basilica(k, { L: 92, w: 14, h: 22, towers: 1, th: 48, cap: 'spire', col: '#cdb98f' }) : null)],
  [/^catania/, () => (k) => K.domedChurch(k, { w: 40, h: 24, r: 8, rise: 14, roof: '#7f8780', col: '#cfc6b2', bells: 2 })],
  [/marignano|melegnano/, () => (k) => K.castle(k, { w: 64, d: 56, h: 14, towers: 'square', tr: 6, th: 21, keep: null, ranges: 11, brick: true, col: '#b07a60', roofs: true, gate: 'square' })],
  [/^benghazi/, (y) => (y >= 1929 ? C.benghazi : null)],
  [/^cairo/, (y) => (y >= 1363 ? C.sultanHasan : null)],
  [/^warsaw|old town/, (y) => (y >= 1644 && y < 1944 ? C.royalCastle : null)],
  [/^moscow/, (y) => (y >= 1937 ? C.redSquare : null)],
  [/hagia sophia|^constantinople/, (y) => (y >= 537 ? (k) => K.hagiaSophia(k, y) : (k) => K.basilica(k, { L: 70, porch: true }))],
  [/blachernae/, (y) => (y >= 1081 ? K.blachernae : (k) => K.basilica(k, { L: 48, porch: true, towers: 0 }))],
  [/temple mount/, (y) => (y < 691 ? LR.templeMountRuins : (k) => K.domeOfRock(k, y))],
  [/^damascus/, (y) => (y >= 391 && y < 706 ? LR.damascusCathedral : null)],
  [/^jerusalem/, (y) => (y < 326 ? null : y < 691 ? LR.holySepulchre637 : (k) => K.domeOfRock(k, y))],
  [/st stephen/, (y) => (k) => K.stStephens(k, y)],
  [/kärntnertor/, () => (k) => K.castle(k, { w: 26, d: 16, h: 10, tr: 4, th: 17, keep: [11, 28, 0, 2], ranges: 0, roofs: true })],
  [/grand master/, () => (k) => K.castle(k, { w: 78, d: 72, h: 17, towers: 'square', tr: 6, th: 23, keep: null, ranges: 11, col: '#c4ab78', chapel: true })],
  [/^rhodes/, () => (k) => K.castle(k, { w: 78, d: 72, h: 17, towers: 'square', tr: 6, th: 23, keep: null, ranges: 11, col: '#c4ab78', chapel: true })],
  [/^paris/, () => cath({ L: 128, w: 13, h: 34, towers: 69, fleche: 44 })],
  [/^reims/, (y) => cath({ L: 149, w: 14.6, h: 38, towers: 81, fleche: y >= 1914 ? 0 : 18 })],
  [/^amiens/, () => cath({ L: 145, w: 14.6, h: 42, towers: 66, fleche: 50 })],
  [/saint-quentin/, () => cath({ L: 120, w: 14, h: 34, towers: 0, fleche: 0 })],
  [/fleury|beaumont-hamel|thiepval|fricourt|montauban|pozières|flers|passchendaele|^cassino/, () => (k) => { K.parishChurch(k); k.cut((x, z) => (z < -10 ? 11 : 3) + 5 * Math.abs(Math.sin(x * 0.9 + 1) * Math.sin(z * 0.43))); }], // shelled to ruins
  [/sevastopol/, () => (k) => K.russian(k, { w: 18, d: 24, h: 16, r: 3.4, col: '#d9d0b4', gold: false })],
  [/bourliouk/, () => (k) => K.mosque(k, { r: 5, court: false, mh: 22 })],
  [/suomussalmi/, () => (k) => K.parishChurch(k, { plaster: true, col: '#c9b27a', gothic: false })],
  [/longwy|neufchâteau|virton/, () => (k) => K.parishChurch(k)],
  [/^ypres/, (y) => (y < 1915 ? K.clothHall : (k) => { K.clothHall(k); k.cut((x, z) => (Math.abs(x) < 7 ? 34 : 5 + 7 * Math.abs(Math.sin(x * 0.23) * Math.sin(x * 0.071 + z)))); })],
  [/^arras/, (y) => (y < 1915 ? K.clothHall : (k) => { K.clothHall(k); k.cut((x) => (Math.abs(x) < 7 ? 26 : 4 + 6 * Math.abs(Math.sin(x * 0.19)))); })],
  [/dresden/, () => (k) => K.domedChurch(k, { w: 40, h: 26, r: 12, rise: 20, roof: '#b9ab90', col: '#b3a07c', bells: 4 })],
  [/leningrad/, () => (k) => K.domedChurch(k, { w: 72, h: 30, r: 13, rise: 16, gilt: true, col: '#a39d94' })],
  [/kronstadt/, () => (k) => K.domedChurch(k, { w: 50, h: 22, r: 13, rise: 12, gilt: true, col: '#cdb98d', S: M.plaster })],
  [/^moscow/, () => (k) => K.russian(k, { w: 24, d: 32, h: 26, r: 4.6 })],
  [/minsk|vitebsk|orsha|mogilev|bobruisk|smolensk/, () => (k) => K.russian(k, { col: '#d5d3c6', gold: false })],
  [/^warsaw|old town/, () => K.brickChurch],
  [/lepanto|naupaktos|preveza/, () => (k) => K.castle(k, { w: 50, d: 40, h: 11, tr: 4.4, th: 15, keep: [10, 20, 6, 4] })],
  [/^cairo/, (y) => (y > 969 ? (k) => K.mosque(k, { r: 10.5, minarets: 2, mh: 68, court: true, col: '#cdb68a', dome: '#b8a67f' }) : null)],
  [/baghdad/, () => (k) => K.palace(k)],
  [/karkh/, () => (k) => K.hypostyle(k, { col: '#c39a68' })],
  [/edirne|adrianople/, (y) => (y >= 1575 ? (k) => K.mosque(k, { r: 15.6, minarets: 4, mh: 71 }) : (k) => K.mosque(k, { r: 12, minarets: 2, mh: 60 }))],
  [/^acre/, (y) => (y > 1781 ? (k) => K.mosque(k, { r: 7, minarets: 1, mh: 38 }) : (k) => K.castle(k, { w: 70, d: 60, h: 15, towers: 'square', tr: 7, th: 24, keep: null, ranges: 12, gate: 'square', col: '#cbb68c' }))],
  [/mdina/, () => (k) => K.basilica(k, { L: 50, col: '#d3bd8d', cap: 'spire' })],
  [/^durham/, () => cath({ L: 128, w: 12, h: 24, towers: 44, spires: 0, fleche: 0, col: '#a89470' })],
  [/salamanca/, () => cath({ L: 104, w: 14, h: 38, towers: 60, fleche: 0, col: '#c9a873', ...TILED })],
  [/pliska/, () => (k) => K.castle(k, { w: 74, d: 60, h: 10, towers: 'round', tr: 4, th: 14, keep: null, ranges: 0, mid: true })],
  [/qadisiyyah|nahavand/, () => (k) => A.mudFort(k, { w: 64, h: 10 })],
  [/satala/, () => (k) => K.castle(k, { w: 90, d: 70, h: 9, towers: 'square', tr: 4, th: 13, keep: null, ranges: 7, gate: 'square' })],
  [/dorostolon|varna|tarifa|tiberias|grandson|laupen|murten|nancy|stirling|falkirk|dyrrhachium|anchialos|manzikert|homs|ascalon|muret|legnica|lewes|shrewsbury|balaklava|šlisselburg|shlisselburg|naissus|kars\b|goriz|megiddo|beisan/, (y) => (y >= 370 ? (k) => K.castle(k, { w: 54, d: 48, h: 12, tr: 5, th: 19, keep: y < 1500 ? [13, 29, 4, 6] : null }) : (k) => K.temple(k))],
];

const muslimSouth = (y, lat, lon) => (lat < 37.3 && lon > -10 && lon < 11 && y > 700 && !(lat > 36 && lon < -5)) || (lat < 37.5 && lon >= 11 && lon > 20 && y > 640 && !(lon > 22 && lon < 30 && lat > 34.5));
const ottoman = (y, lat, lon) => (lon > 26 && lon < 48 && lat >= 36 && lat < 41.5 && y > 1300 && !(lon < 28 && lat < 37));

/** label: the place's name; returns (mason) => void, or null for places without a building. */
export function buildingFor(label, year, lat = 50, lon = 10) {
  const L = (label || '').toLowerCase().trim();
  if (!L || NOTHING.test(L)) return null;
  for (const [re, f] of NAMED) if (re.test(L)) { const b = f(year); if (b) return b; }
  if (/mosque/.test(L)) return (k) => K.mosque(k);
  if (/castle|citadel|kremlin|keep|palace|fort\b|fortress/.test(L)) return (k) => K.castle(k);
  if (year >= 226 && year < 652 && lon > 42 && lat > 29.5 && lat < 38) return LR.fireTemple;                 // Sasanian Iraq and Iran
  if (year < 330) return (k) => K.temple(k);                                             // pagan towns: the forum's temple
  if (year < 700 || (year < 1100 && lat < 47)) return lon > 19 ? (k) => K.byzChurch(k, year < 700 ? { corners: 0 } : { corners: 1 }) : (k) => K.basilica(k, { L: 46, porch: true, towers: year > 750 ? 1 : 0 });
  if (muslimSouth(year, lat, lon)) return year > 1550 && lon > 8 ? (k) => K.mosque(k, { r: 7, court: false, mh: 30, col: '#d2c19b', dome: '#d9ccab' }) : (k) => K.hypostyle(k, { w: 46, d: 60, mh: 30 });
  if (ottoman(year, lat, lon) || (year > 1450 && year < 1914 && lat > 40.5 && lat < 43.6 && lon > 22 && lon < 28)) return (k) => K.mosque(k, { r: 7.5, court: false, mh: 34 });
  if (lon > 27 && lat > 47.5 && year > 990) return (k) => K.russian(k, { w: 15, d: 18, h: 13, r: 2.7, col: '#d9d5c8', gold: false });
  if (lat > 40 && lat < 45.6 && lon > 18.5 && lon < 29) return (k) => K.byzChurch(k, { w: 13, d: 20, h: 10, r: 3.2, col: '#b29a80' });
  if (lat < 46.3) return (k) => K.basilica(k, { L: 38, w: 9, h: 13, th: 28, cap: lon < 0 ? 'flat' : 'pyramid' });       // Italy and Iberia
  if (year < 1180) return (k) => K.basilica(k, { L: 34, w: 8, h: 12, th: 22, roof: '#565c62', roofMat: M.lead });
  if (lon > 13.5 && lat > 52 && lon < 25) return (k) => K.parishChurch(k, { col: '#a6654c', style: 'helm', ...TILED });   // Baltic brick
  if (year > 1690 && lon > 9 && lat < 50.6) return (k) => K.parishChurch(k, { plaster: true, col: '#d8cfb6', style: 'onion', gothic: false, ...TILED });
  if (lon > 9) return (k) => K.parishChurch(k, { ...TILED });
  if (lon < -2.5 && lat > 50) return (k) => K.parishChurch(k, { style: 'pyramid', col: '#a79c88' });
  return (k) => K.parishChurch(k);
}

/** The same for a fort of the replay board, or null for a plain earthwork. */
export function fortFor(label, year) { const L = (label || '').toLowerCase().trim(); for (const [re, f] of FORTS) if (re.test(L)) return f(year); return null; }

/** Geometry in metres (detail 1 near, 0 far) of a builder. */
export function buildGeometry(build, detail = 1, scale = 1) { const k = new Mason(detail); build(k); return k.geometry(scale); }

/**
 * For the replay board, where a whole city is a few hands across: the building at a size that reads among
 * the houses. Its foundations are cut short so that nothing hangs below the board.
 */
export function boardLandmark(label, year, lat, lon, fort = false) {
  const b = fort ? fortFor(label, year) : buildingFor(label, year, lat, lon); if (!b) return null;
  const k = new Mason(1); b(k);
  let x = 0, y = 1; const p = k.p; for (let i = 0; i < p.length; i += 3) { x = Math.max(x, Math.abs(p[i]), Math.abs(p[i + 2])); y = Math.max(y, p[i + 1]); if (p[i + 1] < -4) p[i + 1] = -4; }
  const g = k.geometry(Math.min(0.0024, 0.085 / x, 0.125 / y)); g.computeBoundingBox(); return g;
}
export { landmarkMaterial } from './mason.js';
