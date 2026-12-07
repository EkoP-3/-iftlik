import { afterEach, describe, expect, it } from 'vitest';
import { clockOffsetFor, loadState, saveState } from '../../src/core/save';
import { getOffset, now, setOffset, skipTime } from '../../src/core/time';
import { Game } from '../../src/game/game';
import { dayKey, plotPhase } from '../../src/game/rules';
import { createNewState } from '../../src/game/state';

const memStorage = () => {
  const store = new Map<string, string>();
  return { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) } as unknown as Storage;
};

describe('oyun saati kayıtla saklanır', () => {
  afterEach(() => setOffset(0));

  it('ileri sarılan saat oyundan çıkıp girince geri gitmez', () => {
    setOffset(0);
    const storage = memStorage();
    const g = new Game(createNewState(now()));
    skipTime(36 * 3600); // "yarına atla"
    g.plant(0, 'wheat');
    const day = dayKey(now());
    const left = (plotPhase(g.state, g.state.plots[0], now()) as { secondsLeft: number }).secondsLeft;
    saveState(g.state, storage);
    // Oyun kapandı: bellekteki ofset kayboldu.
    setOffset(0);
    const s = loadState(now(), storage);
    setOffset(clockOffsetFor(s, Date.now()));
    expect(getOffset()).toBeGreaterThanOrEqual(36 * 3600 * 1000 - 5000);
    expect(dayKey(now())).toBe(day);
    const ph = plotPhase(s, s.plots[0], now()) as { kind: string; secondsLeft: number };
    expect(ph.kind).toBe('growing');
    expect(ph.secondsLeft).toBeLessThanOrEqual(left + 1);
    expect(ph.secondsLeft).toBeGreaterThan(left - 5);
  });

  it('ofseti kaydedilmemiş eski kayıtta saat en geç olaydan bulunur', () => {
    const s = createNewState(Date.now());
    s.plots[0] = { unlocked: true, cropId: 'wheat', plantedAt: Date.now() + 3_600_000 };
    s.clock = 0;
    s.savedAt = 0;
    expect(clockOffsetFor(s, Date.now())).toBeGreaterThan(3_590_000);
    s.plots[0].plantedAt = Date.now() - 1000;
    expect(clockOffsetFor(s, Date.now())).toBe(0);
  });
});
