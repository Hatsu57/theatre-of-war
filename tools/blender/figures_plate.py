# Plate for arms and legs, piece by piece, as smooth as it comes from the hammer: shoulder lames, upper and lower cannon, elbow
# cop with its wing, bell-shaped gauntlet with hand and finger plates; thigh plate, knee cop, greave. Every piece is swept round
# the limb at its own distance from what is worn underneath, has a thickness and turned edges, and moves with one bone only (the
# cops at elbow and knee halfway between two), as steel does. Three levels of detail each; the leather straps are a part of their own.
# Run: python figures_plate.py <workdir>   (numpy only)
import numpy as np, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from hatlib import *; import wearlib as L
D2R = PI / 180; z = np.load(out + '/body.npz'); P, Po, BW, FW, isb = z['P'], z['Po'], z['BW'], z['FW'], z['isbody']; X = P[:, 0] > 0
near = lambda a, c, w: np.exp(-((((a - c + PI) % (2 * PI)) - PI) / w) ** 2); tent = lambda x, w: np.maximum(0, 1 - np.abs(x) / w); arc = lambda t: np.sqrt(np.clip(1 - t * t, 0, 1))
def normals(V, F):
    n = np.zeros_like(V); c = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); [np.add.at(n, F[:, i], c) for i in range(3)]; return n / (np.linalg.norm(n, axis=1)[:, None] + 1e-15)
def coat(sink=.005):
    """The mail coat under the plates as the website draws it (see get() in figures_pack.py)."""
    a = np.load(f'{out}/w_coat.npz'); A, F = a['A'], a['F'][:, :3]; V = L.rest(A, L.weights(A)); V[:, 0] += np.sign(A[:, 0]) * .013 * L.ss(.15, .95, (L.along(A) - L.LU) / L.LF) * (L.seam(A) > 0)
    k = (L.join(A) > .002) & (A[:, 0] > 0); o = V - normals(V, F) * sink; return o[k], (o[A[:, 0] > 0], L.weights(A)[A[:, 0] > 0])
arm = BW[:, [3, 4, 11]].sum(1); ct_, COAT = coat(); ARM = np.vstack([P[isb & X & (arm > .5)], ct_]); h_ = np.load(f'{out}/hose.npz'); hp, hf = h_['P'], h_['F'][:, :3]; hose = (hp - normals(hp, hf) * .003)[(hp[:, 0] > .004) & (hp[:, 1] < .53)]
sab = np.load(f'{out}/s_sabaton.npz')['P0']; sab = sab[(sab[:, 0] > 0) & (sab[:, 1] > .062) & (sab[:, 2] < .052)]; LEG = np.vstack([P[isb & X & (BW[:, 7:9].sum(1) > .5)], hose, sab])
class Limb:
    """What a limb with its clothes measures at every height: smoothed, so that the steel round it is even."""
    def __init__(o, pts, y0, y1, band=.008, sm=2.2, waves=3, n=None):
        o.y = np.arange(y0, y1, .004); m = 48; t = np.arange(m) / m * 2 * PI; U = np.stack([np.cos(t), np.sin(t)], 1); blur = lambda A: np.apply_along_axis(lambda v: np.convolve(np.pad(v, 8, 'edge'), K, 'valid'), 0, A); K = np.exp(-(np.arange(-8, 9) / sm) ** 2 / 2); K /= K.sum()
        S = [pts[abs(pts[:, 1] - y) < band][:, [0, 2]] for y in o.y]; o.c = blur(np.array([(s.max(0) + s.min(0)) / 2 for s in S])); H = np.array([((s - c) @ U.T).max(0) for s, c in zip(S, o.c)]); f = np.fft.rfft(H, axis=1); f[:, waves + 1:] = 0; o.H = blur(np.fft.irfft(f, m, axis=1)); o.m = m
    def at(o, y, th, off=0.):
        y, th, off = np.broadcast_arrays(np.asarray(y, float), th, off); i = np.clip((y - o.y[0]) / .004, 0, len(o.y) - 1.001); a = i.astype(int); f = i - a; j = (th % (2 * PI)) / (2 * PI) * o.m; b = j.astype(int) % o.m; g = j - np.floor(j); q = (b + 1) % o.m
        r = (o.H[a, b] * (1 - g) + o.H[a, q] * g) * (1 - f) + (o.H[a + 1, b] * (1 - g) + o.H[a + 1, q] * g) * f + off; c = o.c[a] * (1 - f)[..., None] + o.c[a + 1] * f[..., None]; return np.stack([c[..., 0] + r * np.cos(th), y, c[..., 1] + r * np.sin(th)], -1)
