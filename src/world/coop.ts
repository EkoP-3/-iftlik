import * as THREE from 'three';
import { setSurf, tagWood } from '../render/surfaces';
import { COOP_LEVELS } from '../data/animals';
import { ease, squash, tween, tweenOn } from '../core/tween';
import type { CoopPhase } from '../game/rules';
import { G, merge, part, seeded, worldMesh } from '../render/build';
import { outdoorContact } from '../render/contact';
import { Flock } from '../render/flock';
import { hasModel, modelGeo } from '../render/models';
import { dropOccluder } from '../render/peek';
import { toon } from '../render/toon';
import { fenceGeometry } from './environment';
import { COOP_POS, YARD } from './layout';
import type { Obstacle } from './environment';

const WOOD = 0xd39a62;
const WOOD_DARK = 0xa8703f;
const WALL = 0xffe7b3;
const ROOF = 0xff8fa3;
const ROOF_DARK = 0xff6b88;
const GOLD = 0xffc93c;
const WHITE = 0xfffaf0;
const EGG_COLORS = [0xfff1dc, 0xf6d2a6, 0xfff1dc, 0xffe6c8];


/** Yan kulübe (yuva kutusu): kümesin yanına eklenen küçük çıkıntı. */
function annex(x: number, parts: THREE.BufferGeometry[]): void {
  const s = Math.sign(x);
  parts.push(
    part(G.rboxSoft, WALL, [x, 0.95, 0.05], [0, 0, 0], [0.8, 0.9, 1.3]),
    part(G.rboxSoft, ROOF, [x + s * 0.06, 1.5, 0.05], [0, 0, -s * 0.35], [0.95, 0.14, 1.5]),
    part(G.cylinder, 0x6b4630, [x, 0.95, 0.72], [Math.PI / 2, 0, 0], [0.2, 0.04, 0.2]),
    part(G.torus, WHITE, [x, 0.95, 0.73], [0, 0, 0], 0.22),
  );
}

