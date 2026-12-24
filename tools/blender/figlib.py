# Shared helpers: the arms-out pose garments are simulated in, and the way back to the rest pose.
import numpy as np, math
from mathutils import kdtree
ANG = math.radians(40)
def setup(P, BW, isb):
    aL, aR = BW[:, [3, 4, 11]].sum(1), BW[:, [5, 6, 12]].sum(1)
    bi = np.where(isb)[0]; A = forward(P, aL, aR); kd = kdtree.KDTree(len(bi)); [kd.insert(A[i], int(i)) for i in bi]; kd.balance()
    return A, kd
def rm(s): c, n = math.cos(ANG * s), math.sin(ANG * s); return np.array([[c, -n, 0], [n, c, 0], [0, 0, 1]])
def forward(P, aL, aR):
    Q = P.copy()
    for w, s in ((aL, 1), (aR, -1)): sh = np.array([.112 * s, .80, 0]); Q += w[:, None] * ((P - sh) @ rm(s).T + sh - P)
    return Q
def back(V, kd, BW):
    """arms-out points → (rest points, 13 weights)."""
    W = np.zeros((len(V), 13)); O = np.zeros_like(V)
    for i, p in enumerate(V):
        s = 0
        for co, j, d in kd.find_n(p, 5): k = 1 / (d * d + 2e-5); W[i] += BW[j] * k; s += k
        W[i] /= s
        M = np.eye(3); t = np.zeros(3)
        for w, sd in ((W[i, [3, 4, 11]].sum(), 1), (W[i, [5, 6, 12]].sum(), -1)):
            if w > 0: sh = np.array([.112 * sd, .80, 0]); R = rm(sd); M = M + w * (R - np.eye(3)); t = t + w * (sh - R @ sh)
        O[i] = np.linalg.solve(M, p - t)
    return O, W
