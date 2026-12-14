// Solenne Residence: preloader with the arch reveal, fixed header, split-letter titles and the page swap.
// Timings were measured on the reference page (ms after DOMContentLoaded) and are replayed from our own start.
import Lenis from 'lenis';
import { chromeHTML, preloaderHTML, flowerSVG } from './chrome.js';

const root = document.documentElement;
const T0 = performance.now();

/* ---------- easing and tweening ---------- */
const bezier = (x1, y1, x2, y2) => {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (t) => ((ax * t + bx) * t + cx) * t;
  const sy = (t) => ((ay * t + by) * t + cy) * t;
  const dx = (t) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) { const e = sx(t) - x; const d = dx(t); if (Math.abs(e) < 1e-6 || Math.abs(d) < 1e-6) break; t -= e / d; }
    let lo = 0, hi = 1;
    if (Math.abs(sx(t) - x) > 1e-5) { t = x; for (let i = 0; i < 30; i++) { if (sx(t) < x) lo = t; else hi = t; t = (lo + hi) / 2; } }
    return sy(t);
  };
};
const EASE = {
  char: bezier(0.26, 1.08, 0.7, 0.96),
  rise: bezier(0.22, 0.22, 0.14, 1.04),
  in2: bezier(0.55, 0.085, 0.68, 0.53),
  in3: bezier(0.55, 0.055, 0.675, 0.19),
  pageIn: bezier(0.72, 0.54, 0.04, 0.86),
  out2: bezier(0.25, 0.46, 0.45, 0.94),
  inOut: bezier(0.45, 0, 0.55, 1),
  archA: bezier(0.75, 0.1, 0.3, 0.9),
  archB: bezier(0.45, 0.3, 0, 0.9),
  zoom: bezier(0.45, 0, 0.15, 1),
};
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// runs update(p) every frame from `at` (ms on the given clock) for `dur` ms; resolves when done
const tween = ({ at = 0, dur, ease = EASE.out2, update, clock = performance.now() }) => new Promise((resolve) => {
  const start = clock + at;
  const step = (now) => {
    const t = (now - start) / dur;
    if (t < 0) { requestAnimationFrame(step); return; }
    update(ease(Math.min(1, t)));
    if (t < 1) requestAnimationFrame(step); else resolve();
  };
  if (reduced) { update(1); resolve(); return; }
  requestAnimationFrame(step);
});
const wait = (ms) => new Promise((r) => setTimeout(r, reduced ? 0 : ms));
const u = () => innerWidth / 1600;

/* ---------- split letters ---------- */
const split = (el) => {
  if (el.dataset.splitDone) return [...el.querySelectorAll('.split-char')];
  const walk = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        for (const ch of child.textContent) {
          if (/\s/.test(ch)) { frag.append(document.createTextNode(ch)); continue; }
          const s = document.createElement('span');
          s.className = 'split-char';
          s.textContent = ch;
          frag.append(s);
        }
        child.replaceWith(frag);
      } else if (child.nodeType === 1) walk(child);
    }
  };
  el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
  walk(el);
  el.dataset.splitDone = '1';
  return [...el.querySelectorAll('.split-char')];
};
// the letters of each line, so every line can run its own stagger
const linesOf = (el) => {
  const lines = el.querySelectorAll('.split-line');
  return lines.length ? [...lines].map((l) => [...l.querySelectorAll('.split-char')]) : [[...el.querySelectorAll('.split-char')]];
};
const halfLine = (el) => parseFloat(getComputedStyle(el).lineHeight) / 2;

// a letter turned edge-on (and dropped half a line) becomes upright; script letters tip over the top instead
const charState = (c, p, mode, drop, sign = 1) => {
  const a = (1 - p) * 90 * sign;
  c.style.transform = mode === 'x' ? `rotateX(${a}deg)` : `translateY(${(1 - p) * drop}px) rotateY(${a}deg)`;
  c.style.opacity = String(p);
};
const hideChars = (el) => {
  const mode = el.dataset.split;
  const drop = halfLine(el);
  for (const c of split(el)) charState(c, 0, mode, drop, mode === 'x' ? Number(el.dataset.splitSign || 1) : 1);
};
const charsIn = (el, { at, stagger, lineGap = 0, dur = 1000, clock }) => {
  const mode = el.dataset.split;
  const drop = mode === 'x' ? 0 : halfLine(el);
  const sign = mode === 'x' ? Number(el.dataset.splitSign || 1) : 1;
  const jobs = [];
  linesOf(el).forEach((line, li) => line.forEach((c, i) => {
    charState(c, 0, mode, drop, sign);
    jobs.push(tween({ at: at + li * lineGap + i * stagger, dur, ease: EASE.char, clock, update: (p) => charState(c, p, mode, drop, sign) })
      .then(() => { c.style.transform = ''; c.style.opacity = ''; }));
  }));
  return Promise.all(jobs);
};

