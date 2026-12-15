// Sala Nero suite page: gallery, feature list, a drawn map of the fictional town and the title motion.
// Timings and scroll ranges come from traces of the reference detail page at 1440 x 900.
import { suites, cardHtml, splitAll, photo } from './parts.js';
import { setup as setupScroll, update as updateScroll } from './scroll-fx.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));

/* ---------- gallery: square left, wide right, tall left, wide right, square left, tall right ---------- */
const gallery = [
  ['sq', 'left', 'suite-1', 'Salon', 'A bed with dark linen in front of a lit wooden wall'],
  ['wd', 'right', 'room-fire', 'Fireplace', 'Logs burning in an open fireplace'],
  ['pt', 'left', 'suite-4', 'Bedroom', 'A bedroom with two made beds and warm lamps'],
  ['wd', 'right', 'suite-7', 'Sitting Room', 'Floral sofas and armchairs in a sitting room'],
  ['sq', 'left', 'room-books', 'Library', 'Shelves of old books'],
  ['pt', 'right', 'room-bath', 'Bathroom', 'An old bathtub on a tiled floor'],
];
document.getElementById('sd-gallery').innerHTML = gallery.map(([shape, side, img, cap, alt], i) => `
  <figure class="g-item ${shape} ${side}">
    <div class="g-fig">
      <div class="g-img" data-drift data-radius="all"><div class="par"><img src="${photo(img)}" alt="${alt}"${i ? ' loading="lazy"' : ''}></div></div>
      <figcaption class="g-cap"><b>${cap}</b><i>${i + 1} <span>/ ${gallery.length}</span></i></figcaption>
    </div>
  </figure>`).join('');

/* ---------- features, with small line icons drawn for this study ---------- */
const ic = (d) => `<svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.1">${d}</svg>`;
const features = [
  [ic('<rect x="1.5" y="1.5" width="11" height="11" rx="1"/><path d="M4.5 9.5l5-5M7 4.5h2.5V7"/>'), 'Suite Size', '62 m²'],
  [ic('<circle cx="7" cy="4.5" r="2.5"/><path d="M2.5 13c.5-2.8 2.3-4.2 4.5-4.2s4 1.4 4.5 4.2"/>'), 'Maximum Guests', '3'],
  [ic('<rect x="1.5" y="1.5" width="11" height="11" rx="2"/><path d="M5.5 10V4h2.2a1.8 1.8 0 010 3.6H5.5"/>'), 'Parking', 'Valet on request'],
  [ic('<path d="M1.5 11V4M1.5 8.5h11V11M12.5 8.5V7a1.5 1.5 0 00-1.5-1.5H6.5v3"/>'), 'Bedrooms', '1'],
  [ic('<path d="M1.5 10.5V5.5h11v5M1 10.5h12M3 5.5V3.5h8v2"/>'), 'Bed Sizes', '1 King-size Bed + 1 Daybed'],
  [ic('<path d="M1.5 7h11v1.5a3.5 3.5 0 01-3.5 3.5H5A3.5 3.5 0 011.5 8.5zM3 7V3a1.5 1.5 0 013 0"/>'), 'Bathrooms', '1 Bath, Separate Toilet'],
  [ic('<path d="M7 12.5c-2.5 0-4-1.6-4-3.7C3 6.2 5.5 5 6 1.5c1.8 1.3 2.4 3 2.2 4.4.6-.4 1-1 1.2-1.8 1 1 1.6 2.3 1.6 3.9 0 2.6-1.6 4.5-4 4.5z"/>'), 'Fireplace', 'Wood-burning'],
  [ic('<path d="M1 7s2.2-4 6-4 6 4 6 4-2.2 4-6 4-6-4-6-4z"/><circle cx="7" cy="7" r="1.8"/>'), 'View', 'Courtyard & River View'],
  [ic('<path d="M3 1.5v4a1.5 1.5 0 003 0v-4M4.5 1.5v11M10 12.5v-11c-1.4.6-2 2-2 4s.6 2.6 2 3"/>'), 'Pantry', 'Espresso Bar & Cold Drinks'],
  [ic('<path d="M2 4.5h10v7H2zM4 4.5V2.5h6v2"/>'), 'Fresh Linen', 'Daily'],
  [ic('<path d="M7 1.5l1.6 3.4 3.7.4-2.8 2.5.8 3.7L7 9.6l-3.3 1.9.8-3.7-2.8-2.5 3.7-.4z"/>'), 'Turndown', 'Nightly'],
  [ic('<rect x="1.5" y="2.5" width="11" height="7.5" rx="1"/><path d="M4.5 12.5h5"/>'), 'TV', 'On request'],
  [ic('<path d="M1.5 5.5a8 8 0 0111 0M3.5 7.8a5 5 0 017 0M5.5 10a2 2 0 013 0"/><circle cx="7" cy="12" r=".5"/>'), 'Wi-Fi', 'Free'],
  [ic('<circle cx="4" cy="4.5" r="1.2"/><circle cx="10" cy="4.5" r="1.2"/><circle cx="2" cy="8" r="1.1"/><circle cx="12" cy="8" r="1.1"/><path d="M7 7.5c1.8 0 3.2 2 3.2 3.4 0 1-.8 1.6-1.8 1.6H5.6c-1 0-1.8-.6-1.8-1.6C3.8 9.5 5.2 7.5 7 7.5z"/>'), 'Pets Allowed', 'Small dogs'],
];
document.getElementById('sd-features').innerHTML = features.map(([svg, k, v], i) => `
  <li class="sd-feat" style="--i: ${i}">
    <div class="sd-feat-k"><span class="sd-feat-i" data-show>${svg}</span><p data-rise>${k}</p></div>
    <p class="sd-feat-v" data-fade data-rise>${v}</p>
  </li>`).join('');

