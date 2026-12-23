"""Muzik & bunyi WAU BULAN — disintesis sepenuhnya dengan numpy (tiada sampel, tiada isu hak cipta).
96 BPM, 17 bar, D major. Setiap kejadian visual ada pasangan bunyinya."""
import numpy as np, wave, os
SR, BPM = 44100, 96; B = 60 / BPM; BAR = 4 * B; DUR = 42.5; N = int(DUR * SR); TAIL = 3 * SR
rs = np.random.default_rng(7)
dry = np.zeros((2, N + TAIL)); wet = np.zeros((2, N + TAIL))
NOTE = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}
f = lambda n: 440 * 2 ** ((NOTE[n[:-1]] + 12 * (int(n[-1]) + 1) - 69) / 12)
tt = lambda d: np.arange(int(d * SR)) / SR

def put(x, t, g=1.0, pan=0.0, rev=.25):
    i = int(t * SR)
    if i < 0: x = x[-i:]; i = 0
    x = x[:max(0, dry.shape[1] - i)]; a = (pan + 1) * np.pi / 4
    for ch, k in enumerate((np.cos(a), np.sin(a))):
        dry[ch, i:i + len(x)] += x * g * k; wet[ch, i:i + len(x)] += x * g * k * rev

def band(n, lo, hi, soft=.35):
    X = np.fft.rfft(rs.standard_normal(n)); fr = np.maximum(np.fft.rfftfreq(n, 1 / SR), 1)
    X *= np.exp(-.5 * (np.maximum(0, np.log2(lo / fr)) / soft) ** 2) * np.exp(-.5 * (np.maximum(0, np.log2(fr / hi)) / soft) ** 2)
    x = np.fft.irfft(X, n); return x / (np.std(x) + 1e-9)

def env(n, a, r):
    e = np.ones(n); A = max(1, int(a * SR)); R = max(1, int(r * SR))
    e[:A] = np.sin(np.linspace(0, np.pi / 2, A)) [:n]; e[-R:] *= np.cos(np.linspace(0, np.pi / 2, R))[-n:]; return e

# ---------- alat muzik
def gambus(fr, d=1.8, br=1.0):                       # petikan ala gambus
    t = tt(d); x = np.zeros_like(t)
    for n in range(1, 18):
        if fr * n > 15000: break
        for dt in (-.0009, .0009): x += np.sin(2 * np.pi * fr * n * (1 + dt) * np.sqrt(1 + 1.2e-4 * n * n) * t) * np.sin(n * np.pi * .19) / n ** (1.25 / br) * np.exp(-t * (1.7 + .42 * n ** 1.25))
    x[:900] += band(900, 1500, 5000) * np.linspace(1, 0, 900) ** 2 * .16; x[:60] *= np.linspace(0, 1, 60)
    return x * .5 * env(len(t), .001, .08)

def saron(fr, d=2.6):                                # bilah logam lembut
    t = tt(d); x = 0
    for r, a, k in ((1, 1, 1.5), (1.003, .6, 1.4), (2.76, .34, 3.6), (5.4, .16, 7), (8.93, .06, 12)): x = x + a * np.sin(2 * np.pi * fr * r * t) * np.exp(-t * k)
    return x * .4 * env(len(t), .002, .1)

def gong(fr=73.4, d=5.5):
    t = tt(d); x = 0
    for r, a, k in ((1, 1, .55), (1.008, .7, .6), (1.51, .4, .9), (2.02, .35, 1.1), (2.74, .2, 1.8), (3.41, .14, 2.6), (4.8, .08, 4)): x = x + a * np.sin(2 * np.pi * fr * r * t + .6 * np.exp(-t * 5)) * np.exp(-t * k)
    return x * .5 * env(len(t), .012, .6)

def suling(fr, d, vib=1.0, scoop=.5, bend=0.0, soft=.05):
    t = tt(d + .12); n = len(t); v = np.clip((t - .22) / .35, 0, 1)
    semi = -scoop * np.exp(-t / .035) + .16 * vib * v * np.sin(2 * np.pi * 5.3 * t) + bend * np.clip((t - d * .35) / (d * .65), 0, 1) ** 1.5
    ph = 2 * np.pi * np.cumsum(fr * 2 ** (semi / 12)) / SR
    x = np.sin(ph) + .28 * np.sin(2 * ph + .4) + .11 * np.sin(3 * ph) + .04 * np.sin(4 * ph)
    e = env(n, soft, .13) * (.86 + .14 * v * np.sin(2 * np.pi * 5.3 * t + 1)); br = band(n, fr * 1.6, fr * 5)
    return (x * .48 + br * (.036 + .09 * np.exp(-t / .05))) * e

