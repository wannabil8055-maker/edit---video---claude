"""Procedural sound design for the AA LAND logo reveal (8 s, 48 kHz stereo).

Every cue is synthesized from noise and oscillators and placed on the same
timeline as scene.js (see the T object there). Writes out/audio.wav.
"""
import numpy as np
from scipy import signal
from scipy.io import wavfile
import os

SR = 48000
DUR = 8.6  # a little tail past the last frame; trimmed when muxing
N = int(SR * DUR)
rng = np.random.default_rng(7)
mix = np.zeros((N, 2))


def t_axis(d):
    return np.arange(int(SR * d)) / SR


def place(sig, at, gain=1.0, pan=0.0):
    """Add mono or stereo signal at time `at` (s) with equal-power pan (-1..1)."""
    if sig.ndim == 1:
        a = (pan + 1) * np.pi / 4
        sig = np.stack([sig * np.cos(a), sig * np.sin(a)], 1)
    i = int(at * SR)
    if i < 0:
        sig, i = sig[-i:], 0
    n = min(len(sig), N - i)
    if n > 0:
        mix[i:i + n] += sig[:n] * gain


def env_ar(n, attack, release_curve=4.0):
    t = np.linspace(0, 1, n)
    a = max(1, int(attack * SR))
    e = np.exp(-release_curve * t)
    e[:a] *= np.linspace(0, 1, a)
    return e


def bandpass(x, lo, hi, order=4):
    sos = signal.butter(order, [lo, hi], 'bandpass', fs=SR, output='sos')
    return signal.sosfilt(sos, x)


def lowpass(x, f, order=4):
    return signal.sosfilt(signal.butter(order, f, 'lowpass', fs=SR, output='sos'), x)


def highpass(x, f, order=4):
    return signal.sosfilt(signal.butter(order, f, 'highpass', fs=SR, output='sos'), x)


def whoosh(d, f0, f1, f2=None, width=0.6, peak=0.5, pan0=0.0, pan1=0.0):
    """Noise through a moving band (STFT mask): f0 -> f1 (-> f2)."""
    n = int(SR * d)
    x = rng.standard_normal(n + 2048)
    f, tt, Z = signal.stft(x, SR, nperseg=1024)
    u = np.clip(tt / d, 0, 1)
    if f2 is None:
        fc = f0 * (f1 / f0) ** u
    else:
        fc = np.where(u < peak, f0 * (f1 / f0) ** (u / peak), f1 * (f2 / f1) ** ((u - peak) / (1 - peak)))
    lf = np.log2(np.maximum(f, 1))[:, None]
    mask = np.exp(-((lf - np.log2(fc)[None, :]) ** 2) / (2 * width ** 2))
    _, y = signal.istft(Z * mask, SR, nperseg=1024)
    y = y[:n]
    tn = np.linspace(0, 1, n)
    e = np.where(tn < peak, (tn / peak) ** 2.2, ((1 - tn) / (1 - peak)) ** 1.6)
    y = y * e
    y /= np.max(np.abs(y)) + 1e-9
    pan = np.linspace(pan0, pan1, n)
    a = (pan + 1) * np.pi / 4
    return np.stack([y * np.cos(a), y * np.sin(a)], 1)


def sub_boom(d=1.6, f0=70, f1=28, decay=3.0):
    t = t_axis(d)
    f = f1 + (f0 - f1) * np.exp(-t * 7)
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = np.sin(ph) * np.exp(-t * decay)
    y[: int(0.004 * SR)] *= np.linspace(0, 1, int(0.004 * SR))
    return np.tanh(y * 1.6)


def metal_clank(f0=260, d=1.2, bright=1.0, decay=5.0):
    t = t_axis(d)
    ratios = [1.0, 2.76, 5.40, 8.93, 13.34, 3.93]
    y = np.zeros_like(t)
    for k, r in enumerate(ratios):
        detune = 1 + rng.uniform(-0.01, 0.01)
        amp = (0.9 ** k) * (bright if k > 2 else 1.0)
        y += amp * np.sin(2 * np.pi * f0 * r * detune * t + rng.uniform(0, 6)) * np.exp(-t * decay * (1 + 0.6 * k))
    trans = bandpass(rng.standard_normal(len(t)), 1800, 9000) * np.exp(-t * 80)
    thump = np.sin(2 * np.pi * 90 * t) * np.exp(-t * 30)
    return 0.45 * y + 0.6 * trans + 0.8 * thump


def click(d=0.12, lo=1500, hi=7000):
    t = t_axis(d)
    return bandpass(rng.standard_normal(len(t)), lo, hi) * np.exp(-t * 60)


