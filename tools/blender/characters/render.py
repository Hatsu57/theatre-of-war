# Builds the baked soldiers (bake.js) in Blender and photographs them: skin that lets light through, real hairs, metal
# that mirrors its surroundings.
#   blender -b -P render.py -- <folder of baked figures> <folder for pictures> [key=value ...] [figure ...]
#   keys: height=1350  samples=64  gpu=0/1  views=full,bust  keep=0/1 (leave the scene open, for a Blender with a window)
import bpy, json, math, os, sys, time
import numpy as np
from mathutils import Vector

def load(d):
    f = json.load(open(os.path.join(d, 'figure.json'))); g = lambda k, t: np.fromfile(os.path.join(d, k + '.bin'), t)
    f.update(pos=g('pos', '<f4').reshape(-1, 3), nor=g('nor', '<f4').reshape(-1, 3), rest=g('rest', '<f4').reshape(-1, 3), uv=g('uv', '<f4').reshape(-1, 2), mat=g('mat', 'u1'), opt=g('opt', 'u1'), dir=d); f['uv'][:, 1] = 1 - f['uv'][:, 1]; lining(f); return f  # (a picture's first row is its top)
def lining(f):  # the inner side of a turban lies half a millimetre under the outer one, too close for a path tracer: it goes 5 mm deeper, the rim stays
    R = f['rest'].reshape(-1, 3, 3); c = R.mean(1); hat = (f['mat'] == 9) & (c[:, 1] > 0.925)
    if not hat.any(): return
    n = np.cross(R[:, 1] - R[:, 0], R[:, 2] - R[:, 0]); inward = hat & (n[:, 0] * c[:, 0] + n[:, 2] * (c[:, 2] - 0.02) < 0)
    _, key = np.unique(np.round(f['rest'] * 2e4).astype(np.int64), axis=0, return_inverse=True); key = key.reshape(-1)
    outer = np.zeros(key.max() + 1, bool); outer[key[np.repeat(hat & ~inward, 3)]] = True
    move = np.repeat(inward, 3) & ~outer[key]; f['pos'] = f['pos'].copy(); f['pos'][move] += f['nor'][move] * 0.003
H = 1.75
turn = lambda v: np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)   # the website's up is y, Blender's z

class Nodes:
    def __init__(s, tree): s.t = tree; tree.nodes.clear()
    def __call__(s, kind, inputs=None, **props):
        n = s.t.nodes.new(kind)
        for k, v in props.items(): setattr(n, k, v)
        for k, v in (inputs or {}).items():
            i = n.inputs[k]
            if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, i)
            else: i.default_value = v
        return n
    def math(s, op, a, b=0.0, clamp=False): return s('ShaderNodeMath', {0: a, 1: b}, operation=op, use_clamp=clamp).outputs[0]
    def mix(s, t, a, b): n = s('ShaderNodeMix', data_type='RGBA'); [s.t.links.new(v, n.inputs[i]) if isinstance(v, bpy.types.NodeSocket) else setattr(n.inputs[i], 'default_value', v) for i, v in ((0, t), (6, a), (7, b))]; return n.outputs[2]

