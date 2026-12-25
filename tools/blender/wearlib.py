# What every garment shares: the arms-out pose, bone weights worked out from the skeleton rather than copied
# from the nearest skin (loose cloth picks up whatever happens to be close, and tears), and clean cuts.
import numpy as np, math
S = 1.75  # metres to a man's height, for the cloth solver
ANG = math.radians(40)
SH = np.array([.112, .80, 0.]); EL = np.array([.13, .632, -.004]); WR = np.array([.135, .472, 0.])
def rm(s): c, n = math.cos(ANG * s), math.sin(ANG * s); return np.array([[c, -n, 0], [n, c, 0], [0, 0, 1]])
ELA = rm(1) @ (EL - SH) + SH; WRA = rm(1) @ (WR - SH) + SH  # elbow and wrist with the arms held out
UP = (ELA - SH) / np.linalg.norm(ELA - SH); FO = (WRA - ELA) / np.linalg.norm(WRA - ELA); LU = np.linalg.norm(ELA - SH); LF = np.linalg.norm(WRA - ELA)
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mirror(A): return np.stack([abs(A[:, 0]), A[:, 1], A[:, 2]], 1)
def seam(A):
    """How far a point (arms out) lies outside the armhole: a line over the shoulder, then halfway between flank and arm."""
    x, y = abs(A[:, 0]), A[:, 1]; return np.where(y < .76, (x - .118 - (.76 - y) * .40) * .93, x - .118 + (y - .76) * .22)
def armhole(A, cx=.138, cy=.778, rx=.040, ry=.058):
    """> 0 inside a rounded armhole's edge: for whatever has no sleeves."""
    d = np.hypot((abs(A[:, 0]) - cx) / rx, (A[:, 1] - cy) / ry); return np.minimum((d - 1) * min(rx, ry), -.004 - seam(A))
def along(A):
    """Distance down the sleeve from the shoulder joint, round the elbow."""
    p = mirror(A); u = (p - SH) @ UP; f = (p - ELA) @ FO; return np.where(f > -.02, np.maximum(u, LU + f), u)
def join(A):
    """> 0 on the sleeve, < 0 on the flank: the line that parts them starts in the armpit itself, wherever the cut of
    the coat puts it, and runs down halfway between the two. (seam() lies further out: it is where the pattern is cut.)"""
    x, y = abs(A[:, 0]), A[:, 1]; return np.where(y < .70, (x - .112 - (.70 - y) * .42) * .92, np.where(y < .76, x - .118 + (.76 - y) * .10, x - .118 + (y - .76) * .22))
def weights(A):
    # the cloth over the armpit follows both, evenly; lower down sleeve and flank part company at once: a sleeve
    # half tied to the chest would be torn to shreds when the arm moves
    w = .010 + .030 * ss(.665, .735, A[:, 1]); W = np.zeros((len(A), 13)); a = ss(-w * .8, w * 1.2, join(A)); t = along(A); f = ss(LU - .032, LU + .032, t); c = ss(.555, .64, A[:, 1]); L = A[:, 0] >= 0
    for sd, u, l in ((L, 3, 4), (~L, 5, 6)): W[sd, u] = (a * (1 - f))[sd]; W[sd, l] = (a * f)[sd]
    W[:, 1] = (1 - a) * c; W[:, 0] = (1 - a) * (1 - c); return W
def rest(A, W):
    """Arms-out points back to the skeleton's rest pose."""
    O = np.zeros_like(A); aL, aR = W[:, [3, 4, 11]].sum(1), W[:, [5, 6, 12]].sum(1)
    for s, w in ((1, aL), (-1, aR)):
        k = (A[:, 0] >= 0) == (s > 0); sh = SH * [s, 1, 1]; R = rm(s)
        M = np.eye(3)[None] + w[k, None, None] * (R - np.eye(3))[None]; t = w[k, None] * (sh - R @ sh)[None]
        O[k] = np.linalg.solve(M, (A[k] - t)[..., None])[..., 0]
    return O
def cuff(A, d): return LU + LF - d - along(A)  # > 0 above a cut square to the forearm, d short of the wrist
def neck(A, y0, slope=.42):
    """> 0 below the neckline: a plane through the root of the neck, lower in front."""
    return np.where(abs(A[:, 0]) < .052, (y0 - slope * A[:, 2] - A[:, 1]) * .92, .05)
def legweights(V):
    """Pelvis, thigh and shin; between the legs the cloth follows both."""
    W = np.zeros((len(V), 13)); y = V[:, 1]; t = ss(.56, .47, y) * (.5 + .5 * ss(.0, .035, abs(V[:, 0]))); f = ss(.287 + .036, .287 - .036, y); L = V[:, 0] >= 0
    for sd, u, l in ((L, 7, 8), (~L, 9, 10)): W[sd, u] = (t * (1 - f))[sd]; W[sd, l] = (t * f)[sd]
    W[:, 0] = 1 - t; return W
