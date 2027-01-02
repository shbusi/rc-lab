"""The Blender side of compare.py: the shapes of tools/bob/kit.py made with Blender, and the same picture taken with Cycles.

Runs inside Blender, without a window. After "--": "model", or "picture" and a list of scenes (JSON). The work folder is the current one.
"""
import json, math, sys
from pathlib import Path
import bpy, bmesh
import numpy as np

repo = Path(__file__).resolve().parents[2]; sys.path.insert(0, str(repo / "tools/bob")); sys.dont_write_bytecode = True
import kit
from kit import TAU, Matrix, Shape
mode, job = sys.argv[sys.argv.index("--") + 1:][:2]

class Made: # a shape to make later. Bob's own script steps can't be added to it.
    def __init__(self, f): self.f, self.only_bob = f, False
    def __add__(self, more): self.only_bob = True; return self

def skin(rows, closed=False): # a tube of faces over rings of points, with flat ends unless the rows close on themselves
    def f():
        bm = bmesh.new(); vs = [[bm.verts.new(p) for p in row] for row in rows]; n = len(rows[0])
        for a, b in zip(vs, vs[1:] + vs[:1] if closed else vs[1:]):
            for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
        if not closed: bm.faces.new(vs[0][::-1]); bm.faces.new(vs[-1])
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return bm
    return Made(f)
spin = lambda profile, seg: [[(r * math.cos(i * TAU / seg), r * math.sin(i * TAU / seg), z) for i in range(seg)] for r, z in profile]
def primitive(op, **how):
    def f(): bm = bmesh.new(); op(bm, **how); return bm
    return Made(f)
def curve(setup):
    def f():
        cu = bpy.data.curves.new("c", "CURVE"); setup(cu); o = bpy.data.objects.new("c", cu); bpy.context.collection.objects.link(o)
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); bm = bmesh.new(); bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return bm
    return Made(f)

def lathe(profile, mat, seg=36, x=0, y=0): return Shape(skin(spin([(0 if r < 0.005 else r, z) for r, z in profile], seg)), mat).transform(Matrix.Translation((x, y, 0)))
def shell(profile, mat, seg=40): return Shape(skin(spin(profile, seg), True), mat)
def loft(rows, mat): return Shape(skin([[tuple(p) for p in r] for r in rows]), mat)
def tube(p, q, r, mat, seg=12, steps=5):
    k = float(np.linalg.norm(np.subtract(q, p))); return Shape(skin(spin([(r, k * i / steps) for i in range(steps + 1)], seg)), mat).transform(Matrix.Aim(np.array(p, float), np.array(q, float)))
def ring(big, small, z, mat, x=0, y=0, seg=18, sides=8, turn=None):
    return Shape(skin(spin([(big + small * math.cos(i * TAU / sides), small * math.sin(i * TAU / sides)) for i in range(sides)], seg), True), mat).transform(Matrix.Translation((x, y, z)) @ (np.eye(4) if turn is None else turn))
