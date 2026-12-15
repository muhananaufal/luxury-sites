// Lays PNG frames (a film.mjs folder, or any list of screenshots) out as one grid image, so a whole intro or a
// scroll-through can be looked at in a single read instead of one file at a time. Frames go left to right, top to
// bottom, in the order given (a folder is read in name order, so film.mjs's t01800.png names sort by time).
//
// Usage: node tools/contact-sheet.mjs <out.png> <folder | a.png b.png ...> [--cols 4] [--scale 0.25]
import { PNG } from 'pngjs';
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const flags = new Set(['--cols', '--scale']);
const plain = args.filter((a, i) => !flags.has(a) && !flags.has(args[i - 1]));
const [out, ...inputs] = plain;
if (!out || !inputs.length) throw new Error('usage: contact-sheet.mjs <out.png> <folder | files...> [--cols 4] [--scale 0.25]');
const cols = Number(opt('--cols', 4));
const scale = Number(opt('--scale', 0.25));

const files = inputs.flatMap((p) => (statSync(p).isDirectory()
  ? readdirSync(p).filter((f) => f.endsWith('.png')).sort().map((f) => join(p, f))
  : [p]));
const frames = files.map((f) => PNG.sync.read(readFileSync(f)));
const tw = Math.round(frames[0].width * scale);
const th = Math.round(frames[0].height * scale);
const gap = 6;
const rows = Math.ceil(frames.length / cols);
const sheet = new PNG({ width: cols * (tw + gap) - gap, height: rows * (th + gap) - gap });
sheet.data.fill(255);
// nearest-neighbour downscale: enough to read layout and motion, and needs no image library
frames.forEach((im, n) => {
  const ox = (n % cols) * (tw + gap);
  const oy = Math.floor(n / cols) * (th + gap);
  for (let y = 0; y < th; y++) {
    const sy = Math.min(im.height - 1, Math.floor(y / scale));
    for (let x = 0; x < tw; x++) {
      const sx = Math.min(im.width - 1, Math.floor(x / scale));
      const s = (sy * im.width + sx) * 4;
      const d = ((oy + y) * sheet.width + ox + x) * 4;
      sheet.data[d] = im.data[s]; sheet.data[d + 1] = im.data[s + 1]; sheet.data[d + 2] = im.data[s + 2]; sheet.data[d + 3] = 255;
    }
  }
});
writeFileSync(out, PNG.sync.write(sheet));
console.log(`${frames.length} frames -> ${out} (${sheet.width}x${sheet.height})`);
