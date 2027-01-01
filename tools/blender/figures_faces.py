# The faces of the men. MakeHuman (CC0) keeps every change of a face as a list of moved points; here twelve men are put
# together from them, and how each differs from the face all soldiers were modelled with is drawn round the head as a
# small map (angle round the head, height). The website mixes two of them for every man, so no two look alike.
# Run: python3 figures_faces.py <fig dir> <mpfb targets dir> <out dir>      (numpy only)
import sys, gzip, base64, json, os, numpy as np
FIG, TG, OUT = sys.argv[1:4]
z = np.load(FIG + '/body.npz'); P, F = z['P'], z['F']; N = len(P)
K = .1 / 1.72; SY = 1.04                                   # decimetres of MakeHuman to heights of a man; the head was set a little taller
def target(name):
    d = np.zeros((N, 3))
    for line in gzip.open(f'{TG}/{name}.target.gz', 'rt'):
        q = line.split()
        if len(q) == 4 and not q[0].startswith('#'): d[int(q[0])] = [float(x) for x in q[1:]]
    return d * [K, K * SY, K]
both = lambda n: target(n.replace('/', '/l-', 1)) + target(n.replace('/', '/r-', 1))
M = lambda r, a: target(f'macrodetails/{r}-male-{a}')
BASE = sum(w * ((1 - .12) * M(r, 'young') + .12 * M(r, 'old')) for r, w in (('caucasian', .84), ('asian', .08), ('african', .08)))
def man(race, age, **t):
    """race: shares; age: 0 a young man, 1 an old one; then single features, each with its strength."""
    d = sum(w * ((1 - age) * M(r, 'young') + age * M(r, 'old')) for r, w in race.items()) - BASE
    for n, k in t.items():
        n = n.replace('__', '/').replace('_', '-'); d += k * (both(n[2:]) if n.startswith('2/') else target(n))
    return d
C, A, B = 'caucasian', 'asian', 'african'
MEN = [ # the first five for the north and west, then the south and east, then the steppe; the last is a weathered old soldier of anywhere
  man({C: 1}, .05, head__head_oval=.5, nose__nose_point_up=.5, chin__chin_width_decr=.5, nose__nose_scale_horiz_decr=.35),
  man({C: 1}, .30, head__head_square=.75, chin__chin_width_incr=.7, chin__chin_prominent_incr=.6, nose__nose_width1_incr=.6, nose__nose_hump_incr=.5),
  man({C: 1}, .45, head__head_fat_incr=.55, head__head_round=.45, nose__nose_volume_incr=.75, nose__nose_point_width_incr=.5),
  man({C: 1}, .35, head__head_rectangular=.6, head__head_fat_decr=.6, nose__nose_scale_vert_incr=.5, nose__nose_hump_incr=.8, chin__chin_height_incr=.4),
  man({C: 1}, .62, head__head_triangular=.4, mouth__mouth_scale_vert_decr=.5, nose__nose_point_down=.5, eyebrows__eyebrows_trans_down=.5, chin__chin_cleft_incr=.7),
  man({C: .86, B: .14}, .15, nose__nose_hump_incr=.85, nose__nose_point_down=.45, nose__nose_scale_depth_incr=.45, head__head_oval=.45, mouth__mouth_lowerlip_volume_incr=.4),
  man({C: .9, A: .1}, .42, nose__nose_curve_convex=.8, nose__nose_width2_incr=.5, head__head_rectangular=.4, eyebrows__eyebrows_trans_down=.4, chin__chin_prominent_incr=.4),
  man({C: .7, B: .3}, .28, nose__nose_width3_incr=.4, mouth__mouth_upperlip_volume_incr=.4, head__head_square=.35),
  man({C: .9, B: .1}, .60, nose__nose_hump_incr=1, nose__nose_point_down=.7, head__head_fat_decr=.5, chin__chin_width_decr=.3),
  man({A: .85, C: .15}, .20, head__head_round=.35),
  man({A: .7, C: .3}, .50, head__head_square=.45, nose__nose_hump_incr=.4, head__head_fat_decr=.25),
  man({C: .9, A: .1}, .95, head__head_fat_decr=.5, nose__nose_volume_incr=.4),
]
W, H, A0, Y0, Y1 = 72, 56, np.radians(100), .838, .972
# where a ray from the middle of the head leaves the skin
ok = z['isbody'] & (z['BW'][:, 2] > .3) & (P[:, 1] > Y0 - .02)
T = np.array([t for f in F.tolist() for t in ([f[:3]] if f[3] < 0 else [f[:3], [f[0], f[2], f[3]]]) if all(ok[i] for i in t)])
a, b, c = (P[T[:, i]] for i in range(3)); e1, e2 = b - a, c - a
hit = np.zeros((H, W, 3), int); bar = np.zeros((H, W, 3)); far = np.zeros((H, W))
for j in range(H):
    y = Y0 + (j + .5) / H * (Y1 - Y0); o = np.array([0, y, .012])
    for i in range(W):
        t = ((i + .5) / W * 2 - 1) * A0; d = np.array([np.sin(t), 0, np.cos(t)])
        p = np.cross(d, e2); det = (e1 * p).sum(1); det[abs(det) < 1e-12] = 1e-12; s = o - a
        u = (s * p).sum(1) / det; q = np.cross(s, e1); v = (q @ d) / det; r = (e2 * q).sum(1) / det
        r = np.where((u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6) & (r > 0), r, -1); m = r.argmax()
        hit[j, i] = T[m]; bar[j, i] = [1 - u[m] - v[m], u[m], v[m]]; far[j, i] = r[m]
