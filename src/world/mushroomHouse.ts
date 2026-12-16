import * as THREE from 'three';
import { tagWood } from '../render/surfaces';
import { ease, tweenOn } from '../core/tween';
import { G, merge, part, seeded, vcMesh } from '../render/build';
import { toon } from '../render/toon';
import type { Obstacle } from './environment';
import { HOUSE_POS } from './layout';

/** Üst yarım küre (mantar şapkası, kubbe). */
export const HEMI = new THREE.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2);

const CAP_RED = 0xff5d5d;
const CAP_DARK = 0xe5484f;
const SPOT = 0xfff8ec;
const STEM = 0xfff0d6;
const STEM_SHADE = 0xf3dcb8;
const WOOD = 0xb4794a;
const WOOD_DARK = 0x8a5a36;
const STONE = 0xd9cfc0;

const STEM_H = 3.3;
/** Gövdenin y yüksekliğindeki yarıçapı (alta doğru hafif şişkin). */
export const stemR = (y: number) => 1.72 + 0.22 * Math.cos((y / STEM_H) * Math.PI * 0.9);

const q = new THREE.Quaternion();
const e = new THREE.Euler();
/** Y ekseni verilen normale bakacak şekilde Euler açısı. */
export function alignY(n: THREE.Vector3): [number, number, number] {
  q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n.clone().normalize());
  e.setFromQuaternion(q);
  return [e.x, e.y, e.z];
}

/** Mantar şapkasındaki beyaz benekler. */
export function capSpots(
  parts: THREE.BufferGeometry[], r: () => number, cx: number, cy: number, cz: number,
  rx: number, ry: number, count: number, size: number, color = SPOT,
): void {
  for (let i = 0; i < count; i++) {
    const phi = 0.25 + r() * 1.1; // tepeden uzaklık
    const th = r() * Math.PI * 2;
    const n = new THREE.Vector3(Math.sin(phi) * Math.cos(th) / rx, Math.cos(phi) / ry, Math.sin(phi) * Math.sin(th) / rx);
    const p: [number, number, number] = [cx + Math.sin(phi) * Math.cos(th) * rx, cy + Math.cos(phi) * ry, cz + Math.sin(phi) * Math.sin(th) * rx];
    const s = size * (0.6 + r() * 0.6);
    parts.push(part(G.sphereLow, color, p, alignY(n), [s, s * 0.32, s]));
  }
}

/** Küçük süs mantarı. */
export function tinyMushroom(parts: THREE.BufferGeometry[], x: number, z: number, s: number, cap: number, y = 0): void {
  parts.push(part(G.cylinderLow, STEM, [x, y + 0.18 * s, z], [0, 0, 0], [0.09 * s, 0.36 * s, 0.09 * s]));
  parts.push(part(HEMI, cap, [x, y + 0.32 * s, z], [0, 0, 0], [0.24 * s, 0.2 * s, 0.24 * s]));
  parts.push(part(G.sphereLow, SPOT, [x + 0.08 * s, y + 0.47 * s, z + 0.05 * s], [0, 0, 0], [0.05 * s, 0.025 * s, 0.05 * s]));
}

function windowAt(parts: THREE.BufferGeometry[], theta: number, y: number, size: number): void {
  const rr = stemR(y);
  const x = Math.sin(theta) * rr, z = Math.cos(theta) * rr;
  const rot: [number, number, number] = [0, theta, 0];
  // Çerçeve, cam, haç kayıt
  parts.push(part(G.torus, WOOD, [x, y, z], rot, [size, size, 0.8]));
  parts.push(part(G.cylinder, 0xffe7a0, [x * 0.995, y, z * 0.995], alignY(new THREE.Vector3(Math.sin(theta), 0, Math.cos(theta))), [size * 0.95, 0.06, size * 0.95]));
  const cross = (w: number, h: number) => part(G.rbox, WOOD, [x * 1.01, y, z * 1.01], rot, [w, h, 0.06]);
  parts.push(cross(size * 1.9, 0.07), cross(0.07, size * 1.9));
  // Çiçek saksısı
  const by = y - size - 0.18;
  const bx = Math.sin(theta) * (stemR(by) + 0.18), bz = Math.cos(theta) * (stemR(by) + 0.18);
  parts.push(part(G.rbox, 0xd9905a, [bx, by, bz], rot, [size * 2.3, 0.26, 0.34]));
  const fl = [0xff8fb8, 0xffd45c, 0xffffff, 0xc9a7ff];
  for (let i = 0; i < 4; i++) {
    const o = (i - 1.5) * size * 0.5;
    const fx = bx + Math.cos(theta) * o, fz = bz - Math.sin(theta) * o;
    parts.push(part(G.sphereLow, 0x63c25a, [fx, by + 0.17, fz], [0, 0, 0], [0.14, 0.1, 0.14]));
    parts.push(part(G.sphereLow, fl[i], [fx, by + 0.27, fz], [0, 0, 0], 0.08));
  }
}

