# Tailors the soldiers' garments: a pattern grown from the body, sewn closed, cut square at neck, cuffs and hem,
# and draped with Blender's cloth solver. Run: blender -b -P figures_wear.py -- <workdir> <garment> [picture.png]
import bpy, bmesh, sys, os, numpy as np, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import figlib, wearlib as L
from mathutils import Vector
from wearlib import S, ss
argv = sys.argv[sys.argv.index('--') + 1:]; out, name = argv[:2]
z = np.load(out + '/body.npz'); P0, F, BW, isb = z['P'], z['F'], z['BW'], z['isbody']; P, KD = figlib.setup(P0, BW, isb)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
to = lambda p: np.stack([p[:, 0] * S, -p[:, 2] * S, p[:, 1] * S], 1); fr = lambda v: np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1) / S
def mesh(n, v, f):
    me = bpy.data.meshes.new(n); me.from_pydata(to(np.asarray(v, float)).tolist(), [], [list(map(int, x)) for x in f]); o = bpy.data.objects.new(n, me); sc.collection.objects.link(o); return o
def pts(o): v = np.zeros(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', v); return fr(v.reshape(-1, 3))
def nrm(o): v = np.zeros(len(o.data.vertices) * 3); o.data.vertices.foreach_get('normal', v); v = v.reshape(-1, 3); return np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
def setp(o, p): o.data.vertices.foreach_set('co', to(p).reshape(-1)); o.data.update()
def bake(o): dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me
def mod(o, t, **k):
    m = o.modifiers.new('m', t)
    for a, b in k.items(): setattr(m, a, b)
    bake(o)
fl = [[i for i in f if i >= 0] for f in F.tolist() if isb[f[0]]]; body = mesh('body', P, fl); N = nrm(body)
arm = BW[:, [3, 4, 5, 6, 11, 12]].sum(1); hand = BW[:, 11] + BW[:, 12]; leg = BW[:, 7:11].sum(1); head = BW[:, 2]
def pattern(sel, off, vox, it):
    """The chosen part of the body, thickened by off (one figure for each point), closed and stretched smooth: cloth spans the hollows."""
    o = mesh('g', P + N * np.broadcast_to(off, len(P))[:, None], [f for f in fl if all(sel[i] for i in f)])
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    mod(o, 'REMESH', mode='VOXEL', voxel_size=vox); mod(o, 'SMOOTH', iterations=it, factor=.5); return o
def trim(o, f):
    """Keeps f > 0, cutting the triangles themselves, so that the edge is a clean line."""
    A = pts(o); me = o.data; me.calc_loop_triangles(); T = np.array([t.vertices[:] for t in me.loop_triangles]); V, d = list(A), list(f(A)); cut, res = {}, []
    # points almost on the line are moved onto it: no slivers
    def mid(a, b):
        k = (min(a, b), max(a, b))
        if k not in cut: t = d[a] / (d[a] - d[b]); cut[k] = len(V); V.append(V[a] + t * (V[b] - V[a]))
        return cut[k]
    for t in T.tolist():
        s = [d[i] > 0 for i in t]; c = sum(s)
        if c == 3: res.append(t)
        elif c == 1: i = s.index(True); a, b, e = t[i], t[i - 2], t[i - 1]; res.append([a, mid(a, b), mid(a, e)])
        elif c == 2: i = s.index(False); e, a, b = t[i], t[i - 2], t[i - 1]; x, y = mid(e, a), mid(e, b); res += [[x, a, b], [x, b, y]]
    ids, inv = np.unique(np.array(res), return_inverse=True); g = mesh('g', np.array(V)[ids], inv.reshape(-1, 3)); bpy.data.objects.remove(o)
    bm = bmesh.new(); bm.from_mesh(g.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0025); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(g.data); bm.free(); return g
def edge_dist(o): return None
def drape(o, pin, frames, grow=.0, bend=8., tension=20., gap=.004, selfc=True, gravity=1., press=0.):
    """grow: one figure for each point (the cloth is that much longer than the pattern)."""
    bpy.context.view_layer.objects.active = body
    if not any(m.type == 'COLLISION' for m in body.modifiers): body.modifiers.new('c', 'COLLISION')
    body.collision.thickness_outer = gap; body.collision.cloth_friction = 6
    vp = o.vertex_groups.new(name='pin'); vg = o.vertex_groups.new(name='grow'); g = np.broadcast_to(grow, len(pin)); top = max(float(g.max()), 1e-6)
    for i, w in enumerate(pin):
        if w > 0: vp.add([i], float(w), 'REPLACE')
        if g[i] > 0: vg.add([i], float(g[i] / top), 'REPLACE')
    m = o.modifiers.new('cl', 'CLOTH'); st = m.settings; st.quality = 7; st.mass = .3; st.effector_weights.gravity = gravity
    st.tension_stiffness = st.compression_stiffness = tension; st.shear_stiffness = tension * .4; st.bending_stiffness = bend; st.tension_damping = st.compression_damping = 10; st.shear_damping = 8; st.bending_damping = 2; st.air_damping = 2
    st.vertex_group_mass = 'pin'; st.pin_stiffness = 1; st.shrink_min = 0; st.shrink_max = -top; st.vertex_group_shrink = 'grow'
    if press: st.use_pressure = True; st.uniform_pressure_force = press
    c = m.collision_settings; c.collision_quality = 3; c.distance_min = gap; c.use_self_collision = selfc; c.self_distance_min = .004
    m.point_cache.frame_start = 1; m.point_cache.frame_end = frames
    for f in range(1, frames + 1): sc.frame_set(f)
    bake(o)
def save(o, A=None, armless=False):
    A = pts(o) if A is None else A; me = o.data; me.calc_loop_triangles(); T = np.array([t.vertices[:] for t in me.loop_triangles])
    W = L.weights(A) if name not in LEG else np.zeros((len(A), 13)); V = L.rest(A, W) if name not in LEG else A
    np.savez(f'{out}/w_{name}.npz', P=V, A=A, W=W, F=T); print('DONE', name, len(V), len(T), V.min(0).round(3), V.max(0).round(3), flush=True)
LEG = ('hose', 'trousers', 'salvar', 'breeches')
torso = (head < .5) & (P0[:, 1] > .43) & (hand < .5) & (leg < .97)
def shirt(off, sleeve, belly, vox, it, blouse=.0):
    """off: ease over the body; sleeve: more of it at the elbow; belly: more round the waist; blouse: fullness gathered above the belt."""
    t = L.along(P); a = ss(-.02, .04, L.seam(P)); y = P[:, 1]
    e = off + a * sleeve * np.exp(-((t - .13) / .09) ** 2) + (1 - a) * (belly * np.exp(-((y - .60) / .06) ** 2) + blouse * np.exp(-((y - .645) / .03) ** 2))
    return pattern(torso, np.where(hand > .2, np.minimum(e, .006), e), vox, it)
def pins(A, cuff=.006, waist=True, nk=None):
    p = np.maximum(ss(cuff + .012, cuff + .002, L.cuff(A, .012)) , 0); a = L.seam(A) > .02
    p = np.where(a, p, 0); w = np.exp(-((A[:, 1] - .60) / .006) ** 2) * (A[:, 1] > .5) if waist else 0
    if nk: p = np.maximum(p, ss(.010, .002, L.neck(A, nk)) * (A[:, 1] > .8))
    return np.clip(np.maximum(p, np.where(a, 0, w)), 0, 1)
def cinch(A, k, h=.016):
    c = np.exp(-((A[:, 1] - .60) / h) ** 2) * k * (L.seam(A) < 0); B = A.copy(); B[:, 0] *= 1 - c; B[:, 2] *= 1 - c; return B
edges = lambda nk, hem=.55, short=.012: (lambda A: np.minimum.reduce([L.cuff(A, short), np.where(A[:, 1] > .8, L.neck(A, nk), .05), np.where(L.seam(A) > .0, .05, A[:, 1] - hem)]))
def soften(o, n=5):
    """Takes out the solver's pimples but keeps folds and edges."""
    bm = bmesh.new(); bm.from_mesh(o.data); inner = [v for v in bm.verts if not v.is_boundary]
    for _ in range(n): bmesh.ops.smooth_vert(bm, verts=inner, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(o.data); bm.free()
def slit(o, x0, y0, y1, lift):
    """The closed front of a coat: cut open down a line and the upper edge lifted over the lower."""
    bm = bmesh.new(); bm.from_mesh(o.data); ok = lambda c: c.y < 0 and abs(c.x / S - x0) < .03 and y0 < c.z / S < y1
    fs = [f for f in bm.faces if ok(f.calc_center_median())]; g = list({v for f in fs for v in f.verts} | {e for f in fs for e in f.edges}) + fs
    c = bmesh.ops.bisect_plane(bm, geom=g, plane_co=(x0 * S, 0, 0), plane_no=(1, 0, 0), dist=1e-5)['geom_cut']; es = [e for e in c if isinstance(e, bmesh.types.BMEdge)]
    bmesh.ops.split_edges(bm, edges=es); bm.normal_update(); mv = []
    for v in bm.verts:
        if v.co.y < 0 and v.co.z / S > .5 and abs(v.co.x / S) < .1:
            x = v.co.x / S - x0; up = x > 1e-6 or (abs(x) <= 1e-6 and any(f.calc_center_median().x / S > x0 for f in v.link_faces))
            if up: mv.append((v, v.normal * lift * S * math.exp(-max(x, 0) / .03)))
    for v, d in mv: v.co += d
    bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
NK = .862
if name == 'tunic':    # wool or linen, cut wide, bloused over the belt
    o = trim(shirt(.013, .010, .004, .0115, 14, .006), edges(NK)); A = pts(o); a = ss(-.01, .05, L.seam(A)); t = L.along(A)
    setp(o, cinch(A, .05)); drape(o, pins(A, nk=NK), 50, .018 + .055 * a * ss(.05, .12, t), bend=2.5, tension=16); soften(o)
elif name in ('coat', 'dolama'):   # fulled broadcloth, cut to the body; the Ottoman coat closes over at the front and has long narrow sleeves
    d = name == 'dolama'; o = trim(shirt(.0115 if d else .0105, .001 if d else .004, .002, .0115, 18), edges(NK + (.004 if d else 0))); A = pts(o); a = ss(-.01, .05, L.seam(A)); t = L.along(A)
    setp(o, cinch(A, .02)); drape(o, pins(A, nk=NK), 40, .006 + a * (.03 * ss(.05, .12, t) + (.05 * ss(.22, .27, t) if d else 0)), bend=9, tension=25); soften(o)
    if d: slit(o, -.012, .55, .9, .0030)
elif name == 'jack':   # quilted: linen stuffed with tow or wool and stitched in channels
    o = trim(shirt(.0165, .002, .002, .0085, 16), edges(NK)); A = pts(o); a = ss(-.012, .02, L.seam(A)); q = L.mirror(A); c = L.SH + np.outer((q - L.SH) @ L.UP, L.UP); r = q - c
    th = np.arctan2(r[:, 2], r @ np.cross(L.UP, [0, 0, 1])); sh = np.arctan2(A[:, 0], A[:, 2]) ; k = np.where(a > .5, th * 7 / (2 * math.pi), sh * 18 / (2 * math.pi))
    h = 1 - np.exp(-((abs((k % 1) - .5) * 2 - 1) / .26) ** 2); setp(o, A + nrm(o) * ((h - .5) * .0050)[:, None])
elif name == 'mail':   # hangs close and heavy, sleeves to the elbow
    o = trim(shirt(.0150, .004, .003, .0115, 22, .003), lambda A: np.minimum(edges(NK)(A), L.LU + .025 - L.along(A)))
elif name == 'surcoat':  # sleeveless, over the mail, which has to be made first
    ml = np.load(out + '/w_mail.npz'); bpy.data.objects.remove(body); body = mesh('body', ml['A'], ml['F'])
    o = trim(shirt(.0225, 0, .004, .0115, 22, .004), lambda A: np.minimum(edges(NK - .003)(A), L.armhole(A))); A = pts(o)
    setp(o, cinch(A, .05)); drape(o, np.maximum(pins(A, nk=NK - .003), ss(.012, .004, L.armhole(A))), 36, .02, bend=4, tension=16, gravity=.6, gap=.006); soften(o)
elif name == 'cuirass':  # beaten smooth
    o = trim(shirt(.0195, 0, .003, .0095, 34), lambda A: np.minimum.reduce([np.where(abs(A[:, 0]) < .052, .862 - .70 * np.maximum(A[:, 2], -.02) - A[:, 1], .05), L.armhole(A, rx=.046, ry=.064), A[:, 1] - .585]))
elif name == 'brig':     # brigandine: plates riveted inside a cloth or velvet cover
    o = trim(shirt(.0190, 0, .003, .0095, 26), lambda A: np.minimum.reduce([np.where(abs(A[:, 0]) < .052, .860 - .6 * np.maximum(A[:, 2], -.02) - A[:, 1], .05), L.armhole(A, rx=.044, ry=.062), A[:, 1] - .575]))
save(o)
if len(argv) > 2:
    bpy.data.objects.remove(body) if 'alone' in argv else None
    mod(o, 'DECIMATE', ratio=1)
    for p in o.data.polygons: p.use_smooth = True
    mt = bpy.data.materials.new('m'); mt.use_nodes = True; b = mt.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.35, .06, .05, 1); b.inputs['Roughness'].default_value = .9; o.data.materials.clear(); o.data.materials.append(mt)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.use_denoising = False; sc.render.resolution_x = 1100; sc.render.resolution_y = 560; sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.6, .7, .85, 1); sc.world.node_tree.nodes['Background'].inputs[1].default_value = .5
    s = bpy.data.lights.new('s', 'SUN'); s.energy = 3.2; s.angle = .02; so = bpy.data.objects.new('s', s); so.rotation_euler = (.9, 0, .8); sc.collection.objects.link(so)
    o2 = o.copy(); o2.location.x = 1.45; o2.rotation_euler.z = 2.6; sc.collection.objects.link(o2)
    if 'alone' not in argv: b2 = body.copy(); b2.location.x = 1.45; b2.rotation_euler.z = 2.6; sc.collection.objects.link(b2)
    c = bpy.data.cameras.new('c'); c.lens = 60; co = bpy.data.objects.new('c', c); sc.collection.objects.link(co); sc.camera = co
    zc = 1.15 if name not in LEG else .55; co.location = (.72, -4.4, zc + .25); co.rotation_euler = (Vector((.72, 0, zc)) - co.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = argv[2]; bpy.ops.render.render(write_still=True)
