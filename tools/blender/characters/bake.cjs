// node bake.cjs <folder for the results> <dots across> <list.json> [which ...]   (three, esbuild and Playwright from the website's folder: SITE=...)
const fs = require('fs'), path = require('path'), site = process.env.SITE || '/home/user/europe-battles', { chromium } = require('playwright');
(async () => {
  const [out, N, list, ...which] = process.argv.slice(2), js = path.join(out, 'bake.out.js'); fs.mkdirSync(out, { recursive: true });
  require(site + '/node_modules/esbuild').buildSync({ entryPoints: [__dirname + '/bake.js'], bundle: true, outfile: js, define: { 'import.meta.env.DEV': 'false' }, alias: { three: site + '/node_modules/three', '@site': site + '/src' }, loader: { '.glb': 'dataurl' }, nodePaths: [site + '/node_modules'], logLevel: 'error' });
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] }), p = await b.newPage();
  p.on('console', (m) => { if (!/GPU stall/.test(m.text())) console.log(m.text().slice(0, 900)); }); p.on('pageerror', (e) => console.log('ERR', e.message));
  fs.writeFileSync(path.join(out, 'bake.html'), `<base href="file://${site}/public/"><script src="file://${path.resolve(js)}"></script>`); await p.goto('file://' + path.resolve(out, 'bake.html'));
  for (const f of JSON.parse(fs.readFileSync(list)).filter((f) => !which.length || which.includes(f.id))) {
    const t = Date.now(), r = await p.evaluate(([f, n]) => window.bake(f, n), [f, +N]), d = path.join(out, f.id); fs.mkdirSync(d, { recursive: true });
    for (const [k, v] of Object.entries(r.mesh)) fs.writeFileSync(path.join(d, k + '.bin'), Buffer.from(v, 'base64')); for (const [k, v] of Object.entries(r.maps)) fs.writeFileSync(path.join(d, k + '.png'), Buffer.from(v, 'base64'));
    fs.writeFileSync(path.join(d, 'figure.json'), JSON.stringify({ ...f, n: r.n, N: r.N, seed: r.seed })); console.log(f.id, r.n, 'triangles,', (r.texel * 1750).toFixed(2), 'mm a dot,', ((Date.now() - t) / 1000).toFixed(0), 's');
  }
  await b.close();
})();
