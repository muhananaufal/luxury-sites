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

const arrowUpRight = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M1 11L11 1M3 1h8v8" fill="none" stroke="currentColor"/></svg>';
const arrowRight = '<svg class="arr" viewBox="0 0 10 13" aria-hidden="true"><path d="M0 6.4h9M5 2l4 4.4L5 10.8" fill="none" stroke="currentColor"/></svg>';

// simple geometric marks standing in for social icons
const socials = [
  ['Photos', '<svg viewBox="0 0 28 28" aria-hidden="true"><rect x="4" y="4" width="20" height="20" rx="6" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="14" cy="14" r="4.6" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="19.6" cy="8.4" r="1.1" fill="currentColor"/></svg>'],
  ['Community', '<svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="10" fill="currentColor"/><path d="M15.2 22v-6.4h2.4l.4-2.6h-2.8v-1.6c0-.8.3-1.3 1.4-1.3H18V7.8a16 16 0 0 0-2-.1c-2.1 0-3.4 1.2-3.4 3.4V13h-2.3v2.6h2.3V22" fill="var(--bg, #2b3530)"/></svg>'],
  ['Chat', '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M14 4.5a9.5 9.5 0 0 0-8.2 14.3L4.5 23.5l4.8-1.3A9.5 9.5 0 1 0 14 4.5Z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10.6 10.2c.4-.6 1.2-.5 1.4 0l.7 1.6c.1.3 0 .6-.2.8l-.6.6c.6 1.3 1.6 2.3 2.9 2.9l.6-.6c.2-.2.5-.3.8-.2l1.6.7c.5.2.6 1 0 1.4-1 .8-2.4.9-3.6.2a9.3 9.3 0 0 1-3.8-3.8c-.7-1.2-.6-2.6.2-3.6Z" fill="currentColor"/></svg>'],
  ['Clips', '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M15.5 4.5v13.2a3.7 3.7 0 1 1-3.2-3.7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 4.5c.4 2.8 2.4 4.6 5.2 4.8" fill="none" stroke="currentColor" stroke-width="2"/></svg>'],
  ['Films', '<svg viewBox="0 0 28 28" aria-hidden="true"><rect x="3.5" y="7" width="21" height="14" rx="4.5" fill="currentColor"/><path d="M12 11v6l5-3Z" fill="var(--bg, #2b3530)"/></svg>'],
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
  <nav class="nav font-button3">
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
  <div class="content-wrapper">
    <div class="images-wrapper"><div class="images">${popupPages.map(([, , img], i) => `<img src="${photo(img)}" alt="" data-i="${i}"${i === 0 ? ' class="on"' : ''}>`).join('')}</div></div>
    <button class="close-desktop" type="button" aria-label="Close menu" data-menu-close><span class="close-wrapper" aria-hidden="true"><span class="line-wrapper"><span class="line line-1"></span></span><span class="line-wrapper"><span class="line line-2"></span></span></span></button>
    <div class="content">
      <p class="subtitle">Discover Pages</p>
      <ul class="menu">
        ${popupPages.map(([t, h], i) => `<li class="menu__item${isActive(h) ? ' is-current' : ''}" style="--i:${i}"><a class="button-link" href="${h}" data-i="${i}"><span class="icon-wrapper">${arrowUpRight}</span><span class="text">${t}</span><span class="border"><span class="border-fill"></span></span></a></li>`).join('')}
        <li class="join" style="--i:9"><a href="./index.html#join" data-menu-close>Join Us</a>${arrowUpRight}</li>
      </ul>
      <div class="contact">
        <div class="item"><p class="subtitle">Contact Us</p><div class="row"><a class="link underline-link" href="mailto:hello@arboria.example">hello@arboria.example</a><span class="spacer">|</span><a class="link underline-link" href="tel:+10000000000">+1 000 000 0000</a></div></div>
        <div class="item"><p class="subtitle">Stay Connected</p>${socialList('socials')}</div>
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
<div class="base-cursor" aria-hidden="true"><div class="dot"><svg class="ic ic-play" viewBox="0 0 15 16"><path d="M2.5 1.8v12.4L13 8 2.5 1.8Z" fill="currentColor"/></svg><span class="ic ic-explore">Explore</span><svg class="ic ic-close" viewBox="0 0 14 14"><path d="M1 1l12 12M13 1 1 13" stroke="currentColor" stroke-width="1.2"/></svg></div></div>`;
