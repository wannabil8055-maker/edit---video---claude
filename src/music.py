"""Original 120 BPM luxury-fashion track, synthesised from scratch (numpy).

Structure follows the edit (see edl.py):
  0-4 s    intro: airy pad, glassy pluck arp, soft kick
  4-11 s   groove: kick / clap / off-beat hats / pumping bass
  11-14 s  build: one cut per beat, snare roll + riser
  14-22 s  drop: full groove, 16th hats
  22-24 s  breakdown + riser into the logo
  24.2 s   impact, then bell motif while the logo writes, final chord
Whooshes are placed on every zoom / whip / flash transition.
"""
import sys
import numpy as np
from scipy import signal

sys.path.insert(0, __file__.rsplit("/", 1)[0])
from edl import SHOTS, BEAT, END, LOGO_T0, TEXT_CARDS  # noqa: E402

SR = 48000
DUR = END + 0.0
N = int(SR * DUR)
rng = np.random.default_rng(7)


def t_arr(n):
    return np.arange(n) / SR


def note(m):  # midi -> Hz
    return 440.0 * 2 ** ((m - 69) / 12)


def place(buf, x, t, gain=1.0):
    i = int(round(t * SR))
    if i >= buf.shape[-1]:
        return
    j = min(buf.shape[-1], i + x.shape[-1])
    if buf.ndim == 2 and x.ndim == 1:
        x = np.stack([x, x])
    buf[..., i:j] += gain * x[..., : j - i]


def lp(x, fc, order=2):
    sos = signal.butter(order, fc, "low", fs=SR, output="sos")
    return signal.sosfilt(sos, x, axis=-1)


def hp(x, fc, order=2):
    sos = signal.butter(order, fc, "high", fs=SR, output="sos")
    return signal.sosfilt(sos, x, axis=-1)


def bp(x, f0, f1, order=2):
    sos = signal.butter(order, [f0, f1], "band", fs=SR, output="sos")
    return signal.sosfilt(sos, x, axis=-1)


def reverb(x, secs=2.4, wet=0.3, pre=0.02):
    n = int(secs * SR)
    tt = t_arr(n)
    env = np.exp(-tt * 6.0 / secs)
    ir = np.stack([rng.standard_normal(n) * env, rng.standard_normal(n) * env])
    ir = lp(ir, 7000)
    ir[:, : int(pre * SR)] = 0
    ir /= np.sqrt((ir ** 2).sum(axis=1, keepdims=True))
    if x.ndim == 1:
        x = np.stack([x, x])
    y = np.stack([signal.fftconvolve(x[c], ir[c])[: x.shape[1]] for c in range(2)])
    return x * (1 - wet) + y * wet * 1.4


# ---------------------------------------------------------------- instruments
def kick(soft=False):
    n = int(0.45 * SR)
    tt = t_arr(n)
    f = 46 + 110 * np.exp(-tt * 38)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) * np.exp(-tt * (7.5 if not soft else 10))
    click = hp(rng.standard_normal(n), 3000) * np.exp(-tt * 300) * 0.25
    x = np.tanh((x + click) * 1.6) / np.tanh(1.6)
    return lp(x, 900 if soft else 4000)


def clap():
    n = int(0.5 * SR)
    tt = t_arr(n)
    nz = bp(rng.standard_normal(n), 900, 4200)
    env = np.zeros(n)
    for k, d in enumerate([0, 0.011, 0.022]):
        i = int(d * SR)
        env[i:] += np.exp(-(tt[: n - i]) * (90 if k < 2 else 16))
    snap = np.sin(2 * np.pi * 1800 * tt) * np.exp(-tt * 120) * 0.3
    return (nz * env + snap) * 0.55


def hat(open_=False):
    n = int((0.28 if open_ else 0.07) * SR)
    tt = t_arr(n)
    x = hp(rng.standard_normal(n), 7500, 4)
    return x * np.exp(-tt * (14 if open_ else 70)) * 0.35


def snare_hit():
    n = int(0.18 * SR)
    tt = t_arr(n)
    x = bp(rng.standard_normal(n), 1200, 6000) * np.exp(-tt * 30)
    x += np.sin(2 * np.pi * 210 * tt) * np.exp(-tt * 40) * 0.5
    return x * 0.5


def saw(f, tt, detune=0.0):
    ph = (f * (1 + detune) * tt) % 1.0
    return 2 * ph - 1