def servo(d, f0, f1, wobble=6.0, cutoff=1800):
    """Hydraulic / electric motor whir: saw with pitch glide + hiss."""
    t = t_axis(d)
    u = t / d
    f = f0 * (f1 / f0) ** u * (1 + 0.012 * np.sin(2 * np.pi * wobble * t))
    ph = np.cumsum(f) / SR
    saw = 2 * (ph % 1) - 1
    saw2 = 2 * ((ph * 2.01) % 1) - 1
    y = lowpass(0.7 * saw + 0.3 * saw2, cutoff)
    hiss = bandpass(rng.standard_normal(len(t)), 3000, 9000) * 0.25
    e = np.minimum(1, u / 0.12) * np.minimum(1, (1 - u) / 0.2)
    return (y + hiss) * e


def rumble(d, lo=30, hi=180, mod=7.0):
    t = t_axis(d)
    y = bandpass(rng.standard_normal(len(t)), lo, hi, 2)
    y *= 1 + 0.5 * np.sin(2 * np.pi * mod * t)
    y /= np.max(np.abs(y)) + 1e-9
    return y


def crackle(d, density=90, decay=2.5):
    """Debris: sparse random ticks with decaying density."""
    t = t_axis(d)
    y = np.zeros(len(t))
    k = 0
    while True:
        k += rng.exponential(1 / density)
        if k >= d:
            break
        if rng.random() > np.exp(-k * decay):
            continue
        i = int(k * SR)
        c = click(0.03, rng.uniform(800, 3000), rng.uniform(4000, 11000)) * rng.uniform(0.2, 1)
        n = min(len(c), len(y) - i)
        y[i:i + n] += c[:n]
    return y


def shimmer(d=1.3):
    """Bright metallic 'shing' for the light glint."""
    t = t_axis(d)
    y = np.zeros(len(t))
    for f in [3150, 4720, 6300, 7940, 9450]:
        sweep = f * (1 + 0.08 * t / d)
        y += np.sin(2 * np.pi * np.cumsum(sweep) / SR + rng.uniform(0, 6)) * rng.uniform(0.5, 1)
    noise = bandpass(rng.standard_normal(len(t)), 6000, 14000)
    e = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.5
    return (0.25 * y + 0.5 * noise) * e


def norm(x):
    return x / (np.max(np.abs(x)) + 1e-9)


# ------------------------------------------------------------------ cues
# 0.0 - 2.35  sweeping groundwork: swirling segments + motion paths
place(norm(rumble(2.4, 25, 90, 0.8)) * np.minimum(1, t_axis(2.4) / 1.5), 0.0, 0.35)
place(whoosh(1.5, 180, 1400, 400, 0.7, 0.55, -0.8, 0.6), 0.0, 1.0)
place(whoosh(0.9, 300, 2600, 700, 0.5, 0.5, 0.7, -0.5), 0.35, 0.8)
place(whoosh(0.8, 250, 2200, 600, 0.5, 0.45, -0.6, 0.7), 0.75, 0.75)
place(whoosh(0.7, 400, 3200, 900, 0.45, 0.5, 0.8, -0.2), 1.15, 0.7)
place(whoosh(0.6, 350, 2800, 800, 0.45, 0.5, -0.5, 0.4), 1.45, 0.65)
# accelerating suck-in toward the centre, then the plunge
place(whoosh(0.62, 200, 4200, None, 0.55, 0.92, 0.0, 0.0), 1.55, 0.95)
place(sub_boom(2.0, 85, 30, 2.2), 2.15, 0.65)
place(metal_clank(120, 1.4, 0.4, 3.0), 2.15, 0.35)
place(highpass(rng.standard_normal(int(0.25 * SR)), 2500) * env_ar(int(0.25 * SR), 0.002, 18), 2.15, 0.25)

# 2.0 - 3.4  constructing the icons: everything rises out of the ground
place(norm(rumble(1.6, 30, 220, 11)) * env_ar(int(1.6 * SR), 0.25, 1.6), 2.0, 0.45)
place(servo(1.2, 70, 140, 9, 900), 2.05, 0.18, -0.3)
for at, f0, g, p in [(2.77, 210, 0.42, -0.4), (2.86, 330, 0.3, -0.2), (2.96, 420, 0.25, -0.5), (2.99, 170, 0.45, 0.15), (3.18, 260, 0.35, 0.1)]:
    place(metal_clank(f0, 1.0, 0.9, 6.0), at, g, p)
for i in range(4):
    place(click(0.09, 2500, 9000), 2.95 + i * 0.07, 0.35, -0.3 + i * 0.05)
# excavator parts fly in and couple
for i, at in enumerate([2.35, 2.5, 2.65]):
    place(whoosh(0.55, 600, 3500, 900, 0.5, 0.6, 0.9, 0.4), at, 0.32)
    place(metal_clank(150 + 40 * i, 1.0, 1.0, 5.0), at + 0.42, 0.42, 0.45)
    place(click(0.07, 1200, 5000), at + 0.43, 0.4, 0.45)
