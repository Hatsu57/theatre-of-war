# Headgear before 1700: helmets of iron and bronze, mail coifs, hoods, caps and felt hats. Swept surfaces like those of
# figures_headgear.py, each at three levels of detail. Run: python figures_helms.py <workdir>   (numpy only; <workdir> holds the
# body and the draped garments of figures_wear.py, whose shoulders the coifs and hoods lie on; figures_pack.py puts the parts
# into models/helms.js). Shapes after surviving pieces: the Imperial Gallic and Intercisa helmets, the Baldenheim group, the
# helmet of St Wenceslas, kettle hats and bascinets of the 14th century, the German sallet, comb morion, lobster-tailed pot.
import numpy as np, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hatlib import *
Y0 = .950  # the level of the brow, where h = 0
def cr(K, t):
    """A smooth curve through the rows of K; t counts rows."""
    K = np.asarray(K, float); n = len(K); t = np.clip(np.asarray(t, float), 0, n - 1); i = np.minimum(t.astype(int), n - 2); f = (t - i)[:, None]
    p = lambda j: K[np.clip(j, 0, n - 1)]; a, b, c, d = p(i - 1), p(i), p(i + 1), p(i + 2); m, k = (c - a) / 2, (d - b) / 2
    return b * (2 * f ** 3 - 3 * f ** 2 + 1) + m * (f ** 3 - 2 * f ** 2 + f) + c * (3 * f ** 2 - 2 * f ** 3) + k * (f ** 3 - f ** 2)
def ring(q, a, n=2.):
    """q: half width, front, back (positions), and the height at the side, in front and behind."""
    w, zf, zb, hs, hf, hb = q; c, s = np.cos(a), np.sin(a); e = 2 / n; X = np.sign(s) * np.abs(s) ** e * w; Z = (zf + zb) / 2 + np.sign(c) * np.abs(c) ** e * (zf - zb) / 2
    return np.stack([X, hs + (hf - hs) * np.clip(c, 0, 1) ** 2 + (hb - hs) * np.clip(-c, 0, 1) ** 2, Z], -1)
flat = Frame(Y0, 0.)
# ---- the body underneath: how far the face reaches in every direction, and how high the shoulders lie ----
z_ = np.load(out + '/body.npz'); BP = z_['P'][z_['isbody']]
def scalp(p):
    """How thick the hair is over a point of the skin, 0-1 (the same line as in figures_pack.py)."""
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; line = np.where(z > .06, .975, np.interp(z, [-.03, .0, .025, .045, .06], [.868, .882, .925, .94, .965])); return ss(line - .004, line + .014, y) * ~((x > .044) & (y < .95) & (z > -.002) & (z < .03))
def facemap(hair=0.):
    q = BP[(BP[:, 1] > .855) & (BP[:, 1] < .985)]; q = q[np.hypot(q[:, 0], q[:, 2] - HZ) < .09]; k_ = 1 + hair * scalp(q) / (np.hypot(q[:, 0], q[:, 2] - HZ) + 1e-9); q = np.stack([q[:, 0] * k_, q[:, 1], HZ + (q[:, 2] - HZ) * k_], -1); a = np.arctan2(q[:, 0], q[:, 2] - HZ); r = np.hypot(q[:, 0], q[:, 2] - HZ); h = q[:, 1] - Y0; ga, gh = np.linspace(-PI, PI, 73), np.linspace(-.09, .03, 31); R = np.zeros((31, 73))
    for i, y in enumerate(gh):
        for j, t in enumerate(ga): k = (np.abs((a - t + PI) % (2 * PI) - PI) < .15) & (np.abs(h - y) < .0055); R[i, j] = np.quantile(r[k], .9) if k.sum() > 1 else np.nan
    for i in range(31): k = ~np.isnan(R[i]); R[i] = np.interp(ga, ga[k], R[i][k]) if k.any() else 0
    R = np.maximum(R, np.maximum(np.roll(R, 1, 1), np.roll(R, -1, 1))); R = np.maximum(R, R[:, ::-1])
    for _ in range(3): R = (np.roll(R, 1, 1) + 2 * R + np.roll(R, -1, 1)) / 4; R[1:-1] = (R[:-2] + 2 * R[1:-1] + R[2:]) / 4
    return ga, gh, R
GA, GH, FR = facemap(); HR = facemap(.0072)[2]
def face(a, h, FR=FR):
    a = (np.asarray(a) + PI) % (2 * PI) - PI; x = (a + PI) / (2 * PI) * 72; y = np.clip((np.asarray(h) + .09) / .12 * 30, 0, 29.999); i, j = np.minimum(x.astype(int), 71), y.astype(int); u, v = x - i, y - j
    return (FR[j, i] * (1 - u) + FR[j, i + 1] * u) * (1 - v) + (FR[j + 1, i] * (1 - u) + FR[j + 1, i + 1] * u) * v
def snug(p, lo, hi, gap, near=.80, far=1.25, under=.030):
    """Draws the edge of an opening for the face (from height lo to hi) in to the skin: gap = how far it stays off."""
    t, h, r = np.abs(np.arctan2(p[:, 0], p[:, 2])), p[:, 1], np.hypot(p[:, 0], p[:, 2]) + 1e-9; w = ss(far, near, t) * ss(hi + .022, hi - .002, h) * ss(lo - under, lo - .003, h); k = 1 + (np.minimum(r, face(t, h, HR) + gap) - r) * w / r; return np.stack([p[:, 0] * k, h, p[:, 2] * k], -1)
def shoulders(names=('jack', 'mail', 'surcoat', 'brig', 'cuirass', 'tunic', 'coat')):
    n = 81; g = np.full((n, n), .60); W_ = []
    for f in names:
        d = np.load(f'{out}/w_{f}.npz'); V, F = d['P'], d['F'][:, :3]; t = V[F]; t = t[(t[:, :, 1].min(1) > .70)]
        for u, v in ((.33, .33), (0, 0), (1, 0), (0, 1), (.5, .5), (.5, 0), (0, .5)):
            p = t[:, 0] * (1 - u - v) + t[:, 1] * u + t[:, 2] * v; i, j = np.round((p[:, 0] + .20) / .005).astype(int), np.round((p[:, 2] + .20) / .005).astype(int); k = (i >= 0) & (i < n) & (j >= 0) & (j < n); np.maximum.at(g, (i[k], j[k]), p[k, 1])
        if f == 'jack': W_ = (V, d['W'])
    g = np.maximum(g, g[::-1])  # both shoulders alike
    for _ in range(3): q = np.pad(g, 1, mode='edge'); g = np.maximum(g, .985 * (q[:-2, 1:-1] + q[2:, 1:-1] + q[1:-1, :-2] + q[1:-1, 2:]) / 4 * (g < .65) + (g >= .65) * 0)
    for _ in range(4): q = np.pad(g, 1, mode='edge'); g = (4 * g + q[:-2, 1:-1] + q[2:, 1:-1] + q[1:-1, :-2] + q[1:-1, 2:]) / 8
    return g, W_
SHO, (GV, GW) = shoulders(); MAILED = shoulders(('mail',))[0]
def top(x, z, SHO=SHO):
    """Height of the clothed shoulders over a point (global x, z)."""
    u, v = np.clip((np.asarray(x) + .20) / .005, 0, 79.99), np.clip((np.asarray(z) + .20) / .005, 0, 79.99); i, j = u.astype(int), v.astype(int); a, b = u - i, v - j
    return (SHO[i, j] * (1 - a) + SHO[i + 1, j] * a) * (1 - b) + (SHO[i, j + 1] * (1 - a) + SHO[i + 1, j + 1] * a) * b
def neckweights(V):
    """Head above, chest below, just as the neck and jaw underneath turn (higher up behind than under the chin); out on the shoulder the cloth goes with whatever it lies on."""
    y, z = V[:, 1], V[:, 2]; at = lambda *q: np.interp(z, [-.03, .012, .05], q); w = np.zeros((len(V), 13)); h = ss(at(.80, .80, .838), at(.91, .892, .864), y); w[:, 1] = 1 - h; w[:, 2] = h; t = (ss(.058, .092, np.hypot(V[:, 0], V[:, 2])) * (1 - h))[:, None]; near = np.array([((GV - v) ** 2).sum(1).argmin() for v in V]); return w * (1 - t) + GW[near] * t
# ---- things riveted on ----
def dome(c, n, r, h=.45, m=8):
    """A rivet head or boss at c, facing n."""
    n = np.asarray(n, float); n /= np.linalg.norm(n); s = np.cross(n, [0, 1, 0] if abs(n[1]) < .9 else [1, 0, 0]); s /= np.linalg.norm(s); t = np.cross(n, s); a = np.arange(m) / m * 2 * PI; c = np.asarray(c, float)
    R = np.array([c + r * k * (np.cos(a)[:, None] * s + np.sin(a)[:, None] * t) + n * r * u for k, u in ((1, -.2), (.86, h * .62), (.45, h), (0, h * 1.08))]); V, F = grid(R, True); f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]) @ n; return tidy(V, F if f.sum() > 0 else F[:, ::-1])
def wall(K, a, h, up=0.):
    """A point of a bowl given by its profile rows, at angle a and height h, and the way it faces there."""
    P = sorted([(r[2], r[0], r[1]) for r in K if r[1] > 0], key=lambda q: q[0]); H = [p[0] for p in P]; k, d = np.interp(h, H, [p[1] for p in P]), np.interp(h, H, [p[2] for p in P]); e = .004; k2, d2 = np.interp(h + e, H, [p[1] for p in P]), np.interp(h + e, H, [p[2] for p in P])
    s = ((A * k2 + d2) - (A * k + d)) / e; n = np.array([np.sin(a), -s, np.cos(a)]); n /= np.linalg.norm(n); return np.array([(A * k + d) * np.sin(a), h, (B * k + d) * np.cos(a)]) + n * up, n
def rivets(K, at, r=.0019, up=0., h=.45): return join(*[dome(*wall(K, a, y, up), r, h) for a, y in at])
def around(n, h, a0=0.): return [(a0 + i / n * 2 * PI, h) for i in range(n)]
def strip(K, a, hw, h0, h1, up=.0012, th=.0016, n=9, m=2):
    """A band of metal up the side of a bowl; hw(t): half its width from the foot (0) to the top (1)."""
    H = np.linspace(h0, h1, n); R = []
    for i, y in enumerate(H): p, _ = wall(K, a, y, up); w = hw(i / (n - 1)); R.append([p + np.array([np.cos(a), 0, -np.sin(a)]) * w * s for s in np.linspace(-1, 1, m + 1)])
    return outer(slab(np.array(R), th))
