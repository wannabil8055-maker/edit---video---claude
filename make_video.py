#!/usr/bin/env python3
"""Render a vertical (1080x1920) promo video from the concrete drain photos.

Usage: python3 make_video.py [output.mp4]
Frames are drawn with Pillow and piped to ffmpeg (libx264).
"""
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / "assets" / "saluran-beton"
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "output" / "promo-saluran-beton.mp4"

W, H, FPS = 1080, 1920, 30
XFADE = 0.6  # seconds of crossfade between scenes
ACCENT = (255, 194, 51)
DARK = (20, 20, 22)

FONT_DIR = Path("/usr/share/fonts/opentype/inter")


def font(name, size):
    return ImageFont.truetype(str(FONT_DIR / name), size)


F_TAG = font("Inter-Bold.otf", 40)
F_HEAD = font("InterDisplay-Bold.otf", 96)
F_SUB = font("Inter-Medium.otf", 46)
F_END_HEAD = font("InterDisplay-Bold.otf", 104)
F_END_SUB = font("Inter-Medium.otf", 50)
F_BTN = font("Inter-Bold.otf", 48)

# Each scene: photo, duration, start/end crop (cx, cy, zoom) in normalized coords, texts.
SCENES = [
    dict(img="foto3.webp", dur=5.0, start=(0.5, 0.45, 1.00), end=(0.5, 0.50, 1.14),
         tag="PRODUK BETON", head=["Saluran Beton", "Setengah Lingkaran"],
         sub="Kokoh  •  Tahan Lama  •  Siap Pakai"),
    dict(img="foto2.webp", dur=4.6, start=(0.45, 0.55, 1.15), end=(0.55, 0.55, 1.02),
         tag="KUAT & PADAT", head=["Cetakan Rapi,", "Mutu Terjaga"],
         sub="Untuk saluran air rumah, jalan & kebun"),
    dict(img="foto1.webp", dur=5.0, start=(0.55, 0.40, 1.02), end=(0.30, 0.52, 1.18),
         tag="TERSEDIA JUGA", head=["Tutup Saluran", "Berlubang"],
         sub="Lengkap untuk satu paket saluran"),
]
END_DUR = 4.4


def ease_out(t):
    t = max(0.0, min(1.0, t))
    return 1 - (1 - t) ** 3


def ease_in_out(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def load_photo(name):
    im = Image.open(ASSETS / name).convert("RGB")
    # Downscale once; max zoom is ~1.2 so 1.5x output width keeps detail.
    target_w = int(W * 1.5)
    return im.resize((target_w, round(im.height * target_w / im.width)), Image.LANCZOS)


def ken_burns(photo, t, start, end):
    """Sub-pixel crop that pans/zooms smoothly from start to end (t in 0..1)."""
    e = ease_in_out(t)
    cx = start[0] + (end[0] - start[0]) * e
    cy = start[1] + (end[1] - start[1]) * e
    z = start[2] + (end[2] - start[2]) * e
    pw, ph = photo.size
    # Base crop = largest 9:16 window that fits, then shrink by zoom.
    base_w = min(pw, ph * W / H)
    cw, ch = base_w / z, base_w / z * H / W
    x0 = min(max(cx * pw - cw / 2, 0), pw - cw)
    y0 = min(max(cy * ph - ch / 2, 0), ph - ch)
    return photo.transform((W, H), Image.EXTENT, (x0, y0, x0 + cw, y0 + ch), Image.BICUBIC)


def bottom_gradient():
    g = Image.new("L", (1, H), 0)
    for y in range(H):
        v = (y - H * 0.48) / (H * 0.52)
        g.putpixel((0, y), int(225 * max(0.0, min(1.0, v)) ** 1.4))
    g = g.resize((W, H))
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    layer.putalpha(g)
    return layer


def top_gradient():
    g = Image.new("L", (1, H), 0)
    for y in range(H):
        v = 1 - y / (H * 0.14)
        g.putpixel((0, y), int(120 * max(0.0, v)))
    g = g.resize((W, H))
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    layer.putalpha(g)
    return layer


def text_block(img, xy, text, fnt, fill, shadow=True):
    d = ImageDraw.Draw(img)
    if shadow:
        sh = Image.new("RGBA", img.size, (0, 0, 0, 0))
        ImageDraw.Draw(sh).text((xy[0] + 3, xy[1] + 5), text, font=fnt, fill=(0, 0, 0, 170))
        img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(6)))
        d = ImageDraw.Draw(img)
    d.text(xy, text, font=fnt, fill=fill)


