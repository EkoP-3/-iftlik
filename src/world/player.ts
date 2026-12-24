import * as THREE from 'three';
import { addOutlines } from '../render/rig';
import { ease, squash, tweenOn } from '../core/tween';
import { G, merge, part, vcMesh } from '../render/build';
import { modelGeo } from '../render/models';
import { toon } from '../render/toon';
import type { Mood } from '../data/quests';
import { cropFruitColor } from './crops3d';
import { Face } from './face';

/** Boyun: kafa ve şapka buradan döner (parçalar gövdenin uzayında modellenir). */
const NECK = 1.1;

/** Boşta hareketlerin eklem değerleri: hepsi durağan duruşa eklenir. */
interface Loose { armL: [x: number, z: number]; armR: [x: number, z: number]; head: [x: number, y: number, z: number]; body: [x: number, z: number]; hat: number; basket: number; hop: number; yawn: number; toe: number; reach: number }
const STILL: Loose = { armL: [0, 0], armR: [0, 0], head: [0, 0, 0], body: [0, 0], hat: 0, basket: 0, hop: 0, yawn: 0, toe: 0, reach: 0 };
const bump = (v: number): number => Math.sin(v * Math.PI);
/** Başta ve sonda yumuşayan "tut" eğrisi. */
const hold = (v: number, k = 4): number => ease.inOutSine(Math.max(0, Math.min(1, Math.min(v, 1 - v) * k)));

/** Çiftçinin boşta hareketleri: süre ve 0–1 zamana göre duruş. */
const LOOSE: { dur: number; pose: (v: number) => Loose }[] = [
  // Gerinip esneme: kollar yukarı, bel geriye, parmak ucunda.
  { dur: 2.8, pose: (v) => { const k = hold(v, 3.2), w = Math.sin(v * 26) * 0.05 * k; return { ...STILL, armL: [-0.25 * k, (2.25 + w) * k], armR: [-0.25 * k, -(2.25 - w) * k], head: [-0.24 * k, 0, 0.05 * k], body: [-0.11 * k, w * 0.5], hop: 0.035 * k, yawn: hold(v, 3.6) }; } },
  // Etrafa bakınma: önce bir yana, sonra öbür yana; gövde az eşlik eder.
  { dur: 3.4, pose: (v) => { const y = v < 0.46 ? hold(v / 0.46, 3.5) * 0.62 : v > 0.54 ? -hold((v - 0.54) / 0.46, 3.5) * 0.55 : 0; return { ...STILL, head: [-0.06 * Math.abs(y), y, y * 0.08], body: [0, 0], armL: [0.12 * y, 0], armR: [-0.12 * y, 0] }; } },
  // Şapkasını düzeltme: sağ el kenarına gider, şapka iki kez oynar.
  { dur: 1.9, pose: (v) => { const k = hold(v, 4.5), w = v > 0.3 && v < 0.75 ? Math.sin(((v - 0.3) / 0.45) * Math.PI * 4) : 0; return { ...STILL, armR: [-0.42 * k, -(2.3 + w * 0.1) * k], head: [0.05 * k, 0.1 * k, 0.17 * k], body: [0, -0.05 * k], hat: w * 0.085, reach: k }; } },
  // Sepeti omzunda hoplatıp yerleştirme.
  { dur: 1.6, pose: (v) => { const k = hold(v, 5), j = v > 0.3 && v < 0.62 ? bump((v - 0.3) / 0.32) : 0; return { ...STILL, armL: [-0.85 * k, -0.28 * k], armR: [-0.85 * k, 0.28 * k], head: [0.05 * k, 0.2 * k, 0], body: [0.09 * k - j * 0.06, 0], basket: j, hop: j * 0.05 }; } },
  // Sallanıp ayak ucuyla tempo tutma, mırıldanma.
  { dur: 3.0, pose: (v) => { const k = hold(v, 5), b = Math.sin(v * Math.PI * 8); return { ...STILL, body: [0, b * 0.05 * k], head: [0, 0, -b * 0.09 * k], armL: [b * 0.16 * k, 0.05 * k], armR: [-b * 0.16 * k, -0.05 * k], toe: Math.max(0, b) * k }; } },
];

function limb(model: string): THREE.Group {
  const g = new THREE.Group();
  g.add(vcMesh(modelGeo(model), toon(0xffffff, { vertexColors: true })));
  return g;
}

/** Çiftçi: parçaları Blender'da modellendi (tools/blender/player.py), hareketleri kodla. */
export class Player {
  readonly root = new THREE.Group();
  /** Bastığı yer: tarlaya çıkınca toprağın yüksekliğine kalkar. */
  private readonly stand = new THREE.Group();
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
  private readonly head = new THREE.Group();
  private readonly face: Face;
  private talkFor = 0;
  /** Boşta hareket: ne zamandır duruyor, sıradaki ne zaman, hangisi, neresinde ve ağırlığı. */
  private readonly loose = { still: 0, next: 8.5, act: -1, v: 0, k: 0 };
  /** Konuşma ya da panel açıkken boşta hareket yapılmaz. */
  attentive = false;
  private hatMesh: THREE.Mesh | null = null;
  private hatMat!: THREE.Material;
  private hatId = '';
  private basketKey = '';

