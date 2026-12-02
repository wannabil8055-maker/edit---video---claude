"""Clean, neutral "Canon/Sony" grade for the old-money ad.

Per clip:
  * white balance from measured neutral (white wall / curtain) pixels
  * exposure match (clip C is under-exposed)
  * gentle camera-like tone curve: contrast +, highlight roll-off, shadow lift
  * maroon kept a true deep burgundy (hue ~350 deg): small hue rotation,
    -3% sat / lum, ONLY on the kurung (fabric mask, face and skin excluded)
  * green / aqua glass in the background calmed slightly (background only;
    the olive hijab is never touched)
No beauty filter, no smoothing, no face edits.
"""
import cv2
import numpy as np

TARGET_HUE = 350.0

# measured on lit, mid-tone pixels across the frames used (0..255 RGB)
MEASURED = {
    #      neutral (wall/curtain)     maroon median       exposure
    "A": ((138.6, 133.5, 136.0), (104, 26, 30), 1.00),
    "B": ((130.4, 127.3, 129.4), (107, 27, 33), 1.00),
    "C": ((165.7, 156.3, 157.4), (58, 12, 20), 1.20),
    "D": ((165.1, 163.4, 165.4), (101, 21, 33), 1.00),
    "E": ((161.0, 158.1, 159.3), (106, 21, 35), 1.00),
    "F": ((160.5, 152.8, 156.8), (105, 23, 41), 1.12),
    # G has almost no neutral area (fabric close-up); same camera as F
    "G": ((160.5, 152.8, 156.8), (88, 22, 38), 1.00),
}

# clarity: ffmpeg pre-filter (deblock / denoise at native size) + post sharpen
CLARITY = {
    "A": dict(pre="hqdn3d=1.0:0.8:2:2", sharp=0.40, sigma=1.1),
    "B": dict(pre="hqdn3d=1.0:0.8:2:2", sharp=0.40, sigma=1.1),
    "C": dict(pre="deblock=filter=weak:block=8,hqdn3d=2.0:1.5:3:3", sharp=0.32, sigma=1.5),
    "D": dict(pre="deblock=filter=weak:block=8,hqdn3d=2.0:1.5:3:3", sharp=0.32, sigma=1.5),
    "E": dict(pre="deblock=filter=weak:block=8,hqdn3d=2.0:1.5:3:3", sharp=0.32, sigma=1.5),
    "F": dict(pre="hqdn3d=1.5:1.2:2.5:2.5", sharp=0.38, sigma=1.3),
    "G": dict(pre="hqdn3d=1.5:1.2:2.5:2.5", sharp=0.38, sigma=1.3),
}

LUMA = np.array([0.2126, 0.7152, 0.0722], np.float32)


def _sm(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def _hd(h, c):
    d = np.abs(h - c) % 360
    return np.minimum(d, 360 - d)


def _hue(rgb):
    hsv = cv2.cvtColor(np.float32(rgb).reshape(1, 1, 3), cv2.COLOR_RGB2HSV)
    return float(hsv[0, 0, 0])


def clip_params(label, wb_strength=0.85):
    neu, mar, exp = MEASURED[label]
    n = np.array(neu, np.float32)
    g = n.mean() / n
    g = 1 + (g - 1) * wb_strength
    g = g / float(g @ LUMA)                      # keep brightness
    m = np.array(mar, np.float32) / 255 * g
    hd = TARGET_HUE - _hue(m)
    hd = (hd + 180) % 360 - 180
    return dict(gains=g.astype(np.float32), exp=exp, hue_delta=float(np.clip(hd, -7, 7)))


PARAMS = {k: clip_params(k) for k in MEASURED}


def tone(L):
    """Camera-like curve on display-referred luma (monotonic)."""
    y = 0.45 + (L - 0.45) * 1.06                       # contrast +6, pivot 0.45
    y = y + 0.20 * L * (1 - L) ** 3                    # open the shadows slightly
    k = 0.62
    u = np.clip((y - k) / (1 - k), 0, 1)
    y = np.where(y > k, k + (1 - k) * (u - 0.55 * u * u * (1 - u)), y)   # highlight roll-off
    return np.clip(y, 0, 1)


def maroon_mask(hsv_h, hsv_s, hsv_v):
    band = 1 - _sm(22, 38, _hd(hsv_h, 352))
    return band * _sm(0.28, 0.45, hsv_s) * _sm(0.03, 0.08, hsv_v)


def grade(rgb_u8, prod, skin, p):
    """rgb uint8 HxWx3 + segmentation (prod, skin 0..1) -> graded float32 0..1."""
    x = rgb_u8.astype(np.float32) * (1 / 255.0)
    x = x * p["gains"]
    if p["exp"] != 1.0:
        x = x * p["exp"]
        x = np.where(x > 0.85, 0.85 + 0.15 * np.tanh((x - 0.85) / 0.15), x)
    x = np.clip(x, 0, 1)

    L = x @ LUMA
    Ln = tone(L)
    x = np.clip(x * (Ln / np.maximum(L, 1e-4))[..., None], 0, 1).astype(np.float32)

    hsv = cv2.cvtColor(x, cv2.COLOR_RGB2HSV)
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]

    # face / skin keep-out (dilated, feathered) -> makeup untouched
    sk = cv2.dilate(skin, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
    sk = cv2.GaussianBlur(sk, (0, 0), 3.0)
    keep_out = _sm(0.15, 0.5, sk)

    # kurung: maroon colour inside the person mask, never on skin
    pm = cv2.GaussianBlur(cv2.dilate(prod, np.ones((9, 9), np.uint8)), (0, 0), 3.0)
    km = maroon_mask(h, s, v) * _sm(0.2, 0.6, pm) * (1 - keep_out)
    km = cv2.GaussianBlur(km.astype(np.float32), (0, 0), 1.2)
    h = (h + p["hue_delta"] * km) % 360
    s = s * (1 - 0.03 * km)
    v = v * (1 - 0.03 * km)

    # background glass / plants: green-aqua calmed, background only
    bg = 1 - np.clip(pm + sk, 0, 1)
    ga = 1 - _sm(40, 70, _hd(h, 160))
    s = s * (1 - 0.12 * ga * bg)

    out = cv2.cvtColor(np.dstack([h, s, v]).astype(np.float32), cv2.COLOR_HSV2RGB)
    return np.clip(out, 0, 1)


def sharpen(img, amount, sigma):
    """Halo-limited unsharp mask with a small noise threshold."""
    if amount <= 0:
        return img
    b = cv2.GaussianBlur(img, (0, 0), sigma)
    d = img - b
    mag = np.abs(d).max(-1, keepdims=True)
    d = d * _sm(0.006, 0.02, mag)                 # leave flat noise alone
    d = np.clip(d, -0.05, 0.05)                    # no halos
    return np.clip(img + amount * d, 0, 1)


if __name__ == "__main__":
    for k, p in PARAMS.items():
        print(k, "gains", np.round(p["gains"], 3), "hue_delta %+.1f" % p["hue_delta"], "exp", p["exp"])
