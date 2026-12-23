import * as THREE from 'three';
import { ease, squash, tweenOn } from '../core/tween';
import type { Mood } from '../data/quests';
import type { Wearable } from '../data/wearables';
import { vcMesh } from '../render/build';
import { hasModel, modelGeo } from '../render/models';
import { addOutlines } from '../render/rig';
import { toon } from '../render/toon';
import { Face, mirrored } from './face';

export type FigureId = 'nine' | 'diken' | 'pamuk' | 'virak' | 'findik' | 'bilge' | 'mirnav' | 'cingil';
type V3 = [number, number, number];

/** Giyilen örgülerin yeri (tools/blender/wear.py, GIY tablosu). Atkı gövdenin, bere kafanın, eldiven kolun çocuğudur. */
interface Wear {
  scarf?: string;
  beanie?: string;
  mitten?: { model: string; at: V3; s: number };
  /** Ayak: x, z, dışa dönüş ve ölçek (iki ayak); oturanın ayağı öne kalkar (sit: y, z, eğim). */
  bootie?: { x: number; z: number; yaw: number; s: number; sit?: V3 };
}

/** Huy: aynı hareketler her karakterde başka tempoda ve ölçüde. */
interface Temper {
  /** Genel hız ve nefes derinliği. */
  tempo: number; breath: number;
  /** Ağırlığını sağa sola verme (radyan) ve dönüş çevikliği. */
  sway: number; turn: number;
  /** Boşta küçük hareketler arası bekleme (saniye). */
  idle: [number, number];
  /** Konuşurken kafa ve kol oynatma. */
  talk: number;
  /** Zıplama yüksekliği (sevinç). */
  hop: number;
  tail: [hiz: number, genlik: number];
  /** Kendine özgü boşta hareketi. */
  own?: 'yala' | 'selam' | 'basegi' | 'canta' | 'esne' | 'kasin';
}

interface Def {
  /** Model öneki. */
  on: string;
  neck: V3;
  /** Kafanın ortası (boyundan yukarı); yüz hafif yukarı bakar. */
  centre: V3; tilt: number;
  arm: V3; rest: number;
  tail?: V3;
  /** Kulak dibi, yüz uzayında (sol). */
  ear?: V3;
  rim: number;
  foot: number;
  wear: Wear;
  t: Temper;
}

const NECK: V3 = [0, 0.70, 0.01], ARM: V3 = [0.285, 0.60, 0.03], CENTRE: V3 = [0, 0.28, 0.01];
const MITTEN = { model: 'w_mitten', at: [0, 0, 0] as V3, s: 1 };
const WEAR: Wear = { scarf: 'w_scarf', beanie: 'w_beanie', mitten: MITTEN, bootie: { x: 0.17, z: 0.07, yaw: 0.16, s: 1 } };
const guest = (id: string, d: Partial<Def> & { t: Temper }): Def => ({
  on: `g_${id}`, neck: NECK, centre: CENTRE, tilt: -0.09, arm: ARM, rest: 0.36, rim: 0.25, foot: 0.56, wear: WEAR, ...d,
});

