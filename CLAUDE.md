# rc-lab

Overview, file list and deployment: `README.md`. Run `node --test` before committing.

## 3D work: use Bob

The owner moved all 3D work to Bob 2.0 on 2027-01-02 (`Bndrwe/bob`, MIT, one 1.3 MB program). Needs Linux on x86-64, Python with numpy, and Pillow for the pictures.

```
tools/bob/setup.sh <folder outside the repo>                          # once per machine, about 20 MB
tools/bob/parts.py <that folder> models/truck-parts.glb               # graded parts, trail pieces, toppers: under a second
tools/bob/cards.py <that folder> models/truck-parts.glb img/parts     # their pictures: a few minutes; add name+name for some only
tools/bob/product.py <that folder> <tray.stl> <stand.stl> <out.png>   # the named tray and wheel stand
```

- Run `cards.py` whenever the parts change, and raise the `?v=` after `truck-parts.glb` in `build.html` and `build-scene.js`, because browsers keep the old file for a day.
- `parts.py` also writes `models/fuel-parts.glb`, for `fuels.html`. Its own parts start with `x_`. Make their pictures with `cards.py` and that file, naming the `x_` parts, and raise the `?v=` after `fuel-parts.glb` in `fuels.html` and `fuel-scene.js`.
- It also writes `models/body-parts.glb`, for `bodies.html` and bodies worn in the game. Its parts start with `b_` and have no pictures. When they change, raise the `?v=` after `body-parts.glb` in `bodies-page.js` and `build-page.js`. The body shell itself depends on what the visitor chooses, so `body-scene.js` draws it in the browser.
- `tire.py` is the tire all grades share. Its rubber grain and dust are drawn in the browser, in `rubbers()` in `build-scene.js`: the GLB carries shapes only.
- `log.py` keeps what each version of Bob makes of the same words: inputs in `tools/bob/recipes/`, pictures and notes in `tools/bob/log/README.md` (Korean). Run it for a new version, and add a recipe when you find a technique worth keeping.
- **After a design changes, add it to the design history** (`tools/bob/history/README.md`, Korean): commit the code, then `tools/bob/history.js add tire v3 --asked "..." --changed "..." --decision "..."`. About 5 seconds; it takes the pictures from the committed game. `page <out.html>` makes the owner's page with a before/after slider, `code tire v1 <folder>` takes an old version's code out, `check` tells if a model made again has the same shape. A new kind of part needs a line in `SERIES` there. The repository is public: sum up what was asked, without personal details.
- `tools/bob/ideas/` holds body ideas that are not in the game. `look.json` is the paint, glass and lamps they need.
- `tools/bob/kit.py` writes the scripts for Bob and packs its answers into one GLB. It stops if a part has a gap or is inside out.
- Bob is a new program from an outside author. `kit.py` runs it without a network and lets it write only to its work folder: keep that. `setup.sh` pins one version and its checksum. Do not use Bob's own installer, and do not update on a schedule: try a new version with the tool below, then change both lines.
- A render is not a photo. Say so wherever one is shown to buyers.
- Precise parts to print stay in Python and manifold3d, like `tools/pinion_tray.py`.
- `tools/blender/` still starts Blender through the fork `shbusi/mcp-for-blender`, for work Bob can't do. The old Blender models are in git history. `run.py` sets `DISABLE_TELEMETRY=true`: keep it, and never pass it code from a web page or an issue.

## A new version of Bob or Blender

Make everything with one program, Bob. Compare only when a new version comes out:

```
tools/bob/setup.sh <new folder> <revision>        # or tools/blender/setup.sh <new folder> <version>
tools/compare/compare.py <out folder> bob:<pinned folder> bob:<new folder> blender:<folder>     # under a minute for two
```

- It makes three parts from `tools/bob/parts.py` with each program, checks them for gaps itself, and writes one Korean page, `index.html`. `--parts wheel3+gear` takes others; `body1` can't be compared, because it has a step for Bob only.
- Change the pinned version only if there are no gaps, the sizes agree, and the owner likes the pictures.

The other forks, checked 2027-01-01:

| Fork | Use here |
|---|---|
| blendrelay-mcp (MIT) | Same job as mcp-for-blender, but through a panel in an open Blender. For the owner's own computer. |
| ShaderAgent (MIT code) | Needs an NVIDIA card and a paid model key. Its MatScorer weights are for non-commercial use: set `adapter_path: null`. |
| TRELLIS.2 (MIT code) | Needs an NVIDIA card with 24 GB. nvdiffrast and nvdiffrec have their own licences: read them before any commercial use. |
| TripoSR (MIT) | Photo to rough shape, about 6 GB of graphics memory. Not for parts that must fit. |
| nerfstudio (Apache 2.0) | Photos to a 3D scene. Needs an NVIDIA card. |
| Hunyuan3D-2 | Do not use. Its licence excludes South Korea, the EU and the UK. |

Paid STL files and their generators never go into this public repository.
