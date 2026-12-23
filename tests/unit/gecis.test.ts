import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { now, setOffset, skipTime } from '../../src/core/time';
import { CROP_BY_ID, CROPS } from '../../src/data/crops';
import { FACTORIES, RECIPE_BY_ID } from '../../src/data/factories';
import { Game } from '../../src/game/game';
import { giveGift, talkDaily } from '../../src/game/friends';
import { buyTrader, traderOffers, traderVisit } from '../../src/game/meta';
import { basketCapacity, basketCount, coopPhase, cowPhase, plotPhase, seasonDef, secondsToNextDay } from '../../src/game/rules';
import { createNewState } from '../../src/game/state';
import { COSTLY_MS, GHOST_MS, TapGuard } from '../../src/ui/tap';
import { whyNotQuest } from '../sim/oracle';

/** Geçişler: art arda dokunma, dolu sepet, saat ve gün değişimi. */

const HOUR = 3600_000;
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 2, 2, 12).getTime() }); setOffset(0); });
afterEach(() => { vi.useRealTimers(); setOffset(0); });

const game = (level = 40) => {
  const s = createNewState(now());
  s.level = level;
  s.coins = 1e6; s.wood = 999; s.gems = 99;
  s.quest.index = 30;
  s.plots.forEach((p) => { p.unlocked = true; });
  s.coop.level = 5; s.coop.startedAt = now();
  s.dairy.cows = Array.from({ length: 6 }, () => ({ startedAt: now(), waiting: 0 }));
  for (const f of FACTORIES) s.factories[f.id].built = true;
  return new Game(s);
};
/** Sepeti, istenen boş yer kalana kadar doldurur. */
const fill = (g: Game, free = 0) => { g.state.basket = {}; g.state.basket.wheat = basketCapacity(g.state) - free; };

describe('art arda dokunma', () => {
  it('çift dokunuşun ikincisi, parmağın altında yeni beliren düğmeye gitmez', () => {
    const t = new TapGuard();
    expect(t.accept('plant-wheat', 1000)).toBe(true);
    expect(t.accept('speed0', 1000 + GHOST_MS + 50, true)).toBe(false); // elmas yakan düğme daha uzun bekler
    expect(t.accept('speed0', 1000 + COSTLY_MS + 1, true)).toBe(true);
    expect(t.accept('harvest1', 1000 + COSTLY_MS + 100)).toBe(false);
  });
  it('aynı düğmeye hızlı basmak serbest (balta, sat)', () => {
    const t = new TapGuard();
    for (let i = 0; i < 5; i++) expect(t.accept('chop', i * 60)).toBe(true);
  });
  it('aynı işi iki kez istemek bir kez ödetir', () => {
    const g = game();
    const c0 = g.state.coins;
    expect(g.plant(0, 'wheat').ok).toBe(true);
    expect(g.plant(0, 'wheat').ok).toBe(false);
    expect(c0 - g.state.coins).toBe(CROP_BY_ID.wheat.seedCost);
    const visit = traderVisit(g);
    if (visit) { buyTrader(g, 0); expect(buyTrader(g, 0).ok).toBe(false); }
  });
});

