// Semua lukisan: langit berjalur, awan, sawah, kampung, wau, budak.

// ================= LANGIT =================
function ringSky(c, o) { // jalur sepusat beralun mengelilingi matahari / bulan
  c.fillStyle = css(o.stops[o.stops.length - 1]); c.fillRect(-20, -20, (o.w || W) + 40, (o.h || H) + 40);
  const n = o.n || 16, sq = o.sq || 1;
  for (let i = n - 1; i >= 0; i--) {
    const k = i / (n - 1), r = lerp(o.r0, o.r1, Math.pow(k, 1.12)), w = (o.wob ?? .05);
    c.fillStyle = css(ramp(o.stops, k)); c.beginPath();
    for (let a = 0; a <= 120; a++) {
      const A = a / 120 * TAU, q = 1 + w * (.25 + k) * (n2(Math.cos(A) * 1.6 + i * .33 + 9, Math.sin(A) * 1.6 + (o.t || 0) * .12, o.seed || 1) + .4 * n2(Math.cos(A) * 4 + i, Math.sin(A) * 4 + (o.t || 0) * .2, 5));
      c.lineTo(o.cx + Math.cos(A) * r * q, o.cy + Math.sin(A) * r * q * sq);
    }
    c.fill();
  }
}
function waveSky(c, stops, v0, v1, t) { // jalur mendatar; v0 = nilai langit di bawah skrin, v1 di atas
  const B = 34; const j0 = Math.floor(v0 * B) - 1, j1 = Math.ceil(v1 * B) + 1;
  const Y = v => H - (v - v0) / (v1 - v0) * H;
  c.fillStyle = css(ramp(stops, j0 / B)); c.fillRect(-20, -20, W + 40, H + 40);
  for (let j = j0; j <= j1; j++) {
    c.fillStyle = css(ramp(stops, j / B)); c.beginPath(); c.moveTo(-20, -40);
    for (let x = -20; x <= W + 20; x += 24) c.lineTo(x, Y(j / B) + 34 * n2(x * .0032 + t * .1, j * .7, 3) + 10 * n2(x * .012, j * .9 + t * .15, 4));
    c.lineTo(W + 20, -40); c.closePath(); c.fill();
  }
}
const STARS = (() => { const r = rng(77); return Array.from({ length: 420 }, () => ({ x: r.r(-60, W + 60), y: r.r(-200, H * 1.2), s: Math.pow(r(), 4) * 3.4 + 1, p: r() * TAU, f: r.r(.5, 1.6), w: r() })); })();
function stars(c, t, a, oy = 0, par = 1) {
  if (a <= 0) return;
  for (const s of STARS) {
    const tw = .62 + .38 * Math.sin(t * s.f * 3 + s.p), y = s.y + oy * par; if (y < -20 || y > H + 20) continue;
    c.globalAlpha = a * tw * (.45 + .55 * s.w); dot(c, s.x, y, s.s, s.w > .8 ? '#ffe2ac' : '#e4f1ff');
    if (s.s > 3) { c.globalAlpha *= .75; sparkle(c, s.x, y, s.s * 5 * tw, '#fff6dc'); }
  }
  c.globalAlpha = 1;
}
function sparkle(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, q = i % 2 ? r * .13 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); }
function glow(c, x, y, r, col, a, mode = 'screen') {
  const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, css(col, a)); g.addColorStop(.35, css(col, a * .42)); g.addColorStop(.7, css(col, a * .1)); g.addColorStop(1, css(col, 0));
  c.save(); c.globalCompositeOperation = mode; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore();
}

// ================= AWAN (jalur kontur + pusaran awan larat) =================
function buildCloud(seed, w, cols, curls = true) {
  const h = w * .52, pad = 90;
  return cv(w + pad * 2, h + pad * 2, c => {
    c.translate(pad, pad);
    const r = rng(seed), n = 9 + Math.floor(r() * 4), base = h * .84, cs = [];
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), env = Math.pow(Math.sin(Math.PI * lerp(.1, .9, u)), .75), R = h * (.13 + .27 * env * r.r(.7, 1.1));
      cs.push([lerp(h * .16, w - h * .16, u) + r.r(-1, 1) * w * .02, base - R * .75 - env * h * .2 * r(), R]);
      if (env > .75) cs.push([lerp(h * .2, w - h * .2, u) + r.r(-1, 1) * w * .03, base - h * .3 - r() * h * .12, R * .8]);
    }
    c.save(); c.beginPath(); c.moveTo(-pad, -pad); c.lineTo(w + pad, -pad);
    for (let x = w + pad; x >= -pad; x -= 12) c.lineTo(x, base + 7 * n1(x * .014, seed) - 4); c.closePath(); c.clip();
    const st = h * .052;
    cols.forEach((col, l) => { c.fillStyle = css(col); c.beginPath(); for (const [x, y, R] of cs) { const q = R - l * st * (1 + l * .12); if (q > 0) { c.moveTo(x + l * st * .3 + q, y - l * st * .25); c.arc(x + l * st * .3, y - l * st * .25, q, 0, TAU); } } c.rect(h * .16, base - h * .1, w - h * .32, l ? 0 : h * .2); c.fill(); });
    if (curls) {
      const big = [...cs].sort((a, b) => b[2] - a[2]); const used = [];
      for (const [x, y, R] of big) {
        if (used.some(u => Math.hypot(u[0] - x, u[1] - y) < R * 1.35) || used.length > 4) continue; used.push([x, y]);
        const d = x < w / 2 ? -1 : 1, q = R - cols.length * st * .8; if (q < 16) continue;
        const p = []; for (let i = 0; i <= 44; i++) { const k = i / 44, A = -.5 + k * 4.1 * Math.PI * .8; p.push([x + st + Math.cos(A) * q * (1 - k * .86) * d, y - st + Math.sin(A) * q * (1 - k * .86)]); }
        taper(c, p, k => lerp(st * .3, st * .52, Math.sin(k * Math.PI)), css(cols[Math.max(0, cols.length - 3)]));
      }
    }
    c.restore();
  });
}
const CLOUD = { gold: ['#f0a878', '#f7bd86', '#fcd3a0', '#ffe8c4', '#fff6e2'], dusk: ['#6b3a78', '#96477f', '#c45a80', '#e97f7c', '#f9ab84'], late: ['#33306b', '#4b3b80', '#6f4b93', '#9a609e', '#c67da4'], night: ['#142b57', '#1c3a6c', '#284d83', '#38659b', '#5583b1'] };

// ================= BUKIT & POKOK =================
function hillLayer(w, o) {
  return cv(w, o.h, c => {
    const top = x => o.base - o.amp * (.5 + .5 * n1(x * o.f + o.seed * 13.7, o.seed)) * (.72 + .28 * n1(x * o.f * 2.7, o.seed + 1)) - 5 * n1(x * .03, o.seed + 2);
    o.cols.forEach((col, b) => {
      c.fillStyle = css(col); c.beginPath(); c.moveTo(0, o.h);
      for (let x = 0; x <= w; x += 6) c.lineTo(x, Math.min(o.h, top(x + b * 9) + b * o.amp * .17 * (1 + .3 * n1(x * .008, b + o.seed)) + (b ? 8 : 0)));
      c.lineTo(w, o.h); c.fill();
    });
  });
}
function treeLine(w, o) {
  return cv(w, o.h, c => {
    const r = rng(o.seed), b = []; for (let x = -20; x < w + 40; x += o.R * r.r(.35, .8)) b.push([x, o.base - o.R * .3 - Math.max(0, n1(x * .006, o.seed)) * o.R * 1.3 - r() * o.R * .3, o.R * r.r(.6, 1.15)]);
    o.cols.forEach((col, l) => { c.fillStyle = css(col); c.beginPath(); for (const [x, y, R] of b) { const q = R * (1 - l * .24); c.moveTo(x + l * R * .1 + q, y - l * R * .06); c.arc(x + l * R * .1, y - l * R * .06, q, 0, TAU); } if (!l) c.rect(0, o.base - o.R * .3, w, o.h); c.fill(); });
  });
}
function palm(c, x, y, h, lean, t, pal, seed = 1, wind = 1) {
  const tx = x + lean * h, ty = y - h, sway = wind * h * .02 * (n1(t * .9 + seed, seed) + .6);
  const top = [tx + sway, ty], pts = qpts([x, y], [x + lean * h * .15, y - h * .6], top, 16);
  taper(c, pts, k => lerp(h * .055, h * .026, k) + (k < .06 ? h * .02 : 0), pal.trunk);
  taper(c, pts.map(p => [p[0] + h * .008, p[1]]), k => lerp(h * .02, h * .009, k), pal.trunkL);
  const r = rng(seed + 40), N = 11;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) {
    const u = i / (N - 1), rr = r(); if ((i % 2) !== pass) continue;
    let A = lerp(-Math.PI - .5, .5, u) + (rr - .5) * .3; const L = h * (.36 + .11 * rr);
    A += wind * .1 * (n1(t * 1.4 + i * .7, seed) + .5);
    const dr = .2 + .3 * Math.abs(Math.cos(A)), e = [top[0] + Math.cos(A) * L, top[1] + Math.sin(A) * L * .82 + L * dr], m = [top[0] + Math.cos(A) * L * .55, top[1] + Math.sin(A) * L * .86 - L * .1];
    const sp = qpts(top, m, e, 18), col = pass ? pal.leaf : pal.leafD;
    c.strokeStyle = col; c.lineCap = 'round';
    for (let k = 1; k <= 18; k++) {
      const p = sp[k], q = sp[k - 1], dx = p[0] - q[0], dy = p[1] - q[1], d = Math.hypot(dx, dy) || 1, ll = L * .21 * Math.sin(Math.PI * clamp(k / 18 * .8 + .16)) + L * .03;
      c.lineWidth = Math.max(1, h * .011);
      for (const s of [-1, 1]) { const nx = -dy / d * s, ny = dx / d * s; c.beginPath(); c.moveTo(...p); c.quadraticCurveTo(p[0] + nx * ll * .5 + dx / d * ll * .4, p[1] + ny * ll * .3 + dy / d * ll * .3, p[0] + nx * ll * .55 + dx / d * ll * .75, p[1] + ny * ll * .35 + dy / d * ll * .5 + ll * .55); c.stroke(); }
    }
    taper(c, sp, k => lerp(h * .014, h * .004, k), pass ? pal.leafL : pal.leaf);
  }
  for (const [a, b] of [[-.03, .02], [.03, .025], [0, .045]]) dot(c, top[0] + a * h, top[1] + b * h, h * .026, pal.nut);
}
const PALM = { gold: { trunk: '#6d4a3a', trunkL: '#b27a4c', leafD: '#2c5a45', leaf: '#41764a', leafL: '#8fae4f', nut: '#8a5a2c' }, night: { trunk: '#10203f', trunkL: '#2d4a70', leafD: '#0d1d3a', leaf: '#142c50', leafL: '#33587e', nut: '#0d1d3a' }, dusk: { trunk: '#3a2145', trunkL: '#7a3c5c', leafD: '#2b1c40', leaf: '#3d2752', leafL: '#7a4168', nut: '#2b1c40' } };

