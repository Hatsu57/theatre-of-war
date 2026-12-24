# Turns the simulated garments, the body and the horse into game parts: three levels of detail each,
# with shading normals and contact shadows (ambient occlusion) kept from the full-detail mesh.
# Run: blender -b -P figures_pack.py -- <workdir> <public/data dir> [hands | wear]
import bpy, sys, numpy as np, math, json, base64, io, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import figlib, wearlib as L
from mathutils import Vector, bvhtree, kdtree
W, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
ONLY = [k for k in ('hands', 'wear') if k in sys.argv]  # rebuild only these and put them into the figures.js that is there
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
def lip(v, n, t, s, a, th=.0034):
    """Gives an open edge of cloth or plate its thickness."""
    e = np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); k = np.sort(e, 1); u, inv, c = np.unique(k, axis=0, return_inverse=True, return_counts=True); e = e[c[inv.reshape(-1)] == 1]
    if not len(e): return v, n, t, s, a
    out_ = np.zeros_like(v); d = v[e[:, 1]] - v[e[:, 0]]; o = np.cross(d, n[e[:, 0]] + n[e[:, 1]]); np.add.at(out_, e[:, 0], o); np.add.at(out_, e[:, 1], o)
    ids = np.unique(e); m = np.full(len(v), -1); m[ids] = np.arange(len(ids)); q = out_[ids]; q /= np.linalg.norm(q, axis=1)[:, None] + 1e-12; b = len(v); g = len(ids); mix = n[ids] * .6 + q; mix /= np.linalg.norm(mix, axis=1)[:, None]
    A_, B_ = m[e[:, 0]], m[e[:, 1]]; f = np.vstack([np.stack([b + B_, b + A_, b + g + A_], 1), np.stack([b + B_, b + g + A_, b + g + B_], 1)])
    return np.vstack([v, v[ids], v[ids] - n[ids] * th]), np.vstack([n, mix, q]), np.vstack([t, f]), np.vstack([s, s[ids], s[ids]]), np.concatenate([a, a[ids], a[ids] * .7])
def finish(name, V, N, T, U, sk, lods, blockers=(), VA=None, edge=0):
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
    if lods[2]: lods = (*lods, max(12, int(lods[2] * .4)))
    else: lods = (*lods, 0)
    for q in lods:
        if not q: res.append(None); continue
        o = mk(RV, T, U)  # simplified with the arms held out, so that sleeve and flank never mix
        if len(T) > q: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = q / len(T); m.use_collapse_triangulate = True; ev(o)
        v, nn, t, u = arr(o); near = [kt.find_n(p, 3) for p in v]
        if VA is not None:  # back to the rest pose
            v = v + np.array([sum((V[j] - RV[j]) / (d + 1e-4) for _, j, d in x) / sum(1 / (d + 1e-4) for _, j, d in x) for x in near]); nn = arr(mk(v, t))[1]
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
        if edge and len(res) < 2: v, N2, t, S2, A2 = lip(v, N2, t, S2, A2, edge)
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
def write(parts, meta, old=None):
    """Writes figures.js; old: (parts, bytes) already packed, carried over unless built anew."""
    buf = bytearray(); done = {}
    def put(a):
        while len(buf) % 4: buf.append(0)
        o = len(buf); buf.extend(a.tobytes()); return o
    for n_, ls in (old[0] if old else {}).items():
        if n_ in parts: continue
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
    open(OUT + '/models/figures.js', 'w').write('(window.__TWA=window.__TWA||{})["models/figures"]=' + json.dumps(meta, separators=(',', ':')) + ';')
    print('BYTES', len(buf))
# The hands are modelled open and bent by fifteen finger bones each (codes 32 up: left index, middle, ring, little
# finger and thumb, three joints of each; then the right hand). grips.py solved how they close.
FW, Po = z['FW'], z['Po']
def hands():
    k = np.array([all(hand[i] > .5 or (arm[i] > .5 and P[i, 1] < .53) for i in t) for t in bodyT]); T = bodyT[k]; U = bodyUV[k]; ids, inv = np.unique(T, return_inverse=True); T = inv.reshape(T.shape); V = Po[ids]
    W43 = np.zeros((len(ids), 62)); W43[:, :13] = BW[ids] * (1 - FW[ids].sum(1))[:, None]; W43[:, 32:] = FW[ids]
    # a point keeps the two bones that matter most
    finish('hands', V, arr(mk(V, T))[1], T, U, top2(W43), (3400, 1000, 130))
