# What the makers of hats and helmets share (figures_headgear.py: 1700-1945, figures_helms.py: everything older): rings,
# plates, rods and bands swept round the head in the soldiers' rest pose, each at three levels of detail.
# Measurements are parts of a man's height (1 = 1.75 m; .01 = 17.5 mm). Local frame: x to his left, h up, z forward, from the
# middle of the head at the level of the hat's front edge.
import numpy as np, sys, os
out = sys.argv[1]; PI = np.pi; ONLY = set(sys.argv[2:])
A, B, HZ = .0515, .0655, .027  # the head with its hair, at the brow
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
PARTS = {}; WEIGHT = {}
class Frame:
    """How a hat sits: the height of its front edge, and how far it leans back."""
    def __init__(o, front=.950, lean=.05): o.c, o.s = np.cos(lean), np.sin(lean); o.y0 = front - B * o.s
    def __call__(o, V): x, h, z = V[..., 0], V[..., 1], V[..., 2]; return np.stack([x, o.y0 + h * o.c + z * o.s, HZ + z * o.c - h * o.s], -1)
def tidy(V, F):
    """Joins points that coincide and drops triangles without area."""
    q, idx, inv = np.unique(np.round(V, 6), axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); V, F = V[idx], inv[F]
    F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 2] != F[:, 0])]; return V, F
def grid(R, close=False, flip=False):
    r, c = R.shape[:2]; m = c if close else c - 1; F = []
    for i in range(r - 1):
        for j in range(m): a, b = i * c + j, i * c + (j + 1) % c; F += [[a, b, b + c], [a, b + c, a + c]]
    F = np.array(F); return R.reshape(-1, 3), (F[:, ::-1] if flip else F)
def facing(V, F, c=(0, .03, 0)):
    """Turns a surface's triangles away from a point inside it."""
    a, b, d = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; n = np.cross(b - a, d - a); return F if (n * ((a + b + d) / 3 - np.array(c))).sum() > 0 else F[:, ::-1]
def helmet(V, F):
    """The same for a surface that turns back inside at its rim: the crown decides."""
    k = V[F][:, :, 1].min(1) > .045; a, b, c = (V[F[k][:, i]] for i in range(3)); return F if (np.cross(b - a, c - a) * ((a + b + c) / 3 - [0, .03, 0])).sum() > 0 else F[:, ::-1]
def join(*g):
    V, F, n = [], [], 0
    for v, f in g: V.append(v); F.append(f + n); n += len(v)
    return np.vstack(V), np.vstack(F)
def add(name, fr, *levels):
    """levels: (V, F) for the near, the middle and the far distance; None: not drawn there."""
    if ONLY and name not in ONLY: return
    PARTS[name] = [None if l is None else (fr(l[0]), l[1]) for l in levels]; print(name, [None if l is None else len(l[1]) for l in levels])
def lathe(K, na, lv, mod=None):
    """Rings from a profile. K: rows of (k, d, h[, from which level on it is dropped]): the head's oval times k, d wider, at height h."""
    K = [r for r in K if len(r) < 4 or r[3] > lv]; a = np.arange(na) / na * 2 * PI; R = []
    for r in K:
        k, d, h = r[:3]; p = np.stack([(A * k + d) * np.sin(a), h + 0 * a, (B * k + d) * np.cos(a)], -1)
        R.append(mod(p, a, r) if mod else p)
    V, F = grid(np.array(R), True); return tidy(V, facing(V, F))
def body(K, mod=None, na=(44, 20, 9)): return [lathe(K, n, i, mod) for i, n in enumerate(na)]
def slab(top, th, close=False):
    """A plate: a surface given by rows of points (seen from its outer side), its other side th behind, and the edge between."""
    V, F = grid(top, close); n = np.zeros_like(V); c = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for k in range(3): np.add.at(n, F[:, k], c)
    n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12; e = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); _, inv, k = np.unique(np.sort(e, 1), axis=0, return_inverse=True, return_counts=True); e = e[k[inv.reshape(-1)] == 1]; m = len(V)
    return tidy(np.vstack([V, V - n * th]), np.vstack([F, F[:, ::-1] + m, np.stack([e[:, 1], e[:, 0], e[:, 0] + m], 1), np.stack([e[:, 1], e[:, 0] + m, e[:, 1] + m], 1)]))
