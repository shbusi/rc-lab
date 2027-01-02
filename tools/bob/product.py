#!/usr/bin/env python3
"""Product picture of the named tray and wheel stand, in black PETG with fine print lines. A render, not a photo.

Usage: tools/bob/product.py <folder from setup.sh> <tray.stl> <stand.stl> <out.png>     (needs numpy)
"""
import shutil
from kit import *

home = Path(sys.argv[1]).resolve(); work = home / "product"; work.mkdir(exist_ok=True)
for name, file in zip(("tray", "stand"), sys.argv[2:4]): shutil.copy(file, work / f"{name}.stl")
PETG = 'smooth(30) | mat("petg", color="#1d1e21", roughness=0.34, metallic=0, shader="stripes", color2="#1a1b1e", scale=2, bump=0.15, wear=0, round=0)' # round=0: Bob's soft edges tear around letters and holes
# Millimetres in the files, metres here. Each piece stands on the table, turned a little.
text = "".join(f'{n}_ = load("{n}.stl") | align(x, center, 0) | align(y, center, 0) | align_z0(0) | rot(0, 0, {a}) | move({x}, {y}, 0) | scale(0.001) | {PETG}\n' for n, a, x, y in (("tray", 6.9, -48, 0), ("stand", -14.3, 72, 12)))
text += 'table = plane(3, 3) | mat("table", color="#0b3bd9", roughness=0.6, wear=0)\n'
for at, size, power in (((-0.22, 0.16, 0.3), 0.2, 1.9), ((0.26, -0.06, 0.18), 0.12, 0.8), ((0, 0.33, 0.12), 0.26, 1.2)): text += f'light("area", at={at}, look=(0, 0, 0.01), size={size}, power={power})\n'
text += "camera((0.06, -0.33, 0.3), (0.006, 0, 0.01), fov=32.4)\nworld(color=(0.25, 0.25, 0.25), strength=0.2)\nrender(size=(1500, 1125), spp=64, tonemap=none, exposure=0, bloom=0, ground=false)\n"
(work / "product.pipe").write_text(text); print(bob(home, work, "eval", "-q", "--render", "product.png", "product.pipe").strip() or "done"); shutil.copy(work / "product.png", sys.argv[4])
