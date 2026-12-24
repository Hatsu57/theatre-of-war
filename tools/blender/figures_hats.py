# Headgear, sashes and coat skirts modelled as swept surfaces (no simulation), in the soldiers' rest pose.
# Sources for the shapes: Gentile Bellini's drawing of a seated janissary (1479-81) for the folded felt cap and the
# short-sleeved coat; the 15th-century turban helmets in museum collections for the fluted bowl, nasal and mail curtain.
# Run: python figures_hats.py <workdir>
import numpy as np, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
out = sys.argv[1]; PI = math.pi
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def grid(R, close=True, flip=False):
    """Rows of points → vertices and triangles; close: each row is a ring."""
    r, c = R.shape[:2]; F = []; m = c if close else c - 1
    for i in range(r - 1):
        for j in range(m): a, b = i * c + j, i * c + (j + 1) % c; F += [[a, b, b + c], [a, b + c, a + c]]
    F = np.array(F); return R.reshape(-1, 3), (F[:, ::-1] if flip else F)
def join(*g):
    V, F, n = [], [], 0
    for v, f in g: V.append(v); F.append(f + n); n += len(v)
    return np.vstack(V), np.vstack(F)
def outward(V, F, c):
    """Turns the triangles so that most face away from the axis points c(y)."""
    a, b, d = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; n = np.cross(b - a, d - a); m = (a + b + d) / 3; return F if (n * (m - c(m))).sum() > 0 else F[:, ::-1]
def save(name, V, F, W):
    if not callable(W): w = np.zeros((len(V), 13)); w[:, W] = 1
    else: w = W(V)
    np.savez(f'{out}/w_{name}.npz', P=V, A=V, W=w, F=F); print('DONE', name, len(V), len(F), V.min(0).round(3), V.max(0).round(3))
HZ = .027; HA, HB = .0515, .0655  # the head with its hair, at the brow
def neckbones(V): w = np.zeros((len(V), 13)); k = ss(.895, .845, V[:, 1]); w[:, 1] = k; w[:, 2] = 1 - k; return w
yaxis = lambda m: np.stack([m[:, 0] * 0, m[:, 1], m[:, 0] * 0 + HZ], 1)
# --- the janissary's felt cap: a wide flat tube that stands up from the brow, breaks and hangs down the back ---
def bork(name, up=.108, fall=.21, wide=.060):
    # centre line in the y-z plane: up with a slight backward lean, over, and down; heading turns from up to straight down
    n = 74; s = np.linspace(0, 1, n); L = up + .078 + fall; d = L / (n - 1); y, z = .937, HZ + .002; C = []; TH = []
    for i in range(n):
        q = i * d; th = np.interp(q, [0, up * .8, up, up + .078, up + .12, L], [92, 98, 112, 262, 274, 266]) * PI / 180; C.append((y, z)); TH.append(th); y += math.sin(th) * d; z += math.cos(th) * d
    C, TH = np.array(C), np.array(TH); q = s * L; m = 60; a = np.arange(m) / m * 2 * PI
    hw = np.interp(q, [0, .03, up, up + .078, L], [HA, HA + .0005, wide * .93, wide, wide * 1.12]); hd = np.interp(q, [0, .02, up * .55, up, up + .04, up + .08, L], [HB, HB, .048, .025, .0150, .0095, .0055])
    R = np.zeros((n, m, 3)); rng = np.random.default_rng(4)
    for i in range(n):
        k = np.interp(q[i], [0, up], [2.0, 3.2]); ca, sa = np.cos(a), np.sin(a); e = 2 / k; X = np.sign(ca) * abs(ca) ** e * hw[i]; D = np.sign(sa) * abs(sa) ** e * hd[i]
        g = ss(up + .02, L, q[i]); D = D + g * (.0045 * np.sin(X / .060 * 4.1 + 1.1) + .0025 * np.sin(X / .060 * 8 + q[i] * 30))  # the falling sleeve is not flat
        D = D + (1 - g) * .0012 * np.sin(q[i] * 160 + X * 60) * ss(.03, .08, q[i])
        nx = np.array([0, math.cos(TH[i]), -math.sin(TH[i])]) * -1  # across the tube, towards what was the front
        R[i] = np.stack([X, C[i, 0] + D * nx[1], C[i, 1] + D * nx[2]], 1)
    R[:, :, 1] += np.where((s[:, None] < .12), (R[:, :, 2] - HZ) * .28 * (1 - s[:, None] / .12), 0)  # worn a little higher over the brow
    # rolled lower edge, closed end of the sleeve
    inner = R[:1].copy(); inner[..., 0] *= .93; inner[..., 2] = HZ + (inner[..., 2] - HZ) * .93; inner[..., 1] += .012; end = R[-1:].copy(); end = end.mean(1, keepdims=True) + (end - end.mean(1, keepdims=True)) * [.98, 1, .15]
    V, F = grid(np.concatenate([inner, R, end])); c = np.concatenate([[C[0]], C, [C[-1]]]); cen = np.repeat(np.stack([c[:, 0] * 0, c[:, 0], c[:, 1]], 1), m, 0)
    a_, b_, d_ = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; nn = np.cross(b_ - a_, d_ - a_); F = F if (nn * ((a_ - cen[F[:, 0]]))).sum() > 0 else F[:, ::-1]
    def W(V): w = np.zeros((len(V), 13)); qq = np.repeat(np.concatenate([[0], q, [L]]), m); k = ss(up + .10, L, qq) * .55; w[:, 1] = k; w[:, 2] = 1 - k; return w
    save(name, V, F, W)
