# The cavalry horse: "LD ranchers" horse (CC0, OpenGameArt), slimmed from a draught horse to a riding
# horse and mapped to the game's horse space (hooves at y = 0, withers about 0.93, +z forward).
# Run: blender -b -P figures_horse.py -- <outdir> <LD_HorseRtime02.obj>
import bpy, sys, numpy as np
out, src = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.obj_import(filepath=src, forward_axis='NEGATIVE_Z', up_axis='Y')
parts = {}
for o in [x for x in bpy.data.objects if x.type == 'MESH']:
    me = o.data; me.calc_loop_triangles(); M = np.array(o.matrix_world)
    V = np.array([v.co for v in me.vertices]) @ M[:3, :3].T + M[:3, 3]
    uv = me.uv_layers[0].data if me.uv_layers else None
    T = np.array([t.vertices[:] for t in me.loop_triangles]); L = np.array([t.loops[:] for t in me.loop_triangles])
    U = np.array([[uv[l].uv[:] for l in t] for t in L]) if uv else np.zeros((*T.shape, 2))
    V = np.stack([V[:, 0], V[:, 2], -V[:, 1]], 1)
    parts[o.name] = (V, T, U); print(o.name, V.min(0).round(2), V.max(0).round(2), len(T), [m.name for m in me.materials])
np.savez(out + '/horse_raw.npz', **{f'{i}_{k}': a for i, (n, t) in enumerate(parts.items()) for k, a in zip('VTU', t)}, names=np.array(list(parts)))