print('rays that miss', int((far <= 0).sum()))
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
ang = np.degrees(abs((np.arange(W) + .5) / W * 2 - 1) * A0)[None]; yy = (Y0 + (np.arange(H) + .5) / H * (Y1 - Y0))[:, None]
# only the face changes: hats, hoods, chin straps and collars were fitted to the head as it is
mask = (1 - ss(48, 80, ang)) * ss(.846, .872, yy) * (1 - ss(.944, .964, yy))
E = []
# (the peoples' shapes also change a man's height: every head is first laid on the modelled one, by the skull and the nape)
sk = z['isbody'] & (z['BW'][:, 2] > .6) & ((P[:, 1] > .955) | ((P[:, 2] < .01) & (P[:, 1] > .87)))
def laid(d):
    a, b = P[sk] + d[sk], P[sk]; ca, cb = a.mean(0), b.mean(0); u, s, vt = np.linalg.svd((a - ca).T @ (b - cb)); k = s.sum() / ((a - ca) ** 2).sum()
    return k * (P + d - ca) @ (u @ vt) + cb - P
for d in MEN:
    d = laid(d)
    g = (d[hit] * bar[..., None]).sum(2)
    for _ in range(2): g = (g * 2 + np.pad(g, ((1, 1), (0, 0), (0, 0)), 'edge')[2:] + np.pad(g, ((1, 1), (0, 0), (0, 0)), 'edge')[:-2] + np.pad(g, ((0, 0), (1, 1), (0, 0)), 'edge')[:, 2:] + np.pad(g, ((0, 0), (1, 1), (0, 0)), 'edge')[:, :-2]) / 6
    g = (g + g[:, ::-1] * [-1, 1, 1]) / 2 * mask[..., None]; E.append(g)
E = np.array(E); S = float(abs(E).max()); print('most', [round(float(abs(e).max()) * 1750, 1) for e in E], 'mm')
os.makedirs(OUT, exist_ok=True)
json.dump(dict(w=W, h=H, n=len(E), a=float(A0), y0=Y0, y1=Y1, s=S, bin=base64.b64encode(np.round(E / S * 127).astype('i1').tobytes()).decode()), open('/tmp/faces.tmp', 'w'), separators=(',', ':'))
open(OUT + '/faces.js', 'w').write('(window.__TWA=window.__TWA||{})["models/faces"]=' + open('/tmp/faces.tmp').read() + ';'); os.remove('/tmp/faces.tmp')
print('bytes', os.path.getsize(OUT + '/faces.js'))
