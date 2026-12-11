// Arboria home: hero reveal, marquees, the pinned innovation cards, story slider and the nature list.
import { lenis, onTick, ready, setStripes, tween, easeInOut, clamp01 } from './main.js';

const mobile = () => innerWidth < 768;
const pageTop = (el) => el.getBoundingClientRect().top + lenis.scroll;

/* ---------- hero: the ink cover opens in stripes, then the title slides up ---------- */
const hero = document.querySelector('.hero');
const heroMask = hero.querySelector('.hero-mask');
setStripes(heroMask, 0, true);
ready.then(async () => {
  hero.querySelector('.text-center').classList.add('is-in');
  await tween(1300, easeInOut, (p) => setStripes(heroMask, p, true));
  heroMask.style.display = 'none';
  hero.classList.add('is-in');
  hero.querySelectorAll('[data-lines]').forEach((el, i) => { el.style.setProperty('--d', `${0.2 + i * 0.1}s`); el.classList.add('is-in'); });
});
hero.querySelectorAll('[data-lines]').forEach((el) => el.setAttribute('data-manual', ''));
const video = hero.querySelector('video');
video.play?.().catch(() => {});

/* ---------- marquees: a steady drift to the left, nudged by scroll speed ---------- */
const marquees = [...document.querySelectorAll('[data-marquee]')].map((m) => {
  const wrap = m.querySelector('.marquee__wrapper');
  const group = wrap.querySelector('.marquee__group');
  wrap.append(group.cloneNode(true));
  return { m, wrap, group, x: 0 };
});
let last = performance.now();
onTick((t) => {
  const dt = Math.min(64, t - last) / 1000; last = t;
  const pxPerSec = 58 * innerWidth / 1440 * (mobile() ? 1440 / 375 * 0.5 : 1);
  const boost = Math.abs(lenis.velocity || 0) * 0.5;
  marquees.forEach((q) => {
    const w = q.group.offsetWidth;
    if (!w) return;
    q.x -= pxPerSec * dt + boost;
    if (q.x <= -w) q.x += w;
    q.wrap.style.transform = `translate3d(${q.x}px, 0, 0)`;
  });
});

/* ---------- wellness image drifts against the scroll ---------- */
const halfImg = document.querySelector('.half-grid .image img');
const halfBox = document.querySelector('.half-grid');
onTick(() => {
  const r = halfBox.getBoundingClientRect();
  if (r.bottom < 0 || r.top > innerHeight) return;
  const p = clamp01((innerHeight - r.top) / (innerHeight + r.height));
  halfImg.style.transform = `scale(1.15) translate3d(0, ${(p - 0.5) * -12}%, 0)`;
});

