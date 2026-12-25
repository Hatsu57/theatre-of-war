# Turns the simulated garments, the body and the horse into game parts: three levels of detail each,
# with shading normals and contact shadows (ambient occlusion) kept from the full-detail mesh.
# Run: blender -b -P figures_pack.py -- <workdir> <public/data dir> [hands | arms | wear | hair | feet | uniforms | helms | clothes]
# (uniforms: the dress, headgear, gaiters and marching boots of 1700-1945 go into a file of their own, models/uniforms.js, fetched only
# by the battles that need it; helms: the helmets, hoods and hats of figures_helms.py into models/helms.js, for the battles before 1700;
# clothes: only the breeches, linen collar, garters, sandals and steel shoes in that file)
import bpy, sys, numpy as np, math, json, base64, io, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import figlib, wearlib as L
from mathutils import Vector, bvhtree, kdtree, geometry
W, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
ONLY = [k for k in ('hands', 'arms', 'wear', 'uniforms', 'helms', 'clothes', 'hair', 'feet', 'armour') if k in sys.argv]  # rebuild only these and put them into the figures.js that is there
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
z = np.load(W + '/body.npz'); P, F, UV, BW, eyes = z['P'], z['F'], z['UV'], z['BW'], z['eyes']
arm = BW[:, [3, 4, 5, 6, 11, 12]].sum(1); hand = BW[:, 11] + BW[:, 12]; leg = BW[:, 7:11].sum(1); head = BW[:, 2]
isb = z['isbody']; bi = np.where(isb)[0]; kd = kdtree.KDTree(len(bi)); [kd.insert(P[i], int(i)) for i in bi]; kd.balance()
rng = np.random.default_rng(3)
D = rng.normal(size=(40, 3)); D /= np.linalg.norm(D, axis=1)[:, None]
def tri(F): return np.array([t for f in F.tolist() for t in ([f[:3]] if f[3] < 0 else [f[:3], [f[0], f[2], f[3]]])])
def mk(P_, T_, uv=None):
    me = bpy.data.meshes.new('m'); me.from_pydata([tuple(map(float, p)) for p in P_], [], [tuple(map(int, t)) for t in T_])
    if uv is not None: me.uv_layers.new(name='u').data.foreach_set('uv', np.asarray(uv, float).reshape(-1))
    o = bpy.data.objects.new('m', me); sc.collection.objects.link(o); return o
