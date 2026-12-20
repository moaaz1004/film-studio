#!/usr/bin/env bash
# Sa3ed documentary render driver (chunked, unattended)
#   ./render.sh plan [slice_seconds]        print every slice command (default 8 s)
#   ./render.sh slice <chNN> <index> [secs] render one slice -> chNN/out/slices/NNN.mp4
#   ./render.sh assemble <chNN>             concat slices + sound effects + final mix -> chNN/out/final.mp4
#   ./render.sh join                        concat the 8 finals -> out/full-1080p.mp4
#   ./render.sh check <chNN>                fonts/images check
#   ./render.sh whole <chNN>                render a chapter in one process (fast machines only)
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
TOOLS="$HERE/tools"
PY="${PYTHON:-python3}"
CHS="ch01 ch02 ch03 ch04 ch05 ch06 ch07 ch08"
dur() { ffprobe -v error -show_entries format=duration -of csv=p=0 "$1"; }
cmd="${1:-plan}"

case "$cmd" in
  plan)
    secs="${2:-8}"
    for c in $CHS; do
      d=$(dur "$HERE/$c/voice.mp3")
      n=$(python3 -c "import math;print(math.ceil($d/$secs))")
      echo "# $c duration=${d}s slices=$n"
      i=0; while [ "$i" -lt "$n" ]; do echo "./render.sh slice $c $i $secs"; i=$((i+1)); done
    done
    ;;
  slice)
    ch="$2"; idx="$3"; secs="${4:-8}"
    d=$(dur "$HERE/$ch/voice.mp3")
    from=$(python3 -c "print(round($idx*$secs,3))")
    to=$(python3 -c "print(min(round(($idx+1)*$secs,3),$d))")
    python3 -c "import sys;sys.exit(0 if $from < $d else 1)" || { echo "no slice $idx for $ch"; exit 0; }
    mkdir -p "$HERE/$ch/out/slices"
    rm -f "$HERE/$ch/work/video.mp4"
    "$PY" "$TOOLS/render.py" video --project "$HERE/$ch" --from "$from" --to "$to"
    mv "$HERE/$ch/work/video.mp4" "$HERE/$ch/out/slices/$(printf '%03d' "$idx").mp4"
    echo "slice $ch $idx ${from}-${to}s ok"
    ;;
  assemble)
    ch="$2"
    ( cd "$HERE/$ch/out/slices" && : > list.txt && for f in $(ls *.mp4 | sort -V); do echo "file '$f'" >> list.txt; done )
    ffmpeg -y -loglevel error -f concat -safe 0 -i "$HERE/$ch/out/slices/list.txt" -c copy "$HERE/$ch/work/video.mp4"
    "$PY" "$TOOLS/render.py" sfx --project "$HERE/$ch"
    "$PY" "$TOOLS/render.py" final --project "$HERE/$ch"
    echo "chapter $ch -> $HERE/$ch/out/final.mp4"
    ;;
  whole)
    ch="$2"
    "$PY" "$TOOLS/render.py" video --project "$HERE/$ch"
    "$PY" "$TOOLS/render.py" sfx --project "$HERE/$ch"
    "$PY" "$TOOLS/render.py" final --project "$HERE/$ch"
    echo "chapter $ch -> $HERE/$ch/out/final.mp4"
    ;;
  join)
    mkdir -p "$HERE/out"
    ( cd "$HERE" && : > out_list.txt && for c in $CHS; do echo "file '$c/out/final.mp4'" >> out_list.txt; done )
    ffmpeg -y -loglevel error -f concat -safe 0 -i "$HERE/out_list.txt" -c copy "$HERE/out/full-1080p.mp4"
    echo "full film -> $HERE/out/full-1080p.mp4"
    ;;
  check)
    "$PY" "$TOOLS/render.py" check --project "$HERE/$2"
    ;;
  *)
    echo "unknown command: $cmd"; exit 2;;
esac