// ================= RUMAH KAMPUNG =================
function buildHouse(night) {
  const p = night ? { wall: '#1f3357', wallD: '#172848', line: '#121f3b', roof: '#152643', roofL: '#24406a', roofD: '#0e1a32', trim: '#2f4f7c', win: '#ffc766', post: '#101c36' } : { wall: '#c98652', wallD: '#a9653f', line: '#8a4e34', roof: '#7c3438', roofL: '#a84b42', roofD: '#5d2632', trim: '#f3dcae', win: '#3a2a3a', post: '#5a3730' };
  return cv(520, 420, c => {
    c.translate(20, 20); const F = (col, ...q) => { c.fillStyle = col; c.beginPath(); q.forEach(v => c.lineTo(...v)); c.fill(); };
    for (const x of [60, 130, 200, 270, 340, 410]) { F(p.post, [x, 270], [x + 13, 270], [x + 15, 372], [x - 2, 372]); F(night ? '#1b2d4f' : '#9a948c', [x - 7, 366], [x + 20, 366], [x + 23, 380], [x - 10, 380]); }
    F(p.wall, [48, 168], [430, 168], [430, 276], [48, 276]); F(p.wallD, [300, 168], [430, 168], [430, 276], [300, 276]);
    c.strokeStyle = p.line; c.lineWidth = 2; for (let x = 60; x < 430; x += 14) { c.beginPath(); c.moveTo(x, 172); c.lineTo(x, 272); c.stroke(); }
    F(p.trim, [44, 270], [434, 270], [434, 280], [44, 280]);
    for (const x of [80, 156, 326, 384]) {
      c.fillStyle = p.trim; c.fillRect(x - 5, 186, 42, 72); c.fillStyle = p.win; c.fillRect(x, 191, 32, 62); c.fillStyle = night ? '#e58f45' : p.trim; c.fillRect(x + 14.5, 191, 3, 62); c.fillRect(x, 232, 32, 3);
      c.fillStyle = night ? '#e58f45' : p.wallD; for (let k = 0; k < 4; k++) c.fillRect(x + 3 + k * 8, 235, 3, 18);
    }
    c.fillStyle = p.trim; c.fillRect(236, 182, 48, 94); c.fillStyle = p.win; c.fillRect(241, 187, 38, 89);
    F(p.post, [232, 276], [290, 276], [310, 378], [212, 378]); for (let k = 0; k < 6; k++) { const y = 286 + k * 16, e = k * 3; c.fillStyle = p.trim; c.fillRect(230 - e, y, 62 + e * 2, 5); }
    F(p.roofD, [14, 178], [466, 178], [452, 190], [26, 190]);
    F(p.roof, [10, 180], [92, 78], [388, 78], [470, 180]); F(p.roofL, [92, 78], [388, 78], [402, 96], [77, 96]); F(p.roofL, [58, 120], [422, 120], [431, 131], [49, 131]); F(p.roofL, [30, 154], [450, 154], [457, 163], [23, 163]);
    F(p.roofD, [120, 82], [176, 14], [304, 14], [360, 82]); F(p.roof, [130, 78], [182, 18], [298, 18], [350, 78]); F(p.roofL, [160, 44], [320, 44], [329, 54], [151, 54]);
    c.strokeStyle = p.trim; c.lineWidth = 5; c.lineCap = 'round'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(240 + s * 64, 16); c.quadraticCurveTo(240 + s * 78, 8, 240 + s * 72, -8); c.stroke(); }
    c.beginPath(); c.moveTo(176, 15); c.lineTo(304, 15); c.stroke();
  });
}

// ================= SAWAH (satah perspektif) =================
function buildField(o) {
  const P = (X, Z) => [o.cx + o.f * X / Z, o.yH + o.f * o.camH / Z], r = rng(o.seed), water = new Path2D(), p = o.pal, zN = o.zs.length;
  const haze = (col, Z) => mix(col, p.haze, clamp(Math.pow(Z / o.zs[0], .8)) * p.hz);
  const rice = [], bunds = [];
  const k = cv(W, H, c => {
    c.fillStyle = css(p.haze); c.fillRect(0, o.yH - 1, W, H);
    for (let i = 0; i < zN - 1; i++) {
      const zf = o.zs[i], zn = o.zs[i + 1], lim = W * .62 * zf / o.f; let X = -lim - r() * o.pw, j = 0;
      while (X < lim + o.pw) {
        const w = o.pw * r.r(.7, 1.45), q = [P(X, zf), P(X + w, zf), P(X + w, zn), P(X, zn)];
        const ty = o.type ? o.type(i, j, X + w / 2, r) : (r() < .42 ? 'w' : 'r');
        const path = new Path2D(); q.forEach((v, a) => a ? path.lineTo(...v) : path.moveTo(...v)); path.closePath();
        if (ty === 'w') {
          const g = c.createLinearGradient(0, o.yH, 0, H); p.water.forEach((v, a) => g.addColorStop(a / (p.water.length - 1), css(v))); c.fillStyle = g; c.fill(path); water.addPath(path);
          c.save(); c.clip(path); for (let a = 0; a < 14; a++) { const Z = lerp(zn, zf, r()), pt = P(X + r() * w, Z), L = o.f * w * .16 * r.r(.4, 1.4) / Z; c.globalAlpha = .28; ell(c, pt[0], pt[1], L, Math.max(1, o.f * .02 * (o.camH / 4 + .3) / Z), css(a % 3 ? p.waterL : p.waterD)); } c.globalAlpha = 1; c.restore();
        } else {
          const base = r.pick(p.rice); c.fillStyle = haze(base, (zf + zn) / 2); c.fill(path);
          if (!o.aerial) rice.push({ X, w, zf, zn, base }); else {
            c.save(); c.clip(path); c.lineWidth = 1.6; for (let a = 1; a < 9; a++) { const Z = 1 / lerp(1 / zf, 1 / zn, a / 9); c.strokeStyle = css(mixc(rgb(base), a % 2 ? p.riceL : p.riceD, .4), .5); c.beginPath(); for (let b = 0; b <= 10; b++) { const pt = P(X + w * b / 10, Z); c.lineTo(pt[0], pt[1] + 1.5 * n1(b + a * 3, i)); } c.stroke(); } c.restore();
          }
        }
        bunds.push([[X, zf], [X, zn]]); X += w; j++;
      }
      bunds.push([[-lim * 1.2, zn], [lim * 1.2, zn]]);
    }
    const bw = o.bw || .34;
    for (const [a, b] of bunds) {
      const hz = a[1] === b[1], q = hz ? [P(a[0], a[1] + bw), P(b[0], b[1] + bw), P(b[0], b[1] - bw * .6), P(a[0], a[1] - bw * .6)] : [P(a[0] - bw / 2, a[1]), P(a[0] + bw / 2, a[1]), P(b[0] + bw / 2, b[1]), P(b[0] - bw / 2, b[1])];
      const Z = Math.min(a[1], b[1]); c.fillStyle = haze(p.bund, Z); c.beginPath(); q.forEach(v => c.lineTo(...v)); c.fill();
      if (hz) { c.fillStyle = haze(p.bundL, Z); c.beginPath(); const m = P(0, Z + bw)[1]; c.moveTo(q[0][0], m); for (let x = q[0][0]; x <= q[1][0]; x += 16) c.lineTo(x, m - 1.5 * n1(x * .05, 3) * o.f / Z * .02); for (let x = q[1][0]; x >= q[0][0]; x -= 16) c.lineTo(x, P(0, Z + bw * .25)[1] + 2 * n1(x * .06, 7)); c.fill(); }
    }
    // rumpun padi, jauh ke dekat
    if (!o.aerial) {
      const tufts = []; const sp = o.sp || .42;
      for (const q of rice) for (let Z = q.zf - .25; Z > q.zn + bw; Z -= sp * (1 + Z * .012)) for (let X = q.X + sp * .6; X < q.X + q.w - sp * .4; X += sp * (1 + Z * .01)) tufts.push([X + r.r(-.08, .08), Z, r(), q.base]);
      for (const [a, b] of bunds) if (a[1] === b[1]) { const Z = a[1]; for (let X = a[0]; X < b[0]; X += .16 + Z * .006) if (r() < .6) tufts.push([X, Z + bw * r.r(.3, 1), r(), p.grass, .38]); }
      tufts.sort((a, b) => b[1] - a[1]);
      for (const [X, Z, u, base, sc] of tufts) {
        const [x, y] = P(X, Z), s = o.f * (.42 + u * .16) * (sc || 1) / Z; if (x < -s || x > W + s || y - s > H) continue;
        for (let b = 0; b < 5; b++) { const a = (b - 2) * .24 + (u - .5) * .3, tipx = x + Math.sin(a) * s * 1.05, tipy = y - Math.cos(a) * s * (.8 + .2 * hash(b, u * 999)); c.strokeStyle = haze(mixc(rgb(base), b % 2 ? p.riceL : p.riceD, .3 + .35 * hash(b + 3, u * 777)), Z); c.lineWidth = Math.max(1, s * .055); c.lineCap = 'round'; c.beginPath(); c.moveTo(x + (b - 2) * s * .04, y); c.quadraticCurveTo(x + Math.sin(a) * s * .35, y - s * .6, tipx, tipy); c.stroke(); }
      }
    }
  });
  return { k, water, P, o };
}
const FIELD = {
  gold: { haze: '#e9b87a', hz: .72, water: ['#ffdf9e', '#f6b277', '#c98d86', '#6d8f9a', '#3f7f8c'], waterL: '#fff0c4', waterD: '#7f8f92', rice: ['#7d9a3a', '#93a63e', '#64883a', '#b0a63c'], riceL: '#d6cf62', riceD: '#3e6a35', bund: '#6b5a38', bundL: '#a5924a', grass: '#7f9440' },
  dusk: { haze: '#a4587a', hz: .6, water: ['#ffb68a', '#e57b80', '#a5557f', '#5f3f77', '#3d2f66'], waterL: '#ffcfa0', waterD: '#533a70', rice: ['#4c4a5e', '#5b4d5c', '#3f4559', '#6b5358'], riceL: '#a3706a', riceD: '#2c2f4c', bund: '#33284a', bundL: '#74466a', grass: '#514258' },
  night: { haze: '#1e4468', hz: .7, water: ['#2e648a', '#23527c', '#1a406b', '#143259', '#0f264a'], waterL: '#4d8bab', waterD: '#0f264a', rice: ['#17365a', '#1b3f60', '#142f52', '#1d4562'], riceL: '#3b7488', riceD: '#0e2342', bund: '#0c1c38', bundL: '#234a6c', grass: '#1a3c5c' },
};

