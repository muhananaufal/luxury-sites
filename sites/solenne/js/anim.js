// Shared motion helpers: cubic-bezier easing, a promise tween, and split letters that turn into place.

/* ---------- easing and tweening ---------- */
export const bezier = (x1, y1, x2, y2) => {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (t) => ((ax * t + bx) * t + cx) * t;
  const sy = (t) => ((ay * t + by) * t + cy) * t;
  const dx = (t) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) { const e = sx(t) - x; const d = dx(t); if (Math.abs(e) < 1e-6 || Math.abs(d) < 1e-6) break; t -= e / d; }
    let lo = 0, hi = 1;
    if (Math.abs(sx(t) - x) > 1e-5) { t = x; for (let i = 0; i < 30; i++) { if (sx(t) < x) lo = t; else hi = t; t = (lo + hi) / 2; } }
    return sy(t);
  };
};
export const EASE = {
  char: bezier(0.26, 1.08, 0.7, 0.96),
  rise: bezier(0.22, 0.22, 0.14, 1.04),
  in2: bezier(0.55, 0.085, 0.68, 0.53),
  in3: bezier(0.55, 0.055, 0.675, 0.19),
  pageIn: bezier(0.72, 0.54, 0.04, 0.86),
  out2: bezier(0.25, 0.46, 0.45, 0.94),
  inOut: bezier(0.45, 0, 0.55, 1),
  archA: bezier(0.75, 0.1, 0.3, 0.9),
  archB: bezier(0.45, 0.3, 0, 0.9),
  zoom: bezier(0.45, 0, 0.15, 1),
  quartIn: (x) => x * x * x * x,
  wipe: bezier(0.76, 0, 0.24, 1),
  // the reference's phone menu: power3/power4 outs and its close curve
  out3: (x) => 1 - (1 - x) ** 4,
  out4: (x) => 1 - (1 - x) ** 5,
  close: bezier(0.5, 0, 0.75, 0),
};
// the time of the frame now on screen: like the reference's timeline, a tween started from it is not a frame late
export const frameNow = () => document.timeline?.currentTime ?? performance.now();
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// runs update(p) every frame from `at` (ms on the given clock) for `dur` ms; resolves when done
export const tween = ({ at = 0, dur, ease = EASE.out2, update, clock = performance.now() }) => new Promise((resolve) => {
  const start = clock + at;
  const step = (now) => {
    const t = (now - start) / dur;
    if (t < 0) { requestAnimationFrame(step); return; }
    update(ease(Math.min(1, t)));
    if (t < 1) requestAnimationFrame(step); else resolve();
  };
  if (reduced) { update(1); resolve(); return; }
  requestAnimationFrame(step);
});
export const wait = (ms) => new Promise((r) => setTimeout(r, reduced ? 0 : ms));
// at phone and portrait tablet widths the whole layout is drawn on a 416-unit grid instead of 1600
export const MOBILE_MAX = 991;
export const isMob = () => innerWidth <= MOBILE_MAX;
export const u = () => innerWidth / (isMob() ? 416 : 1600);
// the reference lifts revealed blocks by 3.333rem: its root is 1vw on desktop (48px at 1440) and 48u on phones
export const riseY = () => (isMob() ? 48 : 160 / 3) * u();

/* ---------- split letters ---------- */
export const split = (el) => {
  if (el.dataset.splitDone) return [...el.querySelectorAll('.split-char')];
  const walk = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 3) {
        // letters are kept together in words, so a title that wraps on a narrow screen breaks only at spaces
        const frag = document.createDocumentFragment();
        let word = null;
        for (const ch of child.textContent) {
          if (/\s/.test(ch)) { word = null; frag.append(document.createTextNode(ch)); continue; }
          if (!word) { word = document.createElement('span'); word.className = 'split-word'; frag.append(word); }
          const s = document.createElement('span');
          s.className = 'split-char';
          s.textContent = ch;
          word.append(s);
        }
        child.replaceWith(frag);
      } else if (child.nodeType === 1) walk(child);
    }
  };
  el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
  walk(el);
  el.dataset.splitDone = '1';
  return [...el.querySelectorAll('.split-char')];
};
// the letters of each line, so every line can run its own stagger
export const linesOf = (el) => {
  const lines = el.querySelectorAll('.split-line');
  return lines.length ? [...lines].map((l) => [...l.querySelectorAll('.split-char')]) : [[...el.querySelectorAll('.split-char')]];
};
export const halfLine = (el) => parseFloat(getComputedStyle(el).lineHeight) / 2;

