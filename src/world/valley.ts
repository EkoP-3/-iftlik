import * as THREE from 'three';
import { buildBeach } from './water';
import { tagWood } from '../render/surfaces';
import { seasonLook } from './season';
import { ease, tween } from '../core/tween';
import { G, merge, part, seeded, worldMesh } from '../render/build';
import { outdoorContact } from '../render/contact';
import { Flock } from '../render/flock';
import { hasModel, modelGeo } from '../render/models';
import { toon, worldToon } from '../render/toon';
import { fallenLeaves, fenceGeometry, flowerFlocks, grassTufts, islandTop, pathMesh, scatterExtras, sign, type Obstacle } from './environment';
import {
  BRIDGE_FRONT, BRIDGE_HALF_W, BRIDGE_X, BRIDGE_Z0, BRIDGE_Z1, isValleyReserved, VALLEY_CENTER, VALLEY_FIELD_BOUNDS, VALLEY_PLOTS,
  VALLEY_RADIUS, VALLEY_SIDE_PATH_Z,
} from './layout';
import { bushGeometry, decorTree } from './trees';

/**
 * Arka Vadi: ana adanın kuzeyinde, köprüyle bağlanan ikinci küçük ada.
 * Kalp uyanana kadar köprü kırıktır ve vadinin üstünde sis durur; uyanınca köprü
 * kök ve çiçeklerle onarılır, sis dağılır.
 */
const PLANK = 0xd9a066, PLANK_DARK = 0xa8703f, ROPE = 0xe8c48a, ROOT = 0x9a6440;

function islandMeshes(): THREE.Object3D[] {
  const R = VALLEY_RADIUS;
  const grass = islandTop(R, 48, seasonLook().valleyGrass, true);
  const dirt = new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(R - 0.05, -1.0), new THREE.Vector2(R - 0.4, -2.6),
    new THREE.Vector2(R - 2, -4), new THREE.Vector2(R - 5, -5.2), new THREE.Vector2(0, -5.6),
  ].reverse(), 40), toon(0xc98f5b, { rim: 0.1, surf: 'soil' }));
  const beach = buildBeach(R);
  for (const m of [grass, dirt, beach]) m.position.x = VALLEY_CENTER.x, m.position.z = VALLEY_CENTER.z;
  return [grass, dirt, beach];
}

/** Köprü: tahta döşeme, iki yanda halat korkuluk. broken: ortası kopuk, tahtalar eğri. */
function bridge(broken: boolean, r: () => number): THREE.BufferGeometry {
  const p: THREE.BufferGeometry[] = [];
  const len = BRIDGE_Z0 - BRIDGE_Z1;
  const n = 13;
  for (let i = 0; i < n; i++) {
    const z = BRIDGE_Z0 - (i + 0.5) * (len / n);
    const mid = i >= 4 && i <= 8;
    if (broken && mid && i !== 6) continue;
    const sag = Math.sin(((i + 0.5) / n) * Math.PI) * -0.18;
    const tilt = broken && mid ? 0.5 : (r() - 0.5) * 0.06;
    const y = broken && mid ? -0.9 : 0.16 + sag;
    p.push(part(G.rboxSoft, i % 2 ? PLANK : 0xe8b47a, [BRIDGE_X + (r() - 0.5) * 0.08, y, z], [tilt, (r() - 0.5) * 0.06, 0], [BRIDGE_HALF_W * 2 + 0.2, 0.14, len / n - 0.08]));
  }
  // Direkler ve halatlar
  for (const s of [-1, 1]) {
    const x = BRIDGE_X + s * (BRIDGE_HALF_W + 0.15);
    for (const z of [BRIDGE_Z0 + 0.2, BRIDGE_Z1 - 0.2]) {
      p.push(part(G.cylinderLow, PLANK_DARK, [x, 0.55, z], [0, 0, 0], [0.11, 1.1, 0.11]));
      p.push(part(G.sphereLow, 0xe8b47a, [x, 1.12, z], [0, 0, 0], 0.14));
    }
    if (broken) {
      // Kopuk halat uçları sarkar
      p.push(part(G.cylinderLow, ROPE, [x, 0.55, BRIDGE_Z0 - 0.9], [0.9, 0, 0], [0.04, 1.6, 0.04]));
      p.push(part(G.cylinderLow, ROPE, [x, 0.55, BRIDGE_Z1 + 0.9], [-0.9, 0, 0], [0.04, 1.6, 0.04]));
    } else {
      p.push(part(G.cylinderLow, ROPE, [x, 0.85, (BRIDGE_Z0 + BRIDGE_Z1) / 2], [Math.PI / 2, 0, 0], [0.045, len + 0.4, 0.045]));
    }
  }
  if (!broken) {
    // Kalbin onardığı köprü: korkuluklara sarılı kökler ve çiçekler
    for (const s of [-1, 1]) {
      const x = BRIDGE_X + s * (BRIDGE_HALF_W + 0.15);
      for (let i = 0; i < 9; i++) {
        const z = BRIDGE_Z0 - 0.2 - (i / 8) * (len - 0.4);
        p.push(part(G.sphereLow, ROOT, [x, 0.85 + Math.sin(i * 1.7) * 0.08, z], [0, 0, 0], [0.09, 0.09, 0.32]));
        if (i % 2 === 0) p.push(part(G.sphereLow, [0xff9ec7, 0xffffff, 0xffd45c][i % 3], [x + s * 0.06, 0.98, z], [0, 0, 0], 0.11));
        if (i % 3 === 1) p.push(part(G.sphereLow, 0x6cc65a, [x, 0.95, z + 0.15], [0.4, 0, 0], [0.12, 0.05, 0.2]));
      }
    }
  }
  return merge(p);
}

