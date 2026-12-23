import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const files = import.meta.glob<string>('../assets/models/*.glb', { query: '?inline', import: 'default', eager: true });

/**
 * Blender'da yapılan modeller. Her `tools/blender/<modül>.py` kendi `<modül>.glb` dosyasını üretir; buradaki
 * bütün GLB'ler yüklenir, modeller adıyla çağrılır (adlar bütün dosyalarda tek olmalı). Doku yoktur, renk ve gölge
 * köşe rengindedir. Dosyalar JS'e gömülüdür: ağ isteği olmadan her yerde açılır. Kurallar: docs/MODELLER.md
 */
const geos = new Map<string, THREE.BufferGeometry>();

/** Sıkıştırılmış özelliği (int16, 4 bileşen vb.) düz Float32 x 3 yapar: koddan üretilen parçalarla birleşebilsin. */
function toFloat3(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): THREE.BufferAttribute {
  const out = new Float32Array(a.count * 3);
  for (let i = 0; i < a.count; i++) out.set([a.getX(i), a.getY(i), a.getZ(i)], i * 3);
  return new THREE.BufferAttribute(out, 3);
}

export async function loadModels(): Promise<void> {
  if (geos.size) return;
  await Promise.all(Object.values(files).map(loadFile));
}

async function loadFile(url: string): Promise<void> {
  const bin = atob(url.slice(url.indexOf(',') + 1));
  const buf = Uint8Array.from(bin, (c) => c.charCodeAt(0)).buffer;
  const gltf = await new GLTFLoader().parseAsync(buf, '');
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const g = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'color']) g.setAttribute(k, toFloat3(m.geometry.getAttribute(k)));
    g.setIndex(m.geometry.index);
    g.applyMatrix4(m.matrixWorld);
    g.computeBoundingSphere();
    if (geos.has(m.name)) throw new Error(`model adı iki kez kullanılmış: ${m.name}`);
    geos.set(m.name, g);
  });
}

/** Model var mı (isteğe bağlı parçalar için)? */
export const hasModel = (name: string): boolean => geos.has(name);
export const modelNames = (): string[] => [...geos.keys()];

/** Adıyla model geometrisi (paylaşılır: değiştirmeden önce clone). */
export function modelGeo(name: string): THREE.BufferGeometry {
  const g = geos.get(name);
  if (!g) throw new Error(`model yok: ${name}`);
  return g;
}

/** Kış: yukarı bakan yüzlere kar örter (çatı, basamak, çalı); alt ve yan yüzler kendi renginde kalır. */
export function snowOn(geo: THREE.BufferGeometry, minY = 0, amount = 0.92): THREE.BufferGeometry {
  const g = geo.clone();
  const col = g.getAttribute('color'), nor = g.getAttribute('normal'), pos = g.getAttribute('position');
  for (let i = 0; i < col.count; i++) {
    if (pos.getY(i) < minY) continue;
    const k = THREE.MathUtils.smoothstep(nor.getY(i), 0.5, 0.78) * amount;
    col.setXYZ(i, col.getX(i) * (1 - k) + 0.9 * k, col.getY(i) * (1 - k) + 0.95 * k, col.getZ(i) * (1 - k) + k);
  }
  return g;
}

/** Açık tonlu yaprakları mevsim rengine boyar; kışın yukarı bakan yüzlere kar yağmış olur. */
export function tintLeaves(geo: THREE.BufferGeometry, color: number, snow: boolean): THREE.BufferGeometry {
  const g = geo.clone();
  const c = new THREE.Color(color);
  const col = g.getAttribute('color');
  const nor = g.getAttribute('normal');
  for (let i = 0; i < col.count; i++) {
    const shade = col.getX(i);
    const k = snow ? THREE.MathUtils.smoothstep(nor.getY(i), 0.55, 0.9) * 0.9 : 0;
    const mix = (base: number, white: number) => base * 1.12 * (1 - k) + white * Math.min(1, shade * 1.15) * k;
    col.setXYZ(i, mix(shade * c.r, 0.93), mix(col.getY(i) * c.g, 0.97), mix(col.getZ(i) * c.b, 1));
  }
  return g;
}
