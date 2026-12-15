// Markup shared by both pages: header, scroll bar, preloader, and the drawn bougainvillea.
// Every drawing here is our own: the rosette mark, the ring of letters and the flowering branch.
import { tween, split, EASE, riseY, frameNow, wrapLetters } from './anim.js';

const petals = (cx, cy, r, ry) => [0, 45, 90, 135, 180, 225, 270, 315]
  .map((a) => `<ellipse cx="${cx}" cy="${cy - r}" rx="${ry * 0.49}" ry="${ry}" transform="rotate(${a} ${cx} ${cy})"/>`).join('');

export const markSVG = () => `<svg viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.4">
  <circle cx="24" cy="24" r="3.6"/>${petals(24, 24, 11.5, 6.6)}</g></svg>`;

const ringSVG = () => `<svg class="ring" viewBox="0 0 136 136" aria-hidden="true">
  <defs><path id="ring-path" d="M68 68 m-52 0 a52 52 0 1 1 104 0 a52 52 0 1 1 -104 0"/></defs>
  <text><textPath href="#ring-path" textLength="324" lengthAdjust="spacing">SOLENNE · RESIDENCE · ALTEA ·</textPath></text>
</svg>`;

const roll = (text) => `<span class="roll"><span>${text}</span><span aria-hidden="true">${text}</span></span>`;

export const chromeHTML = () => `
<header class="site-header">
  <a class="h-logo" href="./index.html" aria-label="Solenne Residence, home">
    <span class="symbol">${markSVG()}</span>
    ${ringSVG()}
  </a>
  <nav class="h-nav" aria-label="Main">
    <a class="big t-serif t-h6" href="./apartments.html" aria-label="Choose a residence"><span class="flip"><span class="line"><span class="sx">Choose</span></span><span class="line"><span class="sx">a residence</span></span></span><span class="flip is-2" aria-hidden="true"><span class="line"><span class="sx">Choose</span></span><span class="line"><span class="sx">a residence</span></span></span></a>
    <span class="gap"></span>
    <a class="small t-l2" href="#visit">${roll('Book a visit')}</a>
    <span class="gap4"></span>
    <a class="small t-l2" href="#contact">${roll('Contact')}</a>
  </nav>
  <button class="h-menu t-l2" type="button" aria-expanded="false" aria-controls="site-menu">
    <span class="h-menu-label"><span>Menu</span><span aria-hidden="true">Close</span></span>
    <span class="h-menu-ico" aria-hidden="true"><span class="ico-l"><i></i><i></i><i></i></span><span class="ico-l"><i></i><i></i><i></i></span></span>
  </button>
</header>
<div class="site-menu" id="site-menu" hidden>
  <span class="sm-bg"></span>
  <div class="sm-title">
    <p class="sm-script t-script">Main</p>
    <p class="sm-word t-serif t-h1"><span class="sx">Menu</span></p>
  </div>
  <nav class="sm-list" aria-label="Menu">
    <a class="sm-link t-serif t-h6" href="./index.html"><span class="sx">Home</span></a>
    <a class="sm-link t-serif t-h6" href="./apartments.html"><span class="sx">Choose a residence</span></a>
    <a class="sm-link t-serif t-h6" href="#visit"><span class="sx">Book a visit</span></a>
    <a class="sm-link t-serif t-h6" href="#contact"><span class="sx">Contact</span></a>
  </nav>
  <span class="sm-mark">${markSVG()}</span>
</div>
<div class="s-bar" aria-hidden="true">
  <span class="track"></span><span class="fill"></span>
  <span class="thumb"><span class="t-l1">00</span></span>
</div>
<div class="s-down t-l2" aria-hidden="true">
  <span class="word">Scroll</span>
  <svg viewBox="0 0 12 48"><path d="M6 0v46M1 41l5 6 5-6" fill="none" stroke="currentColor" stroke-width="1"/></svg>
</div>
<p class="study-note">Fictional brand · design study · photos CC0</p>`;

const corner = (cls) => `<svg class="fc ${cls}" viewBox="0 0 24 24" preserveAspectRatio="none"><line x1="0" y1="24" x2="24" y2="0" stroke="currentColor" vector-effect="non-scaling-stroke"/></svg>`;

export const preloaderHTML = () => `
<div class="preloader" aria-hidden="true">
  <div class="pl-bg">
    <div class="pl-watermark">Altea</div>
    <div class="pl-frame"><i class="fl t"></i><i class="fl b"></i><i class="fl l"></i><i class="fl r"></i>${corner('tl')}${corner('tr')}${corner('br')}${corner('bl')}</div>
  </div>
  <div class="pl-ctn">
    <div class="pl-logo">${markSVG()}</div>
    <div class="pl-center">
      <p class="pl-side l t-serif t-c1" data-split><span class="sx">Costa</span></p>
      <p class="pl-title t-serif t-h3" data-split><span class="split-line"><span class="sx">Solenne</span></span><span class="split-line"><span class="sx">Residence</span></span></p>
      <p class="pl-script t-script" data-split="x">Altea</p>
      <p class="pl-side r t-serif t-c1" data-split><span class="sx">Blanca</span></p>
    </div>
    <div class="pl-bottom">
      <div class="pl-progress"><i></i></div>
      <p class="t-l1">Solenne Residence<br>Built for the light.</p>
    </div>
  </div>
  <div class="pl-arches"><div class="pl-arch a2"></div><div class="pl-arch a1"></div></div>
</div>`;

