import { describe, expect, it } from 'vitest';
import { remapStory } from '../../src/core/save';
import { now } from '../../src/core/time';
import { COOP_UNLOCK_LEVEL, DAIRY_UNLOCK_LEVEL } from '../../src/data/animals';
import { CHAPTERS, chapterOf, chapterStartingAt } from '../../src/data/chapters';
import { FACTORY_BY_ID } from '../../src/data/factories';
import { GUESTS } from '../../src/data/guests';
import { HEART_LEVEL } from '../../src/data/heart';
import { BOARD_UNLOCK_LEVEL } from '../../src/data/orders';
import { STORY_QUESTS } from '../../src/data/quests';
import { Game } from '../../src/game/game';
import { createNewState, newQuestState } from '../../src/game/state';

describe('bölümler', () => {
  it('yenilikler bölümlere yayılır', () => {
    expect(CHAPTERS.map((c) => c.level)).toEqual([1, 5, 9, 13, 17]);
    expect(COOP_UNLOCK_LEVEL).toBe(5);
    expect(BOARD_UNLOCK_LEVEL).toBe(6);
    expect(DAIRY_UNLOCK_LEVEL).toBe(9);
    expect(HEART_LEVEL).toBe(20);
    expect(FACTORY_BY_ID.mill.level).toBe(14);
    expect(Math.min(...GUESTS.map((g) => g.level))).toBe(17);
    expect(chapterOf(1).n).toBe(1);
    expect(chapterOf(8).n).toBe(2);
    expect(chapterOf(30).n).toBe(5);
    expect(chapterStartingAt(5)?.title).toBe('Kümes ve Pano');
    expect(chapterStartingAt(1)).toBeNull();
    expect(chapterStartingAt(6)).toBeNull();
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

describe('v7 → v8 hikâye göçü', () => {
  it('bitmiş görevler tekrar gelmez, sıradaki ilk bitmemiş görevden devam edilir', () => {
    // Eski sırada o1'e kadar (c1, c2, o1 dahil) bitmiş: q9 sıradaydı.
    const q = { ...newQuestState(), index: 12 };
    remapStory(q);
    const ids = STORY_QUESTS.map((d) => d.id);
    expect(ids[q.index]).toBe('q9');
    expect(q.skip).toEqual(['c1', 'c2', 'o1']);
    // q9, q10, q11 bitince c1-o1 atlanır, d1'e gelinir.
    const s = createNewState(now());
    s.level = 20;
    s.quest = q;
    const g = new Game(s);
    for (let k = 0; k < 3; k++) { s.quest.status = 'ready'; expect(g.claimQuest().ok).toBe(true); }
    expect(ids[s.quest.index]).toBe('d1');
  });

  it('hikâyeyi bitirmiş kayıt bitmiş kalır', () => {
    const q = { ...newQuestState(), index: STORY_QUESTS.length, daily: 4 };
    remapStory(q);
    expect(q.index).toBe(STORY_QUESTS.length);
    expect(q.skip).toBeUndefined();
    expect(q.daily).toBe(4);
  });
});
