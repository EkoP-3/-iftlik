import { setLowGraphics } from './surfaces';

/**
 * Otomatik grafik kalitesi. Oyun boyunca kare hızı ölçülür; akıcı değilse kademe kademe hafifler:
 *   0 yüksek · 1 orta (biraz az piksel, ucuz ve iki karede bir yenilenen gölge) · 2 düşük (zemin ayrıntısı ve kontur kapalı) · 3 en hafif
 * Bulunan kademe birkaç gün saklanır: sonraki açılış baştan akıcı başlar. `?gfx=high|mid|low|min` ile elle seçilir.
 */
export type Tier = 0 | 1 | 2 | 3;
export const TIER_NAMES = ['yüksek', 'orta', 'düşük', 'en hafif'] as const;
/** Kademenin piksel oranı sınırı. */
export const TIER_RATIO = [1.5, 1.25, 1.1, 0.85] as const;

const KEY = 'ciftlik.gfx';
const KEEP_MS = 3 * 86400_000;
/** Bunun altı akıcı sayılmaz. */
const SMOOTH_FPS = 48;
const WARMUP_S = 2.5;
const WINDOW_S = 2;

/** Saf karar: bu ölçümden sonra hangi kademe, karar bitti mi? before: ilk düşüşten önceki kademe ve hız. */
export function nextTier(tier: Tier, fps: number, before: { tier: Tier; fps: number } | null): { tier: Tier; done: boolean } {
  if (fps >= SMOOTH_FPS) return { tier, done: false };
  if (tier < 3) return { tier: Math.min(3, tier + (fps < 28 ? 2 : 1)) as Tier, done: false };
  // En hafifte de hızlanmadıysa sınır ekran kartı değil (ör. pil tasarrufu 30 karede tutar): görüntüyü boşuna bozma.
  if (before && fps < before.fps * 1.12) return { tier: before.tier, done: true };
  return { tier, done: true };
}

function start(): { tier: Tier; fixed: boolean } {
  if (typeof location === 'undefined') return { tier: 0, fixed: true }; // birim testi
  const names: Record<string, Tier> = { high: 0, mid: 1, low: 2, min: 3 };
  const forced = names[new URLSearchParams(location.search).get('gfx') ?? ''];
  if (forced !== undefined) return { tier: forced, fixed: true };
  try {
    const [t, at] = JSON.parse(localStorage.getItem(KEY) ?? '[]') as number[];
    if ([0, 1, 2, 3].includes(t) && Date.now() - at < KEEP_MS) return { tier: t as Tier, fixed: false };
  } catch { /* saklama kapalı olabilir */ }
  return { tier: window.matchMedia?.('(pointer: coarse)').matches ? 1 : 0, fixed: false };
}

const first = start();
let tier: Tier = first.tier;
let fixed = first.fixed;
let before: { tier: Tier; fps: number } | null = null;
let warm = 0, span = 0, frames = 0;
setLowGraphics(tier >= 2);

export const qualityTier = (): Tier => tier;

function apply(t: Tier): void {
  tier = t;
  warm = WARMUP_S - 0.7; // yeni kademe otursun, sonra yeniden ölç
  setLowGraphics(t >= 2);
}

/** Her karede gerçek (kırpılmamış) kare süresiyle çağrılır. */
export function watchQuality(rawDt: number): void {
  if (fixed || rawDt <= 0 || rawDt > 0.5) return; // sekme gizlendi ya da duraklama: ölçüme katma
  warm += rawDt;
  if (warm < WARMUP_S) return;
  span += rawDt;
  frames++;
  if (span < WINDOW_S) return;
  const fps = frames / span;
  span = frames = 0;
  const n = nextTier(tier, fps, before);
  if (n.tier > tier) before ??= { tier, fps };
  fixed = n.done;
  if (n.tier === tier) return;
  apply(n.tier);
  try { localStorage.setItem(KEY, JSON.stringify([tier, Date.now()])); } catch { /* sorun değil */ }
}

/** Admin: sıradaki kademe; otomatik ölçüm artık karar vermez. */
export function cycleQuality(): void {
  fixed = true;
  apply(((tier + 1) % 4) as Tier);
}
