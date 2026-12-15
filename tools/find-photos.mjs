// Looks up CC0 / public-domain photo candidates on Openverse for each image slot and
// writes a contact sheet (HTML) plus candidate metadata, so photos can be chosen by eye.
// Usage: [SOURCES=a,b] node tools/find-photos.mjs <slots.json> <outDir>
import fs from 'node:fs';
import path from 'node:path';

const [slotsFile, outDir] = process.argv.slice(2);
if (!slotsFile || !outDir) throw new Error('usage: find-photos.mjs <slots.json> <outDir>');
const slots = JSON.parse(fs.readFileSync(slotsFile, 'utf8'));
fs.mkdirSync(outDir, { recursive: true });

const api = 'https://api.openverse.org/v1/images/';
const pick = (r) => ({
  id: r.id, title: r.title, url: r.url, thumb: r.thumbnail, w: r.width, h: r.height,
  license: r.license, source: r.source, creator: r.creator, landing: r.foreign_landing_url,
});

const prevFile = path.join(outDir, 'candidates.json');
const out = fs.existsSync(prevFile) ? JSON.parse(fs.readFileSync(prevFile, 'utf8')) : {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const [slot, { q, shape }] of Object.entries(slots)) {
  if (out[slot]?.length) continue;
  await sleep(4000);
  const params = new URLSearchParams({ q, license: 'cc0,pdm', page_size: '12' });
  // optional: restrict to providers, e.g. SOURCES=stocksnap,wordpress for CC0 stock photography
  if (process.env.SOURCES) params.set('source', process.env.SOURCES);
  if (shape) params.set('aspect_ratio', shape);
  // Openverse answers 504 under load; retry a few times before giving up on the slot
  let res;
  for (let tryNo = 0; tryNo < 4; tryNo++) {
    try {
      res = await fetch(`${api}?${params}`, { headers: { 'User-Agent': 'luxury-clones-study/1.0' } });
    } catch (err) {
      console.log(`${slot}: ${err.cause?.code || err.message}, retrying`);
      res = null;
    }
    if (res && res.status !== 504 && res.status !== 429) break;
    await sleep(10000 * (tryNo + 1));
  }
  if (!res || !res.ok) { console.log(`${slot}: openverse ${res ? res.status : 'unreachable'}, skipped`); out[slot] = []; continue; }
  const body = await res.json();
  out[slot] = body.results.slice(0, 8).map(pick);
  console.log(`${slot}: ${body.result_count} results, kept ${out[slot].length}`);
  fs.writeFileSync(prevFile, JSON.stringify(out, null, 2));
}
fs.writeFileSync(path.join(outDir, 'candidates.json'), JSON.stringify(out, null, 2));

const cells = Object.entries(out).map(([slot, list]) => `
  <section><h2>${slot}</h2><div class="row">${list.map((c, i) => `
    <figure><img src="${c.thumb}" loading="eager"><figcaption>${i} · ${c.w}x${c.h}</figcaption></figure>`).join('')}</div></section>`).join('');
fs.writeFileSync(path.join(outDir, 'sheet.html'), `<!DOCTYPE html><meta charset="utf-8"><style>
body{margin:0;padding:8px;font:12px sans-serif;background:#eee}section{margin-bottom:6px}h2{margin:2px 0;font-size:13px}
.row{display:flex;gap:6px}figure{margin:0;width:180px}img{width:180px;height:130px;object-fit:cover;display:block;background:#ccc}
</style>${cells}`);
console.log(`sheet -> ${path.join(outDir, 'sheet.html')}`);
