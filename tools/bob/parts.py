#!/usr/bin/env python3
"""Models the graded truck parts, the pieces on the trail and the roof toppers for build.html, and writes them to one GLB.
The parts for fuels.html go to fuel-parts.glb beside it, with the few truck parts that page needs, and the pieces for bodies.html to body-parts.glb.

Usage: tools/bob/parts.py <folder from setup.sh> <out.glb>     (needs numpy)
Axes and sizes are the game's own: centimetres, y up, z along the axles.
Material names say who colors them in the game: G the grade, A its accent, S plain steel, D dark, C copper,
P the paint the player picks, R and B rubber, W window, H headlight, T tail light, and #rrggbb a fixed color.
Titanium also carries the color of heated metal, painted on its points.
"""
import sys
from kit import *
from tire import tire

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
def spoke(path, a, mat="G", cut=0.3): # path: (radius, z, half width, half thickness, turn) from the rim to the hub
    rows = []
    for r, z, w, t, turn in path:
        k = a + turn; c = min(w, t) * cut * 2; x, y = polar(r, k); tx, ty = -math.sin(k), math.cos(k)
        rows.append([(x + tx * u, y + ty * u, z + v) for u, v in ((w, t - c), (w - c, t), (c - w, t), (-w, t - c), (-w, c - t), (c - w, -t), (w - c, -t), (w, c - t))])
    return loft(rows, mat)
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
across = Matrix.Rotation(math.pi / 2, "X")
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
        for k in range(3): ring(0.3 + 0.07 * k, 0.07, (z0 + z1) / 2, "C", *polar(r + 0.02 + 0.13 * k, i * TAU / n), 10, 5, Matrix.Rotation(i * TAU / n, "Z") @ Matrix.Rotation(math.pi / 2, "Y") @ Matrix.Diagonal(((z1 - z0) / 0.75, 1, 1, 1)))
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

# Bodies: nose at +x, up is y, measured from where the body sits. The sides stay flat at z 10.5, where the game prints the name.
# Molded pickup, steel work truck, aluminum trophy truck, titanium prerunner in a tube cage.
def box(x0, x1, y0, y1, z0, z1, mat, b=0.12): return flat([[(x0, y0), (x1, y0), (x1, y1), (x0, y1)]], z0, z1, mat, b)
def mirror_box(x0, x1, y0, y1, z0, z1, mat, b=0.12): box(x0, x1, y0, y1, z0, z1, mat, b); box(x0, x1, y0, y1, -z1, -z0, mat, b)
def cage(points, r, mat, steps=4): # tubes end to end, with a ball at each corner
    for p, q in zip(points, points[1:]): tube(p, q, r, mat, 8, steps)
    for p in points: ball(r * 1.02, *p, mat, seg=8, rings=4)
both = lambda pts: ([(x, y, z) for x, y, z in pts], [(x, y, -z) for x, y, z in pts])
def flare(wide, mat, thick=0.8, bolts=None): # a lip around each wheel arch
    for cx in (-15.5, 15.5):
        for s_ in (-1, 1):
            rows = []
            for i in range(19):
                a = math.pi * (0.99 - 0.98 * i / 18); rows.append([(cx + r * math.cos(a), -0.6 + r * math.sin(a), s_ * z) for r, z in ((6.5, 10.1), (6.5, 10.5 + wide), (6.5 + thick * 0.5, 10.5 + wide), (6.5 + thick, 10.5 + wide * 0.6), (6.5 + thick * 1.25, 10.1))])
            loft(rows, mat)
            if bolts:
                for i in range(7): a = math.pi * (0.88 - 0.76 * i / 6); q = 6.5 + thick * 0.85; rod(0.2, 10.5 + wide * 0.5, 10.75 + wide * 0.75, bolts, 6, cx + q * math.cos(a), -0.6 + q * math.sin(a), 0.03) if s_ > 0 else rod(0.2, -10.75 - wide * 0.75, -10.5 - wide * 0.5, bolts, 6, cx + q * math.cos(a), -0.6 + q * math.sin(a), 0.03)
TOPS = [
    [(23.4, 0.4), (23.8, 4.4), (22.6, 6.4), (10, 8.4), (4.4, 13.4), (-5.4, 13.6), (-7.4, 8.6), (-23, 8.2)],
    [(23.6, 0.2), (23.9, 5.4), (23, 7.2), (10.4, 8.8), (5.2, 13.6), (-5.4, 13.8), (-7.0, 9.2), (-23.2, 9.0)],
    [(23.6, 0), (24.2, 3.2), (22.6, 5.9), (11.4, 8.5), (4.4, 13.2), (-3.6, 13.5), (-10.5, 9.7), (-23.3, 9.3)],
    [(23.4, -0.2), (24.6, 2.4), (23, 5.2), (12.4, 8.3), (4.8, 13.0), (-3.0, 13.3), (-11.5, 10.3), (-23.5, 10.4)]]
lean = lambda y: 1 - max(0, y - 8.7) * 0.045 # the cab leans in above the doors
def glassy(pts, side): # a window just proud of the leaning cab side
    loft([[(x, y, side * (10.5 * lean(y) + d)) for x, y in pts] for d in (-0.3, 0.06)], "W")
