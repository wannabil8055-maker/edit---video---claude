/* Sah Group logo showreel engine.
 * Deterministic: render(t) draws the frame at time t (seconds).
 * Open reel.html?reel=aaland|hardware|alu|triple in a browser to preview in real time.
 */
(() => {
'use strict';
const W = 1920, H = 1080;
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const REEL = params.get('reel') || 'triple';

// ---------------------------------------------------------------- utils
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const norm = (t, a, b) => clamp((t - a) / (b - a));
const E = {
  outExpo: t => t >= 1 ? 1 : 1 - Math.pow(2, -10 * t),
  inExpo: t => t <= 0 ? 0 : Math.pow(2, 10 * t - 10),
  inOutExpo: t => t <= 0 ? 0 : t >= 1 ? 1 : t < .5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2,
  outCubic: t => 1 - Math.pow(1 - t, 3),
  inCubic: t => t * t * t,
  inOutCubic: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  outBack: t => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  outQuart: t => 1 - Math.pow(1 - t, 4),
};
function rng(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const hexRgb = h => { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
const rgba = (h, a) => { const [r, g, b] = hexRgb(h); return `rgba(${r},${g},${b},${a})`; };
const mix = (h1, h2, t) => {
  const a = hexRgb(h1), b = hexRgb(h2);
  return '#' + a.map((v, i) => Math.round(lerp(v, b[i], t)).toString(16).padStart(2, '0')).join('');
};
function makeCanvas(w = W, h = H) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

// ---------------------------------------------------------------- emblem geometry (unit space ~[-1,1])
const P = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
function regular(n, r, rot) { const p = []; for (let i = 0; i < n; i++) p.push(P(r, rot + i * TAU / n)); return p; }
function circle(r, n = 96) { return regular(n, r, -Math.PI / 2); }
function gear(teeth, ro, ri) {
  const p = [], s = TAU / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = -Math.PI / 2 + i * s;
    p.push(P(ri, a - s * .3), P(ro, a - s * .17), P(ro, a + s * .17), P(ri, a + s * .3));
  }
  return p;
}

const EMBLEMS = {
  // AA LAND SDN BHD: the supplied logo (house roof + window in green, excavator in black),
  // vectorised by trace_logo.py into filled polygons. Outlines double as trace paths.
  aaland: {
    w: 0.03, k: 1.42, group: 0.95,
    shapes: window.AALAND_SHAPES,
    lines: window.AALAND_SHAPES.map(sh => ({ pts: sh.pts, closed: true, tone: sh.tone })),
  },
  // Hardware: gear + inner ring + angular S
  hardware: {
    w: 0.08,
    lines: [
      { pts: gear(12, 1, 0.84), closed: true },
      { pts: circle(0.62), closed: true },
      { pts: [[0.3, -0.33], [-0.28, -0.33], [-0.28, 0], [0.28, 0], [0.28, 0.33], [-0.3, 0.33]] },
    ],
  },
  // Aluminium & glass: diamond frame + square window + mullions, with glass panes
  alu: {
    w: 0.065,
    lines: [
      { pts: [[0, -1], [1, 0], [0, 1], [-1, 0]], closed: true },
      { pts: [[-0.46, -0.46], [0.46, -0.46], [0.46, 0.46], [-0.46, 0.46]], closed: true },
      { pts: [[0, -0.46], [0, 0.46]] },
      { pts: [[-0.46, 0], [0.46, 0]] },
    ],
    panes: [[-0.46, -0.46, 0.46, 0.46]],
  },
};

function lineLen(l) {
  let L = 0; const p = l.pts, n = p.length, m = l.closed ? n : n - 1;
  for (let i = 0; i < m; i++) { const a = p[i], b = p[(i + 1) % n]; L += Math.hypot(b[0] - a[0], b[1] - a[1]); }
  return L;
}
function densify(l, step = 0.03) {
  const p = l.pts, n = p.length, m = l.closed ? n : n - 1, out = [];
  for (let i = 0; i < m; i++) {
    const a = p[i], b = p[(i + 1) % n];
    const k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let j = 0; j < k; j++) out.push([lerp(a[0], b[0], j / k), lerp(a[1], b[1], j / k)]);
  }
  out.push(l.closed ? p[0] : p[n - 1]);
  return out;
}
for (const k in EMBLEMS) {
  const e = EMBLEMS[k];
  e.lines.forEach(l => { l.len = lineLen(l); l.dense = densify(l); });
}

// Stroke every polyline of an emblem. Uses the context's lineWidth as the width of a base-width line,
// scaling lines that carry their own width. alt = strokeStyle for tone-2 (secondary) lines.
function strokeEmb(c, emb, map, prog, alt) {
  const base = c.lineWidth, style = c.strokeStyle;
  emb.lines.forEach((l, i) => {
    const p = prog ? prog(i) : 1;
    if (p <= 0) return;
    c.lineWidth = base * (l.w || emb.w) / emb.w;
    c.strokeStyle = (l.tone === 2 && alt) ? alt : style;
    c.beginPath(); linePath(c, l, map, p); c.stroke();
  });
  c.lineWidth = base; c.strokeStyle = style;
}
function linePath(c, l, map, p) {
  {
    const pts = l.pts, n = pts.length, m = l.closed ? n : n - 1;
    let remaining = p * l.len;
    let q = map(pts[0][0], pts[0][1]);
    c.moveTo(q[0], q[1]);
    for (let s = 0; s < m; s++) {
      const a = pts[s], b = pts[(s + 1) % n];
      const sl = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (remaining >= sl) {
        q = map(b[0], b[1]);
        if (p >= 1 && l.closed && s === m - 1) c.closePath(); else c.lineTo(q[0], q[1]);
        remaining -= sl;
      } else {
        const f = remaining / sl;
        q = map(lerp(a[0], b[0], f), lerp(a[1], b[1], f));
        c.lineTo(q[0], q[1]);
        break;
      }
    }
  }
}
// Fill the filled-shape emblems (tone 1 = brand colour parts, tone 2 = the logo's black parts).
function shapePath(c, sh, map) {
  sh.pts.forEach(([x, y], i) => { const q = map(x, y); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); });
  c.closePath();
}
function fillEmb(c, emb, map, s1, s2, only) {
  emb.shapes.forEach(sh => {
    if (only && sh.tone !== only) return;
    c.fillStyle = sh.tone === 2 ? (s2 ?? s1) : s1;
    c.beginPath(); shapePath(c, sh, map); c.fill();
  });
}
// Inner bevel: light on the top-left inner edges, shadow on the bottom-right ones.
function innerBevel(c, emb, map, b, light, dark) {
  const ring = () => { c.beginPath(); c.rect(-W, -H, 3 * W, 3 * H); emb.shapes.forEach(sh => shapePath(c, sh, map)); };
  c.save();
  embShapesPath(c, emb, map); c.clip();
  c.fillStyle = '#000';
  [[light, b * 0.7], [dark, -b * 0.7]].forEach(([col, o]) => {
    c.shadowColor = col; c.shadowBlur = b; c.shadowOffsetX = o; c.shadowOffsetY = o;
    ring(); c.fill('evenodd');
  });
  c.restore();
}
// Whole-emblem path (all shapes) for clipping / inner shadows.
function embShapesPath(c, emb, map) { c.beginPath(); emb.shapes.forEach(sh => shapePath(c, sh, map)); }

// point at fraction p along line l
function pointAt(l, p) {
  const pts = l.pts, n = pts.length, m = l.closed ? n : n - 1;
  let remaining = clamp(p) * l.len;
  for (let s = 0; s < m; s++) {
    const a = pts[s], b = pts[(s + 1) % n];
    const sl = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (remaining <= sl) { const f = remaining / sl; return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)]; }
    remaining -= sl;
  }
  return l.closed ? pts[0] : pts[n - 1];
}
// translucent glass panes with a travelling reflection glint (aluminium & glass emblem)
function drawPanes(c, emb, map, brand, t, alpha = 1) {
  if (!emb.panes) return;
  emb.panes.forEach(([x0, y0, x1, y1]) => {
    const q = [map(x0, y0), map(x1, y0), map(x1, y1), map(x0, y1)];
    c.save();
    c.beginPath(); q.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath();
    const g = c.createLinearGradient(q[0][0], q[0][1], q[2][0], q[2][1]);
    g.addColorStop(0, rgba(brand.c1, 0.35 * alpha)); g.addColorStop(0.5, rgba(brand.deep, 0.25 * alpha)); g.addColorStop(1, rgba(brand.c1, 0.18 * alpha));
    c.fillStyle = g; c.fill(); c.clip();
    const minX = Math.min(...q.map(p => p[0])), maxX = Math.max(...q.map(p => p[0]));
    const minY = Math.min(...q.map(p => p[1])), maxY = Math.max(...q.map(p => p[1]));
    const k = ((t * 0.7) % 1.4) - 0.2, gx = lerp(minX - 200, maxX + 200, k);
    const gl = c.createLinearGradient(gx - 60, minY, gx + 60, maxY);
    gl.addColorStop(0, 'rgba(255,255,255,0)'); gl.addColorStop(0.5, `rgba(255,255,255,${0.55 * alpha})`); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.globalCompositeOperation = 'lighter'; c.fillStyle = gl; c.fillRect(minX - 300, minY - 300, maxX - minX + 600, maxY - minY + 600);
    c.restore();
  });
}
const flat = (cx, cy, s) => (x, y) => [cx + x * s, cy + y * s];

// ---------------------------------------------------------------- brands
const BRANDS = {
  aaland: {
    key: 'aaland', title: 'AA LAND SDN BHD', short: 'AA LAND', sub: 'SAH GROUP', tag: 'CONSTRUCTION  ·  DEVELOPMENT',
    c1: '#33e06a', c2: '#1f9e48', deep: '#0b3d1c', dark: '#020b05', metalTint: '#c8f5d4', ink: '#eef2ef', seed: 11,
  },
  hardware: {
    key: 'hardware', title: 'SAH HARDWARE', sub: 'SAH GROUP', tag: 'TOOLS  ·  FIXINGS  ·  SUPPLY',
    c1: '#ff2442', c2: '#c4001f', deep: '#4a0010', dark: '#0c0204', metalTint: '#ffd0d6', seed: 23,
  },
  alu: {
    key: 'alu', title: 'SAH ALUMINIUM & GLASS', sub: 'SAH GROUP', tag: 'FACADES  ·  WINDOWS  ·  GLAZING',
    c1: '#3b7bff', c2: '#0f3fbf', deep: '#071c5c', dark: '#02050f', metalTint: '#d3e2ff', seed: 37,
  },
};
for (const k in BRANDS) BRANDS[k].emb = EMBLEMS[k];

