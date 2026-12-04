import type { UpgradeId } from '../data/upgrades';
import { PLOT_UNLOCK_COSTS } from '../data/upgrades';

export const SAVE_VERSION = 1;

export interface PlotState {
  unlocked: boolean;
  cropId: string | null;
  /** Ekim zamanı (Unix ms). */
  plantedAt: number;
}

export interface GameState {
  version: number;
  coins: number;
  gems: number;
  xp: number;
  level: number;
  /** Karakterin sırtındaki sepet: ürün id -> adet. */
  basket: Record<string, number>;
  plots: PlotState[];
  upgrades: Record<UpgradeId, number>;
  stats: { harvested: number; sold: number; earned: number };
  tutorialStep: number;
  createdAt: number;
}

export function createNewState(nowMs: number): GameState {
  return {
    version: SAVE_VERSION,
    coins: 20,
    gems: 5,
    xp: 0,
    level: 1,
    basket: {},
    plots: PLOT_UNLOCK_COSTS.map((cost) => ({ unlocked: cost === 0, cropId: null, plantedAt: 0 })),
    upgrades: { speed: 0, basket: 0, growth: 0, yield: 0 },
    stats: { harvested: 0, sold: 0, earned: 0 },
    tutorialStep: 0,
    createdAt: nowMs,
  };
}
