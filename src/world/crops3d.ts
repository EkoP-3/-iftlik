import { PRODUCTS } from '../data/animals';
import * as THREE from 'three';
import { bendNear } from './ambient';
import { CROP_BY_ID } from '../data/crops';
import { G, merge, part, seeded } from '../render/build';
import { Flock } from '../render/flock';
import { hasModel, modelGeo } from '../render/models';
import { toon } from '../render/toon';

/** Görsel aşama: 0-2 büyüme, 3 olgun. */
export type VisualStage = 0 | 1 | 2 | 3;

const LEAF = 0x6cc24a;
const LEAF_DARK = 0x4fa83d;

function wheat(stage: VisualStage, r: () => number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const stalks = [2, 4, 5, 6][stage];
  const h = [0.16, 0.32, 0.5, 0.62][stage];
  const stalkColor = [LEAF, LEAF, 0xc6d85a, 0xe9c650][stage];
  for (let i = 0; i < stalks; i++) {
    const a = (i / stalks) * Math.PI * 2 + r();
    const d = stage === 0 ? 0.04 : 0.08 + r() * 0.04;
    const tilt = 0.12 + r() * 0.12;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const rx = Math.sin(a) * tilt, rz = -Math.cos(a) * tilt;
    out.push(part(G.capsuleLow, stalkColor, [x, h / 2, z], [rx, 0, rz], [0.028, h * 0.75, 0.028]));
    if (stage >= 2) {
      const headColor = stage === 3 ? 0xffd45c : 0xd9e07a;
      const s = stage === 3 ? 0.07 : 0.05;
      out.push(part(G.capsuleLow, headColor, [x + rz * -h * 0.9, h + 0.04, z + rx * h * 0.9], [rx, 0, rz], [s, s * 1.5, s]));
    }
  }
  return out;
}

function carrot(stage: VisualStage, r: () => number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const leaves = [2, 4, 5, 6][stage];
  const size = [0.09, 0.16, 0.22, 0.26][stage];
  for (let i = 0; i < leaves; i++) {
    const a = (i / leaves) * Math.PI * 2 + r() * 0.5;
    const tilt = 0.35 + r() * 0.2;
    out.push(part(G.sphereLow, i % 2 ? LEAF : LEAF_DARK,
      [Math.cos(a) * size * 0.35, size * 0.9 + 0.04, Math.sin(a) * size * 0.35],
      [Math.sin(a) * tilt, 0, -Math.cos(a) * tilt], [size * 0.28, size, size * 0.28]));
  }
  if (stage >= 2) {
    const s = stage === 3 ? 0.15 : 0.09;
    out.push(part(G.sphere, 0xff8a2b, [0, s * 0.45, 0], [0, 0, 0], [s, s * 0.9, s]));
  }
  return out;
}

function corn(stage: VisualStage, r: () => number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const h = [0.18, 0.45, 0.8, 0.95][stage];
  out.push(part(G.capsuleLow, LEAF_DARK, [0, h / 2, 0], [0, 0, 0], [0.045, h * 0.8, 0.045]));
  const leaves = [2, 3, 4, 4][stage];
  for (let i = 0; i < leaves; i++) {
    const a = (i / leaves) * Math.PI * 2 + r();
    const y = h * (0.3 + 0.5 * (i / leaves));
    out.push(part(G.sphereLow, LEAF, [Math.cos(a) * 0.12, y, Math.sin(a) * 0.12],
      [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9], [0.05, 0.2 * (h + 0.3), 0.05]));
  }
  if (stage >= 2) {
    const cobs = stage === 3 ? 2 : 1;
    for (let i = 0; i < cobs; i++) {
      const a = i * Math.PI + r();
      const c = stage === 3 ? 0xffd93b : 0xb9d77a;
      out.push(part(G.capsuleLow, c, [Math.cos(a) * 0.08, h * 0.6, Math.sin(a) * 0.08], [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3], [0.06, 0.13, 0.06]));
    }
  }
  return out;
}

function strawberry(stage: VisualStage, r: () => number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const s = [0.1, 0.16, 0.22, 0.24][stage];
  out.push(part(G.sphereLow, LEAF_DARK, [0, s * 0.7, 0], [0, r() * 3, 0], [s * 1.2, s * 0.8, s * 1.2]));
  if (stage === 2) {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + r();
      out.push(part(G.sphereLow, 0xffffff, [Math.cos(a) * s, s * 1.1, Math.sin(a) * s], [0, 0, 0], 0.04));
    }
  }
  if (stage === 3) {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + r();
      out.push(part(G.sphereLow, 0xff4d6a, [Math.cos(a) * s * 1.05, s * 0.6, Math.sin(a) * s * 1.05], [0, 0, 0], [0.065, 0.08, 0.065]));
    }
  }
  return out;
}

/** Ortak gövde: sap + yapraklar (boy aşamaya göre). */
function stemWithLeaves(stage: VisualStage, r: () => number, h: number, leafC = LEAF): THREE.BufferGeometry[] {
  const out = [part(G.capsuleLow, LEAF_DARK, [0, h / 2, 0], [0, 0, 0], [0.035, h * 0.8, 0.035])];
  const n = [2, 3, 4, 4][stage];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r();
    out.push(part(G.sphereLow, leafC, [Math.cos(a) * 0.08, h * (0.25 + 0.4 * (i / n)), Math.sin(a) * 0.08],
      [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9], [0.045, 0.12 + h * 0.15, 0.03]));
  }
  return out;
}