// ---------------------------------------------------------------- shared assets
const grainTiles = [];
for (let g = 0; g < 4; g++) {
  const [c, x] = makeCanvas(512, 512);
  const id = x.createImageData(512, 512), r = rng(900 + g);
  for (let i = 0; i < id.data.length; i += 4) {
    const v = r() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255;
  }
  x.putImageData(id, 0, 0); grainTiles.push(c);
}
const vignette = (() => {
  const [c, x] = makeCanvas();
  const g = x.createRadialGradient(W / 2, H / 2, H * .35, W / 2, H / 2, H * 1.05);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.78)');
  x.fillStyle = g; x.fillRect(0, 0, W, H); return c;
})();
const textureCache = {};
function surfaceTexture(brand) {
  if (textureCache[brand.key]) return textureCache[brand.key];
  const [c, x] = makeCanvas();
  const r = rng(brand.seed * 7);
  x.fillStyle = mix('#151515', brand.deep, 0.35); x.fillRect(0, 0, W, H);
  // low-frequency blotches
  const [lc, lx] = makeCanvas(96, 54);
  const ld = lx.createImageData(96, 54);
  for (let i = 0; i < ld.data.length; i += 4) { const v = r() * 255; ld.data[i] = ld.data[i + 1] = ld.data[i + 2] = v; ld.data[i + 3] = 255; }
  lx.putImageData(ld, 0, 0);
  x.globalAlpha = 0.14; x.globalCompositeOperation = 'overlay';
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  x.drawImage(lc, 0, 0, W, H);
  // mid-frequency
  const [mc, mx] = makeCanvas(480, 270);
  const md = mx.createImageData(480, 270);
  for (let i = 0; i < md.data.length; i += 4) { const v = r() * 255; md.data[i] = md.data[i + 1] = md.data[i + 2] = v; md.data[i + 3] = 255; }
  mx.putImageData(md, 0, 0);
  x.globalAlpha = 0.22; x.drawImage(mc, 0, 0, W, H);
  // fine grain
  x.globalAlpha = 0.25;
  for (let yy = 0; yy < H; yy += 512) for (let xx = 0; xx < W; xx += 512) x.drawImage(grainTiles[1], xx, yy);
  // brushed fibers
  x.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 1400; i++) {
    x.globalAlpha = 0.03 + r() * 0.05;
    x.strokeStyle = r() < .5 ? '#000' : '#fff'; x.lineWidth = 1;
    const y = r() * H, x0 = r() * W, len = 60 + r() * 400;
    x.beginPath(); x.moveTo(x0, y); x.lineTo(x0 + len, y + (r() - .5) * 4); x.stroke();
  }
  x.globalAlpha = 1;
  textureCache[brand.key] = c; return c;
}

// ---------------------------------------------------------------- drawing helpers
function background(c, brand, glow = 0.5, cy = H * 0.42) {
  c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
  const g = c.createRadialGradient(W / 2, cy, 0, W / 2, cy, W * 0.62);
  g.addColorStop(0, rgba(brand.deep, glow));
  g.addColorStop(0.45, rgba(brand.dark, 0.9));
  g.addColorStop(1, '#000');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
}
function fitFont(c, text, weight, family, size, maxW, spacing) {
  let s = size;
  for (let i = 0; i < 30; i++) {
    c.font = `${weight} ${s}px ${family}`;
    c.letterSpacing = (spacing * s) + 'px';
    if (c.measureText(text).width <= maxW) break;
    s *= 0.95;
  }
  return s;
}
// Draw text centered at x with letterSpacing (em), returns font size used.
function text(c, str, x, y, o = {}) {
  const weight = o.weight || 800, fam = o.family || '"Inter Display", Inter, sans-serif';
  const spacing = o.spacing ?? 0.04;
  const size = o.maxW ? fitFont(c, str, weight, fam, o.size || 100, o.maxW, spacing) : (o.size || 100);
  c.font = `${weight} ${size}px ${fam}`;
  c.letterSpacing = (spacing * size) + 'px';
  c.textAlign = o.align || 'center'; c.textBaseline = 'middle';
  const dx = (o.align || 'center') === 'center' ? spacing * size / 2 : 0;
  if (o.stroke) { c.strokeText(str, x + dx, y); } else c.fillText(str, x + dx, y);
  return size;
}
// Per-letter animated title. f(i,n)-> {dy, a, blur}
function lettersTitle(c, str, x, y, o, f) {
  const weight = o.weight || 900, fam = o.family || '"Inter Display", Inter, sans-serif';
  const spacing = o.spacing ?? 0.04;
  const size = o.maxW ? fitFont(c, str, weight, fam, o.size || 100, o.maxW, spacing) : (o.size || 100);
  c.font = `${weight} ${size}px ${fam}`; c.letterSpacing = '0px';
  c.textAlign = 'left'; c.textBaseline = 'middle';
  const widths = [...str].map(ch => c.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * size * (str.length - 1);
  let cx = x - total / 2;
  [...str].forEach((ch, i) => {
    const s = f(i, str.length);
    if (s.a > 0.001) {
      c.globalAlpha = s.a;
      c.fillText(ch, cx + (s.dx || 0), y + (s.dy || 0));
    }
    cx += widths[i] + spacing * size;
  });
  c.globalAlpha = 1;
  return size;
}
function metalGradient(c, x0, y0, x1, y1, brand, shift = 0) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  const stops = [
    [0, '#2b2f33'], [0.18, '#d9dee2'], [0.32, '#6d757c'], [0.5, brand.metalTint],
    [0.62, '#ffffff'], [0.78, '#4a5157'], [1, '#1c1f22']];
  stops.forEach(([p, col]) => g.addColorStop((p + shift) % 1, col));
  // keep gradient defined at ends
  return g;
}
function shine(c, brand, x0, x1, y, t) {
  const g = c.createLinearGradient(x0, y - 200, x1, y + 200);
  const p = ((t % 1) + 1) % 1;
  g.addColorStop(0, '#30353a');
  g.addColorStop(clamp(p - 0.25), '#5c646b');
  g.addColorStop(clamp(p - 0.08), brand.metalTint);
  g.addColorStop(clamp(p), '#ffffff');
  g.addColorStop(clamp(p + 0.08), '#8a939a');
  g.addColorStop(clamp(p + 0.3), '#2a2e33');
  g.addColorStop(1, '#4b5258');
  return g;
}
function cornerMarks(c, brand, label, idx, a = 0.55) {
  c.save();
  c.globalAlpha = a;
  c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 2;
  const m = 56, L = 34;
  [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]].forEach(([x, y, sx, sy]) => {
    c.beginPath(); c.moveTo(x, y + L * sy); c.lineTo(x, y); c.lineTo(x + L * sx, y); c.stroke();
  });
  c.font = '500 17px "JetBrains Mono", monospace'; c.letterSpacing = '3px';
  c.textBaseline = 'middle'; c.textAlign = 'left';
  c.fillStyle = brand.c1; c.fillText(String(SCENE_NO).padStart(2, '0'), 96, H - 74);
  c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillText('/ ' + label, 136, H - 74);
  c.textAlign = 'right'; c.fillStyle = 'rgba(255,255,255,0.55)';
  c.fillText('SAH GROUP  ·  ' + brand.title, W - 96, H - 74);
  c.restore();
}
function shockwave(c, x, y, k, color, maxR = 700) {
  if (k <= 0 || k >= 1) return;
  c.save();
  c.globalCompositeOperation = 'lighter';
  const r = E.outExpo(k) * maxR;
  c.strokeStyle = rgba(color, (1 - k) * 0.9); c.lineWidth = 2 + 40 * (1 - k);
  c.shadowColor = color; c.shadowBlur = 40;
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
  c.lineWidth = 2; c.strokeStyle = `rgba(255,255,255,${(1 - k) * .8})`;
  c.beginPath(); c.arc(x, y, r * 0.8, 0, TAU); c.stroke();
  c.restore();
}

// ---------------------------------------------------------------- scenes
// Each scene: (c, t, brand, dur) draws a full frame. t may be slightly <0 or >dur during transitions.
const LAYOUT = { cx: W / 2, cy: 410, s: 215, titleY: 765, subY: 842 };
const lay = brand => ({ cx: LAYOUT.cx, cy: LAYOUT.cy + (brand.emb.shapes ? 30 : 0), s: LAYOUT.s * (brand.emb.k || 1) });
let SCENE_NO = 1;

function titleBlock(c, brand, t0, t, o = {}) {
  const y = o.y ?? LAYOUT.titleY, sy = o.subY ?? LAYOUT.subY;
  c.save();
  c.fillStyle = o.color || '#ffffff';
  if (o.glow) { c.shadowColor = brand.c1; c.shadowBlur = o.glow; }
  lettersTitle(c, brand.title, W / 2, y, { size: o.size || 104, maxW: 1500, spacing: 0.06 }, (i, n) => {
    const k = E.outExpo(norm(t, t0 + i * 0.025, t0 + i * 0.025 + 0.45));
    return { a: k, dy: (1 - k) * 46 };
  });
  c.restore();
  const k2 = E.outExpo(norm(t, t0 + 0.2, t0 + 0.8));
  if (k2 > 0) {
    c.save();
    c.globalAlpha = k2;
    c.fillStyle = brand.c1;
    const size = text(c, brand.sub + '   |   ' + brand.tag, W / 2, sy, { size: 25, weight: 600, family: 'Inter, sans-serif', spacing: 0.32 });
    c.font = `600 ${size}px Inter, sans-serif`; c.letterSpacing = (0.32 * size) + 'px';
    const tw = c.measureText(brand.sub + '   |   ' + brand.tag).width;
    const lw = 160 * k2;
    c.fillRect(W / 2 - tw / 2 - 30 - lw, sy - 1, lw, 2);
    c.fillRect(W / 2 + tw / 2 + 30, sy - 1, lw, 2);
    c.restore();
  }
}

