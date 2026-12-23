import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadState } from '../../src/core/save';
import { now, setOffset, skipTime } from '../../src/core/time';
import {
  BOARD_UNLOCK_LEVEL, chestReward, DAILY_ORDER_GOAL, DISCARD_WAIT_S, genOrder, ORDER_KINDS, refillSeconds, URGENT_S,
  type OrderState,
} from '../../src/data/orders';
import { GUESTS } from '../../src/data/guests';
import { NINE_TEMPLATES, STORY_QUESTS, type QuestGen } from '../../src/data/quests';
import { Game } from '../../src/game/game';
import { basketCapacity } from '../../src/game/rules';
import { createNewState, newQuestState } from '../../src/game/state';

// Saat öğlene sabit: gece yarısına yakın çalışınca günlük sayım ortada sıfırlanmasın.
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 2, 2, 12).getTime() }); setOffset(0); });
afterEach(() => { vi.useRealTimers(); setOffset(0); });

function boardGame(level = BOARD_UNLOCK_LEVEL) {
  const s = createNewState(now());
  s.level = level;
  return new Game(s);
}

/** Siparişin istediklerini sepete / oduna koyar. */
function fill(g: Game, o: OrderState) {
  for (const [id, n] of Object.entries(o.items)) {
    if (id === 'wood') g.state.wood += n;
    else g.state.basket[id] = (g.state.basket[id] ?? 0) + n;
  }
}

/** Nine'ye hikâye sonrası belirli bir şablondan görev verir. */
function nineGen(gen: QuestGen, level = 10) {
  const s = createNewState(now());
  s.level = level;
  s.coop.level = 1;
  s.dairy.cows.push({ startedAt: now(), waiting: 0 });
  s.quest = { ...newQuestState(), index: STORY_QUESTS.length, gen };
  return new Game(s);
}

