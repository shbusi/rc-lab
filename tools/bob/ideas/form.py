"""Car bodies from smooth curves, as scripts for Bob. Axes are the game's: x forward, y up, z to the side; the body's own zero is 6.2 above the ground."""
import sys; from pathlib import Path; sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from kit import *
import kit
def curve(pts): # a smooth line through (x, y) points, without overshoot
    x, y = np.array(sorted(pts), float).T; h = np.diff(x); d = np.diff(y) / h; m = np.zeros(len(x)); m[0], m[-1] = d[0], d[-1]
    for i in range(1, len(x) - 1):
        if d[i - 1] * d[i] > 0: a, b = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]; m[i] = (a + b) / (a / d[i - 1] + b / d[i])
    def f(q):
        q = min(max(q, x[0]), x[-1]); i = min(np.searchsorted(x, q, "right") - 1, len(h) - 1); t = (q - x[i]) / h[i]
        return float((2*t**3-3*t*t+1)*y[i] + (t**3-2*t*t+t)*h[i]*m[i] + (3*t*t-2*t**3)*y[i+1] + (t**3-t*t)*h[i]*m[i+1])
    return f
step = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (v - a) / (b - a))))
def around(poly, r, n=7): # an outline with round corners; r: one for all, or one each
    out, k = [], len(poly); P = [np.array(p, float) for p in poly]
    for i in range(k):
        q = r[i] if isinstance(r, (list, tuple)) else r; a, b, c = P[i - 1], P[i], P[(i + 1) % k]; u, v = a - b, c - b; lu, lv = np.linalg.norm(u), np.linalg.norm(v); u, v = u / lu, v / lv
        ang = math.acos(max(-1, min(1, u @ v))); d = min(q / math.tan(ang / 2), lu * 0.48, lv * 0.48)
        if q < 1e-3: out.append(tuple(b)); continue
        s, e = b + u * d, b + v * d
        out += [tuple((1 - t) ** 2 * s + 2 * t * (1 - t) * b + t * t * e) for t in np.linspace(0, 1, n)]
    return out
area = lambda p: sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1])) / 2
def inset(poly, e): # moves every side of an outline in by e
    P = [np.array(p, float) for p in poly]; s = 1 if area([tuple(p) for p in P]) > 0 else -1; out = []
    for i in range(len(P)):
        a, b, c = P[i - 1], P[i], P[(i + 1) % len(P)]; n1 = np.array((-(b - a)[1], (b - a)[0])); n1 = s * n1 / np.linalg.norm(n1); n2 = np.array((-(c - b)[1], (c - b)[0])); n2 = s * n2 / np.linalg.norm(n2)
        k = 1 + n1 @ n2; out.append(tuple(b + (n1 + n2) * e / max(k, 0.3)))
    return out
def ribbon(line, w): # a thin strip along a line
    P = [np.array(p, float) for p in line]; L, R = [], []
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]); t /= np.linalg.norm(t); n = np.array((-t[1], t[0])) * w / 2; L.append(tuple(p + n)); R.append(tuple(p - n))
    return L + R[::-1]
def ccw(p): p = [tuple(map(float, q)) for q in p]; return p if area(p) > 0 else p[::-1]
def prism(loops, lo, hi, axis): # an outline pushed through: z takes (x, y), x takes (z, y), y takes (x, z)
    body = f"extrude2d({pts(ccw(loops[0]))}, z0={n_(lo)}, z1={n_(hi)}" + (f", holes=[{', '.join(pts(ccw(h)) for h in loops[1:])}]" if loops[1:] else "") + ")"
    if axis == "z": return body
    if axis == "y": return prism(loops, -hi, -lo, "z") + " | rot(90, 0, 0)" # (x, z), up y
    return prism([[(-a, b) for a, b in l] for l in loops], lo, hi, "z") + " | rot(0, 90, 0)"
