// Measures one side of a pairs file at several viewport widths and prints a table per element,
// so size rules (vw, px, clamps, breakpoints) can be inferred from the reference page.
// Usage: node tools/sweep.mjs <pairs.json> <url> <orig|clone> <out.json> <w1[xh1],w2[xh2],...>
import fs from 'node:fs';
import { chromium } from 'playwright-core';
import { settle } from './settle.mjs';

const [pairsFile, url, side, outFile, widthsArg] = process.argv.slice(2);
if (!widthsArg) throw new Error('usage: sweep.mjs <pairs.json> <url> <orig|clone> <out.json> <w1[xh1],w2[xh2],...>');
const pairs = JSON.parse(fs.readFileSync(pairsFile, 'utf8'));
const sizes = widthsArg.split(',').map((s) => { const [w, h] = s.split('x').map(Number); return { w, h: h || Math.round(w * 0.625) }; });

const browser = await chromium.launch({ channel: 'msedge' });
const result = {};
for (const { w, h } of sizes) {
  const key = `${w}x${h}`;
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.goto(url, { waitUntil: 'load' });
  await settle(page);
  await page.addStyleTag({ content: '*,*::before,*::after{transform:none!important;transition:none!important;animation:none!important}' });
  await page.waitForTimeout(200);
  result[key] = await page.evaluate(({ pairs, side }) => {
    const out = { docH: document.documentElement.scrollHeight };
    for (const p of pairs) {
      const el = document.querySelector(p[side]);
      if (!el) { out[p.name] = null; continue; }
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      out[p.name] = {
        x: +r.left.toFixed(1), y: +(r.top + scrollY).toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1),
        fs: cs.fontSize, lh: cs.lineHeight, ls: cs.letterSpacing,
      };
    }
    return out;
  }, { pairs, side });
  await page.close();
  console.log(`measured ${key}`);
}
await browser.close();
fs.writeFileSync(outFile, JSON.stringify(result, null, 1));
