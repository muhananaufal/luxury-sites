// Phone menu check: at 390x844 the menu shows three 68px rows beside a 70px rail,
// tapping a row title opens it in place (reference: 66.667vh - 16.87px tall) and closes the others.
// Usage: node tools/menu-mobile-check.mjs <page url>   (exit 1 on any failure)
import { chromium } from 'playwright-core';

const url = process.argv[2];
if (!url) { console.error('usage: node tools/menu-mobile-check.mjs <page url>'); process.exit(2); }

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
// the home header only shows once the page has moved, as on the reference
await page.mouse.move(200, 400);
for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(30); }
await page.waitForTimeout(1500);
await page.click('#menuBtn');
await page.waitForTimeout(2000);

const rows = () => page.$$eval('.mcol', (els) => els.map((e) => {
  const r = e.getBoundingClientRect();
  return { x: Math.round(r.left), y: Math.round(r.top), h: Math.round(r.height) };
}));
const failures = [];
const expect = (ok, msg) => { if (!ok) failures.push(msg); };

const closed = await rows();
expect(closed.length === 3, `expected 3 menu rows, got ${closed.length}`);
closed.forEach((r, i) => {
  expect(r.h === 68, `row ${i + 1} closed height ${r.h}, expected 68`);
  expect(r.x === 70, `row ${i + 1} x ${r.x}, expected 70`);
  expect(r.y === 60 + i * 68, `row ${i + 1} y ${r.y}, expected ${60 + i * 68}`);
});
const rail = await page.$eval('.mside', (e) => { const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; });
expect(rail.w === 70 && rail.h === 784, `side rail ${rail.w}x${rail.h}, expected 70x784`);

const openHeight = Math.round(844 * 0.66667 - 16.87);
for (const [i, name] of ['Hotel', 'Stay'].entries()) {
  await page.locator('.mcol .mtitle', { hasText: name }).click();
  await page.waitForTimeout(2200);
  const now = await rows();
  now.forEach((r, k) => {
    const want = k === i ? openHeight : 68;
    expect(Math.abs(r.h - want) <= 1, `after tapping ${name}: row ${k + 1} height ${r.h}, expected ${want}`);
  });
}

await browser.close();
if (failures.length) { console.log(failures.join('\n')); console.log(`FAIL: ${failures.length} problem(s)`); process.exit(1); }
console.log('PASS: phone menu rows and in-place opening match');
