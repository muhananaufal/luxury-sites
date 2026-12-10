// Full-page pixel comparison with photos and motion neutralised on both sides.
// Scrolls each page through once so every reveal fires, hides imagery (which differs by design),
// then writes per-band side-by-side PNGs (reference | study | diff) and a mismatch table.
// Usage: node tools/pixdiff.mjs <origUrl> <cloneUrl> <w> <h> <outDir> [extraOrigHideSelectors]
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const [origUrl, cloneUrl, w, h, outDir, hideArg] = process.argv.slice(2);
if (!outDir) throw new Error('usage: pixdiff.mjs <origUrl> <cloneUrl> <w> <h> <outDir> [hideSelectors]');
const W = +w;
const H = +h;
fs.mkdirSync(outDir, { recursive: true });

const neutral = `*,*::before,*::after{transition:none!important;animation:none!important}
[style*="translate"],[data-px],.media,img,video{transform:none!important}
img,video,picture{visibility:hidden!important}
header,#hdr,.hdr{display:none!important}`;

// Reveals rewind when scrolled back up on both sites, so the page is shot one viewport at a time
// at the scroll position where that band is in view, then stitched by the actual scrollY.
const capture = async (browser, url, hide) => {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(3000);
  await page.addStyleTag({ content: neutral + (hide ? `${hide}{display:none!important}` : '') });
  await page.mouse.move(W / 2, H / 2);
  const total = await page.evaluate(() => document.documentElement.scrollHeight);
  const full = new PNG({ width: W, height: total });
  full.data.fill(255);
  for (let target = 0; target < total; target += H) {
    for (let k = 0; k < 6; k++) {
      const cur = await page.evaluate(() => scrollY);
      if (Math.abs(cur - Math.min(target, total - H)) < 1) break;
      await page.mouse.wheel(0, Math.min(target, total - H) - cur);
      await page.waitForTimeout(900);
    }
    await page.waitForTimeout(1200);
    const y = Math.round(await page.evaluate(() => scrollY));
    const shot = PNG.sync.read(await page.screenshot());
    for (let r = 0; r < H && y + r < total; r++) shot.data.copy(full.data, (y + r) * W * 4, r * W * 4, (r + 1) * W * 4);
  }
  await page.close();
  return full;
};

const browser = await chromium.launch({ channel: 'msedge' });
const a = await capture(browser, origUrl, hideArg);
const b = await capture(browser, cloneUrl, '');
await browser.close();

const fullH = Math.max(a.height, b.height);
const band = H;
const rows = [];
for (let y0 = 0; y0 < fullH; y0 += band) {
  const bh = Math.min(band, fullH - y0);
  const crop = (img) => {
    const out = new PNG({ width: W, height: bh });
    out.data.fill(255);
    for (let y = 0; y < bh; y++) {
      if (y0 + y >= img.height) break;
      img.data.copy(out.data, y * W * 4, ((y0 + y) * img.width) * 4, ((y0 + y) * img.width + W) * 4);
    }
    return out;
  };
  const ca = crop(a);
  const cb = crop(b);
  const diff = new PNG({ width: W, height: bh });
  const n = pixelmatch(ca.data, cb.data, diff.data, W, bh, { threshold: 0.1 });
  const sheet = new PNG({ width: W * 3, height: bh });
  [ca, cb, diff].forEach((img, i) => { for (let y = 0; y < bh; y++) img.data.copy(sheet.data, (y * W * 3 + i * W) * 4, y * W * 4, (y + 1) * W * 4); });
  const name = `band-${String(rows.length).padStart(2, '0')}-y${y0}.png`;
  fs.writeFileSync(path.join(outDir, name), PNG.sync.write(sheet));
  rows.push({ name, y0, pct: +(100 * n / (W * bh)).toFixed(2) });
}
console.log(`reference ${a.width}x${a.height}  study ${b.width}x${b.height}`);
for (const r of rows) console.log(`${r.name.padEnd(24)} ${String(r.pct).padStart(6)}%`);