def pad_chord(midis, dur):
    n = int(dur * SR)
    tt = t_arr(n)
    L = np.zeros(n)
    R = np.zeros(n)
    for m in midis:
        f = note(m)
        for d, pan in [(-0.004, 0.2), (0.0, 0.5), (0.0045, 0.8)]:
            v = saw(f, tt + rng.random(), d)
            L += v * (1 - pan)
            R += v * pan
    att = np.minimum(1, tt / 0.35)
    rel = np.minimum(1, (dur - tt) / 0.4).clip(0, 1)
    env = att * rel
    x = np.stack([L, R]) * env / (len(midis) * 3)
    return lp(x, 1800, 2)


def pluck(m, bright=1.0):
    n = int(0.6 * SR)
    tt = t_arr(n)
    f = note(m)
    x = (np.sin(2 * np.pi * f * tt) + 0.35 * np.sin(2 * np.pi * 2 * f * tt)
         + 0.12 * np.sin(2 * np.pi * 3.01 * f * tt) * np.exp(-tt * 12))
    return x * np.exp(-tt * (9 / bright)) * 0.22


def bell(m, dur=2.5):
    n = int(dur * SR)
    tt = t_arr(n)
    f = note(m)
    mod = np.sin(2 * np.pi * f * 3.5 * tt) * 1.2 * np.exp(-tt * 3)
    x = np.sin(2 * np.pi * f * tt + mod) * np.exp(-tt * 1.6)
    x += 0.3 * np.sin(2 * np.pi * f * 2 * tt) * np.exp(-tt * 3)
    return x * 0.25


def bass_note(m, dur):
    n = int(dur * SR)
    tt = t_arr(n)
    f = note(m)
    x = np.sin(2 * np.pi * f * tt) + 0.25 * saw(f, tt)
    env = np.minimum(1, tt / 0.01) * np.exp(-tt * 3.5)
    return lp(x * env, 500) * 0.55


def whoosh(dur=0.45, up=True):
    n = int(dur * SR)
    tt = t_arr(n)
    nz = rng.standard_normal(n)
    env = np.sin(np.pi * np.clip(tt / dur, 0, 1)) ** 2
    # pseudo sweeping band: blend low and high band with time
    lo = bp(nz, 300, 1500)
    hi = bp(nz, 1500, 9000)
    k = tt / dur if up else 1 - tt / dur
    x = (lo * (1 - k) + hi * k) * env
    return np.stack([x * (1 - 0.3 * k), x * (0.7 + 0.3 * k)]) * 0.5


def riser(dur):
    n = int(dur * SR)
    tt = t_arr(n)
    nz = hp(rng.standard_normal(n), 2000)
    f = 200 * (8 ** (tt / dur))
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.15
    env = (tt / dur) ** 2.2
    return (nz * 0.35 + tone) * env


def impact():
    n = int(3.5 * SR)
    tt = t_arr(n)
    f = 38 + 60 * np.exp(-tt * 10)
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 1.8)
    nz = lp(rng.standard_normal(n), 2500) * np.exp(-tt * 5) * 0.4
    return np.tanh((sub + nz) * 1.4) * 0.9


def shimmer(dur):
    """reverse-cymbal style swell"""
    n = int(dur * SR)
    tt = t_arr(n)
    x = hp(rng.standard_normal(n), 5000) * (tt / dur) ** 3
    return x * 0.35


