import * as THREE from 'three';
import { COOP_LEVELS } from '../data/animals';
import { ease, squash, tweenOn } from '../core/tween';
import type { CoopPhase } from '../game/rules';
import { worldMesh } from '../render/build';
import { Flock } from '../render/flock';
import { modelGeo } from '../render/models';
import { dropOccluder } from '../render/peek';
import { toon } from '../render/toon';
import { Chicken, chickenGroups } from './chicken';
import { COOP_POS, YARD } from './layout';
import type { Obstacle } from './environment';
import { thaw } from './season';

const EGG_COLORS = [0xfff1dc, 0xf6d2a6, 0xfff1dc, 0xffe6c8];

/** Yuva: kümesin önünde, sol tarafta (kümese göre). */
const NEST = new THREE.Vector3(-1.45, 0, 1.75);
/** Bahçedeki yem ve su kabı (coop_yard modelinde de aynı yerdeler). */
export const FEEDER = { x: YARD.maxX - 0.5, z: YARD.maxZ - 0.3 };
export const TROUGH = { x: YARD.maxX - 0.4, z: YARD.minZ + 0.5 };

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
  /** Tavukların dolaştığı eşyalar: yem kabı, su kabı, yuva. */
  private readonly keepOff = [
    { x: FEEDER.x, z: FEEDER.z, r: 0.75 }, { x: TROUGH.x, z: TROUGH.z, r: 0.8 }, { x: COOP_POS.x + NEST.x, z: COOP_POS.z + NEST.z, r: 0.95 },
  ];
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
    this.group.add(...chickenGroups());

    this.nest.position.copy(NEST);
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

    // Engeller: bina, bahçe çiti, yem ve su kabı, yuva (oyuncu bahçede tavukların arasında yürüyebilir).
    this.obstacles.push({ x: COOP_POS.x, z: COOP_POS.z, r: 2.0 });
    for (let z = YARD.minZ - 1.6; z <= YARD.maxZ + 0.21; z += 0.5) this.obstacles.push({ x: YARD.maxX + 0.6, z, r: 0.25 });
    this.obstacles.push({ x: FEEDER.x, z: FEEDER.z, r: 0.4 }, { x: TROUGH.x, z: TROUGH.z, r: 0.45 });
    this.obstacles.push({ x: COOP_POS.x + NEST.x, z: COOP_POS.z + NEST.z, r: 0.45 });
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
      this.houseMesh = worldMesh(thaw(modelGeo(`coop_${level}`), (_x, y) => (y > 1.8 ? 1 - THREE.MathUtils.smoothstep(y, 2.05, 3.1) : 0)), { hides: true, open: true });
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
    while (this.chickens.length > want) this.chickens.pop()!.dispose();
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

  /** Tavuklar birbirinin, yuvanın, yem ve su kabının içinden geçmez: yakın düşen yumuşakça kenara itilir. */
  private spread(dt: number): void {
    const push = (p: THREE.Vector3, x: number, z: number, r: number, share: number) => {
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz);
      if (d >= r) return;
      const k = ((r - d) / Math.max(d, 0.05)) * share * Math.min(1, dt * 7);
      p.x += d > 0.01 ? dx * k : 0.02;
      p.z += dz * k;
    };
    this.chickens.forEach((c, i) => {
      const p = c.root.position;
      for (let j = 0; j < i; j++) {
        const q = this.chickens[j].root.position;
        push(p, q.x, q.z, 0.85, 0.5);
        push(q, p.x, p.z, 0.85, 0.5);
      }
      for (const o of this.keepOff) push(p, o.x, o.z, o.r, 1);
      p.x = THREE.MathUtils.clamp(p.x, YARD.minX, YARD.maxX);
      p.z = THREE.MathUtils.clamp(p.z, YARD.minZ, YARD.maxZ);
    });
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
    this.spread(dt);
  }
}
