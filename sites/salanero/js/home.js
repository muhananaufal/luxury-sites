// Sala Nero home: builds the repeated parts (suite cards, member notes, tunnel objects) and runs the
// home-only motion. Timings come from frame traces of the reference.
import { rollify } from './chrome.js';
import { setup as setupScroll, update as updateScroll } from './scroll-fx.js';

/* ---------- icons, drawn for this study ---------- */
const icon = {
  size: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2"><rect x="3.5" y="3.5" width="13" height="13" rx="1"/><path d="M7 13l6-6M9.5 7H13v3.5"/></svg>',
  ppl: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2"><circle cx="10" cy="6.5" r="3"/><path d="M4 17c.6-3.3 3-5 6-5s5.4 1.7 6 5"/></svg>',
  star: '<svg viewBox="0 0 13 12"><path d="M6.5 0l1.9 3.9 4.3.6-3.1 3 .7 4.3-3.8-2-3.8 2 .7-4.3-3.1-3 4.3-.6z"/></svg>',
  discretion: '<svg viewBox="0 0 112 112" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="40" cy="56" r="30"/><circle cx="72" cy="56" r="30"/><circle cx="56" cy="56" r="12"/></svg>',
  warmth: `<svg viewBox="0 0 112 112" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="56" cy="56" r="14"/>${Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; const r1 = 22; const r2 = i % 2 ? 40 : 50; return `<path d="M${(56 + Math.cos(a) * r1).toFixed(1)} ${(56 + Math.sin(a) * r1).toFixed(1)}L${(56 + Math.cos(a) * r2).toFixed(1)} ${(56 + Math.sin(a) * r2).toFixed(1)}"/>`; }).join('')}</svg>`,
  heritage: '<svg viewBox="0 0 82 116" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M6 115V40L41 12l35 28v75z"/><path d="M41 2v10M30 115V84a11 11 0 0122 0v31"/><rect x="16" y="50" width="14" height="20" rx="7"/><rect x="52" y="50" width="14" height="20" rx="7"/><path d="M6 40h70M2 115h78"/></svg>',
};

/* ---------- suites ---------- */
const suites = [
  ['Salon', 'N°1', 's', 62, 3, 'Fireplace', 'suite-1'],
  ['Salon', 'N°2', 'w', 45, 3, 'Fireplace', 'suite-2'],
  ['Salon', 'N°3', 'w', 118, 6, 'Fireplace', 'suite-3'],
  ['Salon', 'N°4', 's', 45, 4, 'Fireplace', 'suite-4'],
  ['Atelier', 'N°1', 's', 45, 4, '', 'suite-5'],
  ['Atelier', 'N°2', 'w', 60, 4, '', 'suite-6'],
  ['Atelier', 'N°3', 'w', 80, 5, '', 'suite-7'],
  ['Garden', 'N°1', 's', 40, 3, '', 'suite-8'],
  ['Tower', 'N°1', 's', 40, 2, 'Fireplace', 'suite-9'],
];
const list = document.getElementById('suite-list');
list.innerHTML = suites.map(([a, b, shape, m2, ppl, extra, img]) => `
  <a class="card ${shape === 'w' ? 'h' : 'sq'}" href="./suite.html" data-cursor="card" data-fade>
    <div class="card-img" data-drift><div class="par"><img src="./img/photos/${img}.jpg" alt="" loading="lazy"></div></div>
    <div class="card-row">
      <h3 class="card-title" data-rise>${a} ${b}</h3>
      <div class="pills" data-show>
        <span class="pill size">${icon.size}<span>${m2}m<sup>2</sup></span></span>
        <span class="pill ppl">${icon.ppl}<span>${ppl}</span></span>
        ${extra ? `<span class="pill extra"><span>${extra}</span></span>` : ''}
      </div>
    </div>
  </a>`).join('');

