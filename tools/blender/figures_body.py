# Builds the soldier body in Blender: a MakeHuman (CC0) man, re-posed into the game skeleton's rest
# pose (soldierRig.js: units of a man's height, +y up, +z forward, own left = +x) with closed hands.
# Run: blender -b -P figures_body.py -- <outdir>
import bpy, sys, numpy as np, math, json, os
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
out = sys.argv[sys.argv.index('--') + 1]; os.makedirs(out, exist_ok=True)
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete()
d = TargetService.get_default_macro_info_dict()
d.update(gender=1.0, age=0.56, muscle=0.66, weight=0.47, proportions=0.62, height=0.55)
d['race'] = dict(asian=0.08, caucasian=0.84, african=0.08)
h = HumanService.create_human(macro_detail_dict=d)
rig = HumanService.add_builtin_rig(h, 'game_engine')
dg = bpy.context.evaluated_depsgraph_get()
for m in h.modifiers: m.show_viewport = m.type != 'MASK' and m.type != 'ARMATURE'
dg = bpy.context.evaluated_depsgraph_get(); me = h.evaluated_get(dg).to_mesh()
V = np.array([v.co for v in me.vertices]); g = {x.index: x.name for x in h.vertex_groups}; bones = {b.name: b for b in rig.data.bones}
bodyg = h.vertex_groups['body'].index
isbody = np.zeros(len(V), bool); W = {b: np.zeros(len(V)) for b in bones}
eyeV = {'l': [], 'r': []}
for i, v in enumerate(h.data.vertices):
    for e in v.groups:
        n = g[e.group]
        if n in W: W[n][i] = e.weight
        if e.group == bodyg and e.weight > 0.5: isbody[i] = True
        if n == 'helper-l-eye': eyeV['l'].append(i)
        if n == 'helper-r-eye': eyeV['r'].append(i)
top = V[isbody][:, 2].max(); bot = V[isbody][:, 2].min(); H = top - bot
conv = lambda p: np.stack([p[..., 0], p[..., 2] - bot, -p[..., 1]], -1) / H
P = conv(V); J = {b: (conv(np.array(x.head_local)), conv(np.array(x.tail_local))) for b, x in bones.items()}
hd = J['neck_01'][0]; hip = J['thigh_l'][0]
# torso: heights matched to the skeleton (hips 0.53, neck 0.848, crown 1), depth centred on the spine
ys = [0, hip[1], hd[1], 1.0]; yt = [0, 0.53, 0.848, 1.0]
zoff = -hd[2] + 0.004
def torso(p):
    q = p.copy(); q[:, 1] = np.interp(p[:, 1], ys, yt); q[:, 2] += zoff; return q
