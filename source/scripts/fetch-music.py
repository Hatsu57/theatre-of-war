#!/usr/bin/env python3
"""Downloads the free-licence recordings used by the music engine.

Sources
  * Internet Archive items. Each item's licence is read from archive.org metadata at build time and
    the build refuses anything that is not a Creative Commons public-domain mark / CC0 / CC BY /
    CC BY-SA (no NC, no ND, no missing licence). Most are Library of Congress National Jukebox
    transfers of 78 rpm discs recorded 1904-1924 (public domain in the US under the Music
    Modernization Act, and past the 70-year term for recordings in the EU/UK). The rest are Musopen
    recordings (commissioned and released as public domain / CC0) and performers who released their
    own recordings as CC0 / public domain.
  * Wikimedia Commons, for the one track already fetched from there (Seikilos, CC BY-SA 2.5); its
    credit is kept from the earlier Commons run.

Each recording is trimmed, faded and loudness-normalised to MP3 in .cache/audio-final/<key>.mp3 and
credited (performer, licence, source page) in src/data/generated/music-credits.json.

Usage: python3 scripts/fetch-music.py
"""
import json, os, re, subprocess, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, '.cache', 'music')
OUT = os.path.join(ROOT, '.cache', 'audio-final')
CREDITS = os.path.join(ROOT, 'src', 'data', 'generated', 'music-credits.json')
UA = 'TheatreOfWar-build/1.0'

