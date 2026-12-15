// Text on the reference and on the clone can sit a pixel or two apart even when every box matches, because Chrome
// rounds each font's ascent and descent to whole pixels before placing the baseline, and draws the glyphs on a whole
// pixel row. Two different fonts round differently, so the error comes and goes with the width. This tool measures
// the real baseline (a zero-size inline-block dropped into the text) on both sides at many widths, reports the
// unrounded gap and the drawn (rounded) gap, and prints each font's ascent, descent and cap height from canvas so the
// fix can be written with CSS round():
//   baseline offset in a line box of height L = round(down, (L - round(asc*fs) - round(desc*fs)) / 2, 1px) + round(asc*fs)
//
// The in-section gap measures from the nearest section/footer/header/form top, so a box that sits lower because
// something above it is taller does not count as a baseline error.
//
// Usage: node tools/baseline-match.mjs <refUrl> <cloneUrl> <pairs.json> [--sizes 1024x768,1440x900,...] [--wait 2500]
//          [--pre 'refSel|cloneSel' --after 2000]   (click to open a menu or drawer before measuring; '@0.3,0.5' clicks
//          that point of the viewport instead)
//   pairs.json: [{ "name": "header link", "ref": "header a", "clone": ".nav .menu a", "text": "Wellness" }, ...]
//   a pair may add "within": "<ancestor selector>" to read the in-section gap against that ancestor
//   text (optional) picks the element whose own text equals it among the selector's matches
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const [refUrl, cloneUrl, pairsFile] = args;
if (!pairsFile) throw new Error('usage: baseline-match.mjs <refUrl> <cloneUrl> <pairs.json> [--sizes ...] [--wait ms]');
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const sizes = opt('--sizes', '1024x768,1100x800,1280x800,1440x900,1600x900,1920x1080,2133x1001,2560x1440')
  .split(',').map((s) => s.split('x').map(Number));
const wait = Number(opt('--wait', 2500));
// --pre 'refSel|cloneSel': clicked first (open a menu or a drawer), then the page settles for --after ms
const pre = opt('--pre', '') ? opt('--pre', '').split('|') : null;
const after = Number(opt('--after', 2000));
const pairs = JSON.parse(readFileSync(pairsFile, 'utf8'));

const probe = ([sel, text, within]) => {
  const owns = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  let el = null;
  // hidden copies (a desktop block kept for phones, say) have no layout and would read a bogus baseline
  const shown = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  for (const host of [...document.querySelectorAll(sel)].filter(shown)) {
    const leaves = [host, ...host.querySelectorAll('*')].filter(owns);
    el = (text ? leaves.filter((e) => e.textContent.trim() === text) : leaves).find(shown);
    if (el) break;
  }
  if (!el) return null;
  const m = document.createElement('span');
  m.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
  // at the start of the text: appended after a line that fills its box, the marker wraps and reads the next row
  el.insertBefore(m, el.firstChild);
  const baseline = m.getBoundingClientRect().top;
  // "within": measure against that ancestor instead (inside a scrolled overlay the page position is not stable)
  const box = (within && el.closest(within)) || el.closest('section, footer, header, form, .popup') || document.body;
  const local = baseline - box.getBoundingClientRect().top;
  m.remove();
  const s = getComputedStyle(el);
  const c = document.createElement('canvas').getContext('2d');
  c.font = `${s.fontStyle} ${s.fontWeight} 1000px ${s.fontFamily}`;
  const t = c.measureText('H');
  return {
    baseline, local, fs: parseFloat(s.fontSize), lh: s.lineHeight, family: s.fontFamily.split(',')[0],
    asc: t.fontBoundingBoxAscent / 1000, desc: t.fontBoundingBoxDescent / 1000, cap: t.actualBoundingBoxAscent / 1000,
  };
};

const browser = await chromium.launch({ channel: 'msedge' });
const rows = {};
const fonts = {};
for (const [w, h] of sizes) {
  for (const [side, url] of [['ref', refUrl], ['clone', cloneUrl]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.goto(url, { waitUntil: 'load', timeout: 90000 });
    await page.waitForTimeout(wait);
    if (pre) {
      // '@x,y' clicks a point (viewport fractions), anything else the first visible match of a selector
      const target = pre[side === 'ref' ? 0 : 1];
      if (target.startsWith('@')) { const [fx, fy] = target.slice(1).split(',').map(Number); await page.mouse.click(fx * w, fy * h); }
      else await page.locator(target).filter({ visible: true }).first().click();
      await page.waitForTimeout(after);
    }
    for (const p of pairs) {
      const r = await page.evaluate(probe, [p[side], p.text || '', p.within || '']);
      ((rows[p.name] ||= {})[`${w}x${h}`] ||= {})[side] = r;
      if (r) fonts[`${side} ${r.family}`] = `asc ${r.asc.toFixed(3)} desc ${r.desc.toFixed(3)} cap ${r.cap.toFixed(3)}`;
    }
    await page.close();
  }
}
await browser.close();

console.log('fonts (em, from canvas):');
for (const [k, v] of Object.entries(fonts)) console.log(`  ${k.padEnd(34)} ${v}`);
for (const [name, bySize] of Object.entries(rows)) {
  console.log(`\n${name}`);
  for (const [size, { ref, clone }] of Object.entries(bySize)) {
    if (!ref || !clone) { console.log(`  ${size.padEnd(10)} missing on ${!ref ? 'reference' : 'clone'}`); continue; }
    const gap = clone.baseline - ref.baseline;
    const drawn = Math.round(clone.baseline) - Math.round(ref.baseline);
    const lgap = clone.local - ref.local;
    console.log(`  ${drawn ? '!' : ' '} ${size.padEnd(10)} ref ${ref.baseline.toFixed(3).padStart(8)}  clone ${clone.baseline.toFixed(3).padStart(8)}  gap ${gap.toFixed(3).padStart(7)}  drawn ${drawn}  in-section gap ${lgap.toFixed(3).padStart(7)}  (fs ${ref.fs.toFixed(2)}/${clone.fs.toFixed(2)}, lh ${ref.lh}/${clone.lh})`);
  }
}
