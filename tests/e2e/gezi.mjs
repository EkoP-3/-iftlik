// Gezi: oyunu gerçek kayıtlarla açar, her köşeye gidip görüntü alır (gözle denetim için; geçti/kaldı demez).
//   npm run build && npm run gezi -- seviye=1,16,40 mevsim=summer,winter ekran=m390 yer=ev,mandira [saat=20] [fest] [tuccar]
//   npm run gezi -- film=kes,sag,yumurta,yuru,otur,insa,seviye,ek,topla,sat    hareketler: oyuncunun çevresinden kare kare şerit
// Çıktı: build/gezi/<ekran>-sv<seviye>-<mevsim>/<yer>.png ; filmler build/gezi/film/<ad>/<kare>.png
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { mkdirSync, readFileSync } from 'node:fs';
import { serve } from './server.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => (args.find((a) => a.startsWith(k + '='))?.slice(k.length + 1) ?? d)?.split(',');
const VIEWS = { m390: [390, 844, true], m360: [360, 640, true], yatay: [844, 390, true], masa: [1280, 720, false], tablet: [820, 1180, true] };
const only = opt('yer');
const server = opt('url') ? null : await serve();
const base = opt('url')?.[0] ?? server.url;
const saat = opt('saat') ? `&saat=${opt('saat')[0]}` : '';
const OUT = process.env.CIKTI ?? 'build/gezi';

/** Dış mekân durakları: [x, z, bakış yönü] ya da __farm'daki bir konumun adı. */
const DIS = {
  ev: [0, 3, 0], evonu: [-2.2, -0.8, 3.4], tarla: [7.6, 3.6, 0], tarla2: [12.2, 1.2, 3.1], koru: [-7.5, 2, 2.6], koru2: [-11, -3, 1], pazar: 'market', pano: 'board', dukkan: 'shop',
  cadir: 'tentPos', tuccar: 'traderPos', kumes: 'coop', kumes2: [7.5, -9.5, 4.2], ahir: 'dairy', evarkasi: [-0.5, -11.2, 0], kiyi: [14, 14, 0.7], kiyi2: [-14, 12, 5.6], kopru: 'bridge',
  vadi: [1, -33, 0], vaditarla: [6, -27, 0], degirmen: 'mill', firin: 'bakery', peynirhane: 'creamery', recelhane: 'jam',
};
const MISAFIR = ['diken', 'virak', 'findik', 'mirnav'];
const IC = {
  house: { evici: [0, 3.4, 3.1], evnine: 'ninePos', evsol: [-2.6, 0.4, 3.6], evsag: [2.8, 0.8, 2.6], kapak: 'trapdoor' },
  basement: { bodrum: [0, 2.6, 3.1], bodrumkalp: 'heartFront', bodrumsol: [-2.6, 0.6, 4], bodrumsag: [2.6, 0.6, 2] },
  dairy: { mandira: [0, 3.2, 3.1], mandiraorta: [0, -0.3, 3.1], mandirasol: [-2.2, -0.3, 4.7], mandirasag: [2.2, 2.1, 1.6], mandiraarka: [0, -3, 0] },
};

function saveOf(level, season) {
  if (level < 2) return null;
  const file = { 40: 'sv38', 38: 'sv38', 34: 'sv34', 29: 'sv29', 21: 'sv21', 16: 'sv16', 9: 'sv09', 5: 'sv05', 2: 'sv02' }[level];
  const s = JSON.parse(readFileSync(new URL(`../fixtures/v17/${file}.json`, import.meta.url), 'utf8'));
  if (level === 40) { s.level = 40; s.xp = 0; s.wood = 60; }
  if (s.cal) { s.cal.season = season === 'takvim' ? null : season; if (args.includes('fest')) s.cal.fest = true; }
  return s;
}

async function browserPage(view) {
  const [width, height, touch] = VIEWS[view];
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 })).newPage();
  p.on('pageerror', (e) => console.log('HATA', view, e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.log('KONSOL', m.text().slice(0, 300)); });
  return [b, p];
}
const ready = (p) => p.waitForFunction(() => window.__farm, null, { timeout: 60000 });

