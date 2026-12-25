# Uniforms of 1700-1945, the parts that are cut and folded rather than draped: the skirts of the eighteenth-century
# coat with their corners hooked back, the tails of the coatee with their turnbacks, the French greatcoat buttoned back
# for the march, and the collar that falls over. Swept surfaces round the body, in the soldiers' rest pose.
# Run: python figures_uniform.py <workdir>
import numpy as np, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from wearlib import ss
out = sys.argv[1]; PI = np.pi
z = np.load(out + '/body.npz'); isb = z['isbody']; P, BW = z['P'][isb], z['BW'][isb]; arm = BW[:, [3, 4, 5, 6, 11, 12]].sum(1); Q = P[arm < .3]
CZ = .012  # the middle of the trunk
def env(y, a, w):
    """How far the body reaches at a height, by direction (0: front, a quarter turn: the left side)."""
    q = Q[abs(Q[:, 1] - y) < w]; A = np.arctan2(q[:, 0], q[:, 2] - CZ); r = np.hypot(q[:, 0], q[:, 2] - CZ)
    R = np.array([max(r[np.abs((A - t + PI) % (2 * PI) - PI) < .22].max(initial=.05), .05) for t in AG]); R = np.minimum(R, .115)
    for _ in range(3): R = (np.roll(R, 1) + 2 * R + np.roll(R, -1)) / 4
    return np.interp(a, np.append(AG, 2 * PI), np.append(R, R[0]))
AG = np.linspace(0, 2 * PI, 96, endpoint=False)
def grid(R, flip):
    r, c = R.shape[:2]; F = []
    for i in range(r - 1):
        for j in range(c - 1): p, q = i * c + j, i * c + j + 1; F += [[p, p + c, q + c], [p, q + c, q]]
    F = np.array(F); return R.reshape(-1, 3), (F[:, ::-1] if flip else F)
def join(gs):
    V, F, n = [], [], 0
    for v, f in gs: V.append(v); F.append(f + n); n += len(v)
    return np.vstack(V), np.vstack(F)
def save(name, *lv):
    """lv: the part at three levels of detail (its edges would fray if a program thinned it out)."""
    V, F = lv[0]; more = {f'{k}{i}': x for i, g in enumerate(lv) for k, x in zip(('P', 'F'), g)}; np.savez(f'{out}/w_{name}.npz', P=V, A=V, W=np.zeros((len(V), 13)), F=F, **more); print('DONE', name, [len(g[1]) for g in lv], V.min(0).round(3), V.max(0).round(3))
class Skirt:
    """Skirts hung from the waist: front and back give the direction of their edges from waist (t = 0) to hem (t = 1)."""
    def __init__(o, hem, front, back, ease=.014, flare=.03, folds=9, amp=.004, pleat=0., dip=0., lift=.0, top=.604): o.hem, o.front, o.back, o.ease, o.flare, o.folds, o.amp, o.pleat, o.dip, o.lift, o.top = hem, front, back, ease, flare, folds, amp, pleat, dip, lift, top
    def at(o, a, t, up=0.):
        """The point in direction a (from the front round to the back, 0..pi), t of the way down."""
        hem = o.hem + o.dip * (a / PI - .5); y = o.top - (o.top - hem) * t; W, H = env(.60, a, .012), np.maximum(env(.50, a, .03), env(.47, a, .03)); u = np.clip((.604 - y) / .085, 0, 1); d = np.clip((.604 - y) / .30, 0, 1.2)
        r = W + .0125 + (np.maximum(H + o.ease, W + .0125) - W - .0125) * u * u * (3 - 2 * u) + o.flare * d ** 1.1
        f = (.62 * np.sin(a * o.folds + 1.3 + 1.1 * np.sin(a * 2 + .4)) + .3 * np.sin(a * o.folds * 1.63 + 2.1)) * u; r = r + o.amp * f * np.clip(d * 1.6, 0, 1)
        if o.pleat: r = r + o.pleat * np.exp(-((a - 1.95) / .34) ** 2) * (.5 + .5 * np.cos((a - 1.95) * 26)) * np.clip((.604 - y) / .05, 0, 1) * (1 - .35 * d)  # pleats let in below the hip button
        r = r + up; return np.stack([r * np.sin(a), y, CZ + r * np.cos(a)], -1)
    def sheet(o, f0, f1, nt=26, na=34, up=lambda t, s: 0., t0=0., t1=lambda s: 1.):
        """Both halves of the cloth between two lines (direction by share of the way down)."""
        gs = []
        T = np.linspace(0, 1, nt); X = np.linspace(0, 1, na); R = np.zeros((nt, na, 3))
        for j, s in enumerate(X):
            t = t0 + (t1(s) - t0) * T; a = f0(t) * (1 - s) + f1(t) * s; R[:, j] = np.array([o.at(np.array([a_]), np.array([t_]), up(t_, s))[0] for a_, t_ in zip(a, t)])
        for sd in (1, -1): v, f = grid(R * [sd, 1, 1], sd < 0); gs.append((v, f))
        return join(gs)