for g in range(4):
    arch = lambda cx: [(cx + 6.6 * math.cos(a), -0.6 + 6.6 * math.sin(a)) for a in [math.pi * (0.97 - 0.94 * i / 24) for i in range(25)]]
    top = TOPS[g]
    hull = flat([[(-23.2, 0.2)] + arch(-15.5) + arch(15.5) + top], -10.5, 10.5, "P", 0.5)
    if g == 1: hull.made += " | cut(box(13.6, 4, 17, at=(-15.3, 9.5, 0)))" # an open bed
    hull.bend = lambda p: (p[0], p[1], p[2] * lean(p[1]))
    hood, roof, back, deck = top[3], top[4], top[5], top[6]
    slope = (roof[1] - hood[1]) / (roof[0] - hood[0]); wx = lambda y: hood[0] + (y - hood[1]) / slope
    y0, y1 = hood[1] + 0.5, roof[1] - 0.6; nx, ny = -slope, 1; k = math.hypot(nx, ny); nx, ny = nx / k, ny / k
    loft([[(wx(y) + nx * d, y + ny * d, z * lean(y)) for y, z in ((y0, -9.3), (y0, 9.3), (y1, 9.1), (y1, -9.1))] for d in (-0.3, 0.08)], "W") # windshield
    bx = lambda y: back[0] + (y - back[1]) * (deck[0] - back[0]) / (deck[1] - back[1]); mid = (roof[0] + back[0]) / 2 - 0.4; lo = max(8.9, deck[1] + 0.2)
    for s_ in (-1, 1):
        glassy([(wx(8.95) - 1.4, 8.95), (wx(y1) - 1.1, y1 - 0.1), (mid + 0.35, y1), (mid + 0.35, 8.95)], s_); glassy([(mid - 0.35, 8.95), (mid - 0.35, y1), (bx(y1) + 1.2, y1), (bx(lo) + 1.5, lo), (bx(lo) + 1.5, 8.95)], s_)
        box(mid - 2.6, mid - 1.2, 7.95, 8.25, s_ * 10.6 - 0.15, s_ * 10.6 + 0.15, "D" if g == 0 else "S" if g == 1 else "A", 0.05) # door handle
    loft([[(bx(y) - d, y + 0.0, z * lean(y)) for y, z in ((lo + 0.5, -7.5), (lo + 0.5, 7.5), (y1, 7.3), (y1, -7.3))] for d in (-0.3, 0.14)], "W") # rear window
    nose = lambda y: top[0][0] + (y - top[0][1]) * (top[1][0] - top[0][0]) / (top[1][1] - top[0][1]) if y < top[1][1] else top[1][0] + (y - top[1][1]) * (top[2][0] - top[1][0]) / (top[2][1] - top[1][1])
    tail = lambda y: -23.2 + (top[-1][0] + 23.2) * (y - 0.2) / (top[-1][1] - 0.2)
    if g == 0:
        box(23.3, 24.0, 1.7, 4.0, -3.9, 3.9, "D"); mirror_box(23.2, 24.1, 3.2, 4.9, 5, 9.2, "H"); mirror_box(-23.5, -22.8, 4.2, 6, 6, 9, "T")
        box(-23.35, -22.8, 2.2, 3.6, -2.6, 2.6, "D")
    if g == 1:
        flare(1.1, "G", 0.7, "S")
        box(23.2, 24.1, 1.2, 5.6, -5.6, 5.6, "D")
        for i in range(5): box(23.9, 24.45, 1.6 + i * 0.85, 2.0 + i * 0.85, -5.4, 5.4, "G", 0.06)
        for s_ in (-1, 1): # round headlights in steel rings
            o = rod(1.35, 0, 0.9, "H", 20, c=0.2); o.transform(Matrix.Translation((23.5, 3.6, s_ * 7.7)) @ Matrix.Rotation(math.pi / 2, "Y")); ring(1.45, 0.22, 0, "G", 24.1, 3.6, 20, 6, Matrix.Translation((0, 0, s_ * 7.7)) @ Matrix.Rotation(math.pi / 2, "Y"))
        mirror_box(-23.75, -23, 3.6, 7.4, 8.2, 9.8, "T"); box(-23.7, -23, 2.6, 7.8, -7.2, 7.2, "P", 0.15); box(-23.95, -23.5, 5.6, 6.3, -2.2, 2.2, "G")
        cage([(-8.9, 7.6, -7.9), (-8.9, 14.3, -7.3), (-8.9, 14.3, 7.3), (-8.9, 7.6, 7.9)], 0.5, "G")
        for side in both([(-8.9, 13.6, 7.3), (-18.5, 7.8, 7.6)]): cage(side, 0.42, "G")
        cage([(-8.9, 11, -7.6), (-8.9, 11, 7.6)], 0.35, "G")
        for z in (-6, -3, 0, 3, 6): box(-22, -8.7, 7.35, 7.75, z - 0.35, z + 0.35, "D", 0.05)
        for side in both([(8.6, -0.3, 10.4), (7.2, -1.3, 12), (-7.2, -1.3, 12), (-8.6, -0.3, 10.4)]): cage(side, 0.5, "G")
    if g == 2:
        flare(2.1, "G", 1.0, "S")
        loft([[(12.2, 8.1, -3.2), (12.2, 8.1, 3.2), (12.2, 10.3, 2.7), (12.2, 10.3, -2.7)], [(15, 7.6, -3.2), (15, 7.6, 3.2), (15, 10.1, 2.7), (15, 10.1, -2.7)], [(20.5, 6.1, -2.2), (20.5, 6.1, 2.2), (20.5, 6.7, 1.8), (20.5, 6.7, -1.8)]], "P") # scoop, open to the windshield
        loft([[(12.1, 8.5, -2.7), (12.1, 8.5, 2.7), (12.1, 9.95, 2.4), (12.1, 9.95, -2.4)], [(12.6, 8.5, -2.7), (12.6, 8.5, 2.7), (12.6, 9.95, 2.4), (12.6, 9.95, -2.4)]], "D")
        box(23.4, 24.05, 0.8, 2.9, -7, 7, "D"); box(23.8, 24.35, 1.6, 2.1, -7, 7, "G", 0.06)
        for s_ in (-1, 1): loft([[(23.0, 4.5, s_ * 3.8), (23.9, 3.2, s_ * 3.8), (23.9, 3.2, s_ * 9.6), (22.8, 5.0, s_ * 9.9)], [(23.6, 4.8, s_ * 3.8), (24.5, 3.5, s_ * 3.8), (24.3, 3.6, s_ * 9.6), (23.2, 5.3, s_ * 9.9)]], "H")
        for i in range(6): x = -12 - i * 1.75; loft([[(x, 9.5, z), (x - 1.35, 9.45, z), (x - 1.35, 10.25, z), (x - 1.1, 10.3, z)] for z in (-6.6, 6.6)], "G") # louvers
        mirror_box(-23.7, -23, 6.2, 7.6, 2.2, 9.6, "T"); box(-23.75, -23, 2.2, 5.4, -7.4, 7.4, "D"); box(-24.0, -23.4, 3.5, 4.1, -7.2, 7.2, "G")
        for s_ in (-1, 1): box(-8.4, 8.4, -0.9, 1.5, s_ * 11 - 0.6, s_ * 11 + 0.6, "G", 0.25); box(-8, 8, 0.1, 0.5, s_ * 11.6 - 0.2, s_ * 11.6 + 0.2, "S", 0.05)
        for side in both([(5.2, 13.9, 7.6), (-3.8, 14.2, 7.5)]): cage(side, 0.36, "G")
        for s_ in (-1, 1): box(6.4, 7.6, 9.1, 10.3, s_ * 11.4 - 1.0, s_ * 11.4 + 1.0, "G", 0.2)
    if g == 3:
        flare(2.9, "G", 1.15, "A")
        for side in both([(21.6, 6.3, 7.2), (12.2, 9.1, 9.9), (4.7, 13.7, 8.7), (-3.2, 14.0, 8.6), (-11.8, 11.2, 9.4), (-22.8, 11.3, 9.2)]): cage(side, 0.46, "G", 6)
        for x, y, z in ((21.6, 6.3, 7.2), (4.7, 13.7, 8.7), (-3.2, 14.0, 8.6), (-22.8, 11.3, 9.2)): cage([(x, y, -z), (x, y, z)], 0.4, "G", 8)
        cage([(-11.8, 11.2, -9.4), (-22.8, 11.3, 9.2)], 0.34, "G", 8); cage([(-11.8, 11.2, 9.4), (-22.8, 11.3, -9.2)], 0.34, "G", 8)
        for x, y, z in ((12.2, 9.1, 9.9), (4.7, 13.7, 8.7), (-3.2, 14.0, 8.6), (-11.8, 11.2, 9.4)):
            for s_ in (-1, 1): ball(0.72, x, y, s_ * z, "A", seg=10)
        for s_ in (-1, 1): # hood vents, slim lights
            for i in range(4): x = 14 + i * 1.5; y = 8.3 - (x - 12.4) * 0.2925; loft([[(x, y - 0.1, s_ * z), (x + 1, y - 0.4, s_ * z), (x + 0.15, y + 0.5, s_ * z)] for z in (2, 5.6)], "A")
            loft([[(23.5, 3.7, s_ * 2.6), (24.4, 2.4, s_ * 2.6), (23.9, 3.0, s_ * 9.9), (23.1, 4.8, s_ * 9.9)], [(24.1, 3.9, s_ * 2.6), (25.0, 2.7, s_ * 2.6), (24.4, 3.3, s_ * 9.9), (23.6, 5.0, s_ * 9.9)]], "H")
        box(23.5, 24.35, 0.2, 1.9, -6.5, 6.5, "D"); box(23.9, 24.6, 0.9, 1.25, -6.5, 6.5, "A", 0.06)
        box(-23.9, -23, 7.9, 9.1, -9.6, 9.6, "T"); box(-23.8, -23, 2.0, 7.1, -8.6, 8.6, "D")
        for s_ in (-1, 1): # twin round cooling ducts, easy to see from behind
            turn = Matrix.Translation((-23.5, 4.6, s_ * 4.6)) @ Matrix.Rotation(-math.pi / 2, "Y")
            n = len(pile); shell([(1.75, -0.4), (2.2, -0.4), (2.2, 1.0), (1.95, 1.2), (1.75, 1.0)], "A", 26)
            for i in range(9): spoke([(1.85, 0.3, 0.09, 0.3, 0.5), (1.1, 0.3, 0.09, 0.3, 0.2), (0.4, 0.3, 0.09, 0.3, 0)], i * TAU / 9, "G")
            rod(0.5, -0.2, 0.9, "A", 14)
            for o in pile[n:]: o.transform(turn)
            loft([[(-8.4, -1, s_ * 10.3), (-8.4, 1.4, s_ * 10.3), (-8.4, 0.2, s_ * 12.6)], [(8.4, -1, s_ * 10.3), (8.4, 1.4, s_ * 10.3), (8.4, 0.2, s_ * 12.6)]], "G"); box(-8, 8, 0, 0.4, s_ * 12.5 - 0.25, s_ * 12.5 + 0.25, "A", 0.05)
            loft([[(-14, 10.2, s_ * (9.7 + d)), (-23.4, 10.2, s_ * (9.7 + d)), (-25, 13.9, s_ * (9.5 + d)), (-22, 13.9, s_ * (9.5 + d))] for d in (0, 0.45)], "P") # tail fins
    done(f"body{g}", burn=(lambda p: abs(((p.x + 46) / 8.5) % 2 - 1)) if g == 3 else None)

