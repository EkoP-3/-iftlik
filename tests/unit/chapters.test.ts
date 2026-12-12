import { describe, expect, it } from 'vitest';
import { loadState, remapLevel, remapStory, saveState } from '../../src/core/save';
import { now } from '../../src/core/time';
import { COOP_UNLOCK_LEVEL, DAIRY_UNLOCK_LEVEL } from '../../src/data/animals';
import { CHAPTERS, chapterOf, chapterStartingAt } from '../../src/data/chapters';
import { CROPS } from '../../src/data/crops';
import { FACTORIES, FACTORY_BY_ID } from '../../src/data/factories';
import { GUESTS } from '../../src/data/guests';
import { HEART_LEVEL, ROOT_TIER_LEVELS, ROOTS_DEF } from '../../src/data/heart';
import { levelRoad, ROAD_END } from '../../src/data/levels';
import { BOARD_UNLOCK_LEVEL } from '../../src/data/orders';
import { STORY_QUESTS } from '../../src/data/quests';
import { Game } from '../../src/game/game';
import { xpToNext } from '../../src/game/rules';
import { createNewState, newQuestState } from '../../src/game/state';

describe('bölümler', () => {
  it('yenilikler bölümlere yayılır', () => {
    expect(CHAPTERS.map((c) => c.level)).toEqual([1, 8, 14, 20, 26, 31]);
    expect(COOP_UNLOCK_LEVEL).toBe(8);
    expect(BOARD_UNLOCK_LEVEL).toBe(3);
    expect(DAIRY_UNLOCK_LEVEL).toBe(14);
    expect(HEART_LEVEL).toBe(20);
    expect(FACTORY_BY_ID.mill.level).toBe(21);
    expect(FACTORY_BY_ID.bakery.level).toBe(24);
    expect(GUESTS.map((g) => g.level)).toEqual([26, 28, 30, 32, 34, 36]);
    expect(chapterOf(1).n).toBe(1);
    expect(chapterOf(8).n).toBe(2);
    expect(chapterOf(30).n).toBe(5);
    expect(chapterOf(35).n).toBe(6);
    expect(chapterStartingAt(8)?.title).toBe('Kümes');
    expect(chapterStartingAt(1)).toBeNull();
    expect(chapterStartingAt(9)).toBeNull();
  });

  it('seviye yolu: her seviyede bir yenilik, hiçbir seviye kalabalık değil', () => {
    for (const r of levelRoad(ROAD_END)) {
      expect(r.items.length, `seviye ${r.level}`).toBeGreaterThan(0);
      expect(r.items.filter((u) => u.major && !u.text.startsWith('Bölüm')).length, `seviye ${r.level}`).toBeLessThanOrEqual(2);
      expect(r.items.length, `seviye ${r.level}`).toBeLessThanOrEqual(5);
    }
  });

  it('hiçbir istek açılmadan önce gelmez', () => {
    // Hikâye görevlerinin istediği ürün, görev açılırken üretilebilir olmalı.
    const madeAt: Record<string, number> = { egg: COOP_UNLOCK_LEVEL, milk: DAIRY_UNLOCK_LEVEL };
    for (const c of CROPS) madeAt[c.id] = c.unlockLevel;
    for (const f of FACTORIES) for (const r of f.recipes) madeAt[r.output] = Math.max(f.level, r.level);
    let lvl = 1;
    for (const q of STORY_QUESTS) {
      lvl = q.minLevel ?? lvl;
      const g = q.goal as { crop?: string; item?: string };
      const id = g.crop ?? g.item;
      if (id) expect(madeAt[id] ?? 99, q.id).toBeLessThanOrEqual(lvl);
    }
    // Kalbin basamak sepetleri, basamak açılırken üretilebilenleri ister.
    for (const root of Object.values(ROOTS_DEF)) {
      root.tiers.forEach((t, i) => {
        for (const id of Object.keys(t.items)) {
          if (id === 'wood' || id === 'heart') continue;
          expect(madeAt[id] ?? 99, `${root.id}:${i + 1} ${id}`).toBeLessThanOrEqual(ROOT_TIER_LEVELS[i]);
        }
      });
    }
  });

  it('hikâye görevlerinin seviyeleri sırayla artar', () => {
    let lvl = 1;
    for (const q of STORY_QUESTS) {
      if (q.minLevel === undefined) continue; // kilitsiz görev bir öncekinin seviyesini izler
      expect(q.minLevel, q.id).toBeGreaterThanOrEqual(lvl);
      lvl = q.minLevel;
    }
  });

  it('eski kayıtta açılmış şeyler kapanmaz', () => {
    const s = createNewState(now());
    s.level = 4;
    s.stats.orders = 2;
    s.guests.diken = { ...newQuestState(), met: true };
    const g = new Game(s);
    expect(g.boardUnlocked()).toBe(true);
    expect(g.givers()).toContain('diken');
  });
});

