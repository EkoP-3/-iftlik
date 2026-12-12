import { describe, expect, it } from 'vitest';
import { now, skipTime } from '../../src/core/time';
import { PRODUCTS } from '../../src/data/animals';
import { CROP_BY_ID } from '../../src/data/crops';
import { FACTORY_BY_ID } from '../../src/data/factories';
import {
  AWAKEN_ITEMS, HEART_LEVEL, MILESTONES, ROOT_MAX, ROOT_TIER_LEVELS, ROOTS, ROOTS_DEF, SHORE_BASKET_BONUS, TIER_SPEEDUP,
  type RootId,
} from '../../src/data/heart';
import { PLOT_UNLOCK_COSTS } from '../../src/data/upgrades';
import { Game } from '../../src/game/game';
import {
  basketCapacity, CHOP_HITS, factorySlots, growthMultiplier, sellPrice, TREE_RESPAWN_S, treePhase, treeRespawnSeconds,
  WOOD_PER_TREE, woodPerTree,
} from '../../src/game/rules';
import { createNewState } from '../../src/game/state';

function game(level = HEART_LEVEL) {
  const s = createNewState(now());
  s.level = level;
  s.coins = 5000;
  s.wood = 2000;
  s.hearts = 300;
  return new Game(s);
}

/** Sepetin istediklerini (kalp ve odun hariç) sepete koyar. */
function stock(g: Game, items: Record<string, number>) {
  for (const [id, n] of Object.entries(items)) {
    if (id === 'heart' || id === 'wood') continue;
    g.state.basket[id] = (g.state.basket[id] ?? 0) + n;
  }
}

function awaken(g: Game) {
  stock(g, AWAKEN_ITEMS);
  expect(g.offerAll('awaken')).toMatchObject({ ok: true, done: true });
}

/** Kökün sıradaki basamağını doldurur (seviye yetmeli). */
function feed(g: Game, root: RootId) {
  const tier = g.state.heart.roots[root] + 1;
  stock(g, ROOTS_DEF[root].tiers[tier - 1].items);
  expect(g.offerAll(`${root}:${tier}`)).toMatchObject({ ok: true, done: true });
  expect(g.state.heart.roots[root]).toBe(tier);
}

/** Kalbi uyandırır, kökü istenen basamağa kadar besler (seviye en az o basamağın seviyesi olur). */
function grow(g: Game, root: RootId, tier: number) {
  if (!g.bridgeOpen()) awaken(g);
  g.state.level = Math.max(g.state.level, ROOT_TIER_LEVELS[tier - 1]);
  while (g.state.heart.roots[root] < tier) feed(g, root);
}

const ITEMS = new Set(['wheat', 'carrot', 'corn', 'strawberry', 'sunflower', 'lavender', 'egg', 'milk', 'flour', 'cornmeal',
  'bread', 'cornbread', 'carrotcake', 'wood', 'heart']);

describe('Adanın Kalbi: veriler', () => {
  it('her kökün ROOT_MAX basamağı var; sepetler bugünkü ürünlerden, orta boy bir sepete sığar', () => {
    expect(ROOT_TIER_LEVELS).toEqual([20, 23, 28, 32, 36]);
    expect(ROOT_TIER_LEVELS).toHaveLength(ROOT_MAX);
    expect(HEART_LEVEL).toBe(ROOT_TIER_LEVELS[0]);
    for (const r of ROOTS) {
      const tiers = ROOTS_DEF[r].tiers;
      expect(tiers, r).toHaveLength(ROOT_MAX);
      let prev = 0;
      for (const [k, t] of tiers.entries()) {
        for (const id of Object.keys(t.items)) {
          expect(ITEMS.has(id), `${r}:${k + 1} ${id}`).toBe(true);
          if (id !== 'wood' && id !== 'heart') expect(CROP_BY_ID[id] ?? PRODUCTS[id], id).toBeTruthy();
        }
        const goods = Object.entries(t.items).filter(([id]) => id !== 'wood' && id !== 'heart').reduce((a, [, n]) => a + n, 0);
        expect(goods, `${r}:${k + 1}`).toBeLessThanOrEqual(40);
        // Kalp isteği basamakla artar.
        expect(t.items.heart, `${r}:${k + 1}`).toBeGreaterThanOrEqual(prev);
        prev = t.items.heart;
        expect(t.gives.toLowerCase()).not.toContain('yakında');
      }
    }
  });

  it('kilometre taşları 21 ikrama kadar gider, ödüller büyür, XP vermez', () => {
    const totals = MILESTONES.map((m) => m.total);
    expect(totals).toEqual([1, 3, 6, 10, 15, 21]);
    expect(totals.at(-1)).toBe(1 + ROOTS.length * ROOT_MAX);
    let gems = 0;
    let coins = 0;
    for (const m of MILESTONES.slice(1)) {
      expect(m.reward?.xp, m.text).toBeUndefined();
      expect(m.reward!.gems!).toBeGreaterThan(gems);
      expect(m.reward!.coins!).toBeGreaterThan(coins);
      gems = m.reward!.gems!;
      coins = m.reward!.coins!;
    }
  });
});

