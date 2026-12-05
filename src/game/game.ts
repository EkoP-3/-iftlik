import { Emitter } from '../core/events';
import { now } from '../core/time';
import { COOP_LEVELS, COOP_MAX_LEVEL, COOP_UNLOCK_LEVEL } from '../data/animals';
import { CROP_BY_ID, CROPS } from '../data/crops';
import { questAt, type Goal, type QuestDef, type Reward } from '../data/quests';
import { PLOT_UNLOCK_COSTS, PLOT_UNLOCK_WOOD, UPGRADE_BY_ID, type UpgradeId } from '../data/upgrades';
import {
  basketCapacity, basketCount, CHOP_HITS, coopPhase, harvestYield, itemPrice, plotPhase, treePhase, upgradeCost, WOOD_PER_TREE,
  xpToNext,
} from './rules';
import { createNewState, PLACES, type GameState, type Place } from './state';

export const SPEED_UP_GEMS = 1;

export type FailReason =
  | 'no_coins' | 'no_gems' | 'no_wood' | 'basket_full' | 'locked' | 'not_ready' | 'busy' | 'max_level' | 'empty' | 'not_enough';

export type Result<T = object> = ({ ok: true } & T) | { ok: false; reason: FailReason };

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
  questAccepted: { quest: QuestDef };
  questProgress: { quest: QuestDef; progress: number; count: number };
  questReady: { quest: QuestDef };
  questCompleted: { quest: QuestDef; reward: Reward; hearts: number };
  coopUpgraded: { level: number };
  eggsCollected: { amount: number; left: number };
}

/** Oyunun tüm kuralları. Three.js'ten bağımsızdır; birim testleri bunu doğrudan kullanır. */
export class Game {
  readonly events = new Emitter<GameEvents>();

