import * as THREE from 'three';
import { ContactShadows } from '../render/contact';
import { tagWood } from '../render/surfaces';
import { ease, squash, tweenOn } from '../core/tween';
import { ROOT_MAX, ROOTS, type RootId } from '../data/heart';
import { G, merge, part, seeded, vcMesh } from '../render/build';
import { toon } from '../render/toon';
import type { Obstacle } from './environment';

/**
 * Bodrum: mantar evin altında, köklerle örülü yuvarlak bir mahzen.
 * Ortada (arkada) Adanın Kalbi atar; dört kök (Toprak, Sürü, Atölye, Kıyı) duvarlara yayılır,
 * beslendikçe kökün boğumları yanar ve kalpten boğuma ışıklı bir damar uzar (kalple birlikte atar).
 * Bütün basamakları biten kökün duvardaki taşı parlar. Kamera tarafı (güney) açık "kesit" duvar.
 */
export const CELLAR_R = 5.6;
export const BASEMENT_WALK_R = 4.5;
export const BASEMENT_ENTRY = new THREE.Vector3(-2.3, 0, 1.9);
export const BASEMENT_EXIT = new THREE.Vector3(-3.5, 0, 2.6);
export const HEART_POS = new THREE.Vector3(0, 0, -1.7);
/** Kalbe ikram için oyuncunun durduğu yer. */
export const HEART_FRONT = new THREE.Vector3(0, 0, 0.5);
/** Evin içinde, bodruma inen kapağın yeri. */
export const TRAPDOOR_POS = new THREE.Vector3(3.0, 0, 0.9);

const EARTH = 0x8a6248, EARTH_DARK = 0x6e4c38, ROOT = 0x9a6440, ROOT_DARK = 0x7a4c30, STONE = 0xc9b79e;
const ROOT_COLOR: Record<RootId, number> = { soil: 0x8fe07a, herd: 0xfff1a8, craft: 0xffb35c, shore: 0x8fd3ff };
/** Köklerin duvara uzandığı açılar (arka yarım daire). */
const ROOT_ANGLE: Record<RootId, number> = { soil: -0.92 * Math.PI, herd: -0.66 * Math.PI, craft: -0.34 * Math.PI, shore: -0.08 * Math.PI };

const vc = () => toon(0xffffff, { vertexColors: true, rim: 0.2 });

/** Kalp şekli: iki yuvarlak tepe + aşağı sivrilen gövde. */
function heartGeo(color: number, s = 1): THREE.BufferGeometry {
  return merge([
    part(G.sphere, color, [-0.42 * s, 0.3 * s, 0], [0, 0, 0], [0.58 * s, 0.58 * s, 0.5 * s]),
    part(G.sphere, color, [0.42 * s, 0.3 * s, 0], [0, 0, 0], [0.58 * s, 0.58 * s, 0.5 * s]),
    part(G.cone, color, [0, -0.42 * s, 0], [Math.PI, 0, 0], [0.98 * s, 1.15 * s, 0.5 * s]),
    part(G.sphereLow, 0xffffff, [-0.5 * s, 0.5 * s, 0.38 * s], [0, 0, 0], [0.14 * s, 0.1 * s, 0.05 * s]),
  ]);
}

