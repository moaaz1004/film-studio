#!/usr/bin/env python3
"""Concat rendered chapters, lay the ambient bed under them, master, and make a 720p copy."""
import json, os, subprocess, sys
ROOT=os.path.dirname(os.path.abspath(__file__))
def sh(c):
    r=subprocess.run(c,shell=True,capture_output=True,text=True)
    if r.returncode: sys.exit("FAILED: %s\n%s" % (c, r.stderr[-2000:]))
    return r.stdout
S=json.load(open(f"{ROOT}/script.json"))
ids=[c["id"] for c in S["chapters"]]
have=[i for i in ids if os.path.exists(f"{ROOT}/build/{i}.mp4")]
assert len(have)==len(ids), f"missing chapters: {[i for i in ids if i not in have]}"
SRC = ["SOURCES",
       "FBI case file NORJAK - 66 volumes - FBI Records The Vault",
       "FBI official case summary - D.B. Cooper Hijacking",
       "NPR - FBI Is Giving Up On Solving The Mystery Of D.B. Cooper - 13 July 2016",
       "Smithsonian Air and Space - D.B. Cooper Still Missing - Aug 2011",
       "Archive images - Federal Bureau of Investigation - public domain"]
body = "\\N\\N".join(["{\\fs64}" + SRC[0]] + ["{\\fs30}" + l for l in SRC[1:]])
ass = ("[Script Info]\nScriptType: v4.00+\nPlayResX: 1920\nPlayResY: 1080\nWrapStyle: 2\n\n"
       "[V4+ Styles]\n"
       "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n"
       "Style: S,DejaVu Sans,34,&H00E0E0E0,&H00E0E0E0,&H00101010,&H96000000,-1,0,0,0,100,100,1,0,1,1,0,5,80,80,80,1\n\n"
       "[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n"
       "Dialogue: 0,0:00:00.00,0:00:09.00,S,,0,0,0,,{\\an5\\pos(960,540)\\fad(500,500)}" + body + "\n")
open(f"{ROOT}/build/sources.ass","w",encoding="utf-8").write(ass)
card_ok = False
try:
    sh(["ffmpeg","-y","-v","error","-f","lavfi","-i","color=c=0x07070a:s=1920x1080:r=30","-t","9",
        "-vf",f"ass={ROOT}/build/sources.ass","-c:v","libx264","-preset","veryfast","-crf","19",
        "-pix_fmt","yuv420p",f"{ROOT}/build/card.mp4"])
    sh(["ffmpeg","-y","-v","error","-i",f"{ROOT}/build/card.mp4","-f","lavfi","-i","anullsrc=r=48000:cl=stereo",
        "-map","0:v","-map","1:a","-c:v","copy","-c:a","aac","-b:a","192k","-t","9",f"{ROOT}/build/sources.mp4"])
    card_ok = True
except SystemExit:
    print("sources card failed - continuing without it")
open(f"{ROOT}/build/list.txt","w").write("".join(f"file '{ROOT}/build/{i}.mp4'\n" for i in have) + (f"file '{ROOT}/build/sources.mp4'\n" if card_ok else ""))
sh(f"ffmpeg -y -v error -f concat -safe 0 -i {ROOT}/build/list.txt -c copy {ROOT}/build/joined.mp4")
d=float(sh(f"ffprobe -v error -show_entries format=duration -of csv=p=0 {ROOT}/build/joined.mp4").strip())
sh(f"python3 {ROOT}/music.py {ROOT}/build/bed.wav {d+1:.1f}")
sh(f"ffmpeg -y -v error -i {ROOT}/build/joined.mp4 -i {ROOT}/build/bed.wav -filter_complex "
   f"\"[1:a]volume=0.13,afade=t=in:st=0:d=4[m];[0:a][m]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11[a]\" "
   f"-map 0:v -map \"[a]\" -c:v copy -c:a aac -b:a 192k -movflags +faststart {ROOT}/build/full-1080p.mp4")
sh(f"ffmpeg -y -v error -i {ROOT}/build/full-1080p.mp4 -vf scale=1280:720 -c:v libx264 -preset veryfast -crf 25 -c:a copy {ROOT}/build/full-720p.mp4")
for f in ["full-1080p.mp4","full-720p.mp4"]:
    p=f"{ROOT}/build/{f}"
    print(f, round(os.path.getsize(p)/1e6,1), "MB", round(float(sh(f"ffprobe -v error -show_entries format=duration -of csv=p=0 {p}").strip()),1), "s")
