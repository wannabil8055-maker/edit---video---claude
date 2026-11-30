# AA LAND SDN BHD: 3D logo reveal

An 8-second cinematic 3D logo animation (1920×1080, 60 fps, stereo sound design),
built procedurally with three.js and rendered frame by frame in headless Chromium.

**Final video:** [`AA_LAND_logo_reveal.mp4`](AA_LAND_logo_reveal.mp4)

## Sequence

| Time | Beat | What happens |
|---|---|---|
| 0:00 – 0:02 | The Sweeping Groundwork | Semi-transparent green and metallic-black ring segments spiral in from the edges of the frame, guided by glowing motion-path arrows, then plunge into the ground with a green flash. |
| 0:02 – 0:04 | Constructing the Icons | The house roof, chimney, window frame and the black/green "A" extrude up out of the ground. The window panes pop forward. The excavator boom, stick and bucket fly in and couple together, then wind up. |
| 0:04 – 0:06 | Impact & Alignment | The bucket slams the ground: camera shake, green spark burst, debris, dust and shockwave ripples across the floor. The arm lifts and docks onto the A, and the logo rotates to face the camera. |
| 0:06 – 0:08 | Text Reveal & Lockup | "AA LAND SDN BHD" extrudes letter by letter from the ground. A light glint sweeps across the edges, and the camera settles into a centred, front-on lockup with no phone numbers. |

Sound (all synthesized in `audio.py`): swirling whooshes, a sub-boom plunge, mechanical servo and
hydraulic whirs, metallic clanks as parts lock in, a heavy impact with debris crackle, a docking clank,
rapid letter clunks, a final lock-up hit and a shimmer for the glint.

## Re-render

```bash
npm install
pip install numpy scipy
node render.js --fps 60                 # -> out/video_noaudio.mp4
python3 audio.py                        # -> out/audio.wav
ffmpeg -i out/video_noaudio.mp4 -i out/audio.wav -c:v copy -c:a aac -b:a 256k -shortest AA_LAND_logo_reveal.mp4
```

Quick checks: `node render.js --stills 1,3,4.2,7.9` writes PNG stills to `out/`.
For a live preview, serve this folder and open `index.html?play`.

Files: `scene.js` holds the geometry, materials, timeline and camera, `render.js` drives the frame
capture and ffmpeg, and `audio.py` does the sound design. Timings are listed in the `T` object in
`scene.js` and mirrored in `audio.py`.