tire()

# Bumpers, front and rear in one, measured from the middle of the truck at ground level
def bar(pts, h, d, mat): # a bumper bar across the truck; pts: (x, y, z) from side to side
    loft([[(x + u, y + v, z) for u, v in ((-d / 2, h / 2), (d * 0.2, h / 2), (d / 2, h * 0.22), (d / 2, -h * 0.22), (d * 0.2, -h / 2), (-d / 2, -h / 2))] for x, y, z in pts], mat)
for g in range(4):
    for end in (1, -1):
        n = len(pile); light = "H" if end > 0 else "T"
        for s_ in (-1, 1): box(16.5, 26, 3.4, 4.4, s_ * 2.3 - 0.45, s_ * 2.3 + 0.45, "D")
        if g == 0: bar([(24.4, 4.6, -11), (26.2, 4.6, -8.5), (26.8, 4.6, -4), (26.8, 4.6, 4), (26.2, 4.6, 8.5), (24.4, 4.6, 11)], 2.8, 1.8, "G"); box(27.4, 27.9, 4.1, 5.1, -4, 4, "D")
        if g == 1:
            bar([(24.2, 4.8, -12), (26.4, 4.8, -9), (26.4, 4.8, 9), (24.2, 4.8, 12)], 3.0, 1.5, "G")
            cage([(26.6, 6, -6.2), (27.6, 9.6, -5.4), (27.6, 9.6, 5.4), (26.6, 6, 6.2)], 0.55, "G"); cage([(27.1, 7.8, -5.8), (27.1, 7.8, 5.8)], 0.4, "G")
            for i in range(7): z = -7.5 + i * 2.5; o = rod(0.28, 0, 0.35, "S", 6, c=0.04); o.transform(Matrix.Translation((27.05, 4.8, z)) @ Matrix.Rotation(math.pi / 2, "Y"))
            for s_ in (-1, 1): ring(0.8, 0.24, s_ * 9.2, "A", 27.6, 4.2, 14, 6, Matrix.Rotation(0, "X"))
        if g == 2:
            bar([(23.6, 5.2, -12.6), (26.6, 4.9, -9.4), (27.3, 4.9, -4), (27.3, 4.9, 4), (26.6, 4.9, 9.4), (23.6, 5.2, 12.6)], 2.0, 1.3, "G")
            o = flat([[(-7.5, -2.3), (7.5, -2.3), (9, 2.3), (-9, 2.3)]] + [[(x - 0.55, -1.4), (x + 0.55, -1.4), (x + 0.55, 1.4), (x - 0.55, 1.4)] for x in (-6, -3.6, -1.2, 1.2, 3.6, 6)], -0.25, 0.25, "G", 0.06); o.transform(Matrix.Translation((26.2, 2.7, 0)) @ Matrix.Rotation(math.radians(32), "Z") @ Matrix(((0, 0, 1, 0), (0, 1, 0, 0), (1, 0, 0, 0), (0, 0, 0, 1))))
            for s_ in (-1, 1):
                o = flat([[(-1.3, -1.6), (1.3, -1.6), (1.1, 2.6), (-1.1, 2.6)], circle(0.55, 14, 0, 1.4)], -0.3, 0.3, "G", 0.08); o.transform(Matrix.Translation((27.3, 6.6, s_ * 5.6)) ); box(27.6, 28.1, 4.5, 5.3, s_ * 7.6 - 1, s_ * 7.6 + 1, light)
            bar([(27.4, 8.6, -6.4), (27.4, 8.6, 6.4)], 0.9, 0.9, "G"); box(27.7, 28.15, 4.4, 5.4, -3, 3, "S", 0.08)
        if g == 3:
            cage([(23.6, 6.2, -12.8), (26.8, 5.8, -9.6), (27.8, 5.8, -4), (27.8, 5.8, 4), (26.8, 5.8, 9.6), (23.6, 6.2, 12.8)], 0.62, "G", 4)
            cage([(24.6, 2.9, -8.8), (26.6, 2.7, -4), (26.6, 2.7, 4), (24.6, 2.9, 8.8)], 0.5, "G", 4)
            cage([(27.4, 6, -6.6), (26.6, 10, -5), (26.6, 10, 5), (27.4, 6, 6.6)], 0.5, "G", 4)
            for s_ in (-1, 1):
                cage([(27.8, 5.8, s_ * 4), (26.6, 2.7, s_ * 4)], 0.42, "G"); cage([(26.8, 5.8, s_ * 9.6), (24.6, 2.9, s_ * 8.8)], 0.42, "G")
                for q in ((23.6, 6.2, s_ * 12.8), (27.8, 5.8, s_ * 4), (26.6, 2.7, s_ * 4), (26.6, 10, s_ * 5)): ball(0.85, *q, "A", seg=10)
                k = len(pile); rod(1.35, -0.4, 0.7, light, 20, c=0.25); shell([(1.35, -0.9), (1.7, -0.9), (1.7, 0.6), (1.35, 0.6)], "A", 22)
                for o in pile[k:]: o.transform(Matrix.Translation((27.4, 8, s_ * 2.5)) @ Matrix.Rotation(math.pi / 2, "Y"))
            box(26.9, 27.5, 3.2, 5.2, -3.6, 3.6, "D")
        if end < 0:
            for o in pile[n:]: o.transform(Matrix.Rotation(math.pi, "Y"))
    done(f"bumper{g}", burn=(lambda p: abs((abs(p.z) / 4.6) % 2 - 1)) if g == 3 else None)

# What lies on the trail
flat([teeth(26, 2.75, 0.1)], 6.6, 9.6, "G", 0.12); rod(1.25, 9.3, 9.66, "D", 6); lathe([(0.001, 0), (0.8, 0)] + threads(1.25, 0.3, 6.6, 0.7, 0.24) + [(0.001, 6.6)], "G", 22); done("bolt", True)
helix(2.5, 0.48, 0, 11, 5, "G"); done("spring", True)
flat([teeth(16, 5, 0.55), circle(1.1, 18)] + [circle(0.85, 14, *polar(2.9, i * TAU / 6)) for i in range(6)], -0.9, 0.9, "G", 0.14)
flat([circle(2, 28), circle(1.1, 18)], -1.5, 1.5, "A", 0.12)
done("gear")

# Roof toppers to collect, and the crate they come in. Made standing on z 0 and facing +x, about 6 tall.
# The foot tells how rare one is: dark, silver or gold.
def horn(r, p, q, mat, seg=12): # a cone from p to its tip q
    return lathe([(0, 0), (r, 0), (0.02, math.dist(p, q))], mat, seg).transform(Matrix.Aim(p, q))
def upright(loops, x0, x1, mat, bevel=0.08): # an outline of (side, height) points, standing across the truck
    o = flat(loops, x0, x1, mat, bevel); o.transform(Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))); return o
def along(loops, y0, y1, mat, bevel=0.08): # an outline of (forward, height) points, standing along the truck
    o = flat(loops, y0, y1, mat, bevel); o.transform(Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))); return o
def cone():
    box(-1.9, 1.9, -1.9, 1.9, 0.4, 0.9, "#ff6a13", 0.15)
    cut = lambda z: 1.6 - (z - 0.9) * 0.26
    for a, b, m in ((0.9, 2.2, "#ff6a13"), (2.2, 3.5, "#ffffff"), (3.5, 4.3, "#ff6a13"), (4.3, 5.2, "#ffffff"), (5.2, 6.2, "#ff6a13")): lathe([(0.001, a), (cut(a), a), (cut(b), b), (0.001, b)], m, 22)
def duck():
    ball(2.1, -0.1, 0, 2.0, "#ffd400", 1.15, 0.95, 0.78); ball(1.45, 0.9, 0, 4.3, "#ffd400"); horn(0.9, (-1.7, 0, 2.5), (-3.1, 0, 4.0), "#ffd400")
    ball(0.75, 2.35, 0, 4.1, "#ff6a13", 1.1, 1.15, 0.42)
    for s_ in (-1, 1): ball(0.27, 1.95, s_ * 0.68, 4.85, "D", seg=10); ball(1.1, -0.5, s_ * 1.75, 2.3, "#f5b800", 1.25, 0.35, 0.7)
