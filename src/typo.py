"""Editorial luxury typography, beat-synced.

Card "price":    RM 50  (Cormorant Garamond, staggered letters)
                 to secure yours.  (Pinyon Script, handwriting wipe)
Card "preorder": Pre order  (Pinyon Script, handwriting wipe)
                 in 2-4weeks.  (Cormorant Garamond, tracked, staggered)
Thin champagne-gold hairlines open on the second beat; the whole card
breathes with a small scale pulse on every following beat.
"""
import numpy as np
import cv2
from PIL import Image, ImageDraw, ImageFont

IVORY = (253, 249, 243)
GOLD = (226, 194, 134)
HAIR = (222, 190, 128)


def ease_out(u):
    u = np.clip(u, 0, 1)
    return 1 - (1 - u) ** 3


def ease_io(u):
    u = np.clip(u, 0, 1)
    return u * u * (3 - 2 * u)


class Glyphs:
    """A line of text rendered glyph-by-glyph (for stagger animation)."""

    def __init__(self, text, font_path, size, color, tracking=0.0):
        self.font = ImageFont.truetype(font_path, size)
        self.color = color
        self.items = []  # (rgba float array, x, y)
        x = 0.0
        asc, desc = self.font.getmetrics()
        self.h = asc + desc
        pad = int(size * 0.4)
        for i, ch in enumerate(text):
            adv = self.font.getlength(ch)
            if ch != " ":
                w = int(adv + 2 * pad)
                im = Image.new("L", (w, self.h + 2 * pad), 0)
                ImageDraw.Draw(im).text((pad, pad), ch, font=self.font, fill=255)
                a = np.asarray(im, np.float32) / 255.0
                self.items.append((a, x - pad, -pad))
            # kerning-aware advance using pair length
            if i + 1 < len(text):
                pair = self.font.getlength(text[i:i + 2]) - self.font.getlength(text[i + 1])
                adv = pair
            x += adv + tracking * size
        self.w = x - tracking * size


class Line:
    """A line rendered as one image (for wipe reveals)."""

    def __init__(self, text, font_path, size, color, tracking=0.0, bold=False):
        self.font = ImageFont.truetype(font_path, size)
        self.color = color
        self.bold = bold
        pad = int(size * 0.6)
        g = Glyphs(text, font_path, size, color, tracking)
        W = int(g.w + 2 * pad)
        Hh = int(g.h + 2 * pad)
        a = np.zeros((Hh, W), np.float32)
        for im, x, y in g.items:
            xi, yi = int(round(x + pad)), int(round(y + pad))
            h, w = im.shape
            x0, y0 = max(0, xi), max(0, yi)
            x1, y1 = min(W, xi + w), min(Hh, yi + h)
            a[y0:y1, x0:x1] = np.maximum(a[y0:y1, x0:x1], im[y0 - yi:y1 - yi, x0 - xi:x1 - xi])
        if bold:   # faux-bold: thicken hairline script strokes slightly
            a = np.maximum(a, cv2.dilate(a, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))) * 0.9)
        self.alpha = a
        self.pad = pad
        self.w = g.w
        self.h = g.h


def _blit(canvas_a, canvas_c, alpha, color, cx, cy, opacity=1.0):
    """Paint alpha layer centred-left at (cx, cy) top-left into canvas."""
    H, W = canvas_a.shape
    h, w = alpha.shape
    xi, yi = int(round(cx)), int(round(cy))
    x0, y0 = max(0, xi), max(0, yi)
    x1, y1 = min(W, xi + w), min(H, yi + h)
    if x1 <= x0 or y1 <= y0:
        return
    a = alpha[y0 - yi:y1 - yi, x0 - xi:x1 - xi] * opacity
    ca = canvas_a[y0:y1, x0:x1]
    cc = canvas_c[y0:y1, x0:x1]
    col = np.array(color, np.float32) / 255.0
    cc[:] = cc * (1 - a[..., None]) + col * a[..., None]
    ca[:] = ca + a * (1 - ca)


