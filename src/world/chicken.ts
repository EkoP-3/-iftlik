import * as THREE from 'three';
import { ease, squash, tween, tweenOn } from '../core/tween';
import { seeded } from '../render/build';
import { outdoorContact } from '../render/contact';
import { Flock } from '../render/flock';
import { modelGeo } from '../render/models';
import { toon } from '../render/toon';
import { mirrored } from './face';
import { YARD } from './layout';

/** Kanat eklemi: tools/blender/animals.py, YER['tavuk']. */
const WING = new THREE.Vector3(0.235, 0.5, 0.06);
type Kind = 'white' | 'brown';

interface Flocks { body: Flock; left: Flock; right: Flock }
let flocks: Record<Kind, Flocks> | null = null;
/** Bütün tavuklar ortak sürülerde (iki renk, gövde + iki kanat): kaç tavuk olursa olsun birkaç çizim. */
function chickenFlocks(): Record<Kind, Flocks> {
  const make = (kind: Kind): Flocks => {
    const mat = toon(0xffffff, { vertexColors: true });
    const wing = kind === 'white' ? 'chicken_wing' : 'chicken_wing_brown';
    // Kanadın gölgesi gövdeninkinin içinde kalır.
    return {
      body: new Flock(modelGeo(`chicken_${kind}`), mat, { outline: true }),
      left: new Flock(modelGeo(wing), mat, { cast: false }),
      right: new Flock(mirrored(wing), mat, { cast: false }),
    };
  };
  return (flocks ??= { white: make('white'), brown: make('brown') });
}
/** Sahneye eklenecek sürüler. */
export const chickenGroups = (): THREE.Object3D[] => Object.values(chickenFlocks()).flatMap((f) => [f.body.group, f.left.group, f.right.group]);

/** Bahçede gezinen, eşelenen, ara sıra koşan ve kanat çırpan, mutlu olunca zıplayan tavuk (tools/blender/animals.py). */
export class Chicken {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Object3D();
  private readonly wings: THREE.Object3D[] = [];
  private readonly target = new THREE.Vector3();
  private wait = 0;
  /** Bu hedefe kaç saniyedir yürüyor: yolu kapalıysa vazgeçer. */
  private trek = 0;
  private peck = 0;
  private walkT = 0;
  private readonly r: () => number;
  private speed = 0.75;
  /** Kanat çırpma gücü (0–1): yavaşça söner. */
  private flap = 0;
  private flapT = 0;
  private preenIn = 4;
  private hopY = 0;
  private lean = 0;

  constructor(seed: number) {
    this.r = seeded(seed);
    const f = chickenFlocks()[seed % 3 === 1 ? 'brown' : 'white'];
    f.body.follow(this.body);
    for (const s of [1, -1]) {
      const w = new THREE.Object3D();
      w.position.set(WING.x * s, WING.y, WING.z);
      (s > 0 ? f.left : f.right).follow(w);
      this.wings.push(w);
      this.body.add(w);
    }
    outdoorContact().follow(this.root, 0.42);
    this.root.add(this.body);
    this.root.scale.setScalar(0.9 + this.r() * 0.2);
    this.pickTarget();
    this.root.position.copy(this.target);
    this.root.rotation.y = this.r() * Math.PI * 2;
    this.wait = this.r() * 2;
    this.preenIn = 2 + this.r() * 8;
  }

  private pickTarget(): void {
    this.trek = 0;
    const m = 0.3;
    this.target.set(
      YARD.minX + m + this.r() * (YARD.maxX - YARD.minX - 2 * m), 0,
      YARD.minZ + m + this.r() * (YARD.maxZ - YARD.minZ - 2 * m),
    );
    // Ara sıra kanat çırparak küçük bir koşu.
    const run = this.r() < 0.18;
    this.speed = run ? 1.45 : 0.75;
    if (run) this.flap = 0.7;
  }

