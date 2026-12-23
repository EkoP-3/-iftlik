import * as THREE from 'three';
import { ease, tweenOn } from '../core/tween';
import { G, merge, part, worldMesh } from '../render/build';
import { modelGeo } from '../render/models';
import { peekable } from '../render/peek';
import { Smoke } from '../render/smoke';
import type { Obstacle } from './environment';
import { HOUSE_POS } from './layout';

/** Üst yarım küre (mantar şapkası, kubbe). */
export const HEMI = new THREE.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2);

const SPOT = 0xfff8ec;
const STEM = 0xfff0d6;

const STEM_H = 3.3;
/** Gövdenin y yüksekliğindeki yarıçapı (alta doğru hafif şişkin). */
export const stemR = (y: number) => 1.72 + 0.22 * Math.cos((y / STEM_H) * Math.PI * 0.9);

const q = new THREE.Quaternion();
const e = new THREE.Euler();
/** Y ekseni verilen normale bakacak şekilde Euler açısı. */
export function alignY(n: THREE.Vector3): [number, number, number] {
  q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n.clone().normalize());
  e.setFromQuaternion(q);
  return [e.x, e.y, e.z];
}

/** Mantar şapkasındaki beyaz benekler. */
export function capSpots(
  parts: THREE.BufferGeometry[], r: () => number, cx: number, cy: number, cz: number,
  rx: number, ry: number, count: number, size: number, color = SPOT,
): void {
  for (let i = 0; i < count; i++) {
    const phi = 0.25 + r() * 1.1; // tepeden uzaklık
    const th = r() * Math.PI * 2;
    const n = new THREE.Vector3(Math.sin(phi) * Math.cos(th) / rx, Math.cos(phi) / ry, Math.sin(phi) * Math.sin(th) / rx);
    const p: [number, number, number] = [cx + Math.sin(phi) * Math.cos(th) * rx, cy + Math.cos(phi) * ry, cz + Math.sin(phi) * Math.sin(th) * rx];
    const s = size * (0.6 + r() * 0.6);
    parts.push(part(G.sphereLow, color, p, alignY(n), [s, s * 0.32, s]));
  }
}

/** Küçük süs mantarı. */
export function tinyMushroom(parts: THREE.BufferGeometry[], x: number, z: number, s: number, cap: number, y = 0): void {
  parts.push(part(G.cylinderLow, STEM, [x, y + 0.18 * s, z], [0, 0, 0], [0.09 * s, 0.36 * s, 0.09 * s]));
  parts.push(part(HEMI, cap, [x, y + 0.32 * s, z], [0, 0, 0], [0.24 * s, 0.2 * s, 0.24 * s]));
  parts.push(part(G.sphereLow, SPOT, [x + 0.08 * s, y + 0.47 * s, z + 0.05 * s], [0, 0, 0], [0.05 * s, 0.025 * s, 0.05 * s]));
}

export interface MushroomHouse {
  group: THREE.Group;
  obstacles: Obstacle[];
  update(time: number, dt: number): void;
  openDoor(): void;
}

/**
 * Ayrıntılı mantar ev (Blender: tools/blender/house.py).
 * Kırmızı benekli şapka, yuvarlak kapı ve pencereler, çiçek saksıları, bacadan tüten duman, fenerler.
 */
export function buildMushroomHouse(): MushroomHouse {
  const group = new THREE.Group();
  group.position.copy(HOUSE_POS);
  const dz = 1.92; // kapı yüzeyi (tools/blender/house.py ile aynı)
  group.name = 'ev';
  group.add(worldMesh(modelGeo('house'), { hides: true }));

  // Kapı kanadı (açılabilir)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-0.625, 0.06, dz + 0.04);
  const door = worldMesh(modelGeo('h_door'));
  doorPivot.add(door);
  group.add(doorPivot);

  // Fener camları: hafif parlayan, titrek alev (iki cam tek çizim)
  const glow = new THREE.Color(0xffe08a);
  const glowMat = peekable(new THREE.MeshBasicMaterial({ color: glow }));
  const glass = new THREE.Mesh(merge([-1.45, 1.45].map((x) => part(G.sphereLow, 0xffffff, [x * 0.793, 1.53, dz + 1.0], [0, 0, 0], [0.1, 0.13, 0.1]))), glowMat);
  group.add(glass);

  const smoke = new Smoke([1.44, 5.7, -0.62], { rise: 2.1, size: 0.46, count: 5, speed: 0.13 });
  group.add(smoke.mesh);

  return {
    group,
    obstacles: [
      { x: HOUSE_POS.x, z: HOUSE_POS.z, r: 2.05 },
      { x: HOUSE_POS.x - 1.45, z: HOUSE_POS.z + dz + 1.0, r: 0.15 },
      { x: HOUSE_POS.x + 1.45, z: HOUSE_POS.z + dz + 1.0, r: 0.15 },
      { x: HOUSE_POS.x + 2.4, z: HOUSE_POS.z + 2.6, r: 0.25 },
    ],
    update(time: number, dt: number) {
      smoke.update(true, dt);
      glowMat.color.copy(glow).multiplyScalar(0.94 + Math.sin(time * 7) * 0.04 + Math.sin(time * 13) * 0.03);
    },
    openDoor() {
      tweenOn(doorPivot, 0.9, (v) => { doorPivot.rotation.y = -Math.sin(v * Math.PI) * 1.4; }, { ease: ease.linear });
    },
  };
}
