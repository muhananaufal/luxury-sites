// Arboria Wellness Retreats (design study): markup for the parts every page shares.
// The brand, wordmark, icons and copy are invented for this study.

const isDest = () => document.documentElement.dataset.page === 'dest';
// photos used only from script go through Vite so the build copies them
const photoUrls = import.meta.glob('../img/photos/*.jpg', { eager: true, query: '?url', import: 'default' });
const photo = (name) => photoUrls[`../img/photos/${name}.jpg`];
const home = () => (isDest() ? './index.html' : './index.html');

// wordmark: each letter is its own <text> so the preloader can bring them in one by one
const TOP = 'ARBORIA';
const SUB = 'RETREATS';
export const wordmark = (cls = '') => {
  const top = [...TOP].map((c, i) => `<text class="lt" x="${(9 + i * 25.3).toFixed(1)}" y="20" font-size="21">${c}</text>`).join('');
  const sub = [...SUB].map((c, i) => `<text class="lt lt-sub" x="${(42 + i * 12.3).toFixed(1)}" y="38" font-size="8.6">${c}</text>`).join('');
  return `<svg class="${cls}" viewBox="0 0 170 41" aria-hidden="true"><g fill="currentColor" text-anchor="middle" font-family="Hanken Grotesk, Helvetica, Arial, sans-serif" font-weight="300">${top}${sub}</g></svg>`;
};

const arrowUpRight = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M1.06 11.65l-.71-.71L9.9 1.4H3V0h9v9h-1.4V2.1z" fill="currentColor"/></svg>';
const arrowRight = '<svg class="arr" viewBox="0 0 10 13" aria-hidden="true"><path d="M0 6.4h9M5 2l4 4.4L5 10.8" fill="none" stroke="currentColor"/></svg>';

// our own simple marks for the social links; drawn to fill the same share of their box as the reference's
// (tools/shape-compare.mjs compares the ink extents): camera, round badge, chat bubble and note fill it, play pill 70 % high
const socials = [
  ['Photos', '<svg viewBox="0 0 28 28" aria-hidden="true"><rect x="1.25" y="1.25" width="25.5" height="25.5" rx="7.5" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="14" cy="14" r="5.9" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="21.4" cy="6.6" r="1.7" fill="currentColor"/></svg>'],
  ['Community', '<svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="14" fill="currentColor"/><path d="M15.7 28v-9.8h3.3l.5-3.7h-3.8v-2.4c0-1.1.3-1.8 1.9-1.8h2V7a27 27 0 0 0-2.9-.1c-2.9 0-4.8 1.7-4.8 4.9v2.7H8.6v3.7h3.3V28" fill="var(--bg, #2b3530)"/></svg>'],
  ['Chat', '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M14 1.25A12.75 12.75 0 0 0 3.05 20.5L1.25 26.75l6.45-1.7A12.75 12.75 0 1 0 14 1.25Z" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/><path d="M9.4 8.1c.5-.7 1.4-.7 1.8 0l1.1 2.3c.2.4.1.9-.2 1.2l-.8.8c.9 1.8 2.3 3.2 4.1 4.1l.8-.8c.3-.3.8-.4 1.2-.2l2.3 1.1c.7.4.7 1.3 0 1.8-1 .8-2.3 1.2-3.6.8-3.5-1.1-6.4-4-7.5-7.5-.4-1.3 0-2.6.8-3.6Z" fill="currentColor"/></svg>'],
  ['Clips', '<svg viewBox="0 0 28 28" aria-hidden="true"><path transform="matrix(0.9068 0 0 1 2.19 0)" d="M15.3 0h4.5c.3 3.3 2.5 5.7 6.8 6v4.6c-2.6 0-4.9-.8-6.8-2.2v9.8a9.8 9.8 0 1 1-9.8-9.8h.4v4.7h-.4a5.1 5.1 0 1 0 5.3 5.1Z" fill="currentColor"/></svg>'],
  ['Films', '<svg viewBox="0 0 28 28" aria-hidden="true"><rect x="0" y="4.2" width="28" height="19.6" rx="6" fill="currentColor"/><path d="M11.2 9.8v8.4l7.2-4.2Z" fill="var(--bg, #2b3530)"/></svg>'],
];
const socialList = (cls) => `<ul class="${cls}">${socials.map(([n, s]) => `<li><a href="#" aria-label="${n} (study placeholder)" data-noop>${s}</a></li>`).join('')}</ul>`;

const pages = [
  ['Home', './index.html', 'a-intro'],
  ['Destinations', './destinations.html', 'd-asia'],
  ['Wellness', './index.html#wellness', 'a-wellness'],
  ['Innovation', './index.html#innovation', 'a-inn-0'],
  ['Nature', './index.html#nature', 'a-sus-2'],
];
const pages2 = [
  ['Community', './index.html#story', 'a-story-2'],
  ['The Story', './index.html#story', 'a-story-1'],
  ['New Developments', './index.html#innovation', 'a-inn-2'],
  ['Press Room', './index.html#introduction', 'a-innc-1'],
];
// the popup lists both columns row by row, as the reference does
const popupPages = pages.flatMap((p, i) => (pages2[i] ? [p, pages2[i]] : [p]));
const isActive = (href) => (isDest() ? href === './destinations.html' : href === './index.html');
const roll = (t) => `<span class="roll"><span>${t}</span><span aria-hidden="true">${t}</span></span>`;

