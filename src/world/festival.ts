/** Festival çadırı: festival günlerinde dükkânın batısında kurulur. Kumaşın iki rengi festivale göre değişir. */
import * as THREE from 'three';
import { worldMesh } from '../render/build';
import { modelGeo } from '../render/models';
import { FEST_POS } from './layout';
import { thaw } from './season';

/** Kışın kar yalnız çadırın tepesinde kalır; eteklerinde çizgili kumaş görünür. */
const bare = (_x: number, y: number): number => 1 - THREE.MathUtils.smoothstep(y, 2.25, 2.85);

export function buildFestivalTent(colors: [number, number]): { group: THREE.Group; obstacles: { x: number; z: number; r: number }[] } {
  const group = new THREE.Group();
  group.name = 'cadir';
  // tent: renkli sabit kısım. tent_c1 / tent_c2: beyaz modellenmiş iki kumaş.
  group.add(
    worldMesh(thaw(modelGeo('tent'), bare), { hides: true, open: true }),
    worldMesh(thaw(modelGeo('tent_c1'), bare), { hides: true, open: true, tint: colors[0] }),
    worldMesh(thaw(modelGeo('tent_c2'), bare), { hides: true, open: true, tint: colors[1] }),
  );
  group.position.copy(FEST_POS);
  return { group, obstacles: [{ x: FEST_POS.x, z: FEST_POS.z, r: 1.9 }, { x: FEST_POS.x, z: FEST_POS.z + 2.2, r: 0.9 }] };
}
