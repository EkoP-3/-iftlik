import * as THREE from 'three';
import { BEACH_OUT, buildBeach, buildWater } from './water';
import { bendNear } from './ambient';
import { setSurf, tagWood } from '../render/surfaces';
import { seasonLook } from './season';
import { G, merge, part, seeded, vcMesh } from '../render/build';
import { outdoorContact } from '../render/contact';
import { Flock } from '../render/flock';
import { groundToon } from '../render/ground';
import { derive, placed } from '../render/lod';
import { hasModel, modelGeo } from '../render/models';
import { addOccluder, peekable } from '../render/peek';
import { toon, worldToon } from '../render/toon';
import { bushGeometry, decorTree } from './trees';
import { buildSnowDetails } from './snow';
import {
  BARN_POS, BOARD_POS, COOP_POS, HOUSE_POS, isReserved, ISLAND_RADIUS, MARKET_FRONT, MARKET_POS, pathStones, PLOT_POSITIONS,
  FARM_PLOT_COUNT, SHOP_FRONT, SHOP_POS, TREE_SPOTS, VALLEY_CENTER, VALLEY_RADIUS, WALK_RADIUS,
} from './layout';

export interface Obstacle { x: number; z: number; r: number }
export { ISLAND_RADIUS, WALK_RADIUS, MARKET_POS, SHOP_POS, MARKET_FRONT, SHOP_FRONT };

const vc = () => worldToon();
const winter = () => seasonLook().id === 'winter';

function signTexture(text: string, bg: string, fg: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 160;
  const g = c.getContext('2d')!;
  g.fillStyle = bg;
  g.beginPath();
  g.roundRect(8, 8, 496, 144, 48);
  g.fill();
  g.lineWidth = 10;
  g.strokeStyle = 'rgba(255,255,255,0.85)';
  g.stroke();
  g.fillStyle = fg;
  g.font = '700 92px Fredoka, system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 256, 86, 456); // uzun yazı tabelaya sığsın diye daralır
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function sign(text: string, bg: string, fg = '#ffffff'): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 0.69),
    peekable(new THREE.MeshBasicMaterial({ map: signTexture(text, bg, fg), transparent: true })),
  );
  return m;
}

/** Çizgili tenteli tezgâh (pazar ve dükkân aynı kalıptan, farklı renkte). */
function stall(stripeA: number, stripeB: number, goods: number[]): THREE.BufferGeometry {
  const wood = 0xd39a62, woodDark = 0xa8703f;
  const parts: THREE.BufferGeometry[] = [
    part(G.rboxSoft, wood, [0, 0.5, 0], [0, 0, 0], [3, 1, 1.2]),
    part(G.rboxSoft, 0xe8b47a, [0, 1.04, 0.05], [0, 0, 0], [3.2, 0.14, 1.4]),
    part(G.rbox, woodDark, [0, 0.45, 0.62], [0, 0, 0], [2.6, 0.1, 0.05]),
  ];
  for (const x of [-1.45, 1.45]) {
    for (const z of [-0.5, 0.5]) parts.push(part(G.cylinderLow, woodDark, [x, 1.45, z], [0, 0, 0], [0.08, 2.9, 0.08]));
  }
  // Tente: yuvarlak kenarlı şeritler
  const n = 7;
  for (let i = 0; i < n; i++) {
    const x = -1.6 + (i + 0.5) * (3.2 / n);
    parts.push(part(G.rboxSoft, i % 2 ? stripeA : stripeB, [x, 2.95, 0.15], [-0.35, 0, 0], [3.2 / n + 0.02, 0.12, 1.9]));
    parts.push(part(G.sphere, i % 2 ? stripeA : stripeB, [x, 2.62, 1.05], [0, 0, 0], [3.2 / n / 2, 0.2, 0.12]));
  }
  // Tezgâh üstü ürün kasaları
  goods.forEach((color, i) => {
    const x = -1 + i * 1;
    parts.push(part(G.rbox, 0xc68a52, [x, 1.25, 0], [0, 0, 0], [0.8, 0.3, 0.7]));
    for (let k = 0; k < 5; k++) {
      parts.push(part(G.sphereLow, color, [x + (k % 3 - 1) * 0.2, 1.45 + (k > 2 ? 0.1 : 0), (k > 2 ? 0 : -0.15) + (k % 2) * 0.15], [0, 0, 0], 0.14));
    }
  });
  return merge(parts);
}

