import type { Wearable } from '../data/wearables';
import { FACTORY_IDS, type FactoryId } from '../data/factories';
import { ROOTS, type RootId } from '../data/heart';
import { ORDER_KINDS, type OrderState } from '../data/orders';
import type { QuestGen } from '../data/quests';
import type { WeekTask } from '../data/daily';
import type { SeasonId } from '../data/seasons';
import type { UpgradeId } from '../data/upgrades';
import { PLOT_UNLOCK_COSTS, VALLEY_PLOT_COUNT } from '../data/upgrades';

export const SAVE_VERSION = 12;
export const TREE_COUNT = 9;

export interface PlotState {
  unlocked: boolean;
  cropId: string | null;
  /** Ekim zamanı (Unix ms). */
  plantedAt: number;
  /** Sepet dolduğu için yarım kalan hasatta tarladan alınmış ürün sayısı. */
  taken?: number;
}

export interface TreeState {
  /** Kesildiği an (Unix ms); 0 = ayakta. */
  choppedAt: number;
  /** Ayaktaki ağaca vurulan balta sayısı. */
  hits: number;
}

/**
 * Bir görev verenin (Nine ya da misafir) durumu:
 * - new: görev henüz anlatılmadı (konuşunca kabul edilir; zaten yapılmışsa ödül direkt verilir)
 * - active: hedef sayılıyor
 * - ready: hedef tamam, ödül için görev verene dön
 */
export interface QuestState {
  /**
   * Nine: hikâyede sıradaki görev (STORY_QUESTS sırası). Misafir: tamamlanan görev sayısı.
   * Nine'nin hikâye dışı ricaları ayrıca `daily` ile sayılır.
   */
  index: number;
  /** Nine'nin tamamladığı günlük (hikâye dışı) rica sayısı. */
  daily?: number;
  /** Nine'nin şu anki görevi hikâyeden mi günlük ricadan mı (kabul edilince sabitlenir). */
  cur?: 'story' | 'daily';
  /** Hikâye sırası değişince önceden bitirilmiş, ileride yer alan hikâye görevleri (atlanır). */
  skip?: string[];
  status: 'new' | 'active' | 'ready';
  progress: number;
  /** Bir önceki görev bitince sayaçların değeri (sayaç görevleri buradan sayılır). */
  base: Record<string, number>;
  /** Günlük sayımın günü (yerel tarih) ve o gün tamamlanan görev sayısı. */
  day: string;
  done: number;
  /** Hikâye dışı görevin tarifi (şablon, adet, ürün, zincir adımı...). */
  gen?: QuestGen;
  /** Misafirle tanışıldı mı (selam sözleri bir kez söylenir). */
  met?: boolean;
  /** Görevin kabul edildiği an (süreli bonus için). */
  acceptedAt?: number;
  /** Görev süreli bonusun süresi içinde bitti mi? */
  bonusOk?: boolean;
}

export const newQuestState = (base: Record<string, number> = {}): QuestState => ({
  index: 0, status: 'new', progress: 0, base: { ...base }, day: '', done: 0,
});

/** Sipariş panosundaki bir yuva: sipariş ya da boşsa yenisinin geleceği an. */
export interface BoardSlot {
  order: OrderState | null;
  readyAt: number;
}

export interface BoardState {
  slots: BoardSlot[];
  /** Günlük sayım: gün, bugün tamamlanan sipariş, sandık alındı mı. */
  day: string;
  done: number;
  chest: boolean;
  /** Sipariş üretimi için sayaç (her siparişte bir artar). */
  seq: number;
}

export const newBoard = (): BoardState => ({
  slots: ORDER_KINDS.map(() => ({ order: null, readyAt: 0 })), day: '', done: 0, chest: false, seq: 1,
});

export interface CowState {
  /** Bu ineğin şu anki sağım turunun başladığı an. */
  startedAt: number;
  /** Sepete sığmadığı için bekleyen süt. */
  waiting: number;
}

/** Yön okunun öğrettiği yerler; hepsi öğrenilince ok kaybolur. */
export const PLACES = ['house', 'field', 'grove', 'market', 'shop', 'coop', 'dairy', 'board', 'heart', 'mill'] as const;
export type Place = (typeof PLACES)[number];

