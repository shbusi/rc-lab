#!/usr/bin/env bash
# Publishes the site as a Cloudflare Worker. Needs CLOUDFLARE_ACCOUNT_ID, and CLOUDFLARE_API_TOKEN unless a proxy adds it.
set -euo pipefail
cd "$(dirname "$0")/.."
api="https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID:?}/workers/scripts/rc-pinion-picker"
auth=(); [ -n "${CLOUDFLARE_API_TOKEN:-}" ] && auth=(-H "Authorization: Bearer $CLOUDFLARE_API_TOKEN")
t=text/plain b=application/octet-stream
curl -sS --fail-with-body "${auth[@]}" -X PUT "$api" \
  -F 'metadata={"main_module":"worker.js","compatibility_date":"2026-12-01"};type=application/json' \
  -F "worker.js=@deploy/worker.js;filename=worker.js;type=application/javascript+module" \
  -F "index.html=@index.html;filename=index.html;type=$t" \
  -F "repair-costs.html=@repair-costs.html;filename=repair-costs.html;type=$t" \
  -F "parts.js.txt=@parts.js;filename=parts.js.txt;type=$t" \
  -F "crash.jpg.bin=@img/crash.jpg;filename=crash.jpg.bin;type=$b" \
  -F "battery-finder.html=@battery-finder.html;filename=battery-finder.html;type=$t" \
  -F "batteries.js.txt=@batteries.js;filename=batteries.js.txt;type=$t" \
  -F "battery.jpg.bin=@img/battery.jpg;filename=battery.jpg.bin;type=$b" \
  -F "gear.js.txt=@gear.js;filename=gear.js.txt;type=$t" \
  -F "hero.jpg.bin=@img/hero.jpg;filename=hero.jpg.bin;type=$b" \
  -F "heat.jpg.bin=@img/heat.jpg;filename=heat.jpg.bin;type=$b" \
  -F "bench.jpg.bin=@img/bench.jpg;filename=bench.jpg.bin;type=$b" \
  -F "icon-32.png.bin=@img/icon-32.png;filename=icon-32.png.bin;type=$b" \
  -F "icon-180.png.bin=@img/icon-180.png;filename=icon-180.png.bin;type=$b" | grep -o '"success": *[a-z]*'
curl -sS --fail-with-body "${auth[@]}" -X POST "$api/subdomain" -H 'content-type: application/json' -d '{"enabled":true,"previews_enabled":false}' | grep -o '"success": *[a-z]*'
