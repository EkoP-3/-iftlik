import * as THREE from 'three';
import { addOutlines } from '../render/outline';
import { ease, squash, tweenOn } from '../core/tween';
import type { CritterLook } from '../data/guests';
import { WEAR_COLORS, type Wearable } from '../data/wearables';
import type { Mood } from '../data/quests';
import { G, merge, part, vcMesh } from '../render/build';
import { toon } from '../render/toon';

const DARK = 0x3a2a30;
const PINK = 0xffa3b8;
const CHEEK = 0xff9eae;

const shade = (hex: number, k: number) => new THREE.Color(hex).multiplyScalar(k).getHex();

const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const UP = new THREE.Vector3(0, 1, 0);
/** Y eksenini verilen yöne çeviren Euler (dikenler için). */
function alongDir(d: THREE.Vector3): [number, number, number] {
  _q.setFromUnitVectors(UP, d.clone().normalize());
  _e.setFromQuaternion(_q);
  return [_e.x, _e.y, _e.z];
}

/**
 * Misafir hayvan figürü: tek bir görünüş tanımından (CritterLook) kurulur.
 * Yuvarlak gövde, büyük kafa, kulak / ağız / aksesuar seçenekleri. Nine gibi oyuncuya döner,
 * nefes alır, konuşurken kafasını sallar, duyguya göre zıplar.
 */
export class Critter {
  readonly root = new THREE.Group();
  private breath = new THREE.Group();
  private bob = new THREE.Group();
  private head = new THREE.Group();
  private armL = new THREE.Group();
  private armR = new THREE.Group();
  private tail = new THREE.Group();
  private facing = 0;
  private targetFacing = 0;
  private talking = false;
  private talkT = 0;
  private readonly headY = 0.98;
  private readonly phase = Math.random() * 10;
  private hatMesh: THREE.Mesh | null = null;
  private wornParts: THREE.Object3D[] = [];
  private mat: THREE.Material;

  constructor(readonly look: CritterLook) {
    const mat = toon(0xffffff, { vertexColors: true, rim: 0.25 });
    const L = look;
    const dark = shade(L.body, 0.72);

    // --- Gövde ---
    const body: THREE.BufferGeometry[] = [
      part(G.sphere, L.body, [0, 0.5, 0], [0, 0, 0], [0.42, 0.48, 0.38]),
      part(G.sphere, L.belly, [0, 0.45, 0.16], [0, 0, 0], [0.3, 0.34, 0.25]),
      part(G.sphereLow, dark, [-0.17, 0.07, 0.08], [0, 0, 0], [0.13, 0.08, 0.16]),
      part(G.sphereLow, dark, [0.17, 0.07, 0.08], [0, 0, 0], [0.13, 0.08, 0.16]),
    ];
    if (L.spines) {
      for (let i = 0; i < 22; i++) {
        const a = Math.PI * 0.55 + (i % 7) / 6 * Math.PI * 0.9 + (i % 2) * 0.12;
        const y = 0.36 + Math.floor(i / 7) * 0.2;
        const d = new THREE.Vector3(Math.cos(a), (y - 0.45) * 1.6 + 0.25, -Math.abs(Math.sin(a)) - 0.2).normalize();
        const p = new THREE.Vector3(0, 0.5, 0).add(new THREE.Vector3(d.x * 0.38, d.y * 0.42, d.z * 0.34));
        body.push(part(G.cone, L.spines, [p.x, p.y, p.z], alongDir(d), [0.08, 0.26, 0.08]));
      }
    }
    switch (L.acc) {
      case 'apron':
        body.push(part(G.rboxSoft, L.accColor, [0, 0.4, 0.3], [0.12, 0, 0], [0.44, 0.44, 0.06]));
        body.push(part(G.rboxSoft, 0xffffff, [0, 0.36, 0.34], [0.12, 0, 0], [0.2, 0.12, 0.03]));
        body.push(part(G.torus, L.accColor, [0, 0.72, 0], [Math.PI / 2, 0, 0], [0.3, 0.3, 0.3]));
        break;
      case 'scarf':
        body.push(part(G.torus, L.accColor, [0, 0.82, 0.02], [Math.PI / 2 - 0.15, 0, 0], [0.31, 0.3, 0.45]));
        body.push(part(G.rboxSoft, L.accColor, [0.14, 0.62, 0.3], [0.2, 0, 0.2], [0.13, 0.34, 0.06]));
        body.push(part(G.rboxSoft, 0xffffff, [0.16, 0.5, 0.32], [0.2, 0, 0.2], [0.13, 0.05, 0.065]));
        break;
      case 'postcap':
        // Postacı çantası
        body.push(part(G.rboxSoft, 0x9a6440, [0.36, 0.38, 0.06], [0, 0, 0.1], [0.16, 0.24, 0.24]));
        body.push(part(G.rboxSoft, 0xffd45c, [0.44, 0.42, 0.06], [0, 0, 0.1], [0.02, 0.07, 0.07]));
        body.push(part(G.torus, 0x9a6440, [0.06, 0.58, 0.02], [0, Math.PI / 2, 0.75], [0.44, 0.44, 0.2]));
        break;
      default:
        break;
    }
    if (L.tail === 'puff') body.push(part(G.sphereLow, L.belly, [0, 0.32, -0.38], [0, 0, 0], 0.13));

    // --- Kuyruk (uzun kuyruk sallanır) ---
    if (L.tail === 'long') {
      const t: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 6; i++) {
        const k = i / 5;
        t.push(part(G.sphereLow, i === 5 ? L.belly : L.body, [0, k * 0.5, -k * 0.18 - Math.sin(k * 2.6) * 0.1], [0, 0, 0], 0.075 - k * 0.01));
      }
      this.tail.add(vcMesh(merge(t), mat));
      this.tail.position.set(0, 0.28, -0.36);
      this.tail.rotation.x = -0.5;
    }

