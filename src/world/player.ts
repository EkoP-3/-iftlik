import * as THREE from 'three';
import { addOutlines } from '../render/outline';
import { ease, squash, tweenOn } from '../core/tween';
import { G, merge, part, vcMesh } from '../render/build';
import { toon } from '../render/toon';
import { cropFruitColor } from './crops3d';

const SKIN = 0xffd3ad;
const SHIRT = 0xff7a7a;
const OVERALL = 0x4a8fe7;
const BOOT = 0x7a4b2e;
const HAT = 0xf6d36b;

function limb(color: number, len: number, radius: number, handColor?: number): THREE.Group {
  const g = new THREE.Group();
  const parts = [part(G.capsuleLow, color, [0, -len / 2, 0], [0, 0, 0], [radius, len * 0.6, radius])];
  if (handColor !== undefined) parts.push(part(G.sphereLow, handColor, [0, -len - 0.02, 0], [0, 0, 0], radius * 1.25));
  g.add(vcMesh(merge(parts), toon(0xffffff, { vertexColors: true })));
  return g;
}

/** Yer tutucu çibi çiftçi: ilkel şekillerden, kodla animasyonlu. Faz 2'de GLB modelle değişecek. */
export class Player {
  readonly root = new THREE.Group();
  private hop = new THREE.Group();
  private body = new THREE.Group();
  private legL: THREE.Group;
  private legR: THREE.Group;
  private armL: THREE.Group;
  private armR: THREE.Group;
  private basket = new THREE.Group();
  private basketItems = new THREE.Group();
  private axe = new THREE.Group();
  private swinging = false;
  private walkPhase = 0;
  private moveAmount = 0;
  private wasMoving = false;
  facing = 0;
  readonly velocity = new THREE.Vector3();
  private hatMesh: THREE.Mesh | null = null;
  private hatMat!: THREE.Material;
  private hatId = '';

