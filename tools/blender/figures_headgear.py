# Headgear of the regular armies, 1700-1945: cocked hats, shakos, helmets, caps. Swept surfaces round the head, in the
# soldiers' rest pose, each made at three levels of detail (no automatic thinning, so that brims and rims stay clean).
# Run: python figures_headgear.py <workdir>      (numpy only; figures_pack.py puts them into models/uniforms.js)
# Measurements are parts of a man's height (1 = 1.75 m; .01 = 17.5 mm). Local frame: x to his left, h up, z forward, from the
# middle of the head at the level of the hat's front edge.
import numpy as np, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hatlib import *
# ---- outlines of plates ----
circle = lambda r, n=16, sx=1., sy=1.: [(np.sin(t) * r * sx, np.cos(t) * r * sy) for t in np.arange(n) / n * 2 * PI]
LOZENGE = [(0, .033), (.006, .025), (.014, .013), (.021, .006), (.028, 0), (.021, -.006), (.014, -.013), (.006, -.025), (0, -.033), (-.006, -.025), (-.014, -.013), (-.021, -.006), (-.028, 0), (-.021, .006), (-.014, .013), (-.006, .025)]
# an eagle with spread wings on a half-moon plate (France 1812, and the double eagles)
EAGLE = [(.002, .034), (.005, .030), (.006, .024), (.013, .027), (.022, .024), (.024, .015), (.020, .006), (.013, .001), (.026, -.004), (.027, -.013), (.018, -.021), (.006, -.025), (0, -.026), (-.006, -.025), (-.018, -.021), (-.027, -.013), (-.026, -.004), (-.013, .001), (-.020, .006), (-.024, .015), (-.022, .024), (-.013, .027), (-.006, .024), (-.005, .030)]
CROWNED = [(0, .036), (.006, .033), (.014, .033), (.013, .024), (.019, .019), (.021, .008), (.019, -.006), (.012, -.018), (.005, -.025), (0, -.028), (-.005, -.025), (-.012, -.018), (-.019, -.006), (-.021, .008), (-.019, .019), (-.013, .024), (-.014, .033), (-.006, .033)]
TALL = [(0, .044), (.014, .043), (.024, .041), (.0275, .035), (.026, .022), (.0275, .008), (.0275, -.012), (.026, -.026), (.0275, -.037), (.022, -.042), (.012, -.043), (0, -.044), (-.012, -.043), (-.022, -.042), (-.0275, -.037), (-.026, -.026), (-.0275, -.012), (-.0275, .008), (-.026, .022), (-.0275, .035), (-.024, .041), (-.014, .043)]
SHIELD = [(0, .026), (.008, .025), (.018, .026), (.021, .018), (.020, .004), (.017, -.010), (.009, -.020), (0, -.025), (-.009, -.020), (-.017, -.010), (-.020, .004), (-.021, .018), (-.018, .026), (-.008, .025)]
STAR = [(np.sin(t) * r, np.cos(t) * r) for i in range(16) for t, r in [(i / 16 * 2 * PI, .026 if i % 2 == 0 else .019)]]
STAR5 = [(np.sin(t) * r, np.cos(t) * r) for i in range(10) for t, r in [(i / 10 * 2 * PI, .0245 if i % 2 == 0 else .0098)]]
FLAME = [(0, .021), (.004, .014), (.010, .016), (.008, .008), (.0085, .000), (.0095, -.006), (.006, -.013), (0, -.0155), (-.006, -.013), (-.0095, -.006), (-.0085, .000), (-.008, .008), (-.010, .016), (-.004, .014)]

# ======== cocked hats ========
def tricorne():
    fr = Frame(.949, .04); ch = [(PI / 3, .0622, 1.30), (-PI / 3, .0622, 1.30), (PI, .0720, 1.36)]; rho = .0115
    def fold(x, h, z):
        """The flat brim turned up along three straight lines."""
        for a, d, th in ch:
            nx, nz = np.sin(a), np.cos(a); s = x * nx + z * nz - d; k = s > 0; f = np.minimum(s / rho, th); t = np.maximum(s - rho * th, 0)
            s1 = rho * np.sin(f) + t * np.cos(th) - h * np.sin(f); h1 = rho * (1 - np.cos(f)) + t * np.sin(th) + h * np.cos(f)
            x, z, h = np.where(k, x + nx * (s1 - s), x), np.where(k, z + nz * (s1 - s), z), np.where(k, h1, h)
        return x, h, z
    def rows(q0, q1, n, th, crown, na):
        a = np.arange(na) / na * 2 * PI; w = np.arctan2(np.sin(a), np.cos(a)); r0 = np.stack([(A + .002) * np.sin(a), (B + .002) * np.cos(a)], -1); R0 = .127 - .011 * np.exp(-(w / .34) ** 2); e = np.stack([R0 * np.sin(a), R0 * np.cos(a)], -1); R = []
        P = lambda q, h: (lambda xz: np.stack(fold(xz[:, 0], h + 0 * a, xz[:, 1]), -1))(r0 * (1 - q) + e * q)
        if crown: R += [np.stack([(A - .002) * np.sin(a), .020 + 0 * a, (B - .002) * np.cos(a)], -1)]
        Q = np.linspace(q0, q1, n); R += [P(q, -th) for q in Q]; R += [P(q1 + .012, 0.)]; R += [P(q, th) for q in Q[::-1]]
        if crown: R += [np.stack([(A * k + d) * np.sin(a), h + 0 * a, (B * k + d) * np.cos(a)], -1) for k, d, h in ((1, .0035, .010), (1, .003, .034), (.95, .002, .049), (.80, .001, .0580), (.45, 0, .0620), (0, 0, .0628))]
        V, F = grid(np.array(R), True); return tidy(V, F if crown else F)
    def turned(g):
        V, F = g; k = V[:, 1] > .050; t = F[k[F].all(1)]; n = np.cross(V[t[:, 1]] - V[t[:, 0]], V[t[:, 2]] - V[t[:, 0]])[:, 1].sum() if len(t) else 1; return V, F if n > 0 else F[:, ::-1]
    lv = [(60, 6), (30, 3), (15, 2)]; bodies = [rows(0, 1, n, .0013, True, na) for na, n in lv]; flip = [(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])[(V[F].mean(1)[:, 1] > .0605)][:, 1].sum() < 0) for V, F in bodies]
    add('h_tricorne', fr, *[(V, F[:, ::-1] if f else F) for (V, F), f in zip(bodies, flip)])
    add('h_tricornelace', fr, *[(V, F[:, ::-1] if f else F) for (V, F), f in zip([rows(.86, 1., 2, .0026, False, 60), rows(.84, 1., 2, .0028, False, 30)], flip)], None)
