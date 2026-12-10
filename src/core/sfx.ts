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
  /** Balta vuruşu: tok bir "tak". */
  chop: () => { blip(180, 90, 0.09, 'square', 0.09); blip(900, 300, 0.05, 'triangle', 0.06); },
  /** Ağaç devrilişi: alçalan gürültü + yere düşme. */
  fell: () => { blip(420, 80, 0.45, 'sawtooth', 0.05); blip(110, 50, 0.3, 'sine', 0.22, 0.35); },
  /** Konuşma baloncuğu: yazı aktıkça tatlı, rastgele perdeli minik sesler. */
  talk: () => { const f = 520 + Math.random() * 180; blip(f, f * 1.08, 0.05, 'sine', 0.05); },
  door: () => { blip(260, 380, 0.15, 'triangle', 0.08); blip(520, 700, 0.12, 'sine', 0.06, 0.1); },
  reward: () => [659, 784, 988, 1319, 1568].forEach((f, i) => blip(f, f, 0.2, 'triangle', 0.1, i * 0.08)),
  /** Tavuk gıdaklaması: iki kısa, kırık "gıt-gıdak". */
  cluck: () => { blip(880, 620, 0.07, 'square', 0.035); blip(1050, 700, 0.1, 'square', 0.035, 0.09); blip(760, 560, 0.08, 'square', 0.03, 0.22); },
  heart: () => { blip(700, 1100, 0.14, 'sine', 0.1); blip(900, 1400, 0.16, 'sine', 0.08, 0.1); },
  /** İnek: alçak, yumuşak bir "möö". */
  moo: () => { blip(150, 190, 0.22, 'sawtooth', 0.045); blip(190, 120, 0.45, 'sawtooth', 0.05, 0.2); blip(300, 240, 0.5, 'sine', 0.05, 0.2); },
  /** Süt sağma: iki minik "fış". */
  squirt: () => { blip(1400, 2200, 0.05, 'triangle', 0.04); blip(1300, 2000, 0.05, 'triangle', 0.035, 0.12); },
  /** Misafir konuşması (Nine'den farklı tınıda). */
  chirp: () => { const f = 760 + Math.random() * 260; blip(f, f * 1.15, 0.045, 'triangle', 0.04); },
  /** Oyuncunun konuşması: daha alçak, yumuşak. */
  chat: () => { const f = 380 + Math.random() * 120; blip(f, f * 1.05, 0.05, 'sine', 0.035); },
};