def outer(g):
    """Turns a closed plate the right way out (its volume tells)."""
    V, F = g; q = V - V.mean(0); return V, (F if np.einsum('ij,ij->i', q[F[:, 0]], np.cross(q[F[:, 1]], q[F[:, 2]])).sum() > 0 else F[:, ::-1])
def cheeks(rows, clear=.0052, th=.0018, size=((9, 13), (4, 6), (2, 3)), bulge=.0012):
    """Hinged cheek pieces. rows: (h, angle of the front edge, angle of the back edge) from top to bottom, for his left; mirrored for the right."""
    g = []
    for na, nh in size:
        K = cr([(h, a, b) for h, a, b in rows], np.linspace(0, len(rows) - 1, nh)); R = []
        for h, a, b in K: t = np.linspace(0, 1, na + 1); q = a + (b - a) * t; r = face(q, h) + clear + bulge * 4 * t * (1 - t); R.append(np.stack([r * np.sin(q), h + 0 * q, r * np.cos(q)], -1))
        R = np.array(R); s = R.copy()
        for _ in range(2): s[1:-1, 1:-1] = (s[:-2, 1:-1] + s[2:, 1:-1] + s[1:-1, :-2] + s[1:-1, 2:]) / 4
        L = outer(slab(s, th)); g.append(join(L, (L[0] * [-1, 1, 1], L[1][:, ::-1])))
    return g
def bothsides(*g): return [None if l is None else join(l, (l[0] * [-1, 1, 1], l[1][:, ::-1])) for l in g]
def bowl(d=.0060, H=.0795, extra=()): return [(1, -.002, .018), (1, .0006, .0004), (1, d - .0004, -.0004), (1, d, .0010, 1), (1, d + .0003, .016), (.985, d, .033, 1), (.92, d * .84, .049), (.80, d * .62, .0615, 1), (.60, d * .38, H - .0083), (.34, d * .18, H - .0022, 1), (0, 0, H)]
# ======== Rome ========
def galea():
    fr = Frame(.951, .03); K = bowl(.0064, .0805); bk = lambda a: ss(1.45, 2.35, np.abs(np.arctan2(np.sin(a), np.cos(a))))
    nape = lambda p, a, r: np.stack([p[:, 0] * (1 + .02 * bk(a) * (r[2] < .012)), p[:, 1] - .0275 * bk(a) * np.clip(1 - r[2] / .020, 0, 1), p[:, 2]], -1); add('m_galea', fr, *body(K, nape))
    brow_ = peak(1.36, .0085, .02, .0062, .0150, th=.0040, fwd=.45, p=6, q=.6); neck = peak(1.28, .043, .34, .0056, -.0262, th=.0018, back=True, fwd=.30, p=3.2, q=.42); ears = bothsides(*[(lambda V, F: outer((V, F)))(*slab(np.array([[((A + .0062 + v * .0085 * np.cos((t - 1.62) / .30 * PI / 2) ** .5) * np.sin(t), .0005 - .0035 * v - .010 * bk(np.array([t]))[0], (B + .0062 + v * .0085 * np.cos((t - 1.62) / .30 * PI / 2) ** .5) * np.cos(t)) for t in np.linspace(1.335, 1.905, n)] for v in (0, 1)]), .0014)) for n in (9, 4)], None)
    add('m_galean', fr, *mix(neck)); C = cheeks([(-.0010, .92, 1.62), (-.012, .86, 1.70), (-.020, .80, 1.66), (-.030, .93, 1.58), (-.042, .74, 1.50), (-.054, .70, 1.38), (-.064, .84, 1.20), (-.068, .94, 1.06)]); add('m_galeac', fr, *C)
    # bronze: brow guard, ear guards, crossed bars, embossed ribs of the nape, bosses
    ribs = [join(*[tube(np.array([((A + .0068) * np.sin(t), h - .0275 * bk(np.array([t]))[0] * np.clip(1 - h / .020, 0, 1), (B + .0068) * np.cos(t)) for t in np.linspace(PI - 1.0, PI + 1.0, n)]), np.full(n, .0014), m) for h in (.0145, .0095, .0045)]) for n, m in ((17, 6), (8, 4))]
    bars = [join(*[tube(np.array([wall(K, a if y > 0 else a + PI, abs(y), .0006)[0] for y in np.concatenate([np.linspace(h0, .0800, n), -np.linspace(.0800, h1, n)[1:]])]), np.stack([np.full(2 * n - 1, .0040), np.full(2 * n - 1, .0012)], 1), m) for a, h0, h1 in ((0, .020, .012), (PI / 2, .006, .006))]) for n, m in ((10, 8), (5, 4))]
    knobs = join(rivets(K, [(.55, .009), (-.55, .009), (.98, .006), (-.98, .006)], .0040, 0, .40), *[dome((s * (face(1.15, h) + .0074) * np.sin(1.15), h, (face(1.15, h) + .0074) * np.cos(1.15)), (s, 0, .45), .0038) for s in (1, -1) for h in (-.018, -.050)])
    add('m_galeab', fr, join(brow_[0], ears[0], ribs[0], bars[0], knobs), join(brow_[1], ears[1], ribs[1], bars[1]), brow_[2])
# ======== late Rome and the age of migrations ========
def ridge():
    fr = Frame(.951, .04); K = bowl(.0060, .0790); add('m_ridge', fr, *body(K)); arc = lambda n: np.array([(0, .018 + np.cos(t) * .0632, -np.sin(t) * .0705) for t in np.linspace(-1.30, 1.36, n)])
    crest = [tube(arc(n), np.stack([np.full(n, .0028), np.interp(np.linspace(0, 1, n), [0, .1, .9, 1], [.0040, .0078, .0078, .0040])], 1), m) for n, m in ((24, 8), (11, 5), (6, 4))]
    rim = band([(1, .0056, -.0012), (1, .0076, -.0010), (1, .0080, .0045, 1), (1, .0076, .0100), (1, .0058, .0106)]); neck = [outer(slab(np.array([np.stack([(A + .0070 + .010 * v ** 2) * np.sin(t), -.0030 - .034 * v + 0 * t, (B + .0070 + .010 * v ** 2) * np.cos(t)], -1) for v in np.linspace(0, 1, m)]), .0016)) for t, m in ((np.linspace(PI - .92, PI + .92, 17), 6), (np.linspace(PI - .92, PI + .92, 8), 3), (np.linspace(PI - .92, PI + .92, 4), 2))]
    add('m_ridgen', fr, *neck); C = cheeks([(-.0010, .90, 1.78), (-.012, .84, 1.82), (-.022, .92, 1.78), (-.034, .86, 1.66), (-.047, .78, 1.48), (-.058, .80, 1.26), (-.066, .92, 1.06)]); add('m_ridgec', fr, *C)
    add('m_ridgeb', fr, join(crest[0], rim[0], rivets(K, around(18, .0045, .17), .0017, .0022)), join(crest[1], rim[1]), join(crest[2], rim[2]))
SPAN = [(1, -.002, .018), (1, .0006, .0004), (1, .0056, -.0002), (1, .0060, .012), (.985, .0062, .029, 1), (.91, .0058, .048), (.76, .0050, .066, 1), (.54, .0036, .0820), (.28, .002, .0935, 1), (.10, .001, .0975), (0, 0, .0985)]
def spangen():
    fr = Frame(.951, .04); add('m_spangen', fr, *body(SPAN, lambda p, a, r: p + np.stack([np.sin(a), 0 * a, np.cos(a)], -1) * (.0016 * np.abs(np.sin(a * 3)) * ss(.0, .03, r[2]) * ss(.095, .07, r[2]))[:, None], (48, 24, 9)))
    foot = lambda t: np.interp(t, [0, .10, .30, .65, 1], [.0150, .0100, .0062, .0050, .0036]); st = [join(*[strip(SPAN, i / 6 * 2 * PI, foot, .008, .0935, .0014, .0016, n, m) for i in range(6)]) for n, m in ((14, 2), (6, 1))]
    disc = lambda n: (lambda V, F: tidy(V, facing(V, F, (0, .09, 0))))(*grid(np.array([[(r * np.sin(t), h, r * 1.25 * np.cos(t)) for t in np.arange(n) / n * 2 * PI] for r, h in ((.0150, .0925), (.0148, .0955), (.0100, .0985), (.0036, .1000), (.0030, .1050), (.0040, .1075), (.0022, .1100), (0, .1105))]), True))
    rim = band([(1, .0052, -.0016), (1, .0076, -.0012), (1, .0082, .0060, 1), (1, .0076, .0128), (1, .0056, .0134)]); add('m_spangenb', fr, join(rim[0], st[0], disc(14), rivets(SPAN, around(24, .0060), .0014, .0026)), join(rim[1], st[1], disc(8)), rim[2])
    add('m_spangenc', fr, *cheeks([(-.0010, .84, 1.60), (-.012, .78, 1.62), (-.026, .80, 1.56), (-.040, .80, 1.44), (-.052, .82, 1.28), (-.061, .92, 1.08)]))
    add('m_nape', flat, *curtain(1.02)); WEIGHT['m_nape'] = neckweights
# ======== mail coifs and hoods ========
# rows round head and neck: half width, front, back, height at the side, in front, behind
HOOD = [(0, -.004, -.004, .0615, .0615, .0615), (.022, .024, -.034, .0570, .0570, .0570), (.0390, .0460, -.0550, .0450, .0450, .0450), (.0500, .0610, -.0665, .0260, .0260, .0260), (.0548, .0690, -.0700, .0080, .0080, .0080), (.0560, .0700, -.0692, -.0120, -.0120, -.0120), (.0553, .0700, -.0655, -.0300, -.0300, -.0300), (.0525, .0695, -.0608, -.0470, -.0470, -.0470), (.0495, .0692, -.0566, -.0620, -.0620, -.0620), (.0478, .0662, -.0538, -.0745, -.0745, -.0745), (.0474, .0615, -.0530, -.0820, -.0850, -.0835), (.0488, .0545, -.0540, -.0865, -.0940, -.0900)]
def cols(a0, na, t1=1.45):
    t = np.linspace(0, 2 * PI, na + 1); f = lambda q: np.where(q < t1, a0 + q * (t1 - a0) / t1, q); return np.where(t <= PI, f(np.minimum(t, PI)), 2 * PI - f(np.minimum(2 * PI - t, PI)))
