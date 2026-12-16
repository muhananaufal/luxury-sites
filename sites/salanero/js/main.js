// Sala Nero (design study): behaviour shared by every page, written from the reference's observed timing.
import Lenis from 'lenis';
import { header, footer, rollify } from './chrome.js';

document.getElementById('chrome-slot').outerHTML = header();
const footSlot = document.getElementById('footer-slot');
if (footSlot) footSlot.outerHTML = footer();

export const lenis = new Lenis({ lerp: 0.1 });
window.lenis = lenis;
const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
requestAnimationFrame(raf);

export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const pageTop = (el) => { let y = 0; for (let n = el; n; n = n.offsetParent) y += n.offsetTop; return y; };
export const isPhone = () => innerWidth < 810;

document.querySelectorAll('[data-roll]').forEach(rollify);

/* ---------- cursor: a dot that follows the pointer, larger over the logo, a label over suite cards ---------- */
const cursor = document.getElementById('cursor');
if (cursor && matchMedia('(pointer: fine)').matches) {
  let x = innerWidth / 2;
  let y = innerHeight / 2;
  let cx = x;
  let cy = y;
  // the dot only appears once the pointer has moved, so nothing sits in the middle of the intro
  addEventListener('pointermove', (e) => {
    x = e.clientX; y = e.clientY;
    if (!cursor.classList.contains('on')) { cx = x; cy = y; cursor.classList.add('on'); }
  }, { passive: true });
  const tick = () => {
    cx += (x - cx) * 0.35;
    cy += (y - cy) * 0.35;
    cursor.style.transform = `translate(${cx}px, ${cy}px)`;
    requestAnimationFrame(tick);
  };
  tick();
  document.addEventListener('pointerover', (e) => {
    // suite cards turn the dot into a labelled pill; every other link grows it into a soft disc (as measured)
    const t = e.target.closest('[data-cursor], a, button');
    const mode = t ? t.dataset.cursor || 'big' : '';
    const pill = mode === 'card' || mode === 'map';
    // the label of the last pill stays while the pill shrinks back to a dot
    if (pill) cursor.dataset.last = mode;
    cursor.classList.toggle('big', mode === 'big');
    cursor.classList.toggle('is-pill', pill);
  });
}

/* ---------- marquees: a track of copies sliding at a steady speed ---------- */
export const marquees = [];
document.querySelectorAll('[data-marquee]').forEach((m) => {
  const track = m.querySelector('.mq-track');
  if (!track) return;
  marquees.push({ m, track, dir: Number(m.dataset.marquee), speed: Number(m.dataset.speed || 40), x: 0 });
});
let last = performance.now();
const slide = (now) => {
  const dt = Math.min(64, now - last) / 1000;
  last = now;
  marquees.forEach((q) => {
    const half = q.track.scrollWidth / 2;
    if (!half) return;
    q.x = (q.x + q.dir * q.speed * dt) % half;
    q.track.style.transform = `translateX(${q.x}px)`;
  });
  requestAnimationFrame(slide);
};
requestAnimationFrame(slide);

/* ---------- footer: slides up out of the darker band as the page reaches its end ---------- */
const foot = document.getElementById('foot');
const footIn = document.getElementById('foot-in');
const footReveal = () => {
  if (!foot) return;
  // phones show the footer as it is
  if (isPhone()) { footIn.style.transform = ''; footIn.style.opacity = ''; return; }
  const r = foot.getBoundingClientRect();
  // measured: from the footer's top entering (p = 0) to the page end (p = 1) it rises from -210 px,
  // and its opacity runs 0.1 -> 1 (the same at 1440 x 700, 1440 x 900, 1024 x 768 and 1920 x 1080)
  const p = clamp01((innerHeight - r.top) / r.height);
  footIn.style.transform = `translateY(${(-210 * (1 - p)).toFixed(2)}px)`;
  footIn.style.opacity = (0.1 + 0.9 * p).toFixed(3);
};
lenis.on('scroll', footReveal);
addEventListener('resize', footReveal);
footReveal();

/* ---------- phone menu ---------- */
const menuBtn = document.getElementById('menu-btn');
const setMenu = (open) => {
  document.documentElement.classList.toggle('menu-open', open);
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Menu');
  if (open) lenis.stop(); else lenis.start();
};
menuBtn.addEventListener('click', () => setMenu(!document.documentElement.classList.contains('menu-open')));
document.getElementById('menu').addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
addEventListener('resize', () => { if (!isPhone()) setMenu(false); });

/* ---------- small bits ---------- */
// booking and membership are part of the study only: nothing is sent anywhere
document.addEventListener('click', (e) => { if (e.target.closest('[data-book]')) e.preventDefault(); });
