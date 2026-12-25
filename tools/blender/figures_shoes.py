# Shoes, boots and gaiters of AD 100-1945, swept round the foot of the soldiers' body: rings from the tip of the toe over the
# instep and round the heel up the leg, with a sole, a heel and whatever closes them. Three levels of detail each.
# Run: python figures_shoes.py <workdir>   (numpy only; figures_pack.py puts the parts into the models/*.js files)
import numpy as np, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hatlib import *
D2R = PI / 180
# Rings: upper/front point (y, z), lower/back point (y, z), half width, roundness above and below. They lie .003-.005 off the skin.
R_ = np.array([
    [.0118, .1192, .0066, .1192, .0030, 2.2, 2.4], [.0190, .1160, .0042, .1166, .0118, 2.4, 3.0], [.0228, .1090, .0040, .1098, .0190, 2.4, 3.6], [.0252, .0998, .0040, .1000, .0242, 2.3, 4.0],
    [.0276, .0888, .0040, .0880, .0278, 2.2, 4.0], [.0312, .0770, .0040, .0750, .0293, 2.1, 4.0], [.0358, .0652, .0040, .0610, .0284, 1.95, 4.0], [.0412, .0540, .0046, .0460, .0263, 1.82, 5.0],
    [.0475, .0440, .0060, .0310, .0245, 1.75, 5.6], [.0548, .0354, .0078, .0160, .0234, 1.75, 6.0], [.0628, .0288, .0092, .0010, .0226, 1.8, 6.0], [.0710, .0242, .0098, -.0150, .0217, 1.9, 5.6],
    [.0790, .0214, .0100, -.0290, .0206, 2.0, 4.6], [.0860, .0200, .0102, -.0402, .0199, 2.0, 3.4], [.0925, .0192, .0215, -.0432, .0194, 2.0, 2.4], [.0990, .0190, .0430, -.0410, .0196, 2.0, 2.1],
    [.1060, .0192, .0700, -.0360, .0204, 2.0, 2.0], [.1130, .0197, .0955, -.0352, .0217, 2.0, 2.0], [.1210, .0204, .1190, -.0370, .0234, 2.0, 2.0],
    [.1450, .0224, .1450, -.0420, .0290, 2.0, 2.0], [.1700, .0246, .1700, -.0482, .0344, 2.0, 2.0], [.2000, .0264, .2000, -.0526, .0388, 2.0, 2.0], [.2300, .0290, .2300, -.0516, .0380, 2.0, 2.0], [.2640, .0350, .2640, -.0462, .0355, 2.0, 2.0],
    [.2875, .0428, .2875, -.0396, .0357, 2.0, 2.0], [.3150, .0498, .3150, -.0328, .0383, 2.0, 2.0], [.3450, .0568, .3450, -.0324, .0417, 2.0, 2.0]])
XZ, XC = [-.045, -.035, -.020, -.005, .010, .025, .040, .055, .075, .090, .105, .120], [.0578, .0586, .0618, .0645, .0666, .0686, .0710, .0722, .0726, .0722, .0704, .0686]  # the middle of the foot, by depth
YX, CX = [.095, .230, .250, .264, .275, .2875, .300, .315, .345], [.0648, .0648, .0637, .0615, .0595, .0571, .0550, .0536, .0522]                                                 # and of the leg, by height
def mid(y, z): g = np.interp(y, [.055, .095], [0, 1]); return np.interp(z, XZ, XC) * (1 - g) + np.interp(y, YX, CX) * g
def axis(y): return np.interp(y, [.08, .20, .23, .264, .2875, .315, .345], [-.008, -.013, -.0112, -.0055, .0016, .0088, .0122])
uy = lambda y: np.interp(y, R_[17:, 0], np.arange(17, len(R_)))  # the ring at a height of the leg
def cr(K, t):
    K = np.asarray(K, float); n = len(K); t = np.clip(np.asarray(t, float), 0, n - 1); i = np.minimum(t.astype(int), n - 2); f = (t - i)[..., None]; p = lambda j: K[np.clip(j, 0, n - 1)]; a, b, c, d = p(i - 1), p(i), p(i + 1), p(i + 2); m, k = (c - a) / 2, (d - b) / 2
    return b * (2 * f ** 3 - 3 * f ** 2 + 1) + m * (f ** 3 - 2 * f ** 2 + f) + c * (3 * f ** 2 - 2 * f ** 3) + k * (f ** 3 - f ** 2)
