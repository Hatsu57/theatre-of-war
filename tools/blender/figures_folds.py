# The folds of worn cloth: a wide woollen tunic with its sleeves, a pair of trousers and a skirt, simulated at three
# times the detail of the soldiers' garments. What the simulation adds to the smooth shape of the garment is kept as
# a height, unrolled round the chest, the arm, the leg and the hips (folds-*.npy); folds_map.py turns it into a map.
# Run: blender -b -P figures_folds.py -- <workdir> tunic|legs|skirt
import bpy, bmesh, sys, os, math, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import figlib, wearlib as L
from mathutils import Vector, bvhtree
from wearlib import S, ss
out, what = sys.argv[sys.argv.index('--') + 1:][:2]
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
hand = BW[:, 11] + BW[:, 12]; leg = BW[:, 7:11].sum(1); head = BW[:, 2]; arm = BW[:, [3, 4, 5, 6, 11, 12]].sum(1)
def pattern(sel, off, vox, it):
    o = mesh('g', P + N * np.broadcast_to(off, len(P))[:, None], [f for f in fl if all(sel[i] for i in f)])
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    mod(o, 'REMESH', mode='VOXEL', voxel_size=vox); mod(o, 'SMOOTH', iterations=it, factor=.5); return o
def keep(o, f):
    d = f(pts(o)); bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[v for v in bm.verts if d[v.index] <= 0], context='VERTS'); bm.to_mesh(o.data); bm.free(); return o
def drape(o, pin, grow, frames, bend, tension, gap=.004, gravity=1., selfc=True):
    bpy.context.view_layer.objects.active = body
    if not any(m.type == 'COLLISION' for m in body.modifiers): body.modifiers.new('c', 'COLLISION')
    body.collision.thickness_outer = gap; body.collision.cloth_friction = 8
    vp = o.vertex_groups.new(name='pin'); vg = o.vertex_groups.new(name='grow'); g = np.broadcast_to(grow, len(pin)); top = float(g.max())
    for i, w in enumerate(pin):
        if w > 0: vp.add([i], float(w), 'REPLACE')
        if g[i] > 0: vg.add([i], float(g[i] / top), 'REPLACE')
    m = o.modifiers.new('cl', 'CLOTH'); st = m.settings; st.quality = 6; st.mass = .2; st.effector_weights.gravity = gravity
    st.tension_stiffness = st.compression_stiffness = tension; st.shear_stiffness = tension * .35; st.bending_stiffness = bend; st.tension_damping = st.compression_damping = 6; st.shear_damping = 5; st.bending_damping = .6; st.air_damping = 1.5
    st.vertex_group_mass = 'pin'; st.pin_stiffness = 1; st.shrink_min = 0; st.shrink_max = -top; st.vertex_group_shrink = 'grow'
    c = m.collision_settings; c.collision_quality = 3; c.distance_min = gap; c.use_self_collision = selfc; c.self_distance_min = .003
    m.point_cache.frame_start = 1; m.point_cache.frame_end = frames
    for f in range(1, frames + 1): sc.frame_set(f)
    bake(o); mod(o, 'SMOOTH', iterations=2, factor=.4)
def tree(o): me = o.data; me.calc_loop_triangles(); return bvhtree.BVHTree.FromPolygons(pts(o).tolist(), [t.vertices[:] for t in me.loop_triangles])
def unroll(bvh, at, name, n=512, far=.3):
    """at(u, v) -> (point on the axis, direction outwards): the distance to the cloth all round, nan where there is none."""
    H = np.full((n, n), np.nan, 'f4')
    for i in range(n):
        for j in range(n):
            o, d = at((j + .5) / n, (i + .5) / n); r = far; h = bvh.ray_cast(Vector(o + d * far), Vector(-d), far)  # from outside: the outermost layer
            if h[0] is not None: H[i, j] = far - h[3]
    np.save(f'{out}/folds-{name}.npy', H); print('UNROLLED', name, float(np.isfinite(H).mean()), float(np.nanmin(H)), float(np.nanmax(H)), flush=True)
