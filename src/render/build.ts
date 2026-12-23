import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { autoLevel, clusterShadow, levelsOf, mergeLevels } from './lod';
import { addOccluder } from './peek';
import { toon } from './toon';

/**
 * Yer tutucu modelleri ilkel şekillerden kurmak için yardımcılar.
 * Parçalar köşe renkleriyle (vertex color) tek geometride birleştirilir: model başına 1 draw call.
 */
export type Part = THREE.BufferGeometry;

const tmpColor = new THREE.Color();

export function paint(geo: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.deleteAttribute('uv');
  const n = g.getAttribute('position').count;
  const arr = new Float32Array(n * 3);
  tmpColor.setHex(color); // three.js sRGB'yi doğrusal renge burada zaten çevirir
  for (let i = 0; i < n; i++) arr.set([tmpColor.r, tmpColor.g, tmpColor.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  // Yüzey dokusu etiketi (0 = yok); dünya modellerinde tagWood / setSurf ile doldurulur.
  g.setAttribute('surf', new THREE.BufferAttribute(new Float32Array(n), 1));
  return g;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

/** Parçayı boyar ve verilen konum/dönüş/ölçeğe yerleştirir. */
export function part(
  geo: THREE.BufferGeometry,
  color: number,
  pos: [number, number, number] = [0, 0, 0],
  rot: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] | number = 1,
): THREE.BufferGeometry {
  const g = paint(geo, color);
  _e.set(rot[0], rot[1], rot[2]);
  _q.setFromEuler(_e);
  _p.set(pos[0], pos[1], pos[2]);
  if (typeof scale === 'number') _s.setScalar(scale);
  else _s.set(scale[0], scale[1], scale[2]);
  _m.compose(_p, _q, _s);
  g.applyMatrix4(_m);
  return g;
}

export function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  // Blender modeli varsa (indeksli, kademeli) kademeleri koruyan birleştirme.
  if (parts.some((p) => p.index || levelsOf(p))) return mergeLevels(parts);
  const g = mergeGeometries(parts, false);
  if (!g) throw new Error('merge failed');
  g.computeBoundingSphere();
  return g;
}

export function transformed(geo: THREE.BufferGeometry, m: THREE.Matrix4): THREE.BufferGeometry {
  const g = geo.clone();
  g.applyMatrix4(m);
  return g;
}

// Paylaşılan temel şekiller (düşük segmentli, mobil dostu).
export const G = {
  sphere: new THREE.SphereGeometry(1, 14, 10),
  sphereLow: new THREE.SphereGeometry(1, 8, 6),
  capsule: new THREE.CapsuleGeometry(1, 1, 4, 10),
  capsuleLow: new THREE.CapsuleGeometry(1, 1, 2, 6),
  cylinder: new THREE.CylinderGeometry(1, 1, 1, 14),
  cylinderLow: new THREE.CylinderGeometry(1, 1, 1, 7),
  cone: new THREE.ConeGeometry(1, 1, 8),
  box: new THREE.BoxGeometry(1, 1, 1),
  rbox: new RoundedBoxGeometry(1, 1, 1, 2, 0.18),
  rboxSoft: new RoundedBoxGeometry(1, 1, 1, 3, 0.35),
  torus: new THREE.TorusGeometry(1, 0.25, 6, 16),
};

/** Tekrarlanabilir rastgele sayı (aynı tarla her seferinde aynı görünsün). */
export function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export function vcMesh(geo: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return autoLevel(m);
}

/**
 * Arka yüzü silinmiş binanın gölge materyali. three.js gölgeyi arka yüzlerden çizer; bunlarda arka yüz yoktur, ön yüzler de
 * çizilir. Sade gölge şekli duvarın birkaç santim önüne taşabildiği için derinlik ışıktan biraz uzağa itilir.
 */
let openDepth: THREE.MeshDepthMaterial | null = null;
function openShadow(): THREE.MeshDepthMaterial {
  if (openDepth) return openDepth;
  openDepth = new THREE.MeshDepthMaterial();
  openDepth.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z -= projectionMatrix[2][2] * 0.12;');
  };
  openDepth.customProgramCacheKey = () => 'acik-golge';
  return openDepth;
}

/**
 * Dış dünyanın durağan parçası (bina, çit, köprü): kışın karlanır, gölgesi sade sürümle çizilir.
 * hides: oyuncunun önünü kapatacak kadar büyük; oyuncu arkasına geçince noktalı açıklık belirir.
 * open: modelin arka yüzleri silinmiş. tint: beyaz modellenmiş parçanın rengi.
 */
export function worldMesh(geo: THREE.BufferGeometry, o: { rim?: number; hides?: boolean; open?: boolean; tint?: number } = {}): THREE.Mesh {
  const m = vcMesh(clusterShadow(geo, 0.09), toon(o.tint ?? 0xffffff, { vertexColors: true, rim: o.rim ?? 0.2, world: true, open: o.open }));
  if (o.open) m.customDepthMaterial = openShadow();
  if (o.hides) addOccluder(m);
  return m;
}

/** İç mekânın durağan parçası: kar tutmaz, önünü açmaz; modelin arka yüzleri silinmiştir. */
export function roomMesh(geo: THREE.BufferGeometry, rim = 0.2): THREE.Mesh {
  const m = vcMesh(geo, toon(0xffffff, { vertexColors: true, rim, open: true }));
  m.customDepthMaterial = openShadow();
  return m;
}

/** Işıksız çizilen model (kendi ışığını renginde taşır): pencere, ateş, lamba, kalp. */
export function glowMesh(geo: THREE.BufferGeometry, o: { color?: number; add?: boolean } = {}): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, color: o.color ?? 0xffffff });
  if (o.add) { mat.transparent = true; mat.blending = THREE.AdditiveBlending; mat.depthWrite = false; }
  return autoLevel(new THREE.Mesh(geo, mat));
}
