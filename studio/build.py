#!/usr/bin/env python3
"""film-studio engine: film.json -> mp4 (1080x1920, Arabic captions, voice-over).

Usage:
    python3 studio/build.py films/my-film/film.json
    python3 studio/build.py films/my-film/film.json --check      # validate only
    python3 studio/build.py films/my-film/film.json --preview    # also write a <18MB preview

film.json schema (see docs/FILM-JSON.md):
{
  "slug": "farfour-pond",
  "lead": 2.6, "gap": 1.35, "tail": 4.0,
  "bed": true,
  "fontSize": 84,
  "scenes": [
    {"plate": "plates/pond.png", "voice": "voices/line1.wav",
     "words": ["في", "بركة", "كبيرة"],
     "hero": {"src": "assets/hero.png", "x": 150, "y": 520, "s": 0.86},
     "school": [{"x": 90, "y": 380, "s": 0.3, "op": 0.7}],
     "zoom": 1.04, "dim": 0.0, "subtitleTop": 1090}
  ]
}
"""
import argparse
import json
import math
import os
import shutil
import subprocess
import sys
import wave

import numpy as np

SR = 24000
HERE = os.path.dirname(os.path.abspath(__file__))
STUDIO = os.path.dirname(HERE)


def die(msg: str) -> None:
    print("ERROR: " + msg, file=sys.stderr)
    sys.exit(2)


def read_voice(path: str):
    """Return the voice samples with leading/trailing silence trimmed."""
    w = wave.open(path)
    a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
    if w.getnchannels() > 1:
        a = a.reshape(-1, w.getnchannels()).mean(axis=1)
    if w.getframerate() != SR:
        # simple linear resample to SR
        n = int(round(len(a) * SR / w.getframerate()))
        a = np.interp(np.linspace(0, len(a) - 1, n), np.arange(len(a)), a).astype(np.float32)
    idx = np.where(np.abs(a) > 0.02)[0]
    if len(idx) == 0:
        return a
    s = max(0, idx[0] - int(0.05 * SR))
    e = min(len(a), idx[-1] + int(0.09 * SR))
    return a[s:e]


def load_film(film_path: str):
    if not os.path.exists(film_path):
        die(f"film.json not found: {film_path}")
    film = json.load(open(film_path, encoding="utf-8"))
    base = os.path.dirname(os.path.abspath(film_path))
    scenes = film.get("scenes") or []
    if not scenes:
        die("film.json has no scenes")

    lead = float(film.get("lead", 2.0))
    gap = float(film.get("gap", 1.0))
    tail = float(film.get("tail", 3.0))

    voices = []
    t = lead
    for i, sc in enumerate(scenes):
        v = None
        vp = sc.get("voice")
        if vp:
            full = vp if os.path.isabs(vp) else os.path.join(base, vp)
            if not os.path.exists(full):
                die(f"scene {i + 1}: voice file missing: {full}")
            v = read_voice(full)
        dur = sc.get("dur")
        if v is not None:
            dur = len(v) / SR
        elif dur is None:
            dur = 4.0
        dur = float(dur)
        sc["_dur"] = dur
        sc["_start"] = t
        sc["_voice"] = v
        voices.append(v)
        t += dur + gap
    total = t - gap + tail
    return film, scenes, base, lead, gap, tail, total


def build_audio(film, scenes, total, out_path):
    n = int(total * SR)
    mix = np.zeros(n, dtype=np.float32)
    for sc in scenes:
        v = sc["_voice"]
        if v is None:
            continue
        i = int(sc["_start"] * SR)
        mix[i:i + len(v)] += v
    if film.get("bed", True):
        tt = np.arange(n) / SR
        drone = (
            0.020 * np.sin(2 * np.pi * 55 * tt)
            + 0.012 * np.sin(2 * np.pi * 82.5 * tt + 0.6)
            + 0.007 * np.sin(2 * np.pi * 110 * tt + 1.2)
        )
        rng = np.random.default_rng(4)
        noise = rng.normal(0, 1, n).astype(np.float32)
        acc = 0.0
        b = np.zeros(n, dtype=np.float32)
        alpha = 0.004
        for i in range(n):
            acc += alpha * (noise[i] - acc)
            b[i] = acc
        env = np.clip(np.minimum(tt / 1.6, (total - tt) / 2.2), 0, 1)
        mix = mix + (drone + 0.9 * b) * env * 0.55
    peak = float(np.abs(mix).max()) or 1.0
    mix = mix / peak * 0.95
    w = wave.open(out_path, "wb")
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype(np.int16).tobytes())
    w.close()


