// Captures viewport screenshots down a page after reveal animations settle.
// Usage: node tools/shoot.mjs <url> <width> <height> <outDir> [settleMs] [hideSelectorsCsv]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [url, w, h, outDir, settleMs = '3500', hideCsv = ''] = process.argv.slice(2);
if (!url || !w || !h || !outDir) {
  console.error('usage: node tools/shoot.mjs <url> <width> <height> <outDir> [settleMs] [hideSelectorsCsv]');
  process.exit(2);
}
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) }, deviceScaleFactor: 1 });
  await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
  if (hideCsv) {
    await page.addStyleTag({ content: `${hideCsv} { display: none !important; }` });
  }
  await page.waitForTimeout(Number(settleMs));
  await page.mouse.move(5, Number(h) - 5);
  const docH = await page.evaluate(() => document.documentElement.scrollHeight);
  const step = Number(h);
  let i = 0;
  for (let y = 0; y < docH; y += step) {
    // Wheel scrolling keeps smooth-scroll libraries in sync with the target position.
    const cur = await page.evaluate(() => scrollY);
    let remaining = y - cur;
    while (Math.abs(remaining) > 0) {
      const d = Math.sign(remaining) * Math.min(Math.abs(remaining), 120);
      await page.mouse.wheel(0, d);
      remaining -= d;
      await page.waitForTimeout(16);
    }
    await page.waitForTimeout(Number(settleMs));
    const actual = await page.evaluate(() => Math.round(scrollY));
    await page.screenshot({ path: join(outDir, `${String(i).padStart(2, '0')}-y${actual}.png`) });
    i++;
  }
  console.log(`shots=${i} docH=${docH} -> ${outDir}`);
} finally {
  await browser.close();
}
