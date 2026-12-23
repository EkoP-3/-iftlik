import * as THREE from 'three';
import { ease, squash, tweenOn } from '../core/tween';
import { ROOT_MAX, ROOTS, type RootId } from '../data/heart';
import { glowMesh, merge, roomMesh, seeded, vcMesh } from '../render/build';
import { ContactShadows } from '../render/contact';
import { derive } from '../render/lod';
import { modelGeo } from '../render/models';
import { Motes } from '../render/motes';
import { toon } from '../render/toon';
import type { Obstacle } from './environment';

/**
 * Bodrum: mantar evin altında, köklerle örülü yuvarlak bir mahzen. Arkada Adanın Kalbi atar; dört kök (Toprak, Sürü,
 * Atölye, Kıyı) duvardaki madalyonlarına uzanır. Beslendikçe kökün damarı kalpten duvara doğru yanar, tomurcukları
 * açar; biten kökün madalyonu parlar. Kamera tarafı (güney) alçak "kesit" duvar. Modeller: tools/blender/basement.py.
 */
export const BASEMENT_WALK_R = 4.5;
export const BASEMENT_ENTRY = new THREE.Vector3(-2.3, 0, 1.9);
export const BASEMENT_EXIT = new THREE.Vector3(-3.5, 0, 2.6);
export const HEART_POS = new THREE.Vector3(0, 0, -1.7);
/** Kalbe ikram için oyuncunun durduğu yer. */
export const HEART_FRONT = new THREE.Vector3(0, 0, 0.5);
/** Evin içinde, bodruma inen kapağın yeri. */
export const TRAPDOOR_POS = new THREE.Vector3(3.0, 0, 0.9);

/** Yerdeki yer imi: yumuşak kenarlı halka. */
function ringMark(inner: number, outer: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 40), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.85 }));
  m.rotation.x = -Math.PI / 2;
  m.visible = false;
  return m;
}

export interface Trapdoor {
  root: THREE.Group;
  /** Kapak açıkken kuyunun üstünden yürünmez. */
  obstacles: Obstacle[];
  setOpen(open: boolean, animate?: boolean): void;
  setHighlighted(on: boolean): void;
}

/** Kapağın kapalı ve açık yeri (odanın içine göre değil, kuyuya göre). Açıkken arkada yerde durur: önü kapatmaz. */
const LID_SHUT = new THREE.Vector3(-0.85, 0.06, 0), LID_OPEN = new THREE.Vector3(-0.62, 0.03, -1.98);

/** Evdeki kapak: ahşap bilezik, altında kuyu, üstünde kalpli yuvarlak kapak. */
export function buildTrapdoor(): Trapdoor {
  const root = new THREE.Group();
  root.position.copy(TRAPDOOR_POS);
  const frame = roomMesh(modelGeo('ba_trap'));
  const pit = glowMesh(modelGeo('ba_trap_in'));
  const lid = vcMesh(modelGeo('ba_trap_lid'), toon(0xffffff, { vertexColors: true, rim: 0.2 }));
  lid.position.copy(LID_SHUT);
  const ring = ringMark(1.12, 1.3);
  ring.position.y = 0.07;
  root.add(frame, pit, lid, ring);
  pit.visible = false;
  const obstacles: Obstacle[] = [];
  return {
    root,
    obstacles,
    setOpen(open: boolean, animate = false) {
      pit.visible = open;
      obstacles.length = 0;
      if (open) obstacles.push({ x: TRAPDOOR_POS.x, z: TRAPDOOR_POS.z, r: 0.75 });
      const from = lid.position.clone(), to = open ? LID_OPEN : LID_SHUT;
      if (!animate) { lid.position.copy(to); return; }
      // Kapak hoplayıp yana konar: yarı yolda havada, hafif eğik.
      tweenOn(lid, 0.6, (v) => {
        lid.position.lerpVectors(from, to, v);
        lid.position.y += Math.sin(Math.PI * v) * 0.7;
        lid.rotation.x = -Math.sin(Math.PI * v) * 0.45;
      }, { ease: ease.inOutSine });
    },
    setHighlighted(on: boolean) { ring.visible = on; },
  };
}

