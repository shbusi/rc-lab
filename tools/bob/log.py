#!/usr/bin/env python3
"""Keeps a record of what Bob makes of the same words, version by version: what goes in, the picture that comes out, and what its own checks say.

Usage: tools/bob/log.py <folder from setup.sh> [another folder ...]     (needs numpy and Pillow; about 15 seconds a version)
Runs every recipes/*.pipe and writes tools/bob/log: README.md (Korean), log.json and the pictures. A version made before is made again; the other records stay.
To try an idea, add a recipe: line 1 is "# name | what to look at", the rest is for Bob. _stage.txt adds the same lights and camera to all.
Bob runs without a network, and can write only to its work folder.
"""
import hashlib, json, subprocess, sys, tempfile, time
from datetime import date
from pathlib import Path
import numpy as np
from PIL import Image
here = Path(__file__).resolve().parent; sys.path.insert(0, str(here)); out = here / "log"; out.mkdir(exist_ok=True)
import kit
recipes = sorted((here / "recipes").glob("*.pipe")); stage = (here / "recipes/_stage.txt").read_text()
def grain(file): # rubber under a lens: soft lumps and fine dots, the same each time
    r = np.random.default_rng(7); n = 512; v = r.random((n, n)) * 0.45
    for q, k in ((64, 0.35), (128, 0.45)): v += k * np.asarray(Image.fromarray((np.pad(r.random((q, q)), 1, "wrap") * 255).astype("u1")).resize((n + 2 * n // q,) * 2, Image.BICUBIC).crop((n // q, n // q, n + n // q, n + n // q))) / 255
    Image.fromarray((v / v.max() * 255).astype("u1")).save(file)
book = json.loads((out / "log.json").read_text()) if (out / "log.json").exists() else {"versions": {}, "results": {}}
def run(home, *args):
    box = 'mount --bind "$1" "$1" && mount -o remount,bind,ro / && cd "$1" && shift && exec env -i HOME=/nowhere PATH=/usr/bin:/bin setpriv --no-new-privs "$@"' # as in kit.boxed, but an error is a result here
    return subprocess.run(["unshare", "-r", "-n", "-m", "sh", "-c", box, "sh", *map(str, args[:1]), str(home / "bob"), *args[1:]], capture_output=True, text=True, timeout=120)
for home in map(lambda p: Path(p).resolve(), sys.argv[1:]):
    with tempfile.TemporaryDirectory() as work:
        version = run(home, work, "version").stdout.split()[1]; grain(Path(work) / "grain.png")
        rev = subprocess.run(["git", "-C", str(home / "src"), "rev-parse", "HEAD"], capture_output=True, text=True).stdout.strip()
        book["versions"][version] = {"revision": rev, "sha256": hashlib.sha256((home / "bob").read_bytes()).hexdigest(), "made": str(date.today())}
        for f in recipes:
            text = f.read_text(); (Path(work) / f.name).write_text(text + stage); t = time.time(); r = run(home, work, "eval", "--json", "--render", f"{f.stem}.png", f.name); took = round(time.time() - t, 2)
            pic = Path(work) / f"{f.stem}.png"; note = {"recipe": hashlib.sha256(text.encode()).hexdigest()[:12], "seconds": took, "ok": r.returncode == 0 and pic.exists()}
            try: said = json.loads(r.stdout.strip().splitlines()[-1])
            except (ValueError, IndexError): said = {}
            note["warnings"] = [str(w)[:200] for w in said.get("warnings") or []]
            if note["ok"]: note["gaps"] = sorted(k for k, v in (said.get("parts") or {}).items() if isinstance(v, dict) and v.get("watertight") is False); Image.open(pic).convert("RGB").save(out / f"{f.stem}-{version}.webp", quality=86, method=6)
            else: note["error"] = str(said.get("error") or r.stderr or r.stdout).strip()[:300]; (out / f"{f.stem}-{version}.webp").unlink(missing_ok=True)
            book["results"].setdefault(f.stem, {})[version] = note
        (out / "log.json").write_text(json.dumps(book, ensure_ascii=False, indent=1) + "\n") # after each version, so a stopped run keeps what it has
        print("Bob", version, "-", sum(book["results"][f.stem][version]["ok"] for f in recipes), "of", len(recipes))
order = sorted(book["versions"], key=lambda v: [int(x) for x in v.split(".")], reverse=True)
def far(a, b): # how much the spot that differs most does, in percent, seen from a little way off
    a, b = (np.asarray(Image.open(out / p).resize((75, 46), Image.BOX), float) for p in (a, b)); return float(np.abs(a - b).max() / 2.55)
page = ["# Bob 버전별 기록", "", "같은 입력을 버전마다 그대로 넣고 나온 그림입니다. 조명과 카메라도 같습니다. `tools/bob/log.py`가 이 문서를 만듭니다.", "", "| 버전 | 만든 날 | 성공 | 모두 그리는 데 걸린 시간 |", "|---|---|---|---|"]
for v in order: rs = [book["results"][f.stem][v] for f in recipes if v in book["results"].get(f.stem, {})]; page.append(f'| {v} | {book["versions"][v]["made"]} | {sum(r["ok"] for r in rs)}/{len(rs)} | {sum(r["seconds"] for r in rs):.1f}초 |')
for f in recipes:
    first, rest = f.read_text().split("\n", 1); name, look = [s.strip() for s in first.lstrip("# ").split("|", 1)]; rs = book["results"][f.stem]; now = hashlib.sha256(f.read_text().encode()).hexdigest()[:12]; seen = [v for v in order if v in rs]
    page += ["", f"## {name}", "", look, "", "입력:", "", "```", rest.strip(), "```", "", "| " + " | ".join(seen) + " |", "|" + "---|" * len(seen), "| " + " | ".join(f"![{name}, Bob {v}]({f.stem}-{v}.webp)" if rs[v]["ok"] else "안 됨" for v in seen) + " |", ""]
    for v in seen:
        r, older = rs[v], next((w for w in seen[seen.index(v) + 1:] if rs[w]["ok"]), None); say = [f'{r["seconds"]:.1f}초']
        if r["ok"]:
            if older: d = far(f"{f.stem}-{v}.webp", f"{f.stem}-{older}.webp"); say.append(f"{older} 버전과 " + ("눈으로 구별 안 됨" if d < 3 else f"한 곳이 {d:.0f}% 다름"))
            if r.get("gaps"): say.append("틈 있음: " + ", ".join(r["gaps"]))
        else: say.append("오류: " + "`" + r["error"].replace("`", "'").replace("\n", " ") + "`")
        if r["warnings"]: say.append("경고: " + " / ".join(r["warnings"]))
        if r["recipe"] != now: say.append("예전 입력으로 만든 기록")
        page.append(f"- **{v}**: " + ", ".join(say))
(out / "README.md").write_text("\n".join(page) + "\n")