/* ---------- bougainvillea: a branch of papery three-bract flowers, drawn from a seeded random ---------- */
const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const f1 = (n) => n.toFixed(1);

export const flowerSVG = (seed = 1) => {
  const r = rng(seed * 9973);
  const id = `fl${seed}`;
  const bract = 'M0 0 C -15 -7 -17 -31 0 -42 C 17 -31 15 -7 0 0 Z';
  // five pinks, each a bract lit at its tip and deeper at the base
  const tones = [[322, 82, 62], [316, 78, 55], [328, 86, 68], [310, 70, 48], [334, 80, 74]];
  const defs = tones.map(([h, sat, l], i) => `<radialGradient id="${id}g${i}" cx="50%" cy="20%" r="85%"><stop offset="0" stop-color="hsl(${h} ${sat}% ${l + 10}%)"/><stop offset="0.7" stop-color="hsl(${h} ${sat}% ${l}%)"/><stop offset="1" stop-color="hsl(${h} ${sat - 10}% ${l - 16}%)"/></radialGradient>`).join('');
  let back = '';
  let front = '';
  const flower = (x, y, s, dim) => {
    const tone = Math.floor(r() * tones.length);
    const rot = r() * 360;
    const g = [0, 120, 240].map((a) => `<g transform="rotate(${f1(a + (r() - 0.5) * 34)}) scale(${f1(0.85 + r() * 0.3)} 1)"><path d="${bract}" fill="url(#${id}g${tone})"/><path d="M0 -3 V-36" stroke="hsl(${tones[tone][0]} 50% ${tones[tone][2] - 18}%)" stroke-width="0.7" opacity="0.5"/></g>`).join('');
    return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(rot)}) scale(${f1(s)})"${dim ? ' opacity="0.82"' : ''}>${g}<circle r="2.6" fill="hsl(52 45% 90%)"/></g>`;
  };
  const leaf = (x, y) => {
    const a = r() * 360; const l = 10 + r() * 9;
    return `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(l * 0.42)}" ry="${f1(l)}" transform="rotate(${f1(a)} ${f1(x)} ${f1(y)})" fill="hsl(${f1(92 + r() * 30)} ${f1(28 + r() * 22)}% ${f1(18 + r() * 16)}%)"/>`;
  };
  // three sprays come in from the right edge and reach to the left, thinning towards their tips (the box is turned 30deg on the page)
  const sprays = [[[640, 110], [480, 180], [330, 250], [150, 320]], [[580, 20], [450, 90], [330, 150], [190, 210]], [[620, 200], [540, 250], [470, 300], [400, 330]]];
  let stems = '';
  for (const [p0, p1, p2, p3] of sprays) {
    stems += `<path d="M${p0} C${p1} ${p2} ${p3}" fill="none" stroke="hsl(25 22% 26%)" stroke-width="4" stroke-linecap="round"/>`;
    for (let i = 0; i <= 30; i++) {
      const t = i / 30; const m = 1 - t;
      const x = m * m * m * p0[0] + 3 * m * m * t * p1[0] + 3 * m * t * t * p2[0] + t * t * t * p3[0];
      const y = m * m * m * p0[1] + 3 * m * m * t * p1[1] + 3 * m * t * t * p2[1] + t * t * t * p3[1];
      const spread = 70 - 40 * t;
      for (let k = 0; k < 2; k++) back += leaf(x + (r() - 0.5) * spread * 1.4, y + (r() - 0.5) * spread);
      const n = 5 + Math.floor(r() * (6 - 3 * t));
      for (let k = 0; k < n; k++) {
        const fx = x + (r() - 0.5) * spread * 1.6;
        const fy = y + (r() - 0.35) * spread * 1.2;
        const s = (0.45 + r() * 0.4) * (1 - 0.3 * t);
        if (r() < 0.4) back += flower(fx, fy, s * 0.9, true); else front += flower(fx, fy, s, false);
      }
    }
  }
  // drawn on a 1000-unit canvas around the 800-unit box: the sprays reach past its edges
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 1000 1000" width="1000" height="1000"><defs>${defs}</defs>${stems}${back}${front}</svg>`;
};

