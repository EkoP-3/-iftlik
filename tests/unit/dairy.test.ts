import { describe, expect, it } from 'vitest';
import { loadState } from '../../src/core/save';
import { now, skipTime } from '../../src/core/time';
import { COW_CYCLE_S, COWS, DAIRY_UNLOCK_LEVEL, MILK_PER_COW } from '../../src/data/animals';
import { GUESTS } from '../../src/data/guests';
import { dative, STORY_QUESTS } from '../../src/data/quests';
import { Game } from '../../src/game/game';
import { basketCapacity, cowPhase, itemPrice, xpToNext } from '../../src/game/rules';
import { createNewState, newQuestState } from '../../src/game/state';

function rich(level = DAIRY_UNLOCK_LEVEL) {
  const s = createNewState(now());
  s.level = level;
  s.coins = 100000;
  return new Game(s);
}

describe('mandıra', () => {
  it('seviye yetmeden inek alınamaz; inek başına ödenir', () => {
    const g = new Game(createNewState(now()));
    g.state.coins = 5000;
    expect(g.dairyUnlocked()).toBe(false);
    expect(g.buyCow()).toEqual({ ok: false, reason: 'locked' });
    g.state.level = DAIRY_UNLOCK_LEVEL;
    expect(g.buyCow()).toEqual({ ok: true, index: 0 });
    expect(g.state.coins).toBe(5000 - COWS[0].price);
    // İkinci bölme bir sonraki seviyede açılır.
    expect(g.buyCow()).toEqual({ ok: false, reason: 'locked' });
    g.state.level = COWS[1].minLevel;
    expect(g.buyCow()).toEqual({ ok: true, index: 1 });
    expect(g.state.coins).toBe(5000 - COWS[0].price - COWS[1].price);
    // Üçüncü bölme daha yüksek seviye ister
    expect(g.buyCow()).toEqual({ ok: false, reason: 'locked' });
    g.state.level = 30;
    for (let i = 2; i < COWS.length; i++) expect(g.buyCow().ok).toBe(true);
    expect(g.buyCow()).toEqual({ ok: false, reason: 'max_level' });
  });

  it('her inek ayrı sağılır; süt pazarda satılır', () => {
    const g = rich(COWS[1].minLevel);
    g.buyCow(); g.buyCow();
    expect(g.collectMilk(0)).toEqual({ ok: false, reason: 'not_ready' });
    skipTime(COW_CYCLE_S + 1);
    expect(g.collectMilk(0)).toEqual({ ok: true, amount: MILK_PER_COW, left: 0 });
    expect(g.collectMilk(0)).toEqual({ ok: false, reason: 'not_ready' });
    expect(cowPhase(g.state.dairy.cows[1], now()).kind).toBe('ready');
    expect(g.collectMilk(1).ok).toBe(true);
    expect(g.state.basket.milk).toBe(MILK_PER_COW * 2);
    expect(g.collectMilk(5)).toEqual({ ok: false, reason: 'empty' });
    const coins = g.state.coins;
    g.sellAll();
    expect(g.state.coins).toBe(coins + MILK_PER_COW * 2 * itemPrice('milk'));
  });

  it('sepete sığmayan süt inekte bekler', () => {
    const g = rich();
    g.buyCow();
    g.state.basket = { wheat: basketCapacity(g.state) - 1 };
    skipTime(COW_CYCLE_S + 1);
    expect(g.collectMilk(0)).toEqual({ ok: true, amount: 1, left: MILK_PER_COW - 1 });
    expect(g.collectMilk(0)).toEqual({ ok: false, reason: 'basket_full' });
    g.sellAll();
    expect(g.collectMilk(0)).toEqual({ ok: true, amount: MILK_PER_COW - 1, left: 0 });
  });

  it('inek görevleri: inek al, süt getir', () => {
    const g = rich();
    g.state.quest = { ...newQuestState(), index: STORY_QUESTS.findIndex((q) => q.id === 'd1') };
    g.acceptQuest();
    g.buyCow();
    expect(g.state.quest.status).toBe('ready');
    g.claimQuest();
    expect(g.quest().id).toBe('d2');
  });

  it('mandıra kayıtta saklanır; v3 kayıtta görev sırası kaymaz', () => {
    const g = rich();
    g.buyCow();
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } as unknown as Storage;
    storage.setItem('ciftlik.save', JSON.stringify(g.state));
    expect(loadState(now(), storage).dairy.cows.length).toBe(1);

    const old = createNewState(now()) as unknown as Record<string, unknown>;
    delete old.dairy; delete old.guests; delete old.counters;
    // v3'te 13. görev "300 altın kazan"dı; araya mandıra görevleri, v11'de de yeni hikâye görevleri girdi.
    const v3 = { getItem: () => JSON.stringify({ ...old, version: 3, quest: { index: 13, status: 'active', progress: 1 } }) } as unknown as Storage;
    const s = loadState(now(), v3);
    expect(s.dairy).toEqual({ cows: [] });
    expect(STORY_QUESTS[s.quest.index].id).toBe('s1');
    expect(s.quest).toMatchObject({ status: 'new', base: {}, done: 0 });
  });
});

describe('misafirler', () => {
  it('seviye 26\'dan itibaren her 2 seviyede biri gelir, her biri günde 1 rica verir', () => {
    const g = new Game(createNewState(now()));
    const arrived: string[] = [];
    g.events.on('guestArrived', (e) => arrived.push(e.guest));
    expect(GUESTS.map((x) => x.level)).toEqual([26, 28, 30, 32, 34, 36]);
    expect(g.givers()).toEqual(['nine']);
    // Seviye 28'e kadar XP ver (görev ödülüyle)
    const s = g.state;
    while (s.level < 28) {
      s.xp = xpToNext(s.level) - 1;
      s.quest = { ...newQuestState(), index: 0, status: 'ready' };
      g.claimQuest();
    }
    expect(arrived).toEqual(['diken', 'pamuk']);
    expect(g.givers()).toEqual(['nine', 'diken', 'pamuk']);

    const d = 'diken';
    expect(g.hasMet(d)).toBe(false);
    g.meet(d);
    expect(g.hasMet(d)).toBe(true);
    expect(g.giverStatus(d)).toBe('new');
    expect(g.acceptQuest(d).ok).toBe(true);
    g.state.guests[d].status = 'ready';
    const hearts = s.hearts;
    expect(g.claimQuest(d).ok).toBe(true);
    expect(s.hearts).toBe(hearts); // kalpler yalnızca Nine'den
    expect(g.giverStatus(d)).toBe('resting');
    skipTime(24 * 3600);
    expect(g.giverStatus(d)).toBe('new');
  });

  it('Türkçe yönelme eki', () => {
    expect(dative('Nane Nine')).toBe("Nane Nine'ye");
    expect(dative('Postacı Diken')).toBe("Postacı Diken'e");
    expect(dative('Gezgin Vırak')).toBe("Gezgin Vırak'a");
    expect(dative('Pamuk Teyze')).toBe("Pamuk Teyze'ye");
    expect(dative('Mırnav')).toBe("Mırnav'a");
  });
});
