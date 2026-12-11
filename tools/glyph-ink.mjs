// Measures how characters are actually drawn in an element's font: for each character of a sample text, the ink
// box in px relative to the character's own advance box (left edge) and to the baseline. Moving text (marquees)
// can't be shot in place, so the sample is re-typeset in a still layer with the element's computed font, white on
// black, and read from a screenshot. Compare reference and clone to see a dot drawn as a square, a heavier stroke,
// a glyph that sits higher, and so on.
//
// Usage: node tools/glyph-ink.mjs <url> <selector> <text> [--width 1440] [--height 900] [--wait 6000]
//   prints per character: advance (box) width, ink left/width, ink top/height relative to the baseline, and
//   roundness (ink area / box area: a filled circle is ~0.785, a filled square 1.0)
import { chromium } from 'playwright-core';
import { PNG } from 'pngjs';

const args = process.argv.slice(2);
const [url, selector, sample] = args;
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
if (!sample) throw new Error('usage: glyph-ink.mjs <url> <selector> <text> [--width] [--height]');
const width = Number(opt('--width', 1440));
const height = Number(opt('--height', 900));

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
await page.goto(url, { waitUntil: 'load', timeout: 90000 });
await page.waitForTimeout(Number(opt('--wait', 6000)));
const boxes = await page.evaluate(([selector, sample]) => {
  const src = document.querySelector(selector);
  if (!src) throw new Error(`no element ${selector}`);
  const s = getComputedStyle(src);
  const layer = document.createElement('div');
  layer.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#000;';
  const line = document.createElement('div');
  for (const k of ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'letterSpacing', 'fontFeatureSettings', 'fontVariationSettings', 'textTransform', 'fontStretch']) line.style[k] = s[k];
  line.style.cssText += ';position:absolute;left:40px;top:40px;color:#fff;line-height:normal;white-space:pre;';
  // each character in its own span so its advance box is known; a zero-size inline-block marks the baseline
  for (const ch of sample) { const sp = document.createElement('span'); sp.textContent = ch; line.appendChild(sp); }
  const base = document.createElement('span'); base.style.cssText = 'display:inline-block;width:0;height:0;';
  line.appendChild(base);
  layer.appendChild(line);
  document.body.appendChild(layer);
  const b = base.getBoundingClientRect().bottom;
  return { baseline: b, font: `${s.fontFamily.split(',')[0]} ${s.fontSize} ${s.fontWeight}`, chars: [...line.children].slice(0, -1).map((sp) => { const r = sp.getBoundingClientRect(); return { ch: sp.textContent, x: r.left, y: r.top, w: r.width, h: r.height }; }) };
}, [selector, sample]);
await page.waitForTimeout(300);
const png = PNG.sync.read(await page.screenshot());
await browser.close();

const lum = (x, y) => { const i = (y * png.width + x) * 4; return (png.data[i] + png.data[i + 1] + png.data[i + 2]) / 3; };
console.log(`${url} ${selector}: ${boxes.font}`);
for (const c of boxes.chars) {
  if (!c.ch.trim()) { console.log(`  space advance ${c.w.toFixed(1)}`); continue; }
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1, ink = 0;
  for (let y = Math.floor(c.y); y < Math.ceil(c.y + c.h); y++) for (let x = Math.floor(c.x); x < Math.ceil(c.x + c.w); x++) {
    const l = lum(x, y) / 255;
    if (l > 0.5) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    ink += l;
  }
  if (x1 < 0) { console.log(`  "${c.ch}" no ink`); continue; }
  const iw = x1 - x0 + 1; const ih = y1 - y0 + 1;
  console.log(`  "${c.ch}" advance ${c.w.toFixed(1)}  ink left ${(x0 - c.x).toFixed(1)} w ${iw}  top ${(y0 - boxes.baseline).toFixed(1)} h ${ih} (from baseline)  fill ${(ink / (iw * ih)).toFixed(3)}`);
}
