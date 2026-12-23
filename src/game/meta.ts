/**
 * Uzun vadeli sistemler (Faz 4): albüm, ustalık, rozetler, giriş takvimi, gezgin tüccar, Hasat Şenliği, festival.
 * Game'in açık API'si üzerinden çalışır; Game de bu fonksiyonları kendi olaylarından çağırır.
 */
import { now } from '../core/time';
import { ALBUM_SETS, DROP_CHANCE, SET_BY_ID, type AlbumSet, type DropSource } from '../data/collections';
import { CROP_BY_ID } from '../data/crops';
import {
  FEST_COINS, FEST_GEMS, FEST_HARVEST_TOKENS, FEST_LEVEL, FEST_PRICES, LOGIN_LEVEL, LOGIN_REWARDS, TRADER_HOURS, TRADER_LEVEL, traderHours,
  WEEK_LEVEL,
  WEEK_CHESTS, WEEK_TASK_POINTS, WEEK_TASKS, weekChestReward, weekKey,
  type FestTask, type LoginReward, type TraderOffer, type WeekChestReward, type WeekTask,
} from '../data/daily';
import { BADGES, MASTERY_GEMS, MASTERY_ITEMS, type BadgeDef, type BadgeStats } from '../data/mastery';
import { festivalKey, SEASONS } from '../data/seasons';
import { hasPerk, PERK_ALBUM, PERK_TRADER } from '../data/friends';
import type { Game } from './game';
import { basketCapacity, basketCount, dayKey, festivalOn, itemPrice, masteryStars, seasonOf } from './rules';
import type { FestState, GameState, WeekState } from './state';

/** Rastgelelik kaynağı (testlerde sabitlenebilir). */
let random: () => number = Math.random;
export const setRandom = (f: () => number): void => {
  random = f;
};

const hash = (str: string) => [...str].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// --- Albüm ---

const NORMAL_SETS = ALBUM_SETS.filter((x) => !x.sources.includes('festival'));

/** Setlerden bir eşya seçer; eksik eşyalar 4 kat daha sık gelir. */
export function pickAlbumItem(s: GameState, sets: AlbumSet[], r: () => number = random): string | null {
  const pool = sets.flatMap((x) => x.items.map((i) => ({ id: i.id, w: s.album.items[i.id] ? 1 : 4 })));
  const total = pool.reduce((a, p) => a + p.w, 0);
  if (!total) return null;
  let k = r() * total;
  for (const p of pool) {
    k -= p.w;
    if (k < 0) return p.id;
  }
  return pool[pool.length - 1].id;
}

/** Albüme eşya ekler; set tamamlandıysa elmas verilir ve bonus açılır. */
export function giveAlbumItem(g: Game, id: string): { first: boolean; setDone: AlbumSet | null } {
  const s = g.state;
  const set = ALBUM_SETS.find((x) => x.items.some((i) => i.id === id));
  if (!set) return { first: false, setDone: null };
  const first = !s.album.items[id];
  s.album.items[id] = (s.album.items[id] ?? 0) + 1;
  let setDone: AlbumSet | null = null;
  if (first && !s.album.done.includes(set.id) && set.items.every((i) => s.album.items[i.id])) {
    s.album.done.push(set.id);
    s.gems += set.gems;
    setDone = set;
  }
  g.events.emit('albumFound', { item: id, first, setDone: setDone?.id ?? null, gems: setDone?.gems ?? 0 });
  return { first, setDone };
}

/** Bir iş yapılınca nadir eşya şansı. */
export function tryDrop(g: Game, source: Exclude<DropSource, 'festival'>): string | null {
  const s = g.state;
  if (!s.luck && random() >= DROP_CHANCE[source] * (hasPerk(s, 'album') ? PERK_ALBUM : 1)) return null;
  const id = pickAlbumItem(s, NORMAL_SETS.filter((x) => x.sources.includes(source)));
  if (id) giveAlbumItem(g, id);
  return id;
}

/** Normal setlerden (eksik olana öncelik vererek) bir eşya verir: giriş ödülü, sandık, tüccar. */
export function giveRandomPiece(g: Game, r: () => number = random): string | null {
  const id = pickAlbumItem(g.state, NORMAL_SETS, r);
  if (id) giveAlbumItem(g, id);
  return id;
}