# hydraulic wind-up
place(servo(0.9, 90, 260, 7, 2200), 2.9, 0.26, 0.5)
place(bandpass(rng.standard_normal(int(0.6 * SR)), 2000, 8000) * env_ar(int(0.6 * SR), 0.15, 3), 3.25, 0.12, 0.5)

# 3.75 - 4.15  strike: accelerating swing, then the impact
place(whoosh(0.42, 250, 1800, None, 0.6, 0.95, 0.6, 0.2), 3.74, 0.65)
T_IMPACT = 4.15
place(sub_boom(2.4, 75, 26, 1.7), T_IMPACT, 1.0)
place(metal_clank(95, 1.6, 0.6, 3.5), T_IMPACT, 0.55, 0.2)
burst = lowpass(rng.standard_normal(int(0.6 * SR)), 2500) * env_ar(int(0.6 * SR), 0.001, 9)
place(burst, T_IMPACT, 0.7, 0.2)
place(crackle(1.5, 120, 2.2), T_IMPACT + 0.03, 0.35, 0.35)
place(crackle(1.5, 90, 2.4), T_IMPACT + 0.05, 0.3, -0.1)
place(norm(rumble(1.8, 25, 110, 4)) * env_ar(int(1.8 * SR), 0.01, 2.5), T_IMPACT, 0.4)

# 4.45 - 5.45  lift and dock onto the A
place(servo(1.0, 120, 320, 6, 2000), 4.45, 0.24, 0.4)
place(servo(0.5, 320, 180, 8, 1600), 5.0, 0.2, 0.2)
place(whoosh(0.9, 200, 900, 300, 0.6, 0.6, 0.6, 0.0), 4.6, 0.25)
place(metal_clank(140, 1.6, 1.1, 3.8), 5.45, 0.7, 0.25)
place(sub_boom(0.8, 90, 45, 6), 5.45, 0.45)
place(click(0.1, 1500, 6000), 5.47, 0.4, 0.25)
place(crackle(0.4, 60, 5), 5.5, 0.15, 0.25)
# logo rotates to face camera
place(whoosh(1.5, 120, 600, 200, 0.7, 0.5, -0.3, 0.3), 4.7, 0.3)

# 5.85 - 7.05  text extrudes from the ground, then the final lock-up
place(norm(rumble(1.3, 35, 260, 16)) * env_ar(int(1.3 * SR), 0.15, 2.0), 5.85, 0.45)
place(servo(1.1, 60, 110, 12, 700), 5.85, 0.2)
for i in range(13):
    at = 5.85 + i * 0.06 + 0.33
    pan = -0.8 + 1.6 * i / 12
    place(metal_clank(230 + 15 * (i % 4), 0.5, 0.7, 9.0), at, 0.16, pan)
    place(click(0.05, 1500, 6000), at, 0.18, pan)
T_LOCK = 7.05
place(sub_boom(2.0, 80, 32, 1.9), T_LOCK, 0.85)
place(metal_clank(110, 2.2, 1.0, 2.2), T_LOCK, 0.55)
place(burst * 0.7, T_LOCK, 0.4)
# glint sweep
gl = shimmer(1.25)
place(np.stack([gl * np.linspace(1, 0.3, len(gl)), gl * np.linspace(0.3, 1, len(gl))], 1), 6.6, 0.22)
place(shimmer(0.7), 7.0, 0.14)

# ------------------------------------------------------------------ master
ir_len = int(1.8 * SR)
ti = np.arange(ir_len) / SR
ir = np.stack([rng.standard_normal(ir_len), rng.standard_normal(ir_len)], 1) * np.exp(-ti * 3.2)[:, None]
ir[:, 0] = lowpass(ir[:, 0], 6000)
ir[:, 1] = lowpass(ir[:, 1], 6000)
ir /= np.sqrt(np.sum(ir ** 2, 0))
wet = np.stack([signal.fftconvolve(mix[:, c], ir[:, c])[:N] for c in range(2)], 1)
out = mix + 0.28 * wet
out = highpass(out.T, 22, 2).T  # remove DC / sub rumble below hearing
out = np.tanh(out / np.max(np.abs(out)) * 1.5)  # gentle saturation / limiting
out = out / np.max(np.abs(out)) * 0.89  # ~ -1 dBFS
fade = int(0.25 * SR)
out[-fade:] *= np.linspace(1, 0, fade)[:, None]
os.makedirs(os.path.join(os.path.dirname(__file__), 'out'), exist_ok=True)
wavfile.write(os.path.join(os.path.dirname(__file__), 'out', 'audio.wav'), SR, (out * 32767).astype(np.int16))
print('wrote out/audio.wav', out.shape)
