import { describe, expect, it } from 'vitest';
import { loadState } from '../../src/core/save';
import { now, skipTime } from '../../src/core/time';
import { genQuest, NINE_DAILY, NINE_TEMPLATES, questAt, STORY_QUESTS, type QuestCtx } from '../../src/data/quests';
import { Game } from '../../src/game/game';
import { CHOP_HITS, TREE_RESPAWN_S, treePhase, WOOD_PER_TREE } from '../../src/game/rules';
import { createNewState, newQuestState } from '../../src/game/state';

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
    expect(treePhase(g.state, g.state.trees[0], now()).kind).toBe('stump');
    expect(g.chopHit(0)).toEqual({ ok: false, reason: 'not_ready' });

    skipTime(TREE_RESPAWN_S - 1);
    expect(treePhase(g.state, g.state.trees[0], now()).kind).toBe('stump');
    skipTime(2);
    expect(treePhase(g.state, g.state.trees[0], now()).kind).toBe('standing');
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
    expect(s.quest).toMatchObject({ index: 0, status: 'new', progress: 0, done: 0 });
  });
});

/** Nine'nin hikâyedeki n. görevinden başlayan oyun. */
function atQuest(index: number) {
  const s = createNewState(now());
  s.quest = { ...newQuestState(), index };
  return new Game(s);
}

