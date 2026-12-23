// Render setiap bingkai dengan Chromium, kemudian gabungkan dengan audio menggunakan ffmpeg.
//   node render.mjs --ep 1              -> out/ep1-tali-putus.mp4
//   node render.mjs --ep 2              -> out/ep2-pungguk.mp4
//   node render.mjs --stills 1,7,12.5  -> bingkai pegun sahaja (dir: --dir)
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const EP = +(process.argv[process.argv.indexOf('--ep') + 1] || 1) === 2 && process.argv.includes('--ep') ? 2 : 1, NAME = { 1: 'ep1-tali-putus', 2: 'ep2-pungguk' }[EP], LEN = { 1: 47.5, 2: 50 }[EP];
const root = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const dir = arg('dir', path.join(os.tmpdir(), `wau-bulan-ep${EP}`));
fs.mkdirSync(dir, { recursive: true });

const mime = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.wav': 'audio/wav' };
const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split(/[?#]/)[0])); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${srv.address().port}/index.html?ep=${EP}`;

const stills = arg('stills');
const FPS = 30, N = Math.round(LEN * FPS);
const jobs = stills ? stills.split(',').map(t => ({ t: +t, f: path.join(dir, `s_${(+t).toFixed(2).padStart(5, '0')}.jpg`) })) : Array.from({ length: N }, (_, i) => ({ t: (i + .5) / FPS, f: path.join(dir, `f_${String(i).padStart(5, '0')}.jpg`) }));
if (!stills) for (const f of fs.readdirSync(dir)) if (/^f_\d+\.jpg$/.test(f)) fs.unlinkSync(path.join(dir, f));

const nW = Math.min(+arg('workers', os.cpus().length), jobs.length), browser = await chromium.launch(), t0 = Date.now();
let next = 0, done = 0;
await Promise.all(Array.from({ length: nW }, async () => {
  const page = await browser.newPage(); page.on('pageerror', e => { console.error('RALAT', e.message); process.exitCode = 1; });
  await page.goto(url); await page.evaluate(() => window.ready);
  while (next < jobs.length) {
    const j = jobs[next++];
    const b = await page.evaluate(async t => { renderFrame(ctx, t); const bl = await new Promise(r => ctx.canvas.toBlob(r, 'image/jpeg', .96)); return new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result.split(',')[1]); fr.readAsDataURL(bl); }); }, j.t);
    fs.writeFileSync(j.f, Buffer.from(b, 'base64')); if (++done % 100 === 0) console.log(`${done}/${jobs.length}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
}));
await browser.close(); srv.close();
if (!stills) {
  fs.mkdirSync(path.join(root, 'out'), { recursive: true });
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(FPS), '-i', path.join(dir, 'f_%05d.jpg'), '-i', path.join(root, `audio/ep${EP}.wav`), '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', arg('crf', '21'), '-maxrate', '7500k', '-bufsize', '15000k', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '320k', '-shortest', '-movflags', '+faststart', path.join(root, `out/${NAME}.mp4`)], { stdio: 'inherit' });
  if (r.status) process.exit(r.status);
}
console.log('siap', ((Date.now() - t0) / 1000).toFixed(0) + 's');