def show(o, png, z, x=0., d=4.2, lens=70):
    for p in o.data.polygons: p.use_smooth = True
    mt = bpy.data.materials.new('m'); mt.use_nodes = True; b = mt.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.36, .30, .20, 1); b.inputs['Roughness'].default_value = .95; o.data.materials.clear(); o.data.materials.append(mt)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 16; sc.cycles.use_denoising = False; sc.render.resolution_x = 900; sc.render.resolution_y = 700; sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[1].default_value = .5
    s = bpy.data.lights.new('s', 'SUN'); s.energy = 3.4; s.angle = .03; so = bpy.data.objects.new('s', s); so.rotation_euler = (.9, 0, .8); sc.collection.objects.link(so)
    c = bpy.data.cameras.new('c'); c.lens = lens; co = bpy.data.objects.new('c', c); sc.collection.objects.link(co); sc.camera = co; co.location = (x, -d, z + .1); co.rotation_euler = (Vector((x, 0, z)) - co.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = png; bpy.ops.render.render(write_still=True)
TAU = 2 * math.pi
if what == 'tunic':
    t = L.along(P); a = ss(-.02, .04, L.seam(P)); y = P[:, 1]; torso = (head < .5) & (P0[:, 1] > .43) & (hand < .5) & (leg < .97)
    e = .014 + a * .010 * np.exp(-((t - .13) / .09) ** 2) + (1 - a) * (.004 * np.exp(-((y - .60) / .06) ** 2) + .006 * np.exp(-((y - .645) / .03) ** 2))
    o = pattern(torso, np.where(hand > .2, np.minimum(e, .006), e), .0080, 16); o = keep(o, lambda A: np.minimum.reduce([L.cuff(A, .012), np.where(A[:, 1] > .8, L.neck(A, .862), .05), np.where(L.seam(A) > 0, .05, A[:, 1] - .55)]))
    A = pts(o); s = L.seam(A); t = L.along(A); c = np.exp(-((A[:, 1] - .60) / .016) ** 2) * .06 * (s < 0); B = A.copy(); B[:, 0] *= 1 - c; B[:, 2] *= 1 - c; setp(o, B)
    sleeve = s > .02; pin = np.where(sleeve, ss(.018, .008, L.cuff(A, .012)), np.exp(-((A[:, 1] - .60) / .006) ** 2)); pin = np.maximum(pin, ss(.010, .002, L.neck(A, .862)) * (A[:, 1] > .8))
    a = ss(-.01, .05, s); print('VERTS', len(A), flush=True)
    drape(o, np.clip(pin, 0, 1), .014 + .050 * a * ss(.03, .12, t), 45, 4.5, 16); show(o, out + '/folds-tunic.png', 1.2); b = tree(o)
    unroll(b, lambda u, v: (lambda an: (np.array([0, .56 + v * .30, .002]), np.array([math.sin(an), 0, math.cos(an)])))((u - .5) * TAU), 'torso')
    # the arm: round the line from shoulder to elbow to wrist (left arm, held out)
    X = np.cross(L.UP, [0, 0, 1.])
    def round_arm(u, v):
        s_ = v * (L.LU + L.LF); up = s_ < L.LU; c_ = L.SH + L.UP * s_ if up else L.ELA + L.FO * (s_ - L.LU); d = L.UP if up else L.FO; x = np.cross(d, [0, 0, 1.]); x /= np.linalg.norm(x); an = (u - .5) * TAU; return c_, x * math.sin(an) + np.array([0, 0, 1.]) * math.cos(an)
    unroll(b, round_arm, 'sleeve', far=.10)
elif what == 'legs':
    sel = (P0[:, 1] < .60) & (P0[:, 1] > .05) & (arm < .4); k = ss(.06, .12, P[:, 1]); o = pattern(sel, .006 + .012 * k, .0080, 14); o = keep(o, lambda A: np.minimum(.585 - A[:, 1], A[:, 1] - .066)); A = pts(o)
    pin = np.maximum(ss(.565, .58, A[:, 1]), ss(.080, .070, A[:, 1])); print('VERTS', len(A), flush=True)
    drape(o, pin, .010 + .042 * ss(.5, .3, A[:, 1]), 45, 4.5, 16); show(o, out + '/folds-legs.png', .55); b = tree(o)
    H, Kn, An = np.array([.052, .545, 0.]), np.array([.058, .287, .004]), np.array([.06, .05, 0.])
    def round_leg(u, v):
        y = .066 + v * .50; c_ = Kn + (H - Kn) * ((y - Kn[1]) / (H[1] - Kn[1])) if y > Kn[1] else An + (Kn - An) * ((y - An[1]) / (Kn[1] - An[1])); an = (u - .5) * TAU; return c_, np.array([math.sin(an), 0, math.cos(an)])
    unroll(b, round_leg, 'leg', far=.085)
else:
    ring = P[(abs(P[:, 1] - .60) < .012) & (arm < .3)]; ang = np.arctan2(ring[:, 0], ring[:, 2]); rad = np.hypot(ring[:, 0], ring[:, 2]); hq = P[(abs(P[:, 1] - .50) < .02) & (arm < .3)]; ha = np.arctan2(hq[:, 0], hq[:, 2]); hr = np.hypot(hq[:, 0], hq[:, 2])
    env = lambda a, A, R: max(R[np.abs((A - a + math.pi) % TAU - math.pi) < .22].max(initial=.05), .05); n, rows, v, f = 330, 74, [], []; r_ = np.random.default_rng(4); ph = r_.uniform(0, TAU, 8)
    for i in range(rows + 1):
        t = i / rows; y = .605 - .275 * t
        for j in range(n):
            a = TAU * j / n; w = env(a, ang, rad) + .010; h = max(env(a, ha, hr) + .012, w); u = min(1, (.605 - y) / .10); rr = w + (h - w) * u + .060 * t ** 1.1
            rr += min(1, t * 2) * .004 * sum(math.sin(a * m + ph[q]) for q, m in enumerate((7, 11, 17, 23))); v.append((math.sin(a) * rr, y, math.cos(a) * rr))
    for i in range(rows):
        for j in range(n): a, b = i * n + j, i * n + (j + 1) % n; f.append([a, a + n, b + n, b])
    o = mesh('g', v, f); A = pts(o); pin = np.where(A[:, 1] > .600, 1., 0.); drape(o, pin, .05 + .05 * ss(.6, .45, A[:, 1]), 60, .5, 13, selfc=False); show(o, out + '/folds-skirt.png', .85); b = tree(o)
    unroll(b, lambda u, v: (lambda an: (np.array([0, .33 + v * .27, .002]), np.array([math.sin(an), 0, math.cos(an)])))((u - .5) * TAU), 'skirt')
print('FOLDS DONE', flush=True)