# the height of the welt, where the leather meets the sole: with a heel, and without
WZ, WELT = [-.044, -.012, .001, .016, .031, .046, .061, .100, .119], {True: [.0108, .0106, .0100, .0088, .0072, .0056, .0050, .0050, .0072], False: [.0034] * 8 + [.0058]}
class Last:
    """The shape a shoe is built on. flat: without a heel; toe: how much farther and slimmer its point is; ease: how much wider than the leg, by height."""
    def __init__(o, flat=False, toe=0., ease=None):
        K = R_.copy(); o.heel = not flat
        if flat: K[:14, 2] *= np.interp(np.arange(14), [0, 7, 10, 13], [.75, .60, .30, .28]); K[14, 2] = .0125
        if toe: w = np.interp(np.arange(len(K)), [0, 1, 2, 3, 4, 5], [1, .9, .62, .32, .1, 0]); K[:, 1] += toe * w; K[:, 3] += toe * w; K[:, 4] *= 1 - 7 * toe * np.array([0, 1.6, 1.5, 1.0, .4, *[0] * (len(K) - 5)]); K[0, [0, 2]] += .0010
        o.K, o.ease = K, ease
    def at(o, u, t, off=0.):
        """The point at ring u and angle t (0 the instep, pi the sole or heel), off outwards."""
        u, t = np.broadcast_arrays(np.asarray(u, float), np.asarray(t, float)); k = cr(o.K, u); c, s = np.cos(t), np.sin(t); n = np.where(c > 0, k[..., 5], k[..., 6]); f = lambda q: np.sign(q) * np.abs(q) ** (2 / n)
        y = (k[..., 0] + k[..., 2]) / 2 + (k[..., 0] - k[..., 2]) / 2 * f(c); z = (k[..., 1] + k[..., 3]) / 2 + (k[..., 1] - k[..., 3]) / 2 * f(c); x = mid(y, z); p = np.stack([x + k[..., 4] * f(s), y, z], -1)
        if o.ease is not None: r = p - np.stack([x, y, axis(y)], -1); r[..., 1] = 0; l = np.linalg.norm(r, axis=-1, keepdims=True) + 1e-9; p = p + r / l * o.ease(y, t)[..., None] * np.minimum(1, l / .01)
        return p if np.isscalar(off) and off == 0 else p + o.normal(u, t) * np.asarray(off, float)[..., None]
    def normal(o, u, t):
        e = 1e-3; u, t = np.broadcast_arrays(np.asarray(u, float), np.asarray(t, float)); n = np.cross(o.at(u, t + e) - o.at(u, t - e), o.at(np.minimum(u + e * 5, len(o.K) - 1), t) - o.at(np.maximum(u - e * 5, 0), t)); n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-12
        p = o.at(u, t); k = cr(o.K, u); y, z = (k[..., 0] + k[..., 2]) / 2, (k[..., 1] + k[..., 3]) / 2; return n * np.where(((p - np.stack([mid(y, z), y, z], -1)) * n).sum(-1) < 0, -1., 1.)[..., None]
def clip(V, F, f):
    """Keeps f > 0, cut cleanly."""
    V = [np.asarray(v) for v in V]; f = list(map(float, f)); out_, memo = [], {}
    def cut(a, b):
        k = (min(a, b), max(a, b))
        if k not in memo: t = f[a] / (f[a] - f[b]); memo[k] = len(V); V.append(V[a] + t * (V[b] - V[a]))
        return memo[k]
    for tr in F.tolist():
        q = [f[i] > 0 for i in tr]; c = sum(q)
        if c == 3: out_.append(tr)
        elif c == 1: i = q.index(True); a, b, d = tr[i], tr[(i + 1) % 3], tr[(i + 2) % 3]; out_.append([a, cut(a, b), cut(a, d)])
        elif c == 2: i = q.index(False); d, a, b = tr[i], tr[(i + 1) % 3], tr[(i + 2) % 3]; x, y = cut(d, a), cut(d, b); out_ += [[x, a, b], [x, b, y]]
    ids, inv = np.unique(np.array(out_), return_inverse=True); return np.array(V)[ids], inv.reshape(-1, 3)
def outside(V, F, c):
    """Turns the triangles away from the line c(point)."""
    a, b, d = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; n = np.cross(b - a, d - a); m = (a + b + d) / 3; return F if (n * (m - c(m))).sum() > 0 else F[:, ::-1]