A_, G_ = Limb(ARM, .470, .772), Limb(LEG, .050, .512)
PIV = np.array([.106, .774]); FAN = []
for a in np.arange(0, 91, 5) * D2R:  # over the point of the shoulder: half-planes turning round a line from front to back
    q = ARM[ARM[:, 1] > .70]; d, t = q[:, :2] - PIV, None; u = d @ [np.cos(a), np.sin(a)]; w = abs(d @ [-np.sin(a), np.cos(a)]); k = (w < .010) & (u > 0); FAN.append([u[k].max() if k.any() else np.nan, q[k, 2].max() if k.any() else np.nan, -q[k, 2].min() if k.any() else np.nan])
FAN = np.array(FAN); g_ = np.arange(len(FAN))
for i in range(3): b_ = np.isnan(FAN[:, i]); FAN[b_, i] = np.interp(g_[b_], g_[~b_], FAN[~b_, i])
FAN = np.array([np.convolve(np.pad(FAN[:, i], 3, 'edge'), np.array([1, 3, 6, 8, 6, 3, 1]) / 28, 'valid') for i in range(3)]).T
def dome(phi, th, off=0.):
    phi, th, off = np.broadcast_arrays(np.asarray(phi, float), th, off); f, b, a = (np.interp(phi, np.arange(0, 91, 5) * D2R, FAN[:, i]) for i in (1, 2, 0)); s = np.sin(th); w = (f + b) / 2 + (f - b) / 2 * s; u = (a + off) * np.cos(th)
    return np.stack([PIV[0] + u * np.cos(phi), PIV[1] + u * np.sin(phi), (w + off) * s], -1)
# ---- one piece of steel ----
def plate(G, close=False, th=.0018, rim=1):
    """G: rows of points on its outer face. Its inner face is kept only where it can be seen past the edges (rim: how many rows)."""
    r, c = G.shape[:2]; V, F = grid(G, close); m = c if close else c - 1; mid = G.mean(1); k = np.arange(len(F)) // 2; i, j = k // m, k % m; n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    if (n * (V[F].mean(1) - (mid[i] + mid[np.minimum(i + 1, r - 1)]) / 2 + (0 if close else [.03 * SIDE[0], 0, .03 * SIDE[1]]))).sum() < 0: F = F[:, ::-1]
    N = normals(V, F); e = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); _, inv, q = np.unique(np.sort(e, 1), axis=0, return_inverse=True, return_counts=True); e = e[q[inv.reshape(-1)] == 1]; w = len(V); g = [F]
    if th: see = (i < rim) | (i >= r - 1 - rim) | ((j < rim) | (j >= m - rim) if not close else False); g += [F[see][:, ::-1] + w, np.stack([e[:, 1], e[:, 0], e[:, 0] + w], 1), np.stack([e[:, 1], e[:, 0] + w, e[:, 1] + w], 1)]
    V, F = np.vstack([V, V - N * th]) if th else V, np.vstack(g); u, F = np.unique(F, return_inverse=True); return V[u], F.reshape(-1, 3)
SIDE = (1, 0)  # (which way an open piece faces, to tell its outer face)
def rows(n, lv, b0=1, b1=1, l=.05):
    """Steps along a piece (0..1) and how far the metal stands out there: its ends are turned over a wire."""
    if lv > 1: return np.linspace(0, 1, n), np.zeros(n)
    e = np.array([[0, .0004], [.0014, .0019], [.0036, 0]] if lv == 0 else [[0, .0010]]); k = np.linspace(0, 1, n); a, b = e[:, 0] / l, e[:, 1]; lo, hi = (a[-1] if b0 else 0) + .02, 1 - (a[-1] if b1 else 0) - .02; k = k[(k > lo) & (k < hi)]
    K = np.concatenate([a if b0 else [0], k, 1 - a[::-1] if b1 else [1]]); return K, np.concatenate([b if b0 else [0], 0 * k, b[::-1] if b1 else [0]])
def withcoat(V):
    """What covers the shoulder lies on the coat and has to go wherever that goes when the arm is raised: the bones of the cloth beneath."""
    p, q = COAT; W = np.zeros((len(V), 62))
    for i, v in enumerate(V): d = ((p - v) ** 2).sum(1); j = np.argpartition(d, 24)[:24]; k = 1 / (d[j] + 4e-5); w = (q[j] * k[:, None]).sum(0) / k.sum(); W[i, 3] = w[[3, 4]].sum(); W[i, 1] = 1 - W[i, 3]
    return W
