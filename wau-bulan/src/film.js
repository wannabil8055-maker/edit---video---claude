// EPISOD 1 — TALI PUTUS. 19 bar, 96 BPM (1 bar = 2.5s). Setiap potongan babak jatuh tepat pada ketukan muzik.
const EP = +(new URLSearchParams(location.search).get('ep') || 1), DUR = EP === 2 ? 50 : 47.5, BEAT = .625;
const SKY = {
  gold: ['#fff6d2', '#ffe9a6', '#ffd37f', '#fbb765', '#f19a63', '#dd8a78', '#b48b90', '#7f939c', '#4a8894', '#2b7585', '#1c6277'],
  dusk: ['#ffe0a0', '#ffc07a', '#fb9764', '#ea6f66', '#cf5175', '#a63f7e', '#7a377f', '#553378', '#3b2d6b', '#2a285c'],
  climb: ['#d9587a', '#a8437f', '#77397f', '#4e3377', '#352f6c', '#242c61', '#172a59', '#10244e', '#0c1d42', '#0a1838'],
  moon: ['#35719a', '#2a5f8a', '#214f7b', '#1a416d', '#153660', '#112c53', '#0e2447', '#0b1d3c', '#091833'],
};
const A = {};
function build() {
  buildWau();
  A.hillFar = hillLayer(1500, { h: 520, base: 500, amp: 360, f: .0034, seed: 3, cols: ['#c98f88', '#d59a86', '#dfa886', '#e8b585'] });
  A.hillMid = hillLayer(1700, { h: 360, base: 340, amp: 210, f: .0046, seed: 11, cols: ['#8d7a78', '#a08672', '#b3946e', '#c4a270'] });
  A.trees = treeLine(2200, { h: 220, base: 200, R: 46, seed: 5, cols: ['#4d6350', '#667a50', '#8a934f'] });
  A.treesN = treeLine(1500, { h: 220, base: 200, R: 46, seed: 5, cols: ['#0f2443', '#163354', '#1f4465'] });
  A.hillFarN = hillLayer(1500, { h: 520, base: 500, amp: 330, f: .0034, seed: 3, cols: ['#1c4167', '#1f4870', '#235078', '#285a82'] });
  A.hillMidN = hillLayer(1700, { h: 360, base: 340, amp: 200, f: .0046, seed: 11, cols: ['#12294b', '#163256', '#1a3c60', '#20476b'] });
  A.hillFarD = hillLayer(1700, { h: 520, base: 500, amp: 330, f: .0032, seed: 23, cols: ['#7c3a6e', '#8c4070', '#a04a70', '#b4566f'] });
  A.hillMidD = hillLayer(1700, { h: 420, base: 400, amp: 220, f: .0046, seed: 31, cols: ['#3f2754', '#4c2c5a', '#5b3260', '#6d3a65'] });
  A.hillFar3 = hillLayer(1500, { h: 520, base: 500, amp: 360, f: .0034, seed: 3, cols: ['#7c3a6e', '#8c4070', '#a04a70', '#b4566f'] });
  A.house = buildHouse(false); A.houseN = buildHouse(true);
  A.f1 = buildField({ yH: 1170, cx: 560, f: 1400, camH: 4, pw: 9, seed: 8, pal: FIELD.gold, zs: [95, 62, 44, 32, 24, 17.6, 12.9, 9.9, 7.6, 5.6], type: (i, j, x, r) => (i === 8 || i === 5) ? (Math.abs(x) < 5 ? 'w' : 'r') : r() < .4 ? 'w' : 'r' });
  for (const [k, p] of [['f3g', 'gold'], ['f3d', 'dusk']]) A[k] = buildField({ yH: 470, cx: 540, f: 1000, camH: 70, pw: 26, seed: 21, pal: { ...FIELD[p], hz: .8 }, aerial: true, bw: 1.6, zs: [5200, 2300, 1350, 860, 560, 390, 290, 225, 180, 148, 124, 105, 90, 78, 68, 59.5, 52, 45] });
  A.f7 = buildField({ yH: 1240, cx: 540, f: 1400, camH: 1.45, pw: 7, seed: 5, pal: FIELD.night, zs: [60, 34, 21, 14, 9.6, 6.6, 4.55, 2.6], bw: .3, sp: .34, type: (i, j, x, r) => i >= 5 ? 'w' : i === 2 ? (r() < .6 ? 'w' : 'r') : 'r' });
  A.strips = buildStrips();
  A.clouds = {}; for (const k in CLOUD) A.clouds[k] = [1, 2, 3, 4].map(s => buildCloud(s * 7 + 3, 900, CLOUD[k]));
  A.bank1 = buildBank(2300, 'dusk', 5); A.bank2 = buildBank(2700, 'night', 9);
}
function buildBank(h, k, seed) { return cv(1400, h, c => { const r = rng(seed), y0 = 330, y1 = h - 330; c.fillStyle = css(CLOUD[k][0]); c.fillRect(0, y0, 1400, y1 - y0); const put = (y, s) => { const im = A.clouds[k][Math.floor(r() * 4)]; for (let x = -300 + r() * 200; x < 1400; x += 430 * s) { const im = A.clouds[k][Math.floor(r() * 4)]; c.save(); c.translate(x, y + r.r(-40, 40)); c.scale(s, s); c.drawImage(im, 0, 0); c.restore(); } }; for (let x = -260; x < 1400; x += 330) { const im = A.clouds[k][Math.floor(r() * 4)]; c.save(); c.translate(x, h - 6 - r() * 70); c.scale(.9, -.9); c.drawImage(im, 0, 0); c.restore(); } for (let y = 0; y < y1 - 330; y += 190) put(y, r.r(.75, 1.15)); }); }
function buildStrips() { // babak 2: petak sawah bergerak dengan paralaks
  const out = [], P = FIELD.gold; const defs = [[1236, 26, .1], [1262, 36, .16], [1298, 48, .24], [1346, 66, .36], [1412, 92, .52], [1504, 130, .74]];
  defs.forEach(([y, h, par], i) => {
    const w = W + 40 + 3600 * par, r = rng(60 + i), hz = 1 - i / 6, bl = h * 1.0;
    const k = cv(w, h + bl + 8, c => {
      c.translate(0, bl); const wet = i % 2 === 0;
      if (wet) { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, css(P.water[1])); g.addColorStop(1, css(mixc(P.water[1], P.water[4], .28 + i * .1))); c.fillStyle = g; c.fillRect(0, 0, w, h + 8); for (let a = 0; a < w / 26; a++) { c.globalAlpha = .4; ell(c, r() * w, r() * h, r.r(20, 90) * (.4 + par), Math.max(1, h * .025), css(a % 3 ? P.waterL : '#b98a8c')); } c.globalAlpha = 1; c.fillStyle = mix(P.bund, P.haze, hz * .7); c.beginPath(); c.moveTo(0, h + 8); for (let x = 0; x <= w; x += 14) c.lineTo(x, h - h * .13 + 2.5 * n1(x * .03, i)); c.lineTo(w, h + 8); c.fill(); }
      else { c.fillStyle = mix(P.riceD, P.haze, hz * .6); c.fillRect(0, h * .05, w, h + 8); for (let row = 0; row < 6; row++) { const yy = h * (.12 + row * .2); for (let x = 0; x < w; x += h * .1) { const b = P.rice[Math.floor(r() * 4)], L = bl * r.r(.62, 1) * (.75 + row * .07); c.strokeStyle = mix(mixc(b, r() < .5 ? P.riceL : P.riceD, r() * .5), P.haze, hz * .62); c.lineWidth = Math.max(1, h * .024); c.lineCap = 'round'; const x0 = x + r() * h * .1, q = r.r(-.1, .42) * L; c.beginPath(); c.moveTo(x0, yy); c.quadraticCurveTo(x0 + q * .2, yy - L * .6, x0 + q, yy - L * .92); c.stroke(); } } }
    }); out.push({ k, y: y - bl, par, wet: i % 2 === 0 });
  }); return out;
}
const cloudAt = (c, im, x, y, s, a = 1, flip = 1) => { c.save(); c.globalAlpha = a; c.translate(x, y); c.scale(s * flip, s); c.drawImage(im, -im.width / 2, -im.height / 2); c.restore(); };
function sunDisc(c, x, y, r, t, cols) { glow(c, x, y, r * 5.5, cols[0], .55); for (let i = 3; i >= 0; i--) dot(c, x, y, r * (1 + i * .16 + .02 * Math.sin(t * 2 + i)), css(cols[i])); }
function shimmer(c, x, y0, y1, w, t, col, a, sp = 13) { c.fillStyle = col; for (let y = y0; y < y1; y += sp) { const k = (y - y0) / (y1 - y0), q = w * (.35 + .8 * k) * (.55 + .45 * n1(y * .13 + t * 2.4, 2)), o = 16 * n1(y * .08 + t * 1.7, 6) * (.4 + k); c.globalAlpha = a * (1 - k * .45); c.beginPath(); c.ellipse(x + o, y, Math.max(4, q), 1.6 + sp * .24 * (.5 + k * .6), 0, 0, TAU); c.fill(); } c.globalAlpha = 1; }

