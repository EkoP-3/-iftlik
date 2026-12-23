import * as THREE from 'three';

/**
 * Aynı materyal hem tekil nesnede hem sürüde (InstancedMesh) ya da kemikli karakterde kullanılırsa three.js her
 * geçişte programı yeniden arar (kare başına yüzlerce kez). Her kullanım türü materyalin kendi kopyasını alır:
 * ayarlar ve gölgelendirici kodu ortaktır, geçişte arama yapılmaz.
 */
export type Use = 'suru' | 'renkli-suru' | 'kemikli';

const copies = new WeakMap<THREE.Material, Partial<Record<Use, THREE.Material>>>();

export function forUse<T extends THREE.Material>(mat: T, use: Use): T {
  let of = copies.get(mat);
  if (!of) copies.set(mat, (of = {}));
  if (!of[use]) {
    const c = mat.clone();
    c.onBeforeCompile = mat.onBeforeCompile;
    c.customProgramCacheKey = mat.customProgramCacheKey;
    // Kabuk gölgelendiricisinin değerleri (çözünürlük) paylaşılır.
    if ((mat as unknown as THREE.ShaderMaterial).isShaderMaterial) (c as unknown as THREE.ShaderMaterial).uniforms = (mat as unknown as THREE.ShaderMaterial).uniforms;
    of[use] = c;
  }
  return of[use] as T;
}

const depths: Partial<Record<Use, THREE.MeshDepthMaterial>> = {};
/** Gölge geçişinin materyali de kullanım türüne göre ayrıdır. */
export const depthFor = (use: Use): THREE.MeshDepthMaterial => (depths[use] ??= new THREE.MeshDepthMaterial());
