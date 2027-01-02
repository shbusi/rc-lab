"""Three body ideas to choose from: ridge, dune and vector. Sketches: not in the game yet, and vector still has a gap to close.

Usage: three.py <folder from setup.sh> <work folder> [ridge+dune+vector]     Each is written as body2, so make one at a time to try it in the game.
"""
from form import *
AX = 15.5
at = lambda x, y, z, turn=None: Matrix.Translation((x, y, z)) @ (np.eye(4) if turn is None else turn)
FWD, AFT = Matrix.Rotation(math.pi / 2, "Y"), Matrix.Rotation(-math.pi / 2, "Y")
bow_at = lambda o, m: o.transform(m)
class Body:
    def __init__(s, hull, cab): s.h, s.c, s.defs, s.cutP, s.cutD, s.glassy, s.bed = hull, cab, [], [], [], [], ""; s.n = 0
    def var(s, made): s.n += 1; s.defs.append(f"_v{s.n} = {made}"); return f"_v{s.n}"
    def start(s):
        h, c = s.h, s.c; s.H, s.H1, s.H2 = s.var(h.solid()), s.var(h.solid(0.17)), s.var(h.solid(0.26)); s.G, s.G1, s.G2 = s.var(c.solid()), s.var(c.solid(0.24)), s.var(c.solid(0.34)); s.Gr = s.var(c.solid(0.1))
        s.wells = [prism([circle(6.6, cx)], -20, 20, "z") for cx in (-AX, AX)]; s.wells2 = [prism([circle(6.72, cx)], -20, 20, "z") for cx in (-AX, AX)]
    def groove(s, loops, lo, hi, axis): s.cutP.append(f"({s.var(prism(loops, lo, hi, axis))} - {s.H2})")
    def line(s, pts_, lo, hi, axis, w=0.15): s.groove([ribbon(pts_, w)], lo, hi, axis)
    def loop(s, poly, r, lo, hi, axis, w=0.15): s.groove([around(poly, r), around(inset(poly, w), [max(0.05, q - w) for q in r] if isinstance(r, list) else max(0.05, r - w))], lo, hi, axis)
    def window(s, poly, r, lo, hi, axis, rim=0.24):
        small = [max(0.1, q - rim) for q in r] if isinstance(r, list) else max(0.1, r - rim)
        s.glassy.append(s.var(f"{prism([around(poly, r)], lo, hi, axis)} | cut({s.G2})")); put(f"({prism([around(poly, r), around(inset(poly, rim), small)], lo, hi, axis)}) * {s.Gr}", "D")
    def pocket(s, poly, r, deep, tail=False): # a hole in the nose or tail; its floor is dark and follows the face
        p = prism([around(poly, r)], *((-40, -14) if tail else (14, 40)), "x"); d = 1 if tail else -1; f = s.var(f"{s.H} | move({n_(d * deep)}, 0, 0)"); hole = s.var(f"({p}) - {f}"); s.cutP.append(hole); s.cutD.append(hole); q = prism([around(inset(poly, -0.12), r)], *((-40, -14) if tail else (14, 40)), "x"); put(f"(({q}) * {s.var(f'{s.H1} | move({n_(d * (deep - 0.3))}, 0, 0)')})", "D")
    def finish(s, name, more_cut=()):
        cut = lambda a, l: f"({a}" + (f" | cut(union({', '.join(l)}))" if l else "") + ")"
        put(cut(s.H, s.cutP + s.wells + list(more_cut)), "P"); put(cut(s.H1, s.cutD + s.wells2 + list(more_cut)), "D")
        put(cut(s.G, s.glassy), "P"); put(s.G1, "W")
        kit.done(name); nm, text, *rest = kit.parts[-1]; kit.parts[-1] = (nm, "\n".join(s.defs) + "\n" + text, *rest)
