# Packs the figure photographs (CC0: MakeHuman skin, OpenGameArt horse) as page assets.
# usage: build-figure-textures.py <skin.png> <horse.png> <public/data/models>
import sys, io, base64, json
from PIL import Image
for src, name, size in ((sys.argv[1], 'figure-skin', 2048), (sys.argv[2], 'figure-horse', 1024)):
    im = Image.open(src).convert('RGB').resize((size, size), Image.LANCZOS); b = io.BytesIO(); im.save(b, 'JPEG', quality=84, optimize=True)
    open(f'{sys.argv[3]}/{name}.js', 'w').write('(window.__TWA=window.__TWA||{})["models/%s"]=%s;' % (name, json.dumps('data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode())))
    print(name, len(b.getvalue()))
