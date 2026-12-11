// Compares how many lines each text block wraps to, reference vs clone, at many viewport widths. Our own copy is
// different from the reference's, so a paragraph can wrap to one line more at some width and push the whole page
// down without any box rule being wrong; this finds those.
//
// Blocks are paired by their class path (tag.class of the block and its ancestors, plus the index among blocks with
// the same path), which works because the clones keep the reference's class names.
// Lines are counted from the text's own line boxes, so padding and script-split spans don't matter.
//
// Usage: node tools/line-count.mjs <refUrl> <cloneUrl> [--sizes 375x812,390x844,...] [--within selector] [--wait 5000]
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
const [refUrl, cloneUrl] = args;
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
if (!cloneUrl) throw new Error('usage: line-count.mjs <refUrl> <cloneUrl> [--sizes WxH,...] [--within sel]');
const sizes = opt('--sizes', '375x812,390x844,430x932,768x1024,1024x768,1280x800,1440x900,1920x1080,2560x1300').split(',').map((s) => s.split('x').map(Number));
const within = opt('--within', 'body');

const collect = (within) => {
  const blocks = document.querySelectorAll(`${within} p, ${within} h1, ${within} h2, ${within} h3, ${within} h4, ${within} h5, ${within} h6, ${within} li, ${within} label, ${within} blockquote`);
  const seen = new Map();
  const out = {};
  const name = (e) => `${e.tagName.toLowerCase()}${e.classList.length ? `.${[...e.classList].filter((c) => !/^(active|is-|on$|in-view|visible|split)/.test(c)).slice(0, 2).join('.')}` : ''}`;
  for (const e of blocks) {
    if (e.parentElement.closest('p, h1, h2, h3, h4, h5, h6, li, label, blockquote')) continue;
    const s = getComputedStyle(e);
    const r = e.getBoundingClientRect();
    if (s.display === 'none' || s.visibility === 'hidden' || r.height < 2 || !e.textContent.trim()) continue;
    // count lines from the drawn text itself: distinct line boxes of every text node (padding and nested spans
    // don't count), clustered by half a font size
    const tops = [];
    const walker = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      if (!t.textContent.trim()) continue;
      const rg = document.createRange(); rg.selectNodeContents(t);
      for (const q of rg.getClientRects()) if (q.width > 0.5) tops.push(q.top + q.height / 2);
    }
    tops.sort((a, b) => a - b);
    const half = parseFloat(s.fontSize) / 2;
    let lines = 0; let last = -Infinity;
    for (const y of tops) { if (y - last > half) lines++; last = y; }
    const path = [];
    for (let a = e; a && a !== document.body && path.length < 2; a = a.parentElement) path.unshift(name(a));
    const key = path.join(' > ');
    const n = seen.get(key) || 0; seen.set(key, n + 1);
    out[`${key} #${n}`] = { lines, text: e.textContent.trim().replace(/\s+/g, ' ').slice(0, 40) };
  }
  return out;
};

const browser = await chromium.launch({ channel: 'msedge' });
const table = {};
for (const [w, h] of sizes) {
  for (const [side, url] of [['ref', refUrl], ['cln', cloneUrl]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.goto(url, { waitUntil: 'load', timeout: 90000 });
    await page.waitForTimeout(Number(opt('--wait', 5000)));
    const got = await page.evaluate(collect, within);
    for (const [k, v] of Object.entries(got)) { (table[k] ||= {}); (table[k][w] ||= {})[side] = v; }
    await page.close();
  }
}
await browser.close();

let bad = 0;
for (const [key, byW] of Object.entries(table)) {
  const diffs = Object.entries(byW).filter(([, v]) => v.ref && v.cln && v.ref.lines !== v.cln.lines);
  if (!diffs.length) continue;
  bad++;
  const any = Object.values(byW).find((v) => v.ref && v.cln);
  console.log(`${key}\n    "${any.ref.text}" | "${any.cln.text}"\n    ${diffs.map(([w, v]) => `${w}: ${v.ref.lines}→${v.cln.lines}`).join('  ')}`);
}
const unpaired = Object.entries(table).filter(([, byW]) => !Object.values(byW).some((v) => v.ref && v.cln)).length;
console.log(`${bad} blocks wrap differently; ${unpaired} blocks found on one side only (not compared)`);
