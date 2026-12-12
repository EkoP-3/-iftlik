import { describe, expect, it } from 'vitest';
import { loadState } from '../../src/core/save';
import { now, skipTime } from '../../src/core/time';
import { COW_CYCLE_S } from '../../src/data/animals';
import { FACTORY_BY_ID, RECIPE_BY_ID } from '../../src/data/factories';
import { AWAKEN_ITEMS, HEART_LEVEL, ROOT_TIER_LEVELS, ROOTS_DEF, TIER_SPEEDUP } from '../../src/data/heart';
import { STORY_QUESTS } from '../../src/data/quests';
import { PLOT_UNLOCK_COSTS } from '../../src/data/upgrades';
import { Game } from '../../src/game/game';
import { basketCapacity, cowPhase, factorySlots, growthMultiplier, herdMultiplier } from '../../src/game/rules';
import { createNewState, newQuestState } from '../../src/game/state';

function game(level = HEART_LEVEL) {
  const s = createNewState(now());
  s.level = level;
  s.coins = 5000;
  s.wood = 200;
  s.hearts = 30;
  s.upgrades.basket = 6;
  return new Game(s);
}

/** Sepetin istediklerini (kalp ve odun hariç) sepete koyar. */
function stock(g: Game, items: Record<string, number>) {
  for (const [id, n] of Object.entries(items)) {
    if (id === 'heart' || id === 'wood') continue;
    g.state.basket[id] = (g.state.basket[id] ?? 0) + n;
  }
}

/** Kalbi uyandırır (seviye HEART_LEVEL'dan düşükse uyanış için geçici olarak yükseltilir). */
function awaken(g: Game) {
  const level = g.state.level;
  g.state.level = Math.max(level, HEART_LEVEL);
  stock(g, AWAKEN_ITEMS);
  const r = g.offerAll('awaken');
  expect(r.ok && r.done).toBe(true);
  g.state.level = level;
}

