export type UpgradeId = 'speed' | 'basket' | 'growth' | 'yield';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  icon: string;
  desc: string;
  maxLevel: number;
  baseCost: number;
  costMult: number;
}

export const UPGRADES: UpgradeDef[] = [
  { id: 'speed', name: 'Hızlı Çizmeler', icon: '👢', desc: 'Yürüme hızı +12%', maxLevel: 5, baseCost: 30, costMult: 1.8 },
  { id: 'basket', name: 'Büyük Sepet', icon: '🧺', desc: 'Sepet kapasitesi +6', maxLevel: 6, baseCost: 25, costMult: 1.7 },
  { id: 'growth', name: 'Sihirli Gübre', icon: '✨', desc: 'Büyüme süresi -10%', maxLevel: 5, baseCost: 60, costMult: 2.0 },
  { id: 'yield', name: 'Bereketli Toprak', icon: '🌱', desc: 'Hasatta +1 ürün', maxLevel: 3, baseCost: 120, costMult: 2.5 },
];

export const UPGRADE_BY_ID = Object.fromEntries(UPGRADES.map((u) => [u.id, u])) as Record<UpgradeId, UpgradeDef>;

/** Tarla açma fiyatları (ilk 3 tarla bedava açık). */
export const PLOT_UNLOCK_COSTS = [0, 0, 0, 30, 60, 100, 160, 250, 400];
/** Yeni tarlanın çiti için gereken odun. */
export const PLOT_UNLOCK_WOOD = [0, 0, 0, 3, 5, 8, 10, 14, 18];
/** Arka Vadi'deki tarlalar (Adanın Kalbi'nin Kıyı kökü açar, altınla açılmaz). */
export const VALLEY_PLOT_COUNT = 6;