def rot(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def seg(p, h0, t0, h1, t1, wide=1.0):
    d0 = t0 - h0; L0 = np.linalg.norm(d0); d0 = d0 / L0; k = np.linalg.norm(t1 - h1) / L0; R = rot(d0, t1 - h1)
    r = p - h0; ax = r @ d0; r = r + np.outer(ax * (k - 1), d0) + (r - np.outer(ax, d0)) * (wide - 1); return r @ R.T + h1
Q = np.zeros_like(P); T = np.zeros(len(P))
def acc(names, q):
    global Q, T
    w = sum(W[n] for n in names); Q += q * w[:, None]; T += w
acc(['Root', 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r'], torso(P))
acc(['neck_01', 'head'], torso(P))
PV = {'arm': [.118, .818, 0], 'el': [.13, .632, -.004], 'wr': [.135, .472, 0], 'th': [.055, .53, 0], 'kn': [.058, .287, .006], 'an': [.0605, .042, -.004]}
ax = lambda v, s: np.array([v[0] * s, v[1], v[2]])
def rodr(a, t):
    a = a / np.linalg.norm(a); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3) + math.sin(t) * K + (1 - math.cos(t)) * K @ K
OPEN, FJ = {}, {}  # the hand before it closes, and its finger joints: for the skeleton with fingers (figures_hands.py)
for sd, s in (('l', 1), ('r', -1)):
    j = lambda n, k=0: J[f'{n}_{sd}'][k]
    acc([f'upperarm_{sd}'], seg(P, j('upperarm'), j('lowerarm'), ax([.112, .796, 0], s), ax(PV['el'], s)))
    acc([f'thigh_{sd}'], seg(P, j('thigh'), j('calf'), ax(PV['th'], s), ax(PV['kn'], s)))
    acc([f'calf_{sd}'], seg(P, j('calf'), j('foot'), ax(PV['kn'], s), ax(PV['an'], s)))
    f0 = j('foot'); d = J[f'ball_{sd}'][1] - f0; a = math.atan2(d[0], d[2]) - s * 0.12; R = rodr(np.array([0, 1, 0]), -a)
    acc([f'foot_{sd}', f'ball_{sd}'], (P - f0) @ R.T + ax(PV['an'], s) + [0, f0[1] - PV['an'][1], 0])
    # hand: fingers down, thumb side forward, palm to the thigh, then curled round a shaft
    wr = j('hand'); dn = j('middle_01') - wr; fw = j('index_01') - j('pinky_01')
    e2 = dn / np.linalg.norm(dn); e3 = fw - (fw @ e2) * e2; e3 /= np.linalg.norm(e3); E = np.stack([np.cross(e2, e3), e2, e3], 1)
    F = np.stack([np.cross([0, -1, 0], [0, 0, 1]), [0, -1, 0], [0, 0, 1]], 1).astype(float); R = F @ np.linalg.inv(E)
    off = ax(PV['wr'], s) + np.array([s * 0.013, 0.013, 0.0])
    m = lambda p: (p - wr) @ R.T + off
    # The forearm turns along with the hand, as the two bones of a real one do: nothing at the elbow, all of it at the
    # wrist (turned at the wrist alone, the skin there would be wrung like a wet cloth); and it runs out to where the hand begins.
    el, wt = ax(PV['el'], s), ax(PV['wr'], s); q = seg(P, j('lowerarm'), wr, el, wt); Lf = np.linalg.norm(wt - el); a = (wt - el) / Lf; D = R @ rot(wr - j('lowerarm'), wt - el).T
    w4 = math.sqrt(max(1e-9, 1 + np.trace(D))) / 2; tw = 2 * math.atan2(np.array([D[2, 1] - D[1, 2], D[0, 2] - D[2, 0], D[1, 0] - D[0, 1]]) @ a / (4 * w4), w4)
    r = q - el; t = np.clip(r @ a / Lf, 0, 1); al = tw * (lambda x: x * x * (3 - 2 * x))(np.clip((t - .12) / .80, 0, 1)); rp = r - np.outer(r @ a, a)
    q = el + np.outer(r @ a, a) + rp * np.cos(al)[:, None] + np.cross(a, rp) * np.sin(al)[:, None] + (off - wt) * (lambda x: x * x * (3 - 2 * x))(np.clip((t - .15) / .80, 0, 1))[:, None]
    print('forearm', sd, 'turned by', round(math.degrees(tw)), 'degrees'); acc([f'lowerarm_{sd}'], q)
    acc([f'hand_{sd}'], m(P)); OPEN[sd] = m(P); FJ[sd] = {}
    for fn, an in (('index', (72, 92, 50)), ('middle', (76, 94, 52)), ('ring', (80, 94, 52)), ('pinky', (84, 92, 50)), ('thumb', (48, 22, 30))):
        q = m(P); jt = [m(j(f'{fn}_0{k}')[None])[0] for k in (1, 2, 3)] ; FJ[sd][fn] = [*[x.tolist() for x in jt], m(j(f'{fn}_03', 1)[None])[0].tolist()]; A = np.eye(3); B = np.zeros(3)
        for k in range(3):
            c = A @ jt[k] + B; axis = np.array([0, 0, -1.0 * s])
            if fn == 'thumb':
                axis = [np.array([-0.35, 0, 1.0 * s]), np.array([-0.2, 0, 1.0 * s]), np.array([0, 0, 1.0 * s])][k]
            r = rodr(axis, math.radians(an[k]))
            if fn == 'thumb' and k < 2: r = r @ rodr(np.array([1., 0, 0]), math.radians((38, 16)[k]))  # laid across the fingers, not pointing ahead
            A = r @ A; B = r @ (B - c) + c
            acc([f'{fn}_0{k+1}_{sd}'], q @ A.T + B)
T[T == 0] = 1; Q /= T[:, None]
FN = ['index', 'middle', 'ring', 'pinky', 'thumb']
FW = np.stack([W[f'{f}_0{k}_{sd}'] for sd in 'lr' for f in FN for k in (1, 2, 3)], 1)
hw = np.stack([sum(W[b] for b in bones if b.endswith('_' + sd) and any(b.startswith(x) for x in ['hand'] + FN)) for sd in 'lr'], 1)
Qo = Q.copy()
low = Q[isbody][:, 1].min(); Q[:, 1] -= low
for k, sd in enumerate('lr'):  # every hand point back where the open hand has it; the wrist blends as it did
    f = FW[:, k * 15:k * 15 + 15].sum(1) / np.maximum(T, 1e-9); o = OPEN[sd] - [0, low, 0]; w = f > 1e-4
    Qo[w] = Q[w] * 0 + o[w]
    for fn in FN: FJ[sd][fn] = [[p[0], p[1] - low, p[2]] for p in FJ[sd][fn]]
Qo[:, 1] -= np.where(FW.sum(1) / np.maximum(T, 1e-9) > 1e-4, 0, low)
# bones of the game skeleton
names = ['pelvis', 'chest', 'head', 'armL', 'foreL', 'armR', 'foreR', 'thighL', 'shinL', 'thighR', 'shinR', 'handL', 'handR']
grp = [['Root', 'pelvis', 'spine_01'], ['spine_02', 'spine_03', 'clavicle_l', 'clavicle_r'], ['head', 'neck_01']]
for sd in 'lr': grp += [[f'upperarm_{sd}'], [f'lowerarm_{sd}']]
for sd in 'lr': grp += [[f'thigh_{sd}'], [f'calf_{sd}', f'foot_{sd}', f'ball_{sd}']]
for sd in 'lr': grp += [[b for b in bones if b.endswith('_' + sd) and any(b.startswith(x) for x in ('hand', 'index', 'middle', 'ring', 'pinky', 'thumb'))]]
BW = np.stack([sum(W[b] for b in x) for x in grp], 1); BW /= np.maximum(BW.sum(1, keepdims=True), 1e-9)
F, UV, FM = [], [], []
uv = h.data.uv_layers[0].data
for p in h.data.polygons:
    if all(isbody[v] for v in p.vertices): F.append(list(p.vertices) + [-1] * (4 - len(p.vertices))); UV.append([uv[l].uv[:] for l in p.loop_indices] + [(0, 0)] * (4 - len(p.vertices)))
eyes = []
for sd in 'lr':
    e = Q[eyeV[sd]]; c = (e.max(0) + e.min(0)) / 2; eyes.append([*c, float((e.max(0) - e.min(0)).max() / 2)])
np.savez(out + '/body.npz', P=Q, F=np.array(F), UV=np.array(UV), BW=BW, eyes=np.array(eyes), isbody=isbody, Po=Qo, FW=FW / np.maximum(T, 1e-9)[:, None], hw=hw / np.maximum(T, 1e-9)[:, None])
json.dump(FJ, open(out + '/fingers.json', 'w'))
print('EYES', eyes, 'faces', len(F), 'H', H)
q = Q[isbody]; print('crown', q[:, 1].max(), 'face z', q[q[:, 1] > .87][:, 2].max(), 'head x', np.abs(q[q[:, 1] > .9][:, 0]).max(), 'headz', q[q[:, 1] > .9][:, 2].min())
