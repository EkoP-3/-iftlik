/**
 * Admin paneli işlemleri (yalnız Test kaydında): seviye, kaynak, görev kısayolları.
 * Saat ileri sarma main.ts'te (kayda yazılan ofsetle) yapılır.
 */
import { now } from '../core/time';
import { MASTERY_ITEMS, masteryGoals } from '../data/mastery';
import { STORY_QUESTS } from '../data/quests';
import type { SeasonId } from '../data/seasons';
import { WEARABLE_IDS } from '../data/wearables';
import type { Game, GiverId } from './game';
import type { GameState } from './state';
import { festival, festTasks, week } from './meta';
import { xpToNext } from './rules';

export const MAX_ADMIN_LEVEL = 45;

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

// --- Faz 4: uzun vadeli sistemler ---

/** Nadir eşya her işte düşsün (aç/kapa). */
export function toggleLuck(g: Game): boolean {
  g.state.luck = !g.state.luck;
  g.touch();
  return g.state.luck;
}

/** Bütün ürünleri bir sonraki ustalık yıldızına taşır. */
export function masteryUp(g: Game): void {
  const c = g.state.counters;
  for (const id of MASTERY_ITEMS) {
    const n = c[`got:${id}`] ?? 0;
    const next = masteryGoals(id).find((goal) => goal > n);
    if (next !== undefined) c[`got:${id}`] = next;
  }
  g.touch();
}

/** Haftanın Hasat Şenliği görevlerini bitirir. */
export function weekDone(g: Game): void {
  const w = week(g);
  for (const t of w.tasks) w.base[t.key] = (g.state.counters[t.key] ?? 0) - t.goal;
  g.touch();
}

/** Yeni bir Hasat Şenliği listesi kurar (haftayı ilerletmiş gibi). */
export function newWeek(g: Game): void {
  g.state.week.id = '';
  week(g, now() + 7 * 86400000);
  g.touch();
}

/** Tüccarı 30 dakikalığına çağırır. */
export function callTrader(g: Game): void {
  g.state.trader.until = now() + 30 * 60 * 1000;
  g.touch();
}

/** Giriş ödülünü yeniden alınabilir yapar. */
export function resetLogin(g: Game): void {
  g.state.login.day = '';
  g.touch();
}

const SEASON_CYCLE: (SeasonId | null)[] = [null, 'spring', 'summer', 'autumn', 'winter'];
/** Mevsimi sırayla değiştirir: takvim → ilkbahar → yaz → sonbahar → kış → takvim. */
export function cycleSeason(g: Game): SeasonId | null {
  const cal = g.state.cal;
  cal.season = SEASON_CYCLE[(SEASON_CYCLE.indexOf(cal.season) + 1) % SEASON_CYCLE.length];
  g.touch();
  return cal.season;
}

/** Festivali sırayla: takvim → açık → kapalı → takvim. */
export function cycleFestival(g: Game): boolean | null {
  const cal = g.state.cal;
  cal.fest = cal.fest === null ? true : cal.fest ? false : null;
  g.touch();
  return cal.fest;
}

/**
 * Test: tanışılmış her görev verene (Nine dahil) henüz giymediği sıradaki örgü hediyeyi giydirir
 * (atkı → bere → eldiven → patik). Hepsi giyildiyse hepsini çıkarır.
 */
export function wearNext(g: Game): void {
  const s = g.state;
  const who = ['nine', ...g.arrivedGuests()];
  const all = who.every((w) => WEARABLE_IDS.every((x) => s.worn[w]?.includes(x)));
  for (const w of who) {
    if (all) {
      s.worn[w] = [];
      g.events.emit('wearableOn', { who: w, item: 'scarf' });
      continue;
    }
    const next = WEARABLE_IDS.find((x) => !s.worn[w]?.includes(x));
    if (!next) continue;
    (s.worn[w] ??= []).push(next);
    g.events.emit('wearableOn', { who: w, item: next });
  }
  g.touch();
}

/** Festival görevlerini bitirir ve 20 jeton verir. */
export function festDone(g: Game): boolean {
  const f = festival(g);
  if (!f) return false;
  for (const t of festTasks(g)) f.base[t.key] = (g.state.counters[t.key] ?? 0) - t.goal;
  f.tokens += 20;
  g.touch();
  return true;
}

/**
 * Admin'in kalıcı ayarlarını geri alır (zorlanmış mevsim / festival, garantili nadir eşya, çağrılmış tüccar).
 * Asıl kayıtta admin paneli yoktur; önceden açılmış bir ayar orada kapatılamadan kalmasın. İlerlemeye dokunmaz.
 */
export function clearOverrides(s: GameState): void {
  s.luck = false;
  s.cal.season = null;
  s.cal.fest = null;
  s.trader.until = 0;
}
