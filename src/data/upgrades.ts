export type UpgradeId = 'speed' | 'basket' | 'growth' | 'yield';

/** Güçlendirmenin bir kademesi: açıldığı oyuncu seviyesi ve fiyatı. */
export interface UpgradeTier {
  level: number;
  cost: number;
}

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  icon: string;
  desc: string;
  /** Kademe sayısı (tiers.length). */
  maxLevel: number;
  tiers: UpgradeTier[];
}

const tiers = (levels: number[], costs: number[]): UpgradeTier[] => levels.map((level, i) => ({ level, cost: costs[i] }));

/**
 * Güçlendirmeler kademe kademe açılır: her kademenin bir seviye şartı ve fiyatı var.
 * Böylece dükkânda her birkaç seviyede bir yeni bir şey çıkar ve sepet hep görevlere yetişir.
 */
const DEFS: Omit<UpgradeDef, 'maxLevel'>[] = [
  {
    id: 'speed', name: 'Hızlı Çizmeler', icon: '👢', desc: 'Yürüme hızı %12 artar',
    tiers: tiers([1, 4, 10, 18, 26, 34], [25, 70, 180, 400, 800, 1400]),
  },
  {
    id: 'basket', name: 'Büyük Sepet', icon: '🧺', desc: 'Sepete 6 ürün daha sığar',
    tiers: tiers(
      [1, 2, 5, 8, 11, 13, 16, 19, 23, 27, 32, 38],
      [20, 45, 90, 160, 260, 400, 580, 820, 1100, 1450, 1900, 2500],
    ),
  },
  {
    id: 'growth', name: 'Sihirli Gübre', icon: '✨', desc: 'Ekinler %8 daha çabuk büyür',
    tiers: tiers([5, 7, 12, 17, 24, 30, 39], [50, 110, 250, 480, 850, 1400, 2200]),
  },
  {
    id: 'yield', name: 'Bereketli Toprak', icon: '🌱', desc: 'Her hasatta 1 ürün fazla',
    tiers: tiers([10, 18, 28, 40], [150, 450, 1100, 2400]),
  },
];

export const UPGRADES: UpgradeDef[] = DEFS.map((d) => ({ ...d, maxLevel: d.tiers.length }));

export const UPGRADE_BY_ID = Object.fromEntries(UPGRADES.map((u) => [u.id, u])) as Record<UpgradeId, UpgradeDef>;

/** Bir güçlendirmenin ilk kademesinin açıldığı seviye. */
export const upgradeUnlockLevel = (id: UpgradeId): number => UPGRADE_BY_ID[id].tiers[0].level;

/** Tarla açma fiyatları (ilk 3 tarla bedava açık). */
export const PLOT_UNLOCK_COSTS = [0, 0, 0, 30, 80, 150, 260, 420, 650];
/** Yeni tarlanın çiti için gereken odun. */
export const PLOT_UNLOCK_WOOD = [0, 0, 0, 3, 6, 10, 14, 18, 24];
/** Tarlanın açılabildiği oyuncu seviyesi. */
export const PLOT_UNLOCK_LEVELS = [1, 1, 1, 2, 4, 6, 9, 12, 17];
/** Arka Vadi'deki tarlalar (Adanın Kalbi'nin Kıyı kökü açar, altınla açılmaz). */
export const VALLEY_PLOT_COUNT = 6;