/* ---------- member notes ---------- */
const notes = [
  ['Ines', 'The quietest room I know in a loud town. The staff remember how you take your coffee by the second visit, and the library chairs are dangerously comfortable. I stayed in Salon N°2 for a week and did not want to leave.'],
  ['Tomas', 'We booked the Tower suite for a birthday. Candles on the stairs, a table by the window and nobody rushing us out. Warm, generous and very well run.'],
  ['Mara', 'Sala Nero feels like a friend’s house that happens to have a great bar. Clean, calm rooms, good beds and a host who answers every message within minutes. Already planning the next stay.'],
  ['Jonah', 'I came for a meeting and stayed for three evenings. Fair prices, kind people and a fire that is always lit. The breakfast alone is worth the membership.'],
  ['Lea', 'Beautiful old house, carefully kept. Everything works, nothing feels new for the sake of it. Our suite had a bath by the window and the best light in the morning.'],
  ['Pavel', 'Discreet, warm and properly comfortable. The kind of place you only tell close friends about. Thank you for a wonderful winter weekend.'],
];
const noteCard = ([who, q]) => `
  <li class="note">
    <div class="note-top">
      <div class="note-meta"><div class="stars">${icon.star.repeat(5)}</div><p class="score">5.00 <span>/ 5</span></p></div>
      <p class="q">“${q}”</p>
    </div>
    <div class="note-who"><i>${who[0]}</i><span>${who}</span></div>
  </li>`;
document.getElementById('notes-track').innerHTML = [...notes, ...notes].map(noteCard).join('');
document.querySelector('.notes-head .mq-track').innerHTML = Array.from({ length: 8 }, () => '<li class="nh-item"><h2 class="t72">Member Notes</h2><span class="ind">6</span></li>').join('');

/* ---------- philosophy icons ---------- */
document.querySelectorAll('[data-icon]').forEach((el) => { el.innerHTML = icon[el.dataset.icon]; });

/* ---------- word and letter splitting ---------- */
const splitWords = (el, cls = 'w') => {
  const walk = (node) => {
    [...node.childNodes].forEach((c) => {
      if (c.nodeType === 3) {
        const frag = document.createDocumentFragment();
        c.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(part); return; }
          const s = document.createElement('span');
          s.className = cls;
          s.textContent = part;
          frag.append(s);
        });
        c.replaceWith(frag);
      } else if (c.nodeType === 1 && c.tagName !== 'BR') walk(c);
    });
  };
  walk(el);
  return [...el.querySelectorAll(`.${cls}`)];
};
document.querySelectorAll('[data-scrub], [data-words], [data-rise], [data-words-scroll]').forEach((el) => {
  // rising words keep their order as a delay step
  splitWords(el).forEach((w, i) => w.style.setProperty('--i', i));
});
document.querySelectorAll('[data-letters]').forEach((el) => {
  const t = el.textContent;
  el.innerHTML = [...t].map((c) => `<span class="lt">${c}</span>`).join('');
});
document.querySelectorAll('.cursor [data-roll]').forEach(rollify);
// tagline words rise out of a mask
document.querySelectorAll('.hero-tag .w, [data-words-scroll] .w').forEach((w) => { const m = document.createElement('span'); m.className = 'wm'; w.replaceWith(m); m.append(w); });

/* ---------- intro: letters rise into the centre, the photo opens from a thin pill, the words part to the corners ----------
   Timeline measured on the reference, t = 0 when the first letter starts to move. */
