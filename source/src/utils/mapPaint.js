// Canvas painters for the terrain: climate (land-cover) field, hydrography overlay and historical borders.
import { toPx, unproject, MAP_W, MAP_H } from './geo.js';

// ---------------------------------------------------------------------------------------------
// Climate field: aridity, forest cover and snow line. Coarse, hand-tuned to the broad
// pre-industrial biomes (Sahara, Arabian and Syrian deserts, Iranian plateau, Pontic–Caspian
// steppe, Anatolian and Iberian plateaus, temperate forest belt, taiga, tundra).
// ---------------------------------------------------------------------------------------------
const ARID = [
  // [lon, lat, rLon, rLat, aridity]
  [10, 24, 30, 9, 1.0], [25, 26, 14, 7, 1.0], [30, 23, 8, 6, 1.0], [-8, 24, 14, 6, 1.0], // Sahara
  [45, 24, 13, 6, 1.0], [40, 30, 9, 4, 0.95], [38, 33, 6, 3, 0.85], // Arabia, Syrian desert
  [55, 33, 7, 3, 0.95], [58, 31, 5, 4, 1.0], [52, 35, 5, 2, 0.8], // Dasht-e Kavir, Lut, plateau
  [62, 40, 9, 4, 0.9], [55, 44, 8, 3, 0.85], [50, 47, 7, 3, 0.7], // Karakum, Ustyurt, Caspian lowland
  [42, 48, 10, 3, 0.45], [35, 47, 8, 2.2, 0.35], // Pontic–Caspian steppe
  [33, 39, 4, 1.5, 0.5], // Central Anatolia
  [-3.5, 40, 3, 2, 0.35], [-1, 37.5, 2, 1, 0.5], // Iberian meseta, SE Spain
  [3, 34, 9, 2, 0.6], [12, 31.5, 6, 1.5, 0.7], [21, 31, 4, 1.2, 0.6], // Atlas fringe, Tripolitania, Cyrenaica coast
  [36, 31, 1.5, 1.5, 0.6], [34, 29, 2, 2, 0.85], // Negev, Sinai
];
const WET = [
  // places kept green: Nile valley & delta, Mesopotamian rivers, Caspian Hyrcania
  [31.1, 30.6, 1.4, 0.8, 0.8], [31.3, 26.5, 0.35, 4, 0.6], [44.4, 33, 1.6, 2.2, 0.45], [42.5, 36.3, 1.5, 0.8, 0.4], [52, 36.8, 3, 0.7, 0.8], [41.5, 41.5, 2, 1, 0.6],
];
function blob(lon, lat, b) {
  const dx = (lon - b[0]) / b[2], dy = (lat - b[1]) / b[3];
  return b[4] * Math.exp(-(dx * dx + dy * dy) * 1.6);
}
export function climateAt(lon, lat) {
  let arid = 0;
  for (const b of ARID) arid = Math.max(arid, blob(lon, lat, b));
  if (lat < 30 && lon > -18) arid = Math.max(arid, 0.75 + (30 - lat) * 0.03);
  let wet = 0;
  for (const b of WET) wet = Math.max(wet, blob(lon, lat, b));
  arid = Math.max(0, Math.min(1, arid - wet));
  // Forest: temperate belt and taiga, thinning with aridity and in the far north.
  let forest = 0;
  if (lat > 43 && lat < 66) forest = 0.85 - Math.abs(lat - 55) * 0.025;
  else if (lat >= 36 && lat <= 43) forest = 0.35;
  if (lat > 66) forest = Math.max(0, 0.4 - (lat - 66) * 0.12);
  forest = Math.max(0, forest * (1 - arid * 1.3));
  const tundra = Math.max(0, Math.min(1, (lat - 64) / 5));
  const snowline = Math.max(800, Math.min(5200, 4900 - (lat - 30) * 105));
  return { arid, forest, tundra, snowline };
}

