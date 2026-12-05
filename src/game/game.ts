import { Emitter } from '../core/events';
import { now } from '../core/time';
import {
  COOP_LEVELS, COOP_MAX_LEVEL, COOP_UNLOCK_LEVEL, COWS, DAIRY_UNLOCK_LEVEL,
} from '../data/animals';
import { CROP_BY_ID, CROPS } from '../data/crops';
import { GUEST_BY_ID, GUESTS } from '../data/guests';
import {
  genQuest, GUEST_DAILY, isDeliver, NINE_DAILY, NINE_TEMPLATES, questAt, STORY_QUESTS,
  type Goal, type QuestCtx, type QuestDef, type Reward,
} from '../data/quests';
import { PLOT_UNLOCK_COSTS, PLOT_UNLOCK_WOOD, UPGRADE_BY_ID, UPGRADES, type UpgradeId } from '../data/upgrades';
import {
  basketCapacity, basketCount, CHOP_HITS, coopPhase, cowPhase, dayKey, harvestYield, itemPrice, plotPhase, treePhase,
  upgradeCost, WOOD_PER_TREE, xpToNext,
} from './rules';
import { createNewState, newQuestState, PLACES, type GameState, type Place, type QuestState } from './state';

export const SPEED_UP_GEMS = 1;

export type FailReason =
  | 'no_coins' | 'no_gems' | 'no_wood' | 'basket_full' | 'locked' | 'not_ready' | 'busy' | 'max_level' | 'empty' | 'not_enough';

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
  harvested: { plot: number; cropId: string; amount: number };
  sold: { amount: number; coins: number };
  upgraded: { id: UpgradeId; level: number };
  plotUnlocked: { plot: number };
  xp: { amount: number };
  levelUp: { level: number; unlocked: string[] };
  chopped: { tree: number; hits: number };
  treeFelled: { tree: number; wood: number };
  questAccepted: { giver: GiverId; quest: QuestDef };
  questReady: { giver: GiverId; quest: QuestDef };
  questCompleted: { giver: GiverId; quest: QuestDef; reward: Reward; hearts: number; early: boolean };
  guestArrived: { guest: string };
  coopUpgraded: { level: number };
  eggsCollected: { amount: number; left: number };
  cowBought: { index: number };
  milkCollected: { cow: number; amount: number; left: number };
}

