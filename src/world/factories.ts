import * as THREE from 'three';
import { ease, squash, tweenOn } from '../core/tween';
import type { FactoryId } from '../data/factories';
import { worldMesh } from '../render/build';
import { outdoorContact } from '../render/contact';
import { modelGeo } from '../render/models';
import { Smoke } from '../render/smoke';
import { sign, type Obstacle } from './environment';
import { FACTORY_POS } from './layout';

/**
 * Arka Vadi'deki atölyeler. Kurulmadan önce arsada tabelalı boş bir zemin durur;
 * kurulunca bina "pop" diye belirir. Çalışırken bina hafifçe nefes alır,
 * değirmenin kanatları döner, fırının bacası tüter, Peynirhane'nin yayığı çalkalanır,
 * Reçelhane'nin bakır kazanının kapağı hoplar ve pembe buhar çıkar.
 * Her atölyenin görünüşü FACTORY_LOOK tablosundadır.
 */
/**
 * Atölyenin görünüşü. Konumlar binanın merkezine göredir (ön yüz +z) ve tools/blender/workshops.py ile aynıdır.
 * - sign: tabela tahtasının önü (tahta modelde, yazı burada)
 * - top: üstteki balonun yüksekliği
 * - lot: arsanın ölçeği (dar yerlerde küçük arsa)
 * - mover: çalışırken hareket eden parça (spin: döner, bob: hoplar)
 * - smoke: duman / buhar çıkan nokta
 */
interface FactoryLookDef {
  sign: { color: string; x?: number; y: number; z: number };
  top: number;
  lot: number;
  obstacles: [dx: number, dz: number, r: number][];
  mover?: { model: string; at: [number, number, number]; anim: 'spin' | 'bob' };
  smoke?: { at: [number, number, number]; rise: number; size: number; color: number };
}

export const FACTORY_LOOK: Record<FactoryId, FactoryLookDef> = {
  mill: {
    sign: { color: '#8a5cc9', x: 1.5, y: 0.92, z: 2.1 }, top: 5.6, lot: 1, // tabela yerde: yukarısı kanatların dairesi
    obstacles: [[0, 0, 1.75], [1.5, 0.9, 0.5], [1.5, 1.95, 0.55], [-1.45, 1.25, 0.42]],
    mover: { model: 'ws_mill_sails', at: [0, 3.35, 1.85], anim: 'spin' },
  },
  bakery: {
    sign: { color: '#e08a3c', y: 2.3, z: 1.9 }, top: 4.6, lot: 1,
    obstacles: [[-1, 0, 1.55], [1, 0, 1.55], [1.9, 1.3, 0.45], [-2.05, 0.85, 0.45]],
    smoke: { at: [1.1, 4.62, -0.6], rise: 2.2, size: 0.4, color: 0xffffff },
  },
  creamery: {
    sign: { color: '#4f94d6', y: 1.7, z: 1.4 }, top: 4.6, lot: 0.85,
    obstacles: [[-0.65, 0, 1.3], [0.65, 0, 1.3], [-1.8, 0.65, 0.45], [1.72, 0.85, 0.42], [1.15, 1.62, 0.34]],
    mover: { model: 'ws_creamery_dasher', at: [1.72, 0.92, 0.85], anim: 'bob' },
    smoke: { at: [0.72, 3.92, -0.55], rise: 1.7, size: 0.36, color: 0xf4fbff },
  },
  jam: {
    sign: { color: '#e8505f', y: 1.98, z: 1.66 }, top: 4.7, lot: 0.85,
    obstacles: [[-0.7, -0.1, 1.3], [0.7, -0.1, 1.3], [-1.9, 0.7, 0.5], [1.92, 0.75, 0.5]],
    mover: { model: 'ws_jam_lid', at: [1.92, 1.12, 0.75], anim: 'bob' },
    smoke: { at: [1.92, 1.25, 0.75], rise: 1.6, size: 0.34, color: 0xffd6e2 },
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
  private smoke: Smoke | null = null;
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
    this.lotMesh = worldMesh(modelGeo('ws_lot'));
    this.lotMesh.castShadow = false;
    this.lotMesh.scale.set(look.lot, 1, look.lot);
    this.root.add(this.lotMesh);
    this.lotSign = sign(lotText, '#a8703f');
    this.lotSign.scale.setScalar(0.62);
    this.lotSign.position.set(0, 1.0, 1.9 * look.lot);
    this.root.add(this.lotSign);

    this.building.add(worldMesh(modelGeo(`ws_${id}`), { hides: true, open: true }));
    const s = sign(label, look.sign.color);
    s.scale.setScalar(0.6);
    s.position.set(look.sign.x ?? 0, look.sign.y, look.sign.z);
    this.building.add(s);
    if (look.mover) {
      this.mover = worldMesh(modelGeo(look.mover.model));
      this.mover.position.set(...look.mover.at);
      this.building.add(this.mover);
    }
    if (look.smoke) {
      const k = look.smoke;
      this.smoke = new Smoke(k.at, { rise: k.rise, size: k.size, color: k.color, count: 4, speed: 0.2 });
      this.building.add(this.smoke.mesh);
    }
    outdoorContact().add(pos.x, pos.z, 2.7 * look.lot, 2.5 * look.lot, 0.4, 0.7);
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
    this.smoke?.update(this.working, dt);
    if (this.ring.visible) this.ring.rotation.z = time * 0.5;
  }
}
