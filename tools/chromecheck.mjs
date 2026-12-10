// Compares page-wide behaviour that box and pixel diffs cannot see: scrollbar styling,
// cursor, text selection, overscroll, smooth-scroll state, and how html/body overflow
// changes over the first seconds (intro scroll locks).
// Usage: node tools/chromecheck.mjs <origUrl> <cloneUrl> [w] [h]
import { chromium } from 'playwright-core';

const [origUrl, cloneUrl, w = '1440', h = '900'] = process.argv.slice(2);
if (!cloneUrl) throw new Error('usage: chromecheck.mjs <origUrl> <cloneUrl> [w] [h]');
const times = [500, 1500, 3000, 6000];

const snapshot = () => {
  const de = document.documentElement;
  const b = document.body;
  const g = (el, k) => getComputedStyle(el)[k];
  const pseudo = (sel) => {
    const out = [];
    for (const sheet of document.styleSheets) {
      let list;
      try { list = sheet.cssRules; } catch { continue; }
      for (const r of list) if (r.selectorText && r.selectorText.includes(sel)) out.push(r.style.cssText);
    }
    return out.sort().join(' ; ') || '-';
  };
  return {
    'html overflow': g(de, 'overflow'),
    'body overflow': g(b, 'overflow'),
    'html classes': [...de.classList].filter((c) => /lenis|lock|no-?scroll/.test(c)).join(' ') || '-',
    'scrollbar-width': `${g(de, 'scrollbarWidth')} / ${g(b, 'scrollbarWidth')}`,
    '::-webkit-scrollbar': pseudo('::-webkit-scrollbar'),
    '::selection': pseudo('::selection'),
    'body cursor': g(b, 'cursor'),
    'body user-select': g(b, 'userSelect'),
    'overscroll-behavior': `${g(de, 'overscrollBehavior')} / ${g(b, 'overscrollBehavior')}`,
    'scroll-behavior': g(de, 'scrollBehavior'),
    'font-smoothing': g(b, 'webkitFontSmoothing'),
    'tap-highlight': g(b, 'webkitTapHighlightColor'),
    'body background': g(b, 'backgroundColor'),
  };
};

const run = async (browser, url) => {
  const page = await browser.newPage({ viewport: { width: +w, height: +h } });
  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'commit' });
  const series = {};
  for (const t of times) {
    await page.waitForTimeout(Math.max(0, t - (Date.now() - t0)));
    series[t] = await page.evaluate(snapshot).catch(() => null);
  }
  await page.close();
  return series;
};

const browser = await chromium.launch({ channel: 'msedge' });
const a = await run(browser, origUrl);
const b = await run(browser, cloneUrl);
await browser.close();

let bad = 0;
const keys = Object.keys(a[times.at(-1)] ?? b[times.at(-1)]);
for (const k of keys) {
  for (const t of times) {
    const va = a[t]?.[k];
    const vb = b[t]?.[k];
    if (va === vb) continue;
    bad++;
    console.log(`${k.padEnd(20)} @${String(t).padStart(4)}ms  reference: ${va}\n${''.padEnd(31)}study:     ${vb}`);
  }
}
console.log(`\n${bad} differences`);
process.exitCode = bad ? 1 : 0;
