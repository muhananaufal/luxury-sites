// Lists the paint effects a page uses (blur behind glass, filters, blend modes, masks, clip paths, shadows,
// rounded corners, backface/perspective) on the reference and on the clone, so one that the clone lacks
// cannot hide behind a matching layout. Effects are grouped by property and value, with the elements using them.
//
// Usage: node tools/effect-scan.mjs <referenceUrl> <cloneUrl> [--width 1440] [--height 900] [--menu 'refSel|cloneSel']
//   --menu  clicks these first and scans with the menu open as well.
import { chromium } from 'playwright-core';

const [refUrl, cloneUrl, ...flags] = process.argv.slice(2);
if (!refUrl || !cloneUrl) throw new Error('usage: effect-scan.mjs <referenceUrl> <cloneUrl> [--width n] [--height n] [--menu sel|sel]');
const flag = (k, d) => { const i = flags.indexOf(k); return i >= 0 ? flags[i + 1] : d; };
const width = Number(flag('--width', 1440));
const height = Number(flag('--height', 900));
const menu = flag('--menu', null);

const PROPS = {
  backdropFilter: 'none', filter: 'none', mixBlendMode: 'normal', clipPath: 'none', maskImage: 'none',
  boxShadow: 'none', textShadow: 'none', borderRadius: '0px', backfaceVisibility: 'visible', perspective: 'none', isolation: 'auto',
};

// runs in the page: every element with a non-default value, keyed by property, then by value
function scan(props) {
  const out = {};
  const name = (e) => `${e.tagName.toLowerCase()}${e.classList.length ? '.' + [...e.classList].slice(0, 2).join('.') : ''}`;
  for (const e of document.querySelectorAll('body *')) {
    const s = getComputedStyle(e);
    if (s.display === 'none') continue;
    for (const [p, def] of Object.entries(props)) {
      const v = s[p] ?? s['webkit' + p[0].toUpperCase() + p.slice(1)];
      if (v == null || v === def || v === '' || (p === 'maskImage' && v === 'none')) continue;
      // same meaning, different spelling: 3.333% vs 3.33%, 0% vs 0px
      const norm = v.replace(/-?\d*\.?\d+/g, (n) => String(Math.round(parseFloat(n) * 100) / 100)).replace(/\b0(px|%)/g, '0');
      const k = `${p}: ${norm}`;
      (out[k] ??= []).push(name(e));
      if (p === 'backfaceVisibility') out[k][out[k].length - 1] += `(${(e.textContent || '').trim().slice(0, 12)})`;
    }
  }
  return out;
}

async function read(browser, url, side) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(url, { waitUntil: 'load', timeout: 90000 });
  await page.waitForTimeout(6000);
  // scroll through once so lazily built parts exist
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < h; y += 700) { await page.evaluate((y) => scrollTo(0, y), y); await page.waitForTimeout(150); }
  const all = await page.evaluate(scan, PROPS);
  if (menu) {
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(800);
    await page.locator(menu.split('|')[side === 'ref' ? 0 : 1]).first().click();
    await page.waitForTimeout(2500);
    for (const [k, v] of Object.entries(await page.evaluate(scan, PROPS))) all[k] = [...new Set([...(all[k] ?? []), ...v])];
  }
  await page.close();
  return all;
}

const browser = await chromium.launch({ channel: 'msedge' });
const [ref, clone] = await Promise.all([read(browser, refUrl, 'ref'), read(browser, cloneUrl, 'clone')]);
await browser.close();

const prop = (k) => k.slice(0, k.indexOf(':'));
const byProp = (o) => { const m = {}; for (const k of Object.keys(o)) (m[prop(k)] ??= []).push(k); return m; };
const rp = byProp(ref); const cp = byProp(clone);
let gaps = 0;
for (const p of Object.keys(PROPS)) {
  const rk = rp[p] ?? []; const ck = cp[p] ?? [];
  if (!rk.length && !ck.length) continue;
  console.log(`== ${p}`);
  for (const k of rk) {
    const mark = clone[k] ? '  same ' : '! ref  ';
    if (!clone[k]) gaps++;
    console.log(`${mark}${k.slice(p.length + 2)}  [${ref[k].length}] ${ref[k].slice(0, 12).join(', ')}${clone[k] ? `  | clone [${clone[k].length}] ${clone[k].slice(0, 3).join(', ')}` : ''}`);
  }
  for (const k of ck) if (!ref[k]) { gaps++; console.log(`! clone ${k.slice(p.length + 2)}  [${clone[k].length}] ${clone[k].slice(0, 12).join(', ')}`); }
}
console.log(`${gaps} values used on one side only`);
process.exitCode = gaps ? 1 : 0;