/** Seviyeye göre büyüyüp süslenen kümes binası (tek geometri). */
function coopGeometry(level: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const trim = level >= 5 ? GOLD : ROOF_DARK;
  // Ayaklar ve taban
  for (const x of [-1.2, 1.2]) for (const z of [-0.85, 0.85]) parts.push(part(G.cylinderLow, WOOD_DARK, [x, 0.25, z], [0, 0, 0], [0.12, 0.5, 0.12]));
  parts.push(part(G.rbox, WOOD, [0, 0.5, 0], [0, 0, 0], [3.0, 0.2, 2.3]));
  // Gövde ve dikey tahta çizgileri
  parts.push(part(G.rboxSoft, WALL, [0, 1.42, 0], [0, 0, 0], [2.8, 1.75, 2.1]));
  for (const x of [-0.95, 0.95]) parts.push(part(G.rbox, 0xf3cf8c, [x, 1.4, 1.04], [0, 0, 0], [0.07, 1.5, 0.05]));
  // Üçgen alınlık (çatı ile gövde arası)
  parts.push(part(G.box, WALL, [0, 2.3, 0], [Math.PI / 4, 0, 0], [2.74, 1.34, 1.34]));
  parts.push(part(G.cylinder, 0xfff3e0, [0, 2.62, 1.0], [Math.PI / 2, 0, 0], [0.2, 0.03, 0.2]));
  parts.push(part(G.torus, WHITE, [0, 2.62, 1.01], [0, 0, 0], 0.22));
  // Dik beşik çatı + mahya + kenarda tatlı toplar
  for (const s of [1, -1]) {
    parts.push(part(G.rboxSoft, ROOF, [0, 2.7, s * 0.55], [s * 0.85, 0, 0], [3.3, 0.18, 1.65]));
    for (let i = 0; i < 9; i++) parts.push(part(G.sphereLow, trim, [-1.6 + i * 0.4, 2.04, s * 1.12], [0, 0, 0], 0.12));
    // Pul pul kiremit sıraları
    for (const d of [0.5, 1.0]) {
      const y = 3.33 - 0.75 * d + 0.66 * 0.1, z = s * (0.66 * d + 0.75 * 0.1);
      for (let i = 0; i < 8; i++) {
        parts.push(part(G.sphereLow, ROOF_DARK, [-1.4 + i * 0.4 + (d === 1 ? 0.2 : 0), y, z], [s * 0.85, 0, 0], [0.2, 0.05, 0.13]));
      }
    }
  }
  parts.push(part(G.cylinder, trim, [0, 3.33, 0], [0, 0, Math.PI / 2], [0.13, 3.35, 0.13]));
  // Yuvarlak kapı, rampa, pencere
  parts.push(part(G.cylinder, 0x6b4630, [0, 1.12, 1.06], [Math.PI / 2, 0, 0], [0.42, 0.04, 0.42]));
  parts.push(part(G.torus, level >= 5 ? GOLD : WHITE, [0, 1.12, 1.08], [0, 0, 0], 0.46));
  parts.push(part(G.rbox, WOOD, [0, 0.42, 1.62], [0.62, 0, 0], [0.62, 0.06, 1.35]));
  for (let i = 0; i < 4; i++) parts.push(part(G.rbox, WOOD_DARK, [0, 0.2 + i * 0.16, 2.12 - i * 0.26], [0.62, 0, 0], [0.6, 0.05, 0.05]));
  parts.push(part(G.cylinder, 0x9fe3ff, [-0.98, 1.62, 1.06], [Math.PI / 2, 0, 0], [0.26, 0.03, 0.26]));
  parts.push(part(G.torus, WHITE, [-0.98, 1.62, 1.08], [0, 0, 0], 0.28));
  parts.push(part(G.box, WHITE, [-0.98, 1.62, 1.09], [0, 0, 0], [0.04, 0.5, 0.03]));
  // Kapı önünde saman
  const r = seeded(77);
  for (let i = 0; i < 10; i++) {
    parts.push(part(G.sphereLow, 0xf2cf6b, [(r() - 0.5) * 1.6, 0.05, 1.3 + r() * 0.9], [0, r() * 3, 0], [0.16, 0.05, 0.1]));
  }
  // Kalp tabelası
  parts.push(part(G.sphereLow, ROOF_DARK, [0.94, 1.78, 1.1], [0, 0, 0], [0.13, 0.13, 0.05]));
  parts.push(part(G.sphereLow, ROOF_DARK, [1.1, 1.78, 1.1], [0, 0, 0], [0.13, 0.13, 0.05]));
  parts.push(part(G.cone, ROOF_DARK, [1.02, 1.62, 1.1], [Math.PI, 0, 0], [0.19, 0.2, 0.05]));

  if (level >= 2) {
    // Çiçek kutusu + sol yuva kulübesi
    parts.push(part(G.rbox, WOOD_DARK, [-0.98, 1.2, 1.16], [0, 0, 0], [0.75, 0.2, 0.22]));
    [0xff9ec7, 0xffffff, 0xffd45c, 0xc9a7ff, 0xff7b7b].forEach((c, i) => {
      parts.push(part(G.sphereLow, 0x5cc05a, [-1.26 + i * 0.14, 1.33, 1.17], [0, 0, 0], 0.07));
      parts.push(part(G.sphereLow, c, [-1.26 + i * 0.14, 1.4, 1.2], [0, 0, 0], 0.065));
    });
    annex(-1.78, parts);
  }
  if (level >= 3) {
    // Mahyada horoz rüzgârgülü + köşe süsleri
    parts.push(part(G.cylinderLow, WOOD_DARK, [0.9, 3.6, 0], [0, 0, 0], [0.03, 0.6, 0.03]));
    parts.push(part(G.sphereLow, 0xff6b6b, [0.9, 3.97, 0], [0, 0, 0], [0.16, 0.13, 0.08]));
    parts.push(part(G.sphereLow, 0xff6b6b, [1.04, 4.1, 0], [0, 0, 0], [0.08, 0.09, 0.06]));
    parts.push(part(G.sphereLow, 0xffb03a, [0.76, 4.05, 0], [0, 0, 0.5], [0.1, 0.06, 0.05]));
    parts.push(part(G.cone, 0xffb03a, [0.9, 3.87, 0], [0, 0, 0], [0.04, 0.1, 0.04]));
    for (const x of [-1.38, 1.38]) parts.push(part(G.rbox, 0xf3cf8c, [x, 1.42, 1.0], [0, 0, 0], [0.12, 1.7, 0.12]));
  }
  if (level >= 4) {
    // Sağ yuva kulübesi + kapı feneri
    annex(1.78, parts);
    parts.push(part(G.cylinderLow, WOOD_DARK, [0.62, 1.7, 1.14], [0, 0, 0], [0.03, 0.3, 0.03]));
    parts.push(part(G.sphereLow, 0xffe27a, [0.62, 1.48, 1.18], [0, 0, 0], 0.11));
    parts.push(part(G.cylinderLow, WOOD_DARK, [0.62, 1.6, 1.18], [0, 0, 0], [0.09, 0.04, 0.09]));
  }
  if (level >= 5) {
    // Altın yıldız
    const star = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      const rr = i % 2 ? 0.14 : 0.32;
      if (i === 0) star.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else star.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    const sg = new THREE.ExtrudeGeometry(star, { depth: 0.1, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 });
    sg.translate(0, 0, -0.05);
    parts.push(part(sg, GOLD, [-0.7, 3.8, 0], [0, 0, 0], 1));
    parts.push(part(G.cylinderLow, WOOD_DARK, [-0.7, 3.5, 0], [0, 0, 0], [0.03, 0.3, 0.03]));
  }
  return merge(parts);
}

