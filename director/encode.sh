#!/bin/sh
set -eu
cd "$(dirname "$0")"
python3 mix.py
test "$(find frames90 -name '????.jpg' | wc -l)" -eq 2700
ffmpeg -nostdin -y -loglevel error -framerate 30 -i frames90/%04d.jpg -i mix90.wav \
 -vf 'scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p' \
 -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
 -c:v libx264 -preset veryfast -crf 16 -g 60 -c:a aac -b:a 320k \
 -metadata title='欢乐天地 · HAPPY WORLD' -movflags +faststart Happy-World-90s-4K-v2.mp4
ffprobe -v error -show_entries stream=codec_name,width,height,avg_frame_rate,duration,nb_frames Happy-World-90s-4K-v2.mp4
