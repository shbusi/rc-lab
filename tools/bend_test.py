"""A small "digital twin" test: a strip that measures how stiff the print is, and a bracket whose bend is predicted from it.
Makes strip.stl and bracket.stl, lying on the side they print on, and bend.json with the predictions.
Needs numpy, scipy, manifold3d, trimesh. Usage: python3 tools/bend_test.py <out folder>"""
import json, os, sys
import numpy as np, scipy.sparse as sp, scipy.sparse.linalg as sla

G, NU, W = 9.81, .38, 20.0            # gravity, Poisson's ratio of PETG, width of both parts (print height)
SPAN, ST = 150.0, 3.0                 # strip: distance between supports, thickness
REACH, LOAD, AT, TALL, PT, CH = 100.0, 95.0, 4.0, 60.0, 5.0, 10.0  # bracket: arm length, where the string sits, arm thickness, plate height, plate thickness, corner brace
SCREWS, HOLE, HEAD = (26.0, 50.0), 4.5, 8.0
E0, ELOW, EHIGH = 1700.0, 1500.0, 2000.0  # MPa. Prusa's PETG sheet gives 1700 +- 100 or 1600 +- 100 in bending; the range is wider for other brands and settings

def t6(nodes, tris, width):
    """Stiffness at E = 1 of six-node triangles in plane stress."""
    D = np.array([[1, NU, 0], [NU, 1, 0], [0, 0, (1 - NU) / 2]]) / (1 - NU**2); I, J, V = [], [], []
    for t, w in zip(tris, width):
        X = nodes[t]; K = np.zeros((12, 12))
        for a, b in ((1/6, 1/6), (2/3, 1/6), (1/6, 2/3)):
            c = 1 - a - b
            dN = np.array([[1 - 4*c, 4*a - 1, 0, 4*(c - a), 4*b, -4*b], [1 - 4*c, 0, 4*b - 1, -4*a, 4*a, 4*(c - b)]])
            Jm = dN @ X; d = np.linalg.solve(Jm, dN); B = np.zeros((3, 12)); B[0, ::2] = d[0]; B[1, 1::2] = d[1]; B[2, ::2] = d[1]; B[2, 1::2] = d[0]
            K += B.T @ D @ B * np.linalg.det(Jm) * w / 6
        dof = np.stack([2*t, 2*t + 1], 1).ravel(); I.append(np.repeat(dof, 12)); J.append(np.tile(dof, 12)); V.append(K.ravel())
    n = 2 * len(nodes); return sp.csr_matrix((np.concatenate(V), (np.concatenate(I), np.concatenate(J))), (n, n))

