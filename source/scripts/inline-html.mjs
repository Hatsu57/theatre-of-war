// Inlines the built JS and CSS into one HTML file: dist-single/theatre-of-war.html.
// With --embed, also embeds the compact assets from .cache/single/ (scripts/build-single-assets.py)
// as <script type="application/json" id="twa-NAME"> blocks, so the one file holds the whole app.
import { readFileSync, writeFileSync, readdirSync, existsSync, openSync, writeSync, closeSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dir = 'dist-single';
const embed = process.argv.includes('--embed');
let html = readFileSync(join(dir, 'index.html'), 'utf8');
const assets = join(dir, 'assets');
const files = readdirSync(assets);
const js = files.filter((f) => f.endsWith('.js'));
const css = files.filter((f) => f.endsWith('.css'));

html = html.replace(/<script type="module" crossorigin src="[^"]+"><\/script>\s*/g, '');
html = html.replace(/<link rel="stylesheet" crossorigin href="[^"]+">\s*/g, '');
html = html.replace(/<link rel="modulepreload"[^>]*>\s*/g, '');

const styles = css.map((f) => `<style>\n${readFileSync(join(assets, f), 'utf8')}\n</style>`).join('\n');
const scripts = js
  .map((f) => readFileSync(join(assets, f), 'utf8').replace(/<\/script/gi, '<\\/script'))
  .map((code) => `<script type="module">\n${code}\n</script>`)
  .join('\n');

const SINGLE = '.cache/single';
let meta = '';
if (embed) {
  if (!existsSync(SINGLE)) throw new Error('run python3 scripts/build-single-assets.py first');
  const hm = join(SINGLE, '_heights_meta.json');
  if (existsSync(hm)) meta = `<script>window.__TWA_META=${readFileSync(hm, 'utf8').trim()};</script>\n`;
  meta += '<script>window.__TOW_MAXTEX=512;</script>\n';
}
html = html.replace('</head>', () => `${meta}${styles}\n</head>`);
const [before, after] = html.split('</body>');
const outFile = join(dir, 'theatre-of-war.html');
const fd = openSync(outFile, 'w');
writeSync(fd, before);
let n = 0;
if (embed) {
  for (const f of readdirSync(SINGLE).sort()) {
    if (!f.endsWith('.json') || f.startsWith('_')) continue;
    const body = readFileSync(join(SINGLE, f), 'utf8').replace(/<\//g, '<\\/');
    writeSync(fd, `<script type="application/json" id="twa-${f.slice(0, -5).replace(/~/g, '/')}">${body}</script>\n`);
    n++;
  }
}
writeSync(fd, `${scripts}\n</body>${after}`);
closeSync(fd);
console.log(`theatre-of-war.html: ${(statSync(outFile).size / 1048576).toFixed(2)} MB (${js.length} script, ${css.length} style, ${n} embedded assets)`);