describe('hikâye göçleri', () => {
  const V7_LENGTH = 21;
  it('v7: bitmiş görevler tekrar gelmez, sıradaki ilk bitmemiş görevden devam edilir', () => {
    // Eski sırada o1'e kadar (c1, c2, o1 dahil) bitmiş: q9 sıradaydı.
    const q = { ...newQuestState(), index: 12 };
    remapStory(q);
    const ids = STORY_QUESTS.map((d) => d.id);
    expect(ids[q.index]).toBe('q11');
    expect(q.skip).toEqual(['c1', 'c2']);
    // q11, q9, q10 bitince c1-c2 atlanır, yeni çilek görevine gelinir.
    const s = createNewState(now());
    s.level = 30;
    s.quest = q;
    const g = new Game(s);
    for (let k = 0; k < 3; k++) { s.quest.status = 'ready'; expect(g.claimQuest().ok).toBe(true); }
    expect(ids[s.quest.index]).toBe('s1');
  });

  it('hikâyeyi bitirmiş eski kayıt yeni eklenen görevlerle devam eder, bitmişler bitmiş kalır', () => {
    const q = { ...newQuestState(), index: V7_LENGTH, daily: 4 };
    remapStory(q);
    const ids = STORY_QUESTS.map((d) => d.id);
    expect(ids[q.index]).toBe('s1');
    expect(q.skip).toEqual(['d1', 'd2', 'q12', 'h1', 'm1', 'm2']);
    expect(q.daily).toBe(4);
  });

  it('v10 → v11: seviye yeni yoldaki karşılığına taşınır, hikâye ve XP oranı korunur', () => {
    expect([1, 5, 9, 13, 17, 19, 27, 30].map(remapLevel)).toEqual([1, 8, 14, 20, 26, 28, 36, 39]);
    expect(remapLevel(7)).toBe(11);
    const storage = memoryStorage();
    const old = createNewState(now()) as unknown as Record<string, unknown>;
    // v10 kaydı: seviye 13 (Kalp bölümü), XP yarı yolda, hikâye q12'ye kadar bitmiş.
    old.version = 10;
    old.level = 13;
    old.xp = 95; // eski eğride 13. seviye 190 XP isterdi
    old.quest = { ...newQuestState(), index: 18 };
    storage.setItem('ciftlik.save', JSON.stringify(old));
    const s = loadState(now(), storage);
    expect(s.level).toBe(20);
    expect(s.xp).toBe(Math.floor(0.5 * xpToNext(20)));
    expect(STORY_QUESTS[s.quest.index].id).toBe('s1');
    expect(s.quest.skip).toEqual(['d1', 'd2', 'q12']);
    // Yeniden yüklenince seviye bir daha taşınmaz.
    saveState(s, storage);
    expect(loadState(now(), storage).level).toBe(20);
  });
});

function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, v),
  };
}
