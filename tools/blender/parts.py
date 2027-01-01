# Models the graded truck parts and the pieces on the trail for build.html, and writes them to one GLB. Runs through run.py.
# Values: out (GLB, full path). Axes and sizes are the game's own: centimetres, y up, z along the axles.
# Material names say who colors them in the game: G the grade, A its accent, S plain steel, D dark.
import bpy, bmesh, math
from mathutils import Matrix

TAU = 2 * math.pi
bpy.ops.object.select_all(action="SELECT"); bpy.ops.object.delete()
MATS = {k: bpy.data.materials.new(k) for k in "GASD"}
pile = []

def add(o, mat, move=None):
    o.data.materials.clear(); o.data.materials.append(MATS[mat])
    if move: o.data.transform(move)
    pile.append(o); return o
def from_bm(bm):
    me = bpy.data.meshes.new("m"); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new("o", me); bpy.context.collection.objects.link(o); return o
def lathe(profile, mat, seg=36, x=0, y=0): # profile: (radius, z) from one end to the other, spun around z
    bm = bmesh.new(); rows = [[bm.verts.new((r * math.cos(i * TAU / seg), r * math.sin(i * TAU / seg), z)) for i in range(seg)] for r, z in profile]
    for a, b in zip(rows, rows[1:]):
        for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    for row, flip in ((rows[0], True), (rows[-1], False)):
        bm.faces.new(row[::-1] if flip else row)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return add(from_bm(bm), mat, Matrix.Translation((x, y, 0)))
def rod(r, z0, z1, mat, seg=20, x=0, y=0, c=0.06):
    return lathe([(0.001, z0), (r - c, z0), (r, z0 + c), (r, z1 - c), (r - c, z1), (0.001, z1)], mat, seg, x, y)
def flat(loops, z0, z1, mat, bevel=0.08): # an outline with holes, made solid
    cu = bpy.data.curves.new("c", "CURVE"); cu.dimensions = "2D"; cu.fill_mode = "BOTH"; cu.extrude = (z1 - z0) / 2 - bevel; cu.bevel_depth = bevel; cu.bevel_resolution = 0; cu.offset = -bevel
    for loop in loops:
        sp = cu.splines.new("POLY"); sp.points.add(len(loop) - 1); sp.use_cyclic_u = True
        for p, (x, y) in zip(sp.points, loop): p.co = (x, y, 0, 1)
    o = bpy.data.objects.new("c", cu); bpy.context.collection.objects.link(o); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    return add(bpy.context.collection.objects.link(x := bpy.data.objects.new("o", me)) or x, mat, Matrix.Translation((0, 0, (z0 + z1) / 2)))
