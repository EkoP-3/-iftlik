/**
 * Adanın Kalbi: mantar evin bodrumunda, köklerin arasında atan kalp.
 * - Seviye HEART_LEVEL'da Nine bodrumu gösterir.
 * - İlk ikram ("Uyanış") kalbi uyandırır ve Arka Vadi'ye giden köprüyü onarır.
 * - Sonra 4 kök (damar) beslenir; her kökün basamakları vardır, sırayı oyuncu seçer.
 * - Her basamak bir ikram sepeti ister. Kalemler tek tek bırakılabilir, ilerleme kaydedilir.
 *   'wood' = odun, 'heart' = Nine'nin kalbi (harcanır ama dostluk göstergesi düşmez).
 * - Toplam ikram sayısı kilometre taşlarında ek ödüller verir.
 */
import type { Reward } from './quests';

export const HEART_LEVEL = 13;

export const ROOTS = ['soil', 'herd', 'craft', 'shore'] as const;
export type RootId = (typeof ROOTS)[number];

export interface RootDef {
  id: RootId;
  name: string;
  /** Kökün genel etkisi (panelde). */
  blurb: string;
  /** Her basamağın ikram sepeti ve ne verdiği. Sepeti tanımlı olmayan basamak "yakında". */
  tiers: { items: Record<string, number>; gives: string }[];
}

/** Ekin / hayvan / atölye sürelerinde her basamağın kısalttığı oran. */
export const TIER_SPEEDUP = 0.08;
/** Atölye kökünün bu basamağında her atölyeye +1 yuva. */
export const CRAFT_SLOT_TIER = 2;
/** Kıyı kökünün her basamağında vadide açılan tarla sayısı. */
export const SHORE_PLOTS_PER_TIER = 3;
/** Kökün toplam basamak sayısı (tanımlanmamışlar ileride gelecek). */
export const ROOT_MAX = 5;

export const ROOTS_DEF: Record<RootId, RootDef> = {
  soil: {
    id: 'soil', name: 'Toprak', blurb: 'Ekinler daha çabuk büyür.',
    tiers: [
      { items: { wheat: 10, carrot: 6, heart: 3 }, gives: 'Ekinler %8 daha hızlı büyür' },
      { items: { corn: 6, strawberry: 4, flour: 4, heart: 4 }, gives: 'Ekinler bir %8 daha hızlı büyür' },
    ],
  },
  herd: {
    id: 'herd', name: 'Sürü', blurb: 'Tavuklar ve inekler daha çabuk üretir.',
    tiers: [
      { items: { egg: 6, milk: 4, heart: 3 }, gives: 'Kümes ve inekler %8 daha hızlı' },
      { items: { egg: 10, milk: 8, bread: 2, heart: 4 }, gives: 'Kümes ve inekler bir %8 daha hızlı' },
    ],
  },
  craft: {
    id: 'craft', name: 'Atölye', blurb: 'Atölyeler daha çabuk çalışır.',
    tiers: [
      { items: { flour: 4, corn: 6, heart: 3 }, gives: 'Atölyeler %8 daha hızlı' },
      { items: { bread: 3, cornmeal: 2, wood: 20, heart: 4 }, gives: 'Her atölyeye +1 üretim yuvası, %8 daha hızlı' },
    ],
  },
  shore: {
    id: 'shore', name: 'Kıyı', blurb: 'Ada genişler: vadide yeni tarlalar.',
    tiers: [
      { items: { wheat: 12, egg: 4, wood: 20, heart: 3 }, gives: "Arka Vadi'de 3 yeni tarla" },
      { items: { corn: 6, flour: 4, wood: 30, heart: 4 }, gives: "Arka Vadi'de 3 tarla daha" },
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

/** Toplam ikram kilometre taşları (uyanış dahil). */
export const MILESTONES: { total: number; text: string; reward?: Reward }[] = [
  { total: 1, text: "Köprü onarıldı: Arka Vadi açıldı" },
  { total: 3, text: 'Kalp seninle konuştu', reward: { gems: 3, xp: 20 } },
  { total: 6, text: 'Kalbin ışığı adaya yayıldı', reward: { gems: 5, xp: 40 } },
];
