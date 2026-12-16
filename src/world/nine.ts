import * as THREE from 'three';
import { addOutlines } from '../render/outline';
import { ease, squash, tweenOn } from '../core/tween';
import type { Mood } from '../data/quests';
import { WEAR_COLORS, type Wearable } from '../data/wearables';
import { G, merge, part, seeded, vcMesh } from '../render/build';
import { toon } from '../render/toon';
import { capSpots, HEMI } from './mushroomHouse';

const SKIN = 0xffd9bd;
const DRESS = 0xa98be0;
const APRON = 0xfff3e0;
const SHAWL = 0x7cc97a;
const HAIR = 0xf4f1f6;
const HAT = 0xff5d5d;

/**
 * Nane Nine: küçük, yuvarlak bir nine. Mantar şapkalı, yuvarlak gözlüklü, önlüklü.
 * Oyuncuya döner, nefes alır, konuşurken duygusuna göre hareket eder.
 */
export class Nine {
  readonly root = new THREE.Group();
  private bob = new THREE.Group();
  private head = new THREE.Group();
  private armL = new THREE.Group();
  private armR = new THREE.Group();
  private facing = 0;
  private targetFacing = 0;
  private talking = false;
  private talkT = 0;
  mood: Mood = 'neutral';
  private hatMesh: THREE.Mesh;
  private mat: THREE.Material;
  private wornParts: THREE.Mesh[] = [];

  constructor() {
    const mat = toon(0xffffff, { vertexColors: true });
    const body = merge([
      // Elbise: yuvarlak çan
      part(G.sphere, DRESS, [0, 0.42, 0], [0, 0, 0], [0.46, 0.5, 0.44]),
      part(G.cylinder, DRESS, [0, 0.12, 0], [0, 0, 0], [0.44, 0.24, 0.42]),
      // Önlük ve cebi
      part(G.sphere, APRON, [0, 0.38, 0.17], [0, 0, 0], [0.33, 0.38, 0.3]),
      part(G.rboxSoft, 0xffc4dd, [0.1, 0.3, 0.46], [0, 0, 0], [0.14, 0.1, 0.04]),
      // Şal
      part(G.torus, SHAWL, [0, 0.78, 0], [Math.PI / 2, 0, 0], [0.32, 0.32, 0.9]),
      part(G.sphereLow, SHAWL, [0, 0.72, 0.3], [0, 0, 0], [0.08, 0.1, 0.05]),
      // Ayakkabılar
      part(G.sphereLow, 0x8a5a36, [0.15, 0.04, 0.22], [0, 0, 0], [0.1, 0.06, 0.13]),
      part(G.sphereLow, 0x8a5a36, [-0.15, 0.04, 0.22], [0, 0, 0], [0.1, 0.06, 0.13]),
    ]);

    const r = seeded(9);
    const headParts = [
      part(G.sphere, SKIN, [0, 0, 0], [0, 0, 0], [0.34, 0.31, 0.32]),
      // Saç ve topuz
      part(G.sphere, HAIR, [0, 0.07, -0.05], [0, 0, 0], [0.35, 0.28, 0.32]),
      part(G.sphere, HAIR, [0, 0.12, -0.3], [0, 0, 0], 0.15),
      part(G.sphere, HAIR, [0.28, -0.05, -0.02], [0, 0, 0], [0.08, 0.14, 0.12]),
      part(G.sphere, HAIR, [-0.28, -0.05, -0.02], [0, 0, 0], [0.08, 0.14, 0.12]),
      // Gözler (mutlu kapalı yay: yassı küre) + gözlük
      part(G.sphere, 0x3a2a30, [0.11, 0.0, 0.29], [0, 0, 0], [0.05, 0.025, 0.02]),
      part(G.sphere, 0x3a2a30, [-0.11, 0.0, 0.29], [0, 0, 0], [0.05, 0.025, 0.02]),
      part(G.torus, 0xd9a066, [0.12, 0.0, 0.31], [0, 0, 0], [0.085, 0.085, 0.35]),
      part(G.torus, 0xd9a066, [-0.12, 0.0, 0.31], [0, 0, 0], [0.085, 0.085, 0.35]),
      part(G.rbox, 0xd9a066, [0, 0.01, 0.32], [0, 0, 0], [0.06, 0.015, 0.015]),
      // Yanaklar, burun, gülümseme
      part(G.sphere, 0xff9eae, [0.2, -0.09, 0.24], [0, 0, 0], [0.065, 0.04, 0.03]),
      part(G.sphere, 0xff9eae, [-0.2, -0.09, 0.24], [0, 0, 0], [0.065, 0.04, 0.03]),
      part(G.sphereLow, 0xffbfa0, [0, -0.06, 0.32], [0, 0, 0], 0.04),
      part(G.torus, 0xc0565f, [0, -0.13, 0.29], [0, 0, Math.PI], [0.05, 0.035, 0.3]),
    ];
    // Mantar şapka (ayrı mesh: bere takılınca gizlenir)
    const hatParts = [
      part(HEMI, HAT, [0, 0.18, -0.02], [-0.12, 0, 0.08], [0.46, 0.3, 0.46]),
      part(G.cylinder, 0xffe2c4, [0, 0.17, -0.02], [-0.12, 0, 0.08], [0.44, 0.03, 0.44]),
    ];
    capSpots(hatParts, r, 0, 0.18, -0.02, 0.46, 0.3, 7, 0.09);
    this.hatMesh = vcMesh(merge(hatParts), mat);
    this.head.add(vcMesh(merge(headParts), mat), this.hatMesh);
    this.mat = mat;
    this.head.position.y = 1.08;

    const arm = (side: number) => {
      const g = new THREE.Group();
      g.add(vcMesh(merge([
        part(G.capsuleLow, DRESS, [0, -0.14, 0], [0, 0, 0], [0.075, 0.18, 0.075]),
        part(G.sphereLow, SKIN, [0, -0.3, 0], [0, 0, 0], 0.075),
      ]), mat));
      g.position.set(side * 0.38, 0.72, 0.02);
      g.rotation.z = side * 0.35;
      return g;
    };
    this.armL = arm(1);
    this.armR = arm(-1);

    this.bob.add(vcMesh(body, mat), this.head, this.armL, this.armR);
    this.root.add(this.bob);
    this.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
    addOutlines(this.root);
  }

