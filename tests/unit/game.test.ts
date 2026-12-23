import { describe, expect, it } from 'vitest';
import { loadState, saveState } from '../../src/core/save';
import { now, skipTime } from '../../src/core/time';
import { Game } from '../../src/game/game';
import { basketCapacity, plotPhase, upgradeCost, xpToNext } from '../../src/game/rules';
import { createNewState } from '../../src/game/state';
import { UPGRADE_BY_ID } from '../../src/data/upgrades';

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

describe('tarla döngüsü', () => {
  it('ek → büyü → hasat → sat', () => {
    const g = new Game(createNewState(now()));
    expect(g.plant(0, 'wheat').ok).toBe(true);
    expect(g.state.coins).toBe(18);
    expect(g.harvest(0)).toEqual({ ok: false, reason: 'not_ready' });

    skipTime(10);
    const mid = plotPhase(g.state, g.state.plots[0], now());
    expect(mid.kind).toBe('growing');

    skipTime(11);
    const h = g.harvest(0);
    expect(h.ok && h.amount).toBe(3);
    expect(g.state.basket.wheat).toBe(3);
    expect(g.state.plots[0].cropId).toBeNull();

    const sale = g.sellAll();
    expect(sale.ok && sale.coins).toBe(9);
    expect(g.state.coins).toBe(27);
    expect(g.sellAll()).toEqual({ ok: false, reason: 'empty' });
  });

  it('elmasla hızlandırma ürünü hemen olgunlaştırır', () => {
    const g = new Game(createNewState(now()));
    expect(g.speedUp(0)).toEqual({ ok: false, reason: 'not_ready' });
    g.plant(0, 'wheat');
    expect(g.speedUp(0).ok).toBe(true);
    expect(g.state.gems).toBe(4);
    expect(g.harvest(0).ok).toBe(true);
    g.state.gems = 0;
    g.plant(0, 'wheat');
    expect(g.speedUp(0)).toEqual({ ok: false, reason: 'no_gems' });
  });

  it('kilitli tarla, yetersiz para ve dolu tarla reddedilir', () => {
    const g = new Game(createNewState(now()));
    expect(g.plant(5, 'wheat')).toEqual({ ok: false, reason: 'locked' });
    expect(g.plant(0, 'carrot')).toEqual({ ok: false, reason: 'locked' }); // seviye 2 ister
    g.plant(0, 'wheat');
    expect(g.plant(0, 'wheat')).toEqual({ ok: false, reason: 'busy' });
    g.state.level = 2;
    g.state.coins = 0;
    expect(g.plant(1, 'carrot')).toEqual({ ok: false, reason: 'no_coins' });
  });

  it('sepet dolarsa sığdığı kadar hasat edilir, kalanı tarlada bekler', () => {
    const g = new Game(createNewState(now()));
    g.state.basket = { wheat: basketCapacity(g.state) - 1 };
    g.plant(0, 'wheat');
    skipTime(30);
    expect(g.harvest(0)).toEqual({ ok: true, cropId: 'wheat', amount: 1, left: 2 });
    expect(plotPhase(g.state, g.state.plots[0], now()).kind).toBe('ripe');
    expect(g.state.plots[0].taken).toBe(1);
    expect(g.harvest(0)).toEqual({ ok: false, reason: 'basket_full' });
    // Kayıttan sonra da yarım hasat sürer.
    const storage = memoryStorage();
    saveState(g.state, storage);
    const g2 = new Game(loadState(now(), storage));
    g2.sellAll();
    expect(g2.harvest(0)).toEqual({ ok: true, cropId: 'wheat', amount: 2, left: 0 });
    expect(g2.state.plots[0].cropId).toBeNull();
    expect(g2.state.plots[0].taken).toBeUndefined();
  });

  it('oyun kapalıyken de büyüme devam eder (zaman damgası)', () => {
    const g = new Game(createNewState(now()));
    g.plant(0, 'wheat');
    const storage = memoryStorage();
    saveState(g.state, storage);
    skipTime(60);
    const loaded = new Game(loadState(now(), storage));
    expect(plotPhase(loaded.state, loaded.state.plots[0], now()).kind).toBe('ripe');
  });
});

