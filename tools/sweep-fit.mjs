// Measures elements at many viewport sizes and fits each value to  px + b*u + c*v  by least squares, where
// u = width/1440 and v = height/812 (the units these clones are written in). A size written as calc(30 * var(--v))
// on the reference comes out as "30.0v"; one that mixes both, or has a fixed px part, shows that too, with the
// worst miss in px so a bad fit is obvious. Run it on the reference to get the CSS, then on the clone to check it.
//
// Usage: node tools/sweep-fit.mjs <url> <spec.json> [--sizes 1440x900,1440x700,...] [--open selector] [--wait 6000]
//   spec.json: [{ "name": "items top", "sel": ".popup .menu__item", "nth": 0, "prop": "top" }, ...]
//     prop: top | left | width | height | bottom | right (layout box, transforms removed)
//           text-top | text-left | text-width | text-height (the box of the element's text, as drawn)
//           any computed style in px, e.g. fontSize, lineHeight, marginTop, gap
//     sel may hold two selectors as "a|b" (reference|clone) to share one spec between both sides; --side picks
//     rel (optional, also "a|b", with relNth): measure positions from this element's top/left instead of the page
//   --side ref|clone (default ref): which half of "a|b" selectors to use
//   --diff a.json b.json: compare two saved results (--save out.json) instead of measuring
//   --split 768: fit sizes below and from this width separately (rules change at a breakpoint; a joint fit is junk)
//   sizes are read unrounded (getBoundingClientRect of the untransformed box), so 0.25px steps show
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const DEFAULT_SIZES = '1440x900,1440x700,1440x1000,1100x900,1280x800,1600x900,1920x1080,2133x1001,1024x768';

const fit = (rows) => {
  // normal equations for y = a + b*u + c*v
  const X = rows.map(({ u, v }) => [1, u, v]);
  const y = rows.map((r) => r.val);
  const XtX = [0, 1, 2].map((i) => [0, 1, 2].map((j) => X.reduce((s, x) => s + x[i] * x[j], 0)));
  const Xty = [0, 1, 2].map((i) => X.reduce((s, x, k) => s + x[i] * y[k], 0));
  const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const D = det(XtX);
  if (Math.abs(D) < 1e-9) return null;
  const coef = [0, 1, 2].map((c) => det(XtX.map((row, i) => row.map((v, j) => (j === c ? Xty[i] : v)))) / D);
  const miss = Math.max(...rows.map(({ u, v, val }) => Math.abs(coef[0] + coef[1] * u + coef[2] * v - val)));
  return { coef, miss };
};
const split = Number((() => { const i = process.argv.indexOf('--split'); return i >= 0 ? process.argv[i + 1] : 0; })());
// below the split, u is the phone unit (width/375) as in the clones' CSS
const groups = (rows) => (split ? [['<' + split, rows.filter((r) => r.w < split).map((r) => ({ ...r, u: r.w / 375 }))], ['>=' + split, rows.filter((r) => r.w >= split)]].filter(([, g]) => g.length) : [['', rows]]);
const showAll = (rows) => groups(rows).map(([n, g]) => `${n ? n + ': ' : ''}${show(fit(g))}`).join('   |   ');
const show = (f) => {
  if (!f) return 'no fit';
  const [a, b, c] = f.coef;
  const parts = [];
  if (Math.abs(a) >= 0.3) parts.push(`${a.toFixed(1)}px`);
  if (Math.abs(b) >= 0.05) parts.push(`${b.toFixed(1)}u`);
  if (Math.abs(c) >= 0.05) parts.push(`${c.toFixed(1)}v`);
  return `${parts.join(' + ') || '0'}   (worst miss ${f.miss.toFixed(1)}px)`;
};