  /** Şapkayı değiştirir (hasır, çiçek tacı, plaj şapkası, örgü bere, ponponlu bere). */
  setHat(id: string): void {
    if (id === this.hatId) return;
    this.hatId = id;
    if (this.hatMesh) this.body.remove(this.hatMesh);
    const T = [0.08, 0, 0] as [number, number, number];
    const parts: THREE.BufferGeometry[] = [];
    if (id === 'flower') {
      parts.push(part(G.torus, 0x6cc24a, [0, 1.64, 0], [Math.PI / 2 + 0.08, 0, 0], [0.34, 0.34, 0.5]));
      [0xff9ec7, 0xffffff, 0xffd45c, 0xc9a7ff, 0xff7b9c, 0xffffff, 0xff9ec7].forEach((c, i) => {
        const a = (i / 7) * Math.PI * 2;
        parts.push(part(G.sphereLow, c, [Math.cos(a) * 0.34, 1.66 + Math.sin(a) * 0.03, Math.sin(a) * 0.34], [0, 0, 0], 0.075));
      });
    } else if (id === 'sunhat') {
      parts.push(part(G.cylinder, 0xfff1c4, [0, 1.66, 0], T, [0.72, 0.04, 0.72]));
      parts.push(part(G.sphere, 0xfff1c4, [0, 1.7, 0], T, [0.31, 0.2, 0.31]));
      parts.push(part(G.cylinder, 0x5aa8ff, [0, 1.72, 0], T, [0.32, 0.07, 0.32]));
    } else if (id === 'beanie' || id === 'bobble') {
      const c = id === 'beanie' ? 0xff9a3c : 0xff5e5e;
      parts.push(part(G.sphere, c, [0, 1.62, -0.02], T, [0.4, 0.3, 0.39]));
      parts.push(part(G.cylinder, id === 'beanie' ? 0xffd45c : 0xffffff, [0, 1.55, -0.01], T, [0.405, 0.1, 0.395]));
      if (id === 'bobble') parts.push(part(G.sphereLow, 0xffffff, [0, 1.95, 0.02], [0, 0, 0], 0.11));
    } else if (id === 'postcap') {
      parts.push(part(G.sphere, 0x5aa8ff, [0, 1.62, -0.02], T, [0.4, 0.24, 0.39]));
      parts.push(part(G.cylinder, 0x3d7fd1, [0, 1.6, 0.3], [0.25, 0, 0], [0.26, 0.03, 0.2]));
      parts.push(part(G.sphereLow, 0xffd45c, [0, 1.68, 0.36], [0, 0, 0], 0.06));
    } else if (id === 'knitbow') {
      parts.push(part(G.sphere, 0xff9ec7, [0.2, 1.72, 0.05], [0, 0, 0.5], [0.16, 0.1, 0.07]));
      parts.push(part(G.sphere, 0xff9ec7, [0.42, 1.62, 0.05], [0, 0, -0.5], [0.16, 0.1, 0.07]));
      parts.push(part(G.sphereLow, 0xff7bab, [0.31, 1.67, 0.07], [0, 0, 0], 0.07));
    } else if (id === 'tophat') {
      parts.push(part(G.cylinder, 0x6b4fa0, [0, 1.66, 0], T, [0.48, 0.04, 0.48]));
      parts.push(part(G.cylinder, 0x6b4fa0, [0, 1.86, -0.02], T, [0.28, 0.4, 0.28]));
      parts.push(part(G.cylinder, 0xffd45c, [0, 1.73, 0], T, [0.29, 0.07, 0.29]));
    } else if (id === 'leafcrown') {
      parts.push(part(G.torus, 0x8a5a36, [0, 1.64, 0], [Math.PI / 2 + 0.08, 0, 0], [0.34, 0.34, 0.45]));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const c = [0x6cc24a, 0xff9a3c, 0x4fa83a, 0xffc93c][i % 4];
        parts.push(part(G.sphereLow, c, [Math.cos(a) * 0.35, 1.7, Math.sin(a) * 0.35], [0, -a, 0.6], [0.11, 0.05, 0.07]));
      }
    } else if (id === 'mortar') {
      parts.push(part(G.sphere, 0x3a3550, [0, 1.62, -0.02], T, [0.38, 0.2, 0.37]));
      parts.push(part(G.box, 0x3a3550, [0, 1.76, -0.02], [0.08, Math.PI / 4, 0], [0.62, 0.05, 0.62]));
      parts.push(part(G.cylinderLow, 0xffc93c, [0.28, 1.68, 0.14], [0, 0, 0], [0.02, 0.2, 0.02]));
      parts.push(part(G.sphereLow, 0xffc93c, [0.28, 1.56, 0.14], [0, 0, 0], 0.04));
    } else if (id === 'catears') {
      parts.push(part(G.torus, 0xffb35c, [0, 1.68, -0.02], [0.2, 0, 0], [0.36, 0.3, 0.3]));
      for (const sx of [-1, 1]) {
        parts.push(part(G.cone, 0xffb35c, [sx * 0.22, 1.86, 0], [0, 0, -sx * 0.35], [0.12, 0.24, 0.08]));
        parts.push(part(G.cone, 0xffd0d8, [sx * 0.22, 1.85, 0.04], [0, 0, -sx * 0.35], [0.07, 0.16, 0.04]));
      }
    } else {
      parts.push(part(G.cylinder, HAT, [0, 1.66, 0], T, [0.6, 0.05, 0.6]));
      parts.push(part(G.sphere, HAT, [0, 1.7, 0], T, [0.32, 0.22, 0.32]));
      parts.push(part(G.cylinder, 0xff6b6b, [0, 1.72, 0], T, [0.33, 0.06, 0.33]));
    }
    this.hatMesh = vcMesh(merge(parts), this.hatMat);
    this.hatMesh.castShadow = true;
    this.body.add(this.hatMesh);
    addOutlines(this.root);
  }

  constructor() {
    const mat = toon(0xffffff, { vertexColors: true });

    const torso = merge([
      part(G.capsule, SHIRT, [0, 0.78, 0], [0, 0, 0], [0.3, 0.32, 0.27]),
      part(G.capsule, OVERALL, [0, 0.66, 0], [0, 0, 0], [0.31, 0.16, 0.28]),
      part(G.rboxSoft, OVERALL, [0, 0.84, 0.2], [0, 0, 0], [0.34, 0.26, 0.1]),
      part(G.sphereLow, 0xffe27a, [0.11, 0.93, 0.25], [0, 0, 0], 0.035),
      part(G.sphereLow, 0xffe27a, [-0.11, 0.93, 0.25], [0, 0, 0], 0.035),
    ]);
    const head = merge([
      part(G.sphere, SKIN, [0, 1.38, 0], [0, 0, 0], [0.4, 0.37, 0.38]),
      part(G.sphere, 0x2b2230, [0.13, 1.4, 0.34], [0, 0, 0], [0.05, 0.07, 0.03]),
      part(G.sphere, 0x2b2230, [-0.13, 1.4, 0.34], [0, 0, 0], [0.05, 0.07, 0.03]),
      part(G.sphere, 0xffffff, [0.145, 1.425, 0.365], [0, 0, 0], 0.015),
      part(G.sphere, 0xffffff, [-0.115, 1.425, 0.365], [0, 0, 0], 0.015),
      part(G.sphere, 0xff9e9e, [0.24, 1.3, 0.29], [0, 0, 0], [0.07, 0.04, 0.03]),
      part(G.sphere, 0xff9e9e, [-0.24, 1.3, 0.29], [0, 0, 0], [0.07, 0.04, 0.03]),
      part(G.sphereLow, 0xffb98d, [0, 1.33, 0.38], [0, 0, 0], 0.045),
      part(G.sphere, 0x8a5a36, [0, 1.6, -0.05], [0, 0, 0], [0.38, 0.18, 0.36]),
    ]);
    this.body.add(vcMesh(torso, mat), vcMesh(head, mat));
    this.hatMat = mat;
    this.setHat('straw');

    this.legL = limb(OVERALL, 0.38, 0.11);
    this.legR = limb(OVERALL, 0.38, 0.11);
    this.legL.position.set(0.14, 0.45, 0);
    this.legR.position.set(-0.14, 0.45, 0);
    const boot = merge([part(G.sphere, BOOT, [0, -0.38, 0.05], [0, 0, 0], [0.13, 0.09, 0.17])]);
    this.legL.add(vcMesh(boot, mat));
    this.legR.add(vcMesh(boot, mat));

    this.armL = limb(SHIRT, 0.3, 0.085, SKIN);
    this.armR = limb(SHIRT, 0.3, 0.085, SKIN);
    this.armL.position.set(0.36, 0.98, 0);
    this.armR.position.set(-0.36, 0.98, 0);
    this.armL.rotation.z = 0.25;
    this.armR.rotation.z = -0.25;

    // Sırttaki sepet
    const basketGeo = merge([
      part(G.cylinder, 0xc8874f, [0, 0, 0], [0, 0, 0], [0.24, 0.3, 0.24]),
      part(G.torus, 0xa86b3a, [0, 0.15, 0], [Math.PI / 2, 0, 0], [0.24, 0.24, 0.24]),
      part(G.torus, 0xa86b3a, [0, -0.05, 0], [Math.PI / 2, 0, 0], [0.245, 0.245, 0.2]),
    ]);
    this.basket.add(vcMesh(basketGeo, mat));
    this.basket.add(this.basketItems);
    this.basket.position.set(0, 0.85, -0.36);
    this.basket.rotation.x = -0.15;

    // Dedenin baltası: sağ elde, yalnızca keserken görünür
    const axeGeo = merge([
      part(G.cylinderLow, 0xc68a52, [0, -0.62, 0], [0, 0, 0], [0.035, 0.7, 0.035]),
      part(G.cylinderLow, 0xff6b6b, [0, -0.38, 0], [0, 0, 0], [0.045, 0.12, 0.045]),
      part(G.rboxSoft, 0xb8c4cc, [0, -0.92, 0.1], [0, 0, 0], [0.08, 0.2, 0.26]),
      part(G.rbox, 0xe9f0f4, [0, -0.92, 0.24], [0, 0, 0], [0.06, 0.24, 0.06]),
    ]);
    this.axe.add(vcMesh(axeGeo, mat));
    this.axe.visible = false;
    this.armR.add(this.axe);

    this.body.add(this.basket, this.armL, this.armR);
    this.hop.add(this.body, this.legL, this.legR);
    this.root.add(this.hop);
    this.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && !o.userData.isOutline) o.castShadow = true; });
    addOutlines(this.root);
  }

  /** Sepetteki ürünleri küçük küreler olarak gösterir (taşıma hissi). */
  setBasket(items: string[], capacity: number): void {
    this.basketItems.clear();
    const shown = items.slice(0, 18);
    shown.forEach((id, i) => {
      const layer = Math.floor(i / 6);
      const a = (i % 6) / 6 * Math.PI * 2 + layer * 0.5;
      const r = layer === 0 ? 0.13 : 0.08;
      const m = new THREE.Mesh(G.sphereLow, toon(cropFruitColor(id), { rim: 0.2 }));
      m.scale.setScalar(0.085);
      m.position.set(Math.cos(a) * r, 0.17 + layer * 0.09, Math.sin(a) * r);
      this.basketItems.add(m);
    });
    void capacity;
  }

  bounceBasket(): void {
    squash(this.basket, 1, 0.3, 0.45);
  }

  /** Eğilip toplama hareketi. */
  doAction(): void {
    tweenOn(this.body, 0.35, (v) => {
      const k = Math.sin(v * Math.PI);
      this.body.rotation.x = k * 0.35;
      this.armL.rotation.x = -k * 1.2;
      this.armR.rotation.x = -k * 1.2;
    }, { ease: ease.linear, done: () => { this.body.rotation.x = 0; } });
  }

  /** Belirtilen noktaya anında döner (ör. ağaca, Nine'ye). */
  faceTo(p: THREE.Vector3): void {
    this.facing = Math.atan2(p.x - this.root.position.x, p.z - this.root.position.z);
    this.root.rotation.y = this.facing;
  }

  /** Balta sallama: kaldır, indir (darbe anında onImpact), geri çek. */
  swingAxe(onImpact: () => void): void {
    this.swinging = true;
    this.axe.visible = true;
    let hit = false;
    tweenOn(this.armR, 0.42, (v) => {
      // 0-0.5 kaldır, 0.5-0.72 indir, sonrası toparlan
      let th: number;
      if (v < 0.5) th = -3.0 * ease.outQuad(v / 0.5);
      else if (v < 0.72) th = -3.0 + 1.75 * ease.inQuad((v - 0.5) / 0.22);
      else th = -1.25 * (1 - (v - 0.72) / 0.28);
      this.armR.rotation.x = th;
      this.body.rotation.x = v > 0.5 && v < 0.9 ? Math.sin(((v - 0.5) / 0.4) * Math.PI) * 0.25 : 0;
      if (!hit && v >= 0.72) { hit = true; onImpact(); }
    }, {
      ease: ease.linear,
      done: () => {
        if (!hit) onImpact();
        this.swinging = false;
        this.body.rotation.x = 0;
        this.armR.rotation.x = 0;
        setTimeout(() => { if (!this.swinging) this.axe.visible = false; }, 900);
      },
    });
  }

  celebrate(): void {
    tweenOn(this.armL, 0.6, (v) => {
      this.hop.position.y = Math.sin(v * Math.PI) * 0.5;
      this.armL.rotation.z = 0.25 + Math.sin(v * Math.PI) * 2.2;
      this.armR.rotation.z = -0.25 - Math.sin(v * Math.PI) * 2.2;
    }, { ease: ease.linear, done: () => { this.hop.position.y = 0; squash(this.hop, 1, 0.2, 0.4); } });
  }

  /**
   * @param move dünya uzayında hareket yönü (uzunluk 0..1)
   * @param speed m/sn
   */
  update(dt: number, move: THREE.Vector3, speed: number, time: number): void {
    const target = move.clone().multiplyScalar(speed);
    const accel = move.lengthSq() > 0 ? 14 : 18;
    this.velocity.lerp(target, Math.min(1, accel * dt));
    this.root.position.addScaledVector(this.velocity, dt);

    const sp = this.velocity.length();
    const moving = sp > 0.3;
    if (moving) {
      const targetAngle = Math.atan2(this.velocity.x, this.velocity.z);
      let d = targetAngle - this.facing;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.facing += d * Math.min(1, 14 * dt);
      this.root.rotation.y = this.facing;
    }
    if (moving !== this.wasMoving) {
      squash(this.hop, 1, moving ? 0.12 : 0.18, 0.35);
      this.wasMoving = moving;
    }

    this.moveAmount += ((moving ? Math.min(1, sp / 4) : 0) - this.moveAmount) * Math.min(1, 10 * dt);
    this.walkPhase += dt * (6 + sp * 1.6);
    const s = Math.sin(this.walkPhase);
    const m = this.moveAmount;
    this.legL.rotation.x = s * 0.8 * m;
    this.legR.rotation.x = -s * 0.8 * m;
    if (this.body.rotation.x === 0 && !this.swinging) {
      this.armL.rotation.x = -s * 0.7 * m;
      this.armR.rotation.x = s * 0.7 * m;
    }
    // Yürürken zıplama, dururken nefes alma.
    const bob = Math.abs(Math.cos(this.walkPhase)) * 0.09 * m;
    const breathe = Math.sin(time * 2.2) * 0.015 * (1 - m);
    this.body.position.y = bob + breathe;
    this.basket.rotation.z = Math.sin(this.walkPhase) * 0.08 * m;
  }

  get position(): THREE.Vector3 {
    return this.root.position;
  }
}
