import { Emitter } from '../core/events';
import { now } from '../core/time';
import {
  COOP_LEVELS, COOP_MAX_LEVEL, COOP_UNLOCK_LEVEL, COWS, DAIRY_UNLOCK_LEVEL,
} from '../data/animals';
import { CROP_BY_ID, CROPS, isRequestCrop } from '../data/crops';
import { FACTORIES, FACTORY_BY_ID, GOODS, RECIPE_BY_ID, type FactoryId } from '../data/factories';
import {
  basketItems, basketKey, HEART_LEVEL, MILESTONES, ROOT_MAX, rootTierLevel, ROOTS_DEF, SHORE_PLOT_TIERS, SHORE_PLOTS_PER_TIER, type BasketKey, type RootId,
} from '../data/heart';
import { GUEST_BY_ID, GUESTS } from '../data/guests';
import {
  BOARD_UNLOCK_LEVEL, chestReward, DAILY_ORDER_GOAL, DISCARD_WAIT_S, EXPIRED_WAIT_S, genOrder, ORDER_KINDS,
  refillSeconds, type OrderCtx, type OrderState,
} from '../data/orders';
import {
  addReward, genQuest, GUEST_DAILY, isDeliver, NINE_DAILY, NINE_TEMPLATES, nextInChain, questAt, STORY_QUESTS,
  type Goal, type QuestCtx, type QuestDef, type QuestGen, type Reward,
} from '../data/quests';
import { taskXp } from '../data/rewards';
import { PLOT_UNLOCK_COSTS, PLOT_UNLOCK_LEVELS, PLOT_UNLOCK_WOOD, UPGRADE_BY_ID, UPGRADES, type UpgradeId } from '../data/upgrades';
import {
  basketCapacity, basketCount, CHOP_HITS, coopPhase, cowPhase, craftMultiplier, cropAvailable, dayKey, factorySlots, factoryStatus,
  harvestYield, herdMultiplier, plotPhase, seedCost, sellPrice, treePhase, upgradeCost, upgradeLevelNeed, woodPerTree, xpToNext,
} from './rules';
import { checkProgress, festHarvest, tryDrop } from './meta';
import { addFriendPts } from './friends';
import { hasPerk, PERK_BOARD, PERK_XP, PTS } from '../data/friends';
import { wearableOf, type Wearable } from '../data/wearables';
import { createNewState, newQuestState, PLACES, type BoardState, type GameState, type Place, type QuestState } from './state';

export const SPEED_UP_GEMS = 1;

export type FailReason =
  | 'no_coins' | 'no_gems' | 'no_wood' | 'basket_full' | 'locked' | 'not_ready' | 'busy' | 'max_level' | 'empty' | 'not_enough'
  | 'need_level';

export type Result<T = object> = ({ ok: true } & T) | { ok: false; reason: FailReason };

/** Görev veren: 'nine' ya da bir misafirin kimliği. */
export type GiverId = string;

/**
 * Görev verenin durumu (arayüz ve rehber için):
 * - locked: sıradaki görev daha yüksek seviye istiyor
 * - resting: bugünkü görev hakkı doldu, yarın yenisi gelir
 */
export type GiverStatus = 'new' | 'active' | 'ready' | 'locked' | 'resting';

export interface GameEvents extends Record<string, unknown> {
  changed: void;
  planted: { plot: number; cropId: string };
  harvested: { plot: number; cropId: string; amount: number; left: number };
  sold: { amount: number; coins: number; items: Record<string, number> };
  upgraded: { id: UpgradeId; level: number };
  plotUnlocked: { plot: number };
  xp: { amount: number };
  levelUp: { level: number; unlocked: string[] };
  chopped: { tree: number; hits: number };
  treeFelled: { tree: number; wood: number };
  questAccepted: { giver: GiverId; quest: QuestDef };
  questReady: { giver: GiverId; quest: QuestDef };
  questCompleted: { giver: GiverId; quest: QuestDef; reward: Reward; hearts: number; early: boolean; bonus: boolean };
  /** İyilik görevinde hediye alıcıya verildi. */
  visitDone: { giver: GiverId; to: GiverId; quest: QuestDef };
  orderDelivered: { slot: number; order: OrderState; chest: Reward | null };
  orderDiscarded: { slot: number };
  orderExpired: { slot: number };
  guestArrived: { guest: string };
  coopUpgraded: { level: number };
  eggsCollected: { amount: number; left: number };
  cowBought: { index: number };
  milkCollected: { cow: number; amount: number; left: number };
  /** Adanın Kalbi'ne bir kalem bırakıldı. */
  offered: { key: BasketKey; id: string; amount: number };
  /** Bir ikram sepeti tamamlandı. */
  offeringDone: { key: BasketKey; root: RootId | null; tier: number; total: number; milestone: (typeof MILESTONES)[number] | null; plots: number[] };
  factoryBuilt: { id: FactoryId };
  craftStarted: { id: FactoryId; recipe: string };
  craftCollected: { id: FactoryId; items: Record<string, number>; left: number };
  /** Albüme nadir eşya girdi (setDone: tamamlanan set). */
  albumFound: { item: string; first: boolean; setDone: string | null; gems: number };
  masteryStar: { id: string; stars: number; gems: number };
  badgeEarned: { id: string; gems: number };
  loginClaimed: { step: number; item: string | null };
  traderBought: { index: number };
  weekChest: { index: number; item: string | null };
  festTokens: { amount: number; total: number };
  festBought: { id: string };
  hatChanged: { hat: string };
  /** Faz 5: dostluk puanı, yeni kalp, hediye. */
  friendPts: { friend: string; pts: number; total: number };
  friendHeart: { friend: string; hearts: number; gems: number; hat: string | null };
  gifted: { friend: string; item: string; taste: string };
  friendHelped: { friend: string };
  wearableOn: { who: string; item: Wearable };
}

/** Sayaç hedeflerinin sayaç anahtarı (teslim / durum hedeflerinde null). */
export function goalKey(g: Goal): string | null {
  switch (g.type) {
    case 'plant': return g.crop ? `plant:${g.crop}` : 'plant';
    case 'earn': case 'chop': case 'unlock': case 'upgrade': return g.type;
    case 'orders': return 'order';
    case 'offer': return 'offer';
    case 'craft': return g.item ? `craft:${g.item}` : 'craft';
    default: return null;
  }
}

/** Küçük, tekrarlanabilir rastgele sayı üreteci (görev seçimi için). */
function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const hash = (str: string) => [...str].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Oyunun tüm kuralları. Three.js'ten bağımsızdır; birim testleri bunu doğrudan kullanır. */
export class Game {
  readonly events = new Emitter<GameEvents>();

  constructor(public state: GameState = createNewState(now())) {}

  // --- Sayaçlar ---

  private count(key: string, amount = 1): void {
    const c = this.state.counters;
    c[key] = (c[key] ?? 0) + amount;
  }

  /** Değişiklikten sonra: sayaç / durum hedefi tamamlanan aktif görevleri "hazır" yapar. */
  private refreshQuests(): void {
    for (const g of this.givers()) {
      const st = this.questState(g);
      if (st.status !== 'active') continue;
      const q = this.quest(g);
      if (isDeliver(q.goal) || q.goal.type === 'visit') continue;
      if (this.goalProgress(g) >= q.goal.count) this.markReady(g, st, q);
    }
  }