/** Sayaç hedeflerinin sayaç anahtarı (teslim / durum hedeflerinde null). */
export function goalKey(g: Goal): string | null {
  switch (g.type) {
    case 'plant': return g.crop ? `plant:${g.crop}` : 'plant';
    case 'earn': case 'chop': case 'unlock': case 'upgrade': return g.type;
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
      if (isDeliver(q.goal)) continue;
      if (this.goalProgress(g) >= q.goal.count) {
        st.status = 'ready';
        st.progress = q.goal.count;
        this.events.emit('questReady', { giver: g, quest: q });
      }
    }
  }

  private changed(): void {
    this.refreshQuests();
    this.events.emit('changed', undefined);
  }

  // --- Tarla ---

  plant(plotIndex: number, cropId: string): Result {
    const s = this.state;
    const plot = s.plots[plotIndex];
    const crop = CROP_BY_ID[cropId];
    if (!plot || !crop) return { ok: false, reason: 'empty' };
    if (!plot.unlocked || crop.unlockLevel > s.level) return { ok: false, reason: 'locked' };
    if (plot.cropId) return { ok: false, reason: 'busy' };
    if (s.coins < crop.seedCost) return { ok: false, reason: 'no_coins' };
    s.coins -= crop.seedCost;
    plot.cropId = cropId;
    plot.plantedAt = now();
    this.count('plant');
    this.count(`plant:${cropId}`);
    this.learn('field');
    this.events.emit('planted', { plot: plotIndex, cropId });
    this.changed();
    return { ok: true };
  }

  harvest(plotIndex: number): Result<{ cropId: string; amount: number }> {
    const s = this.state;
    const plot = s.plots[plotIndex];
    if (!plot) return { ok: false, reason: 'empty' };
    const phase = plotPhase(s, plot, now());
    if (phase.kind !== 'ripe') return { ok: false, reason: 'not_ready' };
    const amount = harvestYield(s, phase.cropId);
    if (basketCount(s) + amount > basketCapacity(s)) return { ok: false, reason: 'basket_full' };
    s.basket[phase.cropId] = (s.basket[phase.cropId] ?? 0) + amount;
    plot.cropId = null;
    plot.plantedAt = 0;
    s.stats.harvested += amount;
    this.events.emit('harvested', { plot: plotIndex, cropId: phase.cropId, amount });
    this.addXp(CROP_BY_ID[phase.cropId].xp);
    this.changed();
    return { ok: true, cropId: phase.cropId, amount };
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
    const s = this.state;
    let amount = 0;
    let coins = 0;
    for (const [id, qty] of Object.entries(s.basket)) {
      const price = itemPrice(id);
      if (!price || qty <= 0) continue;
      amount += qty;
      coins += qty * price;
    }
    if (amount === 0) return { ok: false, reason: 'empty' };
    s.basket = {};
    s.coins += coins;
    s.stats.sold += amount;
    s.stats.earned += coins;
    this.count('earn', coins);
    this.learn('market');
    this.events.emit('sold', { amount, coins });
    this.changed();
    return { ok: true, amount, coins };
  }

  buyUpgrade(id: UpgradeId): Result<{ level: number }> {
    const s = this.state;
    const lvl = s.upgrades[id];
    if (lvl >= UPGRADE_BY_ID[id].maxLevel) return { ok: false, reason: 'max_level' };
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
    return this.state.plots.findIndex((p) => !p.unlocked);
  }

  unlockPlot(plotIndex: number): Result {
    const s = this.state;
    const plot = s.plots[plotIndex];
    if (!plot || plot.unlocked) return { ok: false, reason: 'empty' };
    if (plotIndex !== this.nextLockedPlot()) return { ok: false, reason: 'locked' };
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
    const ph = treePhase(tree, t);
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
    s.wood += WOOD_PER_TREE;
    s.stats.chopped += 1;
    this.count('chop');
    this.learn('grove');
    this.events.emit('chopped', { tree: treeIndex, hits: CHOP_HITS });
    this.events.emit('treeFelled', { tree: treeIndex, wood: WOOD_PER_TREE });
    this.addXp(1);
    this.changed();
    return { ok: true, hits: CHOP_HITS, felled: true, wood: WOOD_PER_TREE };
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
    this.addXp(built ? 6 : 4 + c.level * 2);
    this.changed();
    return { ok: true, level: c.level };
  }

  /** Hazır yumurtaları sepete alır. Sepete sığmayanlar yuvada bekler. */
  collectEggs(): Result<{ amount: number; left: number }> {
    const s = this.state;
    const c = s.coop;
    const ph = coopPhase(c, now());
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
    this.learn('coop');
    this.events.emit('eggsCollected', { amount, left: c.waiting });
    this.addXp(Math.max(1, Math.round(amount / 2)));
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
    this.addXp(5 + i * 2);
    this.changed();
    return { ok: true, index: i };
  }

  /** Bir ineği sağar: süt sepete girer, sığmayan süt bekler. */
  collectMilk(cowIndex: number): Result<{ amount: number; left: number }> {
    const s = this.state;
    const cow = s.dairy.cows[cowIndex];
    if (!cow) return { ok: false, reason: 'empty' };
    const ph = cowPhase(cow, now());
    if (ph.kind !== 'ready') return { ok: false, reason: 'not_ready' };
    const free = basketCapacity(s) - basketCount(s);
    if (free <= 0) return { ok: false, reason: 'basket_full' };
    const amount = Math.min(free, ph.milk);
    if (cow.waiting === 0) cow.startedAt = now();
    cow.waiting = ph.milk - amount;
    s.basket.milk = (s.basket.milk ?? 0) + amount;
    s.stats.milk += amount;
    this.learn('dairy');
    this.events.emit('milkCollected', { cow: cowIndex, amount, left: cow.waiting });
    this.addXp(1);
    this.changed();
    return { ok: true, amount, left: cow.waiting };
  }

  // --- Görevler: Nane Nine + misafirler ---

  /** Görev verenler: Nine ve gelmiş misafirler. */
  givers(): GiverId[] {
    return ['nine', ...this.arrivedGuests()];
  }

  arrivedGuests(): string[] {
    return GUESTS.filter((g) => g.level <= this.state.level).map((g) => g.id);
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
      crops: this.availableCrops().map((c) => c.id),
      upgradesLeft: UPGRADES.reduce((a, u) => a + (u.maxLevel - s.upgrades[u.id]), 0),
      plotsLocked: s.plots.filter((p) => !p.unlocked).length,
    };
  }

  private templatesOf(g: GiverId) {
    return g === 'nine' ? NINE_TEMPLATES : GUEST_BY_ID[g].templates;
  }

  /** Hikâye dışı görev gerekiyorsa tarifini üretir ve kaydeder (görev sonradan değişmesin). */
  private ensureGen(g: GiverId, st: QuestState, avoid = -1): void {
    const story = g === 'nine' && st.index < STORY_QUESTS.length;
    if (story || st.gen) return;
    const n = g === 'nine' ? st.index - STORY_QUESTS.length + 1 : st.index + 1;
    st.gen = genQuest(this.templatesOf(g), n, this.questCtx(), rng(hash(g) + st.index * 7919), avoid);
  }

  quest(g: GiverId = 'nine'): QuestDef {
    const st = this.questState(g);
    this.ensureGen(g, st);
    if (g === 'nine') return questAt(st.index, st.gen);
    return questAt(st.index, st.gen, this.templatesOf(g), `${g}-`);
  }

  /** Görev seviye istiyorsa ve oyuncu henüz yetişmediyse true. */
  questLocked(g: GiverId = 'nine'): boolean {
    return (this.quest(g).minLevel ?? 0) > this.state.level;
  }

  /** Bugünkü görev hakkı doldu mu (yeni görev yarın)? */
  resting(g: GiverId = 'nine'): boolean {
    const st = this.questState(g);
    return st.status === 'new' && st.done >= this.dailyLimit(g);
  }

  giverStatus(g: GiverId = 'nine'): GiverStatus {
    const st = this.questState(g);
    if (st.status !== 'new') return st.status;
    if (this.resting(g)) return 'resting';
    if (this.questLocked(g)) return 'locked';
    return 'new';
  }

  /** Hedefin şu anki durumu (görev kabul edilmemiş olsa da). */
  goalProgress(g: GiverId = 'nine'): number {
    const s = this.state;
    const st = this.questState(g);
    const goal = this.quest(g).goal;
    let v: number;
    switch (goal.type) {
      case 'deliver': v = s.basket[goal.crop] ?? 0; break;
      case 'deliverWood': v = s.wood; break;
      case 'build': v = s.coop.level; break;
      case 'cows': v = s.dairy.cows.length; break;
      default: {
        const k = goalKey(goal)!;
        v = (s.counters[k] ?? 0) - (st.base[k] ?? 0);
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
    st.progress = 0;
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
    st.progress = goal.count;
    st.status = 'ready';
    this.events.emit('questReady', { giver: g, quest: this.quest(g) });
    this.events.emit('changed', undefined);
    return { ok: true };
  }

  private takeDelivery(goal: Goal): boolean {
    const s = this.state;
    if (goal.type === 'deliver') {
      const have = s.basket[goal.crop] ?? 0;
      if (have < goal.count) return false;
      s.basket[goal.crop] = have - goal.count;
      if (s.basket[goal.crop] === 0) delete s.basket[goal.crop];
    } else if (goal.type === 'deliverWood') {
      if (s.wood < goal.count) return false;
      s.wood -= goal.count;
    }
    return true;
  }

  /** Erkenden yapılmış görev: anlatmaya gerek yok, (teslim varsa alıp) ödülü direkt verir. */
  completeEarly(g: GiverId = 'nine'): Result<{ reward: Reward; quest: QuestDef }> {
    if (!this.doneEarly(g)) return { ok: false, reason: 'not_ready' };
    const quest = this.quest(g);
    if (isDeliver(quest.goal) && !this.takeDelivery(quest.goal)) return { ok: false, reason: 'not_enough' };
    const st = this.questState(g);
    st.status = 'ready';
    return this.claim(g, true);
  }

  /** Hazır görevin ödülünü verir ve sıradaki göreve geçer. */
  claimQuest(g: GiverId = 'nine'): Result<{ reward: Reward; quest: QuestDef }> {
    if (this.questState(g).status !== 'ready') return { ok: false, reason: 'not_ready' };
    return this.claim(g, false);
  }

  private claim(g: GiverId, early: boolean): Result<{ reward: Reward; quest: QuestDef }> {
    const s = this.state;
    const st = this.questState(g);
    const quest = this.quest(g);
    const r = quest.reward;
    s.coins += r.coins ?? 0;
    s.gems += r.gems ?? 0;
    s.wood += r.wood ?? 0;
    if (g === 'nine') s.hearts += 1;
    const prevTpl = st.gen?.tpl ?? -1;
    st.index += 1;
    st.status = 'new';
    st.progress = 0;
    st.base = { ...s.counters };
    st.done += 1;
    st.gen = undefined;
    this.ensureGen(g, st, prevTpl);
    this.events.emit('questCompleted', { giver: g, quest, reward: r, hearts: s.hearts, early });
    if (r.xp) this.addXp(r.xp);
    this.changed();
    return { ok: true, reward: r, quest };
  }

  /** Bir yeri "öğrenildi" olarak işaretler (yön oku için). */
  learn(place: Place): void {
    if (!this.state.learned.includes(place)) this.state.learned.push(place);
  }

  /** Tüm yerler öğrenildi mi? (kümes ve mandıra, açılana kadar sayılmaz) */
  knowsAllPlaces(): boolean {
    return PLACES.every((p) => this.state.learned.includes(p)
      || (p === 'coop' && !this.coopUnlocked())
      || (p === 'dairy' && !this.dairyUnlocked()));
  }

  availableCrops() {
    return CROPS.filter((c) => c.unlockLevel <= this.state.level);
  }

  private addXp(amount: number): void {
    const s = this.state;
    s.xp += amount;
    this.events.emit('xp', { amount });
    while (s.xp >= xpToNext(s.level)) {
      s.xp -= xpToNext(s.level);
      s.level += 1;
      const unlocked = CROPS.filter((c) => c.unlockLevel === s.level).map((c) => c.id);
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
