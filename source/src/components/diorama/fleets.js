/**
 * Which ships fought, under which colours. Classes are those of shipyard.js. Where the record names a
 * ship type or flag it is used; where no flag is recorded none is flown.
 * per unit: ships (classes, left to right or van to rear), flag, paint, head (course at anchor, radians
 * from north), fire (a fireship).
 */
const G = 'galley', KD = 'kadirga', L74 = 'ship74', L100 = 'ship100';
const rep = (a, n) => Array.from({ length: n }, (_, i) => (Array.isArray(a) ? a[i % a.length] : a));
// Hull paint of the sailing navies: [side, gun bands, port lids].
const PAINT = {
  oak: ['#5a3d26', '#a87c42', '#7d2a20'], nelson: ['#141210', '#c29a4e', '#141210'], blackWhite: ['#141210', '#d8d3c4', '#141210'],
  french: ['#16130f', '#a8683a', '#7d2a20'], spanish: ['#17130f', '#8f3428', '#7d2a20'], plainBlack: ['#141210', '#231d18', '#7d2a20'],
};
const F = {
  'chrysopolis-324': { fleet: { ships: rep('liburna', 3), flag: 'chirho' } },
  'cap-bon-468': { vfire: { ships: rep('corbita', 3), fire: true }, vfleet: { ships: rep('liburna', 5) }, rfleet: { ships: rep(['dromon', 'liburna'], 5), flag: 'chirho', anchor: true }, rfleet2: { ships: rep('corbita', 4), flag: 'chirho', anchor: true } },
  'constantinople-626': { fleet: { ships: rep('dromon', 3), flag: 'byz' }, slav: { ships: rep('dugout', 6) } },
  'constantinople-717': { drom: { ships: rep('dromon', 3), flag: 'byz', siphon: true }, ufleet: { ships: rep('shalandi', 3), flag: 'white' }, ufleet2: { ships: ['corbita', 'corbita', 'corbita'], flag: 'white' } },
  'achelous-917': { flt: { ships: rep('dromon', 3), flag: 'byz' } },
  'dorostolon-971': { fleet: { ships: rep('dromon', 3), flag: 'byz', siphon: true } },
  'sluys-1340': { eng: { ships: rep('cog', 5), flag: 'england1340' }, eng2: { ships: rep('cog', 3), flag: 'england1340' }, fr1: { ships: rep('cog', 6), flag: 'france' }, fr2: { ships: rep('cog', 5), flag: 'france' }, gen: { ships: rep('galleyMed', 3), flag: 'genoa' } },
  'constantinople-1453': { fleetA: { ships: ['carrack', 'galleyMed', 'carrack'], flag: 'genoa', scale: 0.8 }, ofleet: { ships: rep(KD, 3), flag: 'ottoman', scale: 0.7 } },
  'belgrade-1456': { hflot: { ships: rep('galleyMed', 3), flag: 'hungary' }, ofleet: { ships: rep(KD, 3), flag: 'ottoman' } },
  'rhodes-1480': { ofl: { ships: rep(KD, 3), flag: 'ottoman' } },
  'rhodes-1522': { fleet: { ships: rep(KD, 3), flag: 'ottoman' } },
  'preveza-1538': { barb: { ships: [KD, KD, 'bastarda', KD, KD], flag: 'ottoman' }, doria: { ships: rep(G, 5), flag: 'league' }, galeon: { ships: ['galleon'], flag: 'venice' }, sail: { ships: rep('carrack', 3), flag: 'spain' } },
  'malta-1565': { ofl: { ships: [KD, 'bastarda', KD], flag: 'ottoman' } },
  'lepanto-1571': {
    barb: { ships: rep(G, 5), flag: 'venice' }, don: { ships: [G, G, 'galleyReal', G, G], flag: 'league' }, doria: { ships: rep(G, 5), flag: 'genoa' }, bazan: { ships: rep(G, 3), flag: 'spain' },
    galeass: { ships: rep('galleass', 6), flag: 'venice', gap: 1.3 }, sir: { ships: rep(KD, 5), flag: 'ottoman' }, ali: { ships: [KD, KD, 'bastarda', KD, KD], flag: 'ottomanGreen' }, uluc: { ships: rep(KD, 5), flag: 'ottoman' },
  },
  'la-rochelle-1628': { eng: { ships: rep('galleon', 3), flag: 'redEnsign' } },
  'dunes-1658': { flt: { ships: rep('galleon', 3), flag: 'commonwealth' } },
  'quiberon-bay-1759': { conf: { ships: [L74, L100, L74], flag: 'white', paint: 'oak' }, frear: { ships: rep(L74, 3), flag: 'white', paint: 'oak' }, hawke: { ships: [L74, L100, L74], flag: 'blueEnsign1707', paint: 'oak' }, hawke2: { ships: rep(L74, 3), flag: 'blueEnsign1707', paint: 'oak' } },
  'chesma-1770': { ofleet: { ships: rep(L74, 4), flag: 'ottoman', paint: 'oak', abreast: true, anchor: true }, rfleet: { ships: rep(L74, 3), flag: 'russia', paint: 'oak' }, fire: { ships: rep('ship74', 2), flag: 'russia', paint: 'plainBlack', scale: 0.6, fire: true }, greig: { ships: rep(L74, 3), flag: 'russia', paint: 'oak' } },
  'nile-1798': { fvan: { ships: rep(L74, 3), flag: 'tricolore', paint: 'french', head: -1.15, anchor: true }, orient: { ships: [L74, L100, L74], flag: 'tricolore', paint: 'french', head: -1.15, anchor: true }, frear: { ships: rep(L74, 3), flag: 'tricolore', paint: 'french', head: -1.15, anchor: true }, gol: { ships: rep(L74, 3), flag: 'whiteEnsign1707', paint: 'oak' }, nelson: { ships: rep(L74, 3), flag: 'whiteEnsign1707', paint: 'oak' }, late: { ships: rep(L74, 3), flag: 'whiteEnsign1707', paint: 'oak' } },
  'trafalgar-1805': { van: { ships: rep(L74, 3), flag: 'tricolore', paint: 'french', head: 0 }, cen: { ships: [L74, L74, L100], flag: 'tricolore', paint: 'french', head: 0 }, rear: { ships: [L100, L74, L74], flag: 'spain1785', paint: 'plainBlack', head: 0 }, grav: { ships: rep(L74, 3), flag: 'spain1785', paint: 'spanish', head: 0 }, nel: { ships: [L100, L100, L74], flag: 'whiteEnsign', paint: 'nelson' }, col: { ships: [L100, L74, L74], flag: 'whiteEnsign', paint: 'nelson' } },
  'navarino-1827': { ottC: { ships: rep(L74, 3), flag: 'ottoman1793', paint: 'blackWhite', head: 1.57, anchor: true }, ottW: { ships: rep(L74, 3), flag: 'ottoman1793', paint: 'blackWhite', head: 0.1, anchor: true }, ottE: { ships: rep(L74, 3), flag: 'ottoman1793', paint: 'blackWhite', head: -0.1, anchor: true }, brit: { ships: rep(L74, 3), flag: 'blueEnsign', paint: 'blackWhite' }, fr: { ships: rep(L74, 3), flag: 'white', paint: 'blackWhite' }, rus: { ships: rep(L74, 3), flag: 'russia', paint: 'blackWhite' } },
  'gallipoli-1915': { fleet: { ships: rep('predread', 3), flag: 'whiteEnsign' } },
  'jutland-1916': { beatty: { ships: rep('lion', 3), flag: 'whiteEnsign', scale: 0.56 }, jell: { ships: rep('ironDuke', 4), flag: 'whiteEnsign', scale: 0.56 }, hipper: { ships: rep('derfflinger', 3), flag: 'germany1903', scale: 0.56 }, scheer: { ships: rep('konig', 4), flag: 'germany1903', scale: 0.56 } },
  'dunkirk-1940': { rn: { ships: ['destroyer', 'littleShip', 'destroyer', 'littleShip', 'littleShip'], flag: 'whiteEnsign' } },
  'tobruk-1941': { nav: { ships: rep('destroyer', 3), flag: 'whiteEnsign' } },
  'leningrad-1941': { bf: { ships: ['gangut', 'destroyer'], flag: 'soviet' } },
  'torch-1942': { wtf: { ships: ['cruiser', 'transport'], flag: 'usa', scale: 0.85 }, ctf: { ships: ['transport', 'destroyer'], flag: 'whiteEnsign', scale: 0.85 }, etf: { ships: ['cruiser', 'transport'], flag: 'whiteEnsign', scale: 0.85 } },
  'sicily-1943': { nav: { ships: ['cruiser', 'transport', 'destroyer'], flag: 'whiteEnsign' } },
  'anzio-1944': { nav: { ships: ['cruiser', 'transport', 'destroyer'], flag: 'whiteEnsign' } },
};
const UNFLAGGED = -1;

