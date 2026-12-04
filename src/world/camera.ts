import * as THREE from 'three';

/**
 * Eğimli kuş bakışı takip kamerası.
 * Açı sabittir (dönmez); oyuncuyu yumuşakça takip eder. Yalnızca iki parmak / tekerlek ile yakınlaşır.
 */
export class CameraRig {
  readonly camera: THREE.PerspectiveCamera;
  /** Yatay yön (radyan). Sabit: kamera güneyden kuzeye bakar. */
  readonly yaw = 0;
  /** Yerden yükseklik açısı (radyan). ~55°: eğik kuş bakışı. */
  readonly pitch = 0.96;
  distance = 17;
  private readonly target = new THREE.Vector3();
  private smoothTarget = new THREE.Vector3();
  private first = true;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(40, aspect, 0.5, 200);
  }

  zoom(factor: number): void {
    this.distance = THREE.MathUtils.clamp(this.distance * factor, 10, 26);
  }

  /** Kamera yönüne göre yer düzleminde ileri ve sağ vektörleri. */
  basis(): { forward: THREE.Vector3; right: THREE.Vector3 } {
    return {
      forward: new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)),
      right: new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)),
    };
  }

  update(dt: number, follow: THREE.Vector3): void {
    this.target.set(follow.x, follow.y + 0.6, follow.z);
    if (this.first) {
      this.smoothTarget.copy(this.target);
      this.first = false;
    } else {
      this.smoothTarget.lerp(this.target, Math.min(1, 6 * dt));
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