describe('ilerleme ve güçlendirmeler', () => {
  it('hasat XP vermez; XP işlerden gelir, seviye atlatır ve yeni ekin açar', () => {
    const g = new Game(createNewState(now()));
    let unlocked: string[] = [];
    g.events.on('levelUp', (e) => (unlocked = e.unlocked));
    g.state.coins = 1000;
    for (let i = 0; i < 5; i++) {
      g.plant(0, 'wheat');
      skipTime(30);
      g.harvest(0);
      g.sellAll();
    }
    expect(g.state.level).toBe(1);
    expect(g.state.xp).toBe(0);
    g.gainXp(xpToNext(1) + 2);
    expect(g.state.level).toBe(2);
    expect(unlocked).toContain('carrot');
    expect(g.state.xp).toBe(2);
    expect(g.plant(1, 'carrot').ok).toBe(true);
  });

  it('seviye eğrisi yavaş yükselir: bir seviye yaklaşık (seviye + 5) / 2 iş', () => {
    expect(xpToNext(1)).toBe(18);
    expect(xpToNext(10)).toBe(113);
    for (let l = 1; l < 40; l++) expect(xpToNext(l + 1)).toBeGreaterThan(xpToNext(l));
  });

  it('güçlendirme kademeleri seviyeyle açılır, fiyatı artar, sınırda durur', () => {
    const g = new Game(createNewState(now()));
    g.state.coins = 100000;
    const c0 = upgradeCost('basket', 0);
    expect(g.buyUpgrade('basket').ok).toBe(true);
    expect(upgradeCost('basket', 1)).toBeGreaterThan(c0);
    expect(basketCapacity(g.state)).toBe(16);
    // 2. kademe seviye 2 ister.
    expect(g.buyUpgrade('basket')).toEqual({ ok: false, reason: 'need_level' });
    expect(g.buyUpgrade('yield')).toEqual({ ok: false, reason: 'need_level' });
    g.state.level = 50;
    for (let i = 0; i < 20; i++) g.buyUpgrade('basket');
    expect(g.state.upgrades.basket).toBe(UPGRADE_BY_ID.basket.maxLevel);
    expect(basketCapacity(g.state)).toBe(10 + 6 * UPGRADE_BY_ID.basket.maxLevel);
    expect(g.buyUpgrade('basket')).toEqual({ ok: false, reason: 'max_level' });
  });

  it('büyüme güçlendirmesi süreyi kısaltır', () => {
    const g = new Game(createNewState(now()));
    g.state.coins = 1000;
    g.state.level = 5;
    expect(g.buyUpgrade('growth').ok).toBe(true);
    g.plant(0, 'wheat');
    skipTime(18.6); // 20 sn * 0.92 = 18,4 sn
    expect(plotPhase(g.state, g.state.plots[0], now()).kind).toBe('ripe');
  });

  it('tarlalar sırayla ve parayla açılır', () => {
    const g = new Game(createNewState(now()));
    expect(g.nextLockedPlot()).toBe(3);
    expect(g.unlockPlot(4)).toEqual({ ok: false, reason: 'locked' });
    expect(g.unlockPlot(3)).toEqual({ ok: false, reason: 'need_level' });
    g.state.level = 2;
    expect(g.unlockPlot(3)).toEqual({ ok: false, reason: 'no_coins' });
    g.state.coins = 30;
    expect(g.unlockPlot(3)).toEqual({ ok: false, reason: 'no_wood' });
    g.state.wood = 5;
    expect(g.unlockPlot(3).ok).toBe(true);
    expect(g.state.coins).toBe(0);
    expect(g.state.wood).toBe(2);
  });

  it('bozuk kayıt yeni oyun başlatır, eksik alanlar tamamlanır', () => {
    const storage = memoryStorage();
    storage.setItem('ciftlik.save', '{bozuk');
    expect(loadState(now(), storage).coins).toBe(20);
    storage.setItem('ciftlik.save', JSON.stringify({ coins: 77, plots: [{ unlocked: true, cropId: null, plantedAt: 0 }] }));
    const s = loadState(now(), storage);
    expect(s.coins).toBe(77);
    expect(s.plots.length).toBe(15); // 9 çiftlik + 6 vadi tarlası
    expect(s.upgrades.speed).toBe(0);
  });
});