def down(n): t = np.linspace(0, 1, n + 1); return .45 * np.cos(PI * t) + .55 * (1 - 2 * t)
def cape(a, n, L=.074, clear=.0050, last=HOOD[-1], fold=0., hem=None, side=.34):
    """From the foot of the neck down over the shoulders: the length L of cloth in front and behind, less by the share side where the arms begin."""
    P0 = ring(last, a); d = np.stack([np.sin(a), 0 * a, np.cos(a)], -1); r = np.linspace(0, .17, 341); X = P0[None] + r[:, None, None] * d[None]; X[:, :, 1] = 0; k = ss(0, .030, r)[:, None]
    Y = np.minimum(top(X[:, :, 0], X[:, :, 2] + HZ) + clear - Y0, P0[:, 1]); Y = P0[:, 1] * (1 - k) + Y * k; Y = np.minimum.accumulate(Y, 0); s = np.concatenate([np.zeros((1, len(a))), np.cumsum(np.hypot(np.diff(Y, axis=0), np.diff(r)[:, None]), 0)]); R = []; l = L * (1 - side * np.abs(np.sin(a)) ** 3)
    if hem is not None: l = l + hem(a)
    for v in np.linspace(0, 1, n + 1)[1:]:
        t = np.array([np.interp(v * l[i], s[:, i], r) for i in range(len(a))]); f = fold * v * (np.sin(a * 7 + 1.) + .6 * np.sin(a * 11 + 2.)); q = P0 + d * (t + f)[:, None]; q[:, 1] = [np.interp(t[i], r, Y[:, i]) for i in range(len(a))]; R.append(q)
    e = R[-1].copy(); e[:, 1] -= .0022; R.append(e); e = e.copy(); e -= d * .0034; e[:, 1] += .0006; R.append(e); return R
def wrap(face_, rows, na, caperows, thick=.0030, loose=None, cap=None, first=0, gap=.0022):
    """A coif or hood. face_: (highest, lowest point of the opening, half its width as an angle) or None; rows: how many above it, beside it and below."""
    K = np.array(HOOD); hf = K[:, 4]; t_of = lambda h: np.interp(-h, -hf, np.arange(len(K))); hi, lo, am = face_; hc, hh = (hi + lo) / 2, (hi - lo) / 2
    H = np.concatenate([np.linspace(first, t_of(hi), rows[0] + 1)[:-1], t_of(hc + hh * down(rows[1])), np.linspace(t_of(lo), len(K) - 1, rows[2] + 1)[1:]]); Q = cr(K, H); R = []
    for q in Q:
        a0 = am * np.sqrt(np.clip(1 - ((q[4] - hc) / hh) ** 2, 0, 1)); e = min(1., a0 / .12); a = np.concatenate([[a0, a0], cols(a0, na), [2 * PI - a0, 2 * PI - a0]]); p = snug(ring(q, a), lo, hi, gap); d = np.zeros(len(a)); d[[0, -1]] = -thick * e; d[[1, -2]] = -.0004 * e; d[[2, -3]] = .0008 * e
        r = np.hypot(p[:, 0], p[:, 2]) + 1e-9
        if loose is not None: d = d + loose(a, q[4], p)
        p[:, 0] += p[:, 0] / r * d; p[:, 2] += p[:, 2] / r * d; R.append(p)
    a = np.concatenate([[0, 0], np.linspace(0, 2 * PI, na + 1), [2 * PI, 2 * PI]])
    if cap is not None: R += cape(a, caperows, **cap)
    V, F = grid(np.array(R)); return tidy(V, facing(V, F, (0, -.02, -.01)))
def curtain(a0, size=((44, 6, 8), (18, 3, 4), (8, 2, 2))):
    """Mail hanging from a helmet's rim over the nape."""
    g = []
    for na, n1, n2 in size:
        a = np.linspace(a0, 2 * PI - a0, na + 1); Q = cr(HOOD, np.linspace(4.2, len(HOOD) - 1, n1 + 1)); R = [ring(q, a) for q in Q]; b0 = a0 * .86; b = np.linspace(b0, 2 * PI - b0, na + 1); u = np.minimum(b, 2 * PI - b) - b0
        R += cape(b, n2, L=.058, fold=.0014, hem=lambda q: -.050 * np.exp(-(u / .42) ** 2))
        for i in range(len(Q)): k = i / len(Q); R[i] = snug(ring(Q[i], a * (1 - k) + b * k), -.080, .0, .0060, 1.05, 1.60)
        V, F = grid(np.array(R)); V, F = tidy(V, facing(V, F, (0, -.02, .01))); g.append((V, F))
    return g
def coifs():
    s = ((58, (8, 13, 6), 9), (24, (4, 6, 3), 4), (10, (2, 3, 2), 2)); wave = lambda a, h, p: .0010 * np.sin(a * 5 + h * 90) * ss(-.03, -.07, h)
    add('m_coif', flat, *[wrap((.0125, -.0695, .74), r, na, c, loose=wave, cap=dict(fold=.0016), first=0) for na, r, c in s]); WEIGHT['m_coif'] = neckweights
    # the curtain of a bascinet or kettle hat: the same without its crown, tied under the chin
    def aven(na, n1, n2): a = np.linspace(0, 2 * PI, na + 1); Q = np.array(HOOD[7:]); Q[:, 3] += [.004, 0, 0, 0, 0]; Q[0, 4], Q[0, 1] = -.0690, .0690; Q[1, 4], Q[2, 4] = -.0725, -.0780; Q = cr(Q, np.linspace(0, len(Q) - 1, n1 + 1)); R = [snug(ring(q, a), -.070, -.060, .0050, .50, 1.20, .040) for q in Q] + cape(a, n2, L=.080, fold=.0018, clear=.0060); V, F = grid(np.array(R)); return tidy(V, facing(V, F, (0, -.04, -.01)))
    add('m_aven', flat, aven(56, 6, 9), aven(24, 3, 4), aven(10, 2, 2)); WEIGHT['m_aven'] = neckweights
    # a woollen hood: loose round the face, folds at the throat, a point at the back drawn out into a tail
    def soft(a, h, p):
        c = np.cos(a); f = ss(-.040, -.075, h) * (.0040 * np.sin(h * 420 + 1.4 * np.cos(a)) + .0016 * np.sin(a * 9 + 2)); return .0030 + .0022 * np.sin(a * 3 + 1) * ss(.05, .0, h) + f + .010 * np.clip(-c, 0, 1) ** 6 * ss(.055, .035, h) * ss(.0, .035, h)
    add('m_hood', flat, *[wrap((.0150, -.0790, .80), r, na, c, thick=.0050, gap=.0030, loose=soft, cap=dict(L=.092, side=.32, fold=.0034, clear=.0070, hem=lambda a: .004 * np.sin(a * 4) * np.abs(np.cos(a)))) for na, r, c in s]); WEIGHT['m_hood'] = neckweights
    tail = np.array([(0, .046, -.060), (0, .047, -.078), (.002, .038, -.090), (.004, .018, -.093), (.005, -.006, -.091), (.004, -.030, -.090), (.002, -.052, -.094), (.001, -.070, -.100)]); rr = np.array([[.012, .010], [.0125, .010], [.010, .0085], [.0086, .0070], [.0078, .0058], [.0070, .0050], [.0060, .0044], [.0022, .0018]])
    add('m_hoodt', flat, *[tube(cr(tail, np.linspace(0, 7, n)), cr(rr, np.linspace(0, 7, n)), m, True, lambda n_, m_: 1 + .10 * np.sin(np.arange(n_)[:, None] * 1.7 + np.arange(m_) / m_ * 2 * PI)) for n, m in ((22, 9), (9, 5), (4, 4))])
    # a linen cap tied under the chin, worn by itself or under helmet and hood
    add('m_arming', flat, linen(44, 18, 16), linen(20, 9, 6), linen(10, 4, 0)); WEIGHT['m_arming'] = lambda V: np.eye(13)[np.full(len(V), 2)]
def linen(na, n, m):
    t_of = lambda h: np.interp(-h, [-k[4] for k in HOOD], np.arange(len(HOOD))); m1 = max(2, round(n * .28)); m2 = max(1, round(n * .33)); Q = cr(HOOD, np.concatenate([np.linspace(0, t_of(.0230), m1 + 1)[:-1], t_of(.0230 - .023 * np.linspace(0, 1, m2 + 1)[:-1] ** 2), np.linspace(t_of(0.), 7.75, n - m1 - m2 + 1)])); R = []
    for q in Q: h = q[4]; a0 = .96 * np.sqrt(np.clip(1 - (max(h + .050, 0) / .073) ** 2, 0, 1)); a = np.concatenate([[a0], cols(a0, na), [2 * PI - a0]]); a0 = a0 if a0 > .05 else 0.; a = a if a0 else np.concatenate([[0.], cols(0., na), [2 * PI]]); p = snug(ring(q, a) * [.96, 1, .966], -.070, .023, .0014, 1.0, 1.50, .012); d = .0005 * np.sin(a * 5 + h * 80) * ss(.004, .03, np.hypot(p[:, 0], p[:, 2])) * ss(.0, .5, np.abs(np.arctan2(p[:, 0], p[:, 2]))); d[[0, -1]] = -.0021 * min(1., a0 / .12); r = np.hypot(p[:, 0], p[:, 2]) + 1e-9; p[:, 0] += p[:, 0] / r * d; p[:, 2] += p[:, 2] / r * d; p[:, 1] -= .002 + .012 * ss(-.035, -.060, h) * np.exp(-((np.abs((a + PI) % (2 * PI) - PI) - .96) / .45) ** 2); R.append(p)
    V, F = grid(np.array(R)); g = tidy(V, facing(V, F, (0, .0, 0)))
    if m:  # the band under the chin
        t = np.linspace(-1, 1, m); a, h = 1.02 * t, -.0660 - .0230 * (1 - t * t) ** .8; r = face(a, h) + .0016; C = np.stack([r * np.sin(a), h, r * np.cos(a)], -1); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; n_ = C - [0, -.050, .010]; n_ -= T * (n_ * T).sum(1)[:, None]; n_ /= np.linalg.norm(n_, axis=1)[:, None]; b = np.cross(T, n_)
        g = join(g, outer(slab(np.array([C + b * k * .0034 for k in (-1, 0, 1)]), .0012)))
    return g