def circle(r, x=0, y=-0.7, n=72): return [(x + r * math.cos(i * TAU / n), y + r * math.sin(i * TAU / n)) for i in range(n)]
def flares(h, out, thick, mat, bolts=0, end=(0.02, 0.98), square=0): # a lip that grows out of each arch
    for cx in (-AX, AX):
        for sd in (1, -1):
            rows = []
            for a in np.linspace(math.pi * (end[0] if cx < 0 else 0.11), math.pi * (end[1] if cx > 0 else 0.89), 41):
                k = 1 + square * (1 - abs(math.cos(2 * a)) ** 1.0) * 0.5; c, s_ = math.cos(a), math.sin(a); fade = 0.55 + 0.45 * math.sin(a)
                P = lambda r, z: (cx + r * c, -0.7 + r * s_, sd * z); rr = 6.5; o = out * fade; t = thick * (0.8 + 0.2 * math.sin(a)) * k
                wi, wo = h.skin(*P(rr, 0)[:2]), h.skin(*P(rr + t, 0)[:2])
                rows.append([P(rr, wi - 1.6), P(rr, wi + o * 0.9), P(rr + 0.06, wi + o), P(rr + 0.22, wi + o + 0.05), P(rr + t * 0.55, (wi + wo) / 2 + o * 0.86), P(rr + t * 0.85, wo + o * 0.5), P(rr + t, wo + 0.1), P(rr + t, wo - 0.9)])
            loft(rows, mat)
            for a in np.linspace(0.14, 0.86, bolts) * math.pi if bolts else ():
                r = 6.5 + thick * 0.62; x, y = cx + r * math.cos(a), -0.7 + r * math.sin(a); z = h.skin(x, y) + out * (0.55 + 0.45 * math.sin(a)) * 0.78; o = rod(0.24, 0, 0.3, "S", 6, c=0.05); o.transform(at(x, y, sd * z, Matrix.Rotation(0 if sd > 0 else math.pi, "X")))
def lamp_round(x, y, z, r, aft=False): # a deep bowl, a lens and a light ring
    k = len(pile); shell([(r - 0.14, -0.9), (r + 0.1, -0.9), (r + 0.1, 0.16), (r, 0.24), (r - 0.14, 0.14)], "S", 40); lathe([(0.3, -0.95), (r * 0.5, -0.88), (r * 0.82, -0.55), (r - 0.12, -0.05), (r - 0.12, -0.98), (0.3, -1.0)][:4] + [(r - 0.12, -1.1)], "S", 40)
    if not aft: shell([(r * 0.66, -0.3), (r * 0.84, -0.3), (r * 0.84, -0.06), (r * 0.66, -0.06)], "L", 40); ball(r * 0.44, 0, 0, -0.5, "W", seg=28); ring(r * 0.47, 0.07, -0.36, "S", seg=32)
    for o in pile[k:]: o.transform(at(x, y, z, FWD))
def strip(h, zs, y, half, deep, mat, tail=False, rise=0, pts_n=26, thick=0.3): # a bar that follows the nose or tail
    rows = []; d = 1 if tail else -1
    for z in np.linspace(*zs, pts_n): yy = y + rise * abs(z); x = h.face(z, yy, tail) + d * deep; t = thick; rows.append([(x, yy - half, z), (x - d * t * 0.8, yy - half, z), (x - d * t, yy - half * 0.5, z), (x - d * t, yy + half * 0.5, z), (x - d * t * 0.8, yy + half, z), (x, yy + half, z)])
    loft(rows, mat)
def mirrors(h, x, y, z, mat="P"):
    for s_ in (-1, 1):
        o = ball(1, 0, 0, 0, mat, 0.62, 0.72, 1.05, 24, 14); o.transform(at(x, y, s_ * (z + 1.35))); o = ball(1, 0, 0, 0, "W", 0.14, 0.52, 0.82, 20, 10); o.transform(at(x - 0.56, y, s_ * (z + 1.38)))
        tube((x + 0.1, y - 0.55, s_ * (z - 0.4)), (x, y - 0.25, s_ * (z + 0.8)), 0.17, "D", 10)
def handles(b, xs, y, w=1.9):
    for x in xs:
        z = b.h.side(x, y); q = [(x - w / 2, y - 0.3), (x + w / 2, y - 0.3), (x + w / 2, y + 0.3), (x - w / 2, y + 0.3)]; b.cutP.append(f"({b.var(prism([around(q, 0.28)], -20, 20, 'z'))} - {b.H2})")
        for s_ in (-1, 1): o = flat([around([(-w / 2 + 0.12, -0.11), (w / 2 - 0.35, -0.11), (w / 2 - 0.35, 0.13), (-w / 2 + 0.12, 0.13)], 0.08)], -0.1, 0.1, "S", 0.04); o.transform(at(x, y + 0.03, s_ * (z + 0.02)))
