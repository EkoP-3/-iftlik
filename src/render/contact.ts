import * as THREE from 'three';
import { characters } from './rig';
import { beforeDraw, type View } from './stage';
import { isSnowy } from './toon';

/**
 * Temas gölgesi: nesnelerin yere değdiği yerde yumuşak koyuluk. Hepsi tek çizimde, zemine yapışık dörtgenlerdir;
 * zemini çarparak koyultur (doku ve renk altından görünür). Karakterlerinki her karede ayaklarını izler.
 */
interface Spot { x: number; y: number; z: number; hx: number; hz: number; rot: number; k: number; round: number }
interface Walker { o: THREE.Object3D; r: number }

export class ContactShadows {
  readonly mesh: THREE.InstancedMesh;
  private readonly spots: Spot[] = [];
  private readonly walkers: Walker[] = [];
  private readonly shape: THREE.InstancedBufferAttribute;
  private built = 0;
  private readonly known = new Set<THREE.Object3D>();
  private static readonly MAX = 360;

  constructor(color = isSnowy() ? 0x7f98cc : 0x5f5c6c) {
    const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.shape = new THREE.InstancedBufferAttribute(new Float32Array(ContactShadows.MAX * 2), 2);
    g.setAttribute('shape', this.shape);
    const tint = new THREE.Color(color);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTint: { value: tint } },
      transparent: true, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: /* glsl */ `
        attribute vec2 shape; varying vec2 vQ; varying vec2 vS;
        void main() { vQ = position.xz; vS = shape; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uTint; varying vec2 vQ; varying vec2 vS;
        void main() {
          // Yuvarlaktan yuvarlatılmış kareye (vS.x: 0..1).
          vec2 q = abs(vQ);
          float round_ = length(q);
          float box = pow(pow(q.x, 5.0) + pow(q.y, 5.0), 0.2);
          float d = mix(round_, box, vS.x);
          float a = 1.0 - smoothstep(0.2, 1.0, d);
          gl_FragColor = vec4(mix(vec3(1.0), uTint, a * a * vS.y), 1.0);
        }`,
    });
    this.mesh = new THREE.InstancedMesh(g, mat, ContactShadows.MAX);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1;
    this.mesh.raycast = () => {};
    beforeDraw(this.mesh, (v) => this.update(v), 6);
  }

  /** Durağan nesne: hx, hz yerdeki yarı ölçüler (yumuşak kenar dahil); round 0 daire, 1 yuvarlatılmış dörtgen. */
  add(x: number, z: number, hx: number, hz = hx, round = 0, k = 0.8, rot = 0, y = 0): this {
    this.spots.push({ x, y, z, hx, hz, rot, k, round });
    return this;
  }

  follow(o: THREE.Object3D, r: number): this {
    this.walkers.push({ o, r });
    return this;
  }

  private write(i: number, x: number, y: number, z: number, hx: number, hz: number, rot: number, round: number, k: number): void {
    const a = this.mesh.instanceMatrix.array, c = Math.cos(rot), s = Math.sin(rot), o = i * 16;
    a[o] = c * hx; a[o + 1] = 0; a[o + 2] = -s * hx; a[o + 3] = 0;
    a[o + 4] = 0; a[o + 5] = 1; a[o + 6] = 0; a[o + 7] = 0;
    a[o + 8] = s * hz; a[o + 9] = 0; a[o + 10] = c * hz; a[o + 11] = 0;
    a[o + 12] = x; a[o + 13] = y + 0.052; a[o + 14] = z; a[o + 15] = 1;
    this.shape.setXY(i, round, k);
  }

  private update(v: View): void {
    for (const c of characters) if (!this.known.has(c) && inScene(c, v.scene)) { this.known.add(c); this.follow(c, (c.userData.foot as number | undefined) ?? 0.62); }
    // Karakterler dizinin başında (her karede güncel), durağanlar arkasında (bir kez).
    const w = this.walkers.length;
    if (this.built !== this.spots.length + w * 1000) {
      this.built = this.spots.length + w * 1000;
      this.spots.forEach((s, i) => this.write(w + i, s.x, s.y, s.z, s.hx, s.hz, s.rot, s.round, s.k));
      this.mesh.count = Math.min(ContactShadows.MAX, w + this.spots.length);
      this.mesh.instanceMatrix.needsUpdate = this.shape.needsUpdate = true;
    }
    this.walkers.forEach(({ o, r }, i) => {
      const on = inScene(o, v.scene);
      const p = o.position;
      this.write(i, p.x, (o.userData.floor as number | undefined) ?? 0, p.z, r, r * 0.92, 0, 0, on ? 0.7 / (1 + Math.max(0, p.y) * 2.5) : 0);
    });
    if (w) {
      for (const [a, k] of [[this.mesh.instanceMatrix, 16], [this.shape, 2]] as const) {
        a.addUpdateRange(0, w * k);
        a.needsUpdate = true;
      }
    }
  }
}

function inScene(o: THREE.Object3D, scene: THREE.Object3D): boolean {
  for (let a: THREE.Object3D | null = o; a && a.visible; a = a.parent) if (a === scene) return true;
  return false;
}

let outside: ContactShadows | null = null;
/** Dış dünyanın ortak temas gölgesi (ada, vadi, binalar): `buildEnvironment` sahneye ekler, diğer modüller nokta ekler. */
export const outdoorContact = (): ContactShadows => (outside ??= new ContactShadows());
