"""Edit decision list: old-money kurung ad, set to "Love Story" (Indila).

Grid: ~64 BPM -> 1 bar = 3.75 s, half bar = 1.875 s. The first chorus
downbeat (M) sits at 15.0 s. 12 bars = 45.0 s: 4 pre-chorus, 6 chorus,
2 on the logo. Picture only; the song is added in-app from the licensed
library and aligned so M lands at 15.0 s.

Shot fields
  clip      label (see CLIPS)
  src       source in-point (s)
  t0, t1    timeline start / end (s)
  speed     playback speed (<1 = slow motion, motion-interpolated)
  z         (start, end) scale relative to a full-frame 9:16 cover crop
  c0, c1    (cx, cy) normalised framing centre at start / end
  xd        cross-dissolve INTO this shot, in frames (0 = clean cut)
"""

FPS = 30
W, H = 1080, 1920
BAR = 3.75
HALF = BAR / 2
M = 15.0                      # first chorus downbeat
DIP0, DIP1 = 36.9, 37.5       # dip to black before the logo
LOGO_T0 = 37.5
LOGO_SRC0, LOGO_SRC1 = 5.6, 13.0
END = 45.0

UPLOADS = "/root/.claude/uploads/8021c351-2fab-51c9-baad-76f5b1f3cca0"
LOGO_ANIM = "e47fb2f4-wansye-iraab-couture-logo-1920x1080.mp4"

# label -> (file, width, height, duration)
CLIPS = {
    "A": ("d658e1c9-video_20261203_062521_edit.mp4", 800, 1920, 10.96),
    "B": ("f2cb13ad-video_20261203_062654_edit.mov", 800, 1920, 16.76),
    "C": ("7bb8c686-8097109851980483896.mp4", 534, 1280, 24.39),
    "D": ("a5817b28-5979908955659683028.mov", 534, 1280, 22.22),
    "E": ("41338fff-5979908955659683028.mov", 534, 1280, 28.08),
    "F": ("d931d928-video_20261202_173516.mov", 720, 1280, 20.91),
    "G": ("c27bb85b-video_20261202_172749.mp4", 720, 1280, 20.54),
}


def S(n, clip, src, t0, t1, speed, z, c0, c1=None, xd=8, note=""):
    return dict(n=n, clip=clip, src=src, t0=t0, t1=t1, speed=speed, z=z,
                c0=c0, c1=c1 or c0, xd=xd, note=note)


SHOTS = [
    S(1, "F", 0.30, 0.000, 3.750, 1.0, (1.30, 1.36), (0.50, 0.47), xd=0,
      note="faceless beading, slow push; fade up from black"),
    S(2, "A", 0.00, 3.750, 7.500, 0.8, (1.00, 1.03), (0.50, 0.53), xd=10,
      note="full body in the door frame, calm"),
    S(3, "C", 7.50, 7.500, 11.250, 1.0, (1.00, 1.02), (0.50, 0.53), xd=10,
      note="three-quarter, side glance, sleeve flare"),
    S(4, "B", 0.50, 11.250, 15.000, 1.0, (1.30, 1.30), (0.50, 0.56), (0.50, 0.715), xd=8,
      note="waist-up, hands clasped; tilt down to the beading"),
    S(5, "E", 3.40, 15.000, 18.750, 0.5, (1.06, 1.08), (0.50, 0.52), xd=0,
      note="chorus downbeat: soft smile, hand on the curtain"),
    S(6, "D", 6.00, 18.750, 20.625, 1.0, (1.04, 1.05), (0.50, 0.52), xd=8,
      note="candid hand on the curtain, calm"),
    S(7, "A", 5.00, 20.625, 22.500, 1.0, (1.00, 1.01), (0.50, 0.53), xd=8,
      note="side glance"),
    S(8, "C", 18.40, 22.500, 26.250, 1.0, (1.00, 1.10), (0.50, 0.53), (0.50, 0.58), xd=10,
      note="push toward the waist / beading, calm"),
    S(9, "B", 15.30, 26.250, 28.125, 1.15 / 1.875, (1.00, 1.01), (0.50, 0.53), xd=8,
      note="arms open, soft smile"),
    S(10, "D", 16.20, 28.125, 30.000, 1.0, (1.08, 1.09), (0.50, 0.55), xd=8,
      note="eyes-closed soft smile, hands near the beading"),
    S(11, "G", 8.20, 30.000, 31.875, 1.0, (1.12, 1.13), (0.50, 0.60), xd=8,
      note="faceless beading, cropped from the top"),
    S(12, "E", 14.40, 31.875, 33.750, 0.5, (1.04, 1.05), (0.50, 0.52), xd=8,
      note="side glance"),
    S(13, "D", 12.20, 33.750, 37.500, 1.0, (1.08, 1.00), (0.50, 0.52), xd=12,
      note="calm final hold, slow pull-out, dip to black"),
]

# optional offer lines on the logo card (rendered only in the "text" version)
OFFER = [
    dict(t=42.0, text="RM 50 to secure yours."),
    dict(t=42.5, text="Pre order in 2-4weeks."),
]