/** Eklem yerleri: tools/blender/nine.py ve guests.py içindeki YER tablosu. */
const DEFS: Record<FigureId, Def> = {
  nine: {
    on: 'n', neck: [0, 0.86, 0.01], centre: [0, 0.34, 0.02], tilt: -0.10, arm: [0.32, 0.655, 0.03], rest: 0.30, rim: 0.2, foot: 0.68,
    wear: { scarf: 'w_n_scarf', beanie: 'w_n_beanie', mitten: { model: 'w_mitten', at: [0.002, -0.066, -0.006], s: 0.95 }, bootie: { x: 0.165, z: 0.385, yaw: 0.2, s: 0.86 } },
    t: { tempo: 0.92, breath: 0.022, sway: 0.03, turn: 4.5, idle: [3.5, 7], talk: 1, hop: 0.2, tail: [0, 0], own: 'basegi' },
  },
  diken: guest('diken', { ear: [0.29, 0.13, 0.09], t: { tempo: 1.12, breath: 0.026, sway: 0.03, turn: 7, idle: [2, 4.5], talk: 1.1, hop: 0.3, tail: [0, 0], own: 'selam' } }),
  pamuk: guest('pamuk', { ear: [0.135, 0.265, -0.06], tail: [0, 0.27, -0.31], t: { tempo: 0.95, breath: 0.026, sway: 0.028, turn: 4.5, idle: [3, 6], talk: 0.9, hop: 0.24, tail: [3.1, 0.12], own: 'basegi' },
    wear: { ...WEAR, bootie: { x: 0.17, z: 0.07, yaw: 0.16, s: 1, sit: [0.085, 0.355, -1.15] } } }),
  virak: guest('virak', {
    t: { tempo: 1.05, breath: 0.038, sway: 0.035, turn: 5.5, idle: [2.5, 5], talk: 1.2, hop: 0.36, tail: [0, 0], own: 'selam' },
    wear: { scarf: 'w_virak_scarf', beanie: 'w_virak_beanie', mitten: MITTEN, bootie: { x: 0.175, z: 0.085, yaw: 0.24, s: 1.03 } },
  }),
  findik: guest('findik', {
    arm: [0.365, 0.60, 0.02], rest: 0.34, ear: [0.26, 0.17, -0.02], tail: [0, 0.27, -0.37], foot: 0.66,
    t: { tempo: 0.68, breath: 0.036, sway: 0.05, turn: 2.8, idle: [4, 8], talk: 0.75, hop: 0.14, tail: [1.6, 0.1], own: 'kasin' },
    wear: { scarf: 'w_findik_scarf', beanie: 'w_beanie', mitten: { model: 'w_mitten', at: [0.002, 0, -0.003], s: 1.2 }, bootie: { x: 0.17, z: 0.07, yaw: 0.16, s: 1.16 } },
  }),
  bilge: guest('bilge', {
    arm: [0.335, 0.60, 0], rest: 0.20,
    t: { tempo: 0.72, breath: 0.018, sway: 0.008, turn: 3.2, idle: [5, 10], talk: 0.45, hop: 0.1, tail: [0, 0], own: 'esne' },
    wear: { scarf: 'w_bilge_scarf', beanie: 'w_beanie', mitten: { model: 'w_bilge_mitten', at: [0, 0, 0], s: 1 }, bootie: { x: 0.165, z: 0.085, yaw: 0.1, s: 1 } },
  }),
  mirnav: guest('mirnav', { ear: [0.225, 0.20, -0.01], tail: [0, 0.25, -0.27], t: { tempo: 1.3, breath: 0.024, sway: 0.045, turn: 9, idle: [0.9, 2.6], talk: 1.25, hop: 0.36, tail: [2.6, 0.26], own: 'yala' } }),
  cingil: guest('cingil', {
    ear: [0.235, 0.20, 0], tail: [0, 0.20, -0.30], foot: 0.66, wear: { scarf: 'w_cingil_scarf' },
    t: { tempo: 1.15, breath: 0.028, sway: 0.04, turn: 6, idle: [1.6, 4], talk: 1.3, hop: 0.24, tail: [2.2, 0.16], own: 'canta' },
  }),
};

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = THREE.MathUtils.clamp;
const bump = (v: number): number => Math.sin(v * Math.PI);
const rand = (a: number, b: number): number => a + Math.random() * (b - a);

/**
 * Konuşulan karakter (Nane Nine, misafirler, Çıngıl): Blender parçaları eklemlerine takılır, hareketi kodla verilir.
 * Nefes alır, ağırlığını değiştirir, göz kırpar; bakarken önce kafasını sonra gövdesini çevirir; oyuncu yaklaşınca
 * el sallar; konuşurken ağzı, kafası ve kolları oynar. Huyu (tempo, genlik) DEFS tablosundadır.
 */
export class Figure {
  readonly root = new THREE.Group();
  protected readonly bob = new THREE.Group();
  protected readonly head = new THREE.Group();
  readonly face: Face;
  private readonly breath = new THREE.Group();
  private readonly armL = new THREE.Group();
  private readonly armR = new THREE.Group();
  private readonly tail = new THREE.Group();
  private readonly ears: THREE.Group[] = [];
  private readonly def: Def;
  private readonly mat: THREE.Material;
  private hat: THREE.Mesh | null = null;
  private worn: THREE.Object3D[] = [];
  private wornKey = '';

