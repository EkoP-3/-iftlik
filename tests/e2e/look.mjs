// Görünüm kontrolü: oyundan sabit noktalarda ekran görüntüsü (önce `npm run build`).
//   npm run look -- summer winter spring autumn      dış mekân, istenen mevsimler (varsayılan: summer winter)
//   npm run look -- ic                                ev, bodrum, mandıra
//   npm run look -- models=house,h_door [aci=0.6]     modeller yan yana, oyunun ışığında
//   Ek: mobile (telefon ekranı), yer=ev,tarla (yalnız bu noktalar), url=http://... (hazır sunucu)
// Çıktı: build/look/<mevsim>-<ekran>-<yer>.png
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { mkdirSync } from 'node:fs';
import { serve } from './server.mjs';

const args = process.argv.slice(2);
const opt = (k) => args.find((a) => a.startsWith(k + '='))?.slice(k.length + 1);
const out = 'build/look';
mkdirSync(out, { recursive: true });
const size = args.includes('mobile') ? 'mobile' : 'desktop';
const viewport = size === 'mobile' ? { width: 390, height: 844 } : { width: 1280, height: 720 };
const server = opt('url') ? null : await serve();
const base = (opt('url') ?? server.url) + '?slot=test&nopop&gfx=high';
const only = opt('yer')?.split(',');

// [x, z, bakış yönü]
const OUT = {
  ev: [0, 0.5, 0.5], tarla: [7.6, 3.6, 0], koru: [-7.5, 2, 2.6], pazar: [4.5, 12, 0.3], dukkan: [-5, 12, 0], cadir: [-9.5, 12, 0],
  kumes: [4, -8.6, 2.8], ahir: [-2.5, -9.5, 2.8], evarkasi: [-0.5, -11.2, 0], kopru: [0.8, -17, 3.1], degirmen: [-2, -27.5, 0], vadi: [1, -33, 0], misafir: [-2.2, -0.8, 3.4],
};
const IN = { house: [[0, 1.6, 3.1], [-2.6, 0.4, 3.6]], basement: [[0, 1.2, 3.1]], dairy: [[0, 1.5, 3.1], [-1.6, -1.2, 4.4]] };
const SEASONS = ['summer', 'winter', 'spring', 'autumn'];

async function page(fn) {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport })).newPage();
  p.on('pageerror', (e) => console.log('HATA', e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.log('KONSOL', m.text().slice(0, 600)); });
  try { await fn(p, () => p.waitForFunction(() => window.__farm, null, { timeout: 60000 })); } finally { await b.close(); }
}
/** Her şeyi açılmış bir kayıt: bütün binalar, misafirler, hayvanlar ve ekinler görünür. */
async function open(p, ready, season) {
  await p.goto(base + '&reset'); await ready();
  await p.evaluate((season) => {
    const w = window.__farm, s = w.game.state;
    s.cal.season = season; s.cal.fest = true; s.level = 40; s.coins = 5000; s.upgrades.basket = 6;
    s.coop.level = 5; s.dairy.cows = Array.from({ length: 6 }, () => ({ startedAt: 1, waiting: 0 }));
    s.heart.total = 6; s.heart.visited = true; for (const k of Object.keys(s.heart.roots)) s.heart.roots[k] = 2;
    for (const k of Object.keys(s.factories)) s.factories[k].built = true;
    const crops = ['wheat', 'carrot', 'corn', 'strawberry', 'sunflower', 'lavender', 'tulip', 'watermelon', 'pumpkin', 'cabbage'];
    s.plots.forEach((q, i) => { q.unlocked = i !== 5; if (i !== 5) { q.cropId = crops[i % crops.length]; q.plantedAt = i === 8 ? Date.now() - 5000 : 1; } });
    w.save();
  }, season).catch((e) => console.log('kayıt hazırlanamadı', e.message));
  await p.goto(base); await ready(); await p.waitForTimeout(1200);
}
const put = (p, [x, z, f]) => p.evaluate(([x, z, f]) => { const w = window.__farm; w.player.position.set(x, 0, z); w.player.facing = f; w.player.root.rotation.y = f; w.rig.snap(); }, [x, z, f]);
const jobs = [];

if (opt('models')) {
  jobs.push(() => page(async (p, ready) => {
    await p.goto(base + '&reset'); await ready();
    const pitches = (opt('aci') ?? '0.79').split(',').map(Number);
    await p.evaluate((names) => {
      const w = window.__farm, total = w.showModels(names, 0.4);
      document.querySelectorAll('body > *:not(canvas)').forEach((e) => { if (!e.querySelector('canvas')) e.style.opacity = 0; });
      w.player.root.visible = false; w.player.position.set(0, 0, 0.5); w.rig.distance = Math.max(4, total * 1.5); w.rig.snap();
    }, opt('models').split(','));
    for (const [i, a] of pitches.entries()) {
      await p.evaluate((a) => { window.__farm.rig.pitch = a; window.__farm.rig.snap(); }, a);
      await p.waitForTimeout(500);
      await p.screenshot({ path: `${out}/models-${i}.png` });
    }
  }));
} else {
  if (args.includes('ic')) jobs.push(() => page(async (p, ready) => {
    await open(p, ready, 'summer');
    for (const [w, spots] of Object.entries(IN)) {
      if (only && !only.includes(w)) continue;
      await p.evaluate((w) => window.__farm.go(w), w); await p.waitForTimeout(900);
      for (const [i, s] of spots.entries()) { await put(p, s); await p.waitForTimeout(600); await p.screenshot({ path: `${out}/ic-${size}-${w}-${i}.png` }); }
    }
  }));
  const seasons = SEASONS.filter((s) => args.includes(s));
  for (const season of seasons.length || args.includes('ic') ? seasons : ['summer', 'winter']) jobs.push(() => page(async (p, ready) => {
    await open(p, ready, season);
    for (const [n, s] of Object.entries(OUT)) {
      if (only && !only.includes(n)) continue;
      await put(p, s); await p.waitForTimeout(600);
      await p.screenshot({ path: `${out}/${season}-${size}-${n}.png` });
      const r = await p.evaluate(() => { const i = window.__farm.renderer.info.render; return `${Math.round(i.triangles / 1000)}b üçgen, ${i.calls} çizim`; });
      console.log(`${season} ${n}: ${r}`);
    }
  }));
}
await Promise.all(Array.from({ length: 2 }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await j(); }));
await server?.close();
process.exit(0);
