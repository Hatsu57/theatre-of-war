// Packs large binary assets into small classic-script files under public/data/, so the app works
// both from a web server and when index.html is opened straight from disk (file://). A browser
// will not let WebGL read images or fetch() files from file://, but it does run <script src>
// files, and images decoded from data: URLs are not "tainted".
// Each file registers itself: (window.__TWA = window.__TWA || {})['name'] = 'data:…' or base64.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, basename, extname } from 'node:path';

const OUT = 'public/data';
mkdirSync(OUT, { recursive: true });
const manifest = {};

function emit(name, payload, kind) {
  const js = `(window.__TWA=window.__TWA||{})[${JSON.stringify(name)}]=${JSON.stringify(payload)};\n`;
  writeFileSync(join(OUT, `${name}.js`), js);
  manifest[name] = { kind, bytes: js.length };
}
const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.opus': 'audio/ogg', '.m4a': 'audio/mp4' };
function packFile(name, file) {
  const mime = MIME[extname(file).toLowerCase()];
  emit(name, `data:${mime};base64,${readFileSync(file).toString('base64')}`, mime.split('/')[0]);
}
function packBinaryGz(name, file) {
  emit(name, gzipSync(readFileSync(file), { level: 9 }).toString('base64'), 'gzip');
}

const only = process.argv[2]; // optional: 'sat' | 'relief' | 'audio'
if (!only || only === 'relief') {
  packBinaryGz('heights', '.cache/relief/heights.i16');
  packFile('normals', '.cache/relief/normals.jpg');
  packFile('aux', '.cache/relief/aux.png');
  manifest.reliefMeta = JSON.parse(readFileSync('.cache/relief/meta.json', 'utf8'));
}
if (!only || only === 'sat') {
  for (const f of readdirSync('.cache/sat')) if (f.endsWith('.jpg')) packFile(basename(f, '.jpg'), join('.cache/sat', f));
  manifest.satMeta = JSON.parse(readFileSync('.cache/sat/meta.json', 'utf8'));
}
if ((!only || only === 'audio') && existsSync('.cache/audio-final')) {
  for (const f of readdirSync('.cache/audio-final')) if (MIME[extname(f)]) packFile(`audio-${basename(f, extname(f))}`, join('.cache/audio-final', f));
}
const prev = existsSync(join(OUT, 'manifest.json')) ? JSON.parse(readFileSync(join(OUT, 'manifest.json'), 'utf8')) : {};
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify({ ...prev, ...manifest }, null, 1));
let total = 0;
for (const f of readdirSync(OUT)) total += statSync(join(OUT, f)).size;
console.log(`packed ${Object.keys(manifest).length} entries; public/data total ${(total / 1048576).toFixed(1)} MB`);
