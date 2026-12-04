import * as THREE from 'three';
import { G, merge, part, seeded, vcMesh } from '../render/build';
import { toon } from '../render/toon';

export const ISLAND_RADIUS = 21;
/** Oyuncunun yürüyebileceği alan yarıçapı. */
export const WALK_RADIUS = 19.3;

export interface Obstacle { x: number; z: number; r: number }

export const MARKET_POS = new THREE.Vector3(7.6, 0, 4);
export const SHOP_POS = new THREE.Vector3(-7.6, 0, 4);
/** Tezgâhlar kameraya (güneye) ve biraz içeri bakar. */
const faceAt = (p: THREE.Vector3) => new THREE.Vector3(p.x * 0.55, 0, p.z + 10);
const front = (p: THREE.Vector3) => p.clone().add(faceAt(p).sub(p).normalize().multiplyScalar(2));
/** Etkileşim noktası: tezgâhın önü. */
export const MARKET_FRONT = front(MARKET_POS);
export const SHOP_FRONT = front(SHOP_POS);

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
  g.fillText(text, 256, 86);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function sign(text: string, bg: string, fg = '#ffffff'): THREE.Mesh {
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
  const leaf = [0x63c25a, 0x52b04f, 0x78d16a][Math.floor(r() * 3)];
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

function house(): THREE.BufferGeometry {
  return merge([
    part(G.rboxSoft, 0xfff1d6, [0, 1.3, 0], [0, 0, 0], [4.4, 2.6, 3.4]),
    part(G.cylinder, 0xff7b6b, [0, 3.1, 0], [0, 0, Math.PI / 2], [1.6, 4.9, 2.2]),
    part(G.rboxSoft, 0xa8703f, [0, 0.85, 1.72], [0, 0, 0], [0.95, 1.6, 0.12]),
    part(G.sphereLow, 0xffd45c, [0.3, 0.85, 1.8], [0, 0, 0], 0.06),
    part(G.rboxSoft, 0x8fd3ff, [-1.4, 1.6, 1.72], [0, 0, 0], [0.8, 0.8, 0.1]),
    part(G.rboxSoft, 0x8fd3ff, [1.4, 1.6, 1.72], [0, 0, 0], [0.8, 0.8, 0.1]),
    part(G.rboxSoft, 0xffffff, [-1.4, 1.6, 1.76], [0, 0, 0], [0.9, 0.1, 0.06]),
    part(G.rboxSoft, 0xffffff, [1.4, 1.6, 1.76], [0, 0, 0], [0.9, 0.1, 0.06]),
    part(G.rbox, 0xb96a4a, [1.3, 3.9, -0.4], [0, 0, 0], [0.5, 1.2, 0.5]),
  ]);
}

function barn(): THREE.BufferGeometry {
  return merge([
    part(G.rboxSoft, 0xe8594f, [0, 1.6, 0], [0, 0, 0], [4, 3.2, 4.4]),
    part(G.cylinder, 0xfff1d6, [0, 3.25, 0], [Math.PI / 2, 0, 0], [2.05, 4.5, 1.2]),
    part(G.rboxSoft, 0xfff1d6, [0, 1.2, 2.2], [0, 0, 0], [2, 2.4, 0.12]),
    part(G.rbox, 0xe8594f, [0, 1.2, 2.25], [0, 0, Math.PI / 4], [0.18, 2.9, 0.08]),
    part(G.rbox, 0xe8594f, [0, 1.2, 2.25], [0, 0, -Math.PI / 4], [0.18, 2.9, 0.08]),
  ]);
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
  const grass = new THREE.Mesh(new THREE.LatheGeometry(top.reverse(), 64), toon(0x8fd16a, { rim: 0.1 }));
  grass.receiveShadow = true;
  const dirtProfile = [
    new THREE.Vector2(R - 0.05, -1.0), new THREE.Vector2(R - 0.4, -2.6),
    new THREE.Vector2(R - 2.5, -4.2), new THREE.Vector2(R - 7, -5.4), new THREE.Vector2(0, -6),
  ];
  const dirt = new THREE.Mesh(new THREE.LatheGeometry(dirtProfile.reverse(), 48), toon(0xc98f5b, { rim: 0.1 }));
  group.add(grass, dirt);

  // Su
  const water = new THREE.Mesh(new THREE.CircleGeometry(90, 48), toon(0x6fd3f7, { rim: 0 }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = -2.2;
  group.add(water);
  const foam = new THREE.Mesh(new THREE.RingGeometry(R - 0.6, R + 0.5, 64), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }));
  foam.rotation.x = -Math.PI / 2;
  foam.position.y = -2.15;
  group.add(foam);

  // Patika: pazar ve dükkâna giden yumuşak taş yollar
  const pathParts: THREE.BufferGeometry[] = [];
  const pathPoints: [number, number][] = [];
  for (let i = 0; i <= 10; i++) pathPoints.push([-5.6 + i * 1.12, 6.3 + Math.sin(i * 0.6) * 0.2]);
  for (let i = 0; i < 6; i++) pathPoints.push([0 + Math.sin(i) * 0.2, 9 + i * 1.3]);
  for (const [x, z] of pathPoints) {
    pathParts.push(part(G.cylinder, 0xf3e2b8, [x, 0.02, z], [0, r() * 3, 0], [0.55 + r() * 0.15, 0.05, 0.45 + r() * 0.15]));
  }
  const path = vcMesh(merge(pathParts), vc());
  path.castShadow = false;
  group.add(path);

  // Pazar tezgâhı
  const market = new THREE.Group();
  market.add(vcMesh(stall(0xff6b6b, 0xffffff, [0xffd45c, 0xff8a2b, 0xff4d6a]), vc()));
  const ms = sign('PAZAR', '#ff6b6b');
  ms.position.set(0, 3.55, 0.75);
  market.add(ms);
  market.position.copy(MARKET_POS);
  market.lookAt(faceAt(MARKET_POS));
  group.add(market);
  obstacles.push({ x: MARKET_POS.x, z: MARKET_POS.z, r: 1.7 });

  // Güçlendirme dükkânı
  const shop = new THREE.Group();
  shop.add(vcMesh(stall(0x5aa8ff, 0xffffff, [0xb48cff, 0x7be0c3, 0xffd45c]), vc()));
  const ss = sign('DÜKKAN', '#5aa8ff');
  ss.position.set(0, 3.55, 0.75);
  shop.add(ss);
  shop.position.copy(SHOP_POS);
  shop.lookAt(faceAt(SHOP_POS));
  group.add(shop);
  obstacles.push({ x: SHOP_POS.x, z: SHOP_POS.z, r: 1.7 });

  // Ev ve ahır (dekor; Faz 3'te ahır hayvanlara ev olacak)
  const h = vcMesh(house(), vc());
  h.position.set(0, 0, -16);
  group.add(h);
  obstacles.push({ x: 0, z: -16, r: 2.8 });
  const b = vcMesh(barn(), vc());
  b.position.set(-11.5, 0, -8.5);
  b.rotation.y = 0.7;
  group.add(b);
  obstacles.push({ x: -11.5, z: -8.5, r: 2.8 });

  // Ağaçlar: kenarlar boyunca
  const treeGeos = [tree(r), tree(r), tree(r)];
  const spots: [number, number][] = [];
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + r() * 0.2;
    const d = 16.5 + r() * 2.2;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (Math.abs(x) < 3.2 && z > 8) continue; // giriş yolunu açık bırak
    spots.push([x, z]);
  }
  spots.push([12.5, -9], [6.5, -14.5], [-6, -14.5], [14, -3]);
  for (const [x, z] of spots) {
    const t = vcMesh(treeGeos[Math.floor(r() * 3)], vc());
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
  const flowerColors = [0xff9ec7, 0xffffff, 0xc9a7ff, 0xffd45c, 0xff7b7b];
  const flowers = new THREE.InstancedMesh(flowerGeo, toon(0xffffff, { vertexColors: true, rim: 0 }), 140);
  const m4 = new THREE.Matrix4();
  const col = new THREE.Color();
  let fi = 0;
  while (fi < 140) {
    const a = r() * Math.PI * 2, d = 4 + r() * 15;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (x > -6.5 && x < 6.5 && z < 1.6 && z > -10) continue; // tarla alanı
    if (Math.abs(z - 6.3) < 1 && Math.abs(x) < 7) continue; // patika
    m4.makeScale(1, 1, 1).setPosition(x, 0, z);
    flowers.setMatrixAt(fi, m4);
    flowers.setColorAt(fi, col.setHex(flowerColors[fi % flowerColors.length]));
    fi++;
  }
  group.add(flowers);

  const bushGeo = merge([
    part(G.sphereLow, 0x5fb84a, [0, 0.3, 0], [0, 0, 0], [0.55, 0.45, 0.55]),
    part(G.sphereLow, 0x6cc65a, [0.35, 0.22, 0.1], [0, 0, 0], 0.32),
    part(G.sphereLow, 0x6cc65a, [-0.3, 0.2, -0.1], [0, 0, 0], 0.3),
  ]);
  const bushes = new THREE.InstancedMesh(bushGeo, vc(), 24);
  for (let i = 0; i < 24; i++) {
    const a = r() * Math.PI * 2, d = 12 + r() * 6;
    const s = 0.7 + r() * 0.6;
    m4.makeRotationY(r() * 6).scale(new THREE.Vector3(s, s, s)).setPosition(Math.cos(a) * d, 0, Math.sin(a) * d);
    bushes.setMatrixAt(i, m4);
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
