// Walks both pages from top to bottom at the same scroll positions and saves one side-by-side image per step
// (reference left, clone right), so every screen of the page gets looked at, not only the parts a script measures.
//
// Usage: node tools/side-scroll.mjs <referenceUrl> <cloneUrl> <outDir> [--width 1440] [--height 900] [--step 0.8]
//        [--scale 0.5] [--from 0] [--to end] [--settle 1600]
//   --step   fraction of the viewport height between shots
//   --scale  shrink factor of the saved image (both halves)
//   --settle ms to wait after each scroll so reveal effects finish
import { chromium } from 'playwright-core';
import { PNG } from 'pngjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [refUrl, cloneUrl, outDir, ...flags] = process.argv.slice(2);
if (!refUrl || !cloneUrl || !outDir) throw new Error('usage: side-scroll.mjs <referenceUrl> <cloneUrl> <outDir> [--width n] [--height n] [--step f] [--scale f]');
const flag = (k, d) => { const i = flags.indexOf(k); return i >= 0 ? flags[i + 1] : d; };
const width = Number(flag('--width', 1440));
const height = Number(flag('--height', 900));
const step = Number(flag('--step', 0.8));
const scale = Number(flag('--scale', 0.5));
const from = Number(flag('--from', 0));
const settle = Number(flag('--settle', 1600));
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ channel: 'msedge' });
const open = async (url) => {
  const p = await browser.newPage({ viewport: { width, height } });
  await p.goto(url, { waitUntil: 'load', timeout: 90000 });
  await p.waitForTimeout(6000);
  await p.mouse.move(width / 2, height / 2);
  return p;
};
const [ref, clone] = await Promise.all([open(refUrl), open(cloneUrl)]);
const heights = await Promise.all([ref, clone].map((p) => p.evaluate(() => document.documentElement.scrollHeight)));
const to = Number(flag('--to', Math.max(...heights) - height));
console.log(`page heights: reference ${heights[0]}, clone ${heights[1]}`);

// scrolls the way a reader does (wheel), in small steps, so scroll-driven scenes play as they would
const goTo = async (p, y) => {
  const cur = await p.evaluate(() => scrollY);
  const n = Math.max(1, Math.ceil(Math.abs(y - cur) / 120));
  for (let i = 0; i < n; i++) { await p.mouse.wheel(0, (y - cur) / n); await p.waitForTimeout(16); }
  await p.waitForTimeout(400);
  await p.evaluate((y) => (typeof window.lenis?.scrollTo === "function" ? window.lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y)), y);
};

// box-average downscale: a nearest-pixel pick drops 1px rules (borders, underlines) from the picture
const shrink = (png) => {
  const W = Math.round(png.width * scale); const H = Math.round(png.height * scale);
  const o = new PNG({ width: W, height: H });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const y0 = Math.floor(y / scale); const y1 = Math.max(y0 + 1, Math.floor((y + 1) / scale));
    const x0 = Math.floor(x / scale); const x1 = Math.max(x0 + 1, Math.floor((x + 1) / scale));
    const acc = [0, 0, 0, 0]; let n = 0;
    for (let yy = y0; yy < Math.min(y1, png.height); yy++) for (let xx = x0; xx < Math.min(x1, png.width); xx++) {
      const si = (yy * png.width + xx) * 4; for (let c = 0; c < 4; c++) acc[c] += png.data[si + c]; n++;
    }
    const di = (y * W + x) * 4; for (let c = 0; c < 4; c++) o.data[di + c] = Math.round(acc[c] / Math.max(1, n));
  }
  return o;
};

let k = 0;
for (let y = from; y <= to + 1; y += Math.round(height * step)) {
  await Promise.all([goTo(ref, y), goTo(clone, y)]);
  await Promise.all([ref.waitForTimeout(settle), clone.waitForTimeout(settle)]);
  const shots = (await Promise.all([ref.screenshot(), clone.screenshot()])).map((b) => shrink(PNG.sync.read(b)));
  const gap = 6; const o = new PNG({ width: shots[0].width * 2 + gap, height: shots[0].height }); o.data.fill(255);
  shots.forEach((im, s) => { for (let yy = 0; yy < im.height; yy++) for (let xx = 0; xx < im.width; xx++) { const si = (yy * im.width + xx) * 4; const di = (yy * o.width + s * (im.width + gap) + xx) * 4; for (let c = 0; c < 4; c++) o.data[di + c] = im.data[si + c]; } });
  const ys = await Promise.all([ref, clone].map((p) => p.evaluate(() => Math.round(scrollY))));
  const file = join(outDir, `${String(k).padStart(2, '0')}-y${y}.png`);
  writeFileSync(file, PNG.sync.write(o));
  console.log(`${file}  (scrollY reference ${ys[0]}, clone ${ys[1]})`);
  k++;
}
await browser.close();
