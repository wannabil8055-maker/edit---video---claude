"""Export the WANSYE IRAAB Couture logo with a clean transparent background.

  assets/logo/wansye_iraab_logo_white.png        white logo, RGBA
  assets/logo/wansye_iraab_logo_maroon.png       deep-maroon logo, RGBA
  assets/logo/wansye_iraab_logo_animation_alpha.mov   ProRes 4444 + alpha
  assets/logo/wansye_iraab_logo_animation_alpha.webm  VP9 + alpha (web)

The source logo is white on black, so a luminance key gives a perfect,
anti-aliased alpha: alpha = levels(luma), colour = flat brand colour.
"""
import os
import subprocess
import sys

import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from edl import UPLOADS, LOGO_IMG, LOGO_ANIM  # noqa: E402

OUT = os.path.join(ROOT, "assets/logo")
os.makedirs(OUT, exist_ok=True)


def key(gray, lo=0.07, hi=0.85):
    return np.clip((gray - lo) / (hi - lo), 0, 1)


def export_png():
    im = cv2.imread(os.path.join(UPLOADS, LOGO_IMG), cv2.IMREAD_GRAYSCALE).astype(np.float32) / 255
    im = cv2.resize(im, None, fx=2, fy=2, interpolation=cv2.INTER_LANCZOS4)  # 2048 px
    im = cv2.bilateralFilter(im, 5, 0.08, 3)                                   # tame JPEG noise
    a = key(im)
    a[a < 0.02] = 0
    ys, xs = np.nonzero(a > 0.05)
    pad = 60
    y0, y1 = max(0, ys.min() - pad), min(a.shape[0], ys.max() + pad)
    x0, x1 = max(0, xs.min() - pad), min(a.shape[1], xs.max() + pad)
    a = a[y0:y1, x0:x1]
    for name, rgb in [("white", (255, 255, 255)), ("maroon", (104, 14, 30))]:
        out = np.zeros(a.shape + (4,), np.uint8)
        out[..., 0], out[..., 1], out[..., 2] = rgb[2], rgb[1], rgb[0]   # BGR
        out[..., 3] = (a * 255 + 0.5).astype(np.uint8)
        p = os.path.join(OUT, f"wansye_iraab_logo_{name}.png")
        cv2.imwrite(p, out)
        print("wrote", p, out.shape)


def export_anim():
    src = os.path.join(UPLOADS, LOGO_ANIM)
    # white logo; alpha from luma levels (bg ~ 9/255)
    alpha = "lutyuv=y='clip((val-18)*255/(204-18),0,255)'"
    fc = (f"[0:v]trim=start=5.6,setpts=PTS-STARTPTS,format=yuv444p,split[a][c];"
          f"[a]{alpha},extractplanes=y[al];"
          f"[c]lutyuv=y=255:u=128:v=128[col];"
          f"[col][al]alphamerge,format=yuva444p10le[v]")
    mov = os.path.join(OUT, "wansye_iraab_logo_animation_alpha.mov")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-filter_complex", fc,
                    "-map", "[v]", "-c:v", "prores_ks", "-profile:v", "4444",
                    "-pix_fmt", "yuva444p10le", "-alpha_bits", "16", mov], check=True)
    print("wrote", mov)
    webm = os.path.join(OUT, "wansye_iraab_logo_animation_alpha.webm")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", mov, "-c:v", "libvpx-vp9",
                    "-pix_fmt", "yuva420p", "-b:v", "0", "-crf", "24", "-row-mt", "1",
                    "-auto-alt-ref", "0", webm], check=True)
    print("wrote", webm)


if __name__ == "__main__":
    export_png()
    export_anim()
