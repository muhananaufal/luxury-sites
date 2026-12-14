// Arboria (design study): behaviour every page shares, written from timings observed on the reference.
import Lenis from 'lenis';
import { header, footer, extras } from './chrome.js';

document.getElementById('chrome-slot').outerHTML = header();
const footSlot = document.getElementById('footer-slot');
if (footSlot) footSlot.outerHTML = footer();
document.body.insertAdjacentHTML('beforeend', extras());

const root = document.documentElement;
const mobile = () => innerWidth < 768;
export const clamp01 = (v) => Math.min(1, Math.max(0, v));

// the layout switches system at 768, so crossing it rebuilds the page like the reference does
let wasMobile = mobile();
addEventListener('resize', () => { if (mobile() !== wasMobile) location.reload(); });

export const lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
window.lenis = lenis;
const ticks = new Set();
export const onTick = (fn) => ticks.add(fn);
const raf = (t) => { lenis.raf(t); ticks.forEach((fn) => fn(t)); requestAnimationFrame(raf); };
requestAnimationFrame(raf);

/* ---------- stripes: thirty bands, each filled from its own bottom ---------- */
// fill of band i (0 = lowest) for progress p in 0..1; bands start 0.0197 apart and take 0.33 each
const BANDS = 30;
// gap: delay between bands, len: time one band takes, both as parts of the whole run
export const stripes = (p, invert = false, gap = 0.0197, len = 0.33) => {
  const h = 100 / BANDS;
  const on = invert ? 'transparent' : '#000';
  const off = invert ? '#000' : 'transparent';
  const stops = [];
  for (let i = 0; i < BANDS; i++) {
    const f = clamp01((p * ((BANDS - 1) * gap + len) - i * gap) / len);
    const a = (i * h).toFixed(3), m = (i * h + f * h).toFixed(3), z = ((i + 1) * h).toFixed(3);
    stops.push(`${on} ${a}%`, `${on} ${m}%`, `${off} ${m}%`, `${off} ${z}%`);
  }
  return `linear-gradient(0deg, ${stops.join(', ')})`;
};
export const setStripes = (el, p, invert, gap, len) => { const g = stripes(p, invert, gap, len); el.style.webkitMaskImage = g; el.style.maskImage = g; };
export const tween = (ms, ease, fn) => new Promise((done) => {
  const t0 = performance.now();
  const step = (t) => { const k = clamp01((t - t0) / ms); fn(ease(k)); if (k < 1) requestAnimationFrame(step); else done(); };
  requestAnimationFrame(step);
});
export const easeInOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const inOutQuad = (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
const inOutSine = (k) => -(Math.cos(Math.PI * k) - 1) / 2;
export const easeOut = (k) => 1 - (1 - k) ** 4;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- split lines ---------- */
// words are measured where they wrap, then regrouped so each line sits in its own mask
const splitLines = (el) => {
  if (!el.__src) el.__src = el.innerHTML;
  el.innerHTML = el.__src;
  const tokens = [];
  // remember whether a space came before each token, so rebuilt lines keep the original spacing
  let gap = false;
  [...el.childNodes].forEach((n) => {
    if (n.nodeType === 3) {
      const frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.append(' '); gap = true; return; }
        const s = document.createElement('span'); s.className = 'w'; s.textContent = part; s.__gap = gap; gap = false; frag.append(s); tokens.push(s);
      });
      n.replaceWith(frag);
    } else if (n.nodeType === 1) { n.__gap = gap; gap = false; tokens.push(n); }
  });
  el.classList.add('is-split');
  const rows = [];
  tokens.forEach((t) => {
    // an empty indent block sits on the baseline, so it is placed with the word after it
    const ref = t.classList?.contains('spacer') ? (t.nextElementSibling || t) : t;
    const y = Math.round(ref.getBoundingClientRect().top);
    const row = rows.find((r) => Math.abs(r.y - y) < 4);
    if (row) row.items.push(t); else rows.push({ y, items: [t] });
  });
  el.textContent = '';
  rows.forEach((r, i) => {
    const mask = document.createElement('span'); mask.className = 'masking-text';
    const line = document.createElement('span'); line.className = 'line'; line.style.setProperty('--i', i);
    r.items.forEach((t, k) => { if (k && t.__gap) line.append(' '); line.append(t); });
    mask.append(line); el.append(mask);
  });
};
const lineEls = [...document.querySelectorAll('[data-lines]')];
export const splitAll = () => lineEls.forEach(splitLines);
let fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
fontsReady.then(() => {
  splitAll();
  let w = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === w) return;
    w = innerWidth;
    splitAll();
    if (revealing) observeLines();
  });
});

