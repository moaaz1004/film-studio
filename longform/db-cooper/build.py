#!/usr/bin/env python3
"""Long-form English documentary builder: script.json + images + voices -> chapter mp4s."""
import json, os, subprocess, sys, wave, struct, math

ROOT = os.path.dirname(os.path.abspath(__file__))
SR = 48000
W, H, FPS = 1920, 1080, 30
GAP = 0.55          # silence after each narration line
CARD = 4.5          # chapter title card duration
LEAD = 1.2          # silence before first line

def sh(cmd, **kw):
    r = subprocess.run(cmd, shell=isinstance(cmd, str), capture_output=True, text=True, **kw)
    if r.returncode != 0:
        sys.stderr.write("CMD FAILED: %s\n%s\n%s\n" % (cmd if isinstance(cmd,str) else " ".join(cmd), r.stdout[-3000:], r.stderr[-3000:]))
        raise SystemExit(1)
    return r.stdout

def dur(path):
    return float(sh(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",path]).strip())

def load():
    S = json.load(open(f"{ROOT}/script.json"))
    idx = 0
    for ci, ch in enumerate(S["chapters"]):
        t = CARD
        for b in ch["beats"]:
            b["_i"] = idx; b["_mp3"] = f"{ROOT}/voices/line{idx:03d}.mp3"
            b["_wav"] = f"{ROOT}/build/line{idx:03d}.wav"
            b["_img"] = f"{ROOT}/images/{b['img']}.jpg"
            if not os.path.exists(b["_img"]):
                b["_img"] = f"{ROOT}/images/{b.get('fallback','_fallback')}.jpg"
            b["_dur"] = dur(b["_mp3"]) + GAP
            b["_start"] = t
            t += b["_dur"]
        ch["_dur"] = t + 0.4
    return S

def prep_audio(S, only=None):
    os.makedirs(f"{ROOT}/build", exist_ok=True)
    for ch in S["chapters"]:
        if only and ch['id']!=only: continue
        for b in ch["beats"]:
            if not os.path.exists(b["_wav"]):
                sh(["ffmpeg","-y","-v","error","-i",b["_mp3"],"-ar",str(SR),"-ac","2",
                    "-af","highpass=f=70,acompressor=threshold=-18dB:ratio=3:attack=8:release=180,loudnorm=I=-16:TP=-1.5:LRA=11",
                    b["_wav"]])
        out = f"{ROOT}/build/{ch['id']}.wav"
        total = ch["_dur"] + 1.0
        n = int(total*SR)
        buf = bytearray(n*4)
        for b in ch["beats"]:
            w = wave.open(b["_wav"]); data = w.readframes(w.getnframes()); w.close()
            off = int(b["_start"]*SR)*4
            buf[off:off+len(data)] = data
        w = wave.open(out,"wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(bytes(buf)); w.close()
    return

def ass_time(t):
    h=int(t//3600); m=int((t%3600)//60); s=t%60
    return "%d:%02d:%05.2f" % (h,m,s)

def chunks(words, size=7):
    out=[]; cur=[]
    for w in words:
        cur.append(w)
        if len(cur)>=size or (cur and cur[-1].get("brk")):
            out.append(cur); cur=[]
    if cur: out.append(cur)
    return out

def build_subs(S, ch):
    lines=["[Script Info]","ScriptType: v4.00+","PlayResX: 1920","PlayResY: 1080","WrapStyle: 2","",
           "[V4+ Styles]",
           "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
           "Style: Cap,DejaVu Sans,40,&H00FFFFFF,&H00FFFFFF,&H00101010,&H96000000,-1,0,0,0,100,100,0.6,0,1,3,0,2,140,140,64,1",
           "Style: Title,DejaVu Sans,86,&H00F0F0F0,&H00F0F0F0,&H00101010,&H96000000,-1,0,0,0,100,100,4,0,1,2,0,5,100,100,100,1",
           "","[Events]","Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text"]
    lines.append("Dialogue: 0,%s,%s,Title,,0,0,0,,{\\fad(600,600)}%s" % (ass_time(0.4), ass_time(CARD-0.4), ch["title"]))
    for b in ch["beats"]:
        wj = f"{ROOT}/voices/w/{b['_i']:03d}.json"
        words = json.load(open(wj)) if os.path.exists(wj) else []
        text = b["t"].replace("\n"," ")
        if words:
            toks = [{"w":w["w"],"t":b["_start"]+w["t"],"d":w["d"]} for w in words]
            for t in toks:
                t["brk"] = t["w"].endswith((".","!","?",":",";"))
        else:
            parts = text.split(); total=len(parts)
            d = b["_dur"]-GAP
            toks=[{"w":p,"t":b["_start"]+d*i/total,"d":d/total,"brk":p.endswith((".","!","?",":",";"))} for i,p in enumerate(parts)]
        for c in chunks(toks):
            st = c[0]["t"]; en = c[-1]["t"] + max(c[-1]["d"],0.28)
            txt = " ".join(x["w"] for x in c).replace("{","").replace("}","")
            lines.append("Dialogue: 0,%s,%s,Cap,,0,0,0,,{\\fad(120,120)}%s" % (ass_time(st), ass_time(en), txt))
    p = f"{ROOT}/build/{ch['id']}.ass"
    open(p,"w",encoding="utf-8").write("\n".join(lines)+"\n")
    return p

def kb_expr(mode, frames):
    if mode=="in":  return "z='1+0.09*on/%d':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'" % frames
    if mode=="out": return "z='1.09-0.09*on/%d':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'" % frames
    if mode=="left":return "z='1.08':x='(iw-iw/zoom)*(1-on/%d)':y='ih/2-(ih/zoom/2)'" % frames
    if mode=="right":return "z='1.08':x='(iw-iw/zoom)*(on/%d)':y='ih/2-(ih/zoom/2)'" % frames
    return "z='1.06':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'"

def render_chapter(S, ch, out, scale=1):
    w,h = int(W/scale), int(H/scale)
    inputs=[]; filters=[]; labels=[]
    # title card
    inputs += ["-f","lavfi","-i","color=c=0x08080a:s=%dx%d:d=%.2f:r=%d" % (w,h,CARD,FPS)]
    filters.append("[0:v]drawtext=text='%s':fontcolor=0xE8E8E8:fontsize=%d:x=(w-text_w)/2:y=(h-text_h)/2:alpha='min(1,t/0.8)'[v0]" % (ch["title"].replace(":","\\:"), int(78/scale)))
    labels.append("[v0]")
    i=1
    for b in ch["beats"]:
        frames=max(2,int(round(b["_dur"]*FPS)))
        inputs += ["-loop","1","-t","%.3f" % b["_dur"],"-i",b["_img"]]
        filters.append("[%d:v]scale=%d:%d:force_original_aspect_ratio=increase,crop=%d:%d,zoompan=%s:d=%d:s=%dx%d:fps=%d,setsar=1,eq=contrast=1.06:saturation=0.72:brightness=-0.02,vignette=PI/4,format=yuv420p[v%d]"
                       % (i, int(w*1.35), int(h*1.35), int(w*1.35), int(h*1.35), kb_expr(b.get("kb","in"),frames), frames, w, h, FPS, i))
        labels.append("[v%d]"%i); i+=1
    fc = ";".join(filters) + ";" + "".join(labels) + "concat=n=%d:v=1:a=0[vc]" % len(labels)
    fc += ";[vc]ass=%s[vout]" % ass_name(out)
    cmd = ["ffmpeg","-y","-v","error"] + inputs + ["-i", f"{ROOT}/build/{ch['id']}.wav",
           "-filter_complex", fc, "-map","[vout]","-map","%d:a" % i,
           "-c:v","libx264","-preset","veryfast","-crf","19","-pix_fmt","yuv420p","-r",str(FPS),
           "-c:a","aac","-b:a","192k","-shortest","-movflags","+faststart", out]
    sh(cmd)
    return out

def ass_name(out):
    return f"{ROOT}/build/{os.path.basename(out).replace('.mp4','')}.ass"

if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv)>1 else "plan"
    if cmd == "ids":
        S0 = json.load(open(f"{ROOT}/script.json"))
        print(json.dumps([c["id"] for c in S0["chapters"]]))
        raise SystemExit(0)
    S = load()
    if cmd == "ids":
        print(json.dumps([c["id"] for c in S["chapters"]]))
    elif cmd == "plan":
        for ch in S["chapters"]:
            print(ch["id"], round(ch["_dur"],1), len(ch["beats"]), "beats")
        print("TOTAL", round(sum(c["_dur"] for c in S["chapters"])/60,2), "min")
    elif cmd == "prep":
        prep_audio(S)
        for ch in S["chapters"]: build_subs(S, ch)
        print("audio+subs ready")
    elif cmd == "chapter":
        want = sys.argv[2]
        scale = float(sys.argv[3]) if len(sys.argv)>3 else 1
        for ch in S["chapters"]:
            if ch["id"] == want:
                prep_audio(S, only=ch["id"])
                build_subs(S, ch)
                out = f"{ROOT}/build/{ch['id']}.mp4"
                render_chapter(S, ch, out, scale)
                print("rendered", out, round(dur(out),2), "s")