  /** Görev hedefi tamam: ödül için görev verene dönülür. Süreli bonus burada kontrol edilir. */
  private markReady(g: GiverId, st: QuestState, q: QuestDef, early = false): void {
    if (g === 'nine' && !st.cur) st.cur = this.nineDaily(st) ? 'daily' : 'story';
    st.status = 'ready';
    st.progress = q.goal.count;
    st.bonusOk = !!q.bonus && (early || now() - (st.acceptedAt ?? 0) <= q.bonus.seconds * 1000);
    if (!early) this.events.emit('questReady', { giver: g, quest: q });
  }

  private changed(): void {
    this.refreshQuests();
    checkProgress(this);
    this.events.emit('changed', undefined);
  }

  // --- Tarla ---

  plant(plotIndex: number, cropId: string): Result {
    const s = this.state;
    const plot = s.plots[plotIndex];
    const crop = CROP_BY_ID[cropId];
    if (!plot || !crop) return { ok: false, reason: 'empty' };
    if (!plot.unlocked || !cropAvailable(s, cropId, now())) return { ok: false, reason: 'locked' };
    if (plot.cropId) return { ok: false, reason: 'busy' };
    const cost = seedCost(s, cropId);
    if (s.coins < cost) return { ok: false, reason: 'no_coins' };
    s.coins -= cost;
    plot.cropId = cropId;
    plot.plantedAt = now();
    this.count('plant');
    this.count(`plant:${cropId}`);
    this.learn('field');
    this.events.emit('planted', { plot: plotIndex, cropId });
    this.changed();
    return { ok: true };
  }

  /**
   * Hasat: sepete sığdığı kadarını alır. Sepet dolarsa kalan ürün tarlada olgun bekler
   * (left > 0), satıp geri gelince toplanır.
   */
  harvest(plotIndex: number): Result<{ cropId: string; amount: number; left: number }> {
    const s = this.state;
    const plot = s.plots[plotIndex];
    if (!plot) return { ok: false, reason: 'empty' };
    const phase = plotPhase(s, plot, now());
    if (phase.kind !== 'ripe') return { ok: false, reason: 'not_ready' };
    const total = Math.max(1, harvestYield(s, phase.cropId) - (plot.taken ?? 0));
    const free = basketCapacity(s) - basketCount(s);
    if (free <= 0) return { ok: false, reason: 'basket_full' };
    const amount = Math.min(total, free);
    const left = total - amount;
    s.basket[phase.cropId] = (s.basket[phase.cropId] ?? 0) + amount;
    if (left > 0) {
      plot.taken = (plot.taken ?? 0) + amount;
    } else {
      plot.cropId = null;
      plot.plantedAt = 0;
      delete plot.taken;
    }
    s.stats.harvested += amount;
    this.count('harvest', amount);
    this.count(`got:${phase.cropId}`, amount);
    this.events.emit('harvested', { plot: plotIndex, cropId: phase.cropId, amount, left });
    if (left === 0) {
      festHarvest(this, phase.cropId);
      tryDrop(this, 'harvest');
    }
    this.changed();
    return { ok: true, cropId: phase.cropId, amount, left };
  }

  /** Büyümekte olan ürünü elmasla anında olgunlaştırır. */
  speedUp(plotIndex: number): Result {
    const s = this.state;
    const plot = s.plots[plotIndex];
    if (!plot) return { ok: false, reason: 'empty' };
    if (plotPhase(s, plot, now()).kind !== 'growing') return { ok: false, reason: 'not_ready' };
    if (s.gems < SPEED_UP_GEMS) return { ok: false, reason: 'no_gems' };
    s.gems -= SPEED_UP_GEMS;
    plot.plantedAt = 0;
    this.changed();
    return { ok: true };
  }

  /** Sepetteki her şeyi pazarda satar. Satılan ürünler teslim görevlerinden de düşer. */
  sellAll(): Result<{ amount: number; coins: number }> {
    return this.sell(Object.entries(this.state.basket));
  }

  /**
   * Kabul edilmiş teslim ricaları için sepette ayrılan ürünler (pazarda "Fazlasını sat" bunlara dokunmaz).
   * Bitmeye en yakın ricadan başlanır; hepsi birden sepete sığmayacaksa kalanlar ayrılmaz (yoksa sepet
   * yarım kalmış ricalarla dolar, hiçbiri bitmezdi). Bilmece ancak cevabı tamamlanınca ayrılır: ipucu vermesin.
   */
  promised(): Record<string, number> {
    const have = this.state.basket;
    const picks: { crop: string; count: number; ratio: number }[] = [];
    for (const giver of this.givers()) {
      if (this.questState(giver).status !== 'active') continue;
      const q = this.quest(giver);
      if (q.goal.type !== 'deliver') continue;
      const ratio = (o: { crop: string; count: number }) => Math.min(1, (have[o.crop] ?? 0) / o.count);
      const o = q.goal.alt && ratio(q.goal.alt) > ratio(q.goal) ? q.goal.alt : q.goal;
      if (ratio(o) > 0 && (!q.riddle || ratio(o) === 1)) picks.push({ crop: o.crop, count: o.count, ratio: ratio(o) });
    }
    const out: Record<string, number> = {};
    let room = basketCapacity(this.state);
    for (const p of picks.sort((x, y) => y.ratio - x.ratio)) {
      if (p.count > room) continue;
      room -= p.count;
      out[p.crop] = Math.min(have[p.crop] ?? 0, (out[p.crop] ?? 0) + p.count);
    }
    return out;
  }

  /** Ricalara ayrılanlar dışında sepetteki her şeyi satar (istenen ürün yanlışlıkla elden çıkmasın). */
  sellSurplus(): Result<{ amount: number; coins: number }> {
    const keep = this.promised();
    return this.sell(Object.entries(this.state.basket).map(([id, n]) => [id, n - (keep[id] ?? 0)]));
  }

  /** Sepetten tek bir ürünü (n adet; verilmezse hepsini) satar. */
  sellItem(id: string, n?: number): Result<{ amount: number; coins: number }> {
    const have = this.state.basket[id] ?? 0;
    if (have <= 0) return { ok: false, reason: 'empty' };
    const k = Math.max(1, Math.min(have, Math.floor(n ?? have)));
    return this.sell([[id, k]]);
  }

  private sell(list: [string, number][]): Result<{ amount: number; coins: number }> {
    const s = this.state;
    let amount = 0;
    let coins = 0;
    const sold: Record<string, number> = {};
    for (const [id, qty] of list) {
      const price = sellPrice(s, id);
      if (!price || qty <= 0) continue;
      amount += qty;
      coins += qty * price;
      sold[id] = qty;
    }
    if (amount === 0) return { ok: false, reason: 'empty' };
    for (const [id, qty] of Object.entries(sold)) {
      const left = (s.basket[id] ?? 0) - qty;
      if (left > 0) s.basket[id] = left;
      else delete s.basket[id];
    }
    s.coins += coins;
    s.stats.sold += amount;
    s.stats.earned += coins;
    this.count('earn', coins);
    this.learn('market');
    this.events.emit('sold', { amount, coins, items: sold });
    this.changed();
    return { ok: true, amount, coins };
  }

