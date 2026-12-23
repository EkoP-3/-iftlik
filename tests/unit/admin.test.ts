import { describe, expect, it } from 'vitest';
import { now } from '../../src/core/time';
import { clearOverrides, emptyBasket, fillBasket, give, levelTo, questReady, resetDaily, storySkip } from '../../src/game/admin';
import { Game } from '../../src/game/game';
import { createNewState } from '../../src/game/state';

describe('admin paneli', () => {
  it('seviye atlatma gerçek levelUp olaylarını çıkarır, misafirler gelir', () => {
    const g = new Game(createNewState(now()));
    const ups: number[] = [];
    const guests: string[] = [];
    g.events.on('levelUp', (e) => ups.push(e.level));
    g.events.on('guestArrived', (e) => guests.push(e.guest));
    levelTo(g, 26);
    expect(g.state.level).toBe(26);
    expect(ups).toEqual(Array.from({ length: 25 }, (_, i) => i + 2));
    expect(guests).toEqual(['diken']);
    expect(g.coopUnlocked()).toBe(true);
    levelTo(g, 3);
    expect(g.state.level).toBe(3);
  });

  it('kaynak, sepet ve görev kısayolları', () => {
    const g = new Game(createNewState(now()));
    give(g, { coins: 1000, gems: 10, wood: 20 });
    expect(g.state.coins).toBe(1020);
    fillBasket(g);
    expect(g.state.basket.wheat).toBe(5);
    emptyBasket(g);
    expect(g.state.basket).toEqual({});
    expect(questReady(g)).toBe(true);
    expect(g.giverStatus()).toBe('ready');
    expect(g.claimQuest().ok).toBe(true);
    expect(storySkip(g)).toBe(true);
    expect(g.state.quest.index).toBe(2);
    g.state.quest.done = 3;
    resetDaily(g);
    expect(g.state.quest.done).toBe(0);
  });
});

describe('asıl kayıtta admin ayarı kalmaz', () => {
  it('zorlanmış mevsim, festival, garantili eşya ve çağrılmış tüccar geri alınır; ilerleme aynı kalır', () => {
    const g = new Game(createNewState(now()));
    Object.assign(g.state, { level: 12, coins: 777, luck: true });
    g.state.cal.season = 'winter';
    g.state.cal.fest = true;
    g.state.trader.until = now() + 1e6;
    const keep = JSON.stringify({ ...g.state, luck: 0, cal: 0, trader: 0 });
    clearOverrides(g.state);
    expect(g.state.luck).toBe(false);
    expect(g.state.cal).toMatchObject({ season: null, fest: null });
    expect(g.state.trader.until).toBe(0);
    expect(JSON.stringify({ ...g.state, luck: 0, cal: 0, trader: 0 })).toBe(keep);
  });
});