/** The class a fleet of an unlisted battle would have. */
function classFor(year) { return year < 600 ? 'liburna' : year < 1200 ? 'dromon' : year < 1450 ? 'cog' : year < 1600 ? G : year < 1690 ? 'galleon' : year < 1865 ? L74 : year < 1920 ? 'ironDuke' : 'destroyer'; }

/** The ships of a unit, with how they form up and fight. */
export function fleetOf(battle, un, mobile = false) {
  const d = F[battle.id]?.[un.id] || {}, y = battle.year;
  let ships = d.ships || rep(classFor(y), 3);
  if (mobile && ships.length > 3) ships = ships.filter((_, i) => i % 2 === 0 || ships.length < 5);
  const paint = PAINT[d.paint] || (y >= 1690 && y < 1865 ? PAINT.oak : null);
  return {
    ships, flag: d.flag || null, paint, head: d.head, fire: !!d.fire, siphon: !!d.siphon, anchor: !!d.anchor, scale: d.scale || 1, gap: d.gap || 1,
    line: y >= 1650 && !d.abreast, // line ahead, guns on the broadside; oared and medieval fleets fight bow on, abreast
    weapon: y < 1450 ? 'arrow' : y < 1870 ? 'broadside' : 'shell',
  };
}

/* ---- Flags, drawn on a small atlas: 4 across, 2 down, 256 × 160 each ---- */
const W = 256, H = 160;
const fill = (c, col, x = 0, y = 0, w = W, h = H) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
const cross = (c, col, t, x = 0, y = 0, w = W, h = H) => { fill(c, col, x + w / 2 - t / 2, y, t, h); fill(c, col, x, y + h / 2 - t / 2, w, t); };
const salt = (c, col, t, x = 0, y = 0, w = W, h = H) => { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.strokeStyle = col; c.lineWidth = t; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y + h); c.moveTo(x + w, y); c.lineTo(x, y + h); c.stroke(); c.restore(); };
const star = (c, col, x, y, r, n = 5, q = 0.4) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, R = i % 2 ? r * q : r; c.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); } c.fill(); };
const moon = (c, col, bg, x, y, r) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = bg; c.beginPath(); c.arc(x + r * 0.3, y, r * 0.8, 0, 7); c.fill(); };
const jack = (c, x, y, w, h, old) => { fill(c, '#1f2f63', x, y, w, h); salt(c, '#e8e4da', h * 0.2, x, y, w, h); if (!old) salt(c, '#b3262b', h * 0.07, x, y, w, h); cross(c, '#e8e4da', h * 0.32, x, y, w, h); cross(c, '#b3262b', h * 0.19, x, y, w, h); };
const lily = (c, x, y, s) => { c.fillStyle = '#d9b043'; c.beginPath(); c.ellipse(x, y - s * 0.2, s * 0.22, s * 0.62, 0, 0, 7); c.fill(); for (const e of [-1, 1]) { c.beginPath(); c.ellipse(x + e * s * 0.42, y - s * 0.05, s * 0.17, s * 0.5, e * 0.6, 0, 7); c.fill(); } fill(c, '#d9b043', x - s * 0.5, y + s * 0.24, s, s * 0.16); };
const lion = (c, x, y, s) => { c.fillStyle = '#d9b043'; c.beginPath(); c.ellipse(x, y, s * 0.62, s * 0.24, 0, 0, 7); c.fill(); c.beginPath(); c.arc(x - s * 0.62, y - s * 0.2, s * 0.26, 0, 7); c.fill(); for (const e of [-0.45, -0.15, 0.25, 0.5]) fill(c, '#d9b043', x + e * s, y + s * 0.1, s * 0.12, s * 0.42); c.lineWidth = s * 0.09; c.strokeStyle = '#d9b043'; c.beginPath(); c.moveTo(x + s * 0.55, y); c.quadraticCurveTo(x + s * 0.95, y - s * 0.1, x + s * 0.7, y - s * 0.5); c.stroke(); };
const FLAG = {
  white: (c) => fill(c, '#e9e5da'),
  chirho: (c) => { fill(c, '#8a2430'); c.strokeStyle = '#d9b043'; c.lineWidth = 13; c.beginPath(); c.moveTo(128, 24); c.lineTo(128, 138); c.moveTo(92, 62); c.lineTo(164, 124); c.moveTo(164, 62); c.lineTo(92, 124); c.moveTo(128, 30); c.bezierCurveTo(176, 26, 176, 74, 128, 70); c.stroke(); },
  byz: (c) => { fill(c, '#8f2230'); cross(c, '#d9b043', 20); },
  england1340: (c) => { fill(c, '#a3262b'); fill(c, '#2b3f7d', 0, 0, 128, 80); fill(c, '#2b3f7d', 128, 80, 128, 80); for (const [x, y] of [[0, 0], [128, 80]]) for (const [a, b] of [[28, 22], [64, 22], [100, 22], [46, 56], [82, 56]]) lily(c, x + a, y + b, 20); for (const [x, y] of [[128, 0], [0, 80]]) for (const b of [17, 42, 66]) lion(c, x + 64, y + b, 34); },
  france: (c) => { fill(c, '#2b3f7d'); for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) lily(c, 24 + i * 44 + (j % 2) * 20, 24 + j * 38, 25); },
  genoa: (c) => { fill(c, '#e8e4da'); cross(c, '#b3262b', 34); },
  venice: (c) => { fill(c, '#96222a'); c.strokeStyle = '#d9b043'; c.lineWidth = 6; c.strokeRect(9, 9, W - 18, H - 18); lion(c, 128, 88, 78); c.beginPath(); c.moveTo(118, 78); c.quadraticCurveTo(150, 22, 196, 30); c.quadraticCurveTo(178, 62, 142, 82); c.fill(); },
  league: (c) => { fill(c, '#2c4a86'); c.strokeStyle = '#d9b043'; c.lineWidth = 7; c.strokeRect(8, 8, W - 16, H - 16); fill(c, '#d9b043', 121, 20, 14, 92); fill(c, '#d9b043', 92, 42, 72, 13); fill(c, '#b3262b', 84, 118, 24, 26); fill(c, '#e8e4da', 116, 118, 24, 26); fill(c, '#d9b043', 148, 118, 24, 26); },
  spain: (c) => { fill(c, '#e8e4da'); salt(c, '#a8262b', 20); for (let i = 1; i < 8; i++) for (const y of [(i / 8) * H, H - (i / 8) * H]) star(c, '#a8262b', (i / 8) * W, y, 20, 4, 0.35); },
  hungary: (c) => { for (let i = 0; i < 8; i++) fill(c, i % 2 ? '#e8e4da' : '#a8262b', 0, i * 20, W, 20); },
  ottoman: (c) => { fill(c, '#a3262b'); moon(c, '#d9b043', '#a3262b', 118, 80, 46); },
  ottomanGreen: (c) => { fill(c, '#2f6b47'); c.strokeStyle = '#d9b043'; c.lineWidth = 6; c.strokeRect(9, 9, W - 18, H - 18); moon(c, '#d9b043', '#2f6b47', 118, 80, 40); },
  ottoman1793: (c) => { fill(c, '#b3262b'); moon(c, '#ece8de', '#b3262b', 104, 80, 44); star(c, '#ece8de', 160, 80, 24, 8, 0.5); },
  redEnsign: (c) => { fill(c, '#a8262b'); fill(c, '#e8e4da', 0, 0, 100, 72); cross(c, '#b3262b', 16, 0, 0, 100, 72); },
  commonwealth: (c) => { fill(c, '#e8e4da', 0, 0, 128, H); cross(c, '#b3262b', 26, 0, 0, 128, H); fill(c, '#2b3f7d', 128, 0, 128, H); c.strokeStyle = '#d9b043'; c.lineWidth = 7; c.beginPath(); c.arc(190, 84, 34, 0.5, 5.8); c.stroke(); c.lineWidth = 3; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(168 + i * 8, 58); c.lineTo(168 + i * 8, 114); c.stroke(); } },
  whiteEnsign1707: (c) => { fill(c, '#e9e5da'); cross(c, '#b3262b', 24); jack(c, 0, 0, 116, 68, true); },
  whiteEnsign: (c) => { fill(c, '#e9e5da'); cross(c, '#b3262b', 24); jack(c, 0, 0, 116, 68); },
  blueEnsign1707: (c) => { fill(c, '#1f2f63'); jack(c, 0, 0, 122, 76, true); },
  blueEnsign: (c) => { fill(c, '#1f2f63'); jack(c, 0, 0, 122, 76); },
  tricolore: (c) => { fill(c, '#25407f', 0, 0, 86); fill(c, '#e9e5da', 86, 0, 85); fill(c, '#b3262b', 171, 0, 85); },
  spain1785: (c) => { fill(c, '#b3262b'); fill(c, '#dfb23c', 0, 40, W, 80); fill(c, '#b3262b', 66, 58, 26, 44); star(c, '#8a5a20', 79, 52, 12, 5, 0.6); },
  russia: (c) => { fill(c, '#e9e5da'); salt(c, '#2b4f94', 22); },
  germany1903: (c) => { fill(c, '#e6e3da'); cross(c, '#161616', 24, 0, 0, W, H); cross(c, '#e6e3da', 14, 0, 0, W, H); cross(c, '#161616', 8, 0, 0, W, H); c.fillStyle = '#e6e3da'; c.beginPath(); c.arc(128, 80, 33, 0, 7); c.fill(); c.strokeStyle = '#161616'; c.lineWidth = 3; c.stroke(); c.fillStyle = '#161616'; c.beginPath(); c.ellipse(128, 82, 8, 20, 0, 0, 7); c.fill(); for (const e of [-1, 1]) { c.beginPath(); c.ellipse(128 + e * 14, 76, 6, 17, e * 0.6, 0, 7); c.fill(); } fill(c, '#161616', 0, 0, 108, 22); fill(c, '#e6e3da', 0, 22, 108, 22); fill(c, '#a8262b', 0, 44, 108, 22); c.fillStyle = '#e6e3da'; cross(c, '#e6e3da', 16, 26, 6, 54, 54); cross(c, '#161616', 10, 29, 9, 48, 48); },
  soviet: (c) => { fill(c, '#e6e3da'); fill(c, '#5a8fb8', 0, 132, W, 28); star(c, '#b3262b', 76, 68, 48); c.strokeStyle = '#b3262b'; c.lineWidth = 9; c.beginPath(); c.arc(182, 64, 30, -1.3, 2.2); c.stroke(); c.beginPath(); c.moveTo(158, 98); c.lineTo(200, 46); c.stroke(); },
  usa: (c) => { for (let i = 0; i < 13; i++) fill(c, i % 2 ? '#e8e4da' : '#a8262b', 0, (i * H) / 13, W, H / 13 + 1); fill(c, '#25346b', 0, 0, 104, (H * 7) / 13); for (let j = 0; j < 6; j++) for (let i = 0; i < 8; i++) star(c, '#e8e4da', 9 + i * 12.3, 9 + j * 13.6, 5); },
};

/** The flags of one battle as an atlas: { canvas, index: { name: tile } }. */
export function flagAtlas(names) {
  const cv = document.createElement('canvas'); cv.width = W * 4; cv.height = H * 2;
  const c = cv.getContext('2d'), index = {};
  fill(c, '#e9e5da', 0, 0, W * 4, H * 2);
  [...new Set(names)].filter((n) => n && FLAG[n]).slice(0, 8).forEach((n, i) => { index[n] = i; c.save(); c.translate((i % 4) * W, Math.floor(i / 4) * H); c.beginPath(); c.rect(0, 0, W, H); c.clip(); FLAG[n](c); c.restore(); });
  return { canvas: cv, index, none: UNFLAGGED };
}
