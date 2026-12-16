import * as THREE from 'three';
import { tagWood } from '../render/surfaces';
import { ease, squash, tweenOn } from '../core/tween';
import type { FactoryId } from '../data/factories';
import { G, merge, part, seeded, vcMesh } from '../render/build';
import { toon } from '../render/toon';
import { sign, type Obstacle } from './environment';
import { FACTORY_POS } from './layout';

/**
 * Arka Vadi'deki atölyeler. Kurulmadan önce arsada tabelalı boş bir zemin durur;
 * kurulunca bina "pop" diye belirir. Çalışırken bina hafifçe nefes alır,
 * değirmenin kanatları döner, fırının bacası tüter, Peynirhane'nin yayığı çalkalanır,
 * Reçelhane'nin bakır kazanının kapağı hoplar ve pembe buhar çıkar.
 * Her atölyenin görünüşü FACTORY_LOOK tablosundadır.
 */
const vc = () => toon(0xffffff, { vertexColors: true, rim: 0.15 });
const STONE = 0xe9dcc8, STONE_DARK = 0xc9b79e, WOOD = 0xd9a066, WOOD_DARK = 0xa8703f, CREAM = 0xfff1d6;

function lot(): THREE.BufferGeometry {
  const p: THREE.BufferGeometry[] = [part(G.cylinder, 0xc9a46a, [0, 0.03, 0], [0, 0, 0], [2.6, 0.06, 2.4])];
  const r = seeded(9);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    p.push(part(G.cylinderLow, 0xd9a066, [Math.cos(a) * 2.5, 0.22, Math.sin(a) * 2.3], [0, 0, (r() - 0.5) * 0.2], [0.07, 0.44, 0.07]));
  }
  // Yere serili kalas ve taş yığını
  p.push(part(G.rboxSoft, WOOD, [-0.8, 0.12, -0.5], [0, 0.4, 0], [1.6, 0.16, 0.32]));
  p.push(part(G.rboxSoft, WOOD_DARK, [-0.6, 0.27, -0.4], [0, 0.2, 0], [1.4, 0.14, 0.28]));
  for (let i = 0; i < 4; i++) p.push(part(G.sphereLow, STONE_DARK, [0.8 + (i % 2) * 0.35, 0.18 + (i > 1 ? 0.25 : 0), -0.3 + (i % 2) * 0.2], [0, 0, 0], 0.24));
  return merge(p);
}

/** Yel değirmeni: taş gövde, sivri çatı, kapı. Kanatlar ayrı döner. */
function mill(): THREE.BufferGeometry {
  const p: THREE.BufferGeometry[] = [
    part(G.cylinder, STONE, [0, 1.6, 0], [0, 0, 0], [1.55, 3.2, 1.55]),
    part(G.cylinder, STONE_DARK, [0, 0.15, 0], [0, 0, 0], [1.7, 0.3, 1.7]),
    part(G.torus, STONE_DARK, [0, 2.2, 0], [Math.PI / 2, 0, 0], [1.56, 1.56, 0.4]),
    part(G.cone, 0xe8594f, [0, 4.15, 0], [0, 0, 0], [1.9, 1.9, 1.9]),
    part(G.sphereLow, 0xffd45c, [0, 5.15, 0], [0, 0, 0], 0.18),
    // Kapı ve pencere (güneye bakar)
    part(G.rboxSoft, WOOD, [0, 0.75, 1.5], [0, 0, 0], [0.9, 1.4, 0.2]),
    part(G.rbox, WOOD_DARK, [0, 0.75, 1.6], [0, 0, 0], [0.05, 1.3, 0.05]),
    part(G.sphereLow, 0xffd45c, [0.25, 0.75, 1.62], [0, 0, 0], 0.06),
    part(G.rboxSoft, CREAM, [0, 2.75, 1.45], [0, 0, 0], [0.6, 0.6, 0.12]),
    part(G.rbox, 0x7ab8e0, [0, 2.75, 1.52], [0, 0, 0], [0.44, 0.44, 0.04]),
    // Kanat göbeği
    part(G.cylinder, WOOD_DARK, [0, 3.35, 1.55], [Math.PI / 2, 0, 0], [0.26, 0.5, 0.26]),
    // Un çuvalları
    part(G.sphereLow, CREAM, [1.35, 0.4, 1.1], [0, 0, 0], [0.38, 0.45, 0.34]),
    part(G.sphereLow, CREAM, [1.75, 0.35, 0.6], [0, 0.4, 0], [0.32, 0.38, 0.3]),
    part(G.sphereLow, 0xe0c9a8, [1.35, 0.82, 1.1], [0, 0, 0], [0.16, 0.08, 0.14]),
  ];
  return merge(p);
}

