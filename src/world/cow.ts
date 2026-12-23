import * as THREE from 'three';
import { ease, squash, tweenOn } from '../core/tween';
import type { CowPhase } from '../game/rules';
import { vcMesh } from '../render/build';
import { modelGeo } from '../render/models';
import { addOutlines } from '../render/rig';
import { toon } from '../render/toon';

/** Eklem yerleri: tools/blender/animals.py, YER['inek']. */
const HEAD = new THREE.Vector3(0, 1.42, 0.82), JAW = new THREE.Vector3(0, -0.16, 0.3), BELL = new THREE.Vector3(0, 0.99, 0.905), TAIL = new THREE.Vector3(0, 1.22, -0.76);
/** Kulak dibi, kafa uzayında (sol). */
const EAR = new THREE.Vector3(0.315, 0.165, -0.055);
/** Göz hizası: göz bu yükseklikte ezilerek kırpılır. */
const EYE_Y = 0.055;
const SCALE = 0.92;

const bump = (v: number): number => Math.sin(v * Math.PI);

/**
 * İnek: koridora bakar, geviş getirir, kuyruğunu sallar, göz kırpar, kulak oynatır; oyuncu yaklaşınca kafasını çevirir.
 * Her ineğin deseni ayrı modeldir (tools/blender/animals.py); çene, çan ve göz ortaktır.
 */
export class CowView {
  readonly root = new THREE.Group();
  private readonly bob = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly jaw: THREE.Mesh;
  private readonly tail: THREE.Mesh;
  private readonly bell: THREE.Mesh;
  private readonly eye: THREE.Mesh;
  private readonly shut: THREE.Mesh;
  private readonly ears: THREE.Group[] = [];
  private lookYaw = 0;
  private readonly phase: number;
  private shown = false;
  private blinkIn = 2;
  private blink = 0;
  private joy = 0;
  private flick = 0;
  private flickIn = 3;
  private flickSide = 0;
  /** Yutkunma arası: çene bir süre durur, sonra yine çiğner. */
  private chew = 1;
  /** Kısa hareketlerin eklediği değerler. */
  private readonly fx = { hop: 0, shake: 0 };
  private bellV = 0;
  private bellA = 0;
  private lastYaw = 0;

