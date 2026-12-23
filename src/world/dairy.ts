import * as THREE from 'three';
import { ContactShadows } from '../render/contact';
import { addOutlines } from '../render/rig';
import { tagWood } from '../render/surfaces';
import { ease, squash, tweenOn } from '../core/tween';
import { COWS, type CowDef } from '../data/animals';
import type { CowPhase } from '../game/rules';
import { G, merge, part, seeded, vcMesh } from '../render/build';
import { toon } from '../render/toon';
import type { Obstacle } from './environment';

/**
 * Mandıra iç mekânı: sıcak, ahşap bir ahır. Kamera tarafı (güney) açık "kesit" duvar.
 * Ortada yürüme koridoru, iki yanda üçer bölme; inekler koridora bakar.
 */
export const DAIRY_ENTRY = new THREE.Vector3(0, 0, 3.2);
export const DAIRY_EXIT = new THREE.Vector3(0, 0, 4.4);
/** Oyuncunun yürüyebildiği koridor. */
export const AISLE = { minX: -2.45, maxX: 2.45, minZ: -3.7, maxZ: 4.6 };

const STALL_X = 4.05;
const STALL_Z = [2.1, -0.3, -2.7];
/** Bölme dizini → konum: 0 batı-ön, 1 doğu-ön, 2 batı-orta... (kapıya en yakın olanlar önce). */
export const COW_SPOTS: { x: number; z: number; side: number }[] = COWS.map((_, i) => {
  const side = i % 2 === 0 ? -1 : 1;
  return { x: side * STALL_X, z: STALL_Z[Math.floor(i / 2)], side };
});
/** Sağmak / satın almak için oyuncunun durduğu yer (bölmenin koridor tarafı). */
export const COW_FRONT: THREE.Vector3[] = COW_SPOTS.map((s) => new THREE.Vector3(s.side * 2.2, 0, s.z));

const WOOD = 0xd8a46a;
const WOOD_DARK = 0xa8703f;
const WOOD_LIGHT = 0xeec08a;
const RED = 0xe8594f;
const RED_DARK = 0xc8463e;
const CREAM = 0xfff1d6;
const HAY = 0xf6d36b;
const HAY_DARK = 0xe0b84a;

const vc = () => toon(0xffffff, { vertexColors: true, rim: 0.2 });

