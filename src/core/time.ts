/** Oyun saati. Tüm süreler gerçek zamanlıdır (Unix ms); test ve debug için ileri sarılabilir. */
let offsetMs = 0;

export function now(): number {
  return Date.now() + offsetMs;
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
  return `${h}sa ${m % 60}dk`;
}
