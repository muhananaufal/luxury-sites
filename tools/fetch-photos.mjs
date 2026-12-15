// Downloads the chosen CC0 / public-domain photos, scales them in Edge (canvas, no extra dependencies)
// and writes them as JPEG plus a CREDITS.md listing title, author, source and licence.
// Usage: node tools/fetch-photos.mjs <candidates.json> <picks.json> <downloadDir> <outDir>
//   picks.json: { "<slot>": { "from": "<candidate slot>", "i": <index>, "max": <longest edge px> } }
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const [candFile, picksFile, dlDir, outDir] = process.argv.slice(2);
if (!outDir) throw new Error('usage: fetch-photos.mjs <candidates.json> <picks.json> <downloadDir> <outDir>');
const cands = JSON.parse(fs.readFileSync(candFile, 'utf8'));
const picks = JSON.parse(fs.readFileSync(picksFile, 'utf8'));
fs.mkdirSync(dlDir, { recursive: true });
fs.mkdirSync(outDir, { recursive: true });

const ALLOWED = new Set(['cc0', 'pdm']);
const credits = [];
const b = await chromium.launch({ channel: 'msedge' });
const page = await b.newPage();
for (const [slot, { from, i, max }] of Object.entries(picks)) {
  const c = cands[from]?.[i];
  if (!c) { console.log(`${slot}: no candidate ${from}[${i}], skipped`); continue; }
  if (!ALLOWED.has(c.license)) { console.log(`${slot}: licence ${c.license} not allowed, skipped`); continue; }
  const raw = path.join(dlDir, `${slot}.bin`);
  if (!fs.existsSync(raw)) {
    // rawpixel's larger renditions carry a watermark; only the 1024px preview is used
    const res = await fetch(c.url, { headers: { 'User-Agent': 'luxury-clones-study/1.0' } });
    if (!res.ok) { console.log(`${slot}: download ${res.status}, skipped`); continue; }
    const type = res.headers.get('content-type') || '';
    if (!type.startsWith('image/')) { console.log(`${slot}: not an image (${type}), skipped`); continue; }
    fs.writeFileSync(raw, Buffer.from(await res.arrayBuffer()));
    await new Promise((r) => setTimeout(r, 800));
  }
  // decode and scale inside the browser; the file is only ever read as image data
  const dataUrl = `data:image/jpeg;base64,${fs.readFileSync(raw).toString('base64')}`;
  const jpeg = await page.evaluate(async ([src, max]) => {
    const img = new Image(); img.src = src; await img.decode();
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, 0, 0, w, h);
    return [cv.toDataURL('image/jpeg', 0.82).split(',')[1], w, h];
  }, [dataUrl, max]);
  const file = path.join(outDir, `${slot}.jpg`);
  fs.writeFileSync(file, Buffer.from(jpeg[0], 'base64'));
  console.log(`${slot}: ${jpeg[1]}x${jpeg[2]} ${(fs.statSync(file).size / 1024).toFixed(0)} KB  <- ${c.source} "${c.title || 'untitled'}"`);
  credits.push(`| ${slot}.jpg | ${(c.title || 'untitled').replace(/\|/g, '/')} | ${c.creator || 'unknown'} | ${c.source} | ${c.license.toUpperCase()} | ${c.landing} |`);
}
await b.close();
fs.writeFileSync(path.join(outDir, 'CREDITS.md'), [
  '# Photo credits',
  '',
  'All photos are CC0 or public domain (found through the Openverse search; the provider of each is listed below),',
  'scaled down for this design study. No attribution is required by the licences; it is given here anyway.',
  '',
  '| File | Title | Author | Provider | Licence | Source page |',
  '| :--- | :--- | :--- | :--- | :--- | :--- |',
  ...credits,
  '',
].join('\n'));
console.log(`credits -> ${pathToFileURL(path.join(outDir, 'CREDITS.md')).href}`);