def bicorne():
    fr = Frame(.951, .03); X = .131; gap = lambda x: .0065 + .0625 * np.exp(-(np.abs(x) / .063) ** 3.0)
    add('h_bicornecrown', fr, *body([(1, -.002, .02), (1, .002, .0), (1, .004, .004, 1), (1, .003, .034), (.94, .001, .050), (.7, 0, .058), (.35, 0, .061, 1), (0, 0, .0615)]))
    def flap(sg, H, nu, nv):
        u = np.sin(np.linspace(-1, 1, nu) * PI / 2); x = X * u; yb = -.013 * np.abs(u) ** 2.4; g = gap(x); top = H * (1 - np.abs(u) ** 2.5) ** .60 + .007; R = []
        R.append(np.stack([x, yb + .0015, sg * np.maximum(g - .012, 0)], -1)); R.append(np.stack([x, yb - .0028, sg * (g - .002)], -1)); R.append(np.stack([x, yb - .0005, sg * (g + .0035)], -1))
        for v in np.linspace(.10, 1, nv): h = v * top; R.append(np.stack([x, yb + h, sg * (g + .0050 + .16 * h - .9 * h * h)], -1))
        V, F = grid(np.array(R)); V, F = slab(np.array(R), .0026); f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); c = V[F].mean(1); k = (np.abs(c[:, 0]) < .03) & (c[:, 1] > .02) & (c[:, 1] < .045); w = (f[k][:, 2] * sg * (np.abs(c[k][:, 2]) - np.abs(c[k][:, 2]).mean())).sum(); return V, F if w > 0 else F[:, ::-1]
    add('h_bicorne', fr, *[join(flap(1, .062, nu, nv), flap(-1, .078, nu, nv)) for nu, nv in ((33, 7), (17, 3), (9, 2))])
