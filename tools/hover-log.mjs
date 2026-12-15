// Records what a hover does, frame by frame, on the reference and on the clone, and puts both side by side.
// Unlike motion-log it watches every element on screen (not only the hovered one), their ::before/::after,
// and many properties: opacity, transform, translate/scale/rotate, colours, background, borders, clip-path,
// mask, size, position, filter, SVG stroke/fill/dash. It also reads each changed element's CSS transition,
// so a CSS hover shows its exact duration and easing; JS-driven hovers show up as sampled curves.
//
// Usage:
//   node tools/hover-log.mjs discover <url> [--pre sel] [--width 1440] [--height 900] [--within sel] [--max 80]
//       hovers every link/button (inside --within if given) and lists which ones change anything and what
//   node tools/hover-log.mjs compare <pairs.json> <origUrl> <cloneUrl> [--width 1440] [--height 900] [--name substr]
//       pairs.json: [{ "name": "menu item", "orig": "css", "clone": "css", "pre": {"orig": "css", "clone": "css"},
//                      "away": [x, y] }]   (pre is clicked first, e.g. to open the menu; away is where the mouse leaves to)
//   node tools/hover-log.mjs one <url> <selector> [--pre sel] [--width 1440]
//       full frame-by-frame report for one hover target
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const args = process.argv.slice(2);
const mode = args[0];
const opt = (k, d) => { const i = args.indexOf(k); return i > 0 ? args[i + 1] : d; };
const width = Number(opt('--width', 1440));
const height = Number(opt('--height', 900));
const HOLD = Number(opt('--hold', 1600)); // how long to watch after entering and after leaving