/* ---------- page chrome ---------- */
document.getElementById('chrome-slot').outerHTML = chromeHTML() + (root.classList.contains('is-loading') ? preloaderHTML() : '');
const ring = document.querySelector('.h-logo .ring');
let ringStart = null;
const spinRing = (now) => {
  if (ringStart !== null) ring.style.transform = `rotate(${((now - ringStart) / 1000) * 31}deg)`;
  requestAnimationFrame(spinRing);
};
requestAnimationFrame(spinRing);

const fillFlowers = (scope) => scope.querySelectorAll('[data-flower]').forEach((f) => { if (!f.firstChild) f.innerHTML = flowerSVG(Number(f.dataset.flower)); });

/* ---------- smooth scroll and the left scroll bar ---------- */
const lenis = new Lenis({ autoRaf: true });
const fill = document.querySelector('.s-bar .fill');
const thumb = document.querySelector('.s-bar .thumb');
const paintBar = () => {
  const p = lenis.limit > 0 && Number.isFinite(lenis.progress) ? lenis.progress : 0;
  fill.style.transform = `scaleY(${p})`;
  thumb.style.transform = `translateY(${p * 288 * u()}px)`;
  thumb.firstElementChild.textContent = String(Math.round(p * 100)).padStart(2, '0');
};
lenis.on('scroll', paintBar);
paintBar();

/* ---------- page behaviour ---------- */
const setTheme = (main) => { root.dataset.theme = main.dataset.theme; };
const initPage = (main) => {
  fillFlowers(main);
  const hero = main.querySelector('.hero');
  if (hero) {
    hero.querySelectorAll('.hero-tabs .tab').forEach((tab) => tab.addEventListener('click', () => {
      hero.dataset.mode = tab.dataset.mode;
      hero.querySelectorAll('.hero-tabs .tab').forEach((t) => t.classList.toggle('is-active', t === tab));
    }));
  }
};

/* ---------- preloader ---------- */
const playPreloader = async () => {
  const pre = document.querySelector('.preloader');
  const main = document.querySelector('main.page');
  lenis.stop();
  const set = (w, y) => { pre.style.setProperty('--aw', `${w}px`); pre.style.setProperty('--ay', `${y}px`); };
  const H = innerHeight;
  const wA0 = 384 * u(), yA0 = H + 39 * u();
  const wA1 = 575 * u(), yA1 = 156 * u();
  const wB1 = Math.max(1.25 * innerWidth, 2 * H), yB1 = -wB1 / 2;
  set(wA0, yA0);

  const logo = pre.querySelector('.pl-logo');
  const titles = [...pre.querySelectorAll('[data-split]')];
  titles.forEach(hideChars);
  const hero = main.querySelector('.hero');
  const heroSplits = hero ? [...hero.querySelectorAll('[data-split]')] : [...main.querySelectorAll('[data-split]')];
  heroSplits.forEach(hideChars);
  const tabs = hero && hero.querySelector('.hero-tabs');
  const master = hero && hero.querySelector('.hero-bg .master');
  if (tabs) { tabs.style.opacity = '0'; tabs.style.transform = `translate(-50%, ${48 * u()}px)`; }
  if (master) master.style.transform = 'scale(0.75)';

  await document.fonts.ready;
  // times below are ms after DOMContentLoaded, as measured on the reference (its purple sheet stays empty for 1.8 s)
  const clock = Math.max(performance.now(), T0);

  tween({ clock, at: 1872, dur: 1150, ease: EASE.rise, update: (p) => { logo.style.opacity = String(p); logo.style.transform = `translateY(${(1 - p) * 48 * u()}px)`; } });
  const [sideL, plTitle, plScript, sideR] = ['.pl-side.l', '.pl-title', '.pl-script', '.pl-side.r'].map((s) => pre.querySelector(s));
  charsIn(sideL, { clock, at: 2170, stagger: 50 });
  charsIn(sideR, { clock, at: 2400, stagger: 50 });
  charsIn(plTitle, { clock, at: 2290, stagger: 50, lineGap: 150 });
  charsIn(plScript, { clock, at: 2170, stagger: 100 });
  const fadeIns = [[pre.querySelector('.pl-frame'), 1], [pre.querySelector('.pl-watermark'), 0.035], [pre.querySelector('.pl-bottom'), 1]];
  tween({ clock, at: 3227, dur: 870, update: (p) => fadeIns.forEach(([el, to]) => { el.style.opacity = String(p * to); }) });
  const track = pre.querySelector('.pl-progress i');
  tween({ clock, at: 3870, dur: 2100, update: (p) => { track.style.transform = `translateY(${-100 + 55 * p}%)`; } });
  tween({ clock, at: 6000, dur: 1900, ease: EASE.inOut, update: (p) => { track.style.transform = `translateY(${-45 + 45 * p}%)`; } });

  await tween({ clock, at: 7970, dur: 1204, ease: EASE.archA, update: (p) => set(wA0 + (wA1 - wA0) * p, yA0 + (yA1 - yA0) * p) });
  tween({ clock, at: 9560, dur: 1738, ease: EASE.archB, update: (p) => set(wA1 + (wB1 - wA1) * p, yA1 + (yB1 - yA1) * p) });

  // the page under the arch comes alive while the arch opens
  if (tabs) tween({ clock, at: 9743, dur: 1000, ease: EASE.char, update: (p) => { tabs.style.opacity = String(p); tabs.style.transform = `translate(-50%, ${(1 - p) * 48 * u()}px)`; } });
  for (const el of heroSplits) charsIn(el, { clock, at: 9800, stagger: el.dataset.split === 'x' ? 100 : 50, lineGap: 60 });
  if (master) tween({ clock, at: 10000, dur: 1050, ease: EASE.zoom, update: (p) => { master.style.transform = `scale(${0.75 + 0.25 * p})`; } });
  setTimeout(() => { ringStart = performance.now(); }, Math.max(0, clock + 9793 - performance.now()));

  await wait(Math.max(0, clock + 11700 - performance.now()));
  root.classList.remove('is-loading');
  pre.remove();
  if (master) master.style.transform = '';
  lenis.start();
};

