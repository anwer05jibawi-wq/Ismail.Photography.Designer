#!/bin/bash
# ./build.sh v1-telegram [workdir]  -> ../<film>.mp4 (1080x1920, 60fps)
# v4-cv is stop-motion: FPS=12 ./build.sh v4-cv
set -e; cd "$(dirname "$0")"; F=$1; O=${2:-/tmp/render}
node render.js $F --out $O --fps ${FPS:-60}
python3 audio.py $F $O
ffmpeg -y -v error -framerate ${FPS:-60} -i $O/${F}_f/%05d.jpg -i $O/$F.wav -vf "scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p,fps=60" -af loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,alimiter=limit=0.8:level=false -c:v libx264 -preset medium -crf 17 -maxrate 14M -bufsize 28M -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 256k -movflags +faststart -shortest ../$F.mp4
echo built $F
