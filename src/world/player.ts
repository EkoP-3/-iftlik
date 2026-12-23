import * as THREE from 'three';
import { addOutlines } from '../render/rig';
import { ease, squash, tweenOn } from '../core/tween';
import { G, merge, part, vcMesh } from '../render/build';
import { modelGeo } from '../render/models';
import { toon } from '../render/toon';
import { cropFruitColor } from './crops3d';

function limb(model: string): THREE.Group {
  const g = new THREE.Group();
  g.add(vcMesh(modelGeo(model), toon(0xffffff, { vertexColors: true })));
  return g;
}

/** Çiftçi: parçaları Blender'da modellendi (tools/blender/player.py), hareketleri kodla. */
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

  /** Şapkayı değiştirir; modeller tools/blender/hats.py içinde, adı `p_hat_<kimlik>`. */
  setHat(id: string): void {
    if (id === this.hatId) return;
    this.hatId = id;
    if (this.hatMesh) this.body.remove(this.hatMesh);
    this.hatMesh = vcMesh(modelGeo(`p_hat_${id}`), this.hatMat);
    this.hatMesh.castShadow = true;
    this.body.add(this.hatMesh);
    addOutlines(this.root);
  }

  constructor() {
    const mat = toon(0xffffff, { vertexColors: true });

    this.body.add(vcMesh(modelGeo('p_torso'), mat), vcMesh(modelGeo('p_head'), mat));
    this.hatMat = mat;
    this.setHat('straw');

    this.legL = limb('p_leg');
    this.legR = limb('p_leg');
    this.legL.position.set(0.14, 0.45, 0);
    this.legR.position.set(-0.14, 0.45, 0);

    this.armL = limb('p_arm');
    this.armR = limb('p_arm');
    this.armL.position.set(0.36, 0.98, 0);
    this.armR.position.set(-0.36, 0.98, 0);
    this.armL.rotation.z = 0.25;
    this.armR.rotation.z = -0.25;

    // Sırttaki sepet
    this.basket.add(vcMesh(modelGeo('p_basket'), mat));
    this.basket.add(this.basketItems);
    this.basket.position.set(0, 0.85, -0.36);
    this.basket.rotation.x = -0.15;

    // Dedenin baltası: sağ elde, yalnızca keserken görünür
    this.axe.add(vcMesh(modelGeo('p_axe'), mat));
    this.axe.visible = false;
    this.armR.add(this.axe);

    this.body.add(this.basket, this.armL, this.armR);
    this.hop.add(this.body, this.legL, this.legR);
    this.root.userData.hero = true;
    this.root.add(this.hop);
    this.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && !o.userData.isOutline) o.castShadow = true; });
    addOutlines(this.root);
  }

  /** Sepetteki ürünleri küçük küreler olarak gösterir (taşıma hissi); hepsi tek geometri. */
  setBasket(items: string[], capacity: number): void {
    const old = this.basketItems.children[0] as THREE.Mesh | undefined;
    this.basketItems.clear();
    old?.geometry.dispose();
    const shown = items.slice(0, 18);
    if (shown.length) {
      this.basketItems.add(vcMesh(merge(shown.map((id, i) => {
        const layer = Math.floor(i / 6);
        const a = (i % 6) / 6 * Math.PI * 2 + layer * 0.5;
        const r = layer === 0 ? 0.13 : 0.08;
        return part(G.sphereLow, cropFruitColor(id), [Math.cos(a) * r, 0.17 + layer * 0.09, Math.sin(a) * r], [0, 0, 0], 0.085);
      })), toon(0xffffff, { vertexColors: true, rim: 0.2 })));
    }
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