def helix(r, wire, z0, z1, turns, mat, per=16):
    cu = bpy.data.curves.new("h", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = wire; cu.bevel_resolution = 1; cu.use_fill_caps = True
    n = int(turns * per); sp = cu.splines.new("POLY"); sp.points.add(n + 2 * per)
    for i, p in enumerate(sp.points): # a flat coil closes each end, like a ground spring
        t = min(max(i - per, 0), n) / n; p.co = (r * math.cos(i * TAU / per), r * math.sin(i * TAU / per), z0 + wire + (z1 - z0 - 2 * wire) * t, 1)
    o = bpy.data.objects.new("h", cu); bpy.context.collection.objects.link(o); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    x = bpy.data.objects.new("o", me); bpy.context.collection.objects.link(x); return add(x, mat)
circle = lambda r, n=24, x=0, y=0, a=0: [(x + r * math.cos(a + i * TAU / n), y + r * math.sin(a + i * TAU / n)) for i in range(n)]
polar = lambda r, a: (r * math.cos(a), r * math.sin(a))
def sector(r1, r2, a, w1, w2, twist=0, n=5): # a hole between two spokes
    return [polar(r2, a + twist + w2 * (i / (n - 1) - 0.5)) for i in range(n)] + [polar(r1, a - w1 * (i / (n - 1) - 0.5)) for i in range(n)]
def teeth(n, r, depth, root=0.36, tip=0.17):
    return [polar(r + d, (i + o) * TAU / n) for i in range(n) for o, d in ((-root, -depth), (-tip, depth), (tip, depth), (root, -depth))]
def threads(r, z0, z1, pitch, deep):
    n = max(2, round((z1 - z0) / pitch)); p = (z1 - z0) / n; out = []
    for i in range(n): out += [(r - deep, z0 + i * p), (r, z0 + (i + 0.35) * p), (r, z0 + (i + 0.65) * p)]
    return out + [(r - deep, z1)]
def done(name, upright=False): # joins what was made since the last call; upright turns z into y
    bpy.ops.object.select_all(action="DESELECT")
    for o in pile: o.select_set(True)
    bpy.context.view_layer.objects.active = pile[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = o.data.name = name
    if upright: o.data.transform(Matrix.Rotation(-math.pi / 2, 4, "X"))
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(34)); pile.clear()

# Wheels: the outside faces +z
for g in range(4):
    lip = [(2.9, -2.6), (3.45, -2.6), (3.45, 2.3), (3.3, 2.7), (3.05, 2.7), (2.9, 2.4), (2.8, 0.2), (2.9, -2.6)]
    bm = bmesh.new(); seg = 40; rows = [[bm.verts.new((r * math.cos(i * TAU / seg), r * math.sin(i * TAU / seg), z)) for i in range(seg)] for r, z in lip[:-1]]
    for k in range(len(rows)):
        a, b = rows[k], rows[(k + 1) % len(rows)]
        for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); add(from_bm(bm), "G")
    rod(2.95, -0.7, -0.4, "D", 32)
    if g == 0: flat([circle(2.95, 40)] + [circle(0.72, 16, *polar(1.95, i * TAU / 5)) for i in range(5)], 0.9, 1.7, "G")
    if g == 1:
        flat([circle(2.95, 40)] + [sector(1.35, 2.55, i * TAU / 6, 0.42, 0.72) for i in range(6)], 1.0, 1.8, "G")
        for i in range(12): rod(0.2, 2.5, 2.95, "S", 6, *polar(3.18, i * TAU / 12))
    if g == 2:
        flat([circle(2.95, 50)] + [sector(1.15, 2.7, (i + 0.5) * TAU / 10, 0.3, 0.47) for i in range(10)], 1.3, 2.1, "G", 0.07)
        for i in range(10): rod(0.17, 2.0, 2.3, "S", 6, *polar(0.98, i * TAU / 10))
        rod(0.62, 1.9, 2.35, "D", 24)
    if g == 3:
        flat([circle(2.95, 56)] + [sector(1.2, 2.72, i * TAU / 14, 0.25, 0.33, 0.42) for i in range(14)], 1.5, 2.2, "G", 0.06)
        flat([teeth(16, 1.12, 0.07)], 2.1, 2.5, "A", 0.05)
        for i in range(18): rod(0.15, 2.6, 2.95, "S", 6, *polar(3.18, i * TAU / 18))
    rod(0.9, 0, 2.1, "G", 24); rod(0.55, 2.0, 2.65, "S", 6); done(f"wheel{g}")

# Shocks: built along z, then stood up. The mounts sit at y -4.2 and 3.9.
for g in range(4):
    rod(0.24, -4.0, 0.4, "S", 14)
    for z in (-4.2, 3.9): rod(0.5, z - 0.42, z + 0.42, "D", 14)
    helix(0.95, 0.15 + 0.01 * g, -3.25, 0.95, 5.5, "A"); rod(1.08, -3.55, -3.2, "D" if g < 2 else "G", 22)
    if g == 0: rod(0.72, 0.1, 3.6, "G", 22)
    else: lathe([(0.001, 0.1)] + threads(0.78, 0.1, 3.0, 0.3, 0.1) + [(0.84, 3.0), (0.84, 3.6), (0.001, 3.6)], "G", 24)
    if g < 2: rod(1.12, 0.9, 1.2, "G", 22)
    else: flat([teeth(18, 1.15, 0.06)], 0.9, 1.45, "G", 0.05)
    if g == 3:
        rod(0.46, 0.5, 3.5, "G", 18, 1.45); rod(0.49, 1.3, 1.5, "A", 18, 1.45); rod(0.49, 2.5, 2.7, "A", 18, 1.45); flat([[(0, -0.36), (1.45, -0.36), (1.45, 0.36), (0, 0.36)]], 2.95, 3.4, "G", 0.05)
    done(f"shock{g}", True)

