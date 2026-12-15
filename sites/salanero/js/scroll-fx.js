// Sala Nero home: scroll-linked motion. Every rule below was measured on the reference at 1440 x 900 by stepping the
// scroll and reading computed styles; lengths are reference pixels, scaled with the viewport where the layout scales.
import { sizes as tunnelSizes, frames as tunnelFrames, lines as tunnelLines, title as tunnelTitle, veil as tunnelVeil, phone as tunnelPhone } from './tunnel-data.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
// blocks start to dim once their top passes under the header (110 px tall on desktop, 54 on phones)
const header = () => (innerWidth < 810 ? 54 : 110);
const vw = () => innerWidth / 1440;
const isPhone = () => innerWidth < 810;

/* ---------- block fade: opacity 1 -> 0.6 while the block's own height passes under the header ---------- */
// element lists are collected in setup(), after home.js has built the cards and split the words
let fades = [];
let scrubs = [];
let pimgs = [];
let drifts = [];
let radii = [];
let tItems = [];
let tWords = [];
const fadeOut = (el, r) => 1 - 0.4 * clamp01((header() - r.top) / r.height);

/* ---------- word scrub: a diagonal sweep, each word lit from 0.15 to 1 ----------
   a paragraph starts once its top is at S screens (0.85) and the sweep lasts T = its own height + C screens of scroll;
   a word at (u, v), both 0..1 inside the paragraph, waits 0.3 * T * (u + v) and then takes 0.4 * T to light up.
   Checked against the reference at 1440 x 900, 1440 x 700, 1024 x 900 and 390 x 844 (rms < 0.003). */
const collectScrubs = () => {
  scrubs = [...document.querySelectorAll('[data-scrub]')].map((p) => {
    const [S, C] = p.dataset.scrub.split(',').map(Number);
    return { p, S, C, box: p.closest('.box'), words: [...p.querySelectorAll('.w')], at: [], h: 1 };
  });
};
const measureWords = () => scrubs.forEach((s) => {
  const pr = s.p.getBoundingClientRect();
  const cs = getComputedStyle(s.p);
  const padL = parseFloat(cs.paddingLeft);
  const width = pr.width - padL - parseFloat(cs.paddingRight);
  // right-aligned lines were measured with their trailing space, which shifts every word left by its width
  const hang = cs.textAlign === 'right' ? parseFloat(cs.fontSize) * -0.25 : 0;
  s.h = pr.height;
  s.at = s.words.map((w) => {
    const r = w.getBoundingClientRect();
    return (r.left + r.width / 2 - pr.left - padL + hang) / width + (r.top + r.height / 2 - pr.top) / pr.height;
  });
});

/* ---------- parallax photo: grows from half size while it scrolls in, photo drifts inside ---------- */
/* photos that drift by 8 % of their height as they cross the screen: [data-drift]
   corners that round off while the photo is in the lower half of the screen: [data-radius] */

/* ---------- philosophy: the second and third boxes trail by 100 and 200 px ---------- */
const phil = document.querySelector('.phil');
const shifts = new Map();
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
/* the reference keeps one timeline per layout: the tunnel is 5 screens tall on desktop and 4.5 on phones,
   keyframes follow the scroll progress, sideways moves follow the screen width and vertical moves its height
   (checked at 1440 x 900, 1440 x 700, 390 x 844 and 375 x 667) */
const tunnelSet = () => (isPhone()
  ? { sizes: tunnelPhone.sizes, frames: tunnelPhone.frames, title: tunnelPhone.title, W: 390, H: 844, span: 3798 }
  : { sizes: tunnelSizes, frames: tunnelFrames, title: tunnelTitle, W: 1440, H: 900, span: 4500 });