core = lambda m: np.stack([mid(m[:, 1], m[:, 2]), np.where(m[:, 1] > .06, m[:, 1], .5 * m[:, 1] + .010), np.where(m[:, 1] > .06, axis(m[:, 1]), m[:, 2] * .8)], -1)
def lipped(V, F, th=.0022, deep=.0040, above=.030, knee=.225):
    """The open edge turned in: the thickness of the leather, and a little of its inside. (The edge at the welt lies on the sole.) Below the knee it is
    closed towards the leg: nobody looks down past the breeches to the ground."""
    e = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); _, inv, c = np.unique(np.sort(e, 1), axis=0, return_inverse=True, return_counts=True); e = e[c[inv.reshape(-1)] == 1]; e = e[V[e][:, :, 1].min(1) > above]
    n = np.zeros_like(V); k = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); [np.add.at(n, F[:, i], k) for i in range(3)]; n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12; ids = np.unique(e); at = np.full(len(V), -1); at[ids] = np.arange(len(ids)); m, g = len(V), len(ids)
    a = V[ids] - n[ids] * th; hi = (V[ids][:, 1:2] > knee) * 1.; b = a - (1 - hi) * [0, deep, 0] - n[ids] * [1, 0, 1] * (.0006 + .0062 * hi) - hi * [0, .0007, 0]; A_, B_ = at[e[:, 0]], at[e[:, 1]]; quad = lambda p, q, r, s: [np.stack([q, p, r], 1), np.stack([q, r, s], 1)]
    return np.vstack([V, a, b]), np.vstack([F, *quad(e[:, 0], e[:, 1], m + A_, m + B_), *quad(m + A_, m + B_, m + g + A_, m + g + B_)])
def shell(L, us, nt, keep, off=0., lip=.0022, above=.030):
    """A surface over the last, where keep(V) > 0. off: how far off it, a number or by ring."""
    t = np.arange(nt) / nt * 2 * PI; R = np.array([L.at(np.full(nt, u), t, np.full(nt, o)) for u, o in zip(us, np.broadcast_to(off, len(us)))]); R = np.concatenate([np.repeat(R[:1].mean(1, keepdims=True) + [0, 0, .0006], nt, 1), R]) if us[0] == 0 else R
    V, F = tidy(*grid(R, True)); F = outside(V, F, core); V, F = clip(V, F, keep(V)); return lipped(V, F, lip, above=above) if lip else (V, F)
over = lambda L, V, h=-.0004: V[:, 1] - np.interp(V[:, 2], WZ, WELT[L.heel]) - h  # above the welt
def upper(L, us, nt, top, off=0., lip=.0022): return shell(L, us, nt, lambda V: np.minimum(top(V), over(L, V)), off, lip)
def ribbon(L, uv, w, th=.0012, off=.0010, n=12, m=2, crown=.0003):
    """A strap laid on the leather. uv: its course as (ring, angle in degrees); w: its width, along it."""
    P = cr(np.array([(u, t * D2R) for u, t in uv]), np.linspace(0, len(uv) - 1, n)); C = L.at(P[:, 0], P[:, 1]); N = L.normal(P[:, 0], P[:, 1]); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-12; S = np.cross(N, T); S /= np.linalg.norm(S, axis=1)[:, None] + 1e-12
    W = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(np.atleast_1d(w))), np.atleast_1d(w)) if np.ndim(w) else np.full(n, w); rows = np.array([C + N * (off + th + crown * (1 - k * k)) + S * (W / 2 * k)[:, None] for k in np.linspace(-1, 1, m + 1)]); return away(*slab(rows, th), C, N * (off + th / 2))
def away(V, F, C, D=0.):
    """Turns a thin body's triangles outwards, away from its middle line C + D."""
    k = V[F]; f = np.cross(k[:, 1] - k[:, 0], k[:, 2] - k[:, 0]); m = k.mean(1); C = np.asarray(C) + D; c = C[np.argmin(((m[:, None] - C[None]) ** 2).sum(-1), 1)]; return V, F if (f * (m - c)).sum() > 0 else F[:, ::-1]
def rod(C, r, m=5):
    C = np.asarray(C, float); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-12; q = np.array([.3, .5, .8]); s = np.cross(T, q); s /= np.linalg.norm(s, axis=1)[:, None] + 1e-12; n = np.cross(T, s); a = np.arange(m) / m * 2 * PI; r = np.broadcast_to(np.asarray(r, float), (len(C),))
    G = C[:, None] + (s[:, None] * np.cos(a)[:, None] + n[:, None] * np.sin(a)[:, None]) * r[:, None, None]; G = np.concatenate([np.repeat(C[:1, None], m, 1), G, np.repeat(C[-1:, None], m, 1)]); return away(*tidy(*grid(G, True)), C)
def loopof(C, r, m=5):
    """A closed rod."""
    C = np.asarray(C, float); T = np.roll(C, -1, 0) - np.roll(C, 1, 0); T /= np.linalg.norm(T, axis=1)[:, None]; s = C - C.mean(0); s -= T * (s * T).sum(1)[:, None]; s /= np.linalg.norm(s, axis=1)[:, None]; n = np.cross(T, s); a = np.arange(m) / m * 2 * PI; G = C[:, None] + (s[:, None] * np.cos(a)[:, None] + n[:, None] * np.sin(a)[:, None]) * r
    return away(*tidy(*grid(np.concatenate([G, G[:1]]), True)), C)
