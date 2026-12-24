# Drapes one garment over the body with Blender's cloth solver and saves it in rig space.
# Run: blender -b -P figures_cloth.py -- <outdir> <garment>
import bpy, sys, os, numpy as np, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import figlib
from mathutils import Vector, bvhtree
out, name = sys.argv[sys.argv.index('--') + 1:][:2]
S = 1.75
z = np.load(out + '/body.npz'); P = z['P']; F = z['F']; BW = z['BW']; P0 = P; P, KD = figlib.setup(P0, BW, z['isbody'])
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
B = lambda p: (p[0] * S, -p[2] * S, p[1] * S)
def mesh(n, v, f):
    me = bpy.data.meshes.new(n); me.from_pydata([B(p) for p in v], [], f); o = bpy.data.objects.new(n, me); sc.collection.objects.link(o); return o
fl = [[i for i in f if i >= 0] for f in F.tolist()]
body = mesh('body', P, fl)
arm = BW[:, [3, 4, 5, 6, 11, 12]].sum(1); hand = BW[:, 11] + BW[:, 12]; leg = BW[:, 7:11].sum(1); head = BW[:, 2]
G = {
  # region of the body copied, outward offset, voxel, growth of the cloth, frames
  'tunic':   dict(sel=lambda i: head[i] < .5 and P0[i, 1] > .44 and hand[i] < .5 and leg[i] < .95, off=.012, grow=.10, sleeve=1.05, hem=.50, cut=.485, fr=45, stiff=6),
  'coat':    dict(sel=lambda i: head[i] < .5 and P0[i, 1] > .44 and hand[i] < .5 and leg[i] < .95, off=.011, grow=.045, sleeve=1.02, hem=.50, cut=.485, fr=35, stiff=25),
  'hose':    dict(sel=lambda i: P0[i, 1] < .60 and P0[i, 1] > .05 and arm[i] < .4, off=.004, grow=.03, fr=25, stiff=12),
  'trousers':dict(sel=lambda i: P0[i, 1] < .60 and P0[i, 1] > .05 and arm[i] < .4, off=.013, grow=.12, fr=45, stiff=6),
  'salvar':  dict(sel=lambda i: P0[i, 1] < .60 and P0[i, 1] > .10 and arm[i] < .4, off=.034, grow=.16, fr=50, stiff=3),
}
SK = {  # skirts: hem height, flare, number of folds, waist height
  'skirt':     dict(hem=.33, fl=.075, folds=11, amp=.013, open=0),
  'skirtlong': dict(hem=.135, fl=.085, folds=12, amp=.014, open=1),
  'skirtshort':dict(hem=.46, fl=.035, folds=9, amp=.007, open=0),
}
def settle(o, fr, stiff, grow, pin, selfc=True):
    bpy.context.view_layer.objects.active = body
    c = body.modifiers.new('c', 'COLLISION'); body.collision.thickness_outer = .006; body.collision.cloth_friction = 12
    m = o.modifiers.new('cl', 'CLOTH'); st = m.settings; st.quality = 4; st.mass = .35
    st.tension_stiffness = st.compression_stiffness = 14; st.shear_stiffness = 6; st.bending_stiffness = stiff * .15
    st.tension_damping = st.compression_damping = 12; st.shear_damping = 8; st.air_damping = 3
    st.shrink_min = -grow; st.vertex_group_mass = pin; st.pin_stiffness = 1
    cs = m.collision_settings; cs.collision_quality = 2; cs.distance_min = .005; cs.use_self_collision = selfc; cs.self_distance_min = .004
    m.point_cache.frame_start = 1; m.point_cache.frame_end = fr
    for f in range(1, fr + 1): sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me