def burger():
    lathe([(0.001, 0.4), (1.9, 0.4), (2.25, 0.8), (2.25, 1.4), (0.001, 1.4)], "#e09a45", 24); lathe([(0.001, 1.4), (2.5, 1.45), (2.5, 2.2), (0.001, 2.25)], "#6b3218", 24)
    box(-1.95, 1.95, -1.95, 1.95, 2.25, 2.5, "#ffc400", 0.06); shell([(1.6, 2.5), (2.75, 2.45), (2.65, 2.85), (1.6, 2.85)], "#3fb34a", 14); lathe([(0.001, 2.8), (2.1, 2.8), (2.1, 3.2), (0.001, 3.2)], "#e0182d", 24)
    lathe([(0.001, 3.2), (2.35, 3.2), (2.4, 3.7), (2.05, 4.6), (1.3, 5.2), (0.001, 5.45)], "#e09a45", 24)
    for i in range(11): a, q = i * 2.4, 0.5 + 0.13 * i; ball(0.17, q * math.cos(a), q * math.sin(a), 5.5 - q * q * 0.235, "#fff0c4", 1, 1, 0.7, 6)
def donut():
    turn = Matrix.Translation((0, 0, 3.3)) @ Matrix.Rotation(math.pi / 2, "Y")
    ring(1.85, 1.05, 0, "#dd9a4e", seg=26, sides=12, turn=turn)
    for s_ in (-1, 1): ring(1.85, 0.95, 0, "#ff6fae", seg=26, sides=12, turn=turn @ Matrix.Translation((0, 0, s_ * 0.3)))
    for s_ in (-1, 1):
        for i in range(12): a = i * TAU / 12 + 0.2 * s_; q = 1.85 + 0.4 * math.sin(i * 2.3); b_ = a + i * 1.7; c = np.array((s_ * 1.24, q * math.cos(a), 3.3 + q * math.sin(a))); d = np.array((0, math.cos(b_), math.sin(b_))) * 0.3; tube(c - d, c + d, 0.12, ("#ffffff", "#ffd400", "#0bb3d9")[i % 3], 6, 1)
def cactus():
    lathe([(0.001, 0.4), (1.3, 0.4), (1.75, 1.7), (1.9, 1.7), (1.9, 2.2), (0.001, 2.2)], "#d9663a", 20)
    def arm(points, r): cage(points, r, "#2f9e57", 2)
    arm([(0, 0, 2), (0, 0, 5.7)], 1.0); arm([(0, 0.6, 3.5), (0, 2.1, 3.7), (0, 2.1, 5.0)], 0.55); arm([(0, -0.6, 3.0), (0, -2.0, 3.1), (0, -2.0, 4.2)], 0.5)
    for i in range(5): a = i * TAU / 5; ball(0.42, 0.45 * math.cos(a), 0.45 * math.sin(a), 6.75, "#ff6fae", 1, 1, 0.6, 8)
    ball(0.3, 0, 0, 6.9, "#ffd400", seg=8)
def wrench():
    c, q = (0, 5.3), 1.65; jaw = [(c[0] + q * math.cos(a), c[1] + q * math.sin(a)) for a in [math.radians(125 + i * 29) for i in range(11)]]
    upright([jaw + [(0.75, 6.6), (0.75, 5.2), (0, 4.75), (-0.75, 5.2), (-0.75, 6.6)]], -0.42, 0.42, "S"); upright([[(-0.62, 1.5), (0.62, 1.5), (0.62, 4.2), (-0.62, 4.2)]], -0.36, 0.36, "S")
    upright([circle(1.25, 20, 0, 1.55), circle(0.62, 6, 0, 1.55)[::-1]], -0.42, 0.42, "S"); upright([[(-0.3, 2.9), (0.3, 2.9), (0.3, 4.0), (-0.3, 4.0)]], -0.45, 0.45, "#e0182d", 0.04)
def shark():
    along([[(-2.6, 0.4), (2.6, 0.4), (1.7, 1.7), (0.5, 3.6), (-0.8, 5.2), (-2.4, 6.3), (-2.0, 4.6), (-1.9, 3.0), (-2.1, 1.6)]], -0.5, 0.5, "#5f7fa8", 0.35)
    shell([(1.6, 0.4), (2.9, 0.4), (2.7, 0.95), (2.1, 0.7)], "#ffffff", 18); lathe([(0.001, 0.4), (2.2, 0.4), (2.1, 0.75), (0.001, 0.8)], "#0bb3d9", 24)
def rocket():
    lathe([(0.001, 1.6), (1.0, 1.6), (1.35, 2.6), (1.35, 3.9), (1.0, 5.1), (0.001, 5.1)], "#ffffff", 22); lathe([(0.001, 5.1), (1.0, 5.1), (0.6, 6.0), (0.05, 6.8)], "#e0182d", 22); lathe([(0.001, 1.1), (0.95, 1.1), (0.7, 1.6), (0.001, 1.6)], "D", 18); lathe([(0.02, 0.4), (0.7, 0.9), (0.6, 1.2), (0.001, 1.2)], "#ffb000", 12)
    for i in range(4):
        o = along([[(0.9, 1.5), (2.2, 0.6), (2.2, 1.7), (1.2, 3.1)]], -0.14, 0.14, "#e0182d", 0.05); o.transform(Matrix.Rotation(i * TAU / 4 + TAU / 8, "Z"))
    for s_ in (-1, 1): ball(0.62, s_ * 1.22, 0, 3.7, "S", 0.35, 1, 1, 14); ball(0.45, s_ * 1.32, 0, 3.7, "#0bb3d9", 0.4, 1, 1, 12)
def robot():
    box(-0.9, 0.9, -1.35, 1.35, 1.3, 3.5, "#00a3b0", 0.18); box(-1.0, 1.0, -1.5, 1.5, 3.8, 5.9, "S", 0.25); rod(0.5, 3.4, 3.9, "D", 10); rod(0.1, 5.8, 6.6, "D", 6); ball(0.32, 0, 0, 6.8, "#e0182d", seg=10)
    for s_ in (-1, 1):
        ball(0.42, 1.0, s_ * 0.65, 5.05, "#ffd400", 0.5, 1, 1, 12); box(-0.45, 0.5, s_ * 0.7 - 0.38, s_ * 0.7 + 0.38, 0.4, 1.4, "D", 0.1); cage([(0, s_ * 1.5, 3.1), (0.3, s_ * 2.1, 2.4), (1.1, s_ * 2.0, 1.9)], 0.28, "S", 1); box(-0.4, 0.4, s_ * 1.6 - 0.15, s_ * 1.6 + 0.15, 4.5, 5.2, "#e0182d", 0.05)
    box(0.95, 1.08, -0.7, 0.7, 4.15, 4.4, "D", 0.03); box(0.85, 1.0, -0.7, 0.7, 2.2, 3.0, "#ffffff", 0.04); box(-1.0, -0.85, -0.7, 0.7, 1.9, 3.0, "#ffd400", 0.04)
def dino():
    G_ = "#57b947"; ball(1.55, -0.2, 0, 2.6, G_, 1, 0.9, 1.15); ball(1.3, 0.8, 0, 5.0, G_, 1.15, 0.9, 0.82); ball(0.95, 0.35, 0, 3.9, G_); ball(0.8, 1.75, 0, 4.7, G_, 1.1, 1.0, 0.7); ball(1.15, 0.45, 0, 2.5, "#d9f0a3", 0.9, 0.8, 1.15)
    horn(1.1, (-1.0, 0, 2.1), (-3.6, 0, 1.1), G_)
    for s_ in (-1, 1): ball(0.75, 0, s_ * 1.05, 1.3, G_, 1, 0.7, 1.1, 12); ball(0.5, 0.55, s_ * 1.05, 0.65, G_, 1.5, 0.95, 0.55, 10); ball(0.33, 1.45, s_ * 0.85, 5.5, "#ffffff", seg=10); ball(0.19, 1.68, s_ * 0.95, 5.55, "D", seg=8); cage([(0.9, s_ * 0.95, 3.3), (1.65, s_ * 0.85, 3.0)], 0.2, G_, 1)
    for x, z, k in ((0.3, 5.9, 0.8), (-0.45, 4.9, 0.9), (-1.0, 3.9, 1.0), (-1.55, 2.9, 0.9), (-2.1, 2.0, 0.7)): horn(0.42, (x, 0, z), (x - k * 0.75, 0, z + k * 0.75), "#ff6a13", 4)