def strip(C, S, w, th=.0007):
    """A length of ribbon: its middle line, the direction across it, its width along it."""
    C = np.asarray(C, float); w = np.interp(np.linspace(0, 1, len(C)), np.linspace(0, 1, len(w)), w); V, F = slab(np.array([C + np.asarray(S) * (w / 2 * k)[:, None] for k in (-1, 1)]), th); return V, F
def bow(L, u, t, off, k=1., hang=1.):
    """A ribbon tied in a bow, its loops lying along the strap it closes."""
    c = L.at(u, t * D2R, off); N = L.normal(u, t * D2R); U = np.array([0, 1., 0]) - N * N[1]; U /= np.linalg.norm(U); X = np.cross(U, N); g = []; p = lambda a, b, d: c + X * a * k + U * b * k + N * d * k
    for s in (1, -1):
        q = np.array([(0, 0, .0008), (.0045, .0012, .0028), (.0095, .0022, .0036), (.0128, .0016, .0024), (.0118, -.0002, .0006), (.0065, -.0008, .0002), (0, 0, .0002)]); g.append(strip([p(s * a, b, d) for a, b, d in q], U * k, [.0026, .0052, .0066, .0068, .0060, .0046, .0024]))
        q = np.array([(0, -.0004, .0010), (.0030, -.0050 * hang, .0016), (.0052, -.0110 * hang, .0010), (.0066, -.0165 * hang, .0004)]); g.append(strip([p(s * a, b, d) for a, b, d in q], (X * .95 + U * .3 * s) * k, [.0022, .0040, .0050, .0054]))
    return join(*g, rod([p(0, .0020, .0008), p(0, .0006, .0024), p(0, -.0022, .0008)], np.array([.0010, .0021, .0010]) * k, 6))
def sole(L, n, lv, out_=.0016):
    """The outsole: the welt's flat ledge, on which the leather stands, its edge, hollow under the arch; and a stacked heel."""
    heel = L.heel; zz = np.concatenate([[-.0438], np.linspace(-.040, .110, n), [.1162, .1190 + (L.K[0, 1] - .1192)]]); zz[-2] += (L.K[0, 1] - .1192) * .8; u, t = np.meshgrid(np.linspace(0, 13.8, 150), np.linspace(96, 264, 85) * D2R, indexing='ij'); P = L.at(u, t).reshape(-1, 3); d = P[:, 1] - np.interp(P[:, 2], WZ, WELT[heel]); low = P[(d > -.002) & (d < .0035)]
    hw = np.array([max([0, *np.abs(low[np.abs(low[:, 2] - z) < .0035][:, 0] - np.interp(z, XZ, XC))]) for z in zz]); hw[0] = .0085; hw[-1] = .0050
    for _ in range(2): hw[1:-1] = (hw[:-2] + 2 * hw[1:-1] + hw[2:]) / 4
    hw = hw + out_; hw[[0, -1]] -= .0004; xc = np.interp(zz, XZ, XC); base = np.interp(zz, WZ, WELT[heel]); arch = np.maximum(.0002, base - (.0048 if heel else .0032)) + (np.interp(zz, [.10, .119], [0, .0008]))
    side = lambda s, o_, y: np.stack([xc + s * (hw + o_), y, zz + np.where(np.arange(len(zz)) == 0, -o_, np.where(np.arange(len(zz)) == len(zz) - 1, o_, 0))], -1); ringof = lambda o_, y: np.concatenate([side(1, o_, y), side(-1, o_, y)[::-1]]); under = np.stack([xc, arch, zz], -1); under = np.concatenate([under, under[::-1]])
    G = [ringof(-.0078, base), ringof(-.0007, base), ringof(0, base - .0007), ringof(0, arch + .0007), ringof(-.0007, arch), under] if lv == 0 else [ringof(-.0070, base), ringof(0, base), ringof(-.0003, arch), under] if lv == 1 else [ringof(0, base), ringof(0, arch), under]; parts = [grid(np.array(G), True)]
    if heel:
        k = zz < -.0085; z2, x2, h2 = np.append(zz[k], -.0085), np.append(xc[k], np.interp(-.0085, XZ, XC)), np.append(hw[k], np.interp(-.0085, zz, hw)); r2 = lambda q, y: np.concatenate([np.stack([x2 + h2 * q, 0 * z2 + y, z2 * 1.], -1), np.stack([x2 - h2 * q, 0 * z2 + y, z2 * 1.], -1)[::-1]])
        parts.append(grid(np.array([r2(.99, .0066), r2(.975, .0034), r2(.955, .0002), r2(0, .0002)] if lv < 2 else [r2(1, .0066), r2(.96, .0002), r2(0, .0002)]), True))
    res = []
    for V, F in parts: V, F = tidy(V, F); k = V[F]; f = np.cross(k[:, 1] - k[:, 0], k[:, 2] - k[:, 0]); c = np.stack([np.interp(k.mean(1)[:, 2], XZ, XC), 0 * k[:, 0, 0] + .0035, k.mean(1)[:, 2] * .85], -1); res.append((V, F if (f * (k.mean(1) - c)).sum() > 0 else F[:, ::-1]))
    return join(*res)