    // --- Kafa ---
    const h: THREE.BufferGeometry[] = [part(G.sphere, L.body, [0, 0, 0], [0, 0, 0], [0.37, 0.34, 0.34])];
    const eyeY = L.snout === 'wide' ? 0.27 : 0.04;
    const eyeZ = L.snout === 'wide' ? 0.14 : 0.29;
    if (L.snout === 'wide') {
      // Kurbağa: kafanın üstünde iri gözler, kocaman gülümseme
      for (const s of [-1, 1]) {
        h.push(part(G.sphereLow, L.body, [s * 0.15, 0.22, 0.08], [0, 0, 0], 0.13));
        h.push(part(G.sphereLow, 0xffffff, [s * 0.15, eyeY, eyeZ], [0, 0, 0], 0.085));
        h.push(part(G.sphereLow, DARK, [s * 0.15, eyeY + 0.01, eyeZ + 0.06], [0, 0, 0], 0.045));
      }
      h.push(part(G.torus, 0xc0565f, [0, -0.06, 0.24], [0.2, 0, 0], [0.2, 0.08, 0.1]));
      h.push(part(G.sphereLow, L.belly, [0, -0.14, 0.18], [0, 0, 0], [0.26, 0.12, 0.18]));
    } else {
      for (const s of [-1, 1]) {
        h.push(part(G.sphereLow, DARK, [s * 0.13, eyeY, eyeZ], [0, 0, 0], [0.048, 0.06, 0.03]));
        h.push(part(G.sphereLow, 0xffffff, [s * 0.13 + 0.014, eyeY + 0.025, eyeZ + 0.022], [0, 0, 0], 0.016));
        h.push(part(G.sphereLow, CHEEK, [s * 0.21, -0.07, 0.24], [0, 0, 0], [0.065, 0.04, 0.03]));
      }
    }
    if (L.snout === 'round') {
      h.push(part(G.sphereLow, L.belly, [0, -0.08, 0.29], [0, 0, 0], [0.14, 0.1, 0.09]));
      h.push(part(G.sphereLow, DARK, [0, -0.04, 0.37], [0, 0, 0], [0.045, 0.035, 0.03]));
    } else if (L.snout === 'beak') {
      h.push(part(G.cone, 0xffb03a, [0, -0.06, 0.34], [Math.PI / 2, 0, 0], [0.065, 0.13, 0.05]));
      h.push(part(G.sphere, L.belly, [0, -0.02, 0.2], [0, 0, 0], [0.3, 0.27, 0.16]));
    }
    // Kulaklar
    for (const s of [-1, 1]) {
      switch (L.ear) {
        case 'round':
          h.push(part(G.sphereLow, L.body, [s * 0.24, 0.24, -0.03], [0, 0, 0], [0.11, 0.11, 0.06]));
          h.push(part(G.sphereLow, PINK, [s * 0.24, 0.24, 0.01], [0, 0, 0], [0.065, 0.065, 0.03]));
          break;
        case 'long':
          h.push(part(G.capsule, L.body, [s * 0.11, 0.48, -0.04], [0, 0, -s * 0.16], [0.075, 0.2, 0.045]));
          h.push(part(G.capsule, PINK, [s * 0.11, 0.48, -0.005], [0, 0, -s * 0.16], [0.042, 0.15, 0.02]));
          break;
        case 'pointy':
          h.push(part(G.cone, L.body, [s * 0.2, 0.3, -0.02], [0, 0, -s * 0.38], [0.11, 0.2, 0.07]));
          h.push(part(G.cone, PINK, [s * 0.2, 0.29, 0.02], [0, 0, -s * 0.38], [0.06, 0.13, 0.03]));
          break;
        case 'tuft':
          h.push(part(G.cone, dark, [s * 0.22, 0.3, -0.02], [0, 0, -s * 0.55], [0.07, 0.18, 0.05]));
          break;
        default:
          break;
      }
    }
    if (L.spines) {
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI * 0.4 + (i / 8) * Math.PI * 0.8;
        const d = new THREE.Vector3(Math.sin(a), 0.55, -0.9).normalize();
        h.push(part(G.cone, L.spines, [d.x * 0.3, 0.12 + d.y * 0.22, d.z * 0.26], alongDir(d), [0.07, 0.22, 0.07]));
      }
    }
    // Kafa aksesuarları (şapka ayrı mesh: bere takılınca gizlenir)
    const hat: THREE.BufferGeometry[] = [];
    switch (L.acc) {
      case 'postcap':
        hat.push(part(G.cylinder, L.accColor, [0, 0.28, -0.02], [-0.12, 0, 0], [0.27, 0.13, 0.27]));
        hat.push(part(G.cylinder, shade(L.accColor, 0.8), [0, 0.23, 0.17], [-0.1, 0, 0], [0.19, 0.025, 0.17]));
        hat.push(part(G.sphereLow, 0xffd45c, [0, 0.31, 0.25], [0, 0, 0], [0.05, 0.05, 0.02]));
        break;
      case 'tophat':
        hat.push(part(G.cylinder, L.accColor, [0, 0.45, -0.14], [-0.2, 0, 0], [0.16, 0.3, 0.16]));
        hat.push(part(G.cylinder, L.accColor, [0, 0.31, -0.11], [-0.2, 0, 0], [0.26, 0.025, 0.26]));
        hat.push(part(G.cylinder, 0xffd45c, [0, 0.36, -0.12], [-0.2, 0, 0], [0.165, 0.05, 0.165]));
        break;
      case 'glasses':
        for (const s of [-1, 1]) h.push(part(G.torus, L.accColor, [s * 0.13, eyeY, eyeZ + 0.03], [0, 0, 0], [0.085, 0.085, 0.06]));
        h.push(part(G.rbox, L.accColor, [0, eyeY + 0.01, eyeZ + 0.05], [0, 0, 0], [0.08, 0.018, 0.02]));
        break;
      case 'bow':
        hat.push(part(G.sphereLow, L.accColor, [0.13, 0.31, 0.06], [0, 0, 0.6], [0.09, 0.06, 0.04]));
        hat.push(part(G.sphereLow, L.accColor, [0.25, 0.24, 0.06], [0, 0, 0.6], [0.09, 0.06, 0.04]));
        hat.push(part(G.sphereLow, shade(L.accColor, 0.85), [0.19, 0.275, 0.07], [0, 0, 0], 0.04));
        break;
      case 'apron':
        // Örgü başörtüsü
        hat.push(part(G.sphere, L.accColor, [0, 0.12, -0.06], [0.3, 0, 0], [0.36, 0.26, 0.32]));
        hat.push(part(G.sphereLow, 0xffffff, [-0.24, 0.26, 0.05], [0, 0, 0], 0.035));
        hat.push(part(G.sphereLow, 0xffffff, [0.2, 0.3, 0.06], [0, 0, 0], 0.03));
        break;
      default:
        break;
    }
    this.head.add(vcMesh(merge(h), mat));
    if (hat.length) {
      this.hatMesh = vcMesh(merge(hat), mat);
      this.head.add(this.hatMesh);
    }
    this.head.position.y = this.headY;
    this.mat = mat;

    // --- Kollar ---
    const arm = (side: number) => {
      const g = new THREE.Group();
      const wing = L.snout === 'beak';
      g.add(vcMesh(merge([
        wing
          ? part(G.sphereLow, dark, [0, -0.16, 0], [0, 0, 0], [0.07, 0.22, 0.16])
          : part(G.capsule, L.body, [0, -0.13, 0], [0, 0, 0], [0.075, 0.12, 0.075]),
      ]), mat));
      g.position.set(side * 0.38, 0.66, 0.02);
      g.rotation.z = side * 0.4;
      return g;
    };
    this.armL = arm(1);
    this.armR = arm(-1);

    this.bob.add(vcMesh(merge(body), mat), this.head, this.armL, this.armR, this.tail);
    this.breath.add(this.bob);
    this.root.add(this.breath);
    this.root.scale.setScalar(L.scale);
    this.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
    addOutlines(this.root);
  }

  /**
   * Hediye olarak giyilen örgüler: atkı boyna, bere başa (şapkanın yerine), eldiven kollara, patik ayaklara.
   * Her çağrıda baştan kurulur.
   */
  setWorn(items: readonly Wearable[]): void {
    for (const o of this.wornParts) {
      o.removeFromParent();
      (o as THREE.Mesh).geometry?.dispose();
    }
    this.wornParts = [];
    const add = (parent: THREE.Object3D, geos: THREE.BufferGeometry[]) => {
      const m = vcMesh(merge(geos), this.mat);
      m.castShadow = true;
      parent.add(m);
      this.wornParts.push(m);
    };
    const beak = this.look.snout === 'beak';
    if (items.includes('scarf')) {
      const [c, k] = WEAR_COLORS.scarf;
      add(this.bob, [
        part(G.torus, c, [0, 0.8, 0.02], [Math.PI / 2 - 0.15, 0, 0], [0.33, 0.32, 0.55]),
        part(G.rboxSoft, c, [-0.15, 0.6, 0.32], [0.2, 0, -0.2], [0.14, 0.36, 0.07]),
        part(G.rboxSoft, k, [-0.17, 0.5, 0.34], [0.2, 0, -0.2], [0.14, 0.05, 0.075]),
        part(G.rboxSoft, k, [-0.14, 0.66, 0.33], [0.2, 0, -0.2], [0.14, 0.04, 0.075]),
      ]);
    }
    if (items.includes('beanie')) {
      const [c, k] = WEAR_COLORS.beanie;
      add(this.head, [
        part(G.sphere, c, [0, 0.12, -0.02], [-0.1, 0, 0], [0.385, 0.3, 0.37]),
        part(G.cylinder, k, [0, 0.12, -0.01], [-0.1, 0, 0], [0.395, 0.07, 0.38]),
        part(G.sphereLow, k, [0, 0.45, -0.06], [0, 0, 0], 0.09),
      ]);
      if (this.hatMesh) this.hatMesh.visible = false;
    } else if (this.hatMesh) this.hatMesh.visible = true;
    if (items.includes('mittens')) {
      const [c, k] = WEAR_COLORS.mittens;
      for (const arm of [this.armL, this.armR]) {
        add(arm, [
          part(G.sphereLow, c, [0, beak ? -0.34 : -0.27, 0.02], [0, 0, 0], [0.095, 0.1, 0.095]),
          part(G.torus, k, [0, beak ? -0.26 : -0.19, 0.02], [Math.PI / 2, 0, 0], [0.08, 0.08, 0.12]),
        ]);
      }
    }
    if (items.includes('booties')) {
      const [c, k] = WEAR_COLORS.booties;
      add(this.bob, [-1, 1].flatMap((sd) => [
        part(G.sphereLow, c, [sd * 0.17, 0.08, 0.09], [0, 0, 0], [0.15, 0.1, 0.18]),
        part(G.torus, k, [sd * 0.17, 0.15, 0.07], [Math.PI / 2, 0, 0], [0.11, 0.11, 0.12]),
      ]));
    }
    addOutlines(this.root);
  }

  /** Kafanın dünyadaki yüksekliği (etiketler için), oturma yüksekliği hariç. */
  get height(): number {
    return (this.headY + 0.45) * this.look.scale;
  }

  lookAt(p: THREE.Vector3): void {
    const wp = this.root.getWorldPosition(new THREE.Vector3());
    this.targetFacing = Math.atan2(p.x - wp.x, p.z - wp.z);
  }

  setFacing(a: number): void {
    this.targetFacing = a;
  }

  setTalking(on: boolean): void {
    this.talking = on;
  }

  /** Duyguya göre kısa bir hareket. */
  emote(mood: Mood): void {
    switch (mood) {
      case 'happy':
      case 'love':
        tweenOn(this.bob, 0.5, (v) => { this.bob.position.y = Math.sin(v * Math.PI) * 0.28; }, {
          ease: ease.linear, done: () => squash(this.bob, 1, 0.18, 0.35),
        });
        tweenOn(this.armL, 0.6, (v) => {
          const k = Math.sin(v * Math.PI);
          this.armL.rotation.z = 0.4 + k * 1.7;
          this.armR.rotation.z = -0.4 - k * 1.7;
        }, { ease: ease.linear });
        break;
      case 'surprised':
        tweenOn(this.bob, 0.35, (v) => { this.bob.position.y = Math.sin(v * Math.PI) * 0.38; }, { ease: ease.linear });
        squash(this.head, 1, 0.22, 0.4);
        break;
      case 'sad':
        tweenOn(this.head, 1.2, (v) => { this.head.rotation.x = Math.sin(v * Math.PI) * 0.35; }, { ease: ease.inOutSine });
        break;
      case 'wink':
        tweenOn(this.head, 0.6, (v) => { this.head.rotation.z = Math.sin(v * Math.PI) * 0.28; }, { ease: ease.inOutSine });
        break;
      default:
        squash(this.bob, 1, 0.1, 0.3);
    }
  }

  /** Geliş animasyonu: yerden pıt diye çıkar. */
  popIn(): void {
    const s = this.look.scale;
    this.root.scale.setScalar(0.01);
    tweenOn(this.root, 0.55, (v) => this.root.scale.setScalar(Math.max(0.01, v * s)), { ease: ease.outBack });
  }

  update(dt: number, time: number): void {
    let d = this.targetFacing - this.facing;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.facing += d * Math.min(1, 5 * dt);
    this.root.rotation.y = this.facing;
    const t = time + this.phase;
    const breathe = Math.sin(t * 2.2) * 0.03;
    this.breath.scale.set(1 - breathe * 0.5, 1 + breathe, 1 - breathe * 0.5);
    if (this.talking) {
      this.talkT += dt;
      this.head.rotation.y = Math.sin(this.talkT * 5) * 0.1;
      this.head.position.y = this.headY + Math.abs(Math.sin(this.talkT * 9)) * 0.035;
    } else {
      this.head.rotation.y *= 0.9;
      this.head.position.y = this.headY;
      this.head.rotation.z = Math.sin(t * 0.7) * 0.05;
    }
    this.tail.rotation.z = Math.sin(t * 2.4) * 0.45;
  }
}