CLOTH = {0, 9, 18, 19, 20, 21}; STEEL = {2, 10, 16, 17}; HAIR = {6, 12, 23}; HORSE = 15
def material(name, kind, img):
    m = bpy.data.materials.new(name); m.use_nodes = True; N = Nodes(m.node_tree)
    tex = {k: N('ShaderNodeTexImage', image=v, interpolation='Linear').outputs[0] for k, v in img.items()}
    sep = N('ShaderNodeSeparateColor', {0: tex['gloss']}).outputs; rough, metal, extra = sep[0], sep[1], sep[2]
    # relief: how the surface's slope departs from the smooth shape, in the figure's own directions
    r = N('ShaderNodeSeparateXYZ', {0: N('ShaderNodeVectorMath', {0: tex['relief'], 1: (2, 2, 2), 2: (-1.00392, -1.00392, -1.00392)}, operation='MULTIPLY_ADD').outputs[0]}).outputs
    add = N('ShaderNodeCombineXYZ', {0: r[0], 1: N.math('MULTIPLY', r[2], -1.0), 2: r[1]}).outputs[0]
    k = {'skin': 1.3, 'cloth': 1.15}.get(kind, 1.0)
    nrm = N('ShaderNodeVectorMath', {0: N('ShaderNodeVectorMath', {0: N('ShaderNodeNewGeometry').outputs['Normal'], 1: N('ShaderNodeVectorMath', {0: add, 3: k}, operation='SCALE').outputs[0]}, operation='ADD').outputs[0]}, operation='NORMALIZE').outputs[0]
    rest = N('ShaderNodeAttribute', attribute_name='rest').outputs['Vector']; col, P = tex['colour'], {}
    if kind == 'skin':
        pore = N('ShaderNodeTexVoronoi', {'Vector': rest, 'Scale': 900.0}, feature='SMOOTH_F1').outputs[0]; rough_ = N('ShaderNodeTexNoise', {'Vector': rest, 'Scale': 260.0, 'Detail': 4.0}).outputs[0]
        nrm = N('ShaderNodeBump', {'Strength': 0.32, 'Distance': 0.0011, 'Height': N.math('ADD', N.math('MULTIPLY', pore, 0.55), rough_), 'Normal': nrm}).outputs[0]
    elif kind in ('cloth', 'silk'):
        q = N('ShaderNodeSeparateXYZ', {0: rest}).outputs; round_ = N.math('MULTIPLY', N.math('ARCTAN2', q[0], q[2]), 0.085); K = 3600.0 if kind == 'cloth' else 6500.0
        a, b = N.math('MULTIPLY', round_, K), N.math('MULTIPLY', q[1], K); tw = N.math('ADD', N.math('SINE', N.math('ADD', a, b)), N.math('MULTIPLY', N.math('SINE', N.math('SUBTRACT', N.math('MULTIPLY', a, 2.0), b)), 0.5))
        fuzz = N('ShaderNodeTexNoise', {'Vector': rest, 'Scale': 420.0, 'Detail': 5.0, 'Roughness': 0.75}).outputs[0]; crease = N('ShaderNodeTexNoise', {'Vector': N('ShaderNodeVectorMath', {0: rest, 1: (1.0, 0.45, 1.0)}, operation='MULTIPLY').outputs[0], 'Scale': 34.0, 'Detail': 5.0, 'Roughness': 0.55, 'Distortion': 0.8}).outputs[0]
        nrm = N('ShaderNodeBump', {'Strength': 0.5, 'Distance': 0.0009, 'Height': N.math('ADD', N.math('MULTIPLY', tw, 0.28), fuzz), 'Normal': nrm}).outputs[0]
        nrm = N('ShaderNodeBump', {'Strength': 0.55, 'Distance': 0.009, 'Height': crease, 'Normal': nrm}).outputs[0]
        col = N('ShaderNodeHueSaturation', {'Value': N.math('ADD', 0.80, N.math('MULTIPLY', fuzz, 0.40)), 'Color': col}).outputs[0]
    elif kind == 'hide':  # a short coat of hair lying back along the body, over skin and veins
        sleek = N('ShaderNodeVectorMath', {0: rest, 1: (900.0, 420.0, 130.0)}, operation='MULTIPLY').outputs[0]; coat = N('ShaderNodeTexNoise', {'Vector': sleek, 'Scale': 1.0, 'Detail': 4.0, 'Roughness': 0.7, 'Distortion': 0.4}).outputs[0]
        flesh = N('ShaderNodeTexNoise', {'Vector': rest, 'Scale': 17.0, 'Detail': 3.0, 'Roughness': 0.5}).outputs[0]
        nrm = N('ShaderNodeBump', {'Strength': 0.35, 'Distance': 0.014, 'Height': flesh, 'Normal': nrm}).outputs[0]; nrm = N('ShaderNodeBump', {'Strength': 0.42, 'Distance': 0.0016, 'Height': coat, 'Normal': nrm}).outputs[0]
        col = N('ShaderNodeHueSaturation', {'Value': N.math('ADD', 0.62, N.math('ADD', N.math('MULTIPLY', coat, 0.5), N.math('MULTIPLY', flesh, 0.28))), 'Color': col}).outputs[0]
    elif kind == 'mail':  # dark between the rings
        col = N('ShaderNodeHueSaturation', {'Value': N.math('ADD', 0.55, N.math('MULTIPLY', N('ShaderNodeTexNoise', {'Vector': rest, 'Scale': 60.0, 'Detail': 4.0}).outputs[0], 0.7)), 'Color': col}).outputs[0]
    elif kind in ('leather', 'other'):
        nrm = N('ShaderNodeBump', {'Strength': 0.35, 'Distance': 0.0012, 'Height': N('ShaderNodeTexNoise', {'Vector': rest, 'Scale': 190.0, 'Detail': 6.0, 'Roughness': 0.65}).outputs[0], 'Normal': nrm}).outputs[0]
    hsv = lambda s, v: N('ShaderNodeHueSaturation', {'Saturation': s, 'Value': v, 'Color': col}).outputs[0]
    if kind == 'skin':
        P = {'Base Color': hsv(0.96, 0.82), 'Roughness': N.math('SUBTRACT', 0.56, N.math('MULTIPLY', extra, 0.22)), 'Subsurface Weight': 0.22, 'Subsurface Radius': (1.0, 0.32, 0.16), 'Subsurface Scale': 0.007, 'Specular IOR Level': 0.45, 'Coat Weight': 0.06, 'Coat Roughness': 0.28}
    elif kind == 'hide': P = {'Base Color': N('ShaderNodeGamma', {'Color': hsv(1.05, 0.82), 'Gamma': 1.15}).outputs[0], 'Roughness': N.math('ADD', 0.44, N.math('MULTIPLY', coat, 0.22)), 'Specular IOR Level': 0.30, 'Sheen Weight': 0.04, 'Sheen Roughness': 0.35}
    elif kind == 'eye': P = {'Base Color': hsv(1.0, 0.8), 'Roughness': 0.06, 'Coat Weight': 1.0, 'Coat Roughness': 0.015}
    elif kind == 'steel':
        P = {'Base Color': hsv(0.9, 1.15), 'Metallic': 1.0, 'Roughness': N.math('ADD', N.math('MULTIPLY', rough, 0.72), 0.02)}
    elif kind == 'paint':
        grit = N('ShaderNodeTexNoise', {'Vector': rest, 'Scale': 620.0, 'Detail': 4.0, 'Roughness': 0.7}).outputs[0]; nrm = N('ShaderNodeBump', {'Strength': 0.22, 'Distance': 0.0006, 'Height': grit, 'Normal': nrm}).outputs[0]
        P = {'Base Color': hsv(1.0, 0.62), 'Roughness': N.math('ADD', 0.52, N.math('MULTIPLY', grit, 0.22)), 'Specular IOR Level': 0.35}
    elif kind == 'brass': P = {'Base Color': hsv(1.0, 1.25), 'Metallic': 1.0, 'Roughness': N.math('MULTIPLY', rough, 0.75)}
    elif kind == 'mail': P = {'Base Color': hsv(0.9, 1.25), 'Metallic': 0.95, 'Roughness': 0.36}
    elif kind == 'cloth': P = {'Base Color': hsv(1.0, 1.0), 'Metallic': metal, 'Roughness': 0.88, 'Sheen Weight': 0.12, 'Sheen Roughness': 0.45, 'Specular IOR Level': 0.18}
    elif kind == 'silk': P = {'Base Color': hsv(1.0, 1.0), 'Roughness': 0.42, 'Sheen Weight': 0.25, 'Specular IOR Level': 0.5}
    elif kind == 'hair': P = {'Base Color': hsv(1.25, 0.34), 'Roughness': 0.8, 'Specular IOR Level': 0.05}
    elif kind == 'leather': P = {'Base Color': hsv(1.1, 0.62), 'Roughness': N('ShaderNodeMapRange', {0: N('ShaderNodeSeparateXYZ', {0: rest}).outputs[1], 1: 0.05, 2: 0.30, 3: 0.86, 4: 0.50}).outputs[0], 'Specular IOR Level': 0.4}  # (muddy shoes do not shine)
    else: P = {'Base Color': hsv(1.05, 0.72), 'Metallic': metal, 'Roughness': rough}
    b = N('ShaderNodeBsdfPrincipled', {**P, 'Normal': nrm})
    N('ShaderNodeOutputMaterial', {0: b.outputs[0]}); return m
