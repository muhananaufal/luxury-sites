import Lenis from 'lenis';
import { header, menu, footer, emblem } from '../partials.js';

const page = document.body.dataset.page;
const t0 = performance.now();

/* chrome */
document.getElementById('chrome-top').outerHTML = header(page !== 'home') + menu;
document.getElementById('chrome-bottom').outerHTML = footer;
for (const el of document.querySelectorAll('[data-emb]')) el.innerHTML = emblem(el.dataset.emb);

/* smooth scroll */
const lenis = new Lenis();
const raf = (time) => { lenis.raf(time); requestAnimationFrame(raf); };
requestAnimationFrame(raf);

/* text splitting: words keep their own inline block, lines are measured after fonts load */
const splitWords = (host) => {
  const fx = host.dataset.fx;
  const step = Number(host.dataset.step || 100);
  let i = 0;
  const walk = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        for (const part of child.textContent.split(/(\s+)/)) {
          if (!part) continue;
          if (/^\s+$/.test(part)) { frag.append(' '); continue; }
          const w = document.createElement('span');
          w.className = `wd dl ${fx}`;
          w.style.setProperty('--d', `${i++ * step}ms`);
          w.textContent = part;
          frag.append(w);
        }
        child.replaceWith(frag);
      } else if (child.classList?.contains('script')) {
        child.classList.add('wd', 'dl', ...fx.split(' '));
        child.style.setProperty('--d', `${i++ * step}ms`);
      } else if (child.nodeType === Node.ELEMENT_NODE && !child.classList.contains('brk')) {
        walk(child);
      }
    }
  };
  walk(host);
};

const splitLines = (p) => {
  // Wrap every word, including the words inside inline elements such as links, so line membership
  // can be read from offsetTop. Each token remembers the inline element it came from; an element that
  // wraps across lines is rebuilt as one shallow copy per line.
  const tokens = [];
  const tokenize = (text, owner) => {
    for (const part of text.split(/(\s+)/)) {
      if (!part) continue;
      const space = /^\s+$/.test(part);
      const node = space ? document.createTextNode(' ') : document.createElement('span');
      if (!space) node.textContent = part;
      tokens.push({ node, owner, space });
    }
  };
  for (const child of [...p.childNodes]) {
    if (child.nodeType === Node.TEXT_NODE) tokenize(child.textContent, null);
    else if (child.nodeType === Node.ELEMENT_NODE) tokenize(child.textContent, child);
  }
  // measure with every word in place, owners' words sitting inside a copy of their owner
  const measure = [];
  let open = null;
  for (const t of tokens) {
    if (!t.owner) { open = null; measure.push(t.node); continue; }
    if (!open || open.src !== t.owner) { open = { src: t.owner, el: t.owner.cloneNode(false) }; measure.push(open.el); }
    open.el.append(t.node);
  }
  p.replaceChildren(...measure);
  const lines = [];
  let top = null;
  for (const t of tokens) {
    if (t.space) { lines.at(-1)?.push(t); continue; }
    const y = t.node.offsetTop;
    if (top === null || y > top + 2) { lines.push([]); top = y; }
    lines.at(-1).push(t);
  }
  const rows = lines.map((line, i) => {
    const row = document.createElement('span');
    row.className = 'ln';
    const inner = document.createElement('span');
    inner.className = 'fx-slide t-2000 rw dl';
    inner.style.setProperty('--d', `${i * 100}ms`);
    while (line.length && line.at(-1).space) line.pop();
    while (line.length && line[0].space) line.shift();
    let cur = null;
    for (const t of line) {
      const text = t.space ? ' ' : t.node.textContent;
      if (!t.owner) { cur = null; inner.append(text); continue; }
      if (!cur || cur.src !== t.owner) { cur = { src: t.owner, el: t.owner.cloneNode(false) }; inner.append(cur.el); }
      cur.el.append(text);
    }
    inner.normalize();
    row.append(inner);
    return row;
  });
  p.replaceChildren(...rows);
};

document.querySelectorAll('[data-split="words"]').forEach(splitWords);

/* reveal: `.on` follows whether an element's top has crossed the bottom of the viewport */
const revealables = () => [...document.querySelectorAll('.rv')];
let rvList = [];
const reveal = () => {
  const vh = innerHeight;
  for (const el of rvList) el.classList.toggle('on', el.getBoundingClientRect().top < vh);
};

