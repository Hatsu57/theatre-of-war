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
BEST = {'norman': .9, 'swiss': .9, 'hussite': .52}   # the better-equipped man of a few tried
out = []
for i, (id, nation, year, name, more) in enumerate(L): out.append(dict(id=id, nation=nation, year=year, name=name, seed=BEST.get(id, round((0.137 + i * 0.6180339) % 1, 3)), wear=0.42, **more))
json.dump(out, open(sys.argv[1], 'w'))
# contact sheets for the test bench
if len(sys.argv) > 2:
    for k in range(0, len(out), 10): json.dump(dict(w=1900, h=620, gap=.9, eye=[0.2, 1.3, 9], at=[0, 1.02, 0], fov=15.5, figs=[dict(f, r=.35, steps=20) for f in out[k:k + 10]]), open(f'{sys.argv[2]}/s{k // 10}.json', 'w'))
print(len(out))
