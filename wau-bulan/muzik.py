"""Lagu & bunyi siri WAU BULAN: dembow + 808 + trap, dengan serunai, kompang, canang dan tetawak.
Semuanya disintesis (numpy + scipy), tiada sampel orang lain.  Guna: python3 muzik.py 1   atau   python3 muzik.py 2"""
import numpy as np, os, sys, wave
from functools import lru_cache
from scipy import signal
from scipy.ndimage import maximum_filter1d, uniform_filter1d
EP = int(sys.argv[1]) if len(sys.argv) > 1 else 1
SR = 44100; B = 60 / 96; BAR = 4 * B; S16 = B / 4; DUR = {1: 47.5, 2: 50.0}[EP]; N = int(DUR * SR); PAD = 4 * SR
rs = np.random.default_rng(11 + EP)
bus = {k: np.zeros((2, N + PAD)) for k in ('drum', 'bass', 'mus', 'lead', 'fx', 'rev', 'dly')}; KICKS = []
SEMI = {n: i for i, n in enumerate(['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'])}
f = lambda n: 440 * 2 ** ((SEMI[n[:-1]] + 12 * (int(n[-1]) + 1) - 69) / 12)
tt = lambda d: np.arange(int(d * SR)) / SR
def flt(x, kind, fc, o=2): return signal.sosfilt(signal.butter(o, np.clip(np.atleast_1d(fc), 20, 20000).squeeze(), kind, fs=SR, output='sos'), x)
lp = lambda x, fc, o=2: flt(x, 'low', fc, o); hp = lambda x, fc, o=2: flt(x, 'high', fc, o); bpf = lambda x, a, b, o=2: flt(x, 'band', [a, b], o)
noise = lambda n: rs.standard_normal(n) * .4
def edge(x, a=.002, r=.02): n = len(x); A = max(1, int(a * SR)); R = min(n, max(1, int(r * SR))); x = x.copy(); x[:A] *= np.linspace(0, 1, A)[:n]; x[-R:] *= np.linspace(1, 0, R); return x
def put(b, x, t, g=1.0, pan=0.0, rev=0.0, dly=0.0):
    i = int(round(t * SR)); x = np.atleast_2d(x)
    if i < 0: x = x[:, -i:]; i = 0
    x = x[:, :max(0, N + PAD - i)]
    if x.shape[1] == 0: return
    if x.shape[0] == 1: a = (pan + 1) * np.pi / 4; x = np.stack([x[0] * np.cos(a), x[0] * np.sin(a)]) * 1.2
    for k, v in ((b, 1), ('rev', rev), ('dly', dly)):
        if v: bus[k][:, i:i + x.shape[1]] += x * g * v
T = lambda bar, st=0: bar * BAR + st * S16

# =============== DRAM ===============
@lru_cache(None)
def kick():
    t = tt(.42); ph = 2 * np.pi * np.cumsum(47 + 125 * np.exp(-t * 34) + 420 * np.exp(-t * 190)) / SR
    return edge(np.tanh((np.sin(ph) * np.exp(-t * 7.5) + hp(noise(len(t)), 2500) * np.exp(-t * 260) * .5) * 2.1) * .8, .0005, .05)
@lru_cache(None)
def snare():
    t = tt(.26); return edge(np.tanh((np.sin(2 * np.pi * (196 * t + 1.2 * (1 - np.exp(-t * 60)))) * np.exp(-t * 26) * .8 + bpf(noise(len(t)), 1400, 9500) * np.exp(-t * 19) * 1.5) * 1.5) * .62, .0005)
@lru_cache(None)
def clap():
    t = tt(.34); e = sum(np.where(t >= d, np.exp(-(t - d) * k), 0) * a for d, k, a in ((0, 170, .8), (.011, 170, .8), (.023, 160, .9), (.034, 17, .8))); return edge(np.tanh(bpf(noise(len(t)), 850, 5200) * e * 2.4) * .6, .0005)
@lru_cache(None)
def rim(): t = tt(.09); return edge((np.sin(2 * np.pi * 860 * t) + .7 * np.sin(2 * np.pi * 1340 * t)) * np.exp(-t * 75) * .5 + bpf(noise(len(t)), 2000, 7000) * np.exp(-t * 130) * .4, .0005)
@lru_cache(None)
def hat(o=0): t = tt(.3 if o else .07); return edge(hp(noise(len(t)) + .25 * sum(signal.square(2 * np.pi * q * t) for q in (3170, 4210, 5380, 6890)), 7600, 4) * np.exp(-t * (13 if o else 62)), .0005) * .62
def kbum(): t = tt(.4); return edge((np.sin(2 * np.pi * (96 * t + 3.2 * (1 - np.exp(-t * 26)))) * np.exp(-t * 11) + bpf(noise(len(t)), 250, 1100) * np.exp(-t * 60) * .5) * .8, .0005)
def kpak(): t = tt(.15); return edge(np.sin(2 * np.pi * 430 * t) * np.exp(-t * 50) * .45 + bpf(noise(len(t)), 1100, 5000) * np.exp(-t * 48) * 1.0, .0005) * .75
def crash(d=2.2): t = tt(d); return edge(hp(noise(len(t)), 4200, 2) * np.exp(-t * 2.3) * .55, .001, .3)

