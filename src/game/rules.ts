import { COOP_LEVELS, COW_CYCLE_S, MILK_PER_COW, PRODUCTS } from '../data/animals';
import { hasPerk, PERK_CRAFT, PERK_WOOD } from '../data/friends';
import { SET_BONUS_FACTOR, SET_BY_ID, type SetBonus } from '../data/collections';
import { CROP_BY_ID } from '../data/crops';
import { masteryGoals } from '../data/mastery';
import { festivalDay, seasonOfMonth, SEASONS, type SeasonId } from '../data/seasons';
import { FACTORY_BY_ID, type FactoryId } from '../data/factories';
import {
  CRAFT_SLOT_TIERS, SHORE_BASKET_BONUS, SHORE_BASKET_TIER, SHORE_GROVE_SPEED, SHORE_GROVE_TIER, SHORE_GROVE_WOOD,
  SHORE_PRICE_BONUS, SHORE_PRICE_TIER, TIER_SPEEDUP,
} from '../data/heart';
import { UPGRADE_BY_ID, type UpgradeId } from '../data/upgrades';
import type { CoopState, CowState, FactoryState, GameState, PlotState, TreeState } from './state';

/**
 * Bir sonraki seviyeye gereken XP: (seviye + 5)² / 2.
 * Bir iş (rica, sipariş) seviye + 5 XP verdiği için her seviye yaklaşık (seviye + 5) / 2 iş ister:
 * 1. seviyede 3 iş, 10. seviyede 7-8 iş, 30. seviyede 17-18 iş. Üretim (hasat, yumurta, süt, atölye) XP vermez.
 */
export function xpToNext(level: number): number {
  return Math.round(((level + 5) * (level + 5)) / 2);
}

/** Sepet kapasitesi: 10 + her Büyük Sepet kademesinde 6. */
export const BASKET_BASE = 10;
export const BASKET_PER_TIER = 6;
export function basketCapacity(s: GameState): number {
  return BASKET_BASE + s.upgrades.basket * BASKET_PER_TIER + heartBasketBonus(s);
}

export function basketCount(s: GameState): number {
  return Object.values(s.basket).reduce((a, b) => a + b, 0);
}

export function moveSpeed(s: GameState): number {
  return 4.2 * (1 + 0.12 * s.upgrades.speed);
}

// --- Ustalık ve albüm bonusları ---

/** Ürünün ustalık yıldızı (0-3), toplanan adetten. */
export function masteryStars(s: GameState, id: string): number {
  const n = s.counters?.[`got:${id}`] ?? 0;
  return masteryGoals(id).filter((g) => n >= g).length;
}

/** Tamamlanmış albüm setlerinin verdiği bonus açık mı? */
export function hasSetBonus(s: GameState, bonus: SetBonus): boolean {
  return !!bonus && (s.album?.done ?? []).some((id) => SET_BY_ID[id]?.bonus === bonus);
}
const setK = (s: GameState, bonus: SetBonus) => (hasSetBonus(s, bonus) ? 1 - SET_BONUS_FACTOR : 1);

/** Sihirli Gübre'nin her kademesinin kısalttığı büyüme süresi. */
export const GROWTH_PER_TIER = 0.08;

export function growthMultiplier(s: GameState, cropId?: string): number {
  const mastery = cropId && masteryStars(s, cropId) >= 3 ? 0.85 : 1;
  return (1 - GROWTH_PER_TIER * s.upgrades.growth) * (1 - TIER_SPEEDUP * (s.heart?.roots.soil ?? 0)) * setK(s, 'growth') * mastery;
}

/** Kümes ve ineklerin süre çarpanı (Adanın Kalbi Sürü kökü, albüm, yumurta / süt ustalığı). */
export function herdMultiplier(s: GameState, kind?: 'egg' | 'milk'): number {
  const mastery = kind && masteryStars(s, kind) >= 3 ? 0.9 : 1;
  return (1 - TIER_SPEEDUP * (s.heart?.roots.herd ?? 0)) * setK(s, 'herd') * mastery;
}

/** Atölyelerin süre çarpanı (Atölye kökü, albüm). */
export function craftMultiplier(s: GameState): number {
  return (1 - TIER_SPEEDUP * (s.heart?.roots.craft ?? 0)) * setK(s, 'craft') * (hasPerk(s, 'craft') ? PERK_CRAFT : 1);
}

// --- Adanın Kalbi: Atölye ve Kıyı köklerinin basamak etkileri ---

const rootTier = (s: GameState, id: 'craft' | 'shore') => s.heart?.roots[id] ?? 0;

/** Atölye kökünün her atölyeye eklediği yuva (2. ve 4. basamak). */
export function heartCraftSlots(s: GameState): number {
  return CRAFT_SLOT_TIERS.filter((t) => rootTier(s, 'craft') >= t).length;
}

/** Kıyı 3 (Ambar): sepete ek yer. */
export function heartBasketBonus(s: GameState): number {
  return rootTier(s, 'shore') >= SHORE_BASKET_TIER ? SHORE_BASKET_BONUS : 0;
}