def mesh(inside, nx, ny, h):
    """Squares of h mm, each cut along the falling diagonal, so the 45 degree brace is exact. inside(x, y) is asked at triangle centres."""
    ids, pts, tris = {}, [], []
    def node(i, j):
        if (i, j) not in ids: ids[i, j] = len(pts); pts.append((i * h / 2, j * h / 2))
        return ids[i, j]
    for i in range(nx):
        for j in range(ny):
            a, b = 2*i, 2*j
            for P in (((a, b), (a+2, b), (a, b+2)), ((a+2, b+2), (a, b+2), (a+2, b))):
                if inside(sum(p[0] for p in P) * h / 6, sum(p[1] for p in P) * h / 6):
                    tris.append([node(*p) for p in P] + [node((P[k][0] + P[(k+1) % 3][0]) // 2, (P[k][1] + P[(k+1) % 3][1]) // 2) for k in range(3)])
    return np.array(pts), np.array(tris)

def solve(K, f, fixed):
    free = np.setdiff1d(np.arange(len(f)), fixed); u = np.zeros(len(f)); u[free] = sla.spsolve(K[free][:, free].tocsc(), f[free]); return u

def bracket(at=AT, h=1.0, tight=False):
    """Movement at E = 1 MPa under 1 N at LOAD. The wall can push the plate but not pull it; each screw holds it at its centre, or over its whole head if tight."""
    n, t = mesh(lambda x, y: y < AT or x < PT or (x - PT) + (y - AT) < CH, round(REACH / h), round(TALL / h), h)
    c = n[t[:, :3]].mean(1); width = np.array([W - (HOLE if x < PT and min(abs(y - s) for s in SCREWS) < HOLE / 2 else 0) for x, y in c])
    p = n.copy(); low = p[:, 1] <= AT; p[:, 1] = np.where(low, p[:, 1] * at / AT, p[:, 1] + at - AT); K = t6(p, t, width)
    f = np.zeros(2 * len(n)); load = np.argmin(np.hypot(n[:, 0] - LOAD, n[:, 1] - AT)); f[2 * load + 1] = -1
    back = np.flatnonzero(n[:, 0] == 0); held = back[[min(abs(y - s) for s in SCREWS) <= (HEAD / 2 if tight else 1e-9) for y in n[back, 1]]]
    keep = np.r_[2 * held, 2 * held + 1]; touch = set()
    for _ in range(60):  # find where the plate presses on the wall
        u = solve(K, f, np.r_[keep, [2 * b for b in touch]].astype(int)); r = K @ u - f
        new = {b for b in back if b not in held and (r[2 * b] > 0 if b in touch else u[2 * b] < -1e-12)}
        if new == touch: break
        touch = new
    else: raise SystemExit("contact did not settle")
    return n, t, u.reshape(-1, 2), -u[2 * load + 1], r

def strip_fem(h=.5):
    """Half of the strip, mirrored at the middle: checks the program against the formula."""
    n, t = mesh(lambda x, y: True, round(SPAN / 2 / h), round(ST / h), h); K = t6(n, t, np.full(len(t), W)); f = np.zeros(2 * len(n)); mid = np.flatnonzero(n[:, 0] == 0)
    f[2 * mid + 1] = -.5 / len(mid); end = np.flatnonzero((n[:, 0] == SPAN / 2) & (n[:, 1] == 0)); u = solve(K, f, np.r_[2 * mid, 2 * end + 1]); return -u[2 * mid + 1].mean()

def shapes():
    from manifold3d import CrossSection, Manifold
    box = lambda x0, y0, x1, y1: CrossSection.square((x1 - x0, y1 - y0)).translate((x0, y0))
    bar = box(-SPAN/2 - 7, 0, SPAN/2 + 7, ST) + box(-4.5, 0, -3, ST + 1.2) + box(3, 0, 4.5, ST + 1.2)          # two ribs keep the string in the middle
    for x in (-SPAN/2, SPAN/2): bar -= CrossSection([[(x - .8, 0), (x + .8, 0), (x, .8)]])                       # marks where the supports go
    L = CrossSection([[(0, 0), (REACH, 0), (REACH, AT), (PT + CH, AT), (PT, AT + CH), (PT, TALL), (0, TALL)]])
    L -= CrossSection([[(LOAD - 1.5, AT + .01), (LOAD, AT - 1.2), (LOAD + 1.5, AT + .01)]])                       # groove for the string
    b = L.extrude(W)
    for s in SCREWS: b -= Manifold.cylinder(PT + 2, HOLE / 2, quality=48).rotate((0, 90, 0)).translate((-1, s, W / 2))
    return {"strip": bar.extrude(W), "bracket": b}

if __name__ == "__main__":
    import trimesh
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for name, m in shapes().items():
        g = m.to_mesh(); p = os.path.join(out, name + ".stl"); trimesh.Trimesh(np.array(g.vert_properties)[:, :3], np.array(g.tri_verts)).export(p); s = trimesh.load(p)
        assert s.is_watertight and s.is_volume and s.body_count == 1, name; print(name, "size mm", s.extents.round(1), "cm3", round(s.volume / 1000, 1))
    I = W * ST**3 / 12; formula = SPAN**3 / (48 * I); fem = strip_fem(); print("strip: program / formula", round(fem / formula, 4)); assert abs(fem / formula - 1) < .02
    n, t, u, d, r = bracket(); fine = bracket(h=.5)[3]; stiff = bracket(tight=True)[3]; thin, thick = bracket(3.8)[3], bracket(4.2)[3]
    arm = (LOAD - PT - CH)**3 / (3 * W * AT**3 / 12); wall = (LOAD - PT / 2)**3 / (3 * W * AT**3 / 12)
    print("bracket, mm per N at E=1:", round(d), "finer mesh", round(fine / d, 4), "screws tight", round(stiff / d, 3), "| formula: arm beyond the brace", round(arm), "arm from the plate", round(wall)); assert arm < stiff <= d < 1.35 * wall and abs(fine / d - 1) < .01
    both = r.reshape(-1, 2).sum(0); assert abs(both[1] - 1) < 1e-6 and abs(both[0]) < 1e-6; power = -np.log(thick / thin) / np.log(4.2 / 3.8)
    pull = {s: round(float(-r[2 * np.flatnonzero((n[:, 0] == 0) & (n[:, 1] == s))[0]]), 2) for s in SCREWS}; print("pull on each screw, N per N of load", pull)
    for g_ in (250, 500, 1000):
        F = g_ / 1000 * G; print(g_, "g  strip", [round(F * formula / e, 2) for e in (EHIGH, E0, ELOW)], "bracket", [round(float(F * d / e), 2) for e in (EHIGH, E0, ELOW)], "stress MPa: strip", round(F * SPAN / 4 * 6 / (W * ST**2), 1), "arm", round(F * (LOAD - PT - CH) * 6 / (W * AT**2), 1))
    path = [i for p0, p1 in (((0, 0), (REACH, 0)), ((REACH, AT), (PT + CH, AT)), ((PT, AT + CH), (PT, TALL)), ((0, TALL), (0, 0))) for i in sorted(np.flatnonzero((abs((n[:, 0] - p0[0]) * (p1[1] - p0[1]) - (n[:, 1] - p0[1]) * (p1[0] - p0[0])) < 1e-6) & (n[:, 0] >= min(p0[0], p1[0])) & (n[:, 0] <= max(p0[0], p1[0])) & (n[:, 1] >= min(p0[1], p1[1])) & (n[:, 1] <= max(p0[1], p1[1]))), key=lambda i: np.hypot(*(n[i] - p0)))[::4]]
    json.dump({"c": float(d), "power": float(power), "tight": float(stiff / d), "shape": [[*n[i].round(1).tolist(), *u[i].round(1).tolist()] for i in path]}, open(os.path.join(out, "bend.json"), "w")); print("thickness power", round(float(power), 2))
