// Finds everything a click animates, without naming it first. click-trace watches the selectors you give it, so a
// motion that only exists at another width (the reference's phone menu slides in from the right while its desktop
// menu rises from the bottom) goes unseen when the pairs were written for one size. This one records every element
// under --root each frame from the pointerdown, then lists the ones that change: when they start and settle (ms
// after pointerdown), the property, and when 10/50/90/99 % of the change is reached, so two pages can be compared
// row by row and the timings fed to fit-bezier. Clicks twice by default (open, then close).
//
// Usage: node tools/click-discover.mjs <url> --click '<selector>' [--root 'body'] [--width 390] [--height 844]
//          [--ms 2400] [--wait 7000] [--once] [--scroll y]
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const url = args[0];
const click = opt('--click', null);
if (!url || url.startsWith('--') || !click) throw new Error("usage: click-discover.mjs <url> --click '<selector>' [--root sel] [--width n] [--height n]");
const root = opt('--root', 'body');
const width = Number(opt('--width', 390));
const height = Number(opt('--height', 844));
const ms = Number(opt('--ms', 2400));
const wait = Number(opt('--wait', 7000));
const scroll = Number(opt('--scroll', 0));
const rounds = args.includes('--once') ? ['click'] : ['open', 'close'];
const PROPS = ['transform', 'opacity', 'clipPath', 'visibility', 'backgroundColor', 'color', 'translate', 'scale'];

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width, height } });
await page.goto(url, { waitUntil: 'load', timeout: 90000 });
await page.waitForTimeout(wait);
if (scroll) {
  for (let y = 0; y <= scroll; y += 100) { await page.evaluate((v) => (window.lenis ? window.lenis.scrollTo(v, { immediate: true }) : scrollTo(0, v)), y); await page.waitForTimeout(20); }
  await page.waitForTimeout(1500);
}

for (const round of rounds) {
  await page.evaluate(([sel, props, limit]) => {
    const els = [...document.querySelectorAll(`${sel}, ${sel} *`)].filter((e) => !(e.closest('svg') && e.tagName.toLowerCase() !== 'svg'));
    window.__cd = { els, rec: [], t0: null };
    addEventListener('pointerdown', () => { window.__cd.t0 = performance.now(); }, { once: true, capture: true });
    const tick = (now) => {
      window.__cd.rec.push([now, els.map((e) => { const c = getComputedStyle(e); return props.map((k) => c[k]); })]);
      if (window.__cd.t0 === null || now - window.__cd.t0 < limit) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [root, PROPS, ms]);
  await page.waitForTimeout(60);
  const box = await (await page.$(click)).boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(ms + 150);
  const rows = await page.evaluate((props) => {
    const { els, rec, t0 } = window.__cd;
    const num = (v) => { if (v === 'none') return [1, 1, 0, 0]; const m = String(v).match(/matrix\(([^)]*)\)/); if (m) { const a = m[1].split(',').map(Number); return [a[0], a[3], a[4], a[5]]; } const n = parseFloat(v); return Number.isFinite(n) ? [n] : null; };
    const out = [];
    els.forEach((e, i) => {
      props.forEach((p, j) => {
        const vals = rec.map((r) => r[1][i][j]);
        // one row per run of changing frames: an instant set, a hold and then a tween come out as two rows
        const segs = []; let cur = null;
        for (let k = 1; k < vals.length; k++) {
          if (vals[k] === vals[k - 1]) continue;
          if (cur && k - cur[1] <= 3) cur[1] = k; else { cur = [k - 1, k]; segs.push(cur); }
        }
        segs.forEach(([s, en]) => {
        const a = num(vals[s]); const z = num(vals[en]);
        let marks = '';
        if (a && z && a.length === z.length) {
          // progress along the component that moves most
          let c = 0; a.forEach((_, q) => { if (Math.abs(z[q] - a[q]) > Math.abs(z[c] - a[c])) c = q; });
          const span = z[c] - a[c];
          if (Math.abs(span) > 1e-6) {
            marks = [0.1, 0.5, 0.9, 0.99].map((f) => { for (let k = s; k <= en; k++) { const v = num(vals[k]); if (v && (v[c] - a[c]) / span >= f) return Math.round(rec[k][0] - t0); } return '-'; }).join('/');
          }
        }
        const name = `${e.tagName.toLowerCase()}.${String(e.className.baseVal ?? e.className).split(' ').filter(Boolean).slice(0, 2).join('.')}`;
        out.push({ name, p, start: Math.round(rec[s][0] - t0), end: Math.round(rec[en][0] - t0), from: vals[s], to: vals[en], marks });
        });
      });
    });
    return out;
  }, PROPS);
  const short = (v) => String(v).replace(/matrix\(1, 0, 0, 1, /, 'tr(').replace(/rgba?\(/, '(').slice(0, 34);
  console.log(`== ${round} (${url}, ${width}x${height}${scroll ? `, scrolled ${scroll}` : ''}): ${rows.length} changes`);
  rows.forEach((r) => console.log(`  ${r.name.slice(0, 34).padEnd(34)} ${r.p.padEnd(15)} ${String(r.start).padStart(5)}→${String(r.end).padEnd(5)} ${short(r.from).padEnd(34)} → ${short(r.to).padEnd(34)} ${r.marks ? `10/50/90/99% ${r.marks}` : ''}`));
  await page.waitForTimeout(500);
}
await browser.close();
