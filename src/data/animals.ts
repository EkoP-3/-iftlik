/**
 * Hayvan bölümleri. İlki tavuk kümesi: oyuncu seviyesi yetince kurulur,
 * tavuklar düzenli aralıklarla yumurtlar. Kümes 5 seviyeye kadar geliştirilir;
 * her seviyede tavuk sayısı ve yumurta artar, bekleme süresi kısalır. 5. seviye en pahalısı ve son seviyedir.
 */

export interface CoopLevelDef {
  /** Bu seviyeye çıkmak için gereken oyuncu seviyesi. */
  minLevel: number;
  coins: number;
  wood: number;
  gems: number;
  /** Kümesteki tavuk sayısı (görsel). */
  chickens: number;
  /** Her turda verilen yumurta. */
  eggs: number;
  /** Bir tur kaç saniye sürer. */
  cycleSeconds: number;
}

/** Kümesin açıldığı oyuncu seviyesi. */
export const COOP_UNLOCK_LEVEL = 3;

/** Dizin = kümes seviyesi - 1. İlk satır kurulum bedelidir. */
export const COOP_LEVELS: CoopLevelDef[] = [
  { minLevel: 3, coins: 60, wood: 8, gems: 0, chickens: 2, eggs: 2, cycleSeconds: 90 },
  { minLevel: 4, coins: 160, wood: 12, gems: 0, chickens: 3, eggs: 3, cycleSeconds: 75 },
  { minLevel: 5, coins: 340, wood: 18, gems: 0, chickens: 4, eggs: 4, cycleSeconds: 60 },
  { minLevel: 6, coins: 650, wood: 26, gems: 2, chickens: 5, eggs: 6, cycleSeconds: 45 },
  { minLevel: 7, coins: 1200, wood: 40, gems: 5, chickens: 6, eggs: 8, cycleSeconds: 30 },
];

export const COOP_MAX_LEVEL = COOP_LEVELS.length;

/** Hayvan ürünleri (sepete girer, pazarda satılır). */
export interface ProductDef {
  id: string;
  name: string;
  sellPrice: number;
  /** Sepette ve uçarken görünen renk. */
  color: number;
}

export const PRODUCTS: Record<string, ProductDef> = {
  egg: { id: 'egg', name: 'Yumurta', sellPrice: 7, color: 0xfff1dc },
};
