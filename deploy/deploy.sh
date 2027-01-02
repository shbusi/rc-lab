#!/usr/bin/env bash
# Publishes the site as a Cloudflare Worker. Needs CLOUDFLARE_ACCOUNT_ID, and CLOUDFLARE_API_TOKEN unless a proxy adds it.
# Set STATS_KEY to create or change the key for /stats. Leave it unset to keep the current one.
set -euo pipefail
cd "$(dirname "$0")/.."
api="https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID:?}/workers/scripts/rc-pinion-picker"
auth=(); [ -n "${CLOUDFLARE_API_TOKEN:-}" ] && auth=(-H "Authorization: Bearer $CLOUDFLARE_API_TOKEN")

# The click counter (class Tally) is created on the first deploy only.
scripts=$(curl -sS --fail-with-body "${auth[@]}" "${api%/*}")
meta=$(SCRIPTS="$scripts" python3 - <<'PY'
import json, os
me = next((s for s in json.loads(os.environ["SCRIPTS"])["result"] if s["id"] == "rc-pinion-picker"), {})
m = {"main_module": "worker.js", "compatibility_date": "2026-12-01", "keep_bindings": ["secret_text"],
     "bindings": [{"type": "durable_object_namespace", "name": "TALLY", "class_name": "Tally"}]}
if not me.get("migration_tag"): m["migrations"] = {"new_tag": "v1", "steps": [{"new_sqlite_classes": ["Tally"]}]}
if os.environ.get("STATS_KEY"): m["bindings"].append({"type": "secret_text", "name": "STATS_KEY", "text": os.environ["STATS_KEY"]})
print(json.dumps(m))
PY
)
# Everything the site serves: committed files only, so nothing unfinished or private goes up by accident.
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
git ls-files -- '*.html' '*.js' site.css FONT-LICENSES.txt img fonts prints models sounds | grep -Ev '^(video|deploy|tools)/|\.test\.js$' > "$tmp/list"
mapfile -t form < <(python3 - "$tmp" <<'PY'
import sys
from pathlib import Path
tmp = Path(sys.argv[1])
U = "; charset=utf-8"
TYPES = {".html": "text/html" + U, ".js": "text/javascript" + U, ".css": "text/css" + U, ".txt": "text/plain" + U, ".jpg": "image/jpeg",
         ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2", ".stl": "model/stl", ".glb": "model/gltf-binary", ".mp3": "audio/mpeg"}
imports, entries = [], []
for i, f in enumerate((tmp / "list").read_text().split()):
    kind = TYPES[Path(f).suffix]  # an unknown file type stops the deploy
    text = kind.startswith("text/"); name = f"f{i}." + ("txt" if text else "bin")
    imports.append(f'import f{i} from "./{name}";')
    entries.append(f'  "/{"" if f == "index.html" else f}": [f{i}, "{kind}"],')
    print("-F"); print(f"{name}=@{f};filename={name};type=" + ("text/plain" if text else "application/octet-stream"))
(tmp / "files.js").write_text("\n".join(imports) + "\nexport default {\n" + "\n".join(entries) + "\n};\n")
PY
)
{ echo "const module = { exports: {} };"; cat build.js; echo "export default module.exports;"; } > "$tmp/rules.js" # the game's rules, for the weekly board
{ echo "const module = { exports: {} };"; cat batteries.js; echo "export default module.exports;"; } > "$tmp/packs.js" # trucks and packs, for owners' answers
{ echo "const module = { exports: {} };"; cat bodies.js; echo "export default module.exports;"; } > "$tmp/shapes.js" # the rules of a body design
for f in bumper sims; do { echo "const module = { exports: {} };"; cat "$f.js"; echo "export default module.exports;"; } > "$tmp/$f.js"; done # the shared drawing and the simulations
for f in records designs work; do sed 's#"\.\./ots\.js"#"./ots.js"#' "deploy/$f.js" > "$tmp/$f.js"; done # every module sits in one folder there
echo "$(wc -l < "$tmp/list") files"; [ -z "${DRY_RUN:-}" ] || { cat "$tmp/files.js"; exit 0; }
curl -sS --fail-with-body "${auth[@]}" -X PUT "$api" \
  --form-string "metadata=$meta" \
  -F "worker.js=@deploy/worker.js;filename=worker.js;type=application/javascript+module" \
  -F "board.js=@deploy/board.js;filename=board.js;type=application/javascript+module" \
  -F "rules.js=@$tmp/rules.js;filename=rules.js;type=application/javascript+module" \
  -F "packs.js=@$tmp/packs.js;filename=packs.js;type=application/javascript+module" \
  -F "records.js=@$tmp/records.js;filename=records.js;type=application/javascript+module" \
  -F "shapes.js=@$tmp/shapes.js;filename=shapes.js;type=application/javascript+module" \
  -F "designs.js=@$tmp/designs.js;filename=designs.js;type=application/javascript+module" \
  -F "bumper.js=@$tmp/bumper.js;filename=bumper.js;type=application/javascript+module" \
  -F "sims.js=@$tmp/sims.js;filename=sims.js;type=application/javascript+module" \
  -F "work.js=@$tmp/work.js;filename=work.js;type=application/javascript+module" \
  -F "ots.js=@ots.js;filename=ots.js;type=application/javascript+module" \
  -F "files.js=@$tmp/files.js;filename=files.js;type=application/javascript+module" \
  "${form[@]}" | grep -o '"success": *[a-z]*'
curl -sS --fail-with-body "${auth[@]}" -X POST "$api/subdomain" -H 'content-type: application/json' -d '{"enabled":true,"previews_enabled":false}' | grep -o '"success": *[a-z]*'
