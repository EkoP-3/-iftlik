import { describe, expect, it } from 'vitest';
import { loadState } from '../../src/core/save';
import { now, skipTime } from '../../src/core/time';
import { COOP_LEVELS, COOP_MAX_LEVEL, COOP_UNLOCK_LEVEL } from '../../src/data/animals';
import { STORY_QUESTS } from '../../src/data/quests';
import { Game } from '../../src/game/game';
import { basketCapacity, coopPhase } from '../../src/game/rules';
import { createNewState, newQuestState } from '../../src/game/state';

function rich(level = 22) {
  const s = createNewState(now());
  s.level = level;
  s.coins = 100000;
  s.wood = 1000;
  s.gems = 100;
  return new Game(s);
}

describe('tavuk kümesi', () => {
  it('oyuncu seviyesi yetmeden kurulamaz', () => {
    const g = new Game(createNewState(now()));
    g.state.coins = 1000; g.state.wood = 100;
    expect(g.coopUnlocked()).toBe(false);
    expect(g.upgradeCoop()).toEqual({ ok: false, reason: 'locked' });
    g.state.level = COOP_UNLOCK_LEVEL;
    expect(g.coopUnlocked()).toBe(true);
    const r = g.upgradeCoop();
    expect(r).toEqual({ ok: true, level: 1 });
    expect(g.state.coins).toBe(1000 - COOP_LEVELS[0].coins);
    expect(g.state.wood).toBe(100 - COOP_LEVELS[0].wood);
  });

  it('kurmak altın ve odun ister', () => {
    const g = new Game(createNewState(now()));
    g.state.level = COOP_UNLOCK_LEVEL;
    g.state.coins = 1000;
    expect(g.upgradeCoop()).toEqual({ ok: false, reason: 'no_wood' });
    g.state.wood = 100; g.state.coins = 0;
    expect(g.upgradeCoop()).toEqual({ ok: false, reason: 'no_coins' });
  });

  it('düzenli aralıklarla yumurta verir, toplanınca yeni tur başlar', () => {
    const g = rich();
    g.upgradeCoop();
    const d = COOP_LEVELS[0];
    expect(coopPhase(g.state.coop, now()).kind).toBe('producing');
    expect(g.collectEggs()).toEqual({ ok: false, reason: 'not_ready' });
    skipTime(d.cycleSeconds + 1);
    expect(coopPhase(g.state.coop, now())).toEqual({ kind: 'ready', eggs: d.eggs });
    expect(g.collectEggs()).toEqual({ ok: true, amount: d.eggs, left: 0 });
    expect(g.state.basket.egg).toBe(d.eggs);
    expect(g.state.stats.eggs).toBe(d.eggs);
    expect(coopPhase(g.state.coop, now()).kind).toBe('producing');
    // Yumurtalar pazarda satılır
    const sold = g.sellAll();
    expect(sold).toMatchObject({ ok: true, amount: d.eggs });
  });

  it('her seviyede yumurta artar, süre kısalır; 5. seviye en pahalısı ve son', () => {
    for (let i = 1; i < COOP_LEVELS.length; i++) {
      expect(COOP_LEVELS[i].eggs).toBeGreaterThan(COOP_LEVELS[i - 1].eggs);
      expect(COOP_LEVELS[i].cycleSeconds).toBeLessThan(COOP_LEVELS[i - 1].cycleSeconds);
      expect(COOP_LEVELS[i].chickens).toBeGreaterThan(COOP_LEVELS[i - 1].chickens);
      expect(COOP_LEVELS[i].coins).toBeGreaterThan(COOP_LEVELS[i - 1].coins);
      expect(COOP_LEVELS[i].wood).toBeGreaterThan(COOP_LEVELS[i - 1].wood);
    }
    expect(COOP_MAX_LEVEL).toBe(5);
    const g = rich();
    for (let l = 1; l <= COOP_MAX_LEVEL; l++) expect(g.upgradeCoop()).toEqual({ ok: true, level: l });
    expect(g.upgradeCoop()).toEqual({ ok: false, reason: 'max_level' });
    skipTime(COOP_LEVELS[4].cycleSeconds + 1);
    expect(coopPhase(g.state.coop, now())).toEqual({ kind: 'ready', eggs: COOP_LEVELS[4].eggs });
  });

  it('geliştirme seviye ister', () => {
    const g = rich(COOP_LEVELS[0].minLevel);
    expect(g.upgradeCoop().ok).toBe(true);
    expect(g.upgradeCoop()).toEqual({ ok: false, reason: 'locked' });
    g.state.level = COOP_LEVELS[1].minLevel;
    expect(g.upgradeCoop()).toEqual({ ok: true, level: 2 });
  });

  it('sepete sığmayan yumurtalar yuvada bekler', () => {
    const g = rich();
    for (let l = 1; l <= COOP_MAX_LEVEL; l++) g.upgradeCoop();
    g.state.basket = { wheat: basketCapacity(g.state) - 3 };
    skipTime(COOP_LEVELS[4].cycleSeconds + 1);
    const r = g.collectEggs();
    expect(r).toEqual({ ok: true, amount: 3, left: COOP_LEVELS[4].eggs - 3 });
    expect(coopPhase(g.state.coop, now())).toEqual({ kind: 'ready', eggs: COOP_LEVELS[4].eggs - 3 });
    expect(g.collectEggs()).toEqual({ ok: false, reason: 'basket_full' });
    g.sellAll();
    expect(g.collectEggs()).toEqual({ ok: true, amount: COOP_LEVELS[4].eggs - 3, left: 0 });
  });

  it('kümes görevleri: kur ve yumurta getir', () => {
    const g = rich(COOP_UNLOCK_LEVEL);
    const ci = STORY_QUESTS.findIndex((q) => q.id === 'c1');
    g.state.quest = { ...newQuestState(), index: ci };
    expect(g.acceptQuest().ok).toBe(true);
    g.upgradeCoop();
    expect(g.state.quest.status).toBe('ready');
    g.claimQuest();
    expect(g.quest().id).toBe('c2');
    g.acceptQuest();
    skipTime(COOP_LEVELS[0].cycleSeconds + 1);
    g.collectEggs();
    expect(g.questProgress().progress).toBe(COOP_LEVELS[0].eggs);
    expect(g.deliverable()).toBe(false);
  });

  it('kümes zaten kuruluysa "kur" görevi erken biter', () => {
    const g = rich(COOP_UNLOCK_LEVEL);
    g.upgradeCoop();
    g.state.quest = { ...newQuestState(), index: STORY_QUESTS.findIndex((q) => q.id === 'c1') };
    expect(g.doneEarly()).toBe(true);
    expect(g.completeEarly().ok).toBe(true);
    expect(g.quest().id).toBe('c2');
  });

  it('kümes kayıtta saklanır; v2 kayıtta görev sırası kaymaz', () => {
    const g = rich();
    g.upgradeCoop(); g.upgradeCoop();
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } as unknown as Storage;
    storage.setItem('ciftlik.save', JSON.stringify(g.state));
    expect(loadState(now(), storage).coop.level).toBe(2);

    const old = createNewState(now()) as unknown as Record<string, unknown>;
    delete old.coop;
    const v2 = { getItem: () => JSON.stringify({ ...old, version: 2, quest: { index: 9, status: 'active', progress: 1 } }) } as unknown as Storage;
    const s = loadState(now(), v2);
    expect(s.coop).toEqual({ level: 0, startedAt: 0, waiting: 0 });
    expect(STORY_QUESTS[s.quest.index].id).toBe('q11');
  });

  it('kümes açılınca yön oku onu da öğretir', () => {
    const g = new Game(createNewState(now()));
    g.state.learned = ['house', 'field', 'grove', 'market', 'shop'];
    expect(g.knowsAllPlaces()).toBe(true);
    g.state.level = COOP_UNLOCK_LEVEL;
    expect(g.knowsAllPlaces()).toBe(false);
  });
});