def sections():
    # clothing cross-sections for belts and straps
    tn, sk_ = np.load(f'{W}/w_tunic.npz')['P'], np.load(f'{W}/skirt.npz')['P']; tor = []
    for y in (.495, .53, .565, .6, .645, .695, .745, .785, .815, .835, .85):
        q = np.vstack([tn, sk_]) if y < .6 else tn; q = q[(abs(q[:, 1] - y) < .008) & (abs(q[:, 0]) < .112)]
        if len(q) > 5: c = (q[:, 2].max() + q[:, 2].min()) / 2; m = q[abs(q[:, 2] - c) < max(.02, .35 * (q[:, 2].max() - q[:, 2].min()))]; tor.append([y, round(float(np.quantile(abs(m[:, 0]), .9)), 4), round(float((q[:, 2].max() - q[:, 2].min()) / 2), 4), round(float(c), 4)])
    return tor
# --- the wardrobe (figures_wear.py, figures_hats.py) ---
def wear():
    def get(n): a = np.load(f'{W}/w_{n}.npz'); V, A, T = a['P'], a['A'], a['F']; return V, arr(mk(A, T))[1], T, A, a['W']
    def dress(name, src, f, lods, bl=(), edge=.0034):
        V, N, T, A, Wt = get(src)
        if f: V, T, (N, A, Wt) = clipf(V, T, (N, A, Wt), f(V, A))
        N = arr(mk(V, T))[1]; finish(name, V, N, T, None, top2(Wt), lods, bl, A, edge)
    sk = [(a['P'], a['F'][:, :3]) for a in (np.load(f'{W}/{n}.npz') for n in ('skirt', 'w_coatskirt'))]; arm_ = lambda A: L.seam(A) > .01
    dress('tunicA', 'tunic', lambda V, A: np.where(arm_(A), V[:, 1] - .70, .05), (4200, 860, 110), sk[:1])
    dress('tunicB', 'tunic', lambda V, A: np.where(arm_(A), .706 - V[:, 1], -.02), (2000, 360, 52))
    dress('coat', 'coat', None, (5600, 1000, 140), sk[:1]); dress('dolama', 'dolama', None, (5600, 1000, 140), sk[1:]); dress('jack', 'jack', None, (6400, 1100, 140), sk[:1]); dress('mail', 'mail', None, (3800, 760, 110), sk[:1])
    dress('cuffs', 'coat', lambda V, A: np.where(arm_(A), .537 - V[:, 1], -.02), (800, 160, 0)); dress('surcoat', 'surcoat', None, (3000, 600, 80), sk[:1])
    dress('cuirass', 'cuirass', None, (2600, 560, 84), (), .0042); dress('brig', 'brig', None, (2600, 560, 84), (), .0042)
    for n, q in (('coatskirt', (3600, 680, 90)), ('coattuck', (3600, 680, 90))):  # with its lining
        V, N, T, _, _ = get(n); m = len(V); finish(n, np.vstack([V, V - N * .0036]), np.vstack([N, -N]), np.vstack([T, T[:, ::-1] + m]), None, skin_skirt, q, [bodyA])
    dress('sash', 'sash', None, (2400, 460, 64), (), 0)
    for n, q in (('bork', (2600, 460, 72)), ('sarik', (2600, 440, 60)), ('sarikcap', (400, 90, 16)), ('kavuk', (3200, 520, 72)), ('kavukcap', (700, 140, 24)), ('migfer', (3600, 560, 72)), ('chichak', (2400, 420, 60)), ('aventail', (2000, 400, 56))): dress(n, n, None, q, (), .0025 if n in ('aventail',) else 0)
    dress('platearms', 'platearms', None, (4400, 760, 84), (), .0036); dress('platelegs', 'platelegs', None, (4200, 720, 84), (), .0036)
    footwear(); standing(); whiskers()
def boot(name, y1, off, lods, slouch=0, point=.0):
    """The foot closed into a last: a flat sole with its welt, the toe drawn to a point, leather creasing at the ankle."""
    v, n, t, u, ids = sub(lambda i: leg[i] > .5 and P[i, 1] < y1 + .02, 0); v = v + n * np.interp(v[:, 1], [0, .05, y1], [.0050, .0060, off])[:, None]
    vv, nn, tt = weld_remesh(v, t, .0040, 9); c = np.where(vv[:, 0] > 0, 1, -1) * abs(vv[vv[:, 1] < .04, 0]).mean(); k = sm(.055, .125, vv[:, 2]) * sm(.07, .03, vv[:, 1])
    vv[:, 0] = c + (vv[:, 0] - c) * (1 - point * k); vv[:, 2] += point * .035 * k ** 2
    h = np.stack([nn[:, 0], nn[:, 0] * 0, nn[:, 2]], 1); h /= np.linalg.norm(h, axis=1)[:, None] + 1e-6; vv += h * (.0024 * np.exp(-((vv[:, 1] - .005) / .005) ** 2))[:, None]; vv[:, 1] = np.where(vv[:, 1] < .0045, np.minimum(vv[:, 1], 0) * 0, vv[:, 1])
    if slouch: vv += nn * (slouch * (np.sin(vv[:, 1] * 210 + 2.2 * np.sin(np.arctan2(vv[:, 0] - c, vv[:, 2]) * 1.0) + np.sin(vv[:, 0] * 90)) * .0016 * sm(.045, .07, vv[:, 1]) * sm(.155, .09, vv[:, 1])))[:, None]
    vv, tt, _ = clipf(vv, tt, (), y1 - vv[:, 1]); o = mk(vv, tt); vv, nn, tt, _ = arr(o); finish(name, vv, nn, tt, None, skin_near, lods, [(x[0], x[2]) for x in (load('skirt'),)], None, .0034)