describe('dolu sepet: hiçbir ürün kaybolmaz', () => {
  const total = (g: Game) => basketCount(g.state);

  it.each([0, 1])('hasat (sepette %i yer)', (free) => {
    const g = game();
    for (const c of CROPS.filter((x) => x.id === 'corn' || x.id === 'wheat')) {
      g.state.plots[0] = { unlocked: true, cropId: c.id, plantedAt: now() - 99 * HOUR };
      fill(g, free);
      const r = g.harvest(0);
      expect(r.ok).toBe(free > 0);
      expect(total(g)).toBe(basketCapacity(g.state));
      expect(plotPhase(g.state, g.state.plots[0], now()).kind).toBe('ripe');
      let got = free;
      for (let k = 0; k < 9 && g.state.plots[0].cropId; k++) { fill(g, 5); const x = g.harvest(0); if (x.ok) got += x.amount; }
      expect(got, c.id).toBeGreaterThanOrEqual(CROP_BY_ID[c.id].yield);
    }
  });

  it('yumurta ve süt yuvada / inekte bekler, süre yeniden başlamaz', () => {
    const g = game();
    skipTime(3 * 3600);
    fill(g);
    expect(g.collectEggs()).toEqual({ ok: false, reason: 'basket_full' });
    expect(g.collectMilk(0)).toEqual({ ok: false, reason: 'basket_full' });
    fill(g, 1);
    const eggs = coopPhase(g.state.coop, now(), 1);
    expect(g.collectEggs()).toMatchObject({ ok: true, amount: 1 });
    expect(coopPhase(g.state.coop, now(), 1)).toEqual({ kind: 'ready', eggs: (eggs as { eggs: number }).eggs - 1 });
    fill(g, 1);
    expect(g.collectMilk(0)).toMatchObject({ ok: true, amount: 1 });
    expect(cowPhase(g.state.dairy.cows[0], now()).kind).toBe('ready');
  });

  it('atölye ürünü atölyede bekler', () => {
    const g = game();
    for (const f of FACTORIES) {
      const r = Object.values(RECIPE_BY_ID).find((x) => x.factory === f.id)!;
      g.state.factories[f.id].queue = [{ recipe: r.id, startsAt: 0, endsAt: 1 }];
      fill(g);
      expect(g.collectFactory(f.id), f.id).toEqual({ ok: false, reason: 'basket_full' });
      expect(g.state.factories[f.id].queue).toHaveLength(1);
      fill(g, r.amount);
      expect(g.collectFactory(f.id).ok, f.id).toBe(true);
      expect(total(g)).toBe(basketCapacity(g.state));
    }
  });

  it('tüccar ürünü sepete sığmazsa altın alınmaz; ödüller ve armağanlar sepete girmez', () => {
    const g = game();
    let tried = 0;
    for (let d = 0; d < 20 && !tried; d++) {
      g.state.trader.until = now() + HOUR;
      const v = traderVisit(g)!;
      const i = traderOffers(g, v).findIndex((o) => o.kind === 'goods');
      if (i >= 0) {
        fill(g);
        const c = g.state.coins;
        expect(buyTrader(g, i)).toEqual({ ok: false, reason: 'basket_full' });
        expect(g.state.coins).toBe(c);
        tried++;
      }
      skipTime(86400);
    }
    expect(tried).toBe(1);
    fill(g);
    talkDaily(g, 'diken');
    expect(total(g)).toBe(basketCapacity(g.state));
    expect(giveGift(g, 'diken', 'wheat').ok).toBe(true);
    expect(total(g)).toBe(basketCapacity(g.state) - 1);
  });
});

describe('saat ve gün değişimi', () => {
  it('telefonun saati oyun açıkken geri alınırsa ekinler donmaz', () => {
    const g = game();
    vi.setSystemTime(Date.now() + 30 * HOUR); // saat yanlışlıkla ileri
    g.plant(0, 'wheat');
    const t = now();
    vi.setSystemTime(Date.now() - 30 * HOUR); // düzeltildi
    expect(now()).toBeGreaterThanOrEqual(t);
    vi.setSystemTime(Date.now() + (CROP_BY_ID.wheat.growSeconds + 1) * 1000);
    expect(plotPhase(g.state, g.state.plots[0], now()).kind).toBe('ripe');
  });

  it('gece yarısı: yarım rica kaybolmaz, günlük hak yenilenir, sipariş panosu sürer', () => {
    const g = game();
    for (const id of g.givers()) { g.meet(id); g.acceptQuest(id); }
    const before = g.givers().map((id) => [id, g.quest(id).title, g.questState(id).status, g.goalProgress(id)]);
    g.board();
    skipTime(secondsToNextDay(now()) + 1);
    expect(g.givers().map((id) => [id, g.quest(id).title, g.questState(id).status, g.goalProgress(id)])).toEqual(before);
    for (const id of g.givers()) expect(g.questState(id).done).toBe(0);
    expect(g.board().slots.length).toBeGreaterThan(0);
  });

  it('mevsim değişince alınmış ve bekleyen ricalar yine yapılabilir', () => {
    const g = game();
    const seen = new Set<string>();
    for (let day = 0; day < 400; day += 9) {
      seen.add(seasonDef(g.state, now()).id);
      for (const id of g.givers()) {
        g.meet(id);
        expect(whyNotQuest(g, g.quest(id)), `${id} ${g.quest(id).title} (gün ${day})`).toBeNull();
        g.acceptQuest(id);
      }
      skipTime(9 * 86400);
      for (const id of g.givers()) {
        expect(whyNotQuest(g, g.quest(id)), `${id} ${g.quest(id).title} (gün ${day + 9})`).toBeNull();
        const st = g.questState(id);
        // Rica bitmiş say, sıradaki üretilsin.
        if (st.status === 'active') { st.status = 'ready'; g.claimQuest(id); }
      }
    }
    expect(seen.size).toBe(4);
  });
});
