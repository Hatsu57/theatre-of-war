# Plate for the arms and legs, piece by piece: shoulder lames, upper cannon, elbow cup, vambrace with a bell cuff;
# thigh plate, knee cup with its side wing, greave. Each is a sheet laid round the limb at its own distance from the
# body and moves with one bone only (the cups at elbow and knee halfway between two), as steel does.
# Run: blender -b -P figures_plate.py -- <workdir>
import bpy, sys, os, numpy as np, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import figlib, wearlib as L
from mathutils import Vector, bvhtree
from wearlib import ss
out = sys.argv[sys.argv.index('--') + 1]; z = np.load(out + '/body.npz'); P0, F, BW, isb = z['P'], z['F'], z['BW'], z['isbody']; P, _ = figlib.setup(P0, BW, isb)
fl = [[i for i in f if i >= 0] for f in F.tolist() if isb[f[0]]]; tree = bvhtree.BVHTree.FromPolygons(P.tolist(), fl); PI = math.pi
def blur(R, st, sa):
    for ax, s, wrap in ((0, st, False), (1, sa, True)):
        k = np.exp(-(np.arange(-8, 9) / s) ** 2 / 2); k /= k.sum(); Q = np.concatenate([R[:, -8:], R, R[:, :8]], 1) if wrap else np.concatenate([np.repeat(R[:1], 8, 0), R, np.repeat(R[-1:], 8, 0)], 0)
        R = np.apply_along_axis(lambda v: np.convolve(v, k, 'valid'), ax, Q)
    return R
NA = 72; TH = np.arange(NA) / NA * 2 * PI
class Limb:
    """The body's own radius round a limb's axis, along it (s) and round it (angle)."""
    def __init__(o, s, C, E1, E2, cap):
        o.s, o.C, o.E1, o.E2 = s, C, E1, E2; R = np.zeros((len(s), NA))
        for i in range(len(s)):
            for j, a in enumerate(TH):
                h = tree.ray_cast(Vector(C[i]), Vector(E1[i] * math.cos(a) + E2[i] * math.sin(a)), .12); R[i, j] = min(h[3], cap) if h[0] is not None else np.nan
            bad = np.isnan(R[i]); R[i, bad] = np.nanmedian(R[i]) if not bad.all() else cap
        o.R = blur(R, 2.0, 3.0)
    def piece(o, s0, s1, off, a0=None, a1=None, rows=None, W=None):
        """off(s, angle, k): height over the body; k runs 0..1 along the piece. a0..a1: open plates."""
        n = rows or max(6, int(abs(s1 - s0) / .0045)); k = np.unique(np.concatenate([np.linspace(0, 1, n), [.03, .06, .94, .97]])); s = s0 + (s1 - s0) * k; closed = a0 is None
        th = TH if closed else np.linspace(a0, a1, max(10, int((a1 - a0) / (2 * PI) * 56))); V = np.zeros((len(s), len(th), 3))
        for i, q in enumerate(s):
            x = np.interp(q, o.s, np.arange(len(o.s))); a = int(min(x, len(o.s) - 2)); f = x - a; mix = lambda A: A[a] * (1 - f) + A[a + 1] * f
            r = np.interp(th % (2 * PI), np.append(TH, 2 * PI), np.append(mix(o.R), mix(o.R)[0])); d = r + off(q, th, k[i]); V[i] = mix(o.C) + np.outer(np.cos(th) * d, mix(o.E1)) + np.outer(np.sin(th) * d, mix(o.E2))
        r, c = V.shape[:2]; T = []
        for i in range(r - 1):
            for j in range(c if closed else c - 1): p, q = i * c + j, i * c + (j + 1) % c; T += [[p, q, q + c], [p, q + c, p + c]]
        V = V.reshape(-1, 3); T = np.array(T); m = V[T].mean(1); nn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); cc = o.C[np.argmin(((m[:, None] - o.C[None]) ** 2).sum(2), 1)]
        if (nn * (m - cc)).sum() < 0: T = T[:, ::-1]
        w = np.zeros((len(V), 13)); S_ = np.repeat(s, c)
        for b, g in W.items(): w[:, b] = g(S_) if callable(g) else g
        return V, T, w
roll = lambda k, l: .0016 * (np.exp(-(k * l / .0035) ** 2) + np.exp(-((1 - k) * l / .0035) ** 2))  # turned edges
near = lambda a, c, w: np.exp(-((((a - c + PI) % (2 * PI)) - PI) / w) ** 2)
# --- the arm, held out: 0 the outside, a quarter turn the front ---
LU, LF = L.LU, L.LF; s = np.linspace(-.05, LU + LF + .01, 64); C, E1, E2 = [], [], []
for q in s:
    k = ss(LU - .02, LU + .02, q); t = L.UP * (1 - k) + L.FO * k; t /= np.linalg.norm(t); C.append(L.SH + L.UP * q if q < LU else L.ELA + L.FO * (q - LU)); e = np.cross([0, 0, 1.], t); e /= np.linalg.norm(e); E1.append(e if e[1] > 0 else -e); E2.append(np.array([0, 0, 1.]))
