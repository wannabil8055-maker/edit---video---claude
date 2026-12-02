# WANSYE IRAAB Couture — Luxury Kurung Commercial (9:16)

High-fashion vertical commercial for the maroon baju kurung with gold front
beading and ombré olive-to-dark hijab.

**Deliverable:** `output/WansyeIraab_Kurung_Commercial_9x16.mp4`
(1080×1920, 30 fps, H.264 High, AAC 256 kbps, ~30 s, −14 LUFS)

## Creative

| Element | Treatment |
|---|---|
| Edit rhythm | 120 BPM grid (0.5 s beat). Editorial cuts every 2 beats, a one-cut-per-beat build (11–14 s), mid-shot “jump” punch-ins (wide → face / beading on the off-beat), zoom-through and whip transitions with radial / motion blur, soft cream flashes on the text beats. |
| Shot selection | Only moments where the hijab sits neatly over the chest — no wind-blown, adjusting or turning-away frames. Alternates gold-beading close-ups, editorial poses and warm candid smiles. |
| Colour | Soft, airy wedding grade on the *environment and light* only: lifted blacks/shadows, creamy rolled-off highlights, rose-lavender / warm-cream pastel split tint, desaturated sage greens, filmic highlight glow + mist diffusion. |
| Product protection | The kurung, hijab and beading are isolated per frame (mediapipe person parsing for clothes + a maroon colour key), feathered and temporally smoothed; inside that mask the original colour is kept exactly, so the rich maroon is untouched. Glow is attenuated on the product. |
| Typography | `RM 50` / `to secure yours.` (8–11 s) and `Pre order` / `in 2-4weeks.` (16–19 s). Cormorant Garamond letters stagger in on the beat, Pinyon Script reveals like handwriting, champagne-gold hairlines open on the next beat, the card pulses on every following beat. |
| Ending | Zoom-through into a blurred cream veil, then the WANSYE IRAAB logo animation (needle drop + writing) luma-keyed to transparent and recoloured deep maroon, morphing into the official logo image with a gold sheen sweep. |
| Music | Original track synthesised in `src/music.py` (no third-party audio): pad, glass pluck arp, kick/clap/hats, pumping bass, riser into the drop and into the logo, whooshes on every transition, bell motif while the logo writes. |

## Logo assets (transparent background)

`assets/logo/`
- `wansye_iraab_logo_white.png`, `wansye_iraab_logo_maroon.png` — RGBA, 1964×755
- `wansye_iraab_logo_animation_alpha.mov` — ProRes 4444 with alpha (1920×1080)
- `wansye_iraab_logo_animation_alpha.webm` — VP9 with alpha (web / CapCut-friendly)

## Rebuild

```bash
pip install numpy scipy opencv-python-headless pillow mediapipe
./make.sh
```

Source clips are read from the upload folder set in `src/edl.py` (`UPLOADS`).

| File | Purpose |
|---|---|
| `src/edl.py` | Shot list, beat grid, text timing |
| `src/grade.py` | Wedding grade + product protection masks |
| `src/typo.py` | Editorial typography animation |
| `src/render.py` | Motion, transitions, glow, text, logo compositing |
| `src/music.py` | Original soundtrack |
| `src/logo_assets.py` | Transparent logo exports |

Fonts: Cormorant Garamond and Pinyon Script (SIL Open Font License, see
`assets/fonts/`). Segmentation model: mediapipe `selfie_multiclass_256x256`
(Apache 2.0).
