import * as THREE from 'three';
import { Flock } from '../render/flock';
import { peekUniform } from '../render/peek';
import { beforeDraw } from '../render/stage';
import { timeUniform } from '../render/surfaces';
import { toon } from '../render/toon';
import { seeded, vcMesh } from '../render/build';
import { BRIDGE_Z0, BRIDGE_Z1, FIELD_BOUNDS, HOUSE_POS, isReserved, isValleyReserved, pathStones, VALLEY_CENTER } from './layout';

/** Kış ayrıntıları: ağaç diplerinde ve duvar kenarında kar yığınları, donmuş birikintiler, oyuncunun ayak izleri. */

const noise = (a: number, s: number) => 1 + 0.12 * Math.sin(a * 3 + s) + 0.08 * Math.sin(a * 5 + s * 2.3);

/** Yumuşak, basık kar yığını; dibi mavi gölgeli. */
function drift(seed: number): THREE.BufferGeometry {
  const RINGS = 7, SEG = 20;
  const pos: number[] = [0, 0.34, 0], col: number[] = [0.95, 0.975, 1], idx: number[] = [];
  for (let k = 1; k <= RINGS; k++) {
    const t = k / RINGS;
    for (let i = 0; i < SEG; i++) {
      const a = (i / SEG) * Math.PI * 2, r = t * noise(a, seed);
      // Tepesi yayvan, eteği zemine teğet
      const y = 0.34 * Math.pow(Math.cos(Math.min(1, t) * Math.PI * 0.5), 1.25) * (1 + 0.1 * Math.sin(a * 2 + seed)) - 0.012;
      pos.push(Math.cos(a) * r, k === RINGS ? -0.03 : y, Math.sin(a) * r * 0.8);
      const s = 1 - 0.2 * t * t;
      col.push(0.95 * s, 0.975 * (s * 0.5 + 0.5), 1);
      const j = 1 + (k - 1) * SEG + i, n = 1 + (k - 1) * SEG + ((i + 1) % SEG);
      if (k === 1) idx.push(0, n, j);
      else idx.push(j - SEG, n - SEG, j, n - SEG, n, j);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Donmuş birikinti: ortası açık mavi, damarlı buz; kenarı karla kaynaşır. */
function puddle(seed: number): THREE.BufferGeometry {
  const SEG = 28;
  const pos: number[] = [0, 0.02, 0], col: number[] = [0.55, 0.78, 0.92], idx: number[] = [];
  [0.35, 0.68, 0.86, 1].forEach((t, k) => {
    for (let i = 0; i < SEG; i++) {
      const a = (i / SEG) * Math.PI * 2;
      const r = t * (1 + 0.1 * Math.sin(a * 2 + seed) + 0.05 * Math.sin(a * 3 + seed * 2));
      pos.push(Math.cos(a) * r, [0.02, 0.02, 0.045, 0.0][k], Math.sin(a) * r * 0.72);
      const vein = 0.06 * Math.max(0, Math.sin(a * 5 + k * 2 + seed));
      const c = [[0.58, 0.8, 0.93], [0.68, 0.86, 0.96], [0.9, 0.96, 1], [0.86, 0.92, 0.98]][k];
      col.push(c[0] + vein, c[1] + vein, Math.min(1, c[2] + vein));
      const j = 1 + k * SEG + i, n = 1 + k * SEG + ((i + 1) % SEG);
      if (k === 0) idx.push(0, n, j);
      else idx.push(j - SEG, n - SEG, j, n - SEG, n, j);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Karda ayak izleri: halka tampon, tek çizim; eskiyen iz karla dolup kaybolur. */
class Footprints {
  readonly mesh: THREE.InstancedMesh;
  private readonly birth: THREE.InstancedBufferAttribute;
  private readonly at = new THREE.Vector3(1e9, 0, 0);
  private next = 0;
  private side = 1;
  private static readonly N = 72;

  constructor() {
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.birth = new THREE.InstancedBufferAttribute(new Float32Array(Footprints.N).fill(-1e4), 1);
    g.setAttribute('birth', this.birth);
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      uniforms: { uTime: timeUniform }, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      vertexShader: /* glsl */ `
        attribute float birth; uniform float uTime; varying vec2 vQ; varying float vA;
        void main() { vQ = position.xz * 2.0; vA = 1.0 - smoothstep(14.0, 26.0, uTime - birth); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vQ; varying float vA;
        void main() {
          // Taban + topuk: iki yuvarlağın birleşimi; güneşten uzak kenar koyu mavi, öteki kenar parlak.
          vec2 q = vec2(vQ.x * 1.15, vQ.y);
          float d = min(length(q - vec2(0.0, 0.28)) - 0.50, length(q - vec2(0.0, -0.42)) - 0.38);
          float a = (1.0 - smoothstep(-0.12, 0.06, d)) * vA;
          if (a < 0.01) discard;
          float lit = smoothstep(-0.5, 0.5, vQ.x * 0.6 + vQ.y * 0.5);
          gl_FragColor = vec4(mix(vec3(0.76, 0.85, 0.97), vec3(0.56, 0.69, 0.90), lit), a * 0.85);
        }`,
    }), Footprints.N);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1;
    this.mesh.raycast = () => {};
    beforeDraw(this.mesh, () => this.step(), 7);
    for (let i = 0; i < Footprints.N; i++) this.mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
  }

  private step(): void {
    const u = peekUniform.value;
    const dx = u.x - this.at.x, dz = u.z - this.at.z, d = Math.hypot(dx, dz);
    if (d < 0.46) return;
    this.at.set(u.x, 0, u.z);
    // Işınlanma (sahne değişimi) ve köprü: iz bırakma.
    if (d > 2 || (u.z < BRIDGE_Z0 + 0.6 && u.z > BRIDGE_Z1 - 0.6)) return;
    this.side = -this.side;
    const a = Math.atan2(dx, dz);
    const m = new THREE.Matrix4().makeRotationY(a).scale(new THREE.Vector3(0.24, 1, 0.36));
    m.setPosition(u.x + Math.cos(a) * 0.14 * this.side, 0.056, u.z - Math.sin(a) * 0.14 * this.side);
    this.mesh.setMatrixAt(this.next, m);
    this.birth.setX(this.next, timeUniform.value);
    this.mesh.instanceMatrix.needsUpdate = this.birth.needsUpdate = true;
    this.next = (this.next + 1) % Footprints.N;
  }
}

export interface SnowDetails { update(dt: number): void }

export function buildSnowDetails(group: THREE.Object3D, trees: [number, number][]): SnowDetails {
  const r = seeded(404);
  const mat = toon(0xffffff, { vertexColors: true, rim: 0.12 });
  const piles = [drift(1.3), drift(4.1)].map((g) => new Flock(g, mat, { cast: false, lowShare: 0.7 }));
  for (const p of piles) group.add(p.group);
  const path = pathStones();
  const free = (x: number, z: number, pad: number) => !isReserved(x, z, pad) && !path.some(([px, pz]) => Math.hypot(px - x, pz - z) < 0.6 + pad);
  const pile = (x: number, z: number, s: number, h = 1) => piles[Math.floor(r() * 2)].at(x, 0, z, r() * 6, new THREE.Vector3(s, h * (0.7 + s * 0.3), s));
  // Ağaç dipleri
  for (const [x, z] of trees) { const a = r() * 6; pile(x + Math.cos(a) * 0.45, z + Math.sin(a) * 0.45, 0.75 + r() * 0.4, 0.8); }
  // Evin çevresi (kapı önü açık) ve tarla çitinin dibi: rüzgâr yığmış
  for (const [a, s] of [[2.6, 1.0], [3.3, 1.2], [4.1, 0.9], [4.9, 1.1], [5.7, 1.0], [0.3, 0.8]] as const) pile(HOUSE_POS.x + Math.cos(a) * 2.75, HOUSE_POS.z - Math.sin(a) * -2.6, s);
  for (let i = 0; i < 7; i++) pile(FIELD_BOUNDS.minX + 0.6 + i * 1.7 + r(), FIELD_BOUNDS.minZ - 0.65, 0.65 + r() * 0.5, 0.75);
  // Açık alanda tek tük
  for (let i = 0, g = 0; i < 20 && g < 600; g++) {
    const a = r() * 6.28, d = 4 + r() * 14.5, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!free(x, z, 0.9)) continue;
    pile(x, z, 0.55 + r() * 0.9, 0.7);
    if (r() > 0.5) pile(x + 0.8 * Math.cos(a * 3), z + 0.6 * Math.sin(a * 3), 0.4 + r() * 0.3, 0.6);
    i++;
  }
  for (let i = 0, g = 0; i < 12 && g < 600; g++) {
    const a = r() * 6.28, d = 2 + r() * 8.4, x = VALLEY_CENTER.x + Math.cos(a) * d, z = VALLEY_CENTER.z + Math.sin(a) * d;
    if (isValleyReserved(x, z, 0.8)) continue;
    pile(x, z, 0.55 + r() * 0.7, 0.7);
    i++;
  }
  // Donmuş birikintiler
  const ice = toon(0xffffff, { vertexColors: true, rim: 0.5 });
  const geos = [puddle(0.7), puddle(3.9)];
  for (let i = 0, g = 0; i < 6 && g < 800; g++) {
    const a = r() * 6.28, d = 4.5 + r() * 12, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!free(x, z, 1.1)) continue;
    const m = vcMesh(geos[i % 2], ice);
    m.castShadow = false;
    m.position.set(x, 0.012, z);
    m.rotation.y = r() * 6;
    m.scale.setScalar(0.8 + r() * 0.6);
    group.add(m);
    i++;
  }
  group.add(new Footprints().mesh);
  return { update: () => {} };
}