// 0. light streaks assemble the emblem
const SNAP = 1.85;
function sceneStreaks(c, t, brand) {
  const emb = brand.emb, r = rng(brand.seed);
  background(c, brand, 0.25 + 0.4 * E.outExpo(norm(t, SNAP, SNAP + 0.3)) * (1 - 0.4 * norm(t, SNAP + .3, 2.6)));
  // camera shake after snap
  const shakeK = t > SNAP ? Math.exp(-(t - SNAP) * 9) : 0;
  const sx = Math.sin(t * 93) * 16 * shakeK, sy = Math.cos(t * 71) * 12 * shakeK;
  c.save(); c.translate(sx, sy);

  // ambient streaks
  const ang = -0.36, dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx;
  for (let i = 0; i < 80; i++) {
    const ts = r() * 1.5 - 0.1, dur = 0.28 + r() * 0.4, len = 250 + r() * 900;
    const lane = (r() - 0.5) * 1700, th = 1 + r() * r() * 9, colored = r() < 0.62, big = r() < 0.08;
    const k = (t - ts) / dur;
    if (k < 0 || k > 1.4) continue;
    const travel = lerp(-1500, 1500, k);
    const hx = W / 2 + dx * travel + nx * lane, hy = H / 2 + dy * travel + ny * lane;
    const tx = hx - dx * len, ty = hy - dy * len;
    const g = c.createLinearGradient(tx, ty, hx, hy);
    if (colored) {
      g.addColorStop(0, rgba(brand.c1, 0)); g.addColorStop(0.85, rgba(brand.c1, 0.85)); g.addColorStop(1, '#ffffff');
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = g; c.lineWidth = th * (big ? 3 : 1); c.lineCap = 'round';
      c.shadowColor = brand.c1; c.shadowBlur = big ? 40 : 14;
    } else {
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.95)');
      c.globalCompositeOperation = 'source-over';
      c.strokeStyle = g; c.lineWidth = th * 3 + 4; c.shadowBlur = 0;
    }
    c.beginPath(); c.moveTo(tx, ty); c.lineTo(hx, hy); c.stroke();
    if (!colored) { // sleek black streak: silver edge highlight
      const g2 = c.createLinearGradient(tx, ty, hx, hy);
      g2.addColorStop(0, 'rgba(200,210,220,0)'); g2.addColorStop(1, 'rgba(220,228,235,0.55)');
      c.strokeStyle = g2; c.lineWidth = 1.2;
      const o = th * 1.5 + 2;
      c.beginPath(); c.moveTo(tx + nx * o, ty + ny * o); c.lineTo(hx + nx * o, hy + ny * o); c.stroke();
    }
  }
  c.globalCompositeOperation = 'source-over'; c.shadowBlur = 0;

  // converging streaks trace the emblem
  const { cx, cy, s } = lay(brand), map = flat(cx, cy, s);
  const n = emb.lines.length;
  const starts = emb.lines.map((_, i) => 0.62 + i * Math.min(0.1, 0.75 / n));
  const traceEnd = SNAP - 0.04;
  if (t < SNAP) {
    emb.lines.forEach((l, i) => {
      const t0 = starts[i];
      // incoming streak toward the line start
      const kin = norm(t, t0 - 0.28, t0);
      if (kin > 0 && kin < 1) {
        const p0 = map(...l.pts[0]);
        const a = ang + Math.PI + (i % 2 ? 0.5 : -0.5);
        const dist = (1 - E.inCubic(kin)) * 1600 + 10;
        const hx = p0[0] + Math.cos(a) * dist, hy = p0[1] + Math.sin(a) * dist;
        const tx = hx + Math.cos(a) * 600, ty = hy + Math.sin(a) * 600;
        const g = c.createLinearGradient(tx, ty, hx, hy);
        g.addColorStop(0, rgba(brand.c1, 0)); g.addColorStop(1, '#fff');
        c.globalCompositeOperation = 'lighter';
        c.strokeStyle = g; c.lineWidth = 5; c.shadowColor = brand.c1; c.shadowBlur = 30;
        c.beginPath(); c.moveTo(tx, ty); c.lineTo(hx, hy); c.stroke();
      }
    });
    c.globalCompositeOperation = 'lighter';
    const prog = i => E.inOutCubic(norm(t, starts[i], traceEnd));
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = rgba(brand.c1, 0.9); c.shadowColor = brand.c1; c.shadowBlur = 35;
    c.lineWidth = emb.w * s * 0.55;
    strokeEmb(c, emb, map, prog);
    c.strokeStyle = '#ffffff'; c.shadowBlur = 8; c.lineWidth = emb.w * s * 0.18;
    strokeEmb(c, emb, map, prog);
    // spark heads
    emb.lines.forEach((l, i) => {
      const p = prog(i);
      if (p <= 0 || p >= 1) return;
      const [hx, hy] = map(...pointAt(l, p));
      const g = c.createRadialGradient(hx, hy, 0, hx, hy, 60);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, rgba(brand.c1, 0.8)); g.addColorStop(1, rgba(brand.c1, 0));
      c.fillStyle = g; c.shadowBlur = 0; c.beginPath(); c.arc(hx, hy, 60, 0, TAU); c.fill();
    });
    c.globalCompositeOperation = 'source-over'; c.shadowBlur = 0;
  } else {
    // snapped emblem: white hot -> brand color with metallic core
    const k = norm(t, SNAP, SNAP + 0.6);
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = rgba(brand.c1, 0.8); c.shadowColor = brand.c1; c.shadowBlur = lerp(90, 28, E.outCubic(k));
    c.lineWidth = emb.w * s * 1.15;
    if (emb.shapes) {
      c.shadowBlur = lerp(90, 30, E.outCubic(k));
      fillEmb(c, emb, map, rgba(brand.c1, 0.55), 'rgba(255,255,255,0.25)');
      c.globalCompositeOperation = 'source-over'; c.shadowBlur = 0;
      fillEmb(c, emb, map, mix('#ffffff', brand.c1, 0.2 + 0.7 * E.outCubic(k)), brand.ink);
      c.globalAlpha = E.outCubic(k) * 0.55;
      fillEmb(c, emb, map, shine(c, brand, cx - s * 1.4, cx + s * 1.4, cy, 0.2 + t * 0.6), shine(c, brand, cx - s * 1.4, cx + s * 1.4, cy, 0.5 + t * 0.6), 2);
      c.globalAlpha = 1;
    } else strokeEmb(c, emb, map);
    c.globalCompositeOperation = 'source-over';
    c.shadowBlur = 0;
    if (!emb.shapes) {
    c.strokeStyle = mix('#ffffff', brand.c1, 0.15 + 0.45 * E.outCubic(k));
    c.lineWidth = emb.w * s;
    strokeEmb(c, emb, map);
    c.strokeStyle = shine(c, brand, cx - s, cx + s, cy, 0.2 + t * 0.6);
    drawPanes(c, emb, map, brand, t, E.outCubic(k));
    c.globalAlpha = E.outCubic(k) * 0.85;
    c.lineWidth = emb.w * s * 0.55;
    strokeEmb(c, emb, map);
    c.globalAlpha = 1;
    }
    shockwave(c, cx, cy, norm(t, SNAP, SNAP + 0.7), brand.c1, 900);
    titleBlock(c, brand, SNAP + 0.08, t, { glow: 0 });
  }
  c.restore();
  // snap flash
  const fk = norm(t, SNAP, SNAP + 0.3);
  if (fk > 0 && fk < 1) {
    c.fillStyle = `rgba(255,255,255,${Math.pow(1 - fk, 3) * 0.9})`; c.fillRect(0, 0, W, H);
  }
  // pre-snap anticipation glow
  const ak = norm(t, SNAP - 0.25, SNAP);
  if (ak > 0 && ak < 1) {
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, 500);
    g.addColorStop(0, rgba(brand.c1, ak * 0.5)); g.addColorStop(1, rgba(brand.c1, 0));
    c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'source-over';
  }
}

// 1. clean minimalist reveal
function sceneMinimal(c, t, brand, dur) {
  c.fillStyle = '#0a0b0b'; c.fillRect(0, 0, W, H);
  const push = 1 + 0.05 * (t / dur);
  c.save();
  c.translate(W / 2, H / 2); c.scale(push, push); c.translate(-W / 2, -H / 2);
  const { cx, cy, s } = lay(brand), emb = brand.emb;
  const reveal = E.outExpo(norm(t, 0.0, 0.55));
  // thin scanning line
  const lineK = E.inOutExpo(norm(t, 0, 0.5));
  c.fillStyle = brand.c1;
  c.fillRect(W / 2 - 700 * lineK, cy - 1 + (1 - reveal) * 0, 1400 * lineK * (1 - norm(t, 0.5, 0.8)), 2);
  // clip reveal from centre line
  c.save();
  c.beginPath(); c.rect(0, cy - s * 1.2 * reveal, W, s * 2.4 * reveal); c.clip();
  c.lineCap = 'butt'; c.lineJoin = 'miter';
  if (emb.shapes) fillEmb(c, emb, flat(cx, cy, s), brand.c1, brand.ink);
  else { c.strokeStyle = brand.c1; c.lineWidth = emb.w * s; strokeEmb(c, emb, flat(cx, cy, s)); }
  c.restore();
  // title tracking tightens
  const tk = E.outExpo(norm(t, 0.12, 1.2));
  c.fillStyle = '#f4f6f5';
  c.globalAlpha = norm(t, 0.12, 0.4);
  text(c, brand.title, W / 2, LAYOUT.titleY, { size: 92, weight: 800, spacing: lerp(0.5, 0.08, tk), maxW: 1550 });
  c.globalAlpha = norm(t, 0.35, 0.7);
  c.fillStyle = 'rgba(255,255,255,0.5)';
  text(c, brand.sub, W / 2, LAYOUT.subY, { size: 24, weight: 500, family: 'Inter, sans-serif', spacing: lerp(0.9, 0.5, tk) });
  c.globalAlpha = 1;
  c.restore();
  cornerMarks(c, brand, 'MINIMAL EMBLEM REVEAL', 1, norm(t, 0.1, 0.4) * 0.8);
}

// 3D projection helper
function projector(cx, cy, s, rotY, rotX, f = 1500) {
  const cyy = Math.cos(rotY), syy = Math.sin(rotY), cxx = Math.cos(rotX), sxx = Math.sin(rotX);
  return (x, y, z) => {
    // rotate Y
    let X = x * cyy + z * syy, Z = -x * syy + z * cyy, Y = y;
    // rotate X
    const Y2 = Y * cxx - Z * sxx, Z2 = Y * sxx + Z * cxx;
    const k = f / (f + Z2 * s);
    return [cx + X * s * k, cy + Y2 * s * k, Z2];
  };
}

