import * as THREE from 'three';
import { BEACH_OUT, buildBeach, buildWater } from './water';
import { setSurf, tagWood } from '../render/surfaces';
import { seasonLook } from './season';
import { G, merge, part, seeded, vcMesh } from '../render/build';
import { toon } from '../render/toon';
import {
  BARN_POS, isReserved, ISLAND_RADIUS, MARKET_FRONT, MARKET_POS, pathStones, SHOP_FRONT, SHOP_POS, VALLEY_CENTER, VALLEY_RADIUS,
  WALK_RADIUS,
} from './layout';

export interface Obstacle { x: number; z: number; r: number }
export { ISLAND_RADIUS, WALK_RADIUS, MARKET_POS, SHOP_POS, MARKET_FRONT, SHOP_FRONT };

const vc = () => toon(0xffffff, { vertexColors: true });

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
    new THREE.MeshBasicMaterial({ map: signTexture(text, bg, fg), transparent: true }),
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

function tree(r: () => number): THREE.BufferGeometry {
  const L = seasonLook().leaves;
  const leaf = L[Math.floor(r() * L.length)];
  const parts = [part(G.cylinderLow, 0x9a6440, [0, 0.8, 0], [0, 0, 0], [0.22, 1.6, 0.22])];
  parts.push(part(G.sphere, leaf, [0, 2.1, 0], [0, 0, 0], [1.15, 1.0, 1.15]));
  parts.push(part(G.sphere, leaf, [0.55, 1.75, 0.2], [0, 0, 0], 0.75));
  parts.push(part(G.sphere, leaf, [-0.5, 1.8, -0.15], [0, 0, 0], 0.7));
  parts.push(part(G.sphere, leaf, [0.1, 2.75, 0], [0, 0, 0], 0.65));
  if (r() > 0.5) {
    for (let i = 0; i < 4; i++) {
      const a = r() * Math.PI * 2;
      parts.push(part(G.sphereLow, 0xff5e5e, [Math.cos(a) * 1.05, 1.9 + r() * 0.6, Math.sin(a) * 1.05], [0, 0, 0], 0.11));
    }
  }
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
  update(time: number, dt: number): void;
}