/** Mandıra: kırmızı ahır, üçgen alınlık, iki kanatlı kapı, saman penceresi. Kapı +z (güney) yönünde. */
const PRISM = new THREE.CylinderGeometry(1, 1, 1, 3);
function barn(): THREE.BufferGeometry {
  const RED = 0xe8594f, RED_DARK = 0xb8433c, CREAM = 0xfff1d6, HAY = 0xf6d36b;
  const p: THREE.BufferGeometry[] = [
    // Duvarlar ve alınlık (üçgen prizma)
    part(G.rboxSoft, RED, [0, 1.3, 0], [0, 0, 0], [4, 2.6, 4.4]),
    part(PRISM, RED, [0, 3.25, 0], [-Math.PI / 2, 0, 0], [2.3, 4.36, 1.3]),
    // Çatı: iki eğimli kiremit levha + mahya
    part(G.rboxSoft, RED_DARK, [-1.12, 3.62, 0], [0, 0, 0.82], [3.25, 0.26, 4.9]),
    part(G.rboxSoft, RED_DARK, [1.12, 3.62, 0], [0, 0, -0.82], [3.25, 0.26, 4.9]),
    part(G.cylinder, CREAM, [0, 4.72, 0], [Math.PI / 2, 0, 0], [0.16, 4.95, 0.16]),
    // Köşe pervazları ve alt kuşak
    part(G.rbox, CREAM, [-1.78, 1.28, 2.2], [0, 0, 0], [0.16, 2.3, 0.1]),
    part(G.rbox, CREAM, [1.78, 1.28, 2.2], [0, 0, 0], [0.16, 2.3, 0.1]),
    part(G.rbox, CREAM, [0, 2.5, 2.2], [0, 0, 0], [3.7, 0.13, 0.1]),
    // İki kanatlı kapı ve çaprazlar
    part(G.rboxSoft, CREAM, [0, 1.05, 2.21], [0, 0, 0], [1.9, 2.1, 0.1]),
    part(G.rbox, RED, [-0.47, 1.05, 2.27], [0, 0, Math.PI / 4.6], [0.13, 2.3, 0.05]),
    part(G.rbox, RED, [-0.47, 1.05, 2.27], [0, 0, -Math.PI / 4.6], [0.13, 2.3, 0.05]),
    part(G.rbox, RED, [0.47, 1.05, 2.27], [0, 0, Math.PI / 4.6], [0.13, 2.3, 0.05]),
    part(G.rbox, RED, [0.47, 1.05, 2.27], [0, 0, -Math.PI / 4.6], [0.13, 2.3, 0.05]),
    part(G.rbox, RED_DARK, [0, 1.05, 2.28], [0, 0, 0], [0.06, 2.1, 0.05]),
    // Saman penceresi (alınlıkta) ve dışarı taşan saman
    part(G.rboxSoft, CREAM, [0, 3.55, 2.2], [0, 0, 0], [0.95, 0.8, 0.12]),
    part(G.rbox, 0x7a3a30, [0, 3.55, 2.25], [0, 0, 0], [0.7, 0.56, 0.04]),
    part(G.sphereLow, HAY, [0, 3.32, 2.3], [0, 0, 0], [0.32, 0.12, 0.12]),
  ];
  for (let i = 0; i < 5; i++) p.push(part(G.rbox, HAY, [-0.2 + i * 0.1, 3.3, 2.34], [0.6, 0, -0.5 + i * 0.25], [0.025, 0.25, 0.025]));
  // Yan duvarlarda tahta çizgileri
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) p.push(part(G.rbox, RED_DARK, [s * 2.01, 1.3, -1.6 + i * 1.07], [0, 0, 0], [0.03, 2.3, 0.05]));
  return merge(p);
}

function cloud(r: () => number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const n = 3 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) parts.push(part(G.sphereLow, 0xffffff, [i * 0.9 - n * 0.45, r() * 0.4, r() * 0.6], [0, 0, 0], 0.8 + r() * 0.6));
  return merge(parts);
}

export interface Environment {
  group: THREE.Group;
  obstacles: Obstacle[];
  /** Kuşların konacağı çit direği başları. */
  perches: THREE.Vector3[];
  update(time: number, dt: number): void;
}

