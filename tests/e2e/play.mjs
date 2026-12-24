// Oynanış testi: bot oyunu Chromium'da oynar ve ekran görüntüleri alır (build/screens).
// Kullanım: `npm run build && npm run e2e`. Test birbirinden bağımsız bölümlere ayrılır, bölümler aynı anda çalışır.
//   ONLY=mobile|desktop   tek görünüm        PART=temel,dostluk   yalnız bu bölümler
//   JOBS=3                aynı anda kaç iş   ilk argüman: hazır bir sunucu adresi (yoksa `dist` yayınlanır)
import { createRequire } from 'node:module';
// Playwright bu ortamda global kurulu; yerelde `npm i -D playwright` yeterli.
const { chromium } = createRequire(import.meta.url)('playwright');
import { mkdirSync, readFileSync } from 'node:fs';
import { serve } from './server.mjs';

const server = process.argv[2] ? null : await serve();
const url = process.argv[2] ?? server.url;
const out = 'build/screens';
mkdirSync(out, { recursive: true });
const VIEWS = { mobile: [{ width: 390, height: 844 }, true], desktop: [{ width: 1280, height: 720 }, false] };
const PARTS = ['temel', 'ciftlik', 'vadi', 'mevsim', 'dostluk', 'gecis'];
const errors = [];
/** Beklemelerin üst sınırı. Geçen adımı yavaşlatmaz; makine başka işlerle doluyken sahte hata çıkmasın diye bol tutulur. */
const SURE = 45000;

/** Bölümün başlangıç kaydı: temiz oyundan sonra, sayfa yenilenmeden önce state'e uygulanır. */
const SEEDS = {
  ciftlik: (s) => { s.coins = 1021; s.upgrades.basket = 1; s.hearts = 1; s.quest.index = 1; s.quest.status = 'active'; },
  vadi: (s) => { s.level = 25; s.coins = 1500; s.upgrades.basket = 1; s.quest.index = 1; s.quest.status = 'active'; s.coop.level = 1; },
  mevsim: (s) => { s.level = 26; s.coins = 1500; s.upgrades.basket = 6; s.coop.level = 1; },
  dostluk: (s) => { s.level = 26; s.coins = 1500; s.upgrades.basket = 6; s.coop.level = 1; },
  gecis: (s) => { s.level = 21; s.xp = 0; s.coins = 1500; s.upgrades.basket = 3; s.quest.index = 1; s.quest.status = 'active'; },
};