export function buildEnvironment(): Environment {
  const group = new THREE.Group();
  const obstacles: Obstacle[] = [];
  const r = seeded(1234);

  // Ada: yuvarlak kenarlı çimen tepesi + toprak gövde (torna profili).
  const top: THREE.Vector2[] = [];
  const R = ISLAND_RADIUS;
  top.push(new THREE.Vector2(0, 0));
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * (Math.PI / 2);
    top.push(new THREE.Vector2(R - 1.2 + Math.sin(a) * 1.2, -1.2 + Math.cos(a) * 1.2));
  }
  const grass = new THREE.Mesh(new THREE.LatheGeometry(top.reverse(), 64), toon(seasonLook().grass, { rim: 0.1, surf: 'grass' }));
  grass.receiveShadow = true;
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
  ], seasonLook().id === 'winter'));
  group.add(buildBeach(R));

  // Patika: pazar ve dükkâna giden yumuşak taş yollar
  const pathParts: THREE.BufferGeometry[] = [];
  const pathPoints = pathStones();
  for (const [x, z] of pathPoints) {
    pathParts.push(part(G.cylinder, 0xf3e2b8, [x, 0.02, z], [0, r() * 3, 0], [0.55 + r() * 0.15, 0.05, 0.45 + r() * 0.15]));
  }
  const path = vcMesh(setSurf(merge(pathParts), 'stone'), vc());
  path.castShadow = false;
  group.add(path);

  // Pazar tezgâhı
  const market = new THREE.Group();
  market.add(vcMesh(tagWood(stall(0xff6b6b, 0xffffff, [0xffd45c, 0xff8a2b, 0xff4d6a])), vc()));
  const ms = sign('PAZAR', '#ff6b6b');
  ms.position.set(0, 3.55, 0.75);
  market.add(ms);
  market.position.copy(MARKET_POS);
  market.lookAt(MARKET_POS.clone().setZ(MARKET_POS.z + 10));
  group.add(market);
  obstacles.push({ x: MARKET_POS.x, z: MARKET_POS.z, r: 1.7 });

  // Güçlendirme dükkânı
  const shop = new THREE.Group();
  shop.add(vcMesh(tagWood(stall(0x5aa8ff, 0xffffff, [0xb48cff, 0x7be0c3, 0xffd45c])), vc()));
  const ss = sign('DÜKKAN', '#5aa8ff');
  ss.position.set(0, 3.55, 0.75);
  shop.add(ss);
  shop.position.copy(SHOP_POS);
  shop.lookAt(SHOP_POS.clone().setZ(SHOP_POS.z + 10));
  group.add(shop);
  obstacles.push({ x: SHOP_POS.x, z: SHOP_POS.z, r: 1.7 });

  // Mandıra: kırmızı ahır, kapısı güneye (oyuncuya) bakar; içeri girilir.
  const b = new THREE.Group();
  b.add(vcMesh(tagWood(barn()), vc()));
  const bs = sign('MANDIRA', '#e8594f');
  bs.scale.setScalar(0.8);
  bs.position.set(0, 2.42, 2.36);
  b.add(bs);
  b.position.copy(BARN_POS);
  group.add(b);
  obstacles.push({ x: BARN_POS.x, z: BARN_POS.z, r: 2.8 });

  // Tarla çiti: alçak, yuvarlak direkli
  const fence: THREE.BufferGeometry[] = [];
  const fx0 = 3.7, fx1 = 15.3, fz0 = -8.9, fz1 = 2.7;
  const post = (x: number, z: number) => fence.push(part(G.cylinderLow, 0xd9a066, [x, 0.35, z], [0, 0, 0], [0.09, 0.7, 0.09]), part(G.sphereLow, 0xe8b47a, [x, 0.72, z], [0, 0, 0], 0.11));
  const rail = (x: number, z: number, len: number, alongX: boolean) => fence.push(part(G.rbox, 0xe8b47a, [x, 0.48, z], [0, 0, 0], alongX ? [len, 0.1, 0.08] : [0.08, 0.1, len]));
  for (let x = fx0; x <= fx1 + 0.01; x += (fx1 - fx0) / 8) { post(x, fz0); }
  for (let z = fz0; z <= fz1 + 0.01; z += (fz1 - fz0) / 8) { post(fx1, z); }
  rail((fx0 + fx1) / 2, fz0, fx1 - fx0, true);
  rail(fx1, (fz0 + fz1) / 2, fz1 - fz0, false);
  const fm = vcMesh(tagWood(merge(fence)), vc());
  fm.receiveShadow = false;
  group.add(fm);
  obstacles.push(...Array.from({ length: 9 }, (_, i) => ({ x: fx0 + (i * (fx1 - fx0)) / 8, z: fz0 - 0.3, r: 0.5 })));
  obstacles.push(...Array.from({ length: 9 }, (_, i) => ({ x: fx1 + 0.3, z: fz0 + (i * (fz1 - fz0)) / 8, r: 0.5 })));

  // Ağaçlar: kenarlar boyunca
  const treeGeos = [tagWood(tree(r)), tagWood(tree(r)), tagWood(tree(r))];
  const treeMat = toon(0xffffff, { vertexColors: true, sway: 0.006 });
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
  for (const [x, z] of spots) {
    const t = vcMesh(treeGeos[Math.floor(r() * 3)], treeMat);
    const s = 0.8 + r() * 0.5;
    t.scale.setScalar(s);
    t.position.set(x, 0, z);
    t.rotation.y = r() * 6;
    group.add(t);
    obstacles.push({ x, z, r: 0.5 * s + 0.25 });
  }

  // Çiçek ve çalılar: tek InstancedMesh (1 draw call)
  const flowerGeo = merge([
    part(G.sphereLow, 0xffffff, [0, 0.18, 0], [0, 0, 0], [0.11, 0.07, 0.11]),
    part(G.sphereLow, 0xffe066, [0, 0.21, 0], [0, 0, 0], 0.04),
  ]);
  const flowerColors = seasonLook().flowers;
  const flowers = new THREE.InstancedMesh(flowerGeo, toon(0xffffff, { vertexColors: true, rim: 0 }), 140);
  const m4 = new THREE.Matrix4();
  const col = new THREE.Color();
  let fi = 0;
  while (fi < 140) {
    const a = r() * Math.PI * 2, d = 4 + r() * 15;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (isReserved(x, z, 0.4)) continue; // tarla, ev, tezgâhlar, ağaçlar
    if (pathPoints.some(([px, pz]) => Math.hypot(px - x, pz - z) < 0.8)) continue; // patika
    m4.makeScale(1, 1, 1).setPosition(x, 0, z);
    flowers.setMatrixAt(fi, m4);
    flowers.setColorAt(fi, col.setHex(flowerColors[fi % flowerColors.length]));
    fi++;
  }
  group.add(flowers);

  // Çimen öbekleri: rüzgârda salınan ince yapraklar (tek InstancedMesh). Kışın karın altından az sayıda çıkar.
  const winter = seasonLook().id === 'winter';
  const bladeGeo = new THREE.ConeGeometry(1, 1, 4);
  const tuftParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + r() * 0.6;
    const h = 0.22 + r() * 0.16;
    const lean = 0.18 + r() * 0.22;
    const ox = Math.cos(a) * 0.06, oz = Math.sin(a) * 0.06;
    tuftParts.push(part(bladeGeo, i % 2 ? 0xffffff : 0xe8f2d8, [ox + Math.cos(a) * lean * h * 0.5, h / 2, oz + Math.sin(a) * lean * h * 0.5], [Math.sin(a) * lean, 0, -Math.cos(a) * lean], [0.035, h, 0.035]));
  }
  const tuftGeo = merge(tuftParts);
  const tuftCount = winter ? 70 : 320;
  const tufts = new THREE.InstancedMesh(tuftGeo, toon(0xffffff, { vertexColors: true, rim: 0, sway: 0.9 }), tuftCount);
  const base = new THREE.Color(winter ? 0xa7c79a : seasonLook().grass);
  for (let ti = 0; ti < tuftCount;) {
    const a = r() * Math.PI * 2, d = 3 + r() * 16.5;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (isReserved(x, z, 0.3)) continue;
    if (pathPoints.some(([px, pz]) => Math.hypot(px - x, pz - z) < 0.75)) continue;
    const s = 0.8 + r() * 0.7;
    m4.makeRotationY(r() * 6).scale(new THREE.Vector3(s, s * (0.8 + r() * 0.5), s)).setPosition(x, 0, z);
    tufts.setMatrixAt(ti, m4);
    tufts.setColorAt(ti, col.copy(base).multiplyScalar(0.72 + r() * 0.2));
    ti++;
  }
  tufts.name = 'tufts';
  group.add(tufts);

  const bushGeo = merge([
    part(G.sphereLow, 0x5fb84a, [0, 0.3, 0], [0, 0, 0], [0.55, 0.45, 0.55]),
    part(G.sphereLow, 0x6cc65a, [0.35, 0.22, 0.1], [0, 0, 0], 0.32),
    part(G.sphereLow, 0x6cc65a, [-0.3, 0.2, -0.1], [0, 0, 0], 0.3),
  ]);
  const bushes = new THREE.InstancedMesh(bushGeo, vc(), 24);
  for (let i = 0; i < 24;) {
    const a = r() * Math.PI * 2, d = 12 + r() * 6;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (isReserved(x, z, 0.8) || (Math.abs(x) < 3 && z > 8)) continue;
    const s = 0.7 + r() * 0.6;
    m4.makeRotationY(r() * 6).scale(new THREE.Vector3(s, s, s)).setPosition(x, 0, z);
    bushes.setMatrixAt(i++, m4);
  }
  bushes.castShadow = true;
  group.add(bushes);

  // Bulutlar
  const clouds: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Mesh(cloud(r), toon(0xffffff, { vertexColors: true, rim: 0.5 }));
    c.position.set(-40 + r() * 80, 11 + r() * 5, -30 + r() * 40);
    c.scale.setScalar(1.2 + r());
    group.add(c);
    clouds.push(c);
  }

  return {
    group,
    obstacles,
    update(_time: number, dt: number) {
      for (const c of clouds) {
        c.position.x += dt * 0.6;
        if (c.position.x > 50) c.position.x = -50;
      }
    },
  };
}
