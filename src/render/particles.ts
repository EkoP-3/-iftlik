import * as THREE from 'three';
import { toon } from './toon';

interface P {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  size: number;
  gravity: number;
}

const geo = new THREE.IcosahedronGeometry(1, 0);

/** Basit parçacık havuzu: toprak tozu, parıltı, konfeti. */
export class Particles {
  private pool: P[] = [];
  private live: P[] = [];

  constructor(private scene: THREE.Scene) {}

  burst(pos: THREE.Vector3, opts: { color: number; count?: number; speed?: number; up?: number; size?: number; life?: number; gravity?: number }): void {
    const count = opts.count ?? 8;
    for (let i = 0; i < count; i++) {
      const p = this.pool.pop() ?? this.make();
      p.mesh.material = toon(opts.color, { rim: 0 });
      p.mesh.position.copy(pos);
      const a = Math.random() * Math.PI * 2;
      const sp = (opts.speed ?? 2) * (0.5 + Math.random() * 0.7);
      p.vel.set(Math.cos(a) * sp, (opts.up ?? 3) * (0.6 + Math.random() * 0.6), Math.sin(a) * sp);
      p.size = (opts.size ?? 0.12) * (0.7 + Math.random() * 0.6);
      p.maxLife = p.life = (opts.life ?? 0.7) * (0.8 + Math.random() * 0.4);
      p.gravity = opts.gravity ?? 9;
      p.mesh.visible = true;
      p.mesh.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      this.live.push(p);
    }
  }

  update(dt: number): void {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        this.live.splice(i, 1);
        this.pool.push(p);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.mesh.position.y < 0.05) {
        p.mesh.position.y = 0.05;
        p.vel.multiplyScalar(0.5);
        p.vel.y = Math.abs(p.vel.y) * 0.3;
      }
      p.mesh.rotation.x += dt * 4;
      const k = p.life / p.maxLife;
      p.mesh.scale.setScalar(p.size * Math.min(1, k * 2.5));
    }
  }

  private make(): P {
    const mesh = new THREE.Mesh(geo);
    mesh.visible = false;
    this.scene.add(mesh);
    return { mesh, vel: new THREE.Vector3(), life: 0, maxLife: 1, size: 0.1, gravity: 9 };
  }
}
