// Which easing, duration and start time best explain a recorded motion?
// Input: a JSON array of frames [{ t: ms, <key>: value, ... }] (what a requestAnimationFrame recorder logs).
// For each key it takes the first and last value as the ends, then tries every easing below over a grid of
// start times and durations and prints the best few with their worst and mean miss in percent of the travel.
//
// Usage: node tools/ease-fit.mjs <frames.json> <key>[,<key>...] [--top 3] [--search]
//   --search also scans a grid of cubic-bezier(x1, y1, x2, y2) curves (x in 0..1 by .05, y1 in 0..1.5 by .1,
//   y2 in 0.9..1.1): for a site whose motion is none of the named easings.
import fs from 'fs';

const [file, keysArg] = process.argv.slice(2);
if (!file || !keysArg) throw new Error('usage: ease-fit.mjs <frames.json> <key>[,<key>...] [--top 3]');
const top = Number((() => { const i = process.argv.indexOf('--top'); return i >= 0 ? process.argv[i + 1] : 3; })());
const rows = JSON.parse(fs.readFileSync(file, 'utf8'));

// cubic-bezier(x1, y1, x2, y2) as a function of progress, solved by bisection on x
const bezier = (x1, y1, x2, y2) => {
  const c = (a, b, s) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
  return (x) => {
    if (x <= 0) return 0; if (x >= 1) return 1;
    let lo = 0, hi = 1;
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (c(x1, x2, mid) < x) lo = mid; else hi = mid; }
    return c(y1, y2, (lo + hi) / 2);
  };
};
const power = (n) => (x) => 1 - (1 - Math.min(1, Math.max(0, x))) ** n;
const inOut = (n) => (x) => { x = Math.min(1, Math.max(0, x)); return x < 0.5 ? 2 ** (n - 1) * x ** n : 1 - (-2 * x + 2) ** n / 2; };
const EASES = {
  'linear': (x) => Math.min(1, Math.max(0, x)),
  'power1.out (quad)': power(2), 'power2.out (cubic)': power(3), 'power3.out (quart)': power(4), 'power4.out (quint)': power(5),
  'expo.out': (x) => (x >= 1 ? 1 : x <= 0 ? 0 : 1 - 2 ** (-10 * x)),
  'circ.out': (x) => Math.sqrt(1 - (Math.min(1, Math.max(0, x)) - 1) ** 2),
  'sine.out': (x) => Math.sin((Math.min(1, Math.max(0, x)) * Math.PI) / 2),
  'cubic in-out': inOut(3), 'quart in-out': inOut(4), 'quint in-out': inOut(5),
  'bezier(.19,1,.22,1) expo': bezier(0.19, 1, 0.22, 1),
  'bezier(.16,1,.3,1)': bezier(0.16, 1, 0.3, 1),
  'bezier(.25,1,.5,1)': bezier(0.25, 1, 0.5, 1),
  'bezier(.22,1,.36,1)': bezier(0.22, 1, 0.36, 1),
  'bezier(.23,1,.32,1)': bezier(0.23, 1, 0.32, 1),
  'bezier(.65,0,.35,1)': bezier(0.65, 0, 0.35, 1),
  'bezier(.76,0,.24,1)': bezier(0.76, 0, 0.24, 1),
  'ease': bezier(0.25, 0.1, 0.25, 1), 'ease-out': bezier(0, 0, 0.58, 1), 'ease-in-out': bezier(0.42, 0, 0.58, 1),
};

