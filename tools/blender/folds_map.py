# The map of folds and seams that every soldier's cloth shares: four squares (chest and back, sleeve, trouser leg,
# skirt), each unrolled round its axis. The skirt's folds come from the cloth simulation (figures_folds.py); those of
# shirt, sleeve and trousers are laid where cloth is pulled and gathered on a body: from the armpits, over the belt,
# in the bend of elbow and knee, round the ankle. r, g: slope round and down, b: hollow (dark) to ridge (light).
# Run: python3 folds_map.py <workdir with folds-skirt.npy> <out.webp>   (writes out.js beside it, as the website loads it)
import sys, json, base64, numpy as np
from PIL import Image
work, out = sys.argv[1:3]; N = 512; R = np.random.default_rng(11)
SIZE = {'torso': (.66, .30), 'sleeve': (.25, .33), 'leg': (.34, .50), 'skirt': (.75, .27)}  # round, along (in heights of a man)
def blur(a, sx, sy=None):
    """Gaussian blur; across the seam it goes round, up and down it stops at the edge."""
    sy = sx if sy is None else sy
    k = lambda s: (lambda x: (lambda g: g / g.sum())(np.exp(-x * x / (2 * s * s))))(np.arange(-int(3 * s) - 1, int(3 * s) + 2))
    if sx > 0: g = k(sx); h = len(g) // 2; p = np.pad(a, ((0, 0), (h, h)), 'wrap'); a = np.stack([np.convolve(r, g, 'valid') for r in p])
    if sy > 0: g = k(sy); h = len(g) // 2; p = np.pad(a, ((h, h), (0, 0)), 'edge'); a = np.stack([np.convolve(r, g, 'valid') for r in p.T]).T
    return a
def cloth(name, strokes):
    """strokes: (points [(u, v)...], width, depth, lean): soft ridges that rise and die away, steeper on one side."""
    W, L = SIZE[name]; H = np.zeros((N, N)); X = (np.arange(N) + .5) / N * W; Y = (np.arange(N) + .5) / N * L
    for P, w, d, lean in strokes:
        P = np.array(P, float) * [W, L]; t = np.linspace(0, 1, 26); n = len(P) - 1
        if n == 1: C = P[0] + (P[1] - P[0]) * t[:, None]
        else: C = P[0] * ((1 - t) ** 2)[:, None] + P[1] * (2 * t * (1 - t))[:, None] + P[2] * (t ** 2)[:, None]  # a curve through three points
        m = np.maximum.reduce([w * 5]); y0, y1 = C[:, 1].min() - m, C[:, 1].max() + m; iy = np.where((Y > y0) & (Y < y1))[0]
        if not len(iy): continue
        yy = Y[iy][:, None]; best = np.full((len(iy), N), 1e9); sg = np.zeros_like(best); tt = np.zeros_like(best)
        for i in range(len(C) - 1):
            a, b = C[i], C[i + 1]; e = b - a; q = e @ e; dx = (X[None] - a[0] + W / 2) % W - W / 2; dy = yy - a[1]
            s = np.clip((dx * e[0] + dy * e[1]) / q, 0, 1); ox, oy = dx - e[0] * s, dy - e[1] * s; D = np.hypot(ox, oy); k = D < best
            best[k] = D[k]; sg[k] = np.sign(ox * e[1] - oy * e[0])[k]; tt[k] = ((i + s) / (len(C) - 1))[k]
        ww = w * (.55 + .9 * np.sin(np.pi * np.clip(tt, 0, 1)) ** .7); x = best * sg / ww; fade = np.sin(np.pi * np.clip(tt * .94 + .03, 0, 1)) ** .8
        fade = fade * np.where((tt <= 0) | (tt >= 1), np.exp(-(best / w) ** 2), 1)
        H[iy] += d * fade * (np.exp(-x * x) - .55 * np.exp(-((x - lean * 1.5) / .8) ** 2))
    return H