def trophy():
    lathe([(0.001, 0.4), (1.5, 0.4), (1.5, 1.3), (0.001, 1.3)], "D", 20); lathe([(0.001, 1.3), (1.1, 1.3), (0.9, 1.6), (0.35, 2.0), (0.35, 2.7), (1.3, 3.3), (1.85, 4.4), (2.0, 6.0), (1.75, 6.0), (1.55, 4.6), (0.001, 3.8)], "A", 28)
    for s_ in (-1, 1): cage([(0, s_ * 1.85, 5.5), (0, s_ * 2.75, 5.3), (0, s_ * 2.7, 4.4), (0, s_ * 1.55, 3.8)], 0.2, "A", 2); o = upright([[polar(0.8 if i % 2 == 0 else 0.34, math.pi / 2 + i * math.pi / 5) for i in range(10)]], -0.12, 0.12, "#ffffff", 0.03); o.transform(Matrix.Translation((s_ * 1.93, 0, 4.9)))
def crown():
    shell([(1.75, 0.5), (2.15, 0.5), (2.15, 1.7), (1.75, 1.7)], "A", 30); lathe([(0.001, 0.6), (1.75, 0.6), (1.6, 3.0), (0.9, 3.9), (0.001, 4.1)], "#9b1fd1", 20)
    for i in range(6):
        a = i * TAU / 6; o = upright([[(-1.05, 1.5), (1.05, 1.5), (0.3, 2.9), (0, 4.4), (-0.3, 2.9)]], -0.17, 0.17, "A", 0.06); o.transform(Matrix.Rotation(a, "Z") @ Matrix.Translation((1.95, 0, 0)) @ Matrix.Rotation(0.12, "Y")); ball(0.42, 2.35 * math.cos(a), 2.35 * math.sin(a), 4.7, "#ffffff", seg=10)
        ball(0.36, 2.15 * math.cos(a), 2.15 * math.sin(a), 1.1, ("#e0182d", "#0bb3d9")[i % 2], 1, 1, 1, 8)
    ball(0.55, 0, 0, 4.6, "A", seg=12)
for i, (make_, foot) in enumerate([(cone, "D"), (duck, "D"), (burger, "D"), (donut, "D"), (cactus, "D"), (wrench, "D"), (shark, "S"), (rocket, "S"), (robot, "S"), (dino, "S"), (trophy, "A"), (crown, "A")]):
    rod(1.55, 0, 0.42, foot, 24, c=0.1); make_(); done(f"top{i + 1}", upright=True)
# Three more on a blue foot. No crate holds them: they thank owners whose battery answers were confirmed.
def battery():
    rod(1.75, 0.5, 4.6, "#2fa84f", 28, c=0.25); rod(1.8, 1.0, 1.5, "#ffd400", 28); rod(1.8, 4.1, 4.45, "#ffd400", 28); rod(0.8, 4.5, 5.3, "S", 20, c=0.15)
    for s_ in (-1, 1):
        ball(0.52, 1.5, s_ * 0.66, 3.3, "#ffffff", 0.7, 1, 1.15, 14); ball(0.25, 1.86, s_ * 0.6, 3.3, "D", 0.6, 1, 1.1, 10)
        cage([(0, s_ * 1.6, 2.6), (0.5, s_ * 2.5, 3.1), (0.6, s_ * 2.75, 4.3)], 0.2, "D", 1); ball(0.45, 0.6, s_ * 2.8, 4.5, "#ffffff", seg=10)
    cage([(1.72, -0.55, 2.35), (1.85, -0.2, 2.1), (1.85, 0.2, 2.1), (1.72, 0.55, 2.35)], 0.11, "#ffffff", 1)
def bulb():
    rod(0.95, 0.4, 1.9, "S", 24, c=0.15); [ring(0.98, 0.14, z, "S", seg=24) for z in (0.8, 1.2, 1.6)]
    lathe([(0.001, 1.8), (0.9, 1.8), (1.15, 2.5), (1.9, 3.5), (2.1, 4.4), (1.85, 5.4), (1.1, 6.2), (0.001, 6.45)], "#ffd400", 30)
    for i in range(7):
        a = math.radians(-120 + i * 40); q = lambda r: (0, r * math.sin(a), 4.3 + r * math.cos(a)); tube(q(2.55), q(3.3), 0.2, "#ff6a13", 8, 1) if abs(a) < 2 else None
def owl():
    B_, L_ = "#7a4a24", "#f0d3a0"; ball(1.9, 0, 0, 2.7, B_, 0.95, 1, 1.15); ball(1.45, 0.65, 0, 2.5, L_, 0.95, 0.85, 1.15); ball(1.65, 0.1, 0, 5.0, B_, 0.95, 1.1, 0.85)
    for s_ in (-1, 1):
        ball(0.85, 1.05, s_ * 0.8, 5.15, "#ffffff", 0.6, 1, 1, 16); ball(0.42, 1.52, s_ * 0.75, 5.15, "D", 0.5, 1, 1, 12); ring(0.88, 0.13, 0, "A", turn=Matrix.Translation((1.4, s_ * 0.85, 5.15)) @ Matrix.Rotation(math.pi / 2, "Y"), seg=22)
        horn(0.5, (0.1, s_ * 1.1, 5.9), (0, s_ * 1.6, 7.1), B_, 8); ball(1.2, -0.1, s_ * 1.75, 2.8, "#5c3417", 0.8, 0.4, 1.25, 12); ball(0.45, 1.1, s_ * 0.7, 0.65, "#ff6a13", 1.3, 1, 0.55, 10)
    horn(0.36, (1.35, 0, 4.75), (2.15, 0, 4.3), "#ff6a13", 8)
for i, make_ in enumerate((battery, bulb, owl)): rod(1.55, 0, 0.42, "#0b3bd9", 24, c=0.1); make_(); done(f"top{i + 13}", upright=True)
# The champion's crown, worn by whoever leads the weekly board. It sits on the roof in place of the topper.
shell([(2.9, 0), (3.5, 0), (3.6, 0.35), (3.45, 0.6), (3.45, 1.5), (3.6, 1.75), (3.5, 2.1), (2.9, 2.1)], "A", 40); lathe([(0.001, 0.4), (2.9, 0.4), (3.0, 2.2), (2.5, 3.6), (1.4, 4.4), (0.001, 4.6)], "#e0182d", 28)
for i in range(8):
    a = i * TAU / 8; tall = 5.6 if i % 2 == 0 else 4.3; o = upright([[(-1.25, 1.9), (1.25, 1.9), (0.45, 3.2), (0, tall), (-0.45, 3.2)]], -0.2, 0.2, "A", 0.07); o.transform(Matrix.Rotation(a, "Z") @ Matrix.Translation((3.2, 0, 0)) @ Matrix.Rotation(0.1, "Y"))
    q = 3.2 + tall * 0.1; ball(0.5, q * math.cos(a), q * math.sin(a), tall + 0.2, "A", seg=12); ball(0.42, 3.5 * math.cos(a), 3.5 * math.sin(a), 1.05, ("#ffffff", "#0bb3d9")[i % 2], seg=10)
    cage([(q * 0.84 * math.cos(a), q * 0.84 * math.sin(a), 2.0), (2.5 * math.cos(a), 2.5 * math.sin(a), 4.3), (0, 0, 5.3)], 0.22, "A", 1) if i % 2 == 0 else None
ball(0.8, 0, 0, 5.9, "A", seg=14)
done("champ", upright=True)
box(-4.6, 4.6, -4.6, 4.6, 0.3, 7.2, "#ffd400", 0.3); box(-5, 5, -5, 5, 6.6, 8.6, "#ffd400", 0.3)
for s_ in (0, 1): o = box(-1, 1, -5.15, 5.15, 0.2, 8.8, "#0b3bd9", 0.1); o.transform(Matrix.Rotation(s_ * math.pi / 2, "Z"))
for s_ in (-1, 1): ring(1.5, 0.5, 9.9, "#0b3bd9", 0, s_ * 1.7, turn=Matrix.Rotation(s_ * 0.5, "X") @ Matrix.Rotation(math.pi / 2, "Y"))
ball(0.8, 0, 0, 9.3, "#0b3bd9", seg=10)
done("crate", upright=True)