  private facing = 0;
  private target = 0;
  private lead = 0;
  private talking = false;
  private talkT = 0;
  private readonly phase = Math.random() * 20;
  private idleIn = rand(1, 4);
  /** Boşta bakış: hedef ve yumuşatılmış değer (sağa sola, öne arkaya, yana yatık). */
  private readonly aim = new THREE.Vector3();
  private readonly pose = new THREE.Vector3();
  /** Kısa hareketlerin eklediği değerler: yalnız tween yazar, update toplar. */
  private readonly fx = { nod: 0, tilt: 0, up: 0, wave: 0, hop: 0, lick: 0, scratch: 0, twitch: 0, side: 0 };
  /** Kulak ve kuyruk yayla geriden gelir. */
  private ear = 0;
  private earV = 0;
  private lastY = 0;
  private seen: THREE.Vector3 | null = null;
  private away = 99;
  private greeted = -99;
  private clock = 0;

  constructor(readonly id: FigureId, private readonly bake = true) {
    const D = (this.def = DEFS[id]);
    const mat = (this.mat = toon(0xffffff, { vertexColors: true, rim: D.rim }));
    const mesh = (name: string) => vcMesh(modelGeo(`${D.on}_${name}`), mat);

    this.head.add(mesh('head'));
    if (hasModel(`${D.on}_hat`)) this.head.add((this.hat = mesh('hat')));
    this.face = new Face(D.on, mat, 1 / D.t.tempo);
    this.head.add(this.face.node);
    if (D.ear) {
      const e = new THREE.Euler(D.tilt, 0, 0);
      for (const s of [1, -1]) {
        const p = new THREE.Vector3(D.ear[0] * s, D.ear[1], D.ear[2]).applyEuler(e).add(new THREE.Vector3(...D.centre));
        const g = new THREE.Group(), m = mesh(s > 0 ? 'ear_l' : 'ear_r');
        g.position.copy(p);
        m.position.copy(p).negate();
        g.add(m);
        this.ears.push(g);
        this.head.add(g);
      }
    }
    this.head.position.set(...D.neck);

    this.armL.add(mesh('arm'));
    this.armR.add(vcMesh(mirrored(`${D.on}_arm`), mat));
    this.armL.position.set(...D.arm);
    this.armR.position.set(-D.arm[0], D.arm[1], D.arm[2]);
    if (D.tail) {
      this.tail.add(mesh('tail'));
      this.tail.position.set(...D.tail);
    }

    this.bob.add(mesh('body'), this.head, this.armL, this.armR, this.tail);
    this.breath.add(this.bob);
    this.root.add(this.breath);
    this.root.userData.foot = D.foot;
    this.rest();
    if (bake) addOutlines(this.root);
  }

