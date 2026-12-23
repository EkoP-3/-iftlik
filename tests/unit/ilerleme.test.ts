import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { now, setOffset, skipTime } from '../../src/core/time';
import { CROP_BY_ID, CROPS } from '../../src/data/crops';
import { WEEK_CHESTS, WEEK_LEVEL, WEEK_TASK_POINTS, WEEK_TASKS } from '../../src/data/daily';
import { GUESTS } from '../../src/data/guests';
import { STORY_QUESTS, type Goal, type QuestDef } from '../../src/data/quests';
import { UPGRADES } from '../../src/data/upgrades';
import { Game } from '../../src/game/game';
import { claimWeekChest, pendingRewards, week, weekPoints } from '../../src/game/meta';
import { cheapestUpgrade, seedCost, upgradeOpen } from '../../src/game/rules';
import { createNewState, newQuestState } from '../../src/game/state';
import { PROFILES, simulate } from '../sim/player';

/** İlerleme: hiçbir oyuncu takılmaz, hiçbir istek o an imkânsız değildir (geniş benzetim: npx vitest run --config tests/sim/vitest.config.ts). */

const fresh = (level = 1) => {
  const s = createNewState(now());
  s.level = level;
  return new Game(s);
};
const story = (id: string) => STORY_QUESTS.findIndex((q) => q.id === id);

describe('sipariş rehberi', () => {
  it('hazır sipariş yokken panoya değil, en kolay siparişin eksiğine götürür', () => {
    const g = fresh(5);
    const b = g.board();
    const order = b.slots.find((x) => x.order)!.order!;
    b.slots.forEach((x) => { x.order = null; });
    b.slots[0].order = { ...order, items: { wheat: 6, wood: 5 } };
    b.slots[1].order = { ...order, items: { carrot: 4 } };
    g.state.basket = { wheat: 6 };
    g.state.wood = 2;
    expect(g.orderGap()).toEqual({ id: 'wood', need: 5, have: 2 });
    g.state.basket = { wheat: 6, carrot: 3 };
    expect(g.orderGap()).toEqual({ id: 'carrot', need: 4, have: 3 });
    g.state.basket.carrot = 4;
    expect(g.readyOrders()).toBe(1);
    expect(g.orderGap()).toBeNull();
  });
});

describe('parasız kalan oyuncu', () => {
  it('ilk altınını dükkânda harcayan oyuncu yine de ekebilir', () => {
    const g = fresh();
    // Büyük Sepet'in ilk kademesi tam da başlangıç altını kadar.
    expect(g.buyUpgrade('basket').ok).toBe(true);
    expect(g.state.coins).toBe(0);
    expect(seedCost(g.state, 'wheat')).toBe(0);
    for (let i = 0; i < 3; i++) expect(g.plant(i, 'wheat')).toEqual({ ok: true });
    expect(g.state.coins).toBe(0);
    skipTime(CROP_BY_ID.wheat.growSeconds + 1);
    expect(g.harvest(0).ok).toBe(true);
    expect(g.sellAll().ok).toBe(true);
    expect(g.state.coins).toBeGreaterThan(0);
  });

  it('parası olan buğdayın bedelini öder; başka tohum bedava olmaz', () => {
    const g = fresh(5);
    g.state.coins = CROP_BY_ID.wheat.seedCost;
    expect(seedCost(g.state, 'wheat')).toBe(CROP_BY_ID.wheat.seedCost);
    g.state.coins = 0;
    for (const c of CROPS) if (c.id !== 'wheat') expect(seedCost(g.state, c.id), c.id).toBe(c.seedCost);
  });

  it('en ucuz güçlendirme yalnızca seviyesi açık olanlardan seçilir', () => {
    const g = fresh();
    for (const u of UPGRADES) while (upgradeOpen(g.state, u.id)) g.state.upgrades[u.id]++;
    expect(cheapestUpgrade(g.state)).toBeNull();
    g.state.coins = 1e9;
    for (const u of UPGRADES) expect(g.buyUpgrade(u.id).ok, u.id).toBe(false);
  });
});