  /** Şapkayı değiştirir; modeller tools/blender/hats.py içinde, adı `p_hat_<kimlik>`. */
  setHat(id: string): void {
    if (id === this.hatId) return;
    this.hatId = id;
    this.hatMesh?.removeFromParent();
    this.hatMesh = vcMesh(modelGeo(`p_hat_${id}`), this.hatMat);
    this.hatMesh.castShadow = true;
    this.hatMesh.position.y = -NECK;
    this.head.add(this.hatMesh);
    if (this.bake) addOutlines(this.root);
  }

  constructor(private readonly bake = true) {
    const mat = toon(0xffffff, { vertexColors: true });

    const skull = vcMesh(modelGeo('p_head'), mat);
    this.face = new Face('p', mat);
    skull.position.y = this.face.node.position.y = -NECK;
    this.head.position.y = NECK;
    this.head.add(skull, this.face.node);
    this.body.add(vcMesh(modelGeo('p_torso'), mat), this.head);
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
    this.stand.add(this.hop);
    this.root.add(this.stand);
    this.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && !o.userData.isOutline) o.castShadow = true; });
    if (this.bake) addOutlines(this.root);
  }

  /** Sepetteki ürünleri küçük küreler olarak gösterir (taşıma hissi); hepsi tek geometri. */
  setBasket(items: string[]): void {
    const shown = items.slice(0, 18), key = shown.join();
    if (key === this.basketKey) return;
    this.basketKey = key;
    const old = this.basketItems.children[0] as THREE.Mesh | undefined;
    this.basketItems.clear();
    old?.geometry.dispose();
    if (shown.length) {
      this.basketItems.add(vcMesh(merge(shown.map((id, i) => {
        const layer = Math.floor(i / 6);
        const a = (i % 6) / 6 * Math.PI * 2 + layer * 0.5;
        const r = layer === 0 ? 0.13 : 0.08;
        return part(G.sphereLow, cropFruitColor(id), [Math.cos(a) * r, 0.17 + layer * 0.09, Math.sin(a) * r], [0, 0, 0], 0.085);
      })), toon(0xffffff, { vertexColors: true, rim: 0.2 })));
    }
    // Karakter tek çizimde toplanır: yenilenmezse eski ürünler yerde asılı kalır.
    if (this.bake) addOutlines(this.root);
  }

  bounceBasket(): void {
    this.wake(true);
    squash(this.basket, 1, 0.3, 0.45);
  }

  /** Eğilip toplama hareketi. */
  doAction(): void {
    this.wake(true);
    tweenOn(this.body, 0.35, (v) => {
      const k = Math.sin(v * Math.PI);
      this.body.rotation.x = k * 0.35;
      this.armL.rotation.x = -k * 1.2;
      this.armR.rotation.x = -k * 1.2;
    }, { ease: ease.linear, done: () => { this.body.rotation.x = 0; } });
  }

  /** Bastığı yerin yüksekliği (tarla toprağı): çiftçi toprağa gömülmesin. */
  private ground = 0;
  setGround(y: number): void {
    this.ground = y;
  }

  /** Belirtilen noktaya anında döner (ör. ağaca, Nine'ye). */
  faceTo(p: THREE.Vector3): void {
    this.facing = Math.atan2(p.x - this.root.position.x, p.z - this.root.position.z);
    this.root.rotation.y = this.facing;
  }

  /** Konuşurken: gövde kameraya dörtte üç açık durur, kafa konuşulana bakar (yüzler görünsün). */
  chatWith(p: THREE.Vector3): void {
    const dx = p.x - this.root.position.x, dz = p.z - this.root.position.z, a = Math.atan2(dx, dz);
    this.facing = Math.atan2(dx, dz + Math.hypot(dx, dz));
    this.root.rotation.y = this.facing;
    this.gazeTo = Math.atan2(Math.sin(a - this.facing), Math.cos(a - this.facing)) * 0.6;
  }
  private gazeTo = 0;
  private gaze = 0;

  /** Balta sallama: kaldır, indir (darbe anında onImpact), geri çek. */
  swingAxe(onImpact: () => void): void {
    this.wake(true);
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
    this.wake(true);
    this.face.set('happy');
    tweenOn(this.armL, 0.6, (v) => {
      this.hop.position.y = Math.sin(v * Math.PI) * 0.5;
      this.armL.rotation.z = 0.25 + Math.sin(v * Math.PI) * 2.2;
      this.armR.rotation.z = -0.25 - Math.sin(v * Math.PI) * 2.2;
    }, { ease: ease.linear, done: () => { this.hop.position.y = 0; squash(this.hop, 1, 0.2, 0.4); } });
  }

  /** Konuşma satırı oyuncununsa: yüzü duyguya bürünür, ağzı kısa süre oynar. */
  say(mood: Mood, seconds = 0.9): void {
    this.wake(true);
    this.face.set(mood);
    this.talkFor = seconds;
    if (mood === 'happy' || mood === 'love') tweenOn(this.head, 0.5, (v) => { this.head.position.y = NECK + bump(v) * 0.05; }, { ease: ease.linear });
  }

  /** Portre duruşu: ifade dondurulur; sepet kadraja girmez. */
  freeze(mood: Mood): void {
    this.face.frozen = true;
    this.face.set(mood);
    this.face.update(0, false);
    const up = mood === 'love' ? 0.7 : mood === 'surprised' ? 0.4 : 0;
    this.armL.rotation.set(-up * 0.6, 0, 0.25 + up);
    this.armR.rotation.set(-up * 0.6, 0, -0.25 - up);
    this.head.rotation.set(mood === 'sad' ? 0.16 : 0.02, 0, mood === 'wink' ? 0.14 : mood === 'neutral' ? 0.04 : 0);
    this.basket.visible = false;
  }

  /** Boşta hareketi keser: hareket edince yumuşak ama hemen, iş yaparken anında. */
  private wake(now = false): void {
    const L = this.loose;
    L.still = 0;
    L.next = 8 + Math.random() * 2;
    if (now && L.act >= 0) { L.act = -1; L.k = 0; this.settle(STILL, 0); }
  }

  /** Durağan duruş + boşta hareketin payı. */
  private settle(p: Loose, k: number): void {
    this.armL.rotation.z = 0.25 + p.armL[1] * k;
    this.armR.rotation.z = -0.25 + p.armR[1] * k;
    this.head.rotation.set(p.head[0] * k, p.head[1] * k, p.head[2] * k);
    this.hop.rotation.x = p.body[0] * k;
    this.body.rotation.z = p.body[1] * k;
    this.armR.position.y = 0.98 + p.reach * 0.17 * k;
    if (this.hatMesh) this.hatMesh.rotation.z = p.hat * k;
    this.face.yawn = p.yawn * k;
  }

  /** 8–10 saniye duran çiftçi gerinir, bakınır, şapkasını ya da sepetini düzeltir; hareket edince hemen bırakır. */
  private relax(dt: number, moving: boolean): Loose | null {
    const L = this.loose;
    if (moving || this.attentive || this.swinging) this.wake();
    else L.still += dt;
    if (L.act < 0) {
      if (L.still < L.next) return null;
      // Aynısı üst üste gelmesin.
      L.act = (L.act + 1 + Math.floor(Math.random() * LOOSE.length)) % LOOSE.length;
      if (LOOSE[L.act] === this.lastLoose) L.act = (L.act + 1) % LOOSE.length;
      this.lastLoose = LOOSE[L.act];
      L.v = 0;
      L.k = 1;
    }
    const a = LOOSE[L.act];
    L.v += dt / a.dur;
    if (L.still === 0) L.k = Math.max(0, L.k - dt * 9);
    if (L.v >= 1 || L.k <= 0) {
      L.act = -1;
      L.next = L.still + 3.5 + Math.random() * 4;
      this.settle(STILL, 0);
      return null;
    }
    const p = a.pose(L.v);
    this.settle(p, L.k);
    return p;
  }
  private lastLoose: (typeof LOOSE)[number] | null = null;

  /**
   * @param move dünya uzayında hareket yönü (uzunluk 0..1)
   * @param speed m/sn
   */
  update(dt: number, move: THREE.Vector3, speed: number, time: number): void {
    const target = move.clone().multiplyScalar(speed);
    const accel = move.lengthSq() > 0 ? 14 : 18;
    this.velocity.lerp(target, Math.min(1, accel * dt));
    this.root.position.addScaledVector(this.velocity, dt);

    this.stand.position.y += (this.ground - this.stand.position.y) * Math.min(1, 16 * dt);
    this.root.userData.floor = this.stand.position.y;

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

    const p = this.relax(dt, moving), k = this.loose.k;
    if (moving || !this.attentive) this.gazeTo = 0;
    this.gaze += (this.gazeTo - this.gaze) * Math.min(1, 9 * dt);
    this.head.rotation.y = this.gaze + (p ? p.head[1] * k : 0);
    if (p) {
      this.armL.rotation.x += p.armL[0] * k;
      this.armR.rotation.x += p.armR[0] * k;
      this.body.position.y += p.hop * k;
      this.legL.rotation.x -= p.toe * 0.28 * k;
    }
    this.basket.position.y = 0.85 + (p ? p.basket * 0.09 * k : 0);
    this.basket.rotation.x = -0.15 + (p ? p.basket * 0.12 * k : 0);
    this.talkFor = Math.max(0, this.talkFor - dt);
    this.face.update(dt, this.talkFor > 0);
  }

  get position(): THREE.Vector3 {
    return this.root.position;
  }
}
