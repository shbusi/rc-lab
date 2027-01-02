#!/usr/bin/env bash
# Gets Bob, the modeler and renderer behind the game's 3D parts, and checks it. Linux on x86-64, about 20 MB.
# Usage: tools/bob/setup.sh <folder> [revision]     (outside this repository)
# With a revision it gets that one to try in tools/compare, in a folder of its own, and prints its checksum instead of checking it.
set -euo pipefail
dir=$(mkdir -p "${1:?folder}" && cd "$1" && pwd)
REV=d583e353e1d07a49a6b1d433bee9cdc0679a8e8c # version 2.0. Change both lines only after trying the new version.
SUM=71af3b9499a7317d2fe7a54bc8fb4265aeacd762840e30ea9346f1578d1b3aae
if [ -n "${2:-}" ]; then REV=$2; SUM=; fi
[ -d "$dir/src" ] || git clone -q --filter=blob:none --no-checkout https://github.com/Bndrwe/bob "$dir/src"
git -C "$dir/src" checkout -q "$REV"
if [ -n "$SUM" ]; then echo "$SUM  $dir/src/dist/bob-linux-x86_64" | sha256sum -c -
else echo "Not checked. REV=$(git -C "$dir/src" rev-parse HEAD)"; sha256sum "$dir/src/dist/bob-linux-x86_64"; fi
install -m 755 "$dir/src/dist/bob-linux-x86_64" "$dir/bob"
echo "Ready in $dir"