describe('pazarda ricaya ayrılan ürün', () => {
  it('"Fazlasını sat" istenen ürünü satmaz; seçerek satmak serbesttir', () => {
    const g = fresh();
    const st = g.questState('nine');
    st.index = story('q2'); // Nine'ye 9 buğday getir
    st.status = 'active';
    const want = (g.quest('nine').goal as { count: number }).count;
    g.state.basket = { wheat: want + 1 };
    expect(g.promised()).toEqual({ wheat: want });
    expect(g.sellSurplus()).toMatchObject({ ok: true, amount: 1 });
    expect(g.state.basket.wheat).toBe(want);
    expect(g.deliverable('nine')).toBe(true);
    expect(g.sellSurplus()).toEqual({ ok: false, reason: 'empty' });
    expect(g.sellItem('wheat', 2).ok).toBe(true);
    expect(g.promised()).toEqual({ wheat: want - 2 });
  });

  it('hepsi birden sepete sığmayan ricalardan bitmeye en yakın olan ayrılır; bilmece cevabı ele verilmez', () => {
    const g = fresh(12); // sepet 10
    const quests: Record<string, QuestDef> = {};
    const ask = (giver: string, crop: string, count: number, riddle = false) => {
      quests[giver] = { ...STORY_QUESTS[0], goal: { type: 'deliver', crop, count }, riddle: riddle ? { text: '', hint: '' } : undefined };
    };
    vi.spyOn(g, 'questState').mockImplementation(() => ({ ...newQuestState(), status: 'active' }));
    vi.spyOn(g, 'givers').mockReturnValue(['nine', 'pamuk', 'diken']);
    vi.spyOn(g, 'quest').mockImplementation((id = 'nine') => quests[id]);
    ask('nine', 'wheat', 8);
    ask('pamuk', 'carrot', 6);
    ask('diken', 'corn', 4, true);
    g.state.basket = { wheat: 2, carrot: 5, corn: 3 };
    expect(g.promised()).toEqual({ carrot: 5 }); // 6 + 8 > 10; bilmece (mısır) henüz tamam değil
    g.state.basket.corn = 4;
    expect(g.promised()).toEqual({ carrot: 5, corn: 4 });
  });

  it('konuşulmamış (kabul edilmemiş) rica ürün ayırmaz', () => {
    const g = fresh();
    g.questState('nine').index = story('q2');
    g.state.basket = { wheat: 5 };
    expect(g.promised()).toEqual({});
    expect(g.sellSurplus()).toMatchObject({ ok: true, amount: 5 });
  });
});

describe('görevden önce yapılan iş', () => {
  /** Hedefi görev gelmeden çok önce yerine getirir. */
  const did = (g: Game, goal: Goal) => {
    const s = g.state;
    if (!('count' in goal)) return false;
    switch (goal.type) {
      case 'plant': s.counters[goal.crop ? `plant:${goal.crop}` : 'plant'] = goal.count; return true;
      case 'craft': s.counters[goal.item ? `craft:${goal.item}` : 'craft'] = goal.count; return true;
      case 'earn': s.stats.earned = goal.count; s.counters.earn = goal.count; return true;
      case 'orders': s.stats.orders = goal.count; s.counters.order = goal.count; return true;
      case 'offer': s.heart.total = goal.count; s.counters.offer = goal.count; return true;
      case 'upgrade': s.upgrades.basket = goal.total ?? goal.count; return true;
      case 'unlock': s.plots.forEach((p, i) => { if (i < (goal.total ?? 0)) p.unlocked = true; }); return true;
      default: return false; // teslim ve durum hedefleri zaten eldekine bakar
    }
  };

  it('her hikâye görevinde sayılır: ilk konuşmada iş bitmiş görünür', () => {
    let checked = 0;
    for (const [i, q] of STORY_QUESTS.entries()) {
      const g = fresh(40);
      // Para kazanmak yinelenebilir: "şu kadar daha kazan" denebilir. Ötekiler görevden önce de yapılmış olabilir.
      if (q.goal.type === 'earn' && !q.goal.total) continue;
      if (!did(g, q.goal)) continue;
      checked++;
      const st = g.questState('nine');
      st.index = i;
      st.status = 'new';
      // İş, önceki görevin ödülünden önce yapıldı: sayaç farkı sıfır.
      st.base = { ...g.state.counters };
      expect(g.goalProgress('nine'), `${q.id} ${q.title}`).toBe(g.quest('nine').goal.count);
      expect(g.doneEarly('nine'), q.id).toBe(true);
    }
    expect(checked).toBeGreaterThanOrEqual(12);
  });

  it('yarısı önceden yapılan iş yarım sayılır; yapılmayan sayılmaz', () => {
    const g = fresh(25);
    const st = g.questState('nine');
    st.index = story('b2');
    st.status = 'active';
    expect(g.goalProgress('nine')).toBe(0);
    g.state.counters['craft:bread'] = 1;
    st.base = { ...g.state.counters };
    expect(g.goalProgress('nine')).toBe(1);
  });
});

