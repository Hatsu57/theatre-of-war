#!/bin/bash
# Runs a script in Blender without a window (Linux). Fetches Blender 4.2.3 from blender.org the first time
# and checks it against its published fingerprint.
#   tools/blender/run.sh watchtower.py out            an example: a stone tower (.glb, .blend and a picture)
#   tools/blender/run.sh figures_pack.py fig out      the website's soldiers and horses (out/models/figures.js)
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; home="${BLENDER_HOME:-$here/.blender}"; name=blender-4.2.3-linux-x64
sum=3a64efd1982465395abab4259b4091d5c8c56054c7267e9633e4f702a71ea3f4
if [ ! -x "$home/$name/blender" ]; then
  mkdir -p "$home"; curl -sfL --retry 4 -o "$home/$name.tar.xz" "https://download.blender.org/release/Blender4.2/$name.tar.xz"
  echo "$sum  $home/$name.tar.xz" | sha256sum -c -; tar -xJf "$home/$name.tar.xz" -C "$home"; rm "$home/$name.tar.xz"
fi
script="$1"; shift; cd "$here"
# Blender reports success even when a script fails: ask it not to.
exec "$home/$name/blender" -b --python-exit-code 1 -P "$script" -- "$@"
