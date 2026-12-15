// Arboria destinations: autoplaying slideshow (5.5s a slide), stripe image change, thumbnails, keys, swipe and the drawer.
import { lenis, onTick, setStripes, clamp01, holdCursor } from './main.js';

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
// progress bar, measured on the reference: once the fill is full the bar stretches toward the next slot
// (cubic in-out, the last 500ms of a slide), then its far side follows (quart out, 850ms). A thumbnail
// click only slides it over, and the slide timer keeps running.
const MOVE_MS = 850;
const inOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const outQuart = (t) => 1 - Math.pow(1 - t, 4);
const phone = matchMedia('(max-width: 767.98px)');
// the bar spans from slot a's left edge to slot b's right edge
let edges = { a: 0, b: 0 };
let barMove = null;
const drawBar = ({ a, b }) => {
  const w = bar.offsetWidth; const step = w * (phone.matches ? 86 / 76 : 166 / 156);
  bar.style.transform = `translateX(${a * step}px) scaleX(${((b - a) * step + w) / w})`;
};

// titles move letter by letter (each its own box, like the reference, so no kerning across letters)
titles.forEach((t) => {
  const text = t.textContent.trim();
  t.textContent = '';
  const mask = document.createElement('span'); mask.className = 'masking-text';
  const line = document.createElement('span'); line.className = 'line';
  [...text].forEach((c, i) => { const s = document.createElement('span'); s.className = 'char'; s.style.setProperty('--c', i); s.textContent = c; line.append(s); });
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

const go = (n, auto = false) => {
  n = ((n % COUNT) + COUNT) % COUNT;
  if (n === current || changing) return;
  const from = current;
  current = n;
  if (auto) shownAt = performance.now();
  barMove = { from: { ...edges }, to: n, t0: performance.now() };
  zoomStart[n] = performance.now();
  const next = images[n];
  next.classList.add('is-next');
  setStripes(next, 0);
  changing = { next, from, t0: performance.now() };
  [titles, descs, locs].forEach((list) => setText(list, n, true));
  items.forEach((it, i) => it.classList.toggle('active', i === n));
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
  const run = paused ? 0 : t - shownAt;
  if (barMove) {
    const k = outQuart(clamp01((t - barMove.t0) / MOVE_MS));
    const { from, to } = barMove;
    edges = { a: from.a + (to - from.a) * k, b: from.b + (to - from.b) * k };
    if (k >= 1) barMove = null;
  } else {
    const next = (current + 1) % COUNT;
    const k = inOutCubic(clamp01((run - FILL_MS) / (SLIDE_MS - FILL_MS)));
    edges = next > current ? { a: current, b: current + (next - current) * k } : { a: current + (next - current) * k, b: current };
  }
  drawBar(edges);
  if (paused) { fill.style.transform = 'scaleX(0)'; return; }
  fill.style.transform = `scaleX(${clamp01(run / FILL_MS)})`;
  if (run >= SLIDE_MS) go(current + 1, true);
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

// the button's frame: two traced rectangles in a viewBox of its whole-pixel size x 1.2 (redrawn when it resizes)
const discover = drawer.querySelector('.discover');
const NS = 'http://www.w3.org/2000/svg';
const frame = document.createElementNS(NS, 'svg');
frame.setAttribute('class', 'frame');
frame.setAttribute('aria-hidden', 'true');
const framePaths = [0, 1].map(() => { const p = document.createElementNS(NS, 'path'); p.setAttribute('pathLength', '1'); frame.append(p); return p; });
discover.append(frame);
const drawFrame = () => {
  const w = discover.offsetWidth * 1.2; const h = discover.offsetHeight * 1.2;
  if (!w || !h) return;
  frame.setAttribute('viewBox', `0 0 ${w} ${h}`);
  framePaths.forEach((p) => p.setAttribute('d', `M0 ${h}H${w}V0H0Z`));
};
new ResizeObserver(drawFrame).observe(discover);
const drawerFill = drawer.querySelector('.drawer-fill');
const drawerName = drawer.querySelector('[data-drawer-name]');
const scroller = drawer.querySelector('.drawer-content');
// the slide behind steps aside while the drawer is open; on closing its texts rise back from below their masks
const root = document.documentElement;
let backTimer = 0;
const stepAside = (on) => {
  clearTimeout(backTimer);
  if (on) { root.classList.remove('is-drawer-snap', 'is-drawer-back'); root.classList.add('is-drawer-open'); return; }
  root.classList.add('is-drawer-snap');
  root.classList.remove('is-drawer-open');
  void root.offsetWidth;
  root.classList.replace('is-drawer-snap', 'is-drawer-back');
  backTimer = setTimeout(() => root.classList.remove('is-drawer-back'), 1700);
};
const openDrawer = (on) => {
  stepAside(on);
  if (on) {
    const tpl = drawer.querySelector(`[data-drawer-item="${current}"]`);
    drawerFill.replaceChildren(tpl.content.cloneNode(true));
    drawerName.textContent = drawerFill.querySelector('h3').textContent;
    scroller.scrollTop = 0;
    void drawerFill.offsetWidth; // the new photo starts at its zoomed size, so the zoom-out runs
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
// the reference starts its slide timer about 0.7s after the document is parsed, while the opening still covers it
setTimeout(() => {
  shownAt = performance.now();
  zoomStart[0] = performance.now();
  if (!drawer.classList.contains('open')) paused = false;
}, 700);
// the first slide's texts are in place from the start, under the opening, as on the reference
show.classList.add('is-static');
[titles, descs, locs].forEach((list) => list[0].classList.add('is-in'));
requestAnimationFrame(() => requestAnimationFrame(() => show.classList.remove('is-static')));
