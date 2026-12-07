/**
 * Mevsim görünümü: dünya kurulmadan önce seçilir (çim, yaprak, çiçek renkleri) ve
 * mevsime göre yağan kar / yaprak / çiçek yaprağı parçacıkları.
 */
import * as THREE from 'three';
import { SEASONS, type SeasonDef } from '../data/seasons';

let look: SeasonDef = SEASONS.summer;

export function setSeasonLook(def: SeasonDef): void {
  look = def;
}
export const seasonLook = (): SeasonDef => look;
export const leafColors = (): number[] => look.leaves;

/** Oyuncunun çevresinde yavaşça yağan parçacıklar (kış: kar, sonbahar: yaprak, ilkbahar: çiçek). */
export class Weather {
  readonly points: THREE.Points;
  private pos: Float32Array;
  private vel: Float32Array;
  private readonly n: number;
  private readonly box = 22;

  constructor(color: number, n = 260) {
    this.n = n;
    this.pos = new Float32Array(n * 3);
    this.vel = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      this.pos[i * 3] = (Math.random() - 0.5) * this.box;
      this.pos[i * 3 + 1] = Math.random() * 12;
      this.pos[i * 3 + 2] = (Math.random() - 0.5) * this.box;
      this.vel[i] = 0.6 + Math.random() * 0.8;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    const snow = color === 0xffffff;
    const m = new THREE.PointsMaterial({ color, size: snow ? 0.13 : 0.16, transparent: true, opacity: snow ? 0.9 : 0.85, depthWrite: false });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
  }

  update(dt: number, center: THREE.Vector3, t: number): void {
    for (let i = 0; i < this.n; i++) {
      const k = i * 3;
      this.pos[k + 1] -= this.vel[i] * dt;
      this.pos[k] += Math.sin(t * 0.8 + i) * dt * 0.35;
      if (this.pos[k + 1] < 0) {
        this.pos[k + 1] = 10 + Math.random() * 2;
        this.pos[k] = (Math.random() - 0.5) * this.box;
        this.pos[k + 2] = (Math.random() - 0.5) * this.box;
      }
    }
    this.points.position.set(center.x, 0, center.z);
    (this.points.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }
}