// --- Ustalık ve rozetler ---

export function badgeStats(s: GameState): BadgeStats {
  return {
    harvested: s.stats.harvested, earned: s.stats.earned, chopped: s.stats.chopped, eggs: s.stats.eggs, milk: s.stats.milk,
    orders: s.stats.orders, crafted: s.stats.crafted, offerings: s.heart.total,
    guests: Object.values(s.guests).filter((q) => q.met).length,
    sets: s.album.done.length,
    stars: MASTERY_ITEMS.reduce((a, id) => a + masteryStars(s, id), 0),
    logins: s.login.total, weeks: s.week.full, festivals: s.fest.joined, level: s.level,
    friends: Object.values(s.friends ?? {}).filter((f) => f.seen >= 5).length,
    hearts: Object.values(s.friends ?? {}).reduce((a, f) => a + f.seen, 0),
  };
}

/** Yeni ustalık yıldızlarının ve rozetlerin ödüllerini verir (Game.changed içinden çağrılır). */
export function checkProgress(g: Game): void {
  const s = g.state;
  for (const id of MASTERY_ITEMS) {
    const stars = masteryStars(s, id);
    let got = s.mastery[id] ?? 0;
    while (got < stars) {
      const gems = MASTERY_GEMS[got];
      s.gems += gems;
      got += 1;
      s.mastery[id] = got;
      g.events.emit('masteryStar', { id, stars: got, gems });
    }
  }
  let stats: BadgeStats | null = null;
  for (const b of BADGES) {
    if (s.badges.includes(b.id)) continue;
    stats ??= badgeStats(s);
    if (stats[b.stat] < b.goal) continue;
    s.badges.push(b.id);
    s.gems += b.gems;
    g.events.emit('badgeEarned', { id: b.id, gems: b.gems });
  }
}

export const badgeProgress = (s: GameState, b: BadgeDef): number => Math.min(b.goal, badgeStats(s)[b.stat]);

// --- Giriş takvimi ---

export { FEST_LEVEL, LOGIN_LEVEL, WEEK_LEVEL };

export const loginReady = (g: Game): boolean => g.state.level >= LOGIN_LEVEL && g.state.login.day !== dayKey(now());

export function claimLogin(g: Game): { ok: boolean; step: number; reward: LoginReward; item: string | null } {
  const s = g.state;
  const step = s.login.step;
  const reward = LOGIN_REWARDS[step];
  if (!loginReady(g)) return { ok: false, step, reward, item: null };
  s.coins += reward.coins ?? 0;
  s.gems += reward.gems ?? 0;
  s.wood += reward.wood ?? 0;
  s.login.day = dayKey(now());
  s.login.step = (step + 1) % LOGIN_REWARDS.length;
  s.login.total += 1;
  const item = reward.album ? giveRandomPiece(g) : null;
  g.events.emit('loginClaimed', { step, item });
  g.touch();
  return { ok: true, step, reward, item };
}

// --- Gezgin tüccar ---

/** Tüccar şu an adada mı? Ziyaretin kimliği (yoksa null). */
export function traderVisit(g: Game, t = now()): string | null {
  const s = g.state;
  if (s.level < TRADER_LEVEL) return null;
  if (s.trader.until > t) return `admin:${s.trader.until}`;
  const day = dayKey(t);
  const d = new Date(t);
  const h = d.getHours() + d.getMinutes() / 60;
  const hrs = traderHours(day);
  for (let i = 0; i < hrs.length; i++) if (h >= hrs[i] && h < hrs[i] + TRADER_HOURS) return `${day}:${i}`;
  return null;
}

/** Tüccarın ayrılmasına (adadaysa) ya da gelmesine kalan saniye. */
export function traderTiming(g: Game, t = now()): { here: boolean; seconds: number } {
  const s = g.state;
  if (s.trader.until > t) return { here: true, seconds: (s.trader.until - t) / 1000 };
  const d = new Date(t);
  const base = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const h = (t - base) / 3600000;
  const hrs = traderHours(dayKey(t));
  for (const st of hrs) {
    if (h >= st && h < st + TRADER_HOURS) return { here: true, seconds: (st + TRADER_HOURS - h) * 3600 };
    if (h < st) return { here: false, seconds: (st - h) * 3600 };
  }
  const tomorrow = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  const first = traderHours(dayKey(tomorrow.getTime()))[0];
  return { here: false, seconds: (tomorrow.getTime() - t) / 1000 + first * 3600 };
}

