#!/usr/bin/env python3
"""Pictures of every graded part, trail piece and topper, for the workshop in build.html. Run it after parts.py.

Usage: tools/bob/cards.py <folder from setup.sh> <truck-parts.glb> <out folder> [name+name ...]     (needs numpy and Pillow)
Writes square see-through WebP files.
"""
import os
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
from kit import *

home, work, out = Path(sys.argv[1]).resolve(), Path(sys.argv[1]).resolve() / "cards", Path(sys.argv[3]); work.mkdir(exist_ok=True)
parts = read(sys.argv[2])
srgb = lambda c: tuple(round(12.92 * x if x <= 0.0031308 else 1.055 * x ** (1 / 2.4) - 0.055, 4) for x in c)
look = lambda color, rough, metal=1, more="": f'mat("x", color={srgb(color)}, roughness={rough}, metallic={metal}, wear=0{more})'
HOT = 'mat("x", color=(1, 1, 1), texture="heat.png", roughness=0.2, metallic=1, wear=0)'
GRADE = [look((0.3, 0.34, 0.45), 0.55, 0), look((0.62, 0.65, 0.7), 0.3), look((0.85, 0.03, 0.06), 0.24), HOT]
RED = look((0.75, 0.02, 0.03), 0.35, 0); ACCENT = [RED, RED, look((1, 0.62, 0), 0.35, 0), look((1, 0.58, 0.14), 0.2)]
REST = {"S": look((0.75, 0.77, 0.8), 0.22), "D": look((0.02, 0.022, 0.03), 0.5, 0), "C": look((0.95, 0.36, 0.14), 0.25), "P": look((1, 0.62, 0), 0.3, 0),
        "W": look((0.01, 0.02, 0.06), 0.08, 0), "H": look((0.95, 0.97, 1), 0.2, 0), "T": look((0.8, 0.01, 0.03), 0.3, 0)}
TRAIL = {"bolt": 1, "spring": 2, "gear": 3}; LILAC = look((0.5, 0.24, 1), 0.2)
POSE = {"wheel": (0, 0, 22), "shock": (0, 24, 12), "arm": (-62, 0, 32), "motor": (0, 0, 48), "bolt": (0, 28, 0), "spring": (0, 28, 0), "gear": (0, 0, 30), "body": (0, 0, -42), "bumper": (0, 0, -58), "top": (0, 0, -62), "crate": (0, 0, -32), "champ": (0, 0, -20), "power": (0, 0, -40)}
# The colors of heated metal as a strip. Each point finds its color on it by its place along the strip.
Image.fromarray(np.array([[[round(255 * c) for c in srgb(heat(i / 255))] for i in range(256)]] * 4, "u1")).save(work / "heat.png")
along = np.array([heat(i / 255) for i in range(256)])
LIGHTS = "".join(f'light("area", at={at}, look=(0, 0, 0), size={size}, power={power}, color={color})\n' for at, size, power, color in (
    ((-14, -16, 22), 12, 5200, (1, 1, 1)), ((20, -10, 6), 7, 2400, (1, 0.95, 0.88)), ((4, 18, 12), 10, 4200, (0.88, 0.93, 1)), ((-18, -6, -4), 8, 900, (1, 1, 1))))

def card(name):
    kind = name.rstrip("0123456789"); g = TRAIL.get(name) or (2 if kind == "x_nengine" else 1 if kind[:2] == "x_" else 3 if kind in ("top", "crate", "champ") else int(name[-1])); groups = []
    turn = np.eye(4)
    for axis, a in zip("XYZ", POSE.get(kind, (0, 0, -40))): turn = Matrix.Rotation(math.radians(a), axis) @ turn
    for mat, at, tri in parts[name]:
        p = np.array(at["POSITION"], float); p = np.c_[p[:, 0], -p[:, 2], p[:, 1]] # z up, as Bob has it
        if kind == "bumper": tri = tri[(p[tri][:, :, 0] > 0).all(1)] # the front one is enough
        groups.append((mat, p, tri, at.get("COLOR_0")))
    used = np.concatenate([p[np.unique(t)] for _, p, t, _ in groups]); size = 0.2 if kind in ("body", "bumper") else 1; mid = used.mean(0) if kind[:2] == "x_" or kind in ("body", "bumper", "top", "crate", "champ", "power") else 0
    place = lambda p: (p - mid) * size @ turn[:3, :3].T
    text = ""
    for i, (mat, p, tri, hot) in enumerate(groups):
        if hot is not None: uv = (np.abs(hot[:, None, :3] - along[None]).sum(2).argmin(1) + 0.5) / 256
        else: uv = np.zeros(len(p))
        (work / f"{name}_{i}.obj").write_text("".join(f"v {x:.5f} {y:.5f} {z:.5f}\n" for x, y, z in place(p)) + "".join(f"vt {u:.5f} 0.5\n" for u in uv) + "".join("f " + " ".join(f"{k + 1}/{k + 1}" for k in t) + "\n" for t in tri.tolist()))
        how = look([int(mat[k:k + 2], 16) / 255 for k in (1, 3, 5)], 0.38, 0).replace(str(srgb([int(mat[k:k + 2], 16) / 255 for k in (1, 3, 5)])), f'"{mat}"') if mat[0] == "#" else REST.get(mat) or (ACCENT[g] if mat == "A" else LILAC if name == "gear" else GRADE[g])
        text += f'p{i} = load("{name}_{i}.obj") | smooth(34) | {how}\n'
    view = np.array((0, -1, 0.42)) / math.hypot(1, 0.42); right = np.array((1, 0, 0)); up = np.cross(view, right); q = place(used); a, b = q @ right, q @ up
    look_at = right * (a.min() + a.max()) / 2 + up * (b.min() + b.max()) / 2 + view * (q @ view).mean(); wide = max(np.ptp(a), np.ptp(b)) * 1.06; far = 60 # from afar, so near and far edges look alike
    text += LIGHTS + 'world(color=(0.58, 0.68, 1), strength=0.35)\n' + f"camera({tuple(look_at + view * far)}, {tuple(look_at)}, fov={math.degrees(2 * math.atan(wide / 2 / far)):.4f})\nrender(size=(576, 576), spp=48, transparent=true, tonemap=none, exposure=0, bloom=0, ground=false, threads=2)\n"
    (work / f"{name}.pipe").write_text(text.replace("np.float64", "")); said = bob(home, work, "eval", "-q", "--render", f"{name}.png", f"{name}.pipe")
    if said.strip(): print(name, said.strip())
    Image.open(work / f"{name}.png").convert("RGBA").resize((288, 288), Image.LANCZOS).save(out / f"{name}.webp", quality=84, method=6)

names = sys.argv[4].split("+") if len(sys.argv) > 4 else list(parts)
with ThreadPoolExecutor(max(1, (os.cpu_count() or 2) // 2)) as pool: list(pool.map(card, names))
print("made", len(names))
