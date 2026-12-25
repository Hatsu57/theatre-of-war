// Downloads the battle catalogue from Wikidata (CC0) into .cache/wikidata.json:
// battles and sieges with coordinates and a date between 100 and 1945 inside the map region.
// Done in light steps (class list, then core rows per decade range, then details by id) to stay
// under the query service's time limit. Re-running resumes from .cache/wd-*.json files.
import { writeFileSync, readFileSync, existsSync } from 'node:fs';

const ENDPOINT = 'https://query.wikidata.org/sparql';
const UA = 'theatre-of-war-atlas-build/1.0 (open-source data build script)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function sparql(q, label) {
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { Accept: 'application/sparql-results+json', 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA },
        body: new URLSearchParams({ query: q }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = (await res.text()).replace(/[\u0000-\u001f]/g, ' ');
      try { return JSON.parse(text).results.bindings; } catch (e) { writeFileSync('.cache/wd-bad.json', text); throw e; }
    } catch (e) {
      console.warn(`  ${label} attempt ${attempt + 1}: ${e.message}`);
      await sleep(5000 * (attempt + 1));
    }
  }
  throw new Error(`${label} failed`);
}
const v = (r, k) => (r[k] ? r[k].value : '');
const qidOf = (uri) => uri.split('/').pop();

// 1. All subclasses of battle (Q178561) and siege (Q188055).
const classFile = '.cache/wd-classes.json';
let classes;
if (existsSync(classFile)) classes = JSON.parse(readFileSync(classFile, 'utf8'));
else {
  const rows = await sparql(`SELECT DISTINCT ?c ?cLabel WHERE { VALUES ?root { wd:Q178561 wd:Q188055 } ?c wdt:P279* ?root . OPTIONAL { ?c rdfs:label ?cLabel FILTER(LANG(?cLabel)="en") } }`, 'classes');
  classes = rows.map((r) => ({ q: qidOf(v(r, 'c')), label: v(r, 'cLabel') }));
  writeFileSync(classFile, JSON.stringify(classes));
}
// Air battles are excluded from the catalogue.
const airRe = /\b(air|aerial|bombing|air raid|airborne)\b/i;
const keep = classes.filter((c) => !airRe.test(c.label));
console.log(`classes: ${classes.length}, kept ${keep.length}`);

// 2. Core rows per year range.
const coreFile = '.cache/wd-core.json';
const core = existsSync(coreFile) ? JSON.parse(readFileSync(coreFile, 'utf8')) : {};
const RANGES = [];
for (let y = 100; y < 1400; y += 100) RANGES.push([y, y + 99]);
for (let y = 1400; y < 1500; y += 25) RANGES.push([y, y + 24]);
for (let y = 1500; y < 1900; y += 10) RANGES.push([y, y + 9]);
for (let y = 1900; y < 1946; y += 1) RANGES.push([y, y]);
const values = keep.map((c) => `wd:${c.q}`).join(' ');
for (const [y0, y1] of RANGES) {
  const key = `${y0}-${y1}`;
  if (core[key]) continue;
  const rows = await sparql(`
    SELECT ?b ?bLabel ?coord ?date ?cls WHERE {
      VALUES ?cls { ${values} }
      ?b wdt:P31 ?cls ; wdt:P625 ?coord ; wdt:P585|wdt:P580 ?date .
      FILTER(?date >= "${String(y0).padStart(4, '0')}-01-01T00:00:00Z"^^xsd:dateTime && ?date < "${String(y1 + 1).padStart(4, '0')}-01-01T00:00:00Z"^^xsd:dateTime)
      ?b rdfs:label ?bLabel FILTER(LANG(?bLabel) = "en")
    }`, key);
  core[key] = rows.map((r) => {
    const m = /Point\(([-\d.eE]+) ([-\d.eE]+)\)/.exec(v(r, 'coord')) || [];
    return { qid: qidOf(v(r, 'b')), name: v(r, 'bLabel'), lat: +m[2], lon: +m[1], date: v(r, 'date'), prec: 0, cls: qidOf(v(r, 'cls')) };
  }).filter((r) => r.lat > 8 && r.lat < 80 && r.lon > -40 && r.lon < 80);
  writeFileSync(coreFile, JSON.stringify(core));
  console.log(`${key}: ${core[key].length}`);
  await sleep(800);
}

