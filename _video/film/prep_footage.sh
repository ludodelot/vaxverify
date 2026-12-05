#!/bin/zsh
# Grade + upscale Gemini clips to 1920x1080 JPEG frames at 25 fps (CRAFT §5).
V="${0:A:h}/.."
cd "$V/captures/gemini"
for f in swiss-vaccination-booklet swiss-booklet-match-cut pharmacy-kiosk-concept pharmacy-scan-fpv dosi-mascot-concept booklet-entry-concept; do
  mkdir -p "$V/film/footage/$f"
  ffmpeg -v error -y -i "$f.mp4" -vf "fps=25,scale=1920:1080:flags=lanczos,unsharp=5:5:0.6:5:5:0,curves=all='0/0.035 0.5/0.52 1/0.985',eq=saturation=0.9,colorbalance=rh=0.025:gh=0.008:bh=-0.03,noise=alls=3:allf=t" -q:v 3 "$V/film/footage/$f/%04d.jpg" &
done
wait
