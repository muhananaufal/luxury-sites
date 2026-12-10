// Shared markup for header, menu and footer, injected before the page scripts run.
// Kept in one place so the homepage and the suite page stay identical.

const footerImg = new URL('./img/photos/footer-sea.jpg', import.meta.url).href;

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
      <p class="para ftr-addr"><b class="upper">Via della Riva, 12 | Amalfi, Italy<br>Tel. +39 000 000 00 00 | </b>hello@hoteldellariva.example</p>
      <p class="para ftr-codes">Hotel della Riva is a fictional brand.<br><br>DESIGN STUDY:<br>Layout and motion recreated from<br>hoteldutassosorrento.com<br>Text written for this study<br>Imagery from open licences<br>Graphics drawn for this study<br><br>© 2026 HOTEL DELLA RIVA | STUDY ONLY</p>
      <div class="ftr-social para"><b class="upper">Follow us</b>
        <div class="icons">
          <a href="#" aria-label="Facebook"><svg viewBox="0 0 18 33" width="18"><path d="M4 32V16.1H0V10h4V7.2C4 2.6 6.2 0 10.2 0H17v5.9h-6c-.4 0-.5.3-.5.7V10h6.3l-.8 6.1h-5.5V32z" fill="#72402d"/></svg></a>
          <a href="#" aria-label="Instagram"><svg viewBox="0 0 34 34" width="34"><rect x="1.5" y="1.5" width="31" height="31" rx="8.5" fill="none" stroke="#72402d" stroke-width="3"/><circle cx="17" cy="17" r="7" fill="none" stroke="#72402d" stroke-width="3"/><circle cx="26" cy="8" r="2" fill="#72402d"/></svg></a>
        </div>
      </div>
      <div class="ftr-links"><a class="para" href="#"><b class="upper">Privacy policy</b></a><a class="para" href="#"><b class="upper">Study note</b></a></div>
    </div>
  </div>
</footer>`;

export const emblem = (label) => `
<svg viewBox="0 0 72 89.27" aria-hidden="true">
  <rect class="bar t-1000 rw" x="0" y="0" width="72" height="4.75" fill="#dcb47a"/>
  <rect class="bar t-1000 rw" x="0" y="84.52" width="72" height="4.75" fill="#dcb47a"/>
  <path class="sq t-1500 rw dl" style="--d:300ms" fill="#0b406f"
    d="M0 8.6h72v5H0zM0 75.6h72v5H0zM0 8.6h5v72H0zM67 8.6h5v72h-5zM33.5 12.6h5v12.5h-5zM33.5 63.85h5v12.75h-5zM4 41.85h12.5v5H4zM55.5 41.85h12.5v5h-12.5zM15.5 24.1h41v5.5h-41zM15.5 59.35h41v5.5h-41zM15.5 24.1h5.5v40.75h-5.5zM51 24.1h5.5v40.75H51z"/>
  <path class="sq sq-in t-800 rw" d="M20.5 29.1h31v30.75h-31zM24 32.6v23.75h24V32.6z" fill="#dcb47a" fill-rule="evenodd"/>
</svg>
<div class="label"><span class="fx-slide t-1500 dl" style="--d:300ms">${label}</span></div>`;
