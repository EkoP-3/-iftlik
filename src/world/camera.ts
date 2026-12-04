import * as THREE from 'three';

/** 3. şahıs takip kamerası: kaydırarak döner, iki parmak/teker ile yakınlaşır. */
export class CameraRig {
  readonly camera: THREE.PerspectiveCamera;
  yaw = 0;
  pitch = 0.6;
  distance = 10.5;
  private readonly target = new THREE.Vector3();
  private smoothTarget = new THREE.Vector3();
  private first = true;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(45, aspect, 0.1, 200);
  }

  rotate(dx: number, dy: number): void {
    this.yaw -= dx * 0.006;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.004, 0.35, 1.2);
  }

  zoom(factor: number): void {
    this.distance = THREE.MathUtils.clamp(this.distance * factor, 6.5, 18);
  }

  /** Kamera yönüne göre yer düzleminde ileri ve sağ vektörleri. */
  basis(): { forward: THREE.Vector3; right: THREE.Vector3 } {
    return {
      forward: new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)),
      right: new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)),
    };
  }

  update(dt: number, follow: THREE.Vector3): void {
    this.target.set(follow.x, follow.y + 1.3, follow.z);
    if (this.first) {
      this.smoothTarget.copy(this.target);
      this.first = false;
    } else {
      this.smoothTarget.lerp(this.target, Math.min(1, 8 * dt));
    }
    const d = this.distance;
    const off = new THREE.Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch) * d,
      Math.sin(this.pitch) * d,
      Math.cos(this.yaw) * Math.cos(this.pitch) * d,
    );
    this.camera.position.copy(this.smoothTarget).add(off);
    this.camera.lookAt(this.smoothTarget);
  }
}
