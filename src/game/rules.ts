import { CROP_BY_ID } from '../data/crops';
import { UPGRADE_BY_ID, type UpgradeId } from '../data/upgrades';
import type { GameState, PlotState, TreeState } from './state';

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
  return 1 - 0.1 * s.upgrades.growth;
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
