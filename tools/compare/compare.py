#!/usr/bin/env python3
"""Makes the same truck parts with Bob and Blender, or with two versions of one of them, and puts the results side by side.

Usage: tools/compare/compare.py <out folder> <bob:folder | blender:folder> ... [--parts wheel2+shock2+motor1]     (needs numpy and Pillow)
The folders come from tools/bob/setup.sh and tools/blender/setup.sh. To try a new version, set it up in a folder of its own and name both.
Writes index.html (one file, in Korean) and numbers.json. The recipes are tools/bob/parts.py for every program; each makes the shapes and the picture its own way,
with the same camera, lights, colors and number of samples. The checks are done here, not by the programs. Each runs without a network.
"""
import base64, gzip, hashlib, io, json, math, os, statistics, subprocess, sys, time
from datetime import date
from html import escape
from pathlib import Path
import numpy as np
from PIL import Image
here = Path(__file__).resolve().parent; sys.path.insert(0, str(here.parent / "bob"))
import kit
from kit import Matrix, boxed, read

TIMES, SIZE, SAMPLES = 3, 576, 48
STEEL, RED, YELLOW = ((0.81, 0.83, 0.85), 0.3, 1), ((0.93, 0.19, 0.27), 0.24, 1), ((1, 0.81, 0), 0.35, 0)
LOOK = {"S": ((0.88, 0.89, 0.91), 0.22, 1), "D": ((0.15, 0.16, 0.19), 0.5, 0), "C": ((0.98, 0.63, 0.41), 0.25, 1), "A": YELLOW, "P": YELLOW, "W": ((0.1, 0.15, 0.27), 0.08, 0), "H": ((0.98, 0.99, 1), 0.2, 0), "T": ((0.91, 0.1, 0.19), 0.3, 0)}
GRADE = [((0.58, 0.62, 0.7), 0.55, 0), STEEL, RED, ((0.75, 0.7, 0.66), 0.25, 1)] # the burnt colors of titanium are left out
POSE = {"wheel": (0, 0, 22), "shock": (0, 24, 12), "arm": (-62, 0, 32), "motor": (0, 0, 48), "bolt": (0, 28, 0), "spring": (0, 28, 0), "gear": (0, 0, 30)}
KOREAN = {"wheel": "바퀴", "shock": "쇼크", "arm": "서스펜션 암", "motor": "모터", "bolt": "볼트", "spring": "스프링", "gear": "기어", "top": "지붕 장식"}
LIGHTS = [((-14, -16, 22), 12, 5200, (1, 1, 1)), ((20, -10, 6), 7, 2400, (1, 0.95, 0.88)), ((4, 18, 12), 10, 4200, (0.88, 0.93, 1)), ((-18, -6, -4), 8, 900, (1, 1, 1))]

def recipes(names):
    """Runs parts.py with the real kit, and keeps only the parts asked for."""
    kit.build = lambda *_: None; sys.argv[1:] = [".", "x.glb"]
    exec(compile((here.parent / "bob/parts.py").read_text(), "parts.py", "exec"), {"__name__": "parts"})
    missing = set(names) - {p[0] for p in kit.parts}
    if missing: sys.exit("No such part: " + ", ".join(sorted(missing)))
    kit.parts[:] = [p for p in kit.parts if p[0] in names]; kit.bent[:] = [b for b in kit.bent if b[0].rsplit("_", 1)[0] in names]

