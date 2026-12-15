// Compares every visible text block of a reference page with the clone at the same spot.
// Blocks are paired by position (largest overlap), not by wording, because the clone's copy is original.
// Reports: font size, line height, letter spacing, weight, colour (with inherited opacity), x/y/width/height.
//
// Usage: node tools/text-compare.mjs <referenceUrl> <cloneUrl> [widths=1440,1024,390] [--menu]
//   --menu  also opens the menu panel (button with aria-expanded) and compares its text.
//   --open 'refSel|cloneSel'  opens the menu by clicking these instead of guessing the button (a div.btn has no aria).
//   --height n  viewport height (default 900); sizes in vh-like units only show up when heights are tried too.
import { chromium } from 'playwright-core';

const [refUrl, cloneUrl, widthArg = '1440,1024,390', ...flags] = process.argv.slice(2);
if (!refUrl || !cloneUrl) throw new Error('usage: text-compare.mjs <referenceUrl> <cloneUrl> [widths] [--menu]');
const widths = widthArg.split(',').map(Number);
const flag = (k, d) => { const i = flags.indexOf(k); return i >= 0 ? flags[i + 1] : d; };
const openSel = flag('--open', null);
const withMenu = flags.includes('--menu') || !!openSel;
const height = Number(flag('--height', 900));
const TOL = { pos: 2, size: 2, font: 0.5, ls: 0.3, color: 12, alpha: 0.08 };

// runs in the page: collects text blocks in page coordinates
function collect([menuOnly, inView]) {
  const blockish = (d) => !/^inline/.test(d) && d !== 'contents';
  const seen = new Set();
  const out = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent.trim()) continue;
    let el = n.parentElement;
    if (!el || /^(STYLE|SCRIPT|NOSCRIPT|TEXT|TSPAN)$/.test(el.tagName) || el.closest('svg')) continue;
    while (el.parentElement && !blockish(getComputedStyle(el).display)) el = el.parentElement;
    if (seen.has(el)) continue;
    seen.add(el);
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    if (inView && (r.bottom < 0 || r.top > innerHeight)) continue;
    if (!el.dataset.tcid) el.dataset.tcid = String(Math.random()).slice(2);
    const s = getComputedStyle(el);
    let alpha = 1;
    let hidden = false;
    for (let a = el; a; a = a.parentElement) {
      const cs = getComputedStyle(a);
      alpha *= Number(cs.opacity);
      if (cs.visibility === 'hidden' || cs.display === 'none') hidden = true;
    }
    if (hidden || alpha < 0.02) continue;
    // a roll link shows one of two stacked copies: skip any copy that a clipping ancestor hides
    let clipped = false;
    for (let a = el.parentElement; a && !clipped; a = a.parentElement) {
      const as = getComputedStyle(a);
      if (as.overflow === 'visible' || as.display === 'contents') continue;
      const c = a.getBoundingClientRect();
      if (c.width === 0 && c.height === 0) continue;
      if (r.top >= c.bottom - 1 || r.bottom <= c.top + 1 || r.left >= c.right - 1 || r.right <= c.left + 1) clipped = true;
    }
    if (clipped) continue;
    // covered by something else on top (a menu panel over the header): not visible, so not compared
    const cx = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2));
    const cy = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2));
    if (r.top < innerHeight && r.bottom > 0) {
      const top = document.elementFromPoint(cx, cy);
      // walk up from the topmost element: any painted box on the way that is not an ancestor of this text covers it
      let opaque = false;
      if (top && !el.contains(top) && !top.closest('.base-cursor, .cursor')) {
        for (let x = top; x && !x.contains(el); x = x.parentElement) {
          if ((getComputedStyle(x).backgroundColor !== 'rgba(0, 0, 0, 0)' || /^(IMG|VIDEO|CANVAS)$/.test(x.tagName)) && +getComputedStyle(x).opacity > 0.02 && getComputedStyle(x).visibility !== 'hidden') { opaque = true; break; }
        }
      }
      if (opaque) continue;
    }
    const fixed = (() => { for (let a = el; a; a = a.parentElement) if (getComputedStyle(a).position === 'fixed') return true; return false; })();
    if (fixed !== menuOnly) continue;
    const m = s.color.match(/[\d.]+/g).map(Number);
    out.push({
      id: el.dataset.tcid,
      text: el.textContent.trim().replace(/\s+/g, ' ').slice(0, 40),
      x: r.left, y: r.top + (fixed ? 0 : scrollY), w: r.width, h: r.height, fixed,
      size: parseFloat(s.fontSize), lh: s.lineHeight === 'normal' ? NaN : parseFloat(s.lineHeight),
      ls: s.letterSpacing === 'normal' ? 0 : parseFloat(s.letterSpacing), weight: s.fontWeight,
      rgb: m.slice(0, 3), a: (m[3] ?? 1) * alpha, family: s.fontFamily.split(',')[0].replace(/"/g, ''),
      upper: s.textTransform,
    });
  }
  return out;
}