def footwear():
    boot('shoe', .062, .008, (1500, 240, 40), 0, .22); boot('ankleboot', .112, .009, (1900, 300, 44), .8, .22); boot('highboot', .255, .012, (2400, 380, 56), .9, .18)
def standing():
    """The standing collar, from the coat's own neckline to under the jaw."""
    v, n, t, u, ids = sub(lambda i: .80 < P[i, 1] < .915 and arm[i] < .2, .0072); v, t, (n,) = clipf(v, t, (n,), np.minimum(np.minimum(v[:, 1] - (.853 - .42 * v[:, 2]), .883 - .36 * v[:, 2] - v[:, 1]), .056 - abs(v[:, 0])))
    finish('collar', v, arr(mk(v, t))[1], t, None, skin_near, (900, 180, 24), (), None, .0032)
def whiskers(th=.0085):
    """The full beard: the jaw is subdivided and laid back on the true skin, cut cleanly along the beard's edge and combed downwards."""
    def f(p):
        x, y, zz = np.abs(p[:, 0]), p[:, 1], p[:, 2]; up = np.interp(x, [0, .009, .020, .027, .034, .041, .046], [.8860, .8868, .8945, .9000, .9050, .9160, .9330])
        m = np.minimum.reduce([up - y, y - (.843 + .012 * sm(.055, .025, zz)), (zz - (.0245 - .35 * np.clip(y - .90, 0, .04))) * .9]); lip_ = np.hypot(x / .0175, (y - .8915) / .0052) - 1; return np.minimum(m, lip_ * .006)
    v, n, t, u, ids = sub(lambda i: head[i] > .25 and .83 < P[i, 1] < .945 and P[i, 2] > .012 and arm[i] < .1)
    o = mk(v, t); m = o.modifiers.new('s', 'SUBSURF'); m.levels = 3; ev(o); v, _, t, _ = arr(o); face = bvhtree.BVHTree.FromPolygons(P.tolist(), bodyT.tolist())
    v = np.array([face.find_nearest(Vector(p))[0][:] for p in v]); o = mk(v, t); m = o.modifiers.new('s', 'SMOOTH'); m.iterations = 5; ev(o); n = arr(o)[1]
    v, t, (n,) = clipf(v, t, (n,), f(v)); d = f(v); k = np.sqrt(np.clip(d / .0105, 0, 1)); a = np.arctan2(v[:, 0], v[:, 2] - .02)
    locks = 1 + k * (.13 * np.sin(a * 34 + 1.8 * np.sin(v[:, 1] * 190 + a * 5)) + .09 * np.sin(a * 71 + 2.5 * np.sin(v[:, 1] * 130)))
    long_ = np.exp(-((v[:, 1] - .862) / .012) ** 2) * sm(.035, .065, v[:, 2])  # fuller on the chin
    v = v + (n * (k * locks * th * (1 + .5 * long_))[:, None]) + np.stack([v[:, 0] * 0, -k * long_ * .010, v[:, 0] * 0], 1) - n * .0008
    finish('beard', v, arr(mk(v, t))[1], t, None, skin_near, (1800, 300, 30))
if not ONLY or 'hands' in ONLY: hands()
if not ONLY or 'wear' in ONLY: wear()
if ONLY:
    t_ = open(OUT + '/models/figures.js').read(); m_ = json.loads(t_[t_.index('=', t_.index(']')) + 1:].rstrip().rstrip(';')); meta = {k: v for k, v in m_.items() if k not in ('parts', 'bin')}
    if 'wear' in ONLY: meta['torso'] = sections()
    write(parts, meta, (m_['parts'], base64.b64decode(m_['bin']))); sys.exit(0)