async function run(name, part) {
  const [viewport, isMobile] = VIEWS[name];
  const tag = `${name}/${part}`;
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    await play();
  } catch (e) {
    e.message = `${tag}: ${e.message}`;
    throw e;
  } finally {
    await browser.close();
  }

  async function play() {
  const t0 = Date.now();
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile, hasTouch: isMobile });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${tag}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${tag}: ${m.text()}`); });
  let s;
  if (part === 'temel') {
    // Açılış ekranı: iki kayıt kartı; test kaydı seçilir.
    await page.goto(url + '?debug');
    await page.locator('.start-screen').waitFor({ timeout: SURE });
    if ((await page.locator('.slot-card').count()) !== 2) throw new Error('açılışta iki kayıt kartı olmalı');
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}/${name}-00-start-screen.png` });
    await page.locator('[data-slot="test"]').click();
    await page.waitForFunction(() => window.__farm);
    if (!(await page.locator('.slot-tag').count())) throw new Error('test kaydında TEST etiketi yok');
  }
  // Temiz test kaydıyla başla
  await page.goto(url + '?reset&debug&slot=test&nopop');
  await page.waitForFunction(() => window.__farm);
  if (SEEDS[part]) {
    await page.evaluate(`(${SEEDS[part]})(window.__farm.game.state); window.__farm.save();`);
    await page.goto(url + '?debug&slot=test&nopop');
    await page.waitForFunction(() => window.__farm);
  }
  await page.waitForTimeout(800);
  const shot = (n) => page.screenshot({ path: `${out}/${name}-${n}.png` });
  const walk = async (x, z) => {
    await page.evaluate(([x, z]) => window.__farm.walkTo(x, z), [x, z]);
    await page.waitForFunction(() => !window.__farm.walking, null, { timeout: 60000 });
    await page.waitForTimeout(300);
  };
  const state = () => page.evaluate(() => JSON.parse(JSON.stringify(window.__farm.game.state)));
  const act = async () => { await page.evaluate(() => window.__farm.action()); await page.waitForTimeout(150); };
  const f = (fn, a) => page.evaluate(fn, a);
  /** Diyaloğu sonuna kadar oynatır; seçenek çıkınca ilkini (kabul) seçer. */
  const joyHidden = () => page.evaluate(() => {
    const j = document.querySelector('.joy-base');
    return !j || getComputedStyle(j).opacity === '0';
  });
  const talkThrough = async (open = true) => {
    if (open) await act();
    await page.waitForFunction(() => window.__farm.dialogOpen, null, { timeout: SURE });
    if (!(await joyHidden())) throw new Error('diyalog açıkken joystick görünüyor');
    let closedFor = 0;
    for (let k = 0; k < 80 && closedFor < 3; k++) {
      const st = await f(() => ({ open: window.__farm.dialogOpen, ch: window.__farm.hasChoices }));
      if (!st.open) { closedFor++; await page.waitForTimeout(150); continue; }
      closedFor = 0;
      if (st.ch) { await shot('dialog-choice'); await f(() => window.__farm.choose(0)); await page.waitForTimeout(250); continue; }
      await f(() => window.__farm.advance());
      await page.waitForTimeout(100);
      await f(() => window.__farm.advance());
      await page.waitForTimeout(100);
    }
  };
  const enterHouse = async () => {
    const d = await f(() => window.__farm.door);
    await walk(d.x, d.z);
    const t = await f(() => window.__farm.target());
    if (t?.kind !== 'door') throw new Error(`kapı hedeflenmedi: ${JSON.stringify(t)}`);
    await page.locator('[data-action="enter"]').click();
    await page.waitForFunction(() => window.__farm.inside && !window.__farm.switching, null, { timeout: SURE });
    await page.waitForTimeout(300);
  };
  const exitHouse = async () => {
    const e = await f(() => window.__farm.exit);
    await walk(e.x, e.z);
    await act();
    await page.waitForFunction(() => !window.__farm.inside && !window.__farm.switching, null, { timeout: SURE });
    await page.waitForTimeout(300);
  };
  const talkToNine = async () => {
    const n = await f(() => window.__farm.ninePos);
    await walk(n.x, n.z + 1.5);
    const t = await f(() => window.__farm.target());
    if (t?.kind !== 'nine') throw new Error(`Nine hedeflenmedi: ${JSON.stringify(t)}`);
    await talkThrough();
  };

  const reloaded = async () => {
    await page.waitForFunction(() => window.__farm && !window.__farm.switching, null, { timeout: SURE });
    await page.waitForTimeout(900);
  };
  const admin = async (a) => {
    await page.locator('.admin-btn').click();
    await page.locator('.admin-panel').waitFor({ timeout: SURE });
    await page.locator(`[data-a="${a}"]`).click();
  };
  const closeModal = async () => {
    await page.locator('.modal-back .close').click();
    await page.waitForFunction(() => !window.__farm.modalOpen, null, { timeout: SURE });
  };

  if (part === 'temel') {
    await shot('01-start');
    // Yeni oyuncu: karakterin yanında mantar evi gösteren yön oku olmalı.
    if (!(await page.evaluate(() => window.__farm.compassVisible))) throw new Error('yön oku görünmüyor');

    // Joystick: yalnızca ekranın alt %40'lık bölgesinde çalışır.
    const pos = () => page.evaluate(() => ({ x: window.__farm.player.position.x, z: window.__farm.player.position.z }));
    const drag = async (y) => {
      const x = viewport.width / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x, y - 50, { steps: 5 });
      await page.waitForTimeout(400);
      await page.mouse.up();
      await page.waitForTimeout(300);
    };
    const p0 = await pos();
    await drag(viewport.height * 0.3); // üst bölge: hareket olmamalı
    const p1 = await pos();
    if (Math.abs(p1.z - p0.z) > 0.05) throw new Error('üst bölgede sürüklemek karakteri yürüttü');
    await drag(viewport.height * 0.8); // alt bölge: ileri (kuzeye) yürümeli
    const p2 = await pos();
    if (!(p2.z < p1.z - 0.5)) throw new Error(`alt bölgedeki joystick çalışmadı: ${JSON.stringify([p1, p2])}`);

    // Mantar eve gir, Nane Nine ile konuş, ilk görevi kabul et.
    await enterHouse();
    await shot('01c-inside');
    await talkToNine();
    s = await state();
    if (s.quest.index !== 0 || s.quest.status !== 'active') throw new Error(`ilk görev kabul edilmedi: ${JSON.stringify(s.quest)}`);
    await shot('01d-quest-accepted');
    await exitHouse();

    // Butonlar tarlanın üstünde çıkmalı; ilk ekimi gerçek butona tıklayarak yap.
    {
      const p = await page.evaluate(() => window.__farm.plots[0]);
      await walk(p.x, p.z);
      const btn = page.locator('[data-action="plant-wheat"]');
      await btn.waitFor();
      const box = await btn.boundingBox();
      const plotScreen = await page.evaluate(() => window.__farm.screenOf(window.__farm.plots[0]));
      if (Math.abs(box.x + box.width / 2 - plotScreen.x) > 60 || box.y + box.height > plotScreen.y) {
        throw new Error(`buton tarlanın üstünde değil: ${JSON.stringify({ box, plotScreen })}`);
      }
      await shot('01b-near-plot');
      await btn.click();
      await page.waitForTimeout(200);
    }
    // Kalan 2 tarlaya buğday ek
    for (const i of [1, 2]) {
      const p = await page.evaluate((i) => window.__farm.plots[i], i);
      await walk(p.x, p.z);
      await act();
    }
    await page.waitForTimeout(400);
    await shot('02-planted');
    s = await state();
    if (s.coins !== 14) throw new Error(`ekimden sonra 14 altın bekleniyordu: ${s.coins}`);
    if (s.quest.status !== 'ready') throw new Error(`3 ekimden sonra görev hazır olmalıydı: ${JSON.stringify(s.quest)}`);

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

    // Pazar: çantayı aç, buğdayı tezgâha sürükle → yalnızca buğday satılır, havuç kalır.
    const m = await page.evaluate(() => window.__farm.market);
    // Bot düz yürür: tezgâhın içinden geçmeye çalışıp panoyla arasına sıkışmasın diye doğusundan dolaş.
    await walk(m.x + 3, m.z - 2.5);
    await walk(m.x, m.z);
    await page.waitForTimeout(200);
    await shot('06-market');
    await f(() => { window.__farm.game.state.basket.carrot = 2; });
    await page.locator('[data-action="bag"]').click();
    await page.locator('.bag-stall').waitFor({ timeout: SURE });
    // Panel büyüyerek açılır: kutucuğun yeri animasyon bitince ölçülür.
    await f(() => Promise.all(document.getAnimations().filter((x) => x.effect?.target?.closest?.('.modal-back') && x.effect.getComputedTiming().iterations !== Infinity).map((x) => x.finished.catch(() => {}))).then(() => 0));
    {
      const tile = await page.locator('.bag-tile[data-id="wheat"]').boundingBox();
      const stall = await page.locator('.bag-stall').boundingBox();
      await page.mouse.move(tile.x + tile.width / 2, tile.y + tile.height / 2);
      await page.mouse.down();
      await page.mouse.move(tile.x + tile.width / 2 + 10, tile.y + tile.height / 2 + 10, { steps: 3 });
      await page.mouse.move(stall.x + stall.width / 2, stall.y + stall.height / 2, { steps: 8 });
      await shot('06b-bag-drag');
      await page.mouse.up();
    }
    await page.waitForTimeout(900);
    await shot('07-sold');
    s = await state();
    if (s.coins !== 14 + 27 || s.basket.wheat || s.basket.carrot !== 2) throw new Error(`çantadan yalnızca buğday satılmalıydı: ${s.coins} ${JSON.stringify(s.basket)}`);
    // Havuca dokun → adet seçici; 1 tane sat.
    await page.locator('.bag-tile[data-id="carrot"]').click();
    await page.locator('[data-sell-one]').waitFor({ timeout: 2000 });
    await page.locator('.bs-b[data-q="-1"]').click();
    await page.locator('[data-sell-one]').click();
    await page.waitForTimeout(500);
    s = await state();
    if (s.basket.carrot !== 1) throw new Error(`1 havuç satılmalıydı: ${JSON.stringify(s.basket)}`);
    await f(() => { delete window.__farm.game.state.basket.carrot; window.__farm.game.state.coins = 41; });
    await page.locator('.modal-back .close').click();
    await page.waitForTimeout(300);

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

    await page.click('.close');
    await page.waitForTimeout(300);

    // Ağaç kes: baltayla 3 vuruş → devrilir, 3 odun.
    {
      const t = await f(() => window.__farm.trees[0]);
      await walk(t.x + 1.4, t.z + 0.3);
      const tg = await f(() => window.__farm.target());
      if (tg?.kind !== 'tree') throw new Error(`ağaç hedeflenmedi: ${JSON.stringify(tg)}`);
      await page.locator('[data-action="chop0"]').waitFor();
      await shot('10a-tree');
      // Yavaş (yazılımsal) GPU'da kare süresi uzar; vuruşlar arası bekleme süresi oyun zamanıyla işler.
      for (let k = 0; k < 12 && !(await f(() => window.__farm.game.state.trees[0].choppedAt)); k++) {
        await act();
        await page.waitForTimeout(500);
      }
      await page.waitForTimeout(500);
      await shot('10b-felled');
      s = await state();
      if (s.wood !== 3 || !s.trees[0].choppedAt) throw new Error(`ağaç kesilemedi: wood=${s.wood} ${JSON.stringify(s.trees[0])}`);
      await page.waitForTimeout(1200);
    }

    // Nine'ye dön: ödülü al, sıradaki görevi kabul et.
    await enterHouse();
    await talkToNine();
    s = await state();
    if (s.quest.index !== 1 || s.quest.status !== 'active' || s.hearts !== 1 || s.coins !== 21 + 15) {
      throw new Error(`görev ödülü alınamadı: ${JSON.stringify({ q: s.quest, hearts: s.hearts, coins: s.coins })}`);
    }
    await shot('10c-reward');
    {
      // İlk gün hikâye görevleri art arda: Nine 3 görevden sonra dinlenmeye geçmemeli.
      const r = await f(() => {
        const g = window.__farm.game;
        const snap = JSON.stringify(g.state);
        const out = [];
        for (let k = 0; k < 4; k++) { g.state.quest.status = 'ready'; g.claimQuest(); out.push(g.giverStatus()); g.acceptQuest(); }
        Object.assign(g.state, JSON.parse(snap));
        return out;
      });
      if (r.includes('resting')) throw new Error(`hikâyede Nine dinlenmeye geçti: ${r}`);
    }
    await exitHouse();

    // Efektler dinlenme durumuna dönmeli (game-feel): tween kalmamalı, sarsıntı bitmeli, ölçekler 1.
    const calm = () => page.evaluate(() => {
      const f = window.__farm;
      return { tweens: f.tweens(), shaking: f.shaking(), hop: f.player.root.children[0].scale.toArray() };
    });
    let rest;
    for (let k = 0; k < 20; k++) {
      await page.waitForTimeout(500);
      rest = await calm();
      if (rest.tweens === 0 && !rest.shaking) break;
    }
    if (rest.tweens !== 0 || rest.shaking || rest.hop.some((v) => Math.abs(v - 1) > 1e-6)) {
      throw new Error(`efektler dinlenmeye dönmedi: ${JSON.stringify(rest)}`);
    }

    // GPU bağlamı kaybolup geri gelince sahne yeniden çizilmeli (threejs-scene-setup).
    await page.evaluate(async () => {
      const r = window.__farm.renderer;
      r.forceContextLoss();
      await new Promise((res) => setTimeout(res, 300));
      r.forceContextRestore();
      await new Promise((res) => setTimeout(res, 800));
    });
    const calls = await page.evaluate(() => window.__farm.renderer.info.render.calls);
    if (!(calls > 0)) throw new Error('bağlam geri gelince çizim yapılmadı');
    await shot('10-context-restored');

    // Admin paneli: altın ekle, yarına atla. Sonra ek; yenileyince saat geri gitmemeli (bekleme süresi hatası).
    await page.locator('.admin-btn').click();
    await page.locator('.admin-panel').waitFor({ timeout: SURE });
    await shot('10d-admin');
    {
      const c0 = (await state()).coins;
      await page.locator('[data-a="coins1000"]').click();
      await page.waitForTimeout(200);
      if ((await state()).coins !== c0 + 1000) throw new Error('admin altın eklemedi');
      await page.locator('[data-a="day"]').click();
      await page.waitForTimeout(300);
      await page.locator('.modal-back .close').click();
      await f(() => window.__farm.game.plant(0, 'wheat'));
    }
    const before = await f(() => ({ clock: window.__farm.clock, left: window.__farm.plotLeft(0) }));
    if (!(before.left > 0)) throw new Error(`ekim yapılamadı: ${JSON.stringify(before)}`);

    // Kayıt: sayfayı yenileyince ilerleme kalmalı
    await page.evaluate(() => window.__farm.save());
    await page.goto(url + '?debug&slot=test&nopop');
    await page.waitForFunction(() => window.__farm);
    s = await state();
    if (s.upgrades.basket !== 1 || s.level < 1 || s.wood !== 3 || s.quest.index !== 1) throw new Error('kayıt yüklenmedi');
    {
      const after = await f(() => ({ clock: window.__farm.clock, left: window.__farm.plotLeft(0) }));
      if (after.clock < before.clock || !(after.left > 0 && after.left <= before.left && after.left > before.left - 60)) {
        throw new Error(`yenileyince bekleme süresi bozuldu: ${JSON.stringify({ before, after })}`);
      }
    }
  }

  if (part === 'ciftlik') {
    // Tavuk kümesi: seviye 8'de açılır (COOP_UNLOCK_LEVEL), kurulur, yumurta verir, toplanır.
    {
      await page.waitForTimeout(500);
      const c = await f(() => window.__farm.coop);
      await walk(c.x, c.z);
      const tg = await f(() => window.__farm.target());
      if (tg?.kind !== 'coop') throw new Error(`kümes hedeflenmedi: ${JSON.stringify(tg)}`);
      if (await page.locator('[data-action="coop-panel"]').count()) throw new Error('kümes seviye 8 olmadan açılmamalı');
      await f(() => { const s = window.__farm.game.state; s.level = 8; s.coins += 200; s.wood += 20; });
      await page.locator('[data-action="coop-panel"]').click();
      await page.locator('[data-coop]').click();
      await page.waitForTimeout(1200);
      s = await state();
      if (s.coop.level !== 1) throw new Error(`kümes kurulamadı: ${JSON.stringify(s.coop)}`);
      await shot('11-coop-built');
      await f(() => window.__farm.skip(95));
      await page.waitForTimeout(500);
      await page.locator('[data-action="collect"]').click();
      await page.waitForTimeout(900);
      await shot('12-eggs');
      s = await state();
      if (s.basket.egg !== 2) throw new Error(`2 yumurta bekleniyordu: ${JSON.stringify(s.basket)}`);
      await f(() => window.__farm.save());
      await page.goto(url + '?debug&slot=test&nopop');
      await page.waitForFunction(() => window.__farm);
      s = await state();
      if (s.coop.level !== 1 || s.basket.egg !== 2) throw new Error('kümes kaydı yüklenmedi');
    }

    // Mandıra: seviye 14'te açılır (DAIRY_UNLOCK_LEVEL); içeri girilir, inek başına ödenir, her inekten ayrı süt sağılır.
    {
      await page.waitForTimeout(400);
      const d = await f(() => window.__farm.dairy);
      await walk(d.x, d.z);
      const tg = await f(() => window.__farm.target());
      if (tg?.kind !== 'dairy') throw new Error(`mandıra hedeflenmedi: ${JSON.stringify(tg)}`);
      if (await page.locator('[data-action="enter-dairy"]').count()) throw new Error('mandıra seviye 14 olmadan açılmamalı');
      await f(() => { const s = window.__farm.game.state; s.level = 14; s.coins += 400; });
      await page.locator('[data-action="enter-dairy"]').click();
      await page.waitForFunction(() => window.__farm.where === 'dairy' && !window.__farm.switching, null, { timeout: SURE });
      await page.waitForTimeout(400);
      await shot('13-dairy');
      const cf = await f(() => window.__farm.cowFront);
      await walk(cf[0].x, cf[0].z);
      await page.locator('[data-action="buy-cow"]').click();
      await page.waitForTimeout(900);
      s = await state();
      if (s.dairy.cows.length !== 1) throw new Error(`inek alınamadı: ${JSON.stringify(s.dairy)}`);
      await f(() => window.__farm.skip(125));
      await page.waitForTimeout(400);
      await page.locator('[data-action="milk0"]').click();
      await page.waitForTimeout(900);
      await shot('14-milked');
      s = await state();
      if (s.basket.milk !== 2) throw new Error(`2 süt bekleniyordu: ${JSON.stringify(s.basket)}`);
      const ex = await f(() => window.__farm.dairyExit);
      await walk(ex.x, ex.z);
      await act();
      await page.waitForFunction(() => window.__farm.where === 'out' && !window.__farm.switching, null, { timeout: SURE });
    }

    // Sipariş panosu: seviye 3'te açılır; teslim edilen siparişin yerine biraz sonra yenisi gelir.
    {
      const b = await f(() => window.__farm.board);
      // Bot düz yürür: mantar evin batısından dolaşıp panonun önüne güneyden gel.
      await walk(-4.0, 0.5);
      await walk(0.8, 11.2);
      await walk(b.x, b.z);
      const tg = await f(() => window.__farm.target());
      if (tg?.kind !== 'board') throw new Error(`pano hedeflenmedi: ${JSON.stringify(tg)}`);
      await f(() => {
        const g = window.__farm.game;
        // Acil sipariş 5 dakikada süresi dolup boşalabilir (yavaş tarayıcıda): boşsa hemen yenisini getir,
        // acilse bu adım sürerken dolmasın diye süresini kaldır.
        const sl = g.board().slots[0];
        if (!sl.order) { sl.readyAt = 0; g.board(); }
        const o = sl.order;
        o.until = 0;
        for (const [id, n] of Object.entries(o.items)) {
          if (id === 'wood') g.state.wood += n;
          else g.state.basket[id] = (g.state.basket[id] ?? 0) + n;
        }
      });
      await page.locator('[data-action="board"]').click();
      await page.waitForFunction(() => window.__farm.boardOpen, null, { timeout: SURE });
      await page.waitForTimeout(400);
      await shot('14b-board');
      const before = (await state()).coins;
      await page.locator('[data-deliver="0"]').click();
      await page.waitForTimeout(900);
      s = await state();
      if (s.stats.orders !== 1 || s.board.slots[0].order || s.board.done !== 1 || !(s.coins > before)) {
        throw new Error(`sipariş teslim edilemedi: ${JSON.stringify({ stats: s.stats, slot: s.board.slots[0], coins: s.coins })}`);
      }
      await shot('14c-board-delivered');
      await page.locator('.modal-back .close').click();
      await page.waitForTimeout(300);
      if (await f(() => window.__farm.boardOpen)) throw new Error('pano kapanmadı');
      await walk(0.8, 11.2);
    }

    // Mantar evde sol üstteki görev kartları gizlenir, dışarıda geri gelir.
    {
      if (await f(() => window.__farm.questsHidden)) throw new Error('dışarıda görev kartları gizli olmamalı');
      await enterHouse();
      if (!(await f(() => window.__farm.questsHidden))) throw new Error('evde görev kartları gizlenmeli');
      await exitHouse();
      if (await f(() => window.__farm.questsHidden)) throw new Error('evden çıkınca görev kartları dönmeli');
    }
  }

  if (part === 'vadi') {
    // Misafir: seviye 26'da Postacı Diken gelir; tanışılır, ricası kabul edilir.
    {
      await f(() => { const g = window.__farm.game; g.state.level = 25; g.state.xp = 0; while (g.state.level < 26) g.gainXp(5); });
      // Seviye kartı kısa süre görünür: bölüm kartını beklerken kaçmasın diye beklemesi hemen başlar.
      const card = page.waitForFunction(() => {
        const all = [...document.querySelectorAll('.toast')];
        const lv = all.filter((t) => t.classList.contains('level-card'));
        return lv.some((t) => t.textContent.includes('Diken')) && { cards: lv.length, loose: all.filter((t) => !t.classList.contains('level-card') && t.textContent.includes('Diken')).length };
      }, null, { timeout: SURE, polling: 100 }).then((h) => h.jsonValue(), () => null);
      // Seviye 26: 5. bölüm kartı (Misafirler)
      await page.locator('.chapter-card').waitFor({ timeout: SURE });
      await page.waitForTimeout(400);
      await shot('14e-chapter-card');
      await page.locator('[data-ch-go]').click();
      await page.waitForTimeout(400);
      if (!(await f(() => window.__farm.guests)).includes('diken')) throw new Error('Diken gelmedi');
      const c = await card;
      if (c?.cards !== 1 || c.loose) throw new Error(`seviye kartı tek olmalı ve misafir onda yazmalı: ${JSON.stringify(c)}`);
      await shot('14d-level-card');
      const p = await f(() => window.__farm.guestPos('diken'));
      await walk(p.x + 0.9, p.z + 0.9);
      const tg = await f(() => window.__farm.target());
      if (tg?.kind !== 'guest' || tg.id !== 'diken') throw new Error(`Diken hedeflenmedi: ${JSON.stringify(tg)}`);
      await shot('15-guest');
      await talkThrough();
      s = await state();
      if (!s.guests.diken?.met || s.guests.diken.status !== 'active') throw new Error(`Diken'in ricası alınmadı: ${JSON.stringify(s.guests.diken)}`);
      await shot('16-guest-quest');
    }
    // Adanın Kalbi: evdeki kapaktan bodruma in, uyanış ikramını sun → köprü onarılır.
    {
      // Kalp seviye 20'de açılır (HEART_LEVEL).
      await f(() => { const g = window.__farm.game; g.state.level = Math.max(g.state.level, 20); g.state.coins = 3000; g.state.wood = 200; g.state.hearts = 6; g.state.upgrades.basket = 6;
        for (const [k, n] of Object.entries({ wheat: 12, carrot: 3, egg: 2 })) g.state.basket[k] = (g.state.basket[k] ?? 0) + n; });
      await enterHouse();
      const td = await f(() => window.__farm.trapdoor);
      await walk(td.x, td.z + 0.5);
      if ((await f(() => window.__farm.target()))?.kind !== 'trapdoor') throw new Error('bodrum kapağı hedeflenmedi');
      await shot('17-trapdoor');
      await page.locator('[data-action="cellar"]').click();
      await page.waitForFunction(() => window.__farm.where === 'basement' && !window.__farm.switching, null, { timeout: SURE });
      if (!(await f(() => window.__farm.questsHidden))) throw new Error('bodrumda görev kartları gizlenmeli');
      // İlk inişte Nine ile kısa sohbet.
      await page.waitForFunction(() => window.__farm.dialogOpen, null, { timeout: SURE });
      await shot('17b-basement-chat');
      await talkThrough(false);
      const hf = await f(() => window.__farm.heartFront);
      await walk(hf.x, hf.z);
      if ((await f(() => window.__farm.target()))?.kind !== 'heart') throw new Error('Kalp hedeflenmedi');
      await page.locator('[data-action="heart"]').click();
      await page.waitForFunction(() => window.__farm.panel === 'heart', null, { timeout: SURE });
      await shot('18-heart-panel');
      const before = await state();
      await page.locator('[data-offer="awaken|wheat"]').click();
      await page.waitForTimeout(200);
      s = await state();
      if (s.heart.given.awaken?.wheat !== 6 || s.basket.wheat !== before.basket.wheat - 6) throw new Error(`buğday bırakılmadı: ${JSON.stringify(s.heart)}`);
      await page.locator('[data-offer-all]').click();
      await page.waitForTimeout(600);
      s = await state();
      if (s.heart.total !== 1 || s.heartsSpent !== 2 || s.hearts !== before.hearts) throw new Error(`uyanış tamamlanmadı: ${JSON.stringify({ h: s.heart, spent: s.heartsSpent })}`);
      await shot('19-heart-awake');
      await page.locator('.modal-back .close').click();
      const be = await f(() => window.__farm.basementExit);
      await walk(be.x, be.z);
      await act();
      await page.waitForFunction(() => window.__farm.where === 'house' && !window.__farm.switching, null, { timeout: SURE });
      await exitHouse();
      await page.waitForTimeout(1600);
      if (!(await f(() => window.__farm.valleyOpen))) throw new Error('köprü onarılmadı');
    }

    // Arka Vadi: köprüden geç, değirmeni kur (seviye 21), un öğüt, topla.
    {
      for (const [x, z] of [[2.6, -4.2], [1.6, -11], [0.8, -17.4]]) await walk(x, z);
      await shot('20-bridge');
      for (const [x, z] of [[0.8, -25], [-3, -27]]) await walk(x, z);
      const mf = await f(() => window.__farm.factoryFront('mill'));
      await walk(mf.x, mf.z);
      const tg = await f(() => window.__farm.target());
      if (tg?.kind !== 'factory' || tg.id !== 'mill') throw new Error(`değirmen hedeflenmedi: ${JSON.stringify(tg)}`);
      await page.locator('[data-action="workshop"]').click();
      await page.waitForFunction(() => window.__farm.panel === 'workshop:mill', null, { timeout: SURE });
      await page.locator('[data-build]').click();
      await page.waitForTimeout(400);
      s = await state();
      if (!s.factories.mill.built) throw new Error('değirmen kurulmadı');
      // Kurunca panel kapanır, bina görünür; düğmeyle yeniden açılır.
      if (await f(() => window.__farm.panel)) throw new Error('kurulumdan sonra panel açık kaldı');
      await page.locator('[data-action="workshop"]').click();
      await page.waitForFunction(() => window.__farm.panel === 'workshop:mill', null, { timeout: SURE });
      const wheat = s.basket.wheat ?? 0;
      if (wheat < 6) throw new Error(`un için buğday yok: ${wheat}`);
      await page.locator('[data-start="flour"]').click();
      await page.waitForTimeout(200);
      await page.locator('[data-start="flour"]').click();
      await page.waitForTimeout(600);
      s = await state();
      if (s.factories.mill.queue.length !== 2 || (s.basket.wheat ?? 0) !== wheat - 6) throw new Error(`öğütme başlamadı: ${JSON.stringify(s.factories.mill)}`);
      await shot('21-mill-working');
      await f(() => window.__farm.skip(65));
      await page.waitForTimeout(400);
      await page.locator('[data-collect]').click();
      await page.waitForTimeout(700);
      s = await state();
      if (s.basket.flour !== 1 || s.factories.mill.queue.length !== 1) throw new Error(`un toplanmadı: ${JSON.stringify(s.basket)}`);
      await shot('22-mill-collected');
      await page.locator('.modal-back .close').click();
      await page.waitForTimeout(400);
      await shot('23-valley');
    }
  }

  if (part === 'mevsim') {
    // --- Faz 4: giriş takvimi, mevsim ve festival, tüccar, Defter ---
    {
      // Giriş takvimi (otomatik kartlar e2e'de kapalı; elle çağrılır)
      // Açılış kareleri sürerken istek yutulabilir: kart gelene kadar yinelenir.
      for (let k = 0; k < 20 && !(await page.locator('.login-card').count()); k++) {
        await f(() => window.__farm.popups());
        await page.waitForTimeout(500);
      }
      await page.locator('.login-card').waitFor({ timeout: SURE });
      await shot('24-login-card');
      const c0 = (await state()).coins;
      await page.locator('[data-login]').click();
      await page.waitForFunction(() => !window.__farm.modalOpen, null, { timeout: SURE });
      s = await state();
      if (s.login.total !== 1 || s.coins !== c0 + 60) throw new Error(`giriş ödülü alınmadı: ${JSON.stringify(s.login)}`);
      // Admin: mevsim ilkbahar, festival açık (ikisi de sayfayı yeniler)
      await admin('season');
      await reloaded();
      await admin('fest');
      await reloaded();
      s = await state();
      if (s.cal.season !== 'spring' || s.cal.fest !== true) throw new Error(`mevsim/festival ayarlanmadı: ${JSON.stringify(s.cal)}`);
      if (!(await f(() => window.__farm.tentUp))) throw new Error('festival çadırı kurulmadı');
      // Mevsim kartı
      await f(() => { window.__farm.game.state.cal.seen = ''; window.__farm.popups(); });
      await page.locator('.season-card').waitFor({ timeout: SURE });
      await shot('25-season-card');
      await page.locator('[data-season-go]').click();
      await page.waitForFunction(() => !window.__farm.modalOpen, null, { timeout: SURE });
      // Festival çadırına yürü
      await f(() => window.__farm.player.position.set(0, 0, 12.5));
      const tp = await f(() => window.__farm.tentPos);
      await walk(-8, 12.6);
      await walk(tp.x, tp.z);
      const tt = await f(() => window.__farm.target());
      if (tt?.kind !== 'tent') throw new Error(`çadır hedeflenmedi: ${JSON.stringify(tt)}`);
      await shot('26-festival-tent');
      await page.locator('[data-action="tent"]').click();
      await page.locator('.book-panel').waitFor({ timeout: SURE });
      await closeModal();
      await admin('festDone');
      await page.waitForTimeout(200);
      await closeModal();
      await page.locator('.book-btn').click();
      await page.locator('.book-panel').waitFor({ timeout: SURE });
      if ((await state()).fest.tokens < 20) throw new Error('festival jetonu eklenmedi');
      await page.locator('[data-fest-buy="hat"]').click();
      await page.waitForTimeout(400);
      s = await state();
      if (s.hat !== 'flower' || !s.hats.includes('flower')) throw new Error(`festival şapkası alınmadı: ${s.hat}`);
      await shot('27-book-festival');
      for (const [tab, n] of [['road', '27b-book-road'], ['album', '28-book-album'], ['mastery', '29-book-mastery'], ['badges', '30-book-badges']]) {
        await page.locator(`[data-tab="${tab}"]`).click();
        await page.waitForTimeout(300);
        await shot(n);
      }
      await closeModal();
      // Gezgin tüccar
      await admin('trader');
      await closeModal();
      await page.waitForFunction(() => window.__farm.traderHere, null, { timeout: SURE });
      const trp = await f(() => window.__farm.traderPos);
      await walk(-8, 12.6);
      await walk(trp.x, trp.z + 1.3);
      const tg = await f(() => window.__farm.target());
      if (tg?.kind !== 'trader') throw new Error(`tüccar hedeflenmedi: ${JSON.stringify(tg)}`);
      await shot('31-trader');
      await page.locator('[data-action="trader"]').click();
      await page.locator('.trader-panel').waitFor({ timeout: SURE });
      await f(() => { window.__farm.game.state.coins += 2000; window.__farm.game.touch(); });
      await page.waitForTimeout(300);
      await page.locator('[data-trade="0"]').click();
      await page.waitForTimeout(400);
      await shot('32-trader-panel');
      s = await state();
      if (!s.trader.bought.includes(0)) throw new Error(`tüccardan alınamadı: ${JSON.stringify(s.trader)}`);
      await closeModal();

    }
  }

  if (part === 'dostluk') {
    // Diken ile tanış, ricasını al (dostluk adımları tanışmış bir misafir ister).
    {
      const p = await f(() => window.__farm.guestPos('diken'));
      await walk(p.x + 0.9, p.z + 0.9);
      await talkThrough();
    }
    {
      // Ekim şeridi: çok ekin olunca yana kayar, en soldaki de ekilebilir.
      await f(() => { const g = window.__farm.game; Object.assign(g.state.plots[0], { cropId: null, plantedAt: 0 }); g.touch(); });
      const p0 = await f(() => window.__farm.plots[0]);
      await walk(p0.x, p0.z + 1.2);
      await page.locator('.btn-row .act[data-action^="plant-"]').first().waitFor({ timeout: SURE });
      const row = await f(() => { const r = document.querySelector('.btn-row'); return { cls: r.className, sw: r.scrollWidth, cw: r.clientWidth, n: r.querySelectorAll('[data-action^="plant-"]').length, names: r.querySelectorAll('.act-name').length }; });
      if (row.n < 6 || !row.cls.includes('scroll') || row.names !== row.n) throw new Error(`ekim şeridi kaydırılabilir değil: ${JSON.stringify(row)}`);
      if (isMobile && !(row.sw > row.cw)) throw new Error(`mobilde ekim şeridi taşmalı ve kaymalı: ${JSON.stringify(row)}`);
      await shot('33-plant-row');
      const first = page.locator('.btn-row [data-action^="plant-"]').first();
      await first.scrollIntoViewIfNeeded();
      const cropId = (await first.getAttribute('data-action')).slice(6);
      await first.click();
      await page.waitForTimeout(300);
      if ((await state()).plots[0].cropId !== cropId) throw new Error(`soldaki ekin ekilmedi: ${cropId}`);

      // Çanta neredeyse doluyken hasat: sığan kadarı alınır, kalanı tarlada bekler (46 çilek hatası).
      await f(() => {
        const g = window.__farm.game, s = g.state;
        Object.assign(s.plots[0], { cropId: null, plantedAt: 0, taken: 0 });
        s.basket = {}; s.basket.egg = window.__farm.basketCap() - 1;
        g.plant(0, 'wheat'); g.touch();
      });
      await f(() => window.__farm.skip(25));
      await page.waitForTimeout(400);
      await act();
      await page.waitForTimeout(500);
      s = await state();
      {
        const cap = await f(() => window.__farm.basketCap());
        const total = Object.values(s.basket).reduce((a, b) => a + b, 0);
        if (s.basket.wheat !== 1 || total !== cap || s.plots[0].cropId !== 'wheat' || !(s.plots[0].taken > 0)) {
          throw new Error(`kısmi hasat olmadı: ${JSON.stringify({ basket: s.basket, cap, plot: s.plots[0] })}`);
        }
      }
      await shot('33b-partial-harvest');
      await f(() => { const s = window.__farm.game.state; s.basket = {}; window.__farm.game.touch(); });
      await page.waitForTimeout(200);
      await act();
      await page.waitForTimeout(500);
      s = await state();
      if (!(s.basket.wheat >= 2) || s.plots[0].cropId) throw new Error(`kalan hasat alınmadı: ${JSON.stringify({ basket: s.basket, plot: s.plots[0] })}`);

      // Giyilen hediye: admin düğmesiyle atkı takılır; portrede ve 3D'de görünür, oyuncu da konuşur.
      await admin('wear');
      await page.waitForTimeout(300);
      await closeModal();
      if (!(await state()).worn.diken?.includes('scarf')) throw new Error('Diken atkıyı takmadı');
      const dp = await f(() => window.__farm.guestPos('diken'));
      await walk(dp.x + 0.2, dp.z + 1.4);
      if ((await f(() => window.__farm.target()))?.id !== 'diken') throw new Error('Diken hedeflenmedi (atkı)');
      await shot('34-diken-scarf-3d');
      await f(() => window.__farm.action());
      await page.waitForFunction(() => window.__farm.dialogOpen, null, { timeout: SURE });
      let sawYou = false, sawScarf = false;
      for (let k = 0; k < 30 && (await f(() => window.__farm.dialogOpen)); k++) {
        await page.waitForTimeout(350);
        const d = await f(() => ({ you: document.querySelector('.dialog')?.classList.contains('you'), html: document.querySelector('.dlg-portrait')?.innerHTML ?? '' }));
        if (d.you && !sawYou) { sawYou = true; await shot('35-player-line'); }
        if (!d.you && /<img [^>]*data-face="diken\|[^|"]*scarf/.test(d.html) && !sawScarf) { sawScarf = true; await shot('36-diken-scarf-portrait'); }
        const ch = page.locator('.dlg-choice').first();
        if (await ch.count()) await ch.click(); else await f(() => window.__farm.advance());
      }
      if (!sawYou) throw new Error('oyuncunun konuşma satırı görünmedi');
      if (!sawScarf) throw new Error('Diken portresinde atkı görünmedi');

      // Faz 5: dostluk — Diken'e hediye ver (tadı öğrenilir), kalpleri admin ile doldur, 3. kalp sahnesinde şapkayı tak.
      await f(() => { const g = window.__farm.game; g.state.basket = { strawberry: 3, cabbage: 1 }; g.touch(); });
      await admin('giftReset');
      await page.waitForTimeout(200);
      await closeModal();
      const pts0 = (await state()).friends.diken?.pts ?? 0;
      await walk(dp.x + 0.2, dp.z + 1.4);
      await page.locator('[data-action="gift"]').click();
      await page.waitForFunction(() => window.__farm.dialogOpen, null, { timeout: SURE });
      let gave = false;
      for (let k = 0; k < 30 && (await f(() => window.__farm.dialogOpen)); k++) {
        await page.waitForTimeout(300);
        const labels = await f(() => [...document.querySelectorAll('.dlg-choice')].map((b) => b.textContent));
        if (!gave && labels.some((l) => l.includes('Çilek'))) { await shot('37-gift-pick'); await page.locator('.dlg-choice', { hasText: 'Çilek' }).first().click(); gave = true; continue; }
        if (labels.length) await page.locator('.dlg-choice').first().click(); else await f(() => window.__farm.advance());
      }
      s = await state();
      if (JSON.stringify(s.friends.diken?.known) !== '["strawberry"]' || s.basket.strawberry !== 2) throw new Error(`hediye verilmedi: ${JSON.stringify(s.friends.diken)}`);
      if (s.friends.diken.pts < pts0 + 40) throw new Error(`sevdiği hediye puanı eklenmedi: ${pts0} → ${s.friends.diken.pts}`);
      for (let i = 0; i < 3; i++) { await admin('fr-diken'); await page.waitForTimeout(150); await closeModal(); }
      if ((await state()).friends.diken.pts < 450) throw new Error('admin kalp eklemedi');
      await act();
      await page.waitForFunction(() => window.__farm.dialogOpen, null, { timeout: SURE });
      let sawScene = false;
      for (let k = 0; k < 60 && (await f(() => window.__farm.dialogOpen)); k++) {
        await page.waitForTimeout(300);
        // Yazısı tek seferde okunur: iki ayrı bakış arasında çıkan düğme gözden kaçmasın.
        const label = await f(() => document.querySelector('.dlg-choice')?.textContent ?? '');
        if (label.includes('Hemen tak')) { sawScene = true; await shot('38-heart-scene'); }
        if (label) await page.locator('.dlg-choice').first().click(); else await f(() => window.__farm.advance());
      }
      s = await state();
      if (!sawScene || s.hat !== 'postcap' || s.friends.diken.seen < 3) throw new Error(`3. kalp sahnesi / şapka olmadı: ${JSON.stringify({ hat: s.hat, f: s.friends.diken })}`);
      await page.waitForTimeout(400);
      await shot('39-postcap');
      await page.locator('.book-btn').click();
      await page.locator('.book-panel').waitFor({ timeout: SURE });
      await page.locator('[data-tab="friends"]').click();
      await page.waitForTimeout(300);
      if (!(await page.locator('.fr-card').count())) throw new Error('Dostlar sekmesi boş');
      if (!(await page.locator('.fr-chip.lv', { hasText: 'Çilek' }).count())) throw new Error('öğrenilen hediye Defter\'de yok');
      await shot('40-book-friends');
      await closeModal();
      // Can dostu (5. kalp): olgun tarlayı kendiliğinden hasat edip yeniden eker.
      for (let i = 0; i < 2; i++) { await admin('fr-diken'); await page.waitForTimeout(150); await closeModal(); }
      await f(() => { const g = window.__farm.game; const p = g.state.plots[0]; g.state.basket = {}; g.state.coins += 500;
        p.unlocked = true; p.cropId = 'wheat'; p.plantedAt = 1; delete p.taken; g.touch(); });
      await page.waitForFunction(() => (window.__farm.game.state.basket.wheat ?? 0) > 0, null, { timeout: SURE });
      await page.waitForTimeout(300);
      await shot('41-best-friend-help');
      s = await state();
      if (!s.friends.diken.help || s.plots[0].cropId !== 'wheat') throw new Error(`can dostu yardım etmedi: ${JSON.stringify(s.friends.diken)}`);
    }
  }

  // Art arda dokunma, sekme gizlenmesi, panel açıkken hareket, kapıdan çıkış, araya giren kartlar, eski kayıt.
  if (part === 'gecis') {
    // Çift dokunuş: "Buğday ek"in ikincisi aynı yerde beliren "Hızlandır"a gidip elmas yakmaz.
    const pl = await f(() => window.__farm.plots[0]);
    await walk(pl.x, pl.z);
    await page.waitForTimeout(1000);
    await f(() => window.__farm.game.touch()); // seviyenin getirdiği rozet elmasları önce gelsin
    await page.waitForTimeout(300);
    let tried = false;
    for (let k = 0; k < 8 && !tried; k++) {
      const gems = (await state()).gems;
      // Yavaş makinede yeni düğme geç çizilebilir: yalnız 0,85 sn içinde yapılabilen ikinci dokunuş sayılır.
      const hit = await f(() => new Promise((res) => {
        const t0 = performance.now();
        document.querySelector('[data-action="plant-wheat"]').click();
        const look = () => {
          if (performance.now() - t0 > 850) return res(false);
          const b = document.querySelector('[data-action^="speed"]');
          if (!b) return setTimeout(look, 10);
          b.click();
          res(true);
        };
        look();
      }));
      s = await state();
      if (s.plots[0].cropId !== 'wheat') throw new Error('buğday ekilmedi');
      if (hit) {
        tried = true;
        if (s.gems < gems || (await f(() => window.__farm.plotLeft(0))) <= 0) throw new Error(`çift dokunuş elmas yaktı: ${gems} → ${s.gems}`);
      } else {
        await f(() => { const g = window.__farm.game; g.state.plots[0].cropId = null; g.touch(); });
        await page.waitForTimeout(1200);
      }
    }
    if (!tried) console.log(`${tag}: UYARI makine çok yavaş, çift dokunuş denenemedi`);
    // Defter: ✕'e çift dokunuş altta kalan düğmeyi yeniden açmaz; açan çift dokunuş perdeye gidip kapatmaz; Esc kapatır.
    await page.waitForTimeout(500);
    await f(() => { document.querySelector('.book-btn').click(); document.querySelector('.modal-back').click(); });
    if (!(await f(() => window.__farm.modalOpen))) throw new Error('paneli açan çift dokunuş onu geri kapattı');
    const at0 = await f(() => { const p = window.__farm.player.position; return [p.x, p.z]; });
    await page.keyboard.down('w'); await page.waitForTimeout(500); await page.keyboard.up('w');
    const at1 = await f(() => { const p = window.__farm.player.position; return [p.x, p.z]; });
    if (Math.hypot(at1[0] - at0[0], at1[1] - at0[1]) > 0.05) throw new Error('panel açıkken karakter yürüdü');
    await f(() => { document.querySelector('.modal-back .close').click(); document.querySelector('.book-btn').click(); });
    if (await f(() => window.__farm.modalOpen)) throw new Error('✕\'e çift dokunuş defteri yeniden açtı');
    await page.waitForTimeout(500);
    await page.locator('.book-btn').click();
    await page.keyboard.press('Escape');
    if (await f(() => window.__farm.modalOpen)) throw new Error('Esc paneli kapatmadı');
    // Fareyle basılan düğme seçili kalmaz: Boşluk oyundaki eylemi çalıştırır, defteri açmaz.
    await page.keyboard.press(' ');
    await page.waitForTimeout(300);
    if (await f(() => window.__farm.modalOpen)) throw new Error('Boşluk defteri yeniden açtı');
    // Ses düğmesi: tercih kayıttan ayrı durur.
    await page.waitForTimeout(400);
    await page.locator('.book-btn').click();
    await page.locator('.snd-btn').click();
    if ((await f(() => localStorage.getItem('ciftlik.sessiz'))) !== '1') throw new Error('ses kapatma saklanmadı');
    await page.locator('.snd-btn').click();
    await page.waitForTimeout(400);
    await closeModal();
    // Joystick basılıyken sekme gizlenirse karakter dönünce kendi yürümez.
    const vp = page.viewportSize();
    await page.waitForTimeout(400);
    await f(([w, h]) => {
      const c = document.getElementById('game');
      const o = { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: w / 2, clientY: h * 0.85 };
      c.dispatchEvent(new PointerEvent('pointerdown', o));
      window.dispatchEvent(new PointerEvent('pointermove', { ...o, clientY: h * 0.85 + 50 }));
    }, [vp.width, vp.height]);
    await page.waitForTimeout(500);
    const w0 = await f(() => window.__farm.player.position.z);
    await f(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForTimeout(400);
    const w1 = await f(() => window.__farm.player.position.z);
    await page.waitForTimeout(700);
    const w2 = await f(() => window.__farm.player.position.z);
    if (w1 - pl.z < 0.3 && w0 - pl.z < 0.3) throw new Error('joystick karakteri yürütmedi');
    if (Math.abs(w2 - w1) > 0.4) throw new Error(`sekme dönüşünde karakter kendi yürüyor: ${w1} → ${w2}`);
    // Kapı: iki kez hızlı basmak bir kez geçirir; çıkınca kapının önünde, evin dışında.
    const d = await f(() => window.__farm.door);
    await walk(d.x, d.z);
    await f(() => { window.__farm.action(); window.__farm.action(); });
    await page.waitForFunction(() => window.__farm.inside && !window.__farm.switching, null, { timeout: SURE });
    // Bölüm kartı konuşmanın ortasına girmez, bitince açılır.
    const n = await f(() => window.__farm.ninePos);
    await walk(n.x, n.z + 1.5);
    await act();
    await page.waitForFunction(() => window.__farm.dialogOpen, null, { timeout: SURE });
    await f(() => { const g = window.__farm.game; while (g.state.level < 26) g.gainXp(200); });
    await page.waitForTimeout(1200);
    if (await page.locator('.chapter-card').count()) throw new Error('bölüm kartı konuşmanın üstüne açıldı');
    await talkThrough(false);
    await page.locator('.chapter-card').waitFor({ timeout: SURE });
    await page.waitForTimeout(500);
    await shot('50-chapter-after-talk');
    await page.locator('[data-ch-go]').click();
    await page.waitForTimeout(400);
    await exitHouse();
    const o = await f(() => { const p = window.__farm.player.position, k = window.__farm.door; return { d: Math.hypot(p.x - k.x, p.z - k.z), t: window.__farm.target()?.kind }; });
    if (o.d > 1.2 || o.t !== 'door') throw new Error(`evden çıkınca kapının önünde olmalı: ${JSON.stringify(o)}`);

    // Sürüm 17'nin "Oyunum" kaydı: açılışta görünür, olduğu gibi yüklenir.
    const old = readFileSync('tests/fixtures/v17/sv38.json', 'utf8');
    await page.evaluate((t) => { window.__farm.game.state.level = 1; localStorage.setItem('ciftlik.save', t); }, old);
    await page.goto(url + '?debug&nopop');
    await page.locator('.start-screen').waitFor({ timeout: SURE });
    if (!(await page.locator('.slot-card', { hasText: '38' }).count())) throw new Error('eski kayıt açılış ekranında görünmüyor');
    await shot('51-old-save-start');
    await page.locator('[data-slot="main"]').click();
    await page.waitForFunction(() => window.__farm, null, { timeout: SURE });
    await page.waitForTimeout(1500);
    s = await state();
    const was = JSON.parse(old);
    for (const k of ['level', 'coins', 'gems', 'wood']) if (s[k] !== was[k]) throw new Error(`eski kayıt değişti: ${k} ${was[k]} → ${s[k]}`);
    if (JSON.stringify(s.basket) !== JSON.stringify(was.basket)) throw new Error('eski kaydın sepeti değişti');
    await shot('52-old-save-play');
    // Test araçları asıl kayıtta hiçbir yoldan yok: anahtar, FPS göstergesi (?debug), "Yarına atla", ?reset.
    if (await page.locator('.admin-btn, .admin-panel, .debug, .slot-tag').count()) throw new Error('asıl kayıtta test aracı görünüyor');
    // Gece yarısına az kaldıysa önce o geçsin: ortada gün değişirse Nine dinlenmez, yeni rica verir.
    await f(() => { const d = new Date(), left = 86400 - d.getHours() * 3600 - d.getMinutes() * 60 - d.getSeconds(); if (left < 180) window.__farm.skip(left + 5); });
    await page.waitForTimeout(600);
    await f(() => {
      const w = window.__farm, q = w.game.questState('nine');
      Object.assign(q, { status: 'new', done: 99, cur: undefined });
      return w.go('house');
    });
    await page.waitForFunction(() => window.__farm.inside && !window.__farm.switching, null, { timeout: SURE });
    if ((await f(() => window.__farm.game.giverStatus('nine'))) !== 'resting') throw new Error('Nine dinlenmede olmalıydı');
    const nn = await f(() => window.__farm.ninePos);
    await walk(nn.x, nn.z + 1.5);
    await act();
    await page.waitForFunction(() => window.__farm.dialogOpen, null, { timeout: SURE });
    let said = '';
    for (let k = 0, shut = 0; k < 90 && shut < 10 && !/keyfine bak/.test(said); k++) {
      const d = await f(() => ({ open: window.__farm.dialogOpen, text: document.querySelector('.dialog').textContent, labels: [...document.querySelectorAll('.dlg-choice')].map((b) => b.textContent) }));
      if (d.labels.some((l) => /test|Yarına atla/i.test(l))) throw new Error(`asıl kayıtta test seçeneği var: ${d.labels}`);
      if (d.open) { said += d.text; shut = 0; await f(() => (window.__farm.hasChoices ? window.__farm.choose(0) : window.__farm.advance())); } else shut++;
      await page.waitForTimeout(120);
    }
    if (!/keyfine bak/.test(said)) throw new Error(`Nine dinlenme cümlesini söylemedi: "${said.slice(0, 300)}"`);
    await page.waitForTimeout(1200); // seçenekler yazı bitince çıkar: son cümleden sonra da olmamalı
    if (await page.locator('.dialog.open .dlg-choice').count()) throw new Error('asıl kayıtta dinlenen Nine seçenek sunuyor');
    await page.goto(url + '?slot=main&reset&nopop');
    await page.waitForFunction(() => window.__farm, null, { timeout: SURE });
    if ((await f(() => window.__farm.game.state.level)) !== was.level) throw new Error('?reset asıl kaydı sildi');
    // Test kaydında araçlar yerinde.
    await page.goto(url + '?debug&slot=test&nopop');
    await page.waitForFunction(() => window.__farm, null, { timeout: SURE });
    await page.locator('.admin-btn').waitFor({ timeout: SURE });
    await f(() => localStorage.removeItem('ciftlik.save'));
  }

  // Asıl kayıt ("Oyunum") test kaydından etkilenmemeli.
  if (part !== 'gecis' && await f(() => localStorage.getItem('ciftlik.save'))) throw new Error('test oynanırken asıl kayıt yazıldı');
  const dbg = await page.textContent('.debug');
  s = await state();
  console.log(`${tag}: OK ${Math.round((Date.now() - t0) / 1000)}sn  coins=${s.coins} level=${s.level} xp=${s.xp}  [${(dbg ?? '').replace(/\n/g, ' ')}]`);
  await ctx.close();
}
}

const only = process.env.ONLY;
const want = process.env.PART?.split(',') ?? PARTS;
const jobs = Object.keys(VIEWS).filter((v) => !only || v === only).flatMap((v) => PARTS.filter((p) => want.includes(p)).map((p) => [v, p]));
const failed = [];
await Promise.all(Array.from({ length: Number(process.env.JOBS ?? 3) }, async () => {
  for (let j = jobs.shift(); j; j = jobs.shift()) await run(...j).catch((e) => { failed.push(e); console.log(`HATA ${e.stack}`); });
}));
await server?.close();
if (errors.length) console.log('KONSOL HATALARI:\n' + errors.join('\n'));
if (failed.length || errors.length) {
  console.log(`${failed.length} bölüm geçmedi: ${failed.map((e) => e.message).join(' | ')}`);
  process.exit(1);
}
console.log('Tüm oynanış adımları geçti.');
process.exit(0);
