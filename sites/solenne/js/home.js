// Homepage motion: the pinned hero (drift, zoom), the arch title set round a circle, the three-reasons slider,
// the quote parallax and the soft snap on the slider. Ranges and eases were mapped on the reference page.
import { EASE, bezier, tween, u, riseY, isMob, split, hideChars, charsIn, charsOut, reduced } from './anim.js';
import { splitLines, slantAt } from './motion.js';
import { markSVG } from './chrome.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const HERO_OUT = bezier(0.26, 0.14, 0.24, 1.02);
const HERO_ZOOM = bezier(0.98, 0, 0.54, 0.88);
const TRACK = bezier(0.3, 0, 0.74, 1.06);
const DRAW = bezier(0.56, 0.34, 0.2, 0.7);
const span = (t, a, b) => clamp((t - a) / (b - a));
const SETTLE = bezier(0.28, 0.12, 0.24, 0.92);
// the master plan picture settles from 1.15x over one section height after the section comes in (reference,
// 1440x900 and 390x844 on the same curve)
const MP_SETTLE = bezier(0.26, 0.12, 0.24, 0.98);
const HINT_FADE = bezier(0.74, 0, 0.26, 1);
const AM_ZOOM = bezier(0.4, 0.02, 0.72, 0);
const OPEN = bezier(0.75, 0, 0.25, 1);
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
    const W = box.offsetWidth;
    // the reference draws this title in an SVG 416 units wide, so on phones and tablets the letters grow once more with the width:
    // 40 units times width/416 (35 px at 390, 136 px at 768)
    const fs = isMob() ? `${((40 * W) / 416) * (W / 416)}px` : '';
    if (box.style.fontSize !== fs) { box.style.fontSize = fs; metrics = null; }
    if (!metrics) measure();
    // the baseline rides a circle of 160 of the 416 units on small screens (the reference's textPath), 676 of 1600 on desktop
    const r = (isMob() ? 160 / 416 : 676 / 1600) * W;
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

