/**
 * Ödül dengesi: görevler, ricalar ve siparişler aynı ölçüyle ödüllendirilir.
 * Ölçü, istenenlerin pazardaki satış değeridir (value).
 *
 *  - Sipariş:        altın = değer × (1,4 hızlı / 1,6 büyük / 1,8 karışık; acil ×1,4) + 5
 *  - Nine / misafir: altın = değer × 1,8 + 10 + seviye   (günde sınırlı; Nine ayrıca +1 kalp verir)
 *  - XP:             görevde en az 4, değerin ~%22'si; siparişte değerin ~%18'i
 *  - Emek görevleri (ekim, kesim, sipariş, iyilik) değere çevrilir; "pazarda N kazan" N'nin %40'ı kadar altın verir.
 *  - Elmas: bilmece, iyilik, zincirin son adımı, süreli bonus; değeri 120'yi aşan rica.
 */
import { PRODUCTS } from './animals';
import { CROP_BY_ID } from './crops';
import type { Goal, Reward } from './quests';

/** Odunun ödüldeki birim değeri. */
export const WOOD_VALUE = 4;

/** Bir ürünün ödüldeki birim değeri (satış fiyatı; odun sabit). */
export const itemValue = (id: string): number =>
  id === 'wood' ? WOOD_VALUE : CROP_BY_ID[id]?.sellPrice ?? PRODUCTS[id]?.sellPrice ?? 1;

/** Ürün listesinin toplam değeri. */
export const valueOf = (items: Record<string, number>): number =>
  Object.entries(items).reduce((a, [id, n]) => a + n * itemValue(id), 0);

export const QUEST_MULT = 1.8;
export const ORDER_MULT = { quick: 1.4, big: 1.6, mix: 1.8 } as const;
export const URGENT_MULT = 1.4;
/** Bu değerin üstündeki ricalar 1 elmas da verir. */
export const GEM_VALUE = 120;

/** Hedefin değer karşılığı (ödül ölçüsü). earn için null: ayrı kural. */
export function goalValue(goal: Goal, level: number): number | null {
  switch (goal.type) {
    case 'deliver': return goal.count * itemValue(goal.crop);
    case 'deliverWood': return goal.count * WOOD_VALUE;
    case 'plant': return goal.count * (4 + Math.floor(level / 2));
    case 'chop': return goal.count * 9;
    case 'orders': return goal.count * (25 + 5 * level);
    case 'visit': return 30 + 3 * level;
    case 'craft': return goal.count * itemValue(goal.item ?? 'flour');
    case 'earn': return null;
    default: return 40 + 10 * level;
  }
}

/**
 * Nine'nin ve misafirlerin günlük ricalarının ödülü.
 * special: bilmece / iyilik / zincirin son adımı gibi elmaslı ricalar.
 */
export function questReward(goal: Goal, level: number, special = false): Reward {
  if (goal.type === 'earn') {
    return { coins: Math.round(goal.count * 0.4), xp: Math.max(4, Math.round(goal.count * 0.06)), ...(special ? { gems: 1 } : {}) };
  }
  const value = goalValue(goal, level)!;
  const gems = special || value > GEM_VALUE ? 1 : 0;
  return {
    coins: Math.round(value * QUEST_MULT + 10 + level),
    xp: Math.max(4, Math.round(value * 0.22)),
    ...(gems ? { gems } : {}),
  };
}

/** Süreli bonus: ödülün ~%40'ı kadar altın ve 1 elmas. */
export const bonusReward = (r: Reward): Reward => ({ coins: Math.max(10, Math.round((r.coins ?? 0) * 0.4)), gems: 1 });

/** Sipariş panosu ödülü. */
export function orderReward(items: Record<string, number>, kind: keyof typeof ORDER_MULT, urgent: boolean): { coins: number; xp: number } {
  const value = valueOf(items);
  const mult = ORDER_MULT[kind] * (urgent ? URGENT_MULT : 1);
  return { coins: Math.round(value * mult) + 5, xp: Math.max(2, Math.round(value * 0.18)) };
}
