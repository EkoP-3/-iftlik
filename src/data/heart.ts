/**
 * Adanın Kalbi: mantar evin bodrumunda, köklerin arasında atan kalp.
 * - Seviye HEART_LEVEL'da Nine bodrumu gösterir.
 * - İlk ikram ("Uyanış") kalbi uyandırır ve Arka Vadi'ye giden köprüyü onarır.
 * - Sonra 4 kök (damar) beslenir; her kökün ROOT_MAX basamağı vardır, sırayı oyuncu seçer.
 *   Her basamak oyuncu seviyesiyle açılır (ROOT_TIER_LEVELS; bütün köklerde aynı).
 * - Her basamak bir ikram sepeti ister. Kalemler tek tek bırakılabilir, ilerleme kaydedilir.
 *   'wood' = odun, 'heart' = Nine'nin kalbi (harcanır ama dostluk göstergesi düşmez).
 * - Toplam ikram sayısı kilometre taşlarında ek ödüller verir.
 * - Sepetler yalnızca basamağın açıldığı seviyede üretilebilen ürünleri ister
 *   (1. basamak: un yok; 2. basamak: ekmek yok).
 */
import type { Reward } from './quests';

export const HEART_LEVEL = 20;

export const ROOTS = ['soil', 'herd', 'craft', 'shore'] as const;
export type RootId = (typeof ROOTS)[number];

export interface RootDef {
  id: RootId;
  name: string;
  /** Kökün genel etkisi (panelde). */
  blurb: string;
  /** Her basamağın (1..ROOT_MAX) ikram sepeti ve ne verdiği. */
  tiers: { items: Record<string, number>; gives: string }[];
}

/** Ekin / hayvan / atölye sürelerinde her basamağın kısalttığı oran. */
export const TIER_SPEEDUP = 0.08;
/** Kökün toplam basamak sayısı. */
export const ROOT_MAX = 5;
/** k. basamağın açıldığı oyuncu seviyesi: ROOT_TIER_LEVELS[k - 1] (bütün köklerde aynı). */
export const ROOT_TIER_LEVELS = [20, 23, 28, 32, 36];
/** Basamağın açıldığı seviye (tanımsız basamak hiç açılmaz). */
export const rootTierLevel = (tier: number): number => ROOT_TIER_LEVELS[tier - 1] ?? Infinity;

/** Atölye kökünün bu basamaklarının her biri, her atölyeye +1 yuva verir. */
export const CRAFT_SLOT_TIERS = [2, 4];
/** Kıyı kökünün ilk SHORE_PLOT_TIERS basamağının her biri vadide SHORE_PLOTS_PER_TIER tarla açar. */
export const SHORE_PLOTS_PER_TIER = 3;
export const SHORE_PLOT_TIERS = 2;
/** Kıyı 3: Ambar, sepete ek yer. */
export const SHORE_BASKET_TIER = 3;
export const SHORE_BASKET_BONUS = 10;
/** Kıyı 4: pazarda satış fiyatlarına ek oran. */
export const SHORE_PRICE_TIER = 4;
export const SHORE_PRICE_BONUS = 0.05;
/** Kıyı 5: Koru, ağaçlar iki kat hızlı yeniden biter ve ağaç başına +1 odun verir. */
export const SHORE_GROVE_TIER = 5;
export const SHORE_GROVE_SPEED = 2;
export const SHORE_GROVE_WOOD = 1;