// ---------- in-page helpers (serialised into the page) ----------
const PAGE_HELPERS = () => {
  const PROPS = ['opacity', 'transform', 'translate', 'scale', 'rotate', 'color', 'backgroundColor', 'backgroundImage', 'backgroundSize', 'backgroundPosition',
    'borderTopColor', 'borderBottomColor', 'borderBottomWidth', 'clipPath', 'maskImage', 'webkitMaskImage', 'maskPosition', 'maskSize', 'width', 'height', 'filter',
    'letterSpacing', 'textDecorationLine', 'textDecorationColor', 'textUnderlineOffset', 'stroke', 'fill', 'strokeDashoffset', 'strokeDasharray', 'visibility',
    'zIndex', 'boxShadow', 'outlineColor', 'paddingLeft', 'gap', 'cursor'];
  const short = (v) => (v && v.length > 140 ? v.slice(0, 100) + `…(${v.length})#${[...v].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 0)}` : v);
  const name = (e) => {
    if (!e.__hk) {
      window.__hn = (window.__hn || 0) + 1;
      const cls = typeof e.className === 'string' ? e.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
      const txt = (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 20);
      e.__hk = `${e.tagName.toLowerCase()}${cls ? '.' + cls : ''}${txt ? ` "${txt}"` : ''}#${window.__hn}`;
    }
    return e.__hk;
  };
  // layout size decides, not the drawn box: a line at scaleX(0) draws nothing but is still there to grow
  const visible = (e) => {
    const r = e.getBoundingClientRect();
    const laid = (e.offsetWidth > 0 && e.offsetHeight > 0) || (r.width > 0 && r.height > 0);
    return laid && r.bottom > -50 && r.top < innerHeight + 50 && r.right > -50 && r.left < innerWidth + 50;
  };
  // a cursor follower moves with the mouse on every hover; its position is not a hover effect
  const follower = (e) => e.closest && e.closest(window.__follow || '.base-cursor, .cursor, [class*=cursor-follow]');
  // one snapshot: element key -> property -> value (pseudo elements get their own keys)
  const snap = (els) => {
    const out = {};
    for (const e of els) {
      if (!e.isConnected) continue;
      const k = name(e);
      const s = getComputedStyle(e);
      const r = e.getBoundingClientRect();
      const f = follower(e);
      const o = f ? {} : { x: Math.round(r.left * 10) / 10 + '', y: Math.round(r.top * 10) / 10 + '' };
      for (const p of PROPS) o[p] = short(s[p]);
      if (f === e) delete o.transform;
      // swapped media show up as a new source, not as a style change
      if (e.currentSrc !== undefined || e.tagName === 'IMG') o.src = short((e.currentSrc || e.getAttribute('src') || '').split('/').pop());
      out[k] = o;
      for (const ps of ['::before', '::after']) {
        const q = getComputedStyle(e, ps);
        if (q.content === 'none' || q.content === 'normal') continue;
        const po = {};
        for (const p of PROPS) po[p] = short(q[p]);
        out[k + ps] = po;
      }
    }
    return out;
  };
  const all = () => [...document.querySelectorAll('body *')].filter(visible).slice(0, 2500);
  const diff = (a, b) => {
    const ch = {};
    for (const k of Object.keys(b)) {
      if (!a[k]) continue;
      for (const p of Object.keys(b[k])) if (a[k][p] !== b[k][p] && !(p === 'cursor')) (ch[k] = ch[k] || {})[p] = [a[k][p], b[k][p]];
    }
    return ch;
  };
  // which elements change at all during a hover: snapshots at several moments
  window.__hoverScanStart = () => { window.__hb = snap(all()); window.__hs = []; };
  window.__hoverScanTake = () => { const s = snap(all()); window.__hs.push(diff(window.__hb, s)); };
  window.__noiseStart = () => { window.__nb = snap(all()); };
  window.__noiseTake = () => { const d = diff(window.__nb, snap(all())); window.__noise = window.__noise || {}; for (const [k, ps] of Object.entries(d)) for (const p of Object.keys(ps)) window.__noise[k + '|' + p] = 1; };
  window.__noiseReset = () => { window.__noise = {}; };
  window.__hoverScanResult = () => {
    const merged = {};
    const noise = window.__noise || {};
    for (const d of window.__hs) for (const [k, ps] of Object.entries(d)) { merged[k] = merged[k] || {}; for (const [p, v] of Object.entries(ps)) { if (noise[k + '|' + p]) continue; merged[k][p] = merged[k][p] ? [merged[k][p][0], v[1]] : v; } if (!Object.keys(merged[k]).length) delete merged[k]; }
    return merged;
  };
  // frame recorder for a known set of elements
  window.__recStart = (keys) => {
    const byKey = new Map();
    for (const e of document.querySelectorAll('body *')) if (e.__hk && keys.some((k) => k === e.__hk || k.startsWith(e.__hk + '::'))) byKey.set(e.__hk, e);
    const els = [...byKey.values()];
    const t0 = performance.now();
    const rows = {};
    window.__recStop = false;
    const frame = () => {
      const t = Math.round(performance.now() - t0);
      const s = snap(els);
      for (const [k, o] of Object.entries(s)) {
        if (!keys.includes(k)) continue;
        for (const [p, v] of Object.entries(o)) {
          const id = k + ' | ' + p;
          const row = rows[id] || (rows[id] = []);
          if (!row.length || row.at(-1)[1] !== v) row.push([t, v]);
        }
      }
      if (!window.__recStop) requestAnimationFrame(frame);
    };
    frame();
    window.__recRows = rows;
    // CSS transitions declared on the changed elements, the exact timing of a CSS hover
    window.__recTransitions = Object.fromEntries(els.map((e) => { const s = getComputedStyle(e); return [e.__hk, `${s.transitionProperty} ${s.transitionDuration} ${s.transitionTimingFunction} ${s.transitionDelay}`]; }));
    return els.length;
  };
  window.__recAnims = () => document.getAnimations().map((a) => {
    const tg = a.effect && a.effect.target; const tm = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming() : {};
    return `${a.constructor.name} ${a.transitionProperty || a.animationName || ''} on ${tg && tg.__hk ? tg.__hk : tg ? tg.tagName : '?'} dur ${Math.round(tm.duration || 0)} delay ${Math.round(tm.delay || 0)} ease ${tm.easing || ''}`;
  });
};

// ---------- summarising a recorded track ----------
// 'none' is the identity, so a transform from none to a matrix still gets a curve
const ID = { transform: 'matrix(1, 0, 0, 1, 0, 0)', translate: '0px 0px', scale: '1', rotate: '0deg' };
const norm = (v) => (v === 'none' ? ID.transform : v);
const nums = (v) => (String(norm(v)).match(/-?\d*\.?\d+(e-?\d+)?/g) || []).map(Number);
const progress = (a, b, v) => {
  const A = nums(a), B = nums(b), V = nums(v);
  if (A.length !== B.length || V.length !== A.length) return v === b ? 1 : 0;
  let sum = 0, n = 0;
  for (let i = 0; i < A.length; i++) if (Math.abs(B[i] - A[i]) > 1e-6) { sum += (V[i] - A[i]) / (B[i] - A[i]); n++; }
  return n ? sum / n : 1;
};
const summary = (row) => {
  if (row.length < 2) return null;
  const a = row[0][1], b = row.at(-1)[1];
  const t1 = Math.max(0, row[1][0] - 17), t2 = row.at(-1)[0];
  const at = (q) => { const tq = t1 + (t2 - t1) * q; let v = row[0][1]; for (const [t, x] of row) if (t <= tq) v = x; return progress(a, b, v).toFixed(2); };
  return { t1, t2, a, b, curve: `${at(0.25)}/${at(0.5)}/${at(0.75)}` };
};

