/**
 * Derleme eklentisi: `src/assets/models/*.glb` dosyalarını tek, küçük ve hazır bir pakete çevirir (`virtual:models`).
 * - Görünmeyecek kadar küçük üçgenler atılır; uzak görünüm (2 kademe) ve gölge için sade indeksler eklenir.
 *   Hepsi aynı köşeleri paylaşır: ek bellek yalnız indeks kadardır, oyun açılırken hesap yapılmaz.
 * - Köşeler sıkıştırmaya uygun sıraya dizilir, fark kodlanır ve deflate edilir (indirme küçülür).
 * GLB'yi değiştirip derlemek yeterlidir; elle çalıştırılacak bir şey yoktur. Biçimi okuyan taraf: src/render/models.ts
 */
import { readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { readGlb, ready, shadowOf, simplify } from './simplify.mjs';

/**
 * e: yakın, orta, uzak sürümün hata sınırı (birim); s: gölgeninki. Oyun uzaklığında 1 piksel yaklaşık 0,013 birimdir.
 * see: oyunun kademe seçerken saydığı görünür hata (yoksa e). Yaprak kümesinde konum hatası gürültüye karışır, göze batmaz.
 * color: renk farkının ağırlığı. İlk uyan satır geçer.
 */
const RULES = [
  // Taçtaki elma ve çiçek küçük, yuvarlak parçadır: orta uzaklıkta biçimi bozulmasın.
  [/^t_crown\d_/, { e: [0.003, 0.03, 0.07], see: [0.02, 0.036], s: 0.07 }],
  [/^t_crown|^bush/, { e: [0.006, 0.05, 0.13], see: [0.02, 0.036], s: 0.13, leafy: true }],
  [/^(p_|n_|g_|w_|cow_|chicken)/, { e: [0.002, 0.008, 0.028], s: 0.04 }],
  [/^(crop_|flower_|grass_|mushroom_|t_apples|t_blossoms|t_sapling|egg)/, { e: [0.003, 0.014, 0.05], s: 0.05 }],
  // Işıksız parlayan parçalar: renk geçişi görüntünün kendisidir, sadeleştirme onu korur.
  [/_glow$|^da_isin|^ba_(halo|heart$|trap_in|(soil|herd|craft|shore)_)/, { e: [0.003, 0.012, 0.04], s: 0.07, color: 1.4 }],
  [/^house$/, { e: [0.005, 0.016, 0.055], see: [0.016, 0.045], s: 0.08 }],
  [/./, { e: [0.005, 0.018, 0.06], see: [0.018, 0.045], s: 0.07 }],
];

/** Normal bileşeninin en büyük değeri (src/render/models.ts ile aynı olmalı). */
const NORMAL = 511;

/** Çatısı, tentesi olan modeller: altı kar tutmaz (köşe başına "üstü örtülü mü" bilgisi eklenir). */
const ROOFED = /^(house$|stall_|board$|coop_|barn|ws_|tent|bridge)/;

/** Modelin yukarıdan yükseklik haritasına göre köşenin üstünün ne kadar örtülü olduğu (0 açık, 255 kapalı). */
function roofOf(v, n) {
  const C = 0.05, top = new Map();
  const key = (i, j) => i * 4096 + j;
  for (let t = 0; t < v.idx.length; t += 3) {
    const p = [0, 1, 2].map((k) => v.pos.subarray(v.idx[t + k] * 3, v.idx[t + k] * 3 + 3));
    const ix = p.map((q) => q[0] / C + 2048), iz = p.map((q) => q[2] / C + 2048);
    const area = (ix[1] - ix[0]) * (iz[2] - iz[0]) - (ix[2] - ix[0]) * (iz[1] - iz[0]);
    if (Math.abs(area) < 1e-6) continue;
    for (let i = Math.floor(Math.min(...ix)); i <= Math.ceil(Math.max(...ix)); i++) for (let j = Math.floor(Math.min(...iz)); j <= Math.ceil(Math.max(...iz)); j++) {
      const a = ((ix[1] - i) * (iz[2] - j) - (ix[2] - i) * (iz[1] - j)) / area;
      const b = ((ix[2] - i) * (iz[0] - j) - (ix[0] - i) * (iz[2] - j)) / area;
      if (a < -0.02 || b < -0.02 || a + b > 1.02) continue;
      const y = a * p[0][1] + b * p[1][1] + (1 - a - b) * p[2][1];
      const k = key(i, j);
      if (!(top.get(k) >= y)) top.set(k, y);
    }
  }
  const out = Buffer.alloc(n);
  for (let k = 0; k < n; k++) {
    const x = Math.round(v.pos[k * 3] / C + 2048), z = Math.round(v.pos[k * 3 + 2] / C + 2048), y = v.pos[k * 3 + 1];
    let hit = 0, all = 0;
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { all++; if ((top.get(key(x + i, z + j)) ?? -9) > y + 0.22) hit++; }
    // Baca ağzı (isli, kapkara yüzey) sıcaktır: kar tutmaz.
    const soot = v.col[k * 3] * 0.3 + v.col[k * 3 + 1] * 0.6 + v.col[k * 3 + 2] * 0.1 < 0.055 && v.nor[k * 3 + 1] > 0.5 && y > 3.5;
    out[k] = soot ? 255 : Math.round((hit / all) * 15) * 17;
  }
  return out;
}

/** 16 bitte sarmalı fark: büyük modelde fark ±32767'yi aşabilir, açan taraf da 16 bitte toplar. */
const zig = (x) => { const d = ((x + 32768) & 0xffff) - 32768; return ((d << 1) ^ (d >> 31)) & 0xffff; };

/** 16 bitlik dizi → alçak ve yüksek bayt düzlemleri. */
function planes(a) {
  const n = a.length, out = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) { out[i] = a[i] & 255; out[n + i] = (a[i] >> 8) & 255; }
  return out;
}

