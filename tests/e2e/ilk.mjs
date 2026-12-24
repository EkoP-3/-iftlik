// İlk dakikalar: hiçbir şey bilmeyen bir oyuncu. Yalnız ekrandaki oku izler, vardığı yerde öne çıkan düğmeye basar,
// konuşmaları okuyup ilk cevabı seçer; beklemek gerekiyorsa bekler. Ok ya da ipucu yanlışsa burada takılır.
//   npm run build && npm run ilk -- [ekran=m390] [adim=120] [gorev=6]
// Çıktı: build/ilk/<ekran>/NN-*.png ve gunluk.txt (her adımda ipucu, okun hedefi, basılan düğme, geçen oyun süresi).
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { serve } from './server.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(k + '='))?.slice(k.length + 1) ?? d;
const VIEWS = { m390: [390, 844, true], m360: [360, 640, true], yatay: [844, 390, true], masa: [1280, 720, false] };
const view = opt('ekran', 'm390'), LIMIT = Number(opt('adim', 140)), GOAL = Number(opt('gorev', 6));
const dir = `${process.env.CIKTI ?? 'build/ilk'}/${view}`;
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
const server = await serve();
const [width, height, touch] = VIEWS[view];
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch })).newPage();
const log = [];
const say = (t) => { log.push(t); console.log(t); };
p.on('pageerror', (e) => say('HATA ' + e.message));
let n = 0;
const shot = async (name) => { await p.screenshot({ path: `${dir}/${String(++n).padStart(2, '0')}-${name}.png` }); return n; };
const run = (sec, dt = 0.05) => p.evaluate(([k, dt]) => { for (let i = 0; i < k; i++) window.__farm.step(dt); }, [Math.round(sec / dt), dt]);
const look = () => p.evaluate(() => {
  const w = window.__farm, s = w.game.state, q = w.player.position;
  const btns = [...document.querySelectorAll('.actions .act')];
  return {
    ...w.guide, where: w.where, busy: w.switching, dialog: w.dialogOpen, choices: w.hasChoices,
    // Açık kart ya da panel: içindeki ana düğme.
    card: [...document.querySelectorAll('.modal-back')].some((e) => e.offsetParent) ? document.querySelector('.modal-back h2, .modal-back .title')?.textContent?.trim() || 'kart' : '',
    title: document.querySelector('.actions .ctx-title')?.textContent ?? '',
    btns: btns.map((e) => e.getAttribute('aria-label') + (e.classList.contains('disabled') ? ' (kapalı)' : '')),
    dist: w.guide.dest ? Math.hypot(w.guide.dest.x - q.x, w.guide.dest.z - q.z) : -1,
    at: [q.x, q.z], level: s.level, coins: s.coins, wood: s.wood, quest: w.game.questState('nine').index, status: w.game.questState('nine').status,
    basket: Object.values(s.basket).reduce((a, c) => a + c, 0), clock: w.clock,
    grow: Math.min(...w.plots.map((_, i) => w.plotLeft(i)).filter((x) => x > 0), Infinity),
  };
});

