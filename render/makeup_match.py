"""
Face "makeup match": make a shot's face look like the reference look (bright fair skin + soft coral-rose lips
from the curtain clips) without touching hijab, kurung or background.

  * face found with OpenCV's alt2 Haar cascade, bbox smoothed over time (no jitter / flicker)
  * skin: Lab colour transfer (L mean+contrast, a/b mean) inside a feathered face-skin mask
  * lips: lip-likeness mask (redder than the surrounding skin, lower-centre of the face),
          tinted toward the reference lip colour
Statistics for a shot are measured once (first good detection) and kept constant for the whole shot.
"""
import cv2
import numpy as np

_CASCADES = {}


def _cascade(name):
    if name not in _CASCADES:
        _CASCADES[name] = cv2.CascadeClassifier(cv2.data.haarcascades + name)
    return _CASCADES[name]


def _skin_fraction(bgr8, box):
    x, y, w, h = [int(round(v)) for v in box]
    x0, y0 = max(0, x + w // 5), max(0, y + h // 4)
    roi = bgr8[y0:y + h - h // 6, x0:x + w - w // 5]
    if roi.size == 0:
        return 0.0
    ycc = cv2.cvtColor(roi, cv2.COLOR_BGR2YCrCb)
    cr, cb = ycc[..., 1].astype(np.int16), ycc[..., 2].astype(np.int16)
    return float(((cr > 133) & (cr < 175) & (cb > 80) & (cb < 130)).mean())


def detect_face(bgr01, prev=None, min_size=40, ymax=1.0):
    """frontal (alt2) first, profile (both directions) as fallback; every candidate must be mostly skin."""
    bgr8 = (np.clip(bgr01, 0, 1) * 255).astype(np.uint8)
    g = cv2.equalizeHist(cv2.cvtColor(bgr8, cv2.COLOR_BGR2GRAY))
    W_ = g.shape[1]
    cands = [tuple(map(float, r)) for r in
             _cascade("haarcascade_frontalface_alt2.xml").detectMultiScale(g, 1.07, 4, minSize=(min_size, min_size))]
    if not any(_skin_fraction(bgr8, c) > 0.35 for c in cands):
        pc = _cascade("haarcascade_profileface.xml")
        cands += [tuple(map(float, r)) for r in pc.detectMultiScale(g, 1.07, 4, minSize=(min_size, min_size))]
        cands += [(W_ - r[0] - r[2], r[1], r[2], r[3]) for r in
                  map(lambda r: tuple(map(float, r)), pc.detectMultiScale(cv2.flip(g, 1), 1.07, 4, minSize=(min_size, min_size)))]
    H_ = g.shape[0]
    d = [c for c in cands if _skin_fraction(bgr8, c) > 0.35 and (c[1] + c[3] / 2) < ymax * H_]
    if not d:
        return None
    if prev is None:
        return max(d, key=lambda r: r[2])
    pcx, pcy = prev[0] + prev[2] / 2, prev[1] + prev[3] / 2
    best = min(d, key=lambda r: (r[0] + r[2] / 2 - pcx) ** 2 + (r[1] + r[3] / 2 - pcy) ** 2)
    if np.hypot(best[0] + best[2] / 2 - pcx, best[1] + best[3] / 2 - pcy) > prev[2] * 0.8:
        return None
    return best


def _lip_mask(L, A, a_skin, oval, x, y, w, h):
    """lips = the reddest WIDE horizontal band in the lower face (nostril shadows are dark & narrow)."""
    y0, y1 = int(y + h * 0.62), int(min(L.shape[0], y + h * 1.02))
    x0, x1 = int(max(0, x + w * 0.12)), int(min(L.shape[1], x + w * 0.88))
    out = np.zeros_like(L, dtype=np.float32)
    if y1 - y0 < 6 or x1 - x0 < 6:
        return out
    Ar, Lr, Or = A[y0:y1, x0:x1], L[y0:y1, x0:x1], oval[y0:y1, x0:x1]
    red = np.clip((Ar - a_skin - 3.0) / 6.0, 0, 1) * np.clip((Lr - 38.0) / 10.0, 0, 1) * Or
    red = cv2.GaussianBlur(red, (0, 0), max(0.6, w * 0.01))
    # row score favours wide bands: sum of the row's top-k redness
    k = max(3, int((x1 - x0) * 0.35))
    rows = np.sort(red, axis=1)[:, -k:].sum(axis=1)
    rows = np.convolve(rows, np.ones(3) / 3, mode="same")
    if rows.max() < k * 0.25:
        return out
    r = int(np.argmax(rows))
    band_h = max(3, int(h * 0.075))
    band = np.zeros_like(red)
    band[max(0, r - band_h):r + band_h + 1] = 1.0
    m = red * band
    # keep the largest connected blob (the mouth)
    n, lab_, st, _ = cv2.connectedComponentsWithStats((m > 0.25).astype(np.uint8))
    if n > 1:
        big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
        m = m * (lab_ == big)
    # limit to the mouth's real width: centre on the redness-weighted column, +-0.17 face widths
    cols = m.sum(axis=0)
    if cols.sum() > 0:
        strong = cols >= 0.5 * cols.max()
        cxm = float((np.arange(len(cols)) * cols * strong).sum() / max((cols * strong).sum(), 1e-6))
        half = w * 0.17
        xs = np.arange(len(cols), dtype=np.float32)
        taper = np.clip(1.0 - (np.abs(xs - cxm) - half * 0.7) / (half * 0.3), 0, 1)
        m = m * taper[None, :]
    out[y0:y1, x0:x1] = m
    return out


def _masks(lab, box, shape):
    """feathered face-skin mask and lip mask for a face box (x, y, w, h)."""
    h_, w_ = shape
    x, y, w, h = box
    cx, cy = x + w / 2, y + h * 0.55
    yy, xx = np.mgrid[0:h_, 0:w_].astype(np.float32)
    oval = (((xx - cx) / (w * 0.40)) ** 2 + ((yy - cy) / (h * 0.52)) ** 2) <= 1.0
    L, A, B = lab[..., 0], lab[..., 1], lab[..., 2]
    # skin = face oval minus eyes/brows/nostrils (dark) ; hijab is outside the oval
    skin = oval & (L > 45)
    a_skin = np.median(A[skin]) if skin.any() else 0
    lipness = _lip_mask(L, A, a_skin, oval, x, y, w, h)
    skin = skin & ~(lipness > 0.3)
    sk = cv2.GaussianBlur(skin.astype(np.float32), (0, 0), max(1.0, w * 0.025))
    sk = sk * cv2.GaussianBlur(oval.astype(np.float32), (0, 0), max(1.0, w * 0.04))   # soft edge at hijab
    lp = cv2.GaussianBlur(lipness.astype(np.float32), (0, 0), max(0.8, w * 0.012))
    return sk, lp


def measure(bgr01, box):
    lab = cv2.cvtColor(np.clip(bgr01, 0, 1).astype(np.float32), cv2.COLOR_BGR2LAB)
    sk, lp = _masks(lab, box, bgr01.shape[:2])
    m = sk > 0.6
    l = lp > 0.5
    if m.sum() < 150:
        return None
    st = dict(L=(lab[..., 0][m].mean(), lab[..., 0][m].std()),
              a=lab[..., 1][m].mean(), b=lab[..., 2][m].mean())
    if l.sum() > 8:
        st["lip"] = (lab[..., 0][l].mean(), lab[..., 1][l].mean(), lab[..., 2][l].mean())
    return st


def apply(bgr01, box, src, ref, skin_k=0.95, lip_k=0.85, lift=4.0, flatten=0.35, soften=0.5):
    f = np.clip(bgr01, 0, 1).astype(np.float32)
    lab = cv2.cvtColor(f, cv2.COLOR_BGR2LAB)
    sk, lp = _masks(lab, box, f.shape[:2])
    # soften harsh tree-shadow texture like the curtain light (eyes/brows excluded by the mask)
    w = box[2]
    soft = cv2.bilateralFilter(f, 0, 0.06, max(2.0, w * 0.03))
    f = f * (1 - soften * sk[..., None]) + soft * (soften * sk[..., None])
    lab = cv2.cvtColor(f, cv2.COLOR_BGR2LAB)
    L, A, B = lab[..., 0], lab[..., 1], lab[..., 2]
    # skin: brightness/contrast (fills shadows) + tone transfer to the reference
    # soft frontal fill: flatten large-scale shading (tree shade from above), keep fine detail
    base = cv2.GaussianBlur(L, (0, 0), max(2.0, w * 0.11))
    detail = L - base
    # flatten=1.0 keeps the face's own light & shape (makeup-only); <1 also fills shadows
    Lt = (base - src["L"][0]) * flatten + ref["L"][0] + lift + detail * (0.85 + 0.15 * flatten)
    At = A + (ref["a"] - src["a"])
    Bt = B + (ref["b"] - src["b"])
    k = sk * skin_k
    L2 = L * (1 - k) + Lt * k
    A2 = A * (1 - k) + At * k
    B2 = B * (1 - k) + Bt * k
    # lips: reference coral-rose colour, keep the lips' own light/shade
    if "lip" in ref and "lip" in src:
        kl = lp * lip_k
        L2 = L2 + (ref["lip"][0] - src["lip"][0]) * 0.6 * kl
        A2 = A2 + (ref["lip"][1] - src["lip"][1]) * kl
        B2 = B2 + (ref["lip"][2] - src["lip"][2]) * kl
    out = cv2.cvtColor(np.dstack([L2, A2, B2]).astype(np.float32), cv2.COLOR_LAB2BGR)
    return np.clip(out, 0, 1)


class FaceMatcher:
    """per-shot state: smoothed face box + constant source stats."""

    def __init__(self, ref, min_size=40, skin_k=0.95, lip_k=0.85, lift=4.0, flatten=0.35, soften=0.5, ymax=1.0):
        self.ymax = ymax
        self.ref, self.min_size, self.skin_k, self.lip_k, self.lift = ref, min_size, skin_k, lip_k, lift
        self.flatten, self.soften = flatten, soften
        self.box = None
        self.src = None
        self.miss = 0

    def __call__(self, f):
        d = detect_face(f, self.box, self.min_size, self.ymax)
        if d is not None:
            self.miss = 0
            self.box = d if self.box is None else tuple(0.6 * np.array(self.box) + 0.4 * np.array(d))
        else:
            self.miss += 1
        if self.box is None or self.miss > 8:
            return f
        if self.src is None:
            self.src = measure(f, self.box)
            if self.src is None:
                return f
        out = apply(f, self.box, self.src, self.ref, self.skin_k, self.lip_k, self.lift, self.flatten, self.soften)
        return f if not np.isfinite(out).all() else out
