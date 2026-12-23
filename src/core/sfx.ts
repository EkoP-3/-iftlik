/** Dosyasız, kodla üretilen minik ses efektleri (Faz 2'de gerçek seslerle değişecek). */
let ctx: AudioContext | null = null;

/** Ses tercihi: kayıttan ayrı tutulur (bu cihazın ayarı; kayıt sıfırlansa da kalır). */
const MUTE_KEY = 'ciftlik.sessiz';
let muted = (() => { try { return localStorage.getItem(MUTE_KEY) === '1'; } catch { return false; } })();

export function unlockAudio(): void {
  if (ctx) { resumeAudio(); return; }
  try {
    ctx = new AudioContext();
  } catch {
    ctx = null;
  }
}

/** Telefon kilitlenip açılınca ya da sekme değişince tarayıcı sesi durdurur; dönünce sürdür. */
export function resumeAudio(): void {
  if (ctx && ctx.state !== 'running') void ctx.resume().catch(() => {});
}

export const isMuted = (): boolean => muted;
export function setMuted(m: boolean): void {
  muted = m;
  try { localStorage.setItem(MUTE_KEY, m ? '1' : '0'); } catch { /* gizli sekme: yalnızca bu oturum */ }
}

/** Art arda hasat zinciri: ara bundan uzunsa (ms) perde başa döner. */
export const HARVEST_CHAIN_MS = 4000;
let chainAt = -Infinity;
let chainStep = 0;
/** Bu hasadın perdesi (yarım ton, 0–12): her tarlada bir yarım ton yükselir, bir oktavda kalır. */
export function harvestStep(t: number): number {
  chainStep = t - chainAt <= HARVEST_CHAIN_MS ? Math.min(12, chainStep + 1) : 0;
  chainAt = t;
  return chainStep;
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
  /** step: yarım ton (bkz. harvestStep). */
  harvest: (step = 0) => {
    const k = 2 ** (step / 12);
    blip(500 * k, 900 * k, 0.12, 'triangle', 0.14);
    blip(700 * k, 1200 * k, 0.12, 'triangle', 0.1, 0.07);
  },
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
  // --- Çevre sesleri: çok kısık, uzaklaştıkça sönen (vol 0–1) ---
  /** Kuş cıvıltısı: iki kısa, ince ıslık. */
  tweet: (vol = 1) => {
    const f = 2300 + Math.random() * 500;
    blip(f, f * 1.12, 0.07, 'sine', 0.022 * vol);
    blip(f * 1.08, f * 0.94, 0.09, 'sine', 0.02 * vol, 0.11);
  },
  /** Kanat: dört hızlı pır pır. */
  flutter: (vol = 1) => { for (let i = 0; i < 4; i++) blip(420, 260, 0.045, 'triangle', 0.022 * vol, i * 0.055); },
  /** Balık: suya "plop". */
  plop: (vol = 1) => { blip(300, 720, 0.09, 'sine', 0.05 * vol); blip(900, 500, 0.08, 'sine', 0.03 * vol, 0.09); },
  /** Cırcır böceği (akşam ve gece): kısacık, ince bir tıkırtı. */
  cricket: (vol = 1) => {
    const f = 3900 + Math.random() * 300;
    for (let i = 0; i < 3; i++) blip(f, f, 0.03, 'sine', 0.008 * vol, i * 0.055);
  },
};