/** Tavuk kümesi. level 0 = henüz kurulmadı. */
export interface CoopState {
  level: number;
  /** Şu anki yumurtlama turunun başladığı an (Unix ms). */
  startedAt: number;
  /** Sepete sığmadığı için yuvada bekleyen yumurtalar. */
  waiting: number;
}

/** Atölyede sıradaki bir iş: tarif ve bitiş anı (Unix ms). */
export interface FactoryJob {
  recipe: string;
  /** İşin başladığı (önceki iş bitince) ve bittiği an. */
  startsAt: number;
  endsAt: number;
}

/** Bir atölye: kuruldu mu, sıradaki işler (bitenler toplanana kadar sırada bekler). */
export interface FactoryState {
  built: boolean;
  queue: FactoryJob[];
}

export const newFactories = (): Record<FactoryId, FactoryState> =>
  Object.fromEntries(FACTORY_IDS.map((id) => [id, { built: false, queue: [] }])) as unknown as Record<FactoryId, FactoryState>;

/** Adanın Kalbi: toplam ikram, köklerin basamakları, yarım kalan sepetler. */
export interface HeartState {
  /** Tamamlanan ikram sayısı (uyanış dahil). */
  total: number;
  roots: Record<RootId, number>;
  /** Sepet anahtarı → şimdiye dek bırakılanlar. */
  given: Record<string, Record<string, number>>;
  /** Oyuncu bodruma indi mi (rehber ve görev için). */
  visited: boolean;
}

export const newHeart = (): HeartState => ({
  total: 0, roots: Object.fromEntries(ROOTS.map((r) => [r, 0])) as Record<RootId, number>, given: {}, visited: false,
});

/** Koleksiyon albümü: bulunan eşyalar (adet) ve tamamlanan setler. */
export interface AlbumState {
  items: Record<string, number>;
  done: string[];
}

/** Giriş takvimi: son ödül günü, sıradaki adım (0-6), toplam alınan gün. */
export interface LoginState {
  day: string;
  step: number;
  total: number;
}

/** Gezgin tüccar: şu anki ziyaret, alınan teklifler, admin çağrısı. */
export interface TraderState {
  visit: string;
  bought: number[];
  /** Admin ile çağrıldıysa bu ana kadar kalır. */
  until: number;
}

/** Hasat Şenliği (haftalık). */
export interface WeekState {
  id: string;
  tasks: WeekTask[];
  base: Record<string, number>;
  claimed: number[];
  /** Bütün sandıkları açılmış hafta sayısı. */
  full: number;
}

/** Festival: bu ayki festival, görev sayaçları, jetonlar. */
export interface FestState {
  key: string;
  base: Record<string, number>;
  /** Ödülü alınan festival görevleri. */
  claimed: number[];
  tokens: number;
  /** Katılınan festival sayısı. */
  joined: number;
  /** Tezgâhtan alınan sayılı teklifler (gems, coins) bu festivalde. */
  bought: Record<string, number>;
}

/** Takvim: admin ile seçilen mevsim / festival ve en son gösterilen mevsim kartı. */
export interface CalendarState {
  season: SeasonId | null;
  fest: boolean | null;
  seen: string;
}

/** Faz 5: bir misafirle dostluk. */
export interface FriendState {
  pts: number;
  /** Ödülü ve sahnesi verilen kalp sayısı. */
  seen: number;
  /** Son günlük sohbet ve hediye günleri (dayKey). */
  talk: string;
  gift: string;
  /** Can dostunun son yardım günü (dayKey). */
  help?: string;
  /** Tepkisi öğrenilen hediyeler. */
  known: string[];
}

export const newFriend = (): FriendState => ({ pts: 0, seen: 0, talk: '', gift: '', known: [] });

export const newMeta = () => ({
  mastery: {} as Record<string, number>,
  badges: [] as string[],
  album: { items: {}, done: [] } as AlbumState,
  login: { day: '', step: 0, total: 0 } as LoginState,
  trader: { visit: '', bought: [], until: 0 } as TraderState,
  week: { id: '', tasks: [], base: {}, claimed: [], full: 0 } as WeekState,
  fest: { key: '', base: {}, claimed: [], tokens: 0, joined: 0, bought: {} } as FestState,
  cal: { season: null, fest: null, seen: '' } as CalendarState,
  hats: ['straw'] as string[],
  hat: 'straw',
  /** Hediye olarak giyilen örgüler (kişi → eşyalar). */
  worn: {} as Record<string, Wearable[]>,
  /** Misafirlerle dostluk (Faz 5). */
  friends: {} as Record<string, FriendState>,
});