class Set:
    """The pieces of one level for the left side, and the bones they hang on; done(): both sides."""
    def __init__(o): o.g = []
    def put(o, VF, w): o.g.append((*VF, w if isinstance(w, dict) else w(VF[0]))); o.n = getattr(o, 'n', []) + [len(VF[1])]
    def done(o):
        V, F, W, n = [], [], [], 0
        for s in (1, -1):
            for v, f, w in o.g:
                q = np.zeros((len(v), 62)); to = lambda b: b if s > 0 else {3: 5, 4: 6, 7: 9, 8: 10, 11: 12}.get(b, b + 15 if b > 31 else b); [q.__setitem__((slice(None), to(b)), k) for b, k in (w.items() if isinstance(w, dict) else ((b, w[:, b]) for b in (1, 3)))]; V.append(v * [s, 1, 1]); F.append((f if s > 0 else f[:, ::-1]) + n); W.append(q); n += len(v)
        return np.vstack(V), np.vstack(F), np.vstack(W)
ARR = {}
def part(name, *lv):
    lv = [l.done() for l in lv]; [ARR.__setitem__((name, len(v)), w) for v, _, w in lv]; add(name, lambda V: V, *[(v, f) for v, f, _ in lv]); WEIGHT[name] = lambda V: ARR[(name, len(V))]
ring = lambda n: np.arange(n) / n * 2 * PI
def tubular(limb, y0, y1, off, lv, n, m, b0=1, b1=1, rim=1, th=.0018):
    k, e = rows(n, lv, b0, b1, abs(y1 - y0)); t = ring(m); return plate(limb.at((y0 + (y1 - y0) * k)[:, None], t[None], off(k[:, None], t[None]) + e[:, None]), True, 0 if lv else th, rim)
def open_(limb, y0, y1, t0, t1, off, lv, n, m, b0=1, b1=1, th=.0018, rim=1):
    """The same open on one side; y0, y1 may depend on the angle (0..1 across), t0, t1 on the height (0..1)."""
    k, e = rows(n, lv, b0, b1, .05); s = np.linspace(0, 1, m); a, b = (np.broadcast_to(f(k) if callable(f) else f, len(k)) for f in (t0, t1)); t = a[:, None] + (b - a)[:, None] * s; p, q = ((f(t) if callable(f) else f) for f in (y0, y1)); y = p + (q - p) * k[:, None]
    edge_ = 0 if lv > 1 else .0010 * (np.exp(-(s * 14) ** 2) + np.exp(-((1 - s) * 14) ** 2)); return plate(limb.at(y, t, off(k[:, None], t) + e[:, None] + edge_), False, 0 if lv else th, rim)
def arms(lv):
    global SIDE
    S = Set(); m = (24, 12, 6)[lv]; r = lambda a, b, c: (a, b, c)[lv]; SIDE = (1, 0)
    # the shoulder: a cap over its point and lames down to the middle of the upper arm, each lapping over the next
    k, e = rows(r(8, 4, 3), lv, 1, 1, .055); s = np.linspace(-1, 1, r(17, 7, 4)); ph = (70 - 52 * k) * D2R; w = (52 + 44 * arc(1 - k) ** 1.1) * D2R
    S.put(plate(dome(ph[:, None], s[None] * w[:, None], (.0030 + .0090 * ss(0, .55, k) + .0020 * k + e)[:, None] + .0014 * tent(s[None], .12) * ss(0, .4, k)[:, None]), False, 0 if lv else .0018, 99), withcoat)
    for i, (a, b) in enumerate(((25, 1), (8, -16), (-9, -33), (-26, -50))):
        if lv > 1 and i % 2: continue
        k, e = rows(r(4, 2, 2), lv, 0, 1, .020); ph = a + (b - a) * k if lv < 2 else a + (b - 17 - a) * k; hw = 1.62 - .02 * i; q = []
        for f, x in zip(ph, .0108 - .0006 * i + .0030 * k + e):  # (past the point of the shoulder they go straight down the arm)
            q.append(dome(np.full(len(s), f * D2R), s * hw, x + .0012 * tent(s, .10)) if f >= 0 else A_.at(PIV[1] + f * .00105, s * hw, x + .0012 * tent(s, .10)))
        S.put(plate(np.array(q), False, 0 if lv else .0018, 99), withcoat)
    S.put(tubular(A_, .744, .655, lambda k, t: .0050 + 0 * t, lv, r(5, 3, 2), m, 0, 1, 2), {3: 1})
    # the elbow: a bowl drawn out to a point behind, its rounded wing standing off the arm on the outer side
    def cop(k, t): d = 2 * k - 1; return .0052 + .0142 * arc(d * .985) ** 1.2 * near(t, -84 * D2R, 1.05) + .0012 * tent(d, .25) + .0115 * ss(5 * D2R, 82 * D2R, t) * (1 - .30 * d * d)
    leaf = lambda k: np.sin(np.clip(k, .012, .988) * PI) ** .72; H = lambda t: .0215 + .0125 * near(t, -84 * D2R, .72) + .0120 * near(t, 48 * D2R, .60); S.put(open_(A_, lambda t: .632 + H(t), lambda t: .632 - H(t), lambda k: (-138 - 32 * leaf(k)) * D2R, lambda k: (26 + 58 * leaf(k)) * D2R, cop, lv, r(10, 6, 3), r(19, 10, 5), rim=99), {3: .5, 4: .5})
    # the forearm, and the gauntlet's cuff: wide at its mouth, close at the wrist
    S.put(tubular(A_, .612, .488, lambda k, t: .0050 - .0008 * k + .0010 * tent(((t + PI) % (2 * PI)) - PI, .22), lv, r(5, 3, 2), m, 1, 0, 0), {4: 1})
    k, e = rows(r(8, 4, 2), lv, 1, 0, .070); t = ring(m); y = .548 - .073 * k; o = .0062 + .0125 * (1 - k) ** 1.6 + e + 0; S.put(plate(A_.at(y[:, None], t[None], o[:, None]), True, r(.0016, .0016, .0016), 99), {4: .62, 11: .38})
    if lv < 2: hand(S, lv)
    return S