def kind_of(m): return 'skin' if m in (1, 14) else 'eye' if m == 7 else 'steel' if m in STEEL else 'brass' if m == 13 else 'mail' if m == 3 else 'silk' if m == 19 else 'cloth' if m in CLOTH else 'hair' if m in HAIR else 'leather' if m == 4 else 'hide' if m == HORSE else 'other'

def figure(f):
    # the beard as modelled lies under its hairs; the moustache is hair alone
    bare = (f['mat'] == 6) & (f['opt'] == 2); f['all'] = {k: f[k] for k in ('pos', 'nor', 'rest', 'uv', 'mat', 'opt')}; c = np.repeat(~bare, 3)
    for k in ('pos', 'nor', 'rest', 'uv'): f[k] = f[k][c]
    for k in ('mat', 'opt'): f[k] = f[k][~bare]
    hr = np.repeat((f['mat'] == 6) & np.isin(f['opt'], (1, 3)), 3); f['pos'] = f['pos'].copy(); f['pos'][hr] -= f['nor'][hr] * 0.0022
    me = bpy.data.meshes.new(f['id']); n = len(f['mat']); v = turn(f['pos']) * H
    me.vertices.add(n * 3); me.vertices.foreach_set('co', v.ravel()); me.loops.add(n * 3); me.loops.foreach_set('vertex_index', np.arange(n * 3)); me.polygons.add(n)
    me.polygons.foreach_set('loop_start', np.arange(n) * 3); me.polygons.foreach_set('loop_total', np.full(n, 3))
    uv = me.uv_layers.new(name='atlas'); uv.data.foreach_set('uv', f['uv'].ravel())
    img = {}
    for k in ('colour', 'relief', 'gloss'):
        img[k] = bpy.data.images.load(os.path.join(f['dir'], k + '.png')); img[k].colorspace_settings.name = 'sRGB' if k == 'colour' else 'Non-Color'
    kinds = [kind_of(int(m)) for m in f['mat']]; high = f['rest'].reshape(-1, 3, 3)[:, :, 1].min(1) > 0.86
    if f['year'] >= 1914: kinds = ['paint' if k == 'steel' and h else k for k, h in zip(kinds, high)]  # the steel helmets were painted dull
    names = sorted(set(kinds))
    for k in names: me.materials.append(material(f['id'] + ' ' + k, k, img))
    me.polygons.foreach_set('material_index', np.array([names.index(k) for k in kinds], 'i4')); a = me.attributes.new('rest', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', f['rest'].ravel()); me.update(); me.polygons.foreach_set('use_smooth', np.ones(n, bool))
    horse = smooth(f, me, kinds.index('hide') if 'hide' in kinds else None, names, v, uv, kinds)
    nn = turn(f['nor']); nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9); me.normals_split_custom_set(nn.tolist())
    o = bpy.data.objects.new(f['id'], me); bpy.context.collection.objects.link(o); whole = f['all']; nh = turn(whole['nor']); return [o] + horse + hairs({**f, **whole}, turn(whole['pos']) * H, nh / np.maximum(np.linalg.norm(nh, axis=1, keepdims=True), 1e-9))

