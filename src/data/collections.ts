/**
 * Koleksiyon albümü: işler yapılırken ara sıra nadir bir eşya bulunur (sepete girmez, albüme girer).
 * Her set 5 eşyadır; set tamamlanınca elmas ve kalıcı bir küçük bonus verir.
 * Festival setleri yalnızca festival tezgâhından jetonla alınır.
 */
export type DropSource = 'harvest' | 'chop' | 'egg' | 'milk' | 'order' | 'craft' | 'festival';

/** Albüm ikonlarının şablonları (renkle boyanır). */
export type AlbumShape =
  | 'butterfly' | 'acorn' | 'feather' | 'bug' | 'stone' | 'bell' | 'horseshoe' | 'egg' | 'star' | 'coin'
  | 'stamp' | 'orb' | 'tool' | 'flower' | 'shell' | 'leaf' | 'lantern';

export interface AlbumItem { id: string; name: string; shape: AlbumShape; color: string }

/** Set bonusu: growth (ekin süresi -%5), wood (ağaç başına +1 odun), herd (hayvan süresi -%5), price (satış +%5), craft (atölye süresi -%5). */
export type SetBonus = 'growth' | 'wood' | 'herd' | 'price' | 'craft' | null;

export interface AlbumSet {
  id: string;
  name: string;
  sources: DropSource[];
  gems: number;
  bonus: SetBonus;
  bonusText: string;
  items: AlbumItem[];
}

const it = (id: string, name: string, shape: AlbumShape, color: string): AlbumItem => ({ id, name, shape, color });

