#!/bin/bash
# Cuts renders into the plates that readme.js embeds.
# Usage: "Cut Plates.sh" STILLS SWING TRAILER   (folders of Glass Scenes stills, its swing frames, and the trailer's Plates)
# Anything not rendered yet is skipped.
cd "$(dirname "$0")/plates" || exit 1
web() { [ -f "$1" ] && ffmpeg -v error -y -i "$1" -vf "$2" -c:v libwebp -quality "${4:-84}" -compression_level 6 "$3.webp"; }
for t in dark light; do T=${t^}
  web "$1/hero-$t.png" "crop=1600:730:0:100" "Hero $T"
  i=0; for b in Install Ranking Stores Develop; do web "$1/hero-$t.png" "crop=400:203:$((i*400)):830" "$b $T" 88; i=$((i+1)); done
  # The buttons take "Stores Dark"; the tile grid is "Grid Dark".
  web "$1/bars-$t.png" "crop=1333:817:133:25" "Comparison $T"
  web "$1/empty-$t.png" "crop=1333:817:133:25" "Empty $T"
  web "$1/stores-$t.png" "crop=1600:800:0:67" "Grid $T"
  n=32; [ $t = dark ] && n=20   # the dark H turns through a shorter arc; keep in step with TURN in readme.js
  if [ "$(ls "$2/swing-$t-"*.png 2>/dev/null | wc -l)" -ge $n ]; then
    ffmpeg -v error -y -start_number 0 -i "$2/swing-$t-%02d.png" -vf "trim=end_frame=$n,scale=460:547,tile=8x$(((n+7)/8))" -frames:v 1 -c:v libwebp -quality 78 -compression_level 6 "Swing $T.webp"; fi
done
# These three were already rendered for the trailer.
web "$3/Shot 2.png" "scale=1500:-1" "Price Tag"
web "$3/Shot 5.png" "scale=1920:1080,crop=1600:980:160:30,scale=1333:817" "Comparison Light"
web "$3/Shot 4.png" "scale=1920:1080,crop=1920:960:0:80,scale=1600:800" "Grid Light"
ls -la | awk '{print $5, $9, $10}'