// a block starts as its top enters the viewport and its lines follow 0.1s apart, 1.6s expo.out each; blocks that
// enter together (two columns side by side) start 0.2s apart (tools/reveal-map.mjs on the reference: every block
// starts with its first line at 0.98-0.99 of the viewport); manual blocks are played by page code.
// data-after="s": the block also waits until s seconds after the block before it started (the intro's text
// follows its heading by 0.75-0.78s at 1440 and at 390 even when it is already on screen)
let revealing = false;
const blockObs = new IntersectionObserver((entries) => entries
  .filter((e) => e.isIntersecting)
  .sort((p, q) => p.boundingClientRect.top - q.boundingClientRect.top || p.boundingClientRect.left - q.boundingClientRect.left)
  .forEach((e, k) => {
    const el = e.target;
    blockObs.unobserve(el);
    const now = performance.now();
    let at = now + k * 200;
    if (el.dataset.after) {
      const prev = lineEls[lineEls.indexOf(el) - 1];
      at = Math.max(at, (prev && prev.__startAt ? prev.__startAt : now) + 1000 * Number(el.dataset.after));
    }
    el.__startAt = at;
    el.style.setProperty('--d', `${Math.round(at - now)}ms`);
    el.classList.add('is-in');
  }));
const observeLines = () => lineEls
  .filter((el) => !el.closest('[data-manual]') && !el.classList.contains('is-in'))
  .forEach((el) => blockObs.observe(el));
export const startReveals = () => { revealing = true; observeLines(); };

/* ---------- image parallax ---------- */
// measured on the reference (5 images, 4 viewports): the image moves linearly from -P to +P of its frame's height
// while the frame crosses the viewport (frame top at the bottom edge -> frame bottom at the top edge), and is
// scaled just enough to keep the visible part of the frame covered all the way
const plx = [...document.querySelectorAll('[data-parallax]')].map((box) => ({ box, img: box.querySelector('img'), P: +box.dataset.parallax, S: 1, h: 0 }));
const coverScale = (h, vh, P) => {
  // both edge conditions are piecewise linear in the progress, so their worst case sits on a break point
  const pts = [0, 1, vh / (vh + h), h / (vh + h)];
  return Math.max(1, ...pts.map((p) => {
    const wt = vh - p * (vh + h);
    const ty = (2 * p - 1) * P * h;
    const vt = Math.max(0, -wt); const vb = Math.min(h, vh - wt);
    return Math.max(1 + (2 * (ty - vt)) / h, 1 + (2 * (vb - h - ty)) / h);
  }));
};
const sizePlx = () => plx.forEach((q) => { q.h = q.box.offsetHeight; q.S = coverScale(q.h, innerHeight, q.P); });
sizePlx();
addEventListener('resize', sizePlx);
onTick(() => plx.forEach((q) => {
  const r = q.box.getBoundingClientRect();
  if (!q.h || r.bottom < -50 || r.top > innerHeight + 50) return;
  const p = clamp01((innerHeight - r.top) / (innerHeight + q.h));
  q.img.style.transform = `translate3d(0, ${((2 * p - 1) * q.P * q.h).toFixed(2)}px, 0) scale(${q.S.toFixed(4)})`;
}));

/* ---------- header: hides going down, returns going up; sage once past the first screen ---------- */
// measured on the reference (1px steps, six viewports): hidden on any step down past 130px, back on any step up,
// sage once the scroll passes the viewport height less 300px (no band either way)
const head = document.querySelector('.site-header');
let lastY = 0;
lenis.on('scroll', ({ scroll }) => {
  if (scroll !== lastY) head.classList.toggle('hide', scroll > lastY && scroll > 130 && !root.classList.contains('menu-open'));
  head.classList.toggle('active', scroll > innerHeight - 300);
  lastY = scroll;
});

