import * as THREE from 'three';
import { Flock } from '../render/flock';
import { modelGeo } from '../render/models';
import { ease, squash, tweenOn } from '../core/tween';
import type { PlotPhase } from '../game/rules';
import { G, merge, part } from '../render/build';
import { worldToon } from '../render/toon';
import { cropFlock, cropLayer, plantSpot, type VisualStage } from './crops3d';
import { PLOT_POSITIONS } from './layout';
import { thaw } from './season';

export const PLOT_SIZE = 3;
export { PLOT_POSITIONS };

function ringGeometry(): THREE.BufferGeometry {
  const s = PLOT_SIZE + 0.35;
  const t = 0.12;
  return merge([
    part(G.rbox, 0xffffff, [0, 0, s / 2], [0, 0, 0], [s + t, 0.06, t]),
    part(G.rbox, 0xffffff, [0, 0, -s / 2], [0, 0, 0], [s + t, 0.06, t]),
    part(G.rbox, 0xffffff, [s / 2, 0, 0], [0, 0, 0], [t, 0.06, s + t]),
    part(G.rbox, 0xffffff, [-s / 2, 0, 0], [0, 0, 0], [t, 0.06, s + t]),
  ]);
}

/** Toprak ve kilitli arsa: bütün tarlalar için birer sürü (15 tarla, birkaç çizim). */
let beds: { soil: Flock; locked: Flock } | null = null;
function bedFlocks(): { soil: Flock; locked: Flock } {
  beds ??= {
    // Kışın kar tahta kenarlarda birikir, sürülmüş toprak açıkta kalır (ekin seçilsin).
    soil: new Flock(thaw(modelGeo('plot_soil'), (x, _y, z) => 1 - THREE.MathUtils.smoothstep(Math.max(Math.abs(x), Math.abs(z)), 0.95, 1.5)), worldToon({ rim: 0.12, snow: 0.55 }), { cast: false }),
    locked: new Flock(modelGeo('plot_locked'), worldToon({ rim: 0.15 })),
  };
  return beds;
}
/** Tarlaların ve ekinlerin çizim katmanı; ilk tarla sahneye ekler. */
function layers(): THREE.Object3D[] {
  const b = bedFlocks();
  return [b.soil.group, b.locked.group, cropLayer()];
}

const ringMat = new THREE.MeshBasicMaterial({ color: 0xfff6c8, transparent: true, opacity: 0.8 });

export class PlotView {
  readonly group = new THREE.Group();
  private soil = new THREE.Object3D();
  private locked = new THREE.Object3D();
  private crop = new THREE.Object3D();
  private plants = Array.from({ length: 9 }, () => new THREE.Object3D());
  private flock: Flock | null = null;
  private ring: THREE.Mesh;
  private key = '';
  private ripe = false;
  private wiggleSeed = Math.random() * 10;
  private animating = false;

  constructor(readonly index: number) {
    this.group.position.copy(PLOT_POSITIONS[index]);
    const beds = bedFlocks();
    beds.soil.follow(this.soil);
    beds.locked.follow(this.locked);
    this.crop.position.y = 0.3;
    this.crop.visible = false;
    this.crop.add(...this.plants);
    this.ring = new THREE.Mesh(ringGeometry(), ringMat);
    this.ring.position.y = 0.04;
    this.ring.visible = false;
    this.group.add(this.soil, this.locked, this.crop, this.ring);
    // Sürüler dünya koordinatında çizilir; tarla grubu sahneye eklenince onun üst düğümüne geçerler.
    if (index === 0) this.group.addEventListener('added', () => this.group.parent!.add(...layers()));
  }

  /** Bitkileri ilgili ekin ve aşamanın sürüsüne geçirir. */
  private plant(cropId: string, stage: VisualStage): void {
    const f = cropFlock(cropId, stage);
    this.plants.forEach((o, i) => {
      this.flock?.release(o);
      plantSpot(cropId, this.index, i, PLOT_SIZE / 3, o);
      f.follow(o);
    });
    this.flock = f;
  }

  setHighlighted(on: boolean, time: number): void {
    this.ring.visible = on;
    if (on) this.ring.scale.setScalar(1 + Math.sin(time * 5) * 0.015);
  }

  update(phase: PlotPhase, time: number): void {
    const isLocked = phase.kind === 'locked';
    this.locked.visible = isLocked;
    this.soil.visible = !isLocked;

    let key: string = phase.kind;
    let stage: VisualStage = 0;
    if (phase.kind === 'growing') { stage = phase.stage; key = `${phase.cropId}:${stage}`; }
    if (phase.kind === 'ripe') { stage = 3; key = `${phase.cropId}:3`; }

    if (key !== this.key) {
      const prev = this.key;
      this.key = key;
      if (phase.kind === 'growing' || phase.kind === 'ripe') {
        this.plant(phase.cropId, stage);
        this.crop.visible = true;
        // İlk yüklemede animasyon yok; aşama değişince "pop".
        if (prev !== '') this.pop();
      } else {
        if (!this.animating) this.crop.visible = false;
      }
      this.ripe = phase.kind === 'ripe';
    }

    if (this.ripe && !this.animating) {
      // Olgun ekin: her bitki kendi hızında hafifçe esner.
      this.plants.forEach((o, i) => {
        const w = Math.sin(time * 3 + this.wiggleSeed + i * 1.9), k = o.userData.size as number;
        o.scale.set(k * (1 + w * 0.03), k * (1 - w * 0.045), k * (1 + w * 0.03));
      });
    }
  }

  /** Yeni aşamaya geçince bitkiler sırayla zıplayarak büyür. */
  pop(): void {
    this.animating = true;
    this.crop.scale.setScalar(1);
    this.plants.forEach((o, i) => {
      const k = o.userData.size as number;
      o.scale.setScalar(k * 0.4);
      tweenOn(o, 0.55, (v) => o.scale.setScalar(k * (0.4 + 0.6 * v)), {
        delay: i * 0.028,
        ease: ease.outElastic,
        done: () => { o.scale.setScalar(k); if (i === 8) this.animating = false; },
      });
    });
  }

  /** Ekim anı: toprak ezilip uzar, filizler fırlar. */
  plantFx(): void {
    squash(this.soil, 1, 0.12, 0.4);
    this.pop();
  }

  /** Hasat görseli: bitkiler küçülüp kaybolur. keep: sepet dolduğu için ürünün bir kısmı tarlada kaldı (bitki yerinde kalır). */
  harvestFx(keep = false): void {
    if (keep) {
      squash(this.crop, 1, 0.18, 0.3);
      squash(this.soil, 1, 0.1, 0.35);
      return;
    }
    this.animating = true;
    this.crop.visible = true;
    tweenOn(this.crop, 0.25, (v) => this.crop.scale.set(1 + v * 0.2, 1 - v, 1 + v * 0.2), {
      ease: ease.inQuad,
      done: () => { this.animating = false; this.crop.visible = false; this.crop.scale.setScalar(1); },
    });
    squash(this.soil, 1, 0.1, 0.35);
  }

  unlockFx(): void {
    squash(this.soil, 1, 0.25, 0.6);
  }

  get center(): THREE.Vector3 {
    return this.group.position;
  }
}
