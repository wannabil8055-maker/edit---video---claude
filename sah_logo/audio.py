#!/usr/bin/env python3
"""Procedural sound design for the SAH logo sting (48 kHz stereo WAV).

Cues are locked to the timing constants in render.py:
  fall whoosh -> glass/besi clink + 2 bounce clinks -> morph shimmer ->
  snap + metal slide -> heavy besi impact -> tagline scrape ->
  right-to-left shine shimmer -> reverb tail.
"""
import sys

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt, sosfilt_zi

sys.path.insert(0, __file__.rsplit("/", 1)[0])
import render as R  # noqa: E402

SR = 48000
DUR = R.DUR
N = int(SR * DUR)
t_all = np.arange(N) / SR
rng = np.random.default_rng(11)

L = np.zeros(N)
Rr = np.zeros(N)


def add(sig, t0, gain=1.0, pan=0.0, width=None):
    """Mix mono (or (2,n) stereo) signal at time t0 with equal-power pan."""
    i0 = int(round(t0 * SR))
    if sig.ndim == 1:
        th = (pan + 1) * np.pi / 4
        sl, sr = sig * np.cos(th), sig * np.sin(th)
    else:
        sl, sr = sig
    n = min(len(sl), N - i0)
    if n <= 0:
        return
    L[i0:i0 + n] += gain * sl[:n]
    Rr[i0:i0 + n] += gain * sr[:n]


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], "bandpass", fs=SR, output="sos"), x)


def hp(x, f, order=2):
    return sosfilt(butter(order, f, "highpass", fs=SR, output="sos"), x)


def lp(x, f, order=2):
    return sosfilt(butter(order, f, "lowpass", fs=SR, output="sos"), x)


def sweep_bp(x, f0, f1, q=1.5, block=256):
    """Time-varying band-pass (exponential centre sweep)."""
    out = np.zeros_like(x)
    nb = int(np.ceil(len(x) / block))
    zi = None
    for b in range(nb):
        s = b / max(1, nb - 1)
        fc = f0 * (f1 / f0) ** s
        lo, hi = fc / (1 + 1 / q), min(fc * (1 + 1 / q), SR / 2 * 0.95)
        sos = butter(2, [lo, hi], "bandpass", fs=SR, output="sos")
        if zi is None:
            zi = sosfilt_zi(sos) * 0
        seg = x[b * block:(b + 1) * block]
        y, zi = sosfilt(sos, seg, zi=zi)
        out[b * block:b * block + len(seg)] = y
    return out


def tt(dur):
    return np.arange(int(dur * SR)) / SR


def partials(freqs, amps, decays, dur, detune=0.0, seed=0):
    r = np.random.default_rng(seed)
    t = tt(dur)
    s = np.zeros_like(t)
    for f, a, d in zip(freqs, amps, decays):
        f = f * (1 + detune * r.uniform(-1, 1))
        s += a * np.sin(2 * np.pi * f * t + r.uniform(0, 2 * np.pi)) * np.exp(-t / d)
    return s


def attack(sig, ms=1.0):
    n = max(1, int(ms * SR / 1000))
    sig[:n] *= np.linspace(0, 1, n)
    return sig


# --------------------------------------------------------------- cues
def fall_whoosh():
    d = R.T_LAND1 - R.T_DROP + 0.02
    n = rng.normal(size=int(d * SR))
    s = sweep_bp(n, 500, 4200, q=1.2)
    t = tt(d)
    env = (t / d) ** 2.2
    env[-int(0.004 * SR):] *= np.linspace(1, 0, int(0.004 * SR))
    return s * env


def clink(scale=1.0, dur=0.9, seed=1, body=True):
    f = np.array([1985, 3140, 4472, 5710, 7820, 9960, 12100]) * scale
    a = [1.0, 0.75, 0.55, 0.42, 0.28, 0.16, 0.08]
    dc = [0.42, 0.30, 0.20, 0.13, 0.08, 0.05, 0.03]
    s = partials(f, a, dc, dur, detune=0.004, seed=seed)
    # beating pair for the glassy shimmer
    t = tt(dur)
    s += 0.35 * np.sin(2 * np.pi * f[1] * 1.0062 * t) * np.exp(-t / 0.25)
    # besi body knock
    if body:
        s += 0.55 * partials([640 * scale, 1180 * scale], [1, 0.5], [0.06, 0.04], dur, seed=seed + 5)
    # transient tick
    tick = hp(rng.normal(size=int(0.006 * SR)), 3500) * np.exp(-tt(0.006) / 0.0015)
    s[:len(tick)] += 1.4 * tick
    return attack(s, 0.4)


def morph_shimmer():
    d = R.T_MORPH1 - R.T_MORPH0 + 0.05
    t = tt(d)
    env = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 2
    n = sweep_bp(rng.normal(size=len(t)), 2500, 7500, q=3.0)
    tone = np.sin(2 * np.pi * (2400 * t + 0.5 * 2600 * t * t / d)) * 0.25
    return (n * 0.8 + tone) * env


def snap():
    d = 0.12
    t = tt(d)
    s = np.sin(2 * np.pi * 3900 * t) * np.exp(-t / 0.010)
    s += 0.7 * np.sin(2 * np.pi * 1450 * t) * np.exp(-t / 0.018)
    s += 1.6 * hp(rng.normal(size=len(t)), 2000) * np.exp(-t / 0.003)
    return attack(s, 0.2)