bork('bork', up=.135)
# --- wound turbans: every turn of the cloth is a band lying in its own tilted plane, each laid over the last ---
def turban(name, turns, r, h, top, seed, tilt, capr, caph, low=.936, squash=1.):
    rng = np.random.default_rng(seed); m, n = 96, 40; ph = np.linspace(-1.05, 1.18, n); a = np.arange(m) / m * 2 * PI; cy = low + h * .52
    dirv = np.stack([np.cos(ph)[:, None] * np.sin(a)[None], np.repeat(np.sin(ph)[:, None], m, 1), np.cos(ph)[:, None] * np.cos(a)[None]], -1)
    rad = np.full((n, m), .80); B = []
    for i in range(turns):
        t = i / (turns - 1); nrm = np.array([rng.normal() * tilt * (1 if i % 2 else -1), 1, rng.normal() * tilt * .7 + (.18 if i % 3 else -.10)]); nrm /= np.linalg.norm(nrm); off = np.interp(t, [0, 1], [-.72, .66]) + rng.normal() * .06; w = rng.uniform(.24, .34); q = (dirv @ nrm - off) / w
        bulge = np.sqrt(np.clip(1 - q * q, 0, 1)); fold = .05 * np.sin(q * 7 + rng.uniform(0, 6) + 1.5 * np.sin(np.arctan2(dirv[..., 0], dirv[..., 2]) + rng.uniform(0, 6))); rad = np.maximum(rad, np.where(bulge > 0, .80 + (.20 + .03 * rng.normal()) * bulge + fold * bulge, 0))
    R = np.stack([dirv[..., 0] * rad * (HA + r), cy + dirv[..., 1] * rad * h, HZ + dirv[..., 2] * rad * (HB + r) * squash], -1); R[..., 1] += (R[..., 2] - HZ) * .24
    lo = R[:1].copy(); lo[..., 0] *= .88; lo[..., 2] = HZ + (lo[..., 2] - HZ) * .88; lo[..., 1] += .012; V, F = grid(np.concatenate([lo, R])); save(name, V, outward(V, F, yaxis), 2)
    # the cap it is wound on, quilted in ribs
    n2, m2 = 18, 60; t = np.linspace(0, 1, n2); a = np.arange(m2) / m2 * 2 * PI; prof = np.cos(t * PI / 2) ** .62; hh = low + h * .55 + caph * np.sin(t * PI / 2); rib = 1 + .035 * np.abs(np.sin(a * 6)) ** .6
    R = np.stack([prof[:, None] * capr * rib * np.sin(a), np.repeat(hh[:, None], m2, 1), HZ + prof[:, None] * capr * 1.14 * rib * np.cos(a)], -1); R[..., 1] += (R[..., 2] - HZ) * .16; V, F = grid(R); save(name + 'cap', V, outward(V, F, yaxis), 2)
