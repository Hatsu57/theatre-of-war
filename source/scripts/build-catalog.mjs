// Builds src/data/generated/catalog.pack.js from .cache/wikidata.json (run fetch-wikidata.mjs first).
// Keeps land and naval battles and sieges from 100–1945 inside the map, drops air battles,
// merges entries that duplicate a full dossier (and keeps their Wikipedia link for that dossier).
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { laea, BOUNDS } from '../src/utils/projection.js';
import { packedModule } from './lib-raster.mjs';

const raw = JSON.parse(readFileSync('.cache/wikidata.json', 'utf8'));
// Wikipedia language editions per item (scripts/fetch-sitelinks.mjs); optional.
let SL = {};
try { SL = JSON.parse(readFileSync('.cache/sitelinks.json', 'utf8')); } catch { console.warn('no .cache/sitelinks.json: star brightness falls back to defaults'); }

// Full dossiers.
const dir = new URL('../src/data/battles/', import.meta.url);
let full = [];
for (const f of readdirSync(dir).filter((f2) => f2.endsWith('.js') && !['index.js', 'schema.js'].includes(f2))) {
  full = full.concat((await import(new URL(f, dir))).default);
}

const STOP = new Set(['battle', 'battles', 'siege', 'sieges', 'of', 'the', 'and', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'great', 'fall', 'sack', 'capture', 'operation', 'offensive', 'river', 'pass', 'bay', 'cape', 'near', 'de', 'la', 'le', 'del', 'di', 'von', 'am', 'an', 'der', 'at', 'in', 'on']);
const tokens = (s) => new Set(s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\([^)]*\)/g, ' ').split(/[^a-z]+/).filter((t) => t.length >= 4 && !STOP.has(t)));
const yearOf = (d) => parseInt(d.slice(0, 4), 10);

const fullIdx = full.map((b) => ({ b, y: parseInt(b.startDate, 10), y2: parseInt(b.endDate || b.startDate, 10), t: new Set([...tokens(b.name), ...b.altNames.flatMap((a) => [...tokens(a)])]) }));

const airRe = /\b(air battle|aerial|air raid|bombing|blitz|air campaign|dogfight)\b/i;
const inBounds = (lon, lat) => {
  const [x, y] = laea(lon, lat);
  return x >= BOUNDS.minX && x <= BOUNDS.maxX && y >= BOUNDS.minY && y <= BOUNDS.maxY && lat >= 19 && lat <= 73 && lon >= -26 && lon <= 64;
};

function typeOf(it) {
  const labels = (it.classLabels || []).join(' ').toLowerCase();
  if (/naval/.test(labels) || /\b(naval|sea battle)\b/i.test(it.name)) return 'naval';
  if (/siege|poliorc/.test(labels) || /^(siege|sack|fall|capture) of\b/i.test(it.name) || /\bsiege\b/i.test(it.name)) return 'siege';
  return 'land';
}

function dateStr(d, prec) {
  const s = d.slice(0, 10);
  if (prec >= 11) return s;
  if (prec === 10) return s.slice(0, 7);
  return s.slice(0, 4);
}

// Coordinate sanity check. Entries named after the same place ("Siege of Belgrade") should sit
// together. An entry more than 2.5° from where most of its namesakes cluster almost certainly has a
// wrong coordinate on Wikidata (e.g. a Belgrade siege placed in Italy), so it is left out rather
// than drawn in the wrong country. The list is printed so it can be reported upstream.
const placeOf = (name) => {
  // Only plain "<Battle|Siege|…> of <Place>" names, optionally followed by a bracketed year.
  const m = name.match(/^[\p{L}\s-]+?\s(?:of|at)\s([A-Z][\p{L}'’-]+(?:\s[A-Z][\p{L}'’-]+)?)\s*(?:\(.*\))?$/u);
  return m ? m[1] : null;
};
// Wikidata coordinates checked by hand and found to be wrong: replaced with the town's position.
const FIXES = {
  Q12756567: [44.8167, 20.4667], // Siege of Belgrade (1440): recorded at 44.49, 10.28 (northern Italy)
  Q3636516: [39.145, 42.539], // Siege of Manzikert (1054): recorded at 39, 32 (central Anatolia)
};
for (const it of raw) if (FIXES[it.qid]) [it.lat, it.lon] = FIXES[it.qid];
const places = new Map();
for (const it of raw) {
  const p = placeOf(it.name);
  if (!p || !Number.isFinite(it.lat)) continue;
  if (!places.has(p)) places.set(p, []);
  places.get(p).push(it);
}
const dist = (a, b) => Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos((a.lat * Math.PI) / 180));
function misplaced(it) {
  const group = places.get(placeOf(it.name));
  if (!group || group.length < 5) return false;
  // A real homonym (two Tripolis, two Bergens) usually has company; a typo stands alone.
  if (group.some((o) => o !== it && dist(it, o) < 0.5)) return false;
  // The densest point of the group: the member with the most namesakes within 0.5°.
  let bestN = 0, best = null;
  for (const g of group) {
    const n = group.filter((o) => dist(g, o) < 0.5).length;
    if (n > bestN) { bestN = n; best = g; }
  }
  return bestN >= 4 && bestN >= (group.length - 1) * 0.75 && dist(it, best) > 2.5;
}

