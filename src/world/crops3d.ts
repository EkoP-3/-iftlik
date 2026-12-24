import { PRODUCTS } from '../data/animals';
import * as THREE from 'three';
import { bendNear } from './ambient';
import { CROP_BY_ID } from '../data/crops';
import { seeded } from '../render/build';
import { Flock } from '../render/flock';
import { modelGeo } from '../render/models';
import { toon } from '../render/toon';

/** Görsel aşama: 0-2 büyüme, 3 olgun. */
export type VisualStage = 0 | 1 | 2 | 3;

/**
 * Bütün tarlaların ekinleri: aynı ekin ve aşamadaki bitkilerin hepsi (hangi tarlada olursa olsun) tek çizimdir. Her bitki
 * kendi düğümünü izler; böylece tek tek büyür, sallanır ve rüzgârda ayrı ayrı salınır.
 */
const flocks = new Map<string, Flock>();
const layer = new THREE.Group();

export function cropFlock(cropId: string, stage: VisualStage): Flock {
  const key = `${cropId}:${stage}`;
  let f = flocks.get(key);
  if (!f) {
    f = new Flock(modelGeo(`crop_${cropId}_${stage}`), bendNear(toon(0xffffff, { vertexColors: true, rim: 0.25, sway: 0.1 })));
    flocks.set(key, f);
    layer.add(f.group);
  }
  return f;
}
/** Ekin sürülerinin katmanı; sahneye bir kez eklenir (dünya koordinatında çizilir). */
export const cropLayer = (): THREE.Group => layer;

/** Tarladaki 9 bitkinin duruşu: hafif kayık, farklı boy ve yönde. Ay çiçeğinin yüzü kameraya bakar. */
export function plantSpot(cropId: string, plot: number, i: number, step: number, o: THREE.Object3D): void {
  const r = seeded(plot * 131 + i * 37 + cropId.length * 7 + 11);
  r(); r();
  o.position.set(((i % 3) - 1) * step + (r() - 0.5) * 0.12, 0, (Math.floor(i / 3) - 1) * step + (r() - 0.5) * 0.12);
  o.rotation.y = cropId === 'sunflower' ? (r() - 0.5) * 0.9 : r() * Math.PI * 2;
  o.userData.size = 0.9 + r() * 0.2;
  o.scale.setScalar(o.userData.size);
}

export function cropFruitColor(cropId: string): number {
  return CROP_BY_ID[cropId]?.colors.fruit ?? PRODUCTS[cropId]?.color ?? 0xffd45c;
}
