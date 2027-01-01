# Models the graded truck parts and the pieces on the trail for build.html, and writes them to one GLB. Runs through run.py.
# Values: out (GLB, full path). Axes and sizes are the game's own: centimetres, y up, z along the axles.
# Material names say who colors them in the game: G the grade, A its accent, S plain steel, D dark, C copper.
# Titanium also carries the color of heated metal, painted on its points.
import bpy, bmesh, math
from mathutils import Matrix, Vector

TAU = 2 * math.pi
bpy.ops.object.select_all(action="SELECT"); bpy.ops.object.delete()
MATS = {k: bpy.data.materials.new(k) for k in "GASDC"}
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
def loft(rows, mat): # skins over rings of points, with flat ends
    bm = bmesh.new(); vs = [[bm.verts.new(p) for p in row] for row in rows]; n = len(rows[0])
    for a, b in zip(vs, vs[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bm.faces.new(vs[0][::-1]); bm.faces.new(vs[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return add(from_bm(bm), mat)
def spoke(path, a, mat="G", cut=0.3): # path: (radius, z, half width, half thickness, turn) from the rim to the hub
    rows = []
    for r, z, w, t, turn in path:
        k = a + turn; c = min(w, t) * cut * 2; x, y = polar(r, k); tx, ty = -math.sin(k), math.cos(k)
        rows.append([(x + tx * u, y + ty * u, z + v) for u, v in ((w, t - c), (w - c, t), (c - w, t), (-w, t - c), (-w, c - t), (c - w, -t), (w - c, -t), (w, c - t))])
    return loft(rows, mat)
def tube(p, q, r, mat, seg=12, steps=5):
    p, q = Vector(p), Vector(q); d = (q - p).normalized(); u = d.orthogonal().normalized(); v = d.cross(u)
    return loft([[p.lerp(q, k / steps) + r * (math.cos(i * TAU / seg) * u + math.sin(i * TAU / seg) * v) for i in range(seg)] for k in range(steps + 1)], mat)
def ring(big, small, z, mat, x=0, y=0, seg=18, sides=8, turn=None): # a round ring, for eyelets and trim
    bpy.ops.mesh.primitive_torus_add(major_radius=big, minor_radius=small, major_segments=seg, minor_segments=sides); o = bpy.context.object
    return add(o, mat, Matrix.Translation((x, y, z)) @ (turn or Matrix()))
def shell(profile, mat, seg=40): # like lathe, but the profile closes on itself: a ring with any section
    bm = bmesh.new(); rows = [[bm.verts.new((r * math.cos(i * TAU / seg), r * math.sin(i * TAU / seg), z)) for i in range(seg)] for r, z in profile]
    for k in range(len(rows)):
        a, b = rows[k], rows[(k + 1) % len(rows)]
        for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return add(from_bm(bm), mat)
HEAT = [(0, (1, 0.56, 0.12)), (0.3, (1, 0.3, 0.36)), (0.6, (0.62, 0.2, 0.95)), (1, (0.5, 0.36, 1))] # straw, rose, violet, lilac
def heat(t):
    t = max(0, min(1, t))
    for (a, c), (b, d) in zip(HEAT, HEAT[1:]):
        if t <= b: k = (t - a) / (b - a); return [x + (y - x) * k for x, y in zip(c, d)] + [1]
def done(name, upright=False, burn=None): # joins what was made since the last call; upright turns z into y; burn(point) says how far from the heat it was
    bpy.ops.object.select_all(action="DESELECT")
    for o in pile: o.select_set(True)
    bpy.context.view_layer.objects.active = pile[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = o.data.name = name
    if burn:
        col = o.data.color_attributes.new("heat", "FLOAT_COLOR", "POINT")
        for v, c in zip(o.data.vertices, col.data): c.color = heat(burn(v.co))
        o.data.color_attributes.active_color = col
    if upright: o.data.transform(Matrix.Rotation(-math.pi / 2, 4, "X"))
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(34)); pile.clear()

# Wheels: the outside faces +z. Plastic dish, stamped steel beadlock, forged twin spokes, machined turbine.
for g in range(4):
    shell([(2.9, -2.6), (3.45, -2.6), (3.45, 2.3), (3.3, 2.7), (3.05, 2.7), (2.9, 2.4), (2.8, 0.2)], "G")
    rod(2.85, -0.9, -0.6, "D", 28)
    if g: # a brake disc shows through the better wheels
        flat([circle(2.2, 32)] + [circle(0.16, 8, *polar(1.75, i * TAU / 12)) for i in range(12)], -0.5, -0.3, "S", 0.03)
    if g == 0:
        for i in range(5): spoke([(3.0, 1.5, 0.85, 0.35, 0), (2.2, 1.45, 0.6, 0.35, 0), (1.3, 1.5, 0.48, 0.35, 0), (0.6, 1.6, 0.4, 0.35, 0)], i * TAU / 5)
        rod(1.25, 0.9, 1.9, "G", 20, c=0.15)
    if g == 1:
        lathe([(0.001, 0.8), (2.95, 1.0), (2.95, 1.3), (2.6, 1.35), (2.2, 1.0), (1.5, 1.0), (1.15, 1.9), (0.001, 1.9)], "G", 36)
        for i in range(8): ring(0.36, 0.1, 1.08, "G", *polar(1.87, i * TAU / 8), 12, 6); rod(0.34, 0.95, 1.07, "D", 12, *polar(1.87, i * TAU / 8), 0.01)
        shell([(2.85, 2.55), (3.42, 2.55), (3.42, 2.85), (3.34, 2.93), (2.93, 2.93), (2.85, 2.85)], "G")
        for i in range(12): rod(0.18, 2.9, 3.1, "S", 6, *polar(3.14, i * TAU / 12))
    if g == 2:
        for i in range(7):
            for k in (-1, 1): spoke([(3.0, 2.2, 0.17, 0.3, k * 0.17), (2.5, 1.65, 0.17, 0.34, k * 0.16), (1.8, 1.35, 0.17, 0.36, k * 0.14), (0.75, 1.55, 0.17, 0.36, k * 0.12)], i * TAU / 7)
        shell([(2.84, 2.3), (3.0, 2.72), (3.34, 2.72), (3.4, 2.6), (3.0, 2.5)], "S")
        rod(1.05, 0.9, 1.95, "G", 28, c=0.12)
        for i in range(7): rod(0.13, 1.85, 2.08, "S", 6, *polar(0.8, i * TAU / 7))
    if g == 3:
        for i in range(15): spoke([(3.0, 2.3, 0.16, 0.24, 0.5), (2.65, 1.75, 0.13, 0.3, 0.42), (2.1, 1.25, 0.11, 0.34, 0.26), (1.5, 1.1, 0.11, 0.34, 0.1), (0.8, 1.45, 0.12, 0.34, 0)], i * TAU / 15)
        shell([(2.85, 2.45), (3.0, 2.84), (3.34, 2.84), (3.42, 2.65), (3.0, 2.6)], "A")
        for i in range(20): rod(0.11, 2.8, 2.97, "S", 6, *polar(3.17, i * TAU / 20))
        flat([teeth(20, 1.02, 0.06)], 1.5, 2.3, "A", 0.05)
    rod(0.85, 0, 2.1, "G", 24); rod(0.55, 2.0, 2.65, "S", 6)
    done(f"wheel{g}", burn=(lambda p: (math.hypot(p.x, p.y) - 0.9) / 2.3) if g == 3 else None)

# Shocks: built along z, then stood up. The mounts sit at y -4.2 and 3.9.
across = Matrix.Rotation(math.pi / 2, 4, "X")
for g in range(4):
    rod(0.22 + 0.02 * g, -3.9, 0.4, "S" if g < 3 else "A", 16)
    for z in (-4.2, 3.95): ring(0.36, 0.2, z, "D" if g < 2 else "G", turn=across); tube((0, -0.34, z), (0, 0.34, z), 0.24, "S", 12, 1)
    rod(0.34, -3.95, -3.5, "D", 14); rod(0.42, -3.3, -2.5, "D", 14, c=0.16)
    helix(0.95, (0.12, 0.15, 0.17, 0.17)[g], -3.25, 0.95, (6, 5.5, 5, 5)[g], "A"); lathe([(0.001, -3.6), (0.8, -3.6), (1.14, -3.42), (1.14, -3.22), (0.001, -3.22)], "D" if g == 0 else "G", 24)
    if g == 0:
        rod(0.7, 0.1, 3.3, "G", 20); rod(0.82, 3.0, 3.6, "D", 20)
        rod(1.12, 0.95, 1.25, "D", 20)
    if g == 1:
        lathe([(0.001, 0.1)] + threads(0.78, 0.1, 3.0, 0.3, 0.1) + [(0.84, 3.0), (0.84, 3.6), (0.001, 3.6)], "G", 24); flat([teeth(12, 1.1, 0.08)], 0.95, 1.35, "G", 0.05)
    if g >= 2:
        lathe([(0.001, 0.1)] + threads(0.8, 0.1, 2.3, 0.22, 0.09) + [(0.8, 2.3)] + [q for i in range(4) for q in ((0.76, 2.36 + i * 0.3), (0.96, 2.4 + i * 0.3), (0.96, 2.52 + i * 0.3), (0.76, 2.56 + i * 0.3))] + [(0.7, 3.62), (0.001, 3.62)], "G", 24)
        flat([teeth(20, 1.13, 0.07)], 0.95, 1.3, "G", 0.05); flat([teeth(20, 1.08, 0.07)], 1.4, 1.62, "S" if g == 2 else "A", 0.04)
    if g == 3: # a second chamber for the oil
        rod(0.5, 0.7, 3.3, "G", 20, 1.55, c=0.14); rod(0.54, 3.1, 3.5, "A", 20, 1.55); rod(0.53, 0.55, 0.85, "A", 20, 1.55); rod(0.2, 3.4, 3.68, "S", 6, 1.55)
        for z in (1.7, 1.95, 2.2): ring(0.49, 0.05, z, "A", 1.55, 0, 18, 6)
        flat([[(0.3, -0.34), (1.55, -0.34), (1.55, 0.34), (0.3, 0.34)]], 2.65, 2.95, "G", 0.05)
    done(f"shock{g}", True, (lambda p: abs(p.z - 0.6) / 2.6) if g == 3 else None)

# Suspension arms: inner end at y 0, outer end at y 7, lying flat. Molded, folded, machined, welded tube.
for g in range(4):
    out = [(-2.3, 0), (2.3, 0), (1.2, 7), (-1.2, 7)]; w = lambda y: 2.3 - 1.1 * y / 7
    if g == 0:
        flat([out], 0, 0.45, "G", 0.08)
        for s_ in (-1, 1): tube((s_ * 2.05, 0.2, 0.5), (s_ * 1.0, 6.8, 0.5), 0.27, "G", 8, 1)
        for a, b in ((0.4, 2.4), (2.4, 4.4), (4.4, 6.4)):
            for s_ in (-1, 1): tube((-s_ * (w(a) - 0.3), a, 0.45), (s_ * (w(b) - 0.3), b, 0.45), 0.13, "G", 6, 1)
    if g == 1:
        flat([out, circle(0.95, 20, 0, 1.8), circle(0.75, 20, 0, 4.0), circle(0.5, 16, 0, 5.7)], 0, 0.3, "G", 0.05)
        for y, r in ((1.8, 0.95), (4.0, 0.75), (5.7, 0.5)): ring(r, 0.13, 0.3, "G", 0, y, 20, 6)
        for s_ in (-1, 1): loft([[(s_ * (w(y) - d), y, z) for d, z in ((0, 0), (0.22, 0), (0.22, 0.95), (0, 0.95))] for y in (0, 3.5, 7)], "G")
        for x, y in ((-1.7, 0.5), (1.7, 0.5), (-0.7, 6.5), (0.7, 6.5)): rod(0.24, 0.2, 0.55, "S", 6, x, y)
    if g == 2:
        m = 0.5; ys = [0.75, 2.35, 3.8, 5.1, 6.2]
        flat([out, [(m - w(ys[0]), ys[0]), (w(ys[0]) - m, ys[0]), (w(ys[-1]) - m, ys[-1]), (m - w(ys[-1]), ys[-1])]], 0, 0.9, "G", 0.12)
        for i, (a, b) in enumerate(zip(ys, ys[1:])): # a zigzag of flat bars between the sides
            s_ = (-1) ** i; p, q = (-s_ * (w(a) - m + 0.1), a), (s_ * (w(b) - m + 0.1), b); k = math.hypot(q[0] - p[0], q[1] - p[1]); nx, ny = (p[1] - q[1]) / k * 0.19, (q[0] - p[0]) / k * 0.19
            flat([[(p[0] - nx, p[1] - ny), (q[0] - nx, q[1] - ny), (q[0] + nx, q[1] + ny), (p[0] + nx, p[1] + ny)][::1 if nx * (q[1] - p[1]) - ny * (q[0] - p[0]) < 0 else -1]], 0.1, 0.8, "G", 0.05)
        for x, y in ((-1.8, 0.35), (1.8, 0.35), (-0.8, 6.55), (0.8, 6.55)): rod(0.36, 0.8, 1.0, "G", 16, x, y); rod(0.22, -0.15, 1.12, "S", 6, x, y)
    if g == 3:
        L = lambda s_, y: (s_ * (w(y) - 0.35), y, 0.45); ys = [0.45, 2.1, 3.65, 5.1, 6.55]
        for s_ in (-1, 1): tube(L(s_, 0.1), L(s_, 6.9), 0.33, "G", 12, 14)
        for i, (a, b) in enumerate(zip(ys, ys[1:])): s_ = (-1) ** i; tube(L(-s_, a), L(s_, b), 0.2, "G", 10, 6)
        for y in (ys[0], ys[-1]): tube(L(-1, y), L(1, y), 0.27, "G", 12, 6)
        for s_ in (-1, 1):
            for y in (0.3, 6.7): x = L(s_, y)[0]; rod(0.46, 0, 0.95, "A", 18, x, y); rod(0.24, -0.1, 1.1, "S", 6, x, y)
    done(f"arm{g}", burn=(lambda p: min(abs(p.y - y) for y in ys) / 0.95 + 0.05) if g == 3 else None)

# Motors: the shaft points to +z. Sealed can, vented can, finned, open bell with copper showing.
def coils(n, r, z0, z1):
    for i in range(n):
        x, y = polar(r, i * TAU / n)
        for k in range(3): ring(0.3 + 0.07 * k, 0.07, (z0 + z1) / 2, "C", *polar(r + 0.02 + 0.13 * k, i * TAU / n), 10, 5, Matrix.Rotation(i * TAU / n, 4, "Z") @ Matrix.Rotation(math.pi / 2, 4, "Y") @ Matrix.Scale((z1 - z0) / 0.75, 4, (1, 0, 0)))
for g in range(4):
    rod(0.28, 2.4, 5.2, "S", 14); rod(0.9, 2.6, 2.95, "S" if g < 3 else "A", 22)
    for y in (-1.4, 1.4): rod(0.3, 2.6, 2.95, "S", 6, 0, y)
    if g == 0:
        rod(2.1, -2.7, 2.7, "G", 32, c=0.25); rod(1.5, -3.05, -2.6, "D", 24); rod(2.13, -1.3, 0.9, "D", 32, c=0.02)
        for x in (-1, 1): rod(0.3, -3.3, -3.0, "C", 10, x)
    if g == 1:
        rod(1.95, -2.5, 2.4, "D", 32); rod(2.1, 1.6, 2.7, "G", 36, c=0.14); rod(2.1, -2.7, -1.7, "G", 36, c=0.14); coils(8, 1.72, -1.6, 1.5)
        for i in range(8): a = (i + 0.5) * TAU / 8; loft([[(*polar(r, a + k), z) for r, k in ((1.93, -0.17), (2.1, -0.17), (2.1, 0), (2.1, 0.17), (1.93, 0.17))] for z in (-1.8, 1.7)], "G")
        rod(1.6, -3.1, -2.6, "S", 24)
    if g == 2:
        lathe([(0.001, -2.6)] + [q for i in range(8) for q in ((1.85, -2.5 + i * 0.56), (2.46, -2.44 + i * 0.56), (2.46, -2.26 + i * 0.56), (1.85, -2.2 + i * 0.56))] + [(1.9, 2.05), (0.001, 2.05)], "G", 36)
        rod(2.15, 2.0, 2.7, "G", 32, c=0.14); rod(1.75, -3.15, -2.5, "D", 24)
        for i in range(3): rod(0.24, -3.6, -3.0, "C", 10, *polar(0.95, i * TAU / 3))
        for i in range(6): rod(0.14, 2.6, 2.85, "S", 6, *polar(1.75, (i + 0.5) * TAU / 6))
    if g == 3:
        rod(1.35, -2.3, 2.3, "D", 28); coils(9, 1.62, -1.55, 1.55)
        for z0, z1 in ((1.65, 2.7), (-2.4, -1.65)): rod(2.2, z0, z1, "G", 40, c=0.14)
        for i in range(9): a = (i + 0.5) * TAU / 9; loft([[(*polar(r, a + k + z * 0.09), z) for r, k in ((1.95, -0.1), (2.3, -0.07), (2.3, 0.07), (1.95, 0.1))] for z in (-1.75, -1.1, -0.4, 0.4, 1.1, 1.75)], "G")
        flat([teeth(36, 2.24, 0.05)], 1.95, 2.35, "A", 0.03)
        shell([(2.2, -3.25), (2.4, -3.25), (2.4, -2.35), (2.2, -2.35)], "G", 36) # the fan
        for i in range(11): spoke([(2.25, -2.85, 0.08, 0.3, 0.35), (1.5, -2.85, 0.08, 0.3, 0.15), (0.6, -2.85, 0.08, 0.3, 0)], i * TAU / 11)
        rod(0.75, -3.35, -2.4, "A", 20)
        for i in range(6): rod(0.14, 2.6, 2.85, "S", 6, *polar(1.8, (i + 0.5) * TAU / 6))
    done(f"motor{g}", burn=(lambda p: (2.7 - p.z) / 4.2) if g == 3 else None)

# What lies on the trail
flat([teeth(26, 2.75, 0.1)], 6.6, 9.6, "G", 0.12); rod(1.25, 9.3, 9.66, "D", 6); lathe([(0.001, 0), (0.8, 0)] + threads(1.25, 0.3, 6.6, 0.7, 0.24) + [(0.001, 6.6)], "G", 22); done("bolt", True)
helix(2.5, 0.48, 0, 11, 5, "G"); done("spring", True)
flat([teeth(16, 5, 0.55), circle(1.1, 18)] + [circle(0.85, 14, *polar(2.9, i * TAU / 6)) for i in range(6)], -0.9, 0.9, "G", 0.14)
flat([circle(2, 28), circle(1.1, 18)], -1.5, 1.5, "A", 0.12)
done("gear")

bpy.ops.object.select_all(action="SELECT")
tri = lambda o: sum(len(p.vertices) - 2 for p in o.data.polygons)
print(", ".join(f"{o.name} {tri(o)}" for o in bpy.data.objects))
bpy.ops.export_scene.gltf(filepath=ARGS["out"], export_format="GLB", export_yup=False, export_texcoords=False, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_animations=False, export_skins=False, export_morph=False)
