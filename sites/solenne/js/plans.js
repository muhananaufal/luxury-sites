// Floor plans drawn for this study: six layouts, each one or two levels, rendered as small architectural drawings.
// A room is [x, y, w, h, label, kind, door] in plan units; kinds pick the floor finish, door picks the wall with the opening.

const FILL = { live: '#d6d5ce', bed: '#ece8df', wet: '#e3e5e4', hall: '#dedcd5', store: '#e6e3dc', terrace: '#e4cdb4', garden: '#cdcdc5' };

const LAYOUTS = [
  { // garden + lower level, three bedrooms
    levels: [
      { name: 'Level 0', sub: 'Ground floor', w: 210, h: 112, garden: [[-70, 8], [0, 0], [0, 112], [-46, 112]], terrace: [-34, 34, 34, 78],
        rooms: [[0, 0, 62, 50, 'Bedroom 2', 'bed', 's'], [62, 0, 40, 50, 'Bath', 'wet', 's'], [102, 0, 62, 50, 'Bedroom 3', 'bed', 's'], [164, 0, 46, 50, 'Stair', 'hall', 's'], [0, 50, 128, 62, 'Living · kitchen', 'live', 'n'], [128, 50, 82, 62, 'Hall', 'hall', 'w']] },
      { name: 'Level −1', sub: 'Lower level', w: 210, h: 100,
        rooms: [[0, 0, 96, 100, 'Bedroom 1', 'bed', 'e'], [96, 0, 42, 46, 'Bath', 'wet', 's'], [138, 0, 72, 46, 'Dressing', 'store', 's'], [96, 46, 72, 54, 'Lounge', 'live', 'n'], [168, 46, 42, 54, 'Laundry', 'store', 'w']] },
    ] },
  { // garden + lower level, mirrored with a larger lounge
    levels: [
      { name: 'Level 0', sub: 'Ground floor', w: 200, h: 120, garden: [[200, 0], [262, 14], [244, 120], [200, 120]], terrace: [200, 18, 30, 84],
        rooms: [[0, 0, 70, 52, 'Bedroom 2', 'bed', 's'], [70, 0, 36, 52, 'Bath', 'wet', 's'], [106, 0, 94, 52, 'Kitchen', 'live', 's'], [0, 52, 44, 68, 'Stair', 'hall', 'e'], [44, 52, 156, 68, 'Living · dining', 'live', 'n']] },
      { name: 'Level −1', sub: 'Lower level', w: 200, h: 104,
        rooms: [[0, 0, 44, 104, 'Stair', 'hall', 'e'], [44, 0, 84, 56, 'Bedroom 1', 'bed', 's'], [128, 0, 72, 56, 'Bedroom 3', 'bed', 's'], [44, 56, 40, 48, 'Bath', 'wet', 'n'], [84, 56, 116, 48, 'Lounge', 'live', 'n']] },
    ] },
  { // ground floor, two bedrooms
    levels: [
      { name: 'Level 0', sub: 'Ground floor', w: 230, h: 150, terrace: [0, 150, 160, 40], garden: [[160, 150], [262, 150], [250, 206], [160, 190]],
        rooms: [[0, 0, 82, 64, 'Bedroom 1', 'bed', 's'], [82, 0, 44, 64, 'Bath', 'wet', 's'], [126, 0, 104, 64, 'Bedroom 2', 'bed', 's'], [0, 64, 56, 86, 'Hall', 'hall', 'e'], [56, 64, 174, 86, 'Living · kitchen', 'live', 'n']] },
    ] },
  { // ground floor, two bedrooms, kitchen apart
    levels: [
      { name: 'Level 0', sub: 'Ground floor', w: 236, h: 146, terrace: [-38, 20, 38, 126], garden: [[-38, 146], [236, 146], [236, 190], [-60, 196]],
        rooms: [[0, 0, 76, 70, 'Kitchen', 'live', 'e'], [76, 0, 92, 70, 'Living', 'live', 's'], [168, 0, 68, 70, 'Bedroom 2', 'bed', 's'], [0, 70, 108, 76, 'Bedroom 1', 'bed', 'n'], [108, 70, 46, 76, 'Bath', 'wet', 'n'], [154, 70, 82, 76, 'Hall', 'hall', 'n']] },
    ] },
  { // penthouse duplex, roof terrace above
    levels: [
      { name: 'Level 1', sub: 'First floor', w: 210, h: 104, terrace: [0, 104, 150, 28],
        rooms: [[0, 0, 120, 104, 'Living · kitchen', 'live', 'e'], [120, 0, 48, 50, 'Bath', 'wet', 's'], [168, 0, 42, 50, 'Stair', 'hall', 's'], [120, 50, 90, 54, 'Bedroom 2', 'bed', 'n']] },
      { name: 'Level 2', sub: 'Roof', w: 120, h: 96, terrace: [120, 0, 92, 96],
        rooms: [[0, 0, 78, 96, 'Bedroom 1', 'bed', 'e'], [78, 0, 42, 52, 'Bath', 'wet', 's'], [78, 52, 42, 44, 'Stair', 'hall', 'n']] },
    ] },
  { // penthouse duplex, three bedrooms
    levels: [
      { name: 'Level 1', sub: 'First floor', w: 220, h: 100, terrace: [-30, 0, 30, 100],
        rooms: [[0, 0, 70, 56, 'Bedroom 2', 'bed', 's'], [70, 0, 40, 56, 'Bath', 'wet', 's'], [110, 0, 110, 56, 'Living', 'live', 's'], [0, 56, 70, 44, 'Bedroom 3', 'bed', 'n'], [70, 56, 46, 44, 'Stair', 'hall', 'n'], [116, 56, 104, 44, 'Kitchen', 'live', 'n']] },
      { name: 'Level 2', sub: 'Roof', w: 140, h: 92, terrace: [-70, 0, 70, 92],
        rooms: [[0, 0, 92, 92, 'Bedroom 1', 'bed', 'e'], [92, 0, 48, 46, 'Bath', 'wet', 's'], [92, 46, 48, 46, 'Stair', 'hall', 'n']] },
    ] },
];

