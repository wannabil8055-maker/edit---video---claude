"""Edit decision list for the WANSYE IRAAB kurung commercial (9:16, 30 fps).

Music is 120 BPM -> one beat = 0.5 s. Every cut, punch-in and text hit sits on
the beat grid. Only moments where the hijab sits neatly over the chest were
selected (no wind-blown / adjusting / turning-away frames).

Fields
  clip     source id (prefix of the uploaded file name)
  src      source in-point (s)
  t0, t1   output start / end (s)
  speed    playback speed (<1 = slow motion)
  motion   'in' | 'out' | 'punch' | 'jump'
  z        (z_start, z_end) zoom relative to a full-frame cover crop
  c        (cx, cy) normalised framing centre
  c2, z2   'jump' only: framing after the mid-shot beat (framing shift)
  tin      transition INTO this shot: cut | zoom | whip | flash | fadein
  dir      whip direction (+1 / -1)
"""

BPM = 120
BEAT = 60.0 / BPM
FPS = 30
W, H = 1080, 1920
LOGO_T0 = 24.2      # logo animation begins
END = 30.0

UPLOADS = "/root/.claude/uploads/8021c351-2fab-51c9-baad-76f5b1f3cca0"
SOURCES = {
    "c16ebceb": "c16ebceb-video_20261203_062521_edit.mp4",
    "5013fa02": "5013fa02-video_20261203_062654_edit.mov",
    "e4a1610a": "e4a1610a-7594294781824787303.mp4",
    "900538b0": "900538b0-8097109851980483896.mp4",
    "f7c2e45c": "f7c2e45c-5979908955659683028.mov",
    "2549d4ac": "2549d4ac-5979908955659683028.mov",
    "f30c8ba9": "f30c8ba9-video_20261202_173516.mov",
    "cadaa053": "cadaa053-video_20261202_172749.mp4",
}
LOGO_ANIM = "e47fb2f4-wansye-iraab-couture-logo-1920x1080.mp4"
LOGO_IMG = "2da32586-image.jpg"


def S(clip, src, t0, t1, motion, z, c, tin="cut", speed=1.0, c2=None, z2=None, d=1):
    return dict(clip=clip, src=src, t0=t0, t1=t1, motion=motion, z=z, c=c,
                tin=tin, speed=speed, c2=c2, z2=z2, dir=d)


SHOTS = [
    # --- opening: gold beading details ------------------------------------
    S("f30c8ba9", 0.3, 0.0, 1.0, "in", (1.15, 1.32), (0.50, 0.60), "fadein"),
    S("e4a1610a", 0.0, 1.0, 1.5, "punch", (1.25, 1.25), (0.50, 0.55), "zoom"),
    S("cadaa053", 7.6, 1.5, 2.0, "punch", (1.12, 1.12), (0.50, 0.62), "cut"),
    # --- editorial poses -----------------------------------------------------
    S("c16ebceb", 0.3, 2.0, 3.0, "jump", (1.0, 1.04), (0.50, 0.56), "zoom",
      c2=(0.50, 0.55), z2=1.75),
    S("5013fa02", 1.0, 3.0, 4.0, "out", (1.32, 1.05), (0.50, 0.55), "whip", d=1),
    S("900538b0", 8.5, 4.0, 5.0, "jump", (1.0, 1.04), (0.50, 0.56), "cut",
      c2=(0.52, 0.55), z2=1.6),
    S("2549d4ac", 3.4, 5.0, 6.0, "in", (1.0, 1.12), (0.50, 0.56), "zoom", speed=0.5),
    S("f30c8ba9", 12.6, 6.0, 7.0, "out", (1.42, 1.15), (0.50, 0.58), "whip", d=-1),
    S("f7c2e45c", 2.0, 7.0, 8.0, "jump", (1.0, 1.04), (0.50, 0.56), "cut",
      c2=(0.50, 0.78), z2=1.55),
    # --- "RM 50 to secure yours." -------------------------------------------
    S("5013fa02", 6.0, 8.0, 9.0, "in", (1.0, 1.10), (0.50, 0.56), "flash"),
    S("cadaa053", 18.0, 9.0, 10.0, "out", (1.30, 1.10), (0.50, 0.55), "zoom"),
    S("900538b0", 14.0, 10.0, 11.0, "in", (1.05, 1.18), (0.50, 0.56), "whip", d=1),
    # --- fast build: one cut per beat ---------------------------------------
    S("e4a1610a", 5.8, 11.0, 11.5, "punch", (1.20, 1.20), (0.50, 0.50)),
    S("c16ebceb", 4.3, 11.5, 12.0, "punch", (1.35, 1.35), (0.50, 0.55)),
    S("f30c8ba9", 3.2, 12.0, 12.5, "punch", (1.25, 1.25), (0.50, 0.60)),
    S("2549d4ac", 12.0, 12.5, 13.0, "punch", (1.20, 1.20), (0.50, 0.56)),
    S("cadaa053", 8.6, 13.0, 13.5, "punch", (1.25, 1.25), (0.50, 0.60)),
    S("5013fa02", 9.0, 13.5, 14.0, "punch", (1.50, 1.50), (0.50, 0.50)),
    # --- smiles + "Pre order in 2-4weeks." ------------------------------------
    S("5013fa02", 15.2, 14.0, 15.0, "out", (1.60, 1.25), (0.50, 0.50), "zoom"),
    S("f7c2e45c", 16.3, 15.0, 16.0, "jump", (1.0, 1.04), (0.50, 0.56), "whip",
      c2=(0.50, 0.45), z2=1.8, d=-1),
    S("2549d4ac", 19.4, 16.0, 17.0, "in", (1.0, 1.10), (0.50, 0.56), "flash", speed=0.5),
    S("e4a1610a", 6.3, 17.0, 18.0, "out", (1.35, 1.10), (0.50, 0.55), "zoom"),
    S("900538b0", 18.8, 18.0, 19.0, "in", (1.0, 1.12), (0.50, 0.56), "whip", d=1),
    S("f30c8ba9", 4.4, 19.0, 20.0, "jump", (1.15, 1.18), (0.50, 0.55), "cut",
      c2=(0.50, 0.45), z2=1.6),
    # --- finale ---------------------------------------------------------------
    S("c16ebceb", 1.2, 20.0, 21.0, "out", (1.25, 1.0), (0.50, 0.56), "zoom", speed=0.6),
    S("f7c2e45c", 21.0, 21.0, 22.0, "in", (1.0, 1.12), (0.50, 0.40), "whip", d=-1),
    S("900538b0", 23.1, 22.0, END, "in", (1.0, 1.15), (0.50, 0.42), "zoom", speed=0.47),
]

# On-screen typography, synced to beats
TEXT_CARDS = [
    dict(t0=8.0, t1=11.0, kind="price"),      # "RM 50" / "to secure yours."
    dict(t0=16.0, t1=19.0, kind="preorder"),  # "Pre order" / "in 2-4weeks."
]
