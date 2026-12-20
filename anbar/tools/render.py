"""Sa3ed Documentary: renders work/scenes.json into a finished MP4.

Run from the project folder (or pass --project):
  python render.py words              # work/words.json -> work/words.txt (index, time, word) for writing scenes.json
  python render.py check              # loads everything once: missing images, fonts, duration
  python render.py stills [--at 2,9,14]   # contact sheet -> work/contact.jpg (auto picks one frame per beat)
  python render.py video [--workers 3]    # silent picture -> work/video.mp4
  python render.py sfx                # sound effects only -> work/sfx.wav (no music unless meta.music is true)
  python render.py final [--dub]      # voice + sfx + picture -> out/final.mp4 (+ out/final_dubbing_ready.mp4)
  python render.py all [--dub]        # video + sfx + final

Needs: Python 3.9+, ffmpeg on PATH, `pip install playwright numpy pillow`,
and Microsoft Edge or Google Chrome installed (or `python -m playwright install chromium`).
"""
import argparse, asyncio, base64, functools, http.server, json, math, os, re, shutil, socketserver, subprocess, sys, threading

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

HERE = os.path.dirname(os.path.abspath(__file__))
FPS = 30
W, H = 1920, 1080  # set from meta.format in resolve()
TIME_KEYS = ("t", "until")


# ---------------- scenes ----------------
def load_words(proj, scenes):
    p = os.path.join(proj, scenes.get("words", "work/words.json"))
    return json.load(open(p, encoding="utf-8")) if os.path.exists(p) else []


def parse_t(v, words):
    if isinstance(v, (int, float)):
        return float(v)
    m = re.fullmatch(r"\s*w(\d+)\s*([+-]\s*[\d.]+)?\s*", str(v))
    if not m:
        raise ValueError(f"bad time: {v!r} (use seconds or 'w12' / 'w12+0.2')")
    i = int(m.group(1))
    if not words:
        raise ValueError(f"time {v!r} needs work/words.json (run words.py first)")
    if i >= len(words):
        raise ValueError(f"time {v!r}: there are only {len(words)} words (0..{len(words) - 1})")
    return round(float(words[i]["start"]) + float((m.group(2) or "0").replace(" ", "")), 3)


def audio_duration(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
                         capture_output=True, text=True).stdout.strip()
    return float(out) if out else None


def captions(words, per=3):
    caps, cur = [], []
    for w in words:
        cur.append(w)
        if len(cur) >= per or re.search(r"[.!?؟،,…]$", w["word"]):
            caps.append({"s": cur[0]["start"], "e": cur[-1]["end"] + .05, "text": " ".join(x["word"] for x in cur)})
            cur = []
    if cur:
        caps.append({"s": cur[0]["start"], "e": cur[-1]["end"] + .05, "text": " ".join(x["word"] for x in cur)})
    return caps