def ev(o):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me; return o
def arr(o):
    me = o.data; me.calc_loop_triangles(); V = np.array([v.co[:] for v in me.vertices]); N = np.array([v.normal[:] for v in me.vertices]); T = np.array([t.vertices[:] for t in me.loop_triangles]); L = np.array([t.loops[:] for t in me.loop_triangles])
    U = None
    if me.uv_layers: a = np.zeros(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', a); U = a.reshape(-1, 2)[L]
    return V, N, T, U
def skin_near(V, kd_=None):
    out_ = np.zeros((len(V), 3))
    for i, p in enumerate(V):
        w = np.zeros(13); s = 0
        for co, j, d in (kd_ or kd).find_n(p, 4): k = 1 / (d + 1e-3); w += BW[j] * k; s += k
        w /= s; a, b = np.argsort(-w)[:2]; out_[i] = (a, b, w[b] / max(w[a] + w[b], 1e-9))
    return out_
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def skin_leg(V):
    # leg-wear hangs next to the hands but never follows them
    li = [int(i) for i in np.where(isb & (ar(BW) < .05))[0]]; k = kdtree.KDTree(len(li)); [k.insert(P[i], i) for i in li]; k.balance(); return skin_near(V, k)
def skin_skirt(V):
    o = skin_near(V)
    for i, p in enumerate(V):
        if p[1] < .60: o[i] = (0, 7 if p[0] >= 0 else 9, float(sm(.60, .40, p[1]) * .64 * sm(0, .07, abs(p[0]))))
    return o
PIV_A = {3: (.118, .818), 5: (-.118, .818)}
def top2(Wt): a = np.argsort(-Wt, 1)[:, :2]; r = np.arange(len(Wt)); return np.stack([a[:, 0], a[:, 1], Wt[r, a[:, 1]] / np.maximum(Wt[r, a[:, 0]] + Wt[r, a[:, 1]], 1e-9)], 1)
def clipf(V, T, att, f):
    """Cuts a mesh cleanly along f(vertex) = 0, keeping f > 0; att: per-vertex arrays carried along."""
    V = list(V); att = [list(a) for a in att]; f = np.asarray(f, float); out_, cache = [], {}
    def mid(a, b):
        k = (min(a, b), max(a, b))
        if k not in cache:
            t = f[a] / (f[a] - f[b]); cache[k] = len(V); V.append(V[a] + t * (V[b] - V[a]))
            for x in att: x.append(x[a] + t * (x[b] - x[a]))
        return cache[k]
    for tr in T.tolist():
        pos_ = [f[i] > 0 for i in tr]; c = sum(pos_)
        if c == 3: out_.append(tr)
        elif c == 1: i = pos_.index(True); a, b, d = tr[i], tr[(i + 1) % 3], tr[(i + 2) % 3]; out_.append([a, mid(a, b), mid(a, d)])
        elif c == 2: i = pos_.index(False); d, a, b = tr[i], tr[(i + 1) % 3], tr[(i + 2) % 3]; x, y = mid(d, a), mid(d, b); out_ += [[x, a, b], [x, b, y]]
    if not out_: return np.zeros((0, 3)), np.zeros((0, 3), int), [np.zeros((0, 3)) for _ in att]
    ids, inv = np.unique(np.array(out_), return_inverse=True); return np.array(V)[ids], inv.reshape(-1, 3), [np.array(x)[ids] for x in att]
def calm(S, T, passes=3):
    """Lone points of the armpit that follow the arm among points of the flank (or the other way round) are drawn out into spikes when the arm lifts: they take their neighbours' bones."""
    n = len(S); W13 = np.zeros((n, 13)); r = np.arange(n); np.add.at(W13, (r, S[:, 0].astype(int)), 1 - S[:, 2]); np.add.at(W13, (r, S[:, 1].astype(int)), S[:, 2])
    E = np.unique(np.sort(np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0); nb = [[] for _ in range(n)]
    for a, b in E.tolist(): nb[a].append(b); nb[b].append(a)
    for _ in range(passes):
        sh = W13[:, [3, 4, 5, 6, 11, 12]].sum(1); new = W13.copy()
        for i in range(n):
            if len(nb[i]) < 3: continue
            q = sh[nb[i]]; d = abs(sh[i] - np.median(q))
            if d > .3 or np.max(abs(q - sh[i])) > .6: new[i] = W13[i] * .35 + W13[nb[i]].mean(0) * .65
        W13 = new
    return top2(W13)
def lip(v, n, t, s, a, th=.0034, cu=None):
    """Gives an open edge of cloth or plate its thickness. cu: points of a cuff, whose sleeve is closed a little way in (nobody looks up an empty sleeve)."""
    e = np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); k = np.sort(e, 1); u, inv, c = np.unique(k, axis=0, return_inverse=True, return_counts=True); e = e[c[inv.reshape(-1)] == 1]
    if not len(e): return v, n, t, s, a
    out_ = np.zeros_like(v); d = v[e[:, 1]] - v[e[:, 0]]; o = np.cross(d, n[e[:, 0]] + n[e[:, 1]]); np.add.at(out_, e[:, 0], o); np.add.at(out_, e[:, 1], o)
    unit = lambda x: x / (np.linalg.norm(x, axis=1)[:, None] + 1e-12)
    ids = np.unique(e); m = np.full(len(v), -1); m[ids] = np.arange(len(ids)); q = unit(out_[ids]); b = len(v); g = len(ids); A_, B_ = m[e[:, 0]], m[e[:, 1]]; ni = n[ids].copy()
    for _ in range(4):  # an even rim: its directions change gradually along the edge
        for x in (ni, q): y = x.copy() * 2; np.add.at(y, A_, x[B_]); np.add.at(y, B_, x[A_]); x[:] = unit(y)
    mix = unit(n[ids] * .6 + q); f = [np.stack([b + B_, b + A_, b + g + A_], 1), np.stack([b + B_, b + g + A_, b + g + B_], 1)]; w = v[ids] - ni * th
    V, N, S_, O = [v, v[ids], w], [n, mix, q], [s, s[ids], s[ids]], [a, a[ids], a[ids] * .7]; at = b + 2 * g
    if cu is not None:
        for side in (1, -1):
            k = cu[ids] & (v[ids, 0] * side > 0)
            if k.sum() < 5: continue
            ax = (L.WR - L.EL) * [side, 1, 1]; ax = ax / np.linalg.norm(ax); r = k[A_] & k[B_]; c = w[k].mean(0) - ax * .010; tr = np.stack([b + g + B_[r], b + g + A_[r], np.full(r.sum(), at)], 1)
            if (np.cross(w[A_[r]] - w[B_[r]], c - w[B_[r]]) @ ax).sum() < 0: tr = tr[:, [1, 0, 2]]
            V.append(c[None]); N.append(ax[None]); S_.append(np.array([[4 if side > 0 else 6, 4 if side > 0 else 6, 0.]])); O.append(np.array([.12])); f.append(tr); at += 1
    return np.vstack(V), np.vstack(N), np.vstack([t, *f]), np.vstack(S_), np.concatenate(O)
def rim(t):
    """The open edges of a mesh."""
    e = np.sort(np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); u, c = np.unique(e, axis=0, return_counts=True); return u[c == 1]
def hemmed(v, t, V0, T0, sleeves=False):
    """Simplifying a mesh frays its hems: puts the open edges back on the line they were cut along."""
    e = rim(T0); ids = np.unique(rim(t)) if len(t) else []
    if not len(e) or not len(ids): return v
    a, d = V0[e[:, 0]], V0[e[:, 1]] - V0[e[:, 0]]; q = (d * d).sum(1) + 1e-12; v = v.copy()
    for i in ids: k = np.clip(((v[i] - a) * d).sum(1) / q, 0, 1); p = a + d * k[:, None]; j = ((p - v[i]) ** 2).sum(1).argmin(); v[i] = p[j]
    nb = {}  # a point standing out alone goes back between its neighbours
    for i, j in rim(t).tolist(): nb.setdefault(i, []).append(j); nb.setdefault(j, []).append(i)
    for _ in range(3):
        for i, q in nb.items():
            if len(q) != 2: continue
            f, g = v[q[0]] - v[i], v[q[1]] - v[i]
            if f @ g > .3 * np.linalg.norm(f) * np.linalg.norm(g): v[i] = (v[q[0]] + v[q[1]]) / 2
    if not sleeves: return v
    c = L.cuff(v[ids], .012); k = (abs(c) < .010) & (L.seam(v[ids]) > .04); v[ids[k]] += (c[k, None] * L.FO) * np.stack([np.sign(v[ids[k], 0]), np.ones(k.sum()), np.ones(k.sum())], 1)  # cuffs: square to the forearm
    for side in (1, -1):  # and round: a dented point goes back to the even curve through all the others
        m = ids[k & (v[ids, 0] * side > 0)]
        if len(m) < 10: continue
        ax = L.FO * [side, 1, 1]; e2 = np.array([0, 0, 1.]); e1 = np.cross(e2, ax); o = v[m].mean(0); x, y = (v[m] - o) @ e1, (v[m] - o) @ e2; th, r = np.arctan2(y, x), np.hypot(x, y); w = np.ones(len(m))
        F = np.stack([np.ones(len(m)), *(f(n * th) for n in (1, 2) for f in (np.cos, np.sin))], 1)
        for _ in range(4): f_ = F @ np.linalg.lstsq(F * w[:, None], r * w, rcond=None)[0]; w = 1 / (1 + ((r - f_) / .0007) ** 2)
        C = np.linalg.lstsq(F * w[:, None], r * w, rcond=None)[0]; at = {j: q for q, j in enumerate(m)}; nx = {}
        for i, j in rim(t).tolist():
            if i in at and j in at: nx.setdefault(i, []).append(j); nx.setdefault(j, []).append(i)
        path = [m[0]]  # the points in the order in which they are sewn, so that none of them lies behind the next
        while True:
            q = [j for j in nx.get(path[-1], []) if j not in path]
            if not q: break
            path.append(q[0])
        if len(path) == len(m):
            g = [at[j] for j in path]; un = np.unwrap(th[g]); up = np.sign((np.diff(un) > 0).mean() - .5) or 1; th[g] = np.sort(un * up) * up
        f_ = np.stack([np.ones(len(m)), *(f(n * th) for n in (1, 2) for f in (np.cos, np.sin))], 1) @ C; h_ = (v[m] - o) @ ax
        v[m] = o + np.outer(h_, ax) + (np.outer(np.cos(th), e1) + np.outer(np.sin(th), e2)) * f_[:, None]
    return v
COATS = ('tunic', 'tunicA', 'tunicB', 'coat', 'dolama', 'jack', 'mail', 'uniform', 'greatcoat', 'arms')
def finish(name, V, N, T, U, sk, lods, blockers=(), VA=None, edge=0, own=None):
    """own: the part already modelled at each level of detail (nothing is thinned out)."""
    # contact shadow against the part itself and what lies next to it, with the arms held away
    RV, RN = (V, N) if VA is None else (VA, arr(mk(VA, T))[1]); Vs, Ts = [RV], [T]; n = len(V)
    for bv, bt in blockers: Ts.append(bt + n); Vs.append(bv); n += len(bv)
    bvh = bvhtree.BVHTree.FromPolygons(np.vstack(Vs).tolist(), np.vstack(Ts).tolist())
    ao = np.zeros(len(V))
    for i in range(len(V)):
        p = Vector(RV[i] + RN[i] * .0025); k = tot = 0
        for d in D:
            c = float(d @ RN[i])
            if c < .08: continue
            tot += c; h = bvh.ray_cast(p, Vector(d), .13)
            if h[0] is not None: k += c * (1 - .5 * h[3] / .13)
        ao[i] = 1 - k / max(tot, 1e-6)
    ao = np.clip(ao, .12, 1); S = sk(V) if callable(sk) else sk; kt = kdtree.KDTree(len(V)); [kt.insert(p, i) for i, p in enumerate(RV)]; kt.balance()
    res = []
    if lods[2]: lods = (*lods, max(12, int(lods[2] * (.8 if name in COATS else .4))))  # (with fewer the sleeves would be lost)
    else: lods = (*lods, 0)
    for lv_, q in enumerate(lods):
        if not q: res.append(None); continue
        o = mk(RV, T, U) if own is None else mk(*own[min(lv_, len(own) - 1)])  # simplified with the arms held out, so that sleeve and flank never mix
        if own is not None and lv_ < len(own): pass
        elif len(o.data.polygons) > q: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = q / len(o.data.polygons); m.use_collapse_triangulate = True; ev(o)
        v, nn, t, u = arr(o)
        cu = None
        slv = name in ('tunic', 'tunicB', 'coat', 'dolama', 'jack', 'cuffs', 'cuffround', 'cuffboot', 'uniform', 'greatcoat')
        if VA is not None: v = hemmed(v, t, RV, T, slv); cu = (abs(L.cuff(v, .012)) < .0015) & (L.seam(v) > .04)
        near = [kt.find_n(p, 3) for p in v]
        if VA is not None:  # back to the rest pose
            mean = lambda X: np.array([sum(X[j] / (d + 1e-4) for _, j, d in x) / sum(1 / (d + 1e-4) for _, j, d in x) for x in near])  # (each point is swung down itself: borrowing its neighbours' way makes sleeves bumpy)
            W13 = np.zeros((len(V), 13)); r_ = np.arange(len(V)); np.add.at(W13, (r_, S[:, 0].astype(int)), 1 - S[:, 2]); np.add.at(W13, (r_, S[:, 1].astype(int)), S[:, 2])
            v = L.rest(v, mean(W13)) + mean(V - L.rest(RV, W13)); nn = arr(mk(v, t))[1]
        N2 = np.array([sum(N[j] / (d + 1e-3) for _, j, d in x) for x in near]); N2 /= np.linalg.norm(N2, axis=1)[:, None] + 1e-9
        bad = (N2 * nn).sum(1) < .2; N2[bad] = nn[bad]
        A2 = np.array([sum(ao[j] / (d + 1e-3) for _, j, d in x) / sum(1 / (d + 1e-3) for _, j, d in x) for x in near]); S2 = S[[x[0][1] for x in near]]
        if u is not None:
            key = {}; idx = np.zeros_like(t); src = []; uu = []
            for a in range(len(t)):
                for b in range(3):
                    k = (int(t[a, b]), round(float(u[a, b, 0]), 4), round(float(u[a, b, 1]), 4))
                    if k not in key: key[k] = len(src); src.append(k[0]); uu.append(k[1:])
                    idx[a, b] = key[k]
            v, N2, A2, S2, t, u = v[src], N2[src], A2[src], S2[src], idx, np.array(uu)
        if VA is not None: S2 = calm(S2, t)
        if sk is skin_leg: S2 = sided(v, t, S2)
        if edge and len(res) < 2: v, N2, t, S2, A2 = lip(v, N2, t, S2, A2, edge, cu if slv else None)
        res.append((v, N2, t, u, S2, A2)); bpy.data.objects.remove(o)
    parts[name] = res; print('PART', name, [None if r is None else (len(r[0]), len(r[2])) for r in res], 'ao', ao.mean().round(2), flush=True)
parts = {}
bodyT = tri(F[[all(isb[i] for i in f if i >= 0) for f in F]])
bodyUV = np.array([t for f, u in zip(F.tolist(), UV) for t in ([u[:3]] if f[3] < 0 else [u[:3], u[[0, 2, 3]]])])
bo = mk(P, bodyT); bodyN = arr(bo)[1]; PA, KD = figlib.setup(P, BW, isb); bodyA = (PA, bodyT)
def sub(sel, grow=0):
    k = np.array([all(sel(i) for i in t) for t in bodyT]); T = bodyT[k]; U = bodyUV[k]; ids, inv = np.unique(T, return_inverse=True); return P[ids] + bodyN[ids] * grow, bodyN[ids], inv.reshape(T.shape), U, ids
def load(n): a = np.load(f'{W}/{n}.npz'); T = a['F'][:, :3]; return a['P'], arr(mk(a['P'], T))[1], T, (a['A'] if 'A' in a else a['P']), (a['W'] if 'W' in a else np.zeros((len(a['P']), 13)))
ar = lambda Wt: Wt[:, [3, 4, 5, 6, 11, 12]].sum(1)
def cut(V, N, T, keep):
    c = V[T].mean(1); k = np.array([keep(p) for p in c]); T = T[k]; ids, inv = np.unique(T, return_inverse=True); return V[ids], N[ids], inv.reshape(T.shape)
def weld_remesh(V, T, vox, it, f=.5):
    import bmesh
    o = mk(V, T); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = vox; ev(o); m = o.modifiers.new('s', 'SMOOTH'); m.iterations = it; m.factor = f; ev(o); return arr(o)[:3]
def write(parts, meta, old=None, file='figures'):
    """Writes figures.js; old: (parts, bytes) already packed, carried over unless built anew."""
    buf = bytearray(); done = {}
    def put(a):
        while len(buf) % 4: buf.append(0)
        o = len(buf); buf.extend(a.tobytes()); return o
    for n_, ls in (old[0] if old else {}).items():
        if n_ in parts or n_ in ('platearms', 'platelegs'): continue  # (the plate is among the helmets now)
        done[n_] = [None if e is None else {**e, **{k: put(np.frombuffer(old[1], 'u1', (e['n'] * z_ if k != 'i' else e['t'] * 2), e[k])) for k, z_ in (('p', 6), ('q', 4), ('w', 3), ('i', 0), ('u', 4)) if k in e}} for e in ls]
    for n_, ls in parts.items():
        done[n_] = []
        for r in ls:
            if r is None: done[n_].append(None); continue
            v, n, t, u, s, a = r; lo = v.min(0); sp = float((v.max(0) - lo).max())
            e = {'n': len(v), 't': len(t) * 3, 'o': lo.round(6).tolist(), 's': sp, 'p': put(np.round((v - lo) / sp * 65535).astype('<u2')), 'q': put(np.hstack([np.round(np.clip(n, -1, 1) * 127), np.round(a * 127)[:, None]]).astype('i1')),
                 'w': put(np.stack([s[:, 0], s[:, 1], np.round(np.clip(s[:, 2], 0, 1) * 255)], 1).astype('u1')), 'i': put(t.reshape(-1).astype('<u2'))}
            if u is not None: e['u'] = put(np.round(np.clip(u, 0, 1) * 65535).astype('<u2'))
            done[n_].append(e)
    os.makedirs(OUT + '/models', exist_ok=True); meta['parts'] = done; meta['bin'] = base64.b64encode(bytes(buf)).decode()
    open(f'{OUT}/models/{file}.js', 'w').write(f'(window.__TWA=window.__TWA||{{}})["models/{file}"]=' + json.dumps(meta, separators=(',', ':')) + ';')
    print('BYTES', len(buf))
# The hands are modelled open and bent by fifteen finger bones each (codes 32 up: left index, middle, ring, little
# finger and thumb, three joints of each; then the right hand). grips.py solved how they close.
FW, Po = z['FW'], z['Po']
def hands():
    k = np.array([all(hand[i] > .5 or (arm[i] > .5 and P[i, 1] < .53) for i in t) for t in bodyT]); T = bodyT[k]; U = bodyUV[k]; ids, inv = np.unique(T, return_inverse=True); T = inv.reshape(T.shape); V = Po[ids]
    W43 = np.zeros((len(ids), 62)); W43[:, :13] = BW[ids] * (1 - FW[ids].sum(1))[:, None]; W43[:, 32:] = FW[ids]
    # a point keeps the two bones that matter most
    finish('hands', V, arr(mk(V, T))[1], T, U, top2(W43), (3400, 1000, 130))
def arms():
    v, n, t, u, ids = sub(lambda i: arm[i] > .5 and hand[i] < .98 and P[i, 1] < .76); finish('arms', v, n, t, u, skin_near, (1000, 260, 48))
def sections():
    # clothing cross-sections for belts and straps
    tn, sk_ = np.load(f'{W}/w_tunic.npz')['P'], np.load(f'{W}/skirt.npz')['P']; tor = []
    for y in (.495, .53, .565, .6, .645, .695, .745, .785, .815, .835, .85):
        q = np.vstack([tn, sk_]) if y < .6 else tn; q = q[(abs(q[:, 1] - y) < .008) & (abs(q[:, 0]) < .112)]
        if len(q) > 5: c = (q[:, 2].max() + q[:, 2].min()) / 2; m = q[abs(q[:, 2] - c) < max(.02, .35 * (q[:, 2].max() - q[:, 2].min()))]; tor.append([y, round(float(np.quantile(abs(m[:, 0]), .9)), 4), round(float((q[:, 2].max() - q[:, 2].min()) / 2), 4), round(float(c), 4)])
    return tor
# --- the wardrobe (figures_wear.py, figures_hats.py) ---
MODERN = ('uniform', 'uniform0', 'greatcoat')
def get(n):
    a = np.load(f'{W}/w_{n}.npz'); V, A, T, Q = a['P'], a['A'], a['F'], a['W']
    if n in ('tunic', 'coat', 'dolama', 'jack', 'mail', 'surcoat', 'cuirass', 'brig', *MODERN):
        Q = L.weights(A)
        if n == 'surcoat':  # it has no sleeves: under the arm it hangs from the chest alone, only its shoulder follows the arm a little
            h = Q[:, 3:7].sum(1); k = np.minimum(1, (.02 + .45 * L.ss(.752, .818, A[:, 1])) / np.maximum(h, 1e-6)); Q[:, 3:7] *= k[:, None]; Q[:, 1] += h * (1 - k)
        V = L.rest(A, Q)
        if n == 'surcoat': x = abs(V[:, 0]); V[:, 0] = np.sign(V[:, 0]) * np.where((x > .106) & (V[:, 1] < .765), .106 + (x - .106) * .15, x)  # the arm has pressed its side flat
    if n in ('tunic', 'coat', 'dolama', 'jack', 'platearms'):  # draped round a straight forearm: the true one runs out to where the hand begins (figures_body.py), and the sleeve with it (the later coats were sewn round the true one)
        V = V.copy(); V[:, 0] += np.sign(A[:, 0]) * .013 * L.ss(.15, .95, (L.along(A) - L.LU) / L.LF) * (L.seam(A) > 0)
    return V, arr(mk(A, T))[1], T, A, Q
def dress(name, src, f, lods, bl=(), edge=.0034, over=None):
    """f: what is kept of the garment (> 0); over: how far this piece lies on it."""
    V, N, T, A, Wt = get(src)
    if over: h = over(V, A)[:, None] if callable(over) else over; V, A = V + arr(mk(V, T))[1] * h, A + N * h
    if f: V, T, (N, A, Wt) = clipf(V, T, (N, A, Wt), f(V, A))
    N = arr(mk(V, T))[1]; finish(name, V, N, T, None, top2(Wt), lods, bl, A, edge)
def edgeloops(V, T):
    """The open edges of a mesh, each as the ordered row of its points."""
    e = np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); _, inv, c = np.unique(np.sort(e, 1), axis=0, return_inverse=True, return_counts=True); nx = dict(e[c[inv.reshape(-1)] == 1].tolist()); out_ = []
    while nx:
        a = next(iter(nx)); l = []
        while a in nx: l.append(a); a = nx.pop(a)
        out_.append(np.array(l))
    return out_