// ================= WAU BULAN =================
const WAU = {};
function wauPaths() {
  WAU.wing = new Path2D('M -500,-52 C -395,-190 -190,-262 0,-262 C 190,-262 395,-190 500,-52 C 372,-28 190,54 0,56 C -190,54 -372,-28 -500,-52 Z');
  WAU.body = new Path2D('M 0,10 C 62,60 80,120 62,190 C 50,232 22,262 0,300 C -22,262 -50,232 -62,190 C -80,120 -62,60 0,10 Z');
  // bulan sabit terlentang, seperti rupa sebenar bulan di Khatulistiwa
  WAU.moon = new Path2D('M -196,108 C -262,210 -215,430 0,430 C 215,430 262,210 196,108 C 196,226 120,296 0,296 C -120,296 -196,226 -196,108 Z');
}
function flower(c, x, y, r, cols, n = 8, rot = 0) {
  cols.forEach((col, l) => { const q = r * [1, .7, .42][l]; c.fillStyle = col; for (let i = 0; i < n; i++) { const a = rot + (i + l * .5) / n * TAU; c.beginPath(); c.ellipse(x + Math.cos(a) * q * .56, y + Math.sin(a) * q * .56, q * .46, q * .27, a, 0, TAU); c.fill(); } });
  dot(c, x, y, r * .17, '#fbe3a0'); dot(c, x, y, r * .08, '#8c1c26');
}
function leaf(c, x, y, a, l, w, col, vein) { at(c, x, y, 1, a, c => { c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(l * .25, -w, l * .7, -w * .8, l, 0); c.bezierCurveTo(l * .7, w * .5, l * .25, w * .7, 0, 0); c.fill(); if (vein) { c.strokeStyle = vein; c.lineWidth = 1.6; c.beginPath(); c.moveTo(l * .1, 0); c.lineTo(l * .8, 0); c.stroke(); } }); }
function spiral(c, x, y, R, a0, dir, turns, w, col) { const p = []; for (let i = 0; i <= 40; i++) { const k = i / 40, a = a0 + dir * k * turns * TAU, q = R * (1 - k * .8); p.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } taper(c, p, k => lerp(w, w * .5, k), col); return p; }
function relief(dst, w, h, ox, oy, fn, sh = 'rgba(40,6,20,.45)', d = 4) { // potongan kertas berlapis: bayang di bawah setiap lapisan
  const a = cv(w, h, c => { c.translate(ox, oy); fn(c); }), b = cv(w, h, c => { c.drawImage(a, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = sh; c.fillRect(0, 0, w, h); });
  dst.save(); dst.setTransform(1, 0, 0, 1, 0, 0); dst.drawImage(b, d * .7, d); dst.drawImage(a, 0, 0); dst.restore();
}
function buildWau() {
  wauPaths(); const CW = 1240, CH = 1000, OX = 620, OY = 460, mk = fn => cv(CW, CH, c => { c.translate(OX, OY); fn(c); });
  const mirror = (c, fn) => { fn(c); c.save(); c.scale(-1, 1); fn(c); c.restore(); };
  const bamboo = c => {
    taper(c, qpts([-178, -300], [0, -392], [178, -300], 24), k => 7 + 5 * Math.sin(k * Math.PI), '#7a4a26'); taper(c, qpts([-178, -302], [0, -394], [178, -302], 24), k => 2 + 2 * Math.sin(k * Math.PI), '#e6b566');
    c.strokeStyle = '#f7ead0'; c.lineWidth = 3; c.beginPath(); c.moveTo(-178, -300); c.lineTo(178, -300); c.stroke();
    taper(c, [[0, -372], [0, 440]], () => 11, '#7a4a26'); taper(c, [[-2, -372], [-2, 440]], () => 4, '#d9a25a');
  };
  WAU.OX = OX; WAU.OY = OY; WAU.CW = CW; WAU.CH = CH;
  WAU.kite = mk(c => {
    bamboo(c);
    // badan
    c.fillStyle = '#123c4e'; c.fill(WAU.body); c.save(); c.clip(WAU.body);
    relief(c, CW, CH, OX, OY, c => { for (let i = 0; i < 6; i++) { const y = 90 + i * 34; c.fillStyle = i % 2 ? '#e9b24a' : '#d8503a'; c.beginPath(); c.moveTo(-90, y - 26); c.lineTo(0, y + 14); c.lineTo(90, y - 26); c.lineTo(90, y - 12); c.lineTo(0, y + 28); c.lineTo(-90, y - 12); c.fill(); } }); c.restore();
    c.save(); c.clip(WAU.body); c.strokeStyle = '#f8e6bf'; c.lineWidth = 14; c.stroke(WAU.body); c.restore();
    // kepak
    c.save(); c.shadowColor = 'rgba(30,5,20,.45)'; c.shadowBlur = 10; c.shadowOffsetY = 7; c.fillStyle = '#b3222c'; c.fill(WAU.wing); c.restore();
    c.save(); c.clip(WAU.wing);
    c.fillStyle = '#c8323a'; for (let i = 0; i < 60; i++) { c.globalAlpha = .12; c.fillRect(-520 + i * 18, -280, 6, 360); } c.globalAlpha = 1;
    relief(c, CW, CH, OX, OY, c => {
      c.strokeStyle = '#f8e6bf'; c.lineWidth = 50; c.stroke(WAU.wing); c.strokeStyle = '#123c4e'; c.lineWidth = 36; c.stroke(WAU.wing); c.strokeStyle = '#eab148'; c.lineWidth = 12; c.stroke(WAU.wing);
    });
    relief(c, CW, CH, OX, OY, c => mirror(c, c => {
      const stem = [...qpts([58, -98], [150, -165], [232, -108], 18), ...qpts([232, -108], [320, -52], [446, -66], 18).slice(1)];
      taper(c, stem, k => lerp(11, 4, k), '#e9b24a');
      for (const [x, y, R, a, d] of [[132, -192, 40, 1.9, -1], [150, -42, 44, -1.7, 1], [262, -166, 36, 1.7, -1], [276, -34, 28, -1.9, 1], [352, -112, 24, 1.8, -1]]) {
        spiral(c, x, y, R, a, d, 1.35, 8, '#e9b24a');
        for (let i = 0; i < 5; i++) { const q = a + d * (.5 + i * .95); leaf(c, x + Math.cos(q) * R, y + Math.sin(q) * R, q + d * .7, R * .62, R * .3, i % 2 ? '#2f9a78' : '#7cc08a', '#0f4a44'); }
      }
      for (const [k, s] of [[.16, -1], [.3, 1], [.46, -1], [.62, 1], [.76, -1], [.88, 1]]) { const p = stem[Math.round(k * (stem.length - 1))]; leaf(c, p[0], p[1], s * 1.0, 34 * (1.1 - k * .5), 15, s > 0 ? '#2f9a78' : '#7cc08a', '#0f4a44'); }
      leaf(c, 420, -66, .1, 44, 13, '#7cc08a', '#0f4a44');
    }));
    relief(c, CW, CH, OX, OY, c => { mirror(c, c => { flower(c, 134, -190, 25, ['#f8e6bf', '#ef8f62', '#d23b3f'], 7); flower(c, 152, -42, 28, ['#f6c14f', '#f8e6bf', '#d8503a'], 8); flower(c, 263, -165, 22, ['#f4a6a0', '#f8e6bf', '#c62f3b'], 7); flower(c, 276, -34, 17, ['#f8e6bf', '#ef8f62', '#d23b3f'], 6); flower(c, 352, -111, 15, ['#f6c14f', '#f8e6bf', '#d8503a'], 6); }); });
    relief(c, CW, CH, OX, OY, c => { flower(c, 0, -98, 88, ['#123c4e', '#1f7f8a', '#7cc8b8'], 8, .2); flower(c, 0, -98, 66, ['#f8e6bf', '#f6c14f', '#e0533a'], 8); }, undefined, 6);
    c.restore();
    c.strokeStyle = 'rgba(70,10,24,.5)'; c.lineWidth = 2.5; c.stroke(WAU.wing);
    c.save(); c.translate(0, -372); flower(c, 0, 0, 24, ['#f8e6bf', '#eab148', '#d8503a'], 7); c.restore();
  });
  WAU.moonK = mk(c => {
    c.save(); c.shadowColor = 'rgba(30,5,20,.4)'; c.shadowBlur = 9; c.shadowOffsetY = 6; c.fillStyle = '#f5cf73'; c.fill(WAU.moon); c.restore();
    c.save(); c.clip(WAU.moon);
    relief(c, CW, CH, OX, OY, c => { c.strokeStyle = '#fff3d2'; c.lineWidth = 34; c.stroke(WAU.moon); c.strokeStyle = '#d8503a'; c.lineWidth = 10; c.stroke(WAU.moon); }, 'rgba(120,60,10,.35)', 3);
    relief(c, CW, CH, OX, OY, c => { mirror(c, c => { taper(c, [...qpts([20, 366], [120, 372], [176, 290], 14), ...qpts([176, 290], [212, 232], [208, 176], 10).slice(1)], k => lerp(9, 3, k), '#c8862c'); for (const [x, y, a, l] of [[70, 366, -.9, 30], [96, 360, 1.0, 26], [128, 340, -1.7, 30], [150, 322, .5, 26], [176, 290, -2.0, 28], [194, 262, -.1, 22], [206, 226, -2.2, 24]]) leaf(c, x, y, a, l, 11, '#2f8f74', '#0f4a44'); flower(c, 122, 352, 17, ['#fff3d2', '#ef8f62', '#d23b3f'], 6); }); flower(c, 0, 364, 40, ['#d8503a', '#fff3d2', '#e0533a'], 8); }, 'rgba(120,60,10,.35)', 3);
    c.restore(); c.strokeStyle = 'rgba(110,60,10,.5)'; c.lineWidth = 2.5; c.stroke(WAU.moon);
  });
  WAU.moonLit = mk(c => {
    c.fillStyle = '#ffe9b0'; c.fill(WAU.moon); c.save(); c.clip(WAU.moon); c.lineJoin = 'round';
    ['#fff0c6', '#fff6da', '#fffbee'].forEach((v, i) => { c.save(); c.translate(0, -5 - i * 7); c.scale(1 - .035 * (i + 1), 1 - .02 * (i + 1)); c.fillStyle = v; c.fill(WAU.moon); c.restore(); });
    const r = rng(4); for (let i = 0; i < 26; i++) { const a = lerp(.05, .95, r()) * Math.PI, q = r.r(170, 225); c.globalAlpha = .28; ell(c, Math.cos(a) * q, 215 + Math.sin(a) * q * .95, r.r(4, 15), r.r(3, 10), '#f2cf8d'); } c.restore();
  });
  WAU.tmp = cv(CW, CH);
  // baris-baris bulan untuk pantulan di air
  { const m = WAU.moonLit.getContext('2d').getImageData(0, 0, CW, CH).data; WAU.rows = []; for (let y = 100; y < 432; y += 15) { let s = -1; for (let x = 0; x < CW; x++) { const on = m[((y + OY) * CW + x) * 4 + 3] > 128; if (on && s < 0) s = x; if (!on && s >= 0) { WAU.rows.push([(s + x) / 2 - OX, y, (x - s) / 2]); s = -1; } } } }
  // zarah untuk lerai menjadi bintang
  const d = WAU.kite.getContext('2d').getImageData(0, 0, CW, CH).data, r = rng(12); WAU.dust = [];
  while (WAU.dust.length < 1100) { const x = r.r(0, CW), y = r.r(0, CH), i = (Math.floor(y) * CW + Math.floor(x)) * 4; if (d[i + 3] > 200) WAU.dust.push({ x: x - OX, y: y - OY, c: [d[i], d[i + 1], d[i + 2]], u: r(), v: r(), k: Math.floor(r() * 1e4) }); }
  const ST = []; const arc = (pts, n) => { for (let i = 0; i < n; i++) { const q = i / Math.max(1, n - 1) * (pts.length - 1), a = Math.floor(q), b = Math.min(pts.length - 1, a + 1); ST.push([lerp(pts[a][0], pts[b][0], q - a), lerp(pts[a][1], pts[b][1], q - a)]); } };
  WAU.lines = []; const seg = (pts, n, close) => { const s = ST.length; arc(pts, n); for (let i = 0; i < n - 1; i++) WAU.lines.push([s + i, s + i + 1]); return s; };
  const cub = (a, b, c, d) => Array.from({ length: 25 }, (_, i) => { const t = i / 24, u = 1 - t; return [0, 1].map(k => u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k]); });
  const up = [...cub([-500, -52], [-395, -190], [-190, -262], [0, -262]), ...cub([0, -262], [190, -262], [395, -190], [500, -52]).slice(1)], lo = [...cub([500, -52], [372, -28], [190, 36], [0, 58]), ...cub([0, 58], [-190, 36], [-372, -28], [-500, -52]).slice(1)];
  const s1 = seg(up, 9), s2 = seg(lo.slice(5, -5), 6); WAU.lines.push([s1 + 8, s2], [s2 + 5, s1]);
  const s3 = seg([[0, -372], [0, -262]], 2); WAU.lines.push([s1 + 4, s3 + 1]);
  const s4 = seg(qpts([-178, -300], [0, -392], [178, -300], 24), 3); WAU.lines.push([s4 + 1, s3]);
  const s5 = seg([[0, 58], [70, 160], [0, 296]], 3), s6 = seg([[-70, 160]], 1); WAU.lines.push([s5, s6], [s6, s5 + 2], [s1 + 4, s5]);
  WAU.stars = ST.map(([x, y], i) => [x + 9 * n1(i * 3.3, 2), y + 9 * n1(i * 4.1, 3), .6 + .8 * hash(i, 9)]);
}
const wauFlex = (x, f, t, fl) => -f * 60 * Math.pow(Math.abs(x) / 500, 1.8) + fl * 9 * Math.pow(Math.abs(x) / 500, 2) * Math.sin(t * 13 + x * .012);
function tassel(c, x, y, len, ang, t, cols, n = 7, w = 6) {
  for (let i = 0; i < n; i++) { const p = []; const a = ang + (i - (n - 1) / 2) * .055; for (let k = 0; k <= 14; k++) { const u = k / 14, o = Math.sin(t * 9 - u * 5.5 + i * .5) * len * .13 * u + Math.sin(t * 5.1 - u * 3 + i) * len * .06 * u, L = len * u * (1 - .1 * hash(i, 4)); p.push([x + Math.cos(a) * L - Math.sin(a) * o, y + Math.sin(a) * L + Math.cos(a) * o]); } taper(c, p, u => w * (1 - u * .55), cols[i % cols.length]); }
}
// p: x,y,s,rot,yaw,pitch,flex,flut,t,wind(sudut rumbai lokal),tint,tintA,kite(0..1),moon(0..1),lit(0..1),dis(0..1)
function drawWau(c, p) {
  const T = WAU.tmp, q = T.getContext('2d'), t = p.t, fx = x => wauFlex(x, p.flex ?? .6, t, p.flut ?? 1), kA = p.kite ?? 1, mA = p.moon ?? 1, lit = p.lit || 0;
  c.save(); c.translate(p.x, p.y); c.rotate(p.rot || 0); c.scale(p.s * (p.yaw ?? 1), p.s * (p.pitch ?? 1)); if (p.skew) c.transform(1, p.skew, 0, 1, 0, 0);
  const wa = p.wind ?? Math.PI / 2, tl = p.tl ?? 1, warm = p.tint ? v => css(mixc(v, mulc(v, p.tint), p.tintA ?? .5)) : v => v;
  if (kA > .01) {
    const tA = kA * (1 - ss(.02, .3, p.dis || 0)); c.globalAlpha = tA; const Y = ['#f6c14f', '#f8e6bf', '#ef8f62'].map(warm), R = ['#d8323a', '#f6c14f', '#b3222c'].map(warm);
    tassel(c, -492, -52 + fx(-492), 150 * tl, wa + .15, t, R); tassel(c, 492, -52 + fx(492), 150 * tl, wa - .15, t + 1.3, R);
    tassel(c, -178, -300, 70 * tl, wa, t + .4, Y, 5, 5); tassel(c, 178, -300, 70 * tl, wa, t + 2, Y, 5, 5);
    tassel(c, 0, 428, 330 * tl, wa, t + .7, [...Y, ...R], 9, 9); c.globalAlpha = 1;
  }
  const strip = (img, a) => { if (a <= .01) return; q.globalAlpha = a; for (let x = 100; x < WAU.CW - 100; x += 4) q.drawImage(img, x, 0, 4, WAU.CH, x, fx(x + 2 - WAU.OX), 4, WAU.CH); q.globalAlpha = 1; };
  const flush = () => { if (p.tint) { q.globalCompositeOperation = 'source-atop'; q.fillStyle = css(p.tint, (p.tintA ?? .5) * .55); q.fillRect(0, 0, WAU.CW, WAU.CH); q.globalCompositeOperation = 'source-over'; } c.drawImage(T, -WAU.OX, -WAU.OY); };
  if (p.dis == null || p.dis <= 0) { q.clearRect(0, 0, WAU.CW, WAU.CH); strip(WAU.kite, kA); strip(WAU.moonK, lit < 1 ? mA : 0); flush(); }
  else {
    q.clearRect(0, 0, WAU.CW, WAU.CH); strip(WAU.kite, kA * (1 - ss(.55, .8, p.dis))); q.globalCompositeOperation = 'destination-out';
    for (const d of WAU.dust) { const st = dustStart(d), g = ss(st - .05, st + .1, p.dis); if (g > 0) dot(q, d.x + WAU.OX, d.y + WAU.OY + fx(d.x), g * 46, '#000'); }
    q.globalCompositeOperation = 'source-over'; strip(WAU.moonK, lit < 1 ? mA : 0); flush();
  }
  if (lit > 0) { c.globalAlpha = lit * mA; c.drawImage(WAU.moonLit, -WAU.OX, -WAU.OY); c.globalAlpha = 1; }
  c.restore();
}
const dustStart = d => (1 - Math.min(1, Math.hypot(d.x, d.y * 1.2) / 520)) * .42 + d.u * .16;
function wauPt(p, x, y) { // titik tempatan wau -> skrin
  y += wauFlex(x, p.flex ?? .6, p.t, p.flut ?? 1) + (p.skew || 0) * x; x *= p.s * (p.yaw ?? 1); y *= p.s * (p.pitch ?? 1); const a = p.rot || 0; return [p.x + x * Math.cos(a) - y * Math.sin(a), p.y + x * Math.sin(a) + y * Math.cos(a)];
}
function drawString(c, a, b, sag, w, col, vib = 0, t = 0) {
  const n = 40, dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1; c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath();
  for (let i = 0; i <= n; i++) { const u = i / n, v = vib * Math.sin(u * Math.PI) * Math.sin(u * Math.PI * 5) * Math.sin(t * 95); c.lineTo(a[0] + dx * u - dy / d * v, a[1] + dy * u + dx / d * v + sag * 4 * u * (1 - u)); } c.stroke();
}