def check(groups):
    """Looks for gaps, and pieces that are inside out, in each material's mesh."""
    gaps = inside = 0; volume = 0.0; points = np.concatenate([g[1]["POSITION"] for g in groups]).astype(float)
    for _, at, tri in groups:
        p = at["POSITION"].astype(float); best = None
        for shift in (0, 0.5): # two grids, so that a point near the edge of a cell can't look like a gap
            _, same = np.unique(np.floor(p * 1000 + shift), axis=0, return_inverse=True); t = same.reshape(-1)[tri]; keep = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 2] != t[:, 0]); t = t[keep]
            n = t.max() + 1; a, b = t.reshape(-1), np.roll(t, -1, 1).reshape(-1); keys, sums = np.unique(np.minimum(a, b) * n + np.maximum(a, b), return_inverse=True)
            count = int(np.abs(np.bincount(sums.reshape(-1), np.where(a < b, 1, -1))).sum())
            if best is None or count < best[0]: best = count, t, tri[keep]
        count, t, real = best; gaps += count
        root = np.arange(t.max() + 1)
        while True: # every point takes the lowest number among its neighbors until nothing changes
            low = root[t].min(1); new = root.copy()
            for k in range(3): np.minimum.at(new, t[:, k], low)
            if (new == root).all(): break
            root = new
        q = p[real]; each = np.einsum("ij,ij->i", q[:, 0], np.cross(q[:, 1], q[:, 2])) / 6; per = np.bincount(root[t[:, 0]], each); used = np.unique(root[t[:, 0]])
        inside += int((per[used] <= 0).sum()); volume += each.sum()
    return {"triangles": int(sum(len(g[2]) for g in groups)), "gaps": gaps, "inside_out": inside, "volume": volume, "box": np.ptp(points, axis=0).tolist()}

def scene(work, name, groups):
    """Writes the part's pieces and returns the picture to take: nothing in it belongs to one program."""
    kind = name.rstrip("0123456789"); g = int(name[-1]) if name[-1] in "0123" and kind in ("wheel", "shock", "arm", "motor", "body", "bumper") else 1; turn = np.eye(4); pieces, used = [], []
    for axis, a in zip("XYZ", POSE.get(kind, (0, 0, -40))): turn = Matrix.Rotation(math.radians(a), axis) @ turn
    place = {n: np.c_[at["POSITION"][:, 0], -at["POSITION"][:, 2], at["POSITION"][:, 1]].astype(float) for n, at, _ in groups}; every = np.concatenate(list(place.values())); scale = 10 / np.ptp(every, axis=0).max(); mid = (every.max(0) + every.min(0)) / 2
    for i, (mat, _, tri) in enumerate(groups):
        one, back = np.unique(np.round(place[mat], 5), axis=0, return_inverse=True); p = (one - mid) * scale @ turn[:3, :3].T; used.append(p); mat = "#" + mat[4:] if mat.startswith("hex_") else mat[0]
        (work / f"{name}_{i}.obj").write_text("".join(f"v {x:.5f} {y:.5f} {z:.5f}\n" for x, y, z in p) + "".join("f {} {} {}\n".format(*t) for t in back.reshape(-1)[tri] + 1 if len(set(t)) == 3))
        pieces.append((f"{name}_{i}.obj", *(([int(mat[k:k + 2], 16) / 255 for k in (1, 3, 5)], 0.38, 0) if mat[0] == "#" else GRADE[g] if mat == "G" else LOOK[mat])))
    q = np.concatenate(used); view = np.array((0, -1, 0.42)) / math.hypot(1, 0.42); right = np.array((1, 0, 0)); up = np.cross(view, right); a, b = q @ right, q @ up
    at = right * (a.min() + a.max()) / 2 + up * (b.min() + b.max()) / 2 + view * (q @ view).mean(); far = 60
    return {"out": f"{name}.png", "pieces": pieces, "lights": LIGHTS, "sky": ((0.58, 0.68, 1), 0.35), "at": at.tolist(), "eye": (at + view * far).tolist(), "fov": math.degrees(2 * math.atan(max(np.ptp(a), np.ptp(b)) * 0.53 / far)), "size": SIZE, "samples": SAMPLES}

def bob_model(home, work, names): kit.build(home, work, {})
def bob_picture(home, work, scenes):
    t = lambda v: "(" + ", ".join(f"{x:.5f}" for x in v) + ")"
    for s in scenes:
        text = "".join(f'p{i} = load("{f}") | smooth(34) | mat("x", color={t(c)}, roughness={r}, metallic={m}, wear=0)\n' for i, (f, c, r, m) in enumerate(s["pieces"]))
        text += "".join(f'light("area", at={t(at)}, look=(0, 0, 0), size={size}, power={power}, color={t(c)})\n' for at, size, power, c in s["lights"]) + f'world(color={t(s["sky"][0])}, strength={s["sky"][1]})\ncamera({t(s["eye"])}, {t(s["at"])}, fov={s["fov"]:.4f})\n'
        text += f'render(size=({s["size"]}, {s["size"]}), spp={s["samples"]}, transparent=true, tonemap=none, exposure=0, bloom=0, ground=false)\n'
        name = s["out"][:-4] + "_view.pipe"; (work / name).write_text(text); kit.bob(home, work, "eval", "-q", "--render", s["out"], name)
