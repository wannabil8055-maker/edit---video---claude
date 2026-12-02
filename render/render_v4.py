#!/usr/bin/env python3
"""
Kurung ad v4: a NEW edit plan ("Reveal & River") on the same v2 look.

Same as v2/v3: Dior beat grid & sound, dark-maroon lock, neutral camera-clean grade on the surroundings,
de-block + edge-only sharpening, defocus-dissolve into the logo needle.
New:
  * different structure: opens on the curtain REVEAL (Dior photobooth moment), river sequence in the middle,
    porch twirl as the breakdown "breath", different moments from every clip;
  * faces at the house (curtain / glass door / porch) are left exactly as filmed;
  * river faces get a MAKEUP-ONLY match to the house look (foundation tone/brightness + coral-rose lips);
    no shadow flattening, light smoothing only, so the face keeps its own shape and light.
"""
import render_v2 as R

R.SHOTS = [
    dict(n=1,  f=40, src="PEEK",  ss=0.00,  z=1.00, z1=1.03, cx=0.50, cy=0.63, note="curtain reveal (calm)"),
    dict(n=2,  f=29, src="BEAD",  ss=0.00,  z=1.06, z1=1.15, cx=0.50, cy=0.58, note="beading macro, hands"),
    dict(n=3,  f=29, src="CURT",  ss=4.00,  z=1.25, z1=1.28, cx=0.46, cy=0.55, note="calm model gaze"),
    dict(n=4,  f=29, src="GLASS", ss=29.90, z=1.62, z1=1.68, cx=0.50, cy=1.00, note="hands on beading panel"),
    dict(n=5,  f=29, src="PEEK",  ss=16.00, z=1.10, z1=1.14, cx=0.46, cy=0.60, note="playful smile"),
    dict(n=6,  f=29, src="LAKE",  ss=4.00,  z=1.15, z1=1.19, cx=0.48, cy=0.50, note="river: side glance"),
    dict(n=7,  f=29, src="BEAD",  ss=4.30,  z=1.00, z1=1.07, cx=0.50, cy=0.52, note="beading + sleeve"),
    dict(n=8,  f=29, src="LAKE",  ss=8.05,  z=1.10, z1=1.16, cx=0.49, cy=0.50, note="river: smile, walking in"),
    dict(n=9,  f=44, tri=[
        dict(src="BEAD", ss=6.60,  cx=0.50, cy=0.60, zw=1.00),   # beading band
        dict(src="PEEK", ss=11.20, cx=0.40, cy=0.45, zw=1.00),   # calm face band
        dict(src="LAKE", ss=6.60,  cx=0.48, cy=0.43, zw=1.40),   # river glance band
    ], note="Dior triptych: beading / calm / river glance"),
    dict(n=10, f=29, src="GLASS", ss=51.85, z=1.00, z1=1.04, cx=0.50, cy=0.63, note="joyful dance smile"),
    dict(n=11, f=58, src="PORCH", ss=11.70, z=1.00, z1=1.06, cx=0.52, cy=0.64, note="breakdown: sleeve twirl (calm)"),
    dict(n=12, f=29, src="CURT",  ss=8.85,  z=1.10, z1=1.14, cx=0.46, cy=0.60, note="beat returns: hands up, smile"),
    dict(n=13, f=29, src="LAKE",  ss=0.30,  z=1.00, z1=1.05, cx=0.50, cy=0.50, note="river: full look (calm)"),
    dict(n=14, f=22, src="CURT",  ss=18.90, z=1.22, z1=1.25, cx=0.45, cy=0.58, note="calm side profile"),
    dict(n=15, f=28, src="CURT",  ss=21.15, z=1.00, z1=1.05, cx=0.50, cy=0.42, note="close-up smile -> dissolve", last=True),
]
# makeup-only match at the river; house faces untouched
R.FACE_MATCH = {"LAKE": dict(skin_k=0.95, lip_k=1.0, lift=2.0, flatten=1.0, soften=0.25, ymax=0.55)}
R.FACE_REF_SHOT = 3      # house reference face = curtain calm close shot

if __name__ == "__main__":
    R.main()