def smooth(o, n, f=.5):
    m = o.modifiers.new('s', 'SMOOTH'); m.iterations = n; m.factor = f
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me
def bake_mod(o):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me
if name in G:
    g = G[name]
    # The region as a closed volume, thickened, remeshed evenly, then opened at neck, cuffs and hem.
    N = np.zeros_like(P); me = body.data
    for i, v in enumerate(me.vertices): N[i] = (v.normal.x, v.normal.z, -v.normal.y)
    legs = name in ('hose', 'trousers', 'salvar')
    Q = P + N * g['off']
    if name == 'salvar':
        k = np.clip((P[:, 1] - .10) / .08, 0, 1) * np.clip((.6 - P[:, 1]) / .06, 0, 1); Q = P + N * (.006 + (g['off'] - .006) * k)[:, None]
    ff = [f for f in fl if all(g['sel'](i) for i in f)]
    o = mesh('g', Q, ff)
    import bmesh
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = .0125; bake_mod(o); smooth(o, 6)
    bm = bmesh.new(); bm.from_mesh(o.data); kill = []; bm.faces.ensure_lookup_table()
    C = np.array([f.calc_center_median() for f in bm.faces]) / S; C, CW = figlib.back(np.stack([C[:, 0], C[:, 2], -C[:, 1]], 1), KD, BW); armC = CW[:, [3, 4, 5, 6, 11, 12]].sum(1)
    for f in bm.faces:
        x, y, zz = C[f.index]
        if legs:
            if y > .592 or y < {'hose': .06, 'trousers': .062, 'salvar': .112}[name]: kill.append(f)
        else:
            sl = armC[f.index] > .5
            if (abs(x) < .06 and y > .853) or (sl and y < .487) or (not sl and y < g['cut']) : kill.append(f)
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    # keep the largest pieces
    bm.to_mesh(o.data); bm.free()
    vg = o.vertex_groups.new(name='pin')
    VR, VW = figlib.back(np.array([(v.co.x / S, v.co.z / S, -v.co.y / S) for v in o.data.vertices]), KD, BW); armV = VW[:, [3, 4, 5, 6, 11, 12]].sum(1)
    for v in o.data.vertices:
        x, y, zz = VR[v.index]; w = 0
        if legs: w = max(np.clip((y - .565) / .02, 0, 1), np.clip((.075 - y) / .01, 0, 1) if name != 'salvar' else np.clip((.13 - y) / .012, 0, 1))
        else:
            sl = armV[v.index] > .5
            w = max(np.clip((y - .835) / .012, 0, 1), np.clip((.50 - y) / .012, 0, 1) if sl else np.clip(1 - abs(y - .60) / .012, 0, 1) if armV[v.index] < .3 else 0)
        if w > 0: vg.add([v.index], float(w), 'REPLACE')
    if name in ('tunic', 'coat'):  # belted at the waist: draw the pinned ring in
        for v in o.data.vertices:
            x, y, zz = VR[v.index]
            if armV[v.index] < .3:
                k = math.exp(-((y - .60) / .014) ** 2) * (.055 if name == 'tunic' else .02); v.co.x *= 1 - k; v.co.y *= 1 - k
    settle(o, g['fr'], g['stiff'], g['grow'], 'pin', name in ('tunic', 'salvar'))
    smooth(o, 1, .4)
else:
    k = SK[name]; n = 132; rows = int((.605 - k['hem']) / .0085)
    # waist ring measured on the body, then flared with irregular folds
    ring = []
    q = P[(abs(P[:, 1] - .60) < .012) & (arm < .3)]; ang = np.arctan2(q[:, 0], q[:, 2]); rad = np.hypot(q[:, 0], q[:, 2])
    hq = P[(abs(P[:, 1] - .50) < .02) & (arm < .3)]; ha = np.arctan2(hq[:, 0], hq[:, 2]); hr = np.hypot(hq[:, 0], hq[:, 2])
    env = lambda a, A, R: max(R[np.abs((A - a + math.pi) % (2 * math.pi) - math.pi) < .22].max(initial=.05), .05)
    v, f = [], []; op = k['open']; rng = np.random.default_rng(5); ph = rng.uniform(0, 6.28, 4)
    cols = n + (1 if op else 0)
    for r in range(rows + 1):
        t = r / rows; y = .605 + (k['hem'] - .605) * t
        for j in range(cols):
            a = 2 * math.pi * j / n + (0 if not op else 0); base = env(a, ang, rad) + .010; hipr = max(env(a, ha, hr) + .012, base)
            u = min(1, (.605 - y) / .10); rr = base + (hipr - base) * u + k['fl'] * t ** 1.1
            fold = math.sin(a * k['folds'] + ph[0] + .9 * math.sin(a * 2 + ph[1])) * .65 + math.sin(a * (k['folds'] * 1.7) + ph[2]) * .35
            rr += k['amp'] * fold * min(1, t * 1.4)
            over = .012 * (1 - j / 8) if op and j < 8 else 0
            if op: a2 = a - .10 + (.20 * j / n)
            else: a2 = a
            v.append((math.sin(a2) * (rr + over), y, math.cos(a2) * (rr + over)))
    for r in range(rows):
        for j in range(n):
            a_, b_ = r * cols + j, r * cols + ((j + 1) if op else (j + 1) % n); f.append([a_, b_, b_ + cols, a_ + cols][::-1])
    o = mesh('g', v, f); vg = o.vertex_groups.new(name='pin'); vg.add(list(range(cols * 2)), 1.0, 'REPLACE')
    settle(o, 40, 5, .02, 'pin', False)
    smooth(o, 1, .3)
me = o.data; me.calc_loop_triangles()
V = np.array([(v.co.x / S, v.co.z / S, -v.co.y / S) for v in me.vertices]); Nn = np.array([(v.normal.x, v.normal.z, -v.normal.y) for v in me.vertices]); T = np.array([t.vertices[:] for t in me.loop_triangles])
A = V; V, VW = figlib.back(A, KD, BW) if name in ('tunic', 'coat') else (V, np.zeros((len(V), 13)))
np.savez(f'{out}/{name}.npz', P=V, A=A, W=VW, N=Nn, F=np.hstack([T, -np.ones((len(T), 1), int)]))
print('DONE', name, len(V), len(T), V.min(0), V.max(0))