let uid = 0;
const n = (v) => Math.round(v * 10) / 10;

// a door is a gap in the chosen wall with a quarter-circle swing
const door = ([x, y, w, h, , , side]) => {
  const d = 12;
  if (side === 'n' || side === 's') {
    const cx = x + w / 2 - d / 2, cy = side === 'n' ? y : y + h, s = side === 'n' ? 1 : -1;
    return `<line x1="${n(cx)}" y1="${cy}" x2="${n(cx + d)}" y2="${cy}" stroke="${FILL.hall}" stroke-width="3"/><path d="M${n(cx)} ${cy} v${s * d} A${d} ${d} 0 0 ${s > 0 ? 0 : 1} ${n(cx + d)} ${cy}" fill="none" stroke="currentColor" stroke-width=".5"/>`;
  }
  const cy = y + h / 2 - d / 2, cx = side === 'w' ? x : x + w, s = side === 'w' ? 1 : -1;
  return `<line x1="${cx}" y1="${n(cy)}" x2="${cx}" y2="${n(cy + d)}" stroke="${FILL.hall}" stroke-width="3"/><path d="M${cx} ${n(cy)} h${s * d} A${d} ${d} 0 0 ${s > 0 ? 1 : 0} ${cx} ${n(cy + d)}" fill="none" stroke="currentColor" stroke-width=".5"/>`;
};

const level = (lv, ox, oy, id) => {
  const g = [];
  if (lv.garden) g.push(`<polygon points="${lv.garden.map(([x, y]) => `${x},${y}`).join(' ')}" fill="${FILL.garden}"/>`);
  if (lv.terrace) { const [x, y, w, h] = lv.terrace; g.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#wd-${id})" stroke="currentColor" stroke-width=".6"/>`); }
  for (const r of lv.rooms) {
    const [x, y, w, h, label, kind] = r;
    const area = Math.round((w * h) / 360);
    g.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${kind === 'live' || kind === 'hall' ? `url(#tl-${id})` : FILL[kind]}"/>`);
    g.push(`<text x="${n(x + w / 2)}" y="${n(y + h / 2 - 1)}">${label}</text><text class="m" x="${n(x + w / 2)}" y="${n(y + h / 2 + 6)}">${area} m²</text>`);
  }
  for (const [x, y, w, h] of lv.rooms) g.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="currentColor" stroke-width="1.6"/>`);
  g.push(`<rect x="0" y="0" width="${lv.w}" height="${lv.h}" fill="none" stroke="currentColor" stroke-width="4"/>`);
  for (const r of lv.rooms) g.push(door(r));
  const capY = lv.h + (lv.terrace && lv.terrace[1] + lv.terrace[3] > lv.h ? lv.terrace[1] + lv.terrace[3] - lv.h : 0) + 12;
  g.push(`<text class="cap" x="0" y="${capY}"><tspan font-weight="700">${lv.name}</tspan> / ${lv.sub.toUpperCase()}</text>`);
  return `<g transform="translate(${ox} ${oy})">${g.join('')}</g>`;
};

// the drawing is fitted into a square: each level is laid out by its own extents, stacked from the top
export const planSVG = (index) => {
  const plan = LAYOUTS[index % LAYOUTS.length];
  const id = ++uid;
  const boxes = plan.levels.map((lv) => {
    const xs = [0, lv.w], ys = [0, lv.h];
    if (lv.garden) lv.garden.forEach(([x, y]) => { xs.push(x); ys.push(y); });
    if (lv.terrace) { const [x, y, w, h] = lv.terrace; xs.push(x, x + w); ys.push(y, y + h); }
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) + 16 };
  });
  const gap = 18;
  const W = Math.max(...boxes.map((b) => b.x1 - b.x0));
  let y = 0;
  const parts = plan.levels.map((lv, i) => {
    const b = boxes[i];
    const part = level(lv, (W - (b.x1 - b.x0)) / 2 - b.x0, y - b.y0, id);
    y += b.y1 - b.y0 + gap;
    return part;
  });
  const H = y - gap;
  const side = Math.max(W, H) + 20;
  const vx = (W - side) / 2, vy = (H - side) / 2;
  return `<svg class="plan" viewBox="${n(vx)} ${n(vy)} ${n(side)} ${n(side)}" role="img" aria-label="Floor plan">
  <defs>
    <pattern id="tl-${id}" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="${FILL.live}"/><path d="M8 0H0V8" fill="none" stroke="#c4c3bb" stroke-width=".4"/></pattern>
    <pattern id="wd-${id}" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="${FILL.terrace}"/><path d="M0 .5H4" stroke="#cfb393" stroke-width=".5"/></pattern>
  </defs>
  ${parts.join('\n  ')}
</svg>`;
};

export const LAYOUT_COUNT = LAYOUTS.length;
