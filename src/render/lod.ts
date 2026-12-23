import * as THREE from 'three';

/**
 * Ayrıntı kademeleri: aynı modelin yakın, orta, uzak ve gölge sürümü. Hepsi aynı köşeleri paylaşır, yalnız indeksleri
 * farklıdır. Hangi sürümün çizileceğine çizim anında karar verilir; oyun kodu `mesh.geometry` ile uğraşmaz.
 * Kademeler derlemede hazırlanır (tools/models/pack.mjs).
 */
export interface Levels {
  /** Orta ve uzak sürüm. */
  far: [THREE.BufferGeometry, THREE.BufferGeometry];
  /** Bu sürümlerin görünür hatası (birim). */
  err: [number, number];
  /** Yalnız siluet. */
  shadow: THREE.BufferGeometry;
}

const table = new WeakMap<THREE.BufferGeometry, Levels>();
export const levelsOf = (g: THREE.BufferGeometry): Levels | undefined => table.get(g);

/** Aynı özellikleri paylaşan, indeksi farklı geometri. */
function sibling(g: THREE.BufferGeometry, index: THREE.BufferAttribute): THREE.BufferGeometry {
  const o = new THREE.BufferGeometry();
  for (const k in g.attributes) o.setAttribute(k, g.attributes[k]);
  o.setIndex(index);
  o.boundingSphere = g.boundingSphere;
  o.boundingBox = g.boundingBox;
  return o;
}

export function setLevels(g: THREE.BufferGeometry, far: [THREE.BufferAttribute, THREE.BufferAttribute], shadow: THREE.BufferAttribute, err: [number, number]): void {
  if (!g.boundingSphere) g.computeBoundingSphere();
  table.set(g, { far: [sibling(g, far[0]), sibling(g, far[1])], shadow: sibling(g, shadow), err });
}

/** Geometrinin değiştirilmiş kopyası; kademeler korunur. `fn` köşe sayısını ve sırasını değiştirmemeli. */
export function derive(src: THREE.BufferGeometry, fn: (g: THREE.BufferGeometry) => void): THREE.BufferGeometry {
  const g = src.clone();
  fn(g);
  g.computeBoundingSphere();
  const lv = table.get(src);
  if (lv) setLevels(g, [lv.far[0].index!, lv.far[1].index!], lv.shadow.index!, lv.err);
  return g;
}

/** Taşınmış / döndürülmüş kopya. */
export const placed = (g: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0, s = 1): THREE.BufferGeometry =>
  derive(g, (c) => c.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, s, s))));

const seq = (n: number): THREE.BufferAttribute => {
  const a = n > 65535 ? new Uint32Array(n) : new Uint16Array(n);
  for (let i = 0; i < n; i++) a[i] = i;
  return new THREE.BufferAttribute(a, 1);
};

/**
 * Parçaları tek geometride birleştirir; her kademe kendi kademesiyle birleşir. Kademesiz (koddan üretilen) parça
 * bütün kademelerde olduğu gibi kalır.
 */
export function mergeLevels(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const names = [...new Set(parts.flatMap((p) => Object.keys(p.attributes)))];
  const total = parts.reduce((a, p) => a + p.getAttribute('position').count, 0);
  const g = new THREE.BufferGeometry();
  for (const k of names) {
    const size = parts.find((p) => p.attributes[k])!.attributes[k].itemSize;
    const arr = new Float32Array(total * size);
    let at = 0;
    for (const p of parts) {
      const a = p.attributes[k];
      if (a) arr.set(a.array as Float32Array, at);
      at += p.getAttribute('position').count * size;
    }
    g.setAttribute(k, new THREE.BufferAttribute(arr, size));
  }
  const own = parts.map((p) => p.index ?? seq(p.getAttribute('position').count));
  const join = (idx: THREE.BufferAttribute[]) => {
    const n = idx.reduce((a, i) => a + i.count, 0);
    const out = total > 65535 ? new Uint32Array(n) : new Uint16Array(n);
    let at = 0, base = 0;
    idx.forEach((ix, i) => {
      for (let k = 0; k < ix.count; k++) out[at++] = ix.getX(k) + base;
      base += parts[i].getAttribute('position').count;
    });
    return new THREE.BufferAttribute(out, 1);
  };
  g.setIndex(join(own));
  g.computeBoundingSphere();
  const lv = parts.map((p) => table.get(p));
  if (lv.some(Boolean)) {
    const pick = (f: (l: Levels) => THREE.BufferGeometry) => join(lv.map((l, i) => (l ? f(l).index! : own[i])));
    const err = [0, 1].map((k) => Math.max(...lv.map((l) => l?.err[k] ?? 0))) as [number, number];
    setLevels(g, [pick((l) => l.far[0]), pick((l) => l.far[1])], pick((l) => l.shadow), err);
  }
  return g;
}