function sails(): THREE.BufferGeometry {
  const p: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const c = Math.cos(a), s = Math.sin(a);
    p.push(part(G.rbox, WOOD_DARK, [c * 1.15, s * 1.15, 0], [0, 0, a], [2.3, 0.1, 0.08]));
    p.push(part(G.rboxSoft, i % 2 ? CREAM : 0xffd0a8, [c * 1.35 - s * 0.24, s * 1.35 + c * 0.24, 0.02], [0, 0, a], [1.7, 0.5, 0.05]));
  }
  p.push(part(G.sphereLow, 0xffd45c, [0, 0, 0.1], [0, 0, 0], 0.22));
  return merge(p);
}

/** Fırın: sıcak tuğla kulübe, kubbeli fırın ağzı, baca, ekmek tabelası. */
function bakery(): THREE.BufferGeometry {
  const BRICK = 0xf0a070, BRICK_DARK = 0xd98656;
  const p: THREE.BufferGeometry[] = [
    part(G.rboxSoft, BRICK, [0, 1.25, 0], [0, 0, 0], [3.6, 2.5, 3]),
    part(G.rboxSoft, 0xffe2b8, [0, 2.65, 0], [0, 0, 0], [3.9, 0.35, 3.3]),
    // Krem rengi kubbe çatı
    part(G.sphere, 0xfff1d6, [0, 2.9, 0], [0, 0, 0], [2.0, 1.2, 1.7]),
    part(G.sphereLow, 0xff9ec7, [-0.9, 3.4, 0.9], [0, 0, 0], 0.22),
    part(G.sphereLow, 0xffd45c, [0.7, 3.6, 0.8], [0, 0, 0], 0.2),
    part(G.sphereLow, 0x9be7ff, [0.1, 3.95, 0.4], [0, 0, 0], 0.18),
    // Baca
    part(G.rboxSoft, BRICK_DARK, [1.1, 3.6, -0.6], [0, 0, 0], [0.55, 1.4, 0.55]),
    part(G.rboxSoft, 0x8a5a3a, [1.1, 4.35, -0.6], [0, 0, 0], [0.7, 0.2, 0.7]),
    // Kapı
    part(G.rboxSoft, WOOD, [-0.8, 0.85, 1.52], [0, 0, 0], [0.9, 1.6, 0.14]),
    part(G.sphereLow, 0xffd45c, [-0.5, 0.85, 1.62], [0, 0, 0], 0.07),
    // Fırın ağzı (kubbeli, içi turuncu)
    part(G.sphere, BRICK_DARK, [0.85, 0.9, 1.45], [0, 0, 0], [0.75, 0.7, 0.3]),
    part(G.sphere, 0xff8a2b, [0.85, 0.82, 1.6], [0, 0, 0], [0.45, 0.4, 0.15]),
    // Ekmek sepeti
    part(G.cylinder, 0xc68a52, [1.9, 0.3, 1.3], [0, 0, 0], [0.4, 0.4, 0.4]),
    part(G.sphereLow, 0xe0a45c, [1.85, 0.6, 1.3], [0, 0, 0.3], [0.28, 0.16, 0.16]),
    part(G.sphereLow, 0xd8954c, [2.0, 0.62, 1.2], [0, 0.6, -0.2], [0.26, 0.15, 0.15]),
  ];
  for (let i = 0; i < 4; i++) p.push(part(G.rbox, BRICK_DARK, [-1.79, 0.5 + i * 0.55, 0], [0, 0, 0], [0.03, 0.04, 2.8]));
  return merge(p);
}