def armour():
    """Breastplates: their edges at neck and arms are turned over a wire (on the brigandine bound with leather)."""
    for n, r in (('cuirass', .0025), ('brig', .0019)):
        V, N, T, A, W_ = get(n); L_ = [l for l in edgeloops(A, T) if len(l) > 40 and A[l][:, 1].mean() > .70]
        def tubes(k, m):
            g, t_ = [], []; b0 = 0
            for l in L_:
                P_ = np.vstack([A[l], A[l[:1]]]); s_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P_, axis=0), axis=1))]); at = np.arange(k) / k * s_[-1]; p = np.stack([np.interp(at, s_, P_[:, c]) for c in range(3)], -1); q = np.stack([np.interp(at, s_, np.append(N[l][:, c], N[l[0], c])) for c in range(3)], -1)
                for _ in range(2): p = (np.roll(p, 1, 0) + 2 * p + np.roll(p, -1, 0)) / 4; q = (np.roll(q, 1, 0) + 2 * q + np.roll(q, -1, 0)) / 4
                t = np.roll(p, -1, 0) - np.roll(p, 1, 0); t /= np.linalg.norm(t, axis=1)[:, None]; b = np.cross(t, q); b /= np.linalg.norm(b, axis=1)[:, None]; q = np.cross(b, t); a = (np.arange(m) / m + .5 / m) * 2 * math.pi
                g.append((p[:, None] - q[:, None] * .0016 + (q[:, None] * np.cos(a)[:, None] + b[:, None] * np.sin(a)[:, None]) * r).reshape(-1, 3)); i, j = np.meshgrid(np.arange(k), np.arange(m), indexing='ij'); i2, j2 = (i + 1) % k, (j + 1) % m
                f = np.concatenate([np.stack([i * m + j, i2 * m + j, i2 * m + j2], -1).reshape(-1, 3), np.stack([i * m + j, i2 * m + j2, i * m + j2], -1).reshape(-1, 3)]); x = g[-1][f]; c = p[(f // m)[:, 0]] - q[(f // m)[:, 0]] * .0016
                if (np.cross(x[:, 1] - x[:, 0], x[:, 2] - x[:, 0]) * (x.mean(1) - c)).sum() < 0: f = f[:, ::-1]
                t_.append(f + b0); b0 += len(g[-1])
            return np.vstack(g), np.vstack(t_)
        add_ = lambda v, t, q: (np.vstack([v, q[0]]), np.vstack([t, q[1] + len(v)])); q0, q1 = tubes(46, 5), tubes(24, 3); kt = kdtree.KDTree(len(A)); [kt.insert(p, i) for i, p in enumerate(A)]; kt.balance(); Wt = W_[[kt.find(p)[1] for p in q0[0]]]
        A2, T2 = add_(A, T, q0); W2 = np.vstack([W_, Wt]); V2 = np.vstack([V, L.rest(q0[0], Wt)]); N2 = np.vstack([N, arr(mk(*q0))[1]])
        finish(n, V2, N2, T2, None, top2(W2), (2600, 560, 84), (), A2, .0042, [add_(*thin(A, T, 2600), q0), add_(*thin(A, T, 560), q1), thin(A, T, 84)])
def wear():
    sk = [(a['P'], a['F'][:, :3]) for a in (np.load(f'{W}/{n}.npz') for n in ('skirt', 'w_coatskirt'))]; arm_ = lambda A: L.seam(A) > .01
    dress('tunicA', 'tunic', lambda V, A: np.where(arm_(A), .128 - L.along(A), .05), (4200, 860, 110), sk[:1])
    dress('tunicB', 'tunic', lambda V, A: np.where(arm_(A), L.along(A) - .094, -.02), (2000, 360, 52))
    dress('tunic', 'tunic', None, (5800, 1050, 140), sk[:1])  # in one piece, for everyone but men in mail or with bare arms
    dress('coat', 'coat', None, (5600, 1000, 140), sk[:1]); dress('dolama', 'dolama', None, (5600, 1000, 140), sk[1:]); dress('jack', 'jack', None, (6400, 1100, 140), sk[:1]); dress('mail', 'mail', None, (3800, 760, 110), sk[:1])
    dress('cuffs', 'coat', lambda V, A: np.where(arm_(A), .537 - V[:, 1], -.02), (800, 160, 0)); dress('surcoat', 'surcoat', None, (3000, 600, 80), sk[:1])
    armour()
    for n, q in (('coatskirt', (3600, 680, 90)), ('coattuck', (3600, 680, 90))):  # with its lining
        V, N, T, _, _ = get(n); m = len(V); finish(n, np.vstack([V, V - N * .0036]), np.vstack([N, -N]), np.vstack([T, T[:, ::-1] + m]), None, skin_skirt, q, [bodyA])
    dress('sash', 'sash', None, (2400, 460, 64), (), 0)
    for n, q in (('bork', (2600, 460, 72)), ('sarik', (2600, 440, 60)), ('sarikcap', (400, 90, 16)), ('kavuk', (3200, 520, 72)), ('kavukcap', (700, 140, 24)), ('migfer', (3600, 560, 72)), ('chichak', (2400, 420, 60)), ('aventail', (2000, 400, 56))): dress(n, n, None, q, (), .0025 if n in ('aventail',) else 0)
    standing(); whiskers()
def standing():
    """The standing collar, from the coat's own neckline to under the jaw."""
    v, n, t, u, ids = sub(lambda i: .80 < P[i, 1] < .915 and arm[i] < .2, .0072); v, t, (n,) = clipf(v, t, (n,), np.minimum(np.minimum(v[:, 1] - (.853 - .42 * v[:, 2]), .883 - .36 * v[:, 2] - v[:, 1]), .056 - abs(v[:, 0])))
    finish('collar', v, arr(mk(v, t))[1], t, None, skin_near, (900, 180, 24), (), None, .0032)
def tache(x, y):
    """Signed distance to the moustache's edge (inside: positive) and its half height there: parted under the nose, tapering past the corners of the mouth."""
    x = np.abs(x); c = np.interp(x, [0, .006, .014, .020, .027], [.9012, .9018, .9004, .8984, .8962]); h = np.interp(x, [0, .003, .009, .016, .022, .0268], [.0022, .0038, .0043, .0036, .0021, .0002])
    return h - np.abs(y - c), h, y - c
def moustache(th=.0040):
    """Combed outwards from the parting under the nose: rows of points from tip to tip, on the lip as it is on the whole (not up into the nostrils)."""
    face = bvhtree.BVHTree.FromPolygons(P.tolist(), bodyT.tolist()); own = []; X, S_ = np.linspace(-.0268, .0268, 61), np.linspace(-1, 1, 13); Z = np.zeros((61, 13)); c = np.interp(abs(X), [0, .006, .014, .020, .027], [.9012, .9018, .9004, .8984, .8962]); h = np.interp(abs(X), [0, .003, .009, .016, .022, .0268], [.0022, .0038, .0043, .0036, .0021, .0002])
    for i, x in enumerate(X):
        cap = np.interp(abs(x), [.012, .018], [.9010, .9070])
        for j, s_ in enumerate(S_): y = c[i] + s_ * h[i]; r = face.ray_cast(Vector((x, min(y, cap), .16)), Vector((0, 0, -1))); Z[i, j] = r[0][2] - .16 * max(0, y - cap)
    for _ in range(6): Z[1:-1] = (Z[:-2] + 2 * Z[1:-1] + Z[2:]) / 4; Z[:, 1:-1] = (Z[:, :-2] + 2 * Z[:, 1:-1] + Z[:, 2:]) / 4
    for nx, ns in ((45, 11), (21, 5), (9, 3)):
        x = np.linspace(-1, 1, nx); x = .0268 * np.sign(x) * abs(x) ** .92; t_ = np.linspace(-1, 1, ns); R = np.zeros((nx, ns, 3))
        for i, x_ in enumerate(x):
            for j, s_ in enumerate(t_):
                u, v = (x_ + .0268) / .0536 * 60, (s_ + 1) / 2 * 12; i0, j0 = min(int(u), 59), min(int(v), 11); a, b = u - i0, v - j0; z = lambda q: (q[i0, j0] * (1 - a) + q[i0 + 1, j0] * a) * (1 - b) + (q[i0, j0 + 1] * (1 - a) + q[i0 + 1, j0 + 1] * a) * b
                dz = (Z[i0 + 1, j0] - Z[i0, j0]) / (X[1] - X[0]); n = np.array([-dz, .12, 1]); n /= np.linalg.norm(n); hh, cc = np.interp(x_, X, h), np.interp(x_, X, c); k = math.sqrt(max(0, 1 - s_ * s_)); comb = 1 + .20 * math.sin(s_ * 6.5 + abs(x_) * 170) * k
                R[i, j] = np.array([x_, cc + s_ * hh, z(Z)]) + n * (k * comb * th * np.interp(abs(x_), [0, .0035, .012, .0268], [.50, 1, 1, .25]) - .0008)
        t = np.array([q for i in range(nx - 1) for j in range(ns - 1) for q in ((i * ns + j, (i + 1) * ns + j, (i + 1) * ns + j + 1), (i * ns + j, (i + 1) * ns + j + 1, i * ns + j + 1))]); v = R.reshape(-1, 3)
        if np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])[:, 2].sum() < 0: t = t[:, ::-1]
        own.append((v, t))
    v, t = own[0]; finish('moustache', v, arr(mk(v, t))[1], t, None, skin_near, (880, 160, 32), (), None, 0, own)
def grown(sel, levels=2, iters=5):
    """The skin of the head where hair grows, finer than the body has it and laid back on the true surface."""
    v, n, t, u, ids = sub(sel); o = mk(v, t); m = o.modifiers.new('s', 'SUBSURF'); m.levels = levels; ev(o); v, _, t, _ = arr(o); face = bvhtree.BVHTree.FromPolygons(P.tolist(), bodyT.tolist())
    v = np.array([face.find_nearest(Vector(p))[0][:] for p in v]); o = mk(v, t); m = o.modifiers.new('s', 'SMOOTH'); m.iterations = iters; ev(o); return v, arr(o)[1], t
def edgeof(z_, knots, hs):
    """Height of a line drawn on the side of the head, and how steep it is there."""
    e = 1e-4; y = np.interp(z_, knots, hs); return y, np.sqrt(1 + ((np.interp(z_, np.array(knots) + e, hs) - np.interp(z_, np.array(knots) - e, hs)) / (2 * e)) ** 2)
def ear(x, y, zz):
    """The hair grows close up to the ear, but not on it: whatever stands out from the skull there is ear."""
    out_ = np.interp(y, [.900, .915, .930, .945], [.0365, .0388, .0408, .0416]) + .0026 - x; k = (zz > .003) & (zz < .034) & (y > .896) & (y < .9425); return np.minimum(np.where(k, out_ * 1.5, .03), np.where(x > .034, (np.hypot((zz - .0222) / .0086, (y - .9190) / .0190) - 1) * .012, .03))
