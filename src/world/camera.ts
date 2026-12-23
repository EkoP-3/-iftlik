import * as THREE from 'three';

/**
 * Eğimli kuş bakışı takip kamerası.
 * Açı sabittir (dönmez); oyuncuyu yumuşakça takip eder. Yalnızca iki parmak / tekerlek ile yakınlaşır.
 */
export class CameraRig {
  readonly camera: THREE.PerspectiveCamera;
  /** Yatay yön (radyan). Sabit: kamera güneyden kuzeye bakar. */
  readonly yaw = 0;
  /** Yerden yükseklik açısı (radyan). ~45°: karakterlerin yüzü ve binaların önü görünür. */
  readonly pitch = 0.79;
  distance = 17;
  private readonly target = new THREE.Vector3();
  private smoothTarget = new THREE.Vector3();
  private first = true;
  /** Sarsıntı (0..1). Sarsıntı = trauma²; küçük olaylar zar zor, büyükler belirgin sallar. */
  private trauma = 0;
  private shakeT = 0;
  /** Hedefin bu kadar kuzeyine bak (oyuncu ekranda biraz aşağıda kalır, ilerisi görünür). */
  lookAhead = 0;
  /** Oyuncu ayarı / hareket azaltma tercihi (0 = kapalı). */
  shakeStrength = 1;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(40, aspect, 0.5, 200);
  }

  /** Bir sonraki karede yumuşatmadan doğrudan hedefe geç (sahne değişimi). */
  snap(): void {
    this.first = true;
  }

  addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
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

  get shaking(): boolean {
    return this.trauma > 0;
  }

  update(dt: number, follow: THREE.Vector3): void {
    this.target.set(follow.x, follow.y + 0.6, follow.z - this.lookAhead);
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

    // Sarsıntı yalnızca görüntüyü oynatır (oyun konumu değişmez); farklı hızlardaki sinüsler = titreşimsiz.
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - 1.6 * dt);
      const k = this.trauma * this.trauma * this.shakeStrength;
      this.shakeT += dt * 30;
      this.camera.translateX(0.35 * k * Math.sin(this.shakeT * 1.7));
      this.camera.translateY(0.25 * k * Math.sin(this.shakeT * 2.3));
      this.camera.rotateZ(0.02 * k * Math.sin(this.shakeT * 1.1));
    }
  }
}
