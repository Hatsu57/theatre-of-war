// Writes what the commentator says in every replay (src/data/narration.js) to scripts/voice/work/script.json.
// node scripts/voice/script.mjs, then record.py, then index.py
import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url)), work = fileURLToPath(new URL('./work/', import.meta.url)), out = work + 'dump.mjs';
mkdirSync(work, { recursive: true });
await build({ stdin: { contents: `export { REPLAYS } from './src/data/replays.js'; export { BATTLE_BY_ID } from './src/data/battles/index.js'; export * from './src/data/narration.js';`, resolveDir: root, loader: 'js' },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error', define: { 'import.meta.env.DEV': 'false' } });
const m = await import(pathToFileURL(out).href);
const S = Object.keys(m.REPLAYS).map((id) => { const b = m.narrate(m.BATTLE_BY_ID[id], m.REPLAYS[id]); return { id, key: m.scriptKey(b), lines: b.flat().map(m.spoken) }; });
writeFileSync(work + 'script.json', JSON.stringify(S));
console.log(S.length, 'scripts,', S.reduce((a, s) => a + s.lines.length, 0), 'lines');
