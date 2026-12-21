import { COOP_MAX_LEVEL } from '../data/animals';
import { FRIEND_IDS, HEART_PTS, heartsFor, isFriend, PTS } from '../data/friends';
import { FACTORY_IDS } from '../data/factories';
import { ROOT_MAX, ROOTS } from '../data/heart';
import { ORDER_KINDS } from '../data/orders';
import { STORY_QUESTS } from '../data/quests';
import { WEARABLE_IDS, type Wearable } from '../data/wearables';
import { getOffset, now } from './time';
import { xpToNext } from '../game/rules';
import {
  createNewState, newBoard, newFactories, newFriend, newHeart, newMeta, newQuestState, PLACES, SAVE_VERSION, type GameState, type Place, type QuestState,
} from '../game/state';

/** İki kayıt: "Oyunum" (asıl, hiç silinmez) ve "Test kaydı" (her yeni sürümde sıfırlanır). */
export type Slot = 'main' | 'test';
export const slotKey = (sl: Slot) => (sl === 'test' ? 'ciftlik.save.test' : 'ciftlik.save');
let activeSlot: Slot = 'main';
/** Bundan sonraki yükleme / kaydetme / silme bu kayda yapılır. */
export function setSlot(sl: Slot): void {
  activeSlot = sl;
}
export const getSlot = (): Slot => activeSlot;
const key = () => slotKey(activeSlot);
/** Kümes görevlerinin hikâyedeki yeri (v2 → v3 geçişi). */
const COOP_QUEST_INDEX = 8;
/** Mandıra görevlerinin hikâyedeki yeri (v3 → v4 geçişi). */
const DAIRY_QUEST_INDEX = 13;
/** Sipariş panosu görevinin hikâyedeki yeri (v4 → v5 geçişi). */
const BOARD_QUEST_INDEX = 10;
/** v6: hikâyenin sonuna Kalp ve değirmen görevleri eklendi (eski hikâye 17 görevdi). */
const HEART_QUEST_INDEX = 17;
const HEART_QUESTS = 3;
/** v8'e kadarki hikâye sırası (v8: görevler bölümlere göre dizildi). */
const V7_ORDER = ['q1', 'q2', 'q3', 'q4', 'u1', 'q5', 'q6', 'q7', 'q8', 'c1', 'c2', 'o1', 'q9', 'q10', 'q11', 'd1', 'd2', 'q12', 'h1', 'm1', 'm2'];
/** v8–v10 hikâye sırası (v11: seviye yolu uzadı, yeni görevler araya girdi). */
const V10_ORDER = ['q1', 'q2', 'q3', 'q4', 'u1', 'q5', 'q6', 'q7', 'q8', 'q9', 'q10', 'q11', 'c1', 'c2', 'o1', 'd1', 'd2', 'q12', 'h1', 'm1', 'm2'];
/**
 * v11: seviye yolu uzadı (bölümler 1/5/9/13/17 → 1/8/14/20/26, misafirler 2 seviyede bir 26–36).
 * Eski seviye, açtığı içerik kaybolmasın diye yeni yoldaki karşılığına taşınır.
 */
const V11_LEVEL_POINTS: [number, number][] = [[1, 1], [5, 8], [9, 14], [13, 20], [17, 26], [19, 28], [21, 30], [23, 32], [25, 34], [27, 36]];
export const MAX_LEVEL_AFTER_REMAP = 45;
export function remapLevel(old: number): number {
  const L = Math.max(1, Math.floor(old) || 1);
  const pts = V11_LEVEL_POINTS;
  const last = pts[pts.length - 1];
  if (L >= last[0]) return Math.min(MAX_LEVEL_AFTER_REMAP, last[1] + (L - last[0]));
  for (let i = 1; i < pts.length; i++) {
    const [a0, b0] = pts[i - 1];
    const [a1, b1] = pts[i];
    if (L <= a1) return Math.round(b0 + ((L - a0) * (b1 - b0)) / (a1 - a0));
  }
  return L;
}
/** v10'a kadarki XP eğrisi (seviye başına gereken XP). */
const oldXpToNext = (level: number) => 10 + (level - 1) * 15;