describe('Adanın Kalbi: basamak seviyeleri', () => {
  it('basamak seviyesi gelmeden beslenemez (locked), gelince açılır', () => {
    const g = game();
    grow(g, 'soil', 2);
    grow(g, 'herd', 2);
    g.state.level = ROOT_TIER_LEVELS[2] - 1;
    expect(g.rootTierOpen(3)).toBe(false);
    expect(g.nextTier('soil')).toEqual({ tier: 3, key: 'soil:3', open: false, level: ROOT_TIER_LEVELS[2] });
    expect(g.openBaskets().map((b) => b.key)).toEqual(['craft:1', 'shore:1']);
    stock(g, ROOTS_DEF.soil.tiers[2].items);
    expect(g.canOffer('soil:3', 'corn')).toBe(false);
    expect(g.offer('soil:3', 'corn')).toEqual({ ok: false, reason: 'locked' });
    expect(g.offerAll('soil:3').ok).toBe(false);
    expect(g.state.heart.given['soil:3']).toBeUndefined();

    g.state.level = ROOT_TIER_LEVELS[2];
    expect(g.openBaskets().map((b) => b.key)).toEqual(['soil:3', 'herd:3', 'craft:1', 'shore:1']);
    expect(g.offer('soil:3', 'corn')).toMatchObject({ ok: true, done: false });
    // Sıranın ilerisindeki basamak (4) seviye yetse de beslenemez.
    g.state.level = 40;
    expect(g.offer('soil:4', 'strawberry')).toEqual({ ok: false, reason: 'locked' });
  });

  it('tamamlanan kökün sepeti kalmaz', () => {
    const g = game();
    grow(g, 'soil', ROOT_MAX);
    expect(g.nextTier('soil')).toBeNull();
    expect(g.openBaskets().some((b) => b.root === 'soil')).toBe(false);
    expect(g.basketLines(`soil:${ROOT_MAX + 1}`)).toBeNull();
    expect(g.offer(`soil:${ROOT_MAX + 1}`, 'corn')).toEqual({ ok: false, reason: 'locked' });
  });
});

