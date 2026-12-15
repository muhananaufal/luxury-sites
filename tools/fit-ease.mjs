// Finds the easing, start and duration behind one curve of a click-trace dump, and prints CSS for it.
// JS-driven sites (GSAP and the like) use eases such as power4.inOut that no cubic-bezier reproduces exactly,
// so besides the closest named ease this prints a CSS linear() easing sampled from it, which any modern browser
// plays back exactly.
//
// Usage: node tools/fit-ease.mjs <dump.json> <"pair/orig"> <elementKey> <prop> [--points 24]
//   e.g. node tools/fit-ease.mjs dump.json "menu open/orig" "content-wrapper[0]" clipPath
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const [file, side, key, prop] = args;
if (!prop) throw new Error('usage: fit-ease.mjs <dump.json> <pair/side> <elementKey> <prop> [--points n]');
const POINTS = Number(opt('--points', 24));
const d = JSON.parse(readFileSync(file, 'utf8'));
const ser = d.series[side]?.[key];
if (!ser) throw new Error(`no series ${side} ${key}; have: ${Object.keys(d.series[side] || {}).join(', ')}`);
const j = d.props.indexOf(prop) + 1;
if (!j) throw new Error(`no prop ${prop}; have: ${d.props.join(', ')}`);

// clip-path inset() shorthand has 1-4 values: always expand to top/right/bottom/left so values line up
const insetFour = (v) => { const m = String(v).match(/^inset\(([^)]*)\)/); if (!m) return null; const n = (m[1].match(/-?[\d.]+/g) || []).map(Number); const [t, r = t, b = t, l = r] = n; return [t, r, b, l]; };
const nums = (v) => insetFour(v) || (v === 'none' ? [1, 0, 0, 1, 0, 0] : (String(v).match(/-?[\d.]+(e-?\d+)?/g) || []).map(Number));
const vals = ser.map((r) => [r[0], nums(r[j])]);
// a value that is set instantly and then eased back (scale none -> 1.22 -> 1) starts from its first jump
const jumped = JSON.stringify(vals[0][1]) === JSON.stringify(vals[vals.length - 1][1]) && vals.length > 2;
if (jumped) vals.shift();
const a = vals[0][1];
const b = vals[vals.length - 1][1];
const span = a.map((v, i) => (b[i] ?? 0) - v);
const k = span.reduce((best, s, i) => (Math.abs(s) > Math.abs(span[best]) ? i : best), 0);
const prog = vals.map(([t, v]) => [t, ((v[k] ?? 0) - a[k]) / span[k]]);
// the first sample can already be a hair off the start value (the motion began in the click frame), and a
// stalled frame right after a click is common: so look for movement at 1e-6 and let the start sit earlier
const first = Math.max(0, prog.findIndex((p) => Math.abs(p[1]) > 1e-6));
let last = prog.length - 1;
while (last > 0 && Math.abs(prog[last - 1][1] - 1) < 1e-4) last--;
const tFirst = prog[first][0];
const tLast = prog[last][0];
const moving = prog.slice(Math.max(0, first - 2), last + 2);

// GSAP-style named eases
const pow = (p) => ({ in: (t) => t ** p, out: (t) => 1 - (1 - t) ** p, inOut: (t) => (t < 0.5 ? (2 * t) ** p / 2 : 1 - (2 * (1 - t)) ** p / 2) });
const expo = { in: (t) => (t === 0 ? 0 : 2 ** (10 * (t - 1))), out: (t) => (t === 1 ? 1 : 1 - 2 ** (-10 * t)), inOut: (t) => (t === 0 || t === 1 ? t : t < 0.5 ? 2 ** (20 * t - 10) / 2 : (2 - 2 ** (-20 * t + 10)) / 2) };
const circ = { in: (t) => 1 - Math.sqrt(1 - t * t), out: (t) => Math.sqrt(1 - (t - 1) ** 2), inOut: (t) => (t < 0.5 ? (1 - Math.sqrt(1 - (2 * t) ** 2)) / 2 : (Math.sqrt(1 - (-2 * t + 2) ** 2) + 1) / 2) };
const sine = { in: (t) => 1 - Math.cos((t * Math.PI) / 2), out: (t) => Math.sin((t * Math.PI) / 2), inOut: (t) => -(Math.cos(Math.PI * t) - 1) / 2 };
const bez = (x1, y1, x2, y2) => (t) => {
  let lo = 0, hi = 1, s = t;
  for (let i = 0; i < 30; i++) { s = (lo + hi) / 2; const x = 3 * (1 - s) ** 2 * s * x1 + 3 * (1 - s) * s * s * x2 + s ** 3; if (x < t) lo = s; else hi = s; }
  return 3 * (1 - s) ** 2 * s * y1 + 3 * (1 - s) * s * s * y2 + s ** 3;
};
const eases = {};
for (const [n, p] of [['power1', 2], ['power2', 3], ['power3', 4], ['power4', 5]]) for (const [m, f] of Object.entries(pow(p))) eases[`${n}.${m}`] = f;
for (const [n, fam] of Object.entries({ expo, circ, sine })) for (const [m, f] of Object.entries(fam)) eases[`${n}.${m}`] = f;
for (const [n, c] of Object.entries({ 'css ease': [0.25, 0.1, 0.25, 1], 'css ease-in-out': [0.42, 0, 0.58, 1], 'css ease-out': [0, 0, 0.58, 1], 'expo-out bezier': [0.19, 1, 0.22, 1], 'quart-in-out bezier': [0.76, 0, 0.24, 1] })) eases[n] = bez(...c);

