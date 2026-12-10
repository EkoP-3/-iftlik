/**
 * Giyilen hediyeler: iyilik görevlerinde götürülen örgü hediyeler alan kişinin üstünde kalır
 * (konuşma portresinde ve 3B figürde). Kayıtta `worn[kişi]` listesi olarak tutulur.
 */
export type Wearable = 'scarf' | 'beanie' | 'mittens' | 'booties';

export const WEARABLE_IDS: Wearable[] = ['scarf', 'beanie', 'mittens', 'booties'];

/** Hediye adı → giyilen eşya. Listede olmayan hediyeler (mektup, kurabiye...) giyilmez. */
export const WEARABLES: Record<string, Wearable> = {
  'örgü atkı': 'scarf',
  'yün bere': 'beanie',
  'minik eldiven': 'mittens',
  'örgü patik': 'booties',
};

/** Örgü renkleri: ana renk ve şerit rengi. */
export const WEAR_COLORS: Record<Wearable, [number, number]> = {
  scarf: [0xff6b6b, 0xffffff],
  beanie: [0x7fb6ff, 0xffffff],
  mittens: [0xffb03a, 0xfff1d6],
  booties: [0xb58cff, 0xffffff],
};

/** Hediye takılınca alan kişinin söylediği satır. */
export const WEAR_LINES: Record<Wearable, string> = {
  scarf: 'Taktım bile! Boynum sıcacık oldu. Nasıl, yakıştı mı?',
  beanie: 'Taktım bile! Kulaklarım artık üşümez. Nasıl olmuş?',
  mittens: 'Taktım bile! Patilerim sıcacık. Bak, tam oldu!',
  booties: 'Giydim bile! Ayaklarım bulutta yürüyor gibi. Yakıştı mı?',
};

export const wearableOf = (gift: string | undefined): Wearable | null => (gift ? WEARABLES[gift] ?? null : null);