def resolve(proj):
    src = os.path.join(proj, "work", "scenes.json")
    if not os.path.exists(src):
        sys.exit("work/scenes.json not found")
    S = json.load(open(src, encoding="utf-8"))
    global W, H
    W, H = (1080, 1920) if S.get("meta", {}).get("format") == "vertical" else (1920, 1080)
    words = load_words(proj, S)
    for group in ("items", "camera"):
        for it in S.get(group, []):
            for k in TIME_KEYS:
                if k in it:
                    it[k] = parse_t(it[k], words)
    dur = None
    if S.get("audio") and os.path.exists(os.path.join(proj, S["audio"])):
        dur = audio_duration(os.path.join(proj, S["audio"]))
    if not dur:
        dur = S.get("meta", {}).get("duration") or max([it.get("t", 0) for it in S.get("items", [])] + [0]) + 3
    S["duration"] = round(float(dur), 3)
    S["frames"] = round(S["duration"] * FPS)
    if S.get("meta", {}).get("captions"):
        S["captions"] = captions(words)
    os.makedirs(os.path.join(proj, "work"), exist_ok=True)
    json.dump(S, open(os.path.join(proj, "work", "scenes.resolved.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    shutil.copy(os.path.join(HERE, "board.html"), os.path.join(proj, "work", "_board.html"))
    return S


# ---------------- local server + browser ----------------
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve(proj):
    handler = functools.partial(Quiet, directory=proj)
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), handler)
    srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, srv.server_address[1]


async def launch(pw):
    errs = []
    for ch in ("msedge", "chrome", None):
        try:
            kw = {"channel": ch} if ch else {}
            return await pw.chromium.launch(headless=True, args=["--disable-web-security"], **kw)
        except Exception as e:  # try the next browser
            errs.append(f"{ch or 'chromium'}: {str(e).splitlines()[0][:90]}")
    sys.exit("No browser found. Install Microsoft Edge or Google Chrome, or run: python -m playwright install chromium\n" + "\n".join(errs))


async def open_page(browser, port):
    page = await browser.new_page(viewport={"width": W, "height": H})
    await page.goto(f"http://127.0.0.1:{port}/work/_board.html")
    info = await page.evaluate("init('/work/scenes.resolved.json')")
    return page, info


# ---------------- commands ----------------
def cmd_words(proj):
    S = json.load(open(os.path.join(proj, "work", "scenes.json"), encoding="utf-8")) if os.path.exists(os.path.join(proj, "work", "scenes.json")) else {}
    words = load_words(proj, S)
    if not words:
        sys.exit("work/words.json not found: run words.py on the voice first")
    lines = [f"w{i}\t{w['start']:.2f}\t{w['word']}" for i, w in enumerate(words)]
    open(os.path.join(proj, "work", "words.txt"), "w", encoding="utf-8").write("\n".join(lines) + "\n")
    print(f"{len(words)} words -> work/words.txt")


async def cmd_check(proj):
    from playwright.async_api import async_playwright
    S = resolve(proj)
    srv, port = serve(proj)
    async with async_playwright() as pw:
        b = await launch(pw)
        _, info = await open_page(b, port)
        await b.close()
    srv.shutdown()
    print(f"duration {S['duration']}s, {S['frames']} frames, {info['items']} items")
    print("fonts:", ", ".join(sorted(set(info["fonts"]))) or "NONE (check the internet connection)")
    if info["missing"]:
        print("MISSING IMAGES:", *info["missing"], sep="\n  ")
    return info


def auto_times(S):
    ts = sorted({round(it["t"] + .8, 2) for it in S["items"] if "t" in it and it.get("type") != "flash"}
                | {round(k["t"] + k.get("move", 1.1) + .2, 2) for k in S.get("camera", []) if "t" in k})
    ts = [t for t in ts if t < S["duration"]]
    pick, last = [], -9
    for t in ts:
        if t - last >= .9:
            pick.append(t)
            last = t
    if len(pick) > 24:
        step = len(pick) / 24
        pick = [pick[int(i * step)] for i in range(24)]
    return pick or [1.0]


async def cmd_stills(proj, at):
    from playwright.async_api import async_playwright
    from PIL import Image, ImageDraw
    S = resolve(proj)
    times = [float(x) for x in at.split(",")] if at else auto_times(S)
    d = os.path.join(proj, "work", "stills")
    shutil.rmtree(d, ignore_errors=True)
    os.makedirs(d)
    srv, port = serve(proj)
    async with async_playwright() as pw:
        b = await launch(pw)
        page, info = await open_page(b, port)
        if info["missing"]:
            print("MISSING IMAGES:", *info["missing"], sep="\n  ")
        paths = []
        for i, t in enumerate(times):
            data = await page.evaluate(f"renderFrame({t})")
            p = os.path.join(d, f"{i:02d}_{t:06.2f}.jpg")
            open(p, "wb").write(base64.b64decode(data.split(",", 1)[1]))
            paths.append((p, t))
        await b.close()
    srv.shutdown()
    cols, tw = (6, 300) if H > W else (4, 480)
    th = tw * H // W
    rows = math.ceil(len(paths) / cols)
    sheet = Image.new("RGB", (cols * tw, rows * (th + 26)), (20, 20, 20))
    dr = ImageDraw.Draw(sheet)
    for i, (p, t) in enumerate(paths):
        x, y = (i % cols) * tw, (i // cols) * (th + 26)
        sheet.paste(Image.open(p).resize((tw, th)), (x, y))
        dr.text((x + 6, y + th + 6), f"#{i}  {t:.2f}s", fill=(235, 235, 235))
    out = os.path.join(proj, "work", "contact.jpg")
    sheet.save(out, quality=88)
    print(f"{len(paths)} stills -> work/stills/  sheet -> work/contact.jpg")


async def render_range(browser, port, a, b, out, prog):
    page, info = await open_page(browser, port)
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "mjpeg", "-i", "-",
                           "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", out], stdin=subprocess.PIPE)
    for f in range(a, b):
        data = await page.evaluate(f"renderFrame({f / FPS})")
        ff.stdin.write(base64.b64decode(data.split(",", 1)[1]))
        prog[0] += 1
    ff.stdin.close()
    ff.wait()
    await page.close()