  /** Oyuncu çok yaklaşınca telaşla kenara kaçar. */
  private flee(from: THREE.Vector3): void {
    const p = this.root.position;
    const dx = p.x - from.x, dz = p.z - from.z;
    const d = Math.hypot(dx, dz) || 1;
    this.target.set(
      THREE.MathUtils.clamp(p.x + (dx / d) * 1.4, YARD.minX, YARD.maxX), 0,
      THREE.MathUtils.clamp(p.z + (dz / d) * 1.4, YARD.minZ, YARD.maxZ),
    );
    this.speed = 1.8;
    this.trek = 0;
    this.wait = 0;
    this.flap = 1;
  }

  /** Mutlu zıplama (yumurta toplanınca, kümes gelişince). */
  hop(delay = 0): void {
    tween(0.42, (v) => { this.hopY = Math.sin(v * Math.PI) * 0.45; this.flap = 1; }, {
      delay, ease: ease.linear, done: () => { this.hopY = 0; squash(this.root, this.root.scale.x, 0.2, 0.3); },
    });
  }

  /** Yeni gelen tavuk: küçükten "pıt" diye büyür. */
  popIn(delay: number): void {
    const s = this.root.scale.x;
    this.root.scale.setScalar(0.001);
    tweenOn(this.root, 0.5, (v) => this.root.scale.setScalar(Math.max(0.001, s * v)), {
      delay, ease: ease.outBack, done: () => { this.root.scale.setScalar(s); this.flap = 1; },
    });
  }

  /** Sahneden kalkınca sürülerden de çıkar. */
  dispose(): void {
    for (const f of Object.values(chickenFlocks())) {
      f.body.release(this.body);
      f.left.release(this.wings[0]);
      f.right.release(this.wings[1]);
    }
    this.root.removeFromParent();
  }

  update(dt: number, player: THREE.Vector3 | null): void {
    const p = this.root.position;
    if (player && this.speed < 1.6 && Math.hypot(p.x - player.x, p.z - player.z) < 0.95) this.flee(player);
    let step = 0, roll = 0, lean = 0;
    if (this.wait > 0) {
      this.wait -= dt;
      // Yemleme: öne eğilip iki kez peş peşe gaga vurur.
      this.peck -= dt;
      if (this.peck <= 0) this.peck = 0.9 + this.r() * 1.3;
      const k = this.peck < 0.5 ? Math.abs(Math.sin((this.peck / 0.5) * Math.PI * 2)) : 0;
      lean = (this.peck < 0.55 ? 0.22 : 0) + k * 0.42;
      if (this.wait <= 0) this.pickTarget();
    } else {
      const dx = this.target.x - p.x, dz = this.target.z - p.z;
      const d = Math.hypot(dx, dz);
      this.trek += dt;
      if (d < 0.1 || this.trek > 7) { this.wait = 1 + this.r() * 3; this.speed = 0.75; } else {
        const sp = this.speed;
        p.x += (dx / d) * Math.min(d, sp * dt);
        p.z += (dz / d) * Math.min(d, sp * dt);
        let da = Math.atan2(dx, dz) - this.root.rotation.y;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        this.root.rotation.y += da * Math.min(1, dt * 8);
        this.walkT += dt * 12 * (sp / 0.75);
        // Paytak yürüyüş; koşarken öne yatar.
        roll = Math.sin(this.walkT) * 0.13;
        step = Math.abs(Math.sin(this.walkT)) * (sp > 1 ? 0.07 : 0.04);
        lean = sp > 1 ? 0.24 : 0.06;
      }
    }
    // Ara sıra kanat silkeler.
    this.preenIn -= dt;
    if (this.preenIn <= 0) { this.preenIn = 5 + this.r() * 9; if (this.speed < 1) this.flap = 0.9; }

    this.lean += (lean - this.lean) * Math.min(1, 16 * dt);
    this.body.rotation.x = this.lean;
    this.body.rotation.z += (roll - this.body.rotation.z) * Math.min(1, 14 * dt);
    this.body.position.y = this.hopY + step;
    this.flap = Math.max(0, this.flap - dt * 1.15);
    this.flapT += dt * 26;
    const open = this.flap > 0 ? Math.min(1, this.flap * 2) * (0.6 + 0.42 * Math.sin(this.flapT)) : 0;
    this.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * (open + Math.max(0, step) * 1.2); });
  }
}
