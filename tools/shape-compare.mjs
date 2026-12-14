// Compares every visible non-text shape of a reference page with the clone at the same spot: icons (svg),
// images and videos, lines and boxes drawn by a background or a border, and ::before/::after pseudo-elements
// (underlines). text-compare covers the words; this covers everything else, so a too-small icon or a missing
// underline shows up without anyone having listed it in a pairs file.
//
// Usage: node tools/shape-compare.mjs <refUrl> <cloneUrl> [--width 1440] [--height 900] [--open 'refSel|cloneSel']
//          [--within 'refSel|cloneSel'] [--wait 6000] [--scroll y|within]
//   --scroll within: scroll each page so its --within container's top is at the top of the viewport
//   --open    clicks these first (the menu button), then compares what is on screen
//   --within  only shapes inside these containers
// Shapes are paired by largest overlap. Reported: position and size (2px tolerance), colour, border, radius,
// opacity, and for svg the stroke width. Exit code 1 when anything differs.
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
const [refUrl, cloneUrl] = args;
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
if (!cloneUrl) throw new Error('usage: shape-compare.mjs <refUrl> <cloneUrl> [--width] [--height] [--open a|b] [--within a|b]');
const width = Number(opt('--width', 1440));
const height = Number(opt('--height', 900));
const wait = Number(opt('--wait', 6000));
const scrollArg = opt('--scroll', '0');
const pick = (v, side) => (v ? v.split('|')[side === 'ref' ? 0 : 1] : null);
const TOL = 2;