async function snapshot(browser, url, width, menu, side) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(url, { waitUntil: 'load', timeout: 90000 });
  await page.waitForTimeout(3000);
  if (!menu) {
    // pages hide elements again once they leave the screen, so each block is read while it is on screen:
    // step down a screen at a time, let the appear effects play, keep the most visible reading of each block
    const fixedBlocks = await page.evaluate(collect, [true, false]);
    const byId = new Map();
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.mouse.move(width / 2, 450);
    for (let y = 0; y < h; y += 600) {
      await page.evaluate((y) => (typeof window.lenis?.scrollTo === "function" ? window.lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y)), y);
      await page.mouse.wheel(0, 1);
      await page.waitForTimeout(1400);
      for (const b of await page.evaluate(collect, [false, true])) {
        const prev = byId.get(b.id);
        if (!prev || b.a > prev.a + 0.01) byId.set(b.id, b);
      }
    }
    await page.close();
    return [...fixedBlocks, ...byId.values()];
  }
  if (openSel) {
    await page.waitForTimeout(5000);
    await page.locator(openSel.split('|')[side === 'ref' ? 0 : 1]).first().click();
    await page.waitForTimeout(2800);
    const blocks = await page.evaluate(collect, [true, false]);
    await page.close();
    return blocks;
  }
  // the clone's menu button carries aria-expanded; the reference's is found by its MENU label
  const spot = await page.evaluate(() => {
    const btn = document.querySelector('[aria-expanded]');
    const visible = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.top < 120; };
    // the reference's button: its MENU label, or on phones (icon only) the first clickable thing in the top-left corner
    const el = btn || [...document.querySelectorAll('body *')].find((e) => !e.children.length && /^menu$/i.test(e.textContent.trim()) && visible(e))
      || [...document.querySelectorAll('body *')].find((e) => getComputedStyle(e).cursor === 'pointer' && visible(e) && e.getBoundingClientRect().left < 100);
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  await page.mouse.click(spot.x, spot.y);
  await page.waitForTimeout(2500);
  const blocks = await page.evaluate(collect, [true, false]);
  await page.close();
  return blocks;
}

const overlap = (a, b) => {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? (w * h) / Math.max(a.w * a.h, b.w * b.h) : 0;
};
const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

const browser = await chromium.launch({ channel: 'msedge' });
let total = 0;
for (const width of widths) {
  for (const menu of withMenu ? [false, true] : [false]) {
    const [ref, clone] = await Promise.all([snapshot(browser, refUrl, width, menu, 'ref'), snapshot(browser, cloneUrl, width, menu, 'clone')]);
    const used = new Set();
    const rows = [];
    for (const o of ref) {
      let best = null; let score = 0;
      clone.forEach((c, i) => {
        if (used.has(i) || c.fixed !== o.fixed) return;
        const s = overlap(o, c) || (near(o, c) < 24 ? 0.01 : 0);
        if (s > score) { score = s; best = i; }
      });
      if (best === null) { rows.push(`  MISSING  y${Math.round(o.y)} x${Math.round(o.x)} ${o.size}px "${o.text}"`); continue; }
      used.add(best);
      const c = clone[best];
      const d = [];
      if (Math.abs(o.size - c.size) > TOL.font) d.push(`size ${o.size}→${c.size}`);
      if (Math.abs((o.lh || o.size * 1.2) - (c.lh || c.size * 1.2)) > TOL.font) d.push(`lh ${o.lh}→${c.lh}`);
      if (Math.abs(o.ls - c.ls) > TOL.ls) d.push(`ls ${o.ls}→${c.ls}`);
      if (o.upper !== c.upper) d.push(`case ${o.upper}→${c.upper}`);
      if (o.weight !== c.weight) d.push(`weight ${o.weight}→${c.weight}`);
      if (o.rgb.some((v, i) => Math.abs(v - c.rgb[i]) > TOL.color)) d.push(`rgb ${o.rgb}→${c.rgb}`);
      if (Math.abs(o.a - c.a) > TOL.alpha) d.push(`alpha ${o.a.toFixed(2)}→${c.a.toFixed(2)}`);
      if (Math.abs(o.x - c.x) > TOL.pos) d.push(`x ${Math.round(o.x)}→${Math.round(c.x)}`);
      if (Math.abs(o.y - c.y) > TOL.pos) d.push(`y ${Math.round(o.y)}→${Math.round(c.y)}`);
      if (Math.abs(o.h - c.h) > TOL.size) d.push(`h ${Math.round(o.h)}→${Math.round(c.h)}`);
      if (Math.abs(o.w - c.w) > TOL.size && o.w < width - 100) d.push(`w ${Math.round(o.w)}→${Math.round(c.w)}`);
      if (d.length) rows.push(`  y${Math.round(o.y)} "${o.text}" | "${c.text}" :: ${d.join(', ')}`);
    }
    clone.forEach((c, i) => { if (!used.has(i)) rows.push(`  EXTRA    y${Math.round(c.y)} x${Math.round(c.x)} ${c.size}px "${c.text}"`); });
    total += rows.length;
    console.log(`== ${width}px${menu ? ' menu open' : ''}: ${ref.length} reference blocks, ${clone.length} clone blocks, ${rows.length} differences`);
    rows.forEach((r) => console.log(r));
  }
}
await browser.close();
process.exitCode = total ? 1 : 0;
