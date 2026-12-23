import * as THREE from 'three';
import { modelGeo, tintLeaves } from '../render/models';
import { leafColors, seasonLook } from './season';
import { ease, squash, tween, tweenOn } from '../core/tween';
import type { TreePhase } from '../game/rules';
import { merge, seeded, vcMesh } from '../render/build';
import { toon } from '../render/toon';
import { TREE_SPOTS } from './layout';

/** Taç: 3 kalıptan biri, mevsim rengiyle boyanır; üstüne elma ya da çiçek. */
export function crownGeometry(r: () => number, fruit = true): THREE.BufferGeometry {
  const colors = leafColors();
  const g = tintLeaves(modelGeo(`t_crown${Math.floor(r() * 3)}`), colors[Math.floor(r() * colors.length)], seasonLook().id === 'winter');
  return fruit && seasonLook().id !== 'winter' ? merge([g, modelGeo(r() > 0.5 ? 't_apples' : 't_blossoms')]) : g;
}

/** Süs ağacı: gövde + taç tek geometride. */
export function decorTree(r: () => number): THREE.BufferGeometry {
  return merge([modelGeo('t_trunk'), crownGeometry(r, r() > 0.5).clone().translate(0, 2, 0)]);
}

export class TreeView {
  readonly group = new THREE.Group();
  /** Devrilen kısım (gövde + taç) — kök noktasından döner. */
  private standing = new THREE.Group();
  private crown: THREE.Mesh;
  private stump: THREE.Mesh;
  private sapling: THREE.Mesh;
  private ring: THREE.Mesh;
  private kind: TreePhase['kind'] | '' = '';
  private falling = false;
  private seed: number;

  constructor(readonly index: number) {
    const mat = toon(0xffffff, { vertexColors: true });
    this.seed = 100 + index * 17;
    const r = seeded(this.seed);
    this.group.position.copy(TREE_SPOTS[index]);
    this.group.rotation.y = r() * Math.PI * 2;
    const s = 0.95 + r() * 0.25;
    this.group.scale.setScalar(s);

    const trunk = vcMesh(modelGeo('t_trunk'), mat);
    this.crown = vcMesh(crownGeometry(seeded(this.seed)), toon(0xffffff, { vertexColors: true, sway: 0.018, swayBase: 1.2 }));
    this.crown.position.y = 2.0;
    this.standing.add(trunk, this.crown);
    this.stump = vcMesh(modelGeo('t_stump'), mat);
    this.sapling = vcMesh(modelGeo('t_sapling'), mat);
    this.sapling.position.set(0.3, 0, 0.2);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.18, 32), new THREE.MeshBasicMaterial({ color: 0xfff6c8, transparent: true, opacity: 0.8 }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.04;
    this.ring.visible = false;
    this.group.add(this.standing, this.stump, this.sapling, this.ring);
  }

  setHighlighted(on: boolean, time: number): void {
    this.ring.visible = on;
    if (on) this.ring.scale.setScalar(1 + Math.sin(time * 5) * 0.03);
  }

  update(phase: TreePhase, time: number): void {
    if (phase.kind !== this.kind) {
      const prev = this.kind;
      this.kind = phase.kind;
      if (phase.kind === 'standing') {
        this.stump.visible = false;
        this.sapling.visible = false;
        this.standing.visible = true;
        this.standing.rotation.set(0, 0, 0);
        if (prev === 'stump') this.regrowFx();
        else this.standing.scale.setScalar(1);
      } else if (!this.falling) {
        this.standing.visible = false;
        this.stump.visible = true;
        this.sapling.visible = true;
      }
    }
    if (phase.kind === 'stump') {
      const k = Math.max(0.05, phase.progress);
      this.sapling.scale.setScalar(0.4 + k * 1.6);
    } else if (!this.falling) {
      // Rüzgârda hafif salınım
      this.crown.rotation.z = Math.sin(time * 1.3 + this.seed) * 0.025;
    }
  }

  /** Balta darbesi: taç sallanır, gövde ezilip uzar. */
  hitFx(fromDir: THREE.Vector3): void {
    const local = fromDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.group.rotation.y);
    tweenOn(this.crown, 0.45, (v) => {
      const k = Math.sin(v * Math.PI * 3) * (1 - v) * 0.18;
      this.crown.rotation.x = local.z * k;
      this.crown.rotation.z = -local.x * k;
    }, { ease: ease.linear });
    squash(this.standing, 1, 0.08, 0.25);
  }

  /** Devrilme: oyuncudan uzağa doğru yatar, sonra küçülüp kaybolur; kütük kalır. */
  fall(awayDir: THREE.Vector3, onGround?: () => void): void {
    this.falling = true;
    const local = awayDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.group.rotation.y).setY(0).normalize();
    // Kütük hemen görünür, devrilen parça onun üstünde döner.
    this.stump.visible = true;
    this.sapling.visible = false;
    tween(0.7, (v) => {
      this.standing.rotation.x = local.z * v * 1.45;
      this.standing.rotation.z = -local.x * v * 1.45;
    }, {
      ease: ease.inQuad,
      done: () => {
        onGround?.();
        tween(0.35, (v) => this.standing.scale.setScalar(1 - v), {
          ease: ease.inQuad,
          delay: 0.25,
          done: () => {
            this.falling = false;
            this.standing.visible = false;
            this.standing.scale.setScalar(1);
            this.standing.rotation.set(0, 0, 0);
            this.sapling.visible = this.kind === 'stump';
          },
        });
      },
    });
  }

  private regrowFx(): void {
    this.standing.scale.setScalar(0.2);
    tweenOn(this.standing, 0.8, (v) => this.standing.scale.setScalar(0.2 + 0.8 * v), { ease: ease.outElastic });
  }

  /** Ağacın dünya üzerindeki taç merkezi (yaprak efektleri için). */
  crownWorld(): THREE.Vector3 {
    return this.group.position.clone().setY(2.4 * this.group.scale.y);
  }

  get position(): THREE.Vector3 {
    return this.group.position;
  }
}
