import * as THREE from 'three';
import { ease, squash, tweenOn } from '../core/tween';
import type { FactoryId } from '../data/factories';
import { G, merge, part, seeded, vcMesh } from '../render/build';
import { toon } from '../render/toon';
import { sign, type Obstacle } from './environment';
import { FACTORY_POS } from './layout';

/**
 * Arka Vadi'deki atölyeler. Kurulmadan önce arsada tabelalı boş bir zemin durur;
 * kurulunca bina "pop" diye belirir. Çalışırken bina hafifçe nefes alır,
 * değirmenin kanatları döner, fırının bacası tüter.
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

export type FactoryLook = 'lot' | 'built';

export class FactoryView {
  readonly root = new THREE.Group();
  readonly obstacles: Obstacle[];
  private lotMesh: THREE.Mesh;
  private building = new THREE.Group();
  private sails?: THREE.Mesh;
  private smoke: THREE.Mesh[] = [];
  private smokeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false });
  private lotSign: THREE.Mesh;
  private ring: THREE.Mesh;
  private built = false;
  private working = false;
  private spin = 0;

  constructor(readonly id: FactoryId, label: string, lotText: string) {
    const pos = FACTORY_POS[id];
    this.root.position.copy(pos);
    this.lotMesh = vcMesh(lot(), vc());
    this.lotMesh.castShadow = false;
    this.root.add(this.lotMesh);
    this.lotSign = sign(lotText, '#a8703f');
    this.lotSign.scale.setScalar(0.62);
    this.lotSign.position.set(0, 1.0, 1.9);
    this.root.add(this.lotSign);

    const body = vcMesh(id === 'mill' ? mill() : bakery(), vc());
    this.building.add(body);
    const s = sign(label, id === 'mill' ? '#e8594f' : '#ff8fa3');
    s.scale.setScalar(0.6);
    s.position.set(0, id === 'mill' ? 2.2 : 2.25, 1.62);
    this.building.add(s);
    if (id === 'mill') {
      this.sails = vcMesh(sails(), vc());
      this.sails.position.set(0, 3.35, 1.85);
      this.building.add(this.sails);
    } else {
      for (let i = 0; i < 4; i++) {
        const m = new THREE.Mesh(G.sphereLow, this.smokeMat);
        m.visible = false;
        this.smoke.push(m);
        this.building.add(m);
      }
    }
    this.building.visible = false;
    this.root.add(this.building);

    this.ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 2.9, 40), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.8 }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.06;
    this.ring.visible = false;
    this.root.add(this.ring);
    this.obstacles = id === 'mill'
      ? [{ x: pos.x, z: pos.z, r: 1.75 }, { x: pos.x + 1.5, z: pos.z + 0.9, r: 0.5 }]
      : [{ x: pos.x - 1, z: pos.z, r: 1.55 }, { x: pos.x + 1, z: pos.z, r: 1.55 }, { x: pos.x + 1.9, z: pos.z + 1.3, r: 0.45 }];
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
    if (this.sails) {
      this.spin += dt * (this.working ? 1.8 : 0.25);
      this.sails.rotation.z = this.spin;
    }
    if (this.working) {
      const b = 1 + Math.sin(time * 4) * 0.015;
      this.building.scale.set(b, 1 / b, b);
    }
    this.smoke.forEach((m, i) => {
      m.visible = this.working;
      if (!this.working) return;
      const t = (time * 0.6 + i / this.smoke.length) % 1;
      m.position.set(1.1 + Math.sin(t * 6 + i) * 0.15, 4.5 + t * 2.2, -0.6);
      m.scale.setScalar(0.18 + t * 0.4);
    });
    this.smokeMat.opacity = 0.65;
    if (this.ring.visible) this.ring.rotation.z = time * 0.5;
  }
}