/** Vadi tarlalarının çiti: alçak, yuvarlak direkli (çiftlikteki gibi). */
function fieldFence(obstacles: Obstacle[]): THREE.BufferGeometry {
  const f = VALLEY_FIELD_BOUNDS;
  const x0 = f.minX - 0.3, x1 = f.maxX + 0.3, z0 = f.minZ - 0.3, z1 = f.maxZ + 0.2;
  for (let i = 0; i <= 8; i++) obstacles.push({ x: x0 + (i * (x1 - x0)) / 8, z: z0, r: 0.45 });
  for (const x of [x0, x1]) for (let i = 0; i <= 4; i++) obstacles.push({ x, z: z0 + (i * (z1 - z0)) / 4, r: 0.45 });
  return fenceGeometry([[x0, z0, x1, z0, 8], [x0, z0, x0, z1, 5], [x1, z0, x1, z1, 5]]);
}

export class ValleyView {
  readonly group = new THREE.Group();
  readonly obstacles: Obstacle[] = [];
  private broken: THREE.Mesh;
  private fixed: THREE.Mesh;
  private mist: THREE.Mesh[] = [];
  private mistMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.88, depthWrite: false });
  private closedSign: THREE.Group;
  private open = false;

  constructor() {
    const r = seeded(7070);
    this.group.add(...islandMeshes());
    this.broken = worldMesh(hasModel('bridge_broken') ? modelGeo('bridge_broken') : tagWood(bridge(true, seeded(5))));
    this.fixed = worldMesh(hasModel('bridge') ? modelGeo('bridge') : tagWood(bridge(false, seeded(5))));
    this.fixed.visible = false;
    this.group.add(this.broken, this.fixed);

    // Patika: köprüden vadinin ortasına, oradan atölyelere
    const stones: [number, number][] = [];
    const stone = (x: number, z: number) => stones.push([x, z]);
    for (let i = 0; i < 5; i++) stone(BRIDGE_X - i * 0.18, BRIDGE_Z1 - 0.9 - i * 1.35);
    for (let i = 0; i < 4; i++) stone(-1.2 - i * 1.25, -30.2 - i * 0.05);
    for (let i = 0; i < 4; i++) stone(1.4 + i * 1.25, -30.3 - i * 0.05);
    for (let i = 0; i < 3; i++) stone(0, -32 - i * 1.3);
    // Yan patikalar: tarlaların önünden Peynirhane'ye (batı) ve Reçelhane'ye (doğu)
    for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) stone(sx * (1.5 + i * 1.3), VALLEY_SIDE_PATH_Z + 0.6 - i * 0.3);
    // Köprünün ana ada tarafındaki yol
    for (let i = 0; i < 2; i++) stone(BRIDGE_X, -16.2 - i * 1.2);
    this.group.add(pathMesh(stones, r));
    this.group.add(worldMesh(tagWood(fieldFence(this.obstacles))));
    const contact = outdoorContact();
    for (const p of VALLEY_PLOTS) contact.add(p.x, p.z, 1.95, 1.95, 1, 0.55);

    // Kenarlarda ağaçlar ve çalılar
    const kinds = [0, 1].map(() => new Flock(decorTree(r), worldToon({ sway: 0.006 })));
    const spots: [number, number][] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + r() * 0.25;
      const d = VALLEY_RADIUS - 2.4 - r() * 1.6;
      const x = VALLEY_CENTER.x + Math.cos(a) * d, z = VALLEY_CENTER.z + Math.sin(a) * d;
      if (z > -26 && Math.abs(x - BRIDGE_X) < 4) continue; // köprü girişi açık
      if (isValleyReserved(x, z, 0.8)) continue;
      const s = 0.75 + r() * 0.45;
      kinds[i % 2].at(x, 0, z, r() * 6, s);
      contact.add(x, z, 0.95 * s, 0.9 * s, 0, 0.7);
      spots.push([x, z]);
      this.obstacles.push({ x, z, r: 0.5 * s + 0.25 });
    }
    for (const f of kinds) this.group.add(f.occlude().group);
    const place = (pad: number, min = 1): [number, number] | null => {
      for (let guard = 0; guard < 60; guard++) {
        const a = r() * Math.PI * 2, d = min + r() * (VALLEY_RADIUS - 1.5 - min);
        const x = VALLEY_CENTER.x + Math.cos(a) * d, z = VALLEY_CENTER.z + Math.sin(a) * d;
        if (!isValleyReserved(x, z, pad)) return [x, z];
      }
      return null;
    };
    const bushes = new Flock(bushGeometry(), worldToon());
    for (let i = 0; i < 9; i++) {
      const p = place(0.8, 7), s = 0.65 + r() * 0.5;
      if (!p) continue;
      bushes.at(p[0], 0, p[1], r() * 6, s);
      contact.add(p[0], p[1], 0.75 * s, 0.7 * s, 0, 0.6);
    }
    this.group.add(bushes.group);
    // Çiçek kümeleri (kışın yok), çimen öbekleri, taş ve mantarlar
    if (seasonLook().id !== 'winter') {
      const colors = [0xff9ec7, 0xffffff, 0xc9a7ff, 0xffd45c, 0x9be7ff];
      const plant = flowerFlocks(this.group);
      for (let i = 0; i < 22; i++) {
        const c = place(0.6);
        if (!c) continue;
        for (let k = 0, n = 2 + Math.floor(r() * 3); k < n; k++) {
          const x = c[0] + (r() - 0.5) * 1.1, z = c[1] + (r() - 0.5);
          if (!isValleyReserved(x, z, 0.25)) plant(x, z, colors[r() > 0.8 ? Math.floor(r() * 5) : i % 5], r);
        }
      }
    }
    this.group.add(grassTufts(seasonLook().valleyGrass, 120, () => place(0.3), r));
    fallenLeaves(this.group, spots, r);
    scatterExtras(this.group, 5, spots, (pad) => place(pad, 3), r);

    // Sis: vadinin üstünde yumuşak bulut kümeleri (kalp uyanınca dağılır)
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const d = i === 0 ? 0 : 4 + r() * 4;
      const m = new THREE.Mesh(G.sphereLow, this.mistMat);
      m.position.set(VALLEY_CENTER.x + Math.cos(a) * d, 1.6 + r() * 1.2, VALLEY_CENTER.z + Math.sin(a) * d);
      m.scale.set(4 + r() * 2, 2 + r(), 4 + r() * 2);
      m.renderOrder = 2;
      this.mist.push(m);
      this.group.add(m);
    }

    // Köprü başında tabela
    this.closedSign = new THREE.Group();
    const post = worldMesh(tagWood(merge([part(G.cylinderLow, PLANK_DARK, [0, 0.6, 0], [0, 0, 0], [0.1, 1.2, 0.1])])));
    const s = sign('KAPALI', '#a8703f');
    s.scale.setScalar(0.55);
    s.position.set(0, 1.3, 0.06);
    this.closedSign.add(post, s);
    this.closedSign.position.set(BRIDGE_X + 1.7, 0, BRIDGE_FRONT.z + 0.2);
    this.group.add(this.closedSign);
  }

  get isOpen(): boolean {
    return this.open;
  }

  /** Köprüyü onarır / kırık gösterir. animate: kalp uyandığı anda büyük gösteri. */
  setOpen(open: boolean, animate = false): void {
    if (open === this.open) return;
    this.open = open;
    this.closedSign.visible = !open;
    if (!open) {
      this.broken.visible = true;
      this.fixed.visible = false;
      this.mistMat.opacity = 0.88;
      for (const m of this.mist) m.visible = true;
      return;
    }
    if (!animate) {
      this.broken.visible = false;
      this.fixed.visible = true;
      for (const m of this.mist) m.visible = false;
      return;
    }
    // Köprü ortadan yanlara doğru "büyür", sis yavaşça dağılır.
    this.fixed.visible = true;
    this.fixed.scale.set(1, 1, 0.01);
    this.fixed.position.z = (BRIDGE_Z0 + BRIDGE_Z1) / 2 * 0.99;
    tween(1.4, (v) => {
      this.fixed.scale.set(1, 1, Math.max(0.01, v));
      this.fixed.position.z = ((BRIDGE_Z0 + BRIDGE_Z1) / 2) * (1 - v);
    }, { ease: ease.outBack, done: () => { this.broken.visible = false; } });
    tween(2.6, (v) => {
      this.mistMat.opacity = 0.88 * (1 - v);
      for (const m of this.mist) m.position.y += 0.01;
    }, { ease: ease.inOutSine, done: () => { for (const m of this.mist) m.visible = false; } });
  }

  update(time: number): void {
    if (this.open) return;
    this.mist.forEach((m, i) => {
      m.position.x += Math.sin(time * 0.3 + i) * 0.003;
    });
  }
}