/** v7: q4'ten sonra güçlendirme görevi (u1) eklendi; hikâye ve günlük ricalar ayrı sayılır. */
const UPGRADE_QUEST_INDEX = 4;

/** Kayıt yükler; bozuk ya da eski kayıtlarda eksik alanları varsayılanlarla tamamlar. */
export function loadState(nowMs: number, storage: Storage | undefined = safeStorage()): GameState {
  const fresh = createNewState(nowMs);
  if (!storage) return fresh;
  try {
    const raw = storage.getItem(key());
    if (!raw) return fresh;
    const data = JSON.parse(raw) as Partial<GameState>;
    return migrate(data, fresh);
  } catch {
    return fresh;
  }
}

const BUILD_KEY = 'ciftlik.build';

/**
 * Yeni sürüm açıldıysa yalnızca **test kaydını** siler (asıl kayıt "Oyunum" hiç silinmez).
 * Test kaydı silindiyse true döner. İlk açılışta yalnızca sürümü not eder.
 */
export function resetIfNewBuild(build: string, storage: Storage | undefined = safeStorage()): boolean {
  if (!storage) return false;
  try {
    const prev = storage.getItem(BUILD_KEY);
    if (prev === build) return false;
    storage.setItem(BUILD_KEY, build);
    const test = slotKey('test');
    if (!storage.getItem(test)) return false;
    storage.removeItem(test);
    return true;
  } catch {
    return false;
  }
}

export interface SaveInfo { level: number; coins: number; savedAt: number }

/** Açılış ekranı için kaydın özeti (yoksa null). */
export function peekSave(sl: Slot, storage: Storage | undefined = safeStorage()): SaveInfo | null {
  try {
    const raw = storage?.getItem(slotKey(sl));
    if (!raw) return null;
    const d = JSON.parse(raw) as Partial<GameState>;
    const lv = Number(d.level) || 1;
    return { level: (Number(d.version) || 1) < 11 ? remapLevel(lv) : lv, coins: Number(d.coins) || 0, savedAt: Number(d.savedAt ?? d.createdAt) || 0 };
  } catch {
    return null;
  }
}