export const header = () => `
<header class="site-header">
  <nav class="nav font-button3" data-cursor="">
    <a class="logo" href="${home()}" aria-label="Arboria home">${wordmark()}</a>
    <ul class="menu">
      ${[pages[1], pages[2], pages[3], pages[4], pages2[0], pages2[1]].map(([t, h]) => `<li><a class="link underline-link${isActive(h) ? ' active' : ''}" href="${h}">${t}</a></li>`).join('')}
    </ul>
    <div class="hamburger-wrapper">
      <a class="join-btn" href="./index.html#join"><svg class="frame" preserveAspectRatio="none" aria-hidden="true"><rect class="frame-rect" x="0" y="0" width="100%" height="100%" pathLength="100"/><rect class="frame-draw" x="0" y="0" width="100%" height="100%" pathLength="1"/></svg><span>Join Us</span><span class="join-arrow">${arrowUpRight}</span></a>
      <div class="hamburger-spacing" role="button" tabindex="0" aria-label="Open menu" data-menu-open>
        <div class="hamburger"><div class="line-h"></div><div class="line-h"></div><div class="line-h"></div></div>
      </div>
    </div>
  </nav>
</header>
<div class="popup" aria-hidden="true">
  <div class="overlay-black" data-menu-close></div>
  <div class="content-wrapper" data-lenis-prevent>
    <!-- one photo, the one of the page you are on, as on the reference -->
    <div class="images-wrapper"><div class="images"><img class="on" src="${photo((popupPages.find(([, h]) => isActive(h)) || popupPages[0])[2])}" alt=""></div></div>
    <button class="close-desktop" type="button" aria-label="Close menu" data-menu-close><span class="close-wrapper" aria-hidden="true"><span class="line-wrapper"><span class="line line-1"></span></span><span class="line-wrapper"><span class="line line-2"></span></span></span></button>
    <div class="content">
      <p class="subtitle">Discover Pages</p>
      <ul class="menu">
        ${popupPages.map(([t, h], i) => `<li class="menu__item${isActive(h) ? ' is-current' : ''}" style="--i:${i}"><a class="button-link" href="${h}" data-i="${i}"><span class="icon-wrapper">${arrowUpRight}</span><span class="text">${t}</span><span class="border"><span class="border-fill"></span></span></a></li>`).join('')}
        <li class="join" style="--i:9"><a href="./index.html#join" data-menu-close>Join Us</a>${arrowUpRight}</li>
      </ul>
      <div class="contact">
        <div class="item" style="--i:10"><p class="subtitle">Contact Us</p><div class="row"><a class="link underline-link" href="mailto:hello@arboria.example">hello@arboria.example</a><span class="sep">|</span><a class="link underline-link" href="tel:+10000000000">+1 000 000 0000</a></div></div>
        <div class="item" style="--i:11"><p class="subtitle">Stay Connected</p>${socialList('socials')}</div>
      </div>
      <a class="policies underline-link" href="#" data-noop>Policies and Terms</a>
    </div>
  </div>
</div>`;

export const footer = () => `
<footer class="footer">
  <div class="container">
    <div class="left font-body3">
      <a class="logo" href="${home()}" aria-label="Arboria home">${wordmark()}</a>
      <div class="contact d-desktop"><div class="contact-item"><p>Contact Us</p><a class="link underline-link" href="mailto:hello@arboria.example">hello@arboria.example</a><a class="link underline-link" href="tel:+10000000000">+1 000 000 0000</a></div></div>
    </div>
    <ul class="menu-page font-subheading1">${pages.map(([t, h]) => `<li><a class="link underline-link${isActive(h) ? ' active' : ''}" href="${h}">${t}</a></li>`).join('')}</ul>
    <ul class="menu-page-2 font-subheading1">${pages2.map(([t, h]) => `<li><a class="link underline-link" href="${h}">${t}</a></li>`).join('')}</ul>
    <div class="contact d-mobile"><div class="contact-item"><p>Contact Us</p><div class="row"><a class="link" href="mailto:hello@arboria.example">hello@arboria.example</a><span>|</span><a class="link" href="tel:+10000000000">+1 000 000 0000</a></div></div></div>
    <div class="social font-button3"><p>Stay Connected</p>${socialList('socmed-list')}</div>
  </div>
  <div class="border border-mobile"></div>
  <div class="container bottom font-body3">
    <div class="border"></div>
    <p class="copyright">© 2026 Arboria. A fictional brand, made as a design study</p>
    <a class="terms underline-link" href="#" data-noop>Policies and Terms</a>
    <p class="credit">Layout study after elementis.co</p>
  </div>
</footer>`;

export const extras = () => `
<div class="preloader" aria-hidden="true">${wordmark('pre-logo')}</div>
<div class="popup-cookies" role="region" aria-label="Cookie note"><div class="content"><p>This website uses cookies.</p><span class="okay link" role="button" tabindex="0">Okay</span></div></div>
<div class="base-page-transition" aria-hidden="true"></div>
<div class="base-cursor" aria-hidden="true"><div class="dot"><svg class="ic ic-play" viewBox="0 0 15 16"><path d="M1.5 1.6v12.8L13.6 8 1.5 1.6Z" fill="none" stroke="currentColor" stroke-width="1.5"/></svg><span class="ic ic-explore">Explore</span><svg class="ic ic-close" viewBox="0 0 14 14"><path d="M1 1l12 12M13 1 1 13" stroke="currentColor" stroke-width="1.2"/></svg></div><div class="discover"><p>Discover More</p><svg viewBox="0 0 12 12"><path d="M1.06 11.65l-.71-.71L9.9 1.4H3V0h9v9h-1.4V2.1z" fill="currentColor"/></svg></div></div>`;