// Each flower holds about seven thousand shapes. Kept as live SVG, every one of them was painted again on every
// frame it moved; drawn once into a picture, moving it costs the compositor almost nothing.
const flowerUrls = new Map();
export const flowerHTML = (seed = 1) => {
  if (!flowerUrls.has(seed)) flowerUrls.set(seed, URL.createObjectURL(new Blob([flowerSVG(seed)], { type: 'image/svg+xml' })));
  return `<span class="fl-rot"><img class="fl-img" src="${flowerUrls.get(seed)}" alt="" draggable="false"></span>`;
};

/* ---------- phone menu: a purple screen with the four ways on ---------- */
export const setupMenu = (lenis) => {
  const btn = document.querySelector('.h-menu'), panel = document.getElementById('site-menu');
  if (!btn || !panel) return;
  const root = document.documentElement;
  const bg = panel.querySelector('.sm-bg'), mark = panel.querySelector('.sm-mark');
  const script = split(panel.querySelector('.sm-script')), word = split(panel.querySelector('.sm-word'));
  const rises = [...panel.querySelectorAll('.sm-link'), mark];
  const icons = [...btn.querySelectorAll('.ico-l')];
  const turn = [180, 180];
  let open = false, run = 0;
  // k = 1 is the letter before it comes in, 0 upright, -1 after it has left: script letters tip over their
  // foot and slide a tenth of the screen along the slant, title letters spin on their upright and drop half their height
  const scriptAt = (c, k) => { c.style.transform = `translateX(${k * innerWidth * 0.1}px) rotateX(${90 * k}deg)`; c.style.opacity = String(1 - Math.abs(k)); };
  const wordAt = (c, k) => { c.style.transform = `translateY(${(k * c.offsetHeight) / 2}px) rotateY(${90 * k}deg)`; c.style.opacity = String(1 - Math.abs(k)); };
  const riseAt = (el, p) => { el.style.transform = `translateY(${(1 - p) * riseY()}px)`; el.style.opacity = String(p); };
  const spin = (id, clock, to) => icons.forEach((ic, i) => {
    const from = turn[i];
    tween({ clock, dur: 800, ease: EASE.wipe, update: (p) => { if (id !== run) return; turn[i] = from + (to[i] - from) * p; ic.style.transform = `rotate(${turn[i]}deg)`; } });
  });
  // times are the reference's, measured with its timeline slowed tenfold
  const set = (v) => {
    if (v === open) return;
    open = v;
    const id = ++run, clock = frameNow();
    const live = (f) => (p) => { if (id === run) f(p); };
    btn.setAttribute('aria-expanded', String(v));
    root.classList.toggle('menu-open', v);
    if (v) {
      panel.hidden = false;
      lenis.stop();
      bg.style.opacity = '0';
      script.forEach((c) => scriptAt(c, 1));
      word.forEach((c) => wordAt(c, 1));
      rises.forEach((el) => riseAt(el, 0));
      tween({ clock, dur: 800, ease: EASE.out3, update: live((p) => { bg.style.opacity = String(p); }) });
      script.forEach((c, i) => tween({ clock, at: 300 + i * 100, dur: 1430, ease: EASE.out4, update: live((p) => scriptAt(c, 1 - p)) }));
      word.forEach((c, i) => tween({ clock, at: 300 + i * 50, dur: 1430, ease: EASE.out4, update: live((p) => wordAt(c, 1 - p)) }));
      rises.forEach((el, i) => tween({ clock, at: 300 + i * 100, dur: 1430, ease: EASE.out4, update: live((p) => riseAt(el, p)) }));
      spin(id, clock, [-45, 45]);
    } else {
      lenis.start();
      const fade = (el) => (p) => { el.style.opacity = String(1 - p); };
      tween({ clock, dur: 800, ease: EASE.close, update: live(fade(bg)) })
        .then(() => { if (id === run) panel.hidden = true; });
      script.forEach((c, i) => tween({ clock, at: i * 50, dur: 400, ease: EASE.close, update: live((p) => scriptAt(c, -p)) }));
      word.forEach((c, i) => tween({ clock, at: i * 20, dur: 400, ease: EASE.close, update: live((p) => wordAt(c, -p)) }));
      rises.slice(0, -1).forEach((el, i) => tween({ clock, at: i * 50, dur: 400, ease: EASE.close, update: live(fade(el)) }));
      tween({ clock, at: 200, dur: 400, ease: EASE.close, update: live(fade(mark)) });
      spin(id, clock, [180, 180]);
    }
  };
  btn.addEventListener('click', () => set(!open));
  // a link closes the menu first; the modal and the page swap take it from there
  panel.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) { set(false); btn.focus(); } });
  addEventListener('resize', () => { if (open && innerWidth > 991) set(false); });
};

// The header's big link turns its letters away edge-on one after another, 25 ms apart, and a second copy turns
// in behind them 0.2 s later (the timing lives in site.css; each letter only needs its place in the label, --i).
export const setupFlip = () => document.querySelectorAll('.h-nav .big .flip').forEach((copy) => {
  wrapLetters(copy, 'fl').forEach((c, i) => c.style.setProperty('--i', String(i)));
});
