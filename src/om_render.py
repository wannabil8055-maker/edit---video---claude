"""Render the old-money kurung ad (1080x1920, 30 fps, picture only).

usage:
  python3 src/om_render.py OUT.mp4 [--start T --end T] [--text]
  python3 src/om_render.py --stills DIR --times 1.0,2.5,...
"""
import argparse
import os
import subprocess
import sys

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from om_edl import (SHOTS, CLIPS, FPS, W, H, UPLOADS, LOGO_ANIM, LOGO_T0,  # noqa: E402
                    LOGO_SRC0, LOGO_SRC1, DIP0, DIP1, END, OFFER)
from om_grade import PARAMS, CLARITY, grade, sharpen  # noqa: E402
from grade import ProductSegmenter  # noqa: E402

SERIF = os.path.join(ROOT, "assets/fonts/cormorant-garamond-latin-500-normal.woff")


def ease_io(u):
    u = np.clip(u, 0, 1)
    return u * u * (3 - 2 * u)


def lerp(a, b, u):
    return a + (b - a) * u


def handles(i):
    """(frames before t0, frames after t1) needed for the dissolves."""
    s = SHOTS[i]
    hin = s["xd"] - s["xd"] // 2
    hout = SHOTS[i + 1]["xd"] // 2 if i + 1 < len(SHOTS) else 0
    return hin, hout