// when the value jumped at the click, its true start value is unknown (the first sample has already moved):
// fit v = to + (from - to) * (1 - ease) with 'from' solved by least squares, start near the click (t=0)
const raw = vals.map(([t, v]) => [t, (v[k] ?? 0) - b[k]]);
const fitJump = (f) => {
  let best = null;
  const pts = raw.filter(([t]) => t <= tLast + 40);
  for (let s = -40; s <= Math.min(tFirst, 40); s += 1) {
    for (let dur = 200; dur <= 3000; dur += 4) {
      let sxy = 0, sxx = 0;
      const xs = pts.map(([t, w]) => { const q = 1 - f(Math.min(1, Math.max(0, (t - s) / dur))); sxy += w * q; sxx += q * q; return [w, q]; });
      const amp = sxx ? sxy / sxx : 0;
      let e = 0; for (const [w, q] of xs) e += ((w - amp * q) / span[k]) ** 2;
      if (!best || e < best.e) best = { e, s, dur, from: b[k] + amp };
    }
  }
  return { ...best, rms: Math.sqrt(best.e / pts.length) };
};
const fit = (f) => {
  if (jumped) return fitJump(f);
  let best = null;
  for (let s = Math.min(tFirst, prog[0][0]) - 60; s <= tFirst; s += 1) {
    for (let dur = (tLast - s) * 0.85; dur <= (tLast - s) * 1.6 + 40; dur += 2) {
      let e = 0;
      for (const [t, p] of moving) { const x = Math.min(1, Math.max(0, (t - s) / dur)); e += (f(x) - p) ** 2; }
      if (!best || e < best.e) best = { e, s, dur };
    }
  }
  return { ...best, rms: Math.sqrt(best.e / moving.length) };
};
const ranked = Object.entries(eases).map(([n, f]) => ({ n, f, ...fit(f) })).sort((x, y) => x.rms - y.rms);
console.log(`${side} ${key} ${prop}: ${a[k]} → ${b[k]}, first change at ${tFirst}ms, settled by ${tLast}ms, ${moving.length} samples`);
for (const r of ranked.slice(0, 5)) console.log(`  ${r.n.padEnd(20)} rms ${r.rms.toFixed(4)}  start ${r.s.toFixed(0)}ms  duration ${r.dur.toFixed(0)}ms${r.from !== undefined ? '  from ' + r.from.toFixed(4) : ''}`);
const top = ranked[0];
// residual: if the best named ease still misses, sample the measured curve itself
const useData = top.rms > 0.006;
const sample = (x) => {
  if (!useData) return top.f(x);
  const t = top.s + x * top.dur;
  if (t <= moving[0][0]) return 0;
  for (let i = 1; i < moving.length; i++) if (moving[i][0] >= t) { const [ta, pa] = moving[i - 1]; const [tb, pb] = moving[i]; return pa + ((pb - pa) * (t - ta)) / (tb - ta || 1); }
  return 1;
};
const stops = Array.from({ length: POINTS + 1 }, (_, i) => i / POINTS).map((x) => `${(+sample(x).toFixed(4))} ${(x * 100).toFixed(1).replace(/\.0$/, '')}%`);
stops[0] = '0'; stops[POINTS] = '1';
console.log(`  css (${useData ? 'sampled from the measured curve' : top.n}): ${(top.dur / 1000).toFixed(3)}s linear(${stops.join(', ')})`);