# =============== NADA ===============
def b808(fr, d, to=None, g=2.2):
    t = tt(d + .05); fq = np.full_like(t, fr); 
    if to: fq = fr * (to / fr) ** np.clip((t - d * .55) / (d * .3), 0, 1)
    ph = 2 * np.pi * np.cumsum(fq * (1 + .9 * np.exp(-t * 60))) / SR; x = np.sin(ph) + .42 * np.sin(2 * ph) * np.exp(-t * 2)
    return edge(lp(np.tanh(x * np.exp(-t * 1.5) * g) * .62, 2600), .002, .06)
@lru_cache(None)
def saws(notes, d, cut, atk=.01, rel=.25, voices=7, det=.011):
    m = int((d + rel) * SR); t2 = np.arange(2 * m) / (2 * SR); o = np.zeros((2, 2 * m)); r = np.random.default_rng(5)
    for q in notes.split():
        for v in range(voices):
            k = (v - (voices - 1) / 2) / max(1, (voices - 1) / 2); x = signal.sawtooth(2 * np.pi * f(q) * 2 ** (k * det / 1.0 * .1) * t2 + r.random() * 6.28); p = (k * .8 + 1) * np.pi / 4; o[0] += x * np.cos(p); o[1] += x * np.sin(p)
    o = signal.resample_poly(o, 1, 2, axis=1)[:, :m]; o = np.stack([hp(lp(q, cut, 4), 170) for q in o]); e = np.ones(m); A = int(atk * SR); R = int(rel * SR); e[:A] = np.linspace(0, 1, A); e[-R:] = np.linspace(1, 0, R) ** 2; return o * e * .045
@lru_cache(None)
def pluck(fr, d=.5, br=1.0):
    t = tt(d); o = np.zeros((2, len(t)))
    for j, dt in enumerate((-.004, 0, .004)):
        x = 0
        for n in range(1, 26):
            if fr * n > 13000: break
            x = x + np.sin(2 * np.pi * fr * n * (1 + dt) * t + j) / n * (1 if n % 2 else .55) * np.exp(-t * (4.2 + n * 1.5 / br))
        p = (.5 * (j - 1) + 1) * np.pi / 4; o[0] += x * np.cos(p); o[1] += x * np.sin(p)
    x = o * .28; x[:, :40] *= np.linspace(0, 1, 40); x[:, -400:] *= np.linspace(1, 0, 400); return x
@lru_cache(None)
def canang(fr): t = tt(1.1); return edge(sum(a * np.sin(2 * np.pi * fr * r * t) * np.exp(-t * k) for r, a, k in ((1, 1, 5), (1.006, .6, 5), (2.41, .45, 9), (3.86, .3, 14), (5.2, .16, 22))) * .34, .001, .1)
def tetawak(fr=65.4, d=4): t = tt(d); return edge(sum(a * np.sin(2 * np.pi * fr * r * t + .7 * np.exp(-t * 6)) * np.exp(-t * k) for r, a, k in ((1, 1, .8), (1.01, .7, .9), (1.52, .5, 1.2), (2.03, .5, 1.5), (2.77, .3, 2.4), (4.1, .16, 4))) * .4, .004, .4)
def serunai(notes): # legato: [(mula16, nota, panjang16)], bunyi sengau + hiasan
    end = max(a + c for a, _, c in notes) * S16 + .1; t = tt(end); fr = np.full(len(t), f(notes[0][1])); am = np.zeros(len(t))
    for a, n, c in notes:
        i, j = int(a * S16 * SR), min(len(t), int((a + c) * S16 * SR)); q = t[i:j] - t[i]; v = np.clip((q - .13) / .15, 0, 1); orn = np.where(q < .045, 2 ** (2 / 12), 1); fr[i:j] = f(n) * orn * 2 ** (.42 * v * np.sin(2 * np.pi * 6.1 * q) / 12); e = np.minimum(1, q / .012) * np.clip((q[-1] - q) / .03 + .25, 0, 1) if len(q) else 0; am[i:j] = e
    fr = uniform_filter1d(fr, int(.012 * SR)); am = uniform_filter1d(am, 300); ph = 2 * np.pi * np.cumsum(fr) / SR; x = 0
    for n in range(1, 22): x = x + np.sin(n * ph) * np.where(fr * n < 12500, 1, 0) / n ** .75
    x = .35 * x + 1.5 * bpf(x, 950, 1500, 1) + 1.0 * bpf(x, 2500, 3500, 1) + bpf(noise(len(t)), 1500, 6000) * .12
    return edge(np.tanh(hp(x, 330) * am * .5) * .42, .003, .05)