for (const key of keysArg.split(',')) {
  const pts = rows.filter((r) => Number.isFinite(r[key])).map((r) => [r.t, r[key]]);
  if (pts.length < 5) { console.log(`${key}: too few frames`); continue; }
  const a = pts[0][1], b = pts[pts.length - 1][1];
  if (Math.abs(b - a) < 1e-6) { console.log(`${key}: does not move`); continue; }
  // only the moving part and a little of the rest on each side matters
  const firstMove = pts.findIndex(([, v]) => Math.abs(v - a) > Math.abs(b - a) * 0.005);
  const lastMove = pts.length - 1 - [...pts].reverse().findIndex(([, v]) => Math.abs(v - b) > Math.abs(b - a) * 0.005);
  const t0 = pts[Math.max(0, firstMove - 1)][0], t1 = pts[Math.min(pts.length - 1, lastMove + 1)][0];
  const seen = pts.filter(([t]) => t >= t0 - 100 && t <= t1 + 200).map(([t, v]) => [t, (v - a) / (b - a)]);
  const results = [];
  for (const [name, fn] of Object.entries(EASES)) {
    let best = null;
    for (let s = t0 - 120; s <= t0 + 20; s += 4) {
      for (let D = 100; D <= 3000; D += D < 600 ? 10 : 20) {
        let worst = 0, sum = 0;
        for (const [t, p] of seen) { const e = Math.abs(fn((t - s) / D) - p); worst = Math.max(worst, e); sum += e; }
        const mean = sum / seen.length;
        if (!best || mean < best.mean) best = { name, s, D, worst, mean };
      }
    }
    results.push(best);
  }
  if (process.argv.includes('--search')) {
    // tabulate each curve once (y at 257 evenly spaced x), then read it by linear interpolation
    const table = (x1, y1, x2, y2) => { const fn = bezier(x1, y1, x2, y2); return Float64Array.from({ length: 257 }, (_, i) => fn(i / 256)); };
    const read = (tb, x) => { if (x <= 0) return 0; if (x >= 1) return 1; const k = x * 256; const i = Math.floor(k); return tb[i] + (tb[i + 1] - tb[i]) * (k - i); };
    let best = null;
    for (let x1 = 0; x1 <= 1.0001; x1 += 0.05) for (let y1 = 0; y1 <= 1.5001; y1 += 0.1) for (let x2 = 0; x2 <= 1.0001; x2 += 0.05) for (const y2 of [0.9, 1, 1.1]) {
      const tb = table(x1, y1, x2, y2);
      for (let st = t0 - 60; st <= t0 + 20; st += 10) for (let D = 200; D <= 2400; D += 20) {
        let sum = 0;
        for (const [t, p] of seen) sum += Math.abs(read(tb, (t - st) / D) - p);
        const mean = sum / seen.length;
        if (!best || mean < best.mean) best = { x1, y1, x2, y2, s: st, D, mean };
      }
    }
    // refine start and duration finely around the best curve, and report its worst miss
    const tb = table(best.x1, best.y1, best.x2, best.y2);
    let fine = null;
    for (let st = best.s - 10; st <= best.s + 10; st += 1) for (let D = best.D - 20; D <= best.D + 20; D += 2) {
      let worst = 0, sum = 0;
      for (const [t, p] of seen) { const e = Math.abs(read(tb, (t - st) / D) - p); worst = Math.max(worst, e); sum += e; }
      if (!fine || sum / seen.length < fine.mean) fine = { s: st, D, mean: sum / seen.length, worst };
    }
    const r = (v) => Number(v.toFixed(2));
    results.push({ name: `bezier(${r(best.x1)},${r(best.y1)},${r(best.x2)},${r(best.y2)}) grid`, ...fine });
  }
  results.sort((x, y) => x.mean - y.mean);
  console.log(`${key}: ${a.toFixed(1)} -> ${b.toFixed(1)}, moves ${t0.toFixed(0)}..${t1.toFixed(0)}ms`);
  for (const r of results.slice(0, top)) console.log(`  ${r.name.padEnd(26)} start ${r.s.toFixed(0).padStart(5)}ms  ${String(r.D).padStart(4)}ms   mean ${(r.mean * 100).toFixed(2)}%  worst ${(r.worst * 100).toFixed(2)}%`);
}