# Power packs, lying along x on the tray, whose top is at z -1.7: a battery in its strap, and two hydrogen tanks feeding a fuel cell.
side = Matrix.Rotation(math.pi / 2, "Y") # turns something made along z to lie along x
box(-6.2, 6.2, -2.35, 2.35, -1.7, 1.7, "#ff6a13", 0.25); box(-6.26, 6.26, -2.41, 2.41, -0.55, 0.75, "#ffffff", 0.1)
for x in (-3.5, 3.5): box(x - 0.45, x + 0.45, -2.48, 2.48, -1.7, 1.85, "D", 0.1); box(x - 0.6, x + 0.6, 0.6, 1.5, 1.8, 2.0, "S", 0.06)
for y, c in ((-0.9, "T"), (0.5, "D")): cage([(-6, y, 0.9), (-7, y, 1.5), (-8, y * 1.3, 2.0)], 0.3, c, 2)
done("power0", upright=True)
def tanks():
    for y in (-1.2, 1.2):
        o = lathe([(0.001, -2.6), (0.5, -2.55), (0.95, -2.2), (1.12, -1.7), (1.12, 4.6), (0.95, 5.1), (0.5, 5.45), (0.001, 5.5)], "#f4f6fc", 28); o.transform(Matrix.Translation((0.6, y, -0.5)) @ side)
        o = rod(1.16, 0.6, 2.2, "#00a3b0", 28); o.transform(Matrix.Translation((0.6, y, -0.5)) @ side)
        o = rod(0.34, -3.3, -2.5, "S", 12); o.transform(Matrix.Translation((0.6, y, -0.5)) @ side)
        for x in (-0.6, 4.6): ring(1.15, 0.12, 0, "D", turn=Matrix.Translation((x, y, -0.5)) @ side)
    box(-1.2, 5.4, -0.35, 0.35, -1.7, -1.1, "D", 0.08)
    cage([(-2.6, -1.2, -0.5), (-2.6, -1.2, 1.1), (-3.4, -0.5, 1.5)], 0.2, "S", 2); cage([(-2.6, 1.2, -0.5), (-2.6, 1.2, 1.1), (-3.4, 0.5, 1.5)], 0.2, "S", 2)
def cell():
    box(-6.3, -5.9, -2.35, 2.35, -1.7, 2.3, "S", 0.1); box(-3.7, -3.3, -2.35, 2.35, -1.7, 2.3, "S", 0.1) # the cell: thin plates between two ends
    for i in range(7): box(-5.85 + i * 0.3, -5.67 + i * 0.3, -2.15, 2.15, -1.55, 2.1, "D" if i % 2 else "#ffc53a", 0.04)
    for y in (-1.9, 1.9):
        for z in (-1.3, 1.9): o = rod(0.16, -6.45, -3.15, "S", 8); o.transform(Matrix.Translation((0, y, z)) @ side)
    ring(1.35, 0.2, 2.35, "D", -4.8, 0, 28, 8); rod(0.42, 2.1, 2.55, "D", 16, -4.8)
    for i in range(6): o = box(0.3, 1.25, -0.28, 0.28, 2.25, 2.4, "#00a3b0", 0.04); o.transform(Matrix.Translation((-4.8, 0, 0)) @ Matrix.Rotation(i * TAU / 6, "Z"))
tanks(); cell(); done("power1", upright=True)

# What the other kinds of truck carry, for fuels.html. Each is drawn around the place it sits; lay points a shape at the spur gear.
lay = Matrix.Rotation(math.pi / 2, "X")
across_y = lambda r, z0, z1, mat, seg=20, x=0, z=0, c=0.06: rod(r, z0, z1, mat, seg, c=c).transform(Matrix.Translation((x, 0, z)) @ lay)
along_x = lambda r, x0, x1, mat, seg=20, y=0, z=0, c=0.06: rod(r, x0, x1, mat, seg, c=c).transform(Matrix.Translation((0, y, z)) @ side)
tanks(); done("x_h2tanks", upright=True)
cell(); done("x_h2cell", upright=True)
box(-3, 3, -1.1, 1.1, -1.1, 1.1, "#0b3bd9", 0.2); box(-3.05, 3.05, -1.15, 1.15, -0.3, 0.4, "#ffffff", 0.06)
for x in (-1.8, 1.8): box(x - 0.3, x + 0.3, -1.2, 1.2, -1.1, 1.2, "D", 0.08)
done("x_h2pack", upright=True)
box(-2.5, 2.5, -2, 2, -1.4, 0.5, "D", 0.15) # speed control: heat sink and fan
for i in range(8): box(-2.2 + i * 0.6, -1.95 + i * 0.6, -1.8, 1.8, 0.45, 1.15, "S", 0.04)
ring(1.25, 0.18, 1.3, "D", 0, 0, 26, 8); rod(0.4, 1.0, 1.45, "D", 16)
for i in range(5): box(0.3, 1.15, -0.25, 0.25, 1.22, 1.36, "#0b3bd9", 0.04).transform(Matrix.Rotation(i * TAU / 5, "Z"))
for i, m in enumerate(("#0b3bd9", "#f4f6fc", "#ff6a13")): cage([(-2.4, -1 + i * 0.9, -0.3), (-3.4, -1.2 + i * 0.9, 0), (-4.2, -1.9 + i * 0.7, 0.9)], 0.24, m, 2)
done("x_esc", upright=True)
box(-2.6, 2.6, -2, 2, -1.4, 0.7, "D", 0.15); box(-2.7, 2.7, -2.1, 2.1, 0.7, 1.15, "#ff6a13", 0.12); box(-1.6, 1.6, -1.2, 1.2, 1.1, 1.3, "#ffffff", 0.05) # receiver and its own small battery
for x in (-2.2, 2.2):
    for y in (-1.6, 1.6): rod(0.18, 1.1, 1.28, "S", 6, x, y)
tube((2.2, 1.7, 1.1), (2.2, 1.7, 3.0), 0.1, "D", 8, 1); done("x_radio", upright=True)
box(-1.1, 1.1, -1.9, 1.9, -1.1, 0.8, "D", 0.12); box(-1.15, 1.15, -2.5, 2.5, 0.1, 0.35, "D", 0.05); rod(0.5, 0.8, 1.05, "S", 14, 0, -0.8) # servo with its arm and two links
box(-0.3, 0.3, -2.1, 1.1, 1.05, 1.25, "#ffffff", 0.06); cage([(0, -1.9, 1.35), (-1.2, -1.2, 2.2), (-1.9, -0.6, 2.5)], 0.11, "S", 2); cage([(0, 0.9, 1.35), (-2.4, 1.3, 1.1), (-4.4, 1.5, 0.8)], 0.11, "S", 2)
done("x_servo", upright=True)
across_y(1.75, -2.0, -1.55, "S", 36); flat([teeth(40, 1.78, 0.06)], -1.95, -1.6, "S", 0.03).transform(lay) # flywheel, clutch bell and its small gear
shell([(1.0, -1.35), (1.3, -1.35), (1.4, -1.2), (1.4, -0.62), (0.4, -0.62), (0.4, -0.75), (1.0, -0.8)], "D", 30).transform(lay)
flat([teeth(18, 1.35, 0.11), circle(0.35, 16)], -0.5, 0.5, "S", 0.04).transform(lay); across_y(0.33, -2.2, 0.85, "S", 14); across_y(0.5, 0.5, 0.75, "S", 6); done("x_clutch", upright=True)
def crank(mat): # what both engines share: a case, and a shaft toward the clutch
    box(-1.5, 1.5, -1.5, 1.6, -1.6, 1.3, mat, 0.3); across_y(0.95, 1.4, 3.0, mat, 24); across_y(0.3, 2.9, 4.4, "S", 12)
    for x in (-1.7, 1.7): box(x - 0.5, x + 0.5, -1.3, 1.3, -1.9, -1.5, mat, 0.08)