/** İstenen seviye ve mevsimle Test kaydını açar (kayıtlar sürüm 17'de gerçekten oynanmış). */
async function open(p, level, season) {
  await p.goto(`${base}?slot=test&nopop&reset&gfx=high`); await ready(p);
  await p.goto(`${base}?slot=main&nopop&gfx=low`); await ready(p);
  const s = saveOf(level, season);
  if (s) await p.evaluate((t) => localStorage.setItem('ciftlik.save.test', t), JSON.stringify(s));
  else await p.evaluate(() => localStorage.removeItem('ciftlik.save.test'));
  await p.goto(`${base}?slot=test&nopop&gfx=high${saat}`); await ready(p);
  if (!s && season !== 'takvim') {
    await p.evaluate((x) => { const w = window.__farm; w.game.state.cal.season = x; w.save(); }, season);
    await p.goto(`${base}?slot=test&nopop&gfx=high${saat}`); await ready(p);
  }
  if (args.includes('tuccar')) await p.evaluate(() => { const w = window.__farm; w.game.state.trader.until = w.clock + 1.8e6; w.game.touch(); });
  await p.waitForTimeout(1000);
}
const put = (p, at, dz = 0) => p.evaluate(([at, dz]) => {
  const w = window.__farm;
  const o = Array.isArray(at) ? { x: at[0], z: at[1], f: at[2] } : ['mill', 'bakery', 'creamery', 'jam'].includes(at) ? w.factoryFront(at) : at.startsWith('@') ? w.guestPos(at.slice(1)) : w[at];
  w.player.position.set(o.x, 0, o.z + dz); w.player.facing = o.f ?? Math.PI; w.player.root.rotation.y = w.player.facing; w.rig.snap();
}, [at, dz]);
const go = async (p, w) => { await p.evaluate((w) => window.__farm.go(w), w); await p.waitForFunction((w) => window.__farm.where === w && !window.__farm.switching, w, { timeout: 12000 }); await p.waitForTimeout(300); };
const quiet = async (p) => { for (let k = 0; k < 40 && (await p.evaluate(() => window.__farm.dialogOpen)); k++) { await p.evaluate(() => (window.__farm.hasChoices ? window.__farm.choose(0) : window.__farm.advance())); await p.waitForTimeout(100); } };

async function gez(view, level, season) {
  const dir = `${OUT}/${view}-sv${level}-${season}${saat ? '-s' + opt('saat')[0] : ''}`;
  mkdirSync(dir, { recursive: true });
  const [b, p] = await browserPage(view);
  let n = 0;
  const shot = async (name, wait = 600) => { await p.waitForTimeout(wait); await p.screenshot({ path: `${dir}/${name}.png` }); n++; };
  try {
    await open(p, level, season);
    for (const [name, at] of Object.entries(DIS)) if (!only || only.includes(name)) { await put(p, at, at === 'tentPos' || at === 'traderPos' ? 1.2 : 0); await shot(name); }
    for (const id of MISAFIR) if ((!only || only.includes(id)) && (await p.evaluate((id) => window.__farm.guests.includes(id), id))) { await put(p, '@' + id, 1.4); await shot(id); }
    for (const [room, spots] of Object.entries(IC)) {
      const list = Object.entries(spots).filter(([n]) => !only || only.includes(n) || only.includes(room));
      if (!list.length || (room === 'dairy' && level < 5)) continue;
      await go(p, room); await quiet(p);
      for (const [name, at] of list) { await put(p, at, at === 'ninePos' ? 1.5 : at === 'trapdoor' ? 0.9 : 0); await shot(name); }
    }
  } catch (e) { console.log(`${dir}: ${e.stack}`); } finally { await b.close(); }
  console.log(`${dir}: ${n} görüntü`);
}

