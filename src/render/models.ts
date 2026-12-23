import * as THREE from 'three';
import { inflateSync } from 'three/addons/libs/fflate.module.js';
import { setLevels } from './lod';

/**
 * Blender'da yapılan modeller. Her `tools/blender/<modül>.py` kendi `<modül>.glb` dosyasını üretir; derlemede hepsi
 * tek pakete çevrilir (tools/models/pack.mjs: sadeleştirme, uzak ve gölge sürümleri, sıkıştırma). Modeller adıyla
 * çağrılır (adlar bütün dosyalarda tek olmalı). Doku yoktur, renk ve gölge köşe rengindedir. Paket ayrı bir JS
 * parçasıdır (3 MB): açılış ekranı onu beklemez, oyuncu kayıt seçerken arkada iner. Kurallar: docs/MODELLER.md
 */
const fetchPack = (): Promise<string> => import('virtual:models').then((m) => m.default);
let pack = fetchPack();
pack.catch(() => { /* loadModels yeniden dener */ });

/** Normal bileşeninin en büyük değeri (tools/models/pack.mjs ile aynı). */
const NORMAL = 511;

const geos = new Map<string, THREE.BufferGeometry>();

type Head = [name: string, verts: number, step: number, x: number, y: number, z: number, near: number, mid: number, far: number, shadow: number, errMid: number, errFar: number, roof: number];

export async function loadModels(): Promise<void> {
  if (geos.size) return;
  const bin = atob(await pack.catch(() => (pack = fetchPack())));
  const zip = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) zip[i] = bin.charCodeAt(i);
  const raw = inflateSync(zip);
  const headLen = new DataView(raw.buffer, raw.byteOffset).getUint32(0, true);
  const heads = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + headLen))) as Head[];
  let at = 4 + headLen;
  /** Alçak ve yüksek bayt düzlemlerinden 16 bitlik dizi. */
  const planes = (n: number): Uint16Array => {
    const out = new Uint16Array(n);
    for (let i = 0; i < n; i++) out[i] = raw[at + i] | (raw[at + n + i] << 8);
    at += n * 2;
    return out;
  };
  const unzig = (v: number) => (v >> 1) ^ -(v & 1);
  /** Fark kodlu bileşenler: her bileşen ayrı akış. */
  const comps = (n: number, k: number): Int32Array => {
    const d = planes(n * k), out = new Int32Array(n * k);
    for (let c = 0; c < k; c++) for (let i = 0, v = 0; i < n; i++) { v = (v + unzig(d[c * n + i])) & 0xffff; out[i * k + c] = v; }
    return out;
  };
  const index = (n: number, first: boolean): THREE.BufferAttribute => {
    const d = planes(n);
    let next = 0, prev = 0;
    for (let i = 0; i < n; i++) {
      if (first) { const v = next - d[i]; if (d[i] === 0) next++; d[i] = v; } else { prev = (prev + unzig(d[i])) & 0xffff; d[i] = prev; }
    }
    return new THREE.BufferAttribute(d, 1);
  };
  for (const [name, n, step, x, y, z, i0, i1, i2, is, e1, e2, roofed] of heads) {
    const roof = roofed ? raw.slice(at, at + n) : null;
    if (roof) at += n;
    const q = comps(n, 3), oct = comps(n, 2), c = comps(n, 3);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
    const o = [x, y, z];
    for (let i = 0; i < n * 3; i++) { pos[i] = o[i % 3] + q[i] * step; col[i] = (c[i] / 255) ** 2; }
    for (let i = 0; i < n; i++) {
      let nx = (oct[i * 2] / NORMAL) * 2 - 1, ny = (oct[i * 2 + 1] / NORMAL) * 2 - 1;
      const nz = 1 - Math.abs(nx) - Math.abs(ny);
      if (nz < 0) { const t = nx; nx = (1 - Math.abs(ny)) * (t < 0 ? -1 : 1); ny = (1 - Math.abs(t)) * (ny < 0 ? -1 : 1); }
      const l = Math.hypot(nx, ny, nz) || 1;
      nor[i * 3] = nx / l; nor[i * 3 + 1] = ny / l; nor[i * 3 + 2] = nz / l;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    // Üstü örtülü yerler (tente altı, saçak): kışın kar tutmaz.
    if (roof) g.setAttribute('roof', new THREE.BufferAttribute(Float32Array.from(roof, (v) => v / 255), 1));
    g.setIndex(index(i0, true));
    g.computeBoundingSphere();
    setLevels(g, [index(i1, false), index(i2, false)], index(is, false), [e1, e2]);
    geos.set(name, g);
  }
}

/** Model var mı (isteğe bağlı parçalar için)? */
export const hasModel = (name: string): boolean => geos.has(name);
export const modelNames = (): string[] => [...geos.keys()];

/** Adıyla model geometrisi (paylaşılır: değiştirmek için `derive`). */
export function modelGeo(name: string): THREE.BufferGeometry {
  const g = geos.get(name);
  if (!g) throw new Error(`model yok: ${name}`);
  return g;
}