/** Ada tepesi: kenarı yuvarlak çimen (kışın kar) yüzeyi. */
export function islandTop(R: number, seg: number, color: number, valley = false): THREE.Mesh {
  const prof: THREE.Vector2[] = [new THREE.Vector2(0, 0)];
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * (Math.PI / 2);
    prof.push(new THREE.Vector2(R - 1.2 + Math.sin(a) * 1.2, -1.2 + Math.cos(a) * 1.2));
  }
  const m = new THREE.Mesh(new THREE.LatheGeometry(prof.reverse(), seg), groundToon(color, winter(), valley ? 1 : 0));
  m.receiveShadow = true;
  return m;
}

/** Patika taşları: tek geometri. Model varsa dört ayrı taş, yoksa düz yuvarlaklar. */
export function pathMesh(points: [number, number][], r: () => number): THREE.Mesh {
  const parts = points.map(([x, z]) => (hasModel('path_stone_0')
    ? derive(modelGeo(`path_stone_${Math.floor(r() * 4)}`), (g) => g.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, r() * 6.28),
      new THREE.Vector3(0.92 + r() * 0.2, 1, 0.9 + r() * 0.18))))
    : part(G.cylinder, 0xf3e2b8, [x, 0.02, z], [0, r() * 3, 0], [0.55 + r() * 0.15, 0.05, 0.45 + r() * 0.15])));
  const g = merge(parts);
  if (g.getAttribute('surf')) setSurf(g, 'stone');
  const m = vcMesh(g, worldToon({ rim: 0.1, snow: 0.55 }));
  m.castShadow = false;
  return m;
}

/** Alçak tahta çit: köşe noktaları arasında direk ve kirişler, tek geometri. post: direk aralığı. */
export function fenceGeometry(lines: [x0: number, z0: number, x1: number, z1: number, posts: number][], white = false): THREE.BufferGeometry {
  const k = white ? 'fence_white_' : 'fence_';
  const model = hasModel(`${k}post`) && hasModel(`${k}rail`);
  const parts: THREE.BufferGeometry[] = [];
  const done = new Set<string>();
  const r = seeded(31);
  for (const [x0, z0, x1, z1, n] of lines) {
    const len = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0);
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n;
      const key = `${x.toFixed(2)},${z.toFixed(2)}`;
      if (!done.has(key)) {
        done.add(key);
        if (model) parts.push(placed(modelGeo(`${k}post`), x, 0, z, r() * 6.28, 0.95 + r() * 0.1));
        else parts.push(part(G.cylinderLow, 0xd9a066, [x, 0.35, z], [0, 0, 0], [0.09, 0.7, 0.09]), part(G.sphereLow, 0xe8b47a, [x, 0.72, z], [0, 0, 0], 0.11));
      }
      // Kiriş modeli 1 birim ve +x yönünde: her aralığa gerilir.
      if (model && i < n) {
        parts.push(derive(modelGeo(`${k}rail`), (g) => g.applyMatrix4(new THREE.Matrix4().compose(
          new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, ry), new THREE.Vector3(len / n, 1, 1)))));
      }
    }
    if (!model) parts.push(part(G.rbox, 0xe8b47a, [(x0 + x1) / 2, 0.48, (z0 + z1) / 2], [0, ry, 0], [len, 0.1, 0.08]));
  }
  const g = merge(parts);
  return g.getAttribute('surf') ? tagWood(g) : g;
}

/**
 * Çiçekler: her biçim tek çizim, rengi kopya başına. Modelin yalnız beyaz yaprakları boyanır, sap ve göbek kendi renginde kalır.
 */
const flowerSpots: THREE.Vector3[] = [];

/** Dikilen bütün çiçeklerin yerleri (kelebek ve uğur böceği konar). Çizilmez: yalnız konumları okunur. */
export function flowerField(): THREE.InstancedMesh | null {
  if (!flowerSpots.length) return null;
  const m = new THREE.InstancedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial(), flowerSpots.length);
  m.name = 'flowers';
  const t = new THREE.Matrix4();
  flowerSpots.forEach((p, i) => m.setMatrixAt(i, t.makeTranslation(p)));
  return m;
}

