#!/usr/bin/env python3
"""SAH Aluminium & Glass - logo sting renderer.

Renders 1920x1080 @ 60fps frames procedurally (numpy + cairo + PIL) and pipes
them into ffmpeg. Audio is produced by audio.py and muxed in by build.sh.

Storyboard
  0.10-0.46  glass/besi shard drops in (gravity, motion blur)
  0.46-0.82  snappy bounce (2 hops) + clinks, deep-blue refraction glint
  0.90-1.26  shard twists & morphs into a sharp geometric line
  1.26-1.62  line snaps (squeeze + flash) and expands to lockup width
  1.50-2.40  "SAH" rises out of the line, tagline drops out & tracks open
  2.40-3.30  bright besi shine sweeps right -> left across letters + glass edge
  3.30-5.00  calm settle / hold
"""
import math
import subprocess
import sys
from multiprocessing import Pool

import cairo
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter

W, H = 1920, 1080
FPS = 60
DUR = 5.0
NFRAMES = int(round(FPS * DUR))

BLUE = (0.035, 0.11, 0.34)       # deep dark blue
BLUE_HI = (0.10, 0.27, 0.66)     # same hue, lit core of the glint

FONT_SAH = "/usr/share/fonts/opentype/inter/InterDisplay-Black.otf"
FONT_SUB = "/usr/share/fonts/opentype/inter/InterDisplay-SemiBold.otf"

# ----------------------------------------------------------------- timing
T_DROP, T_LAND1, T_LAND2, T_LAND3 = 0.10, 0.46, 0.70, 0.82
T_GLINT0, T_GLINT1 = 0.49, 0.78
T_MORPH0, T_MORPH1 = 0.90, 1.26
T_SNAP0, T_SNAP1, T_SNAP2 = 1.26, 1.34, 1.62
T_SAH0, T_SAH1 = 1.48, 1.98
T_SUB0, T_SUB1 = 1.54, 2.04
T_TRACK0, T_TRACK1 = 1.54, 2.40
T_SHINE0, T_SHINE1 = 2.40, 3.30


# ----------------------------------------------------------------- easing
def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def prog(t, a, b):
    return clamp((t - a) / (b - a))


def lerp(a, b, s):
    return a + (b - a) * s


def ease_in_out_cubic(s):
    return 4 * s ** 3 if s < 0.5 else 1 - (-2 * s + 2) ** 3 / 2


def ease_out_cubic(s):
    return 1 - (1 - s) ** 3


def ease_in_cubic(s):
    return s ** 3


def ease_out_expo(s):
    return 1.0 if s >= 1 else 1 - 2 ** (-10 * s)


def ease_out_back(s, k=1.70158):
    c3 = k + 1
    return 1 + c3 * (s - 1) ** 3 + k * (s - 1) ** 2


def ease_in_out_sine(s):
    return -(math.cos(math.pi * s) - 1) / 2


def smoothstep(a, b, x):
    s = clamp((x - a) / (b - a))
    return s * s * (3 - 2 * s)


