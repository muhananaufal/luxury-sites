// Traces what happens while a page loads (preloader out, hero in), frame by frame, on the reference and the clone,
// and writes a dump in click-trace's format so trace-diff.mjs and fit-ease.mjs read it unchanged.
//
// Loading time depends on the network, so the clock is not the navigation: t=0 is the first frame where an anchor
// changes (for example the preloader starting to fade). Each side names its own anchor.
//
// Usage: node tools/load-trace.mjs <pairs.json> <refUrl> <cloneUrl> --dump out.json [--width 1440] [--height 900]
//          [--ms 6000] (how long to record after the anchor) [--before 400] (and before it) [--name substr]
//   pairs.json: [{ "name": "home intro",
//                  "anchor": { "orig": ".preloader", "clone": ".preloader", "prop": "opacity" },
//                  "watch": [{ "key": "video", "orig": ".hero video", "clone": ".hero video" }, ...] }]
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const [pairsFile, refUrl, cloneUrl] = args;
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const dumpFile = opt('--dump', null);
if (!dumpFile) throw new Error('usage: load-trace.mjs <pairs.json> <refUrl> <cloneUrl> --dump out.json');
const PROPS = ['transform', 'opacity', 'clipPath', 'visibility', 'backgroundColor', 'color', 'width', 'height', 'strokeDashoffset'];
const width = Number(opt('--width', 1440));
const height = Number(opt('--height', 900));
const recordMs = Number(opt('--ms', 6000));
const beforeMs = Number(opt('--before', 400));
const pairs = JSON.parse(readFileSync(pairsFile, 'utf8')).filter((p) => !opt('--name', null) || p.name.includes(opt('--name')));

const recorder = ({ watch, anchor, props, limit }) => {
  // runs from the first script on the page: samples every frame from the start, keeps everything, and marks the
  // anchor's first change; the cut to [anchor - before, anchor + ms] happens afterwards
  const t0 = performance.now();
  const rows = []; let anchorAt = null; let anchorFirst = null;
  const read = (e) => { const c = getComputedStyle(e); return props.map((p) => c[p]); };
  const frame = () => {
    const now = performance.now() - t0;
    const a = document.querySelector(anchor.sel);
    if (a && anchorAt === null) {
      const v = getComputedStyle(a)[anchor.prop];
      if (anchorFirst === null) anchorFirst = v; else if (v !== anchorFirst) anchorAt = now;
    }
    rows.push([now, watch.map(({ sel }) => [...document.querySelectorAll(sel)].map(read))]);
    if (now < limit) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  window.__load = () => ({ rows, anchorAt });
};

const browser = await chromium.launch({ channel: 'msedge' });
const dump = {};
for (const pair of pairs) {
  for (const [side, url] of [['orig', refUrl], ['clone', cloneUrl]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    const watch = pair.watch.map((w) => ({ key: w.key, sel: w[side] }));
    await page.addInitScript(recorder, { watch, anchor: { sel: pair.anchor[side], prop: pair.anchor.prop }, props: PROPS, limit: 30000 });
    await page.goto(url, { waitUntil: 'commit', timeout: 90000 });
    // wait for the anchor, then for the recording window after it
    await page.waitForFunction(() => window.__load && window.__load().anchorAt !== null, null, { timeout: 30000, polling: 100 });
    await page.waitForTimeout(recordMs + 100);
    const { rows, anchorAt } = await page.evaluate(() => window.__load());
    const out = {};
    watch.forEach(({ key }, wi) => {
      const n = Math.max(0, ...rows.map((r) => r[1][wi].length));
      for (let k = 0; k < n; k++) {
        out[`${key}[${k}]`] = rows
          .filter(([t]) => t >= anchorAt - beforeMs && t <= anchorAt + recordMs)
          .filter((r) => r[1][wi][k])
          .map(([t, v]) => [Math.round(t - anchorAt), ...v[wi][k]]);
      }
    });
    dump[`${pair.name}/${side}`] = out;
    console.log(`${pair.name}/${side}: anchor at ${Math.round(anchorAt)}ms after navigation, ${Object.keys(out).length} elements`);
    await page.close();
  }
}
await browser.close();
writeFileSync(dumpFile, JSON.stringify({ props: PROPS, series: dump }));
console.log(`wrote ${dumpFile}`);
