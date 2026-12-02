#!/usr/bin/env python3
"""
Kurung "Dior-style" ad renderer, v2 (restrained, camera-clean grade + Dior audio).

Changes vs v1 (client feedback):
  * Kurung locked to its TRUE dark maroon (measured from the indoor clips: H 348-350°, S ~0.78, V ~0.35);
    every shot is measured and pulled to that target, so no chilli-red / magenta drift.
  * Neutral white balance (no warm/yellow target), normal exposure, gentle curve, no split-toning.
  * Anti "pecah-pecah": spp de-block + light temporal denoise BEFORE upscaling; no grain;
    tiny clarity; edge-masked sharpening only; punch-ins capped (<=1.3x) on low-res clips.
  * Cuts placed on the Dior track's accents (124 BPM, cut every 2 accents ~0.97 s), breakdown = one slow shot.
  * Ending: last smile -> soft defocus-dissolve on the swell's end (15.63 s) straight into the logo's
    needle frame (no globe/map, no cut to black); "WANSYE IRAAB" sews in on the outro's beat.
  * Dior audio used as soundtrack; soft outro extended on-beat, loudness-normalised, faded with the picture.
"""
import argparse, json, os, subprocess, tempfile
import numpy as np
import cv2
import makeup_match as mm

W, H, FPS = 1080, 1920, 30

SRC = {
    "BEAD":  "46112001-7594294781824787303.mp4",
    "LAKE":  "c2498167-8836667524070991991.mp4",
    "CURT":  "0a72a168-5979908955659683028.mov",
    "PEEK":  "38a5aa61-5979908955659683028.mov",
    "PORCH": "10d20aa0-8097109851980483896.mp4",
    "GLASS": "64ef2cd4-3616090711182932682.mp4",
    "LOGO":  "29d65c7e-wansye-iraab-couture-logo-1920x1080.mp4",
    "DIOR":  "a783f251-5772182296585536241.mp4",
}

# frames @30fps. Cut points sit on the Dior track accents:
# 0 | 1.33 | 2.30 | 3.27 | 4.23 | 5.20 | 6.17 | 7.13 | 8.10 | 9.57 | 10.53 | (breakdown) 12.47 | 13.43 | 14.40 | 15.13 | logo dissolve 15.63
SHOTS = [
    dict(n=1,  f=40, src="BEAD",  ss=6.85,  z=1.06, z1=1.18, cx=0.50, cy=0.58, note="beading macro open"),
    dict(n=2,  f=29, src="PEEK",  ss=0.40,  z=1.00, z1=1.03, cx=0.50, cy=0.63, note="steps out of curtain (calm)"),
    dict(n=3,  f=29, src="PEEK",  ss=1.70,  z=1.28, z1=1.30, cx=0.44, cy=0.55, note="calm model gaze"),
    dict(n=4,  f=29, src="BEAD",  ss=4.60,  z=1.00, z1=1.07, cx=0.50, cy=0.52, note="beading + sleeve"),
    dict(n=5,  f=29, src="PEEK",  ss=3.95,  z=1.10, z1=1.13, cx=0.46, cy=0.60, note="wave + natural smile"),
    dict(n=6,  f=29, src="LAKE",  ss=0.10,  z=1.00, z1=1.04, cx=0.50, cy=0.50, note="lakeside full look (calm)"),
    dict(n=7,  f=29, src="LAKE",  ss=2.00,  z=1.28, z1=1.31, cx=0.50, cy=0.48, note="side glance over water"),
    dict(n=8,  f=29, src="PORCH", ss=18.50, z=1.04, z1=1.09, cx=0.50, cy=0.64, note="hands on beading, eye contact"),
    dict(n=9,  f=44, tri=[
        dict(src="BEAD", ss=6.60, cx=0.50, cy=0.60, zw=1.00),
        dict(src="GLASS", ss=50.40, cx=0.50, cy=0.49, zw=1.00),   # smile (shawl fully down)
        dict(src="LAKE", ss=2.40, cx=0.50, cy=0.46, zw=1.15),
    ], note="Dior triptych: beading / smile / glance"),
    dict(n=10, f=29, src="GLASS", ss=47.50, z=1.00, z1=1.04, cx=0.50, cy=0.63, note="joyful smile"),
    dict(n=11, f=58, src="GLASS", ss=24.00, z=1.00, z1=1.06, cx=0.50, cy=0.63, note="breakdown: graceful turn (calm)"),
    dict(n=12, f=29, src="GLASS", ss=49.40, z=1.18, z1=1.22, cx=0.50, cy=0.57, note="beat returns: laughing glance"),
    dict(n=13, f=29, src="CURT",  ss=16.00, z=1.18, z1=1.25, cx=0.50, cy=0.66, note="hands framing beading"),
    dict(n=14, f=22, src="CURT",  ss=18.90, z=1.22, z1=1.25, cx=0.45, cy=0.58, note="calm side profile"),
    dict(n=15, f=28, src="CURT",  ss=21.15, z=1.00, z1=1.05, cx=0.50, cy=0.42, note="close-up smile -> dissolve", last=True),
]
DISSOLVE_F = 13            # 15.63 s -> 16.07 s (swell end -> outro's first beat)
LOGO_IN = 6.10             # needle already formed; globe & map skipped
END_F = 630                # 21.00 s total
FADE_OUT_F = 12            # final fade to black with the music