/** RGB climate texture: r = aridity, g = forest, b = snow line (0–6000 m). Alpha stays opaque (canvas premultiplies). */
export function paintClimate(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const wx = ((i + 0.5) / w - 0.5) * MAP_W;
      const wz = ((j + 0.5) / h - 0.5) * MAP_H;
      const [lon, lat] = unproject(wx, wz);
      const k = climateAt(lon, lat);
      const p = (j * w + i) * 4;
      img.data[p] = k.arid * 255;
      img.data[p + 1] = k.forest * 255;
      img.data[p + 2] = (k.snowline / 6000) * 255;
      img.data[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function pathRings(ctx, rings, w, h) {
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i++) {
      const [x, y] = toPx(ring[i][0], ring[i][1], w, h);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }
}

/** Hydrography overlay: Natural Earth rivers and lake shores (premultiplied RGBA). */
export function paintOverlay(data, w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const s = w / 4096;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const rivers = [...data.rivers].sort((a, b) => a.width - b.width);
  for (const r of rivers) {
    ctx.beginPath();
    r.pts.forEach(([lon, lat], i) => { const [x, y] = toPx(lon, lat, w, h); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
    ctx.strokeStyle = 'rgba(52,96,128,0.85)';
    ctx.lineWidth = (0.45 + r.width * 0.32) * s * 1.5;
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(160,200,225,0.35)';
  ctx.lineWidth = 0.8 * s;
  for (const p of data.lakes) { ctx.beginPath(); pathRings(ctx, p, w, h); ctx.stroke(); }
  return c;
}

// ---------------------------------------------------------------------------------------------
// Historical territories.
// ---------------------------------------------------------------------------------------------
// Deep, saturated atlas colours (they are shown over the satellite image, so they must hold their own
// against dark forest and bright desert alike). Major powers keep one colour across centuries, using
// the polity names of the Cliopatria dataset.
const PALETTE = ['#a8322a', '#c27a14', '#3f7f2a', '#1f5aa8', '#6e3a9e', '#a83a6e', '#16806f', '#b39a1a', '#8a4a22', '#3a4ea8', '#9e2450', '#5f8a1c', '#b8521f', '#1a6f8f', '#8f6a1f', '#5a2f8f', '#2f6a4a', '#8f2f2f'];
const ROME = '#a3231b', BYZ = '#6a2d8f', PERSIA = '#0f7a66', OTT = '#1d7f45', FRANCE = '#1f4fb8', HRE = '#c9971c', ENG = '#b8262e', RUS = '#7f2424', STEPPE = '#a8661f', CALIPH = '#138a73', SPAIN = '#c9a01a', SWEDEN = '#1d6fae', DEN = '#a8323a', POL = '#b8406e', HUN = '#5f7f1f', HABS = '#d0b21c', VEN = '#16807a', BULG = '#5a6f1f', GOTH = '#d0661a';
const FIXED = {
  'Roman Empire': ROME, 'Western Roman Empire': ROME, 'Eastern Roman Empire': BYZ, 'Byzantine Empire': BYZ, 'Empire of Nicaea': BYZ, 'Latin Empire': '#8a5aa8',
  'Sasanian Empire': PERSIA, 'Parthian Empire': PERSIA, 'Safavid Dynasty': PERSIA, 'Qajar Dynasty': PERSIA, 'Afsharid Iran': PERSIA, 'Zand Dynasty': PERSIA, 'Pahlavi Dynasty': PERSIA,
  'Ottoman Empire': OTT, 'Ottoman Tripolitania': '#3f9a62', 'Regency of Algiers': '#3f9a62', 'Beylik of Tunis': '#3f9a62',
  'Kingdom of the Franks': FRANCE, 'West Franks': FRANCE, 'Kingdom of France': FRANCE, 'French First Republic': FRANCE, 'First French Empire': FRANCE, 'French Third Republic': FRANCE, 'French Second Republic': FRANCE, 'Second French Empire': FRANCE, 'Vichy France': '#4a6fb8', 'Salian Franks': FRANCE, 'Ripuarian Franks': '#3a6ac8',
  'Holy Roman Empire': HRE, 'East Franks': HRE, 'Holy Roman Empire Minor States': '#d9b44a', 'German Confederation': HRE,
  'Kingdom of England': ENG, 'Kingdom of Great Britain': ENG, 'United Kingdom': ENG, 'Anglo-Saxon England': '#a8423a', 'Kingdom of Scotland': '#2a4f8f',
  'Kievan Rus\'': RUS, 'Grand Principality of Moscow': RUS, 'Tsardom of Russia': RUS, 'Russian Empire': RUS, 'Russian State': RUS, 'Russian Republic': RUS, 'Union of Soviet Socialist Republics': '#8f1f1f', 'Republics of the Soviet Union': '#8f1f1f', 'Novgorod Republic': '#9a4a3a',
  'Mongol Empire': STEPPE, 'Golden Horde': STEPPE, 'Ilkhanate': '#b8802a', 'Blue Horde': STEPPE, 'White Horde': '#b88a4a', 'Hunnic Empire': '#8f5a1f', 'Avar Khaganate': '#7a5a2a', 'Khazaria': '#9a7a2a', 'Crimean Khanate': '#3f8a5a', 'Nogai Horde': '#a8803a', 'Timurid Empire': '#7a6a1f',
  'Umayyad Caliphate': CALIPH, 'Abbasid Caliphate': '#0f6f5a', 'Fatimid Caliphate': '#2a9a4f', 'Emirate of Córdoba': '#1f8a6a', 'Caliphate of Córdoba': '#1f8a6a', 'Almoravid Dynasty': '#8a7a2a', 'Almohad Caliphate': '#9a6a1f', 'Mamluk Sultanate': '#b8862a', 'Ayyubid Sultanate': '#a8782a', 'Great Seljuk Empire': '#7f6a2a', 'Sultanate of Rum': '#8f7a2f',
  'Kingdom of Spain': SPAIN, 'Crown of Castile': SPAIN, 'Kingdom of Castile': SPAIN, 'Iberian Union': SPAIN, 'Crown of Aragon': '#b8301f', 'Kingdom of Portugal': '#137a5f', 'Kingdom of León': '#a88a1f', 'Visigothic Kingdom': GOTH, 'Kingdom of the Suebi': '#5a7a3a',
  'Kingdom of Sweden': SWEDEN, 'Swedish Empire': SWEDEN, 'United Kingdoms of Sweden and Norway': SWEDEN, 'Kalmar Union': '#2a5f9a', 'Kingdom of Denmark': DEN, 'Denmark-Norway': DEN, 'Old Kingdom of Norway': '#3a5a8f',
  'Kingdom of Poland': POL, 'Polish-Lithuanian Commonwealth': POL, 'Grand Duchy of Lithuania': '#8a3a5f', 'Teutonic Order': '#3a3a3a',
  'Kingdom of Hungary': HUN, 'Habsburg Monarchy': HABS, 'Austrian Empire': HABS, 'Austria-Hungary': HABS, 'Kingdom of Bohemia': '#8f3a2a',
  'Republic of Venice': VEN, 'Papal States': '#c9b84a', 'Kingdom of Italy': '#2f8a3f', 'Kingdom of the Lombards': '#6a8a2a', 'Ostrogothic Kingdom': '#b52a2a', 'Vandal Kingdom': '#22709a', 'Burgundian Kingdom': '#9a2f4f',
  'First Bulgarian Empire': BULG, 'Second Bulgarian Empire': BULG, 'Kingdom of Bulgaria': BULG, 'Kingdom of Serbia': '#8f2f3a', 'Serbian Empire': '#8f2f3a', 'Kingdom of Georgia': '#a8402a', 'Kingdom of Armenia': '#8a4a1f',
  'German Empire': '#5d6876', 'Kingdom of Prussia': '#3f5580', 'Weimar Republic': '#66717c', 'Nazi Germany': '#8e9399', 'Kingdom of Greece': '#2a6aa8', 'Second Hellenic Republic': '#2a6aa8',
};
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function hexToRgb(hex) { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
// States of the Holy Roman Empire in their own colours (the best-known ones fixed, the rest varied).
const HRE_OWN = {
  'Duchy of Bavaria': '#2f6fb3', 'Electorate of Bavaria': '#2f6fb3', 'Duchy of Saxony': '#2f8a4a', 'Electorate of Saxony': '#2f8a4a',
  'Brandenburg': '#3f5580', 'Margraviate of Brandenburg': '#3f5580', 'Electorate of Brandenburg': '#3f5580', 'Duchy of Swabia': '#b8862a',
  'Duchy of Franconia': '#a83a3a', 'Kingdom of Burgundy': '#7a3a6a', 'Kingdom of Bohemia': '#8f3a2a', 'Duchy of Austria': '#c8c8c8',
  'Archduchy of Austria': '#c8c8c8', 'Hanover': '#c8a24a', 'Duchy of Lorraine': '#c9b84a', 'Duchy of Savoy': '#b03a3a', 'Electorate of the Palatinate': '#5a8a9a',
};
const HRE_PALETTE = ['#7a9a3a', '#3a7a8a', '#9a5a3a', '#6a5a9a', '#3a8a6a', '#a8743a', '#5a7ab0', '#a84a6a', '#4a9a9a', '#8a8a3a', '#9a4a3a', '#5a6a3a', '#b0603a', '#4a5a9a', '#7a4a8a', '#3a6a4a', '#a89a4a', '#6a8ab0'];
export function polityColor(p) {
  if (p.empireBase) return [118, 110, 92];
  if (p.own) {
    // Free cities and abbeys are small: brighter, so they read as points of their own.
    const hex = HRE_OWN[p.name] || (p.kind === 'free_city' ? '#e8d27a' : HRE_PALETTE[hash(p.name) % HRE_PALETTE.length]);
    return hexToRgb(hex);
  }
  const base = FIXED[p.subject] || FIXED[p.name] || PALETTE[hash(p.subject || p.name) % PALETTE.length];
  const [r, g, b] = hexToRgb(base);
  // Members, vassals and dependencies: a shade of their overlord's colour, varied per member so the
  // duchies of the Empire (or the vassals of the Mongols) stay distinct; nominal subjects paler.
  if (p.subject && p.subject !== p.name) {
    const h = hash(p.name);
    const v = ((h & 255) / 255) * 2 - 1; // -1..1
    const lift = (p.nominal ? 0.34 : 0.12) + 0.17 * v;
    const warm = (((h >> 8) & 255) / 255 - 0.5) * 34;
    const mix = (c) => Math.max(0, Math.min(255, lift >= 0 ? c + (255 - c) * lift : c * (1 + lift)));
    return [mix(r) + warm, mix(g), mix(b) - warm].map((c) => Math.max(0, Math.min(255, c)));
  }
  return [r, g, b];
}
export function polityCss(p, a = 1) {
  const [r, g, b] = polityColor(p);
  return `rgba(${r | 0},${g | 0},${b | 0},${a})`;
}