FORM = {'a': (820, 1250, 2800), 'e': (480, 1950, 2700), 'i': (310, 2300, 3100), 'o': (480, 860, 2600), 'u': (340, 760, 2500)}
def voice(fr, d, v1='a', v2=None, breath=.04, size=1.0): # suara formant
    t = tt(d); fr = np.broadcast_to(np.asarray(fr, float), t.shape); ph = 2 * np.pi * np.cumsum(fr) / SR; x = 0
    for n in range(1, 34): x = x + np.sin(n * ph) * (fr * n < 9000) / n ** .9
    x = x + noise(len(t)) * breath * 12; o = 0; m = np.clip((t / d - .25) / .4, 0, 1)
    for v, w in ((v1, 1 - m if v2 else 1), (v2, m)):
        if v is None: continue
        o = o + w * sum(a * bpf(x, q * size * .9, q * size * 1.1, 1) for q, a in zip(FORM[v], (1, .75, .35)))
    return edge(o * .55, .008, .04)
@lru_cache(None)
def chop(n, d=.24, v='ei'): fr = f(n); t = tt(d); return voice(fr * 2 ** (-1.5 * np.exp(-t / .02) / 12), d, v[0], v[1] if len(v) > 1 else None, .03, 1.18) * .9
def hey(g=1): # sorakan ramai
    d = .34; t = tt(d); o = np.zeros((2, len(t)))
    for i in range(9): fr = rs.uniform(150, 330) * 2 ** ((2.5 * np.exp(-t / .05) - 4 * t / d) / 12); x = np.roll(voice(fr, d, 'e', 'i', .1, rs.uniform(.92, 1.2)), int(rs.uniform(0, .018) * SR)); p = rs.uniform(0, 1) * np.pi / 2; o[0] += x * np.cos(p); o[1] += x * np.sin(p)
    return np.tanh(o * .42 * np.exp(-t * 4)) * .8 * g

# =============== SUSUNAN ===============
CH = [('G3 Bb3 D4 G4', 'G1'), ('Eb3 G3 Bb3 Eb4', 'Eb1'), ('F3 A3 C4 F4', 'F1'), ('D3 F3 A3 D4', 'D1')]
HOOK = [[(0, 'D5'), (3, 'D5'), (6, 'C5'), (8, 'Bb4'), (11, 'C5'), (14, 'D5')], [(0, 'Bb4'), (3, 'Bb4'), (6, 'A4'), (8, 'G4'), (11, 'Bb4'), (14, 'C5')], [(0, 'C5'), (3, 'C5'), (6, 'D5'), (8, 'C5'), (11, 'A4'), (14, 'F4')], [(0, 'A4'), (3, 'Bb4'), (6, 'A4'), (8, 'F4'), (11, 'D4'), (14, 'F4')]]
SER = [[(0, 'G5', 5), (5, 'A5', 1), (6, 'F5', 2), (8, 'D5', 5), (14, 'F5', 2)], [(0, 'G5', 3), (3, 'Bb5', 5), (8, 'A5', 2), (10, 'G5', 6)], [(0, 'A5', 5), (5, 'Bb5', 1), (6, 'G5', 2), (8, 'F5', 7)], [(0, 'F5', 3), (3, 'G5', 3), (6, 'A5', 2), (8, 'D6', 7)]]
OCT = lambda n, k=1: n[:-1] + str(int(n[-1]) + k)
def dr(t, x, g, pan=0, rev=0.0): put('drum', x, t, g, pan, rev)
def k_(t, g=1.0): KICKS.append(t); dr(t, kick(), .92 * g)
def dembow(b, a=0, z=16, full=1, g=1.0):
    for s in range(a, z):
        t = T(b, s)
        if s % 4 == 0: k_(t, g)
        if s in (3, 6, 11, 14): dr(t, snare(), (.62 if s in (3, 11) else .72) * g, .03, .08); dr(t, rim(), .32 * g, -.2)
        if full and s in (4, 12): dr(t, clap(), .5 * g, 0, .14)
        dr(t + (.012 if s % 2 else 0), hat(), (.34 if s % 4 == 2 else .17) * g * rs.uniform(.85, 1.1), .3)
        if full and s % 4 == 2: dr(t, hat(1), .16 * g, -.3)
        if full > 1:
            q = 'B..pB.p.Bp.pB.pp'[s]
            if q == 'B': dr(t, kbum(), .30 * g, -.35, .05)
            if q == 'p': dr(t, kpak(), .34 * g, .42, .08)
def trap(b, g=1.0, roll=1):
    for s in (0, 7, 10): k_(T(b, s), g)
    dr(T(b, 8), snare(), .8 * g, 0, .14); dr(T(b, 8), clap(), .7 * g, 0, .16)
    for s in range(16):
        n = 3 if roll and s in (6, 14) else 2 if roll and s in (3, 11) else 1
        for i in range(n): dr(T(b, s + i / n), hat(), (.32 if s % 2 == 0 else .2) * g * (1 - .16 * i), .25 * np.sin(s))
    for s in (2, 5, 13): dr(T(b, s), kpak(), .22 * g, -.45, .1)