/** Kurulmamış kümesin yeri: toprak, tahta yığını ve tabela. */
function siteGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    setSurf(part(G.cylinder, 0xc99a6a, [0, 0.02, 0], [0, 0, 0], [1.9, 0.04, 1.6]), 'soil'), // toprak zemin (tahta sanılmasın)
    part(G.cylinderLow, WOOD_DARK, [1.3, 0.6, 1.2], [0, 0, 0], [0.07, 1.2, 0.07]),
    part(G.rboxSoft, WOOD, [1.3, 1.15, 1.25], [0, 0, 0], [0.9, 0.5, 0.1]),
  ];
  for (let i = 0; i < 4; i++) {
    parts.push(part(G.rbox, i % 2 ? WOOD : 0xe8b47a, [-0.5 + (i % 2) * 0.1, 0.1 + i * 0.16, 0], [0, i * 0.15, 0], [1.6, 0.14, 0.32]));
  }
  for (const [x, z] of [[-1.1, -0.9], [1.1, -0.9], [-1.1, 0.9]] as const) {
    parts.push(part(G.cylinderLow, WOOD_DARK, [x, 0.3, z], [0, 0, 0], [0.06, 0.6, 0.06]));
  }
  return merge(parts);
}

/** Tavuk bahçesi: kümesin önünde toprak alan, doğu kenarında alçak beyaz çit, yem ve su kabı. */
export const FEEDER = { x: YARD.maxX - 0.5, z: YARD.maxZ - 0.3 };
export const TROUGH = { x: YARD.maxX - 0.4, z: YARD.minZ + 0.5 };
function yardGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const { minX, maxX, minZ, maxZ } = YARD;
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
  parts.push(setSurf(part(G.cylinder, 0xe8cc96, [cx, 0.012, cz - 0.3], [0, 0, 0], [(maxX - minX) / 2 + 0.3, 0.02, (maxZ - minZ) / 2 + 0.5]), 'sand'));
  // Doğu kenarında alçak beyaz çit
  const fx = maxX + 0.6;
  parts.push(fenceGeometry([[fx, minZ - 1.6, fx, maxZ + 0.2, 5]], true));
  // Su kabı ve yem tepsisi
  parts.push(part(G.rbox, 0x7fc8f8, [TROUGH.x, 0.12, TROUGH.z], [0, 1.4, 0], [0.9, 0.2, 0.35]));
  parts.push(part(G.rbox, 0xbfe9ff, [TROUGH.x, 0.2, TROUGH.z], [0, 1.4, 0], [0.74, 0.04, 0.22]));
  parts.push(part(G.cylinder, WOOD, [FEEDER.x, 0.08, FEEDER.z], [0, 0, 0], [0.42, 0.14, 0.42]));
  const r = seeded(5);
  for (let i = 0; i < 14; i++) {
    const a = r() * Math.PI * 2, d = r() * 0.32;
    parts.push(part(G.sphereLow, 0xffd45c, [FEEDER.x + Math.cos(a) * d, 0.17, FEEDER.z + Math.sin(a) * d], [0, 0, 0], 0.045));
  }
  return merge(parts);
}

function nestGeometry(): THREE.BufferGeometry {
  const parts = [part(G.cylinder, 0xd9a85a, [0, 0.08, 0], [0, 0, 0], [0.5, 0.16, 0.5])];
  const r = seeded(9);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    parts.push(part(G.sphereLow, i % 2 ? 0xf2cf6b : 0xe8b94f, [Math.cos(a) * 0.48, 0.18, Math.sin(a) * 0.48], [0, a, 0], [0.16, 0.08, 0.1 + r() * 0.04]));
  }
  return merge(parts);
}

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
    this.site = worldMesh(hasModel('coop_site') ? modelGeo('coop_site') : tagWood(siteGeometry()));
    this.building.add(this.site);
    const yard = worldMesh(hasModel('coop_yard') ? modelGeo('coop_yard') : tagWood(yardGeometry()));
    this.group.add(yard);
    const { white, brown } = chickenFlocks();
    this.group.add(white.group, brown.group);

    // Yuva: kümesin önünde, sol tarafta
    this.nest.position.set(-1.45, 0, 1.75);
    this.nest.add(worldMesh(hasModel('nest') ? modelGeo('nest') : tagWood(nestGeometry())));
    // Yumurtalar tek sürü: renkleri kopya başına.
    const eggs = new Flock(part(G.sphere, 0xffffff, [0, 0, 0], [0, 0, 0], 1), toon(0xffffff, { vertexColors: true, rim: 0.25 }), { far: 34 });
    this.group.add(eggs.group);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + (i > 3 ? 0.4 : 0);
      const rr = i < 5 ? 0.26 : 0.1;
      const m = new THREE.Object3D();
      eggs.follow(m, EGG_COLORS[i % EGG_COLORS.length]);
      m.scale.set(0.11, 0.14, 0.11);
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
      this.houseMesh = worldMesh(hasModel(`coop_${level}`) ? modelGeo(`coop_${level}`) : tagWood(coopGeometry(level)), { hides: true });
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
          e.scale.set(0.001, 0.001, 0.001);
          tweenOn(e, 0.4, (v) => e.scale.set(0.11 * v, 0.14 * v, 0.11 * v), { delay: i * 0.07, ease: ease.outBack });
        } else e.visible = show;
      });
    }
    for (let i = 0; i < n; i++) this.eggs[i].position.y = 0.26 + (i >= 5 ? 0.06 : 0) + Math.max(0, Math.sin(time * 3 + i)) * 0.02;
    for (const c of this.chickens) c.update(dt, player);
  }
}