# face "makeup match" -> same bright skin + coral-rose lips as the curtain clips (reference = shot 3)
FACE_MATCH = {"LAKE": dict(skin_k=0.95, lip_k=1.0, lift=3.0),    # tree shade: darker, greyer, pale lips
              "PORCH": dict(skin_k=0.90, lip_k=0.95, lift=1.0)}   # darker face, nude lips
FACE_REF_SHOT = 3

# maroon target (measured from the un-graded indoor clips)
MAROON = dict(h=348.0, s=0.76, v=0.34)

# ---------------------------------------------------------------- io
def probe_size(path):
    out = subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0",
                                   "-show_entries", "stream=width,height", "-of", "json", path])
    s = json.loads(out)["streams"][0]
    return s["width"], s["height"]

def read_frames(path, ss, nframes, clean=True):
    w, h = probe_size(path)
    vf = (f"spp=5:4,hqdn3d=2:1.5:4:3,fps={FPS}" if clean else f"fps={FPS}")
    # start 0.3 s early so the temporal denoiser is warmed up, then drop those frames
    pre = min(0.3, ss)
    cmd = ["ffmpeg", "-v", "error", "-ss", f"{ss - pre:.3f}", "-t", f"{nframes / FPS + pre + 0.25:.3f}",
           "-i", path, "-vf", vf, "-pix_fmt", "bgr24", "-f", "rawvideo", "-"]
    raw = subprocess.run(cmd, stdout=subprocess.PIPE, check=True).stdout
    n = len(raw) // (w * h * 3)
    fr = np.frombuffer(raw, np.uint8)[: n * w * h * 3].reshape(n, h, w, 3)
    skip = int(round(pre * FPS))
    fr = fr[skip: skip + nframes]
    if len(fr) < nframes:
        raise RuntimeError(f"{path} @ {ss}: only {len(fr)}/{nframes} frames")
    return fr

_SR = None
def sr2x(img):
    global _SR
    if _SR is None:
        _SR = cv2.dnn_superres.DnnSuperResImpl_create()
        _SR.readModel(os.path.join(os.path.dirname(os.path.abspath(__file__)), "models", "FSRCNN_x2.pb"))
        _SR.setModel("fsrcnn", 2)
    return _SR.upsample(img)

def crop_rect(sw, sh, aspect, z, cx, cy):
    if sw / sh > aspect:
        ch = sh; cw = sh * aspect
    else:
        cw = sw; ch = sw / aspect
    cw /= z; ch /= z
    x0 = np.clip(cx * sw - cw / 2, 0, sw - cw)
    y0 = np.clip(cy * sh - ch / 2, 0, sh - ch)
    return x0, y0, cw, ch

