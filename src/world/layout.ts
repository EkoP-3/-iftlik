import * as THREE from 'three';
import type { FactoryId } from '../data/factories';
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
const FARM_PLOTS: THREE.Vector3[] = Array.from({ length: 9 }, (_, i) =>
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

/** Gezgin tüccar Çıngıl'ın durduğu yer (dükkânla pano arası) ve festival çadırı (dükkânın batısı). */
export const TRADER_POS = v(-2.6, 8.3);
export const FEST_POS = v(-11.6, 7.2);
export const FEST_FRONT = v(-11.6, 10.9);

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
  if (Math.hypot(x - TRADER_POS.x, z - TRADER_POS.z) < 1.0 + pad) return true;
  if (Math.hypot(x - FEST_POS.x, z - FEST_POS.z) < 2.6 + pad) return true;
  if (Math.hypot(x - FEST_FRONT.x, z - FEST_FRONT.z) < 1.2 + pad) return true;
  for (const t of TREE_SPOTS) if (Math.hypot(x - t.x, z - t.z) < 1.6 + pad) return true;
  if (Math.hypot(x - BARN_POS.x, z - BARN_POS.z) < 3.2 + pad) return true;
  if (Math.hypot(x - DAIRY_FRONT.x, z - DAIRY_FRONT.z) < 1.4 + pad) return true;
  for (const g of GUESTS) if (g.where === 'out' && Math.hypot(x - g.pos[0], z - g.pos[1]) < 1.0 + pad) return true;
  if (Math.hypot(x - COOP_POS.x, z - COOP_POS.z) < 2.8 + pad) return true;
  if (Math.hypot(x - COOP_FRONT.x, z - COOP_FRONT.z) < 1.4 + pad) return true;
  if (x > YARD.minX - 0.3 - pad && x < YARD.maxX + 0.9 + pad && z > YARD.minZ - 0.3 - pad && z < YARD.maxZ + 0.3 + pad) return true;
  if (Math.abs(x - 0.8) < 1.8 + pad && z < -15.5) return true; // köprüye giden yol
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

// --- Arka Vadi: kuzeydeki ikinci ada; köprü Adanın Kalbi'ne ilk ikramdan sonra açılır ---

export const VALLEY_CENTER = v(0, -35);
export const VALLEY_RADIUS = 12;
export const VALLEY_WALK_RADIUS = 10.4;
/** Köprü: iki ada arasında, kuzey-güney doğrultusunda. */
export const BRIDGE_X = 0.8;
export const BRIDGE_Z0 = -18.6;
export const BRIDGE_Z1 = -24.4;
export const BRIDGE_HALF_W = 1.05;
/** Köprünün güney başı: kırıkken "Kapalı" tabelası burada. */
export const BRIDGE_FRONT = v(BRIDGE_X, -17.4);

/**
 * Atölye arsaları (vadide). Değirmen ve Fırın köprü tarafında; Peynirhane ve Reçelhane
 * tarlaların batısında ve doğusunda (arsaları biraz daha küçük).
 */
export const FACTORY_POS: Record<FactoryId, THREE.Vector3> = {
  mill: v(-6.0, -29.6),
  bakery: v(6.2, -29.8),
  creamery: v(-8.5, -37.6),
  jam: v(8.5, -37.6),
};
/** Atölyenin önü: etkileşim noktası (atölyeler güneye bakar). */
export const factoryFront = (id: FactoryId) => FACTORY_POS[id].clone().add(v(0, 2.7));
/** Vadi ortasından batı ve doğudaki atölyelere giden yan patikaların z'si (x yönünde uzanır). */
export const VALLEY_SIDE_PATH_Z = -33.7;

/** Vadideki tarlalar (Kıyı kökü açar): 2 sıra x 3. */
const VALLEY_FIELD_X = [-3.7, 0, 3.7];
const VALLEY_FIELD_Z = [-37.6, -41.3];
export const VALLEY_PLOTS: THREE.Vector3[] = Array.from({ length: 6 }, (_, i) =>
  v(VALLEY_FIELD_X[i % 3], VALLEY_FIELD_Z[Math.floor(i / 3)]),
);
export const VALLEY_FIELD_BOUNDS = { minX: -5.6, maxX: 5.6, minZ: -43.2, maxZ: -35.7 };
/** Bütün tarlalar: 0-8 çiftlik, 9-14 vadi. */
export const PLOT_POSITIONS: THREE.Vector3[] = [...FARM_PLOTS, ...VALLEY_PLOTS];
export const FARM_PLOT_COUNT = FARM_PLOTS.length;
/** Tarlanın toprağı çevresinden yüksektir: ekili tarla ve kilitli arsa (otlu tümsek). */
const SOIL_Y = 0.26, WILD_Y = 0.13;
/** Oyuncunun bastığı yerin yüksekliği. `open`: tarla açık mı. */
export function groundAt(x: number, z: number, open: (i: number) => boolean): number {
  for (let i = 0; i < PLOT_POSITIONS.length; i++) {
    const p = PLOT_POSITIONS[i], d = Math.max(Math.abs(x - p.x), Math.abs(z - p.z));
    if (d < 1.7) return (open(i) ? SOIL_Y : WILD_Y) * (1 - THREE.MathUtils.smoothstep(d, 1.3, 1.7));
  }
  return 0;
}

/** Vadinin süsleri: model, x, y, z, dönüş, temas gölgesinin yarıçapı, çarpışma yarıçapı (0: yok). */
export const VALLEY_DECOR: [name: string, x: number, y: number, z: number, turn: number, size: number, round: number][] = [
  ['valley_lamp', 2.35, 0, -25.4, Math.PI, 0.45, 0.25],
  ['valley_lamp', -1.55, 0, -28.9, 0, 0.45, 0.25],
  ['valley_bench', -2.7, 0, -31.1, 0.5, 1.0, 0.6], // köprüden değirmene giden düz yol açık kalmalı
  ['heart_stone', 3.35, 0, -27.0, -0.35, 0.85, 0.6],
  ['reeds', -1.4, -1.95, -21.9, 0, 0, 0],
  ['reeds', 3.2, -1.95, -21.6, 1.9, 0, 0],
];

/** Vadide mi? */
export const inValley = (z: number) => z < -21.5;

/**
 * Oyuncuyu yürünebilir alanda tutar: ana ada, (köprü açıksa) köprü ve vadi.
 * Noktayı en yakın yürünebilir yere çeker.
 */
export function clampWalk(p: THREE.Vector3, bridgeOpen: boolean): void {
  const inMain = Math.hypot(p.x, p.z) <= WALK_RADIUS;
  const dv = Math.hypot(p.x - VALLEY_CENTER.x, p.z - VALLEY_CENTER.z);
  const onBridge = Math.abs(p.x - BRIDGE_X) <= BRIDGE_HALF_W && p.z <= BRIDGE_Z0 + 1.5 && p.z >= BRIDGE_Z1 - 1.5;
  if (inMain || (bridgeOpen && (onBridge || dv <= VALLEY_WALK_RADIUS))) return;
  const cands: { x: number; z: number }[] = [];
  const r = Math.hypot(p.x, p.z) || 1;
  cands.push({ x: (p.x * WALK_RADIUS) / r, z: (p.z * WALK_RADIUS) / r });
  if (bridgeOpen) {
    const k = VALLEY_WALK_RADIUS / (dv || 1);
    cands.push({ x: VALLEY_CENTER.x + (p.x - VALLEY_CENTER.x) * k, z: VALLEY_CENTER.z + (p.z - VALLEY_CENTER.z) * k });
    cands.push({
      x: THREE.MathUtils.clamp(p.x, BRIDGE_X - BRIDGE_HALF_W, BRIDGE_X + BRIDGE_HALF_W),
      z: THREE.MathUtils.clamp(p.z, BRIDGE_Z1 - 1.5, BRIDGE_Z0 + 1.5),
    });
  }
  let best = cands[0];
  let bd = Infinity;
  for (const c of cands) {
    const d = Math.hypot(c.x - p.x, c.z - p.z);
    if (d < bd) { bd = d; best = c; }
  }
  p.x = best.x;
  p.z = best.z;
}

/** Vadide dekorun giremeyeceği alanlar. */
export function isValleyReserved(x: number, z: number, pad = 0): boolean {
  const f = VALLEY_FIELD_BOUNDS;
  if (x > f.minX - pad && x < f.maxX + pad && z > f.minZ - pad && z < f.maxZ + pad) return true;
  for (const id of Object.keys(FACTORY_POS) as FactoryId[]) {
    const fp = FACTORY_POS[id];
    if (Math.hypot(x - fp.x, z - fp.z) < 3.6 + pad) return true;
    const fr = factoryFront(id);
    if (Math.hypot(x - fr.x, z - fr.z) < 1.3 + pad) return true;
  }
  for (const [, dx, , dz, , size] of VALLEY_DECOR) if (Math.hypot(x - dx, z - dz) < size + 0.3 + pad) return true;
  if (Math.abs(x - BRIDGE_X) < 2 + pad && z > -27 - pad) return true; // köprüden gelen yol
  if (Math.abs(x) < 1.6 + pad && z > -36 && z < -24) return true; // vadi patikası
  if (Math.abs(x) < 8.6 + pad && Math.abs(z - VALLEY_SIDE_PATH_Z) < 0.9 + pad) return true; // yan patikalar
  return false;
}