export function saveState(state: GameState, storage: Storage | undefined = safeStorage()): boolean {
  if (!storage) return false;
  state.clock = getOffset();
  state.savedAt = now();
  try {
    storage.setItem(key(), JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearSave(storage: Storage | undefined = safeStorage()): void {
  try {
    storage?.removeItem(key());
  } catch {
    /* yok say */
  }
}

/**
 * Yüklenen kayıt için oyun saatinin ofseti: saat hiçbir zaman kaydın gerisine düşmez.
 * Ofset kaydedilmemiş eski kayıtlarda en geç olay damgasından (ekim, kesim, kümes, inek, atölye) bulunur.
 */
export function clockOffsetFor(state: GameState, realNow: number): number {
  const stamps = [
    state.savedAt ?? 0,
    ...state.plots.map((p) => p.plantedAt),
    ...state.trees.map((t) => t.choppedAt),
    state.coop.startedAt,
    ...state.dairy.cows.map((c) => c.startedAt),
    ...Object.values(state.factories).flatMap((f) => f.queue.map((j) => j.startsAt)),
  ].filter((v) => Number.isFinite(v));
  const latest = Math.max(0, ...stamps);
  return Math.max(0, state.clock ?? 0, latest - realNow);
}

/**
 * Eski sıradaki ilerlemeyi yeni hikâye sırasına çevirir: bitmiş görevler bitmiş kalır
 * (ileride kalan bitmişler `skip`e yazılır), araya eklenen yeni görevler sıradaki olur.
 */
export function remapStory(q: QuestState, oldOrder: string[] = V7_ORDER): void {
  const done = new Set([...oldOrder.slice(0, Math.min(q.index, oldOrder.length)), ...(q.skip ?? [])]);
  const order = STORY_QUESTS.map((d) => d.id);
  let i = 0;
  while (i < order.length && done.has(order[i])) i += 1;
  const skip = order.slice(i).filter((id) => done.has(id));
  // Yarıda kalan hikâye görevi yeni sırada başka bir yere düştüyse baştan alınır.
  if (q.index < oldOrder.length && q.cur !== 'daily' && oldOrder[q.index] !== order[i]) { q.status = 'new'; q.cur = undefined; q.progress = 0; }
  q.index = i;
  q.skip = skip.length ? skip : undefined;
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
  for (const p of merged.plots) {
    // Yarım hasat sayacı: yalnızca ekili tarlada, pozitif tam sayı olarak kalır.
    if (!p.cropId || typeof p.taken !== 'number' || !(p.taken >= 1)) delete p.taken;
    else p.taken = Math.floor(p.taken);
  }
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
  // v6: hikâye bitmiş eski kayıtlar günlük ricalarına devam eder (Kalbe yine de inebilir).
  if ((data.version ?? 1) < 6 && merged.quest.index >= HEART_QUEST_INDEX) merged.quest.index += HEART_QUESTS;
  if ((data.version ?? 1) < 7) {
    const q = merged.quest;
    if (q.index >= UPGRADE_QUEST_INDEX) q.index += 1;
    if (q.index > STORY_QUESTS.length) { q.daily = q.index - STORY_QUESTS.length; q.index = STORY_QUESTS.length; }
    q.cur = undefined;
  }
  // v8: hikâye bölümlere göre yeniden dizildi; v11: yeni görevler araya girdi. Bitmiş görevler bitmiş kalır.
  if ((data.version ?? 1) < 8) remapStory(merged.quest, V7_ORDER);
  else if ((data.version ?? 1) < 11) remapStory(merged.quest, V10_ORDER);
  // v11: uzun seviye yolu. Seviye yeni yoldaki karşılığına taşınır, XP oranı korunur.
  if ((data.version ?? 1) < 11) {
    const old = Math.max(1, Math.floor(Number(merged.level) || 1));
    const frac = Math.max(0, Math.min(0.99, (Number(merged.xp) || 0) / oldXpToNext(old)));
    merged.level = remapLevel(old);
    merged.xp = Math.floor(frac * xpToNext(merged.level));
  }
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
  merged.heartsSpent = Math.max(0, Math.min(merged.hearts, +(data.heartsSpent ?? 0) || 0));
  // Atölyeler: bilinen kimlikler, düzgün işler.
  merged.factories = newFactories();
  for (const id of FACTORY_IDS) {
    const f = data.factories?.[id];
    if (!f) continue;
    merged.factories[id] = {
      built: !!f.built,
      queue: Array.isArray(f.queue)
        ? f.queue.filter((j) => j && typeof j.recipe === 'string').map((j) => ({ recipe: j.recipe, startsAt: +j.startsAt || 0, endsAt: +j.endsAt || 0 }))
        : [],
    };
  }
  // Adanın Kalbi.
  const h = data.heart;
  merged.heart = newHeart();
  if (h && typeof h === 'object') {
    merged.heart.total = Math.max(0, Math.floor(+h.total || 0));
    merged.heart.visited = !!h.visited;
    for (const r of ROOTS) merged.heart.roots[r] = Math.max(0, Math.min(ROOT_MAX, Math.floor(+(h.roots?.[r] ?? 0) || 0)));
    if (h.given && typeof h.given === 'object') {
      for (const [k, v] of Object.entries(h.given)) {
        if (v && typeof v === 'object') merged.heart.given[k] = Object.fromEntries(Object.entries(v).map(([i, n]) => [i, Math.max(0, +n || 0)]));
      }
    }
  }
  // v9: ustalık, rozetler, albüm, giriş takvimi, tüccar, Hasat Şenliği, festival, mevsim, şapkalar.
  const meta = newMeta();
  const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
  const nums = (v: unknown): Record<string, number> => obj(v) ? Object.fromEntries(Object.entries(v).map(([k, n]) => [k, Math.max(0, +(n as number) || 0)])) : {};
  const strs = (v: unknown): string[] => Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  const ints = (v: unknown): number[] => Array.isArray(v) ? v.filter((x): x is number => typeof x === 'number') : [];
  merged.mastery = nums(data.mastery);
  merged.badges = strs(data.badges);
  merged.album = { items: nums(data.album?.items), done: strs(data.album?.done) };
  const lg = data.login;
  merged.login = obj(lg) ? { day: String(lg.day ?? ''), step: Math.max(0, Math.min(6, +lg.step || 0)), total: +lg.total || 0 } : meta.login;
  const tr = data.trader;
  merged.trader = obj(tr) ? { visit: String(tr.visit ?? ''), bought: ints(tr.bought), until: +tr.until || 0 } : meta.trader;
  const wk = data.week;
  merged.week = obj(wk) ? {
    id: String(wk.id ?? ''),
    tasks: Array.isArray(wk.tasks) ? wk.tasks.filter((t) => t && typeof t.key === 'string').map((t) => ({ key: t.key, goal: Math.max(1, +t.goal || 1) })) : [],
    base: nums(wk.base), claimed: ints(wk.claimed), full: +wk.full || 0,
  } : meta.week;
  const fs = data.fest;
  merged.fest = obj(fs) ? {
    key: String(fs.key ?? ''), base: nums(fs.base), claimed: ints(fs.claimed), tokens: +fs.tokens || 0, joined: +fs.joined || 0, bought: nums(fs.bought),
  } : meta.fest;
  const cal = data.cal;
  merged.cal = obj(cal) ? {
    season: (['spring', 'summer', 'autumn', 'winter'] as const).find((x) => x === cal.season) ?? null,
    fest: typeof cal.fest === 'boolean' ? cal.fest : null,
    seen: String(cal.seen ?? ''),
  } : meta.cal;
  merged.hats = [...new Set(['straw', ...strs(data.hats)])];
  merged.hat = typeof data.hat === 'string' && merged.hats.includes(data.hat) ? data.hat : 'straw';
  merged.luck = !!data.luck;
  merged.worn = {};
  if (obj(data.worn)) {
    for (const [who, list] of Object.entries(data.worn)) {
      const items = [...new Set(strs(list).filter((w): w is Wearable => (WEARABLE_IDS as string[]).includes(w)))];
      if (items.length) merged.worn[who] = items;
    }
  }
  merged.friends = {};
  if (obj(data.friends)) {
    for (const [id, v] of Object.entries(data.friends)) {
      if (!isFriend(id) || !obj(v)) continue;
      const pts = Math.min(HEART_PTS[HEART_PTS.length - 1], Math.max(0, Math.floor(+(v.pts as number) || 0)));
      merged.friends[id] = {
        pts,
        seen: Math.min(heartsFor(pts), Math.max(0, Math.floor(+(v.seen as number) || 0))),
        talk: typeof v.talk === 'string' ? v.talk : '',
        gift: typeof v.gift === 'string' ? v.gift : '',
        ...(typeof v.help === 'string' ? { help: v.help } : {}),
        known: [...new Set(strs(v.known))],
      };
    }
  } else {
    // Faz 5 öncesi kayıt: bitirilen ricalar başlangıç dostluğu olur (en fazla 1 kalp + biraz; kalp sahnesi sonraki sohbette).
    for (const id of FRIEND_IDS) {
      const done = merged.guests[id]?.index ?? 0;
      if (done > 0) merged.friends[id] = { ...newFriend(), pts: Math.min(HEART_PTS[1] - 1, done * PTS.quest) };
    }
  }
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
    if (merged.heart.visited || merged.heart.total > 0) l.push('heart');
    if (merged.factories.mill.built) l.push('mill');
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
