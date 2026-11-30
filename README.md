# Sah Group — Logo Animation Showreels

Fast-paced motion-design logo reels for the Sah Group brands, rendered at 1920×1080 / 30 fps with a synced soundtrack.

| File | Brand | Palette | Length |
|---|---|---|---|
| `renders/01_AA_LAND_green.mp4` | AA LAND · Sah Group (construction) | emerald green + black | 14 s loop |
| `renders/02_SAH_HARDWARE_red.mp4` | SAH HARDWARE | crimson red + charcoal | 14 s loop |
| `renders/03_SAH_ALUMINIUM_GLASS_blue.mp4` | SAH ALUMINIUM & GLASS | deep navy blue + black | 14 s loop |
| `renders/04_SAH_GROUP_triple_showreel.mp4` | All three + "SAH GROUP" finale | green → red → blue | 46 s loop |

## Sequence (each brand)
1. **Light streaks**: glowing brand-colour streaks and sleek black streaks with silver edges sweep across, converge, and trace the emblem, then snap together with a flash and shockwave.
2. **Minimal reveal**: flat emblem revealed from a scan line, and the title's letter spacing tightens.
3. **3D extrusion**: perspective-extruded metallic emblem with a moving sheen, blueprint dimension lines, a floor grid and columns of light.
4. **Neon outline**: flicker-on neon tubes with a spark sweeping along the outline.
5. **Card mockup**: dark matte business card with a spot-gloss logo and a glare sweep, with the brand-colour back card behind it.
6. **Embossed surface**: raised emblem and debossed title on a textured material under a moving raking light.
7. **Spinning sphere**: emblem mapped onto a rotating glass sphere with an orbit ring and particles, settling face-on.

Transitions are whip pans, zoom punches, glowing diagonal wipes and glitch cuts. Every reel loops seamlessly: the last frame transitions into the first.

## Source
- `src/reel.html` + `src/reel.js` is the canvas animation engine. Open `src/reel.html?reel=aaland|hardware|alu|triple` in Chrome for a live preview.
- `src/render.js` renders frames headlessly with Playwright: `node src/render.js triple frames/triple`.
- `src/soundtrack.py` synthesises a 120 BPM track (kick, hats, sub, whooshes on cuts, impacts on logo snaps) from the reel's `cues.json`.
- Encode: `ffmpeg -framerate 30 -i frames/triple/f%05d.jpg -i frames/triple/audio.wav -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a aac -shortest out.mp4`

Brand names, colours, taglines and emblem geometry are defined at the top of `src/reel.js` (`BRANDS`, `EMBLEMS`). The emblems are original line-art marks drawn for this reel. To use official logo artwork, replace the polylines in `EMBLEMS`.
