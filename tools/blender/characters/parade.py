# The baked soldiers in rows, from the oldest at the front to the youngest at the back, to walk round them in a Blender window.
# They stand in a new scene of their own; nothing in the open file is changed or removed.
#   blender -b -P parade.py -- <baked figures> <file.blend or -> [picture.png] [width=2560] [samples=96] [gpu=1] [dots=1024] [which ...]
#   or from another script, in an open Blender: parade.main([...])
import bpy, importlib.util, json, math, os, sys
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__))
def tool():
    spec = importlib.util.spec_from_file_location('tow_render', os.path.join(HERE, 'render.py')); R = importlib.util.module_from_spec(spec); spec.loader.exec_module(R); return R

def main(args):
    R = tool(); R.THIN = 0.12; kv = dict(a.split('=', 1) for a in args if '=' in a); src, blend, *rest = [a for a in args if '=' not in a]; src = os.path.abspath(src); pic = rest.pop(0) if rest and rest[0].endswith('.png') else None
    year = lambda i: json.load(open(os.path.join(src, i, 'figure.json')))['year']
    ids = sorted((i for i in (rest or os.listdir(src)) if os.path.exists(os.path.join(src, i, 'figure.json'))), key=year); dots = int(kv.get('dots', 1024)); wide = max(4, round(math.sqrt(len(ids) * 2.4)))
    win = bpy.data.window_managers[0].windows[0] if bpy.data.window_managers and bpy.data.window_managers[0].windows else None
    scene = bpy.data.scenes.new('Theatre of War soldiers')
    if win: win.scene = scene
    with bpy.context.temp_override(**({'window': win} if win else {}), scene=scene, view_layer=scene.view_layers[0], collection=scene.collection):
        s, cam = R.studio(kv.get('gpu') == '1', int(kv.get('samples', 96))); k = 3.4 if len(ids) > 12 else 2.0
        for o in list(scene.collection.objects):
            if o.type == 'LIGHT': o.location = Vector(o.location) * k; o.data.size *= k; o.data.size_y *= k; o.data.energy *= k * k * 1.5
            elif o.name.startswith('ground'): o.scale = (k * 1.5, k * 1.5, 1)
        rise = lambda y: max(0.0, y + 1.5) / 1.55 * 0.42   # the ranks behind stand on a slope, so that every face is seen
        for o in scene.collection.objects:
            if o.name.startswith('ground'):
                for v in o.data.vertices: v.co.z = rise(v.co.y * o.scale[1])
        for n, i in enumerate(ids):
            row, col = divmod(n, wide); inrow = min(wide, len(ids) - row * wide); before = set(bpy.data.images); made = R.figure(R.load(os.path.join(src, i)))
            for o in made: o.location = ((col - (inrow - 1) / 2) * 1.12 + (0.5 if row % 2 else 0), row * 1.55 - 1.5, rise(row * 1.55 - 1.5))
            for im in set(bpy.data.images) - before:
                if im.size[0] > dots: im.scale(dots, dots); im.pack(); im.buffers_free()
            print(i, end=' ', flush=True)
        rows = -(-len(ids) // wide); s.render.resolution_x = int(kv.get('width', 2560)); s.render.resolution_y = int(s.render.resolution_x * (0.36 + 0.012 * rows)); s.render.resolution_percentage = 100
        at, eye = Vector((0.2, rows * 0.55 - 1.4, 1.0 + 0.17 * rows)), Vector((-1.2, -wide * 1.12 * 1.36 - 1.8, 1.6 + 0.42 * rows)); cam.location = eye; cam.rotation_euler = (at - eye).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 50; cam.data.clip_end = 200
        if win:
            for a in win.screen.areas:
                if a.type == 'VIEW_3D':
                    sp = a.spaces[0]; sp.shading.type = 'MATERIAL'; sp.camera = cam; sp.region_3d.view_perspective = 'CAMERA'; sp.overlay.show_overlays = False
        if pic: s.render.image_settings.file_format = 'PNG'; s.render.filepath = os.path.abspath(pic); bpy.ops.render.render(write_still=True, scene=scene.name)
        if blend != '-': bpy.data.libraries.write(os.path.abspath(blend), {scene}, compress=True) if kv.get('only') == '1' else bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(blend), copy=True, compress=True)
    print('\nPARADE', len(ids))
if __name__ == '__main__' and '--' in sys.argv: main(sys.argv[sys.argv.index('--') + 1:])
