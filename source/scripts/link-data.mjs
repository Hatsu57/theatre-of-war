// Runs by itself after `npm install`. The website's data (about 740 MB) is kept once, in the data/ folder at the top of the
// repository; this makes public/data point to it, so that every script finds it where it expects it.
import { existsSync, mkdirSync, symlinkSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const at = (p) => fileURLToPath(new URL(p, import.meta.url)), here = at('../public/data'), data = at('../../data');
if (existsSync(here)) console.log('public/data is there');
else if (!existsSync(data)) console.log('No data/ folder next to source/: clone the whole repository to build the website.');
else { mkdirSync(at('../public'), { recursive: true }); symlinkSync(data, here, 'junction'); console.log('public/data now points to the data/ folder of the repository'); }