class Card:
    def __init__(self, kind, t0, t1, fonts, W=1080, H=1920, beat=0.5):
        self.kind, self.t0, self.t1 = kind, t0, t1
        self.W, self.H, self.beat = W, H, beat
        serif = fonts["serif"]
        serif_b = fonts["serif_semibold"]
        script = fonts["script"]
        if kind == "price":
            self.top = Glyphs("RM 50", serif, 255, IVORY, tracking=0.06)
            self.bot = Line("to secure yours.", script, 158, GOLD, bold=True)
            self.top_first = True
            self.cy = 1550
        else:
            self.top = Line("Pre order", script, 196, GOLD, bold=True)
            self.bot = Glyphs("in 2-4weeks.", serif_b, 106, IVORY, tracking=0.12)
            self.top_first = False
            self.cy = 1560

    def _glyphs(self, g, ca, cc, x0, ytop, ts, stagger=0.055, dur=0.5, spread=0.0, op=1.0):
        n = len(g.items)
        for i, (im, x, y) in enumerate(g.items):
            u = (self.tnow - (ts + i * stagger)) / dur
            if u <= 0:
                continue
            e = ease_out(u)
            a = im
            blur = (1 - e) * 7
            if blur > 0.3:
                a = cv2.GaussianBlur(a, (0, 0), blur)
            off = (i - (n - 1) / 2) * spread
            _blit(ca, cc, a, g.color, x0 + x + off, ytop + y + (1 - e) * 46, op * min(1, e * 1.3))

    def _wipe(self, ln, ca, cc, x0, ytop, ts, dur=0.8, op=1.0):
        u = (self.tnow - ts) / dur
        if u <= 0:
            return
        e = ease_io(u)
        a = ln.alpha
        h, w = a.shape
        edge = 70.0
        xs = np.arange(w, dtype=np.float32)
        front = ln.pad - edge + e * (ln.w + 2 * edge)
        m = np.clip((front - xs) / edge, 0, 1)
        _blit(ca, cc, a * m[None, :], ln.color, x0 - ln.pad, ytop - ln.pad + (1 - e) * 10, op)

    def render(self, t):
        """Return (alpha HxW, color HxWx3) float layers or None."""
        if t < self.t0 or t > self.t1:
            return None
        self.tnow = t
        W, H = self.W, self.H
        ca = np.zeros((H, W), np.float32)
        cc = np.zeros((H, W, 3), np.float32)
        out_u = np.clip((t - (self.t1 - 0.4)) / 0.4, 0, 1)
        op = 1 - ease_io(out_u)
        spread = ease_io(out_u) * 18
        lift = -ease_io(out_u) * 24
        t0, b = self.t0, self.beat

        top, bot = self.top, self.bot
        gap = 18
        th = top.h
        total = th + gap + bot.h
        ytop = self.cy - total / 2 + lift
        ybot = ytop + th + gap - (34 if self.kind == "price" else 8)
        if self.kind == "price":
            self._glyphs(top, ca, cc, (W - top.w) / 2, ytop, t0, spread=spread, op=op)
            self._wipe(bot, ca, cc, (W - bot.w) / 2 + 60, ybot, t0 + b, 0.85, op)
        else:
            self._wipe(top, ca, cc, (W - top.w) / 2 - 40, ytop, t0, 0.85, op)
            self._glyphs(bot, ca, cc, (W - bot.w) / 2, ybot + 10, t0 + b, stagger=0.045,
                         spread=spread, op=op)

        # hairlines open on the second beat
        hu = ease_out((t - (t0 + b)) / 0.6)
        if hu > 0:
            hw = 150 * hu
            yh = int(ytop - 34) if self.kind == "price" else int(ybot + bot.h + 44)
            for sgn in (-1, 1):
                xa = W / 2 + sgn * 40
                xb = xa + sgn * hw
                x0, x1 = int(min(xa, xb)), int(max(xa, xb))
                if x1 > x0:
                    line = np.ones((2, x1 - x0), np.float32)
                    fade = np.linspace(1, 0.15, x1 - x0) if sgn > 0 else np.linspace(0.15, 1, x1 - x0)
                    _blit(ca, cc, line * fade[None, :], HAIR, x0, yh, op * 0.95)
            # small diamond accent
            d = np.zeros((11, 11), np.float32)
            for k in range(6):
                d[5 - k:6 + k, k] = 1
                d[5 - k:6 + k, 10 - k] = 1
            _blit(ca, cc, d * hu, HAIR, W / 2 - 5.5, yh - 4.5, op)

        # beat pulse (whole card breathes on every beat after it has landed)
        k = np.floor((t - t0) / b)
        pulse = 0.0
        if k >= 2:
            pulse = 0.016 * np.exp(-((t - t0) - k * b) * 9)
        if pulse > 1e-4:
            s = 1 + pulse
            M = np.float32([[s, 0, (1 - s) * W / 2], [0, s, (1 - s) * self.cy]])
            ca = cv2.warpAffine(ca, M, (W, H), flags=cv2.INTER_LINEAR)
            cc = cv2.warpAffine(cc, M, (W, H), flags=cv2.INTER_LINEAR)
        return ca, cc


def composite_text(frame, layer):
    """frame float HxWx3 0..1; soft shadow + text."""
    ca, cc = layer
    small = cv2.resize(ca, (ca.shape[1] // 4, ca.shape[0] // 4), interpolation=cv2.INTER_AREA)
    sh = cv2.GaussianBlur(small, (0, 0), 3.5)
    sh = cv2.resize(sh, (ca.shape[1], ca.shape[0]), interpolation=cv2.INTER_LINEAR)
    sh = np.roll(sh, 5, axis=0) * 0.55
    frame = frame * (1 - sh[..., None]) + np.array([0.18, 0.06, 0.07], np.float32) * sh[..., None]
    # faint glow of the letters themselves
    gl = cv2.GaussianBlur(small, (0, 0), 2.0)
    gl = cv2.resize(gl, (ca.shape[1], ca.shape[0]), interpolation=cv2.INTER_LINEAR) * 0.18
    frame = 1 - (1 - frame) * (1 - gl[..., None] * np.array([1.0, 0.95, 0.85], np.float32))
    # cc is premultiplied colour
    return frame * (1 - ca[..., None]) + cc
