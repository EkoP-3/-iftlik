import * as THREE from 'three';
import { inflateSync } from 'three/addons/libs/fflate.module.js';
import data from 'virtual:models';
import { derive, setLevels } from './lod';

/**
 * Blender'da yapılan modeller. Her `tools/blender/<modül>.py` kendi `<modül>.glb` dosyasını üretir; derlemede hepsi
 * tek pakete çevrilir (tools/models/pack.mjs: sadeleştirme, uzak ve gölge sürümleri, sıkıştırma). Modeller adıyla
 * çağrılır (adlar bütün dosyalarda tek olmalı). Doku yoktur, renk ve gölge köşe rengindedir. Paket JS'e gömülüdür:
 * ağ isteği olmadan her yerde açılır. Kurallar: docs/MODELLER.md
 */
const geos = new Map<string, THREE.BufferGeometry>();

type Head = [name: string, verts: number, step: number, x: number, y: number, z: number, near: number, mid: number, far: number, shadow: number, errMid: number, errFar: number, roof: number];

export async function loadModels(): Promise<void> {
  if (geos.size) return;
  const bin = atob(data);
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
    for (let c = 0; c < k; c++) for (let i = 0, v = 0; i < n; i++) { v += unzig(d[c * n + i]); out[i * k + c] = v; }
    return out;
  };
  const index = (n: number, first: boolean): THREE.BufferAttribute => {
    const d = planes(n);
    let next = 0, prev = 0;
    for (let i = 0; i < n; i++) {
      if (first) { const v = next - d[i]; if (d[i] === 0) next++; d[i] = v; } else { prev += unzig(d[i]); d[i] = prev; }
    }
    return new THREE.BufferAttribute(d, 1);
  };
  for (const [name, n, step, x, y, z, i0, i1, i2, is, e1, e2, roofed] of heads) {
    const roof = roofed ? raw.slice(at, at + n) : null;
    if (roof) at += n;
    const q = comps(n, 3), oct = comps(n, 2), c = comps(n, 3);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
    const o = [x, y, z];
    for (let i = 0; i < n * 3; i++) { pos[i] = o[i % 3] + q[i] * step; col[i] = c[i] / 255; }
    for (let i = 0; i < n; i++) {
      let nx = (oct[i * 2] / 1023) * 2 - 1, ny = (oct[i * 2 + 1] / 1023) * 2 - 1;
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

/** Kış: yukarı bakan yüzlere kar örter (çatı, basamak, çalı); alt ve yan yüzler kendi renginde kalır. */
export function snowOn(geo: THREE.BufferGeometry, minY = 0, amount = 0.92): THREE.BufferGeometry {
  return derive(geo, (g) => {
    const col = g.getAttribute('color'), nor = g.getAttribute('normal'), pos = g.getAttribute('position');
    for (let i = 0; i < col.count; i++) {
      if (pos.getY(i) < minY) continue;
      const k = THREE.MathUtils.smoothstep(nor.getY(i), 0.5, 0.78) * amount;
      col.setXYZ(i, col.getX(i) * (1 - k) + 0.9 * k, col.getY(i) * (1 - k) + 0.95 * k, col.getZ(i) * (1 - k) + k);
    }
  });
}

/** Açık tonlu yaprakları mevsim rengine boyar; kışın yukarı bakan yüzlere kar yağmış olur. */
export function tintLeaves(geo: THREE.BufferGeometry, color: number, snow: boolean): THREE.BufferGeometry {
  return derive(geo, (g) => {
    const c = new THREE.Color(color);
    const col = g.getAttribute('color');
    const nor = g.getAttribute('normal');
    for (let i = 0; i < col.count; i++) {
      const shade = col.getX(i);
      const k = snow ? THREE.MathUtils.smoothstep(nor.getY(i), 0.55, 0.9) * 0.9 : 0;
      const mix = (base: number, white: number) => base * 1.12 * (1 - k) + white * Math.min(1, shade * 1.15) * k;
      col.setXYZ(i, mix(shade * c.r, 0.93), mix(col.getY(i) * c.g, 0.97), mix(col.getZ(i) * c.b, 1));
    }
  });
}
