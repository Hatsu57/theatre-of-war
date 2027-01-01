# The same as bake.cjs for a computer without Node: takes the page already bundled (bake.out.js) and the models from the
# website itself.   uv run --with playwright python bake.py <folder for the results> <dots across> <figures.json> <website> [which ...]
import base64, json, os, sys, time
from playwright.sync_api import sync_playwright
out, N, listing, site, *which = sys.argv[1:]; out = os.path.abspath(out); here = os.path.dirname(os.path.abspath(__file__)); os.makedirs(out, exist_ok=True)
with sync_playwright() as pw:
    exe = os.environ.get('BROWSER_EXE'); b = pw.chromium.launch(**(dict(executable_path=exe) if exe else dict(channel='msedge')), args=os.environ.get('BROWSER_ARGS', '--force_high_performance_gpu --ignore-gpu-blocklist').split()); p = b.new_page()
    faces = os.path.join(here, 'faces.js')  # (a newer face file than the website's, if there is one beside this script)
    if os.path.exists(faces): p.route('**/models/faces.js*', lambda r: r.fulfill(path=faces, content_type='text/javascript'))
    p.on('pageerror', lambda e: print('ERR', e)); page = os.path.join(out, "bake.html")
    open(page, 'w').write(f'<base href="{site}"><script src="file:///{os.path.join(here, "bake.out.js").replace(os.sep, "/").lstrip("/")}"></script>'); p.goto('file:///' + page.replace(os.sep, '/').lstrip('/'))
    for f in json.load(open(listing)):
        if which and f['id'] not in which: continue
        t = time.time(); r = p.evaluate('([f, n]) => window.bake(f, n)', [f, int(N)]); d = os.path.join(out, f['id']); os.makedirs(d, exist_ok=True)
        for k, v in [(k + '.bin', v) for k, v in r['mesh'].items()] + [(k + '.png', v) for k, v in r['maps'].items()]: open(os.path.join(d, k), 'wb').write(base64.b64decode(v))
        json.dump({**f, 'n': r['n'], 'N': r['N'], 'seed': r['seed']}, open(os.path.join(d, 'figure.json'), 'w')); print(f['id'], r['n'], 'triangles', round(time.time() - t, 1), 's', flush=True)
    b.close()