def wipers(c, y, zs, lean_=1):
    for z in zs: f = lambda yy, zz: c.front(yy) * 1 - 0.0 + 0.1 - 0.28 * (abs(zz) / 8) ** 2; tube((f(y, z), y, z), (f(y + 0.5, z + 5 * lean_), y + 0.55, z + 5 * lean_), 0.09, "D", 8)

def ridge(name): # upright, square shoulders, a long roof
    h = Hull(front=23.4, back=-23.4, bow=1.0, tailbow=0.5, sill=curve([(-24, 0.9), (-20, 0.1), (20, 0.1), (24, 1.2)]), sh=curve([(-24, 8.9), (0, 8.9), (12, 8.9), (21, 8.5), (24, 8.2)]), top=curve([(-24, 9.5), (8, 9.7), (14, 9.55), (21, 9.0), (24, 8.5)]), w=curve([(-24, 10.0), (-20, 10.4), (0, 10.5), (18, 10.4), (24, 9.9)]),
             ridge=lambda x: 0.28 * step(7, 11, x) * (1 - step(20, 23, x)), dome=lambda x: 0.32 * step(9, 12, x) * (1 - step(19, 22, x)), crown=0.35, soft=0.9, bulge=0.9, reach=3.4, lip=0.9, tuck=0.45)
    c = Cab(base=7.6, roof=15.3, mid=-7, n=10, soft=0.8, crown=0.4, front=curve([(7.6, 9.9), (9.5, 9.0), (14.5, 6.5), (15.4, 6.0)]), rear=curve([(7.6, -22.6), (9.5, -22.5), (15.4, -21.6)]), wide=curve([(7.6, 9.9), (9.5, 9.75), (15.4, 8.75)]))
    b = Body(h, c); b.start()
    b.window([(7.3, 9.95), (5.2, 14.3), (-1.2, 14.3), (-1.2, 9.95)], [0.5, 0.5, 0.35, 0.35], -20, 20, "z"); b.window([(-2.3, 9.95), (-2.3, 14.3), (-10.4, 14.3), (-10.4, 9.95)], [0.35, 0.35, 0.35, 1.0], -20, 20, "z"); b.window([(-11.6, 9.95), (-11.6, 14.3), (-20.3, 14.3), (-20.6, 9.95)], [0.8, 0.35, 0.7, 0.7], -20, 20, "z")
    b.window([(-8.9, 10.2), (8.9, 10.2), (8.1, 14.35), (-8.1, 14.35)], 0.7, 0, 30, "x"); b.window([(-8.0, 10.1), (8.0, 10.1), (7.5, 14.2), (-7.5, 14.2)], 0.8, -40, -16, "x")
    b.loop([(8.2, 1.3), (8.2, 9.6), (-1.7, 9.6), (-1.7, 1.3)], [0.9, 0.2, 0.2, 0.5], -20, 20, "z"); b.loop([(-1.85, 1.3), (-1.85, 9.6), (-11, 9.6), (-11, 6.4), (-8.2, 1.3)], [0.5, 0.2, 0.2, 1.5, 0.9], -20, 20, "z")
    b.loop([(10.2, -8.6), (22.0, -8.3), (22.0, 8.3), (10.2, 8.6)], 0.5, 7, 20, "y"); b.loop([(-7.8, 1.6), (7.8, 1.6), (7.8, 9.4), (-7.8, 9.4)], 0.6, -40, -20, "x")
    handles(b, (-0.2, -9.2), 7.3)
    b.pocket([(-9.0, 3.4), (9.0, 3.4), (9.0, 7.4), (-9.0, 7.4)], 1.1, 1.0)
    for s_ in (-1, 1): lamp_round(h.face(s_ * 6.9, 5.4) - 0.1, 5.4, s_ * 6.9, 1.62)
    for i in range(7): z = (i - 3) * 1.32; o = flat([around([(-0.24, -1.55), (0.24, -1.55), (0.24, 1.55), (-0.24, 1.55)], 0.2)], -0.35, 0.35, "P", 0.1); o.transform(at(h.face(z, 5.4) - 0.5, 5.4, z, FWD))
    strip(h, (-4.9, 4.9), 7.05, 0.16, 0.5, "S"); strip(h, (-4.9, 4.9), 3.75, 0.16, 0.5, "S")
    for s_ in (-1, 1):
        b.pocket([(s_ * 8.5, 4.2), (s_ * 9.75, 4.2), (s_ * 9.75, 8.0), (s_ * 8.5, 8.0)], 0.4, 0.6, True)
        for y in (5.0, 6.1, 7.2): strip(h, (s_ * 8.72, s_ * 9.5), y, 0.4, 0.45, "T" if y != 6.1 else "H", True, thick=0.25, pts_n=6)
    flares(h, 1.9, 1.35, "D", 7)
    for s_ in (-1, 1): # roof rails, sill step, spare wheel feet
        rows = [(x, 15.55 + 0.55 * math.sin(math.pi * min(1, max(0, (x + 20.5) / 24.5))) ** 0.35, s_ * 7.7) for x in np.linspace(-20.5, 4, 24)]
        for p, q in zip(rows, rows[1:]): tube(p, q, 0.24, "D", 10, 1)
        o = flat([around([(-7.6, -0.9), (7.6, -0.9), (7.9, 0.5), (-7.9, 0.5)], 0.3)], -0.5, 0.5, "D", 0.15); o.transform(at(0, 0, s_ * 11.0))
        for i in range(6): box_(-6 + i * 2.2, 0.55, s_ * 11.0, 1.5, 0.12, 0.6, "S")
    for i in range(5): x = -18 + i * 4.9; tube((x, 16.02, -7.7), (x, 16.02, 7.7), 0.17, "D", 8)
    k = len(pile); spare(0.68); [o.transform(at(-25.0, 7.0, 1.2, AFT)) for o in pile[k:]]
    mirrors(h, 7.5, 10.5, 9.5, "D"); wipers(c, 10.15, (-5.6, 0.6)); tube((9.0, 9.9, 9.0), (7.6, 17.5, 9.2), 0.07, "D", 6)
    b.finish(name)
