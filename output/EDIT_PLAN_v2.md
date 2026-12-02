# Wansyeiiraab Couture: Kurung Ad v2 (restrained, camera-clean, Dior sound)

Rendered: `output/kurung_dior_ad_v2.mp4` · 1080×1920 · 30 fps · **21.0 s** · Dior reference audio (AAC 256k, −14 LUFS).
Renderer: `render/render_v2.py` (v1 kept as `render/render.py` for comparison).

## What changed from v1 (your feedback)

| Problem in v1 | Fix in v2 |
|---|---|
| Kurung turned **chilli red** | Kurung measured in every shot and **locked to its real dark maroon** (hue 348°, sat 0.76, brightness 0.34, measured from your un-edited indoor clips). Lakeside clips (which the phone made magenta and brighter) are pulled to the same maroon. Lips are protected. |
| **Yellow / warm** lighting | Neutral white balance (walls/curtain = pure white-grey), no warm tint, no colour-grading wheels, normal exposure (not over-bright). |
| **Pecah-pecah** / blocky | De-block (spp) + light temporal denoise **before** AI upscaling; grain removed; clarity cut from 22 → 7; sharpening only on real edges (beading, eyes, fabric folds); punch-ins capped at 1.3× so low-res clips aren't over-stretched. |
| **Choppy ending**: dip to black + long globe/map | Logo now enters at **6.10 s of the logo file** (needle already formed; globe & map skipped) through a **0.43 s defocus-dissolve** from your smile, landing exactly on the hush after the music's swell. |
| One triptych panel ran into a moment where the shawl swings aside | Replaced with glass-door 50.4–51.9 s (checked frame-by-frame, shawl fully down). |

## 1. Music map (Dior reference audio `a783f251`)

Tempo ≈ **124 BPM** (accent every 0.483 s). Structure: pulse **0–10.75 s** → quiet breakdown **10.75–12.45 s** → beat
returns **12.46 s** → swell peaks **~15.5 s** → hush **15.63–16.06 s** → soft outro from **16.06 s**.
All cuts land on accents, mostly every 2 accents (~0.97 s), the same rhythm as the Dior edit.
The soft outro bar (16.56–18.49 s) is repeated once on-beat so the logo can finish, then faded out.

## 2. Exact cut list

| # | Ad time | Cut lands on | Clip | In → Out (original clip) | Zoom | Expression / content |
|---|---|---|---|---|---|---|
| 1 | 0.00–1.33 | track start | `46112001` lake beading | 6.85 → 8.18 | 1.06→1.18 | **Beading macro open** |
| 2 | 1.33–2.30 | accent | `38a5aa61` curtain peek | 0.40 → 1.37 | 1.00→1.03 | Steps out of curtain, **calm** |
| 3 | 2.30–3.27 | accent | `38a5aa61` | 1.70 → 2.67 | 1.28 | **Calm model gaze** |
| 4 | 3.27–4.23 | accent | `46112001` | 4.60 → 5.57 | 1.00→1.07 | **Beading** + sleeve |
| 5 | 4.23–5.20 | accent | `38a5aa61` | 3.95 → 4.92 | 1.10 | Wave + **natural smile** |
| 6 | 5.20–6.17 | accent | `c2498167` lake | 0.10 → 1.07 | 1.00→1.04 | Full look, **calm** |
| 7 | 6.17–7.13 | accent | `c2498167` | 2.00 → 2.97 | 1.28 | **Side glance** over water |
| 8 | 7.13–8.10 | accent | `10d20aa0` porch | 18.50 → 19.47 | 1.04→1.09 | Hands on **beading**, eye contact |
| 9 | 8.10–9.57 | accent | **Triptych** | `46112001` 6.60 / `64ef2cd4` 50.40 / `c2498167` 2.40 (1.47 s each) | — | **Beading / soft smile / glance** |
| 10 | 9.57–10.53 | accent | `64ef2cd4` glass | 47.50 → 48.47 | 1.00→1.04 | **Joyful smile** |
| 11 | 10.53–12.47 | **breakdown** | `64ef2cd4` | 24.00 → 25.93 | 1.00→1.06 | Graceful turn, **calm** (slow "breath" shot) |
| 12 | 12.47–13.43 | **beat returns** | `64ef2cd4` | 49.40 → 50.37 | 1.18→1.22 | **Laughing glance** |
| 13 | 13.43–14.40 | accent | `0a72a168` curtain | 16.00 → 16.97 | 1.18→1.25 | Hands framing **beading** |
| 14 | 14.40–15.13 | accent | `0a72a168` | 18.90 → 19.63 | 1.22→1.25 | **Calm side profile** |
| 15 | 15.13–15.63 | accent | `0a72a168` | 21.15 → 21.65 | 1.00→1.05 | **Close-up smile** |
| ↘ | **15.63–16.07** | swell ends → hush | shot 15 (21.65→22.08) **× logo 6.10→6.53** | | | **Defocus-dissolve** (face blurs softly as needle fades in) |
| 16 | 16.07–21.00 | outro beat | logo `29d65c7e` | 6.53 → 11.47 | fit width | "WANSYE IRAAB" sews in at **16.5 s** (on the outro beat), "Couture" done ≈ 19.8 s, hold, **0.4 s fade-out with the music** |

