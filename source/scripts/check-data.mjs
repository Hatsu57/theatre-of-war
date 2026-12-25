// Quick data sanity check: node scripts/check-data.mjs
import { readdirSync } from 'node:fs';
import { ERAS } from '../src/data/eras.js';
const dir = new URL('../src/data/battles/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.js') && !['index.js', 'schema.js'].includes(f));
let all = [];
for (const f of files) { const m = await import(new URL(f, dir)); all = all.concat(m.default); }
const ids = new Set();
let problems = 0;
const bad = (...a) => { console.log(...a); problems++; };
for (const b of all) { if (ids.has(b.id)) bad('duplicate id', b.id); ids.add(b.id); }
const era = Object.fromEntries(ERAS.map((e) => [e.id, e]));
for (const b of all) {
  for (const r of b.relatedBattles) if (!ids.has(r)) bad('bad related', b.id, r);
  if (b.relatedBattles.includes(b.id)) bad('self link', b.id);
  for (const k of ['name', 'war', 'tactics', 'keyMoment', 'significance', 'aftermath', 'terrain', 'weather']) if (!b[k]) bad('missing', k, b.id);
  if (!['land', 'naval', 'siege', 'amphibious'].includes(b.type)) bad('type', b.id, b.type);
  if (!['sideA', 'sideB', 'inconclusive'].includes(b.outcome)) bad('outcome', b.id);
  if (b.lat < 20 || b.lat > 72 || b.lon < -25 || b.lon > 63) bad('out of extent', b.id);
  const y = parseInt(b.startDate, 10);
  const e = era[b.era];
  if (!e) bad('era', b.id); else if (y < e.start - 1 || y > e.end + 1) bad('era range', b.id, y, b.era);
  if (!/^\d{4}(-\d\d(-\d\d)?)?$/.test(b.startDate) || (b.endDate && !/^\d{4}(-\d\d(-\d\d)?)?$/.test(b.endDate))) bad('date format', b.id);
  if (b.endDate && b.endDate < b.startDate) bad('end before start', b.id);
  for (const s of ['sideA', 'sideB']) for (const o of [b.forces, b.casualties]) { const r = o?.[s]; if (r && (r.length !== 2 || r[0] > r[1])) bad('range', b.id, s); }
  if (!b.pov?.scenePrompt) bad('no pov', b.id);
}
console.log('battles:', all.length, 'problems:', problems);
