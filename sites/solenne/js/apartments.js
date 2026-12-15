// Apartments page: twenty-five homes drawn from a small dataset, filtered by typology and bedrooms, and sorted.
import { planSVG } from './plans.js';
import { tween, EASE } from './anim.js';
// pictures used only from script are imported, so the build keeps them and gives them their final names
import imgHouse from '../img/photos/e-ext-2.jpg';
import imgDoor from '../img/photos/e-ext-1.jpg';
import imgSea from '../img/photos/e-aerial.jpg';

const TYPES = ['Garden + lower level', 'Ground floor', 'Penthouse duplex'];
const BLOCKS = ['A1', 'A2', 'B1', 'B2', 'C1'];

// every home is derived from its number, so the list is stable between visits
const HOMES = Array.from({ length: 25 }, (_, i) => {
  const no = i + 1;
  const block = BLOCKS[i % 5];
  const t = [0, 1, 2, 1, 0][(i + Math.floor(i / 5)) % 5];
  const floor = t === 2 ? 1 : 0;
  const beds = t === 1 ? 2 : 3;
  const base = [176, 104, 148][t];
  const area = base + ((no * 7) % [23, 23, 19][t]);
  const extra = t === 0 ? { m: 24 + ((no * 5) % 18), kind: 'Garden' } : t === 1 ? { m: 18 + ((no * 3) % 14), kind: 'Terrace' } : { m: 46 + ((no * 4) % 20), kind: 'Roof terrace' };
  const plan = t * 2 + (no % 2);
  return { no, block, type: TYPES[t], t, floor, beds, area, extra, plan, done: no % 3 === 0 ? '2Q 2027' : '4Q 2026' };
});

const PERKS = [
  ['Small by design', 'A gated village of twenty-five homes on the Costa Blanca, kept small so neighbours still know each other by name.', imgHouse, 'A white house with blue shutters'],
  ['Built to last', 'Thick stone walls, deep shade and air that moves through every room keep the homes cool through the long summers.', imgDoor, 'A white house with a shaded doorway'],
  ['Close to the sea', 'Five minutes to the old town of Altea and fifteen to the long beaches of Calpe and Benidorm.', imgSea, 'The sea seen from above'],
];
const PERK_AT = [5, 9, 17];

const pad = (v) => String(v).padStart(3, '0');
const cardHTML = (h) => `<a class="ap-card" href="#visit" data-no="${h.no}">
  <span class="ap-shadow" aria-hidden="true"></span>
  <span class="ap-c">
    <span class="ap-t">
      <span class="t-l2 ap-type">${h.type}</span>
      <span class="t-l2 reg">Completion: ${h.done}</span>
    </span>
    <span class="ap-img">${planSVG(h.plan)}</span>
    <span class="ap-data t-l2 reg"><span>№ ${pad(h.no)}</span><i></i><span>Block ${h.block}</span><i></i><span>${h.floor} floor</span></span>
    <span class="ap-info t-serif t-h5"><span class="sx">${h.beds} bed</span><span class="sx sl">/</span><span class="sx">${h.area} m²</span></span>
    <span class="ap-add t-l1">+ ${h.extra.m} m² ${h.extra.kind}</span>
  </span>
</a>`;
const perkHTML = ([t, d, img, alt]) => `<div class="ap-perk">
  <div class="ap-perk-bg"><img src="${img}" alt="${alt}" loading="lazy"><i></i></div>
  <div class="ap-perk-in"><h3 class="t-serif t-h5"><span class="sxb">${t}</span></h3><p class="t-p1">${d}</p></div>
</div>`;

const SORTS = [['Number', (a, b) => a.no - b.no], ['Area: small first', (a, b) => a.area - b.area], ['Area: large first', (a, b) => b.area - a.area]];
const chevron = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5"></path></svg>';
// the chosen value rolls like the reference's nav labels when the pointer is on it
const valHTML = (t) => `<span class="roll"><span>${t}</span><span aria-hidden="true">${t}</span></span>`;
const selectHTML = (key, label, options) => `<div class="sel" data-key="${key}">
  <button class="sel-btn" type="button" aria-haspopup="listbox" aria-expanded="false"><span class="t-l2 reg">${label}</span><span class="t-l2 sel-val">${valHTML(options[0])}</span>${chevron}</button>
  <ul class="sel-drop" role="listbox">${options.map((o, i) => `<li class="t-l1${i === 0 ? ' is-active' : ''}" role="option" data-i="${i}" aria-selected="${i === 0}">${o}</li>`).join('')}</ul>
</div>`;