const openBrowser = () => chromium.launch({ channel: 'msedge' });
const prepare = async (browser, url, pre, keepCookie = false) => {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(url, { waitUntil: process.env.GOTO || 'load', timeout: 90000 });
  await page.waitForTimeout(Number(process.env.PREWAIT || 6500)); // past the intro on both sites
  await page.evaluate(PAGE_HELPERS);
  // the cookie note sits over the page corner on both; close it so it never catches the mouse
  if (!keepCookie) await page.evaluate(() => { for (const b of document.querySelectorAll('button, a, [role=button], span')) if (/^(okay|ok|accept)$/i.test((b.textContent || '').trim()) && b.closest('[class*=cookie]') && !b.children.length) { b.click(); break; } });
  if (pre) { await page.locator(pre).first().click(); await page.waitForTimeout(2200); }
  await page.mouse.move(2, Math.round(height / 2));
  await page.waitForTimeout(400);
  return page;
};
const bring = async (page, loc) => {
  await loc.evaluate((e) => { const r = e.getBoundingClientRect(); if (r.top < 80 || r.bottom > innerHeight - 40) scrollTo(0, scrollY + r.top - innerHeight / 2); });
  await page.waitForTimeout(900);
  await page.mouse.move(2, Math.round(height / 2));
  await page.waitForTimeout(300);
};
// watch the page with the mouse away for a moment; whatever changes then is not caused by the hover
const idleScan = async (page) => {
  await page.evaluate(() => { window.__noiseReset(); window.__noiseStart(); });
  for (const d of [250, 350, 400]) { await page.waitForTimeout(d); await page.evaluate(() => window.__noiseTake()); }
};
const centre = async (loc) => { const r = await loc.boundingBox(); return r ? [r.x + r.width / 2, r.y + r.height / 2] : null; };

// hover one target: find what changes, then record those elements frame by frame in and out
const hoverOnce = async (page, loc, away) => {
  const c = await centre(loc);
  if (!c) return null;
  await idleScan(page);
  await page.evaluate(() => window.__hoverScanStart());
  await page.mouse.move(c[0], c[1], { steps: 3 });
  // snapshots at about 80, 200, 400, 900 and 1500 ms after entering
  for (const d of [80, 120, 200, 500, 600]) { await page.waitForTimeout(d); await page.evaluate(() => window.__hoverScanTake()); }
  await page.mouse.move(away[0], away[1], { steps: 3 });
  await page.waitForTimeout(1500);
  const changed = await page.evaluate(() => window.__hoverScanResult());
  const keys = Object.keys(changed);
  if (!keys.length) return { changed, inRows: {}, outRows: {} };
  // second pass with the recorder on the changed set only, so every frame is cheap
  await page.evaluate((k) => window.__recStart(k), keys);
  await page.mouse.move(c[0], c[1], { steps: 3 });
  await page.waitForTimeout(120);
  const anims = await page.evaluate(() => window.__recAnims());
  await page.waitForTimeout(HOLD - 120);
  const inRows = await page.evaluate(() => { window.__recStop = true; return window.__recRows; });
  const transitions = await page.evaluate(() => window.__recTransitions);
  await page.evaluate((k) => window.__recStart(k), keys);
  await page.mouse.move(away[0], away[1], { steps: 3 });
  await page.waitForTimeout(HOLD);
  const outRows = await page.evaluate(() => { window.__recStop = true; return window.__recRows; });
  return { changed, inRows, outRows, transitions, anims };
};

const describe = (res, label) => {
  const lines = [];
  if (!res) return [`  ${label}: target not found`];
  for (const [phase, rows] of [['in ', res.inRows], ['out', res.outRows]]) {
    for (const [id, row] of Object.entries(rows)) {
      const s = summary(row);
      if (!s || s.a === s.b) continue;
      lines.push(`  ${label} ${phase} ${String(s.t1).padStart(4)}→${String(s.t2).padEnd(4)} p25/50/75 ${s.curve}  ${id}: ${s.a} → ${s.b}`);
    }
  }
  if (res.transitions) for (const [k, t] of Object.entries(res.transitions)) if (!/^all 0s|none 0s/.test(t)) lines.push(`  ${label} css  ${k}: ${t}`);
  return lines;
};