/** Kıyı 4: pazarda satış fiyatına eklenen oran. */
export function heartPriceBonus(s: GameState): number {
  return rootTier(s, 'shore') >= SHORE_PRICE_TIER ? SHORE_PRICE_BONUS : 0;
}

/** Kıyı 5 (Koru) açık mı: ağaçlar iki kat hızlı biter, ağaç başına +1 odun. */
export function heartGrove(s: GameState): boolean {
  return rootTier(s, 'shore') >= SHORE_GROVE_TIER;
}

/** Pazarda satış fiyatı: temel fiyat + ustalık, albüm ve Kalp (Kıyı 4) bonusları. */
export function sellPrice(s: GameState, id: string): number {
  const base = itemPrice(id);
  if (!base) return 0;
  const st = masteryStars(s, id);
  const animal = !CROP_BY_ID[id];
  const k = 1 + (st >= 1 ? 0.1 : 0) + (animal && st >= 2 ? 0.1 : 0) + (hasSetBonus(s, 'price') ? SET_BONUS_FACTOR : 0) + heartPriceBonus(s);
  return Math.max(base, Math.round(base * k));
}

/** Ağaç başına odun (Koru seti +1, Kalbin Kıyı 5 basamağı +1). */
export function woodPerTree(s: GameState): number {
  return WOOD_PER_TREE + (hasSetBonus(s, 'wood') ? 1 : 0) + (heartGrove(s) ? SHORE_GROVE_WOOD : 0) + (hasPerk(s, 'wood') ? PERK_WOOD : 0);
}

/** Devrilen ağacın yeniden bitme süresi (saniye); Kalbin Kıyı 5 basamağı iki kat hızlandırır. */
export function treeRespawnSeconds(s: GameState): number {
  return TREE_RESPAWN_S / (heartGrove(s) ? SHORE_GROVE_SPEED : 1);
}

// --- Mevsim ve festival ---

/** Şu anki mevsim (admin seçtiyse o, değilse takvim). */
export function seasonOf(s: GameState, ms: number): SeasonId {
  return s.cal?.season ?? seasonOfMonth(new Date(ms).getMonth());
}

/** Festival kurulu mu? (admin açtı / kapattıysa o, değilse takvim) */
export function festivalOn(s: GameState, ms: number): boolean {
  return s.cal?.fest ?? festivalDay(ms);
}

/** Ekin şu an ekilebilir mi (seviye + mevsim)? */
export function cropAvailable(s: GameState, cropId: string, ms: number): boolean {
  const c = CROP_BY_ID[cropId];
  return !!c && c.unlockLevel <= s.level && (!c.season || c.season === seasonOf(s, ms));
}

export const seasonDef = (s: GameState, ms: number) => SEASONS[seasonOf(s, ms)];

/**
 * Tohumun şu anki bedeli. Kesesinde bir buğday tohumluk altın bile kalmayan oyuncuya buğday bedavadır:
 * son altınını dükkânda harcayan yeni oyuncu ekemez, ekemeyince kazanamaz ve oyun orada kilitlenirdi.
 */
export function seedCost(s: GameState, cropId: string): number {
  const cost = CROP_BY_ID[cropId].seedCost;
  return cropId === FREE_SEED && s.coins < cost ? 0 : cost;
}
/** Parasız kalana verilen tohum. */
export const FREE_SEED = 'wheat';

/** Atölyenin üretim yuvası (sıra uzunluğu). */
export function factorySlots(s: GameState, id: FactoryId): number {
  return FACTORY_BY_ID[id].slots + heartCraftSlots(s);
}

/** Atölyede bitmiş (toplanmayı bekleyen) işler ve sıradaki işin kalan süresi. */
export function factoryStatus(f: FactoryState, nowMs: number): { ready: number; working: boolean; secondsLeft: number; progress: number } {
  const ready = f.queue.filter((j) => j.endsAt <= nowMs).length;
  const cur = f.queue.find((j) => j.endsAt > nowMs);
  if (!cur) return { ready, working: false, secondsLeft: 0, progress: 1 };
  const total = cur.endsAt - cur.startsAt;
  const left = cur.endsAt - nowMs;
  if (nowMs < cur.startsAt) return { ready, working: true, secondsLeft: left / 1000, progress: 0 };
  return { ready, working: true, secondsLeft: left / 1000, progress: total > 0 ? Math.min(1, Math.max(0, 1 - left / total)) : 1 };
}

export function harvestYield(s: GameState, cropId: string): number {
  return CROP_BY_ID[cropId].yield + s.upgrades.yield + (masteryStars(s, cropId) >= 2 ? 1 : 0);
}

/** Güçlendirmenin sıradaki kademesinin fiyatı (son kademedeyse son fiyat). */
export function upgradeCost(id: UpgradeId, currentLevel: number): number {
  const t = UPGRADE_BY_ID[id].tiers;
  return t[Math.min(currentLevel, t.length - 1)].cost;
}

/** Güçlendirmenin sıradaki kademesi için gereken oyuncu seviyesi (son kademedeyse null). */
export function upgradeLevelNeed(id: UpgradeId, currentLevel: number): number | null {
  return UPGRADE_BY_ID[id].tiers[currentLevel]?.level ?? null;
}

