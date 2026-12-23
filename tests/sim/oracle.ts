/**
 * Bağımsız hakem: verilen bir istek (rica, sipariş, ikram) oyuncunun **şu anki** durumuyla yapılabilir mi?
 * Oyunun kendi süzgeçlerini kullanmaz; kuralları baştan sayar ki süzgeçteki bir hata burada yakalansın.
 */
import { COWS } from '../../src/data/animals';
import { FACTORIES, FACTORY_BY_ID, recipeFor } from '../../src/data/factories';
import { basketItems, ROOTS } from '../../src/data/heart';
import type { OrderState } from '../../src/data/orders';
import type { QuestDef } from '../../src/data/quests';
import { PLOT_UNLOCK_COSTS, PLOT_UNLOCK_LEVELS, UPGRADES } from '../../src/data/upgrades';
import type { Game } from '../../src/game/game';
import { basketCapacity, cropAvailable } from '../../src/game/rules';
import { CROP_BY_ID } from '../../src/data/crops';
import { now } from '../../src/core/time';

/** Ürün elde edilemiyorsa nedeni, ediliyorsa null. */
export function whyNotItem(g: Game, id: string, depth = 0): string | null {
  const s = g.state;
  if (id === 'wood' || id === 'heart') return null;
  if (CROP_BY_ID[id]) return cropAvailable(s, id, now()) ? null : `${id}: tohumu yok`;
  if (id === 'egg') return s.coop.level > 0 ? null : 'yumurta: kümes yok';
  if (id === 'milk') return s.dairy.cows.length > 0 ? null : 'süt: inek yok';
  const r = recipeFor(id);
  if (!r || depth > 4) return `${id}: tarifi yok`;
  if (!s.factories[r.factory].built) return `${id}: ${FACTORY_BY_ID[r.factory].name} kurulmadı`;
  if (r.level > s.level) return `${id}: tarif seviye ${r.level}`;
  if (Object.values(r.inputs).reduce((a, n) => a + n, 0) > basketCapacity(s)) return `${id}: girdiler sepete sığmaz`;
  for (const k of Object.keys(r.inputs)) {
    const w = whyNotItem(g, k, depth + 1);
    if (w) return `${id} ← ${w}`;
  }
  return null;
}

/** Rica şu an yapılabilir mi? Yapılamıyorsa nedeni. */
export function whyNotQuest(g: Game, q: QuestDef): string | null {
  const s = g.state;
  const goal = q.goal;
  const cap = basketCapacity(s);
  switch (goal.type) {
    case 'deliver': {
      const opts = [{ crop: goal.crop, count: goal.count }, ...(goal.alt ? [goal.alt] : [])];
      const why = opts.map((o) => (o.count > cap ? `${o.count} ${o.crop} sepete (${cap}) sığmaz` : whyNotItem(g, o.crop)));
      // Seçmeli ricada iki seçenek de gerçek olmalı: "ya da" boş laf olmasın.
      return why.find((w) => w) ?? null;
    }
    case 'plant': return goal.crop && !cropAvailable(s, goal.crop, now()) ? `${goal.crop} ekilemiyor` : null;
    case 'unlock': {
      if (goal.total && s.plots.filter((p) => p.unlocked).length >= goal.total) return null;
      const i = s.plots.findIndex((p, k) => k < PLOT_UNLOCK_COSTS.length && !p.unlocked);
      return i < 0 ? 'açılacak tarla kalmadı' : s.level < PLOT_UNLOCK_LEVELS[i] ? `tarla seviye ${PLOT_UNLOCK_LEVELS[i]} istiyor` : null;
    }
    case 'upgrade': {
      if (goal.total && Object.values(s.upgrades).reduce((a, n) => a + n, 0) >= goal.total) return null;
      const left = UPGRADES.reduce((a, u) => a + u.tiers.slice(s.upgrades[u.id]).filter((t) => t.level <= s.level).length, 0);
      return left >= goal.count ? null : `alınabilecek güçlendirme ${left}, istenen ${goal.count}`;
    }
    case 'orders': return g.boardUnlocked() ? null : 'pano kapalı';
    case 'build': return g.coopUnlocked() ? null : 'kümes kapalı';
    case 'cows': return s.dairy.cows.length >= goal.count || (g.dairyUnlocked() && s.level >= (COWS[goal.count - 1]?.minLevel ?? 99)) ? null : 'inek alınamıyor';
    case 'visit': return goal.who === 'nine' || g.arrivedGuests().includes(goal.who) ? null : `${goal.who} adada değil`;
    case 'offer': {
      if (!g.heartUnlocked()) return 'Kalp kapalı';
      const open = g.openBaskets();
      if (!open.length) return 'açık ikram sepeti yok';
      const ok = open.some((b) => Object.keys(basketItems(b.key)!).every((k) => !whyNotItem(g, k)));
      return ok ? null : 'hiçbir ikram sepeti doldurulamıyor';
    }
    case 'workshop': return s.factories[goal.id].built || g.factoryUnlocked(goal.id) ? null : `${goal.id} kurulamıyor`;
    case 'craft': return goal.item ? whyNotItem(g, goal.item) : FACTORIES.some((f) => s.factories[f.id].built) ? null : 'atölye yok';
    default: return null;
  }
}

/** Sipariş şu an yapılabilir mi (ve sepete sığar mı)? */
export function whyNotOrder(g: Game, o: OrderState): string | null {
  const need = Object.entries(o.items).reduce((a, [id, n]) => a + (id === 'wood' ? 0 : n), 0);
  if (need > basketCapacity(g.state)) return `sipariş ${need} ürün istiyor, sepet ${basketCapacity(g.state)}`;
  for (const id of Object.keys(o.items)) {
    const w = whyNotItem(g, id);
    if (w) return w;
  }
  return null;
}

/** Açılmış (seviyesi gelmiş) ikram sepetlerinden şu an doldurulamayanlar. */
export function impossibleOffers(g: Game): string[] {
  if (!g.heartUnlocked()) return [];
  return g.openBaskets().flatMap((b) => {
    const why = Object.keys(basketItems(b.key)!).map((k) => whyNotItem(g, k)).filter(Boolean);
    return why.length ? [`${b.key}: ${why.join(', ')}`] : [];
  });
}

export const allRoots = ROOTS;