// a letter turned edge-on (and dropped half a line) becomes upright; script letters tip over the top instead
export const charState = (c, p, mode, drop, sign = 1) => {
  const a = (1 - p) * 90 * sign;
  c.style.transform = mode === 'x' ? `rotateX(${a}deg)` : `translateY(${(1 - p) * drop}px) rotateY(${a}deg)`;
  c.style.opacity = String(p);
};
export const hideChars = (el) => {
  const mode = el.dataset.split;
  const drop = halfLine(el);
  for (const c of split(el)) charState(c, 0, mode, drop, mode === 'x' ? Number(el.dataset.splitSign || 1) : 1);
};
export const charsIn = (el, { at, stagger, lineGap = 0, dur = 1000, clock }) => {
  const mode = el.dataset.split;
  const drop = mode === 'x' ? 0 : halfLine(el);
  const sign = mode === 'x' ? Number(el.dataset.splitSign || 1) : 1;
  const jobs = [];
  linesOf(el).forEach((line, li) => line.forEach((c, i) => {
    charState(c, 0, mode, drop, sign);
    jobs.push(tween({ at: at + li * lineGap + i * stagger, dur, ease: EASE.char, clock, update: (p) => charState(c, p, mode, drop, sign) })
      .then(() => { c.style.transform = ''; c.style.opacity = ''; }));
  }));
  return Promise.all(jobs);
};

// letters turn away edge-on and lift half a line while they fade (the reverse of charsIn)
export const charsOut = (el, { at = 0, stagger = 25, dur = 330, ease = EASE.in3, clock }) => {
  const drop = halfLine(el);
  const chars = linesOf(el).flat();
  return Promise.all(chars.map((c, i) => tween({ at: at + i * stagger, dur, ease, clock, update: (p) => {
    c.style.transform = `translateY(${-p * drop}px) rotateY(${-90 * p}deg)`;
    c.style.opacity = String(1 - p);
  } })));
};

/* ---------- hover letters ---------- */
// wraps every letter of el in its own span (spaces stay text, so a label still breaks only between words)
export const wrapLetters = (el, cls) => {
  const out = [];
  const walk = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 1) { walk(child); continue; }
      if (child.nodeType !== 3) continue;
      const frag = document.createDocumentFragment();
      let word = null;
      for (const ch of child.textContent) {
        if (/\s/.test(ch)) { word = null; frag.append(document.createTextNode(ch)); continue; }
        if (!word) { word = document.createElement('span'); word.className = `${cls}-w`; frag.append(word); }
        const s = document.createElement('span');
        s.className = cls;
        s.textContent = ch;
        word.append(s);
        out.push(s);
      }
      child.replaceWith(frag);
    }
  };
  walk(el);
  return out;
};
// Buttons and footer lines roll letter by letter, as the reference does: every line starts together, and its
// letters follow one another so that the longest line takes 0.2 s from first letter to last.
const ROLL_SPREAD = 200;
export const rollLetters = (scope) => scope.querySelectorAll('.btn-pill .roll, .btn-circle-label .roll, .roll[data-letters]').forEach((r) => {
  if (r.classList.contains('by-letter')) return;
  const [a, b] = r.children;
  const la = wrapLetters(a, 'rl'), lb = wrapLetters(b, 'rl');
  r.classList.add('by-letter');
  // lines are only known once laid out, so the delays are worked out again whenever the pointer arrives
  const lay = () => {
    const lines = new Map();
    la.forEach((c) => { const k = c.offsetTop; if (!lines.has(k)) lines.set(k, []); lines.get(k).push(c); });
    const longest = Math.max(1, ...[...lines.values()].map((l) => l.length));
    const each = longest > 1 ? ROLL_SPREAD / (longest - 1) : 0;
    let n = 0;
    for (const line of lines.values()) line.forEach((c, i) => { const d = `${(i * each).toFixed(1)}ms`; c.style.setProperty('--d', d); lb[n++].style.setProperty('--d', d); });
  };
  lay();
  (r.closest('a, button') || r).addEventListener('pointerenter', lay);
});
