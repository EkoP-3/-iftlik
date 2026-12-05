import * as THREE from 'three';
import { GUESTS } from '../data/guests';

/**
 * Ada haritası. Kamera güneyden kuzeye bakar (+z ekrana doğru, -z ekranın üstü).
 *
 *   mandıra    kümes         (kuzey)
 *   koru   [mantar ev]    tarlalar
 *   (ağaç)     oyuncu       3x3
 *     dükkân     pano  pazar  (güney)
 */
export const v = (x: number, z: number) => new THREE.Vector3(x, 0, z);

export const HOUSE_POS = v(0, -6.2);
export const HOUSE_RADIUS = 2.6;
/** Kapının önü: "Gir" butonunun çıktığı nokta. */
export const DOOR_FRONT = v(0, -3.1);
export const SPAWN = v(0, 2.4);

const FIELD_X = [5.8, 9.5, 13.2];
const FIELD_Z = [0.6, -3.1, -6.8];
/** 3x3 tarla; 0-2 oyuncuya (güneye) en yakın sıra. */
export const PLOT_POSITIONS: THREE.Vector3[] = Array.from({ length: 9 }, (_, i) =>
  v(FIELD_X[i % 3], FIELD_Z[Math.floor(i / 3)]),
);
export const FIELD_BOUNDS = { minX: 4.0, maxX: 15.0, minZ: -8.6, maxZ: 2.4 };

export const MARKET_POS = v(6.6, 8.6);
export const SHOP_POS = v(-6.6, 8.6);
/** Tezgâhlar güneye (kameraya) bakar; etkileşim noktası önleri. */
export const MARKET_FRONT = v(6.6, 10.6);
export const SHOP_FRONT = v(-6.6, 10.6);

/** Sipariş panosu: pazarın batısında, patikanın kenarında; önü güneye bakar. */
export const BOARD_POS = v(3.0, 8.2);
export const BOARD_FRONT = v(3.0, 10.1);

/** Kesilebilir ağaçların yeri (batıdaki koru). */
export const TREE_SPOTS: THREE.Vector3[] = [
  v(-7.4, -1.2), v(-10.4, -3.2), v(-8.2, -6.4), v(-12.2, -7.6), v(-13.6, -1.6),
  v(-10.2, -10.6), v(-6.6, -10.2), v(-14.6, -11.0), v(-15.2, 2.2),
];

/** Tavuk kümesi tarlanın kuzeyinde; tavuklar önündeki bahçede, oyuncunun ayaklarının dibinde gezer. */
export const COOP_POS = v(5.4, -14.4);
/** Kümesin önü: "Topla / Geliştir" butonlarının çıktığı nokta. */
export const COOP_FRONT = v(5.4, -11.9);
export const YARD = { minX: 2.9, maxX: 8.6, minZ: -12.5, maxZ: -9.9 };

/** Mandıra (kırmızı ahır): kapısı güneye bakar; içeri girilir. */
export const BARN_POS = v(-4.6, -15.4);
export const DAIRY_FRONT = v(-4.6, -12.0);

/** Dekorun (çiçek, süs ağacı) giremeyeceği alanlar. */
export function isReserved(x: number, z: number, pad = 0): boolean {
  const f = FIELD_BOUNDS;
  if (x > f.minX - pad && x < f.maxX + pad && z > f.minZ - pad && z < f.maxZ + pad) return true;
  if (Math.hypot(x - HOUSE_POS.x, z - HOUSE_POS.z) < HOUSE_RADIUS + 1.8 + pad) return true;
  for (const p of [MARKET_POS, SHOP_POS]) if (Math.hypot(x - p.x, z - p.z) < 2.6 + pad) return true;
  if (Math.hypot(x - BOARD_POS.x, z - BOARD_POS.z) < 1.9 + pad) return true;
  for (const t of TREE_SPOTS) if (Math.hypot(x - t.x, z - t.z) < 1.6 + pad) return true;
  if (Math.hypot(x - BARN_POS.x, z - BARN_POS.z) < 3.2 + pad) return true;
  if (Math.hypot(x - DAIRY_FRONT.x, z - DAIRY_FRONT.z) < 1.4 + pad) return true;
  for (const g of GUESTS) if (g.where === 'out' && Math.hypot(x - g.pos[0], z - g.pos[1]) < 1.0 + pad) return true;
  if (Math.hypot(x - COOP_POS.x, z - COOP_POS.z) < 2.8 + pad) return true;
  if (Math.hypot(x - COOP_FRONT.x, z - COOP_FRONT.z) < 1.4 + pad) return true;
  if (x > YARD.minX - 0.3 - pad && x < YARD.maxX + 0.9 + pad && z > YARD.minZ - 0.3 - pad && z < YARD.maxZ + 0.3 + pad) return true;
  return false;
}

/** Patika taşları: oyuncunun başlangıcından her yere giden yumuşak yollar. */
export function pathStones(): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 10; i++) pts.push([-6 + i * 1.2, 10.0 + Math.sin(i * 0.7) * 0.2]); // pazar ↔ dükkân
  for (let i = 0; i < 7; i++) pts.push([0.15 * Math.sin(i), -0.4 + i * 1.45]); // ev → güney
  for (let i = 0; i < 3; i++) pts.push([1.6 + i * 1.1, 1.2 - i * 0.2]); // → tarla
  for (let i = 0; i < 4; i++) pts.push([-1.6 - i * 1.25, 0.6 - i * 0.45]); // → koru
  for (let i = 0; i < 5; i++) pts.push([3.05 + Math.sin(i) * 0.1, -4.2 - i * 1.45]); // ev yanından kuzeye
  for (let i = 0; i < 2; i++) pts.push([3.9 + i * 1.0, -10.6 - i * 0.7]); // → kümes
  for (let i = 0; i < 6; i++) pts.push([-2.75 - i * 0.36, -4.3 - i * 1.4]); // ev yanından → mandıra
  return pts;
}

export const ISLAND_RADIUS = 21;
export const WALK_RADIUS = 19.3;