LOC = 'Library of Congress National Jukebox transfer'
MDVD = 'Musopen-DVD.zip/Musopen DVD/'
# key, archive.org item, file inside the item (zip members as "x.zip/inner/path"), title shown,
# performer, start s, max length s, culture/era tags
IA_TRACKS = [
    ('byzantine-soma', 'EdwardYongPaschalChants', 'SomaKhristouTheBodyofChristGreekByzantineChant.mp3',
     'Sōma Christou (Greek Byzantine chant)', 'Edward Yong', 0, 101, ['byzantine', 'orthodox', 'early-medieval']),
    ('galician-chant', 'EdwardYongPaschalChants', 'PlotiyuUsnuvThouDidstSleepAsAMortalManSlavonicGalicianChant.mp3',
     'Plotiyu usnuv (Slavonic Galician chant)', 'Edward Yong', 0, 68, ['orthodox', 'russia']),
    ('handel-fireworks', 'HandelMusicForTheRoyalFireworks2011', '08Overture.mp3',
     'Handel, Music for the Royal Fireworks: Overture (1749)', 'Paul Ayres', 0, 136, ['absolutism', 'britain']),
    ('handel-rejoicing', 'HandelMusicForTheRoyalFireworks2011', '09TheRejoicing.mp3',
     'Handel, Music for the Royal Fireworks: La Réjouissance (1749)', 'Paul Ayres', 0, 99, ['absolutism', 'britain']),
    ('handel-menuet', 'HandelMusicForTheRoyalFireworks2011', '12Minuet.mp3',
     'Handel, Music for the Royal Fireworks: Menuet (1749)', 'Paul Ayres', 0, 116, ['absolutism', 'britain']),
    ('mozart-figaro', 'musopen-dvd', MDVD + 'Mozart - Marriage Of Figaro/Marriage of Figaro.mp3',
     'Mozart, The Marriage of Figaro: Overture (Vienna, 1786)', 'Musopen', 0, 250, ['absolutism', 'austria']),
    ('mozart-flute', 'musopen-dvd', MDVD + 'Mozart - Magic Flute Overture/Magic Flute Overture.mp3',
     'Mozart, The Magic Flute: Overture (Vienna, 1791)', 'Musopen', 0, 240, ['absolutism', 'austria']),
    ('eroica', 'musopen-dvd', MDVD + 'Beethoven - Symphony No 3 Eroica/Symphony No. 3 in E Flat Major Eroica, Op. 55 - I. Allegro con brio.mp3',
     'Beethoven, Symphony No. 3 "Eroica": I (1804, first dedicated to Bonaparte)', 'Musopen', 0, 240, ['napoleonic', 'france', 'austria', 'germany']),
    ('eroica-funebre', 'musopen-dvd', MDVD + 'Beethoven - Symphony No 3 Eroica/Symphony No. 3 in E Flat Major Eroica, Op. 55 - II. Marcia funebre Adagio assai.mp3',
     'Beethoven, "Eroica": Marcia funebre (1804)', 'Musopen', 0, 240, ['napoleonic', 'lament']),
    ('egmont', 'musopen-dvd', MDVD + 'Beethoven - Egmont Overture Op. 84/Egmont Overture Op. 84.mp3',
     'Beethoven, Egmont Overture (1810)', 'Musopen', 0, 240, ['napoleonic', 'low-countries', 'germany']),
    ('coriolan', 'musopen-dvd', MDVD + 'Beethoven - Coriolan Overture/Coriolan Overture.mp3',
     'Beethoven, Coriolan Overture (Vienna, 1807)', 'Musopen', 0, 240, ['napoleonic', 'austria']),
    ('borodin-steppes', 'musopen-dvd', MDVD + 'Borodin - In The Steppes Of Central Asia/In The Steppes of Central Asia.mp3',
     'Borodin, In the Steppes of Central Asia (1880)', 'Musopen', 0, 240, ['russia', 'steppe', 'nationalism']),
    ('rimsky-easter', 'musopen-dvd', MDVD + 'Rimsky Korsakov - Russian Overture/Russian Easter Festival Overture, Op. 36.mp3',
     'Rimsky-Korsakov, Russian Easter Festival Overture (1888)', 'Musopen', 0, 240, ['russia', 'orthodox', 'nationalism']),
    ('vltava', 'musopen-dvd', MDVD + 'Smetana - Vltava/Ma Vlast (My Fatherland) - Vltava.mp3',
     'Smetana, Má vlast: Vltava (Bohemia, 1874)', 'Musopen', 0, 240, ['czech', 'nationalism']),
    ('chopin-heroic', 'musopen-chopin', 'PolonaiseOp.53InAFlatMajorheroic.mp3',
     'Chopin, Polonaise in A-flat "Heroic", Op. 53 (1842)', 'Musopen', 0, 240, ['poland', 'nationalism']),
    ('marseillaise', 'loc-jukebox-650330-la-marseillaise', 'jukebox-650330_la-marseillaise.mp3',
     'La Marseillaise (recorded 1914)', "King's Military Band", 0, 167, ['france', 'napoleonic', 'nationalism', 'ww1']),
    ('overture-1812', 'loc-jukebox-422360-1812-overture', 'jukebox-422360_1812-overture.mp3',
     'Tchaikovsky, 1812 Overture (abridged, recorded 1909)', "Arthur Pryor's Band", 0, 230, ['russia', 'napoleonic']),
    ('hohenfriedberger', 'loc-jukebox-66875-hohenfriedberger-marsch', 'jukebox-66875_hohenfriedberger-marsch.mp3',
     'Hohenfriedberger Marsch (Prussia, 1745; recorded 1923)', 'Victor Military Band', 0, 182, ['prussia', 'absolutism', 'germany']),
    ('rule-britannia', 'loc-jukebox-645323-rule-britannia', 'jukebox-645323_rule-britannia.mp3',
     'Arne, Rule, Britannia! (1740; recorded 1910)', "Prince's Military Band", 0, 162, ['britain', 'absolutism', 'napoleonic', 'nationalism']),
    ('radetzky', 'loc-jukebox-125486-radetzky-march', 'jukebox-125486_radetzky-march.mp3',
     'Johann Strauss I, Radetzky March (1848; recorded 1907)', "Arthur Pryor's Band", 0, 121, ['austria', 'nationalism']),
    ('rakoczi', 'loc-jukebox-18743-r-k-czy-indul', 'jukebox-18743_r-k-czy-indul.mp3',
     'Rákóczi March (recorded 1916)', "Conway's Band", 0, 161, ['hungary', 'nationalism']),
    ('boje-tsarya', 'loc-jukebox-713141-boje-tsaria-khrani', 'jukebox-713141_boje-tsaria-khrani.mp3',
     "L'vov, Bozhe, Tsarya khrani (Russian imperial anthem, 1833; recorded 1914)", 'Columbia Military Band', 0, 197, ['russia', 'nationalism', 'ww1']),
    ('wacht-am-rhein', 'loc-jukebox-11508-die-wacht-am-rhein', 'jukebox-11508_die-wacht-am-rhein.mp3',
     'Die Wacht am Rhein (1854; recorded 1914)', 'Victor orchestra and chorus', 0, 191, ['germany', 'prussia', 'nationalism', 'ww1']),
    ('garibaldi', 'loc-jukebox-32428-inno-di-garibaldi', 'jukebox-32428_inno-di-garibaldi.mp3',
     'Olivieri, Inno di Garibaldi (1858; recorded 1919)', 'Victor Military Band', 0, 187, ['italy', 'nationalism']),
    ('turkish-medley', 'loc-jukebox-17072-medley-of-turkish-melodies', 'jukebox-17072_medley-of-turkish-melodies.mp3',
     'Medley of Turkish melodies (cimbalom, recorded 1916)', 'Joseph Moskowitz', 0, 178, ['ottoman']),
    ('tipperary', 'loc-jukebox-11094-it-s-a-long-long-way-to-tipperary', 'jukebox-11094_it-s-a-long-long-way-to-tipperary.mp3',
     "It's a Long, Long Way to Tipperary (recorded 1914)", 'Billy Murray and chorus', 0, 183, ['ww1', 'britain']),
    ('over-there', 'loc-jukebox-24786-over-there', 'jukebox-24786_over-there.mp3',
     'Cohan, Over There (recorded 1917)', 'Nora Bayes', 0, 174, ['ww1', 'usa']),
]

