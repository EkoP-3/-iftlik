import { sfx } from '../core/sfx';
import { NPC_NAME, PLAYER_NAME, type Line, type Mood } from '../data/quests';
import { ICONS } from './icons';

const O = '#5a3b28';

/** Nane Nine'nin portresi: duyguya göre göz, ağız ve yanak değişir. */
export function ninePortrait(mood: Mood): string {
  const eyes: Record<Mood, string> = {
    happy: `<path d="M36 58q5-6 10 0M54 58q5-6 10 0" stroke="${O}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`,
    neutral: `<ellipse cx="41" cy="57" rx="3.2" ry="4" fill="${O}"/><ellipse cx="59" cy="57" rx="3.2" ry="4" fill="${O}"/><circle cx="42.2" cy="55.6" r="1.1" fill="#fff"/><circle cx="60.2" cy="55.6" r="1.1" fill="#fff"/>`,
    sad: `<path d="M36 56q5 4 10 1M54 57q5 3 10-1" stroke="${O}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M35 50l8 3M65 50l-8 3" stroke="${O}" stroke-width="2.2" stroke-linecap="round"/><path d="M38 61q-2 5 0 7q2-2 0-7z" fill="#8fd3ff" stroke="#5aa8ff" stroke-width="1"/>`,
    surprised: `<circle cx="41" cy="57" r="5" fill="#fff" stroke="${O}" stroke-width="2.4"/><circle cx="59" cy="57" r="5" fill="#fff" stroke="${O}" stroke-width="2.4"/><circle cx="41" cy="57.5" r="2.4" fill="${O}"/><circle cx="59" cy="57.5" r="2.4" fill="${O}"/>`,
    wink: `<ellipse cx="41" cy="57" rx="3.2" ry="4" fill="${O}"/><circle cx="42.2" cy="55.6" r="1.1" fill="#fff"/><path d="M54 58q5-6 10 0" stroke="${O}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`,
    love: `<path d="M41 62s-6-3.6-6-7.4a3 3 0 016-1 3 3 0 016 1c0 3.8-6 7.4-6 7.4zM59 62s-6-3.6-6-7.4a3 3 0 016-1 3 3 0 016 1c0 3.8-6 7.4-6 7.4z" fill="#ff6b8a"/>`,
  };
  const mouth: Record<Mood, string> = {
    happy: `<path d="M42 70q8 9 16 0z" fill="#c0565f" stroke="${O}" stroke-width="2.2" stroke-linejoin="round"/><path d="M45 73q5 3 10 0" stroke="#ff9eae" stroke-width="2" fill="none"/>`,
    neutral: `<path d="M44 71q6 5 12 0" stroke="${O}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
    sad: `<path d="M45 74q5-4 10 0" stroke="${O}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
    surprised: `<ellipse cx="50" cy="73" rx="4" ry="5" fill="#c0565f" stroke="${O}" stroke-width="2.2"/>`,
    wink: `<path d="M43 70q7 7 14 0" stroke="${O}" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M52 72.5q3 5 5 0" fill="#ff8fa3" stroke="${O}" stroke-width="1.6"/>`,
    love: `<path d="M42 70q8 9 16 0z" fill="#c0565f" stroke="${O}" stroke-width="2.2" stroke-linejoin="round"/>`,
  };
  const blush = mood === 'love' || mood === 'happy' ? 0.95 : mood === 'sad' ? 0.35 : 0.7;
  return `<svg viewBox="0 0 100 100" class="portrait-svg" aria-hidden="true">
    <circle cx="50" cy="56" r="44" fill="#fff3e0"/>
    <path d="M18 100q2-20 32-20t32 20z" fill="#a98be0" stroke="${O}" stroke-width="3"/>
    <path d="M30 92q20 10 40 0" stroke="#7cc97a" stroke-width="7" fill="none" stroke-linecap="round"/>
    <ellipse cx="50" cy="62" rx="23" ry="21" fill="#ffd9bd" stroke="${O}" stroke-width="3"/>
    <path d="M27 58q-3-14 8-20M73 58q3-14-8-20" stroke="${O}" stroke-width="2.6" fill="#f4f1f6"/>
    <ellipse cx="27.5" cy="62" rx="5" ry="9" fill="#f4f1f6" stroke="${O}" stroke-width="2.4"/>
    <ellipse cx="72.5" cy="62" rx="5" ry="9" fill="#f4f1f6" stroke="${O}" stroke-width="2.4"/>
    <path d="M14 44q2-30 36-30t36 30q-36 8-72 0z" fill="#ff5d5d" stroke="${O}" stroke-width="3" stroke-linejoin="round"/>
    <ellipse cx="34" cy="30" rx="5" ry="3.4" fill="#fff8ec"/><ellipse cx="55" cy="24" rx="6" ry="3.8" fill="#fff8ec"/>
    <ellipse cx="72" cy="36" rx="4" ry="2.8" fill="#fff8ec"/><ellipse cx="22" cy="40" rx="3" ry="2" fill="#fff8ec"/>
    <ellipse cx="36" cy="67" rx="5.5" ry="3.4" fill="#ff9eae" opacity="${blush}"/>
    <ellipse cx="64" cy="67" rx="5.5" ry="3.4" fill="#ff9eae" opacity="${blush}"/>
    ${eyes[mood]}
    <circle cx="41" cy="57" r="8" fill="none" stroke="#d9a066" stroke-width="2.2"/>
    <circle cx="59" cy="57" r="8" fill="none" stroke="#d9a066" stroke-width="2.2"/>
    <path d="M49 57h2" stroke="#d9a066" stroke-width="2.2"/>
    <ellipse cx="50" cy="64" rx="2.6" ry="2" fill="#ffb98d"/>
    ${mouth[mood]}
  </svg>`;
}

