"""Puts the recordings of record.py into the website: public/data/voice/<battle>.mp3 and public/data/voice-index.js."""
import glob, json, os, shutil
here = os.path.dirname(os.path.abspath(__file__)); src = os.path.join(here, 'work', 'out'); data = os.path.join(here, '..', '..', 'public', 'data')
found = sorted(glob.glob(os.path.join(src, '*.json')))
if not found: raise SystemExit('no recordings in ' + src + ': run record.py first')
os.makedirs(os.path.join(data, 'voice'), exist_ok=True)
f = os.path.join(data, 'voice-index.js'); t = open(f).read() if os.path.exists(f) else ''
index = json.loads(t[t.index(']=') + 2:].rstrip().rstrip(';')) if ']=' in t else {}
for j in found:
    i = os.path.basename(j)[:-5]; index[i] = json.load(open(j)); shutil.copyfile(os.path.join(src, i + '.mp3'), os.path.join(data, 'voice', i + '.mp3'))
open(f, 'w').write('(window.__TWA=window.__TWA||{})["voice-index"]=' + json.dumps(dict(sorted(index.items())), separators=(',', ':')) + ';')
print(len(found), 'recordings put in,', len(index), 'in all')