/** Bu ziyaretin 3 teklifi (ziyaret kimliğinden tekrarlanabilir). */
export function traderOffers(g: Game, visit: string): TraderOffer[] {
  const s = g.state;
  const r = seeded(hash(visit));
  const out: TraderOffer[] = [];
  const missing = NORMAL_SETS.flatMap((x) => x.items).filter((i) => !s.album.items[i.id]);
  const pieces = missing.length ? missing : NORMAL_SETS.flatMap((x) => x.items);
  out.push({ kind: 'album', item: pieces[Math.floor(r() * pieces.length)].id, coins: 120 + s.level * 10 });
  const pool = [...g.requestCrops().map((c) => c.id)];
  if (s.coop.level > 0) pool.push('egg');
  if (s.dairy.cows.length > 0) pool.push('milk');
  pool.push(...g.availableGoods());
  const item = pool[Math.floor(r() * pool.length)] ?? 'wheat';
  const count = CROP_BY_ID[item] ? 6 : 3;
  out.push({ kind: 'goods', item, count, coins: Math.max(1, Math.round(count * itemPrice(item) * 0.6)) });
  out.push(r() < 0.5 ? { kind: 'wood', count: 12, coins: 80 } : { kind: 'gems', count: 2, coins: 350 + s.level * 10 });
  if (hasPerk(s, 'trader')) for (const o of out) o.coins = Math.max(1, Math.round(o.coins * PERK_TRADER));
  return out;
}

export type BuyFail = 'locked' | 'empty' | 'no_coins' | 'basket_full';

export function buyTrader(g: Game, index: number): { ok: true } | { ok: false; reason: BuyFail } {
  const s = g.state;
  const visit = traderVisit(g);
  if (!visit) return { ok: false, reason: 'locked' };
  if (s.trader.visit !== visit) s.trader = { ...s.trader, visit, bought: [] };
  const o = traderOffers(g, visit)[index];
  if (!o || s.trader.bought.includes(index)) return { ok: false, reason: 'empty' };
  if (s.coins < o.coins) return { ok: false, reason: 'no_coins' };
  if (o.kind === 'goods' && basketCount(s) + o.count > basketCapacity(s)) return { ok: false, reason: 'basket_full' };
  s.coins -= o.coins;
  s.trader.bought.push(index);
  if (o.kind === 'album') giveAlbumItem(g, o.item);
  else if (o.kind === 'goods') s.basket[o.item] = (s.basket[o.item] ?? 0) + o.count;
  else if (o.kind === 'wood') s.wood += o.count;
  else s.gems += o.count;
  g.events.emit('traderBought', { index });
  g.touch();
  return { ok: true };
}

export const traderBought = (g: Game, visit: string): number[] => (g.state.trader.visit === visit ? g.state.trader.bought : []);

// --- Hasat Şenliği (haftalık) ---

function genWeekTasks(g: Game, key: string): WeekTask[] {
  const s = g.state;
  const L = s.level;
  const r = seeded(hash(key) + L * 31);
  const round = (n: number, k: number) => Math.max(k, Math.round(n / k) * k);
  const crops = g.requestCrops().map((c) => c.id);
  const pickCrop = () => crops.splice(Math.floor(r() * crops.length), 1)[0];
  const must: WeekTask[] = [{ key: 'harvest', goal: round(40 + L * 6, 5) }, { key: 'earn', goal: round(600 + L * 120, 50) }];
  const opt: WeekTask[] = [
    { key: 'plant', goal: round(20 + L * 2, 5) },
    { key: 'chop', goal: round(10 + L, 5) },
    { key: 'quest', goal: 3 + Math.floor(L / 6) },
  ];
  for (let i = 0; i < 2 && crops.length; i++) {
    const c = pickCrop();
    opt.push({ key: `got:${c}`, goal: round(18 + L * 2, 3) });
  }
  if (s.coop.level > 0) opt.push({ key: 'got:egg', goal: round(15 + L, 5) });
  if (s.dairy.cows.length > 0) opt.push({ key: 'got:milk', goal: round(12 + L, 2) });
  if (g.boardUnlocked()) opt.push({ key: 'order', goal: 4 + Math.floor(L / 4) });
  if (g.availableGoods().length) opt.push({ key: 'craft', goal: 4 + Math.floor(L / 4) });
  for (let i = opt.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [opt[i], opt[j]] = [opt[j], opt[i]];
  }
  return [...must, ...opt].slice(0, WEEK_TASKS);
}