/* ---------- autoplaying sliders (three reasons, apartment types) ---------- */
// every slide has a split title, a picture wiped in with a slanted edge, [data-lines] text and optional [data-rise] parts
const slider = (sec, { slide, title, img, inDelay }) => {
  const slides = [...sec.querySelectorAll(slide)];
  const fill = sec.querySelector('.pag-fill');
  const [nPrev, nNext] = sec.querySelectorAll('.pag .n');
  let cur = 0, busy = false, started = false, raf = 0, t0 = 0, visible = false;
  const DUR = 6000;
  const label = () => { nPrev.textContent = String(cur + 1); nNext.textContent = String(((cur + 1) % slides.length) + 1); };
  const clip = (el, x, side) => {
    // the boundary is a slanted line: x at the top, 1.25x at the bottom; side 'l' keeps what is left of it
    el.style.clipPath = side === 'l'
      ? `polygon(0% 0%, ${x}% 0%, ${x * 1.25}% 100%, 0% 100%)`
      : `polygon(${x}% 0%, 100% 0%, ${100 + x / 100}% 100%, ${x * 1.25}% 100%)`;
  };
  const rises = (s) => [...s.querySelectorAll('[data-rise]')];
  const hideIn = (s) => {
    hideChars(s.querySelector(title));
    s.querySelectorAll('[data-lines]').forEach((p) => splitLines(p).forEach((l) => { l.style.transform = 'translateY(110%)'; }));
    rises(s).forEach((r) => { r.style.opacity = '0'; r.style.transform = `translateY(${riseY()}px)`; });
  };
  const playIn = (s, clock, at, withTitle = true) => {
    if (withTitle) charsIn(s.querySelector(title), { clock, at, stagger: 50 });
    s.querySelectorAll('[data-lines]').forEach((p, k) => splitLines(p).forEach((l, i) => {
      tween({ clock, at: at + 40 + k * 60 + i * 80, dur: 1000, ease: EASE.char, update: (q) => { l.style.transform = `translateY(${(1 - q) * 110}%)`; } });
    }));
    rises(s).forEach((r) => tween({ clock, at: at + 550, dur: 1000, ease: EASE.char, update: (q) => { r.style.opacity = String(q); r.style.transform = `translateY(${(1 - q) * riseY()}px)`; } })
      .then(() => { r.style.transform = ''; r.style.opacity = ''; }));
  };
  const playOut = (s, clock) => {
    // measured on the reference: title, lines and parts all leave on x^4 over 0.4s; chars 24ms apart, lines 48ms
    charsOut(s.querySelector(title), { clock, at: 0, stagger: 24, dur: 400, ease: EASE.quartIn });
    s.querySelectorAll('[data-lines]').forEach((p) => splitLines(p).forEach((l, i) => {
      tween({ clock, at: i * 48, dur: 400, ease: EASE.quartIn, update: (q) => { l.style.transform = `translateY(${-q * 110}%)`; } });
    }));
    rises(s).forEach((r) => tween({ clock, at: 0, dur: 400, ease: EASE.quartIn, update: (q) => { r.style.opacity = String(1 - q); } }));
  };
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
    playOut(a, clock);
    const ia = a.querySelector(img), ib = b.querySelector(img);
    hideIn(b);
    clip(ib, 100, 'r');
    b.classList.add('is-active');
    cur = next;
    label();
    fill.style.transform = 'scaleX(0)';
    // the edge sweeps right to left; the old picture grows from its right edge while the new one settles from 1.5
    // onto its left edge, both on the wipe's own curve
    const pa = ia.querySelector('img'), pb = ib.querySelector('img');
    pa.style.transformOrigin = '100% 50%';
    pb.style.transformOrigin = '0% 50%';
    tween({ clock, at: 0, dur: 1220, ease: EASE.wipe, update: (p) => {
      clip(ia, 100 - 100 * p, 'l'); clip(ib, 100 - 100 * p, 'r');
      pa.style.transform = `scale(${1 + 0.5 * p})`; pb.style.transform = `scale(${1.5 - 0.5 * p})`;
    } })
      .then(() => {
        a.classList.remove('is-active', 'is-leaving'); ia.style.clipPath = ''; ib.style.clipPath = '';
        for (const pic of [pa, pb]) { pic.style.transform = ''; pic.style.transformOrigin = ''; }
      });
    playIn(b, clock, inDelay);
    restart(); // the timer for the new slide runs from the moment it is chosen
    setTimeout(() => { busy = false; }, 1220);
  };
  sec.querySelector('.pag-prev').addEventListener('click', () => go(cur - 1));
  sec.querySelector('.pag-next').addEventListener('click', () => go(cur + 1));
  // first entry: the title turns in, the picture is wiped in from the right, then the timer starts
  const first = slides[0];
  document.fonts.ready.then(() => { if (!started && !titleShown) hideIn(first); });
  clip(first.querySelector(img), 100, 'r');
  // the first title has its own trigger: on the reference it turns in 0.3s after its top comes over the bottom of the
  // screen, well before the rest of the slide
  const firstTitle = first.querySelector(title);
  let titleShown = false;
  const tio = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting || titleShown) return;
    titleShown = true; tio.disconnect();
    charsIn(firstTitle, { clock: performance.now(), at: 300, stagger: 50 });
  });
  tio.observe(firstTitle);
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !started) {
      started = true;
      const clock = performance.now();
      tween({ clock, at: 100, dur: 1100, ease: EASE.inOut, update: (p) => clip(first.querySelector(img), 100 - 100 * p, 'r') })
        .then(() => { first.querySelector(img).style.clipPath = ''; });
      playIn(first, clock, 0, false);
      restart();
    } else if (visible) restart();
    else cancelAnimationFrame(raf);
  }, { threshold: 0.35 });
  io.observe(sec);
  label();
  return () => { io.disconnect(); tio.disconnect(); cancelAnimationFrame(raf); };
};