crank("S") # glow engine: red cooling head with the glow plug on top, electric starter behind
rod(1.25, 1.2, 2.1, "S", 28); rod(1.3, 2.0, 4.5, "G", 28); [rod(1.95, 2.05 + i * 0.44, 2.3 + i * 0.44, "G", 36, c=0.05) for i in range(6)]; rod(1.2, 4.4, 4.7, "G", 24)
rod(0.34, 4.65, 4.95, "S", 6); rod(0.18, 4.9, 5.25, "C", 10)
for i in range(4): rod(0.15, 4.45, 4.6, "S", 6, *polar(1.55, TAU * (i + 0.5) / 4))
along_x(0.62, 1.4, 2.6, "S", 20, 0, 0.3); along_x(0.75, 2.2, 2.5, "D", 20, 0, 0.3); cage([(1.9, 0.5, 0.3), (1.9, 1.3, 0.3)], 0.25, "D", 1)
across_y(1.05, -3.3, -1.5, "D", 26); across_y(1.1, -2.1, -1.8, "#e0182d", 26); done("x_nengine", upright=True)
rod(1.3, -1.0, 1.1, "#e0182d", 26, c=0.3); rod(1.05, 1.0, 1.35, "D", 22); rod(0.8, -1.5, -0.9, "D", 18); cage([(0, 0, -1.4), (0, 0, -2.5), (-0.5, 0, -2.5)], 0.5, "D", 2); done("x_nfilter", upright=True)
box(-3.5, 3.5, -2.3, 2.3, -1.7, 1.8, "#f4f6fc", 0.45); box(-3.42, 3.42, -2.36, 2.36, -1.45, 0.3, "#ff5fa2", 0.3) # the fuel shows through
rod(1.15, 1.7, 2.2, "D", 24, 1.2); rod(1.25, 2.2, 2.5, "#e0182d", 24, 1.2); box(-0.6, 0.3, -0.3, 0.3, 2.3, 2.5, "D", 0.05); cage([(-3.3, 0.9, -1.0), (-4.6, 0.9, -1.0), (-6.2, 0.6, 0.6), (-7.6, 0.2, 1.4)], 0.17, "#0bb3d9", 2); done("x_ntank", upright=True)
cage([(-7.1, -4.7, 0.3), (-7.1, -1.7, 0.3), (-6.4, -0.4, 0.1), (-5.2, 0, 0)], 0.42, "S", 3) # tuned pipe: widens, then narrows
lathe([(0.001, -5.3), (0.42, -5.3), (0.55, -3.6), (1.25, -0.8), (1.25, 2.4), (0.45, 4.8), (0.001, 4.8)], "S", 30).transform(side); [ring(1.2, 0.09, 0, "S", turn=Matrix.Translation((x, 0, 0)) @ side, seg=30) for x in (-0.8, 2.4)]
cage([(4.7, 0, 0), (5.8, 0.3, -0.1), (6.3, 2.0, -0.3)], 0.26, "S", 2); ring(0.62, 0.13, 0, "#ff6a13", turn=Matrix.Translation((-5.0, 0, 0)) @ side); done("x_npipe", upright=True)
crank("D") # gasoline engine: square fins, spark plug with its lead, pull cord behind
box(-1.3, 1.3, -1.3, 1.3, 1.2, 4.4, "S", 0.15); [box(-1.9, 1.9, -1.8, 1.8, 1.7 + i * 0.46, 1.93 + i * 0.46, "S", 0.05) for i in range(6)]; box(-2.05, 2.05, 0.9, 2.05, 1.0, 4.5, "#ff6a13", 0.25)
rod(0.28, 4.3, 4.7, "#ffffff", 12); rod(0.42, 4.6, 5.3, "D", 14, c=0.12); cage([(0, 0, 5.0), (0.9, 0.6, 5.0), (2.3, 1.2, 4.0), (2.4, 1.4, 1.5)], 0.17, "D", 2)
along_x(0.75, 1.4, 2.6, "S", 20, 0, 0.3); across_y(1.85, -2.7, -1.5, "D", 32, c=0.2); across_y(1.3, -2.85, -2.6, "#ff6a13", 28); cage([(1.3, 2.3, 1.0), (1.9, 2.3, 1.9)], 0.12, "#ffffff", 1); box(1.3, 2.7, 2.1, 2.5, 1.9, 2.3, "D", 0.1); done("x_gengine", upright=True)
rod(1.75, -0.6, 1.1, "#e0182d", 30, c=0.2); rod(1.85, 1.0, 1.5, "D", 30, c=0.12); rod(1.85, -0.95, -0.55, "D", 30); cage([(0, 0, -0.8), (0, 0, -2.5), (-0.5, 0, -2.5)], 0.58, "D", 2); done("x_gfilter", upright=True)
box(-4.4, 5.4, -2.35, 2.35, -1.7, 2.9, "#f4f6fc", 0.55); box(-4.32, 5.32, -2.41, 2.41, -1.4, 1.3, "#ffb52e", 0.4); rod(1.35, 2.8, 3.4, "D", 24, 2.4); flat([teeth(16, 1.4, 0.07)], 3.0, 3.5, "D", 0.05).transform(Matrix.Translation((2.4, 0, 0)))
for y in (0.3, 1.0): cage([(-4.2, y, -1.0), (-5.3, y, -0.8), (-6.4, y * 0.8, 0.6), (-7.6, y * 0.5, 1.4)], 0.17, "D", 2)
done("x_gtank", upright=True)
cage([(-7.1, -4.7, 0.3), (-7.1, -1.9, 0.3), (-6.3, -0.5, 0.1), (-4.6, 0, 0)], 0.52, "S", 3); along_x(1.45, -4.7, 4.3, "S", 32, c=0.3) # a muffler can
for x in (-4.1, 3.7): ring(1.45, 0.1, 0, "D", turn=Matrix.Translation((x, 0, 0)) @ side, seg=32)
cage([(4.1, 0, -0.3), (5.2, 0.3, -0.4), (5.7, 1.9, -0.6)], 0.4, "D", 2); done("x_gpipe", upright=True)

# Pieces for bodies.html, where people design their own body. The body itself is made in the browser from the chosen shape (body-scene.js).
# Hood, roof, tail and face pieces sit on a point that moves with the shape: x forward, y up from it. The rest use the body's own axes.
def arch(wide, mat, thick, square, bolts=None): # a flare; square 0 is round, 1 is boxy
    for cx in (-15.5, 15.5):
        for s_ in (-1, 1):
            rows = []
            for i in range(25):
                a = math.pi * (0.99 - 0.98 * i / 24); k = (1 / max(abs(math.cos(a)), math.sin(a) / 0.98)) ** (square * 0.55)
                rows.append([(cx + r * k * math.cos(a), -0.6 + min(r * k, r + 0.5) * math.sin(a), s_ * z) for r, z in ((6.5, 10.1), (6.5, 10.5 + wide), (6.5 + thick * 0.5, 10.5 + wide), (6.5 + thick, 10.5 + wide * 0.6), (6.5 + thick * 1.25, 10.1))])
            loft(rows, mat)
flare(0.9, "G", 0.7); done("b_flare0")
arch(1.7, "G", 0.8, 1); done("b_flare1")
flare(2.7, "G", 1.05, "S"); done("b_flare2")
loft([[(-3, -0.3, -3), (-3, -0.3, 3), (-3, 2.1, 2.5), (-3, 2.1, -2.5)], [(0, -0.3, -3), (0, -0.3, 3), (0, 1.9, 2.5), (0, 1.9, -2.5)], [(4, -0.3, -2), (4, -0.3, 2), (4, 0.25, 1.7), (4, 0.25, -1.7)]], "P") # a scoop that opens to the windshield
loft([[(-3.1, 0.2, -2.5), (-3.1, 0.2, 2.5), (-3.1, 1.75, 2.2), (-3.1, 1.75, -2.2)], [(-2.7, 0.2, -2.5), (-2.7, 0.2, 2.5), (-2.7, 1.75, 2.2), (-2.7, 1.75, -2.2)]], "D"); done("b_hood0")
for s_ in (-1, 1):
    box(-3, 3, -0.2, 0.12, s_ * 4.4 - 1.9, s_ * 4.4 + 1.9, "D", 0.05)
    for i in range(5): x = -2.9 + i * 1.2; loft([[(x, 0, s_ * z), (x + 1, 0, s_ * z), (x + 0.1, 0.65, s_ * z)] for z in (2.7, 6.1)], "G")
