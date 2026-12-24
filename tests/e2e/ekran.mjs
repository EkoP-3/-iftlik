// Ekran denetimi: her paneli, bildirimi ve konuşmayı dört ekran boyunda açar, görüntüsünü alır ve kendisi de ölçer:
// ekrandan taşan öğe, kesilen metin, 44 pikselden küçük dokunma alanı, birbirine binen arayüz parçaları.
//   npm run build && npm run ekran                              hepsi
//   EKRAN=m390,m360,yatay,masa  SAHNE=kalabalik,pazar,pano  npm run ekran
// Çıktı: build/ekran/<ekran>/<sahne>.png ve build/ekran/rapor.txt. Bulgu varsa çıkış kodu 1.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { serve } from './server.mjs';

/** safe: çentik ve ev çubuğu payı (üst, sağ, alt, sol). */
const VIEWS = {
  m390: { width: 390, height: 844, touch: true, safe: [47, 0, 34, 0] },
  m360: { width: 360, height: 640, touch: true, safe: [0, 0, 0, 0] },
  yatay: { width: 844, height: 390, touch: true, safe: [0, 47, 21, 47] },
  masa: { width: 1280, height: 720, touch: false, safe: [0, 0, 0, 0] },
};
const OUT = 'build/ekran';
const wantV = process.env.EKRAN?.split(',') ?? Object.keys(VIEWS);
const wantS = process.env.SAHNE?.split(',');
const server = process.env.URL ? null : await serve();
const base = process.env.URL ?? server.url;
const report = [];