describe('Nane Nine görevleri', () => {
  it('kabul edilen sayaç görevi olaylardan sayılır', () => {
    const g = new Game(createNewState(now()));
    expect(g.acceptQuest().ok).toBe(true);
    g.plant(0, 'wheat');
    g.plant(1, 'wheat');
    expect(g.state.quest.status).toBe('active');
    expect(g.questProgress()).toEqual({ progress: 2, count: 3 });
    g.plant(2, 'wheat');
    expect(g.state.quest.status).toBe('ready');
  });

  it('görev verilmeden önce yapılan iş erken bitirme sayılır, ödül doğrudan verilir', () => {
    const g = new Game(createNewState(now()));
    for (const i of [0, 1, 2]) g.plant(i, 'wheat');
    expect(g.giverStatus()).toBe('new');
    expect(g.doneEarly()).toBe(true);
    const coins = g.state.coins;
    const r = g.completeEarly();
    expect(r.ok).toBe(true);
    expect(g.state.coins).toBe(coins + STORY_QUESTS[0].reward.coins!);
    expect(g.state.hearts).toBe(1);
    expect(g.state.quest).toMatchObject({ index: 1, status: 'new', done: 0 }); // hikâye görevleri günlük sınıra sayılmaz
    // Sıradaki görevin sayaçları bu andan başlar: eski ekimler sayılmaz.
    expect(g.completeEarly()).toEqual({ ok: false, reason: 'not_ready' });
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
    expect(g.state.quest).toMatchObject({ index: 1, status: 'new', progress: 0 });
    expect(g.claimQuest()).toEqual({ ok: false, reason: 'not_ready' });
  });

  it('teslim görevi sepettekini sayar: satılan ürün görevden düşer', () => {
    const g = atQuest(1); // 9 buğday getir
    const s = g.state;
    g.acceptQuest();
    s.basket.wheat = 9;
    expect(g.questProgress()).toEqual({ progress: 9, count: 9 });
    expect(g.deliverable()).toBe(true);
    // Görev "hazır" sayılmaz: pazarda satılırsa ilerleme geri gider.
    g.sellAll();
    expect(s.quest.status).toBe('active');
    expect(g.questProgress()).toEqual({ progress: 0, count: 9 });
    expect(g.deliverable()).toBe(false);
  });

  it('teslim görevi sepetten ürün alır', () => {
    const i5 = STORY_QUESTS.findIndex((q) => q.id === 'q5'); // 6 buğday getir
    const g = atQuest(i5);
    const s = g.state;
    g.acceptQuest();
    s.basket.wheat = 4;
    expect(g.deliverQuest()).toEqual({ ok: false, reason: 'not_enough' });
    expect(g.questProgress()).toEqual({ progress: 4, count: 6 });
    s.basket.wheat = 7;
    expect(g.deliverQuest().ok).toBe(true);
    expect(s.basket.wheat).toBe(1);
    const coins = s.coins;
    g.claimQuest();
    expect(s.coins).toBe(coins + STORY_QUESTS[i5].reward.coins!);
  });

  it('odun görevi eldeki odunu sayar ve teslimde odunu alır', () => {
    const g = atQuest(2); // 6 odun getir
    const s = g.state;
    s.wood = 4;
    g.acceptQuest();
    expect(g.questProgress()).toEqual({ progress: 4, count: 6 });
    expect(g.deliverQuest()).toEqual({ ok: false, reason: 'not_enough' });
    chopDown(g, 0);
    expect(g.questProgress()).toEqual({ progress: 6, count: 6 });
    expect(g.deliverQuest().ok).toBe(true);
    expect(s.wood).toBe(1);
    expect(s.quest.status).toBe('ready');
  });

  it('erken bitirilen teslim görevi ürünleri de alır', () => {
    const g = atQuest(1);
    g.state.basket.wheat = 10;
    expect(g.doneEarly()).toBe(true);
    expect(g.completeEarly().ok).toBe(true);
    expect(g.state.basket.wheat).toBe(1);
  });

  it(`Nine günde ${NINE_DAILY} rica verir, ertesi gün yenileri gelir`, () => {
    const g = atQuest(STORY_QUESTS.length);
    g.state.level = 6;
    for (let k = 0; k < NINE_DAILY; k++) {
      expect(g.giverStatus()).toBe('new');
      g.acceptQuest();
      g.state.quest.status = 'ready';
      expect(g.claimQuest().ok).toBe(true);
    }
    expect(g.giverStatus()).toBe('resting');
    expect(g.acceptQuest()).toEqual({ ok: false, reason: 'locked' });
    expect(g.needsVisit()).toBe(false);
    skipTime(24 * 3600);
    expect(g.giverStatus()).toBe('new');
    expect(g.questState().done).toBe(0);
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

  it('seviye isteyen hikâye görevi beklerken Nine günlük rica verir; seviye gelince hikâye öne geçer', () => {
    const idx = STORY_QUESTS.findIndex((q) => q.id === 'q11'); // mısır, seviye 4
    const g = atQuest(idx);
    g.state.level = 3;
    expect(g.inStory()).toBe(false);
    expect(g.pendingStory()?.id).toBe('q11');
    expect(g.quest().id).not.toBe('q11');
    expect(g.giverStatus()).toBe('new');
    // Kabul edilmemiş rica seviye atlayınca hikâyeye yer açar.
    g.state.level = 4;
    expect(g.inStory()).toBe(true);
    expect(g.quest().id).toBe('q11');
    expect(g.acceptQuest().ok).toBe(true);
  });

  it('kabul edilen günlük rica seviye atlansa da değişmez; bitince hikâyeye dönülür', () => {
    const idx = STORY_QUESTS.findIndex((q) => q.id === 'q11');
    const g = atQuest(idx);
    g.state.level = 3;
    g.acceptQuest();
    const daily = g.quest();
    g.state.level = 4;
    expect(g.quest()).toEqual(daily);
    g.state.quest.status = 'ready';
    expect(g.claimQuest().ok).toBe(true);
    expect(g.state.quest).toMatchObject({ index: idx, daily: 1, done: 1 });
    expect(g.quest().id).toBe('q11');
  });

  it('ilk gün hikâyede günlük sınır yok: ilk beş görev art arda alınır', () => {
    const g = new Game(createNewState(now()));
    g.state.level = 3;
    for (let i = 0; i < 6; i++) {
      expect(g.resting()).toBe(false);
      expect(g.acceptQuest().ok, `görev ${i}`).toBe(true);
      g.state.quest.status = 'ready';
      expect(g.claimQuest().ok).toBe(true);
    }
    expect(g.state.quest).toMatchObject({ index: 6, done: 0 });
  });

  it('hikâyeden sonra görevler giderek zorlaşır ve kaydedilir', () => {
    const ctx: QuestCtx = { level: 8, basketCap: 40, coop: 1, cows: 1, crops: ['wheat', 'carrot'], upgradesLeft: 3, plotsLocked: 0, givers: ['nine', 'diken'], board: true, goods: ['flour', 'bread'] };
    const r = () => 0.3;
    for (const [i, t] of NINE_TEMPLATES.entries()) {
      if (t.fixed) continue; // iyilik görevi: adet hep 1
      const a = t.pick(1, ctx, r), b = t.pick(5, ctx, r);
      expect(b.count, `şablon ${i}`).toBeGreaterThan(a.count);
      expect(t.make(b.count, b.item).reward.coins!).toBeGreaterThan(t.make(a.count, a.item).reward.coins!);
    }
    const gen = genQuest(NINE_TEMPLATES, 2, ctx, r);
    expect(questAt(STORY_QUESTS.length + 1, gen)).toEqual(questAt(STORY_QUESTS.length + 1, gen));
    // Aynı şablon art arda gelmez
    expect(genQuest(NINE_TEMPLATES, 2, ctx, r, gen.tpl).tpl).not.toBe(gen.tpl);

    const g = atQuest(STORY_QUESTS.length);
    const q = g.quest();
    expect(g.state.quest.gen).toBeDefined();
    expect(g.quest()).toEqual(q); // tarif saklandığı için görev değişmez
  });
});

describe('çanta ile satış', () => {
  it('sellItem yalnızca seçilen üründen satar, kısmi satış yapılabilir', () => {
    const g = new Game(createNewState(now()));
    const s = g.state;
    s.basket = { wheat: 5, carrot: 3 };
    const coins = s.coins;
    const r = g.sellItem('wheat', 2);
    expect(r.ok).toBe(true);
    expect(s.basket).toEqual({ wheat: 3, carrot: 3 });
    expect(s.coins).toBeGreaterThan(coins);
    expect(g.sellItem('wheat').ok).toBe(true);
    expect(s.basket).toEqual({ carrot: 3 });
    expect(g.sellItem('wheat')).toEqual({ ok: false, reason: 'empty' });
    expect(g.sellAll().ok).toBe(true);
    expect(s.basket).toEqual({});
  });
});

describe('önceden yapılan güçlendirme / tarla', () => {
  it('görevden önce güçlendirme alındıysa "güçlendirme al" görevi takılmaz', async () => {
    const { Game } = await import('../../src/game/game');
    const { STORY_QUESTS } = await import('../../src/data/quests');
    const { createNewState } = await import('../../src/game/state');
    const { now } = await import('../../src/core/time');
    const s = createNewState(now());
    s.coins = 1000;
    const g = new Game(s);
    // Seviye 1'de alınabilen her şeyi önceden al.
    expect(g.buyUpgrade('speed').ok).toBe(true);
    expect(g.buyUpgrade('basket').ok).toBe(true);
    s.quest.index = STORY_QUESTS.findIndex((q) => q.id === 'u1');
    s.quest.base = { ...s.counters };
    expect(g.quest('nine').id).toBe('u1');
    expect(g.doneEarly('nine')).toBe(true);
    // Görev kabul edilmiş ve aktifse de kendiliğinden hazır olur.
    s.quest.status = 'active';
    g.touch();
    expect(s.quest.status).toBe('ready');
  });

  it('önceden açılan tarla "yeni tarla aç" görevini tamamlar', async () => {
    const { Game } = await import('../../src/game/game');
    const { STORY_QUESTS } = await import('../../src/data/quests');
    const { createNewState } = await import('../../src/game/state');
    const { now } = await import('../../src/core/time');
    const s = createNewState(now());
    s.level = 2;
    s.plots[3].unlocked = true;
    const g = new Game(s);
    s.quest.index = STORY_QUESTS.findIndex((q) => q.id === 'q6');
    s.quest.base = { ...s.counters };
    expect(g.doneEarly('nine')).toBe(true);
  });
});