// ================= BUDAK =================
const KID = { skin: '#cd8a5a', skinS: '#ab6844', skinB: '#de7e5e', hair: '#2d1f26', hairL: '#5a3d40', shirt: '#fbf2e0', shirtS: '#dccbb4', trim: '#c8322f', shorts: '#2b4c8c', shortsS: '#1f3869', hem: '#f0c65a', wood: '#b8763f', woodD: '#7e4a2a', line: '#fff4d8' };
function kidPal(amb) { const o = {}; for (const k in KID) o[k] = css(amb ? mulc(KID[k], amb) : KID[k]); return o; }
function drawHead(c, p, P) {
  const lu = p.look || 0, fx = 3 + (p.turn || 0) * 6, fy = -11 * lu, w = p.wind || 0, t = p.t;
  // rambut belakang
  c.fillStyle = P.hair; c.beginPath(); c.moveTo(38, -34); c.bezierCurveTo(26, -66, -18, -70, -42, -46); c.bezierCurveTo(-64, -22, -60, 14, -44, 30); c.bezierCurveTo(-34, 38, -22, 34, -18, 22); c.lineTo(10, -20); c.fill();
  // muka
  const face = new Path2D('M -36,-8 C -40,26 -20,47 10,48 C 34,48 50,30 51,4 C 52,-30 30,-50 0,-50 C -24,-50 -34,-34 -36,-8 Z');
  c.fillStyle = P.skin; c.fill(face); c.save(); c.clip(face); c.fillStyle = P.skinS; c.beginPath(); c.moveTo(-60, -60); c.lineTo(-24, -60); c.bezierCurveTo(-30, 10, -8, 40, 30, 52); c.lineTo(-60, 60); c.fill();
  c.globalAlpha *= .55; ell(c, 6 + fx, 19 + fy, 10, 6.5, P.skinB); ell(c, 41 + fx * .5, 17 + fy, 7, 6, P.skinB); c.globalAlpha = 1; c.restore();
  // mata
  const ex = [11 + fx, 36 + fx * .8], ey = 3 + fy, m = p.eyes || 'open', bl = m === 'happy' || m === 'down' ? 1 : (p.blink || 0); c.lineCap = 'round';
  ex.forEach((x, i) => {
    const k = i ? .88 : 1;
    if (m === 'happy') { c.strokeStyle = P.hair; c.lineWidth = 3.6; c.beginPath(); c.arc(x, ey + 3, 6.6 * k, Math.PI * 1.12, Math.PI * 1.88); c.stroke(); }
    else if (m === 'down' || bl > .7) { c.strokeStyle = P.hair; c.lineWidth = 3.4; c.beginPath(); c.arc(x, ey - 1, 6.4 * k, Math.PI * .15, Math.PI * .85); c.stroke(); }
    else { const big = m === 'wide' ? 1.32 : 1; if (m === 'wide') ell(c, x, ey, 8.8 * k, 10.6, '#fff8ea'); ell(c, x + (m === 'wide' ? 1 : 0), ey - 1 * lu, 5.4 * k * (big > 1 ? .95 : 1), 7.2 * (1 - bl) * (big > 1 ? .95 : 1), '#1c1118'); ell(c, x + 1.8, ey - 3 - lu, 2 * k, 2.2, '#fff'); }
  });
  c.strokeStyle = P.hair; c.lineWidth = 3.2; const br = p.brow || 0; // + terangkat, - sedih
  for (const [x, s] of [[ex[0], -1], [ex[1], 1]]) { const y = ey - 14 - Math.max(0, br) * 6; c.beginPath(); c.moveTo(x - 6, y + (s < 0 ? -br * -3 : 0) + (br < 0 && s > 0 ? br * 4 : 0)); c.quadraticCurveTo(x, y - 3, x + 6, y + (br < 0 && s < 0 ? br * 4 : 0)); c.stroke(); }
  // hidung, mulut
  c.strokeStyle = P.skinS; c.lineWidth = 3; c.beginPath(); c.moveTo(26 + fx, 10 + fy); c.quadraticCurveTo(31 + fx, 14 + fy, 25 + fx, 16 + fy); c.stroke();
  const mx = 23 + fx, my = 26 + fy * .8, mo = p.mouth || 'smile';
  if (mo === 'laugh') { c.fillStyle = '#6d1c26'; c.beginPath(); c.moveTo(mx - 12, my - 2); c.quadraticCurveTo(mx, my + 2, mx + 11, my - 3); c.quadraticCurveTo(mx + 7, my + 15, mx - 2, my + 14); c.quadraticCurveTo(mx - 11, my + 11, mx - 12, my - 2); c.fill(); ell(c, mx, my + 9.5, 5.5, 3.2, '#e0645c'); c.fillStyle = '#fff6e6'; c.beginPath(); c.moveTo(mx - 9.5, my - .6); c.quadraticCurveTo(mx, my + 2.4, mx + 8.6, my - 1.6); c.lineTo(mx + 6, my + 2.6); c.quadraticCurveTo(mx, my + 5, mx - 7, my + 3); c.fill(); }
  else if (mo === 'o') { ell(c, mx, my + 5, 6.4, 8.4, '#6d1c26'); ell(c, mx, my + 9, 4, 3.2, '#d25a55'); }
  else { c.strokeStyle = '#7c2c2c'; c.lineWidth = 3.4; c.beginPath(); const q = mo === 'sad' ? -5 : mo === 'flat' ? 1 : 8; c.moveTo(mx - 9, my + (mo === 'sad' ? 5 : 0)); c.quadraticCurveTo(mx, my + q + (mo === 'sad' ? 5 : 0), mx + 9, my - 1 + (mo === 'sad' ? 5 : 0)); c.stroke(); }
  // rambut depan, helai ditiup angin
  c.fillStyle = P.hair; c.beginPath(); c.moveTo(50, -10 + fy * .3); c.bezierCurveTo(50, -46, 24, -64, -8, -62); c.bezierCurveTo(-44, -58, -56, -26, -48, 6); c.lineTo(-36, 14); c.bezierCurveTo(-34, 0, -28, -8, -20, -12 + fy * .4); c.quadraticCurveTo(-12, -24, -4, -23 + fy * .5); c.lineTo(1, -16 + fy * .5); c.quadraticCurveTo(8, -26, 16, -26 + fy * .5); c.lineTo(21, -19 + fy * .5); c.quadraticCurveTo(28, -28, 36, -26 + fy * .4); c.quadraticCurveTo(46, -22, 50, -10 + fy * .3); c.fill();
  c.strokeStyle = P.hairL; c.lineWidth = 3; c.globalAlpha *= .8; for (const [a, b, d] of [[-30, -44, -2], [-14, -53, 14], [4, -55, 30]]) { c.beginPath(); c.moveTo(a - 8, b + 13); c.quadraticCurveTo(a, b, a + 14, b - 1); c.stroke(); } c.globalAlpha = 1;
  for (let i = 0; i < 6; i++) { const a = -2.0 - i * .23 - w * .28, L = 23 - i * 1.7 + 3 * hash(i, 5), wob = .16 * (.4 + Math.abs(w)) * Math.sin(t * 11 + i * 1.1), x = -6 - i * 8.5, y = -58 + i * i * 1.25; taper(c, qpts([x, y + 7], [x + Math.cos(a) * L * .6, y + Math.sin(a) * L * .7], [x + Math.cos(a - w * .3 + wob) * L, y + Math.sin(a - w * .3 + wob) * L], 8), u => 12 * (1 - u) + 1, P.hair); }
  // telinga
  ell(c, -27, 7, 9, 11.5, P.skin); ell(c, -26, 8, 4.6, 6.5, P.skinS);
}
function hand(c, x, y, P, open, a = 0) { if (!open) { dot(c, x, y, 10, P.skin); return; } at(c, x, y, 1, a, c => { ell(c, 4, 0, 10, 8.5, P.skin); for (let i = 0; i < 4; i++) { const q = -.62 + i * .36; taper(c, [[8, -3 + i * 2.2], [8 + Math.cos(q) * 15, Math.sin(q) * 15]], () => 5.2, P.skin, true); } taper(c, [[1, -4], [4, -16]], () => 5.6, P.skin, true); }); }
function spool(c, x, y, a, P, spin = 0) { at(c, x, y, 1, a, c => { c.fillStyle = P.woodD; c.fillRect(-34, -4, 68, 8); c.fillStyle = P.wood; for (const s of [-1, 1]) { ell(c, s * 19, 0, 6, 17, P.woodD); ell(c, s * 17, 0, 5, 16, P.wood); } c.fillStyle = P.line; c.fillRect(-15, -12, 30, 24); c.strokeStyle = P.shirtS; c.lineWidth = 2; for (let i = 0; i < 6; i++) { const u = ((i / 6 + spin) % 1); c.beginPath(); c.moveTo(-15 + u * 30, -12); c.lineTo(-19 + u * 30 + 5, 12); c.stroke(); } }); }
// pose: hip[x,y] lean head(sudut) look footL footR handN handF (koordinat tempatan; kaki di y=0)
function drawKid(c, p, P) {
  const hip = p.hip || [0, -92], ln = p.lean || 0, R = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  const tp = (x, y) => { const q = R(x, y, ln); return [hip[0] + q[0], hip[1] + q[1]]; };
  const neck = tp(0, -84), shN = tp(-12, -72), shF = tp(20, -73), w = p.wind || 0, t = p.t;
  const leg = (h, f, near) => {
    const an = [f[0] - 4, f[1] - 9], [k, e] = ik(h, an, 47, 45, -1), rot = f[2] || 0, sk = near ? P.skin : P.skinS;
    at(c, e[0], e[1], 1, rot, c => { c.fillStyle = sk; c.beginPath(); c.moveTo(-9, -4); c.bezierCurveTo(-12, 8, -8, 10, 0, 10); c.lineTo(20, 10); c.bezierCurveTo(28, 9, 24, 1, 15, -1); c.lineTo(7, -7); c.fill(); });
    taper(c, bent(h, k, e), u => lerp(22, 14, u), sk);
    const kk = [lerp(h[0], k[0], .98), lerp(h[1], k[1], .98)]; taper(c, [h, kk], u => lerp(35, 33, u), near ? P.shorts : P.shortsS, false); dot(c, ...h, 17, near ? P.shorts : P.shortsS);
    const d = Math.atan2(k[1] - h[1], k[0] - h[0]); at(c, kk[0], kk[1], 1, d, c => { c.fillStyle = P.hem; c.fillRect(-9, -17, 5, 34); });
  };
  const arm = (s, h, near, dir, k = 1) => { const [e, hh] = ik(s, h, 37 * k, 38 * k, dir), sk = near ? P.skin : P.skinS; taper(c, bent(s, e, hh), u => lerp(17, 13, u), sk); const q = [lerp(s[0], e[0], .72), lerp(s[1], e[1], .72)]; taper(c, [s, q], u => lerp(27, 28, u), near ? P.shirt : P.shirtS, false); dot(c, ...s, 13.5, near ? P.shirt : P.shirtS); const d = Math.atan2(e[1] - s[1], e[0] - s[0]); at(c, q[0], q[1], 1, d, c => { c.fillStyle = P.trim; c.fillRect(-4.5, -14, 4.5, 28); }); return hh; };
  const hF = arm(shF, p.handF || [34, -100], false, p.dirF ?? -1, p.armF || 1); hand(c, ...hF, { skin: P.skinS }, p.openF, p.openF || 0);
  leg([hip[0] + 7, hip[1]], p.footF || [12, 0], false);
  taper(c, [tp(4, -92), tp(4, -70)], () => 20, P.skinS);
  leg([hip[0] - 7, hip[1]], p.footN || [-12, 0], true);
  // baju, dengan hujung berkibar
  const fl = i => w * (4 + 5 * Math.sin(t * 12 + i)), q = (x, y) => tp(x, y);
  c.fillStyle = P.shirt; c.beginPath(); c.moveTo(...q(-22, -80)); c.bezierCurveTo(...q(-8, -88), ...q(16, -88), ...q(28, -79)); c.bezierCurveTo(...q(32, -50), ...q(30, -20), ...q(31, 5)); c.quadraticCurveTo(...q(4, 12), ...q(-24 - Math.abs(w) * 4, 8 + fl(0) * .4)); c.quadraticCurveTo(...q(-34 - Math.abs(fl(1)), 2 + fl(2) * .5), ...q(-29, -20)); c.quadraticCurveTo(...q(-28, -54), ...q(-22, -80)); c.fill();
  c.fillStyle = P.shirtS; c.beginPath(); c.moveTo(...q(-22, -80)); c.quadraticCurveTo(...q(-12, -50), ...q(-16, -22)); c.quadraticCurveTo(...q(-12, 0), ...q(8, 10)); c.lineTo(...q(-24 - Math.abs(w) * 4, 8 + fl(0) * .4)); c.quadraticCurveTo(...q(-34 - Math.abs(fl(1)), 2 + fl(2) * .5), ...q(-29, -20)); c.quadraticCurveTo(...q(-28, -54), ...q(-22, -80)); c.fill();
  at(c, ...q(14, -46), 1, ln, c => { c.strokeStyle = P.shirtS; c.lineWidth = 2.2; c.lineJoin = 'round'; c.beginPath(); c.moveTo(-8, -7); c.lineTo(8, -7); c.lineTo(8, 6); c.quadraticCurveTo(0, 13, -8, 6); c.closePath(); c.stroke(); });
  c.strokeStyle = P.trim; c.lineWidth = 5; c.beginPath(); c.moveTo(...q(-10, -84)); c.quadraticCurveTo(...q(6, -72), ...q(20, -83)); c.stroke();
  const near = () => { if (p.spool) spool(c, p.spool[0], p.spool[1], p.spool[2] || 0, P, p.spin || 0); const h = arm(shN, p.handN || [-20, -90], true, p.dirN ?? -1, p.armN || 1); hand(c, ...h, P, p.openN, p.openN || 0); return h; };
  let hN; if (p.over) hN = near();
  const ha = ln * .4 + (p.head || 0), hc = [neck[0] + 5 + Math.sin(ha) * 40, neck[1] + 6 - Math.cos(ha) * 46]; at(c, hc[0], hc[1], 1, ha, c => drawHead(c, p, P));
  if (!p.over) hN = near();
  return { hN, hF };
}
const _a = [];
function lit(c, fn, o) { // cahaya tepi automatik daripada siluet
  if (!_a[0]) { _a[0] = cv(W, H); _a[1] = cv(W, H); } const [A, B] = _a, a = A.getContext('2d'), b = B.getContext('2d');
  a.setTransform(1, 0, 0, 1, 0, 0); a.globalAlpha = 1; a.clearRect(0, 0, W, H); a.save(); const res = fn(a); a.restore();
  if (o.rim) { b.globalCompositeOperation = 'source-over'; b.clearRect(0, 0, W, H); b.drawImage(A, 0, 0); b.globalCompositeOperation = 'destination-out'; b.drawImage(A, o.dx, o.dy); b.globalCompositeOperation = 'source-in'; b.fillStyle = o.rim; b.fillRect(0, 0, W, H); a.globalAlpha = o.ra ?? .9; a.drawImage(B, 0, 0); a.globalAlpha = 1; }
  c.drawImage(A, 0, 0); return res;
}
// Awe bergantung pada tali; (px,py) = kedudukan gelendong
function hangAwe(c, px, py, S, rot, T, o = {}) {
  const k = Math.sin(T * 9), kk = Math.cos(T * 9), sw = o.sw || 0;
  return lit(c, a => { a.translate(px, py); a.rotate(rot); a.scale(S, S); a.translate(-30, 305); const r = drawKid(a, { t: T, over: true, hip: [sw * 4, -92], lean: sw * .06, armN: 1.95, armF: 1.95, spool: [30, -305, .05 * k], spin: T * 1.5, handN: [13, -303], handF: [48, -304], footN: [-16 + 13 * k, -8 - 9 * kk, .5], footF: [10 - 13 * k, -8 + 9 * kk, .3], head: -.1 + .05 * k, look: .6, wind: 1.1, mouth: 'laugh', eyes: 'open', brow: .8, ...o.pose }, kidPal(o.amb || '#ccd2f2')); if (o.extra) o.extra(a); return r; }, { rim: o.rim || '#fff0c4', dx: o.dx ?? 0, dy: 7, ra: .9 });
}
function runPose(ph, t) { // kitaran lari; ph 0..1 = dua langkah
  const f = q => { q = ((q % 1) + 1) % 1; if (q < .38) { const u = q / .38; return [lerp(48, -46, u), 0, lerp(-.25, .55, u * u)]; } const u = (q - .38) / .62; return [lerp(-46, 48, easeIO(u, 2)), -(Math.sin(u * Math.PI) * 40 + Math.sin(u * TAU) * 14 * (u < .5 ? 1 : .3)), lerp(.9, -.25, u)]; };
  const b = Math.sin(ph * 2 * TAU + .9); return { footN: f(ph), footF: f(ph + .5), hip: [0, -84 - 6 * b], lean: .2 + .02 * b, t };
}