/* ---------- amenities: a list of five; the chosen picture is wiped in over the last one ---------- */
const amenities = (sec) => {
  const items = [...sec.querySelectorAll('.am-item')];
  const tabs = [...sec.querySelectorAll('.am-tab')];
  const hl = sec.querySelector('.am-tabs-hl');
  let cur = 0, busy = false;
  const lines = (it) => [...it.querySelectorAll('[data-lines]')].map((p) => splitLines(p));
  const hide = (it) => lines(it).flat().forEach((l) => { l.style.transform = 'translateY(110%)'; });
  // lines come in one after another, title first, 0.1s apart (measured on the reference)
  const show = (it, clock, at) => lines(it).flat().forEach((l, n) => {
    tween({ clock, at: at + n * 100, dur: 1000, ease: EASE.char, update: (q) => { l.style.transform = `translateY(${(1 - q) * 110}%)`; } });
  });
  const go = (to) => {
    if (busy || to === cur) return;
    busy = true;
    const a = items[cur], b = items[to];
    tabs[cur].classList.remove('is-active');
    tabs[to].classList.add('is-active');
    cur = to;
    const clock = performance.now();
    const box = b.querySelector('.am-img'), pic = box.querySelector('img');
    hide(b);
    a.classList.add('is-leaving'); a.style.zIndex = '1';
    b.classList.add('is-active'); b.style.zIndex = '2';
    // measured on the reference, the same change as the sliders: lines leave on x^4 over 0.4s, 48ms apart per block;
    // the edge sweeps over 1.22s; the old picture grows from its right edge, the new one settles onto its left edge
    lines(a).forEach((ls) => ls.forEach((l, i) => tween({ clock, at: i * 48, dur: 400, ease: EASE.quartIn, update: (q) => { l.style.transform = `translateY(${-q * 110}%)`; } })));
    // the marker is one tab tall, so a step of 100% moves it by one tab at every width
    const i0 = items.indexOf(a);
    tween({ clock, at: 0, dur: 820, ease: EASE.wipe, update: (p) => { hl.style.transform = `translateY(${(i0 + (to - i0) * p) * 100}%)`; } });
    const boxA = a.querySelector('.am-img'), picA = boxA.querySelector('img');
    // the scroll parallax owns transform on these pictures, so the change uses the separate scale property
    picA.style.transformOrigin = '100% 50%'; pic.style.transformOrigin = '0% 50%';
    tween({ clock, at: 0, dur: 1220, ease: EASE.wipe, update: (p) => {
      const x = 100 - 100 * p;
      box.style.clipPath = `polygon(${x}% 0%, 100% 0%, ${100 + x / 100}% 100%, ${x * 1.25}% 100%)`;
      boxA.style.clipPath = `polygon(0% 0%, ${x}% 0%, ${x * 1.25}% 100%, 0% 100%)`;
      pic.style.scale = String(1.5 - 0.5 * p); picA.style.scale = String(1 + 0.5 * p);
    } }).then(() => {
      for (const el of [box, boxA]) el.style.clipPath = '';
      for (const el of [pic, picA]) { el.style.scale = ''; el.style.transformOrigin = ''; }
      a.classList.remove('is-active', 'is-leaving'); a.style.zIndex = ''; b.style.zIndex = '';
      busy = false;
    });
    show(b, clock, 790);
  };
  tabs.forEach((t, i) => t.addEventListener('click', () => go(i)));
  // the first item's text is revealed like any other text on the reference: each block on its own entry, 0.26s
  // after it comes into view, its lines 0.1s apart
  const firstBlocks = [...items[0].querySelectorAll('[data-lines]')];
  const played = new Set();
  document.fonts.ready.then(() => firstBlocks.forEach((p) => { if (!played.has(p)) splitLines(p).forEach((l) => { l.style.transform = 'translateY(110%)'; }); }));
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      played.add(e.target);
      const clock = performance.now();
      splitLines(e.target).forEach((l, i) => tween({ clock, at: 260 + i * 100, dur: 1000, ease: EASE.char, update: (q) => { l.style.transform = `translateY(${(1 - q) * 110}%)`; } }));
    }
  }, { rootMargin: '0px 0px -5% 0px' });
  firstBlocks.forEach((p) => io.observe(p));
  return () => io.disconnect();
};