function sunflower(stage: VisualStage, r: () => number): THREE.BufferGeometry[] {
  const h = [0.2, 0.5, 0.85, 1.0][stage];
  const out = stemWithLeaves(stage, r, h);
  if (stage >= 2) {
    const k = stage === 3 ? 1 : 0.6;
    const petal = stage === 3 ? 0xffc928 : 0xd8e07a;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      out.push(part(G.sphereLow, petal, [Math.cos(a) * 0.1 * k, h + 0.02, 0.03 + Math.sin(a) * 0.1 * k], [0.5, 0, 0], [0.05 * k, 0.025, 0.05 * k]));
    }
    out.push(part(G.sphereLow, 0x8a5a36, [0, h + 0.03, 0.04], [0.5, 0, 0], [0.07 * k, 0.03, 0.07 * k]));
  }
  return out;
}

function lavender(stage: VisualStage, r: () => number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const stems = [3, 5, 6, 7][stage];
  const h = [0.14, 0.28, 0.42, 0.5][stage];
  for (let i = 0; i < stems; i++) {
    const a = (i / stems) * Math.PI * 2 + r();
    const tilt = 0.15 + r() * 0.15;
    const x = Math.cos(a) * 0.06, z = Math.sin(a) * 0.06;
    out.push(part(G.capsuleLow, 0x7fae6a, [x, h / 2, z], [Math.sin(a) * tilt, 0, -Math.cos(a) * tilt], [0.02, h * 0.8, 0.02]));
    if (stage >= 2) {
      const c = stage === 3 ? 0x9a7ae0 : 0xb7c9a0;
      out.push(part(G.capsuleLow, c, [x + Math.sin(a) * tilt * h * 0.0 + Math.cos(a) * tilt * h * 0.5, h + 0.03, z + Math.sin(a) * tilt * h * 0.5], [Math.sin(a) * tilt, 0, -Math.cos(a) * tilt], [0.035, 0.07, 0.035]));
    }
  }
  return out;
}

function tulip(stage: VisualStage, r: () => number): THREE.BufferGeometry[] {
  const h = [0.12, 0.25, 0.36, 0.4][stage];
  const out = stemWithLeaves(stage, r, h, 0x7bd96a);
  if (stage >= 2) {
    const c = stage === 3 ? 0xff5e8a : 0xa8d88a;
    const k = stage === 3 ? 1 : 0.7;
    out.push(part(G.sphere, c, [0, h + 0.04, 0], [0, 0, 0], [0.07 * k, 0.09 * k, 0.07 * k]));
  }
  return out;
}

/** Yere yayılan sarmaşık + iri meyve (karpuz, balkabağı). */
function vineFruit(stage: VisualStage, r: () => number, fruit: number, ribbed: boolean): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const leaves = [2, 3, 4, 5][stage];
  for (let i = 0; i < leaves; i++) {
    const a = (i / leaves) * Math.PI * 2 + r();
    const d = 0.08 + stage * 0.04;
    out.push(part(G.sphereLow, i % 2 ? LEAF : LEAF_DARK, [Math.cos(a) * d, 0.05, Math.sin(a) * d], [0, a, 0], [0.09, 0.04, 0.07]));
  }
  if (stage >= 2) {
    const s = stage === 3 ? 0.14 : 0.08;
    const c = stage === 3 ? fruit : 0xa8d88a;
    out.push(part(G.sphere, c, [0, s * 0.85, 0], [0, 0, 0], ribbed ? [s * 1.15, s * 0.85, s * 1.15] : [s * 1.25, s * 0.95, s]));
    if (ribbed && stage === 3) out.push(part(G.capsuleLow, 0x5c9a3a, [0, s * 1.7, 0], [0.3, 0, 0], [0.02, 0.04, 0.02]));
    if (!ribbed && stage === 3) out.push(part(G.sphere, 0x2f8a3a, [0, s * 0.86, 0], [0, 0, 0], [s * 1.27, s * 0.5, s * 1.02]));
  }
  return out;
}
const watermelon = (st: VisualStage, r: () => number) => vineFruit(st, r, 0x5cc85a, false);
const pumpkin = (st: VisualStage, r: () => number) => vineFruit(st, r, 0xff9a3c, true);

function cabbage(stage: VisualStage, r: () => number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const s = [0.07, 0.12, 0.17, 0.2][stage];
  const n = [3, 5, 6, 7][stage];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.3;
    out.push(part(G.sphereLow, i % 2 ? 0x9ed98a : 0x7fbf6a, [Math.cos(a) * s * 0.6, s * 0.55, Math.sin(a) * s * 0.6], [Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7], [s * 0.7, s * 0.45, s * 0.25]));
  }
  if (stage >= 2) out.push(part(G.sphere, stage === 3 ? 0xd6f5c4 : 0xa8d88a, [0, s * 0.75, 0], [0, 0, 0], s * 0.6));
  return out;
}

const BUILDERS: Record<string, (s: VisualStage, r: () => number) => THREE.BufferGeometry[]> = {
  wheat, carrot, corn, strawberry, sunflower, lavender, tulip, watermelon, pumpkin, cabbage,
};

/** Tek bitki: Blender modeli (`crop_<ekin>_<aşama>`), yoksa koddan kurulan eski hâli. */
function plantGeometry(cropId: string, stage: VisualStage): THREE.BufferGeometry {
  const name = `crop_${cropId}_${stage}`;
  if (hasModel(name)) return modelGeo(name);
  return merge((BUILDERS[cropId] ?? wheat)(stage, seeded(cropId.length * 97 + stage * 13 + 7)));
}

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
    f = new Flock(plantGeometry(cropId, stage), bendNear(toon(0xffffff, { vertexColors: true, rim: 0.25, sway: 0.1 })));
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
