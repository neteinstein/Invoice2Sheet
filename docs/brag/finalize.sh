#!/bin/bash
# Turns rendered frames into the deliverables: poster (t = 24 s) baked in as frame 0, the MP4 with
# music, and for the 16:9 cuts the README's autoplay GIF. Usage: finalize.sh brag|brag-pt|brag-vertical|brag-vertical-pt
set -e
cd "$(dirname "$0")"
n=$1; d=work/frames-$n
[ "$n" = brag ] && d=work/frames-brag
cp $d/0000.png work/f0-$n.png
cp $d/0720.png $d/0000.png
ffmpeg -loglevel error -y -i $d/0720.png -q:v 2 $n.jpg
ffmpeg -loglevel error -y -framerate 30 -i $d/%04d.png -i work/music.wav -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p \
  -r 30 -c:a aac -b:a 192k -t 25 -movflags +faststart $n.mp4
cp work/f0-$n.png $d/0000.png
case $n in brag|brag-pt)
  ffmpeg -loglevel error -y -framerate 30 -i $d/%04d.png -vf "fps=10,scale=720:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=192:stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle" -loop 0 $n.gif ;;
esac
echo "$n: $(ffprobe -v error -count_frames -select_streams v -show_entries stream=width,height,nb_read_frames,duration -of csv=p=0 $n.mp4)"