export function flowerFlocks(group: THREE.Object3D): (x: number, z: number, color: number, r: () => number) => void {
  const n = hasModel('flower_0') ? 4 : 1;
  const mat = bendNear(worldToon({ rim: 0, tintWhite: true, sway: 0.25 }), 0.3, 0.7, 0.25);
  const fallback = () => {
    const p: THREE.BufferGeometry[] = [part(G.cylinderLow, 0x5fae45, [0, 0.08, 0], [0, 0, 0], [0.014, 0.17, 0.014]), part(G.sphereLow, 0xffd23f, [0, 0.2, 0], [0, 0, 0], [0.045, 0.03, 0.045])];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      p.push(part(PETAL, 0xffffff, [Math.cos(a) * 0.075, 0.185, Math.sin(a) * 0.075], [0, -a, 0.25], [0.062, 0.02, 0.045]));
    }
    return merge(p);
  };
  const flocks = Array.from({ length: n }, (_, i) => new Flock(hasModel('flower_0') ? modelGeo(`flower_${i}`) : fallback(), mat, { cast: false, far: 32, lowShare: 0.6 }));
  for (const f of flocks) group.add(f.group);
  return (x, z, color, r) => {
    flowerSpots.push(new THREE.Vector3(x, 0, z));
    flocks[Math.floor(r() * n)].at(x, 0, z, r() * 6.28, 0.85 + r() * 0.5, color);
  };
}
const PETAL = new THREE.IcosahedronGeometry(1, 0);

/** Çimen öbeği: ince, kıvrık yapraklar. */
function tuftGeometry(r: () => number): THREE.BufferGeometry {
  if (hasModel('grass_tuft')) return modelGeo('grass_tuft');
  const blade = new THREE.ConeGeometry(1, 1, 3, 1, true);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + r() * 0.6;
    const h = 0.22 + r() * 0.16;
    const lean = 0.18 + r() * 0.22;
    const ox = Math.cos(a) * 0.06, oz = Math.sin(a) * 0.06;
    parts.push(part(blade, i % 2 ? 0xffffff : 0xe8f2d8, [ox + Math.cos(a) * lean * h * 0.5, h / 2, oz + Math.sin(a) * lean * h * 0.5], [Math.sin(a) * lean, 0, -Math.cos(a) * lean], [0.035, h, 0.035]));
  }
  return merge(parts);
}

/** Rüzgârda salınan çimen öbekleri. Kışın karın altından az sayıda, solgun çıkar. */
export function grassTufts(grass: number, count: number, place: () => [number, number] | null, r: () => number): THREE.Group {
  const f = new Flock(tuftGeometry(r), bendNear(toon(0xffffff, { vertexColors: true, rim: 0, sway: 0.9 }), 0.5, 0.75, 0.3), { cast: false, far: 30, lowShare: 0.45 });
  f.group.name = 'tufts';
  const snowy = winter();
  const base = new THREE.Color(snowy ? 0xc3cf9e : grass);
  const c = new THREE.Color();
  for (let i = 0; i < (snowy ? count * 0.2 : count); i++) {
    const p = place();
    if (!p) continue;
    const s = 0.8 + r() * 0.6;
    f.at(p[0], 0, p[1], r() * 6, new THREE.Vector3(s, s * (0.8 + r() * 0.45), s), c.copy(base).multiplyScalar(0.8 + r() * 0.2));
  }
  return f.group;
}

/** Ağaç diplerine dökülenler: sonbaharda yapraklar, ilkbaharda taç yaprakları. Yere yatık, tek çizim. */
export function fallenLeaves(group: THREE.Object3D, trees: [number, number][], r: () => number): void {
  const s = seasonLook();
  if (s.id !== 'autumn' && s.id !== 'spring') return;
  const petal = s.id === 'spring';
  // Badem biçimli, ortası hafif kalkık tek yaprak (4 üçgen).
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -1, 0.5, 0.22, 0, 0, 0.1, 0, -0.5, 0.22, 0, 0, 0, 1], 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 0.82, 0.82, 0.82, 1, 1, 1, 1, 1, 1], 3));
  g.setIndex([0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 3, 4]);
  g.computeVertexNormals();
  const f = new Flock(g, toon(0xffffff, { vertexColors: true, rim: 0 }), { cast: false, far: 26, lowShare: 0.4 });
  const colors = petal ? [0xffc4dc, 0xffd9e8, 0xffffff] : [...s.leaves, 0xd9803a];
  const size = petal ? 0.075 : 0.125;
  for (const [x, z] of trees) for (let i = 0; i < (petal ? 10 : 15); i++) {
    const a = r() * Math.PI * 2, d = 0.5 + Math.sqrt(r()) * 2.1;
    f.at(x + Math.cos(a) * d, 0.02, z + Math.sin(a) * d, r() * 6.28, size * (0.7 + r() * 0.6), colors[Math.floor(r() * colors.length)]);
  }
  group.add(f.group);
}

