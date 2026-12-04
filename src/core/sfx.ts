/** Dosyasız, kodla üretilen minik ses efektleri (Faz 2'de gerçek seslerle değişecek). */
let ctx: AudioContext | null = null;
let muted = false;

export function unlockAudio(): void {
  if (ctx) return;
  try {
    ctx = new AudioContext();
  } catch {
    ctx = null;
  }
}

export function setMuted(m: boolean): void {
  muted = m;
}

function blip(freqFrom: number, freqTo: number, dur: number, type: OscillatorType = 'sine', vol = 0.15, delay = 0): void {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, t0);
  osc.frequency.exponentialRampToValueAtTime(freqTo, t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  plant: () => blip(320, 160, 0.16, 'sine', 0.18),
  harvest: () => { blip(500, 900, 0.12, 'triangle', 0.14); blip(700, 1200, 0.12, 'triangle', 0.1, 0.07); },
  coin: () => { blip(988, 988, 0.08, 'square', 0.05); blip(1319, 1319, 0.22, 'square', 0.05, 0.08); },
  buy: () => { blip(523, 523, 0.1, 'triangle', 0.12); blip(659, 659, 0.1, 'triangle', 0.12, 0.09); blip(784, 784, 0.2, 'triangle', 0.12, 0.18); },
  error: () => blip(200, 120, 0.18, 'sawtooth', 0.06),
  levelUp: () => [523, 659, 784, 1047].forEach((f, i) => blip(f, f, 0.18, 'triangle', 0.12, i * 0.1)),
  tap: () => blip(600, 500, 0.05, 'sine', 0.08),
};
