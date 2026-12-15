// Finds every scroll-linked (scrubbed) style on a page: jumps through the page in fixed steps, lets it settle, and
// records each visible element's transform, opacity, clip-path, filter and mask; an element whose value follows the
// scroll position is listed with its section, the scroll range (as the section's top in viewport heights) over which it
// changes, and its values at the start, middle and end of that range. Animations that play once (reveals) settle to
// one value and drop out; what remains is scrubbed. Run on the reference and on the clone and compare the lists.
//
// Usage: node tools/scrub-map.mjs <url> [--width 1440] [--height 900] [--step 100] [--settle 250] [--wait 6000]
//          [--skip 'selector,selector']  (elements to leave out, e.g. marquees that move on their own)
//          [--detail 'selector']  (also print every recorded value of the matching elements, with the scroll position)
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : dflt; };
const url = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
if (!url) throw new Error('usage: scrub-map.mjs <url> [--width 1440] [--height 900] [--step 100]');
const W = Number(opt('--width', 1440)); const H = Number(opt('--height', 900));
const step = Number(opt('--step', 100)); const settle = Number(opt('--settle', 250));
const wait = Number(opt('--wait', 6000)); const skip = opt('--skip', ''); const detail = opt('--detail', '');

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: W, height: H } });
await page.goto(url, { waitUntil: process.env.GOTO || 'load', timeout: 90000 });
await page.waitForTimeout(wait);
const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
await page.evaluate((skipSel) => {
  const props = ['transform', 'opacity', 'clipPath', 'filter', 'maskImage'];
  const skipEls = skipSel ? [...document.querySelectorAll(skipSel)] : [];
  const els = [...document.body.querySelectorAll('*')].filter((e) => !(e.closest('svg') && e.tagName !== 'svg')
    && !['SCRIPT', 'STYLE', 'OPTION', 'SELECT', 'BR'].includes(e.tagName) && !skipEls.some((s) => s.contains(e)));
  window.__sm = { els, props, seen: els.map(() => props.map(() => [])) };
}, skip);
for (let y = 0; y <= max; y += step) {
  await page.evaluate((yy) => (typeof window.lenis?.scrollTo === "function" ? window.lenis.scrollTo(yy, { immediate: true }) : scrollTo(0, yy)), y);
  await page.waitForTimeout(settle);
  await page.evaluate((yy) => {
    const { els, props, seen } = window.__sm;
    els.forEach((e, i) => {
      const r = e.getBoundingClientRect();
      if (r.bottom < -innerHeight || r.top > 2 * innerHeight) return;
      const c = getComputedStyle(e);
      props.forEach((p, k) => {
        const v = c[p];
        const list = seen[i][k];
        if (!list.length || list[list.length - 1][1] !== v) list.push([yy, v]);
      });
    });
  }, y);
}
const found = await page.evaluate(([H, det]) => {
  const { els, props, seen } = window.__sm;
  const out = [];
  const detEls = det ? new Set(document.querySelectorAll(det)) : new Set();
  els.forEach((e, i) => props.forEach((p, k) => {
    const list = seen[i][k];
    // scrubbed: at least three different values at different scroll positions
    if (list.length < 3) return;
    const sec = e.closest('section, footer, header') || document.body;
    const secTop = sec.getBoundingClientRect().top + scrollY;
    const at = (yy) => ((secTop - yy) / H).toFixed(2);
    const mid = list[Math.floor(list.length / 2)];
    out.push({
      sec: `${sec.tagName.toLowerCase()}.${String(sec.className).split(' ')[0]}`,
      name: `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]}`,
      prop: p, n: list.length,
      detail: detEls.has(e) ? list.map(([yy, v]) => `scroll ${String(yy).padStart(6)} (section top ${at(yy)}vh)  ${v.replace(/linear-gradient\(0deg, /, 'lg(').slice(0, 90)}`) : null,
      line: `${p} ${list.length} values, section top ${at(list[0][0])}vh → ${at(list[list.length - 1][0])}vh: ${list[0][1].slice(0, 46)} | ${mid[1].slice(0, 46)} | ${list[list.length - 1][1].slice(0, 46)}`,
    });
  }));
  return out;
}, [H, detail]);
await browser.close();
// collapse identical lines (a row of words all moving the same way) into one with a count
const groups = new Map();
for (const f of found) {
  // elements asked for in --detail stay one per line, so siblings with the same class can be told apart
  const key = f.detail ? `${f.sec}|${f.name}|${f.prop}|${groups.size}` : `${f.sec}|${f.name}|${f.prop}`;
  const g = groups.get(key) || { ...f, count: 0 };
  g.count++;
  groups.set(key, g);
}
let last = '';
console.log(`${url} at ${W}x${H}: ${groups.size} scrubbed styles`);
for (const g of groups.values()) {
  if (g.sec !== last) { console.log(`\n${g.sec}`); last = g.sec; }
  console.log(`  ${g.name}${g.count > 1 ? ` x${g.count}` : ''}  ${g.line}`);
  if (g.detail) g.detail.forEach((d) => console.log(`      ${d}`));
}
