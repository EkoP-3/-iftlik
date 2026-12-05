import type { UpgradeId } from '../data/upgrades';
import { PLOT_UNLOCK_COSTS } from '../data/upgrades';

export const SAVE_VERSION = 4;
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
 * Bir görev verenin (Nine ya da misafir) durumu:
 * - new: görev henüz anlatılmadı (konuşunca kabul edilir; zaten yapılmışsa ödül direkt verilir)
 * - active: hedef sayılıyor
 * - ready: hedef tamam, ödül için görev verene dön
 */
export interface QuestState {
  /** Bu kişiden tamamlanan görev sayısı (sıradaki görevin sırası). */
  index: number;
  status: 'new' | 'active' | 'ready';
  progress: number;
  /** Bir önceki görev bitince sayaçların değeri (sayaç görevleri buradan sayılır). */
  base: Record<string, number>;
  /** Günlük sayımın günü (yerel tarih) ve o gün tamamlanan görev sayısı. */
  day: string;
  done: number;
  /** Hikâye dışı görevin tarifi (şablon, adet, ürün). */
  gen?: { tpl: number; count: number; item?: string };
  /** Misafirle tanışıldı mı (selam sözleri bir kez söylenir). */
  met?: boolean;
}

export const newQuestState = (base: Record<string, number> = {}): QuestState => ({
  index: 0, status: 'new', progress: 0, base: { ...base }, day: '', done: 0,
});

export interface CowState {
  /** Bu ineğin şu anki sağım turunun başladığı an. */
  startedAt: number;
  /** Sepete sığmadığı için bekleyen süt. */
  waiting: number;
}

/** Yön okunun öğrettiği yerler; hepsi öğrenilince ok kaybolur. */
export const PLACES = ['house', 'field', 'grove', 'market', 'shop', 'coop', 'dairy'] as const;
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
  /** Nane Nine'nin görevleri. */
  quest: QuestState;
  /** Gelen misafirlerin görevleri (misafir kimliği → durum). */
  guests: Record<string, QuestState>;
  /** Görevler için birikimli sayaçlar: plant, plant:wheat, earn, chop, unlock, upgrade. */
  counters: Record<string, number>;
  coop: CoopState;
  dairy: { cows: CowState[] };
  upgrades: Record<UpgradeId, number>;
  stats: { harvested: number; sold: number; earned: number; chopped: number; eggs: number; milk: number };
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
    quest: newQuestState(),
    guests: {},
    counters: {},
    coop: { level: 0, startedAt: 0, waiting: 0 },
    dairy: { cows: [] },
    upgrades: { speed: 0, basket: 0, growth: 0, yield: 0 },
    stats: { harvested: 0, sold: 0, earned: 0, chopped: 0, eggs: 0, milk: 0 },
    learned: [],
    tutorialStep: 0,
    createdAt: nowMs,
  };
}
