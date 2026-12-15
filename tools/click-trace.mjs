// Traces chosen elements frame by frame after a click, on the reference and the clone side by side.
// motion-log only reports elements whose box moves on screen; a transform that settles inside a clipped panel,
// or an element that only changes opacity while hidden, slips past it. This one watches exactly what you name.
//
// Usage: node tools/click-trace.mjs <pairs.json> <origUrl> <cloneUrl> [--ms 2600] [--wait 9000] [--width 1440] [--height 900] [--name substr]
//   pairs.json: [{ "name": "menu open", "click": { "orig": sel, "clone": sel }, "pre": { "orig": sel, "clone": sel }?,
//                  "scroll": { "orig": y, "clone": y }? (wheel down first), "settle": ms?,
//                  "watch": [{ "label": "item", "orig": sel, "clone": sel }] }]
//   Every element a watch selector matches is traced (up to 12). For each one the output gives when it starts and
//   stops changing, and the value at the start, at 25/50/75 % of that time, and at the end, per property.
//   --dump <file.json>: also writes every sampled frame ({side: {key: [[t, ...props]]}}) for curve fitting.
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i > 0 ? args[i + 1] : d; };
const [pairsFile, origUrl, cloneUrl] = args;
if (!cloneUrl) throw new Error('usage: click-trace.mjs <pairs.json> <origUrl> <cloneUrl> [--ms n] [--wait n] [--name s]');
const ms = Number(opt('--ms', 2600));
const wait = Number(opt('--wait', 9000));
const width = Number(opt('--width', 1440));
const height = Number(opt('--height', 900));
const only = opt('--name', null);
const dumpFile = opt('--dump', null);
const dump = {};
const pairs = JSON.parse(readFileSync(pairsFile, 'utf8')).filter((p) => !only || p.name.includes(only));

const PROPS = ['transform', 'opacity', 'clipPath', 'visibility', 'backgroundColor', 'color', 'width', 'height', 'strokeDashoffset'];

const trace = async (browser, url, side, pair) => {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(url, { waitUntil: process.env.GOTO || 'load', timeout: 90000 });
  await page.waitForTimeout(wait);
  await page.mouse.move(width / 2, height - 5);
  await page.evaluate(() => { for (const b of document.querySelectorAll('button, a, span')) if (/^(okay|ok|accept)$/i.test((b.textContent || '').trim()) && b.closest('[class*=cookie]') && !b.children.length) { b.click(); break; } });
  // "scroll": { "orig": y, "clone": y } wheels the page down to y first, so its own scroll code (reveals, sliders) runs
  if (pair.scroll) {
    let y = 0; const to = pair.scroll[side];
    while (y < to) { const d = Math.min(240, to - y); await page.mouse.wheel(0, d); y += d; await page.waitForTimeout(30); }
    await page.waitForTimeout(pair.settle || 4000);
  }
  if (pair.pre) { await page.locator(pair.pre[side]).first().click(); await page.waitForTimeout(2500); }
  const watch = pair.watch.map((w) => ({ label: w.label, sel: w[side] }));
  await page.evaluate(({ watch, PROPS }) => {
    const list = [];
    for (const w of watch) [...document.querySelectorAll(w.sel)].slice(0, 12).forEach((e, i) => list.push({ key: `${w.label}[${i}]`, e }));
    const read = (e) => { const s = getComputedStyle(e); return PROPS.map((p) => s[p]); };
    window.__trace = { list, series: list.map(() => []), read };
  }, { watch, PROPS });
  const sel = pair.click[side];
  await page.evaluate(({ ms }) => {
    const T = window.__trace;
    T.done = new Promise((res) => {
      let t0 = 0;
      const frame = () => {
        const t = Math.max(1, performance.now() - t0);
        T.list.forEach(({ e }, i) => T.series[i].push([Math.round(t), T.read(e)]));
        if (t < ms) requestAnimationFrame(frame); else res();
      };
      // the clock starts in the same task as the click, and t=0 is read synchronously before the click lands,
      // so times are from the click itself and the true start value is on record
      window.__startTrace = () => { t0 = performance.now(); T.list.forEach(({ e }, i) => T.series[i].push([0, T.read(e)])); requestAnimationFrame(frame); };
    });
  }, { ms });
  await page.evaluate((s) => { window.__startTrace(); document.querySelector(s).click(); }, sel);
  await page.evaluate(() => window.__trace.done);
  const out = await page.evaluate((PROPS) => window.__trace.list.map(({ key }, i) => {
    const ser = window.__trace.series[i];
    const lines = [];
    PROPS.forEach((p, j) => {
      const vals = ser.map(([t, v]) => [t, v[j]]);
      const changes = vals.filter((v, k) => k && v[1] !== vals[k - 1][1]);
      if (!changes.length) return;
      const t0 = vals[vals.findIndex((v, k) => k && v[1] !== vals[k - 1][1]) - 1][0];
      const t1 = changes[changes.length - 1][0];
      const at = (f) => { const t = t0 + (t1 - t0) * f; return vals.reduce((b, v) => (Math.abs(v[0] - t) < Math.abs(b[0] - t) ? v : b))[1]; };
      const short = (v) => String(v).replace(/matrix(3d)?\(/, 'm(').slice(0, 64);
      lines.push(`${p} ${t0}→${t1}ms: ${short(vals[0][1])} | 25% ${short(at(0.25))} | 50% ${short(at(0.5))} | 75% ${short(at(0.75))} | end ${short(vals[vals.length - 1][1])}`);
    });
    return `  ${key}${lines.length ? '\n      ' + lines.join('\n      ') : ' (no change)'}`;
  }).join('\n'), PROPS);
  if (dumpFile) dump[`${pair.name}/${side}`] = await page.evaluate(() => Object.fromEntries(window.__trace.list.map(({ key }, i) => [key, window.__trace.series[i].map(([t, v]) => [t, ...v])])));
  await page.close();
  return out;
};

const browser = await chromium.launch({ channel: 'msedge' });
for (const pair of pairs) {
  console.log(`\n== ${pair.name}`);
  for (const [side, url] of [['orig', origUrl], ['clone', cloneUrl]]) {
    console.log(` ${side === 'orig' ? 'ref' : 'cln'}:`);
    try { console.log(await trace(browser, url, side, pair)); } catch (err) { console.log(`  failed: ${err.message.split('\n')[0]}`); }
  }
}
await browser.close();
if (dumpFile) writeFileSync(dumpFile, JSON.stringify({ props: PROPS, series: dump }));