export const ALBUM_SETS: AlbumSet[] = [
  {
    id: 'kelebek', name: 'Kelebekler', sources: ['harvest'], gems: 5, bonus: 'growth', bonusText: 'Ekinler %5 hızlı büyür',
    items: [
      it('k1', 'Limon kelebeği', 'butterfly', '#ffe066'), it('k2', 'Mavi kelebek', 'butterfly', '#6ec6ff'),
      it('k3', 'Pembe kelebek', 'butterfly', '#ff9ec7'), it('k4', 'Gece kelebeği', 'butterfly', '#8a78c8'),
      it('k5', 'Kraliçe kelebek', 'butterfly', '#ff9a3c'),
    ],
  },
  {
    id: 'koru', name: 'Koru Hazineleri', sources: ['chop'], gems: 5, bonus: 'wood', bonusText: 'Her ağaçtan +1 odun',
    items: [
      it('r1', 'Meşe palamudu', 'acorn', '#c08a4a'), it('r2', 'Saksağan tüyü', 'feather', '#5a7aa8'),
      it('r3', 'Çam kozalağı', 'acorn', '#8a5a36'), it('r4', 'Uğur böceği', 'bug', '#ff4d4d'),
      it('r5', 'Yosunlu taş', 'stone', '#9ab08a'),
    ],
  },
  {
    id: 'ahir', name: 'Kümes ve Ahır', sources: ['egg', 'milk'], gems: 6, bonus: 'herd', bonusText: 'Tavuk ve inekler %5 hızlı',
    items: [
      it('a1', 'Altın tüy', 'feather', '#ffd45c'), it('a2', 'İnek çanı', 'bell', '#ffcf4a'),
      it('a3', 'Uğurlu nal', 'horseshoe', '#9aa4b0'), it('a4', 'Benekli yumurta', 'egg', '#fff1d6'),
      it('a5', 'Saman yıldız', 'star', '#f6d36b'),
    ],
  },
  {
    id: 'pazar', name: 'Pazar Anıları', sources: ['order'], gems: 6, bonus: 'price', bonusText: 'Pazarda her şey %5 pahalı satılır',
    items: [
      it('p1', 'Eski para', 'coin', '#ffd45c'), it('p2', 'Mavi pul', 'stamp', '#6ec6ff'),
      it('p3', 'Kartpostal', 'stamp', '#ff9ec7'), it('p4', 'Sedef düğme', 'coin', '#eef0ff'),
      it('p5', 'Cam bilye', 'orb', '#7be0c3'),
    ],
  },
  {
    id: 'atolye', name: 'Atölye Defteri', sources: ['craft'], gems: 6, bonus: 'craft', bonusText: 'Atölyeler %5 hızlı',
    items: [
      it('t1', 'Tahta oklava', 'tool', '#d9a066'), it('t2', 'Tarif kartı', 'stamp', '#fff1d6'),
      it('t3', 'Kurabiye kalıbı', 'star', '#ff9ec7'), it('t4', 'Bakır kepçe', 'tool', '#e08a4a'),
      it('t5', 'Un serpiştirici', 'bell', '#f4efe6'),
    ],
  },
  // --- Festival setleri (tezgâhtan jetonla) ---
  {
    id: 'bahar', name: 'Bahar Çiçekleri', sources: ['festival'], gems: 8, bonus: null, bonusText: '',
    items: [
      it('b1', 'Lale', 'flower', '#ff6b8a'), it('b2', 'Papatya', 'flower', '#ffffff'), it('b3', 'Sümbül', 'flower', '#8a78ff'),
      it('b4', 'Nergis', 'flower', '#ffe066'), it('b5', 'Gelincik', 'flower', '#ff4d4d'),
    ],
  },
  {
    id: 'yaz', name: 'Yaz Hatıraları', sources: ['festival'], gems: 8, bonus: null, bonusText: '',
    items: [
      it('y1', 'Deniz kabuğu', 'shell', '#ffc4a8'), it('y2', 'Deniz yıldızı', 'star', '#ff9a3c'), it('y3', 'Pembe istiridye', 'shell', '#ffd6ea'),
      it('y4', 'Karpuz şekeri', 'orb', '#ff5e6e'), it('y5', 'Martı tüyü', 'feather', '#f4f8ff'),
    ],
  },
  {
    id: 'hasat', name: 'Hasat Panayırı', sources: ['festival'], gems: 8, bonus: null, bonusText: '',
    items: [
      it('h1', 'Akçaağaç yaprağı', 'leaf', '#ff7b3c'), it('h2', 'Meşe yaprağı', 'leaf', '#c98a3a'), it('h3', 'Elma şekeri', 'orb', '#ff4d4d'),
      it('h4', 'Mısır bebek', 'star', '#ffd45c'), it('h5', 'Balkabağı feneri', 'lantern', '#ff9a3c'),
    ],
  },
  {
    id: 'kis', name: 'Kış Fenerleri', sources: ['festival'], gems: 8, bonus: null, bonusText: '',
    items: [
      it('w1', 'Kırmızı fener', 'lantern', '#ff5e5e'), it('w2', 'Mavi fener', 'lantern', '#6ec6ff'), it('w3', 'Altın fener', 'lantern', '#ffd45c'),
      it('w4', 'Kar tanesi', 'star', '#e8f6ff'), it('w5', 'Kızak çanı', 'bell', '#ffcf4a'),
    ],
  },
];

export const SET_BY_ID: Record<string, AlbumSet> = Object.fromEntries(ALBUM_SETS.map((s) => [s.id, s]));
export const ALBUM_ITEM: Record<string, AlbumItem & { set: string }> = Object.fromEntries(
  ALBUM_SETS.flatMap((s) => s.items.map((i) => [i.id, { ...i, set: s.id }])),
);

/** Bir iş yapılınca nadir eşya bulma şansı. */
export const DROP_CHANCE: Record<Exclude<DropSource, 'festival'>, number> = {
  harvest: 0.06, chop: 0.1, egg: 0.08, milk: 0.07, order: 0.15, craft: 0.12,
};

/** Kalıcı bonusun etkisi (set başına). */
export const SET_BONUS_FACTOR = 0.05;