// ================= HAIWAN, RUMPUT, ANGIN =================
function egret(c, x, y, s, t, col, colD, dir = 1) {
  at(c, x, y, s, 0, c => { c.scale(dir, 1); const f = Math.sin(t * 7), tip = -f * 30; for (const [k, q] of [[.82, colD], [1, col]]) { c.fillStyle = q; const o = k < 1 ? 5 : 0; c.beginPath(); c.moveTo(-10 + o, -2); c.quadraticCurveTo(-12 + o, tip * .7 - 8, -26 + o * 2, tip * k - 4); c.quadraticCurveTo(-2 + o, tip * .75 - 1, 12 + o, 0); c.fill(); } ell(c, 0, 0, 18, 5.4, col); taper(c, qpts([14, -1], [24, -10], [27, -3], 8), u => 5 - u * 2, col); dot(c, 28, -4, 3.4, col); taper(c, [[30, -4], [40, -2.6]], u => 2.4 - u * 1.6, '#f0a53a'); taper(c, [[-14, 0], [-38, 3]], () => 1.8, '#5a4636'); });
}
function buffalo(c, x, y, s, t, P) {
  at(c, x, y, s, 0, c => {
    const nod = 5 * Math.sin(t * 1.3); for (const [lx, d] of [[-62, 1], [44, 1]]) taper(c, [[lx + 14, -50], [lx + 12, 0]], u => 24 - u * 6, P.d);
    taper(c, qpts([-104, -96], [-126, -70], [-118 + 8 * Math.sin(t * 2.2), -34], 10), u => 7 - u * 3, P.d);
    c.fillStyle = P.b; c.beginPath(); c.moveTo(-106, -86); c.bezierCurveTo(-100, -128, -40, -128, 0, -122); c.bezierCurveTo(40, -136, 84, -124, 94, -92); c.bezierCurveTo(98, -54, 70, -40, 40, -40); c.bezierCurveTo(0, -26, -60, -32, -84, -42); c.bezierCurveTo(-104, -52, -108, -70, -106, -86); c.fill();
    c.fillStyle = P.l; c.beginPath(); c.moveTo(-96, -98); c.bezierCurveTo(-80, -122, -40, -122, 0, -117); c.bezierCurveTo(40, -128, 74, -120, 86, -98); c.bezierCurveTo(50, -112, 20, -106, -10, -104); c.bezierCurveTo(-50, -106, -76, -102, -96, -98); c.fill();
    for (const lx of [-78, 40]) taper(c, [[lx, -58], [lx - 2, 0]], u => 27 - u * 7, P.b);
    at(c, 96, -98 + nod, 1, .25 + nod * .01, c => { ell(c, 14, 8, 34, 21, P.b, .35); ell(c, 40, 20, 15, 13, P.d, .3); taper(c, qpts([2, -10], [-20, -44], [-58, -38], 12), u => 11 - u * 8, P.h); taper(c, qpts([12, -10], [16, -46], [-14, -56], 12), u => 10 - u * 7, P.h); ell(c, -10, 4, 16, 6, P.d, .5); dot(c, 20, 3, 3.2, '#140d14'); });
  });
}
function grass(c, seed, n, x0, x1, yb, hmin, hmax, t, wind, cols, scroll = 0) {
  const r = rng(seed), span = x1 - x0; for (let i = 0; i < n; i++) { let x = r() * span, h = r.r(hmin, hmax), col = r.pick(cols), k = r(), g = r(); x = x0 + ((x - scroll) % span + span) % span; const b = wind * (.35 + .25 * n1(t * 1.6 + x * .003, 3)) + (k - .5) * .5 + .06 * Math.sin(t * 6 + k * 9); const y = yb + g * 40, p = qpts([x, y], [x + b * h * .15, y - h * .62], [x + b * h * .85, y - h * (1 - Math.abs(b) * .22)], 9); taper(c, p, u => h * .055 * (1 - u) + 1.4, col, false); if (g > .72) for (let j = 5; j <= 9; j++) { ell(c, p[j][0] + 3, p[j][1] + 5, h * .018, h * .03, cols[cols.length - 1], b); } }
}
function windLines(c, seed, n, t, a, col, ang = 0, sp = 1) {
  c.save(); c.translate(W / 2, H / 2); c.rotate(ang); for (let i = 0; i < n; i++) { const r = rng(seed + i * 17), per = r.r(1.3, 2.4) / sp, u = ((t / per + r()) % 1), cyc = Math.floor(t / per), y = (hash(i, cyc + seed) - .5) * H * .9, L = r.r(300, 560), x = lerp(-W - L, W + L, u), p = []; for (let k = 0; k <= 70; k++) { const q = k / 70; let px = x + q * L, py = y + 24 * Math.sin(q * 5 + i); if (i % 3 === 0 && q > .7) { const z = (q - .7) / .3 * TAU * .95, R = 32 * (1 - (q - .7) * 1.4); px = x + .7 * L + Math.sin(z) * R; py = y + 24 * Math.sin(3.5 + i) - R + Math.cos(z) * R; } p.push([px, py]); } c.globalAlpha = a * Math.sin(u * Math.PI); taper(c, p, q => 5 * Math.sin(q * Math.PI) + .6, col); } c.restore();
}
let GRAIN = null; function grain(c, t, a) {
  if (!GRAIN) { const r = rng(5); GRAIN = [0, 1, 2, 3].map(() => cv(540, 540, c => { const d = c.createImageData(540, 540); for (let i = 0; i < d.data.length; i += 4) { const v = 128 + (r() + r() + r() - 1.5) * 105; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } c.putImageData(d, 0, 0); })); }
  const f = Math.floor(t * 12), g = GRAIN[f % 4], ox = -Math.floor(hash(f, 1) * 540), oy = -Math.floor(hash(f, 2) * 540); c.save(); c.globalCompositeOperation = 'overlay'; c.globalAlpha = a; for (let x = ox; x < W; x += 540) for (let y = oy; y < H; y += 540) c.drawImage(g, x, y); c.restore();
}

