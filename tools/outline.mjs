// Prints a compact one-line-per-node outline of an analyze.mjs report.
// Usage: node tools/outline.mjs <report.json> [maxDepth] [fromY] [toY]
import { readFileSync } from 'node:fs';

const [file, maxDepth = '99', fromY = '0', toY = '1e9'] = process.argv.slice(2);
const rep = JSON.parse(readFileSync(file, 'utf8'));
const SHORT = {
  fontFamily: 'ff', fontSize: 'fs', fontWeight: 'fw', lineHeight: 'lh', letterSpacing: 'ls', textTransform: 'tt',
  color: 'c', backgroundColor: 'bg', paddingTop: 'pt', paddingRight: 'pr', paddingBottom: 'pb', paddingLeft: 'pl',
  marginTop: 'mt', marginRight: 'mr', marginBottom: 'mb', marginLeft: 'ml', transition: 'tr', transform: 'tf',
  opacity: 'op', position: 'pos', display: 'd', textAlign: 'ta', justifyContent: 'jc', alignItems: 'ai',
  flexDirection: 'fd', objectFit: 'of', zIndex: 'z', backgroundImage: 'bgi', fontStyle: 'fst',
};
const SKIP = new Set(['width', 'height', 'top', 'left', 'right', 'bottom']);
for (const n of rep.nodes) {
  if (n.depth > Number(maxDepth)) continue;
  if (['path', 'circle', 'rect', 'polygon', 'line', 'polyline', 'ellipse', 'g', 'defs', 'clippath', 'use'].includes(n.tag)) continue;
  if (n.box[1] < Number(fromY) || n.box[1] > Number(toY)) continue;
  const st = Object.entries(n.style)
    .filter(([k]) => !SKIP.has(k))
    .map(([k, v]) => `${SHORT[k] || k}=${String(v).replace(/\s+/g, ' ').slice(0, 70)}`)
    .join(' ');
  const name = n.tag + (n.id ? '#' + n.id : '') + (n.cls ? '.' + n.cls.trim().split(/\s+/).join('.') : '');
  const extra = [n.text && `"${n.text.slice(0, 60)}"`, n.natural && `nat=${n.natural.join('x')}`].filter(Boolean).join(' ');
  console.log(`${'  '.repeat(n.depth)}${name} [${n.box.join(',')}] ${extra} | ${st}`);
}
