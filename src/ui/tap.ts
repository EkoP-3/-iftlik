/** Bu süre (ms) içindeki ikinci dokunuş, parmağın altında yeni beliren bir düğmeye gitmez. */
export const GHOST_MS = 350;
/** Elmas harcayan düğme için daha uzun: art arda E ya da çift dokunuş elmas yakmasın. */
export const COSTLY_MS = 900;

/**
 * Art arda dokunma koruması. Düğmeler iş bitince yer değiştirir ("Ek" → "Hızlandır"); çift dokunuşun ikincisi
 * oyuncunun görmediği yeni düğmeye denk gelirse sayılmaz. Aynı düğmeye art arda basmak (balta, "Ek") serbesttir.
 */
export class TapGuard {
  private lastId = '';
  private lastAt = -Infinity;

  /** Dokunuş sayılsın mı? Sayılıyorsa kaydedilir. */
  accept(id: string, t: number, costly = false): boolean {
    if (id !== this.lastId && t - this.lastAt < (costly ? COSTLY_MS : GHOST_MS)) return false;
    this.lastId = id;
    this.lastAt = t;
    return true;
  }
}