function nameTexture(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 96;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff6e6';
  g.beginPath();
  g.roundRect(6, 6, 244, 84, 30);
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = '#c68a52';
  g.stroke();
  g.fillStyle = '#7a4a2a';
  g.font = '700 46px Fredoka, system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 52);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Saman yığını (boş bölmeler ve süs). */
function hayPile(parts: THREE.BufferGeometry[], x: number, z: number, s: number, r: () => number): void {
  parts.push(part(G.sphere, HAY, [x, 0.05, z], [0, r() * 3, 0], [0.75 * s, 0.4 * s, 0.6 * s]));
  for (let i = 0; i < 6; i++) {
    const a = r() * Math.PI * 2;
    parts.push(part(G.rbox, i % 2 ? HAY_DARK : HAY, [x + Math.cos(a) * 0.5 * s, 0.25 * s, z + Math.sin(a) * 0.4 * s], [r(), r() * 3, r()], [0.04, 0.04, 0.4 * s]));
  }
}

/** Sevimli, yuvarlak bir inek. Koridora bakar, geviş getirir, kuyruğunu sallar. */
export class CowView {
  readonly root = new THREE.Group();
  private bob = new THREE.Group();
  private head = new THREE.Group();
  private jaw = new THREE.Group();
  private tail = new THREE.Group();
  private bell: THREE.Mesh;
  private baseFacing: number;
  private lookYaw = 0;
  private phase: number;
  private shown = false;

  constructor(readonly index: number, def: CowDef = COWS[index]) {
    const mat = vc();
    const r = seeded(77 + index * 13);
    this.phase = r() * 10;
    const body: THREE.BufferGeometry[] = [
      part(G.rboxSoft, def.body, [0, 0.95, 0], [0, 0, 0], [0.98, 0.86, 1.55]),
      // Göbek ve meme
      part(G.sphere, 0xffc4d0, [0, 0.5, -0.32], [0, 0, 0], [0.26, 0.16, 0.24]),
    ];
    for (const [x, z] of [[-0.09, -0.4], [0.09, -0.4], [-0.09, -0.24], [0.09, -0.24]]) {
      body.push(part(G.cylinderLow, 0xff9eb5, [x, 0.36, z], [0, 0, 0], [0.035, 0.12, 0.035]));
    }
    // Bacaklar ve toynaklar
    for (const [x, z] of [[-0.3, 0.52], [0.3, 0.52], [-0.3, -0.52], [0.3, -0.52]]) {
      body.push(part(G.cylinder, def.body, [x, 0.36, z], [0, 0, 0], [0.13, 0.62, 0.13]));
      body.push(part(G.cylinder, 0x6a4a3a, [x, 0.07, z], [0, 0, 0], [0.145, 0.14, 0.145]));
    }
    // Benekler: gövdenin yanlarında ve sırtında yassı lekeler
    const spots = 5 + Math.floor(r() * 3);
    for (let i = 0; i < spots; i++) {
      const side = i % 3 === 2 ? 0 : i % 2 ? 1 : -1;
      const z = -0.55 + r() * 1.1;
      if (side === 0) body.push(part(G.sphereLow, def.spots, [(r() - 0.5) * 0.4, 1.39, z], [0, r() * 3, 0], [0.22 + r() * 0.12, 0.03, 0.2 + r() * 0.1]));
      else body.push(part(G.sphereLow, def.spots, [side * 0.495, 0.95 + (r() - 0.5) * 0.4, z], [r() * 0.5, 0, 0], [0.03, 0.17 + r() * 0.1, 0.2 + r() * 0.12]));
    }
    // Tasma
    body.push(part(G.torus, 0xff6b6b, [0, 1.05, 0.72], [0.35, 0, 0], [0.4, 0.38, 0.5]));

    // Kafa
    const h: THREE.BufferGeometry[] = [
      part(G.rboxSoft, def.body, [0, 0, 0], [0, 0, 0], [0.64, 0.58, 0.56]),
      part(G.sphereLow, def.spots, [0.16, 0.2, 0.12], [0, 0, 0.3], [0.17, 0.12, 0.2]),
    ];
    for (const s of [-1, 1]) {
      // Gözler
      h.push(part(G.sphereLow, 0x3a2a30, [s * 0.17, 0.07, 0.27], [0, 0, 0], [0.055, 0.07, 0.03]));
      h.push(part(G.sphereLow, 0xffffff, [s * 0.17 + 0.016, 0.1, 0.295], [0, 0, 0], 0.018));
      // Kulaklar
      h.push(part(G.sphereLow, def.body, [s * 0.42, 0.1, -0.02], [0, 0, s * 0.5], [0.17, 0.07, 0.1]));
      h.push(part(G.sphereLow, 0xffb3c7, [s * 0.42, 0.11, 0.02], [0, 0, s * 0.5], [0.11, 0.04, 0.05]));
      // Boynuzlar
      h.push(part(G.cone, 0xfff3d6, [s * 0.2, 0.37, -0.04], [0, 0, -s * 0.35], [0.06, 0.18, 0.06]));
      // Yanaklar
      h.push(part(G.sphereLow, 0xff9eae, [s * 0.25, -0.06, 0.27], [0, 0, 0], [0.07, 0.04, 0.02]));
    }
    // Perçem
    for (let i = 0; i < 3; i++) h.push(part(G.sphereLow, def.spots, [(i - 1) * 0.07, 0.31, 0.12], [0, 0, 0], [0.07, 0.06, 0.06]));
    this.head.add(vcMesh(merge(h), mat));
    // Burun (geviş getirirken oynar)
    this.jaw.add(vcMesh(merge([
      part(G.rboxSoft, 0xffb8c6, [0, 0, 0], [0, 0, 0], [0.5, 0.3, 0.26]),
      part(G.sphereLow, 0x8a4a5a, [-0.1, 0.03, 0.13], [0, 0, 0], [0.04, 0.05, 0.02]),
      part(G.sphereLow, 0x8a4a5a, [0.1, 0.03, 0.13], [0, 0, 0], [0.04, 0.05, 0.02]),
      part(G.torus, 0x8a4a5a, [0, -0.08, 0.13], [0, 0, Math.PI], [0.06, 0.04, 0.03]),
    ]), mat));
    this.jaw.position.set(0, -0.16, 0.3);
    this.head.add(this.jaw);
    this.head.position.set(0, 1.42, 0.82);

    // Çan (boyunda sallanır)
    this.bell = vcMesh(merge([
      part(G.cylinder, 0xffc93c, [0, -0.06, 0], [0, 0, 0], [0.09, 0.14, 0.09]),
      part(G.sphereLow, 0xffc93c, [0, 0.01, 0], [0, 0, 0], [0.09, 0.06, 0.09]),
      part(G.sphereLow, 0x8a5a36, [0, -0.15, 0], [0, 0, 0], 0.035),
    ]), mat);
    this.bell.position.set(0, 0.78, 0.98);

    // Kuyruk
    this.tail.add(vcMesh(merge([
      part(G.cylinderLow, def.body, [0, -0.3, 0], [0, 0, 0], [0.035, 0.6, 0.035]),
      part(G.sphereLow, def.spots, [0, -0.62, 0], [0, 0, 0], [0.08, 0.12, 0.08]),
    ]), mat));
    this.tail.position.set(0, 1.25, -0.78);
    this.tail.rotation.x = -0.25;

    this.bob.add(vcMesh(merge(body), mat), this.head, this.bell, this.tail);
    this.root.add(this.bob);
    this.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
    const s = COW_SPOTS[index];
    this.root.position.set(s.x, 0, s.z);
    this.baseFacing = s.side < 0 ? Math.PI / 2 : -Math.PI / 2;
    this.root.rotation.y = this.baseFacing;
    this.root.scale.setScalar(0.92);
    this.root.visible = false;
    addOutlines(this.root);
  }

  /** Kafanın dünyadaki konumu (etiket ve parçacıklar için). */
  headWorld(): THREE.Vector3 {
    return this.head.getWorldPosition(new THREE.Vector3());
  }

  udderWorld(): THREE.Vector3 {
    return this.root.localToWorld(new THREE.Vector3(0, 0.5, -0.3));
  }

  setOwned(owned: boolean, animate = false): void {
    if (owned === this.shown) return;
    this.shown = owned;
    this.root.visible = owned;
    if (owned && animate) {
      this.root.scale.setScalar(0.01);
      tweenOn(this.root, 0.6, (v) => this.root.scale.setScalar(Math.max(0.01, v * 0.92)), { ease: ease.outBack });
    }
  }

  /** Sağılınca: zıplar, kafasını sallar. */
  milkFx(): void {
    tweenOn(this.bob, 0.45, (v) => { this.bob.position.y = Math.sin(v * Math.PI) * 0.22; }, {
      ease: ease.linear, done: () => squash(this.bob, 1, 0.12, 0.3),
    });
    tweenOn(this.head, 0.7, (v) => { this.head.rotation.z = Math.sin(v * Math.PI * 3) * 0.22 * (1 - v); }, { ease: ease.linear });
  }

  update(ph: CowPhase | null, time: number, dt: number, player: THREE.Vector3): void {
    if (!this.shown) return;
    const t = time + this.phase;
    // Oyuncu yaklaşınca ona doğru bakar (yalnızca kafa)
    const wp = this.root.position;
    const dx = player.x - wp.x, dz = player.z - wp.z;
    const near = Math.hypot(dx, dz) < 3.4;
    const want = near ? THREE.MathUtils.clamp(Math.atan2(dx, dz) - this.baseFacing, -0.7, 0.7) : Math.sin(t * 0.3) * 0.25;
    let d = want - this.lookYaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.lookYaw += d * Math.min(1, 4 * dt);
    this.head.rotation.y = this.lookYaw;
    // Geviş getirme ve kuyruk
    this.jaw.position.y = -0.16 - Math.max(0, Math.sin(t * 5)) * 0.03;
    this.jaw.rotation.y = Math.sin(t * 5) * 0.08;
    this.tail.rotation.z = Math.sin(t * 1.8) * 0.5 + Math.sin(t * 4.3) * 0.12;
    this.bell.rotation.z = Math.sin(t * 2.6) * 0.18;
    this.head.position.y = 1.42 + Math.sin(t * 1.4) * 0.025;
    // Süt hazırsa kafa hafifçe sevinçle sallanır
    if (ph?.kind === 'ready') this.head.rotation.x = Math.sin(t * 6) * 0.06;
    else this.head.rotation.x *= 0.9;
  }
}

export interface Dairy {
  scene: THREE.Scene;
  cows: CowView[];
  obstacles: Obstacle[];
  update(time: number, dt: number): void;
}

export function buildDairy(): Dairy {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x3b2a20);
  const r = seeded(4242);
  const parts: THREE.BufferGeometry[] = [];
  const glow: THREE.BufferGeometry[] = [];
  const obstacles: Obstacle[] = [];
  const W = 5.8, BACK = -4.7, FRONT = 4.8, H = 3.6;

  // --- Zemin: tahta döşeme + saman serpintisi ---
  parts.push(part(G.rboxSoft, WOOD, [0, -0.12, (BACK + FRONT) / 2], [0, 0, 0], [W * 2 + 0.4, 0.26, FRONT - BACK + 0.2]));
  for (let i = 0; i < 9; i++) {
    const x = -W + 0.65 + i * ((W * 2 - 1.3) / 8);
    parts.push(part(G.rbox, i % 2 ? WOOD_LIGHT : WOOD_DARK, [x, 0.012, 0], [0, 0, 0], [0.04, 0.02, FRONT - BACK - 0.3]));
  }
  // Koridor halısı: samandan yol
  parts.push(part(G.rboxSoft, 0xf0d58a, [0, 0.02, 0.2], [0, 0, 0], [3.4, 0.04, 8.6]));
  for (let i = 0; i < 40; i++) {
    parts.push(part(G.rbox, r() > 0.5 ? HAY : HAY_DARK, [(r() - 0.5) * 3.6, 0.05, -4 + r() * 8.6], [0, r() * 3, 0], [0.04, 0.02, 0.3 + r() * 0.3]));
  }

  // --- Duvarlar ---
  // Arka duvar: kırmızı tahta, beyaz kuşak, iki pencere
  parts.push(part(G.rboxSoft, RED, [0, H / 2, BACK - 0.15], [0, 0, 0], [W * 2 + 0.6, H, 0.3]));
  for (let i = 0; i < 12; i++) {
    const x = -W + 0.5 + i * ((W * 2 - 1) / 11);
    parts.push(part(G.rbox, RED_DARK, [x, H / 2, BACK + 0.01], [0, 0, 0], [0.05, H - 0.2, 0.02]));
  }
  parts.push(part(G.rbox, CREAM, [0, H - 0.15, BACK + 0.02], [0, 0, 0], [W * 2 + 0.4, 0.2, 0.08]));
  parts.push(part(G.rbox, CREAM, [0, 1.0, BACK + 0.02], [0, 0, 0], [W * 2 + 0.4, 0.12, 0.08]));
  for (const x of [-2.4, 2.4]) {
    parts.push(part(G.rboxSoft, CREAM, [x, 2.2, BACK + 0.04], [0, 0, 0], [1.3, 1.1, 0.1]));
    glow.push(part(G.rbox, 0xbfe8ff, [x, 2.2, BACK + 0.1], [0, 0, 0], [1.0, 0.82, 0.02]));
    parts.push(part(G.rbox, CREAM, [x, 2.2, BACK + 0.12], [0, 0, 0], [0.08, 0.82, 0.03]));
    parts.push(part(G.rbox, CREAM, [x, 2.2, BACK + 0.12], [0, 0, 0], [1.0, 0.08, 0.03]));
  }
  // Ortada büyük kalp: çiftliğin simgesi
  parts.push(part(G.sphereLow, 0xff8fa3, [-0.16, 2.75, BACK + 0.05], [0, 0, 0], [0.22, 0.22, 0.05]));
  parts.push(part(G.sphereLow, 0xff8fa3, [0.16, 2.75, BACK + 0.05], [0, 0, 0], [0.22, 0.22, 0.05]));
  parts.push(part(G.cone, 0xff8fa3, [0, 2.48, BACK + 0.05], [Math.PI, 0, 0], [0.36, 0.38, 0.05]));
  // Yan duvarlar
  for (const s of [-1, 1]) {
    parts.push(part(G.rboxSoft, RED, [s * (W + 0.15), H / 2, (BACK + FRONT) / 2], [0, 0, 0], [0.3, H, FRONT - BACK + 0.3]));
    parts.push(part(G.rbox, CREAM, [s * (W - 0.02), H - 0.15, (BACK + FRONT) / 2], [0, 0, 0], [0.08, 0.2, FRONT - BACK]));
    parts.push(part(G.rbox, CREAM, [s * (W - 0.02), 1.6, (BACK + FRONT) / 2], [0, 0, 0], [0.08, 0.12, FRONT - BACK]));
    // Ön köşe direği (kesit kenarı)
    parts.push(part(G.rboxSoft, CREAM, [s * (W + 0.1), H / 2, FRONT], [0, 0, 0], [0.42, H + 0.1, 0.42]));
  }
  // Tavan kirişleri yalnızca arka duvar boyunca (kamerayı kapatmasın)
  parts.push(part(G.rboxSoft, WOOD_DARK, [0, H + 0.05, BACK + 0.3], [0, 0, 0], [W * 2 + 0.4, 0.28, 0.4]));

  // --- Bölmeler: alçak ahşap çitler, yemlik, isim levhası ---
  const fenceZ = [3.35, 0.9, -1.5, -3.95];
  for (const s of [-1, 1]) {
    const xIn = s * 3.0, xOut = s * (W - 0.1);
    for (const z of fenceZ) {
      const cx = (xIn + xOut) / 2, len = Math.abs(xOut - xIn);
      parts.push(part(G.rboxSoft, WOOD_LIGHT, [cx, 0.55, z], [0, 0, 0], [len, 0.14, 0.12]));
      parts.push(part(G.rboxSoft, WOOD_LIGHT, [cx, 1.0, z], [0, 0, 0], [len, 0.14, 0.12]));
      parts.push(part(G.rboxSoft, WOOD, [xIn, 0.6, z], [0, 0, 0], [0.2, 1.2, 0.2]));
      parts.push(part(G.sphereLow, WOOD_LIGHT, [xIn, 1.24, z], [0, 0, 0], 0.13));
      obstacles.push({ x: xIn, z, r: 0.3 });
    }
    // Yemlikler (koridor tarafında, alçak)
    for (const z of STALL_Z) {
      const x = s * 2.82;
      parts.push(part(G.rboxSoft, WOOD_DARK, [x, 0.2, z], [0, 0, 0], [0.42, 0.4, 1.3]));
      parts.push(part(G.rboxSoft, HAY, [x, 0.38, z], [0, 0, 0], [0.32, 0.12, 1.15]));
      for (let k = 0; k < 4; k++) parts.push(part(G.rbox, HAY_DARK, [x + (r() - 0.5) * 0.2, 0.44, z + (r() - 0.5) * 0.9], [r(), r() * 3, r()], [0.03, 0.03, 0.3]));
      obstacles.push({ x, z: z - 0.4, r: 0.32 }, { x, z: z + 0.4, r: 0.32 });
    }
  }
  // İsim levhaları (her bölmenin arka duvarında)
  COW_SPOTS.forEach((sp, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.47), new THREE.MeshBasicMaterial({ map: nameTexture(COWS[i].name), transparent: true }));
    m.position.set(sp.side * (W - 0.08), 2.3, sp.z);
    m.rotation.y = -sp.side * Math.PI / 2;
    scene.add(m);
  });

  // --- Süsler: saman balyaları, süt güğümleri, kova, fener ---
  const bale = (x: number, y: number, z: number, ry = 0) => {
    parts.push(part(G.rboxSoft, HAY, [x, y + 0.3, z], [0, ry, 0], [1.0, 0.6, 0.62]));
    parts.push(part(G.rbox, 0xc68a52, [x, y + 0.3, z], [0, ry, 0], [1.01, 0.06, 0.64]));
    parts.push(part(G.rbox, 0xc68a52, [x, y + 0.3, z], [0, ry + Math.PI / 2, 0], [0.64, 0.06, 0.06]));
  };
  bale(-1.4, 0, -4.05);
  bale(-0.5, 0, -4.1, 0.1);
  bale(-0.95, 0.6, -4.05, -0.05);
  obstacles.push({ x: -1.0, z: -4.0, r: 0.75 });
  const can = (x: number, z: number, s = 1) => {
    parts.push(part(G.cylinder, 0xd9e6f2, [x, 0.38 * s, z], [0, 0, 0], [0.22 * s, 0.76 * s, 0.22 * s]));
    parts.push(part(G.cylinder, 0xbfd0e0, [x, 0.8 * s, z], [0, 0, 0], [0.14 * s, 0.14 * s, 0.14 * s]));
    parts.push(part(G.cylinder, 0x5aa8ff, [x, 0.9 * s, z], [0, 0, 0], [0.17 * s, 0.06 * s, 0.17 * s]));
    parts.push(part(G.torus, 0xbfd0e0, [x, 0.6 * s, z], [Math.PI / 2, 0, 0], [0.23 * s, 0.23 * s, 0.2 * s]));
  };
  can(1.1, -4.0);
  can(1.6, -3.85, 0.85);
  can(2.0, -4.1, 0.95);
  obstacles.push({ x: 1.55, z: -4.0, r: 0.6 });
  // Kova
  parts.push(part(G.cylinder, 0x9fc4e8, [-2.1, 0.22, 4.1], [0, 0, 0], [0.24, 0.44, 0.24]));
  parts.push(part(G.cylinder, 0xffffff, [-2.1, 0.42, 4.1], [0, 0, 0], [0.2, 0.04, 0.2]));
  parts.push(part(G.torus, 0x6a8aa8, [-2.1, 0.5, 4.1], [0, 0, 0], [0.22, 0.22, 0.3]));
  obstacles.push({ x: -2.1, z: 4.1, r: 0.35 });
  hayPile(parts, 2.1, 4.1, 0.6, r);
  obstacles.push({ x: 2.1, z: 4.1, r: 0.4 });
  // Fenerler (arka duvarda)
  for (const x of [-4.2, 0, 4.2]) {
    parts.push(part(G.rbox, 0x5a3b28, [x, 2.9, BACK + 0.25], [0, 0, 0], [0.06, 0.4, 0.06]));
    parts.push(part(G.cylinder, 0x5a3b28, [x, 2.55, BACK + 0.32], [0, 0, 0], [0.18, 0.06, 0.18]));
    parts.push(part(G.cone, 0x5a3b28, [x, 2.15, BACK + 0.32], [0, 0, 0], [0.2, 0.15, 0.2]));
    glow.push(part(G.cylinder, 0xffe08a, [x, 2.33, BACK + 0.32], [0, 0, 0], [0.13, 0.32, 0.13]));
  }
  // Kapı paspası
  parts.push(part(G.rboxSoft, 0xff9e7a, [0, 0.06, 4.55], [0, 0, 0], [1.5, 0.06, 0.6]));
  parts.push(part(G.rboxSoft, 0xffd0a8, [0, 0.09, 4.55], [0, 0, 0], [1.15, 0.03, 0.36]));

  // Boş bölmelerde saman yığını (inek gelince gizlenir)
  const piles: THREE.Mesh[] = COW_SPOTS.map((sp) => {
    const pp: THREE.BufferGeometry[] = [];
    hayPile(pp, 0, 0, 1, r);
    const m = vcMesh(tagWood(merge(pp)), vc());
    m.position.set(sp.x, 0, sp.z);
    scene.add(m);
    return m;
  });

  const room = vcMesh(tagWood(merge(parts)), vc());
  room.castShadow = true;
  room.receiveShadow = true;
  scene.add(room);
  scene.add(new THREE.Mesh(merge(glow), new THREE.MeshBasicMaterial({ vertexColors: true })));

  // --- İnekler ---
  const cows = COWS.map((_, i) => new CowView(i));
  for (const c of cows) scene.add(c.root);

  // --- Işıklar: sıcak saman ışığı ---
  scene.add(new ContactShadows(0x6e5648).mesh); // karakterlerin ayak altı gölgesi
  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x8a6a4a, 1.35));
  const sun = new THREE.DirectionalLight(0xffe6c4, 1.3);
  sun.position.set(3, 11, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const sc = sun.shadow.camera;
  sc.left = -8; sc.right = 8; sc.top = 8; sc.bottom = -8; sc.near = 1; sc.far = 30;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  const lamps = [-4.2, 0, 4.2].map((x) => {
    const l = new THREE.PointLight(0xffc870, 3, 6, 2);
    l.position.set(x, 2.3, BACK + 0.9);
    scene.add(l);
    return l;
  });

  // Toz zerreleri: ışıkta süzülen saman tozu
  const dustMat = new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false });
  const dust: { m: THREE.Mesh; base: THREE.Vector3; ph: number }[] = [];
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(G.sphereLow, dustMat);
    const base = new THREE.Vector3((r() - 0.5) * 9, 0.8 + r() * 2.2, -4 + r() * 7);
    dust.push({ m, base, ph: r() * 10 });
    scene.add(m);
  }

  return {
    scene,
    cows,
    obstacles,
    update(time: number) {
      cows.forEach((c, i) => { piles[i].visible = !c.root.visible; });
      lamps.forEach((l, i) => { l.intensity = 3 + Math.sin(time * 3 + i * 2) * 0.25; });
      for (const d of dust) {
        const t = time * 0.4 + d.ph;
        d.m.position.set(d.base.x + Math.sin(t) * 0.5, d.base.y + Math.sin(t * 1.3) * 0.3, d.base.z + Math.cos(t * 0.7) * 0.4);
        d.m.scale.setScalar(0.025 + Math.max(0, Math.sin(t * 2.5)) * 0.025);
      }
    },
  };
}
