/**
 * Atölyeler: hammaddeyi daha değerli ürüne çevirir.
 * - Arka Vadi'de durur; vadiye giden köprü Adanın Kalbi'ne ilk ikramdan sonra açılır.
 * - Her atölye oyuncu seviyesiyle açılır, bir kez altın + odunla kurulur.
 * - Sıralı üretim: tarifler sıraya girer, biri bitince sıradaki başlar. Sıradaki yer sayısı = yuva.
 *   Biten ürün atölyede bekler, "Topla" ile sepete alınır (sepete sığmayan bekler).
 * - Tarifler atölye kurulduktan sonra oyuncu seviyesine göre tek tek açılır.
 * - Üretim XP vermez (XP yalnızca işlerden gelir: rica, sipariş, hikâye...).
 * - Girdi başka bir atölyenin ürünü olabilir (kurabiyeye tereyağı, pastaya çilek reçeli).
 * Ürünlerin adı ve satış fiyatı src/data/animals.ts PRODUCTS tablosundadır.
 */

export type FactoryId = 'mill' | 'bakery' | 'creamery' | 'jam';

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
    level: 21, coins: 300, wood: 20, slots: 2,
    recipes: [
      { id: 'flour', inputs: { wheat: 3 }, output: 'flour', amount: 1, seconds: 60, level: 21 },
      { id: 'cornmeal', inputs: { corn: 2 }, output: 'cornmeal', amount: 1, seconds: 120, level: 22 },
    ],
  },
  {
    id: 'bakery', name: 'Fırın', blurb: 'Undan sıcacık ekmekler ve kekler; ustalaştıkça kurabiye ve pasta.',
    level: 24, coins: 700, wood: 30, slots: 2,
    recipes: [
      { id: 'bread', inputs: { flour: 2 }, output: 'bread', amount: 1, seconds: 120, level: 24 },
      { id: 'cornbread', inputs: { cornmeal: 2, egg: 1 }, output: 'cornbread', amount: 1, seconds: 180, level: 25 },
      { id: 'carrotcake', inputs: { flour: 2, carrot: 2, egg: 1 }, output: 'carrotcake', amount: 1, seconds: 300, level: 27 },
      // Pastane tarifleri: Peynirhane'nin tereyağı ve Reçelhane'nin reçeli de gerekir.
      { id: 'cookie', inputs: { flour: 2, butter: 1, egg: 1 }, output: 'cookie', amount: 1, seconds: 240, level: 33 },
      { id: 'strawberrycake', inputs: { flour: 2, strawberryjam: 1, milk: 1 }, output: 'strawberrycake', amount: 1, seconds: 360, level: 37 },
    ],
  },
  {
    id: 'creamery', name: 'Peynirhane', blurb: 'Taze sütü mayalar, çalkalar: tekerlek peynir ve tereyağı.',
    level: 27, coins: 1400, wood: 45, slots: 2,
    recipes: [
      { id: 'cheese', inputs: { milk: 3 }, output: 'cheese', amount: 1, seconds: 150, level: 27 },
      { id: 'butter', inputs: { milk: 2 }, output: 'butter', amount: 1, seconds: 120, level: 29 },
    ],
  },
  {
    id: 'jam', name: 'Reçelhane', blurb: 'Bakır kazanda meyveyi şekerle kaynatır: kavanoz kavanoz reçel.',
    level: 31, coins: 2200, wood: 60, slots: 2,
    recipes: [
      { id: 'strawberryjam', inputs: { strawberry: 4 }, output: 'strawberryjam', amount: 1, seconds: 240, level: 31 },
      { id: 'carrotjam', inputs: { carrot: 5 }, output: 'carrotjam', amount: 1, seconds: 200, level: 35 },
    ],
  },
];

export const FACTORY_IDS = FACTORIES.map((f) => f.id);
export const FACTORY_BY_ID = Object.fromEntries(FACTORIES.map((f) => [f.id, f])) as Record<FactoryId, FactoryDef>;
export const RECIPE_BY_ID: Record<string, RecipeDef & { factory: FactoryId }> = Object.fromEntries(
  FACTORIES.flatMap((f) => f.recipes.map((r) => [r.id, { ...r, factory: f.id }])),
);

/** Bu ürünü yapan tarif (atölye ürünü değilse undefined). */
export const recipeFor = (output: string): (RecipeDef & { factory: FactoryId }) | undefined =>
  Object.values(RECIPE_BY_ID).find((r) => r.output === output);

/** Atölyede üretilen bütün ürünler. */
export const GOODS = FACTORIES.flatMap((f) => f.recipes.map((r) => r.output));
