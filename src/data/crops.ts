import type { SeasonId } from './seasons';

export interface CropDef {
  id: string;
  name: string;
  icon: string;
  seedCost: number;
  /** Temel büyüme süresi (saniye). Güçlendirmeler kısaltır. */
  growSeconds: number;
  /** Bir tarladan çıkan ürün adedi. */
  yield: number;
  sellPrice: number;
  unlockLevel: number;
  /** Yalnızca bu mevsimde ekilir (mevsimlik ekin). */
  season?: SeasonId;
  /** Uzun süreli ekin (sabah ek, akşam topla): görev ve siparişlerde istenmez. */
  long?: boolean;
  /** Görsel renkler (yer tutucu modeller için). */
  colors: { stem: number; fruit: number };
}

/** Mevsimlik ekinlerin açıldığı seviye. */
export const SEASON_CROP_LEVEL = 6;

export const CROPS: CropDef[] = [
  {
    id: 'wheat', name: 'Buğday', icon: '🌾', seedCost: 2, growSeconds: 20, yield: 3,
    sellPrice: 3, unlockLevel: 1, colors: { stem: 0x9fd45a, fruit: 0xf5c84b },
  },
  {
    id: 'carrot', name: 'Havuç', icon: '🥕', seedCost: 6, growSeconds: 45, yield: 3,
    sellPrice: 7, unlockLevel: 2, colors: { stem: 0x5cc05a, fruit: 0xff8a2b },
  },
  {
    id: 'corn', name: 'Mısır', icon: '🌽', seedCost: 12, growSeconds: 90, yield: 3,
    sellPrice: 14, unlockLevel: 4, colors: { stem: 0x6fbf4a, fruit: 0xffd93b },
  },
  {
    id: 'strawberry', name: 'Çilek', icon: '🍓', seedCost: 25, growSeconds: 180, yield: 4,
    sellPrice: 22, unlockLevel: 9, colors: { stem: 0x4fae5a, fruit: 0xff4d6a },
  },
  // --- Uzun süreli, değerli ekinler: sabah ek, akşam topla ---
  {
    id: 'sunflower', name: 'Ay çiçeği', icon: '🌻', seedCost: 30, growSeconds: 4 * 3600, yield: 6,
    sellPrice: 42, unlockLevel: 11, long: true, colors: { stem: 0x5fae4a, fruit: 0xffc928 },
  },
  {
    id: 'lavender', name: 'Lavanta', icon: '💜', seedCost: 60, growSeconds: 8 * 3600, yield: 8,
    sellPrice: 58, unlockLevel: 16, long: true, colors: { stem: 0x6fa86a, fruit: 0x9a7ae0 },
  },
  // --- Mevsimlik ekinler: yalnızca kendi mevsiminde ekilir ---
  {
    id: 'tulip', name: 'Lale', icon: '🌷', seedCost: 18, growSeconds: 15 * 60, yield: 4,
    sellPrice: 22, unlockLevel: SEASON_CROP_LEVEL, season: 'spring', colors: { stem: 0x5cc05a, fruit: 0xff5e8a },
  },
  {
    id: 'watermelon', name: 'Karpuz', icon: '🍉', seedCost: 28, growSeconds: 20 * 60, yield: 3,
    sellPrice: 38, unlockLevel: SEASON_CROP_LEVEL, season: 'summer', colors: { stem: 0x4fae5a, fruit: 0x3f9f3e },
  },
  {
    id: 'pumpkin', name: 'Balkabağı', icon: '🎃', seedCost: 28, growSeconds: 20 * 60, yield: 3,
    sellPrice: 38, unlockLevel: SEASON_CROP_LEVEL, season: 'autumn', colors: { stem: 0x5c9a3a, fruit: 0xff9a3c },
  },
  {
    id: 'cabbage', name: 'Kış lahanası', icon: '🥬', seedCost: 18, growSeconds: 15 * 60, yield: 4,
    sellPrice: 22, unlockLevel: SEASON_CROP_LEVEL, season: 'winter', colors: { stem: 0x7fbf6a, fruit: 0x9ed98a },
  },
];

/** Görev ve siparişlerde istenebilecek ekinler (mevsimlik ve uzun süreli olmayanlar). */
export const isRequestCrop = (c: CropDef): boolean => !c.season && !c.long;

export const CROP_BY_ID: Record<string, CropDef> = Object.fromEntries(CROPS.map((c) => [c.id, c]));
