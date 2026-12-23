import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { serve } from './server.mjs';
const sv = await serve();
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await p.goto(sv.url + '?slot=test&nopop&reset&gfx=high'); await p.waitForFunction(() => window.__farm, null, { timeout: 60000 }); await p.waitForTimeout(1500);
console.log(await p.evaluate(() => {
  const w = window.__farm, out = [];
  w.step(0); 
  for (let k = 0; k < 5; k++) { let t = performance.now(); w.step(0); const a = performance.now() - t; w.player.setHat(k % 2 ? 'straw' : 'bobble'); w.player.setHat('straw'); t = performance.now(); w.step(0); out.push([a.toFixed(1), (performance.now() - t).toFixed(1)]); }
  return out;
}));
// Sepet değişince eski ürünler yerde kalıyor mu
await p.evaluate(() => { const w = window.__farm; w.step(null); w.player.position.set(0, 0, 4); w.game.state.basket = { corn: 6, carrot: 5 }; w.game.touch(); w.player.setBasket(['corn', 'corn', 'carrot', 'carrot', 'carrot'], 20); });
await p.waitForTimeout(400);
await p.evaluate(() => { const w = window.__farm; w.player.setHat('bobble'); w.player.setHat('straw'); }); await p.waitForTimeout(400);
await p.evaluate(() => { const w = window.__farm; w.player.setBasket(['wheat'], 20); w.player.position.set(2, 0, 5.5); });
await p.waitForTimeout(500);
await p.screenshot({ path: process.argv[2] });
await b.close(); await sv.close(); process.exit(0);
