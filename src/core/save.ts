import { COOP_MAX_LEVEL } from '../data/animals';
import { ORDER_KINDS } from '../data/orders';
import { createNewState, newBoard, newQuestState, PLACES, SAVE_VERSION, type GameState, type Place, type QuestState } from '../game/state';

const KEY = 'ciftlik.save';
/** Kümes görevlerinin hikâyedeki yeri (v2 → v3 geçişi). */
const COOP_QUEST_INDEX = 8;
/** Mandıra görevlerinin hikâyedeki yeri (v3 → v4 geçişi). */
const DAIRY_QUEST_INDEX = 13;
/** Sipariş panosu görevinin hikâyedeki yeri (v4 → v5 geçişi). */
const BOARD_QUEST_INDEX = 10;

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

const BUILD_KEY = 'ciftlik.build';

/**
 * Kayıt farklı bir sürümden kaldıysa siler (test dönemi: her güncellemede sıfırdan başla).
 * Sıfırlama yapıldıysa true döner. İlk açılışta yalnızca sürümü not eder.
 */
export function resetIfNewBuild(build: string, storage: Storage | undefined = safeStorage()): boolean {
  if (!storage) return false;
  try {
    const prev = storage.getItem(BUILD_KEY);
    if (prev === build) return false;
    storage.setItem(BUILD_KEY, build);
    if (prev === null && !storage.getItem(KEY)) return false;
    storage.removeItem(KEY);
    return true;
  } catch {
    return false;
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
  const fixQuest = (q: Partial<QuestState> | undefined): QuestState => {
    const m = { ...newQuestState(), ...(q ?? {}) };
    if (!m.base || typeof m.base !== 'object') m.base = {};
    if (typeof m.done !== 'number') m.done = 0;
    if (typeof m.day !== 'string') m.day = '';
    return m;
  };
  merged.quest = fixQuest(data.quest);
  // v3: hikâyeye 8. görevden sonra iki kümes görevi eklendi; eski kayıtların sırası kaymasın.
  if ((data.version ?? 1) < 3 && merged.quest.index >= COOP_QUEST_INDEX) merged.quest.index += 2;
  // v4: 11. görevden sonra iki mandıra görevi eklendi.
  if ((data.version ?? 1) < 4 && merged.quest.index >= DAIRY_QUEST_INDEX) merged.quest.index += 2;
  // v5: kümes görevlerinden sonra sipariş panosu görevi eklendi.
  if ((data.version ?? 1) < 5 && merged.quest.index >= BOARD_QUEST_INDEX) merged.quest.index += 1;
  merged.guests = Object.fromEntries(Object.entries(data.guests ?? {}).map(([k, q]) => [k, fixQuest(q)]));
  merged.counters = { ...(data.counters ?? {}) };
  merged.dairy = { cows: Array.isArray(data.dairy?.cows) ? data.dairy.cows.map((c) => ({ startedAt: +c.startedAt || 0, waiting: +c.waiting || 0 })) : [] };
  const b = data.board;
  merged.board = newBoard();
  if (b && Array.isArray(b.slots)) {
    merged.board = {
      slots: ORDER_KINDS.map((kind, i) => {
        const sl = b.slots[i];
        const o = sl?.order;
        const valid = o && o.kind === kind && o.items && typeof o.items === 'object';
        return { order: valid ? o : null, readyAt: +(sl?.readyAt ?? 0) || 0 };
      }),
      day: typeof b.day === 'string' ? b.day : '',
      done: +b.done || 0,
      chest: !!b.chest,
      seq: +b.seq || 1,
    };
  }
  merged.coop = { ...fresh.coop, ...(data.coop ?? {}) };
  for (const k of ['level', 'startedAt', 'waiting'] as const) {
    if (typeof merged.coop[k] !== 'number' || !Number.isFinite(merged.coop[k])) merged.coop[k] = 0;
  }
  merged.coop.level = Math.max(0, Math.min(COOP_MAX_LEVEL, Math.floor(merged.coop.level)));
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
    if (merged.coop.level > 0) l.push('coop');
    if (merged.dairy.cows.length > 0) l.push('dairy');
    if (merged.stats.orders > 0) l.push('board');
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