// the row lines draw from the left, one after another, once the list is a tenth of the screen in (measured)
const featList = document.getElementById('sd-features');
new IntersectionObserver((entries, o) => entries.forEach((e) => {
  if (!e.isIntersecting) return;
  e.target.classList.add('drawn');
  o.disconnect();
}), { rootMargin: '0px 0px -10% 0px' }).observe(featList);

/* ---------- map of Valmora, drawn from a seeded random street pattern (no real place) ---------- */
const drawMap = () => {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const out = [];
  // parks and squares
  [[180, 520, 150, 90], [840, 170, 120, 140], [1080, 360, 170, 110], [430, 700, 130, 80], [1230, 640, 110, 120]].forEach(([x, y, w, h]) => {
    out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="#f3e2b4"/>`);
  });
  // two street grids at different angles, clipped by the river
  const grid = (cx, cy, ang, n, len, gap, wMain) => {
    const lines = [];
    for (let i = -n; i <= n; i++) {
      const off = i * gap + (rnd() - 0.5) * gap * 0.9;
      const w = i % 3 === 0 ? wMain : 3 + rnd() * 2.5;
      lines.push(`<path d="M${-len} ${off.toFixed(1)}H${len}" stroke-width="${w.toFixed(1)}"/>`);
      lines.push(`<path d="M${off.toFixed(1)} ${-len}V${len}" stroke-width="${(w * 0.85).toFixed(1)}"/>`);
    }
    return `<g transform="translate(${cx} ${cy}) rotate(${ang})" stroke="#fffaec" stroke-linecap="round" fill="none" opacity="0.85">${lines.join('')}</g>`;
  };
  out.push(grid(380, 420, 12, 6, 620, 104, 8));
  out.push(grid(1120, 480, -24, 6, 600, 96, 8));
  // ring road
  out.push('<path d="M120 860C180 560 360 180 760 120S1360 260 1400 620" stroke="#fffaec" stroke-width="12" fill="none"/>');
  // river with a soft bank
  const river = 'M-40 300C160 340 420 420 600 520S860 760 1020 800 1300 820 1480 760';
  out.push(`<path d="${river}" stroke="#f6e8c2" stroke-width="84" fill="none" stroke-linecap="round"/>`);
  out.push(`<path d="${river}" stroke="#e9dcb4" stroke-width="58" fill="none" stroke-linecap="round"/>`);
  // bridges
  [[300, 392, 70], [612, 530, 52], [930, 770, 18]].forEach(([x, y, a]) => out.push(`<rect x="${x - 9}" y="${y - 52}" width="18" height="104" fill="#fffaec" transform="rotate(${a} ${x} ${y})"/>`));
  document.getElementById('sd-map-art').innerHTML = out.join('');
};
drawMap();
const places = [
  ['Sala Nero', 634, 449, 'home'], ['Old Bridge', 270, 300], ['Theatre', 905, 655], ['Market Hall', 790, 545],
  ['River Steps', 600, 600], ['Cathedral', 880, 400], ['North Station', 40, 600], ['Botanic Garden', 1090, 440],
  ['Bakery Row', 480, 530], ['Museum', 1230, 790], ['Castle Hill', 1110, 230], ['Harbour', 1250, 560],
];
document.getElementById('sd-map-labels').innerHTML = places.map(([t, x, y, cls]) => `<span class="map-pin ${cls || ''}" style="transform: translate(calc(${x} * var(--m)${cls ? ' - 22px - 100%' : ''}), calc(${y} * var(--m)${cls ? ' - 22px - 100%' : ''}))" data-show>${t}</span>`).join('') + '<span class="map-here" style="transform: translate(calc(634 * var(--m)), calc(449 * var(--m)))" data-show><i></i><b></b></span>';

/* ---------- other rooms: a wide card and a square card ---------- */
document.getElementById('sd-more').innerHTML = [suites[1], suites[7]].map(cardHtml).join('');

/* ---------- title: one mask per word, one span per letter ---------- */
const title = document.getElementById('sd-title');
title.innerHTML = title.textContent.split(' ').map((w) => `<span class="tw">${[...w].map((c) => `<span class="tl">${c}</span>`).join('')}</span>`).join(' ');
const letters = [...title.querySelectorAll('.tl')];
splitAll();

/* ---------- load: letters rise from 400 px with an 8 degree tilt; hint and button fade in (measured) ---------- */
const intro = () => {
  const html = document.documentElement;
  const EASE = 'cubic-bezier(.01, .65, .16, 1)';
  const anims = letters.map((l, i) => l.animate([
    { transform: 'translateY(400px) rotate(8deg)' }, { transform: 'none' },
  ], { duration: 1000, delay: i * 22, easing: EASE, fill: 'backwards' }));
  const fade = [{ opacity: 0 }, { opacity: 1 }];
  ['.sd-hint', '.sd-book .btn'].forEach((s) => anims.push(document.querySelector(s).animate(fade, { duration: 350, delay: 200, easing: 'cubic-bezier(.45, 0, .55, 1)', fill: 'backwards' })));
  // the header menu and button settle in shortly after the letters (as on the reference after a page change)
  const enter = [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }];
  ['.nav-pill', '.bar .btn'].forEach((sel, i) => { const el = document.querySelector(sel); if (el) anims.push(el.animate(enter, { duration: 1000, delay: 300 + i * 100, easing: 'cubic-bezier(.25, .46, .45, .94)', fill: 'backwards' })); });
  anims.push(document.querySelector('.bar-menu').animate(enter, { duration: 1000, easing: 'cubic-bezier(.25, .46, .45, .94)', fill: 'backwards' })); // phones: first of all
  html.classList.remove('sd-intro');
  Promise.all(anims.map((a) => a.finished)).then(() => anims.forEach((a) => a.cancel()));
};

/* ---------- end of the gallery: letters leave upwards one after another, the hint fades ----------
   everything follows the screen height H (measured at 667, 700, 844 and 900): the first letter starts 0.6 H before
   the title stops sticking, each next one 0.03 H later, and the last lands exactly when it is released */
const head = document.getElementById('sd-head');
const book = document.querySelector('.sd-book');
const foot = document.getElementById('foot');
const hint = document.querySelector('.sd-hint');
const smooth = (x) => x * x * (3 - 2 * x);
const titleOut = () => {
  const r = head.getBoundingClientRect();
  const toEnd = r.bottom - innerHeight; // scroll left until the sticky title is released
  const step = 0.03 * innerHeight, start = 0.6 * innerHeight, span = start - step * (letters.length - 1);
  letters.forEach((l, i) => {
    const u = clamp01((start - step * i - toEnd) / span);
    const v = u * u * u;
    l.style.translate = v ? `0 ${(-119 * v).toFixed(2)}%` : '';
    l.style.rotate = v ? `${(-8 * v).toFixed(3)}deg` : '';
  });
  hint.style.opacity = smooth(clamp01(toEnd / start)).toFixed(3);
  // the booking button fades while the footer covers the first 0.3 H of the screen
  if (foot) {
    const p = clamp01((innerHeight - foot.getBoundingClientRect().top) / (0.3 * innerHeight));
    book.style.opacity = (1 - smooth(p)).toFixed(3);
    book.style.visibility = p >= 1 ? 'hidden' : '';
  }
};

document.fonts.ready.then(() => {
  intro();
  setupScroll();
  titleOut();
  window.lenis?.on('scroll', () => { updateScroll(); titleOut(); });
  addEventListener('resize', () => { setupScroll(); titleOut(); });
});