/** Bileşen bileşen fark (her bileşen ayrı akış). */
function deltas(q, n, k) {
  const out = new Uint16Array(n * k);
  for (let c = 0; c < k; c++) for (let i = 0, prev = 0; i < n; i++) { const v = q[i * k + c]; out[c * n + i] = zig(v - prev); prev = v; }
  return planes(out);
}

function packIndex(idx, hw) {
  // hw: ilk kullanım sırasındaki dizi için "en yüksek" kodlaması; değilse öncekine göre fark.
  const out = new Uint16Array(idx.length);
  let next = 0, prev = 0;
  for (let i = 0; i < idx.length; i++) {
    if (hw) { out[i] = next - idx[i]; if (idx[i] === next) next++; } else { out[i] = zig(idx[i] - prev); prev = idx[i]; }
  }
  return planes(out);
}

function packModel(m) {
  const R = RULES.find(([re]) => re.test(m.name))[1];
  const w = R.leafy ? { normal: 0.012, color: 0.03 } : { normal: 0.016, color: R.color ?? 0.04 };
  const l0 = simplify(m, R.e[0], w).idx;
  // Köşeleri ilk kullanım sırasına diz, kullanılmayanı at.
  const map = new Int32Array(m.pos.length / 3).fill(-1);
  const order = [];
  const idx0 = Uint32Array.from(l0, (i) => { if (map[i] < 0) { map[i] = order.length; order.push(i); } return map[i]; });
  const n = order.length;
  if (n > 65535) throw new Error(`${m.name}: ${n} köşe (en çok 65535)`);
  const pick = (a) => { const o = new Float32Array(n * 3); order.forEach((s, i) => o.set(a.subarray(s * 3, s * 3 + 3), i * 3)); return o; };
  const v = { pos: pick(m.pos), nor: pick(m.nor), col: pick(m.col), idx: idx0 };
  const far = R.leafy ? { normal: 0, color: 0.02, prune: true } : { normal: 0.012, color: R.color ?? 0.05, prune: true };
  const idx1 = simplify(v, R.e[1], R.leafy ? { normal: 0.004, color: 0.02, prune: true } : { ...w, prune: true }).idx;
  let idx2 = simplify({ ...v, idx: idx1 }, R.e[2], far).idx;
  if (!idx2.length) idx2 = idx1;
  const idxS = shadowOf(v, R.s);

  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < v.pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], v.pos[i]); hi[i % 3] = Math.max(hi[i % 3], v.pos[i]); }
  // Konum adımı: küçük parçada ince, binada kabaca bir milimetre (ekranda pikselin onda biri).
  const size = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
  const step = Math.max(Math.min(0.0012, Math.max(0.0004, size / 6000)), size / 65000);
  const qp = Int32Array.from(v.pos, (x, i) => Math.round((x - lo[i % 3]) / step));
  const qn = new Int32Array(n * 2);
  for (let i = 0; i < n; i++) {
    let [x, y, z] = v.nor.subarray(i * 3, i * 3 + 3);
    const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= s; y /= s; z /= s;
    if (z < 0) { const ox = x; x = (1 - Math.abs(y)) * (ox < 0 ? -1 : 1); y = (1 - Math.abs(ox)) * (y < 0 ? -1 : 1); }
    qn[i * 2] = Math.round((x * 0.5 + 0.5) * NORMAL); qn[i * 2 + 1] = Math.round((y * 0.5 + 0.5) * NORMAL);
  }
  // Renk doğrusal ışıktadır: karekökü saklanır, yoksa koyu tonlara birkaç basamak düşer ve geçişler lekelenir.
  const qc = Int32Array.from(v.col, (x) => Math.round(Math.sqrt(Math.max(0, x)) * 255));
  const roof = ROOFED.test(m.name) ? [roofOf(v, n)] : [];
  return {
    head: [m.name, n, step, ...lo, idx0.length, idx1.length, idx2.length, idxS.length, ...(R.see ?? R.e.slice(1)), roof.length],
    data: Buffer.concat([...roof, deltas(qp, n, 3), deltas(qn, n, 2), deltas(qc, n, 3), packIndex(idx0, true), packIndex(idx1), packIndex(idx2), packIndex(idxS)]),
    tris: [m.idx.length, idx0.length, idx1.length, idx2.length, idxS.length].map((x) => x / 3),
  };
}