def strings(notes, d, a=.6, r=.8, bright=1.0, trem=0):
    t = tt(d + r); out = np.zeros((2, len(t)))
    for q in notes:
        fr = f(q)
        for j, dt in enumerate((-.0042, -.0015, .0012, .0046)):
            p0 = rs.random() * 6.28; vb = .0016 * np.sin(2 * np.pi * (4.7 + .3 * j) * t + p0); ph = 2 * np.pi * np.cumsum(fr * (1 + dt + vb)) / SR; x = 0
            for n in range(1, 13):
                if fr * n > 9000: break
                x = x + np.sin(n * ph + p0 * n) / n * np.exp(-((n - 1) * fr / (1500 * bright)) ** 1.2)
            out[j % 2] += x; out[1 - j % 2] += x * .35
    e = env(len(t), a, r)
    if trem: e = e * (1 - trem * .5 * (1 + np.cos(2 * np.pi * (4 / B) * t)))
    return out * e * .03

def put2(x, t, g=1.0, rev=.35):
    i = int(t * SR); x = x[:, :dry.shape[1] - i]; dry[:, i:i + x.shape[1]] += x * g; wet[:, i:i + x.shape[1]] += x * g * rev

def bass(fr, d):
    t = tt(d); return (np.sin(2 * np.pi * fr * t) + .35 * np.sin(4 * np.pi * fr * t) + .1 * np.sin(6 * np.pi * fr * t)) * env(len(t), .015, .18) * np.exp(-t * .7) * .4

def bum(g=1):
    t = tt(.42); return (np.sin(2 * np.pi * (92 * t + 3.4 * (1 - np.exp(-t * 26)))) * np.exp(-t * 11) + band(len(t), 200, 900) * np.exp(-t * 70) * .16) * .8
def pak():
    t = tt(.16); return (np.sin(2 * np.pi * 410 * t) * np.exp(-t * 48) * .5 + band(len(t), 900, 4200) * np.exp(-t * 46) * .3) * .7
def shk(): t = tt(.07); return band(len(t), 5000, 11000) * np.exp(-t * 60) * np.minimum(1, t / .006) * .16

T = lambda bar, beat=0: bar * BAR + beat * B
def mel(bar, seq, fn, g, pan=0, rev=.4):
    for b, n, d in seq: put(fn(f(n), d * B), T(bar, b), g, pan, rev)

# ---------- harmoni
CH = {0: ['D3', 'A3', 'E4', 'F#4'], 1: ['D3', 'B3', 'E4', 'G4'], 2: ['D3', 'A3', 'D4', 'F#4'], 3: ['B2', 'A3', 'D4', 'F#4'], 4: ['G2', 'B3', 'D4', 'G4'], 8: ['G2', 'D3', 'B3', 'D4', 'G4', 'B4'], 9: ['A2', 'E3', 'A3', 'C#4', 'E4', 'A4'], 11: ['G2', 'D3', 'F#4', 'B4'], 12: ['A2', 'E3', 'A3', 'E4', 'B4'], 15: ['D3', 'A3', 'D4', 'F#4', 'A4'], 16: ['D3', 'A3', 'E4', 'F#4', 'D5']}
G = {0: .8, 1: .85, 2: .6, 3: .6, 4: .95, 8: 1.35, 9: 1.45, 11: .85, 12: 1.0, 15: 1.35, 16: 1.1}
for b, c in CH.items(): put2(strings(c, BAR, a=.9 if b in (0, 11) else .28, r=1.6 if b == 16 else .6, bright=1.5 if b in (8, 9, 15) else 1), T(b), G[b])
put2(strings(['E3', 'G3', 'B3', 'D4'], 2 * B), T(5), .9); put2(strings(['A2', 'G3', 'C#4', 'E4'], 2 * B), T(5, 2), .95)
x = strings(['A#2', 'E3', 'G3', 'C#4', 'E4'], BAR, a=1.3, r=.03, bright=1.9, trem=.6) * np.linspace(.7, 1.5, int((BAR + .03) * SR)); put2(x, T(6), 2.6, .2)
put2(strings(['B2', 'F#3', 'C#4'], BAR, a=.8, r=1.4, bright=.6), T(10), .7); put2(strings(['F#5', 'A5'], BAR, a=1.2, r=1.2, bright=1.4), T(10), .22)
put2(strings(['B2', 'F#3', 'D4'], BAR, a=.6, r=.9, bright=.5), T(13), .6); put2(strings(['G2', 'D3', 'B3', 'D4'], 2 * B, a=.5), T(14), .9); put2(strings(['A2', 'E3', 'C#4', 'E4'], 2 * B, a=.25), T(14, 2), 1.05)

