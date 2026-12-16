/** Festival çadırı: festival günlerinde dükkânın batısında kurulur. */
import * as THREE from 'three';
import { tagWood } from '../render/surfaces';
import { G, merge, part, vcMesh } from '../render/build';
import { toon } from '../render/toon';
import { FEST_POS } from './layout';

export function buildFestivalTent(colors: [number, number]): { group: THREE.Group; obstacles: { x: number; z: number; r: number }[] } {
  const [c1, c2] = colors;
  const parts: THREE.BufferGeometry[] = [
    part(G.cylinder, c2, [0, 0.75, 0], [0, 0, 0], [1.7, 1.5, 1.7]),
    part(G.cone, c1, [0, 2.3, 0], [0, Math.PI / 8, 0], [2.1, 1.7, 2.1]),
    part(G.sphereLow, 0xffd45c, [0, 3.25, 0], [0, 0, 0], 0.16),
    part(G.cylinderLow, 0x8a5a36, [0, 3.6, 0], [0, 0, 0], [0.03, 0.7, 0.03]),
    part(G.rbox, 0xffd45c, [0.25, 3.8, 0], [0, 0, 0], [0.45, 0.25, 0.04]),
    // Giriş
    part(G.rboxSoft, 0x5a3b28, [0, 0.62, 1.62], [0, 0, 0], [0.9, 1.2, 0.12]),
    // Tezgâh
    part(G.rboxSoft, 0xe8b47a, [0, 0.72, 2.2], [0, 0, 0], [2.0, 0.14, 0.7]),
    part(G.rbox, 0xc68a52, [-0.85, 0.35, 2.2], [0, 0, 0], [0.12, 0.7, 0.6]),
    part(G.rbox, 0xc68a52, [0.85, 0.35, 2.2], [0, 0, 0], [0.12, 0.7, 0.6]),
  ];
  // Şeritler
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    parts.push(part(G.rbox, i % 2 ? c1 : 0xffffff, [Math.cos(a) * 1.72, 1.45, Math.sin(a) * 1.72], [0, -a, 0], [0.12, 0.18, 0.5]));
  }
  // Tezgâhtaki hediyeler ve fenerler
  [0xff6b8a, 0x5aa8ff, 0xffd45c, 0x7be0c3].forEach((c, i) => {
    parts.push(part(G.rbox, c, [-0.6 + i * 0.4, 0.92, 2.2], [0, i, 0], [0.24, 0.24, 0.24]));
  });
  for (const x of [-2.1, 2.1]) {
    parts.push(part(G.cylinderLow, 0x8a5a36, [x, 1.1, 2.0], [0, 0, 0], [0.05, 2.2, 0.05]));
    parts.push(part(G.sphereLow, x < 0 ? c1 : 0xffd45c, [x, 2.15, 2.0], [0, 0, 0], [0.2, 0.26, 0.2]));
  }
  const group = new THREE.Group();
  group.add(vcMesh(tagWood(merge(parts)), toon(0xffffff, { vertexColors: true, rim: 0.2 })));
  group.position.copy(FEST_POS);
  group.traverse((o) => { o.castShadow = true; });
  return { group, obstacles: [{ x: FEST_POS.x, z: FEST_POS.z, r: 1.9 }, { x: FEST_POS.x, z: FEST_POS.z + 2.2, r: 0.9 }] };
}
