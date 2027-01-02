"""Shapes for parts.py, written as scripts for Bob (https://github.com/Bndrwe/bob), and the one GLB made from its answers.

Every shape lands on a pile. done(name) closes the pile as one part, and build() lets Bob make them all.
Lengths are the game's own centimetres. Bob is run without a network and can write only to its work folder.
"""
import json, math, struct, subprocess, sys
from collections import namedtuple
from pathlib import Path
import numpy as np

TAU = 2 * math.pi
Point = namedtuple("Point", "x y z")
pile, parts, bent = [], [], []
n_ = lambda v: f"{v:.5f}".rstrip("0").rstrip(".") if abs(v) > 5e-6 else "0"
pts = lambda ps: "[" + ", ".join("(" + ", ".join(n_(c) for c in p) + ")" for p in ps) + "]"

def boxed(work, program, *args):
    """Runs a program in `work`, with no network and every other folder read-only."""
    box = 'mount --bind "$1" "$1" && mount -o remount,bind,ro / && cd "$1" && shift && exec env -i HOME=/nowhere PATH=/usr/bin:/bin setpriv --no-new-privs "$@"'
    r = subprocess.run(["unshare", "-r", "-n", "-m", "sh", "-c", box, "sh", str(work), str(program), *args], capture_output=True, text=True)
    if r.returncode: sys.exit(f"{Path(program).name} stopped:\n{(r.stdout + r.stderr)[-3000:]}")
    return r.stdout + r.stderr
def bob(home, work, *args): return boxed(work, home / "bob", *args)

class Matrix: # 4x4 moves, turns and sizes; A @ B does B first
    def __new__(cls, rows): return np.array(rows, float)
    @staticmethod
    def Translation(p): m = np.eye(4); m[:3, 3] = p; return m
    @staticmethod
    def Diagonal(d): return np.diag(np.array(d, float))
    @staticmethod
    def Rotation(a, axis):
        c, s = math.cos(a), math.sin(a); i, k = {"X": (1, 2), "Y": (2, 0), "Z": (0, 1)}[axis]; m = np.eye(4); m[i, i] = m[k, k] = c; m[i, k] = -s; m[k, i] = s; return m
    @staticmethod
    def Aim(p, q): # z turned to point from p to q, and moved to p
        d = np.subtract(q, p); d = d / np.linalg.norm(d); u = np.cross((0, 1, 0) if abs(d[1]) < 0.9 else (1, 0, 0), d); u /= np.linalg.norm(u)
        m = np.eye(4); m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = u, np.cross(d, u), d, p; return m

class Shape:
    def __init__(self, made, mat): self.made, self.mat, self.m, self.bend = made, mat, np.eye(4), None; pile.append(self)
    def transform(self, m): self.m = m @ self.m; return self
    def script(self):
        """The moves as Bob has them: size, then turns about x, y and z, then the way."""
        a = self.m[:3, :3]; size = np.linalg.norm(a, axis=0)
        if np.linalg.det(a) < 0: size[0] *= -1
        r = a / size; assert np.allclose(r.T @ r, np.eye(3), atol=1e-6), "a shape is skewed"
        ry = -math.asin(max(-1, min(1, r[2, 0])))
        rx, rz = (math.atan2(r[2, 1], r[2, 2]), math.atan2(r[1, 0], r[0, 0])) if abs(r[2, 0]) < 0.999999 else (math.atan2(-r[1, 2], r[1, 1]), 0)
        out = self.made
        for op, v, same in (("scale", size, 1), ("rot", [math.degrees(x) for x in (rx, ry, rz)], 0), ("move", self.m[:3, 3], 0)):
            if not np.allclose(v, same, atol=1e-6): out += f" | {op}({', '.join(n_(x) for x in v)})"
        return out

def lathe(profile, mat, seg=36, x=0, y=0): # profile: (radius, z) from one end to the other, spun around z
    p = [(0 if r < 0.005 else r, z) for r, z in profile]
    if p[0][0]: p.insert(0, (0, p[0][1]))
    if p[-1][0]: p.append((0, p[-1][1]))
    return Shape(f"revolve({pts(p)}, segs={seg})", mat).transform(Matrix.Translation((x, y, 0)))
def shell(profile, mat, seg=40): # like lathe, but the profile closes on itself: a ring with any section
    return Shape(f"revolve({pts([*profile, profile[0]])}, segs={seg})", mat)
def rod(r, z0, z1, mat, seg=20, x=0, y=0, c=0.06):
    return lathe([(0, z0), (r - c, z0), (r, z0 + c), (r, z1 - c), (r - c, z1), (0, z1)], mat, seg, x, y)
