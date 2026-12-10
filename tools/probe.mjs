// Observes runtime behaviour of a page: class mutations (with scroll position
// and element position at that moment) while scrolling with the mouse wheel,
// plus transform samples of selected elements.
// Usage: node tools/probe.mjs <url> <width> <height> <outFile> [sampleSelectorsCsv]
import { chromium } from 'playwright-core';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const [url, w, h, outFile, sampleCsv = ''] = process.argv.slice(2);
if (!url || !w || !h || !outFile) {
  console.error('usage: node tools/probe.mjs <url> <width> <height> <outFile> [sampleSelectorsCsv]');
  process.exit(2);
}
const sampleSelectors = sampleCsv ? sampleCsv.split(',') : [];

const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) }, deviceScaleFactor: 1 });
  await page.addInitScript(() => {
    window.__log = [];
    window.__t0 = performance.now();
    const label = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '')
      + '.' + String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className).trim().split(/\s+/).slice(0, 4).join('.');
    const start = () => {
      new MutationObserver((muts) => {
        for (const m of muts) {
          if (m.type !== 'attributes' || m.attributeName !== 'class') continue;
          const el = m.target;
          const now = String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className);
          const before = (m.oldValue || '').split(/\s+/);
          const after = now.split(/\s+/);
          const added = after.filter((c) => c && !before.includes(c));
          const removed = before.filter((c) => c && !after.includes(c));
          if (!added.length && !removed.length) continue;
          const r = el.getBoundingClientRect();
          window.__log.push({
            t: Math.round(performance.now() - window.__t0), y: Math.round(scrollY),
            el: label(el), added, removed, top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height),
          });
        }
      }).observe(document.documentElement, { attributes: true, attributeOldValue: true, subtree: true, attributeFilter: ['class'] });
    };
    if (document.documentElement) start(); else document.addEventListener('readystatechange', start, { once: true });
  });

  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(6000);
  await page.mouse.move(Number(w) / 2, Number(h) / 2);

  const samples = [];
  const sample = async () => {
    samples.push(await page.evaluate((sels) => ({
      t: Math.round(performance.now() - window.__t0), y: Math.round(scrollY),
      v: sels.map((s) => [...document.querySelectorAll(s)].slice(0, 6).map((el) => {
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), tf: getComputedStyle(el).transform, op: getComputedStyle(el).opacity };
      })),
    }), sampleSelectors));
  };

  const docH = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let i = 0; i < 400; i++) {
    await page.mouse.wheel(0, 100);
    await page.waitForTimeout(60);
    if (sampleSelectors.length && i % 2 === 0) await sample();
    const y = await page.evaluate(() => scrollY + innerHeight);
    if (y >= docH - 2) break;
  }
  await page.waitForTimeout(2500);
  // Scroll back up to observe header / reverse behaviour.
  for (let i = 0; i < 30; i++) { await page.mouse.wheel(0, -100); await page.waitForTimeout(60); }
  await page.waitForTimeout(1500);

  const log = await page.evaluate(() => window.__log);
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, JSON.stringify({ viewport: [Number(w), Number(h)], docH, log, samples }, null, 1));
  console.log(`mutations=${log.length} samples=${samples.length} -> ${outFile}`);
} finally {
  await browser.close();
}
