// Finds the CSS cubic-bezier that best matches measured progress points.
// Usage: node tools/fit-bezier.mjs t:p [t:p ...]   e.g. 0.25:0.32 0.5:0.71 0.75:0.92
const pts = process.argv.slice(2).map((s) => s.split(':').map(Number));
if (!pts.length) throw new Error('usage: fit-bezier.mjs t:p [t:p ...]');
const bez = (x1, y1, x2, y2) => (t) => {
  // solve x(s) = t by bisection, then return y(s)
  let lo = 0, hi = 1, s = t;
  for (let i = 0; i < 40; i++) { s = (lo + hi) / 2; const x = 3 * (1 - s) ** 2 * s * x1 + 3 * (1 - s) * s * s * x2 + s ** 3; if (x < t) lo = s; else hi = s; }
  return 3 * (1 - s) ** 2 * s * y1 + 3 * (1 - s) * s * s * y2 + s ** 3;
};
let best = null;
const step = 0.02;
for (let x1 = 0; x1 <= 1; x1 += step) for (let y1 = 0; y1 <= 1.2; y1 += step) for (let x2 = 0; x2 <= 1; x2 += step) for (let y2 = 0.6; y2 <= 1.1; y2 += step) {
  const f = bez(x1, y1, x2, y2);
  let e = 0;
  for (const [t, p] of pts) e += (f(t) - p) ** 2;
  if (!best || e < best.e) best = { e, c: [x1, y1, x2, y2] };
}
const r = (v) => +v.toFixed(2);
console.log(`cubic-bezier(${best.c.map(r).join(', ')})  rms error ${Math.sqrt(best.e / pts.length).toFixed(3)}`);