// ================= PUNGGUK =================
const PG = { body: '#8f5f42', dark: '#64402f', light: '#c9986a', cream: '#f8e4bd', yel: '#ffc93c', org: '#f08c3c', red: '#c8322f', ink: '#1c1118', heart: '#e23a4e' };
function heart(c, x, y, r, col, rot = 0) { at(c, x, y, r / 20, rot, c => { c.fillStyle = col; c.beginPath(); c.moveTo(0, 17); c.bezierCurveTo(-30, -4, -17, -24, 0, -9); c.bezierCurveTo(17, -24, 30, -4, 0, 17); c.fill(); }); }
// (0,0) = kaki. look[x,y] -1..1, lid 0..1, pup saiz, hearts, puff, sq, wl/wr sudut kepak, open paruh, tilt, brow
function drawPungguk(c, p, amb) {
  const P = {}; for (const k in PG) P[k] = css(amb ? mulc(PG[k], amb) : PG[k]); const t = p.t || 0, pf = p.puff || 0, sq = p.sq || 0;
  c.save(); c.rotate(p.tilt || 0); c.scale(1 + pf * .26 + sq * .12, 1 + pf * .16 - sq * .12);
  c.fillStyle = P.dark; for (const x of [-16, 0, 16]) { c.beginPath(); c.ellipse(x, -8, 11, 24, x * .012, 0, TAU); c.fill(); }
  for (const s of [-1, 1]) { c.strokeStyle = P.org; c.lineWidth = 6; c.lineCap = 'round'; for (const q of [-9, 0, 9]) { c.beginPath(); c.moveTo(s * 20, -7); c.lineTo(s * 20 + q, 3); c.stroke(); } }
  const wing = s => at(c, s * 54, -88, 1, s * -(s < 0 ? (p.wl || 0) : (p.wr || 0)), c => { c.scale(s, 1); [[P.dark, 84, 36], [P.body, 70, 28], [P.light, 48, 18]].forEach(([col, l, w]) => { c.fillStyle = col; c.beginPath(); c.moveTo(-8, -10); c.bezierCurveTo(w, -8, w + 6, l * .6, 4, l); c.bezierCurveTo(-8, l * .7, -16, l * .3, -8, -10); c.fill(); }); });
  if (!p.wFront) { wing(-1); wing(1); }
  const body = new Path2D('M 0,-166 C 48,-166 66,-126 65,-84 C 66,-30 40,-2 0,-2 C -40,-2 -66,-30 -65,-84 C -66,-126 -48,-166 0,-166 Z');
  c.fillStyle = P.body; c.fill(body); c.save(); c.clip(body); if (pf > .1) { c.strokeStyle = P.dark; c.lineWidth = 3; }
  ell(c, 0, -34, 46, 44, P.light); ell(c, 0, -30, 38, 38, P.cream); c.strokeStyle = P.body; c.lineWidth = 4; c.lineCap = 'round'; c.lineJoin = 'round';
  for (let r = 0; r < 3; r++) for (let i = -2; i <= 2; i++) { const x = i * 16 + (r % 2 ? 8 : 0), y = -48 + r * 15; c.beginPath(); c.moveTo(x - 5, y); c.lineTo(x, y + 5); c.lineTo(x + 5, y); c.stroke(); } c.restore();
  if (pf > .05) for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, x = Math.cos(a) * 64, y = -84 + Math.sin(a) * 80; taper(c, [[x * .94, y * 1], [x * (1 + pf * .2), -84 + (y + 84) * (1 + pf * .17)]], u => 13 * (1 - u), P.body, false); }
  // muka
  const lk = (p.pup || 13) < 9 ? .4 : 1, lx = (p.look || [0, 0])[0] * lk, ly = (p.look || [0, 0])[1] * lk, ex = 26, ey = -106;
  for (const s of [-1, 1]) { dot(c, s * ex, ey, 34, P.light); dot(c, s * ex, ey, 29, P.cream); }
  for (const s of [-1, 1]) {
    const x = s * ex, R = 22 * (1 + pf * .22);
    if (p.happy) { c.strokeStyle = P.ink; c.lineWidth = 5.5; c.lineCap = 'round'; c.beginPath(); c.arc(x, ey + 7, 13, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); continue; }
    dot(c, x, ey, R + 3, P.dark); dot(c, x, ey, R, P.yel);
    if (p.hearts) heart(c, x, ey, 15 * p.hearts * (1 + .12 * Math.sin(t * 10)), P.heart); else { const q = p.pup || 13; dot(c, x + lx * (R - q), ey + ly * (R - q), q, P.ink); dot(c, x + lx * (R - q) + q * .36, ey + ly * (R - q) - q * .36, q * .3, '#fff'); }
    if (p.lid) { c.save(); c.beginPath(); c.arc(x, ey, R + 3.5, 0, TAU); c.clip(); c.fillStyle = P.light; c.fillRect(x - 32, ey - 32, 64, 64 * p.lid * .82); c.fillStyle = P.dark; c.fillRect(x - 32, ey - 32 + 64 * p.lid * .82, 64, 4); c.restore(); }
  }
  c.strokeStyle = P.dark; c.lineWidth = 7; c.lineCap = 'round'; const b = p.brow || 0; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 10, ey - 31 + b * 9); c.quadraticCurveTo(s * 26, ey - 41 - Math.abs(b) * 2, s * 46, ey - 32 - b * 8); c.stroke(); }
  const o = p.open || 0; if (o > .05) { c.fillStyle = '#7a1c26'; c.beginPath(); c.ellipse(0, -86 + o * 8, 9, 5 + o * 13, 0, 0, TAU); c.fill(); c.fillStyle = P.org; c.beginPath(); c.moveTo(-8, -83 + o * 16); c.quadraticCurveTo(0, -72 + o * 20, 8, -83 + o * 16); c.fill(); }
  c.fillStyle = P.org; c.beginPath(); c.moveTo(-10, -95); c.quadraticCurveTo(0, -103, 10, -95); c.quadraticCurveTo(6, -82, 0, -76); c.quadraticCurveTo(-6, -82, -10, -95); c.fill();
  // semutar batik
  const fl = Math.sin(t * 7) * 5; for (const [dx, dy, r] of [[30, 16, .3], [22, 34, .9]]) at(c, 50, -146, 1, r + fl * .02, c => { c.fillStyle = P.red; c.beginPath(); c.moveTo(0, -6); c.quadraticCurveTo(22, -14, dx + 12, -4 + fl); c.lineTo(dx + 4, 12 + fl); c.quadraticCurveTo(14, 8, 0, 6); c.fill(); });
  const sm = new Path2D('M -58,-134 C -52,-178 -20,-190 4,-186 C 36,-184 56,-166 58,-136 C 30,-152 -30,-152 -58,-134 Z'); c.fillStyle = P.red; c.fill(sm); c.save(); c.clip(sm); c.strokeStyle = P.cream; c.lineWidth = 3.4; for (let i = -7; i < 8; i++) { c.beginPath(); c.moveTo(i * 15 - 20, -130); c.lineTo(i * 15 + 20, -196); c.stroke(); c.beginPath(); c.moveTo(i * 15 + 20, -130); c.lineTo(i * 15 - 20, -196); c.stroke(); } c.strokeStyle = P.yel; c.lineWidth = 7; c.beginPath(); c.moveTo(-60, -134); c.bezierCurveTo(-30, -153, 30, -153, 60, -136); c.stroke(); c.restore(); dot(c, 50, -147, 9, P.yel);
  if (p.wFront) { wing(-1); wing(1); }
  c.restore();
}

