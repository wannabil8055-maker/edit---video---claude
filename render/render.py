#!/usr/bin/env python3
"""
Kurung "Dior-style" ad renderer.

Pipeline per shot:
  ffmpeg decode (trim, 30fps)  ->  9:16 crop / slow push-in  ->  FSRCNN x2 AI upscale
  ->  per-shot white balance + exposure (neutral-referenced, no flicker)
  ->  skin mask: brighten, soften, de-saturate slightly ("no-makeup" glow)
  ->  global grade: airy matte curve, crimson kurung, sage greens, gold beading clarity
  ->  luminance sharpen (stronger off-skin), fine grain, soft vignette
  ->  ffmpeg encode (H.264 1080x1920 30fps)
Then logo animation outro.

Usage:
  python3 render.py --src <uploads dir> --out out.mp4 [--stills dir] [--only N]
"""
import argparse, json, os, subprocess, sys
import numpy as np
import cv2

W, H, FPS = 1080, 1920, 30

# ---------------------------------------------------------------- shot list
SRC = {
    "BEAD":  "46112001-7594294781824787303.mp4",   # lakeside beading close-up (720x1280)
    "LAKE":  "c2498167-8836667524070991991.mp4",   # lakeside full look (720x1280)
    "CURT":  "0a72a168-5979908955659683028.mov",   # white curtain posing (534x1280)
    "PEEK":  "38a5aa61-5979908955659683028.mov",   # curtain peek / wave (534x1280)
    "PORCH": "10d20aa0-8097109851980483896.mp4",   # white door porch (534x1280)
    "GLASS": "64ef2cd4-3616090711182932682.mp4",   # glass door / twirls (534x1280)
    "LOGO":  "29d65c7e-wansye-iraab-couture-logo-1920x1080.mp4",
}

# z = zoom relative to the largest 9:16 crop; z1 = end zoom (push-in); cx/cy = crop centre (0..1 of source)
SHOTS = [
    dict(n=1,  src="BEAD",  ss=7.00,  d=1.30, z=1.10, z1=1.28, cx=0.50, cy=0.58, note="beading macro open, calm"),
    dict(n=2,  src="PEEK",  ss=0.40,  d=1.20, z=1.00, z1=1.04, cx=0.50, cy=0.63, note="steps out of curtain"),
    dict(n=3,  src="PEEK",  ss=1.70,  d=0.90, z=1.60, z1=1.66, cx=0.43, cy=0.52, note="calm model gaze, close"),
    dict(n=4,  src="CURT",  ss=2.00,  d=1.00, z=1.70, z1=1.80, cx=0.50, cy=0.79, note="beading panel detail"),
    dict(n=5,  src="PEEK",  ss=3.90,  d=1.30, z=1.15, z1=1.20, cx=0.45, cy=0.60, note="wave + natural smile", flash_in=True),
    dict(n=6,  src="LAKE",  ss=0.00,  d=1.20, z=1.00, z1=1.06, cx=0.50, cy=0.50, note="lakeside full look, calm"),
    dict(n=7,  src="LAKE",  ss=2.00,  d=1.00, z=1.35, z1=1.40, cx=0.50, cy=0.48, note="glance over the water"),
    dict(n=8,  src="BEAD",  ss=4.60,  d=1.10, z=1.00, z1=1.10, cx=0.50, cy=0.52, note="beading + sleeve flare"),
    dict(n=9,  src="GLASS", ss=24.00, d=1.50, z=1.00, z1=1.05, cx=0.50, cy=0.63, note="graceful turn, sleeve"),
    dict(n=10, src="PORCH", ss=18.50, d=1.20, z=1.05, z1=1.12, cx=0.50, cy=0.64, note="hands on beading, eye contact"),
    dict(n=11, tri=[
        dict(src="BEAD", ss=6.60, cx=0.50, cy=0.60, zw=1.00),   # beading band
        dict(src="PEEK", ss=4.60, cx=0.42, cy=0.47, zw=1.00),   # smile band
        dict(src="LAKE", ss=2.40, cx=0.50, cy=0.46, zw=1.25),   # glance band
    ], d=1.50, note="Dior triptych collage"),
    dict(n=12, src="GLASS", ss=47.50, d=1.40, z=1.00, z1=1.05, cx=0.50, cy=0.63, note="joyful smile, arms open"),
    dict(n=13, src="GLASS", ss=49.40, d=1.00, z=1.25, z1=1.30, cx=0.50, cy=0.57, note="laughing glance"),
    dict(n=14, src="CURT",  ss=16.00, d=1.20, z=1.25, z1=1.35, cx=0.50, cy=0.66, note="hands framing beading"),
    dict(n=15, src="CURT",  ss=18.80, d=1.10, z=1.30, z1=1.36, cx=0.45, cy=0.58, note="calm side profile"),
    dict(n=16, src="CURT",  ss=21.20, d=0.95, z=1.00, z1=1.04, cx=0.50, cy=0.42, note="close-up smile to camera"),
]
# per-source hue fix for the kurung red (degrees); lakeside phone clips render it magenta
RED_ROT = {"BEAD": 19.0, "LAKE": 8.0}

