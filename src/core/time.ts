/** Oyun saati. Tüm süreler gerçek zamanlıdır (Unix ms); test ve debug için ileri sarılabilir. */
let offsetMs = 0;
/** Son okunan oyun saati. */
let lastMs = 0;

/**
 * Oyun saati geri gitmez: telefonun saati oyun açıkken geri alınırsa (yanlış saat düzeltilince) aradaki fark eklenir.
 * Yoksa ekili tarla ve atölye saatlerce "büyüyor"da kalırdı. Küçük düzeltmeler (1 dakikaya kadar) olduğu gibi geçer.
 */
export function now(): number {
  let t = Date.now() + offsetMs;
  if (t < lastMs - 60_000) {
    offsetMs += lastMs - t;
    t = lastMs;
  }
  lastMs = Math.max(lastMs, t);
  return t;
}

/** Kayıttan gelen ofseti kurar (ileri sarılmış saat oyundan çıkıp girince geri gitmesin). */
export function setOffset(ms: number): void {
  offsetMs = Math.max(0, Number.isFinite(ms) ? ms : 0);
  lastMs = 0;
}

export function getOffset(): number {
  return offsetMs;
}

/** Debug/test: saati ileri sarar. */
export function skipTime(seconds: number): void {
  offsetMs += seconds * 1000;
}

/** Kısa süre yazısı. Aradaki boşluk bölünmez: "1dk 25sn" iki satıra ayrılmaz. */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds));
  if (s < 60) return `${s}sn`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m < 60) return r ? `${m}dk\u00a0${r}sn` : `${m}dk`;
  const h = Math.floor(m / 60);
  if (h >= 24) return h % 24 ? `${Math.floor(h / 24)} gün\u00a0${h % 24}sa` : `${h / 24} gün`;
  return m % 60 ? `${h}sa\u00a0${m % 60}dk` : `${h}sa`;
}
