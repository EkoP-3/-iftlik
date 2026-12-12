import { afterEach, describe, expect, it } from 'vitest';
import { loadState } from '../../src/core/save';
import { now } from '../../src/core/time';
import { ALBUM_SETS, SET_BY_ID } from '../../src/data/collections';
import { LOGIN_REWARDS, WEEK_CHESTS, weekKey } from '../../src/data/daily';
import { FEST_LEVEL, WEEK_LEVEL } from '../../src/data/daily';
import { SEASON_CROP_LEVEL } from '../../src/data/crops';
import { masteryGoals } from '../../src/data/mastery';
import { festivalDay, seasonOfMonth } from '../../src/data/seasons';
import * as admin from '../../src/game/admin';
import { Game } from '../../src/game/game';
import {
  buyFest, buyTrader, claimFestTask, claimLogin, claimWeekChest, festival, festOffers, giveAlbumItem, loginReady, setRandom,
  traderOffers, traderVisit, week, weekPoints,
} from '../../src/game/meta';
import { cropAvailable, growthMultiplier, harvestYield, masteryStars, sellPrice, woodPerTree } from '../../src/game/rules';
import { createNewState } from '../../src/game/state';

const fresh = (level = 1) => {
  const s = createNewState(now());
  s.level = level;
  return new Game(s);
};

afterEach(() => setRandom(Math.random));

describe('mevsimler', () => {
  it('ay mevsimi ve festival günleri', () => {
    expect(seasonOfMonth(11)).toBe('winter');
    expect(seasonOfMonth(3)).toBe('spring');
    expect(seasonOfMonth(6)).toBe('summer');
    expect(seasonOfMonth(9)).toBe('autumn');
    expect(festivalDay(new Date(2026, 11, 10).getTime())).toBe(true);
    expect(festivalDay(new Date(2026, 11, 14).getTime())).toBe(false);
  });

  it('mevsimlik ekin yalnızca kendi mevsiminde ekilir; görevlerde istenmez', () => {
    const g = fresh(SEASON_CROP_LEVEL);
    g.state.cal.season = 'winter';
    expect(cropAvailable(g.state, 'cabbage', now())).toBe(true);
    expect(cropAvailable(g.state, 'tulip', now())).toBe(false);
    expect(g.plant(0, 'tulip').ok).toBe(false);
    g.state.coins = 100;
    expect(g.plant(0, 'cabbage').ok).toBe(true);
    expect(g.requestCrops().map((c) => c.id)).toEqual(['wheat', 'carrot', 'corn']);
  });
});

describe('ustalık', () => {
  it('yıldızlar fiyat, verim ve hız verir; elmas ödülü bir kez', () => {
    const g = fresh(5);
    const gems = g.state.gems;
    const [a, b, c] = masteryGoals('wheat');
    g.state.counters['got:wheat'] = a;
    g.touch();
    expect(masteryStars(g.state, 'wheat')).toBe(1);
    expect(g.state.gems).toBe(gems + 1);
    expect(sellPrice(g.state, 'wheat')).toBe(3); // 3 × 1,1 → 3 (en az temel fiyat)
    g.state.counters['got:wheat'] = b;
    g.touch();
    expect(harvestYield(g.state, 'wheat')).toBe(4);
    g.state.counters['got:wheat'] = c;
    g.touch();
    expect(growthMultiplier(g.state, 'wheat')).toBeCloseTo(0.85);
    expect(g.state.gems).toBe(gems + 1 + 3 + 5);
    g.touch();
    expect(g.state.gems).toBe(gems + 9);
  });

  it('hasat ustalık sayacını ve haftalık sayacı artırır', () => {
    const g = fresh();
    g.state.plots[0].cropId = 'wheat';
    g.state.plots[0].plantedAt = 1;
    expect(g.harvest(0).ok).toBe(true);
    expect(g.state.counters['got:wheat']).toBe(3);
    expect(g.state.counters.harvest).toBe(3);
  });
});

describe('albüm', () => {
  it('set tamamlanınca elmas ve kalıcı bonus', () => {
    const g = fresh();
    const gems = g.state.gems;
    for (const i of SET_BY_ID.koru.items) giveAlbumItem(g, i.id);
    expect(g.state.album.done).toContain('koru');
    expect(g.state.gems).toBeGreaterThanOrEqual(gems + SET_BY_ID.koru.gems);
    expect(woodPerTree(g.state)).toBe(4);
  });

  it('şans açıkken her işte eşya düşer; eksik eşya öne geçer', () => {
    const g = fresh();
    setRandom(() => 0);
    g.state.luck = true;
    g.state.plots[0].cropId = 'wheat';
    g.state.plots[0].plantedAt = 1;
    g.harvest(0);
    const got = Object.keys(g.state.album.items);
    expect(got).toHaveLength(1);
    expect(ALBUM_SETS.find((x) => x.id === 'kelebek')!.items.map((i) => i.id)).toContain(got[0]);
  });
});