/* ---------- menu popup ---------- */
const popup = document.querySelector('.popup');
// closing is its own state: the panel folds up while the links and photo stay put, then everything resets
let closeTimer = 0;
const openMenu = (open) => {
  clearTimeout(closeTimer);
  const wasOpen = popup.classList.contains('open');
  popup.classList.remove('closing');
  if (!open && wasOpen) {
    popup.classList.add('closing');
    closeTimer = setTimeout(() => popup.classList.remove('closing'), 1250);
    // Chromium re-checks :hover only after a layout change or a mouse move; a pointer-events change alone waits.
    // One throwaway layout change lets whatever is under a still mouse (the menu button) react at once, as on the reference.
    popup.style.minHeight = '1px';
    requestAnimationFrame(() => { popup.style.minHeight = ''; });
  }
  popup.classList.toggle('open', open);
  root.classList.toggle('menu-open', open);
  popup.setAttribute('aria-hidden', String(!open));
  if (open) { lenis.stop(); head.classList.remove('hide'); } else lenis.start();
};
document.querySelectorAll('[data-menu-open]').forEach((b) => {
  b.addEventListener('click', () => openMenu(!popup.classList.contains('open')));
  b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openMenu(!popup.classList.contains('open')); } });
});
popup.querySelectorAll('[data-menu-close]').forEach((b) => b.addEventListener('click', () => openMenu(false)));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && popup.classList.contains('open')) openMenu(false); });

/* ---------- small things ---------- */
document.querySelectorAll('[data-noop]').forEach((a) => a.addEventListener('click', (e) => e.preventDefault()));
document.querySelectorAll('[data-study-form]').forEach((f) => f.addEventListener('submit', (e) => {
  e.preventDefault();
  const note = f.querySelector('.form-note');
  if (note) note.hidden = false;
}));
document.querySelectorAll('.select-wrapper select').forEach((s) => s.addEventListener('change', () => {
  s.parentElement.querySelector('.code').textContent = s.value;
}));
// same-page anchors scroll with Lenis and close the menu
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href]');
  if (!a) return;
  const url = new URL(a.href, location.href);
  if (url.pathname === location.pathname && url.hash) {
    const t = document.querySelector(url.hash);
    if (!t) return;
    e.preventDefault(); openMenu(false);
    lenis.scrollTo(t, { duration: 1.6 });
  }
});

const cookies = document.querySelector('.popup-cookies');
cookies.querySelector('.okay').addEventListener('click', () => cookies.classList.remove('show'));

/* ---------- cursor: a soft disc that trails the mouse over hosts that ask for one (data-cursor="play" or "close") ---------- */
const cursor = document.querySelector('.base-cursor');
let cx = -100, cy = -100, tx = -100, ty = -100, lastTick = performance.now();
// a layer that covers the page can hold the disc in one mode while it is open (its clip may still hide it from hit testing)
let held = null;
// as on the reference, no disc while the preloader or the arrival cover still hides the page (measured: it shows on the
// next mouse move after the preloader is gone, or as the cover starts to open)
let blocked = true;
const setMode = (target) => {
  const host = target && target.closest ? target.closest('[data-cursor]') : null;
  let mode = host ? host.dataset.cursor : '';
  if (held !== null && !(host && host.dataset.cursor === '' && host.closest('.video-player'))) mode = held;
  if (blocked) mode = '';
  // turning off keeps the last look (size, label) so the disc shrinks away as it was, as on the reference
  if (mode) cursor.dataset.mode = mode;
  cursor.classList.toggle('on', !!mode);
};
// the host under a still mouse changes when a layer opens or the page scrolls, so it can be asked again
export const refreshCursor = () => { if (tx >= 0) setMode(document.elementFromPoint(tx, ty)); };
export const holdCursor = (mode) => { held = mode; refreshCursor(); };
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  if (cx < -50) { cx = e.clientX; cy = e.clientY; }
  tx = e.clientX; ty = e.clientY;
  setMode(e.target);
});
document.documentElement.addEventListener('mouseleave', () => cursor.classList.remove('on'));
addEventListener('scroll', refreshCursor, { passive: true });
onTick(() => {
  const now = performance.now();
  const frames = Math.min(4, (now - lastTick) / 16.67);
  lastTick = now;
  // measured on the reference: about 7.5 % of the gap is closed per 60 fps frame
  const k = 1 - (1 - 0.075) ** frames;
  const dx = (tx - cx) * k, dy = (ty - cy) * k;
  cx += dx; cy += dy;
  // it squeezes a little while travelling fast (down to about 0.94)
  const speed = Math.hypot(dx, dy) / Math.max(frames, 0.01);
  const s = 1 - Math.min(speed / 500, 0.06);
  cursor.style.transform = `translate3d(${cx}px, ${cy}px, 0) scale(${s})`;
});

