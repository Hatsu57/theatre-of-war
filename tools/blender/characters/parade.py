# For a Blender with a window (sent over the Blender MCP socket): stands the baked soldiers in rows, era by era, in the
# studio of render.py, so that they can be walked round, and renders each of them on the graphics card.
#   FOLDER (baked figures), PICTURES, WHICH (ids or none) and STEP ('parade' or 'render') are set by whoever sends this.
import bpy, importlib.util, os, sys
spec = importlib.util.spec_from_file_location('tow_render', os.path.join(HERE, 'render.py')); R = importlib.util.module_from_spec(spec); spec.loader.exec_module(R)
if STEP == 'render': R.main([FOLDER, PICTURES, *OPTIONS, *WHICH])
else:
    for c in (bpy.data.objects, bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.lights, bpy.data.cameras, bpy.data.worlds, bpy.data.hair_curves):
        for x in list(c): c.remove(x)
    s, cam = R.studio(True, 64)
    for k, i in enumerate(WHICH):
        made = R.figure(R.load(os.path.join(FOLDER, i))); row = k // 10
        for o in made: o.location = ((k % 10 - 4.5) * 1.15 + (row % 2) * 0.55, row * 1.7, 0)
    for w in bpy.context.window_manager.windows:
        for a in w.screen.areas:
            if a.type == 'VIEW_3D':
                a.spaces[0].shading.type = 'MATERIAL'
                for r in a.regions:
                    if r.type == 'WINDOW':
                        with bpy.context.temp_override(window=w, area=a, region=r): bpy.ops.view3d.view_all()
    print('parade of', len(WHICH))