/* parallax: data-px="n" moves by +/- vh/n across the element's pass through the viewport */
let pxList = [];
const parallax = () => {
  const vh = innerHeight;
  for (const item of pxList) {
    const { el, amp, inner } = item;
    const box = (inner ? el.parentElement : el).getBoundingClientRect();
    const top = inner ? box.top : box.top - item.ty;
    const h = box.height;
    const p = Math.min(1, Math.max(0, (vh - top) / (vh + h)));
    item.ty = Math.sign(amp) * (vh / Math.abs(amp)) * (2 * p - 1);
    el.style.transform = `translate3d(0px, ${item.ty}px, 0px)`;
  }
};

/* header appears once the page has moved past 300px (home only) */
const hdr = () => document.getElementById('hdr');
const headerState = () => { if (page === 'home') hdr().classList.toggle('on', scrollY > 300); };

const onScroll = () => { reveal(); parallax(); headerState(); };
lenis.on('scroll', onScroll);
addEventListener('resize', onScroll);

const at = (ms, fn) => setTimeout(fn, Math.max(0, ms - (performance.now() - t0)));
const on = (id) => document.getElementById(id)?.classList.add('on');

document.fonts.ready.then(() => {
  document.querySelectorAll('[data-split="lines"]').forEach(splitLines);
  rvList = revealables();
  pxList = [...document.querySelectorAll('[data-px]')].map((el) => ({ el, amp: Number(el.dataset.px), inner: el.classList.contains('media'), ty: 0 }));
  onScroll();
});

/* intro choreography, timed from navigation start as measured on the reference */
if (page === 'home') {
  at(0, () => on('heroLogo'));
  at(480, () => on('heroPic'));
  at(625, () => on('heroVid'));
  at(930, () => { on('heroTitle'); on('heroCard'); });
  at(1230, () => on('scrollDown'));
} else {
  at(500, () => on('imgTop'));
  at(1000, () => on('imgLayer'));
  at(1400, () => on('scrollDown'));
}

/* scroll cue leaves once the page moves */
const cue = document.getElementById('scrollDown');
lenis.on('scroll', ({ scroll }) => { if (cue && performance.now() - t0 > 1500) cue.classList.toggle('on', scroll < 100); });
cue?.addEventListener('click', () => lenis.scrollTo(cue.closest('section').nextElementSibling));

/* menu */
const menuBtn = document.getElementById('menuBtn');
const menuEl = document.getElementById('menu');
const setMenu = (open) => {
  menuBtn.classList.toggle('open', open);
  menuBtn.setAttribute('aria-expanded', String(open));
  menuEl.classList.toggle('on', open);
  menuEl.setAttribute('aria-hidden', String(!open));
  if (open) lenis.stop(); else lenis.start();
};
menuBtn.addEventListener('click', () => setMenu(!menuEl.classList.contains('on')));
/* phones: a menu row opens in place when its title is tapped, closing any other */
const phone = matchMedia('(max-width: 768px)');
menuEl.querySelectorAll('.mcol .mhead').forEach((h) => h.addEventListener('click', () => {
  if (!phone.matches) return;
  const col = h.closest('.mcol');
  const open = !col.classList.contains('open');
  menuEl.querySelectorAll('.mcol.open').forEach((c) => c.classList.remove('open'));
  col.classList.toggle('open', open);
}));
addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

/* ambience toggle: icon only, this study ships no audio */
const audio = document.getElementById('audio');
audio.addEventListener('click', () => {
  audio.classList.toggle('muted');
});

/* booking does not send anything anywhere */
document.getElementById('bookBtn').addEventListener('click', (e) => e.preventDefault());

/* suite page: endless gallery strip (the first four pictures repeat at the end) */
const track = document.getElementById('gTrack');
if (track) {
  const shots = ['gal-1', 'gal-2', 'gal-3', 'gal-4', 'gal-5', 'gal-6', 'gal-7', 'gal-8', 'gal-1', 'gal-2', 'gal-3', 'gal-4'];
  track.innerHTML = shots.map((s) => `<div class="pic${['gal-3', 'gal-6'].includes(s) ? ' v' : ''}"><img src="${new URL(`../img/photos/${s}.jpg`, import.meta.url).href}" alt=""></div>`).join('');
}

/* suite page: accordions */
for (const acc of document.querySelectorAll('.acc')) {
  acc.addEventListener('click', () => acc.classList.toggle('open'));
}

export { lenis };