A = Limb(s, np.array(C), np.array(E1), np.array(E2), .056); arms = []
def lame(q, th, k, base=.0100, l=.024): return base + .0032 * k + roll(k, l) + .0012 * near(th, 0, .5)
for i, (a, b) in enumerate(((-.036, .000), (-.006, .022), (.016, .041), (.035, .060), (.054, .080))):  # each covers the head of the next
    w = float(np.interp(i, [0, 1, 2, 3], [.42, .68, .88, 1.])); arms.append(A.piece(a, b, lambda q, th, k, i=i: lame(q, th, k, .0125 - .0008 * i, b - a), -1.75, 1.75, 8, {3: w, 1: 1 - w}))
arms.append(A.piece(.050, LU - .012, lambda q, th, k: .0078 + roll(k, .07), W={3: 1}))
arms.append(A.piece(LU - .036, LU + .036, lambda q, th, k: .0100 + .0045 * math.exp(-((q - LU) / .016) ** 2) + .0085 * math.exp(-((q - LU) / .012) ** 2) * near(th, 1.5 * PI, .55) + .012 * math.exp(-((q - LU) / .014) ** 2) * near(th, 0, .30) + roll(k, .07) + .0014 * (abs(math.sin((q - LU) / .012 * PI / 2)) < .25), PI * .80, PI * 2.22, 18, {3: .5, 4: .5}))
arms.append(A.piece(LU + .012, LU + LF - .012, lambda q, th, k: .0078 - .0015 * k + roll(k, .13), W={4: 1}))
arms.append(A.piece(LU + LF - .052, LU + LF + .004, lambda q, th, k: .0190 - .0125 * k ** .7 + roll(k, .05), W={4: 1}))
# --- the leg: 0 the outside, a quarter turn the front ---
y = np.linspace(.515, .045, 60); lg = BW[:, 7:9].sum(1) > .5; cy = []
for q in y: m = isb & lg & (abs(P[:, 1] - min(q, .47)) < .024); cy.append([P[m, 0].min() * .5 + P[m, 0].max() * .5, P[m, 2].min() * .5 + P[m, 2].max() * .5])
cy = np.array(cy); cy = np.stack([np.convolve(np.pad(cy[:, i], 4, 'edge'), np.ones(9) / 9, 'valid') for i in (0, 1)], 1); n = len(y); sg = -y  # along the limb: downwards
G = Limb(sg, np.stack([cy[:, 0], y, cy[:, 1]], 1), np.tile([1., 0, 0], (n, 1)), np.tile([0, 0, 1.], (n, 1)), .075); legs = []; K = -.287
half = lambda th: np.where(np.cos(th) < -.2, .55, 1.)  # thinner between the thighs
legs.append(G.piece(-.500, -.312, lambda q, th, k: (.0095 + roll(k, .19) + .0016 * near(th, PI / 2, .16)) * half(th), rows=26, W={7: lambda s_: ss(-.55, -.47, s_), 0: lambda s_: 1 - ss(-.55, -.47, s_)}))
bell = lambda q, w: math.exp(-((q - K) / w) ** 2)
for a, b, h in ((K - .044, K - .022, .0105), (K + .020, K + .044, .0105)): legs.append(G.piece(a, b, lambda q, th, k, h=h: (h + .0014 * abs(k - .5) + roll(k, .022)) * half(th), PI / 2 - 2.1, PI / 2 + 2.1, 7, {7: .72 if a < K - .03 else .28, 8: .28 if a < K - .03 else .72}))
legs.append(G.piece(K - .030, K + .028, lambda q, th, k: (.0120 + .0085 * bell(q, .017) * near(th, PI / 2, .75) + .0165 * bell(q, .015) * near(th, -.15, .34) + roll(k, .058) + .0012 * near(th, PI / 2, .12)) * half(th), PI / 2 - 2.0, PI / 2 + 2.0, 16, {7: .5, 8: .5}))
legs.append(G.piece(-.262, -.052, lambda q, th, k: .0085 + .0030 * max(0, k - .9) * 10 + roll(k, .21) + .0014 * near(th, PI / 2, .16) - .001 * k, rows=30, W={8: 1}))
def save(name, ps, arm):
    V, T, w, m = [], [], [], 0
    for sd in (1, -1):
        for v, t, q in ps:
            v = v * [sd, 1, 1]; q2 = np.zeros_like(q); q2[:, :3] = q[:, :3]
            for a, b in ((3, 5), (4, 6), (7, 9), (8, 10)): q2[:, a if sd > 0 else b] = q[:, a]
            V.append(v); T.append((t if sd > 0 else t[:, ::-1]) + m); w.append(q2); m += len(v)
    V, T, w = np.vstack(V), np.vstack(T), np.vstack(w); w /= w.sum(1)[:, None]; R = L.rest(V, w) if arm else V
    np.savez(f'{out}/w_{name}.npz', P=R, A=V, W=w, F=T); print('DONE', name, len(V), len(T), R.min(0).round(3), R.max(0).round(3), flush=True)
save('platearms', arms, True); save('platelegs', legs, False)
