/**
 * Günlük ritim:
 * - Giriş takvimi: 7 günlük ödül şeridi. Gün kaçırılırsa sıfırlanmaz, kaldığı yerden devam eder.
 * - Gezgin tüccar Çıngıl: günde iki kez, ikişer saatlik ziyaretle pazarın yanına gelir; her ziyarette 3 teklif.
 * - Hasat Şenliği: her pazartesi 8 görevlik haftalık liste, puan çubuğu ve 3 sandık.
 */
import type { CritterLook } from './guests';
import { taskXp } from './rewards';

export interface LoginReward { coins?: number; gems?: number; wood?: number; album?: boolean }

export const LOGIN_REWARDS: LoginReward[] = [
  { coins: 60 }, { wood: 12 }, { gems: 1 }, { coins: 150 }, { album: true }, { gems: 2 }, { gems: 5, coins: 300 },
];

/** Giriş takvimi seviye 2'de başlar (ilk dersler bölünmesin). */
export const LOGIN_LEVEL = 2;
/** Festivale katılmak için seviye (mevsim ekinleri 6. seviyede açılır). */
export const FEST_LEVEL = 7;
/** Haftalık Hasat Şenliği'nin açıldığı seviye. */
export const WEEK_LEVEL = 10;

/** Tüccar seviye 5'te gelmeye başlar. */
export const TRADER_LEVEL = 5;
/** Ziyaret süresi (saat). */
export const TRADER_HOURS = 2;
export const TRADER_NAME = 'Gezgin Çıngıl';
/** Çıngıl: sırt çantalı, atkılı bir rakun. */
export const TRADER_LOOK: CritterLook = {
  body: 0x9aa4b0, belly: 0xf4f0ea, ear: 'pointy', snout: 'round', tail: 'puff', acc: 'scarf', accColor: 0xffc43d, scale: 0.9, bg: '#eef3ff',
};

/** O günün iki ziyaretinin başlangıç saatleri (gün anahtarından tekrarlanabilir). */
export function traderHours(day: string): [number, number] {
  const h = [...day].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 11);
  return [8 + (h % 4), 16 + ((h >>> 3) % 4)];
}

export type TraderOffer =
  | { kind: 'album'; item: string; coins: number }
  | { kind: 'goods'; item: string; count: number; coins: number }
  | { kind: 'wood'; count: number; coins: number }
  | { kind: 'gems'; count: number; coins: number };

// --- Hasat Şenliği (haftalık) ---

export interface WeekTask {
  /** Sayaç anahtarı (counters): harvest, plant, got:wheat, chop, earn, got:egg, got:milk, order, craft, quest. */
  key: string;
  goal: number;
}

export const WEEK_TASKS = 8;
export const WEEK_TASK_POINTS = 10;
/** Sandıkların puan eşikleri. */
export const WEEK_CHESTS = [30, 50, 80];

export interface WeekChestReward { coins?: number; gems?: number; xp?: number; album?: boolean }

export function weekChestReward(i: number, level: number): WeekChestReward {
  if (i === 0) return { coins: 100 + level * 20, xp: taskXp(level, 2) };
  if (i === 1) return { coins: 150 + level * 25, gems: 3 };
  return { gems: 5, album: true, xp: taskXp(level, 4) };
}

/** Haftanın anahtarı: o haftanın pazartesisinin yerel tarihi. */
export function weekKey(ms: number): string {
  const d = new Date(ms);
  const back = (d.getDay() + 6) % 7; // pazartesi = 0
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - back);
  return `${m.getFullYear()}-${m.getMonth() + 1}-${m.getDate()}`;
}

/** Bir sonraki pazartesiye kalan saniye. */
export function secondsToNextWeek(ms: number): number {
  const d = new Date(ms);
  const back = (d.getDay() + 6) % 7;
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() - back + 7).getTime();
  return Math.max(1, (next - ms) / 1000);
}

/** Görev anahtarının oyuncuya görünen adı. */
export function taskLabel(key: string, goal: number, cropName: (id: string) => string): string {
  if (key.startsWith('got:')) {
    const id = key.slice(4);
    if (id === 'egg') return `${goal} yumurta topla`;
    if (id === 'milk') return `${goal} süt sağ`;
    return `${goal} ${cropName(id).toLocaleLowerCase('tr')} topla`;
  }
  switch (key) {
    case 'harvest': return `${goal} ürün hasat et`;
    case 'plant': return `${goal} kez ekim yap`;
    case 'chop': return `${goal} ağaç kes`;
    case 'earn': return `Pazardan ${goal} altın kazan`;
    case 'order': return `${goal} sipariş teslim et`;
    case 'craft': return `Atölyede ${goal} ürün yap`;
    case 'quest': return `${goal} görev tamamla`;
    default: return key;
  }
}

// --- Festival görevleri ve tezgâhı ---

export interface FestTask extends WeekTask { tokens: number }

/** Festival tezgâhındaki sabit teklifler (albüm parçaları ve şapka festivale göre eklenir). */
export const FEST_PRICES = { piece: 8, gems: 10, coins: 6, hat: 20 };
export const FEST_GEMS = 3;
export const FEST_COINS = 400;
/** Festivalde mevsim ekini her hasat edişte kazanılan jeton. */
export const FEST_HARVEST_TOKENS = 1;
