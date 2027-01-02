#!/usr/bin/env bash
# Sets up Blender and our fork of MCP for Blender on Linux, without a screen or a graphics card. Needs xvfb-run.
# Usage: tools/blender/setup.sh <folder> [version]     (about 1.5 GB, outside this repository)
# With a version, such as 5.4.0, it gets that one to try in tools/compare, in a folder of its own, checked against the sum Blender publishes.
set -euo pipefail
dir=$(mkdir -p "${1:?folder}" && cd "$1" && pwd); cd "$dir"
VER=5.3.1; SUM=32949925325bb85ee4273ea4c05841aa7abad81c5549c1543409f6824bc182fe
REV=ed60f22a78d1a30e57178622092dcb6bda0fa9e6 # the fork's 2.7.0. Change it only after trying the new version.
if [ -n "${2:-}" ]; then VER=$2; SUM=$(curl -fsSL "https://download.blender.org/release/Blender${VER%.*}/blender-$VER.sha256" | awk -v f="blender-$VER-linux-x64.tar.xz" '$2 == f {print $1}'); [ -n "$SUM" ]; fi
if [ ! -x blender/blender ]; then
  curl -fsSL -o b.tar.xz "https://download.blender.org/release/Blender${VER%.*}/blender-$VER-linux-x64.tar.xz"
  echo "$SUM  b.tar.xz" | sha256sum -c -; mkdir -p blender; tar -xJf b.tar.xz -C blender --strip-components=1; rm b.tar.xz
fi
[ -d mcp-for-blender ] || git clone -q --filter=blob:none https://github.com/shbusi/mcp-for-blender
git -C mcp-for-blender checkout -q "$REV"
[ -d venv ] || python3 -m venv venv
venv/bin/pip -q install --disable-pip-version-check "mcp>=1.26,<2" "httpx>=0.27"
echo "Ready in $dir"
