import { formatDuration, now } from '../core/time';
import { COOP_LEVELS, COOP_MAX_LEVEL } from '../data/animals';
import { GUEST_BY_ID } from '../data/guests';
import { CUSTOMERS, DAILY_ORDER_GOAL, KIND_INFO, ORDER_NOTES, chestReward } from '../data/orders';
import { dative, itemLabel } from '../data/quests';
import { UPGRADES } from '../data/upgrades';
import type { Game, GiverId } from '../game/game';
import { basketCapacity, basketCount, upgradeCost, xpToNext } from '../game/rules';
import { critterPortrait, ninePortrait } from './dialog';
import { cropIcon, ICONS, type IconName } from './icons';

const UP_ICONS: Record<string, IconName> = { speed: 'bolt', basket: 'basket', growth: 'sprout', yield: 'star' };

export interface Action {
  id: string;
  icon: string;
  label: string;
  sub?: string;
  style?: 'green' | 'gold' | 'blue' | 'pink';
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
  private last = { coins: -1, gems: -1, basket: -1, level: -1, wood: -1 };
  private questSig = '';
  private questsVisible = true;
  shopOpen = false;
  /** Sipariş panosu açıkken: değişince yeniden çizilir, sayaçlar her karede güncellenir. */
  private boardRender: (() => void) | null = null;
  private boardSig = '';
  onShopChange: (() => void) | null = null;

