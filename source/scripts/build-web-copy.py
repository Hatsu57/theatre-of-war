#!/usr/bin/env python3
"""Phone-sized web copy of release/TheatreOfWar for hosting with tight limits (claude.ai artifacts:
512 files, 256 MiB). Groups each texture set's colour/normal/roughness maps into one file (the
loader follows window.__TOW_ALIAS), caps textures at 512 px, keeps the light soldier models, and
re-encodes the music recordings to mono AAC 44 kb/s. Needs ffmpeg."""
import base64, json, os, re, shutil, subprocess, sys, tempfile

ROOT = os.path.join(os.path.dirname(__file__), '..', 'release')
SRC, DST = os.path.join(ROOT, 'TheatreOfWar'), os.path.join(ROOT, 'TheatreOfWar-web')
MAXTEX = 512

shutil.rmtree(DST, ignore_errors=True)
shutil.copytree(SRC, DST)
os.chdir(DST)
for f in os.listdir('.'):
    if f.endswith('.md') or f == 'LICENSE': os.remove(f)
for p in ['media/videos/README.txt']:
    if os.path.exists(p): os.remove(p)
for f in (os.listdir('data/models') if os.path.isdir('data/models') else []):
    if f.endswith('-hd.js'): os.remove(f'data/models/{f}')

d, alias = 'data/pbr', {}
for f in sorted(os.listdir(d)):
    m = re.match(r'(.+)_(col|nh|ar)_(\d+)\.js$', f)
    if m and int(m.group(3)) > MAXTEX: os.remove(f'{d}/{f}')
slugs = sorted({m.group(1) for f in os.listdir(d) if (m := re.match(r'(.+)_col_\d+\.js$', f))})
for sl in slugs:
    S = MAXTEX
    parts = [f'{sl}_col_{S}', f'{sl}_nh_{S}', f'{sl}_ar_{S // 2}']
    if not all(os.path.exists(f'{d}/{p}.js') for p in parts): sys.exit(f'missing maps for {sl}')
    out = f'{sl}_set_{S}'
    with open(f'{d}/{out}.js', 'w') as o:
        for p in parts:
            o.write(open(f'{d}/{p}.js').read().rstrip().rstrip(';') + ';\n')
            os.remove(f'{d}/{p}.js'); alias[f'pbr/{p}'] = f'pbr/{out}'
for f in os.listdir(d):  # smaller roughness maps no longer referenced
    if re.match(r'.+_(col|nh|ar)_\d+\.js$', f): os.remove(f'{d}/{f}')

tmp = tempfile.mkdtemp()
for f in sorted(os.listdir('data')):
    if not (f.startswith('audio-') and f.endswith('.js')): continue
    n = f[:-3]; s = open(f'data/{f}').read()
    raw = base64.b64decode(s.split('base64,', 1)[1].rstrip().rstrip(';').rstrip('"'))
    a, b = f'{tmp}/{n}.in', f'{tmp}/{n}.m4a'
    open(a, 'wb').write(raw)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', a, '-map_metadata', '-1', '-vn', '-ac', '1', '-ar', '32000',
                    '-c:a', 'aac', '-b:a', '44k', '-movflags', '+faststart', b], check=True)
    enc = base64.b64encode(open(b, 'rb').read()).decode()
    open(f'data/{f}', 'w').write(f'(window.__TWA=window.__TWA||{{}})["{n}"]="data:audio/mp4;base64,{enc}";')
shutil.rmtree(tmp)

h = open('index.html').read()
assert h.count('<head>') == 1
h = h.replace('<head>', '<head><script>window.__TOW_MAXTEX=%d;window.__TOW_ALIAS=%s</script>' % (MAXTEX, json.dumps(alias, separators=(',', ':'))), 1)
open('index.html', 'w').write(h)
files = [os.path.join(p, f) for p, _, fs in os.walk('.') for f in fs]
size = sum(os.path.getsize(f) for f in files)
print(f'{DST}: {len(files)} files, {size / 1e6:.1f} MB (limits 512 files, {268435456 / 1e6:.1f} MB)')
if len(files) > 512 or size > 268435456: sys.exit('over the hosting limits')
