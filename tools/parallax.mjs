// Samples JS-driven (inline-style) translateY values against scroll position,
// so the parallax formula of each element can be fitted.
// Usage: node tools/parallax.mjs <url> <width> <height> <outFile> [rootSelector]
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';

const [url, w, h, outFile, rootSel = 'body'] = process.argv.slice(2);
if (!url || !w || !h || !outFile) {
  console.error('usage: node tools/parallax.mjs <url> <width> <height> <outFile> [rootSelector]');
  process.exit(2);
}
const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) }, deviceScaleFactor: 1 });
  await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(4000);
  await page.mouse.move(5, Number(h) - 5);
  const docH = await page.evaluate(() => document.documentElement.scrollHeight);
  const rows = [];
  for (let target = 0; target < docH - Number(h); target += 150) {
    let cur = await page.evaluate(() => scrollY);
    let rem = target - cur;
    while (Math.abs(rem) > 0) {
      const d = Math.sign(rem) * Math.min(Math.abs(rem), 150);
      await page.mouse.wheel(0, d);
      rem -= d;
      await page.waitForTimeout(16);
    }
    await page.waitForTimeout(1600);
    rows.push(await page.evaluate((sel) => {
      const out = [];
      const all = document.querySelector(sel).querySelectorAll('*');
      all.forEach((el, idx) => {
        const inline = el.style && el.style.transform;
        if (!inline) return;
        const m = new DOMMatrixReadOnly(getComputedStyle(el).transform);
        const r = el.getBoundingClientRect();
        const name = el.tagName.toLowerCase() + '.' + String(el.className).trim().split(/\s+/).slice(0, 3).join('.');
        out.push({ idx, name, inline, ty: Math.round(m.m42 * 100) / 100, top: Math.round(r.top - m.m42), h: Math.round(r.height) });
      });
      return { y: Math.round(scrollY), vh: innerHeight, els: out };
    }, rootSel));
  }
  writeFileSync(outFile, JSON.stringify(rows, null, 1));
  console.log(`rows=${rows.length} -> ${outFile}`);
} finally {
  await browser.close();
}