/** Taş ve mantarlar (Blender modelleri varsa): taşlar boş çimene, mantarlar ağaç diplerine. */
export function scatterExtras(group: THREE.Object3D, count: number, trees: [number, number][], place: (pad: number) => [number, number] | null, r: () => number): void {
  const flock = new Map<string, Flock>();
  const put = (name: string, x: number, z: number, s: number) => {
    let f = flock.get(name);
    if (!f) {
      f = new Flock(modelGeo(name), worldToon(), { far: 36, cast: name.startsWith('rock') });
      flock.set(name, f);
      group.add(f.group);
    }
    f.at(x, 0, z, r() * 6, s);
  };
  if (hasModel('rock_0')) {
    for (let i = 0; i < count; i++) {
      const p = place(0.7), s = 0.75 + r() * 0.5;
      if (!p) continue;
      put(`rock_${i % 3}`, p[0], p[1], s);
      outdoorContact().add(p[0], p[1], 0.62 * s, 0.55 * s, 0, 0.6);
    }
  }
  if (hasModel('mushroom_0') && !winter()) {
    for (let i = 0; i < count && trees.length; i++) {
      const t = trees[Math.floor(r() * trees.length)], a = r() * Math.PI * 2, d = 0.95 + r() * 0.5;
      const x = t[0] + Math.cos(a) * d, z = t[1] + Math.sin(a) * d, s = 0.55 + r() * 0.35;
      put(`mushroom_${i % 2}`, x, z, s);
      outdoorContact().add(x, z, 0.3 * s, 0.28 * s, 0, 0.5);
    }
  }
}

/** Bulut sürüsü: denizin üstünde alçakta süzülür. */
function buildClouds(group: THREE.Object3D, r: () => number): THREE.Object3D[] {
  const kinds = hasModel('cloud_0') ? [modelGeo('cloud_0'), modelGeo('cloud_1')] : [cloud(r), cloud(r)];
  const flocks = kinds.map((g) => new Flock(g, toon(0xffffff, { vertexColors: true, rim: 0.5 }), { cast: false, receive: false }));
  for (const f of flocks) group.add(f.group);
  return Array.from({ length: 6 }, (_, i) => {
    const o = new THREE.Object3D();
    // Kameranın önünden geçmesin: bulutlar yalnız denizin üstünde (vadinin kuzeyi ve adanın güneyi) alçakta süzülür.
    o.position.set(-40 + r() * 80, 2.5 + r() * 2, i % 2 ? -54 - r() * 6 : 34 + r() * 4);
    o.scale.setScalar(1.2 + r());
    o.rotation.y = r() * 0.8 - 0.4;
    group.add(o);
    flocks[i % 2].follow(o);
    return o;
  });
}

