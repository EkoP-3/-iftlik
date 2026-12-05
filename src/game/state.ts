import type { UpgradeId } from '../data/upgrades';
import { PLOT_UNLOCK_COSTS } from '../data/upgrades';

export const SAVE_VERSION = 3;
export const TREE_COUNT = 9;

export interface PlotState {
  unlocked: boolean;
  cropId: string | null;
  /** Ekim zamanı (Unix ms). */
  plantedAt: number;
}

export interface TreeState {
  /** Kesildiği an (Unix ms); 0 = ayakta. */
  choppedAt: number;
  /** Ayaktaki ağaca vurulan balta sayısı. */
  hits: number;
}

/**
 * Görev durumu:
 * - new: Nine henüz anlatmadı (konuşunca kabul edilir)
 * - active: hedef sayılıyor
 * - ready: hedef tamam, ödül için Nine'ye dön
 */
export interface QuestState {
  index: number;
  status: 'new' | 'active' | 'ready';
  progress: number;
}

/** Yön okunun öğrettiği yerler; hepsi öğrenilince ok kaybolur. */
export const PLACES = ['house', 'field', 'grove', 'market', 'shop', 'coop'] as const;
export type Place = (typeof PLACES)[number];

/** Tavuk kümesi. level 0 = henüz kurulmadı. */
export interface CoopState {
  level: number;
  /** Şu anki yumurtlama turunun başladığı an (Unix ms). */
  startedAt: number;
  /** Sepete sığmadığı için yuvada bekleyen yumurtalar. */
  waiting: number;
}

export interface GameState {
  version: number;
  coins: number;
  gems: number;
  xp: number;
  level: number;
  wood: number;
  /** Nane Nine ile dostluk (her görevde +1). */
  hearts: number;
  /** Karakterin sırtındaki sepet: ürün id -> adet. */
  basket: Record<string, number>;
  plots: PlotState[];
  trees: TreeState[];
  quest: QuestState;
  coop: CoopState;
  upgrades: Record<UpgradeId, number>;
  stats: { harvested: number; sold: number; earned: number; chopped: number; eggs: number };
  /** Oyuncunun en az bir kez kullandığı yerler. */
  learned: Place[];
  /** Eski rehber adımı (geriye uyum). */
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
    wood: 0,
    hearts: 0,
    basket: {},
    plots: PLOT_UNLOCK_COSTS.map((cost) => ({ unlocked: cost === 0, cropId: null, plantedAt: 0 })),
    trees: Array.from({ length: TREE_COUNT }, () => ({ choppedAt: 0, hits: 0 })),
    quest: { index: 0, status: 'new', progress: 0 },
    coop: { level: 0, startedAt: 0, waiting: 0 },
    upgrades: { speed: 0, basket: 0, growth: 0, yield: 0 },
    stats: { harvested: 0, sold: 0, earned: 0, chopped: 0, eggs: 0 },
    learned: [],
    tutorialStep: 0,
    createdAt: nowMs,
  };
}
