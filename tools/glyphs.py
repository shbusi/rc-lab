"""Turns the three decal fonts into outline shapes (glyphs.js). Needs fonttools and brotli.
Usage: python3 tools/glyphs.py <node_modules/@fontsource>   (packages racing-sans-one, black-ops-one, bangers)"""
import json, sys
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 -.'&#!ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÑÒÓÔÕÖØÙÚÛÜÝ"
out = {}
for key, pkg in {"speed": "racing-sans-one", "stencil": "black-ops-one", "burst": "bangers"}.items():
    font = TTFont(next(Path(sys.argv[1], pkg, "files").glob("*-latin-400-normal.woff2")))
    cmap, gs = font.getBestCmap(), font.getGlyphSet()
    def bounds(name):
        p = BoundsPen(gs); gs[name].draw(p); return p.bounds
    k = 100 / bounds(cmap[ord("H")])[3]  # cap height becomes 100 units
    out[key] = {}
    for c in CHARS:
        if ord(c) not in cmap: print("missing", key, c); continue
        name = cmap[ord(c)]; pen = SVGPathPen(gs, ntos=lambda v: f"{round(v, 1):g}")
        gs[name].draw(TransformPen(pen, (k, 0, 0, -k, 0, 0)))
        b = bounds(name)
        out[key][c] = [round(gs[name].width * k, 1), pen.getCommands(), [round(v, 1) for v in (b[0]*k, -b[3]*k, b[2]*k, -b[1]*k)] if b else None]
head = "// Letter outlines made by tools/glyphs.py from Racing Sans One, Black Ops One and Bangers (SIL Open Font License 1.1, see FONT-LICENSES.txt).\n"
Path("glyphs.js").write_text(head + "(function(r){const G=" + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";if(typeof module!=='undefined')module.exports=G;else r.Glyphs=G})(this);\n")
