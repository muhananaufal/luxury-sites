// Records a filmstrip (screenshots at fixed times) around one interaction,
// plus the class mutations that happened, so timings can be compared frame by frame.
// Usage: node tools/film.mjs <url> <width> <height> <outDir> <action> [target] [framesMsCsv] [preScrollY] [hideCsv]
//   action: load | click | hover | unhover | wheel
//   target: CSS selector (click/hover/unhover) or pixel delta (wheel)
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [url, w, h, outDir, action, target = '', framesCsv = '0,100,200,300,400,600,800,1000,1500,2000,3000', preScroll = '0', hideCsv = ''] = process.argv.slice(2);
if (!url || !w || !h || !outDir || !action) {
  console.error('usage: node tools/film.mjs <url> <w> <h> <outDir> <action> [target] [framesMsCsv] [preScrollY] [hideCsv]');
  process.exit(2);
}
const frames = framesCsv.split(',').map(Number);
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) }, deviceScaleFactor: 1 });
  await page.addInitScript(() => {
    window.__log = [];
    const go = () => new MutationObserver((ms) => {
      for (const m of ms) {
        const el = m.target;
        const now = String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className);
        const before = (m.oldValue || '').split(/\s+/); const after = now.split(/\s+/);
        const added = after.filter((c) => c && !before.includes(c)); const removed = before.filter((c) => c && !after.includes(c));
        if (added.length || removed.length) {
          window.__log.push({ t: Math.round(performance.now() - (window.__mark || 0)), el: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + '.' + now.split(/\s+/).slice(0, 3).join('.'), added, removed });
        }
      }
    }).observe(document.documentElement, { attributes: true, attributeOldValue: true, subtree: true, attributeFilter: ['class'] });
    if (document.documentElement) go(); else document.addEventListener('readystatechange', go, { once: true });
  });

  const shoot = async (startedAt) => {
    for (const f of frames) {
      const wait = startedAt + f - Date.now();
      if (wait > 0) await page.waitForTimeout(wait);
      await page.screenshot({ path: join(outDir, `t${String(f).padStart(5, '0')}.png`) });
    }
  };

  if (action === 'load') {
    const started = Date.now();
    await page.evaluate(() => { window.__mark = performance.now(); }).catch(() => {});
    const nav = page.goto(url, { waitUntil: 'commit', timeout: 60000 });
    await nav;
    await page.evaluate(() => { window.__mark = performance.now(); });
    if (hideCsv) await page.addStyleTag({ content: `${hideCsv}{display:none!important}` }).catch(() => {});
    await shoot(started);
  } else {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
    if (hideCsv) await page.addStyleTag({ content: `${hideCsv}{display:none!important}` });
    await page.waitForTimeout(3500);
    await page.mouse.move(5, Number(h) - 5);
    let rem = Number(preScroll);
    while (rem > 0) { const d = Math.min(rem, 150); await page.mouse.wheel(0, d); rem -= d; await page.waitForTimeout(16); }
    await page.waitForTimeout(rem === 0 && Number(preScroll) ? 3500 : 300);
    await page.evaluate(() => { window.__log = []; window.__mark = performance.now(); });
    const started = Date.now();
    if (action === 'click') await page.click(target, { timeout: 5000 });
    else if (action === 'hover') await page.hover(target, { timeout: 5000 });
    else if (action === 'unhover') { await page.hover(target); await page.waitForTimeout(2500); await page.evaluate(() => { window.__log = []; window.__mark = performance.now(); }); await page.mouse.move(5, Number(h) - 5); }
    else if (action === 'wheel') await page.mouse.wheel(0, Number(target));
    await shoot(action === 'unhover' ? Date.now() : started);
  }
  const log = await page.evaluate(() => window.__log).catch(() => []);
  writeFileSync(join(outDir, 'log.json'), JSON.stringify(log, null, 1));
  console.log(`frames=${frames.length} mutations=${log.length} -> ${outDir}`);
} finally {
  await browser.close();
}