# bass & petikan gambus berulang
for b, r in ((2, 'D2'), (3, 'B1'), (4, 'G1'), (8, 'G1'), (9, 'A1'), (15, 'D2')):
    for q, d in ((0, 1.4), (1.5, .5), (2, 1.4), (3.5, .5)): put(bass(f(r) * (2 if r[-1] == '1' and b < 5 else 1), d * B), T(b, q), .62 if b < 5 else .8, 0, .06)
for q, r in ((0, 'E2'), (2, 'A1')): put(bass(f(r), 1.8 * B), T(5, q), .6, 0, .06)
put(bass(f('D2'), 4), T(16), .7, 0, .1)
ARP = {0: 'D3 A3 E4 F#4 A4 F#4 E4 A3', 1: 'D3 B3 E4 G4 B4 G4 E4 B3', 2: 'D3 A3 D4 F#4 A4 F#4 D4 A3', 3: 'B2 F#3 B3 D4 F#4 D4 B3 F#3', 4: 'G2 D3 G3 B3 D4 B3 G3 D3', 5: 'E3 B3 E4 G4 A2 E3 C#4 E4', 8: 'G2 D3 B3 D4 G4 D4 B3 D3', 9: 'A2 E3 C#4 E4 A4 E4 C#4 E3', 15: 'D3 A3 D4 F#4 A4 F#4 D4 A3'}
for b, s in ARP.items():
    for i, n in enumerate(s.split()):
        put(gambus(f(n), 1.7), T(b, i / 2) + rs.uniform(0, .007), (.36 if b < 2 else .42) * (1.15 if i % 4 == 0 else .88), -.35 + .1 * (i % 3), .28)
        if b in (2, 3, 4, 8, 9, 15) and i % 2: put(gambus(f(n) * 2, .8), T(b, i / 2 + .25), .17, .4, .3)

# ---------- melodi suling (tema asal)
mel(0, [(2, 'A4', .5), (2.5, 'B4', .5), (3, 'D5', 1)], suling, .30, .15); mel(1, [(0, 'E5', 1.5), (1.5, 'D5', .5), (2, 'B4', 2)], suling, .30, .15)
A1 = [(0, 'A4', .75), (.75, 'B4', .25), (1, 'D5', 1), (2, 'F#5', .75), (2.75, 'E5', .25), (3, 'D5', 1)]; A2 = [(0, 'B4', .75), (.75, 'D5', .25), (1, 'E5', 1), (2, 'D5', .5), (2.5, 'B4', .5), (3, 'A4', 1)]; A3 = [(0, 'B4', .5), (.5, 'D5', .5), (1, 'E5', 1), (2, 'G5', .75), (2.75, 'F#5', .25), (3, 'E5', 1)]
mel(2, A1, suling, .42, .12); mel(3, A2, suling, .42, .12); mel(4, A3, suling, .44, .12); mel(5, [(0, 'G5', .75), (.75, 'F#5', .25), (1, 'E5', 1), (2, 'C#5', 1), (3, 'E5', .9)], suling, .40, .12)
put(suling(f('B4'), 1.6, 1.4, .8, -2.0, .22), T(7, 1), .34, .1, .9)                         # keluhan selepas tali putus
up = lambda s: [(b, n[:-1] + str(int(n[-1]) + 1), d) for b, n, d in s]
for s, b in ((A3, 8), ([(0, 'A5', 1.5), (1.5, 'F#5', .5), (2, 'E5', 1), (3, 'A5', 1)], 9)):
    mel(b, s, suling, .46, .1)
    for q, n, d in s: put2(strings([n], d * B, a=.05, r=.25, bright=2.0), T(b, q), 1.9, .4)