describe('Adanın Kalbi', () => {
  it(`seviye ${HEART_LEVEL}'de açılır; önce yalnızca uyanış sepeti vardır`, () => {
    const g = game(HEART_LEVEL - 1);
    expect(g.heartUnlocked()).toBe(false);
    expect(g.offer('awaken', 'wheat')).toEqual({ ok: false, reason: 'locked' });
    g.state.level = HEART_LEVEL;
    expect(g.heartUnlocked()).toBe(true);
    expect(g.openBaskets().map((b) => b.key)).toEqual(['awaken']);
    expect(g.bridgeOpen()).toBe(false);
  });

  it('kalemler parça parça bırakılır, ilerleme saklanır; kalpler harcanır ama dostluk düşmez', () => {
    const g = game();
    g.state.basket.wheat = 2;
    const r = g.offer('awaken', 'wheat');
    expect(r).toEqual({ ok: true, amount: 2, done: false });
    expect(g.state.basket.wheat).toBeUndefined();
    expect(g.basketLines('awaken')!.find((l) => l.id === 'wheat')!.given).toBe(2);
    expect(g.offer('awaken', 'wheat')).toEqual({ ok: false, reason: 'not_enough' });

    g.offer('awaken', 'heart');
    expect(g.state.hearts).toBe(30);
    expect(g.spendableHearts()).toBe(30 - AWAKEN_ITEMS.heart);
    // Fazlası alınmaz.
    g.state.basket.wheat = 50;
    g.offer('awaken', 'wheat');
    expect(g.state.basket.wheat).toBe(50 - (AWAKEN_ITEMS.wheat - 2));
  });

  it('uyanış köprüyü açar; sonra 4 kökün ilk basamağı açılır', () => {
    const g = game();
    let done: { total: number; milestone: unknown } | null = null;
    g.events.on('offeringDone', (e) => (done = e));
    awaken(g);
    expect(done!.total).toBe(1);
    expect(done!.milestone).toBeTruthy();
    expect(g.bridgeOpen()).toBe(true);
    expect(g.openBaskets().map((b) => b.key)).toEqual(['soil:1', 'herd:1', 'craft:1', 'shore:1']);
  });

  it('kökler süreleri kısaltır; Kıyı kökü vadide tarla açar', () => {
    const g = game();
    awaken(g);
    const m0 = growthMultiplier(g.state);
    stock(g, ROOTS_DEF.soil.tiers[0].items);
    expect(g.offerAll('soil:1').ok).toBe(true);
    expect(g.state.heart.roots.soil).toBe(1);
    expect(growthMultiplier(g.state)).toBeCloseTo(m0 * (1 - TIER_SPEEDUP));
    // 2. basamak kendi seviyesinde açılır.
    expect(g.openBaskets().find((b) => b.root === 'soil')).toBeUndefined();
    g.state.level = ROOT_TIER_LEVELS[1];
    expect(g.openBaskets().find((b) => b.root === 'soil')!.key).toBe('soil:2');

    stock(g, ROOTS_DEF.herd.tiers[0].items);
    g.offerAll('herd:1');
    expect(herdMultiplier(g.state)).toBeCloseTo(1 - TIER_SPEEDUP);
    const cow = { startedAt: now(), waiting: 0 };
    skipTime(COW_CYCLE_S * (1 - TIER_SPEEDUP) + 1);
    expect(cowPhase(cow, now(), herdMultiplier(g.state)).kind).toBe('ready');

    const farm = PLOT_UNLOCK_COSTS.length;
    expect(g.state.plots[farm].unlocked).toBe(false);
    stock(g, ROOTS_DEF.shore.tiers[0].items);
    g.offerAll('shore:1');
    expect(g.state.plots.slice(farm, farm + 3).every((p) => p.unlocked)).toBe(true);
    expect(g.state.plots[farm + 3].unlocked).toBe(false);
    // Vadideki tarlalar altınla açılmaz.
    expect(g.nextLockedPlot()).toBeLessThan(farm);
    expect(g.state.heart.total).toBe(4);
  });

  it('hikâye görevi ilk ikramı sayar', () => {
    const g = game();
    const i = STORY_QUESTS.findIndex((q) => q.id === 'h1');
    g.state.quest = { ...newQuestState(g.state.counters), index: i };
    g.acceptQuest();
    awaken(g);
    expect(g.questState().status).toBe('ready');
  });
});

