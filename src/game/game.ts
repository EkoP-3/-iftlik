import { Emitter } from '../core/events';
import { now } from '../core/time';
import { CROP_BY_ID, CROPS } from '../data/crops';
import { PLOT_UNLOCK_COSTS, UPGRADE_BY_ID, type UpgradeId } from '../data/upgrades';
import {
  basketCapacity, basketCount, harvestYield, plotPhase, upgradeCost, xpToNext,
} from './rules';
import { createNewState, type GameState } from './state';

export const SPEED_UP_GEMS = 1;

export type FailReason = 'no_coins' | 'no_gems' | 'basket_full' | 'locked' | 'not_ready' | 'busy' | 'max_level' | 'empty';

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
    this.events.emit('planted', { plot: plotIndex, cropId });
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
      const crop = CROP_BY_ID[id];
      if (!crop || qty <= 0) continue;
      amount += qty;
      coins += qty * crop.sellPrice;
    }
    if (amount === 0) return { ok: false, reason: 'empty' };
    s.basket = {};
    s.coins += coins;
    s.stats.sold += amount;
    s.stats.earned += coins;
    this.events.emit('sold', { amount, coins });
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
    this.events.emit('upgraded', { id, level: lvl + 1 });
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
    if (s.coins < cost) return { ok: false, reason: 'no_coins' };
    s.coins -= cost;
    plot.unlocked = true;
    this.events.emit('plotUnlocked', { plot: plotIndex });
    this.events.emit('changed', undefined);
    return { ok: true };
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
