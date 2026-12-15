// Compares the reference and clone curves in a click-trace dump, frame by frame.
// Both sides are measured from the click (click-trace reads t=0 right before it), so curves are compared on
// the same clock, in the same units: each value becomes progress using the REFERENCE's extreme and final
// values (a jump at the click, like none -> 40px -> 0, starts from its extreme), for both sides. Then:
//   t5/t50/t95  difference in when 5 %, 50 % and 95 % of the way is reached (start, middle, settle)
//   gap         largest progress difference at the same moment (0.05 = 5 % of the way)
//   end         final values must agree
// Rows over the limits are marked with ! the limits are marked with !. Exit code 1 when any row is marked.
//
// Usage: node tools/trace-diff.mjs <dump.json> [pairName] [--max 0.04] [--ms 40] [--noise other-dump.json]
//   --noise: compares the reference in <dump.json> with the reference in another run instead, to see how much the
//            reference itself varies (a JS-driven site jitters by about a frame); the clone only has to stay inside that
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const [file, onlyPair] = args.filter((a, i) => !a.startsWith('--') && !(args[i - 1] || '').startsWith('--'));
const MAXP = Number(opt('--max', 0.04));
const MAXMS = Number(opt('--ms', 40));
let d = JSON.parse(readFileSync(file, 'utf8'));
const noise = opt('--noise', null);
if (noise) {
  const o = JSON.parse(readFileSync(noise, 'utf8'));
  const series = {};
  for (const k of Object.keys(d.series)) if (k.endsWith('/orig') && o.series[k]) { const n = k.replace('/orig', ''); series[`${n} (reference vs reference)/orig`] = d.series[k]; series[`${n} (reference vs reference)/clone`] = o.series[k]; }
  d = { props: d.props, series };
}

// one number per sample, whatever the property: opacity, clip insets, matrix parts, colours, px values
const nums = (v) => (String(v).match(/-?[\d.]+(e-?\d+)?/g) || []).map(Number);
// clip-path inset() shorthand has 1-4 values: always expand to top/right/bottom/left so values line up
const insetFour = (v) => { const m = String(v).match(/^inset\(([^)]*)\)/); if (!m) return null; const n = (m[1].match(/-?[\d.]+/g) || []).map(Number); const [t, r = t, b = t, l = r] = n; return [t, r, b, l]; };
const toNums = (v) => insetFour(v) || (v === 'none' ? [1, 0, 0, 1, 0, 0] : nums(v));

const series = (ser, j) => ser.map((r) => [r[0], toNums(r[j])]);
const crossing = (pts, p) => { const i = pts.findIndex(([, q]) => q >= p); if (i < 0) return NaN; if (i === 0) return pts[0][0]; const [ta, pa] = pts[i - 1]; const [tb, pb] = pts[i]; return ta + ((p - pa) * (tb - ta)) / (pb - pa || 1); };
const at = (pts, t) => {
  if (t <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (pts[i][0] >= t) { const [ta, pa] = pts[i - 1]; const [tb, pb] = pts[i]; return pa + ((pb - pa) * (t - ta)) / (tb - ta || 1); }
  return pts[pts.length - 1][1];
};
const same = (x, y) => x.length === y.length && x.every((v, i) => Math.abs(v - y[i]) < 1e-3);

let bad = 0;
const pairNames = [...new Set(Object.keys(d.series).map((k) => k.split('/')[0]))].filter((n) => !onlyPair || n.includes(onlyPair));
for (const name of pairNames) {
  const ref = d.series[`${name}/orig`];
  const cln = d.series[`${name}/clone`];
  if (!ref || !cln) continue;
  const rows = [];
  for (const key of Object.keys(ref)) {
    d.props.forEach((p, j) => {
      const rs = series(ref[key], j + 1);
      const cs = cln[key] ? series(cln[key], j + 1) : null;
      const moves = (s) => s && s.some(([, v]) => !same(v, s[0][1]));
      if (!moves(rs) && !moves(cs)) return;
      if (!moves(rs) || !moves(cs)) { bad++; rows.push(`  ! ${key} ${p}: moves on the ${moves(rs) ? 'reference' : 'clone'} only`); return; }
      const b = rs[rs.length - 1][1];
      // the component that travels furthest, and the reference's furthest point from where it settles
      let k = 0; let a = rs[0][1]; let far = 0;
      // both sides: the reference's first sample after a click can already have moved off its true start
      for (const [, v] of [...rs, ...cs]) v.forEach((x, i) => { const dv = Math.abs(x - (b[i] ?? 0)); if (dv > far) { far = dv; k = i; a = v; } });
      const toP = (s) => s.map(([t, v]) => [t, 1 - ((v[k] ?? 0) - b[k]) / (a[k] - b[k])]);
      // progress counts from the jump on: before the click a value can sit at its end state (an item at rest
      // inside a closed panel) and be set to its start in the click frame
      const fromJump = (pts) => { const i = pts.findIndex(([, q]) => q < 0.5); return i > 0 ? pts.slice(i) : pts; };
      const rp = fromJump(toP(rs)); const cp = fromJump(toP(cs));
      const marks = [0.05, 0.5, 0.95].map((m) => [crossing(rp, m), crossing(cp, m)]);
      const dm = marks.map(([x, y]) => Math.round(y - x));
      let gap = 0;
      const t0 = Math.min(marks[0][0], marks[0][1]) - 50; const t1 = Math.max(marks[2][0], marks[2][1]) + 50;
      for (let t = t0; t <= t1; t += 8) gap = Math.max(gap, Math.abs(at(rp, t) - at(cp, t)));
      const ends = same(rs[rs.length - 1][1].slice(0, 6), cs[cs.length - 1][1].slice(0, 6));
      const flag = dm.some((x) => !(Math.abs(x) <= MAXMS)) || gap > MAXP || !ends;
      if (flag) bad++;
      const s = (x) => (Number.isNaN(x) ? 'never' : `${x >= 0 ? '+' : ''}${x}ms`);
      rows.push(`  ${flag ? '!' : ' '} ${key} ${p}: t5 ${s(dm[0])} t50 ${s(dm[1])} t95 ${s(dm[2])} (ref ${marks.map(([x]) => Math.round(x)).join('/')}ms), gap ${gap.toFixed(3)}${ends ? '' : `, ends ${rs[rs.length - 1][1].slice(0, 6)} vs ${cs[cs.length - 1][1].slice(0, 6)}`}`);
    });
  }
  for (const key of Object.keys(cln)) if (!ref[key]) rows.push(`  ? ${key}: clone only`);
  console.log(`== ${name}\n${rows.join('\n')}`);
}
console.log(bad ? `\n${bad} curves differ (limits: ${MAXMS}ms, gap ${MAXP})` : '\nall curves match');
process.exitCode = bad ? 1 : 0;