/**
 * Koddan üretilen (kademesiz) yoğun geometriye gölge vekili: köşeler `cell` boyutlu ızgarada birleştirilir.
 * Gölge haritasının çözünürlüğünde fark görünmez.
 */
export function clusterShadow(g: THREE.BufferGeometry, cell = 0.12): THREE.BufferGeometry {
  if (table.has(g)) return g;
  const pos = g.getAttribute('position');
  const cells = new Map<string, number>();
  const first: number[] = [];
  const of = new Uint32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const k = `${Math.round(pos.getX(i) / cell)},${Math.round(pos.getY(i) / cell)},${Math.round(pos.getZ(i) / cell)}`;
    let c = cells.get(k);
    if (c === undefined) { c = first.length; cells.set(k, c); first.push(i); }
    of[i] = c;
  }
  const n = g.index ? g.index.count : pos.count;
  const at = (i: number) => (g.index ? g.index.getX(i) : i);
  const seen = new Set<string>();
  const out: number[] = [];
  for (let i = 0; i < n; i += 3) {
    const a = of[at(i)], b = of[at(i + 1)], c = of[at(i + 2)];
    if (a === b || b === c || a === c) continue;
    const key = [a, b, c].sort((x, y) => x - y).join();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(first[a], first[b], first[c]);
  }
  const own = g.index ?? seq(pos.count);
  const idx = new THREE.BufferAttribute(pos.count > 65535 ? Uint32Array.from(out) : Uint16Array.from(out), 1);
  setLevels(g, [own, own], idx, [Infinity, Infinity]);
  return g;
}

/** O anki çizim: sahne kurulurken `stage.ts` doldurur. Kapalıyken (portre gibi ek çizimler) hep en ayrıntılı sürüm kullanılır. */
export const pass = {
  on: false,
  shadow: false,
  frame: 0,
  eye: new THREE.Vector3(),
  /** Bir birim uzaklıkta izin verilen hata: ekranda yaklaşık bir piksel. */
  tol: 0.001,
};

/** Uzaklığa göre kademe (0 yakın, 1 orta, 2 uzak); sınırda gidip gelmesin diye küçük pay bırakır. */
export function levelAt(err: [number, number], distance: number, scale = 1, prev = 0): 0 | 1 | 2 {
  const e = (pass.tol * distance) / scale;
  if (err[1] <= e * (prev === 2 ? 1.06 : 0.94)) return 2;
  return err[0] <= e * (prev >= 1 ? 1.06 : 0.94) ? 1 : 0;
}

/**
 * Mesh'in geometrisini kendi kendine kademe seçen bir özelliğe çevirir: ana geçişte uzaklığa göre, gölge geçişinde siluet.
 * Kademesiz geometri verilirse hiçbir şey değişmez; sonradan `mesh.geometry = ...` atanabilir.
 */
export function autoLevel<T extends THREE.Mesh>(mesh: T): T {
  if (mesh.userData.autoLevel) return mesh;
  mesh.userData.autoLevel = true;
  let base = mesh.geometry;
  let lv = table.get(base);
  let level = 0, seen = -1;
  Object.defineProperty(mesh, 'geometry', {
    configurable: true,
    enumerable: true,
    get() {
      if (!pass.on || !lv) return base;
      if (pass.shadow) return lv.shadow;
      if (seen !== pass.frame) {
        seen = pass.frame;
        const m = mesh.matrixWorld.elements;
        const c = base.boundingSphere!.center;
        // Merkez yerine modelin kameraya en yakın yanı: büyük binada yakındaki duvar sade kalmasın.
        const s = Math.hypot(m[0], m[1], m[2]) || 1;
        const d = Math.hypot(m[12] + c.x * s - pass.eye.x, m[13] + c.y * s - pass.eye.y, m[14] + c.z * s - pass.eye.z) - base.boundingSphere!.radius * s * 0.35;
        level = levelAt(lv.err, Math.max(1, d), s, level);
      }
      return level ? lv.far[level - 1] : base;
    },
    set(g: THREE.BufferGeometry) { base = g; lv = table.get(g); seen = -1; },
  });
  return mesh;
}