/** Ön cepheden görünen beşik çatı (alınlık üçgeni kameraya bakar). y: saçak yüksekliği, w: yarım genişlik, d: derinlik. */
function frontGable(p: THREE.BufferGeometry[], wall: number, roof: number, trim: number, y: number, w: number, d: number, z = 0): void {
  const side = w * Math.SQRT2;
  p.push(part(G.box, wall, [0, y, z], [0, 0, Math.PI / 4], [side, side, d]));
  const len = side + 0.34;
  for (const s of [-1, 1]) {
    p.push(part(G.rbox, roof, [s * (w / 2 + 0.09), y + w / 2 + 0.09, z], [0, 0, -s * (Math.PI / 4)], [len, 0.2, d + 0.3]));
    // Ön saçakta tatlı toplar
    for (let i = 0; i < 6; i++) {
      const k = (i + 0.5) / 6;
      p.push(part(G.sphereLow, trim, [s * (w + 0.2) * (1 - k), y - 0.12 + (w + 0.2) * k, z + d / 2 + 0.2], [0, 0, 0], 0.12));
    }
  }
  // Mahya: iki yarıyı birleştiren yuvarlak kapak
  p.push(part(G.cylinder, roof, [0, y + w + 0.12, z], [Math.PI / 2, 0, 0], [0.17, d + 0.3, 0.17]));
  p.push(part(G.sphereLow, trim, [0, y + w + 0.22, z + d / 2 + 0.12], [0, 0, 0], 0.16));
}

/** Peynirhane: beyaz duvarlı, mavi çatılı küçük süt evi; alınlıkta tekerlek peynir, yanda süt güğümleri ve yayık. */
function creamery(): THREE.BufferGeometry {
  const WALL = 0xfdf9f0, BLUE = 0x7ab6ec, BLUE_DARK = 0x4f94d6, BLUE_LIGHT = 0xbfe0f8, CHEESE = 0xffde6e, CHEESE_DARK = 0xf0b232;
  const CAN = 0xe3edf4;
  const p: THREE.BufferGeometry[] = [
    part(G.rbox, 0xd7e6f2, [0, 0.12, 0], [0, 0, 0], [3.0, 0.24, 2.6]),
    part(G.rboxSoft, WALL, [0, 1.05, 0], [0, 0, 0], [2.6, 1.8, 2.4]),
    // Mavi süpürgelik
    part(G.rboxSoft, BLUE_LIGHT, [0, 0.45, 0], [0, 0, 0], [2.68, 0.55, 2.48]),
    // Baca (arkada)
    part(G.rboxSoft, STONE, [0.7, 2.9, -0.55], [0, 0, 0], [0.42, 1.1, 0.42]),
    part(G.rboxSoft, STONE_DARK, [0.7, 3.48, -0.55], [0, 0, 0], [0.56, 0.16, 0.56]),
    // Kapı: mavi, yuvarlak tepeli
    part(G.rboxSoft, BLUE_DARK, [-0.6, 0.62, 1.2], [0, 0, 0], [0.72, 1.0, 0.12]),
    part(G.cylinder, BLUE_DARK, [-0.6, 1.1, 1.2], [Math.PI / 2, 0, 0], [0.36, 0.12, 0.28]),
    part(G.sphereLow, 0xffd45c, [-0.36, 0.66, 1.29], [0, 0, 0], 0.06),
    // Yuvarlak pencere
    part(G.cylinder, 0x9fe3ff, [0.72, 1.0, 1.2], [Math.PI / 2, 0, 0], [0.27, 0.04, 0.27]),
    part(G.torus, WALL, [0.72, 1.0, 1.23], [0, 0, 0], 0.3),
    part(G.box, WALL, [0.72, 1.0, 1.24], [0, 0, 0], [0.04, 0.5, 0.03]),
    part(G.rbox, BLUE, [0.72, 0.65, 1.3], [0, 0, 0], [0.7, 0.12, 0.22]),
    // Süt güğümleri (solda)
    part(G.cylinder, CAN, [-1.72, 0.33, 0.85], [0, 0, 0], [0.22, 0.62, 0.22]),
    part(G.cylinder, CAN, [-1.72, 0.7, 0.85], [0, 0, 0], [0.13, 0.14, 0.13]),
    part(G.cylinder, BLUE, [-1.72, 0.79, 0.85], [0, 0, 0], [0.16, 0.05, 0.16]),
    part(G.torus, BLUE_LIGHT, [-1.72, 0.42, 0.85], [Math.PI / 2, 0, 0], [0.23, 0.23, 0.3]),
    part(G.cylinder, CAN, [-1.92, 0.26, 0.35], [0, 0, 0], [0.18, 0.5, 0.18]),
    part(G.cylinder, CAN, [-1.92, 0.56, 0.35], [0, 0, 0], [0.11, 0.12, 0.11]),
    part(G.cylinder, BLUE, [-1.92, 0.64, 0.35], [0, 0, 0], [0.13, 0.04, 0.13]),
    // Yayık (sağda): tahta fıçı, çemberler, kapak. Tokmağı ayrı hareket eder.
    part(G.cylinder, WOOD, [1.72, 0.5, 0.85], [0, 0, 0], [0.3, 0.95, 0.3]),
    part(G.torus, WOOD_DARK, [1.72, 0.25, 0.85], [Math.PI / 2, 0, 0], [0.31, 0.31, 0.4]),
    part(G.torus, WOOD_DARK, [1.72, 0.75, 0.85], [Math.PI / 2, 0, 0], [0.31, 0.31, 0.4]),
    part(G.cylinder, WOOD_DARK, [1.72, 0.99, 0.85], [0, 0, 0], [0.33, 0.06, 0.33]),
    // Kapı önünde tekerlek peynirler
    part(G.cylinder, CHEESE, [1.2, 0.14, 1.55], [0, 0, 0], [0.3, 0.18, 0.3]),
    part(G.cylinder, CHEESE_DARK, [1.2, 0.24, 1.55], [0, 0, 0], [0.31, 0.03, 0.31]),
    part(G.cylinder, CHEESE, [1.24, 0.34, 1.55], [0, 0.4, 0], [0.24, 0.16, 0.24]),
  ];
  frontGable(p, WALL, BLUE, 0xffffff, 1.95, 1.4, 2.4);
  // Alınlıkta tekerlek peynir tabelası (delikli)
  p.push(
    part(G.cylinder, CHEESE, [0, 2.55, 1.24], [Math.PI / 2, 0, 0], [0.42, 0.14, 0.42]),
    part(G.torus, CHEESE_DARK, [0, 2.55, 1.3], [0, 0, 0], [0.42, 0.42, 0.3]),
    part(G.sphereLow, CHEESE_DARK, [-0.14, 2.64, 1.31], [0, 0, 0], [0.08, 0.08, 0.03]),
    part(G.sphereLow, CHEESE_DARK, [0.15, 2.48, 1.31], [0, 0, 0], [0.06, 0.06, 0.03]),
    part(G.sphereLow, CHEESE_DARK, [0.02, 2.38, 1.31], [0, 0, 0], [0.045, 0.045, 0.03]),
  );
  return merge(p);
}