# ======== shakos ========
def shako(name, P, front=.950, lean=.03, bands=True, chev=False, pk=(1.27, .031, .42), rear=None, sink=.0025, bot=.0125, topb=.012, na=(44, 20, 9)):
    """P: rows (how much wider than the head, height) from the band to the crown's edge."""
    fr = Frame(front, lean); d = prof(P); H = P[-1][1]; K = [(1, -.002, .02), (1, .0006, 0.)] + [(1, p[0], p[1], 3 if i in (0, len(P) // 2, len(P) - 1) else 2 - i % 2) for i, p in enumerate(P)] + [(1, P[-1][0] - .0012, H + .0010, 1), (1, P[-1][0] - .0035, H, 1), (.90, P[-1][0] * .8, H - sink), (.4, P[-1][0] * .3, H - sink, 1), (0, 0, H - sink)]
    add(name, fr, *body(K, None, na)); g = []
    if bands: g.append(band([(1, d(0) - .0004, -.0008), (1, d(0) + .0014, -.0004), (1, d(bot) + .0014, bot), (1, d(bot) - .0004, bot + .0006)], na=na)); g.append(band([(1, d(H - topb) - .0004, H - topb - .0006), (1, d(H - topb) + .0014, H - topb), (1, d(H) + .0014, H + .0004), (1, d(H) - .0010, H + .0014)], na=na))
    if chev:  # leather bracing sewn to the sides, in a V
        for sd in (1, -1):
            for t0 in (-.52, .52):
                a = np.linspace(PI / 2 + t0, PI / 2, 7) * sd; h = np.linspace(H - topb, bot, 7); w = .0042
                R = np.array([[((A + d(hh) + .0014) * np.sin(aa + s * w / .06 * .8), hh, (B + d(hh) + .0014) * np.cos(aa + s * w / .06 * .8)) for s in (-1, -.8, .8, 1)] for aa, hh in zip(a, h)]); R[:, [0, 3]] *= [.975, 1, .975]; V, F = grid(R); g.append([(V, facing(V, F)), None, None])
    g.append(peak(pk[0], pk[1], pk[2], d(0) + .0005, .0015))
    if rear: g.append(peak(rear[0], rear[1], rear[2], d(0) + .0005, .0015, back=True))
    add(name + 'l', fr, *mix(*g)); return fr, d, H
def shakos():
    fr, d, H = shako('h_shakofr', [(.0030, 0), (.0040, .018), (.0056, .045), (.0084, .075), (.0125, .105)], chev=True); w = oval(d); add('h_shakofrp', fr, *badges(LOZENGE, (0, .047), w)); add('h_shakofre', fr, *badges(EAGLE, (0, .044), w))
    fr, d, H = shako('h_stovepipe', [(.0030, 0), (.0034, .03), (.0040, .065), (.0048, .101)], bands=False, pk=(1.10, .029, .40)); add('h_stovepipep', fr, *badges(TALL, (0, .049), oval(d), relief=.0010))
    # the shako of 1812 with its raised front
    fr, d, H = shako('h_belgic', [(.0030, 0), (.0034, .03), (.0036, .060), (.0040, .091)], bands=False, pk=(1.10, .029, .40)); w = oval(d); g = []
    for na, nv in ((18, 6), (8, 3), (4, 2)):
        a = np.linspace(-1.12, 1.12, na + 1); top = .092 + .028 * np.clip(np.cos(a / 1.12 * PI / 2), 0, 1) ** .55; V, F = slab(np.array([np.stack([(A + .0052) * np.sin(a), .004 + v * (top - .004), (B + .0052 + .0015 * v) * np.cos(a)], -1) for v in np.linspace(0, 1, nv + 1)]), .0028); g.append((V, F))
    g = [(V, F if (np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])[:, 2] * (V[F].mean(1)[:, 2] - V[:, 2].mean())).sum() >= 0 else F[:, ::-1]) for V, F in g]; add('h_belgicf', fr, *g); add('h_belgicp', fr, *badges(CROWNED, (0, .054), lambda x, h: w(x, h) + .0030))
    # its plaited cord, hung across the front
    C = lambda n: np.array([((A + .0085) * np.sin(a), .080 - .030 * np.cos(a / 1.45 * PI / 2) ** 1.2, (B + .0085) * np.cos(a)) for a in np.linspace(-1.45, 1.45, n)]); add('h_belgicc', fr, *[tube(C(n), np.full(n, .0024), m, True, wool(.35)) for n, m in ((25, 6), (11, 3))], None)
    shako('h_shakoat', [(.0030, 0), (.0040, .018), (.0055, .045), (.0075, .075), (.0100, .099)], bands=True, topb=.008, bot=.006, rear=(1.0, .024, .55))
    fr, d, H = shako('h_kiver', [(.0030, 0), (.0032, .018), (.0050, .040), (.0098, .064), (.0195, .088)], bands=True, topb=.007, bot=.008, sink=.012); add('h_kiverp', fr, *badges(FLAME, (0, .038), oval(d)))
    fr, d, H = shako('h_albert', [(.0032, 0), (.0020, .025), (.0000, .052), (-.0030, .083)], bands=True, topb=.008, bot=.008, rear=(1.05, .022, .60)); add('h_albertp', fr, *badges(STAR, (0, .036), oval(d)))
    # square-topped lancer cap
    fr = Frame(.950, .03); sq = lambda p, a, r: p if r[2] < .056 else np.stack([p[:, 0], p[:, 1], p[:, 2]], -1) * np.stack([1 / ((np.abs(np.sin(a)) + np.abs(np.cos(a))) * .72 + .18 * (1 - ss(.055, .085, r[2]))), 1 + 0 * a, 1 / ((np.abs(np.sin(a)) + np.abs(np.cos(a))) * .72 + .18 * (1 - ss(.055, .085, r[2])))], -1)
    add('h_czapka', fr, *body([(1, -.002, .02), (1, .0006, 0), (1, .003, 0), (1, .0032, .025, 1), (.97, .002, .048)], None)); add('h_czapkat', fr, *body([(.97, .002, .047), (.88, 0, .057), (.86, .001, .068, 1), (.98, .004, .084), (1.12, .008, .1055), (1.12, .0065, .1070, 1), (.6, 0, .1065, 1), (0, 0, .1065)], sq, (48, 24, 8)))
    add('h_czapkal', fr, *mix(band([(1, .0026, -.0005), (1, .0044, 0), (1, .0046, .011), (1, .0028, .0115)]), peak(1.2, .030, .42, .0035, .0015)))
# ======== leather helmets ========
def helmets():
    # Austria 1798, Bavaria 1800: a caterpillar of wool over the crown
    fr = Frame(.950, .05); K = [(1, -.002, .02), (1, .0006, 0), (1, .0032, 0), (1, .0040, .026), (.985, .0035, .046, 1), (.90, .0030, .066), (.72, .002, .081, 1), (.42, .001, .0905), (0, 0, .0930)]; w = oval(.0040)
    add('h_raupe', fr, *body(K)); add('h_raupel', fr, *mix(band([(1, .0036, -.0006), (1, .0052, -.0002), (1, .0052, .0065), (1, .0036, .007)]), peak(1.25, .031, .38, .0038, .0015), peak(.95, .016, .7, .0038, .0015, back=True)))
    arc = lambda n, r, a0=-1.02, a1=1.50: np.array([(0, .030 + np.cos(t) * r[0], -np.sin(t) * r[1] - .001) for t in np.linspace(a0, a1, n)])
    add('h_raupec', fr, *[tube(arc(n, (.0835, .0830)), np.stack([np.interp(np.linspace(0, 1, n), [0, .08, .5, 1], [.013, .0195, .0190, .012]), np.interp(np.linspace(0, 1, n), [0, .08, .5, 1], [.015, .0225, .0200, .012])], 1), m, True, wool(.22 if m > 6 else .08)) for n, m in ((30, 14), (12, 7), (6, 5))])
    add('h_raupep', fr, *badges(SHIELD, (0, .036), oval(lambda h: .0042 - .10 * np.maximum(h - .03, 0)), relief=.0018))
    # the felt casque of Potemkin's reform, 1786: the crest runs from ear to ear
    add('h_potemkin', fr, *[(lambda V, F: (np.stack([V[:, 2], V[:, 1], -V[:, 0] - .004], -1), F))(*tube(arc(n, (.0760, .0680), -1.35, 1.35), np.interp(np.linspace(0, 1, n), [0, .1, .9, 1], [.009, .0165, .0165, .009]), m, True, wool(.26 if m > 6 else .08))) for n, m in ((30, 12), (12, 6), (6, 5))])
    # Austria 1769-1798: the Kaskett, its front and back flaps standing up
    add('h_kaskett', fr, *body([(1, -.002, .02), (1, .0006, 0), (1, .0032, 0), (1, .0030, .045), (.95, .002, .060), (.70, 0, .066, 1), (0, 0, .067)])); g = []
    for na, nv in ((20, 6), (10, 3), (5, 1)):
        q = []
        for c, half, H0, sh in ((0, 1.16, .090, 4), (PI, 1.35, .052, 6)): a = np.linspace(-half, half, na + 1); top = H0 * (.50 + .50 * np.exp(-(np.abs(a) / (half * .86)) ** sh)); R = np.array([np.stack([(A + .0062 + .002 * v) * np.sin(a + c), v * top - .0005, (B + .0062 + .003 * v) * np.cos(a + c)], -1) for v in np.linspace(0, 1, nv + 1)]); V, F = slab(R, .0030); q.append((V, F))
        q = [(V, F if (np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]) * (V[F].mean(1) - [0, .03, np.sign(V[:, 2].mean()) * (np.abs(V[:, 2]).max() - .0022)])).sum() >= 0 else F[:, ::-1]) for V, F in q]; g.append(join(*q))
    add('h_kaskettf', fr, *g); add('h_kaskettp', fr, *badges(SHIELD, (0, .041), oval(.0075), relief=.0018))
    # the spiked helmet: leather skull, squared peaks with metal edges
    fr = Frame(.950, .06); K = [(1, -.002, .02), (1, .0006, 0), (1, .0032, 0), (1, .0042, .018), (.985, .0038, .034, 1), (.92, .003, .049), (.80, .002, .061, 1), (.60, .001, .0705), (.34, 0, .0765, 1), (0, 0, .0785)]; add('h_pick', fr, *body(K))
    add('h_pickl', fr, *mix(peak(1.18, .029, .50, .0036, .0015, p=3.4, q=.42), peak(1.30, .021, .85, .0036, .0015, back=True, p=3., q=.5), band([(1, .0036, .0010), (1, .0048, .0014), (1, .0048, .0060), (1, .0036, .0064)], -1.3, 1.3)))
    lath = lambda pr, n: (lambda V, F: tidy(V, facing(V, F, (0, .10, -.002))))(*grid(np.array([[(r * np.sin(t), h, r * np.cos(t) - .002) for t in np.arange(n) / n * 2 * PI] for r, h in pr]), True))
    spike = [(.0215, .0705), (.0215, .0735), (.0165, .0790), (.0085, .0815), (.0060, .0850), (.0085, .0875), (.0060, .0900), (.0052, .0980), (.0030, .1130), (.0006, .1270), (0, .1275)]; add('h_picks', fr, lath(spike, 14), lath(spike[::2] + spike[-1:], 7), lath([(.016, .074), (.006, .086), (0, .1275)], 4))
    add('h_pickp', fr, *badges(EAGLE, (0, .034), oval(lambda h: .0044 - .16 * np.maximum(h - .032, 0)), relief=.0018))
    # its field cover, 1892: one bag of cloth over helmet, peaks and spike
    cov = [(.020, .0745), (.0135, .0800), (.0092, .0860), (.0078, .0960), (.0058, .1120), (.0030, .1270), (0, .1285)]
    add('h_pickc', fr, *mix(body([(1, .0010, -.0030, 1), (1, .0048, -.0030), (1, .0058, .010, 1), (1, .0062, .020), (.985, .0056, .036, 1), (.92, .0050, .051), (.80, .0038, .063, 1), (.60, .003, .0722), (.34, .002, .0778, 1), (0, 0, .0800)], lambda p, a, r: p + np.stack([p[:, 0], 0 * a, p[:, 2]], -1) * (.012 * np.sin(a * 7 + r[2] * 60) * ss(.0, .03, r[2]))[:, None]), peak(1.18, .0305, .50, .0050, .0022, .0030, p=3.4, q=.42), peak(1.30, .0225, .85, .0050, .0022, .0030, back=True, p=3., q=.5), [lath(cov, 12), lath(cov[::2], 6), lath([cov[0], cov[3], cov[-1]], 4)]))
    # heavy cavalry: metal skull, crest and horsehair
    fr = Frame(.951, .05); K = [(1, -.002, .02), (1, .0006, 0), (1, .0034, 0), (1, .0042, .020), (.98, .0038, .038, 1), (.90, .003, .054), (.74, .002, .067, 1), (.50, .001, .0765), (0, 0, .0815)]; add('h_casque', fr, *body(K))
    add('h_casqueb', fr, *mix(body([(1, .003, -.001), (1, .0062, .0), (1, .0074, .008, 1), (1, .0068, .018), (1, .0040, .0205)]), peak(1.18, .027, .50, .0045, .0015)))
    ridge = lambda n, up: np.array([(0, .020 + np.cos(t) * (.0635 + up), -np.sin(t) * (.0700 + up) - .001) for t in np.linspace(-.70, 1.18, n)])
    add('h_casquec', fr, *[tube(ridge(n, .009), np.stack([np.full(n, .0052), np.interp(np.linspace(0, 1, n), [0, .15, .8, 1], [.012, .0155, .011, .006])], 1), m) for n, m in ((18, 10), (9, 6), (5, 4))])
    mane = lambda n: np.array([(0, np.interp(t, [0, .25, .45, 1], [.104, .099, .078, -.045]), np.interp(t, [0, .25, .45, 1], [-.004, -.052, -.081, -.086])) for t in np.linspace(0, 1, n)])
    add('h_casquem', fr, *[tube(mane(n), np.stack([np.interp(np.linspace(0, 1, n), [0, .2, .6, 1], [.005, .009, .021, .017]), np.interp(np.linspace(0, 1, n), [0, .2, .6, 1], [.006, .009, .010, .004])], 1), m, True, wool(.30 if m > 6 else .1, 5)) for n, m in ((22, 14), (10, 7), (6, 5))])