def bass(b, ci, st=(0, 3, 6, 8, 11, 14), g=1.0, slide=True):
    r = f(CH[ci][1])
    for i, s in enumerate(st): L = ((st[i + 1] if i + 1 < len(st) else 16) - s) * S16; put('bass', b808(r * (2 if s in (6, 14) else 1), L * .95, r * 2 if slide and s == 11 else None), T(b, s), .60 * g)
def stab(b, ci, cut=5200, g=1.0, st=(0, 3, 6, 8, 11, 14)):
    for s in st: put('mus', saws(CH[ci][0], .14, cut, .004, .12), T(b, s), 1.0 * g, 0, .16)
def pad(b, ci, cut=1600, g=1.0, bars=1): put('mus', saws(CH[ci][0], BAR * bars, cut, .25, .5, 7, .02), T(b), .62 * g, 0, .3)
def hook(b, ci, g=1.0, br=1.0, a=0, z=16, oc=0):
    for s, n in HOOK[ci]:
        if a <= s < z: put('lead', pluck(f(OCT(n, oc)), .42, br), T(b, s), .84 * g, 0, .16, .26)
def chops(b, ci, g=1.0):
    for i, (s, n) in enumerate(HOOK[ci]): put('lead', chop(n, .24 if s != 8 else .34, ('ei', 'oe', 'a', 'ei', 'oe', 'ai')[i]), T(b, s), .55 * g, .25 * (-1) ** i, .2, .2)
def ser(b, ci, g=1.0): put('lead', serunai(tuple(SER[ci])), T(b), .62 * g, .08, .24, .16)
def can(b, ci, g=1.0):
    for s, n in zip(range(0, 16, 2), 'G5 D5 G5 A5 G5 D5 F5 D5'.split()): put('mus', canang(f(n)), T(b, s), .2 * g, .5 if s % 4 else -.5, .2)
def heys(b, g=1.0, st=(4, 12)):
    for s in st: put('lead', hey(), T(b, s), .5 * g, 0, .2)
def drop(b, ci, lead='ser', g=1.0): dembow(b, full=2, g=g); bass(b, ci, g=g); stab(b, ci, 7500, g); can(b, ci, g); heys(b, .8 * g, (6, 14) if b % 2 else (14,)); (ser if lead == 'ser' else chops)(b, ci, g); hook(b, ci, .5 * g, 1.6)
def riser(t0, d, g=1.0):
    t = tt(d); u = t / d; x = np.zeros(len(t)); n = noise(len(t)); K = 24
    for i in range(K): c = 300 * 28 ** (i / K); w = np.clip(1 - np.abs(u * K - i), 0, 1); x += bpf(n, c, min(c * 2.2, 19000)) * w
    s = signal.sawtooth(2 * np.pi * np.cumsum(98 * 2 ** (u * 2)) / SR) * .12 + signal.sawtooth(2 * np.pi * np.cumsum(98.9 * 2 ** (u * 2)) / SR) * .12; put('fx', edge((x * .9 + lp(s, 3800)) * u ** 1.7, .01, .01), t0, .75 * g, 0, .15)
def rollup(t0, t1, g=1.0):
    t, st = t0, S16 * 2
    while t < t1 - .01: u = (t - t0) / (t1 - t0); st = S16 * (2 if u < .5 else 1 if u < .78 else .5); dr(t, snare(), (.2 + .5 * u) * g, 0, .08); t += st
