#!/bin/bash
# Makes music with ACE-Step 1.5 (https://github.com/ace-step/ACE-Step-1.5, MIT). Works without a graphics
# card (Linux, 16 GB of memory, about 10 GB of disk). The first run downloads ACE-Step and its models.
#   tools/music/run.sh --name lament --seconds 60 --bpm 66 --key "D minor" --caption "medieval lament, vielle, low drone"
#   tools/music/run.sh --list pieces.json              the six pieces prepared for this website
# The music is saved in tools/music/out as .flac and .mp3.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; home="${ACE_HOME:-$here/.ace}"; commit=2e59c9d00d62c86ddb3d3b779203a20663f001f7
mkdir -p "$home"; cd "$here"
if [ ! -d "$home/ACE-Step-1.5/acestep" ]; then
  git init -q "$home/ACE-Step-1.5"; git -C "$home/ACE-Step-1.5" fetch -q --depth 1 https://github.com/ace-step/ACE-Step-1.5.git $commit
  git -C "$home/ACE-Step-1.5" checkout -q FETCH_HEAD
fi
if [ ! -x "$home/venv/bin/python" ]; then
  uv venv -q --python 3.12 "$home/venv"
  uv pip install -q --python "$home/venv/bin/python" --index https://download.pytorch.org/whl/cpu --index-strategy unsafe-best-match -r requirements.txt
fi
"$home/venv/bin/python" get_models.py "$home/models" acestep-v15-turbo Qwen3-Embedding-0.6B vae
exec "$home/venv/bin/python" make_music.py --ace "$home/ACE-Step-1.5" --models "$home/models" --out "${OUT:-$here/out}" "$@"
