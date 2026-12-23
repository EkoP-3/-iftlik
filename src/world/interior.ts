import * as THREE from 'three';
import { ContactShadows } from '../render/contact';
import { tagWood } from '../render/surfaces';
import { G, merge, part, seeded, vcMesh } from '../render/build';
import { toon } from '../render/toon';
import type { Obstacle } from './environment';
import { alignY, HEMI, tinyMushroom } from './mushroomHouse';
import { Nine } from './nine';

/** İç mekân ölçüleri: yuvarlak oda, kamera tarafı (güney) açık "kesit" duvar. */
export const ROOM_R = 6.2;
const WALL_H = 3.4;
export const ROOM_WALK_R = 5.3;
export const INTERIOR_ENTRY = new THREE.Vector3(0, 0, 3.5);
export const EXIT_POS = new THREE.Vector3(0, 0, 5.1);
export const NINE_POS = new THREE.Vector3(0.6, 0, -2.0);
/** Konuşurken oyuncunun durduğu yer: Nine'nin yanı (kamera ikisini birden görsün). */
export const TALK_SPOT = new THREE.Vector3(1.9, 0, -1.3);

const WOOD = 0xc68a52;
const WOOD_DARK = 0x9a6440;
const WOOD_LIGHT = 0xe2b27a;
const WALL = 0xffead0;
const CAP = 0xff5d5d;

const vc = () => toon(0xffffff, { vertexColors: true, rim: 0.2 });
// Büyük yuvarlak yüzeyler için daha pürüzsüz şekiller (köşeli görünmesin).
const RING = new THREE.TorusGeometry(1, 0.25, 4, 64);
const DISC = new THREE.CylinderGeometry(1, 1, 1, 48);

/** İçeriden görülecek yüzey: üçgen sırasını ve normalleri ters çevirir. */
function insideOut(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const name of ['position', 'normal', 'uv']) {
    const a = g.getAttribute(name) as THREE.BufferAttribute | undefined;
    if (!a) continue;
    const arr = a.array as Float32Array;
    const n = a.itemSize;
    for (let i = 0; i < arr.length; i += 3 * n) {
      for (let k = 0; k < n; k++) {
        const t = arr[i + n + k];
        arr[i + n + k] = arr[i + 2 * n + k];
        arr[i + 2 * n + k] = t;
      }
    }
  }
  const nrm = g.getAttribute('normal').array as Float32Array;
  for (let i = 0; i < nrm.length; i++) nrm[i] = -nrm[i];
  return g;
}

/** Arka duvar yay açısı: a = 0 doğu, π/2 kuzey (arka), π batı. */
const A0 = -0.12 * Math.PI;
const A1 = 1.12 * Math.PI;
const onWall = (a: number, inset = 0.05): [number, number] => [(ROOM_R - inset) * Math.cos(a), -(ROOM_R - inset) * Math.sin(a)];
/** Duvardan odanın merkezine bakan yön (Y dönüşü). */
const faceIn = (a: number) => Math.atan2(-Math.cos(a), Math.sin(a));

function photoTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 200;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffe9c2'; g.fillRect(0, 0, 256, 200);
  g.fillStyle = '#bfe8ff'; g.fillRect(0, 0, 256, 110);
  g.fillStyle = '#8fd16a'; g.beginPath(); g.ellipse(128, 200, 190, 90, 0, 0, Math.PI * 2); g.fill();
  // Dede: hasır şapka, bıyık
  const head = (x: number, y: number) => { g.fillStyle = '#ffd9bd'; g.beginPath(); g.arc(x, y, 30, 0, Math.PI * 2); g.fill(); };
  g.fillStyle = '#7cb0e8'; g.beginPath(); g.ellipse(80, 160, 40, 46, 0, 0, Math.PI * 2); g.fill();
  head(80, 104);
  g.fillStyle = '#f6d36b'; g.beginPath(); g.ellipse(80, 80, 48, 10, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(80, 72, 26, 16, 0, Math.PI, 0); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(72, 116, 12, 5, 0.3, 0, Math.PI * 2); g.ellipse(88, 116, 12, 5, -0.3, 0, Math.PI * 2); g.fill();
  // Nine: mantar şapka
  g.fillStyle = '#a98be0'; g.beginPath(); g.ellipse(176, 162, 40, 44, 0, 0, Math.PI * 2); g.fill();
  head(176, 108);
  g.fillStyle = '#ff5d5d'; g.beginPath(); g.ellipse(176, 86, 40, 26, 0, Math.PI, 0); g.fill();
  g.fillStyle = '#fff'; for (const [x, y] of [[164, 74], [186, 70], [198, 82]]) { g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill(); }
  // Gözler ve gülümsemeler
  g.strokeStyle = '#3a2a30'; g.lineWidth = 4; g.lineCap = 'round';
  for (const [x, y] of [[70, 102], [90, 102], [166, 106], [186, 106]]) { g.beginPath(); g.arc(x, y + 2, 5, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
  g.beginPath(); g.arc(176, 116, 8, 0.2, Math.PI - 0.2); g.stroke();
  // Kalp
  g.fillStyle = '#ff6b8a';
  g.beginPath(); g.moveTo(128, 70); g.bezierCurveTo(108, 50, 112, 30, 128, 42); g.bezierCurveTo(144, 30, 148, 50, 128, 70); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function hangingPlant(parts: THREE.BufferGeometry[], x: number, z: number, y: number, r: () => number): void {
  parts.push(part(G.cylinderLow, 0x8a7a6a, [x, y + 0.45, z], [0, 0, 0], [0.015, 0.9, 0.015]));
  parts.push(part(HEMI, 0xe8916a, [x, y, z], [Math.PI, 0, 0], [0.28, 0.3, 0.28]));
  parts.push(part(G.torus, 0xd9784f, [x, y, z], [Math.PI / 2, 0, 0], [0.28, 0.28, 0.5]));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const len = 0.3 + r() * 0.5;
    for (let k = 0; k < 3; k++) {
      const d = 0.24 + k * 0.05;
      parts.push(part(G.sphereLow, k % 2 ? 0x63c25a : 0x7ed46a, [x + Math.cos(a) * d, y - k * len * 0.45, z + Math.sin(a) * d], [0, 0, 0], [0.1, 0.08, 0.06]));
    }
  }
  parts.push(part(G.sphereLow, 0x63c25a, [x, y + 0.08, z], [0, 0, 0], [0.26, 0.12, 0.26]));
}

function pottedPlant(parts: THREE.BufferGeometry[], x: number, z: number, s: number, pot: number, r: () => number, flower?: number): void {
  parts.push(part(G.cylinder, pot, [x, 0.22 * s, z], [0, 0, 0], [0.26 * s, 0.44 * s, 0.26 * s]));
  parts.push(part(G.torus, pot, [x, 0.44 * s, z], [Math.PI / 2, 0, 0], [0.27 * s, 0.27 * s, 0.6]));
  parts.push(part(G.cylinder, 0x6b4a33, [x, 0.43 * s, z], [0, 0, 0], [0.24 * s, 0.02, 0.24 * s]));
  for (let i = 0; i < 6; i++) {
    const a = r() * Math.PI * 2;
    const h = 0.5 + r() * 0.5;
    parts.push(part(G.sphereLow, i % 2 ? 0x52b04f : 0x78d16a, [x + Math.cos(a) * 0.18 * s, (0.45 + h * 0.5) * s, z + Math.sin(a) * 0.18 * s], [Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6], [0.14 * s, 0.32 * s, 0.07 * s]));
  }
  if (flower !== undefined) {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      parts.push(part(G.sphereLow, flower, [x + Math.cos(a) * 0.14 * s, 0.95 * s, z + Math.sin(a) * 0.14 * s], [0, 0, 0], 0.09 * s));
    }
  }
}

export interface Interior {
  scene: THREE.Scene;
  nine: Nine;
  obstacles: Obstacle[];
  sun: THREE.DirectionalLight;
  update(time: number, dt: number): void;
}

export function buildInterior(): Interior {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x2c2233);
  const r = seeded(31);
  const parts: THREE.BufferGeometry[] = [];
  const glow: THREE.BufferGeometry[] = [];
  const obstacles: Obstacle[] = [];

  // --- Zemin: ağaç kütüğü kesiti gibi halkalı ahşap ---
  parts.push(part(DISC, WOOD_LIGHT, [0, -0.15, 0], [0, 0, 0], [ROOM_R + 0.3, 0.3, ROOM_R + 0.3]));
  for (let k = 1; k <= 5; k++) {
    const rad = (ROOM_R * k) / 5.4;
    parts.push(part(new THREE.TorusGeometry(rad, 0.06, 3, 64), k % 2 ? 0xd9a066 : 0xcf9558, [0, 0.0, 0], [Math.PI / 2, 0, 0], [1, 1, 0.4]));
  }
  // Zemin kenarı (kalın kabuk)
  parts.push(part(RING, 0x9a6440, [0, -0.05, 0], [Math.PI / 2, 0, 0], [ROOM_R + 0.3, ROOM_R + 0.3, 1.2]));

  // --- Arka duvar (kesit) ---
  const wallGeo = insideOut(new THREE.CylinderGeometry(ROOM_R, ROOM_R, WALL_H, 48, 1, true, Math.PI / 2 + A0, A1 - A0));
  parts.push(part(wallGeo, WALL, [0, WALL_H / 2, 0]));
  // Duvar dış kalınlığı (kesit kenarı)
  parts.push(part(new THREE.CylinderGeometry(ROOM_R + 0.25, ROOM_R + 0.25, WALL_H, 48, 1, true, Math.PI / 2 + A0, A1 - A0), 0xf3dcb8, [0, WALL_H / 2, 0]));
  for (const a of [A0, A1]) {
    const [x, z] = onWall(a, -0.12);
    parts.push(part(G.rboxSoft, 0xf3dcb8, [x, WALL_H / 2, z], [0, faceIn(a) + Math.PI / 2, 0], [0.4, WALL_H, 0.4]));
  }
  // Ahşap kirişler
  for (let i = 0; i <= 8; i++) {
    const a = A0 + ((A1 - A0) * i) / 8;
    const [x, z] = onWall(a, 0.12);
    parts.push(part(G.rbox, WOOD, [x, WALL_H / 2, z], [0, faceIn(a), 0], [0.22, WALL_H, 0.12]));
  }
  // Süpürgelik
  const baseGeo = insideOut(new THREE.CylinderGeometry(ROOM_R - 0.08, ROOM_R - 0.08, 0.35, 48, 1, true, Math.PI / 2 + A0, A1 - A0));
  parts.push(part(baseGeo, WOOD_DARK, [0, 0.17, 0]));
  // Duvar tepesi: mantar şapka kenarı (benekli)
  const capRim = new THREE.TorusGeometry(ROOM_R + 0.1, 0.42, 8, 40, A1 - A0);
  parts.push(part(capRim, CAP, [0, WALL_H + 0.15, 0], [-Math.PI / 2, 0, A0], [1, 1, 0.9]));
  for (let i = 0; i < 11; i++) {
    const a = A0 + ((A1 - A0) * (i + 0.5)) / 11;
    const [x, z] = onWall(a, -0.15);
    parts.push(part(G.sphereLow, 0xfff8ec, [x, WALL_H + 0.45, z], [0, 0, 0], [0.16, 0.07, 0.16]));
  }

  // --- Yuvarlak pencereler (dışarıda yeşillik ve gökyüzü) ---
  for (const [a, y, s] of [[Math.PI / 2, 2.0, 0.85], [0.22 * Math.PI, 1.9, 0.6], [0.95 * Math.PI, 2.05, 0.55]] as const) {
    const [x, z] = onWall(a, 0.12);
    const rot: [number, number, number] = [0, faceIn(a), 0];
    parts.push(part(G.torus, WOOD, [x, y, z], rot, [s, s, 0.9]));
    const [gx, gz] = onWall(a, 0.06);
    const n = new THREE.Vector3(-Math.cos(a), 0, Math.sin(a));
    glow.push(part(G.cylinder, 0xc8f2ff, [gx, y, gz], alignY(n), [s * 0.96, 0.02, s * 0.96]));
    // Pencereden görünen tepeler
    glow.push(part(G.sphereLow, 0x9be07c, [gx - n.x * 0.02, y - s * 0.55, gz - n.z * 0.02], alignY(n), [s * 0.85, 0.03, s * 0.35]));
    parts.push(part(G.rbox, WOOD, [x + n.x * 0.03, y, z + n.z * 0.03], rot, [s * 1.9, 0.06, 0.05]));
    parts.push(part(G.rbox, WOOD, [x + n.x * 0.03, y, z + n.z * 0.03], rot, [0.06, s * 1.9, 0.05]));
    // Pencere önü saksılar
    const [bx, bz] = onWall(a, 0.35);
    parts.push(part(G.rbox, WOOD_DARK, [bx, y - s - 0.12, bz], rot, [s * 2.2, 0.1, 0.45]));
    for (let i = -1; i <= 1; i++) {
      const px = bx + Math.cos(faceIn(a)) * i * s * 0.65;
      const pz = bz - Math.sin(faceIn(a)) * i * s * 0.65;
      parts.push(part(G.cylinder, [0xe8916a, 0x8fd3ff, 0xffc4dd][(i + 1) % 3], [px, y - s + 0.02, pz], [0, 0, 0], [0.11, 0.2, 0.11]));
      parts.push(part(G.sphereLow, 0x63c25a, [px, y - s + 0.17, pz], [0, 0, 0], [0.13, 0.12, 0.13]));
      parts.push(part(G.sphereLow, [0xff8fb8, 0xffd45c, 0xffffff][(i + 1) % 3], [px, y - s + 0.28, pz], [0, 0, 0], 0.06));
    }
  }

  // --- Dedeyle Nine'nin fotoğrafı ---
  const photoA = 0.68 * Math.PI;
  const [phx, phz] = onWall(photoA, 0.14);
  parts.push(part(G.rboxSoft, WOOD_DARK, [phx, 2.15, phz], [0, faceIn(photoA), 0], [1.25, 1.02, 0.1]));
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.82), new THREE.MeshBasicMaterial({ map: photoTexture() }));
  const [ppx, ppz] = onWall(photoA, 0.21);
  photo.position.set(ppx, 2.15, ppz);
  photo.rotation.y = faceIn(photoA);
  scene.add(photo);

  // --- Raf ve kavanozlar (sağ arka) ---
  const shelfA = 0.33 * Math.PI;
  for (const y of [1.35, 2.15]) {
    const [sx, sz] = onWall(shelfA, 0.35);
    parts.push(part(G.rbox, WOOD, [sx, y, sz], [0, faceIn(shelfA), 0], [1.6, 0.08, 0.45]));
    const jars = [0xffb3c7, 0xbfe8a0, 0xffe08a, 0xc9b6ff];
    for (let i = 0; i < 4; i++) {
      const o = (i - 1.5) * 0.36;
      const jx = sx + Math.cos(faceIn(shelfA)) * o, jz = sz - Math.sin(faceIn(shelfA)) * o;
      const h = 0.22 + r() * 0.14;
      parts.push(part(G.cylinder, jars[(i + (y > 2 ? 2 : 0)) % 4], [jx, y + 0.04 + h / 2, jz], [0, 0, 0], [0.12, h, 0.12]));
      parts.push(part(G.cylinder, 0xfff3e0, [jx, y + 0.06 + h, jz], [0, 0, 0], [0.13, 0.05, 0.13]));
    }
  }

  // --- Soba (sol arka) ---
  const stoveA = 0.86 * Math.PI;
  const [stx, stz] = onWall(stoveA, 1.05);
  parts.push(part(G.sphere, 0x5b6b73, [stx, 0.75, stz], [0, 0, 0], [0.62, 0.6, 0.62]));
  parts.push(part(G.cylinder, 0x4a5860, [stx, 0.22, stz], [0, 0, 0], [0.5, 0.2, 0.5]));
  parts.push(part(G.cylinder, 0x4a5860, [stx, 1.35, stz], [0, 0, 0], [0.3, 0.2, 0.3]));
  parts.push(part(G.cylinder, 0x5b6b73, [stx, 2.4, stz], [0, 0, 0], [0.13, 2.1, 0.13]));
  const sn = new THREE.Vector3(stx, 0, stz).normalize().negate();
  glow.push(part(G.cylinder, 0xffa94d, [stx + sn.x * 0.58, 0.7, stz + sn.z * 0.58], alignY(sn), [0.24, 0.03, 0.2]));
  parts.push(part(G.torus, 0x3c474d, [stx + sn.x * 0.6, 0.7, stz + sn.z * 0.6], [0, Math.atan2(sn.x, sn.z), 0], [0.26, 0.24, 0.6]));
  // Odun yığını
  for (let i = 0; i < 5; i++) {
    const ox = stx + sn.x * 0.4 + (i % 3) * 0.22 - 1.0, oz = stz + sn.z * 0.4 + 0.6;
    parts.push(part(G.cylinderLow, WOOD, [ox, 0.12 + Math.floor(i / 3) * 0.2, oz], [Math.PI / 2, 0.4, 0], [0.1, 0.6, 0.1]));
    parts.push(part(G.cylinderLow, 0xf1c98f, [ox + 0.12, 0.12 + Math.floor(i / 3) * 0.2, oz + 0.27], [Math.PI / 2, 0.4, 0], [0.09, 0.02, 0.09]));
  }
  obstacles.push({ x: stx, z: stz, r: 0.8 });

  // --- Koltuk ve örgü sepeti ---
  const ax = -3.3, az = -1.6;
  const ach = merge([
    part(G.rboxSoft, 0x7cc97a, [0, 0.35, 0], [0, 0, 0], [1.2, 0.5, 1.0]),
    part(G.rboxSoft, 0x7cc97a, [0, 0.95, -0.42], [0, 0, 0], [1.2, 1.1, 0.3]),
    part(G.capsuleLow, 0x6ab868, [0.6, 0.65, 0], [Math.PI / 2, 0, 0], [0.16, 0.7, 0.16]),
    part(G.capsuleLow, 0x6ab868, [-0.6, 0.65, 0], [Math.PI / 2, 0, 0], [0.16, 0.7, 0.16]),
    part(G.rboxSoft, 0xffc4dd, [0, 0.65, 0.05], [0, 0, 0], [0.9, 0.18, 0.8]),
    part(G.sphereLow, 0xfff3e0, [0.25, 0.95, -0.2], [0.3, 0, 0.3], [0.25, 0.2, 0.08]),
  ]);
  const chair = vcMesh(tagWood(ach), vc());
  chair.position.set(ax, 0, az);
  chair.rotation.y = 0.9;
  scene.add(chair);
  obstacles.push({ x: ax, z: az, r: 0.85 });
  parts.push(part(G.cylinder, 0xd9a066, [ax + 1.0, 0.18, az - 0.6], [0, 0, 0], [0.28, 0.36, 0.28]));
  parts.push(part(G.sphereLow, 0xff8fa3, [ax + 0.95, 0.42, az - 0.62], [0, 0, 0], 0.14));
  parts.push(part(G.sphereLow, 0x8fd3ff, [ax + 1.12, 0.4, az - 0.52], [0, 0, 0], 0.12));
  parts.push(part(G.cylinderLow, 0xe8d0b0, [ax + 1.02, 0.55, az - 0.6], [0.4, 0, 0.3], [0.015, 0.5, 0.015]));

  // --- Yuvarlak halı ---
  parts.push(part(DISC, 0xffb3c7, [0, 0.03, 1.0], [0, 0, 0], [2.3, 0.04, 2.0]));
  parts.push(part(DISC, 0xfff3e0, [0, 0.05, 1.0], [0, 0, 0], [1.8, 0.04, 1.55]));
  parts.push(part(DISC, 0x9fe0a0, [0, 0.07, 1.0], [0, 0, 0], [1.2, 0.04, 1.0]));

  // --- Çay masası, demlik, fincanlar; mantar tabureler ---
  const tx = -2.5, tz = 1.2;
  parts.push(part(G.cylinder, WOOD, [tx, 0.78, tz], [0, 0, 0], [0.85, 0.1, 0.85]));
  parts.push(part(G.cylinder, WOOD_DARK, [tx, 0.4, tz], [0, 0, 0], [0.12, 0.75, 0.12]));
  parts.push(part(G.cylinder, WOOD_DARK, [tx, 0.04, tz], [0, 0, 0], [0.45, 0.08, 0.45]));
  parts.push(part(G.cylinder, 0xfff3e0, [tx, 0.84, tz], [0, 0, 0], [0.7, 0.02, 0.7]));
  parts.push(part(G.sphere, 0x8fd3ff, [tx, 1.05, tz], [0, 0, 0], [0.22, 0.2, 0.22]));
  parts.push(part(G.sphereLow, 0xfff3e0, [tx, 1.26, tz], [0, 0, 0], 0.06));
  parts.push(part(G.capsuleLow, 0x8fd3ff, [tx + 0.24, 1.08, tz], [0, 0, -0.9], [0.04, 0.16, 0.04]));
  parts.push(part(G.torus, 0x8fd3ff, [tx - 0.22, 1.05, tz], [0, 0, 0], [0.09, 0.09, 0.4]));
  for (const [cx, cz] of [[0.42, 0.25], [-0.3, -0.4]]) {
    parts.push(part(G.cylinder, 0xffffff, [tx + cx, 0.9, tz + cz], [0, 0, 0], [0.09, 0.1, 0.09]));
    parts.push(part(G.cylinder, 0xc48a5a, [tx + cx, 0.95, tz + cz], [0, 0, 0], [0.075, 0.01, 0.075]));
  }
  // Teraryum
  const terr = new THREE.Mesh(HEMI, toon(0xdff6ff, { rim: 0.6, opacity: 0.35 }));
  terr.scale.setScalar(0.26);
  terr.position.set(tx - 0.2, 0.86, tz + 0.38);
  parts.push(part(G.cylinder, WOOD_DARK, [tx - 0.2, 0.86, tz + 0.38], [0, 0, 0], [0.27, 0.03, 0.27]));
  tinyMushroom(parts, tx - 0.25, tz + 0.38, 0.45, 0xc9a7ff, 0.87);
  tinyMushroom(parts, tx - 0.12, tz + 0.32, 0.32, 0xff8a5c, 0.87);
  scene.add(terr);
  obstacles.push({ x: tx, z: tz, r: 0.9 });
  // Mantar tabureler
  for (const [sx, sz, c] of [[tx + 1.15, tz + 0.35, 0xff8a5c], [tx - 0.3, tz + 1.15, 0xc9a7ff]] as const) {
    tinyMushroom(parts, sx, sz, 1.6, c);
    obstacles.push({ x: sx, z: sz, r: 0.35 });
  }

  // --- Sera yatakları (sağ duvar boyunca) ---
  for (const a of [-0.06 * Math.PI, 0.08 * Math.PI]) {
    const [bx, bz] = onWall(a, 0.85);
    const rot: [number, number, number] = [0, faceIn(a), 0];
    parts.push(part(G.rboxSoft, WOOD, [bx, 0.35, bz], rot, [1.9, 0.7, 0.9]));
    parts.push(part(G.rboxSoft, 0x6b4a33, [bx, 0.7, bz], rot, [1.7, 0.08, 0.7]));
    for (let i = 0; i < 4; i++) {
      const o = (i - 1.5) * 0.42;
      const px = bx + Math.cos(faceIn(a)) * o, pz = bz - Math.sin(faceIn(a)) * o;
      if (i % 2) {
        // domates fidesi
        parts.push(part(G.cylinderLow, 0x6aa84f, [px, 1.05, pz], [0, 0, 0], [0.03, 0.7, 0.03]));
        parts.push(part(G.sphereLow, 0x63c25a, [px, 1.2, pz], [0, 0, 0], [0.22, 0.28, 0.22]));
        parts.push(part(G.sphereLow, 0xff5e5e, [px + 0.12, 1.05, pz + 0.1], [0, 0, 0], 0.09));
        parts.push(part(G.sphereLow, 0xff7b5e, [px - 0.1, 1.2, pz + 0.12], [0, 0, 0], 0.08));
      } else {
        // marul
        parts.push(part(G.sphereLow, 0x9be07c, [px, 0.86, pz], [0, 0, 0], [0.22, 0.16, 0.22]));
        parts.push(part(G.sphereLow, 0x7ed46a, [px, 0.92, pz], [0, 0, 0], [0.14, 0.12, 0.14]));
      }
    }
    obstacles.push({ x: bx, z: bz, r: 0.95 });
  }

  // --- Nine'nin saksı tezgâhı (arka orta) ---
  const wbA = 0.55 * Math.PI;
  const [wbx, wbz] = onWall(wbA, 0.75);
  const wbRot: [number, number, number] = [0, faceIn(wbA), 0];
  parts.push(part(G.rboxSoft, WOOD, [wbx, 0.85, wbz], wbRot, [1.8, 0.12, 0.7]));
  for (const o of [-0.75, 0.75]) {
    const lx = wbx + Math.cos(faceIn(wbA)) * o, lz = wbz - Math.sin(faceIn(wbA)) * o;
    parts.push(part(G.rbox, WOOD_DARK, [lx, 0.42, lz], wbRot, [0.1, 0.84, 0.55]));
  }
  // Sulama kabı
  parts.push(part(G.cylinder, 0x8fd3ff, [wbx + 0.5, 1.08, wbz + 0.1], [0, 0, 0], [0.17, 0.32, 0.17]));
  parts.push(part(G.capsuleLow, 0x8fd3ff, [wbx + 0.76, 1.12, wbz + 0.15], [0, 0, -1.0], [0.03, 0.22, 0.03]));
  parts.push(part(G.torus, 0x6fb6e0, [wbx + 0.45, 1.3, wbz + 0.1], [0, 0, 0], [0.12, 0.1, 0.4]));
  // Fide saksıları
  for (let i = 0; i < 3; i++) {
    const px = wbx - 0.6 + i * 0.32, pz = wbz;
    parts.push(part(G.cylinder, 0xe8916a, [px, 1.0, pz], [0, 0, 0], [0.11, 0.18, 0.11]));
    parts.push(part(G.sphereLow, 0x8fe07a, [px, 1.14, pz], [0, 0, 0], [0.1, 0.07, 0.1]));
  }
  obstacles.push({ x: wbx, z: wbz, r: 0.85 });

  // --- Saksı bitkileri ---
  pottedPlant(parts, -4.4, 2.4, 1.6, 0xe8916a, r);
  pottedPlant(parts, 4.2, 2.6, 1.4, 0x8fd3ff, r, 0xffd45c);
  pottedPlant(parts, -1.6, 4.4, 0.9, 0xffc4dd, r, 0xff8fb8);
  pottedPlant(parts, 1.6, 4.4, 0.9, 0xc9e8a0, r, 0xffffff);
  for (const [x, z, rad] of [[-4.4, 2.4, 0.5], [4.2, 2.6, 0.45], [-1.6, 4.4, 0.3], [1.6, 4.4, 0.3]] as const) obstacles.push({ x, z, r: rad });
  // Büyük mantar lamba
  tinyMushroom(parts, 3.0, -3.7, 3.2, 0xffb347);
  glow.push(part(G.sphereLow, 0xfff0b0, [3.0, 0.75, -3.7], [0, 0, 0], [0.2, 0.06, 0.2]));
  obstacles.push({ x: 3.0, z: -3.7, r: 0.5 });

  // --- Asılı bitkiler ---
  hangingPlant(parts, -2.0, -3.6, 2.8, r);
  hangingPlant(parts, 2.0, -4.6, 2.9, r);
  hangingPlant(parts, 4.2, -1.0, 2.7, r);
  hangingPlant(parts, -4.4, -0.6, 2.75, r);

  // --- Peri ışıkları: duvar tepesinde sarkan zincir ---
  const bulbs = [0xfff3a0, 0xffc4dd, 0xc8f2ff, 0xd8ffb0];
  const N = 26;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const a = A0 + 0.05 + (A1 - A0 - 0.1) * t;
    const sag = Math.abs(Math.sin(t * Math.PI * 6)) * 0.3;
    const [x, z] = onWall(a, 0.25);
    glow.push(part(G.sphereLow, bulbs[i % 4], [x, WALL_H - 0.25 - sag, z], [0, 0, 0], 0.07));
  }

  // --- Kapı paspası ve çıkış ---
  parts.push(part(G.rboxSoft, 0xff9e7a, [0, 0.06, 5.3], [0, 0, 0], [1.5, 0.06, 0.8]));
  parts.push(part(G.rboxSoft, 0xffd0a8, [0, 0.09, 5.3], [0, 0, 0], [1.15, 0.03, 0.5]));
  // Zeminde minik mantarlar (köşelerde)
  for (const [x, z, c] of [[-5.0, 0.2, 0xc9a7ff], [5.1, 0.4, 0xff8a5c], [-3.6, 3.9, 0xff5d5d], [3.4, 4.0, 0xffb347]] as const) {
    tinyMushroom(parts, x, z, 1.0, c);
  }

  const room = vcMesh(tagWood(merge(parts)), vc());
  room.castShadow = true;
  room.receiveShadow = true;
  scene.add(room);
  const glowMesh = new THREE.Mesh(merge(glow), new THREE.MeshBasicMaterial({ vertexColors: true }));
  scene.add(glowMesh);

  // --- Nine ---
  const nine = new Nine();
  nine.root.position.copy(NINE_POS);
  scene.add(nine.root);
  obstacles.push({ x: NINE_POS.x, z: NINE_POS.z, r: 0.5 });

  // --- Işıklar: sıcak, akşamüstü havası ---
  scene.add(new ContactShadows(0x6e5648).mesh); // karakterlerin ayak altı gölgesi
  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x8a6a4a, 1.35));
  const sun = new THREE.DirectionalLight(0xffe6c4, 1.25);
  sun.position.set(3, 10, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const sc = sun.shadow.camera;
  sc.left = -8; sc.right = 8; sc.top = 8; sc.bottom = -8; sc.near = 1; sc.far = 30;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  const stoveLight = new THREE.PointLight(0xffa04a, 4, 5, 2);
  stoveLight.position.set(stx + sn.x * 1.1, 1.0, stz + sn.z * 1.1);
  const lampLight = new THREE.PointLight(0xffd59a, 3, 6, 2);
  lampLight.position.set(3.0, 0.55, -3.1);
  scene.add(stoveLight, lampLight);

  // --- Ateş böcekleri ---
  const flyMat = new THREE.MeshBasicMaterial({ color: 0xfff7a8, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const flies: { m: THREE.Mesh; base: THREE.Vector3; ph: number }[] = [];
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(G.sphereLow, flyMat);
    m.scale.setScalar(0.05);
    const a = r() * Math.PI * 2, d = 1 + r() * 4;
    const base = new THREE.Vector3(Math.cos(a) * d, 1.2 + r() * 1.8, Math.sin(a) * d * 0.8 - 0.8);
    flies.push({ m, base, ph: r() * 10 });
    scene.add(m);
  }

  return {
    scene,
    nine,
    obstacles,
    sun,
    update(time: number, dt: number) {
      for (const f of flies) {
        const t = time * 0.6 + f.ph;
        f.m.position.set(f.base.x + Math.sin(t) * 0.6, f.base.y + Math.sin(t * 1.7) * 0.3, f.base.z + Math.cos(t * 0.8) * 0.5);
        f.m.scale.setScalar(0.035 + Math.max(0, Math.sin(t * 3)) * 0.035);
      }
      stoveLight.intensity = 4 + Math.sin(time * 9) * 0.5 + Math.sin(time * 23) * 0.3;
      nine.update(dt, time);
    },
  };
}
