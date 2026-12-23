import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clockOffsetFor, loadState, setSlot, slotKey } from '../../src/core/save';
import { now, setOffset } from '../../src/core/time';
import { Game } from '../../src/game/game';
import { basketCapacity, basketCount } from '../../src/game/rules';
import type { GameState } from '../../src/game/state';
import { whyNotQuest } from '../sim/oracle';
import { PROFILES, simulate } from '../sim/player';

/**
 * Yayındaki sürüm 17'nin (commit 426afcc) kayıtları: o sürümün kendi koduyla oynanıp alınmıştır (tests/fixtures/v17).
 * Kural: "Oyunum" hiçbir güncellemede bozulmaz; hiçbir şey kaybolmaz, yarıdaki rica biter, oyun kaldığı yerden yürür.
 */
const saves: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../fixtures/v17/*.json', { eager: true, query: '?raw', import: 'default' })).map(([k, v]) => [k.split('/').pop()!, v]),
);
const files = Object.keys(saves).sort();
const raw = (f: string) => saves[f];
const storageWith = (text: string): Storage => ({ getItem: (k: string) => (k === slotKey('main') ? text : null), setItem: () => {}, removeItem: () => {} }) as unknown as Storage;

const open = (f: string, laterSec = 60): { old: GameState; g: Game } => {
  const old = JSON.parse(raw(f)) as GameState;
  const real = old.savedAt - old.clock + laterSec * 1000;
  vi.setSystemTime(real);
  setSlot('main');
  const s = loadState(real, storageWith(raw(f)));
  setOffset(clockOffsetFor(s, real));
  return { old, g: new Game(s) };
};

beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); });
afterEach(() => { setOffset(0); vi.useRealTimers(); });

describe('sürüm 17 kaydı açılır', () => {
  it('örnekler var', () => expect(files.length).toBeGreaterThanOrEqual(8));

  for (const f of files) {
    it(`${f}: hiçbir şey kaybolmaz`, () => {
      const { old, g } = open(f);
      const s = g.state;
      for (const k of ['level', 'xp', 'coins', 'gems', 'wood', 'hearts', 'heartsSpent', 'basket', 'upgrades', 'coop', 'dairy', 'mastery', 'badges', 'album', 'hats', 'hat', 'worn', 'friends', 'learned', 'heart', 'factories', 'counters', 'stats'] as const) {
        expect(s[k], k).toEqual(old[k]);
      }
      expect(s.plots.map((p) => [p.unlocked, p.cropId, p.plantedAt])).toEqual(old.plots.map((p) => [p.unlocked, p.cropId, p.plantedAt]));
      expect(now()).toBeGreaterThanOrEqual(old.savedAt);
      // Hikâye sırası ve yarıdaki rica yerinde.
      expect(s.quest.index).toBe(old.quest.index);
      if (old.quest.status !== 'new') expect(['active', 'ready']).toContain(g.questState('nine').status);
      for (const id of Object.keys(old.guests)) expect(g.questState(id as never).status === 'new', id).toBe(old.guests[id].status === 'new');
    });

    it(`${f}: açık ricalar yapılabilir ve ilerleme geri gitmez`, () => {
      const { old, g } = open(f);
      for (const id of g.givers()) {
        const st = g.questState(id);
        if (st.status === 'new') continue;
        expect(whyNotQuest(g, g.quest(id)), `${id}: ${g.quest(id).title}`).toBeNull();
        const was = id === 'nine' ? old.quest.progress : old.guests[id].progress;
        expect(g.questState(id).progress, id).toBeGreaterThanOrEqual(was ?? 0);
      }
      expect(basketCount(g.state)).toBeLessThanOrEqual(basketCapacity(g.state));
    });

    it(`${f}: ertesi gün açılıp oynanır, takılmadan seviye atlar`, () => {
      const { old, g } = open(f, 20 * 3600);
      const r = simulate(PROFILES[0], 3, { from: g, toLevel: Math.min(40, old.level + 2), maxDays: 40 });
      expect(r.problems.filter((x) => /yapılamaz|olunamadı|bitmedi/.test(x.what))).toEqual([]);
      expect(g.state.level).toBeGreaterThanOrEqual(Math.min(40, old.level + 2));
    }, 60_000); // makine meşgulken 5 sn yetmeyebilir
  }
});
