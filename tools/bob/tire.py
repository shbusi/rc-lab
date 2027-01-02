"""The tire, for parts.py: made around z like the wheels, 5.8 to the top of its blocks. R is the casing, B the blocks and the letters."""
from kit import *

area = lambda p: sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1])) / 2
def inset(poly, e): # moves every side of an outline in by e
    P = [np.array(p, float) for p in poly]; s = 1 if area(poly) > 0 else -1; out = []
    for i, b in enumerate(P):
        u, v = b - P[i - 1], P[(i + 1) % len(P)] - b; n1, n2 = (s * np.array((-w[1], w[0])) / np.linalg.norm(w) for w in (u, v)); out.append(tuple(b + (n1 + n2) * e / max(1 + n1 @ n2, 0.3)))
    return out
def stroke(P, w): # both sides of a line of width w, with mitred corners
    P = [np.array(p, float) for p in P]; shut = np.allclose(P[0], P[-1]); L, R = [], []; way = lambda a, b: (b - a) / np.linalg.norm(b - a)
    for i, p in enumerate(P):
        u = way(P[i - 1], p) if i else way(P[-2], p) if shut else None; v = way(p, P[i + 1]) if i < len(P) - 1 else way(p, P[1]) if shut else u; u = v if u is None else u
        n1, n2 = np.array((-u[1], u[0])), np.array((-v[1], v[0])); m = (n1 + n2) / (1 + n1 @ n2) * w / 2; L.append(tuple(p + m)); R.append(tuple(p - m))
    return sorted((L[:-1], R[:-1]), key=lambda l: -abs(area(l))) if shut else [L + R[::-1]]
LETTERS = {"R": [[(0, 0), (0, 6), (3, 6), (4, 5), (4, 4), (3, 3), (0.5, 3)], [(2, 3), (4, 0)]], "C": [[(4, 5), (3, 6), (1, 6), (0, 5), (0, 1), (1, 0), (3, 0), (4, 1)]], "L": [[(0, 6), (0, 0), (4, 0)]], "A": [[(0, 0), (0, 4.6), (1.4, 6), (2.6, 6), (4, 4.6), (4, 0)], [(0, 2.3), (4, 2.3)]], "B": [[(0, 0), (0, 6), (3, 6), (4, 5), (4, 4), (3, 3), (4, 2), (4, 1), (3, 0), (0, 0)], [(0, 3), (3, 3)]], "T": [[(0, 6), (4, 6)], [(2, 6), (2, 0)]], "I": [[(2, 0), (2, 6)]]}
def word(r, z, text, mid, size): # raised letters on the outer sidewall, standing around the middle of the wheel
    k = size / 6; ccw = lambda p: p if area(p) > 0 else p[::-1]
    for i, ch in enumerate(text):
        for line in LETTERS.get(ch, ()):
            loops = [ccw(l) for l in stroke([(k * (x - 2), k * (y - 3)) for x, y in line], size * 0.16)]; holes = f", holes=[{pts(loops[1])}]" if loops[1:] else ""
            a = math.radians(mid) + ((len(text) - 1) / 2 - i) * size * 1.02 / r
            Shape(f"extrude2d({pts(loops[0])}, z0=0, z1=0.16{holes}) | bevel(top_rim, 0.02)", "B").transform(Matrix.Translation((0, 0, z - 0.06)) @ Matrix.Rotation(a - math.pi / 2, "Z") @ Matrix.Translation((0, r, 0)))

def tire():
    # the casing, from the bead: a guard for the rim, the bulge of the sidewall with its ribs, the shoulder
    half = [(3.02, 2.05), (3.02, 2.42), (3.14, 2.56), (3.42, 2.6), (3.5, 2.72), (3.62, 2.72), (3.7, 2.64), (3.95, 2.78), (4.25, 2.88), (4.52, 2.9), (4.56, 2.96), (4.64, 2.96), (4.68, 2.89), (4.88, 2.8), (5.06, 2.62), (5.18, 2.36), (5.25, 1.9), (5.29, 1.2), (5.31, 0.5)]
    shell([(r, -z) for r, z in half] + [(r, z) for r, z in half[::-1]], "R", 120)
    top = lambda z: 5.79 - 0.022 * z * z; turn = lambda r, a, z: (r * math.cos(a), r * math.sin(a), z)
    def block(poly): # poly: (degrees, z); wider at the foot, with a worn-in edge
        P = [(math.radians(a) * 5.7, z) for a, z in poly]; rows = []
        for e, r in ((-0.1, lambda z: 5.05), (-0.07, lambda z: 5.3 - 0.02 * z * z), (0.0, lambda z: top(z) - 0.07), (0.02, lambda z: top(z) - 0.025), (0.07, top)): rows.append([turn(r(z), x / 5.7, z) for x, z in inset(P, e)])
        loft(rows, "B")
    n = 17; d = 360 / n
    for i in range(n):
        for s_ in (1, -1):
            a = i * d + (0 if s_ > 0 else d / 2); q = lambda pts_: [(a + x * d, s_ * z) for x, z in pts_][:: s_]
            block(q([(0.02, 0.12), (0.34, 0.12), (0.52, 1.0), (0.22, 1.12)])); block(q([(0.385, 0.12), (0.62, 0.2), (0.82, 0.86), (0.565, 0.98)])) # middle, split by a narrow cut
            block(q([(0.10, 1.34), (0.31, 1.28), (0.35, 2.42), (0.12, 2.5)])); block(q([(0.36, 1.27), (0.56, 1.2), (0.60, 2.36), (0.40, 2.41)])) # shoulder
            block(q([(0.72, 1.2), (0.92, 1.3), (0.94, 2.2), (0.75, 2.25)]))
            # lugs that run down the sidewall: a long one and a short one
            for x0, x1, down in ((0.11, 0.59, 4.35), (0.74, 0.95, 4.72)):
                ring_ = []
                for r, z in ((top(2.3) - 0.12, 2.3), (top(2.5) - 0.1, 2.62), (5.35, 2.95), (5.0, 3.08), (down + 0.1, 3.1), (down, 2.98)): ring_.append((r, z))
                back = [(down, 2.6), (5.0, 2.3), (5.2, 2.1)]
                rows = []
                for x, e in ((x0, 0.07), (x0 + 0.015, 0), (x1 - 0.015, 0), (x1, 0.07)): t = math.radians(a + x * d); rows.append([turn(r - e * (1 if k < 6 else 0), t, s_ * (z - e * (1 if k < 6 else 0))) for k, (r, z) in enumerate(ring_ + back)])
                loft(rows, "B")
    for i in range(34): # fine bars between the ribs, on both sides
        for s_ in (1, -1): o = flat([[(-0.035, -0.17), (0.035, -0.17), (0.035, 0.17), (-0.035, 0.17)]], 0, 0.07, "R", 0.02); a = math.radians((i + 0.5) * 360 / 34); o.transform(Matrix.Rotation(a, "Z") @ Matrix.Translation((0, 4.78, s_ * 2.83 - (0.07 if s_ < 0 else 0))))
    word(4.13, 2.83, "RC LAB", 90, 0.62); word(4.13, 2.83, "ALL TRAIL", 270, 0.5)
    done("tire")