  /** facing: durduğu yerde baktığı yön (bölmeden koridora). */
  constructor(readonly index: number, spot: { x: number; z: number }, private readonly facing: number) {
    const mat = toon(0xffffff, { vertexColors: true, rim: 0.2 });
    const mesh = (name: string, at?: THREE.Vector3) => {
      const m = vcMesh(modelGeo(name), mat);
      if (at) m.position.copy(at);
      return m;
    };
    this.phase = (index * 3.7 + 1.3) % 10;
    this.jaw = mesh('cow_jaw', JAW);
    this.eye = mesh('cow_eye');
    this.shut = mesh('cow_shut');
    this.shut.visible = false;
    this.head.add(mesh(`cow_head_${index}`), this.jaw, this.eye, this.shut);
    for (const s of [1, -1]) {
      const g = new THREE.Group(), m = mesh(`cow_ear_${s > 0 ? 'l' : 'r'}_${index}`);
      g.position.set(EAR.x * s, EAR.y, EAR.z);
      m.position.copy(g.position).negate();
      g.add(m);
      this.ears.push(g);
      this.head.add(g);
    }
    this.head.position.copy(HEAD);
    this.bell = mesh('cow_bell', BELL);
    this.tail = mesh(`cow_tail_${index}`, TAIL);
    this.bob.add(mesh(`cow_body_${index}`), this.head, this.bell, this.tail);
    this.root.add(this.bob);
    this.root.position.set(spot.x, 0, spot.z);
    this.root.rotation.y = facing;
    this.root.scale.setScalar(SCALE);
    this.root.userData.foot = 1.05;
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
      tweenOn(this.root, 0.6, (v) => this.root.scale.setScalar(Math.max(0.01, v * SCALE)), { ease: ease.outBack });
    }
  }

  /** Sağılınca: zıplar, kafasını sallar, çanı çalar, gözünü yumar. */
  milkFx(): void {
    const { fx } = this;
    this.joy = 1.6;
    tweenOn(this.bob, 0.45, (v) => { fx.hop = bump(v) * 0.22; }, {
      ease: ease.linear, done: () => { fx.hop = 0; squash(this.bob, 1, 0.12, 0.3); this.bellV += 7; },
    });
    tweenOn(this.head, 0.7, (v) => { fx.shake = Math.sin(v * Math.PI * 3) * 0.22 * (1 - v); }, { ease: ease.linear, done: () => { fx.shake = 0; } });
  }

  update(ph: CowPhase | null, time: number, dt: number, player: THREE.Vector3): void {
    if (!this.shown) return;
    const t = time + this.phase, { fx } = this;
    // Oyuncu yaklaşınca ona doğru bakar (yalnızca kafa)
    const wp = this.root.position;
    const dx = player.x - wp.x, dz = player.z - wp.z;
    const near = Math.hypot(dx, dz) < 3.4;
    const a = Math.atan2(dx, dz) - this.facing;
    const want = near ? THREE.MathUtils.clamp(Math.atan2(Math.sin(a), Math.cos(a)), -0.7, 0.7) : Math.sin(t * 0.3) * 0.25 + Math.sin(t * 0.17) * 0.1;
    this.lookYaw += (want - this.lookYaw) * Math.min(1, 3.5 * dt);

    // Geviş: çene yana kaya kaya çiğner, ara sıra yutkunup durur.
    const rest = Math.sin(t * 0.42) > 0.86 ? 0 : 1;
    this.chew += (rest - this.chew) * Math.min(1, 4 * dt);
    const c = t * 4.6;
    this.jaw.position.set(JAW.x + Math.sin(c) * 0.016 * this.chew, JAW.y - Math.max(0, Math.sin(c + 0.8)) * 0.032 * this.chew, JAW.z);
    this.jaw.rotation.set(0, Math.sin(c) * 0.07 * this.chew, Math.sin(c) * 0.05 * this.chew);

    // Nefes ve ağır ağır baş sallama; süt hazırsa sevinçle sallanır.
    const ready = ph?.kind === 'ready';
    const br = Math.sin(t * 1.5);
    this.bob.position.y = fx.hop;
    this.head.position.y = HEAD.y + br * 0.02;
    this.head.rotation.set(ready ? Math.sin(t * 5) * 0.06 : Math.sin(t * 0.5) * 0.05 + 0.02, this.lookYaw, fx.shake + Math.sin(t * 0.36) * 0.035);

    // Kuyruk: yavaş salınır, arada sinek kovar gibi savurur.
    const swat = Math.max(0, Math.sin(t * 0.55) - 0.82) * 5;
    this.tail.rotation.z = Math.sin(t * 1.7) * 0.28 + Math.sin(t * 7.5) * 0.4 * swat;
    this.tail.rotation.x = -0.05 + Math.abs(Math.sin(t * 1.7)) * 0.08;

    // Çan sarkaç gibi: kafa dönünce geriden gelir.
    this.bellV += (-60 * this.bellA - 2.6 * this.bellV + (this.lookYaw - this.lastYaw) / Math.max(dt, 0.004) * 1.6) * Math.min(dt, 0.033);
    this.lastYaw = this.lookYaw;
    this.bellA = THREE.MathUtils.clamp(this.bellA + this.bellV * Math.min(dt, 0.033), -0.55, 0.55);
    this.bell.rotation.z = this.bellA + Math.sin(t * 2.3) * 0.05 * this.chew;

    // Kulaklar ara sıra tek tek oynar.
    this.flickIn -= dt;
    if (this.flickIn <= 0) { this.flickIn = 1.5 + Math.random() * 3.5; this.flick = 1; this.flickSide = Math.random() < 0.5 ? 0 : 1; }
    this.flick = Math.max(0, this.flick - dt * 2.6);
    this.ears.forEach((e, i) => {
      const k = i ? -1 : 1, f = i === this.flickSide ? Math.sin(this.flick * Math.PI * 3) * this.flick : 0;
      e.rotation.set(f * 0.2, 0, k * (Math.sin(t * 0.9 + i) * 0.04 - 0.03 + f * 0.3) - this.lookYaw * 0.12);
    });

    // Göz: ağır kırpma; sevinince gülümseyen yumuk göz.
    this.blinkIn -= dt;
    if (this.blinkIn <= 0) { this.blinkIn = 2.5 + Math.random() * 4; this.blink = 1; }
    this.blink = Math.max(0, this.blink - dt / 0.26);
    this.joy = Math.max(0, this.joy - dt);
    const lid = 1 - 0.93 * bump(this.blink);
    this.shut.visible = this.joy > 0;
    this.eye.visible = !this.shut.visible;
    this.eye.scale.y = lid;
    this.eye.position.y = EYE_Y * (1 - lid);
  }
}