export function buildEnvironment(): Environment {
  const group = new THREE.Group();
  group.name = 'ada';
  const obstacles: Obstacle[] = [];
  const r = seeded(1234);
  const snowy = winter();

  // Ada: yuvarlak kenarlı çimen tepesi + toprak gövde (torna profili).
  const R = ISLAND_RADIUS;
  const grass = islandTop(R, 64, seasonLook().grass);
  const dirtProfile = [
    new THREE.Vector2(R - 0.05, -1.0), new THREE.Vector2(R - 0.4, -2.6),
    new THREE.Vector2(R - 2.5, -4.2), new THREE.Vector2(R - 7, -5.4), new THREE.Vector2(0, -6),
  ];
  const dirt = new THREE.Mesh(new THREE.LatheGeometry(dirtProfile.reverse(), 48), toon(0xc98f5b, { rim: 0.1, surf: 'soil' }));
  group.add(grass, dirt);

  // Su (iki adanın kıyısında köpük) ve kumsal
  group.add(buildWater([
    { x: 0, z: 0, r: R + BEACH_OUT },
    { x: VALLEY_CENTER.x, z: VALLEY_CENTER.z, r: VALLEY_RADIUS + BEACH_OUT },
  ], snowy));
  group.add(buildBeach(R));

  const contact = outdoorContact();
  group.add(contact.mesh);

  // Patika: pazar ve dükkâna giden yumuşak taş yollar
  const pathPoints = pathStones();
  group.add(pathMesh(pathPoints, r));
  const onPath = (x: number, z: number, d: number) => pathPoints.some(([px, pz]) => Math.hypot(px - x, pz - z) < d);

  // Pazar tezgâhı ve güçlendirme dükkânı
  const stand = (at: THREE.Vector3, geo: () => THREE.BufferGeometry, model: string, text: string, color: string, side: [x: number, z: number, r: number][]) => {
    const g = new THREE.Group();
    g.name = model;
    const mesh = vcMesh(hasModel(model) ? modelGeo(model) : tagWood(geo()), vc());
    addOccluder(mesh);
    const s = sign(text, color);
    s.position.set(0, 3.55, 0.75);
    g.add(mesh, s);
    g.position.copy(at);
    group.add(g);
    obstacles.push({ x: at.x, z: at.z, r: 1.7 });
    // Modelin yanındaki eşya (kasa, çuval, fıçı): tools/blender/stalls.py
    if (hasModel(model)) for (const [x, z, rr] of side) obstacles.push({ x: at.x + x, z: at.z + z, r: rr });
    contact.add(at.x, at.z + 0.1, 2.3, 1.35, 1);
  };
  stand(MARKET_POS, () => stall(0xff6b6b, 0xffffff, [0xffd45c, 0xff8a2b, 0xff4d6a]), 'stall_market', 'PAZAR', '#ff6b6b', [[-1.8, 0.62, 0.3], [1.33, 1.02, 0.3]]);
  stand(SHOP_POS, () => stall(0x5aa8ff, 0xffffff, [0xb48cff, 0x7be0c3, 0xffd45c]), 'stall_shop', 'DÜKKAN', '#5aa8ff', [[1.72, 0.74, 0.34], [-1.45, 0.98, 0.42]]);

  // Mandıra: kırmızı ahır, kapısı güneye (oyuncuya) bakar; içeri girilir.
  const b = new THREE.Group();
  b.name = 'ahir';
  const bm = vcMesh(hasModel('barn') ? modelGeo('barn') : tagWood(barn()), vc());
  addOccluder(bm);
  const bs = sign('MANDIRA', '#e8594f');
  bs.scale.setScalar(0.8);
  bs.position.set(0, 2.42, 2.36);
  b.add(bm, bs);
  b.position.copy(BARN_POS);
  group.add(b);
  obstacles.push({ x: BARN_POS.x, z: BARN_POS.z, r: 2.8 });
  contact.add(BARN_POS.x, BARN_POS.z, 2.9, 3.0, 1, 0.9);

  // Binaların ve tarlaların temas gölgeleri
  contact.add(HOUSE_POS.x, HOUSE_POS.z + 0.2, 3.0, 3.1, 0.15, 0.9);
  contact.add(COOP_POS.x, COOP_POS.z, 2.4, 1.9, 1, 0.75);
  contact.add(BOARD_POS.x, BOARD_POS.z + 0.05, 1.8, 0.6, 0.6, 0.6);
  for (const p of PLOT_POSITIONS.slice(0, FARM_PLOT_COUNT)) contact.add(p.x, p.z, 1.95, 1.95, 1, 0.55);
  for (const t of TREE_SPOTS) contact.add(t.x, t.z, 0.95, 0.9, 0, 0.7);

  // Tarla çiti: alçak, yuvarlak direkli
  const fx0 = 3.7, fx1 = 15.3, fz0 = -8.9, fz1 = 2.7;
  group.add(vcMesh(fenceGeometry([[fx0, fz0, fx1, fz0, 8], [fx1, fz0, fx1, fz1, 8]]), vc()));
  obstacles.push(...Array.from({ length: 9 }, (_, i) => ({ x: fx0 + (i * (fx1 - fx0)) / 8, z: fz0 - 0.3, r: 0.5 })));
  obstacles.push(...Array.from({ length: 9 }, (_, i) => ({ x: fx1 + 0.3, z: fz0 + (i * (fz1 - fz0)) / 8, r: 0.5 })));
  // Direk başları: kuşlar buraya konar.
  const top = hasModel('fence_post') ? (modelGeo('fence_post').boundingBox ?? new THREE.Box3().setFromBufferAttribute(modelGeo('fence_post').getAttribute('position') as THREE.BufferAttribute)).max.y : 0.8;
  const perches: THREE.Vector3[] = [];
  for (let i = 0; i <= 8; i++) {
    perches.push(new THREE.Vector3(fx0 + (i * (fx1 - fx0)) / 8, top, fz0));
    if (i) perches.push(new THREE.Vector3(fx1, top, fz0 + (i * (fz1 - fz0)) / 8));
    contact.add(fx0 + (i * (fx1 - fx0)) / 8, fz0, 0.26, 0.24, 0, 0.6);
    if (i) contact.add(fx1, fz0 + (i * (fz1 - fz0)) / 8, 0.26, 0.24, 0, 0.6);
  }

  // Ağaçlar: kenarlar boyunca. Aynı üç ağacın kopyaları; büyükleri önü kapatınca saydamlaşır.
  const treeMat = worldToon({ sway: 0.006 });
  const kinds = [0, 1, 2].map(() => new Flock(decorTree(r), treeMat));
  for (const f of kinds) group.add(f.group);
  const spots: [number, number][] = [];
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + r() * 0.2;
    const d = 16.5 + r() * 2.2;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (Math.abs(x) < 3.2 && z > 8) continue; // giriş yolunu açık bırak
    if (isReserved(x, z, 1)) continue;
    spots.push([x, z]);
  }
  spots.push([16.8, -4], [13.2, -12.4], [-1.2, -13.6], [16.2, 4.5]);
  spots.forEach(([x, z], i) => {
    const s = 0.8 + r() * 0.5;
    kinds[(i * 2 + (r() > 0.5 ? 1 : 0)) % 3].at(x, 0, z, r() * 6, s);
    obstacles.push({ x, z, r: 0.5 * s + 0.25 });
    contact.add(x, z, 0.95 * s, 0.9 * s, 0, 0.7);
  });
  kinds.forEach((f) => f.occlude());

  // Çiçekler (kışın yok: karda renkli leke gibi durur)
  if (!snowy) {
    const colors = seasonLook().flowers;
    const plant = flowerFlocks(group);
    // Tek tek değil küçük kümeler hâlinde: doğal durur, zemin dolu görünür.
    for (let i = 0, guard = 0; i < 44 && guard < 900; guard++) {
      const a = r() * Math.PI * 2, d = 4 + r() * 15;
      const cx = Math.cos(a) * d, cz = Math.sin(a) * d;
      if (isReserved(cx, cz, 0.5) || onPath(cx, cz, 1)) continue;
      const c = colors[i % colors.length], n = 2 + Math.floor(r() * 4);
      for (let k = 0; k < n; k++) {
        const x = cx + (r() - 0.5) * 1.3, z = cz + (r() - 0.5) * 1.1;
        if (isReserved(x, z, 0.3) || onPath(x, z, 0.75)) continue;
        plant(x, z, r() > 0.8 ? colors[Math.floor(r() * colors.length)] : c, r);
      }
      i++;
    }
  }

  // Çimen öbekleri
  const ring = (min: number, span: number, pad: number, path: number) => (): [number, number] | null => {
    for (let guard = 0; guard < 80; guard++) {
      const a = r() * Math.PI * 2, d = min + r() * span;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!isReserved(x, z, pad) && !onPath(x, z, path)) return [x, z];
    }
    return null;
  };
  group.add(grassTufts(seasonLook().grass, 300, ring(3, 16.3, 0.3, 0.75), r));

  // Çalılar
  const bushes = new Flock(bushGeometry(), vc());
  for (let i = 0; i < 24;) {
    const a = r() * Math.PI * 2, d = 12 + r() * 6;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (isReserved(x, z, 0.8) || (Math.abs(x) < 3 && z > 8)) continue;
    const s = 0.7 + r() * 0.6;
    bushes.at(x, 0, z, r() * 6, s);
    contact.add(x, z, 0.75 * s, 0.7 * s, 0, 0.6);
    i++;
  }
  group.add(bushes.group);

  scatterExtras(group, 13, spots, (pad) => ring(8, 11, pad, 0.9)(), r);

  fallenLeaves(group, [...spots, ...TREE_SPOTS.map((t): [number, number] => [t.x, t.z])], r);
  const snow = snowy ? buildSnowDetails(group, spots) : null;
  const clouds = buildClouds(group, r);

  return {
    group,
    obstacles,
    perches,
    update(_time: number, dt: number) {
      for (const c of clouds) {
        c.position.x += dt * 0.6;
        if (c.position.x > 50) c.position.x = -50;
      }
      snow?.update(dt);
    },
  };
}