turban('sarik', 9, .013, .050, 0, 3, .20, .043, .040, low=.952)            # a common man's: small and loose
turban('kavuk', 15, .027, .066, 0, 8, .13, .047, .074, low=.958, squash=.96)  # an officer's or horseman's: large, wound with care
# --- turban helmet: tall fluted bowl, cut out over the eyes, with nasal and finial; mail hangs from its rim ---
def helm(name, flutes, twist, H, bulge):
    m, n = 120, 44; a = np.arange(m) / m * 2 * PI; t = np.linspace(0, 1, n); y0 = .926; R = []
    for u in t:
        y = u * H; r = np.interp(u, [0, .10, .30, .50, .70, .86, .95, 1], [1.02, 1.03, 1.05 + bulge, 1.0 + bulge, .72, .34, .10, .035]); f = ss(.12, .22, u) * ss(.97, .75, u)
        fl = 1 + f * .022 * (np.abs(np.sin((a + twist * u) * flutes / 2)) ** .7 - .5); rx, rz = (HA + .0105) * r * fl, (HB + .0105) * (r if u < .5 else r * .5 + r * .5) * fl
        yy = np.full(m, y0 + y); eye = np.exp(-(((np.abs(np.arctan2(np.sin(a), np.cos(a))) - .33) / .25) ** 2) ** 1.5) * .017 * ss(.10, .0, u); R.append(np.stack([rx * np.sin(a), yy + eye, HZ + rz * np.cos(a)], 1))
    R = np.array(R); lo = R[:1].copy(); lo[..., 0] *= .955; lo[..., 2] = HZ + (lo[..., 2] - HZ) * .955; g = [grid(np.concatenate([lo, R]))]
    # finial: a small ball and spike
    pr = np.array([[.0025, 0], [.0052, .003], [.0060, .007], [.0040, .011], [.0022, .014], [.0016, .022], [.0002, .034]]); b = np.arange(12) / 12 * 2 * PI
    g.append(grid(np.stack([np.stack([p[0] * np.sin(b), y0 + H - .002 + p[1] + b * 0, HZ + p[0] * np.cos(b)], 1) for p in pr])))
    # sliding nasal
    zf = HZ + HB + .0135; nb = np.array([[-.0035, .970], [.0035, .970], [.0042, .925], [.0070, .905], [0, .898], [-.0070, .905], [-.0042, .925]]); k = len(nb); fr = np.stack([nb[:, 0], nb[:, 1], zf + .0030 - (nb[:, 1] - .93) * .10], 1); bk = fr - [0, 0, .0028]
    F = [[0, 1, 2], [0, 2, 6], [2, 3, 5], [2, 5, 6], [3, 4, 5]]; F += [[c[0] + k, c[2] + k, c[1] + k] for c in F]; F += sum([[[i, i + k, (i + 1) % k], [(i + 1) % k, i + k, (i + 1) % k + k]] for i in range(k)], []); g.append((np.vstack([fr, bk]), np.array(F)[:, ::-1]))
    V, F = join(*g[:2]); F = outward(V, F, yaxis); V, F = join((V, F), g[2]); save(name, V, F, 2)
helm('migfer', 24, 1.1, .172, .055); helm('chichak', 0, 0, .135, .0)
def aventail(name, a0, drop):
    """The mail curtain: from the helmet's rim round the neck to the shoulders, open at the face."""
    m, n = 70, 22; a = np.linspace(a0, 2 * PI - a0, m); R = []
    for u in np.linspace(0, 1, n):
        y = .930 - u * drop; back = .5 - .5 * np.cos(a); k = u ** 1.25; rx = np.interp(u, [0, .45, 1], [HA + .0112, .066, .104]); rz = np.interp(u, [0, .45, 1], [HB + .0112, .066, .078]); cz = np.interp(u, [0, 1], [HZ, .008])
        w = 1 + .02 * k * np.sin(a * 9 + 1) + .012 * k * np.sin(a * 17); close = 1 - .55 * u * (1 - back) ** 3  # the front corners meet under the chin
        aa = a.copy(); half = np.minimum(a, 2 * PI - a); aa = np.where(a < PI, 1, -1) * (half - (a0 * .80) * u * np.exp(-((half - a0) / .7) ** 2)); R.append(np.stack([rx * w * np.sin(aa), y + .010 * u * np.abs(np.sin(aa)) + .012 * u * (1 - back), cz + rz * w * np.cos(aa)], 1))
    V, F = grid(np.array(R), False); save(name, V, outward(V, F, lambda q: np.stack([q[:, 0] * 0, q[:, 1], q[:, 0] * 0 + .015], 1)), neckbones)
aventail('aventail', .72, .115)
# --- the wound sash ---
def torsoring(ys, off):
    d = np.load(out + '/w_dolama.npz' if os.path.exists(out + '/w_dolama.npz') else out + '/w_coat.npz'); P, W = d['P'], d['W']; k = W[:, 3:7].sum(1) < .05; P = P[k]; a = np.arange(96) / 96 * 2 * PI; R = []
    for y in ys:
        q = P[abs(P[:, 1] - np.clip(y, .575, .66)) < .012]; A = np.arctan2(q[:, 0], q[:, 2] - .012); r = np.hypot(q[:, 0], q[:, 2] - .012); R.append([np.quantile(r[np.abs((A - t + PI) % (2 * PI) - PI) < .16], .85) for t in a])
    R = np.array(R); R = sum(np.roll(R, s, 1) for s in range(-3, 4)) / 7; return a, R + off
