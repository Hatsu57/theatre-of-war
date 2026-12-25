import { climateAt } from './mapPaint.js';

// Battles fought on desert that the broad climate map paints as coast or river land.
const DESERT = { 'el-alamein-1942': 0.75, 'compass-1940': 0.75, 'gazala-1942': 0.7, 'tobruk-1941': 0.7, 'samarra-363': 0.58, 'ridaniya-1517': 0.62, 'beersheba-1917': 0.62 };

/** climateAt for a battlefield. */
export function battleClimate(battle) {
  const c = climateAt(battle.lon, battle.lat), d = DESERT[battle.id];
  return d ? { ...c, arid: Math.max(c.arid, d) } : c;
}
