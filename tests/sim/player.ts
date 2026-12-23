/**
 * Benzetim oyuncusu: oyunu arayüzsüz, gerçek yürüme ve okuma süreleriyle oynar.
 * Amaç denge tablosu ve takılma avı: hangi seviyede ne kadar oynandı, ne kadar beklendi, hangi istek yapılamadı.
 */
import { COOP_LEVELS, COWS } from '../../src/data/animals';
import { FACTORIES, recipeFor } from '../../src/data/factories';
import { tasteOf, type FriendId } from '../../src/data/friends';
import { GUEST_BY_ID } from '../../src/data/guests';
import { PLOT_UNLOCK_COSTS, PLOT_UNLOCK_LEVELS, PLOT_UNLOCK_WOOD, type UpgradeId } from '../../src/data/upgrades';
import { now, setOffset, skipTime } from '../../src/core/time';
import { Game } from '../../src/game/game';
import {
  basketCapacity, basketCount, coopPhase, cowPhase, factorySlots, growthMultiplier, harvestYield, herdMultiplier, moveSpeed, plotPhase, seedCost, sellPrice,
  treePhase, upgradeCost, upgradeLevelNeed,
} from '../../src/game/rules';
import { claimLogin, claimWeekChest, loginReady, pendingRewards, setRandom, week } from '../../src/game/meta';
import { giftedToday, giveGift, runHelpers, talkDaily, talkedToday } from '../../src/game/friends';
import { createNewState } from '../../src/game/state';
import { BOARD_FRONT, COOP_FRONT, DAIRY_FRONT, DOOR_FRONT, factoryFront, MARKET_FRONT, PLOT_POSITIONS, SHOP_FRONT, SPAWN, TREE_SPOTS } from '../../src/world/layout';
import { impossibleOffers, whyNotOrder, whyNotQuest } from './oracle';

export interface Profile {
  name: string;
  /** Bir dokunuş (karar + tıklama) kaç saniye. */
  tap: number;
  /** Bir konuşma satırını okumak kaç saniye. */
  read: number;
  /** Günlük oturumlar: başlangıç saati ve dakika. */
  sessions: { hour: number; minutes: number }[];
  /** Güçlendirme alışkanlığı: 'oneri' işine yarayanı, 'hepsi' parası yettiği an her şeyi alır, 'nadir' görev isterse. */
  buys: 'oneri' | 'hepsi' | 'nadir';
  /** Pazarda 'akilli': isteneni saklar; 'hepsi': sepeti boşaltır (dalgın oyuncu). */
  sells: 'akilli' | 'hepsi';
  orders: boolean;
  /** Uzun ekin (ay çiçeği, lavanta) oturum sonunda ekilsin mi. */
  long: boolean;
}

export const PROFILES: Profile[] = [
  { name: 'düzenli', tap: 0.8, read: 1.8, sessions: [{ hour: 9, minutes: 20 }, { hour: 13, minutes: 15 }, { hour: 20, minutes: 30 }], buys: 'oneri', sells: 'akilli', orders: true, long: true },
  { name: 'maraton', tap: 0.6, read: 0.9, sessions: [{ hour: 14, minutes: 180 }], buys: 'hepsi', sells: 'akilli', orders: true, long: true },
  { name: 'dalgın', tap: 1.6, read: 2.5, sessions: [{ hour: 18, minutes: 25 }], buys: 'hepsi', sells: 'hepsi', orders: true, long: false },
  { name: 'yalnız Nine', tap: 1.0, read: 1.8, sessions: [{ hour: 10, minutes: 15 }, { hour: 21, minutes: 15 }], buys: 'nadir', sells: 'akilli', orders: false, long: false },
];

