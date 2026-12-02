"""Render the WANSYE IRAAB luxury kurung commercial (1080x1920, 30 fps).

usage: python3 src/render.py OUT.mp4 MUSIC.wav [--preview] [--from T --to T]
"""
import argparse
import os
import subprocess
import sys

import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from edl import (SHOTS, TEXT_CARDS, FPS, W, H, BEAT, END, LOGO_T0, UPLOADS,  # noqa: E402
                 SOURCES, LOGO_ANIM, LOGO_IMG)
from grade import CLIP_PARAMS, ProductSegmenter, keep_mask, grade  # noqa: E402
from typo import Card, composite_text  # noqa: E402

DIMS = {"c16ebceb": (800, 1920), "5013fa02": (800, 1920), "e4a1610a": (720, 1280),
        "900538b0": (534, 1280), "f7c2e45c": (534, 1280), "2549d4ac": (534, 1280),
        "f30c8ba9": (720, 1280), "cadaa053": (720, 1280)}
NATIVE_FPS = {"e4a1610a": 25, "2549d4ac": 120}
CREAM = np.array([247, 240, 233], np.float32) / 255.0
LOGO_COL = np.array([104, 14, 30], np.float32) / 255.0      # deep maroon
GOLD_SHEEN = np.array([236, 205, 150], np.float32) / 255.0

FONTS = {
    "serif": os.path.join(ROOT, "assets/fonts/cormorant-garamond-latin-500-normal.woff"),
    "serif_semibold": os.path.join(ROOT, "assets/fonts/cormorant-garamond-latin-600-normal.woff"),
    "script": os.path.join(ROOT, "assets/fonts/pinyon-script-latin-400-normal.woff"),
}

TW = 5 / FPS          # zoom / whip transition half-length
TWF = 6 / FPS         # flash half-length


# ------------------------------------------------------------------ helpers
def ease_io(u):
    u = np.clip(u, 0, 1)
    return u * u * (3 - 2 * u)


def ease_out(u):
    u = np.clip(u, 0, 1)
    return 1 - (1 - u) ** 3


def lerp(a, b, u):
    return a + (b - a) * u