fing = FW.sum(1); back = isb & X & (BW[:, 11] + fing > .5); LH = Limb(np.vstack([Po[back & (fing < .35) & (Po[:, 2] < .024)], Po[isb & X & (arm > .5) & (P[:, 1] > .468)]]), .418, .500, .007, 1.6)
def hand(S, lv):
    """The plate over the back of the hand, and small lames over every joint of the fingers, sewn to a glove."""
    s = np.linspace(-1, 1, (12, 5)[lv]); k, e = rows((6, 3)[lv], lv, 0, 1, .058); t = s[None] * (74 + 8 * k[:, None]) * D2R; y = .486 - (.060 - .0040 * np.abs(np.sin(s * 2 * PI))[None]) * k[:, None]; S.put(plate(LH.at(y, t, .0062 - .0012 * k[:, None] + e[:, None] + .0014 * np.exp(-((k[:, None] - .90) / .07) ** 2)), False, .0014, 1), {11: 1})
    for f in range(5):
        for j in range(3) if f < 4 else (1, 2):
            b = f * 3 + j; q = Po[isb & X & (FW[:, b] > .55)]; nx = Po[isb & X & (FW[:, b + 1] > .55)].mean(0) if j < 2 else None; pv = Po[isb & X & (FW[:, b - 1] > .55)].mean(0) if j > 0 else np.array([.143, .436, q.mean(0)[2]]); c = q.mean(0)
            ax = (nx - pv if nx is not None else c - pv); ax /= np.linalg.norm(ax); o = np.array([1., 0, 0]) if f < 4 else np.array([.55, 0, .84]); o -= ax * (o @ ax); o /= np.linalg.norm(o); v = np.cross(ax, o); d = q - c; l = d @ ax; ro, rv = (d @ o).max(), np.abs(d @ v).max(); l0, l1 = l.min() * .92, l.max() * (.92 if j < 2 else .80)
            n = 2 if lv == 0 else 1; a = np.linspace(-1.35, 1.35, (5, 3)[lv])
            for i in range(n):
                u = np.linspace(l0 + (l1 - l0) * i / n, l0 + (l1 - l0) * (i + 1.12) / n, 2); h = .0046 - .0002 * j + np.linspace(-.0004, .0010, len(u)); G = c + ax * u[:, None, None] + o * ((ro + h)[:, None] * np.cos(a))[..., None] + v * ((rv + h)[:, None] * np.sin(a))[..., None]
                V, F = grid(G); F = F if (np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]) @ o).sum() > 0 else F[:, ::-1]; S.put((V, F), {32 + b: 1})
def bands(lv):
    """The curved bands over a legionary's shoulders: a broad one from breast to back beside the neck, and narrower ones over the arm."""
    S = Set(); r = lambda a, b, c: (a, b, c)[lv]; s = np.linspace(-1, 1, r(17, 8, 5))
    for i, (a, b, hw, o) in enumerate(((84, 56, 1.34, .0125), (60, 38, 1.42, .0118), (42, 21, 1.48, .0112), (25, 4, 1.52, .0106), (8, -13, 1.54, .0100))):
        if lv > 1 and i in (1, 3): continue
        k, e = rows(r(4, 2, 2), lv, 0, 1, .022); ph = a + (b - a) * k if lv < 2 else a + (b - 17 * (i < 4) - a) * k; q = [dome(np.full(len(s), f * D2R), s * hw, x) if f >= 0 else A_.at(PIV[1] + f * .00105, s * hw, x) for f, x in zip(ph, o + .0026 * k + e)]
        S.put(plate(np.array(q), False, 0 if lv else .0016, 99), withcoat)
    return S
