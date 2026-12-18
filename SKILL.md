# Film studio (Instinct skill)

Make a 60-second vertical film (1080x1920) from a script: plates + voices + karaoke caption + mp4.
Everything runs locally in this workspace, and the same repo renders on GitHub Actions.

Read `docs/دليل-الاستوديو.md` for the full Arabic guide. This file is the short operating card.

## When to use

Any request to build a short vertical film / reel / explainer with voice-over, subtitles and a fixed cartoon look.
Not for editing an existing film's approved `documentary.json` or plates.

## Pipeline

1. **Script.** 6-8 short lines, one idea per line, Egyptian Arabic. For each line pick a big karaoke phrase (1-3 words) and a small caption line.
2. **Plates.** Generate one image per scene with `tools image create` (aspect 9:16, size 2K, model-mode smart).
   Prompt shape: `3D cartoon render, geometric low-poly toy style, bright saturated colors, clean thick outlines, soft studio lighting, no text, no letters, no numbers.` + the scene.
   Keep one style across all plates: same light, same line weight, same sea/sky.
3. **Look at the plates.** Print stills and inspect them yourself before rendering anything long.
4. **Voices.** One wav per line (`voices/line1.wav` ...). Trimmed automatically by the engine.
5. **film.json.** See the schema in `docs/دليل-الاستوديو.md` section 3. Tune `lead`/`gap`/`tail` so the total is exactly the requested length.
6. **Render.** `python3 studio/build.py films/<slug>/film.json --preview`, or chunked on a 1-CPU box:
   `python3 studio/render_chunked.py ... --prepare`, then `--chunk N` per 300 frames, then `--finalize --preview`.
7. **Verify.** Pull frames from the encoded mp4 (not the stills) and inspect them: at least one near the start, the middle and the end of **every** scene, plus the first and last second of the film. Then check the file itself: `ffprobe` duration, size, fps, resolution and that the audio stream exists; decode through the last frame; look for black frames, frozen plates or missing assets. Check speech-vs-gap loudness, and say plainly when you only measured numbers instead of listening.

## One timeline, reproducible frames

- `props.json` (written next to every render) **is** the timeline: one row per scene with `start`, `dur`, plate, karaoke words, caption, zoom, bubbles. Captions, plates and audio all read from it. Never keep a second copy of timings in a script.
- Every frame is a pure function of its frame number: the template uses `useCurrentFrame()` only, and procedural choices come from `mulberry32(11)`. No `Math.random`, no wall-clock time, no accumulated state. Frame 900 renders the same alone or inside a batch.
- Audio is built from the same timeline: each line is trimmed, then placed at its scene `start`.

## Versions

A finished film is never overwritten. `build.py` and `render_chunked.py` send a re-render to `out/<slug>-v2`, `-v3`, ... automatically; `--force` is the only way to write over an existing final, and it is for throwaway tests.

## Hard rules

- No text inside generated images. Arabic is set in Remotion where Chrome shapes it correctly.
- Latin digits only (16, 60, 2000), never Arabic-Indic, for on-screen numbers.
- Big karaoke phrase: 1-3 words. Caption: one sentence.
- Keep the big word and the caption off the plate's subject; use `bigTop`/`capTop` per scene.
- Report the film with: full path, size, exact duration, resolution, and the frames you actually inspected.
- Never say a check passed when it was not run. If something is unverified (an Actions run, an audio listen, a frame you did not look at), name it as unverified.

## Render on GitHub Actions

Repo root = this folder. Two workflows:

- `.github/workflows/render-film.yml` - manual dispatch with a `slug` input, renders `films/<slug>/film.json`, uploads `out/<slug>/*.mp4` as artifact `film-<slug>`.
- `.github/workflows/self-test.yml` - on push to `main`, renders the smoke film `films/test-one-line` and uploads `smoke-film`.

The workflow installs node 20, ffmpeg, Chromium libs, numpy, runs `npx remotion browser ensure`, then `python3 studio/build.py`.