def box_(x, y, z, w, hh, d, mat, b=0.04): o = flat([around([(-w / 2, -hh / 2), (w / 2, -hh / 2), (w / 2, hh / 2), (-w / 2, hh / 2)], 0.05, 3)], -d / 2, d / 2, mat, b); o.transform(at(x, y, z)); return o
def spare(k): # a small tyre on a rim, facing z
    shell([(3.1 * k, -1.9 * k), (4.9 * k, -2.1 * k), (5.5 * k, -1.5 * k), (5.6 * k, 0), (5.5 * k, 1.5 * k), (4.9 * k, 2.1 * k), (3.1 * k, 1.9 * k)], "#1a1d26", 48)
    for i in range(24):
        for s_ in (-1, 1): a = (i + s_ * 0.25) * TAU / 24; o = flat([[(-0.5 * k, -0.3 * k), (0.5 * k, -0.3 * k), (0.4 * k, 0.3 * k), (-0.4 * k, 0.3 * k)]], -0.7 * k, 0.7 * k, "#1a1d26", 0.04); o.transform(Matrix.Rotation(a, "Z") @ at(0, 5.6 * k, s_ * 0.85 * k))
    shell([(2.7 * k, 0.9 * k), (3.15 * k, 1.5 * k), (3.15 * k, 1.95 * k), (2.85 * k, 1.9 * k), (2.5 * k, 1.0 * k)], "S", 40); lathe([(0.0, 0.5 * k), (2.8 * k, 0.5 * k), (2.8 * k, 0.9 * k), (0.9 * k, 1.2 * k), (0.7 * k, 1.5 * k), (0, 1.5 * k)], "D", 36)
    for i in range(6): a = i * TAU / 6; o = flat([around([(0.6 * k, -0.42 * k), (2.9 * k, -0.28 * k), (2.9 * k, 0.28 * k), (0.6 * k, 0.42 * k)], 0.1, 4)], 1.0 * k, 1.45 * k, "S", 0.08); o.transform(Matrix.Rotation(a, "Z"))
