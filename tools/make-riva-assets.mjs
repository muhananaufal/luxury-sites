// Generates the original placeholder photos and decorative patterns used by the Riva study.
// Every graphic here is drawn from scratch; nothing is taken from the reference site.
import fs from 'node:fs';
import path from 'node:path';

const outDir = path.resolve(import.meta.dirname, '..', 'sites', 'riva', 'img');
fs.mkdirSync(outDir, { recursive: true });

// name: [width, height, [gradient stops top→bottom], [highlight colour, cx, cy, r]]
const photos = {
  'hero-window': [432, 648, ['#cfd9b4', '#9fb36f', '#e9dfc0'], ['#f6efd6', 0.7, 0.35, 0.5]],
  'hero-sea': [720, 1008, ['#c9d6dc', '#8fb0c4', '#5b86a6', '#d9dcd6'], ['#ffffff', 0.55, 0.3, 0.45]],
  'intro-room': [1440, 960, ['#8fb5d6', '#c7cbcf', '#9aa1a8', '#3b4f78'], ['#f2f2ee', 0.62, 0.4, 0.5]],
  'facade': [432, 648, ['#2f6fc4', '#7aa6db', '#ead2a0', '#c9a66e'], ['#fff4d6', 0.6, 0.55, 0.4]],
  'sanctuary': [576, 384, ['#eef0ea', '#c8d3bf', '#7f9a6c'], ['#ffffff', 0.35, 0.4, 0.5]],
  'garden': [576, 1030, ['#4f7a3d', '#9cbf72', '#efe4c5', '#3e6b52'], ['#fdf6dc', 0.5, 0.35, 0.45]],
  'fan': [432, 648, ['#e9ecef', '#5a7fb5', '#22488a', '#d7c6a6'], ['#ffffff', 0.4, 0.3, 0.4]],
  'room-1': [432, 648, ['#c8cfd6', '#2b4f8f', '#e8e3d9'], ['#fff9ee', 0.5, 0.6, 0.4]],
  'room-2': [432, 648, ['#f1efe9', '#d8d3c7', '#8f8679'], ['#ffffff', 0.5, 0.4, 0.5]],
  'room-3': [432, 648, ['#efe8da', '#c9b48e', '#4c6a8f'], ['#fffaf0', 0.45, 0.45, 0.45]],
  'room-4': [432, 648, ['#dfe6ee', '#a8bfd6', '#2d4f7c'], ['#ffffff', 0.6, 0.35, 0.4]],
  'room-5': [432, 648, ['#7fb3e3', '#cfe2f1', '#e9e3d6'], ['#ffffff', 0.5, 0.3, 0.45]],
  'room-6': [432, 648, ['#efe9df', '#c6b9a3', '#6d5d4b'], ['#fffaf2', 0.45, 0.5, 0.45]],
  'aperitif': [432, 648, ['#5f7f9a', '#b9c7d1', '#c79c5d', '#7a5a33'], ['#fff3d8', 0.55, 0.45, 0.35]],
  'table': [719, 1079, ['#3f6a3a', '#8daf6c', '#e6e2d5', '#2f4c63'], ['#fff6dc', 0.4, 0.5, 0.4]],
  'glass': [576, 864, ['#f4f1ea', '#e1d6bf', '#b8975c'], ['#ffffff', 0.5, 0.4, 0.5]],
  'pool': [1440, 960, ['#9cc7e6', '#5d98c9', '#e9dcc0', '#2d6c99'], ['#ffffff', 0.5, 0.35, 0.5]],
  'gym-1': [576, 384, ['#d9d2c4', '#a99c86', '#4f4a44'], ['#fffaf0', 0.5, 0.4, 0.45]],
  'gym-2': [576, 864, ['#cfc5b3', '#8e8473', '#3c3934'], ['#fff6e6', 0.45, 0.35, 0.4]],
  'arches': [1439, 2159, ['#e7dfd1', '#bfb09a', '#7d6f5c', '#3d3832'], ['#fff9ee', 0.5, 0.3, 0.45]],
  'curator-1': [576, 864, ['#93b9d9', '#e9e3d3', '#b79b6b'], ['#ffffff', 0.5, 0.35, 0.45]],
  'curator-2': [576, 864, ['#6f9ac0', '#cddbe5', '#f0e7d3'], ['#ffffff', 0.55, 0.4, 0.4]],
  'footer-sea': [1440, 960, ['#c9dceb', '#8fb3cf', '#5b88ad', '#c7b9a2'], ['#ffffff', 0.7, 0.35, 0.5]],
  'suite-bed': [1440, 960, ['#d9d6d0', '#efede8', '#ffffff', '#1f3d75'], ['#fff6df', 0.5, 0.45, 0.5]],
  'suite-arch': [719, 1079, ['#e9e9e5', '#cfd1cd', '#9fa39f'], ['#ffffff', 0.45, 0.35, 0.5]],
  'suite-sofa': [719, 479, ['#e7e3da', '#3a68a8', '#e9e6df'], ['#ffffff', 0.6, 0.4, 0.45]],
  'gal-1': [450, 300, ['#e9e4d8', '#9bbad6', '#3d6d9c'], ['#ffffff', 0.4, 0.4, 0.45]],
  'gal-2': [450, 300, ['#7aaee0', '#3c6f9e', '#20324a'], ['#d6ecff', 0.6, 0.35, 0.4]],
  'gal-3': [200, 300, ['#8cc0ea', '#d9b98b', '#a0603a'], ['#ffffff', 0.5, 0.3, 0.45]],
  'gal-4': [450, 300, ['#6aa2d4', '#f2efe7', '#8a7357'], ['#ffffff', 0.5, 0.4, 0.4]],
  'gal-5': [450, 300, ['#f3f1ec', '#cfcac0', '#8d877c'], ['#ffffff', 0.5, 0.4, 0.5]],
  'gal-6': [200, 300, ['#efe7da', '#c8ad84', '#5a4a37'], ['#fffaf0', 0.5, 0.4, 0.45]],
  'gal-7': [450, 300, ['#b3d3ec', '#5e93c0', '#e8e1d2'], ['#ffffff', 0.5, 0.3, 0.45]],
  'gal-8': [450, 300, ['#e5e1d8', '#28497d', '#e9e4da'], ['#ffffff', 0.5, 0.45, 0.45]],
};

