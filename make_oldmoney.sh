#!/usr/bin/env bash
# Build the old-money kurung ad (picture only; add "Love Story" in-app so the
# first chorus downbeat lands at 15.0 s).
#   ./make_oldmoney.sh  ->  output/WansyeIraab_OldMoney_LoveStory_9x16.mp4
#                           output/WansyeIraab_OldMoney_LoveStory_9x16_offer.mp4
set -euo pipefail
cd "$(dirname "$0")"
B=build/om
mkdir -p "$B" output
CUTS=(0 11.25 22.5 33.75 45)
r() { python3 src/om_render.py "$B/$1.mp4" --start "$2" --end "$3" ${4:-} > "$B/$1.log" 2>&1; }
# two at a time: each worker holds ~3 GB of decoded 800x1920 frames
r c0 0 11.25 & r c1 11.25 22.5 & wait
r c2 22.5 33.75 & r c3 33.75 45 & wait
# offer-text version of the last chunk (logo card only)
r c3_offer 33.75 45 --text

printf "file 'c0.mp4'\nfile 'c1.mp4'\nfile 'c2.mp4'\nfile 'c3.mp4'\n" > "$B/list.txt"
printf "file 'c0.mp4'\nfile 'c1.mp4'\nfile 'c2.mp4'\nfile 'c3_offer.mp4'\n" > "$B/list_offer.txt"
for v in "" "_offer"; do
  ffmpeg -v error -y -f concat -safe 0 -i "$B/list$v.txt" \
    -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" \
    -c:v libx264 -preset slow -crf 16 -maxrate 22M -bufsize 44M -profile:v high -r 30 \
    -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv \
    -movflags +faststart "output/WansyeIraab_OldMoney_LoveStory_9x16$v.mp4"
done
echo "done"