  buyUpgrade(id: UpgradeId): Result<{ level: number }> {
    const s = this.state;
    const lvl = s.upgrades[id];
    if (lvl >= UPGRADE_BY_ID[id].maxLevel) return { ok: false, reason: 'max_level' };
    if (s.level < (upgradeLevelNeed(id, lvl) ?? 0)) return { ok: false, reason: 'need_level' };
    const cost = upgradeCost(id, lvl);
    if (s.coins < cost) return { ok: false, reason: 'no_coins' };
    s.coins -= cost;
    s.upgrades[id] = lvl + 1;
    this.count('upgrade');
    this.learn('shop');
    this.events.emit('upgraded', { id, level: lvl + 1 });
    this.changed();
    return { ok: true, level: lvl + 1 };
  }

  /** Sıradaki kilitli tarla (yalnızca sırayla açılır). */
  nextLockedPlot(): number {
    return this.state.plots.findIndex((p, i) => i < PLOT_UNLOCK_COSTS.length && !p.unlocked);
  }

  unlockPlot(plotIndex: number): Result {
    const s = this.state;
    const plot = s.plots[plotIndex];
    if (!plot || plot.unlocked) return { ok: false, reason: 'empty' };
    if (plotIndex !== this.nextLockedPlot()) return { ok: false, reason: 'locked' };
    if (s.level < (PLOT_UNLOCK_LEVELS[plotIndex] ?? 1)) return { ok: false, reason: 'need_level' };
    const cost = PLOT_UNLOCK_COSTS[plotIndex];
    const wood = PLOT_UNLOCK_WOOD[plotIndex] ?? 0;
    if (s.coins < cost) return { ok: false, reason: 'no_coins' };
    if (s.wood < wood) return { ok: false, reason: 'no_wood' };
    s.coins -= cost;
    s.wood -= wood;
    plot.unlocked = true;
    this.count('unlock');
    this.events.emit('plotUnlocked', { plot: plotIndex });
    this.changed();
    return { ok: true };
  }

  /** Baltayla bir vuruş. CHOP_HITS vuruşta ağaç devrilir ve odun verir. */
  chopHit(treeIndex: number): Result<{ hits: number; felled: boolean; wood: number }> {
    const s = this.state;
    const tree = s.trees[treeIndex];
    if (!tree) return { ok: false, reason: 'empty' };
    const t = now();
    const ph = treePhase(s, tree, t);
    if (ph.kind !== 'standing') return { ok: false, reason: 'not_ready' };
    if (tree.choppedAt) tree.choppedAt = 0; // yeniden bitmiş ağaç
    tree.hits = ph.hits + 1;
    if (tree.hits < CHOP_HITS) {
      this.events.emit('chopped', { tree: treeIndex, hits: tree.hits });
      this.changed();
      return { ok: true, hits: tree.hits, felled: false, wood: 0 };
    }
    tree.hits = 0;
    tree.choppedAt = t;
    const wood = woodPerTree(s);
    s.wood += wood;
    s.stats.chopped += 1;
    this.count('chop');
    this.learn('grove');
    this.events.emit('chopped', { tree: treeIndex, hits: CHOP_HITS });
    this.events.emit('treeFelled', { tree: treeIndex, wood });
    tryDrop(this, 'chop');
    this.changed();
    return { ok: true, hits: CHOP_HITS, felled: true, wood };
  }

  // --- Tavuk kümesi ---

  /** Kümes oyuncu seviyesine göre açıldı mı? */
  coopUnlocked(): boolean {
    return this.state.level >= COOP_UNLOCK_LEVEL || this.state.coop.level > 0;
  }

  /** Kümesi kurar (seviye 0 → 1) ya da bir üst seviyeye geliştirir. */
  upgradeCoop(): Result<{ level: number }> {
    const s = this.state;
    const c = s.coop;
    if (c.level >= COOP_MAX_LEVEL) return { ok: false, reason: 'max_level' };
    const next = COOP_LEVELS[c.level];
    if (s.level < next.minLevel) return { ok: false, reason: 'locked' };
    if (s.coins < next.coins) return { ok: false, reason: 'no_coins' };
    if (s.wood < next.wood) return { ok: false, reason: 'no_wood' };
    if (s.gems < next.gems) return { ok: false, reason: 'no_gems' };
    s.coins -= next.coins;
    s.wood -= next.wood;
    s.gems -= next.gems;
    const built = c.level === 0;
    c.level += 1;
    if (built) {
      c.startedAt = now();
      c.waiting = 0;
    }
    this.learn('coop');
    this.events.emit('coopUpgraded', { level: c.level });
    this.changed();
    return { ok: true, level: c.level };
  }

  /** Hazır yumurtaları sepete alır. Sepete sığmayanlar yuvada bekler. */
  collectEggs(): Result<{ amount: number; left: number }> {
    const s = this.state;
    const c = s.coop;
    const ph = coopPhase(c, now(), herdMultiplier(s, 'egg'));
    if (ph.kind === 'unbuilt') return { ok: false, reason: 'locked' };
    if (ph.kind !== 'ready') return { ok: false, reason: 'not_ready' };
    const free = basketCapacity(s) - basketCount(s);
    if (free <= 0) return { ok: false, reason: 'basket_full' };
    const amount = Math.min(free, ph.eggs);
    // Yeni tur yalnızca yuva boşalmaya başladığında (taze partide) başlar.
    if (c.waiting === 0) c.startedAt = now();
    c.waiting = ph.eggs - amount;
    s.basket.egg = (s.basket.egg ?? 0) + amount;
    s.stats.eggs += amount;
    this.count('got:egg', amount);
    this.learn('coop');
    this.events.emit('eggsCollected', { amount, left: c.waiting });
    tryDrop(this, 'egg');
    this.changed();
    return { ok: true, amount, left: c.waiting };
  }

  // --- Mandıra ---

  dairyUnlocked(): boolean {
    return this.state.level >= DAIRY_UNLOCK_LEVEL || this.state.dairy.cows.length > 0;
  }

  /** Sıradaki alınabilecek ineğin bölmesi (hepsi alındıysa -1). */
  nextCow(): number {
    const n = this.state.dairy.cows.length;
    return n < COWS.length ? n : -1;
  }

  /** İnek başına ödeme: sıradaki bölmeye bir inek alır. */
  buyCow(): Result<{ index: number }> {
    const s = this.state;
    if (!this.dairyUnlocked()) return { ok: false, reason: 'locked' };
    const i = this.nextCow();
    if (i < 0) return { ok: false, reason: 'max_level' };
    const def = COWS[i];
    if (s.level < def.minLevel) return { ok: false, reason: 'locked' };
    if (s.coins < def.price) return { ok: false, reason: 'no_coins' };
    s.coins -= def.price;
    s.dairy.cows.push({ startedAt: now(), waiting: 0 });
    this.learn('dairy');
    this.events.emit('cowBought', { index: i });
    this.changed();
    return { ok: true, index: i };
  }

