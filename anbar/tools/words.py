"""Sa3ed Documentary: word timings for a voice-over, aligned to the script's own words (Arabic-aware).

Usage:
  python words.py voice.mp3 --script SCRIPT.txt --lang ar --out work/words.json [--model small]

Output (words.json):
  [{"word": "...", "start": 0.12, "end": 0.48}, ...]
  The words are the SCRIPT's words (spelling kept). The times come from faster-whisper.
  Without --script, the recognized words are written as-is.
Needs ffmpeg on PATH and: pip install faster-whisper numpy
"""
import argparse, json, re, subprocess, sys, difflib, os
import numpy as np

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

TASHKEEL = re.compile(r"[ؐ-ًؚ-ٰٟۖ-ۭـ]")
TAGS = re.compile(r"\[[^\]]*\]")
PUNCT = re.compile(r"[^\w؀-ۿ]+", re.UNICODE)


def norm(w: str) -> str:
    w = TASHKEEL.sub("", w)
    w = w.translate(str.maketrans({"أ": "ا", "إ": "ا", "آ": "ا", "ى": "ي", "ة": "ه", "ؤ": "و", "ئ": "ي"}))
    return PUNCT.sub("", w).lower()


def script_words(path: str):
    text = TAGS.sub(" ", open(path, encoding="utf-8").read())
    return [w for w in re.split(r"\s+", text) if norm(w)]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("audio")
    ap.add_argument("--script")
    ap.add_argument("--lang", default="ar")
    ap.add_argument("--out", default="work/words.json")
    ap.add_argument("--model", default=None, help="whisper size (default: medium for Arabic, small otherwise)")
    a = ap.parse_args()
    a.model = a.model or ("medium" if a.lang == "ar" else "small")

    from faster_whisper import WhisperModel
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", a.audio, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    audio = np.frombuffer(raw, np.float32)
    dur = len(audio) / 16000
    prompt = None
    if a.script:
        prompt = " ".join(script_words(a.script))[:600]

    def run(device):
        model = WhisperModel(a.model, device=device, compute_type="int8")
        segs, _ = model.transcribe(audio, language=a.lang, word_timestamps=True, vad_filter=False, initial_prompt=prompt, beam_size=5)
        return [(w.word.strip(), w.start, w.end) for s in segs for w in s.words if norm(w.word)]

    try:
        rec = run("auto")
    except RuntimeError as e:  # e.g. a GPU without CUDA/cuBLAS libraries -> CPU
        print(f"GPU not usable ({str(e)[:80]}), using CPU")
        rec = run("cpu")

    if not a.script:
        out = [{"word": w, "start": round(s, 3), "end": round(e, 3)} for w, s, e in rec]
    else:
        sw = script_words(a.script)
        A, B = [norm(w) for w in sw], [norm(w) for w, _, _ in rec]
        times = [None] * len(sw)
        for blk in difflib.SequenceMatcher(None, A, B, autojunk=False).get_opcodes():
            tag, i1, i2, j1, j2 = blk
            if tag == "equal":
                for k in range(i2 - i1):
                    times[i1 + k] = (rec[j1 + k][1], rec[j1 + k][2])
            elif tag == "replace" and j2 > j1:
                # spread the recognized span over the script words
                s0, e0 = rec[j1][1], rec[j2 - 1][2]
                n = i2 - i1
                for k in range(n):
                    times[i1 + k] = (s0 + (e0 - s0) * k / n, s0 + (e0 - s0) * (k + 1) / n)
        # fill gaps by interpolation between known neighbours
        known = [i for i, t in enumerate(times) if t]
        if not known:
            sys.exit("No words matched: check --lang and that the script matches the voice.")
        for i, t in enumerate(times):
            if t:
                continue
            p = max([k for k in known if k < i], default=None)
            q = min([k for k in known if k > i], default=None)
            s0 = times[p][1] if p is not None else 0.0
            e0 = times[q][0] if q is not None else dur
            span = (q if q is not None else len(sw)) - (p if p is not None else -1)
            pos = i - (p if p is not None else -1)
            times[i] = (s0 + (e0 - s0) * (pos - 1) / max(span - 1, 1), s0 + (e0 - s0) * pos / max(span - 1, 1))
        matched = sum(1 for blk in difflib.SequenceMatcher(None, A, B, autojunk=False).get_matching_blocks() for _ in range(blk.size))
        print(f"matched {matched}/{len(sw)} script words to the audio")
        out = [{"word": w, "start": round(t[0], 3), "end": round(t[1], 3)} for w, t in zip(sw, times)]

    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    json.dump(out, open(a.out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"words: {len(out)}  duration: {dur:.2f}s  frames@30: {round(dur * 30)}  -> {a.out}")


if __name__ == "__main__":
    main()
