// Usage: node render.js <out.mp4> [width] [height] [supersample]
//        node render.js --stills <dir> <t1,t2,...> [width] [height]
const http = require('http'), fs = require('fs'), path = require('path');
const { spawn } = require('child_process');
const { chromium } = require('playwright');

const root = __dirname;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.woff': 'font/woff' };
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(root) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});

(async () => {
  await new Promise(r => server.listen(0, r));
  const port = server.address().port;
  const args = process.argv.slice(2);
  const stills = args[0] === '--stills';
  const [out, times] = stills ? [args[1], args[2].split(',').map(Number)] : [args[0]];
  const rest = stills ? args.slice(3) : args.slice(1);
  const w = +(rest[0] || 1920), h = +(rest[1] || 1080), ss = +(rest[2] || (stills ? 1 : 2));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  page.on('console', m => console.log('[page]', m.text()));
  page.on('pageerror', e => console.error('[pageerror]', e));
  await page.goto(`http://localhost:${port}/index.html?render=1&w=${w}&h=${h}&ss=${ss}`);
  const info = await page.evaluate(() => window.ready);
  const grab = f => page.evaluate(f => { renderFrame(f); return document.getElementById('c').toDataURL('image/png'); }, f)
    .then(d => Buffer.from(d.split(',')[1], 'base64'));

  if (stills) {
    fs.mkdirSync(out, { recursive: true });
    // render sequentially up to each requested time so incremental state is right
    let next = 0;
    for (let f = 0; f < info.FRAMES && next < times.length; f++) {
      if (f === Math.round(times[next] * info.FPS)) {
        fs.writeFileSync(path.join(out, `t${times[next].toFixed(2)}.png`), await grab(f));
        next++;
      } else if (f > info.FPS * 7) {
        await page.evaluate(f => renderFrame(f), f);   // keep the pen mask state sequential
      }
    }
  } else {
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(info.FPS), '-i', '-',
      '-vf', `scale=${w}:${h}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '14',
      '-tune', 'animation', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const t0 = Date.now();
    for (let f = 0; f < info.FRAMES; f++) {
      const buf = await grab(f);
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if (f % 60 === 0) console.log(`frame ${f}/${info.FRAMES} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
    }
    ff.stdin.end();
    await new Promise(r => ff.on('close', r));
  }
  await browser.close();
  server.close();
})();