const photoSvg = (w, h, stops, glow) => {
  const s = stops.map((c, i) => `<stop offset="${(i / (stops.length - 1)).toFixed(3)}" stop-color="${c}"/>`).join('');
  const [gc, cx, cy, r] = glow;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="0.18" y2="1">${s}</linearGradient>` +
    `<radialGradient id="r" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${gc}" stop-opacity="0.55"/><stop offset="1" stop-color="${gc}" stop-opacity="0"/></radialGradient></defs>` +
    `<rect width="${w}" height="${h}" fill="url(#g)"/><rect width="${w}" height="${h}" fill="url(#r)"/></svg>\n`;
};

for (const [name, [w, h, stops, glow]] of Object.entries(photos)) {
  fs.writeFileSync(path.join(outDir, `${name}.svg`), photoSvg(w, h, stops, glow));
}

const gold = '#dcb47a';
const patterns = {
  // vertical pinstripe band, one tile per stripe pitch
  'stripe.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="64" viewBox="0 0 12 64"><rect width="12" height="64" fill="#ffffff"/><rect x="7.5" width="4" height="63.2" fill="#3c415e"/></svg>\n`,
  // chain of nested squares
  'chain.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="43.56" height="46.8" viewBox="0 0 43.56 46.8"><rect width="43.56" height="46.8" fill="#ffffff"/><g fill="#3a4466"><rect width="43.56" height="3"/><rect y="43.8" width="43.56" height="3"/><rect width="3" height="46.8"/><rect x="22" width="3" height="46.8"/><rect y="21.25" width="43.56" height="3.1"/><rect x="10" y="10" width="27" height="26.25"/></g><rect x="13" y="13" width="21" height="20.25" fill="${gold}"/><rect x="16" y="16" width="15" height="14.25" fill="#ffffff"/></svg>\n`,
  // hollow square grid, warm tone
  'squares-warm.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 72 72"><rect x="23.5" y="23.5" width="43" height="43" fill="none" stroke="#f3ebdb" stroke-width="11"/></svg>\n`,
  // hollow square grid, cool tone
  'squares-cool.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="45" height="45" viewBox="0 0 45 45"><rect x="14.5" y="14.5" width="27" height="27" fill="none" stroke="#e0effe" stroke-width="7"/></svg>\n`,
};
for (const [file, svg] of Object.entries(patterns)) fs.writeFileSync(path.join(outDir, file), svg);

console.log(`photos=${Object.keys(photos).length} patterns=${Object.keys(patterns).length} -> ${outDir}`);
