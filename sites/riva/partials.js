// Shared markup for header, menu and footer, injected before the page scripts run.
// Kept in one place so the homepage and the suite page stay identical.

const footerImg = new URL('./img/footer-sea.svg', import.meta.url).href;

const crest = `
<svg viewBox="0 0 58 74" aria-hidden="true">
  <path d="M2 2h54v38c0 17-12 28-27 32C14 68 2 57 2 40z" fill="#fff" stroke="#0b406f" stroke-width="2.4"/>
  <path d="M6 6h46v34c0 14-10 23-23 27C16 63 6 54 6 40z" fill="none" stroke="#0b406f" stroke-width="1"/>
  <path d="M29 6v61M6 34h46" stroke="#0b406f" stroke-width="1"/>
  <path d="M9 14c3-3 6 3 9 0s6 3 9 0M9 20c3-3 6 3 9 0s6 3 9 0M9 26c3-3 6 3 9 0s6 3 9 0" fill="none" stroke="#0b406f" stroke-width="1"/>
  <path d="M40.5 10l2.2 6.6h6.9l-5.6 4.1 2.1 6.6-5.6-4.1-5.6 4.1 2.1-6.6-5.6-4.1h6.9z" fill="none" stroke="#0b406f" stroke-width="1"/>
  <path d="M12 44l5 12 5-12M34 50h14M34 55h14M41 43v19" fill="none" stroke="#0b406f" stroke-width="1"/>
  <circle cx="29" cy="34" r="7" fill="#fff" stroke="#0b406f" stroke-width="1.2"/>
  <path d="M25.5 34.5l2.5 2.5 4.5-5" fill="none" stroke="#0b406f" stroke-width="1.2"/>
</svg>`;

export const header = (shown) => `
<header class="hdr t-800${shown ? ' on' : ''}" id="hdr">
  <button class="menu-btn" id="menuBtn" type="button" aria-expanded="false" aria-controls="menu">
    <span class="rows"><span class="row t-800">Menu</span><span class="row t-800">Close</span></span>
  </button>
  <button class="audio t-1500 fx-rise" id="audio" type="button" aria-label="Toggle ambience">
    <svg class="snd-on" viewBox="0 0 15 15"><path d="M0.8 4.05H5.15l4-3v13.1l-4-3.3H0.8z" fill="none" stroke="#72402d" stroke-width="1.6" stroke-linejoin="round"/><path d="M12.75 2.85Q15.55 7.35 12.75 11.85" fill="none" stroke="#72402d" stroke-width="1.7" stroke-linecap="round"/></svg>
    <svg class="snd-off" viewBox="0 0 15 15"><path d="M0.8 4.05H5.15l4-3v13.1l-4-3.3H0.8z" fill="none" stroke="#72402d" stroke-width="1.6" stroke-linejoin="round"/><path d="M11.55 5.05l3 4.6M14.55 5.05l-3 4.6" stroke="#72402d" stroke-width="1.6" stroke-linecap="round"/></svg>
  </button>
  <a class="hdr-logo" href="./index.html" aria-label="Hotel della Riva, home">${crest}</a>
  <a class="book-btn" href="#book" id="bookBtn"><span class="row">Book now</span></a>
</header>`;

const link = (text, d, href = '#') => `<a class="mlink para" href="${href}"><span class="fx-slide t-1500 rw dl" style="--d:${d}ms">${text}</span></a>`;
const head = (text, d) => `<div class="mhead"><div class="mtitle"><span class="fx-slide t-1500 rw dl" style="--d:${d}ms">${text}</span></div></div>`;