def dune(name): # a desert pickup: short cab, big shoulders, open bed
    h = Hull(front=23.6, back=-23.2, bow=2.6, tailbow=0.8, sill=curve([(-24, 2.0), (-20, 0.4), (-8, 0), (18, 0.1), (24, 1.3)]), sh=curve([(-24, 9.0), (-15, 9.0), (-4, 8.3), (8, 8.1), (16, 7.7), (24, 6.0)]), top=curve([(-24, 9.5), (-8, 9.1), (8, 9.1), (13, 8.7), (19, 7.6), (24, 6.1)]), w=curve([(-24, 9.9), (-15, 10.3), (0, 9.7), (15, 10.2), (24, 9.2)]),
             ridge=lambda x: 0.75 * (1 - step(7, 12, abs(x - 15.5))), dome=lambda x: 0.55 * step(7, 11, x) * (1 - step(17, 22.5, x)), crown=0.5, soft=1.5, bulge=1.9, reach=5.2, lip=1.2, tuck=1.0, crease=0.3)
    c = Cab(base=6.5, roof=14.0, mid=-1, n=6, soft=1.1, crown=0.5, slope=0.02, pin=0.05, front=curve([(6.5, 12.6), (9, 10.6), (13, 5.0), (14.1, 3.6)]), rear=curve([(6.5, -8.6), (9, -8.3), (14.1, -6.6)]), wide=curve([(6.5, 9.4), (9, 9.0), (14.1, 7.5)]))
    b = Body(h, c); b.start()
    b.window([(8.0, 9.35), (4.3, 12.95), (-0.9, 13.0), (-0.9, 9.2)], [0.35, 0.6, 0.3, 0.4], -20, 20, "z"); b.window([(-1.8, 9.2), (-1.8, 13.0), (-5.5, 12.85), (-6.9, 9.3)], [0.4, 0.3, 0.7, 0.6], -20, 20, "z")
    b.window([(-8.0, 9.5), (8.0, 9.5), (6.7, 13.1), (-6.7, 13.1)], 0.7, 0, 30, "x"); b.window([(-7.0, 9.9), (7.0, 9.9), (6.4, 12.8), (-6.4, 12.8)], 0.7, -40, -3, "x")
    b.loop([(7.7, 1.2), (8.3, 9.0), (-1.3, 9.0), (-1.3, 1.2)], [1.2, 0.2, 0.2, 0.6], -20, 20, "z"); b.loop([(-1.45, 1.2), (-1.45, 9.0), (-7.4, 9.0), (-7.4, 1.2)], [0.6, 0.2, 0.2, 1.0], -20, 20, "z")
    b.line([(11.6, -7.6), (21.0, -6.2), (21.6, 0), (21.0, 6.2), (11.6, 7.6)], 5, 20, "y"); handles(b, (0.2, -6.0), 7.1)
    bed = b.var(prism([around([(-21.9, -8.3), (-9.3, -8.3), (-9.3, 8.3), (-21.9, 8.3)], 0.8)], 6.3, 30, "y")); lining = b.var(prism([around([(-22.0, -8.4), (-9.2, -8.4), (-9.2, 8.4), (-22.0, 8.4)], 0.85), around([(-21.75, -8.15), (-9.45, -8.15), (-9.45, 8.15), (-21.75, 8.15)], 0.7)], 6.2, 20, "y"))
    put(f"({lining}) * {b.H1}", "D"); put(prism([around([(-22.0, -8.4), (-9.2, -8.4), (-9.2, 8.4), (-22.0, 8.4)], 0.85)], 6.1, 6.45, "y"), "D")
    for i in range(9): box_(-15.6, 6.5, -7 + i * 1.75, 11.6, 0.25, 0.5, "D")
    b.pocket([(-8.9, 4.5), (8.9, 4.5), (8.5, 5.75), (-8.5, 5.75)], 0.5, 0.7); b.pocket([(-7.0, 1.9), (7.0, 1.9), (7.9, 3.9), (-7.9, 3.9)], 0.6, 0.9)
    strip(h, (-8.3, 8.3), 5.42, 0.1, 0.42, "L")
    for s_ in (-1, 1):
        for i in range(3):
            z = s_ * (4.9 + i * 1.35); k = len(pile); ball(0.42, 0, 0, 0, "W", seg=24); ring(0.48, 0.09, 0.05, "S", seg=28); [o.transform(at(h.face(z, 4.95) - 0.55, 4.93, z, FWD)) for o in pile[k:]]
    for i in range(15): z = -7 + i; o = flat([around([(-0.13, -0.95), (0.13, -0.95), (0.13, 0.95), (-0.13, 0.95)], 0.1, 3)], -0.25, 0.25, "D", 0.05); o.transform(at(h.face(z, 2.9) - 0.55, 2.9, z, FWD @ Matrix.Rotation(0.5, "Z")))
    strip(h, (-7.0, 7.0), 2.9, 0.08, 0.35, "S")
    b.pocket([(-9.2, 6.7), (9.2, 6.7), (9.2, 7.9), (-9.2, 7.9)], 0.4, 0.6, True); strip(h, (-8.8, 8.8), 7.3, 0.22, 0.45, "T", True, thick=0.28); b.loop([(-7.6, 2.2), (7.6, 2.2), (7.6, 6.2), (-7.6, 6.2)], 0.5, -40, -18, "x")
    flares(h, 1.7, 1.1, "D", 0)
    for s_ in (-1, 1): # side steps, a roll hoop and a light bar
        cage_([(8.0, -0.2, s_ * 9.6), (6.6, -0.9, s_ * 11.4), (-6.6, -0.9, s_ * 11.4), (-8.0, -0.2, s_ * 9.6)], 0.42, "D"); cage_([(-10.2, 6.5, s_ * 7.2), (-10.2, 13.0, s_ * 6.4), (-10.4, 13.9, s_ * 5.4), (-10.4, 13.9, 0)], 0.42, "D"); cage_([(-10.3, 13.3, s_ * 6.2), (-20.5, 7.2, s_ * 7.3)], 0.36, "D")
    k = len(pile); spare(0.84); [o.transform(at(-15.8, 9.0, 0, Matrix.Rotation(-math.pi / 2 + 0.42, "X") if False else Matrix.Rotation(-0.55, "Z") @ Matrix.Rotation(-math.pi / 2, "X"))) for o in pile[k:]]
    o = flat([around([(-0.55, -0.45), (0.6, -0.45), (0.6, 0.45), (-0.55, 0.45)], 0.2)], -5.8, 5.8, "D", 0.1); o.transform(at(3.4, 15.0, 0))
    for i in range(8): z = -4.9 + i * 1.4; box_(4.05, 15.0, z, 0.12, 0.56, 1.1, "L")
    for s_ in (-1, 1): tube((3.3, 14.1, s_ * 4.6), (3.4, 14.7, s_ * 4.6), 0.2, "D", 8)
    mirrors(h, 7.6, 9.7, 8.9, "D"); wipers(c, 9.35, (-5.2, 0.5)); scoop(h, 9.2)
    b.finish(name, [bed])