  /** Bir ineği sağar: süt sepete girer, sığmayan süt bekler. */
  collectMilk(cowIndex: number): Result<{ amount: number; left: number }> {
    const s = this.state;
    const cow = s.dairy.cows[cowIndex];
    if (!cow) return { ok: false, reason: 'empty' };
    const ph = cowPhase(cow, now(), herdMultiplier(s, 'milk'));
    if (ph.kind !== 'ready') return { ok: false, reason: 'not_ready' };
    const free = basketCapacity(s) - basketCount(s);
    if (free <= 0) return { ok: false, reason: 'basket_full' };
    const amount = Math.min(free, ph.milk);
    if (cow.waiting === 0) cow.startedAt = now();
    cow.waiting = ph.milk - amount;
    s.basket.milk = (s.basket.milk ?? 0) + amount;
    s.stats.milk += amount;
    this.count('got:milk', amount);
    this.learn('dairy');
    this.events.emit('milkCollected', { cow: cowIndex, amount, left: cow.waiting });
    tryDrop(this, 'milk');
    this.changed();
    return { ok: true, amount, left: cow.waiting };
  }

  // --- Adanın Kalbi ---

  heartUnlocked(): boolean {
    return this.state.level >= HEART_LEVEL || this.state.heart.total > 0;
  }

  /** Kalp uyandı mı (ilk ikram verildi)? Köprü ve Arka Vadi açık. */
  bridgeOpen(): boolean {
    return this.state.heart.total > 0;
  }

  /** Harcanabilir kalp (dostluk göstergesi toplamı gösterir). */
  spendableHearts(): number {
    return Math.max(0, this.state.hearts - this.state.heartsSpent);
  }

  /** Oyuncu bodruma indi. */
  visitHeart(): void {
    this.state.heart.visited = true;
    this.learn('heart');
  }

  /** Kökün k. basamağı oyuncu seviyesiyle açıldı mı (ROOT_TIER_LEVELS)? */
  rootTierOpen(tier: number): boolean {
    return tier >= 1 && tier <= ROOT_MAX && this.state.level >= rootTierLevel(tier);
  }

  /** Kökün sıradaki basamağı (kök tamamlandıysa null) ve seviyesi yetiyor mu. */
  nextTier(root: RootId): { tier: number; key: BasketKey; open: boolean; level: number } | null {
    const tier = this.state.heart.roots[root] + 1;
    if (tier > ROOT_MAX) return null;
    return { tier, key: basketKey(root, tier), open: this.rootTierOpen(tier), level: rootTierLevel(tier) };
  }

  /**
   * Şu an doldurulabilecek sepetler: uyanmadıysa yalnızca uyanış, sonra her kökün sıradaki basamağı
   * (kök tamamlandıysa ya da basamağın seviyesi gelmediyse o kök yok).
   */
  openBaskets(): { key: BasketKey; root: RootId | null; tier: number }[] {
    if (!this.bridgeOpen()) return [{ key: 'awaken', root: null, tier: 0 }];
    return (Object.keys(ROOTS_DEF) as RootId[]).flatMap((root) => {
      const n = this.nextTier(root);
      return n?.open ? [{ key: n.key, root, tier: n.tier }] : [];
    });
  }

  /** Bir eşyanın eldeki miktarı (ikram için): sepetteki ürün, odun ya da harcanabilir kalp. */
  private stock(id: string): number {
    if (id === 'wood') return this.state.wood;
    if (id === 'heart') return this.spendableHearts();
    return this.state.basket[id] ?? 0;
  }

  /** Sepetin her kalemi: istenen, bırakılan, elde olan. Tanımsız sepet için null. */
  basketLines(key: BasketKey): { id: string; need: number; given: number; have: number }[] | null {
    const items = basketItems(key);
    if (!items) return null;
    const given = this.state.heart.given[key] ?? {};
    return Object.entries(items).map(([id, need]) => ({ id, need, given: given[id] ?? 0, have: this.stock(id) }));
  }

  /** Bir kalemi bırakabilir mi (sepet açık, kalem eksik, elde var)? */
  canOffer(key: BasketKey, id: string): boolean {
    if (!this.heartUnlocked() || !this.openBaskets().some((b) => b.key === key)) return false;
    const line = this.basketLines(key)?.find((l) => l.id === id);
    return !!line && line.given < line.need && line.have > 0;
  }

  /** Sepete bir kalemden elde olduğu kadar bırakır. Sepet dolunca ikram tamamlanır. */
  offer(key: BasketKey, id: string): Result<{ amount: number; done: boolean }> {
    const s = this.state;
    if (!this.heartUnlocked()) return { ok: false, reason: 'locked' };
    const open = this.openBaskets().find((b) => b.key === key);
    if (!open) return { ok: false, reason: 'locked' };
    const line = this.basketLines(key)?.find((l) => l.id === id);
    if (!line || line.given >= line.need) return { ok: false, reason: 'empty' };
    const amount = Math.min(line.need - line.given, line.have);
    if (amount <= 0) return { ok: false, reason: 'not_enough' };
    if (id === 'wood') s.wood -= amount;
    else if (id === 'heart') s.heartsSpent += amount;
    else {
      s.basket[id] -= amount;
      if (s.basket[id] <= 0) delete s.basket[id];
    }
    const g = (s.heart.given[key] ??= {});
    g[id] = (g[id] ?? 0) + amount;
    this.learn('heart');
    this.events.emit('offered', { key, id, amount });
    const done = this.basketLines(key)!.every((l) => l.given >= l.need);
    if (done) this.completeOffering(key, open.root, open.tier);
    this.changed();
    return { ok: true, amount, done };
  }

  /** Bir kalemi bırakır, sepeti tamamlayacaksa ikram biter. Bütün eksikleri birden bırakır. */
  offerAll(key: BasketKey): Result<{ amount: number; done: boolean }> {
    let amount = 0;
    let done = false;
    for (const l of this.basketLines(key) ?? []) {
      if (!this.canOffer(key, l.id)) continue;
      const r = this.offer(key, l.id);
      if (r.ok) { amount += r.amount; done ||= r.done; }
    }
    return amount > 0 ? { ok: true, amount, done } : { ok: false, reason: 'not_enough' };
  }

  private completeOffering(key: BasketKey, root: RootId | null, tier: number): void {
    const s = this.state;
    const h = s.heart;
    delete h.given[key];
    h.total += 1;
    const plots: number[] = [];
    if (root) {
      h.roots[root] = Math.min(ROOT_MAX, tier);
      if (root === 'shore' && tier <= SHORE_PLOT_TIERS) {
        const first = PLOT_UNLOCK_COSTS.length + (tier - 1) * SHORE_PLOTS_PER_TIER;
        for (let i = first; i < first + SHORE_PLOTS_PER_TIER && i < s.plots.length; i++) {
          s.plots[i].unlocked = true;
          plots.push(i);
        }
      }
    }
    this.count('offer');
    const milestone = MILESTONES.find((m) => m.total === h.total) ?? null;
    if (milestone?.reward) {
      s.coins += milestone.reward.coins ?? 0;
      s.gems += milestone.reward.gems ?? 0;
    }
    this.events.emit('offeringDone', { key, root, tier, total: h.total, milestone, plots });
    // Kalbe ikram büyük bir iştir: uyanış 3, kök basamağı 2 iş değerinde XP.
    this.addXp(taskXp(s.level, key === 'awaken' ? 3 : 2));
  }

  // --- Atölyeler (Arka Vadi) ---