if (mode === 'discover') {
  const url = args[1];
  const within = opt('--within', 'body');
  const max = Number(opt('--max', 80));
  const browser = await openBrowser();
  const page = await prepare(browser, url, opt('--pre', null));
  // every part of a comma list gets each candidate kind, so '.popup, header' means links inside either
  // links and buttons, plus anything else the page marks as clickable with a pointer cursor (a div.btn is easy to miss)
  await page.evaluate((within) => {
    const roots = within.split(',').map((w) => w.trim()).flatMap((w) => [...document.querySelectorAll(w)]);
    for (const r of roots) for (const e of r.querySelectorAll('*')) {
      if (e.closest('a, button, [role=button], label') ) continue;
      const s = getComputedStyle(e);
      if (s.cursor !== 'pointer' || (e.parentElement && getComputedStyle(e.parentElement).cursor === 'pointer')) continue;
      e.setAttribute('data-hover-cand', '');
    }
  }, within);
  const cands = page.locator(within.split(',').map((w) => w.trim()).flatMap((w) => ['a', 'button', '[role=button]', 'label', '[data-hover-cand]'].map((k) => `${w} ${k}`)).join(', '));
  const n = Math.min(await cands.count(), max);
  console.log(`hover discovery on ${url} at ${width}px: ${n} candidates inside ${within}`);
  for (let i = 0; i < n; i++) {
    const loc = cands.nth(i);
    if (!(await loc.isVisible().catch(() => false))) continue;
    const text = ((await loc.textContent().catch(() => '')) || '').trim().replace(/\s+/g, ' ').slice(0, 30);
    await bring(page, loc);
    const c = await centre(loc);
    if (!c) continue;
    const reachable = await loc.evaluate((e, [x, y]) => { const t = document.elementFromPoint(x, y); return !!t && (e === t || e.contains(t) || t.contains(e)); }, c);
    if (!reachable) { console.log(`${String(i).padStart(3)} "${text}" covered or hidden, skipped`); continue; }
    await idleScan(page);
    await page.evaluate(() => window.__hoverScanStart());
    await page.mouse.move(c[0], c[1], { steps: 3 });
    await page.waitForTimeout(250); await page.evaluate(() => window.__hoverScanTake());
    await page.waitForTimeout(1000); await page.evaluate(() => window.__hoverScanTake());
    const ch = await page.evaluate(() => window.__hoverScanResult());
    await page.mouse.move(2, Math.round(height / 2));
    await page.waitForTimeout(700);
    const props = new Set();
    for (const ps of Object.values(ch)) for (const p of Object.keys(ps)) props.add(p);
    const tag = await loc.evaluate((e) => `${e.tagName.toLowerCase()}.${(e.className || '').toString().trim().split(/\s+/)[0]}`);
    console.log(`${String(i).padStart(3)} ${tag} "${text}" -> ${Object.keys(ch).length} changed: ${[...props].join(', ') || '-'}`);
    for (const [k, ps] of Object.entries(ch).slice(0, 6)) console.log(`        ${k}: ${Object.entries(ps).map(([p, [a, b]]) => `${p} ${a} → ${b}`).join(' ; ').slice(0, 300)}`);
  }
  await browser.close();
} else if (mode === 'one' || mode === 'compare') {
  const pairs = mode === 'one'
    ? [{ name: args[2], orig: args[2], url: args[1], pre: { orig: opt('--pre', null) } }]
    : JSON.parse(fs.readFileSync(args[1], 'utf8')).filter((p) => !opt('--name', null) || p.name.includes(opt('--name', '')));
  const browser = await openBrowser();
  for (const p of pairs) {
    console.log(`\n== ${p.name}`);
    const sides = mode === 'one' ? [['ref', p.url, p.orig, p.pre.orig]] : [['ref', args[2], p.orig, p.pre && p.pre.orig], ['cln', args[3], p.clone, p.pre && p.pre.clone]];
    for (const [label, url, sel, pre] of sides) {
      const page = await prepare(browser, url, pre, p.keepCookie);
      const loc = page.locator(sel).first();
      if (!(await loc.count())) { console.log(`  ${label}: ${sel} not found`); await page.close(); continue; }
      await bring(page, loc);
      const res = await hoverOnce(page, loc, p.away || [2, Math.round(height / 2)]);
      describe(res, label).forEach((l) => console.log(l.slice(0, 400)));
      if (res && res.anims && res.anims.length) res.anims.slice(0, 8).forEach((a) => console.log(`  ${label} anim ${a}`));
      await page.close();
    }
  }
  await browser.close();
} else {
  console.log('usage: hover-log.mjs discover <url> | compare <pairs.json> <orig> <clone> | one <url> <selector>');
}
