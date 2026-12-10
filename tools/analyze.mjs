// Measures a live page (layout boxes, computed styles, motion-related CSS rules)
// and writes a JSON report. Usage:
//   node tools/analyze.mjs <url> <width> <height> <outFile> [rootSelector]
import { chromium } from 'playwright-core';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const [url, w, h, outFile, rootSelector = 'body'] = process.argv.slice(2);
if (!url || !w || !h || !outFile) {
  console.error('usage: node tools/analyze.mjs <url> <width> <height> <outFile> [rootSelector]');
  process.exit(2);
}

const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) }, deviceScaleFactor: 1 });
  await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(4000);

  // Scroll through the page so scroll-triggered states and lazy images settle.
  await page.evaluate(async () => {
    const step = innerHeight / 2;
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo(0, 0);
    await new Promise((r) => setTimeout(r, 1500));
  });

  const report = await page.evaluate((rootSel) => {
    const PROPS = [
      'display', 'position', 'top', 'left', 'right', 'bottom', 'zIndex', 'width', 'height',
      'marginTop', 'marginRight', 'marginBottom', 'marginLeft',
      'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
      'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'letterSpacing', 'textTransform', 'textAlign',
      'color', 'backgroundColor', 'backgroundImage', 'border', 'borderRadius', 'opacity', 'transform',
      'transition', 'animation', 'objectFit', 'overflow', 'flexDirection', 'justifyContent', 'alignItems', 'gap',
    ];
    const DEFAULTS = new Map();
    const base = (tag) => {
      if (!DEFAULTS.has(tag)) {
        const el = document.createElement(tag);
        document.body.appendChild(el);
        const cs = getComputedStyle(el);
        DEFAULTS.set(tag, Object.fromEntries(PROPS.map((p) => [p, cs[p]])));
        el.remove();
      }
      return DEFAULTS.get(tag);
    };
    const skip = (el) => ['SCRIPT', 'STYLE', 'NOSCRIPT', 'LINK', 'META'].includes(el.tagName)
      || /rr__|cmplz/.test(String(el.className)) || /cmplz/.test(el.id);
    const nodes = [];
    const visit = (el, depth, path) => {
      if (skip(el)) return;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const def = base(el.tagName.toLowerCase());
      const style = {};
      for (const p of PROPS) if (cs[p] !== def[p]) style[p] = cs[p];
      const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').trim();
      nodes.push({
        path, depth, tag: el.tagName.toLowerCase(), id: el.id || undefined,
        cls: String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className) || undefined,
        box: [Math.round(r.left), Math.round(r.top + scrollY), Math.round(r.width), Math.round(r.height)],
        text: own ? own.slice(0, 200) : undefined,
        src: el.currentSrc || el.getAttribute('src') || undefined,
        natural: el.naturalWidth ? [el.naturalWidth, el.naturalHeight] : undefined,
        href: el.getAttribute('href') || undefined,
        style,
      });
      [...el.children].forEach((c, i) => visit(c, depth + 1, path + '/' + i));
    };
    const root = document.querySelector(rootSel);
    [...root.children].forEach((c, i) => visit(c, 0, String(i)));

    // Motion-related CSS rules from same-origin stylesheets.
    const rules = [];
    const scan = (list, media) => {
      for (const rule of list) {
        if (rule.cssRules && rule.media) { scan(rule.cssRules, rule.media.mediaText); continue; }
        const txt = rule.cssText;
        if (/@keyframes|transition|animation|:hover|cubic-bezier|transform/.test(txt)) {
          rules.push(media ? `@media ${media} { ${txt} }` : txt);
        }
      }
    };
    for (const sheet of document.styleSheets) {
      try { scan(sheet.cssRules, ''); } catch { /* cross-origin sheet, not readable */ }
    }
    const fontFaces = [...document.fonts].map((f) => `${f.family} ${f.weight} ${f.style} ${f.status}`);
    return {
      url: location.href, viewport: [innerWidth, innerHeight],
      docHeight: document.documentElement.scrollHeight,
      htmlClass: document.documentElement.className,
      bodyStyle: (() => { const cs = getComputedStyle(document.body); return { bg: cs.backgroundColor, color: cs.color, font: cs.fontFamily, size: cs.fontSize }; })(),
      fontFaces, nodes, rules,
    };
  }, rootSelector);

  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, JSON.stringify(report, null, 1));
  console.log(`nodes=${report.nodes.length} rules=${report.rules.length} docHeight=${report.docHeight} -> ${outFile}`);
} finally {
  await browser.close();
}