/**
 * Bu haftanın şenliği (hafta değiştiyse yenisi kurulur). Şenlik açılmadan liste çekilmez:
 * erken çekilen liste kısa kalıyor, 80 puanlık sandık o hafta hiç açılamıyordu.
 */
export function week(g: Game, t = now()): WeekState {
  const s = g.state;
  if (s.level < WEEK_LEVEL) return s.week;
  const key = weekKey(t);
  if (s.week.id !== key) {
    s.week = { ...s.week, id: key, tasks: genWeekTasks(g, key), base: { ...s.counters }, claimed: [] };
  } else if (s.week.tasks.length < WEEK_TASKS) {
    // Eski kayıtta düşük seviyede çekilmiş kısa liste: eksik görevler eklenir, yapılanlar kalır.
    const has = new Set(s.week.tasks.map((x) => x.key));
    s.week.tasks.push(...genWeekTasks(g, key).filter((x) => !has.has(x.key)).slice(0, WEEK_TASKS - s.week.tasks.length));
  }
  return s.week;
}

export function taskProgress(s: GameState, base: Record<string, number>, task: WeekTask): number {
  return Math.max(0, Math.min(task.goal, (s.counters[task.key] ?? 0) - (base[task.key] ?? 0)));
}

export function weekPoints(g: Game): number {
  if (g.state.level < WEEK_LEVEL) return 0;
  const w = week(g);
  return w.tasks.filter((t) => taskProgress(g.state, w.base, t) >= t.goal).length * WEEK_TASK_POINTS;
}

export function claimWeekChest(g: Game, i: number): { ok: boolean; reward: WeekChestReward; item: string | null } {
  const s = g.state;
  const w = week(g);
  const reward = weekChestReward(i, s.level);
  if (s.level < WEEK_LEVEL || i < 0 || i >= WEEK_CHESTS.length || w.claimed.includes(i) || weekPoints(g) < WEEK_CHESTS[i]) return { ok: false, reward, item: null };
  w.claimed.push(i);
  if (w.claimed.length === WEEK_CHESTS.length) w.full += 1;
  s.coins += reward.coins ?? 0;
  s.gems += reward.gems ?? 0;
  const item = reward.album ? giveRandomPiece(g) : null;
  g.events.emit('weekChest', { index: i, item });
  if (reward.xp) g.gainXp(reward.xp);
  else g.touch();
  return { ok: true, reward, item };
}

// --- Festival ---


/** Kurulu festivalin durumu (yoksa null). Yeni festivalde görev sayaçları sıfırdan başlar. */
export function festival(g: Game, t = now()): FestState | null {
  const s = g.state;
  if (s.level < FEST_LEVEL || !festivalOn(s, t)) return null;
  const key = `${festivalKey(t)}:${seasonOf(s, t)}`;
  if (s.fest.key !== key) {
    s.fest = { ...s.fest, key, base: { ...s.counters }, claimed: [], bought: {}, joined: s.fest.joined + 1 };
  }
  return s.fest;
}

export const festivalDef = (g: Game, t = now()) => SEASONS[seasonOf(g.state, t)].festival;

export function festTasks(g: Game, t = now()): FestTask[] {
  const crop = SEASONS[seasonOf(g.state, t)].crop;
  return [
    { key: `got:${crop}`, goal: 24, tokens: 8 },
    { key: 'plant', goal: 25, tokens: 4 },
    { key: 'chop', goal: 12, tokens: 4 },
    { key: 'earn', goal: 1200, tokens: 5 },
    g.boardUnlocked() ? { key: 'order', goal: 5, tokens: 5 } : { key: 'harvest', goal: 60, tokens: 5 },
  ];
}