/** Yayığın tokmağı (çalışırken inip çıkar). */
function churnDasher(): THREE.BufferGeometry {
  return merge([
    part(G.cylinderLow, 0xe8c48a, [0, 0.32, 0], [0, 0, 0], [0.05, 0.64, 0.05]),
    part(G.sphereLow, WOOD_DARK, [0, 0.66, 0], [0, 0, 0], 0.09),
    part(G.rbox, 0xe8c48a, [0, 0.5, 0], [0, 0, 0], [0.3, 0.05, 0.05]),
  ]);
}

/** Reçelhane: pembe duvarlı, kırmızı çatılı kulübe; solda reçel kavanozlu tezgâh, sağda ocakta bakır kazan. */
function jamHouse(): THREE.BufferGeometry {
  const PINK = 0xffc9d4, RED = 0xe8505f, RED_DARK = 0xc93b4b, COPPER = 0xd9884a, COPPER_DARK = 0xb5683a, BRICK = 0xe6906a;
  const p: THREE.BufferGeometry[] = [
    part(G.rbox, STONE, [0, 0.1, 0], [0, 0, 0], [3.1, 0.2, 2.5]),
    part(G.rboxSoft, PINK, [0, 1.05, -0.1], [0, 0, 0], [2.8, 1.9, 2.2]),
    // Kapı ve kalpli tokmak
    part(G.rboxSoft, WOOD, [-0.55, 0.6, 0.98], [0, 0, 0], [0.75, 0.96, 0.12]),
    part(G.cylinder, WOOD, [-0.55, 1.08, 0.98], [Math.PI / 2, 0, 0], [0.37, 0.12, 0.24]),
    part(G.sphereLow, RED, [-0.32, 0.66, 1.07], [0, 0, 0], [0.07, 0.07, 0.04]),
    // Pencere: krem çerçeve, kırmızı perde
    part(G.rboxSoft, CREAM, [0.75, 0.95, 0.98], [0, 0, 0], [0.72, 0.62, 0.1]),
    part(G.rbox, 0x9fe3ff, [0.75, 0.95, 1.03], [0, 0, 0], [0.52, 0.44, 0.04]),
    part(G.rbox, RED, [0.75, 1.14, 1.07], [0, 0, 0], [0.6, 0.12, 0.04]),
    part(G.rbox, WOOD_DARK, [0.75, 0.6, 1.1], [0, 0, 0], [0.74, 0.1, 0.24]),
    // Solda tezgâh ve reçel kavanozları
    part(G.rbox, WOOD, [-1.9, 0.56, 0.7], [0, 0, 0], [0.7, 0.08, 1.0]),
    part(G.cylinderLow, WOOD_DARK, [-1.9, 0.27, 0.35], [0, 0, 0], [0.06, 0.54, 0.06]),
    part(G.cylinderLow, WOOD_DARK, [-1.9, 0.27, 1.05], [0, 0, 0], [0.06, 0.54, 0.06]),
  ];
  [[0xe8344f, 0xffffff, 0.4], [0xff9a3c, 0xff8fb8, 0.72], [0xe8344f, 0xff8fb8, 1.04]].forEach(([jam, lid, z], i) => {
    const x = -1.9 + (i === 1 ? 0.08 : -0.06);
    p.push(
      part(G.cylinder, jam, [x, 0.77, z], [0, 0, 0], [0.13, 0.32, 0.13]),
      part(G.cylinder, 0xfff3e0, [x, 0.75, z], [0, 0, 0], [0.135, 0.1, 0.135]),
      part(G.cylinder, lid, [x, 0.96, z], [0, 0, 0], [0.16, 0.07, 0.16]),
      part(G.sphereLow, lid, [x, 1.0, z], [0, 0, 0], [0.12, 0.05, 0.12]),
    );
  });
  // Sağda tuğla ocak ve bakır kazan (kapak ayrı hareket eder)
  p.push(
    part(G.rboxSoft, BRICK, [1.92, 0.33, 0.75], [0, 0, 0], [0.85, 0.66, 0.85]),
    part(G.sphere, 0xff8a2b, [1.92, 0.3, 1.16], [0, 0, 0], [0.22, 0.17, 0.06]),
    part(G.cylinder, COPPER, [1.92, 0.88, 0.75], [0, 0, 0], [0.42, 0.42, 0.42]),
    part(G.torus, COPPER_DARK, [1.92, 1.08, 0.75], [Math.PI / 2, 0, 0], [0.42, 0.42, 0.5]),
    part(G.torus, COPPER_DARK, [1.48, 0.92, 0.75], [0, Math.PI / 2, 0], 0.1),
    part(G.torus, COPPER_DARK, [2.36, 0.92, 0.75], [0, Math.PI / 2, 0], 0.1),
  );
  // Beşik çatı: kırmızı, krem saçaklı, mahyada çilek
  p.push(part(G.box, PINK, [0, 1.98, -0.1], [Math.PI / 4, 0, 0], [2.74, 1.28, 1.28]));
  for (const s of [1, -1]) {
    p.push(part(G.rboxSoft, RED, [0, 2.38, -0.1 + s * 0.53], [s * 0.85, 0, 0], [3.3, 0.18, 1.6]));
    for (let i = 0; i < 9; i++) p.push(part(G.sphereLow, CREAM, [-1.6 + i * 0.4, 1.76, -0.1 + s * 1.09], [0, 0, 0], 0.12));
    for (const d of [0.5, 1.0]) {
      const y = 2.96 - 0.72 * d + 0.07, z = -0.1 + s * (0.63 * d + 0.07);
      for (let i = 0; i < 8; i++) p.push(part(G.sphereLow, RED_DARK, [-1.4 + i * 0.4 + (d === 1 ? 0.2 : 0), y, z], [s * 0.85, 0, 0], [0.2, 0.05, 0.13]));
    }
  }
  p.push(
    part(G.cylinder, CREAM, [0, 2.96, -0.1], [0, 0, Math.PI / 2], [0.12, 3.35, 0.12]),
    part(G.sphere, 0xff4d6a, [0, 3.28, -0.1], [Math.PI, 0, 0], [0.26, 0.32, 0.26]),
    part(G.cone, 0x5cc85a, [0, 3.5, -0.1], [0, 0, 0], [0.26, 0.14, 0.26]),
    part(G.cylinderLow, 0x3f9f3e, [0, 3.62, -0.1], [0, 0, 0], [0.04, 0.16, 0.04]),
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    p.push(part(G.sphereLow, 0xfff3a8, [Math.cos(a) * 0.21, 3.2, -0.1 + Math.sin(a) * 0.21], [0, 0, 0], 0.035));
  }
  return merge(p);
}

