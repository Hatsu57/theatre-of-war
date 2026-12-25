// Assembles the offline release folder: release/TheatreOfWar/
//   index.html      the whole app (JS + CSS inlined), so it opens straight from disk (file://)
//   data/           packed assets (satellite, relief, borders, ground scenes, music) — see pack-assets.mjs
// Run after `vite build --config vite.single.config.js && node scripts/inline-html.mjs`.
import { cpSync, rmSync, mkdirSync, copyFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const OUT = 'release/TheatreOfWar';
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
copyFileSync('dist-single/theatre-of-war.html', join(OUT, 'index.html'));
// 4K texture scans are never loaded (the website caps textures at 2K), so they stay out of the folder.
cpSync('public/data', join(OUT, 'data'), { recursive: true, dereference: true, filter: (src) => !/[\\/]pbr[\\/].+_(col|nh)_4096\.js$|[\\/]pbr[\\/].+_ar_2048\.js$/.test(src) });
if (existsSync('public/media')) cpSync('public/media', join(OUT, 'media'), { recursive: true });
for (const f of ['README.md', 'LICENSE']) if (existsSync(f)) copyFileSync(f, join(OUT, f));
if (existsSync('scripts/OPEN-ME-OFFLINE.txt')) copyFileSync('scripts/OPEN-ME-OFFLINE.txt', join(OUT, 'OPEN-ME-OFFLINE.txt'));
for (const f of ['WHATS-NEW-v7.md', 'WHATS-NEW-v6-stage4.md', 'WHATS-NEW-v6-stage3.md', 'WHATS-NEW-v6-stage2.md', 'WHATS-NEW-v6.md', 'WHATS-NEW-v5.md', 'TACTICAL-REPLAYS.md']) if (existsSync(join('release', f))) copyFileSync(join('release', f), join(OUT, f));

let total = 0, files = 0;
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); const s = statSync(p); if (s.isDirectory()) walk(p); else { total += s.size; files++; } } };
walk(OUT);
console.log(`${OUT}: ${files} files, ${(total / 1048576).toFixed(1)} MB`);