def pair(g): V, F = g; return join((V, F), (V * [-1, 1, 1], F[:, ::-1]))
SHIN = lambda V: np.stack([np.zeros(len(V))] * 8 + [(V[:, 0] >= 0) * 1., np.zeros(len(V)), (V[:, 0] < 0) * 1.] + [np.zeros(len(V))] * 2, -1)
def as_hose(V):
    """What reaches over the knee bends as the stocking does."""
    d = np.load(out + '/hose.npz') if False else np.load(out + '/body.npz'); k = d['isbody'] & (d['BW'][:, 7:11].sum(1) > .5); P, Q = d['P'][k], d['BW'][k].astype(float); r = np.array([Q[np.argsort(((P - v) ** 2).sum(1))[:4]].mean(0) for v in V]); low = V[:, 1] < .22; r[low] = SHIN(V)[low]; r[:, [0, 1, 2, 3, 4, 5, 6, 11, 12]] = 0; return r / r.sum(1)[:, None]
def put(name, *lv, w=SHIN): add(name, lambda V: V, *[None if g is None else pair(g) for g in lv]); WEIGHT[name] = w
rings = lambda *k: np.concatenate([np.linspace(a, b, n, endpoint=False) for a, b, n in k[:-1]] + [np.linspace(k[-1][0], k[-1][1], k[-1][2])])
edge = lambda K, H: (lambda V: np.where(V[:, 1] > .030, np.interp(V[:, 2], K, H) - V[:, 1], 1.))
# ---- the low shoe with latchets (about 1550-1800) ----
LOW, FLAT, SLIM = Last(), Last(True), Last(True, .006)
topline = edge([-.045, -.036, -.022, .000, .012, .022, .034, .040], [.0560, .0552, .0462, .0418, .0440, .0560, .0690, .0700])
def low(us, nt, lv):
    g = [upper(LOW, us, nt, topline)]
    if lv < 2: n = 12 if lv == 0 else 6; g += [ribbon(LOW, [(10.7, s * 112), (10.2, s * 88), (9.3, s * 60), (8.6, s * 30), (8.35, s * -6), (8.3, s * -26)], [.0150, .0118, .0092, .0080, .0070, .0060], .0012, .0004 + (.0012 if s > 0 else 0), n, 2 if lv == 0 else 1) for s in (1, -1)]
    if lv == 0: g += [ribbon(LOW, [(8.9, s * 66), (8.2, s * 88), (7.7, s * 108), (7.5, s * 124)], .0022, .0006, .0002, 9, 1) for s in (1, -1)]  # the side seam
    return join(*g)
put('shoe', low(rings((0, 5, 7), (5, 12, 9), (12, 16, 6)), 26, 0), low(rings((0, 5, 4), (5, 12, 4), (12, 16, 3)), 12, 1), low(rings((0, 6, 2), (6, 15, 3)), 7, 2))
put('heelsole', sole(LOW, 15, 0), sole(LOW, 6, 1), sole(LOW, 3, 2, 0.)); put('flatsole', sole(FLAT, 15, 0, .0008), sole(FLAT, 6, 1, .0008), None)
def buckle(n, m):
    a = np.arange(n) / n * 2 * PI; q = lambda w: np.sign(w) * np.abs(w) ** .45; C = LOW.at(8.35 + .62 * q(np.sin(a)), 21 * D2R * q(np.cos(a)), .0044); return join(loopof(C, .00115, m), rod(LOW.at(8.35 + np.linspace(-.6, .6, 4), np.zeros(4), .0046), .0008, 4))
put('shoebuckle', buckle(20, 6), buckle(10, 4), None); put('shoetie', bow(LOW, 8.35, 0, .0036, 1.05), None, None)
# ---- the laced ankle boot (from about 1800) ----
ANKLE = Last(ease=lambda y, t: .0012 * np.interp(y, [.06, .11], [0, 1]) + .0012 * np.sin(y * 330 + 1.6 * np.cos(t)) * np.interp(y, [.045, .06, .10, .12], [0, 1, 1, 0]))
def laced(us, nt, lv):
    g = [upper(ANKLE, us, nt, edge([-.045, -.030, .000, .020, .030], [.1120, .1115, .1085, .1105, .1110]))]
    if lv < 2:
        n = 14 if lv == 0 else 7; g += [ribbon(ANKLE, [(7.6, s * 5), (8.6, s * 11), (11, s * 13), (14, s * 13), (17.2, s * 13)], [.0070, .0085, .0080, .0072, .0068], .0010, .0003, n, 2 if lv == 0 else 1) for s in (1, -1)]
        g += [ribbon(ANKLE, [(2.9, -112), (2.75, -70), (2.7, 0), (2.75, 70), (2.9, 112)], .0026, .0007, .0001, 18 if lv == 0 else 8, 1)]  # the edge of the toe cap
    if lv == 0: g += [ribbon(ANKLE, [(12.6, s * 104), (10.6, s * 100), (8.4, s * 92), (7.4, s * 112)], .0020, .0006, .0001, 12, 1) for s in (1, -1)]
    return join(*g)