def smooth(f, me, has, names, v, uv, kinds):
    """The horse is welded together again and rounded off; its triangles in the figure's own mesh are folded away."""
    if has is None: return []
    k = np.flatnonzero(f['mat'] == HORSE); V = v.reshape(-1, 3, 3)[k].reshape(-1, 3); R = f['rest'].reshape(-1, 3, 3)[k].reshape(-1, 3); U = f['uv'].reshape(-1, 3, 2)[k].reshape(-1, 2)
    key, first, inv = np.unique(np.round(np.c_[V], 5), axis=0, return_index=True, return_inverse=True); F = inv.reshape(-1, 3); ok = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2]); F = F[ok]; U = U.reshape(-1, 3, 2)[ok]; n = len(F)
    h = bpy.data.meshes.new(f['id'] + ' horse'); h.vertices.add(len(first)); h.vertices.foreach_set('co', V[first].ravel()); h.loops.add(n * 3); h.loops.foreach_set('vertex_index', F.ravel()); h.polygons.add(n); h.polygons.foreach_set('loop_start', np.arange(n) * 3); h.polygons.foreach_set('loop_total', np.full(n, 3))
    w = h.uv_layers.new(name='atlas'); w.data.foreach_set('uv', U.ravel()); a = h.attributes.new('rest', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', R[first].ravel()); h.update(); h.polygons.foreach_set('use_smooth', np.ones(n, bool)); h.materials.append(me.materials[names.index('hide')])
    o = bpy.data.objects.new(f['id'] + ' horse', h); bpy.context.collection.objects.link(o)
    lift = o.modifiers.new('round', 'SUBSURF'); lift.levels = lift.render_levels = 2; lift.uv_smooth = 'NONE'; lift.boundary_smooth = 'PRESERVE_CORNERS'; fill = o.modifiers.new('fill', 'DISPLACE'); fill.strength = 0.0025; fill.mid_level = 0.0  # (rounding takes a little off everywhere)
    co = v.copy().reshape(-1, 3, 3); co[k] = co[k][:, :1]
    eye = np.flatnonzero((f['mat'] == 7) & (f['rest'].reshape(-1, 3, 3)[:, :, 2].mean(1) > 0.3))
    for s in (1, -1):  # (the lids have grown by as much)
        e = eye[f['rest'].reshape(-1, 3, 3)[eye][:, :, 0].mean(1) * s > 0]
        if len(e): c = co[e].reshape(-1, 3).mean(0); co[e] = c + (co[e] - c) * 1.10
    me.vertices.foreach_set('co', co.ravel()); me.update(); return [o]

THIN = 1.0   # part of the hairs drawn (a crowd needs fewer; they are then thicker)
def hairs(f, v, nn):
    """Single hairs on head, beard, moustache and fur, combed as the shader combs them."""
    sel = np.flatnonzero(np.isin(f['mat'], (6, 23))); out = []
    out += mane(f, v, nn)
    if not len(sel): return out
    im = bpy.data.images.load(os.path.join(f['dir'], 'colour.png'), check_existing=True); W = im.size[0]; px = np.empty(W * W * 4, 'f4'); im.pixels.foreach_get(px); px = px.reshape(W, W, 4)
    rng = np.random.default_rng(5); T = v.reshape(-1, 3, 3); R = turn(f['rest']).reshape(-1, 3, 3); NN = nn.reshape(-1, 3, 3)
    area = np.linalg.norm(np.cross(T[sel, 1] - T[sel, 0], T[sel, 2] - T[sel, 0]), axis=1) / 2
    for fur in (False, True):
        s = sel[(f['mat'][sel] == 23) == fur]
        if not len(s): continue
        a = area[(f['mat'][sel] == 23) == fur]; count = int(min(90000, (a * np.where(f['opt'][s] == 2, 4.0, 1.0)).sum() * (700000 if fur else 1100000)) * THIN); a = a * np.where(f['opt'][s] == 2, 4.0, 1.0)
        t = s[rng.choice(len(s), count, p=a / a.sum())]; b = rng.random((count, 2)); b = np.where((b.sum(1) > 1)[:, None], 1 - b, b); w = np.stack([1 - b.sum(1), b[:, 0], b[:, 1]], 1)
        mixed = lambda A: np.einsum('ij,ijk->ik', w, A[t])
        p, r, n = mixed(T), mixed(R), mixed(NN); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
        opt = f['opt'][t]; lip = (r[:, 2] > 0.8955) & (r[:, 2] < 0.9075) & (np.abs(r[:, 0]) < 0.029) & (r[:, 1] < -0.066) & ~fur; beard = (r[:, 2] < 0.925) & (r[:, 1] < -0.012) & ~lip & ~fur
        d = np.zeros_like(r); d[:, 2] = -1.0
        d[lip] = np.stack([np.sign(r[lip, 0]), 0 * r[lip, 0], -0.25 - 14 * np.abs(r[lip, 0])], 1)
        top = ~lip & ~beard & ~fur; d[top] = np.stack([r[top, 0] * 9, r[top, 1] * 9 - 0.15, -0.25 - np.maximum(0, 0.96 - r[top, 2]) * 16], 1)
        # turn the combing with the head: from the triangle at rest to the triangle as posed
        def frame(A): x = A[t, 1] - A[t, 0]; x /= np.linalg.norm(x, axis=1, keepdims=True) + 1e-12; z = np.cross(x, A[t, 2] - A[t, 0]); z /= np.linalg.norm(z, axis=1, keepdims=True) + 1e-12; return np.stack([x, np.cross(z, x), z], 2)
        d = np.einsum('ijk,ik->ij', frame(T), np.einsum('ikj,ik->ij', frame(R), d)); d += rng.normal(0, 0.16 if not fur else 0.3, d.shape); d -= n * np.einsum('ij,ij->i', d, n)[:, None]; d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
        L = np.where(lip, 0.011, np.where(beard, 0.022, 0.020)) * rng.uniform(0.6, 1.25, count) if not fur else 0.017 * rng.uniform(0.6, 1.3, count)
        lift = np.where(lip, 0.16, np.where(beard, 0.15, 0.06)) if not fur else 0.55; K = 5; q = np.linspace(0, 1, K)[None, :, None]; curl = rng.normal(0, 0.0011, (count, 1, 3))
        P = p[:, None] - n[:, None] * 0.0012 + d[:, None] * (q * L[:, None, None]) + n[:, None] * ((q - 0.75 * q ** 2) * 2 * (L * lift)[:, None, None]) + curl * np.sin(q * 5.0); P[:, :, 2] -= (q[:, :, 0] ** 2) * (L * (0.12 if not fur else 0.3))[:, None]
        cu = bpy.data.hair_curves.new('hairs'); cu.add_curves([K] * count); cu.points.foreach_set('position', P.ravel().astype('f4'))
        rad = (0.00008 if not fur else 0.00010) / math.sqrt(THIN) * (1 - 0.75 * np.broadcast_to(q[:, :, 0], (count, K)) ** 2); cu.points.foreach_set('radius', rad.ravel().astype('f4'))
        uv = np.einsum('ij,ijk->ik', w, f['uv'].reshape(-1, 3, 2)[t]); c = px[np.clip((uv[:, 1] * W).astype(int), 0, W - 1), np.clip((uv[:, 0] * W).astype(int), 0, W - 1), :3]
        c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92) if im.colorspace_settings.name != 'sRGB' or im.is_float is False else c
        base = np.median(c, 0); c = (c * 0.5 + base * 0.5) * rng.uniform(0.18, 0.46, (count, 1)) * np.array([1.22, 1.0, 0.78]); at = cu.attributes.new('tone', 'FLOAT_COLOR', 'CURVE'); at.data.foreach_set('color', np.c_[c, np.ones(count)].ravel().astype('f4'))
        m = bpy.data.materials.new('hairs'); m.use_nodes = True; N = Nodes(m.node_tree); tone = N('ShaderNodeAttribute', attribute_name='tone').outputs[0]
        h = N('ShaderNodeBsdfPrincipled', {'Base Color': tone, 'Roughness': 0.50, 'Specular IOR Level': 0.18}); N('ShaderNodeOutputMaterial', {0: h.outputs[0]})
        cu.materials.append(m); o = bpy.data.objects.new(f['id'] + (' fur' if fur else ' hair'), cu); bpy.context.collection.objects.link(o); out.append(o)
    return out

