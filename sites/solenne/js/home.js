// Homepage motion: the pinned hero (drift, zoom), the arch title set round a circle, the three-reasons slider,
// the quote parallax and the soft snap on the slider. Ranges and eases were mapped on the reference page.
import { EASE, bezier, tween, u, split, hideChars, charsIn, charsOut, reduced } from './anim.js';
import { splitLines } from './motion.js';
import { markSVG } from './chrome.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const HERO_OUT = bezier(0.26, 0.14, 0.24, 1.02);
const HERO_ZOOM = bezier(0.98, 0, 0.54, 0.88);
const docTop = (el) => el.getBoundingClientRect().top + window.scrollY;

/* ---------- the title round the arch: every letter placed on the circle and turned to face out ---------- */
const arcText = (box) => {
  const text = box.textContent.trim();
  box.textContent = '';
  const chars = [...text].map((ch) => {
    const s = document.createElement('span');
    s.className = 'ac';
    s.setAttribute('aria-hidden', 'true');
    s.textContent = ch === ' ' ? ' ' : ch;
    const b = document.createElement('i');
    b.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
    s.append(b);
    box.append(s);
    return { s, b, space: ch === ' ' };
  });
  let metrics = null;
  const measure = () => {
    metrics = chars.map(({ s, b }) => ({ w: s.offsetWidth, base: b.offsetTop }));
  };
  const layout = (wordGap) => {
    if (!metrics) measure();
    const W = box.offsetWidth;
    const r = (676 / 1600) * W;
    const cx = W / 2, cy = W / 2;
    const adv = metrics.map((m, i) => m.w * 0.64 + (chars[i].space ? wordGap : 0));
    const total = adv.reduce((a, b) => a + b, 0);
    let s = -total / 2;
    chars.forEach(({ s: el }, i) => {
      const mid = s + adv[i] / 2;
      s += adv[i];
      const th = mid / r;
      const x = cx + r * Math.sin(th), y = cy - r * Math.cos(th);
      const { w, base } = metrics[i];
      el.style.transformOrigin = `${w / 2}px ${base}px`;
      el.style.transform = `translate(${x - w / 2}px, ${y - base}px) rotate(${th}rad) scaleX(0.64)`;
    });
  };
  addEventListener('resize', () => { metrics = null; });
  document.fonts.ready.then(() => { metrics = null; });
  return layout;
};

/* ---------- three reasons ---------- */
const slider = (sec) => {
  const slides = [...sec.querySelectorAll('.ben-slide')];
  const fill = sec.querySelector('.pag-fill');
  const [nPrev, nNext] = sec.querySelectorAll('.pag .n');
  let cur = 0, busy = false, started = false, raf = 0, t0 = 0, visible = false;
  const DUR = 6000;
  const label = () => { nPrev.textContent = String(cur + 1); nNext.textContent = String(((cur + 1) % slides.length) + 1); };
  const clip = (img, x, side) => {
    // the boundary is a slanted line: x at the top, 1.25x at the bottom; side 'l' keeps what is left of it
    img.style.clipPath = side === 'l'
      ? `polygon(0% 0%, ${x}% 0%, ${x * 1.25}% 100%, 0% 100%)`
      : `polygon(${x}% 0%, 100% 0%, ${100 + (100 - x) / 100}% 100%, ${x * 1.25}% 100%)`;
  };
  slides.forEach((s) => { s.querySelectorAll('[data-lines]').forEach((p) => p.dataset.pending = '1'); });
  const linesIn = (s, clock, at) => s.querySelectorAll('[data-lines]').forEach((p, k) => splitLines(p).forEach((l, i) => {
    l.style.transform = 'translateY(100%)';
    tween({ clock, at: at + k * 160 + i * 80, dur: 1000, ease: EASE.char, update: (q) => { l.style.transform = `translateY(${(1 - q) * 100}%)`; } });
  }));
  const linesOut = (s, clock) => s.querySelectorAll('[data-lines]').forEach((p) => splitLines(p).forEach((l, i) => {
    tween({ clock, at: i * 30, dur: 450, ease: EASE.in3, update: (q) => { l.style.transform = `translateY(${-q * 100}%)`; } });
  }));
  const tick = (now) => {
    const p = clamp((now - t0) / DUR);
    fill.style.transform = `scaleX(${p})`;
    if (p >= 1) { go(cur + 1); return; }
    raf = requestAnimationFrame(tick);
  };
  const restart = () => { cancelAnimationFrame(raf); t0 = performance.now(); if (visible && !reduced) raf = requestAnimationFrame(tick); };
  const go = (to) => {
    if (busy) return;
    busy = true;
    cancelAnimationFrame(raf);
    const next = (to + slides.length) % slides.length;
    const a = slides[cur], b = slides[next];
    const clock = performance.now();
    a.classList.add('is-leaving');
    charsOut(a.querySelector('.ben-title'), { clock, at: 0, stagger: 25, dur: 330 });
    linesOut(a, clock);
    const ia = a.querySelector('.ben-img'), ib = b.querySelector('.ben-img');
    hideChars(b.querySelector('.ben-title'));
    b.querySelectorAll('[data-lines]').forEach((p) => splitLines(p).forEach((l) => { l.style.transform = 'translateY(100%)'; }));
    clip(ib, 100, 'r');
    b.classList.add('is-active');
    cur = next;
    label();
    fill.style.transform = 'scaleX(0)';
    t0 = performance.now();
    tween({ clock, at: 0, dur: 1100, ease: EASE.inOut, update: (p) => { clip(ia, 100 - 100 * p, 'l'); clip(ib, 100 - 100 * p, 'r'); } })
      .then(() => { a.classList.remove('is-active', 'is-leaving'); ia.style.clipPath = ''; ib.style.clipPath = ''; });
    charsIn(b.querySelector('.ben-title'), { clock, at: 780, stagger: 50 });
    linesIn(b, clock, 820);
    restart(); // the timer for the new slide runs from the moment it is chosen
    setTimeout(() => { busy = false; }, 1100);
  };
  sec.querySelector('.pag-prev').addEventListener('click', () => go(cur - 1));
  sec.querySelector('.pag-next').addEventListener('click', () => go(cur + 1));
  // first entry: the title turns in, the picture is wiped in from the right, then the timer starts
  const first = slides[0];
  hideChars(first.querySelector('.ben-title'));
  clip(first.querySelector('.ben-img'), 100, 'r');
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !started) {
      started = true;
      const clock = performance.now();
      charsIn(first.querySelector('.ben-title'), { clock, at: 0, stagger: 50 });
      tween({ clock, at: 100, dur: 1100, ease: EASE.inOut, update: (p) => clip(first.querySelector('.ben-img'), 100 - 100 * p, 'r') })
        .then(() => { first.querySelector('.ben-img').style.clipPath = ''; });
      linesIn(first, clock, 200);
      restart();
    } else if (visible) restart();
    else cancelAnimationFrame(raf);
  }, { threshold: 0.35 });
  io.observe(sec);
  label();
  return () => { io.disconnect(); cancelAnimationFrame(raf); };
};