put('ankleboot', laced(rings((0, 5, 7), (5, 12, 8), (12, 18, 9)), 26, 0), laced(rings((0, 5, 4), (5, 12, 4), (12, 18, 4)), 12, 1), laced(rings((0, 6, 2), (6, 18, 4)), 7, 2))
def laces(m, n):
    g = []; E = np.linspace(8.7, 16.7, 7 if m > 4 else 4)
    for i in range(len(E) - 1):
        for s in (1, -1): k = np.linspace(-1, 1, n); g.append(rod(ANKLE.at(E[i] + (k + 1) / 2 * (E[i + 1] - E[i]), s * k * 12.5 * D2R, .0020 + (.0016 if s > 0 else .0006) * (1 - k * k)), .00085, m if m < 5 else 4))
    if m > 4: c = ANKLE.at(16.9, 0., .0034); g += [rod(c + np.array(q) * [s, 1, 1], .0009, 4) for s in (1, -1) for q in ([(0, 0, 0), (.0055, .0022, .0016), (.0100, .0006, .0014), (.0072, -.0022, .0006), (0, -.0004, .0004)], [(0, 0, .0004), (.0034, -.0056, .0010), (.0056, -.0118, .0002)])]
    return join(*g)
put('bootlace', laces(5, 5), laces(3, 3), None)
# ---- the turned shoe of the Middle Ages: thin sole, no heel, slightly pointed, a thong round the ankle ----
SOFT = Last(True, .006, lambda y, t: .0010 * np.sin(y * 300 + 1.8 * np.cos(t)) * np.interp(y, [.040, .055, .09, .10], [0, 1, 1, 0]))
turned = lambda us, nt: upper(SOFT, us, nt, edge([-.045, -.030, .000, .020, .030], [.0940, .0930, .0880, .0870, .0860]))
put('turnshoe', turned(rings((0, 5, 7), (5, 12, 8), (12, 16.6, 7)), 24), turned(rings((0, 5, 4), (5, 12, 4), (12, 16.6, 3)), 11), turned(rings((0, 6, 2), (6, 16.6, 4)), 7)); put('turnsole', sole(SLIM, 15, 0, .0005), sole(SLIM, 6, 1, .0005), None)
def level(L, y, ang):
    """The course round the ankle at height y(angle): the rings there lie on a slope, from the heel up to the instep."""
    u = np.linspace(9.5, 17.5, 81); return [(float(np.interp(y(a), L.at(u, np.full(81, a * D2R))[:, 1], u)), a) for a in ang]
def thong(lv):
    g = [ribbon(SOFT, level(SOFT, lambda a: .0765 - .0035 * np.cos(a * D2R), np.linspace(0, 360, 25)), .0030, .0010, .0002, 30 if lv == 0 else 12, 1)]
    if lv == 0: c = SOFT.at(level(SOFT, lambda a: .0733, [24])[0][0], 24 * D2R, .0022); g += [rod(np.array([c, c + [.0022, -.006, .0016], c + [.0030, -.0125, .0010]]), .0010, 4), rod(np.array([c, c + [-.0012, -.005, .0022], c + [-.0016, -.0105, .0018]]), .0010, 4), rod(np.array([c + [-.002, 0, 0], c, c + [.002, 0, 0]]), [.0012, .0020, .0012], 5)]
    return join(*g)
put('shoethong', thong(0), thong(1), None)
# ---- the steel shoe of plate armour: narrow lames from the ankle to the toe ----
def sabaton(nt, lv):
    L = Last(True, .007); k = np.arange(1, 13) if lv == 0 else np.arange(1, 13, 2) if lv == 1 else np.array([3, 8, 12]); us = np.sort(np.concatenate([[0, .5], k + .02, k + (.96 if lv == 0 else 1.9 if lv == 1 else 3.)])); us = np.append(us[us < 13.6], [14.4, 16.6])
    off = np.where(us < 1, .0006, np.where(us > 13.7, .0012, np.where(np.isin(np.round(us - .02, 3), np.round(k * 1., 3)), .0002, .0022))); return shell(L, us, nt, lambda V: np.minimum(edge([-.045, .0, .030], [.1000, .0980, .0980])(V), over(L, V)), off, .0016)