def hairline(p):
    """How far a point of the head lies inside the hair: along the brow, down the temple to in front of the ear, round the ear, over the nape."""
    x, y, zz = np.abs(p[:, 0]), p[:, 1], p[:, 2]; h, s = edgeof(zz, [-.040, -.020, .000, .010, .0280, .0345, .0395, .0425, .0470, .0560, .0640, .0740], [.8660, .8700, .8790, .8900, .9300, .9190, .9250, .9350, .9500, .9640, .9720, .9760])
    s = np.minimum(s, 3.); h = h + .0030 * np.exp(-((x - .026) / .009) ** 2) * sm(.052, .064, zz) + .0007 * np.sin(p[:, 0] * 1500 + 2 * np.sin(p[:, 0] * 410)) * sm(.05, .066, zz) + .0011 * np.sin(p[:, 0] * 620) * sm(.0, -.02, zz)
    return np.minimum((y - h) / s, ear(x, y, zz))
def hairdo(th=.0066):
    v, n, t = grown(lambda i: head[i] > .25 and P[i, 1] > .855 and arm[i] < .1)
    v, t, (n,) = clipf(v, t, (n,), hairline(v)); d = hairline(v); k = sm(-.003, .013, d) * (1 + .14 * sm(.975, 1.0, v[:, 1])); a = np.arctan2(v[:, 0], v[:, 2] - .010)
    tufts = 1 + .055 * np.sin(a * 23 + v[:, 1] * 160 + 2 * np.sin(v[:, 1] * 90)) + .045 * np.sin(a * 41 - v[:, 1] * 110); v = v + n * (k * th * tufts - .0004)[:, None]
    finish('hair', v, arr(mk(v, t))[1], t, None, skin_near, (1700, 280, 40))
def whiskers(th=.0085):
    """The full beard: the jaw is subdivided and laid back on the true skin, cut cleanly along the beard's edge and combed downwards. It runs up in front of the ear to meet the hair."""
    def f(p):
        x, y, zz = np.abs(p[:, 0]), p[:, 1], p[:, 2]; up = np.interp(x, [0, .009, .020, .027, .034, .041, .046], [.8860, .8868, .8945, .9000, .9050, .9160, .9200]); side = np.minimum(.0415 - zz, .944 - y)
        m = np.minimum.reduce([np.maximum(up - y, side), y - (.843 + .012 * sm(.055, .025, zz)), (zz - np.interp(y, [.843, .852, .866, .882, .894, .902, .910], [.052, .040, .0305, .0255, .0245, .0290, .0318])) * .85]); lip_ = np.hypot(x / .0175, (y - .8915) / .0052) - 1; return np.minimum(m, lip_ * .006)
    v, n, t = grown(lambda i: head[i] > .25 and .83 < P[i, 1] < .955 and P[i, 2] > .012 and arm[i] < .1, 3)
    v, t, (n,) = clipf(v, t, (n,), f(v)); d = f(v); k = np.sqrt(np.clip(d / .0105, 0, 1)); a = np.arctan2(v[:, 0], v[:, 2] - .02)
    locks = 1 + k * (.13 * np.sin(a * 34 + 1.8 * np.sin(v[:, 1] * 190 + a * 5)) + .09 * np.sin(a * 71 + 2.5 * np.sin(v[:, 1] * 130)))
    long_ = np.exp(-((v[:, 1] - .862) / .012) ** 2) * sm(.035, .065, v[:, 2])  # fuller on the chin
    v = v + (n * (k * locks * th * np.interp(v[:, 1], [.893, .930], [1, .62]) * (1 + .5 * long_))[:, None]) + np.stack([v[:, 0] * 0, -k * long_ * .010, v[:, 0] * 0], 1) - n * .0008
    finish('beard', v, arr(mk(v, t))[1], t, None, skin_near, (2100, 320, 30))
def thin(V, T, q):
    o = mk(V, T)
    if len(T) > q: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = q / len(T); m.use_collapse_triangulate = True; ev(o)
    v, _, t, _ = arr(o); bpy.data.objects.remove(o); return v, t
def loops(V, T, hs):
    """Rows of points at the given heights: the mesh is cut along them and sewn together again."""
    for h in hs:
        a, t, _ = clipf(V, T, (), V[:, 1] - h); b, u_, _ = clipf(V, T, (), h - V[:, 1]); V, T = np.vstack([a, b]), np.vstack([t, u_ + len(a)]); _, i, j = np.unique(np.round(V, 5), axis=0, return_index=True, return_inverse=True)
        V, T = V[i], j.reshape(-1)[T]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 2] != T[:, 0])]
    return V, T
def relax(v, t, w, n):
    """Points drawn towards the middle of their neighbours, by w each, n times (no shrinking: every other pass goes back a little)."""
    e = np.unique(np.sort(np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1), axis=0); c = np.bincount(e.reshape(-1), minlength=len(v))[:, None] + 1e-9
    for k in range(n):
        for f in (.63, -.66 if k < n - 1 else 0): s = np.zeros_like(v); np.add.at(s, e[:, 0], v[e[:, 1]]); np.add.at(s, e[:, 1], v[e[:, 0]]); v = v + (s / c - v) * (w * f)[:, None]
    return v
def sides(v, t):
    """Which leg every point belongs to, by what hangs together from the hems up: 1 left, -1 right, 0 above the crotch."""
    e = np.unique(np.sort(np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1), axis=0); h = v[e][:, :, 1].max(1); p = np.arange(len(v)); lo = v[:, 1].min()
    def top(a):
        while p[a] != a: p[a] = p[p[a]]; a = p[a]
        return a
    A, B_ = (v[:, 0] > .035) & (v[:, 1] < lo + .03), (v[:, 0] < -.035) & (v[:, 1] < lo + .03); A, B_ = A.copy(), B_.copy()
    for k in np.argsort(h, kind='stable'):
        a, b = top(e[k, 0]), top(e[k, 1])
        if a == b: continue
        if (A[a] and B_[b]) or (B_[a] and A[b]): break
        p[a] = b; A[b] |= A[a]; B_[b] |= B_[a]
    r_ = [top(i) for i in range(len(v))]; return np.array([1 if A[i] else -1 if B_[i] else 0 for i in r_])
def sided(v, t, S):
    """A leg follows its own bones only, however close the other one is."""
    s = sides(v, t); S = np.array(S, float)
    for c in (0, 1): b = S[:, c]; b[(s > 0) & (b > 8) & (b < 11)] -= 2; b[(s < 0) & (b > 6) & (b < 9)] += 2
    if not (s > 0).any() or not (s < 0).any() or v[:, 1].max() < .5: return S
    # where the seat is sewn together both thighs pull at it alike; a hand's breadth away each point follows its own again
    seam = min(v[s != 0][:, 1].max(), .47); far = np.hypot(np.abs(v[:, 0]), np.maximum(0, seam - v[:, 1])); hip = np.where(S[:, 0] == 0, 1 - S[:, 2], np.where(S[:, 1] == 0, S[:, 2], 0)); w = .5 * sm(.05, 0, far) * (hip < .35)
    own = np.where(s > 0, 7, np.where(s < 0, 9, np.where(v[:, 0] > 0, 7, 9))); k = (w > .02) & (v[:, 1] > .30); S[k] = np.stack([own, 16 - own, w], 1)[k]; return S
LEGMAP = None
def legmap():
    """The naked leg, height by height: its axis and how far the skin is from it all round: at(x, y, z) -> (angle, distance from the axis, the skin's, axis)."""
    global LEGMAP
    if LEGMAP: return LEGMAP
    ys = np.arange(.06, .4801, .01); K = 48; k = [i for i in range(len(bodyT)) if all(leg[j] > .3 for j in bodyT[i]) or P[bodyT[i]][:, 1].max() < .56]; t_ = bodyT[k]; t_ = t_[P[t_][:, :, 0].mean(1) > 0]; tr = bvhtree.BVHTree.FromPolygons(P.tolist(), t_.tolist()); C, R = [], []
    for y in ys:
        e = P[t_][:, [[0, 1], [1, 2], [2, 0]]].reshape(-1, 2, 3); s = (e[:, 0, 1] - y) * (e[:, 1, 1] - y) < 0; a, b = e[s, 0], e[s, 1]; q = a + (b - a) * ((y - a[:, 1]) / (b[:, 1] - a[:, 1]))[:, None]; c = Vector(((q[:, 0].min() + q[:, 0].max()) / 2, y, (q[:, 2].min() + q[:, 2].max()) / 2)); C.append(c)
        R.append([(lambda h: h[3] if h[0] is not None else np.nan)(tr.ray_cast(c, Vector((math.sin(w), 0, math.cos(w))), .12)) for w in 2 * math.pi * np.arange(K) / K])
    C, R = np.array(C), np.array(R); R = np.where(np.isnan(R), np.nanmedian(R, 1)[:, None], R)
    for _ in range(2): R = (np.roll(R, 1, 1) + 2 * R + np.roll(R, -1, 1)) / 4
    def at(x, y, z):
        h = np.clip((y - ys[0]) / .01, 0, len(ys) - 1.001); j = h.astype(int); f = h - j; ax = lambda c: C[j, c] * (1 - f) + C[j + 1, c] * f; dx, dz = x - ax(0), z - ax(2); a = np.arctan2(dx, dz); u = (a / (2 * math.pi) * K) % K; i = u.astype(int) % K; g = u - np.floor(u)
        return a, np.hypot(dx, dz), (R[j, i] * (1 - g) + R[j, (i + 1) % K] * g) * (1 - f) + (R[j + 1, i] * (1 - g) + R[j + 1, (i + 1) % K] * g) * f, ax(0), ax(2)
    LEGMAP = at; return at
