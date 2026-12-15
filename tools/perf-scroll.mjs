// Scroll smoothness check: walks a page down with the mouse wheel and times every animation frame.
// Fails (exit 1) when the median frame is slower than 60 fps or the slowest 5% are slower than 40 fps.
// usage: node tools/perf-scroll.mjs <url> [width] [height] [wheel steps]
import { chromium } from 'playwright-core';

const [url, W = '1440', H = '900', STEPS = '160'] = process.argv.slice(2);
if (!url) { console.error('usage: node tools/perf-scroll.mjs <url> [width] [height] [wheel steps]'); process.exit(2); }
const MEDIAN_MAX = 17.5;
const P95_MAX = 25;

const browser = await chromium.launch({ channel: 'msedge' });
try {
  const page = await browser.newPage({ viewport: { width: +W, height: +H } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url, { waitUntil: 'load', timeout: 90000 });
  // the preloader and the first reveals run in the first seconds
  await page.waitForTimeout(12000);
  await page.evaluate(() => {
    window.__frames = [];
    let last = performance.now();
    const tick = (t) => { window.__frames.push(t - last); last = t; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  await page.mouse.move(+W / 2, +H / 2);
  for (let i = 0; i < +STEPS; i++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(40); }
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => {
    const f = window.__frames.slice(2).sort((a, b) => a - b);
    const q = (x) => f[Math.floor(x * (f.length - 1))];
    return { frames: f.length, median: q(0.5), p95: q(0.95), max: f[f.length - 1], y: Math.round(scrollY) };
  });
  const ok = r.median <= MEDIAN_MAX && r.p95 <= P95_MAX && errors.length === 0;
  console.log(`${W}x${H} frames ${r.frames} median ${r.median.toFixed(1)}ms p95 ${r.p95.toFixed(1)}ms max ${r.max.toFixed(0)}ms scrolled to ${r.y} errors ${errors.length} -> ${ok ? 'PASS' : 'FAIL'}`);
  if (errors.length) console.log(errors.join('\n'));
  process.exitCode = ok ? 0 : 1;
} finally {
  await browser.close();
}
