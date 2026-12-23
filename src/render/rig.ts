import * as THREE from 'three';
import { autoLevel, clusterShadow, levelsOf, mergeLevels } from './lod';
import { outlineMaterial } from './outline';
import { beforeDraw, type View } from './stage';
import { depthFor, forUse } from './variant';

/**
 * Karakterler tek çizimde: gövde, kafa, kol, şapka gibi ayrı hareket eden parçalar çizimden hemen önce tek geometride
 * toplanır ve her parça kendi düğümünü izler (parça başına bir kemik). Hareket kodu değişmez: düğümler eskisi gibi
 * döndürülür, `visible` ile gizlenir. Böylece karakter başına ana görüntü + kontur + gölge = 3 çizim olur.
 */
export class PartSkeleton extends THREE.Skeleton {
  constructor(private readonly parts: THREE.Mesh[], private readonly root: THREE.Object3D) {
    super(parts as unknown as THREE.Bone[], parts.map(() => new THREE.Matrix4()));
  }

  override update(): void {
    const out = this.boneMatrices!;
    this.parts?.forEach((p, i) => {
      let on = true;
      // Gizlenen ya da karakterden çıkarılmış parça çizilmez.
      for (let a: THREE.Object3D | null = p; a !== this.root; a = a.parent) if (!a?.visible) { on = false; break; }
      if (on) p.matrixWorld.toArray(out, i * 16);
      else out.fill(0, i * 16, i * 16 + 16); // gizli parça: üçgenleri bir noktaya çöker
    });
    if (this.boneTexture) this.boneTexture.needsUpdate = true;
  }
}

interface Baked { meshes: THREE.SkinnedMesh[]; line: THREE.SkinnedMesh[]; parts: THREE.Mesh[] }
interface Rig { root: THREE.Object3D; dirty: boolean; baked: Baked | null }

const rigs = new WeakMap<THREE.Object3D, Rig>();
/** Bütün karakter kökleri (temas gölgesi ayaklarını izler). */
export const characters = new Set<THREE.Object3D>();
/** Bu uzaklıktan sonra kontur çizilmez (bir pikselin altında kalır). */
const OUTLINE_FAR = 27;

function eligible(m: THREE.Mesh): boolean {
  if (!m.isMesh || m.userData.isOutline || m.userData.baked || (m as THREE.InstancedMesh).isInstancedMesh || (m as THREE.SkinnedMesh).isSkinnedMesh) return false;
  const mat = m.material as THREE.Material;
  return !Array.isArray(m.material) && !mat.transparent && mat.vertexColors && !!m.geometry.getAttribute('normal');
}

function bake(rig: Rig): void {
  const { root } = rig;
  if (rig.baked) {
    for (const o of [...rig.baked.meshes, ...rig.baked.line]) { o.removeFromParent(); o.skeleton.dispose(); }
    for (const m of rig.baked.meshes) m.geometry.dispose();
    for (const p of rig.baked.parts) p.layers.set(0);
  }
  const groups = new Map<THREE.Material, THREE.Mesh[]>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!eligible(m)) return;
    const mat = m.material as THREE.Material;
    groups.set(mat, [...(groups.get(mat) ?? []), m]);
  });
  const out: Baked = { meshes: [], line: [], parts: [] };
  // Karakterin ayakta kapladığı yer: kol, şapka ve zıplama payıyla.
  const box = new THREE.Box3();
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert();
  for (const [mat, parts] of groups) {
    const g = mergeLevels(parts.map((p) => {
      const c = p.geometry;
      if (!c.boundingBox) c.computeBoundingBox();
      box.union(c.boundingBox!.clone().applyMatrix4(p.matrixWorld).applyMatrix4(inv));
      return c;
    }));
    clusterShadow(g, 0.07);
    const n = g.getAttribute('position').count;
    const index = new Uint8Array(n * 4), weight = new Uint8Array(n * 4);
    let at = 0;
    parts.forEach((p, i) => { for (let k = p.geometry.getAttribute('position').count; k > 0; k--, at++) { index[at * 4] = i; weight[at * 4] = 255; } });
    withSkin(g, new THREE.BufferAttribute(index, 4), new THREE.BufferAttribute(weight, 4, true));
    const sk = new PartSkeleton(parts, root);
    const make = (mt: THREE.Material) => {
      const m = new THREE.SkinnedMesh(g, forUse(mt, 'kemikli'));
      m.customDepthMaterial = depthFor('kemikli');
      m.bind(sk, new THREE.Matrix4());
      m.userData.baked = true;
      root.add(m);
      return autoLevel(m);
    };
    const main = make(mat);
    main.castShadow = parts.some((p) => p.castShadow);
    main.receiveShadow = parts.some((p) => p.receiveShadow);
    const line = make(outlineMaterial());
    line.userData.isOutline = true;
    line.raycast = () => {};
    out.meshes.push(main);
    out.line.push(line);
    out.parts.push(...parts);
  }
  const ball = box.getBoundingSphere(new THREE.Sphere());
  ball.radius = ball.radius * 1.15 + 0.5;
  for (const m of [...out.meshes, ...out.line]) m.boundingSphere = ball;
  // Asıl parçalar çizilmez ama düğüm olarak kalır (çocukları ve hareketleri sürer).
  for (const p of out.parts) p.layers.disableAll();
  rig.baked = out;
  rig.dirty = false;
}

/** Deri özelliklerini kademelere de ekler (kademeler ayrı BufferGeometry nesneleridir). */
function withSkin(g: THREE.BufferGeometry, index: THREE.BufferAttribute, weight: THREE.BufferAttribute): void {
  for (const k of allLevels(g)) { k.setAttribute('skinIndex', index); k.setAttribute('skinWeight', weight); }
}

function allLevels(g: THREE.BufferGeometry): THREE.BufferGeometry[] {
  const lv = levelsOf(g);
  return lv ? [g, ...lv.far, lv.shadow] : [g];
}

const _p = new THREE.Vector3();
function tick(rig: Rig, v: View): void {
  if (rig.dirty) bake(rig);
  const near = rig.root.getWorldPosition(_p).distanceTo(v.eye) < (v.low ? 20 : OUTLINE_FAR);
  const line = near && (!v.low || !!rig.root.userData.hero);
  for (const o of rig.baked!.line) o.visible = line;
}

/**
 * Karakteri tek çizime toplar ve kontur ekler. Parça eklenince, çıkınca ya da geometrisi değişince tekrar çağrılır;
 * iş, bir sonraki çizimden önce bir kez yapılır.
 */
export function addOutlines(root: THREE.Object3D): void {
  const rig = rigs.get(root);
  if (rig) { rig.dirty = true; return; }
  const made: Rig = { root, dirty: true, baked: null };
  rigs.set(root, made);
  characters.add(root);
  beforeDraw(root, (v) => tick(made, v), 2);
}