J = lambda a, s: a + R.normal() * s
def torso():
    S = []; v = lambda y: (y - .56) / .30
    for i in range(30):  # gathered over the belt
        u = (i + R.uniform(-.35, .35)) / 30; S.append(([(u, v(.592)), (J(u, .008), v(.62)), (J(u, .016), v(.625 + R.gamma(3, .010)))], R.uniform(.0040, .0075), R.uniform(.0022, .0042), R.choice([-1, 1])))
    for side in (.25, .75):
        for back in (-1, 1):
            f = back if side == .25 else -back  # towards the front (+) or the back
            for i in range(5):  # pulled from the armpit across chest and back
                S.append(([(side + f * .035, v(J(.772, .006))), (side + f * J(.09, .01), v(.755 - i * .016)), (side + f * J(.155, .02), v(.752 - i * .030))], R.uniform(.005, .009), R.uniform(.0022, .0040) * (1 - i * .08), f))
            for i in range(3): S.append(([(side + f * .05, v(J(.835, .004))), (side + f * J(.10, .01), v(J(.80, .006))), (side + f * J(.13 + i * .02, .01), v(J(.765, .01)))], R.uniform(.006, .010), R.uniform(.0014, .0026), -f))
        for i in range(5): S.append(([(side - J(.07, .012), v(.655 + i * .018)), (side, v(.643 + i * .018)), (side + J(.07, .012), v(J(.660, .004) + i * .018))], R.uniform(.005, .008), R.uniform(.0020, .0038), 1))  # sagging at the flank
    for i in range(7): u = J(.5, .10); S.append(([(u, v(J(.66, .01))), (J(u, .02), v(J(.70, .01))), (J(u, .04), v(J(.745, .015)))], R.uniform(.007, .012), R.uniform(.0014, .0026), R.choice([-1, 1])))
    for i in range(7): u = J(0, .09); S.append(([(u, v(J(.65, .01))), (J(u, .015), v(J(.71, .01))), (J(u, .02), v(J(.775, .015)))], R.uniform(.007, .013), R.uniform(.0018, .0032), R.choice([-1, 1])))
    return cloth('torso', S)
def sleeve():  # u .5 front, .75 inside, .25 outside; v 0 shoulder, 1 wrist
    S = []; E = .515
    for i in range(7):  # in the bend of the elbow
        v = E - .10 + i * .034; b = (i - 3) * .016; S.append(([(J(.34, .02), v + b * 1.6), (J(.52, .02), v - b * .4), (J(.74, .02), v + b * 1.4)], R.uniform(.0045, .0070), R.uniform(.0030, .0048), 1 if i > 3 else -1))
    for i in range(6): u = i / 6 + J(.05, .03); S.append(([(u, J(.10, .03)), (u + .10, J(.23, .02)), (u + J(.22, .03), J(.38, .03))], R.uniform(.005, .009), R.uniform(.0018, .0034), R.choice([-1, 1])))
    for i in range(8): u = i / 8 + J(.02, .03); S.append(([(u, J(.60, .02)), (u + .12, J(.71, .02)), (u + J(.26, .04), J(.84, .03))], R.uniform(.004, .007), R.uniform(.0020, .0036), R.choice([-1, 1])))
    for i in range(6): v = .855 + i * .021; u = R.uniform(0, 1); S.append(([(u, v), (u + .22, J(v + .012, .004)), (u + J(.45, .06), J(v, .006))], R.uniform(.0035, .0052), R.uniform(.0022, .0034), 1))  # pushed up at the wrist
    for i in range(4): S.append(([(J(.66, .03), .02 + i * .05), (J(.78, .02), .05 + i * .045), (J(.92, .03), .03 + i * .055)], R.uniform(.005, .008), R.uniform(.0022, .0036), -1))  # under the arm
    return cloth('sleeve', S)
