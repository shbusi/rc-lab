#!/usr/bin/env bash
# Publishes the site as a Cloudflare Worker. Needs CLOUDFLARE_ACCOUNT_ID, and CLOUDFLARE_API_TOKEN unless a proxy adds it.
# Set STATS_KEY to create or change the key for /stats. Leave it unset to keep the current one.
set -euo pipefail
cd "$(dirname "$0")/.."
api="https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID:?}/workers/scripts/rc-pinion-picker"
auth=(); [ -n "${CLOUDFLARE_API_TOKEN:-}" ] && auth=(-H "Authorization: Bearer $CLOUDFLARE_API_TOKEN")
t=text/plain b=application/octet-stream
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
curl -sS --fail-with-body "${auth[@]}" -X PUT "$api" \
  --form-string "metadata=$meta" \
  -F "worker.js=@deploy/worker.js;filename=worker.js;type=application/javascript+module" \
  -F "index.html=@index.html;filename=index.html;type=$t" \
  -F "repair-costs.html=@repair-costs.html;filename=repair-costs.html;type=$t" \
  -F "parts.js.txt=@parts.js;filename=parts.js.txt;type=$t" \
  -F "crash.jpg.bin=@img/crash.jpg;filename=crash.jpg.bin;type=$b" \
  -F "battery-finder.html=@battery-finder.html;filename=battery-finder.html;type=$t" \
  -F "batteries.js.txt=@batteries.js;filename=batteries.js.txt;type=$t" \
  -F "battery.jpg.bin=@img/battery.jpg;filename=battery.jpg.bin;type=$b" \
  -F "decals.html=@decals.html;filename=decals.html;type=$t" \
  -F "decals.js.txt=@decals.js;filename=decals.js.txt;type=$t" \
  -F "glyphs.js.txt=@glyphs.js;filename=glyphs.js.txt;type=$t" \
  -F "FONT-LICENSES.txt=@FONT-LICENSES.txt;filename=FONT-LICENSES.txt;type=$t" \
  -F "side.jpg.bin=@img/side.jpg;filename=side.jpg.bin;type=$b" \
  -F "prints.html=@prints.html;filename=prints.html;type=$t" \
  -F "count.js.txt=@count.js;filename=count.js.txt;type=$t" \
  -F "pinion-tray.stl.bin=@prints/pinion-tray.stl;filename=pinion-tray.stl.bin;type=$b" \
  -F "prints.jpg.bin=@img/prints.jpg;filename=prints.jpg.bin;type=$b" \
  -F "print-pinion.jpg.bin=@img/print-pinion.jpg;filename=print-pinion.jpg.bin;type=$b" \
  -F "print-teardown.jpg.bin=@img/print-teardown.jpg;filename=print-teardown.jpg.bin;type=$b" \
  -F "print-driver.jpg.bin=@img/print-driver.jpg;filename=print-driver.jpg.bin;type=$b" \
  -F "print-shock.jpg.bin=@img/print-shock.jpg;filename=print-shock.jpg.bin;type=$b" \
  -F "print-wheel.jpg.bin=@img/print-wheel.jpg;filename=print-wheel.jpg.bin;type=$b" \
  -F "print-battery.jpg.bin=@img/print-battery.jpg;filename=print-battery.jpg.bin;type=$b" \
  -F "print-stand.jpg.bin=@img/print-stand.jpg;filename=print-stand.jpg.bin;type=$b" \
  -F "gear.js.txt=@gear.js;filename=gear.js.txt;type=$t" \
  -F "hero.jpg.bin=@img/hero.jpg;filename=hero.jpg.bin;type=$b" \
  -F "heat.jpg.bin=@img/heat.jpg;filename=heat.jpg.bin;type=$b" \
  -F "bench.jpg.bin=@img/bench.jpg;filename=bench.jpg.bin;type=$b" \
  -F "icon-32.png.bin=@img/icon-32.png;filename=icon-32.png.bin;type=$b" \
  -F "icon-180.png.bin=@img/icon-180.png;filename=icon-180.png.bin;type=$b" | grep -o '"success": *[a-z]*'
curl -sS --fail-with-body "${auth[@]}" -X POST "$api/subdomain" -H 'content-type: application/json' -d '{"enabled":true,"previews_enabled":false}' | grep -o '"success": *[a-z]*'
