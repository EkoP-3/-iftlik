/**
 * Mevsimler ve festivaller (gerçek takvime göre).
 * - Mevsim aydan bulunur: Mart–Mayıs ilkbahar, Haziran–Ağustos yaz, Eylül–Kasım sonbahar, Aralık–Şubat kış.
 * - Her mevsimin bir özel ekini var; yalnızca o mevsimde ekilir.
 * - Her ayın FESTIVAL_DAYS günlerinde o mevsimin festivali kurulur (aynı festival mevsimin 3 ayında tekrar eder).
 */
export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';
export const SEASON_IDS: SeasonId[] = ['spring', 'summer', 'autumn', 'winter'];

export interface FestivalDef {
  id: string;
  name: string;
  /** Tezgâhta satılan albüm setinin kimliği. */
  set: string;
  /** Festivalde kazanılan şapka. */
  hat: string;
  /** Çadırın renkleri. */
  colors: [number, number];
  blurb: string;
}

export interface SeasonDef {
  id: SeasonId;
  name: string;
  /** Bu mevsime özel ekin. */
  crop: string;
  blurb: string;
  /** Dünya renkleri. */
  grass: number;
  valleyGrass: number;
  leaves: number[];
  flowers: number[];
  fog: number;
  /** Gökyüzü (CSS degradesi: üst, alt). */
  sky: [string, string];
  /** Kar yağsın mı / yaprak dökülsün mü (parçacık rengi; 0 = yok). */
  fall: number;
  festival: FestivalDef;
}

export const SEASONS: Record<SeasonId, SeasonDef> = {
  spring: {
    id: 'spring', name: 'İlkbahar', crop: 'tulip',
    blurb: 'Ada çiçek açtı! Laleler yalnızca ilkbaharda ekilir.',
    grass: 0x95dc6e, valleyGrass: 0x9ee078, leaves: [0x7fd36a, 0x6cc65a, 0xffb8d2], flowers: [0xff9ec7, 0xffffff, 0xffd45c, 0xff7b9c, 0xc9a7ff],
    fog: 0xdff4ff, sky: ['#bfe9ff', '#f3fbff'], fall: 0xffc4dc,
    festival: { id: 'bahar', name: 'Bahar Çiçek Şenliği', set: 'bahar', hat: 'flower', colors: [0xff9ec7, 0xffffff], blurb: 'Dükkânın yanına çiçekli bir çadır kuruldu.' },
  },
  summer: {
    id: 'summer', name: 'Yaz', crop: 'watermelon',
    blurb: 'Güneşli günler! Karpuz yalnızca yazın ekilir.',
    grass: 0x8fd16a, valleyGrass: 0x98d670, leaves: [0x63c25a, 0x52b04f, 0x78d16a], flowers: [0xff9ec7, 0xffffff, 0xc9a7ff, 0xffd45c, 0xff7b7b],
    fog: 0xd6f2ff, sky: ['#9fdcff', '#e8f8ff'], fall: 0,
    festival: { id: 'yaz', name: 'Yaz Karpuz Şenliği', set: 'yaz', hat: 'sunhat', colors: [0x5cc85a, 0xff5e6e], blurb: 'Deniz kıyısında karpuz kokusu var!' },
  },
  autumn: {
    id: 'autumn', name: 'Sonbahar', crop: 'pumpkin',
    blurb: 'Yapraklar sarardı. Balkabağı yalnızca sonbaharda ekilir.',
    grass: 0xb9c95e, valleyGrass: 0xc2c766, leaves: [0xff9a3c, 0xe8693a, 0xffc34d], flowers: [0xff9a3c, 0xffd45c, 0xc0503a, 0xffffff, 0xe8693a],
    fog: 0xf6e6cf, sky: ['#ffd9a8', '#fff3e2'], fall: 0xff9a3c,
    festival: { id: 'hasat', name: 'Hasat Panayırı', set: 'hasat', hat: 'beanie', colors: [0xff9a3c, 0xffe8c4], blurb: 'Panayır geldi! Balkabağı fenerleri yandı.' },
  },
  winter: {
    id: 'winter', name: 'Kış', crop: 'cabbage',
    blurb: 'Kar yağdı! Kış lahanası yalnızca kışın ekilir.',
    grass: 0xe9f3f2, valleyGrass: 0xe2eff0, leaves: [0x4f9a6a, 0x5aa878, 0xf4fbff], flowers: [0xffffff, 0xd6ecff, 0xff6b6b, 0xffffff, 0xbfe0ff],
    fog: 0xe8f2fa, sky: ['#c9dcf0', '#f4f8fc'], fall: 0xffffff,
    festival: { id: 'kis', name: 'Kış Fener Gecesi', set: 'kis', hat: 'bobble', colors: [0xff5e5e, 0xfff1d6], blurb: 'Ada fenerlerle aydınlandı.' },
  },
};

/** Ayın (0–11) mevsimi. */
export function seasonOfMonth(m: number): SeasonId {
  if (m >= 2 && m <= 4) return 'spring';
  if (m >= 5 && m <= 7) return 'summer';
  if (m >= 8 && m <= 10) return 'autumn';
  return 'winter';
}

/** Festival her ayın bu günlerinde (dahil) kurulur. */
export const FESTIVAL_DAYS: [number, number] = [10, 13];

/** Takvime göre festival günü mü? */
export function festivalDay(ms: number): boolean {
  const d = new Date(ms).getDate();
  return d >= FESTIVAL_DAYS[0] && d <= FESTIVAL_DAYS[1];
}

/** Festivalin bu ayki anahtarı (yıl-ay). */
export const festivalKey = (ms: number): string => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${d.getMonth() + 1}`;
};

/** Bir sonraki festivalin başlamasına kalan gün (bugün festivalse 0). */
export function daysToFestival(ms: number): number {
  const d = new Date(ms);
  const day = d.getDate();
  if (day >= FESTIVAL_DAYS[0] && day <= FESTIVAL_DAYS[1]) return 0;
  const target = day < FESTIVAL_DAYS[0]
    ? new Date(d.getFullYear(), d.getMonth(), FESTIVAL_DAYS[0])
    : new Date(d.getFullYear(), d.getMonth() + 1, FESTIVAL_DAYS[0]);
  const today = new Date(d.getFullYear(), d.getMonth(), day);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

/** Festival şapkaları (oyuncunun hasır şapkası varsayılan). */
export const HATS: Record<string, { name: string }> = {
  straw: { name: 'Hasır şapka' },
  flower: { name: 'Çiçek tacı' },
  sunhat: { name: 'Plaj şapkası' },
  beanie: { name: 'Örgü bere' },
  bobble: { name: 'Ponponlu bere' },
  // Faz 5: dostların 3. kalp hediyeleri
  postcap: { name: 'Postacı kasketi' },
  knitbow: { name: 'Örgü fiyonk' },
  tophat: { name: 'Gezgin silindiri' },
  leafcrown: { name: 'Meşe tacı' },
  mortar: { name: 'Bilgin kepi' },
  catears: { name: 'Kedi kulakları' },
};
