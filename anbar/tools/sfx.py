"""Sa3ed Documentary: sound effects synthesized from the resolved scenes (no downloads, no music by default).

Every item gets its own sound at its own time: paper + pin for photos, typing for notes and tags,
marker scratch for circles, a soft stretch for strings, a thud for stamps, a low hit for year/title cards,
air whooshes on big camera moves. Set "meta": {"music": true} for a quiet dark drone under everything.
Effects are kept low: the narration stays the star.
"""
import numpy as np, wave

SR = 48000
rng = np.random.default_rng(5)


def env(n, a=.005, r=.08):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / max(r, 1e-4))


def lowpass(x, k):
    """one-pole low-pass; k in (0,1], smaller = darker"""
    try:
        from scipy.signal import lfilter
        return lfilter([k], [1, k - 1], x)
    except ImportError:
        pass
    y = np.empty_like(x)
    acc = 0.0
    for i, v in enumerate(x):
        acc += k * (v - acc)
        y[i] = acc
    return y


def noise(sec):
    return rng.normal(0, 1, int(sec * SR))


def s_paper(sec=.32):
    n = noise(sec)
    y = lowpass(n, .35) - lowpass(n, .05)
    return y * np.sin(np.linspace(0, np.pi, len(y))) ** 1.5 * .9


def s_click(sec=.025, k=.6):
    n = noise(sec)
    return lowpass(n, k) * env(len(n), .0005, .006) * 1.4


def s_pin():
    t = np.arange(int(.09 * SR)) / SR
    return (np.sin(2 * np.pi * 1900 * t) * .25 + noise(.09) * .5) * np.exp(-t * 55)


def s_scratch(sec, k=.5):
    n = noise(sec)
    y = lowpass(n, k)
    t = np.arange(len(y)) / SR
    return y * (.55 + .45 * np.sin(2 * np.pi * 7 * t) ** 2) * np.minimum(1, t / .03) * np.minimum(1, (sec - t) / .05)


def s_thud():
    t = np.arange(int(.9 * SR)) / SR
    body = np.sin(2 * np.pi * (48 + 70 * np.exp(-t * 14)) * t) * np.exp(-t * 6)
    return body + lowpass(noise(.9), .3) * np.exp(-t * 35) * .8


def s_boom():
    t = np.arange(int(2.2 * SR)) / SR
    return np.sin(2 * np.pi * (36 + 30 * np.exp(-t * 3)) * t) * np.exp(-t * 1.6) * np.minimum(1, t / .02)


def s_whoosh(sec=.8):
    n = noise(sec)
    e = np.sin(np.linspace(0, np.pi, len(n))) ** 2
    out, acc = np.empty_like(n), 0.0
    for i, v in enumerate(n):  # sweeping filter
        acc += (.01 + .2 * e[i]) * (v - acc)
        out[i] = acc
    return out * e / (np.abs(out).max() + 1e-9)


def s_glitch():
    parts = []
    for _ in range(6):
        seg = noise(.04 + rng.random() * .06)
        parts.append(np.round(seg * 3) / 3 * .6)
        parts.append(np.zeros(int(.02 * SR)))
    return np.concatenate(parts)


def build(S, out_path):
    dur = S["duration"]
    x = np.zeros(int(dur * SR) + SR)

    def add(sig, at, gain):
        i = int(max(0, at) * SR)
        if i >= len(x):
            return
        e = min(len(x), i + len(sig))
        x[i:e] += gain * sig[:e - i]

    def typing(at, text, wps=6.0):
        words = str(text).split()
        for wi, w in enumerate(words):
            base = at + wi / wps
            for c in range(min(len(w), 4)):
                add(s_click(k=.4 + rng.random() * .4), base + c * .045 + rng.random() * .01, .10)

    for it in S.get("items", []):
        ty, t = it.get("type"), it.get("t", 0)
        if ty == "photo":
            add(s_paper(), t, .22)
            add(s_pin(), t + .5, .22)
        elif ty == "image":
            add(s_whoosh(.9), t, .07)
        elif ty == "note":
            add(s_paper(.25), t, .16)
            typing(t + .3, it.get("text", ""), it.get("wps", 5))
        elif ty == "tag":
            add(s_scratch(.12, .7), t, .08)
            typing(t + .25, it.get("text", ""), it.get("wps", 6))
        elif ty == "string":
            add(s_scratch(it.get("dur", .8), .25), t, .07)
        elif ty == "circle":
            add(s_scratch(it.get("dur", .5), .55), t, .09)
        elif ty == "underline":
            add(s_scratch(it.get("dur", .4), .6), t, .08)
        elif ty == "stamp":
            add(s_thud(), t + .16, .55)
        elif ty in ("year", "title"):
            add(s_boom(), t, .35)
            add(s_whoosh(.7), t - .2, .12)
        elif ty == "lower":
            add(s_click(), t, .12)
        elif ty == "flash":
            add(s_thud(), t, .45)
            add(s_whoosh(.4), t - .05, .2)
        elif ty == "end":
            add(s_glitch(), t, .22)
            add(s_boom(), t, .45)

    cams = S.get("camera", [])
    for a, b in zip(cams, cams[1:]):  # whoosh on big camera moves
        za, zb = a.get("zoom", 1), b.get("zoom", 1)
        if "focus" in b or "focus" in a or abs(np.log(max(zb, .01) / max(za, .01))) > .35:
            add(s_whoosh(b.get("move", 1.1)), b["t"], .09)

    if S.get("meta", {}).get("music"):
        t = np.arange(len(x)) / SR
        pad = sum(a * np.sin(2 * np.pi * f * t + np.sin(2 * np.pi * .05 * t) * 2) for f, a in [(55, 1), (82.4, .5), (110, .3)])
        pad *= np.minimum(1, t / 3) * np.minimum(1, (dur - t).clip(0) / 3)
        x += pad / np.abs(pad).max() * .05

    x = x[:int(dur * SR)]
    peak = np.abs(x).max()
    if peak > .95:
        x *= .95 / peak
    st = np.repeat((np.clip(x, -1, 1) * 32767).astype(np.int16)[:, None], 2, axis=1)
    w = wave.open(out_path, "wb")
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(st.tobytes())
    w.close()
