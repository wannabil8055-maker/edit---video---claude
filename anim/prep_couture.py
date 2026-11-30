"""Render 'Couture' in Allison, skeletonize it, and order the skeleton into a pen path."""
import json, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from skimage.morphology import skeletonize
from scipy import ndimage

FS = 420
font = ImageFont.truetype('fonts/allison-latin-400-normal.woff', FS)
txt = 'Couture'
l, t, r, b = font.getbbox(txt)
pad = 40
W, H = r - l + 2 * pad, b - t + 2 * pad
im = Image.new('L', (W, H), 0)
ImageDraw.Draw(im).text((pad - l, pad - t), txt, font=font, fill=255)
a = np.array(im)
im.save('couture.png')

sk = skeletonize(a > 110)
ys, xs = np.nonzero(sk)
pts = set(zip(xs.tolist(), ys.tolist()))
N8 = [(-1,-1),(0,-1),(1,-1),(-1,0),(1,0),(-1,1),(0,1),(1,1)]
def nb(p):
    return [(p[0]+dx, p[1]+dy) for dx, dy in N8 if (p[0]+dx, p[1]+dy) in pts]

lab, n = ndimage.label(sk, structure=np.ones((3,3)))
comps = []
for i in range(1, n + 1):
    cy, cx = np.nonzero(lab == i)
    c = list(zip(cx.tolist(), cy.tolist()))
    comps.append(c)
big = max(len(c) for c in comps)
main = sorted([c for c in comps if len(c) > 0.12 * big], key=lambda c: min(p[0] for p in c))
small = sorted([c for c in comps if 8 <= len(c) <= 0.12 * big], key=lambda c: min(p[0] for p in c))

seq = []  # list of (x, y, penjump)
for comp in main + small:
    cs = set(comp)
    ends = [p for p in comp if len(nb(p)) == 1] or comp
    start = min(ends, key=lambda p: (p[0], p[1]))
    visited = set()
    stack = [start]
    hist = []
    jumped = True
    # direction-preferring DFS: follow the straightest continuation, backtrack when stuck
    cur = start
    visited.add(cur); seq.append((cur[0], cur[1], 1)); hist.append(cur)
    path_stack = [cur]
    while path_stack:
        cur = path_stack[-1]
        cand = [q for q in nb(cur) if q not in visited]
        if not cand:
            path_stack.pop()
            jumped = True
            continue
        if len(hist) >= 2:
            ref = hist[max(0, len(hist) - 6)]
            dx, dy = cur[0] - ref[0], cur[1] - ref[1]
            dn = math.hypot(dx, dy) or 1
            def score(q):
                ex, ey = q[0] - cur[0], q[1] - cur[1]
                return -(ex * dx + ey * dy) / (dn * math.hypot(ex, ey))
            cand.sort(key=score)
        q = cand[0]
        visited.add(q)
        seq.append((q[0], q[1], 1 if jumped else 0))
        jumped = False
        hist.append(q)
        path_stack.append(q)

# subsample every 2nd point but keep jump markers
out = []
for i, (x, y, j) in enumerate(seq):
    if j or i % 2 == 0:
        out.append([x, y, j])
# smoothed pen tip (low-pass, so jumps glide instead of teleporting)
tip = []
sx, sy = out[0][0], out[0][1]
for x, y, j in out:
    sx += (x - sx) * 0.18; sy += (y - sy) * 0.18
    tip.append([round(sx, 1), round(sy, 1)])
# stroke half width estimate
dist = ndimage.distance_transform_edt(a > 110)
sw = float(np.median(dist[sk]))
json.dump({'w': W, 'h': H, 'pts': out, 'tip': tip, 'halfStroke': sw}, open('couture.json', 'w'))
print(W, H, len(seq), len(out), 'components', len(main), len(small), 'halfstroke', sw)
