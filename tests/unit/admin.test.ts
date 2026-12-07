import { describe, expect, it } from 'vitest';
import { now } from '../../src/core/time';
import { emptyBasket, fillBasket, give, levelTo, questReady, resetDaily, storySkip } from '../../src/game/admin';
import { Game } from '../../src/game/game';
import { createNewState } from '../../src/game/state';

describe('admin paneli', () => {
  it('seviye atlatma gerçek levelUp olaylarını çıkarır, misafirler gelir', () => {
    const g = new Game(createNewState(now()));
    const ups: number[] = [];
    const guests: string[] = [];
    g.events.on('levelUp', (e) => ups.push(e.level));
    g.events.on('guestArrived', (e) => guests.push(e.guest));
    levelTo(g, 17);
    expect(g.state.level).toBe(17);
    expect(ups).toEqual(Array.from({ length: 16 }, (_, i) => i + 2));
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
