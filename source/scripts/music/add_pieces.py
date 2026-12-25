"""Puts the pieces made by make_music.py into the website: loudness as for every recording (-18 LUFS), MP3 at
112 kbit/s, packed as data/audio-<name>.js, and credited in src/data/generated/music-credits.json.
Run: python3 scripts/music/add_pieces.py <folder with the .flac files>"""
import base64, json, os, re, subprocess, sys
root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); src = sys.argv[1]
cp = f'{root}/src/data/generated/music-credits.json'; credits = json.load(open(cp)); pieces = json.load(open(f'{root}/scripts/music/pieces.json')); new = []
def ff(*a): return subprocess.run(['ffmpeg', '-hide_banner', '-y', *a], capture_output=True, text=True, check=True).stderr
def loud(f): t = ff('-i', f, '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-'); return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', t)[-1]), float(re.findall(r'Peak:\s+(-?[\d.]+) dBFS', t)[-1])
for p in pieces:
    f, mp3 = f"{src}/{p['name']}.flac", f"{src}/{p['name']}.web.mp3"
    gain = -18 - loud(f)[0]; ff('-i', f, '-map_metadata', '-1', '-af', f'volume={gain:.2f}dB', '-ar', '48000', '-b:a', '112k', mp3)
    d = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp3], capture_output=True, text=True).stdout)
    js = f'(window.__TWA=window.__TWA||{{}})["audio-{p["name"]}"]="data:audio/mpeg;base64,{base64.b64encode(open(mp3, "rb").read()).decode()}";\n'
    open(f'{root}/public/data/audio-{p["name"]}.js', 'w').write(js)
    new.append(dict(key=p['name'], title=p['title'], artist='Composed by ACE-Step 1.5, an open-source music model', licence='Original; made for this website (ACE-Step: MIT licence)',
                    source='github.com/ace-step/ACE-Step-1.5', url='https://github.com/ace-step/ACE-Step-1.5', tags=p['tags'], duration=round(d, 1)))
    print(p['name'], f'{d:.1f}s', 'now LUFS, peak', loud(mp3), f'{len(js) / 1e6:.2f} MB')
old = [c for c in credits if c['key'] not in {n['key'] for n in new}]
for c in old: c['licence'] = c['licence'].replace('generated for this app', 'generated for this website')
json.dump(new + old, open(cp, 'w'), indent=1, ensure_ascii=False)
