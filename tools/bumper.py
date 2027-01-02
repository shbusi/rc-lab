"""Makes the print file of one version of the shared bumper (drawing.html) from its drawing code. Needs node, numpy, manifold3d, trimesh.
Usage: python3 tools/bumper.py <drawing code> <out.stl>   Then add the code and the path to FILES in bumper.js.
The sizes come from bumper.js itself, so the drawing on the page and the file can't drift apart."""
import json, subprocess, sys
from pathlib import Path
import numpy as np, trimesh
from manifold3d import CrossSection, Manifold

ROOT = Path(__file__).resolve().parent.parent
JS = "const B=require('./bumper.js'),d=B.decode(process.argv[1]);if(!d||B.check(d).stop.length)process.exit(1);console.log(JSON.stringify({d,...B.solid(d)}))"

def make(code):
    s = json.loads(subprocess.run(["node", "-e", JS, code], cwd=ROOT, check=True, capture_output=True, text=True).stdout); d = s["d"]
    poly = lambda p: CrossSection([p]) + CrossSection([p[::-1]])  # whichever way the points run
    upright = lambda m: m.rotate((90, 0, 0))  # a shape drawn in x and z, pushed along y from 0 to minus its depth
    deep = d["e"] + d["t"] + d["C"] + 4
    m = poly(s["top"]).extrude(d["h"]) ^ upright(poly(s["front"]).extrude(deep)).translate((0, 1, 0))
    for p in s["posts"]:
        rod = lambda a, b, r0, r1: upright(Manifold.cylinder(b, r0, r1, 64)).translate((p["x"], a, p["z"]))
        r = p["d"] / 2; n = d["C"] - .6
        m += rod(p["from"] + 1, n + 1, r, r) + rod(p["from"] - n, .6, r, r - .6)  # the tip is chamfered so it finds the ring
        if s["dimple"]: m -= Manifold.cylinder(2, s["dimple"]["d"] / 2, -1, 32).translate((p["x"], s["dimple"]["y"], p["z"] + r - s["dimple"]["deep"]))
    for h in s["holes"]: m -= upright(Manifold.cylinder(deep, h["d"] / 2, -1, 48)).translate((h["x"], 1, h["z"]))
    if s["slot"]: q = s["slot"]; m -= upright(CrossSection.square((q["w"] - 3, .01), True).offset(1.5, quality=48).extrude(deep)).translate((0, 1, q["z"]))
    return m.rotate((180, 0, 0)).translate((0, 0, d["h"])), d  # the flat top edge goes on the bed

if __name__ == "__main__":
    m, d = make(sys.argv[1]); g = m.to_mesh(); trimesh.Trimesh(np.array(g.vert_properties)[:, :3], np.array(g.tri_verts)).export(sys.argv[2])
    t = trimesh.load(sys.argv[2]); want = [d["w"], d["t"] + max(d["e"], d["C"]), d["h"]]
    assert t.is_watertight and t.is_volume and t.body_count == 1 and np.allclose(t.extents, want, atol=.02), (t.extents, want); print("size mm", t.extents.round(2), "cm3", round(t.volume / 1000, 2))