// 2. 3D extruded metallic logo with architectural depth
function scene3D(c, t, brand, dur) {
  background(c, brand, 0.35, H * 0.35);
  const k = E.outExpo(norm(t, -0.1, dur * 0.9));
  const { cx, s } = lay(brand), cy = 400;
  // perspective floor grid
  c.save();
  const horizon = 610, vpX = W / 2 + Math.sin(t * 0.8) * 60;
  c.strokeStyle = rgba(brand.c1, 0.16); c.lineWidth = 1.2;
  for (let i = -24; i <= 24; i++) {
    c.beginPath(); c.moveTo(vpX + i * 18, horizon); c.lineTo(W / 2 + i * 230, H + 40); c.stroke();
  }
  const scroll = (t * 0.9) % 1;
  for (let j = 0; j < 16; j++) {
    const z = j + 1 - scroll, y = horizon + 900 / z * 0.5;
    if (y > H + 5 || y < horizon) continue;
    c.globalAlpha = clamp((y - horizon) / 200);
    c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
  }
  c.globalAlpha = 1;
  const hg = c.createLinearGradient(0, horizon - 120, 0, horizon + 140);
  hg.addColorStop(0, 'rgba(0,0,0,0)'); hg.addColorStop(0.5, rgba(brand.c1, 0.12)); hg.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = hg; c.fillRect(0, horizon - 120, W, 260);
  // architectural columns of light
  for (let i = 0; i < 6; i++) {
    const x = (i + 0.5) / 6 * W + Math.sin(t * 1.3 + i) * 10 - (k - 0.5) * 120 * (i - 2.5) * 0.4;
    const g = c.createLinearGradient(x - 40, 0, x + 40, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.045)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(x - 40, 0, 80, horizon);
  }
  // top studio spotlight
  const sg = c.createRadialGradient(W / 2, -100, 0, W / 2, -100, 900);
  sg.addColorStop(0, 'rgba(255,255,255,0.16)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = sg; c.fillRect(0, 0, W, H);
  c.restore();

  const emb = brand.emb;
  const rotY = lerp(-0.95, 0.32, k) + Math.sin(t * 2) * 0.03, rotX = lerp(0.35, -0.12, k);
  const proj = projector(cx, cy, s * lerp(0.85, 1, k), rotY, rotX);
  const depth = emb.shapes ? 0.42 : 0.32, N = emb.shapes ? 34 : 30;
  c.lineCap = 'butt'; c.lineJoin = 'miter';
  // floor reflection
  c.save();
  c.globalAlpha = 0.13;
  const floorY = 1.55;
  c.strokeStyle = brand.c1; c.lineWidth = emb.w * s;
  if (emb.shapes) fillEmb(c, emb, (x, y) => proj(x, 2 * floorY - y * 1.0 + 0.5, 0), brand.c1, '#9aa3a8');
  else strokeEmb(c, emb, (x, y) => proj(x, 2 * floorY - y, 0));
  c.restore();
  // extrusion layers back -> front
  for (let i = 0; i <= N; i++) {
    const z = depth * (1 - i / N);
    const m = (x, y) => proj(x, y, z);
    if (i === 0) { c.shadowColor = brand.c1; c.shadowBlur = 50; c.strokeStyle = mix('#000000', brand.c2, 0.6); }
    else {
      c.shadowBlur = 0;
      const lt = i / N;
      c.strokeStyle = mix(mix('#050607', brand.deep, 0.5), '#5a6168', Math.pow(lt, 2.2));
    }
    c.lineWidth = emb.w * s * (i === 0 ? 1.05 : 1);
    if (emb.shapes) fillEmb(c, emb, m, c.strokeStyle);
    else strokeEmb(c, emb, m);
  }
  // front face metal
  const front = (x, y) => proj(x, y, 0);
  drawPanes(c, emb, front, brand, t + 0.3);
  if (emb.shapes) {
    // bold beveled metal face: chrome for the black parts, brand-tinted metal for the colour parts
    const g1 = shine(c, brand, cx - s * 1.5, cx + s * 1.5, cy, 0.1 + t * 0.55);
    const gm = c.createLinearGradient(cx - s * 1.5, cy - s * 0.6, cx + s * 1.5, cy + s * 0.6);
    const ph = ((0.1 + t * 0.55) % 1 + 1) % 1;
    gm.addColorStop(0, brand.c2); gm.addColorStop(clamp(ph - 0.15), brand.c1);
    gm.addColorStop(clamp(ph), mix(brand.c1, '#ffffff', 0.7)); gm.addColorStop(clamp(ph + 0.15), brand.c1);
    gm.addColorStop(1, brand.deep);
    fillEmb(c, emb, front, gm, g1);
    innerBevel(c, emb, front, 9, 'rgba(255,255,255,0.85)', 'rgba(0,0,0,0.9)');
  } else {
    c.strokeStyle = shine(c, brand, cx - s * 1.2, cx + s * 1.2, cy, 0.1 + t * 0.55);
    c.lineWidth = emb.w * s;
    strokeEmb(c, emb, front);
    // brand rim highlight on front face
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = rgba(brand.c1, 0.35); c.lineWidth = 2;
    strokeEmb(c, emb, front);
    c.globalCompositeOperation = 'source-over';
  }

  // blueprint dimension lines
  const bk = E.outExpo(norm(t, 0.35, 1.1));
  if (bk > 0) {
    c.save();
    c.globalAlpha = bk * 0.75;
    c.strokeStyle = rgba(brand.c1, 0.7); c.fillStyle = rgba(brand.c1, 0.85); c.lineWidth = 1.2;
    c.font = '500 15px "JetBrains Mono", monospace'; c.letterSpacing = '2px'; c.textBaseline = 'middle';
    const L = 330 * bk;
    // horizontal
    c.beginPath(); c.moveTo(cx - L, cy - s * 1.32); c.lineTo(cx + L, cy - s * 1.32); c.stroke();
    [-L, L].forEach(o => { c.beginPath(); c.moveTo(cx + o, cy - s * 1.32 - 10); c.lineTo(cx + o, cy - s * 1.32 + 10); c.stroke(); });
    c.textAlign = 'center'; c.fillText('W 2400', cx, cy - s * 1.32 - 20);
    // vertical
    const V = 250 * bk, vx = cx + s * 1.75;
    c.beginPath(); c.moveTo(vx, cy - V); c.lineTo(vx, cy + V); c.stroke();
    [-V, V].forEach(o => { c.beginPath(); c.moveTo(vx - 10, cy + o); c.lineTo(vx + 10, cy + o); c.stroke(); });
    c.save(); c.translate(vx + 26, cy); c.rotate(-Math.PI / 2); c.fillText('H 1800', 0, 0); c.restore();
    c.textAlign = 'left'; c.fillText('EXTRUDE  D 320', cx - s * 1.9, cy + s * 1.05);
    c.beginPath(); c.arc(cx - s * 1.65, cy - s * 0.2, 46, -Math.PI * 0.5, -Math.PI * 0.5 + 1.2 * bk); c.stroke();
    c.fillText('45°', cx - s * 1.65 + 8, cy - s * 0.2 - 60);
    c.restore();
  }
  // extruded title
  const tk = E.outExpo(norm(t, 0.15, 0.8));
  c.save();
  c.globalAlpha = tk;
  const ty = LAYOUT.titleY + 20 + (1 - tk) * 40;
  const ox = -Math.sin(rotY) * 1.1, oy = 1.0;
  const size = fitFont(c, brand.title, 900, '"Inter Display", sans-serif', 108, 1500, 0.06);
  for (let i = 12; i >= 1; i--) {
    c.fillStyle = mix('#060707', mix('#2a2f33', brand.deep, 0.4), 1 - i / 12);
    text(c, brand.title, W / 2 + ox * i, ty + oy * i, { size, weight: 900, spacing: 0.06 });
  }
  c.fillStyle = shine(c, brand, W / 2 - 700, W / 2 + 700, ty, 0.3 + t * 0.55);
  text(c, brand.title, W / 2, ty, { size, weight: 900, spacing: 0.06 });
  c.restore();
  cornerMarks(c, brand, '3D BEVELED METAL', 2);
}

// 3. neon outline pass
const [neonC, neonX] = makeCanvas();
function sceneNeon(c, t, brand, dur) {
  // dark wall
  c.fillStyle = '#030303'; c.fillRect(0, 0, W, H);
  c.save(); c.globalAlpha = 0.5;
  c.drawImage(surfaceTexture(brand), 0, 0);
  c.restore();
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(0, 0, W, H);
  const emb = brand.emb, { cx, cy, s } = LAYOUT;
  // flicker on
  const fl = [0, 1, 0, 0, 1, 0.3, 1, 0, 1, 1];
  const on = t < 0.4 ? fl[Math.floor(clamp(t / 0.4) * (fl.length - 1))] : 1;
  const zoom = 1.08 - 0.08 * E.outCubic(norm(t, 0, dur));
  const map = (x, y) => [cx + x * s * zoom, cy + y * s * zoom];
  // outline mask: thick stroke minus inner stroke
  neonX.clearRect(0, 0, W, H);
  neonX.lineCap = 'round'; neonX.lineJoin = 'round';
  neonX.strokeStyle = brand.c1; neonX.lineWidth = emb.w * s * zoom + 7;
  strokeEmb(neonX, emb, map);
  neonX.globalCompositeOperation = 'destination-out';
  neonX.lineWidth = Math.max(2, emb.w * s * zoom - 7);
  strokeEmb(neonX, emb, map);
  neonX.globalCompositeOperation = 'source-over';
  // neon title outline
  neonX.strokeStyle = brand.c1; neonX.lineWidth = 3;
  text(neonX, brand.title, W / 2, LAYOUT.titleY, { size: 104, weight: 900, spacing: 0.07, maxW: 1500, stroke: true });

  // wall light spill
  const sg = c.createRadialGradient(cx, cy + 80, 0, cx, cy + 80, 900);
  sg.addColorStop(0, rgba(brand.c1, 0.22 * on)); sg.addColorStop(1, rgba(brand.c1, 0));
  c.fillStyle = sg; c.fillRect(0, 0, W, H);
  if (on > 0) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = on;
    c.filter = 'blur(28px)'; c.drawImage(neonC, 0, 0);
    c.filter = 'blur(9px)'; c.drawImage(neonC, 0, 0);
    c.filter = 'none'; c.drawImage(neonC, 0, 0);
    // white-hot core
    c.globalAlpha = on * 0.8;
    c.strokeStyle = mix(brand.c1, '#ffffff', 0.75); c.lineWidth = 2;
    c.lineCap = 'round'; c.lineJoin = 'round';
    strokeEmb(c, emb, map);
    // travelling spark sweep along the outline
    c.setLineDash([140, 2400]); c.lineDashOffset = -t * 1800;
    c.strokeStyle = '#ffffff'; c.lineWidth = emb.w * s * zoom + 10;
    c.shadowColor = brand.c1; c.shadowBlur = 30; c.globalAlpha = 0.55 * on;
    strokeEmb(c, emb, map);
    c.setLineDash([]);
    c.restore();
  }
  // sub-line in small neon
  c.save();
  c.globalAlpha = norm(t, 0.45, 0.75);
  c.fillStyle = mix(brand.c1, '#ffffff', 0.4); c.shadowColor = brand.c1; c.shadowBlur = 18;
  text(c, brand.sub, W / 2, LAYOUT.subY, { size: 26, weight: 600, family: 'Inter, sans-serif', spacing: 0.6 });
  c.restore();
  cornerMarks(c, brand, 'NEON OUTLINE', 3);
}