# ---------------------------------------------------------------- arrange
def build():
    mix = np.zeros((2, N))
    drums = np.zeros((2, N))
    music = np.zeros((2, N))
    bassb = np.zeros((2, N))
    fx = np.zeros((2, N))

    # chords: Am9, Fmaj7(9), Cmaj7, Em7 -- one per bar (2 s)
    prog = [[57, 60, 64, 67, 71], [53, 57, 60, 64, 67], [48, 55, 59, 64, 67], [52, 55, 59, 62, 66]]
    roots = [33, 29, 36, 28]
    bar = 4 * BEAT
    nbars = int(np.ceil(DUR / bar))
    for b in range(nbars):
        t0 = b * bar
        if t0 >= LOGO_T0 - 0.2:
            break
        ch = prog[b % 4]
        place(music, pad_chord(ch, bar + 0.4), t0, 0.9)
        # arp 16ths
        arp = [ch[0] + 12, ch[2] + 12, ch[3] + 12, ch[4] + 12, ch[2] + 24, ch[3] + 12, ch[1] + 12, ch[4] + 12]
        for k in range(16):
            tk = t0 + k * BEAT / 4
            if tk >= 22.0:
                break
            bright = 1.6 if 14 <= tk < 22 else 1.0
            g = 0.9 if k % 4 == 0 else 0.55
            if tk < 2.0:
                g *= tk / 2.0
            place(music, pluck(arp[k % 8], bright), tk, g)
        # bass: off-beat 8ths in groove sections
        if 4.0 <= t0 < 22.0 or (t0 < 22.0 and t0 + bar > 4.0):
            for k in range(8):
                tk = t0 + k * BEAT / 2
                if 4.0 <= tk < 22.0 and not (13.0 <= tk < 14.0):
                    place(bassb, bass_note(roots[b % 4] + (12 if k % 2 else 0), BEAT / 2), tk, 0.9)

    nbeats = int(DUR / BEAT)
    kick_times = []
    for i in range(nbeats):
        tb = i * BEAT
        if tb >= 22.0 or 13.0 <= tb < 14.0:
            continue
        soft = tb < 4.0
        place(drums, kick(soft), tb, 0.85 if not soft else 0.7)
        kick_times.append(tb)
        if tb >= 4.0 and i % 2 == 1:
            place(drums, reverb(clap(), 1.0, 0.18), tb, 0.38)
        if tb >= 4.0:
            place(drums, np.stack([hat(i % 4 == 3) * 0.8, hat(i % 4 == 3)]), tb + BEAT / 2, 0.38)
        if 14.0 <= tb < 22.0:
            for k in (1, 3):
                place(drums, np.stack([hat() * 0.5, hat() * 0.3]), tb + k * BEAT / 4, 0.4)

    # snare roll in the build 12.0 -> 14.0
    t = 12.0
    while t < 14.0:
        frac = (t - 12.0) / 2.0
        step = BEAT / 4 if frac < 0.5 else BEAT / 8
        place(drums, snare_hit(), t, 0.25 + 0.5 * frac)
        t += step
    place(fx, riser(2.0), 12.0, 0.7)
    place(fx, impact(), 14.0, 0.6)
    place(fx, riser(2.2), 22.0, 0.8)
    for c in TEXT_CARDS:
        place(fx, shimmer(1.2), c["t0"] - 1.2, 0.6)

    # whooshes on transitions
    for s in SHOTS:
        if s["tin"] in ("zoom", "whip", "flash") and s["t0"] > 0:
            d = 0.42
            place(fx, whoosh(d, up=s["tin"] != "whip"), s["t0"] - d * 0.6, 0.55)

    # ---- logo section
    place(fx, impact(), LOGO_T0, 0.9)
    final = [45, 52, 57, 60, 64, 71]
    place(music, pad_chord(final, DUR - LOGO_T0 + 0.5) * 1.2, LOGO_T0, 1.0)
    motif = [(LOGO_T0 + 0.5, 76), (LOGO_T0 + 1.5, 79), (LOGO_T0 + 2.0, 83),
             (LOGO_T0 + 2.5, 81), (LOGO_T0 + 3.0, 79), (LOGO_T0 + 4.4, 76)]
    for tm, m in motif:
        place(music, bell(m, 3.0), tm, 0.7)
    place(music, bell(64, 3.0) + bell(69, 3.0) * 0.8, LOGO_T0 + 4.4, 0.6)

    # sidechain pump on music + bass from kicks
    duck = np.ones(N)
    dl = int(0.32 * SR)
    shape = 1 - 0.55 * np.exp(-t_arr(dl) * 9)
    for tk in kick_times:
        if tk < 4.0:
            continue
        i = int(tk * SR)
        j = min(N, i + dl)
        duck[i:j] = np.minimum(duck[i:j], shape[: j - i])
    music = reverb(music, 2.6, 0.32) * duck
    bassb = bassb * duck
    fx = reverb(fx, 2.0, 0.2)

    for nm, st in [("drums", drums), ("music", music), ("bass", bassb), ("fx", fx)]:
        print(nm, "rms %.4f" % np.sqrt((st ** 2).mean()), "peak %.3f" % np.abs(st).max())
    mix = drums * 0.55 + music * 1.35 + bassb * 0.7 + fx * 0.5
    # end fade
    tt = t_arr(N)
    mix *= np.clip((DUR - tt) / 1.2, 0, 1) ** 0.7
    mix = np.tanh(mix * 1.2) / 1.2
    mix /= np.abs(mix).max() / 0.89
    return mix


if __name__ == "__main__":
    import wave
    out = sys.argv[1]
    m = build()
    pcm = (m.T * 32767).astype(np.int16)
    with wave.open(out, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print("wrote", out, m.shape)
