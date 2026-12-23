import * as THREE from 'three';
import { ContactShadows } from '../render/contact';
import { COWS } from '../data/animals';
import { glowMesh, roomMesh, seeded, vcMesh } from '../render/build';
import { modelGeo } from '../render/models';
import { Motes } from '../render/motes';
import { toon } from '../render/toon';
import { CowView } from './cow';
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

const vc = () => toon(0xffffff, { vertexColors: true, rim: 0.2 });

/** Bölmenin boş tahtasına yazılan isim (zemin saydam: tahta modelde). */
function nameTexture(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 96;
  const g = c.getContext('2d')!;
  g.fillStyle = '#6b3f24';
  g.font = '700 54px Fredoka, system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 52);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export interface Dairy {
  scene: THREE.Scene;
  cows: CowView[];
  obstacles: Obstacle[];
  update(time: number, dt: number): void;
}

/** Koridordaki eşyanın zemindeki izi (x, z, yarıçap). */
function footprints(): Obstacle[] {
  const o: [number, number, number][] = [
    [-1.45, -4.1, 0.55], [-0.5, -4.1, 0.55], // balyalar
    [1.05, -4.05, 0.4], [1.6, -3.85, 0.4], [2.1, -4.1, 0.4], // güğümler
    [-2.1, 4.1, 0.35], [-2.02, 3.5, 0.28], [2.1, 4.1, 0.45], // kova, tabure, saman
  ];
  for (const s of [-1, 1]) {
    for (const z of [3.35, 0.9, -1.5, -3.95]) o.push([s * 3.0, z, 0.3]); // parmaklık direkleri
    for (const z of STALL_Z) o.push([s * 2.82, z - 0.4, 0.32], [s * 2.82, z + 0.4, 0.32]); // yemlikler
  }
  return o.map(([x, z, r]) => ({ x, z, r }));
}

export function buildDairy(): Dairy {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x3b2a20);
  const r = seeded(4242);
  // Oda, ışık saçanlar (pencere, fener) ve toplamalı ışık huzmeleri: tools/blender/dairy.py
  const beams = glowMesh(modelGeo('da_isin'), { add: true });
  beams.renderOrder = 2;
  scene.add(roomMesh(modelGeo('da_room')), glowMesh(modelGeo('da_glow')), beams);

  // İsimler: bölmenin arkasındaki tahtada, kameraya dönük
  COW_SPOTS.forEach((sp, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.47), new THREE.MeshBasicMaterial({ map: nameTexture(COWS[i].name), transparent: true }));
    m.position.set(sp.side * 4.74, 1.6, sp.z - 1.06);
    m.rotation.x = -0.42;
    m.scale.setScalar(0.9);
    scene.add(m);
  });

  // Boş bölmelerde saman yığını (inek gelince gizlenir)
  const heap = toon(0xffffff, { vertexColors: true, rim: 0.2 });
  const piles: THREE.Mesh[] = COW_SPOTS.map((sp) => {
    const m = vcMesh(modelGeo('da_pile'), heap);
    m.position.set(sp.x, 0, sp.z);
    m.rotation.y = r() * Math.PI * 2;
    scene.add(m);
    return m;
  });

  // --- İnekler ---
  const cows = COW_SPOTS.map((sp, i) => new CowView(i, sp, sp.side < 0 ? Math.PI / 2 : -Math.PI / 2));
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
    const l = new THREE.PointLight(0xffc870, 2.2, 6, 1.6);
    l.position.set(x * 0.9, 2.5, -4.0);
    scene.add(l);
    return l;
  });

  // Toz zerreleri: ışıkta süzülen saman tozu
  scene.add(new Motes(Array.from({ length: 22 }, () => (
    { at: [(r() - 0.5) * 9, 0.8 + r() * 2.2, -4 + r() * 7], around: 0.3 + r() * 0.5, speed: 0.12 + r() * 0.25 }
  )), 0xffe9b0, 0.055, { twinkle: 0.8, alpha: 0.8 }).mesh);

  return {
    scene,
    cows,
    obstacles: footprints(),
    update(time: number) {
      cows.forEach((c, i) => { piles[i].visible = !c.root.visible; });
      lamps.forEach((l, i) => { l.intensity = 2.2 + Math.sin(time * 3 + i * 2) * 0.2; });
      beams.material.color.setScalar(0.92 + Math.sin(time * 0.7) * 0.08);
    },
  };
}
