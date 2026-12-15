// Maps every scroll reveal of a page in one pass. Wheels down slowly from the top to the bottom while recording,
// each frame, the vertical offset of every element matching <lineSelector> from its mask (its parent). For each
// line that moves, it reports when it started (ms), where its mask's top stood in the viewport at that moment
// (as a fraction of the viewport height: the trigger line), how long it ran and its progress at 25/50/75%;
// lines are grouped by their block and by each separate move (in, out), so the stagger between lines reads off
// directly. Run on the reference and the
// clone with their own selectors and the same viewport; the blocks come out in page order.
//
// Usage: node tools/reveal-map.mjs <url> <lineSelector> [--width 1440] [--height 900] [--step 80] [--every 90]
//          [--wait 6000] [--block <ancestorSelector>]
//   --step/--every  wheel delta and pause per tick (slow enough that each reveal starts on its own)
//   --block         the ancestor that groups lines into a block (default: the line's grandparent)
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : dflt; };
const [url, sel] = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
if (!url || !sel) throw new Error('usage: reveal-map.mjs <url> <lineSelector> [--width 1440] [--height 900]');
const W = Number(opt('--width', 1440)); const H = Number(opt('--height', 900));
const step = Number(opt('--step', 80)); const every = Number(opt('--every', 90));
const wait = Number(opt('--wait', 6000)); const block = opt('--block', '');

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: W, height: H } });
await page.goto(url, { waitUntil: 'load', timeout: 90000 });
await page.waitForTimeout(wait);
await page.mouse.move(W / 2, H / 2);
await page.evaluate(([s, blk]) => {
  const lines = [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length);
  const blocks = lines.map((l) => (blk && l.closest(blk)) || l.parentElement.parentElement || l.parentElement);
  const off = (l) => l.getBoundingClientRect().top - l.parentElement.getBoundingClientRect().top;
  window.__rm = { lines, blocks, t0: performance.now(), rec: lines.map(() => []), stop: false };
  const tick = () => {
    const t = performance.now() - window.__rm.t0;
    lines.forEach((l, i) => {
      const r = window.__rm.rec[i]; const v = off(l);
      if (!r.length || Math.abs(r[r.length - 1][1] - v) > 0.02) r.push([t, v, l.parentElement.getBoundingClientRect().top]);
    });
    if (!window.__rm.stop) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}, [sel, block]);
for (let i = 0; i < 2000; i++) {
  const done = await page.evaluate(() => innerHeight + scrollY >= document.documentElement.scrollHeight - 2
    || (window.lenis && window.lenis.progress >= 0.999));
  if (done) break;
  await page.mouse.wheel(0, step);
  await page.waitForTimeout(every);
}
await page.waitForTimeout(2500);
const res = await page.evaluate(() => {
  window.__rm.stop = true;
  const { lines, blocks, rec } = window.__rm;
  const ids = new Map();
  return lines.map((l, i) => {
    if (!ids.has(blocks[i])) ids.set(blocks[i], ids.size);
    const b = blocks[i];
    return { block: ids.get(b), name: `${b.tagName.toLowerCase()}.${String(b.className).split(' ')[0]}`, text: l.textContent.trim().slice(0, 26), rec: rec[i] };
  });
});
await browser.close();

// a line can move more than once (in, then out): split its record into runs wherever it rested for 200ms
const runs = (rec) => {
  const out = []; let cur = [rec[0]];
  for (let j = 1; j < rec.length; j++) {
    if (rec[j][0] - rec[j - 1][0] > 200) { out.push(cur); cur = [rec[j - 1]]; }
    cur.push(rec[j]);
  }
  out.push(cur);
  return out.filter((r) => r.length > 2 && Math.abs(r[r.length - 1][1] - r[0][1]) >= 1);
};
const groups = new Map();
for (const r of res) {
  if (r.rec.length < 3) continue;
  for (const rec of runs(r.rec)) {
    const a = rec[0][1]; const b = rec[rec.length - 1][1];
    const s = rec[1][0]; const e = rec[rec.length - 1][0];
    const at = (p) => { const tt = s + (e - s) * p; const f = rec.find(([t]) => t >= tt); return ((f[1] - a) / (b - a)).toFixed(2); };
    const key = `${r.block}:${Math.sign(b - a)}:${a.toFixed(0)}`;
    const g = groups.get(key) || { name: r.name, rows: [], first: s };
    g.first = Math.min(g.first, s);
    g.rows.push({ s, line: `start ${String(Math.round(s)).padStart(6)}  mask top ${(rec[1][2] / H).toFixed(3)}vh  run ${String(Math.round(e - s)).padStart(4)}ms  ${a.toFixed(1)}→${b.toFixed(1)}  p25/50/75=${at(0.25)}/${at(0.5)}/${at(0.75)}  "${r.text}"` });
    groups.set(key, g);
  }
}
console.log(`${url} at ${W}x${H}: ${groups.size} moves (a block moving in and out counts twice)`);
for (const g of [...groups.values()].sort((p, q) => p.first - q.first)) {
  g.rows.sort((p, q) => p.s - q.s);
  const gaps = g.rows.slice(1).map((r, k) => Math.round(r.s - g.rows[k].s));
  console.log(`\n${g.name}  (${g.rows.length} lines, steps ${gaps.join('/') || '-'} ms)`);
  g.rows.forEach((r) => console.log('  ' + r.line));
}