# ======== fur and feathers ========
def furs():
    def fur(K, amp, na, seed, bulge=lambda a: 0 * a):
        g = []
        for i, n in enumerate(na):
            r_ = np.random.default_rng(seed); K_ = [r for r in K if len(r) < 4 or r[3] > i]; hi = np.array([r[2] for r in K_]); T = r_.random((len(K_), n)); T = T - .5; s = np.sin(np.arange(n) / n * 2 * PI * 9 + 1.3) * .35
            def mod(p, a, r, K_=K_, T=T): j = [q[2] for q in K_].index(r[2]); k = amp * ss(.0, .02, r[2]) * (1 if i == 0 else .4); m = (T[j] + s[:len(a)] * np.sin(r[2] * 90)) * k + bulge(a) * r[2]; q = p.copy(); f = np.hypot(p[:, 0], p[:, 2]) + 1e-6; q[:, 0] += p[:, 0] / f * m; q[:, 2] += p[:, 2] / f * m; q[:, 1] += (T[j] * .5) * k * (r[2] > .03); return q
            g.append(lathe(K, n, i, mod))
        return g
    fr = Frame(.950, .03); hs = np.linspace(.012, .150, 15); K = [(1, -.002, .02), (1, .001, -.001), (1, .006, .0005)] + [(1, float(np.interp(h, [0, .05, .10, .150], [.008, .0150, .0165, .0100])), float(h), 3 if j % 5 == 2 else 2 if j % 2 == 0 else 1) for j, h in enumerate(hs)] + [(.86, .009, .1605), (.60, .006, .1690, 1), (.28, .003, .1735), (0, 0, .1750)]
    add('h_bearskin', fr, *fur(K, .0065, (46, 22, 9), 3))
    # the Highlanders' bonnet: knitted band with its dice, ostrich feathers wired up over it, tails hanging at the right
    K = [(1, .004, .018), (1, .010, .024)] + [(1, float(np.interp(h, [.03, .07, .11, .135], [.014, .021, .0185, .008])), float(h), 3 if j % 4 == 1 else 2 if j % 2 else 1) for j, h in enumerate(np.linspace(.034, .130, 11))] + [(.80, .008, .139), (.45, .004, .146, 1), (0, 0, .149)]
    add('h_feather', fr, *fur(K, .0105, (46, 22, 9), 5, lambda a: -.05 * np.sin(a))); add('h_featherb', fr, *body([(1, -.002, .02), (1, .0006, 0), (1, .0032, 0), (1, .0040, .010, 1), (1, .0044, .022), (1, .001, .024)]))
    tails = [[(-.066, .070, .012), (-.076, .062, .010), (-.080, .040, .008), (-.078, .015, .006), (-.073, -.008, .004)], [(-.064, .075, -.012), (-.074, .066, -.016), (-.078, .046, -.020), (-.076, .024, -.022), (-.071, .004, -.022)], [(-.062, .072, .032), (-.071, .064, .034), (-.073, .044, .034), (-.070, .022, .032), (-.066, .006, .030)]]
    add('h_featherl', fr, *[join(*[tube(np.array(t), [.004, .009, .0105, .0095, .004], m, True, wool(w)) for t in tails[:q]]) for m, w, q in ((8, .4, 3), (5, .1, 3), (4, 0, 1))])
    # an upright plume, and a round tuft
    for n, h, r in (('h_plume', .085, .0105), ('h_hackle', .052, .0095), ('h_pompon', .022, .0110)): add(n, lambda V: V, *[tube(np.array([(0, t * h, 0) for t in np.linspace(0, 1, k)]), np.array([np.interp(t, [0, .12, .5, .85, 1], [.45, .85, 1, .8, .25]) * r for t in np.linspace(0, 1, k)]), m, True, wool(.30 if m > 6 else .05)) for k, m in ((12, 10), (6, 6), (4, 4))])
