# Pictures of every graded part and trail piece, for the workshop in build.html. Runs through run.py, after parts.py.
# Values: glb (from parts.py), out (an existing folder), only (optional: names joined with +). Writes square see-through WebP files.
import bpy, bmesh, math
from mathutils import Vector, Euler, Matrix
bpy.ops.object.select_all(action="SELECT"); bpy.ops.object.delete()
bpy.ops.import_scene.gltf(filepath=ARGS["glb"])
parts = {o.name: o for o in bpy.data.objects if o.type == "MESH"}
def mat(name, color, rough, metal=1, grain=0, burnt=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; p = t.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*color, 1); p.inputs["Roughness"].default_value = rough; p.inputs["Metallic"].default_value = metal
    if grain: # fine surface texture
        n = t.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 9; n.inputs["Detail"].default_value = 6; b = t.nodes.new("ShaderNodeBump"); b.inputs["Strength"].default_value = grain; b.inputs["Distance"].default_value = 0.05
        t.links.new(n.outputs[0], b.inputs["Height"]); t.links.new(b.outputs[0], p.inputs["Normal"])
    if burnt: a = t.nodes.new("ShaderNodeVertexColor"); t.links.new(a.outputs[0], p.inputs["Base Color"])
    return m
red, yellow, gold = mat("spring", (0.75, 0.02, 0.03), 0.35, 0), mat("yellow", (1, 0.62, 0), 0.35, 0), mat("gold", (1, 0.58, 0.14), 0.2)
GRADE = [mat("plastic", (0.3, 0.34, 0.45), 0.55, 0, 0.25), mat("steel", (0.62, 0.65, 0.7), 0.3, 1, 0.12), mat("aluminum", (0.85, 0.03, 0.06), 0.24), mat("titanium", (1, 1, 1), 0.2, 1, 0, True)]
ACCENT = [red, red, yellow, gold]; REST = {"S": mat("plain", (0.75, 0.77, 0.8), 0.22), "D": mat("dark", (0.02, 0.022, 0.03), 0.5, 0), "C": mat("copper", (0.95, 0.36, 0.14), 0.25),
    "P": mat("paint", (1, 0.62, 0), 0.3, 0), "W": mat("window", (0.01, 0.02, 0.06), 0.08, 0), "H": mat("light", (0.95, 0.97, 1), 0.2, 0), "T": mat("tail", (0.8, 0.01, 0.03), 0.3, 0)}
TRAIL = {"bolt": 1, "spring": 2, "gear": 3}; LILAC = mat("lilac", (0.5, 0.24, 1), 0.2)

sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 6; sc.render.film_transparent = True
sc.render.resolution_x = sc.render.resolution_y = 288; sc.render.image_settings.file_format = "WEBP"; sc.render.image_settings.color_mode = "RGBA"; sc.render.image_settings.quality = 84; sc.view_settings.view_transform = "Standard"; sc.render.use_persistent_data = True
sc.world = bpy.data.worlds.new("w"); sc.world.use_nodes = True; sc.world.node_tree.nodes["Background"].inputs[0].default_value = (0.3, 0.42, 1, 1); sc.world.node_tree.nodes["Background"].inputs[1].default_value = 0.35
def lamp(at, size, power, color=(1, 1, 1)):
    l = bpy.data.lights.new("l", "AREA"); l.size = size; l.energy = power; l.color = color; o = bpy.data.objects.new("l", l); sc.collection.objects.link(o); o.location = at; o.rotation_euler = (-Vector(at)).to_track_quat("-Z", "Y").to_euler()
lamp((-14, -16, 22), 12, 5200); lamp((20, -10, 6), 7, 2400, (1, 0.9, 0.75)); lamp((4, 18, 12), 10, 4200, (0.75, 0.85, 1)); lamp((-18, -6, -4), 8, 900)
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 70
POSE = {"wheel": (0, 0, 22), "shock": (0, 24, 12), "arm": (-62, 0, 32), "motor": (0, 0, 48), "bolt": (0, 28, 0), "spring": (0, 28, 0), "gear": (0, 0, 30), "body": (0, 0, -42), "bumper": (0, 0, -58), "top": (0, 0, -62), "crate": (0, 0, -32), "champ": (0, 0, -20)}
FIXED = {}
def fixed(k): # a material named by its color
    if k not in FIXED: FIXED[k] = mat(k, [(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4) for c in (int(k[i:i + 2], 16) / 255 for i in (1, 3, 5))], 0.38, 0)
    return FIXED[k]
only = ARGS.get("only", "").split("+") if ARGS.get("only") else list(parts)
for o in parts.values(): o.hide_render = True
for name in only:
    o = parts[name]; kind = name.rstrip("0123456789"); g = TRAIL.get(name) or (3 if kind in ("top", "crate", "champ") else int(name[-1])); o.hide_render = False
    for s in o.material_slots: k = s.material.name.split(".")[0]; s.material = fixed(k) if k[0] == "#" else REST.get(k) or (ACCENT[g] if k == "A" else LILAC if name == "gear" else GRADE[g])
    if kind == "bumper": # the front one is enough
        b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.delete(b, geom=[v for v in b.verts if v.co.x < 0], context="VERTS"); b.to_mesh(o.data); b.free()
    if kind in ("body", "bumper", "top", "crate", "champ"): o.data.transform(Matrix.Scale(1 if kind in ("top", "crate", "champ") else 0.2, 4) @ Matrix.Translation(-sum((v.co for v in o.data.vertices), Vector()) / len(o.data.vertices)))
    o.parent = None; o.rotation_mode = "XYZ"; o.rotation_euler = Euler([math.radians(a) for a in POSE[kind]]); o.location = (0, 0, 0); bpy.context.view_layer.update()
    view = Vector((0, -1, 0.42)).normalized(); quat = (-view).to_track_quat("-Z", "Y"); pts = [quat.inverted() @ (o.matrix_world @ v.co) for v in o.data.vertices]
    lo = [min(p[i] for p in pts) for i in range(3)]; hi = [max(p[i] for p in pts) for i in range(3)]; mid = Vector([(a + b) / 2 for a, b in zip(lo, hi)])
    cam.data.type = "ORTHO"; cam.data.ortho_scale = max(hi[0] - lo[0], hi[1] - lo[1]) * 1.06; cam.rotation_euler = quat.to_euler(); cam.location = quat @ (mid + Vector((0, 0, 60)))
    sc.render.filepath = f'{ARGS["out"]}/{name}.webp'; bpy.ops.render.render(write_still=True); o.hide_render = True
print("made", len(only))