def make_tag(text):
    pad_x, pad_y = 26, 14
    bbox = F_TAG.getbbox(text)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    im = Image.new("RGBA", (tw + pad_x * 2, th + pad_y * 2 + 6), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, im.width - 1, im.height - 1), radius=12, fill=ACCENT + (255,))
    d.text((pad_x - bbox[0], pad_y - bbox[1] + 3), text, font=F_TAG, fill=DARK)
    return im


def make_line(text, fnt, fill, width=W):
    bbox = fnt.getbbox(text)
    im = Image.new("RGBA", (width, bbox[3] + 30), (0, 0, 0, 0))
    text_block(im, (0, 0), text, fnt, fill)
    return im


def scene_layers(sc):
    """Pre-render text pieces as (image, y, delay) for staggered entrance."""
    left = 80
    pieces = []
    y = 1290
    pieces.append((make_tag(sc["tag"]), left, y, 0.25))
    y += 108
    for i, line in enumerate(sc["head"]):
        pieces.append((make_line(line, F_HEAD, (255, 255, 255)), left, y, 0.45 + 0.12 * i))
        y += 112
    # Accent underline
    bar = Image.new("RGBA", (120, 10), ACCENT + (255,))
    pieces.append((bar, left, y + 18, 0.75))
    pieces.append((make_line(sc["sub"], F_SUB, (235, 235, 235)), left, y + 58, 0.85))
    return pieces


def draw_pieces(frame, pieces, t_local, dur, exit_fade=True):
    for im, x, y, delay in pieces:
        p = ease_out((t_local - delay) / 0.55)
        if p <= 0:
            continue
        a = p
        if exit_fade:
            a *= 1 - ease_in_out((t_local - (dur - 0.45)) / 0.4)
        if a <= 0:
            continue
        layer = im
        if a < 1:
            layer = im.copy()
            layer.putalpha(layer.getchannel("A").point(lambda v: int(v * a)))
        dx = int((1 - p) * -60)
        frame.alpha_composite(layer, (x + dx, y))


def end_card_bg(photo):
    base = ken_burns(photo, 0.5, (0.5, 0.5, 1.05), (0.5, 0.5, 1.05))
    base = base.filter(ImageFilter.GaussianBlur(22)).convert("RGBA")
    base.alpha_composite(Image.new("RGBA", (W, H), (12, 12, 14, 175)))
    return base