def sash(name, coils, h):
    n = 40; u = np.linspace(0, 1, n); ys = .612 + (u - .5) * h; a, B = torsoring(ys, .003); rng = np.random.default_rng(6); p = rng.uniform(0, 6.28, (coils, 3)); R = []
    for i in range(n):
        x = u[i] * coils + .22 * np.sin(a + 1.0) + .12 * np.sin(2 * a + 2); k = np.floor(x).astype(int) % coils; f = x - np.floor(x); b = np.sqrt(np.clip(1 - ((f - .5) * 2) ** 2, 0, 1)); amp = .0062 + .0016 * np.sin(a * 3 + p[k, 0]) + .0012 * np.sin(a * 7 + p[k, 1])
        r = B[i] + amp * b + .003 * math.sin(u[i] * PI); R.append(np.stack([r * np.sin(a), np.full(96, ys[i]) + .004 * np.sin(a * 2 + 1), .012 + r * np.cos(a)], 1))
    R = np.array(R); t, l = R[-1:].copy(), R[:1].copy()
    for q in (t, l): q[..., 0] *= .93; q[..., 2] = .012 + (q[..., 2] - .012) * .93
    V, F = grid(np.concatenate([l, R, t]))
    def W(V): w = np.zeros((len(V), 13)); c = ss(.555, .64, V[:, 1]); w[:, 1] = c; w[:, 0] = 1 - c; return w
    save(name, V, outward(V, F, lambda q: np.stack([q[:, 0] * 0, q[:, 1], q[:, 0] * 0 + .012], 1)), W)
sash('sash', 5, .066)
# --- skirts of the long coat, open in front; hanging, and with the front corners tucked up into the sash ---
def skirts(name, hem, flare, folds, amp, tuck):
    z = np.load(out + '/body.npz'); P, BW = z['P'][z['isbody']], z['BW'][z['isbody']]; arm = BW[:, [3, 4, 5, 6, 11, 12]].sum(1); P = P[arm < .3]
    def env(y, a, w=.012): q = P[abs(P[:, 1] - y) < w]; A = np.arctan2(q[:, 0], q[:, 2]); r = np.hypot(q[:, 0], q[:, 2]); return np.array([max(r[np.abs((A - t + PI) % (2 * PI) - PI) < .22].max(initial=.05), .05) for t in a])
    m = 168; a = np.linspace(-PI, PI, m, endpoint=False); a0 = .03; e = np.linspace(a0, 2 * PI - a0, m) if not tuck else np.linspace(.16, 2 * PI - .16, m); a = e; W_, H_ = env(.60, a), env(.50, a, .02); half = np.minimum(a, 2 * PI - a); sg = np.where(a < PI, 1, -1); rng = np.random.default_rng(9); ph = rng.uniform(0, 6.28, 5); n = 58; R = []
    if tuck: q = (half - .16) / (1.18 - .16); hy = np.where(q < 1, .578 - (.578 - hem) * ss(0, 1.02, q) ** 1.15, hem)
    else: hy = np.full(m, hem) + .004 * np.sin(a * 3)
    for i in range(n):
        t = i / (n - 1); y = .606 + (hy - .606) * t; u = np.clip((.606 - y) / .10, 0, 1); base = W_ + .012; hip = np.maximum(H_ + .015, base); rr = base + (hip - base) * u + flare * np.clip((.606 - y) / (.606 - hem), 0, 1) ** 1.15
        f = (np.sin(a * folds + ph[0] + 1.1 * np.sin(a * 2 + ph[1])) * .62 + np.sin(a * folds * 1.63 + ph[2]) * .30 + .2 * np.sin(a * folds * 2.7 + ph[3])) * np.clip((.606 - y) / .12, 0, 1); k = 1.
        if tuck:  # gathered cloth: folds run to the tucked corner, and the turned-up edge is thick
            g = np.exp(-((half - .62) / .55) ** 2); d = np.arctan2(.60 - y, (half - 1.02) * .10); rr = rr + g * (.010 * t + .0045 * np.sin(d * 9 + ph[4]) * ss(0, .3, t) + .008 * np.exp(-((t - .95) / .07) ** 2)); k = 1 - .8 * g
        rr = rr + amp * f * k; aa = a - (0 if tuck else 1) * sg * .10 * (1 - t) * np.exp(-(half / .35) ** 2)  # closed at the waist, parting towards the hem
        lift = 0 if tuck else np.where((a < PI), .006, 0) * np.exp(-(half / .25) ** 2); R.append(np.stack([(rr + lift) * np.sin(aa), y, (rr + lift) * np.cos(aa)], 1))
    R = np.array(R); lip = R[-1:].copy(); lip[..., 0] *= .965; lip[..., 2] *= .965; lip[..., 1] += .006; V, F = grid(np.concatenate([R, lip]), False); save(name, V, outward(V, F, lambda q: np.stack([q[:, 0] * 0, q[:, 1], q[:, 0] * 0], 1)), 0)
skirts('coatskirt', .24, .070, 8, .010, False); skirts('coattuck', .26, .066, 8, .010, True)
