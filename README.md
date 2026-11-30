# WANSYE IRAAB Couture — logo animation

Minimal white-on-matte-black (#0A0A0A) logo reveal, 13 s @ 60 fps.

**Rendered videos:** `output/`
- `wansye-iraab-couture-logo-1920x1080.mp4` — 16:9 (YouTube, web, presentations)
- `wansye-iraab-couture-logo-1080x1080.mp4` — 1:1 (Instagram feed)
- `wansye-iraab-couture-logo-1080x1920.mp4` — 9:16 (Reels, TikTok, Stories)

## Storyboard
| Time | Beat |
|---|---|
| 0.0–3.6 s | White wireframe globe fades in and spins quickly (a full turn: Pacific → Americas → Africa → Asia) with a tilted orbit ring and satellite dot, then eases to rest on Malaysia |
| 2.5–3.4 s | White location pin drops onto Kuala Lumpur; Malaysia brightens a little |
| 3.0–4.8 s | "MALAYSIA" appears in letter-spaced serif beside the pin, with a hairline underline that draws in |
| 3.2–6.0 s | Camera pushes in (exponential zoom) toward the pin; the map dissolves into black |
| 4.8–6.7 s | Pin turns upright with a half spin and becomes the needle: round head → eye, point → needle tip |
| 6.5–8.4 s | "WANSYE" and "IRAAB" slide out from behind the needle on either side |
| 7.0–10.2 s | A fine thread from the needle's eye writes "Couture" stroke by stroke |
| 10.2–10.9 s | Thread falls away; final lock-up holds until 13 s |

## Rebuilding
```
cd anim
npm install
pip install scikit-image pillow scipy
python3 prep_couture.py                      # skeleton/pen path for "Couture"
node render.js ../output/out.mp4 1920 1080 2  # width height supersample
```
Open `anim/index.html` through any static server to preview it in real time.
Timing lives in `renderFrame()` in `anim/index.html`.

Fonts: Cormorant Garamond (serif) and Allison (script), both SIL Open Font License.
Map data: Natural Earth via `world-atlas`, public domain.
