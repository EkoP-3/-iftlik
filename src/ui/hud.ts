import { formatDuration, now } from '../core/time';
import { numDat, numLoc } from '../core/tr';
import { COOP_LEVELS, COOP_MAX_LEVEL } from '../data/animals';
import { GUEST_BY_ID } from '../data/guests';
import { FACTORY_BY_ID, RECIPE_BY_ID, type FactoryId } from '../data/factories';
import { CHAPTERS, chapterOf, type ChapterDef } from '../data/chapters';
import { MILESTONES, ROOT_MAX, ROOT_TIER_LEVELS, ROOTS, ROOTS_DEF, type BasketKey, type RootId } from '../data/heart';
import { CUSTOMERS, DAILY_ORDER_GOAL, KIND_INFO, ORDER_NOTES, chestReward } from '../data/orders';
import { dative, itemLabel } from '../data/quests';
import { UPGRADE_BY_ID, UPGRADES } from '../data/upgrades';
import type { Game, GiverId } from '../game/game';
import {
  BASKET_BASE, BASKET_PER_TIER, basketCapacity, basketCount, craftMultiplier, factorySlots, GROWTH_PER_TIER, itemName, itemPrice, seasonDef, sellPrice,
  upgradeCost, upgradeLevelNeed, xpToNext,
} from '../game/rules';
import { festival, pendingRewards, traderVisit } from '../game/meta';
import type { SeasonDef } from '../data/seasons';
import { BOOK_TABS, bookBody, loginCardHtml, seasonCardHtml, traderHtml, type BookTab } from './book';
import { critterPortrait, ninePortrait } from './dialog';
import { cropIcon, ICONS, type IconName } from './icons';
import { GHOST_MS, TapGuard } from './tap';
import { prefetchVillagers, villagerPortrait } from './villagers';

const UP_ICONS: Record<string, IconName> = { speed: 'bolt', basket: 'basket', growth: 'sprout', yield: 'star' };

export interface AdminHandlers {
  slot: 'main' | 'test';
  level(n: number): void;
  chapter(n: number): void;
  coins100(): void; coins1000(): void; gems(): void; wood(): void; hearts(): void;
  fill(): void; empty(): void;
  skip(seconds: number): void; day(): void;
  qready(): void; qskip(): void; daily(): void; guests(): void;
  fps(): boolean; toggleFps(): void;
  lowGfx(): boolean; toggleGfx(): void;
  /** Faz 5: tanışılan dostlar (kimlik, kısa ad, kalp) ve admin işlemleri. */
  friendList(): { id: string; name: string; hearts: number }[];
  friendHeart(id: string): void; giftReset(): void;
  clockText(): string;
  switchSlot(): void; resetSlot(): void;
  luck(): void; mastery(): void; weekDone(): void; newWeek(): void; trader(): void; login(): void;
  season(): void; fest(): void; festDone(): void; wear(): void;
}

export interface BookHandlers {
  chest(i: number): void;
  festTask(i: number): void;
  festBuy(id: string): void;
  hat(id: string): void;
}

export interface Action {
  id: string;
  icon: string;
  label: string;
  /** Kaydırılan şeritte butonun altında yazan kısa ad (yoksa label). */
  name?: string;
  sub?: string;
  style?: 'green' | 'gold' | 'blue' | 'pink';
  disabled?: boolean;
  /** Elmas harcar: art arda dokunuşla yanlışlıkla basılmasın. */
  costly?: boolean;
  run(): void;
}

const fmt = (n: number) => n.toLocaleString('tr-TR');

/** Ekranda bir dikdörtgen (piksel). */
export interface Box { left: number; top: number; right: number; bottom: number }
const overlap = (a: Box, b: Box): number =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

/** Telefon düzeni: dar ya da kısa ekran. Görev kartları burada tek kart + yuvarlaklar olur. */
export const isCompact = (): boolean => window.innerWidth < 700 || window.innerHeight < 560;

/** Ekrandaki arayüz: üst bar, eylem butonları, bildirimler, dükkân paneli. */
export class Hud {
  readonly root: HTMLElement;
  private el: Record<string, HTMLElement> = {};
  private actions: Action[] = [];
  /** Eylem düğmelerinin üstünde başlık var mı. */
  private titled = false;
  private last = { coins: -1, gems: -1, basket: -1, level: -1, wood: -1 };
  private questSig = '';
  private questsVisible = true;
  /** Panel açık mı. Açılma / kapanma anı da tutulur: çift dokunuşun ikincisi altta kalan düğmeye ya da perdeye gitmesin. */
  private panelOpen = false;
  private panelAt = -Infinity;
  get shopOpen(): boolean { return this.panelOpen; }
  set shopOpen(v: boolean) {
    if (v !== this.panelOpen) this.panelAt = performance.now();
    this.panelOpen = v;
  }
  /** Panel az önce açıldı / kapandı: bu dokunuş ona değil, az öncekine aitti. */
  private get panelJustChanged(): boolean { return performance.now() - this.panelAt < GHOST_MS; }
  private guard = new TapGuard();
  /** Sipariş panosu açıkken: değişince yeniden çizilir, sayaçlar her karede güncellenir. */
  private boardRender: (() => void) | null = null;
  private boardSig = '';
  /** Atölye / Kalp paneli açıkken: imza değişince yeniden çizilir. */
  private live: { kind: string; render: () => void; sig: () => string; last: string } | null = null;
  onShopChange: (() => void) | null = null;
  /** Çanta düğmesine dokununca. */
  onBag: (() => void) | null = null;
  /** Anahtar (admin) düğmesine dokununca. */
  onAdmin: (() => void) | null = null;
  /** Defter düğmesine dokununca. */
  onBook: (() => void) | null = null;
  private bookDot = -1;
  /** Görev kartında büyük gösterilen kişi: oyuncu bir yuvarlağa dokunduysa o, yoksa sıradaki ilk iş. */
  private picked: GiverId | null = null;
  /** Arayüzün kapladığı dikdörtgenler (balonlar ve eylem düğmeleri bunların altına girmesin). */
  private blockRects: Box[] = [];
  private blocksAt = -1e9;
  /** Ekran kenarı payları: çentik + 8 piksel. */
  private inset = { top: 8, right: 8, bottom: 8, left: 8 };
  /** Eylem düğmelerinin son yeri (aynı hedefte düğmeler yer değiştirip durmasın). */
  private spot = 0;
  private actRect: Box | null = null;
  /** Ses kapalı mı (Defter başlığındaki hoparlör düğmesi). */
  muted = false;
  onMute: ((m: boolean) => void) | null = null;
  /** Oyuncu pazar tezgâhının yanında mı (çanta panelinde satış açılır). */
  private nearMarket = false;
  /** Ekranda en fazla 3 bildirim; fazlası sırada bekler. */
  private toastQueue: { html: string; cls: string; ms: number }[] = [];

