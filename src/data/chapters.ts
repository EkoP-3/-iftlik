/**
 * Bölümler: yenilikler seviyelere yayılır. Bölümler 6 seviye kadar sürer;
 * her bölümün başında büyük bir "Yeni bölüm" kartı çıkar, aradaki seviyelerde küçük açılımlar olur
 * (tam liste: levels.ts, Defter'deki "Yol" sekmesi).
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
  icon: 'wheat' | 'coop' | 'dairy' | 'heart' | 'gift' | 'bakery';
}

export const CHAPTERS: ChapterDef[] = [
  {
    n: 1, title: 'Tarla ve Pazar', level: 1, icon: 'wheat',
    blurb: 'Nane Nine\'nin yanına taşındın. Önce toprağı tanı: ek, biç, pazarda sat.',
    brings: ['Buğday, havuç (sv 2), mısır (sv 4)', 'Sipariş panosu (sv 3)', 'Gezgin tüccar (sv 5), festival (sv 7)'],
  },
  {
    n: 2, title: 'Kümes', level: 8, icon: 'coop',
    blurb: 'Komşu köyden tavuklar geldi! Kümesi kur, yumurtaları topla.',
    brings: ['Tavuk kümesi', 'Çilek (sv 9), ay çiçeği (sv 11)', 'Haftalık şenlik (sv 10)'],
  },
  {
    n: 3, title: 'Mandıra', level: 14, icon: 'dairy',
    blurb: 'Kuzeybatıdaki kırmızı ahırın kapısı açıldı. İnekler seni bekliyor.',
    brings: ['Mandıra ve inekler', 'Lavanta (sv 16)', 'Kümesin üst seviyeleri'],
  },
  {
    n: 4, title: 'Adanın Kalbi', level: 20, icon: 'heart',
    blurb: 'Mantar evin altından bir ses geliyor... Kalbi uyandır, köprüyü onar, Arka Vadi\'ye geç.',
    brings: ['Bodrum ve Adanın Kalbi', 'Arka Vadi ve Değirmen (sv 21)', 'Fırın (sv 24)'],
  },
  {
    n: 5, title: 'Misafirler', level: 26, icon: 'gift',
    blurb: 'Çiftliğin ünü yayıldı! Her iki seviyede adaya yeni bir misafir gelir.',
    brings: ['Postacı Diken (sv 26)', 'Peynirhane (sv 27)', 'Pamuk Teyze (sv 28), Vırak (sv 30)'],
  },
  {
    n: 6, title: 'Vadinin Ustaları', level: 31, icon: 'bakery',
    blurb: 'Arka Vadi\'de son atölye kuruluyor. Reçel kaynat, kurabiye pişir, adanın bütün dostlarını topla.',
    brings: ['Reçelhane (sv 31)', 'Fındık (sv 32), Bilge (sv 34), Mırnav (sv 36)', 'Kalbin son kökleri, en büyük güçlendirmeler'],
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