/** Hareketler: her biri [hazırla, başlat, kare sayısı, ara (ms)]. */
const FILM = {
  yuru: { sv: 16, at: [0, 3, 0], run: () => window.__farm.walkTo(-9, 4), n: 12, ms: 80 },
  kucak: { sv: 16, at: [0, 3, 0], pre: () => { const g = window.__farm.game; g.state.basket = { pumpkin: 3, wheat: 8, egg: 3, milk: 4 }; g.touch(); }, run: () => window.__farm.walkTo(-9, 4), n: 12, ms: 80 },
  ek: { sv: 16, tarla: 'bos', run: () => window.__farm.action(), n: 12, ms: 80 },
  topla: { sv: 16, tarla: 'olgun', run: () => window.__farm.action(), n: 14, ms: 80 },
  kes: { sv: 16, agac: true, run: () => window.__farm.action(), again: 8, n: 32, ms: 80 },
  yumurta: { sv: 16, at: 'coop', pre: () => { const s = window.__farm.game.state; s.coop.startedAt = 1; }, run: () => window.__farm.action(), n: 14, ms: 80 },
  sag: { sv: 29, room: 'dairy', inek: 0, run: () => window.__farm.action(), n: 18, ms: 120 },
  sat: { sv: 16, at: 'market', run: () => document.querySelector('[data-action^="sell"]')?.click() ?? window.__farm.action(), n: 14, ms: 80 },
  seviye: { sv: 16, at: [0, 3, 0], run: () => window.__farm.game.gainXp(3000), n: 18, ms: 120 },
  insa: { sv: 29, at: 'jam', pre: () => { const s = window.__farm.game.state; s.factories.jam.built = false; s.coins = 99999; s.wood = 99; s.level = Math.max(s.level, 34); window.__farm.game.touch(); }, run: () => { window.__farm.action(); document.querySelector('[data-build]')?.click(); }, n: 24, ms: 120 },
  kumes: { sv: 16, at: 'coop', pre: () => { const s = window.__farm.game.state; s.coop.level = 2; s.coins = 99999; s.wood = 99; s.gems = 50; s.level = 30; window.__farm.game.touch(); }, run: () => { window.__farm.game.upgradeCoop?.(); }, n: 24, ms: 120 },
  otur: { sv: 16, at: [0, 3, 0], run: () => {}, n: 30, ms: 1000 },
  konus: { sv: 38, at: '@diken', dz: 1.4, run: () => window.__farm.action(), n: 14, ms: 160 },
  kapi: { sv: 16, at: 'door', run: () => window.__farm.action(), n: 14, ms: 80 },
};
async function film(name) {
  const F = FILM[name], dir = `${OUT}/film/${name}`;
  mkdirSync(dir, { recursive: true });
  const view = opt('ekran', 'm390')[0];
  const [b, p] = await browserPage(view);
  try {
    await open(p, F.sv, opt('mevsim', 'summer')[0]);
    if (F.pre) await p.evaluate(F.pre);
    if (F.room) { await go(p, F.room); await quiet(p); }
    if (F.inek !== undefined) await p.evaluate((i) => { const w = window.__farm, c = w.cowFront[i]; w.game.state.dairy.cows[i].startedAt = 1; w.player.position.set(c.x, 0, c.z); w.rig.snap(); }, F.inek);
    if (F.agac) await p.evaluate(() => { const w = window.__farm, t = w.trees[0]; w.game.state.trees[0].cutAt = 0; w.player.position.set(t.x + 1.2, 0, t.z + 0.7); w.rig.snap(); });
    if (F.tarla) await p.evaluate((k) => { const w = window.__farm, q = w.plots[0], t = w.game.state.plots[0]; t.cropId = k === 'bos' ? null : 'pumpkin'; t.plantedAt = 1; w.game.touch(); w.player.position.set(q.x, 0, q.z + 1.1); w.rig.snap(); }, F.tarla);
    if (F.at) await put(p, F.at, F.dz ?? 0);
    await p.waitForTimeout(900);
    const c = await p.evaluate(() => { const w = window.__farm, q = w.player.position; return w.screenOf({ x: q.x, y: 1, z: q.z }); });
    const [W, H] = VIEWS[view];
    const clip = { x: Math.max(0, Math.min(W - 300, c.x - 150)), y: Math.max(0, Math.min(H - 340, c.y - 200)), width: 300, height: 340 };
    await p.screenshot({ path: `${dir}/00.png`, clip });
    await p.evaluate(F.run);
    // Yavaş makinede de gerçek hareket görünsün: oyun 0,04 sn'lik adımlarla elle ilerletilir.
    for (let i = 1; i <= F.n; i++) { await p.evaluate((n) => { for (let k = 0; k < n; k++) window.__farm.step(0.04); }, Math.max(1, Math.round(F.ms / 40))); await p.waitForTimeout(40); if (F.again && i % F.again === 0) await p.evaluate(F.run); await p.screenshot({ path: `${dir}/${String(i).padStart(2, '0')}.png`, clip }); }
  } catch (e) { console.log(`film ${name}: ${e.stack}`); } finally { await b.close(); }
  console.log(`film ${name}`);
}

const jobs = [];
if (opt('film')) for (const n of opt('film')[0] === 'hepsi' ? Object.keys(FILM) : opt('film')) jobs.push(() => film(n));
else for (const v of opt('ekran', 'm390')) for (const l of opt('seviye', '1,16,40')) for (const m of opt('mevsim', 'summer')) jobs.push(() => gez(v, Number(l), m));
await Promise.all(Array.from({ length: Number(process.env.JOBS ?? 2) }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await j(); }));
await server?.close();
process.exit(0);