# ------------------------------------------------------------------ decode + grade
class ShotSource:
    def __init__(self, s, seg):
        self.s = s
        clip = s["clip"]
        w, h = DIMS[clip]
        dur_out = s["t1"] - s["t0"] + 2 * TW
        nframes = int(np.ceil(dur_out * FPS)) + 2
        sp = s["speed"]
        nat = NATIVE_FPS.get(clip, 30)
        src_dur = dur_out * sp + 0.3
        vf = [f"setpts=(PTS-STARTPTS)/{sp}"]
        if sp < 1 and nat * (1 / sp) < 59:      # 30 fps source slowed: interpolate
            vf.append("minterpolate=fps=30:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1")
        elif nat == 25:
            vf.append("framerate=fps=30")
        else:
            vf.append("fps=30")
        vf.append("format=rgb24")
        cmd = ["ffmpeg", "-v", "error", "-ss", f"{s['src']:.3f}", "-t", f"{src_dur:.3f}",
               "-i", os.path.join(UPLOADS, SOURCES[clip]), "-vf", ",".join(vf),
               "-frames:v", str(nframes), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
        raw = subprocess.run(cmd, stdout=subprocess.PIPE, check=True).stdout
        fr = np.frombuffer(raw, np.uint8).reshape(-1, h, w, 3)
        p = CLIP_PARAMS[clip]
        self.frames, self.masks = [], []
        prev = None
        for f in fr:
            prod, skin = seg(f)
            if prev is not None:                       # temporal smoothing
                prod = 0.6 * prod + 0.4 * prev[0]
                skin = 0.6 * skin + 0.4 * prev[1]
            prev = (prod, skin)
            rgb = f.astype(np.float32) / 255.0
            k = keep_mask(rgb, (prod, skin), p.get("closeup", False))
            g = grade(rgb, p, k)
            self.frames.append((g * 255 + 0.5).astype(np.uint8))
            self.masks.append((k * 255 + 0.5).astype(np.uint8))
        self.w, self.h = w, h

    def get(self, lt):
        i = int(round(lt * FPS))
        i = max(0, min(len(self.frames) - 1, i))
        return (self.frames[i].astype(np.float32) * (1 / 255.0),
                self.masks[i].astype(np.float32) * (1 / 255.0))


def warp(img, mask, z, cx, cy, dx=0.0, dy=0.0):
    h, w = img.shape[:2]
    s = max(W / w, H / h) * z
    hw, hh = W / 2 / s, H / 2 / s
    px = np.clip(cx * w, hw, w - hw)
    py = np.clip(cy * h, hh, h - hh)
    M = np.float32([[s, 0, W / 2 - s * px + dx], [0, s, H / 2 - s * py + dy]])
    out = cv2.warpAffine(img, M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
    m = cv2.warpAffine(mask, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    return np.clip(out, 0, 1), m


def motion(s, lt):
    """zoom + centre for the shot's own camera move at local time lt."""
    d = s["t1"] - s["t0"]
    u = np.clip(lt / d, 0, 1)
    z0, z1 = s["z"]
    cx, cy = s["c"]
    m = s["motion"]
    if m in ("in", "out"):
        return lerp(z0, z1, ease_io(u) * 0.85 + u * 0.15), cx, cy
    if m == "punch":
        return z0 * (1 + 0.16 * np.exp(-lt * 13)) * (1 + 0.03 * u), cx, cy
    if m == "jump":
        half = d / 2
        if lt < half:
            return lerp(z0, z1, lt / half), cx, cy
        c2x, c2y = s["c2"]
        return s["z2"] * (1 + 0.10 * np.exp(-(lt - half) * 14)) * (1 + 0.02 * (lt - half) / half), c2x, c2y
    raise ValueError(m)


def zoom_blur(img, strength, n=8):
    if strength < 0.02:
        return img
    sm = cv2.resize(img, (W // 2, H // 2), interpolation=cv2.INTER_AREA)
    acc = np.zeros_like(sm)
    for i in range(n):
        sc = 1 + 0.22 * strength * i / (n - 1)
        M = np.float32([[sc, 0, (1 - sc) * W / 4], [0, sc, (1 - sc) * H / 4]])
        acc += cv2.warpAffine(sm, M, (W // 2, H // 2), flags=cv2.INTER_LINEAR,
                              borderMode=cv2.BORDER_REFLECT)
    acc = cv2.resize(acc / n, (W, H), interpolation=cv2.INTER_LINEAR)
    a = min(1.0, strength * 1.4)
    return img * (1 - a) + acc * a


def motion_blur(img, strength, horizontal=True):
    if strength < 0.02:
        return img
    sm = cv2.resize(img, (W // 2, H // 2), interpolation=cv2.INTER_AREA)
    k = max(1, int(110 * strength))
    sm = cv2.blur(sm, (k, 1) if horizontal else (1, k))
    up = cv2.resize(sm, (W, H), interpolation=cv2.INTER_LINEAR)
    a = min(1.0, strength * 1.5)
    return img * (1 - a) + up * a


def dreamy(img, mask):
    """soft filmic glow + mist diffusion; attenuated on the product."""
    sm = cv2.resize(img, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    L = sm @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    hl = np.clip((L - 0.55) / 0.45, 0, 1)[..., None] * sm
    glow = cv2.GaussianBlur(hl, (0, 0), 14)
    mist = cv2.GaussianBlur(sm, (0, 0), 6)
    glow = cv2.resize(glow, (W, H), interpolation=cv2.INTER_LINEAR)
    mist = cv2.resize(mist, (W, H), interpolation=cv2.INTER_LINEAR)
    att = (1 - 0.75 * mask)[..., None]
    out = 1 - (1 - img) * (1 - glow * 0.45 * att)                  # screen glow
    out = out * (1 - 0.16 * att) + np.maximum(out, mist) * 0.16 * att  # lighten mist
    return np.clip(out, 0, 1)


# ------------------------------------------------------------------ logo
class Logo:
    """Luma-keyed logo animation + the official logo image (transparent)."""

    def __init__(self):
        a0, a1 = 5.6, 10.1
        self.a0 = a0
        cmd = ["ffmpeg", "-v", "error", "-ss", str(a0), "-t", str(a1 - a0),
               "-i", os.path.join(UPLOADS, LOGO_ANIM),
               "-vf", "setpts=PTS/1.25,fps=30,format=gray",
               "-f", "rawvideo", "-pix_fmt", "gray", "-"]
        raw = subprocess.run(cmd, stdout=subprocess.PIPE, check=True).stdout
        fr = np.frombuffer(raw, np.uint8).reshape(-1, 1080, 1920).astype(np.float32) / 255.0
        # anim wordmark bbox (measured): x 447..1465, y 316..763
        bx0, by0, bx1, by1 = 447, 316, 1465, 763
        self.scale = 880.0 / (bx1 - bx0)
        self.cx, self.top = W / 2, 640.0
        s = self.scale
        M = np.float32([[s, 0, self.cx - s * (bx0 + bx1) / 2], [0, s, self.top - s * by0]])
        self.anim = []
        for f in fr:
            a = np.clip((f - 0.06) / (0.80 - 0.06), 0, 1)
            self.anim.append(cv2.warpAffine(a, M, (W, H), flags=cv2.INTER_AREA))
        # static logo image
        im = cv2.imread(os.path.join(UPLOADS, LOGO_IMG), cv2.IMREAD_GRAYSCALE).astype(np.float32) / 255
        a = np.clip((im - 0.07) / (0.85 - 0.07), 0, 1)
        ix0, iy0, ix1, iy1 = 51, 312, 972, 628
        si = 880.0 / (ix1 - ix0)
        Mi = np.float32([[si, 0, self.cx - si * (ix0 + ix1) / 2], [0, si, self.top - si * iy0]])
        self.img = cv2.warpAffine(a, Mi, (W, H), flags=cv2.INTER_CUBIC)
        self.img = np.clip(self.img, 0, 1)
        self.n = len(self.anim)

    def alpha(self, t):
        """logo alpha at timeline time t (None before the logo)."""
        lt = t - LOGO_T0
        if lt < 0:
            return None, 0.0
        i = int(round(lt * FPS))
        swap0 = (self.n - 1) / FPS - 0.1            # morph to the official logo
        u = np.clip((lt - swap0) / 0.6, 0, 1)
        aa = self.anim[min(i, self.n - 1)]
        if u > 0:
            if u < 1:
                # anim dissolves out (blur up) in the first half, image resolves
                # in (blur down) in the second half -- no double exposure
                eo = ease_io(np.clip(u / 0.55, 0, 1))
                ei = ease_io(np.clip((u - 0.45) / 0.55, 0, 1))
                b = cv2.GaussianBlur(aa, (0, 0), 0.5 + 9 * eo) * (1 - eo)
                c = cv2.GaussianBlur(self.img, (0, 0), 0.3 + 9 * (1 - ei)) * ei
                aa = np.clip(b + c, 0, 1)
            else:
                aa = self.img
        # gold sheen sweep after it settles
        sheen = None
        su = (lt - (swap0 + 0.9)) / 1.0
        if 0 < su < 1:
            xs = np.arange(W, dtype=np.float32)[None, :]
            ys = np.arange(H, dtype=np.float32)[:, None]
            pos = -200 + su * (W + 400)
            band = np.exp(-(((xs + (ys - 800) * 0.35) - pos) / 70.0) ** 2)
            sheen = band
        return aa, sheen


# ------------------------------------------------------------------ main render
def shot_at(t):
    for i, s in enumerate(SHOTS):
        if s["t0"] <= t < s["t1"]:
            return i
    return len(SHOTS) - 1


def render_frame(t, srcs, cards, logo):
    i = shot_at(t)
    s = SHOTS[i]
    nxt = SHOTS[i + 1] if i + 1 < len(SHOTS) else None
    lt = t - s["t0"]
    z, cx, cy = motion(s, lt)
    dx = 0.0
    zb = 0.0
    mb = 0.0
    flash = 0.0
    horiz = True

    # incoming transition
    if s["tin"] == "zoom" and lt < TW:
        e = lt / TW
        z *= 1 + 0.45 * (1 - e) ** 2
        zb = (1 - e)
    elif s["tin"] == "whip" and lt < TW:
        e = lt / TW
        dx = s["dir"] * W * 0.65 * (1 - e) ** 2.5
        mb = (1 - e)
    elif s["tin"] == "flash" and lt < TWF:
        e = lt / TWF
        flash = 0.85 * (1 - e) ** 2
        z *= 1 + 0.06 * (1 - e)
    elif s["tin"] == "fadein" and lt < 0.6:
        flash = 1 - ease_io(lt / 0.6)
    # outgoing transition
    if nxt is not None:
        rem = s["t1"] - t
        if nxt["tin"] == "zoom" and rem < TW:
            e = 1 - rem / TW
            z *= 1 + 0.6 * e ** 3
            zb = max(zb, e)
        elif nxt["tin"] == "whip" and rem < TW:
            e = 1 - rem / TW
            dx = -nxt["dir"] * W * 0.65 * e ** 2.5
            mb = max(mb, e)
        elif nxt["tin"] == "flash" and rem < TWF:
            e = 1 - rem / TWF
            flash = max(flash, 0.85 * e ** 2)

    img, m = srcs[i].get(lt)
    img, m = warp(img, m, z, cx, cy, dx)
    img = zoom_blur(img, zb)
    img = motion_blur(img, mb, horiz)
    img = dreamy(img, m)
    if flash > 0:
        img = img * (1 - flash) + CREAM * flash

    # ending: dreamy veil for the logo
    vu = ease_io((t - (LOGO_T0 - 0.5)) / 0.8)
    if vu > 0:
        sm = cv2.resize(img, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
        sm = cv2.GaussianBlur(sm, (0, 0), 0.5 + 13 * vu)
        bl = cv2.resize(sm, (W, H), interpolation=cv2.INTER_LINEAR)
        img = img * (1 - vu) + bl * vu
        img = img * (1 - 0.85 * vu) + CREAM * 0.85 * vu

    for c in cards:
        layer = c.render(t)
        if layer is not None:
            img = composite_text(img, layer)

    la, sheen = logo.alpha(t)
    if la is not None:
        sh = cv2.GaussianBlur(la, (0, 0), 6) * 0.18
        img = img * (1 - sh[..., None]) + np.array([0.35, 0.15, 0.15], np.float32) * sh[..., None]
        col = np.broadcast_to(LOGO_COL, img.shape).copy()
        if sheen is not None:
            col = col * (1 - sheen[..., None] * 0.85) + GOLD_SHEEN * sheen[..., None] * 0.85
        img = img * (1 - la[..., None]) + col * la[..., None]
    return np.clip(img, 0, 1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("out")
    ap.add_argument("music")
    ap.add_argument("--start", type=float, default=0.0)
    ap.add_argument("--end", type=float, default=END)
    ap.add_argument("--stills", default=None, help="dir: write PNGs at given times instead")
    ap.add_argument("--times", default="")
    args = ap.parse_args()

    seg = ProductSegmenter(os.path.join(ROOT, "models/selfie_multiclass.tflite"))
    cards = [Card(c["kind"], c["t0"], c["t1"], FONTS, beat=BEAT) for c in TEXT_CARDS]
    logo = Logo()
    cache = {}

    def srcs_for(i):
        # keep only shots i-1..i+1 decoded
        for k in list(cache):
            if abs(k - i) > 1:
                del cache[k]
        if i not in cache:
            print(f"  decode+grade shot {i:02d} {SHOTS[i]['clip']} @{SHOTS[i]['src']}", flush=True)
            cache[i] = ShotSource(SHOTS[i], seg)
        return cache[i]

    class Lazy:
        def __getitem__(self, i):
            return srcs_for(i)

    if args.stills:
        os.makedirs(args.stills, exist_ok=True)
        for tt in [float(x) for x in args.times.split(",")]:
            fr = render_frame(tt, Lazy(), cards, logo)
            cv2.imwrite(os.path.join(args.stills, f"t{tt:05.2f}.png"),
                        cv2.cvtColor((fr * 255 + 0.5).astype(np.uint8), cv2.COLOR_RGB2BGR))
        return

    f0 = int(round(args.start * FPS))
    f1 = int(round(args.end * FPS))
    if args.music == "-":      # intermediate chunk: video only, near-lossless
        enc = ["ffmpeg", "-v", "error", "-y",
               "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
               "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv444p",
               "-c:v", "libx264", "-preset", "medium", "-crf", "6", args.out]
    else:
      enc = ["ffmpeg", "-v", "error", "-y",
           "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
           "-ss", f"{args.start:.3f}", "-t", f"{args.end - args.start:.3f}", "-i", args.music,
           "-filter_complex",
           "[0:v]noise=alls=3:allf=t,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v];"
           "[1:a]loudnorm=I=-14:TP=-1.2:LRA=11,aresample=48000[a]",
           "-map", "[v]", "-map", "[a]",
           "-c:v", "libx264", "-preset", "slow", "-crf", "15", "-profile:v", "high",
           "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
           "-color_range", "tv", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart",
           "-shortest", args.out]
    p = subprocess.Popen(enc, stdin=subprocess.PIPE)
    for f in range(f0, f1):
        t = f / FPS
        fr = render_frame(t, Lazy(), cards, logo)
        p.stdin.write((fr * 255 + 0.5).astype(np.uint8).tobytes())
        if f % 30 == 0:
            print(f"frame {f}/{f1} t={t:.2f}", flush=True)
    p.stdin.close()
    p.wait()
    print("done", args.out)


if __name__ == "__main__":
    main()