  /** Atölye kurulabilir mi (seviye + köprü açık) ya da zaten kurulu mu? */
  factoryUnlocked(id: FactoryId): boolean {
    return this.state.factories[id]?.built || (this.bridgeOpen() && this.state.level >= FACTORY_BY_ID[id].level);
  }

  buildFactory(id: FactoryId): Result {
    const s = this.state;
    const def = FACTORY_BY_ID[id];
    const f = s.factories[id];
    if (!def || !f) return { ok: false, reason: 'empty' };
    if (f.built) return { ok: false, reason: 'max_level' };
    if (!this.factoryUnlocked(id)) return { ok: false, reason: 'locked' };
    if (s.coins < def.coins) return { ok: false, reason: 'no_coins' };
    if (s.wood < def.wood) return { ok: false, reason: 'no_wood' };
    s.coins -= def.coins;
    s.wood -= def.wood;
    f.built = true;
    f.queue = [];
    if (id === 'mill') this.learn('mill');
    this.events.emit('factoryBuilt', { id });
    this.changed();
    return { ok: true };
  }

  /** Atölyenin şu an açık tarifleri (oyuncu seviyesine göre). */
  recipesOf(id: FactoryId) {
    return FACTORY_BY_ID[id].recipes.filter((r) => r.level <= this.state.level);
  }

  /** Tarif için eksik kalan girdiler (boşsa hepsi elde). */
  missingFor(recipe: string): { id: string; need: number; have: number }[] {
    const r = RECIPE_BY_ID[recipe];
    if (!r) return [];
    return Object.entries(r.inputs)
      .map(([id, need]) => ({ id, need, have: this.state.basket[id] ?? 0 }))
      .filter((l) => l.have < l.need);
  }

  /** Tarifi sıraya koyar: girdiler sepetten alınır; önceki iş bitince başlar. */
  startCraft(id: FactoryId, recipe: string): Result<{ endsAt: number }> {
    const s = this.state;
    const f = s.factories[id];
    const r = RECIPE_BY_ID[recipe];
    if (!f || !r || r.factory !== id) return { ok: false, reason: 'empty' };
    if (!f.built || r.level > s.level) return { ok: false, reason: 'locked' };
    if (f.queue.length >= factorySlots(s, id)) return { ok: false, reason: 'busy' };
    if (this.missingFor(recipe).length) return { ok: false, reason: 'not_enough' };
    for (const [item, n] of Object.entries(r.inputs)) {
      s.basket[item] -= n;
      if (s.basket[item] <= 0) delete s.basket[item];
    }
    const t = now();
    const last = f.queue[f.queue.length - 1];
    const startsAt = Math.max(t, last?.endsAt ?? 0);
    const endsAt = startsAt + Math.round(r.seconds * 1000 * craftMultiplier(s));
    f.queue.push({ recipe, startsAt, endsAt });
    if (id === 'mill') this.learn('mill');
    this.events.emit('craftStarted', { id, recipe });
    this.changed();
    return { ok: true, endsAt };
  }

  /** Biten ürünleri sepete alır (sepete sığmayan atölyede bekler). */
  collectFactory(id: FactoryId): Result<{ items: Record<string, number>; left: number }> {
    const s = this.state;
    const f = s.factories[id];
    if (!f?.built) return { ok: false, reason: 'locked' };
    const t = now();
    if (!f.queue.some((j) => j.endsAt <= t)) return { ok: false, reason: 'not_ready' };
    let free = basketCapacity(s) - basketCount(s);
    if (free <= 0) return { ok: false, reason: 'basket_full' };
    const items: Record<string, number> = {};
    // Üretim XP vermez; yalnızca kaç işin sepete girdiği sayılır.
    let collected = 0;
    f.queue = f.queue.filter((j) => {
      if (j.endsAt > t) return true;
      const r = RECIPE_BY_ID[j.recipe];
      if (!r || free < r.amount) return true;
      free -= r.amount;
      items[r.output] = (items[r.output] ?? 0) + r.amount;
      s.basket[r.output] = (s.basket[r.output] ?? 0) + r.amount;
      s.stats.crafted += r.amount;
      this.count('craft', r.amount);
      this.count(`craft:${r.output}`, r.amount);
      collected += 1;
      return false;
    });
    if (!collected) return { ok: false, reason: 'basket_full' };
    const left = f.queue.filter((j) => j.endsAt <= t).length;
    if (id === 'mill') this.learn('mill');
    this.events.emit('craftCollected', { id, items, left });
    tryDrop(this, 'craft');
    this.changed();
    return { ok: true, items, left };
  }

  /** Bütün atölyelerde toplanmayı bekleyen iş sayısı. */
  factoryReady(id: FactoryId): number {
    const f = this.state.factories[id];
    return f?.built ? factoryStatus(f, now()).ready : 0;
  }

  /**
   * Kurulu atölyelerin ürettiği ürünler (görev ve sipariş üretimi için).
   * Girdisi başka bir atölye ürünü olan tarif (kurabiye → tereyağı) yalnızca o ürün de yapılabiliyorsa,
   * yumurta / süt isteyen tarif yalnızca tavuk / inek varsa sayılır.
   */
  availableGoods(): string[] {
    const s = this.state;
    const lacks = (id: string) => (id === 'egg' && s.coop.level <= 0) || (id === 'milk' && !s.dairy.cows.length);
    let ok = FACTORIES.filter((f) => s.factories[f.id]?.built).flatMap((f) => this.recipesOf(f.id)).filter((r) => !Object.keys(r.inputs).some(lacks));
    for (;;) {
      const made = new Set(ok.map((r) => r.output));
      const next = ok.filter((r) => Object.keys(r.inputs).every((k) => !GOODS.includes(k) || made.has(k)));
      if (next.length === ok.length) return next.map((r) => r.output);
      ok = next;
    }
  }

  // --- Görevler: Nane Nine + misafirler ---

  /** Görev verenler: Nine ve gelmiş misafirler. */
  givers(): GiverId[] {
    return ['nine', ...this.arrivedGuests()];
  }

  arrivedGuests(): string[] {
    return GUESTS.filter((g) => g.level <= this.state.level || this.state.guests[g.id]?.met).map((g) => g.id);
  }

  /** Görev verenin durumu; misafir için ilk kez çağrılınca oluşturulur. Gün değiştiyse günlük sayım sıfırlanır. */
  questState(g: GiverId = 'nine'): QuestState {
    const s = this.state;
    let st: QuestState;
    if (g === 'nine') st = s.quest;
    else {
      st = s.guests[g];
      if (!st) st = s.guests[g] = newQuestState(s.counters);
    }
    const today = dayKey(now());
    if (st.day !== today) {
      st.day = today;
      st.done = 0;
    }
    return st;
  }

  /** Misafirle tanışıldı mı? (Nine'yle her zaman tanışık) */
  hasMet(g: GiverId): boolean {
    return g === 'nine' || !!this.questState(g).met;
  }

  meet(g: GiverId): void {
    if (g !== 'nine') this.questState(g).met = true;
  }

  dailyLimit(g: GiverId = 'nine'): number {
    return g === 'nine' ? NINE_DAILY : GUEST_DAILY;
  }