function collect(within) {
  const roots = within ? [...document.querySelectorAll(within)] : [document.body];
  const out = [];
  const alphaOf = (e) => { let a = 1; for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.visibility === 'hidden' || s.display === 'none') return 0; a *= +s.opacity; } return a; };
  const clippedOut = (e, r) => {
    for (let a = e.parentElement; a; a = a.parentElement) {
      const s = getComputedStyle(a);
      const c = a.getBoundingClientRect();
      if (s.clipPath && s.clipPath !== 'none' && /inset\(100%|inset\(0px 0px 100%/.test(s.clipPath)) return true;
      if (s.overflow === 'visible' || (c.width === 0 && c.height === 0)) continue;
      if (r.top >= c.bottom - 1 || r.bottom <= c.top + 1 || r.left >= c.right - 1 || r.right <= c.left + 1) return true;
    }
    return false;
  };
  // something opaque drawn over the centre (a menu panel over the header) hides the shape
  const covered = (e, r) => {
    const x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)); const y = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2));
    const top = document.elementFromPoint(x, y);
    if (!top || e.contains(top) || top.closest('.base-cursor, .cursor')) return false;
    // any painted box between the topmost element and the first ancestor shared with this shape covers it
    for (let x = top; x && !x.contains(e); x = x.parentElement) if ((getComputedStyle(x).backgroundColor !== 'rgba(0, 0, 0, 0)' || /^(IMG|VIDEO|CANVAS)$/.test(x.tagName)) && +getComputedStyle(x).opacity > 0.02 && getComputedStyle(x).visibility !== 'hidden') return true;
    return false;
  };
  // getBBox leaves out stroke width: union each shape's box grown by half its stroke, in the svg's user units
  const inkBox = (svg) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of svg.querySelectorAll('path, rect, circle, ellipse, line, polyline, polygon')) {
      const st = getComputedStyle(p); if (st.display === 'none' || st.visibility === 'hidden') continue;
      const b = p.getBBox(); const half = st.stroke !== 'none' ? parseFloat(st.strokeWidth) / 2 : 0;
      // the shape's own transform attribute is not in getBBox: map the corners through it
      const m = p.transform.baseVal.consolidate()?.matrix;
      const corners = [[b.x - half, b.y - half], [b.x + b.width + half, b.y - half], [b.x - half, b.y + b.height + half], [b.x + b.width + half, b.y + b.height + half]]
        .map(([x, y]) => (m ? [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f] : [x, y]));
      for (const [x, y] of corners) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    }
    return x0 === Infinity ? svg.getBBox() : { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
  };
  const onScreen = (r) => r.width >= 1 && r.height >= 1 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  const paints = (s) => {
    const bg = s.backgroundColor !== 'rgba(0, 0, 0, 0)' || s.backgroundImage !== 'none';
    const border = ['Top', 'Right', 'Bottom', 'Left'].some((k) => parseFloat(s[`border${k}Width`]) > 0 && s[`border${k}Style`] !== 'none' && !/rgba\(\d+, \d+, \d+, 0\)/.test(s[`border${k}Color`]));
    return bg || border;
  };
  const desc = (s) => ({
    bg: s.backgroundColor, img: s.backgroundImage === 'none' ? '' : s.backgroundImage.slice(0, 30),
    border: ['Top', 'Right', 'Bottom', 'Left'].map((k) => (parseFloat(s[`border${k}Width`]) > 0 && s[`border${k}Style`] !== 'none' ? `${s[`border${k}Width`]} ${s[`border${k}Color`]}` : '-')).join(' / '),
    radius: s.borderRadius,
  });
  for (const root of roots) {
    for (const e of [root, ...root.querySelectorAll('*')]) {
      if (/^(SCRIPT|STYLE|NOSCRIPT|path|g|line|rect|circle|polyline|polygon|use|defs|clipPath|mask|stop|linearGradient)$/.test(e.tagName)) continue;
      if (e.closest('.base-cursor, .cursor')) continue;
      const s = getComputedStyle(e);
      const r = e.getBoundingClientRect();
      const kind = e.tagName === 'svg' ? 'svg' : /^(IMG|VIDEO|PICTURE|CANVAS)$/.test(e.tagName) ? 'media' : null;
      const base = () => ({ alpha: alphaOf(e), r, path: `${e.tagName.toLowerCase()}${e.classList[0] ? '.' + e.classList[0] : ''}` });
      if (kind && onScreen(r) && !clippedOut(e, r) && !covered(e, r)) {
        const b = base();
        if (b.alpha > 0.02) {
          const sw = kind === 'svg' ? [...e.querySelectorAll('path,line,rect,circle,polyline')].map((p) => getComputedStyle(p).strokeWidth + '/' + getComputedStyle(p).stroke + '/' + getComputedStyle(p).fill).slice(0, 1).join('') : '';
          // for icons the drawn ink matters, not only the box: where the glyph sits inside it, in % of the box
          let ink = '';
          if (kind === 'svg') { try { const bb = inkBox(e); const vb = e.viewBox.baseVal; const vw = vb && vb.width ? vb.width : r.width; const vh = vb && vb.height ? vb.height : r.height; const p = (v, t) => Math.round((v / t) * 20) * 5; ink = `x${p(bb.x - (vb?.x || 0), vw)} y${p(bb.y - (vb?.y || 0), vh)} w${p(bb.width, vw)} h${p(bb.height, vh)}`; } catch { ink = '?'; } }
          out.push({ kind, x: r.left, y: r.top, w: r.width, h: r.height, a: b.alpha, path: b.path, style: { ink, color: s.color } });
        }
      } else if (!kind && e.tagName !== 'BODY' && e.tagName !== 'HTML' && paints(s) && onScreen(r) && !clippedOut(e, r) && !covered(e, r) && r.width < innerWidth * 0.98) {
        const b = base();
        if (b.alpha > 0.02) out.push({ kind: 'box', x: r.left, y: r.top, w: r.width, h: r.height, a: b.alpha, path: b.path, style: desc(s) });
      }
      for (const ps of ['::before', '::after']) {
        const q = getComputedStyle(e, ps);
        if (q.content === 'none' || q.display === 'none' || !paints(q)) continue;
        const w = parseFloat(q.width); const h = parseFloat(q.height);
        if (!(w >= 1 && h >= 1)) continue;
        const m = q.transform.match(/matrix\(([^)]+)\)/);
        const sx = m ? +m[1].split(',')[0] : 1; const sy = m ? +m[1].split(',')[3] : 1;
        if (Math.abs(sx) < 0.02 || Math.abs(sy) < 0.02) continue; // scaled away: not visible at rest
        if (!onScreen(r) || clippedOut(e, r) || covered(e, r)) continue;
        const a = alphaOf(e) * +q.opacity;
        if (a <= 0.02) continue;
        // pseudo boxes have no rect of their own: place them from left/top within the host
        const left = q.left === 'auto' ? 0 : parseFloat(q.left); const top = q.top === 'auto' ? 0 : parseFloat(q.top);
        out.push({ kind: ps, x: r.left + left, y: r.top + top, w: w * Math.abs(sx), h: h * Math.abs(sy), a, path: `${e.tagName.toLowerCase()}${e.classList[0] ? '.' + e.classList[0] : ''}${ps}`, style: desc(q) });
      }
    }
  }
  return out;
}

