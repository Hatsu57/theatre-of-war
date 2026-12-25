// Writes release/TACTICAL-REPLAYS.md: every battle with a tactical replay, by period, and the dossiers still without one.
import { writeFileSync } from 'node:fs';
import { BATTLES } from '../src/data/battles/index.js';
import { REPLAYS } from '../src/data/replays.js';
const P = [['Late Antiquity (to 500)', 0, 500], ['Early Middle Ages (500–999)', 500, 1000], ['High Middle Ages (1000–1299)', 1000, 1300], ['Late Middle Ages (1300–1499)', 1300, 1500], ['1500–1699', 1500, 1700], ['1700–1815', 1700, 1816], ['1816–1913', 1816, 1914], ['First World War', 1914, 1919], ['Interwar', 1919, 1939], ['Second World War', 1939, 1946]];
const all = [...BATTLES].sort((a, b) => a.year - b.year), yes = all.filter((b) => REPLAYS[b.id]), no = all.filter((b) => !REPLAYS[b.id]), row = (b) => `- ${b.year} — ${b.name}`;
const out = ['# Tactical replays in Theatre of War', '', `${yes.length} of the ${all.length} battles with a full dossier have a tactical replay (open the battle, then **Tactical replay**).`, ''];
for (const [t, a, z] of P) { const l = yes.filter((b) => b.year >= a && b.year < z); if (l.length) out.push(`## ${t} (${l.length})`, '', ...l.map(row), ''); }
out.push(`## Battles still without a replay (${no.length})`, '', 'These have full dossiers and ground views, but no tactical replay yet.', '', ...no.map(row), '');
writeFileSync('release/TACTICAL-REPLAYS.md', out.join('\n')); console.log(yes.length, no.length, all.filter((b) => !b.year).length);
