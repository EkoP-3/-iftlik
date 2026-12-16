import * as THREE from 'three';
import { setSurf, tagWood } from '../render/surfaces';
import { ease, squash, tweenOn } from '../core/tween';
import type { PlotPhase } from '../game/rules';
import { G, merge, part, vcMesh } from '../render/build';
import { toon } from '../render/toon';
import { plotCropGeometry, type VisualStage } from './crops3d';
import { PLOT_POSITIONS } from './layout';

export const PLOT_SIZE = 3;
export { PLOT_POSITIONS };

let soilGeo: THREE.BufferGeometry | null = null;
let lockedGeo: THREE.BufferGeometry | null = null;

function soilGeometry(): THREE.BufferGeometry {
  if (soilGeo) return soilGeo;
  const parts = [part(G.rboxSoft, 0xb07a4f, [0, 0.12, 0], [0, 0, 0], [PLOT_SIZE, 0.3, PLOT_SIZE])];
  for (const z of [-1, 0, 1]) {
    parts.push(part(G.rboxSoft, 0x8f5d3a, [0, 0.27, z], [0, 0, 0], [PLOT_SIZE - 0.35, 0.14, 0.62]));
  }
  soilGeo = merge(parts);
  return soilGeo;
}

function lockedGeometry(): THREE.BufferGeometry {
  if (lockedGeo) return lockedGeo;
  const parts = [part(G.rboxSoft, 0x74b84f, [0, 0.06, 0], [0, 0, 0], [PLOT_SIZE, 0.16, PLOT_SIZE])];
  const tufts: [number, number][] = [[-0.9, -0.8], [0.7, -1], [-0.6, 0.9], [1, 0.6], [0.1, -0.2], [-1.1, 0.1]];
  for (const [x, z] of tufts) parts.push(part(G.sphereLow, 0x5fa83f, [x, 0.17, z], [0, 0, 0], [0.22, 0.16, 0.22]));
  // Tabela
  parts.push(part(G.cylinderLow, 0x8a5a36, [0, 0.55, 0.2], [0, 0, 0], [0.06, 0.9, 0.06]));
  parts.push(part(G.rbox, 0xd9a066, [0, 0.95, 0.2], [0, 0, 0], [1.0, 0.55, 0.1]));
  lockedGeo = merge(parts);
  return lockedGeo;
}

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

const ringMat = new THREE.MeshBasicMaterial({ color: 0xfff6c8, transparent: true, opacity: 0.8 });

export class PlotView {
  readonly group = new THREE.Group();
  private soil: THREE.Mesh;
  private locked: THREE.Mesh;
  private crop: THREE.Mesh;
  private ring: THREE.Mesh;
  private key = '';
  private ripe = false;
  private wiggleSeed = Math.random() * 10;
  private animating = false;

  constructor(readonly index: number) {
    this.group.position.copy(PLOT_POSITIONS[index]);
    this.soil = vcMesh(setSurf(soilGeometry(), 'soil'), toon(0xffffff, { vertexColors: true, rim: 0.15 }));
    this.soil.castShadow = false;
    this.locked = vcMesh(setSurf(tagWood(lockedGeometry()), 'grass', true), toon(0xffffff, { vertexColors: true, rim: 0.15 }));
    this.crop = vcMesh(new THREE.BufferGeometry(), toon(0xffffff, { vertexColors: true, sway: 0.1 }));
    this.crop.position.y = 0.3;
    this.crop.visible = false;
    this.ring = new THREE.Mesh(ringGeometry(), ringMat);
    this.ring.position.y = 0.04;
    this.ring.visible = false;
    this.group.add(this.soil, this.locked, this.crop, this.ring);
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
        this.crop.geometry = plotCropGeometry(phase.cropId, stage, PLOT_SIZE);
        this.crop.visible = true;
        // İlk yüklemede animasyon yok; aşama değişince "pop".
        if (prev !== '') this.pop();
      } else {
        if (!this.animating) this.crop.visible = false;
      }
      this.ripe = phase.kind === 'ripe';
    }

    if (this.ripe && !this.animating) {
      const w = Math.sin(time * 3 + this.wiggleSeed);
      this.crop.scale.set(1 + w * 0.025, 1 - w * 0.04, 1 + w * 0.025);
    }
  }

  /** Yeni aşamaya geçince zıplayarak büyür. */
  pop(): void {
    this.animating = true;
    this.crop.scale.setScalar(0.4);
    tweenOn(this.crop, 0.55, (v) => this.crop.scale.setScalar(0.4 + 0.6 * v), {
      ease: ease.outElastic,
      done: () => { this.animating = false; this.crop.scale.setScalar(1); },
    });
  }

  /** Ekim anı: toprak ezilip uzar, filizler fırlar. */
  plantFx(): void {
    squash(this.soil, 1, 0.12, 0.4);
    this.pop();
  }

  /** Hasat anı: bitkiler küçülüp kaybolur. */
  /** Hasat görseli. keep: sepet dolduğu için ürünün bir kısmı tarlada kaldı (bitki yerinde kalır). */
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