// ---------------- 1. KAMPUNG, TAJUK ----------------
function sc1(c, T) {
  const cam = 830 * easeIO(inv(1.9, 4.9, T), 2.6), oy = 830 - cam, sx = 800, sy = 985 + oy;
  ringSky(c, { cx: sx, cy: sy, r0: 120, r1: 1950, stops: SKY.gold, n: 17, t: T, seed: 2, wob: .055 });
  sunDisc(c, sx, sy, 88, T, ['#fffbe6', '#fff0bd', '#ffe39a', '#ffd883']);
  const G = A.clouds.gold; cloudAt(c, G[0], 190 + T * 9, 860 + oy * .86, .5, .95); cloudAt(c, G[1], 940 - T * 7, 700 + oy * .82, .42, .95, -1); cloudAt(c, G[2], 900 + T * 12, 60 + oy * .62, .74, .9); cloudAt(c, G[3], 60 + T * 14, -130 + oy * .6, .62, .9, -1);
  title(c, T, -cam * 1.12);
  c.drawImage(A.hillFar, -190 - T * 2, 1190 - 520 + oy); c.drawImage(A.hillMid, -330 - T * 4, 1184 - 350 + oy); c.drawImage(A.trees, -300 - T * 5, 1182 - 206 + oy);
  c.drawImage(A.f1.k, 0, oy);
  c.save(); c.translate(0, oy); c.clip(A.f1.water); shimmer(c, sx, 1176, 1900, 95, T, '#fff3c8', .85); c.restore();
  // pulau kecil dengan rumah dan pokok kelapa
  c.save(); c.translate(0, oy); c.fillStyle = '#6f8a3e'; c.beginPath(); c.moveTo(-40, 1420); for (let x = -40; x <= 560; x += 20) c.lineTo(x, 1384 + 10 * n1(x * .02, 4) + Math.pow(Math.max(0, x - 380) / 180, 2) * 40); c.lineTo(560, 1428); c.quadraticCurveTo(260, 1452, -40, 1440); c.fill(); c.fillStyle = '#93a64a'; c.beginPath(); c.moveTo(-40, 1398); for (let x = -40; x <= 470; x += 20) c.lineTo(x, 1386 + 9 * n1(x * .02, 4) + Math.pow(Math.max(0, x - 380) / 180, 2) * 40); c.quadraticCurveTo(230, 1410, -40, 1412); c.fill();
  palm(c, 40, 1400, 560, .06, T, PALM.gold, 3); palm(c, 450, 1398, 640, .05, T, PALM.gold, 7); c.drawImage(A.house, 72, 1108, 520 * .74, 420 * .74); palm(c, 508, 1412, 400, .14, T, PALM.gold, 12);
  grass(c, 9, 60, -30, 540, 1408, 16, 40, T, .3, ['#5f7d3a', '#7f9a42', '#a9b04e']); c.restore();
  // bangau
  for (let i = 0; i < 7; i++) { const s = [0, 1, -1, 2, -2, 3, 4][i]; egret(c, 1230 - (T - .3) * 235 + Math.abs(s) * 74, 1330 + oy * .8 - 470 + s * 34 + 12 * Math.sin(T * 1.3 + i), .82, T + i * .23, '#fffaf0', '#e2b9a0', -1); }
  // budak berlari di batas
  const k = T - 2.75; if (k > 0) {
    const x = -160 + k * 345, y = 1604 + oy, ph = T / BEAT, p = { x: x - 175, y: y - 250 + 22 * Math.sin(T * 5), s: .235, rot: -.28 + .16 * Math.sin(T * 4.1), yaw: .9, pitch: .9, t: T, wind: 2.7, flex: .7, tl: 1.2 };
    const h = lit(c, a => { a.translate(x, y); a.scale(.52, .52); return drawKid(a, { ...runPose(ph, T), handN: [-42, -205], handF: [40 + 10 * Math.sin(ph * TAU), -120], head: -.1, wind: 1, mouth: 'laugh' }, kidPal('#fff0dc')); }, { rim: '#fff0b8', dx: -3, dy: 2, ra: .8 });
    drawString(c, [x + h.hN[0] * .52, y + h.hN[1] * .52], wauPt(p, 0, 0), 14, 2, 'rgba(255,250,230,.9)'); drawWau(c, p);
  }
  c.save(); c.translate(0, oy); grass(c, 3, 90, -40, W + 40, 1930, 130, 300, T, .42, ['#2f5a38', '#416f3c', '#57823f', '#c9b45a']); c.restore();
}
function title(c, T, oy) {
  if (T > 4.75) return; const rows = [['WAU', 560, 292], ['BULAN', 812, 292]]; let n = 0;
  c.save(); c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  for (const [w, y, s] of rows) {
    c.font = `${s}px Tajuk`; const tw = c.measureText(w).width; let x = (W - tw) / 2;
    for (let i = 0; i < w.length; i++) {
      const ch = w[i], cw = c.measureText(ch).width, adv = c.measureText(w.slice(0, i + 1)).width - c.measureText(w.slice(0, i)).width, t = T - .25 - n * .085, e = spring(t, 1.05, 4.6), fl = Math.sin(T * 2.6 - n * .7) * 7;
      if (t > 0) { c.save(); c.globalAlpha = clamp(t * 6); c.translate(x + cw / 2, y + oy + (1 - e) * 190 + fl); c.rotate((1 - e) * .5 * (i % 2 ? 1 : -1) + .025 * Math.sin(T * 2.6 - n * .7 + 1)); c.fillStyle = '#0f4a5c'; c.fillText(ch, -cw / 2 + 7, 9); c.fillStyle = '#fff3d6'; c.fillText(ch, -cw / 2, 0); c.restore(); }
      x += adv; n++;
    }
  }
  const j = ss(1.15, 1.7, T); if (j > 0) { c.globalAlpha = j; c.textAlign = 'center'; c.direction = 'rtl'; c.font = '104px Jawi'; c.fillStyle = '#ffd27a'; c.fillText('واو بولن', W / 2, 966 + oy + (1 - j) * 30); }
  c.restore();
}