export const initApartments = (main) => {
  const list = main.querySelector('.ap-list');
  if (!list) return () => {};
  const count = main.querySelector('.apts-title .count .sx');
  const bar = main.querySelector('.ap-filter');
  const state = { type: 0, beds: 0, sort: 0 };
  bar.innerHTML = [
    selectHTML('type', 'Typology', ['All', ...TYPES]),
    selectHTML('beds', 'Bedrooms', ['All', '2', '3']),
    selectHTML('sort', 'Sort by', SORTS.map(([n]) => n)),
  ].map((s) => `<div class="ap-f-item">${s}</div>`).join('') + '<button class="ap-reset t-l2 is-disabled" type="button" disabled><span class="roll"><span>Reset</span><span aria-hidden="true">Reset</span></span></button>';

  const render = () => {
    const homes = HOMES
      .filter((h) => (state.type === 0 || h.t === state.type - 1) && (state.beds === 0 || h.beds === [0, 2, 3][state.beds]))
      .sort(SORTS[state.sort][1]);
    const cells = homes.map(cardHTML);
    // the three picture cards keep their places in the grid while there are homes around them
    PERK_AT.forEach((at, i) => { if (at <= cells.length) cells.splice(at, 0, perkHTML(PERKS[i])); });
    list.innerHTML = cells.join('');
    if (count) count.textContent = String(homes.length);
  };
  const swap = () => {
    // reset only wakes up once something is chosen, as on the reference
    const reset = bar.querySelector('.ap-reset');
    const any = Boolean(state.type || state.beds || state.sort);
    reset.classList.toggle('is-disabled', !any);
    reset.disabled = !any;
    // the list fades down and comes back with the new order
    const clock = performance.now();
    tween({ clock, at: 0, dur: 250, ease: EASE.in2, update: (p) => { list.style.opacity = String(1 - p); list.style.transform = `translateY(${16 * p}px)`; } })
      .then(() => {
        render();
        return tween({ clock: performance.now(), at: 0, dur: 600, ease: EASE.out2, update: (p) => { list.style.opacity = String(p); list.style.transform = `translateY(${16 * (1 - p)}px)`; } });
      })
      .then(() => { list.style.transform = ''; list.style.opacity = ''; });
  };

  const sels = [...bar.querySelectorAll('.sel')];
  const close = (except) => sels.forEach((s) => { if (s !== except) { s.classList.remove('is-open'); s.querySelector('.sel-btn').setAttribute('aria-expanded', 'false'); } });
  sels.forEach((s) => {
    const btn = s.querySelector('.sel-btn');
    btn.addEventListener('click', () => {
      const open = !s.classList.contains('is-open');
      close(s);
      s.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', String(open));
    });
    s.querySelectorAll('li').forEach((li) => li.addEventListener('click', () => {
      const i = Number(li.dataset.i);
      s.querySelectorAll('li').forEach((o) => { o.classList.toggle('is-active', o === li); o.setAttribute('aria-selected', String(o === li)); });
      s.querySelector('.sel-val').innerHTML = valHTML(li.textContent);
      close();
      if (state[s.dataset.key] !== i) { state[s.dataset.key] = i; swap(); }
    }));
  });
  bar.querySelector('.ap-reset').addEventListener('click', () => {
    sels.forEach((s) => { const first = s.querySelector('li'); s.querySelectorAll('li').forEach((o) => { o.classList.toggle('is-active', o === first); o.setAttribute('aria-selected', String(o === first)); }); s.querySelector('.sel-val').innerHTML = valHTML(first.textContent); });
    close();
    if (state.type || state.beds || state.sort) { state.type = 0; state.beds = 0; state.sort = 0; swap(); }
  });
  const outside = (e) => { if (!e.target.closest('.sel')) close(); };
  const esc = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('click', outside);
  addEventListener('keydown', esc);
  render();
  return () => { document.removeEventListener('click', outside); removeEventListener('keydown', esc); };
};