/* ---------- page transitions ---------- */
const cover = document.querySelector('.base-page-transition');
setStripes(cover, 0);
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href]');
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || a.target) return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin || url.pathname === location.pathname || !/\.html$|\/$/.test(url.pathname)) return;
  e.preventDefault();
  openMenu(false);
  cover.style.pointerEvents = 'auto';
  // recorded on the reference (three runs, click-anchored): the cover waits about 0.17s, then closes in 0.285s
  // (quad in-out) with the bands almost together
  wait(170).then(() => tween(285, inOutQuad, (p) => setStripes(cover, p, false, 0.004, 0.884))).then(() => { location.href = url.href; });
});
addEventListener('pageshow', (e) => { if (e.persisted) { setStripes(cover, 0); cover.style.pointerEvents = 'none'; } });

/* ---------- opening: preloader on a fresh visit, the cover opening on arrival from another page ---------- */
const pre = document.querySelector('.preloader');
const letters = [...pre.querySelectorAll('.lt')];
// the hero starts with the preloader's fade (or, arriving from another page, once the cover has opened)
let markReveal;
export const revealStart = new Promise((r) => { markReveal = r; });
const intro = async () => {
  await fontsReady;
  if (root.classList.contains('arrived')) {
    // held closed for a moment, then each band drains back down to its floor
    setStripes(cover, 1);
    root.classList.add('cover-on');
    await wait(450);
    blocked = false;
    await tween(260, inOutSine, (p) => setStripes(cover, 1 - p, false, 0.004, 0.884));
    setStripes(cover, 0);
    markReveal();
    return;
  }
  lenis.stop();
  root.classList.add('is-loading');
  // letters slide in from scattered offsets, then the whole screen fades to the page colour
  const offs = letters.map((_, i) => [((i * 37) % 9 - 4) * 20, (i % 2 ? 1 : -1) * (40 + (i * 53) % 60)]);
  letters.forEach((l, i) => { l.style.opacity = 0; l.style.transform = `translate(${offs[i][0]}px, ${offs[i][1]}px)`; });
  // timed from navigation start, like the reference: letters from 2.0s, fade at 3.8s for 0.97s
  const at = (ms) => wait(Math.max(0, ms - performance.now()));
  await at(2000);
  await Promise.all(letters.map((l, i) => wait(i * 75 + (i % 3) * 60).then(() => tween(1000, easeOut, (k) => {
    l.style.opacity = Math.min(1, k * 2);
    l.style.transform = `translate(${offs[i][0] * (1 - k)}px, ${offs[i][1] * (1 - k)}px)`;
  }))));
  await at(3774);
  // the reference fades it with power1.out over 0.98s (tools/load-trace.mjs + fit)
  markReveal();
  await tween(980, (k) => 1 - (1 - k) ** 2, (k) => { pre.style.opacity = 1 - k; });
  pre.classList.add('done');
  blocked = false;
  root.classList.remove('is-loading');
  lenis.start();
};
export const ready = intro().then(() => {
  root.classList.add('is-ready');
  startReveals();
  // the reference starts the note 1.3s after the preloader begins to fade, i.e. 0.3s after the fade ends (load-trace)
  setTimeout(() => cookies.classList.add('show'), 300);
});