  private questCtx(): QuestCtx {
    const s = this.state;
    return {
      level: s.level,
      basketCap: basketCapacity(s),
      coop: s.coop.level,
      cows: s.dairy.cows.length,
      crops: this.requestCrops().map((c) => c.id),
      // Yalnızca şu anki seviyede alınabilecek güçlendirme kademeleri ve tarlalar sayılır.
      upgradesLeft: UPGRADES.reduce((a, u) => a + u.tiers.slice(s.upgrades[u.id]).filter((t) => t.level <= s.level).length, 0),
      plotsLocked: s.plots.filter((p, i) => !p.unlocked && i < PLOT_UNLOCK_LEVELS.length && PLOT_UNLOCK_LEVELS[i] <= s.level).length,
      givers: this.givers(),
      board: this.boardUnlocked(),
      goods: this.availableGoods(),
      worn: s.worn,
    };
  }

  private templatesOf(g: GiverId) {
    return g === 'nine' ? NINE_TEMPLATES : GUEST_BY_ID[g].templates;
  }

  /**
   * Hikâye dışı görev gerekiyorsa tarifini üretir ve kaydeder (görev sonradan değişmesin).
   * prev: bir önceki görevin tarifi; zincir görevse sıradaki adım gelir, değilse aynı şablon art arda gelmez.
   */
  private ensureGen(g: GiverId, st: QuestState, prev?: QuestGen): void {
    if (st.gen || (g === 'nine' && !this.nineDaily(st))) return;
    const k = g === 'nine' ? STORY_QUESTS.length + (st.daily ?? 0) : st.index;
    const n = g === 'nine' ? (st.daily ?? 0) + 1 : st.index + 1;
    const ctx = this.questCtx();
    const r = rng(hash(g) + k * 7919);
    st.gen = nextInChain(this.templatesOf(g), prev, n, ctx, r) ?? genQuest(this.templatesOf(g), n, ctx, r, prev?.tpl ?? -1);
  }

  /**
   * Nine şu an günlük rica mı veriyor? Hikâye bittiyse ya da sıradaki hikâye görevi seviye bekliyorsa evet.
   * Kabul edilen görevin türü sabittir; yeni görev beklerken seviye atlanırsa hikâye öne geçer.
   */
  private nineDaily(st: QuestState): boolean {
    if (st.status !== 'new' && st.cur) return st.cur === 'daily';
    if (st.index >= STORY_QUESTS.length) return true;
    return (STORY_QUESTS[st.index].minLevel ?? 0) > this.state.level;
  }

  /** Nine hikâye görevi mi veriyor (ilk günler; günlük sınır yok)? */
  inStory(): boolean {
    return !this.nineDaily(this.questState('nine'));
  }

  /** Bekleyen (seviye kilitli) sıradaki hikâye görevi; yoksa null. */
  pendingStory(): QuestDef | null {
    const st = this.questState('nine');
    if (st.index >= STORY_QUESTS.length || !this.nineDaily(st)) return null;
    return STORY_QUESTS[st.index];
  }

  quest(g: GiverId = 'nine'): QuestDef {
    const st = this.questState(g);
    this.ensureGen(g, st);
    if (g === 'nine') return this.nineDaily(st) ? questAt(STORY_QUESTS.length + (st.daily ?? 0), st.gen) : questAt(st.index, undefined);
    return questAt(st.index, st.gen, this.templatesOf(g), `${g}-`);
  }

  /** Görev seviye istiyorsa ve oyuncu henüz yetişmediyse true. */
  questLocked(g: GiverId = 'nine'): boolean {
    return (this.quest(g).minLevel ?? 0) > this.state.level;
  }

  /** Bugünkü görev hakkı doldu mu (yeni görev yarın)? */
  resting(g: GiverId = 'nine'): boolean {
    const st = this.questState(g);
    if (g === 'nine' && !this.nineDaily(st)) return false;
    return st.status === 'new' && st.done >= this.dailyLimit(g);
  }

  giverStatus(g: GiverId = 'nine'): GiverStatus {
    const st = this.questState(g);
    if (st.status !== 'new') return st.status;
    if (this.resting(g)) return 'resting';
    if (this.questLocked(g)) return 'locked';
    return 'new';
  }

  /** Oyunun başından beri bu hedefe sayılan iş (hikâye görevlerinin `total` ölçüsü). */
  private lifetime(goal: Goal): number {
    const s = this.state;
    switch (goal.type) {
      case 'upgrade': return Object.values(s.upgrades).reduce((a, n) => a + n, 0);
      case 'unlock': return s.plots.filter((p) => p.unlocked).length;
      case 'orders': return Math.max(s.stats.orders, s.counters.order ?? 0);
      case 'offer': return s.heart.total;
      case 'earn': return s.stats.earned;
      default: return s.counters[goalKey(goal) ?? ''] ?? 0;
    }
  }

  /** Hedefin şu anki durumu (görev kabul edilmemiş olsa da). */
  goalProgress(g: GiverId = 'nine'): number {
    const s = this.state;
    const st = this.questState(g);
    const goal = this.quest(g).goal;
    let v: number;
    switch (goal.type) {
      case 'deliver': {
        v = s.basket[goal.crop] ?? 0;
        // Seçmeli görev: hangi seçenek daha çok dolduysa o sayılır.
        if (goal.alt) v = Math.max(v, Math.floor(((s.basket[goal.alt.crop] ?? 0) / goal.alt.count) * goal.count));
        break;
      }
      case 'deliverWood': v = s.wood; break;
      case 'visit': v = st.progress; break;
      case 'build': v = s.coop.level; break;
      case 'workshop': v = s.factories[goal.id]?.built ? 1 : 0; break;
      case 'cows': v = s.dairy.cows.length; break;
      default: {
        const k = goalKey(goal)!;
        v = (s.counters[k] ?? 0) - (st.base[k] ?? 0);
        // Hikâye görevleri: görevden önce yapılan iş de sayılır (yoksa "zaten yaptım" denen iş yeniden isteniyor, tek seferlikse takılıyordu).
        const total = 'total' in goal ? goal.total : undefined;
        if (total) v = Math.max(v, goal.count - (total - this.lifetime(goal)));
      }
    }
    return Math.max(0, Math.min(goal.count, v));
  }

  /** Görev çubuğu için ilerleme. */
  questProgress(g: GiverId = 'nine'): { progress: number; count: number } {
    const q = this.quest(g);
    const st = this.questState(g);
    if (st.status === 'ready') return { progress: q.goal.count, count: q.goal.count };
    if (st.status === 'new') return { progress: 0, count: q.goal.count };
    return { progress: this.goalProgress(g), count: q.goal.count };
  }

  /** Teslim görevinde verilecek olan: seçmeli görevde elde yeterince olan seçenek. */
  deliveryPick(g: GiverId = 'nine'): { crop: string; count: number } | null {
    const goal = this.quest(g).goal;
    if (goal.type === 'deliverWood') return { crop: 'wood', count: goal.count };
    if (goal.type !== 'deliver') return null;
    const b = this.state.basket;
    if ((b[goal.crop] ?? 0) >= goal.count || !goal.alt) return { crop: goal.crop, count: goal.count };
    if ((b[goal.alt.crop] ?? 0) >= goal.alt.count) return { crop: goal.alt.crop, count: goal.alt.count };
    return { crop: goal.crop, count: goal.count };
  }