def cage_(points, r, mat):
    for p, q in zip(points, points[1:]): tube(p, q, r, mat, 14, 1)
    for p in points: ball(r, *p, mat, seg=14, rings=8)
def scoop(h, x0): # two vents on the hood
    for s_ in (-1, 1):
        for i in range(4): x = x0 + 4.2 + i * 1.0; y = h.top(x) + h.dome(x) * 0 + h.ridge(x) * 0.1 - 0.12; o = box_(0, 0, 0, 0.62, 0.3, 2.4, "D"); o.transform(at(x, y, s_ * 5.0, Matrix.Rotation(-0.25, "Z")))
def vector(name): # low nose, cabin like a drop, a kicked-up tail
    h = Hull(front=24.2, back=-23.6, bow=3.6, tailbow=1.7, sill=curve([(-24, 2.4), (-20, 0.5), (0, -0.2), (18, -0.1), (24.5, 1.0)]), sh=curve([(-24, 9.2), (-15.5, 8.7), (-3, 7.4), (8, 7.3), (15.5, 7.2), (24.5, 4.0)]), top=curve([(-24, 10.1), (-21.5, 9.7), (-17, 9.1), (-6, 8.6), (8, 8.6), (13, 8.3), (18, 7.0), (24.5, 4.2)]), w=curve([(-24, 9.5), (-15.5, 10.6), (-1, 9.2), (15.5, 10.1), (24.5, 8.6)]),
             ridge=lambda x: 1.0 * (1 - step(4, 10, abs(x - 14.8))) + 0.5 * (1 - step(3, 9, abs(x + 15))), dome=lambda x: 0, crown=0.7, soft=1.9, bulge=2.7, reach=6.0, lip=1.2, tuck=1.0, crease=0.22)
    c = Cab(base=6.2, roof=13.2, mid=-3, n=3.8, soft=0.55, crown=0.75, slope=0.0, pin=0.16, front=curve([(6.2, 14.2), (8.4, 11.4), (11, 5.9), (13.3, 1.2)]), rear=curve([(6.2, -23.0), (9, -20.6), (11.6, -12.4), (13.3, -6.2)]), wide=curve([(6.2, 9.4), (8.4, 8.9), (13.3, 6.4)]))
    b = Body(h, c); b.start()
    b.window([(7.6, 8.75), (2.3, 12.05), (-3.6, 12.2), (-3.6, 8.9)], [0.3, 1.2, 0.3, 0.3], -20, 20, "z"); b.window([(-4.4, 8.95), (-4.4, 12.2), (-7.6, 11.7), (-13.6, 9.6)], [0.3, 0.3, 1.4, 0.35], -20, 20, "z")
    b.window([(-7.5, 9.1), (7.5, 9.1), (5.0, 12.55), (-5.0, 12.55)], 0.8, 0, 30, "x"); b.window([(-18.0, -4.9), (-8.3, -4.5), (-8.3, 4.5), (-18.0, 4.9)], 0.9, 9, 30, "y")
    b.loop([(7.4, 1.0), (8.6, 8.2), (-3.9, 8.2), (-3.9, 2.8), (-5.0, 1.0)], [1.6, 0.25, 0.25, 1, 0.8], -20, 20, "z"); b.line([(10.6, -7.3), (20.5, -5.2), (22.3, 0), (20.5, 5.2), (10.6, 7.3)], 3, 20, "y"); handles(b, (-2.2,), 6.6, 2.1)
    for s_ in (-1, 1): # slim lights that run into the fender, and air curtains
        b.pocket([(s_ * 3.6, 4.05), (s_ * 9.4, 4.9), (s_ * 9.4, 5.9), (s_ * 3.9, 4.75)], [0.15, 0.3, 0.3, 0.15], 0.6)
        strip(h, (s_ * 4.0, s_ * 8.6), 3.72, 0.1, 0.4, "L", rise=0.155, thick=0.25)
        for i in range(3): z = s_ * (5.6 + i * 1.15); k = len(pile); ball(0.34, 0, 0, 0, "W", seg=22); ring(0.38, 0.07, 0.05, "S", seg=26); y = 3.95 + 0.155 * abs(z); [o.transform(at(h.face(z, y + 0.1) - 0.45, y + 0.12, z, FWD)) for o in pile[k:]]
    b.pocket([(-6.2, 1.0), (6.2, 1.0), (5.2, 2.9), (-5.2, 2.9)], 0.6, 1.1)
    for y in (1.5, 2.0, 2.5): strip(h, (-5.3, 5.3), y, 0.07, 0.6, "D", thick=0.3)
    b.pocket([(-9.0, 7.5), (9.0, 7.5), (8.8, 8.5), (-8.8, 8.5)], 0.45, 0.5, True); strip(h, (-8.5, 8.5), 8.0, 0.17, 0.36, "T", True, thick=0.25); b.pocket([(-6.5, 2.9), (6.5, 2.9), (7.4, 5.0), (-7.4, 5.0)], 0.5, 0.9, True)
    for z in range(-5, 6, 2): o = flat([around([(-0.9, -0.9), (0.9, -0.9), (0.9, 0.9), (-0.9, 0.9)], 0.3, 4)], -0.12, 0.12, "D", 0.05); o.transform(at(h.face(z, 3.9, True) + 0.1, 3.7, z))
    for s_ in (-1, 1): # a sill blade
        rows = [[(x, -0.9, s_ * 9.4), (x, -0.65, s_ * (9.4 + w)), (x, -0.4, s_ * (9.4 + w)), (x, 0.3, s_ * 9.2)] for x, w in zip(np.linspace(-8.3, 8.3, 20), 1.0 + 0.9 * np.linspace(1, 0, 20) ** 1.5)]; loft(rows, "D")
    flares(h, 0.5, 0.5, "D", 0)
    mirrors(h, 6.6, 8.9, 8.1, "P"); wipers(c, 8.95, (-4.8, 0.3))
    b.finish(name)
if __name__ == "__main__":
    import time; t = time.time(); want = sys.argv[3].split("+") if len(sys.argv) > 3 else ["ridge", "dune", "vector"]
    for f in want: globals()[f]("body2")
    loose(sys.argv[1], sys.argv[2], {f"{sys.argv[2]}/ideas.glb": None}); print(round(time.time() - t, 1), "s")
