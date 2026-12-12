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
// the film sinks at 0.55 of the scroll while the hero leaves (reference: 0 -> 0.55 of the hero's height, then held);
// on the separate translate property so the arrival's transform transition does not drag it
onTick(() => {
  const y = 0.55 * Math.min(Math.max(lenis.scroll, 0), hero.offsetHeight);
  video.style.translate = `0 ${y.toFixed(2)}px`;
});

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

/* ---------- innovation: pinned for four viewport heights ---------- */
// every range below was fitted on the reference at 1440x900, 1920x1080 and 390x844 (tools/scrub-map.mjs and a fine
// sweep of the pin), in viewport heights from the pin's start; all of it is linear in the scroll
const spacer = document.querySelector('.pin-spacer');
const sec = spacer.querySelector('.innovation');
const bgs = [...sec.querySelectorAll('.bg .image')];
const centers = [...sec.querySelectorAll('.image-center')];
const inner = sec.querySelector('.image-inner');
const titles = [...sec.querySelectorAll('.poster .title')];
const descs = [...sec.querySelectorAll('.poster .desc')];
const counter = sec.querySelector('.current__inner');
const poster = sec.querySelector('.poster');
[...titles, ...descs].forEach((el) => el.setAttribute('data-manual', ''));
const CARD = { start: 0.0165, step: 0.961 }; // each later card is uncovered over one step
const BG = { start: 0.407, step: 0.7665, len: 1.316 }; // each later background settles 1.1 -> 1
const TEXT = { step: 0.96, band: 0.03 }; // the text swaps half a card in, 0.03 later going down and earlier going up
const posterIn = (on) => {
  poster.style.transition = 'transform 1.4s cubic-bezier(0.19, 1, 0.22, 1)';
  poster.style.transform = on ? 'none' : `translateY(${innerHeight * 1.91}px)`;
};
poster.style.transform = `translateY(${innerHeight * 1.91}px)`;
let posterShown = false;
let active = 0;
const textState = [];
const showCard = (k, on) => {
  if (textState[k] === on) return;
  textState[k] = on;
  [titles[k], descs[k]].forEach((el) => {
    if (on) { el.classList.remove('is-out'); el.classList.add('is-in'); }
    else if (el.classList.contains('is-in')) { el.classList.add('is-out'); el.classList.remove('is-in'); }
  });
};
// the first card's text is in place from the start (on the reference it never rises); its lines do not exist yet
// (they are split once the fonts load), so it simply starts shown
showCard(0, true);
onTick(() => {
  const top = pageTop(spacer);
  const s = lenis.scroll;
  const H = innerHeight;
  // under 800px tall the section is taller than the screen and pins with its middle on the screen's middle, d later
  const secH = sec.offsetHeight;
  const d = Math.max(0, (secH - H) / 2);
  const x = (s - top - d) / H; // viewport heights past the pin's start
  const want = top - s < H * 0.5;
  if (want !== posterShown) { posterShown = want; posterIn(want); }
  if (x < -1.1 - d / H || x > 5.1 + d / H) return;

  // cards: each later image is uncovered by thirty bands filling from their own bottom, the small one by a clip
  for (let k = 1; k < 5; k++) {
    const p = clamp01((x - CARD.start - (k - 1) * CARD.step) / CARD.step);
    if (mobile()) bgs[k].style.clipPath = `inset(${(100 * (1 - p)).toFixed(2)}% 0 0 0)`;
    else setStripes(bgs[k], p);
    centers[k].style.clipPath = `inset(${(100 * (1 - p)).toFixed(2)}% 0 0 0)`;
  }
  // the first background rises 0.3 of the section into place while the section comes up the screen, keeping its
  // 1.1; the others settle to 1 one after another; the last drifts down once the section moves on
  bgs.forEach((b, k) => {
    const q = k === 0 ? 0 : clamp01((x - BG.start - (k - 1) * BG.step) / BG.len);
    let y = 0;
    if (k === 0) y = -0.3 * secH * clamp01((-x * H) / (H + d));
    if (k === 4) y = 0.3 * secH * clamp01(x - 4 - d / H);
    b.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) scale(${(1.1 - 0.1 * q).toFixed(4)})`;
  });
  // the small picture grows 1 -> 1.1 over the whole pin
  inner.style.transform = `scale(${(1 + 0.1 * clamp01((x - 0.022) / 4.002)).toFixed(4)})`;
  // text and counter: the card in view, with a small band either side so a pause on the edge does not flicker
  const mid = (k) => (k - 0.5) * TEXT.step;
  while (active < 4 && x > mid(active + 1) + TEXT.band) active++;
  while (active > 0 && x < mid(active) - TEXT.band) active--;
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

/* ---------- nature images settle from 1.2x while the list scrolls in ---------- */
// measured on the reference (1440 and 390): the pictures' scale runs 1.2 -> 1 linearly from the list's top at the
// viewport bottom to the list's bottom at the viewport bottom (at 1440 the list sits beside the image, on phones below it)
const susList = document.querySelector('.sustainability-page .buttons-section');
const susPics = [...document.querySelectorAll('.sustainability-page .image-wrapper img')];
let susP = -1;
onTick(() => {
  const r = susList.getBoundingClientRect();
  const p = clamp01((innerHeight - r.top) / r.height);
  if (p === susP) return;
  susP = p;
  const sc = `scale(${(1.2 - 0.2 * p).toFixed(4)})`;
  susPics.forEach((im) => { im.style.transform = sc; });
});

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
// a click or tap anywhere on the hero opens it, on phones too (tap-mapped on the reference: film, title, bottom row)
hero.addEventListener('click', (e) => {
  if (e.target.closest('a, button:not([data-play])')) return;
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

/* ---------- hero ink stripes: as the hero scrolls away, 30 bands of ink close over the film from the bottom of each band ----------
   Each band's cover was read off the reference every 10 px of scroll at a 900 px high window (it scales with the window
   height, not the width) and is stored here as two hex digits per band (00-64 = 0-100 %). */
const HERO_STRIPES = '000000000000000000000000000000000000000000000000000000000000,050404030202010000000000000000000000000000000000000000000000,0a0807060403020000000000000000000000000000000000000000000000,0e0d0b080705020100000000000000000000000000000000000000000000,13110e0b0906030100000000000000000000000000000000000000000000,1815120e0b08040100000000000000000000000000000000000000000000,1d1915110d09050100000000000000000000000000000000000000000000,221d19140f0b060100000000000000000000000000000000000000000000,27221c17120c070200000000000000000000000000000000000000000000,2b262019140e080200000000000000000000000000000000000000000000,312b251f19130d0705040303020101000000000000000000000000000000,36302a241e18120c09080705040301000000000000000000000000000000,3b352f29231d17110e0c0a08060402000000000000000000000000000000,403a342e28221c1613100d0b080503000000000000000000000000000000,453f39332d27211b1714110d0a0703000000000000000000000000000000,4a443e38322c26201c1814100c0804000000000000000000000000000000,4f4a443d37312b26201c17120e0904000000000000000000000000000000,554f49433d37312b25201a15100a05000000000000000000000000000000,5a544e48423c36302a241e18120c06000000000000000000000000000000,5b55504b46403b352f29231d17110b050404030202010000000000000000,5c57534e4945403a342e28221c16100a0908060504020100000000000000,5d5955514d49453f39332d27211b150f0d0b090705030100000000000000,5e5b5854514e4a443e38322c26201a14120f0c0a07040200000000000000,5f5d5a5755524f49433d37312b251f1916130f0c09050200000000000000,615f5d5b5957544f49423d37302b251e1b17120f0b060300000000000000,62605f5e5c5b59544e47423c35302a231f1a15110c070300000000000000,6362626160605e59534c47413b352f29231e19130e090300000000000000,646464646464645e58524c46403a342e28221c16100a0400000000000000,646464646464645f59544f49443f39332d27211b150f0905040403020201,646464646464645f5b56514d48433e38322c26201a140e0a080706040302,64646464646464605c5854504c48433d37312b251f19130f0d0b09070503,64646464646464615d5a5753504d48423c36302a241e1813110e0b090603,64646464646464615f5c595754514d47413b352f29231d1815120e0b0804,6464646464646462605e5c5a5856534c47413a352e28231d1915110d0905,646464646464646361605f5d5c5b58524c46403a342e28221d19140f0b06,646464646464646363626161605f5d57514b453f39332d27221c17120c07,6464646464646464646464646464625c56504a443e38322c26201a140e08,6464646464646464646464646464625d57524d47423d37312b251f19130d,6464646464646464646464646464625e5954504b46423c36302a241e1812,6464646464646464646464646464635e5b57534f4b46413b352f29231d17,6464646464646464646464646464635f5c5955524f4b46403a342e28221c,646464646464646464646464646463605e5b585653504b453f39332d2721,646464646464646464646464646463615f5d5b595755514b443f39322d27,6464646464646464646464646464646261605e5d5c5a56504a443e37322c,6464646464646464646464646464646362626160605f5b554f49433d3731,64646464646464646464646464646464646464646464605a544e48423c36,64646464646464646464646464646464646464646464605b55504b46403b,64646464646464646464646464646464646464646464615c57534e494540,64646464646464646464646464646464646464646464615d5955514d4945,64646464646464646464646464646464646464646464625f5b5855514e4b,6464646464646464646464646464646464646464646462605d5a58555250,6464646464646464646464646464646464646464646463615f5d5b595755,646464646464646464646464646464646464646464646362605f5e5c5b5a,646464646464646464646464646464646464646464646363626161605f5f,646464646464646464646464646464646464646464646464646464646464,646464646464646464646464646464646464646464646464646464646464,646464646464646464646464646464646464646464646464646464646464,646464646464646464646464646464646464646464646464646464646464,646464646464646464646464646464646464646464646464646464646464,646464646464646464646464646464646464646464646464646464646464,646464646464646464646464646464646464646464646464646464646464'.split(',').map((row) => row.match(/../g).map((h) => parseInt(h, 16) / 100));
const heroMask = hero.querySelector('.hero-mask');
let heroMaskLast = '';
onTick(() => {
  const t = Math.max(0, (window.scrollY * 900) / window.innerHeight / 10);
  const i = Math.min(HERO_STRIPES.length - 1, Math.floor(t));
  const j = Math.min(HERO_STRIPES.length - 1, i + 1);
  const f = Math.min(1, t - i);
  const band = 100 / 30;
  const stops = [];
  for (let k = 0; k < 30; k++) {
    const cover = HERO_STRIPES[i][k] + (HERO_STRIPES[j][k] - HERO_STRIPES[i][k]) * f;
    const a = k * band; const b = a + cover * band;
    stops.push(`#000 ${a.toFixed(3)}%, #000 ${b.toFixed(3)}%, transparent ${b.toFixed(3)}%, transparent ${(a + band).toFixed(3)}%`);
  }
  const value = `linear-gradient(0deg, ${stops.join(', ')})`;
  if (value === heroMaskLast) return;
  heroMaskLast = value;
  heroMask.style.webkitMaskImage = value;
  heroMask.style.maskImage = value;
});
