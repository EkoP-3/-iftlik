import { describe, expect, it } from 'vitest';
import { orderReward, questReward, valueOf } from '../../src/data/rewards';

describe('ödül dengesi', () => {
  it('rica, aynı ürünlerin hızlı siparişinden biraz fazla verir ama çok fazla değil', () => {
    for (const [crop, n] of [['wheat', 6], ['carrot', 5], ['egg', 4], ['milk', 3], ['corn', 8]] as const) {
      for (const level of [1, 4, 8]) {
        const q = questReward({ type: 'deliver', crop, count: n }, level).coins!;
        const o = orderReward({ [crop]: n }, 'quick', false).coins;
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
    expect(orderReward({ wheat: 8 }, 'big', false).coins).toBeGreaterThan(orderReward({ wheat: 4 }, 'big', false).coins);
    expect(valueOf({ wheat: 2, wood: 1 })).toBeGreaterThan(valueOf({ wheat: 2 }));
  });
});