def mane(f, v, nn):
    """The horse's mane and tail, and the horsehair on helmets: long hairs along the modelled locks."""
    sel = np.flatnonzero(f['mat'] == 12); out = []
    if not len(sel): return out
    rng = np.random.default_rng(9); T = v.reshape(-1, 3, 3); R = turn(f['rest']).reshape(-1, 3, 3); NN = nn.reshape(-1, 3, 3); mid = R[sel].mean(1)
    im = bpy.data.images.load(os.path.join(f['dir'], 'colour.png'), check_existing=True); W = im.size[0]; px = np.empty(W * W * 4, 'f4'); im.pixels.foreach_get(px); px = px.reshape(W, W, 4)
    for part, s, long, dense in (('mane', sel[mid[:, 1] < -0.2], 0.17, 200000), ('tail', sel[mid[:, 1] > 0.3], 0.30, 170000), ('horsehair', sel[(mid[:, 1] >= -0.2) & (mid[:, 1] <= 0.3)], 0.032, 900000)):
        if not len(s): continue
        a = np.linalg.norm(np.cross(T[s, 1] - T[s, 0], T[s, 2] - T[s, 0]), axis=1) / 2; count = int(min(60000, a.sum() * dense) * THIN); t = s[rng.choice(len(s), count, p=a / a.sum())]
        b = rng.random((count, 2)); b = np.where((b.sum(1) > 1)[:, None], 1 - b, b); w = np.stack([1 - b.sum(1), b[:, 0], b[:, 1]], 1); p, n = np.einsum('ij,ijk->ik', w, T[t]), np.einsum('ij,ijk->ik', w, NN[t]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
        g = np.tile([0, 0, -1.0], (count, 1)); g[:, :2] += rng.normal(0, 0.10, (count, 2)); d = g - n * np.einsum('ij,ij->i', g, n)[:, None] * 0.9; d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
        L = long * rng.uniform(0.45, 1.15, count); K = 8; q = np.linspace(0, 1, K)[None, :, None]; wave = rng.normal(0, 0.010 if part != 'horsehair' else 0.0015, (count, 1, 3)); wave[:, :, 2] = 0; ph = rng.uniform(0, 1.2, (count, 1, 1))
        D = d[:, None] * (1 - q * 0.6) + np.array([0, 0, -1.0]) * q * 0.6; P = p[:, None] + np.cumsum(np.concatenate([0 * D[:, :1], D[:, 1:]], 1), 1) / (K - 1) * L[:, None, None] + n[:, None] * (0.05 * L[:, None, None] * np.sin(q * 2.6)) + wave * np.sin(q * 4.0 + ph) * q
        cu = bpy.data.hair_curves.new(part); cu.add_curves([K] * count); cu.points.foreach_set('position', P.ravel().astype('f4')); rad = 0.00021 / math.sqrt(THIN) * (1 - 0.7 * np.broadcast_to(q[:, :, 0], (count, K)) ** 2); cu.points.foreach_set('radius', rad.ravel().astype('f4'))
        uv = np.einsum('ij,ijk->ik', w, f['uv'].reshape(-1, 3, 2)[t]); c = px[np.clip((uv[:, 1] * W).astype(int), 0, W - 1), np.clip((uv[:, 0] * W).astype(int), 0, W - 1), :3]; c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
        c = (c * 0.4 + np.median(c, 0) * 0.6) * rng.uniform(0.4, 1.1, (count, 1)) * np.array([1.12, 1.0, 0.86]); at = cu.attributes.new('tone', 'FLOAT_COLOR', 'CURVE'); at.data.foreach_set('color', np.c_[c, np.ones(count)].ravel().astype('f4'))
        m = bpy.data.materials.new(part); m.use_nodes = True; N = Nodes(m.node_tree); tone = N('ShaderNodeAttribute', attribute_name='tone').outputs[0]; h = N('ShaderNodeBsdfPrincipled', {'Base Color': tone, 'Roughness': 0.52, 'Specular IOR Level': 0.16}); N('ShaderNodeOutputMaterial', {0: h.outputs[0]})
        cu.materials.append(m); o = bpy.data.objects.new(f['id'] + ' ' + part, cu); bpy.context.collection.objects.link(o); out.append(o)
    return out

def studio(gpu, samples):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.samples = samples; c.use_denoising = True; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.05; c.max_bounces = 6; c.transmission_bounces = 4; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 4
    if gpu:
        p = bpy.context.preferences.addons['cycles'].preferences
        for t in ('OPTIX', 'CUDA'):
            try: p.compute_device_type = t; p.get_devices(); [setattr(d, 'use', d.type == t) for d in p.devices]; c.device = 'GPU'; break
            except Exception: pass
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Punchy'; s.view_settings.exposure = 0.6
    # surroundings to be mirrored in steel (a sky that ships with Blender); the camera sees a dark, misty backdrop instead
    w = bpy.data.worlds.new('studio'); s.world = w; w.use_nodes = True; N = Nodes(w.node_tree)
    env = N('ShaderNodeTexEnvironment', {0: N('ShaderNodeMapping', {0: N('ShaderNodeTexCoord').outputs['Generated'], 'Rotation': (0, 0, 2.2)}).outputs[0]}, image=bpy.data.images.load(os.path.join(bpy.utils.system_resource('DATAFILES'), 'studiolights', 'world', 'sunset.exr'), check_existing=True))
    sky = N('ShaderNodeBackground', {0: N('ShaderNodeHueSaturation', {'Saturation': 0.55, 'Color': env.outputs[0]}).outputs[0], 1: 0.42})
    win = N('ShaderNodeSeparateXYZ', {0: N('ShaderNodeTexCoord').outputs['Window']}).outputs; dx, dy = N.math('SUBTRACT', win[0], 0.5), N.math('SUBTRACT', win[1], 0.56)
    d = N.math('SQRT', N.math('ADD', N.math('MULTIPLY', dx, dx), N.math('MULTIPLY', N.math('MULTIPLY', dy, dy), 0.8)))
    mist = N('ShaderNodeTexNoise', {'Vector': N('ShaderNodeTexCoord').outputs['Window'], 'Scale': 2.6, 'Detail': 6.0, 'Roughness': 0.55}).outputs[0]
    glow = N.math('ADD', N.math('SUBTRACT', 0.62, N.math('MULTIPLY', d, 1.15)), N.math('MULTIPLY', N.math('SUBTRACT', mist, 0.5), 0.55), True)
    back = N('ShaderNodeBackground', {0: N.mix(glow, (0.010, 0.010, 0.011, 1), (0.215, 0.190, 0.160, 1)), 1: 1.0})
    N('ShaderNodeOutputWorld', {0: N('ShaderNodeMixShader', {0: N('ShaderNodeLightPath').outputs['Is Camera Ray'], 1: sky.outputs[0], 2: back.outputs[0]}).outputs[0]})
    def lamp(name, at, to, size, power, colour):
        l = bpy.data.lights.new(name, 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = size; l.energy = power; l.color = colour; o = bpy.data.objects.new(name, l); o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(o)
    lamp('key', (-2.2, -2.6, 3.0), (0, 0, 1.15), (1.1, 1.6), 190, (1.0, 0.91, 0.80)); lamp('fill', (3.0, -2.4, 1.3), (0, 0, 1.0), (2.0, 2.4), 26, (0.72, 0.84, 1.0))
    lamp('rim left', (-2.0, 2.2, 2.5), (0, 0, 1.2), (0.5, 2.2), 150, (1.0, 0.80, 0.58)); lamp('rim right', (2.2, 1.9, 2.3), (0, 0, 1.1), (0.5, 2.4), 170, (0.66, 0.81, 1.0))
    # trodden earth, lost in the dark a few paces off
    x = np.linspace(-3.2, 3.2, 161); X, Y = np.meshgrid(x, x); me = bpy.data.meshes.new('ground'); i = np.arange(160 * 161).reshape(160, 161)[:, :-1].ravel()
    me.from_pydata(np.c_[X.ravel(), Y.ravel(), 0 * X.ravel()].tolist(), [], np.stack([i, i + 1, i + 162, i + 161], 1).tolist()); g = bpy.data.objects.new('ground', me); bpy.context.collection.objects.link(g)
    m = bpy.data.materials.new('earth'); m.use_nodes = True; N = Nodes(m.node_tree); at = N('ShaderNodeTexCoord').outputs['Object']; big = N('ShaderNodeTexNoise', {'Vector': at, 'Scale': 3.0, 'Detail': 9.0, 'Roughness': 0.62}).outputs[0]; grit = N('ShaderNodeTexVoronoi', {'Vector': at, 'Scale': 42.0, 'Randomness': 1.0}).outputs[0]; fine = N('ShaderNodeTexNoise', {'Vector': at, 'Scale': 60.0, 'Detail': 6.0, 'Roughness': 0.7}).outputs[0]
    h = N.math('ADD', N.math('MULTIPLY', big, 0.9), N.math('SUBTRACT', N.math('MULTIPLY', fine, 0.28), N.math('MULTIPLY', grit, 0.16)))
    earth = N('ShaderNodeBsdfPrincipled', {'Base Color': N.mix(N('ShaderNodeMapRange', {0: h, 1: 0.35, 2: 0.75}).outputs[0], (0.030, 0.022, 0.015, 1), (0.125, 0.094, 0.064, 1)), 'Roughness': 0.93, 'Specular IOR Level': 0.2, 'Normal': N('ShaderNodeBump', {'Strength': 0.9, 'Distance': 0.03, 'Height': h}).outputs[0]})
    r = N('ShaderNodeVectorMath', {0: at}, operation='LENGTH').outputs['Value']; fade = N('ShaderNodeMapRange', {0: N.math('ADD', r, N.math('MULTIPLY', N.math('SUBTRACT', big, 0.5), 0.8)), 1: 0.75, 2: 2.5}, interpolation_type='SMOOTHSTEP').outputs[0]
    N('ShaderNodeOutputMaterial', {0: N('ShaderNodeMixShader', {0: fade, 1: earth.outputs[0], 2: N('ShaderNodeBsdfTransparent').outputs[0]}).outputs[0]}); me.materials.append(m)
    cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera')); bpy.context.collection.objects.link(cam); s.camera = cam; return s, cam

def clear(f, v, rest, mat):
    """The side from which least of his face is hidden behind shield, spear or musket."""
    o = bpy.data.objects[f['id']]; nn = turn(f['nor']); s = np.flatnonzero((mat == 14) & (rest[:, 1] > 0.872) & (rest[:, 1] < 0.945) & (rest[:, 2] > 0.045))[::9]; best = (-9, -24)
    for az in range(-64, 52, 4):
        a = math.radians(az); d = Vector((math.sin(a), -math.cos(a), 0.02)).normalized(); face = nn[s] @ np.array(d); free = [0.0 if w < 0.1 or o.ray_cast(Vector(v[i] + nn[i] * 0.02), d)[0] else 1.0 for i, w in zip(s, face)]
        m = nn[s].mean(0); turnd = math.degrees(math.atan2(m[0], -m[1])); best = max(best, (sum(free) / max(len(s), 1) - 0.004 * abs(abs(az - turnd) - 24), az))
    return best[1]

def frame(f, cam, view, aspect):
    """Turns the camera round the man and fits him in."""
    v = turn(f['pos']) * H; rest = f['rest']; mat = f['mat'].repeat(3); az = math.radians(f.get('az', -24) if view == 'full' else clear(f, v, rest, mat))
    if view == 'bust':
        head = v[(mat == 14) & (rest[:, 1] > 0.86)]; c = (head.min(0) + head.max(0)) / 2; at = Vector((c[0], c[1], c[2] - 0.085 + f.get('lift', 0))); tall, lens, up = 0.66, 105, 0.02
    else:
        body = v[~np.isin(mat, (5,)) | (rest[:, 1] < 1.0)]; lo, hi = body[:, 2].min(), min(body[:, 2].max(), f.get('top', 2.06)); at = Vector((0, 0, (lo + hi) / 2 + 0.01)); tall, lens, up = (hi - lo) * 1.13, 70, 0.10
        if f.get('kind') == 'cav':  # horse and rider: as wide as they stand seen from there; lance and plume may leave the picture
            solid = v[(mat != 5) & (v[:, 2] < f.get('top', 3.0))]; side = solid @ np.array((math.cos(az), math.sin(az), 0)); lo, hi = solid[:, 2].min(), solid[:, 2].max(); l, r = np.percentile(side, (0.2, 99.8)); m = (l + r) / 2
            tall, lens, up = max((hi - lo) * 1.13, (r - l) * 1.10 / aspect), 85, 0.07; at = Vector((math.cos(az) * m, math.sin(az) * m, (lo + hi) / 2 - 0.02))
    cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 24; cam.data.lens = lens; dist = tall / 2 / (12 / lens)
    d = Vector((math.sin(az), -math.cos(az), up)).normalized(); cam.location = at + d * dist; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); cam.data.dof.use_dof = view == 'bust'; cam.data.dof.focus_distance = dist - 0.08; cam.data.dof.aperture_fstop = 5.6
    return az

def main(args):
    src, out = map(os.path.abspath, args[:2]); kv = dict(a.split('=', 1) for a in args[2:] if '=' in a); ids = [a for a in args[2:] if '=' not in a] or sorted(os.listdir(src)); os.makedirs(out, exist_ok=True)
    high, samples, gpu, views = int(kv.get('height', 1350)), int(kv.get('samples', 64)), kv.get('gpu') == '1', kv.get('views', 'full,bust').split(',')
    for i in ids:
        if not os.path.exists(os.path.join(src, i, 'figure.json')): continue
        for c in (bpy.data.objects, bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.lights, bpy.data.cameras, bpy.data.worlds, bpy.data.hair_curves):
            for x in list(c): c.remove(x)
        t = time.time(); s, cam = studio(gpu, samples); f = load(os.path.join(src, i)); figure(f)
        if f.get('kind') == 'cav':  # the back lights stand farther off, or they burn out the horse's croup
            for n, at, k in (('rim left', (-3.8, 4.4, 4.0), 0.6), ('rim right', (4.2, 4.0, 3.8), 2.0)): o = bpy.data.objects[n]; o.location = at; o.data.size *= 1.6; o.data.size_y *= 1.6; o.data.energy *= k
            bpy.context.view_layer.update()
        rig = [o for o in bpy.data.objects if o.type == 'LIGHT']; home = {o.name: o.matrix_world.copy() for o in rig}
        bpy.context.view_layer.update(); home = {o.name: o.matrix_world.copy() for o in rig}
        for view in views:
            s.render.resolution_y = high if view == 'full' else int(high * 0.74); s.render.resolution_x = int(high * (0.86 if view == 'full' and f.get('kind') == 'cav' else 0.6667)); s.render.resolution_percentage = 100
            az = frame(f, cam, view, s.render.resolution_x / s.render.resolution_y); from mathutils import Matrix
            for o in rig: o.matrix_world = Matrix.Rotation(az, 4, 'Z') @ home[o.name]
            s.render.image_settings.file_format = 'PNG'; s.render.filepath = os.path.join(out, f'{i}-{view}.png'); bpy.ops.render.render(write_still=True)
        print('DONE', i, round(time.time() - t, 1), 's', flush=True)
if __name__ == '__main__': main(sys.argv[sys.argv.index('--') + 1:])