inside = lambda home, work, *a: boxed(work, home / "blender/blender", "-b", "--factory-startup", "--python-exit-code", "1", "--python", str(here / "in_blender.py"), "--", *a)
def blender_model(home, work, names): inside(home, work, "model", "+".join(names))
def blender_picture(home, work, scenes): (work / "scenes.json").write_text(json.dumps(scenes)); inside(home, work, "picture", "scenes.json")
KINDS = {"bob": ("bob", bob_model, bob_picture), "blender": ("blender/blender", blender_model, blender_picture)}

def timed(f, *a): t = time.perf_counter(); f(*a); return time.perf_counter() - t

def trial(kind, home, work, names):
    program, model, picture = KINDS[kind]; work.mkdir(parents=True, exist_ok=True); r = {"kind": kind, "folder": home.name}
    r["version"] = subprocess.run([home / program, "--version"], capture_output=True, text=True).stdout.split("\n")[0].strip(); top = home / program if kind == "bob" else home / "blender"
    r["program_mb"] = sum(f.stat().st_size for f in ([top] if top.is_file() else top.rglob("*")) if f.is_file() and not f.is_symlink()) / 1e6
    times, prints = [], set()
    for _ in range(TIMES):
        for n in names: (work / f"{n}.glb").unlink(missing_ok=True)
        times.append(timed(model, home, work, names)); prints.add(hashlib.sha256(b"".join((work / f"{n}.glb").read_bytes() for n in names)).hexdigest())
    r.update(model_seconds=statistics.median(times), same_every_time=len(prints) == 1, parts={}); scenes = []
    for n in names:
        groups = [(node, at, tri) for node, pieces in read(work / f"{n}.glb").items() for _, at, tri in pieces]; r["parts"][n] = {**check(groups), "file_kb": (work / f"{n}.glb").stat().st_size / 1e3}; scenes.append(scene(work, n, groups))
    kit.pack(work, work / "site.glb", names); r["site_kb"] = len(gzip.compress((work / "site.glb").read_bytes(), 9)) / 1e3
    r["picture_seconds"] = timed(picture, home, work, scenes) / len(names); return r