describe('sipariş panosu', () => {
  it(`seviye ${BOARD_UNLOCK_LEVEL}'te açılır; üç türde sipariş asılır ve sepete sığar`, () => {
    const g = boardGame(1);
    expect(g.boardUnlocked()).toBe(false);
    expect(g.board().slots.every((sl) => sl.order === null)).toBe(true);
    expect(g.deliverOrder(0)).toEqual({ ok: false, reason: 'locked' });
    g.state.level = BOARD_UNLOCK_LEVEL;
    const b = g.board();
    expect(b.slots.map((sl) => sl.order?.kind)).toEqual([...ORDER_KINDS]);
    for (const sl of b.slots) {
      const basketItems = Object.entries(sl.order!.items).filter(([id]) => id !== 'wood').reduce((a, [, n]) => a + n, 0);
      expect(basketItems).toBeLessThanOrEqual(basketCapacity(g.state));
      expect(sl.order!.coins).toBeGreaterThan(0);
    }
  });

  it('teslimde ürünler alınır, ödül verilir; yerine biraz sonra yenisi gelir', () => {
    const g = boardGame();
    const o = g.board().slots[1].order!;
    expect(g.canDeliverOrder(1)).toBe(false);
    expect(g.deliverOrder(1)).toEqual({ ok: false, reason: 'not_enough' });
    fill(g, o);
    expect(g.readyOrders()).toBeGreaterThanOrEqual(1);
    const coins = g.state.coins;
    const r = g.deliverOrder(1);
    expect(r.ok).toBe(true);
    expect(g.state.coins).toBe(coins + o.coins);
    expect(Object.values(g.state.basket).reduce((a, b) => a + b, 0)).toBe(0);
    expect(g.state.board.slots[1].order).toBeNull();
    expect(g.state.counters.order).toBe(1);
    skipTime(refillSeconds(1) - 2);
    expect(g.board().slots[1].order).toBeNull();
    skipTime(3);
    expect(g.board().slots[1].order?.kind).toBe('big');
  });

  it('gün içinde yenilenme süresi uzar, siparişler büyür', () => {
    expect(refillSeconds(0)).toBeLessThan(refillSeconds(4));
    const ctx = { level: 6, basketCap: 22, pool: ['wheat', 'carrot', 'corn', 'egg'] };
    const size = (done: number) => Object.values(genOrder('big', ctx, done, () => 0.9, 0).items).reduce((a, b) => a + b, 0);
    expect(size(5)).toBeGreaterThan(size(0));
  });

  it(`günde ${DAILY_ORDER_GOAL} sipariş sandık verir; ertesi gün sayım sıfırlanır`, () => {
    const g = boardGame(6);
    let chest = null;
    let level = g.state.level;
    for (let k = 0; k < DAILY_ORDER_GOAL; k++) {
      skipTime(300);
      const slot = g.board().slots.findIndex((sl) => sl.order);
      fill(g, g.board().slots[slot].order!);
      level = g.state.level; // sandık, teslimden önceki seviyeye göre (XP sonra gelir)
      const r = g.deliverOrder(slot);
      expect(r.ok).toBe(true);
      if (r.ok) chest = r.chest;
      if (k < DAILY_ORDER_GOAL - 1) expect(chest).toBeNull();
    }
    expect(chest).toEqual(chestReward(level));
    expect(g.state.board.chest).toBe(true);
    skipTime(24 * 3600);
    expect(g.board()).toMatchObject({ done: 0, chest: false });
  });

  it('sipariş değiştirilebilir; acil siparişin süresi dolunca müşteri gider', () => {
    const g = boardGame();
    g.board();
    expect(g.discardOrder(2).ok).toBe(true);
    expect(g.board().slots[2].order).toBeNull();
    skipTime(DISCARD_WAIT_S + 1);
    expect(g.board().slots[2].order).not.toBeNull();

    const sl = g.state.board.slots[0];
    sl.order = { ...sl.order!, until: now() + URGENT_S * 1000 };
    skipTime(URGENT_S + 1);
    expect(g.board().slots[0].order).toBeNull();
  });

  it('pano görevi siparişleri sayar (hikâyedeki o1)', () => {
    const s = createNewState(now());
    s.level = BOARD_UNLOCK_LEVEL;
    s.quest = { ...newQuestState(), index: STORY_QUESTS.findIndex((q) => q.id === 'o1') };
    const g = new Game(s);
    g.acceptQuest();
    fill(g, g.board().slots[0].order!);
    g.deliverOrder(0);
    expect(g.state.quest.status).toBe('ready');
  });

  it('pano kayıtta saklanır; v4 kayıtta görev sırası kaymaz', () => {
    const g = boardGame();
    const o = g.board().slots[0].order!;
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } as unknown as Storage;
    storage.setItem('ciftlik.save', JSON.stringify(g.state));
    expect(loadState(now(), storage).board.slots[0].order).toEqual(o);

    const old = createNewState(now()) as unknown as Record<string, unknown>;
    delete old.board;
    const v4 = { getItem: () => JSON.stringify({ ...old, version: 4, quest: { index: 10, status: 'new' } }) } as unknown as Storage;
    const s = loadState(now(), v4);
    expect(STORY_QUESTS[s.quest.index].id).toBe('q11');
    expect(s.board.slots.length).toBe(3);
  });
});