/* ---------- interiors gallery: pictures wiped in along a slanted edge, on a six-second timer ---------- */
const gallery = (sec) => {
  const slides = [...sec.querySelectorAll('.gal-slide')];
  const fill = sec.querySelector('.pag-fill');
  const [nPrev, nNext] = sec.querySelectorAll('.pag .n');
  let cur = 0, busy = false, raf = 0, t0 = 0, visible = false;
  const DUR = 6000;
  const label = () => { nPrev.textContent = String(cur + 1); nNext.textContent = String(((cur + 1) % slides.length) + 1); };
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
    const next = (to + slides.length) % slides.length;
    const a = slides[cur], b = slides[next];
    a.classList.add('is-leaving'); a.style.zIndex = '1';
    slantAt(b, 0);
    b.classList.add('is-active'); b.style.zIndex = '2';
    cur = next;
    label();
    fill.style.transform = 'scaleX(0)';
    // as the sliders: the old picture is clipped and grows from its right edge while the new one comes in, 1.22s
    const picA = a.querySelector('img');
    picA.style.transformOrigin = '100% 50%';
    tween({ clock: performance.now(), at: 0, dur: 1220, ease: EASE.wipe, update: (p) => {
      slantAt(b, p);
      const x = 100 - 100 * p;
      a.style.clipPath = `polygon(0% 0%, ${x}% 0%, ${x * 1.25}% 100%, 0% 100%)`;
      picA.style.transform = `scale(${1 + 0.5 * p})`;
    } }).then(() => {
      b.style.clipPath = ''; b.querySelector('img').style.transform = '';
      a.style.clipPath = ''; picA.style.transform = ''; picA.style.transformOrigin = '';
      a.classList.remove('is-active', 'is-leaving'); a.style.zIndex = ''; b.style.zIndex = '';
      busy = false;
    });
    restart();
  };
  sec.querySelector('.pag-prev').addEventListener('click', () => go(cur - 1));
  sec.querySelector('.pag-next').addEventListener('click', () => go(cur + 1));
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) restart(); else cancelAnimationFrame(raf); }, { threshold: 0.5 });
  io.observe(sec);
  label();
  return () => { io.disconnect(); cancelAnimationFrame(raf); };
};