// ---------------- 2. BERLARI ----------------
function sc2(c, T) {
  const u = T - 5, X = u * 560, lift = easeIO(inv(1.1, 4.3, u), 1.8), oy = 70 * easeIO(inv(1.6, 5, u), 2);
  c.save(); c.translate(0, oy); const z = 1.03; c.translate(W / 2, H / 2); c.scale(z, z); c.translate(-W / 2, -H / 2);
  ringSky(c, { cx: 830, cy: 1040, r0: 130, r1: 1800, stops: SKY.gold, n: 17, t: T, seed: 2, wob: .06 }); sunDisc(c, 830, 1040, 84, T, ['#fffbe6', '#fff0bd', '#ffe39a', '#ffd883']);
  const G = A.clouds.gold; cloudAt(c, G[1], 260 - u * 26, 300, .78, .92); cloudAt(c, G[3], 960 - u * 34, 560, .52, .95, -1); cloudAt(c, G[2], 90 - u * 20, 820, .44, .95); cloudAt(c, G[0], 1240 - u * 40, 150, .8, .9);
  c.drawImage(A.hillFar, -60 - X * .035, 1256 - 520); c.drawImage(A.hillMid, -40 - X * .06, 1254 - 350);
  c.drawImage(A.trees, -20 - X * .09, 1252 - 205);
  c.save(); c.translate(1210 - X * .22, 0); palm(c, -120, 1262, 420, -.08, T, PALM.gold, 7, 1.6); c.drawImage(A.house, -90, 1262 - 262, 520 * .62, 420 * .62); palm(c, 250, 1262, 500, .1, T, PALM.gold, 3, 1.6); c.restore();
  c.save(); c.translate(120 - X * .2, 0); palm(c, 0, 1262, 360, .1, T, PALM.gold, 12, 1.6); palm(c, 60, 1264, 440, -.06, T, PALM.gold, 14, 1.6); c.restore();
  A.strips.forEach((s, i) => { const x = -20 - X * s.par, sh = s.wet ? 0 : .05 + .05 * Math.sin(T * 2.2 + i); c.save(); c.transform(1, 0, -sh, 1, sh * (s.y + s.k.height), 0); c.drawImage(s.k, x, s.y); c.restore(); if (s.wet) shimmer(c, 830, s.y + s.k.height * .52, s.y + s.k.height * .86, 60 + i * 14, T, '#fff6d2', .8, 7 + i * 1.6); if (i === 3) { buffalo(c, 1330 - X * .5, 1424, 1.0, T, { b: '#6b5560', d: '#4c3b49', l: '#a27a6a', h: '#e8cf9c' }); at(c, 1322 - X * .5, 1298, .9, 0, c => { ell(c, 0, -20, 15, 8, '#fffaf0', -.4); taper(c, qpts([12, -24], [22, -34], [16, -46], 8), u => 5 - u, '#fffaf0'); dot(c, 17, -48, 4.4, '#fffaf0'); taper(c, [[20, -48], [31, -45]], u => 2.6 - u * 1.8, '#f0a53a'); taper(c, [[-2, -14], [-2, 0]], () => 1.8, '#5a4636'); }); } });
  // batas tempat berlari
  { const g = c.createLinearGradient(0, 1700, 0, 1960); g.addColorStop(0, '#b98a80'); g.addColorStop(.5, '#6f8790'); g.addColorStop(1, '#3a7280'); c.fillStyle = g; c.fillRect(-20, 1690, W + 40, 340); for (let i = 0; i < 26; i++) { const sp = 1700, x = ((hash(i, 31) * sp - X * 1.25) % sp + sp) % sp - 300, y = 1745 + hash(i, 32) * 190; c.globalAlpha = .42; ell(c, x, y, 60 + 130 * hash(i, 33), 2.4 + (y - 1745) * .018, i % 3 ? '#ffe2b0' : '#2f5f70'); } c.globalAlpha = 1; } c.fillStyle = '#5b4a30'; c.beginPath(); c.moveTo(-20, 1660); c.lineTo(W + 20, 1660); for (let x = W + 20; x >= -20; x -= 12) c.lineTo(x, 1732 + 7 * n1((x + X) * .024, 12)); c.fill(); c.fillStyle = '#8b7b3e'; c.beginPath(); c.moveTo(-20, 1690); for (let x = -20; x <= W + 20; x += 12) c.lineTo(x, 1630 + 5 * n1((x + X) * .02, 8)); for (let x = W + 20; x >= -20; x -= 12) c.lineTo(x, 1684 + 9 * n1((x + X) * .017, 4)); c.fill(); c.fillStyle = '#c2a850'; c.beginPath(); c.moveTo(-20, 1650); for (let x = -20; x <= W + 20; x += 12) c.lineTo(x, 1630 + 5 * n1((x + X) * .02, 8)); for (let x = W + 20; x >= -20; x -= 12) c.lineTo(x, 1647 + 4 * n1((x + X) * .03, 9)); c.fill();
  grass(c, 21, 130, -60, W + 60, 1636, 24, 74, T, .4, ['#5f7f38', '#7d9740', '#a3a94a'], X);
  windLines(c, 40, 7, u + 3, .55 * ss(0, .6, u), '#fff7dc', -.05, 1.3);
  // wau naik
  const kx = lerp(262, 405, lift) + 40 * Math.sin(u * 2.2), ky = lerp(1290, 500, lift) + 34 * Math.sin(u * 3.4) * (1 - lift * .4) - 90 * Math.exp(-Math.pow((u - .85) / .22, 2)) + 60 * Math.exp(-Math.pow((u - 1.5) / .25, 2));
  const w = { x: kx, y: ky, s: lerp(.52, .6, lift), rot: lerp(-.55, -.14, lift) + .16 * Math.sin(u * 4.4) * (1 - lift * .55), yaw: .94 + .05 * Math.sin(u * 3), pitch: .88 + .07 * Math.sin(u * 4), t: T, wind: lerp(2.75, 2.25, lift), flex: .8, tl: 1.1, tint: '#ffd9a0', tintA: .16 };
  const kxx = lerp(690, 660, ss(0, 5, u)), ph = T / BEAT, up = ss(3.1, 3.7, u), hp = runPose(ph, T);
  const air = hp.footN[1] < -6 && hp.footF[1] < -6 ? 1 : 0; ell(c, kxx - 6, 1650, 92 - air * 14, 11, 'rgba(60,45,30,.34)');
  const pose = { ...hp, handN: [lerp(-46, -30, lift), lerp(-196, -240, lift)], handF: [lerp(46 + 16 * Math.sin(ph * TAU), 44, up), lerp(-122 + 10 * Math.cos(ph * TAU), -236 + 8 * Math.sin(T * 14), up)], openF: up > .5 ? -1.2 : 0, head: lerp(-.12, -.32, lift), look: lift * .7, wind: 1.1, mouth: 'laugh', eyes: up > .6 ? 'happy' : 'open', brow: .6, blink: Math.max(0, 1 - Math.abs((u % 2.3) - 1.1) * 14) };
  const S = 1.95, pal = kidPal('#fff2df'), hh = lit(c, a => { a.translate(kxx, 1646); a.scale(S, S); return drawKid(a, pose, pal); }, { rim: '#fff1c0', dx: -8, dy: 5, ra: .85 });
  const hn = [kxx + hh.hN[0] * S, 1646 + hh.hN[1] * S]; drawString(c, hn, wauPt(w, 0, 0), lerp(40, 12, lift), 3.4, 'rgba(255,250,232,.95)'); drawWau(c, w);
  // percikan debu setiap tapak kaki
  for (let j = 0; j < 4; j++) { const st = Math.floor(ph * 2 + .15) - j, q = (ph * 2 + .15 - st) * BEAT / 2; if (st * BEAT / 2 < 5) continue; for (let i = 0; i < 6; i++) { const a = Math.PI + .3 + hash(st, i) * 1.1, d = 120 * easeOut(q * 1.7) * (.4 + hash(st, i + 9)); c.globalAlpha = Math.max(0, .55 - q * .8); dot(c, kxx + 60 - q * 560 + Math.cos(a) * d * .5, 1642 + Math.sin(a) * d * .5, 5 + 12 * q * hash(i, st), '#e9d29a'); } } c.globalAlpha = 1;
  c.restore();
  c.save(); c.translate(0, oy * 1.6); grass(c, 33, 96, -260, W + 260, 1956, 150, 370, T, .55, ['#24502f', '#325f34', '#467439', '#b9a64e'], X * 2.1); c.restore();
}

