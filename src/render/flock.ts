import * as THREE from 'three';
import { clusterShadow, levelAt, levelsOf } from './lod';
import { outlineMaterial } from './outline';
import { addOccluderCopy } from './peek';
import { beforeDraw, SHADOW_LAYER, type View } from './stage';
import { depthFor, forUse } from './variant';

interface Item {
  m: THREE.Matrix4;
  c: THREE.Vector3;
  r: number;
  s: number;
  color?: THREE.Color;
  node?: THREE.Object3D;
  level: number;
}

export interface FlockOpts {
  cast?: boolean;
  receive?: boolean;
  outline?: boolean;
  /** Düşük kalitede çizilecek oran (süsler için). */
  lowShare?: number;
  /** Kameradan bu kadar uzaktakiler çizilmez (küçük süsler). */
  far?: number;
}

const _s = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _ball = new THREE.Sphere();
/** Kamera bu kadar kaymadan durağan sürü yeniden elenmez; eleme payı bundan büyüktür. */
const STEP = 0.35;

/**
 * Sürü: aynı modelin çok sayıda kopyası tek çizimde (InstancedMesh). Kare dışında kalanlar elenir, uzaktakiler sade
 * sürümle çizilir; gölge için ayrı, sade bir liste tutulur. Kopyalar durağan matris ya da hareket eden düğüm olabilir.
 */
export class Flock {
  readonly group = new THREE.Group();
  private items: Item[] = [];
  private main: THREE.InstancedMesh[] = [];
  private lines: THREE.InstancedMesh[] = [];
  private caster: THREE.InstancedMesh | null = null;
  private cap = 0;
  private dirty = true;
  private moving = false;
  private eye = new THREE.Vector3(1e9, 0, 0);
  private zoom = 0;
  private low = false;

  constructor(private readonly geo: THREE.BufferGeometry, private readonly mat: THREE.Material, private readonly opts: FlockOpts = {}) {
    if (opts.cast !== false) clusterShadow(geo, 0.1);
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    beforeDraw(this.group, (v) => this.update(v), 5);
  }

  /** Durağan kopya. */
  add(m: THREE.Matrix4, color?: THREE.ColorRepresentation): this {
    const it: Item = { m: m.clone(), c: new THREE.Vector3(), r: 0, s: 1, level: 0 };
    if (color !== undefined) it.color = new THREE.Color(color);
    this.place(it);
    this.items.push(it);
    this.dirty = true;
    return this;
  }