export async function packModels(dir) {
  await ready;
  const files = readdirSync(dir).filter((f) => f.endsWith('.glb')).sort();
  const models = files.flatMap((f) => readGlb(join(dir, f))).map(packModel);
  const names = new Set();
  for (const m of models) { if (names.has(m.head[0])) throw new Error(`model adı iki kez kullanılmış: ${m.head[0]}`); names.add(m.head[0]); }
  const head = Buffer.from(JSON.stringify(models.map((m) => m.head)));
  const len = Buffer.alloc(4); len.writeUInt32LE(head.length);
  const raw = Buffer.concat([len, head, ...models.map((m) => m.data)]);
  return { raw, zip: deflateRawSync(raw, { level: 9 }), models };
}

/** Vite eklentisi. */
export function modelPack(dir) {
  const id = '\0virtual:models';
  let cache = null, stamp = '';
  return {
    name: 'ciftlik-modeller',
    resolveId: (s) => (s === 'virtual:models' ? id : null),
    async load(s) {
      if (s !== id) return null;
      const files = readdirSync(dir).filter((f) => f.endsWith('.glb')).map((f) => resolve(dir, f)); // izleme tam yol ister (npm run dev)
      for (const f of files) this.addWatchFile(f);
      const now = files.map((f) => f + statSync(f).mtimeMs).join();
      if (now !== stamp) { cache = await packModels(dir); stamp = now; }
      return `export default ${JSON.stringify(cache.zip.toString('base64'))};`;
    },
  };
}

// node tools/models/pack.mjs → üçgen tablosu (hangi model kaç üçgene iniyor)
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const { raw, zip, models } = await packModels('src/assets/models');
  console.log('model'.padEnd(20), 'blender', 'yakın', 'orta', 'uzak', 'gölge');
  for (const m of models) console.log(m.head[0].padEnd(20), m.tris.map((t) => String(t).padStart(6)).join(' '));
  const sum = models.reduce((a, m) => a.map((x, i) => x + m.tris[i]), [0, 0, 0, 0, 0]);
  console.log('toplam'.padEnd(20), sum.map((t) => String(t).padStart(6)).join(' '), `ham ${raw.length >> 10} KB, paket ${zip.length >> 10} KB`);
}