Expression balance: calm 2, 3, 6, 11, 14 · smile 5, 9b, 10, 12, 15 · glance 7, 9c, 12 · beading 1, 4, 8, 9a, 13.

### How to rebuild the ending by hand (CapCut/VN)
1. Put the logo clip on the track **above** shot 15; trim its start to **6.10 s** (needle visible, no globe/map).
2. Slide it so it starts at **15.63 s** (the end of the music swell).
3. Add a **Blur/Defocus dissolve** (or "Dissolve" + keyframed Gaussian blur 0 → 25 on shot 15), length **0.43 s**, ending at **16.07 s**.
4. Let the logo run to **11.47 s** of its own timeline (ad 21.00 s); **fade out 0.4 s** (video) and **1.3 s** (audio) at the end.
5. Never insert black between the face and the logo; the logo's own dark background *is* the transition colour.

### Hijab coverage (strict), all rejected ranges
`64ef2cd4` 39.0–45.8 (shawl twists on spin) · `46112001` 1.5–3.6 (wind + fixing) and 6.0–6.5 (hem shifted) ·
`10d20aa0` 0.0–2.5 (pinning) · `38a5aa61` 5.4–7.0 (turn, shawl swings aside) · `c2498167` 9.2→end (edge lifts) ·
end of every clip (walking to phone). Every used range was checked at 2–4 fps.

## 3. Restrained colour & camera-polish settings (Lightroom Mobile)

### 3a. White balance & exposure per clip (eyedropper on the white curtain/wall first)
| Clip | Temp | Tint | Exposure |
|---|---|---|---|
| Curtain `0a72a168` | 0 | 0 | **+0.25** |
| Curtain peek `38a5aa61` | −2 | 0 | **+0.30** |
| Glass door `64ef2cd4` | 0 | −2 | **+0.40** |
| Porch `10d20aa0` | −4 | −3 | **+0.35** |
| Lake `c2498167` | +3 | 0 | 0 |
| Lake beading `46112001` | 0 | 0 | **−0.15** |

### 3b. Master (all clips), deliberately light
- **Light:** Contrast **+5** · Highlights **−20** · Shadows **+12** · Whites **+8** · Blacks **−4** · Curve: none
- **Color:** Vibrance **0** · Saturation **−2** · Color Grading wheels: **all 0** (this is what made v1 yellow)
- **Effects:** Texture **+6** · Clarity **+4** · Dehaze 0 · Vignette **−4** · **Grain 0** (grain on phone footage = pecah)

### 3c. Dark-maroon protection (Color Mixer / HSL)
| Colour | Hue | Sat | Lum | Why |
|---|---|---|---|---|
| **Red** | **−6** | **−8** | **−12** | Pulls away from orange/chilli toward burgundy, keeps it deep |
| **Magenta** (lake clips only) | **+25** beading clip / **+12** lake wide | −10 | **−15** / −8 | Phone made these clips magenta & bright |
| Orange (skin) | +2 | −5 | **+10** | Fresh bright skin without making the kurung lighter |
| Yellow (gold beads) | 0 | +3 | +4 | Subtle sparkle only |
| Green | 0 | **−30** | 0 | Removes green cast from glass/leaves |
| Aqua | 0 | −15 | 0 | |

Check: the kurung should read **dark wine/maroon** on your phone at full brightness. If it looks like
cili merah, lower Red Lum another −5 and Red Sat −5. Never raise Red Saturation.

