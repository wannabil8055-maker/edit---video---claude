# Kurung Ad v4: "Reveal & River" (new edit plan)

File: `output/kurung_dior_ad_v4.mp4` · 1080×1920 · 30 fps · 21.0 s · Dior sound
Renderer: `render/render_v4.py` (re-uses the v2 grade from `render/render_v2.py`)

## What stays the same as v2/v3
- **Lightroom look on the surroundings:** dark-maroon lock, neutral white balance, normal exposure,
  de-block + edge-only sharpening, green cast removed (settings in `EDIT_PLAN_v2.md` §3–4).
- **Dior sound & beat grid** (124 BPM, cut every 2 accents, breakdown at 10.5–12.5 s).
- **Ending:** close-up smile → 0.43 s defocus-dissolve into the logo needle at 15.63 s → wordmark sews in → fade out at 21.0 s.
- **Strict hijab coverage:** every range below checked at 4 fps; all rejected ranges from v2 avoided.

## What's new
1. **Different structure:** opens on the **curtain reveal** (the Dior photobooth moment) instead of the beading macro;
   a **river sequence** sits in the middle; the **porch sleeve-twirl** is the breakdown "breath"; different moments from every clip.
2. **Faces at the house are left exactly as filmed** (curtain, glass door, porch). No face edit at all.
3. **River faces: makeup-only match to the house look.** Foundation tone and brightness plus coral-rose lips are matched to the
   curtain face. **No shadow flattening, no reshaping**, only light smoothing, so your face keeps its own shape and natural light.
   (v3 also lifted the tree shadows; v4 doesn't.)

## Cut list
| # | Ad time | Clip | In → Out | Zoom | Expression / content |
|---|---|---|---|---|---|
| 1 | 0.00–1.33 | `38a5aa61` curtain peek | 0.00 → 1.33 | 1.00→1.03 | **Reveal** from behind the curtain, calm |
| 2 | 1.33–2.30 | `46112001` river beading | 0.00 → 0.97 | 1.06→1.15 | **Beading** macro, hands |
| 3 | 2.30–3.27 | `0a72a168` curtain | 4.00 → 4.97 | 1.25→1.28 | **Calm model gaze** |
| 4 | 3.27–4.23 | `64ef2cd4` glass door | 29.90 → 30.87 | 1.62→1.68 | Hands holding the **beading panel** |
| 5 | 4.23–5.20 | `38a5aa61` | 16.00 → 16.97 | 1.10→1.14 | **Playful smile** |
| 6 | 5.20–6.17 | `c2498167` river | 4.00 → 4.97 | 1.15→1.19 | **Side glance** over the water *(makeup matched)* |
| 7 | 6.17–7.13 | `46112001` | 4.30 → 5.27 | 1.00→1.07 | **Beading** + bell sleeve |
| 8 | 7.13–8.10 | `c2498167` | 8.05 → 9.02 | 1.10→1.16 | **Smile**, walking in *(makeup matched)* |
| 9 | 8.10–9.57 | **Triptych** | `46112001` 6.60 / `38a5aa61` 11.20 / `c2498167` 6.60 | — | Beading / calm / river glance *(river panel matched)* |
| 10 | 9.57–10.53 | `64ef2cd4` | 51.85 → 52.82 | 1.00→1.04 | **Joyful dance smile** |
| 11 | 10.53–12.47 | `10d20aa0` porch | 11.70 → 13.63 | 1.00→1.06 | Breakdown: **sleeve twirl**, eyes down (calm) |
| 12 | 12.47–13.43 | `0a72a168` | 8.85 → 9.82 | 1.10→1.14 | Beat returns: hands up, **smile** |
| 13 | 13.43–14.40 | `c2498167` | 0.30 → 1.27 | 1.00→1.05 | River **full look**, calm *(makeup matched)* |
| 14 | 14.40–15.13 | `0a72a168` | 18.90 → 19.63 | 1.22→1.25 | **Calm side profile** |
| 15 | 15.13–15.63 | `0a72a168` | 21.15 → 21.65 | 1.00→1.05 | **Close-up smile** |
| ↘ | 15.63–16.07 | dissolve | face × logo 6.10 → 6.53 | | Defocus-dissolve |
| 16 | 16.07–21.00 | logo | 6.53 → 11.47 | | Wordmark sews in, fade out |

Balance: calm 1, 3, 11, 13, 14 · smile 5, 8, 10, 12, 15 · glance 6, 9c · beading 2, 4, 7, 9a.

## River makeup match, by hand (Lightroom, river clips only)
Masks → Select People → **Facial Skin** (not body, not clothes):
- Exposure **+0.10** · Temp **+3** · Tint **+2** · Saturation **−4** · Texture **−8**
- **No** Shadows/Clarity changes (this keeps the face's natural light and shape)

Masks → Select People → **Lips**: Saturation **+18** · Hue **−5** · Exposure **+0.05** (soft coral-rose like the house shots)

Check side by side with a curtain frame: skin should read the same peach-bright tone and the lips the same coral-rose.
Nothing else on the face should look different.

## AI prompt (river shots only, optional)
```
Makeup-only touch-up to match the reference look: even the foundation tone to a bright, fresh peach-neutral
like the reference, and give the lips the same soft coral-rose MLBB colour. Keep the face exactly as it is:
same shape, same features, same natural light and shadows, same skin texture. No reshaping, no slimming,
no whitening, no heavy makeup. Do not touch the hijab, the kurung, or the background.
```