/* ---------- innovation: pinned for 3600px, one card every 864px ---------- */
const spacer = document.querySelector('.pin-spacer');
const sec = spacer.querySelector('.innovation');
const bgs = [...sec.querySelectorAll('.bg .image')];
const centers = [...sec.querySelectorAll('.image-center')];
const titles = [...sec.querySelectorAll('.poster .title')];
const descs = [...sec.querySelectorAll('.poster .desc')];
const counter = sec.querySelector('.current__inner');
const poster = sec.querySelector('.poster');
[...titles, ...descs].forEach((el) => el.setAttribute('data-manual', ''));
const STEP = () => innerHeight * 0.96;
const posterIn = (on) => {
  poster.style.transition = 'transform 1.4s cubic-bezier(0.19, 1, 0.22, 1)';
  poster.style.transform = on ? 'none' : `translateY(${innerHeight * 1.91}px)`;
};
poster.style.transform = `translateY(${innerHeight * 1.91}px)`;
let posterShown = false;
const textState = [];
const showCard = (k, on) => {
  if (textState[k] === on) return;
  textState[k] = on;
  [titles[k], descs[k]].forEach((el) => {
    if (on) { el.classList.remove('is-out'); el.classList.add('is-in'); }
    else if (el.classList.contains('is-in')) { el.classList.add('is-out'); el.classList.remove('is-in'); }
  });
};
const unit = () => (mobile() ? innerWidth / 375 : innerWidth / 1440);
onTick(() => {
  const top = pageTop(spacer);
  const s = lenis.scroll;
  const rel = s - top;
  const secTop = top - s;
  const want = secTop < innerHeight * 0.5;
  if (want !== posterShown) { posterShown = want; posterIn(want); }
  if (secTop > innerHeight || rel > spacer.offsetHeight) return;

  // cards: each later image is uncovered by thirty bands filling from their own bottom
  for (let k = 1; k < 5; k++) {
    const p = clamp01((rel - (k - 1) * STEP()) / STEP());
    if (mobile()) bgs[k].style.clipPath = `inset(${(100 * (1 - p)).toFixed(2)}% 0 0 0)`;
    else setStripes(bgs[k], p);
    centers[k].style.clipPath = `inset(${(100 * (1 - p)).toFixed(2)}% 0 0 0)`;
  }
  // background settles from 1.1 to 1 starting just before the middle of its card
  bgs.forEach((b, k) => {
    const p0 = (k - 1 + 0.43) * STEP();
    const q = k === 0 ? clamp01(rel / (STEP() * 0.6)) : clamp01((rel - p0) / (STEP() * 1.35));
    const par = k === 4 && rel > innerHeight * 4 ? (rel - innerHeight * 4) * 0.3 : 0;
    b.style.transform = `translate3d(0, ${par}px, 0) scale(${1.1 - 0.1 * q})`;
  });
  // text: the current card leaves near its middle, the next arrives as its image completes
  const active = Math.max(0, Math.min(4, Math.floor((rel + 50) / STEP())));
  for (let k = 0; k < 5; k++) {
    const enter = k === 0 ? -Infinity : k * STEP() - 50;
    const leave = k === 4 ? Infinity : k * STEP() + 0.486 * STEP();
    showCard(k, rel >= enter && rel < leave);
  }
  counter.style.transform = `translateY(${-14 * unit() * active}px)`;
});
if (mobile()) counter.style.transition = 'transform 0.8s cubic-bezier(0.19, 1, 0.22, 1)';
// the first card's text arrives with the poster
const firstObs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { showCard(0, true); firstObs.disconnect(); } }, { threshold: 0.3 });
firstObs.observe(poster);
textState[0] = false;

/* ---------- story slider on phones: drag sideways between the two images ---------- */
const slider = document.querySelector('[data-story-slider] .slider-wrapper');
if (slider && mobile()) {
  let x0 = 0, start = 0, cur = 0, drag = false;
  const max = () => Math.max(0, slider.scrollWidth - slider.parentElement.clientWidth);
  slider.addEventListener('pointerdown', (e) => { drag = true; x0 = e.clientX; start = cur; slider.style.transition = 'none'; });
  addEventListener('pointermove', (e) => { if (!drag) return; cur = Math.min(0, Math.max(-max(), start + e.clientX - x0)); slider.style.transform = `translateX(${cur}px)`; });
  addEventListener('pointerup', () => {
    if (!drag) return; drag = false;
    cur = cur < -max() / 2 ? -max() : 0;
    slider.style.transition = 'transform 0.8s cubic-bezier(0.19, 1, 0.22, 1)';
    slider.style.transform = `translateX(${cur}px)`;
  });
}

/* ---------- nature list: hovering a row wipes its image up over the previous one ---------- */
const susImgs = [...document.querySelectorAll('.sustainability-page .image-wrapper .image:not(.image-m)')];
document.querySelectorAll('.buttonlist-directional').forEach((a) => a.addEventListener('mouseenter', () => {
  const next = susImgs[+a.dataset.i];
  if (next.classList.contains('is-active')) return;
  susImgs.forEach((im) => im.classList.remove('was-active'));
  const cur = susImgs.find((im) => im.classList.contains('is-active'));
  if (cur) { cur.classList.remove('is-active'); cur.classList.add('was-active'); }
  next.classList.add('is-active');
}));
