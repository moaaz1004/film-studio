#!/usr/bin/env python3
"""Plan a chunked render: how many frames, and the chunk indexes for a GitHub Actions matrix.

Usage:
    python3 studio/frames.py films/<slug>/film.json --chunk-size 300
    # GitHub Actions: append `>> $GITHUB_OUTPUT`

Prints `key=value` lines (frames, count, chunks) and, when run with --json, the same as JSON.
Nothing is rendered here, so it is safe and fast to run in a plan job.
"""
import argparse
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build as B  # noqa: E402

FPS = 30


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("film_json")
    ap.add_argument("--chunk-size", type=int, default=300)
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args()

    film, scenes, base, lead, gap, tail, total = B.load_film(args.film_json)
    slug = film.get("slug") or os.path.splitext(os.path.basename(args.film_json))[0]
    frames = int(round(total * FPS))
    per = max(1, args.chunk_size)
    count = (frames + per - 1) // per
    chunks = list(range(count))

    out = {
        "slug": slug,
        "frames": frames,
        "chunk_size": per,
        "count": count,
        "chunks": chunks,
        "total_seconds": round(total, 3),
    }
    if args.json:
        print(json.dumps(out, ensure_ascii=False))
        return
    print("slug=%s" % slug)
    print("frames=%d" % frames)
    print("count=%d" % count)
    print("chunks=%s" % json.dumps(chunks))
    print("total_seconds=%s" % out["total_seconds"])


if __name__ == "__main__":
    main()