if (opt('--diff', null)) {
  const i = args.indexOf('--diff');
  const [a, b] = [JSON.parse(readFileSync(args[i + 1], 'utf8')), JSON.parse(readFileSync(args[i + 2], 'utf8'))];
  for (const name of Object.keys(a)) {
    const ra = a[name]; const rb = b[name] || [];
    const worst = Math.max(...ra.map((r) => { const o = rb.find((x) => x.w === r.w && x.h === r.h); return o ? Math.abs(o.val - r.val) : Infinity; }));
    console.log(`${worst > 1 ? '!' : ' '} ${name.padEnd(28)} ref ${showAll(ra)}\n  ${''.padEnd(28)} cln ${showAll(rb)}   worst gap ${worst.toFixed(1)}px`);
  }
  process.exit(0);
}

const [url, specFile] = args;
if (!specFile) throw new Error('usage: sweep-fit.mjs <url> <spec.json> [--sizes ...] [--open sel] [--side ref|clone] [--save out.json]');
const side = opt('--side', 'ref');
const pick = (s) => (s && s.includes('|') ? s.split('|')[side === 'ref' ? 0 : 1] : s);
const spec = JSON.parse(readFileSync(specFile, 'utf8'));
const sizes = opt('--sizes', DEFAULT_SIZES).split(',').map((s) => s.split('x').map(Number));
const open = pick(opt('--open', null));
const results = Object.fromEntries(spec.map((s) => [s.name, []]));

const browser = await chromium.launch({ channel: 'msedge' });
for (const [w, h] of sizes) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.goto(url, { waitUntil: 'load', timeout: 90000 });
  await page.waitForTimeout(Number(opt('--wait', 6000)));
  if (open) { await page.locator(open).first().click(); await page.waitForTimeout(2800); }
  await page.mouse.move(w / 2, h - 2);
  await page.waitForTimeout(600);
  const pickSide = (s) => (s && s.includes('|') ? s.split('|')[side === 'ref' ? 0 : 1] : s);
  const vals = await page.evaluate((spec) => spec.map(({ sel, nth = 0, prop, rel, relNth = 0 }) => {
    const e = document.querySelectorAll(sel)[nth];
    if (!e) return null;
    // positions are page coordinates, or relative to the `rel` element's box when the spec names one
    const base = (() => {
      if (!rel) return { top: -scrollY, left: -scrollX };
      // read as drawn: the element sits inside rel, so a transform on rel moves both alike and cancels out
      const r = document.querySelectorAll(rel)[relNth]; return r ? r.getBoundingClientRect() : null;
    })();
    if (!base) return null;
    if (prop.startsWith('text-')) {
      const rg = document.createRange(); rg.selectNodeContents(e); const r = rg.getBoundingClientRect();
      return { top: r.top - base.top, left: r.left - base.left, width: r.width, height: r.height }[prop.slice(5)];
    }
    if (['top', 'left', 'width', 'height', 'bottom', 'right'].includes(prop)) {
      // unrounded layout box; the element's own transform would move or scale the rect, so undo it for the read
      // (an ancestor's is kept: with rel it cancels out)
      const t = e.style.transform; e.style.transform = 'none';
      const rr = e.getBoundingClientRect(); e.style.transform = t;
      return { width: rr.width, height: rr.height, top: rr.top - base.top, left: rr.left - base.left, bottom: rr.bottom - base.top, right: rr.right - base.left }[prop];
    }
    return parseFloat(getComputedStyle(e)[prop]);
  }), spec.map((s) => ({ ...s, sel: pickSide(s.sel), rel: pickSide(s.rel) })));
  spec.forEach((s, i) => { if (vals[i] !== null && !Number.isNaN(vals[i])) results[s.name].push({ w, h, u: w / 1440, v: h / 812, val: vals[i] }); });
  await page.close();
}
await browser.close();
for (const s of spec) console.log(`${s.name.padEnd(28)} ${showAll(results[s.name])}`);
if (opt('--save', null)) writeFileSync(opt('--save'), JSON.stringify(results));