export const menu = `
<aside class="menu" id="menu" aria-hidden="true">
  <div class="menu-bg t-1000"></div>
  <div class="menu-cols">
    <div class="mcol">
      <nav class="mlist">${link('Heritage &amp; History', 150)}${link('Concierge', 200)}${link('Wellness &amp; Fitness', 250)}${link('Weddings &amp; Events', 300)}</nav>
      ${head('Hotel', 100)}
    </div>
    <div class="mcol">
      <nav class="mlist">${link('Overview', 250)}${link('Riva Suite', 300, './suite.html')}${link('Celeste Suite', 350, './suite.html')}${link('Aurora Suite', 400, './suite.html')}${link('Junior Suite', 450, './suite.html')}${link('Deluxe Sea View Rooms', 500, './suite.html')}${link('Superior', 550, './suite.html')}</nav>
      ${head('Stay', 200)}
    </div>
    <div class="mcol">
      <nav class="mlist">${link('Ristorante Riva', 350)}${link('Bar', 400)}${link('Breakfast', 450)}</nav>
      ${head('Dining', 300)}
    </div>
    <div class="mside">
      <a href="#">${head('Faq', 0)}</a>
      <a href="#">${head('Contacts', 100)}</a>
      <a href="#">${head('Gallery', 200)}</a>
      <a href="#">${head('Special Offers', 300)}</a>
    </div>
  </div>
</aside>`;

export const footer = `
<footer>
  <div class="ftr-band"></div>
  <div class="ftr">
    <div class="pic"><img src="${footerImg}" alt=""></div>
    <div class="ftr-mark" aria-hidden="true"><b>HOTEL della RIVA</b><small>AMALFI</small></div>
    <div class="ftr-layer">
      <p class="para ftr-addr"><b class="upper">Via della Riva, 12 | Amalfi, Italy<br>Tel. +39 000 000 00 00 | </b>hello@hotel-riva.example</p>
      <p class="para ftr-codes">Hotel della Riva is a fictional brand.<br><br>DESIGN STUDY:<br>Layout and motion recreated from<br>hoteldutassosorrento.com<br>Text written for this study<br>Imagery from open licences<br>Graphics drawn for this study<br><br>© 2026 HOTEL DELLA RIVA | STUDY ONLY</p>
      <div class="ftr-social para"><b class="upper">Follow us</b>
        <div class="icons">
          <a href="#" aria-label="Facebook"><svg viewBox="0 0 18 33" width="18"><path d="M12 33V18h5l1-6h-6V8.5c0-1.7.6-2.8 3-2.8h3V.4C17.5.3 15.9 0 14 0 9.8 0 7 2.6 7 7.3V12H2v6h5v15z" fill="#72402d"/></svg></a>
          <a href="#" aria-label="Instagram"><svg viewBox="0 0 34 34" width="34"><rect x="2" y="2" width="30" height="30" rx="8" fill="none" stroke="#72402d" stroke-width="3"/><circle cx="17" cy="17" r="7" fill="none" stroke="#72402d" stroke-width="3"/><circle cx="26" cy="8" r="2" fill="#72402d"/></svg></a>
        </div>
      </div>
      <div class="ftr-links"><a class="para" href="#"><b class="upper">Privacy policy</b></a><a class="para" href="#"><b class="upper">Study note</b></a></div>
    </div>
  </div>
</footer>`;

export const emblem = (label) => `
<svg viewBox="0 0 72 89.27" aria-hidden="true">
  <rect class="bar t-1000 rw" x="0" y="0" width="72" height="5" fill="#0b406f"/>
  <rect class="bar t-1000 rw" x="0" y="84.27" width="72" height="5" fill="#0b406f"/>
  <path class="sq t-1500 rw dl" style="--d:300ms" d="M0 8.6h72v72H0zM8 16.6v56h56v-56z" fill="#0b406f" fill-rule="evenodd"/>
  <rect class="sq sq-in t-800 rw" x="20.5" y="29.1" width="31" height="31" fill="#dcb47a" stroke="#0b406f" stroke-width="3"/>
</svg>
<div class="label"><span class="fx-slide t-1500 dl" style="--d:300ms">${label}</span></div>`;
