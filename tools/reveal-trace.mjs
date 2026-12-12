// How does a section reveal itself when it is scrolled into view? Loads the page, wheels until the section's top
// reaches a point of the viewport, then records every element inside it frame by frame for --ms and summarises
// each one that moves or fades: start and end time (ms from the moment the section's top passes the viewport bottom),
// travel, and progress at 25/50/75%
// of its run. Run it on the reference and on the clone with the same section selector and compare.
//
// Usage: node tools/reveal-trace.mjs <url> <sectionSelector> [--width 1440] [--height 900] [--at 0.7] [--ms 3000]
//          [--wait 6000] [--max 14] [--dump frames.json]
//   --dump  writes the listed changes as frames [{ t, r0: value, r1: ... }] for tools/ease-fit.mjs
//   sectionSelector may end in @n to take its n-th match (0-based), e.g. '.story-page@1'
//   --at  where the section's top stops, as a fraction of the viewport height (default 0.7)
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : dflt; };
const [url, sel] = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
if (!url || !sel) throw new Error('usage: reveal-trace.mjs <url> <sectionSelector> [--width 1440] [--at 0.7]');
const W = Number(opt('--width', 1440)); const H = Number(opt('--height', 900));
const at = Number(opt('--at', 0.7)); const ms = Number(opt('--ms', 3000));
const wait = Number(opt('--wait', 6000)); const max = Number(opt('--max', 14)); const dump = opt('--dump', null);

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: W, height: H } });
await page.goto(url, { waitUntil: 'load', timeout: 90000 });
await page.waitForTimeout(wait);
await page.mouse.move(W / 2, H / 2);
// record from before the first wheel tick, so reveals that fire while scrolling are caught too
await page.evaluate((s) => {
  const host = (s.match(/@\d+$/) ? document.querySelectorAll(s.replace(/@\d+$/, ''))[+s.match(/\d+$/)[0]] : document.querySelector(s));
  const els = [host, ...host.querySelectorAll('*')].filter((e) => !(e.closest('svg') && e.tagName !== 'svg'));
  window.__rt = { out: [], names: els.map((e) => `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]} "${(e.textContent || '').trim().slice(0, 22)}"`), stop: false };
  const tick = () => {
    window.__rt.out.push({ t: performance.now(), v: els.map((e) => { const r = e.getBoundingClientRect(); return [r.top, r.left, +getComputedStyle(e).opacity, r.width]; }) });
    if (!window.__rt.stop) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}, sel);
// wheel in steps until the section top is at or above the stop point (smooth scrollers lag, so re-read each time)
for (let i = 0; i < 200; i++) {
  const top = await page.evaluate((s) => { const e = (s.match(/@\d+$/) ? document.querySelectorAll(s.replace(/@\d+$/, ''))[+s.match(/\d+$/)[0]] : document.querySelector(s)); return e ? e.getBoundingClientRect().top : null; }, sel);
  if (top === null) throw new Error(`no element matches ${sel}`);
  if (top <= H * at) break;
  await page.mouse.wheel(0, Math.min(240, top - H * at + 1));
  await page.waitForTimeout(60);
}
await page.waitForTimeout(ms);
const frames = await page.evaluate((vh) => {
  window.__rt.stop = true;
  const { out, names } = window.__rt;
  // time zero: the first frame with the section's top above the viewport bottom
  const k = out.findIndex((f) => f.v[0][0] < vh);
  const t0 = out[Math.max(0, k)].t;
  return { names, out: out.slice(Math.max(0, k - 1)).map((f) => ({ t: f.t - t0, v: f.v })) };
}, H);
await browser.close();

// relative to the section's own top, so the page still settling from the wheel does not count as motion
const { out, names } = frames;
const rows = [];
names.forEach((name, i) => {
  if (i === 0) return;
  for (const [k, label] of [[0, 'y'], [1, 'x'], [2, 'op'], [3, 'w']]) {
    const val = (f) => (k === 0 ? f.v[i][0] - f.v[0][0] : k === 1 ? f.v[i][1] - f.v[0][1] : f.v[i][k]);
    const series = out.map((f) => [f.t, val(f)]);
    const a = series[0][1]; const b = series[series.length - 1][1];
    let s = -1; let e = -1;
    series.forEach(([t, v], j) => { if (j && Math.abs(v - series[j - 1][1]) > 0.05) { if (s < 0) s = series[j - 1][0]; e = t; } });
    if (s < 0 || Math.abs(b - a) < 0.5 && k !== 2 || k === 2 && Math.abs(b - a) < 0.05) continue;
    const at = (p) => { const tt = s + (e - s) * p; const f = series.find(([t]) => t >= tt); return ((f[1] - a) / (b - a)).toFixed(2); };
    // where the element itself stood in the viewport when it started (tells the trigger line of a reveal)
    const f0 = out.find((f) => f.t >= s) || out[0];
    const vy = Math.round(f0.v[i][0]);
    rows.push({ s, series, line: `${String(Math.round(s)).padStart(5)}→${String(Math.round(e)).padEnd(5)} @vy${String(vy).padEnd(5)} ${label.padEnd(2)} ${a.toFixed(1)}→${b.toFixed(1)}  p25/50/75=${at(0.25)}/${at(0.5)}/${at(0.75)}  ${name}` });
  }
});
rows.sort((p, q) => p.s - q.s);
console.log(`${sel} revealed at ${W}x${H} (${rows.length} changes; ms from its top entering the viewport)`);
rows.slice(0, max).forEach((r, n) => console.log(` r${n}`.padEnd(5) + r.line));
if (dump) {
  const shown = rows.slice(0, max);
  writeFileSync(dump, JSON.stringify(out.map((f, j) => Object.fromEntries([['t', Math.round(f.t)], ...shown.map((r, n) => [`r${n}`, +r.series[j][1].toFixed(2)])]))));
}