def flat(loops, z0, z1, mat, bevel=0.08): # an outline with holes, made solid
    holes = f", holes=[{', '.join(pts(h) for h in loops[1:])}]" if loops[1:] else ""
    return Shape(f"extrude2d({pts(loops[0])}, z0={n_(z0)}, z1={n_(z1)}{holes}) | bevel(rim, {n_(bevel)})", mat)
def loft(rows, mat): # skins over rings of points, with flat ends
    a, b = np.array(rows[0], float), np.array(rows[1], float); area = sum(np.cross(a[i] - a[0], a[i + 1] - a[0]) for i in range(1, len(a) - 1))
    if np.dot(area, b.mean(0) - a.mean(0)) < 0: rows = [r[::-1] for r in rows]
    return Shape(f"loft([{', '.join(pts(r) for r in rows)}])", mat)
def tube(p, q, r, mat, seg=12, steps=5):
    p, q = np.array(p, float), np.array(q, float); m = Matrix.Aim(p, q); k = np.linalg.norm(q - p)
    return Shape(f"loft([[({n_(r)} * cos(radians(a)), {n_(r)} * sin(radians(a)), z) for a in range(0, 360, {360 // seg})] for z in linspace(0, {n_(k)}, {steps + 1})])", mat).transform(m)
def helix(r, wire, z0, z1, turns, mat, per=16): # a flat coil closes each end, like a ground spring
    n = int(turns * per); at = lambda i: z0 + wire + (z1 - z0 - 2 * wire) * min(max(i - per, 0), n) / n
    return Shape(f"tube({pts([(r * math.cos(i * TAU / per), r * math.sin(i * TAU / per), at(i)) for i in range(n + 2 * per + 1)])}, {n_(wire)}, segs=8)", mat)
def ball(r, x, y, z, mat, sx=1, sy=1, sz=1, seg=16, rings=None):
    return Shape(f"sphere({n_(r)}, segs={seg}, rings={rings or seg // 2 + 1})", mat).transform(Matrix.Translation((x, y, z)) @ Matrix.Diagonal((sx, sy, sz, 1)))
def ring(big, small, z, mat, x=0, y=0, seg=18, sides=8, turn=None): # a round ring, for eyelets and trim
    return Shape(f"torus({n_(big)}, {n_(small)}, segs={seg}, rings={sides})", mat).transform(Matrix.Translation((x, y, z)) @ (np.eye(4) if turn is None else turn))

def done(name, upright=False, burn=None):
    """Closes the pile as a part. upright turns z into y; burn(point) says how far from the heat a point was."""
    mats = {}
    for s in pile: # a shape with a bend is made first, its points are moved, and it is loaded again
        if s.bend: bent.append((f"{name}_bent", s.made, s.bend)); s.made = f'load("{name}_bent.obj")'
    for s in pile: mats.setdefault(s.mat, []).append(s.script())
    text = "".join(f"{'hex_' + k[1:] if k[0] == '#' else k + '_'} = join(\n  " + ",\n  ".join(v) + ") | smooth(34)\n" for k, v in mats.items())
    parts.append((name, text, upright, burn)); pile.clear()

HEAT = [(0, (1, 0.56, 0.12)), (0.3, (1, 0.3, 0.36)), (0.6, (0.62, 0.2, 0.95)), (1, (0.5, 0.36, 1))] # straw, rose, violet, lilac
def heat(t):
    t = max(0, min(1, t))
    for (a, c), (b, d) in zip(HEAT, HEAT[1:]):
        if t <= b: k = (t - a) / (b - a); return [x + (y - x) * k for x, y in zip(c, d)]

def read(file):
    """The meshes of a GLB: {node: [(material, {attribute: numbers}, triangles)]}."""
    raw = Path(file).read_bytes(); size = struct.unpack_from("<I", raw, 12)[0]; j = json.loads(raw[20:20 + size])
    def get(i):
        a = j["accessors"][i]; v = j["bufferViews"][a["bufferView"]]; kind = {5121: "u1", 5123: "<u2", 5125: "<u4", 5126: "<f4"}[a["componentType"]]; w = {"SCALAR": 1, "VEC3": 3, "VEC4": 4}[a["type"]]
        x = np.frombuffer(raw, kind, a["count"] * w, 28 + size + v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, w); return x / np.iinfo(x.dtype).max if a.get("normalized") else x
    return {n["name"]: [(j["materials"][p["material"]].get("name"), {k: get(i) for k, i in p["attributes"].items()}, get(p["indices"]).reshape(-1, 3)) for p in j["meshes"][n["mesh"]]["primitives"]] for n in j["nodes"] if "mesh" in n}

