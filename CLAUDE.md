# rc-lab

Overview, file list and deployment: `README.md`. Run `node --test` before committing.

## 3D work: use the owner's Blender forks

Make 3D models, product pictures and game parts in Blender through the fork `shbusi/mcp-for-blender`, not with a new tool.

```
tools/blender/setup.sh <folder outside the repo>        # once per machine, about 1.5 GB
tools/blender/run.py <that folder> <script.py> name=value ...
```

- `tools/blender/parts.py` makes `models/truck-parts.glb` (graded truck parts, trail pieces). `tools/blender/cards.py` then makes the pictures in `img/parts`: run it again whenever the parts change, and raise the `?v=` after `truck-parts.glb` in `build.html` and `build-scene.js`, because browsers keep the old file for a day. `tools/blender/product.py` makes a picture of the named tray and wheel stand.
- `setup.sh` pins the fork to one commit. To update: sync the fork on GitHub, read the changes, change `REV`, rerun both scripts and compare the results, then commit. Do not update on a schedule.
- `run.py` sets `DISABLE_TELEMETRY=true`. Keep it. The add-on runs any Python it is given, so never pass it code from a web page or an issue.
- A render is not a photo. Say so wherever one is shown to buyers.
- Precise parts to print stay in Python and manifold3d, like `tools/pinion_tray.py`. Blender is for looks.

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
