// Sala Nero home: scroll-linked motion. Every rule below was measured on the reference at 1440 x 900 by stepping the
// scroll and reading computed styles; lengths are reference pixels, scaled with the viewport where the layout scales.
import { sizes as tunnelSizes, frames as tunnelFrames, lines as tunnelLines, title as tunnelTitle } from './tunnel-data.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const HEADER = 110; // blocks start to dim once their top passes under the header
const vw = () => innerWidth / 1440;

/* ---------- block fade: opacity 1 -> 0.6 while the block's own height passes under the header ---------- */
// element lists are collected in setup(), after home.js has built the cards and split the words
let fades = [];
let scrubs = [];
let pimgs = [];
let drifts = [];
let radii = [];
let tItems = [];
let tWords = [];
const fadeOut = (el, r) => 1 - 0.4 * clamp01((HEADER - r.top) / r.height);

/* ---------- word scrub: a diagonal sweep, each word lit from 0.15 to 1 ----------
   opacity = .15 + .85 * clamp((S - top - k * centreX - m * line) / R), fitted per paragraph (rms < 0.003) */
const collectScrubs = () => {
  scrubs = [...document.querySelectorAll('[data-scrub]')].map((p) => {
    const [S, k, m, R] = p.dataset.scrub.split(',').map(Number);
    return { p, S, k, m, R, words: [...p.querySelectorAll('.w')], lines: [] };
  });
};
const measureLines = () => scrubs.forEach((s) => {
  const tops = s.words.map((w) => w.offsetTop);
  const rows = [...new Set(tops)].sort((a, b) => a - b);
  s.lines = tops.map((t) => rows.indexOf(t));
});

/* ---------- parallax photo: grows from half size while it scrolls in, photo drifts inside ---------- */
/* photos that drift by 8 % of their height as they cross the screen: [data-drift]
   corners that round off while the photo is in the lower half of the screen: [data-radius] */

/* ---------- philosophy: the second and third boxes trail by 100 and 200 px ---------- */
const phil = document.querySelector('.phil');
const philBoxes = phil ? [phil.querySelector('.b2'), phil.querySelector('.b3')] : [];

/* ---------- tunnel: keyframes measured every 50 px, interpolated ---------- */
const tunnel = document.getElementById('tunnel');
const tLines = document.getElementById('tunnel-art');
const lerp = (a, b, t) => a + (b - a) * t;
const frameAt = (list, off) => {
  if (off <= list[0][0]) return [list[0], list[0], 0];
  for (let i = 1; i < list.length; i++) if (off <= list[i][0]) return [list[i - 1], list[i], (off - list[i - 1][0]) / (list[i][0] - list[i - 1][0])];
  return [list[list.length - 1], list[list.length - 1], 0];
};
const layoutTunnel = () => tItems.forEach((el, i) => {
  const [w, h] = tunnelSizes[i];
  el.style.width = `${w * vw()}px`;
  el.style.height = `${h * vw()}px`;
  el.style.margin = `${(-h / 2) * vw()}px 0 0 ${(-w / 2) * vw()}px`;
  el.style.zIndex = String(1000 - i * 95);
});

/* ---------- member notes: the heading strip moves right with the scroll ---------- */
const notesHead = document.querySelector('.notes-head .mq-track');

/* ---------- page turns cream once the trigger passes the middle of the screen ---------- */
const cream = document.getElementById('trigger-cream');

const heroEl = document.getElementById('hero');
const pageTop = (el) => el.getBoundingClientRect().top + scrollY;