try {
  await p.goto(server.url);
  await p.waitForTimeout(600);
  await shot('acilis');
  await p.click('[data-slot="main"]', { timeout: 30000 });
  await p.waitForTimeout(150);
  await shot('perde');
  await p.waitForFunction(() => window.__farm, null, { timeout: 90000 });
  await p.waitForTimeout(1500);
  let last = '', idle = 0, played = 0, waited = 0;
  for (let i = 0; i < LIMIT; i++) {
    await run(0.4); played += 0.4;
    const v = await look();
    if (v.busy) continue;
    const sig = `${v.where}|${v.text}|${v.dest && [v.dest.x.toFixed(1), v.dest.z.toFixed(1)]}|${v.dialog}|${v.card}|${v.quest}${v.status}`;
    if (sig !== last) {
      await run(0.6); played += 0.6;
      const k = await shot(v.dialog ? 'konusma' : v.card ? 'kart' : 'yol');
      say(`${String(k).padStart(2, '0')} [${Math.round(played + waited)} sn] sv${v.level} ${v.coins} altın ${v.wood} odun · görev ${v.quest}/${v.status} · ${v.where}${v.dialog ? ' · KONUŞMA' : ''}${v.card ? ` · KART "${v.card}"` : ''} · ipucu "${v.text}" · ok ${v.dest ? `(${v.dest.x.toFixed(1)}, ${v.dest.z.toFixed(1)}) ${v.dist.toFixed(1)} m` : 'YOK'} · ${v.title} [${v.btns.join(', ')}]`);
      last = sig; idle = 0;
    } else idle++;
    if (v.quest >= GOAL) { say(`Hedef: ${GOAL}. görev bitti.`); break; }
    if (v.dialog) { await p.evaluate(() => (window.__farm.hasChoices ? window.__farm.choose(0) : window.__farm.advance())); await p.waitForTimeout(60); played += 2; continue; }
    if (v.card) {
      const done = await p.evaluate(() => { const all = [...document.querySelectorAll('.modal-back button')].filter((x) => x.offsetParent && !x.disabled && !x.classList.contains('cant')); const e = all.find((x) => x.classList.contains('buy')) ?? all.find((x) => x.classList.contains('close')) ?? all[0]; e?.click(); return e?.textContent?.trim() ?? ''; });
      say(`   kart düğmesi: "${done}"`);
      await p.waitForTimeout(450); await run(0.5); played += 3;
      // Alışverişten sonra paneli kapatır.
      if (done !== '✕') { await p.evaluate(() => document.querySelector('.modal-back .close')?.click()); await p.waitForTimeout(450); await run(0.3); }
      continue;
    }
    const near = v.dist >= 0 && v.dist < 2.6;
    if (v.dest && !near) {
      await p.evaluate((d) => window.__farm.walkTo(d.x, d.z), v.dest);
      const from = v.at;
      for (let k = 0; k < 24; k++) { await run(0.5); played += 0.5; if (!(await p.evaluate(() => window.__farm.walking))) break; const w = await look(); if (w.btns.length && w.dist < 3.4) break; }
      const w = await look();
      if (Math.hypot(w.at[0] - from[0], w.at[1] - from[1]) < 0.2 && !w.btns.length) say(`   YÜRÜYEMEDİ: ${JSON.stringify(w.at)}`);
    }
    const u = await look();
    const act = u.btns.at(-1);
    // Yoldan geçerken önünden geçilen kapıya, tezgâha girilmez: yalnız okun gösterdiği yerin düğmesine basılır.
    const there = !u.dest || u.dist < 3.4;
    if (there && act && !act.includes('kapalı') && !act.startsWith('Hızlandır')) {
      say(`   bas: "${act}"${u.title ? ` (${u.title})` : ''}`);
      // Bilmecenin (7. görev) cevabını bilen oyuncu gibi davranır.
      const carrot = u.quest === 7 && u.btns.some((x) => x.startsWith('Havuç ek'));
      await p.evaluate((c) => (c ? [...document.querySelectorAll('.actions .act')].find((e) => e.getAttribute('aria-label')?.startsWith('Havuç ek')).click() : window.__farm.action()), carrot);
      await p.waitForTimeout(80);
      await run(0.8); played += 0.8;
    } else if (Number.isFinite(u.grow)) {
      const s = Math.min(u.grow + 1, 30);
      await p.evaluate((x) => window.__farm.skip(x), s); waited += s;
      if (idle < 1) say(`   bekle: ekinlere ${Math.round(u.grow)} sn`);
    } else if (idle > 3) { say(`   TAKILDI: ${JSON.stringify(u)}`); await shot('takildi'); break; }
  }
  say(`Toplam: oynama ${Math.round(played)} sn, bekleme ${Math.round(waited)} sn`);
} catch (e) { say('DURDU ' + e.stack); await shot('hata').catch(() => {}); }
writeFileSync(`${dir}/gunluk.txt`, log.join('\n') + '\n');
await b.close();
await server.close();
process.exit(0);