def metal_slide(d=0.75):
    t = tt(d)
    n = rng.normal(size=len(t))
    s = sweep_bp(n, 5200, 1900, q=4.0)
    # resonant comb -> metallic ring that glides down
    out = np.zeros_like(s)
    delay0 = int(SR / 980)
    for i in range(len(s)):
        dl = delay0 + int(i / len(s) * 18)
        out[i] = s[i] + (0.82 * out[i - dl] if i >= dl else 0)
    out /= np.max(np.abs(out)) + 1e-9
    env = np.minimum(t / 0.015, 1) * np.exp(-t / 0.22)
    # grainy scrape modulation
    grain = 1 + 0.35 * lp(rng.normal(size=len(t)), 90)
    mono = out * env * grain
    # widening: decorrelated R channel
    n2 = sweep_bp(rng.normal(size=len(t)), 5200, 1900, q=4.0)
    n2 /= np.max(np.abs(n2)) + 1e-9
    side = n2 * env * 0.5
    return np.stack([mono + side * np.minimum(t / 0.3, 1), mono - side * np.minimum(t / 0.3, 1)])


def heavy_impact():
    d = 2.2
    t = tt(d)
    # sub boom (pitch drop)
    f = 38 + (110 - 38) * np.exp(-t / 0.06)
    boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.42)
    # punch
    punch = lp(rng.normal(size=len(t)), 2200) * np.exp(-t / 0.018) * 1.4
    # besi plate resonance (inharmonic)
    pf = [143, 291, 457, 688, 1013, 1432, 2047, 2893, 3870]
    pa = [0.7, 0.9, 0.75, 0.6, 0.5, 0.38, 0.28, 0.2, 0.12]
    pd = [1.1, 0.95, 0.8, 0.65, 0.5, 0.38, 0.28, 0.2, 0.14]
    plate = partials(pf, pa, pd, d, detune=0.003, seed=21)
    # bright clang on top
    clang = partials([3410, 4980, 6620], [0.5, 0.35, 0.2], [0.35, 0.22, 0.12], d, seed=31)
    s = 1.25 * boom + punch + 0.55 * plate + 0.35 * clang
    s += 1.2 * hp(rng.normal(size=len(t)), 1800) * np.exp(-t / 0.004)
    s = np.tanh(1.3 * s) / np.tanh(1.3)
    return attack(s, 0.3)


def shine():
    d = R.T_SHINE1 - R.T_SHINE0 + 0.35
    t = tt(d)
    core = R.T_SHINE1 - R.T_SHINE0
    env = np.sin(np.pi * np.clip(t / core, 0, 1)) ** 1.6
    air = hp(rng.normal(size=len(t)), 6500) * 0.55
    sw = sweep_bp(rng.normal(size=len(t)), 3000, 9000, q=2.5) * 0.7
    chime = partials([2637, 3520, 4186, 5274, 6272], [0.5, 0.4, 0.35, 0.25, 0.18],
                     [0.9, 0.8, 0.6, 0.5, 0.4], d, seed=41)
    trem = 1 + 0.25 * np.sin(2 * np.pi * 11 * t)
    mono = (air + sw) * env + 0.35 * chime * env * trem
    # pan right -> left following the sweep
    prog = np.array([R.ease_in_out_sine(R.prog(x, 0, core)) for x in t[::64]])
    pan = np.interp(t, t[::64], 0.85 - 1.7 * prog)
    th = (pan + 1) * np.pi / 4
    return np.stack([mono * np.cos(th), mono * np.sin(th)])


def edge_tick(scale):
    return clink(scale, dur=0.6, seed=int(scale * 100), body=False)


# --------------------------------------------------------------- mix
add(fall_whoosh(), R.T_DROP, 0.30)
add(clink(1.0, seed=1), R.T_LAND1, 0.36)
add(lp(rng.normal(size=int(0.08 * SR)), 900) * np.exp(-tt(0.08) / 0.015), R.T_LAND1, 0.6)  # besi thud
add(clink(1.06, dur=0.6, seed=2), R.T_LAND2, 0.19, pan=0.1)
add(clink(1.12, dur=0.4, seed=3), R.T_LAND3, 0.08, pan=-0.1)
add(morph_shimmer(), R.T_MORPH0, 0.10)
add(snap(), R.T_SNAP1 - 0.01, 0.40)
add(metal_slide(0.8), R.T_SNAP1, 0.38)
add(heavy_impact(), R.T_SAH0 + 0.035, 0.95)
add(metal_slide(0.7), R.T_TRACK0 + 0.05, 0.12)  # tagline tracking scrape
add(shine(), R.T_SHINE0 - 0.05, 0.20)
add(edge_tick(1.5), R.T_SHINE0 + 0.12, 0.08, pan=0.7)
add(edge_tick(1.42), R.T_SHINE1 - 0.10, 0.10, pan=-0.7)

dry = np.stack([L, Rr])

# synthetic plate-ish reverb
ir_t = np.arange(int(1.8 * SR)) / SR
irs = []
for s in (101, 202):
    r = np.random.default_rng(s)
    ir = r.normal(size=len(ir_t)) * np.exp(-ir_t / 0.38)
    ir = lp(ir, 7000)
    ir[: int(0.012 * SR)] = 0
    irs.append(ir / np.sqrt(np.sum(ir ** 2)))
wet = np.stack([fftconvolve(dry[0], irs[0])[:N], fftconvolve(dry[1], irs[1])[:N]])
mix = dry + 0.32 * wet

mix = hp(mix, 28)
# gentle bus glue + limiter
mix = np.tanh(1.15 * mix / (np.max(np.abs(mix)) + 1e-9)) / np.tanh(1.15)
mix *= 10 ** (-1.0 / 20) / np.max(np.abs(mix))
fade = int(0.25 * SR)
mix[:, -fade:] *= np.linspace(1, 0, fade) ** 2

out = sys.argv[1] if len(sys.argv) > 1 else "audio.wav"
wavfile.write(out, SR, mix.T.astype(np.float32))
print("wrote", out, mix.shape)
