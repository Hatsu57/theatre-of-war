import { climateAt } from './mapPaint.js';

// Battles fought on desert that the broad climate map paints as coast or river land.
const DESERT = { 'el-alamein-1942': 0.75, 'compass-1940': 0.75, 'gazala-1942': 0.7, 'tobruk-1941': 0.7, 'samarra-363': 0.58, 'ridaniya-1517': 0.62, 'beersheba-1917': 0.62,
  'camel-656': 0.68, 'karbala-680': 0.62, 'siffin-657': 0.52, 'nahrawan-658': 0.52, 'mutah-629': 0.62,
  'walaja-633': 0.62, 'qadisiyyah-636': 0.6, 'bridge-634': 0.5, 'jalula-637': 0.56, 'heliopolis-640': 0.66, 'sufetula-647': 0.45, 'ajnadayn-634': 0.51 };
// Watered country in a dry land: the gardens round Damascus.
const OASIS = { 'damascus-635': 0.4 };

/** climateAt for a battlefield. */
export function battleClimate(battle) {
  const c = climateAt(battle.lon, battle.lat), d = DESERT[battle.id];
  if (OASIS[battle.id]) return { ...c, arid: OASIS[battle.id] };
  return d ? { ...c, arid: Math.max(c.arid, d) } : c;
}

// Fields of battle that were never ploughed: open desert (1) or steppe with some tilled land (less). Dry
// country that was farmed all the same (Acre, Hattin, the Yarmouk) is not in the list.
const BARE = { 'el-alamein-1942': 1, 'compass-1940': 1, 'gazala-1942': 1, 'tobruk-1941': 1, 'beersheba-1917': 0.85, 'ridaniya-1517': 1, 'samarra-363': 0.7,
  'camel-656': 1, 'karbala-680': 0.9, 'siffin-657': 0.8, 'nahrawan-658': 0.6, 'mutah-629': 0.7,
  'walaja-633': 0.95, 'qadisiyyah-636': 0.7, 'bridge-634': 0.4, 'jalula-637': 0.6, 'heliopolis-640': 0.6, 'sufetula-647': 0.6 };

/** 0..1: how far the land round a battlefield was desert without fields. */
export const bareLand = (battle) => BARE[battle.id] ?? (climateAt(battle.lon, battle.lat).arid > 0.85 ? 1 : 0);