describe('günlük', () => {
  it('giriş takvimi günde bir; kaçırınca sıfırlanmaz', () => {
    const g = fresh(2);
    expect(loginReady(g)).toBe(true);
    const c = g.state.coins;
    expect(claimLogin(g).ok).toBe(true);
    expect(g.state.coins).toBe(c + LOGIN_REWARDS[0].coins!);
    expect(loginReady(g)).toBe(false);
    expect(claimLogin(g).ok).toBe(false);
    g.state.login.day = '2000-1-1';
    expect(claimLogin(g).step).toBe(1);
  });

  it('tüccar: çağrılınca gelir, her teklif ziyaret başına bir kez', () => {
    const g = fresh(5);
    admin.callTrader(g);
    const v = traderVisit(g)!;
    expect(v).toBeTruthy();
    const offers = traderOffers(g, v);
    expect(offers).toHaveLength(3);
    expect(traderOffers(g, v)).toEqual(offers);
    g.state.coins = 5000;
    expect(buyTrader(g, 0).ok).toBe(true);
    expect(buyTrader(g, 0).ok).toBe(false);
    expect(Object.keys(g.state.album.items)).toHaveLength(1);
  });
});

describe('Hasat Şenliği', () => {
  it('8 görev, puanlar ve sandıklar (seviye 10\'dan itibaren)', () => {
    const low = fresh(WEEK_LEVEL - 1);
    admin.weekDone(low);
    expect(claimWeekChest(low, 0).ok).toBe(false);
    const g = fresh(WEEK_LEVEL);
    const w = week(g);
    expect(w.id).toBe(weekKey(now()));
    expect(w.tasks).toHaveLength(8);
    expect(new Set(w.tasks.map((t) => t.key)).size).toBe(8);
    expect(weekPoints(g)).toBe(0);
    expect(claimWeekChest(g, 0).ok).toBe(false);
    admin.weekDone(g);
    expect(weekPoints(g)).toBe(80);
    for (let i = 0; i < WEEK_CHESTS.length; i++) expect(claimWeekChest(g, i).ok).toBe(true);
    expect(g.state.week.full).toBe(1);
    expect(claimWeekChest(g, 2).ok).toBe(false);
  });
});

describe('festival', () => {
  it('görevlerden jeton, tezgâhtan albüm parçası ve şapka', () => {
    expect(festival(fresh(FEST_LEVEL - 1))).toBeNull();
    const g = fresh(FEST_LEVEL);
    g.state.cal.season = 'winter';
    g.state.cal.fest = true;
    const f = festival(g)!;
    expect(f).toBeTruthy();
    expect(f.joined).toBe(1);
    expect(claimFestTask(g, 0)).toBe(false);
    g.state.counters['got:cabbage'] = (g.state.counters['got:cabbage'] ?? 0) + 24;
    expect(claimFestTask(g, 0)).toBe(true);
    expect(g.state.fest.tokens).toBe(8);
    expect(buyFest(g, 'piece:w1').ok).toBe(true);
    expect(g.state.album.items.w1).toBe(1);
    expect(festOffers(g).find((o) => o.id === 'piece:w1')).toMatchObject({ owned: true });
    g.state.fest.tokens = 20;
    expect(buyFest(g, 'hat').ok).toBe(true);
    expect(g.state.hat).toBe('bobble');
    g.state.cal.fest = false;
    expect(festival(g)).toBeNull();
  });
});

describe('kayıt v9', () => {
  it('eski kayıt yeni alanları varsayılanla alır', () => {
    const mem = new Map<string, string>();
    const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) } as unknown as Storage;
    const old = createNewState(now()) as unknown as Record<string, unknown>;
    for (const k of ['mastery', 'badges', 'album', 'login', 'trader', 'week', 'fest', 'cal', 'hats', 'hat']) delete old[k];
    old.version = 8;
    mem.set('ciftlik.save', JSON.stringify(old));
    const s = loadState(now(), storage);
    expect(s.album).toEqual({ items: {}, done: [] });
    expect(s.hats).toEqual(['straw']);
    expect(s.cal.season).toBeNull();
    expect(s.login.step).toBe(0);
    expect(s.worn).toEqual({});
  });

  it('giyilen hediyeler temizlenerek yüklenir', () => {
    const mem = new Map<string, string>();
    const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) } as unknown as Storage;
    const old = createNewState(now()) as unknown as Record<string, unknown>;
    old.worn = { diken: ['scarf', 'scarf', 'crown'], nine: 'beanie', pamuk: [] };
    mem.set('ciftlik.save', JSON.stringify(old));
    expect(loadState(now(), storage).worn).toEqual({ diken: ['scarf'] });
  });
});