// glowing edge-light highlight: dark solid emblem, edges lit by a glowing rim with a travelling hot spot
const [edgeC, edgeX] = makeCanvas();
function sceneEdge(c, t, brand, dur) {
  c.fillStyle = '#020202'; c.fillRect(0, 0, W, H);
  const emb = brand.emb, { cx, cy, s: s0 } = lay(brand);
  const s = s0 * (1.1 - 0.08 * E.outCubic(norm(t, 0, dur)));
  const map = flat(cx, cy, s);
  const on = E.outExpo(norm(t, 0.0, 0.35));
  // back light behind the emblem
  const bl = c.createRadialGradient(cx, cy, 0, cx, cy, 760);
  bl.addColorStop(0, rgba(brand.c1, 0.42 * on)); bl.addColorStop(0.45, rgba(brand.deep, 0.4 * on)); bl.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = bl; c.fillRect(0, 0, W, H);
  // dark body
  const body = c.createLinearGradient(cx, cy - s, cx, cy + s);
  body.addColorStop(0, '#141716'); body.addColorStop(1, '#010101');
  if (emb.shapes) { fillEmb(c, emb, map, body); innerBevel(c, emb, map, 6, 'rgba(255,255,255,0.22)', 'rgba(0,0,0,0.8)'); }
  else { c.strokeStyle = body; c.lineWidth = emb.w * s; c.lineCap = 'round'; c.lineJoin = 'round'; strokeEmb(c, emb, map); }
  // rim (edge) mask in brand colour
  edgeX.clearRect(0, 0, W, H);
  edgeX.lineJoin = 'round'; edgeX.lineCap = 'round';
  if (emb.shapes) {
    edgeX.strokeStyle = brand.c1; edgeX.lineWidth = 4;
    emb.shapes.forEach(sh => { edgeX.beginPath(); shapePath(edgeX, sh, map); edgeX.stroke(); });
  } else {
    edgeX.strokeStyle = brand.c1; edgeX.lineWidth = emb.w * s + 5; strokeEmb(edgeX, emb, map);
    edgeX.globalCompositeOperation = 'destination-out'; edgeX.lineWidth = Math.max(2, emb.w * s - 5); strokeEmb(edgeX, emb, map);
    edgeX.globalCompositeOperation = 'source-over';
  }
  // title: dark letters with lit edges
  const ty = LAYOUT.titleY + 10;
  const size = fitFont(c, brand.title, 900, '"Inter Display", sans-serif', 104, 1500, 0.07);
  c.fillStyle = '#0c0e0d'; text(c, brand.title, W / 2, ty, { size, weight: 900, spacing: 0.07 });
  edgeX.strokeStyle = brand.c1; edgeX.lineWidth = 2.5;
  text(edgeX, brand.title, W / 2, ty, { size, weight: 900, spacing: 0.07, stroke: true });
  // edge light sweeps across from left to right, then stays lit
  const sweep = lerp(-0.3, 1.3, E.inOutCubic(norm(t, 0.05, 1.1)));
  edgeX.globalCompositeOperation = 'destination-in';
  const mg = edgeX.createLinearGradient(0, 0, W, 0);
  const sx = clamp(sweep);
  mg.addColorStop(0, 'rgba(0,0,0,1)'); mg.addColorStop(sx, 'rgba(0,0,0,1)');
  mg.addColorStop(clamp(sweep + 0.12), `rgba(0,0,0,${0.25 + 0.75 * norm(t, 1.0, 1.4)})`); mg.addColorStop(1, `rgba(0,0,0,${0.25 + 0.75 * norm(t, 1.0, 1.4)})`);
  edgeX.fillStyle = mg; edgeX.fillRect(0, 0, W, H);
  edgeX.globalCompositeOperation = 'source-over';
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.filter = 'blur(22px)'; c.globalAlpha = 0.9 * on; c.drawImage(edgeC, 0, 0);
  c.filter = 'blur(6px)'; c.drawImage(edgeC, 0, 0);
  c.filter = 'none'; c.globalAlpha = on; c.drawImage(edgeC, 0, 0);
  // hot spot at the sweep front
  const hx = sweep * W;
  const hs = c.createLinearGradient(hx - 160, 0, hx + 160, 0);
  hs.addColorStop(0, 'rgba(255,255,255,0)'); hs.addColorStop(0.5, 'rgba(255,255,255,0.9)'); hs.addColorStop(1, 'rgba(255,255,255,0)');
  edgeX.globalCompositeOperation = 'source-in'; edgeX.fillStyle = hs; edgeX.fillRect(0, 0, W, H);
  edgeX.globalCompositeOperation = 'source-over';
  c.drawImage(edgeC, 0, 0);
  c.restore();
  // top light rake on the body
  c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.12;
  const rk = c.createLinearGradient(0, cy - s * 0.6, 0, cy + s * 0.2);
  rk.addColorStop(0, '#ffffff'); rk.addColorStop(1, 'rgba(255,255,255,0)');
  if (emb.shapes) fillEmb(c, emb, map, rk);
  c.restore();
  c.save(); c.globalAlpha = norm(t, 0.5, 0.85);
  c.fillStyle = brand.c1; c.shadowColor = brand.c1; c.shadowBlur = 16;
  text(c, brand.sub, W / 2, LAYOUT.subY + 20, { size: 26, weight: 600, family: 'Inter, sans-serif', spacing: 0.6 });
  c.restore();
  cornerMarks(c, brand, 'EDGE-LIGHT HIGHLIGHT', 3);
}

