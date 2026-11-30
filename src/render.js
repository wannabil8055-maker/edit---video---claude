// Render a reel to frames with parallel headless Chromium pages.
// Usage: node render.js <reel> <framesDir> [fps=30] [workers=4]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
(async () => {
  const [reel, dir, fpsArg, wArg] = process.argv.slice(2);
  const fps = +(fpsArg || 30), workers = +(wArg || 4);
  fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch();
  const url = 'file://' + path.resolve(__dirname, 'reel.html') + `?reel=${reel}&capture=1`;
  const open = async () => {
    const p = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    p.on('pageerror', e => console.error('[pageerror]', e.message));
    await p.goto(url); await p.evaluate(() => window.REEL.ready); return p;
  };
  const first = await open();
  const cues = await first.evaluate(() => REEL.cues());
  fs.writeFileSync(path.join(dir, 'cues.json'), JSON.stringify(cues, null, 1));
  const N = Math.round(cues.total * fps);
  const pages = [first, ...(await Promise.all(Array.from({ length: workers - 1 }, open)))];
  let next = 0, done = 0; const t0 = Date.now();
  await Promise.all(pages.map(async p => {
    while (true) {
      const i = next++; if (i >= N) break;
      const d = await p.evaluate(t => { REEL.render(t); return document.getElementById('c').toDataURL('image/jpeg', 0.95); }, i / fps);
      fs.writeFileSync(path.join(dir, `f${String(i).padStart(5, '0')}.jpg`), Buffer.from(d.slice(d.indexOf(',') + 1), 'base64'));
      if (++done % 60 === 0) console.log(`${reel}: ${done}/${N} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
    }
  }));
  await browser.close();
  console.log(`${reel}: ${N} frames done`);
})();
