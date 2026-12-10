// Compares the advance width of sample strings in the reference page's own fonts against
// candidate Google Fonts, to pick substitutes whose metrics wrap text the same way.
// Usage: node tools/fontwidth.mjs <refUrl> <refFamily> <candidate1,candidate2,...>
import { chromium } from 'playwright-core';

const [refUrl, refFamily, candArg] = process.argv.slice(2);
if (!candArg) throw new Error('usage: fontwidth.mjs <refUrl> <refFamily> <cand1,cand2,...>');
const candidates = candArg.split(',');
const samples = process.env.SAMPLES ? process.env.SAMPLES.split('|') : [
  'WHERE HOURS LINGER',
  'A PRIVATE HIDEAWAY BY THE SEA',
  'Wellness & Fitness',
  'abcdefghijklmnopqrstuvwxyz',
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
];

const measure = (page, family) => page.evaluate(({ family, samples }) => {
  const span = document.createElement('span');
  span.style.cssText = `position:absolute;left:0;top:0;white-space:nowrap;font-size:100px;letter-spacing:0;font-family:${family}`;
  document.body.appendChild(span);
  const out = samples.map((s) => { span.textContent = s; return +(span.getBoundingClientRect().width / 100).toFixed(3); });
  span.remove();
  return out;
}, { family, samples });

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(refUrl, { waitUntil: 'load' });
await page.waitForTimeout(3000);
// some reference faces are registered by a stylesheet that only arrives after scrolling
await page.mouse.move(700, 450);
for (let i = 0; i < 20; i++) { await page.mouse.wheel(0, 200); await page.waitForTimeout(60); }
const bare = refFamily.replace(/["']/g, '');
await page.waitForFunction((fam) => [...document.fonts].some((f) => f.family.replace(/["']/g, '') === fam && f.status === 'loaded'), bare, { timeout: 30000 });
const ref = await measure(page, refFamily);
console.log(`${'reference'.padEnd(22)} ${ref.join('  ')}`);

const fam = candidates.map((c) => `family=${c.replace(/ /g, '+')}`).join('&');
await page.setContent(`<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${fam}&display=block"><body>${candidates.map((c) => `<span style="font-family:'${c}'">x</span>`).join('')}</body>`);
await page.waitForTimeout(2500);
await page.evaluate(() => document.fonts.ready);
for (const c of candidates) {
  const v = await measure(page, `'${c}'`);
  const ratio = v.map((x, i) => (x / ref[i]).toFixed(3));
  console.log(`${c.padEnd(22)} ${v.join('  ')}   ratio ${ratio.join(' ')}`);
}
await browser.close();