  constructor(root: HTMLElement, private game: Game) {
    this.root = root;
    setTimeout(prefetchVillagers, 5000);
    root.innerHTML = `
      <div class="top">
        <div class="left-col">
          <div class="level">
            <div class="level-badge" data-k="level">1</div>
            <div class="xp-bar"><div class="xp-fill" data-k="xpFill"></div><div class="xp-text" data-k="xpText"></div></div>
            <span class="chap-chip" data-k="chap"></span>
            <button class="admin-btn interactive" data-k="admin" aria-label="Admin paneli">${ICONS.wrench}</button>
          </div>
          <div class="quest-list" data-k="quest"></div>
        </div>
        <div class="pills">
          <div class="pill" data-k="coins"><span class="ic">${ICONS.coin}</span><span data-k="coinsV">0</span></div>
          <div class="pill" data-k="gems"><span class="ic">${ICONS.gem}</span><span data-k="gemsV">0</span></div>
          <div class="pill" data-k="wood"><span class="ic">${ICONS.wood}</span><span data-k="woodV">0</span></div>
          <div class="pill-row">
            <button class="bag-btn interactive" data-k="bag" aria-label="Çanta">${ICONS.bag}</button>
            <div class="pill" data-k="basket"><span class="ic">${ICONS.basket}</span><span data-k="basketV">0</span></div>
          </div>
          <button class="book-btn interactive" data-k="book" aria-label="Defter">${ICONS.book}<b class="dot" data-k="bookDot"></b></button>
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
    this.el.bag.addEventListener('click', () => { if (!this.panelJustChanged) this.onBag?.(); });
    this.el.admin.addEventListener('click', () => { if (!this.panelJustChanged) this.onAdmin?.(); });
    this.el.book.addEventListener('click', () => { if (!this.panelJustChanged) this.onBook?.(); });
    this.el.quest.addEventListener('click', (e) => {
      const chip = (e.target as HTMLElement).closest<HTMLElement>('.q-chip');
      if (chip) this.pickGiver(chip.dataset.giver!);
    });
    // Bildirimler görev kartlarının hemen altında durur: kart sayısı değişince yer de değişir.
    new ResizeObserver(() => this.layout()).observe(this.el.quest);
    window.addEventListener('resize', () => { this.questSig += '*'; this.layout(); });
    this.layout();
  }

  /** Güvenli alanı okur, bildirimleri görev kartlarının altına koyar. */
  private layout(): void {
    const top = this.root.querySelector<HTMLElement>('.top')!;
    const c = getComputedStyle(top);
    const px = (v: string) => parseFloat(v) || 0;
    this.inset = { top: px(c.top) - 2, left: px(c.left) - 4, right: px(c.right) - 4, bottom: 8 + (px(c.top) > 12 ? 20 : 0) };
    const list = this.el.quest;
    const under = this.questsVisible && list.firstElementChild ? list : list.previousElementSibling!;
    const right = Math.max(under.getBoundingClientRect().right, this.root.querySelector('.level')?.getBoundingClientRect().right ?? 0);
    this.el.toasts.style.setProperty('--col-right', `${Math.round(right + 10)}px`);
    this.el.toasts.style.setProperty('--toast-top', `${Math.round(under.getBoundingClientRect().bottom + 8)}px`);
    this.blocksAt = -1e9;
  }

  /** Oyuncunun seçtiği görev veren (rehber oku da onu izler); seçmediyse null. */
  get pickedGiver(): GiverId | null { return this.picked; }

  private pickGiver(g: GiverId): void {
    this.picked = g;
    this.questSig += '*';
    this.updateQuest();
  }

  /** Üst bar, görev kartları ve düğmelerin kapladığı yerler; saniyede birkaç kez ölçülür. */
  blocks(): Box[] {
    const t = performance.now();
    if (t - this.blocksAt > 400) {
      this.blocksAt = t;
      const els = [...this.root.querySelectorAll<HTMLElement>('.level, .pill, .bag-btn, .book-btn, .slot-tag, .toast.level-card')];
      const talk = document.querySelector<HTMLElement>('.dialog.open .dlg-sheet');
      if (talk) els.push(talk);
      if (this.questsVisible) els.push(...this.root.querySelectorAll<HTMLElement>('.quest-card, .q-chip'));
      this.blockRects = els.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0);
    }
    return this.actRect && this.el.actions.firstChild ? [...this.blockRects, this.actRect] : this.blockRects;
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
    // Çantadan ürün sürüklenirken panel yeniden çizilmez: kutucuk değişirse sürükleme yarıda kalırdı.
    if (this.live && !this.dragging) {
      const sig = this.live.sig();
      if (sig !== this.live.last) this.live.render();
    }
    const need = xpToNext(s.level);
    this.el.level.textContent = String(s.level);
    this.el.xpFill.style.width = `${Math.min(100, (s.xp / need) * 100)}%`;
    this.el.xpText.textContent = `${s.xp}/${need}`;
    const dot = pendingRewards(this.game);
    if (dot !== this.bookDot) {
      this.bookDot = dot;
      this.el.bookDot.textContent = dot ? String(dot) : '';
      this.el.bookDot.classList.toggle('on', dot > 0);
      if (dot > 0) this.bump(this.el.book);
    }
    if (s.level !== this.last.level) {
      this.el.chap.textContent = `Bölüm ${chapterOf(s.level).n}`;
      if (this.last.level >= 0) this.bump(this.el.level);
      this.last.level = s.level;
    }
  }

  /** Mantar evin içinde görev kartları gizlenir (Nine zaten karşında). */
  setQuestsVisible(v: boolean): void {
    if (v === this.questsVisible) return;
    this.questsVisible = v;
    this.el.quest.classList.toggle('hidden', !v);
    this.layout();
  }

  /** Görev verenin kısa adı ve portresi. */
  private giverFace(g: GiverId, mood: 'happy' | 'love'): { name: string; face: string } {
    const worn = this.game.state.worn[g] ?? [];
    if (g === 'nine') return { name: 'Nane Nine', face: ninePortrait(mood, worn) };
    const d = GUEST_BY_ID[g];
    return { name: d.name, face: critterPortrait(d.look, mood, worn) };
  }

  /**
   * Sol üstteki görev kartları: Nine her zaman, misafirler yalnızca bir şey isterken görünür.
   * Nine'nin kartında bugünkü görev hakkı (3 nokta) gösterilir. Telefonda yalnızca bir kart açıktır;
   * ötekiler altta portre + ilerleme halkası olarak durur, dokununca açılır.
   */
  private updateQuest(): void {
    const game = this.game;
    const cards: { giver: GiverId; idle: boolean; sig: string; html: string; chip: string }[] = [];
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
      const fill = status === 'ready' || deliver || early ? 100 : status === 'active' ? Math.round((progress / count) * 100) : 0;
      cards.push({
        giver: g,
        idle: status === 'resting' || status === 'locked',
        chip: `<button class="q-chip interactive ${cls}" data-giver="${g}" aria-label="${name}: ${title}" style="--p:${fill}%"><span class="q-face">${face}</span>${extra}${bonus ? `<b class="q-badge clock">${ICONS.clock}</b>` : ''}</button>`,
        sig: `${g}:${q.id}:${status}:${label}:${deliver}:${early}:${st?.done ?? ''}:${bonus}:${(game.state.worn[g] ?? []).join('.')}`,
        html: `<div class="quest-card ${cls} ${nine ? '' : 'mini'}" data-giver="${g}"><div class="q-face">${face}</div>
          <div class="q-body"><div class="q-title">${title}</div>${bar}${timer}${dots}</div>${extra}</div>`,
      });
    }
    // Ekran kalabalık olmasın: telefonda bir kart + yuvarlaklar, geniş ekranda en çok 4 kart.
    if (this.picked && !cards.some((c) => c.giver === this.picked)) this.picked = null;
    const compact = isCompact();
    const main = cards.find((c) => c.giver === this.picked) ?? cards.find((c) => !c.idle) ?? cards[0];
    const shown = compact ? [main, ...cards.filter((c) => c !== main)].filter(Boolean) : cards.slice(0, 4);
    const sig = (compact ? 'k|' : '') + shown.map((c) => c.sig).join('|');
    if (sig === this.questSig) return;
    const prev = new Map(this.questSig.split('|').map((x) => [x.split(':')[0], x]));
    const first = this.questSig === '';
    this.questSig = sig;
    const rest = compact ? shown.slice(1) : [];
    this.el.quest.innerHTML = (compact ? shown.slice(0, 1) : shown).map((c) => c.html).join('')
      + (rest.length ? `<div class="q-chips">${rest.map((c) => c.chip).join('')}</div>` : '');
    this.blocksAt = -1e9;
    if (first) return;
    shown.forEach((c) => {
      if (prev.get(c.sig.split(':')[0]) === c.sig) return;
      const el = this.el.quest.querySelector<HTMLElement>(`[data-giver="${c.sig.split(':')[0]}"]`);
      if (el) this.bump(el);
    });
  }

  /** Görevi biten kişinin kartı açık duruyorsa kart kendisi haber verir (parlar); durmuyorsa false: bildirim gerekir. */
  cheerCard(g: GiverId): boolean {
    this.updateQuest();
    const el = this.questsVisible && this.el.quest.querySelector<HTMLElement>(`.quest-card[data-giver="${g}"]`);
    if (!el) return false;
    el.classList.add('cheer');
    return true;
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
    if (this.boardRender || this.live) {
      const t = now();
      this.el.modal.querySelectorAll<HTMLElement>('[data-at]').forEach((el) => {
        const txt = formatDuration(Math.max(0, (+el.dataset.at! - t) / 1000));
        if (el.textContent !== txt) el.textContent = txt;
      });
      // İlerleme çubukları: data-from / data-to arası.
      this.el.modal.querySelectorAll<HTMLElement>('[data-to]').forEach((el) => {
        const a = +el.dataset.from!, b = +el.dataset.to!;
        const v = b > a ? Math.min(1, Math.max(0, (t - a) / (b - a))) : 1;
        el.style.width = `${(v * 100).toFixed(1)}%`;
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
    // Simge ve renk de karşılaştırılır: komşu iki atölyenin düğmesi aynı kimlik ve yazıyı taşır.
    const old = this.actions, KEYS = ['id', 'label', 'sub', 'disabled', 'icon', 'style'] as const;
    const same = this.titled === !!title && old.length === actions.length && actions.every((a, i) => KEYS.every((k) => a[k] === old[i][k]));
    this.actions = actions;
    this.titled = !!title;
    if (same) {
      // Yalnızca başlık (ör. geri sayım) değiştiyse butonları yeniden çizme.
      const t = this.el.actions.querySelector('.ctx-title');
      if (t && t.textContent !== title) t.textContent = title;
      return;
    }
    this.spot = 0;
    const wrap = this.el.actions;
    // Kaydırılan şerit yeniden çizilirken (ör. altın değişince) yerini korur.
    const oldRow = wrap.querySelector<HTMLElement>('.btn-row.scroll');
    const keepScroll = oldRow && oldRow.dataset.ids === actions.map((a) => a.id).join(',') ? oldRow.scrollLeft : null;
    wrap.innerHTML = '';
    if (title) {
      const t = document.createElement('div');
      t.className = 'ctx-title';
      t.textContent = title;
      wrap.appendChild(t);
    }
    if (!actions.length) return;
    const row = document.createElement('div');
    // Çok eylem varsa (ör. 7 ekin) şerit ekrana sığmaz: yana kaydırılır, her butonun altında adı yazar.
    const scroll = actions.length > Hud.SCROLL_ACTIONS;
    row.className = scroll ? 'btn-row scroll interactive' : 'btn-row';
    row.dataset.ids = actions.map((a) => a.id).join(',');
    actions.forEach((a, i) => {
      const b = document.createElement('button');
      b.className = `act ${a.style ?? ''} ${i < actions.length - 1 ? 'small' : ''} ${a.disabled ? 'disabled' : ''}`;
      b.dataset.action = a.id;
      b.setAttribute('aria-label', a.label);
      b.title = a.label;
      b.innerHTML = `<span class="ic">${a.icon}</span>${a.sub ? `<span class="chip">${a.sub}</span>` : ''}`;
      b.style.animationDelay = `${scroll ? 0 : i * 0.05}s`;
      b.addEventListener('click', () => { const x = this.actions.find((y) => y.id === a.id); if (x) this.tap(x); });
      if (scroll) {
        const cell = document.createElement('div');
        cell.className = 'act-cell';
        const name = document.createElement('span');
        name.className = 'act-name';
        name.textContent = a.name ?? a.label;
        cell.append(b, name);
        row.appendChild(cell);
      } else row.appendChild(b);
    });
    wrap.appendChild(row);
    if (scroll) {
      // İlk açılışta en sağdaki ana eylem (son ekilen) görünsün; oyuncu kaydırdıysa yerinde kalsın.
      row.scrollLeft = keepScroll ?? row.scrollWidth;
      if (keepScroll !== null && oldRow?.dataset.moved) row.dataset.moved = '1';
      for (const ev of ['pointerdown', 'wheel']) row.addEventListener(ev, () => { row.dataset.moved = '1'; }, { passive: true });
      const edges = () => {
        row.classList.toggle('more-left', row.scrollLeft > 4);
        row.classList.toggle('more-right', row.scrollLeft < row.scrollWidth - row.clientWidth - 4);
      };
      row.addEventListener('scroll', edges, { passive: true });
      edges();
    }
  }

  /** Bu sayıdan fazla eylem yana kaydırılan şeritte gösterilir. */
  static readonly SCROLL_ACTIONS = 4;

  /**
   * Eylem grubunu dünyadaki bir noktanın (ör. tarlanın) üstüne yerleştirir; (x, y) grubun alt-ortasıdır.
   * Orası üst bara, görev kartına ya da karaktere biniyorsa karakterin üstü, sağı, solu ve altı denenir.
   * who: karakterin ekrandaki kutusu.
   */
  placeActions(x: number, y: number, who: Box): void {
    const wrap = this.el.actions;
    if (!wrap.firstChild) { this.actRect = null; return; }
    const W = window.innerWidth, H = window.innerHeight, pad = this.inset;
    this.actRect = null;
    const hud = this.blocks();
    const cx = (who.left + who.right) / 2;
    const row = wrap.querySelector<HTMLElement>('.btn-row.scroll');
    let h = wrap.offsetHeight;
    let l = pad.left, r = W - pad.right, below = false;
    if (row) {
      // Uzun ekin şeridi: karakterin üstündeki boş aralığa sığacak kadar geniş, gerisi yana kayar.
      const between = (top: number): [number, number] => {
        let a = pad.left, z = W - pad.right;
        for (const b of hud) if (b.bottom > top && b.top < top + h) { if (b.left > cx) z = Math.min(z, b.left - 6); else if (b.right < cx) a = Math.max(a, b.right + 6); }
        return [a, z];
      };
      [l, r] = between(Math.max(who.top - 10 - h, pad.top));
      // Üstte üç tohum bile sığmıyorsa (küçük telefon) şerit karakterin altına, tam genişliğe iner.
      if (r - l < 200 && who.bottom + 12 + h < H - pad.bottom) { [l, r] = between(who.bottom + 12); below = true; }
      const mw = `${Math.round(r - l)}px`;
      if (row.style.maxWidth !== mw) {
        row.style.maxWidth = mw;
        if (!row.dataset.moved) row.scrollLeft = row.scrollWidth; // şerit daralınca ana eylem dışarıda kalmasın
        row.dispatchEvent(new Event('scroll'));
      }
      h = wrap.offsetHeight;
    }
    const w = wrap.offsetWidth;
    const at = (left: number, top: number, lo = pad.left, hi = W - pad.right): Box => {
      const x0 = Math.min(Math.max(left, lo), Math.max(lo, hi - w));
      const y0 = Math.min(Math.max(top, pad.top), H - h - pad.bottom);
      return { left: x0, top: y0, right: x0 + w, bottom: y0 + h };
    };
    const mid = (who.top + who.bottom) / 2 - h / 2;
    const spots = [at(x - w / 2, y - h), at(cx - w / 2, who.top - 10 - h, l, r), at(who.right + 12, mid), at(who.left - 12 - w, mid), at(cx - w / 2, who.bottom + 12, l, r)];
    const bad = spots.map((b) => overlap(b, who) * 2 + hud.reduce((a, r) => a + overlap(b, r), 0));
    let best = this.spot;
    if (bad[best] > 0) bad.forEach((v, i) => { if (v < bad[best] - 60) best = i; });
    if (bad[0] === 0) best = 0;
    if (below) best = 4;
    this.spot = best;
    const b = spots[best];
    this.actRect = b;
    wrap.style.transform = `translate(${b.left.toFixed(1)}px, ${b.top.toFixed(1)}px)`;
  }

  /** Asıl kayıtta admin düğmesi hiç yoktur. */
  removeAdmin(): void {
    this.onAdmin = null;
    this.el.admin.remove();
  }

  /** Oyuncunun dokunuşu: çift dokunuş koruması buradan geçer. */
  private tap(a: Action): void {
    if (this.panelJustChanged || !this.guard.accept(a.id, performance.now(), a.costly)) return;
    a.run();
  }

  /** Klavye (E / Boşluk): ana eylem. */
  pressPrimary(): void {
    const a = this.actions[this.actions.length - 1];
    if (!a) return;
    const btn = this.el.actions.querySelector<HTMLElement>(`[data-action="${a.id}"]`);
    if (btn) this.bump(btn);
    this.tap(a);
  }

  /** Test kancası: ana eylemi korumasız çalıştırır. */
  runPrimary(): void {
    const a = this.actions[this.actions.length - 1];
    if (a) {
      const btn = this.el.actions.querySelector<HTMLElement>(`[data-action="${a.id}"]`);
      if (btn) this.bump(btn);
      a.run();
    }
  }

  /**
   * Kısa bildirim: üst barın altında, küçük ve tek satır. Aynı metin art arda gelirse
   * yenisi açılmaz, var olanın üstüne "×2" yazılır.
   */
  toast(text: string, big = false): void {
    const wrap = this.el.toasts;
    for (const t of Array.from(wrap.children) as HTMLElement[]) {
      if (t.dataset.text === text && !t.classList.contains('out')) {
        const n = Number(t.dataset.n ?? '1') + 1;
        t.dataset.n = String(n);
        let x = t.querySelector<HTMLElement>('.t-x');
        if (!x) { x = document.createElement('b'); x.className = 't-x'; t.appendChild(x); }
        x.textContent = `×${n}`;
        this.restartAnim(x, 'bump');
        this.armToast(t, 2600);
        return;
      }
    }
    const queued = this.toastQueue.find((q) => q.html === text);
    if (queued) return;
    this.toastQueue.push({ html: text, cls: big ? 'big' : '', ms: big ? 3200 : 2600 });
    this.pumpToasts();
  }

  /** Seviye atlama kartı: başlık ve altında en fazla üç küçük satır (yeni ekin, açılan yer …). */
  levelCard(level: number, lines: { icon: string; text: string }[], ms = 4200, gems = 1): void {
    const rows = lines.slice(0, 4).map((l) => `<div class="lc-row"><span class="lc-ic">${l.icon}</span><span>${l.text}</span></div>`).join('');
    const html = `<div class="lc-head"><span class="lc-badge">${level}</span><span>Seviye ${level}!</span><span class="lc-gem">+${gems} ${ICONS.gem}</span></div>${rows}`;
    // Seviye kartı sıranın önüne geçer.
    this.toastQueue.unshift({ html, cls: 'level-card', ms });
    this.pumpToasts();
  }

  private pumpToasts(): void {
    const wrap = this.el.toasts;
    while (this.toastQueue.length && wrap.querySelectorAll('.toast:not(.out)').length < 3) {
      const q = this.toastQueue.shift()!;
      const t = document.createElement('div');
      t.className = `toast ${q.cls}`;
      t.dataset.text = q.html;
      t.innerHTML = q.html;
      if (q.cls === 'level-card') wrap.prepend(t);
      else wrap.appendChild(t);
      this.armToast(t, q.ms);
    }
    this.liftToasts();
  }

  private dlg: HTMLElement | null = null;

  /** Küçük ekranda uzun konuşma kartı bildirimlere kadar yükselirse bildirimler yukarı kayar, sözün üstüne binmez. */
  private liftToasts(): void {
    if (!this.dlg) {
      this.dlg = this.root.querySelector<HTMLElement>('.dialog');
      if (!this.dlg) return;
      new MutationObserver(() => this.liftToasts()).observe(this.dlg, { attributes: true, attributeFilter: ['class'] });
      new ResizeObserver(() => this.liftToasts()).observe(this.dlg);
    }
    const wrap = this.el.toasts, sheet = this.dlg.querySelector<HTMLElement>('.dlg-sheet')!;
    let lift = 0;
    if (this.dlg.classList.contains('open')) {
      const portrait = this.dlg.classList.contains('you') ? 0 : 34; // solda karttan taşan portre
      const over = wrap.offsetTop + wrap.offsetHeight + 6 - (this.dlg.offsetTop + sheet.offsetTop - portrait);
      lift = Math.max(0, Math.min(over, wrap.offsetTop - this.inset.top - 8));
    }
    wrap.style.translate = `0 ${-Math.round(lift)}px`;
  }

  private armToast(t: HTMLElement, ms: number): void {
    clearTimeout(Number(t.dataset.timer));
    t.dataset.timer = String(setTimeout(() => {
      t.classList.add('out');
      setTimeout(() => { t.remove(); this.pumpToasts(); }, 260);
    }, ms));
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
    this.live = null;
    const render = () => {
      const s = this.game.state;
      const cost = (u: (typeof UPGRADES)[number]) => upgradeCost(u.id, s.upgrades[u.id]);
      const need = (u: (typeof UPGRADES)[number]) => upgradeLevelNeed(u.id, s.upgrades[u.id]) ?? 0;
      const open = UPGRADES.filter((u) => s.upgrades[u.id] < u.maxLevel && s.level >= need(u));
      const best = open.filter((u) => s.coins >= cost(u)).sort((a, b) => cost(a) - cost(b))[0]
        ?? open.sort((a, b) => cost(a) - cost(b))[0];
      const list = best ? [best, ...UPGRADES.filter((u) => u !== best)] : UPGRADES;
      const delta = (id: string, l: number): string => {
        switch (id) {
          case 'speed': return `Yürüme hızı ${l ? `+%${12 * l} → ` : ''}<b>+%${12 * (l + 1)}</b>`;
          case 'basket': return `Sepet ${BASKET_BASE + BASKET_PER_TIER * l} → <b>${BASKET_BASE + BASKET_PER_TIER * (l + 1)}</b>`;
          case 'growth': return `Büyüme süresi ${l ? `-%${Math.round(GROWTH_PER_TIER * 100 * l)} → ` : ''}<b>-%${Math.round(GROWTH_PER_TIER * 100 * (l + 1))}</b>`;
          default: return `Her hasatta ${l ? `+${l} → ` : ''}<b>+${l + 1}</b> ürün`;
        }
      };
      const rows = list.map((u) => {
        const lvl = s.upgrades[u.id];
        const max = lvl >= u.maxLevel;
        const c = cost(u);
        const lv = need(u);
        const locked = !max && s.level < lv;
        const cls = max ? 'max' : locked ? 'cant locked' : s.coins >= c ? '' : 'cant';
        const dots = Array.from({ length: u.maxLevel }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('');
        const rec = u === best && !max && !locked;
        const desc = max ? u.desc : locked ? `${lvl === 0 ? 'Açılır' : 'Sıradaki kademe'}: <b>seviye ${lv}</b>` : delta(u.id, lvl);
        return `<div class="up-row ${rec ? 'rec' : ''} ${locked ? 'locked' : ''}">
          ${rec ? '<span class="rec-badge">Önerilen</span>' : ''}
          <div class="up-ic">${ICONS[UP_ICONS[u.id] ?? 'star']}</div>
          <div class="up-info"><div class="up-name">${u.name}</div><div class="up-desc">${desc}</div><div class="up-lv"><div class="dots ${u.maxLevel > 7 ? 'many' : ''}">${dots}</div><small>${lvl}/${u.maxLevel}</small></div></div>
          <button class="buy ${cls}" data-up="${u.id}" ${locked ? 'disabled' : ''}>${max ? 'MAKS' : locked ? `${ICONS.lock}Sv ${lv}` : `${ICONS.coin}${fmt(c)}`}</button>
        </div>`;
      }).join('');
      this.el.modal.innerHTML = `<div class="modal-back"><div class="panel interactive">
        <div class="panel-head"><span class="ph-gap"></span><h2>Dükkân</h2><button class="close">✕</button></div>
        ${rows}
      </div></div>`;
      this.el.modal.querySelector('.close')!.addEventListener('click', () => this.closeShop());
      this.el.modal.querySelector('.modal-back')!.addEventListener('click', (e) => {
        this.backdrop(e);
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

  /** Yeni bölüm kartı: ortada, "Devam" ile kapanır. */
  chapterCard(ch: ChapterDef, onClose: () => void): void {
    this.shopOpen = true;
    this.live = null;
    this.boardRender = null;
    const icon = ICONS[ch.icon];
    this.el.modal.innerHTML = `<div class="modal-back"><div class="panel interactive chapter-card">
      <div class="ch-ic">${icon}</div>
      <div class="ch-kicker">Yeni bölüm</div>
      <h2>Bölüm ${ch.n}: ${ch.title}</h2>
      <p class="ch-blurb">${ch.blurb}</p>
      <div class="ch-list">${ch.brings.map((b) => `<div>${ICONS.star}<span>${b}</span></div>`).join('')}</div>
      <button class="buy wide" data-ch-go>Devam</button>
    </div></div>`;
    this.el.modal.querySelector('[data-ch-go]')!.addEventListener('click', () => {
      this.closeShop();
      onClose();
    });
    this.onShopChange?.();
  }

  /** Admin paneli (yalnız Test kaydında). İşlemler main.ts'ten gelir; panel değer değişince yeniden çizilir. */
  openAdmin(h: AdminHandlers): void {
    const game = this.game;
    let sure = '';
    const sig = () => {
      const s = game.state;
      const q = game.questState('nine');
      return [s.level, s.xp, s.coins, s.gems, s.wood, s.hearts, JSON.stringify(s.basket), q.index, q.status, q.done, h.clockText(), h.fps(), sure,
        s.luck, s.cal.season, s.cal.fest, !!festival(game)].join('|');
    };
    const btn = (a: string, label: string, cls = '') => `<button class="buy small ${cls}" data-a="${a}">${label}</button>`;
    const draw = () => {
      const s = game.state;
      const q = game.quest('nine');
      const ch = chapterOf(s.level);
      this.el.modal.innerHTML = `<div class="modal-back"><div class="panel interactive admin-panel">
        <div class="panel-head"><span class="ph-gap"></span><h2>Admin</h2><button class="close">✕</button></div>
        <div class="adm-sec"><div class="adm-h">Kayıt: <b>${h.slot === 'test' ? 'Test kaydı' : 'Oyunum'}</b></div>
          <div class="adm-row">${btn('switch', 'Kayıt değiştir')}${btn('reset', sure === 'reset' ? 'Emin misin?' : 'Bu kaydı sıfırla', 'danger')}</div></div>
        <div class="adm-sec"><div class="adm-h">Seviye <b>${s.level}</b> · Bölüm ${ch.n}: ${ch.title}</div>
          <div class="adm-row">${btn('lv-1', '–1')}${btn('lv+1', '+1')}${btn('lv+4', '+4')}</div>
          <div class="adm-row">${CHAPTERS.map((c) => c.n).map((n) => btn(`ch${n}`, `Bölüm ${n}`, ch.n === n ? 'on' : 'cant')).join('')}</div></div>
        <div class="adm-sec"><div class="adm-h">Kaynak · ${ICONS.coin}${s.coins} ${ICONS.gem}${s.gems} ${ICONS.wood}${s.wood} ${ICONS.heart}${s.hearts}</div>
          <div class="adm-row">${btn('coins100', `+100 ${ICONS.coin}`)}${btn('coins1000', `+1000 ${ICONS.coin}`)}${btn('gems', `+10 ${ICONS.gem}`)}${btn('wood', `+20 ${ICONS.wood}`)}${btn('hearts', `+10 ${ICONS.heart}`)}</div>
          <div class="adm-row">${btn('fill', `Sepete +5 ${ICONS.basket}`)}${btn('empty', 'Sepeti boşalt', 'cant')}</div></div>
        <div class="adm-sec"><div class="adm-h">Zaman · ${h.clockText()}</div>
          <div class="adm-row">${btn('t60', '+1 dk')}${btn('t600', '+10 dk')}${btn('t3600', '+1 sa')}${btn('day', `Yarına atla ${ICONS.moon}`)}</div></div>
        <div class="adm-sec"><div class="adm-h">Görevler · Nine: <b>${q.title}</b> (${({ new: 'yeni', active: 'sürüyor', ready: 'hazır', locked: 'seviye bekliyor', resting: 'yarın' } as Record<string, string>)[game.giverStatus('nine')] ?? game.giverStatus('nine')})</div>
          <div class="adm-row">${btn('qready', 'Görevi hazır yap')}${btn('qskip', 'Hikâyede ileri')}${btn('daily', 'Günlük hakları yenile')}${btn('guests', 'Misafirler hazır')}</div></div>
        <div class="adm-sec"><div class="adm-h">Uzun vadeli · ${seasonDef(s, now()).name}${s.cal.season ? ' (seçili)' : ''} · festival ${festival(game) ? 'açık' : 'kapalı'}${s.cal.fest === null ? '' : ' (elle)'}</div>
          <div class="adm-row">${btn('season', 'Mevsim değiştir')}${btn('fest', 'Festival aç/kapa')}${btn('festDone', `Festival görevleri + 20 ${ICONS.token}`)}</div>
          <div class="adm-row">${btn('luck', s.luck ? 'Nadir eşya: her işte' : 'Nadir eşya: normal', s.luck ? 'on' : 'cant')}${btn('mastery', 'Ustalık +1 yıldız')}${btn('trader', 'Tüccarı çağır')}</div>
          <div class="adm-row">${btn('weekDone', 'Şenlik görevlerini bitir')}${btn('newWeek', 'Yeni hafta')}${btn('login', 'Giriş ödülünü yenile')}${btn('wear', 'Hediye giydir')}</div></div>
        <div class="adm-sec"><div class="adm-h">Dostluk ${ICONS.heart}</div>
          <div class="adm-row">${h.friendList().map((f) => btn(`fr-${f.id}`, `${f.name} ${f.hearts}/5 +1`, f.hearts >= 5 ? 'cant' : '')).join('') || '<small>Henüz misafir yok</small>'}</div>
          <div class="adm-row">${btn('giftReset', 'Hediye hakkını yenile')}</div></div>
        <div class="adm-sec"><div class="adm-row">${btn('fps', h.fps() ? 'FPS gizle' : 'FPS göster', 'cant')}${btn('gfx', h.lowGfx() ? 'Grafik: düşük' : 'Grafik: yüksek', h.lowGfx() ? 'cant' : 'on')}</div></div>
      </div></div>`;
      const m = this.el.modal;
      m.querySelector('.close')!.addEventListener('click', () => this.closeShop());
      m.querySelector('.modal-back')!.addEventListener('click', (e) => { this.backdrop(e); });
      m.querySelectorAll<HTMLElement>('[data-a]').forEach((b) => b.addEventListener('click', () => {
        const a = b.dataset.a!;
        if (a === 'reset') {
          if (sure !== 'reset') { sure = 'reset'; this.live?.render(); return; }
          return h.resetSlot();
        }
        sure = '';
        if (a === 'switch') return h.switchSlot();
        if (a.startsWith('lv')) h.level(s.level + Number(a.slice(2)));
        else if (a.startsWith('ch')) h.chapter(Number(a.slice(2)));
        else if (a === 't60' || a === 't600' || a === 't3600') h.skip(Number(a.slice(1)));
        else if (a === 'fps') h.toggleFps();
        else if (a === 'gfx') h.toggleGfx();
        else if (a.startsWith('fr-')) h.friendHeart(a.slice(3));
        else (h as unknown as Record<string, () => void>)[a]?.();
        this.live?.render();
      }));
    };
    this.openLive('admin', sig, draw);
  }

  /** Defter: Şenlik / Albüm / Ustalık / Rozetler. */
  openBook(h: BookHandlers, start: BookTab = 'fest'): void {
    const game = this.game;
    let tab: BookTab = start;
    let scroll = 0;
    const sig = () => {
      const s = game.state;
      return [tab, s.coins, s.gems, JSON.stringify(s.counters), JSON.stringify(s.album), JSON.stringify(s.week.claimed), JSON.stringify(s.fest), s.hat,
        s.badges.length, JSON.stringify(s.mastery), Math.floor(now() / 60000), s.cal.season, s.cal.fest].join('|');
    };
    const draw = () => {
      const old = this.el.modal.querySelector<HTMLElement>('.bk-body');
      if (old) scroll = old.scrollTop;
      const tabs = BOOK_TABS.map(([id, label, ic]) => `<button class="bk-tab ${tab === id ? 'on' : ''}" data-tab="${id}">${ICONS[ic]}<span>${label}</span></button>`).join('');
      this.el.modal.innerHTML = `<div class="modal-back"><div class="panel interactive book-panel">
        <div class="panel-head"><button class="snd-btn" aria-label="${this.muted ? 'Sesi aç' : 'Sesi kapat'}">${this.muted ? ICONS.mute : ICONS.sound}</button><h2>Defter</h2><button class="close">✕</button></div>
        <div class="bk-tabs">${tabs}</div>
        <div class="bk-body">${bookBody(game, tab)}</div>
      </div></div>`;
      const m = this.el.modal;
      const body = m.querySelector<HTMLElement>('.bk-body')!;
      body.scrollTop = scroll;
      m.querySelector('.close')!.addEventListener('click', () => this.closeShop());
      m.querySelector('.modal-back')!.addEventListener('click', (e) => { this.backdrop(e); });
      m.querySelector('.snd-btn')!.addEventListener('click', () => { this.muted = !this.muted; this.onMute?.(this.muted); this.live?.render(); });
      m.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab as BookTab; scroll = 0; body.scrollTop = 0; this.live?.render(); m.querySelector<HTMLElement>('.bk-body')!.scrollTop = 0; }));
      m.querySelectorAll<HTMLElement>('[data-chest]').forEach((b) => b.addEventListener('click', () => h.chest(Number(b.dataset.chest))));
      m.querySelectorAll<HTMLElement>('[data-fest-task]').forEach((b) => b.addEventListener('click', () => h.festTask(Number(b.dataset.festTask))));
      m.querySelectorAll<HTMLElement>('[data-fest-buy]').forEach((b) => b.addEventListener('click', () => h.festBuy(b.dataset.festBuy!)));
      m.querySelectorAll<HTMLElement>('[data-hat]').forEach((b) => b.addEventListener('click', () => h.hat(b.dataset.hat!)));
    };
    this.openLive('book', sig, draw);
  }

  /** Giriş takvimi kartı: "Al" ile ödül alınır, kart kapanır. */
  loginCard(onClaim: () => void): void {
    this.shopOpen = true;
    this.live = null;
    this.boardRender = null;
    this.el.modal.innerHTML = loginCardHtml(this.game);
    const btn = this.el.modal.querySelector<HTMLButtonElement>('[data-login]')!;
    btn.addEventListener('click', () => {
      btn.disabled = true;
      onClaim();
      this.el.modal.querySelector('.lg-day.now')?.classList.add('got');
      setTimeout(() => this.closeShop(), 650);
    });
    this.onShopChange?.();
  }

  /** Yeni mevsim kartı. */
  seasonCard(def: SeasonDef, onClose: () => void): void {
    this.shopOpen = true;
    this.live = null;
    this.boardRender = null;
    this.el.modal.innerHTML = seasonCardHtml(def);
    this.el.modal.querySelector('[data-season-go]')!.addEventListener('click', () => {
      this.closeShop();
      onClose();
    });
    this.onShopChange?.();
  }

  /** Gezgin tüccar paneli. */
  openTrader(buy: (i: number) => void): void {
    const game = this.game;
    const sig = () => [traderVisit(game), JSON.stringify(game.state.trader.bought), game.state.coins, Math.floor(now() / 60000)].join('|');
    const draw = () => {
      this.el.modal.innerHTML = traderHtml(game);
      const m = this.el.modal;
      m.querySelector('.close')!.addEventListener('click', () => this.closeShop());
      m.querySelector('.modal-back')!.addEventListener('click', (e) => { this.backdrop(e); });
      m.querySelectorAll<HTMLElement>('[data-trade]').forEach((b) => b.addEventListener('click', () => buy(Number(b.dataset.trade))));
    };
    this.openLive('trader', sig, draw);
  }

  /** Albüm / ustalık / rozet bildirimi: ikonlu, renkli. */
  rareToast(icon: string, title: string, sub: string, cls = 'rare'): void {
    const html = `<span class="rt-ic">${icon}</span><span class="rt-t"><b>${title}</b><small>${sub}</small></span>`;
    this.toastQueue.push({ html, cls: `rare-toast ${cls}`, ms: 3600 });
    this.pumpToasts();
  }

  setNearMarket(v: boolean): void {
    this.nearMarket = v;
  }

  /**
   * Çanta: sepetteki ürünler kutucuklarda. Pazarın yanındaysa kutucuk tezgâha sürüklenince
   * o ürünün hepsi satılır; kutucuğa dokununca adet seçici açılır.
   */
  openBag(h: { sell(id: string, n?: number): void; sellAll(): void; shop(): void }): void {
    const game = this.game;
    let sel: string | null = null;
    let qty = 1;
    let bounce = false;
    const sig = () => [JSON.stringify(game.state.basket), basketCapacity(game.state), this.nearMarket, sel, qty].join('|');
    const draw = () => {
      const s = game.state;
      const items = Object.entries(s.basket).filter(([, n]) => n > 0);
      if (sel && !s.basket[sel]) sel = null;
      if (sel) qty = Math.max(1, Math.min(qty, s.basket[sel]));
      const bc = basketCount(s), cap = basketCapacity(s);
      const keep = game.promised();
      const kept = Object.keys(keep).length > 0;
      const total = items.reduce((a, [id, n]) => a + (n - (keep[id] ?? 0)) * sellPrice(s, id), 0);
      const tiles = items.map(([id, n]) => `<div class="bag-tile ${sel === id ? 'sel' : ''}" data-id="${id}">
          <div class="bt-ic">${cropIcon(id)}</div><b class="bt-n">${n}</b>${keep[id] ? `<span class="bt-k">${ICONS.quest}${keep[id]}</span>` : ''}
          <div class="bt-p">${ICONS.coin}${sellPrice(s, id)}</div></div>`).join('');
      const near = this.nearMarket;
      const fill = Math.min(100, Math.round((bc / cap) * 100));
      let foot = '';
      if (!items.length) foot = '<div class="bag-empty">Çantan boş. Tarladan hasat et, hayvanlardan ürün topla!</div>';
      else if (near) {
        const step = sel ? `<div class="bag-step">
            <span class="bs-ic">${cropIcon(sel)}</span><span class="bs-name">${itemName(sel)}</span>
            <button class="bs-b" data-q="-1">–</button><b class="bs-q">${qty}</b><button class="bs-b" data-q="1">+</button>
            <button class="buy small" data-sell-one>Sat ${ICONS.coin}${qty * sellPrice(s, sel)}</button></div>` : '';
        foot = `<div class="bag-stall ${bounce ? 'bump' : ''}" data-k2="stall">${ICONS.shop}<span>Satmak istediğin ürünü <b>tezgâha sürükle</b></span></div>
          ${step}
          ${kept ? `<div class="bag-hint">${ICONS.quest} işaretliler ricalar için ayrıldı</div>` : ''}
          <button class="buy wide" data-sell-all ${total ? '' : 'disabled'}>${kept ? 'Fazlasını sat' : 'Hepsini sat'}<span class="c-cost">${ICONS.coin}${fmt(total)}</span></button>`;
      } else {
        foot = '<div class="bag-hint">Satmak için pazar tezgâhının yanına git.</div>';
      }
      const basketUp = UPGRADE_BY_ID.basket;
      const canUp = s.upgrades.basket < basketUp.maxLevel;
      const upNeed = upgradeLevelNeed('basket', s.upgrades.basket) ?? 0;
      const upLine = !canUp || bc < cap * 0.8 ? ''
        : s.level < upNeed
          ? `<div class="bag-up soft">${ICONS.basket}<span>Sıradaki <b>Büyük Sepet</b> seviye ${numLoc(upNeed)} açılır</span></div>`
          : `<button class="bag-up" data-shop>${ICONS.basket}<span>Dükkânda <b>Büyük Sepet</b>: ${cap} → ${cap + BASKET_PER_TIER}</span><span class="c-cost">${ICONS.coin}${fmt(upgradeCost('basket', s.upgrades.basket))}</span></button>`;
      this.el.modal.innerHTML = `<div class="modal-back"><div class="panel interactive bag-panel">
        <div class="panel-head"><span class="ph-gap"></span><h2>Çanta</h2><button class="close">✕</button></div>
        <div class="bag-cap"><div class="bag-bar"><i style="width:${fill}%" class="${bc >= cap ? 'full' : ''}"></i></div><span>${bc}/${cap}</span></div>
        <div class="bag-body"><div class="bag-grid ${items.length > 12 ? 'many' : ''}">${tiles}</div>
        <div class="bag-foot">${foot}${upLine}</div></div>
      </div></div>`;
      bounce = false;
      const m = this.el.modal;
      m.querySelector('.close')!.addEventListener('click', () => this.closeShop());
      m.querySelector('.modal-back')!.addEventListener('click', (e) => { this.backdrop(e); });
      m.querySelector('[data-shop]')?.addEventListener('click', () => h.shop());
      m.querySelector('[data-sell-all]')?.addEventListener('click', () => { bounce = true; sel = null; h.sellAll(); live(); });
      m.querySelector('[data-sell-one]')?.addEventListener('click', () => { if (sel) { bounce = true; h.sell(sel, qty); live(); } });
      m.querySelectorAll<HTMLElement>('[data-q]').forEach((b) => b.addEventListener('click', () => {
        if (!sel) return;
        qty = Math.max(1, Math.min(s.basket[sel] ?? 1, qty + Number(b.dataset.q)));
        live();
      }));
      m.querySelectorAll<HTMLElement>('.bag-tile').forEach((t) => this.dragTile(t, (dropped) => {
        const id = t.dataset.id!;
        if (dropped) { bounce = true; sel = null; h.sell(id); live(); return; }
        if (sel === id) sel = null; else { sel = id; qty = s.basket[id] ?? 1; }
        live();
      }));
    };
    const live = () => this.live?.render();
    this.openLive('bag', sig, draw);
  }

  /** Kutucuğu sürükleme: tezgâha bırakılırsa done(true), kısa dokunuşta done(false). */
  private dragging = false;
  private dragTile(tile: HTMLElement, done: (dropped: boolean) => void): void {
    tile.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.dragging = true;
      const sx = e.clientX, sy = e.clientY;
      let ghost: HTMLElement | null = null;
      const stall = () => this.el.modal.querySelector<HTMLElement>('.bag-stall');
      const over = (x: number, y: number) => {
        const r = stall()?.getBoundingClientRect();
        return !!r && x >= r.left - 12 && x <= r.right + 12 && y >= r.top - 16 && y <= r.bottom + 16;
      };
      try { tile.setPointerCapture(e.pointerId); } catch { /* eski tarayıcılar */ }
      const move = (ev: PointerEvent) => {
        if (!ghost && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 8) {
          if (!stall()) return;
          ghost = tile.cloneNode(true) as HTMLElement;
          ghost.classList.add('bag-ghost');
          this.el.modal.appendChild(ghost);
          tile.classList.add('dragging');
        }
        if (ghost) {
          ghost.style.left = `${ev.clientX}px`;
          ghost.style.top = `${ev.clientY}px`;
          stall()?.classList.toggle('hot', over(ev.clientX, ev.clientY));
        }
      };
      const up = (ev: PointerEvent) => {
        this.dragging = false;
        tile.removeEventListener('pointermove', move);
        tile.removeEventListener('pointerup', up);
        tile.removeEventListener('pointercancel', up);
        if (ghost) {
          ghost.remove();
          tile.classList.remove('dragging');
          stall()?.classList.remove('hot');
          if (ev.type === 'pointerup' && over(ev.clientX, ev.clientY)) done(true);
        } else if (ev.type === 'pointerup') done(false);
      };
      tile.addEventListener('pointermove', move);
      tile.addEventListener('pointerup', up);
      tile.addEventListener('pointercancel', up);
    });
  }

  /**
   * Kümes paneli: 5 seviyelik merdiven, şu anki ve sonraki seviyenin farkı, geliştirme butonu.
   * onUpgrade true dönerse panel yeniden çizilir.
   */
  openCoop(onUpgrade: () => void): void {
    this.shopOpen = true;
    this.live = null;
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
        btn = `<button class="buy wide ${lacks.length ? 'cant' : ''}" data-coop>${lvl === 0 ? 'Kümesi kur' : `Seviye ${numDat(lvl + 1)} geliştir`}<span class="c-cost">${cost}</span></button>`;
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
        <div class="panel-head"><span class="ph-gap"></span><h2>Tavuk Kümesi</h2><button class="close">✕</button></div>
        <div class="c-cols"><div><div class="c-hero"><div class="c-big">${ICONS.coop}</div><div><div class="c-lv">${lvl ? `Seviye ${lvl}${lvl === COOP_MAX_LEVEL ? ' · MAKS' : ''}` : 'Henüz kurulmadı'}</div><div class="cstars">${stars}</div></div></div>
        <div class="cstats">${stats}</div></div>
        <div>${btn}${why}
        <div class="c-ladder">${ladder}</div></div></div>
      </div></div>`;
      this.el.modal.querySelector('.close')!.addEventListener('click', () => this.closeShop());
      this.el.modal.querySelector('.modal-back')!.addEventListener('click', (e) => {
        this.backdrop(e);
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
    this.live = null;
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
          <div class="ord-who"><div class="ord-face">${villagerPortrait(c.id)}</div>${ok ? `<span class="ord-heart">${ICONS.heart}</span>` : ''}<div class="ord-txt"><div class="ord-name">${c.name}</div><div class="ord-note">${notes[o.note] ?? ''}</div></div></div>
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
        <div class="panel-head"><span class="ph-gap"></span><h2>Sipariş Panosu</h2><button class="close">✕</button></div>
        <div class="ord-row">${cards}</div>
        <div class="ord-daily ${b.chest ? 'got' : ''}">
          <span class="od-chest">${ICONS.chest}</span>
          <div class="od-body"><div class="od-title">${b.chest ? 'Bugünün sandığı alındı! Yarın yenisi' : `Bugün ${DAILY_ORDER_GOAL} sipariş: sandık hediye`}</div><div class="od-pips">${pips}</div></div>
          <span class="od-reward">${b.chest ? '✓' : `${ICONS.coin}${chest.coins} ${ICONS.gem}${chest.gems}`}</span>
        </div>
      </div></div>`;
      this.el.modal.querySelector('.close')!.addEventListener('click', () => this.closeShop());
      this.el.modal.querySelector('.modal-back')!.addEventListener('click', (e) => {
        this.backdrop(e);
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

  /** Panel iskeleti: başlık, kapatma, arka plana dokununca kapanma. */
  private mountPanel(cls: string, title: string, body: string): void {
    this.el.modal.innerHTML = `<div class="modal-back"><div class="panel interactive ${cls}">
      <div class="panel-head"><span class="ph-gap"></span><h2>${title}</h2><button class="close">✕</button></div>
      ${body}
    </div></div>`;
    this.el.modal.querySelector('.close')!.addEventListener('click', () => this.closeShop());
    this.el.modal.querySelector('.modal-back')!.addEventListener('click', (e) => {
      this.backdrop(e);
    });
  }

  private openLive(kind: string, sig: () => string, draw: () => void): void {
    this.shopOpen = true;
    this.boardRender = null;
    const live = { kind, sig, last: '', render: () => { live.last = sig(); draw(); } };
    this.live = live;
    live.render();
    this.onShopChange?.();
  }

  /** Açık olan canlı panel ('workshop:mill', 'heart' …). */
  get livePanel(): string | null {
    return this.live?.kind ?? null;
  }

  /**
   * Atölye paneli. Kurulmadıysa: tanıtım + "Kur". Kuruluysa: üretim sırası (yuvalar, sayaçlar, "Topla")
   * ve tarif kartları (girdiler elde / istenen, süre, değer, "Başlat").
   */
  openWorkshop(id: FactoryId, h: { build(): void; start(recipe: string): void; collect(): void }): void {
    const game = this.game;
    const def = FACTORY_BY_ID[id];
    const icon = (k: string) => cropIcon(k);
    const sig = () => {
      const s = game.state;
      const f = s.factories[id];
      const t = now();
      const inputs = new Set(def.recipes.flatMap((r) => Object.keys(r.inputs)));
      return [s.level, s.coins >= def.coins, s.wood >= def.wood, f.built, factorySlots(s, id), basketCount(s) >= basketCapacity(s),
        f.queue.map((j) => `${j.recipe}${j.endsAt <= t ? '+' : ''}`).join(','),
        [...inputs].map((k) => s.basket[k] ?? 0).join(',')].join('|');
    };
    const draw = () => {
      const s = game.state;
      const f = s.factories[id];
      if (!f.built) {
        const lacks: string[] = [];
        if (!game.factoryUnlocked(id)) lacks.push(s.level < def.level ? `Seviye ${def.level} olmalısın` : 'Önce köprü onarılmalı');
        else {
          if (s.coins < def.coins) lacks.push('Altın yetmiyor');
          if (s.wood < def.wood) lacks.push('Odun yetmiyor');
        }
        const list = def.recipes.map((r) => `<div class="wk-pre">${Object.entries(r.inputs).map(([k, n]) => `<span>${icon(k)}${n}</span>`).join('')}<b>→</b><span>${icon(r.output)}${r.amount}</span>${r.level > def.level ? `<em>Sv ${r.level}</em>` : ''}</div>`).join('');
        this.mountPanel('wk-panel', def.name, `
          <div class="c-hero"><div class="c-big wk-big">${icon(id)}</div><div><div class="c-lv">Henüz kurulmadı</div><div class="wk-blurb">${def.blurb}</div></div></div>
          <div class="wk-pres">${list}</div>
          <button class="buy wide ${lacks.length ? 'cant' : ''}" data-build>${def.name} kur<span class="c-cost">${ICONS.coin}${fmt(def.coins)} ${ICONS.wood}${def.wood}</span></button>
          ${lacks.length ? `<div class="c-why">${lacks.join(' · ')}</div>` : ''}`);
        this.el.modal.querySelector('[data-build]')!.addEventListener('click', () => h.build());
        return;
      }
      const t = now();
      const slots = factorySlots(s, id);
      const ready = f.queue.filter((j) => j.endsAt <= t).length;
      const cells = Array.from({ length: slots }, (_, k) => {
        const j = f.queue[k];
        if (!j) return `<div class="wk-slot empty"><span>Boş</span></div>`;
        const r = RECIPE_BY_ID[j.recipe];
        if (j.endsAt <= t) return `<div class="wk-slot done"><span class="wk-ic">${icon(r.output)}</span><b>Hazır</b></div>`;
        const waiting = j.startsAt > t;
        return `<div class="wk-slot ${waiting ? 'wait' : 'run'}"><span class="wk-ic">${icon(r.output)}</span>
          <b data-at="${j.endsAt}">${formatDuration(Math.max(0, (j.endsAt - t) / 1000))}</b>
          <span class="timer-bar"><i data-from="${j.startsAt}" data-to="${j.endsAt}" style="width:0%"></i></span></div>`;
      }).join('');
      const full = f.queue.length >= slots;
      const mult = craftMultiplier(s);
      const all = def.recipes.filter((r) => r.level <= s.level + 2);
      const cards = all.map((r) => {
        if (r.level > s.level) {
          return `<div class="rc locked"><span class="rc-ic">${icon(r.output)}</span><div class="rc-body"><div class="rc-name">${itemName(r.output)}</div><div class="rc-sub">${ICONS.lock} Seviye ${numLoc(r.level)} açılır</div></div></div>`;
        }
        const miss = game.missingFor(r.id);
        const ins = Object.entries(r.inputs).map(([k, n]) => {
          const have = s.basket[k] ?? 0;
          return `<span class="oi ${have >= n ? 'ok' : ''}"><span class="oi-ic">${icon(k)}</span><span class="oi-n">${Math.min(have, n)}/${n}</span></span>`;
        }).join('');
        const can = !miss.length && !full;
        return `<div class="rc ${can ? 'can' : ''}">
          <span class="rc-ic">${icon(r.output)}</span>
          <div class="rc-body">
            <div class="rc-name">${itemName(r.output)}${r.amount > 1 ? ` ×${r.amount}` : ''} <span class="rc-val">${ICONS.coin}${itemPrice(r.output) * r.amount}</span></div>
            <div class="rc-ins">${ins}</div>
            <div class="rc-sub">${ICONS.clock}${formatDuration(r.seconds * mult)}</div>
          </div>
          <button class="buy ${can ? '' : 'cant'}" data-start="${r.id}">Başlat</button>
        </div>`;
      }).join('');
      this.mountPanel('wk-panel', def.name, `
        <div class="wk-queue-head"><span>Üretim sırası</span><small>${f.queue.length}/${slots}</small></div>
        <div class="wk-slots" style="--n:${slots}">${cells}</div>
        ${ready ? `<button class="buy wide wk-collect" data-collect>${ICONS.basket} Topla<span class="c-cost">${ready} ürün hazır</span></button>` : ''}
        ${full ? '<div class="c-why">Sıra dolu: bir ürün bitince yenisini başlat</div>' : ''}
        <div class="rc-list">${cards}</div>`);
      this.el.modal.querySelector('[data-collect]')?.addEventListener('click', () => h.collect());
      this.el.modal.querySelectorAll<HTMLButtonElement>('[data-start]').forEach((b) => b.addEventListener('click', () => h.start(b.dataset.start!)));
    };
    this.openLive(`workshop:${id}`, sig, draw);
  }

  /**
   * Adanın Kalbi paneli: üstte harcanabilir kalpler ve kilometre taşları; uyanmadıysa tek "Uyanış" sepeti,
   * uyandıysa 4 kök sekmesi ve seçili kökün basamak merdiveni (biten ✓, sıradaki, seviyesi gelmeyen kilitli).
   * Sıradaki basamağın sepeti kalem kalem "Bırak" + "Hepsini bırak"; merdivendeki başka basamağa dokununca
   * o basamağın ne istediği ve ne verdiği görünür. Bütün basamakları biten kök "Tamamlandı" kartı gösterir.
   */
  openHeart(h: { offer(key: BasketKey, id: string): void; offerAll(key: BasketKey): void }): void {
    const game = this.game;
    const rootIcon: Record<RootId, string> = { soil: ICONS.sprout, herd: ICONS.chicken, craft: ICONS.mill, shore: ICONS.shore };
    const lineIcon = (k: string) => (k === 'wood' ? ICONS.wood : k === 'heart' ? ICONS.heart : cropIcon(k));
    const start = () => ROOTS.find((r) => game.nextTier(r)?.open) ?? ROOTS.find((r) => game.nextTier(r)) ?? 'soil';
    let tab: RootId = start();
    /** Merdivende önizlenen basamak (null: sıradaki basamak). */
    let pick: number | null = null;
    const sig = () => {
      const s = game.state;
      return [tab, pick, s.level, s.heart.total, JSON.stringify(s.heart.roots), JSON.stringify(s.heart.given), s.wood, game.spendableHearts(), JSON.stringify(s.basket)].join('|');
    };
    const basketHtml = (key: BasketKey, title: string, gives: string) => {
      const lines = game.basketLines(key) ?? [];
      const rows = lines.map((l) => {
        const done = l.given >= l.need;
        const can = game.canOffer(key, l.id);
        const pct = Math.round((l.given / l.need) * 100);
        return `<div class="hl ${done ? 'done' : ''}">
          <span class="hl-ic">${lineIcon(l.id)}</span>
          <div class="hl-body"><div class="hl-top"><b>${l.given}/${l.need}</b><small>${done ? 'Tamam' : `elinde ${l.have}`}</small></div>
            <span class="timer-bar"><i style="width:${pct}%"></i></span></div>
          ${done ? `<span class="hl-ok">✓</span>` : `<button class="buy small ${can ? '' : 'cant'}" data-offer="${key}|${l.id}">Bırak</button>`}
        </div>`;
      }).join('');
      const any = lines.some((l) => game.canOffer(key, l.id));
      return `<div class="hb">
        <div class="hb-title">${title}</div>
        <div class="hb-gives">${ICONS.star} ${gives}</div>
        <div class="hb-lines">${rows}</div>
        <button class="buy wide ${any ? '' : 'cant'}" data-offer-all="${key}">Elindekileri bırak</button>
      </div>`;
    };
    /** Kökün t. basamağının kartı: biten, beslenebilen ya da kilitli (seviye / önceki basamak). */
    const tierHtml = (root: RootId, t: number) => {
      const def = ROOTS_DEF[root];
      const tier = def.tiers[t - 1];
      const lv = game.state.heart.roots[root];
      const title = `${t}. basamak`;
      if (t <= lv) {
        return `<div class="hb done"><div class="hb-title">${title} <span class="hb-tag">✓ Tamam</span></div><div class="hb-gives">${ICONS.star} ${tier.gives}</div></div>`;
      }
      const open = t === lv + 1 && game.rootTierOpen(t);
      if (open) return basketHtml(`${root}:${t}`, title, tier.gives);
      const why: string[] = [];
      if (t > lv + 1) why.push(`Önce ${lv + 1}. basamak`);
      if (!game.rootTierOpen(t)) why.push(`Seviye ${numLoc(ROOT_TIER_LEVELS[t - 1])} açılır`);
      const pre = Object.entries(tier.items).map(([k, n]) => `<span>${lineIcon(k)}${n}</span>`).join('');
      return `<div class="hb locked">
        <div class="hb-title">${title}</div>
        <div class="hb-gives">${ICONS.star} ${tier.gives}</div>
        <div class="hb-pre">${pre}</div>
        <div class="hb-why">${ICONS.lock} ${why.join(' · ')}</div>
      </div>`;
    };
    const draw = () => {
      const s = game.state;
      const hs = s.heart;
      const total = hs.total;
      const miles = MILESTONES.map((m) => {
        const rw = m.reward;
        const got = `${rw?.gems ? ` · ${ICONS.gem}${rw.gems}` : ''}${rw?.coins ? ` ${ICONS.coin}${rw.coins}` : ''}`;
        return `<div class="hm ${total >= m.total ? 'on' : ''}"><b>${m.total}</b><span>${m.text}${got}</span></div>`;
      }).join('');
      let body: string;
      if (!game.bridgeOpen()) {
        body = basketHtml('awaken', 'Uyanış ikramı', 'Kalp uyanır, Arka Vadi\'ye giden köprü onarılır');
      } else {
        const tabs = ROOTS.map((r) => {
          const lv = hs.roots[r];
          const pips = Array.from({ length: ROOT_MAX }, (_, k) => `<i class="${k < lv ? 'on' : ''}"></i>`).join('');
          return `<button class="ht ${r === tab ? 'sel' : ''} ${lv >= ROOT_MAX ? 'full' : ''}" data-tab="${r}"><span class="ht-ic">${rootIcon[r]}</span><span class="ht-name">${ROOTS_DEF[r].name}</span><span class="ht-pips">${pips}</span></button>`;
        }).join('');
        const def = ROOTS_DEF[tab];
        const lv = hs.roots[tab];
        const next = lv + 1;
        const steps = Array.from({ length: ROOT_MAX }, (_, k) => {
          const t = k + 1;
          const st = t <= lv ? 'done' : t === next && game.rootTierOpen(t) ? 'cur' : 'lock';
          const sub = st === 'done' ? '✓' : st === 'cur' ? 'Sıradaki' : `Sv ${ROOT_TIER_LEVELS[k]}`;
          const sel = (pick ?? (lv >= ROOT_MAX ? null : next)) === t;
          return `<button class="hs ${st} ${sel ? 'sel' : ''}" data-step="${t}"><b>${t}</b><small>${sub}</small></button>`;
        }).join('<i class="hs-link"></i>');
        let card: string;
        if (pick !== null) card = tierHtml(tab, pick);
        else if (lv >= ROOT_MAX) {
          const gl = def.tiers.map((t) => `<li>✓ ${t.gives}</li>`).join('');
          card = `<div class="hb full"><div class="hb-title">${ICONS.star} Tamamlandı</div><div class="hb-sub">${def.name} kökü tamamen büyüdü; bütün basamakları işliyor.</div><ul class="hb-gl">${gl}</ul></div>`;
        } else card = tierHtml(tab, next);
        body = `<div class="ht-row">${tabs}</div>
          <div class="hr-blurb">${rootIcon[tab]}<span><b>${def.name} kökü</b> · ${def.blurb}</span></div>
          <div class="hs-row">${steps}</div>
          ${card}`;
      }
      this.mountPanel('heart-panel', 'Adanın Kalbi', `
        <div class="hh"><span class="hh-heart">${ICONS.heart}<b>${game.spendableHearts()}</b></span><span class="hh-txt">Nine'nin kalplerini de ikram edebilirsin; dostluğunuz azalmaz.</span></div>
        ${body}
        <div class="hm-row"><div class="hm-title">Toplam ikram: <b>${total}</b></div>${miles}</div>`);
      this.el.modal.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) => b.addEventListener('click', () => {
        tab = b.dataset.tab as RootId;
        pick = null;
        this.live?.render();
      }));
      this.el.modal.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((b) => b.addEventListener('click', () => {
        const t = Number(b.dataset.step);
        const lv = game.state.heart.roots[tab];
        // Sıradaki basamağa (ya da biten kökte seçili olana) dokununca varsayılan karta dönülür.
        pick = (lv < ROOT_MAX && t === lv + 1) || pick === t ? null : t;
        this.live?.render();
      }));
      this.el.modal.querySelectorAll<HTMLButtonElement>('[data-offer]').forEach((b) => b.addEventListener('click', () => {
        const [key, id] = b.dataset.offer!.split('|');
        h.offer(key, id);
      }));
      this.el.modal.querySelector<HTMLButtonElement>('[data-offer-all]')?.addEventListener('click', (e) => {
        h.offerAll((e.currentTarget as HTMLElement).dataset.offerAll!);
      });
    };
    this.openLive('heart', sig, draw);
  }

  /** Panodaki bir kartı zıplatır (teslimde). */
  bumpOrder(slot: number): void {
    const el = this.el.modal.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
    if (el) this.bump(el);
  }

  get boardOpen(): boolean {
    return this.boardRender !== null;
  }

  /** Paneli kapatmayı ✕ düğmesi gibi dener (Esc); ✕'i olmayan kartlar (ödül, bölüm) kapanmaz. */
  escape(): void {
    if (this.shopOpen && this.el.modal.querySelector('.close')) this.closeShop();
  }

  /** Panelin dışına dokunmak kapatır; paneli açan çift dokunuşun ikincisi hariç. */
  private backdrop(e: Event): void {
    if (e.target === e.currentTarget && !this.panelJustChanged) this.closeShop();
  }

  closeShop(): void {
    this.shopOpen = false;
    this.dragging = false; // sürüklerken kapatılırsa bırakma olayı gelmez
    this.boardRender = null;
    this.live = null;
    this.el.modal.innerHTML = '';
    this.onShopChange?.();
  }
}