/** Oyuncu portresi: hasır şapkalı çiftçi. */
export function playerPortrait(): string {
  return `<svg viewBox="0 0 100 100" class="portrait-svg" aria-hidden="true">
    <circle cx="50" cy="56" r="44" fill="#e6f6ff"/>
    <path d="M18 100q2-20 32-20t32 20z" fill="#4a8fe7" stroke="${O}" stroke-width="3"/>
    <ellipse cx="50" cy="60" rx="24" ry="22" fill="#ffd3ad" stroke="${O}" stroke-width="3"/>
    <path d="M28 48q22-12 44 0" fill="#8a5a36" stroke="${O}" stroke-width="2.6"/>
    <ellipse cx="50" cy="42" rx="38" ry="7" fill="#f6d36b" stroke="${O}" stroke-width="3"/>
    <path d="M32 41q0-20 18-20t18 20z" fill="#f6d36b" stroke="${O}" stroke-width="3"/>
    <path d="M32.5 36h35" stroke="#ff6b6b" stroke-width="5"/>
    <ellipse cx="42" cy="60" rx="3.2" ry="4.2" fill="${O}"/><ellipse cx="58" cy="60" rx="3.2" ry="4.2" fill="${O}"/>
    <circle cx="43.2" cy="58.5" r="1.1" fill="#fff"/><circle cx="59.2" cy="58.5" r="1.1" fill="#fff"/>
    <ellipse cx="35" cy="68" rx="5" ry="3" fill="#ff9e9e" opacity=".8"/><ellipse cx="65" cy="68" rx="5" ry="3" fill="#ff9e9e" opacity=".8"/>
    <path d="M44 71q6 6 12 0" stroke="${O}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
  </svg>`;
}

export interface Choice {
  label: string;
  icon?: string;
  style?: 'green' | 'gold' | 'ghost';
}

/**
 * Alt panel diyalog: portre, isim, daktilo yazısı, dokun-devam et, en sonda seçenekler.
 * play() her satırı sırayla gösterir ve seçilen seçeneğin sırasını (yoksa -1) döndürür.
 */
export class Dialog {
  private el: HTMLElement;
  private portrait: HTMLElement;
  private name: HTMLElement;
  private text: HTMLElement;
  private more: HTMLElement;
  private choicesEl: HTMLElement;
  private heartsEl: HTMLElement;
  private typing = 0;
  private full = '';
  private shown = 0;
  private resolveLine: (() => void) | null = null;
  private resolveChoice: ((i: number) => void) | null = null;
  isOpen = false;
  /** Her yeni satırda çağrılır (3B figürün duygusunu oynatmak için). */
  onLine: ((line: Line) => void) | null = null;
  onClose: (() => void) | null = null;