/** Evdeki kapak: yuvarlak tahta kapak + halka kulp. Açılınca yana kalkar. */
export function buildTrapdoor(): { root: THREE.Group; setOpen(open: boolean, animate?: boolean): void; setHighlighted(on: boolean): void } {
  const root = new THREE.Group();
  root.position.copy(TRAPDOOR_POS);
  const frame = vcMesh(tagWood(merge([
    part(G.cylinder, 0x6e4c38, [0, 0.02, 0], [0, 0, 0], [0.95, 0.04, 0.95]),
    part(G.torus, 0x9a6440, [0, 0.05, 0], [Math.PI / 2, 0, 0], [0.95, 0.95, 0.35]),
  ])), vc());
  frame.castShadow = false;
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.82, 24), new THREE.MeshBasicMaterial({ color: 0x2a1a12 }));
  hole.rotation.x = -Math.PI / 2;
  hole.position.y = 0.045;
  const lid = new THREE.Group();
  lid.position.set(-0.85, 0.06, 0);
  const lidMesh = vcMesh(merge([
    part(G.cylinder, 0xd9a066, [0.85, 0.04, 0], [0, 0, 0], [0.86, 0.08, 0.86]),
    part(G.rbox, 0xa8703f, [0.85, 0.09, -0.3], [0, 0, 0], [1.4, 0.03, 0.08]),
    part(G.rbox, 0xa8703f, [0.85, 0.09, 0.3], [0, 0, 0], [1.4, 0.03, 0.08]),
    part(G.torus, 0xffd45c, [1.35, 0.11, 0], [Math.PI / 2, 0, 0], [0.13, 0.13, 0.4]),
  ]), vc());
  lid.add(lidMesh);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.25, 32), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.85 }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.07;
  ring.visible = false;
  root.add(frame, hole, lid, ring);
  hole.visible = false;
  return {
    root,
    setOpen(open: boolean, animate = false) {
      hole.visible = open;
      const target = open ? -1.9 : 0;
      if (!animate) { lid.rotation.z = target; return; }
      const from = lid.rotation.z;
      tweenOn(lid, 0.6, (v) => { lid.rotation.z = from + (target - from) * v; }, { ease: ease.outBack });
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

export function buildBasement(): Basement {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x24160f);
  const r = seeded(777);
  const parts: THREE.BufferGeometry[] = [];
  const obstacles: Obstacle[] = [];
  const H = 3.4;

  // Zemin: sıkıştırılmış toprak + taş döşeme halkası
  parts.push(part(G.cylinder, EARTH, [0, -0.1, 0], [0, 0, 0], [CELLAR_R + 0.3, 0.2, CELLAR_R + 0.3]));
  for (let i = 0; i < 22; i++) {
    const a = r() * Math.PI * 2, d = 1 + r() * (CELLAR_R - 1.5);
    parts.push(part(G.cylinderLow, STONE, [Math.cos(a) * d, 0.02, Math.sin(a) * d], [0, r() * 3, 0], [0.35 + r() * 0.2, 0.04, 0.3 + r() * 0.15]));
  }
  // Kalbin altındaki yuvarlak taş sahne
  parts.push(part(G.cylinder, STONE, [HEART_POS.x, 0.12, HEART_POS.z], [0, 0, 0], [1.5, 0.24, 1.5]));
  parts.push(part(G.torus, 0xb8a68c, [HEART_POS.x, 0.24, HEART_POS.z], [Math.PI / 2, 0, 0], [1.5, 1.5, 0.4]));
  obstacles.push({ x: HEART_POS.x, z: HEART_POS.z, r: 1.6 });

  // Duvar: arka yarım daire toprak duvar, içinde taşlar ve kökler
  const wallSeg = 26;
  for (let i = 0; i <= wallSeg; i++) {
    const a = Math.PI + (i / wallSeg) * Math.PI; // π..2π: arka yarı (z < 0)
    const x = Math.cos(a) * (CELLAR_R + 0.2), z = Math.sin(a) * (CELLAR_R + 0.2);
    parts.push(part(G.rboxSoft, i % 2 ? EARTH_DARK : EARTH, [x, H / 2, z], [0, -a + Math.PI / 2, 0], [1.45, H, 0.7]));
    if (r() > 0.5) parts.push(part(G.sphereLow, STONE, [x * 0.96, 0.4 + r() * 2.4, z * 0.96], [0, 0, 0], [0.22, 0.16, 0.12]));
  }
  // Yan duvarlar (kamera tarafına doğru kısa)
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const z = -0.2 + k * 1.1;
      parts.push(part(G.rboxSoft, k % 2 ? EARTH : EARTH_DARK, [s * (CELLAR_R + 0.2), H / 2, z], [0, 0, 0], [0.7, H, 1.2]));
    }
    parts.push(part(G.rboxSoft, ROOT_DARK, [s * (CELLAR_R - 0.1), H / 2, 3.9], [0, 0, 0], [0.5, H + 0.1, 0.5]));
  }
  // Tavan kökleri (yalnızca arkada)
  for (let i = 0; i < 7; i++) {
    const x = -4 + i * 1.33;
    parts.push(part(G.capsuleLow, ROOT, [x, H - 0.1, -3.6 + Math.sin(i) * 0.6], [Math.PI / 2, 0, 0.3 * Math.sin(i * 2)], [0.12, 2.2, 0.12]));
    parts.push(part(G.capsuleLow, ROOT_DARK, [x + 0.2, H - 0.6, -3.9], [0.2, 0, 0.4], [0.06, 0.9, 0.06]));
  }

  // Merdiven: batı duvarı boyunca kuzeye doğru yükselir (en altı oyuncunun yanında)
  for (let i = 0; i < 7; i++) {
    const z = 2.4 - i * 0.55;
    parts.push(part(G.rboxSoft, i % 2 ? 0xd9a066 : 0xc68a52, [-4.55, 0.12 + i * 0.42, z], [0, 0, 0], [1.1, 0.22, 0.6]));
  }
  parts.push(part(G.rbox, ROOT_DARK, [-3.95, 1.6, 0.8], [0.62, 0, 0], [0.08, 0.08, 4.2]));
  for (let i = 0; i < 4; i++) parts.push(part(G.cylinderLow, ROOT_DARK, [-3.95, 0.8 + i * 0.55, 2.2 - i * 0.95], [0, 0, 0], [0.05, 1.0, 0.05]));
  obstacles.push({ x: -4.6, z: 0.5, r: 0.9 }, { x: -4.6, z: -0.8, r: 0.9 });

  // Süsler: kavanoz rafı, ışıldayan mantarlar
  parts.push(part(G.rboxSoft, 0xc68a52, [4.0, 1.1, -1.8], [0, -0.7, 0], [1.6, 0.1, 0.5]));
  for (let i = 0; i < 4; i++) {
    const c = [0xff8fa3, 0xffd45c, 0x8fe07a, 0xc9a7ff][i];
    parts.push(part(G.cylinder, 0xdff6ff, [3.5 + i * 0.32, 1.35, -1.4 - i * 0.28], [0, 0, 0], [0.12, 0.38, 0.12]));
    parts.push(part(G.cylinder, c, [3.5 + i * 0.32, 1.3, -1.4 - i * 0.28], [0, 0, 0], [0.1, 0.25, 0.1]));
  }
  obstacles.push({ x: 4.0, z: -1.8, r: 0.7 });
  const glow: THREE.BufferGeometry[] = [];
  for (const [x, z, s] of [[3.2, 1.8, 1], [3.7, 2.4, 0.7], [-2.2, -3.8, 0.9], [2.4, -3.9, 0.8]] as const) {
    parts.push(part(G.cylinderLow, 0xfff1d6, [x, 0.2 * s, z], [0, 0, 0], [0.07 * s, 0.4 * s, 0.07 * s]));
    glow.push(part(G.sphereLow, 0x9be7ff, [x, 0.42 * s, z], [0, 0, 0], [0.26 * s, 0.14 * s, 0.26 * s]));
    obstacles.push({ x, z, r: 0.3 * s });
  }

  // Kalbin beşiği: kalbin altında birbirine sarılan kökler
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    parts.push(part(G.capsuleLow, ROOT, [HEART_POS.x + Math.cos(a) * 0.7, 0.75, HEART_POS.z + Math.sin(a) * 0.5], [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5], [0.14, 0.9, 0.14]));
  }

  const room = vcMesh(tagWood(merge(parts)), vc());
  scene.add(room);
  scene.add(new THREE.Mesh(merge(glow), new THREE.MeshBasicMaterial({ vertexColors: true })));

  // Dört kök: kalpten duvara, üstünde ROOT_MAX boğum (beslendikçe yanar)
  const knots: Record<RootId, THREE.Mesh[]> = { soil: [], herd: [], craft: [], shore: [] };
  /** Boğumlar arası ışıklı damar parçaları (k. parça kalbe yakın uçtan k. boğuma). */
  const veins: Record<RootId, THREE.Mesh[]> = { soil: [], herd: [], craft: [], shore: [] };
  /** Kök tamamlanınca duvar taşının çevresindeki parıltı. */
  const crowns = {} as Record<RootId, THREE.Mesh>;
  const knotOff = new THREE.MeshBasicMaterial({ color: 0x5a3b28 });
  const knotOn: Record<RootId, THREE.MeshBasicMaterial> = Object.fromEntries(
    ROOTS.map((id) => [id, new THREE.MeshBasicMaterial({ color: ROOT_COLOR[id] })]),
  ) as Record<RootId, THREE.MeshBasicMaterial>;
  const glowMat = (id: RootId, opacity: number) => new THREE.MeshBasicMaterial({
    color: ROOT_COLOR[id], transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const veinMat = Object.fromEntries(ROOTS.map((id) => [id, glowMat(id, 0.7)])) as Record<RootId, THREE.MeshBasicMaterial>;
  const crownMat = Object.fromEntries(ROOTS.map((id) => [id, glowMat(id, 0.45)])) as Record<RootId, THREE.MeshBasicMaterial>;
  const up = new THREE.Vector3(0, 1, 0);
  const rootParts: THREE.BufferGeometry[] = [];
  for (const id of ROOTS) {
    const a = ROOT_ANGLE[id];
    const from = new THREE.Vector3(HEART_POS.x + Math.cos(a) * 1.2, 0.35, HEART_POS.z + Math.sin(a) * 1.0);
    const to = new THREE.Vector3(Math.cos(a) * (CELLAR_R - 0.3), 1.4, Math.sin(a) * (CELLAR_R - 0.3));
    const len = from.distanceTo(to);
    const mid = from.clone().lerp(to, 0.5);
    const dir = to.clone().sub(from).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const e = new THREE.Euler().setFromQuaternion(q);
    rootParts.push(part(G.capsuleLow, ROOT, [mid.x, mid.y, mid.z], [e.x, e.y, e.z], [0.17, len, 0.17]));
    let prev = from.clone().add(new THREE.Vector3(0, 0.1, 0));
    for (let k = 0; k < ROOT_MAX; k++) {
      const p = from.clone().lerp(to, 0.2 + (k / ROOT_MAX) * 0.75).add(new THREE.Vector3(0, 0.12, 0));
      const m = new THREE.Mesh(G.sphereLow, knotOff);
      m.position.copy(p);
      m.scale.setScalar(0.17);
      scene.add(m);
      knots[id].push(m);
      // Damar: bir önceki boğumdan bu boğuma ince, ışıklı bir şerit (kökün sırtında)
      const v = new THREE.Mesh(G.cylinderLow, veinMat[id]);
      v.position.copy(prev).lerp(p, 0.5);
      v.quaternion.setFromUnitVectors(up, p.clone().sub(prev).normalize());
      v.scale.set(0.075, prev.distanceTo(p), 0.075);
      v.visible = false;
      scene.add(v);
      veins[id].push(v);
      prev = p;
    }
    // Kökün duvar ucunda renkli bir taş (hangi kök olduğunu gösterir); kök tamamlanınca parlar
    rootParts.push(part(G.sphere, ROOT_COLOR[id], [to.x, to.y + 0.35, to.z], [0, 0, 0], 0.3));
    const crown = new THREE.Mesh(G.sphereLow, crownMat[id]);
    crown.position.set(to.x, to.y + 0.35, to.z);
    crown.scale.setScalar(0.55);
    crown.visible = false;
    scene.add(crown);
    crowns[id] = crown;
  }
  const rootsMesh = vcMesh(merge(rootParts), vc());
  scene.add(rootsMesh);

  // Kalp: süzülür ve atar; uyuyorken soluk, uyanınca parlak
  const heartRoot = new THREE.Group();
  heartRoot.position.set(HEART_POS.x, 1.9, HEART_POS.z);
  const sleepMat = toon(0xffffff, { vertexColors: true, rim: 0.4 });
  const heart = new THREE.Mesh(heartGeo(0xff6b8a, 0.85), sleepMat);
  heartRoot.add(heart);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(1.5, 32), new THREE.MeshBasicMaterial({
    color: 0xff9ec7, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  halo.position.z = -0.3;
  heartRoot.add(halo);
  scene.add(heartRoot);
  const light = new THREE.PointLight(0xff7aa0, 4, 8, 2);
  light.position.set(HEART_POS.x, 2.0, HEART_POS.z + 1);
  scene.add(light);

  const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, 32), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.85 }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(HEART_FRONT.x, 0.06, HEART_FRONT.z);
  ring.visible = false;
  scene.add(ring);

  // Işık zerreleri: kalbin etrafında süzülen pembe kıvılcımlar
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffc4dd, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const sparks: { m: THREE.Mesh; a: number; d: number; y: number; sp: number }[] = [];
  for (let i = 0; i < 18; i++) {
    const m = new THREE.Mesh(G.sphereLow, sparkMat);
    sparks.push({ m, a: r() * Math.PI * 2, d: 0.9 + r() * 2.2, y: 0.6 + r() * 2.4, sp: 0.2 + r() * 0.5 });
    scene.add(m);
  }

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
  let beat = 0;
  let flash = 0;
  return {
    scene,
    obstacles,
    setRoots(levels, isAwake) {
      awake = isAwake;
      for (const id of ROOTS) {
        knots[id].forEach((m, k) => { m.material = k < levels[id] ? knotOn[id] : knotOff; });
        veins[id].forEach((v, k) => { v.visible = k < levels[id]; });
        crowns[id].visible = levels[id] >= ROOT_MAX;
      }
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
      const s = 1 + thump * (awake ? 0.08 : 0.04);
      heart.scale.set(s, s, s);
      heartRoot.position.y = 1.9 + Math.sin(time * 1.2) * 0.12;
      heartRoot.rotation.y = Math.sin(time * 0.5) * 0.25;
      flash = Math.max(0, flash - dt * 0.8);
      light.intensity = (awake ? 5 : 2.2) + thump * 2 + flash * 14;
      (halo.material as THREE.MeshBasicMaterial).opacity = 0.18 + thump * 0.15 + flash * 0.5;
      halo.scale.setScalar(1 + flash * 1.5);
      if (ring.visible) ring.rotation.z = time * 0.6;
      // Damarlar kalple birlikte atar; tamamlanan kökün taşı yavaşça nefes alır.
      const vo = 0.5 + thump * 0.4 + flash * 0.3;
      for (const id of ROOTS) {
        veinMat[id].opacity = vo;
        crowns[id].scale.setScalar(0.55 + Math.sin(time * 2 + ROOT_ANGLE[id] * 3) * 0.06 + thump * 0.08);
      }
      for (const sp of sparks) {
        const a = sp.a + time * sp.sp;
        sp.m.position.set(HEART_POS.x + Math.cos(a) * sp.d, sp.y + Math.sin(time + sp.a) * 0.2, HEART_POS.z + Math.sin(a) * sp.d * 0.7);
        sp.m.scale.setScalar(awake ? 0.045 : 0.025);
      }
    },
  };
}