def peak(a0, L, droop, d=.0035, h0=.002, th=.0022, back=False, fwd=.62, p=2.4, q=.55, size=((14, 4), (7, 2), (4, 1))):
    """A peak over the brows (or the nape): from the band outwards and down."""
    g = []
    for na, nv in size:
        a = np.linspace(-a0, a0, na + 1); R = []
        for v in np.linspace(0, 1, nv + 1):
            l = v * L * (1 - np.abs(a / a0) ** p) ** q; ox, oz = np.sin(a) * (1 - fwd), np.cos(a) * (1 - fwd) + fwd; m = np.hypot(ox, oz); ox, oz = ox / m, oz / m
            R.append(np.stack([(A + d) * np.sin(a) + l * ox * np.cos(droop), h0 - l * np.sin(droop) - .10 * l * (a / a0) ** 2, (B + d) * np.cos(a) + l * oz * np.cos(droop)], -1))
        V, F = slab(np.array(R), th)
        if back: V = V * [1, 1, -1]; F = F[:, ::-1]
        g.append((V, F[:, ::-1] if ((np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])) * (V[F].mean(1) - V.mean(0))).sum() < 0 else F))
    return g
def tube(C, R, m, cap=True, wob=None):
    """A rod along points lying in the y-z plane (or near it). R: radii, or pairs (across, in depth)."""
    C = np.asarray(C, float); R = np.asarray(R, float); R = np.stack([R, R], 1) if R.ndim == 1 else R; T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-12
    s = np.array([1., 0, 0]) - T * T[:, :1]; s /= np.linalg.norm(s, axis=1)[:, None] + 1e-12; n = np.cross(T, s); a = np.arange(m) / m * 2 * PI
    W = np.ones((len(C), m)) if wob is None else wob(len(C), m); G = C[:, None] + s[:, None] * (np.cos(a) * W)[..., None] * R[:, 0, None, None] + n[:, None] * (np.sin(a) * W)[..., None] * R[:, 1, None, None]
    if cap: G = np.concatenate([np.repeat(C[:1, None], m, 1), G, np.repeat(C[-1:, None], m, 1)])
    V, F = grid(G, True); c = np.repeat(np.concatenate([C[:1], C, C[-1:]]) if cap else C, m, 0); f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); F = F if (f * (V[F[:, 0]] - c[F[:, 0]])).sum() > 0 else F[:, ::-1]; return tidy(V, F)
def badge(poly, at, wall, th=.0020, relief=.0014, turn=0., lv=0):
    """A stamped plate on the front: poly its outline (x, h) round its own middle, at: where that is, wall(x, h): how far forward the hat reaches there."""
    q = np.asarray(poly, float)[::1 if lv == 0 else 2]; c, s = np.cos(turn), np.sin(turn); rings = [(0., relief * .2), (.38, relief), (.62, relief * .15), (.86, relief * .9), (1., 0.)] if lv == 0 else [(0., relief), (1., 0.)]; R = []
    for k, r in rings + [(1., -th)]: x, h = at[0] + k * (q[:, 0] * c - q[:, 1] * s), at[1] + k * (q[:, 0] * s + q[:, 1] * c); R.append(np.stack([x, h, wall(x, h) + th + r], -1))
    V, F = grid(np.array(R), True); f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); return tidy(V, F if f[:, 2].sum() > 0 else F[:, ::-1])
def badges(poly, at, wall, **o): return [badge(poly, at, wall, lv=0, **o), badge(poly, at, wall, lv=1, **o), None]
def band(K, a0=0., a1=2 * PI, na=(44, 20, 9)):
    """A strap or strip round the hat: the same profile rows as lathe, open or all round."""
    if a1 - a0 > 6.2: return body(K, None, na)
    g = []
    for i, n in enumerate(na): a = np.linspace(a0, a1, max(3, int(n * (a1 - a0) / 2 / PI)) + 1); R = np.array([np.stack([(A * k + d) * np.sin(a), h + 0 * a, (B * k + d) * np.cos(a)], -1) for k, d, h in [r[:3] for r in K if len(r) < 4 or r[3] > i]]); V, F = grid(R); g.append((V, facing(V, F)))
    return g
def oval(d, top=1.): return lambda x, h: (B * top + (d(h) if callable(d) else d)) * np.sqrt(np.clip(1 - (x / (A * top + (d(h) if callable(d) else d))) ** 2, 0, 1))
def mix(*sets): return [None if any(s[i] is None for s in sets[:1]) else join(*[s[i] for s in sets if s[i] is not None]) for i in range(3)]
prof = lambda P: (lambda h: np.interp(h, [p[1] for p in P], [p[0] for p in P]))
noise = np.random.default_rng(7)
def wool(amp, k=3): return lambda n, m: 1 + amp * (noise.random((n, m)) - .5) * (1 if m > 6 else .5) + amp * .3 * np.sin(np.arange(m) / m * 2 * PI * k + np.arange(n)[:, None] * 1.9)
def save(prefix=''):
    """One file per part: points and triangles of each level (P0/F0 ...), and bone weights where a part is not simply worn on the head."""
    for n, L in PARTS.items():
        d = {}
        for i, l in enumerate(L):
            if l is not None: d[f'P{i}'], d[f'F{i}'] = l
        if n in WEIGHT:
            for i, l in enumerate(L):
                if l is not None: d[f'W{i}'] = WEIGHT[n](l[0])
        np.savez(f'{out}/{prefix}{n}.npz', **d)
