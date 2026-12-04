import { createNewState, PLACES, SAVE_VERSION, type GameState, type Place } from '../game/state';

const KEY = 'ciftlik.save';

/** Kayıt yükler; bozuk ya da eski kayıtlarda eksik alanları varsayılanlarla tamamlar. */
export function loadState(nowMs: number, storage: Storage | undefined = safeStorage()): GameState {
  const fresh = createNewState(nowMs);
  if (!storage) return fresh;
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return fresh;
    const data = JSON.parse(raw) as Partial<GameState>;
    return migrate(data, fresh);
  } catch {
    return fresh;
  }
}

export function saveState(state: GameState, storage: Storage | undefined = safeStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearSave(storage: Storage | undefined = safeStorage()): void {
  try {
    storage?.removeItem(KEY);
  } catch {
    /* yok say */
  }
}

function migrate(data: Partial<GameState>, fresh: GameState): GameState {
  const merged: GameState = {
    ...fresh,
    ...data,
    version: SAVE_VERSION,
    upgrades: { ...fresh.upgrades, ...(data.upgrades ?? {}) },
    stats: { ...fresh.stats, ...(data.stats ?? {}) },
    basket: { ...(data.basket ?? {}) },
  };
  // Yeni sürümlerde tarla sayısı artarsa eski kayıt yeni tarlaları kilitli olarak alır.
  merged.plots = fresh.plots.map((p, i) => ({ ...p, ...(data.plots?.[i] ?? {}) }));
  merged.trees = fresh.trees.map((t, i) => ({ ...t, ...(data.trees?.[i] ?? {}) }));
  merged.quest = { ...fresh.quest, ...(data.quest ?? {}) };
  if (typeof merged.wood !== 'number' || !Number.isFinite(merged.wood)) merged.wood = 0;
  if (typeof merged.hearts !== 'number' || !Number.isFinite(merged.hearts)) merged.hearts = 0;
  if (Array.isArray(data.learned)) {
    merged.learned = data.learned.filter((p): p is Place => (PLACES as readonly string[]).includes(p));
  } else {
    // Eski kayıt: oyuncunun yaptıklarından hangi yerleri bildiğini çıkar.
    const l: Place[] = [];
    if (merged.stats.harvested > 0 || merged.plots.some((p) => p.cropId)) l.push('field');
    if (merged.stats.sold > 0) l.push('market');
    if (Object.values(merged.upgrades).some((v) => v > 0)) l.push('shop');
    if (merged.quest.index > 0 || merged.quest.status !== 'new') l.push('house');
    if (merged.stats.chopped > 0) l.push('grove');
    merged.learned = l;
  }
  return merged;
}

function safeStorage(): Storage | undefined {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : undefined;
  } catch {
    return undefined;
  }
}
