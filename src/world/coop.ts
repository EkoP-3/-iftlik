import * as THREE from 'three';
import { COOP_LEVELS } from '../data/animals';
import { ease, squash, tween, tweenOn } from '../core/tween';
import type { CoopPhase } from '../game/rules';
import { G, merge, part, seeded, worldMesh } from '../render/build';
import { outdoorContact } from '../render/contact';
import { Flock } from '../render/flock';
import { hasModel, modelGeo } from '../render/models';
import { dropOccluder } from '../render/peek';
import { toon } from '../render/toon';
import { COOP_POS, YARD } from './layout';
import type { Obstacle } from './environment';

const EGG_COLORS = [0xfff1dc, 0xf6d2a6, 0xfff1dc, 0xffe6c8];


/** Bahçedeki yem ve su kabı (coop_yard modelinde de aynı yerdeler). */
export const FEEDER = { x: YARD.maxX - 0.5, z: YARD.maxZ - 0.3 };
export const TROUGH = { x: YARD.maxX - 0.4, z: YARD.minZ + 0.5 };
/** Pofuduk tavuk. Gövde rengi değişir; ibik, gaga, yanak hep aynı. */
function chickenGeometry(body: number): THREE.BufferGeometry {
  const wing = body === 0xffffff ? 0xf3ead8 : 0xe0a86a;
  return merge([
    part(G.sphere, body, [0, 0.4, 0], [0, 0, 0], [0.32, 0.3, 0.36]),
    part(G.sphere, body, [0, 0.7, 0.2], [0, 0, 0], 0.2),
    part(G.sphereLow, wing, [0, 0.58, -0.34], [-0.5, 0, 0], [0.12, 0.2, 0.1]),
    part(G.sphereLow, wing, [0.3, 0.42, -0.02], [0, 0, 0.2], [0.07, 0.17, 0.24]),
    part(G.sphereLow, wing, [-0.3, 0.42, -0.02], [0, 0, -0.2], [0.07, 0.17, 0.24]),
    part(G.sphereLow, 0xff5e6c, [0, 0.92, 0.18], [0, 0, 0], 0.06),
    part(G.sphereLow, 0xff5e6c, [0, 0.9, 0.27], [0, 0, 0], 0.05),
    part(G.sphereLow, 0xff5e6c, [0, 0.9, 0.09], [0, 0, 0], 0.05),
    part(G.cone, 0xffb03a, [0, 0.68, 0.42], [Math.PI / 2, 0, 0], [0.06, 0.12, 0.05]),
    part(G.sphereLow, 0xff5e6c, [0, 0.58, 0.36], [0, 0, 0], [0.035, 0.05, 0.03]),
    part(G.sphereLow, 0x3a2a20, [0.09, 0.74, 0.35], [0, 0, 0], 0.03),
    part(G.sphereLow, 0x3a2a20, [-0.09, 0.74, 0.35], [0, 0, 0], 0.03),
    part(G.sphereLow, 0xffb3c7, [0.13, 0.66, 0.31], [0, 0, 0], 0.035),
    part(G.sphereLow, 0xffb3c7, [-0.13, 0.66, 0.31], [0, 0, 0], 0.035),
    part(G.cylinderLow, 0xffb03a, [0.1, 0.1, 0], [0, 0, 0], [0.025, 0.2, 0.025]),
    part(G.cylinderLow, 0xffb03a, [-0.1, 0.1, 0], [0, 0, 0], [0.025, 0.2, 0.025]),
    part(G.sphereLow, 0xffb03a, [0.1, 0.01, 0.04], [0, 0, 0], [0.05, 0.02, 0.07]),
    part(G.sphereLow, 0xffb03a, [-0.1, 0.01, 0.04], [0, 0, 0], [0.05, 0.02, 0.07]),
  ]);
}

/** Bütün tavuklar iki sürüde (beyaz, kahverengi): kaç tavuk olursa olsun birkaç çizim. */
let flocks: { white: Flock; brown: Flock } | null = null;
function chickenFlocks(): { white: Flock; brown: Flock } {
  const make = (name: string, c: number) => new Flock(hasModel(name) ? modelGeo(name) : chickenGeometry(c), toon(0xffffff, { vertexColors: true }), { outline: true });
  return (flocks ??= { white: make('chicken_white', 0xffffff), brown: make('chicken_brown', 0xf2c48d) });
}

/** Bahçede gezinen, eşelenen, mutlu olunca zıplayan tavuk. */
class Chicken {
  readonly root = new THREE.Group();
  private body = new THREE.Object3D();
  private target = new THREE.Vector3();
  private wait = 0;
  private peck = 0;
  private walkT = 0;
  private r: () => number;

