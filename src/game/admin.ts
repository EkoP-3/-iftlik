/**
 * Admin paneli işlemleri (iki kayıtta da açık): seviye, kaynak, görev kısayolları.
 * Saat ileri sarma main.ts'te (kayda yazılan ofsetle) yapılır.
 */
import { STORY_QUESTS } from '../data/quests';
import type { Game, GiverId } from './game';
import { xpToNext } from './rules';

export const MAX_ADMIN_LEVEL = 30;

/** Seviyeyi değiştirir. Yukarı çıkış XP ile yapılır: kümes, pano, misafir gibi açılımlar olaylarla gelir. */
export function levelTo(g: Game, target: number): void {
  const s = g.state;
  const t = Math.max(1, Math.min(MAX_ADMIN_LEVEL, Math.round(target)));
  if (t > s.level) {
    while (s.level < t) g.gainXp(Math.max(1, xpToNext(s.level) - s.xp));
  } else if (t < s.level) {
    s.level = t;
    s.xp = 0;
    g.touch();
  }
}

export function give(g: Game, r: { coins?: number; gems?: number; wood?: number; hearts?: number }): void {
  const s = g.state;
  s.coins += r.coins ?? 0;
  s.gems += r.gems ?? 0;
  s.wood += r.wood ?? 0;
  s.hearts += r.hearts ?? 0;
  g.touch();
}

/** Açık her ekinden (ve kümes / mandıra varsa yumurta / süt) sepete n tane ekler. */
export function fillBasket(g: Game, n = 5): void {
  const s = g.state;
  const ids = g.availableCrops().map((c) => c.id);
  if (s.coop.level > 0) ids.push('egg');
  if (s.dairy.cows.length) ids.push('milk');
  for (const id of ids) s.basket[id] = (s.basket[id] ?? 0) + n;
  g.touch();
}

export function emptyBasket(g: Game): void {
  g.state.basket = {};
  g.touch();
}

/** Görev verenin şu anki görevini "ödül hazır" yapar (verilmemişse önce kabul eder). */
export function questReady(g: Game, giver: GiverId = 'nine'): boolean {
  const st = g.questState(giver);
  if (st.status === 'new' && !g.acceptQuest(giver).ok) return false;
  st.status = 'ready';
  g.touch();
  return true;
}

/** Nine'nin hikâyesinde bir sonraki göreve atlar (ödülsüz). */
export function storySkip(g: Game): boolean {
  const st = g.questState('nine');
  if (st.index >= STORY_QUESTS.length) return false;
  st.index += 1;
  st.status = 'new';
  st.cur = undefined;
  st.progress = 0;
  st.base = { ...g.state.counters };
  g.touch();
  return true;
}

/** Bugünkü rica haklarını yeniler (Nine ve misafirler). */
export function resetDaily(g: Game): void {
  for (const giver of g.givers()) g.questState(giver).done = 0;
  g.touch();
}
