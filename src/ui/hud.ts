import { UPGRADES } from '../data/upgrades';
import type { Game } from '../game/game';
import { basketCapacity, basketCount, upgradeCost, xpToNext } from '../game/rules';

export interface Action {
  id: string;
  icon: string;
  label: string;
  sub?: string;
  style?: 'green' | 'gold' | 'blue';
  disabled?: boolean;
  run(): void;
}

const fmt = (n: number) => n.toLocaleString('tr-TR');

/** Ekrandaki arayüz: üst bar, eylem butonları, bildirimler, dükkân paneli. */
export class Hud {
  readonly root: HTMLElement;
  private el: Record<string, HTMLElement> = {};
  private actionsSig = '';
  private actions: Action[] = [];
  private last = { coins: -1, gems: -1, basket: -1, level: -1 };
  shopOpen = false;
  onShopChange: (() => void) | null = null;

  constructor(root: HTMLElement, private game: Game) {
    this.root = root;
    root.innerHTML = `
      <div class="top">
        <div class="level">
          <div class="level-badge" data-k="level">1</div>
          <div class="xp-bar"><div class="xp-fill" data-k="xpFill"></div><div class="xp-text" data-k="xpText"></div></div>
        </div>
        <div class="pills">
          <div class="pill" data-k="coins"><span class="ic">🪙</span><span data-k="coinsV">0</span></div>
          <div class="pill" data-k="gems"><span class="ic">💎</span><span data-k="gemsV">0</span></div>
          <div class="pill" data-k="basket"><span class="ic">🧺</span><span data-k="basketV">0</span></div>
        </div>
      </div>
      <div class="toast-wrap" data-k="toasts"></div>
      <div class="hint" data-k="hint"></div>
      <div class="actions" data-k="actions"></div>
      <div data-k="floaters"></div>
      <div data-k="modal"></div>
    `;
    root.querySelectorAll<HTMLElement>('[data-k]').forEach((e) => (this.el[e.dataset.k!] = e));
  }

  /** Her karede çağrılır; yalnızca değişen değerleri DOM'a yazar. */
  update(): void {
    const s = this.game.state;
    if (s.coins !== this.last.coins) {
      this.el.coinsV.textContent = fmt(s.coins);
      if (this.last.coins >= 0 && s.coins > this.last.coins) this.bump(this.el.coins);
      this.last.coins = s.coins;
    }
    if (s.gems !== this.last.gems) {
      this.el.gemsV.textContent = fmt(s.gems);
      if (this.last.gems >= 0) this.bump(this.el.gems);
      this.last.gems = s.gems;
    }
    const bc = basketCount(s);
    const cap = basketCapacity(s);
    const bsig = bc * 1000 + cap;
    if (bsig !== this.last.basket) {
      this.el.basketV.textContent = `${bc}/${cap}`;
      this.el.basket.classList.toggle('full', bc >= cap);
      if (this.last.basket >= 0) this.bump(this.el.basket);
      this.last.basket = bsig;
    }
    const need = xpToNext(s.level);
    this.el.level.textContent = String(s.level);
    this.el.xpFill.style.width = `${Math.min(100, (s.xp / need) * 100)}%`;
    this.el.xpText.textContent = `${s.xp}/${need}`;
    if (s.level !== this.last.level) {
      if (this.last.level >= 0) this.bump(this.el.level);
      this.last.level = s.level;
    }
  }

  setActions(title: string, actions: Action[]): void {
    const sig = actions.map((a) => `${a.id}:${a.label}:${a.sub}:${a.disabled}`).join(',') + (title ? '|t' : '');
    this.actions = actions;
    if (sig === this.actionsSig) {
      // Yalnızca başlık (ör. geri sayım) değiştiyse butonları yeniden çizme.
      const t = this.el.actions.querySelector('.ctx-title');
      if (t && t.textContent !== title) t.textContent = title;
      return;
    }
    this.actionsSig = sig;
    const wrap = this.el.actions;
    wrap.innerHTML = '';
    if (title) {
      const t = document.createElement('div');
      t.className = 'ctx-title';
      t.textContent = title;
      wrap.appendChild(t);
    }
    if (!actions.length) return;
    const row = document.createElement('div');
    row.className = 'btn-row';
    actions.forEach((a, i) => {
      const b = document.createElement('button');
      b.className = `act ${a.style ?? ''} ${i < actions.length - 1 ? 'small' : ''} ${a.disabled ? 'disabled' : ''}`;
      b.dataset.action = a.id;
      b.innerHTML = `<span class="ic">${a.icon}</span><span>${a.label}</span>${a.sub ? `<span class="sub">${a.sub}</span>` : ''}`;
      b.style.animationDelay = `${i * 0.05}s`;
      b.addEventListener('click', () => this.actions.find((x) => x.id === a.id)?.run());
      row.appendChild(b);
    });
    wrap.appendChild(row);
  }