/* ---------- hero pins: hovering a pin opens it and shows its card beside it, centred on the pin ---------- */
const pinCards = (main) => {
  const hero = main.querySelector('.hero');
  const pins = hero ? [...hero.querySelectorAll('.pin')] : [];
  const tips = hero ? [...hero.querySelectorAll('.tip')] : [];
  const offs = pins.map((pin, i) => {
    const tip = tips[i];
    if (!tip) return () => {};
    const open = () => {
      const p = pin.getBoundingClientRect(), h = hero.getBoundingClientRect();
      tip.style.transform = `translate(${p.left + p.width / 2 - h.left}px, ${p.top + p.height / 2 - h.top}px)`;
      pin.classList.add('is-open'); tip.classList.add('is-open');
    };
    const close = () => { pin.classList.remove('is-open'); tip.classList.remove('is-open'); };
    pin.addEventListener('pointerenter', open);
    pin.addEventListener('pointerleave', close);
    return () => { pin.removeEventListener('pointerenter', open); pin.removeEventListener('pointerleave', close); };
  });
  return () => offs.forEach((f) => f());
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
  const sDown = document.querySelector('.s-down'), footEl = document.querySelector('.foot');
  main.querySelectorAll('[data-mark]').forEach((m) => { if (!m.firstChild) m.innerHTML = markSVG(); });
  const arcLayout = arcText(main.querySelector('[data-arc-text]'));
  const loc = main.querySelector('.loc');
  const track = loc.querySelector('.loc-track');
  const info = loc.querySelector('.loc-info');
  const lines = [...loc.querySelectorAll('.loc-title .ln-x')];
  const locImg = loc.querySelector('.loc-img');
  const pathSvg = loc.querySelector('.loc-path svg');
  const [f1, f2, f3] = ['.loc-f1', '.loc-f2', '.loc-f3'].map((s) => loc.querySelector(s));
  const mp = main.querySelector('.mp');
  const mpBg = mp.querySelector('.mp-bg'), mpImg = mp.querySelector('.mp-img');
  const clouds = [...mp.querySelectorAll('.cloud-track')].map((el, i) => ({ el, k: [0.147, 0.126, 0.106][i] }));
  const amArea = main.querySelector('.am-area');
  const dev = main.querySelector('.dev'), devF = dev.querySelector('.dev-f');
  const archi = main.querySelector('.archi');
  const mg = archi.querySelector('.archi-mg'), [mkL, mkR] = archi.querySelectorAll('.mk');
  const archiW = archi.querySelector('.archi-w'), archiImg = archi.querySelector('.archi-bg img');
  const archiTitle = archi.querySelector('.archi-title');
  let titleShown = false;
  document.fonts.ready.then(() => { if (!titleShown) hideChars(archiTitle); });
  const intr = main.querySelector('.intr'), intrF = intr.querySelector('.intr-f');
  const intrImgs = intr.querySelector('.intr-imgs'), intrL = intr.querySelector('.intr-l'), intrR = intr.querySelector('.intr-r');
  const amItems = amArea.querySelector('.am-items'), amW = amArea.querySelector('.am-w');
  const amPics = [...amArea.querySelectorAll('.am-img img')];
  // a style is written only when its value changes, so pictures at rest cost nothing while the page scrolls
  const put = (el, v) => { if (el._tf !== v) { el._tf = v; el.style.transform = v; } };
  let tops = {};
  const measure = () => {
    clouds.forEach((c) => { c.w = c.el.firstElementChild.offsetWidth * 2; });
    tops = { areaEnd: docTop(area) + area.offsetHeight - innerHeight, mp: docTop(mp), mpH: mp.offsetHeight, arch: docTop(arch), archH: arch.offsetHeight, quote: docTop(quote), quoteH: quote.offsetHeight, loc: docTop(loc), locH: loc.offsetHeight, trackW: track.offsetWidth, am: docTop(amArea), intr: docTop(intr), archi: docTop(archi), dev: docTop(dev),
      quoteImgH: quoteImg.offsetHeight, foot: footEl ? docTop(footEl) : Infinity, mpBgH: mpBg.offsetHeight, amPicH: amPics[0] ? amPics[0].offsetHeight : 0, imgsTop: docTop(intrImgs), imgsH: intrImgs.offsetHeight };
  };
  // the sideways strip: every value below follows the raw progress t through the pinned stretch
  // on a phone the strip is a plain column: nothing travels, so every scrubbed style is dropped once
  const plain = (els) => els.forEach((el) => { el.style.transform = ''; el.style.clipPath = ''; el.style.opacity = ''; });
  const runLoc = (y, vh, U) => {
    if (isMob()) { plain([track, info, ...lines, pathSvg, f1, f2, f3]); return; }
    const t = clamp((y - tops.loc) / (tops.locH - vh));
    track.style.transform = `translate3d(${-(tops.trackW - innerWidth) * Math.min(1, TRACK(t))}px, 0, 0)`;
    const a = clamp((y - (tops.loc - vh)) / vh), b = span(y, tops.loc - vh / 3, tops.loc);
    info.style.transform = `translate3d(0, ${-200 * U * (1 - a)}px, 0) scale(${0.75 + 0.25 * b})`;
    info.style.opacity = String(b);
    const [l1, l2, l3] = lines;
    l1.style.transform = `translateX(${(-33.8 + 67.6 * t) * U}px)`;
    l2.style.transform = `translateX(${(148 - 296 * t) * U}px)`;
    l3.style.transform = `translateX(${(-111.6 + 297.6 * t) * U}px)`;
    if (!locImg.classList.contains('is-in') && locImg.getBoundingClientRect().left <= 1.153 * innerWidth) locImg.classList.add('is-in');
    const d = DRAW(span(t, 0.664, 0.972));
    pathSvg.style.clipPath = `inset(-20% ${(1 - d) * 100}% -20% 0%)`;
    f1.style.transform = `translate3d(0, ${(-80 + 160 * span(y, tops.loc - 1.427 * vh, tops.loc + 0.882 * vh)) * U}px, 0)`;
    f2.style.transform = `translate3d(0, ${(-80 + 160 * span(t, 0, 0.5)) * U}px, 0)`;
    f3.style.transform = `translate3d(0, ${(-80 + 160 * span(t, 0.55, 1)) * U}px, 0)`;
  };

  // architecture: two windows slide level, the seam between them closes, then the frame opens past the screen
  const frame = (el, a, b, inner, d, left) => {
    const t = 18.519 + d, bt = 81.481 + d;
    el.style.clipPath = left
      ? `polygon(0% 0%, 100% 0%, 100% 100%, ${a}% 100%, ${a}% ${bt}%, ${inner}% ${bt}%, ${inner}% ${t}%, ${a}% ${t}%, ${a}% 100%, 0% 100%)`
      : `polygon(0% 0%, 100% 0%, 100% 100%, ${inner}% 100%, ${inner}% ${bt}%, ${b}% ${bt}%, ${b}% ${t}%, ${inner}% ${t}%, ${inner}% 100%, 0% 100%)`;
  };
  const runArchi = (y, vh, U) => {
    const T = tops.archi;
    if (isMob()) {
      // a single full picture: the title turns in as it comes into view
      plain([mkL, mkR, mg, archiW, archiImg]);
      mg.style.visibility = '';
      if (!titleShown && y > T - 0.7 * vh) { titleShown = true; charsIn(archiTitle, { clock: performance.now(), at: 0, stagger: 50 }); }
      return;
    }
    if (y < T - 1.5 * vh || y > T + 4 * vh) return;
    const d = 11.73 * clamp((T + 0.5 * vh - y) / vh, 0, 1.5);
    const seam = span(y, T + 0.5 * vh, T + 0.8 * vh);
    frame(mkL, 44.444, 0, 98.889 + 1.111 * seam, d, true);
    frame(mkR, 0, 55.556, 1.111 * (1 - seam), -d, false);
    const p = OPEN(span(y, T + 0.8 * vh, T + 2 * vh));
    mg.style.transform = `scale(${1 + 0.84 * p})`;
    // the title turns in once, 511 units plus 0.61 of a screen past the section top (measured on the reference at 1440x900, 1440x700 and 1100x900)
    if (y >= T + 511 * U + 0.61 * vh && !titleShown) { titleShown = true; charsIn(archiTitle, { clock: performance.now(), at: 0, stagger: 50 }); }
    mg.style.visibility = p >= 1 ? 'hidden' : '';
    archiW.style.transform = `scale(${0.75 + 0.25 * p})`;
    archiImg.style.transform = `translate3d(0, ${0.26 * Math.max(0, y - (T + 2 * vh))}px, 0)`;
  };

  const run = () => {
    const y = lenis.scroll, vh = innerHeight, U = u();
    if (isMob()) {
      // phones and tablets (reference): the hero holds still for 2vh + 208u (4vh + 208u from 768px) while its
      // picture zooms to twice its size on a quartic in, then leaves with the page; the sticky hold is cut short
      // by moving it up, and only until the sticky itself lets go
      const P = (innerWidth <= 767 ? 2 : 4) * vh + 208 * U;
      const off = Math.max(0, Math.min(y, tops.areaEnd) - P);
      heroS.style.transform = off ? `translate3d(0, ${-off}px, 0)` : '';
      heroBg.style.transform = `translate3d(0, ${-off}px, 0) scale(${1 + clamp(y / P) ** 4})`;
    } else {
      const e = HERO_OUT(clamp(y / (3 * vh)));
      const z = HERO_ZOOM(clamp((y - (tops.arch - (5 / 3) * vh)) / ((8 / 3) * vh)));
      heroS.style.transform = `translate3d(0, ${-800 * U * e}px, 0)`;
      heroBg.style.transform = `translate3d(0, ${-440 * U * e}px, 0) scale(${1 + z})`;
    }
    arcLayout((isMob() ? 48 : 160) * U * clamp((y - (tops.arch - vh)) / (vh + tops.archH)));
    const q = Math.max(0, y - (tops.quote + tops.quoteH - vh));
    // the quote picture sinks by a fifth of its height while the section leaves, then stays
    put(quoteImg, q > 0 ? `translate3d(0, ${0.2 * tops.quoteImgH * clamp(q / vh)}px, 0)` : '');
    // the scroll hint stays for the whole page and fades over half a screen once the footer comes in
    // (reference at 1440x900 and 1600x1100)
    if (sDown) sDown.style.opacity = String(1 - HINT_FADE(span(y, tops.foot - vh, tops.foot - vh / 2)));
    runLoc(y, vh, U);
    // master plan: the picture drifts through by 15% of its height each way, settles from 1.15x, and three cloud
    // bands slide at their own rates
    if (y > tops.mp - vh * 1.5 && y < tops.mp + tops.mpH) {
      const A = 0.15 * tops.mpBgH;
      mpBg.style.transform = `translate3d(0, ${-A + 2 * A * span(y, tops.mp - vh, tops.mp + tops.mpH)}px, 0)`;
      mpImg.style.transform = `scale(${1.15 - 0.15 * MP_SETTLE(span(y, tops.mp - vh, tops.mp - vh + tops.mpH))})`;
      clouds.forEach((c) => { c.el.style.transform = `translate3d(${-((c.k * y) % c.w)}px, 0, 0)`; });
    }
    // amenities: while the arch climbs over the pinned screen, the picture grows to 2x and the whole screen fades
    // the arch above it is half the screen wide on every layout, so the stretch is measured in screen widths
    const az = AM_ZOOM(span(y, tops.am + 0.1875 * innerWidth, tops.am + 1.5 * vh + innerWidth / 2));
    amItems.style.transform = az > 0 ? `scale(${1 + az})` : '';
    amW.style.opacity = az > 0 ? String(1 - az) : '';
    // the amenities picture (140% tall) rises from a fifth of its height above to rest while the screen comes in
    const ap = -0.2 * tops.amPicH * (1 - clamp((y - (tops.am - vh)) / vh));
    amPics.forEach((p) => put(p, `translate3d(0, ${ap}px, 0)`));
    runArchi(y, vh, U);
    // interiors: the two columns drift past each other by a tenth of the block's height each way. Measured on the
    // reference at 1440x900 and 1600x1100: each runs over the block's height plus 1.5 screens, centred where the block
    // meets the middle of the screen, shifted by its own starting offset. A phone keeps them still.
    if (isMob()) { put(intrL, ''); put(intrR, ''); }
    else {
      const A = 0.1 * tops.imgsH, R = tops.imgsH + 1.5 * vh, c = tops.imgsTop + tops.imgsH / 2 - vh / 2 - R / 2;
      put(intrL, `translate3d(0, ${-A + 2 * A * clamp((y - (c - A)) / R)}px, 0)`);
      put(intrR, `translate3d(0, ${A - 2 * A * clamp((y - (c + A)) / R)}px, 0)`);
    }
    devF.style.transform = `translate3d(0, ${(-80 + 160 * span(y, tops.dev - 300 * U, tops.dev + 2400 * U)) * U}px, 0)`;
    intrF.style.transform = `translate3d(0, ${(64 - 128 * span(y, tops.intr - 201 * U, tops.intr + 1940 * U)) * U}px, 0)`;
  };
  measure();
  run();
  const offScroll = lenis.on('scroll', run);
  const onResize = () => { measure(); run(); };
  addEventListener('resize', onResize);
  document.fonts.ready.then(() => { measure(); run(); });

  // soft snap: when the scroll comes to rest within half a screen of a slider, it settles onto it (measured on the
  // reference at 900 and 700 px tall: 450 / 345 px snap, 468 / 360 px stay). "At rest" is counted from the moment
  // the page is within half a pixel of where it is going: Lenis keeps easing the last fraction of a pixel for about
  // 0.4s more, and the reference starts its snap 0.3s after the visible scroll stops. The glide was timed on the
  // reference: 1.17s on cubic-bezier(0.28, 0.08, 0.24, 0.96).
  const snaps = [...main.querySelectorAll('[data-snap]')];
  const SNAP_EASE = bezier(0.28, 0.08, 0.24, 0.96);
  // restAt: where the page came to rest and the countdown started (a jump to a new resting place starts it again).
  // A native scroll (scroll bar, keys) is only settled by Lenis 0.4s after it stops, and that settling cancels any
  // glide already running, so the snap waits for it.
  let idle = 0, snapping = false, restAt = null;
  const snapNow = () => {
    if (lenis.isScrolling === 'native') { idle = setTimeout(snapNow, 50); return; }
    const y = lenis.scroll, vh = innerHeight;
    for (const s of snaps) {
      const t = docTop(s);
      if (Math.abs(t - y) > 2 && Math.abs(t - y) <= 0.5 * vh) {
        snapping = true;
        setTimeout(() => { snapping = false; restAt = null; }, 1250);
        lenis.scrollTo(t, { duration: 1.17, easing: SNAP_EASE });
        break;
      }
    }
  };
  const offSnap = lenis.on('scroll', () => {
    if (snapping) return;
    const resting = Math.abs(lenis.targetScroll - lenis.scroll) < 0.5;
    const at = Math.round(lenis.targetScroll);
    if (resting && restAt === at) return;
    clearTimeout(idle);
    restAt = resting ? at : null;
    if (resting) idle = setTimeout(snapNow, 300);
  });

  const stops = [
    slider(main.querySelector('.benefits'), { slide: '.ben-slide', title: '.ben-title', img: '.ben-img', inDelay: 780 }),
    slider(main.querySelector('.types'), { slide: '.at-slide', title: '.at-title', img: '.at-img', inDelay: 650 }),
    amenities(main.querySelector('.am')),
    gallery(main.querySelector('.gal')),
  ];
  magnetic(main);
  stops.push(pinCards(main));
  stops.push(dragPicture(mpBg));
  // developer facts open and close one by one; the page below moves, so positions are measured again
  const devOff = [];
  dev.querySelectorAll('.dev-card').forEach((card) => {
    const btn = card.querySelector('.dev-name'), info = card.querySelector('.dev-info');
    const toggle = () => {
      const open = !card.classList.contains('is-open');
      card.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', String(open));
      info.style.height = open ? `${info.firstElementChild.offsetHeight}px` : '0px';
    };
    const done = (e) => { if (e.propertyName === 'height') { measure(); run(); } };
    btn.addEventListener('click', toggle);
    info.addEventListener('transitionend', done);
    devOff.push(() => { btn.removeEventListener('click', toggle); info.removeEventListener('transitionend', done); });
  });
  return () => { offScroll(); offSnap(); clearTimeout(idle); removeEventListener('resize', onResize); stops.forEach((f) => f()); devOff.forEach((f) => f()); if (sDown) sDown.style.opacity = ''; };
};