skirt, skl, sks = load('skirt'), load('skirtlong'), load('skirtshort')
Bl = lambda *a: [(x[0], x[2]) for x in a]; body_ = (P, bodyT)
# --- skin ---
v, n, t, u, ids = sub(lambda i: head[i] > .02 and P[i, 1] > .815 and arm[i] < .3)
finish('head', v, n, t, u, skin_near, (4200, 800, 110))
v, n, t, u, ids = sub(lambda i: arm[i] > .5 and hand[i] < .98 and P[i, 1] < .76); finish('arms', v, n, t, u, skin_near, (1000, 260, 48))
v, n, t, u, ids = sub(lambda i: leg[i] > .5 and .05 < P[i, 1] < .50); finish('legs', v, n, t, u, skin_near, (1400, 320, 60), Bl(skirt))
v, n, t, u, ids = sub(lambda i: leg[i] > .5 and P[i, 1] <= .07); finish('feet', v, n, t, u, skin_near, (1000, 160, 24))
# --- hair and beard: shells grown from the scalp and jaw, tapering into the skin at their edges ---
def shell(sel, th, lods, name, smooth=3):
    k = [i for i in bi if head[i] > .3 and P[i, 1] > .83]; w = np.zeros(len(P)); w[k] = [sel(P[i]) for i in k]
    v, n, t, u, ids = sub(lambda i: w[i] > .02); ww = w[ids]; o = mk(v, t); m = o.modifiers.new('s', 'SMOOTH'); m.iterations = smooth; ev(o); vv, nn, tt, _ = arr(o); tufts = 1 + .10 * np.sin(v[:, 0] * 420 + v[:, 1] * 260) * np.sin(v[:, 2] * 380)
    vv = v * .35 + vv * .65 + n * (ww * th * tufts - .0012)[:, None]; o2 = mk(vv, t); vv, nn, tt, _ = arr(o2); finish(name, vv, nn, tt, None, skin_near, lods)
def scalp(p):
    x, y, zz = abs(p[0]), p[1], p[2]
    line = .975 if zz > .06 else np.interp(zz, [-.03, .0, .025, .045, .06], [.868, .882, .925, .94, .965])
    return float(sm(line - .004, line + .014, y)) if not (x > .044 and y < .95 and zz > -.002 and zz < .03) else 0.
shell(scalp, .0065, (1300, 260, 40), 'hair')
def tache(x, y):
    """Signed distance to the moustache's edge (inside: positive) and its half height there: parted under the nose, tapering past the corners of the mouth."""
    x = np.abs(x); c = np.interp(x, [0, .006, .014, .020, .027], [.9012, .9018, .9004, .8984, .8962]); h = np.interp(x, [0, .003, .009, .016, .022, .0268], [.0022, .0038, .0043, .0036, .0021, .0002])
    return h - np.abs(y - c), h, y - c
def moustache(th=.0040):
    # the face is far too coarse to model it on: the upper lip is subdivided first and laid back on the true skin
    v, n, t, u, ids = sub(lambda i: head[i] > .3 and abs(P[i, 0]) < .042 and .875 < P[i, 1] < .925 and P[i, 2] > .045)
    o = mk(v, t); m = o.modifiers.new('s', 'SUBSURF'); m.levels = 3; ev(o); v, _, t, _ = arr(o); face = bvhtree.BVHTree.FromPolygons(P.tolist(), bodyT.tolist())
    v = np.array([face.find_nearest(Vector(p))[0][:] for p in v]); o = mk(v, t); m = o.modifiers.new('s', 'SMOOTH'); m.iterations = 4; ev(o); n = arr(o)[1]
    f, h, d = tache(v[:, 0], v[:, 1]); v, t, (n,) = clipf(v, t, (n,), np.where(n[:, 2] > -.2, f, -1.)); f, h, d = tache(v[:, 0], v[:, 1])
    k = np.sqrt(np.clip(f / np.maximum(h, 1e-5), 0, 1)); comb = 1 + .22 * np.sin(d / np.maximum(h, 1e-5) * 7.5 + np.abs(v[:, 0]) * 150) * k  # strands combed outwards
    v = v + n * (k * comb * th * np.interp(np.abs(v[:, 0]), [0, .004, .012, .027], [.55, 1, 1, .3]) - .0007)[:, None]
    finish('moustache', v, arr(mk(v, t))[1], t, None, skin_near, (900, 200, 40))
moustache()
# --- cloth ---
for nme, s_ in (('skirt', skirt), ('skirtlong', skl), ('skirtshort', sks)):
    finish(nme, *s_[:3], None, skin_skirt, {'skirt': (2200, 420, 64), 'skirtlong': (2800, 520, 72), 'skirtshort': (1100, 240, 40)}[nme], [bodyA])
for nme, q in (('hose', (2000, 420, 64)), ('trousers', (3000, 560, 80)), ('salvar', (2800, 520, 76))): finish(nme, *load(nme)[:3], None, skin_leg, q, Bl(skirt))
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
