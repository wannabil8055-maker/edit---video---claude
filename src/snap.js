// Usage: node snap.js <reel> <outdir> t1 t2 ...  -> writes JPEG stills for quick checks
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
(async () => {
  const [reel, out, ...ts] = process.argv.slice(2);
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('console', m => console.log('[page]', m.text())); p.on('pageerror', e => console.log('[err]', e.message));
  await p.goto('file://' + path.resolve(__dirname, 'reel.html') + `?reel=${reel}&capture=1`);
  await p.evaluate(() => window.REEL.ready);
  for (const t of ts) {
    const d = await p.evaluate(t => { REEL.render(+t); return document.getElementById('c').toDataURL('image/jpeg', 0.85); }, t);
    fs.writeFileSync(path.join(out, `${reel}_${String(t).padStart(5, '0')}.jpg`), Buffer.from(d.split(',')[1], 'base64'));
  }
  await b.close();
})();