// ---------------- 3. DI ANGKASA ----------------
function sc3(c, T) {
  const u = T - 10, d = ss(.3, 3.8, u), st = SKY.gold.map((g, i) => mixc(g, SKY.dusk[Math.min(9, i)], d));
  const tug = Math.exp(-Math.pow((u - 2.62) / .16, 2)) + Math.exp(-Math.pow((u - 3.25) / .15, 2)), bob = 14 * Math.sin(u * 1.7);
  c.save(); c.translate(W / 2, H / 2); c.rotate(.035 * Math.sin(u * .9 + .4) - .02); c.scale(1.1 + u * .012, 1.1 + u * .012); c.translate(-W / 2, -H / 2 + bob);
  ringSky(c, { cx: 760, cy: 452, r0: 90, r1: 1150, stops: st, n: 15, t: T, seed: 2, wob: .05 }); const sy = 400 + d * 60; sunDisc(c, 760, sy, 58, T, ['#fffbe6', mixc('#fff0bd', '#ffd9a0', d), mixc('#ffe39a', '#ffb27c', d), mixc('#ffd883', '#f98c66', d)]);
  c.save(); c.translate(0, 474 - 232); c.globalAlpha = 1; c.drawImage(A.hillFar, -120 - u * 4, 0, 1500, 240); c.globalAlpha = d; c.drawImage(A.hillFar3, -120 - u * 4, 0, 1500, 240); c.globalAlpha = 1; c.restore();
  c.save(); const dr = u * 13; c.beginPath(); c.rect(-100, 468, W + 200, H); c.clip(); c.translate(540, 470); c.scale(1 + u * .014, 1 + u * .014); c.translate(-540 - dr, -470);
  c.drawImage(A.f3g.k, 0, 0); if (d > 0) { c.globalAlpha = d; c.drawImage(A.f3d.k, 0, 0); c.globalAlpha = 1; } c.fillStyle = mix('#e9b87a', '#a4587a', d); c.fillRect(-200, 470, 201, H); c.fillRect(W - 1, 470, 400, H);
  c.save(); c.clip(A.f3g.water); shimmer(c, 760, 474, 1500, 80, T, mix('#fff3c8', '#ffcf9a', d), .9, 10); c.restore(); c.restore();
  for (let i = 0; i < 5; i++) { const s = [0, 1, -1, 2, -2][i]; egret(c, 170 + u * 95 - Math.abs(s) * 38, 1190 - u * 26 + s * 26, .42, T + i * .2, mix('#fffaf0', '#f3c9cf', d), mix('#e2b9a0', '#a8658a', d), 1); }
  const kx = 640, ky = 1660, w = { x: 520 + 62 * Math.sin(u * 1.5) + tug * 34, y: 860 + 46 * Math.sin(u * 2.05 + 1) - tug * 74 - u * 9, s: .9, rot: .13 * Math.sin(u * 1.5 + .9) + tug * .1 - .04, yaw: .95 + .05 * Math.sin(u * 1.9), pitch: .9 + .08 * Math.sin(u * 2.3), skew: .03 * Math.sin(u * 1.9), t: T, wind: 1.5 + .22 * Math.sin(u * 1.8), flex: .85 + tug * .5, flut: 1 + tug * 2, tl: 1, tint: mixc('#ffe2ae', '#c86a92', d), tintA: .12 + d * .32 };
  const G = A.clouds; const cl = (i, x, y, s, a, f = 1) => { if (d < 1) cloudAt(c, G.gold[i], x, y, s, 1, f); if (d > 0) cloudAt(c, G.dusk[i], x, y, s, d, f); };
  cl(0, 130 - u * 24, 640, .34, .9); cl(3, 1010 - u * 30, 720, .46, .9, -1);
  // budak kecil nun jauh di bawah
  ell(c, kx, ky + 1, 11, 3, 'rgba(40,20,40,.4)'); c.fillStyle = mix('#fbf2e0', '#d9a9b0', d); c.fillRect(kx - 4, ky - 17, 8, 10); c.fillStyle = mix('#2b4c8c', '#33316b', d); c.fillRect(kx - 4, ky - 8, 8, 8); dot(c, kx, ky - 21, 5.5, '#2d1f26');
  const b = wauPt(w, 0, 20); drawString(c, [kx + 3, ky - 14], b, 34 * (1 - tug), 2.6, 'rgba(255,246,226,.9)', tug * 5, T);
  drawWau(c, w); cl(2, 1230 - u * 110, 1500 + u * 60, .72, 1); cl(1, 60 - u * 60, 1790 + u * 30, 1.05, 1, -1); c.restore();
  windLines(c, 90, 6, u + 5, .5, '#fff2df', .1, 1.1);
}