done("b_hood1")
box(-2.9, 2.9, -0.4, 1.3, -1.7, 1.7, "S", 0.25); box(-2.2, 2.2, 1.2, 3.2, -1.5, 1.5, "G", 0.3) # a supercharger
for i in range(5): box(-2 + i * 0.95, -1.65 + i * 0.95, 1.5, 3.35, -1.7, 1.7, "S", 0.05)
loft([[(-1.9, 3.1, -1.7), (-1.9, 3.1, 1.7), (-1.9, 4.9, 2.2), (-1.9, 4.9, -2.2)], [(1.7, 3.1, -1.7), (1.7, 3.1, 1.7), (1.7, 4.9, 2.2), (1.7, 4.9, -2.2)]], "P"); box(1.6, 1.85, 3.5, 4.6, -1.7, 1.7, "D", 0.05)
for s_ in (-1, 1):
    for i in range(3): cage([(-2 + i * 2, 0.5, s_ * 1.6), (-2 + i * 2, 1.0, s_ * 3.2), (-2.4 + i * 2, 0.1, s_ * 4.3)], 0.36, "S", 2)
done("b_hood2")
for s_ in (-1, 1): cage([(-3.9, 1.3, s_ * 6), (3.9, 1.3, s_ * 6)], 0.34, "G", 2); cage([(-3.4, -0.3, s_ * 6), (-3.4, 1.3, s_ * 6)], 0.28, "G", 2); cage([(3.4, -0.3, s_ * 6), (3.4, 1.3, s_ * 6)], 0.28, "G", 2)
for x in (-3.9, -1.95, 0, 1.95, 3.9): cage([(x, 1.3, -6), (x, 1.3, 6)], 0.24, "G", 2)
box(-3.3, 0.3, 1.5, 3.1, -4.9, -1.2, "#2f6b3c", 0.3); box(-3.2, 2.4, 1.5, 2.5, 0.6, 4.4, "D", 0.35); box(-1.9, -1.4, 1.45, 3.2, -5, -1.1, "D", 0.05); done("b_roof0")
cage([(-0.6, -2.6, 11.2), (-0.6, 0, 11.2), (-2.6, 4.9, 9.6), (-2.6, 6.8, 9.4)], 0.62, "D", 3); box(-3.3, -1.5, 6.5, 8.3, 8.5, 10.3, "D", 0.3); box(-1.6, -1.35, 6.8, 8.0, 8.7, 10.1, "S", 0.04); box(-1.6, 1.2, -3.2, -1.6, 10.3, 11.7, "D", 0.25); done("b_roof1")
loft([[(-3.4, -0.3, -1.6), (-3.4, -0.3, 1.6), (-3.4, 0.1, 1.4), (-3.4, 0.1, -1.4)], [(0.5, -0.3, -2.4), (0.5, -0.3, 2.4), (0.5, 1.8, 2.0), (0.5, 1.8, -2.0)], [(3, -0.3, -2.6), (3, -0.3, 2.6), (3, 1.9, 2.2), (3, 1.9, -2.2)]], "P")
loft([[(x, 0.15, -2.2), (x, 0.15, 2.2), (x, 1.55, 1.9), (x, 1.55, -1.9)] for x in (2.7, 3.12)], "D"); done("b_roof2")
# Faces: y from the bottom of the nose, drawn for a nose 6.4 high and stretched to fit
box(-0.2, 0.9, 1.7, 4.0, -4, 4, "D"); mirror_box(-0.2, 1.0, 2.6, 4.7, 5, 9.3, "H"); done("b_face0")
box(-0.2, 0.8, 1.3, 4.9, -5.2, 5.2, "D")
for i in range(6): box(0.7, 1.15, 1.5, 4.7, -4.6 + i * 1.75, -4.15 + i * 1.75, "G", 0.06)
for s_ in (-1, 1):
    o = rod(1.45, -0.2, 0.8, "H", 20, c=0.2); o.transform(Matrix.Translation((0.3, 3.2, s_ * 7.5)) @ Matrix.Rotation(math.pi / 2, "Y")); ring(1.55, 0.25, 0, "G", 1.0, 3.2, 20, 6, Matrix.Translation((0, 0, s_ * 7.5)) @ Matrix.Rotation(math.pi / 2, "Y"))
done("b_face1")
box(-0.2, 0.9, 3.5, 4.5, -9.4, 9.4, "H", 0.2); box(-0.2, 0.8, 1.0, 2.9, -7.2, 7.2, "D"); box(0.6, 1.1, 1.7, 2.2, -7, 7, "G", 0.06); done("b_face2")
box(-0.2, 0.7, 1.2, 4.6, -9.2, 9.2, "D", 0.3)
for z in (-7.3, -4.5, 4.5, 7.3): o = rod(1.05, -0.2, 0.8, "H", 18, c=0.2); o.transform(Matrix.Translation((0.5, 3.0, z)) @ Matrix.Rotation(math.pi / 2, "Y"))
cage([(0.8, 2.0, -2.8), (0.8, 2.0, 2.8)], 0.22, "G", 2); cage([(0.8, 3.0, -2.8), (0.8, 3.0, 2.8)], 0.22, "G", 2); cage([(0.8, 4.0, -2.8), (0.8, 4.0, 2.8)], 0.22, "G", 2); done("b_face3")
mirror_box(-23.75, -22.8, 4.0, 6.0, 5.6, 9.3, "T"); box(-23.6, -22.8, 1.8, 3.4, -2.8, 2.8, "D"); box(-23.75, -23.3, 2.1, 3.1, -2.3, 2.3, "S", 0.05); done("b_rear")
loft([[(2.2, -0.4, z), (-0.7, -0.5, z), (-1.9, 1.7, z), (-1.3, 1.8, z)] for z in (-8.6, 8.6)], "P"); done("b_tail0")
for s_ in (-1, 1): loft([[(8, -0.3, s_ * (8.1 + d)), (-0.6, -0.5, s_ * (8.1 + d)), (-2.4, 4.0, s_ * (8.1 + d)), (-0.2, 4.1, s_ * (8.1 + d))] for d in (0, 0.5)], "P"); box(-2.6, -0.5, 1.5, 2.4, s_ * 8.35 - 0.4, s_ * 8.35 + 0.4, "G", 0.1)
done("b_tail1")
# An open bed's floor and rails, and the inside of an open truck with its cage. The cage is drawn 6 tall from y 0 and stretched to the chosen height.
for z in (-7.6, -4.6, -1.5, 1.5, 4.6, 7.6): box(-22, -8.6, 7.6, 8.0, z - 0.4, z + 0.4, "D", 0.05)
done("b_bed")
for s_ in (-1, 1):
    cage([(6.4, -0.4, s_ * 9), (2.4, 6, s_ * 7.6), (-5, 6, s_ * 7.6), (-10.5, -0.4, s_ * 9)], 0.5, "G"); cage([(-5, 6, s_ * 7.6), (-6, -0.3, s_ * 8.8)], 0.42, "G")
for x, y, z in ((2.4, 6, 7.6), (-5, 6, 7.6)): cage([(x, y, -z), (x, y, z)], 0.5, "G", 6)
cage([(2.4, 6, 0), (-5, 6, 0)], 0.36, "G"); done("b_cage")
for s_ in (-1, 1): box(-5.2, 0.6, 0, 1.0, s_ * 4 - 2.3, s_ * 4 + 2.3, "D", 0.3); loft([[(-5.6, 0.2, s_ * 4 + z), (-4.2, 0.2, s_ * 4 + z), (-5.6, 4.4, s_ * 4 + z), (-6.6, 4.3, s_ * 4 + z)] for z in (-2.1, 2.1)], "D"); box(-6.0, -5.1, 1.2, 3.6, s_ * 4 - 0.5, s_ * 4 + 0.5, "G", 0.1)
ring(1.3, 0.22, 0, "D", turn=Matrix.Translation((3.6, 2.4, -4)) @ Matrix.Rotation(math.pi / 2 - 0.4, "Y")); cage([(5.6, 1.2, -4), (3.6, 2.4, -4)], 0.25, "S", 2); box(5.2, 6.8, 0, 1.9, -8.4, 8.4, "D", 0.3); done("b_seats")

out = Path(sys.argv[2]); names = [p[0] for p in parts]
build(sys.argv[1], Path(sys.argv[1]) / "work", {out: [n for n in names if n[:2] not in ("x_", "b_")], out.with_name("fuel-parts.glb"): ["tire", "wheel1", "arm1", "shock1", "body1", "bumper1", "motor1", "power0"] + [n for n in names if n[:2] == "x_"], out.with_name("body-parts.glb"): [n for n in names if n[:2] == "b_"]})