/** Bakır kazanın kapağı (çalışırken hoplar). */
function potLid(): THREE.BufferGeometry {
  return merge([
    part(G.sphere, 0xf0a868, [0, 0, 0], [0, 0, 0], [0.4, 0.1, 0.4]),
    part(G.sphereLow, 0xb5683a, [0, 0.12, 0], [0, 0, 0], 0.08),
  ]);
}

/**
 * Atölyenin görünüşü. Konumlar binanın merkezine göredir (ön yüz +z).
 * - top: üstteki balonun yüksekliği
 * - lot: arsanın ölçeği (dar yerlerde küçük arsa)
 * - mover: çalışırken hareket eden parça (spin: döner, bob: hoplar)
 * - smoke: duman / buhar çıkan nokta
 */
interface FactoryLookDef {
  build: () => THREE.BufferGeometry;
  sign: { color: string; y: number; z: number };
  top: number;
  lot: number;
  obstacles: [dx: number, dz: number, r: number][];
  mover?: { build: () => THREE.BufferGeometry; at: [number, number, number]; anim: 'spin' | 'bob' };
  smoke?: { at: [number, number, number]; rise: number; size: number; color: number };
}

export const FACTORY_LOOK: Record<FactoryId, FactoryLookDef> = {
  mill: {
    build: mill, sign: { color: '#e8594f', y: 2.2, z: 1.62 }, top: 5.4, lot: 1,
    obstacles: [[0, 0, 1.75], [1.5, 0.9, 0.5]],
    mover: { build: sails, at: [0, 3.35, 1.85], anim: 'spin' },
  },
  bakery: {
    build: bakery, sign: { color: '#ff8fa3', y: 2.25, z: 1.62 }, top: 4.4, lot: 1,
    obstacles: [[-1, 0, 1.55], [1, 0, 1.55], [1.9, 1.3, 0.45]],
    smoke: { at: [1.1, 4.5, -0.6], rise: 2.2, size: 0.4, color: 0xffffff },
  },
  creamery: {
    build: creamery, sign: { color: '#4f94d6', y: 1.73, z: 1.3 }, top: 4.6, lot: 0.85,
    obstacles: [[-0.65, 0, 1.3], [0.65, 0, 1.3], [-1.8, 0.65, 0.45], [1.72, 0.85, 0.42]],
    mover: { build: churnDasher, at: [1.72, 0.92, 0.85], anim: 'bob' },
    smoke: { at: [0.7, 3.6, -0.55], rise: 1.6, size: 0.3, color: 0xf4fbff },
  },
  jam: {
    build: jamHouse, sign: { color: '#e8505f', y: 1.56, z: 1.1 }, top: 4.6, lot: 0.85,
    obstacles: [[-0.7, -0.1, 1.3], [0.7, -0.1, 1.3], [-1.9, 0.7, 0.5], [1.92, 0.75, 0.5]],
    mover: { build: potLid, at: [1.92, 1.12, 0.75], anim: 'bob' },
    smoke: { at: [1.92, 1.25, 0.75], rise: 1.5, size: 0.28, color: 0xffd6e2 },
  },
};

