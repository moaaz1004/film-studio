#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Anbar V3 (بصمة) — put the recorded narration on the film's timeline.

Flattens the 48 scenes of scenes.json, gives scene i the length of 00i.mp3 (+ the gap that
follows it), rebuilds every chapter start/duration, and rewrites scenes.json and scenes.js.

usage: retime.py <project_dir> <timings.json> [gap] [tail]
"""
import json, os, sys

proj = sys.argv[1]
timings = json.load(open(sys.argv[2], encoding="utf-8"))["timings"]
GAP = float(sys.argv[3]) if len(sys.argv) > 3 else 0.20
TAIL = float(sys.argv[4]) if len(sys.argv) > 4 else 0.60

plan = json.load(open(os.path.join(proj, "scenes.json"), encoding="utf-8"))
scenes = [s for ch in plan["chapters"] for s in ch["scenes"]]
if len(scenes) != len(timings):
    sys.exit("scene count mismatch: %d scenes, %d voice files" % (len(scenes), len(timings)))

t = 0.0
k = 0
report = []
for ch in plan["chapters"]:
    ch["start"] = round(t, 3)
    local = 0.0
    for s in ch["scenes"]:
        dur = timings[k]["dur"] + (TAIL if k == len(timings) - 1 else GAP)
        s["start"] = round(local, 3)
        s["end"] = round(local + dur, 3)
        s["voice"] = timings[k]["file"]
        local += dur
        t += dur
        k += 1
    ch["duration"] = round(local, 3)
plan["format"]["duration"] = round(t, 3)
plan["format"]["audio"] = "narration from 001.mp3…048.mp3, one file per scene, timed by retime.py"

json.dump(plan, open(os.path.join(proj, "scenes.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
with open(os.path.join(proj, "scenes.js"), "w", encoding="utf-8") as fh:
    fh.write("window.FILM = " + json.dumps(plan, ensure_ascii=False, separators=(",", ":")) + ";\n")

print(json.dumps({"scenes": len(scenes), "duration": round(t, 3),
                  "chapters": [{"id": c["id"], "start": c["start"], "duration": c["duration"]} for c in plan["chapters"]]},
                 ensure_ascii=False))
