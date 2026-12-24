# Solves how a hand closes: every finger is flexed joint by joint about its own axis until its flesh rests on
# the shaft (or meets its anatomical limit), then the thumb is laid over them. Plain numpy and scipy.
# Run: python grips.py <workdir>   reads body.npz and fingers.json, writes grips.json (left hand; the right is its mirror)
import numpy as np, json, sys
from scipy.optimize import minimize
W = sys.argv[1]; z = np.load(W + '/body.npz'); J = json.load(open(W + '/fingers.json'))['l']
FN = ['index', 'middle', 'ring', 'pinky', 'thumb']; J = {k: np.array(v) for k, v in J.items()}
Po, FW, isb, hw = z['Po'], z['FW'], z['isbody'], z['hw'][:, 0]
def rod(a, t):
    a = np.asarray(a, float); a = a / np.linalg.norm(a); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K
def q_of(R):
    w = np.sqrt(max(0, 1 + np.trace(R))) / 2
    if w > 1e-3: return np.array([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1], 4 * w * w]) / (4 * w)
    i = np.argmax(np.diag(R)); j, k = (i + 1) % 3, (i + 2) % 3; s = np.sqrt(1 + R[i, i] - R[j, j] - R[k, k]) * 2; q = np.zeros(4); q[i] = s / 4; q[j] = (R[j, i] + R[i, j]) / s; q[k] = (R[k, i] + R[i, k]) / s; q[3] = (R[k, j] - R[j, k]) / s; return q
# flesh: how thick each phalanx is on its palm side, and where the palm's surface lies
TH = {(n, k): v for n, t in dict(index=(.0052, .0046, .0040), middle=(.0053, .0047, .0040), ring=(.0050, .0044, .0038), pinky=(.0044, .0038, .0034), thumb=(.0075, .0058, .0048)).items() for k, v in enumerate(t)}
pal = isb & (hw > .5) & (FW[:, :15].sum(1) < .15) & (Po[:, 1] > .423) & (Po[:, 1] < .445) & (abs(Po[:, 2]) < .02); PX = float(np.quantile(Po[pal][:, 0], .06))
print('palm surface', PX, {k: round(v, 4) for k, v in TH.items()})
AX = {n: np.cross((J[n][3] - J[n][0]) / np.linalg.norm(J[n][3] - J[n][0]), [-1., 0, 0]) for n in FN[:4]}
LIM = [np.radians(88), np.radians(108), np.radians(72)]
def chain(n, ang, base=None):
    """Rotations and offsets of the three phalanges for the joints' rotation matrices; and the moved joints."""
    A, B = np.eye(3), np.zeros(3); out, pts = [], []
    for k in range(3):
        c = A @ J[n][k] + B; Rl = A @ ang[k] @ A.T; A = Rl @ A; B = Rl @ (B - c) + c; out.append((A.copy(), B.copy())); pts.append(c)
    pts.append(A @ J[n][3] + B); return out, np.array(pts)
def seg_line(a, b, c, u):
    """Least distance of the outer part of the segment a-b from the endless line c + s u."""
    t = np.linspace(.4, 1, 9)[:, None]; p = a + (b - a) * t - c; return np.linalg.norm(p - np.outer(p @ u, u), axis=1).min()
def seg_seg(a, b, c, d):
    t = np.linspace(0, 1, 9)[:, None]; P, Q = a + (b - a) * t, c + (d - c) * t; return np.linalg.norm(P[:, None] - Q[None], axis=2).min()
def wrap(r, tau, skip=()):
    """Fingers round a shaft of radius r, leaning by tau in the plane of the palm (its thumb end away from the wrist).
    All three joints of a finger are solved together: flesh on the shaft, no more than a millimetre or two pressed
    in, and the joints sharing the bend as they do in life (the middle joint most, the last about half of it)."""
    u = np.array([0, -np.sin(tau), np.cos(tau)]); best = None
    for cy in (.421, .4245, .428):
        C = np.array([PX - r - .0004, cy, .002]); ang, pts, out, tot, last = {}, {}, {}, 0, None
        for n in FN[:4]:
            if n in skip: rs = [rod(AX[n], np.radians(a)) for a in skip[n]]
            else:
                def cost(v):
                    p = chain(n, [rod(AX[n], t) for t in v])[1]; e = 0
                    for k in range(3):
                        d = (seg_line(p[k], p[k + 1], C, u) - r - TH[n, k]) * 1000
                        e += (max(0, -d - 1.6) ** 2) * 1.6 + .05 * min(d, 0) ** 2 + (.12 if k else .05) * max(0, d) ** 2
                    e += 1.6 * (v[1] - (v[0] * .5 + .85)) ** 2 + 1.6 * (v[2] - v[1] * .55) ** 2 + 1.2 * (v[0] - {'index': .7, 'middle': .85, 'ring': .95, 'pinky': 1.0}[n] + tau * {'index': .5, 'middle': .15, 'ring': -.15, 'pinky': -.4}[n]) ** 2
                    e += 30 * max(0, v[1] - v[0] * .5 - 1.25) ** 2 + 8 * max(0, v[0] - 1.2) ** 2
                    if n == 'pinky' and last is not None: e += 9 * sum((a - b * 1.06) ** 2 for a, b in zip(v, last))
                    return e + sum(40 * (max(0, .05 - t) ** 2 + max(0, t - l) ** 2) for t, l in zip(v, LIM))
                m = min((minimize(cost, q, method='Nelder-Mead', options=dict(maxiter=500, xatol=2e-3, fatol=1e-4)) for q in ([.8, 1.1, .6], [.4, .9, .9])), key=lambda m: m.fun); tot += m.fun
                rs = [rod(AX[n], t) for t in m.x]; last = m.x
            out[n], pts[n] = chain(n, rs)
        if best is None or tot < best[0]: best = (tot, C, out, pts)
    print('   shaft at y %.3f cost %.3f' % (best[1][1], best[0]), end=' '); return best[1], u, best[2], best[3]