const links = {};
const dossierSl = {};
const kept = [];
const dropped = [];
let dupes = 0, outside = 0, air = 0, years = 0;
for (const it of raw) {
  if (it.date.startsWith('-')) { years++; continue; }
  const y = yearOf(it.date);
  if (!(y >= 100 && y <= 1945)) { years++; continue; }
  if (!Number.isFinite(it.lat) || !inBounds(it.lon, it.lat)) { outside++; continue; }
  if (airRe.test(it.name) || airRe.test(it.desc || '')) { air++; continue; }
  if (misplaced(it)) { dropped.push(`${it.name} ${it.date.slice(0, 4)} ${it.qid} (${it.lat}, ${it.lon})`); continue; }
  // Duplicate of a full dossier?
  const t = tokens(it.name);
  const m = fullIdx.find((f) => y >= f.y - 1 && y <= f.y2 + 1 && Math.hypot(f.b.lat - it.lat, (f.b.lon - it.lon) * Math.cos((it.lat * Math.PI) / 180)) < 1.6 && [...t].some((k) => f.t.has(k)));
  if (m) {
    dupes++;
    if (it.article && !links[m.b.id]) links[m.b.id] = decodeURIComponent(it.article.replace('https://en.wikipedia.org/wiki/', ''));
    if (SL[it.qid] != null) dossierSl[m.b.id] = Math.max(dossierSl[m.b.id] || 0, SL[it.qid]);
    continue;
  }
  kept.push(it);
}

// String table for wars, participants and commanders.
const table = [];
const tIndex = new Map();
const sid = (s) => {
  if (!tIndex.has(s)) { tIndex.set(s, table.length); table.push(s); }
  return tIndex.get(s);
};
const list = (s, max = 6) => (s ? s.split('|').filter(Boolean).slice(0, max).map(sid) : []);
const cleanDesc = (d, name) => {
  if (!d) return '';
  const t = d.trim();
  if (t.length < 12 || /^[\d\s–-]+$/.test(t)) return '';
  if (t.toLowerCase() === name.toLowerCase()) return '';
  return t.charAt(0).toUpperCase() + t.slice(1);
};

kept.sort((a, b) => (a.date < b.date ? -1 : 1));
const items = kept.map((it) => {
  const wars = list(it.wars, 2);
  return [
    it.name,
    Math.round(it.lat * 100),
    Math.round(it.lon * 100),
    dateStr(it.date, it.prec || 9),
    it.end ? dateStr(it.end, it.prec || 9) : '',
    { land: 0, naval: 1, siege: 2 }[typeOf(it)],
    wars,
    list(it.parts),
    list(it.winners, 3),
    list(it.commanders, 6),
    cleanDesc(it.desc, it.name),
    it.article ? decodeURIComponent(it.article.replace('https://en.wikipedia.org/wiki/', '')) : '',
    it.qid,
    SL[it.qid] ?? 0,
  ];
});

const out = { fields: ['name', 'lat100', 'lon100', 'date', 'end', 'type', 'wars', 'parts', 'winners', 'commanders', 'desc', 'wiki', 'qid', 'sl'], table, items, links, dossierSl };
writeFileSync('src/data/generated/catalog.pack.js', packedModule(out, 'Battle catalogue from Wikidata (CC0), generated by scripts/build-catalog.mjs.'));
const byType = items.reduce((m, i) => ((m[i[5]] = (m[i[5]] || 0) + 1), m), {});
if (dropped.length) console.log(`left out, coordinates far from namesakes (${dropped.length}):\n  ` + dropped.join('\n  '));
console.log(`catalogue: ${items.length} (land ${byType[0] || 0}, naval ${byType[1] || 0}, siege ${byType[2] || 0}); merged with dossiers: ${dupes}; outside map: ${outside}; out of years: ${years}; air: ${air}; dossier links: ${Object.keys(links).length}/${full.length}`);