export interface GameState {
  version: number;
  coins: number;
  gems: number;
  xp: number;
  level: number;
  wood: number;
  /** Nane Nine ile dostluk (her görevde +1). Toplam kazanılan; göstergede bu görünür. */
  hearts: number;
  /** Adanın Kalbi'ne ikram edilen kalpler (harcanabilir kalp = hearts - heartsSpent). */
  heartsSpent: number;
  /** Karakterin sırtındaki sepet: ürün id -> adet. */
  basket: Record<string, number>;
  plots: PlotState[];
  trees: TreeState[];
  /** Nane Nine'nin görevleri. */
  quest: QuestState;
  /** Gelen misafirlerin görevleri (misafir kimliği → durum). */
  guests: Record<string, QuestState>;
  /** Görevler için birikimli sayaçlar: plant, plant:wheat, earn, chop, unlock, upgrade. */
  counters: Record<string, number>;
  coop: CoopState;
  dairy: { cows: CowState[] };
  /** Pazarın yanındaki sipariş panosu. */
  board: BoardState;
  /** Arka Vadi'deki atölyeler. */
  factories: Record<FactoryId, FactoryState>;
  /** Bodrumdaki Adanın Kalbi. */
  heart: HeartState;
  upgrades: Record<UpgradeId, number>;
  stats: { harvested: number; sold: number; earned: number; chopped: number; eggs: number; milk: number; orders: number; crafted: number };
  /** Oyuncunun en az bir kez kullandığı yerler. */
  learned: Place[];
  /** Eski rehber adımı (geriye uyum). */
  tutorialStep: number;
  createdAt: number;
  /** Oyun saatinin gerçek saate göre ileri sarılma miktarı (ms). Kayıtla birlikte saklanır. */
  clock: number;
  /** Son kaydın oyun saati (ms). Yüklemede saat bunun gerisine düşmez. */
  savedAt: number;
  /** Ürün → ödülü verilmiş ustalık yıldızı. */
  mastery: Record<string, number>;
  /** Kazanılan rozetler. */
  badges: string[];
  album: AlbumState;
  login: LoginState;
  trader: TraderState;
  week: WeekState;
  fest: FestState;
  cal: CalendarState;
  /** Sahip olunan şapkalar ve takılı olan. */
  hats: string[];
  hat: string;
  worn: Record<string, Wearable[]>;
  friends: Record<string, FriendState>;
  /** Admin: nadir eşya her işte düşsün (test için). */
  luck?: boolean;
}

export function createNewState(nowMs: number): GameState {
  return {
    version: SAVE_VERSION,
    coins: 20,
    gems: 5,
    xp: 0,
    level: 1,
    wood: 0,
    hearts: 0,
    heartsSpent: 0,
    basket: {},
    plots: [
      ...PLOT_UNLOCK_COSTS.map((cost) => ({ unlocked: cost === 0, cropId: null, plantedAt: 0 })),
      ...Array.from({ length: VALLEY_PLOT_COUNT }, () => ({ unlocked: false, cropId: null, plantedAt: 0 })),
    ],
    trees: Array.from({ length: TREE_COUNT }, () => ({ choppedAt: 0, hits: 0 })),
    quest: newQuestState(),
    guests: {},
    counters: {},
    coop: { level: 0, startedAt: 0, waiting: 0 },
    dairy: { cows: [] },
    board: newBoard(),
    factories: newFactories(),
    heart: newHeart(),
    upgrades: { speed: 0, basket: 0, growth: 0, yield: 0 },
    stats: { harvested: 0, sold: 0, earned: 0, chopped: 0, eggs: 0, milk: 0, orders: 0, crafted: 0 },
    learned: [],
    tutorialStep: 0,
    createdAt: nowMs,
    clock: 0,
    savedAt: nowMs,
    ...newMeta(),
  };
}
