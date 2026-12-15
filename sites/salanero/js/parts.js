// Sala Nero: parts shared by the home and suite pages — suite data, the suite card and word splitting.

/* photos referenced from scripts go through Vite so the build hashes and copies them */
const photos = import.meta.glob('../img/photos/*.jpg', { eager: true, query: '?url', import: 'default' });
export const photo = (name) => photos[`../img/photos/${name}.jpg`];

export const icon = {
  size: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2"><rect x="3.5" y="3.5" width="13" height="13" rx="1"/><path d="M7 13l6-6M9.5 7H13v3.5"/></svg>',
  ppl: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2"><circle cx="10" cy="6.5" r="3"/><path d="M4 17c.6-3.3 3-5 6-5s5.4 1.7 6 5"/></svg>',
};

/* name, number, shape ('s' square, 'w' wide), size m2, guests, extra pill, card photo */
export const suites = [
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

/* one suite card; every card opens the single suite page of this study */
export const cardHtml = ([a, b, shape, m2, ppl, extra, img]) => `
  <a class="card ${shape === 'w' ? 'h' : 'sq'}" href="./suite.html" data-cursor="card" data-fade>
    <div class="card-img" data-drift><div class="par"><img src="${photo(img)}" alt="" loading="lazy"></div></div>
    <div class="card-row">
      <h3 class="card-title" data-rise>${a} ${b}</h3>
      <div class="pills" data-show>
        <span class="pill size">${icon.size}<span>${m2}m<sup>2</sup></span></span>
        <span class="pill ppl">${icon.ppl}<span>${ppl}</span></span>
        ${extra ? `<span class="pill extra"><span>${extra}</span></span>` : ''}
      </div>
    </div>
  </a>`;

/* wraps every word of an element (keeping nested markup) in a span with the given class */
export const splitWords = (el, cls = 'w') => {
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

/* splits every scrubbed, rising or scroll-driven text block; each word keeps its order as a delay step */
export const splitAll = () => document.querySelectorAll('[data-scrub], [data-words], [data-rise], [data-words-scroll]').forEach((el) => {
  splitWords(el).forEach((w, i) => w.style.setProperty('--i', i));
});