describe('görev çeşitliliği', () => {

  it('seçmeli görev: iki üründen biri yeter', () => {
    const g = nineGen({ tpl: 5, count: 6, item: 'wheat', alt: { item: 'milk', count: 2 } });
    const q = g.quest();
    expect(q.goal).toMatchObject({ type: 'deliver', crop: 'wheat', alt: { crop: 'milk', count: 2 } });
    g.acceptQuest();
    g.state.basket.milk = 1;
    expect(g.questProgress().progress).toBe(3);
    g.state.basket.milk = 2;
    expect(g.deliverable()).toBe(true);
    expect(g.deliveryPick()).toEqual({ crop: 'milk', count: 2 });
    expect(g.deliverQuest().ok).toBe(true);
    expect(g.state.basket.milk).toBeUndefined();
  });

  it('süreli bonus: zamanında biterse ek ödül, geç kalırsa yalnızca normal ödül', () => {
    const fast = nineGen({ tpl: 7, count: 4, item: 'wheat' });
    const q = fast.quest();
    expect(q.bonus).toBeDefined();
    fast.acceptQuest();
    expect(fast.bonusLeft()).toBeGreaterThan(0);
    fast.state.basket.wheat = 4;
    fast.deliverQuest();
    const c0 = fast.state.coins;
    const r = fast.claimQuest();
    expect(r.ok && r.bonus).toBe(true);
    expect(fast.state.coins).toBe(c0 + q.reward.coins! + q.bonus!.reward.coins!);

    const slow = nineGen({ tpl: 7, count: 4, item: 'wheat' });
    slow.acceptQuest();
    skipTime(q.bonus!.seconds + 5);
    expect(slow.bonusLeft()).toBeNull();
    slow.state.basket.wheat = 4;
    slow.deliverQuest();
    const c1 = slow.state.coins;
    const r2 = slow.claimQuest();
    expect(r2.ok && r2.bonus).toBe(false);
    expect(slow.state.coins).toBe(c1 + q.reward.coins!);
  });

  it('zincir görev: adımlar sırayla gelir, son adım büyük ödül verir', () => {
    const g = nineGen({ tpl: 8, step: 0, count: 4, item: 'wheat' });
    const steps: string[] = [];
    for (let k = 0; k < 3; k++) {
      const q = g.quest();
      expect(q.chain).toMatchObject({ step: k, of: 3 });
      steps.push(q.goal.type === 'deliver' ? q.goal.crop : '');
      g.acceptQuest();
      g.state.quest.status = 'ready';
      const r = g.claimQuest();
      if (k === 2) expect(r.ok && r.reward.gems).toBe(2);
    }
    expect(steps).toEqual(['wheat', 'egg', 'milk']);
    expect(g.quest().chain).toBeUndefined();
  });

  it('bilmece: ürünün adı başlıkta yok, doğru ürünle biter', () => {
    const g = nineGen({ tpl: 6, count: 3, item: 'corn' });
    const q = g.quest();
    expect(q.riddle?.text).toContain('patlar');
    expect(q.title).not.toContain('mısır');
    g.acceptQuest();
    g.state.basket.wheat = 9;
    expect(g.deliverable()).toBe(false);
    g.state.basket.corn = 3;
    expect(g.deliverable()).toBe(true);
  });

  it('iyilik görevi: hediye alıcıya verilince görev hazır olur', () => {
    const g = nineGen({ tpl: 9, count: 1, item: 'kurabiye', who: 'diken' });
    expect(g.quest().goal).toMatchObject({ type: 'visit', who: 'diken', gift: 'kurabiye' });
    expect(g.awaitsVisit('diken')).toBe(false);
    g.acceptQuest();
    expect(g.visitsTo('diken')).toEqual(['nine']);
    expect(g.doneEarly()).toBe(false);
    expect(g.completeVisit('nine').ok).toBe(true);
    expect(g.state.quest.status).toBe('ready');
    expect(g.awaitsVisit('diken')).toBe(false);
    // Kurabiye giyilmez.
    expect(g.state.worn.diken).toBeUndefined();
  });

  it('örgü hediye alan kişinin üstünde kalır (bir kez)', () => {
    const g = nineGen({ tpl: 9, count: 1, item: 'örgü patik', who: 'diken' });
    const seen: string[] = [];
    g.events.on('wearableOn', (e) => seen.push(`${e.who}:${e.item}`));
    g.acceptQuest();
    expect(g.completeVisit('nine').ok).toBe(true);
    expect(g.state.worn.diken).toEqual(['booties']);
    expect(seen).toEqual(['diken:booties']);
    // Aynı hediye yeniden gelirse listeye ikinci kez girmez.
    const again = nineGen({ tpl: 9, count: 1, item: 'örgü patik', who: 'diken' });
    again.state.worn = { diken: ['booties'] };
    again.acceptQuest();
    again.completeVisit('nine');
    expect(again.state.worn.diken).toEqual(['booties']);
  });

  it('her şablon yapılabilir durumda geçerli bir görev üretir', () => {
    const ctx = { level: 20, basketCap: 22, coop: 3, cows: 2, crops: ['wheat', 'carrot', 'corn', 'strawberry'], upgradesLeft: 2, plotsLocked: 0, givers: ['nine', ...GUESTS.map((x) => x.id)], board: true };
    const r = () => 0.42;
    for (const set of [NINE_TEMPLATES, ...GUESTS.map((x) => x.templates)]) {
      for (const t of set) {
        if (!t.feasible(ctx)) continue;
        const p = t.pick(3, ctx, r, 0);
        const q = t.make(p.count, p.item, { tpl: 0, step: 0, ...p });
        expect(q.title.length).toBeGreaterThan(3);
        expect(q.intro.length).toBeGreaterThan(0);
        expect(q.goal.count).toBeGreaterThan(0);
        if (q.goal.type === 'deliver') expect(q.goal.count).toBeLessThanOrEqual(ctx.basketCap);
        if (q.goal.type === 'visit') expect(q.handover?.length).toBeGreaterThan(0);
      }
    }
  });
});