/* ---------- magnetic circle buttons: the label leans toward the pointer ---------- */
const magnetic = (scope) => scope.querySelectorAll('[data-magnetic]').forEach((btn) => {
  const inner = btn.querySelector('[data-magnetic-inner]');
  btn.addEventListener('pointermove', (e) => {
    const r = btn.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    inner.style.transition = 'transform 0.3s var(--ease-out2)';
    inner.style.transform = `translate(${dx * 0.25}px, ${dy * 0.25}px)`;
  });
  btn.addEventListener('pointerleave', () => {
    inner.style.transition = 'transform 0.8s var(--ease-char)';
    inner.style.transform = '';
  });
});

export const initHome = (main, lenis) => {
  const area = main.querySelector('.hero-area');
  if (!area) return () => {};
  const heroS = main.querySelector('.hero-s');
  const heroBg = main.querySelector('.hero-bg');
  const arch = main.querySelector('.arch-intro');
  const quote = main.querySelector('.quote');
  const quoteImg = quote.querySelector('.quote-img img');
  const sDown = document.querySelector('.s-down');
  const mark = main.querySelector('[data-mark]');
  if (mark && !mark.firstChild) mark.innerHTML = markSVG();
  const arcLayout = arcText(main.querySelector('[data-arc-text]'));
  let tops = {};
  const measure = () => { tops = { arch: docTop(arch), archH: arch.offsetHeight, quote: docTop(quote), quoteH: quote.offsetHeight }; };

  const run = () => {
    const y = lenis.scroll, vh = innerHeight, U = u();
    const e = HERO_OUT(clamp(y / (3 * vh)));
    const z = HERO_ZOOM(clamp((y - (tops.arch - (5 / 3) * vh)) / ((8 / 3) * vh)));
    heroS.style.transform = `translate3d(0, ${-800 * U * e}px, 0)`;
    heroBg.style.transform = `translate3d(0, ${-440 * U * e}px, 0) scale(${1 + z})`;
    arcLayout(160 * U * clamp((y - (tops.arch - vh)) / (vh + tops.archH)));
    const q = Math.max(0, y - (tops.quote + tops.quoteH - vh));
    quoteImg.style.transform = q > 0 ? `translate3d(0, ${q * 0.24}px, 0)` : '';
    if (sDown) sDown.style.opacity = String(1 - clamp(y / (0.2 * vh)));
  };
  measure();
  run();
  const offScroll = lenis.on('scroll', run);
  const onResize = () => { measure(); run(); };
  addEventListener('resize', onResize);
  document.fonts.ready.then(() => { measure(); run(); });

  // soft snap: when the scroll comes to rest near the slider, it settles onto it
  const snaps = [...main.querySelectorAll('[data-snap]')];
  let idle = 0, snapping = false;
  const offSnap = lenis.on('scroll', () => {
    clearTimeout(idle);
    if (snapping) return;
    idle = setTimeout(() => {
      const y = lenis.scroll, vh = innerHeight;
      for (const s of snaps) {
        const t = docTop(s);
        if (Math.abs(t - y) > 2 && Math.abs(t - y) < 0.6 * vh) {
          snapping = true;
          setTimeout(() => { snapping = false; }, 1250);
          lenis.scrollTo(t, { duration: 1.1, easing: EASE.inOut });
          break;
        }
      }
    }, 160);
  });

  const stopSlider = slider(main.querySelector('.benefits'));
  magnetic(main);
  return () => { offScroll(); offSnap(); clearTimeout(idle); removeEventListener('resize', onResize); stopSlider(); if (sDown) sDown.style.opacity = ''; };
};