  /** Hediye olarak giyilen örgüler gerçek modelleriyle takılır; bere takılınca şapka gizlenir. */
  setWorn(items: readonly Wearable[]): void {
    const key = [...items].sort().join();
    if (key === this.wornKey) return;
    this.wornKey = key;
    for (const o of this.worn) o.removeFromParent();
    this.worn = [];
    const W = this.def.wear;
    const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry): THREE.Mesh => {
      const m = vcMesh(geo, this.mat);
      parent.add(m);
      this.worn.push(m);
      return m;
    };
    if (items.includes('scarf') && W.scarf) add(this.bob, modelGeo(W.scarf));
    const beanie = items.includes('beanie') && !!W.beanie;
    if (beanie) add(this.head, modelGeo(W.beanie!));
    if (this.hat) this.hat.visible = !beanie;
    if (items.includes('mittens') && W.mitten) {
      const { model, at, s } = W.mitten;
      add(this.armL, modelGeo(model)).position.set(...at);
      add(this.armR, mirrored(model)).position.set(-at[0], at[1], at[2]);
      for (const m of this.worn.slice(-2)) m.scale.setScalar(s);
    }
    if (items.includes('booties') && W.bootie) {
      const { x, z, yaw, s, sit } = W.bootie;
      for (const k of [1, -1]) {
        const seat = new THREE.Group();
        if (sit) { seat.position.set(0, sit[0], sit[1]); seat.rotation.x = sit[2]; }
        this.bob.add(seat);
        this.worn.push(seat);
        const m = add(seat, k > 0 ? modelGeo('w_bootie') : mirrored('w_bootie'));
        m.position.set(x * k, 0, z);
        m.rotation.y = yaw * k;
        m.scale.setScalar(s);
      }
    }
    if (this.bake) addOutlines(this.root);
  }

  /** Şapkasıyla birlikte tepesi (root ölçeği hariç). */
  protected get top(): number {
    let y = 0;
    const b = new THREE.Box3();
    for (const o of [...this.head.children, ...this.ears.map((e) => e.children[0])]) {
      const g = (o as THREE.Mesh).geometry;
      if (!g || !o.visible) continue;
      if (!g.boundingBox) g.computeBoundingBox();
      y = Math.max(y, b.copy(g.boundingBox!).max.y);
    }
    return this.def.neck[1] + y;
  }

  /**
   * Verilen noktaya döner. Her karede aynı nesne gelirse canlı hedeftir (yaklaşan oyuncu): ilk görüşte el sallar.
   */
  lookAt(p: THREE.Vector3): void {
    const wp = this.root.getWorldPosition(new THREE.Vector3());
    this.target = Math.atan2(p.x - wp.x, p.z - wp.z);
    const live = p === this.seen;
    this.seen = p;
    if (!live) return;
    if (this.away > 6 && this.clock - this.greeted > 45 && !this.talking) this.greet();
    this.away = 0;
  }

  setFacing(a: number): void { this.target = a; }

  setTalking(on: boolean): void {
    this.talking = on;
    if (!on) this.face.set('neutral');
  }

  /** El sallayarak selam. */
  greet(): void {
    this.greeted = this.clock;
    this.face.set('happy');
    tweenOn(this.armR, 1.5, (v) => { this.fx.wave = Math.min(1, v * 5, (1 - v) * 4); }, { ease: ease.linear, done: () => { this.fx.wave = 0; } });
  }

  /** Duyguya göre kısa bir hareket. */
  emote(mood: Mood): void {
    const { fx } = this, h = this.def.t.hop;
    this.face.set(mood);
    switch (mood) {
      case 'happy':
      case 'love':
        tweenOn(fx, 0.5, (v) => { fx.hop = bump(v) * h; }, { ease: ease.linear, done: () => { fx.hop = 0; squash(this.bob, 1, 0.16, 0.35); } });
        tweenOn(this.armL, 0.75, (v) => { fx.up = bump(v); }, { ease: ease.linear, done: () => { fx.up = 0; } });
        break;
      case 'surprised':
        tweenOn(fx, 0.35, (v) => { fx.hop = bump(v) * h * 1.2; }, { ease: ease.linear, done: () => { fx.hop = 0; } });
        tweenOn(this.armL, 0.8, (v) => { fx.up = bump(v) * 0.45; }, { ease: ease.linear, done: () => { fx.up = 0; } });
        squash(this.head, 1, 0.14, 0.4);
        break;
      case 'sad':
        tweenOn(this.head, 1.4, (v) => { fx.nod = bump(v) * 0.32; }, { ease: ease.inOutSine, done: () => { fx.nod = 0; } });
        break;
      case 'wink':
        tweenOn(this.head, 0.7, (v) => { fx.tilt = bump(v) * 0.26; }, { ease: ease.inOutSine, done: () => { fx.tilt = 0; } });
        break;
      default:
        squash(this.bob, 1, 0.08, 0.3);
    }
  }

  /** Portre ve ilk kare için: bütün eklemler durağan yerinde. */
  protected rest(): void {
    this.armL.rotation.set(0, 0, this.def.rest);
    this.armR.rotation.set(0, 0, -this.def.rest);
  }

  /** Portre duruşu: ifade dondurulur, kafa hafif yana ve öne bakar. */
  freeze(mood: Mood): void {
    this.face.frozen = true;
    this.face.set(mood);
    this.face.update(0, false);
    const up = mood === 'love' ? 0.5 : mood === 'surprised' ? 0.35 : mood === 'happy' ? 0.18 : 0;
    this.armL.rotation.set(-up, 0, this.def.rest + up * 1.4);
    this.armR.rotation.set(-up, 0, -this.def.rest - up * 1.4);
    this.head.rotation.set(mood === 'sad' ? 0.16 : mood === 'happy' || mood === 'love' ? -0.05 : 0.02, 0, mood === 'wink' ? 0.16 : mood === 'love' ? 0.1 : mood === 'neutral' ? 0.04 : 0);
    for (const [i, e] of this.ears.entries()) e.rotation.z = (i ? 1 : -1) * (mood === 'sad' ? 0.3 : 0);
  }

  /** Boşta küçük hareketler: bakınma, kafa yatırma, kulak oynatma ve karaktere özgü olan. */
  private fidget(): void {
    const { fx } = this, T = this.def.t, r = Math.random();
    this.idleIn = rand(...T.idle);
    if (r < 0.34) this.aim.set(rand(0.28, 0.55) * (Math.random() < 0.5 ? -1 : 1), rand(-0.12, 0.1), 0);
    else if (r < 0.5) this.aim.set(this.aim.x * 0.3, 0.03, rand(0.12, this.id === 'bilge' ? 0.42 : 0.2) * (Math.random() < 0.5 ? -1 : 1));
    else if (r < 0.68) {
      this.aim.set(0, 0, 0);
      tweenOn(this.ears[0] ?? this.ears, 0.45, (v) => { fx.twitch = Math.sin(v * Math.PI * 4) * (1 - v); }, { ease: ease.linear, done: () => { fx.twitch = 0; } });
    } else if (r < 0.82) this.aim.set(0, 0, 0);
    else {
      this.aim.set(0, 0, 0);
      const go = (dur: number, f: (v: number) => void) => tweenOn(this.armR, dur, f, { ease: ease.linear, done: () => f(1) });
      const hold = (v: number, k = 5) => clamp(Math.min(v, 1 - v) * k, 0, 1);
      switch (T.own) {
        // Mırnav patisini yalar.
        case 'yala': go(2.0, (v) => { fx.lick = hold(v); fx.nod = hold(v) * (0.16 + 0.07 * Math.sin(v * 38)); }); break;
        // Vırak ve Diken şapkasına dokunup selam verir.
        case 'selam': go(1.5, (v) => { fx.wave = hold(v, 4) * 0.72; fx.nod = hold(v, 4) * 0.13; }); break;
        case 'basegi': go(1.3, (v) => { fx.nod = Math.sin(v * Math.PI * 2) ** 2 * 0.15; }); break;
        // Çıngıl çantasını hoplatıp yerleştirir.
        case 'canta': go(0.9, (v) => { fx.hop = Math.abs(Math.sin(v * Math.PI * 2)) * 0.07 * (1 - v * 0.4); fx.up = bump(v) * 0.14; }); break;
        // Bilge ağır ağır eğilip bakar, sonra yavaşça göz yumar.
        case 'esne': go(2.6, (v) => { fx.tilt = hold(v, 3) * 0.34; }); break;
        // Fındık göbeğini kaşır.
        case 'kasin': go(1.9, (v) => { fx.scratch = hold(v); fx.side = hold(v) * 0.5 + 0; }); break;
      }
      if (T.own === 'basegi' || T.own === 'selam') this.face.set('happy');
    }
  }

  update(dt: number, time: number): void {
    const D = this.def, T = D.t, { fx } = this;
    const t = (time + this.phase) * T.tempo;
    this.clock += dt;
    this.away += dt;

    // Dönüş: önce kafa bakar, gövde arkadan gelir.
    // Konuşurken gövde kameraya (güneye) dörtte üç açık durur, kafa konuşulana döner: yüzü hep görünür.
    const open = this.talking ? Math.atan2(Math.sin(this.target), Math.cos(this.target) + 0.75) : this.target;
    const d = wrap(open - this.facing);
    this.facing += d * Math.min(1, T.turn * dt);
    this.root.rotation.y = this.facing;
    this.lead += (clamp(d * 0.75 + wrap(this.target - open) * 0.5, -0.65, 0.65) - this.lead) * Math.min(1, 10 * dt);

    if (this.talking) {
      this.talkT += dt * (0.7 + 0.3 * T.tempo);
      this.aim.set(0, 0, 0);
    } else if ((this.idleIn -= dt) <= 0) this.fidget();
    this.pose.lerp(this.aim, Math.min(1, 3.2 * T.tempo * dt));

    const breathe = Math.sin(t * 2.1);
    this.breath.scale.set(1 - breathe * T.breath * 0.5, 1 + breathe * T.breath, 1 + breathe * T.breath * 0.35);
    const shift = Math.sin(t * 0.62) * 0.7 + Math.sin(t * 0.37 + 1) * 0.3;
    const beat = this.talking ? T.talk : 0;
    const say = Math.abs(Math.sin(this.talkT * 5.2)) * beat;
    this.bob.rotation.z = shift * T.sway;
    this.bob.rotation.x = beat * 0.035;
    this.bob.position.y = fx.hop + say * 0.03;

    this.head.rotation.set(
      this.pose.y + fx.nod + say * 0.05 - beat * 0.03 + breathe * T.breath * 0.6,
      this.lead + this.pose.x + Math.sin(this.talkT * 2.3) * 0.1 * beat,
      this.pose.z + fx.tilt - shift * T.sway * 0.7 + Math.sin(this.talkT * 3.1) * 0.045 * beat,
    );
    this.head.position.y = D.neck[1] + breathe * T.breath * 0.25;

    // Kollar: nefesle açılır; konuşurken sırayla öne kalkar.
    const air = D.rest + breathe * T.breath * 1.6 + fx.up * 1.5;
    const gl = Math.max(0, Math.sin(this.talkT * 2.6)) * beat, gr = Math.max(0, Math.sin(this.talkT * 2.6 + 2.6)) * beat;
    this.armL.rotation.set(-gl * 0.55, 0, air + gl * 0.28);
    const w = fx.wave;
    this.armR.rotation.set(-gr * 0.55 - fx.lick * 1.75 - fx.scratch * 0.75, fx.lick * 0.35 + fx.scratch * 0.5, -(air + gr * 0.28) - w * (1.75 + Math.sin(this.clock * 13) * 0.28 * (w > 0.8 ? 1 : 0)) + fx.lick * 0.75 + fx.scratch * (0.7 + Math.sin(this.clock * 14) * 0.16));

    if (T.tail[0]) {
      this.tail.rotation.z = (Math.sin(t * T.tail[0]) + Math.sin(t * T.tail[0] * 0.43 + 2) * 0.5) * T.tail[1] * (1 + fx.up);
      this.tail.rotation.y = Math.sin(t * T.tail[0] * 0.7 + 1) * T.tail[1] * 0.4;
    }
    if (this.ears.length) {
      // Zıplayınca ve baş eğilince kulak geriden gelir.
      const y = this.bob.position.y + this.head.rotation.x * 0.25;
      if (dt > 0) {
        this.earV += ((-150 * this.ear - 9 * this.earV) - clamp((y - this.lastY) / dt, -3, 3) * 26) * Math.min(dt, 0.033);
        this.ear = clamp(this.ear + this.earV * Math.min(dt, 0.033), -0.5, 0.5);
      }
      this.lastY = y;
      const soft = this.id === 'pamuk' ? 1 : 0.45, drop = this.face.current === 'sad' ? 0.3 : 0;
      this.ears.forEach((e, i) => {
        const k = i ? 1 : -1;
        e.rotation.set(this.ear * soft * 0.7 + Math.sin(t * 1.1 + i) * 0.03 * soft, 0, k * (this.ear * soft * 0.35 + drop + (i ? 0.4 : 1) * fx.twitch * 0.24) + Math.sin(t * 0.8 + i * 2) * 0.025 * soft);
      });
    }
    this.face.update(dt, this.talking);
  }
}
