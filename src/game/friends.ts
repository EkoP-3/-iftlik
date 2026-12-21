/**
 * Faz 5 — Dostluk mantığı. Game'in açık API'si üzerinden çalışır (meta.ts gibi).
 */
import { now } from '../core/time';
import {
  FRIEND_IDS, FRIENDS, HELP, HELP_PLOTS, HELP_TREES, HEART_GEMS, HEART_PTS, heartsFor, isFriend, MAX_HEARTS, PTS, tasteOf,
  type FriendId, type HelpKind, type Taste,
} from '../data/friends';
import { CROP_BY_ID } from '../data/crops';
import { PRODUCTS } from '../data/animals';
import type { Reward } from '../data/quests';
import type { Game } from './game';
import { dayKey, plotPhase, treePhase } from './rules';
import { newFriend, type FriendState, type GameState } from './state';

export function friendState(s: GameState, id: string): FriendState {
  let f = s.friends[id];
  if (!f) f = s.friends[id] = newFriend();
  return f;
}

/** Kalp sayısı (verilen ödüllere göre değil, puana göre). */
export const friendHearts = (s: GameState, id: string): number => heartsFor(s.friends[id]?.pts ?? 0);

export { hasPerk } from '../data/friends';

/** Can dostu (5 kalp) sayısı. */
export const bestFriends = (s: GameState): number => Object.values(s.friends).filter((f) => f.seen >= MAX_HEARTS).length;

/** Sıradaki kalbe ilerleme: [bu kalpteki puan, gereken]. */
export function heartProgress(s: GameState, id: string): { hearts: number; cur: number; need: number } {
  const pts = s.friends[id]?.pts ?? 0;
  const hearts = heartsFor(pts);
  if (hearts >= MAX_HEARTS) return { hearts, cur: 1, need: 1 };
  const from = hearts ? HEART_PTS[hearts - 1] : 0;
  return { hearts, cur: pts - from, need: HEART_PTS[hearts] - from };
}

/** Puan ekler; yeni kalpler checkHearts ile ödüllendirilir. */
export function addFriendPts(g: Game, id: string, pts: number): void {
  if (!isFriend(id) || pts <= 0) return;
  const f = friendState(g.state, id);
  f.pts = Math.min(HEART_PTS[MAX_HEARTS - 1], f.pts + pts);
  g.events.emit('friendPts', { friend: id, pts, total: f.pts });
  checkHearts(g, id);
}

/** Ödülü verilmemiş kalpleri sırayla verir. */
export function checkHearts(g: Game, id: FriendId): void {
  const s = g.state;
  const f = friendState(s, id);
  const hearts = heartsFor(f.pts);
  while (f.seen < hearts) {
    f.seen += 1;
    const h = f.seen;
    const gems = HEART_GEMS[h] ?? 0;
    s.gems += gems;
    let hat: string | null = null;
    if (h === 3 && !s.hats.includes(FRIENDS[id].hat)) {
      hat = FRIENDS[id].hat;
      s.hats.push(hat);
    }
    g.events.emit('friendHeart', { friend: id, hearts: h, gems, hat });
  }
}

/** Bugün sohbet edildi mi? */
export const talkedToday = (s: GameState, id: string): boolean => s.friends[id]?.talk === dayKey(now());
export const giftedToday = (s: GameState, id: string): boolean => s.friends[id]?.gift === dayKey(now());

/** Günlük sohbet hediyesi (2. kalpten; 5. kalpte iki katı). */
export function dailyGift(s: GameState, id: FriendId): Reward | null {
  const seen = s.friends[id]?.seen ?? 0;
  if (seen < 2) return null;
  const k = seen >= MAX_HEARTS ? 2 : 1;
  const d = FRIENDS[id].daily;
  const r: Reward = {};
  for (const key of ['coins', 'gems', 'xp', 'wood'] as const) if (d[key]) r[key] = d[key]! * k;
  return r;
}

/** Günün ilk sohbeti: puan ve (varsa) günlük hediye. Bugün zaten konuşulduysa null. */
export function talkDaily(g: Game, id: string): { gift: Reward | null } | null {
  if (!isFriend(id)) return null;
  const s = g.state;
  const f = friendState(s, id);
  const day = dayKey(now());
  if (f.talk === day) return null;
  f.talk = day;
  const gift = dailyGift(s, id);
  if (gift) {
    s.coins += gift.coins ?? 0;
    s.gems += gift.gems ?? 0;
    s.wood += gift.wood ?? 0;
  }
  addFriendPts(g, id, PTS.talk);
  if (gift?.xp) g.addXp(gift.xp);
  g.touch();
  return { gift };
}

/** Hediye edilebilir eşyalar (sepetteki ürünler). */
export function giftable(s: GameState): string[] {
  return Object.entries(s.basket).filter(([id, n]) => n > 0 && (CROP_BY_ID[id] || PRODUCTS[id])).map(([id]) => id);
}

