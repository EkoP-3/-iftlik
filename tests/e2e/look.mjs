// Görünüm kontrolü: sabit noktalardan ekran görüntüsü. node tests/e2e/look.mjs [winter|summer] [çıktı klasörü] [desktop|mobile]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { mkdirSync } from 'node:fs';
const [season = 'summer', out = 'build/look', size = 'desktop'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const c = await b.newContext({ viewport: size === 'mobile' ? { width: 390, height: 844 } : { width: 1280, height: 720 } });
const p = await c.newPage();
p.on('pageerror', (e) => console.log('HATA', e.message));
p.on('console', (m) => { if (m.type() === 'error') console.log('KONSOL', m.text().slice(0, 600)); });
const u = 'http://localhost:4173/?slot=test&nopop&gfx=high';
const ready = () => p.waitForFunction(() => window.__farm, null, { timeout: 30000 });
await p.goto(u + '&reset'); await ready();
await p.evaluate((s) => { const g = window.__farm.game.state; g.cal.season = s; g.level = 6; g.plots.forEach((q, i) => { if (i < 7) { q.unlocked = true; if (i > 0) { q.cropId = ['wheat', 'carrot', 'corn', 'strawberry', 'sunflower', 'wheat'][i - 1]; q.plantedAt = i === 6 ? Date.now() - 5000 : 1; } } }); window.__farm.save(); }, season);
await p.goto(u); await ready(); await p.waitForTimeout(1500);
const spots = { ev: [0, 0.5, 0.5], tarla: [7.6, 3.6, 0], koru: [-7.5, 2, 2.6], pazar: [4.5, 12, 0.3], mandira: [-1, -9.5, 0] };
for (const [n, [x, z, f]] of Object.entries(spots)) {
  await p.evaluate(([x, z, f]) => { const w = window.__farm; w.player.position.set(x, 0, z); w.player.facing = f; w.player.root.rotation.y = f; w.rig.snap(); }, [x, z, f]);
  await p.waitForTimeout(700);
  await p.screenshot({ path: `${out}/${season}-${size}-${n}.png` });
}
console.log(await p.evaluate(() => JSON.stringify(window.__farm.renderer.info.render)));
await b.close();