def leg():  # u .5 front, .25 inside; v 0 ankle, 1 top
    S = []; K = .44
    for i in range(6): v = K - .075 + i * .030; S.append(([(J(-.20, .02), v + (i - 2.5) * .016), (J(0, .02), v), (J(.20, .02), v + (i - 2.5) * .016)], R.uniform(.006, .009), R.uniform(.0030, .0050), 1 if i > 2 else -1))  # hollow of the knee
    for i in range(4): S.append(([(J(.36, .02), K - .10 - i * .028), (.5, K - .085 - i * .028), (J(.64, .02), K - .105 - i * .028)], R.uniform(.006, .009), R.uniform(.0018, .0030), -1))  # below the kneecap
    for i in range(3): S.append(([(J(.35, .02), K + .10 + i * .03), (.5, K + .085 + i * .03), (J(.65, .02), K + .10 + i * .03)], R.uniform(.007, .010), R.uniform(.0014, .0024), 1))
    for i in range(7): a = (i - 3) * .055; S.append(([(.25 + a * .3, J(.93, .01)), (.25 + a * 1.4, J(.82, .02)), (.25 + a * 2.7, J(.66 + abs(a) * .5, .03))], R.uniform(.006, .010), R.uniform(.0022, .0038), 1 if a > 0 else -1))  # from the crotch
    for i in range(9): u = i / 9 + J(0, .02); S.append(([(u, J(.13, .02)), (J(u, .02), J(.22, .02)), (J(u, .03), J(.33, .03))], R.uniform(.005, .009), R.uniform(.0016, .0030), R.choice([-1, 1])))
    for i in range(7): v = .02 + i * .021; u = R.uniform(0, 1); S.append(([(u, v), (u + .24, J(v - .010, .003)), (u + J(.5, .06), J(v, .005))], R.uniform(.0045, .0070), R.uniform(.0026, .0044), 1))  # resting on the shoe
    for i in range(6): u = J(.62, .16); S.append(([(u, J(.60, .02)), (J(u, .02), J(.74, .02)), (J(u, .03), J(.90, .03))], R.uniform(.008, .013), R.uniform(.0014, .0026), R.choice([-1, 1])))
    return cloth('leg', S)
def skirt():
    A = np.load(f'{work}/folds-skirt.npy').astype(float)[::1]; return blur(A - blur(A, 34, 40), 1.6, 2.2) * .62  # row 0 is the hem
def seams(name, H):
    """Seams: a shallow groove between two raised edges; along sleeve, flank and leg the cloth is drawn in a little."""
    W, L = SIZE[name]; X = (np.arange(N) + .5) / N * W; Y = (np.arange(N) + .5) / N * L; pk = {'skirt': 0, 'torso': .00012}.get(name, .00018)
    def up(u, v0=0., v1=1., s=1.):
        nonlocal H; d = (X - u * W + W / 2) % W - W / 2; yy = Y[:, None]; on = np.clip(np.minimum(yy / L - v0, v1 - yy / L) / .02, 0, 1)
        g = -.0010 * np.exp(-(d / .0014) ** 2) + .0005 * np.exp(-((abs(d) - .0034) / .0022) ** 2) + pk * np.exp(-(d / .0070) ** 2) * np.sin(yy / .0085 * 2 * np.pi + 2.4 * np.sin(yy * 170) + d * 300) * (.5 + .5 * np.sin(yy * 61)); H = H + g * on * s
    def round_(v, s=1.):
        nonlocal H; d = Y[:, None] - v * L; H = H + s * (-.0009 * np.exp(-(d / .0014) ** 2) + .0005 * np.exp(-((d - .0034) / .0022) ** 2))
    if name == 'torso': up(.25); up(.75)
    if name == 'sleeve': up(.80); round_(.955)
    if name == 'leg': up(.25, 0, .86); up(.75, 0, 1, .8)
    if name == 'skirt': up(.25); up(.75); up(.03, 0, 1, .6); round_(.045)
    return H
rows = []
for name, f in (('torso', torso), ('sleeve', sleeve), ('leg', leg), ('skirt', skirt)):
    H = f() * {'torso': 1.35, 'sleeve': 1.15}.get(name, 1); H = blur(H, .8); H = seams(name, H); W, L = SIZE[name]; gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) / (2 * W / N); gy = np.gradient(H, L / N, axis=0)
    hol = blur(H, 9) - H  # deeper than what lies around it
    print(name, 'slope', np.percentile(abs(gx), [50, 95, 99.8]).round(3), 'height', H.min().round(4), H.max().round(4)); rows.append(np.stack([.5 + np.clip(gx, -1, 1) * .5, .5 + np.clip(gy, -1, 1) * .5, .5 - np.clip(hol / .006, -1, 1) * .5], 2))
A = np.vstack([np.hstack(rows[:2]), np.hstack(rows[2:])]); im = Image.fromarray((np.clip(A, 0, 1) * 255 + .5).astype('u1')); im.save(out, quality=93, method=6); im.save(out.rsplit('.', 1)[0] + '-look.png')
open(out.rsplit('.', 1)[0] + '.js', 'w').write('(window.__TWA=window.__TWA||{})["models/cloth-folds"]=%s;' % json.dumps('data:image/webp;base64,' + base64.b64encode(open(out, 'rb').read()).decode()))