export type GiftFail = 'not_friend' | 'given' | 'none';

/** Günde bir hediye. */
export function giveGift(g: Game, id: string, item: string): { ok: true; taste: Taste; pts: number; first: boolean } | { ok: false; reason: GiftFail } {
  if (!isFriend(id)) return { ok: false, reason: 'not_friend' };
  const s = g.state;
  const f = friendState(s, id);
  const day = dayKey(now());
  if (f.gift === day) return { ok: false, reason: 'given' };
  if (!(s.basket[item] > 0)) return { ok: false, reason: 'none' };
  s.basket[item] -= 1;
  if (s.basket[item] <= 0) delete s.basket[item];
  f.gift = day;
  const taste = tasteOf(id, item);
  const first = !f.known.includes(item);
  if (first) f.known.push(item);
  const pts = PTS[taste];
  g.events.emit('gifted', { friend: id, item, taste });
  addFriendPts(g, id, pts);
  g.touch();
  return { ok: true, taste, pts, first };
}

export interface HelpResult {
  friend: FriendId;
  kind: HelpKind;
  /** Sepete giren ürünler. */
  items: Record<string, number>;
  wood: number;
  /** Hasat edilen tarlalar / kesilen ağaçlar (efekt için). */
  plots: number[];
  trees: number[];
  replanted: number;
}

/** Bugün yardım edebilir mi (can dostu ve bugün etmedi)? */
export const canHelp = (s: GameState, id: FriendId): boolean => (s.friends[id]?.seen ?? 0) >= MAX_HEARTS && s.friends[id]?.help !== dayKey(now());

/**
 * Can dostu işe yardım eder: olgun tarlaları hasat edip yeniden eker, ağaç keser ya da hayvan ürünlerini toplar.
 * Yapacak iş yoksa (ya da sepet doluysa) hak harcanmaz, sonra yeniden denenir.
 */
export function tryHelp(g: Game, id: FriendId): HelpResult | null {
  const s = g.state;
  if (!canHelp(s, id)) return null;
  const t = now();
  const kind = HELP[id].kind;
  const r: HelpResult = { friend: id, kind, items: {}, wood: 0, plots: [], trees: [], replanted: 0 };
  const got = (item: string, n: number) => { if (n > 0) r.items[item] = (r.items[item] ?? 0) + n; };
  if (kind === 'harvest') {
    for (let i = 0; i < s.plots.length && r.plots.length < HELP_PLOTS; i++) {
      const ph = plotPhase(s, s.plots[i], t);
      if (ph.kind !== 'ripe') continue;
      const h = g.harvest(i);
      if (!h.ok) break; // sepet dolu
      got(h.cropId, h.amount);
      r.plots.push(i);
      // Boşalan tarlaya aynı tohumu eker (parası yetiyorsa).
      if (h.left === 0 && g.plant(i, h.cropId).ok) r.replanted += 1;
    }
  } else if (kind === 'chop') {
    for (let i = 0; i < s.trees.length && r.trees.length < HELP_TREES; i++) {
      if (treePhase(s, s.trees[i], t).kind !== 'standing') continue;
      for (let k = 0; k < 10; k++) {
        const c = g.chopHit(i);
        if (!c.ok) break;
        if (c.felled) { r.wood += c.wood; r.trees.push(i); break; }
      }
    }
  } else {
    const e = g.collectEggs();
    if (e.ok) got('egg', e.amount);
    s.dairy.cows.forEach((_, i) => {
      const m = g.collectMilk(i);
      if (m.ok) got('milk', m.amount);
    });
  }
  if (!Object.keys(r.items).length && !r.wood) return null;
  friendState(s, id).help = dayKey(t);
  g.events.emit('friendHelped', { friend: id });
  g.touch();
  return r;
}

/** Bütün can dostlarının bugünkü yardımları (yapacak iş olanlar). */
export function runHelpers(g: Game): HelpResult[] {
  const out: HelpResult[] = [];
  for (const id of FRIEND_IDS) {
    const r = tryHelp(g, id);
    if (r) out.push(r);
  }
  return out;
}

/** Admin: bir sonraki kalbe atla. */
export function adminHeart(g: Game, id: string): void {
  if (!isFriend(id)) return;
  const f = friendState(g.state, id);
  const h = heartsFor(f.pts);
  if (h >= MAX_HEARTS) return;
  addFriendPts(g, id, HEART_PTS[h] - f.pts);
  g.touch();
}

/** Admin: bugünkü sohbet ve hediye hakkını yeniler. */
export function adminResetGifts(g: Game): void {
  for (const f of Object.values(g.state.friends)) {
    f.talk = '';
    f.gift = '';
    delete f.help;
  }
  g.touch();
}