// rotating 3D badge: thick brushed-aluminium coin with the emblem, flipping on its axis
function sceneBadge(c, t, brand, dur) {
  background(c, brand, 0.4, 440);
  const emb = brand.emb, cx = W / 2, cy = 430;
  const ent = E.outBack(norm(t, -0.05, 0.4));
  const R = 250 * (0.4 + 0.6 * ent);
  const a = lerp(-3 * Math.PI, 0, E.outCubic(norm(t, 0, dur - 0.4))) + Math.sin(t * 3) * 0.04;
  const ca = Math.cos(a), sa = Math.sin(a);
  const depth = 46, N = 22;
  // floor shadow
  const sh = c.createRadialGradient(cx, cy + R + 70, 0, cx, cy + R + 70, R * 1.2);
  sh.addColorStop(0, 'rgba(0,0,0,0.7)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
  c.save(); c.translate(0, 0); c.scale(1, 0.18); c.fillStyle = sh;
  c.fillRect(cx - R * 1.3, (cy + R + 70) / 0.18 - R * 1.3, R * 2.6, R * 2.6); c.restore();
  // halo
  const halo = c.createRadialGradient(cx, cy, R * 0.8, cx, cy, R * 1.7);
  halo.addColorStop(0, rgba(brand.c1, 0.3)); halo.addColorStop(1, rgba(brand.c1, 0));
  c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = halo; c.fillRect(0, 0, W, H); c.restore();
  // edge: stacked ellipses with ridges
  const rx = Math.max(1, R * Math.abs(ca));
  for (let i = 0; i <= N; i++) {
    const f = i / N - 0.5, ox = sa * depth * f * -1;
    const lit = 0.5 + 0.5 * Math.sin(i * 1.7);
    c.fillStyle = mix('#1b1e22', '#7d8791', 0.25 + 0.35 * lit * Math.abs(sa));
    c.beginPath(); c.ellipse(cx + ox, cy, rx, R, 0, 0, TAU); c.fill();
  }
  // face (front when cos>0, back otherwise)
  const front = ca >= 0;
  const fx = cx + sa * depth * 0.5 * (front ? 1 : -1) * -1;
  c.save();
  c.beginPath(); c.ellipse(fx, cy, rx, R, 0, 0, TAU); c.clip();
  const cg = c.createConicGradient(a * 0.6, fx, cy);
  for (let i = 0; i <= 12; i++) cg.addColorStop(i / 12, i % 2 ? '#a7b0b9' : '#4a535c');
  c.fillStyle = cg; c.fillRect(fx - R, cy - R, 2 * R, 2 * R);
  const tint = c.createRadialGradient(fx - rx * 0.3, cy - R * 0.4, 0, fx, cy, R);
  tint.addColorStop(0, 'rgba(255,255,255,0.18)'); tint.addColorStop(1, rgba(brand.deep, 0.8));
  c.fillStyle = tint; c.fillRect(fx - R, cy - R, 2 * R, 2 * R);
  // rings + ticks
  c.translate(fx, cy); c.scale(Math.max(0.001, Math.abs(ca)), 1);
  c.strokeStyle = rgba(brand.c1, 0.95); c.lineWidth = 7;
  c.beginPath(); c.arc(0, 0, R * 0.86, 0, TAU); c.stroke();
  c.strokeStyle = 'rgba(10,14,20,0.55)'; c.lineWidth = 2;
  for (let i = 0; i < 60; i++) {
    const q = i / 60 * TAU; c.beginPath();
    c.moveTo(Math.cos(q) * R * 0.9, Math.sin(q) * R * 0.9); c.lineTo(Math.cos(q) * R * 0.96, Math.sin(q) * R * 0.96); c.stroke();
  }
  if (front) {
    const map = (x, y) => [x * R * 0.5, y * R * 0.5];
    c.lineCap = 'round'; c.lineJoin = 'round';
    drawPanes(c, emb, map, brand, t);
    c.strokeStyle = '#08142e'; c.lineWidth = emb.w * R * 0.5 + 4; strokeEmb(c, emb, (x, y) => [x * R * 0.5 + 2, y * R * 0.5 + 3]);
    c.strokeStyle = brand.c1; c.lineWidth = emb.w * R * 0.5; c.shadowColor = brand.c1; c.shadowBlur = 14; strokeEmb(c, emb, map);
    c.shadowBlur = 0;
  } else {
    c.scale(-1, 1);
    c.fillStyle = brand.c1;
    text(c, 'SAH', 0, -18, { size: 64, weight: 900, spacing: 0.12 });
    c.fillStyle = 'rgba(10,20,40,0.8)';
    text(c, 'GROUP', 0, 44, { size: 30, weight: 700, family: 'Inter, sans-serif', spacing: 0.4 });
  }
  c.restore();
  // specular glint sweeping across the face
  c.save();
  c.beginPath(); c.ellipse(fx, cy, rx, R, 0, 0, TAU); c.clip();
  const gx = fx + Math.sin(a * 2) * R;
  const gl = c.createLinearGradient(gx - 90, cy - R, gx + 90, cy + R);
  gl.addColorStop(0, 'rgba(255,255,255,0)'); gl.addColorStop(0.5, 'rgba(255,255,255,0.35)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
  c.globalCompositeOperation = 'lighter'; c.fillStyle = gl; c.fillRect(fx - R, cy - R, 2 * R, 2 * R);
  c.restore();
  // rim light
  c.save(); c.globalCompositeOperation = 'lighter';
  c.strokeStyle = rgba(brand.c1, 0.7); c.lineWidth = 2.5; c.shadowColor = brand.c1; c.shadowBlur = 20;
  c.beginPath(); c.ellipse(fx, cy, rx, R, 0, 0, TAU); c.stroke();
  c.restore();
  titleBlock(c, brand, 0.3, t, { y: 815, subY: 885, size: 88 });
  cornerMarks(c, brand, '3D ROTATING BADGE', 1);
}

// 4. dark matte business card mockup
function roundRect(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function sceneCard(c, t, brand, dur) {
  // desk
  c.fillStyle = '#050505'; c.fillRect(0, 0, W, H);
  c.save(); c.globalAlpha = 0.35; c.drawImage(surfaceTexture(brand), 0, 0); c.restore();
  const lg = c.createRadialGradient(W * 0.45, H * 0.35, 0, W * 0.45, H * 0.35, 1100);
  lg.addColorStop(0, 'rgba(255,255,255,0.10)'); lg.addColorStop(0.5, 'rgba(0,0,0,0.3)'); lg.addColorStop(1, 'rgba(0,0,0,0.85)');
  c.fillStyle = lg; c.fillRect(0, 0, W, H);

  const k = E.outExpo(norm(t, -0.1, 0.9));
  const drift = t / dur;
  const CW = 1000, CH = 572, emb = brand.emb;
  const tex = surfaceTexture(brand);
  const pattern = c.createPattern(tex, 'repeat');
  function cardXform(x, y, rot, sy, sc) {
    c.translate(x, y); c.scale(sc, sc * sy); c.rotate(rot);
  }
  // back card (brand side)
  c.save();
  cardXform(W / 2 - 250 + (1 - k) * -500, H / 2 - 40 + (1 - k) * -300, lerp(-1.2, -0.42, k) - drift * 0.04, lerp(1, 0.7, k), 0.86);
  c.shadowColor = 'rgba(0,0,0,0.85)'; c.shadowBlur = 70; c.shadowOffsetY = 30;
  roundRect(c, -CW / 2, -CH / 2, CW, CH, 22);
  const bgd = c.createLinearGradient(-CW / 2, -CH / 2, CW / 2, CH / 2);
  bgd.addColorStop(0, brand.c2); bgd.addColorStop(1, brand.deep);
  c.fillStyle = bgd; c.fill();
  c.shadowColor = 'transparent'; c.shadowOffsetY = 0;
  c.save(); c.clip(); c.globalAlpha = 0.25; c.globalCompositeOperation = 'overlay';
  c.fillStyle = pattern; c.fillRect(-CW, -CH, CW * 2, CH * 2); c.restore();
  c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = emb.w * 300;
  strokeEmb(c, emb, flat(-250, -40, 150));
  c.restore();

  // front card (matte black with spot-gloss logo)
  c.save();
  const rot = lerp(0.9, -0.16, k) + drift * 0.05, sy = lerp(1, 0.76, k), sc = lerp(1.5, 0.98, k) - drift * 0.04;
  cardXform(W / 2 + 120 + (1 - k) * 600, H / 2 + 70 + (1 - k) * 200, rot, sy, sc);
  c.shadowColor = 'rgba(0,0,0,0.9)'; c.shadowBlur = 90; c.shadowOffsetY = 45;
  roundRect(c, -CW / 2, -CH / 2, CW, CH, 22);
  const mg = c.createLinearGradient(-CW / 2, -CH / 2, CW / 2, CH / 2);
  mg.addColorStop(0, '#1b1c1c'); mg.addColorStop(1, '#0b0b0b');
  c.fillStyle = mg; c.fill();
  c.shadowColor = 'transparent'; c.shadowOffsetY = 0;
  c.save(); roundRect(c, -CW / 2, -CH / 2, CW, CH, 22); c.clip();
  c.globalAlpha = 0.35; c.globalCompositeOperation = 'overlay';
  c.fillStyle = pattern; c.fillRect(-CW, -CH, CW * 2, CH * 2);
  c.restore();
  // edge highlight
  c.strokeStyle = 'rgba(255,255,255,0.08)'; c.lineWidth = 2;
  roundRect(c, -CW / 2 + 1, -CH / 2 + 1, CW - 2, CH - 2, 21); c.stroke();
  // logo (spot gloss)
  const ls = 125, lx = -CW / 2 + 210, map = flat(lx, 0, ls);
  drawPanes(c, emb, map, brand, t, 0.8);
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = brand.c1; c.lineWidth = emb.w * ls;
  c.shadowOffsetX = 0; c.shadowOffsetY = 0;
  c.shadowColor = rgba(brand.c1, 0.5); c.shadowBlur = 16;
  strokeEmb(c, emb, map);
  c.shadowBlur = 0; c.shadowColor = 'transparent';
  // texts
  c.textAlign = 'left';
  c.fillStyle = '#eef0ef';
  const tx = -CW / 2 + 400;
  let fs = fitFont(c, brand.title, 800, '"Inter Display", sans-serif', 58, 540, 0.04);
  c.textAlign = 'left'; c.textBaseline = 'middle';
  c.fillText(brand.title, tx, -30);
  c.fillStyle = brand.c1;
  c.font = '600 19px Inter, sans-serif'; c.letterSpacing = '6px';
  c.fillText(brand.sub, tx, 30);
  c.fillStyle = 'rgba(255,255,255,0.4)'; c.font = '500 15px Inter, sans-serif'; c.letterSpacing = '4px';
  c.fillText(brand.tag, tx, 70);
  c.fillStyle = brand.c1; c.fillRect(tx, 0, 60, 2);
  // glare sweep across card + glossy logo
  const gx = lerp(-1100, 1100, E.inOutCubic(norm(t, 0.35, 1.5)));
  const gg = c.createLinearGradient(gx - 220, -300, gx + 220, 300);
  gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(0.5, 'rgba(255,255,255,0.13)'); gg.addColorStop(1, 'rgba(255,255,255,0)');
  c.save(); roundRect(c, -CW / 2, -CH / 2, CW, CH, 22); c.clip();
  c.globalCompositeOperation = 'lighter'; c.fillStyle = gg; c.fillRect(-CW, -CH, CW * 2, CH * 2);
  const lg2 = c.createLinearGradient(gx - 120, -300, gx + 120, 300);
  lg2.addColorStop(0, 'rgba(255,255,255,0)'); lg2.addColorStop(0.5, 'rgba(255,255,255,0.95)'); lg2.addColorStop(1, 'rgba(255,255,255,0)');
  c.strokeStyle = lg2; c.lineWidth = emb.w * ls;
  strokeEmb(c, emb, map);
  c.restore();
  c.restore();
  cornerMarks(c, brand, 'SLEEK BLACK CARD', 1);
}

// 5. embossed textured surface
function sceneEmboss(c, t, brand, dur) {
  const tex = surfaceTexture(brand);
  const zoom = 1.1 - 0.06 * (t / dur);
  c.save();
  c.translate(W / 2, H / 2); c.scale(zoom, zoom); c.rotate(-0.02 + 0.02 * t / dur); c.translate(-W / 2, -H / 2);
  c.drawImage(tex, -40, -40, W + 80, H + 80);
  c.save(); c.globalCompositeOperation = 'overlay'; c.globalAlpha = 0.6;
  c.drawImage(tex, -40, -40, W + 80, H + 80); c.drawImage(tex, W + 40, -40, -(W + 80), H + 80); c.restore();
  const emb = brand.emb, { cx, s } = lay(brand), cy = 440;
  const map = flat(cx, cy, s * 1.05);
  const la = lerp(-2.6, -0.9, E.inOutCubic(norm(t, 0, dur)));
  const ox = Math.cos(la), oy = Math.sin(la);
  const pattern = c.createPattern(tex, 'no-repeat');
  pattern.setTransform(new DOMMatrix().translate(-40, -40).scale((W + 80) / W, (H + 80) / H));
  c.lineCap = 'round'; c.lineJoin = 'round';
  const lw = emb.w * s * 1.05 * 1.25;
  const rise = E.outExpo(norm(t, 0, 0.6));
  // shadow (cast away from light)
  c.strokeStyle = pattern; c.lineWidth = lw;
  c.shadowColor = 'rgba(0,0,0,0.95)'; c.shadowBlur = 20 * rise;
  c.shadowOffsetX = -ox * 17 * rise; c.shadowOffsetY = -oy * 17 * rise;
  strokeEmb(c, emb, map);
  // highlight (towards light)
  c.shadowColor = 'rgba(255,255,255,0.5)'; c.shadowBlur = 3;
  c.shadowOffsetX = ox * 5 * rise; c.shadowOffsetY = oy * 5 * rise;
  strokeEmb(c, emb, map);
  c.shadowColor = 'transparent';
  strokeEmb(c, emb, map);
  // subtle brand foil inlay line
  c.strokeStyle = rgba(brand.c1, 0.55 * rise); c.lineWidth = lw * 0.12;
  strokeEmb(c, emb, map);
  // debossed title
  const size = fitFont(c, brand.title, 900, '"Inter Display", sans-serif', 100, 1450, 0.07);
  const ty = 800;
  c.fillStyle = pattern;
  c.shadowColor = 'rgba(255,255,255,0.4)'; c.shadowBlur = 2; c.shadowOffsetX = -ox * 3 * rise; c.shadowOffsetY = -oy * 2 * rise;
  text(c, brand.title, W / 2, ty, { size, weight: 900, spacing: 0.07 });
  c.shadowColor = 'rgba(0,0,0,0.85)'; c.shadowBlur = 5; c.shadowOffsetX = ox * 4 * rise; c.shadowOffsetY = oy * 4 * rise;
  text(c, brand.title, W / 2, ty, { size, weight: 900, spacing: 0.07 });
  c.shadowColor = 'transparent';
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = 'rgba(255,255,255,0.10)';
  text(c, brand.title, W / 2, ty, { size, weight: 900, spacing: 0.07 });
  c.globalCompositeOperation = 'source-over';
  c.restore();
  // raking light
  const lx = W / 2 + ox * -900, ly = H / 2 + oy * -700;
  const rg = c.createRadialGradient(lx, ly, 0, lx, ly, 1500);
  rg.addColorStop(0, 'rgba(255,255,255,0.75)'); rg.addColorStop(0.45, rgba(brand.c1, 0.16)); rg.addColorStop(1, 'rgba(0,0,0,0.6)');
  c.globalCompositeOperation = 'overlay'; c.fillStyle = rg; c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'source-over';
  cornerMarks(c, brand, 'HEAVY TEXTURED FINISH', 2);
}

// 6. spinning 3D emblem sphere
function sceneSphere(c, t, brand, dur) {
  const pulse = 0.5 + 0.5 * Math.sin(t * 6);
  background(c, brand, 0.45 + 0.1 * pulse, 450);
  const cx = W / 2, cy = 440;
  const ent = E.outBack(norm(t, -0.05, 0.45));
  const R = 255 * (0.35 + 0.65 * ent);
  const rot = lerp(-3.4 * Math.PI, 0, E.outCubic(norm(t, 0, dur - 0.5)));
  const tilt = 0.22 * (1 - E.outCubic(norm(t, 0, dur - 0.5))) - 0.05;
  const emb = brand.emb;
  const sph = (lon, lat) => {
    const x = Math.cos(lat) * Math.sin(lon), y = Math.sin(lat), z = Math.cos(lat) * Math.cos(lon);
    // tilt around X
    const y2 = y * Math.cos(tilt) - z * Math.sin(tilt), z2 = y * Math.sin(tilt) + z * Math.cos(tilt);
    return [cx + x * R, cy + y2 * R, z2];
  };
  const drawCurve = (pts, front) => {
    c.beginPath(); let pen = false;
    for (const p of pts) {
      if ((p[2] > 0) === front) { if (!pen) { c.moveTo(p[0], p[1]); pen = true; } else c.lineTo(p[0], p[1]); }
      else pen = false;
    }
    c.stroke();
  };
  const emblemCurves = emb.lines.map(l => l.dense.map(([x, y]) => sph(x * 0.95 + rot, y * 0.82)));
  // orbit ring helper
  const ringPts = [];
  for (let i = 0; i <= 160; i++) {
    const a = i / 160 * TAU;
    const x = Math.cos(a) * 1.55, z = Math.sin(a) * 1.55, y = 0;
    const ry = 0.36;
    const y2 = y * Math.cos(ry) - z * Math.sin(ry), z2 = y * Math.sin(ry) + z * Math.cos(ry);
    const rr = 0.25; // roll
    const x3 = x * Math.cos(rr) - y2 * Math.sin(rr), y3 = x * Math.sin(rr) + y2 * Math.cos(rr);
    ringPts.push([cx + x3 * R, cy + y3 * R, z2 >= 0 ? -1 : 1]);
  }
  c.lineCap = 'round'; c.lineJoin = 'round';
  // back of ring
  c.strokeStyle = rgba(brand.c1, 0.25); c.lineWidth = 2;
  drawCurve(ringPts, false);
  // back-facing emblem (seen faintly through glass)
  // sphere body
  c.save();
  const halo = c.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.5);
  halo.addColorStop(0, rgba(brand.c1, 0.35)); halo.addColorStop(1, rgba(brand.c1, 0));
  c.globalCompositeOperation = 'lighter'; c.fillStyle = halo;
  c.beginPath(); c.arc(cx, cy, R * 1.5, 0, TAU); c.fill();
  c.globalCompositeOperation = 'source-over';
  const bg = c.createRadialGradient(cx - R * 0.35, cy - R * 0.42, R * 0.05, cx, cy, R * 1.05);
  bg.addColorStop(0, '#45494d'); bg.addColorStop(0.45, '#0e0f10'); bg.addColorStop(1, '#000000');
  c.fillStyle = bg;
  c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.fill();
  c.restore();
  c.strokeStyle = rgba(brand.c1, 0.14); c.lineWidth = emb.w * R * 0.6;
  emblemCurves.forEach(pts => drawCurve(pts.map(q => [cx + (q[0] - cx) * 0.97, cy + (q[1] - cy) * 0.97, q[2]]), false));
  // grid lines
  c.strokeStyle = rgba(brand.c1, 0.13); c.lineWidth = 1.2;
  for (let m = 0; m < 12; m++) {
    const lon = m / 12 * TAU + rot * 0.999;
    const pts = []; for (let j = 0; j <= 40; j++) pts.push(sph(lon, -Math.PI / 2 + j / 40 * Math.PI));
    drawCurve(pts, true);
  }
  for (let p = -2; p <= 2; p++) {
    const lat = p * 0.5; const pts = [];
    for (let j = 0; j <= 80; j++) pts.push(sph(j / 80 * TAU, lat));
    drawCurve(pts, true);
  }
  // front emblem
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.strokeStyle = rgba(brand.c1, 0.85); c.lineWidth = emb.w * R * 0.8; c.shadowColor = brand.c1; c.shadowBlur = 14;
  emblemCurves.forEach(pts => drawCurve(pts, true));
  c.shadowBlur = 0; c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = emb.w * R * 0.22;
  emblemCurves.forEach(pts => drawCurve(pts, true));
  c.restore();
  // limb darkening + rim light + specular
  c.save();
  c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.clip();
  const ld = c.createRadialGradient(cx, cy, R * 0.55, cx, cy, R);
  ld.addColorStop(0, 'rgba(0,0,0,0)'); ld.addColorStop(1, 'rgba(0,0,0,0.75)');
  c.fillStyle = ld; c.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  const rim = c.createRadialGradient(cx + R * 0.08, cy + R * 0.08, R * 0.7, cx, cy, R * 1.0);
  rim.addColorStop(0, rgba(brand.c1, 0)); rim.addColorStop(1, rgba(brand.c1, 0.55));
  c.globalCompositeOperation = 'lighter'; c.fillStyle = rim; c.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  const sp = c.createRadialGradient(cx - R * 0.38, cy - R * 0.45, 0, cx - R * 0.38, cy - R * 0.45, R * 0.5);
  sp.addColorStop(0, 'rgba(255,255,255,0.35)'); sp.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = sp; c.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  c.restore();
  // front of ring + particles
  c.save(); c.globalCompositeOperation = 'lighter';
  c.strokeStyle = rgba(brand.c1, 0.7); c.lineWidth = 2.5; c.shadowColor = brand.c1; c.shadowBlur = 16;
  drawCurve(ringPts, true);
  for (let i = 0; i < 5; i++) {
    const idx = Math.floor((((t * 0.35 + i / 5) % 1 + 1) % 1) * 160) % 160;
    const p = ringPts[idx];
    const g = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], 18);
    g.addColorStop(0, '#fff'); g.addColorStop(1, rgba(brand.c1, 0));
    c.fillStyle = g; c.globalAlpha = p[2] > 0 ? 1 : 0.25;
    c.beginPath(); c.arc(p[0], p[1], 18, 0, TAU); c.fill();
  }
  c.restore();
  titleBlock(c, brand, 0.35, t, { y: 815, subY: 885, size: 88 });
  cornerMarks(c, brand, '3D EMBLEM SPHERE', 2);
}

