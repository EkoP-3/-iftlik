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
export const COOP_UNLOCK_LEVEL = 8;

/** Dizin = kümes seviyesi - 1. İlk satır kurulum bedelidir. */
export const COOP_LEVELS: CoopLevelDef[] = [
  { minLevel: 8, coins: 60, wood: 8, gems: 0, chickens: 2, eggs: 2, cycleSeconds: 90 },
  { minLevel: 12, coins: 160, wood: 12, gems: 0, chickens: 3, eggs: 3, cycleSeconds: 75 },
  { minLevel: 15, coins: 340, wood: 18, gems: 0, chickens: 4, eggs: 4, cycleSeconds: 60 },
  { minLevel: 18, coins: 650, wood: 26, gems: 2, chickens: 5, eggs: 6, cycleSeconds: 45 },
  { minLevel: 22, coins: 1200, wood: 40, gems: 5, chickens: 6, eggs: 8, cycleSeconds: 30 },
];

export const COOP_MAX_LEVEL = COOP_LEVELS.length;

/** Mandıra: ahır, oyuncu bu seviyeye gelince açılır; içeri girilip inek alınır. */
export const DAIRY_UNLOCK_LEVEL = 14;
/** Her inek bu sürede bir kez sağılmaya hazır olur. */
export const COW_CYCLE_S = 120;
/** Bir sağımda çıkan süt. */
export const MILK_PER_COW = 2;

export interface CowDef {
  name: string;
  /** İnek başına ödenen altın. */
  price: number;
  /** Bu bölme için gereken oyuncu seviyesi. */
  minLevel: number;
  /** Görünüş: gövde ve benek rengi. */
  body: number;
  spots: number;
}

/** Mandıradaki 6 bölme; inekler sırayla alınır, her biri daha pahalı. */
export const COWS: CowDef[] = [
  { name: 'Papatya', price: 120, minLevel: 14, body: 0xffffff, spots: 0x3a2a20 },
  { name: 'Benekli', price: 180, minLevel: 15, body: 0xffffff, spots: 0x8a5a36 },
  { name: 'Karamel', price: 260, minLevel: 17, body: 0xe8b07a, spots: 0xffffff },
  { name: 'Sütlaç', price: 360, minLevel: 19, body: 0xfff4e6, spots: 0xb98a5e },
  { name: 'Pamukçuk', price: 480, minLevel: 21, body: 0xffffff, spots: 0x5a4a6a },
  { name: 'Kakao', price: 640, minLevel: 23, body: 0xb07a4a, spots: 0xffe8d0 },
];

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
  milk: { id: 'milk', name: 'Süt', sellPrice: 16, color: 0xf4fbff },
  // Atölye ürünleri (tarifler src/data/factories.ts içinde)
  flour: { id: 'flour', name: 'Un', sellPrice: 14, color: 0xfff8ec },
  cornmeal: { id: 'cornmeal', name: 'Mısır unu', sellPrice: 42, color: 0xffe07a },
  bread: { id: 'bread', name: 'Ekmek', sellPrice: 44, color: 0xe0a45c },
  cornbread: { id: 'cornbread', name: 'Mısır ekmeği', sellPrice: 140, color: 0xf2c14e },
  carrotcake: { id: 'carrotcake', name: 'Havuçlu kek', sellPrice: 85, color: 0xe88a3a },
  cheese: { id: 'cheese', name: 'Peynir', sellPrice: 70, color: 0xffd45c },
  butter: { id: 'butter', name: 'Tereyağı', sellPrice: 48, color: 0xfff0a0 },
  strawberryjam: { id: 'strawberryjam', name: 'Çilek reçeli', sellPrice: 125, color: 0xe8344f },
  carrotjam: { id: 'carrotjam', name: 'Havuç reçeli', sellPrice: 55, color: 0xff9a3c },
  cookie: { id: 'cookie', name: 'Kurabiye', sellPrice: 120, color: 0xd9a066 },
  strawberrycake: { id: 'strawberrycake', name: 'Çilekli pasta', sellPrice: 240, color: 0xff9ec7 },
};