/** Sayfada çalışan ölçüm: bulgu metinleri döner. */
function measure([st, sr, sb, sl]) {
  const W = innerWidth, H = innerHeight, out = [];
  const vis = (e) => { const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return r.width > 1 && r.height > 1 && c.visibility !== 'hidden' && c.display !== 'none' && +c.opacity > 0.05; };
  const name = (e) => `${e.className || e.tagName}`.toString().trim().split(/\s+/).slice(0, 3).join('.') + (e.textContent ? ` "${e.textContent.trim().replace(/\s+/g, ' ').slice(0, 28)}"` : '');
  const ui = document.getElementById('ui');
  const modal = ui.querySelector('.modal-back');
  const dialog = ui.querySelector('.dialog.open');
  const scope = modal ?? ui;
  const scroller = (e) => { for (let p = e.parentElement; p && p !== ui; p = p.parentElement) { const c = getComputedStyle(p); if (/(auto|scroll)/.test(c.overflowX + c.overflowY)) return p; } return null; };
  /** Öğenin görünen dikdörtgeni: yana kaydırılan şeridin dışında kalan kısmı sayılmaz. */
  const clip = (e) => {
    const r = e.getBoundingClientRect(), p = scroller(e)?.getBoundingClientRect();
    return p ? { left: Math.max(r.left, p.left), right: Math.min(r.right, p.right), top: Math.max(r.top, p.top), bottom: Math.min(r.bottom, p.bottom) } : r;
  };
  const inDialog = (e) => !dialog || modal || dialog.contains(e);
  // 1. Ekrandan taşma (kaydırılan kutunun içi sayılmaz) ve güvenli alan
  for (const e of scope.querySelectorAll('*')) {
    if (!vis(e) || e.closest('svg') || e.closest('.wlabel,.floater,.flyer,.joy-base,.joy-zone,.fade,.slot-tag,.dialog:not(.open),.quest-list.hidden')) continue;
    const r = e.getBoundingClientRect();
    if (scroller(e) || e.classList.contains('modal-back') || e === scope) continue;
    const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || e.tagName === 'BUTTON';
    if (!own) continue;
    if (r.left < sl - 1 || r.right > W - sr + 1 || r.top < st - 1 || r.bottom > H - sb + 1) out.push(`taşıyor: ${name(e)} [${[r.left, r.top, r.right, r.bottom].map(Math.round)}]`);
  }
  // 2. Kesilen metin
  for (const e of scope.querySelectorAll('*')) {
    if (!vis(e) || e.closest('svg') || e.closest('.dialog:not(.open),.quest-list.hidden')) continue;
    const c = getComputedStyle(e);
    if ((c.overflowX === 'hidden' || c.textOverflow === 'ellipsis') && e.scrollWidth > e.clientWidth + 2 && e.textContent.trim()) out.push(`kesik metin: ${name(e)} ${e.scrollWidth}>${e.clientWidth}`);
    // Kutusundan dışarı akan yazı
    for (const n of e.childNodes) if (n.nodeType === 3 && n.textContent.trim()) {
      const rg = document.createRange(); rg.selectNodeContents(n);
      const t = rg.getBoundingClientRect();
      const box = e.closest('.chip,.wk-chest small,.panel,.toast,.quest-card,.pill,.dlg-sheet,.act-cell,button,.bubble,.hint,.ctx-title,.up-row,.ord,.fr-card')?.getBoundingClientRect();
      if (box && !scroller(e)?.classList.contains('scroll') && (t.left < box.left - 2 || t.right > box.right + 2)) out.push(`kutudan taşan yazı: ${name(e)}`);
      const fs = parseFloat(c.fontSize);
      if (fs < 11.5) out.push(`küçük yazı ${fs}px: ${name(e)}`);
    }
  }
  // 3. Dokunma alanı (::after ile büyütülmüş alan da sayılır)
  for (const e of scope.querySelectorAll('button,[data-tab],.bag-tile')) {
    if (!vis(e) || !inDialog(e) || e.closest('.dialog:not(.open)')) continue;
    if (getComputedStyle(e).pointerEvents === 'none') continue;
    const r = e.getBoundingClientRect();
    const a = getComputedStyle(e, '::after');
    const grow = a.content !== 'none' && a.position === 'absolute' ? [parseFloat(a.width) || 0, parseFloat(a.height) || 0] : [0, 0];
    const w = Math.max(r.width, grow[0]), h = Math.max(r.height, grow[1]);
    if (w < 43.5 || h < 43.5) out.push(`küçük dokunma alanı ${Math.round(w)}×${Math.round(h)}: ${name(e)}`);
  }
  // 4. Birbirine binen parçalar
  if (!modal) {
    const groups = {
      seviye: '.level', gorev: '.quest-list:not(.hidden) .quest-card', gosterge: '.pill,.bag-btn,.book-btn', bildirim: '.toast', eylem: '.actions .act,.actions .ctx-title', ipucu: '.hint:not(:empty)', konusma: '.dialog.open .dlg-sheet,.dialog.open .dlg-portrait',
      balon: '.wlabel .bubble',
    };
    const rects = Object.entries(groups).flatMap(([g, sel]) => [...ui.querySelectorAll(sel)].filter(vis).filter((e) => { for (let p = e; p && p !== ui; p = p.parentElement) if (+getComputedStyle(p).opacity < 0.3) return false; return true; }).map((e) => ({ g, e, r: clip(e) })));
    for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
      const A = rects[i], B = rects[j];
      if (A.g === B.g) continue;
      if (dialog && A.g === 'gorev' && B.g === 'bildirim') continue; // konuşurken bildirim bilerek görev kartının üstüne kayar
      const ox = Math.min(A.r.right, B.r.right) - Math.max(A.r.left, B.r.left), oy = Math.min(A.r.bottom, B.r.bottom) - Math.max(A.r.top, B.r.top);
      if (ox > 4 && oy > 4) out.push(`biniyor: ${A.g} ${name(A.e)} × ${B.g} ${name(B.e)} (${Math.round(ox)}×${Math.round(oy)})`);
    }
    // Kayan ekim şeridinde ana eylem (en sağdaki) görünüyor mu
    const strip = ui.querySelector('.btn-row.scroll'), main = strip?.querySelector('.act-cell:last-child');
    if (main && main.getBoundingClientRect().right > strip.getBoundingClientRect().right + 4) out.push(`ana eylem şeridin dışında: ${name(main)}`);
    // Eylem düğmesi karakterin üstünde mi
    const f = window.__farm;
    if (f && !dialog) {
      const p = f.player.position, head = f.screenOf({ x: p.x, y: 1.5, z: p.z }), foot = f.screenOf({ x: p.x, y: 0, z: p.z });
      for (const e of ui.querySelectorAll('.actions .act')) {
        const r = e.getBoundingClientRect();
        if (r.left < head.x + 12 && r.right > head.x - 12 && r.top < foot.y - 6 && r.bottom > head.y + 6) out.push(`eylem karakteri örtüyor: ${name(e)}`);
      }
    }
  }
  return [...new Set(out)];
}