def stage_assets(film, scenes, base, public_dir):
    """Copy every referenced asset into the Remotion public dir; return props."""
    os.makedirs(public_dir, exist_ok=True)
    for sub in ("plates", "voices", "assets", "fonts"):
        os.makedirs(os.path.join(public_dir, sub), exist_ok=True)

    def stage(rel, sub):
        src = rel if os.path.isabs(rel) else os.path.join(base, rel)
        if not os.path.exists(src):
            # allow bare names inside the studio's shared folders
            for cand in (os.path.join(STUDIO, sub, os.path.basename(rel)),
                         os.path.join(STUDIO, "assets", os.path.basename(rel))):
                if os.path.exists(cand):
                    src = cand
                    break
            else:
                die(f"asset not found: {rel} (looked in {base} and studio/{sub})")
        dst = os.path.join(public_dir, sub, os.path.basename(src))
        if os.path.abspath(src) != os.path.abspath(dst):
            shutil.copy2(src, dst)
        return f"{sub}/{os.path.basename(src)}"

    props_scenes = []
    for sc in scenes:
        entry = {
            "plate": stage(sc["plate"], "plates"),
            "words": sc.get("words", []),
            "start": round(sc["_start"], 3),
            "dur": round(sc["_dur"], 3),
            "zoom": sc.get("zoom", 1.04),
            "dim": sc.get("dim", 0.0),
            "subtitleTop": sc.get("subtitleTop", 1090),
        }
        for key in ("big", "bigTop", "cap", "capTop", "bubbles"):
            if key in sc:
                entry[key] = sc[key]
        hero = sc.get("hero")
        if hero:
            entry["hero"] = {
                "src": stage(hero.get("src", "assets/hero.png"), "assets"),
                "x": hero.get("x", 150),
                "y": hero.get("y", 520),
                "s": hero.get("s", 0.85),
                "rise": hero.get("rise", 0),
            }
        school = sc.get("school")
        if school:
            entry["school"] = [
                {**s, "src": stage(s.get("src", "assets/grey.png"), "assets")} for s in school
            ]
        props_scenes.append(entry)

    font = film.get("fontFile", "BalooFull.ttf")
    font_src = font if os.path.isabs(font) else os.path.join(STUDIO, "assets", os.path.basename(font))
    if os.path.exists(font_src):
        shutil.copy2(font_src, os.path.join(public_dir, "fonts", os.path.basename(font_src)))

    return {
        "scenes": props_scenes,
        "lead": film.get("lead", 2.0),
        "tail": film.get("tail", 3.0),
        "total": round(sum(s["_dur"] + (0 if i == 0 else 0) for i, s in enumerate(scenes)) + 0, 3),
        "fontFile": f"fonts/{os.path.basename(font_src)}",
        "fontFamily": "StudioArabic",
        "fontSize": film.get("fontSize", 84),
        "ink": film.get("ink", "#1e150e"),
        "cream": film.get("cream", "#f7ead0"),
        "grade": film.get("grade", "#c9a25e"),
    }


def versioned_out(slug: str, out_arg: str = None, force: bool = False) -> str:
    """Never overwrite a finished film: a re-render goes to <slug>-v2, -v3, ..."""
    out_dir = out_arg or os.path.join(STUDIO, "out", slug)
    final = os.path.join(out_dir, slug + ".mp4")
    if force or not os.path.exists(final):
        return out_dir
    v = 2
    while True:
        cand = os.path.join(STUDIO, "out", "%s-v%d" % (slug, v))
        if not os.path.exists(os.path.join(cand, slug + ".mp4")):
            return cand
        v += 1


def run(cmd, cwd=None):
    print("+ " + " ".join(cmd), flush=True)
    p = subprocess.run(cmd, cwd=cwd)
    if p.returncode != 0:
        die(f"command failed ({p.returncode}): {' '.join(cmd)}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("film_json")
    ap.add_argument("--out", default=None)
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--preview", action="store_true")
    ap.add_argument("--concurrency", default="1")
    ap.add_argument("--force", action="store_true", help="allow writing over an existing final")
    args = ap.parse_args()

    film, scenes, base, lead, gap, tail, total = load_film(args.film_json)
    slug = film.get("slug") or os.path.splitext(os.path.basename(args.film_json))[0]
    out_dir = versioned_out(slug, args.out, args.force)
    os.makedirs(out_dir, exist_ok=True)
    public_dir = os.path.join(out_dir, "public")

    print(f"film: {slug}")
    print(f"scenes: {len(scenes)}  lead={lead}  gap={gap}  tail={tail}")
    for i, sc in enumerate(scenes, 1):
        print(f"  {i:02d} start={sc['_start']:6.2f}s dur={sc['_dur']:5.2f}s plate={os.path.basename(sc['plate'])}")
    print(f"total: {total:.2f}s  ({int(round(total * 30))} frames @30fps)")

    if args.check:
        stage_assets(film, scenes, base, public_dir)
        print("check ok: all assets found")
        return

    props = stage_assets(film, scenes, base, public_dir)
    props["total"] = round(total, 3)
    props_path = os.path.join(out_dir, "props.json")
    json.dump(props, open(props_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    audio_path = os.path.join(out_dir, "audio.wav")
    build_audio(film, scenes, total, audio_path)

    silent = os.path.join(out_dir, "video-silent.mp4")
    remotion_dir = os.path.join(STUDIO, "studio", "remotion")
    run([
        "npx", "remotion", "render", "src/index.ts", "Film", silent,
        f"--props={props_path}",
        f"--public-dir={public_dir}",
        f"--concurrency={args.concurrency}",
        "--log=error",
    ], cwd=remotion_dir)

    final = os.path.join(out_dir, f"{slug}.mp4")
    run([
        "ffmpeg", "-y", "-v", "error",
        "-i", silent, "-i", audio_path,
        "-c:v", "copy", "-c:a", "aac", "-b:a", "160k",
        "-shortest", "-movflags", "+faststart", final,
    ])

    if args.preview:
        prev = os.path.join(out_dir, f"{slug}-preview.mp4")
        run([
            "ffmpeg", "-y", "-v", "error", "-i", final,
            "-c:v", "libx264", "-preset", "veryfast",
            "-b:v", "1900k", "-maxrate", "2200k", "-bufsize", "4000k",
            "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k",
            "-movflags", "+faststart", prev,
        ])
        print("preview:", prev, round(os.path.getsize(prev) / 1e6, 1), "MB")

    print("done:", final, round(os.path.getsize(final) / 1e6, 1), "MB")


if __name__ == "__main__":
    main()