const snap = async (browser, url, side) => {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(url, { waitUntil: 'load', timeout: 90000 });
  await page.waitForTimeout(wait);
  await page.mouse.move(width / 2, height - 3);
  await page.evaluate(() => { for (const b of document.querySelectorAll('button, a, span')) if (/^(okay|ok|accept)$/i.test((b.textContent || '').trim()) && b.closest('[class*=cookie]') && !b.children.length) { b.click(); break; } });
  // walk down in steps first so scroll-triggered reveals on the way have fired, as a visitor would see them
  const scroll = scrollArg === 'within'
    ? await page.evaluate((sel) => { const e = document.querySelector(sel); return e ? e.getBoundingClientRect().top + scrollY : 0; }, pick(opt('--within', null), side))
    : Number(scrollArg);
  if (scroll) {
    for (let y = 0; y < scroll; y += height * 0.6) { await page.evaluate((y) => scrollTo(0, y), y); await page.waitForTimeout(120); }
    await page.evaluate((y) => (typeof window.lenis?.scrollTo === "function" ? window.lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y)), scroll);
    await page.waitForTimeout(2200);
  }
  const open = pick(opt('--open', null), side);
  if (open) { await page.locator(open).first().click(); await page.waitForTimeout(2800); }
  await page.mouse.move(width / 2, height - 3);
  await page.waitForTimeout(1200);
  const shapes = await page.evaluate(collect, pick(opt('--within', null), side));
  await page.close();
  return shapes;
};

const overlap = (a, b) => {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? (w * h) / Math.max(a.w * a.h, b.w * b.h) : 0;
};
const near = (a, b) => Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2);
const f = (v) => Math.round(v * 10) / 10;

const browser = await chromium.launch({ channel: 'msedge' });
const [ref, clone] = await Promise.all([snap(browser, refUrl, 'ref'), snap(browser, cloneUrl, 'clone')]);
await browser.close();

const used = new Set();
const rows = [];
for (const o of ref.sort((a, b) => a.y - b.y || a.x - b.x)) {
  let best = null; let score = 0;
  clone.forEach((c, i) => {
    // pair like with like: an icon with an icon, a photo with a photo, a painted box or pseudo with the same
    const sort = (k) => (k === 'svg' || k === 'media' ? k : 'box');
    if (used.has(i) || sort(c.kind) !== sort(o.kind)) return;
    const s = overlap(o, c) || (near(o, c) < 30 ? 0.01 / (1 + near(o, c)) : 0);
    if (s > score) { score = s; best = i; }
  });
  const at = `y${Math.round(o.y)} x${Math.round(o.x)} ${f(o.w)}x${f(o.h)}`;
  if (best === null) { rows.push(`  MISSING ${o.kind} ${o.path} ${at} ${JSON.stringify(o.style).slice(0, 110)}`); continue; }
  used.add(best);
  const c = clone[best];
  const d = [];
  for (const k of ['x', 'y', 'w', 'h']) if (Math.abs(o[k] - c[k]) > TOL) d.push(`${k} ${f(o[k])}→${f(c[k])}`);
  if (Math.abs(o.a - c.a) > 0.08) d.push(`alpha ${o.a.toFixed(2)}→${c.a.toFixed(2)}`);
  for (const k of Object.keys(o.style)) if (o.kind !== 'media' && o.style[k] !== c.style[k] && !(k === 'img' && o.style[k] && c.style[k])) d.push(`${k} ${o.style[k] || '-'}→${c.style[k] || '-'}`);
  if (d.length) rows.push(`  ${o.kind} ${o.path} | ${c.path} @${at} :: ${d.join(', ')}`);
}
clone.forEach((c, i) => { if (!used.has(i)) rows.push(`  EXTRA ${c.kind} ${c.path} y${Math.round(c.y)} x${Math.round(c.x)} ${f(c.w)}x${f(c.h)} ${JSON.stringify(c.style).slice(0, 110)}`); });
console.log(`== ${width}x${height}${opt('--open', null) ? ' (opened)' : ''}: ${ref.length} reference shapes, ${clone.length} clone shapes, ${rows.length} differences`);
rows.forEach((r) => console.log(r));
process.exitCode = rows.length ? 1 : 0;