  constructor(root: HTMLElement, private game: Game) {
    this.root = root;
    root.innerHTML = `
      <div class="top">
        <div class="left-col">
          <div class="level">
            <div class="level-badge" data-k="level">1</div>
            <div class="xp-bar"><div class="xp-fill" data-k="xpFill"></div><div class="xp-text" data-k="xpText"></div></div>
          </div>
          <div class="quest-list" data-k="quest"></div>
        </div>
        <div class="pills">
          <div class="pill" data-k="coins"><span class="ic">${ICONS.coin}</span><span data-k="coinsV">0</span></div>
          <div class="pill" data-k="gems"><span class="ic">${ICONS.gem}</span><span data-k="gemsV">0</span></div>
          <div class="pill" data-k="wood"><span class="ic">${ICONS.wood}</span><span data-k="woodV">0</span></div>
          <div class="pill" data-k="basket"><span class="ic">${ICONS.basket}</span><span data-k="basketV">0</span></div>
        </div>
      </div>
      <div class="fade" data-k="fade"></div>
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
    if (s.wood !== this.last.wood) {
      this.el.woodV.textContent = fmt(s.wood);
      if (this.last.wood >= 0) this.bump(this.el.wood);
      this.last.wood = s.wood;
    }
    this.updateQuest();
    this.updateTimers();
    if (this.boardRender) {
      if (this.boardSignature() !== this.boardSig) this.boardRender();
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

  /** Mantar evin içinde görev kartları gizlenir (Nine zaten karşında). */
  setQuestsVisible(v: boolean): void {
    if (v === this.questsVisible) return;
    this.questsVisible = v;
    this.el.quest.classList.toggle('hidden', !v);
  }

  /** Görev verenin kısa adı ve portresi. */
  private giverFace(g: GiverId, mood: 'happy' | 'love'): { name: string; face: string } {
    if (g === 'nine') return { name: 'Nane Nine', face: ninePortrait(mood) };
    const d = GUEST_BY_ID[g];
    return { name: d.name, face: critterPortrait(d.look, mood) };
  }

  /**
   * Sol üstteki görev kartları: Nine her zaman, misafirler yalnızca bir şey isterken görünür.
   * Nine'nin kartında bugünkü görev hakkı (3 nokta) gösterilir.
   */
  private updateQuest(): void {
    const game = this.game;
    const cards: { sig: string; html: string }[] = [];
    for (const g of game.givers()) {
      const status = game.giverStatus(g);
      const nine = g === 'nine';
      if (!nine && (status === 'locked' || status === 'resting')) continue;
      const q = game.quest(g);
      const { progress, count } = game.questProgress(g);
      const deliver = game.deliverable(g);
      const early = status === 'new' && game.doneEarly(g);
      const { name, face } = this.giverFace(g, status === 'ready' || deliver || early ? 'love' : 'happy');
      let title: string, extra = '', cls = '';
      if (status === 'resting') {
        title = 'Bugünlük bu kadar! Yarın yine gel';
        extra = `<b class="q-badge moon">${ICONS.moon}</b>`;
        cls = 'wait';
      } else if (status === 'locked') {
        title = `Seviye ${q.minLevel} olunca Nine'ye uğra`;
        cls = 'wait';
      } else if (status === 'new') {
        title = early ? `${name} seni bekliyor: sürpriz var!` : `${name} seni çağırıyor`;
        extra = early ? `<b class="q-badge gift">${ICONS.gift}</b>` : '<b class="q-badge">!</b>';
        cls = 'new';
      } else if (status === 'ready' || deliver) {
        title = deliver ? `Hazır! ${dative(name)} götür` : `Tamam! Ödül için ${dative(name)} dön`;
        extra = `<b class="q-badge gift">${ICONS.gift}</b>`;
        cls = 'ready';
      } else {
        title = q.title;
      }
      // Seçmeli görevde çubuk, daha çok dolan seçeneği gösterir.
      let label = `${progress}/${count}`;
      if (q.goal.type === 'deliver' && q.goal.alt && status === 'active') {
        const b = game.state.basket, a = q.goal.alt;
        const haveA = b[q.goal.crop] ?? 0, haveB = b[a.crop] ?? 0;
        label = haveB / a.count > haveA / q.goal.count ? `${Math.min(haveB, a.count)}/${a.count} ${itemLabel(a.crop)}` : `${Math.min(haveA, q.goal.count)}/${q.goal.count} ${itemLabel(q.goal.crop)}`;
      }
      const bar = status === 'active'
        ? `<div class="q-bar"><i style="width:${Math.round((progress / count) * 100)}%"></i><span>${label}</span></div>` : '';
      const bonus = status === 'active' && game.bonusLeft(g) !== null;
      const timer = bonus ? `<div class="q-timer" data-timer="${g}">${ICONS.clock}<b></b><span>${q.bonus!.reward.gems ? ICONS.gem : ICONS.coin}</span></div>` : '';
      const st = nine ? game.questState('nine') : null;
      const limit = game.dailyLimit(g);
      const dots = st && status !== 'locked'
        ? `<div class="q-day" title="Bugünkü ricalar">${Array.from({ length: limit }, (_, i) => `<i class="${i < st.done ? 'on' : ''}"></i>`).join('')}</div>` : '';
      cards.push({
        sig: `${g}:${q.id}:${status}:${label}:${deliver}:${early}:${st?.done ?? ''}:${bonus}`,
        html: `<div class="quest-card ${cls} ${nine ? '' : 'mini'}" data-giver="${g}"><div class="q-face">${face}</div>
          <div class="q-body"><div class="q-title">${title}</div>${bar}${timer}${dots}</div>${extra}</div>`,
      });
    }
    // Ekran kalabalık olmasın: telefonda en fazla 3, geniş ekranda 4 kart.
    const shown = cards.slice(0, window.innerWidth < 600 ? 3 : 4);
    const sig = shown.map((c) => c.sig).join('|');
    if (sig === this.questSig) return;
    const prev = new Map(this.questSig.split('|').map((x) => [x.split(':')[0], x]));
    const first = this.questSig === '';
    this.questSig = sig;
    this.el.quest.innerHTML = shown.map((c) => c.html).join('');
    if (first) return;
    shown.forEach((c) => {
      if (prev.get(c.sig.split(':')[0]) === c.sig) return;
      const el = this.el.quest.querySelector<HTMLElement>(`[data-giver="${c.sig.split(':')[0]}"]`);
      if (el) this.bump(el);
    });
  }

  /** Süreli bonus sayaçları ve paneldeki geri sayımlar (kart yeniden çizilmeden). */
  private updateTimers(): void {
    this.el.quest.querySelectorAll<HTMLElement>('[data-timer]').forEach((el) => {
      const left = this.game.bonusLeft(el.dataset.timer!);
      const b = el.querySelector('b')!;
      const txt = left === null ? '' : formatDuration(left);
      if (b.textContent !== txt) b.textContent = txt;
      el.classList.toggle('hurry', left !== null && left < 60);
    });
    if (this.boardRender) {
      const t = now();
      this.el.modal.querySelectorAll<HTMLElement>('[data-at]').forEach((el) => {
        const txt = formatDuration(Math.max(0, (+el.dataset.at! - t) / 1000));
        if (el.textContent !== txt) el.textContent = txt;
      });
    }
  }

  /** Ekranı kısa süre karartıp ortada bir iş yapar (sahne geçişi). */
  fade(mid: () => void): Promise<void> {
    const f = this.el.fade;
    return new Promise((res) => {
      f.classList.add('on');
      setTimeout(() => {
        mid();
        requestAnimationFrame(() => {
          f.classList.remove('on');
          setTimeout(res, 260);
        });
      }, 260);
    });
  }

  /** Ekrandaki bir noktadan sağ üstteki göstergeye simge uçurur (ör. odun tahtaları). */
  flyToPill(pill: 'wood' | 'coins' | 'gems', x: number, y: number, count: number): void {
    const target = this.el[pill].querySelector('.ic')!.getBoundingClientRect();
    const tx = target.left + target.width / 2, ty = target.top + target.height / 2;
    const icon = pill === 'wood' ? ICONS.wood : pill === 'coins' ? ICONS.coin : ICONS.gem;
    for (let i = 0; i < count; i++) {
      const d = document.createElement('div');
      d.className = 'flyer';
      d.innerHTML = icon;
      d.style.left = `${x}px`;
      d.style.top = `${y}px`;
      this.el.floaters.appendChild(d);
      const ox = (Math.random() - 0.5) * 70, oy = -30 - Math.random() * 50;
      const anim = d.animate([
        { transform: 'translate(-50%,-50%) scale(0.4)', opacity: 0 },
        { transform: `translate(calc(-50% + ${ox}px), calc(-50% + ${oy}px)) scale(1.25) rotate(${ox / 3}deg)`, opacity: 1, offset: 0.3 },
        { transform: `translate(calc(-50% + ${tx - x}px), calc(-50% + ${ty - y}px)) scale(0.7)`, opacity: 1 },
      ], { duration: 750, delay: i * 90, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'both' });
      anim.onfinish = () => {
        d.remove();
        this.bump(this.el[pill]);
      };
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
      b.setAttribute('aria-label', a.label);
      b.title = a.label;
      b.innerHTML = `<span class="ic">${a.icon}</span>${a.sub ? `<span class="chip">${a.sub}</span>` : ''}`;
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
    t.innerHTML = text;
    this.el.toasts.appendChild(t);
    while (this.el.toasts.children.length > 3) this.el.toasts.firstChild!.remove();
    setTimeout(() => t.remove(), 2300);
  }

  floater(x: number, y: number, text: string): void {
    const f = document.createElement('div');
    f.className = 'floater';
    f.innerHTML = text;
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
          <div class="up-ic">${ICONS[UP_ICONS[u.id] ?? 'star']}</div>
          <div class="up-info"><div class="up-name">${u.name}</div><div class="up-desc">${u.desc}</div><div class="dots">${dots}</div></div>
          <button class="buy ${cls}" data-up="${u.id}">${max ? 'MAKS' : `${ICONS.coin}${fmt(cost)}`}</button>
        </div>`;
      }).join('');
      this.el.modal.innerHTML = `<div class="modal-back"><div class="panel interactive">
        <div class="panel-head"><span style="width:42px"></span><h2>Dükkan</h2><button class="close">✕</button></div>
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

  /**
   * Kümes paneli: 5 seviyelik merdiven, şu anki ve sonraki seviyenin farkı, geliştirme butonu.
   * onUpgrade true dönerse panel yeniden çizilir.
   */
  openCoop(onUpgrade: () => void): void {
    this.shopOpen = true;
    const sec = (n: number) => `${n} sn`;
    const render = () => {
      const s = this.game.state;
      const lvl = s.coop.level;
      const cur = lvl > 0 ? COOP_LEVELS[lvl - 1] : null;
      const next = lvl < COOP_MAX_LEVEL ? COOP_LEVELS[lvl] : null;
      const stars = Array.from({ length: COOP_MAX_LEVEL }, (_, i) => `<span class="cstar ${i < lvl ? 'on' : ''}">${ICONS.star}</span>`).join('');
      const stat = (icon: string, label: string, a: string | null, b: string | null) => `<div class="cstat">
          <span class="cs-ic">${icon}</span><span class="cs-label">${label}</span>
          <span class="cs-val">${a ?? '–'}${b && b !== a ? ` <b class="cs-arrow">→</b> <b class="cs-next">${b}</b>` : ''}</span>
        </div>`;
      const stats = [
        stat(ICONS.chicken, 'Tavuk', cur ? String(cur.chickens) : null, next ? String(next.chickens) : null),
        stat(ICONS.egg, 'Her turda yumurta', cur ? String(cur.eggs) : null, next ? String(next.eggs) : null),
        stat(ICONS.bolt, 'Bekleme süresi', cur ? sec(cur.cycleSeconds) : null, next ? sec(next.cycleSeconds) : null),
      ].join('');
      let btn: string;
      let why = '';
      if (!next) {
        btn = `<button class="buy max wide" disabled><span>${ICONS.star} En yüksek seviye!</span></button>`;
      } else {
        const lacks: string[] = [];
        if (s.level < next.minLevel) lacks.push(`Seviye ${next.minLevel} olmalısın`);
        else {
          if (s.coins < next.coins) lacks.push('Altın yetmiyor');
          if (s.wood < next.wood) lacks.push('Odun yetmiyor');
          if (s.gems < next.gems) lacks.push('Elmas yetmiyor');
        }
        why = lacks.length ? `<div class="c-why">${lacks.join(' · ')}</div>` : '';
        const cost = `${ICONS.coin}${fmt(next.coins)} ${ICONS.wood}${next.wood}${next.gems ? ` ${ICONS.gem}${next.gems}` : ''}`;
        btn = `<button class="buy wide ${lacks.length ? 'cant' : ''}" data-coop>${lvl === 0 ? 'Kümesi kur' : `Seviye ${lvl + 1}'e geliştir`}<span class="c-cost">${cost}</span></button>`;
      }
      const ladder = COOP_LEVELS.map((d, i) => {
        const n = i + 1;
        const cls = n === lvl ? 'cur' : n < lvl ? 'done' : '';
        return `<div class="c-step ${cls}">
          <b class="c-n">${n}</b>
          <span>${ICONS.chicken}${d.chickens}</span><span>${ICONS.egg}${d.eggs}</span><span class="c-t">${sec(d.cycleSeconds)}</span>
          <span class="c-price">${n <= lvl ? '✓' : `${ICONS.coin}${fmt(d.coins)}`}</span>
        </div>`;
      }).join('');
      this.el.modal.innerHTML = `<div class="modal-back"><div class="panel interactive coop-panel">
        <div class="panel-head"><span style="width:42px"></span><h2>Tavuk Kümesi</h2><button class="close">✕</button></div>
        <div class="c-hero"><div class="c-big">${ICONS.coop}</div><div><div class="c-lv">${lvl ? `Seviye ${lvl}${lvl === COOP_MAX_LEVEL ? ' · MAKS' : ''}` : 'Henüz kurulmadı'}</div><div class="cstars">${stars}</div></div></div>
        <div class="cstats">${stats}</div>
        ${btn}${why}
        <div class="c-ladder">${ladder}</div>
      </div></div>`;
      this.el.modal.querySelector('.close')!.addEventListener('click', () => this.closeShop());
      this.el.modal.querySelector('.modal-back')!.addEventListener('click', (e) => {
        if (e.target === e.currentTarget) this.closeShop();
      });
      this.el.modal.querySelector<HTMLButtonElement>('[data-coop]')?.addEventListener('click', () => {
        onUpgrade();
        if (this.shopOpen) render();
      });
    };
    render();
    this.onShopChange?.();
  }

  private boardSignature(): string {
    const game = this.game;
    const b = game.board();
    return `${b.done}:${b.chest}:` + b.slots.map((sl, i) => (sl.order ? `${b.seq}-${i}-${sl.order.customer}-${Object.entries(sl.order.items).join('.')}-${game.orderLines(sl.order).map((l) => Math.min(l.have, l.need)).join('.')}` : 'x')).join('|');
  }

  /**
   * Sipariş panosu: üç kart (hızlı / büyük / karışık), her birinde müşteri, istenenler (elde / istenen),
   * ödül, "Teslim et" ve "Değiştir". Altta günlük sandık hedefi.
   */
  openBoard(onDeliver: (slot: number) => void, onDiscard: (slot: number) => void): void {
    this.shopOpen = true;
    const game = this.game;
    let confirm = -1;
    let confirmTimer = 0;
    const render = () => {
      const b = game.board();
      this.boardSig = this.boardSignature();
      const cards = b.slots.map((sl, i) => {
        const o = sl.order;
        if (!o) {
          return `<div class="ord empty"><div class="ord-wait"><span class="ow-ic">${ICONS.clock}</span><span>Yeni sipariş geliyor</span><b data-at="${sl.readyAt}">${formatDuration(Math.max(0, (sl.readyAt - now()) / 1000))}</b></div></div>`;
        }
        const c = CUSTOMERS[o.customer] ?? CUSTOMERS[0];
        const lines = game.orderLines(o);
        const ok = lines.every((l) => l.have >= l.need);
        const notes = ORDER_NOTES[o.until ? 'urgent' : o.kind];
        const items = lines.map((l) => `<div class="oi ${l.have >= l.need ? 'ok' : ''}"><span class="oi-ic">${l.id === 'wood' ? ICONS.wood : cropIcon(l.id)}</span><span class="oi-n">${Math.min(l.have, l.need)}/${l.need}</span></div>`).join('');
        const urgent = o.until ? `<span class="ord-urgent">${ICONS.clock}<b data-at="${o.until}">${formatDuration(Math.max(0, (o.until - now()) / 1000))}</b></span>` : '';
        return `<div class="ord k-${o.kind} ${o.until ? 'urgent' : ''} ${ok ? 'ready' : ''}" data-slot="${i}">
          <div class="ord-head"><span class="ord-kind">${o.until ? 'Acil' : KIND_INFO[o.kind].name}</span>${urgent}</div>
          <div class="ord-who"><div class="ord-face">${critterPortrait(c.look, ok ? 'love' : 'happy')}</div><div class="ord-txt"><div class="ord-name">${c.name}</div><div class="ord-note">${notes[o.note] ?? ''}</div></div></div>
          <div class="ord-items">${items}</div>
          <div class="ord-reward">${ICONS.coin}<b>${o.coins}</b>${o.gems ? ` ${ICONS.gem}<b>${o.gems}</b>` : ''}<span>+${o.xp} XP</span></div>
          <div class="ord-btns">
            <button class="ord-swap ${confirm === i ? 'confirm' : ''}" data-swap="${i}" aria-label="Siparişi değiştir">${ICONS.swap}<span>${confirm === i ? 'Emin misin?' : ''}</span></button>
            <button class="buy ${ok ? '' : 'cant'}" data-deliver="${i}">Teslim et</button>
          </div>
        </div>`;
      }).join('');
      const done = Math.min(b.done, DAILY_ORDER_GOAL);
      const chest = chestReward(game.state.level);
      const pips = Array.from({ length: DAILY_ORDER_GOAL }, (_, k) => `<i class="${k < done ? 'on' : ''}"></i>`).join('');
      this.el.modal.innerHTML = `<div class="modal-back"><div class="panel interactive board-panel">
        <div class="panel-head"><span style="width:42px"></span><h2>Sipariş Panosu</h2><button class="close">✕</button></div>
        <div class="ord-row">${cards}</div>
        <div class="ord-daily ${b.chest ? 'got' : ''}">
          <span class="od-chest">${ICONS.chest}</span>
          <div class="od-body"><div class="od-title">${b.chest ? 'Bugünün sandığı alındı! Yarın yenisi' : `Bugün ${DAILY_ORDER_GOAL} sipariş: sandık hediye`}</div><div class="od-pips">${pips}</div></div>
          <span class="od-reward">${b.chest ? '✓' : `${ICONS.coin}${chest.coins} ${ICONS.gem}${chest.gems}`}</span>
        </div>
      </div></div>`;
      this.el.modal.querySelector('.close')!.addEventListener('click', () => this.closeShop());
      this.el.modal.querySelector('.modal-back')!.addEventListener('click', (e) => {
        if (e.target === e.currentTarget) this.closeShop();
      });
      this.el.modal.querySelectorAll<HTMLButtonElement>('[data-deliver]').forEach((btn) => btn.addEventListener('click', () => {
        confirm = -1;
        onDeliver(+btn.dataset.deliver!);
        if (this.boardRender) render();
      }));
      this.el.modal.querySelectorAll<HTMLButtonElement>('[data-swap]').forEach((btn) => btn.addEventListener('click', () => {
        const i = +btn.dataset.swap!;
        clearTimeout(confirmTimer);
        if (confirm !== i) {
          // İlk dokunuş onay ister: yanlışlıkla sipariş kaybolmasın.
          confirm = i;
          confirmTimer = window.setTimeout(() => { confirm = -1; if (this.boardRender) render(); }, 2500);
        } else {
          confirm = -1;
          onDiscard(i);
        }
        if (this.boardRender) render();
      }));
    };
    this.boardRender = render;
    render();
    this.onShopChange?.();
  }

  /** Panodaki bir kartı zıplatır (teslimde). */
  bumpOrder(slot: number): void {
    const el = this.el.modal.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
    if (el) this.bump(el);
  }

  get boardOpen(): boolean {
    return this.boardRender !== null;
  }

  closeShop(): void {
    this.shopOpen = false;
    this.boardRender = null;
    this.el.modal.innerHTML = '';
    this.onShopChange?.();
  }
}