async function run(view) {
  const v = VIEWS[view];
  if (!wantS) rmSync(`${OUT}/${view}`, { recursive: true, force: true }); // eski sahneler yenilerle karışmasın
  mkdirSync(`${OUT}/${view}`, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: v.width, height: v.height }, hasTouch: v.touch, isMobile: v.touch, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => report.push(`${view} HATA ${e.message}`));
  await page.addInitScript(([t, r, b, l]) => {
    addEventListener('DOMContentLoaded', () => {
      const s = document.createElement('style');
      s.textContent = `:root{--safe-top:${t}px!important;--safe-right:${r}px!important;--safe-bottom:${b}px!important;--safe-left:${l}px!important}`;
      document.head.appendChild(s);
    });
  }, v.safe);
  const f = (fn, a) => page.evaluate(fn, a);
  const ready = async () => { await page.waitForFunction(() => window.__farm, null, { timeout: 60000 }); await page.waitForTimeout(500); };
  let n = 0;
  const shot = async (name, wait = 350) => {
    await page.waitForTimeout(wait);
    n++;
    if (!wanted(name)) return;
    await page.screenshot({ path: `${OUT}/${view}/${String(n).padStart(2, '0')}-${name}.png` });
    for (const x of await f(measure, v.safe)) report.push(`${view} ${name}: ${x}`);
  };
  const put = (x, z, fc) => f(([x, z, fc]) => { const w = window.__farm; w.player.position.set(x, 0, z); if (fc !== undefined) { w.player.facing = fc; w.player.root.rotation.y = fc; } w.rig.snap(); }, [x, z, fc]);
  const at = async (key, dz = 0, dx = 0) => { const p = await f((k) => { const w = window.__farm; const o = w[k]; return { x: o.x, z: o.z }; }, key); await put(p.x + dx, p.z + dz); };
  const close = async () => { const c = page.locator('.modal-back .close'); if (await c.count()) await c.first().click(); await page.waitForTimeout(250); };
  const go = async (w) => { await f((w) => window.__farm.go(w), w); await page.waitForFunction((w) => window.__farm.where === w && !window.__farm.switching, w, { timeout: 8000 }); await page.waitForTimeout(300); };
  const talk = async (max = 40) => { for (let k = 0; k < max && (await f(() => window.__farm.dialogOpen)); k++) { await f(() => (window.__farm.hasChoices ? window.__farm.choose(0) : window.__farm.advance())); await page.waitForTimeout(120); } };
  const wanted = (name) => !wantS || wantS.some((x) => x.startsWith(name) || name.startsWith(x));
  const step = async (name, fn) => { if (!wanted(name)) return; try { await fn(); } catch (e) { report.push(`${view} ${name}: SAHNE AÇILMADI ${e.message.split('\n')[0]}`); await close().catch(() => {}); } };

  // --- Açılış ve ilk dakikalar ---
  await page.goto(base);
  await page.waitForTimeout(1200);
  await shot('acilis');
  await page.goto(base + '?slot=test&nopop&reset');
  await ready();
  await shot('ilk-an');
  await step('ilk-konusma', async () => {
    await go('house');
    await at('ninePos', 1.4);
    await shot('ev-nine');
    await f(() => window.__farm.action());
    await page.waitForFunction(() => window.__farm.dialogOpen, null, { timeout: 8000 });
    await shot('ilk-konusma', 1200);
    for (let k = 0; k < 12 && !(await f(() => window.__farm.hasChoices)); k++) { await f(() => window.__farm.advance()); await page.waitForTimeout(200); }
    await shot('ilk-secenek', 700);
    await talk();
    await go('out');
    await shot('ilk-gorev');
    await f(() => { const p = window.__farm.plots[0]; window.__farm.player.position.set(p.x, 0, p.z + 1.1); window.__farm.rig.snap(); });
    await shot('ilk-tarla');
    await f(() => { window.__farm.action(); });
    await shot('ilk-ekim');
  });

  // --- Kalabalık oyun ortası: beş ricacı, dolu tarlalar, binalar ---
  await f(() => {
    const w = window.__farm, g = w.game, s = g.state;
    s.level = 33; s.xp = 300; s.coins = 128450; s.gems = 214; s.wood = 86; s.hearts = 42; s.upgrades.basket = 6; s.upgrades.speed = 2;
    s.quest.index = 30; s.quest.status = 'new';
    s.coop.level = 3; s.dairy.cows = Array.from({ length: 3 }, () => ({ startedAt: 1, waiting: 0 }));
    s.heart.total = 2; s.heart.visited = true;
    for (const k of Object.keys(s.factories)) s.factories[k].built = true;
    const crops = ['wheat', 'carrot', 'corn', 'strawberry', 'sunflower', 'lavender'];
    s.plots.forEach((q, i) => { q.unlocked = i < 7; if (i < 7) { q.cropId = i === 4 ? null : crops[i % crops.length]; q.plantedAt = i % 2 ? w.clock - 5000 : 1; } });
    s.basket = { wheat: 12, carrot: 7, corn: 3, egg: 4, milk: 2, flour: 1 };
    s.learned = ['market', 'shop', 'board'];
    for (const id of g.givers()) { const st = g.questState(id); st.met = true; if (st.status === 'new') g.acceptQuest(id); }
    g.touch(); w.save();
  });
  await page.goto(base + '?slot=test&nopop');
  await ready();
  await step('kalabalik', async () => {
    await put(0, 3);
    await shot('kalabalik', 700);
    await put(-2.2, -0.8);
    await shot('ev-onu');
    await f(() => { const w = window.__farm; w.game.gainXp(5000); });
    await shot('seviye-karti', 900);
    await page.waitForTimeout(5200);
    await close();
  });
  const spots = [['tarla-bos', 'plots', 4], ['tarla-buyuyen', 'plots', 1], ['tarla-olgun', 'plots', 0], ['tarla-kilitli', 'plots', 7]];
  for (const [name, , i] of spots) await step(name, async () => {
    await f((i) => { const p = window.__farm.plots[i]; window.__farm.player.position.set(p.x, 0, p.z + 1.1); window.__farm.rig.snap(); }, i);
    await shot(name, 500);
  });
  await step('agac', async () => { await f(() => { const t = window.__farm.trees[0]; window.__farm.player.position.set(t.x + 1.3, 0, t.z + 0.4); window.__farm.rig.snap(); }); await shot('agac', 500); });
  await step('pazar', async () => {
    await at('market'); await shot('pazar', 500);
    await f(() => document.querySelector('[data-action="bag"]').click()); await shot('canta-pazar', 500);
    await f(() => { const t = document.querySelector('.bag-tile'); const r = t.getBoundingClientRect(); const o = { bubbles: true, pointerId: 1, clientX: r.left + 9, clientY: r.top + 9 }; t.dispatchEvent(new PointerEvent('pointerdown', o)); t.dispatchEvent(new PointerEvent('pointerup', o)); window.dispatchEvent(new PointerEvent('pointerup', o)); });
    await shot('canta-adet', 400); await close();
  });
  await step('canta', async () => { await put(0, 3); await page.locator('.bag-btn').click(); await shot('canta-uzak', 400); await close(); });
  await step('dukkan', async () => { await at('shop'); await shot('dukkan-yani', 500); await f(() => window.__farm.action()); await shot('dukkan', 500); await close(); });
  await step('pano', async () => { await at('board'); await shot('pano-yani', 500); await f(() => window.__farm.action()); await shot('pano', 500); await close(); });
  await step('kumes', async () => { await at('coop'); await shot('kumes-yani', 500); await f(() => document.querySelector('[data-action="coop-panel"]').click()); await shot('kumes', 500); await close(); });
  await step('koprü', async () => { await at('bridge'); await shot('kopru', 500); });
  for (const id of ['mill', 'bakery', 'creamery', 'jam']) await step(id, async () => {
    await f((id) => { const p = window.__farm.factoryFront(id); window.__farm.player.position.set(p.x, 0, p.z); window.__farm.rig.snap(); }, id);
    await shot(`${id}-yani`, 500); await f(() => window.__farm.action()); await shot(`${id}`, 500); await close();
  });
  await step('mandira', async () => {
    await at('dairy'); await shot('mandira-kapi', 500);
    await go('dairy');
    await f(() => { const c = window.__farm.cowFront[0]; window.__farm.player.position.set(c.x, 0, c.z); window.__farm.rig.snap(); }); await shot('inek', 500);
    await f(() => { const c = window.__farm.cowFront[3]; window.__farm.player.position.set(c.x, 0, c.z); window.__farm.rig.snap(); }); await shot('inek-al', 500);
    await go('out');
  });
  await step('kalp', async () => {
    await go('house'); await at('trapdoor', 0.5); await shot('kapak', 500);
    await go('basement'); await talk(); await at('heartFront'); await talk(); await shot('kalp-yani', 500);
    await f(() => window.__farm.action()); await shot('kalp', 600); await close();
    await go('house'); await go('out');
  });
  // Defter
  for (const tab of ['fest', 'road', 'friends', 'album', 'mastery', 'badges']) await step(`defter-${tab}`, async () => { await f((t) => window.__farm.book(t), tab); await shot(`defter-${tab}`, 500); await close(); });
  await step('tuccar', async () => {
    await page.locator('.admin-btn').click(); await shot('admin', 400); await page.locator('[data-a="trader"]').click(); await close();
    await page.waitForFunction(() => window.__farm.traderHere, null, { timeout: 5000 });
    await at('traderPos', 1.3); await shot('tuccar-yani', 500); await f(() => window.__farm.trade()); await shot('tuccar', 500); await close();
  });
  // Kartlar
  await step('kartlar', async () => {
    await f(() => { const s = window.__farm.game.state; s.login.day = ''; window.__farm.popups(); }); await shot('giris-karti', 500);
    const c = page.locator('.modal-back button:not(.close)').last(); if (await c.count()) await c.click(); await page.waitForTimeout(300); await close();
    await f(() => { window.__farm.game.state.cal.seen = ''; window.__farm.popups(); }); await shot('mevsim-karti', 500);
    const d = page.locator('[data-season-go]'); if (await d.count()) await d.click(); await close();
  });
  // Misafir konuşmaları
  for (const id of ['diken', 'pamuk', 'virak', 'findik', 'bilge', 'mirnav']) await step(id, async () => {
    const indoor = id === 'pamuk' || id === 'bilge';
    if (indoor) await go('house');
    const p = await f((id) => { const p = window.__farm.guestPos(id); return { x: p.x, z: p.z, here: window.__farm.guests.includes(id) }; }, id);
    if (!p.here) { if (indoor) await go('out'); return report.push(`${view} ${id}: misafir ortada yok`); }
    await put(p.x + 0.3, p.z + 1.4); await shot(`${id}-yani`, 500);
    await f(() => window.__farm.action());
    await page.waitForFunction(() => window.__farm.dialogOpen, null, { timeout: 5000 });
    for (let k = 0; k < 12 && (await f(() => window.__farm.dialogOpen)) && !(await f(() => window.__farm.hasChoices)); k++) { await f(() => window.__farm.advance()); await page.waitForTimeout(150); }
    await shot(`${id}-konusma`, 700);
    await talk();
    if (indoor) await go('out');
  });
  await step('hediye', async () => {
    await f(() => { const g = window.__farm.game; g.state.basket = { strawberry: 3, cabbage: 1, wheat: 5, carrot: 5, corn: 5, egg: 4, milk: 4, flour: 2, bread: 1, cheese: 1 }; g.touch(); });
    const p = await f(() => { const p = window.__farm.guestPos('diken'); return { x: p.x, z: p.z }; });
    await put(p.x + 0.3, p.z + 1.4); await page.waitForTimeout(400);
    await f(() => document.querySelector('[data-action="gift"]').click());
    await page.waitForFunction(() => window.__farm.dialogOpen, null, { timeout: 5000 });
    for (let k = 0; k < 6 && !(await f(() => window.__farm.hasChoices)); k++) { await f(() => window.__farm.advance()); await page.waitForTimeout(150); }
    await shot('hediye-secimi', 600);
    await talk();
  });
  await browser.close();
  console.log(`${view}: ${n} sahne`);
}

const list = wantV.slice();
await Promise.all(Array.from({ length: Number(process.env.JOBS ?? 2) }, async () => { for (let v = list.shift(); v; v = list.shift()) await run(v).catch((e) => report.push(`${v} DURDU ${e.stack}`)); }));
await server?.close();
report.sort();
writeFileSync(`${OUT}/rapor.txt`, report.join('\n') + '\n');
console.log(`${report.length} bulgu → ${OUT}/rapor.txt`);
process.exit(report.length ? 1 : 0);
