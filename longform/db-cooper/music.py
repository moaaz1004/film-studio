#!/usr/bin/env python3
"""Procedural dark-ambient bed: low drone + slow swells + sparse low hits. Usage: music.py OUT.wav SECONDS"""
import sys, wave, numpy as np
out, secs = sys.argv[1], float(sys.argv[2])
SR=48000; n=int(secs*SR); t=np.arange(n)/SR
rng=np.random.default_rng(7)
def osc(f, det=0.0): return np.sin(2*np.pi*(f+det)*t)
base = 0.55*osc(55.0)+0.30*osc(55.0,0.13)+0.18*osc(110.0,-0.21)+0.10*osc(82.5,0.07)
lfo = 0.55+0.45*np.sin(2*np.pi*0.021*t+0.7)
pad = base*lfo
# airy filtered noise
noise = rng.normal(0,1,n)
k=int(SR/900)  # ~900Hz one-pole
air = np.zeros(n); a=0.0
for i in range(0,n,1):
    pass
air = np.convolve(noise, np.ones(k)/k, mode='same')*0.05
air *= (0.5+0.5*np.sin(2*np.pi*0.013*t))
sig = pad + air
# sparse low hits every ~40s
for start in np.arange(12, secs-6, 37.0):
    i0=int(start*SR); L=int(2.6*SR); tt=np.arange(L)/SR
    env=np.exp(-tt*2.2)
    hit=0.5*np.sin(2*np.pi*43*tt)*env
    sig[i0:i0+L]+=hit[:len(sig[i0:i0+L])]
# gentle fade in/out
f=int(3*SR)
sig[:f]*=np.linspace(0,1,f); sig[-f:]*=np.linspace(1,0,f)
sig/=max(1e-9,np.max(np.abs(sig))); sig*=0.5
pcm=(sig*32767).astype('<i2')
st=np.repeat(pcm[:,None],2,axis=1).tobytes()
w=wave.open(out,'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(st); w.close()
print("music", out, round(secs,1))