// ---------------- 4. TALI PUTUS ----------------
function sc4(c, T) {
  const u = T - 13.75, SN = 3.75, q = u - SN, snap = q > 0, ten = ss(0, SN, u), z = 1 + .05 * easeIO(inv(0, SN, u), 1.6) + (snap ? .02 * Math.exp(-q * 3) : 0), tilt = 1500 * easeIn(inv(5.45, 6.3, u), 2.6) + 150 * easeIO(inv(4.25, 5.55, u), 2);
  const shk = snap ? 20 * Math.exp(-q * 9) : 1.6 * ten * ten; c.save(); c.translate(W / 2 + shk * n1(T * 31, 1), H * .62 + shk * n1(T * 29, 2)); c.scale(z, z); c.translate(-W / 2, -H * .62); const oy = tilt;
  ringSky(c, { cx: 210, cy: 1560 + oy * .8, r0: 130, r1: 1900 + oy, stops: SKY.dusk, n: 17, t: T * 1.6, seed: 6, wob: .07 }); glow(c, 210, 1560 + oy * .8, 700, '#ffc98a', .5);
  stars(c, T, .35 * ten, oy * .5 - 300);
  const D = A.clouds.dusk; cloudAt(c, D[0], 200 + u * 40, 380 + oy * .85, .62, .95); cloudAt(c, D[2], 1010 + u * 34, 690 + oy * .85, .54, .95, -1); cloudAt(c, D[1], 40 + u * 58, 830 + oy * .9, .7, .95); cloudAt(c, D[3], 700 + u * 50, 90 + oy * .8, .7, .9);
  c.save(); c.translate(0, oy); c.fillStyle = '#b4566f'; c.fillRect(-20, 1712, W + 40, 200); c.drawImage(A.hillFarD, -200, 1805 - 505); c.drawImage(A.hillMidD, -60, 1790 - 400); c.fillStyle = '#6d3a65'; c.fillRect(-20, 1780, W + 40, 1200);
  palm(c, 980, 2010, 890, .1 + ten * .02, T, PALM.dusk, 3, 2.6 + ten * 2); palm(c, 60, 2010, 750, -.02, T, PALM.dusk, 7, 2.6 + ten * 2); c.restore();
  windLines(c, 140, 8, u * 1.3 + 4, .55 * (snap ? .5 : .5 + ten * .5), '#ffe4d6', -.22, 1.3 + ten);
  // wau di langit
  const esc = easeIO(inv(0, 2.4, q), 1.7), jit = ten * (snap ? 0 : 1);
  const w = { x: lerp(810, 560, esc) + 26 * Math.sin(u * 2.7) + 10 * jit * n1(T * 9, 4) + (snap ? 110 * Math.sin(q * 3.2) * esc : 0), y: lerp(400, 250, esc) - (snap ? 720 * easeIn(inv(.5, 2.1, q), 2) : 0) + 20 * Math.sin(u * 3.3) + 12 * jit * n1(T * 11, 5) + oy * .55, s: lerp(.27, .2, esc), rot: .22 + .1 * Math.sin(u * 3.6) + .12 * jit * n1(T * 8, 6) + (snap ? TAU * 1.0 * easeOut(q / 2.2, 1.6) : 0), yaw: .95, pitch: .92, t: T * 1.3, flex: 1 + ten * .5, flut: 1.5 + ten * 2, wind: 2.1, tl: 1.2, tint: '#d9708f', tintA: .3 };
  // budak
  const S = 3.55, gx = 415, gy = 1985 + oy, rec = snap ? Math.exp(-q * 3.2) * Math.cos(q * 6) : 0, reach = snap ? easeIO(inv(.42, .95, q), 2.4) : 0, pull = snap ? 0 : .10 * ten + .03 * Math.sin(T * 21) * ten;
  const sp = [lerp(56, 62, ten) + 2 * n1(T * 14, 7) * jit - rec * 20 - reach * 22, -124 - 12 * ten + 2 * n1(T * 15, 8) * jit + reach * 26 + rec * 12, -.5 + reach * .35];
  const pose = { t: T, hip: [-2 - pull * 30 - rec * 14, -92], lean: -.06 - pull - rec * .22 + reach * .15, footN: [-24, 0], footF: [26, 0], spool: sp, spin: snap ? q * 5 * Math.exp(-q * 2) : u * .7, handN: [sp[0] - 20 + reach * 14, sp[1] + 6], dirN: -1, handF: [lerp(sp[0] + 20, 112, reach), lerp(sp[1] + 2, -232 + 5 * Math.sin(T * 5), reach)], openF: reach > .25 ? -.8 : 0, armF: 1 + .42 * reach, dirF: lerp(-1, 1, 0), head: -.16 - .1 * reach - rec * .12 - pull * .5, look: .75 + .25 * reach, wind: 1.1 + ten * .5, eyes: snap ? 'wide' : 'open', mouth: snap ? 'o' : ten > .55 ? 'flat' : 'smile', brow: snap ? .9 - 1.5 * ss(.9, 1.5, q) : ten > .55 ? -.5 : .4, blink: Math.max(0, 1 - Math.abs(u - 1.3) * 13) };
  const pal = kidPal(mixc('#ffd9cf', '#e8b6c4', ten)); lit(c, a => { a.translate(gx, gy); a.scale(S, S); return drawKid(a, pose, pal); }, { rim: '#ffc08a', dx: 12, dy: 3, ra: .85 });
  const s0 = [gx + sp[0] * S, gy + (sp[1] - 10) * S], s1 = wauPt(w, 0, 0), col = 'rgba(255,240,214,.95)';
  if (!snap) drawString(c, s0, s1, 26 * (1 - ten), 3.6, col, 1 + 8 * ten * ten, T);
  else {
    const f = .52, w0 = [810, 400], bp = [lerp(s0[0], w0[0], f), lerp(s0[1], w0[1], f)], e = [bp[0] - 190 * easeOut(q * 1.1) + 120 * q, bp[1] - 120 * Math.sin(Math.min(1, q * 1.6) * Math.PI) + 620 * q * q + oy * .2]; const p = []; for (let i = 0; i <= 50; i++) { const k = i / 50, am = 74 * Math.exp(-q * .7) * Math.sin(k * Math.PI * .95) * ss(0, .25, q); p.push([lerp(s0[0], e[0], k) + am * Math.sin(k * 9 - q * 11) + 90 * k * (1 - k) * q, lerp(s0[1], e[1], k) + am * .7 * Math.cos(k * 8 - q * 9)]); } taper(c, p, () => 3.6, col);
    const L = 620, r = []; for (let i = 0; i <= 44; i++) { const k = i / 44, am = 46 * k * (.6 + .8 * Math.exp(-q)); r.push([s1[0] - k * L * .22 * (1 + q * .2) + am * Math.sin(k * 7 - q * 9), s1[1] + k * L * (.72 + .1 * Math.sin(q * 3)) + am * .6 * Math.cos(k * 9 - q * 7)]); } taper(c, r, k => 3 - k * 1.2, col);
    if (q < .5) { const a = 1 - q / .5; for (let i = 0; i < 11; i++) { const g = i / 11 * TAU + .2, r0 = 30 + 260 * easeOut(q * 3), r1 = r0 + 90 * a; c.globalAlpha = a; taper(c, [[bp[0] + Math.cos(g) * r0, bp[1] + Math.sin(g) * r0], [bp[0] + Math.cos(g) * r1, bp[1] + Math.sin(g) * r1]], k => 9 * (1 - k) * a + 1, '#fff4d8'); } c.globalAlpha = 1; }
  }
  drawWau(c, w);
  for (let i = 0; i < 16; i++) { const v = ((u * (.42 + hash(i, 3) * .4) + hash(i, 4)) % 1), x = lerp(-80, W + 80, v), y = lerp(1700, 500, hash(i, 5)) - v * 280 + 50 * Math.sin(u * 5 + i) + oy; leaf(c, x, y, u * 7 + i, 25, 7, i % 2 ? '#c98a5c' : '#8a4a62'); }
  c.restore();
}

