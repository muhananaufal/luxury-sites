// Arboria home: hero reveal, marquees, the pinned innovation cards, story slider and the nature list.
import { lenis, onTick, revealStart, setStripes, tween, clamp01, holdCursor, refreshCursor } from './main.js';

const mobile = () => innerWidth < 768;
const pageTop = (el) => el.getBoundingClientRect().top + lenis.scroll;

/* ---------- hero: everything starts with the preloader's fade; delays and eases are in home.css ---------- */
const hero = document.querySelector('.hero');
revealStart.then(() => {
  // the bottom lines rise one after another across both blocks: 1.138s, then every 0.15s
  hero.querySelectorAll('.text-bottom .line').forEach((l, k) => { l.style.transitionDelay = `${1.138 + k * 0.15}s`; });
  hero.classList.add('is-in');
  hero.querySelectorAll('[data-lines]').forEach((el) => el.classList.add('is-in'));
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
  // text: halfway through each card's reveal the old title and text rise out while the new ones rise in
  const active = Math.max(0, Math.min(4, Math.floor(rel / STEP() + 0.5)));
  for (let k = 0; k < 5; k++) showCard(k, k === active);
  // one step is one digit row; the rows are 14u tall on desktop and 12u on phones, so step by the share of the column
  counter.style.transform = `translateY(${(-100 / counter.children.length) * active}%)`;
});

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

/* ---------- nature list: the hovered row's image wipes up over the others and settles from 1.2x ---------- */
// measured: the clip opens in about 0.7s and the scale settles in about 1.3s, both easing out sharply;
// nothing is undone on leaving, and each new image simply stacks above the last
const susImgs = [...document.querySelectorAll('.sustainability-page .image-wrapper .image:not(.image-m)')];
const quartOut = (k) => 1 - (1 - k) ** 4;
let susTop = 1;
let susLast = 0;
susImgs.forEach((im, i) => { im.style.zIndex = i === 0 ? '1' : '0'; });
document.querySelectorAll('.buttonlist-directional').forEach((a) => a.addEventListener('mouseenter', () => {
  const i = +a.dataset.i;
  if (i === susLast || !susImgs[i]) return;
  susLast = i;
  const im = susImgs[i];
  const run = (im.__run = (im.__run || 0) + 1);
  im.style.zIndex = String(++susTop);
  tween(700, quartOut, (p) => { if (im.__run === run) im.style.clipPath = `inset(${(1 - p) * 100}% 0 0 0)`; });
  tween(1300, quartOut, (p) => { if (im.__run === run) im.style.transform = `scale(${1.2 - 0.2 * p})`; });
}));

/* ---------- the film in a lightbox: opened from the hero (desktop click, phone play button) ---------- */
// measured: the dark layer is revealed upward by its clip in about 1.2s while the film settles from 1.184x,
// and it closes by collapsing upward; a click anywhere on it or Escape closes it
const player = document.createElement('div');
player.className = 'video-player';
player.setAttribute('role', 'dialog');
player.setAttribute('aria-modal', 'true');
player.setAttribute('aria-label', 'Film');
player.dataset.cursor = 'close';
player.innerHTML = `<div class="bg"></div>
  <div class="media">
    <div class="video-wrapper"><video src="${video.currentSrc || video.getAttribute('src')}" loop playsinline preload="none"></video></div>
    <div class="controls" data-cursor="">
      <div class="progress-wrapper"><div class="progress-space" role="slider" aria-label="Film position" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" tabindex="0"></div><div class="progress"></div></div>
      <button class="fullscreen" type="button" aria-label="Full screen"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M1 4.5V1h3.5M7.5 1H11v3.5M11 7.5V11H7.5M4.5 11H1V7.5" fill="none" stroke="currentColor" stroke-width="1.2"/></svg></button>
    </div>
  </div>`;
const shade = document.createElement('div');
shade.className = 'overlay-video';
document.body.append(shade, player);
const film = player.querySelector('video');
const bar = player.querySelector('.progress');
const space = player.querySelector('.progress-space');
let filmOpen = false;
const openFilm = () => {
  if (filmOpen) return;
  filmOpen = true;
  lenis.stop();
  player.classList.remove('closing');
  player.classList.add('open');
  shade.classList.add('on');
  film.currentTime = 0;
  film.play().catch(() => {});
  // the clip still hides the layer on the first frames, so the disc swaps to the close sign a moment later (about 0.18s measured)
  setTimeout(() => { if (filmOpen) holdCursor('close'); }, 180);
};
const closeFilm = () => {
  if (!filmOpen) return;
  filmOpen = false;
  player.classList.add('closing');
  shade.classList.remove('on');
  lenis.start();
  // the disc shrinks away at once and the play disc returns about 0.98s later, as recorded
  holdCursor('');
  setTimeout(() => { if (!filmOpen) holdCursor(null); }, 980);
  setTimeout(() => { if (filmOpen) return; player.classList.remove('open', 'closing'); film.pause(); refreshCursor(); }, 1250);
};
hero.dataset.cursor = 'play';
// phones open it only from the round play button, as the reference does
hero.addEventListener('click', (e) => {
  if (e.target.closest('a, button:not([data-play])')) return;
  if (innerWidth < 768 && !e.target.closest('[data-play]')) return;
  openFilm();
});
player.addEventListener('click', (e) => { if (!e.target.closest('.controls')) closeFilm(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeFilm(); });
player.querySelector('.fullscreen').addEventListener('click', () => { (film.requestFullscreen || film.webkitRequestFullscreen || (() => {})).call(film); });
const seek = (clientX) => {
  const r = space.getBoundingClientRect();
  if (film.duration) film.currentTime = clamp01((clientX - r.left) / r.width) * film.duration;
};
space.addEventListener('click', (e) => seek(e.clientX));
space.addEventListener('keydown', (e) => {
  if (!film.duration) return;
  if (e.key === 'ArrowRight') film.currentTime = Math.min(film.duration, film.currentTime + 1);
  if (e.key === 'ArrowLeft') film.currentTime = Math.max(0, film.currentTime - 1);
});
onTick(() => {
  if (!filmOpen || !film.duration) return;
  const p = film.currentTime / film.duration;
  bar.style.transform = `scaleX(${p})`;
  space.setAttribute('aria-valuenow', String(Math.round(p * 100)));
});
