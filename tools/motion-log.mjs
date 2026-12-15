// Records how elements on screen move after a page load or a click, frame by frame, and summarises each
// element's motion: when it starts, how long it runs, start and end values, and progress at 25/50/75 % of its time
// (enough to tell the easing apart). Works the same on the reference and on the clone.
//
// Usage: node tools/motion-log.mjs <url> [--click <selector>] [--scroll <y>] [--width 1440] [--ms 2500]
//   no --click: records the arrival of <url> itself (from first paint)
//   --click:    loads <url>, then clicks and records what follows (same document or the next page)
//   --click @x,y clicks a point on screen
//   --pre:      clicks this first and waits (for example open a menu, then record its closing with --click)
//   --wait n:   ms to wait after load before anything else (default 3500; long intros need more)
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
const url = args[0];
const opt = (k, d) => { const i = args.indexOf(k); return i > 0 ? args[i + 1] : d; };
if (!url) throw new Error('usage: motion-log.mjs <url> [--click sel] [--scroll y] [--width w] [--ms n]');
const width = Number(opt('--width', 1440));
const ms = Number(opt('--ms', 2500));
const click = opt('--click', null);
const scroll = Number(opt('--scroll', 0));
const pre = opt('--pre', null);

// installed in every document: samples on-screen elements each frame into sessionless window.__motion
const recorder = (limit) => {
  const start = () => {
    const t0 = performance.now();
    const rows = new Map();
    let n = 0;
    const key = (e) => { if (!e.__mk) e.__mk = `${e.tagName.toLowerCase()}${e.dataset.framerName ? '[' + e.dataset.framerName + ']' : e.classList[0] ? '.' + e.classList[0] : ''}#${++n}`; return e.__mk; };
    const label = (e) => (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24) || (e.querySelector('img,video') ? '(media)' : '');
    const frame = () => {
      const t = performance.now() - t0;
      for (const e of document.body ? document.body.querySelectorAll('*') : []) {
        const r = e.getBoundingClientRect();
        if (r.width < 8 || r.height < 8 || r.bottom < 0 || r.top > innerHeight) continue;
        const s = getComputedStyle(e);
        const op = Number(s.opacity);
        const tf = s.transform;
        const clip = s.clipPath;
        const k = key(e);
        let row = rows.get(k);
        const v = `${op.toFixed(3)}|${tf}|${clip}`;
        if (!row) { row = { k, text: label(e), y: Math.round(r.top), samples: [] }; rows.set(k, row); }
        const last = row.samples.at(-1);
        if (!last || last.v !== v) row.samples.push({ t: Math.round(t), v, op, tf, clip });
      }
      if (t < limit) requestAnimationFrame(frame);
      else window.__motion = [...rows.values()].filter((r) => r.samples.length > 2);
    };
    frame();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
};

const parse = (tf) => {
  if (!tf || tf === 'none') return { s: 1, x: 0, y: 0 };
  const m = tf.match(/matrix\(([^)]+)\)/);
  if (!m) return { s: 1, x: 0, y: 0 };
  const [a, , , , e, f] = m[1].split(',').map(Number);
  return { s: a, x: e, y: f };
};

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width, height: 900 } });
if (click) {
  await page.goto(url, { waitUntil: 'load', timeout: 90000 });
  await page.waitForTimeout(Number(opt('--wait', 3500)));
  if (scroll) { await page.evaluate((y) => (typeof window.lenis?.scrollTo === "function" ? window.lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y)), scroll); await page.waitForTimeout(1500); }
  if (pre) { await page.locator(pre).first().click(); await page.waitForTimeout(2000); }
  await page.addInitScript(recorder, ms);
  await page.evaluate(recorder, ms);
  // '@x,y' clicks a point on screen instead of a selector
  if (click.startsWith('@')) { const [x, y] = click.slice(1).split(',').map(Number); await page.mouse.click(x, y); } else await page.locator(click).first().click({ noWaitAfter: true });
} else {
  await page.addInitScript(recorder, ms);
  await page.goto(url, { waitUntil: 'commit', timeout: 90000 });
}
await page.waitForTimeout(ms + 2500);
const rows = await page.evaluate(() => window.__motion || []);
await browser.close();

console.log(`motion after ${click ? 'click ' + click : 'load'} at ${width}px (${rows.length} moving elements; times in ms from the ${click ? 'click or the new page' : 'first frame'})`);
const out = [];
for (const r of rows) {
  const first = r.samples[0], lastS = r.samples.at(-1);
  // describe opacity, translate and scale tracks separately
  for (const track of ['op', 'y', 'x', 's']) {
    const val = (smp) => (track === 'op' ? smp.op : parse(smp.tf)[track]);
    const a = val(first), b = val(lastS);
    if (Math.abs(a - b) < (track === 'op' ? 0.05 : track === 's' ? 0.005 : 1)) continue;
    const moving = r.samples.filter((smp, i) => i > 0 && val(smp) !== val(r.samples[i - 1]));
    // samples are stored only on change, so a track starts one frame before its first changed sample
    const t1 = moving[0] ? Math.max(r.samples[r.samples.indexOf(moving[0]) - 1].t, moving[0].t - 17) : first.t;
    const t2 = moving.at(-1).t;
    const at = (q) => { const tq = t1 + (t2 - t1) * q; let s = r.samples[0]; for (const smp of r.samples) if (smp.t <= tq) s = smp; return ((val(s) - a) / (b - a)).toFixed(2); };
    out.push({ t1, line: `${String(t1).padStart(5)}→${String(t2).padEnd(5)} ${track.padEnd(2)} ${(+a.toFixed(3))}→${+b.toFixed(3)}  p25/50/75=${at(0.25)}/${at(0.5)}/${at(0.75)}  ${r.k} y${r.y} "${r.text}"` });
  }
  // clip-path changes are reported as their first and last value
  const clips = r.samples.map((smp) => smp.clip);
  if (new Set(clips).size > 1) {
    const ch = r.samples.filter((smp, i) => i > 0 && smp.clip !== r.samples[i - 1].clip);
    out.push({ t1: ch[0].t, line: `${String(ch[0].t - 17).padStart(5)}→${String(ch.at(-1).t).padEnd(5)} clip ${clips[0]} → ${clips.at(-1)}  mid@${ch[Math.floor(ch.length / 2)].t}=${ch[Math.floor(ch.length / 2)].clip}  ${r.k} y${r.y}` });
  }
}
out.sort((p, q) => p.t1 - q.t1).forEach((o) => console.log(o.line));