/** Kapı geometrisi (menteşe solda; grup kapı kanadıyla birlikte döner). */
function doorGeometry(): THREE.BufferGeometry {
  const w = 1.25, h = 1.35;
  const parts = [
    part(G.rboxSoft, WOOD, [w / 2, h / 2, 0], [0, 0, 0], [w, h, 0.14]),
    part(G.cylinder, WOOD, [w / 2, h, 0], [Math.PI / 2, 0, 0], [w / 2, 0.14, w / 2]),
    // Tahta çizgiler
    part(G.rbox, WOOD_DARK, [w / 2 - 0.3, h * 0.72, 0.08], [0, 0, 0], [0.04, h * 1.3, 0.03]),
    part(G.rbox, WOOD_DARK, [w / 2 + 0.3, h * 0.72, 0.08], [0, 0, 0], [0.04, h * 1.3, 0.03]),
    // Yuvarlak pencerecik ve kulp
    part(G.torus, WOOD_DARK, [w / 2, h + 0.05, 0.08], [0, 0, 0], [0.2, 0.2, 0.5]),
    part(G.cylinder, 0xffe7a0, [w / 2, h + 0.05, 0.06], [Math.PI / 2, 0, 0], [0.19, 0.04, 0.19]),
    part(G.sphereLow, 0xffd45c, [w - 0.2, 0.75, 0.12], [0, 0, 0], 0.07),
    // Kalp
    part(G.sphereLow, 0xff8fa3, [w / 2 - 0.06, 0.55, 0.09], [0, 0, 0], [0.08, 0.08, 0.03]),
    part(G.sphereLow, 0xff8fa3, [w / 2 + 0.06, 0.55, 0.09], [0, 0, 0], [0.08, 0.08, 0.03]),
    part(G.cone, 0xff8fa3, [w / 2, 0.47, 0.09], [Math.PI, 0, 0], [0.11, 0.12, 0.03]),
  ];
  return merge(parts);
}

export interface MushroomHouse {
  group: THREE.Group;
  obstacles: Obstacle[];
  update(time: number, dt: number): void;
  openDoor(): void;
}

/**
 * Ayrıntılı mantar ev (yer tutucu; Faz 2'de Higgsfield modeliyle değişecek).
 * Kırmızı benekli şapka, yuvarlak kapı ve pencereler, çiçek saksıları, bacadan tüten duman, fenerler.
 */