# ----------------------------------------------------------------- type
def make_glyphs(text, path, size):
    font = ImageFont.truetype(path, size)
    asc, desc = font.getmetrics()
    pad = 6
    glyphs, x = [], 0.0
    for i, ch in enumerate(text):
        adv = font.getlength(ch)
        kern = 0.0
        if i + 1 < len(text):
            nxt = text[i + 1]
            kern = font.getlength(ch + nxt) - adv - font.getlength(nxt)
        if ch != " ":
            img = Image.new("L", (int(adv) + 2 * pad + size // 3, asc + desc + 2 * pad), 0)
            ImageDraw.Draw(img).text((pad, pad + asc), ch, font=font, fill=255, anchor="ls")
            m = np.asarray(img, np.float32) / 255.0
            cols = np.where(m.max(0) > 0.02)[0]
            glyphs.append(dict(m=m, x=x - pad, idx=i, il=cols[0], ir=cols[-1] + 1))
        x += adv + kern
    baseline = pad + asc
    return glyphs, baseline


def ink_extent(glyphs, track):
    g0, g1 = glyphs[0], glyphs[-1]
    left = g0["x"] + g0["idx"] * track + g0["il"]
    right = g1["x"] + g1["idx"] * track + g1["ir"]
    return left, right


def compose_glyphs(glyphs, track, out_w, x_shift):
    """Lay glyphs on a strip with sub-pixel x positions."""
    gh = glyphs[0]["m"].shape[0]
    strip = np.zeros((gh, out_w), np.float32)
    for g in glyphs:
        x = g["x"] + g["idx"] * track + x_shift
        ix = int(math.floor(x))
        f = x - ix
        m = g["m"]
        w = m.shape[1]
        for off, wt in ((0, 1 - f), (1, f)):
            if wt <= 1e-4:
                continue
            a, b = ix + off, ix + off + w
            sa, sb = max(0, -a), w - max(0, b - out_w)
            strip[:, max(a, 0):min(b, out_w)] += wt * m[:, sa:sb]
    return np.clip(strip, 0, 1)


SAH_SIZE, SAH_TRACK = 320, 10.0
SUB_SIZE = 50
GAP1, GAP2 = 40, 38            # SAH->line, line->tagline

sah_glyphs, sah_base = make_glyphs("SAH", FONT_SAH, SAH_SIZE)
sub_glyphs, sub_base = make_glyphs("ALUMINIUM & GLASS", FONT_SUB, SUB_SIZE)

_l, _r = ink_extent(sah_glyphs, SAH_TRACK)
LOCK_W = _r - _l
# solve tagline tracking so its ink width equals the SAH width
_sl0, _sr0 = ink_extent(sub_glyphs, 0.0)
_span = sub_glyphs[-1]["idx"] - sub_glyphs[0]["idx"]
SUB_TRACK = (LOCK_W - (_sr0 - _sl0)) / _span


def _cap_rows(glyphs, base):
    m = np.max([g["m"].max(1) for g in glyphs], axis=0)
    rows = np.where(m > 0.02)[0]
    return rows[0], rows[-1] + 1


sah_top, sah_bot = _cap_rows(sah_glyphs, sah_base)
sub_top, sub_bot = _cap_rows(sub_glyphs, sub_base)
SAH_CAP = sah_bot - sah_top
SUB_CAP = sub_bot - sub_top
GROUP_H = SAH_CAP + GAP1 + GAP2 + SUB_CAP
GROUP_TOP = (H - GROUP_H) / 2
LY = int(round(GROUP_TOP + SAH_CAP + GAP1))          # line / slit row
SAH_Y = int(round(GROUP_TOP)) - sah_top              # strip origin row
SUB_Y = LY + GAP2 - sub_top
CX = W / 2
X_LEFT, X_RIGHT = CX - LOCK_W / 2, CX + LOCK_W / 2
LINE_HALF = LOCK_W / 2

# --- SAH strip + brushed besi material (static) ---------------------------
_sah_sw = int(LOCK_W + 80)
_sah_xshift = 40 - _l
SAH_X0 = int(round(X_LEFT - 40))
sah_mask = compose_glyphs(sah_glyphs, SAH_TRACK, _sah_sw, _sah_xshift)


def _brushed_besi(mask, top, bot, seed=7):
    h, w = mask.shape
    rng = np.random.default_rng(seed)
    yy = (np.arange(h, dtype=np.float32) - top) / max(1, bot - top)
    stops_y = [-0.2, 0.0, 0.40, 0.52, 0.62, 1.0, 1.2]
    stops_v = [0.95, 0.93, 0.80, 0.60, 0.70, 0.86, 0.86]
    base = np.interp(yy, stops_y, stops_v)[:, None].repeat(w, 1).astype(np.float32)
    brush = gaussian_filter(rng.normal(size=(h, w)).astype(np.float32), (0.7, 45))
    brush /= brush.std() + 1e-6
    grain = gaussian_filter(rng.normal(size=(h, w)).astype(np.float32), (0.4, 5))
    grain /= grain.std() + 1e-6
    v = base + 0.045 * brush + 0.018 * grain
    # crisp bevel lighting from top-left
    mb = gaussian_filter(mask, 2.2)
    gy = np.gradient(mb, axis=0)
    gx = np.gradient(mb, axis=1)
    light = (-0.55 * gx - 1.0 * gy) * 6.0
    v = v + np.clip(light, 0, 1) * 0.30 - np.clip(-light, 0, 1) * 0.22
    v = np.clip(v, 0, 1)
    rgb = np.stack([v * 0.985, v * 0.993, v * 1.0], -1)
    return rgb


sah_rgb = _brushed_besi(sah_mask, sah_top, sah_bot)
SAH_RGBA = np.concatenate([sah_rgb * sah_mask[..., None], sah_mask[..., None]], -1).astype(np.float32)

_sub_sw = int(LOCK_W + 160)
SUB_X0 = int(round(X_LEFT - 80))
_sub_rows = np.arange(sub_glyphs[0]["m"].shape[0], dtype=np.float32)
_sv = np.interp((_sub_rows - sub_top) / SUB_CAP, [0, 1], [0.97, 0.86]).astype(np.float32)
SUB_RGB = np.stack([_sv * 0.99, _sv * 0.995, _sv], -1)[:, None, :]


def sub_rgba(track):
    """Tagline strip with animated tracking, ink-centred on the lockup."""
    l, r = ink_extent(sub_glyphs, track)
    centre = (l + r) / 2
    xshift = (CX - SUB_X0) - centre
    m = compose_glyphs(sub_glyphs, track, _sub_sw, xshift)
    return np.concatenate([SUB_RGB * m[..., None], m[..., None]], -1)


# ----------------------------------------------------------------- shard
S_LOCAL = 1.35 * np.array([[0, -112], [36, -16], [9, 106], [-28, 14]], np.float64)
REST_ANG = -14.0
Y_START = -230.0
BOTTOM_EXT = 140.0


def line_local(L, th):
    return np.array([[0, -L], [th, 0], [0, L], [-th, 0]], np.float64)


def line_len(t):
    L0, Ls = 120.0, 84.0
    if t < T_SNAP0:
        return L0
    if t < T_SNAP1:
        return lerp(L0, Ls, ease_in_cubic(prog(t, T_SNAP0, T_SNAP1)))
    return lerp(Ls, LINE_HALF, ease_out_back(prog(t, T_SNAP1, T_SNAP2), 1.25))


def shard_geometry(t):
    """World-space quad (top,right,bottom,left), morph amount."""
    if t < T_DROP:
        return None, 0.0
    cx, ang, stretch = CX, REST_ANG, 0.0
    if t < T_LAND1:
        s = prog(t, T_DROP, T_LAND1)
        cy = lerp(Y_START, LY, s * s)
        ang = lerp(-42.0, REST_ANG, ease_out_cubic(s))
        stretch = 0.12 * s * s
    elif t < T_LAND2:
        s = prog(t, T_LAND1, T_LAND2)
        cy = LY - 4 * 70 * s * (1 - s)
        ang = REST_ANG + 7.0 * math.sin(math.pi * s)
        stretch = 0.04 * abs(1 - 2 * s)
    elif t < T_LAND3:
        s = prog(t, T_LAND2, T_LAND3)
        cy = LY - 4 * 14 * s * (1 - s)
        ang = REST_ANG + 1.8 * math.sin(math.pi * s)
    else:
        cy = LY
    amt = 0.0
    for ti, k in ((T_LAND1, 0.24), (T_LAND2, 0.11), (T_LAND3, 0.04)):
        dt = t - ti
        if 0 <= dt < 0.2:
            amt += k * math.exp(-dt / 0.032) * math.cos(2 * math.pi * dt / 0.10)
    sy = 1 - amt + stretch
    sx = 1 + 0.6 * amt - 0.45 * stretch

    e = ease_in_out_cubic(prog(t, T_MORPH0, T_MORPH1))
    L = line_len(t)
    th = lerp(2.6, 1.7, smoothstep(T_SNAP1, T_SNAP2, t))
    if t >= T_MORPH1:
        local = line_local(L, th)
        ang = -90.0
    else:
        local = (1 - e) * S_LOCAL + e * line_local(L, 2.6)
        ang = lerp(REST_ANG, -90.0, e)
    if e > 0:
        sx = lerp(sx, 1.0, e)
        sy = lerp(sy, 1.0, e)
    a = math.radians(ang)
    ca, sa = math.cos(a), math.sin(a)
    rx = local[:, 0] * ca - local[:, 1] * sa
    ry = local[:, 0] * sa + local[:, 1] * ca
    cy_eff = cy + (1 - sy) * BOTTOM_EXT * (1 - e)
    P = np.stack([cx + sx * rx, cy_eff + sy * ry], 1)
    return P, e


def _poly(ctx, pts):
    ctx.move_to(*pts[0])
    for p in pts[1:]:
        ctx.line_to(*p)
    ctx.close_path()


def draw_shard(ctx, P, e, glint_g, glint_a, alpha=1.0):
    shard_a = (1 - smoothstep(0.55, 1.0, e)) * alpha
    line_a = smoothstep(0.35, 0.95, e) * alpha
    P0, P1, P2, P3 = P
    if shard_a > 0.002:
        ctx.push_group()
        # bright glass facet
        g = cairo.LinearGradient(*P0, *P2)
        g.add_color_stop_rgba(0.0, 1.0, 1.0, 1.0, 0.97)
        g.add_color_stop_rgba(0.55, 0.86, 0.87, 0.89, 0.90)
        g.add_color_stop_rgba(1.0, 0.62, 0.63, 0.65, 0.92)
        _poly(ctx, [P0, P1, P2])
        ctx.set_source(g)
        ctx.fill()
        # brushed besi facet
        g = cairo.LinearGradient(*P3, *P1)
        g.add_color_stop_rgba(0.0, 0.40, 0.41, 0.43, 0.94)
        g.add_color_stop_rgba(0.7, 0.70, 0.71, 0.73, 0.92)
        g.add_color_stop_rgba(1.0, 0.82, 0.83, 0.85, 0.92)
        _poly(ctx, [P0, P2, P3])
        ctx.set_source(g)
        ctx.fill()
        # refraction glint, clipped to the shard
        if glint_a > 0.002:
            ctx.save()
            _poly(ctx, P)
            ctx.clip()
            c = P.mean(0)
            d = np.array([math.cos(math.radians(64)), math.sin(math.radians(64))])
            cg = c + d * lerp(-175, 175, glint_g)
            wdt = 60
            g = cairo.LinearGradient(*(cg - d * wdt), *(cg + d * wdt))
            g.add_color_stop_rgba(0.0, *BLUE, 0.0)
            g.add_color_stop_rgba(0.30, *BLUE, 0.75 * glint_a)
            g.add_color_stop_rgba(0.50, *BLUE_HI, 1.0 * glint_a)
            g.add_color_stop_rgba(0.62, *BLUE, 0.85 * glint_a)
            g.add_color_stop_rgba(0.72, 1, 1, 1, 0.55 * glint_a)
            g.add_color_stop_rgba(0.80, *BLUE, 0.0)
            g.add_color_stop_rgba(1.0, *BLUE, 0.0)
            ctx.set_source(g)
            ctx.paint()
            ctx.restore()
        # ridge + edges
        ctx.set_line_join(cairo.LINE_JOIN_MITER)
        ctx.move_to(*P0)
        ctx.line_to(*P2)
        ctx.set_source_rgba(1, 1, 1, 0.85)
        ctx.set_line_width(1.3)
        ctx.stroke()
        _poly(ctx, P)
        ctx.set_source_rgba(0.96, 0.97, 0.98, 0.95)
        ctx.set_line_width(1.6)
        ctx.stroke()
        ctx.pop_group_to_source()
        ctx.paint_with_alpha(shard_a)
    if line_a > 0.002:
        xl, xr = P[:, 0].min(), P[:, 0].max()
        g = cairo.LinearGradient(xl, 0, xr, 0)
        g.add_color_stop_rgba(0.0, 0.62, 0.63, 0.65, 1.0)
        g.add_color_stop_rgba(0.18, 0.82, 0.83, 0.85, 1.0)
        g.add_color_stop_rgba(0.5, 1.0, 1.0, 1.0, 1.0)
        g.add_color_stop_rgba(0.82, 0.82, 0.83, 0.85, 1.0)
        g.add_color_stop_rgba(1.0, 0.62, 0.63, 0.65, 1.0)
        ctx.push_group()
        _poly(ctx, P)
        ctx.set_source(g)
        ctx.fill()
        ctx.pop_group_to_source()
        ctx.paint_with_alpha(line_a)


def draw_star(ctx, x, y, k, size=1.0):
    if k < 0.01:
        return
    r = cairo.RadialGradient(x, y, 0, x, y, 26 * size)
    r.add_color_stop_rgba(0, 1, 1, 1, 0.95 * k)
    r.add_color_stop_rgba(0.25, 0.85, 0.88, 0.92, 0.35 * k)
    r.add_color_stop_rgba(1, 1, 1, 1, 0)
    ctx.set_source(r)
    ctx.arc(x, y, 26 * size, 0, 2 * math.pi)
    ctx.fill()
    for (dx, dy, ln, wd) in ((1, 0, 120, 1.6), (0, 1, 38, 1.4)):
        ln *= size
        g = cairo.LinearGradient(x - dx * ln, y - dy * ln, x + dx * ln, y + dy * ln)
        g.add_color_stop_rgba(0, 1, 1, 1, 0)
        g.add_color_stop_rgba(0.5, 1, 1, 1, 0.95 * k)
        g.add_color_stop_rgba(1, 1, 1, 1, 0)
        ctx.set_source(g)
        if dx:
            ctx.rectangle(x - ln, y - wd / 2, 2 * ln, wd)
        else:
            ctx.rectangle(x - wd / 2, y - ln, wd, 2 * ln)
        ctx.fill()


# ----------------------------------------------------------------- shine
SLANT = 0.42


def shine_pos(t):
    s = ease_in_out_sine(prog(t, T_SHINE0, T_SHINE1))
    return lerp(X_RIGHT + 260, X_LEFT - 260, s)


def shine_active(t):
    return T_SHINE0 - 0.02 <= t <= T_SHINE1 + 0.02


def apply_shine(rgba, X, Y, p, blue_fringe=True):
    """Brighten premultiplied rgba where the slanted band passes."""
    u = X[None, :] + SLANT * (Y[:, None] - LY)
    d = u - p
    band = 0.95 * np.exp(-(d / 70.0) ** 2) + 0.65 * np.exp(-(d / 16.0) ** 2)
    a = rgba[..., 3:4]
    rgba[..., :3] += band[..., None] * (1.25 * a - rgba[..., :3])
    if blue_fringe:
        fr = 0.30 * np.exp(-((d - 150.0) / 60.0) ** 2)
        rgba[..., :3] += fr[..., None] * a * np.array(BLUE_HI, np.float32)
    return rgba


# ----------------------------------------------------------------- compose
def blit_strip(canvas, rgba, x0, yf, clip_fn, t):
    h, w = rgba.shape[:2]
    iy = int(math.floor(yf))
    f = yf - iy
    tmp = np.zeros((h + 1, w, 4), np.float32)
    tmp[:h] += (1 - f) * rgba
    tmp[1:] += f * rgba
    Y = (iy + np.arange(h + 1)).astype(np.float32)
    X = (x0 + np.arange(w)).astype(np.float32)
    tmp *= clip_fn(Y)[:, None, None]
    if shine_active(t):
        tmp = apply_shine(tmp, X, Y, shine_pos(t))
    # crop to frame
    y_a, y_b = max(iy, 0), min(iy + h + 1, H)
    x_a, x_b = max(x0, 0), min(x0 + w, W)
    if y_a >= y_b or x_a >= x_b:
        return
    canvas[y_a:y_b, x_a:x_b] += tmp[y_a - iy:y_b - iy, x_a - x0:x_b - x0, :3]


def _resize_f(arr, size):
    return np.stack([np.asarray(Image.fromarray(arr[..., c]).resize(size, Image.BILINEAR))
                     for c in range(arr.shape[2])], -1)


def bloom(img):
    small = img[::4, ::4]
    bright = np.clip(small - 0.90, 0, None)
    if bright.max() < 1e-4:
        return img
    b1 = gaussian_filter(bright, (4, 4, 0))
    b2 = gaussian_filter(bright, (16, 16, 0))
    b = 0.9 * b1 + 0.7 * b2
    return img + _resize_f(b.astype(np.float32), (W, H))


def render_frame(i):
    t = i / FPS
    canvas = np.zeros((H, W, 3), np.float32)

    # ---- typography ------------------------------------------------------
    if t >= T_SAH0:
        s = prog(t, T_SAH0, T_SAH1)
        dy = lerp(SAH_CAP + GAP1 + 6, 0, ease_out_back(s, 1.05)) if s < 1 else 0.0
        blit_strip(canvas, SAH_RGBA, SAH_X0, SAH_Y + dy,
                   lambda Y: np.clip((LY - 3.0 - Y) / 1.5, 0, 1), t)
    if t >= T_SUB0:
        s = prog(t, T_SUB0, T_SUB1)
        dy = lerp(-(SUB_CAP + GAP2 + 6), 0, ease_out_back(s, 1.05)) if s < 1 else 0.0
        tr = lerp(SUB_TRACK - 9.0, SUB_TRACK, ease_out_cubic(prog(t, T_TRACK0, T_TRACK1)))
        blit_strip(canvas, sub_rgba(tr), SUB_X0, SUB_Y + dy,
                   lambda Y: np.clip((Y - (LY + 3.0)) / 1.5, 0, 1), t)

    # ---- vector layer: shard / line / glints -------------------------------
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
    ctx = cairo.Context(surf)
    ctx.set_antialias(cairo.ANTIALIAS_BEST)

    # deep-blue refraction bloom behind the shard
    ga = math.exp(-((t - 0.60) / 0.085) ** 2) if t < 0.9 else 0.0
    if ga > 0.01:
        P, _ = shard_geometry(t)
        c = P.mean(0)
        r = cairo.RadialGradient(c[0], c[1], 0, c[0], c[1], 260)
        r.add_color_stop_rgba(0, *BLUE_HI, 0.45 * ga)
        r.add_color_stop_rgba(0.35, *BLUE, 0.35 * ga)
        r.add_color_stop_rgba(1, *BLUE, 0)
        ctx.set_source(r)
        ctx.paint()
        # thin anamorphic streak through the glint
        g = cairo.LinearGradient(c[0] - 420, 0, c[0] + 420, 0)
        g.add_color_stop_rgba(0, *BLUE, 0)
        g.add_color_stop_rgba(0.5, *BLUE_HI, 0.55 * ga)
        g.add_color_stop_rgba(1, *BLUE, 0)
        ctx.set_source(g)
        ctx.rectangle(c[0] - 420, c[1] - 1.5 - 4, 840, 3)
        ctx.fill()

    glint_g = ease_in_out_cubic(prog(t, T_GLINT0, T_GLINT1))
    glint_a = smoothstep(T_GLINT0, T_GLINT0 + 0.05, t) * (1 - smoothstep(T_GLINT1 - 0.06, T_GLINT1, t))

    if T_DROP <= t < T_LAND1 + 0.01:
        # motion-blurred fall: average sub-frames across a 0.6 frame shutter
        n = 6
        for k in range(n):
            ts = t - (k / (n - 1)) * 0.6 / FPS
            P, e = shard_geometry(max(ts, T_DROP))
            ctx.push_group()
            draw_shard(ctx, P, e, glint_g, glint_a)
            ctx.pop_group_to_source()
            ctx.set_operator(cairo.OPERATOR_ADD)
            ctx.paint_with_alpha(1.0 / n)
            ctx.set_operator(cairo.OPERATOR_OVER)
    elif t >= T_LAND1:
        P, e = shard_geometry(t)
        line_dim = lerp(1.0, 0.88, smoothstep(2.0, 2.4, t))
        draw_shard(ctx, P, e, glint_g, glint_a, alpha=line_dim)
        # snap flash
        fl = math.exp(-((t - T_SNAP1) / 0.045) ** 2)
        if fl > 0.01:
            r = cairo.RadialGradient(CX, LY, 0, CX, LY, 160)
            r.add_color_stop_rgba(0, 1, 1, 1, 0.85 * fl)
            r.add_color_stop_rgba(0.2, 0.9, 0.92, 0.95, 0.25 * fl)
            r.add_color_stop_rgba(1, 1, 1, 1, 0)
            ctx.set_source(r)
            ctx.paint()
            draw_star(ctx, CX, LY, fl, 1.6)

    # glass-edge sparkles as the shine crosses the line tips
    if shine_active(t):
        p = shine_pos(t)
        draw_star(ctx, X_RIGHT, LY, 0.9 * math.exp(-((p - X_RIGHT) / 70) ** 2), 1.0)
        draw_star(ctx, X_LEFT, LY, 1.0 * math.exp(-((p - X_LEFT) / 70) ** 2), 1.2)

    surf.flush()
    buf = np.ndarray((H, W, 4), np.uint8, buffer=surf.get_data()).astype(np.float32) / 255.0
    vec = np.empty_like(buf)
    vec[..., 0], vec[..., 1], vec[..., 2], vec[..., 3] = buf[..., 2], buf[..., 1], buf[..., 0], buf[..., 3]

    if shine_active(t):
        y0, y1 = LY - 8, LY + 9
        X = np.arange(W, dtype=np.float32)
        Y = np.arange(y0, y1, dtype=np.float32)
        band_rows = vec[y0:y1].copy()
        # only brighten the line itself, not the sparkles
        vec[y0:y1] = apply_shine(band_rows, X, Y, shine_pos(t), blue_fringe=False)

    canvas = canvas * (1 - vec[..., 3:4]) + vec[..., :3]
    canvas = bloom(canvas)
    return (np.clip(canvas, 0, 1) * 255 + 0.5).astype(np.uint8).tobytes()


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else "video.mp4"
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
           "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
           "-c:v", "libx264", "-preset", "slow", "-crf", "14", "-tune", "animation",
           "-pix_fmt", "yuv420p", "-color_range", "tv", "-colorspace", "bt709",
           "-color_primaries", "bt709", "-color_trc", "bt709", out]
    ff = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    with Pool(4) as pool:
        for n, fr in enumerate(pool.imap(render_frame, range(NFRAMES), chunksize=2)):
            ff.stdin.write(fr)
            if n % 30 == 0:
                print(f"frame {n}/{NFRAMES}", flush=True)
    ff.stdin.close()
    ff.wait()


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "--stills":
        for tt in [float(x) for x in sys.argv[2:]]:
            fr = np.frombuffer(render_frame(int(round(tt * FPS))), np.uint8).reshape(H, W, 3)
            Image.fromarray(fr).save(f"still_{tt:.2f}.png")
    else:
        main()
