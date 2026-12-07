/**
 * Atölyeler: hammaddeyi daha değerli ürüne çevirir.
 * - Arka Vadi'de durur; vadiye giden köprü Adanın Kalbi'ne ilk ikramdan sonra açılır.
 * - Her atölye oyuncu seviyesiyle açılır, bir kez altın + odunla kurulur.
 * - Sıralı üretim: tarifler sıraya girer, biri bitince sıradaki başlar. Sıradaki yer sayısı = yuva.
 *   Biten ürün atölyede bekler, "Topla" ile sepete alınır (sepete sığmayan bekler).
 * - Tarifler atölye kurulduktan sonra oyuncu seviyesine göre tek tek açılır.
 * Ürünlerin adı ve satış fiyatı src/data/animals.ts PRODUCTS tablosundadır.
 */

export type FactoryId = 'mill' | 'bakery';

export interface RecipeDef {
  id: string;
  /** Girdi: ürün kimliği → adet (sepetten alınır). */
  inputs: Record<string, number>;
  /** Çıktı ürünü (PRODUCTS kimliği) ve adedi. */
  output: string;
  amount: number;
  seconds: number;
  /** Bu tarifin açıldığı oyuncu seviyesi. */
  level: number;
  xp: number;
}

export interface FactoryDef {
  id: FactoryId;
  name: string;
  /** Kısa açıklama (panelde). */
  blurb: string;
  level: number;
  coins: number;
  wood: number;
  /** Başlangıç yuva sayısı (Atölye kökü artırır). */
  slots: number;
  recipes: RecipeDef[];
}

export const FACTORIES: FactoryDef[] = [
  {
    id: 'mill', name: 'Değirmen', blurb: 'Taneleri öğütür: un ve mısır unu.',
    level: 14, coins: 300, wood: 20, slots: 2,
    recipes: [
      { id: 'flour', inputs: { wheat: 3 }, output: 'flour', amount: 1, seconds: 60, level: 14, xp: 3 },
      { id: 'cornmeal', inputs: { corn: 2 }, output: 'cornmeal', amount: 1, seconds: 120, level: 14, xp: 5 },
    ],
  },
  {
    id: 'bakery', name: 'Fırın', blurb: 'Undan sıcacık ekmekler ve kekler.',
    level: 16, coins: 700, wood: 30, slots: 2,
    recipes: [
      { id: 'bread', inputs: { flour: 2 }, output: 'bread', amount: 1, seconds: 120, level: 16, xp: 6 },
      { id: 'cornbread', inputs: { cornmeal: 2, egg: 1 }, output: 'cornbread', amount: 1, seconds: 180, level: 16, xp: 9 },
      { id: 'carrotcake', inputs: { flour: 2, carrot: 2, egg: 1 }, output: 'carrotcake', amount: 1, seconds: 300, level: 16, xp: 12 },
    ],
  },
];

export const FACTORY_IDS = FACTORIES.map((f) => f.id);
export const FACTORY_BY_ID = Object.fromEntries(FACTORIES.map((f) => [f.id, f])) as Record<FactoryId, FactoryDef>;
export const RECIPE_BY_ID: Record<string, RecipeDef & { factory: FactoryId }> = Object.fromEntries(
  FACTORIES.flatMap((f) => f.recipes.map((r) => [r.id, { ...r, factory: f.id }])),
);

/** Atölyede üretilen bütün ürünler. */
export const GOODS = FACTORIES.flatMap((f) => f.recipes.map((r) => r.output));