APARTS, CROTCH = {}, dict(hose=(.462, .0045), trousers=(.452, .010), slacks=(.452, .011), tucked=(.452, .010), salvar=(.385, .026))  # (how high the seam of the seat is, and how loosely the legs lie)
def apart(name):
    """Leg-wear cut from one block hangs together wherever the thighs touch, far below where a tailor sews the seat. Here the legs are
    parted along the middle up to the crotch, each closed on its inner side and drawn in to its own thigh. gap: how loosely it lies there."""
    if name in APARTS: return APARTS[name]
    crotch, gap = CROTCH[name]
    a = np.load(f'{W}/w_{name}.npz' if os.path.exists(f'{W}/w_{name}.npz') else f'{W}/{name}.npz'); V, T = loops(a['P'], a['F'][:, :3], [crotch]); at = legmap(); up = V[T][:, :, 1].min(1) > crotch - 1e-6; out_ = [(V, T[up])]
    for sd in (1, -1):
        v, t, _ = clipf(V * [sd, 1, 1], T[~up], (), V[:, 0] * sd); v[np.abs(v[:, 0]) < 1e-6, 0] = 0; _, i, j = np.unique(np.round(v, 6), axis=0, return_index=True, return_inverse=True); v, t = v[i], j.reshape(-1)[t]; t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 2] != t[:, 0])]
        t = t[~(np.abs(v[t][:, :, 0]) < 1e-6).all(1)]; e = np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); _, inv, cnt = np.unique(np.sort(e, 1), axis=0, return_inverse=True, return_counts=True); e = e[cnt[inv.reshape(-1)] == 1]; e = e[(np.abs(v[e][:, :, 0]) < 1e-6).all(1)]
        # the opening on the middle plane, closed along the crotch
        top_ = [k for k in np.unique(e) if v[k, 1] > crotch - 1e-5]; seg = [tuple(x) for x in e]
        if len(top_) > 1:
            k0, k1 = min(top_, key=lambda k: v[k, 2]), max(top_, key=lambda k: v[k, 2]); m = max(1, round((v[k1, 2] - v[k0, 2]) / .008)); row = [k0, *range(len(v), len(v) + m - 1), k1]; v = np.vstack([v, [v[k0] * (1 - i / m) + v[k1] * (i / m) for i in range(1, m)]]) if m > 1 else v; seg += list(zip(row, row[1:]))
        ids = sorted({k for s_ in seg for k in s_}); at_ = {k: n for n, k in enumerate(ids)}; Q = v[ids][:, [2, 1]]; G = np.array([(p, q) for p in np.arange(Q[:, 0].min(), Q[:, 0].max(), .0075) for q in np.arange(Q[:, 1].min(), crotch, .0075)] or [(0, 0)])
        E_ = Q[[[at_[x], at_[y]] for x, y in seg]]
        def inner(p):
            c = np.zeros(len(p), int)
            for (x0, y0), (x1, y1) in E_: s_ = (y0 > p[:, 1]) != (y1 > p[:, 1]); c += s_ & (p[:, 0] < x0 + (p[:, 1] - y0) * (x1 - x0) / ((y1 - y0) or 1e-9))
            return c % 2 == 1
        far = np.min([np.hypot(*(G - (E_[:, 0] + (E_[:, 1] - E_[:, 0]) * w)[:, None]).transpose(2, 0, 1)).min(0) for w in (0, .5, 1)], 0); G = G[inner(G) & (far > .0042)]
        cv, _, cf, ov, _, _ = geometry.delaunay_2d_cdt([Vector(q) for q in np.vstack([Q, G])], [(at_[x], at_[y]) for x, y in seg], [], 0, 1e-7); cv = np.array([list(q) for q in cv]); cf = np.array([f for f in cf if len(f) == 3]); cf = cf[inner(cv[cf].mean(1))]
        w0 = len(v); wall = np.stack([np.zeros(len(cv)), cv[:, 1], cv[:, 0]], -1); g = np.cross(wall[cf[:, 1]] - wall[cf[:, 0]], wall[cf[:, 2]] - wall[cf[:, 0]])[:, 0]; cf = np.where(((g > 0) == (sd > 0))[:, None], cf[:, ::-1], cf)
        v = np.vstack([v, wall]); t = np.vstack([t, cf + w0]); _, i, j = np.unique(np.round(v, 5), axis=0, return_index=True, return_inverse=True); v, t = v[i], j.reshape(-1)[t]; t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 2] != t[:, 0])]
        an, rr, skin, cx, cz = at(v[:, 0], v[:, 1], v[:, 2]); y = v[:, 1]; w = sm(-.05, .5, -np.sin(an)) * sm(crotch, crotch - .05, y); to = np.minimum(rr, skin + gap); rn = rr + (to - rr) * w; v = np.stack([cx + np.sin(an) * rn, y, cz + np.cos(an) * rn], -1)
        soft = sm(.030, .004, v[:, 0]) * sm(crotch + .001, crotch - .02, y); held = v.copy(); v = relax(v, t, .8 * soft, 8); an, rr, skin, cx, cz = at(v[:, 0], v[:, 1], v[:, 2]); low = np.maximum(rr, skin + gap * .35); w = (soft > 0) & (y < crotch - .004); v[w] = np.stack([cx + np.sin(an) * low, v[:, 1], cz + np.cos(an) * low], -1)[w]
        v[:, 0] = np.where(y > crotch - 1e-5, v[:, 0], np.maximum(v[:, 0], .0006)); v[y > crotch - 1e-5] = held[y > crotch - 1e-5]; out_.append((v * [sd, 1, 1], t))
    n = np.cumsum([0] + [len(o[0]) for o in out_]); V, T = np.vstack([o[0] for o in out_]), np.vstack([o[1] + k for o, k in zip(out_, n)]); _, i, j = np.unique(np.round(V, 5), axis=0, return_index=True, return_inverse=True); V, T = V[i], j.reshape(-1)[T]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 2] != T[:, 0])]
    s = sides(V, T); print('   legs apart', name, 'triangles', len(T), 'points left/right/seat', (s > 0).sum(), (s < 0).sum(), (s == 0).sum(), 'highest of the left leg', V[s > 0][:, 1].max().round(3) if (s > 0).any() else '-'); APARTS[name] = V, T; return V, T
def plain(V, T, n, down, hips=(.5, 1)):
    """Legs as they are seen from far off: a clean tube each, joined at the seat. (Thinned out, so small a mesh closes up between the legs, or loses one.)
    n: points round a leg; down: rings on the way from the crotch (0) to the hem (1); hips: rings on the way from the waist (0) to the crotch (1)."""
    V, T = np.asarray(V, float), np.asarray(T); hi, lo = V[:, 1].max() - .001, V[:, 1].min(); inner = 1 if n < 7 else 2; h = n - 1 - inner; X, Y = [], []; m = 0
    tree = lambda v, t: bvhtree.BVHTree.FromPolygons(v.tolist(), t.tolist()); grow = 1 + .6 * (math.sqrt(2 * math.pi / (n * math.sin(2 * math.pi / n))) - 1); seat = hi > .42; crotch = hi
    if seat:
        tr = tree(V, T); q = np.arange(hi - .02, lo, -.003); gap = [all(tr.ray_cast(Vector((x, y, .3)), Vector((0, 0, -1)), .6)[0] is None for x in (-.0003, 0, .0003)) for y in q]; crotch = next((q[i] for i in range(len(q) - 2) if all(gap[i:i + 3])), .40) + .003
        if lo < .30: crotch = max(crotch, .36)  # (a seat that hangs low is still seen to be two legs)
    def hit(t, cx, cz, y, a, far): d = Vector((math.sin(a), 0, math.cos(a))); r = t.ray_cast(Vector((cx, y, cz)) + d * far, -d, far); return None if r[0] is None else far - r[3]
    for sd in (1, -1):
        W_ = V * [sd, 1, 1]; Hv, Ht = clipf(W_, T, (), W_[:, 0] + 1e-5)[:2]; half, whole = tree(Hv, Ht), tree(W_, T); e = Hv[Ht][:, [[0, 1], [1, 2], [2, 0]]].reshape(-1, 2, 3); rings, start = [], m
        def middle(y): s_ = (e[:, 0, 1] - y) * (e[:, 1, 1] - y) <= 0; s_ &= e[:, 0, 1] != e[:, 1, 1]; a, b = e[s_, 0], e[s_, 1]; q = a + (b - a) * ((y - a[:, 1]) / (b[:, 1] - a[:, 1]))[:, None]; return (q[:, 0].min() + q[:, 0].max()) / 2, (q[:, 2].min() + q[:, 2].max()) / 2
        def add(pts): nonlocal m; X.extend(pts); m += len(pts); return list(range(m - len(pts), m))
        if seat:
            for s_ in (0, *hips):
                y = hi + (crotch - hi) * s_; pts = [[math.sin(a) * r, y, math.cos(a) * r] for a in (math.pi * j / h for j in range(h + 1)) for r in ((hit(whole, 0, 0, y, a, .3) or .06) * (1 + (grow - 1) * .7),)]; pts[0][0] = pts[-1][0] = 0.; rings.append(add(pts))
            for A_, B_ in zip(rings, rings[1:]): Y += [t for j in range(h) for t in ((A_[j], B_[j], B_[j + 1]), (A_[j], B_[j + 1], A_[j + 1]))]
            f, b = X[rings[-1][0]][2], X[rings[-1][-1]][2]; last = rings[-1] + add([[0., crotch - .003, b + (f - b) * (i + 1) / (inner + 1)] for i in range(inner)])
        else: last = None
        for s_ in ((0, *down) if not seat else down):
            y = max(crotch + (lo - crotch) * s_, lo + .0015); cx, cz = middle(max(y, lo + .012)); R, Q = [], []
            for j in range(n):
                a = math.pi / 2 + (j - h / 2) * 2 * math.pi / n; yy = y; r = hit(half, cx, cz, yy, a, .16)
                while r is None and math.sin(a) > -.2 and yy < y + .05: yy += .002; r = hit(half, cx, cz, yy, a, .16)  # (a hem that rises in front)
                R.append(min(r or 1, (cx - .004) / max(1e-6, -math.sin(a)) / grow if math.sin(a) < 0 else 1)); Q.append((a, yy))
            R = [min(R[j], 1.12 * sorted((R[j - 1], R[j], R[(j + 1) % n]))[1], 1.35 * min(R[j - 1], R[(j + 1) % n])) for j in range(n)]
            cur = add([[cx + math.sin(a) * r * grow, yy, cz + math.cos(a) * r * grow] for r, (a, yy) in zip(R, Q)])
            if last: Y += [t for j in range(n) for t in ((last[j], cur[j], cur[(j + 1) % n]), (last[j], cur[(j + 1) % n], last[(j + 1) % n]))]
            last = cur
        for q in X[start:]: q[0] = max(0., q[0]) * sd
        if sd < 0: Y = [(a, c, b) if a >= start else (a, b, c) for a, b, c in Y]
    print('   far legs', n, 'crotch', round(float(crotch), 3), 'hem', round(float(lo), 3))
    X, Y = np.array(X), np.array(Y); g = np.cross(X[Y[:, 1]] - X[Y[:, 0]], X[Y[:, 2]] - X[Y[:, 0]]); c = X[Y].mean(1); c[:, 0] -= np.sign(c[:, 0]) * .06; c[:, 1] = 0
    return X, Y[:, ::-1] if (g * c).sum() < 0 else Y
def afar(own, short=False):
    """The two farthest levels of whatever is worn on the legs."""
    return own[:2] + [plain(*own[0], 9, (.30, .60, .86, 1) if short else (.22, .45, .66, .86, 1)), plain(*own[0], 6, (.5, .88, 1) if short else (.42, .80, 1), (1,))]
def trousers(name, src, lods, into=None, hang=0., seat_=0., gap=.0026, low=None):
    """into: the height of the boot's or gaiter's upper edge: the leg is drawn in to the skin there and ends cleanly a little below it.
    hang: how far the cloth blouses over that edge; seat_: how much looser than the leg the seat and thighs are cut; gap: how far off the skin its edge lies;
    low: rows (height, share) of a tube that goes on from there into the shoe."""
    shoe = None
    V, T = apart(src) if isinstance(src, str) else src
    own = None
    if seat_: V = V + arr(mk(V, T))[1] * (seat_ * sm(.335, .43, V[:, 1]))[:, None]
    if into:
        k = [i for i in range(len(bodyT)) if all(leg[j] > .4 for j in bodyT[i])]; skin = bvhtree.BVHTree.FromPolygons(P.tolist(), bodyT[k].tolist()); own = []
        for q, at in zip(lods, ((.042, .032, .024, .017, .011, .005, -.004, -.022), (.032, .016, .004, -.022), (.024, .002, -.022))):
            v, t = loops(*thin(V, T, q), [into + h for h in at]); n = arr(mk(v, t))[1]; n[:, 1] = 0; near = v.copy(); y = v[:, 1].copy()
            for i in np.where(y < into + .06)[0]: r = skin.find_nearest(Vector(v[i])); near[i] = r[0] + r[1] * gap
            near[:, 1] = y; w = sm(into + (.027 if not hang else .012), into + .004, y); v = v + n * ((.0022 + hang * .35) * np.exp(-((y - into - .024) / .016) ** 2))[:, None]; v = v * (1 - w[:, None]) + near * w[:, None]
            if hang: v[:, 1] -= hang * np.exp(-((y - into - .016) / .010) ** 2)
            if gap > .003:  # no puckers sharper than the cloth can make, and it never dips into the stocking under it
                v = relax(v, t, .75 * sm(into - .002, into + .006, y) * sm(into + .16, into + .09, y), 5)
                for i in np.where(v[:, 1] < into + .15)[0]: r = skin.find_nearest(Vector(v[i])); d = (Vector(v[i]) - r[0]).dot(r[1]); v[i] += np.array(r[1]) * max(0., gap - d)
            if low: shoe = shoe or inside(); own.append(carried(v, t, y[t].min(1) > into + min(h for h in at if h > 0) - 1e-6, [(lambda a, r, y_=y_, w_=w_: (np.minimum(r, shoe(a, y_)) * w_ + r * (1 - w_), y_)) for y_, w_ in (low, (low[0], low[-1]), low[-1:])[len(own)]])); continue
            k = y[t].min(1) > into - .0225; ids, inv = np.unique(t[k], return_inverse=True); own.append((v[ids], inv.reshape(-1, 3)))
        V, T = own[0]; own = afar(own, into > .15)
    finish(name, V, arr(mk(V, T))[1], T, None, skin_leg, lods, [(x[0], x[2]) for x in (load('skirt'),)], V, .0026, own)