def legs(lv):
    global SIDE
    S = Set(); m = (24, 12, 6)[lv]; r = lambda a, b, c: (a, b, c)[lv]; SIDE = (.3, 1)
    # the thigh: front and sides, higher on the outside, with a raised rib against the point of a lance
    top = lambda t: .468 + .030 * np.cos((t - 45 * D2R) * .75) ** 2; ridge = lambda t: tent(t - 92 * D2R, .23)
    S.put(open_(G_, top, .322, -78 * D2R, 176 * D2R, lambda k, t: .0060 - .0018 * ss(120 * D2R, 176 * D2R, t) + .0014 * ridge(t) + (.0018 * np.exp(-((k - .14 - .05 * np.abs(t - 70 * D2R)) / .030) ** 2) if lv == 0 else 0), lv, r(13, 5, 3), r(20, 10, 5)), {7: 1})
    if lv < 2:
        for y0, y1, w in ((.346, .316, .84), (.262, .234, .16)): S.put(open_(G_, y0, y1, -40 * D2R, 196 * D2R, lambda k, t: .0078 + .0010 * ridge(t), lv, r(4, 2, 2), r(17, 8, 4), y0 > .30, y0 < .30), {7: w, 8: 1 - w})
    def cop(k, t): d = 2 * k - 1; return .0090 + .0120 * arc(d * .98) * near(t, 92 * D2R, .85) + .0018 * tent(d, .20) + .0160 * ss(20 * D2R, -62 * D2R, t) * (1 - .30 * d * d) + .0010 * ridge(t)
    leaf = lambda k: np.sin(np.clip(k, .012, .988) * PI) ** .72; H = lambda t: .0270 + .0130 * near(t, 92 * D2R, .70) + .0080 * near(t, -30 * D2R, .60); S.put(open_(G_, lambda t: .287 + H(t), lambda t: .287 - H(t), lambda k: (4 - 62 * leaf(k)) * D2R, lambda k: (176 + 22 * leaf(k)) * D2R, cop, lv, r(9, 6, 3), r(20, 11, 6)), {7: .5, 8: .5})
    # the shin: closed all round, arched over the instep
    k, e = rows(r(11, 6, 3), lv, 1, 1, .20); t = ring(m); y0 = .258 + .006 * np.sin(t); y1 = .054 + .026 * np.exp(-(((t - PI / 2 + PI) % (2 * PI) - PI) / .75) ** 2); y = y0 + (y1 - y0) * k[:, None]
    S.put(plate(G_.at(y, t[None], .0050 + .0032 * ss(.86, 1, k)[:, None] + .0016 * ridge(t)[None] + e[:, None]), True, 0 if lv else .0018, 3), {8: 1}); return S
def straps(lv):
    """What holds it on: leather straps where the steel leaves the limb open, each with its buckle."""
    S = Set(); n = (9, 4)[lv]
    def strap(limb, y, a, b, off, w, wide=.0085, buckle=None):
        t = np.linspace(a, b, n) * D2R; S.put(plate(np.array([limb.at(y + h * wide / 2, t, off + (.0010 if abs(h) < 1 and lv == 0 else .0006)) for h in ((1, 0, -1) if lv == 0 else (1, -1))]), False, .0012 if lv == 0 else 0, 0), w)
    strap(A_, .716, 96, 262, .0010, {3: 1}); [strap(A_, y, 138, 214, .0052, {4: 1}, .0070) for y in (.578, .528)]
    [strap(G_, y, 172, 284, .0014, {7: 1}, .0110) for y in (.436, .372)]; strap(G_, .285, 190, 300, .0016, {7: .5, 8: .5}); [strap(G_, y, 150, 212, .0056, {8: 1}, .0090) for y in (.222, .128)]; return S
AL, LL = [arms(i) for i in range(3)], [legs(i) for i in range(3)]; print([l.n[:12] + [sum(l.n[12:])] for l in AL], [l.n for l in LL]); part('m_segshoulder', *[bands(i) for i in range(3)]); part('m_platearms', *AL); part('m_platelegs', *LL); part('m_platestrap', straps(0), straps(1)); PARTS['m_platestrap'].append(None); save()
