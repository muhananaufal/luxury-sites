// Arboria destinations: autoplaying slideshow (5.5s a slide), stripe image change, thumbnails, keys, swipe and the drawer.
import { lenis, onTick, ready, setStripes, clamp01, holdCursor } from './main.js';

const show = document.querySelector('[data-slideshow]');
show.setAttribute('data-manual', '');
const images = [...show.querySelectorAll('.image')];
const scales = images.map((im) => im.querySelector('.image-scale'));
const titles = [...show.querySelectorAll('.title')];
const descs = [...show.querySelectorAll('.desc')];
const locs = [...show.querySelectorAll('.location')];
const items = [...show.querySelectorAll('.preview__item')];
const bar = show.querySelector('.preview__bar');
const fill = show.querySelector('.preview__fill');
const counter = show.querySelector('.current__inner');
const COUNT = images.length;
const SLIDE_MS = 5500;
const FILL_MS = 5000;
const CHANGE_MS = 800;

// titles rise as a whole line; letters are wrapped so the word keeps its kerning in one mask
titles.forEach((t) => {
  const text = t.textContent.trim();
  t.textContent = '';
  const mask = document.createElement('span'); mask.className = 'masking-text';
  const line = document.createElement('span'); line.className = 'line';
  [...text].forEach((c) => { const s = document.createElement('span'); s.className = 'char'; s.textContent = c; line.append(s); });
  mask.append(line); t.append(mask);
});

let current = 0;
let shownAt = performance.now();
let paused = true;
let changing = null;
const zoomStart = images.map(() => performance.now());

const setText = (list, k, on) => list.forEach((el, i) => {
  if (i === k) { el.classList.remove('is-out'); el.classList.toggle('is-in', on); }
  else if (el.classList.contains('is-in')) { el.classList.remove('is-in'); el.classList.add('is-out'); }
});

const go = (n) => {
  n = ((n % COUNT) + COUNT) % COUNT;
  if (n === current || changing) return;
  const from = current;
  current = n;
  shownAt = performance.now();
  zoomStart[n] = performance.now();
  const next = images[n];
  next.classList.add('is-next');
  setStripes(next, 0);
  changing = { next, from, t0: performance.now() };
  [titles, descs, locs].forEach((list) => setText(list, n, true));
  items.forEach((it, i) => it.classList.toggle('active', i === n));
  bar.style.setProperty('--at', n);
  counter.style.transform = `translateY(${-100 * n / COUNT}%)`;
};

onTick((t) => {
  // each image drifts from 1 to 1.093 over its slide
  images.forEach((im, i) => {
    if (i !== current && !(changing && i === changing.from)) return;
    const k = clamp01((t - zoomStart[i]) / (SLIDE_MS + CHANGE_MS));
    scales[i].style.transform = `scale(${1 + 0.093 * k})`;
  });
  if (changing) {
    const p = clamp01((t - changing.t0) / CHANGE_MS);
    setStripes(changing.next, p);
    if (p >= 1) {
      images[changing.from].classList.remove('is-current');
      scales[changing.from].style.transform = 'scale(1)';
      changing.next.classList.remove('is-next');
      changing.next.classList.add('is-current');
      changing.next.style.maskImage = ''; changing.next.style.webkitMaskImage = '';
      changing = null;
    }
  }
  if (paused) { fill.style.transform = 'scaleX(0)'; return; }
  const run = t - shownAt;
  fill.style.transform = `scaleX(${clamp01(run / FILL_MS)})`;
  if (run >= SLIDE_MS) go(current + 1);
});

items.forEach((it) => it.addEventListener('click', () => go(+it.dataset.go)));
addEventListener('keydown', (e) => {
  if (drawer.classList.contains('open')) return;
  if (e.key === 'ArrowRight') go(current + 1);
  if (e.key === 'ArrowLeft') go(current - 1);
});
// phones: a sideways swipe moves one slide
let sx = null, sy = 0;
show.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { sx = e.clientX; sy = e.clientY; } });
show.addEventListener('pointerup', (e) => {
  if (sx === null) return;
  const dx = e.clientX - sx, dy = e.clientY - sy;
  sx = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) go(current + (dx < 0 ? 1 : -1));
});
show.style.touchAction = 'pan-y';

/* ---------- drawer ---------- */
const drawer = document.querySelector('.drawer');
const drawerFill = drawer.querySelector('.drawer-fill');
const drawerName = drawer.querySelector('[data-drawer-name]');
const scroller = drawer.querySelector('.drawer-content');
const openDrawer = (on) => {
  if (on) {
    const tpl = drawer.querySelector(`[data-drawer-item="${current}"]`);
    drawerFill.replaceChildren(tpl.content.cloneNode(true));
    drawerName.textContent = drawerFill.querySelector('h3').textContent;
    scroller.scrollTop = 0;
  }
  drawer.classList.toggle('open', on);
  drawer.setAttribute('aria-hidden', String(!on));
  paused = on;
  if (!on) shownAt = performance.now();
  if (on) lenis.stop(); else lenis.start();
  // no disc over the open drawer; the Explore disc returns once it closes
  holdCursor(on ? '' : null);
};
// as on the reference, a click anywhere on the slide opens the drawer (thumbnails keep their own job)
show.dataset.cursor = 'explore';
show.querySelector('.preview').dataset.cursor = '';
show.addEventListener('click', (e) => { if (!e.target.closest('.preview, a')) openDrawer(true); });
drawer.querySelectorAll('[data-drawer-close]').forEach((b) => b.addEventListener('click', () => openDrawer(false)));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && drawer.classList.contains('open')) openDrawer(false); });

/* ---------- start once the opening has finished ---------- */
ready.then(() => {
  [titles, descs, locs].forEach((list) => list[0].classList.add('is-in'));
  shownAt = performance.now();
  zoomStart[0] = performance.now();
  paused = false;
});
