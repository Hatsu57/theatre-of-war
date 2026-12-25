// Fetches the number of Wikipedia language editions with an article on each catalogued battle
// (Wikidata sitelinks, CC0). Used as a proxy for how prominent a battle is in the world's
// encyclopaedias: it sets the brightness of its star. Output: .cache/sitelinks.json {qid: count}.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const raw = JSON.parse(readFileSync('.cache/wikidata.json', 'utf8'));
const out = existsSync('.cache/sitelinks.json') ? JSON.parse(readFileSync('.cache/sitelinks.json', 'utf8')) : {};
const qids = [...new Set(raw.map((r) => r.qid))].filter((q) => out[q] == null);
const UA = 'TheatreOfWarAtlas/1.0 (offline educational map build)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < qids.length; i += 50) {
  const ids = qids.slice(i, i + 50).join('|');
  const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${ids}&props=sitelinks&format=json`;
  for (let a = 0; a < 5; a++) {
    const r = await fetch(url, { headers: { 'User-Agent': UA } });
    if (r.status === 429 || r.status >= 500) { await sleep(3000 * (a + 1)); continue; }
    const j = await r.json();
    for (const [q, e] of Object.entries(j.entities || {})) {
      out[q] = Object.keys(e.sitelinks || {}).filter((k) => /wiki$/.test(k) && !/^(commons|species|meta|wikidata|sources)wiki$/.test(k)).length;
    }
    break;
  }
  if ((i / 50) % 20 === 0) { writeFileSync('.cache/sitelinks.json', JSON.stringify(out)); console.log(i, '/', qids.length); }
  await sleep(400);
}
writeFileSync('.cache/sitelinks.json', JSON.stringify(out));
const v = Object.values(out).sort((a, b) => b - a);
console.log('sitelinks', v.length, 'max', v[0], 'median', v[v.length >> 1]);