export type FactoryLook = 'lot' | 'built';

export class FactoryView {
  readonly root = new THREE.Group();
  readonly obstacles: Obstacle[];
  /** Üstteki balonun (ürün / sayaç) yüksekliği. */
  readonly top: number;
  private look: FactoryLookDef;
  private lotMesh: THREE.Mesh;
  private building = new THREE.Group();
  private mover?: THREE.Mesh;
  private smoke: THREE.Mesh[] = [];
  private smokeMat: THREE.MeshBasicMaterial;
  private lotSign: THREE.Mesh;
  private ring: THREE.Mesh;
  private built = false;
  private working = false;
  private spin = 0;
  private bob = 0;

  constructor(readonly id: FactoryId, label: string, lotText: string) {
    const pos = FACTORY_POS[id];
    const look = (this.look = FACTORY_LOOK[id]);
    this.top = look.top;
    this.root.position.copy(pos);
    this.lotMesh = vcMesh(tagWood(lot()), vc());
    this.lotMesh.castShadow = false;
    this.lotMesh.scale.set(look.lot, 1, look.lot);
    this.root.add(this.lotMesh);
    this.lotSign = sign(lotText, '#a8703f');
    this.lotSign.scale.setScalar(0.62);
    this.lotSign.position.set(0, 1.0, 1.9 * look.lot);
    this.root.add(this.lotSign);

    this.building.add(vcMesh(tagWood(look.build()), vc()));
    const s = sign(label, look.sign.color);
    s.scale.setScalar(0.6);
    s.position.set(0, look.sign.y, look.sign.z);
    this.building.add(s);
    if (look.mover) {
      this.mover = vcMesh(tagWood(look.mover.build()), vc());
      this.mover.position.set(...look.mover.at);
      this.building.add(this.mover);
    }
    this.smokeMat = new THREE.MeshBasicMaterial({ color: look.smoke?.color ?? 0xffffff, transparent: true, opacity: 0.65, depthWrite: false });
    if (look.smoke) {
      for (let i = 0; i < 4; i++) {
        const m = new THREE.Mesh(G.sphereLow, this.smokeMat);
        m.visible = false;
        this.smoke.push(m);
        this.building.add(m);
      }
    }
    this.building.visible = false;
    this.root.add(this.building);

    const rr = 2.6 * look.lot;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(rr, rr + 0.3, 40), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.8 }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.06;
    this.ring.visible = false;
    this.root.add(this.ring);
    this.obstacles = look.obstacles.map(([dx, dz, r]) => ({ x: pos.x + dx, z: pos.z + dz, r }));
  }

  setBuilt(on: boolean, animate = false): void {
    if (on === this.built) return;
    this.built = on;
    this.lotMesh.visible = !on;
    this.lotSign.visible = !on;
    this.building.visible = on;
    if (on && animate) {
      this.building.scale.set(0.2, 0.01, 0.2);
      tweenOn(this.building, 0.9, (v) => this.building.scale.set(0.2 + 0.8 * v, v, 0.2 + 0.8 * v), {
        ease: ease.outElastic, done: () => squash(this.building, 1, 0.2),
      });
    }
  }

  /** Lot tabelası (seviye kilidi değişince). */
  setLotText(text: string): void {
    const s = sign(text, '#a8703f');
    (this.lotSign.material as THREE.MeshBasicMaterial).map?.dispose();
    this.lotSign.material = s.material;
  }

  setWorking(on: boolean): void {
    this.working = on;
  }

  setHighlighted(on: boolean): void {
    this.ring.visible = on;
  }

  /** Ürün toplandığında ya da tarif başladığında küçük zıplama. */
  bump(): void {
    if (this.built) squash(this.building, 1, 0.18);
  }

  update(time: number, dt: number): void {
    if (!this.built) return;
    const mv = this.look.mover;
    if (this.mover && mv) {
      if (mv.anim === 'spin') {
        this.spin += dt * (this.working ? 1.8 : 0.25);
        this.mover.rotation.z = this.spin;
      } else {
        // Çalışırken hoplar ve hafifçe yalpalar; durunca yavaşça yerine oturur.
        this.bob = this.working ? Math.abs(Math.sin(time * 6.5)) : this.bob * Math.max(0, 1 - dt * 6);
        this.mover.position.y = mv.at[1] + this.bob * 0.14;
        this.mover.rotation.z = this.working ? Math.sin(time * 3.2) * 0.12 : 0;
      }
    }
    if (this.working) {
      const b = 1 + Math.sin(time * 4) * 0.015;
      this.building.scale.set(b, 1 / b, b);
    }
    const sm = this.look.smoke;
    this.smoke.forEach((m, i) => {
      m.visible = this.working;
      if (!this.working || !sm) return;
      const t = (time * 0.6 + i / this.smoke.length) % 1;
      m.position.set(sm.at[0] + Math.sin(t * 6 + i) * 0.15, sm.at[1] + t * sm.rise, sm.at[2]);
      m.scale.setScalar(0.18 + t * sm.size);
    });
    if (this.ring.visible) this.ring.rotation.z = time * 0.5;
  }
}