AX, AZ = .065, -.007  # the ankle's axis (left leg)
def outline(B, F_, y0, y1, inner=False, soft=3, H=30, K=48):
    """How far a surface lies from the ankle's axis, all round and at every height: f(angle, height). inner: its innermost point there, otherwise its outermost."""
    L_ = B[F_][:, :, 0].min(1) > 0; tr = bvhtree.BVHTree.FromPolygons(B.tolist(), F_[L_].tolist()); ys = np.linspace(y0, y1, H); R = np.full((H, K), .05 if inner else 0.)
    for i, y in enumerate(ys):
        for k in range(K):
            a = 2 * math.pi * k / K; d = Vector((math.sin(a), 0, math.cos(a))); c = Vector((AX, y, AZ)); h = tr.ray_cast(c, d, .05) if inner else tr.ray_cast(c + d * .16, -d, .16)
            if h[0] is not None: R[i, k] = h[3] if inner else .16 - h[3]
    R = (np.minimum if inner else np.maximum).reduce([np.roll(R, s_, 1) for s_ in (-1, 0, 1)])
    for _ in range(soft): R = (np.roll(R, 1, 1) + 2 * R + np.roll(R, -1, 1)) / 4
    def f(a, y):
        u = (a / (2 * math.pi) * K) % K; i0 = u.astype(int) % K; fa = u - np.floor(u); h = np.clip((y - y0) / (y1 - y0) * (H - 1), 0, H - 1.001); j0 = h.astype(int); fh = h - j0; at = lambda j, i: R[j, i % K]
        return (at(j0, i0) * (1 - fa) + at(j0, i0 + 1) * fa) * (1 - fh) + (at(j0 + 1, i0) * (1 - fa) + at(j0 + 1, i0 + 1) * fa) * fh
    return f
def inside():
    """What a leg may measure to go into the shoes without coming through them: f(angle, height)."""
    g = [(outline(q['P0'], q['F0'], .058, top, True), top) for q, top in ((np.load(f'{W}/s_turnshoe.npz'), .084), (np.load(f'{W}/s_ankleboot.npz'), .106))]
    return lambda a, y: np.minimum.reduce([f(a, np.minimum(y, top)) + np.maximum(0, y - top) * .35 for f, top in g]) - .0013
def carried(v, t, k, rows):
    """The triangles k of a pair of legs are kept, and each leg is carried on from their lower edge as a clean tube: rows are functions
    (angles, radius at that edge) -> (radius, height). Going down, the points come to stand at even distances."""
    ids, inv = np.unique(t[k], return_inverse=True); v, t = v[ids], inv.reshape(-1, 3); V_, T_ = [v], [t]; n = len(v); low = v[:, 1].min()
    for l in edgeloops(v, t):
        if len(l) < 6 or v[l][:, 1].mean() > low + .004: continue
        m = len(l); sd = 1 if v[l][:, 0].mean() > 0 else -1; x, z = v[l][:, 0] * sd - AX, v[l][:, 2] - AZ; a = np.unwrap(np.arctan2(x, z)); r = np.hypot(x, z); turn = 1 if a[-1] > a[0] else -1; last = l; i, i2 = np.arange(m), np.roll(np.arange(m), -1)
        even = a.mean() + turn * 2 * math.pi * ((i + .5) / m - .5); a0 = a
        for c, f in enumerate(rows):
            w = (c + 1) / len(rows); a = a0 * (1 - w) + even * w; rr, yy = f(a, r); V_.append(np.stack([sd * (AX + np.sin(a) * rr), np.broadcast_to(yy, (m,)), AZ + np.cos(a) * rr], -1)); cur = n + i; n += m
            T_ += [np.stack([last[i2], last[i], cur[i]], 1), np.stack([last[i2], cur[i], cur[i2]], 1)]; last = cur
    return np.vstack(V_), np.vstack(T_)
def straight(name, src, lods, back=.036, front=.0535, top=.150):
    """Trousers worn over the boots: hemmed, the front a little higher, where it breaks on the instep."""
    V, T = apart(src); q = np.load(f'{W}/s_ankleboot.npz'); boot, cloth = outline(q['P0'], q['F0'], .030, .118), outline(V, T, .045, top, soft=2); own = []
    def row(s_):
        def f(a, r):
            rr = r
            for _ in range(3): hem = back + (front - back) * sm(-.026, .022, AZ + np.cos(a) * rr); y = top + (hem - top) * s_; c = np.maximum(0, np.cos(a)); rr = np.maximum(cloth(a, np.maximum(y, .05)) + (r - cloth(a, np.full_like(a, top))) * (1 - s_) + c * (.0018 * np.exp(-((y - hem - .024) / .009) ** 2) - .0014 * np.exp(-((y - hem - .044) / .010) ** 2)), np.where(y < .118, boot(a, y) + .0030, 0))
            return rr, y
        return f
    for q_, n in zip(lods, (9, 4, 1)): v, t = loops(*thin(V, T, int(q_ * .86)), [top]); own.append(carried(v, t, v[t][:, :, 1].min(1) > top - 1e-6, [row((c + 1) / n) for c in range(n)]))
    finish(name, own[0][0], arr(mk(*own[0]))[1], own[0][1], None, skin_leg, lods, [(x[0], x[2]) for x in (load('skirt'),)], own[0][0], .0026, afar(own))
def hose(lods=(2000, 420, 64), top=.156):
    """Close-fitting hose, drawn in at the ankle to go into the shoe."""
    V, T = apart('hose'); cloth, shoe = outline(V, T, .062, top, soft=2), inside(); own = []
    def row(y): return lambda a, r: (np.minimum(cloth(a, np.full_like(a, y)) + (r - cloth(a, np.full_like(a, top))) * sm(.11, top, y) - .0046 * min(1, (.17 - y) / .07), shoe(a, y)), y)
    for q_, ys in zip(lods, ((.142, .128, .114, .102, .092, .083, .073, .061), (.130, .104, .084, .061), (.095, .061))): v, t = loops(*thin(V, T, int(q_ * .8)), [top]); own.append(carried(v, t, v[t][:, :, 1].min(1) > top - 1e-6, [row(y) for y in ys]))
    finish('hose', own[0][0], arr(mk(*own[0]))[1], own[0][1], None, skin_leg, lods, [(x[0], x[2]) for x in (load('skirt'),)], None, 0, afar(own))
def gathered(y0=.108, y1=.262, top=.46, full=.84):
    """Full breeches of 1580-1660: the baggy trousers gathered below the knee instead of at the ankle. What hung from y0 up to top
    is drawn up to begin at y1, round the leg as it is there; full: how much of the cloth's fullness is left."""
    V, T = apart('salvar'); YS = [.07, .09, .11, .14, .17, .20, .22, .24, .255, .27, .287, .31, .34, .37, .40, .43, .47, .50, .56]
    CX, CZ_ = [.065, .065, .065, .064, .064, .064, .064, .065, .063, .061, .057, .054, .052, .051, .052, .053, .053, .052, .050], [-.007, -.007, -.008, -.010, -.012, -.013, -.012, -.010, -.008, -.004, .002, .009, .012, .015, .017, .018, .012, .007, .012]
    y = V[:, 1].copy(); u = np.clip((y - y0) / (top - y0), -.3, 1); k = (top - y1) / (top - y0); yn = np.where(y < top, y1 + (top - y1) * (k * u + (1 - k) * u * np.clip(u, 0, 1) ** 2) / 1., y); yn = np.where(y < y0, y1 + (y - y0) * k, yn)
    # (the cloth is packed closest at the band and lies as it was cut at the seat)
    sd = np.where(V[:, 0] > 0, 1, -1); low = 1 - sm(top - .05, top + .02, y); f = 1 - (1 - full) * low; ax = V[:, 0] * sd - np.interp(y, YS, CX); az = V[:, 2] - np.interp(y, YS, CZ_)
    V = np.stack([sd * np.maximum(.0015, np.interp(yn, YS, CX) + ax * f), yn, np.interp(yn, YS, CZ_) + az * f], -1); o = mk(V, T); m = o.modifiers.new('s', 'SMOOTH'); m.iterations = 10; ev(o); w = (.85 * sm(y1 + .085, y1 + .015, V[:, 1]))[:, None]; return V * (1 - w) + arr(o)[0] * w, T
def legging(name, y0, y1, off, lods):
    """What is pulled on over the lower leg and foot: the leg itself, closed and smoothed, at its own distance."""
    v, n, t, u, ids = sub(lambda i: leg[i] > .5 and P[i, 1] < y1 + .035, 0); v = v + n * np.interp(v[:, 1], *off)[:, None]; vv, nn, tt = weld_remesh(v, t, .0036, 8)
    cutout = lambda v, t: clipf(v, t, (), np.minimum(np.minimum(v[:, 1] - y0, y1 - v[:, 1]), .064 - v[:, 2] - .3 * np.maximum(0, .05 - v[:, 1])))[:2]  # (the toe is never seen)
    own = [cutout(*thin(vv, tt, int(q * k))) for q, k in zip(lods, (1.15, 1.3, 1.5))]; own.append(plain(*clipf(vv, tt, (), np.minimum(vv[:, 1] - .058, y1 - vv[:, 1]))[:2], 6, (.35, .7, 1))); vv, tt = own[0]; finish(name, vv, arr(mk(vv, tt))[1], tt, None, skin_leg, lods, [(x[0], x[2]) for x in (load('hose'),)], vv, .0024, own)
def falling(name='fallcollar', over='w_uniform0', wide=0., lods=(1100, 220, 28)):
    """The collar that turns down over its own stand, its points in front lying on the coat. wide: how much farther it falls (the linen band of about 1620-1660)."""
    tr = lambda V, T: bvhtree.BVHTree.FromPolygons(V.tolist(), np.asarray(T).tolist()); nk = [i for i in range(len(bodyT)) if all(head[j] < .97 and arm[j] < .2 and .78 < P[j, 1] < .90 for j in bodyT[i])]
    tb = tr(P + bodyN * .0058, bodyT[nk]); worn = [get(n[2:]) for n in over] if wide else []; a_ = None if wide else np.load(f'{W}/{over}.npz'); tu = [tr(g[0], g[2]) for g in worn] or [tr(a_['P'], a_['F'][:, :3])]; cols = 45; rows = []; ang = np.linspace(0, 1, cols)
    def reach(a, y, z0, k):
        o = Vector((0, y, z0)); d = Vector((math.sin(a), 0, math.cos(a))); r = [h[3] for h in (t.ray_cast(o, d, .16 if wide else .11) for t in ((tb, *tu) if k else (tb,))) if h[0] is not None]; return max(r) if r else np.nan
    # (h: 0 at the collar's root, 1 at its top; up: above the skin or the coat; gap: how far the two ends stand apart)
    for h, up, gap, on in ((.30, .0000, .10, 0), (.58, .0000, .09, 0), (.76, .0004, .08, 0), (.86, .0024, .08, 0), (.83, .0050, .085, 0), (.68, .0068, .10, 0), (.46, .0074, .12, 1), (.20, .0070, .15, 1), (-.06, .0062, .18, 1), (-.32, .0054, .21, 1), (-.56, .0048, .235, 1), (-.57, .0020, .235, 1)):
        row = []
        for s_ in ang:
            a = gap + (2 * math.pi - 2 * gap) * s_; tip = math.exp(-(min(a - gap, 2 * math.pi - gap - a) / .30) ** 2); hh = h - (.62 * tip if h < .5 else 0) * min(1, (.5 - h) / .8); z = .016 + .05 * max(0, math.cos(a)) ** 2 * .6
            if wide and h < .4: hh -= wide * (.4 - h) * (1 - .35 * tip)
            for _ in range(3): lo, hi = .853 - .42 * z, .883 - .36 * z; y = lo + (hi - lo) * hh; r = reach(a, y, .014, on); z = .014 + (r if r == r else .035) * math.cos(a)
            row.append([a, y, r])
        row = np.array(row); bad = np.isnan(row[:, 2]); row[bad, 2] = np.interp(ang[bad], ang[~bad], row[~bad, 2]); r = row[:, 2]
        for _ in range(4): r = np.concatenate([r[:1], (r[:-2] + 2 * r[1:-1] + r[2:]) / 4, r[-1:]])
        row[:, 2] = r + up + (.0016 if wide and -.56 < h < .5 else 0); rows.append(row)
    R = np.array(rows); k = R[:, :, 2].copy(); k[5:] = np.maximum.accumulate(k[5:], 0); R[:, :, 2] = k
    V = np.stack([R[..., 2] * np.sin(R[..., 0]), R[..., 1], .014 + R[..., 2] * np.cos(R[..., 0])], -1); nr = len(V); T = [t for i in range(nr - 1) for j in range(cols - 1) for t in ((i * cols + j, i * cols + j + 1, (i + 1) * cols + j + 1), (i * cols + j, (i + 1) * cols + j + 1, (i + 1) * cols + j))]
    V = V.reshape(-1, 3); T = np.array(T); o = mk(V, T); m = o.modifiers.new('s', 'SUBSURF'); m.levels = 1; ev(o); V, N, T, _ = arr(o); out_ = (N * np.stack([V[:, 0], V[:, 0] * 0, V[:, 2] - .014], 1))[V[:, 1] < .86].sum()
    if out_ < 0: T = T[:, ::-1]
    sk = skin_near
    if wide:  # where it lies on the shoulders it moves with the cloth underneath
        kt = kdtree.KDTree(len(worn[0][0])); [kt.insert(p, i) for i, p in enumerate(worn[0][0])]; kt.balance(); S_ = skin_near(V); r_ = np.arange(len(V)); B13 = np.zeros((len(V), 13)); np.add.at(B13, (r_, S_[:, 0].astype(int)), 1 - S_[:, 2]); np.add.at(B13, (r_, S_[:, 1].astype(int)), S_[:, 2])
        h_ = (V[:, 1] - (.853 - .42 * V[:, 2])) / (.030 + .06 * V[:, 2]); t_ = sm(.45, -.10, h_)[:, None]; C13 = np.array([np.mean([worn[0][4][j] for _, j, _ in kt.find_n(p, 4)], 0) for p in V]); sk = top2(B13 * (1 - t_) + C13 * t_)
    finish(name, V, arr(mk(V, T))[1], T, None, sk, lods)