OK_LICENCE = re.compile(r'creativecommons\.org/(publicdomain/(mark|zero)|licenses/publicdomain|licenses/by(-sa)?/)', re.I)


def get(url, timeout=120):
    for a in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=timeout) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001
            if getattr(e, 'code', None) == 404:
                raise
            print('  retry', url[:90], getattr(e, 'code', e), flush=True)
            time.sleep(10 * (a + 1))
    raise RuntimeError('download failed: ' + url)


def licence_name(url):
    u = url.lower()
    if 'publicdomain/mark' in u or 'licenses/publicdomain' in u:
        return 'Public domain'
    if 'publicdomain/zero' in u:
        return 'CC0 1.0'
    m = re.search(r'licenses/(by(?:-sa)?)/([\d.]+)', u)
    return f'CC {m.group(1).upper()} {m.group(2)}' if m else url


def encode(src, dst, start, length):
    fade = 2.5
    af = f'afade=t=in:st=0:d=1.2,afade=t=out:st={max(0, length - fade)}:d={fade},loudnorm=I=-18:TP=-2:LRA=11'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(start), '-t', str(length), '-i', src, '-af', af,
                    '-ac', '2', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '112k', dst], check=True)
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', dst],
                                capture_output=True, text=True).stdout.strip() or 0)


def main():
    os.makedirs(RAW, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)
    credits = []
    meta_cache = {}
    for key, item, path, title, performer, start, length, tags in IA_TRACKS:
        if item not in meta_cache:
            meta_cache[item] = json.loads(get('https://archive.org/metadata/' + item, 60)).get('metadata', {})
        md = meta_cache[item]
        lic_url = str(md.get('licenseurl') or '')
        if not OK_LICENCE.search(lic_url) or re.search(r'-nc|-nd', lic_url, re.I):
            print('REJECT licence', repr(lic_url), item)
            continue
        src = os.path.join(RAW, key + os.path.splitext(path)[1].lower())
        if not os.path.exists(src):
            data = get(f'https://archive.org/download/{item}/' + urllib.parse.quote(path), 300)
            with open(src + '.part', 'wb') as f:
                f.write(data)
            os.replace(src + '.part', src)
            time.sleep(2)
        dst = os.path.join(OUT, key + '.mp3')
        dur = encode(src, dst, start, length)
        if dur < 30:  # truncated or broken source file
            print('SKIP (too short)', key, dur)
            os.remove(dst)
            continue
        year = str(md.get('date') or '')[:4]
        artist = performer + (f' ({LOC}, {year})' if item.startswith('loc-jukebox') else '')
        credits.append({'key': key, 'title': title, 'artist': artist, 'licence': licence_name(lic_url), 'licenceUrl': lic_url,
                        'source': f'archive.org/details/{item}', 'url': f'https://archive.org/details/{item}', 'tags': tags,
                        'duration': round(dur, 1)})
        print(f'{key:20s} {licence_name(lic_url):14s} {dur:6.1f}s  {artist}', flush=True)
    # Keep tracks fetched earlier from Commons (credit saved by the previous run) if their audio exists.
    keep = []
    for f in (CREDITS, CREDITS + '.partial'):
        if os.path.exists(f):
            for c in json.load(open(f)):
                if c['key'] not in {x['key'] for x in credits + keep} and os.path.exists(os.path.join(OUT, c['key'] + '.mp3')):
                    keep.append(c)
    credits = keep + credits
    with open(CREDITS, 'w') as f:
        json.dump(credits, f, ensure_ascii=False, indent=1)
    print('tracks', len(credits))


if __name__ == '__main__':
    main()