export const update = () => {
  const H = innerHeight;
  const f = vw();

  fades.forEach((el) => { el.style.setProperty('--fade', fadeOut(el, el.getBoundingClientRect()).toFixed(3)); });

  scrubs.forEach((s) => {
    const r = s.p.getBoundingClientRect();
    if (r.bottom < -200 || r.top > H + 200) return;
    s.words.forEach((w, i) => {
      const wr = w.getBoundingClientRect();
      const top = wr.top / f; // the fit was made in reference pixels
      const cx = (wr.left + wr.width / 2) / f;
      w.style.opacity = (0.15 + 0.85 * clamp01((s.S - top - s.k * cx - s.m * s.lines[i]) / s.R)).toFixed(3);
    });
  });

  pimgs.forEach(({ sec, frame, img }) => {
    const r = sec.getBoundingClientRect();
    if (r.bottom < -H || r.top > 2 * H) return;
    const s = 1 - 0.5 * clamp01(r.top / H);
    frame.style.transform = `scale(${s.toFixed(4)})`;
    frame.style.borderRadius = `${((r.width / 2) * (1 - s)).toFixed(2)}px`;
    const p = clamp01((H - r.top) / (2 * H));
    img.style.transform = `translateY(${(-0.15 * H + 0.3 * H * p).toFixed(2)}px)`;
  });

  drifts.forEach(({ box, par }) => {
    const r = box.getBoundingClientRect();
    if (r.bottom < -100 || r.top > H + 100) return;
    const p = clamp01((H - r.top) / (H + r.height));
    par.style.transform = `translateY(${(0.08 * r.height * (1 - 2 * p)).toFixed(2)}px)`;
  });

  radii.forEach((el) => {
    const r = el.getBoundingClientRect();
    el.style.borderRadius = `${(266.5 * f * clamp01((r.top - H / 2) / (H / 2))).toFixed(2)}px`;
  });

  if (phil) {
    const p = clamp01((H - phil.getBoundingClientRect().top) / 731);
    philBoxes[0].style.translate = `0 ${(100 * (1 - p)).toFixed(2)}px`;
    philBoxes[1].style.translate = `0 ${(200 * (1 - p)).toFixed(2)}px`;
  }

  if (tunnel) {
    const off = (scrollY - pageTop(tunnel)) / f;
    if (off > -1000 && off < 4800) {
      const [a, b, t] = frameAt(tunnelFrames, off);
      tItems.forEach((el, i) => {
        const [sa, sb, tx, ty, o] = a[1][i].map((v, j) => lerp(v, b[1][i][j], t));
        el.style.transform = `matrix(${sa}, ${sb}, ${-sb}, ${sa}, ${tx * f}, ${ty * f})`;
        el.style.opacity = String(Math.round(o * 1000) / 1000);
      });
      const [la, lb, lt] = frameAt(tunnelLines, off);
      const [, x, y, w, h] = la.map((v, j) => lerp(v, lb[j], lt));
      // title words drop in and later leave upwards, tilting 8deg per 115 px of travel
      const [ta, tb, tt] = frameAt(tunnelTitle, off);
      tWords.forEach((w, i) => {
        const ty = lerp(ta[1][i], tb[1][i], tt);
        w.style.transform = ty ? `translateY(${(ty * f).toFixed(2)}px) rotate(${((8 * ty) / 115).toFixed(3)}deg)` : "";
      });
      if (tLines) tLines.style.transform = `translate(${(x + w / 2) * f}px, ${(y + h / 2) * f}px) scale(${(w / 137).toFixed(4)}, ${(h / 194).toFixed(4)})`;
    }
  }

  if (notesHead) {
    const half = notesHead.scrollWidth / 2;
    if (half) notesHead.style.transform = `translateX(${(((0.2 * scrollY) % half) - half).toFixed(1)}px)`;
  }

  // hero dims and grows slightly as it leaves (measured: opacity -0.843 and scale +0.0316 per screen height);
  // the header logo switches on once the hero's bottom edge passes the middle of the screen
  if (heroEl) {
    const hr = heroEl.getBoundingClientRect();
    const q = clamp01(-hr.top / H);
    heroEl.style.opacity = (1 - 0.8433 * q).toFixed(3);
    heroEl.style.transform = q > 0 ? `scale(${(1 + 0.0316 * q).toFixed(5)})` : '';
    document.documentElement.classList.toggle('logo-on', hr.bottom < H / 2);
  }

  if (cream) document.documentElement.classList.toggle('cream', cream.getBoundingClientRect().top < H / 2);
};

/* ---------- reveals started once an element scrolls into view ---------- */
const io = new IntersectionObserver((entries) => entries.forEach((e) => {
  if (!e.isIntersecting) return;
  e.target.classList.add('in');
  io.unobserve(e.target);
}), { threshold: 0 });

let collected = false;
const collect = () => {
  fades = [...document.querySelectorAll('[data-fade]')];
  collectScrubs();
  pimgs = [...document.querySelectorAll('[data-pimg]')].map((sec) => ({ sec, frame: sec.querySelector('.pimg-frame'), img: sec.querySelector('.pimg-frame img') }));
  drifts = [...document.querySelectorAll('[data-drift]')].map((box) => ({ box, par: box.querySelector('.par') }));
  radii = [...document.querySelectorAll('[data-radius]')];
  tItems = [...document.querySelectorAll('#tunnel-items .t-item')];
  tWords = [...document.querySelectorAll('[data-words-scroll] .w')];
  document.querySelectorAll('[data-rise], [data-words], [data-show]').forEach((el) => io.observe(el));
  collected = true;
};

export const setup = () => {
  if (!collected) collect();
  measureLines();
  layoutTunnel();
  update();
};