export interface Basement {
  scene: THREE.Scene;
  obstacles: Obstacle[];
  /** Kök basamaklarını ve uyanmışlığı gösterir. */
  setRoots(levels: Record<RootId, number>, awake: boolean): void;
  /** İkram bırakılınca kalp hopluyor; done: sepet tamamlandı (büyük ışık). */
  pulse(done?: boolean): void;
  setHighlighted(on: boolean): void;
  update(time: number, dt: number): void;
}

/** Yerdeki kökler boyunca ve eşyanın çevresinde çarpışma daireleri. */
function footprints(): Obstacle[] {
  const o: Obstacle[] = [
    { x: HEART_POS.x, z: HEART_POS.z, r: 1.6 },
    // Merdiven
    { x: -4.65, z: -1.1, r: 0.8 }, { x: -4.65, z: -0.2, r: 0.8 }, { x: -4.65, z: 0.7, r: 0.8 }, { x: -4.7, z: 1.6, r: 0.8 },
    // Işıldayan mantarlar
    { x: 3.2, z: 1.8, r: 0.38 }, { x: 3.7, z: 2.4, r: 0.3 },
  ];
  // Toprak ve Kıyı kökleri: arkaya geçişi kapatır, sık daireler boyunca takılmadan kayılır.
  const path = new THREE.CatmullRomCurve3([[1.5, -1.5], [2.25, -1.62], [3.05, -2.05], [3.72, -2.78], [4.2, -3.2]].map(([x, z]) => new THREE.Vector3(x, 0, z)));
  for (const p of path.getSpacedPoints(8)) for (const side of [-1, 1]) o.push({ x: side * p.x, z: p.z, r: 0.24 });
  return o;
}

const LIGHT = new THREE.Color(1, 1, 1), ASLEEP = new THREE.Color(0.42, 0.34, 0.42);