class Hull:
    """The lower body: a section at each x, from the sill around the shoulder to the middle of the hood."""
    def __init__(s, **k): s.__dict__.update(dict(back=-24, front=24, bow=2.2, tailbow=1.0, sill=lambda x: 0, dome=lambda x: 0, ridge=lambda x: 0, crown=0.5, soft=1.3, bulge=1.3, reach=4.2, tuck=0.7, lip=1.1, crease=0.18), **k)
    def side(s, x, y): # half the width at a height
        lo, hi = s.sill(x), s.sh(x); t = (y - lo) / max(hi - lo, 0.1); w = s.w(x) - s.tuck * (1 - min(1, max(0, t) / 0.55)) ** 2 * 1.0 - 0.35 * max(0, t - 0.72) ** 1.5 * 3
        w += s.crease * (math.exp(-((t - 0.72) / 0.07) ** 2)) # the line along the doors
        for cx in (-15.5, 15.5): d = math.hypot(x - cx, y + 0.7); w += s.bulge * (1 - step(6.7, 6.7 + s.reach, d))
        return w
    def warp(s, x, f): a = abs(f) ** 2.6; return x - s.bow * a * step(s.front - 9, s.front, x) + s.tailbow * a * step(s.back + 7, s.back, x)
    def section(s, x, e=0):
        q = max(0.2, s.lip - e); r = 0
        for end in (s.front - e - x, x - s.back - e):
            if end < q: r = max(r, q - math.sqrt(max(0, q * q - (q - max(0, end)) ** 2)))
        e2 = e + r; lo, hi = s.sill(x) + e2, s.sh(x) - e2 * 0.7; half = []
        W = lambda y: s.side(x, y) - e2
        for i in range(5): half.append((W(lo) * 0.9 * i / 5, lo))
        for a in np.linspace(0, 1, 5): half.append((W(lo) * (0.9 + 0.1 * (1 - (1 - a) ** 2)), lo + 0.9 * a * a))
        y0, y1 = lo + 0.9, hi - s.soft
        for a in np.linspace(0, 1, 27)[1:]: half.append((W(y0 + (y1 - y0) * a), y0 + (y1 - y0) * a))
        def up(z): f = min(1, abs(z) / max(W(y1), 0.1)); return s.top(x) - e2 - s.crown * f * f + s.ridge(x) * math.exp(-((f - 0.8) / 0.13) ** 2) + s.dome(x) * (1 - step(0.28, 0.46, f))
        ws = W(y1); S, C, E = (ws, y1), (ws - 0.05, up(ws - s.soft * 0.5)), (ws - s.soft * 1.15, up(ws - s.soft * 1.15))
        for a in np.linspace(0, 1, 10)[1:]: half.append(((1-a)**2*S[0] + 2*a*(1-a)*C[0] + a*a*E[0], (1-a)**2*S[1] + 2*a*(1-a)*C[1] + a*a*E[1]))
        for a in np.linspace(0, 1, 25)[1:]: z = E[0] * (1 - a); half.append((z, up(z)))
        ring = half + [(-z, y) for z, y in half[-2:0:-1]]; w = max(z for z, _ in half)
        return [(s.warp(x, z / w), y, z) for z, y in ring]
    def solid(s, e=0):
        a, b = s.back + e, s.front - e; q = max(0.2, s.lip - e); ends = [q * (1 - math.cos(t)) for t in np.linspace(0, math.pi / 2, 7)]
        xs = [a + v for v in ends] + list(np.linspace(a + q, b - q, 92)[1:-1]) + [b - v for v in ends[::-1]]
        rows = [s.section(x, e) for x in xs]; return f"loft([{', '.join(pts(r) for r in rows)}])"
    def face(s, z, y, tail=False): # where the nose or tail is, at a place seen from the front
        def reach(x): # how far past the edge of the section the place is, and how far out it lies
            r = np.array([(q[2], q[1]) for q in s.section(x)]); r = r[r[:, 0] >= -1e-9]; w = r[:, 0].max(); up = r[len(r) // 2 - 2:] if False else r
            side = [q for q in r if q[1] <= s.sh(x)]; W = np.interp(y, *np.array(sorted((q[1], q[0]) for q in side)).T); hi = np.interp(abs(z), *np.array(sorted((q[0], q[1]) for q in r[-34:])).T); return abs(z) <= W and r[:, 1].min() <= y <= hi, w
        a, b = (s.back, s.back + 9) if tail else (s.front, s.front - 9) # a is outside, b inside
        for _ in range(22):
            m = (a + b) / 2
            if reach(m)[0]: b = m
            else: a = m
        return s.warp(b, z / reach(b)[1])
    def skin(s, x, y): # the side's width at a place seen from the side, with the bow of the nose
        q = x
        for _ in range(12): q = x + (q - s.warp(q, 1))
        return s.side(min(max(q, s.back + 1.2), s.front - 1.2), y)
class Cab:
    """The cabin: a ring at each height. front, rear and wide are curves over the height."""
    def __init__(s, **k): s.__dict__.update(dict(base=6, crown=0.55, soft=1.0, n=5.5, slope=0, pin=0), **k)
    def ring(s, y, e, shrink=0):
        f, r, w = s.front(y) - e - shrink, s.rear(y) + e + shrink, s.wide(y) - e - shrink; c, a = (f + r) / 2, (f - r) / 2; out = []
        for i in range(112):
            t = TAU * i / 112; co, si = math.cos(t), math.sin(t); x = c + a * math.copysign(abs(co) ** (2 / s.n), co); z = w * math.copysign(abs(si) ** (2 / s.n), si)
            z *= 1 - s.pin * ((x - c) / a) ** 2 * (1 if x < c else 0.45); out.append((x, z))
        return out
    def solid(s, e=0):
        top = s.roof - e; rows = []; k = s.soft; lift = lambda x, y: y + s.slope * (x - s.mid) * max(0, (y - s.base) / (s.roof - s.base))
        for y in list(np.linspace(s.base, top - k, 16)): rows.append([(x, lift(x, y), z) for x, z in s.ring(y, e)])
        for t in np.linspace(0, math.pi / 2, 8)[1:]: y = top - k + k * math.sin(t); rows.append([(x, lift(x, y), z) for x, z in s.ring(top - k, e, k * (1 - math.cos(t)))])
        last = s.ring(top - k, e, k); cx = (s.front(top - k) + s.rear(top - k)) / 2
        for f in (0.9, 0.78, 0.62, 0.45, 0.28, 0.12): rows.append([(cx + (x - cx) * f, lift(cx + (x - cx) * f, top + s.crown * (1 - f * f)), z * f) for x, z in last])
        return f"loft([{', '.join(pts(r[::-1]) for r in rows)}])"
def put(made, mat): return Shape("(" + made + ")", mat)
def both_z(o): return f"{o} | mirror(z)"
def loose(home, work, outs): # while sketching: a gap is only reported
    import builtins
    real = sys.exit; kit.sys = type("S", (), {"exit": staticmethod(lambda m=None: print("WARN", m) if m and "gap" in str(m) else real(m))}); kit.build(home, work, outs)