class ShotSource:
    """Decodes (deblock/denoise, slow-mo interpolation), grades at native size."""

    def __init__(self, i, seg):
        s = SHOTS[i]
        self.s = s
        f, w, h, dur = CLIPS[s["clip"]]
        hin, hout = handles(i)
        sp = s["speed"]
        a = s["src"] - hin / FPS * sp
        self.lead = 0
        if a < 0:                                  # not enough source: hold first frame
            self.lead = int(round(-a / sp * FPS))
            a = 0.0
        nframes = int(round((s["t1"] - s["t0"]) * FPS)) + hin + hout + 2 - self.lead
        src_len = min(dur - a, nframes / FPS * sp + 0.4)
        self.k0 = hin - self.lead                  # index of the frame at t0
        vf = [CLARITY[s["clip"]]["pre"], f"setpts=(PTS-STARTPTS)/{sp:.6f}"]
        if sp < 0.99:
            vf.append("minterpolate=fps=30:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1")
        vf += ["fps=30", "format=rgb24"]
        cmd = ["ffmpeg", "-v", "error", "-ss", f"{a:.4f}", "-t", f"{src_len:.4f}",
               "-i", os.path.join(UPLOADS, f), "-vf", ",".join(vf),
               "-frames:v", str(nframes), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
        raw = subprocess.run(cmd, stdout=subprocess.PIPE, check=True).stdout
        fr = np.frombuffer(raw, np.uint8).reshape(-1, h, w, 3)
        p = PARAMS[s["clip"]]
        self.frames = []
        prev = None
        for x in fr:
            prod, skin = seg(x)
            if prev is not None:                   # temporal smoothing of masks
                prod = 0.6 * prod + 0.4 * prev[0]
                skin = 0.6 * skin + 0.4 * prev[1]
            prev = (prod, skin)
            self.frames.append((grade(x, prod, skin, p) * 255 + 0.5).astype(np.uint8))
        self.w, self.h = w, h
        print(f"  shot {s['n']:2d} {s['clip']} src {a:.2f}+{src_len:.2f}s -> {len(self.frames)} frames",
              flush=True)

    def frame(self, t):
        """graded, framed, sharpened 1080x1920 float frame at timeline time t."""
        s = self.s
        k = int(round((t - s["t0"]) * FPS)) + self.k0
        k = max(0, min(len(self.frames) - 1, k))
        img = self.frames[k].astype(np.float32) * (1 / 255.0)
        u = np.clip((t - s["t0"]) / (s["t1"] - s["t0"]), 0, 1)
        e = ease_io(u) * 0.7 + u * 0.3
        z = lerp(s["z"][0], s["z"][1], e)
        cx = lerp(s["c0"][0], s["c1"][0], e)
        cy = lerp(s["c0"][1], s["c1"][1], e)
        w, h = self.w, self.h
        sc = max(W / w, H / h) * z
        hw, hh = W / 2 / sc, H / 2 / sc
        px = np.clip(cx * w, hw, w - hw)
        py = np.clip(cy * h, hh, h - hh)
        M = np.float32([[sc, 0, W / 2 - sc * px], [0, sc, H / 2 - sc * py]])
        out = cv2.warpAffine(img, M, (W, H), flags=cv2.INTER_LANCZOS4,
                             borderMode=cv2.BORDER_REFLECT)
        c = CLARITY[s["clip"]]
        return sharpen(np.clip(out, 0, 1), c["sharp"], c["sigma"])


class Logo:
    """Logo animation (white on black), source 5.6-13.0 s, fitted to 9:16."""

    def __init__(self):
        cmd = ["ffmpeg", "-v", "error", "-ss", f"{LOGO_SRC0}", "-t", f"{LOGO_SRC1 - LOGO_SRC0}",
               "-i", os.path.join(UPLOADS, LOGO_ANIM), "-vf", "fps=30,format=gray",
               "-f", "rawvideo", "-pix_fmt", "gray", "-"]
        raw = subprocess.run(cmd, stdout=subprocess.PIPE, check=True).stdout
        fr = np.frombuffer(raw, np.uint8).reshape(-1, 1080, 1920)
        bx0, by0, bx1, by1 = 447, 316, 1465, 763          # final wordmark bbox
        s = 900.0 / (bx1 - bx0)
        cy = 900.0
        M = np.float32([[s, 0, W / 2 - s * (bx0 + bx1) / 2], [0, s, cy - s * (by0 + by1) / 2]])
        self.bottom = cy + s * (by1 - by0) / 2
        self.frames = []
        for f in fr:
            a = np.clip((f.astype(np.float32) / 255 - 0.045) / (0.95 - 0.045), 0, 1)  # pure black bg
            self.frames.append(cv2.warpAffine(a, M, (W, H), flags=cv2.INTER_AREA))

    def frame(self, t):
        k = int(round((t - LOGO_T0) * FPS))
        k = max(0, min(len(self.frames) - 1, k))
        return self.frames[k]


class Offer:
    """Small, quiet serif lines under the logo."""

    def __init__(self, top):
        font = ImageFont.truetype(SERIF, 54)
        self.lines = []
        y = top + 150
        for o in OFFER:
            text = o["text"]
            track = 0.12 * 54
            widths = [font.getlength(ch) for ch in text]
            tw = sum(widths) + track * (len(text) - 1)
            im = Image.new("L", (W, 110), 0)
            d = ImageDraw.Draw(im)
            x = (W - tw) / 2
            for ch, wd in zip(text, widths):
                d.text((x, 20), ch, font=font, fill=255)
                x += wd + track
            a = np.zeros((H, W), np.float32)
            a[int(y):int(y) + 110] = np.asarray(im, np.float32) / 255
            self.lines.append((o["t"], a))
            y += 84

    def alpha(self, t):
        acc = np.zeros((H, W), np.float32)
        for t0, a in self.lines:
            u = ease_io((t - t0) / 0.5)
            if u > 0:
                acc = np.maximum(acc, a * u * 0.85)
        return acc


def shot_index(t):
    for i, s in enumerate(SHOTS):
        if s["t0"] <= t < s["t1"]:
            return i
    return len(SHOTS) - 1


def render_frame(t, src, logo, offer):
    if t >= LOGO_T0:
        a = logo.frame(t) * ease_io((t - LOGO_T0) / 0.5)
        if offer is not None:
            a = np.maximum(a, offer.alpha(t))
        return np.repeat(a[..., None], 3, -1)

    i = shot_index(t)
    img = src(i).frame(t)
    # cross-dissolves centred on the cuts
    s = SHOTS[i]
    if s["xd"] and i > 0:                          # incoming side of the cut at t0
        a0 = s["t0"] - (s["xd"] // 2) / FPS
        a1 = s["t0"] + (s["xd"] - s["xd"] // 2) / FPS
        if t < a1:
            u = ease_io((t - a0 + 0.5 / FPS) / (a1 - a0))
            img = src(i - 1).frame(t) * (1 - u) + img * u
    if i + 1 < len(SHOTS) and SHOTS[i + 1]["xd"]:  # outgoing side of the cut at t1
        n = SHOTS[i + 1]
        a0 = n["t0"] - (n["xd"] // 2) / FPS
        a1 = n["t0"] + (n["xd"] - n["xd"] // 2) / FPS
        if t >= a0:
            u = ease_io((t - a0 + 0.5 / FPS) / (a1 - a0))
            img = img * (1 - u) + src(i + 1).frame(t) * u
    # fade up from black, dip to black before the logo
    g = ease_io(t / 0.5) * (1 - ease_io((t - DIP0) / (DIP1 - DIP0)))
    return np.clip(img * g, 0, 1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("out", nargs="?")
    ap.add_argument("--start", type=float, default=0.0)
    ap.add_argument("--end", type=float, default=END)
    ap.add_argument("--text", action="store_true", help="add the offer lines on the logo card")
    ap.add_argument("--stills", default=None)
    ap.add_argument("--times", default="")
    args = ap.parse_args()

    seg = ProductSegmenter(os.path.join(ROOT, "models/selfie_multiclass.tflite"))
    logo = Logo()
    offer = Offer(logo.bottom) if args.text else None
    cache = {}

    def src(i):
        if i not in cache:
            for k in [k for k in cache if abs(k - i) > 1]:
                del cache[k]
            cache[i] = ShotSource(i, seg)
        return cache[i]

    if args.stills:
        os.makedirs(args.stills, exist_ok=True)
        for tt in [float(x) for x in args.times.split(",")]:
            fr = render_frame(tt, src, logo, offer)
            cv2.imwrite(os.path.join(args.stills, f"t{tt:06.3f}.png"),
                        cv2.cvtColor((fr * 255 + 0.5).astype(np.uint8), cv2.COLOR_RGB2BGR))
        return

    f0, f1 = int(round(args.start * FPS)), int(round(args.end * FPS))
    enc = ["ffmpeg", "-v", "error", "-y",
           "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
           "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv444p",
           "-c:v", "libx264", "-preset", "medium", "-crf", "6", args.out]
    p = subprocess.Popen(enc, stdin=subprocess.PIPE)
    for f in range(f0, f1):
        t = f / FPS
        fr = render_frame(t, src, logo, offer)
        p.stdin.write((fr * 255 + 0.5).astype(np.uint8).tobytes())
        if f % 30 == 0:
            print(f"frame {f}/{f1} t={t:.2f}", flush=True)
    p.stdin.close()
    p.wait()
    print("done", args.out)


if __name__ == "__main__":
    main()
