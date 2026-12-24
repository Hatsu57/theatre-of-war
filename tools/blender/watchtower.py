# Example for the Blender button: a round stone watchtower with battlements, arrow slits, a door and a tiled roof.
# Saves watchtower.glb (3D model), watchtower.blend and watchtower.png (picture).
# Run: tools/blender/run.sh watchtower.py <outdir>
import bpy, sys, os, math
out = os.path.abspath(sys.argv[sys.argv.index('--') + 1]); os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene

def material(name, colour, rough=.9, scale=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']
    b.inputs['Base Color'].default_value = (*colour, 1); b.inputs['Roughness'].default_value = rough
    return m
STONE, DARK, TILE, WOOD, GRASS = material('stone', (.42, .38, .31)), material('dark', (.03, .03, .03)), material('tile', (.33, .11, .06)), material('wood', (.16, .09, .05)), material('grass', (.12, .17, .06))
def courses(name, across, up, a, b):
    """Stone laid in courses, on the walls' own unrolled surface (sizes in metres; seen in the picture and in Blender)."""
    m = material(name, a); n, l = m.node_tree.nodes, m.node_tree.links
    uv, mp, br, bu = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeMapping'), n.new('ShaderNodeTexBrick'), n.new('ShaderNodeBump')
    mp.inputs['Scale'].default_value = (across, up, 1); i = br.inputs
    i['Color1'].default_value, i['Color2'].default_value, i['Mortar'].default_value = (*a, 1), (*b, 1), (.2, .18, .15, 1)
    i['Scale'].default_value = 1; i['Brick Width'].default_value = .75; i['Row Height'].default_value = .38; i['Mortar Size'].default_value = .018; i['Mortar Smooth'].default_value = .4
    l.new(uv.outputs['UV'], mp.inputs['Vector']); l.new(mp.outputs['Vector'], br.inputs['Vector']); l.new(br.outputs['Color'], n['Principled BSDF'].inputs['Base Color'])
    bu.inputs['Strength'].default_value = .5; bu.inputs['Distance'].default_value = .04; bu.invert = True
    l.new(br.outputs['Fac'], bu.inputs['Height']); l.new(bu.outputs['Normal'], n['Principled BSDF'].inputs['Normal']); return m
def add(op, mat, **k):
    getattr(bpy.ops.mesh, op)(**k); o = bpy.context.object; o.data.materials.append(mat); return o
def cut(o, tool):
    m = o.modifiers.new('cut', 'BOOLEAN'); m.object = tool; m.operation = 'DIFFERENCE'; m.solver = 'EXACT'
    bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='cut'); bpy.data.objects.remove(tool)

H, RAD = 12.0, 3.0
WALL = courses('wall', math.tau * RAD, H * 2, (.42, .38, .31), (.31, .28, .23))   # Blender unrolls a round wall over the full width and half the height
body = add('primitive_cone_add', WALL, vertices=48, radius1=RAD * 1.12, radius2=RAD, depth=H, location=(0, 0, H / 2))
for i in range(6):                                            # arrow slits, climbing with the stair
    a = i * math.tau / 5; cut(body, add('primitive_cube_add', DARK, size=1, location=(math.cos(a) * RAD, math.sin(a) * RAD, 2.6 + i * 1.5), rotation=(0, 0, a), scale=(1.6, .16, 1.1)))
for m, wide, out_ in ((STONE, .8, .62), (WOOD, .55, .7)):         # stone surround, then the door: a box under half a disc
    add('primitive_cube_add', m, size=1, location=(0, -RAD * 1.05, 1.0), scale=(wide * 2, out_, 2.0))
    add('primitive_cylinder_add', m, vertices=48, radius=wide, depth=out_ - .01, location=(0, -RAD * 1.05, 2.0), rotation=(math.pi / 2, 0, 0))
add('primitive_cylinder_add', STONE, vertices=48, radius=RAD * 1.2, depth=.5, location=(0, 0, H + .25))
for i in range(24):                                           # corbels under the walk
    a = i * math.tau / 24; add('primitive_cube_add', STONE, size=1, location=(math.cos(a) * RAD * 1.08, math.sin(a) * RAD * 1.08, H - .25), rotation=(0, 0, a), scale=(.5, .22, .5))
for i in range(12):                                           # merlons
    a = i * math.tau / 12; add('primitive_cube_add', STONE, size=1, location=(math.cos(a) * RAD * 1.1, math.sin(a) * RAD * 1.1, H + 1.1), rotation=(0, 0, a), scale=(.45, .95, 1.3))
add('primitive_cylinder_add', STONE, vertices=32, radius=RAD * .62, depth=2.2, location=(0, 0, H + 1.5))
add('primitive_cone_add', TILE, vertices=32, radius1=RAD * .82, depth=2.6, location=(0, 0, H + 3.9))
tower = [o for o in sc.objects]
for o in tower:                                               # round walls shaded round, edges kept sharp
    bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))
for o in tower: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=f'{out}/watchtower.glb', use_selection=True)

add('primitive_plane_add', GRASS, size=200)
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 4; sun.data.angle = .02; sun.rotation_euler = (math.radians(50), 0, math.radians(35)); sc.collection.objects.link(sun)
w = bpy.data.worlds.new('sky'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.42, .6, .85, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.location = (15, -24, 8); cam.data.lens = 38
t = bpy.data.objects.new('aim', None); sc.collection.objects.link(t); t.location = (0, 0, 7.4); c = cam.constraints.new('TRACK_TO'); c.target = t; c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'
sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.render.resolution_x, sc.render.resolution_y = 1280, 960
sc.view_settings.view_transform = 'AgX'; sc.render.filepath = f'{out}/watchtower.png'
bpy.ops.wm.save_as_mainfile(filepath=f'{out}/watchtower.blend'); bpy.ops.render.render(write_still=True)
print('MADE', out)
