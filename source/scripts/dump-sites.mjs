// Writes .cache/ground/sites.json: id, lon, lat and POV camera of every dossier battle.
import { readdirSync, writeFileSync, mkdirSync } from 'node:fs';
const dir = new URL('../src/data/battles/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.js') && !['index.js', 'schema.js'].includes(f));
let all = [];
for (const f of files) all = all.concat((await import(new URL(f, dir))).default);
mkdirSync(new URL('../.cache/ground/', import.meta.url), { recursive: true });
const sites = all.map((b) => ({ id: b.id, lon: b.lon, lat: b.lat, type: b.type, cam: b.pov.camera }));
writeFileSync(new URL('../.cache/ground/sites.json', import.meta.url), JSON.stringify(sites));
console.log('sites', sites.length);
