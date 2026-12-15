// Lunara Private Island (design study): behaviour shared by every page, written from observed timing.
// Page-only parts (hero fade, gallery) run when their elements exist.
import Lenis from 'lenis';
import { header, footer } from './chrome.js';

document.getElementById('chrome-slot').outerHTML = header();
document.getElementById('footer-slot').outerHTML = footer();

const lenis = new Lenis({ lerp: 0.1 });
window.lenis = lenis;
const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
requestAnimationFrame(raf);

const vh = () => innerHeight;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const pageTop = (el) => { let y = 0; for (let n = el; n; n = n.offsetParent) y += n.offsetTop; return y; };

/* ---------- headings: words (or whole lines) rise in one after another ---------- */
const splitWords = (h) => {
  const walk = (node) => {
    [...node.childNodes].forEach((c) => {
      if (c.nodeType === 3) {
        const frag = document.createDocumentFragment();
        c.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(part); return; }
          const s = document.createElement('span'); s.className = 'w'; s.textContent = part; frag.append(s);
        });
        c.replaceWith(frag);
      } else if (c.nodeType === 1 && c.tagName !== 'BR') walk(c);
    });
  };
  walk(h);
  return [...h.querySelectorAll('.w')];
};
const headings = [...document.querySelectorAll('[data-split]')].map((h) => ({ h, words: splitWords(h), mode: h.dataset.split }));
const playHeading = ({ h, words, mode }) => {
  if (mode === 'letters') {
    // whole lines rise together, each line a beat after the previous one
    const tops = [...new Set(words.map((w) => w.offsetTop))].sort((a, b) => a - b);
    words.forEach((w) => { w.style.transitionDelay = `${tops.indexOf(w.offsetTop) * 0.085}s`; });
  } else {
    words.forEach((w, i) => { w.style.transitionDelay = `${i * 0.065}s`; });
  }
  h.classList.add('split-in');
};

/* ---------- appear triggers ---------- */
// text and small elements start once their top passes 90% of the viewport height
const textObs = new IntersectionObserver((entries) => entries.forEach((e) => {
  if (!e.isIntersecting) return;
  const el = e.target;
  if (el.__heading) playHeading(el.__heading);
  else {
    if (el.dataset.delay) el.style.transitionDelay = `${el.dataset.delay}s`;
    el.classList.add('in');
  }
  textObs.unobserve(el);
}), { rootMargin: '0px 0px -10% 0px' });
headings.forEach((hd) => { if (hd.h.hasAttribute('data-manual')) return; hd.h.__heading = hd; textObs.observe(hd.h); });
document.querySelectorAll('[data-fx]').forEach((el) => {
  const frac = Number(el.dataset.fx);
  if (frac) {
    // a few elements wait until their top is higher up the screen
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.add('in'); obs.disconnect(); } }, { rootMargin: `0px 0px -${Math.round((1 - frac) * 100)}% 0px` });
    obs.observe(el);
  } else textObs.observe(el);
});

// photo windows open once their top reaches the middle of the screen
const revealObs = new IntersectionObserver((entries) => entries.forEach((e) => {
  if (e.isIntersecting) { e.target.classList.add('in'); revealObs.unobserve(e.target); }
}), { rootMargin: '0px 0px -50% 0px' });
// restaurant photos open a little earlier: the lower row on phones is already open at 56% of the screen
const dineObs = new IntersectionObserver((entries) => entries.forEach((e) => {
  if (e.isIntersecting) { e.target.classList.add('in'); dineObs.unobserve(e.target); }
}), { rootMargin: '0px 0px -40% 0px' });
document.querySelectorAll('[data-reveal]').forEach((el) => (el.classList.contains('dine') ? dineObs : revealObs).observe(el));

/* ---------- scroll-linked effects ---------- */
const heroBg = document.querySelector('.hero-bg');
const drift = document.querySelector('[data-drift]');
const gallery = document.getElementById('gallery');
const galleryTitles = document.querySelector('[data-gallery-titles]');
const s1 = document.querySelector('.g-s1');
const s3 = document.querySelector('.g-s3');
const fulls = [...document.querySelectorAll('[data-full]')].map((el) => ({ el, inner: el.hasAttribute('data-full-inner') ? el.querySelector('.cta-content') : el.querySelector('.full-media') }));
let fullTops = [];
const measure = () => { fullTops = fulls.map((f) => pageTop(f.el)); };
measure();
addEventListener('resize', measure);
addEventListener('load', measure);

let step2 = false;
const onScroll = (y) => {
  if (heroBg) heroBg.style.opacity = String(clamp01(1 - y / vh()));
  if (drift) drift.style.transform = `translateY(${-y / 10}px)`;
  fulls.forEach((f, i) => {
    const p = clamp01((y - (fullTops[i] - vh())) / vh());
    f.el.style.transform = p < 1 ? `scale(${0.9 + 0.1 * p})` : '';
    if (f.inner) f.inner.style.transform = p < 1 ? `scale(${1.1 - 0.1 * p})` : '';
  });
  // the pinned sentence gains its second part once the lower half of the gallery is a third of the way up the screen
  if (!gallery) return;
  const g = gallery.getBoundingClientRect();
  if (!step2 && g.top < -(g.height / 2 - vh() / 3)) {
    step2 = true;
    const before = s1.getBoundingClientRect().top;
    gallery.classList.add('step2');
    const after = s1.getBoundingClientRect().top;
    galleryTitles.style.transition = 'none';
    galleryTitles.style.transform = `translateY(${before - after}px)`;
    galleryTitles.getBoundingClientRect();
    galleryTitles.style.transition = '';
    galleryTitles.style.transform = '';
    s3.__heading = headings.find((hd) => hd.h === s3);
    playHeading(s3.__heading);
  }
};
lenis.on('scroll', ({ scroll }) => onScroll(scroll));
onScroll(scrollY);

/* ---------- header: hides while scrolling down, returns on the way up ---------- */
const bar = document.getElementById('bar');
const menuBtn = document.querySelector('.menu-btn');
let lastY = scrollY;
lenis.on('scroll', ({ scroll }) => {
  if (Math.abs(scroll - lastY) < 1) return;
  const down = scroll > lastY && scroll > 0;
  bar.classList.toggle('hide', down);
  if (!menu.classList.contains('open')) menuBtn.classList.toggle('hide', down);
  lastY = scroll;
});

/* ---------- menu ---------- */
const menu = document.getElementById('menu');
const setMenu = (open) => {
  menu.classList.toggle('open', open);
  menu.setAttribute('aria-hidden', String(!open));
  menuBtn.setAttribute('aria-expanded', String(open));
  if (open) { menuBtn.classList.remove('hide'); lenis.stop(); } else lenis.start();
};
menuBtn.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
menu.querySelectorAll('[data-menu-close]').forEach((el) => el.addEventListener('click', () => setMenu(false)));
addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

/* ---------- small bits ---------- */
// booking is part of the study only: nothing is sent anywhere
document.addEventListener('click', (e) => { if (e.target.closest('[data-book]')) e.preventDefault(); });
const sound = document.querySelector('[data-sound]');
sound?.addEventListener('click', () => {
  const off = sound.classList.toggle('off');
  sound.querySelector('[data-sound-label]').textContent = off ? 'Sound off' : 'Sound on';
});