  /**
   * Eylem grubunu dünyadaki bir noktanın (ör. tarlanın) üstüne yerleştirir.
   * (x, y) noktası grubun alt-ortasına denk gelir; grup ekran dışına taşmaz.
   */
  placeActions(x: number, y: number): void {
    const wrap = this.el.actions;
    if (!wrap.firstChild) return;
    const w = wrap.offsetWidth;
    const h = wrap.offsetHeight;
    const left = Math.min(Math.max(x - w / 2, 8), window.innerWidth - w - 8);
    const top = Math.min(Math.max(y - h, 8), window.innerHeight - h - 8);
    wrap.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
  }

  /** Klavye kısayolu (E/Boşluk): en sağdaki (ana) eylemi çalıştırır. */
  runPrimary(): void {
    const a = this.actions[this.actions.length - 1];
    if (a) {
      const btn = this.el.actions.querySelector<HTMLElement>(`[data-action="${a.id}"]`);
      if (btn) this.bump(btn);
      a.run();
    }
  }

  toast(text: string, big = false): void {
    const t = document.createElement('div');
    t.className = `toast ${big ? 'big' : ''}`;
    t.textContent = text;
    this.el.toasts.appendChild(t);
    while (this.el.toasts.children.length > 3) this.el.toasts.firstChild!.remove();
    setTimeout(() => t.remove(), 2300);
  }

  floater(x: number, y: number, text: string): void {
    const f = document.createElement('div');
    f.className = 'floater';
    f.textContent = text;
    f.style.left = `${x}px`;
    f.style.top = `${y}px`;
    this.el.floaters.appendChild(f);
    setTimeout(() => f.remove(), 1150);
  }

  hint(text: string): void {
    if (this.el.hint.textContent !== text) this.el.hint.textContent = text;
  }

  shakeBasket(): void {
    this.restartAnim(this.el.basket, 'shake');
  }

  bump(el: HTMLElement): void {
    this.restartAnim(el, 'bump');
  }

  private restartAnim(el: HTMLElement, cls: string): void {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  openShop(onBuy: (id: (typeof UPGRADES)[number]['id']) => void): void {
    this.shopOpen = true;
    const render = () => {
      const s = this.game.state;
      const rows = UPGRADES.map((u) => {
        const lvl = s.upgrades[u.id];
        const max = lvl >= u.maxLevel;
        const cost = upgradeCost(u.id, lvl);
        const cls = max ? 'max' : s.coins >= cost ? '' : 'cant';
        const dots = Array.from({ length: u.maxLevel }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('');
        return `<div class="up-row">
          <div class="up-ic">${u.icon}</div>
          <div class="up-info"><div class="up-name">${u.name}</div><div class="up-desc">${u.desc}</div><div class="dots">${dots}</div></div>
          <button class="buy ${cls}" data-up="${u.id}">${max ? 'MAKS' : `🪙 ${fmt(cost)}`}</button>
        </div>`;
      }).join('');
      this.el.modal.innerHTML = `<div class="modal-back"><div class="panel interactive">
        <div class="panel-head"><span style="width:42px"></span><h2>🛠️ Dükkan</h2><button class="close">✕</button></div>
        ${rows}
      </div></div>`;
      this.el.modal.querySelector('.close')!.addEventListener('click', () => this.closeShop());
      this.el.modal.querySelector('.modal-back')!.addEventListener('click', (e) => {
        if (e.target === e.currentTarget) this.closeShop();
      });
      this.el.modal.querySelectorAll<HTMLButtonElement>('[data-up]').forEach((b) =>
        b.addEventListener('click', () => {
          onBuy(b.dataset.up as (typeof UPGRADES)[number]['id']);
          render();
        }),
      );
    };
    render();
    this.onShopChange?.();
  }

  closeShop(): void {
    this.shopOpen = false;
    this.el.modal.innerHTML = '';
    this.onShopChange?.();
  }
}
