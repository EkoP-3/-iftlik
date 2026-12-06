/**
 * Sipariş panosu: pazarın yanındaki panoda köylülerin siparişleri asılır.
 * - 3 yuva, her biri bir tür: hızlı (küçük), büyük (sepet dolusu), karışık (2-3 farklı ürün).
 * - Teslim edilen siparişin yerine biraz sonra yenisi gelir. Gün ilerledikçe siparişler büyür,
 *   yenilenme süresi uzar (günün ilk siparişleri kolay ve hızlıdır).
 * - Hızlı siparişler bazen "acil" olur: süre dolmadan teslim edilirse daha çok altın verir, dolarsa müşteri gider.
 * - Beğenilmeyen sipariş değiştirilebilir (kısa bir bekleme sonra yenisi gelir).
 * - Günde DAILY_ORDER_GOAL sipariş tamamlanınca sandık ödülü verilir.
 */
import { PRODUCTS } from './animals';
import { CROP_BY_ID } from './crops';
import type { CritterLook } from './guests';
import type { Reward } from './quests';

export const BOARD_UNLOCK_LEVEL = 3;

export const ORDER_KINDS = ['quick', 'big', 'mix'] as const;
export type OrderKind = (typeof ORDER_KINDS)[number];

export const KIND_INFO: Record<OrderKind, { name: string; mult: number }> = {
  quick: { name: 'Hızlı', mult: 1.3 },
  big: { name: 'Büyük', mult: 1.5 },
  mix: { name: 'Karışık', mult: 1.7 },
};

/** Günlük sandık için gereken sipariş sayısı. */
export const DAILY_ORDER_GOAL = 5;
/** Acil siparişin süresi ve altın çarpanı. */
export const URGENT_S = 300;
export const URGENT_MULT = 1.5;
/** Değiştirilen ya da süresi dolan siparişin yerine yenisinin gelme süresi. */
export const DISCARD_WAIT_S = 30;
export const EXPIRED_WAIT_S = 20;
/** Odunun sipariş ödülündeki birim değeri. */
export const WOOD_VALUE = 4;

/** Teslimden sonra yuvanın yeniden dolma süresi: günün ilk siparişlerinde kısa, sonra uzar. */
export function refillSeconds(doneToday: number): number {
  return Math.min(240, 15 + doneToday * 20);
}

/** Günlük sandık: seviyeyle büyür. */
export function chestReward(level: number): Reward {
  return { coins: 40 + level * 15, gems: 2, xp: 10 + level * 2 };
}

export interface Customer {
  name: string;
  look: CritterLook;
}

/** Siparişi veren köylüler (yalnızca portre olarak görünür). */
export const CUSTOMERS: Customer[] = [
  { name: 'Fırıncı Lale', look: { body: 0xfff4ea, belly: 0xffffff, ear: 'long', snout: 'round', tail: 'puff', acc: 'apron', accColor: 0xffb35c, scale: 1, bg: '#fff1de' } },
  { name: 'Değirmenci Kemal', look: { body: 0x8a6a5a, belly: 0xd9c2b0, ear: 'round', snout: 'round', tail: 'none', acc: 'glasses', accColor: 0x6b4fa0, scale: 1, bg: '#efe6ff' } },
  { name: 'Aşçı Pofuduk', look: { body: 0xc98a5a, belly: 0xf3d9bd, ear: 'round', snout: 'round', tail: 'none', acc: 'apron', accColor: 0xffffff, scale: 1, bg: '#ffeede' } },
  { name: 'Balıkçı Bıyık', look: { body: 0x9aa6b8, belly: 0xffffff, ear: 'pointy', snout: 'round', tail: 'long', acc: 'scarf', accColor: 0x5aa8ff, scale: 1, bg: '#e3f3ff' } },
  { name: 'Çiçekçi Papatya', look: { body: 0xe8935a, belly: 0xffe6cc, ear: 'tuft', snout: 'round', tail: 'puff', acc: 'bow', accColor: 0xff8fc7, scale: 1, bg: '#ffe9f4' } },
  { name: 'Marangoz Gagak', look: { body: 0xf7d34a, belly: 0xfff4c2, ear: 'none', snout: 'beak', tail: 'none', acc: 'postcap', accColor: 0xe8594f, scale: 1, bg: '#fff8d6' } },
  { name: 'Öğretmen Zıpzıp', look: { body: 0x8fd16a, belly: 0xe8ffd0, ear: 'none', snout: 'wide', tail: 'none', acc: 'glasses', accColor: 0x5a3b28, scale: 1, bg: '#eaffdf' } },
  { name: 'Pastacı Fıstık', look: { body: 0xf2c48a, belly: 0xffffff, ear: 'round', snout: 'round', tail: 'none', acc: 'tophat', accColor: 0xff6b8a, scale: 1, bg: '#fff0f4' } },
];

