// Compares layout boxes and key computed styles of paired elements on two pages.
// Transforms and transitions are neutralised first, so the comparison is about layout only.
// Usage: node tools/boxdiff.mjs <pairs.json> <origUrl> <cloneUrl> <w> <h> [tolerancePx]
import fs from 'node:fs';
import { chromium } from 'playwright-core';
import { settle } from './settle.mjs';

const [pairsFile, origUrl, cloneUrl, w, h, tolArg] = process.argv.slice(2);
if (!cloneUrl) throw new Error('usage: boxdiff.mjs <pairs.json> <origUrl> <cloneUrl> <w> <h> [tol]');
const tol = Number(tolArg ?? 1);
const pairs = JSON.parse(fs.readFileSync(pairsFile, 'utf8'));
const props = ['fontSize', 'lineHeight', 'letterSpacing', 'fontWeight', 'color', 'backgroundColor', 'textAlign'];

const measure = async (page, url, side) => {
  await page.goto(url, { waitUntil: 'load' });
  await settle(page);
  await page.addStyleTag({ content: '*,*::before,*::after{transform:none!important;transition:none!important;animation:none!important}' });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  return page.evaluate(({ pairs, side, props }) => pairs.map((p) => {
    const el = document.querySelector(p[side]);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return { box: [r.left, r.top + scrollY, r.width, r.height].map((v) => Math.round(v * 10) / 10), st: Object.fromEntries(props.map((k) => [k, cs[k]])) };
  }), { pairs, side, props });
};

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: +w, height: +h } });
const a = await measure(page, origUrl, 'orig');
const b = await measure(page, cloneUrl, 'clone');
await browser.close();

let bad = 0;
pairs.forEach((p, i) => {
  const o = a[i];
  const c = b[i];
  if (!o || !c) { bad++; console.log(`MISSING ${p.name}: orig=${!!o} clone=${!!c}`); return; }
  const d = o.box.map((v, k) => Math.round((c.box[k] - v) * 10) / 10);
  const boxOff = d.some((v) => Math.abs(v) > tol);
  const textChecks = p.text ? props.filter((k) => o.st[k] !== c.st[k] && !(p.ignore || []).includes(k)) : [];
  if (!boxOff && !textChecks.length) return;
  bad++;
  const parts = [];
  if (boxOff) parts.push(`box orig[${o.box}] clone[${c.box}] d[x${d[0]} y${d[1]} w${d[2]} h${d[3]}]`);
  for (const k of textChecks) parts.push(`${k} ${o.st[k]} -> ${c.st[k]}`);
  console.log(`${p.name}: ${parts.join(' | ')}`);
});
console.log(`\n${bad} of ${pairs.length} pairs differ (tolerance ${tol}px)`);
process.exitCode = bad ? 1 : 0;
