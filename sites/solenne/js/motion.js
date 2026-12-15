// Scroll motion for the pages: scrubbed values that follow the scroll position, and reveals that play once
// when an element comes into view. Both were mapped on the reference with tools/scrub-map.mjs.
import { EASE, tween, riseY, split, hideChars, charsIn, reduced } from './anim.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, p) => a + (b - a) * p;
export const progress = (y, start, end) => clamp((y - start) / (end - start));

/* ---------- scrubbing ---------- */
// each scrub gets the scroll position and the viewport height; measure() caches document offsets
export const createScrubs = (lenis) => {
  let items = [];
  const run = () => { const y = lenis.scroll; const vh = innerHeight; for (const it of items) it.update(y, vh); };
  const measure = () => { for (const it of items) it.measure?.(); run(); };
  lenis.on('scroll', run);
  addEventListener('resize', measure);
  return {
    add(item) { items.push(item); item.measure?.(); item.update(lenis.scroll, innerHeight); },
    clear() { items = []; },
    measure,
  };
};
export const docTop = (el) => { let y = 0; let e = el; while (e) { y += e.offsetTop; e = e.offsetParent; } return y; };

/* ---------- lines: a paragraph cut into lines that rise out of their own masks ---------- */
const BREAK = '\u00b6';
export const splitLines = (el) => {
  if (el.dataset.linesDone) return [...el.querySelectorAll('.ln > span')];
  // a <br> is a forced line break; it is kept as a marker word so a later re-split keeps it too
  if (!el.dataset.linesSrc) el.dataset.linesSrc = [...el.childNodes].map((n) => (n.nodeName === 'BR' ? ` ${BREAK} ` : n.textContent)).join('').trim().replace(/\s+/g, ' ');
  const text = el.dataset.linesSrc;
  el.setAttribute('aria-label', text.split(` ${BREAK} `).join(' '));
  el.innerHTML = text.split(' ').map((w) => (w === BREAK ? '<br>' : `<span class="w">${w}</span>`)).join(' ');
  const rows = [];
  let cut = false;
  for (const w of el.childNodes) {
    if (w.nodeName === 'BR') { cut = true; continue; }
    if (w.nodeType !== 1) continue;
    const top = w.offsetTop;
    if (cut || !rows.length || Math.abs(rows[rows.length - 1].top - top) > 2) rows.push({ top, words: [] });
    cut = false;
    rows[rows.length - 1].words.push(w.textContent);
  }
  el.innerHTML = rows.map((r) => `<span class="ln" aria-hidden="true"><span>${r.words.join(' ')}</span></span>`).join('');
  el.dataset.linesDone = '1';
  return [...el.querySelectorAll('.ln > span')];
};

// lines cut before the fonts arrived, or at another width, are cut again; each keeps whether it was shown or hidden
export const resplitLines = (scope) => {
  for (const el of scope.querySelectorAll('[data-lines-done]')) {
    const first = el.querySelector('.ln > span');
    const hidden = first && first.style.transform === 'translateY(110%)';
    delete el.dataset.linesDone;
    splitLines(el).forEach((l) => { l.style.transform = hidden ? 'translateY(110%)' : ''; });
  }
};