/** Sipariş notları: türüne göre kısa bir istek cümlesi. */
export const ORDER_NOTES: Record<OrderKind | 'urgent', string[]> = {
  quick: ['Yolda giderken alırım!', 'Küçük bir rica...', 'Akşam yemeğine lazım.'],
  big: ['Düğün var, bol bol lazım!', 'Kışlık hazırlık yapıyorum.', 'Bütün köye yetecek kadar!'],
  mix: ['Piknik sepeti hazırlıyorum.', 'Yeni bir tarif deniyorum!', 'Kahvaltı sofrası kuruyorum.'],
  urgent: ['Misafir geliyor, acele!', 'Fırın kızdı, hemen lazım!', 'Tekne kalkmak üzere!'],
};

export interface OrderState {
  kind: OrderKind;
  /** İstenenler: ürün kimliği → adet ('wood' = odun). */
  items: Record<string, number>;
  coins: number;
  xp: number;
  gems: number;
  customer: number;
  note: number;
  /** Acil sipariş: bu ana (Unix ms) kadar teslim edilmeli. 0 = acil değil. */
  until: number;
}

export interface OrderCtx {
  level: number;
  basketCap: number;
  /** Sepete girebilen, şu an üretilebilen ürünler. */
  pool: string[];
  /** Atölyelerde üretilebilen ürünler (karışık siparişlere bazen girer). */
  goods?: string[];
}

export const itemValue = (id: string) => (id === 'wood' ? WOOD_VALUE : CROP_BY_ID[id]?.sellPrice ?? PRODUCTS[id]?.sellPrice ?? 1);

/** Siparişin sepete girecek ürün toplamı (odun sayılmaz). */
export const basketNeed = (items: Record<string, number>) =>
  Object.entries(items).reduce((a, [id, n]) => a + (id === 'wood' ? 0 : n), 0);

/**
 * Yeni bir sipariş üretir. done: bugün tamamlanan sipariş sayısı (zorluk).
 * Siparişin sepete girecek kısmı her zaman sepet kapasitesine sığar.
 */
export function genOrder(kind: OrderKind, ctx: OrderCtx, done: number, r: () => number, nowMs: number): OrderState {
  const pick = <T,>(a: T[]): T => a[Math.floor(r() * a.length) % a.length];
  const pool = ctx.pool.length ? ctx.pool : ['wheat'];
  const cap = Math.max(2, ctx.basketCap);
  const step = Math.min(done, 6);
  const items: Record<string, number> = {};
  const add = (id: string, n: number) => { if (n > 0) items[id] = (items[id] ?? 0) + n; };
  let urgent = false;

  if (kind === 'quick') {
    if (r() < 0.2) add('wood', 3 + step);
    else add(pick(pool), Math.min(Math.ceil(cap * 0.5), 2 + Math.floor(r() * 2) + Math.floor(step / 2)));
    urgent = r() < 0.35;
  } else if (kind === 'big') {
    const total = Math.min(cap, Math.round(cap * (0.55 + 0.08 * step)));
    const a = pick(pool);
    const others = pool.filter((x) => x !== a);
    if (others.length && r() < 0.5) {
      const na = Math.ceil(total * 0.6);
      add(a, na);
      add(pick(others), total - na);
    } else add(a, total);
  } else {
    // Karışık: varsa bir hayvan ürünü mutlaka olsun; tek ürün varsa yanına odun.
    const animal: string[] = pool.filter((x) => x === 'egg' || x === 'milk');
    const rest = pool.filter((x) => !animal.includes(x));
    const ids: string[] = [];
    if (animal.length) ids.push(pick(animal));
    const shuffled = [...rest].sort(() => r() - 0.5);
    while (ids.length < Math.min(3, pool.length) && shuffled.length) ids.push(shuffled.pop()!);
    if (ids.length < 2) ids.push('wood');
    // Atölye ürünü: varsa yarı yarıya bir tane ekle (1-2 adet).
    const goods = ctx.goods ?? [];
    if (goods.length && r() < 0.5) {
      const gid = pick(goods);
      add(gid, 1 + (r() < 0.3 ? 1 : 0));
      if (ids.length > 2) ids.pop();
    }
    let room = cap - basketNeed(items);
    for (const id of ids) {
      const n = 2 + Math.floor(r() * 2) + Math.floor(step / 3);
      if (id === 'wood') add(id, n + 2);
      else {
        const k = Math.min(n, room - (ids.length - 1 - ids.indexOf(id)));
        add(id, Math.max(1, k));
        room -= Math.max(1, k);
      }
    }
  }

  const value = Object.entries(items).reduce((a, [id, n]) => a + n * itemValue(id), 0);
  const total = Object.values(items).reduce((a, b) => a + b, 0);
  const mult = KIND_INFO[kind].mult * (urgent ? URGENT_MULT : 1);
  const gems = kind === 'big' ? (step >= 2 || r() < 0.25 ? 1 : 0) : kind === 'mix' && r() < 0.2 ? 1 : 0;
  const notes = ORDER_NOTES[urgent ? 'urgent' : kind];
  return {
    kind,
    items,
    coins: Math.round(value * mult) + 5,
    xp: Math.max(2, Math.round(total * (kind === 'quick' ? 0.7 : 0.9))),
    gems,
    customer: Math.floor(r() * CUSTOMERS.length) % CUSTOMERS.length,
    note: Math.floor(r() * notes.length) % notes.length,
    until: urgent ? nowMs + URGENT_S * 1000 : 0,
  };
}