describe('Adanın Kalbi: basamak etkileri', () => {
  it('3. basamak sepeti parça parça dolar, tamamlanınca etkisi gelir', () => {
    const g = game();
    grow(g, 'soil', 2);
    const m2 = growthMultiplier(g.state);
    g.state.level = ROOT_TIER_LEVELS[2];
    let done: { root: RootId | null; tier: number } | null = null;
    g.events.on('offeringDone', (e) => (done = e));
    const items = ROOTS_DEF.soil.tiers[2].items;
    g.state.basket.corn = 4;
    expect(g.offer('soil:3', 'corn')).toEqual({ ok: true, amount: 4, done: false });
    expect(g.basketLines('soil:3')!.find((l) => l.id === 'corn')!.given).toBe(4);
    stock(g, { ...items, corn: items.corn - 4 });
    expect(g.offerAll('soil:3')).toMatchObject({ ok: true, done: true });
    expect(done).toMatchObject({ root: 'soil', tier: 3 });
    expect(g.state.heart.roots.soil).toBe(3);
    expect(g.state.heart.given['soil:3']).toBeUndefined();
    expect(growthMultiplier(g.state)).toBeCloseTo((m2 * (1 - 3 * TIER_SPEEDUP)) / (1 - 2 * TIER_SPEEDUP));
  });

  it('Atölye kökü 2. ve 4. basamakta birer yuva ekler', () => {
    const g = game();
    const base = FACTORY_BY_ID.mill.slots;
    grow(g, 'craft', 1);
    expect(factorySlots(g.state, 'mill')).toBe(base);
    grow(g, 'craft', 3);
    expect(factorySlots(g.state, 'mill')).toBe(base + 1);
    grow(g, 'craft', 4);
    expect(factorySlots(g.state, 'mill')).toBe(base + 2);
    expect(factorySlots(g.state, 'bakery')).toBe(FACTORY_BY_ID.bakery.slots + 2);
    grow(g, 'craft', 5);
    expect(factorySlots(g.state, 'mill')).toBe(base + 2);
  });

  it('Kıyı 3 (Ambar) sepeti büyütür, yeni tarla açmaz', () => {
    const g = game();
    grow(g, 'shore', 2);
    const farm = PLOT_UNLOCK_COSTS.length;
    expect(g.state.plots.slice(farm).every((p) => p.unlocked)).toBe(true);
    const unlocked = g.state.plots.filter((p) => p.unlocked).length;
    const cap = basketCapacity(g.state);
    let plots: number[] = [];
    g.events.on('offeringDone', (e) => (plots = e.plots));
    grow(g, 'shore', 3);
    expect(basketCapacity(g.state)).toBe(cap + SHORE_BASKET_BONUS);
    expect(plots).toEqual([]);
    expect(g.state.plots.filter((p) => p.unlocked).length).toBe(unlocked);
    // Eski sınırda dolu sepet artık hasat alır.
    g.state.basket = { egg: cap };
    expect(g.plant(0, 'wheat').ok).toBe(true);
    skipTime(CROP_BY_ID.wheat.growSeconds + 1);
    expect(g.harvest(0).ok).toBe(true);
  });

  it('Kıyı 4: pazarda her şey %5 daha değerli', () => {
    const g = game();
    grow(g, 'shore', 3);
    expect(sellPrice(g.state, 'milk')).toBe(PRODUCTS.milk.sellPrice);
    expect(sellPrice(g.state, 'cornbread')).toBe(PRODUCTS.cornbread.sellPrice);
    grow(g, 'shore', 4);
    expect(sellPrice(g.state, 'milk')).toBe(Math.round(PRODUCTS.milk.sellPrice * 1.05));
    expect(sellPrice(g.state, 'cornbread')).toBe(Math.round(PRODUCTS.cornbread.sellPrice * 1.05));
    expect(sellPrice(g.state, 'lavender')).toBe(Math.round(CROP_BY_ID.lavender.sellPrice * 1.05));
    g.state.basket = { cornbread: 2 };
    const coins = g.state.coins;
    expect(g.sellItem('cornbread')).toMatchObject({ ok: true, coins: 2 * 147 });
    expect(g.state.coins).toBe(coins + 2 * 147);
  });

  it('Kıyı 5: ağaçlar iki kat hızlı biter, ağaç başına +1 odun', () => {
    const g = game();
    grow(g, 'shore', 4);
    expect(woodPerTree(g.state)).toBe(WOOD_PER_TREE);
    expect(treeRespawnSeconds(g.state)).toBe(TREE_RESPAWN_S);
    grow(g, 'shore', 5);
    expect(woodPerTree(g.state)).toBe(WOOD_PER_TREE + 1);
    expect(treeRespawnSeconds(g.state)).toBe(TREE_RESPAWN_S / 2);

    const wood = g.state.wood;
    let r = g.chopHit(0);
    for (let k = 1; k < CHOP_HITS; k++) r = g.chopHit(0);
    expect(r).toMatchObject({ ok: true, felled: true, wood: WOOD_PER_TREE + 1 });
    expect(g.state.wood).toBe(wood + WOOD_PER_TREE + 1);
    skipTime(TREE_RESPAWN_S / 2 - 1);
    expect(treePhase(g.state, g.state.trees[0], now()).kind).toBe('stump');
    skipTime(2);
    expect(treePhase(g.state, g.state.trees[0], now()).kind).toBe('standing');
    expect(g.chopHit(0).ok).toBe(true);
  });

  it('bütün kökler biter: 21 ikram, bütün kilometre taşlarının ödülleri gelir', () => {
    const g = game(ROOT_TIER_LEVELS[ROOT_MAX - 1]);
    const gems = g.state.gems;
    const coins = g.state.coins;
    const seen: number[] = [];
    g.events.on('offeringDone', (e) => { if (e.milestone) seen.push(e.milestone.total); });
    awaken(g);
    for (let t = 1; t <= ROOT_MAX; t++) for (const r of ROOTS) feed(g, r);
    expect(g.state.heart.total).toBe(1 + ROOTS.length * ROOT_MAX);
    expect(seen).toEqual(MILESTONES.map((m) => m.total));
    expect(g.openBaskets()).toEqual([]);
    // İkramların XP'si seviye atlatıp ayrıca ödül verebilir; taşların ödülleri en azından gelmiş olmalı.
    expect(g.state.gems - gems).toBeGreaterThanOrEqual(MILESTONES.reduce((a, m) => a + (m.reward?.gems ?? 0), 0));
    expect(g.state.coins - coins).toBeGreaterThanOrEqual(MILESTONES.reduce((a, m) => a + (m.reward?.coins ?? 0), 0));
  });
});
