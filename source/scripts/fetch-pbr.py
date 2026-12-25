#!/usr/bin/env python3
"""Download photo-scanned PBR materials from Poly Haven (CC0) and pack them for the app.

For each material and each quality level (512, 1K, 2K, 4K) it writes:
  <slug>_col_<n>.jpg  base colour (sRGB)
  <slug>_nh_<n>.jpg   R,G = normal x,y (OpenGL convention), B = height
  <slug>_ar_<n>.jpg   R = ambient occlusion, G = roughness (at half resolution)
into .cache/pbr/, then wraps each as public/data/pbr/<name>.js (a data URL the app's loader
registers; works from file://), plus public/data/pbr/credits.json with the authors.

Usage: python3 scripts/fetch-pbr.py
"""
import base64, io, json, os, sys, urllib.request
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
UA = {'User-Agent': 'TheatreOfWar-build/1.0'}
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, '.cache', 'pbr')
DATA = os.path.join(ROOT, 'public', 'data', 'pbr')
SIZES = [512, 1024, 2048, 4096]

# Close-range ground (ground view) and aerial scans (tactical replay boards, km scale).
MATERIALS = {
    'ground': ['grass_ground', 'farm_soil', 'forest_leaves_02', 'aerial_rocks_02', 'sand_01', 'muddy_tracks'],
    'aerial': ['aerial_grass_rock', 'aerial_ground_rock', 'dirt_aerial_03', 'aerial_beach_02', 'aerial_rocks_04'],
    # Masonry for walls, towers and bastions (seen from tens of metres: 2K is the top size).
    'wall': ['castle_wall_varriation', 'large_sandstone_blocks', 'castle_brick_02_red', 'medieval_blocks_02'],
}
MAX_SIZE = {'wall': 2048}


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=180) as r:
        return r.read()


def main():
    os.makedirs(OUT, exist_ok=True)
    info = json.loads(get('https://api.polyhaven.com/assets?t=textures'))
    # Keep credits written by other steps (the sky HDRI).
    cpath = os.path.join(DATA, 'credits.json')
    credits = json.load(open(cpath)) if os.path.exists(cpath) else {}
    for group, slugs in MATERIALS.items():
        sizes = [n for n in SIZES if n <= MAX_SIZE.get(group, SIZES[-1])]
        for slug in slugs:
            done = os.path.join(OUT, f'{slug}_ar_{sizes[-1] // 2}.jpg')
            meta = info[slug]
            credits[slug] = {'name': meta['name'], 'authors': list(meta['authors'].keys()), 'licence': 'CC0', 'url': f'https://polyhaven.com/a/{slug}', 'group': group}
            if os.path.exists(done):
                print('have', slug); continue
            files = json.loads(get(f'https://api.polyhaven.com/files/{slug}'))
            res = '4k' if sizes[-1] >= 4096 else '2k'
            pick = lambda key: files[key][res]['jpg']['url']
            print('fetch', slug, flush=True)
            col = Image.open(io.BytesIO(get(pick('Diffuse')))).convert('RGB')
            nor = Image.open(io.BytesIO(get(pick('nor_gl')))).convert('RGB')
            arm = Image.open(io.BytesIO(get(pick('arm')))).convert('RGB')
            disp = Image.open(io.BytesIO(get(pick('Displacement')))).convert('L')
            nr, ng, _ = nor.split()
            ao, rough, _ = arm.split()
            for n in sizes:
                rs = lambda im, s=n: im.resize((s, s), Image.LANCZOS)
                rs(col).save(os.path.join(OUT, f'{slug}_col_{n}.jpg'), quality=88, optimize=True)
                Image.merge('RGB', (rs(nr), rs(ng), rs(disp))).save(os.path.join(OUT, f'{slug}_nh_{n}.jpg'), quality=92, optimize=True)
                h = max(256, n // 2)
                Image.merge('RGB', (rs(ao, h), rs(rough, h), Image.new('L', (h, h), 0))).save(os.path.join(OUT, f'{slug}_ar_{h}.jpg'), quality=88, optimize=True)
    os.makedirs(DATA, exist_ok=True)
    for fn in sorted(os.listdir(OUT)):
        if not fn.endswith('.jpg'):
            continue
        name = 'pbr/' + fn[:-4]
        b64 = base64.b64encode(open(os.path.join(OUT, fn), 'rb').read()).decode()
        with open(os.path.join(DATA, fn[:-4] + '.js'), 'w') as f:
            f.write('(window.__TWA=window.__TWA||{})[' + json.dumps(name) + ']="data:image/jpeg;base64,' + b64 + '";\n')
    with open(cpath, 'w') as f:
        json.dump(credits, f, indent=1)
    print('done', len(credits))


if __name__ == '__main__':
    sys.exit(main())