put('sabaton', sabaton(24, 0), sabaton(12, 1), sabaton(7, 2))
# ---- boots to the knee ----
wave = lambda y, t, a: a * (np.sin(y * 250 + 1.5 * np.cos(t) + .8 * np.sin(2 * t)) + .6 * np.sin(y * 410 - 2.1 * np.sin(t))) * np.interp(y, [.040, .058, .100, .150], [0, 1, 1, .12])
RIDE = Last(ease=lambda y, t: np.interp(y, [.05, .09, .15, .20, .24, .27], [0, .0050, .0060, .0048, .0072, .0100]) + wave(y, t, .0016)); JACK = Last(ease=lambda y, t: np.interp(y, [.05, .09, .15, .20, .24, .27], [0, .0042, .0044, .0030, .0052, .0070]) + wave(y, t, .0012))
def shaft(L, top, us, nt, lv, cuff):
    g = [upper(L, us, nt, edge([-.06, -.02, .02, .04], [top + .004, top, top + .001, top + .006]))]
    if lv < 2 and cuff: g.append(ribbon(L, [(uy(top - .004), a) for a in np.linspace(0, 360, 13)], .0060, .0010, .0002, 28 if lv == 0 else 11, 1))
    if lv == 0: g += [ribbon(L, [(12.4, s * 96), (14, s * 98), (17, s * 96), (20, s * 94), (uy(top - .006), s * 92)], .0022, .0006, .0001, 14, 1) for s in (1, -1)]  # the seam up the side
    return join(*g)
for nm, L, top, cuff in (('highboot', RIDE, .252, True), ('jackboot', JACK, .240, False)): put(nm, shaft(L, top, rings((0, 5, 7), (5, 12, 8), (12, 18, 10), (18, 23, 9)), 26, 0, cuff), shaft(L, top, rings((0, 5, 4), (5, 12, 4), (12, 18, 5), (18, 23, 5)), 12, 1, cuff), shaft(L, top, rings((0, 6, 2), (6, 18, 4), (18, 23, 3)), 7, 2, cuff))
# ---- the Roman marching sandal: a nailed sole and its thongs over the bare foot ----
def caliga(n, m):
    B_ = Last(True); g = []; b = lambda uv, w=.0052, k=1., off=-.0030: g.append(ribbon(B_, uv, w, .0012, off, max(4, int(n * k)), m))
    for s in (1, -1):
        for u0, u1 in ((3.6, 4.4), (5.0, 5.7), (6.4, 6.9), (7.8, 8.1), (9.2, 9.2)): b([(u0, s * 124), (u0 + .2, s * 92), ((u0 + u1) / 2, s * 48), (u1, 0)], [.0066, .0054, .0044, .0040])
        b([(11.5, s * 128), (12.2, s * 96), (12.8, s * 56), (12.9, 0)], [.0080, .0062, .0050, .0050]); b([(12.6, s * 150), (13.6, s * 128), (14.6, s * 90), (14.8, s * 40), (14.6, 0)], [.0080, .0068, .0056, .0050, .0050]); b([(16.6, s * 180), (16.6, s * 120), (16.4, s * 60), (16.2, 0)], .0050, 1., -.0034)
    b([(4.2, 0), (6.4, 0), (9.2, 0), (12.9, 0), (16.2, 0)], .0050, 1.4); b([(12.0, 180), (13.4, 180), (15.0, 180), (16.6, 180)], .0090, .8); return join(*g)
