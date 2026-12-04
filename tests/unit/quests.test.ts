import { describe, expect, it } from 'vitest';
import { loadState } from '../../src/core/save';
import { now, skipTime } from '../../src/core/time';
import { questAt, STORY_QUESTS } from '../../src/data/quests';
import { Game } from '../../src/game/game';
import { CHOP_HITS, TREE_RESPAWN_S, treePhase, WOOD_PER_TREE } from '../../src/game/rules';
import { createNewState } from '../../src/game/state';

function chopDown(g: Game, i: number) {
  let r = g.chopHit(i);
  for (let k = 1; k < CHOP_HITS; k++) r = g.chopHit(i);
  return r;
}

describe('ağaç kesme', () => {
  it('birkaç vuruşta devrilir, odun verir, sonra yeniden biter', () => {
    const g = new Game(createNewState(now()));
    const first = g.chopHit(0);
    expect(first).toEqual({ ok: true, hits: 1, felled: false, wood: 0 });
    expect(g.state.wood).toBe(0);
    let last = first;
    for (let k = 1; k < CHOP_HITS; k++) last = g.chopHit(0);
    expect(last).toEqual({ ok: true, hits: CHOP_HITS, felled: true, wood: WOOD_PER_TREE });
    expect(g.state.wood).toBe(WOOD_PER_TREE);
    expect(g.state.stats.chopped).toBe(1);
    expect(treePhase(g.state.trees[0], now()).kind).toBe('stump');
    expect(g.chopHit(0)).toEqual({ ok: false, reason: 'not_ready' });

    skipTime(TREE_RESPAWN_S - 1);
    expect(treePhase(g.state.trees[0], now()).kind).toBe('stump');
    skipTime(2);
    expect(treePhase(g.state.trees[0], now()).kind).toBe('standing');
    const again = chopDown(g, 0);
    expect(again).toMatchObject({ ok: true, felled: true });
    expect(g.state.wood).toBe(WOOD_PER_TREE * 2);
  });

  it('kesilmiş ağaç kayıtta saklanır', () => {
    const g = new Game(createNewState(now()));
    chopDown(g, 3);
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } as unknown as Storage;
    storage.setItem('ciftlik.save', JSON.stringify(g.state));
    const back = loadState(now(), storage);
    expect(back.trees[3].choppedAt).toBeGreaterThan(0);
    expect(back.wood).toBe(WOOD_PER_TREE);
  });

  it('eski (v1) kayıt ağaç, odun ve görev alanlarını alır', () => {
    const old = createNewState(now()) as unknown as Record<string, unknown>;
    delete old.trees; delete old.wood; delete old.quest; delete old.hearts;
    const storage = { getItem: () => JSON.stringify({ ...old, version: 1, coins: 77 }) } as unknown as Storage;
    const s = loadState(now(), storage);
    expect(s.coins).toBe(77);
    expect(s.trees.length).toBe(9);
    expect(s.wood).toBe(0);
    expect(s.quest).toEqual({ index: 0, status: 'new', progress: 0 });
  });
});

describe('Nane Nine görevleri', () => {
  it('kabul edilmeyen görev ilerlemez; kabul edince olaylardan sayılır', () => {
    const g = new Game(createNewState(now()));
    g.plant(0, 'wheat');
    expect(g.questProgress()).toEqual({ progress: 0, count: 3 });
    expect(g.acceptQuest().ok).toBe(true);
    g.plant(1, 'wheat');
    g.plant(2, 'wheat');
    expect(g.state.quest.status).toBe('active');
    expect(g.questProgress().progress).toBe(2);
    g.state.plots[3].unlocked = true;
    g.plant(3, 'wheat');
    expect(g.state.quest.status).toBe('ready');
  });

  it('ödül verir, kalp ekler ve sıradaki göreve geçer', () => {
    const g = new Game(createNewState(now()));
    g.acceptQuest();
    for (const i of [0, 1, 2]) g.plant(i, 'wheat');
    const coins = g.state.coins;
    const r = g.claimQuest();
    expect(r.ok).toBe(true);
    expect(g.state.coins).toBe(coins + STORY_QUESTS[0].reward.coins!);
    expect(g.state.hearts).toBe(1);
    expect(g.state.quest).toEqual({ index: 1, status: 'new', progress: 0 });
    expect(g.claimQuest()).toEqual({ ok: false, reason: 'not_ready' });
  });

  it('teslim görevi sepetten ürün alır', () => {
    const s = createNewState(now());
    s.quest = { index: 4, status: 'new', progress: 0 }; // 6 buğday getir
    const g = new Game(s);
    g.acceptQuest();
    s.basket.wheat = 4;
    expect(g.deliverQuest()).toEqual({ ok: false, reason: 'not_enough' });
    expect(g.questProgress()).toEqual({ progress: 4, count: 6 });
    s.basket.wheat = 7;
    expect(g.deliverQuest().ok).toBe(true);
    expect(s.basket.wheat).toBe(1);
    const gems = s.gems;
    g.claimQuest();
    expect(s.gems).toBe(gems + 2);
  });

  it('odun görevi eldeki odunu sayar ve teslimde odunu alır', () => {
    const s = createNewState(now());
    s.wood = 4; // görevden önce kesilmiş odun da sayılır
    s.quest = { index: 2, status: 'new', progress: 0 }; // 6 odun getir
    const g = new Game(s);
    g.acceptQuest();
    expect(g.questProgress()).toEqual({ progress: 4, count: 6 });
    expect(g.deliverQuest()).toEqual({ ok: false, reason: 'not_enough' });
    chopDown(g, 0);
    expect(g.questProgress()).toEqual({ progress: 6, count: 6 });
    expect(g.deliverQuest().ok).toBe(true);
    expect(s.wood).toBe(1);
    expect(s.quest.status).toBe('ready');
  });

  it('yön oku için öğrenilen yerler kaydedilir; eski kayıttan çıkarılır', () => {
    const g = new Game(createNewState(now()));
    expect(g.knowsAllPlaces()).toBe(false);
    g.plant(0, 'wheat');
    chopDown(g, 0);
    expect(g.state.learned).toEqual(['field', 'grove']);
    for (const p of ['house', 'market', 'shop'] as const) g.learn(p);
    expect(g.knowsAllPlaces()).toBe(true);

    const old = createNewState(now()) as unknown as Record<string, unknown>;
    delete old.learned;
    (old.stats as Record<string, number>).sold = 5;
    const storage = { getItem: () => JSON.stringify(old) } as unknown as Storage;
    expect(loadState(now(), storage).learned).toEqual(['market']);
  });

  it('seviye isteyen görev kilitli kalır', () => {
    const s = createNewState(now());
    s.quest = { index: 10, status: 'new', progress: 0 }; // mısır, seviye 4
    const g = new Game(s);
    expect(g.questLocked()).toBe(true);
    expect(g.acceptQuest()).toEqual({ ok: false, reason: 'locked' });
    s.level = 4;
    expect(g.acceptQuest().ok).toBe(true);
  });

  it('hikâyeden sonra görevler giderek zorlaşır', () => {
    const a = questAt(STORY_QUESTS.length, 5);
    const b = questAt(STORY_QUESTS.length + 4, 5);
    expect(a.goal.type).toBe(b.goal.type);
    expect(b.goal.count).toBeGreaterThan(a.goal.count);
    expect((b.reward.coins ?? 0)).toBeGreaterThan(a.reward.coins ?? 0);
  });
});
