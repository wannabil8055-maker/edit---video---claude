"""Soft, airy "wedding" grade with spatial product-colour protection.

Environment / light (walls, glass, curtains, sky, skin) gets the dreamy
wedding treatment:
  * lifted blacks and shadows, soft low-contrast tone curve
  * creamy rolled-off highlights
  * gentle pastel split-tint (rose-lavender shadows, warm cream highlights)
  * reduced environmental saturation, greens/cyans pushed to soft sage

The product -- maroon kurung, ombre olive-to-dark hijab and gold beading -- is
found with a colour mask that is computed at low resolution, morphologically
closed and blurred, so it forms clean coherent regions instead of per-pixel
noise. Inside that mask the original colour is kept as shot.
"""
import cv2
import numpy as np

# Per-clip normalisation so the very different source cameras sit together.
CLIP_PARAMS = {
    "c16ebceb": dict(exp=0.60, warm=0.020, gtame=0.65),
    "5013fa02": dict(exp=0.60, warm=0.020, gtame=0.65),
    "e4a1610a": dict(exp=0.05, warm=0.012, gtame=0.45, closeup=True),
    "900538b0": dict(exp=0.15, warm=0.015, gtame=0.45),
    "f7c2e45c": dict(exp=0.40, warm=0.015, gtame=0.70),
    "2549d4ac": dict(exp=0.40, warm=0.015, gtame=0.70),
    "f30c8ba9": dict(exp=0.85, warm=0.020, gtame=0.70, closeup=True),
    "cadaa053": dict(exp=0.85, warm=0.020, gtame=0.70, closeup=True),
}


def _sm(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def _hd(h, c):
    d = np.abs(h - c) % 360
    return np.minimum(d, 360 - d)


def _band(h, c, half, fall):
    return 1 - _sm(half, half + fall, _hd(h, c))


def _hsv(rgb):
    hsv = cv2.cvtColor(np.ascontiguousarray(rgb, np.float32), cv2.COLOR_RGB2HSV)  # float32: H 0..360, S,V 0..1
    return hsv[..., 0], hsv[..., 1], hsv[..., 2]


def _tone(x, p):
    e = 2.0 ** p["exp"]
    k = 1.35
    y = (1.0 - np.exp(-k * x * e)) / (1.0 - np.exp(-k * e))   # soft shoulder
    y = np.clip(y, 0, 1) ** 0.88                               # mid lift
    y = 0.095 + (0.968 - 0.095) * y                            # lifted blacks, cream ceiling
    return 0.5 + (y - 0.5) * 0.90


def env_grade(rgb, p):
    """rgb float32 HxWx3 0..1 -> graded environment."""
    # tone-map luminance and carry chroma along (keeps hues, no grey mud)
    L = rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    Ln = _tone(L, p)
    x = rgb * (Ln / np.maximum(L, 1e-4))[..., None]
    # in deep shadows ratio-scaling can overshoot chroma; blend with per-channel
    xc = _tone(rgb, p)
    w = _sm(0.02, 0.12, L)[..., None] * 0.35
    x = x * w + xc * (1 - w)
    x = np.clip(x, 0, 1).astype(np.float32)

    h, s, v = _hsv(x)
    green = (1 - _sm(35, 70, _hd(h, 145)))[..., None]
    sat_k = 0.76 - green * (p["gtame"] * 0.45)
    Lx = (x @ np.array([0.2126, 0.7152, 0.0722], np.float32))[..., None]
    x = Lx + (x - Lx) * sat_k

    sh = (1 - Lx) ** 2
    hi = Lx ** 2
    wm = p["warm"]
    x = x + sh * np.array([0.020, 0.006, 0.030], np.float32) \
          + hi * np.array([wm, wm * 0.55, -wm * 0.6], np.float32)
    return np.clip(x, 0, 1).astype(np.float32)


def maroon_mask(rgb):
    """Colour mask of the maroon fabric (robust on fabric-only close-ups)."""
    h, s, v = _hsv(rgb)
    return (_band(h, 352, 18, 16) * _sm(0.30, 0.48, s) * _sm(0.03, 0.09, v)).astype(np.float32)


class ProductSegmenter:
    """Person parsing (mediapipe selfie-multiclass): clothes + hair/hijab +
    accessories are the product; background and skin are environment."""

    def __init__(self, model_path):
        from mediapipe.tasks import python as mpt
        from mediapipe.tasks.python import vision
        import mediapipe as mp
        self.mp = mp
        opts = vision.ImageSegmenterOptions(
            base_options=mpt.BaseOptions(model_asset_path=model_path),
            output_confidence_masks=True, output_category_mask=False)
        self.seg = vision.ImageSegmenter.create_from_options(opts)

    def __call__(self, rgb_u8):
        r = self.seg.segment(self.mp.Image(image_format=self.mp.ImageFormat.SRGB,
                                           data=np.ascontiguousarray(rgb_u8)))
        cm = [np.array(m.numpy_view())[..., 0] for m in r.confidence_masks]
        prod = np.clip(cm[1] + cm[4] + cm[5], 0, 1).astype(np.float32)
        skin = np.clip(cm[2] + cm[3], 0, 1).astype(np.float32)
        return prod, skin


def keep_mask(rgb, seg, closeup=False):
    """Final protection mask: segmentation (feathered) OR maroon colour
    (the colour mask is ignored on skin so lips/cheeks get the soft grade)."""
    seg_prod, skin = seg
    k = cv2.GaussianBlur(seg_prod, (0, 0), 2.0)
    k = _sm(0.25, 0.75, k)
    sk = cv2.dilate(skin, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    sk = cv2.GaussianBlur(sk, (0, 0), 2.0)
    m = cv2.GaussianBlur(maroon_mask(rgb), (0, 0), 1.0) * (1 - _sm(0.3, 0.7, sk))
    base = np.maximum(k, m).astype(np.float32)
    # hijab colour key, only next to the product (fills segmentation holes on
    # big fabric close-ups without catching green glass / plants elsewhere)
    H_, W_ = base.shape
    sm = cv2.resize(base, (W_ // 4, H_ // 4), interpolation=cv2.INTER_AREA)
    near = cv2.dilate((sm > 0.4).astype(np.float32),
                      cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
    near = cv2.resize(cv2.GaussianBlur(near, (0, 0), 3), (W_, H_), interpolation=cv2.INTER_LINEAR)
    h, s, v = _hsv(rgb)
    hij = np.maximum(
        _band(h, 85, 40, 12) * _sm(0.12, 0.26, s) * (1 - _sm(0.62, 0.75, v)),
        _band(h, 35, 25, 10) * _sm(0.15, 0.30, s) * (1 - _sm(0.30, 0.40, v)))
    hij = np.maximum(hij, (1 - _sm(0.10, 0.20, v)))      # near-black fabric shadows
    hij = cv2.GaussianBlur(hij.astype(np.float32), (0, 0), 3) * near * (1 - _sm(0.3, 0.7, sk))
    if closeup:   # fabric close-ups: everything around the product is product
        return np.maximum(base, near).astype(np.float32)
    return np.maximum(base, hij).astype(np.float32)


def grade(rgb, p, keep):
    env = env_grade(rgb, p)
    k = keep[..., None]
    v = rgb.max(-1, keepdims=True)
    prot = rgb + 0.03 * (1 - v) ** 3          # deepest shadows get a hint of lift
    return env * (1 - k) + prot * k
