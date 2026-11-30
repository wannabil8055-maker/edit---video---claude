#!/usr/bin/env bash
# Rebuild the SAH logo sting: frames -> video, procedural audio -> mux.
# Needs: python3 with numpy, scipy, pillow, pycairo; ffmpeg; Inter Display fonts.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="${1:-$HERE/../output/SAH_logo_animation.mp4}"
TMP="$(mktemp -d)"
python3 "$HERE/render.py" "$TMP/video.mp4"
python3 "$HERE/audio.py" "$TMP/audio.wav"
mkdir -p "$(dirname "$OUT")"
ffmpeg -y -loglevel error -i "$TMP/video.mp4" -i "$TMP/audio.wav" \
  -c:v copy -c:a aac -b:a 320k -ar 48000 -shortest -movflags +faststart "$OUT"
rm -rf "$TMP"
echo "wrote $OUT"