describe('haftalık şenlik', () => {
  it('erken açılan oyunda liste eksik kalmaz, kırmızı nokta şenlikten önce yanmaz', () => {
    const g = fresh(3);
    week(g); // Defter düşük seviyede açıldı
    g.state.counters = Object.fromEntries(['harvest', 'earn', 'plant', 'chop', 'quest', 'order'].map((k) => [k, 1e6]));
    expect(pendingRewards(g)).toBe(0);
    g.state.level = WEEK_LEVEL;
    expect(week(g).tasks).toHaveLength(WEEK_TASKS);
    expect(WEEK_TASKS * WEEK_TASK_POINTS).toBeGreaterThanOrEqual(WEEK_CHESTS[WEEK_CHESTS.length - 1]);
  });

  it('eski kayıttaki kısa liste tamamlanır, yapılan görev yerinde kalır', () => {
    const g = fresh(WEEK_LEVEL);
    const w = week(g);
    const kept = w.tasks[0];
    w.tasks = [kept];
    g.state.counters[kept.key] = (w.base[kept.key] ?? 0) + kept.goal;
    expect(week(g).tasks).toHaveLength(WEEK_TASKS);
    expect(week(g).tasks[0]).toBe(kept);
    expect(new Set(week(g).tasks.map((t) => t.key)).size).toBe(WEEK_TASKS);
    expect(weekPoints(g)).toBe(WEEK_TASK_POINTS);
    expect(claimWeekChest(g, WEEK_CHESTS.length - 1).ok).toBe(false);
  });
});

it('misafirin kazanç ricaları sınırsız büyümez (süreli olan hep yetişilebilir)', () => {
  const ctx = { level: 40, basketCap: 60, coop: 5, cows: 3, crops: ['wheat'], upgradesLeft: 0, plotsLocked: 0, goods: [] };
  for (const d of GUESTS) for (const t of d.templates) {
    const p = t.pick(500, ctx, () => 0.5);
    const q = t.make(p.count, p.item);
    if (q.goal.type === 'earn') expect(q.goal.count, d.id).toBeLessThanOrEqual(1000);
  }
});

describe('benzetim', () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 2, 2, 9).getTime() }); setOffset(0); });
  afterEach(() => { vi.useRealTimers(); setOffset(0); });

  it.each([['düzenli', 40], ['dalgın', 12], ['yalnız Nine', 12]] as const)('%s oyuncu seviye %i\'e takılmadan gelir; her istek yapılabilir', (name, toLevel) => {
    const r = simulate(PROFILES.find((p) => p.name === name)!, 7, { toLevel, maxDays: 60 });
    expect(r.problems).toEqual([]);
    expect(r.final.state.level).toBeGreaterThanOrEqual(toLevel);
  }, 60_000);
});