// ---------------- 5–7. NAIK, MENJADI BULAN, PULANG (satu syot tanpa potongan) ----------------
const MOON0 = { x: 540, y: 850, s: .86 }, MOON1 = { x: 560, y: 560, s: .62 };
function moonRings(c, x, y, k, a, t) { for (let i = 5; i >= 1; i--) { const r = 150 + i * i * 21 + i * 60; c.globalAlpha = a * .085; c.fillStyle = '#bfe0ff'; c.beginPath(); for (let j = 0; j <= 70; j++) { const A = j / 70 * TAU, q = r * k * (1 + .03 * n2(Math.cos(A) * 2 + i, Math.sin(A) * 2 + t * .25, 4)); c.lineTo(x + Math.cos(A) * q, y + Math.sin(A) * q); } c.fill(); } c.globalAlpha = 1; }
function sc5(c, T) {
  const u = T - 20, sp = 1 - easeOut(u / 7.2, 2.4), climb = easeOut(u / 7.2, 2.3), night = ss(3.6, 4.6, u), tr = easeIO(inv(11.4, 14.3, u), 2.4);
  waveSky(c, SKY.climb, climb * .72, climb * .72 + .28, T);
  const L = ss(7.4, 9.4, u), dis = inv(8.1, 10.9, u), reveal = ss(9.6, 11.6, u), sway = u > 17.5 ? Math.sin((u - 17.5) * 2.513) * Math.exp(-(u - 17.5) * .14) : 0;
  const M = { x: lerp(MOON0.x, MOON1.x, tr) + sway * 34, y: lerp(MOON0.y, MOON1.y, tr) + Math.abs(sway) * 9, s: lerp(MOON0.s, MOON1.s, tr) }, mc = [M.x, M.y + 250 * M.s];
  if (L > 0) { A.sky2 = A.sky2 || cv(W, H); ringSky(A.sky2.getContext('2d'), { cx: mc[0], cy: mc[1], r0: 210, r1: 1500, stops: SKY.moon, n: 15, t: T, seed: 8, wob: .05 }); c.globalAlpha = L; c.drawImage(A.sky2, 0, 0); c.globalAlpha = 1; }
  stars(c, T, ss(2.6, 5.4, u), climb * 700 - 700 - tr * 130, 1);
  if (L > 0) { moonRings(c, mc[0], mc[1], lerp(.3, 1, easeOut(L, 2)) * lerp(1, .8, tr), L, T); glow(c, mc[0], mc[1], 640 * M.s / .86, '#ffeec2', .5 * L); }
  // awan melalui
  const R = 6400 * climb, lay = [[650, .8, .7, 930, 'dusk'], [1000, .55, .55, 540, 'dusk'], [1500, .9, .8, 120, 'late'], [2050, .6, .6, 860, 'late'], [2500, 1.0, .85, 300, 'late'], [3100, .7, .66, 980, 'late'], [3500, .9, .8, 90, 'late']];
  const put = (y, d, s, x, k, i) => { const Y = 960 - (y - R * .72) * d * 1.25 - 700 * d; if (Y > -400 && Y < H + 400) cloudAt(c, A.clouds[k][i % 4], x + Math.sin(i) * 30 * u * .3, Y, s, 1, i % 2 ? -1 : 1); };
  const low = u < 4.2; if (low) lay.forEach((l, i) => put(...l, i));
  if (sp > .15) for (let i = 0; i < 26; i++) { const v = (u * (1.4 + hash(i, 1)) * (.4 + sp) + hash(i, 2)) % 1, x = hash(i, Math.floor(u * 1.4 + hash(i, 2)) + 3) * W, y = lerp(-500, H + 100, v), l = 420 * sp; c.globalAlpha = .4 * sp * Math.sin(v * Math.PI); taper(c, [[x, y], [x, y + l]], k => 5 * Math.sin(k * Math.PI) + .5, '#ffe9e2'); } c.globalAlpha = 1;
  if (u > .9 && u < 3.8) for (let i = 0; i < 5; i++) { const s = [0, 1, -1, 2, -2][i], v = (u - .9) / 2.9; egret(c, lerp(-140, 1240, v) - Math.abs(s) * 78, lerp(520, 1500, v * v) + s * 46, .95, T + i * .21, '#f6d3dc', '#a5678f', 1); }
  // bank awan: menutup skrin, kemudian menjadi lautan awan
  const b2 = u < 4.15 ? lerp(-2900, -560, easeIn(inv(3.0, 4.15, u), 1.6)) : lerp(-560, 1370, easeOut(inv(4.15, 6.6, u), 2.6)), sea = b2 + tr * 900;
  const drawBank = () => { if (u > 3.0 && sea < H) { c.save(); if (tr > 0) c.globalAlpha = 1 - ss(.55, 1, tr); c.drawImage(A.bank2, -160 + 24 * Math.sin(T * .22), sea); c.restore(); if (L > 0 && tr < 1) { c.globalAlpha = (1 - tr) * .8 * L; glow(c, mc[0], sea + 260, 620, '#9cc4ee', .32); c.globalAlpha = 1; } } };
  // wau
  const ent = easeOut(inv(-.28, 1.5, u), 3), calm = ss(4, 7, u), idle = 1 - L * .8;
  const w = { x: u < 8 ? lerp(540 + 150 * Math.sin(u * 1.35 - .5) * (1 - calm), 540 + 18 * Math.sin(u * 1.1), calm) : lerp(540 + 18 * Math.sin(u * 1.1) * idle, M.x, ss(8, 9.5, u)), y: lerp(2350, 850, ent) + 40 * Math.sin(u * 1.9) * (1 - calm) + 14 * Math.sin(u * 1.4) * (1 - ss(7.5, 9.5, u)) * calm + (M.y - 850), s: M.s, rot: -TAU * 1.0 * (1 - easeOut(inv(0, 2.6, u), 2.2)) + .2 * Math.sin(u * 1.9) * (1 - calm) + sway * .15, yaw: 1 - .1 * (1 - calm) * (.5 + .5 * Math.sin(u * 2.6)), pitch: 1 - .14 * (1 - calm) * (.5 + .5 * Math.sin(u * 3.1)), t: T, flex: lerp(1.1, 0, ss(4, 8, u)), flut: lerp(2.2, 0, ss(3, 8, u)), tl: lerp(1.45, 1, calm) * (1 - .6 * ss(.0, .5, dis)), tint: mixc('#c86a92', '#6f92d6', night), tintA: lerp(.3, .42, night) * (1 - L * .4) };
  w.wind = Math.PI / 2 - w.rot; w.kite = 1; w.moon = 1; w.lit = L; w.dis = dis;
  if (u < 11.2) { const a = 1 - ss(7.6, 9, u); if (a > 0) { const s1 = wauPt(w, 0, 20), p = []; for (let i = 0; i <= 40; i++) { const k = i / 40, am = 70 * k * (1 - calm * .5); p.push([s1[0] + am * Math.sin(k * 7 - u * 5) + 40 * k * Math.sin(u), s1[1] + k * 820]); } c.globalAlpha = a; taper(c, p, k => 3.2 - k * 2, '#fff0d8'); c.globalAlpha = 1; } }
  if (dis >= .82) w.kite = 0; drawWau(c, w);
  // serpihan kertas -> bintang buruj
  if (dis > 0 && dis < 1) { c.save(); for (const d of WAU.dust) { const st = dustStart(d), k = clamp((dis - st) / .44); if (k <= 0 || k >= 1) continue; const S = WAU.stars[d.k % WAU.stars.length], e = easeIO(k, 2.4), sw = Math.sin(k * Math.PI), a = d.v * TAU + k * 5, lx = lerp(d.x, S[0], e) + Math.cos(a) * sw * 92, ly = lerp(d.y, S[1], e) + Math.sin(a) * sw * 70 - sw * 60, [x, y] = wauPt(w, lx, ly); c.globalAlpha = Math.min(1, (1 - k) * 4); dot(c, x, y, lerp(5.2, 2.2, e) * (.6 + d.u * .8) * w.s / .7, mix(d.c, '#ffeebb', ss(.0, .45, k))); } c.restore(); }
  if (reveal > 0) { // buruj wau
    c.save(); WAU.lines.forEach(([a, b], i) => { const k = ss(0, 1, clamp(reveal * 2.2 - i / WAU.lines.length * 1.2)); if (k <= 0) return; const p = wauPt(w, ...WAU.stars[a]), q = wauPt(w, ...WAU.stars[b]); c.globalAlpha = .5; c.strokeStyle = '#bfe0ff'; c.lineWidth = 2; c.beginPath(); c.moveTo(...p); c.lineTo(lerp(p[0], q[0], k), lerp(p[1], q[1], k)); c.stroke(); });
    WAU.stars.forEach((s, i) => { const k = backOut(clamp(reveal * 1.8 - i / WAU.stars.length * .8), 3), p = wauPt(w, s[0], s[1]), tw = .75 + .25 * Math.sin(T * 3 + i * 2) + Math.max(0, sway) * .4; c.globalAlpha = clamp(k); glow(c, p[0], p[1], 34 * s[2] * k, '#cfe6ff', .55); sparkle(c, p[0], p[1], 21 * s[2] * k * tw, '#fff8e2'); dot(c, p[0], p[1], 4.4 * s[2] * k, '#ffffff'); }); c.restore();
  }
  // awan depan
  if (low) for (const l of [[850, 1.5, 1.2, -60, 'dusk', 1], [1750, 1.7, 1.35, 1050, 'late', 2], [2900, 1.6, 1.3, -20, 'late', 3]]) put(...l);
  drawBank(); if (tr > 0) sc7(c, T, u, tr, M, mc, w, sway);
  if (u < .5) { c.drawImage(A.bank1, -160, lerp(-190, 2100, easeOut(u / .5, 1.3))); }
}
function sc7(c, T, u, tr, M, mc, w, sway) {
  const oy = 1000 * (1 - tr), yH = 1240, li = ss(14.2, 15.4, u), g = 1682 + oy; c.save();
  c.drawImage(A.hillFarN, -190, yH + 20 - 520 + oy * .8); c.drawImage(A.hillMidN, -330, yH + 14 - 350 + oy * .9); c.drawImage(A.treesN, -300, yH + 12 - 206 + oy);
  c.drawImage(A.f7.k, 0, oy);
  // pantulan bulan di air
  c.save(); c.translate(0, oy); c.clip(A.f7.water); const ry = 2 * yH - mc[1]; glow(c, mc[0], ry, 420, '#ffeec2', .3 * tr); const s = M.s * 1.0; c.globalAlpha = .9;
  for (const [mx, my, hw] of WAU.rows) { const Y = ry - (my - 250) * s, d = Math.max(0, (Y - ry + 180 * s) / 300), o = 15 * n1(my * .05 + T * 1.5, 3) * (.5 + d), q = hw * s * (1.02 + .2 * n1(my * .11 - T * 1.9, 5)); c.globalAlpha = tr * (.95 - d * .35); ell(c, M.x + mx * s + o, Y, q + 7, 7.2 * s, my > 360 ? '#ffe9b0' : '#fff6da'); } c.globalAlpha = 1; shimmer(c, mc[0], yH + 6, yH + 330, 60, T, '#cfe6ff', .4 * tr, 11); c.restore();
  c.save(); c.translate(0, oy); const hx = 640, hy = 1392; c.fillStyle = '#122a4a'; c.beginPath(); c.moveTo(hx - 90, hy + 24); for (let x = hx - 90; x <= W + 40; x += 20) c.lineTo(x, hy - 6 + 8 * n1(x * .02, 4) + Math.pow(Math.max(0, hx + 60 - x) / 150, 2) * 26); c.lineTo(W + 40, hy + 30); c.fill(); palm(c, 690, hy, 330, -.1, T, PALM.night, 12, .5); palm(c, 1010, hy, 430, .04, T, PALM.night, 3, .5); c.drawImage(A.houseN, hx + 78, hy - 210, 520 * .56, 420 * .56); glow(c, hx + 210, hy - 86, 190, '#ffb65a', .34); palm(c, 1062, hy + 6, 300, .1, T, PALM.night, 7, .5); c.save(); c.clip(A.f7.water); shimmer(c, hx + 210, hy + 40, 1660, 40, T, '#ffb65a', .28, 12); c.restore(); c.restore();
  // budak
  const bump = q => q < 0 ? 0 : (1 - Math.exp(-q * 30)) * Math.exp(-q * 5.5), yank = 60 * bump(u - 21.25) + 110 * bump(u - 21.875), fly = u >= 22.5, lift = easeIn(inv(22.5, 24.9, u), 2.1), top = wauPt(w, 0, 418);
  const up = easeIO(inv(14.6, 15.5, u), 2.2), joy = easeIO(inv(16.3, 17.0, u), 2.2), S = 1.5, x = 300, br = 1.2 * Math.sin(T * 2.4), sag = 1 - up, scared = u > 21.25;
  const sp = [lerp(lerp(14, 40, up), 62, joy) + sway * 9, lerp(lerp(-84, -98, up), -150, joy) + br - Math.abs(sway) * 4, -.15 - joy * .35 + sway * .12];
  const pose = { t: T, hip: [sway * 4, -92 + br * .4], lean: lerp(.13, -.04, up) - joy * .05 + sway * .07, footN: [-13, 0], footF: [13, 0], spool: sp, handN: [sp[0] - 20, sp[1] + 4], handF: [sp[0] + 21, sp[1] + 1], head: lerp(.44, -.2, up) - joy * .08 + sway * .04, look: lerp(-.35, .9, up), wind: .25, eyes: up < .35 ? 'down' : up < .97 || u < 16.1 ? 'wide' : joy > .6 && u > 18.3 ? 'happy' : 'open', mouth: up < .35 ? 'sad' : u < 15.9 ? 'o' : joy > .4 ? 'laugh' : 'smile', brow: up < .35 ? -.9 : .7, blink: Math.max(0, 1 - Math.abs(u - 16.15) * 13) };
  if (scared) { pose.eyes = 'wide'; pose.mouth = 'o'; pose.head -= .1; pose.handN[1] -= yank * .3; pose.handF[1] -= yank * .3; pose.spool[1] -= yank * .3; pose.armN = pose.armF = 1 + yank * .006; }
  ell(c, x + 4, g + 2, 62 * (1 - clamp(lift * 6)), 9, 'rgba(4,12,32,.5)');
  let grip = [x + sp[0] * S, g - yank * .7 + (sp[1] - 11) * S];
  if (fly) { const q = u - 22.5, e = easeOut(q * 5, 2); grip = [lerp(lerp(x + 60, 372, e), top[0], lift * .9), lerp(g - lerp(300, 505, e), top[1], lift * .9)]; hangAwe(c, grip[0] + 46 * Math.sin(q * 7) * (1 - lift), grip[1], S * (1 - .74 * lift), .5 * Math.sin(q * 7 + .5) * (1 - lift * .6), T, { sw: Math.sin(q * 7), amb: '#ccd2f2', pose: { eyes: 'wide' } }); grip[0] += 46 * Math.sin(q * 7) * (1 - lift); for (let i = 0; i < 18; i++) { const v = i / 18, a = clamp(q * 3) * (1 - v) * (1 - lift * .5); c.globalAlpha = a * .8; sparkle(c, grip[0] + (hash(i, 4) - .5) * 130 * (1 - lift * .5), grip[1] + 330 * (1 - .74 * lift) + v * 420 * (1 - lift), 20 * (1 - v), '#fff3c0'); } c.globalAlpha = 1; }
  else lit(c, a => { a.translate(x, g - yank); a.scale(S, S); return drawKid(a, pose, kidPal(mixc('#7d90cc', '#ccd2f2', li))); }, { rim: '#fff0c4', dx: -5, dy: 5, ra: .2 + .75 * li });
  // tali cahaya: budak itu masih bermain wau
  const k = easeIO(inv(16.6, 17.5, u), 2); if (k > 0) { const a = grip, b = top, n = 60, P = i => { const v = i / n; return [lerp(a[0], b[0], v), lerp(a[1], b[1], v) + (54 - sway * 40) * (scared ? .1 : 1) * 4 * v * (1 - v) * .5]; }; const pts = []; for (let i = 0; i <= n * k; i++) pts.push(P(i)); if (pts.length > 2) { c.save(); c.globalCompositeOperation = 'screen'; c.globalAlpha = .22; taper(c, pts, () => 13, '#bcdcff'); c.globalAlpha = 1; taper(c, pts, () => 3.4, '#fff6d8'); c.restore(); const e = pts[pts.length - 1]; if (k < 1) { glow(c, ...e, 90, '#fff2c8', .9); sparkle(c, ...e, 34, '#ffffff'); } else for (let j = 0; j < 3; j++) { const q = P(((T * .32 + j / 3) % 1) * n); glow(c, ...q, 32, '#fff2c8', .8); } } }
  grass(c, 71, 26, 60, 540, g + 6, 24, 58, T, .16, ['#16375a', '#1e4766', '#2b5c74']);
  for (let i = 0; i < 34; i++) { const fx = hash(i, 11) * W + 46 * Math.sin(T * .5 + i * 2.1), fy = 1330 + hash(i, 12) * 520 + 34 * Math.sin(T * .7 + i * 1.3) + oy, b = Math.pow(Math.max(0, Math.sin(T * (1 + hash(i, 13)) + i * 2.7)), 2) * ss(13.4, 15, u); if (b > .02) { glow(c, fx, fy, 30, '#ffe07a', .8 * b); dot(c, fx, fy, 3.2 * b + .6, '#fff6c0'); } }
  grass(c, 73, 54, -40, W + 40, 1960 + oy, 90, 230, T, .18, ['#0a1a36', '#0e2342', '#14304f', '#234a68']);
  c.restore();
  const t1 = u - 18.125; if (t1 > 0 && u < 21.25) { c.save(); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; const words = ['Bulan', 'tu,', 'wau', 'ambo.']; c.font = '98px Tajuk'; const sw = c.measureText(' ').width, tw = words.reduce((a, v) => a + c.measureText(v).width, 0) + sw * 3; let X = (W - tw) / 2; words.forEach((v, i) => { const e = spring(t1 - i * .3125, .8, 5), a = clamp((t1 - i * .3125) * 4); c.globalAlpha = a; c.fillStyle = 'rgba(6,16,40,.55)'; c.fillText(v, X + 3, 248 + 5 + (1 - e) * 46); c.fillStyle = i > 1 ? '#ffd98a' : '#fff4da'; c.fillText(v, X, 248 + (1 - e) * 46); X += c.measureText(v).width + sw; }); c.restore(); }
}