put('caliga', caliga(12, 1), caliga(5, 1), None)
# ---- gaiters of linen, wool or canvas, buttoned up the outer side, with a tongue over the instep ----
LEG = Last(ease=lambda y, t: np.interp(y, [.045, .075, .12, .20, .345], [0, .0022, .0030, .0032, .0034]) + .0009 * np.sin(y * 310 + 1.7 * np.cos(t) + .9 * np.sin(2 * t)) * np.interp(y, [.05, .068, .105, .15], [0, 1, 1, .15]) + .0007 * np.sin(y * 420 - 1.3 * np.cos(t)) * np.interp(y, [.24, .262, .30, .33], [0, 1, 1, .2]))
def gaiter(us, nt, top, tilt=0., lip=.0014): return shell(LEG, us, nt, lambda V: np.minimum.reduce([top + tilt * (V[:, 2] - axis(V[:, 1])) - V[:, 1], over(LEG, V, .0022), 1.35 * V[:, 1] + .0025 - V[:, 2]]), .0022, lip, .012)
strapped = [uy(.2553), uy(.2615), uy(.2677)]  # (rows for the garter strap)
put('gaiterlong', gaiter(np.append(rings((6, 12, 9), (12, 18, 10), (18, 22.6, 9)), [*strapped, *np.linspace(uy(.276), 26, 7)]), 26, .330, .10), gaiter(rings((6, 12, 4), (12, 18, 5), (18, 26, 8)), 12, .330, .10), gaiter(rings((6, 18, 4), (18, 26, 4)), 7, .330, .10, 0), w=as_hose)
put('gaiterhalf', gaiter(rings((6, 12, 9), (12, 18, 10), (18, 23, 9)), 26, .240), gaiter(rings((6, 12, 4), (12, 18, 5), (18, 23, 5)), 12, .240), gaiter(rings((6, 18, 4), (18, 23, 3)), 7, .240, 0., 0))
def anklet(us, nt, lv):
    g = [shell(LEG, us, nt, lambda V: np.minimum(.128 - V[:, 1], V[:, 1] - .034 - .55 * np.maximum(0, V[:, 2] + .02)), .0022, .0018 if lv < 2 else 0, .012)]
    if lv < 2: g += [ribbon(LEG, [(u, 28), (u, 70), (u, 112), (u, 140)], .0090, .0010, .0022, 10 if lv == 0 else 4, 1) for u in (14.9, 17.4)]  # its two straps
    if lv == 0:
        for u in (14.9, 17.4): a = np.arange(10) / 10 * 2 * PI; q = lambda w: np.sign(w) * np.abs(w) ** .5; g.append(loopof(LEG.at(u + .42 * q(np.sin(a)), (92 + 13 * q(np.cos(a))) * D2R, .0040), .0008, 4))
    return join(*g)
put('anklet', anklet(rings((9, 13, 7), (13, 19, 11)), 26, 0), anklet(rings((9, 13, 3), (13, 19, 5)), 12, 1), anklet(rings((9, 19, 4)), 7, 2))
def puttee(n, rows, lv, pitch=.0245, s0=.036, tape=True):
    """A strip of cloth wound up the leg from the ankle, each turn lapping over the one below, tied with a tape."""
    us_ = lambda s: np.where(s < .121, 18 - (.121 - s) / .0145, uy(np.maximum(s, .121))); s1 = .2405; N_ = (s1 - s0) / pitch; tau = np.linspace(0, N_, int(N_ * n) + 1); g = []; R = []
    for k, o_ in rows: s = np.clip(s0 + pitch * (tau + (k - .30) * 1.34), s0 + .012, s1); R.append(LEG.at(us_(s), tau * 2 * PI + 2.2, np.full(len(tau), o_)))
    V, F = tidy(*grid(np.array(R))); g.append((V, outside(V, F, core)))
    t = np.arange(n) / n * 2 * PI; w = tidy(*grid(np.array([LEG.at(np.full(n, uy(y)), t, np.full(n, o_)) for y, o_ in ((.2405, .0031), (.2412, .0018), (.2404, -.0052))]), True)); g.append((w[0], w[1] if (np.cross(w[0][w[1][:, 1]] - w[0][w[1][:, 0]], w[0][w[1][:, 2]] - w[0][w[1][:, 0]])[:, 1]).sum() > 0 else w[1][:, ::-1]))  # its upper edge, closed towards the leg
    if tape: g.append(ribbon(LEG, [(us_(np.array(.2335 + .0012 * np.sin(a * D2R)))[()], a) for a in np.linspace(0, 360, 13)], .0075, .0009, .0022, 26 if lv == 0 else 11, 1))
    return join(*g)
put('puttee', puttee(28, [(0, .0004), (0, .0030), (.5, .0021), (1, .0008)], 0), puttee(12, [(0, .0004), (0, .0030), (1, .0008)], 1), shell(LEG, rings((13, 23, 5)), 7, lambda V: .2405 - V[:, 1], .0022, 0))
# the same in a broader band of wool, its end tucked in: the leg windings of the early Middle Ages
put('winding', puttee(26, [(0, .0002), (0, .0026), (.5, .0017), (1, .0006)], 0, .0310, .043, False), puttee(12, [(0, .0002), (0, .0026), (1, .0006)], 1, .0310, .043, False), shell(LEG, rings((14.6, 23, 5)), 7, lambda V: .2405 - V[:, 1], .0016, 0))
# ---- the garter that holds the stocking below the breeches, tied on the outer side ----
garter = lambda lv: join(ribbon(LOW, [(uy(.2335), a) for a in np.linspace(0, 360, 13)], .0115, .0010, .0012, 30 if lv == 0 else 12, 2 if lv == 0 else 1), *([bow(LOW, uy(.2335), 88, .0028, 1.45, 1.1)] if lv == 0 else []))
put('garter', garter(0), garter(1), None)
save('s_')