# ======== caps ========
def caps():
    fr = Frame(.956, .09)  # the kepi: lower in front, its round top sunk a little
    lean = lambda p, a, r: np.stack([p[:, 0], p[:, 1] - r[2] * .20 * (p[:, 2] / (B * .9)) * ss(.012, .055, r[2]), p[:, 2] + .13 * r[2] * ss(.01, .06, r[2])], -1)
    add('h_kepi', fr, *body([(1, .0030, .0195), (.985, .0034, .026, 1), (.95, .0032, .040), (.90, .0030, .055, 1), (.875, .0030, .0635), (.875, .0010, .0650, 1), (.80, 0, .0630), (0, 0, .0625)], lean)); add('h_kepib', fr, *body([(1, -.002, .02), (1, .0006, 0), (1, .0032, 0), (1, .0036, .010, 1), (1, .0034, .0205), (1, .0015, .0212)], lean))
    pipe = lambda n, m: tidy(*(lambda V, F: (V, facing(V, F)))(*grid(np.array([[((A * .875 + .0030 + .0013 * np.cos(q)) * np.sin(t), .0640 + .0013 * np.sin(q) - .0640 * .20 * np.cos(t), (B * .875 + .0030 + .0013 * np.cos(q)) * np.cos(t) + .13 * .0640) for t in np.arange(n) / n * 2 * PI] for q in np.linspace(0, 2 * PI, m + 1)]), True))); add('h_kepip', fr, pipe(44, 5), pipe(20, 3), None)
    add('h_kepil', fr, *mix(peak(1.05, .031, .62, .0036, .0010, p=3.2, q=.45), band([(1, .0036, .0012), (1, .0050, .0016), (1, .0050, .0062), (1, .0036, .0066)], -1.15, 1.15)))
    # soft-topped service caps
    def flat(name, band_h, wide, top, sag, seed=0): lift = lambda p, a, r: np.stack([p[:, 0], p[:, 1] + (p[:, 2] / (B + wide) * sag + .0018 * np.sin(a * 5 + seed) * (r[0] > .5)) * ss(band_h, top, r[2]), p[:, 2]], -1); add(name, fr2, *body([(1, .0034, band_h - .001), (1, .006, band_h + .003, 1), (1, wide * .72, band_h + (top - band_h) * .45), (1, wide, top - .003), (1, wide - .001, top + .0012, 1), (.93, wide * .8, top + .0030), (.6, wide * .4, top + .0025, 1), (0, 0, top + .0010)], lift))
    fr2 = Frame(.957, .07); bnd = lambda name, h: add(name, fr2, *body([(1, -.002, .02), (1, .0006, 0), (1, .0032, 0), (1, .0036, h * .5, 1), (1, .0036, h), (1, .001, h + .0008)]))
    flat('h_sdcap', .026, .0145, .055, .0050); bnd('h_sdcapb', .0265); flat('h_furazhka', .024, .0100, .056, .0020, 2); bnd('h_furazhkab', .0245)
    add('h_capl', fr2, *mix(peak(1.08, .028, .70, .0036, .0010, p=2.8, q=.48), band([(1, .0036, .0012), (1, .0050, .0016), (1, .0050, .0066), (1, .0036, .0070)], -1.15, 1.15))); add('h_capp', fr2, *badges(circle(.0095, 14, 1, 1.15), (0, .020), oval(.0040), relief=.0012))
    # the Austrian field cap with its folded flaps, two buttons in front
    fl = lambda p, a, r: np.stack([p[:, 0], p[:, 1] - .0030 * (p[:, 2] / B) * ss(.02, .06, r[2]), p[:, 2]], -1); add('h_feldkappe', fr2, *body([(1, -.002, .02), (1, .0006, 0), (1, .0030, 0), (1, .0030, .030, 1), (.985, .0030, .050), (.95, .0028, .0625), (.90, .001, .0660, 1), (.78, 0, .0640), (0, 0, .0615)], fl)); g = []
    for i, na in enumerate((40, 18, 9)):
        a = np.linspace(.10, 2 * PI - .10, na + 1); top = .034 + .010 * (.5 - .5 * np.cos(a)) - .012 * np.exp(-((np.minimum(a, 2 * PI - a)) / .55) ** 2); R = np.array([np.stack([(A + d) * np.sin(a), v * top - .0006, (B + d) * np.cos(a)], -1) for d, v in ((.0028, 0), (.0052, .0), (.0060, .5), (.0056, 1.), (.0030, 1.01))]); V, F = grid(R); g.append((V, facing(V, F)))
    add('h_feldkappef', fr2, *g); add('h_feldkappel', fr2, *peak(1.05, .029, .62, .0036, .0010, p=2.8, q=.48))
    # the Serbian sajkaca: a soft cap folded in lengthways like a boat
    boat = lambda p, a, r: np.stack([p[:, 0], p[:, 1] - (.0135 * np.exp(-(p[:, 0] / .017) ** 2) - .004 * np.abs(p[:, 2] / B) ** 3) * ss(.045, .066, r[2]) * (1 if r[2] > .03 else 0), p[:, 2]], -1)
    add('h_sajkaca', fr2, *body([(1, -.002, .02), (1, .0006, 0), (1, .0034, 0), (1, .0046, .022), (1, .0040, .0235, 1), (1, .0022, .025, 1), (.97, .0018, .044), (.88, .0015, .0600), (.74, .001, .0680, 1), (.46, 0, .0690), (.22, 0, .0690, 1), (0, 0, .0690)], boat))
    # the blue bonnet of the Highlands: flat, knitted, pulled down to one side
    side = lambda p, a, r: np.stack([p[:, 0] - .010 * ss(.012, .03, r[2]), p[:, 1] + .16 * p[:, 0] * ss(.012, .03, r[2]), p[:, 2]], -1); add('h_bonnet', fr2, *body([(1, -.002, .02), (1, .0006, 0), (1, .0030, 0), (1, .0034, .012), (1, .011, .020, 1), (1, .0195, .028), (1, .0185, .038, 1), (.90, .013, .046), (.62, .006, .0540, 1), (0, 0, .0565)], side))
    # the fez, its tassel falling behind
    fr3 = Frame(.953, .10); add('h_fez', fr3, *body([(1, -.002, .02), (1, .0004, 0), (1, .0028, .0), (.96, .0024, .030), (.90, .0018, .060), (.875, .0010, .0715), (.84, 0, .0730, 1), (0, 0, .0730)]))
    tas = np.array([(0, .0735, .0), (0, .0750, -.020), (.002, .0735, -.044), (.003, .066, -.060), (.003, .055, -.0655), (.003, .040, -.0685), (.003, .022, -.0705), (.003, .010, -.0705)]); add('h_fezt', fr3, tube(tas, [.0012, .0014, .0014, .0014, .0034, .0052, .0062, .0050], 8, True, wool(.3)), tube(tas[::2], [.0012, .0016, .0040, .0058], 5), None)