# ======== the high Middle Ages ========
NASAL = [(1, -.002, .018), (1, .0008, -.0002), (1, .0066, -.0006), (1, .0070, .0100), (.99, .0066, .0250, 1), (.915, .0056, .0450), (.76, .0040, .0660, 1), (.50, .0022, .0870), (.24, .001, .1030, 1), (.08, .0004, .1105), (0, 0, .1125)]
def nasal():
    fr = Frame(.951, .05); add('m_nasal', fr, *body(NASAL, lambda p, a, r: p * [[1, 1, 1]] * (1 - .012 * np.cos(4 * a) * ss(.01, .04, r[2]) * ss(.112, .08, r[2]))[:, None] ** [1, 0, 1]))
    q = lambda h: B + .0074 + .06 * np.maximum(-h, 0) - 1.6 * np.maximum(h - .010, 0) ** 1.4; prof_ = [(.0145, .0060), (.004, .0056), (-.010, .0050), (-.026, .0056), (-.039, .0074), (-.0465, .0092), (-.0490, .0060)]
    def bar(n): P = cr(prof_, np.linspace(0, len(prof_) - 1, n)); return outer(slab(np.array([[(w * s, h, q(h) - .10 * (w * s) ** 2 / .006) for s in (-1, -.5, 0, .5, 1)] for h, w in P]), .0020))
    rim = band([(1, .0062, -.0014), (1, .0084, -.0010), (1, .0084, .0100), (1, .0064, .0106)]); st = [join(*[strip(NASAL, i / 4 * 2 * PI, lambda t: .0052 - .0022 * t, .009, .1080, .0012, .0014, n, 1) for i in range(4)]) for n in (12, 5)]
    add('m_nasalb', fr, join(rim[0], rivets(NASAL, around(20, .0046, .16), .0016, .0018)), rim[1], rim[2]); add('m_nasaln', fr, bar(13), bar(5), bar(3)); add('m_nasals', fr, st[0], st[1], None)
def kettle():
    fr = Frame(.955, .03); K = [(1, -.002, .022), (1, .0014, .0080), (1, .0080, .0036, 1), (1, .0330, -.0150), (1, .0352, -.0152, 1), (1, .0350, -.0136), (1, .0220, -.0050, 1), (1, .0110, .0036), (1, .0080, .0110, 1), (1, .0078, .0240), (.975, .0072, .0400, 1), (.89, .0060, .0555), (.72, .0044, .0690, 1), (.46, .0026, .0790), (.20, .001, .0835, 1), (0, 0, .0845)]
    add('m_kettle', fr, *[tidy(V, helmet(V, F)) for V, F in body(K, lambda p, a, r: p + np.stack([0 * a, (.0010 * np.sin(a * 2 + .6) + .0007 * np.sin(a * 5)) * (r[1] > .012), 0 * a], -1), (52, 24, 11))]); BW = [r for r in K if r[2] > .009]
    arc = lambda n: np.array([(0, .022 + np.cos(t) * .0640, -np.sin(t) * .0730) for t in np.linspace(-1.28, 1.28, n)]); keel = [tube(arc(n), np.stack([np.full(n, .0060), np.interp(np.linspace(0, 1, n), [0, .1, .9, 1], [.0012, .0022, .0022, .0012])], 1), m) for n, m in ((22, 8), (9, 4))]
    add('m_kettleb', fr, join(keel[0], band([(1, .0076, .0100), (1, .0094, .0104), (1, .0092, .0190), (1, .0074, .0196)])[0], rivets(BW, around(16, .0146, .2), .0018, .0016), rivets(BW, [(0, .036), (PI, .036), (0, .060), (PI, .060)], .0018, .0020)), join(keel[1], band([(1, .0076, .0100), (1, .0094, .0104), (1, .0092, .0190), (1, .0074, .0196)])[1]), None)
def greathelm():
    fr = Frame(.950, 0.); dip = lambda a: np.clip(np.cos(a), 0, 1) ** 2; K = [(1, .0085, .010, 1), (1, .0108, -.030, 1), (1, .0098, -.0680), (1, .0120, -.0690), (1, .0140, -.040, 1), (1, .0145, -.018), (1, .0138, .0030, 1), (1, .0122, .0230), (.97, .0100, .0440, 1), (.91, .0070, .0600), (.86, .0052, .0648, 1), (.45, .002, .0685), (0, 0, .0695)]
    def mod(p, a, r): f = np.exp(-(np.arctan2(np.sin(a), np.cos(a)) / .26) ** 2); q = p.copy(); q[:, 2] += f * .0085 * ss(.055, .02, r[2]); q[:, 1] -= dip(a) * .016 * ss(-.02, -.068, r[2]); return q
    add('m_great', fr, *[tidy(V, helmet(V, F)) for V, F in body(K, mod, (52, 24, 10))]); P = lambda a, h, u: (lambda k, d: np.stack([(A * k + d + u) * np.sin(a), h - dip(a) * .016 * ss(-.02, -.068, h), (B * k + d + u) * np.cos(a) + np.exp(-(a / .26) ** 2) * .0085 * ss(.055, .02, h)], -1))(np.interp(h, [-.068, .0230, .0440, .0600], [1, 1, .97, .91]), np.interp(h, [-.0690, -.040, -.018, .003, .0230, .0440, .0600], [.0120, .0140, .0145, .0138, .0122, .0100, .0070]))
    def patch(a0, a1, h0, h1, u, th, na, nh): a = np.linspace(a0, a1, na + 1); return outer(slab(np.array([P(a, np.full(na + 1, h), u) for h in np.linspace(h0, h1, nh + 1)]), th))
    cross = join(*[patch(-1.45, 1.45, h0, h1, .0014, .0018, 26, 1) for h0, h1 in ((.0052, .0112), (-.0118, -.0058))], patch(-.10, .10, -.066, .056, .0015, .0018, 4, 16), rivets([(1, .0120, -.0690), (1, .0140, -.040), (1, .0145, -.018), (1, .0138, .003), (1, .0122, .023), (.97, .010, .044), (.91, .007, .06)], [(s * (.30 + .23 * i), h) for s in (1, -1) for i in range(5) for h in (.0082, -.0088)], .0016, .0012))
    add('m_greatb', fr, cross, join(*[patch(-1.45, 1.45, h0, h1, .0014, .0018, 10, 1) for h0, h1 in ((.0052, .0112), (-.0118, -.0058))], patch(-.12, .12, -.066, .056, .0015, .0018, 2, 6)), None)
    holes = [dome(P(np.array([s * (.30 + .115 * i)]), np.array([-.024 - .0095 * j - .003 * (i % 2)]), .0002)[0], (s * np.sin(.3 + .115 * i), 0, np.cos(.3)), .0017, .12, 6) for s in (-1,) for i in range(4) for j in range(4)]
    add('m_greatd', fr, join(*[patch(s * .13, s * 1.02, -.0052, .0046, .0006, .0008, 10, 1) for s in (1, -1)], *holes), join(*[patch(s * .13, s * 1.02, -.0052, .0046, .0008, .0008, 4, 1) for s in (1, -1)]), None)
