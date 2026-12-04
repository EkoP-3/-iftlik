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
  xp: number;
  unlockLevel: number;
  /** Görsel renkler (yer tutucu modeller için). */
  colors: { stem: number; fruit: number };
}

export const CROPS: CropDef[] = [
  {
    id: 'wheat', name: 'Buğday', icon: '🌾', seedCost: 2, growSeconds: 20, yield: 3,
    sellPrice: 3, xp: 2, unlockLevel: 1, colors: { stem: 0x9fd45a, fruit: 0xf5c84b },
  },
  {
    id: 'carrot', name: 'Havuç', icon: '🥕', seedCost: 6, growSeconds: 45, yield: 3,
    sellPrice: 7, xp: 5, unlockLevel: 2, colors: { stem: 0x5cc05a, fruit: 0xff8a2b },
  },
  {
    id: 'corn', name: 'Mısır', icon: '🌽', seedCost: 12, growSeconds: 90, yield: 3,
    sellPrice: 14, xp: 9, unlockLevel: 4, colors: { stem: 0x6fbf4a, fruit: 0xffd93b },
  },
  {
    id: 'strawberry', name: 'Çilek', icon: '🍓', seedCost: 25, growSeconds: 180, yield: 4,
    sellPrice: 22, xp: 16, unlockLevel: 6, colors: { stem: 0x4fae5a, fruit: 0xff4d6a },
  },
];

export const CROP_BY_ID: Record<string, CropDef> = Object.fromEntries(CROPS.map((c) => [c.id, c]));