describe('atölyeler', () => {
  function withMill(level = FACTORY_BY_ID.mill.level) {
    const g = game(level);
    awaken(g);
    expect(g.buildFactory('mill')).toEqual({ ok: true });
    return g;
  }

  it('değirmen köprü açılmadan ve seviye yetmeden kurulamaz', () => {
    const g = game(FACTORY_BY_ID.mill.level);
    expect(g.buildFactory('mill')).toEqual({ ok: false, reason: 'locked' });
    awaken(g);
    g.state.level = FACTORY_BY_ID.mill.level - 1;
    expect(g.buildFactory('mill')).toEqual({ ok: false, reason: 'locked' });
    g.state.level = FACTORY_BY_ID.mill.level;
    const coins = g.state.coins;
    expect(g.buildFactory('mill')).toEqual({ ok: true });
    expect(g.state.coins).toBe(coins - FACTORY_BY_ID.mill.coins);
    expect(g.buildFactory('mill')).toEqual({ ok: false, reason: 'max_level' });
  });

  it('tarifler sıraya girer, sırayla biter; biten ürün toplanınca sepete girer', () => {
    const g = withMill();
    g.state.basket.wheat = 6;
    expect(g.startCraft('mill', 'flour').ok).toBe(true);
    expect(g.startCraft('mill', 'flour').ok).toBe(true);
    expect(g.state.basket.wheat).toBeUndefined();
    expect(g.startCraft('mill', 'flour')).toEqual({ ok: false, reason: 'busy' });
    expect(g.collectFactory('mill')).toEqual({ ok: false, reason: 'not_ready' });
    skipTime(RECIPE_BY_ID.flour.seconds + 1);
    expect(g.factoryReady('mill')).toBe(1);
    const r = g.collectFactory('mill');
    expect(r.ok && r.items.flour).toBe(1);
    expect(g.state.basket.flour).toBe(1);
    skipTime(RECIPE_BY_ID.flour.seconds + 1);
    g.collectFactory('mill');
    expect(g.state.basket.flour).toBe(2);
    expect(g.state.stats.crafted).toBe(2);
  });

  it('girdi eksikse başlamaz; sepet doluysa ürün atölyede bekler', () => {
    const g = withMill();
    g.state.basket.wheat = 2;
    expect(g.startCraft('mill', 'flour')).toEqual({ ok: false, reason: 'not_enough' });
    g.state.basket.wheat = 3;
    g.startCraft('mill', 'flour');
    g.state.basket.corn = basketCapacity(g.state);
    skipTime(RECIPE_BY_ID.flour.seconds + 1);
    expect(g.collectFactory('mill')).toEqual({ ok: false, reason: 'basket_full' });
    expect(g.factoryReady('mill')).toBe(1);
  });

  it('fırının tarifleri seviyeyle açılır; Atölye kökü yuva ekler', () => {
    const g = withMill(FACTORY_BY_ID.bakery.level);
    expect(g.buildFactory('bakery')).toEqual({ ok: true });
    expect(g.recipesOf('bakery').map((r) => r.id)).toEqual(['bread']);
    g.state.level = RECIPE_BY_ID.carrotcake.level;
    expect(g.recipesOf('bakery').map((r) => r.id)).toEqual(['bread', 'cornbread', 'carrotcake']);
    g.state.level = FACTORY_BY_ID.bakery.level - 1;
    expect(g.recipesOf('bakery')).toEqual([]);
    expect(factorySlots(g.state, 'bakery')).toBe(2);
    g.state.heart.roots.craft = 2;
    expect(factorySlots(g.state, 'bakery')).toBe(3);
  });

  it('değirmen görevi kurulumu, un görevi öğütülen unu sayar', () => {
    const g = game(FACTORY_BY_ID.mill.level);
    awaken(g);
    const i = STORY_QUESTS.findIndex((q) => q.id === 'm1');
    g.state.quest = { ...newQuestState(g.state.counters), index: i };
    g.acceptQuest();
    g.buildFactory('mill');
    expect(g.questState().status).toBe('ready');
    g.claimQuest();
    expect(g.quest().id).toBe('m2');
    g.acceptQuest();
    g.state.basket.wheat = 6;
    g.startCraft('mill', 'flour');
    g.startCraft('mill', 'flour');
    skipTime(RECIPE_BY_ID.flour.seconds * 2 + 2);
    g.collectFactory('mill');
    expect(g.questProgress().progress).toBe(2);
  });

  it('atölye ve kalp kayıtta saklanır; eski kayıt boş başlar', () => {
    const g = withMill();
    g.state.basket.wheat = 3;
    g.startCraft('mill', 'flour');
    g.state.level = Math.max(g.state.level, HEART_LEVEL);
    expect(g.offer('soil:1', 'heart').ok).toBe(true);
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } as unknown as Storage;
    storage.setItem('ciftlik.save', JSON.stringify(g.state));
    const s = loadState(now(), storage);
    expect(s.factories.mill).toEqual(g.state.factories.mill);
    expect(s.heart).toEqual(g.state.heart);
    expect(s.heartsSpent).toBe(g.state.heartsSpent);

    const old = createNewState(now()) as unknown as Record<string, unknown>;
    delete old.factories;
    delete old.heart;
    old.plots = (old.plots as unknown[]).slice(0, 9);
    const v5 = { getItem: () => JSON.stringify({ ...old, version: 5, quest: { index: 17, status: 'new' } }) } as unknown as Storage;
    const o = loadState(now(), v5);
    expect(o.factories.mill.built).toBe(false);
    expect(o.heart.total).toBe(0);
    expect(o.plots.length).toBe(g.state.plots.length);
    // Eski hikâyenin hepsi bitmiş: v11'de araya giren ilk yeni görevden (çilek) devam edilir.
    expect(STORY_QUESTS[o.quest.index].id).toBe('s1');
    expect(o.quest.skip).toContain('m2');
  });
});