mel(13, [(0, 'F#4', 1), (1, 'E4', .5), (1.5, 'D4', 1), (2.5, 'B3', 1.5)], lambda fr, d: gambus(fr, d + 1.2, .9), .55, -.1, .5)
mel(14, [(0, 'A4', .75), (.75, 'B4', .25), (1, 'D5', 1), (2, 'E5', 1.9)], suling, .38, .1, .55)
S15 = [(0, 'F#5', .75), (.75, 'E5', .25), (1, 'D5', 1), (2, 'F#5', .5), (2.5, 'G5', .5), (3, 'A5', 1)]; mel(15, S15, suling, .46, .1, .5)
for q, n, d in S15: put2(strings([n], d * B, a=.05, r=.25, bright=1.7), T(15, q), 1.4, .4)
mel(16, [(0, 'D5', 2.6)], suling, .36, .1, .6)

# ---------- saron / kilauan
mel(0, [(0.4, 'D5', 2), (1.2, 'A5', 2), (1.9, 'E6', 2)], lambda fr, d: saron(fr), .2, .3, .7)
for q, n in enumerate('F#5 C#6 B5 F#6'.split()): put(saron(f(n)), T(10, q), .2, .3 - .2 * q, .9)
for q, n in enumerate('G5 B5 D6 F#6 B5 D6 F#6 A6'.split()): put(saron(f(n)), T(11, q / 2), .15 + .012 * q, -.4 + .1 * q, .8)
PEN = ['D6', 'E6', 'F#6', 'A6', 'B6', 'D7', 'E7', 'F#7']
for i in range(150):                                   # serpihan kertas berterbangan
    t = 28.2 + 2.7 * rs.beta(2.2, 2.0); put(saron(f(PEN[rs.integers(0, 8)]) * (1 + rs.normal() * .002), .7), t, .034 * rs.uniform(.4, 1), rs.uniform(-.9, .9), .9)
for i in range(16): put(saron(f((['A5', 'B5', 'D6', 'E6', 'F#6', 'A6', 'B6', 'D7'])[(i * 3) % 8]), 1.4), 29.95 + i * B / 6, .10, -.7 + 1.4 * i / 15, .8)  # bintang menyala
for i, n in enumerate('D4 A4 D5 E5 F#5 A5 B5 D6 E6 F#6 A6 D7'.split()): put(saron(f(n), 1.6), 36.62 + .88 * (i / 12) ** .85, .11 + .004 * i, -.6 + 1.0 * i / 11, .8)  # tali cahaya
for i, n in enumerate('F#6 A6 D7 A6'.split()): put(saron(f(n), 2), 38.125 + i * B / 2, .13, .2, .8)
for i, n in enumerate('D5 A5 E6 F#6 D7'.split()): put(saron(f(n), 3), T(16, i * .5), .15, -.3 + .15 * i, .9)
for b, g in ((0, .32), (4, .42), (8, .85), (11, .6), (15, .85), (16, .8)): put(gong(), T(b), g, 0, .4)

# ---------- kompang
P = 'B..pB.p.B..pB.pp'
for b in (2, 3, 4, 5, 8, 9, 15):
    for i, ch in enumerate(P):
        if b == 5 and i >= 8: break
        g = (.8 if b in (8, 9) else .55) * rs.uniform(.88, 1.06); t = T(b, i / 4) + rs.uniform(0, .005)
        if ch == 'B': put(bum(), t, g, -.08, .12)
        if ch == 'p': put(pak(), t, g * .75, .22, .18)
        put(shk(), t, (.5 if i % 4 == 2 else .28) * g * 1.3, -.4, .05)
for i in range(32):                                    # tegang: gulungan sebelum tali putus
    k = i / 32; put(bum() if i % 4 == 0 else pak(), T(6) + k * BAR, .12 + .62 * k ** 1.7, .15 * (-1) ** i, .15)