# Suspension arms: inner end at y 0, outer end at y 7, lying flat
for g in range(4):
    out = [(-2.3, 0), (2.3, 0), (1.2, 7), (-1.2, 7)]; w = lambda y: 2.3 - 1.1 * y / 7
    if g == 0: flat([out, circle(0.8, 18, 0, 2), circle(0.6, 18, 0, 4.6)], 0, 0.8, "G", 0.1)
    if g == 1:
        flat([out] + [[(s * 0.35, a), (s * (w(a) - 0.55), a), (s * (w(b) - 0.5), b), (s * 0.35, b)][::int(s)] for s in (-1, 1) for a, b in ((0.9, 3.2), (3.8, 6))], 0, 0.8, "G", 0.08)
        for x in (-0.8, 0.8): rod(0.22, -0.15, 0.95, "S", 6, x, 6.5)
    if g >= 2:
        m = 0.42 if g == 2 else 0.32; ys = [0.7, 2.5, 4.2, 5.8] if g == 2 else [0.6, 1.95, 3.25, 4.5, 5.7]; holes = []
        for a, b in zip(ys, ys[1:]): # a zigzag of triangles
            ia, ib = w(a) - m, w(b) - m; d = m * 0.62
            holes += [[(-ia, a + d * 0.3), (ia - d * 1.5, a + d * 0.3), (-ib, b - d * 1.2)], [(ia, a + d * 1.2), (ib, b - d * 0.3), (-ib + d * 1.5, b - d * 0.3)]]
        flat([out] + holes, 0, 0.9, "G", 0.06)
        for x, y in ((-1.8, 0.35), (1.8, 0.35), (-0.8, 6.55), (0.8, 6.55)): rod(0.26, -0.15, 1.05, "S" if g == 2 else "A", 6, x, y)
    done(f"arm{g}")

# Motors: the shaft points to +z
for g in range(4):
    rod(0.28, 2.4, 5.2, "S", 14); rod(0.9, 2.6, 2.95, "S", 22)
    for y in (-1.4, 1.4): rod(0.3, 2.6, 2.95, "D", 6, 0, y)
    rod(2.1, 2.0, 2.7, "D", 32)
    if g == 0: rod(2.1, -2.7, 2.05, "G", 32, c=0.2); rod(1.5, -3.05, -2.6, "D", 24)
    if g == 1: lathe([(0.001, -2.7), (1.9, -2.7), (2.1, -2.5)] + [q for z in (-1.7, -0.9, -0.1, 0.7) for q in ((2.1, z), (1.9, z + 0.08), (1.9, z + 0.32), (2.1, z + 0.4))] + [(2.1, 2.05), (0.001, 2.05)], "G", 32); rod(1.6, -3.1, -2.6, "S", 24)
    if g == 2: lathe([(0.001, -2.6)] + [q for i in range(8) for q in ((1.85, -2.5 + i * 0.56), (2.42, -2.45 + i * 0.56), (2.42, -2.25 + i * 0.56), (1.85, -2.2 + i * 0.56))] + [(1.9, 2.05), (0.001, 2.05)], "G", 32); rod(1.7, -3.15, -2.5, "D", 24)
    if g == 3:
        flat([teeth(22, 2.2, 0.28, 0.3, 0.2)], -2.2, 1.9, "G", 0.05); rod(2.3, -0.35, 0.05, "A", 32)
        flat([circle(2.45, 40)] + [sector(0.8, 2.15, i * TAU / 9, 0.4, 0.55, 0.3) for i in range(9)], -3.2, -2.5, "G", 0.06); rod(0.75, -3.4, -2.4, "A", 20)
    done(f"motor{g}")

# What lies on the trail
flat([teeth(26, 2.75, 0.1)], 6.6, 9.6, "G", 0.12); rod(1.25, 9.3, 9.66, "D", 6); lathe([(0.001, 0), (0.8, 0)] + threads(1.25, 0.3, 6.6, 0.7, 0.24) + [(0.001, 6.6)], "G", 22); done("bolt", True)
helix(2.5, 0.48, 0, 11, 5, "G"); done("spring", True)
flat([teeth(16, 5, 0.55), circle(1.1, 18)] + [circle(0.85, 14, *polar(2.9, i * TAU / 6)) for i in range(6)], -0.9, 0.9, "G", 0.14)
flat([circle(2, 28), circle(1.1, 18)], -1.5, 1.5, "A", 0.12)
done("gear")

bpy.ops.object.select_all(action="SELECT")
tri = lambda o: sum(len(p.vertices) - 2 for p in o.data.polygons)
print(", ".join(f"{o.name} {tri(o)}" for o in bpy.data.objects))
bpy.ops.export_scene.gltf(filepath=ARGS["out"], export_format="GLB", export_yup=False, export_texcoords=False, export_animations=False, export_skins=False, export_morph=False)