def crease(V, F, deg=44):
    """Shading normals that stay sharp at folds and rims: the triangles round a point that join smoothly share one, those beyond a sharp edge get another."""
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); u = n / (np.linalg.norm(n, axis=1)[:, None] + 1e-15); at = [[] for _ in V]; c = math.cos(math.radians(deg)); FL = F.tolist(); src, N = [], []; T = np.zeros_like(F)
    for i, t in enumerate(FL):
        for k, v in enumerate(t): at[v].append((i, k))
    for v, fs in enumerate(at):
        todo = dict(fs)
        while todo:
            i, k = todo.popitem(); grp, stack = [(i, k)], [i]
            while stack:
                g = stack.pop()
                for j in [j for j in todo if len(set(FL[g]) & set(FL[j])) > 1 and u[g] @ u[j] > c]: grp.append((j, todo.pop(j))); stack.append(j)
            m = n[[g[0] for g in grp]].sum(0); N.append(m / (np.linalg.norm(m) + 1e-15)); src.append(v)
            for j, k in grp: T[j, k] = len(src) - 1
    return V[src], np.array(N), T
STEMS = ('galea', 'ridge', 'spangen', 'nasal', 'kettle', 'great', 'basc', 'sallet', 'morion', 'cabas', 'burgo', 'pot', 'cock', 'barett', 'fur', 'kalpak', 'visor')
def clothes():
    """What men wore between 1540 and 1700 besides doublet and hose."""
    trousers('fullbreech', gathered(), (2300, 440, 60), .262, .010, gap=.0056); trousers('trouserhigh', 'trousers', (2500, 480, 66), .238, .008, gap=.0040); falling('bandcollar', ('w_tunic',), .60, (1200, 240, 28)); headgear('s_', ('caliga', 'shoethong', 'shoetie', 'sabaton', 'garter', 'winding')); headgear('m_', ('cravat', 'platearms', 'platelegs', 'platestrap', 'segshoulder'))  # (and the plate of figures_plate.py)
def feet():
    """Shoes and boots (figures_shoes.py), and the stocking that shows above a low shoe."""
    headgear('s_', ('shoe', 'heelsole', 'flatsole', 'ankleboot', 'highboot', 'turnshoe', 'turnsole')); legging('stocking', .020, .318, ([0, .030, .046, .060, .10, .20, .26, .30], [.0004, .0004, .0014, .0024, .0028, .0030, .0032, .0034]), (1500, 320, 48))
    trousers('trousers', 'trousers', (3000, 560, 80), .084, .004, gap=.0030, low=((.083, 1), (.073, 1), (.062, 1))); hose()  # gathered into the ankle boot
    V, T = apart('salvar'); finish('salvar', V, arr(mk(V, T))[1], T, None, skin_leg, (2800, 520, 76), [(x[0], x[2]) for x in (load('skirt'),)], own=afar([thin(V, T, 2800), thin(V, T, 520)]))
def headgear(pre='h_', only=None):
    """The hats of figures_headgear.py (h_), the helmets of figures_helms.py (m_) or the footwear of figures_shoes.py (s_): each level as modelled, with contact shadows from the body and from their own other pieces."""
    import glob; stem = lambda n: next((k for k in STEMS if n[2:].startswith(k)), n); H = {os.path.basename(f)[:-4]: np.load(f) for f in sorted(glob.glob(f'{W}/{pre}*.npz'))}; ALT = {'h_pickc', 'h_plume', 'h_hackle', 'h_pompon'}; hd = [i for i in range(len(bodyT)) if (P[bodyT[i], 1].min() > .86 if pre != 's_' else P[bodyT[i], 1].max() < .33 and leg[bodyT[i]].min() > .5)]; ids, inv = np.unique(bodyT[hd], return_inverse=True); HV, HT = P[ids], inv.reshape(-1, 3)
    for n, d in H.items():
        kin = [m for m in H if m != n and m not in ALT and n not in ALT and (m.startswith(n) or n.startswith(m)) and m[-1] not in 'pes'] + (['h_raupe'] if n == 'h_potemkin' else [])
        if pre == 'm_': kin = [m for m in H if m != n and stem(m) == stem(n) and n[2:] not in ('plume', 'ostrich')] + (['m_basc'] if n[:7] == 'm_visor' else ['m_platearms', 'm_platelegs'] if n == 'm_platestrap' else [])
        if pre == 's_': kin = [m for m in H if m != n and (m[2:] in {'heelsole': ('shoe',), 'turnsole': ('turnshoe',), 'flatsole': ('caliga',), 'caliga': ('flatsole',), 'turnshoe': ('turnsole',), 'sabaton': ('turnsole',), 'garter': (), 'puttee': ('ankleboot', 'heelsole'), 'winding': ('turnshoe', 'turnsole'), 'anklet': ('ankleboot', 'heelsole'), 'gaiterhalf': ('shoe', 'heelsole'), 'gaiterlong': ('shoe', 'heelsole')}.get(n[2:], ('heelsole',)) or (n[2:], m[2:]) in (('bootlace', 'ankleboot'), ('shoebuckle', 'shoe'), ('shoetie', 'shoe'), ('shoethong', 'turnshoe')))]
        if only and n[2:] not in only: continue
        V0, F0 = d['P0'], d['F0']; own_ = HT if pre != 's_' or 'cal' in n or 'flat' in n else HT[HV[HT][:, :, 1].min(1) > .075]; Vs, Ts, c = [V0, HV], [F0, own_ + len(V0)], len(V0) + len(HV)
        for m in kin: Vs.append(H[m]['P0']); Ts.append(H[m]['F0'] + c); c += len(H[m]['P0'])
        bvh = bvhtree.BVHTree.FromPolygons(np.vstack(Vs).tolist(), np.vstack(Ts).tolist()) if n not in ('h_plume', 'h_hackle', 'h_pompon', 'm_plume', 'm_ostrich') else None; res = []
        for i in range(4):
            if i < 3 and f'P{i}' not in d or i > 1 and n == 's_heelsole': res.append(None); continue
            if i < 3: V, F = d[f'P{i}'], d[f'F{i}']
            elif res[2] is None: res.append(None); continue
            else:  # the farthest men: half of the third level or less
                o = mk(d['P2'], d['F2']); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(.5, (84 if pre != 's_' else 100 if 'boot' in n and 'ankle' not in n else 72) / len(d['F2'])); m.use_collapse_triangulate = True; ev(o); V, _, F, _ = arr(o); bpy.data.objects.remove(o)
            v, nn, t = crease(V, F, 44 if i < 2 else 70); ao = np.ones(len(v))
            for j in range(len(v)) if bvh else ():
                p = Vector(v[j] + nn[j] * .0022); k = tot = 0
                for w in D:
                    c = float(w @ nn[j])
                    if c < .08: continue
                    tot += c; h = bvh.ray_cast(p, Vector(w), .10)
                    if h[0] is not None: k += c * (1 - .5 * h[3] / .10)
                ao[j] = np.clip(1 - k / max(tot, 1e-6), .14, 1)
            sk = np.tile([2., 2., 0.], (len(v), 1))
            if f'W{min(i, 2)}' in d: Vw, Ww = d[f'P{min(i, 2)}'], top2(d[f'W{min(i, 2)}']); sk = np.array([Ww[((Vw - q) ** 2).sum(1).argmin()] for q in v])
            res.append((v, nn, t, None, sk, ao))
        parts[n[2:] if pre == 's_' else n] = res; print('PART', n, [None if r is None else (len(r[0]), len(r[2])) for r in res], flush=True)
def uniforms():
    front = lambda A: np.where((A[:, 2] > .012) & (L.seam(A) < -.004), 1., -1.); x = lambda A: abs(A[:, 0]); y = lambda A: A[:, 1]
    part = lambda *f: (lambda V, A: np.where(front(A) > 0, np.minimum.reduce([np.broadcast_to(g(A), len(A)) for g in f]), -.01)); trunk = lambda A: L.seam(A) < -.002; arm_ = lambda A: L.seam(A) > .01
    sk = [(a['P'], a['F'][:, :3]) for a in (np.load(f'{W}/{n}.npz') for n in ('w_longskirt',))]
    dress('uniform', 'uniform', lambda V, A: V[:, 1] - .4570, (6000, 1100, 140)); dress('greatcoat', 'greatcoat', lambda V, A: V[:, 1] - .3020, (6400, 1150, 140))  # (hems cut straight)
    dress('waisthem', 'uniform0', lambda V, A: np.where(trunk(A), np.minimum(.606 - y(A), y(A) - .570), -.01), (640, 150, 24), (), .0034, .0004)
    # cuffs: turned back wide up to the 1760s, then close and round
    dress('cuffround', 'uniform0', lambda V, A: np.where(arm_(A), .0465 - L.cuff(A, .012), -.02), (720, 150, 20), (), .0030, .0024)
    dress('cuffboot', 'uniform0', lambda V, A: np.where(arm_(A), .085 - L.cuff(A, .012), -.02), (960, 190, 26), (), .0034, lambda V, A: .0030 + .0085 * L.ss(.010, .080, L.cuff(A, .012)))
    # lapels: buttoned back all the way down; cut away over the waistcoat; closed over the chest as a plastron
    mid = .0045; neck = lambda A: L.neck(A, .856)
    dress('lapellong', 'uniform0', part(lambda A: x(A) - np.interp(y(A), [.60, .80], [.0165, mid]), lambda A: np.interp(y(A), [.60, .70, .80, .84], [.044, .050, .055, .050]) - x(A), lambda A: y(A) - .592, lambda A: .838 - y(A), neck), (900, 170, 30), (), .0030, .0046)
    dress('lapelaway', 'uniform0', part(lambda A: x(A) - np.interp(y(A), [.61, .66, .72, .77, .80], [.056, .040, .019, .007, mid]), lambda A: np.interp(y(A), [.61, .70, .80, .84], [.062, .058, .056, .050]) - x(A), lambda A: y(A) - .618, lambda A: .838 - y(A), neck), (900, 170, 30), (), .0030, .0046)
    dress('plastron', 'uniform0', part(lambda A: np.interp(y(A), [.60, .70, .80, .84], [.036, .044, .052, .049]) - x(A), lambda A: y(A) - .598, lambda A: .836 - y(A), neck), (900, 170, 26), (), .0030, .0046)
    box = lambda x0, x1, y0, y1: (lambda A: np.minimum(np.minimum(x(A) - x0, x1 - x(A)), np.minimum(y(A) - y0, y1 - y(A)))); either = lambda f, g: (lambda A: np.maximum(f(A), g(A)))
    dress('pockets', 'uniform0', part(either(box(.026, .066, .694, .744), box(.034, .080, .492, .552))), (760, 150, 0), (), .0016, .0014)
    dress('flaps', 'uniform0', part(either(box(.0245, .0675, .732, .7495), box(.0325, .0815, .538, .5565))), (520, 110, 0), (), .0016, .0030)
    dress('straps', 'uniform0', lambda V, A: np.where((A[:, 1] > .79) & (L.seam(A) < .007), np.minimum(np.minimum(np.minimum(x(A) - .046, .098 - x(A)), .0098 + .03 * (x(A) - .046) - abs(A[:, 2] + .004)), .006 - L.seam(A)), -.01), (420, 90, 12), (), .0020, .0030)
    dress('vest', 'uniform0', part(lambda A: np.interp(y(A), [.57, .61, .66, .72, .78, .82], [.066, .062, .046, .026, .012, .008]) - x(A), lambda A: y(A) - .566, lambda A: .82 - y(A)), (560, 120, 18), (), .0026, .0034)
    trousers('tucked', 'tucked', (2400, 460, 60), .240, gap=.0038); trousers('bloused', 'slacks', (2700, 500, 68), .125, .014)
    straight('slacks', 'slacks', (3000, 560, 80))
    trousers('breeches', 'hose', (1500, 320, 48), .330, 0., .0042); trousers('breechesb', 'hose', (1700, 360, 52), .250, 0., .0042)
    for n, q in (('longskirt', (2600, 520, 72)), ('longskirtturn', (1300, 260, 44)), ('tails', (1900, 380, 52)), ('tailsturn', (1100, 220, 36)), ('capote', (2800, 540, 72)), ('capoteturn', (760, 150, 22))):
        a = np.load(f'{W}/w_{n}.npz'); V, T = a['P'], a['F']; finish(n, V, arr(mk(V, T))[1], T, None, skin_skirt, q, [bodyA], own=[(a[f'P{i}'], a[f'F{i}']) for i in range(3)])
    falling()
    headgear('s_', ('jackboot', 'bootlace', 'shoebuckle', 'gaiterlong', 'gaiterhalf', 'anklet', 'puttee', 'garter'))
    headgear()