async def cmd_video(proj, workers, t_from=None, t_to=None):
    from playwright.async_api import async_playwright
    S = resolve(proj)
    f0 = int((t_from or 0) * FPS)
    f1 = min(S["frames"], int(t_to * FPS)) if t_to else S["frames"]
    n = max(1, min(workers, (f1 - f0) // 60 or 1))
    cut = [f0 + (f1 - f0) * i // n for i in range(n + 1)]
    wd = os.path.join(proj, "work")
    parts = [os.path.join(wd, f"_part{i}.mp4") for i in range(n)]
    srv, port = serve(proj)
    prog = [0]
    async with async_playwright() as pw:
        b = await launch(pw)

        async def report():
            last = -1
            while prog[0] < f1 - f0:
                pct = int(100 * prog[0] / (f1 - f0))
                if pct // 5 != last:
                    last = pct // 5
                    print(f"  rendering {pct}%", flush=True)
                await asyncio.sleep(1)

        rep = asyncio.create_task(report())
        await asyncio.gather(*[render_range(b, port, cut[i], cut[i + 1], parts[i], prog) for i in range(n)])
        rep.cancel()
        await b.close()
    srv.shutdown()
    lst = os.path.join(wd, "_parts.txt")
    open(lst, "w", encoding="utf-8").write("".join(f"file '{os.path.basename(p)}'\n" for p in parts))
    out = os.path.join(wd, "video.mp4")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", out], check=True, cwd=wd)
    for p in parts + [lst]:
        os.remove(p)
    print(f"picture -> work/video.mp4 ({(f1 - f0) / FPS:.1f}s)")


def cmd_sfx(proj):
    sys.path.insert(0, HERE)
    import sfx
    S = resolve(proj)
    sfx.build(S, os.path.join(proj, "work", "sfx.wav"))
    print("sound effects -> work/sfx.wav")


def cmd_final(proj, dub):
    S = json.load(open(os.path.join(proj, "work", "scenes.resolved.json"), encoding="utf-8"))
    os.makedirs(os.path.join(proj, "out"), exist_ok=True)
    v, fx = os.path.join(proj, "work", "video.mp4"), os.path.join(proj, "work", "sfx.wav")
    voice = os.path.join(proj, S["audio"]) if S.get("audio") else None
    out = os.path.join(proj, "out", "final.mp4")
    if voice and os.path.exists(voice):
        flt = "[1:a]aresample=48000,aformat=channel_layouts=stereo[v];[2:a]aresample=48000,aformat=channel_layouts=stereo[f];" \
              "[v][f]amix=inputs=2:normalize=0:duration=longest,loudnorm=I=-14:TP=-1.5:LRA=11[a]"
        cmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", v, "-i", voice, "-i", fx, "-filter_complex", flt]
    else:
        cmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", v, "-i", fx, "-filter_complex", "[1:a]aresample=48000,loudnorm=I=-14:TP=-1.5[a]"]
    cmd += ["-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-t", str(S["duration"]), "-movflags", "+faststart", out]
    subprocess.run(cmd, check=True)
    print("final -> out/final.mp4")
    if dub:  # same picture + effects, no narration: ready for dubbing
        d = os.path.join(proj, "out", "final_dubbing_ready.mp4")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", v, "-i", fx, "-map", "0:v", "-map", "1:a", "-c:v", "copy",
                        "-c:a", "aac", "-b:a", "192k", "-t", str(S["duration"]), "-movflags", "+faststart", d], check=True)
        print("dubbing copy -> out/final_dubbing_ready.mp4")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["words", "check", "stills", "video", "sfx", "final", "all"])
    ap.add_argument("--project", default=".")
    ap.add_argument("--at")
    ap.add_argument("--workers", type=int, default=max(1, min(4, (os.cpu_count() or 2) // 2)))
    ap.add_argument("--from", dest="t_from", type=float)
    ap.add_argument("--to", dest="t_to", type=float)
    ap.add_argument("--dub", action="store_true")
    a = ap.parse_args()
    proj = os.path.abspath(a.project)
    if a.cmd == "words":
        cmd_words(proj)
    elif a.cmd == "check":
        asyncio.run(cmd_check(proj))
    elif a.cmd == "stills":
        asyncio.run(cmd_stills(proj, a.at))
    elif a.cmd == "video":
        asyncio.run(cmd_video(proj, a.workers, a.t_from, a.t_to))
    elif a.cmd == "sfx":
        cmd_sfx(proj)
    elif a.cmd == "final":
        cmd_final(proj, a.dub)
    else:
        asyncio.run(cmd_video(proj, a.workers))
        cmd_sfx(proj)
        cmd_final(proj, a.dub)


if __name__ == "__main__":
    main()
