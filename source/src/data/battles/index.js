// Aggregates all per-era battle files and adds derived fields used by the UI.
// To add a battle, append it to the matching era file — no component changes are needed.
import roman from './roman.js';
import earlyMedieval from './early-medieval.js';
import highMedieval from './high-medieval.js';
import lateMedieval from './late-medieval.js';
import gunpowder from './gunpowder.js';
import absolutism from './absolutism.js';
import napoleonic from './napoleonic.js';
import nationalism from './nationalism.js';
import ww1 from './ww1.js';
import interwar from './interwar.js';
import ww2 from './ww2.js';
import roman2 from './roman-2.js';
import earlyMedieval2 from './early-medieval-2.js';
import highMedieval2 from './high-medieval-2.js';
import lateMedieval2 from './late-medieval-2.js';
import gunpowder2 from './gunpowder-2.js';
import absolutism2 from './absolutism-2.js';
import napoleonic2 from './napoleonic-2.js';
import nationalism2 from './nationalism-2.js';
import ww12 from './ww1-2.js';
import interwar2 from './interwar-2.js';
import ww22 from './ww2-2.js';
import earlyIslam from './early-islam.js';
import earlyConquests from './early-conquests.js';
import { fracYear, mid } from '../../utils/format.js';

const RAW = [...roman, ...earlyMedieval, ...highMedieval, ...lateMedieval, ...gunpowder, ...absolutism, ...napoleonic, ...nationalism, ...ww1, ...interwar, ...ww2,
  ...roman2, ...earlyMedieval2, ...highMedieval2, ...lateMedieval2, ...gunpowder2, ...absolutism2, ...napoleonic2, ...nationalism2, ...ww12, ...interwar2, ...ww22, ...earlyIslam, ...earlyConquests];

function troopsOf(b) {
  const f = b.forces || {};
  const engaged = mid(f.sideA) + mid(f.sideB);
  if (engaged > 0 && !(b.type === 'air' && /aircraft/i.test(f.note || ''))) return { troops: engaged, troopsEstimated: !(f.sideA && f.sideB) };
  // No force totals: size the marker from casualties (a lower bound on troops engaged), clearly flagged.
  const c = b.casualties || {};
  const cas = mid(c.sideA) + mid(c.sideB);
  if (b.type === 'air' && engaged > 0) return { troops: Math.max(engaged * 20, cas), troopsEstimated: true };
  return { troops: cas > 0 ? cas : 8000, troopsEstimated: true };
}

export const BATTLES = RAW.map((b, index) => {
  const start = fracYear(b.startDate);
  const end = fracYear(b.endDate || b.startDate);
  const { troops, troopsEstimated } = troopsOf(b);
  return { ...b, index, startYear: start, endYear: Math.max(start, end), year: Math.floor(start), troops, troopsEstimated };
}).sort((a, b) => a.startYear - b.startYear).map((b, i) => ({ ...b, index: i }));

export const BATTLE_BY_ID = Object.fromEntries(BATTLES.map((b) => [b.id, b]));

export const WARS = [...new Set(BATTLES.map((b) => b.war))].sort();

if (import.meta.env && import.meta.env.DEV) {
  const ids = new Set();
  for (const b of BATTLES) {
    if (ids.has(b.id)) console.warn(`[battles] duplicate id ${b.id}`);
    ids.add(b.id);
  }
  for (const b of BATTLES) for (const r of b.relatedBattles) if (!BATTLE_BY_ID[r]) console.warn(`[battles] ${b.id} links to unknown battle ${r}`);
}