// Triple reel finale: all three emblems lock together under SAH GROUP
function sceneGroup(c, t, _brand, dur) {
  c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
  const keys = ['aaland', 'hardware', 'alu'];
  keys.forEach((k, i) => {
    const b = BRANDS[k];
    const x = W / 2 + (i - 1) * 420;
    const g = c.createRadialGradient(x, 400, 0, x, 400, 420);
    g.addColorStop(0, rgba(b.deep, 0.55)); g.addColorStop(1, rgba(b.deep, 0));
    c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(0, 0, W, H);
  });
  c.globalCompositeOperation = 'source-over';
  const snap = 1.25;
  const shakeK = t > snap ? Math.exp(-(t - snap) * 9) : 0;
  c.save(); c.translate(Math.sin(t * 90) * 14 * shakeK, Math.cos(t * 70) * 10 * shakeK);
  keys.forEach((k, i) => {
    const b = BRANDS[k], emb = b.emb;
    const x = W / 2 + (i - 1) * 420, y = 400, s = 130 * (emb.group || 1);
    const map = flat(x, y, s);
    const t0 = 0.15 + i * 0.12;
    c.lineCap = 'round'; c.lineJoin = 'round';
    // incoming streak
    const kin = norm(t, t0 - 0.25, t0 + 0.1);
    if (kin > 0 && kin < 1) {
      const a = -0.36 + Math.PI;
      const dist = (1 - E.inCubic(kin)) * 1500;
      const hx = x + Math.cos(a) * dist, hy = y + Math.sin(a) * dist;
      const gg = c.createLinearGradient(hx + Math.cos(a) * 700, hy + Math.sin(a) * 700, hx, hy);
      gg.addColorStop(0, rgba(b.c1, 0)); gg.addColorStop(1, '#fff');
      c.globalCompositeOperation = 'lighter'; c.strokeStyle = gg; c.lineWidth = 6;
      c.shadowColor = b.c1; c.shadowBlur = 30;
      c.beginPath(); c.moveTo(hx + Math.cos(a) * 700, hy + Math.sin(a) * 700); c.lineTo(hx, hy); c.stroke();
    }
    const prog = () => E.inOutCubic(norm(t, t0, snap - 0.03));
    c.globalCompositeOperation = 'lighter';
    if (t < snap) {
      c.strokeStyle = b.c1; c.shadowColor = b.c1; c.shadowBlur = 30; c.lineWidth = emb.w * s * 0.6;
      strokeEmb(c, emb, map, prog);
      c.strokeStyle = '#fff'; c.shadowBlur = 0; c.lineWidth = emb.w * s * 0.2;
      strokeEmb(c, emb, map, prog);
    } else {
      const kk = norm(t, snap, snap + 0.6);
      c.strokeStyle = rgba(b.c1, 0.85); c.shadowColor = b.c1; c.shadowBlur = lerp(80, 26, kk); c.lineWidth = emb.w * s * 1.15;
      if (emb.shapes) fillEmb(c, emb, map, rgba(b.c1, 0.6), 'rgba(255,255,255,0.2)'); else strokeEmb(c, emb, map);
      c.globalCompositeOperation = 'source-over'; c.shadowBlur = 0;
      c.strokeStyle = mix('#ffffff', b.c1, 0.2 + 0.4 * kk); c.lineWidth = emb.w * s;
      if (emb.shapes) fillEmb(c, emb, map, mix('#ffffff', b.c1, 0.3 + 0.6 * kk), b.ink); else strokeEmb(c, emb, map);
    }
    c.globalCompositeOperation = 'source-over'; c.shadowBlur = 0;
    // label
    const lk = E.outExpo(norm(t, snap + 0.25 + i * 0.08, snap + 0.8 + i * 0.08));
    c.globalAlpha = lk; c.fillStyle = b.c1;
    text(c, b.title, x, 590 + (1 - lk) * 20, { size: 21, weight: 700, family: 'Inter, sans-serif', spacing: 0.22, maxW: 380 });
    c.globalAlpha = 1;
  });
  shockwave(c, W / 2, 400, norm(t, snap, snap + 0.8), '#ffffff', 1100);
  c.restore();
  // master title
  c.fillStyle = '#ffffff';
  lettersTitle(c, 'SAH GROUP', W / 2, 760, { size: 128, spacing: 0.14 }, (i) => {
    const k = E.outExpo(norm(t, snap + 0.3 + i * 0.03, snap + 0.8 + i * 0.03));
    return { a: k, dy: (1 - k) * 50 };
  });
  const k2 = E.outExpo(norm(t, snap + 0.7, snap + 1.3));
  const g = c.createLinearGradient(W / 2 - 420, 0, W / 2 + 420, 0);
  g.addColorStop(0, BRANDS.aaland.c1); g.addColorStop(0.5, BRANDS.hardware.c1); g.addColorStop(1, BRANDS.alu.c1);
  c.fillStyle = g; c.fillRect(W / 2 - 420 * k2, 845, 840 * k2, 3);
  c.globalAlpha = k2; c.fillStyle = 'rgba(255,255,255,0.65)';
  text(c, 'BUILDING  ·  SUPPLYING  ·  GLAZING', W / 2, 890, { size: 22, weight: 500, family: 'Inter, sans-serif', spacing: 0.45 });
  c.globalAlpha = 1;
  const fk = norm(t, snap, snap + 0.3);
  if (fk > 0 && fk < 1) { c.fillStyle = `rgba(255,255,255,${Math.pow(1 - fk, 3) * 0.85})`; c.fillRect(0, 0, W, H); }
}