LOGO = dict(ss=3.5, d=9.5, fade_in=0.45)

# ---------------------------------------------------------------- helpers
def probe_size(path):
    out = subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0",
                                   "-show_entries", "stream=width,height", "-of", "json", path])
    s = json.loads(out)["streams"][0]
    return s["width"], s["height"]

def read_frames(path, ss, d):
    w, h = probe_size(path)
    cmd = ["ffmpeg", "-v", "error", "-ss", f"{ss:.3f}", "-t", f"{d + 0.2:.3f}", "-i", path,
           "-vf", f"hqdn3d=2.5:2:5:4,fps={FPS}", "-pix_fmt", "bgr24", "-f", "rawvideo", "-"]
    raw = subprocess.run(cmd, stdout=subprocess.PIPE, check=True).stdout
    n = len(raw) // (w * h * 3)
    fr = np.frombuffer(raw, np.uint8)[: n * w * h * 3].reshape(n, h, w, 3)
    need = int(round(d * FPS))
    return fr[:need]

_SR = None
def sr2x(img):
    global _SR
    if _SR is None:
        _SR = cv2.dnn_superres.DnnSuperResImpl_create()
        _SR.readModel(os.path.join(os.path.dirname(os.path.abspath(__file__)), "models", "FSRCNN_x2.pb"))
        _SR.setModel("fsrcnn", 2)
    return _SR.upsample(img)

def crop_rect(sw, sh, aspect, z, cx, cy):
    """largest crop of `aspect` (w/h) that fits, divided by zoom z, centred at cx,cy (clamped)."""
    if sw / sh > aspect:
        ch = sh; cw = sh * aspect
    else:
        cw = sw; ch = sw / aspect
    cw /= z; ch /= z
    x0 = np.clip(cx * sw - cw / 2, 0, sw - cw)
    y0 = np.clip(cy * sh - ch / 2, 0, sh - ch)
    return x0, y0, cw, ch

