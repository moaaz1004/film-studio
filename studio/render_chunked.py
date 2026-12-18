#!/usr/bin/env python3
"""Chunked renderer for film-studio (for machines with 1-2 CPUs).

A full 60 s film is ~1800 frames; one Remotion render of that can outlive a
shell timeout. This driver splits it into frame ranges, renders one chunk per
invocation, then concatenates and muxes the voice track.

Usage:
    python3 studio/render_chunked.py films/my-film/film.json --prepare
    python3 studio/render_chunked.py films/my-film/film.json --chunk 0
    python3 studio/render_chunked.py films/my-film/film.json --chunk 1
    ...
    python3 studio/render_chunked.py films/my-film/film.json --finalize [--preview]

Re-running --chunk N skips a chunk that already finished.
"""
import argparse
import json
import os
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build as B  # noqa: E402

FPS = 30


def paths(args, film, slug):
    out_dir = B.versioned_out(slug, args.out, args.force)
    return out_dir, os.path.join(out_dir, "public"), os.path.join(out_dir, "chunks")


def run(cmd, cwd=None):
    print("+ " + " ".join(cmd), flush=True)
    p = subprocess.run(cmd, cwd=cwd)
    if p.returncode != 0:
        B.die("command failed (%d): %s" % (p.returncode, " ".join(cmd)))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("film_json")
    ap.add_argument("--out", default=None)
    ap.add_argument("--frames-per-chunk", type=int, default=300)
    ap.add_argument("--prepare", action="store_true")
    ap.add_argument("--chunk", type=int, default=None)
    ap.add_argument("--finalize", action="store_true")
    ap.add_argument("--preview", action="store_true")
    ap.add_argument("--concurrency", default="1")
    ap.add_argument("--force", action="store_true", help="allow writing over an existing final")
    args = ap.parse_args()

    film, scenes, base, lead, gap, tail, total = B.load_film(args.film_json)
    slug = film.get("slug") or os.path.splitext(os.path.basename(args.film_json))[0]
    out_dir, public_dir, chunk_dir = paths(args, film, slug)
    frames = int(round(total * FPS))
    per = args.frames_per_chunk
    n_chunks = (frames + per - 1) // per
    props_path = os.path.join(out_dir, "props.json")
    remotion_dir = os.path.join(B.STUDIO, "studio", "remotion")

    print("film: %s  total=%.2fs  frames=%d  chunks=%d x %d" % (slug, total, frames, n_chunks, per))

    if args.prepare:
        os.makedirs(out_dir, exist_ok=True)
        os.makedirs(chunk_dir, exist_ok=True)
        props = B.stage_assets(film, scenes, base, public_dir)
        props["total"] = round(total, 3)
        json.dump(props, open(props_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        B.build_audio(film, scenes, total, os.path.join(out_dir, "audio.wav"))
        print("prepared:", props_path)
        return

    if args.chunk is not None:
        i = args.chunk
        if not (0 <= i < n_chunks):
            B.die("chunk %d out of range 0..%d" % (i, n_chunks - 1))
        a = i * per
        b = min(frames, a + per) - 1
        dst = os.path.join(chunk_dir, "c%02d.mp4" % i)
        if os.path.exists(dst) and os.path.getsize(dst) > 1000:
            print("chunk %d already done: %s" % (i, dst))
            return
        run([
            "npx", "remotion", "render", "src/index.ts", "Film", dst,
            "--props=" + props_path,
            "--public-dir=" + public_dir,
            "--frames=%d-%d" % (a, b),
            "--concurrency=" + args.concurrency,
            "--log=error",
        ], cwd=remotion_dir)
        print("chunk %d ok: frames %d-%d -> %s" % (i, a, b, dst))
        return

    if args.finalize:
        missing = [i for i in range(n_chunks) if not os.path.exists(os.path.join(chunk_dir, "c%02d.mp4" % i))]
        if missing:
            B.die("missing chunks: %s" % missing)
        lst = os.path.join(out_dir, "chunks.txt")
        with open(lst, "w") as fh:
            for i in range(n_chunks):
                fh.write("file '%s'\n" % os.path.join(chunk_dir, "c%02d.mp4" % i))
        silent = os.path.join(out_dir, "video-silent.mp4")
        run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", lst,
             "-c", "copy", silent])
        final = os.path.join(out_dir, slug + ".mp4")
        run(["ffmpeg", "-y", "-v", "error", "-i", silent, "-i", os.path.join(out_dir, "audio.wav"),
             "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-shortest",
             "-movflags", "+faststart", final])
        print("done:", final, round(os.path.getsize(final) / 1e6, 1), "MB")
        if args.preview:
            prev = os.path.join(out_dir, slug + "-preview.mp4")
            run(["ffmpeg", "-y", "-v", "error", "-i", final,
                 "-c:v", "libx264", "-preset", "veryfast",
                 "-b:v", "1900k", "-maxrate", "2200k", "-bufsize", "4000k",
                 "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k",
                 "-movflags", "+faststart", prev])
            print("preview:", prev, round(os.path.getsize(prev) / 1e6, 1), "MB")
        return

    B.die("give one of --prepare, --chunk N, --finalize")


if __name__ == "__main__":
    main()
