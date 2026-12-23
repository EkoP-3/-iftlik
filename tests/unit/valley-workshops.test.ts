import { describe, expect, it } from 'vitest';
import { loadState } from '../../src/core/save';
import { now, skipTime } from '../../src/core/time';
import { PRODUCTS } from '../../src/data/animals';
import { FACTORIES, FACTORY_BY_ID, GOODS, RECIPE_BY_ID, recipeFor, type FactoryId } from '../../src/data/factories';
import { AWAKEN_ITEMS, HEART_LEVEL } from '../../src/data/heart';
import { genOrder } from '../../src/data/orders';
import { NINE_TEMPLATES, questAt, STORY_QUESTS } from '../../src/data/quests';
import { itemValue } from '../../src/data/rewards';
import { Game } from '../../src/game/game';
import { createNewState } from '../../src/game/state';

/** Peynirhane, Reçelhane ve Fırın'ın pastane tarifleri. */

function game(level = HEART_LEVEL) {
  const s = createNewState(now());
  s.level = level;
  s.coins = 6000;
  s.wood = 300;
  s.hearts = 30;
  s.upgrades.basket = 6;
  return new Game(s);
}

function awaken(g: Game) {
  for (const [id, n] of Object.entries(AWAKEN_ITEMS)) {
    if (id !== 'heart' && id !== 'wood') g.state.basket[id] = (g.state.basket[id] ?? 0) + n;
  }
  const r = g.offerAll('awaken');
  expect(r.ok && r.done).toBe(true);
  g.state.basket = {};
}

/** Köprüsü açık, kümesi ve bir ineği olan, verilen atölyeleri kurulu bir oyun. */
function withShops(level: number, ids: FactoryId[]) {
  const g = game(level);
  g.state.coop.level = 1;
  expect(g.buyCow().ok).toBe(true);
  awaken(g);
  for (const id of ids) expect(g.buildFactory(id), id).toEqual({ ok: true });
  return g;
}

/** Tarifi başlatır, süresini atlar ve toplar. */
function craft(g: Game, id: FactoryId, recipe: string) {
  expect(g.startCraft(id, recipe).ok, recipe).toBe(true);
  skipTime(RECIPE_BY_ID[recipe].seconds + 1);
  return g.collectFactory(id);
}

