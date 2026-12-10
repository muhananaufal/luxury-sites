// Regression check: opens the menu at 14 scroll depths and fails if any page element is topmost over it.
// Usage: node tools/menu-overlay-check.mjs <url> [shot.png]   (exit 1 on any leak)
import { chromium } from 'playwright-core';
const [url, shot] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'msedge' });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(3000); await p.mouse.move(700, 450); if (url.includes('index')) { for (let i = 0; i < 9; i++) { await p.mouse.wheel(0, 100); await p.waitForTimeout(30); } await p.waitForTimeout(1500); }
let bad = 0;
for (let k = 0; k < 14; k++) {
  if (k) { for (let i = 0; i < 9; i++) { await p.mouse.wheel(0, 100); await p.waitForTimeout(30); } await p.waitForTimeout(1500); }
  await p.click('#menuBtn'); await p.waitForTimeout(1800);
  const hits = await p.evaluate(() => {
    const out = new Set();
    for (let y = 100; y < 900; y += 25) for (let x = 5; x < 1440; x += 25) {
      const e = document.elementFromPoint(x, y); if (!e) continue;
      if (e.closest('#menu, header, .hdr')) continue;
      out.add((e.className && typeof e.className === 'string' ? e.tagName + '.' + e.className.split(' ')[0] : e.tagName) + ' <' + (e.closest('section,footer,main')?.className || '') + '>');
    }
    return [...out];
  });
  if (hits.length) { bad++; console.log('stop', k, hits.slice(0, 8).join(' | ')); if (bad === 1 && shot) await p.screenshot({ path: shot }); }
  await p.click('#menuBtn'); await p.waitForTimeout(1500);
}
console.log('stops with leaks:', bad);
process.exitCode = bad ? 1 : 0;
await b.close();
