// Renders the scene frame-by-frame in headless Chromium and encodes with ffmpeg.
//   node render.js                       -> out/video_noaudio.mp4 (1920x1080, 30fps)
//   node render.js --stills 0.5,3,4.2,7.9 -> out/still_<t>.png for quick checks
//   node render.js --fps 60 --w 1280 --h 720
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : def; };
const FPS = +opt('fps', 30), W = +opt('w', 1920), H = +opt('h', 1080);
const DURATION = 8.0;
const stills = opt('stills', null);
const from = +opt('from', 0), to = +opt('to', DURATION);
const outDir = path.join(__dirname, 'out');
fs.mkdirSync(outDir, { recursive: true });

const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff': 'font/woff', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const p = path.join(__dirname, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(__dirname) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});

(async () => {
  await new Promise((r) => server.listen(0, r));
  const port = server.address().port;
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text()); });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(`http://localhost:${port}/index.html?w=${W}&h=${H}`);
  const ok = await page.evaluate(() => window.ready);
  if (!ok) { console.error(await page.evaluate(() => window.initError)); process.exit(1); }

  const grab = async (t) => {
    const url = await page.evaluate((tt) => window.renderFrame(tt), t);
    return Buffer.from(url.split(',')[1], 'base64');
  };

  if (stills) {
    for (const s of stills.split(',')) {
      const t0 = Date.now();
      fs.writeFileSync(path.join(outDir, `still_${(+s).toFixed(2)}.png`), await grab(+s));
      console.log(`still t=${s} (${Date.now() - t0} ms)`);
    }
  } else {
    const out = path.join(outDir, opt('out', 'video_noaudio.mp4'));
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const n0 = Math.round(from * FPS), n1 = Math.round(to * FPS);
    const start = Date.now();
    for (let i = n0; i < n1; i++) {
      const buf = await grab(i / FPS);
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      if (i % 10 === 0) {
        const el = (Date.now() - start) / 1000, done = i - n0 + 1;
        console.log(`frame ${i}/${n1}  ${(el / done).toFixed(2)} s/frame  eta ${((n1 - i) * el / done).toFixed(0)} s`);
      }
    }
    ff.stdin.end();
    await new Promise((r) => ff.on('close', r));
    console.log('wrote', out);
  }
  await browser.close();
  server.close();
})();