  /** Süreli bonusun kalan süresi (saniye); bonus yoksa ya da süre geçtiyse null. */
  bonusLeft(g: GiverId = 'nine'): number | null {
    const st = this.questState(g);
    const b = this.quest(g).bonus;
    if (!b || st.status !== 'active') return null;
    const left = b.seconds - (now() - (st.acceptedAt ?? 0)) / 1000;
    return left > 0 ? left : null;
  }

  /** İyilik görevleri: target'a hediye götürmesi istenen görev verenler. */
  visitsTo(target: GiverId): GiverId[] {
    return this.givers().filter((g) => {
      if (g === target || this.questState(g).status !== 'active') return false;
      const goal = this.quest(g).goal;
      return goal.type === 'visit' && goal.who === target;
    });
  }

  /** Bu kişiye götürülecek bir hediye var mı? */
  awaitsVisit(target: GiverId): boolean {
    return this.visitsTo(target).length > 0;
  }

  /** Hediye alıcıya verildi: görev ödül için hazır olur. */
  completeVisit(g: GiverId): Result {
    const st = this.questState(g);
    const q = this.quest(g);
    if (st.status !== 'active' || q.goal.type !== 'visit') return { ok: false, reason: 'not_ready' };
    this.markReady(g, st, q);
    // Örgü hediyeler alan kişinin üstünde kalır (portre ve 3B figür).
    const wear = wearableOf(q.goal.gift);
    if (wear) {
      const list = (this.state.worn[q.goal.who] ??= []);
      if (!list.includes(wear)) {
        list.push(wear);
        this.events.emit('wearableOn', { who: q.goal.who, item: wear });
      }
    }
    this.events.emit('visitDone', { giver: g, to: q.goal.who, quest: q });
    this.events.emit('changed', undefined);
    return { ok: true };
  }

  /** Teslim görevi: elde yeterince var, konuşunca verilebilir. */
  deliverable(g: GiverId = 'nine'): boolean {
    const st = this.questState(g);
    const q = this.quest(g);
    return st.status === 'active' && isDeliver(q.goal) && this.goalProgress(g) >= q.goal.count;
  }

  /** Görev verenin yanına gitmek gerekiyor mu (yeni görev, ödül, teslim)? */
  needsVisit(g: GiverId = 'nine'): boolean {
    const st = this.giverStatus(g);
    return st === 'new' || st === 'ready' || this.deliverable(g);
  }

  /** Görev henüz verilmeden yapılmış mı? (bekleme sırasında erken yapılan işler) */
  doneEarly(g: GiverId = 'nine'): boolean {
    return this.giverStatus(g) === 'new' && this.goalProgress(g) >= this.quest(g).goal.count;
  }

  acceptQuest(g: GiverId = 'nine'): Result {
    const st = this.questState(g);
    if (st.status !== 'new') return { ok: false, reason: 'busy' };
    if (this.resting(g) || this.questLocked(g)) return { ok: false, reason: 'locked' };
    st.status = 'active';
    if (g === 'nine') st.cur = this.nineDaily(st) ? 'daily' : 'story';
    st.progress = 0;
    st.acceptedAt = now();
    st.bonusOk = undefined;
    this.events.emit('questAccepted', { giver: g, quest: this.quest(g) });
    this.changed();
    return { ok: true };
  }

  /** Teslim görevinde ürünü / odunu görev verene verir; görev ödüle hazır olur. */
  deliverQuest(g: GiverId = 'nine'): Result {
    const st = this.questState(g);
    const goal = this.quest(g).goal;
    if (st.status !== 'active' || !isDeliver(goal)) return { ok: false, reason: 'not_ready' };
    if (!this.takeDelivery(goal)) return { ok: false, reason: 'not_enough' };
    this.markReady(g, st, this.quest(g));
    this.events.emit('changed', undefined);
    return { ok: true };
  }

  private takeDelivery(goal: Goal): boolean {
    const s = this.state;
    if (goal.type === 'deliver') {
      const opts = [{ crop: goal.crop, count: goal.count }, ...(goal.alt ? [goal.alt] : [])];
      const o = opts.find((x) => (s.basket[x.crop] ?? 0) >= x.count);
      if (!o) return false;
      s.basket[o.crop] -= o.count;
      if (s.basket[o.crop] === 0) delete s.basket[o.crop];
    } else if (goal.type === 'deliverWood') {
      if (s.wood < goal.count) return false;
      s.wood -= goal.count;
    }
    return true;
  }

  /** Erkenden yapılmış görev: anlatmaya gerek yok, (teslim varsa alıp) ödülü direkt verir. */
  completeEarly(g: GiverId = 'nine'): Result<{ reward: Reward; quest: QuestDef; bonus: boolean }> {
    if (!this.doneEarly(g)) return { ok: false, reason: 'not_ready' };
    const quest = this.quest(g);
    if (isDeliver(quest.goal) && !this.takeDelivery(quest.goal)) return { ok: false, reason: 'not_enough' };
    this.markReady(g, this.questState(g), quest, true);
    return this.claim(g, true);
  }

  /** Hazır görevin ödülünü verir ve sıradaki göreve geçer. */
  claimQuest(g: GiverId = 'nine'): Result<{ reward: Reward; quest: QuestDef; bonus: boolean }> {
    if (this.questState(g).status !== 'ready') return { ok: false, reason: 'not_ready' };
    return this.claim(g, false);
  }

  private claim(g: GiverId, early: boolean): Result<{ reward: Reward; quest: QuestDef; bonus: boolean }> {
    const s = this.state;
    const st = this.questState(g);
    const quest = this.quest(g);
    const bonus = !!quest.bonus && !!st.bonusOk;
    const r = addReward(quest.reward, bonus ? quest.bonus!.reward : undefined);
    if (r.xp && hasPerk(s, 'questXp')) r.xp = Math.round(r.xp * PERK_XP);
    s.coins += r.coins ?? 0;
    s.gems += r.gems ?? 0;
    s.wood += r.wood ?? 0;
    if (g === 'nine') s.hearts += 1;
    const daily = g !== 'nine' || this.nineDaily(st);
    const prev = daily ? st.gen : undefined;
    if (g === 'nine' && daily) st.daily = (st.daily ?? 0) + 1;
    else {
      st.index += 1;
      // Eski kayıtta önceden bitmiş hikâye görevleri tekrar gelmez.
      while (g === 'nine' && st.skip?.length && st.index < STORY_QUESTS.length && st.skip.includes(STORY_QUESTS[st.index].id)) st.index += 1;
    }
    st.status = 'new';
    st.cur = undefined;
    st.progress = 0;
    st.base = { ...s.counters };
    // Günlük sınır yalnızca hikâye dışı ricalarda sayılır.
    if (daily) st.done += 1;
    if (daily) st.gen = undefined;
    st.acceptedAt = undefined;
    st.bonusOk = undefined;
    this.ensureGen(g, st, prev);
    this.count('quest');
    this.events.emit('questCompleted', { giver: g, quest, reward: r, hearts: s.hearts, early, bonus });
    addFriendPts(this, g, PTS.quest);
    if (r.xp) this.addXp(r.xp);
    this.changed();
    return { ok: true, reward: r, quest, bonus };
  }

