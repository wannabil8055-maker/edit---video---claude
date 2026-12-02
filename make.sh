#!/usr/bin/env bash
# Build the WANSYE IRAAB luxury kurung commercial.
#   ./make.sh                -> output/WansyeIraab_Kurung_Commercial_9x16.mp4
# Requires: ffmpeg, python3 with numpy scipy opencv-python-headless pillow mediapipe
set -euo pipefail
cd "$(dirname "$0")"
B=build
OUT=output/WansyeIraab_Kurung_Commercial_9x16.mp4
mkdir -p "$B" output

python3 src/music.py "$B/music.wav"

# render 4 chunks in parallel (split on shot boundaries)
CUTS=(0 8 16 22 30)
pids=()
: > "$B/list.txt"
for k in 0 1 2 3; do
  s=${CUTS[$k]}; e=${CUTS[$((k+1))]}
  python3 src/render.py "$B/chunk_$k.mp4" - --start "$s" --end "$e" > "$B/chunk_$k.log" 2>&1 &
  pids+=($!)
  echo "file 'chunk_$k.mp4'" >> "$B/list.txt"
done
for p in "${pids[@]}"; do wait "$p"; done

# final: film grain, 4:2:0, music (loudness-normalised to -14 LUFS for social)
ffmpeg -v error -y -f concat -safe 0 -i "$B/list.txt" -i "$B/music.wav" \
  -filter_complex "[0:v]noise=alls=2:allf=t,format=yuv420p[v];[1:a]loudnorm=I=-14:TP=-1.2:LRA=11,aresample=48000[a]" \
  -map "[v]" -map "[a]" -c:v libx264 -preset slow -crf 18 -maxrate 16M -bufsize 32M -profile:v high -pix_fmt yuv420p \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv \
  -c:a aac -b:a 256k -movflags +faststart -shortest "$OUT"
echo "wrote $OUT"