describe('yeni atölyeler: Peynirhane ve Reçelhane', () => {
  it('seviye haritası: dört atölye ve tarifleri doğru seviyelerde', () => {
    expect(FACTORIES.map((f) => [f.id, f.level])).toEqual([['mill', 21], ['bakery', 24], ['creamery', 27], ['jam', 31]]);
    const lv = Object.fromEntries(Object.values(RECIPE_BY_ID).map((r) => [r.id, r.level]));
    expect(lv).toEqual({
      flour: 21, cornmeal: 22, bread: 24, cornbread: 25, carrotcake: 27, cookie: 33, strawberrycake: 37,
      cheese: 27, butter: 29, strawberryjam: 31, carrotjam: 35,
    });
    // Her tarif kendi atölyesinden önce açılmaz; her ürünün adı ve fiyatı vardır.
    for (const r of Object.values(RECIPE_BY_ID)) {
      expect(r.level, r.id).toBeGreaterThanOrEqual(FACTORY_BY_ID[r.factory].level);
      expect(PRODUCTS[r.output]?.sellPrice, r.output).toBeGreaterThan(0);
    }
  });

  it('değer zinciri: çıktı, girdilerin değerinden 1,3-1,6 kat fazla', () => {
    for (const id of ['cheese', 'butter', 'strawberryjam', 'carrotjam', 'cookie', 'strawberrycake']) {
      const r = RECIPE_BY_ID[id];
      const input = Object.entries(r.inputs).reduce((a, [k, n]) => a + n * itemValue(k), 0);
      const k = (itemValue(r.output) * r.amount) / input;
      expect(k, id).toBeGreaterThanOrEqual(1.3);
      expect(k, id).toBeLessThanOrEqual(1.6);
    }
  });

  for (const id of ['creamery', 'jam'] as const) {
    it(`${FACTORY_BY_ID[id].name} köprü açılınca ve seviye ${FACTORY_BY_ID[id].level}'de kurulur`, () => {
      const def = FACTORY_BY_ID[id];
      const g = game(def.level);
      expect(g.factoryUnlocked(id)).toBe(false);
      expect(g.buildFactory(id)).toEqual({ ok: false, reason: 'locked' });
      awaken(g);
      g.state.level = def.level - 1;
      expect(g.buildFactory(id)).toEqual({ ok: false, reason: 'locked' });
      g.state.level = def.level;
      expect(g.factoryUnlocked(id)).toBe(true);
      const { coins, wood } = g.state;
      expect(g.buildFactory(id)).toEqual({ ok: true });
      expect(g.state.coins).toBe(coins - def.coins);
      expect(g.state.wood).toBe(wood - def.wood);
      expect(g.state.factories[id].built).toBe(true);
      expect(g.buildFactory(id)).toEqual({ ok: false, reason: 'max_level' });
    });
  }

  it('tarifler seviyeyle açılır', () => {
    const g = withShops(FACTORY_BY_ID.jam.level, ['mill', 'bakery', 'creamery', 'jam']);
    g.state.level = FACTORY_BY_ID.creamery.level;
    expect(g.recipesOf('creamery').map((r) => r.id)).toEqual(['cheese']);
    g.state.basket.milk = 10;
    expect(g.startCraft('creamery', 'butter')).toEqual({ ok: false, reason: 'locked' });
    g.state.level = RECIPE_BY_ID.butter.level;
    expect(g.recipesOf('creamery').map((r) => r.id)).toEqual(['cheese', 'butter']);
    expect(g.startCraft('creamery', 'butter').ok).toBe(true);

    g.state.level = FACTORY_BY_ID.jam.level;
    expect(g.recipesOf('jam').map((r) => r.id)).toEqual(['strawberryjam']);
    expect(g.recipesOf('bakery').map((r) => r.id)).not.toContain('cookie');
    g.state.level = RECIPE_BY_ID.cookie.level;
    expect(g.recipesOf('bakery').map((r) => r.id)).toContain('cookie');
    expect(g.recipesOf('bakery').map((r) => r.id)).not.toContain('strawberrycake');
    g.state.level = RECIPE_BY_ID.carrotjam.level;
    expect(g.recipesOf('jam').map((r) => r.id)).toEqual(['strawberryjam', 'carrotjam']);
    g.state.level = RECIPE_BY_ID.strawberrycake.level;
    expect(g.recipesOf('bakery').map((r) => r.id)).toEqual(['bread', 'cornbread', 'carrotcake', 'cookie', 'strawberrycake']);
  });

  it('üretim XP vermez', () => {
    const g = withShops(RECIPE_BY_ID.strawberrycake.level, ['mill', 'bakery', 'creamery', 'jam']);
    const { xp, level } = g.state;
    let xpEvents = 0;
    g.events.on('xp', () => xpEvents++);
    g.state.basket = { milk: 3, strawberry: 4, wheat: 3 };
    for (const [id, rc] of [['creamery', 'cheese'], ['jam', 'strawberryjam'], ['mill', 'flour']] as const) {
      const r = craft(g, id, rc);
      expect(r.ok && r.items[RECIPE_BY_ID[rc].output]).toBe(1);
    }
    expect(g.state.xp).toBe(xp);
    expect(g.state.level).toBe(level);
    expect(xpEvents).toBe(0);
    expect(g.state.stats.crafted).toBe(3);
    expect(g.state.basket).toEqual({ cheese: 1, strawberryjam: 1, flour: 1 });
  });

  it('sepete hiçbir şey sığmazsa ürün atölyede bekler', () => {
    const g = withShops(FACTORY_BY_ID.creamery.level, ['creamery']);
    g.state.basket.milk = 3;
    g.startCraft('creamery', 'cheese');
    skipTime(RECIPE_BY_ID.cheese.seconds + 1);
    g.state.basket.wheat = 46; // sepet dolu
    expect(g.collectFactory('creamery')).toEqual({ ok: false, reason: 'basket_full' });
    expect(g.factoryReady('creamery')).toBe(1);
    g.state.basket.wheat = 10;
    const r = g.collectFactory('creamery');
    expect(r.ok && r.items).toEqual({ cheese: 1 });
  });

  it('girdisi başka atölyenin ürünü olan tarif: kurabiye tereyağıyla, pasta çilek reçeliyle yapılır', () => {
    const g = withShops(RECIPE_BY_ID.strawberrycake.level, ['mill', 'bakery', 'creamery', 'jam']);
    g.state.basket = { wheat: 12, milk: 3, egg: 1, strawberry: 4 };
    expect(g.missingFor('cookie')).toEqual([{ id: 'flour', need: 2, have: 0 }, { id: 'butter', need: 1, have: 0 }]);
    expect(g.startCraft('bakery', 'cookie')).toEqual({ ok: false, reason: 'not_enough' });
    // Un ve tereyağı atölyelerde yapılır, kurabiye onlarla.
    for (let i = 0; i < 4; i++) craft(g, 'mill', 'flour');
    craft(g, 'creamery', 'butter');
    expect(g.missingFor('cookie')).toEqual([]);
    const c = craft(g, 'bakery', 'cookie');
    expect(c.ok && c.items).toEqual({ cookie: 1 });
    expect(g.state.basket.butter).toBeUndefined();
    expect(g.state.basket.egg).toBeUndefined();
    // Çilekli pasta: un + çilek reçeli + süt
    craft(g, 'jam', 'strawberryjam');
    expect(g.missingFor('strawberrycake')).toEqual([]);
    const p = craft(g, 'bakery', 'strawberrycake');
    expect(p.ok && p.items).toEqual({ strawberrycake: 1 });
    expect(g.state.basket).toEqual({ cookie: 1, strawberrycake: 1 });
    expect(g.state.counters['craft:cookie']).toBe(1);
  });

  it('görev ve siparişlere giren ürünler: girdisi yapılamayan tarif sayılmaz', () => {
    const g = withShops(RECIPE_BY_ID.strawberrycake.level, ['mill', 'bakery']);
    expect(g.availableGoods()).toEqual(['flour', 'cornmeal', 'bread', 'cornbread', 'carrotcake']);
    g.buildFactory('creamery');
    expect(g.availableGoods()).toEqual(expect.arrayContaining(['cookie', 'cheese', 'butter']));
    expect(g.availableGoods()).not.toContain('strawberrycake');
    g.buildFactory('jam');
    expect([...g.availableGoods()].sort()).toEqual([...GOODS].sort());
    expect(recipeFor('cookie')?.factory).toBe('bakery');
    expect(recipeFor('milk')).toBeUndefined();
  });

  it('Nine\'nin atölye ricası ve karışık sipariş yeni ürünleri ister', () => {
    const tpl = NINE_TEMPLATES.findIndex((t) => t.feasible({ level: 30, basketCap: 40, coop: 1, cows: 1, crops: ['wheat'], upgradesLeft: 0, plotsLocked: 0, goods: ['cheese'] })
      && !t.feasible({ level: 30, basketCap: 40, coop: 1, cows: 1, crops: ['wheat'], upgradesLeft: 0, plotsLocked: 0, goods: [] }));
    expect(tpl).toBeGreaterThanOrEqual(0);
    const q = questAt(STORY_QUESTS.length + 3, { tpl, count: 2, item: 'cheese', level: 30 });
    expect(q.goal).toEqual({ type: 'deliver', count: 2, crop: 'cheese' });
    expect(q.title).toContain('peynir');

    const g = withShops(FACTORY_BY_ID.creamery.level, ['creamery']);
    let seen = false;
    for (let i = 0; i < 40 && !seen; i++) {
      let k = i;
      const r = () => ((k = (k * 9301 + 49297) % 233280) / 233280);
      const o = genOrder('mix', { level: 30, basketCap: 40, pool: ['wheat', 'milk'], goods: g.availableGoods() }, 0, r, now());
      seen = !!o.items.cheese;
    }
    expect(seen).toBe(true);
  });

  it('eski kayıtta yeni atölyeler kurulmamış başlar; kurulanlar kayıtta saklanır', () => {
    const g = withShops(FACTORY_BY_ID.creamery.level, ['creamery']);
    g.state.basket.milk = 3;
    g.startCraft('creamery', 'cheese');
    const saved = JSON.stringify(g.state);
    const s = loadState(now(), { getItem: () => saved } as unknown as Storage);
    expect(s.factories.creamery).toEqual(g.state.factories.creamery);
    expect(s.factories.jam).toEqual({ built: false, queue: [] });

    const old = JSON.parse(saved);
    old.factories = { mill: { built: true, queue: [] }, bakery: { built: false, queue: [] } };
    const o = loadState(now(), { getItem: () => JSON.stringify(old) } as unknown as Storage);
    expect(o.factories.mill.built).toBe(true);
    expect(o.factories.creamery).toEqual({ built: false, queue: [] });
    expect(o.factories.jam).toEqual({ built: false, queue: [] });
  });
});
