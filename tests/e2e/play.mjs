// Oynanış testi: bot oyunu Chromium'da oynar ve ekran görüntüleri alır.
// Kullanım: önce `npx vite preview --port 4173`, sonra `node tests/e2e/play.mjs [url]`
import { createRequire } from 'node:module';
// Playwright bu ortamda global kurulu; yerelde `npm i -D playwright` yeterli.
const { chromium } = createRequire(import.meta.url)('playwright');
import { mkdirSync } from 'node:fs';

const url = process.argv[2] ?? 'http://localhost:4173/';
const out = 'build/screens';
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];

async function run(name, viewport, isMobile) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile, hasTouch: isMobile });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${name}: ${m.text()}`); });
  await page.goto(url + '?reset&debug');
  await page.waitForFunction(() => window.__farm);
  await page.waitForTimeout(800);
  const shot = (n) => page.screenshot({ path: `${out}/${name}-${n}.png` });
  const walk = async (x, z) => {
    await page.evaluate(([x, z]) => window.__farm.walkTo(x, z), [x, z]);
    await page.waitForFunction(() => !window.__farm.walking, null, { timeout: 15000 });
    await page.waitForTimeout(300);
  };
  const state = () => page.evaluate(() => JSON.parse(JSON.stringify(window.__farm.game.state)));
  const act = async () => { await page.evaluate(() => window.__farm.action()); await page.waitForTimeout(150); };

  await shot('01-start');
  // 3 tarlaya buğday ek
  for (const i of [0, 1, 2]) {
    const p = await page.evaluate((i) => window.__farm.plots[i], i);
    await walk(p.x, p.z);
    await act();
  }
  await page.waitForTimeout(400);
  await shot('02-planted');
  let s = await state();
  if (s.coins !== 14) throw new Error(`ekimden sonra 14 altın bekleniyordu: ${s.coins}`);

  await page.evaluate(() => window.__farm.skip(12));
  await page.waitForTimeout(600);
  await shot('03-growing');
  await page.evaluate(() => window.__farm.skip(12));
  await page.waitForTimeout(700);
  await shot('04-ripe');

  for (const i of [2, 1, 0]) {
    const p = await page.evaluate((i) => window.__farm.plots[i], i);
    await walk(p.x, p.z);
    await act();
    await page.waitForTimeout(250);
  }
  await page.waitForTimeout(700);
  await shot('05-harvested');
  s = await state();
  if (s.basket.wheat !== 9) throw new Error(`sepette 9 buğday bekleniyordu: ${JSON.stringify(s.basket)}`);

  const m = await page.evaluate(() => window.__farm.market);
  await walk(m.x, m.z);
  await page.waitForTimeout(200);
  await shot('06-market');
  await act();
  await page.waitForTimeout(900);
  await shot('07-sold');
  s = await state();
  if (s.coins !== 14 + 27) throw new Error(`satıştan sonra 41 altın bekleniyordu: ${s.coins}`);

  const sh = await page.evaluate(() => window.__farm.shop);
  await walk(sh.x, sh.z);
  await act();
  await page.waitForTimeout(500);
  await shot('08-shop');
  await page.click('[data-up="basket"]');
  await page.waitForTimeout(400);
  s = await state();
  if (s.upgrades.basket !== 1) throw new Error('sepet güçlendirmesi alınamadı');
  await shot('09-bought');

  // Kayıt: sayfayı yenileyince ilerleme kalmalı
  await page.evaluate(() => window.__farm.save());
  await page.goto(url + '?debug');
  await page.waitForFunction(() => window.__farm);
  s = await state();
  if (s.upgrades.basket !== 1 || s.level < 1) throw new Error('kayıt yüklenmedi');
  const dbg = await page.textContent('.debug');
  console.log(`${name}: OK  coins=${s.coins} level=${s.level} xp=${s.xp}  [${(dbg ?? '').replace(/\n/g, ' ')}]`);
  await ctx.close();
}

try {
  await run('mobile', { width: 390, height: 844 }, true);
  await run('desktop', { width: 1280, height: 720 }, false);
} finally {
  await browser.close();
}
if (errors.length) {
  console.log('KONSOL HATALARI:\n' + errors.join('\n'));
  process.exit(1);
}
console.log('Tüm oynanış adımları geçti.');
