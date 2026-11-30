"""Synthesise a punchy loopable soundtrack synced to a reel's cues.json.
Usage: python3 soundtrack.py cues.json out.wav
All events wrap around the loop length so the audio loops seamlessly with the video."""
import json, sys, wave
import numpy as np

SR = 48000
cues = json.load(open(sys.argv[1]))
T = cues['total']; N = int(round(T * SR))
L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(7)
BEAT = 0.5  # 120 BPM

def add(sig, t, pan=0.0, gain=1.0):
    i0 = int(round(t * SR)) % N
    idx = (np.arange(len(sig)) + i0) % N
    np.add.at(L, idx, sig * gain * np.sqrt(0.5 * (1 - pan)) * 1.414)
    np.add.at(R, idx, sig * gain * np.sqrt(0.5 * (1 + pan)) * 1.414)

def env(n, a, d):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)

def onepole_lp(x, cut):  # cut: array or scalar of cutoff Hz
    cut = np.broadcast_to(np.asarray(cut, float), x.shape)
    a = 1 - np.exp(-2 * np.pi * cut / SR)
    y = np.empty_like(x); s = 0.0
    for i in range(len(x)):
        s += a[i] * (x[i] - s); y[i] = s
    return y

def kick():
    n = int(0.45 * SR); t = np.arange(n) / SR
    f = 45 + 110 * np.exp(-t * 28)
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * np.exp(-t * 7)
    click = rng.standard_normal(n) * np.exp(-t * 400) * 0.3
    return np.tanh((body + click) * 1.6)

def hat(open_=False):
    n = int((0.18 if open_ else 0.05) * SR)
    x = rng.standard_normal(n)
    x = x - onepole_lp(x, 7000)
    return x * env(n, 0.001, 0.06 if open_ else 0.012)

def clap():
    n = int(0.25 * SR); x = rng.standard_normal(n)
    x = onepole_lp(x, 3500) - onepole_lp(x, 900)
    e = np.zeros(n)
    for k in range(3): e += env(n, 0.001, 0.008) * (np.arange(n) >= int(k * 0.011 * SR))
    return x * (e + env(n, 0.001, 0.07)) * 2.5

def whoosh(pre=0.38, post=0.22):
    n = int((pre + post) * SR); t = np.arange(n) / SR
    x = rng.standard_normal(n)
    shape = np.where(t < pre, (t / pre) ** 2.5, np.exp(-(t - pre) * 14))
    cut = 300 + 9000 * shape
    y = onepole_lp(x, cut) - onepole_lp(x, cut * 0.25)
    return y * shape * 1.6

def impact():
    n = int(1.6 * SR); t = np.arange(n) / SR
    boom = np.sin(2 * np.pi * np.cumsum(38 + 60 * np.exp(-t * 9)) / SR) * np.exp(-t * 2.2)
    crack = rng.standard_normal(n); crack = (crack - onepole_lp(crack, 1500)) * np.exp(-t * 18) * 0.6
    tail = onepole_lp(rng.standard_normal(n), 2500) * np.exp(-t * 2.5) * 0.25
    return np.tanh((boom * 1.3 + crack + tail) * 1.4)

def riser(d=0.7):
    n = int(d * SR); t = np.arange(n) / SR
    x = rng.standard_normal(n); shape = (t / d) ** 3
    y = onepole_lp(x, 400 + 7000 * shape)
    tone = np.sin(2 * np.pi * np.cumsum(200 + 900 * shape) / SR) * 0.15
    return (y + tone) * shape

K, HC, HO, CL = kick(), hat(), hat(True), clap()
ROOTS = [55.0, 43.65, 65.41, 49.0]  # A F C G
CHORDS = [[220, 261.6, 329.6], [174.6, 220, 261.6], [196, 261.6, 329.6], [196, 246.9, 293.7]]
beats = int(round(T / BEAT))
for b in range(beats):
    t = b * BEAT
    add(K, t, 0, 0.95)
    if b % 2 == 1: add(CL, t, 0.05, 0.35)
    add(HC, t + BEAT / 2, 0.35 if b % 2 else -0.35, 0.22)
    if b % 4 == 3: add(HO, t + BEAT / 2, 0.2, 0.18)
    add(HC, t + BEAT * 0.75, -0.2, 0.08)

# offbeat sub bass + pad per bar
bar = 4 * BEAT
for k in range(int(np.ceil(T / bar))):
    root = ROOTS[k % 4]; chord = CHORDS[k % 4]
    for e8 in range(8):
        if e8 % 2 == 0: continue
        n = int(0.22 * SR); tt = np.arange(n) / SR
        s = np.sin(2 * np.pi * root * tt) + 0.35 * np.sin(2 * np.pi * root * 2 * tt)
        add(np.tanh(s * 1.5) * env(n, 0.004, 0.09), k * bar + e8 * BEAT / 2, 0, 0.42)
    n = int(bar * SR); tt = np.arange(n) / SR
    pad = sum(np.sin(2 * np.pi * f * tt * (1 + d)) for f in chord for d in (-0.003, 0.003))
    pe = np.minimum(1, tt / 0.3) * np.minimum(1, (bar - tt) / 0.3)
    add(pad * pe * (0.75 + 0.25 * np.sin(2 * np.pi * 4 * tt)), k * bar, -0.3, 0.03)
    add(pad * pe * (0.75 + 0.25 * np.cos(2 * np.pi * 4 * tt)), k * bar, 0.3, 0.03)

W = whoosh()
for tr in cues['transitions']:
    add(W, tr['t'] - 0.38, 0.4 if tr['type'] in ('whip',) else 0, 0.55)
W0 = whoosh()
add(W0, T - 0.38, 0, 0.55)  # loop-point transition
IMP, RIS = impact(), riser()
for s in cues['snaps']:
    add(RIS, s - 0.7, 0, 0.5)
    add(IMP, s, 0, 0.9)
for s in cues['spheres']:
    add(riser(0.5), s - 0.5, 0, 0.25)

mix = np.stack([L, R], 1)
mix = np.tanh(mix * 1.1)
mix /= np.max(np.abs(mix)) / 0.7
pcm = (mix * 32767).astype('<i2')
with wave.open(sys.argv[2], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('wrote', sys.argv[2], f'{T:.2f}s')
