// "Book a visit" panel shared by both pages. The form is a study: it never sends anything.
import { tween, bezier, EASE } from './anim.js';
import { markSVG } from './chrome.js';

// measured on the reference with its timeline slowed tenfold: every part of the pose and the backdrop follow one
// progress, opening over 1.2s and closing over 0.8s
const OPEN = bezier(0.25, 1, 0.5, 1);
const CLOSE = bezier(0.5, 0, 0.75, 0);

const ring = () => `<svg class="ring" viewBox="0 0 136 136" aria-hidden="true">
  <defs><path id="ring-path-m" d="M68 68 m-52 0 a52 52 0 1 1 104 0 a52 52 0 1 1 -104 0"/></defs>
  <text><textPath href="#ring-path-m" textLength="324" lengthAdjust="spacing">SOLENNE · RESIDENCE · ALTEA ·</textPath></text>
</svg>`;

const field = (name, label, type = 'text') => `<label class="fld t-l1"><span>${label}:</span><input name="${name}" type="${type}" autocomplete="off"></label>`;

export const modalHTML = () => `
<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" hidden>
  <div class="modal-bg"></div>
  <div class="modal-p">
    <button class="modal-x" type="button" aria-label="Close"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"></path></svg></button>
    <form class="modal-f" novalidate>
      <div class="modal-l">
        <p class="modal-a t-script" id="modal-title">Book a visit</p>
        <p class="modal-desc t-l1">Leave your details and we will get back to you within a day.</p>
      </div>
      <div class="modal-c">
        <i class="line"></i>
        <span class="modal-logo"><span class="symbol">${markSVG()}</span>${ring()}</span>
        <i class="line"></i>
      </div>
      <div class="modal-r">
        <div class="fields">
          ${field('name', 'Name')}
          ${field('email', 'Email', 'email')}
          ${field('phone', 'Phone', 'tel')}
          <label class="fld t-l1 msg"><span>Message:</span><textarea name="message" rows="4"></textarea></label>
        </div>
        <div class="modal-send">
          <p class="t-p1">This is a design study: the form sends nothing.</p>
          <button class="btn-pill t-l1" type="submit"><span class="roll"><span>Submit</span><span aria-hidden="true">Submit</span></span></button>
        </div>
      </div>
    </form>
    <div class="modal-done" hidden>
      <p class="t-l1">Nothing was sent</p>
      <p class="modal-a t-script">Thank you</p>
      <p class="t-p1">This page is a portfolio study of a fictional residence, so your message stayed in your browser.</p>
    </div>
  </div>
</div>`;

export const setupModal = (lenis) => {
  const modal = document.querySelector('.modal');
  const bg = modal.querySelector('.modal-bg'), panel = modal.querySelector('.modal-p');
  const form = modal.querySelector('.modal-f'), done = modal.querySelector('.modal-done');
  let open = false, busy = false, back = null;
  const pose = (y, rz, rx, s) => { panel.style.transform = `perspective(1000px) translate3d(0, ${y}px, 0) rotate(${rz}deg) rotateX(${rx}deg) scale(${s})`; };
  const show = () => {
    if (open || busy) return;
    open = true; busy = true; back = document.activeElement;
    form.hidden = false; done.hidden = true; form.reset();
    modal.hidden = false;
    lenis.stop();
    const clock = performance.now();
    // the panel grows from nothing one panel-height up, turned 25deg and tipped flat away, while the backdrop fades in
    const h = panel.offsetHeight;
    const step = (q) => { pose(-h * (1 - q), -25 * (1 - q), -90 * (1 - q), q); bg.style.opacity = String(q); };
    step(0);
    tween({ clock, at: 0, dur: 1200, ease: OPEN, update: step })
      .then(() => { panel.style.transform = ''; busy = false; modal.querySelector('input').focus({ preventScroll: true }); });
  };
  const hide = () => {
    if (!open || busy) return;
    busy = true;
    const clock = performance.now();
    // and falls two panel-heights, turning 25deg and tipping forward flat, while the backdrop fades out
    const h = panel.offsetHeight;
    tween({ clock, at: 0, dur: 800, ease: CLOSE, update: (q) => { pose(2 * h * q, 25 * q, 90 * q, 1); bg.style.opacity = String(1 - q); } })
      .then(() => {
        modal.hidden = true; panel.style.transform = ''; bg.style.opacity = '';
        open = false; busy = false;
        lenis.start();
        if (back && back.focus) back.focus({ preventScroll: true });
      });
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    form.hidden = true; done.hidden = false;
  });
  modal.querySelector('.modal-x').addEventListener('click', hide);
  bg.addEventListener('click', hide);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
  // any link to #visit or #book opens the panel; #contact scrolls to the footer
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href="#visit"], a[href="#book"], a[href="#contact"]');
    if (!a) return;
    e.preventDefault();
    if (a.getAttribute('href') === '#contact') {
      const foot = document.querySelector('main.page .foot');
      if (foot) lenis.scrollTo(foot, { duration: 2, easing: EASE.inOut });
      return;
    }
    show();
  });
};