def ball(r, x, y, z, mat, sx=1, sy=1, sz=1, seg=16, rings=None):
    return Shape(primitive(bmesh.ops.create_uvsphere, u_segments=seg, v_segments=rings or seg // 2 + 1, radius=r), mat).transform(Matrix.Translation((x, y, z)) @ Matrix.Diagonal((sx, sy, sz, 1)))
def flat(loops, z0, z1, mat, bevel=0.08):
    def setup(cu):
        cu.dimensions = "2D"; cu.fill_mode = "BOTH"; cu.extrude = (z1 - z0) / 2 - bevel; cu.bevel_depth = bevel; cu.bevel_resolution = 0; cu.offset = -bevel
        for loop in loops:
            sp = cu.splines.new("POLY"); sp.points.add(len(loop) - 1); sp.use_cyclic_u = True
            for p, (x, y) in zip(sp.points, loop): p.co = (x, y, 0, 1)
    return Shape(curve(setup), mat).transform(Matrix.Translation((0, 0, (z0 + z1) / 2)))
def helix(r, wire, z0, z1, turns, mat, per=16):
    n = int(turns * per)
    def setup(cu):
        cu.dimensions = "3D"; cu.bevel_depth = wire; cu.bevel_resolution = 2; cu.use_fill_caps = True; sp = cu.splines.new("POLY"); sp.points.add(n + 2 * per)
        for i, p in enumerate(sp.points): p.co = (r * math.cos(i * TAU / per), r * math.sin(i * TAU / per), z0 + wire + (z1 - z0 - 2 * wire) * min(max(i - per, 0), n) / n, 1)
    return Shape(curve(setup), mat)

kept = {}
def done(name, upright=False, burn=None): kept[name] = list(kit.pile); kit.parts.append((name, None, upright, burn)); kit.pile.clear()

def model(names):
    for name in names:
        bpy.ops.object.select_all(action="DESELECT"); mats = {}
        for s in kept[name]: mats.setdefault(s.mat, []).append(s)
        for k, shapes in mats.items():
            bm = bmesh.new()
            for s in shapes:
                if s.made.only_bob: sys.exit(f"{name} has a step written for Bob only. Compare another part.")
                one = s.made.f(); p = np.array([v.co for v in one.verts], float)
                if s.bend: p = np.array([s.bend(q) for q in p])
                p = p @ s.m[:3, :3].T + s.m[:3, 3]; turned = np.linalg.det(s.m[:3, :3]) < 0; vs = [bm.verts.new(q) for q in p]; one.verts.index_update()
                for f in one.faces: bm.faces.new([vs[v.index] for v in (reversed(f.verts) if turned else f.verts)])
                one.free()
            node = "hex_" + k[1:] if k[0] == "#" else k + "_"; me = bpy.data.meshes.new(node); bm.to_mesh(me); bm.free(); me.materials.append(bpy.data.materials.get(node) or bpy.data.materials.new(node))
            o = bpy.data.objects.new(node, me); bpy.context.collection.objects.link(o); o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(34))
        bpy.ops.export_scene.gltf(filepath=str(Path.cwd() / f"{name}.glb"), use_selection=True, export_apply=True, export_texcoords=False, export_animations=False)
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)

def picture(scenes):
    from mathutils import Vector
    line = lambda c: [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    sc = bpy.context.scene; r = sc.render; r.engine = "CYCLES"; sc.cycles.use_denoising = True; r.film_transparent = True; r.image_settings.file_format = "PNG"; r.image_settings.color_mode = "RGBA"; sc.view_settings.view_transform = "Standard"
    for s in scenes:
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
        for file, color, rough, metal in s["pieces"]:
            bpy.ops.wm.obj_import(filepath=str(Path.cwd() / file), forward_axis="Y", up_axis="Z"); o = bpy.context.object; bpy.ops.object.shade_smooth_by_angle(angle=math.radians(34))
            m = bpy.data.materials.new("m"); m.use_nodes = True; p = m.node_tree.nodes["Principled BSDF"]; p.inputs["Base Color"].default_value = (*line(color), 1); p.inputs["Roughness"].default_value = rough; p.inputs["Metallic"].default_value = metal
            o.data.materials.clear(); o.data.materials.append(m)
        aim = lambda o, to: setattr(o, "rotation_euler", (Vector(to) - o.location).to_track_quat("-Z", "Y").to_euler())
        for at, size, power, color in s["lights"]:
            l = bpy.data.lights.new("l", "AREA"); l.size, l.energy, l.color = size, power, line(color); o = bpy.data.objects.new("l", l); sc.collection.objects.link(o); o.location = at; aim(o, (0, 0, 0))
        w = sc.world = bpy.data.worlds.new("w"); w.use_nodes = True; b = w.node_tree.nodes["Background"]; b.inputs[0].default_value = (*line(s["sky"][0]), 1); b.inputs[1].default_value = s["sky"][1]
        cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera = cam; cam.data.angle = math.radians(s["fov"]); cam.data.clip_end = 1000; cam.location = s["eye"]; aim(cam, s["at"])
        sc.cycles.samples = s["samples"]; r.resolution_x = r.resolution_y = s["size"]; r.filepath = str(Path.cwd() / s["out"]); bpy.ops.render.render(write_still=True)

if mode == "picture": picture(json.loads(Path(job).read_text()))
else:
    for f in (lathe, shell, loft, tube, ring, ball, flat, helix, done): setattr(kit, f.__name__, f) # rod uses lathe, so it follows
    kit.build = lambda *_: model(job.split("+")); sys.argv = ["parts.py", ".", "x.glb"]
    exec(compile((repo / "tools/bob/parts.py").read_text(), "parts.py", "exec"), {"__name__": "parts"})
