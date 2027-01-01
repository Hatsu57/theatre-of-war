# The soldiers of the gallery -> figures.json (bake.js) ; era, people and name are shown on the website (src/data/soldiers.js).
import json, sys
W, A = dict(anim=[1.15, 1, 0, 0]), dict(aim=1)   # marching, taking aim
L = [
 ('legionary', 'rome', 120, 'Roman legionary', {}), ('late-roman', 'rome', 378, 'Late Roman infantryman', {}), ('goth', 'germanic', 378, 'Gothic warrior', dict(anim=[0, 0, 1, 0])),
 ('byzantine-550', 'byzantine', 550, 'Eastern Roman infantryman', {}), ('sasanian', 'persian', 636, 'Sasanian Persian infantryman', {}), ('arab-636', 'arab', 636, 'Arab infantryman of the early conquests', {}), ('frank', 'france', 732, 'Frankish warrior', {}), ('viking', 'viking', 878, 'Norse warrior', {}), ('saxon', 'saxon', 878, 'West Saxon warrior', {}),
 ('norman', 'france', 1066, 'Norman infantryman', {}), ('crusader', 'crusader', 1187, 'Crusader man-at-arms', {}), ('ayyubid', 'arab', 1187, 'Ayyubid soldier', {}), ('mongol', 'steppe', 1241, 'Mongol archer', dict(kind='arch')), ('teutonic', 'teutonic', 1242, 'Teutonic knight', {}), ('rus', 'russia', 1242, 'Rus warrior', {}), ('mamluk', 'arab', 1260, 'Mamluk soldier', {}),
 ('swiss', 'swiss', 1386, 'Swiss foot soldier', {}), ('pole-1410', 'poland', 1410, 'Polish man-at-arms', {}), ('english-archer', 'britain', 1415, 'English longbowman', dict(kind='arch')), ('french-knight', 'france', 1415, 'French man-at-arms', {}), ('hussite', 'generic', 1420, 'Hussite fighter', dict(names='hussites')), ('janissary', 'ottoman', 1453, 'Ottoman janissary', {}), ('azab', 'azab', 1453, 'Ottoman azab', {}), ('byzantine-1453', 'byzantine', 1453, 'Defender of Constantinople', {}),
 ('landsknecht', 'germany', 1525, 'Landsknecht', {}), ('spaniard', 'spain', 1525, 'Spanish pikeman', {}), ('janissary-1526', 'ottoman', 1526, 'Ottoman janissary with handgun', {}), ('swede-1632', 'sweden', 1632, 'Swedish infantryman', {}), ('newmodel', 'britain', 1645, 'New Model Army infantryman', {}),
 ('french-1709', 'france', 1709, 'French infantryman', {}), ('swede-1709', 'sweden', 1709, 'Carolean infantryman', {}), ('russian-1709', 'russia', 1709, 'Infantryman of Peter the Great', {}), ('redcoat-1745', 'britain', 1745, 'British redcoat', {}), ('prussian-1757', 'prussia', 1757, 'Prussian musketeer', A), ('austrian-1757', 'austria', 1757, 'Austrian musketeer', {}),
 ('french-1812', 'france', 1812, 'French fusilier', {}), ('british-1815', 'britain', 1815, 'British infantryman', A), ('highlander', 'scotland', 1815, 'Highland infantryman', {}), ('russian-1812', 'russia', 1812, 'Russian infantryman', {}), ('prussian-1815', 'prussia', 1815, 'Prussian infantryman', W), ('austrian-1809', 'austria', 1809, 'Austrian infantryman', {}),
 ('russian-1854', 'russia', 1854, 'Russian infantryman', {}), ('redshirt', 'italy', 1860, 'Garibaldian redshirt', dict(names='redshirts')), ('prussian-1870', 'prussia', 1870, 'Prussian infantryman', {}), ('french-1870', 'france', 1870, 'French infantryman', W), ('ottoman-1877', 'ottoman', 1877, 'Ottoman infantryman', {}),
 ('french-1914', 'france', 1914, 'French infantryman', {}), ('german-1916', 'germany', 1916, 'German infantryman', {}), ('british-1916', 'britain', 1916, 'British Tommy', W), ('french-1916', 'france', 1916, 'French poilu', {}), ('ottoman-1915', 'ottoman', 1915, 'Ottoman infantryman at Gallipoli', A), ('russian-1916', 'russia', 1916, 'Russian infantryman', {}),
 ('pole-1920', 'poland', 1920, 'Polish infantryman', {}), ('republican', 'spain', 1937, 'Spanish Republican soldier', {}),
 ('finn', 'finland', 1939, 'Finnish infantryman', A), ('german-1943', 'germany', 1943, 'German infantryman', {}), ('soviet', 'ussr', 1943, 'Red Army infantryman', {}), ('british-1944', 'britain', 1944, 'British infantryman', {}), ('american', 'usa', 1944, 'American infantryman', W),
]
# horsemen (coat: bake.js) and officers (dress: src/components/diorama/officers.js)
walk, halt = dict(anim=[1.0, 1, 0, 0]), {}
H = [
 ('roman-horse', 'rome', 120, 'Roman auxiliary horseman', dict(coat=.1, az=32)), ('hun', 'steppe', 451, 'Hunnic horse archer', dict(coat=.7, bow=1)), ('savaran', 'persian', 636, 'Sasanian armoured horseman', dict(coat=.85, az=32)), ('arab-horse', 'arab', 636, 'Arab horseman of the early conquests', dict(coat=.95, az=32)),
 ('norman-knight', 'france', 1066, 'Norman knight', dict(coat=.5, az=32)), ('crusader-knight', 'crusader', 1187, 'Crusader knight', dict(coat=.1, az=32, cloth='#d9d2c0')), ('mongol-horse', 'steppe', 1241, 'Mongol horse archer', dict(coat=.1, bow=1)), ('teutonic-knight', 'teutonic', 1242, 'Teutonic knight', dict(coat=.85, az=32, cloth='#d9d2c0')), ('mamluk-horse', 'arab', 1260, 'Mamluk horseman', dict(coat=.7, az=32)),
 ('french-horse', 'france', 1415, 'French knight on horseback', dict(shut=1, coat=.5, cloth='#26407a')), ('sipahi', 'ottoman', 1453, 'Ottoman sipahi', dict(coat=.95, az=32)), ('cuirassier-1632', 'germany', 1632, 'Imperial cuirassier', dict(coat=.85, dress='cuirassier1632', cloth='#5a1c1c')), ('ironside', 'britain', 1645, 'New Model Army horseman', dict(coat=.1, dress='ironside', cloth='#5a4630')),
 ('winged-hussar', 'poland', 1683, 'Polish winged hussar', dict(coat=.7, top=3.2, dress='hussar1683', cloth='#8a1f24')), ('dragoon-1757', 'prussia', 1757, 'Prussian dragoon', dict(coat=.5, dress='dragoon1757', cloth='#7f9fbd', roll='#7f9fbd')), ('cuirassier-1812', 'france', 1812, 'French cuirassier', dict(coat=.85, dress='cuirassier1812', cloth='#26335a', roll='#dcd6c8')),
 ('cossack', 'russia', 1812, 'Don Cossack', dict(coat=.7, dress='cossack', cloth='#27304a', roll='#8a7c62')), ('scots-grey', 'britain', 1815, 'Trooper of the Scots Greys', dict(coat=.95, dress='grey', cloth='#26335a', roll='#9c2a22')), ('uhlan', 'prussia', 1870, 'Prussian uhlan', dict(coat=.1, top=3.75, dress='uhlan', cloth='#26355c', roll='#3b3d42')),
 ('cuirassier-1914', 'france', 1914, 'French cuirassier of 1914', dict(coat=.5, dress='cuirassier1914', cloth='#26335a', roll='#26335a')), ('red-cavalry', 'ussr', 1920, 'Red cavalryman', dict(coat=.1, dress='redhorse', cloth='#6b6a52', roll='#8a8069')),
]
O = [
 ('centurion', 'rome', 120, 'Roman centurion', 'centurion'), ('aga', 'ottoman', 1453, 'Ottoman officer', 'aga'), ('landsknecht-captain', 'germany', 1525, 'Landsknecht captain', 'hauptmann'), ('swedish-officer', 'sweden', 1632, 'Swedish officer', 'swede'), ('spanish-captain', 'spain', 1643, 'Spanish captain', 'capitan'), ('parliament-officer', 'britain', 1645, 'Officer of Parliament', 'parliament'),
 ('french-officer-1745', 'france', 1745, 'French officer', 'fr1745'), ('british-officer-1745', 'britain', 1745, 'British officer', 'br1745'), ('prussian-officer-1757', 'prussia', 1757, 'Prussian officer', 'pr1757'), ('austrian-officer', 'austria', 1809, 'Austrian officer', 'at1809'), ('french-officer-1812', 'france', 1812, 'French officer', 'fr1812'), ('russian-officer', 'russia', 1812, 'Russian officer', 'ru1812'), ('british-officer-1815', 'britain', 1815, 'British officer', 'br1815'),
 ('prussian-officer-1870', 'prussia', 1870, 'Prussian officer', 'pr1870'), ('french-officer-1870', 'france', 1870, 'French officer', 'fr1870'), ('ottoman-officer', 'ottoman', 1877, 'Ottoman officer', 'ot1877'), ('french-officer-1914', 'france', 1914, 'French officer', 'fr1914'), ('british-officer-1916', 'britain', 1916, 'British officer', 'br1916'), ('german-officer', 'germany', 1916, 'German officer', 'de1916'),
 ('soviet-officer', 'ussr', 1943, 'Red Army officer', 'su1943'), ('american-officer', 'usa', 1944, 'American officer', 'us1944'),
]
FOOT = len(L)
L += [(i, n, y, t, {'kind': 'cav', 'az': -36, **m}) for i, n, y, t, m in H] + [(i, n, y, t, dict(dress=d, wear=0.2, **({'top': 2.5} if d in ('hauptmann', 'swede', 'fr1745', 'pr1757') else {}))) for i, n, y, t, d in O]
BEST = {'norman': .9, 'swiss': .9, 'hussite': .52}   # the better-equipped man of a few tried
out = []
for i, (id, nation, year, name, more) in enumerate(L): out.append(dict(id=id, nation=nation, year=year, name=name, seed=BEST.get(id, round((0.137 + i * 0.6180339) % 1, 3)), **{'wear': 0.42, **more}))
json.dump(out, open(sys.argv[1], 'w'))
# contact sheets for the test bench
if len(sys.argv) > 2:
    for k in range(0, len(out), 10): json.dump(dict(w=1900, h=620, gap=.9, eye=[0.2, 1.3, 9], at=[0, 1.02, 0], fov=15.5, figs=[dict(f, r=.35, steps=20) for f in out[k:k + 10]]), open(f'{sys.argv[2]}/s{k // 10}.json', 'w'))
print(len(out))
