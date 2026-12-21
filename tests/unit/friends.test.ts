import { afterEach, describe, expect, it } from 'vitest';
import { loadState, saveState } from '../../src/core/save';
import { now, setOffset, skipTime } from '../../src/core/time';
import { FRIEND_IDS, FRIENDS, HEART_PTS, PERK_TRADER, PTS, tasteOf } from '../../src/data/friends';
import { Game } from '../../src/game/game';
import {
  adminHeart, adminResetGifts, canHelp, checkHearts, runHelpers, tryHelp, friendHearts, giftable, giveGift, hasPerk, heartProgress, talkDaily,
} from '../../src/game/friends';
import { traderOffers } from '../../src/game/meta';
import { craftMultiplier, secondsToNextDay, woodPerTree } from '../../src/game/rules';
import { createNewState, newQuestState } from '../../src/game/state';

const fresh = (level = 36) => {
  const s = createNewState(now());
  s.level = level;
  return new Game(s);
};

afterEach(() => setOffset(0));

function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, String(v)),
  };
}

describe('dostluk', () => {
  it('her misafirin tercihleri çakışmaz ve kalp eşikleri artar', () => {
    for (const id of FRIEND_IDS) {
      const f = FRIENDS[id];
      const all = [...f.loves, ...f.likes, ...f.dislikes];
      expect(new Set(all).size).toBe(all.length);
      expect(f.scenes.length).toBe(5);
    }
    expect(HEART_PTS.every((p, i) => i === 0 || p > HEART_PTS[i - 1])).toBe(true);
    expect(tasteOf('diken', 'strawberry')).toBe('loved');
    expect(tasteOf('diken', 'cabbage')).toBe('disliked');
    expect(tasteOf('diken', 'wheat')).toBe('neutral');
  });

  it('günlük sohbet günde bir kez puan verir', () => {
    const g = fresh();
    expect(talkDaily(g, 'diken')).not.toBeNull();
    expect(g.state.friends.diken.pts).toBe(PTS.talk);
    expect(talkDaily(g, 'diken')).toBeNull();
    expect(talkDaily(g, 'nine')).toBeNull();
    skipTime(secondsToNextDay(now()) + 2);
    expect(talkDaily(g, 'diken')).not.toBeNull();
    expect(g.state.friends.diken.pts).toBe(PTS.talk * 2);
  });

  it('hediye günde bir; tat öğrenilir ve sepetten düşer', () => {
    const g = fresh();
    g.state.basket = { strawberry: 2, cabbage: 1 };
    expect(giftable(g.state).sort()).toEqual(['cabbage', 'strawberry']);
    const r = giveGift(g, 'diken', 'strawberry');
    expect(r.ok && r.taste).toBe('loved');
    expect(g.state.basket.strawberry).toBe(1);
    expect(g.state.friends.diken.known).toEqual(['strawberry']);
    expect(g.state.friends.diken.pts).toBe(PTS.loved);
    expect(giveGift(g, 'diken', 'cabbage')).toEqual({ ok: false, reason: 'given' });
    expect(giveGift(g, 'pamuk', 'wheat')).toEqual({ ok: false, reason: 'none' });
    adminResetGifts(g);
    const r2 = giveGift(g, 'diken', 'cabbage');
    expect(r2.ok && r2.taste).toBe('disliked');
    expect(g.state.basket.cabbage).toBeUndefined();
  });

  it('kalpler sırayla ödül verir: elmas, günlük hediye, şapka, kolaylık, can dostu', () => {
    const g = fresh();
    const hearts: number[] = [];
    g.events.on('friendHeart', (e) => hearts.push(e.hearts));
    g.touch(); // seviye rozetleri önceden verilsin
    const gems = g.state.gems;
    adminHeart(g, 'virak');
    expect(friendHearts(g.state, 'virak')).toBe(1);
    expect(g.state.gems).toBe(gems + 2);
    adminHeart(g, 'virak');
    adminHeart(g, 'virak');
    expect(g.state.hats).toContain('tophat');
    expect(hasPerk(g.state, 'trader')).toBe(false);
    const before = traderOffers(g, 'x').map((o) => o.coins);
    adminHeart(g, 'virak');
    expect(hasPerk(g.state, 'trader')).toBe(true);
    expect(traderOffers(g, 'x').map((o) => o.coins)).toEqual(before.map((c) => Math.max(1, Math.round(c * PERK_TRADER))));
    adminHeart(g, 'virak');
    expect(hearts).toEqual([1, 2, 3, 4, 5]);
    expect(g.state.badges).toContain('d2');
    // 5. kalpte günlük hediye iki katı.
    const coins = g.state.coins;
    talkDaily(g, 'virak');
    expect(g.state.coins).toBe(coins + FRIENDS.virak.daily.coins! * 2);
    expect(heartProgress(g.state, 'virak').hearts).toBe(5);
    adminHeart(g, 'virak');
    expect(hearts.length).toBe(5);
  });

  it('kolaylıklar: Fındık odun, Pamuk atölye', () => {
    const g = fresh();
    const wood = woodPerTree(g.state);
    const craft = craftMultiplier(g.state);
    for (let i = 0; i < 4; i++) { adminHeart(g, 'findik'); adminHeart(g, 'pamuk'); }
    expect(woodPerTree(g.state)).toBe(wood + 1);
    expect(craftMultiplier(g.state)).toBeCloseTo(craft * 0.9);
  });

  it('rica bitirmek dostluk puanı verir', () => {
    const g = fresh();
    g.questState('diken').status = 'ready';
    expect(g.claimQuest('diken').ok).toBe(true);
    expect(g.state.friends.diken.pts).toBe(PTS.quest);
    g.state.quest.status = 'ready';
    g.claimQuest('nine');
    expect(g.state.friends.nine).toBeUndefined();
  });

  it('eski kayıt: bitirilen ricalar başlangıç dostluğu olur; kalp sonraki sohbette gelir', () => {
    const storage = memoryStorage();
    const old = createNewState(now()) as unknown as Record<string, unknown>;
    old.version = 11;
    old.level = 36;
    delete old.friends;
    old.guests = { diken: { ...newQuestState(), met: true, index: 7 }, pamuk: { ...newQuestState(), met: true, index: 30 } };
    storage.setItem('ciftlik.save', JSON.stringify(old));
    const s = loadState(now(), storage);
    expect(s.friends.diken.pts).toBe(7 * PTS.quest);
    expect(s.friends.pamuk.pts).toBe(HEART_PTS[1] - 1);
    expect(s.friends.diken.seen).toBe(0);
    const g = new Game(s);
    checkHearts(g, 'diken');
    expect(s.friends.diken.seen).toBe(1);
    saveState(s, storage);
    expect(loadState(now(), storage).friends.diken).toEqual(s.friends.diken);
  });

  it('can dostu her gün bir kez olgun tarlaları hasat edip yeniden eker', () => {
    const g = fresh();
    const s = g.state;
    s.coins = 1000;
    expect(g.plant(0, 'wheat').ok).toBe(true);
    expect(g.plant(1, 'wheat').ok).toBe(true);
    expect(tryHelp(g, 'diken')).toBeNull(); // henüz can dostu değil
    for (let i = 0; i < 5; i++) adminHeart(g, 'diken');
    expect(canHelp(s, 'diken')).toBe(true);
    expect(tryHelp(g, 'diken')).toBeNull(); // olgun tarla yok: hak harcanmaz
    expect(canHelp(s, 'diken')).toBe(true);
    skipTime(60);
    const r = tryHelp(g, 'diken')!;
    expect(r.plots).toEqual([0, 1]);
    expect(r.items.wheat).toBeGreaterThanOrEqual(6);
    expect(s.basket.wheat).toBe(r.items.wheat);
    expect(r.replanted).toBe(2);
    expect(s.plots[0].cropId).toBe('wheat');
    expect(canHelp(s, 'diken')).toBe(false);
    skipTime(60);
    expect(tryHelp(g, 'diken')).toBeNull(); // günde bir
    skipTime(secondsToNextDay(now()) + 2);
    expect(tryHelp(g, 'diken')).not.toBeNull();
  });

  it('Fındık ağaç keser, Mırnav hayvan ürünlerini toplar', () => {
    const g = fresh();
    const s = g.state;
    for (let i = 0; i < 5; i++) { adminHeart(g, 'findik'); adminHeart(g, 'mirnav'); }
    const wood = s.wood;
    const r = runHelpers(g);
    const f = r.find((x) => x.friend === 'findik')!;
    expect(f.trees.length).toBe(2);
    expect(s.wood).toBe(wood + f.wood);
    expect(r.find((x) => x.friend === 'mirnav')).toBeUndefined(); // kümes / inek yok
    s.coop.level = 1;
    s.coop.waiting = 3;
    const m = tryHelp(g, 'mirnav')!;
    expect(m.items.egg).toBe(3);
  });
});