if not ONLY or 'hands' in ONLY: hands()
if 'arms' in ONLY: arms()
if 'hair' in ONLY: hairdo(); moustache(); whiskers()
if not ONLY or 'feet' in ONLY: feet()
if not ONLY or 'wear' in ONLY: wear()
if 'armour' in ONLY: armour()
if 'uniforms' in ONLY or not ONLY:
    keep_, parts = parts, {}; uniforms(); write(parts, {}, None, 'uniforms'); parts = keep_
    if ONLY == ['uniforms']: sys.exit(0)
if 'helms' in ONLY or not ONLY:
    keep_, parts = parts, {}; headgear('m_'); clothes(); write(parts, {}, None, 'helms'); parts = keep_
    if ONLY == ['helms']: sys.exit(0)
if ONLY == ['clothes']:
    t_ = open(OUT + '/models/helms.js').read(); m_ = json.loads(t_[t_.index('=', t_.index(']')) + 1:].rstrip().rstrip(';')); clothes(); write(parts, {}, (m_['parts'], base64.b64decode(m_['bin'])), 'helms'); sys.exit(0)
if ONLY:
    t_ = open(OUT + '/models/figures.js').read(); m_ = json.loads(t_[t_.index('=', t_.index(']')) + 1:].rstrip().rstrip(';')); meta = {k: v for k, v in m_.items() if k not in ('parts', 'bin')}
    if 'wear' in ONLY: meta['torso'] = sections()
    write(parts, meta, (m_['parts'], base64.b64decode(m_['bin']))); sys.exit(0)
skirt, skl, sks = load('skirt'), load('skirtlong'), load('skirtshort')
Bl = lambda *a: [(x[0], x[2]) for x in a]; body_ = (P, bodyT)
# --- skin ---
v, n, t, u, ids = sub(lambda i: head[i] > .02 and P[i, 1] > .815 and arm[i] < .3)
finish('head', v, n, t, u, skin_near, (4200, 800, 110))
arms()
v, n, t, u, ids = sub(lambda i: leg[i] > .5 and .05 < P[i, 1] < .50); finish('legs', v, n, t, u, skin_near, (1400, 320, 60), Bl(skirt))
v, n, t, u, ids = sub(lambda i: leg[i] > .5 and P[i, 1] <= .07); finish('feet', v, n, t, u, skin_near, (1000, 160, 24))
# --- hair and beard: shells grown from the scalp and jaw, tapering into the skin at their edges ---
moustache(); hairdo()
# --- cloth ---
for nme, s_ in (('skirt', skirt), ('skirtlong', skl), ('skirtshort', sks)):
    finish(nme, *s_[:3], None, skin_skirt, {'skirt': (2200, 420, 64), 'skirtlong': (2800, 520, 72), 'skirtshort': (1100, 240, 40)}[nme], [bodyA])
# --- footwear: the foot closed into a last, with a flat sole ---
# eyes
ev_, en, et, eu, ec = [], [], [], [], []
# --- horse ---
R = np.load(W + '/horse_raw.npz'); K = .112
def hmap(V):
    V = V.copy(); x, y, zz = V.T
    legw = sm(-.4, -1.6, y); cx = np.where(x > 0, 1, -1) * np.where(zz > -.3, .86, 1.0); x = np.where(legw > 0, x * .90 * (1 - legw) + (cx * .86 + (x - cx) * .78) * legw, x * .90)
    zz = zz + np.where(zz > -.3, .55, -1.05) * sm(-.6, -5, y) + np.where(zz > -.3, 0, .0)
    y = np.where(y < -.7, -.7 + (y + .7) * 1.10, y)
    # carry the neck and head higher
    for (y0, z0, a, z1, z2) in ((1.6, 2.7, .20, 2.6, 5.0), (2.6, 5.4, .06, 5.2, 6.6)):
        w = sm(z1, z2, zz) * a; dy, dz = y - y0, zz - z0; y, zz = y0 + dy * np.cos(w) + dz * np.sin(w), z0 + dz * np.cos(w) - dy * np.sin(w)
    G = -.7 + (-5.01 + .7) * 1.10
    return np.stack([x * K, (y - G) * K, zz * K - .075], 1)
raw = {i: (R[f'{i}_V'], R[f'{i}_T'], R[f'{i}_U']) for i in range(5)}
def hskin(V0):  # by region, in the model's own space
    x, y, zz = V0.T; o = np.zeros((len(V0), 3)); o[:, 0] = o[:, 1] = 13
    for i in range(len(V0)):
        fr = zz[i] > -.3; left = x[i] > 0
        U_, L_ = (16, 17) if fr and left else (18, 19) if fr else (20, 21) if left else (22, 23)
        kn = -2.55 if fr else -2.35
        if y[i] < (-.5 if fr else 0.3) and (zz[i] > .2 or zz[i] < -.9):
            w = float(sm(-.5, -1.7, y[i]) if fr else sm(.3, -1.5, y[i]))
            lo_ = float(sm(kn + .45, kn - .45, y[i])); o[i] = (U_, L_, lo_) if lo_ > 0 else (13, U_, w)
        elif zz[i] > 2.4 and y[i] > -.2:
            nk = float(sm(2.4, 4.4, zz[i])); hd = float(sm(5.9, 6.8, zz[i] + .25 * (3 - y[i]))); o[i] = (14, 15, hd) if hd > 0 else (13, 14, nk)
    return o
hV0, hT, hU = raw[2]; hV = hmap(hV0); hN = arr(mk(hV, hT))[1]
kh = kdtree.KDTree(len(hV)); [kh.insert(p, i) for i, p in enumerate(hV)]; kh.balance(); HS = hskin(hV0)
HSK = HS
near_h = lambda V: np.array([HSK[kh.find(p)[1]] for p in V])
def split4(V, N, S, T):
    """Each triangle into four (flat): the tack bands are narrower than the horse's own triangles."""
    e = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1); u, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.reshape(-1) + len(V); k = len(T); a, b, c = inv[:k], inv[k:2 * k], inv[2 * k:]
    nN = N[u].mean(1); nN /= np.linalg.norm(nN, axis=1)[:, None]
    return np.concatenate([V, V[u].mean(1)]), np.concatenate([N, nN]), np.concatenate([S, S[u[:, 0]]]), np.concatenate([np.stack(x, 1) for x in ((T[:, 0], a, c), (a, T[:, 1], b), (c, b, T[:, 2]), (a, b, c))])
horse_ = (hV, hN, hT, hU); hV, hN, HS2, hT = split4(hV, hN, HS, hT); hV, hN, HS2, hT = split4(hV, hN, HS2, hT); HS_, HS = HS, HS2
poll, muz = hmap(np.array([[0, 3.7, 6.5], [0, 1.6, 8.0]], float)); hdir = (muz - poll) / np.linalg.norm(muz - poll); hs_ = (hV - poll) @ hdir; HL = float(np.linalg.norm(muz - poll)); isH = np.where((HS[:, 1] == 15) & (HS[:, 2] > .5), 1., -1.)
hx, hy, hz = hV.T; band = lambda c, w: np.minimum(w - abs(hs_ - c * HL), isH)
hup = np.cross([1., 0, 0], hdir); hp = (hV - poll) @ hup; back_ = lambda z0: float(hV[(abs(hz - z0) < .02) & (abs(hx) < .03)][:, 1].max())
for nme, f, q in (('saddlecloth', np.minimum.reduce([.15 - hz, hz + .33, hy - .60]), (1400, 300, 44)), ('saddle', np.minimum.reduce([.095 - hz, hz + .175, hy - .80 - .5 * abs(hz + .04)]), (900, 200, 32)),
                  ('girth', np.minimum.reduce([.03 - abs(hz - .01), .95 - hy]), (300, 80, 0)), ('bridle', np.maximum.reduce([band(.62, .009), band(.16, .008), np.minimum.reduce([.008 - abs(hp - (hp[isH > 0].max() + hp[isH > 0].min()) * .5), hs_ - .1 * HL, .64 * HL - hs_, isH])]), (700, 140, 0)),
                  ('breaststrap', np.minimum.reduce([.014 - abs(hy - .70 - .25 * abs(.26 - hz)), hz - .03, .60 - hz]), (400, 80, 0)), ('caparison', np.minimum.reduce([hy - .47, .5 - hz, np.where(HS[:, 0] >= 16, -.0, 1) + .001]), (3200, 640, 90))):
    v, t, (n, sk_) = clipf(hV, hT, (hN, np.arange(len(hV))[:, None].astype(float)), f)
    print(nme, len(t))
    if len(t): finish(nme, v, n, t, None, near_h, q)
finish('horse', *horse_, near_h, (6200, 1300, 220))
mV, mT, _ = raw[1]; mv = hmap(mV); finish('mane', mv, arr(mk(mv, mT))[1], mT, None, near_h, (2200, 420, 60))
tV, tT, _ = raw[0]; tv = hmap(tV); finish('tail', tv, arr(mk(tv, tT))[1], tT, None, lambda V: np.tile([24., 13., 0.], (len(V), 1)), (1200, 260, 40))
he = np.vstack([hmap(raw[3][0]), hmap(raw[4][0])]); heT = np.vstack([raw[3][1], raw[4][1] + len(raw[3][0])]); finish('horseeyes', he, arr(mk(he, heT))[1], heT, None, lambda V: np.tile([15., 14., 0.], (len(V), 1)), (240, 60, 0))
pv = lambda p: hmap(np.array([p], float))[0].round(3).tolist()
piv = {'horse': pv((0, .8, 0)), 'neck': pv((0, 1.7, 3.0)), 'hhead': pv((0, 3.2, 6.3)), 'lfU': pv((.95, -.6, 1.5)), 'lfL': pv((.95, -2.55, 1.6)), 'lhU': pv((1.0, .6, -2.9)), 'lhL': pv((1.0, -2.35, -2.6)), 'tail': pv((0, 2.2, -4.6))}
# --- write ---
meta = {'eyes': eyes.round(5).tolist(), 'piv': piv, 'torso': sections(), 'back': [back_(-.15), back_(-.04), back_(.07)], 'bit': (poll + hdir * HL * .8).round(4).tolist()}
write(parts, meta)
print('PIV', piv)