  // --- Sipariş panosu ---

  boardUnlocked(): boolean {
    return this.state.level >= BOARD_UNLOCK_LEVEL || this.state.stats.orders > 0;
  }

  private orderCtx(): OrderCtx {
    const s = this.state;
    const pool = this.requestCrops().map((c) => c.id);
    if (s.coop.level > 0) pool.push('egg');
    if (s.dairy.cows.length > 0) pool.push('milk');
    return { level: s.level, basketCap: basketCapacity(s), pool, goods: this.availableGoods() };
  }

  /**
   * Panonun güncel hali: gün değiştiyse günlük sayım sıfırlanır, süresi dolan acil siparişler gider,
   * zamanı gelen boş yuvalara yeni sipariş asılır. Her karede çağrılabilir.
   */
  board(): BoardState {
    const b = this.state.board;
    const t = now();
    const today = dayKey(t);
    if (b.day !== today) {
      b.day = today;
      b.done = 0;
      b.chest = false;
    }
    if (!this.boardUnlocked()) return b;
    b.slots.forEach((sl, i) => {
      if (sl.order && sl.order.until && t > sl.order.until) {
        sl.order = null;
        sl.readyAt = t + EXPIRED_WAIT_S * 1000;
        this.events.emit('orderExpired', { slot: i });
      }
      if (!sl.order && t >= sl.readyAt) {
        sl.order = genOrder(ORDER_KINDS[i], this.orderCtx(), b.done, rng(b.seq * 2654435761 + i), t);
        b.seq += 1;
      }
    });
    return b;
  }

  /** Siparişteki her kalem: istenen ve elde olan. */
  orderLines(order: OrderState): { id: string; need: number; have: number }[] {
    const s = this.state;
    return Object.entries(order.items).map(([id, need]) => ({ id, need, have: id === 'wood' ? s.wood : s.basket[id] ?? 0 }));
  }

  canDeliverOrder(slot: number): boolean {
    const o = this.board().slots[slot]?.order;
    return !!o && this.orderLines(o).every((l) => l.have >= l.need);
  }

  /** Teslim edilebilecek sipariş sayısı (pano etiketi ve rehber için). */
  readyOrders(): number {
    if (!this.boardUnlocked()) return 0;
    return this.board().slots.filter((_, i) => this.canDeliverOrder(i)).length;
  }

  /** En çok hazır olan siparişin ilk eksiği (rehber oraya götürür); teslim edilebilen varsa ya da sipariş yoksa null. */
  orderGap(): { id: string; need: number; have: number } | null {
    if (!this.boardUnlocked() || this.readyOrders() > 0) return null;
    let best: { id: string; need: number; have: number } | null = null, share = -1;
    for (const { order } of this.board().slots) {
      if (!order) continue;
      const lines = this.orderLines(order);
      const done = lines.reduce((n, l) => n + Math.min(1, l.have / l.need), 0) / lines.length;
      if (done > share) { share = done; best = lines.find((l) => l.have < l.need) ?? null; }
    }
    return best;
  }

  /** Siparişi teslim eder: ürünler alınır, ödül verilir; günün hedefi dolarsa sandık da verilir. */
  deliverOrder(slot: number): Result<{ order: OrderState; chest: Reward | null }> {
    const s = this.state;
    if (!this.boardUnlocked()) return { ok: false, reason: 'locked' };
    const b = this.board();
    const sl = b.slots[slot];
    const order = sl?.order;
    if (!order) return { ok: false, reason: 'empty' };
    if (!this.canDeliverOrder(slot)) return { ok: false, reason: 'not_enough' };
    for (const [id, n] of Object.entries(order.items)) {
      if (id === 'wood') s.wood -= n;
      else {
        s.basket[id] -= n;
        if (s.basket[id] <= 0) delete s.basket[id];
      }
    }
    s.coins += order.coins;
    s.gems += order.gems;
    b.done += 1;
    s.stats.orders += 1;
    this.count('order');
    this.learn('board');
    sl.order = null;
    sl.readyAt = now() + refillSeconds(b.done) * (hasPerk(s, 'board') ? PERK_BOARD : 1) * 1000;
    let chest: Reward | null = null;
    if (b.done >= DAILY_ORDER_GOAL && !b.chest) {
      b.chest = true;
      chest = chestReward(s.level);
      s.coins += chest.coins ?? 0;
      s.gems += chest.gems ?? 0;
    }
    this.events.emit('orderDelivered', { slot, order, chest });
    tryDrop(this, 'order');
    this.addXp(order.xp + (chest?.xp ?? 0));
    this.changed();
    return { ok: true, order, chest };
  }

  /** Siparişi değiştirir: kısa bir bekleme sonra yerine yenisi gelir. */
  discardOrder(slot: number): Result {
    const sl = this.board().slots[slot];
    if (!sl?.order) return { ok: false, reason: 'empty' };
    sl.order = null;
    sl.readyAt = now() + DISCARD_WAIT_S * 1000;
    this.learn('board');
    this.events.emit('orderDiscarded', { slot });
    this.changed();
    return { ok: true };
  }

  /** Bir yeri "öğrenildi" olarak işaretler (yön oku için). */
  learn(place: Place): void {
    if (!this.state.learned.includes(place)) this.state.learned.push(place);
  }

  /** Tüm yerler öğrenildi mi? (kümes ve mandıra, açılana kadar sayılmaz) */
  knowsAllPlaces(): boolean {
    return PLACES.every((p) => this.state.learned.includes(p)
      || (p === 'coop' && !this.coopUnlocked())
      || (p === 'dairy' && !this.dairyUnlocked())
      || (p === 'board' && !this.boardUnlocked())
      || (p === 'heart' && !this.heartUnlocked())
      || (p === 'mill' && !this.factoryUnlocked('mill')));
  }

  /** Admin / test: XP ver (seviye atlarsa gerçek levelUp olayları çıkar). */
  gainXp(amount: number): void {
    this.addXp(amount);
    this.changed();
  }

  /** Admin / test: durum elle değiştirildiyse görevleri ve arayüzü tazele. */
  touch(): void {
    this.changed();
  }

  /** Şu an ekilebilen ekinler (seviye + mevsim). */
  availableCrops() {
    const t = now();
    return CROPS.filter((c) => cropAvailable(this.state, c.id, t));
  }

  /** Görev, sipariş ve şenlikte istenebilecek ekinler (mevsimlik ve uzun süreli olmayanlar). */
  requestCrops() {
    return CROPS.filter((c) => isRequestCrop(c) && c.unlockLevel <= this.state.level);
  }

  addXp(amount: number): void {
    const s = this.state;
    s.xp += amount;
    this.events.emit('xp', { amount });
    while (s.xp >= xpToNext(s.level)) {
      s.xp -= xpToNext(s.level);
      s.level += 1;
      const unlocked = CROPS.filter((c) => c.unlockLevel === s.level && cropAvailable(s, c.id, now())).map((c) => c.id);
      s.gems += 1;
      this.events.emit('levelUp', { level: s.level, unlocked });
      for (const g of GUESTS) {
        if (g.level !== s.level) continue;
        this.questState(g.id); // misafirin görev defteri açılır
        this.events.emit('guestArrived', { guest: g.id });
      }
    }
  }
}
