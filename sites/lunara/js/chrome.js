// Shared page chrome for the Lunara study: header bar, menu panel and footer.
// Every mark here (logo, badges) is drawn for this study.

export const logo = `<svg class="logo-svg" viewBox="0 0 129 20" aria-label="Lunara">
  <g fill="none" stroke="currentColor" stroke-width="1">
    <path d="M10.5 2.2a8 8 0 1 0 6.6 12.4 6.4 6.4 0 1 1-6.6-12.4z"/>
    <path d="M2.6 12.6c2.2-1.2 4.2-1.2 6.2 0s4 1.2 6.2 0" stroke-linecap="round"/>
  </g>
  <text x="26" y="16" fill="currentColor" font-family="Newsreader, Georgia, serif" font-weight="200" font-size="19" letter-spacing="3.4">LUNARA</text>
</svg>`;

const roll = (label, tag = 'span', cls = '') => `<span class="roll${cls ? ' ' + cls : ''}"><${tag}>${label}</${tag}><${tag}>${label}</${tag}></span>`;

export const sections = [
  ['Villas', './villas.html'], ['Dining', '#dining'], ['Activities', '#activities'], ['Wellbeing', '#wellbeing'],
  ['Spa', '#spa'], ['Kids Club', '#kids'], ['Events &amp; News', '#news'], ['Celebrations', '#celebrations'],
  ['Magazine', '#magazine'], ['Gallery', '#gallery-page'],
];

const contact = `
  <a class="roll-link" href="mailto:stay@lunara.example">${roll('stay@lunara.example')}</a>
  <a class="roll-link" href="#contact">${roll('+000 0000 000')}</a>
  <a class="roll-link" href="#contact">${roll('Contact &amp; Location')}</a>`;
const socials = (third) => `
  <a class="roll-link" href="#social">${roll('Instagram')}</a>
  <a class="roll-link" href="#social">${roll('Facebook')}</a>
  <a class="roll-link" href="#social">${roll(third)}</a>`;

export const header = () => `
<div class="bar" id="bar">
  <div class="bar-shade"></div>
  <nav class="bar-links">
    <span class="bar-line"></span>
    <a class="roll-link" href="./villas.html">${roll('Villas', 'span', 'h6')}</a>
    <a class="roll-link" href="#dining">${roll('Dining', 'span', 'h6')}</a>
    <a class="roll-link" href="#activities">${roll('Activities', 'span', 'h6')}</a>
  </nav>
  <a class="bar-logo" href="./index.html">${logo}</a>
  <div class="bar-right">
    <a class="roll-link bar-lang" href="#lang">${roll('EN', 'span', 'h6')}</a>
    <a class="btn-glass" href="#book" data-book>${roll('Book now', 'span', 'h6')}</a>
  </div>
</div>
<div class="menu" id="menu" aria-hidden="true">
  <div class="menu-veil" data-menu-close></div>
  <div class="menu-clip">
    <div class="menu-panel">
      <div class="menu-content">
        <nav class="menu-grid">
          ${sections.map(([t, h], i) => `<a class="menu-item" href="${h}" data-menu-close><span class="num">${String(i + 1).padStart(2, '0')}</span>${roll(t, 'span', 'big')}</a>`).join('')}
        </nav>
        <div class="menu-foot">
          <div class="menu-row"><span class="num label">Contact</span><div class="menu-links">${contact}</div></div>
          <div class="menu-row"><span class="num label">Socials</span><div class="menu-links">${socials('Youtube')}</div></div>
        </div>
      </div>
      <a class="menu-book" href="#book" data-book>${roll('Book now', 'span', 'h6')}</a>
    </div>
  </div>
  <button class="menu-btn" type="button" data-menu-toggle aria-controls="menu" aria-expanded="false">
    <span class="menu-icon"><i></i><i></i><i></i></span>
    ${roll('Menu', 'span', 'h6 menu-word')}
  </button>
</div>`;

// fictional recognitions, drawn as simple type marks
const badges = [
  `<svg viewBox="0 0 200 100"><circle cx="34" cy="50" r="22" fill="none" stroke="currentColor"/><path d="M24 50l7 7 14-15" fill="none" stroke="currentColor" stroke-width="1.4"/><text x="66" y="46" font-size="13" letter-spacing="1.6" fill="currentColor" font-family="Instrument Sans, sans-serif">QUIET ISLES</text><text x="66" y="63" font-size="9" letter-spacing="1.2" fill="currentColor" font-family="Instrument Sans, sans-serif">STAY GUIDE · 2026</text></svg>`,
  `<svg viewBox="0 0 106 100"><g fill="currentColor">${[0, 1, 2, 3, 4].map((i) => `<path transform="translate(${15 + i * 17} 22)" d="M6 0l1.8 4.2 4.4.3-3.4 2.8 1.1 4.3L6 9.3 2.1 11.6l1.1-4.3L0 4.5l4.4-.3z"/>`).join('')}</g><text x="53" y="62" text-anchor="middle" font-size="16" fill="currentColor" font-family="Newsreader, serif">Atoll Review</text><text x="53" y="80" text-anchor="middle" font-size="8" letter-spacing="1.5" fill="currentColor" font-family="Instrument Sans, sans-serif">FIVE STAR · 2026</text></svg>`,
  `<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="62" fill="none" stroke="currentColor"/><circle cx="100" cy="100" r="54" fill="none" stroke="currentColor" stroke-dasharray="2 4"/><text x="100" y="96" text-anchor="middle" font-size="18" fill="currentColor" font-family="Newsreader, serif">Slow Travel</text><text x="100" y="118" text-anchor="middle" font-size="10" letter-spacing="2" fill="currentColor" font-family="Instrument Sans, sans-serif">MEMBER</text></svg>`,
  `<svg viewBox="0 0 200 86"><text x="100" y="40" text-anchor="middle" font-size="22" letter-spacing="4" fill="currentColor" font-family="Newsreader, serif">LAGOON</text><path d="M40 52h120" stroke="currentColor"/><text x="100" y="70" text-anchor="middle" font-size="9" letter-spacing="2.4" fill="currentColor" font-family="Instrument Sans, sans-serif">COLLECTION</text></svg>`,
];

export const footer = () => `
<footer class="foot">
  <div class="foot-top">
    <p class="foot-label">Sitemap</p>
    <nav class="foot-grid">
      ${[...sections, ['Sustainability', '#sustainability']].map(([t, h], i) => `<a class="foot-link" href="${h}"><span class="num">${String(i + 1).padStart(2, '0')}</span>${roll(t)}</a>`).join('')}
    </nav>
  </div>
  <div class="foot-mid">
    <div class="foot-col fx-nudge" data-fx><span class="num label">Contact</span><div class="menu-links">${contact}</div></div>
    <div class="foot-col wide fx-nudge" data-fx><span class="num label">Socials</span><div class="menu-links">${socials('YouTube')}</div></div>
    <div class="foot-badges">
      ${badges.map((b, i) => `<div class="badge b${i + 1} fx-rise" data-fx data-delay="${(i * 0.1).toFixed(1)}">${b}</div>`).join('')}
    </div>
  </div>
  <div class="foot-bottom">
    <a class="roll-link" href="#privacy">${roll('Privacy Policy')}</a>
    <p class="foot-note">Lunara is fictional: a design and motion study of velaaprivateisland.com. Original text and marks, CC0 media.</p>
    <p class="foot-copy">© 2026 Lunara Private Island</p>
  </div>
</footer>`;