# ======== sun helmets and the steel helmets ========
def steel():
    fr = Frame(.951, .06)
    brim = lambda L: (lambda p, a, r: p if len(r) < 5 else np.stack([p[:, 0] + np.sin(a) * L(a) * r[4], p[:, 1] - L(a) * r[4] * (.42 + .10 * np.cos(a) ** 2) + r[5], p[:, 2] + np.cos(a) * L(a) * r[4]], -1))
    L = lambda a: .021 + .008 * np.clip(np.cos(a), 0, 1) ** 2 + .017 * np.clip(-np.cos(a), 0, 1) ** 2
    add('h_sunhelm', fr, *body([(1, -.002, .02), (1, .0010, .004), (1, .0030, .003, 1, .5, -.0012), (1, .0030, .003, 3, 1., -.0012), (1, .0030, .003, 1, 1.03, .0004), (1, .0045, .0045, 3, .97, .0014), (1, .0050, .006, 1, .5, .0012), (1, .0060, .009), (1, .0075, .016, 1), (1, .0070, .030), (.94, .0060, .050), (.78, .005, .067, 1), (.52, .003, .0790), (.24, .001, .0845, 1), (0, 0, .0860)], brim(L)))
    pug = lambda p, a, r: p + np.stack([np.sin(a), 0 * a, np.cos(a)], -1) * (.0010 * np.sin(r[2] * 1500 + a * 2))[:, None]; add('h_sunhelmb', fr, *body([(1, .0066, .0090), (1, .0100, .0105), (1, .0106, .0145, 1), (1, .0096, .0165, 1), (1, .0106, .0195, 1), (1, .0092, .0235), (1, .0060, .0250)], pug))
    # the Ottoman cloth helmet: long bands wound over a light frame
    def wound(p, a, r): k = ss(.004, .02, r[2]) * ss(.078, .06, r[2]); w = np.sin(r[2] * 330 + 1.1 * np.sin(a) + 2.2 * np.cos(a * 1.0)) + .6 * np.sin(r[2] * 250 - 2.0 * np.sin(a) + 1); return p + np.stack([p[:, 0], 0 * a, p[:, 2]], -1) * (.030 * w * k)[:, None]
    add('h_kabalak', fr, *body([(1, -.002, .02), (1, .0010, .003), (1, .0030, .003, 1, .5, -.0012), (1, .0030, .003, 3, 1., -.0010), (1, .0050, .0045, 1, .97, .0022), (1, .0062, .008)] + [(k, .0072, h, l) for k, h, l in ((1, .012, 1), (1, .017, 2), (1, .022, 1), (.99, .027, 3), (.98, .032, 1), (.96, .037, 2), (.93, .042, 1), (.89, .047, 3), (.84, .052, 1), (.78, .057, 2), (.70, .062, 1), (.60, .067, 3), (.46, .072, 1), (.28, .076, 2))] + [(0, .001, .078)], lambda p, a, r: wound(brim(lambda a: .009 + .010 * np.abs(np.cos(a)) ** 1.5)(p, a, r), a, r)))
    # Adrian, 1915: skull, rim with its two peaks, crest
    fr = Frame(.953, .05); add('h_adrian', fr, *body([(1, .0040, .0045), (1, .0046, .016), (.985, .0044, .030, 1), (.93, .0040, .045), (.82, .003, .057, 1), (.64, .002, .0665), (.36, .001, .0730, 1), (0, 0, .0755)]))
    L = lambda a: .0085 + .0165 * np.clip(np.cos(a), 0, 1) ** 1.6 + .0175 * np.clip(-np.cos(a), 0, 1) ** 1.6
    add('h_adrianr', fr, *body([(1, -.002, .018), (1, .0015, .002), (1, .0040, .0030, 1, .5, -.0014), (1, .0040, .0030, 3, 1., -.0014), (1, .0040, .0032, 1, 1.04, .0002), (1, .0044, .0040, 3, .98, .0008), (1, .0046, .0044, 1, .5, .0006), (1, .0050, .0052), (1, .0040, .0066)], brim(L)))
    ridge = lambda n: np.array([(0, .012 + np.cos(t) * .0660, -np.sin(t) * .0690 + .001) for t in np.linspace(-.62, .78, n)]); add('h_adrianc', fr, *[tube(ridge(n), np.stack([np.full(n, .0042), np.interp(np.linspace(0, 1, n), [0, .15, .85, 1], [.0010, .0088, .0085, .0010])], 1), m) for n, m in ((16, 8), (8, 5), (4, 4))])
    add('h_adrianp', fr, *badges(FLAME, (0, .030), oval(lambda h: .0046 - .10 * np.maximum(h - .03, 0)), relief=.0020))
    # the British steel helmet, 1915: a shallow bowl with a wide rim, nearly round
    fr = Frame(.957, .02); rnd = lambda p, a, r: np.stack([p[:, 0] * (1 + .150 * ss(1., .0, (r[2] - .004) / .05) + .02), p[:, 1] - (.0015 * np.cos(2 * a) if r[1] > .012 else 0), p[:, 2]], -1)
    add('h_brodie', fr, *body([(1, -.001, .018), (1, .004, .004, 1), (1, .012, -.0005, 1), (1, .0225, -.0050), (1, .0240, -.0046, 1), (1, .0236, -.0034), (1, .0150, .0010, 1), (1, .0085, .0045), (1, .0060, .0100, 1), (1, .0048, .0190), (.975, .0044, .0300, 1), (.91, .004, .0400), (.78, .003, .0490, 1), (.56, .002, .0555), (.28, .001, .0590, 1), (0, 0, .0600)], rnd, (48, 22, 10)))
    # German helmets of 1916 and 1935: the skirt steps down behind the brow
    def german(name, down, vis, out_, H, wide):
        fr = Frame(.952, .02); K = [(0, 0, H), (.30, .002, H - .0020, 1), (.56, .004, H - .0085), (.78, .0055 * wide, H - .0205, 1), (.92, .0075 * wide, H - .0350), (.99, .0090 * wide, H - .0480, 1), (1, .0100 * wide, .012)]; S = [(.35, 0, 1), (.7, 0, 3), (1., 0, 3), (1.02, 1, 3), (.86, 1.6, 1)]
        def make(na, lv):
            a = np.arange(na) / na * 2 * PI; w = np.abs(np.arctan2(np.sin(a), np.cos(a))); k = ss(.80, 1.22, w); bk = ss(1.9, 2.9, w); d0 = .0100 * wide; R = [np.stack([(A * r[0] + r[1]) * np.sin(a), r[2] + 0 * a, (B * r[0] + r[1]) * np.cos(a)], -1) for r in K if len(r) < 4 or r[3] > lv]
            dn = (1 - k) * vis[1] + k * (down + .004 * bk) + .012; ou = (1 - k) * vis[0] + k * (out_ + .008 * bk)
            for v, inn, l in S:
                if l <= lv: continue
                e = ou * v ** 1.7 - inn * .0016; R.append(np.stack([(A + d0 + e) * np.sin(a), .012 - dn * min(v, 1) + (inn > 1) * .004 + 0 * a, (B + d0 + e) * np.cos(a) + (1 - k) * .004 * v], -1))
            for v, h, l in ((.55, 0., 1), (0., .0, 0), (-1., .034, 0)):  # the lining side
                if l <= lv and l: continue
                e = ou * max(v, 0) ** 1.7; R.append(np.stack([(A + (d0 + e - .0034 if v >= 0 else .002)) * np.sin(a), (.012 - dn * v if v >= 0 else h) + 0 * a, (B + (d0 + e - .0034 if v >= 0 else .002)) * np.cos(a)], -1))
            V, F = grid(np.array(R), True); return tidy(V, helmet(V, F))
        add(name, fr, make(56, 0), make(26, 1), make(12, 2)); return fr
    fr = german('h_stahl16', .044, (.016, .0050), .0105, .0715, 1.0); add('h_stahl16l', fr, *[join(*[tube(np.array([(s * (.0590), .0165, .010), (s * .0662, .0168, .010), (s * .0700, .0170, .010)]) , [.0062, .0052, .0046], m) for s in (1, -1)]) for m in (10, 6)], None)
    german('h_stahl35', .037, (.0125, .0045), .0075, .0680, .92)
    # the American M1 and the Soviet helmet of 1940
    def pot(name, K, low, lip, front=.951):
        fr = Frame(front, .03); f = lambda p, a, r: p if len(r) < 5 else np.stack([p[:, 0] + np.sin(a) * lip(a) * r[4], p[:, 1] - low(a) * r[5], p[:, 2] + np.cos(a) * lip(a) * r[4]], -1); add(name, fr, *body([(1, .0015, .034, 3, 0, 0.)] + K, f, (48, 22, 10)))
    pot('h_m1', [(1, .0040, .010, 1, 0, 1.0), (1, .0085, .000, 3, .92, 1.0), (1, .0092, .000, 3, 1.02, 1.0), (1, .0088, .0012, 1, .92, 1.0), (1, .0092, .006, 1, .35, .75), (1, .0098, .012, 3, .0, .4), (1, .0098, .024, 1), (.985, .0095, .036), (.93, .0085, .049, 1), (.82, .007, .060), (.62, .005, .0690, 1), (.34, .002, .0745), (0, 0, .0765)], lambda a: .022 - .021 * np.exp(-(np.arctan2(np.sin(a), np.cos(a)) / .95) ** 4), lambda a: .0035 + .0045 * np.clip(np.cos(a), 0, 1) ** 2 + .0020 * np.clip(-np.cos(a), 0, 1))
    pot('h_ssh40', [(1, .0040, .010, 1, 0, 1.0), (1, .0075, .000, 3, .92, 1.0), (1, .0082, .000, 3, 1.02, 1.0), (1, .0078, .0014, 1, .90, 1.0), (1, .0085, .006, 1, .45, .75), (1, .0092, .012, 3, .10, .4), (1, .0092, .024, 1), (.98, .0090, .038), (.92, .0082, .051, 1), (.80, .0068, .062), (.60, .0045, .0710, 1), (.32, .002, .0765), (0, 0, .0785)], lambda a: .026 - .024 * np.exp(-(np.arctan2(np.sin(a), np.cos(a)) / 1.05) ** 4), lambda a: .0060 + .0040 * np.clip(np.cos(a), 0, 1) ** 2)
    # the Red Army's pointed cloth helmet, 1919
    fr = Frame(.951, .07); seam = lambda p, a, r: p * (1 - .020 * np.abs(np.cos(a * 3)) ** 14 * ss(.03, .06, r[2]) * ss(.14, .11, r[2]))[:, None] ** [1, 0, 1]
    add('h_buden', fr, *body([(1, -.002, .02), (1, .0006, 0), (1, .0032, 0), (1, .0040, .022, 1), (.985, .0040, .036), (.92, .0035, .052, 1), (.78, .003, .070), (.56, .002, .089, 1), (.32, .001, .106), (.14, .001, .120, 1), (.05, .001, .1290), (0, 0, .1330)], seam, (48, 24, 9))); g = []
    for i, na in enumerate((36, 18, 9)): a = np.linspace(1.02, 2 * PI - 1.02, na + 1); R = np.array([np.stack([(A + d) * np.sin(a), v * (.036 + .006 * np.cos((a - PI) * 1.0) ** 2) - .0006, (B + d) * np.cos(a)], -1) for d, v in ((.0028, 0), (.0056, .0), (.0070, .5), (.0066, 1.), (.0034, 1.02))]); V, F = grid(R); g.append((V, facing(V, F)))
    add('h_budenf', fr, *g); add('h_budenl', fr, *peak(1.10, .030, .55, .0036, .0010, th=.0030, p=2.6, q=.5)); add('h_budens', fr, *[badge(STAR5, (0, .049), oval(lambda h: .0042 - .20 * np.maximum(h - .036, 0)), .0012, .0002, lv=0), badge(STAR5, (0, .049), oval(lambda h: .0042 - .20 * np.maximum(h - .036, 0)), .0012, .0002, lv=0), None])
tricorne(); bicorne(); shakos(); helmets(); furs(); caps(); steel()
save()