def impact(t, g=1.0): x = tt(1.8); put('fx', edge(np.tanh(np.sin(2 * np.pi * np.cumsum(38 + 90 * np.exp(-x * 9)) / SR) * np.exp(-x * 2.4) * 1.8) * .75, .001, .3), t, g); put('fx', np.stack([crash(), crash()]), t, .55 * g, 0, .25)
def whoosh(t, d, g=1.0): x = tt(d); e = np.sin(np.pi * (x / d) ** .8) ** 2; put('fx', np.stack([bpf(noise(len(x)), 350, 1800), bpf(noise(len(x)), 350, 1800)]) * e * 1.3 + np.stack([hp(noise(len(x)), 3500), hp(noise(len(x)), 3500)]) * e ** 3 * .35, t, .8 * g, 0, .1)
def spark(t, n, d, g=1.0, up=False):
    P = 'G5 Bb5 C6 D6 F6 G6 Bb6 C7 D7'.split()
    for i in range(n): put('fx', canang(f(P[i * len(P) // n] if up else P[rs.integers(0, 9)])), t + d * (i / n if up else rs.random()), g * .12 * rs.uniform(.6, 1), rs.uniform(-.8, .8), .35, .1)
def boing(t, g=1.0, a=180, b=520): x = tt(.42); fr = a + (b - a) * (1 - np.exp(-x * 14)) + 70 * np.sin(2 * np.pi * 13 * x) * np.exp(-x * 5); put('fx', edge(np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-x * 7) * .55), t, g, 0, .1)
def poof(t, g=1.0): x = tt(.4); put('fx', edge(lp(noise(len(x)), 1300) * np.exp(-x * 11) * 2.2, .002), t, g, 0, .15)
def babble(txt, t, base, rate=.095, g=1.0, size=1.25, pan=0): # suara watak, ikut huruf vokal
    vs = [c for c in txt.lower() if c in 'aeiou']
    for i, v in enumerate(vs): d = rate * (1.7 if i == len(vs) - 1 else 1.05); x = tt(d); w = base * 2 ** ((rs.uniform(-2, 2) + (3 * x / d if i == len(vs) - 1 and '?' in txt else -1.5 * x / d)) / 12); put('fx', voice(w, d, v, None, .05, size), t + i * rate, .85 * g, pan, .1)
def yell(t, d, a, b, v='a', g=1.0, size=1.25, vib=9): x = tt(d); w = (a + (b - a) * np.minimum(1, x / d * 1.4)) * (1 + .035 * np.sin(2 * np.pi * vib * x)); put('fx', voice(w, d, v, None, .06, size) * np.minimum(1, (d - x) / .25), t, g, 0, .25, .1)
def hoot(t, d=.4, g=1.0, a=390, b=330): x = tt(d); put('fx', edge((np.sin(2 * np.pi * np.cumsum(a + (b - a) * x / d) / SR) + .25 * np.sin(4 * np.pi * np.cumsum(a + (b - a) * x / d) / SR) + bpf(noise(len(x)), 300, 900) * .2) * np.sin(np.pi * np.minimum(1, x / d)) ** .6 * .5, .02, .06), t, g, .2, .25)
def wind(pts):
    t = tt(DUR); g = np.interp(t, [p[0] for p in pts], [p[1] for p in pts]) * (.75 + .25 * np.sin(t * 2.1) * np.sin(t * .8 + 1)); put('fx', np.stack([bpf(noise(len(t)), 180, 900, 1), bpf(noise(len(t)), 180, 900, 1)]) * g, 0, .26)
def braam(t, d=1.1, g=1.0): x = tt(d); s = sum(signal.sawtooth(2 * np.pi * q * x + i) for i, q in enumerate((36.7, 36.9, 73.4, 73.9, 110.4))); put('fx', edge(np.tanh(lp(s, 900, 4) * (np.exp(-x * 1.6)) * .9) * .62, .008, .3), t, g, 0, .3)
def heart(t, g=1.0):
    for d in (0, .17): dr(t + d, kbum(), .8 * g, 0, .1)
STOP, FILT = [], []   # henti-pita [(mula, tempoh, sambung)], penapis [(t, 0..1)]

if EP == 1:
    # 0 cangkuk: empat hentakan
    for i, t in enumerate(np.arange(4) * B): impact(t, .6 if i else .8); k_(t); dr(t, clap(), .6, 0, .1); stab(0, i, 6000, .9, (i * 4, i * 4 + 3)); whoosh(t + B - .2, .26, .6)
    yell(.02, .42, 520, 640, 'a', .8); yell(1.9, .55, 480, 760, 'a', .8); spark(1.25, 14, .6, 1.0); bass(0, 0, (0, 4, 8, 12), .8, False)
    x = tt(.4); put('fx', edge((hp(noise(len(x)), 1200) * np.exp(-x * 70) * 1.6 + np.sin(2 * np.pi * np.cumsum(900 * np.exp(-x * 9) + 140) / SR) * np.exp(-x * 9) * .7)), .01, 1)
    # 1 tajuk
    pad(1, 0, 1900); hook(1, 0, .95, 1.2); can(1, 0, .9); dembow(1, 0, 16, 0, .55); put('drum', tetawak(), T(1), .7, 0, .2); riser(T(1, 8), 8 * S16, .55)
    # 2-5 lari & wau naik
    for b, c in ((2, 0), (3, 1), (4, 2)): dembow(b, full=1 if b == 2 else 2); bass(b, c); hook(b, c, 1.0, 1.3); stab(b, c, 2600 if b == 2 else 3800, .75); can(b, c, .7 if b > 2 else .4)
    chops(4, 2, .5); heys(3, .55, (14,)); dembow(5, 0, 8, 2); bass(5, 3, (0, 3, 6), slide=False); hook(5, 3, 1.0, 1.3, 0, 8); stab(5, 3, 3800, .75, (0, 3, 6)); pad(5, 3, 1200, .6)
    # 5.5-7 tegang, putus, sunyi
    pad(6, 3, 2200, 1.2); rollup(T(5, 10), T(7), .9); riser(T(5, 8), T(7) - T(5, 8), 1.0); [k_(T(6, s), .8) for s in range(0, 16, 2)]; [k_(T(6, s), .6) for s in (13, 15)]
    x = tt(.5); put('fx', edge((hp(noise(len(x)), 1200) * np.exp(-x * 60) * 1.8 + np.sin(2 * np.pi * np.cumsum(900 * np.exp(-x * 9) + 140) / SR) * np.exp(-x * 8) * .9)), T(7), 1.25, .1, .4); STOP.append((T(7), .55, T(8)))
    babble('alama?', T(7) + .06, 380, .13, 1.0); ser_q = serunai(((0, 'D5', 6), (6, 'C5', 2), (8, 'A4', 8))); put('fx', ser_q, T(7, 5), .38, 0, .7, .2); riser(18.75, 1.25, 1.1)
    # 8-9 DROP
    impact(T(8), 1.1); put('drum', tetawak(), T(8), .9, 0, .2)
    for b, c in ((8, 0), (9, 1)): drop(b, c)
    whoosh(23.5, 1.4, .8)
    # 10-13 terapung, buruj, malam
    impact(T(10), .5); pad(10, 2, 2400, 1.2); pad(11, 0, 1900, 1.1); pad(12, 1, 1500, 1.0); pad(13, 2, 2200, 1.1)
    for b, c in ((10, 2), (11, 0), (12, 1), (13, 3)): bass(b, c, (0, 10), .62, False); [dr(T(b, s), rim(), .3, .2, .3) for s in (4, 12)]; [dr(T(b, s), hat(), .15, .3) for s in range(0, 16, 2)]
    hook(11, 0, .55, .8, oc=0); hook(12, 1, .45, .7); spark(25.9, 60, 2.6, .8); spark(27.6, 14, 1.4, .9, True); chops(13, 2, .45)
    for b in (11, 12, 13): trap(b, .42, 0)
    rollup(T(13, 8), T(14), .8); riser(T(13), BAR, 1.0); spark(34.1, 12, .85, 1.0, True)
    babble('au ao ie o', 31.34, 330, .15, .85); babble('eh?', 32.57, 420, .2, 1.0); boing(32.55, .5, 420, 620)
    # 14-16 DROP 2, sentapan, terbang
    impact(T(14), 1.0); drop(14, 0); drop(15, 1, 'chop'); drop(16, 2); 
    for t, g in ((38.75, .8), (39.375, 1.0)): boing(t, g); impact(t, .35)
    babble('eh?', 38.8, 400, .2, 1.0); babble('eh eh eh?', 39.42, 450, .13, 1.0); whoosh(39.85, 1.1, 1.0); yell(40.02, 1.9, 520, 900, 'a', .9); impact(40, .6)
    # 17-18 bersambung
    impact(T(17), .9); trap(17, .8); bass(17, 3, (0, 7, 10), .8, False); hook(17, 3, .9, 1.0); pad(17, 3, 1700, .9); hook(18, 0, .8, .9, 0, 9); pad(18, 0, 1500, .9); bass(18, 0, (0,), .8, False); k_(T(18)); dr(T(18), clap(), .6, 0, .3); put('drum', tetawak(), T(18), .8, 0, .3); hoot(45.65, .3, .9); hoot(46.0, .5, .9)
    wind([(0, .3), (2.5, .15), (10, .5), (13.7, .7), (17.4, 1.3), (17.6, .9), (19.9, 1.1), (21, .4), (25, .35), (30, .12), (38, .12), (40, .9), (42.5, .3), (47.5, .1)])
    for i in range(16): x = tt(.1); put('fx', edge(bpf(noise(len(x)), 300, 2400) * np.exp(-x * 40) * .5), 5 + i * B / 2, .3, .1 * (-1) ** i)
    FILT = [(0, 1), (2.5, .55), (4.4, .7), (5, 1), (25, 1), (25.6, .75), (32.5, .7), (34.9, 1)]
else:
    # 0 ditarik naik
    impact(0, .8); yell(.02, 1.15, 560, 820, 'a', .9); whoosh(0, 1.2, .9); dembow(0, 0, 16, 1, .85); stab(0, 0, 3000, .8); bass(0, 0, g=.85); riser(1.25, 1.25, .9); whoosh(2.2, .4, .8)
    # 1 kad tajuk, 2-3 naik
    impact(T(1), 1.0); put('drum', tetawak(), T(1), .9, 0, .2); drop(1, 0, 'ser', .95)
    for b, c in ((2, 1), (3, 2)): dembow(b, full=2); bass(b, c); hook(b, c, 1.0, 1.3); stab(b, c, 3800, .8); can(b, c, .7)
    poof(6.25, 1.0); poof(7.5, 1.0); babble('oh?', 6.32, 400, .2); yell(7.62, .5, 520, 700, 'i', .5); whoosh(9.1, 1.0, 1.0); poof(10, 1.2)
    # 4-7 jumpa Pungguk: beat nakal, separuh kosong
    for b, c in ((4, 0), (5, 1), (6, 2)):
        pad(b, c, 900, .55); bass(b, c, (0, 6, 10), .62, False)
        for s in (0, 6, 10): k_(T(b, s), .6)
        for s in (4, 12): dr(T(b, s), rim(), .55, 0, .2); dr(T(b, s), clap(), .22, 0, .2)
        for s in range(0, 16, 2): dr(T(b, s), hat(), .14 if s % 4 else .24, .3)
        for s, n in HOOK[c][:5]: put('lead', pluck(f(OCT(n, -1)), .22, .55), T(b, s), .5, -.2, .12, .12)
    hoot(10.05, .55, .7, 420, 300); hoot(10.5, .3, 1.0); hoot(10.85, .6, 1.0, 380, 270); boing(11.25, 1.0); poof(11.25, .7); babble('eh u ao?', 12.03, 390, .14, 1.0, 1.25, -.3); boing(12.35, .35, 700, 500)
    babble('uu', 13.8, 215, .19, 1.1, .9, .3); babble('iu o ua', 14.3, 215, .17, 1.1, .9, .3); babble('ua u?', 15.63, 390, .13, 1.0, 1.25, -.3); babble('au ao', 16.3, 400, .14, 1.0, 1.25, -.3)
    for i in range(3): boing(15.98 + i * .375, .4, 300 + 60 * i, 240)
    STOP.append((T(7), .22, T(8))); impact(T(7), .9); yell(17.55, .55, 260, 520, 'u', 1.0, .85); babble('au u?', 17.56, 250, .2, 1.1, .85); 
    babble('o', 18.78, 420, .3, 1.2); impact(18.75, .4); riser(18.75, 1.25, 1.1); rollup(18.75, 20, .8); boing(18.95, .7, 220, 760); whoosh(19.4, .8, 1.0)
    # 8-10 DROP
    impact(T(8), 1.15); put('drum', tetawak(), T(8), .9, 0, .2); drop(8, 0); drop(9, 1, 'chop'); drop(10, 2); yell(20.05, .7, 260, 420, 'u', .5, .85); yell(22.5, 1.1, 520, 860, 'u', .8); whoosh(22.5, 1.2, .7); whoosh(25, 1.1, .7); hoot(25.1, .3, .8); hoot(25.45, .3, .8); riser(26.25, 1.25, .9)
    # 11-12 meluncur, 13-14 joget
    impact(T(11), .7); pad(11, 0, 2400, 1.1); pad(12, 1, 2000, 1.0); trap(11, .6, 0); trap(12, .75); bass(11, 0, (0, 7, 10), .8, False); bass(12, 1, (0, 7, 10), .85); hook(12, 1, .8, 1.0); can(11, 0, .7)
    whoosh(27.6, 1.0, .7); whoosh(28.7, 1.0, .6); yell(27.7, 1.0, 640, 480, 'i', .5); hoot(28.3, .7, .8, 520, 300); spark(28, 40, 3, .7); hoot(30.55, .7, 1.0, 330, 400); rollup(T(12, 8), T(13), .7); riser(T(12, 4), 12 * S16, .7)
    impact(T(13), .9); drop(13, 0, 'ser'); drop(14, 3, 'chop'); heys(13, .8, (0, 4, 8, 12)); 
    # 15-17 gerhana
    STOP.append((T(15), .8, T(18))); impact(T(15), .5); braam(37.55, 2.2, .55)
    for t in np.arange(38.75, 42.5, B * 1.0): heart(t, .8)
    for t in np.arange(42.5, 44.9, B / 2): heart(t, .7)
    babble('ao u?', 38.8, 330, .2, .8); braam(40, 1.2, .9); braam(41.25, 1.2, 1.0); braam(42.5, 2.4, 1.1); yell(42.55, 1.9, 600, 780, 'a', .8, 1.25, 12); yell(42.6, 1.8, 330, 470, 'u', .7, .9, 13); riser(42.5, 2.5, 1.2)
    x = tt(4.8); put('fx', edge(lp(noise(len(x)), 260) * np.linspace(.2, 1, len(x)) * 1.6 + np.sin(2 * np.pi * np.cumsum(41 + 3 * np.sin(x * 3)) / SR) * .3, .5, .02), 40.2, .8)
    # 18-19 bersambung
    impact(T(18), 1.3); x = tt(.12); put('fx', edge(np.tanh(bpf(noise(len(x)), 700, 5000) * np.exp(-x * 35) * 4) * .8), T(18), 1.1, 0, .3); put('drum', tetawak(), T(18), 1.0, 0, .3)
    trap(18, .95); bass(18, 0, (0, 7, 10), 1.0); ser(18, 0, .85); pad(18, 0, 1500, .8); hook(18, 0, .5, .9); k_(T(19)); dr(T(19), clap(), .7, 0, .3); bass(19, 3, (0,), .9, False); pad(19, 3, 1300, .8); hook(19, 3, .7, .9, 0, 9); put('drum', tetawak(58.27), T(19), .8, 0, .3); hoot(48.4, .3, .6); 
    wind([(0, 1.0), (2.4, .7), (2.6, .1), (5, .8), (9.9, 1.2), (10.3, .15), (19.4, .2), (20, .5), (27.4, .6), (28, .15), (37.5, .15), (39, .6), (45, .7), (45.2, .1), (50, .1)])
    FILT = [(0, .8), (2.4, 1), (10, .85), (19.9, 1), (50, 1)]

# =============== ADUNAN ===============
t = np.arange(N + PAD) / SR; duck = np.ones(N + PAD); L = int(.26 * SR); shape = 1 - .68 * np.exp(-np.arange(L) / SR / .085)
for k in KICKS: i = int(k * SR); duck[i:i + L] = np.minimum(duck[i:i + L], shape[:max(0, min(L, N + PAD - i))])
d = int(.75 * B * SR); D = lp(hp(bus['dly'], 350), 4200); echo = np.zeros_like(D)
for i, g in enumerate((.6, .36, .2, .1), 1): echo[:, d * i:] += np.roll(D, i % 2, axis=0)[:, :-d * i] * g
n = int(1.9 * SR); q = np.arange(n) / SR; R = np.zeros_like(bus['rev'])
for c in range(2): ir = bpf(rs.standard_normal(n), 280, 6500, 1) * np.exp(-q * 3.6) * np.minimum(1, q / .018); ir /= np.sqrt(np.sum(ir ** 2)); R[c] = signal.fftconvolve(bus['rev'][c] + echo[c] * .3, ir)[:N + PAD]
mus = bus['mus'] * 2.1 * duck + bus['lead'] * 1.95 * (.5 + .5 * duck) + echo * 1.3 * duck
if FILT: m = np.interp(t, [p[0] for p in FILT], [p[1] for p in FILT]); mus = mus * m + lp(mus, 650) * (1 - m) * 1.3
beat = bus['drum'] * .92 + bus['bass'] * .9 * (.25 + .75 * duck) + mus
for a, dd, z in STOP: # kesan henti-pita
    i, j, L = int(a * SR), int(z * SR), int(dd * SR); u = np.arange(L); src = (i - int(.62 * L)) + u - u ** 2 / (2 * L); old = beat.copy()
    for c in range(2): beat[c, i:i + L] = np.interp(src, np.arange(N + PAD), old[c]) * np.linspace(1, .5, L)
    beat[:, i + L:j] = 0; beat[:, i + L - 200:i + L] *= np.linspace(1, 0, 200)
mix = beat * .8 + bus['fx'] * .72 + R * duck * .62; mix = np.stack([hp(x, 28) for x in mix]); mix = mix - .36 * lp(mix, 75, 1) + .5 * hp(mix, 2600, 1); mix = mix[:, :N]
mix *= .235 / np.sqrt(np.mean(mix ** 2)); mix = np.tanh(mix * 1.05) / 1.05
tp = np.max(np.abs(signal.resample_poly(mix, 4, 1, axis=1)), axis=0)[:4 * N].reshape(-1, 4).max(1); pk = maximum_filter1d(tp, int(.006 * SR)); gain = np.minimum(1, {1: .60, 2: .70}[EP] / np.maximum(pk, 1e-6)); gain = uniform_filter1d(np.minimum(gain, -maximum_filter1d(-gain, int(.012 * SR))), int(.006 * SR)); mix *= gain; mix = np.clip(mix, -.88, .88)
mix *= np.interp(np.arange(N) / SR, [0, DUR - .9, DUR - .03, DUR], [1, 1, 0, 0])
root = os.path.dirname(os.path.abspath(__file__)); os.makedirs(os.path.join(root, 'audio'), exist_ok=True)
with wave.open(os.path.join(root, f'audio/ep{EP}.wav'), 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix.T * 32767).astype('<i2').tobytes())
print(f'ep{EP}.wav siap', DUR, 's')
if '--ukur' in sys.argv:
    r = lambda x: 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9); a = int(T(8) * SR); z = int(T(9) * SR)
    print('drop bar 8:', {k: round(r(v[:, a:z]), 1) for k, v in bus.items()}); print('pk lead', round(np.abs(bus['lead'][:, a:z]).max(), 2), 'pengecilan limiter maks', round(20 * np.log10(gain.min()), 1), 'dB, purata', round(20 * np.log10(gain.mean()), 2))
    def oct(x, a, z):
        X = np.abs(np.fft.rfft(x[:, int(a * SR):int(z * SR)].mean(0))) ** 2; fr = np.fft.rfftfreq(int(z * SR) - int(a * SR), 1 / SR); e = [X[(fr >= lo) & (fr < lo * 2)].sum() for lo in (31, 62, 125, 250, 500, 1000, 2000, 4000, 8000)]; return ' '.join(f'{10 * np.log10(v / sum(e)):.0f}' for v in e)
    q = lambda x, a, z: 10 * np.log10(np.mean(bpf(x[:, int(a * SR):int(z * SR)], 500, 4000) ** 2) + 1e-12)
    print('500-4k melodi lawan dram+fx: rap', round(q(mus * .8, 5, 12.5) - q(bus['drum'] * .74 + bus['fx'] * .72, 5, 12.5), 1), 'drop', round(q(mus * .8, 20, 25) - q(bus['drum'] * .74 + bus['fx'] * .72, 20, 25), 1), 'dB')
    print('jalur 31..8k  drop:', oct(mix, 20, 25), '| rap awal:', oct(mix, 5, 12.5), '| 35-40:', oct(mix, 35, 40))
    print('setiap bar:', ' '.join(f'{r(mix[:, int(b * BAR * SR):int((b + 1) * BAR * SR)]):.0f}' for b in range(int(DUR / BAR))))