/* ---------- master plan on a phone: the picture is twice the screen wide and scrolls sideways ---------- */
// As on the reference, the frame is a native sideways scroller starting at its left edge, so a finger swipes it
// with the browser's own momentum. A mouse cannot swipe, so a mouse drag moves the same scroll position.
const dragPicture = (frame) => {
  if (!frame) return () => {};
  let start = 0, from = 0, id = null;
  const down = (e) => { if (!isMob() || e.pointerType !== 'mouse' || e.button !== 0) return; id = e.pointerId; start = e.clientX; from = frame.scrollLeft; frame.setPointerCapture(id); frame.classList.add('is-dragging'); };
  const move = (e) => { if (e.pointerId === id) frame.scrollLeft = from - (e.clientX - start); };
  const up = (e) => { if (e.pointerId === id) { id = null; frame.classList.remove('is-dragging'); } };
  frame.addEventListener('pointerdown', down);
  frame.addEventListener('pointermove', move);
  frame.addEventListener('pointerup', up);
  frame.addEventListener('pointercancel', up);
  return () => { frame.removeEventListener('pointerdown', down); frame.removeEventListener('pointermove', move); frame.removeEventListener('pointerup', up); frame.removeEventListener('pointercancel', up); };
};

/* ---------- the purple close and the footer, shared by both pages ---------- */
export const initClose = (main, lenis) => {
  const cta = main.querySelector('.cta'), foot = main.querySelector('.foot');
  if (!cta || !foot) return () => {};
  const ctaC = cta.querySelector('.cta-c'), ctaImg = cta.querySelector('.cta-bg img'), footS = foot.querySelector('.foot-s');
  let ctaTop = 0, ctaH = 0, ctaImgH = 0, footTop = 0;
  const measure = () => { ctaTop = docTop(cta); ctaH = cta.offsetHeight; ctaImgH = ctaImg.offsetHeight; footTop = docTop(foot); };
  const run = () => {
    const y = lenis.scroll, vh = innerHeight;
    if (y < ctaTop - 1.2 * vh) return;
    // the picture runs from 15% of its height up to 15% down while the section crosses the screen
    ctaImg.style.transform = `translate3d(0, ${ctaImgH * (-0.15 + 0.3 * clamp((y - (ctaTop - vh)) / (vh + ctaH)))}px, 0)`;
    // the close folds into a card while the footer settles in from three quarters
    const f = EASE.inOut(span(y, footTop - vh / 3, footTop));
    ctaC.style.clipPath = f > 0 ? `inset(${8 * f}% ${22 * f}%)` : '';
    footS.style.transform = `scale(${0.75 + 0.25 * f})`;
    footS.style.opacity = String(f);
  };
  footS.style.opacity = '0';
  measure(); run();
  const off = lenis.on('scroll', run);
  const onResize = () => { measure(); run(); };
  addEventListener('resize', onResize);
  // the page above can change height (fonts, filters, an open fact), so positions follow it
  const ro = new ResizeObserver(onResize);
  ro.observe(main);
  const toTop = foot.querySelector('.foot-top');
  const onTop = (e) => { e.preventDefault(); lenis.scrollTo(0, { duration: 2.2, easing: EASE.inOut }); };
  toTop.addEventListener('click', onTop);
  return () => { off(); removeEventListener('resize', onResize); ro.disconnect(); toTop.removeEventListener('click', onTop); };
};