  constructor(parent: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'dialog';
    this.el.innerHTML = `
      <div class="dlg-sheet interactive">
        <div class="dlg-portrait" data-d="portrait"></div>
        <div class="dlg-body">
          <div class="dlg-head"><span class="dlg-name" data-d="name"></span><span class="dlg-hearts" data-d="hearts"></span></div>
          <div class="dlg-text" data-d="text"></div>
          <div class="dlg-choices" data-d="choices"></div>
        </div>
        <div class="dlg-more" data-d="more">▼</div>
      </div>`;
    parent.appendChild(this.el);
    const q = (k: string) => this.el.querySelector<HTMLElement>(`[data-d="${k}"]`)!;
    this.portrait = q('portrait');
    this.name = q('name');
    this.text = q('text');
    this.more = q('more');
    this.choicesEl = q('choices');
    this.heartsEl = q('hearts');
    this.el.querySelector('.dlg-sheet')!.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('.dlg-choice')) return;
      this.advance();
    });
  }

  async play(lines: Line[], opts: { choices?: Choice[]; hearts?: number } = {}): Promise<number> {
    this.isOpen = true;
    this.el.classList.add('open');
    this.setHearts(opts.hearts ?? 0);
    for (let i = 0; i < lines.length; i++) {
      const last = i === lines.length - 1;
      await this.showLine(lines[i], last && !!opts.choices?.length);
      if (last && opts.choices?.length) {
        const pick = await this.ask(opts.choices);
        this.close();
        return pick;
      }
    }
    this.close();
    return -1;
  }

  setHearts(n: number): void {
    const shown = Math.min(5, n % 5 === 0 && n > 0 ? 5 : n % 5);
    const level = Math.floor(n / 5);
    let html = '';
    for (let i = 0; i < 5; i++) html += i < shown ? ICONS.heart : ICONS.heartEmpty;
    this.heartsEl.innerHTML = `${html}${level > 0 ? `<b>+${level * 5}</b>` : ''}`;
    this.heartsEl.title = `Dostluk: ${n}`;
  }

  /** Dokunma / E / Boşluk: yazı akıyorsa tamamla, değilse sonraki satır. */
  advance(): void {
    if (!this.isOpen) return;
    if (this.shown < this.full.length) {
      this.shown = this.full.length;
      this.text.textContent = this.full;
      return;
    }
    const r = this.resolveLine;
    this.resolveLine = null;
    r?.();
  }

  /** Testler / klavye için: n. seçeneği seç. */
  choose(i: number): void {
    const r = this.resolveChoice;
    this.resolveChoice = null;
    r?.(i);
  }

  get hasChoices(): boolean {
    return this.resolveChoice !== null;
  }

  private showLine(line: Line, holdForChoices: boolean): Promise<void> {
    const nine = line.who === 'nine';
    const mood = line.mood ?? 'neutral';
    this.portrait.innerHTML = nine ? ninePortrait(mood) : playerPortrait();
    this.portrait.classList.remove('pop');
    void this.portrait.offsetWidth;
    this.portrait.classList.add('pop');
    this.el.classList.toggle('you', !nine);
    this.name.textContent = nine ? NPC_NAME : PLAYER_NAME;
    this.heartsEl.style.display = nine ? '' : 'none';
    this.choicesEl.innerHTML = '';
    this.more.style.visibility = 'hidden';
    this.full = line.text;
    this.shown = 0;
    this.text.textContent = '';
    this.onLine?.(line);
    cancelAnimationFrame(this.typing);
    let last = performance.now();
    let acc = 0;
    const step = (t: number) => {
      acc += (t - last) / 1000;
      last = t;
      const want = Math.min(this.full.length, Math.floor(acc * 42));
      if (want > this.shown) {
        const ch = this.full[want - 1];
        if (ch && ch !== ' ' && want % 3 === 0 && nine) sfx.talk();
        this.shown = want;
        this.text.textContent = this.full.slice(0, this.shown);
      }
      if (this.shown < this.full.length) this.typing = requestAnimationFrame(step);
      else if (!holdForChoices) this.more.style.visibility = 'visible';
    };
    this.typing = requestAnimationFrame(step);
    return new Promise((res) => {
      if (holdForChoices) {
        // Seçenekler yazı bitince gösterilir; dokunma yalnızca yazıyı tamamlar.
        const wait = () => (this.shown >= this.full.length ? res() : requestAnimationFrame(wait));
        this.resolveLine = () => { this.shown = this.full.length; this.text.textContent = this.full; };
        requestAnimationFrame(wait);
      } else {
        this.resolveLine = res;
      }
    });
  }

  private ask(choices: Choice[]): Promise<number> {
    this.more.style.visibility = 'hidden';
    this.choicesEl.innerHTML = '';
    choices.forEach((c, i) => {
      const b = document.createElement('button');
      b.className = `dlg-choice ${c.style ?? 'green'}`;
      b.dataset.choice = String(i);
      b.innerHTML = `${c.icon ?? ''}<span>${c.label}</span>`;
      b.style.animationDelay = `${i * 0.06}s`;
      b.addEventListener('click', () => { sfx.tap(); this.choose(i); });
      this.choicesEl.appendChild(b);
    });
    return new Promise((res) => { this.resolveChoice = res; });
  }

  close(): void {
    cancelAnimationFrame(this.typing);
    this.isOpen = false;
    this.resolveLine = null;
    this.resolveChoice = null;
    this.el.classList.remove('open');
    this.onClose?.();
  }
}