// ---------------- susunan episod 1 ----------------
function film1(c, F) { if (F < 5) sc1(c, F); else if (F < 10) sc2(c, F); else if (F < 13.75) sc3(c, F); else if (F < 20) sc4(c, F); else sc5(c, F); if (F > 19.55 && F < 20) c.drawImage(A.bank1, -160, lerp(-2300, -190, easeIn(inv(19.55, 20, F), 1.2))); }
const TEASE = [17.52, 20.75, 28.75, 42.62]; // cangkuk 2.5 saat pertama: empat potongan, satu setiap beat
function frame1(c, T) {
  if (T < 2.5) {
    const k = Math.floor(T / BEAT), q = T - k * BEAT, z = [1.25, 1.12, 1.1, 1.5][k] + q * .22; c.save(); c.translate(540, 960); c.scale(z, z); c.translate(-[470, 540, 540, 420][k], -[1080, 900, 960, 1330][k]); film1(c, TEASE[k] + q * 1.25); c.restore();
    c.fillStyle = 'rgba(16,8,36,.16)'; c.fillRect(0, 0, W, H); if (k < 2) { bigWord(c, 'TALI WAU DIA', 540, 300, 170, T + .25, { rot: -.04 }); bigWord(c, 'PUTUS!', 540, 510, 290, T - .3125, { rot: -.04, col: '#ffd061' }); } else { bigWord(c, 'JADI', 540, 280, 170, T - 1.25, { rot: .03 }); bigWord(c, 'BULAN?!', 540, 480, 270, T - 1.5625, { rot: .03, col: '#ffd061' }); }
    if (k) flash(c, .75 * (1 - q * 9)); return;
  }
  const beat = (T >= 5 && T < 13.75) || (T >= 20 && T < 25) || (T >= 35 && T < 42.5), cu = T >= 31.25 && T < 33.75, z = (1 + (beat ? .02 * punch(T) : 0)) * (cu ? 1.82 + .09 * (T - 31.25) : T >= 35 && T < 38.75 ? 1 + .1 * easeIO(inv(35, 38.75, T), 2) : T >= 20 && T < 21 ? 1 + .22 * (1 - easeOut(T - 20, 3)) : 1); c.save(); if (cu) { c.translate(540, 1180); c.scale(z, z); c.translate(-335, -1500); } else { c.translate(540, 960); c.scale(z, z); c.translate(-540, -960); }
  if (T < 5) film1(c, .15 + (T - 2.5) * 1.94); else film1(c, T < 23.75 ? T : T < 27.5 ? 23.75 + (T - 23.75) + 2.5 * easeIO(inv(23.75, 27.5, T), 1.6) : T + 2.5); c.restore();
  if (T < 5) { const t = T - 3.1, q = spring(t, 1.6, 8) * (1 - ss(4.55, 4.75, T)); if (t > 0 && q > 0) { c.save(); c.translate(540, 1130 - 830 * 1.12 * easeIO(inv(1.9, 4.9, .15 + (T - 2.5) * 1.94), 2.6)); c.scale(q, q); c.rotate(-.03); c.fillStyle = '#b3222c'; c.beginPath(); c.roundRect(-395, -58, 790, 116, 58); c.fill(); c.font = '68px Tajuk'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffe9b0'; c.fillText('Episod 1: Tali Putus', 0, 4); c.restore(); } flash(c, .9 * (1 - (T - 2.5) * 6)); }
  if (T >= 5 && T < 10) bigWord(c, 'LARI, AWE!', 540, 300, 190, T - 5, { rot: -.04, col: '#ffd061', out: 1.2 });
  if (T >= 17.5 && T < 19) bigWord(c, 'ALAMAK!', 540, 330, 260, T - 17.55, { rot: -.05, out: 1.2 });
  if (T >= 20 && T < 20.2) flash(c, .7 * (1 - (T - 20) * 5));
  if (T >= 20.3 && T < 22.6) bigWord(c, 'TERUS NAIK!', 540, 1690, 215, T - 20.3125, { rot: -.04, col: '#ffd061', out: 1.6 });
  if (cu) { bubble(c, T, 31.32, 32.5, 610, 470, ['Wau ambo...', 'hile doh.'], [520, 700], { size: 76 }); bubble(c, T, 32.56, 33.75, 610, 520, ['Eh?'], [530, 720], { size: 104 }); }
  if (T >= 35 && T < 35.2) flash(c, .6 * (1 - (T - 35) * 5));
  if (T >= 38.75 && T < 40) { bigWord(c, 'EH?', 300, 1180, 200, T - 38.75, { rot: -.08, out: .55 }); bigWord(c, 'EH EH EH?!', 540, 1130, 200, T - 39.375, { rot: .05, col: '#ffd061', out: .62 }); }
  if (T >= 40) bigWord(c, 'WAAAAA!', 540, 1740, 270, T - 40.05, { rot: -.06 + .02 * Math.sin(T * 34), col: '#ffd061', out: 1.5 });
  if (T >= 42.5) { const t = T - 42.5; flash(c, .85 * (1 - t * 5)); c.fillStyle = `rgba(10,14,40,${.42 * ss(.1, .6, t)})`; c.fillRect(0, 0, W, H); bigWord(c, 'BERSAMBUNG...', 540, 1150, 200, t - .625, { rot: -.03 }); const q = spring(t - 1.25, 1.6, 8); if (t > 1.25) { c.save(); c.translate(540, 1340); c.scale(q, q); c.fillStyle = '#ffd061'; c.beginPath(); c.roundRect(-380, -62, 760, 124, 62); c.fill(); c.font = '76px Tajuk'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#5a1030'; c.fillText('Episod 2: Pungguk', 0, 5); c.restore(); }
    if (t > 2.5) lit(c, a => { a.translate(850, lerp(2300, 1960, spring(t - 2.5, 1.2, 6))); a.scale(2.1, 2.1); drawPungguk(a, { t: T, look: [-.7, -.3], lid: Math.max(0, 1 - Math.abs(t - 3.6) * 9), wl: t > 3.1 ? 1.9 + .4 * Math.sin(T * 13) : .1, happy: false, tilt: -.08 }, '#dfe4f8'); }, { rim: '#fff0c4', dx: 4, dy: 7, ra: .8 }); }
}
function renderFrame(c, T) {
  T = clamp(T, 0, DUR - 1e-4); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.imageSmoothingQuality = 'high';
  (EP === 2 ? frame2 : frame1)(c, T); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
  const g = c.createRadialGradient(W / 2, H * .5, H * .36, W / 2, H * .5, H * .72); g.addColorStop(0, 'rgba(12,6,30,0)'); g.addColorStop(1, 'rgba(12,6,30,.30)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  grain(c, T, .06); if (EP === 1) flash(c, ss(46.9, 47.45, T), '#09142e');
}
