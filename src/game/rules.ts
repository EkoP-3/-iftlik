import { COOP_LEVELS, COW_CYCLE_S, MILK_PER_COW, PRODUCTS } from '../data/animals';
import { CROP_BY_ID } from '../data/crops';
import { FACTORY_BY_ID, type FactoryId } from '../data/factories';
import { CRAFT_SLOT_TIER, TIER_SPEEDUP } from '../data/heart';
import { UPGRADE_BY_ID, type UpgradeId } from '../data/upgrades';
import type { CoopState, CowState, FactoryState, GameState, PlotState, TreeState } from './state';

/** Bir sonraki seviyeye gereken XP. */
export function xpToNext(level: number): number {
  return 10 + (level - 1) * 15;
}

export function basketCapacity(s: GameState): number {
  return 10 + s.upgrades.basket * 6;
}

export function basketCount(s: GameState): number {
  return Object.values(s.basket).reduce((a, b) => a + b, 0);
}

export function moveSpeed(s: GameState): number {
  return 4.2 * (1 + 0.12 * s.upgrades.speed);
}

export function growthMultiplier(s: GameState): number {
  return (1 - 0.1 * s.upgrades.growth) * (1 - TIER_SPEEDUP * (s.heart?.roots.soil ?? 0));
}

/** Kümes ve ineklerin süre çarpanı (Adanın Kalbi, Sürü kökü). */
export function herdMultiplier(s: GameState): number {
  return 1 - TIER_SPEEDUP * (s.heart?.roots.herd ?? 0);
}

/** Atölyelerin süre çarpanı (Atölye kökü). */
export function craftMultiplier(s: GameState): number {
  return 1 - TIER_SPEEDUP * (s.heart?.roots.craft ?? 0);
}

/** Atölyenin üretim yuvası (sıra uzunluğu). */
export function factorySlots(s: GameState, id: FactoryId): number {
  return FACTORY_BY_ID[id].slots + ((s.heart?.roots.craft ?? 0) >= CRAFT_SLOT_TIER ? 1 : 0);
}

/** Atölyede bitmiş (toplanmayı bekleyen) işler ve sıradaki işin kalan süresi. */
export function factoryStatus(f: FactoryState, nowMs: number): { ready: number; working: boolean; secondsLeft: number; progress: number } {
  const ready = f.queue.filter((j) => j.endsAt <= nowMs).length;
  const cur = f.queue.find((j) => j.endsAt > nowMs);
  if (!cur) return { ready, working: false, secondsLeft: 0, progress: 1 };
  const total = cur.endsAt - cur.startsAt;
  const left = cur.endsAt - nowMs;
  if (nowMs < cur.startsAt) return { ready, working: true, secondsLeft: left / 1000, progress: 0 };
  return { ready, working: true, secondsLeft: left / 1000, progress: total > 0 ? Math.min(1, Math.max(0, 1 - left / total)) : 1 };
}

export function harvestYield(s: GameState, cropId: string): number {
  return CROP_BY_ID[cropId].yield + s.upgrades.yield;
}

export function upgradeCost(id: UpgradeId, currentLevel: number): number {
  const d = UPGRADE_BY_ID[id];
  return Math.round(d.baseCost * Math.pow(d.costMult, currentLevel));
}

export type PlotPhase =
  | { kind: 'locked' }
  | { kind: 'empty' }
  | { kind: 'growing'; cropId: string; progress: number; stage: 0 | 1 | 2; secondsLeft: number }
  | { kind: 'ripe'; cropId: string };

export function plotPhase(s: GameState, plot: PlotState, nowMs: number): PlotPhase {
  if (!plot.unlocked) return { kind: 'locked' };
  if (!plot.cropId) return { kind: 'empty' };
  const crop = CROP_BY_ID[plot.cropId];
  const totalMs = crop.growSeconds * 1000 * growthMultiplier(s);
  const progress = Math.min(1, Math.max(0, (nowMs - plot.plantedAt) / totalMs));
  if (progress >= 1) return { kind: 'ripe', cropId: plot.cropId };
  const stage = (progress < 1 / 3 ? 0 : progress < 2 / 3 ? 1 : 2) as 0 | 1 | 2;
  return { kind: 'growing', cropId: plot.cropId, progress, stage, secondsLeft: (totalMs * (1 - progress)) / 1000 };
}

/** Ağaç kesme: kaç vuruşta devrilir, kaç odun verir, kaç saniyede yeniden biter. */
export const CHOP_HITS = 3;
export const WOOD_PER_TREE = 3;
export const TREE_RESPAWN_S = 60;

export type TreePhase =
  | { kind: 'standing'; hits: number }
  | { kind: 'stump'; progress: number; secondsLeft: number };

export function treePhase(tree: TreeState, nowMs: number): TreePhase {
  if (!tree.choppedAt) return { kind: 'standing', hits: tree.hits };
  const total = TREE_RESPAWN_S * 1000;
  const t = nowMs - tree.choppedAt;
  if (t >= total) return { kind: 'standing', hits: 0 };
  const progress = Math.max(0, t / total);
  return { kind: 'stump', progress, secondsLeft: (total - t) / 1000 };
}

/** Sepetteki bir ürünün (ekin ya da hayvan ürünü) satış fiyatı. */
export function itemPrice(id: string): number {
  return CROP_BY_ID[id]?.sellPrice ?? PRODUCTS[id]?.sellPrice ?? 0;
}

export function itemName(id: string): string {
  return CROP_BY_ID[id]?.name ?? PRODUCTS[id]?.name ?? id;
}

export type CoopPhase =
  | { kind: 'unbuilt' }
  | { kind: 'producing'; eggs: number; progress: number; secondsLeft: number }
  | { kind: 'ready'; eggs: number };

/** Kümesin durumu: tur bitince bir parti yumurta hazır olur, toplanınca yeni tur başlar. */
export function coopPhase(coop: CoopState, nowMs: number, mult = 1): CoopPhase {
  if (coop.level <= 0) return { kind: 'unbuilt' };
  const def = COOP_LEVELS[Math.min(coop.level, COOP_LEVELS.length) - 1];
  if (coop.waiting > 0) return { kind: 'ready', eggs: coop.waiting };
  const total = def.cycleSeconds * 1000 * mult;
  const t = nowMs - coop.startedAt;
  if (t >= total) return { kind: 'ready', eggs: def.eggs };
  const progress = Math.max(0, t / total);
  return { kind: 'producing', eggs: def.eggs, progress, secondsLeft: (total - Math.max(0, t)) / 1000 };
}

export type CowPhase =
  | { kind: 'producing'; progress: number; secondsLeft: number }
  | { kind: 'ready'; milk: number };

/** Bir ineğin durumu: süre dolunca sağılmaya hazır. */
export function cowPhase(cow: CowState, nowMs: number, mult = 1): CowPhase {
  if (cow.waiting > 0) return { kind: 'ready', milk: cow.waiting };
  const total = COW_CYCLE_S * 1000 * mult;
  const t = nowMs - cow.startedAt;
  if (t >= total) return { kind: 'ready', milk: MILK_PER_COW };
  return { kind: 'producing', progress: Math.max(0, t / total), secondsLeft: (total - Math.max(0, t)) / 1000 };
}

/** Yerel takvim günü (günlük görev sayımı için). */
export function dayKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/** Bir sonraki yerel gece yarısına kalan saniye. */
export function secondsToNextDay(ms: number): number {
  const d = new Date(ms);
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
  return Math.max(1, (next - ms) / 1000);
}
