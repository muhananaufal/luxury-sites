// Looks up CC0 / public-domain files on Wikimedia Commons for each slot and writes candidates.json
// (same shape as find-photos.mjs, so fetch-photos.mjs can download the picks) plus a contact sheet.
// Usage: [KIND=video] node tools/find-commons.mjs <slots.json> <outDir>
//   slots.json: { "<slot>": { "q": "<search words>" } }
import fs from 'node:fs';
import path from 'node:path';

const [slotsFile, outDir] = process.argv.slice(2);
if (!slotsFile || !outDir) throw new Error('usage: find-commons.mjs <slots.json> <outDir>');
const slots = JSON.parse(fs.readFileSync(slotsFile, 'utf8'));
fs.mkdirSync(outDir, { recursive: true });
const kind = process.env.KIND === 'video' ? 'video' : 'bitmap';
const api = 'https://commons.wikimedia.org/w/api.php';
const headers = { 'User-Agent': 'luxury-clones-study/1.0 (design study)' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Commons licence names that need no permission: CC0 and the public-domain family.
const licenceOf = (meta) => {
  const name = (meta.LicenseShortName?.value || '').toLowerCase();
  const url = (meta.LicenseUrl?.value || '').toLowerCase();
  if (name === 'cc0' || url.includes('publicdomain/zero')) return 'cc0';
  if (name.startsWith('public domain') || name === 'pd' || name.startsWith('pd-') || url.includes('publicdomain/mark')) return 'pdm';
  return null;
};
const strip = (html = '') => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

const out = {};
for (const [slot, { q }] of Object.entries(slots)) {
  await sleep(1500);
  const params = new URLSearchParams({
    action: 'query', format: 'json', generator: 'search', gsrnamespace: '6', gsrlimit: '40',
    gsrsearch: `${q} filetype:${kind}`, prop: 'imageinfo', iiprop: 'url|size|extmetadata|mime',
    iiurlwidth: kind === 'video' ? '320' : '2400',
  });
  const res = await fetch(`${api}?${params}`, { headers });
  if (!res.ok) { console.log(`${slot}: commons ${res.status}, skipped`); out[slot] = []; continue; }
  const pages = Object.values((await res.json()).query?.pages || {}).sort((a, b) => a.index - b.index);
  const list = [];
  for (const p of pages) {
    const ii = p.imageinfo?.[0];
    if (!ii) continue;
    const license = licenceOf(ii.extmetadata || {});
    if (!license) continue;
    if (kind === 'bitmap' && Math.max(ii.width, ii.height) < 1600) continue;
    list.push({
      id: p.pageid, title: p.title.replace(/^File:/, ''), url: kind === 'video' ? ii.url : (ii.thumburl || ii.url),
      thumb: ii.thumburl || ii.url, w: ii.width, h: ii.height, license, source: 'wikimedia_commons',
      creator: strip(ii.extmetadata?.Artist?.value), landing: ii.descriptionurl, mime: ii.mime,
    });
    if (list.length === 8) break;
  }
  out[slot] = list;
  console.log(`${slot}: ${pages.length} results, kept ${list.length}`);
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
