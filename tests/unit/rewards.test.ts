import { describe, expect, it } from 'vitest';
import { orderReward, questReward, taskXp, valueOf } from '../../src/data/rewards';
import { fitBasket, type QuestCtx } from '../../src/data/quests';
import { genOrder, basketNeed } from '../../src/data/orders';

describe('ödül dengesi', () => {
  it('rica, aynı ürünlerin hızlı siparişinden biraz fazla verir ama çok fazla değil', () => {
    for (const [crop, n] of [['wheat', 6], ['carrot', 5], ['egg', 4], ['milk', 3], ['corn', 8]] as const) {
      for (const level of [1, 4, 8]) {
        const q = questReward({ type: 'deliver', crop, count: n }, level).coins!;
        const o = orderReward({ [crop]: n }, 'quick', false, level).coins;
        expect(q, `${crop}×${n} sv${level}`).toBeGreaterThanOrEqual(o);
        expect(q, `${crop}×${n} sv${level}`).toBeLessThanOrEqual(Math.max(o * 1.6, o + 30));
      }
    }
  });

  it('değer arttıkça ödül de artar', () => {
    let prev = 0;
    for (const n of [2, 4, 6, 10, 16]) {
      const c = questReward({ type: 'deliver', crop: 'wheat', count: n }, 3).coins!;
      expect(c).toBeGreaterThan(prev);
      prev = c;
    }
    expect(orderReward({ wheat: 8 }, 'big', false, 3).coins).toBeGreaterThan(orderReward({ wheat: 4 }, 'big', false, 3).coins);
    expect(valueOf({ wheat: 2, wood: 1 })).toBeGreaterThan(valueOf({ wheat: 2 }));
  });

  it('XP işin büyüklüğüne değil seviyeye göre: bir seviye ~(seviye + 5) / 2 iş', () => {
    expect(questReward({ type: 'deliver', crop: 'wheat', count: 2 }, 10).xp).toBe(taskXp(10));
    expect(questReward({ type: 'deliver', crop: 'wheat', count: 20 }, 10).xp).toBe(taskXp(10));
    expect(orderReward({ wheat: 3 }, 'quick', false, 10).xp).toBeLessThan(orderReward({ wheat: 3 }, 'big', false, 10).xp);
    expect(taskXp(1)).toBe(6);
    expect(taskXp(20)).toBe(25);
  });
});

describe('istenenler sepete sığar', () => {
  const ctx = (level: number, basketCap: number): QuestCtx => ({
    level, basketCap, coop: 1, cows: 1, crops: ['wheat', 'carrot', 'corn', 'strawberry'], upgradesLeft: 0, plotsLocked: 0,
    givers: ['nine'], board: true, goods: [],
  });
  it('rica en fazla sepetin yarısı; pahalı üründen az istenir', () => {
    for (const cap of [10, 16, 34, 46, 82]) {
      for (const level of [1, 9, 20, 40]) {
        for (const item of ['wheat', 'strawberry', 'milk', 'lavender']) {
          const n = fitBasket(100, ctx(level, cap), item);
          expect(n, `${item} sv${level} sepet ${cap}`).toBeLessThanOrEqual(Math.max(2, Math.floor(cap / 2)));
          expect(n).toBeGreaterThanOrEqual(2);
        }
      }
    }
    expect(fitBasket(40, ctx(9, 46), 'strawberry')).toBeLessThan(fitBasket(40, ctx(9, 46), 'wheat'));
  });
  it('siparişin sepete girecek kısmı sepetin %70\'ini aşmaz', () => {
    let seed = 1;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const cap of [10, 22, 46, 82]) {
      for (let done = 0; done < 8; done++) {
        for (const kind of ['quick', 'big', 'mix'] as const) {
          const o = genOrder(kind, { level: 20, basketCap: cap, pool: ['wheat', 'carrot', 'egg', 'milk'] }, done, r, 0);
          expect(basketNeed(o.items), `${kind} sepet ${cap}`).toBeLessThanOrEqual(Math.ceil(cap * 0.7));
        }
      }
    }
  });
});
