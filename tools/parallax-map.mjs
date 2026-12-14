// Reads how images drift inside their frames as the page scrolls (parallax). For every image matching the selector
// it finds the clipping frame (the nearest ancestor that is not overflow: visible), prints the chain of transforms,
// then scrolls so the frame's top sits at 1, 0.75, 0.5, 0.25, 0 and -0.25 of the viewport height and prints the
// image's offset in the frame and its size against the frame's. A straight line in the offset means a linear
// parallax: its slope times (viewport + frame height) over the frame height gives the travel as a share of the frame.
//
// Usage: node tools/parallax-map.mjs <url> <imgSelector> [--width 1440] [--height 900] [--wait 6000]
import { chromium } from 'playwright-core';
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const [url, sel] = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
(async()=>{const b=await chromium.launch({channel:'msedge'});const p=await b.newPage({viewport:{width:+opt('--width',1440),height:+opt('--height',900)}});
await p.goto(url,{waitUntil:'load',timeout:90000});await p.waitForTimeout(+opt('--wait',6000));
const info=await p.evaluate((sel)=>[...document.querySelectorAll(sel)].filter(i=>i.getClientRects().length).map((img,k)=>{img.dataset.pk=k;let w=img.parentElement;while(w&&getComputedStyle(w).overflow==='visible')w=w.parentElement;const ch=[];for(let e=img;e&&e!==w.parentElement;e=e.parentElement){const c=getComputedStyle(e);ch.push(e.tagName+'.'+String(e.className).split(' ')[0]+' tr '+c.transform+' h '+e.offsetHeight)}return {k,clip:w.tagName+'.'+String(w.className).split(' ')[0],ch:ch.join(' < '),top:img.getBoundingClientRect().top+scrollY}}),sel);
for(const it of info){console.log('\n#'+it.k,'clip',it.clip,'\n  ',it.ch.slice(0,300));
 const rows=[];for(const f of [1.0,0.75,0.5,0.25,0,-0.25]){ // wrapper top at f*vh
  await p.evaluate(([k,f])=>{const img=document.querySelector(`[data-pk="${k}"]`);let w=img.parentElement;while(getComputedStyle(w).overflow==='visible')w=w.parentElement;const y=w.getBoundingClientRect().top+scrollY-f*innerHeight;if(typeof window.lenis?.scrollTo==="function")window.lenis.scrollTo(y,{immediate:true});else scrollTo(0,y)},[it.k,f]);
  await p.waitForTimeout(1500);
  rows.push(await p.evaluate(([k,f])=>{const img=document.querySelector(`[data-pk="${k}"]`);let w=img.parentElement;while(getComputedStyle(w).overflow==='visible')w=w.parentElement;const a=img.getBoundingClientRect(),c=w.getBoundingClientRect();return `wrapTop ${(c.top/innerHeight).toFixed(2)}vh imgOff ${(a.top-c.top).toFixed(1)} imgH/wrapH ${(a.height/c.height).toFixed(3)} (${a.height.toFixed(0)}/${c.height.toFixed(0)})`},[it.k,f]));}
 rows.forEach(r=>console.log('   '+r));}
await b.close()})();
