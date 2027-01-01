"""Makes prints/pinion-tray.stl: a tray with one labelled well per pinion, 9 to 24 teeth. Needs manifold3d, trimesh, fonttools.
Usage: python3 tools/pinion_tray.py <Black Ops One font file> <out.stl>"""
import sys
import numpy as np, trimesh
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont
from manifold3d import CrossSection, Manifold

def outline(font, text, height):
    """Text as a flat shape, centred on 0,0, with capitals `height` tall."""
    gs, cmap, x, rings = font.getGlyphSet(), font.getBestCmap(), 0, []
    for ch in text:
        pen = DecomposingRecordingPen(gs); gs[cmap[ord(ch)]].draw(pen); ring = []
        for op, a in pen.value:
            if op == "moveTo": ring = [a[0]]
            elif op == "lineTo": ring.append(a[0])
            elif op == "qCurveTo":
                pts, p0 = list(a), ring[-1]
                for i, c in enumerate(pts[:-1]):
                    end = pts[-1] if i == len(pts) - 2 else ((c[0] + pts[i + 1][0]) / 2, (c[1] + pts[i + 1][1]) / 2)
                    ring += [tuple((1-t)**2*p0[k] + 2*t*(1-t)*c[k] + t*t*end[k] for k in (0, 1)) for t in (.25, .5, .75, 1)]; p0 = end
            elif op == "curveTo":
                p0, (c1, c2, end) = ring[-1], a
                ring += [tuple((1-t)**3*p0[k] + 3*t*(1-t)**2*c1[k] + 3*t*t*(1-t)*c2[k] + t**3*end[k] for k in (0, 1)) for t in (.25, .5, .75, 1)]
            elif op in ("closePath", "endPath"): rings.append([(px + x, py) for px, py in ring])
        x += gs[cmap[ord(ch)]].width
    s = CrossSection([r[::-1] for r in rings]); b = s.bounds()
    return s.translate((-(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2)).scale((height / (b[3] - b[1]),) * 2)

def solid(shape):
    """Fill gaps under 0.6 mm and round off points under 1 mm, which a 0.4 mm nozzle can't print."""
    return shape.offset(.3, quality=32).offset(-.8, quality=32).offset(.5, quality=32)
def block(w, d, r, h):
    """Rounded block with a 1 mm chamfer around the bottom edge."""
    return Manifold.batch_hull([rounded(w - 2, d - 2, r - 1).extrude(h), rounded(w, d, r).extrude(h - 1).translate((0, 0, 1))])
def rounded(w, d, r): return CrossSection.square((w - 2 * r, d - 2 * r), True).offset(r, quality=48)
def save(m, path):
    g = m.to_mesh(); t = trimesh.Trimesh(np.array(g.vert_properties)[:, :3], np.array(g.tri_verts)); t.export(path)
    t = trimesh.load(path); assert t.is_watertight and t.is_volume and t.body_count == 1, path
    print(path, "size mm", t.extents.round(1), "cm3", round(t.volume / 1000, 1)); return t

CELL_X, CELL_Y, H, DEPTH = 26, 32, 10, 6.5
def tray(font):
    m = block(4 * CELL_X + 4, 4 * CELL_Y + 2, 5, H)
    for i, teeth in enumerate(range(9, 25)):
        x, y = (i % 4 - 1.5) * CELL_X, (1.5 - i // 4) * CELL_Y
        d = (teeth + 2) * 0.8 + 0.8  # outside diameter of a 0.8 module gear (32 pitch is 0.794) plus 0.8 mm of play
        m -= CrossSection.circle(d / 2, 96).extrude(H).translate((x, y + 4.5, H - DEPTH))
        m += solid(outline(font, str(teeth), 7)).extrude(1).translate((x, y - 11, H - 0.2))  # raised 0.8 mm: swap filament here for coloured labels
    return m
if __name__ == "__main__": save(tray(TTFont(sys.argv[1])), sys.argv[2])
