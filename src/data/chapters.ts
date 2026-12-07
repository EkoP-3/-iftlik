/**
 * Bölümler: yenilikler seviyelere yayılır, her bölüm 4 seviye sürer.
 * Bölüm seviyesine gelince büyük bir "Yeni bölüm" kartı çıkar; ara seviyelerde küçük açılımlar olur.
 */
export interface ChapterDef {
  n: number;
  title: string;
  /** Bölümün başladığı oyuncu seviyesi. */
  level: number;
  /** Kartta görünen kısa anlatı. */
  blurb: string;
  /** Kartta "Bu bölümde" listesi. */
  brings: string[];
  icon: 'wheat' | 'coop' | 'dairy' | 'heart' | 'gift';
}

export const CHAPTERS: ChapterDef[] = [
  {
    n: 1, title: 'Tarla', level: 1, icon: 'wheat',
    blurb: 'Nane Nine\'nin yanına taşındın. Önce toprağı tanı: ek, biç, pazarda sat.',
    brings: ['Buğday, havuç (sv 2), mısır (sv 4)', 'Dükkân ve güçlendirmeler', 'Yeni tarlalar'],
  },
  {
    n: 2, title: 'Kümes ve Pano', level: 5, icon: 'coop',
    blurb: 'Komşu köyden tavuklar geldi! Kümesi kur, yumurtaları topla, köylülerin siparişlerini karşıla.',
    brings: ['Tavuk kümesi', 'Sipariş panosu (sv 6)', 'Çilek (sv 7)'],
  },
  {
    n: 3, title: 'Mandıra', level: 9, icon: 'dairy',
    blurb: 'Kuzeybatıdaki kırmızı ahırın kapısı açıldı. İnekler seni bekliyor.',
    brings: ['Mandıra ve inekler', 'Kümesin üst seviyeleri', 'Büyük siparişler'],
  },
  {
    n: 4, title: 'Adanın Kalbi', level: 13, icon: 'heart',
    blurb: 'Mantar evin altından bir ses geliyor... Kalbi uyandır, köprüyü onar, Arka Vadi\'ye geç.',
    brings: ['Bodrum ve Adanın Kalbi', 'Arka Vadi', 'Değirmen (sv 14), Fırın (sv 16)'],
  },
  {
    n: 5, title: 'Misafirler', level: 17, icon: 'gift',
    blurb: 'Çiftliğin ünü yayıldı! Her iki seviyede adaya yeni bir misafir gelir.',
    brings: ['Postacı Diken (sv 17)', 'Pamuk Teyze (sv 19)', 've dahası...'],
  },
];

/** Oyuncu seviyesinin bulunduğu bölüm. */
export function chapterOf(level: number): ChapterDef {
  let c = CHAPTERS[0];
  for (const ch of CHAPTERS) if (level >= ch.level) c = ch;
  return c;
}

/** Bu seviyede yeni bir bölüm başlıyorsa o bölüm (1. bölüm oyunun başıdır, kartı yok). */
export const chapterStartingAt = (level: number): ChapterDef | null => CHAPTERS.find((c) => c.level === level && c.n > 1) ?? null;