// Each business gets its own styles after the shared light-streak opening.
const STREAKS = { name: 'streaks', fn: sceneStreaks, dur: 2.5 };
const BRAND_SCENES = {
  aaland: [STREAKS,
    { name: 'minimal', fn: sceneMinimal, dur: 1.6, tin: 'glitch' },
    { name: '3d', fn: scene3D, dur: 2.3, tin: 'whip' },
    { name: 'edge', fn: sceneEdge, dur: 2.1, tin: 'zoom' }],
  hardware: [STREAKS,
    { name: 'card', fn: sceneCard, dur: 2.6, tin: 'wipe' },
    { name: 'emboss', fn: sceneEmboss, dur: 2.4, tin: 'glitch' }],
  alu: [STREAKS,
    { name: 'badge', fn: sceneBadge, dur: 2.6, tin: 'whip' },
    { name: 'sphere', fn: sceneSphere, dur: 3.0, tin: 'zoom' }],
};

// ---------------------------------------------------------------- timeline
function buildTimeline(reel) {
  const list = reel === 'triple' ? ['aaland', 'hardware', 'alu'] : [reel];
  const tl = []; let t = 0;
  list.forEach(k => {
    BRAND_SCENES[k].forEach((sc, i) => {
      tl.push({ fn: sc.fn, name: sc.name, brand: BRANDS[k], start: t, dur: sc.dur, tin: i === 0 ? 'zoomblack' : sc.tin, no: i });
      t += sc.dur;
    });
  });
  if (reel === 'triple') { tl.push({ fn: sceneGroup, name: 'group', brand: BRANDS.aaland, start: t, dur: 4.0, tin: 'zoomblack' }); t += 4.0; }
  // the loop: first entry's "in" transition comes from the last entry
  tl[0].tin = reel === 'triple' ? 'fadeblack' : 'zoomblack';
  return { tl, total: t };
}
const TIMELINE = buildTimeline(BRANDS[REEL] || REEL === 'triple' ? REEL : 'triple');
const TD = 0.3; // transition duration

const [bufA, ctxA] = makeCanvas();
const [bufB, ctxB] = makeCanvas();

function drawEntry(c, e, lt) {
  c.save();
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.shadowBlur = 0; c.shadowColor = 'transparent';
  c.filter = 'none'; c.setLineDash([]);
  SCENE_NO = e.no || 1;
  e.fn(c, lt, e.brand, e.dur);
  c.restore();
}

function blurDraw(c, img, x, y, spreadX, spreadY, n = 7) {
  if (Math.abs(spreadX) + Math.abs(spreadY) < 1) { c.drawImage(img, x, y); return; }
  c.save(); c.globalCompositeOperation = 'lighter';
  c.globalAlpha = 1 / n;
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1) - 0.5;
    c.drawImage(img, x + spreadX * f, y + spreadY * f);
  }
  c.restore();
}
function zoomDraw(c, img, scale, alpha = 1, spread = 0) {
  c.save(); c.globalAlpha = alpha;
  const n = spread > 0.01 ? 6 : 1;
  if (n > 1) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = alpha / n; }
  for (let i = 0; i < n; i++) {
    const s = scale * (1 + spread * (i / Math.max(1, n - 1)));
    c.drawImage(img, W / 2 - W * s / 2, H / 2 - H * s / 2, W * s, H * s);
  }
  c.restore();
}

function composite(c, type, p, A, B, brand) {
  c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
  switch (type) {
    case 'whip': case 'vwhip': {
      const e = E.inOutExpo(p);
      const v = Math.sin(p * Math.PI);
      const horiz = type === 'whip';
      const off = e * (horiz ? W : H);
      const sp = v * 260;
      if (horiz) { blurDraw(c, A, -off, 0, sp, 0); blurDraw(c, B, W - off, 0, sp, 0); }
      else { blurDraw(c, A, 0, -off, 0, sp); blurDraw(c, B, 0, H - off, 0, sp); }
      c.save(); c.globalCompositeOperation = 'lighter';
      c.fillStyle = rgba(brand.c1, 0.5 * v);
      if (horiz) c.fillRect(W - off - 6, 0, 12, H); else c.fillRect(0, H - off - 6, W, 12);
      c.restore();
      break;
    }
    case 'zoom': {
      if (p < 0.5) zoomDraw(c, A, 1 + E.inExpo(p * 2) * 0.8, 1, 0.12 * p * 2);
      else zoomDraw(c, B, 1.25 - 0.25 * E.outExpo((p - 0.5) * 2), 1, 0.12 * (1 - (p - 0.5) * 2));
      const f = Math.exp(-Math.pow((p - 0.5) * 7, 2));
      c.fillStyle = `rgba(255,255,255,${f * 0.85})`; c.fillRect(0, 0, W, H);
      break;
    }
    case 'wipe': {
      const e = E.inOutCubic(p);
      const x = lerp(-500, W + 500, e);
      c.drawImage(A, 0, 0);
      c.save();
      c.beginPath(); c.moveTo(x - 300, H); c.lineTo(x + 300, 0); c.lineTo(-W, 0); c.lineTo(-W, H); c.closePath();
      c.clip(); c.drawImage(B, 0, 0); c.restore();
      c.save(); c.globalCompositeOperation = 'lighter';
      c.strokeStyle = brand.c1; c.lineWidth = 10; c.shadowColor = brand.c1; c.shadowBlur = 60;
      c.beginPath(); c.moveTo(x - 300, H); c.lineTo(x + 300, 0); c.stroke();
      c.strokeStyle = '#fff'; c.lineWidth = 3; c.shadowBlur = 0;
      c.beginPath(); c.moveTo(x - 300, H); c.lineTo(x + 300, 0); c.stroke();
      c.restore();
      break;
    }
    case 'glitch': {
      const img = p < 0.5 ? A : B;
      const amt = Math.sin(p * Math.PI);
      const r = rng(Math.floor(p * 9) + 5);
      const slices = 18;
      for (let i = 0; i < slices; i++) {
        const y0 = Math.floor(i * H / slices), h = Math.ceil(H / slices) + 1;
        const off = (r() - 0.5) * 220 * amt * (r() < 0.6 ? 1 : 0);
        c.drawImage(img, 0, y0, W, h, off, y0, W, h);
      }
      c.save(); c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        c.fillStyle = rgba(r() < 0.5 ? brand.c1 : '#ffffff', 0.35 * amt);
        c.fillRect(r() * W, r() * H, 120 + r() * 700, 4 + r() * 22);
      }
      c.restore();
      c.fillStyle = `rgba(255,255,255,${Math.exp(-Math.pow((p - 0.5) * 9, 2)) * 0.5})`; c.fillRect(0, 0, W, H);
      break;
    }
    case 'zoomblack': {
      if (p < 0.5) {
        const k = p * 2;
        zoomDraw(c, A, 1 + E.inExpo(k) * 2.2, 1 - E.inCubic(k), 0.15 * k);
        c.fillStyle = `rgba(255,255,255,${E.inExpo(k) * 0.6})`; c.fillRect(0, 0, W, H);
      } else {
        c.drawImage(B, 0, 0);
        const k = (p - 0.5) * 2;
        c.fillStyle = `rgba(255,255,255,${(1 - E.outCubic(k)) * 0.6})`; c.fillRect(0, 0, W, H);
      }
      break;
    }
    case 'fadeblack': {
      if (p < 0.5) { c.globalAlpha = 1 - p * 2; c.drawImage(A, 0, 0); c.globalAlpha = 1; }
      else c.drawImage(B, 0, 0);
      break;
    }
    default: c.drawImage(p < 0.5 ? A : B, 0, 0);
  }
}

function render(t) {
  const { tl, total } = TIMELINE;
  t = ((t % total) + total) % total;
  let i = tl.findIndex(e => t >= e.start && t < e.start + e.dur);
  if (i < 0) i = tl.length - 1;
  const e = tl[i], lt = t - e.start;
  const prevI = (i - 1 + tl.length) % tl.length, nextI = (i + 1) % tl.length;
  let trans = null;
  if (lt < TD / 2) trans = { from: tl[prevI], to: e, fromT: tl[prevI].dur + lt, toT: lt, p: (lt + TD / 2) / TD, type: e.tin };
  else if (e.dur - lt < TD / 2) trans = { from: e, to: tl[nextI], fromT: lt, toT: lt - e.dur, p: (lt - e.dur + TD / 2) / TD, type: tl[nextI].tin };

  ctx.save();
  if (!trans) {
    drawEntry(ctx, e, lt);
  } else {
    drawEntry(ctxA, trans.from, trans.fromT);
    drawEntry(ctxB, trans.to, trans.toT);
    composite(ctx, trans.type, clamp(trans.p), bufA, bufB, trans.p < 0.5 ? trans.from.brand : trans.to.brand);
  }
  ctx.restore();
  // post: vignette + film grain
  ctx.save();
  ctx.drawImage(vignette, 0, 0);
  ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.07;
  const gi = Math.floor(t * 30) % 4, r = rng(Math.floor(t * 30));
  const ox = -Math.floor(r() * 512), oy = -Math.floor(r() * 512);
  for (let y = oy; y < H; y += 512) for (let x = ox; x < W; x += 512) ctx.drawImage(grainTiles[gi], x, y);
  ctx.restore();
}

function cues() {
  const { tl, total } = TIMELINE;
  const out = { total, transitions: [], snaps: [], spheres: [], segments: [] };
  tl.forEach((e, i) => {
    if (i > 0) out.transitions.push({ t: e.start, type: e.tin });
    if (e.name === 'streaks') { out.snaps.push(e.start + SNAP); out.segments.push({ t: e.start, brand: e.brand.key }); }
    if (e.name === 'group') { out.snaps.push(e.start + 1.25); out.segments.push({ t: e.start, brand: 'group' }); }
    if (e.name === 'sphere' || e.name === 'badge') out.spheres.push(e.start);
  });
  return out;
}

window.REEL = { render, cues, total: TIMELINE.total, ready: document.fonts.ready.then(() => Promise.all([
  document.fonts.load('900 100px "Inter Display"'), document.fonts.load('800 100px "Inter Display"'),
  document.fonts.load('600 30px Inter'), document.fonts.load('500 20px "JetBrains Mono"')])) };

// real-time preview unless driven by the renderer
if (!params.has('capture')) {
  window.REEL.ready.then(() => {
    const t0 = performance.now();
    const loop = now => { render((now - t0) / 1000); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  });
}
})();