d0 = (J['thumb'][3] - J['thumb'][0]) / np.linalg.norm(J['thumb'][3] - J['thumb'][0])
T1 = np.cross(d0, [-1., 0, 0]); T1 /= np.linalg.norm(T1); T2 = np.cross(d0, T1)  # across the palm; away from it
def thumb_rot(v): return [rod(T1, v[0]) @ rod(T2, v[1]) @ rod(d0, v[4]), rod(rod(d0, v[4]) @ T1, v[2]), rod(rod(d0, v[4]) @ T1, v[3])]
def thumb(goal, pts, C=None, u=None, r=0, start=None):
    t = [TH['thumb', k] for k in range(3)]
    def cost(v):
        o, p = chain('thumb', thumb_rot(v)); e = 900 * np.sum((p[3] - goal) ** 2) + 180 * np.sum((p[2] - (goal + [.001, .012, .006])) ** 2) * 0
        for a, lo, hi, k in ((v[0], -.5, .9, 1), (v[1], -.75, .75, 1), (v[2], -.15, .95, 1), (v[3], -.2, 1.2, 1), (v[4], -.7, .7, 1)): e += k * (max(0, lo - a) ** 2 + max(0, a - hi) ** 2)
        e += .004 * (v[2] ** 2 + v[3] ** 2 + v[4] ** 2)
        for k in range(3):
            if C is not None and k: e += 9000 * max(0, r + t[k] * .9 - seg_line(p[k], p[k + 1], C, u)) ** 2
            for n in ('index', 'middle'):
                for m in range(3):
                    if k: e += 9000 * max(0, (t[k] + TH[n, m]) * .86 - seg_seg(p[k], p[k + 1], pts[n][m], pts[n][m + 1])) ** 2
        return e
    best = None
    for s in ([.3, .2, .3, .3, 0], [.6, -.3, .2, .5, .3], [.1, .5, .5, .5, -.3], [.5, .5, .1, .1, 0]):
        m = minimize(cost, s, method='Nelder-Mead', options=dict(maxiter=1500, xatol=1e-4, fatol=1e-8))
        if best is None or m.fun < best.fun: best = m
    return chain('thumb', thumb_rot(best.x)), best
def record(C, out, th): return dict(c=np.round(C, 5).tolist(), b=[[*np.round(q_of(A), 5).tolist(), *np.round(B, 6).tolist()] for n in FN for A, B in (th if n == 'thumb' else out[n])])
R = {'taus': [-.35, 0., .4, .8], 'poses': {}}
def grip(name, r, tau, skip=()):
    C, u, out, pts = wrap(r, tau, skip); side = np.array([0, np.cos(tau), np.sin(tau)])
    # the thumb lies across the shaft on the side away from the palm, over the first joints of index and middle finger
    g = C + np.array([-(r + TH['thumb', 2] * .95), 0, 0]) + u * .016 + side * -.002
    if 'index' not in skip: g = g * .45 + (pts['index'][2] * .5 + pts['index'][1] * .5 + np.array([-.0092, .001, .001])) * .55
    (th, tp), m = thumb(g, pts, C, u, r); R['poses'][name] = record(C, out, th)
    print(name, 'thumb misses by %.4f' % np.linalg.norm(tp[3] - g), 'cost %.4f' % m.fun, 'flex', {n: [round(float(np.degrees(np.arccos(np.clip((np.trace(out[n][k][0].T @ (out[n][k - 1][0] if k else np.eye(3))) - 1) / 2, -1, 1))))) for k in range(3)] for n in FN[:4]})
for i, t in enumerate(R['taus']): grip(f'fist{i}', .0084, t); grip(f'cup{i}', .0150, t)
for i, t in enumerate(R['taus']): grip(f'trig{i}', .0110, t, {'index': (22, 34, 16)})
def free(name, a, tv): out = {n: chain(n, [rod(AX[n], np.radians(x)) for x in a[n]])[0] for n in FN[:4]}; R['poses'][name] = record(np.array([PX - .0094, .4262, .002]), out, chain('thumb', thumb_rot(tv))[0])
free('rest', dict(index=(16, 24, 12), middle=(20, 30, 16), ring=(26, 34, 18), pinky=(30, 34, 18)), [.16, .04, .14, .16, .1])
free('hook', dict(index=(26, 78, 42), middle=(28, 82, 44), ring=(32, 80, 42), pinky=(48, 60, 30)), [.42, .1, .25, .3, .1])
json.dump(R, open(W + '/grips.json', 'w'))