/** Güçlendirmenin sıradaki kademesi şu anki seviyede alınabilir mi (paradan bağımsız)? */
export function upgradeOpen(s: GameState, id: UpgradeId): boolean {
  const need = upgradeLevelNeed(id, s.upgrades[id]);
  return need !== null && need <= s.level;
}

/** Seviyesi açık en ucuz güçlendirmenin fiyatı; alınabilecek bir şey yoksa null. */
export function cheapestUpgrade(s: GameState): number | null {
  const open = (Object.keys(UPGRADE_BY_ID) as UpgradeId[]).filter((id) => upgradeOpen(s, id));
  return open.length ? Math.min(...open.map((id) => upgradeCost(id, s.upgrades[id]))) : null;
}

export type PlotPhase =
  | { kind: 'locked' }
  | { kind: 'empty' }
  | { kind: 'growing'; cropId: string; progress: number; stage: 0 | 1 | 2; secondsLeft: number }
  | { kind: 'ripe'; cropId: string };

export function plotPhase(s: GameState, plot: PlotState, nowMs: number): PlotPhase {
  if (!plot.unlocked) return { kind: 'locked' };
  if (!plot.cropId) return { kind: 'empty' };
  const crop = CROP_BY_ID[plot.cropId];
  const totalMs = crop.growSeconds * 1000 * growthMultiplier(s, plot.cropId);
  const progress = Math.min(1, Math.max(0, (nowMs - plot.plantedAt) / totalMs));
  if (progress >= 1) return { kind: 'ripe', cropId: plot.cropId };
  const stage = (progress < 1 / 3 ? 0 : progress < 2 / 3 ? 1 : 2) as 0 | 1 | 2;
  return { kind: 'growing', cropId: plot.cropId, progress, stage, secondsLeft: (totalMs * (1 - progress)) / 1000 };
}

/** Ağaç kesme: kaç vuruşta devrilir, kaç odun verir, kaç saniyede yeniden biter. */
export const CHOP_HITS = 3;
export const WOOD_PER_TREE = 3;
export const TREE_RESPAWN_S = 60;

export type TreePhase =
  | { kind: 'standing'; hits: number }
  | { kind: 'stump'; progress: number; secondsLeft: number };

export function treePhase(s: GameState, tree: TreeState, nowMs: number): TreePhase {
  if (!tree.choppedAt) return { kind: 'standing', hits: tree.hits };
  const total = treeRespawnSeconds(s) * 1000;
  const t = nowMs - tree.choppedAt;
  if (t >= total) return { kind: 'standing', hits: 0 };
  const progress = Math.max(0, t / total);
  return { kind: 'stump', progress, secondsLeft: (total - t) / 1000 };
}

/** Sepetteki bir ürünün (ekin ya da hayvan ürünü) satış fiyatı. */
export function itemPrice(id: string): number {
  return CROP_BY_ID[id]?.sellPrice ?? PRODUCTS[id]?.sellPrice ?? 0;
}

export function itemName(id: string): string {
  return CROP_BY_ID[id]?.name ?? PRODUCTS[id]?.name ?? id;
}

export type CoopPhase =
  | { kind: 'unbuilt' }
  | { kind: 'producing'; eggs: number; progress: number; secondsLeft: number }
  | { kind: 'ready'; eggs: number };

/** Kümesin durumu: tur bitince bir parti yumurta hazır olur, toplanınca yeni tur başlar. */
export function coopPhase(coop: CoopState, nowMs: number, mult = 1): CoopPhase {
  if (coop.level <= 0) return { kind: 'unbuilt' };
  const def = COOP_LEVELS[Math.min(coop.level, COOP_LEVELS.length) - 1];
  if (coop.waiting > 0) return { kind: 'ready', eggs: coop.waiting };
  const total = def.cycleSeconds * 1000 * mult;
  const t = nowMs - coop.startedAt;
  if (t >= total) return { kind: 'ready', eggs: def.eggs };
  const progress = Math.max(0, t / total);
  return { kind: 'producing', eggs: def.eggs, progress, secondsLeft: (total - Math.max(0, t)) / 1000 };
}

export type CowPhase =
  | { kind: 'producing'; progress: number; secondsLeft: number }
  | { kind: 'ready'; milk: number };

/** Bir ineğin durumu: süre dolunca sağılmaya hazır. */
export function cowPhase(cow: CowState, nowMs: number, mult = 1): CowPhase {
  if (cow.waiting > 0) return { kind: 'ready', milk: cow.waiting };
  const total = COW_CYCLE_S * 1000 * mult;
  const t = nowMs - cow.startedAt;
  if (t >= total) return { kind: 'ready', milk: MILK_PER_COW };
  return { kind: 'producing', progress: Math.max(0, t / total), secondsLeft: (total - Math.max(0, t)) / 1000 };
}

/** Yerel takvim günü (günlük görev sayımı için). */
export function dayKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/** Bir sonraki yerel gece yarısına kalan saniye. */
export function secondsToNextDay(ms: number): number {
  const d = new Date(ms);
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
  return Math.max(1, (next - ms) / 1000);
}