  constructor(seed: number) {
    this.r = seeded(seed);
    const f = chickenFlocks();
    (seed % 3 === 1 ? f.brown : f.white).follow(this.body);
    outdoorContact().follow(this.root, 0.42);
    this.root.add(this.body);
    this.root.scale.setScalar(0.9 + this.r() * 0.2);
    this.pickTarget();
    this.root.position.copy(this.target);
    this.root.rotation.y = this.r() * Math.PI * 2;
    this.wait = this.r() * 2;
  }

  private speed = 0.75;

  private pickTarget(): void {
    const m = 0.3;
    this.target.set(
      YARD.minX + m + this.r() * (YARD.maxX - YARD.minX - 2 * m), 0,
      YARD.minZ + m + this.r() * (YARD.maxZ - YARD.minZ - 2 * m),
    );
    this.speed = 0.75;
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
    this.wait = 0;
  }

  /** Mutlu zıplama (yumurta toplanınca, kümes gelişince). */
  hop(delay = 0): void {
    tween(0.42, (v) => { this.body.position.y = Math.sin(v * Math.PI) * 0.45; }, {
      delay, ease: ease.linear, done: () => { this.body.position.y = 0; squash(this.root, this.root.scale.x, 0.2, 0.3); },
    });
  }

  /** Yeni gelen tavuk: küçükten "pıt" diye büyür. */
  popIn(delay: number): void {
    const s = this.root.scale.x;
    this.root.scale.setScalar(0.001);
    tweenOn(this.root, 0.5, (v) => this.root.scale.setScalar(Math.max(0.001, s * v)), {
      delay, ease: ease.outBack, done: () => this.root.scale.setScalar(s),
    });
  }

  update(dt: number, player: THREE.Vector3 | null): void {
    const p = this.root.position;
    if (player && this.speed < 1 && Math.hypot(p.x - player.x, p.z - player.z) < 0.95) this.flee(player);
    if (this.wait > 0) {
      this.wait -= dt;
      // Yerde eşelenme: ara ara öne eğilip gaga vurur.
      this.peck -= dt;
      if (this.peck <= 0) this.peck = 0.6 + this.r() * 1.2;
      const k = this.peck < 0.25 ? Math.sin((this.peck / 0.25) * Math.PI) : 0;
      this.body.rotation.x = k * 0.5;
      this.body.rotation.z *= 0.9;
      if (this.wait <= 0) this.pickTarget();
      return;
    }
    const dx = this.target.x - p.x, dz = this.target.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.1) { this.wait = 1 + this.r() * 3; return; }
    const sp = this.speed;
    p.x += (dx / d) * Math.min(d, sp * dt);
    p.z += (dz / d) * Math.min(d, sp * dt);
    let da = Math.atan2(dx, dz) - this.root.rotation.y;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    this.root.rotation.y += da * Math.min(1, dt * 8);
    this.walkT += dt * 12 * (this.speed / 0.75);
    // Paytak yürüyüş
    this.body.rotation.z = Math.sin(this.walkT) * 0.14;
    this.body.rotation.x = 0.08;
    if (this.body.position.y < 0.05) this.body.position.y = Math.abs(Math.sin(this.walkT)) * 0.04;
  }
}

/** Tavuk kümesi bölümü: bina (seviyeye göre), yuva + yumurtalar, çitli bahçe ve tavuklar. */
export class CoopView {
  readonly group = new THREE.Group();
  readonly obstacles: Obstacle[] = [];
  private building = new THREE.Group();
  private houseMesh: THREE.Mesh | null = null;
  private site: THREE.Mesh;
  private eggs: THREE.Object3D[] = [];
  private nest = new THREE.Group();
  private chickens: Chicken[] = [];
  private chickenLayer = new THREE.Group();
  private ring: THREE.Mesh;
  private level = -1;
  private eggsShown = -1;

  constructor() {
    this.building.position.copy(COOP_POS);
    this.group.add(this.building, this.chickenLayer);
    this.site = worldMesh(modelGeo('coop_site'));
    this.building.add(this.site);
    const yard = worldMesh(modelGeo('coop_yard'));
    yard.position.set((YARD.minX + YARD.maxX) / 2, 0, (YARD.minZ + YARD.maxZ) / 2);
    this.group.add(yard);
    const { white, brown } = chickenFlocks();
    this.group.add(white.group, brown.group);

    // Yuva: kümesin önünde, sol tarafta
    this.nest.position.set(-1.45, 0, 1.75);
    this.nest.add(worldMesh(modelGeo('nest')));
    // Yumurtalar tek sürü: renkleri kopya başına.
    const eggs = new Flock(modelGeo('egg'), toon(0xffffff, { vertexColors: true, rim: 0.25 }), { far: 34 });
    this.group.add(eggs.group);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + (i > 3 ? 0.4 : 0);
      const rr = i < 5 ? 0.26 : 0.1;
      const m = new THREE.Object3D();
      eggs.follow(m, EGG_COLORS[i % EGG_COLORS.length]);
      m.position.set(Math.cos(a) * rr, 0.26 + (i >= 5 ? 0.06 : 0), Math.sin(a) * rr);
      m.rotation.z = (i % 3 - 1) * 0.3;
      m.visible = false;
      this.eggs.push(m);
      this.nest.add(m);
    }
    this.building.add(this.nest);