def build(home, work, outs):
    """Lets Bob make every part, and packs them into GLB files, outs = {file: names or None for all}, with the numbers rounded a little, so the file packs small."""
    home, work = Path(home).resolve(), Path(work).resolve(); work.mkdir(parents=True, exist_ok=True)
    for name, text, *_ in parts: (work / f"{name}.pipe").write_text(text)
    if bent:
        for name, made, _ in bent: (work / f"{name}.pipe").write_text(f"raw = {made}\n")
        bob(home, work, "eval", "-q", "--out-dir", ".", "--ext", "obj", *[f"{b[0]}.pipe" for b in bent])
        for name, _, bend in bent:
            rows = [l.split() for l in (work / f"{name}.obj").read_text().splitlines()]
            (work / f"{name}.obj").write_text("".join("v " + " ".join(f"{c:.5f}" for c in bend([float(c) for c in l[1:4]])) + "\n" if l[0] == "v" else "f " + " ".join(c.split("/")[0] for c in l[1:]) + "\n" for l in rows if l and l[0] in "vf"))
    said = bob(home, work, "eval", "-q", "--scene", "--out-dir", ".", "--ext", "glb", *[f"{p[0]}.pipe" for p in parts])
    for line in said.splitlines():
        made = json.loads(line)
        for k, v in made["parts"].items():
            if not v["watertight"] or v["volume"] <= 0: sys.exit(f'{made["script"]}: {k} has a gap or is inside out')
    for out, only in outs.items(): pack(work, out, only)

def pack(work, out, only): # only: the parts that go into this file, or None for all
    blob, views, acc, meshes, names, note = bytearray(), [], [], [], [], []
    def put(a, kind, target, **more):
        a = np.ascontiguousarray(a); blob.extend(b"\0" * (-len(blob) % 4)); views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": a.nbytes, "target": target}); blob.extend(a.tobytes())
        acc.append({"bufferView": len(views) - 1, "componentType": {"f": 5126, "B": 5121, "H": 5123, "I": 5125}[a.dtype.char], "count": len(a) if a.ndim > 1 else a.size, "type": kind, **more}); return len(acc) - 1
    for name, _, upright, burn in [p for p in parts if only is None or p[0] in only]:
        prims, count = [], 0
        for node, ((_, at, tri),) in read(work / f"{name}.glb").items():
            mat = "#" + node[4:] if node.startswith("hex_") else node[:-1]
            p, v = np.round(at["POSITION"] * 256) / 256, np.round(at["NORMAL"] * 64) / 64
            one, back = np.unique(np.c_[p, v].astype("<f4") + 0.0, axis=0, return_inverse=True); tri = back.reshape(-1)[tri]
            a, b, c = (one[tri[:, i], :3] for i in range(3)); tri = tri[np.linalg.norm(np.cross(b - a, c - a), axis=1) > 1e-7] # rounding can flatten a sliver
            p, v = one[:, :3], one[:, 3:]; model = np.c_[p[:, 0], -p[:, 2], p[:, 1]] # Bob writes y up
            if not upright: p, v = model, np.c_[v[:, 0], -v[:, 2], v[:, 1]]
            attr = {"POSITION": put(p.astype("<f4"), "VEC3", 34962, min=p.min(0).tolist(), max=p.max(0).tolist()), "NORMAL": put(v.astype("<f4"), "VEC3", 34962)}
            if burn: attr["COLOR_0"] = put(np.array([[*(round(255 * c) for c in heat(burn(Point(*q)))), 255] for q in model.tolist()], "u1"), "VEC4", 34962, normalized=True)
            if mat not in names: names.append(mat)
            prims.append({"attributes": attr, "indices": put(tri.reshape(-1).astype("<u2" if len(p) < 65536 else "<u4"), "SCALAR", 34963), "material": names.index(mat)}); count += len(tri)
        meshes.append({"name": name, "primitives": prims}); note.append(f"{name} {count}")
    blob.extend(b"\0" * (-len(blob) % 4))
    j = json.dumps({"asset": {"version": "2.0", "generator": "Bob, packed by tools/bob"}, "scene": 0, "scenes": [{"nodes": list(range(len(meshes)))}], "nodes": [{"name": m["name"], "mesh": i} for i, m in enumerate(meshes)], "meshes": meshes, "materials": [{"name": n} for n in names], "accessors": acc, "bufferViews": views, "buffers": [{"byteLength": len(blob)}]}, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4)
    Path(out).write_bytes(struct.pack("<4sIIII", b"glTF", 2, 28 + len(j) + len(blob), len(j), 0x4E4F534A) + j + struct.pack("<II", len(blob), 0x004E4942) + blob)
    print(", ".join(note))
