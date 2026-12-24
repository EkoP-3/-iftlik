import * as THREE from 'three';

/**
 * İç mekânın kadrajı: görünmesi gereken yarı genişlik, oyuncunun gidebildiği yarı genişlik, odanın orta z'si, en yakın ve
 * en uzak uzaklık (verilmezse ROOM_FAR).
 */
export interface RoomFrame { half: number; walk: number; mid: number; near: number; far?: number }
/** Dar ekranda oda ekrana sığana kadar geri çekilinir; bundan uzağı karakterleri küçültür. */
const ROOM_FAR = 22.5;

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
  /** Ekrandaki uzaklık (odada konuşmaya yaklaşırken yumuşar). */
  private shown = 17;
  /** Sarsıntı (0..1). Sarsıntı = trauma²; küçük olaylar zar zor, büyükler belirgin sallar. */
  private trauma = 0;
  private shakeT = 0;
  /** Hedefin bu kadar kuzeyine bak (oyuncu ekranda biraz aşağıda kalır, ilerisi görünür). */
  lookAhead = 0;
  /** Oyuncu ayarı / hareket azaltma tercihi (0 = kapalı). */
  shakeStrength = 1;

  /** İç mekândaysa oda kadrajı (dışarıda null). */
  private room: RoomFrame | null = null;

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

  /** Ekranın ortasından yana, bakılan noktanın uzaklığında görünen genişlik. */
  private halfWidth(d = this.distance): number {
    return Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.aspect * d;
  }

  /** İç mekâna girince (ya da ekran dönünce): oda dar ekranda da kenarlarıyla görünsün. */
  frameRoom(room: RoomFrame | null): void {
    this.room = room;
    if (room) this.distance = THREE.MathUtils.clamp(room.half / this.halfWidth(1), room.near, room.far ?? ROOM_FAR);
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

  /** talk: konuşma kadrajı; hedef olduğu gibi izlenir, iç mekânda konuşanlara yaklaşılır. */
  update(dt: number, follow: THREE.Vector3, talk = false): void {
    this.target.set(follow.x, follow.y + 0.6, follow.z - this.lookAhead);
    if (this.room && !talk) {
      // Oda zaten sığıyorsa kamera neredeyse durur; sığmıyorsa kenarı göstermeye yetecek kadar kayar.
      const pan = Math.max(0.5, this.room.half - this.halfWidth());
      this.target.x *= Math.min(1, pan / this.room.walk);
      // Dik ekranda odanın bütün derinliği sığar: oda göstergelerin altında, ekranın ortasında dursun.
      this.target.z = THREE.MathUtils.lerp(this.room.mid, this.target.z, this.camera.aspect < 1 ? 0.35 : 0.8);
    }
    if (this.first) {
      this.smoothTarget.copy(this.target);
      this.first = false;
      this.shown = this.distance;
    } else {
      this.smoothTarget.lerp(this.target, Math.min(1, 6 * dt));
    }
    // Konuşurken odada birkaç adım yaklaşır; iki parmakla yakınlaşma hemen işler.
    const want = talk && this.room ? Math.min(this.distance, this.room.near) : this.distance;
    this.shown = this.room ? this.shown + (want - this.shown) * Math.min(1, 5 * dt) : want;
    const d = this.shown;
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