def thick(V, F, th=.0030):
    """Cloth has two sides and an edge: the second lies th inside the first."""
    n = np.zeros_like(V); c = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for k in range(3): np.add.at(n, F[:, k], c)
    n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12; e = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); s = np.sort(e, 1); _, inv, k = np.unique(s, axis=0, return_inverse=True, return_counts=True); e = e[k[inv.reshape(-1)] == 1]; m = len(V)
    return np.vstack([V, V - n * th]), np.vstack([F, F[:, ::-1] + m, np.stack([e[:, 1], e[:, 0], e[:, 0] + m], 1), np.stack([e[:, 1], e[:, 0] + m, e[:, 1] + m], 1)])
line = lambda a, b, p=1.: (lambda t: a + (b - a) * np.clip(t, 0, 1.2) ** p)
def turned(name, sk, wf, wb, near=.0030):
    """A skirt whose front (and back) corners are folded outwards: the coat's cloth between the folds, and the strips of lining on it."""
    f, b = sk.front, sk.back; save(name, *[thick(*sk.sheet(f, b, nt, na)) for nt, na in ((13, 30), (7, 14), (4, 5))])
    puff = lambda t, s: near + .0022 * np.sin(PI * min(1., s * 1.15)) + .0012 * t; lv = []  # the fold is round, not pressed flat
    for nt, na in ((13, 6), (7, 3), (4, 2)):
        st = []
        if wf: st.append(thick(*sk.sheet(f, lambda t: f(t) + wf(t), nt, na, puff, .0, lambda s: 1 - .10 * s), .0022))
        if wb: st.append(thick(*sk.sheet(b, lambda t: b(t) - wb(t), nt, na, puff, .02, lambda s: 1 - .08 * s), .0022))
        lv.append(join(st))
    save(name + 'turn', *lv)
# the long coat of about 1700-1789: cut wide, to just above the knee, its four corners hooked together in pairs
turned('longskirt', Skirt(.335, line(.42, 1.62, .9), line(PI - .02, PI - .50, 1.2), ease=.018, flare=.036, folds=7, amp=.005, pleat=.010, dip=-.012), lambda t: .03 + .62 * t ** .8, lambda t: .03 + .40 * t)
# the coatee, about 1790-1855: the front ends at the waist, two tails hang behind
turned('tails', Skirt(.405, line(1.72, 2.30, .85), line(PI - .012, PI - .06), ease=.014, flare=.020, folds=6, amp=.0025, pleat=.004, dip=-.004), lambda t: .015 + .30 * t ** .8, lambda t: .015 + .24 * t ** .9)
# the French capote on the march: the front corners buttoned back
turned('capote', Skirt(.315, line(.03, 1.02, 1.25), lambda t: PI + 0 * t, ease=.018, flare=.052, folds=8, amp=.0065, dip=-.006), lambda t: .015 + .42 * t ** 1.1, None)