def crop_to(frame, rect, ow, oh):
    x0, y0, cw, ch = rect
    M = np.float32([[(ow / 2) / cw, 0, -x0 * (ow / 2) / cw],
                    [0, (oh / 2) / ch, -y0 * (oh / 2) / ch]])
    half = cv2.warpAffine(frame, M, (ow // 2, oh // 2), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
    up = sr2x(half)
    if up.shape[1] != ow or up.shape[0] != oh:
        up = cv2.resize(up, (ow, oh), interpolation=cv2.INTER_CUBIC)
    return up

# ---------------------------------------------------------------- colour
def make_wb(img):
    """neutral white balance + normal exposure from bright low-saturation pixels (walls/curtain/sky)."""
    f = img.astype(np.float32) / 255.0
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    s = hsv[..., 1] / 255.0; v = hsv[..., 2] / 255.0
    m = (s < 0.14) & (v > np.percentile(v, 55)) & (v < 0.97)
    if m.sum() < 500:
        m = v > np.percentile(v, 70)
    mean = f[m].mean(axis=0)
    gains = mean.mean() / np.maximum(mean, 1e-3)          # pure neutral (no warm target)
    gains = np.clip(gains, 0.9, 1.1)
    lum = float((mean * gains).mean())
    expo = np.clip(0.80 / max(lum, 1e-3), 0.92, 1.30)     # normal, not blown-out bright
    return (gains * expo).astype(np.float32)

def tone_curve(x):
    x = np.clip(x, 0, None)
    k = 0.78
    y = np.where(x < k, x, k + (1 - k) * np.tanh((x - k) / (1.12 - k) * 1.2) / np.tanh(1.2))
    y = np.clip(y, 0, 1)
    y = y - 0.015 * np.sin(2 * np.pi * y)                 # very gentle S: natural camera contrast
    return np.clip(0.018 + y * (0.99 - 0.018), 0, 1)

LUT_Y = tone_curve(np.linspace(0, 1.25, 4096)).astype(np.float32)
def apply_curve(f):
    return LUT_Y[np.clip(f * (4095 / 1.25), 0, 4095).astype(np.int32)]

def skin_mask(bgr8):
    hsv = cv2.cvtColor(bgr8, cv2.COLOR_BGR2HSV).astype(np.float32)
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    ycc = cv2.cvtColor(bgr8, cv2.COLOR_BGR2YCrCb).astype(np.float32)
    cr, cb = ycc[..., 1], ycc[..., 2]
    m = ((cr > 135) & (cr < 170) & (cb > 85) & (cb < 128) &
         (h >= 3) & (h <= 24) & (s > 35) & (s < 160) & (v > 100)).astype(np.float32)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    return np.clip(cv2.GaussianBlur(m, (0, 0), 6) * 1.3, 0, 1)

def maroon_mask(H_, S_, V_, nsk):
    red = ((H_ > 300) | (H_ < 14)).astype(np.float32)
    w = np.clip((S_ - 0.48) / 0.15, 0, 1) * np.clip((V_ - 0.05) / 0.06, 0, 1)   # lips (S<0.55) stay untouched
    return cv2.GaussianBlur(red * w * nsk, (0, 0), 1.2)

def base_grade(frame, wb):
    """everything except the maroon lock. returns float BGR 0..1 and skin mask."""
    f = frame.astype(np.float32) / 255.0 * wb[None, None, :]
    sm = skin_mask(np.clip(f * 255, 0, 255).astype(np.uint8))[..., None]
    # bright, fresh, natural skin (no-makeup): light soften, small lift, -5% sat, no tint
    soft = cv2.bilateralFilter(f, 7, 0.05, 5)
    f = f * (1 - 0.30 * sm) + soft * (0.30 * sm)
    lum = f.mean(axis=2, keepdims=True)
    skin = (lum + (f - lum) * 0.95) * 1.06 + 0.01
    f = f * (1 - sm) + skin * sm
    f = apply_curve(f)
    return f, sm

def measure_maroon(f, sm):
    hsv = cv2.cvtColor(np.clip(f, 0, 1).astype(np.float32), cv2.COLOR_BGR2HSV)
    H_, S_, V_ = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    m = maroon_mask(H_, S_, V_, 1 - sm[..., 0]) > 0.6
    if m.mean() < 0.005:
        return (0.0, 1.0, 1.0)
    h = H_[m]; h = np.where(h > 180, h - 360, h)
    dh = float(np.clip((MAROON["h"] - 360) - np.median(h), -22, 22))
    sg = float(np.clip(MAROON["s"] / np.median(S_[m]), 0.80, 1.08))
    vg = float(np.clip(MAROON["v"] / np.median(V_[m]), 0.60, 1.10))
    return (dh, sg, vg)

def finish(f, sm, mc):
    nsk = 1 - sm[..., 0]
    hsv = cv2.cvtColor(np.clip(f, 0, 1).astype(np.float32), cv2.COLOR_BGR2HSV)
    H_, S_, V_ = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    # 1) lock kurung to true dark maroon
    if mc is not None:
        dh, sg, vg = mc
        rm = maroon_mask(H_, S_, V_, nsk)
        H_ = H_ + dh * rm
        S_ = S_ * (1 + (sg - 1) * rm)
        V_ = V_ * (1 + (vg - 1) * rm)
    # 2) background greens (green cast from glass/leaves): calmer, sage
    grn = ((H_ > 75) & (H_ < 170)).astype(np.float32)
    S_ = S_ * (1 - 0.30 * grn)
    # 3) gold beading: tiny luminance lift only
    gold = ((H_ > 28) & (H_ < 55) & (S_ > 0.35)).astype(np.float32) * nsk
    V_ = V_ * (1 + 0.04 * gold)
    f = cv2.cvtColor(np.dstack([np.mod(H_, 360), np.clip(S_, 0, 1), np.clip(V_, 0, 1)]).astype(np.float32),
                     cv2.COLOR_HSV2BGR)
    # 4) camera-clean sharpening on luminance, edges only (no halo, no noise boost)
    ycc = cv2.cvtColor(f, cv2.COLOR_BGR2YCrCb)
    Y = ycc[..., 0]
    gy = cv2.GaussianBlur(Y, (0, 0), 1.0)
    gm = np.sqrt(cv2.Sobel(gy, cv2.CV_32F, 1, 0) ** 2 + cv2.Sobel(gy, cv2.CV_32F, 0, 1) ** 2)
    em = cv2.GaussianBlur(np.clip((gm - 0.035) / 0.10, 0, 1), (0, 0), 1.0)
    det = np.clip(Y - cv2.GaussianBlur(Y, (0, 0), 1.0), -0.06, 0.06)
    clar = Y - cv2.GaussianBlur(Y, (0, 0), 10)
    Y = Y + det * em * (0.70 * nsk + 0.20 * (1 - nsk)) + clar * 0.07 * nsk
    ycc[..., 0] = Y
    return np.clip(cv2.cvtColor(ycc, cv2.COLOR_YCrCb2BGR), 0, 1)

_VIG = None
def vignette(f):
    global _VIG
    if _VIG is None:
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        r = np.sqrt(((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2)
        _VIG = (1 - 0.06 * np.clip(r - 0.6, 0, None) ** 1.6)[..., None].astype(np.float32)
    return f * _VIG

def ease(t):
    return 0.5 - 0.5 * np.cos(np.pi * np.clip(t, 0, 1))

# ---------------------------------------------------------------- shots
FACE_REF = None
def face_ref(srcdir):
    """measure the reference face look on the graded curtain close-up (shot 3)."""
    global FACE_REF
    if FACE_REF is None:
        s = next(x for x in SHOTS if x["n"] == FACE_REF_SHOT)
        fr = read_frames(os.path.join(srcdir, SRC[s["src"]]), s["ss"], 15)
        sh, sw = fr.shape[1:3]
        seq, _ = grade_seq(fr, lambda t: crop_rect(sw, sh, W / H, s["z"], s["cx"], s["cy"]), W, H)
        f = seq[-1]
        FACE_REF = mm.measure(f, mm.detect_face(f))
        print("face reference", {k: np.round(v, 1) for k, v in FACE_REF.items()}, flush=True)
    return FACE_REF

def grade_seq(frames, rect_fn, ow, oh, matcher=None):
    wb = mc = None; out = []
    n = len(frames)
    for i, fr in enumerate(frames):
        img = crop_to(fr, rect_fn(i / max(n - 1, 1)), ow, oh)
        if wb is None:
            wb = make_wb(img)
        f, sm = base_grade(img, wb)
        if mc is None:
            mc = measure_maroon(f, sm)
        g = finish(f, sm, mc)
        out.append(matcher(g) if matcher is not None else g)
    return out, mc

def render_shot(s, srcdir):
    if "tri" in s:
        ph = H // 3; panels = []; mcs = []
        for k, p in enumerate(s["tri"]):
            hgt = ph if k < 2 else H - 2 * ph
            fr = read_frames(os.path.join(srcdir, SRC[p["src"]]), p["ss"], s["f"])
            sh, sw = fr.shape[1:3]
            fm = (mm.FaceMatcher(face_ref(srcdir), min_size=36, **FACE_MATCH[p["src"]])
                  if p["src"] in FACE_MATCH else None)
            seq, mc = grade_seq(fr, lambda t, p=p, sw=sw, sh=sh, hgt=hgt:
                                crop_rect(sw, sh, W / hgt, p["zw"] * (1 + 0.04 * ease(t)), p["cx"], p["cy"]), W, hgt, fm)
            panels.append(seq); mcs.append(mc)
        out = []
        for i in range(s["f"]):
            f = np.vstack([panels[0][i], panels[1][i], panels[2][i]])
            f[ph - 2:ph + 2] = 0.96; f[2 * ph - 2:2 * ph + 2] = 0.96
            out.append(vignette(f))
        return out, mcs
    fr = read_frames(os.path.join(srcdir, SRC[s["src"]]), s["ss"], s["f"])
    sh, sw = fr.shape[1:3]
    fm = mm.FaceMatcher(face_ref(srcdir), **FACE_MATCH[s["src"]]) if s["src"] in FACE_MATCH else None
    seq, mc = grade_seq(fr, lambda t: crop_rect(sw, sh, W / H, s["z"] + (s["z1"] - s["z"]) * ease(t), s["cx"], s["cy"]), W, H, fm)
    return [vignette(f) for f in seq], mc

def logo_frames(srcdir, nframes):
    path = os.path.join(srcdir, SRC["LOGO"])
    fr = read_frames(path, LOGO_IN, nframes, clean=False)
    lh = int(round(fr.shape[1] * W / fr.shape[2]))
    ref = fr[-1]
    bg = np.median(np.concatenate([ref[:20].reshape(-1, 3), ref[-20:].reshape(-1, 3)]), axis=0).astype(np.float32) / 255
    y0 = (H - lh) // 2
    out = []
    for f in fr:
        c = np.empty((H, W, 3), np.float32); c[:] = bg
        c[y0:y0 + lh] = cv2.resize(f, (W, lh), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
        out.append(c)
    return out

def build_audio(srcdir, out_wav, total_s):
    """Dior track 0-18.49 s, then its soft outro bar (16.56-18.49) repeated on-beat, loudness-normalised, faded."""
    dior = os.path.join(srcdir, SRC["DIOR"])
    fade_st = total_s - FADE_OUT_F / FPS - 0.9
    x = 0.015   # micro-fades at the on-beat joins (no clicks)
    fc = (f"[0:a]atrim=0:18.49,asetpts=PTS-STARTPTS,afade=t=out:st={18.49 - x}:d={x}[a];"
          f"[1:a]atrim=16.56:18.49,asetpts=PTS-STARTPTS,afade=t=in:d={x},afade=t=out:st={1.93 - x}:d={x}[b];"
          f"[2:a]atrim=16.56:18.49,asetpts=PTS-STARTPTS,afade=t=in:d={x}[c];"
          "[a][b][c]concat=n=3:v=0:a=1[abc];"
          f"[abc]atrim=0:{total_s:.3f},afade=t=in:d=0.03,afade=t=out:st={fade_st:.3f}:d={total_s - fade_st:.3f},"
          "loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[out]")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", dior, "-i", dior, "-i", dior, "-filter_complex", fc,
                    "-map", "[out]", "-ac", "2", out_wav], check=True)

def mux(v, wav, out):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", v, "-i", wav, "-map", "0:v", "-map", "1:a",
                    "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", out], check=True)

def to8(f):
    return (np.clip(f, 0, 1) * 255 + 0.5).astype(np.uint8)

# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", required=True)
    ap.add_argument("--out", default="kurung_dior_ad_v2.mp4")
    ap.add_argument("--stills")
    ap.add_argument("--only", type=int, nargs="*")
    ap.add_argument("--remux", help="existing silent video: only rebuild audio and mux")
    a = ap.parse_args()

    if a.stills:
        os.makedirs(a.stills, exist_ok=True)
        for s in SHOTS:
            if a.only and s["n"] not in a.only:
                continue
            s2 = dict(s); s2["f"] = min(s["f"], 12)
            fr, mc = render_shot(s2, a.src)
            cv2.imwrite(os.path.join(a.stills, f"shot{s['n']:02d}.jpg"), to8(fr[len(fr) // 2]), [cv2.IMWRITE_JPEG_QUALITY, 92])
            print("still", s["n"], "maroon corr", mc, flush=True)
        return

    tmp = tempfile.mkdtemp()
    vtmp = os.path.join(tmp, "v.mp4"); atmp = os.path.join(tmp, "a.wav")
    if a.remux:
        build_audio(a.src, atmp, END_F / FPS)
        mux(a.remux, atmp, a.out); print("done", a.out); return
    enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24",
                            "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                            "-c:v", "libx264", "-preset", "slow", "-crf", "15", "-tune", "film",
                            "-x264-params", "aq-mode=3:deblock=-1,-1",
                            "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709",
                            "-color_trc", "bt709", vtmp], stdin=subprocess.PIPE)
    t = 0
    for s in SHOTS:
        fr, mc = render_shot(s, a.src)
        if s.get("last"):
            n_logo = END_F - (t + len(fr) - DISSOLVE_F)
            logo = logo_frames(a.src, n_logo)
            body = fr[:-DISSOLVE_F]; tail = fr[-DISSOLVE_F:]
            for f in body:
                enc.stdin.write(to8(f).tobytes())
            # defocus-dissolve: face softly blurs + lifts out while the logo needle fades in
            for i, f in enumerate(tail):
                k = ease((i + 1) / (DISSOLVE_F + 1))
                b = cv2.GaussianBlur(f, (0, 0), 0.5 + 9 * k)
                enc.stdin.write(to8(b * (1 - k) + logo[i] * k).tobytes())
            for j, f in enumerate(logo[DISSOLVE_F:]):
                left = len(logo) - DISSOLVE_F - j
                if left <= FADE_OUT_F:
                    f = f * ease((left - 1) / FADE_OUT_F)
                enc.stdin.write(to8(f).tobytes())
            t = END_F
            print(f"shot {s['n']:2d} + logo  end t={t / FPS:.2f}s  {s['note']}", flush=True)
        else:
            for f in fr:
                enc.stdin.write(to8(f).tobytes())
            t += len(fr)
            print(f"shot {s['n']:2d}  {len(fr):3d}f  t={t / FPS:5.2f}s  maroon={tuple(np.round(mc, 2)) if not isinstance(mc, list) else '3 panels'}  {s['note']}", flush=True)
    enc.stdin.close(); enc.wait()

    build_audio(a.src, atmp, END_F / FPS)
    mux(vtmp, atmp, a.out)
    print("done", a.out, flush=True)

if __name__ == "__main__":
    main()