def crop_to(frame, rect, ow, oh):
    """sub-pixel crop -> AI upscale -> exact output size."""
    x0, y0, cw, ch = rect
    # crop at half the output size (so FSRCNN x2 lands on ow x oh)
    M = np.float32([[ (ow / 2) / cw, 0, -x0 * (ow / 2) / cw],
                    [0, (oh / 2) / ch, -y0 * (oh / 2) / ch]])
    half = cv2.warpAffine(frame, M, (ow // 2, oh // 2), flags=cv2.INTER_LANCZOS4,
                          borderMode=cv2.BORDER_REFLECT)
    up = sr2x(half)
    if up.shape[1] != ow or up.shape[0] != oh:
        up = cv2.resize(up, (ow, oh), interpolation=cv2.INTER_LANCZOS4)
    return up

# ---------------------------------------------------------------- colour
def neutral_stats(img):
    """mean BGR of bright, low-saturation pixels (walls, curtain, sky) -> WB + exposure reference."""
    f = img.astype(np.float32) / 255.0
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    s = hsv[..., 1] / 255.0; v = hsv[..., 2] / 255.0
    m = (s < 0.16) & (v > np.percentile(v, 55)) & (v < 0.98)
    if m.sum() < 500:
        m = v > np.percentile(v, 70)
    return f[m].mean(axis=0), np.percentile(v, 99.0)

def make_wb(img):
    mean_bgr, p99 = neutral_stats(img)
    target = np.array([0.965, 0.985, 1.0])          # B,G,R  -> clean, a hair warm white
    g = mean_bgr.mean()
    gains = (target * g) / np.maximum(mean_bgr, 1e-3)
    gains /= gains.max() / 1.0 if gains.max() > 1.25 else 1.0
    # exposure: put the neutrals at ~0.86 (bright, airy, but highlights still roll off)
    lum = float((mean_bgr * gains).mean())
    expo = np.clip(0.86 / max(lum, 1e-3), 0.85, 1.65)
    return (gains * expo).astype(np.float32)

def tone_curve(x):
    """airy, soft-matte film curve: lifted blacks, gentle S, smooth highlight shoulder."""
    x = np.clip(x, 0, None)
    k = 0.70                                            # highlight knee: 1.15 input lands on 1.0
    y = np.where(x < k, x, k + (1 - k) * np.tanh((x - k) / (1.15 - k) * 1.3) / np.tanh(1.3))
    y = np.clip(y, 0, 1)
    y = y - 0.028 * np.sin(2 * np.pi * y)              # gentle S (deeper lows, brighter highs)
    return np.clip(0.035 + y * (0.985 - 0.035), 0, 1)  # matte black 0.035, white 0.985

LUT_X = np.linspace(0, 1.25, 4096).astype(np.float32)
LUT_Y = tone_curve(LUT_X).astype(np.float32)

def apply_curve(f):
    idx = np.clip(f * (4095 / 1.25), 0, 4095).astype(np.int32)
    return LUT_Y[idx]

def skin_mask(bgr8):
    hsv = cv2.cvtColor(bgr8, cv2.COLOR_BGR2HSV).astype(np.float32)
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    ycc = cv2.cvtColor(bgr8, cv2.COLOR_BGR2YCrCb).astype(np.float32)
    cr, cb = ycc[..., 1], ycc[..., 2]
    # classic YCrCb skin box, tightened to exclude the deep crimson kurung (very high sat, low V)
    m = ((cr > 135) & (cr < 172) & (cb > 85) & (cb < 128) &
         (h >= 2) & (h <= 24) & (s > 35) & (s < 165) & (v > 95)).astype(np.float32)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    m = cv2.GaussianBlur(m, (0, 0), 6)
    return np.clip(m * 1.3, 0, 1)

def grade(frame, wb, rng, red_rot=0.0):
    f = frame.astype(np.float32) / 255.0
    f = f * wb[None, None, :]                                  # per-shot WB + exposure

    sm = skin_mask(np.clip(f * 255, 0, 255).astype(np.uint8))[..., None]

    # ---- skin: "no-makeup" glow -> soften texture, +brightness, slightly less saturation, peachy-rosy
    soft = cv2.bilateralFilter(f, 9, 0.06, 7)
    f = f * (1 - 0.45 * sm) + soft * (0.45 * sm)
    lum = f.mean(axis=2, keepdims=True)
    skin = lum + (f - lum) * 0.88                              # -12% sat on skin
    skin = skin * 1.10 + 0.02                                  # +brightness
    skin = skin * np.array([0.985, 1.0, 1.02], np.float32)     # tiny rosy-peach warmth (B,G,R)
    f = f * (1 - sm) + skin * sm

    # ---- tone
    f = apply_curve(f)

    # ---- selective colour in HSV (8-bit OpenCV hue 0..180)
    hsv = cv2.cvtColor(np.clip(f, 0, 1), cv2.COLOR_BGR2HSV)    # float: H 0..360, S/V 0..1
    H_, S_, V_ = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    nsk = 1 - sm[..., 0]
    # kurung crimson: reds/magentas -> deepen slightly, rich not neon
    red = ((H_ > 290) | (H_ < 12)).astype(np.float32) * nsk * (S_ > 0.25)
    red = cv2.GaussianBlur(red, (0, 0), 1.5)
    H_ = H_ + red_rot * red                                    # unify magenta-ish clips to true crimson
    S_ = S_ * (1 + 0.06 * red); V_ = V_ * (1 - 0.03 * red)
    H_ = np.where(red > 0.5, np.where(H_ > 300, H_ - 2.0, H_ + 0.0), H_)
    # gold beading / yellow-orange (non-skin): pop luminance a bit
    gold = ((H_ > 28) & (H_ < 55) & (S_ > 0.30)).astype(np.float32) * nsk
    V_ = V_ * (1 + 0.07 * gold)
    # foliage & glass greens: desaturate + shift to sage so the olive hijab stays, background calms
    grn = ((H_ > 75) & (H_ < 170)).astype(np.float32)
    S_ = S_ * (1 - 0.40 * grn); H_ = H_ + 6 * grn
    # overall: global vibrance (protect already-saturated)
    S_ = S_ + (1 - S_) * S_ * 0.10 * nsk
    hsv = np.dstack([np.mod(H_, 360), np.clip(S_, 0, 1), np.clip(V_, 0, 1)])
    f = cv2.cvtColor(hsv.astype(np.float32), cv2.COLOR_HSV2BGR)

    # ---- clarity + sharpening on luminance (strong on fabric/beading, light on skin)
    ycc = cv2.cvtColor(f, cv2.COLOR_BGR2YCrCb)
    Y = ycc[..., 0]
    clar = Y - cv2.GaussianBlur(Y, (0, 0), 12)                 # clarity (local contrast)
    det = Y - cv2.GaussianBlur(Y, (0, 0), 1.1)                 # fine detail
    amt_c = 0.22 * nsk + 0.04 * (1 - nsk)
    gy = cv2.GaussianBlur(Y, (0, 0), 1.0)
    gm = np.sqrt(cv2.Sobel(gy, cv2.CV_32F, 1, 0) ** 2 + cv2.Sobel(gy, cv2.CV_32F, 0, 1) ** 2)
    emask = np.clip((gm - 0.03) / 0.09, 0, 1)                  # "Masking": sharpen edges only, not flat noise
    emask = cv2.GaussianBlur(emask, (0, 0), 1.0)
    amt_d = (0.95 * nsk + 0.25 * (1 - nsk)) * emask
    Y = Y + clar * amt_c + np.clip(det, -0.08, 0.08) * amt_d
    ycc[..., 0] = Y
    f = cv2.cvtColor(ycc, cv2.COLOR_YCrCb2BGR)

    # ---- fine grain (sensor feel) + soft vignette
    hh, ww = f.shape[:2]
    g = rng.normal(0, 0.007, (hh // 2, ww // 2)).astype(np.float32)
    g = cv2.resize(g, (ww, hh), interpolation=cv2.INTER_LINEAR)[..., None]
    f = f + g * (0.6 + 0.4 * (1 - f.mean(axis=2, keepdims=True)))
    return np.clip(f, 0, 1)

_VIG = None
def vignette(f):
    global _VIG
    if _VIG is None:
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        r = np.sqrt(((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2)
        _VIG = (1 - 0.10 * np.clip(r - 0.55, 0, None) ** 1.6)[..., None].astype(np.float32)
    return f * _VIG

# ---------------------------------------------------------------- shots
def ease(t):
    return 0.5 - 0.5 * np.cos(np.pi * t)

def render_shot(shot, srcdir, rng):
    if "tri" in shot:
        return render_tri(shot, srcdir, rng)
    path = os.path.join(srcdir, SRC[shot["src"]])
    fr = read_frames(path, shot["ss"], shot["d"])
    sh, sw = fr.shape[1:3]
    n = len(fr)
    wb = None
    out = []
    for i, frame in enumerate(fr):
        t = ease(i / max(n - 1, 1))
        z = shot["z"] + (shot["z1"] - shot["z"]) * t
        rect = crop_to(frame, crop_rect(sw, sh, W / H, z, shot["cx"], shot["cy"]), W, H)
        if wb is None:
            wb = make_wb(rect)
        g = vignette(grade(rect, wb, rng, RED_ROT.get(shot["src"], 0.0)))
        out.append(g)
    return out

def render_tri(shot, srcdir, rng):
    ph = H // 3; ph_last = H - 2 * ph
    panels = []
    for k, p in enumerate(shot["tri"]):
        path = os.path.join(srcdir, SRC[p["src"]])
        fr = read_frames(path, p["ss"], shot["d"])
        sh, sw = fr.shape[1:3]
        hgt = ph if k < 2 else ph_last
        wb = None; seq = []
        for i, frame in enumerate(fr):
            t = ease(i / max(len(fr) - 1, 1))
            z = p["zw"] * (1 + 0.05 * t)
            rect = crop_to(frame, crop_rect(sw, sh, W / hgt, z, p["cx"], p["cy"]), W, hgt)
            if wb is None:
                wb = make_wb(rect)
            seq.append(grade(rect, wb, rng, RED_ROT.get(p["src"], 0.0)))
        panels.append(seq)
    n = min(len(s) for s in panels)
    out = []
    for i in range(n):
        f = np.vstack([panels[0][i], panels[1][i], panels[2][i]])
        f[ph - 2:ph + 2] = 0.97; f[2 * ph - 2:2 * ph + 2] = 0.97     # hairline ivory dividers
        out.append(vignette(f))
    return out

def render_logo(srcdir):
    path = os.path.join(srcdir, SRC["LOGO"])
    fr = read_frames(path, LOGO["ss"], LOGO["d"])
    lw = W; lh = int(round(fr.shape[1] * W / fr.shape[2]))
    # background colour = median of logo frame border, so the vertical canvas is seamless
    ref = fr[-1]
    border = np.concatenate([ref[:20].reshape(-1, 3), ref[-20:].reshape(-1, 3)])
    bg = np.median(border, axis=0).astype(np.float32) / 255.0
    out = []
    y0 = (H - lh) // 2
    for frame in fr:
        canvas = np.empty((H, W, 3), np.float32); canvas[:] = bg
        canvas[y0:y0 + lh] = cv2.resize(frame, (lw, lh), interpolation=cv2.INTER_AREA).astype(np.float32) / 255.0
        # feather the seam
        out.append(canvas)
    return out, bg

def flash(frames, n=4, at_start=True):
    """quick white flash (Dior-style accent) on first n frames."""
    for i in range(min(n, len(frames))):
        a = (1 - i / n) ** 1.5 * 0.85
        frames[i] = frames[i] * (1 - a) + a
    return frames

# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", required=True)
    ap.add_argument("--out", default="kurung_dior_ad.mp4")
    ap.add_argument("--stills", help="write first/mid frame of each shot as JPG and exit")
    ap.add_argument("--only", type=int, nargs="*")
    a = ap.parse_args()
    rng = np.random.default_rng(7)

    if a.stills:
        os.makedirs(a.stills, exist_ok=True)
        for s in SHOTS:
            if a.only and s["n"] not in a.only:
                continue
            s2 = dict(s); s2["d"] = min(s["d"], 1.0)
            fr = render_shot(s2, a.src, rng)
            cv2.imwrite(os.path.join(a.stills, f"shot{s['n']:02d}.jpg"),
                        (np.clip(fr[len(fr) // 2], 0, 1) * 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 90])
            print("still", s["n"], flush=True)
        return

    enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24",
                            "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                            "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-tune", "film",
                            "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709",
                            "-color_trc", "bt709", "-movflags", "+faststart", a.out], stdin=subprocess.PIPE)
    total = 0
    last = None
    for s in SHOTS:
        fr = render_shot(s, a.src, rng)
        if s.get("flash_in"):
            fr = flash(fr)
        for f in fr:
            enc.stdin.write((np.clip(f, 0, 1) * 255 + 0.5).astype(np.uint8).tobytes())
        total += len(fr); last = fr[-1]
        print(f"shot {s['n']:2d}  {len(fr):3d}f  t={total / FPS:5.2f}s  {s['note']}", flush=True)

    logo, bg = render_logo(a.src)
    nf = int(LOGO["fade_in"] * FPS)
    # dip: last shot -> logo background colour, then logo animation
    for i in range(nf):
        a_ = ease((i + 1) / nf)
        f = last * (1 - a_) + bg[None, None, :] * a_
        enc.stdin.write((np.clip(f, 0, 1) * 255 + 0.5).astype(np.uint8).tobytes())
    for f in logo:
        enc.stdin.write((np.clip(f, 0, 1) * 255 + 0.5).astype(np.uint8).tobytes())
    total += nf + len(logo)
    print(f"logo done  total={total / FPS:.2f}s", flush=True)
    enc.stdin.close(); enc.wait()

if __name__ == "__main__":
    main()
