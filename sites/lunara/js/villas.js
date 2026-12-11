// Lunara villas page (design study): photo slider and the quote that fades in letter by letter.
// Timings come from watching the reference page; no code was taken from it.

/* ---------- slider: two photos in view, one step every 1.5 s, endless ---------- */
const slider = document.querySelector('[data-slider]');
const track = slider.querySelector('[data-track]');
const dots = [...slider.querySelectorAll('[data-dots] button')];
const originals = [...track.children];
const count = originals.length;
// one copy before and one after, so stepping past either end never shows an empty gap
track.prepend(...originals.map((li) => li.cloneNode(true)));
track.append(...originals.map((li) => li.cloneNode(true)));
[...track.children].forEach((li, i) => { if (i < count || i >= count * 2) li.setAttribute('aria-hidden', 'true'); });

const STEP_MS = 420;
const AUTOPLAY_MS = 1500;
let index = count;

const stepWidth = () => {
  const [a, b] = track.children;
  return b.getBoundingClientRect().left - a.getBoundingClientRect().left;
};
const place = (animate) => {
  track.style.transition = animate ? `transform ${STEP_MS}ms cubic-bezier(0.5, 1, 0.89, 1)` : 'none';
  track.style.transform = `translateX(${-index * stepWidth()}px)`;
  const active = ((index % count) + count) % count;
  dots.forEach((d, i) => d.classList.toggle('on', i === active));
};
track.addEventListener('transitionend', (e) => {
  if (e.target !== track) return;
  if (index >= count * 2) { index -= count; place(false); }
  else if (index < count) { index += count; place(false); }
});
const go = (to) => { index = to; place(true); };

let timer = 0;
const restart = () => { clearInterval(timer); timer = setInterval(() => go(index + 1), AUTOPLAY_MS); };

slider.querySelector('[data-prev]').addEventListener('click', () => { go(index - 1); restart(); });
slider.querySelector('[data-next]').addEventListener('click', () => { go(index + 1); restart(); });
dots.forEach((d, i) => d.addEventListener('click', () => {
  const active = ((index % count) + count) % count;
  go(index + (i - active));
  restart();
}));
addEventListener('resize', () => place(false));
place(false);
restart();

/* ---------- quote: each letter fades in a little after the one before, tied to scroll ---------- */
const quote = document.querySelector('[data-chars]');
const chars = [];
const words = quote.textContent.split(' ');
quote.textContent = '';
words.forEach((word, wi) => {
  const w = document.createElement('span');
  w.style.display = 'inline-block';
  [...word].forEach((ch) => {
    const c = document.createElement('span');
    c.className = 'c';
    c.textContent = ch;
    w.append(c);
    chars.push(c);
  });
  quote.append(w);
  if (wi < words.length - 1) quote.append(' ');
});
quote.setAttribute('aria-label', words.join(' '));

const paintQuote = () => {
  const vh = innerHeight;
  const top = quote.getBoundingClientRect().top;
  // the first letter starts as the quote enters the screen; each next one trails by about half a percent of the screen
  const ramp = vh * 0.42;
  const lag = vh * 0.0051;
  const start = vh - top;
  chars.forEach((c, i) => {
    const x = Math.min(1, Math.max(0, (start - i * lag) / ramp));
    c.style.opacity = String(1 - (1 - x) * (1 - x));
  });
};
window.lenis.on('scroll', paintQuote);
addEventListener('resize', paintQuote);
paintQuote();
