#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Anbar V3 (بصمة) — build the narration timeline from 001.mp3 … 048.mp3.

Writes:
  out/narration.wav   the joined voice track (lead + gaps + tail)
  out/timings.json    one entry per scene: index, file, dur, start, end  (video cuts on these)
"""
import json, os, subprocess, sys

SRC = sys.argv[1] if len(sys.argv) > 1 else "/downloads/v3-voices"
OUT = sys.argv[2] if len(sys.argv) > 2 else "/downloads/anbar-v3/out"
LEAD = float(os.environ.get("LEAD", "0.30"))
GAP = float(os.environ.get("GAP", "0.20"))
TAIL = float(os.environ.get("TAIL", "0.60"))

OUT = os.path.abspath(OUT)
os.makedirs(OUT, exist_ok=True)
files = sorted(f for f in os.listdir(SRC) if f.endswith(".mp3"))
if not files:
    sys.exit("no mp3s in " + SRC)


def dur(path):
    return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                                 "-of", "csv=p=0", path], capture_output=True, text=True).stdout.strip())


# silence of GAP seconds (stereo 44.1k, silent)
sil = os.path.join(OUT, "_gap.wav")
if not os.path.exists(sil):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i",
                    f"anullsrc=r=44100:cl=mono", "-t", str(GAP), "-c:a", "pcm_s16le", sil], check=True)

# decode every mp3 to wav first: the concat demuxer keeps one decoder, so mixing mp3 and wav drops the gaps
wavdir = os.path.join(OUT, "wav")
os.makedirs(wavdir, exist_ok=True)
wavs = []
for f in files:
    w = os.path.join(wavdir, os.path.splitext(f)[0] + ".wav")
    if not os.path.exists(w):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(SRC, f),
                        "-ac", "1", "-ar", "44100", "-c:a", "pcm_s16le", w], check=True)
    wavs.append(w)

listfile = os.path.join(OUT, "_concat.txt")
with open(listfile, "w", encoding="utf-8") as fh:
    for i, w in enumerate(wavs):
        if i:
            fh.write("file '%s'\n" % sil)
        fh.write("file '%s'\n" % w)

narration = os.path.join(OUT, "narration.wav")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", listfile,
                "-ac", "1", "-ar", "44100", "-c:a", "pcm_s16le", narration], check=True)

timings, t = [], LEAD
for i, f in enumerate(files):
    d = dur(os.path.join(SRC, f))
    timings.append({"scene": i + 1, "file": f, "dur": round(d, 3),
                    "start": round(t, 3), "end": round(t + d, 3)})
    t += d + GAP
total = round(t - GAP + TAIL, 3)

# pad the head and the tail on the wav so the video length matches the timeline
padded = os.path.join(OUT, "narration_padded.wav")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", narration, "-af",
                f"adelay={int(LEAD*1000)}|{int(LEAD*1000)},apad=pad_dur={TAIL}",
                "-c:a", "pcm_s16le", padded], check=True)
os.replace(padded, narration)

json.dump({"lead": LEAD, "gap": GAP, "tail": TAIL, "scenes": len(timings), "total": total,
           "timings": timings}, open(os.path.join(OUT, "timings.json"), "w", encoding="utf-8"),
          ensure_ascii=False, indent=1)
print(json.dumps({"scenes": len(timings), "total_seconds": total, "narration": narration,
                  "timings": os.path.join(OUT, "timings.json")}, ensure_ascii=False))
