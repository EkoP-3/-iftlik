/** Oyun saati. Tüm süreler gerçek zamanlıdır (Unix ms); test ve debug için ileri sarılabilir. */
let offsetMs = 0;

export function now(): number {
  return Date.now() + offsetMs;
}

/** Kayıttan gelen ofseti kurar (ileri sarılmış saat oyundan çıkıp girince geri gitmesin). */
export function setOffset(ms: number): void {
  offsetMs = Math.max(0, Number.isFinite(ms) ? ms : 0);
}

export function getOffset(): number {
  return offsetMs;
}

/** Debug/test: saati ileri sarar. */
export function skipTime(seconds: number): void {
  offsetMs += seconds * 1000;
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds));
  if (s < 60) return `${s}sn`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m < 60) return r ? `${m}dk ${r}sn` : `${m}dk`;
  const h = Math.floor(m / 60);
  if (h >= 24) return h % 24 ? `${Math.floor(h / 24)} gün ${h % 24}sa` : `${h / 24} gün`;
  return m % 60 ? `${h}sa ${m % 60}dk` : `${h}sa`;
}
