#!/usr/bin/env bash
# Rebuilds lib/three.js: three.js cut down to the names the scene files use. Needs npm (installs into a temporary folder).
set -euo pipefail
cd "$(dirname "$0")/.."; out=$PWD/lib/three.js; names=$(grep -oh '\bT\.[A-Z][A-Za-z0-9]*' build-scene.js fuel-scene.js factory-scene.js body-scene.js bodies-page.js part-view.js | sort -u | sed 's/T\.//' | paste -sd,)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT; cd "$tmp"; npm init -y >/dev/null; npm i --silent three@0.188.0 esbuild@0
echo "export { $names } from 'three';" > in.js
npx esbuild in.js --bundle --minify --format=esm --legal-comments=none --outfile=out.js --log-level=error
{ echo "/*! three.js 0.188.0, cut down by tools/three.sh"; cat node_modules/three/LICENSE; echo "*/"; cat out.js; } > "$out"; ls -la "$out"