def report(out, runs, names):
    first = runs[0]; title = lambda r: {"bob": "Bob", "blender": "Blender"}[r["kind"]] + " " + r["version"].split()[1]; heads = [title(r) for r in runs]; heads = [f"{h} ({r['folder']})" if heads.count(h) > 1 else h for h, r in zip(heads, runs)]
    total = lambda r, k: sum(p[k] for p in r["parts"].values())
    def differs(r): return max(max(abs(a - b) for a, b in zip(r["parts"][n]["box"], first["parts"][n]["box"])) * 10 for n in names), max(abs(r["parts"][n]["volume"] / first["parts"][n]["volume"] - 1) * 100 for n in names)
    sec = lambda s: f"{s:.2f}초" if s < 10 else f"{s:.0f}초"
    size = lambda mb: f"{mb:,.1f} MB" if mb < 10 else f"{mb:,.0f} MB"
    rows = [("모양의 틈", [("없음" if not total(r, "gaps") else f"{total(r, 'gaps')}곳", bool(total(r, "gaps"))) for r in runs]), ("뒤집힌 조각", [("없음" if not total(r, "inside_out") else f"{total(r, 'inside_out')}개", bool(total(r, "inside_out"))) for r in runs]),
        ("다시 만들면 똑같은 파일이 나오나", [("예" if r["same_every_time"] else "아니요", not r["same_every_time"]) for r in runs]),
        (f"모양 만드는 시간 (부품 {len(names)}개, 시작 포함)", [(sec(r["model_seconds"]), False) for r in runs]), ("그림 한 장 만드는 시간 (시작 포함)", [(sec(r["picture_seconds"]), False) for r in runs]),
        ("삼각형 수", [(f"{total(r, 'triangles'):,}", False) for r in runs]), ("3D 파일 크기 (만든 그대로)", [(f"{total(r, 'file_kb'):,.0f} KB", False) for r in runs]), ("3D 파일 크기 (사이트에서 내려받을 때)", [(f"{r['site_kb']:,.0f} KB", False) for r in runs]),
        (f"{heads[0]}와 크기 차이", [("기준", False)] + [("{:.2f} mm".format(differs(r)[0]), False) for r in runs[1:]]), (f"{heads[0]}와 부피 차이", [("기준", False)] + [("{:.1f}%".format(differs(r)[1]), False) for r in runs[1:]]), ("프로그램 크기", [(size(r["program_mb"]), False) for r in runs])]
    def img(r, n):
        b = io.BytesIO(); Image.open(out / r["work"] / f"{n}.png").convert("RGBA").save(b, "WEBP", quality=90); return f'<img alt="{escape(n)}" src="data:image/webp;base64,{base64.b64encode(b.getvalue()).decode()}">'
    cols = "".join(f"<th>{escape(h)}</th>" for h in heads)
    page = f"""<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>3D 도구 비교</title>
<style>body{{margin:0 auto;max-width:1100px;padding:24px 16px;font:16px/1.5 system-ui,sans-serif;color:#0a1230;background:#fff}}h1{{font-size:26px;margin:0}}h2{{font-size:18px;margin:28px 0 8px}}p{{margin:6px 0}}table{{border-collapse:collapse;width:100%}}th,td{{padding:8px 10px;border-bottom:1px solid #d5dbee;text-align:left}}thead th{{color:#06206f}}tbody th{{font-weight:400}}td{{font-weight:600;font-variant-numeric:tabular-nums}}.bad{{color:#b3001b}}.pics{{display:grid;grid-template-columns:repeat({len(runs)},minmax(0,1fr));gap:12px}}figure{{margin:0;background:#e9eefc;border-radius:8px;padding:8px}}img{{width:100%;display:block}}figcaption{{font-size:14px;text-align:center}}</style>
<h1>3D 도구 비교</h1><p>{date.today().isoformat()}, CPU {os.cpu_count()}개인 컴퓨터. 같은 설계, 카메라, 조명, 색, 광선 수({SAMPLES})로 만들었습니다. 사진이 아니라 3D 그림입니다.</p>
<h2>숫자</h2><table><thead><tr><th></th>{cols}</tr></thead><tbody>{"".join(f"<tr><th>{escape(k)}</th>" + "".join(f'<td{" class=bad" if bad else ""}>{escape(v)}</td>' for v, bad in vs) + "</tr>" for k, vs in rows)}</tbody></table>
<p>모양 만드는 시간은 {TIMES}번 중 가운데 값입니다. 그림이 더 좋은지는 숫자로 정하지 않으니 아래에서 눈으로 비교하세요.</p>
{"".join(f'<h2>{KOREAN.get(n.rstrip("0123456789"), "부품")} ({escape(n)})</h2><div class="pics">' + "".join(f"<figure>{img(r, n)}<figcaption>{escape(h)}</figcaption></figure>" for r, h in zip(runs, heads)) + "</div>" for n in names)}</html>"""
    (out / "index.html").write_text(page); (out / "numbers.json").write_text(json.dumps(runs, indent=1))
    for k, vs in rows: print(k, "|", " | ".join(v for v, _ in vs))

if __name__ == "__main__":
    args = sys.argv[1:]; names = ["wheel2", "shock2", "motor1"]
    if "--parts" in args: i = args.index("--parts"); names = args[i + 1].split("+"); del args[i:i + 2]
    tools = [a.split(":", 1) for a in args[1:]]
    if len(tools) < 2 or any(len(t) < 2 or t[0] not in KINDS or not (Path(t[1]) / KINDS[t[0]][0]).is_file() for t in tools): sys.exit(__doc__)
    out = Path(args[0]).resolve(); out.mkdir(parents=True, exist_ok=True); real = kit.build; recipes(names); kit.build = real; runs = []
    for i, (kind, home) in enumerate(tools): work = f"{i + 1}-{kind}"; print(work, flush=True); runs.append({**trial(kind, Path(home).resolve(), out / work, names), "work": work})
    report(out, runs, names)