// Merge rows per item (multiple dates/coords/classes → first date, first coordinate).
const items = new Map();
for (const rows of Object.values(core)) for (const r of rows) {
  const it = items.get(r.qid);
  if (!it) items.set(r.qid, { ...r, classes: [r.cls] });
  else { if (!it.classes.includes(r.cls)) it.classes.push(r.cls); if (r.date < it.date) { it.date = r.date; it.prec = r.prec; } }
}
console.log(`unique items: ${items.size}`);

// 3. Details in batches of ids.
const detFile = '.cache/wd-details.json';
const details = existsSync(detFile) ? JSON.parse(readFileSync(detFile, 'utf8')) : {};
const ids = [...items.keys()].filter((q) => !details[q]);
for (let i = 0; i < ids.length; i += 150) {
  const batch = ids.slice(i, i + 150);
  const rows = await sparql(`
    SELECT ?b ?desc ?end ?article (MAX(?pr) AS ?prec)
      (GROUP_CONCAT(DISTINCT ?warL; separator="|") AS ?wars)
      (GROUP_CONCAT(DISTINCT ?partL; separator="|") AS ?parts)
      (GROUP_CONCAT(DISTINCT ?winL; separator="|") AS ?winners)
      (GROUP_CONCAT(DISTINCT ?cmdL; separator="|") AS ?commanders)
    WHERE {
      VALUES ?b { ${batch.map((q) => `wd:${q}`).join(' ')} }
      OPTIONAL { ?b schema:description ?desc FILTER(LANG(?desc) = "en") }
      OPTIONAL { ?b wdt:P582 ?end }
      OPTIONAL { ?b (p:P585|p:P580)/(psv:P585|psv:P580)/wikibase:timePrecision ?pr }
      OPTIONAL { ?b wdt:P361 ?war . ?war rdfs:label ?warL FILTER(LANG(?warL) = "en") }
      OPTIONAL { ?b wdt:P710 ?part . ?part rdfs:label ?partL FILTER(LANG(?partL) = "en") }
      OPTIONAL { ?b wdt:P1346 ?win . ?win rdfs:label ?winL FILTER(LANG(?winL) = "en") }
      OPTIONAL { ?b wdt:P4791 ?cmd . ?cmd rdfs:label ?cmdL FILTER(LANG(?cmdL) = "en") }
      OPTIONAL { ?article schema:about ?b ; schema:isPartOf <https://en.wikipedia.org/> }
    } GROUP BY ?b ?desc ?end ?article`, `details ${i}`);
  for (const r of rows) {
    const q = qidOf(v(r, 'b'));
    if (details[q]) continue;
    details[q] = { prec: +v(r, 'prec') || 9, desc: v(r, 'desc'), end: v(r, 'end'), article: v(r, 'article'), wars: v(r, 'wars'), parts: v(r, 'parts'), winners: v(r, 'winners'), commanders: v(r, 'commanders') };
  }
  for (const q of batch) if (!details[q]) details[q] = {};
  writeFileSync(detFile, JSON.stringify(details));
  if ((i / 150) % 5 === 0) console.log(`details ${i + batch.length}/${ids.length}`);
  await sleep(600);
}

const classLabel = Object.fromEntries(classes.map((c) => [c.q, c.label]));
const out = [...items.values()].map((it) => ({ ...it, classLabels: it.classes.map((c) => classLabel[c] || ''), ...(details[it.qid] || {}) }));
writeFileSync('.cache/wikidata.json', JSON.stringify(out));
console.log(`wrote ${out.length} battles`);