// ================= TEKS & KAD =================
function bigWord(c, txt, x, y, size, t, o = {}) { // perkataan menghentak ikut beat
  if (t < 0) return; const e = spring(t, 2.4, 11), s = lerp(1.9, 1, clamp(e, 0, 1.3)), a = clamp(t * 14) * (o.out ? 1 - ss(o.out - .1, o.out, t) : 1); if (a <= 0) return;
  c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate((o.rot || 0) + (1 - e) * .1); c.scale(s, s); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.font = `${size}px Tajuk`; const w = c.measureText(txt).width, mx = o.max || 980; if (w > mx) c.scale(mx / w, mx / w);
  c.strokeStyle = o.edge || '#1b1030'; c.lineWidth = size * .17; c.strokeText(txt, 0, size * .05); c.strokeText(txt, 0, 0); c.fillStyle = o.col || '#fff3d6'; c.fillText(txt, 0, 0); c.restore();
}
function bubble(c, T, t0, t1, x, y, lines, tip, o = {}) { // belon dialog; tip = hujung ekor (skrin)
  if (T < t0 || T > t1) return; const e = spring(T - t0, 1.8, 10) * (1 - ss(t1 - .12, t1, T)), z = o.size || 74; c.save(); c.translate(tip[0], tip[1]); c.scale(e, e); c.translate(x - tip[0], y - tip[1]); c.font = `${z}px Tajuk`; c.textAlign = 'center'; c.textBaseline = 'middle';
  const w = Math.max(...lines.map(l => c.measureText(l).width)) / 2 + 46, h = lines.length * z * .52 + 34, tx = tip[0] - x, ty = tip[1] - y, bx = clamp(tx * .45, -w + 60, w - 60), dn = ty > 0 ? 1 : -1;
  const path = () => { c.beginPath(); c.roundRect(-w, -h, w * 2, h * 2, Math.min(h, 54)); c.fill(); c.beginPath(); c.moveTo(bx - 30, dn * (h - 8)); c.quadraticCurveTo(bx, dn * (h + 20), tx, ty); c.quadraticCurveTo(bx + 26, dn * (h + 16), bx + 34, dn * (h - 8)); c.fill(); };
  c.save(); c.translate(8, 11); c.fillStyle = 'rgba(14,8,34,.45)'; path(); c.restore(); c.fillStyle = o.bg || '#fff6e0'; path(); c.fillStyle = o.col || '#8c1c2e'; lines.forEach((l, i) => c.fillText(l, 0, (i - (lines.length - 1) / 2) * z * 1.02 + 4)); c.restore();
}
function tunnel(c, cx, cy, T, cols, n = 13) { // cincin berjalan keluar, satu langkah setiap beat
  const p = T / .625 * .5, k = Math.floor(p), f = p - k; c.fillStyle = css(cols[((n - k) % cols.length + cols.length) % cols.length]); c.fillRect(-60, -60, W + 120, H + 120);
  for (let i = n - 1; i >= 0; i--) { const r = 1750 * Math.pow((i + f) / n, 1.5); if (r <= 0) continue; c.fillStyle = css(cols[(((i - k) % cols.length) + cols.length) % cols.length]); c.beginPath(); for (let a = 0; a <= 90; a++) { const A = a / 90 * TAU, q = r * (1 + .05 * n2(Math.cos(A) * 1.8 + (i - k) * .7, Math.sin(A) * 1.8 + 3, 4)); c.lineTo(cx + Math.cos(A) * q, cy + Math.sin(A) * q); } c.fill(); }
}
function epCard(c, T, t, no, name) { // kad tajuk siri
  tunnel(c, W / 2, 760, T, ['#b3222c', '#c22f34', '#9c1a2b', '#8a1428']); const bp = Math.exp(-((T / .625) % 1) * 6);
  at(c, W / 2, 760, 5.2 * (1 + bp * .05) * lerp(.4, 1, easeOut(t * 2.5)), T * .22, c => { flower(c, 0, 0, 98, ['#8a1428', '#d8503a', '#f6c14f'], 10); flower(c, 0, 0, 62, ['#123c4e', '#1f7f8a', '#7cc8b8'], 8, .3); });
  const e = spring(t, 1.1, 5); drawWau(c, { x: W / 2, y: lerp(-500, 560, e), s: .82 * (1 + bp * .025), rot: .07 * Math.sin(T * 3), t: T, flex: .6 }); 
  bigWord(c, 'WAU BULAN', W / 2, 1130, 170, t - .12, { rot: -.03 }); c.save(); const q = spring(t - .45, 1.6, 8); if (t > .45) { c.translate(W / 2, 1290); c.scale(q, q); c.rotate(-.03); c.fillStyle = '#123c4e'; c.beginPath(); c.roundRect(-230, -52, 460, 104, 52); c.fill(); c.font = '66px Tajuk'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffd98a'; c.fillText('EPISOD ' + no, 0, 4); } c.restore();
  bigWord(c, name, W / 2, 1480, 236, t - .625, { col: '#ffd061', rot: -.03 });
}