export function buildMushroomHouse(): MushroomHouse {
  const group = new THREE.Group();
  group.position.copy(HOUSE_POS);
  const r = seeded(77);
  const parts: THREE.BufferGeometry[] = [];

  // Gövde: torna ile hafif şişkin silindir
  const prof: THREE.Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const y = (i / 12) * STEM_H;
    prof.push(new THREE.Vector2(stemR(y), y));
  }
  prof.push(new THREE.Vector2(0.01, STEM_H));
  parts.push(part(new THREE.LatheGeometry(prof, 28), STEM, [0, 0, 0]));
  // Taban: yumuşak taş halka
  parts.push(part(G.torus, STONE, [0, 0.08, 0], [Math.PI / 2, 0, 0], [stemR(0) + 0.05, stemR(0) + 0.05, 0.9]));
  // Gövdedeki tahta çıtalar (ev hissi)
  for (const th of [-1.1, -0.55, 0.55, 1.1, 2.0, -2.0, Math.PI]) {
    const rr = stemR(1.4) + 0.02;
    parts.push(part(G.rbox, STEM_SHADE, [Math.sin(th) * rr, 1.45, Math.cos(th) * rr], [0, th, 0], [0.12, 2.7, 0.06]));
  }

  // Şapka: kubbe + alt kenar + alt yüz (lamel)
  const capY = STEM_H - 0.2;
  const CAP_R = 2.45;
  parts.push(part(HEMI, CAP_RED, [0, capY, 0], [0, 0, 0], [CAP_R, 1.95, CAP_R]));
  parts.push(part(new THREE.TorusGeometry(1, 0.25, 8, 40), CAP_DARK, [0, capY, 0], [Math.PI / 2, 0, 0], [CAP_R - 0.08, CAP_R - 0.08, 1.2]));
  parts.push(part(new THREE.CylinderGeometry(1, 1, 1, 36), 0xffe2c4, [0, capY - 0.1, 0], [0, 0, 0], [CAP_R - 0.05, 0.06, CAP_R - 0.05]));
  // Şapka altındaki lameller
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    parts.push(part(G.rbox, 0xf3cfa8, [Math.cos(a) * (CAP_R * 0.62), capY - 0.13, Math.sin(a) * (CAP_R * 0.62)], [0, -a, 0], [CAP_R * 0.62, 0.03, 0.04]));
  }
  capSpots(parts, r, 0, capY, 0, CAP_R, 1.95, 18, 0.36);

  // Kapı çerçevesi (taş kemer) ve paspas
  const dz = stemR(0.7);
  parts.push(part(G.torus, STONE, [0, 1.35, dz + 0.02], [0, 0, 0], [0.78, 0.78, 0.9]));
  for (const x of [-0.72, 0.72]) parts.push(part(G.rbox, STONE, [x, 0.67, dz + 0.02], [0, 0, 0], [0.2, 1.35, 0.2]));
  parts.push(part(G.rboxSoft, 0xff9e7a, [0, 0.04, dz + 0.75], [0, 0, 0], [1.3, 0.06, 0.7]));
  parts.push(part(G.rboxSoft, 0xffd0a8, [0, 0.07, dz + 0.75], [0, 0, 0], [1.0, 0.03, 0.45]));
  // Kapı üstü tabela
  parts.push(part(G.rboxSoft, WOOD, [0, 2.45, stemR(2.45) + 0.08], [0, 0, 0], [1.1, 0.34, 0.1]));
  parts.push(part(G.sphereLow, 0x7be07c, [-0.3, 2.45, stemR(2.45) + 0.15], [0, 0, 0], [0.12, 0.12, 0.04]));
  parts.push(part(G.sphereLow, 0x7be07c, [0, 2.45, stemR(2.45) + 0.15], [0, 0, 0], [0.12, 0.12, 0.04]));
  parts.push(part(G.sphereLow, 0x7be07c, [0.3, 2.45, stemR(2.45) + 0.15], [0, 0, 0], [0.12, 0.12, 0.04]));

  // Yuvarlak pencereler
  windowAt(parts, -0.95, 1.55, 0.42);
  windowAt(parts, 0.95, 1.55, 0.42);
  windowAt(parts, 2.2, 1.7, 0.36);
  windowAt(parts, -2.2, 1.7, 0.36);
  // Şapkada çatı penceresi
  parts.push(part(G.rboxSoft, CAP_RED, [-0.75, capY + 1.0, 1.35], [-0.55, 0, 0], [0.8, 0.72, 0.62]));
  parts.push(part(G.torus, WOOD, [-0.75, capY + 1.05, 1.68], [-0.55, 0, 0], [0.25, 0.25, 0.7]));
  parts.push(part(G.cylinder, 0xffe7a0, [-0.75, capY + 1.05, 1.65], [Math.PI / 2 - 0.55, 0, 0], [0.23, 0.05, 0.23]));

  // Baca (taş) şapkanın arkasında
  parts.push(part(G.cylinder, STONE, [1.0, capY + 1.5, -0.55], [0, 0, 0.08], [0.28, 1.2, 0.28]));
  parts.push(part(G.cylinder, 0xbfb3a2, [1.05, capY + 2.12, -0.55], [0, 0, 0.08], [0.36, 0.15, 0.36]));

  // Fenerli direkler
  for (const x of [-1.45, 1.45]) {
    parts.push(part(G.cylinderLow, WOOD_DARK, [x, 0.75, dz + 1.0], [0, 0, 0], [0.07, 1.5, 0.07]));
    parts.push(part(G.cone, 0x5a3b28, [x, 1.78, dz + 1.0], [0, 0, 0], [0.2, 0.16, 0.2]));
  }

  // Etraftaki minik mantarlar ve çiçekler
  const caps = [0xff8a5c, 0xc9a7ff, 0xff5d5d, 0xffb347];
  for (let i = 0; i < 12; i++) {
    const a = r() * Math.PI * 2;
    if (Math.cos(a) > 0.82) continue; // kapı önünü boş bırak
    const d = stemR(0) + 0.5 + r() * 1.0;
    tinyMushroom(parts, Math.sin(a) * d, Math.cos(a) * d, 0.7 + r() * 0.9, caps[i % caps.length]);
  }
  for (let i = 0; i < 16; i++) {
    const a = r() * Math.PI * 2;
    if (Math.cos(a) > 0.75) continue;
    const d = stemR(0) + 0.3 + r() * 1.4;
    const x = Math.sin(a) * d, z = Math.cos(a) * d;
    parts.push(part(G.sphereLow, 0x63c25a, [x, 0.12, z], [0, 0, 0], [0.2, 0.14, 0.2]));
    parts.push(part(G.sphereLow, [0xff8fb8, 0xffffff, 0xffd45c][i % 3], [x, 0.25, z], [0, 0, 0], 0.08));
  }
  // Kapıya giden taşlar
  for (let i = 0; i < 3; i++) parts.push(part(G.cylinder, 0xf3e2b8, [0.1 * Math.sin(i * 2), 0.02, dz + 1.6 + i * 0.75], [0, i, 0], [0.42, 0.05, 0.34]));
  // Posta kutusu
  parts.push(part(G.cylinderLow, WOOD_DARK, [2.4, 0.5, 2.6], [0, 0, 0], [0.06, 1.0, 0.06]));
  parts.push(part(G.rboxSoft, 0x5aa8ff, [2.4, 1.08, 2.6], [0, 0, 0], [0.34, 0.3, 0.5]));
  parts.push(part(G.rbox, 0xff6b6b, [2.6, 1.2, 2.5], [0, 0, 0], [0.04, 0.24, 0.1]));

  const body = vcMesh(tagWood(merge(parts)), toon(0xffffff, { vertexColors: true, rim: 0.25 }));
  group.add(body);

  // Kapı kanadı (açılabilir)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-0.625, 0, dz + 0.04);
  const door = vcMesh(tagWood(doorGeometry()), toon(0xffffff, { vertexColors: true }));
  doorPivot.add(door);
  group.add(doorPivot);

  // Fener camları: hafif parlayan
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffe08a });
  const lanterns: THREE.Mesh[] = [];
  for (const x of [-1.45, 1.45]) {
    const l = new THREE.Mesh(G.sphereLow, glowMat);
    l.scale.set(0.16, 0.2, 0.16);
    l.position.set(x, 1.6, dz + 1.0);
    group.add(l);
    lanterns.push(l);
  }

  // Duman bulutçukları
  const smokeMat = toon(0xffffff, { rim: 0.6, transparent: true, opacity: 0.85 });
  const puffs: { m: THREE.Mesh; t: number }[] = [];
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(G.sphereLow, smokeMat);
    group.add(m);
    puffs.push({ m, t: i / 5 });
  }
  const chimneyTop = new THREE.Vector3(1.07, capY + 2.25, -0.55);

  return {
    group,
    obstacles: [
      { x: HOUSE_POS.x, z: HOUSE_POS.z, r: 2.05 },
      { x: HOUSE_POS.x - 1.45, z: HOUSE_POS.z + dz + 1.0, r: 0.15 },
      { x: HOUSE_POS.x + 1.45, z: HOUSE_POS.z + dz + 1.0, r: 0.15 },
      { x: HOUSE_POS.x + 2.4, z: HOUSE_POS.z + 2.6, r: 0.25 },
    ],
    update(time: number, dt: number) {
      for (const p of puffs) {
        p.t = (p.t + dt * 0.22) % 1;
        const k = p.t;
        p.m.position.set(chimneyTop.x + Math.sin(k * 6 + time) * 0.25 + k * 0.6, chimneyTop.y + k * 2.4, chimneyTop.z - k * 0.3);
        p.m.scale.setScalar(0.18 + k * 0.45 * (1 - k * 0.6) + (k > 0.85 ? -(k - 0.85) * 3 : 0));
      }
      const f = 1 + Math.sin(time * 7) * 0.05 + Math.sin(time * 13) * 0.03;
      for (const l of lanterns) l.scale.set(0.16 * f, 0.2 * f, 0.16 * f);
    },
    openDoor() {
      tweenOn(doorPivot, 0.9, (v) => { doorPivot.rotation.y = -Math.sin(v * Math.PI) * 1.4; }, { ease: ease.linear });
    },
  };
}