/* ---------- page swap ---------- */
let swapping = false;
const isSwappable = (a) => {
  if (!a || a.target === '_blank' || a.hasAttribute('download')) return false;
  const url = new URL(a.href, location.href);
  return url.origin === location.origin && /\/(index|apartments)\.html$|\/$/.test(url.pathname) && url.pathname !== location.pathname;
};
const fetchMain = async (url) => {
  const html = await (await fetch(url)).text();
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return document.importNode(doc.querySelector('main.page'), true);
};
const swap = async (url, push) => {
  if (swapping) return;
  swapping = true;
  const old = document.querySelector('main.page');
  const next = fetchMain(url);
  const clock = performance.now();
  const title = old.querySelector('[data-page-title]');
  if (title) {
    split(title);
    linesOf(title).flat().forEach((c, i) => tween({ clock, at: 60 + i * 25, dur: 330, ease: EASE.in3, update: (p) => { c.style.transform = `rotateY(${-90 * p}deg)`; c.style.opacity = String(1 - p); } }));
  }
  const tabs = old.querySelector('.hero-tabs');
  if (tabs) tween({ clock, at: 0, dur: 400, update: (p) => { tabs.style.opacity = String(1 - p); } });
  await tween({ clock, at: 100, dur: 690, ease: EASE.in3, update: (p) => { old.style.opacity = String(1 - p); } });

  const main = await next;
  main.style.opacity = '0';
  main.querySelectorAll('[data-split]').forEach(hideChars);
  old.replaceWith(main);
  if (push) history.pushState({}, '', url);
  document.title = main.dataset.title;
  lenis.scrollTo(0, { immediate: true, force: true });
  lenis.resize();
  paintBar();
  initPage(main);
  main.querySelectorAll('[data-split]').forEach(hideChars);
  setTimeout(() => setTheme(main), Math.max(0, clock + 1289 - performance.now()));
  tween({ clock, at: 960, dur: 600, ease: EASE.pageIn, update: (p) => { main.style.opacity = String(p); } }).then(() => { main.style.opacity = ''; });
  const lifts = main.querySelectorAll('.apts-body');
  lifts.forEach((el) => tween({ clock, at: 1000, dur: 1000, ease: EASE.char, update: (p) => { el.style.opacity = String(p); el.style.transform = `translateY(${(1 - p) * 48 * u()}px)`; } }));
  const splits = [...main.querySelectorAll('[data-split]')];
  await Promise.all(splits.map((el) => charsIn(el, { clock, at: 1100, stagger: 50 })));
  swapping = false;
};
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href]');
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || !isSwappable(a)) return;
  e.preventDefault();
  a.classList.add('is-leaving');
  setTimeout(() => a.classList.remove('is-leaving'), 1300);
  swap(a.href, true);
});
addEventListener('popstate', () => swap(location.href, false));

/* ---------- start ---------- */
const first = document.querySelector('main.page');
setTheme(first);
initPage(first);
if (root.classList.contains('is-loading')) playPreloader();
else {
  ringStart = performance.now();
  const clock = performance.now() - 1000; // arriving from another page: play the swap's second half
  first.querySelectorAll('[data-split]').forEach((el) => charsIn(el, { clock, at: 1100, stagger: 50 }));
}