    this.ring = new THREE.Mesh(new THREE.RingGeometry(2.35, 2.55, 40), new THREE.MeshBasicMaterial({ color: 0xfff6c8, transparent: true, opacity: 0.8 }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.04;
    this.ring.visible = false;
    this.building.add(this.ring);

    // Engeller: bina, bahçe çiti, yem ve su kabı (oyuncu bahçede tavukların arasında yürüyebilir).
    this.obstacles.push({ x: COOP_POS.x, z: COOP_POS.z, r: 2.0 });
    for (let z = YARD.minZ - 1.6; z <= YARD.maxZ + 0.21; z += 0.5) this.obstacles.push({ x: YARD.maxX + 0.6, z, r: 0.25 });
    this.obstacles.push({ x: FEEDER.x, z: FEEDER.z, r: 0.4 }, { x: TROUGH.x, z: TROUGH.z, r: 0.45 });
  }

  get position(): THREE.Vector3 {
    return this.building.position;
  }

  /** Bina ve tavuk sayısını seviyeye göre kurar. animate: kurulum / geliştirme anı. */
  setLevel(level: number, animate = false): void {
    if (level === this.level) return;
    const prev = this.level;
    this.level = level;
    this.site.visible = level <= 0;
    this.nest.visible = level > 0;
    if (this.houseMesh) {
      this.building.remove(this.houseMesh);
      dropOccluder(this.houseMesh);
      this.houseMesh = null;
    }
    if (level > 0) {
      this.houseMesh = worldMesh(modelGeo(`coop_${level}`), { hides: true, open: true });
      this.building.add(this.houseMesh);
      if (animate) {
        if (prev <= 0) {
          this.houseMesh.scale.setScalar(0.001);
          const m = this.houseMesh;
          tweenOn(m, 0.6, (v) => m.scale.setScalar(Math.max(0.001, v)), { ease: ease.outBack, done: () => squash(m, 1, 0.25, 0.5) });
        } else squash(this.houseMesh, 1, 0.3, 0.55);
      }
    }
    const want = level > 0 ? COOP_LEVELS[level - 1].chickens : 0;
    let k = 0;
    while (this.chickens.length < want) {
      const c = new Chicken(31 + this.chickens.length * 13);
      this.chickens.push(c);
      this.chickenLayer.add(c.root);
      if (animate) c.popIn(0.3 + k++ * 0.15);
    }
    while (this.chickens.length > want) this.chickenLayer.remove(this.chickens.pop()!.root);
  }

  setHighlighted(on: boolean, time: number): void {
    this.ring.visible = on;
    if (on) this.ring.scale.setScalar(1 + Math.sin(time * 5) * 0.025);
  }

  /** Yumurtalar toplanınca: tavuklar sevinçten zıplar, yuva "boing" yapar. */
  collectFx(): void {
    this.chickens.forEach((c, i) => c.hop(i * 0.08));
    squash(this.nest, 1, 0.3, 0.4);
  }

  celebrate(): void {
    this.chickens.forEach((c, i) => c.hop(0.2 + i * 0.1));
  }

  /** Yuvanın dünya konumu (yumurtalar oradan sepete uçar). */
  nestWorld(): THREE.Vector3 {
    return this.nest.getWorldPosition(new THREE.Vector3()).setY(0.4);
  }

  update(phase: CoopPhase, time: number, dt: number, player: THREE.Vector3 | null): void {
    const n = phase.kind === 'ready' ? Math.min(8, phase.eggs) : 0;
    if (n !== this.eggsShown) {
      const before = this.eggsShown;
      this.eggsShown = n;
      this.eggs.forEach((e, i) => {
        const show = i < n;
        if (show && !e.visible && before >= 0) {
          e.visible = true;
          e.scale.setScalar(0.001);
          tweenOn(e, 0.4, (v) => e.scale.setScalar(Math.max(0.001, v)), { delay: i * 0.07, ease: ease.outBack });
        } else e.visible = show;
      });
    }
    for (let i = 0; i < n; i++) this.eggs[i].position.y = 0.26 + (i >= 5 ? 0.06 : 0) + Math.max(0, Math.sin(time * 3 + i)) * 0.02;
    for (const c of this.chickens) c.update(dt, player);
  }
}