export function buildBasement(): Basement {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x24160f);
  const r = seeded(777);
  const glow = derive(modelGeo('ba_glow'), () => {});
  scene.add(roomMesh(modelGeo('ba_room')), glowMesh(glow));

  // Kalbin önündeki ışık havuzu ba_glow'un içindedir: kalp uyurken onunla birlikte söner.
  const spot = glow.getAttribute('position'), tint = glow.getAttribute('color');
  const pool = Array.from({ length: spot.count }, (_, i) => i)
    .filter((i) => spot.getY(i) < 0.35 && Math.hypot(spot.getX(i) - HEART_POS.x, spot.getZ(i) - HEART_POS.z) < 0.62)
    .map((i) => ({ i, c: new THREE.Color().fromBufferAttribute(tint, i) }));
  let poolLit = 1;
  const lightPool = (k: number) => {
    if (Math.abs(k - poolLit) < 0.01) return;
    poolLit = k;
    const dim = new THREE.Color().lerpColors(ASLEEP, LIGHT, k);
    for (const { i, c } of pool) tint.setXYZ(i, c.r * dim.r, c.g * dim.g, c.b * dim.b);
    tint.needsUpdate = true;
  };

  // Beslenen basamaklar: açık olanlar tek geometride birleşir (tek çizim), yeni yanan ayrı parlar.
  const lit = glowMesh(modelGeo('ba_soil_0')), fresh = glowMesh(modelGeo('ba_soil_0'));
  lit.visible = fresh.visible = false;
  scene.add(lit, fresh);
  let shown: string[] | null = null;
  let glint = 0;
  const show = (m: THREE.Mesh, names: string[]) => {
    m.visible = names.length > 0;
    if (names.length) m.geometry = merge(names.map(modelGeo));
  };

  // Kalp: süzülür ve atar; uyurken koyu ve sönük, uyanınca içten yanar
  const heartRoot = new THREE.Group();
  heartRoot.position.set(HEART_POS.x, 1.9, HEART_POS.z);
  const heart = glowMesh(modelGeo('ba_heart'));
  const sprout = vcMesh(modelGeo('ba_heart_leaf'), toon(0xffffff, { vertexColors: true, rim: 0.3 }));
  const beating = new THREE.Group();
  beating.add(heart, sprout);
  const halo = glowMesh(modelGeo('ba_halo'), { add: true });
  halo.renderOrder = 1;
  heartRoot.add(beating, halo);
  scene.add(heartRoot);
  const light = new THREE.PointLight(0xff7aa0, 4, 8, 2);
  light.position.set(HEART_POS.x, 2.0, HEART_POS.z + 1);
  scene.add(light);

  const ring = ringMark(0.75, 0.95);
  ring.position.set(HEART_FRONT.x, 0.06, HEART_FRONT.z);
  scene.add(ring);

  // Işık zerreleri: kalbin etrafında süzülen pembe kıvılcımlar
  const sparks = new Motes(Array.from({ length: 22 }, () => (
    { at: [HEART_POS.x, 0.6 + r() * 2.4, HEART_POS.z], around: 0.9 + r() * 2.2, speed: 0.2 + r() * 0.5 }
  )), 0xffa6c8, 0.12, { twinkle: 0.6 });
  scene.add(sparks.mesh);

  // Işıklar: loş, sıcak; kalbin pembe ışığı baskın
  scene.add(new ContactShadows(0x6e5648).mesh); // karakterlerin ayak altı gölgesi
  scene.add(new THREE.HemisphereLight(0xffe6d0, 0x6a4630, 1.3));
  const sun = new THREE.DirectionalLight(0xffe6c4, 0.9);
  sun.position.set(2, 10, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const sc = sun.shadow.camera;
  sc.left = -8; sc.right = 8; sc.top = 8; sc.bottom = -8; sc.near = 1; sc.far = 30;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  let awake = false;
  let wake = 0;
  let beat = 0;
  let flash = 0;
  return {
    scene,
    obstacles: footprints(),
    setRoots(levels, isAwake) {
      if (awake !== isAwake && shown === null) wake = isAwake ? 1 : 0;
      awake = isAwake;
      const now = ROOTS.flatMap((id) => [
        ...Array.from({ length: Math.min(levels[id], ROOT_MAX) }, (_, k) => `ba_${id}_${k}`),
        ...(levels[id] >= ROOT_MAX ? [`ba_${id}_tam`] : []),
      ]);
      const old = shown ?? now, added = now.filter((n) => !old.includes(n));
      if (shown && !added.length && old.length === now.length) return;
      show(lit, now.filter((n) => !added.includes(n)));
      show(fresh, added);
      glint = added.length ? 1 : 0;
      shown = now;
      halo.visible = awake;
    },
    pulse(done = false) {
      squash(heartRoot, 1, done ? 0.45 : 0.25);
      if (done) flash = 1;
    },
    setHighlighted(on) { ring.visible = on; },
    update(time, dt) {
      // Kalp atışı: iki kısa vuruş, sonra dinlenme (uyurken yavaş)
      beat += dt * (awake ? 1.1 : 0.55);
      const t = beat % 1;
      const thump = Math.max(0, Math.sin(t * Math.PI * 2 * 2)) * (t < 0.5 ? 1 : 0);
      beating.scale.setScalar(1 + thump * (awake ? 0.08 : 0.04));
      heartRoot.position.y = 1.9 + Math.sin(time * 1.2) * 0.12;
      heartRoot.rotation.y = Math.sin(time * 0.5) * 0.25;
      flash = Math.max(0, flash - dt * 0.8);
      wake += ((awake ? 1 : 0) - wake) * Math.min(1, dt * 1.6);
      lightPool(wake > 0.985 ? 1 : wake < 0.015 ? 0 : wake);
      heart.material.color.lerpColors(ASLEEP, LIGHT, wake).multiplyScalar(1 + thump * 0.10 * wake + flash * 0.35);
      light.intensity = 2.2 + 2.8 * wake + thump * 2 + flash * 14;
      halo.material.color.setScalar((0.62 + thump * 0.38 + flash * 1.2) * wake);
      halo.scale.setScalar(1 + thump * 0.04 + flash * 0.9);
      if (ring.visible) ring.rotation.z = time * 0.6;
      // Damarlar kalple birlikte atar; yeni açılan basamak önce ışıl ışıl parlar.
      glint = Math.max(0, glint - dt * 0.45);
      const base = 0.86 + thump * 0.22 + flash * 0.4;
      lit.material.color.setScalar(base);
      fresh.material.color.setScalar(base + glint * (1.1 + 0.5 * Math.sin(time * 9)));
      sparks.setSize(awake ? 0.12 : 0.07);
    },
  };
}
