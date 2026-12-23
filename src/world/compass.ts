import * as THREE from 'three';

/** Yumuşak köşeli ok başı (XY düzleminde, +Y yönünü gösterir). */
function arrowShape(scale: number): THREE.Shape {
  const s = new THREE.Shape();
  const p = (x: number, y: number) => [x * scale, y * scale] as const;
  s.moveTo(...p(0, 0.42));
  s.quadraticCurveTo(...p(0.04, 0.44), ...p(0.08, 0.38));
  s.lineTo(...p(0.36, -0.06));
  s.quadraticCurveTo(...p(0.4, -0.16), ...p(0.3, -0.16));
  s.lineTo(...p(0.08, -0.06));
  s.quadraticCurveTo(...p(0, -0.02), ...p(-0.08, -0.06));
  s.lineTo(...p(-0.3, -0.16));
  s.quadraticCurveTo(...p(-0.4, -0.16), ...p(-0.36, -0.06));
  s.lineTo(...p(-0.08, 0.38));
  s.quadraticCurveTo(...p(-0.04, 0.44), ...p(0, 0.42));
  return s;
}

/**
 * Karakterin yanında, gidilecek yeri gösteren küçük, nazik ama belirgin ok.
 * Yerden biraz yukarıda oyuncunun çevresinde döner, hafifçe "nefes alır".
 */
export class Compass {
  readonly group = new THREE.Group();
  private arrow = new THREE.Group();
  private fill: THREE.MeshBasicMaterial;
  private rim: THREE.MeshBasicMaterial;
  /** Çalının, tezgâhın arkasında kalan parça: yalnız örtülen yerde, soluk çizilir; ok hiç kaybolmaz. */
  private hidden: THREE.MeshBasicMaterial;
  private alpha = 0;
  private angle = 0;
  private hasAngle = false;

  constructor() {
    const flat = (geo: THREE.ShapeGeometry) => geo.rotateX(Math.PI / 2); // +Y → +Z, yere yatık
    this.rim = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.fill = new THREE.MeshBasicMaterial({ color: 0xffc93c, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const rim = new THREE.Mesh(flat(new THREE.ShapeGeometry(arrowShape(1.28), 6)), this.rim);
    rim.position.z = -0.02;
    const fill = new THREE.Mesh(flat(new THREE.ShapeGeometry(arrowShape(1), 6)), this.fill);
    fill.position.y = 0.01;
    // Gölge gibi yumuşak koyu taban (zeminde okunurluk)
    const shadow = new THREE.Mesh(flat(new THREE.ShapeGeometry(arrowShape(1.3), 6)),
      new THREE.MeshBasicMaterial({ color: 0x5a3b28, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }));
    shadow.position.set(0, -0.3, -0.04);
    rim.renderOrder = 5;
    fill.renderOrder = 6;
    this.hidden = new THREE.MeshBasicMaterial({ color: 0xffd45c, transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth, side: THREE.DoubleSide });
    const ghost = new THREE.Mesh(rim.geometry, this.hidden);
    ghost.position.copy(rim.position);
    ghost.renderOrder = 7;
    this.arrow.add(shadow, rim, fill, ghost);
    this.group.add(this.arrow);
    this.group.visible = false;
  }

  /**
   * @param dest gidilecek yer (yoksa ok kaybolur)
   * @param show ok gösterilsin mi (yeni oyuncu, uzaktaki hedef)
   */
  update(dt: number, time: number, from: THREE.Vector3, dest: THREE.Vector3 | null, show: boolean): void {
    const want = show && dest ? 1 : 0;
    this.alpha += (want - this.alpha) * Math.min(1, dt * 6);
    this.group.visible = this.alpha > 0.02;
    if (!this.group.visible) { this.hasAngle = false; return; }
    if (dest) {
      const a = Math.atan2(dest.x - from.x, dest.z - from.z);
      if (!this.hasAngle) { this.angle = a; this.hasAngle = true; }
      let d = a - this.angle;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.angle += d * Math.min(1, dt * 8);
    }
    // Kuzeyde (ekranın yukarısında) daha açıkta: yoksa büyük şapkanın arkasında kaybolur.
    const r = 1.45 + Math.max(0, -Math.cos(this.angle)) * 1.15 + Math.sin(time * 4) * 0.1;
    this.group.position.copy(from);
    this.arrow.position.set(Math.sin(this.angle) * r, 0.45, Math.cos(this.angle) * r);
    this.arrow.rotation.y = this.angle;
    const pulse = 1 + Math.sin(time * 4) * 0.06;
    this.arrow.scale.setScalar(1.15 * pulse * (0.7 + 0.3 * this.alpha));
    this.fill.opacity = this.alpha;
    this.rim.opacity = this.alpha * 0.95;
    this.hidden.opacity = this.alpha * 0.45;
  }
}