# ---------- kesan bunyi
w = tt(DUR + 1); n = len(w); wl, wr = band(n, 180, 700, .7), band(n, 180, 700, .7); hi = band(n, 900, 2600, .6)
kx = [0, 2, 5, 8, 10, 12, 13.7, 15, 17.4, 17.6, 19, 19.9, 21, 24, 24.8, 26, 28, 32, 34, 42.5, 43.5]; ky = [.4, .3, .3, .45, .9, .9, .8, 1.0, 1.7, .9, .8, 1.5, 1.1, 1.2, .6, .3, .16, .14, .12, .1, 0]
g = np.interp(w, kx, ky) * (.75 + .25 * np.sin(w * 1.9) * np.sin(w * .73 + 1))
put2(np.stack([wl * g + .35 * hi * g ** 2, wr * g + .3 * np.roll(hi, 900) * g ** 2]) * .032, 0, 1, .1)
for i in range(int(5 / (B / 2))): x = tt(.12); put(band(len(x), 300, 2400) * np.exp(-x * 38) * .11 + np.sin(2 * np.pi * 85 * x) * np.exp(-x * 40) * .22, 5 + i * B / 2, .9, .1 * (-1) ** i + .1, .06)  # tapak kaki
x = tt(3.9); hum = sum(np.sin(2 * np.pi * np.cumsum(116 * k * (1 + .035 * np.sin(x * 2.6) + .012 * np.sin(x * 11))) / SR) / k ** .8 for k in range(1, 9)) * (.6 + .4 * np.sin(2 * np.pi * 17 * x) * np.sin(x * 1.7)); put(hum * env(len(x), .7, .5), 9.95, .034, 0, .3)  # dengung busur wau
x = tt(2.4); cr = np.sin(2 * np.pi * np.cumsum(np.interp(x, [0, 2.4], [150, 410]) * (1 + .02 * band(len(x), 3, 14))) / SR) * np.clip(band(len(x), 8, 30), 0, 2) * np.linspace(0, 1, len(x)) ** 2; put(cr, 15.05, .13, .2, .2)  # tali menegang
x = tt(.5); put(band(len(x), 1200, 9000) * np.exp(-x * 70) * .5 + np.sin(2 * np.pi * np.cumsum(900 * np.exp(-x * 9) + 140) / SR) * np.exp(-x * 9) * .6, 17.5, 1.15, .2, .55)  # PUTUS
def whoosh(t, d, g):
    x = tt(d); e = np.sin(np.pi * np.clip(x / d, 0, 1) ** .8) ** 2; put2(np.stack([band(len(x), 300, 1300), band(len(x), 300, 1300)]) * e * .13 + np.stack([band(len(x), 1500, 6000), band(len(x), 1500, 6000)]) * e ** 3 * .05, t, g, .3)
whoosh(19.35, 1.25, 1.5); whoosh(23.4, 1.6, 1.15); whoosh(1.7, 3.0, .35); whoosh(31.5, 2.8, .35)
x = tt(.62); put(band(len(x), 2500, 9000) * (x / .62) ** 3 * .16, 27.5 - .62, .8, 0, .5)
for t0 in np.arange(32.2, 42.3, .82):                   # cengkerik
    for v, (fr, pn) in enumerate(((4150, -.6), (4620, .65))):
        for k in range(4): x = tt(.045); put(np.sin(2 * np.pi * fr * x) * np.sin(np.pi * x / .045) ** 2, t0 + v * .37 + k * .062, .017 * min(1, (t0 - 31.6) / 2), pn, .3)

# ---------- gema, induk
L = int(2.8 * SR); tr = np.arange(L) / SR; M = 1 << int(np.ceil(np.log2(N + TAIL + L))); out = dry.copy()
for ch in range(2):
    ir = band(L, 250, 5200, .8) * np.exp(-tr * 2.5) * np.minimum(1, tr / .012); ir /= np.sqrt(np.sum(ir ** 2)); out[ch] += np.fft.irfft(np.fft.rfft(wet[ch], M) * np.fft.rfft(ir, M), M)[:out.shape[1]] * 1.0
out = out[:, :N]; duck = np.interp(np.arange(N) / SR, [0, 41.5, 42.45, 42.5], [1, 1, 0, 0]); out *= duck
out *= .17 / np.sqrt(np.mean(out ** 2)); out = np.tanh(out * .9) / .9; out *= min(1, .87 / np.max(np.abs(out)))
os.makedirs(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'audio'), exist_ok=True)
with wave.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'audio/wau-bulan.wav'), 'wb') as wf:
    wf.setnchannels(2); wf.setsampwidth(2); wf.setframerate(SR); wf.writeframes((out.T * 32767).astype('<i2').tobytes())
print('audio siap', out.shape[1] / SR, 's')
