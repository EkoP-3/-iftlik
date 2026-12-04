import { createNewState, SAVE_VERSION, type GameState } from '../game/state';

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
  return merged;
}

function safeStorage(): Storage | undefined {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : undefined;
  } catch {
    return undefined;
  }
}