  constructor(public state: GameState = createNewState(now())) {}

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
    this.learn('field');
    this.events.emit('planted', { plot: plotIndex, cropId });
    this.bumpQuest('plant', 1, cropId);
    this.events.emit('changed', undefined);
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
    this.bumpQuest('harvest', amount, phase.cropId);
    this.addXp(CROP_BY_ID[phase.cropId].xp);
    this.events.emit('changed', undefined);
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
    this.events.emit('changed', undefined);
    return { ok: true };
  }

  /** Sepetteki her şeyi pazarda satar. */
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
    this.learn('market');
    this.events.emit('sold', { amount, coins });
    this.bumpQuest('earn', coins);
    this.events.emit('changed', undefined);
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
    this.learn('shop');
    this.events.emit('upgraded', { id, level: lvl + 1 });
    this.bumpQuest('upgrade', 1);
    this.events.emit('changed', undefined);
    return { ok: true, level: lvl + 1 };
  }

  /** Sıradaki kilitli tarlanın fiyatı (yalnızca sırayla açılır). */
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
    this.events.emit('plotUnlocked', { plot: plotIndex });
    this.bumpQuest('unlock', 1);
    this.events.emit('changed', undefined);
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
      this.events.emit('changed', undefined);
      return { ok: true, hits: tree.hits, felled: false, wood: 0 };
    }
    tree.hits = 0;
    tree.choppedAt = t;
    s.wood += WOOD_PER_TREE;
    s.stats.chopped += 1;
    this.learn('grove');
    this.events.emit('chopped', { tree: treeIndex, hits: CHOP_HITS });
    this.events.emit('treeFelled', { tree: treeIndex, wood: WOOD_PER_TREE });
    this.bumpQuest('chop', 1);
    this.addXp(1);
    this.events.emit('changed', undefined);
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
    if (built) this.bumpQuest('build', 1);
    this.addXp(built ? 6 : 4 + c.level * 2);
    this.events.emit('changed', undefined);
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
    this.bumpQuest('collect', amount);
    this.addXp(Math.max(1, Math.round(amount / 2)));
    this.events.emit('changed', undefined);
    return { ok: true, amount, left: c.waiting };
  }

  // --- Görevler (Nane Nine) ---

  quest(): QuestDef {
    return questAt(this.state.quest.index, this.state.level);
  }

  /** Görev seviye istiyorsa ve oyuncu henüz yetişmediyse true. */
  questLocked(): boolean {
    return (this.quest().minLevel ?? 0) > this.state.level;
  }

  /** Görevin ilerlemesi. Teslim görevlerinde sepet / odun stoğundan hesaplanır. */
  questProgress(): { progress: number; count: number } {
    const q = this.quest();
    const g = q.goal;
    const st = this.state.quest;
    if (st.status === 'ready') return { progress: g.count, count: g.count };
    if (st.status === 'new') return { progress: 0, count: g.count };
    if (g.type === 'deliver') return { progress: Math.min(g.count, this.state.basket[g.crop] ?? 0), count: g.count };
    if (g.type === 'deliverWood') return { progress: Math.min(g.count, this.state.wood), count: g.count };
    if (g.type === 'build') return { progress: Math.min(g.count, this.state.coop.level), count: g.count };
    return { progress: st.progress, count: g.count };
  }

  acceptQuest(): Result {
    const st = this.state.quest;
    if (st.status !== 'new') return { ok: false, reason: 'busy' };
    if (this.questLocked()) return { ok: false, reason: 'locked' };
    st.status = 'active';
    st.progress = 0;
    this.events.emit('questAccepted', { quest: this.quest() });
    // Kümes zaten kuruluysa "kur" görevi hemen tamamdır.
    const g = this.quest().goal;
    if (g.type === 'build' && this.state.coop.level >= g.count) {
      st.progress = g.count;
      st.status = 'ready';
      this.events.emit('questReady', { quest: this.quest() });
    }
    this.events.emit('changed', undefined);
    return { ok: true };
  }

  /** Teslim görevinde ürünü / odunu Nine'ye verir; görev ödüle hazır olur. */
  deliverQuest(): Result {
    const s = this.state;
    const st = s.quest;
    const g = this.quest().goal;
    if (st.status !== 'active' || (g.type !== 'deliver' && g.type !== 'deliverWood')) return { ok: false, reason: 'not_ready' };
    if (g.type === 'deliver') {
      const have = s.basket[g.crop] ?? 0;
      if (have < g.count) return { ok: false, reason: 'not_enough' };
      s.basket[g.crop] = have - g.count;
      if (s.basket[g.crop] === 0) delete s.basket[g.crop];
    } else {
      if (s.wood < g.count) return { ok: false, reason: 'not_enough' };
      s.wood -= g.count;
    }
    st.progress = g.count;
    st.status = 'ready';
    this.events.emit('questReady', { quest: this.quest() });
    this.events.emit('changed', undefined);
    return { ok: true };
  }

  /** Hazır görevin ödülünü verir ve sıradaki göreve geçer. */
  claimQuest(): Result<{ reward: Reward }> {
    const s = this.state;
    const st = s.quest;
    if (st.status !== 'ready') return { ok: false, reason: 'not_ready' };
    const quest = this.quest();
    const r = quest.reward;
    s.coins += r.coins ?? 0;
    s.gems += r.gems ?? 0;
    s.wood += r.wood ?? 0;
    s.hearts += 1;
    st.index += 1;
    st.status = 'new';
    st.progress = 0;
    this.events.emit('questCompleted', { quest, reward: r, hearts: s.hearts });
    if (r.xp) this.addXp(r.xp);
    this.events.emit('changed', undefined);
    return { ok: true, reward: r };
  }

  private bumpQuest(type: Goal['type'], amount: number, crop?: string): void {
    const st = this.state.quest;
    if (st.status !== 'active') return;
    const q = this.quest();
    const g = q.goal;
    if (g.type !== type) return;
    if ('crop' in g && g.crop && g.crop !== crop) return;
    st.progress = Math.min(g.count, st.progress + amount);
    this.events.emit('questProgress', { quest: q, progress: st.progress, count: g.count });
    if (st.progress >= g.count) {
      st.status = 'ready';
      this.events.emit('questReady', { quest: q });
    }
  }

  /** Bir yeri "öğrenildi" olarak işaretler (yön oku için). */
  learn(place: Place): void {
    if (!this.state.learned.includes(place)) this.state.learned.push(place);
  }

  /** Tüm yerler öğrenildi mi? */
  knowsAllPlaces(): boolean {
    // Kümes, açılana kadar öğrenilecek yerlerden sayılmaz.
    return PLACES.every((p) => this.state.learned.includes(p) || (p === 'coop' && !this.coopUnlocked()));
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
    }
  }
}