def centered(img, y, text, fnt, fill, alpha=1.0, dy=0):
    bbox = fnt.getbbox(text)
    tw = bbox[2] - bbox[0]
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    text_block(layer, ((W - tw) // 2 - bbox[0], y + dy), text, fnt, fill)
    if alpha < 1:
        layer.putalpha(layer.getchannel("A").point(lambda v: int(v * alpha)))
    img.alpha_composite(layer)


def render_end(bg, t):
    f = bg.copy()
    for i, line in enumerate(["Saluran Beton", "& Tutup Saluran"]):
        p = ease_out((t - 0.2 - 0.12 * i) / 0.6)
        if p > 0:
            centered(f, 660 + i * 120, line, F_END_HEAD, (255, 255, 255), p, int((1 - p) * 40))
    p = ease_out((t - 0.6) / 0.5)
    if p > 0:
        bw = int(140 * p)
        ImageDraw.Draw(f).rectangle(((W - bw) // 2, 930, (W + bw) // 2, 940), fill=ACCENT)
    p = ease_out((t - 0.8) / 0.6)
    if p > 0:
        centered(f, 990, "Hubungi kami untuk harga", F_END_SUB, (230, 230, 230), p)
        centered(f, 1058, "& pemesanan", F_END_SUB, (230, 230, 230), p)
    p = ease_out((t - 1.3) / 0.6)
    if p > 0:
        pulse = 1 + 0.03 * max(0.0, __import__("math").sin((t - 1.9) * 4.0)) if t > 1.9 else 1
        text = "PESAN SEKARANG"
        bbox = F_BTN.getbbox(text)
        tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
        bw, bh = int((tw + 110) * pulse), int((th + 60) * pulse)
        btn = Image.new("RGBA", (bw, bh), (0, 0, 0, 0))
        d = ImageDraw.Draw(btn)
        d.rounded_rectangle((0, 0, bw - 1, bh - 1), radius=bh // 2, fill=ACCENT + (255,))
        d.text(((bw - tw) // 2 - bbox[0], (bh - th) // 2 - bbox[1]), text, font=F_BTN, fill=DARK)
        if p < 1:
            btn.putalpha(btn.getchannel("A").point(lambda v: int(v * p)))
        f.alpha_composite(btn, ((W - bw) // 2, 1220 + int((1 - p) * 40) - (bh - th - 60) // 2))
    return f


def main():
    OUT.parent.mkdir(parents=True, exist_ok=True)
    photos = {sc["img"]: load_photo(sc["img"]) for sc in SCENES}
    grad_b, grad_t = bottom_gradient(), top_gradient()
    layers = [scene_layers(sc) for sc in SCENES]
    end_bg = end_card_bg(photos["foto3.webp"])

    # Timeline: scene i starts at sum of previous durations minus overlaps.
    starts, t = [], 0.0
    for sc in SCENES:
        starts.append(t)
        t += sc["dur"] - XFADE
    end_start = t
    total = end_start + END_DUR
    n_frames = int(round(total * FPS))

    def scene_frame(i, tl):
        sc = SCENES[i]
        f = ken_burns(photos[sc["img"]], tl / sc["dur"], sc["start"], sc["end"]).convert("RGBA")
        f.alpha_composite(grad_t)
        f.alpha_composite(grad_b)
        draw_pieces(f, layers[i], tl, sc["dur"])
        # Progress bar along the top
        prog = (starts[i] + tl) / total
        ImageDraw.Draw(f).rectangle((0, 0, int(W * prog), 8), fill=ACCENT)
        return f

    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
           "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
           "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo",
           "-c:v", "libx264", "-preset", "medium", "-crf", "23", "-maxrate", "6M", "-bufsize", "12M", "-pix_fmt", "yuv420p",
           "-c:a", "aac", "-b:a", "96k", "-shortest", "-movflags", "+faststart", str(OUT)]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)

    for n in range(n_frames):
        t = n / FPS
        active = [i for i, s in enumerate(starts) if s <= t < s + SCENES[i]["dur"]]
        if t >= end_start:
            tl = t - end_start
            frame = render_end(end_bg, tl)
            prev = len(SCENES) - 1
            if tl < XFADE and t < starts[prev] + SCENES[prev]["dur"]:
                below = scene_frame(prev, t - starts[prev])
                frame = Image.blend(below, frame, ease_in_out(tl / XFADE))
            if t > total - 0.5:  # fade to black at the very end
                frame = Image.blend(frame, Image.new("RGBA", (W, H), (0, 0, 0, 255)),
                                    ease_in_out((t - (total - 0.5)) / 0.5))
        elif len(active) == 2:
            a, b = active
            fa = scene_frame(a, t - starts[a])
            fb = scene_frame(b, t - starts[b])
            frame = Image.blend(fa, fb, ease_in_out((t - starts[b]) / XFADE))
        else:
            i = active[0]
            frame = scene_frame(i, t - starts[i])
            if t < 0.4:  # fade in from black
                frame = Image.blend(Image.new("RGBA", (W, H), (0, 0, 0, 255)), frame, ease_in_out(t / 0.4))
        proc.stdin.write(frame.convert("RGB").tobytes())
        if n % 60 == 0:
            print(f"frame {n}/{n_frames}", flush=True)

    proc.stdin.close()
    if proc.wait() != 0:
        sys.exit("ffmpeg failed")
    print(f"Wrote {OUT} ({total:.1f}s, {n_frames} frames)")


if __name__ == "__main__":
    main()