  at(x: number, y: number, z: number, ry = 0, s: number | THREE.Vector3 = 1, color?: THREE.ColorRepresentation): this {
    _q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, ry);
    if (typeof s === 'number') _s.setScalar(s); else _s.copy(s);
    return this.add(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q, _s), color);
  }

  /** Hareketli kopya: düğümün dünya konumu ve görünürlüğü izlenir. */
  follow(node: THREE.Object3D, color?: THREE.ColorRepresentation): this {
    this.items.push({ m: node.matrixWorld, c: new THREE.Vector3(), r: 0, s: 1, level: 0, node, color: color === undefined ? undefined : new THREE.Color(color) });
    this.moving = true;
    this.dirty = true;
    return this;
  }

  /** İzlenen düğümün rengini değiştirir. */
  tint(node: THREE.Object3D, color: THREE.ColorRepresentation): void {
    for (const i of this.items) if (i.node === node) (i.color ??= new THREE.Color()).set(color);
  }

  /** İzlenen düğümü sürüden çıkarır. */
  release(node: THREE.Object3D): this {
    this.items = this.items.filter((i) => i.node !== node);
    this.dirty = true;
    return this;
  }

  /** Durağan kopyalar oyuncunun önünü kapatınca saydamlaşma sınamasına girer (materyal `world` olmalı). */
  occlude(): this {
    for (const it of this.items) if (!it.node) addOccluderCopy(this.geo, it.m);
    return this;
  }

  get size(): number { return this.items.length; }

  private place(it: Item): void {
    const b = this.geo.boundingSphere!;
    it.c.copy(b.center).applyMatrix4(it.m);
    it.s = it.m.getMaxScaleOnAxis();
    it.r = b.radius * it.s;
  }

  private build(): void {
    for (const m of [...this.main, ...this.lines, this.caster]) if (m) { m.removeFromParent(); m.dispose(); }
    this.cap = Math.max(1, this.items.length);
    const lv = levelsOf(this.geo);
    const far = lv && Number.isFinite(lv.err[0]) ? lv.far : [];
    const tinted = this.items.some((i) => i.color);
    const make = (g: THREE.BufferGeometry, mat: THREE.Material, colored = tinted) => {
      const m = new THREE.InstancedMesh(g, forUse(mat, colored ? 'renkli-suru' : 'suru'), this.cap);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (colored) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 3), 3);
      m.frustumCulled = false;
      m.receiveShadow = this.opts.receive !== false;
      m.raycast = () => {};
      this.group.add(m);
      return m;
    };
    this.main = [this.geo, ...far].map((g) => make(g, this.mat));
    this.lines = this.opts.outline ? this.main.map((m) => {
      const o = make(m.geometry, outlineMaterial(), false);
      o.instanceMatrix = m.instanceMatrix;
      o.receiveShadow = false;
      o.userData.isOutline = true;
      return o;
    }) : [];
    this.caster = null;
    if (this.opts.cast !== false) {
      this.caster = make(lv?.shadow ?? this.geo, this.mat, false);
      this.caster.customDepthMaterial = depthFor('suru');
      this.caster.castShadow = true;
      this.caster.layers.set(SHADOW_LAYER);
    }
  }

  private update(v: View): void {
    if (this.cap < this.items.length || !this.main.length) { this.build(); this.dirty = true; }
    if (!this.dirty && !this.moving && v.eye.distanceToSquared(this.eye) < STEP * STEP && this.zoom === v.camera.projectionMatrix.elements[5] && this.low === v.low) return;
    this.dirty = false;
    this.eye.copy(v.eye);
    this.zoom = v.camera.projectionMatrix.elements[5];
    this.low = v.low;
    const pad = this.moving ? 0.1 : STEP + 0.1;
    const n = this.main.length;
    const count = [0, 0, 0];
    let cast = 0;
    const err = levelsOf(this.geo)?.err;
    const share = v.low ? this.opts.lowShare ?? 1 : 1;
    const limit = Math.floor(this.items.length * share);
    for (let i = 0; i < limit; i++) {
      const it = this.items[i];
      if (it.node) {
        if (!shown(it.node, v.scene)) continue;
        it.node.updateWorldMatrix(true, false);
        this.place(it);
      }
      _ball.center.copy(it.c);
      _ball.radius = it.r + pad;
      if (v.frustum.intersectsSphere(_ball)) {
        const d = v.eye.distanceTo(it.c);
        if (!this.opts.far || d < this.opts.far) {
          it.level = n > 1 && err ? levelAt(err, Math.max(1, d - it.r * 0.35), it.s, it.level) : 0;
          const m = this.main[it.level];
          it.m.toArray(m.instanceMatrix.array, count[it.level] * 16);
          if (m.instanceColor && it.color) it.color.toArray(m.instanceColor.array, count[it.level] * 3);
          count[it.level]++;
        }
      }
      if (this.caster && (v.shadowBox ?? v.frustum).intersectsSphere(_ball)) it.m.toArray(this.caster.instanceMatrix.array, cast++ * 16);
    }
    this.main.forEach((m, i) => {
      upload(m, count[i]);
      const o = this.lines[i];
      if (o) { o.count = count[i]; o.visible = count[i] > 0 && i < 2 && !v.low; }
    });
    if (this.caster) upload(this.caster, cast);
  }
}

function upload(m: THREE.InstancedMesh, n: number): void {
  m.count = n;
  m.visible = n > 0;
  if (!n) return;
  for (const a of [m.instanceMatrix, m.instanceColor]) {
    if (!a) continue;
    a.clearUpdateRanges();
    a.addUpdateRange(0, n * a.itemSize);
    a.needsUpdate = true;
  }
}

function shown(o: THREE.Object3D, scene: THREE.Object3D): boolean {
  let a: THREE.Object3D | null = o;
  while (a) {
    if (!a.visible) return false;
    if (a === scene) return true;
    a = a.parent;
  }
  return false;
}
