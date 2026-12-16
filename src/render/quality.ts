import { setLowGraphics } from './surfaces';

/**
 * Otomatik grafik kalitesi: açılıştan 3 sn sonra 4 sn boyunca kare hızı ölçülür; saniyede 24 karenin
 * altındaysa zemin ayrıntısı kapatılır. `?gfx=low` ya da `?gfx=high` ile elle seçilebilir.
 */
const forced = new URLSearchParams(location.search).get('gfx');
if (forced === 'low') setLowGraphics(true);

const WARMUP_S = 3;
const WINDOW_S = 4;
const MIN_FPS = 24;
let elapsed = 0;
let measured = 0;
let frames = 0;
let decided = forced === 'low' || forced === 'high';

/** Her karede gerçek (kırpılmamış) kare süresiyle çağrılır. */
export function watchQuality(rawDt: number): void {
  if (decided) return;
  if (rawDt <= 0 || rawDt > 0.5) return; // sekme gizlendi ya da duraklama: ölçüme katma
  elapsed += rawDt;
  if (elapsed < WARMUP_S) return;
  measured += rawDt;
  frames++;
  if (measured < WINDOW_S) return;
  decided = true;
  if (frames / measured < MIN_FPS) setLowGraphics(true);
}

/** Elle seçim yapıldı: otomatik ölçüm artık karar vermez. */
export function lockQuality(): void {
  decided = true;
}