let tSet = tunnelSet();
let titleSize = 100; // font size of the tunnel title in px; its words travel 1.15 em
const layoutTunnel = () => {
  tSet = tunnelSet();
  const k = innerWidth / tSet.W;
  tItems.forEach((el, i) => {
    const [w, h] = tSet.sizes[i];
    el.style.width = `${w * k}px`;
    el.style.height = `${h * k}px`;
    el.style.margin = `${(-h / 2) * k}px 0 0 ${(-w / 2) * k}px`;
    el.style.zIndex = String(1000 - i * 95);
  });
  if (tWords[0]) titleSize = parseFloat(getComputedStyle(tWords[0]).fontSize) || 100;
};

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

  if (phil) {
    const p = isPhone() ? 1 : clamp01((H - phil.getBoundingClientRect().top) / phil.offsetHeight);
    philBoxes.forEach((box, i) => {
      const y = 100 * (i + 1) * (1 - p);
      shifts.set(box, y);
      box.style.translate = `0 ${y.toFixed(2)}px`;
    });
  }

  scrubs.forEach((s) => {
    // the trailing boxes are timed by where they will end up, not by where they are drawn
    const top = s.p.getBoundingClientRect().top - (shifts.get(s.box) || 0);
    if (top + s.h < -H || top > 2 * H) return;
    const T = s.h + s.C * H;
    s.words.forEach((w, i) => { w.style.opacity = (0.15 + 0.85 * clamp01((s.S * H - top - 0.3 * T * s.at[i]) / (0.4 * T))).toFixed(3); });
  });

  pimgs.forEach(({ sec, frame, img }) => {
    const r = sec.getBoundingClientRect();
    if (r.bottom < -H || r.top > 2 * H) return;
    // desktop: grows from half size with round corners over one screen; phone: from 0.9 over its own 300 px, square
    const s = isPhone() ? 1 - 0.1 * (1 - clamp01((H - r.top) / r.height)) : 1 - 0.5 * clamp01(r.top / H);
    frame.style.transform = `scale(${s.toFixed(4)})`;
    frame.style.borderRadius = isPhone() ? '' : `${((r.width / 2) * (1 - s)).toFixed(2)}px`;
    // the photo, 130 % of the frame, slides from -15 % to +15 % while the frame crosses the screen
    const p = clamp01((H - r.top) / (H + r.height));
    img.style.transform = `translateY(${(-0.15 * r.height + 0.3 * r.height * p).toFixed(2)}px)`;
  });

  // cards drift up, the host and location photos drift down (data-drift="-1"), both 8 % of the frame height
  drifts.forEach(({ box, par, dir }) => {
    const r = box.getBoundingClientRect();
    if (r.bottom < -100 || r.top > H + 100) return;
    const p = clamp01((H - r.top) / (H + r.height));
    par.style.transform = `translateY(${(dir * 0.08 * r.height * (1 - 2 * p)).toFixed(2)}px)`;
  });

  radii.forEach((el) => {
    // phones: only the suite gallery rounds, from 0.2 of the short side to 0 while the photo comes in;
    // wider screens: from 0.4 of the short side to 0 over the lower half of the screen
    if (isPhone() && el.dataset.radius !== 'all') { el.style.borderRadius = ''; return; }
    const r = el.getBoundingClientRect();
    const short = Math.min(r.width, r.height);
    const radius = isPhone() ? 0.2 * short * clamp01((r.bottom - H) / r.height) : 0.4 * short * clamp01((r.top - H / 2) / (H / 2));
    el.style.borderRadius = `${radius.toFixed(2)}px`;
  });

  if (tunnel) {
    const kx = innerWidth / tSet.W;
    const ky = H / tSet.H;
    const off = (scrollY - pageTop(tunnel)) / ky;
    if (off > -1000 && off < tSet.span + 300) {
      const [a, b, t] = frameAt(tSet.frames, off);
      tItems.forEach((el, i) => {
        const [sa, sb, tx, ty, o] = a[1][i].map((v, j) => lerp(v, b[1][i][j], t));
        el.style.transform = `matrix(${sa}, ${sb}, ${-sb}, ${sa}, ${tx * kx}, ${ty * ky})`;
        el.style.opacity = String(Math.round(o * 1000) / 1000);
      });
      // title words drop in and later leave upwards, tilting 8deg per 1.15 em of travel
      const [ta, tb, tt] = frameAt(tSet.title, off);
      tWords.forEach((w, i) => {
        const ty = lerp(ta[1][i], tb[1][i], tt);
        w.style.transform = ty ? `translateY(${((ty / 100) * titleSize).toFixed(2)}px) rotate(${((8 * ty) / 115).toFixed(3)}deg)` : '';
      });
      // our own arch drawing follows the measured track of the line art, centred on the screen;
      // phones run the same track half a screen earlier and at 1/575 of the width per unit
      const lineOff = ((scrollY - pageTop(tunnel)) / H + (isPhone() ? 0.5 : 0)) * 900;
      const [la, lb, lt] = frameAt(tunnelLines, lineOff);
      const [, x, y, w, h] = la.map((v, j) => lerp(v, lb[j], lt));
      const s = isPhone() ? innerWidth / 575 : f;
      // sized instead of scaled, so the strokes stay one pixel wide
      if (tLines) {
        const [va, vb, vt] = frameAt(tunnelVeil, lineOff);
        tLines.style.opacity = lerp(va[1], vb[1], vt).toFixed(3);
        tLines.style.width = `${(w * s).toFixed(1)}px`;
        tLines.style.height = `${(h * s).toFixed(1)}px`;
        tLines.style.transform = `translate(${(innerWidth / 2 + (x - 720) * s).toFixed(1)}px, ${(H / 2 + (y - 450) * s).toFixed(1)}px)`;
      }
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
  drifts = [...document.querySelectorAll('[data-drift]')].map((box) => ({ box, par: box.querySelector('.par'), dir: box.dataset.drift === '-1' ? -1 : 1 }));
  radii = [...document.querySelectorAll('[data-radius]')];
  tItems = [...document.querySelectorAll('#tunnel-items .t-item')];
  tWords = [...document.querySelectorAll('[data-words-scroll] .w')];
  document.querySelectorAll('[data-rise], [data-words], [data-show]').forEach((el) => io.observe(el));
  collected = true;
};

export const setup = () => {
  if (!collected) collect();
  measureWords();
  layoutTunnel();
  update();
};
