// Finds what a height-dependent (or any) media query changes: loads the page at two viewports and lists every element
// whose computed box styles differ between them. Use two sizes with the same width so width-based units stay equal
// and only the rules that react to the height (or aspect ratio) show up, e.g. 1600x860 against 1600x880 for a
// "(min-aspect-ratio: 16/9) and (max-height: 870px)" query. Values in viewport-height units differ on their own,
// so a property whose two values differ by exactly the height ratio is marked "vh" (by the width ratio "vw") and
// --rule-only drops those, leaving what a media query (or a mixed calc) changes.
//
// Usage: node tools/mq-diff.mjs <url> <WxH> <WxH> [--wait 4000] [--within 'selector'] [--max 80] [--rule-only]
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : dflt; };
const pos = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const [url, sizeA, sizeB] = pos;
if (!url || !sizeB) throw new Error('usage: mq-diff.mjs <url> <WxH> <WxH> [--within selector]');
const wait = Number(opt('--wait', 4000)); const within = opt('--within', 'body'); const max = Number(opt('--max', 80));
const PROPS = ['display', 'position', 'top', 'bottom', 'left', 'right', 'width', 'height', 'minHeight', 'maxHeight',
  'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight',
  'fontSize', 'lineHeight', 'letterSpacing', 'gap', 'rowGap', 'columnGap', 'flexDirection', 'justifyContent', 'alignItems',
  'gridTemplateColumns', 'gridTemplateRows', 'opacity', 'visibility', 'transform'];

const snap = async ([w, h]) => {
  const browser = await chromium.launch({ channel: 'msedge' });
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.goto(url, { waitUntil: 'load', timeout: 90000 });
  await page.waitForTimeout(wait);
  const out = await page.evaluate(([sel, props]) => {
    const root = document.querySelector(sel) || document.body;
    return [root, ...root.querySelectorAll('*')].filter((e) => !(e.closest('svg') && e.tagName !== 'svg')).map((e, i) => {
      const c = getComputedStyle(e);
      return { i, name: `${e.tagName.toLowerCase()}.${String(e.className).split(' ').filter(Boolean).slice(0, 2).join('.')}`, v: props.map((p) => c[p]) };
    });
  }, [within, PROPS]);
  await browser.close();
  return out;
};
const parse = (s) => s.split('x').map(Number);
const A = parse(sizeA); const B = parse(sizeB);
const [a, b] = await Promise.all([snap(A), snap(B)]);
const ratioH = B[1] / A[1]; const ratioW = B[0] / A[0]; const ruleOnly = args.includes('--rule-only');
const rows = [];
a.forEach((ea, k) => {
  const eb = b[k];
  if (!eb || eb.name !== ea.name) return;
  PROPS.forEach((p, j) => {
    const va = ea.v[j]; const vb = eb.v[j];
    if (va === vb) return;
    const na = parseFloat(va); const nb = parseFloat(vb);
    const near = (r) => r !== 1 && Number.isFinite(na) && na !== 0 && Math.abs(nb / na - r) < 0.002;
    const unit = near(ratioH) ? 'vh' : near(ratioW) ? 'vw' : '';
    if (unit && ruleOnly) return;
    rows.push(`${ea.name.padEnd(36)} ${p.padEnd(14)} ${String(va).slice(0, 40).padEnd(40)} → ${String(vb).slice(0, 40)}${unit ? `   (${unit})` : ''}`);
  });
});
console.log(`${url}: ${sizeA} vs ${sizeB}, ${rows.length} differences${rows.length > max ? ` (first ${max})` : ''}`);
rows.slice(0, max).forEach((r) => console.log('  ' + r));