  /** Hediye olarak giyilen örgüler (bkz. Critter.setWorn). */
  setWorn(items: readonly Wearable[]): void {
    for (const o of this.wornParts) { o.removeFromParent(); o.geometry.dispose(); }
    this.wornParts = [];
    const add = (parent: THREE.Object3D, geos: THREE.BufferGeometry[]) => {
      const m = vcMesh(merge(geos), this.mat);
      m.castShadow = true;
      parent.add(m);
      this.wornParts.push(m);
    };
    if (items.includes('scarf')) {
      const [c, k] = WEAR_COLORS.scarf;
      add(this.bob, [
        part(G.torus, c, [0, 0.8, 0.01], [Math.PI / 2 - 0.1, 0, 0], [0.35, 0.35, 0.8]),
        part(G.rboxSoft, c, [-0.16, 0.62, 0.36], [0.25, 0, -0.2], [0.14, 0.34, 0.07]),
        part(G.rboxSoft, k, [-0.18, 0.52, 0.38], [0.25, 0, -0.2], [0.14, 0.05, 0.075]),
      ]);
    }
    if (items.includes('beanie')) {
      const [c, k] = WEAR_COLORS.beanie;
      add(this.head, [
        part(G.sphere, c, [0, 0.13, -0.04], [-0.12, 0, 0], [0.37, 0.3, 0.37]),
        part(G.cylinder, k, [0, 0.12, -0.03], [-0.12, 0, 0], [0.38, 0.07, 0.38]),
        part(G.sphereLow, k, [0, 0.46, -0.09], [0, 0, 0], 0.09),
      ]);
    }
    this.hatMesh.visible = !items.includes('beanie');
    if (items.includes('mittens')) {
      const [c, k] = WEAR_COLORS.mittens;
      for (const arm of [this.armL, this.armR]) {
        add(arm, [
          part(G.sphereLow, c, [0, -0.31, 0.01], [0, 0, 0], [0.095, 0.1, 0.095]),
          part(G.torus, k, [0, -0.23, 0.01], [Math.PI / 2, 0, 0], [0.08, 0.08, 0.12]),
        ]);
      }
    }
    if (items.includes('booties')) {
      const [c, k] = WEAR_COLORS.booties;
      add(this.bob, [-1, 1].flatMap((sd) => [
        part(G.sphereLow, c, [sd * 0.15, 0.05, 0.22], [0, 0, 0], [0.12, 0.08, 0.15]),
        part(G.torus, k, [sd * 0.15, 0.1, 0.2], [Math.PI / 2, 0, 0], [0.09, 0.09, 0.1]),
      ]));
    }
    addOutlines(this.root);
  }

  /** Verilen noktaya yumuşakça döner. */
  lookAt(p: THREE.Vector3): void {
    this.targetFacing = Math.atan2(p.x - this.root.position.x, p.z - this.root.position.z);
  }

  setTalking(on: boolean): void {
    this.talking = on;
  }

  /** Duyguya göre kısa bir hareket. */
  emote(mood: Mood): void {
    this.mood = mood;
    switch (mood) {
      case 'happy':
      case 'love':
        tweenOn(this.bob, 0.5, (v) => { this.bob.position.y = Math.sin(v * Math.PI) * 0.25; }, {
          ease: ease.linear, done: () => squash(this.bob, 1, 0.15, 0.35),
        });
        tweenOn(this.armL, 0.6, (v) => {
          const k = Math.sin(v * Math.PI);
          this.armL.rotation.z = 0.35 + k * 1.6;
          this.armR.rotation.z = -0.35 - k * 1.6;
        }, { ease: ease.linear });
        break;
      case 'surprised':
        tweenOn(this.bob, 0.35, (v) => { this.bob.position.y = Math.sin(v * Math.PI) * 0.35; }, { ease: ease.linear });
        squash(this.head, 1, 0.2, 0.4);
        break;
      case 'sad':
        tweenOn(this.head, 1.2, (v) => { this.head.rotation.x = Math.sin(v * Math.PI) * 0.35; }, { ease: ease.inOutSine });
        break;
      case 'wink':
        tweenOn(this.head, 0.6, (v) => { this.head.rotation.z = Math.sin(v * Math.PI) * 0.25; }, { ease: ease.inOutSine });
        break;
      default:
        squash(this.bob, 1, 0.08, 0.3);
    }
  }

  update(dt: number, time: number): void {
    let d = this.targetFacing - this.facing;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.facing += d * Math.min(1, 5 * dt);
    this.root.rotation.y = this.facing;
    // Nefes alma ve konuşurken kafa sallama
    const breathe = Math.sin(time * 2) * 0.025;
    this.root.scale.set(1 - breathe * 0.5, 1 + breathe, 1 - breathe * 0.5);
    if (this.talking) {
      this.talkT += dt;
      this.head.rotation.y = Math.sin(this.talkT * 5) * 0.08;
      this.head.position.y = 1.08 + Math.abs(Math.sin(this.talkT * 9)) * 0.03;
    } else {
      this.head.rotation.y *= 0.9;
      this.head.position.y = 1.08;
    }
  }

  get position(): THREE.Vector3 {
    return this.root.position;
  }
}