export const ROOTS_DEF: Record<RootId, RootDef> = {
  soil: {
    id: 'soil', name: 'Toprak', blurb: 'Ekinler daha çabuk büyür; her basamak %8 daha.',
    tiers: [
      { items: { wheat: 10, carrot: 6, heart: 3 }, gives: 'Ekinler %8 daha hızlı büyür' },
      { items: { corn: 6, strawberry: 4, flour: 4, heart: 4 }, gives: 'Ekinler bir %8 daha hızlı büyür' },
      { items: { corn: 10, strawberry: 8, sunflower: 6, heart: 5 }, gives: 'Ekinler bir %8 daha hızlı büyür' },
      { items: { strawberry: 10, sunflower: 10, lavender: 8, heart: 6 }, gives: 'Ekinler bir %8 daha hızlı büyür' },
      { items: { corn: 12, sunflower: 12, lavender: 12, heart: 7 }, gives: 'Ekinler bir %8 daha hızlı büyür (toplam %40)' },
    ],
  },
  herd: {
    id: 'herd', name: 'Sürü', blurb: 'Tavuklar ve inekler daha çabuk üretir; her basamak %8 daha.',
    tiers: [
      { items: { egg: 6, milk: 4, heart: 3 }, gives: 'Kümes ve inekler %8 daha hızlı' },
      { items: { egg: 10, milk: 8, cornmeal: 2, heart: 4 }, gives: 'Kümes ve inekler bir %8 daha hızlı' },
      { items: { egg: 12, milk: 10, cornbread: 2, heart: 5 }, gives: 'Kümes ve inekler bir %8 daha hızlı' },
      { items: { egg: 14, milk: 12, carrotcake: 3, heart: 6 }, gives: 'Kümes ve inekler bir %8 daha hızlı' },
      { items: { egg: 16, milk: 14, cornbread: 3, carrotcake: 3, heart: 7 }, gives: 'Kümes ve inekler bir %8 daha hızlı (toplam %40)' },
    ],
  },
  craft: {
    id: 'craft', name: 'Atölye', blurb: 'Atölyeler daha çabuk çalışır, sıraları uzar.',
    tiers: [
      { items: { corn: 8, egg: 4, wood: 15, heart: 3 }, gives: 'Atölyeler %8 daha hızlı' },
      { items: { flour: 4, cornmeal: 2, wood: 20, heart: 4 }, gives: 'Her atölyeye +1 üretim yuvası, %8 daha hızlı' },
      { items: { flour: 8, cornmeal: 4, bread: 4, wood: 25, heart: 5 }, gives: 'Atölyeler bir %8 daha hızlı' },
      { items: { bread: 6, cornbread: 4, carrotcake: 4, wood: 40, heart: 6 }, gives: 'Her atölyeye bir yuva daha, %8 daha hızlı' },
      { items: { bread: 6, cornbread: 5, carrotcake: 5, lavender: 6, wood: 40, heart: 7 }, gives: 'Atölyeler bir %8 daha hızlı (toplam %40)' },
    ],
  },
  shore: {
    id: 'shore', name: 'Kıyı', blurb: 'Ada genişler: vadide tarlalar, büyük ambar, bereketli pazar ve koru.',
    tiers: [
      { items: { wheat: 12, egg: 4, wood: 20, heart: 3 }, gives: "Arka Vadi'de 3 yeni tarla" },
      { items: { corn: 6, flour: 4, wood: 30, heart: 4 }, gives: "Arka Vadi'de 3 tarla daha" },
      { items: { wheat: 16, carrot: 10, flour: 6, wood: 35, heart: 5 }, gives: `Ambar: sepet +${SHORE_BASKET_BONUS}` },
      { items: { strawberry: 10, sunflower: 6, milk: 10, bread: 4, wood: 40, heart: 6 }, gives: 'Pazarda her şey %5 daha değerli' },
      { items: { sunflower: 8, lavender: 8, egg: 12, cornbread: 3, wood: 50, heart: 7 }, gives: 'Ağaçlar iki kat hızlı biter, ağaç başına +1 odun' },
    ],
  },
};

/** İlk ikram: kalbi uyandırır, köprüyü onarır. */
export const AWAKEN_ITEMS: Record<string, number> = { wheat: 6, carrot: 3, egg: 2, heart: 2 };

/** Sepet anahtarı: 'awaken' ya da '<kök>:<basamak>' (basamak 1'den). */
export type BasketKey = string;
export const basketKey = (root: RootId, tier: number): BasketKey => `${root}:${tier}`;

/** Bir sepetin istedikleri (tanımsızsa null). */
export function basketItems(key: BasketKey): Record<string, number> | null {
  if (key === 'awaken') return AWAKEN_ITEMS;
  const [root, t] = key.split(':');
  const def = ROOTS_DEF[root as RootId];
  return def?.tiers[Number(t) - 1]?.items ?? null;
}

/** Toplam ikram kilometre taşları (uyanış dahil; en sonuncusu bütün basamaklar: 1 + 4 × ROOT_MAX). */
export const MILESTONES: { total: number; text: string; reward?: Reward }[] = [
  { total: 1, text: "Köprü onarıldı: Arka Vadi açıldı" },
  { total: 3, text: 'Kalp seninle konuştu', reward: { gems: 3, coins: 100 } },
  { total: 6, text: 'Kalbin ışığı adaya yayıldı', reward: { gems: 5, coins: 250 } },
  { total: 10, text: 'Kökler adanın derinine indi', reward: { gems: 8, coins: 500 } },
  { total: 15, text: 'Ada, Kalbin ritmiyle şarkı söylüyor', reward: { gems: 12, coins: 900 } },
  { total: 21, text: 'Adanın Kalbi tam çiçek açtı!', reward: { gems: 20, coins: 1500 } },
];
