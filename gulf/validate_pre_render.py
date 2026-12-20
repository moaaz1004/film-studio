"""Structural validation only. No frames, raster assets or video are generated."""
import csv, hashlib, json, math, wave
from pathlib import Path
import run_project  # register original project sets in the existing Maven engine
from engine import director
from engine.character import make
from engine.text import text_width
from gulf_sets import make_set
import skia

P=Path(__file__).parent
story=json.loads((P/'storyboard.json').read_text(encoding='utf-8'))
words=json.loads((P/'words.json').read_text(encoding='utf-8'))
plan=json.loads((P/'plan.json').read_text(encoding='utf-8'))
with wave.open(str(P/'voice.wav'),'rb') as f:
    seconds=f.getnframes()/f.getframerate()
    wav=dict(rate=f.getframerate(),channels=f.getnchannels(),frames=f.getnframes(),seconds=seconds)
director.validate(story,words)
assert abs(plan['duration']-seconds)<0.002
assert plan['fps']==30 and len(plan['scenes'])==len(story['scenes'])==18
assert plan['scenes'][0]['t0']==0
assert all(abs(a['t1']-b['t0'])<0.002 for a,b in zip(plan['scenes'],plan['scenes'][1:]))
assert abs(plan['scenes'][-1]['t1']-seconds)<0.002
assert all(0<=w['s']<=w['e']<=seconds for w in words)
assert all(a['s']<=b['s'] for a,b in zip(words,words[1:]))
assert all(c['s']<=c['e']<=seconds+.002 for c in plan['captions'])

# Compile the vector drawing commands into in-memory display lists. PictureRecorder
# does not rasterize a frame or encode a video. This catches invalid Skia calls.
tested=set()
for sc in story['scenes']:
    args=sc['set_args']; kind=args['kind']; mood=sc['mood']
    if (kind,mood) not in tested:
        for name,z,painter,opts in make_set(mood,**args)[0]:
            rec=skia.PictureRecorder(); cv=rec.beginRecording(skia.Rect.MakeLTRB(-500,-650,1600,2600))
            painter(cv)
            assert rec.finishRecordingAsPicture() is not None, name
        tested.add((kind,mood))
    for c in sc['cast']:
        if c['type'] not in ('camel','cat','dino'):
            assert make(c['type'],pose=c['pose'],expr=c['expr'],face=c.get('face',.3),dir=c.get('dir',1))
assert text_width('لو صار؟',100)>0
for path in P.rglob('*'):
    assert path.suffix.lower() not in ('.mp4','.mov','.webm'),path

report=dict(state='READY_FOR_RENDER_NOT_STARTED',video=dict(width=1080,height=1920,fps=30,planned_seconds=plan['duration'],frames=math.ceil(plan['duration']*30)),audio=wav,original_audio_sha256=hashlib.sha256((P/'original-voice.mp3').read_bytes()).hexdigest(),scenes=len(plan['scenes']),framing_beats=sum(len(s['beats']) for s in plan['scenes']),caption_chunks=len(plan['captions']),timings_method='Maven Toon offline speech-run/silence alignment; estimated word timings; no ASR confirmation',scenery_programs_checked=len(tested),no_render_job_started=True,rendered_frames=0,video_files=0,music='None; owner has not supplied a music track')
(P/'pre-render-report.json').write_text(json.dumps(report,indent=2,ensure_ascii=False),encoding='utf-8')
with (P/'scene-timeline.csv').open('w',encoding='utf-8-sig',newline='') as f:
    writer=csv.writer(f);writer.writerow(['Scene','Start (s)','End (s)','Duration (s)','Environment','Lighting','Script opening'])
    for sc,source in zip(plan['scenes'],story['scenes']):
        w=source['start_word'];writer.writerow([sc['id'],sc['t0'],sc['t1'],round(sc['t1']-sc['t0'],3),source['set_args']['kind'],sc['mood'],' '.join(x['w'] for x in words[w:w+5])])
print(json.dumps(report,indent=2,ensure_ascii=False))