const intro = () => {
  const html = document.documentElement;
  if (!html.classList.contains('is-intro')) return;
  html.classList.add('intro-run');
  window.lenis?.stop();
  scrollTo(0, 0);
  const EASE_LETTER = 'cubic-bezier(.42, .08, .01, 1)';
  const EASE_MOVE = 'cubic-bezier(.91, -.04, .09, .91)';
  const EASE_WORD = 'cubic-bezier(.01, .65, .16, 1)';
  const EASE_FADE = 'cubic-bezier(.25, .46, .45, .94)';
  const T = { letter: 970, stagger: 33, word2: 250, x: 2400, clip: 2550, nav: 2900, move: 1560 };
  T.y = T.x + T.move;
  T.tag = T.y + 1430;
  T.btn = T.y + 1500;
  const anims = [];
  const run = (el, frames, opt) => { if (el) anims.push(el.animate(frames, { fill: 'both', ...opt })); };

  document.querySelectorAll('.hero-word').forEach((word, w) => {
    word.querySelectorAll('.lt').forEach((lt, i) => run(lt, [
      { opacity: 0, transform: 'translateY(.5em) skewY(2deg)', filter: 'blur(1px)' },
      { opacity: 1, transform: 'none', filter: 'blur(0px)' },
    ], { duration: T.letter, delay: w * T.word2 + i * T.stagger, easing: EASE_LETTER }));
  });

  // the two words start side by side in the middle of the screen, then move out along x, then along y
  const [w1, w2] = document.querySelectorAll('.hero-word');
  const r1 = w1.getBoundingClientRect();
  const r2 = w2.getBoundingClientRect();
  const gap = 0.378 * parseFloat(getComputedStyle(w1).fontSize);
  const left = (innerWidth - r1.width - gap - r2.width) / 2;
  const top = (innerHeight - r1.height) / 2;
  const end = T.y + T.move;
  [[w1, left - r1.left, top - r1.top], [w2, left + r1.width + gap - r2.left, top - r2.top]].forEach(([el, dx, dy]) => run(el, [
    { offset: 0, transform: `translate(${dx}px, ${dy}px)` },
    { offset: T.x / end, transform: `translate(${dx}px, ${dy}px)`, easing: EASE_MOVE },
    { offset: T.y / end, transform: `translate(0px, ${dy}px)`, easing: EASE_MOVE },
    { offset: 1, transform: 'translate(0px, 0px)' },
  ], { duration: end }));

  const clip = document.querySelector('.hero-clip');
  run(clip, [{ clipPath: 'inset(50% round 2000px)' }, { clipPath: 'inset(0% round 0px)' }], { duration: T.move, delay: T.clip, easing: EASE_MOVE });
  run(clip, [{ opacity: 0 }, { opacity: 1 }], { duration: 1750, delay: T.clip + 100, easing: 'cubic-bezier(.45, 0, .55, 1)' });

  const enter = [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }];
  run(document.querySelector('.nav-pill'), enter, { duration: 1000, delay: T.nav, easing: EASE_FADE });
  run(document.querySelector('.bar .btn'), enter, { duration: 1000, delay: T.nav + 100, easing: EASE_FADE });

  document.querySelectorAll('.hero-tag .w').forEach((w, i) => run(w, [
    { transform: 'translateY(100px) rotate(8deg)' }, { transform: 'none' },
  ], { duration: 1140, delay: T.tag + i * 20, easing: EASE_WORD }));
  run(document.querySelector('.hero-tag .btn'), enter, { duration: 806, delay: T.btn, easing: 'cubic-bezier(.7, 1, .85, .83)' });

  Promise.all(anims.map((a) => a.finished)).then(() => {
    html.classList.remove('is-intro', 'intro-run');
    anims.forEach((a) => a.cancel());
    window.lenis?.start();
  });
};
document.fonts.ready.then(intro);

/* ---------- tunnel objects: our own photos on the measured flight paths ---------- */
const objects = ['obj-candle', 'obj-whisky', 'obj-lamp', 'obj-chandelier', 'obj-vinyl', 'obj-gin', 'obj-bulb', 'obj-stair'];
document.getElementById('tunnel-items').innerHTML = objects.map((o) => `<div class="t-item"><img src="./img/photos/${o}.jpg" alt="" loading="lazy"></div>`).join('');

/* ---------- scroll-linked motion runs on every Lenis frame ---------- */
const startScroll = () => {
  setupScroll();
  window.lenis?.on('scroll', updateScroll);
  addEventListener('resize', setupScroll);
};
document.fonts.ready.then(startScroll);
