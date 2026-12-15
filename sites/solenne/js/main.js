// Solenne Residence: preloader with the arch reveal, fixed header, split-letter titles and the page swap.
// Timings were measured on the reference page (ms after DOMContentLoaded) and are replayed from our own start.
import Lenis from 'lenis';
import { chromeHTML, preloaderHTML, flowerHTML, setupMenu, setupFlip } from './chrome.js';
import { EASE, tween, wait, u, riseY, split, linesOf, hideChars, charsIn, rollLetters } from './anim.js';
import { setupReveals } from './motion.js';
import { initHome, initClose } from './home.js';
import { initApartments } from './apartments.js';
import { modalHTML, setupModal } from './modal.js';

const root = document.documentElement;
const T0 = performance.now();


/* ---------- page chrome ---------- */
document.getElementById('chrome-slot').outerHTML = chromeHTML() + modalHTML() + (root.classList.contains('is-loading') ? preloaderHTML() : '');
const ring = document.querySelector('.h-logo .ring');
let ringStart = null;
const spinRing = (now) => {
  if (ringStart !== null) ring.style.transform = `rotate(${((now - ringStart) / 1000) * 31}deg)`;
  requestAnimationFrame(spinRing);
};
requestAnimationFrame(spinRing);

const fillFlowers = (scope) => scope.querySelectorAll('[data-flower]').forEach((f) => { if (!f.firstChild) f.innerHTML = flowerHTML(Number(f.dataset.flower)); });

/* ---------- smooth scroll and the left scroll bar ---------- */
const lenis = new Lenis({ autoRaf: true });
setupModal(lenis);
setupMenu(lenis);
setupFlip();
rollLetters(document);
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
// the header takes the colour of whatever section sits under its logo; pages without marked sections use the page theme
let themeMain = null;
const headerTheme = () => {
  if (!themeMain) return;
  const probe = 100 * u();
  let theme = themeMain.dataset.theme;
  for (const s of themeMain.querySelectorAll('[data-header]')) {
    if (s.dataset.header === 'skip') continue;
    const r = s.getBoundingClientRect();
    if (r.top <= probe && r.bottom > probe) theme = s.dataset.header; // later sections sit on top of pinned ones
  }
  if (root.dataset.theme !== theme) root.dataset.theme = theme;
};
lenis.on('scroll', headerTheme);
const setTheme = (main) => { themeMain = main; root.dataset.theme = main.dataset.theme; headerTheme(); };
let cleanups = [];
const teardown = () => { cleanups.forEach((f) => f()); cleanups = []; };
const initPage = (main) => {
  fillFlowers(main);
  rollLetters(main);
  cleanups.push(initApartments(main), initHome(main, lenis), initClose(main, lenis), setupReveals(main));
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
  if (tabs) { tabs.style.opacity = '0'; tabs.style.transform = `translate(-50%, ${riseY()}px)`; }
  if (master) master.style.transform = 'scale(0.75)';

  await document.fonts.ready;
  // times below are ms after DOMContentLoaded, as measured on the reference (its purple sheet stays empty for 1.8 s)
  const clock = Math.max(performance.now(), T0);

  tween({ clock, at: 1872, dur: 1150, ease: EASE.rise, update: (p) => { logo.style.opacity = String(p); logo.style.transform = `translateY(${(1 - p) * riseY()}px)`; } });
  const [sideL, plTitle, plScript, sideR] = ['.pl-side.l', '.pl-title', '.pl-script', '.pl-side.r'].map((s) => pre.querySelector(s));
  charsIn(sideL, { clock, at: 2170, stagger: 50 });
  charsIn(sideR, { clock, at: 2400, stagger: 50 });
  charsIn(plTitle, { clock, at: 2290, stagger: 50, lineGap: 150 });
  charsIn(plScript, { clock, at: 2170, stagger: 100 });
  // the watermark stays a whisper: 0.012 gives the same mean lift over the purple as the reference's faint drawing (about 6 of 765)
  const fadeIns = [[pre.querySelector('.pl-frame'), 1], [pre.querySelector('.pl-watermark'), 0.012], [pre.querySelector('.pl-bottom'), 1]];
  tween({ clock, at: 3227, dur: 870, update: (p) => fadeIns.forEach(([el, to]) => { el.style.opacity = String(p * to); }) });
  const track = pre.querySelector('.pl-progress i');
  tween({ clock, at: 3870, dur: 2100, update: (p) => { track.style.transform = `translateY(${-100 + 55 * p}%)`; } });
  tween({ clock, at: 6000, dur: 1900, ease: EASE.inOut, update: (p) => { track.style.transform = `translateY(${-45 + 45 * p}%)`; } });

  await tween({ clock, at: 7970, dur: 1204, ease: EASE.archA, update: (p) => set(wA0 + (wA1 - wA0) * p, yA0 + (yA1 - yA0) * p) });
  tween({ clock, at: 9560, dur: 1738, ease: EASE.archB, update: (p) => set(wA1 + (wB1 - wA1) * p, yA1 + (yB1 - yA1) * p) });

  // the page under the arch comes alive while the arch opens
  if (tabs) tween({ clock, at: 9743, dur: 1000, ease: EASE.char, update: (p) => { tabs.style.opacity = String(p); tabs.style.transform = `translate(-50%, ${(1 - p) * riseY()}px)`; } });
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
  teardown();
  old.replaceWith(main);
  if (push) history.pushState({}, '', url);
  document.title = main.dataset.title;
  lenis.scrollTo(0, { immediate: true, force: true });
  lenis.resize();
  paintBar();
  initPage(main);
  main.querySelectorAll('[data-split]:not([data-own])').forEach(hideChars);
  setTimeout(() => setTheme(main), Math.max(0, clock + 1289 - performance.now()));
  tween({ clock, at: 960, dur: 600, ease: EASE.pageIn, update: (p) => { main.style.opacity = String(p); } }).then(() => { main.style.opacity = ''; });
  const lifts = main.querySelectorAll('.apts-body');
  lifts.forEach((el) => tween({ clock, at: 1000, dur: 1000, ease: EASE.char, update: (p) => { el.style.opacity = String(p); el.style.transform = `translateY(${(1 - p) * riseY()}px)`; } }));
  const splits = [...main.querySelectorAll('[data-split]:not([data-own])')];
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
  first.querySelectorAll('[data-split]:not([data-own])').forEach((el) => charsIn(el, { clock, at: 1100, stagger: 50 }));
}