export function claimFestTask(g: Game, i: number): boolean {
  const f = festival(g);
  const task = festTasks(g)[i];
  if (!f || !task || f.claimed.includes(i) || taskProgress(g.state, f.base, task) < task.goal) return false;
  f.claimed.push(i);
  f.tokens += task.tokens;
  g.events.emit('festTokens', { amount: task.tokens, total: f.tokens });
  g.touch();
  return true;
}

/** Festivalde mevsim ekini hasat edilince jeton. */
export function festHarvest(g: Game, cropId: string): void {
  const f = festival(g);
  if (!f || SEASONS[seasonOf(g.state, now())].crop !== cropId) return;
  f.tokens += FEST_HARVEST_TOKENS;
  g.events.emit('festTokens', { amount: FEST_HARVEST_TOKENS, total: f.tokens });
}

export type FestOffer =
  | { id: string; kind: 'piece'; item: string; cost: number; owned: boolean }
  | { id: string; kind: 'gems' | 'coins'; count: number; cost: number; left: number }
  | { id: string; kind: 'hat'; hat: string; cost: number; owned: boolean };

/** Sayılı tekliflerin festival başına hakkı. */
export const FEST_LIMIT = 3;

export function festOffers(g: Game): FestOffer[] {
  const s = g.state;
  const def = festivalDef(g);
  const set = SET_BY_ID[def.set];
  return [
    ...set.items.map((i): FestOffer => ({ id: `piece:${i.id}`, kind: 'piece', item: i.id, cost: FEST_PRICES.piece, owned: !!s.album.items[i.id] })),
    { id: 'hat', kind: 'hat', hat: def.hat, cost: FEST_PRICES.hat, owned: s.hats.includes(def.hat) },
    { id: 'gems', kind: 'gems', count: FEST_GEMS, cost: FEST_PRICES.gems, left: FEST_LIMIT - (s.fest.bought.gems ?? 0) },
    { id: 'coins', kind: 'coins', count: FEST_COINS, cost: FEST_PRICES.coins, left: FEST_LIMIT - (s.fest.bought.coins ?? 0) },
  ];
}

export function buyFest(g: Game, id: string): { ok: true } | { ok: false; reason: 'locked' | 'empty' | 'no_tokens' } {
  const s = g.state;
  const f = festival(g);
  if (!f) return { ok: false, reason: 'locked' };
  const o = festOffers(g).find((x) => x.id === id);
  if (!o) return { ok: false, reason: 'empty' };
  if ((o.kind === 'piece' || o.kind === 'hat') && o.owned) return { ok: false, reason: 'empty' };
  if ((o.kind === 'gems' || o.kind === 'coins') && o.left <= 0) return { ok: false, reason: 'empty' };
  if (f.tokens < o.cost) return { ok: false, reason: 'no_tokens' };
  f.tokens -= o.cost;
  if (o.kind === 'piece') giveAlbumItem(g, o.item);
  else if (o.kind === 'hat') { s.hats.push(o.hat); s.hat = o.hat; }
  else {
    f.bought[o.kind] = (f.bought[o.kind] ?? 0) + 1;
    if (o.kind === 'gems') s.gems += o.count;
    else s.coins += o.count;
  }
  g.events.emit('festBought', { id });
  g.touch();
  return { ok: true };
}

export function wearHat(g: Game, hat: string): boolean {
  if (!g.state.hats.includes(hat)) return false;
  g.state.hat = hat;
  g.events.emit('hatChanged', { hat });
  g.touch();
  return true;
}

/** Defter rozeti için: alınmayı bekleyen ödül var mı? */
export function pendingRewards(g: Game): number {
  const w = week(g);
  const pts = weekPoints(g);
  let n = g.state.level < WEEK_LEVEL ? 0 : WEEK_CHESTS.filter((need, i) => pts >= need && !w.claimed.includes(i)).length;
  const f = festival(g);
  if (f) n += festTasks(g).filter((t, i) => !f.claimed.includes(i) && taskProgress(g.state, f.base, t) >= t.goal).length;
  return n;
}

