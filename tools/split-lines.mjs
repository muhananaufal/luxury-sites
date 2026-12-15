// Prints how many split lines each [data-lines] block has on a page at 1440, 1024 and 390 wide.
// Usage: node tools/split-lines.mjs <url>
import { chromium } from 'playwright-core';
const url = process.argv[2];
const b = await chromium.launch({ channel: 'msedge' });
for (const w of [1440, 1024, 390]) {
  const p = await b.newPage({ viewport: { width: w, height: w > 500 ? 900 : 844 } });
  await p.goto(url); await p.waitForTimeout(1500);
  console.log(w, await p.evaluate(() => [...document.querySelectorAll('[data-lines], .category-group')].map((e) => (e.className.split(' ')[0] || e.tagName).slice(0, 14) + ':' + (e.classList.contains('category-group') ? Math.round(e.offsetHeight) : e.querySelectorAll('.masking-text').length)).join(' ')));
  await p.close();
}
await b.close();
