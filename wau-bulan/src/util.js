// Asas: matematik, warna, noise, kanvas. Semuanya deterministik (fungsi masa sahaja).
const W = 1080, H = 1920, TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const inv = (a, b, x) => clamp((x - a) / (b - a));
const ss = (a, b, x) => { const t = inv(a, b, x); return t * t * (3 - 2 * t); };
const easeOut = (t, p = 3) => 1 - Math.pow(1 - clamp(t), p);
const easeIn = (t, p = 3) => Math.pow(clamp(t), p);
const easeIO = (t, p = 3) => { t = clamp(t); return t < .5 ? Math.pow(2 * t, p) / 2 : 1 - Math.pow(2 - 2 * t, p) / 2; };
const backOut = (t, s = 1.7) => { t = clamp(t) - 1; return t * t * ((s + 1) * t + s) + 1; };
const spring = (t, f = 2.2, d = 4) => t <= 0 ? 0 : 1 - Math.exp(-d * t) * Math.cos(f * TAU * t);

function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.r = (a, b) => a + (b - a) * r();
  r.pick = arr => arr[Math.floor(r() * arr.length)];
  return r;
}
const hash = (x, y = 0) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const n1 = (x, s = 0) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i, s), hash(i + 1, s), u) * 2 - 1; };
const n2 = (x, y, s = 0) => {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), k = s * 7919;
  return lerp(lerp(hash(i, j + k), hash(i + 1, j + k), u), lerp(hash(i, j + 1 + k), hash(i + 1, j + 1 + k), u), v) * 2 - 1;
};

// ---- warna (campuran dalam OKLab supaya senja tak jadi kelabu)
const _hc = new Map();
function rgb(h) {
  if (Array.isArray(h)) return h;
  let v = _hc.get(h); if (v) return v;
  const n = parseInt(h.slice(1), 16); v = [n >> 16 & 255, n >> 8 & 255, n & 255]; _hc.set(h, v); return v;
}
const toL = c => { c /= 255; return c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); };
const toS = c => { c = clamp(c); return 255 * (c <= .0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - .055); };
function lab(c) {
  const [r, g, b] = rgb(c).map(toL);
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
}
function unlab([L, a, b]) {
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  return [toS(4.0767416621 * l - 3.3077115913 * m + .2309699292 * s), toS(-1.2684380046 * l + 2.6097574011 * m - .3413193965 * s), toS(-.0041960863 * l - .7034186147 * m + 1.707614701 * s)];
}
const css = (c, a = 1) => { const [r, g, b] = rgb(c); return `rgba(${r.toFixed(1)},${g.toFixed(1)},${b.toFixed(1)},${a})`; };
const mixc = (a, b, t) => { const A = lab(a), B = lab(b); return unlab([lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)]); };
const mix = (a, b, t) => css(mixc(a, b, clamp(t)));
const mulc = (a, b) => { const A = rgb(a), B = rgb(b); return [A[0] * B[0] / 255, A[1] * B[1] / 255, A[2] * B[2] / 255]; };
function ramp(stops, t) { t = clamp(t) * (stops.length - 1); const i = Math.min(stops.length - 2, Math.floor(t)); return mixc(stops[i], stops[i + 1], t - i); }

// ---- kanvas
function cv(w, h, fn) { const k = document.createElement('canvas'); k.width = Math.ceil(w); k.height = Math.ceil(h); const c = k.getContext('2d'); c.imageSmoothingQuality = 'high'; if (fn) fn(c, k); return k; }
const at = (c, x, y, s, r, fn) => { c.save(); c.translate(x, y); if (r) c.rotate(r); if (s !== 1) c.scale(s, s); fn(c); c.restore(); };
const dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); };
const ell = (c, x, y, rx, ry, col, rot = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU); c.fill(); };

// bentuk meruncing mengikut garisan titik
function taper(c, pts, wf, col, cap = true) {
  const n = pts.length, L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const w = wf(i / (n - 1)) / 2; L.push([pts[i][0] - dy * w, pts[i][1] + dx * w]); R.push([pts[i][0] + dy * w, pts[i][1] - dx * w]);
  }
  c.fillStyle = col; c.beginPath(); c.moveTo(...L[0]); for (const p of L) c.lineTo(...p); for (let i = n - 1; i >= 0; i--) c.lineTo(...R[i]); c.closePath(); c.fill();
  if (cap) { dot(c, ...pts[0], wf(0) / 2, col); dot(c, ...pts[n - 1], wf(1) / 2, col); }
}
const qpts = (a, b, d, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * d[0], u * u * a[1] + 2 * u * t * b[1] + t * t * d[1]]; });
function ik(a, b, l1, l2, dir) {
  let dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy); const m = l1 + l2 - .5;
  if (d > m) { b = [a[0] + dx / d * m, a[1] + dy / d * m]; dx = b[0] - a[0]; dy = b[1] - a[1]; d = m; }
  const k = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - k * k));
  return [[a[0] + dx / d * k - dy / d * h * dir, a[1] + dy / d * k + dx / d * h * dir], b];
}
function bent(a, j, b, n = 14) {
  const p = [a], s = [lerp(a[0], j[0], .5), lerp(a[1], j[1], .5)], e = [lerp(j[0], b[0], .5), lerp(j[1], b[1], .5)];
  return p.concat(qpts(s, j, e, n), [b]);
}