export interface LevelLog {
  level: number;
  /** Bu seviyede oynanan ve bekleyerek geçen süre (sn). */
  play: number; idle: number;
  day: number;
  coins: number; wood: number; gems: number;
  earned: number; spent: number; quests: number; orders: number;
}
export interface Problem { level: number; day: number; what: string }
export interface Report {
  profile: string; seed: number; levels: LevelLog[]; problems: Problem[]; days: number; played: number; idle: number; final: Game;
  /** Ricanın kabulünden ödülüne oynanan süre (sn). */
  questTime: Record<string, number>;
  maxQuest: { id: string; title: string; sec: number; level: number }[];
  gemsIn: number; gemsOut: number;
}

type P = { x: number; z: number };
const HOUSE_IN: P = { x: 0, z: -4 };
const rngOf = (seed: number) => {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
};

export interface SimOptions {
  toLevel?: number; maxDays?: number;
  /** Yeni oyun yerine bu oyundan (eski kayıt) devam et; saat olduğu gibi kalır. */
  from?: Game;
}

export function simulate(profile: Profile, seed: number, opt: SimOptions = {}): Report {
  const toLevel = opt.toLevel ?? 40;
  const maxDays = opt.maxDays ?? 400;
  if (!opt.from) setOffset(0);
  const r = rngOf(seed);
  setRandom(r);
  const start = now();
  const g = opt.from ?? new Game(createNewState(start));
  const s = g.state;
  const problems: Problem[] = [];
  const levels: LevelLog[] = [];
  const day = () => Math.floor((now() - start) / 86400000);
  const fresh = (): LevelLog => ({ level: s.level, play: 0, idle: 0, day: day(), coins: s.coins, wood: s.wood, gems: s.gems, earned: 0, spent: 0, quests: 0, orders: 0 });
  let log = fresh();
  let played = 0, idle = 0, gemsIn = 0, gemsOut = 0;
  let pos: P = { x: SPAWN.x, z: SPAWN.z };
  const seen = new Set<string>();
  const problem = (what: string) => {
    const k = `${s.level}|${what}`;
    if (seen.has(k)) return;
    seen.add(k);
    problems.push({ level: s.level, day: day(), what });
  };
  /** Görev → kabulünden beri oynanan süre. */
  const questTime: Record<string, number> = {};
  const active: Record<string, { id: string; title: string; from: number; level: number }> = {};
  const maxQuest: Report['maxQuest'] = [];

  // Süreler ±%20 oynar: aynı oyuncu iki kez aynı oynamasın.
  const spend = (base: number) => { const sec = base * (0.8 + r() * 0.4); skipTime(sec); played += sec; log.play += sec; };
  const wait = (sec: number) => { skipTime(sec); played += sec; idle += sec; log.play += sec; log.idle += sec; };
  const go = (p: P) => {
    const d = Math.hypot(p.x - pos.x, p.z - pos.z) * 1.15;
    if (d > 0.5) spend(d / moveSpeed(s) + 0.2);
    pos = { x: p.x, z: p.z };
  };
  const tap = () => spend(profile.tap);

  g.events.on('levelUp', () => { levels.push(log); log = fresh(); });
  g.events.on('questAccepted', ({ giver, quest }) => { active[giver] = { id: quest.id, title: quest.title, from: played, level: s.level }; });
  g.events.on('questCompleted', ({ giver }) => {
    log.quests += 1;
    const a = active[giver];
    if (a) { const sec = played - a.from; questTime[a.id] = sec; maxQuest.push({ id: `${giver}:${a.id}`, title: a.title, sec, level: a.level }); delete active[giver]; }
  });
  g.events.on('orderDelivered', () => { log.orders += 1; });
  let coins0 = s.coins, gems0 = s.gems;
  g.events.on('changed', () => {
    const d = s.coins - coins0; if (d > 0) log.earned += d; else log.spent -= d; coins0 = s.coins;
    const e = s.gems - gems0; if (e > 0) gemsIn += e; else gemsOut -= e; gems0 = s.gems;
  });

  /** Pano kullanılıyor mu (sipariş sevmeyen oyuncu yalnızca rica isterse). */
  let doesOrders = profile.orders;

  /** Şu an istenenler: ürün → adet (rica, sipariş, ikram, atölye girdisi). */
  const needs = (): Map<string, number> => {
    const m = new Map<string, number>();
    const add = (id: string, n: number) => m.set(id, (m.get(id) ?? 0) + n);
    for (const q of g.givers()) {
      const st = g.questState(q);
      if (st.status !== 'active') continue;
      const goal = g.quest(q).goal;
      if (goal.type === 'deliver') {
        // Seçmelide kolay olan: elde en çok birikmiş olan.
        const alt = goal.alt;
        const a = (s.basket[goal.crop] ?? 0) / goal.count, b = alt ? (s.basket[alt.crop] ?? 0) / alt.count : -1;
        if (alt && b > a) add(alt.crop, alt.count); else add(goal.crop, goal.count);
      } else if (goal.type === 'deliverWood') add('wood', goal.count);
      else if (goal.type === 'craft') add(goal.item ?? 'flour', Math.max(0, goal.count - g.goalProgress(q)));
      else if (goal.type === 'plant' && goal.crop) add(`ek:${goal.crop}`, goal.count - g.goalProgress(q));
    }
    if (doesOrders && g.boardUnlocked()) {
      let i = 0;
      for (const sl of g.board().slots) {
        if (!sl.order) continue;
        if (i++ >= 2 && s.level < 10) break;
        for (const [id, n] of Object.entries(sl.order.items)) add(id, n);
      }
    }
    if (g.heartUnlocked()) {
      const b = g.openBaskets()[0];
      if (b) for (const l of g.basketLines(b.key)!) if (l.id !== 'heart') add(l.id, l.need - l.given);
    }
    // Atölye ürünleri girdisine açılır (iki kat derin tarif de).
    for (let k = 0; k < 3; k++) for (const [id, n] of [...m]) {
      const rc = recipeFor(id);
      if (!rc || m.has(`x${k}:${id}`)) continue;
      const lack = n - (s.basket[id] ?? 0) - s.factories[rc.factory].queue.filter((j) => j.recipe === rc.id).length * rc.amount;
      m.set(`x${k}:${id}`, 0);
      if (lack > 0) for (const [inp, c] of Object.entries(rc.inputs)) if (k === 0 || recipeFor(id)) add(inp, c * Math.min(lack, 2));
      m.set(`x${k + 1}:${id}`, 0); m.set(`x${k + 2}:${id}`, 0);
    }
    return m;
  };
  const free = () => basketCapacity(s) - basketCount(s);
  /** Sıradaki yapı (atölye) için ayrılan odun: sipariş ve ikram bunu yemesin. */
  const woodHold = () => Math.max(0, ...FACTORIES.map((f) => (!s.factories[f.id].built && g.factoryUnlocked(f.id) ? f.wood : 0)));
  const phase = (i: number) => plotPhase(s, s.plots[i], now());
  /** Oturum sonu mu (uzun ekin ekme zamanı)? */
  let endAt = 0;
  const lateSession = () => endAt - now() < 90_000;

  const talk = (n: number) => spend(n * profile.read);
  const houseGivers = () => g.givers().filter((q) => q === 'nine' || GUEST_BY_ID[q]?.where === 'house');
  const at = (q: string): P => (q === 'nine' || GUEST_BY_ID[q].where === 'house' ? HOUSE_IN : { x: GUEST_BY_ID[q].pos[0], z: GUEST_BY_ID[q].pos[1] });

  /** Bir görev verenle konuşur: hediye bırakma, teslim, ödül, yeni görev. */
  const visit = (q: string) => {
    if (!g.hasMet(q)) { talk(2); g.meet(q); }
    for (const from of g.visitsTo(q)) { talk(2); g.completeVisit(from); }
    if (g.deliverable(q)) { g.deliverQuest(q); tap(); }
    if (g.giverStatus(q) === 'ready') { const d = g.quest(q); g.claimQuest(q); talk(d.outro.length); }
    if (g.giverStatus(q) === 'new') {
      const d = g.quest(q);
      if (g.doneEarly(q)) { g.completeEarly(q); talk(d.outro.length + 1); }
      else {
        const why = whyNotQuest(g, d);
        if (why) problem(`rica yapılamaz: ${q} "${d.title}" (${why})`);
        const ok = g.acceptQuest(q);
        if (!ok.ok) problem(`rica kabul edilemedi: ${q} "${d.title}" (${ok.reason})`);
        talk(d.intro.length); tap();
      }
    }
    if (q !== 'nine') {
      if (!talkedToday(s, q)) { talkDaily(g, q); talk(1); }
      if (!giftedToday(s, q)) {
        const nd = needs();
        const gift = Object.keys(s.basket).filter((id) => (s.basket[id] ?? 0) > (nd.get(id) ?? 0)).sort((a, b) => ['loved', 'liked', 'neutral', 'disliked'].indexOf(tasteOf(q as FriendId, a)) - ['loved', 'liked', 'neutral', 'disliked'].indexOf(tasteOf(q as FriendId, b)))[0];
        if (gift) { giveGift(g, q, gift); tap(); talk(1); }
      }
    }
  };

  const wantsTalk = (q: string) => g.needsVisit(q) || g.awaitsVisit(q) || !g.hasMet(q);

  const reserveCoins = () => {
    // Tohum parası hep kalsın (dalgın oyuncu bunu düşünmez).
    if (profile.sells === 'hepsi') return 0;
    return s.level < 3 ? 6 : 20 + s.level * 4;
  };
  const buy = (): boolean => {
    const res = reserveCoins();
    // Tarla
    const i = g.nextLockedPlot();
    if (i >= 0 && s.level >= PLOT_UNLOCK_LEVELS[i] && s.coins - PLOT_UNLOCK_COSTS[i] >= res && s.wood >= (PLOT_UNLOCK_WOOD[i] ?? 0)) {
      go(PLOT_POSITIONS[i]); tap();
      return g.unlockPlot(i).ok;
    }
    const c = s.coop.level < COOP_LEVELS.length ? COOP_LEVELS[s.coop.level] : null;
    if (c && s.level >= c.minLevel && s.coins - c.coins >= res && s.wood >= c.wood && s.gems >= c.gems) {
      go(COOP_FRONT); tap();
      return g.upgradeCoop().ok;
    }
    const cow = COWS[s.dairy.cows.length];
    if (g.dairyUnlocked() && cow && s.level >= cow.minLevel && s.coins - cow.price >= res) {
      go(DAIRY_FRONT); spend(4); tap();
      return g.buyCow().ok;
    }
    for (const f of FACTORIES) {
      if (s.factories[f.id].built || !g.factoryUnlocked(f.id) || s.coins - f.coins < res || s.wood < f.wood) continue;
      go(factoryFront(f.id)); tap();
      return g.buildFactory(f.id).ok;
    }
    const questWants = g.givers().some((q) => g.questState(q).status === 'active' && g.quest(q).goal.type === 'upgrade');
    if (profile.buys === 'nadir' && !questWants && basketCapacity(s) >= 16 + s.level) return false;
    const order: UpgradeId[] = profile.buys === 'hepsi' ? ['speed', 'basket', 'yield', 'growth'] : ['basket', 'yield', 'growth', 'speed'];
    for (const id of order) {
      const lv = s.upgrades[id];
      const need = upgradeLevelNeed(id, lv);
      if (need === null || need > s.level) continue;
      if (s.coins - upgradeCost(id, lv) < res) { if (profile.buys === 'oneri' && !questWants) return false; continue; }
      go(SHOP_FRONT); tap(); tap();
      return g.buyUpgrade(id).ok;
    }
    return false;
  };

  const wantCrop = (nd: Map<string, number>): string | null => {
    for (const [k, n] of nd) if (k.startsWith('ek:') && n > 0) { const id = k.slice(3); if (s.coins >= seedCost(s, id)) return id; }
    const avail = g.availableCrops();
    const short = avail.filter((c) => !c.long).map((c) => {
      const growing = s.plots.filter((p) => p.cropId === c.id).length * harvestYield(s, c.id);
      return { c, lack: (nd.get(c.id) ?? 0) - (s.basket[c.id] ?? 0) - growing };
    }).filter((x) => x.lack > 0 && s.coins >= seedCost(s, x.c.id)).sort((a, b) => b.lack - a.lack);
    // Uzun ekin yalnızca ikram istiyorsa ya da oturum biterken.
    for (const c of avail.filter((x) => x.long)) {
      const growing = s.plots.filter((p) => p.cropId === c.id).length * harvestYield(s, c.id);
      if ((nd.get(c.id) ?? 0) - (s.basket[c.id] ?? 0) - growing > 0 && s.coins >= seedCost(s, c.id)) return c.id;
    }
    if (profile.long && lateSession()) {
      const l = avail.filter((c) => c.long && s.coins >= seedCost(s, c.id)).pop();
      if (l) return l.id;
    }
    if (short.length) return short[0].c.id;
    const rate = (c: (typeof avail)[number]) => (harvestYield(s, c.id) * sellPrice(s, c.id) - c.seedCost) / Math.max(30, c.growSeconds * growthMultiplier(s, c.id));
    const best = avail.filter((c) => !c.long && s.coins >= seedCost(s, c.id)).sort((a, b) => rate(b) - rate(a))[0];
    return best?.id ?? null;
  };

  /** Bir iş yapar; yapacak iş yoksa false. */
  const step = (): boolean => {
    // 1. Görev verenler
    const inHouse = houseGivers().filter(wantsTalk);
    if (inHouse.length) {
      go(DOOR_FRONT); spend(1.2);
      for (const q of inHouse) { spend(1.5); visit(q); }
      spend(1.2);
      return true;
    }
    for (const q of g.givers()) if (at(q) !== HOUSE_IN && wantsTalk(q)) { go(at(q)); visit(q); return true; }
    // 2. Sipariş
    const orderQuest = g.givers().some((q) => g.questState(q).status === 'active' && g.quest(q).goal.type === 'orders');
    doesOrders = profile.orders || orderQuest;
    // Zanaat ricası sürerken onun malzemesi (ör. ekmek için un) siparişe gitmesin.
    const keep = new Set(g.givers().flatMap((q) => {
      const goal = g.quest(q).goal;
      const rc = g.questState(q).status === 'active' && goal.type === 'craft' && goal.item ? recipeFor(goal.item) : undefined;
      return rc ? Object.keys(rc.inputs).filter((k) => recipeFor(k)) : [];
    }));
    const orderOk = (i: number) => g.canDeliverOrder(i) && !Object.keys(g.board().slots[i].order!.items).some((k) => keep.has(k)) && s.wood - (g.board().slots[i].order!.items.wood ?? 0) >= Math.min(s.wood, woodHold());
    if (doesOrders && g.boardUnlocked() && g.board().slots.some((_, i) => orderOk(i))) {
      go(BOARD_FRONT); tap();
      g.board().slots.forEach((_, i) => { if (orderOk(i)) { g.deliverOrder(i); tap(); } });
      return true;
    }
    const nd = needs();
    if (woodHold()) nd.set('wood', Math.max(nd.get('wood') ?? 0, woodHold()));
    // 3. Kalp
    if (g.heartUnlocked()) {
      const b = g.openBaskets().find((x) => !g.basketLines(x.key)!.some((l) => keep.has(l.id)) && g.basketLines(x.key)!.every((l) => l.given >= l.need || l.have > 0));
      const line = b && g.basketLines(b.key)!.some((l) => l.id !== 'heart' && g.canOffer(b.key, l.id)) && !(woodHold() && g.basketLines(b.key)!.some((l) => l.id === 'wood'));
      if (b && line) {
        go(DOOR_FRONT); spend(5); g.visitHeart(); tap(); g.offerAll(b.key); spend(3);
        return true;
      }
    }
    // 4. Satın alma
    if (buy()) return true;
    // 5. Eksik olanı tamamla: istenen ürün nerede hazırsa oraya git.
    const lack = (id: string) => (nd.get(id) ?? 0) - (id === 'wood' ? s.wood : s.basket[id] ?? 0);
    const near = (list: number[], where: { x: number; z: number }[]) =>
      list.sort((a, b) => Math.hypot(where[a].x - pos.x, where[a].z - pos.z) - Math.hypot(where[b].x - pos.x, where[b].z - pos.z))[0];
    const all = s.plots.map((_, i) => i);
    const ripe = all.filter((i) => phase(i).kind === 'ripe');
    const empty = all.filter((i) => phase(i).kind === 'empty');
    const eggs = coopPhase(s.coop, now(), herdMultiplier(s, 'egg')).kind === 'ready';
    const cows = s.dairy.cows.map((c, i) => (cowPhase(c, now(), herdMultiplier(s, 'milk')).kind === 'ready' ? i : -1)).filter((i) => i >= 0);
    const harvestAt = (i: number) => { go(PLOT_POSITIONS[i]); tap(); g.harvest(i); return true; };
    const doEggs = () => { go(COOP_FRONT); tap(); g.collectEggs(); return true; };
    const doMilk = () => { go(DAIRY_FRONT); spend(3); for (const i of cows) { if (free() <= 0) break; spend(1.2); tap(); g.collectMilk(i); } spend(2); return true; };
    const chop = (): boolean => {
      const t = s.trees.map((_, i) => i).filter((i) => treePhase(s, s.trees[i], now()).kind === 'standing');
      if (!t.length) return false;
      const i = near(t, TREE_SPOTS);
      go(TREE_SPOTS[i]);
      for (let k = 0; k < 4; k++) { spend(0.7); const c = g.chopHit(i); if (!c.ok || c.felled) break; }
      return true;
    };
    // Dalgın oyuncu pazarda tek düğmeye basar: ricalara ayrılanlar dışında her şey gider.
    const kept = g.promised();
    for (const q of g.givers()) {
      const gl = g.quest(q).goal;
      if (g.quest(q).riddle && gl.type === 'deliver' && g.questState(q).status === 'active') kept[gl.crop] = Math.max(kept[gl.crop] ?? 0, gl.count); // bilmeceyi çözen elinde tutar
    }
    const surplus = () => Object.entries(s.basket).map(([id, n]) => [id, n - (profile.sells === 'hepsi' ? kept[id] ?? 0 : Math.ceil(nd.get(id) ?? 0))] as const).filter(([, n]) => n > 0);
    const surplusN = surplus().reduce((a, [, n]) => a + n, 0);
    const sellSome = () => {
      go(MARKET_FRONT); tap();
      if (surplusN > 0) for (const [id, n] of surplus()) g.sellItem(id, n);
      else {
        // Sepet yalnız istenenlerle dolu ama hiçbir istek tamamlanmıyor: en çok olandan yarısını sat.
        const [id, n] = Object.entries(s.basket).sort((a, b) => b[1] - a[1])[0];
        g.sellItem(id, Math.ceil(n / 2));
      }
      return true;
    };
    const craft = (f: (typeof FACTORIES)[number], only: boolean): boolean => {
      const fs = s.factories[f.id];
      if (!fs.built || fs.queue.length >= factorySlots(s, f.id)) return false;
      const rec = g.recipesOf(f.id).filter((x) => !g.missingFor(x.id).length && (!only || lack(x.output) > 0))
        .sort((a, b) => lack(b.output) - lack(a.output) || sellPrice(s, b.output) - sellPrice(s, a.output))[0];
      if (!rec) return false;
      // İstenmeyen üretimde istenen malzeme harcanmaz.
      if (!only && Object.entries(rec.inputs).some(([k, n]) => (s.basket[k] ?? 0) - n < (nd.get(k) ?? 0))) return false;
      go(factoryFront(f.id)); tap(); tap(); g.startCraft(f.id, rec.id);
      return true;
    };
    if (free() <= 0) return sellSome();
    const chopQuest = g.givers().some((q) => g.questState(q).status === 'active' && g.quest(q).goal.type === 'chop');
    if (chopQuest && chop()) return true;
    for (const f of FACTORIES) if (craft(f, true)) return true;
    const want = ripe.filter((i) => lack(s.plots[i].cropId!) > 0);
    if (want.length) return harvestAt(near(want, PLOT_POSITIONS));
    if (eggs && lack('egg') > 0) return doEggs();
    if (cows.length && lack('milk') > 0) return doMilk();
    for (const f of FACTORIES) if (g.factoryReady(f.id)) { go(factoryFront(f.id)); tap(); tap(); if (g.collectFactory(f.id).ok) return true; }
    if (empty.length) {
      const id = wantCrop(nd);
      if (id) { const i = near(empty, PLOT_POSITIONS); go(PLOT_POSITIONS[i]); tap(); tap(); g.plant(i, id); return true; }
    }
    if (lack('wood') > 0 && chop()) return true;
    if (surplusN >= basketCapacity(s) * 0.6) return sellSome();
    // 6. Boşluk doldurma: kalan hasat, yumurta, süt, üretim, yedek odun, satış.
    if (ripe.length) return harvestAt(near(ripe, PLOT_POSITIONS));
    if (eggs) return doEggs();
    if (cows.length) return doMilk();
    for (const f of FACTORIES) if (craft(f, false)) return true;
    const buildWood = Math.max(PLOT_UNLOCK_WOOD[g.nextLockedPlot()] ?? 0, COOP_LEVELS[s.coop.level]?.wood ?? 0, ...FACTORIES.map((f) => (!s.factories[f.id].built && g.factoryUnlocked(f.id) ? f.wood : 0)));
    if (s.wood < Math.max(0, nd.get('wood') ?? 0) + Math.max(12, buildWood) && chop()) return true;
    if (surplusN > 0) return sellSome();
    return false;
  };

  const orderSeen = new Set<number>();
  for (let d = 0; d < maxDays && s.level < toLevel; d++) {
    const base = new Date(start); base.setHours(0, 0, 0, 0);
    for (const se of profile.sessions) {
      if (s.level >= toLevel) break;
      const at0 = new Date(base.getFullYear(), base.getMonth(), base.getDate() + d, se.hour).getTime();
      if (at0 > now()) skipTime((at0 - now()) / 1000);
      endAt = now() + se.minutes * 60000;
      pos = { x: SPAWN.x, z: SPAWN.z };
      if (loginReady(g)) { claimLogin(g); tap(); }
      runHelpers(g);
      while (now() < endAt && s.level < toLevel) {
        const before = now();
        const did = step();
        if (!did) wait(3);
        else if (now() === before) spend(0.5);
        // Hakem: panodaki siparişler ve açık ikramlar yapılabilir mi?
        for (const sl of g.board().slots) if (sl.order) {
          const key = sl.order.coins * 1000 + sl.order.customer * 10 + s.board.seq * 1e7;
          if (orderSeen.has(key)) continue;
          orderSeen.add(key);
          const w = whyNotOrder(g, sl.order);
          if (w) problem(`sipariş yapılamaz: ${w}`);
        }
        for (const w of impossibleOffers(g)) problem(`ikram yapılamaz: ${w}`);
        for (const [q, a] of Object.entries(active)) if (played - a.from > 3 * 3600) { problem(`rica 3 saattir bitmedi: ${q} "${a.title}"`); a.from = played; }
        week(g); // haftalık liste kurulur
        for (let i = 0; i < 3 && s.level >= 10 && pendingRewards(g); i++) claimWeekChest(g, i);
      }
    }
  }
  levels.push(log);
  if (s.level < toLevel) problem(`${maxDays} günde seviye ${toLevel} olunamadı (seviye ${s.level}, altın ${s.coins}, görev ${g.quest('nine').title})`);
  return { profile: profile.name, seed, levels, problems, days: day() + 1, played, idle, final: g, questTime, maxQuest, gemsIn, gemsOut };
}



