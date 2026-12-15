// Shared page chrome for the Sala Nero study: header, footer and the rolling-letter labels.
// The wordmark is set in Alike Angular for this study; no mark from the reference is used.

export const logo = `<svg viewBox="0 0 217 27" aria-label="Sala Nero"><text x="0" y="27" fill="currentColor" font-family="'Alike Angular', Georgia, serif" font-size="37.5" textLength="217" lengthAdjust="spacingAndGlyphs">SALA NERO</text></svg>`;

export const nav = [['Suites', './index.html#suites'], ['About', '#about'], ['Contact', '#contact']];

const arrow = '<span class="btn-arrow"><i></i><i></i></span>';

export const header = () => `
<header class="bar" id="bar">
  <a class="bar-logo" href="./index.html" data-cursor="big">${logo}</a>
  <nav class="bar-nav">
    <div class="nav-pill">
      ${nav.map(([t, h]) => `<a class="nav-link" href="${h}"><span class="roll" data-roll>${t}</span></a>`).join('')}
    </div>
    <a class="btn light" href="#book" data-book><span class="roll" data-roll>Book Now</span>${arrow}</a>
  </nav>
  <button class="bar-menu" id="menu-btn" type="button" aria-expanded="false" aria-controls="menu" aria-label="Menu"><span class="bar-menu-in"><span>Menu</span><span>Close</span></span></button>
</header>
<div class="menu" id="menu"><nav aria-label="Menu">
  ${[...nav, ['Book Now', '#book']].map(([t, h], i) => `<a href="${h}" style="--i:${i}"${h === '#book' ? ' data-book' : ''}><span>${t}</span></a>`).join('')}
</nav></div>`;

const title = (n, t) => `<div class="badge"><span class="badge-n">${n}</span><span class="badge-t">${t}</span></div>`;
const flink = (t, h = '#') => `<a class="foot-link" href="${h}"><span class="roll" data-roll>${t}</span></a>`;

export const footer = () => `
<footer class="foot" id="foot">
  <div class="foot-in" id="foot-in">
    <div class="foot-cols">
      <div>
        <div class="foot-col">${title(1, 'Menu')}<div class="foot-links">${nav.map(([t, h]) => flink(t, h)).join('')}</div></div>
        <div class="foot-col">${title(2, 'Socials')}<div class="foot-links">${flink('Instagram')}${flink('Newsletter')}</div></div>
      </div>
      <div>
        <div class="foot-col right">${title(3, 'Contact')}<div class="foot-links">${flink('desk@salanero.example', 'mailto:desk@salanero.example')}${flink('+00 000 000 000')}</div></div>
      </div>
    </div>
    <div class="foot-logo marquee" data-marquee="-1" data-speed="80"><div class="mq-track">${logo.repeat(4)}</div></div>
    <div class="foot-legal">
      <p>©2026 Sala Nero</p>
      <nav>
        <a href="#imprint"><span class="roll" data-roll>Imprint</span></a>
        <a href="#terms"><span class="roll" data-roll>Terms</span></a>
        <a href="#privacy"><span class="roll" data-roll>Privacy</span></a>
        <p class="foot-note">A fictional brand: a design study of casamomo.at</p>
      </nav>
    </div>
  </div>
</footer>`;

// splits a label into letters that each carry a copy of themselves one line below; hovering rolls them up
export const rollify = (el) => {
  if (el.dataset.rolled) return;
  const text = el.textContent;
  el.textContent = '';
  [...text].forEach((c, i) => {
    const s = document.createElement('span');
    s.className = 'ch';
    s.textContent = c;
    s.dataset.c = c;
    s.style.transitionDelay = `${i * 0.015}s`;
    el.append(s);
  });
  el.setAttribute('aria-label', text);
  el.dataset.rolled = '1';
};