BASC = [(0, -.030, -.030, .0935, .0935, .0935), (.0150, -.0085, -.0480, .0893, .0890, .0893), (.0285, .0150, -.0610, .0790, .0785, .0790), (.0415, .0385, -.0705, .0630, .0620, .0625), (.0515, .0570, -.0762, .0440, .0430, .0435), (.0576, .0685, -.0782, .0245, .0240, .0240), (.0600, .0732, -.0775, .0075, .0080, .0070), (.0606, .0735, -.0748, -.0100, -.0080, -.0105), (.0600, .0720, -.0708, -.0270, -.0250, -.0285), (.0580, .0700, -.0668, -.0425, -.0400, -.0450), (.0566, .0690, -.0650, -.0530, -.0500, -.0560)]
def bascinet():
    fr = flat; K = BASC
    def make(na, n):
        Q = cr(K, np.linspace(0, len(K) - 1, n + 1)); R = []
        for q in Q: h = q[4]; a0 = .66 * np.sqrt(np.clip(1 - ((h + .026) / .036) ** 2, 0, 1)) if h > -.026 else .66; e = min(1., a0 / .12); a = np.concatenate([[a0, a0], cols(a0, na), [2 * PI - a0, 2 * PI - a0]]); p = ring(q, a); d = np.zeros(len(a)); d[[0, -1]] = -.0040 * e; d[[1, -2]] = -.0002 * e; d[[2, -3]] = .0010 * e; r = np.hypot(p[:, 0], p[:, 2]) + 1e-9; p[:, 0] += p[:, 0] / r * d; p[:, 2] += p[:, 2] / r * d; R.append(p)
        V, F = grid(np.array(R)); return tidy(V, facing(V, F, (0, .01, -.01)))
    add('m_basc', fr, make(52, 30), make(24, 14), make(10, 7)); rim = lambda na, m: join(*[(lambda P: tube(P, np.stack([np.full(len(P), .0016), np.full(len(P), .0042)], 1), m, True))(ring((.0590, .0700, -.0668, -.0440, -.0420, -.0470), np.linspace(.70, 2 * PI - .70, na)))])
    add('m_bascb', fr, join(rim(40, 6), *[dome(ring((.0606, .0712, -.0684, -.0440, -.0420, -.0470), np.array([t]))[0], (np.sin(t), 0, np.cos(t)), .0022, .8, 7) for t in np.linspace(.80, 2 * PI - .80, 15)]), rim(16, 4), None)
    # the dog-faced visor of about 1380-1420: its edge lies on the skull round the face, its cheeks run out to a snout
    hk = np.array([k[4] for k in K])
    def skull(a, h, up): a, h = np.broadcast_arrays(np.atleast_1d(np.asarray(a, float)), np.asarray(h, float)); Q = cr(K, np.interp(-h, -hk, np.arange(len(K)))); p = np.concatenate([ring(q, t[None]) for q, t in zip(Q, a)]); r = np.hypot(p[:, 0], p[:, 2]); p[:, 1] = h; p[:, 0] *= 1 + up / r; p[:, 2] *= 1 + up / r; return p
    tip = np.array([0, -.0330, .1350]); c0 = np.array([0, -.0215, 0])
    def snout(u, v):
        E = skull(1.14 * np.sin(u), -.0200 + np.where(np.cos(u) > 0, .0420, .0400) * np.sign(np.cos(u)) * np.abs(np.cos(u)) ** .9, .0030); r = (1 - v ** 1.55) ** .95; q = E.copy(); q[:, 0] = E[:, 0] * r; q[:, 1] = (E[:, 1] - c0[1]) * r + c0[1] + (tip[1] - c0[1]) * v; q[:, 2] = E[:, 2] + (tip[2] - E[:, 2]) * v ** (1.12 - .30 * np.abs(np.sin(u)) ** 2); return q
    def visor(nu, nv): u = np.arange(nu) / nu * 2 * PI; R = [snout(u, v) for v in np.linspace(0, 1, nv + 1)]; lip = snout(u, 0.) * [.965, 1, .965] + [0, 0, -.0006]; lip[:, 1] = c0[1] + (lip[:, 1] - c0[1]) * .97; V, F = grid(np.array([lip] + R), True); return tidy(V, facing(V, F, (0, -.03, .05)))
    D = np.concatenate([snout(np.linspace(-PI, PI, 361), v) for v in np.linspace(.02, .99, 160)])
    def on(x, y, up=0.): d = (D[:, 0] - x) ** 2 + (D[:, 1] - y) ** 2 + (D[:, 2] < .05) * 1.; k = np.argsort(d)[:5]; w = 1 / (d[k] + 1e-9); return np.array([x, y, (D[k, 2] * w).sum() / w.sum() + up])
    slit = lambda s, up, y, n: np.array([on(s * x, y - .16 * max(0, x - .010) ** 1.1, up) for x in np.linspace(.0065, .0370, n)])
    def arm(n): a = np.linspace(.98, 1.56, n); g = outer(slab(np.array([skull(a, np.interp(a, [.98, 1.20, 1.48, 1.56], [-.0066, -.0040, -.0036, -.0010]) * s + .0010 + .0020 * (a - .98), .0046) for s in (-1, 0, 1)]), .0018)); return join(g, (g[0] * [-1, 1, 1], g[1][:, ::-1]))
    lips = lambda n, m: join(*[tube(slit(s, .0006, y, n), np.full(n, .0023), m) for s in (1, -1) for y in (.0020, -.0058)]); pins = [dome(skull(s * 1.53, .0021, .0048)[0], (s * np.sin(1.53), 0, np.cos(1.53)), .0050) for s in (1, -1)]; add('m_visor', fr, join(visor(40, 16), lips(9, 6), arm(9), *pins), join(visor(18, 7), arm(4)), visor(9, 3))
    dots = [dome(on(-(.0105 + .0056 * (i % 4) + .0028 * ((i // 4) % 2)), -.0215 - .0056 * (i // 4), .0002), (-.45, 0, 1), .0013, .1, 6) for i in range(16)]; add('m_visord', fr, join(*[tube(slit(s, .0004, -.0019, 9), np.stack([np.full(9, .0016), np.full(9, .0011)], 1), 5) for s in (1, -1)], *dots), join(*[tube(slit(s, .0010, -.0019, 4), np.full(4, .0014), 4) for s in (1, -1)]), None)
def sallet():
    fr = Frame(.951, .03); w_ = lambda a: np.abs(np.arctan2(np.sin(a), np.cos(a))); bk = lambda a: ss(1.7, 3.05, w_(a)); fro = lambda a: ss(1.15, .75, w_(a)); D = lambda a: .0305 + .0110 * ss(.8, 1.7, w_(a)) + .0110 * bk(a)
    K = [(0, 0, .0815), (.34, .0016, .0795, 1), (.62, .0036, .0730), (.82, .0054, .0610, 1), (.94, .0068, .0460), (.99, .0076, .0290, 1), (1, .0082, .0120)]
    def make(na, lv, nv):
        a = np.arange(na) / na * 2 * PI; R = []
        for r in K:
            if len(r) > 3 and lv: continue
            keel = .0032 * np.exp(-((A * r[0] * np.sin(a)) / .0075) ** 2) * ss(.02, .05, r[2]); R.append(np.stack([(A * r[0] + r[1]) * np.sin(a), r[2] + keel, (B * r[0] + r[1]) * np.cos(a)], -1))
        def low(v, o=0.): e = .0082 + .0030 * fro(a) * ss(.0, .3, v) + .0040 * v * (1 - fro(a)) + .052 * bk(a) ** 1.5 * v ** 1.5 + o; return np.stack([(A + e * (1 - .55 * bk(a))) * np.sin(a), .0120 - D(a) * v, (B + e) * np.cos(a)], -1)
        R += [low(v) for v in np.linspace(0, 1, nv + 1)[1:]]; R += [low(1.012, -.0014), low(.98, -.0040), low(.3, -.0060)]; V, F = grid(np.array(R), True); return tidy(V, helmet(V, F))
    add('m_sallet', fr, make(56, 0, 9), make(26, 1, 4), make(12, 1, 2)); a = lambda n: np.linspace(-.98, .98, n); at = lambda n, h, o: np.stack([(A + .0112 + o) * np.sin(a(n)), h + 0 * a(n), (B + .0112 + o) * np.cos(a(n))], -1)
    add('m_salletd', fr, tube(at(22, -.0006, .0004), np.stack([np.full(22, .0010), np.full(22, .0017)], 1), 5), tube(at(8, -.0006, .0010), np.full(8, .0016), 4), None)
    add('m_salletb', fr, join(*[tube(at(22, h, .0002), np.full(22, .0015), 6) for h in (.0024, -.0036)], rivets([(1, .0082, .0120), (.99, .0076, .029)], around(12, .0160, .26), .0021, .0006)), None, None)
    BEV = [(.0560, .0745, -.0100, -.0420, -.0290, -.0420), (.0588, .0775, -.0100, -.0520, -.0420, -.0520), (.0585, .0765, -.0100, -.0640, -.0580, -.0640), (.0560, .0690, -.0100, -.0760, -.0720, -.0760), (.0580, .0640, -.0100, -.0860, -.0850, -.0860), (.0690, .0690, -.0100, -.0930, -.0990, -.0940), (.0800, .0760, -.0100, -.0990, -.1150, -.1000)]
    def bevor(na, n): Q = cr(BEV, np.linspace(0, len(BEV) - 1, n + 1)); t = np.linspace(-1.60, 1.60, na + 1); R = [ring(q, t) + np.stack([0 * t, 0 * t, .0045 * np.exp(-(t / .16) ** 2)], -1) for q in Q]; return outer(slab(np.array(R), .0020))
    add('m_bevor', flat, bevor(28, 14), bevor(12, 6), bevor(6, 2)); WEIGHT['m_bevor'] = neckweights
# ======== the 16th and 17th centuries ========
def brimmed(K, L, up, n=(52, 24, 11)):
    """A bowl with a brim: rows with a fifth number stand that share of L(a) out, a sixth: how far below or above."""
    f = lambda p, a, r: p if len(r) < 5 else np.stack([p[:, 0] + np.sin(a) * L(a) * r[4], p[:, 1] + up(a) * abs(r[4]) ** 1.5 + r[5], p[:, 2] + np.cos(a) * L(a) * r[4]], -1); return [tidy(V, helmet(V, F)) for V, F in body(K, f, n)]
def morion():
    fr = Frame(.955, .02); L = lambda a: .0170 + .0250 * np.abs(np.cos(a)) ** 3; up = lambda a: -.0075 + .0330 * np.abs(np.cos(a)) ** 5 - .0050 * np.abs(np.cos(a)) ** 2 * np.abs(np.sin(a)); rows = [(1, -.002, .020), (1, .0012, .0070), (1, .0050, .0050, 1, .30, -.0012), (1, .0050, .0050, 3, .70, -.0014), (1, .0050, .0050, 1, 1., -.0014), (1, .0050, .0050, 3, 1.03, .0002), (1, .0052, .0056, 1, .98, .0010), (1, .0056, .0064, 1, .45, .0008), (1, .0068, .0100), (1, .0070, .0220, 1)]
    add('m_morion', fr, *brimmed(rows + [(.985, .0068, .0360), (.92, .0060, .0500, 1), (.79, .0046, .0635), (.58, .0030, .0735, 1), (.32, .0015, .0790), (0, 0, .0805)], L, up)); arc = lambda n: np.array([(0, .020 + np.cos(t) * .0705, -np.sin(t) * .0745) for t in np.linspace(-1.16, 1.16, n)])
    comb = [tube(arc(n), np.stack([np.full(n, .0030), np.interp(np.linspace(0, 1, n), [0, .10, .5, .90, 1], [.0010, .0095, .0195, .0095, .0010])], 1), m) for n, m in ((26, 10), (11, 6), (7, 4))]; add('m_morionc', fr, *comb)
    add('m_morionb', fr, rivets([(1, .0070, .0220), (1, .0068, .0100)], around(18, .0130, .17), .0028, .0002, .5), None, None)
    # the cabasset: an almond with a little stalk, its brim nearly level
    L2 = lambda a: .0140 + .0150 * np.abs(np.cos(a)) ** 4; up2 = lambda a: -.0050 + .0110 * np.abs(np.cos(a)) ** 6; add('m_cabas', fr, *[join(a, b) if b is not None else a for a, b in zip(brimmed(rows + [(.98, .0068, .0380), (.89, .0058, .0560, 1), (.72, .0044, .0720), (.48, .0028, .0840, 1), (.22, .0014, .0915), (0, 0, .0935)], L2, up2), [tube(np.array([(0, .0900, .000), (0, .0960, -.004), (0, .0990, -.0110), (0, .0985, -.0165)]), [.0040, .0028, .0020, .0010], m) for m in (8, 4)] + [None])])
def burgonet():
    fr = Frame(.953, .04); K = bowl(.0064, .0800); add('m_burgo', fr, *body(K)); arc = lambda n: np.array([(0, .020 + np.cos(t) * .0640, -np.sin(t) * .0720) for t in np.linspace(-1.20, 1.36, n)]); comb = [tube(arc(n), np.stack([np.full(n, .0028), np.interp(np.linspace(0, 1, n), [0, .12, .5, .9, 1], [.0010, .0070, .0125, .0070, .0010])], 1), m) for n, m in ((24, 8), (10, 5), (6, 4))]
    neck = [(V * [1, 1, 1], F) for V, F in peak(1.42, .0235, .62, .0058, -.0010, th=.0018, back=True, fwd=.25, p=4, q=.5)]; add('m_burgob', fr, *mix(comb, peak(1.02, .0250, .08, .0060, .0040, th=.0022, fwd=.55), neck, band([(1, .0056, -.0016), (1, .0074, -.0012), (1, .0074, .0070), (1, .0058, .0076)])))
    add('m_burgoc', fr, *cheeks([(-.0010, .84, 1.78), (-.014, .74, 1.80), (-.028, .72, 1.72), (-.042, .66, 1.60), (-.054, .60, 1.44), (-.064, .64, 1.24), (-.070, .78, 1.02)])); add('m_burgor', fr, rivets(K, around(16, .0030, .2), .0017, .0014), None, None)
def pot():
    fr = Frame(.952, .03); K = bowl(.0066, .0800); fl = lambda p, a, r: p * (1 + .016 * (np.abs(np.cos(a * 4)) ** 6) * ss(.014, .03, r[2]) * ss(.080, .066, r[2]))[:, None] ** [1, 0, 1]; add('m_pot', fr, *body(K, fl, (64, 24, 9)))
    def lame(na, rows): t = np.linspace(PI - 1.18, PI + 1.18, na + 1); return outer(slab(np.array([np.stack([(A + d) * np.sin(t), h - .004 * np.cos(t - PI) ** 2 * u, (B + d) * np.cos(t)], -1) for d, h, u in rows]), .0018))
    rows = [((.0070 + .0040 * i + (.0012 if i else 0), .0044 - .0115 * i, i / 5), (.0070 + .0040 * (i + 1) + .0030, .0044 - .0115 * (i + 1) - .0016, (i + 1) / 5)) for i in range(5)]
    add('m_potn', fr, join(*[lame(20, r) for r in rows], *[dome(((A + .0086 + .0040 * i + .0036) * np.sin(PI + s * 1.06), .0044 - .0115 * i - .0056, (B + .0086 + .0040 * i + .0036) * np.cos(PI + s * 1.06)), (s * np.sin(-1.06), 0, np.cos(PI - 1.06)), .0017) for i in range(5) for s in (1, -1)]), join(*[lame(8, r) for r in rows[::2]]), lame(4, (rows[0][0], rows[-1][1]))); pk = peak(1.16, .0290, .16, .0064, .0040, th=.0020, fwd=.55, p=3, q=.5); bar = lambda n, m: tube(cr([(0, .030, .0730), (0, .012, .0860), (0, -.010, .0900), (0, -.034, .0890), (0, -.050, .0850)], np.linspace(0, 4, n)), np.stack([np.interp(np.linspace(0, 1, n), [0, .3, .85, 1], [.0030, .0026, .0030, .0052]), np.full(n, .0014)], 1), m)
    add('m_potb', fr, join(pk[0], bar(12, 6), dome((0, .020, .0790), (0, .3, 1), .0040), rivets(K, around(14, .0060, .22), .0018)), join(pk[1], bar(5, 4)), pk[2]); add('m_potc', fr, *cheeks([(-.0010, .98, 1.66), (-.014, .92, 1.66), (-.028, .92, 1.56), (-.042, .90, 1.40), (-.054, .94, 1.20)]))
def felts():
    # the broad hat of 1580-1700: one of them with its left side pinned up, the other left to droop
    fr = Frame(.953, .03); high = [(1, .0046, .0070), (1, .0050, .0200, 1), (.975, .0050, .0380), (.945, .0046, .0560, 1), (.915, .0036, .0700), (.86, .0026, .0762, 1), (.68, .0018, .0788), (.36, .001, .0790, 1), (0, 0, .0786)]; low_ = [(1, .0046, .0070), (1, .0052, .0190, 1), (.97, .0056, .0340), (.92, .0054, .0470, 1), (.82, .0046, .0585), (.62, .0032, .0660, 1), (.34, .0016, .0690), (0, 0, .0695)]; dent = lambda p, a, r: np.stack([p[:, 0] * (1 + .018 * np.sin(a * 3 + 1) * ss(.02, .06, r[2])), p[:, 1] + .0022 * np.sin(a * 2 + .4) * ss(.05, .07, r[2]) * r[0], p[:, 2] * (1 + .014 * np.sin(a * 2 + 2) * ss(.02, .06, r[2]))], -1)
    def hat(na, nv, lv, L, droop, wave, fold, crown):
        a = np.arange(na) / na * 2 * PI; R0 = np.stack([(A + .0030) * np.sin(a), (B + .0030) * np.cos(a)], -1); R = [np.stack([(A - .002) * np.sin(a), .020 + 0 * a, (B - .002) * np.cos(a)], -1)]
        def P(v, o):
            l = L(a) * v; x, z = R0[:, 0] + np.sin(a) * l, R0[:, 1] + np.cos(a) * l; h = .0036 - droop * l + wave(a) * v ** 2 + o
            if fold: s = x - (A + .0100); k = s > 0; th = np.minimum(np.maximum(s, 0) / .0085, 1.32); t = np.maximum(s - .0085 * 1.32, 0); x = np.where(k, A + .0100 + .0085 * np.sin(th) + t * np.cos(1.32), x); h = np.where(k, h + .0085 * (1 - np.cos(th)) + t * np.sin(1.32), h)
            return np.stack([x, h, z], -1)
        vs = np.linspace(.0, 1, nv + 1); R += [P(v, -.0013) for v in vs] + [P(1.012, 0.)] + [P(v, .0013) for v in vs[::-1]]; R += [dent(np.stack([(A * k + d) * np.sin(a), h + 0 * a, (B * k + d) * np.cos(a)], -1), a, (k, d, h)) for k, d, h, *l in crown if not (l and lv)]; V, F = grid(np.array(R), True); k = V[F][:, :, 1].min(1) > .050; k &= np.abs(V[F].mean(1)[:, 0]) < .04; n = np.cross(V[F[k][:, 1]] - V[F[k][:, 0]], V[F[k][:, 2]] - V[F[k][:, 0]])[:, 1].sum(); return tidy(V, F if n > 0 else F[:, ::-1])
    s = ((56, 6, 0), (26, 3, 1), (12, 1, 1)); add('m_cock', fr, *[hat(*q, lambda a: .056 + .003 * np.sin(a * 2 + 1), .10, lambda a: .0060 * np.sin(a * 2 + .5) + .0030 * np.sin(a * 3 + 2), True, high) for q in s]); add('m_slouch', fr, *[hat(*q, lambda a: .050 + .003 * np.sin(a * 3), .34, lambda a: .0080 * np.sin(a * 2 + 2.2) + .0045 * np.sin(a * 3 + .7), False, low_) for q in s])
    add('m_hatband', fr, *band([(1, .0044, .0062), (1, .0066, .0068), (1, .0068, .0150), (1, .0046, .0156)])); plume = lambda n, m, C, wd, w: tube(cr(C, np.linspace(0, len(C) - 1, n)), np.stack([np.interp(np.linspace(0, 1, n), [0, .15, .55, .9, 1], [.0030, .0100, .0150, .0120, .0040]) * wd, np.interp(np.linspace(0, 1, n), [0, .3, 1], [.0020, .0050, .0040])], 1), m, True, wool(w))
    C1 = [(.052, .012, .030), (.062, .034, .012), (.064, .052, -.020), (.058, .060, -.054), (.050, .052, -.084), (.046, .032, -.100)]; add('m_plume', fr, plume(26, 12, C1, 1., .40), plume(10, 6, C1, 1., .10), plume(5, 4, C1, 1., 0))
    # a knitted cap with its turned-up edge
    fr2 = Frame(.956, .10); kn = lambda p, a, r: p * (1 + .010 * np.sin(a * 24) * (r[2] > .012))[:, None] ** [1, 0, 1]; add('m_knit', fr2, *body([(1, -.002, .018), (1, .0006, .0004), (1, .0044, -.0010), (1, .0062, .0040, 1), (1, .0058, .0120), (1, .0036, .0132), (1, .0042, .0240, 1), (.96, .0046, .0390), (.86, .0044, .0530, 1), (.67, .0032, .0650), (.40, .0018, .0725, 1), (.12, .001, .0755), (0, 0, .0760)], kn, (56, 22, 9))); add('m_tuft', fr2, tube(np.array([(0, .074, .0), (0, .079, -.001), (.001, .084, -.003), (.002, .087, -.006)]), [.0030, .0075, .0080, .0030], 10, True, wool(.4)), tube(np.array([(0, .074, .0), (0, .080, -.001), (.002, .087, -.006)]), [.004, .008, .003], 5), None)
    # the soft felt cap of Ottoman bowmen, gunners and grooms, leaning back
    slump = lambda p, a, r: np.stack([p[:, 0] + max(0, r[2] - .04) * .10, p[:, 1], p[:, 2] - max(0, r[2] - .03) * .34], -1); add('m_takke', Frame(.953, .08), *body([(1, -.002, .018), (1, .0006, 0), (1, .0036, -.0008), (1, .0060, .0050, 1), (1, .0060, .0180), (1, .0046, .0215, 1), (1, .0036, .0225), (.975, .0040, .0400, 1), (.90, .0040, .0580), (.76, .0034, .0760, 1), (.57, .0026, .0920), (.34, .0016, .1045, 1), (.12, .0008, .1115), (0, 0, .1130)], slump))
    # the wide slashed cap of the Landsknechte and Swiss, worn on one ear
    fr3 = Frame(.957, .02); tilt = lambda p: np.stack([p[:, 0] - .006, p[:, 1] + .30 * p[:, 0], p[:, 2] - .004], -1); add('m_barettc', fr3, *body([(1, -.002, .018), (1, .0006, .0010), (1, .0040, .0004), (1, .0060, .0080), (1, .0165, .0180), (1, .0195, .0270, 1), (1, .0130, .0380), (.80, .0110, .0450, 1), (.45, .006, .0480), (0, 0, .0485)], lambda p, a, r: tilt(p) if r[2] > .012 else p))
    def leaf(a0, a1, r1, n, m): a = np.linspace(a0, a1, n + 1); q = (a - a0) / (a1 - a0) * 2 - 1; return outer(slab(np.array([tilt(np.stack([(A + .004 + v * r1 * (1 - .16 * np.abs(q) ** 6)) * np.sin(a), .0085 + .0010 * v + .0060 * v * v + .0024 * (1 - q * q) * v, (B + .004 + v * r1 * (1 - .16 * np.abs(q) ** 6)) * np.cos(a)], -1)) for v in np.linspace(0, 1, m + 1)]), .0022))
    N = 7; add('m_barett', fr3, *[join(*[leaf(i / N * 2 * PI + .035, (i + 1) / N * 2 * PI - .035, .0450, n, m) for i in range(N)]) for n, m in ((8, 5), (3, 2))], leaf(0, 2 * PI - .001, .0450, 12, 1))
    C2 = [(-.030, .016, .055), (-.052, .026, .034), (-.070, .040, .000), (-.076, .050, -.040), (-.070, .046, -.080), (-.058, .026, -.106)]; C3 = [(-.026, .016, .058), (-.044, .034, .040), (-.052, .052, .006), (-.050, .058, -.036), (-.044, .050, -.074), (-.038, .032, -.096)]; add('m_ostrich', fr3, join(plume(26, 12, C2, 1.1, .40), plume(26, 12, C3, 1.0, .40)), join(plume(10, 6, C2, 1.1, .1), plume(10, 6, C3, 1., .1)), plume(5, 4, C2, 1.3, 0))
def necks():
    # the quilted collar of the coat under the mail, standing round the neck
    K = [(.0338, .0245, -.0425, -.0850, -.0985, -.0810), (.0356, .0270, -.0446, -.0826, -.0958, -.0786), (.0374, .0290, -.0464, -.0842, -.0980, -.0802), (.0390, .0306, -.0478, -.0915, -.1060, -.0885), (.0418, .0334, -.0502, -.0990, -.1140, -.0975), (.0470, .0390, -.0545, -.1050, -.1200, -.1040)]
    def stand(na, n):
        a = np.arange(na) / na * 2 * PI; R = []
        for i, r in enumerate(cr(K, np.linspace(0, len(K) - 1, n + 1))):
            p = ring(r, a) + np.stack([np.sin(a), 0 * a, np.cos(a)], -1) * (.0009 * np.sin(a * 11) * (.3 < i / n))[:, None]; k = ss(.55, .85, i / n); p[:, 1] = p[:, 1] * (1 - k) + np.minimum(p[:, 1], top(p[:, 0], p[:, 2] + HZ, MAILED) - Y0 - .004) * k; R.append(p)  # its foot goes down inside the mail
        V, F = grid(np.array(R), True); return tidy(V, facing(V, F, (0, -.10, -.005)))
    add('m_collar', flat, stand(48, 9), stand(20, 4), stand(9, 2)); WEIGHT['m_collar'] = neckweights
    # the scarf of the legions, knotted in front, that kept the armour off the neck
    def scarf(na, m):
        a = np.linspace(0, 2 * PI, na + 1); C = ring((.0445, .0400, -.0540, -.0900, -.1025, -.0880), a); R = []
        for j in range(m): t = j / m * 2 * PI; d = .0092 + .0010 * np.sin(a * 5 + 1) + .0009 * np.sin(a * 9 + t * 3); e = np.stack([np.sin(a), 0 * a, np.cos(a)], -1); R.append(C + e * (np.cos(t) * d * .92 + .0010 * np.sin(t * 3 + a * 4))[:, None] + np.array([0, 1, 0]) * (np.sin(t) * d * 1.30)[:, None])
        V, F = grid(np.array(R + [R[0]])); return tidy(V, outer((V, F))[1])
    knot = lambda m: join(*[tube(np.array(P, float), r, m, True, wool(.10)) for P, r in (([(-.0095, -.1000, .0470), (0, -.1010, .0545), (.0095, -.1035, .0480)], [.0040, .0098, .0040]), ([(.0010, -.1040, .0500), (.0060, -.1150, .0560), (.0090, -.1290, .0600)], [.0045, .0058, .0030]), ([(-.0010, -.1040, .0500), (-.0040, -.1170, .0560), (-.0050, -.1330, .0600)], [.0045, .0055, .0028]))])
    add('m_focale', flat, join(scarf(44, 11), knot(8)), join(scarf(18, 5), knot(5)), scarf(8, 3)); WEIGHT['m_focale'] = neckweights
    # a brimless cap of felt with its edge turned up (Pannonian caps, Hungarian and Polish magierkas)
    soft = lambda p, a, r: np.stack([p[:, 0] * (1 + .016 * np.sin(a * 3 + 1) * ss(.02, .045, r[2])), p[:, 1] + .0026 * np.sin(a * 2 + .4) * ss(.03, .045, r[2]) * r[0], p[:, 2] * (1 + .012 * np.sin(a * 2 + 2) * ss(.02, .045, r[2]))], -1)
    add('m_pill', Frame(.955, .06), *body([(1, -.002, .018), (1, .0006, .0004), (1, .0046, -.0008), (1, .0066, .0030, 1), (1, .0070, .0150), (1, .0056, .0170), (1, .0044, .0176, 1), (1, .0052, .0330), (.975, .0054, .0430, 1), (.88, .0046, .0480), (.55, .003, .0498, 1), (0, 0, .0502)], soft))
    # a long cloth wound round such a cap
    def wound(na, m):
        g = []
        for k in range(3):
            a = np.linspace(0, 2 * PI, na + 1); q = a + k * 2 * PI / 3 + .5; h = .0090 + .0062 * np.cos(q); d = .0098 + .0022 * np.sin(q); e = np.stack([np.sin(a), 0 * a, np.cos(a)], -1); C = np.stack([(A + d) * np.sin(a), h, (B + d) * np.cos(a)], -1); R = []
            for j in range(m): t = j / m * 2 * PI; f = 1 + .10 * np.sin(t * 3 + a * 2 + k) + .06 * np.sin(a * 13 + t * 2 + k * 2); R.append(C + e * (np.cos(t) * .0058 * f)[:, None] + np.array([0, 1, 0]) * (np.sin(t) * .0076 * f)[:, None])
            V, F = grid(np.array(R + [R[0]])); g.append(tidy(V, outer((V, F))[1]))
        return join(*g)
    add('m_wound', Frame(.955, .06), wound(40, 9), wound(18, 5), wound(9, 3))
def cravat():
    """The neckcloth of the regular regiments of 1670-1699: a long linen cloth wound twice or three times round the neck and knotted in front, its two ends hanging on the breast."""
    d = np.load(f'{out}/w_greatcoat.npz'); V, F = d['P'], d['F'][:, :3]; t = V[F]; t = t[(t[:, :, 2].max(1) > .01) & (t[:, :, 1].min(1) > .73) & (np.abs(t[:, :, 0]).max(1) < .06)]; n = 41; g = np.full((n, n), -1.)
    for u, v in [(i / 6, j / 6) for i in range(7) for j in range(7 - i)]: p = t[:, 0] * (1 - u - v) + t[:, 1] * u + t[:, 2] * v; i, j = np.round((p[:, 0] + .05) / .0025).astype(int), np.round((p[:, 1] - .75) / .0025).astype(int); k = (i >= 0) & (i < n) & (j >= 0) & (j < n); np.maximum.at(g, (i[k], j[k]), p[k, 2])
    for _ in range(6): q = np.pad(g, 1, mode='edge'); g = np.where(g < 0, np.max([q[:-2, 1:-1], q[2:, 1:-1], q[1:-1, :-2], q[1:-1, 2:]], 0), g)
    for _ in range(3): q = np.pad(g, 1, mode='edge'); g = np.maximum(g, (4 * g + q[:-2, 1:-1] + q[2:, 1:-1] + q[1:-1, :-2] + q[1:-1, 2:]) / 8)
    def breast(x, h): u, v = np.clip((x + .05) / .0025, 0, n - 1.01), np.clip((h + Y0 - .75) / .0025, 0, n - 1.01); i, j = u.astype(int), v.astype(int); a, b = u - i, v - j; return (g[i, j] * (1 - a) + g[i + 1, j] * a) * (1 - b) + (g[i, j + 1] * (1 - a) + g[i + 1, j + 1] * a) * b - HZ
    K0, K1 = np.array((.0352, .0262, -.0442, -.0800, -.0935, -.0745)), np.array((.0412, .0350, -.0505, -.1020, -.1165, -.1000))
    def wound(na, m):
        a = np.arange(na) / na * 2 * PI; e = np.stack([np.sin(a), 0 * a, np.cos(a)], -1); R = []
        for t, o, up in [(0, -.0016, -.0012), (0, .0012, .0016), (0, .0032, .0010)] + [(t, None, 0) for t in np.linspace(.07, .97, m)] + [(1, .0010, -.0006)]:
            f = np.abs(np.sin(PI * (3 * t + a / PI * .5 + .10 * np.sin(a * 2 + 1)))) ** .7; q = ring(K0 + (K1 - K0) * t, a) + e * (np.full(na, o) if o is not None else .0034 + .0025 * f + .0005 * np.sin(a * 7 + t * 9))[:, None]; q[:, 1] += up; R.append(q)
        V, F = grid(np.array(R), True); return tidy(V, facing(V, F, (0, -.10, -.008)))
    def knot(m, n=9):
        """The cloth drawn tight across, and the turn that holds it."""
        t = np.linspace(0, 1, n); P = cr([(-.0092, -.1030, .0372), (-.0050, -.1036, .0424), (0, -.1046, .0446), (.0050, -.1056, .0428), (.0092, -.1064, .0378)], t * 4); r = cr([(.0040, .0022), (.0068, .0044), (.0076, .0052), (.0068, .0044), (.0040, .0022)], t * 4)
        Q = cr([(.0010, -.1125, .0392), (.0008, -.1085, .0470), (.0002, -.1040, .0500), (-.0003, -.0990, .0476), (-.0006, -.0950, .0392)], t * 4); q = cr([(.0052, .0014), (.0060, .0022), (.0062, .0025), (.0058, .0022), (.0050, .0014)], t * 4); return join(tube(P, r, m, True, wool(.07)), tube(Q, q, m, True))
    def end(s, L, off, up, nx, nh):
        """One hanging end: gathered at the knot, opening out below, in soft upright pleats."""
        R = []
        for t in np.linspace(0, 1, nh):
            w = .0050 + .0082 * ss(0, .75, t); u = np.linspace(-1, 1, nx); x = s * (.0015 + off * t) + u * w; h = -.1080 - L * t - .0020 * u * s * t + 0 * u; k = ss(0, .22, t); z = np.maximum(breast(x, h), breast(x * 0 + s * (.0015 + off * t), h) - .002) + up + (.0017 + .0005 * u) * np.sin(u * 5.2 + s * 1.1 + t * 1.2) * ss(.05, .5, t) + .0012; R.append(np.stack([x, h, (.0405 + up * .5) * (1 - k) + z * k], -1))
        R = np.array(R); V, F = outer(slab(R, .0011)); return V, F
    add('m_cravat', flat, join(wound(48, 12), knot(12, 13), end(-1, .058, .0050, .0040, 13, 12), end(1, .051, .0085, .0012, 13, 11)), join(wound(20, 5), knot(6, 5), end(-1, .058, .0050, .0040, 5, 4), end(1, .051, .0085, .0012, 5, 4)), join(wound(9, 2), end(-1, .058, .0050, .0040, 2, 2))); WEIGHT['m_cravat'] = neckweights
def neckcloth():
    """The stock of the regular regiments of the 18th century: a pleated band of linen or horsehair close round the neck, its lower edge inside the coat."""
    ga = np.linspace(-PI, PI, 49); gy = np.linspace(.832, .900, 35); C0 = .005; q = BP[(BP[:, 1] > .825) & (BP[:, 1] < .907)]; a, r = np.arctan2(q[:, 0], q[:, 2] - C0), np.hypot(q[:, 0], q[:, 2] - C0); S = np.zeros((35, 49))
    for i, y in enumerate(gy):
        for j, t in enumerate(ga): k = (np.abs((a - t + PI) % (2 * PI) - PI) < .16) & (np.abs(q[:, 1] - y) < .0045) & (r < .085); S[i, j] = np.median(r[k]) if k.sum() > 1 else np.nan
    for i in range(35): k = ~np.isnan(S[i]); S[i] = np.interp(ga, ga[k], S[i][k])
    S = np.maximum(S, S[:, ::-1])
    for _ in range(4): S[:, 1:-1] = (S[:, :-2] + 2 * S[:, 1:-1] + S[:, 2:]) / 4; S[:, 0] = S[:, -1] = (S[:, 1] + S[:, 0]) / 2; S[1:-1] = (S[:-2] + 2 * S[1:-1] + S[2:]) / 4
    def skin(t, y): u, v = (np.abs(t) + PI) / (2 * PI) * 48, np.clip((y - .832) / .068 * 34, 0, 33.999); i, j = np.minimum(u.astype(int), 47), v.astype(int); f, g = u - i, v - j; return (S[j, i] * (1 - f) + S[j, i + 1] * f) * (1 - g) + (S[j + 1, i] * (1 - f) + S[j + 1, i + 1] * f) * g
    at = lambda t, K: cr(np.array(K)[:, None], np.abs(t) / PI * 6)[:, 0]
    HI, EDGE, RAD = (.8535, .8625, .8730, .8800, .8850, .8880, .8890), (.8415, .8440, .8510, .8560, .8550, .8530, .8500), (.0428, .0412, .0372, .0358, .0310, .0243, .0224)  # by angle, from the front round to the nape: the upper edge, the edge of the coat and how close the cloth comes there
    bare = lambda t, y: np.max([skin(t + d, y) for d in (-.12, 0, .12)], 0)  # (the widest point of the skin round about)
    def band(na, m, th=.0011):
        t = np.arange(na) / na * 2 * PI; w = np.arctan2(np.sin(t), np.cos(t)); hi, ed, rd = at(w, HI), at(w, EDGE), at(w, RAD); R = []
        def row(s, o):
            y = hi + (ed - hi) * s if s <= 1 else ed - (s - 1) * .010; r0 = skin(w, np.maximum(y, ed)) + .0022; c = ss(.35, 1, s); r = np.maximum(r0 * (1 - c) + np.minimum(r0, rd) * c, bare(w, np.maximum(y, ed)) + .0010) + (.0030 * (s - 1) if s > 1 else 0) + o; return np.stack([np.sin(w) * r, y - Y0, C0 - HZ + np.cos(w) * r], -1)
        pleat = lambda s: .0011 * np.abs(np.sin(PI * (4.2 * s + .10 * np.sin(w * 2 + 1) + .06 * np.sin(w * 5)))) ** .7 * ss(0, .08, s) * ss(1.25, .8, s)
        R += [row(0., -.0014), row(-.010, -.0002), row(-.004, th)] + [row(s, th + pleat(s)) for s in np.linspace(.05, 1., m)] + [row(1.5, 0.), row(2., 0.)]
        V, F = grid(np.array(R), True); return tidy(V, facing(V, F, (0, -.09, C0 - HZ)))
    add('m_stock', flat, band(48, 16), band(22, 6), band(10, 2)); WEIGHT['m_stock'] = neckweights
def furs():
    def fur(K, amp, na, seed):
        g = []; f = np.random.default_rng(seed).random(4) * 6
        def mod(p, a, r): m = amp * (r[1] > .006) * (.5 * np.sin(5 * a + f[0] + r[2] * 60) + .4 * np.sin(9 * a + f[1] - r[2] * 95) + .35 * np.sin(14 * a + f[2] + r[2] * 150) + .3 * np.sin(r[2] * 230 + f[3] + 3 * np.sin(3 * a))); q = p.copy(); c = np.hypot(p[:, 0], p[:, 2]) + 1e-6; q[:, 0] += p[:, 0] / c * m; q[:, 2] += p[:, 2] / c * m; return q
        return [lathe(K, n, i, mod) for i, n in enumerate(na)]
    def shag(K, n, seed, L=.0130, w=.0050, up=.0040):
        """Tufts that lie over the fur like shingles, falling outwards and down, and break its outline."""
        R = np.random.default_rng(seed); q = np.array([r[:3] for r in K if r[1] > .006 or r[2] > .05], float); rho = (A + B) / 2 * q[:, 0] + q[:, 1]; s = np.r_[0, np.cumsum(np.hypot(np.diff(rho), np.diff(q[:, 2])))]
        def at(u, a, o): # u along the profile from its lower edge, o above the surface
            v = np.clip(u, 0, s[-1]); k, d, h = (np.interp(v, s, q[:, i]) for i in range(3)); e = 1e-3; tr, th = (np.interp(np.clip(v + e, 0, s[-1]), s, c) - np.interp(np.clip(v - e, 0, s[-1]), s, c) for c in (rho, q[:, 2])); l = np.hypot(tr, th) + 1e-9; nr, nh = th / l, -tr / l; o = o + 0 * u; under = u - v
            return np.stack([(A * k + d + o * nr + under * tr / l) * np.sin(a), h + o * nh + under * th / l, (B * k + d + o * nr + under * tr / l) * np.cos(a)], -1)
        c = R.random(n * 3) * s[-1]; c = c[R.random(n * 3) < np.interp(c, s, rho) / rho.max()][:n]; n = len(c); a = R.random(n) * 2 * PI; l = L * (.7 + .6 * R.random(n)); da = w / np.maximum(np.interp(c, s, rho), .012) * (.8 + .5 * R.random(n)); tip = np.maximum(c - l, -.0035)
        V = np.stack([at(c, a - da, -.0005), at(c, a + da, -.0005), at(tip, a + R.normal(0, .06, n), up * (.45 + .9 * R.random(n)))], 1).reshape(-1, 3); F = np.arange(3 * n).reshape(-1, 3)
        f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); g = at(c + 0, a, .01) - at(c + 0, a, 0); F[(f * g).sum(1) < 0] = F[(f * g).sum(1) < 0][:, [0, 2, 1]]; return V, F
    shaggy = lambda g, *t: [join(g[0], t[0]), join(g[1], t[1]), g[2]]
    fr = Frame(.953, .05); roll = [(1, -.002, .018), (1, .001, -.0010), (1, .0085, -.0030), (1, .0145, .0010, 1), (1, .0172, .0070, 3), (1, .0180, .0130, 1), (1, .0174, .0190, 2), (1, .0154, .0250, 1), (1, .0112, .0300, 3), (1, .0040, .0310)]; add('m_furbrim', fr, *shaggy(fur(roll, .0022, (48, 24, 10), 5), shag(roll, 380, 5, .0115), shag(roll, 60, 6, .0130, .0080)))
    add('m_furcrown', fr, *body([(1, .0040, .0260), (.965, .0052, .0380, 1), (.87, .0054, .0540), (.70, .0046, .0710, 1), (.49, .0034, .0860), (.27, .002, .0985, 1), (.08, .001, .1070), (0, 0, .1080)], lambda p, a, r: p * (1 - .030 * np.abs(np.cos(a * 2)) ** 10 * ss(.035, .06, r[2]) * ss(.108, .085, r[2]))[:, None] ** [1, 0, 1]))
    tall = [(1, -.002, .018), (1, .001, -.0010), (1, .0080, -.0020)] + [(1, float(np.interp(h, [0, .02, .05, .078], [.0110, .0150, .0170, .0150])), float(h), 3 if j % 3 == 1 else 1 + j % 2) for j, h in enumerate(np.linspace(.004, .078, 11))] + [(.90, .0130, .0850), (.60, .0080, .0880, 1), (0, 0, .0895)]; add('m_kalpak', fr, *shaggy(fur(tall, .0026, (48, 24, 10), 9), shag(tall, 700, 9), shag(tall, 110, 8, .0150, .0085)))
    def bag(n, m): t = np.linspace(0, 1, n); P = cr([(.014, .0850, 0), (-.022, .0915, -.002), (-.056, .0905, -.006), (-.0745, .0740, -.010), (-.0785, .0480, -.012), (-.0775, .0240, -.012), (-.0760, .0060, -.011)], t * 6); w = np.interp(t, [0, .25, .6, .92, 1], [.030, .034, .026, .010, .002]); return outer(slab(np.array([[(p[0] - .0030 * (1 - s * s) * (q > .3), p[1] + .0040 * (1 - s * s) * (q < .5), p[2] + w_ * s) for s in np.linspace(-1, 1, m)] for p, w_, q in zip(P, w, t)]), .0030))
    add('m_kalpakb', fr, join(bag(18, 7), tube(np.array([(-.0760, .0080, -.011), (-.0765, .0000, -.011), (-.0760, -.0090, -.011)]), [.0016, .0044, .0036], 7, True, wool(.3))), bag(8, 4), bag(4, 2))
ALL = dict(galea=galea, ridge=ridge, spangen=spangen, coifs=coifs, nasal=nasal, kettle=kettle, greathelm=greathelm, bascinet=bascinet, sallet=sallet, morion=morion, burgonet=burgonet, pot=pot, felts=felts, necks=necks, cravat=cravat, neckcloth=neckcloth, furs=furs)
for f in ALL.values(): f()
save()