### 3d. Anti-blur / anti-pecah (Detail panel or desktop Lightroom/Premiere)
- **Noise Reduction:** Luminance **30** · Detail **50** · Contrast 0 · **Color NR 35** (removes blocky colour blotches)
- **Sharpening:** Amount **35** · Radius **0.8** · Detail **15** (low = doesn't sharpen noise) · **Masking 75** (edges only)
- Order matters: **denoise first, then sharpen**. Sharpen > 50 or Clarity > 15 brings the pecah back.

### 3e. Bright, "no-makeup" skin (Masks → Select People → Facial Skin + Body Skin)
Exposure **+0.15** · Texture **−15** · Clarity **−5** · Saturation **−5** · Temp **0** (no yellow).
Lips (separate people mask): Saturation **+4** only. No reshaping.

## 4. CapCut / VN equivalents
1. **Enhance quality: ON** · **Reduce noise: ON (medium)**: always before any adjustment.
2. Adjust: Brightness +4 · Contrast +4 · Saturation −3 · Exposure +4 (porch/glass +8) · **Sharpen +12** (max 15) ·
   Highlight −12 · Shadow +8 · **Temperature 0** (−3 if any clip looks yellow) · Fade 0 · Vignette 3 · **Grain 0**.
3. HSL: Red Sat −8, Lum −10 · Magenta Hue toward red +15 (lake clips) · Green Sat −30.
4. Retouch: Smooth **10** · Brighten skin **12** · Makeup **off** (or Natural ≤ 10 %) · **no face/body reshape**.
5. Export **1080p · 30 fps · bitrate Higher · HDR off**. In Instagram: Settings → Data usage → **Upload at highest quality: ON**.

## 5. AI / editor prompts

**Anti-blur / anti-pecah (Topaz Video AI, recommended over generative tools)**
Pass 1 **Nyx** (denoise): Reduce noise 25, Recover detail 10. Pass 2 **Proteus (manual)**: Revert compression **60**,
Recover details 15, Sharpen **8**, Reduce noise 15, Dehalo 15, Anti-alias/Deblur 10, upscale 2×.
Close-ups (shots 3, 15): **Iris** instead of Proteus, same values.

```
Clean up this smartphone fashion video so it looks shot on a Canon R50 / Sony a6400: remove compression
blockiness, macro-blocking, mosquito noise and colour blotches first, then restore natural edge detail in
the chiffon, the gold hand-beading and the eyes. Natural camera contrast, no halos, no over-sharpening,
no plastic skin, no added grain. Keep the kurung's true dark maroon colour, the hijab drape and coverage,
the face and every bead exactly as they are. 1080x1920, 30 fps, temporally stable (no flicker).
```

**Bright skin, light "no-makeup" Malay model look**
```
Very subtle retouch only: bright, fresh, even skin tone with natural skin texture still visible, a soft
healthy glow on the cheekbones, faint natural rosy-peach flush, softly groomed natural brows, nude-rose
MLBB lips with a light natural sheen. Neutral white light, not yellow or orange. No heavy foundation,
no contour, no false lashes, no whitening, no face or body reshaping. Keep her identity, the hijab
exactly as worn (fully covering the chest) and the dark maroon kurung unchanged.
```

**Smooth logo transition (CapCut AI / editor assistant / brief for an editor)**
```
End the video with a smooth, seamless transition into the WANSYE IRAAB Couture logo animation.
Trim the logo clip to start at 6.10 s (the needle is already formed; skip the globe and map zoom).
Begin a 0.43-second defocus dissolve at 15.63 s, exactly where the music swell ends: the final smiling
close-up softly blurs and fades while the needle fades in over the logo's dark background. No cut to
black, no flash, no zoom. The dissolve finishes at 16.07 s on the first soft beat of the outro; the
WANSYE IRAAB wordmark sews in on the next beat (16.5 s), "Couture" completes, holds ~1.2 s, then the
picture fades out over 0.4 s together with a 1.3 s music fade. Total length 21.0 s.
```

**Negative prompt (any generative tool)**
```
chilli red, orange-red, neon red, magenta kurung, oversaturated, yellow cast, orange cast, heavy grade,
blocky, pixelated, compression artifacts, halos, oversharpened, grain, plastic skin, heavy makeup,
face reshaping, slimming, changed hijab, hijab lifted, exposed chest, altered beading, extra beads, flicker
```

## 6. ⚠️ About the Dior sound
The soundtrack is Dior's campaign audio taken from the TikTok you recorded. It's in the file because you asked,
but it is **copyrighted**:
- TikTok/Instagram may **mute** the video, block it from **Boost / paid ads**, or restrict reach.
- Safer: on TikTok open the Dior post → **"Use this sound"** and attach it in-app (licensed for organic posts),
  or pick a similar soft-luxe ~124 BPM track from the **Commercial Music Library** if you'll run paid ads.
- The cuts in this edit are timed to that track; any replacement at ~124 BPM with a pause near 10.8 s and a
  build to ~15.6 s will keep the edit in sync.

## 7. Re-render
```
pip install "opencv-contrib-python-headless<5" numpy
python3 render/render_v2.py --src <folder with the 8 uploads> --out output/kurung_dior_ad_v2.mp4
python3 render/render_v2.py --src <folder> --stills preview/      # quick graded stills
```

## 8. v3 update: face makeup matched (5.2–9.6 s)
`output/kurung_dior_ad_v3.mp4` = v2 + face match. The lakeside shots (5.20–7.13 s), the lake panel of the
triptych (8.10–9.57 s) and the porch shot (7.13–8.10 s) had a darker, greyer face (tree shade / porch) and pale
or nude lips, unlike the curtain clips. Their faces are now matched to the curtain look (reference = shot 3):
- skin tone & brightness transferred inside the face only (hijab, kurung and background untouched),
  with a soft "frontal fill" that lifts the tree-shade shadows while keeping eyes, brows and skin texture;
- lips tinted to the same soft coral-rose as the curtain shots, limited to the mouth (no bleed on turned faces).

If editing by hand: on those clips use Masks → Select People → Facial Skin: Exposure **+0.35** (porch +0.45),
Shadows **+20**, Temp **+4**, Tint **+3**, Texture −15; Lips mask: Saturation **+15**, Hue **−4**, Exposure +0.1.
