/**
 * Model sadeleştirme (derleme anında çalışır, oyuna girmez).
 * Blender modelleri ayrıntılıdır; oyunda kamera 14–17 birim uzaktadır. Gözle ayırt edilemeyen üçgenler burada atılır ve
 * uzak görünüm ile gölge için sade sürümler çıkarılır. Tasarımcının ayrı `_lo` model yapması gerekmez.
 */
import { readFileSync } from 'node:fs';
import { MeshoptSimplifier as S } from 'three/addons/libs/meshopt_simplifier.module.js';

/** GLB'deki adlandırılmış geometriler: düz Float32 konum/normal/renk + indeks, düğüm dönüşümü uygulanmış. */
export function readGlb(file) {
  const b = readFileSync(file);
  const jl = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + jl).toString('utf8'));
  const bin = b.subarray(20 + jl + 8);
  const TYPES = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5122: [Int16Array, 32767], 5123: [Uint16Array, 65535], 5125: [Uint32Array, 1], 5126: [Float32Array, 1] };
  const COMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const read = (ai, take) => {
    const a = j.accessors[ai], v = j.bufferViews[a.bufferView];
    const [T, div] = TYPES[a.componentType];
    const n = COMP[a.type], size = T.BYTES_PER_ELEMENT;
    const stride = v.byteStride ?? n * size;
    const start = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const dv = new DataView(bin.buffer, bin.byteOffset);
    const get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
    const out = new Float64Array(a.count * take);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < take; k++) {
      const x = dv[get](start + i * stride + k * size, true);
      out[i * take + k] = a.normalized ? Math.max(-1, x / div) : x;
    }
    return out;
  };
  const out = [];
  const walk = (ni, parent) => {
    const nd = j.nodes[ni];
    if (nd.matrix || nd.rotation) throw new Error(`${file}: ${nd.name} dönüşü geometriye işlenmemiş`);
    const s = nd.scale ?? [1, 1, 1], t = nd.translation ?? [0, 0, 0];
    const m = { s: parent.s.map((q, i) => q * s[i]), t: parent.t.map((q, i) => q + parent.s[i] * t[i]) };
    if (nd.mesh !== undefined) {
      const mesh = j.meshes[nd.mesh];
      if (mesh.primitives.length !== 1) throw new Error(`${file}: ${mesh.name} birden çok materyal içeriyor`);
      const p = mesh.primitives[0];
      const pos = Float32Array.from(read(p.attributes.POSITION, 3), (x, i) => x * m.s[i % 3] + m.t[i % 3]);
      const nor = Float32Array.from(read(p.attributes.NORMAL, 3));
      for (let i = 0; i < nor.length; i += 3) {
        const x = nor[i] / m.s[0], y = nor[i + 1] / m.s[1], z = nor[i + 2] / m.s[2], l = Math.hypot(x, y, z) || 1;
        nor[i] = x / l; nor[i + 1] = y / l; nor[i + 2] = z / l;
      }
      const col = Float32Array.from(read(p.attributes.COLOR_0, 3));
      out.push({ name: nd.name ?? mesh.name, pos, nor, col, idx: Uint32Array.from(read(p.indices, 1)) });
    }
    for (const c of nd.children ?? []) walk(c, m);
  };
  for (const n of j.scenes[j.scene ?? 0].nodes) walk(n, { s: [1, 1, 1], t: [0, 0, 0] });
  return out;
}

/** Görünür hata sınırıyla (birim) sadeleştirme; normal ve renk de korunur. */
export function simplify(m, error, { normal = 0.02, color = 0.05, prune = false, target = 0 } = {}) {
  const n = m.pos.length / 3;
  const attr = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { attr[i * 6 + k] = m.nor[i * 3 + k]; attr[i * 6 + 3 + k] = Math.sqrt(m.col[i * 3 + k]); }
  const ext = S.getScale(m.pos, 3) || 1;
  const w = [normal / ext, normal / ext, normal / ext, color / ext, color / ext, color / ext];
  const [idx, err] = S.simplifyWithAttributes(m.idx, m.pos, 3, attr, 6, w, null, target * 3, error, prune ? ['ErrorAbsolute', 'Prune'] : ['ErrorAbsolute']);
  return { idx, err };
}

/** Yalnız siluet: gölge için. */
export function shadowOf(m, error) {
  const [idx] = S.simplify(m.idx, m.pos, 3, 0, error, ['ErrorAbsolute', 'Prune', 'Permissive']);
  return idx;
}
export const ready = S.ready;
