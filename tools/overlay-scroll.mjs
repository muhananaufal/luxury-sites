// Can an open overlay (menu, drawer, modal) be scrolled, and does the page stay still under it?
// Opens the overlay on both sides, wheels over it, and reports per side: which element scrolls, its scroll range,
// how far the wheel moved it, how far the page behind moved (equal ranges also mean the overlay ends at the same place).
// A smooth-scroll library that is stopped while an overlay is open can swallow wheel and touch: the scroller
// then reports range > 0 but wheel 0.
//
// Usage: node tools/overlay-scroll.mjs <refUrl> <cloneUrl> --open 'refSel|cloneSel' [--sizes 390x844,375x667]
//          [--at 'x,y' (fraction of the viewport, default 0.5,0.7)] [--wait 6000]
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : dflt; };
const [refUrl, cloneUrl] = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const openSel = opt('--open', null);
if (!refUrl || !cloneUrl || !openSel) throw new Error("usage: overlay-scroll.mjs <ref> <clone> --open 'refSel|cloneSel' [--sizes 390x844]");
const [openRef, openClone] = openSel.includes('|') ? openSel.split('|') : [openSel, openSel];
const sizes = opt('--sizes', '390x844,375x667').split(',').map((s) => s.split('x').map(Number));
const [fx, fy] = opt('--at', '0.5,0.7').split(',').map(Number);
const wait = Number(opt('--wait', 6000));

const measure = async (browser, url, open, w, h) => {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.goto(url, { waitUntil: 'load', timeout: 90000 });
  await page.waitForTimeout(wait);
  await page.locator(open).first().click();
  await page.waitForTimeout(3000);
  // the scroller: the deepest-first element with scrollable overflow and content past its box, under the pointer
  const pick = () => page.evaluate(([x, y]) => {
    let e = document.elementFromPoint(x, y);
    for (; e && e !== document.documentElement; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (/auto|scroll/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 2) break;
    }
    if (!e || e === document.documentElement) return null;
    e.setAttribute('data-overlay-scroller', '');
    return { name: `${e.tagName.toLowerCase()}.${e.className.toString().trim().split(/\s+/).join('.')}`, range: e.scrollHeight - e.clientHeight, top: e.scrollTop };
  }, [w * fx, h * fy]);
  const before = await pick();
  const winBefore = await page.evaluate(() => scrollY);
  await page.mouse.move(w * fx, h * fy);
  for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, 250); await page.waitForTimeout(80); }
  await page.waitForTimeout(1500);
  const after = await page.evaluate(() => {
    const e = document.querySelector('[data-overlay-scroller]');
    if (!e) return null;
    const wheeled = e.scrollTop;
    // the gap between the lowest leaf element and the scroller's bottom once fully scrolled
    e.scrollTop = 1e6;
    const box = e.getBoundingClientRect();
    let low = 0;
    e.querySelectorAll('*').forEach((k) => { const r = k.getBoundingClientRect(); if (!k.children.length && r.width > 0 && r.height > 0 && getComputedStyle(k).visibility !== 'hidden') low = Math.max(low, r.bottom); });
    return { wheeled, gap: box.bottom - low };
  });
  const winAfter = await page.evaluate(() => scrollY);
  await page.close();
  return { before, after, page: winAfter - winBefore };
};

const browser = await chromium.launch({ channel: 'msedge' });
for (const [w, h] of sizes) {
  console.log(`${w}x${h}`);
  for (const [label, url, open] of [['ref  ', refUrl, openRef], ['clone', cloneUrl, openClone]]) {
    const r = await measure(browser, url, open, w, h);
    if (!r.before) { console.log(`  ${label} no scrollable element under the pointer; page moved ${r.page}px`); continue; }
    const flag = r.after.wheeled < Math.min(50, r.before.range) ? '  <- wheel did not scroll it' : '';
    console.log(`  ${label} ${r.before.name.slice(0, 40).padEnd(40)} range ${String(r.before.range).padStart(5)}  wheel moved ${String(Math.round(r.after.wheeled)).padStart(5)}  page moved ${String(r.page).padStart(5)}${flag}`);
  }
}
await browser.close();