/* ---------- reveals ---------- */
// kinds: rise (48u up and in), lines, chars (letters turn in), img (wipe up, picture settles from 1.5x),
// line-v (a rule drawn downward), wipe-x (picture drawn from the left),
// slant (picture wiped in from the right along a slanted edge, settling from 1.5x and a quarter of its width aside)
const prepare = (el) => {
  const kind = el.dataset.reveal;
  // rise moves through the separate translate property, so a transform the element already has (a centring shift,
  // a tilt) stays in place while it comes up
  if (kind === 'rise') { el.style.opacity = '0'; el.style.translate = `0 ${riseY()}px`; }
  else if (kind === 'lines') splitLines(el).forEach((s) => { s.style.transform = 'translateY(110%)'; });
  else if (kind === 'chars') hideChars(el);
  else if (kind === 'img') { el.style.clipPath = 'inset(100% 0% 0% 0%)'; const img = el.querySelector('img'); if (img) img.style.transform = 'scale(1.5)'; }
  else if (kind === 'line-v') el.style.clipPath = 'inset(0% 0% 100% 0%)';
  else if (kind === 'wipe-x') { el.style.clipPath = 'inset(0% 100% 0% 0%)'; el.style.opacity = '0'; }
  else if (kind === 'slant') slantAt(el, 0);
};
export const slantAt = (el, p) => {
  const x = 100 - 100 * p;
  el.style.clipPath = `polygon(${x}% 0%, 100% 0%, ${100 + x / 100}% 100%, ${x * 1.25}% 100%)`;
  const img = el.querySelector('img');
  if (img) img.style.transform = `translateX(${0.25 * el.offsetWidth * (1 - p)}px) scale(${1.5 - 0.5 * p})`;
};
export const play = (el, delay = Number(el.dataset.delay || 0)) => {
  const kind = el.dataset.reveal;
  const clock = performance.now();
  if (kind === 'rise') return tween({ clock, at: delay, dur: 1000, ease: EASE.char, update: (p) => { el.style.opacity = String(p); el.style.translate = `0 ${(1 - p) * riseY()}px`; } }).then(() => { el.style.translate = ''; el.style.opacity = ''; });
  if (kind === 'lines') return Promise.all(splitLines(el).map((s, i) => tween({ clock, at: delay + i * 100, dur: 1000, ease: EASE.char, update: (p) => { s.style.transform = `translateY(${(1 - p) * 110}%)`; } })));
  if (kind === 'chars') return charsIn(el, { clock, at: delay, stagger: 50 });
  if (kind === 'img') {
    const img = el.querySelector('img');
    return tween({ clock, at: delay, dur: 1200, ease: EASE.char, update: (p) => { el.style.clipPath = `inset(${(1 - p) * 100}% 0% 0% 0%)`; if (img) img.style.transform = `scale(${1.5 - 0.5 * p})`; } }).then(() => { el.style.clipPath = ''; });
  }
  if (kind === 'line-v') return tween({ clock, at: delay, dur: 1200, ease: EASE.char, update: (p) => { el.style.clipPath = `inset(0% 0% ${(1 - p) * 100}% 0%)`; } });
  if (kind === 'wipe-x') return tween({ clock, at: delay, dur: 1400, ease: EASE.char, update: (p) => { el.style.clipPath = `inset(0% ${(1 - p) * 100}% 0% 0%)`; el.style.opacity = String(Math.min(1, p * 1.6)); } });
  if (kind === 'slant') return tween({ clock, at: delay, dur: 1200, ease: EASE.inOut, update: (p) => slantAt(el, p) }).then(() => { el.style.clipPath = ''; const img = el.querySelector('img'); if (img) img.style.transform = ''; });
  return Promise.resolve();
};
const PICTURES = new Set(['img', 'slant', 'wipe-x']);
export const setupReveals = (scope) => {
  const els = [...scope.querySelectorAll('[data-reveal]')];
  if (reduced) return () => {};
  let io = null, dead = false;
  // lines are cut by measuring words, so wait for the real fonts first
  let lastW = innerWidth, t = 0;
  const onResize = () => {
    if (innerWidth === lastW) return;
    lastW = innerWidth;
    clearTimeout(t);
    t = setTimeout(() => { if (!dead) resplitLines(scope); }, 200);
  };
  addEventListener('resize', onResize);
  // a weight first used later (a bold label on a hidden slide) can arrive after the first cut
  const onFonts = () => { clearTimeout(t); t = setTimeout(() => { if (!dead) resplitLines(scope); }, 50); };
  document.fonts.addEventListener('loadingdone', onFonts);
  document.fonts.ready.then(() => {
    if (dead) return;
    resplitLines(scope);
    els.forEach(prepare);
    // On the reference, text and rules start 0.3s after they come into view (0.26s here plus the observer's own frame or two) and lines follow each other by 0.1s
    // (timed after small jumps, so the page is not busy); pictures start at once.
    const lag = (el) => (PICTURES.has(el.dataset.reveal) ? 0 : 260) + Number(el.dataset.delay || 0);
    const hit = (entries, obs) => { for (const e of entries) if (e.isIntersecting) { obs.unobserve(e.target); play(e.target, lag(e.target)); } };
    // a rising element starts 48u low, so it is watched against the full viewport
    io = [new IntersectionObserver(hit, { rootMargin: '0px 0px -5% 0px' }), new IntersectionObserver(hit)];
    els.forEach((el) => io[el.dataset.reveal === 'rise' ? 1 : 0].observe(el));
  });
  return () => { dead = true; clearTimeout(t); removeEventListener('resize', onResize); document.fonts.removeEventListener('loadingdone', onFonts); io?.forEach((o) => o.disconnect()); };
};

export { split };
