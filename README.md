# Sah Group — Logo Animation Showreels

Fast-paced motion-design logo reels for the Sah Group brands, rendered at 1920×1080 / 30 fps with a synced soundtrack.

| File | Brand | Palette | Length |
|---|---|---|---|
| `renders/01_AA_LAND_green.mp4` | AA LAND SDN BHD · Sah Group | green + black | 8.5 s loop |
| `renders/02_SAH_HARDWARE_red.mp4` | SAH HARDWARE | crimson red + charcoal | 7.5 s loop |
| `renders/03_SAH_ALUMINIUM_GLASS_blue.mp4` | SAH ALUMINIUM & GLASS | deep navy blue + black | 8.1 s loop |
| `renders/04_SAH_GROUP_triple_showreel.mp4` | All three + "SAH GROUP" finale | green → red → blue | 28.1 s loop |

## Sequence
Every brand opens the same way: glowing brand-colour streaks and sleek black streaks sweep across, trace the logo, then snap together with a flash and shockwave. Each business then gets its own styles:

- **AA LAND SDN BHD**: crisp minimalist emblem reveal → bold 3D beveled metal extrusion → glowing edge-light highlight
- **SAH HARDWARE**: sleek black business card mockup → heavy textured material finish
- **SAH ALUMINIUM & GLASS**: rotating 3D badge (brushed aluminium coin) → spinning 3D emblem sphere, looping cleanly

Transitions are whip pans, zoom punches, glowing diagonal wipes and glitch cuts. Every reel loops seamlessly.

## AA LAND logo
The supplied logo (`assets/aaland_logo_source.jpg`) is vectorised by `src/trace_logo.py` into `src/aaland_shapes.js`. The excavator is traced, and the roof, window and green "A" are redrawn as clean geometry. The text and phone numbers are left out. If you have a higher-resolution logo, re-run:
`python3 src/trace_logo.py <logo.jpg> src/aaland_shapes.js preview.png` (needs `opencv-python-headless`).

## Source
- `src/reel.html` + `src/reel.js` is the canvas animation engine. Open `src/reel.html?reel=aaland|hardware|alu|triple` in Chrome for a live preview.
- `src/render.js` renders frames headlessly with Playwright: `node src/render.js triple frames/triple`.
- `src/soundtrack.py` synthesises a 120 BPM track (kick, hats, sub, whooshes on cuts, impacts on logo snaps) from the reel's `cues.json`.
- Encode: `ffmpeg -framerate 30 -i frames/triple/f%05d.jpg -i frames/triple/audio.wav -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a aac -shortest out.mp4`

Brand names, colours, taglines, emblem geometry and each brand's scene list are defined in `src/reel.js` (`BRANDS`, `EMBLEMS`, `BRAND_SCENES`). The Hardware and Aluminium & Glass emblems are placeholder line-art marks. Replace them in `EMBLEMS` when official artwork is available.
