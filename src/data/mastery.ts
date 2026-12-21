/**
 * Ustalık: her ekin ve hayvan ürünü toplandıkça 3 yıldıza kadar ustalaşılır; her yıldız kalıcı bonus ve elmas verir.
 * Rozetler: uzun vadeli başarılar (otomatik verilir, elmas ödüllü).
 */
import { CROP_BY_ID, CROPS } from './crops';

export const MASTERY_GEMS = [1, 3, 5];

/** Ustalığı sayılan ürünler: ekinler + yumurta + süt. */
export const MASTERY_ITEMS: string[] = [...CROPS.map((c) => c.id), 'egg', 'milk'];

/** Bir ürünün yıldız eşikleri (toplanan adet). Uzun süreli ve mevsimlik ekinlerde eşikler düşüktür. */
export function masteryGoals(id: string): number[] {
  const c = CROP_BY_ID[id];
  if (c) return c.long || c.season ? [24, 90, 300] : [60, 240, 800];
  if (id === 'egg') return [40, 160, 500];
  return [30, 120, 400];
}

/** Yıldızların bonus açıklamaları (arayüz için). */
export function masteryPerks(id: string): string[] {
  const crop = !!CROP_BY_ID[id];
  return crop
    ? ['Satış fiyatı +%10', 'Her hasatta +1 ürün', 'Büyüme süresi -%15']
    : ['Satış fiyatı +%10', 'Satış fiyatı +%10 daha', id === 'egg' ? 'Kümes %10 hızlı' : 'İnekler %10 hızlı'];
}

export interface BadgeStats {
  harvested: number; earned: number; chopped: number; eggs: number; milk: number; orders: number; crafted: number;
  offerings: number; guests: number; sets: number; stars: number; logins: number; weeks: number; festivals: number; level: number; friends: number; hearts: number;
}

export interface BadgeDef {
  id: string;
  name: string;
  desc: string;
  stat: keyof BadgeStats;
  goal: number;
  gems: number;
  icon: string;
}

const b = (id: string, name: string, desc: string, stat: keyof BadgeStats, goal: number, gems: number, icon: string): BadgeDef =>
  ({ id, name, desc, stat, goal, gems, icon });

export const BADGES: BadgeDef[] = [
  b('h1', 'Çırak Çiftçi', '100 ürün hasat et', 'harvested', 100, 1, 'wheat'),
  b('h2', 'Usta Çiftçi', '1.000 ürün hasat et', 'harvested', 1000, 3, 'wheat'),
  b('h3', 'Toprak Ana', '5.000 ürün hasat et', 'harvested', 5000, 8, 'wheat'),
  b('e1', 'Kumbara', 'Pazardan 1.000 altın kazan', 'earned', 1000, 1, 'coin'),
  b('e2', 'Tüccar', 'Pazardan 10.000 altın kazan', 'earned', 10000, 3, 'coin'),
  b('e3', 'Altın Çiftlik', 'Pazardan 100.000 altın kazan', 'earned', 100000, 8, 'coin'),
  b('c1', 'Baltacı', '25 ağaç kes', 'chopped', 25, 1, 'axe'),
  b('c2', 'Oduncu', '150 ağaç kes', 'chopped', 150, 3, 'axe'),
  b('c3', 'Koru Bekçisi', '500 ağaç kes', 'chopped', 500, 6, 'axe'),
  b('g1', 'Yumurta Sepeti', '50 yumurta topla', 'eggs', 50, 1, 'egg'),
  b('g2', 'Kümes Ustası', '500 yumurta topla', 'eggs', 500, 4, 'egg'),
  b('m1', 'Süt Kovası', '50 süt sağ', 'milk', 50, 1, 'milk'),
  b('m2', 'Mandıracı', '500 süt sağ', 'milk', 500, 4, 'milk'),
  b('o1', 'Güvenilir Komşu', '10 sipariş teslim et', 'orders', 10, 1, 'board'),
  b('o2', 'Köyün Gözdesi', '50 sipariş teslim et', 'orders', 50, 3, 'board'),
  b('o3', 'Adanın Bakkalı', '200 sipariş teslim et', 'orders', 200, 6, 'board'),
  b('f1', 'Hamarat', 'Atölyede 10 ürün yap', 'crafted', 10, 1, 'mill'),
  b('f2', 'Usta Fırıncı', 'Atölyede 100 ürün yap', 'crafted', 100, 4, 'bakery'),
  b('k1', 'Kalbin Dostu', 'Adanın Kalbi\'ne 3 ikram', 'offerings', 3, 2, 'heart'),
  b('k2', 'Kalbin Bekçisi', 'Adanın Kalbi\'ne 6 ikram', 'offerings', 6, 5, 'heart'),
  b('n1', 'Misafirperver', '3 misafirle tanış', 'guests', 3, 2, 'talk'),
  b('n2', 'Adanın Dostu', '6 misafirle tanış', 'guests', 6, 5, 'talk'),
  b('a1', 'Koleksiyoncu', 'Bir albüm setini tamamla', 'sets', 1, 2, 'star'),
  b('a2', 'Müze Müdürü', '5 albüm setini tamamla', 'sets', 5, 5, 'star'),
  b('a3', 'Tam Albüm', 'Bütün albüm setlerini tamamla', 'sets', 9, 15, 'star'),
  b('s1', 'Ustalaşan', '5 ustalık yıldızı topla', 'stars', 5, 2, 'star'),
  b('s2', 'Ustalar Ustası', '20 ustalık yıldızı topla', 'stars', 20, 6, 'star'),
  b('l1', 'Sadık Çiftçi', '7 gün giriş ödülü al', 'logins', 7, 2, 'gift'),
  b('l2', 'Adanın Yerlisi', '30 gün giriş ödülü al', 'logins', 30, 6, 'gift'),
  b('w1', 'Şenlikçi', 'Bir Hasat Şenliği\'nin bütün sandıklarını aç', 'weeks', 1, 2, 'chest'),
  b('w2', 'Şenlik Ruhu', '5 Hasat Şenliği\'ni tamamla', 'weeks', 5, 6, 'chest'),
  b('v1', 'Festival Konuğu', 'Bir festivale katıl', 'festivals', 1, 2, 'gift'),
  b('v2', 'Dört Mevsim', '4 festivale katıl', 'festivals', 4, 6, 'gift'),
  b('v3', 'Seviye 10', 'Seviye 10\'a ulaş', 'level', 10, 2, 'star'),
  b('v4', 'Seviye 20', 'Seviye 20\'ye ulaş', 'level', 20, 5, 'star'),
  b('v5', 'Seviye 30', 'Seviye 30\'a ulaş', 'level', 30, 8, 'star'),
  b('v6', 'Seviye 40', 'Seviye 40\'a ulaş', 'level', 40, 12, 'star'),
  b('d1', 'Sıcak Selam', 'Misafirlerle toplam 5 kalp kazan', 'hearts', 5, 2, 'heart'),
  b('d2', 'Can Dostu', 'Bir misafirle 5 kalbe ulaş', 'friends', 1, 4, 'heart'),
  b('d3', 'Adanın Gönlü', 'Bütün misafirlerle can dostu ol', 'friends', 6, 12, 'heart'),
];
